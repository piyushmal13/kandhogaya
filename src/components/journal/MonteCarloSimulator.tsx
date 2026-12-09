import React, { useMemo, useState } from "react";
import { RefreshCw, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import type { TradeExecution } from "../../lib/forexMath";
import { runMonteCarloSimulation } from "../../utils/journalAnalytics";

interface MonteCarloSimulatorProps {
  startingBalance: number;
  trades: TradeExecution[];
  propTargetPct?: number;
  propMaxDdPct?: number;
}

export const MonteCarloSimulator: React.FC<MonteCarloSimulatorProps> = ({
  startingBalance,
  trades,
  propTargetPct = 10,
  propMaxDdPct = 10,
}) => {
  const [horizonTrades, setHorizonTrades] = useState<number>(40);
  const [seed, setSeed] = useState<number>(2026);

  const sim = useMemo(
    () =>
      runMonteCarloSimulation(startingBalance, trades, {
        iterations: 300,
        horizonTrades,
        propTargetPct,
        propMaxDdPct,
        seed,
      }),
    [startingBalance, trades, horizonTrades, propTargetPct, propMaxDdPct, seed]
  );

  const chartSvg = useMemo(() => {
    const w = 640;
    const h = 210;
    const allVals = sim.paths.flatMap((p) => [p.p5, p.p95]);
    const min = Math.min(sim.startingBalance * 0.85, ...allVals);
    const max = Math.max(sim.startingBalance * 1.15, ...allVals);
    const span = Math.max(100, max - min);

    const toCoord = (step: number, val: number) => {
      const x = 14 + (step / Math.max(1, sim.horizonTrades)) * (w - 28);
      const y = h - 18 - ((val - min) / span) * (h - 36);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    };

    const p95Line = sim.paths.map((p) => toCoord(p.step, p.p95)).join(" ");
    const p50Line = sim.paths.map((p) => toCoord(p.step, p.p50)).join(" ");
    const p5Line = sim.paths.map((p) => toCoord(p.step, p.p5)).join(" ");
    const p95Rev = [...sim.paths].reverse().map((p) => toCoord(p.step, p.p5)).join(" ");
    const fanArea = `${p95Line} ${p95Rev}`;

    const targetY = h - 18 - ((sim.startingBalance * 1.1 - min) / span) * (h - 36);
    const ddY = h - 18 - ((sim.startingBalance * 0.9 - min) / span) * (h - 36);

    return { w, h, p95Line, p50Line, p5Line, fanArea, targetY, ddY };
  }, [sim]);

  return (
    <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#0D121D] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8]">
            <Sparkles className="h-3.5 w-3.5" /> Monte Carlo Prop Evaluation Stress Test (300 Paths)
          </div>
          <h3 className="text-base font-bold text-[#F8FAFC] mt-0.5">
            Forward Probability Cone (+10% Prop Pass vs. -10% Max Drawdown)
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {[25, 40, 80].map((hz) => (
            <button
              key={hz}
              type="button"
              onClick={() => setHorizonTrades(hz)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                horizonTrades === hz
                  ? "bg-[#38BDF8] text-[#06080D]"
                  : "border border-white/15 bg-[#06080D] text-slate-300"
              }`}
            >
              {hz} Trades
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSeed((s) => s + 17)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" /> Resample 300x
          </button>
        </div>
      </div>

      {trades.length === 0 ? (
        <p className="py-8 text-center font-mono text-xs text-slate-400">
          Log at least 1 closed trade to simulate forward Monte Carlo dispersion cones.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="rounded-xl border border-emerald-500/30 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-slate-400">+10% Target Probability</div>
              <div className="mt-1 text-xl font-black text-emerald-400 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4" />
                {sim.probPassPropPct}%
              </div>
            </div>
            <div className="rounded-xl border border-rose-500/30 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-slate-400">-10% DD Breach Risk</div>
              <div className={`mt-1 text-xl font-black ${sim.probBreachDdPct > 15 ? "text-rose-400" : "text-slate-200"}`}>
                {sim.probBreachDdPct}%
              </div>
            </div>
            <div className="rounded-xl border border-[#D4AF37]/30 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-slate-400">Median Final Equity</div>
              <div className="mt-1 text-xl font-black text-[#D4AF37] flex items-center gap-1">
                <TrendingUp className="h-4 w-4" />${sim.medianFinalEquity.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-slate-400">Expected Avg Max DD</div>
              <div className="mt-1 text-xl font-black text-[#38BDF8]">{sim.expectedMaxDdPct}%</div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#06080D] p-3">
            <svg viewBox={`0 0 ${chartSvg.w} ${chartSvg.h}`} className="w-full h-auto" role="img" aria-label="Monte Carlo Percentile Equity Cone">
              <line x1="14" y1={chartSvg.targetY} x2={chartSvg.w - 14} y2={chartSvg.targetY} stroke="#10B981" strokeDasharray="4 4" strokeOpacity="0.45" />
              <line x1="14" y1={chartSvg.ddY} x2={chartSvg.w - 14} y2={chartSvg.ddY} stroke="#EF4444" strokeDasharray="4 4" strokeOpacity="0.45" />
              <polygon points={chartSvg.fanArea} fill="rgba(56, 189, 248, 0.12)" />
              <polyline fill="none" stroke="#10B981" strokeWidth="1.5" strokeDasharray="3 3" points={chartSvg.p95Line} />
              <polyline fill="none" stroke="#D4AF37" strokeWidth="2.6" points={chartSvg.p50Line} />
              <polyline fill="none" stroke="#F87171" strokeWidth="1.5" strokeDasharray="3 3" points={chartSvg.p5Line} />
              <text x="20" y={Math.max(14, chartSvg.targetY - 4)} fill="#10B981" fontSize="9" fontFamily="monospace">
                +10% Prop Profit Target (${(sim.startingBalance * 1.1).toLocaleString()})
              </text>
              <text x="20" y={Math.min(chartSvg.h - 6, chartSvg.ddY + 12)} fill="#F87171" fontSize="9" fontFamily="monospace">
                -10% Max Drawdown Floor (${(sim.startingBalance * 0.9).toLocaleString()})
              </text>
            </svg>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
              <span>5th Pct Floor: ${sim.p5FinalEquity.toLocaleString()}</span>
              <span className="text-[#D4AF37] font-bold">50th Pct Median: ${sim.medianFinalEquity.toLocaleString()}</span>
              <span className="text-emerald-300">95th Pct Upside: ${sim.p95FinalEquity.toLocaleString()}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
