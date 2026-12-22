/**
 * Lossless, idempotent quarantine for legacy unscoped guest Tradebook drafts.
 * Guarantees:
 *  - Previous quarantined batches are NEVER overwritten or dropped.
 *  - Malformed JSON (source OR existing quarantine) is preserved verbatim inside corruptBackups.
 *  - Source key is removed ONLY after read-back confirms exact persistence.
 *  - QuotaExceededError or write/read-back failure leaves source untouched.
 *  - Unverified guest records are NEVER auto-imported into authenticated accounts.
 */

export const LEGACY_GUEST_TRADES_KEY = "ifx_tradebook_local_trades_v1";
export const QUARANTINED_DRAFTS_KEY = "ifx_tradebook_quarantined_drafts_v1";

export interface QuarantineBatch {
  id: string;
  quarantinedAt: string;
  sourceKey: string;
  count: number;
  duplicateSkipped: number;
  rows: unknown[];
}

export interface QuarantineCorruptBackup {
  id: string;
  quarantinedAt: string;
  sourceKey: string;
  reason: string;
  raw: string;
}

export interface QuarantineEnvelopeV2 {
  version: 2;
  batches: QuarantineBatch[];
  corruptBackups: QuarantineCorruptBackup[];
  seenFingerprints: string[];
}

export interface QuarantineResult {
  status: "empty" | "quarantined" | "already_quarantined" | "error";
  addedRows: number;
  duplicateSkipped: number;
  corruptCaptured: number;
  preservedSource: boolean;
  message: string;
}

function stableRowFingerprint(row: unknown): string {
  if (row && typeof row === "object" && !Array.isArray(row)) {
    const r = row as Record<string, unknown>;
    const ticket = String(r.ticket ?? r.ticket_number ?? "").trim();
    const symbol = String(r.symbol ?? "").trim().toUpperCase();
    const dir = String(r.direction ?? "").trim().toUpperCase();
    const openTime = String(r.openTime ?? r.open_time ?? "").trim();
    const closeTime = String(r.closeTime ?? r.close_time ?? "").trim();
    const lots = String(r.lots ?? "").trim();
    const openPx = String(r.openPrice ?? r.open_price ?? "").trim();
    const closePx = String(r.closePrice ?? r.close_price ?? "").trim();
    const pnl = String(r.pnl ?? "").trim();
    return [ticket, symbol, dir, lots, openTime, closeTime, openPx, closePx, pnl].join("|");
  }
  return `raw:${JSON.stringify(row)}`;
}

function makeEmptyEnvelope(): QuarantineEnvelopeV2 {
  return { version: 2, batches: [], corruptBackups: [], seenFingerprints: [] };
}

function readExistingEnvelope(storage: Storage, nowIso: string): {
  envelope: QuarantineEnvelopeV2;
  corruptCaptured: number;
} {
  const raw = storage.getItem(QUARANTINED_DRAFTS_KEY);
  if (!raw) return { envelope: makeEmptyEnvelope(), corruptCaptured: 0 };

  try {
    const parsed = JSON.parse(raw) as unknown;
    // Already V2
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      (parsed as Record<string, unknown>).version === 2 &&
      Array.isArray((parsed as Record<string, unknown>).batches)
    ) {
      const p = parsed as Partial<QuarantineEnvelopeV2>;
      const env: QuarantineEnvelopeV2 = {
        version: 2,
        batches: Array.isArray(p.batches) ? [...p.batches] : [],
        corruptBackups: Array.isArray(p.corruptBackups) ? [...p.corruptBackups] : [],
        seenFingerprints: Array.isArray(p.seenFingerprints) ? [...p.seenFingerprints] : [],
      };
      return { envelope: env, corruptCaptured: 0 };
    }
    // Upgrade legacy V1 single-batch envelope losslessly
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      Array.isArray((parsed as Record<string, unknown>).rows)
    ) {
      const v1 = parsed as { quarantinedAt?: string; rows: unknown[] };
      const fps = v1.rows.map(stableRowFingerprint);
      const env: QuarantineEnvelopeV2 = {
        version: 2,
        batches: [
          {
            id: `legacy-${v1.quarantinedAt || nowIso}`,
            quarantinedAt: v1.quarantinedAt || nowIso,
            sourceKey: LEGACY_GUEST_TRADES_KEY,
            count: v1.rows.length,
            duplicateSkipped: 0,
            rows: v1.rows,
          },
        ],
        corruptBackups: [],
        seenFingerprints: Array.from(new Set(fps)),
      };
      return { envelope: env, corruptCaptured: 0 };
    }
  } catch {
    // Fall through to corrupt backup preservation
  }

  const env = makeEmptyEnvelope();
  env.corruptBackups.push({
    id: `corrupt-existing-${nowIso}-${Math.random().toString(36).slice(2, 7)}`,
    quarantinedAt: nowIso,
    sourceKey: QUARANTINED_DRAFTS_KEY,
    reason: "Unrecognized or malformed existing quarantine payload preserved verbatim.",
    raw,
  });
  return { envelope: env, corruptCaptured: 1 };
}

export function quarantineLegacyGuestTrades(
  storage: Storage,
  nowIso = new Date().toISOString()
): QuarantineResult {
  let rawSource: string | null = null;
  try {
    rawSource = storage.getItem(LEGACY_GUEST_TRADES_KEY);
  } catch {
    return {
      status: "error",
      addedRows: 0,
      duplicateSkipped: 0,
      corruptCaptured: 0,
      preservedSource: true,
      message: "Browser storage could not be read; guest drafts were left untouched.",
    };
  }

  if (rawSource === null || rawSource.trim() === "") {
    return {
      status: "empty",
      addedRows: 0,
      duplicateSkipped: 0,
      corruptCaptured: 0,
      preservedSource: false,
      message: "",
    };
  }

  let loaded: { envelope: QuarantineEnvelopeV2; corruptCaptured: number };
  try {
    loaded = readExistingEnvelope(storage, nowIso);
  } catch {
    return {
      status: "error",
      addedRows: 0,
      duplicateSkipped: 0,
      corruptCaptured: 0,
      preservedSource: true,
      message: "Unable to read existing quarantine storage; guest drafts were preserved untouched.",
    };
  }

  const envelope = loaded.envelope;
  const seen = new Set<string>(envelope.seenFingerprints);
  let addedRows = 0;
  let duplicateSkipped = 0;
  let corruptCaptured = loaded.corruptCaptured;

  let parsedSource: unknown = null;
  let sourceMalformed = false;
  try {
    parsedSource = JSON.parse(rawSource);
  } catch {
    sourceMalformed = true;
  }

  if (sourceMalformed || !Array.isArray(parsedSource)) {
    const alreadyBackedUp = envelope.corruptBackups.some(
      (b) => b.sourceKey === LEGACY_GUEST_TRADES_KEY && b.raw === rawSource
    );
    if (!alreadyBackedUp) {
      envelope.corruptBackups.push({
        id: `corrupt-source-${nowIso}-${Math.random().toString(36).slice(2, 7)}`,
        quarantinedAt: nowIso,
        sourceKey: LEGACY_GUEST_TRADES_KEY,
        reason: sourceMalformed
          ? "Malformed JSON in legacy guest trades preserved verbatim."
          : "Non-array legacy guest trades payload preserved verbatim.",
        raw: rawSource,
      });
      corruptCaptured += 1;
    }
  } else if (parsedSource.length > 0) {
    const uniqueRows: unknown[] = [];
    for (const row of parsedSource) {
      const fp = stableRowFingerprint(row);
      if (seen.has(fp)) {
        duplicateSkipped += 1;
      } else {
        seen.add(fp);
        uniqueRows.push(row);
      }
    }
    if (uniqueRows.length > 0) {
      envelope.batches.push({
        id: `batch-${nowIso}-${Math.random().toString(36).slice(2, 7)}`,
        quarantinedAt: nowIso,
        sourceKey: LEGACY_GUEST_TRADES_KEY,
        count: uniqueRows.length,
        duplicateSkipped,
        rows: uniqueRows,
      });
      addedRows = uniqueRows.length;
    }
  }

  envelope.seenFingerprints = Array.from(seen);
  const serialized = JSON.stringify(envelope);

  try {
    storage.setItem(QUARANTINED_DRAFTS_KEY, serialized);
    const verified = storage.getItem(QUARANTINED_DRAFTS_KEY);
    if (verified !== serialized) {
      return {
        status: "error",
        addedRows: 0,
        duplicateSkipped,
        corruptCaptured: 0,
        preservedSource: true,
        message: "Quarantine persistence verification failed; legacy guest drafts remain preserved in place.",
      };
    }
    storage.removeItem(LEGACY_GUEST_TRADES_KEY);
  } catch {
    return {
      status: "error",
      addedRows: 0,
      duplicateSkipped,
      corruptCaptured: 0,
      preservedSource: true,
      message: "Device storage is full or unavailable; legacy guest drafts were NOT deleted.",
    };
  }

  if (addedRows === 0 && corruptCaptured === 0) {
    return {
      status: "already_quarantined",
      addedRows: 0,
      duplicateSkipped,
      corruptCaptured: 0,
      preservedSource: false,
      message:
        duplicateSkipped > 0
          ? `${duplicateSkipped} duplicate guest draft trade(s) already exist in device quarantine (no account data modified).`
          : "",
    };
  }

  return {
    status: "quarantined",
    addedRows,
    duplicateSkipped,
    corruptCaptured,
    preservedSource: false,
    message:
      corruptCaptured > 0 && addedRows === 0
        ? "Unreadable legacy guest trade data was backed up verbatim on this device (not auto-imported into your account)."
        : `${addedRows} legacy guest draft trade(s) were safely quarantined on this device${duplicateSkipped > 0 ? ` (${duplicateSkipped} duplicate(s) skipped)` : ""} — not auto-imported to protect account isolation.`,
  };
}
