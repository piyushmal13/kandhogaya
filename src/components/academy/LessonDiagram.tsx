import React, { useMemo, useState } from "react";
import type { AcademyCaseStudy } from "../../data/academyCurriculum";
import { useTheme } from "../../contexts/ThemeContext";
import {
  buildNewsImageSrcSet,
  isKnownLowResOrGenericImage,
  pickHqCategoryPhoto,
} from "../../utils/hqEditorialPhotos";

interface LessonDiagramProps {
  lessonId: string;
  title: string;
  visualBannerUrl?: string;
  caseStudy?: AcademyCaseStudy;
}

const LESSON_BANNER_SPECS: ReadonlyArray<[string, string, string]> = [
  ["t1-l1", "majors", "Spot FX quote conventions and contract lots"],
  ["t1-l2", "academy", "FX structure candlestick market cycles"],
  ["t1-l3", "central_banks", "Institutional desk session liquidity sweeps"],
  ["t1-l4", "regulation", "Prop firm drawdown mathematics risk ruin"],
  ["t1-l5", "gold", "FOMC liquidity gold execution mechanics"],
  ["t1-l6", "indices", "MQL5 tick slippage execution architecture"],
  ["t2-l1", "gold", "TIPS real yields SOFR gold macro trends"],
  ["t2-l2", "central_banks", "Two-year sovereign yield spreads FX forward carry"],
  ["t2-l3", "macro", "CFTC TFF leveraged money positioning squeezes"],
  ["t3-l1", "majors", "Institutional block orders resting stop liquidity"],
  ["t3-l2", "academy", "Three-candle displacement Fair Value Gaps FVG"],
  ["t3-l3", "macro", "Raw ECN A-book depth slippage cost audit"],
  ["t4-l1", "regulation", "Fractional Kelly compounding drawdown variance"],
  ["t4-l2", "indices", "Personal daily equity cutoff tilt lockouts"],
  ["t4-l3", "academy", "Monte Carlo 300-path R-multiple ruin test"],
  ["t5-l1", "indices", "Idempotent CTrade MQL5 order routing spread gates"],
  ["t5-l2", "crypto", "HMAC zero-custody MT5 deal stream execution sync"],
  ["t5-l3", "central_banks", "Economic calendar macro news pause hooks"],
];

const UNIQUE_LESSON_BANNERS: Readonly<Record<string, string>> = (() => {
  const used = new Set<string>();
  const map: Record<string, string> = {};
  for (const [id, category, seed] of LESSON_BANNER_SPECS) {
    map[id] = pickHqCategoryPhoto(category, `${id}-${seed}`, used, 1400, "webp");
  }
  return map;
})();

function resolveUniqueLessonBanner(lessonId: string, title: string, provided?: string): string {
  const clean = (provided || "").trim();
  if (clean && !isKnownLowResOrGenericImage(clean)) return clean;
  if (UNIQUE_LESSON_BANNERS[lessonId]) return UNIQUE_LESSON_BANNERS[lessonId];
  return pickHqCategoryPhoto("academy", `${lessonId}-${title}`, undefined, 1400, "webp");
}

function formatExhibitTitle(rawTitle: string): string {
  return rawTitle.replace(/^Lesson\s+\d+\s*\|\s*/i, "").trim();
}

function sanitizeWalkthrough(text: string): string {
  return text.replace(/\s*—\s*/g, ", ");
}

const SURFACE_INNER_CLASS =
  "rounded-xl border border-white/[0.08] bg-[#05070B] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-[#F5F7FB]";

const SURFACE_STAT_CLASS =
  "rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-[#F5F7FB]";

const SVG_FONT = "var(--font-mono), ui-monospace, SFMono-Regular, monospace";

export const LessonDiagram: React.FC<LessonDiagramProps> = ({
  lessonId,
  title,
  visualBannerUrl,
  caseStudy,
}) => {
  const { resolvedTheme } = useTheme();
  const isPearl = resolvedTheme === "pearl";

  const svg = useMemo(
    () =>
      isPearl
        ? {
            bg: "#F8FAFC",
            card: "#FFFFFF",
            cardMuted: "#F1F5F9",
            border: "rgba(15, 23, 42, 0.14)",
            grid: "#CBD5E1",
            textPrimary: "#0F172A",
            textSecondary: "#334155",
            textMuted: "#475569",
            gold: "#9A6F0C",
            goldText: "#7C5806",
            sky: "#0369A1",
            skySoft: "rgba(3, 105, 161, 0.10)",
            emerald: "#047857",
            emeraldSoft: "rgba(4, 120, 87, 0.08)",
            rose: "#BE123C",
            roseText: "#BE123C",
            roseSoft: "rgba(190, 18, 60, 0.08)",
            amber: "#B45309",
            violet: "#6D28D9",
            neutralBar: "#94A3B8",
          }
        : {
            bg: "#05070B",
            card: "#0B101B",
            cardMuted: "#121A2B",
            border: "rgba(255, 255, 255, 0.12)",
            grid: "#334155",
            textPrimary: "#F8FAFC",
            textSecondary: "#D1D5DB",
            textMuted: "#9CA3AF",
            gold: "#D4AF37",
            goldText: "#E6C25A",
            sky: "#38BDF8",
            skySoft: "rgba(56, 189, 248, 0.14)",
            emerald: "#10B981",
            emeraldSoft: "rgba(16, 185, 129, 0.09)",
            rose: "#F87171",
            roseText: "#FDA4AF",
            roseSoft: "rgba(248, 113, 113, 0.09)",
            amber: "#FBBF24",
            violet: "#A78BFA",
            neutralBar: "#475569",
          },
    [isPearl]
  );

  const resolvedBanner = resolveUniqueLessonBanner(lessonId, title, visualBannerUrl);
  const [costAssetMode, setCostAssetMode] = useState<"fx" | "crypto">("fx");
  const [riskPerTrade, setRiskPerTrade] = useState<number>(0.4);
  const [activeSession, setActiveSession] = useState<"asia" | "london" | "ny" | "rollover">("ny");
  const [kellyFraction, setKellyFraction] = useState<number>(0.25);
  const [spreadShiftBps, setSpreadShiftBps] = useState<number>(15);

  const trackPrefix = lessonId.slice(0, 2);

  // Dynamic calculation for t1-l4 Risk-of-Ruin & 7-Loss Drawdown Lab
  const sevenLossDdPct = Number((sevenLossCompounded(riskPerTrade) * 100).toFixed(2));
  const dailyPropLimit = 4.5;
  const maxSafeMargin = Number((dailyPropLimit - sevenLossDdPct).toFixed(2));

  // Track 4 Fractional Kelly interactive output
  const fullKellyRiskPct = 14.0;
  const activeKellyRiskPct = Number((fullKellyRiskPct * kellyFraction).toFixed(2));
  const simulatedPeakDd = Number((kellyFraction === 1 ? 42.8 : kellyFraction >= 0.5 ? 19.4 : 4.2).toFixed(1));

  const cleanTitle = formatExhibitTitle(title);

  return (
    <section
      aria-label={`Interactive trade case and exhibit for ${cleanTitle}`}
      className="my-6 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 sm:p-5 text-[#F8FAFC] space-y-4 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-900/[0.09]">
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            {cleanTitle}
          </div>
          <div className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Trade case and interactive exhibit
          </div>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
          {lessonId.toUpperCase()}
        </span>
      </div>

      {/* Per-lesson image + worked real-trade case study */}
      {(resolvedBanner || caseStudy) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {resolvedBanner && (
            <figure className={`lg:col-span-5 flex flex-col overflow-hidden ${SURFACE_INNER_CLASS}`}>
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#05070B] [[data-theme=pearl]_&]:bg-slate-100">
                <img
                  src={resolvedBanner}
                  srcSet={buildNewsImageSrcSet(resolvedBanner)}
                  sizes="(max-width: 1024px) 100vw, 480px"
                  alt={`Desk diagram and chart visual for ${cleanTitle}`}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    const img = e.currentTarget;
                    img.onerror = null;
                    img.src = pickHqCategoryPhoto("academy", `${lessonId}-fallback-${title}`, undefined, 1400, "webp");
                  }}
                  className="h-full w-full object-cover"
                />
              </div>
              <figcaption className="flex items-center justify-between gap-2 border-t border-white/[0.08] px-3 py-2 font-mono text-xs tabular-nums text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:text-slate-600">
                <span>{lessonId.toUpperCase()} reference</span>
                <span className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-800">
                  {caseStudy?.assetClass || "Market desk"}
                </span>
              </figcaption>
            </figure>
          )}

          {caseStudy && (
            <div
              className={`${resolvedBanner ? "lg:col-span-7" : "lg:col-span-12"} ${SURFACE_INNER_CLASS} p-4 flex flex-col justify-between gap-3`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-sm font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Illustrative example: <span className="font-mono text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">{caseStudy.pair}</span>
                </div>
                <span className="font-mono text-xs font-medium tabular-nums text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                  R:R {caseStudy.rr}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div className="rounded-lg border border-white/[0.08] bg-[#0B101B] p-2.5 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white">
                  <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Entry</div>
                  <div className="mt-0.5 font-medium text-[#38BDF8] break-words [[data-theme=pearl]_&]:text-[#0369A1]">
                    {caseStudy.entry}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-500/25 bg-[#0B101B] p-2.5 [[data-theme=pearl]_&]:border-rose-600/25 [[data-theme=pearl]_&]:bg-white">
                  <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Hard stop</div>
                  <div className="mt-0.5 font-medium text-rose-300 break-words [[data-theme=pearl]_&]:text-[#BE123C]">
                    {caseStudy.stopLoss}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/25 bg-[#0B101B] p-2.5 [[data-theme=pearl]_&]:border-emerald-600/25 [[data-theme=pearl]_&]:bg-white">
                  <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Target</div>
                  <div className="mt-0.5 font-medium text-emerald-300 break-words [[data-theme=pearl]_&]:text-[#047857]">
                    {caseStudy.target}
                  </div>
                </div>
              </div>

              <p className="text-xs sm:text-[13px] leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                {sanitizeWalkthrough(caseStudy.walkthrough)}
              </p>
            </div>
          )}
        </div>
      )}

      {lessonId === "t1-l1" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCostAssetMode("fx")}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 font-mono text-xs font-medium transition-colors duration-150 cursor-pointer ${
                costAssetMode === "fx"
                  ? "border border-[#D4AF37] bg-[#D4AF37] text-[#05070B]"
                  : "border border-white/[0.1] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
              }`}
            >
              G10 FX ECN vs. Standard
            </button>
            <button
              type="button"
              onClick={() => setCostAssetMode("crypto")}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 font-mono text-xs font-medium transition-colors duration-150 cursor-pointer ${
                costAssetMode === "crypto"
                  ? "border border-[#D4AF37] bg-[#D4AF37] text-[#05070B]"
                  : "border border-white/[0.1] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
              }`}
            >
              Crypto Spot vs. Perps cost stack
            </button>
          </div>

          <svg
            viewBox="0 0 680 215"
            className={`w-full h-auto p-2 ${SURFACE_INNER_CLASS}`}
            role="img"
            aria-label={
              costAssetMode === "fx"
                ? "FX ECN vs Standard Spread Cost Comparison"
                : "Crypto Spot vs Perpetual Funding and Taker Fee Cost Stack"
            }
          >
            <rect x="0" y="0" width="680" height="215" rx="10" fill={svg.bg} />
            <text x="20" y="26" fill={svg.textMuted} fontSize="11" fontFamily={SVG_FONT}>
              {costAssetMode === "fx"
                ? "Round-turn execution drag (1.00 lot EUR/USD, USD per ticket)"
                : "Crypto perpetual round-turn cost stack ($100,000 notional position)"}
            </text>

            {costAssetMode === "fx" ? (
              <>
                <rect x="20" y="45" width="435" height="44" rx="8" fill={svg.card} stroke={svg.emerald} strokeWidth="1.2" />
                <text x="34" y="64" fill={svg.emerald} fontSize="11" fontWeight="600" fontFamily={SVG_FONT}>
                  Raw ECN account ($0.10-0.20 pip + $7 comm)
                </text>
                <rect x="34" y="73" width="35" height="9" rx="2" fill={svg.sky} />
                <rect x="72" y="73" width="90" height="9" rx="2" fill={svg.gold} />
                <text x="172" y="81" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
                  ~$8.50 total drag (0.85 pip eq.)
                </text>

                <rect x="20" y="103" width="640" height="44" rx="8" fill={svg.card} stroke={svg.rose} strokeWidth="1.2" />
                <text x="34" y="122" fill={svg.roseText} fontSize="11" fontWeight="600" fontFamily={SVG_FONT}>
                  Marked-up zero-commission account (1.8 pips spread)
                </text>
                <rect x="34" y="131" width="230" height="9" rx="2" fill={svg.rose} />
                <text x="275" y="139" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
                  ~$18.00+ hidden drag (2.1x higher cost over 100 trades)
                </text>

                <rect x="20" y="160" width="640" height="40" rx="8" fill={svg.cardMuted} stroke={svg.border} strokeWidth="1" />
                <text x="34" y="184" fill={svg.goldText} fontSize="11" fontFamily={SVG_FONT}>
                  100-trade difference: $850 ECN vs. $1,800 retail = $950 saved before edge
                </text>
              </>
            ) : (
              <>
                <rect x="20" y="45" width="440" height="44" rx="8" fill={svg.card} stroke={svg.emerald} strokeWidth="1.2" />
                <text x="34" y="64" fill={svg.emerald} fontSize="11" fontWeight="600" fontFamily={SVG_FONT}>
                  Maker limit entry + maker exit (0.02% + 0.02%)
                </text>
                <rect x="34" y="73" width="80" height="9" rx="2" fill={svg.emerald} />
                <text x="124" y="81" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
                  $40.00 fees + controlled 8h funding carry
                </text>

                <rect x="20" y="103" width="640" height="44" rx="8" fill={svg.card} stroke={svg.rose} strokeWidth="1.2" />
                <text x="34" y="122" fill={svg.roseText} fontSize="11" fontWeight="600" fontFamily={SVG_FONT}>
                  Taker market entry + exit + crowded positive funding
                </text>
                <rect x="34" y="131" width="140" height="9" rx="2" fill={svg.rose} />
                <rect x="178" y="131" width="75" height="9" rx="2" fill={svg.amber} />
                <text x="263" y="139" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
                  $100+ fees + 0.01%-0.05% funding every 8 hours
                </text>

                <rect x="20" y="160" width="640" height="40" rx="8" fill={svg.cardMuted} stroke={svg.border} strokeWidth="1" />
                <text x="34" y="184" fill={svg.goldText} fontSize="11" fontFamily={SVG_FONT}>
                  Perp rule: cross-check Mark Price vs. Last Price before placing stops
                </text>
              </>
            )}
          </svg>

          <div className={`overflow-x-auto ${SURFACE_INNER_CLASS}`}>
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead className="border-b border-white/[0.08] bg-[#0B101B] text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Execution tier</th>
                  <th className="px-3.5 py-2.5 font-medium">{costAssetMode === "fx" ? "Spread" : "Fee rate"}</th>
                  <th className="px-3.5 py-2.5 font-medium">{costAssetMode === "fx" ? "Commission" : "8h funding"}</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Ticket cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] [[data-theme=pearl]_&]:divide-slate-900/[0.08]">
                <tr className="bg-emerald-500/[0.06] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-emerald-50/70 [[data-theme=pearl]_&]:text-slate-900">
                  <td className="px-3.5 py-2.5 font-medium text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                    {costAssetMode === "fx" ? "Raw ECN (active benchmark)" : "Maker limit entry and exit"}
                  </td>
                  <td className="px-3.5 py-2.5">{costAssetMode === "fx" ? "0.10-0.20 pip" : "0.02% + 0.02%"}</td>
                  <td className="px-3.5 py-2.5">{costAssetMode === "fx" ? "$7.00 / lot" : "Controlled carry"}</td>
                  <td className="px-3.5 py-2.5 text-right font-medium">{costAssetMode === "fx" ? "$8.50" : "$40.00"}</td>
                </tr>
                <tr className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  <td className="px-3.5 py-2.5">
                    {costAssetMode === "fx" ? "Marked-up zero-commission" : "Taker market entry and exit"}
                  </td>
                  <td className="px-3.5 py-2.5">{costAssetMode === "fx" ? "1.80 pips" : "0.05% + 0.05%"}</td>
                  <td className="px-3.5 py-2.5">{costAssetMode === "fx" ? "$0.00" : "0.01%-0.05% / 8h"}</td>
                  <td className="px-3.5 py-2.5 text-right text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]">
                    {costAssetMode === "fx" ? "$18.00+" : "$100.00+"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {lessonId === "t1-l2" && (
        <svg
          viewBox="0 0 680 220"
          className={`w-full h-auto p-2 ${SURFACE_INNER_CLASS}`}
          role="img"
          aria-label="Break of Structure vs Liquidity Sweep and Premium Discount Equilibrium"
        >
          <rect x="0" y="0" width="680" height="220" rx="10" fill={svg.bg} />
          <text x="20" y="24" fill={svg.textMuted} fontSize="11" fontFamily={SVG_FONT}>
            Structural BOS vs. liquidity sweep and 50% equilibrium mapping
          </text>
          <rect x="30" y="45" width="620" height="65" fill={svg.roseSoft} />
          <rect x="30" y="110" width="620" height="75" fill={svg.emeraldSoft} />
          <line x1="30" y1="110" x2="650" y2="110" stroke={svg.gold} strokeDasharray="5 4" strokeWidth="1.2" />
          <text x="515" y="64" fill={svg.roseText} fontSize="10" fontFamily={SVG_FONT}>
            Premium zone (&gt;50%)
          </text>
          <text x="515" y="104" fill={svg.goldText} fontSize="10" fontFamily={SVG_FONT}>
            50% equilibrium
          </text>
          <text x="515" y="176" fill={svg.emerald} fontSize="10" fontFamily={SVG_FONT}>
            Discount zone (&lt;50%)
          </text>

          <polyline
            fill="none"
            stroke={svg.sky}
            strokeWidth="2.5"
            points="45,165 130,105 185,140 285,68 345,135 435,88 495,52 585,78"
          />
          <line x1="285" y1="68" x2="365" y2="68" stroke={svg.textMuted} strokeDasharray="3 3" />
          <line x1="435" y1="88" x2="435" y2="56" stroke={svg.rose} strokeWidth="2" />
          <circle cx="435" cy="56" r="4" fill={svg.rose} />
          <text x="372" y="50" fill={svg.roseText} fontSize="10" fontFamily={SVG_FONT}>
            Wick sweep (no body close)
          </text>

          <circle cx="495" cy="52" r="4" fill={svg.emerald} />
          <text x="488" y="40" fill={svg.emerald} fontSize="10" fontFamily={SVG_FONT}>
            Body close BOS
          </text>

          <circle cx="185" cy="140" r="5" fill={svg.gold} />
          <text x="155" y="160" fill={svg.goldText} fontSize="10" fontFamily={SVG_FONT}>
            Protected HL entry
          </text>

          <text x="30" y="206" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
            Desk rule: avoid trend longs deep in Premium; look for H4 Discount displacement.
          </text>
        </svg>
      )}

      {lessonId === "t1-l3" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "asia", label: "Asian range (00-06 GMT)" },
                { id: "london", label: "London open (07-10:30 GMT)" },
                { id: "ny", label: "NY overlap (13-16:30 GMT)" },
                { id: "rollover", label: "Bank rollover (21:30-23 GMT)" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSession(s.id)}
                className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors duration-150 cursor-pointer ${
                  activeSession === s.id
                    ? "border border-[#D4AF37] bg-[#D4AF37] text-[#05070B]"
                    : "border border-white/[0.1] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <svg
            viewBox="0 0 680 190"
            className={`w-full h-auto p-2 ${SURFACE_INNER_CLASS}`}
            role="img"
            aria-label="24-Hour Global Session Volatility and Liquidity Profile"
          >
            <rect x="0" y="0" width="680" height="190" rx="10" fill={svg.bg} />
            <text x="20" y="24" fill={svg.textMuted} fontSize="11" fontFamily={SVG_FONT}>
              24-hour FX and crypto overlap volatility profile (UTC / GMT)
            </text>
            {[
              { x: 30, h: 28, g: "asia", lbl: "00" },
              { x: 56, h: 25, g: "asia", lbl: "02" },
              { x: 82, h: 30, g: "asia", lbl: "04" },
              { x: 112, h: 42, g: "asia", lbl: "06" },
              { x: 142, h: 92, g: "london", lbl: "07" },
              { x: 172, h: 108, g: "london", lbl: "08" },
              { x: 202, h: 86, g: "london", lbl: "10" },
              { x: 232, h: 45, g: "lunch", lbl: "12" },
              { x: 262, h: 122, g: "ny", lbl: "13:30" },
              { x: 298, h: 128, g: "ny", lbl: "14:30" },
              { x: 334, h: 112, g: "ny", lbl: "16" },
              { x: 368, h: 65, g: "ny", lbl: "18" },
              { x: 400, h: 40, g: "late", lbl: "20" },
              { x: 432, h: 16, g: "rollover", lbl: "22" },
            ].map((bar) => {
              const selected = bar.g === activeSession;
              const fill =
                bar.g === "rollover"
                  ? svg.rose
                  : selected
                  ? svg.gold
                  : bar.g === "ny" || bar.g === "london"
                  ? svg.sky
                  : svg.neutralBar;
              return (
                <g key={bar.x}>
                  <rect x={bar.x} y={152 - bar.h} width="22" height={bar.h} rx="3" fill={fill} opacity={selected ? 1 : 0.72} />
                  <text x={bar.x + 2} y="168" fill={svg.textMuted} fontSize="9" fontFamily={SVG_FONT}>
                    {bar.lbl}
                  </text>
                </g>
              );
            })}

            <rect x="468" y="42" width="196" height="122" rx="8" fill={svg.card} stroke={svg.gold} strokeWidth="1" />
            <text x="480" y="62" fill={svg.goldText} fontSize="11" fontWeight="600" fontFamily={SVG_FONT}>
              {activeSession === "asia" && "Asia window"}
              {activeSession === "london" && "London open"}
              {activeSession === "ny" && "NY overlap + US open"}
              {activeSession === "rollover" && "Bank rollover gate"}
            </text>
            <text x="480" y="84" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
              {activeSession === "asia" && "Mean reversion; mark range."}
              {activeSession === "london" && "Sweeps Asian boundary."}
              {activeSession === "ny" && "Peak FX, Gold & BTC flow."}
              {activeSession === "rollover" && "Spreads jump 3x-10x; no fills."}
            </text>
            <text x="480" y="106" fill={svg.sky} fontSize="10" fontFamily={SVG_FONT}>
              {activeSession === "ny"
                ? "13:30 GMT: CPI / NFP drops"
                : activeSession === "london"
                ? "Tightest EUR/GBP ECN spreads"
                : activeSession === "rollover"
                ? "Daily swap debit/credit runs"
                : "Wait for London volume push"}
            </text>
            <text x="480" y="148" fill={activeSession === "rollover" ? svg.roseText : svg.emerald} fontSize="10" fontFamily={SVG_FONT}>
              {activeSession === "rollover" ? "Status: Hard lockout" : "Status: Mapped protocol"}
            </text>
          </svg>
        </div>
      )}

      {lessonId === "t1-l4" && (
        <div className="space-y-3">
          <div className={`flex flex-wrap items-center justify-between gap-3 p-3.5 ${SURFACE_INNER_CLASS}`}>
            <div className="font-mono text-xs tabular-nums text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              Prop drawdown lab: risk per ticket{" "}
              <strong className="font-medium text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                {riskPerTrade.toFixed(2)}%
              </strong>
            </div>
            <input
              type="range"
              min="0.2"
              max="1.5"
              step="0.05"
              value={riskPerTrade}
              onChange={(e) => setRiskPerTrade(Number(e.target.value))}
              aria-label="Risk percentage per trade"
              className="w-48 accent-[#D4AF37] [[data-theme=pearl]_&]:accent-[#9A6F0C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                7-loss cluster drawdown
              </div>
              <div
                className={`mt-1 text-base font-medium ${
                  sevenLossDdPct >= 4.5
                    ? "text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]"
                    : "text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900"
                }`}
              >
                -{sevenLossDdPct.toFixed(2)}%
              </div>
            </div>
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                4.5% daily guardrail status
              </div>
              <div
                className={`mt-1 text-base font-medium ${
                  maxSafeMargin >= 0.5
                    ? "text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]"
                    : "text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]"
                }`}
              >
                {maxSafeMargin >= 0 ? `Within limit (+${maxSafeMargin.toFixed(2)}%)` : `Exceeds limit (${maxSafeMargin.toFixed(2)}%)`}
              </div>
            </div>
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                Trades until 5% daily limit
              </div>
              <div className="mt-1 text-base font-medium text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                {Math.max(1, Math.floor(4.5 / riskPerTrade))} consecutive stops
              </div>
            </div>
          </div>
        </div>
      )}

      {lessonId === "t1-l5" && (
        <svg
          viewBox="0 0 680 190"
          className={`w-full h-auto p-2 ${SURFACE_INNER_CLASS}`}
          role="img"
          aria-label="Inverse Correlation of US 10Y Real Yields vs Spot Gold XAUUSD"
        >
          <rect x="0" y="0" width="680" height="190" rx="10" fill={svg.bg} />
          <text x="20" y="24" fill={svg.textMuted} fontSize="11" fontFamily={SVG_FONT}>
            Transmission: Nominal yields minus breakeven inflation = Real yield vs. XAU/USD
          </text>
          <line x1="40" y1="150" x2="640" y2="150" stroke={svg.grid} strokeWidth="1" />
          <polyline fill="none" stroke={svg.sky} strokeWidth="2.5" points="50,60 150,75 260,115 360,130 460,92 560,65 630,55" />
          <polyline fill="none" stroke={svg.gold} strokeWidth="2.5" points="50,132 150,115 260,70 360,55 460,96 560,124 630,135" />
          <circle cx="360" cy="130" r="4" fill={svg.sky} />
          <circle cx="360" cy="55" r="4" fill={svg.gold} />
          <text x="55" y="46" fill={svg.sky} fontSize="10" fontFamily={SVG_FONT}>
            US10Y real yield (TIPS)
          </text>
          <text x="55" y="145" fill={svg.goldText} fontSize="10" fontFamily={SVG_FONT}>
            Spot Gold XAU/USD (inverse response)
          </text>
          <text x="40" y="176" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
            Pre-CPI / FOMC rule: flatten tight stops T-15m before spread widening occurs.
          </text>
        </svg>
      )}

      {lessonId === "t1-l6" && (
        <svg
          viewBox="0 0 680 185"
          className={`w-full h-auto p-2 ${SURFACE_INNER_CLASS}`}
          role="img"
          aria-label="Four-Stage Deterministic Desk Execution and Tradebook Loop"
        >
          <rect x="0" y="0" width="680" height="185" rx="10" fill={svg.bg} />
          <text x="20" y="24" fill={svg.textMuted} fontSize="11" fontFamily={SVG_FONT}>
            White-box execution pipeline (Pre-trade gate to audit loop)
          </text>
          {[
            { x: 20, step: "01 Context", body: "HTF + session\n+ calendar clear", stroke: svg.sky },
            { x: 185, step: "02 Sizing", body: "0.25-0.5% equity\n/ stop distance", stroke: svg.gold },
            { x: 350, step: "03 Execute", body: "Hard SL active\nNo spread breach", stroke: svg.emerald },
            { x: 515, step: "04 Tradebook", body: "Sync fill + cut\nnegative edge", stroke: svg.violet },
          ].map((box, idx) => (
            <g key={box.step}>
              <rect x={box.x} y="48" width="145" height="92" rx="10" fill={svg.card} stroke={box.stroke} strokeWidth="1.4" />
              <text x={box.x + 12} y="70" fill={box.stroke} fontSize="10" fontWeight="600" fontFamily={SVG_FONT}>
                {box.step}
              </text>
              {box.body.split("\n").map((line, li) => (
                <text key={li} x={box.x + 12} y={92 + li * 16} fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
                  {line}
                </text>
              ))}
              {idx < 3 && (
                <text x={box.x + 150} y="96" fill={svg.goldText} fontSize="14" fontFamily={SVG_FONT}>
                  -&gt;
                </text>
              )}
            </g>
          ))}
          <text x="20" y="168" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
            Applies equally to MT5 FX/Gold tickets and Spot/Perp Crypto positions synced to Tradebook.
          </text>
        </svg>
      )}

      {trackPrefix === "t2" && (
        <div className="space-y-3">
          <div className={`flex flex-wrap items-center justify-between gap-3 p-3.5 font-mono text-xs tabular-nums ${SURFACE_INNER_CLASS}`}>
            <span className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              Yield-spread pulse (<code className="text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">US02Y - DE02Y</code>):{" "}
              <strong
                className={
                  spreadShiftBps >= 0
                    ? "font-medium text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]"
                    : "font-medium text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]"
                }
              >
                {spreadShiftBps >= 0 ? `+${spreadShiftBps} bps USD hawkish` : `${spreadShiftBps} bps USD dovish`}
              </strong>
            </span>
            <input
              type="range"
              min="-30"
              max="30"
              step="5"
              value={spreadShiftBps}
              onChange={(e) => setSpreadShiftBps(Number(e.target.value))}
              aria-label="Simulate US minus German 2-Year yield differential change"
              className="w-44 accent-[#D4AF37] [[data-theme=pearl]_&]:accent-[#9A6F0C]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                USD / DXY carry pressure
              </div>
              <div
                className={`mt-1 font-medium ${
                  spreadShiftBps > 0
                    ? "text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]"
                    : spreadShiftBps < 0
                    ? "text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]"
                    : "text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
                }`}
              >
                {spreadShiftBps > 0 ? "Bid USD carry (+)" : spreadShiftBps < 0 ? "Weak USD (-)" : "Neutral"}
              </div>
            </div>
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                EUR/USD and XAU/USD tilt
              </div>
              <div className="mt-1 font-medium text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                {spreadShiftBps > 0 ? "Sell premium rallies" : spreadShiftBps < 0 ? "Buy H4 discount sweeps" : "Mean reversion"}
              </div>
            </div>
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                Execution mode
              </div>
              <div className="mt-1 font-medium text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                {Math.abs(spreadShiftBps) >= 15 ? "Macro trend runner" : "Tight intraday target"}
              </div>
            </div>
          </div>
        </div>
      )}

      {trackPrefix === "t3" && (
        <svg
          viewBox="0 0 680 190"
          className={`w-full h-auto p-2 ${SURFACE_INNER_CLASS}`}
          role="img"
          aria-label="Liquidity Sweep Plus Fair Value Gap Execution Model"
        >
          <rect x="0" y="0" width="680" height="190" rx="10" fill={svg.bg} />
          <text x="20" y="22" fill={svg.textMuted} fontSize="11" fontFamily={SVG_FONT}>
            Sweep -&gt; 3-candle FVG -&gt; 50% retracement entry model
          </text>
          <line x1="30" y1="54" x2="360" y2="54" stroke={svg.grid} strokeDasharray="4 4" />
          <text x="35" y="46" fill={svg.roseText} fontSize="9" fontFamily={SVG_FONT}>
            Buyside equal highs (stop cluster)
          </text>
          <rect x="75" y="64" width="16" height="32" fill={svg.emerald} rx="2" />
          <rect x="125" y="64" width="16" height="30" fill={svg.emerald} rx="2" />
          {/* Sweep wick */}
          <line x1="185" y1="36" x2="185" y2="96" stroke={svg.rose} strokeWidth="2" />
          <rect x="177" y="56" width="16" height="32" fill={svg.rose} rx="2" />
          {/* Displacement FVG zone */}
          <rect x="215" y="92" width="185" height="22" fill={svg.skySoft} stroke={svg.sky} strokeDasharray="3 3" />
          <text x="224" y="106" fill={svg.sky} fontSize="9" fontFamily={SVG_FONT}>
            Bearish FVG (50% retest)
          </text>
          <rect x="225" y="114" width="16" height="44" fill={svg.rose} rx="2" />
          {/* Retest into FVG */}
          <circle cx="345" cy="103" r="5" fill={svg.gold} />
          <text x="355" y="98" fill={svg.goldText} fontSize="10" fontWeight="600" fontFamily={SVG_FONT}>
            Limit fill at 50% FVG (stop above sweep)
          </text>
          <polyline fill="none" stroke={svg.emerald} strokeWidth="2" strokeDasharray="4 3" points="345,103 440,145 560,168" />
          <text x="455" y="162" fill={svg.emerald} fontSize="10" fontFamily={SVG_FONT}>
            External SSL target (3.5R+)
          </text>
        </svg>
      )}

      {trackPrefix === "t4" && (
        <div className="space-y-3">
          <div className={`flex flex-wrap items-center justify-between gap-3 p-3.5 font-mono text-xs tabular-nums ${SURFACE_INNER_CLASS}`}>
            <span className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">Fractional Kelly stress selector</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { val: 0.25, label: "0.25x Quarter Kelly (Recommended)" },
                { val: 0.5, label: "0.50x Half Kelly" },
                { val: 1.0, label: "1.00x Full Kelly" },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setKellyFraction(opt.val)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    kellyFraction === opt.val
                      ? "border border-[#D4AF37] bg-[#D4AF37] text-[#05070B]"
                      : "border border-white/[0.1] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs tabular-nums">
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                Active fraction allocation
              </div>
              <div className="mt-1 text-base font-medium text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                {activeKellyRiskPct.toFixed(2)}% risk / ticket
              </div>
            </div>
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                95th-pct Monte Carlo max DD
              </div>
              <div
                className={`mt-1 text-base font-medium ${
                  simulatedPeakDd > 10
                    ? "text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]"
                    : "text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]"
                }`}
              >
                -{simulatedPeakDd.toFixed(1)}%
              </div>
            </div>
            <div className={SURFACE_STAT_CLASS}>
              <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                Prop 10% survival verdict
              </div>
              <div
                className={`mt-1 text-base font-medium ${
                  simulatedPeakDd > 10
                    ? "text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]"
                    : "text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]"
                }`}
              >
                {simulatedPeakDd > 10 ? "Exceeds prop cap" : "Passes (<4.5% target)"}
              </div>
            </div>
          </div>
        </div>
      )}

      {trackPrefix === "t5" && (
        <svg
          viewBox="0 0 680 165"
          className={`w-full h-auto p-2 ${SURFACE_INNER_CLASS}`}
          role="img"
          aria-label="White-Box MQL5 and Calendar IPC Architecture"
        >
          <rect x="0" y="0" width="680" height="165" rx="10" fill={svg.bg} />
          <text x="20" y="24" fill={svg.textMuted} fontSize="11" fontFamily={SVG_FONT}>
            Zero-password IPC pipeline: Calendar gate -&gt; CTrade safety -&gt; HMAC Tradebook stream
          </text>
          {[
            { x: 20, title: "Macro filter", line1: "T-15m CPI/FOMC", line2: "Auto-pause hook", stroke: svg.sky },
            { x: 185, title: "Pre-flight", line1: "MaxSpread + StopLvl", line2: "Unique MagicNumber", stroke: svg.gold },
            { x: 350, title: "MT5 / Crypto", line1: "CTrade / ReduceOnly", line2: "Hard SL attached", stroke: svg.emerald },
            { x: 515, title: "Tradebook IPC", line1: "OnTradeTransaction()", line2: "SHA-256 verified", stroke: svg.violet },
          ].map((b, i) => (
            <g key={b.title}>
              <rect x={b.x} y="44" width="145" height="92" rx="10" fill={svg.card} stroke={b.stroke} strokeWidth="1.3" />
              <text x={b.x + 12} y="66" fill={b.stroke} fontSize="10" fontWeight="600" fontFamily={SVG_FONT}>
                {b.title}
              </text>
              <text x={b.x + 12} y="88" fill={svg.textPrimary} fontSize="10" fontFamily={SVG_FONT}>
                {b.line1}
              </text>
              <text x={b.x + 12} y="106" fill={svg.textSecondary} fontSize="10" fontFamily={SVG_FONT}>
                {b.line2}
              </text>
              {i < 3 && (
                <text x={b.x + 151} y="92" fill={svg.goldText} fontSize="14" fontFamily={SVG_FONT}>
                  -&gt;
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
    </section>
  );
};

function sevenLossCompounded(riskPct: number): number {
  const r = Math.min(Math.max(riskPct, 0.05), 10) / 100;
  return 1 - Math.pow(1 - r, 7);
}
