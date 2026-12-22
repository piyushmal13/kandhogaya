/**
 * Versioned Identity-Scoped Tradebook Persistence Contract (D-06-01).
 *
 * Security & privacy invariants:
 * 1. Authenticated user state (`user:<uid>`) and guest state (`guest`) live in
 *    disjoint namespaces (`ifx_tb_v2:<scope>:<slot>`).
 * 2. Legacy unscoped keys are NEVER auto-assigned to any authenticated user:
 *    they are losslessly quarantined in `ifx_tradebook_quarantined_prefs_v1`
 *    (and trades via `guestDraftQuarantine.ts`) with destination verification
 *    before source removal.
 * 3. Cross-tab identity synchronization uses `ifx_tradebook_identity_epoch_v1` so
 *    logout or user switching in one tab triggers in-memory purge across tabs.
 */

export const IDENTITY_EPOCH_STORAGE_KEY = "ifx_tradebook_identity_epoch_v1";
export const QUARANTINED_PREFS_STORAGE_KEY = "ifx_tradebook_quarantined_prefs_v1";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ScopedSlot =
  | "active_account"
  | "account_profiles"
  | "starting_balance"
  | "local_trades"
  | "local_logbook"
  | "rules"
  | "interrogations"
  | `debrief_count_${string}`;

const LEGACY_PREF_KEYS: Readonly<Record<string, ScopedSlot>> = {
  ifx_tradebook_active_account_v1: "active_account",
  ifx_tradebook_account_profiles_v1: "account_profiles",
  ifx_tradebook_starting_balance_v1: "starting_balance",
  ifx_tradebook_rules: "rules",
  ifx_tradebook_interrogations: "interrogations",
  ifx_tradebook_local_logbook_v1: "local_logbook",
};

export function resolveIdentityScope(userId?: string | null): string {
  const clean = typeof userId === "string" ? userId.trim() : "";
  if (!clean) return "guest";
  const safe = clean.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
  return safe ? `user:${safe}` : "guest";
}

export function scopedKey(userId: string | null | undefined, slot: ScopedSlot): string {
  return `ifx_tb_v2:${resolveIdentityScope(userId)}:${slot}`;
}

export function readScopedValue(
  storage: StorageLike | null | undefined,
  userId: string | null | undefined,
  slot: ScopedSlot
): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(scopedKey(userId, slot));
  } catch {
    return null;
  }
}

export function writeScopedValue(
  storage: StorageLike | null | undefined,
  userId: string | null | undefined,
  slot: ScopedSlot,
  value: string
): boolean {
  if (!storage) return false;
  // Data minimization: never persist full guest trade arrays under an authenticated user namespace
  if (resolveIdentityScope(userId) !== "guest" && slot === "local_trades") {
    return false;
  }
  const key = scopedKey(userId, slot);
  try {
    storage.setItem(key, value);
    return storage.getItem(key) === value;
  } catch {
    return false;
  }
}

export function readScopedJson<T>(
  storage: StorageLike | null | undefined,
  userId: string | null | undefined,
  slot: ScopedSlot
): T | null {
  const raw = readScopedValue(storage, userId, slot);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeScopedJson(
  storage: StorageLike | null | undefined,
  userId: string | null | undefined,
  slot: ScopedSlot,
  value: unknown
): boolean {
  try {
    return writeScopedValue(storage, userId, slot, JSON.stringify(value));
  } catch {
    return false;
  }
}

export interface QuarantinedPrefsEnvelope {
  version: 1;
  quarantinedAt: string;
  entries: Record<string, string>;
}

/**
 * Handles legacy unscoped keys safely without cross-account leakage:
 * - Guest session: migrates legacy unscoped keys into the `guest` namespace only
 *   after verifying destination persistence (`getItem === raw`).
 * - Authenticated session: NEVER assigns ambiguous legacy keys to the signed-in
 *   user; quarantines them losslessly into `ifx_tradebook_quarantined_prefs_v1`.
 */
export function isolateLegacyUnscopedPrefs(
  storage: StorageLike | null | undefined,
  currentUserId: string | null | undefined
): { migrated: number; quarantined: number; failed: number } {
  if (!storage) return { migrated: 0, quarantined: 0, failed: 0 };

  const isGuest = resolveIdentityScope(currentUserId) === "guest";
  let migrated = 0;
  let quarantined = 0;
  let failed = 0;

  if (isGuest) {
    for (const [legacyKey, slot] of Object.entries(LEGACY_PREF_KEYS)) {
      let raw: string | null = null;
      try {
        raw = storage.getItem(legacyKey);
      } catch {
        continue;
      }
      if (!raw) continue;

      const destKey = scopedKey(null, slot);
      try {
        if (!storage.getItem(destKey)) {
          storage.setItem(destKey, raw);
          if (storage.getItem(destKey) !== raw) {
            failed += 1;
            continue;
          }
        }
        storage.removeItem(legacyKey);
        migrated += 1;
      } catch {
        failed += 1;
      }
    }
    return { migrated, quarantined, failed };
  }

  // Authenticated load: quarantine any remaining unscoped legacy keys losslessly
  const collected: Record<string, string> = {};
  for (const legacyKey of Object.keys(LEGACY_PREF_KEYS)) {
    try {
      const raw = storage.getItem(legacyKey);
      if (raw !== null && raw !== "") {
        collected[legacyKey] = raw;
      }
    } catch {
      // ignore read failure
    }
  }

  if (Object.keys(collected).length === 0) {
    return { migrated: 0, quarantined: 0, failed: 0 };
  }

  let existingEntries: Record<string, string> = {};
  try {
    const prevRaw = storage.getItem(QUARANTINED_PREFS_STORAGE_KEY);
    if (prevRaw) {
      const parsed = JSON.parse(prevRaw) as Partial<QuarantinedPrefsEnvelope>;
      if (parsed && parsed.entries && typeof parsed.entries === "object") {
        existingEntries = parsed.entries;
      }
    }
  } catch {
    // Preserve incoming entries even if old quarantine JSON was corrupted
  }

  const envelope: QuarantinedPrefsEnvelope = {
    version: 1,
    quarantinedAt: new Date().toISOString(),
    entries: { ...existingEntries, ...collected },
  };
  const serialized = JSON.stringify(envelope);

  try {
    storage.setItem(QUARANTINED_PREFS_STORAGE_KEY, serialized);
    if (storage.getItem(QUARANTINED_PREFS_STORAGE_KEY) !== serialized) {
      return { migrated: 0, quarantined: 0, failed: Object.keys(collected).length };
    }
  } catch {
    return { migrated: 0, quarantined: 0, failed: Object.keys(collected).length };
  }

  for (const legacyKey of Object.keys(collected)) {
    try {
      storage.removeItem(legacyKey);
      quarantined += 1;
    } catch {
      failed += 1;
    }
  }
  return { migrated, quarantined, failed };
}

export function publishIdentityEpoch(
  storage: StorageLike | null | undefined,
  userId: string | null | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(
      IDENTITY_EPOCH_STORAGE_KEY,
      JSON.stringify({ scope: resolveIdentityScope(userId), ts: Date.now() })
    );
  } catch {
    // Non-fatal under quota exhaustion
  }
}
