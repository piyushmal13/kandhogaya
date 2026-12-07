import React, { useState } from "react";
import type { AcademyCaseStudy } from "../../data/academyCurriculum";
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

export const LessonDiagram: React.FC<LessonDiagramProps> = ({
  lessonId,
  title,
  visualBannerUrl,
  caseStudy,
}) => {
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

  return (
    <div className="fi-terminal-card my-5 rounded-2xl border border-[#D4AF37]/30 bg-[#0B1222] p-4 sm:p-5 text-[#F8FAFC] shadow-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
            Interactive Visual Exhibit &amp; Real Trade Case Lab
          </div>
          <div className="text-xs font-semibold text-slate-200">{title}</div>
        </div>
        <span className="rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
          Exhibit {lessonId.toUpperCase()}
        </span>
      </div>

      {/* Unique Per-Lesson Image Exhibit + Case Study Visual Breakdown */}
      {(resolvedBanner || caseStudy) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {resolvedBanner && (
            <div className="lg:col-span-5 relative overflow-hidden rounded-xl border border-white/10 bg-[#070C17] min-h-[165px]">
              <img
                src={resolvedBanner}
                srcSet={buildNewsImageSrcSet(resolvedBanner)}
                sizes="(max-width: 1024px) 100vw, 480px"
                alt={`Desk diagram and chart visual for ${title}`}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  const img = e.currentTarget;
                  img.onerror = null;
                  img.src = pickHqCategoryPhoto("academy", `${lessonId}-fallback-${title}`, undefined, 1400, "webp");
                }}
                className="h-full w-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06080D]/90 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#D4AF37] font-bold uppercase">{lessonId.toUpperCase()} Exhibit</span>
                <span className="rounded bg-black/60 px-2 py-0.5 text-slate-200">{caseStudy?.assetClass || "Institutional"}</span>
              </div>
            </div>
          )}

          {caseStudy && (
            <div className={`${resolvedBanner ? "lg:col-span-7" : "lg:col-span-12"} rounded-xl border border-[#D4AF37]/25 bg-[#070C17] p-3.5 flex flex-col justify-between space-y-2.5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono text-[11px] font-bold text-[#F8FAFC]">
                  Worked Real Example: <span className="text-[#D4AF37]">{caseStudy.pair}</span>
                </div>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                  R:R {caseStudy.rr}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                <div className="rounded-lg border border-white/10 bg-[#0B1221] p-2">
                  <div className="text-slate-400">ENTRY</div>
                  <div className="text-[#38BDF8] font-bold truncate">{caseStudy.entry}</div>
                </div>
                <div className="rounded-lg border border-rose-500/25 bg-[#0B1221] p-2">
                  <div className="text-slate-400">HARD STOP</div>
                  <div className="text-rose-300 font-bold truncate">{caseStudy.stopLoss}</div>
                </div>
                <div className="rounded-lg border border-emerald-500/25 bg-[#0B1221] p-2">
                  <div className="text-slate-400">TARGET</div>
                  <div className="text-emerald-300 font-bold truncate">{caseStudy.target}</div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">{caseStudy.walkthrough}</p>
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
              className={`rounded-lg px-3 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                costAssetMode === "fx"
                  ? "bg-[#D4AF37] text-[#06080D]"
                  : "border border-white/15 bg-white/5 text-slate-300 hover:border-[#D4AF37]/40"
              }`}
            >
              G10 FX ECN vs. Standard
            </button>
            <button
              type="button"
              onClick={() => setCostAssetMode("crypto")}
              className={`rounded-lg px-3 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                costAssetMode === "crypto"
                  ? "bg-[#D4AF37] text-[#06080D]"
                  : "border border-white/15 bg-white/5 text-slate-300 hover:border-[#D4AF37]/40"
              }`}
            >
              Crypto Spot vs. Perps Cost Stack
            </button>
          </div>

          <svg
            viewBox="0 0 680 215"
            className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2"
            role="img"
            aria-label={costAssetMode === "fx" ? "FX ECN vs Standard Spread Cost Comparison" : "Crypto Spot vs Perpetual Funding and Taker Fee Cost Stack"}
          >
            <text x="20" y="26" fill="#94A3B8" fontSize="11" fontFamily="monospace">
              {costAssetMode === "fx"
                ? "ALL-IN ROUND-TURN EXECUTION DRAG (1.00 LOT EUR/USD, USD PER TICKET)"
                : "CRYPTO PERPETUAL ROUND-TURN COST STACK ($100,000 NOTIONAL POSITION)"}
            </text>

            {costAssetMode === "fx" ? (
              <>
                <rect x="20" y="45" width="435" height="44" rx="8" fill="#111C33" stroke="#10B981" strokeWidth="1.2" />
                <text x="34" y="64" fill="#10B981" fontSize="11" fontWeight="bold" fontFamily="monospace">
                  RAW ECN ACCOUNT ($0.10-0.20 pip + $7 comm)
                </text>
                <rect x="34" y="73" width="35" height="9" rx="2" fill="#38BDF8" />
                <rect x="72" y="73" width="90" height="9" rx="2" fill="#D4AF37" />
                <text x="172" y="81" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
                  ~$8.50 Total Drag (0.85 pip eq.)
                </text>

                <rect x="20" y="103" width="640" height="44" rx="8" fill="#111C33" stroke="#F87171" strokeWidth="1.2" />
                <text x="34" y="122" fill="#FDA4AF" fontSize="11" fontWeight="bold" fontFamily="monospace">
                  MARKED-UP &quot;ZERO COMMISSION&quot; ACCOUNT (1.8 pips spread)
                </text>
                <rect x="34" y="131" width="230" height="9" rx="2" fill="#F87171" />
                <text x="275" y="139" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
                  ~$18.00+ Hidden Drag (2.1x higher cost over 100 trades)
                </text>

                <rect x="20" y="160" width="640" height="40" rx="8" fill="#0D1628" stroke="#D4AF37" strokeWidth="0.8" />
                <text x="34" y="184" fill="#D4AF37" fontSize="11" fontFamily="monospace">
                  100-Trade Differential: $850 ECN vs. $1,800 Retail = $950 Saved Alpha Before Strategy Edge
                </text>
              </>
            ) : (
              <>
                <rect x="20" y="45" width="440" height="44" rx="8" fill="#111C33" stroke="#10B981" strokeWidth="1.2" />
                <text x="34" y="64" fill="#10B981" fontSize="11" fontWeight="bold" fontFamily="monospace">
                  MAKER LIMIT ENTRY + MAKER EXIT (0.02% + 0.02%)
                </text>
                <rect x="34" y="73" width="80" height="9" rx="2" fill="#10B981" />
                <text x="124" y="81" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
                  $40.00 Fees + Controlled 8h Funding Carry
                </text>

                <rect x="20" y="103" width="640" height="44" rx="8" fill="#111C33" stroke="#F87171" strokeWidth="1.2" />
                <text x="34" y="122" fill="#FDA4AF" fontSize="11" fontWeight="bold" fontFamily="monospace">
                  TAKER MARKET ENTRY + MARKET EXIT + POSITIVE CROWDED FUNDING
                </text>
                <rect x="34" y="131" width="140" height="9" rx="2" fill="#F87171" />
                <rect x="178" y="131" width="75" height="9" rx="2" fill="#FBBF24" />
                <text x="263" y="139" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
                  $100+ Fees + 0.01%-0.05% Funding Every 8 Hours
                </text>

                <rect x="20" y="160" width="640" height="40" rx="8" fill="#0D1628" stroke="#D4AF37" strokeWidth="0.8" />
                <text x="34" y="184" fill="#D4AF37" fontSize="11" fontFamily="monospace">
                  Perp Rule: Cross-check Mark Price vs. Last Price before placing high-leverage stops
                </text>
              </>
            )}
          </svg>
        </div>
      )}

      {lessonId === "t1-l2" && (
        <svg
          viewBox="0 0 680 220"
          className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2"
          role="img"
          aria-label="Break of Structure vs Liquidity Sweep and Premium Discount Equilibrium"
        >
          <text x="20" y="24" fill="#94A3B8" fontSize="11" fontFamily="monospace">
            STRUCTURAL BOS vs. LIQUIDITY SWEEP &amp; 50% EQUILIBRIUM MAPPING
          </text>
          <rect x="30" y="45" width="620" height="65" fill="rgba(248,113,113,0.08)" />
          <rect x="30" y="110" width="620" height="75" fill="rgba(16,185,129,0.08)" />
          <line x1="30" y1="110" x2="650" y2="110" stroke="#D4AF37" strokeDasharray="5 4" strokeWidth="1.2" />
          <text x="530" y="64" fill="#FDA4AF" fontSize="10" fontFamily="monospace">PREMIUM ZONE (&gt;50%)</text>
          <text x="530" y="104" fill="#D4AF37" fontSize="10" fontFamily="monospace">50% EQUILIBRIUM</text>
          <text x="530" y="176" fill="#34D399" fontSize="10" fontFamily="monospace">DISCOUNT ZONE (&lt;50%)</text>

          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            points="45,165 130,105 185,140 285,68 345,135 435,88 495,52 585,78"
          />
          <line x1="285" y1="68" x2="365" y2="68" stroke="#94A3B8" strokeDasharray="3 3" />
          <line x1="435" y1="88" x2="435" y2="56" stroke="#F87171" strokeWidth="2" />
          <circle cx="435" cy="56" r="4" fill="#F87171" />
          <text x="380" y="50" fill="#FDA4AF" fontSize="10" fontFamily="monospace">Wick Sweep (No Body Close)</text>

          <circle cx="495" cy="52" r="4" fill="#10B981" />
          <text x="488" y="42" fill="#34D399" fontSize="10" fontFamily="monospace">Body Close BOS</text>

          <circle cx="185" cy="140" r="5" fill="#D4AF37" />
          <text x="155" y="160" fill="#D4AF37" fontSize="10" fontFamily="monospace">Protected HL Entry</text>

          <text x="30" y="206" fill="#CBD5E1" fontSize="10" fontFamily="monospace">
            Desk Rule: Never initiate trend longs deep in Premium; execute pullback displacement from H4 Discount.
          </text>
        </svg>
      )}

      {lessonId === "t1-l3" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "asia", label: "Asian Range (00-06 GMT)" },
                { id: "london", label: "London Open (07-10:30 GMT)" },
                { id: "ny", label: "NY Overlap (13-16:30 GMT)" },
                { id: "rollover", label: "Bank Rollover (21:30-23 GMT)" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSession(s.id)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold transition cursor-pointer ${
                  activeSession === s.id
                    ? "bg-[#D4AF37] text-[#06080D]"
                    : "border border-white/15 bg-white/5 text-slate-300"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <svg
            viewBox="0 0 680 190"
            className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2"
            role="img"
            aria-label="24-Hour Global Session Volatility and Liquidity Profile"
          >
            <text x="20" y="24" fill="#94A3B8" fontSize="11" fontFamily="monospace">
              24-HOUR INSTITUTIONAL FX &amp; CRYPTO OVERLAP VOLATILITY PROFILE (UTC / GMT)
            </text>
            {[
              { x: 35, h: 28, g: "asia", lbl: "00" },
              { x: 60, h: 25, g: "asia", lbl: "02" },
              { x: 85, h: 30, g: "asia", lbl: "04" },
              { x: 115, h: 42, g: "asia", lbl: "06" },
              { x: 145, h: 92, g: "london", lbl: "07" },
              { x: 175, h: 108, g: "london", lbl: "08" },
              { x: 205, h: 86, g: "london", lbl: "10" },
              { x: 235, h: 45, g: "lunch", lbl: "12" },
              { x: 265, h: 122, g: "ny", lbl: "13:30" },
              { x: 300, h: 128, g: "ny", lbl: "14:30" },
              { x: 335, h: 112, g: "ny", lbl: "16" },
              { x: 370, h: 65, g: "ny", lbl: "18" },
              { x: 405, h: 40, g: "late", lbl: "20" },
              { x: 440, h: 16, g: "rollover", lbl: "22" },
            ].map((bar) => {
              const selected = bar.g === activeSession;
              const fill =
                bar.g === "rollover"
                  ? "#F87171"
                  : selected
                  ? "#D4AF37"
                  : bar.g === "ny" || bar.g === "london"
                  ? "#38BDF8"
                  : "#475569";
              return (
                <g key={bar.x}>
                  <rect x={bar.x} y={152 - bar.h} width="22" height={bar.h} rx="3" fill={fill} opacity={selected ? 1 : 0.72} />
                  <text x={bar.x + 2} y="168" fill="#94A3B8" fontSize="9" fontFamily="monospace">{bar.lbl}</text>
                </g>
              );
            })}

            <rect x="485" y="42" width="180" height="122" rx="8" fill="#111C33" stroke="#D4AF37" strokeWidth="1" />
            <text x="498" y="62" fill="#D4AF37" fontSize="11" fontWeight="bold" fontFamily="monospace">
              {activeSession === "asia" && "ASIA WINDOW"}
              {activeSession === "london" && "LONDON OPEN"}
              {activeSession === "ny" && "NY OVERLAP + US OPEN"}
              {activeSession === "rollover" && "BANK ROLLOVER GATE"}
            </text>
            <text x="498" y="84" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
              {activeSession === "asia" && "Mean reversion; mark highs/lows."}
              {activeSession === "london" && "Sweeps Asian boundary + expansion."}
              {activeSession === "ny" && "Peak FX + Gold + BTC ETF liquidity."}
              {activeSession === "rollover" && "Spreads jump 3x-10x; no entries."}
            </text>
            <text x="498" y="106" fill="#38BDF8" fontSize="10" fontFamily="monospace">
              {activeSession === "ny"
                ? "13:30 GMT: CPI / NFP / GDP drops"
                : activeSession === "london"
                ? "Tightest EUR/GBP ECN spreads"
                : activeSession === "rollover"
                ? "Daily swap debit/credit runs"
                : "Wait for London volume impulse"}
            </text>
            <text x="498" y="148" fill="#10B981" fontSize="10" fontFamily="monospace">
              {activeSession === "rollover" ? "STATUS: HARD LOCKOUT" : "STATUS: MAPPED PROTOCOL"}
            </text>
          </svg>
        </div>
      )}

      {lessonId === "t1-l4" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#070C17] border border-white/10 p-3">
            <div className="font-mono text-xs text-slate-300">
              Interactive Prop Drawdown Lab — Risk per Ticket:{" "}
              <strong className="text-[#D4AF37]">{riskPerTrade.toFixed(2)}%</strong>
            </div>
            <input
              type="range"
              min="0.2"
              max="1.5"
              step="0.05"
              value={riskPerTrade}
              onChange={(e) => setRiskPerTrade(Number(e.target.value))}
              aria-label="Risk percentage per trade"
              className="w-48 accent-[#D4AF37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs">
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">7-Loss Cluster Drawdown</div>
              <div className={`mt-1 text-lg font-bold ${sevenLossDdPct >= 4.5 ? "text-rose-400" : "text-white"}`}>
                -{sevenLossDdPct}%
              </div>
            </div>
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">4.5% Daily Guardrail Status</div>
              <div className={`mt-1 text-lg font-bold ${maxSafeMargin >= 0.5 ? "text-emerald-400" : "text-rose-400"}`}>
                {maxSafeMargin >= 0 ? `SAFE (+${maxSafeMargin}% buffer)` : `BREACH RISK (${maxSafeMargin}%)`}
              </div>
            </div>
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">Trades Until 5% Daily Lock</div>
              <div className="mt-1 text-lg font-bold text-[#38BDF8]">
                {Math.max(1, Math.floor(4.5 / riskPerTrade))} Consecutive Stops
              </div>
            </div>
          </div>
        </div>
      )}

      {lessonId === "t1-l5" && (
        <svg
          viewBox="0 0 680 190"
          className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2"
          role="img"
          aria-label="Inverse Correlation of US 10Y Real Yields vs Spot Gold XAUUSD"
        >
          <text x="20" y="24" fill="#94A3B8" fontSize="11" fontFamily="monospace">
            TRANSMISSION MECHANISM: NOMINAL YIELDS - BREAKEVEN INFLATION = REAL YIELD vs. XAU/USD
          </text>
          <line x1="40" y1="150" x2="640" y2="150" stroke="#334155" strokeWidth="1" />
          <polyline fill="none" stroke="#38BDF8" strokeWidth="2.5" points="50,60 150,75 260,115 360,130 460,92 560,65 630,55" />
          <polyline fill="none" stroke="#D4AF37" strokeWidth="2.5" points="50,132 150,115 260,70 360,55 460,96 560,124 630,135" />
          <circle cx="360" cy="130" r="4" fill="#38BDF8" />
          <circle cx="360" cy="55" r="4" fill="#D4AF37" />
          <text x="55" y="46" fill="#38BDF8" fontSize="10" fontFamily="monospace">US10Y Real Yield (TIPS)</text>
          <text x="55" y="145" fill="#D4AF37" fontSize="10" fontFamily="monospace">Spot Gold XAU/USD (Inverse Response)</text>
          <text x="255" y="176" fill="#CBD5E1" fontSize="10" fontFamily="monospace">
            Pre-CPI / FOMC Rule: Flatten tight stops T-15m before spread widening occurs.
          </text>
        </svg>
      )}

      {lessonId === "t1-l6" && (
        <svg
          viewBox="0 0 680 185"
          className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2"
          role="img"
          aria-label="Four-Stage Deterministic Desk Execution and Tradebook Loop"
        >
          <text x="20" y="24" fill="#94A3B8" fontSize="11" fontFamily="monospace">
            WHITE-BOX DESK EXECUTION PIPELINE (PRE-TRADE GATE -&gt; AUDIT LOOP)
          </text>
          {[
            { x: 20, step: "01 CONTEXT", body: "HTF + Session\n+ Calendar Clear", stroke: "#38BDF8" },
            { x: 185, step: "02 SIZING", body: "0.25-0.5% Equity\n/ Stop Distance", stroke: "#D4AF37" },
            { x: 350, step: "03 EXECUTE", body: "Hard SL Active\nNo Spread Breach", stroke: "#10B981" },
            { x: 515, step: "04 TRADEBOOK", body: "Sync Fill + Cut\nNegative Expectancy", stroke: "#A78BFA" },
          ].map((box, idx) => (
            <g key={box.step}>
              <rect x={box.x} y="48" width="145" height="92" rx="10" fill="#111C33" stroke={box.stroke} strokeWidth="1.4" />
              <text x={box.x + 12} y="70" fill={box.stroke} fontSize="10" fontWeight="bold" fontFamily="monospace">{box.step}</text>
              {box.body.split("\n").map((line, li) => (
                <text key={li} x={box.x + 12} y={92 + li * 16} fill="#E2E8F0" fontSize="10" fontFamily="monospace">{line}</text>
              ))}
              {idx < 3 && <text x={box.x + 150} y="96" fill="#D4AF37" fontSize="14" fontFamily="monospace">-&gt;</text>}
            </g>
          ))}
          <text x="20" y="168" fill="#CBD5E1" fontSize="10" fontFamily="monospace">
            Applies identically to MT5 FX/Gold tickets and Spot/Perp Crypto positions synced to IFX Tradebook.
          </text>
        </svg>
      )}

      {trackPrefix === "t2" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#070C17] border border-white/10 p-3 font-mono text-xs">
            <span>
              Interactive Yield-Spread Pulse (<code className="text-[#38BDF8]">US02Y - DE02Y</code>):{" "}
              <strong className={spreadShiftBps >= 0 ? "text-emerald-400" : "text-rose-400"}>
                {spreadShiftBps >= 0 ? `+${spreadShiftBps} bps USD Hawkish` : `${spreadShiftBps} bps USD Dovish`}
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
              className="w-44 accent-[#D4AF37]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs">
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">USD / DXY Carry Pressure</div>
              <div className={`mt-1 font-bold ${spreadShiftBps > 0 ? "text-emerald-400" : spreadShiftBps < 0 ? "text-rose-400" : "text-slate-300"}`}>
                {spreadShiftBps > 0 ? "BID USD CARRY (+)" : spreadShiftBps < 0 ? "WEAK USD (-)" : "NEUTRAL"}
              </div>
            </div>
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">EUR/USD &amp; XAU/USD Tilt</div>
              <div className="mt-1 font-bold text-[#D4AF37]">
                {spreadShiftBps > 0 ? "Sell Premium Rallies" : spreadShiftBps < 0 ? "Buy H4 Discount Sweeps" : "Mean Reversion"}
              </div>
            </div>
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">Desk Execution Mode</div>
              <div className="mt-1 font-bold text-[#38BDF8]">
                {Math.abs(spreadShiftBps) >= 15 ? "Macro Trend Runner" : "Tight Intraday Target"}
              </div>
            </div>
          </div>
        </div>
      )}

      {trackPrefix === "t3" && (
        <svg viewBox="0 0 680 190" className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2" role="img" aria-label="Liquidity Sweep Plus Fair Value Gap Execution Model">
          <text x="20" y="22" fill="#94A3B8" fontSize="11" fontFamily="monospace">
            INSTITUTIONAL SWEEP -&gt; 3-CANDLE FVG -&gt; CONSEQ. ENCROACHMENT (50%) ENTRY MODEL
          </text>
          <line x1="30" y1="54" x2="360" y2="54" stroke="#94A3B8" strokeDasharray="4 4" />
          <text x="35" y="46" fill="#FDA4AF" fontSize="9" fontFamily="monospace">BUYSIDE EQUAL HIGHS (STOP CLUSTER)</text>
          <rect x="75" y="64" width="16" height="32" fill="#10B981" rx="2" />
          <rect x="125" y="64" width="16" height="30" fill="#10B981" rx="2" />
          {/* Sweep wick */}
          <line x1="185" y1="36" x2="185" y2="96" stroke="#F87171" strokeWidth="2" />
          <rect x="177" y="56" width="16" height="32" fill="#F87171" rx="2" />
          {/* Displacement FVG zone */}
          <rect x="215" y="92" width="185" height="22" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" strokeDasharray="3 3" />
          <text x="224" y="106" fill="#38BDF8" fontSize="9" fontFamily="monospace">BEARISH FVG (50% RETEST)</text>
          <rect x="225" y="114" width="16" height="44" fill="#F87171" rx="2" />
          {/* Retest into FVG */}
          <circle cx="345" cy="103" r="5" fill="#D4AF37" />
          <text x="355" y="98" fill="#D4AF37" fontSize="10" fontWeight="bold" fontFamily="monospace">LIMIT FILL @ 50% FVG (STOP ABOVE SWEEP)</text>
          <polyline fill="none" stroke="#10B981" strokeWidth="2" strokeDasharray="4 3" points="345,103 440,145 560,168" />
          <text x="455" y="162" fill="#10B981" fontSize="10" fontFamily="monospace">EXTERNAL SSL TARGET (3.5R+)</text>
        </svg>
      )}

      {trackPrefix === "t4" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#070C17] border border-white/10 p-3 font-mono text-xs">
            <span>Fractional Kelly Stress Selector:</span>
            <div className="flex gap-1.5">
              {[
                { val: 0.25, label: "0.25x Quarter Kelly (Recommended)" },
                { val: 0.5, label: "0.50x Half Kelly" },
                { val: 1.0, label: "1.00x Full Kelly" },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setKellyFraction(opt.val)}
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                    kellyFraction === opt.val ? "bg-[#D4AF37] text-[#06080D]" : "border border-white/15 bg-[#0D121D] text-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs">
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">Active Fraction Allocation</div>
              <div className="mt-1 text-lg font-black text-[#D4AF37]">{activeKellyRiskPct}% Risk / Ticket</div>
            </div>
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">95th-Pct Monte Carlo Max DD</div>
              <div className={`mt-1 text-lg font-black ${simulatedPeakDd > 10 ? "text-rose-400" : "text-emerald-400"}`}>
                -{simulatedPeakDd}%
              </div>
            </div>
            <div className="rounded-xl bg-[#070C17] border border-white/10 p-3">
              <div className="text-[10px] uppercase text-slate-400">Prop 10% Survival Verdict</div>
              <div className={`mt-1 text-lg font-black ${simulatedPeakDd > 10 ? "text-rose-400" : "text-emerald-400"}`}>
                {simulatedPeakDd > 10 ? "FAILS PROP CAP" : "SURVIVES (<4.5% Target)"}
              </div>
            </div>
          </div>
        </div>
      )}

      {trackPrefix === "t5" && (
        <svg viewBox="0 0 680 165" className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2" role="img" aria-label="White-Box MQL5 and Calendar IPC Architecture">
          <text x="20" y="24" fill="#94A3B8" fontSize="11" fontFamily="monospace">
            ZERO-PASSWORD IPC PIPELINE: CALENDAR GATE -&gt; CTRADE SAFETY -&gt; HMAC TRADEBOOK STREAM
          </text>
          {[
            { x: 20, title: "MACRO FILTER", line1: "T-15m CPI/FOMC", line2: "Auto-Pause Hook", stroke: "#38BDF8" },
            { x: 185, title: "PRE-FLIGHT", line1: "MaxSpread + StopLvl", line2: "Unique MagicNumber", stroke: "#D4AF37" },
            { x: 350, title: "MT5 / CRYPTO", line1: "CTrade / ReduceOnly", line2: "Hard SL Attached", stroke: "#10B981" },
            { x: 515, title: "TRADEBOOK IPC", line1: "OnTradeTransaction()", line2: "SHA-256 Verified", stroke: "#A78BFA" },
          ].map((b, i) => (
            <g key={b.title}>
              <rect x={b.x} y="44" width="145" height="92" rx="10" fill="#111C33" stroke={b.stroke} strokeWidth="1.3" />
              <text x={b.x + 12} y="66" fill={b.stroke} fontSize="10" fontWeight="bold" fontFamily="monospace">{b.title}</text>
              <text x={b.x + 12} y="88" fill="#E2E8F0" fontSize="10" fontFamily="monospace">{b.line1}</text>
              <text x={b.x + 12} y="106" fill="#CBD5E1" fontSize="10" fontFamily="monospace">{b.line2}</text>
              {i < 3 && <text x={b.x + 151} y="92" fill="#D4AF37" fontSize="14" fontFamily="monospace">-&gt;</text>}
            </g>
          ))}
        </svg>
      )}
    </div>
  );
};

function sevenLossCompounded(riskPct: number): number {
  const r = Math.min(Math.max(riskPct, 0.05), 10) / 100;
  return 1 - Math.pow(1 - r, 7);
}
