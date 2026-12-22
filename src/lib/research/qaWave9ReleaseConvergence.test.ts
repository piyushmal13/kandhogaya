import { describe, expect, it } from "vitest";
import {
  convertCurrencyAmount,
  resolveInstrumentMargin,
  resolveUsdPerPipPerLot,
} from "../calculatorSpecs";
import { resolveCanonicalInstrument } from "../../../shared/contracts/research/marketData";
import { validateHistory } from "./history";
import {
  isolateLegacyUnscopedPrefs,
  QUARANTINED_PREFS_STORAGE_KEY,
  readScopedJson,
  readScopedValue,
  scopedKey,
  writeScopedJson,
  writeScopedValue,
  type StorageLike,
} from "../journal/identityScopedStorage";
import { validateGovernance } from "../../../scripts/verify-engineering-governance.mjs";

function makeMemoryStorage(initial: Record<string, string> = {}, failWrites = false): StorageLike & { dump(): Record<string, string> } {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (failWrites) throw new Error("QuotaExceededError");
      store.set(k, v);
    },
    removeItem(k: string) {
      store.delete(k);
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

describe("Infinity OS Release Convergence Oracles (D-06-04, D-02-02, D-06-01, Governance)", () => {
  it("D-06-04: EURJPY, USDJPY, USDCAD return typed unavailable when cross quotes are missing and compute exact USD values when present", () => {
    // Missing quotes must NOT fall back to arbitrary static numbers
    const missingEurJpy = resolveUsdPerPipPerLot("EURJPY", {});
    expect(missingEurJpy.available).toBe(false);
    expect(missingEurJpy.usdPerPipPerLot).toBeNull();

    // Even if only EURJPY is present (missing USDJPY & EURUSD), must NOT divide by EURJPY itself!
    const onlyEurJpy = resolveUsdPerPipPerLot("EURJPY", { EURJPY: 162.0 });
    expect(onlyEurJpy.available).toBe(false);

    // Valid USDJPY direct rate: (0.01 * 100,000) / 150 = 6.67 USD/pip
    const withUsdJpy = resolveUsdPerPipPerLot("EURJPY", { USDJPY: 150 });
    expect(withUsdJpy).toMatchObject({ available: true, usdPerPipPerLot: 6.67, quoteCurrency: "JPY" });

    // Valid derived cross (EURJPY / EURUSD = 162 / 1.08 = 150) => 6.67 USD/pip
    const derived = resolveUsdPerPipPerLot("EURJPY", { EURJPY: 162, EURUSD: 1.08 });
    expect(derived).toMatchObject({ available: true, usdPerPipPerLot: 6.67, rateUsed: 150 });

    // USDCAD exact cross
    expect(resolveUsdPerPipPerLot("USDCAD", {}).available).toBe(false);
    expect(resolveUsdPerPipPerLot("USDCAD", { USDCAD: 1.4 })).toMatchObject({
      available: true,
      usdPerPipPerLot: 7.14,
      quoteCurrency: "CAD",
    });

    // USD-quoted spot FX invariant: fixed $10.00/pip per standard lot
    expect(resolveUsdPerPipPerLot("EURUSD", {})).toMatchObject({
      available: true,
      usdPerPipPerLot: 10.0,
      source: "fixed_usd_quote",
    });

    // Margin oracle: EURJPY base is EUR, never flat $100k USDJPY notional!
    expect(
      resolveInstrumentMargin({ symbol: "EURJPY", lots: 1, price: 162, leverage: 100, liveQuotes: {} }).available
    ).toBe(false);
    expect(
      resolveInstrumentMargin({
        symbol: "EURJPY",
        lots: 1,
        price: 162,
        leverage: 100,
        liveQuotes: { EURUSD: 1.08 },
      })
    ).toEqual({ available: true, notionalUsd: 108000, requiredMarginUsd: 1080 });

    // Currency conversions across USD, EUR, JPY, CAD
    const quotes = { EURUSD: 1.1, USDJPY: 150, USDCAD: 1.4 };
    expect(convertCurrencyAmount(100, "EUR", "USD", quotes)).toEqual({ available: true, value: 110 });
    expect(convertCurrencyAmount(100, "USD", "JPY", quotes)).toEqual({ available: true, value: 15000 });
    expect(convertCurrencyAmount(140, "CAD", "USD", quotes)).toEqual({ available: true, value: 100 });
    expect(convertCurrencyAmount(100, "EUR", "JPY", {}).available).toBe(false);
  });

  it("D-02-02: Preserves GC=F/SI=F/CL=F futures identity and propagates explicit proxy provenance", () => {
    const gcDirect = resolveCanonicalInstrument("GC=F");
    expect(gcDirect).toMatchObject({ canonical: "GC=F", providerSymbol: "GC=F", contractType: "futures", isProxy: false });

    const xauProxy = resolveCanonicalInstrument("XAUUSD");
    expect(xauProxy).toMatchObject({
      canonical: "XAUUSD",
      providerSymbol: "GC=F",
      contractType: "futures",
      isProxy: true,
    });
    expect(xauProxy?.provenanceLabel).toMatch(/GC=F/);
    expect(xauProxy?.provenanceLabel).toMatch(/not OTC XAUUSD spot/i);

    const eurusd = resolveCanonicalInstrument("EURUSD");
    expect(eurusd).toMatchObject({ contractType: "spot", isProxy: false });

    const bars = Array.from({ length: 14 }, (_, i) => ({
      time: 1_700_000_000 + i * 3600,
      open: 2650,
      high: 2655,
      low: 2648,
      close: 2652,
    }));
    const validated = validateHistory(
      { symbol: "XAUUSD", timeframe: "1h", source: "Yahoo Finance", candles: bars, instrument: xauProxy },
      "XAUUSD",
      "1h",
      1_700_200_000_000
    );
    expect(validated.label).toContain("GC=F");
  });

  it("D-06-01: Identity-scoped storage isolates User A, User B, and Guest, and quarantines unscoped prefs safely under quota errors", () => {
    const storage = makeMemoryStorage({
      ifx_tradebook_active_account_v1: "acct-legacy",
      ifx_tradebook_rules: JSON.stringify({ maxRiskPerTradePct: 2 }),
    });

    // Simulate quota failure during quarantine: source unscoped keys MUST NOT be deleted
    const quotaFailStorage = makeMemoryStorage(storage.dump(), true);
    const failOutcome = isolateLegacyUnscopedPrefs(quotaFailStorage, "user-a-111");
    expect(failOutcome.failed).toBe(2);
    expect(quotaFailStorage.getItem("ifx_tradebook_active_account_v1")).toBe("acct-legacy");

    // Normal quarantine under User A moves unscoped prefs to quarantine and deletes unscoped source
    const okOutcome = isolateLegacyUnscopedPrefs(storage, "user-a-111");
    expect(okOutcome.quarantined).toBe(2);
    expect(storage.getItem("ifx_tradebook_active_account_v1")).toBeNull();
    expect(storage.getItem(QUARANTINED_PREFS_STORAGE_KEY)).toContain("acct-legacy");

    // User A writes scoped prefs & rules
    expect(writeScopedValue(storage, "user-a-111", "active_account", "acct-A")).toBe(true);
    expect(writeScopedJson(storage, "user-a-111", "rules", { maxRiskPerTradePct: 0.5 })).toBe(true);
    // Data minimization: authenticated user cannot persist full local_trades array
    expect(writeScopedJson(storage, "user-a-111", "local_trades", [{ id: "t1" }])).toBe(false);

    // Synthetic User B cannot see User A's scoped data or legacy quarantined data
    expect(scopedKey("user-a-111", "rules")).not.toBe(scopedKey("user-b-222", "rules"));
    expect(readScopedValue(storage, "user-b-222", "active_account")).toBeNull();
    expect(readScopedJson(storage, "user-b-222", "rules")).toBeNull();

    // Guest has its own isolated sandbox namespace
    expect(writeScopedJson(storage, null, "local_trades", [{ id: "guest-t1" }])).toBe(true);
    expect(readScopedJson(storage, null, "local_trades")).toEqual([{ id: "guest-t1" }]);
  });

  it("Governance validator enforces schema, acyclic dependencies, and evidence/attestation integrity", () => {
    const res = validateGovernance(true);
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
  });
});
