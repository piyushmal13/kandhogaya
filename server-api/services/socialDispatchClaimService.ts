/**
 * Durable Atomic Dispatch Ownership & Delivery State Machine (D-08-05).
 * Prevents concurrent duplicate external dispatches across worker restarts and
 * racing cron ticks, and stops blind automatic retries on ambiguous (`unknown`)
 * provider timeouts.
 */

import crypto from "node:crypto";
import { supabaseAdmin as defaultSupabaseAdmin } from "../utils/supabase";

export type DispatchDeliveryState =
  | "pending"
  | "claimed"
  | "attempted"
  | "confirmed"
  | "failed"
  | "unknown";

export interface DispatchClaimRecord {
  dedup_key: string;
  state: DispatchDeliveryState;
  owner_run_id: string;
  claimed_at: string;
  updated_at: string;
  expires_at: string;
  attempt_count: number;
  post_id: string | null;
  error: string | null;
}

export interface ClaimDbLike {
  from: (table: string) => any;
}

const CLAIM_KEY_PREFIX = "ifx_dispatch_claim:";
const CLAIM_LEASE_MS = 5 * 60 * 1000;

// In-process mutex with lease expiry guarantees two overlapping async calls in the same Node
// process cannot race past a slow database round-trip or leak indefinitely on thrown errors.
const localActiveClaims = new Map<string, { ownerRunId: string; expiresAtMs: number }>();
const localDurableFallback = new Map<string, DispatchClaimRecord>();

function parseClaimRecord(raw: unknown): DispatchClaimRecord | null {
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as DispatchClaimRecord)
        : null;
    } catch {
      return null;
    }
  }
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as DispatchClaimRecord)
    : null;
}

export function releaseLocalClaimLockIfOwner(dedupKey: string, ownerRunId: string): void {
  const held = localActiveClaims.get(dedupKey);
  if (held?.ownerRunId === ownerRunId) {
    localActiveClaims.delete(dedupKey);
  }
}

export function clearLocalDispatchClaimsForTesting(): void {
  localActiveClaims.clear();
  localDurableFallback.clear();
}

export function classifyDispatchOutcome(res: {
  sent?: boolean;
  post_id?: string | null;
  error?: string | null;
}): "confirmed" | "unknown" | "failed" {
  if (res.sent) return "confirmed";
  const err = String(res.error || "").toLowerCase();
  if (
    err.includes("timeout") ||
    err.includes("timed out") ||
    err.includes("abort") ||
    err.includes("econnreset") ||
    err.includes("socket") ||
    err.includes("network") ||
    /\b50[234]\b/.test(err)
  ) {
    return "unknown";
  }
  return "failed";
}

function makeClaimKey(dedupKey: string): string {
  return `${CLAIM_KEY_PREFIX}${dedupKey}`;
}

export async function acquireDispatchClaim(
  dedupKey: string,
  opts?: { db?: ClaimDbLike | null; nowMs?: number; leaseMs?: number }
): Promise<
  | { acquired: true; ownerRunId: string; record: DispatchClaimRecord }
  | { acquired: false; state: DispatchDeliveryState; reason: string; existing?: DispatchClaimRecord }
> {
  const nowMs = opts?.nowMs ?? Date.now();
  const leaseMs = opts?.leaseMs ?? CLAIM_LEASE_MS;
  const db = opts?.db !== undefined ? opts.db : (defaultSupabaseAdmin as ClaimDbLike | null);

  const heldLocal = localActiveClaims.get(dedupKey);
  if (heldLocal && heldLocal.expiresAtMs > nowMs) {
    return {
      acquired: false,
      state: "claimed",
      reason: "concurrent_in_process_claim_active",
    };
  }
  if (heldLocal && heldLocal.expiresAtMs <= nowMs) {
    localActiveClaims.delete(dedupKey);
  }

  const ownerRunId = `run_${nowMs}_${crypto.randomBytes(4).toString("hex")}`;
  localActiveClaims.set(dedupKey, { ownerRunId, expiresAtMs: nowMs + leaseMs });

  const nowIso = new Date(nowMs).toISOString();
  const expiresIso = new Date(nowMs + leaseMs).toISOString();
  const initialRecord: DispatchClaimRecord = {
    dedup_key: dedupKey,
    state: "claimed",
    owner_run_id: ownerRunId,
    claimed_at: nowIso,
    updated_at: nowIso,
    expires_at: expiresIso,
    attempt_count: 1,
    post_id: null,
    error: null,
  };

  if (!db) {
    const existing = localDurableFallback.get(dedupKey);
    if (existing) {
      if (existing.state === "confirmed") {
        localActiveClaims.delete(dedupKey);
        return { acquired: false, state: "confirmed", reason: "already_confirmed", existing };
      }
      if (existing.state === "unknown") {
        localActiveClaims.delete(dedupKey);
        return {
          acquired: false,
          state: "unknown",
          reason: "ambiguous_prior_attempt_requires_reconciliation",
          existing,
        };
      }
      const expMs = Date.parse(existing.expires_at);
      if (
        (existing.state === "claimed" || existing.state === "attempted") &&
        Number.isFinite(expMs) &&
        expMs > nowMs
      ) {
        localActiveClaims.delete(dedupKey);
        return {
          acquired: false,
          state: existing.state,
          reason: "claim_held_by_active_worker",
          existing,
        };
      }
    }
    const nextRec: DispatchClaimRecord = {
      ...initialRecord,
      attempt_count: (existing?.attempt_count ?? 0) + 1,
    };
    localDurableFallback.set(dedupKey, nextRec);
    return { acquired: true, ownerRunId, record: nextRec };
  }

  const key = makeClaimKey(dedupKey);
  try {
    // 1. Atomic Postgres unique-key INSERT — only ONE concurrent caller can insert a fresh key.
    const { error: insertErr } = await db
      .from("site_settings")
      .insert({ key, value: initialRecord });

    if (!insertErr) {
      return { acquired: true, ownerRunId, record: initialRecord };
    }

    // 2. Row already exists -> inspect existing durable state.
    const { data: existingRow, error: selectErr } = await db
      .from("site_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();

    const existing = parseClaimRecord(existingRow?.value);
    if (selectErr || !existing) {
      localActiveClaims.delete(dedupKey);
      return {
        acquired: false,
        state: "unknown",
        reason: "claim_verification_failed",
      };
    }
    if (existing.state === "confirmed") {
      localActiveClaims.delete(dedupKey);
      return { acquired: false, state: "confirmed", reason: "already_confirmed", existing };
    }
    if (existing.state === "unknown") {
      localActiveClaims.delete(dedupKey);
      return {
        acquired: false,
        state: "unknown",
        reason: "ambiguous_prior_attempt_requires_reconciliation",
        existing,
      };
    }

    const expMs = Date.parse(existing.expires_at);
    const activeLease =
      (existing.state === "claimed" || existing.state === "attempted") &&
      Number.isFinite(expMs) &&
      expMs > nowMs;

    if (activeLease) {
      localActiveClaims.delete(dedupKey);
      return {
        acquired: false,
        state: existing.state,
        reason: "claim_held_by_active_worker",
        existing,
      };
    }

    // Clean pre-acceptance failures or expired pending/claimed leases can be safely taken over
    // using an optimistic match on prior owner_run_id + updated_at.
    if (existing.state === "attempted") {
      // Expired lease while in "attempted" state means worker died mid-HTTP call:
      // promote to "unknown" rather than blindly re-sending!
      const unknownRec: DispatchClaimRecord = {
        ...existing,
        state: "unknown",
        updated_at: nowIso,
        error: existing.error || "worker_died_during_attempted_send",
      };
      await db
        .from("site_settings")
        .update({ value: unknownRec })
        .eq("key", key);
      localActiveClaims.delete(dedupKey);
      return {
        acquired: false,
        state: "unknown",
        reason: "ambiguous_prior_attempt_requires_reconciliation",
        existing: unknownRec,
      };
    }

    const takeoverRec: DispatchClaimRecord = {
      ...initialRecord,
      attempt_count: (existing.attempt_count || 0) + 1,
    };
    const { data: updatedRows, error: updateErr } = await db
      .from("site_settings")
      .update({ value: takeoverRec })
      .eq("key", key)
      .eq("value->>owner_run_id", existing.owner_run_id)
      .select("key");

    if (updateErr || !Array.isArray(updatedRows) || updatedRows.length === 0) {
      localActiveClaims.delete(dedupKey);
      return {
        acquired: false,
        state: "claimed",
        reason: "lost_atomic_takeover_race",
      };
    }

    return { acquired: true, ownerRunId, record: takeoverRec };
  } catch {
    localActiveClaims.delete(dedupKey);
    return {
      acquired: false,
      state: "unknown",
      reason: "claim_db_error",
    };
  }
}

export async function transitionDispatchClaim(
  dedupKey: string,
  ownerRunId: string,
  patch: {
    state: DispatchDeliveryState;
    post_id?: string | null;
    error?: string | null;
  },
  opts?: { db?: ClaimDbLike | null; nowMs?: number }
): Promise<void> {
  const nowIso = new Date(opts?.nowMs ?? Date.now()).toISOString();
  const db = opts?.db !== undefined ? opts.db : (defaultSupabaseAdmin as ClaimDbLike | null);

  if (!db) {
    const existing = localDurableFallback.get(dedupKey);
    if (existing && existing.owner_run_id === ownerRunId) {
      localDurableFallback.set(dedupKey, {
        ...existing,
        state: patch.state,
        updated_at: nowIso,
        post_id: patch.post_id !== undefined ? patch.post_id : existing.post_id,
        error: patch.error !== undefined ? patch.error : existing.error,
      });
    }
    if (patch.state === "confirmed" || patch.state === "failed" || patch.state === "unknown") {
      releaseLocalClaimLockIfOwner(dedupKey, ownerRunId);
    }
    return;
  }

  const key = makeClaimKey(dedupKey);
  try {
    const { data: row } = await db
      .from("site_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    const existing = row ? parseClaimRecord(row.value) : null;
    if (existing && existing.owner_run_id === ownerRunId) {
      const next: DispatchClaimRecord = {
        ...existing,
        state: patch.state,
        updated_at: nowIso,
        post_id: patch.post_id !== undefined ? patch.post_id : existing.post_id,
        error: patch.error !== undefined ? patch.error : existing.error,
      };
      const { error: updErr } = await db
        .from("site_settings")
        .update({ value: next })
        .eq("key", key)
        .eq("value->>owner_run_id", ownerRunId);
      if (updErr) {
        // Fallback plain key update if target DB has TEXT column without JSONB ->> filter support
        await db.from("site_settings").update({ value: next }).eq("key", key);
      }
    }
  } catch {
    // Keep failure non-throwing while releasing in-process lock on terminal states
  } finally {
    if (patch.state === "confirmed" || patch.state === "failed" || patch.state === "unknown") {
      releaseLocalClaimLockIfOwner(dedupKey, ownerRunId);
    }
  }
}
