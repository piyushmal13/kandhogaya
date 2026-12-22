import { z } from "zod";

export const AssetClassSchema = z.enum([
  "fx",
  "metal",
  "equity",
  "etf",
  "index",
  "crypto",
  "futures",
]);

export const InstrumentIdSchema = z.object({
  assetClass: AssetClassSchema,
  venue: z.string().min(1),
  symbol: z.string().min(1),
  currency: z.string().length(3),
  tickSize: z.string().regex(/^\d+(\.\d+)?$/),
  lotSize: z.string().regex(/^\d+(\.\d+)?$/),
  timezone: z.string().min(1),
  rightsId: z.string().min(1).nullable(),
});
export type InstrumentId = z.infer<typeof InstrumentIdSchema>;

export const LicenseStateSchema = z.enum([
  "unlicensed",
  "user_provided",
  "licensed",
]);

export const DataClassificationSchema = z.enum([
  "LIVE_MARKET",
  "DELAYED_MARKET",
  "HISTORICAL_MARKET",
  "ACTUAL_CUSTOMER_LEDGER",
  "HISTORICAL_SIMULATION",
  "PAPER_TRADING",
  "SYNTHETIC_DEMO",
  "UNAVAILABLE",
]);
export type DataClassification = z.infer<typeof DataClassificationSchema>;

export const DataProvenanceSchema = z.object({
  source: z.string().min(1),
  datasetVersion: z.string().min(1),
  delaySeconds: z.number().int().nonnegative(),
  asOf: z.string().datetime(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).nullable(),
  licenseState: LicenseStateSchema,
  classification: DataClassificationSchema.optional(),
  timezone: z.string().min(1).optional(),
  permittedUsage: z.string().min(1).optional(),
});
export type DataProvenance = z.infer<typeof DataProvenanceSchema>;

export type FreshnessStatus = "fresh" | "delayed" | "stale" | "unavailable";

export function classifyFreshness(
  provenance: DataProvenance | null | undefined,
  nowMs: number,
  maxFreshAgeSeconds = 60,
  maxDelayedAgeSeconds = 900
): FreshnessStatus {
  if (!provenance || provenance.licenseState === "unlicensed") return "unavailable";
  const asOfMs = Date.parse(provenance.asOf);
  if (!Number.isFinite(asOfMs)) return "unavailable";
  const ageSeconds = Math.max(0, (nowMs - asOfMs) / 1000);
  if (provenance.delaySeconds > 0 && ageSeconds <= maxDelayedAgeSeconds) return "delayed";
  if (ageSeconds <= maxFreshAgeSeconds) return "fresh";
  if (ageSeconds <= maxDelayedAgeSeconds) return "delayed";
  return "stale";
}

export const ContractTypeSchema = z.enum(["spot", "futures", "index", "crypto_spot"]);
export type ContractType = z.infer<typeof ContractTypeSchema>;

export interface CanonicalInstrument {
  canonical: string;
  provider: "binance" | "yahoo";
  providerSymbol: string;
  yahooTicker: string;
  binanceSymbol?: string;
  assetClass: "forex" | "commodity" | "index" | "crypto";
  contractType: ContractType;
  underlyingAsset: string;
  isProxy: boolean;
  provenanceLabel: string;
  timeframes: readonly ("15m" | "1h" | "4h" | "1d")[];
}

export const CANONICAL_INSTRUMENTS: Readonly<Record<string, CanonicalInstrument>> = {
  EURUSD: {
    canonical: "EURUSD",
    provider: "yahoo",
    providerSymbol: "EURUSD=X",
    yahooTicker: "EURUSD=X",
    assetClass: "forex",
    contractType: "spot",
    underlyingAsset: "EUR/USD Spot",
    isProxy: false,
    provenanceLabel: "Yahoo Finance FX Spot (EURUSD=X)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  GBPUSD: {
    canonical: "GBPUSD",
    provider: "yahoo",
    providerSymbol: "GBPUSD=X",
    yahooTicker: "GBPUSD=X",
    assetClass: "forex",
    contractType: "spot",
    underlyingAsset: "GBP/USD Spot",
    isProxy: false,
    provenanceLabel: "Yahoo Finance FX Spot (GBPUSD=X)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  USDJPY: {
    canonical: "USDJPY",
    provider: "yahoo",
    providerSymbol: "USDJPY=X",
    yahooTicker: "USDJPY=X",
    assetClass: "forex",
    contractType: "spot",
    underlyingAsset: "USD/JPY Spot",
    isProxy: false,
    provenanceLabel: "Yahoo Finance FX Spot (USDJPY=X)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  USDCAD: {
    canonical: "USDCAD",
    provider: "yahoo",
    providerSymbol: "USDCAD=X",
    yahooTicker: "USDCAD=X",
    assetClass: "forex",
    contractType: "spot",
    underlyingAsset: "USD/CAD Spot",
    isProxy: false,
    provenanceLabel: "Yahoo Finance FX Spot (USDCAD=X)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  AUDUSD: {
    canonical: "AUDUSD",
    provider: "yahoo",
    providerSymbol: "AUDUSD=X",
    yahooTicker: "AUDUSD=X",
    assetClass: "forex",
    contractType: "spot",
    underlyingAsset: "AUD/USD Spot",
    isProxy: false,
    provenanceLabel: "Yahoo Finance FX Spot (AUDUSD=X)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  USDCHF: {
    canonical: "USDCHF",
    provider: "yahoo",
    providerSymbol: "USDCHF=X",
    yahooTicker: "USDCHF=X",
    assetClass: "forex",
    contractType: "spot",
    underlyingAsset: "USD/CHF Spot",
    isProxy: false,
    provenanceLabel: "Yahoo Finance FX Spot (USDCHF=X)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  "GC=F": {
    canonical: "GC=F",
    provider: "yahoo",
    providerSymbol: "GC=F",
    yahooTicker: "GC=F",
    assetClass: "commodity",
    contractType: "futures",
    underlyingAsset: "COMEX Gold Futures",
    isProxy: false,
    provenanceLabel: "COMEX Gold Futures (GC=F)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  "SI=F": {
    canonical: "SI=F",
    provider: "yahoo",
    providerSymbol: "SI=F",
    yahooTicker: "SI=F",
    assetClass: "commodity",
    contractType: "futures",
    underlyingAsset: "COMEX Silver Futures",
    isProxy: false,
    provenanceLabel: "COMEX Silver Futures (SI=F)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  "CL=F": {
    canonical: "CL=F",
    provider: "yahoo",
    providerSymbol: "CL=F",
    yahooTicker: "CL=F",
    assetClass: "commodity",
    contractType: "futures",
    underlyingAsset: "NYMEX WTI Crude Futures",
    isProxy: false,
    provenanceLabel: "NYMEX WTI Crude Futures (CL=F)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  XAUUSD: {
    canonical: "XAUUSD",
    provider: "yahoo",
    providerSymbol: "GC=F",
    yahooTicker: "GC=F",
    assetClass: "commodity",
    contractType: "futures",
    underlyingAsset: "COMEX Gold Futures",
    isProxy: true,
    provenanceLabel: "Proxy: COMEX Gold Futures (GC=F) — not OTC XAUUSD spot",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  XAGUSD: {
    canonical: "XAGUSD",
    provider: "yahoo",
    providerSymbol: "SI=F",
    yahooTicker: "SI=F",
    assetClass: "commodity",
    contractType: "futures",
    underlyingAsset: "COMEX Silver Futures",
    isProxy: true,
    provenanceLabel: "Proxy: COMEX Silver Futures (SI=F) — not OTC XAGUSD spot",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  WTI: {
    canonical: "WTI",
    provider: "yahoo",
    providerSymbol: "CL=F",
    yahooTicker: "CL=F",
    assetClass: "commodity",
    contractType: "futures",
    underlyingAsset: "NYMEX WTI Crude Futures",
    isProxy: true,
    provenanceLabel: "Proxy: NYMEX WTI Crude Futures (CL=F) — not spot CFD",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  SPX: {
    canonical: "SPX",
    provider: "yahoo",
    providerSymbol: "^GSPC",
    yahooTicker: "^GSPC",
    assetClass: "index",
    contractType: "index",
    underlyingAsset: "S&P 500 Cash Index",
    isProxy: false,
    provenanceLabel: "S&P 500 Index (^GSPC)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  NDX: {
    canonical: "NDX",
    provider: "yahoo",
    providerSymbol: "^IXIC",
    yahooTicker: "^IXIC",
    assetClass: "index",
    contractType: "index",
    underlyingAsset: "Nasdaq Composite Index",
    isProxy: true,
    provenanceLabel: "Proxy: Nasdaq Composite Index (^IXIC) — not NDX-100",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  DXY: {
    canonical: "DXY",
    provider: "yahoo",
    providerSymbol: "DX-Y.NYB",
    yahooTicker: "DX-Y.NYB",
    assetClass: "index",
    contractType: "index",
    underlyingAsset: "US Dollar Index",
    isProxy: false,
    provenanceLabel: "ICE US Dollar Index (DX-Y.NYB)",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  BTCUSD: {
    canonical: "BTCUSD",
    provider: "binance",
    providerSymbol: "BTCUSDT",
    binanceSymbol: "BTCUSDT",
    yahooTicker: "BTC-USD",
    assetClass: "crypto",
    contractType: "crypto_spot",
    underlyingAsset: "BTC/USDT Spot",
    isProxy: true,
    provenanceLabel: "Proxy: Binance BTC/USDT Spot — USDT quote",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  ETHUSD: {
    canonical: "ETHUSD",
    provider: "binance",
    providerSymbol: "ETHUSDT",
    binanceSymbol: "ETHUSDT",
    yahooTicker: "ETH-USD",
    assetClass: "crypto",
    contractType: "crypto_spot",
    underlyingAsset: "ETH/USDT Spot",
    isProxy: true,
    provenanceLabel: "Proxy: Binance ETH/USDT Spot — USDT quote",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
  SOLUSD: {
    canonical: "SOLUSD",
    provider: "binance",
    providerSymbol: "SOLUSDT",
    binanceSymbol: "SOLUSDT",
    yahooTicker: "SOL-USD",
    assetClass: "crypto",
    contractType: "crypto_spot",
    underlyingAsset: "SOL/USDT Spot",
    isProxy: true,
    provenanceLabel: "Proxy: Binance SOL/USDT Spot — USDT quote",
    timeframes: ["15m", "1h", "4h", "1d"],
  },
};

export const INSTRUMENT_ALIASES: Readonly<Record<string, string>> = {
  "EUR/USD": "EURUSD",
  "GBP/USD": "GBPUSD",
  "USD/JPY": "USDJPY",
  "USD/CAD": "USDCAD",
  "AUD/USD": "AUDUSD",
  "USD/CHF": "USDCHF",
  "XAU/USD": "XAUUSD",
  GOLD: "XAUUSD",
  "XAG/USD": "XAGUSD",
  SILVER: "XAGUSD",
  USOIL: "WTI",
  CRUDE: "WTI",
  "WTI/USD": "WTI",
  "BTC/USD": "BTCUSD",
  BTCUSDT: "BTCUSD",
  BTC: "BTCUSD",
  "ETH/USD": "ETHUSD",
  ETHUSDT: "ETHUSD",
  ETH: "ETHUSD",
  "SOL/USD": "SOLUSD",
  SOLUSDT: "SOLUSD",
  SOL: "SOLUSD",
  US500: "SPX",
  SP500: "SPX",
  "^GSPC": "SPX",
  NAS100: "NDX",
  NASDAQ: "NDX",
  "^IXIC": "NDX",
  USDX: "DXY",
  "DX-Y.NYB": "DXY",
};

export function resolveCanonicalInstrument(rawSymbol: string): CanonicalInstrument | null {
  const cleaned = String(rawSymbol || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return null;
  if (CANONICAL_INSTRUMENTS[cleaned]) {
    return CANONICAL_INSTRUMENTS[cleaned];
  }
  const aliased = INSTRUMENT_ALIASES[cleaned] || cleaned.replace(/\//g, "");
  if (CANONICAL_INSTRUMENTS[aliased]) {
    return CANONICAL_INSTRUMENTS[aliased];
  }
  if (/^[A-Z]{6}$/.test(aliased)) {
    return {
      canonical: aliased,
      provider: "yahoo",
      providerSymbol: `${aliased}=X`,
      yahooTicker: `${aliased}=X`,
      assetClass: "forex",
      contractType: "spot",
      underlyingAsset: `${aliased.slice(0, 3)}/${aliased.slice(3)} Spot`,
      isProxy: false,
      provenanceLabel: `Yahoo Finance FX Spot (${aliased}=X)`,
      timeframes: ["15m", "1h", "4h", "1d"],
    };
  }
  return null;
}
