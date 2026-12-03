import React, { useState } from "react";

interface LessonDiagramProps {
  lessonId: string;
  title: string;
}

export const LessonDiagram: React.FC<LessonDiagramProps> = ({ lessonId, title }) => {
  const [costAssetMode, setCostAssetMode] = useState<"fx" | "crypto">("fx");
  const [riskPerTrade, setRiskPerTrade] = useState<number>(0.4);
  const [activeSession, setActiveSession] = useState<"asia" | "london" | "ny" | "rollover">("ny");

  const trackPrefix = lessonId.slice(0, 2);

  // Dynamic calculation for t1-l4 Risk-of-Ruin & 7-Loss Drawdown Lab
  const sevenLossDdPct = Number((sevenLossCompounded(riskPerTrade) * 100).toFixed(2));
  const dailyPropLimit = 4.5;
  const maxSafeMargin = Number((dailyPropLimit - sevenLossDdPct).toFixed(2));

  return (
    <div className="fi-terminal-card my-5 rounded-2xl border border-[#D4AF37]/30 bg-[#0B1222] p-4 sm:p-5 text-[#F8FAFC] shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
            Quantitative Reference Schematic
          </div>
          <div className="text-xs font-semibold text-slate-200">{title}</div>
        </div>
        <span className="rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
          Exhibit {lessonId.toUpperCase()}
        </span>
      </div>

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
                  MARKED-UP "ZERO COMMISSION" ACCOUNT (1.8 pips spread)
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
          {/* Equilibrium shaded bands */}
          <rect x="30" y="45" width="620" height="65" fill="rgba(248,113,113,0.08)" />
          <rect x="30" y="110" width="620" height="75" fill="rgba(16,185,129,0.08)" />
          <line x1="30" y1="110" x2="650" y2="110" stroke="#D4AF37" strokeDasharray="5 4" strokeWidth="1.2" />
          <text x="530" y="64" fill="#FDA4AF" fontSize="10" fontFamily="monospace">PREMIUM ZONE (&gt;50%)</text>
          <text x="530" y="104" fill="#D4AF37" fontSize="10" fontFamily="monospace">50% EQUILIBRIUM</text>
          <text x="530" y="176" fill="#34D399" fontSize="10" fontFamily="monospace">DISCOUNT ZONE (&lt;50%)</text>

          {/* Price path: HL -> HH (BOS) -> sweep wick -> continuation */}
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            points="45,165 130,105 185,140 285,68 345,135 435,88 495,52 585,78"
          />
          {/* Liquidity sweep wick */}
          <line x1="285" y1="68" x2="365" y2="68" stroke="#94A3B8" strokeDasharray="3 3" />
          <line x1="435" y1="88" x2="435" y2="56" stroke="#F87171" strokeWidth="2" />
          <circle cx="435" cy="56" r="4" fill="#F87171" />
          <text x="380" y="50" fill="#FDA4AF" fontSize="10" fontFamily="monospace">Wick Sweep (No Body Close)</text>

          {/* BOS confirmed */}
          <circle cx="495" cy="52" r="4" fill="#10B981" />
          <text x="488" y="42" fill="#34D399" fontSize="10" fontFamily="monospace">Body Close BOS</text>

          {/* Optimal HL entry in discount */}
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
            {/* Bars by hour */}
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
                  <rect
                    x={bar.x}
                    y={152 - bar.h}
                    width="22"
                    height={bar.h}
                    rx="3"
                    fill={fill}
                    opacity={selected ? 1 : 0.72}
                  />
                  <text x={bar.x + 2} y="168" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    {bar.lbl}
                  </text>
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
          {/* US10Y Real Yield moving down then up */}
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            points="50,60 150,75 260,115 360,130 460,92 560,65 630,55"
          />
          {/* XAUUSD moving inversely */}
          <polyline
            fill="none"
            stroke="#D4AF37"
            strokeWidth="2.5"
            points="50,132 150,115 260,70 360,55 460,96 560,124 630,135"
          />
          <circle cx="360" cy="130" r="4" fill="#38BDF8" />
          <circle cx="360" cy="55" r="4" fill="#D4AF37" />
          <text x="55" y="46" fill="#38BDF8" fontSize="10" fontFamily="monospace">
            US10Y Real Yield (TIPS)
          </text>
          <text x="55" y="145" fill="#D4AF37" fontSize="10" fontFamily="monospace">
            Spot Gold XAU/USD (Inverse Response)
          </text>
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
              <text x={box.x + 12} y="70" fill={box.stroke} fontSize="10" fontWeight="bold" fontFamily="monospace">
                {box.step}
              </text>
              {box.body.split("\n").map((line, li) => (
                <text key={li} x={box.x + 12} y={92 + li * 16} fill="#E2E8F0" fontSize="10" fontFamily="monospace">
                  {line}
                </text>
              ))}
              {idx < 3 && (
                <text x={box.x + 150} y="96" fill="#D4AF37" fontSize="14" fontFamily="monospace">
                  -&gt;
                </text>
              )}
            </g>
          ))}
          <text x="20" y="168" fill="#CBD5E1" fontSize="10" fontFamily="monospace">
            Applies identically to MT5 FX/Gold tickets and Spot/Perp Crypto positions synced to IFX Tradebook.
          </text>
        </svg>
      )}

      {trackPrefix !== "t1" && (
        <svg
          viewBox="0 0 680 165"
          className="w-full h-auto rounded-xl bg-[#070C17] border border-white/10 p-2"
          role="img"
          aria-label={`Quantitative Architecture Schematic for ${title}`}
        >
          <text x="20" y="24" fill="#94A3B8" fontSize="11" fontFamily="monospace">
            {trackPrefix === "t2" && "MACRO POLICY TRANSMISSION: SOVEREIGN 2Y SPREAD & REAL YIELD REGIME"}
            {trackPrefix === "t3" && "ORDER FLOW MICROSTRUCTURE: SWEEP ABSORPTION -> FVG REPRICING -> ECN FILL"}
            {trackPrefix === "t4" && "MONTE CARLO PATH DISPERSION: 0.25x KELLY VS. FULL KELLY VARIANCE"}
            {trackPrefix === "t5" && "ZERO-PASSWORD IPC PIPELINE: MT5 WEBHOOK TOKEN -> CALENDAR KILL-SWITCH"}
          </text>
          <rect x="20" y="45" width="195" height="82" rx="8" fill="#111C33" stroke="#38BDF8" strokeWidth="1.2" />
          <text x="34" y="68" fill="#38BDF8" fontSize="10" fontWeight="bold" fontFamily="monospace">SIGNAL INPUT</text>
          <text x="34" y="90" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
            {trackPrefix === "t2" && "TIPS + OIS + COT Net Pos."}
            {trackPrefix === "t3" && "Equal Highs/Lows + Spread"}
            {trackPrefix === "t4" && "Win% + R-Dist + 1000 Runs"}
            {trackPrefix === "t5" && "MagicNumber + MaxSpread"}
          </text>

          <text x="223" y="90" fill="#D4AF37" fontSize="14" fontFamily="monospace">-&gt;</text>

          <rect x="242" y="45" width="195" height="82" rx="8" fill="#111C33" stroke="#D4AF37" strokeWidth="1.2" />
          <text x="256" y="68" fill="#D4AF37" fontSize="10" fontWeight="bold" fontFamily="monospace">RISK GOVERNANCE</text>
          <text x="256" y="90" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
            {trackPrefix === "t2" && "Macro Catalyst Avoidance"}
            {trackPrefix === "t3" && "Slippage & Latency Cap"}
            {trackPrefix === "t4" && "-2.0% Daily Equity Breaker"}
            {trackPrefix === "t5" && "T-15m Calendar Kill-Switch"}
          </text>

          <text x="445" y="90" fill="#D4AF37" fontSize="14" fontFamily="monospace">-&gt;</text>

          <rect x="465" y="45" width="195" height="82" rx="8" fill="#111C33" stroke="#10B981" strokeWidth="1.2" />
          <text x="479" y="68" fill="#10B981" fontSize="10" fontWeight="bold" fontFamily="monospace">AUDITED OUTPUT</text>
          <text x="479" y="90" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
            {trackPrefix === "t2" && "Aligned Multi-Week Bias"}
            {trackPrefix === "t3" && "Verified ECN Execution"}
            {trackPrefix === "t4" && "<4.5% Max Prop Drawdown"}
            {trackPrefix === "t5" && "Signed SHA-256 Telemetry"}
          </text>
        </svg>
      )}
    </div>
  );
};

function sevenLossCompounded(riskPct: number): number {
  const r = Math.min(Math.max(riskPct, 0.05), 10) / 100;
  return 1 - Math.pow(1 - r, 7);
}
