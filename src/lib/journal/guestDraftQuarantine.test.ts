import { describe, expect, it } from "vitest";
import {
  LEGACY_GUEST_TRADES_KEY,
  QUARANTINED_DRAFTS_KEY,
  quarantineLegacyGuestTrades,
  type QuarantineEnvelopeV2,
} from "./guestDraftQuarantine";

function createMemoryStorage(initial: Record<string, string> = {}, failSet = false): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      if (failSet) throw new Error("QuotaExceededError");
      map.set(key, value);
    },
  };
}

describe("quarantineLegacyGuestTrades — lossless & idempotent isolation", () => {
  it("preserves prior V1 quarantine AND appends subsequent guest drafts without data loss", () => {
    const store = createMemoryStorage({
      [QUARANTINED_DRAFTS_KEY]: JSON.stringify({
        quarantinedAt: "2026-12-20T00:00:00.000Z",
        count: 1,
        rows: [{ ticket: "101", symbol: "EURUSD", direction: "BUY", lots: 0.5, pnl: 20 }],
      }),
      [LEGACY_GUEST_TRADES_KEY]: JSON.stringify([
        { ticket: "101", symbol: "EURUSD", direction: "BUY", lots: 0.5, pnl: 20 }, // duplicate
        { ticket: "102", symbol: "GBPUSD", direction: "SELL", lots: 1.0, pnl: -35 }, // NEW draft!
      ]),
    });

    const result = quarantineLegacyGuestTrades(store, "2026-12-21T10:00:00.000Z");
    expect(result.status).toBe("quarantined");
    expect(result.addedRows).toBe(1);
    expect(result.duplicateSkipped).toBe(1);
    expect(store.getItem(LEGACY_GUEST_TRADES_KEY)).toBeNull();

    const env = JSON.parse(store.getItem(QUARANTINED_DRAFTS_KEY)!) as QuarantineEnvelopeV2;
    expect(env.version).toBe(2);
    expect(env.batches).toHaveLength(2);
    expect(env.batches[0].rows).toHaveLength(1);
    expect(env.batches[1].rows).toHaveLength(1);
    expect((env.batches[1].rows[0] as { ticket: string }).ticket).toBe("102");
  });

  it("never deletes source guest drafts when storage write fails (QuotaExceededError)", () => {
    const rawGuest = JSON.stringify([{ ticket: "999", symbol: "XAUUSD", direction: "BUY", lots: 0.1, pnl: 10 }]);
    const store = createMemoryStorage({ [LEGACY_GUEST_TRADES_KEY]: rawGuest }, true);

    const result = quarantineLegacyGuestTrades(store, "2026-12-21T10:00:00.000Z");
    expect(result.status).toBe("error");
    expect(result.preservedSource).toBe(true);
    expect(store.getItem(LEGACY_GUEST_TRADES_KEY)).toBe(rawGuest);
  });

  it("preserves malformed existing quarantine AND malformed incoming payload verbatim", () => {
    const store = createMemoryStorage({
      [QUARANTINED_DRAFTS_KEY]: "{broken-existing",
      [LEGACY_GUEST_TRADES_KEY]: "{broken-incoming",
    });

    const result = quarantineLegacyGuestTrades(store, "2026-12-21T10:00:00.000Z");
    expect(result.status).toBe("quarantined");
    expect(result.corruptCaptured).toBe(2);
    expect(store.getItem(LEGACY_GUEST_TRADES_KEY)).toBeNull();

    const env = JSON.parse(store.getItem(QUARANTINED_DRAFTS_KEY)!) as QuarantineEnvelopeV2;
    expect(env.corruptBackups.map((b) => b.raw)).toEqual(["{broken-existing", "{broken-incoming"]);
  });

  it("handles second identical run idempotently without losing rows", () => {
    const store = createMemoryStorage({
      [LEGACY_GUEST_TRADES_KEY]: JSON.stringify([{ ticket: "50", symbol: "USDJPY", direction: "BUY", lots: 0.2, pnl: 5 }]),
    });
    expect(quarantineLegacyGuestTrades(store, "2026-12-21T10:00:00.000Z").addedRows).toBe(1);
    store.setItem(
      LEGACY_GUEST_TRADES_KEY,
      JSON.stringify([{ ticket: "50", symbol: "USDJPY", direction: "BUY", lots: 0.2, pnl: 5 }])
    );
    const second = quarantineLegacyGuestTrades(store, "2026-12-21T10:05:00.000Z");
    expect(second.status).toBe("already_quarantined");
    expect(second.duplicateSkipped).toBe(1);
    const env = JSON.parse(store.getItem(QUARANTINED_DRAFTS_KEY)!) as QuarantineEnvelopeV2;
    expect(env.batches).toHaveLength(1);
    expect(env.batches[0].rows).toHaveLength(1);
  });
});
