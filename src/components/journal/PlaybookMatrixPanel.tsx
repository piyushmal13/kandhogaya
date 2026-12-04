import React from "react";
import { Award, BarChart2, Layers, TrendingUp } from "lucide-react";
import type { AdvancedJournalStats } from "../../utils/journalAnalytics";

interface PlaybookMatrixPanelProps {
  stats: AdvancedJournalStats;
}

export const PlaybookMatrixPanel: React.FC<PlaybookMatrixPanelProps> = ({ stats }) => {
  const maxCount = Math.max(1, ...stats.rDistribution.map((b) => b.count));

  return (
    <div className="space-y-6">
      {/* 1. Institutional Quantitative Metrics Strip */}
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
              Institutional Risk-Adjusted Edge Ratios
            </div>
            <h3 className="text-base font-bold text-[#F8FAFC] mt-0.5">
              System Quality (SQN), R-Multiple Expectancy &amp; Dispersion
            </h3>
          </div>
          <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-300">
            SQN {stats.sqn.toFixed(2)} · {stats.sqnRating}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 font-mono">
          {[
            { label: "Total R", val: `${stats.totalR >= 0 ? "+" : ""}${stats.totalR}R`, cls: stats.totalR >= 0 ? "text-emerald-400" : "text-rose-400" },
            { label: "Avg R / Trade", val: `${stats.avgR >= 0 ? "+" : ""}${stats.avgR}R`, cls: stats.avgR >= 0 ? "text-[#D4AF37]" : "text-rose-400" },
            { label: "Sharpe", val: stats.sharpeRatio.toFixed(2), cls: "text-white" },
            { label: "Sortino", val: stats.sortinoRatio.toFixed(2), cls: "text-[#38BDF8]" },
            { label: "Payoff Ratio", val: `${stats.payoffRatio.toFixed(2)}x`, cls: "text-emerald-300" },
            { label: "Recovery Factor", val: `${stats.recoveryFactor.toFixed(2)}x`, cls: "text-[#D4AF37]" },
            { label: "Max Win Streak", val: `${stats.maxWinStreak}W`, cls: "text-emerald-400" },
            { label: "Max Loss Streak", val: `${stats.maxLossStreak}L`, cls: "text-rose-400" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-white/10 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-slate-400">{item.label}</div>
              <div className={`mt-1 text-base font-black ${item.cls}`}>{item.val}</div>
            </div>
          ))}
        </div>

        {/* R-Multiple Histogram + Hold-Time Asymmetry */}
        <div className="grid gap-5 lg:grid-cols-12 pt-2">
          <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#06080D] p-4 space-y-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <BarChart2 className="h-3.5 w-3.5 text-[#38BDF8]" /> R-Multiple Distribution Histogram
              </span>
              <span className="text-[10px] text-slate-400">
                Avg Win: +${stats.avgWinUsd.toFixed(0)} · Avg Loss: -${stats.avgLossUsd.toFixed(0)}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-2 items-end h-32 pt-4">
              {stats.rDistribution.map((b) => {
                const barH = Math.max(6, Math.round((b.count / maxCount) * 84));
                return (
                  <div key={b.bucket} className="flex flex-col items-center gap-1.5 font-mono">
                    <span className="text-[10px] text-slate-300">{b.count}</span>
                    <div
                      className={`w-full max-w-[44px] rounded-t-md transition-all ${
                        b.isPositive ? "bg-emerald-500/75" : "bg-rose-500/75"
                      }`}
                      style={{ height: `${barH}px` }}
                    />
                    <span className="text-[9px] text-slate-400 text-center leading-tight">{b.bucket}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#06080D] p-4 flex flex-col justify-between space-y-3 font-mono">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[#D4AF37]" /> Hold-Time &amp; Outlier Audit
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Avg Winner Hold</span>
                <span className="text-emerald-400 font-bold">{stats.avgWinHoldMinutes} min</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Avg Loser Hold</span>
                <span className="text-rose-400 font-bold">{stats.avgLossHoldMinutes} min</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Best Single Execution</span>
                <span className="text-emerald-300 font-bold">+${stats.bestTradeUsd.toFixed(0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Worst Drawdown Ticket</span>
                <span className="text-rose-300 font-bold">${stats.worstTradeUsd.toFixed(0)}</span>
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0D121D] p-2.5 text-[10px] text-slate-300 leading-relaxed">
              Institutional standard: let winning holds exceed losing holds while trimming left-tail -1.5R+ outliers.
            </div>
          </div>
        </div>
      </div>

      {/* 2. Setup Playbook Attribution Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8] flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" /> Playbook &amp; Setup Attribution Matrix
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              Ranked by Net Realized Edge Across Strategy Tags
            </h3>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {stats.playbooks.length} tracked setup playbooks
          </span>
        </div>

        {stats.playbooks.length === 0 ? (
          <p className="font-mono text-xs text-slate-400 py-6 text-center">
            Tag your trades (e.g., London Sweep, NY ORB, FVG Pullback) to rank setup expectancy automatically.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-[#06080D] text-[10px] uppercase text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-3 px-4">Playbook Setup</th>
                  <th className="py-3 px-4">Grade</th>
                  <th className="py-3 px-4">Sample</th>
                  <th className="py-3 px-4">Win %</th>
                  <th className="py-3 px-4">Profit Factor</th>
                  <th className="py-3 px-4">Avg R / Total R</th>
                  <th className="py-3 px-4">Top Pair</th>
                  <th className="py-3 px-4 text-right">Net P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {stats.playbooks.map((pb) => (
                  <tr key={pb.tag} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-bold text-white">{pb.tag}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black ${
                          pb.grade === "A+"
                            ? "bg-emerald-500/15 border border-emerald-500/35 text-emerald-300"
                            : pb.grade === "B"
                            ? "bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#D4AF37]"
                            : "bg-rose-500/15 border border-rose-500/35 text-rose-300"
                        }`}
                      >
                        {pb.grade === "A+" && <Award className="h-3 w-3" />}
                        {pb.grade}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {pb.trades} ({pb.wins}W-{pb.losses}L)
                    </td>
                    <td className="py-3 px-4 text-slate-200">{pb.winRatePct}%</td>
                    <td className="py-3 px-4 text-[#D4AF37] font-bold">{pb.profitFactor.toFixed(2)}</td>
                    <td className="py-3 px-4 text-sky-300">
                      {pb.avgR >= 0 ? "+" : ""}
                      {pb.avgR}R ({pb.totalR >= 0 ? "+" : ""}
                      {pb.totalR}R)
                    </td>
                    <td className="py-3 px-4 text-slate-300">{pb.bestSymbol}</td>
                    <td className={`py-3 px-4 text-right font-black ${pb.netPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {pb.netPnl >= 0 ? `+$${pb.netPnl.toFixed(2)}` : `-$${Math.abs(pb.netPnl).toFixed(2)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
