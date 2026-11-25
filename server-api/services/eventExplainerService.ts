/**
 * AI Event & Macro News Explainer Service
 * Translates economic calendar releases and institutional news headlines into
 * plain-English market sensitivity guidance grounded in live OHLCV spot data.
 * Uses `runFreeAiWaterfall` with strict JSON parsing and deterministic fallback.
 */

import crypto from "node:crypto";
import { runFreeAiWaterfall } from "./freeAiWaterfall";
import { getLiveCandles, type SpotSummary } from "./liveOhlcvService";

export interface EventExplainerInput {
  kind: "calendar" | "news";
  title: string;
  currency?: string;
  impact?: string;
  forecast?: string | null;
  previous?: string | null;
  actual?: string | null;
  summary?: string;
}

export interface ImpactedAssetGuide {
  symbol: string;
  currentPrice: number | null;
  changePct: number | null;
  sensitivityNote: string;
}

export interface AiEventExplanation {
  title: string;
  plainEnglishSummary: string;
  bullishReaction: string;
  bearishReaction: string;
  impactedAssets: ImpactedAssetGuide[];
  riskAndSlippageNote: string;
  educationalDisclaimer: string;
  provider: string;
  model: string;
  generatedAt: string;
}

interface CachedExplanationEntry {
  explanation: AiEventExplanation;
  cachedAt: number;
}

interface ParsedAiPayload {
  plainEnglishSummary: string;
  bullishReaction: string;
  bearishReaction: string;
  impactedAssets: Array<{ symbol: string; sensitivityNote: string }>;
  riskAndSlippageNote: string;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const EDUCATIONAL_DISCLAIMER =
  "IFXTrades provides quantitative market research and educational briefings only. We do not hold client funds, issue buy/sell trade signals, or act as a broker-dealer.";

const CURRENCY_ASSET_MAP: Readonly<Record<string, readonly string[]>> = {
  USD: ["DXY", "XAUUSD", "EURUSD"],
  EUR: ["EURUSD"],
  GBP: ["GBPUSD"],
  JPY: ["USDJPY"],
  GOLD: ["XAUUSD"],
  XAU: ["XAUUSD"],
  XAUUSD: ["XAUUSD"],
  BTC: ["BTCUSD"],
  BTCUSD: ["BTCUSD"],
  ETH: ["ETHUSD"],
  ETHUSD: ["ETHUSD"],
  SOL: ["SOLUSD"],
  SOLUSD: ["SOLUSD"],
  AUD: ["AUDUSD"],
  CAD: ["USDCAD"],
  CHF: ["USDCHF"],
  NZD: ["AUDUSD", "DXY"],
  SILVER: ["XAGUSD"],
  XAG: ["XAGUSD"],
  XAGUSD: ["XAGUSD"],
  OIL: ["WTI"],
  WTI: ["WTI"],
  SPX: ["SPX"],
  NDX: ["NDX"],
  DXY: ["DXY", "XAUUSD", "EURUSD"],
};

const PROVIDER_MODEL_MAP: Readonly<Record<string, string>> = {
  "Gemini 2.5 Flash": "gemini-2.5-flash",
  "Groq Llama 3.3 70B": "llama-3.3-70b-versatile",
  "OpenRouter Free Auto-Router": "openrouter/free",
  "HuggingFace Qwen 2.5 72B": "Qwen/Qwen2.5-72B-Instruct",
};

const explanationCache = new Map<string, CachedExplanationEntry>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function buildCacheKey(input: EventExplainerInput): string {
  const normalized = [
    input.kind,
    input.title.trim().toLowerCase(),
    (input.currency || "").trim().toUpperCase(),
    (input.impact || "").trim().toLowerCase(),
    (input.forecast || "").trim(),
    (input.previous || "").trim(),
    (input.actual || "").trim(),
    (input.summary || "").trim().toLowerCase().slice(0, 180),
  ].join("|");

  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function resolveTargetSymbols(input: EventExplainerInput): string[] {
  const explicitKey = (input.currency || "").trim().toUpperCase().replace(/\//g, "");
  if (explicitKey && CURRENCY_ASSET_MAP[explicitKey]) {
    return [...CURRENCY_ASSET_MAP[explicitKey]];
  }

  const haystack = `${input.title} ${input.summary || ""}`.toUpperCase();
  if (/\b(XAUUSD|XAU|GOLD|BULLION)\b/.test(haystack)) return ["XAUUSD"];
  if (/\b(BTCUSD|BTC|BITCOIN)\b/.test(haystack)) return ["BTCUSD"];
  if (/\b(ETHUSD|ETH|ETHEREUM)\b/.test(haystack)) return ["ETHUSD"];
  if (/\b(EURUSD|EUR|ECB|EUROZONE|EURO AREA)\b/.test(haystack)) return ["EURUSD"];
  if (/\b(GBPUSD|GBP|BOE|BANK OF ENGLAND|UK|STERLING)\b/.test(haystack)) return ["GBPUSD"];
  if (/\b(USDJPY|JPY|BOJ|BANK OF JAPAN|YEN)\b/.test(haystack)) return ["USDJPY"];
  if (/\b(AUDUSD|AUD|RBA)\b/.test(haystack)) return ["AUDUSD"];
  if (/\b(USDCAD|CAD|BOC)\b/.test(haystack)) return ["USDCAD"];
  if (/\b(USDCHF|CHF|SNB)\b/.test(haystack)) return ["USDCHF"];
  if (/\b(WTI|CRUDE|BRENT|OPEC)\b/.test(haystack)) return ["WTI"];
  if (/\b(NASDAQ|NDX|TECH STOCKS)\b/.test(haystack)) return ["NDX"];
  if (/\b(S&P|SPX|US500)\b/.test(haystack)) return ["SPX"];

  return ["DXY", "XAUUSD", "EURUSD"];
}

function parseMetricNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, "");
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*([KMBT%])?$/i);
  if (!match) return null;

  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;

  const suffix = (match[2] || "").toUpperCase();
  if (suffix === "K") return base * 1_000;
  if (suffix === "M") return base * 1_000_000;
  if (suffix === "B") return base * 1_000_000_000;
  if (suffix === "T") return base * 1_000_000_000_000;
  return base;
}

function describeAssetSensitivity(symbol: string, currencyCode: string): string {
  switch (symbol) {
    case "DXY":
      return "Measures broad US Dollar strength; surprises that shift US rate expectations typically move DXY directly.";
    case "XAUUSD":
      return "Gold often reacts inversely to US Dollar and real Treasury yield spikes during macro releases.";
    case "EURUSD":
      return currencyCode === "EUR"
        ? "Primary Euro liquidity benchmark; directly prices shifts in ECB policy expectations and Eurozone data."
        : "Moves inversely to broad US Dollar flows and US-Eurozone rate differential repricing.";
    case "GBPUSD":
      return "Sensitive to Bank of England rate expectations, UK inflation surprises, and USD yield shifts.";
    case "USDJPY":
      return "Highly sensitive to US-Japan sovereign yield spreads and central bank intervention/rate tone.";
    case "AUDUSD":
      return "Reflects RBA rate pricing, risk appetite, and commodity demand sensitivity.";
    case "USDCAD":
      return "Driven by Bank of Canada rate expectations, Canadian labor/inflation data, and crude oil pricing.";
    case "USDCHF":
      return "Balances SNB policy stance against safe-haven Swiss Franc demand and USD yields.";
    case "BTCUSD":
      return "Responds to macro liquidity expectations, real rates, and spot institutional ETF/exchange flows.";
    case "ETHUSD":
      return "Tracks broader crypto risk liquidity and USD macro rate sentiment.";
    case "WTI":
      return "Prices global growth expectations, OPEC+ supply signals, and US Dollar purchasing power.";
    case "SPX":
    case "NDX":
      return "Equities react to changes in discount-rate expectations and real economic growth outlook.";
    default:
      return `${symbol} responds to cross-currency liquidity repricing and central bank rate expectations.`;
  }
}

function buildLiveAssetRows(
  symbols: string[],
  spotsBySymbol: Map<string, SpotSummary | null>,
  aiNotes?: Map<string, string>,
  currencyCode = "USD"
): ImpactedAssetGuide[] {
  return symbols.map((sym) => {
    const spot = spotsBySymbol.get(sym) ?? null;
    const note = aiNotes?.get(sym) || describeAssetSensitivity(sym, currencyCode);
    return {
      symbol: sym,
      currentPrice: spot ? spot.price : null,
      changePct: spot ? spot.changePct : null,
      sensitivityNote: note,
    };
  });
}

function extractJsonObjectFromText(rawText: string): unknown | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Strip optional markdown code fences
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(unfenced) as unknown;
  } catch {
    const firstBrace = unfenced.indexOf("{");
    const lastBrace = unfenced.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as unknown;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function parseAiResponsePayload(rawText: string): ParsedAiPayload | null {
  const parsed = extractJsonObjectFromText(rawText);
  if (!isRecord(parsed)) return null;

  const plainEnglishSummary =
    typeof parsed.plainEnglishSummary === "string"
      ? parsed.plainEnglishSummary.trim()
      : "";
  const bullishReaction =
    typeof parsed.bullishReaction === "string" ? parsed.bullishReaction.trim() : "";
  const bearishReaction =
    typeof parsed.bearishReaction === "string" ? parsed.bearishReaction.trim() : "";
  const riskAndSlippageNote =
    typeof parsed.riskAndSlippageNote === "string"
      ? parsed.riskAndSlippageNote.trim()
      : "";

  if (!plainEnglishSummary || !bullishReaction || !bearishReaction) {
    return null;
  }

  const impactedAssets: Array<{ symbol: string; sensitivityNote: string }> = [];
  if (Array.isArray(parsed.impactedAssets)) {
    for (const entry of parsed.impactedAssets) {
      if (!isRecord(entry)) continue;
      const sym = typeof entry.symbol === "string" ? entry.symbol.trim().toUpperCase() : "";
      const note =
        typeof entry.sensitivityNote === "string" ? entry.sensitivityNote.trim() : "";
      if (sym && note) {
        impactedAssets.push({ symbol: sym, sensitivityNote: note });
      }
    }
  }

  return {
    plainEnglishSummary,
    bullishReaction,
    bearishReaction,
    impactedAssets,
    riskAndSlippageNote:
      riskAndSlippageNote ||
      "Spread widening and brief liquidity gaps are common during high-impact headlines; evaluate order slippage and stop placement before execution.",
  };
}

function resolveModelName(providerLabel: string): string {
  if (PROVIDER_MODEL_MAP[providerLabel]) return PROVIDER_MODEL_MAP[providerLabel];
  if (providerLabel === "Custom Colab/Notebook LLM") {
    return (process.env.CUSTOM_LLM_MODEL || "custom-llm").trim();
  }
  return "deterministic-macro-rules-v1";
}

function buildDeterministicExplanation(
  input: EventExplainerInput,
  symbols: string[],
  spotsBySymbol: Map<string, SpotSummary | null>
): AiEventExplanation {
  const ccy = (input.currency || symbols[0] || "USD").trim().toUpperCase();
  const titleLower = input.title.toLowerCase();
  const isInverseUsdPair = symbols.some((s) => s === "EURUSD" || s === "GBPUSD" || s === "AUDUSD");
  const isUnemployment = /unemployment|jobless|claims/i.test(titleLower);
  const isInflation = /cpi|pce|ppi|inflation/i.test(titleLower);
  const isCentralBank = /rate|fomc|ecb|boe|boj|rba|minutes|speech|press conference/i.test(titleLower);
  const isEmployment = /nfp|payrolls|employment|adp/i.test(titleLower);

  const actualNum = parseMetricNumber(input.actual);
  const forecastNum = parseMetricNumber(input.forecast);

  let releaseContext = "";
  if (input.actual && input.forecast && actualNum !== null && forecastNum !== null) {
    if (actualNum > forecastNum) {
      releaseContext = `The reported print (${input.actual}) came in above consensus (${input.forecast}${input.previous ? `, prior ${input.previous}` : ""}).`;
    } else if (actualNum < forecastNum) {
      releaseContext = `The reported print (${input.actual}) came in below consensus (${input.forecast}${input.previous ? `, prior ${input.previous}` : ""}).`;
    } else {
      releaseContext = `The reported print (${input.actual}) landed in line with consensus (${input.forecast}${input.previous ? `, prior ${input.previous}` : ""}).`;
    }
  } else if (input.forecast || input.previous) {
    const parts: string[] = [];
    if (input.forecast) parts.push(`consensus forecast ${input.forecast}`);
    if (input.previous) parts.push(`prior reading ${input.previous}`);
    releaseContext = `Market desks are benchmarking this release against ${parts.join(" and ")}.`;
  } else if (input.summary) {
    releaseContext = input.summary.trim().slice(0, 220);
  }

  let plainEnglishSummary = "";
  let bullishReaction = "";
  let bearishReaction = "";

  if (input.kind === "news") {
    plainEnglishSummary = `${input.title}. ${releaseContext || "Institutional desks monitor macro headlines for shifts in central bank rate expectations, cross-asset liquidity, and sovereign yield spreads."} Watch how ${symbols.join(", ")} respond relative to pre-headline range levels.`;
    bullishReaction = `If follow-through confirms a hawkish or risk-supportive interpretation for ${ccy}, primary beneficiaries typically reprice higher on expanding volume while counter-assets consolidate.`;
    bearishReaction = `If subsequent commentary softens the outlook or triggers safe-haven repositioning, expect fast mean reversion back inside prior session liquidity bands.`;
  } else if (isInflation) {
    plainEnglishSummary = `${input.title} tracks price pressures affecting ${ccy} purchasing power and central bank interest rate paths. ${releaseContext}`;
    bullishReaction = `A hotter-than-expected ${ccy} inflation reading usually pushes rate expectations higher, lifting ${ccy} yields while pressuring non-yielding Gold (XAUUSD)${isInverseUsdPair ? " and inverse USD pairs" : ""}.`;
    bearishReaction = `A softer-than-expected reading eases tightening pressure, typically weighing on ${ccy} while supporting equities, Gold (XAUUSD), and risk-sensitive assets.`;
  } else if (isEmployment) {
    plainEnglishSummary = `${input.title} measures labor market momentum in ${ccy}, a core input for central bank policy timing. ${releaseContext}`;
    bullishReaction = isUnemployment
      ? `Lower-than-expected joblessness/claims signal labor resilience, which typically supports ${ccy} and weighs on defensive hedges.`
      : `Stronger payroll/employment growth above forecast generally reinforces hawkish rate pricing and strengthens ${ccy}.`;
    bearishReaction = isUnemployment
      ? `Higher-than-expected unemployment/claims point to labor cooling, often softening ${ccy} and lifting Gold and rate-sensitive assets.`
      : `A weaker employment print increases rate-cut odds, typically pressuring ${ccy} while lifting Gold (XAUUSD) and inverse pairs.`;
  } else if (isCentralBank) {
    plainEnglishSummary = `${input.title} directly shapes short-term interest rate expectations and forward liquidity guidance for ${ccy}. ${releaseContext}`;
    bullishReaction = `Hawkish guidance (holding rates higher for longer or signaling tighter liquidity) typically lifts ${ccy} and sovereign yields.`;
    bearishReaction = `Dovish guidance (signaling earlier easing or growth concern) generally weighs on ${ccy} and supports Gold and risk assets.`;
  } else {
    plainEnglishSummary = `${input.title} reflects real-economy activity and sentiment for ${ccy}. ${releaseContext}`;
    bullishReaction = `An upside surprise versus expectations generally reinforces confidence in ${ccy} growth and tightens rate-cut bets.`;
    bearishReaction = `A downside miss versus expectations signals softer momentum, typically cooling ${ccy} demand relative to safe-haven or counter-currencies.`;
  }

  const impactUpper = (input.impact || "medium").toUpperCase();
  const riskAndSlippageNote =
    impactUpper === "HIGH"
      ? `High-impact ${ccy} releases frequently trigger 1–3 minutes of widened bid-ask spreads, thin orderbook depth, and two-way whipsaws around the initial timestamp. Pending stops and breakout orders face elevated slippage risk.`
      : `Liquidity can thin briefly around release or headline timestamps; verify current spread width and wait for initial orderbook stabilization before assuming directional continuation.`;

  return {
    title: input.title,
    plainEnglishSummary: plainEnglishSummary.trim(),
    bullishReaction,
    bearishReaction,
    impactedAssets: buildLiveAssetRows(symbols, spotsBySymbol, undefined, ccy),
    riskAndSlippageNote,
    educationalDisclaimer: EDUCATIONAL_DISCLAIMER,
    provider: "Deterministic Macro Desk",
    model: "deterministic-macro-rules-v1",
    generatedAt: new Date().toISOString(),
  };
}

function setBoundedCache(key: string, explanation: AiEventExplanation): void {
  if (explanationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = explanationCache.keys().next().value;
    if (oldestKey) explanationCache.delete(oldestKey);
  }
  explanationCache.set(key, { explanation, cachedAt: Date.now() });
}

/**
 * Generates plain-English trader guidance for a macroeconomic calendar release
 * or institutional news item, enriched with live prices from `getLiveCandles`.
 * Results are cached for 30 minutes per normalized input key.
 */
export async function explainMarketEventOrNews(
  input: EventExplainerInput
): Promise<AiEventExplanation> {
  const normalizedTitle = input.title.trim() || "Macro Market Event";
  const cacheKey = buildCacheKey({ ...input, title: normalizedTitle });

  const cached = explanationCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.explanation;
  }

  const targetSymbols = resolveTargetSymbols(input);
  const ccy = (input.currency || targetSymbols[0] || "USD").trim().toUpperCase();

  // Fetch live prices concurrently; degrade gracefully if any symbol is unavailable
  const candleResults = await Promise.allSettled(
    targetSymbols.map((sym) => getLiveCandles(sym, "1h", 24))
  );

  const spotsBySymbol = new Map<string, SpotSummary | null>();
  for (let i = 0; i < targetSymbols.length; i += 1) {
    const res = candleResults[i];
    spotsBySymbol.set(
      targetSymbols[i],
      res && res.status === "fulfilled" ? res.value.spot : null
    );
  }

  const liveSpotContext = targetSymbols.map((sym) => {
    const spot = spotsBySymbol.get(sym);
    return spot
      ? `${sym}: price=${spot.price}, 24hChange=${spot.changePct}% (source=${spot.source})`
      : `${sym}: live price unavailable`;
  });

  const systemPrompt = [
    "You are an institutional quantitative macro analyst at IFXTrades.",
    "Write plain-English, practical trader guidance explaining what a macroeconomic release or news headline means and how cross-asset liquidity reacts.",
    "STRICT RULES:",
    "1. No fake hype, no clickbait, no trade signals ('buy now', 'sell now'), no black-box bot claims, and no guaranteed returns.",
    "2. Stay factual and grounded only in the provided numbers and live spot context.",
    "3. Output ONLY valid JSON with exact keys:",
    '{ "plainEnglishSummary": string, "bullishReaction": string, "bearishReaction": string, "impactedAssets": [{ "symbol": string, "sensitivityNote": string }], "riskAndSlippageNote": string }',
  ].join("\n");

  const userPrompt = JSON.stringify(
    {
      kind: input.kind,
      title: normalizedTitle,
      currency: ccy,
      impact: input.impact || "unspecified",
      forecast: input.forecast ?? null,
      previous: input.previous ?? null,
      actual: input.actual ?? null,
      summary: input.summary || null,
      trackedAssets: targetSymbols,
      liveSpotContext,
    },
    null,
    2
  );

  try {
    const aiResult = await runFreeAiWaterfall({
      systemPrompt,
      userPrompt,
      temperature: 0.25,
      maxTokens: 900,
      jsonMode: true,
    });

    if (aiResult?.text) {
      const parsed = parseAiResponsePayload(aiResult.text);
      if (parsed) {
        const aiNotes = new Map<string, string>();
        for (const item of parsed.impactedAssets) {
          aiNotes.set(item.symbol, item.sensitivityNote);
        }

        const explanation: AiEventExplanation = {
          title: normalizedTitle,
          plainEnglishSummary: parsed.plainEnglishSummary,
          bullishReaction: parsed.bullishReaction,
          bearishReaction: parsed.bearishReaction,
          impactedAssets: buildLiveAssetRows(targetSymbols, spotsBySymbol, aiNotes, ccy),
          riskAndSlippageNote: parsed.riskAndSlippageNote,
          educationalDisclaimer: EDUCATIONAL_DISCLAIMER,
          provider: aiResult.provider,
          model: resolveModelName(aiResult.provider),
          generatedAt: new Date().toISOString(),
        };

        setBoundedCache(cacheKey, explanation);
        return explanation;
      }
    }
  } catch {
    // Fall through cleanly to deterministic engine
  }

  const fallback = buildDeterministicExplanation(
    { ...input, title: normalizedTitle },
    targetSymbols,
    spotsBySymbol
  );
  setBoundedCache(cacheKey, fallback);
  return fallback;
}
