import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { IfxMacroDeskMark } from "../brand/IfxBrandMarks";

export interface ExplainableEventInput {
  id?: string;
  kind?: "calendar" | "news";
  title?: string;
  headline?: string;
  event_name?: string;
  eventName?: string;
  summary?: string;
  category?: string;
  country?: string;
  currency?: string;
  affected_currencies?: string[];
  impact?: string;
  impact_tier?: string;
  impact_score?: number;
  actual?: string | number | null;
  forecast?: string | number | null;
  previous?: string | number | null;
  unit?: string | null;
  scheduled_time?: string;
  published_at?: string;
  source_name?: string;
  source_url?: string;
}

export interface MarketImpactAsset {
  symbol: string;
  price: number | null;
  change24hPct: number | null;
  sensitivityNote: string;
  bias?: string | null;
}

export interface AiEventExplanation {
  plainEnglishSummary: string;
  hawkishCase: string;
  dovishCase: string;
  marketImpact: MarketImpactAsset[];
  slippageRiskGuardrail: string;
  disclaimer: string;
}

export interface AiEventExplainerModalProps {
  open?: boolean;
  isOpen?: boolean;
  onClose: () => void;
  event: ExplainableEventInput | null;
}

export interface ExplainWithAiButtonProps {
  event?: ExplainableEventInput;
  title?: string;
  headline?: string;
  eventName?: string;
  summary?: string;
  category?: string;
  country?: string;
  currency?: string;
  impact?: string;
  actual?: string | number | null;
  forecast?: string | number | null;
  previous?: string | number | null;
  unit?: string | null;
  scheduledTime?: string;
  publishedAt?: string;
  sourceName?: string;
  size?: "xs" | "sm" | "md";
  label?: string;
  className?: string;
}

const DEFAULT_DISCLAIMER =
  "Informational quantitative macro synthesis only  -  not financial advice, trade recommendations, or execution instructions. IFXTrades is a financial technology and market research platform; we do not hold client funds or act as a broker-dealer.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function readStringField(obj: Record<string, unknown> | null, keys: string[]): string | null {
  if (!obj) return null;
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function extractScenarioText(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  if (isRecord(value)) {
    const parts = [
      readStringField(value, ["headline", "title", "condition", "trigger"]),
      readStringField(value, ["summary", "rationale", "description", "implication", "analysis"]),
    ].filter((part): part is string => Boolean(part));
    if (parts.length > 0) {
      return parts.join("  -  ");
    }
  }
  return null;
}

function parseMarketImpactList(rawList: unknown): MarketImpactAsset[] {
  if (!Array.isArray(rawList)) return [];
  const items: MarketImpactAsset[] = [];

  for (const entry of rawList) {
    if (!isRecord(entry)) continue;
    const symbol = readStringField(entry, ["symbol", "pair", "instrument", "ticker"]);
    if (!symbol) continue;

    const price = toFiniteNumber(
      entry.price ?? entry.current_price ?? entry.currentPrice ?? entry.spot
    );
    const change24hPct = toFiniteNumber(
      entry.change_24h_pct ?? entry.change24hPct ?? entry.change_pct ?? entry.changePct
    );
    const sensitivityNote =
      readStringField(entry, [
        "sensitivity_note",
        "sensitivityNote",
        "sensitivity",
        "note",
        "rationale",
        "impact",
      ]) ?? "Monitor spread widening and liquidity depth around release window.";
    const bias = readStringField(entry, ["bias", "direction"]);

    items.push({
      symbol: symbol.toUpperCase(),
      price,
      change24hPct,
      sensitivityNote,
      bias,
    });
  }

  return items;
}

function parseExplanationPayload(raw: unknown): AiEventExplanation {
  if (!isRecord(raw)) {
    throw new Error("Invalid response payload from IFX Macro Desk.");
  }

  if (raw.success === false) {
    const errMsg =
      typeof raw.error === "string" && raw.error.trim().length > 0
        ? raw.error
        : "Unable to synthesize macro event explanation.";
    throw new Error(errMsg);
  }

  const root = isRecord(raw.data) ? raw.data : raw;

  const plainEnglishSummary =
    readStringField(root, [
      "plain_english_summary",
      "plainEnglishSummary",
      "summary",
      "thesis",
      "overview",
      "explanation",
    ]) ?? "Macro catalyst synthesis generated from latest release telemetry.";

  const hawkishCase =
    extractScenarioText(
      root.hawkish_case ??
        root.hawkishCase ??
        root.bullishReaction ??
        root.bullish_reaction ??
        root.upside_case ??
        root.upsideCase ??
        root.bullish_case
    ) ??
    "Stronger-than-consensus print or hawkish central bank guidance typically supports higher short-end yields and strengthens the domestic currency.";

  const dovishCase =
    extractScenarioText(
      root.dovish_case ??
        root.dovishCase ??
        root.bearishReaction ??
        root.bearish_reaction ??
        root.downside_case ??
        root.downsideCase ??
        root.bearish_case
    ) ??
    "Softer-than-expected data or dovish policy commentary typically compresses front-end rate expectations and pressures the domestic currency.";

  const marketImpact = parseMarketImpactList(
    root.impactedAssets ??
      root.impacted_assets ??
      root.market_impact ??
      root.marketImpact ??
      root.live_market_impact ??
      root.liveMarketImpact ??
      root.impact_grid ??
      root.assets
  );

  const slippageRiskGuardrail =
    readStringField(root, [
      "riskAndSlippageNote",
      "risk_and_slippage_note",
      "slippage_risk_guardrail",
      "slippageRiskGuardrail",
      "risk_guardrail",
      "riskGuardrail",
      "guardrail",
      "risk_note",
    ]) ??
    "Expect transient spread expansion, asymmetric gap risk, and reduced top-of-book depth within 2-5 minutes of scheduled macro prints.";

  const disclaimer =
    readStringField(root, [
      "educationalDisclaimer",
      "educational_disclaimer",
      "disclaimer",
      "compliance_notice",
    ]) ?? DEFAULT_DISCLAIMER;

  return {
    plainEnglishSummary,
    hawkishCase,
    dovishCase,
    marketImpact,
    slippageRiskGuardrail,
    disclaimer,
  };
}

function formatMetricValue(val: string | number | null | undefined, unit?: string | null): string {
  if (val === null || val === undefined || String(val).trim() === "") {
    return " - ";
  }
  const str = String(val).trim();
  if (unit && !str.endsWith(unit)) {
    return `${str}${unit}`;
  }
  return str;
}

function formatAssetPrice(symbol: string, price: number | null): string {
  if (price === null || !Number.isFinite(price)) return " - ";
  const upper = symbol.toUpperCase();
  const decimals = upper.includes("JPY")
    ? 3
    : upper.includes("EUR") || upper.includes("GBP") || upper.includes("AUD") || upper.includes("CAD") || upper.includes("CHF")
    ? 5
    : 2;
  return price.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function normalizeImpactTier(event: ExplainableEventInput | null): string {
  if (!event) return "MEDIUM";
  const raw = (event.impact_tier || event.impact || "").toString().trim().toUpperCase();
  if (raw === "EXTREME" || raw === "HIGH" || raw === "MEDIUM" || raw === "LOW") {
    return raw;
  }
  if (typeof event.impact_score === "number") {
    if (event.impact_score >= 80) return "HIGH";
    if (event.impact_score >= 55) return "MEDIUM";
    return "LOW";
  }
  return "MEDIUM";
}

function getImpactBadgeClasses(impact: string): string {
  switch (impact) {
    case "EXTREME":
    case "HIGH":
      return "border-rose-500/35 bg-rose-500/15 text-rose-300";
    case "MEDIUM":
      return "border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#D4AF37]";
    default:
      return "border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#38BDF8]";
  }
}

export const AiEventExplainerModal: React.FC<AiEventExplainerModalProps> = ({
  open,
  isOpen,
  onClose,
  event,
}) => {
  const visible = Boolean(open ?? isOpen);
  const titleId = useId();
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<AiEventExplanation | null>(null);
  const [retryNonce, setRetryNonce] = useState<number>(0);

  const resolvedHeadline = useMemo(() => {
    if (!event) return "Macroeconomic Event Analysis";
    return (
      event.headline ||
      event.title ||
      event.event_name ||
      event.eventName ||
      "Macroeconomic Event Analysis"
    );
  }, [event]);

  const resolvedCurrency = useMemo(() => {
    if (!event) return "USD";
    return (
      event.currency ||
      event.affected_currencies?.[0] ||
      event.country ||
      "GLOBAL"
    ).toUpperCase();
  }, [event]);

  const resolvedImpact = useMemo(() => normalizeImpactTier(event), [event]);

  useEffect(() => {
    if (!visible) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [visible, onClose]);

  useEffect(() => {
    if (!visible || !event) return;

    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError(null);
    setExplanation(null);

    const inferredKind: "calendar" | "news" =
      event.kind ??
      (event.actual !== undefined ||
      event.forecast !== undefined ||
      event.previous !== undefined ||
      Boolean(event.scheduled_time)
        ? "calendar"
        : "news");

    const toOptionalMetricStr = (val: string | number | null | undefined): string | null => {
      if (val === null || val === undefined || String(val).trim() === "") return null;
      return formatMetricValue(val, event.unit);
    };

    const requestBody = {
      id: event.id,
      kind: inferredKind,
      title: resolvedHeadline,
      headline: resolvedHeadline,
      event_name: resolvedHeadline,
      currency: resolvedCurrency,
      country: event.country,
      category: event.category,
      impact: resolvedImpact,
      actual: toOptionalMetricStr(event.actual),
      forecast: toOptionalMetricStr(event.forecast),
      previous: toOptionalMetricStr(event.previous),
      unit: event.unit ?? null,
      summary: event.summary,
      affected_currencies: event.affected_currencies,
      scheduled_time: event.scheduled_time || event.published_at,
      source_name: event.source_name,
    };

    fetch("/api/intelligence/explain-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json: unknown = await res.json().catch(() => null);
        if (!res.ok) {
          const message =
            isRecord(json) && typeof json.error === "string"
              ? json.error
              : `IFX Macro Desk returned HTTP ${res.status}`;
          throw new Error(message);
        }
        return parseExplanationPayload(json);
      })
      .then((parsed) => {
        if (!active) return;
        setExplanation(parsed);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Unable to synthesize macro scenario at this moment."
        );
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [visible, event, resolvedHeadline, resolvedCurrency, resolvedImpact, retryNonce]);

  if (!visible || !event) {
    return null;
  }

  const hasTelemetryNumbers =
    event.actual !== undefined ||
    event.forecast !== undefined ||
    event.previous !== undefined;

  const modalContent = (
    <div
      className="fixed inset-0 z-[140] flex justify-end bg-[#06080D]/80 backdrop-blur-md"
      role="presentation"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-full w-full max-w-2xl flex-col border-l border-[#D4AF37]/25 bg-[#06080D] text-[#F8FAFC] shadow-2xl"
      >
        {/* Sticky Header */}
        <header className="sticky top-0 z-10 border-b border-white/10 bg-[#0D121D] px-5 py-4 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <IfxMacroDeskMark size={13} />
                  IFX Macro Desk
                </span>
                <span className="rounded border border-white/10 bg-[#06080D] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                  Desk Scenario Brief
                </span>
                <span className="rounded border border-white/15 bg-[#06080D] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F8FAFC]">
                  {resolvedCurrency}
                </span>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${getImpactBadgeClasses(
                    resolvedImpact
                  )}`}
                >
                  {resolvedImpact} IMPACT
                </span>
                {event.category && (
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">
                    • {event.category}
                  </span>
                )}
              </div>

              <h2
                id={titleId}
                className="text-base font-bold leading-snug text-[#F8FAFC] sm:text-lg"
              >
                {resolvedHeadline}
              </h2>

              {hasTelemetryNumbers && (
                <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px]">
                  <span className="rounded-md border border-white/10 bg-[#06080D] px-2.5 py-1 text-[#CBD5E1]">
                    Actual:{" "}
                    <strong className="text-[#10B981]">
                      {formatMetricValue(event.actual, event.unit)}
                    </strong>
                  </span>
                  <span className="rounded-md border border-white/10 bg-[#06080D] px-2.5 py-1 text-[#CBD5E1]">
                    Forecast:{" "}
                    <strong className="text-[#38BDF8]">
                      {formatMetricValue(event.forecast, event.unit)}
                    </strong>
                  </span>
                  <span className="rounded-md border border-white/10 bg-[#06080D] px-2.5 py-1 text-[#CBD5E1]">
                    Previous:{" "}
                    <strong className="text-[#F8FAFC]">
                      {formatMetricValue(event.previous, event.unit)}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close macro event analysis"
              className="shrink-0 rounded-lg border border-white/10 bg-[#06080D] p-2 text-[#CBD5E1] transition hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
          {loading && (
            <div aria-live="polite" className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#0D121D] p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37]/15">
                  <IfxMacroDeskMark size={18} className="animate-pulse" />
                </div>
                <div>
                  <p className="font-mono text-xs font-semibold text-[#F8FAFC]">
                    Synthesizing macro scenario & live spot quotes...
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#CBD5E1]">
                    Cross-referencing policy transmission channels and currency sensitivity.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-24 animate-pulse rounded-xl border border-white/[0.06] bg-[#0D121D]"
                  />
                ))}
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="rounded-xl border border-rose-500/30 bg-[#0D121D] p-5 text-center">
              <AlertTriangle className="mx-auto mb-2.5 h-6 w-6 text-rose-400" />
              <p className="font-mono text-sm font-semibold text-[#F8FAFC]">
                Synthesis Request Interrupted
              </p>
              <p className="mt-1 text-xs text-[#CBD5E1]">{error}</p>
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3.5 py-2 font-mono text-xs font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Synthesis
              </button>
            </div>
          )}

          {!loading && !error && explanation && (
            <>
              {/* Plain-English Summary */}
              <article className="rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-4 sm:p-5">
                <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <IfxMacroDeskMark size={14} />
                  Plain-English Summary
                </div>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  {explanation.plainEnglishSummary}
                </p>
              </article>

              {/* Hawkish vs Dovish Case Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <article className="rounded-xl border border-[#10B981]/30 bg-[#0D121D] p-4">
                  <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
                    <TrendingUp className="h-3.5 w-3.5" />
                    Hawkish / Upside Case
                  </div>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    {explanation.hawkishCase}
                  </p>
                </article>

                <article className="rounded-xl border border-rose-500/30 bg-[#0D121D] p-4">
                  <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-rose-400">
                    <TrendingDown className="h-3.5 w-3.5" />
                    Dovish / Downside Case
                  </div>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    {explanation.dovishCase}
                  </p>
                </article>
              </div>

              {/* Live Market Impact Grid */}
              <section className="rounded-xl border border-white/10 bg-[#0D121D] p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    Live Market Impact Grid
                  </h3>
                  <span className="font-mono text-[10px] text-[#CBD5E1]">
                    Spot Quotes & Sensitivity
                  </span>
                </div>

                {explanation.marketImpact.length === 0 ? (
                  <p className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3 font-mono text-xs text-[#CBD5E1]">
                    Live cross-asset impact telemetry is unavailable for this release.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {explanation.marketImpact.map((asset) => {
                      const isPositive =
                        asset.change24hPct !== null && asset.change24hPct >= 0;
                      const formattedPct =
                        asset.change24hPct !== null
                          ? `${asset.change24hPct >= 0 ? "+" : ""}${asset.change24hPct.toFixed(2)}%`
                          : " - ";

                      return (
                        <div
                          key={asset.symbol}
                          className="flex flex-col justify-between rounded-lg border border-white/[0.08] bg-[#06080D] p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-xs font-bold text-[#F8FAFC]">
                                {asset.symbol}
                              </span>
                              {asset.bias && (
                                <span className="ml-2 rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#CBD5E1]">
                                  {asset.bias}
                                </span>
                              )}
                            </div>

                            <div className="text-right font-mono">
                              <div className="text-xs font-semibold text-[#F8FAFC]">
                                {formatAssetPrice(asset.symbol, asset.price)}
                              </div>
                              <div
                                className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                                  asset.change24hPct === null
                                    ? "text-[#CBD5E1]"
                                    : isPositive
                                    ? "text-[#10B981]"
                                    : "text-rose-400"
                                }`}
                              >
                                {asset.change24hPct !== null &&
                                  (isPositive ? (
                                    <ArrowUpRight className="h-3 w-3" />
                                  ) : (
                                    <ArrowDownRight className="h-3 w-3" />
                                  ))}
                                {formattedPct}
                              </div>
                            </div>
                          </div>

                          <p className="mt-2 text-[11px] leading-relaxed text-[#CBD5E1]">
                            {asset.sensitivityNote}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Slippage & Risk Guardrail */}
              <article className="rounded-xl border border-[#D4AF37]/30 bg-[#0D121D] p-4 sm:p-5">
                <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Slippage & Risk Guardrail
                </div>
                <p className="text-xs leading-relaxed text-[#CBD5E1]">
                  {explanation.slippageRiskGuardrail}
                </p>
              </article>
            </>
          )}
        </div>

        {/* Sticky Non-Advisory Compliance Footer */}
        <footer className="border-t border-white/10 bg-[#0D121D] px-5 py-3.5 sm:px-7">
          <p className="text-[11px] leading-relaxed text-[#CBD5E1]">
            {explanation?.disclaimer || DEFAULT_DISCLAIMER}
          </p>
        </footer>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export const ExplainWithAiButton: React.FC<ExplainWithAiButtonProps> = ({
  event,
  title,
  headline,
  eventName,
  summary,
  category,
  country,
  currency,
  impact,
  actual,
  forecast,
  previous,
  unit,
  scheduledTime,
  publishedAt,
  sourceName,
  size = "sm",
  label = "Desk Scenario Brief",
  className = "",
}) => {
  const [open, setOpen] = useState<boolean>(false);

  const mergedEvent = useMemo<ExplainableEventInput>(
    () => ({
      ...event,
      ...(title !== undefined ? { title } : {}),
      ...(headline !== undefined ? { headline } : {}),
      ...(eventName !== undefined ? { event_name: eventName } : {}),
      ...(summary !== undefined ? { summary } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(country !== undefined ? { country } : {}),
      ...(currency !== undefined ? { currency } : {}),
      ...(impact !== undefined ? { impact } : {}),
      ...(actual !== undefined ? { actual } : {}),
      ...(forecast !== undefined ? { forecast } : {}),
      ...(previous !== undefined ? { previous } : {}),
      ...(unit !== undefined ? { unit } : {}),
      ...(scheduledTime !== undefined ? { scheduled_time: scheduledTime } : {}),
      ...(publishedAt !== undefined ? { published_at: publishedAt } : {}),
      ...(sourceName !== undefined ? { source_name: sourceName } : {}),
    }),
    [
      event,
      title,
      headline,
      eventName,
      summary,
      category,
      country,
      currency,
      impact,
      actual,
      forecast,
      previous,
      unit,
      scheduledTime,
      publishedAt,
      sourceName,
    ]
  );

  const handleOpen = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  }, []);

  const sizeClasses =
    size === "xs"
      ? "px-2.5 py-1 text-[10px] gap-1"
      : size === "md"
      ? "px-4 py-2 text-xs gap-2"
      : "px-3 py-1.5 text-[11px] gap-1.5";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        onMouseDown={(e) => e.stopPropagation()}
        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/15 font-mono font-semibold text-[#D4AF37] transition hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${sizeClasses} ${className}`}
      >
        <IfxMacroDeskMark size={size === "xs" ? 13 : 15} />
        <span>{label || "Desk Scenario Brief"}</span>
      </button>

      <AiEventExplainerModal
        open={open}
        onClose={() => setOpen(false)}
        event={mergedEvent}
      />
    </>
  );
};

export default AiEventExplainerModal;
