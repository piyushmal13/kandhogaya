/**
 * Institutional Contract & Pip Specification Registry (10 Precision Calculators)
 * Fixes hardcoded 10000x/100x bugs on XAUUSD, BTCUSD, US30, NAS100, and JPY crosses.
 */

export interface InstrumentSpec {
  symbol: string;
  label: string;
  assetClass: "fx_usd" | "fx_jpy" | "fx_cross" | "metal" | "energy" | "crypto" | "index";
  contractSize: number; // Units per 1.0 standard lot
  pipSize: number; // Price movement equal to 1 pip / standard point
  decimals: number;
  usdPerPipPerLot: number; // Approximate USD value per 1 pip at 1.0 lot
  typicalSpreadPips: number;
  longSwapPerLot: number; // Approximate overnight financing USD / lot / night
  shortSwapPerLot: number;
}

export const INSTRUMENT_SPECS: Record<string, InstrumentSpec> = {
  EURUSD: {
    symbol: "EURUSD",
    label: "EUR/USD",
    assetClass: "fx_usd",
    contractSize: 100000,
    pipSize: 0.0001,
    decimals: 5,
    usdPerPipPerLot: 10.0,
    typicalSpreadPips: 0.1,
    longSwapPerLot: -7.4,
    shortSwapPerLot: 2.1,
  },
  GBPUSD: {
    symbol: "GBPUSD",
    label: "GBP/USD",
    assetClass: "fx_usd",
    contractSize: 100000,
    pipSize: 0.0001,
    decimals: 5,
    usdPerPipPerLot: 10.0,
    typicalSpreadPips: 0.2,
    longSwapPerLot: -3.2,
    shortSwapPerLot: -1.8,
  },
  AUDUSD: {
    symbol: "AUDUSD",
    label: "AUD/USD",
    assetClass: "fx_usd",
    contractSize: 100000,
    pipSize: 0.0001,
    decimals: 5,
    usdPerPipPerLot: 10.0,
    typicalSpreadPips: 0.2,
    longSwapPerLot: -4.1,
    shortSwapPerLot: 0.6,
  },
  USDJPY: {
    symbol: "USDJPY",
    label: "USD/JPY",
    assetClass: "fx_jpy",
    contractSize: 100000,
    pipSize: 0.01,
    decimals: 3,
    usdPerPipPerLot: 6.55,
    typicalSpreadPips: 0.2,
    longSwapPerLot: 6.8,
    shortSwapPerLot: -14.2,
  },
  EURJPY: {
    symbol: "EURJPY",
    label: "EUR/JPY",
    assetClass: "fx_jpy",
    contractSize: 100000,
    pipSize: 0.01,
    decimals: 3,
    usdPerPipPerLot: 6.55,
    typicalSpreadPips: 0.5,
    longSwapPerLot: 3.1,
    shortSwapPerLot: -11.4,
  },
  USDCAD: {
    symbol: "USDCAD",
    label: "USD/CAD",
    assetClass: "fx_cross",
    contractSize: 100000,
    pipSize: 0.0001,
    decimals: 5,
    usdPerPipPerLot: 7.25,
    typicalSpreadPips: 0.4,
    longSwapPerLot: 1.4,
    shortSwapPerLot: -6.1,
  },
  XAUUSD: {
    symbol: "XAUUSD",
    label: "XAU/USD (Gold)",
    assetClass: "metal",
    contractSize: 100, // 100 troy oz per 1.0 standard lot
    pipSize: 0.1, // $0.10 move = 1 pip ($10/lot)
    decimals: 2,
    usdPerPipPerLot: 10.0,
    typicalSpreadPips: 1.2,
    longSwapPerLot: -18.5,
    shortSwapPerLot: 5.2,
  },
  BTCUSD: {
    symbol: "BTCUSD",
    label: "BTC/USD",
    assetClass: "crypto",
    contractSize: 1, // 1 BTC per 1.0 standard lot
    pipSize: 1.0, // $1 move = $1 per 1.0 lot
    decimals: 2,
    usdPerPipPerLot: 1.0,
    typicalSpreadPips: 18.0,
    longSwapPerLot: -24.0,
    shortSwapPerLot: -12.0,
  },
  ETHUSD: {
    symbol: "ETHUSD",
    label: "ETH/USD",
    assetClass: "crypto",
    contractSize: 1,
    pipSize: 1.0,
    decimals: 2,
    usdPerPipPerLot: 1.0,
    typicalSpreadPips: 1.8,
    longSwapPerLot: -3.2,
    shortSwapPerLot: -1.6,
  },
  SOLUSD: {
    symbol: "SOLUSD",
    label: "SOL/USD",
    assetClass: "crypto",
    contractSize: 1,
    pipSize: 0.1,
    decimals: 2,
    usdPerPipPerLot: 0.1,
    typicalSpreadPips: 0.25,
    longSwapPerLot: -0.45,
    shortSwapPerLot: -0.25,
  },
  XRPUSD: {
    symbol: "XRPUSD",
    label: "XRP/USD",
    assetClass: "crypto",
    contractSize: 100,
    pipSize: 0.001,
    decimals: 4,
    usdPerPipPerLot: 0.1,
    typicalSpreadPips: 0.4,
    longSwapPerLot: -0.3,
    shortSwapPerLot: -0.15,
  },
  BNBUSD: {
    symbol: "BNBUSD",
    label: "BNB/USD",
    assetClass: "crypto",
    contractSize: 1,
    pipSize: 0.1,
    decimals: 2,
    usdPerPipPerLot: 0.1,
    typicalSpreadPips: 0.5,
    longSwapPerLot: -0.8,
    shortSwapPerLot: -0.4,
  },
  US30: {
    symbol: "US30",
    label: "US30 (Dow Jones)",
    assetClass: "index",
    contractSize: 1,
    pipSize: 1.0,
    decimals: 1,
    usdPerPipPerLot: 1.0,
    typicalSpreadPips: 1.5,
    longSwapPerLot: -5.4,
    shortSwapPerLot: 1.2,
  },
  NAS100: {
    symbol: "NAS100",
    label: "NAS100 (Nasdaq)",
    assetClass: "index",
    contractSize: 1,
    pipSize: 1.0,
    decimals: 1,
    usdPerPipPerLot: 1.0,
    typicalSpreadPips: 1.0,
    longSwapPerLot: -4.8,
    shortSwapPerLot: 1.0,
  },
};

export function findInstrumentSpec(symbol: string): InstrumentSpec | null {
  const clean = symbol.replaceAll("/", "").replaceAll(" ", "").replaceAll("-", "").toUpperCase().trim();
  const normalized = clean.endsWith("USDT") ? clean.replace(/USDT$/, "USD") : clean;
  return INSTRUMENT_SPECS[normalized] ?? null;
}

export function getInstrumentSpec(symbol: string): InstrumentSpec {
  const spec = findInstrumentSpec(symbol);
  if (!spec) throw new Error(`Unsupported instrument: ${symbol}`);
  return spec;
}

export function isValidLotSizingInput(
  balance: number,
  riskPercent: number,
  stopLossPips: number,
  pipValuePerLot: number
): boolean {
  return [balance, riskPercent, stopLossPips, pipValuePerLot].every(
    value => Number.isFinite(value) && value > 0
  );
}

export interface CryptoPerpCalculation {
  maxRiskUsd: number;
  stopDistancePct: number;
  coinQuantity: number;
  notionalUsd: number;
  initialMarginUsd: number;
  liquidationPrice: number;
  liquidationDistancePct: number;
  roundTripFeesUsd: number;
  fundingCostUsd: number;
  grossRewardUsd: number;
  netRewardUsd: number;
  netRoePct: number;
  riskRewardRatio: number;
}

/**
 * Deterministic Perpetual Futures & Spot Crypto Position Sizer.
 * Computes exact coin size from stop-loss %, isolated liquidation buffer,
 * 8-hour funding cost bleed, and round-trip exchange fees.
 */
export function calculateCryptoPerpPosition(opts: {
  accountBalanceUsd: number;
  riskPct: number;
  leverage: number;
  side: "LONG" | "SHORT";
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  feeBps?: number;
  fundingRate8hPct?: number;
  holdDays?: number;
}): CryptoPerpCalculation {
  const bal = Math.max(0, opts.accountBalanceUsd);
  const riskPct = Math.max(0.05, Math.min(100, opts.riskPct));
  const lev = Math.max(1, Math.min(125, opts.leverage));
  const entry = Math.max(0.0001, opts.entryPrice);
  const stop = Math.max(0.0001, opts.stopLossPrice);
  const tp = Math.max(0.0001, opts.takeProfitPrice);
  const feeRate = Math.max(0, opts.feeBps ?? 5) / 10_000;
  const funding8h = (opts.fundingRate8hPct ?? 0.01) / 100;
  const days = Math.max(0, opts.holdDays ?? 2);

  const maxRiskUsd = bal * (riskPct / 100);
  const stopDelta = Math.max(0.000001, Math.abs(entry - stop));
  const stopDistancePct = (stopDelta / entry) * 100;

  // Risk-based coin quantity before leverage cap
  const rawCoins = maxRiskUsd / stopDelta;
  const maxNotionalAtLeverage = bal * lev;
  const rawNotional = rawCoins * entry;
  const notionalUsd = Math.min(rawNotional, maxNotionalAtLeverage);
  const coinQuantity = notionalUsd / entry;
  const initialMarginUsd = notionalUsd / lev;

  // Maintenance margin factor (~0.5% for major USDT perps)
  const maintRate = 0.005;
  const liqMoveFrac = Math.max(0.002, 1 / lev - maintRate);
  const liquidationPrice =
    opts.side === "LONG"
      ? Math.max(0, entry * (1 - liqMoveFrac))
      : entry * (1 + liqMoveFrac);
  const liquidationDistancePct = (Math.abs(entry - liquidationPrice) / entry) * 100;

  const roundTripFeesUsd = notionalUsd * feeRate * 2;
  const fundingCostUsd = notionalUsd * funding8h * (days * 3);

  const favorableDelta =
    opts.side === "LONG" ? Math.max(0, tp - entry) : Math.max(0, entry - tp);
  const grossRewardUsd = coinQuantity * favorableDelta;
  const netRewardUsd = grossRewardUsd - roundTripFeesUsd - fundingCostUsd;
  const netRoePct = initialMarginUsd > 0 ? (netRewardUsd / initialMarginUsd) * 100 : 0;
  const riskRewardRatio = maxRiskUsd > 0 ? netRewardUsd / maxRiskUsd : 0;

  return {
    maxRiskUsd: Number(maxRiskUsd.toFixed(2)),
    stopDistancePct: Number(stopDistancePct.toFixed(2)),
    coinQuantity: Number(coinQuantity.toFixed(4)),
    notionalUsd: Number(notionalUsd.toFixed(2)),
    initialMarginUsd: Number(initialMarginUsd.toFixed(2)),
    liquidationPrice: Number(liquidationPrice.toFixed(entry >= 100 ? 2 : 4)),
    liquidationDistancePct: Number(liquidationDistancePct.toFixed(2)),
    roundTripFeesUsd: Number(roundTripFeesUsd.toFixed(2)),
    fundingCostUsd: Number(fundingCostUsd.toFixed(2)),
    grossRewardUsd: Number(grossRewardUsd.toFixed(2)),
    netRewardUsd: Number(netRewardUsd.toFixed(2)),
    netRoePct: Number(netRoePct.toFixed(1)),
    riskRewardRatio: Number(riskRewardRatio.toFixed(2)),
  };
}

export function calculateInstrumentMargin(opts: {
  symbol: string;
  lots: number;
  price: number;
  leverage: number;
  liveQuotes?: Record<string, number>;
}): { notionalUsd: number; requiredMarginUsd: number; available: boolean; reason?: string } {
  const res = resolveInstrumentMargin(opts);
  if (!res.available) {
    return {
      notionalUsd: 0,
      requiredMarginUsd: 0,
      available: false,
      reason: "reason" in res ? res.reason : "Rate unavailable",
    };
  }
  return {
    notionalUsd: res.notionalUsd ?? 0,
    requiredMarginUsd: res.requiredMarginUsd ?? 0,
    available: true,
  };
}

export type SupportedAccountCurrency = "USD" | "EUR" | "JPY" | "CAD";

export type PipValueResolution =
  | {
      available: true;
      usdPerPipPerLot: number;
      rateUsed: number;
      source: "fixed_usd_quote" | "live_cross";
      quoteCurrency: SupportedAccountCurrency;
    }
  | {
      available: false;
      usdPerPipPerLot: null;
      reason: string;
      quoteCurrency: SupportedAccountCurrency;
    };

export type MarginResolution =
  | { available: true; notionalUsd: number; requiredMarginUsd: number }
  | { available: false; notionalUsd: null; requiredMarginUsd: null; reason: string };

/**
 * Resolves exact USD value per 1 pip at 1.0 standard lot.
 * Returns a typed unavailable result whenever a required cross-currency quote
 * (USD/JPY, EUR/USD, USD/CAD) is missing or non-positive instead of substituting
 * arbitrary static defaults.
 */
export function resolveUsdPerPipPerLot(
  symbol: string,
  liveQuotes: Record<string, number>
): PipValueResolution {
  const spec = findInstrumentSpec(symbol);
  if (!spec) {
    return {
      available: false,
      usdPerPipPerLot: null,
      reason: `Unsupported instrument '${symbol}'.`,
      quoteCurrency: "USD",
    };
  }
  const sym = spec.symbol.toUpperCase();
  if (sym === "USDJPY") {
    const rate = liveQuotes.USDJPY;
    if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
      return {
        available: true,
        usdPerPipPerLot: Number(((spec.pipSize * spec.contractSize) / rate).toFixed(2)),
        rateUsed: rate,
        source: "live_cross",
        quoteCurrency: "JPY",
      };
    }
    return {
      available: false,
      usdPerPipPerLot: null,
      reason: "Live USD/JPY quote unavailable for JPY pip conversion.",
      quoteCurrency: "JPY",
    };
  }
  if (sym === "EURJPY") {
    const directUsdJpy =
      typeof liveQuotes.USDJPY === "number" && Number.isFinite(liveQuotes.USDJPY) && liveQuotes.USDJPY > 0
        ? liveQuotes.USDJPY
        : undefined;
    const derivedUsdJpy =
      !directUsdJpy &&
      typeof liveQuotes.EURJPY === "number" &&
      Number.isFinite(liveQuotes.EURJPY) &&
      liveQuotes.EURJPY > 0 &&
      typeof liveQuotes.EURUSD === "number" &&
      Number.isFinite(liveQuotes.EURUSD) &&
      liveQuotes.EURUSD > 0
        ? liveQuotes.EURJPY / liveQuotes.EURUSD
        : undefined;
    const rate = directUsdJpy ?? derivedUsdJpy;
    if (rate && Number.isFinite(rate) && rate > 0) {
      return {
        available: true,
        usdPerPipPerLot: Number(((spec.pipSize * spec.contractSize) / rate).toFixed(2)),
        rateUsed: rate,
        source: "live_cross",
        quoteCurrency: "JPY",
      };
    }
    return {
      available: false,
      usdPerPipPerLot: null,
      reason: "Live USD/JPY (or EUR/JPY + EUR/USD) quote unavailable for EUR/JPY pip conversion.",
      quoteCurrency: "JPY",
    };
  }
  if (sym === "USDCAD") {
    const rate = liveQuotes.USDCAD;
    if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
      return {
        available: true,
        usdPerPipPerLot: Number(((spec.pipSize * spec.contractSize) / rate).toFixed(2)),
        rateUsed: rate,
        source: "live_cross",
        quoteCurrency: "CAD",
      };
    }
    return {
      available: false,
      usdPerPipPerLot: null,
      reason: "Live USD/CAD quote unavailable for CAD pip conversion.",
      quoteCurrency: "CAD",
    };
  }
  return {
    available: true,
    usdPerPipPerLot: spec.usdPerPipPerLot,
    rateUsed: 1,
    source: "fixed_usd_quote",
    quoteCurrency: "USD",
  };
}

/**
 * Resolves USD margin requirement accurately across USD-base (USDJPY, USDCAD),
 * USD-quote (EURUSD, GBPUSD, XAUUSD), and non-USD cross pairs (EURJPY).
 */
export function resolveInstrumentMargin(opts: {
  symbol: string;
  lots: number;
  price: number;
  leverage: number;
  liveQuotes?: Record<string, number>;
}): MarginResolution {
  const spec = findInstrumentSpec(opts.symbol);
  if (!spec) {
    return { available: false, notionalUsd: null, requiredMarginUsd: null, reason: "Unsupported instrument." };
  }
  if (!Number.isFinite(opts.lots) || opts.lots < 0 || !Number.isFinite(opts.leverage) || opts.leverage <= 0) {
    return { available: false, notionalUsd: null, requiredMarginUsd: null, reason: "Invalid lots or leverage." };
  }
  const sym = spec.symbol.toUpperCase();
  const quotes = opts.liveQuotes || {};
  let effectiveUsdPerUnit: number;

  if (sym.startsWith("USD")) {
    // Base currency is USD (USDJPY, USDCAD): 1 lot notional is exactly contractSize USD.
    effectiveUsdPerUnit = 1;
  } else if (sym === "EURJPY") {
    // Base currency is EUR: convert EUR notional to USD via EURUSD (or EURJPY / USDJPY).
    const eurusd =
      typeof quotes.EURUSD === "number" && Number.isFinite(quotes.EURUSD) && quotes.EURUSD > 0
        ? quotes.EURUSD
        : typeof quotes.EURJPY === "number" &&
          Number.isFinite(quotes.EURJPY) &&
          quotes.EURJPY > 0 &&
          typeof quotes.USDJPY === "number" &&
          Number.isFinite(quotes.USDJPY) &&
          quotes.USDJPY > 0
        ? quotes.EURJPY / quotes.USDJPY
        : undefined;
    if (!eurusd) {
      return {
        available: false,
        notionalUsd: null,
        requiredMarginUsd: null,
        reason: "Live EUR/USD (or EUR/JPY + USD/JPY) quote unavailable for EUR/JPY margin in USD.",
      };
    }
    effectiveUsdPerUnit = eurusd;
  } else {
    if (!Number.isFinite(opts.price) || opts.price <= 0) {
      return {
        available: false,
        notionalUsd: null,
        requiredMarginUsd: null,
        reason: "Valid positive price required for margin calculation.",
      };
    }
    effectiveUsdPerUnit = opts.price;
  }

  const notionalUsd = opts.lots * spec.contractSize * effectiveUsdPerUnit;
  const requiredMarginUsd = notionalUsd / opts.leverage;
  return {
    available: true,
    notionalUsd: Number(notionalUsd.toFixed(2)),
    requiredMarginUsd: Number(requiredMarginUsd.toFixed(2)),
  };
}

/**
 * Converts an amount between USD, EUR, JPY, and CAD using explicit live FX quotes.
 * Never fabricates conversion rates when required quotes are unavailable.
 */
export function convertCurrencyAmount(
  amount: number,
  from: SupportedAccountCurrency,
  to: SupportedAccountCurrency,
  liveQuotes: Record<string, number>
): { available: true; value: number } | { available: false; value: null; reason: string } {
  if (!Number.isFinite(amount)) {
    return { available: false, value: null, reason: "Amount must be finite." };
  }
  if (from === to) return { available: true, value: amount };

  const toUsd = (ccy: SupportedAccountCurrency): number | null => {
    if (ccy === "USD") return 1;
    if (ccy === "EUR") {
      return typeof liveQuotes.EURUSD === "number" && Number.isFinite(liveQuotes.EURUSD) && liveQuotes.EURUSD > 0
        ? liveQuotes.EURUSD
        : null;
    }
    if (ccy === "JPY") {
      if (typeof liveQuotes.USDJPY === "number" && Number.isFinite(liveQuotes.USDJPY) && liveQuotes.USDJPY > 0) {
        return 1 / liveQuotes.USDJPY;
      }
      if (
        typeof liveQuotes.EURJPY === "number" &&
        Number.isFinite(liveQuotes.EURJPY) &&
        liveQuotes.EURJPY > 0 &&
        typeof liveQuotes.EURUSD === "number" &&
        Number.isFinite(liveQuotes.EURUSD) &&
        liveQuotes.EURUSD > 0
      ) {
        return liveQuotes.EURUSD / liveQuotes.EURJPY;
      }
      return null;
    }
    if (ccy === "CAD") {
      return typeof liveQuotes.USDCAD === "number" && Number.isFinite(liveQuotes.USDCAD) && liveQuotes.USDCAD > 0
        ? 1 / liveQuotes.USDCAD
        : null;
    }
    return null;
  };

  const fromRate = toUsd(from);
  const toRate = toUsd(to);
  if (!fromRate || !toRate) {
    return {
      available: false,
      value: null,
      reason: `Live FX conversion rate unavailable for ${from} -> ${to}.`,
    };
  }
  return {
    available: true,
    value: Number(((amount * fromRate) / toRate).toFixed(6)),
  };
}

export function calculatePipsBetween(symbol: string, priceA: number, priceB: number): number {
  const spec = getInstrumentSpec(symbol);
  return Math.abs(priceA - priceB) / spec.pipSize;
}

export function calculateKellyEdge(opts: {
  winRatePct: number;
  avgWinR: number;
  avgLossR?: number;
}): { fullKellyPct: number; halfKellyPct: number; expectancyR: number } {
  const w = Math.max(0, Math.min(1, opts.winRatePct / 100));
  const l = 1 - w;
  const reward = Math.max(0.01, opts.avgWinR);
  const loss = Math.max(0.01, opts.avgLossR || 1.0);
  const expectancyR = w * reward - l * loss;
  const ratio = reward / loss;
  const rawKelly = w - l / ratio;
  const clamped = Math.max(0, rawKelly * 100);
  return {
    fullKellyPct: Number(clamped.toFixed(2)),
    halfKellyPct: Math.min(25, Number((clamped / 2).toFixed(2))),
    expectancyR: Number(expectancyR.toFixed(3)),
  };
}
