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

export function getInstrumentSpec(symbol: string): InstrumentSpec {
  const clean = symbol.replace("/", "").toUpperCase().trim();
  return INSTRUMENT_SPECS[clean] || INSTRUMENT_SPECS.EURUSD;
}

export function calculateInstrumentMargin(opts: {
  symbol: string;
  lots: number;
  price: number;
  leverage: number;
}): { notionalUsd: number; requiredMarginUsd: number } {
  const spec = getInstrumentSpec(opts.symbol);
  const effectivePrice = spec.assetClass === "fx_jpy" ? 1 : opts.price || 1;
  const notionalUsd = opts.lots * spec.contractSize * effectivePrice;
  const requiredMarginUsd = opts.leverage > 0 ? notionalUsd / opts.leverage : notionalUsd;
  return {
    notionalUsd: Number(notionalUsd.toFixed(2)),
    requiredMarginUsd: Number(requiredMarginUsd.toFixed(2)),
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
