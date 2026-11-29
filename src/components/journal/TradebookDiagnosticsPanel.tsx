import React, { useState } from "react";
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Lock,
  TrendingDown,
  ClipboardCheck,
  Sliders,
} from "lucide-react";
import type { TradeExecution } from "../../lib/forexMath";
import {
  getTradeKey,
  type DeskRulesConfig,
  type TradeInterrogation,
  type TradebookDiagnosticsResult,
} from "../../utils/tradebookDiagnostics";

interface Props {
  diagnostics: TradebookDiagnosticsResult;
  trades: TradeExecution[];
  rules: DeskRulesConfig;
  interrogations: Record<string, TradeInterrogation>;
  onUpdateRules: (next: DeskRulesConfig) => void;
  onSelectTradeToInterrogate: (trade: TradeExecution, key: string) => void;
}

export const TradebookDiagnosticsPanel: React.FC<Props> = ({
  diagnostics,
  trades,
  rules,
  interrogations,
  onUpdateRules,
  onSelectTradeToInterrogate,
}) => {
  const [fixtureTab, setFixtureTab] = useState<"weekday" | "session" | "symbol">("weekday");
  const [showRulesEditor, setShowRulesEditor] = useState(false);

  const activeFixtures =
    fixtureTab === "weekday"
      ? diagnostics.fixtures.byWeekday
      : fixtureTab === "session"
      ? diagnostics.fixtures.bySession
      : diagnostics.fixtures.bySymbol;

  const unreviewedTrades = trades
    .map((t, i) => ({ trade: t, key: getTradeKey(t, i) }))
    .filter(({ key }) => !interrogations[key])
    .slice(-5)
    .reverse();

  return (
    <div className="space-y-6">
      {/* 1. PRE-WARNINGS & ANTI-OVERTRADING CIRCUIT BREAKER BAR */}
      <div className="rounded-xl border border-white/10 bg-[#0D121D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2.5">
            {diagnostics.circuitBreaker.isLockedOut ? (
              <Lock className="h-4 w-4 text-rose-400" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            )}
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
              Bad-Day Pre-Warnings &amp; Anti-Overtrading Guard
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span className="text-slate-400">
              Today: <strong className="text-white">{diagnostics.circuitBreaker.tradesTodayCount}/{rules.maxTradesPerDay}</strong> trades
            </span>
            <span className="text-slate-400">
              Day P&amp;L:{" "}
              <strong className={diagnostics.circuitBreaker.todayPnlUsd >= 0 ? "text-emerald-400" : "text-rose-400"}>
                ${diagnostics.circuitBreaker.todayPnlUsd.toFixed(0)}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setShowRulesEditor((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-[10px] text-[#D4AF37] hover:border-[#D4AF37]"
            >
              <Sliders className="h-3 w-3" /> Guard Rails
            </button>
          </div>
        </div>

        {/* Remaining Daily Drawdown Buffer Safety Bar */}
        {(() => {
          const maxLossUsd = (rules.startingBalance * rules.maxDailyLossPct) / 100;
          const usedLossUsd = Math.max(0, -diagnostics.circuitBreaker.todayPnlUsd);
          const remainingUsd = Math.max(0, maxLossUsd - usedLossUsd);
          const usedPctOfLimit = maxLossUsd > 0 ? Math.min(100, (usedLossUsd / maxLossUsd) * 100) : 0;
          return (
            <div className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <span className="text-slate-400">
                  Daily Drawdown Safety Buffer ({rules.maxDailyLossPct}% of ${rules.startingBalance.toLocaleString()}):
                </span>
                <span className={remainingUsd <= maxLossUsd * 0.25 ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
                  ${remainingUsd.toFixed(0)} remaining ({(100 - usedPctOfLimit).toFixed(0)}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    usedPctOfLimit >= 80 ? "bg-rose-500" : usedPctOfLimit >= 50 ? "bg-amber-400" : "bg-emerald-400"
                  }`}
                  style={{ width: `${Math.max(4, usedPctOfLimit)}%` }}
                />
              </div>
            </div>
          );
        })()}

        {/* Configurable Hard Rules Drawer + 1-Click Prop Firm Presets */}
        {showRulesEditor && (
          <div className="space-y-3 rounded-lg border border-[#D4AF37]/25 bg-[#06080D] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                1-Click Prop Challenge Presets:
              </span>
              <div className="flex flex-wrap gap-2 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => onUpdateRules({ ...rules, maxDailyLossPct: 4.5, maxTradesPerDay: 4, maxConsecutiveLosses: 2 })}
                  className="rounded border border-white/15 bg-[#0D121D] px-2.5 py-1 text-slate-200 hover:border-[#D4AF37]"
                >
                  FTMO / Funded 5% Guard
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRules({ ...rules, maxDailyLossPct: 2.5, maxTradesPerDay: 3, maxConsecutiveLosses: 2 })}
                  className="rounded border border-white/15 bg-[#0D121D] px-2.5 py-1 text-slate-200 hover:border-[#D4AF37]"
                >
                  The5ers / Conservative 2.5%
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRules({ ...rules, maxDailyLossPct: 3.5, maxTradesPerDay: 3, maxConsecutiveLosses: 2 })}
                  className="rounded border border-white/15 bg-[#0D121D] px-2.5 py-1 text-slate-200 hover:border-[#D4AF37]"
                >
                  FundingPips / Tight 3.5%
                </button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="text-slate-400">
                Max Trades / Day
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={rules.maxTradesPerDay}
                  onChange={(e) => onUpdateRules({ ...rules, maxTradesPerDay: Math.max(1, Number(e.target.value) || 3) })}
                  className="mt-1 w-full rounded border border-white/10 bg-[#0D121D] px-2.5 py-1.5 font-mono text-white"
                />
              </label>
              <label className="text-slate-400">
                Max Consec. Losses
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={rules.maxConsecutiveLosses}
                  onChange={(e) => onUpdateRules({ ...rules, maxConsecutiveLosses: Math.max(1, Number(e.target.value) || 2) })}
                  className="mt-1 w-full rounded border border-white/10 bg-[#0D121D] px-2.5 py-1.5 font-mono text-white"
                />
              </label>
              <label className="text-slate-400">
                Daily Max Loss (%)
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={20}
                  value={rules.maxDailyLossPct}
                  onChange={(e) => onUpdateRules({ ...rules, maxDailyLossPct: Math.max(0.5, Number(e.target.value) || 2.5) })}
                  className="mt-1 w-full rounded border border-white/10 bg-[#0D121D] px-2.5 py-1.5 font-mono text-white"
                />
              </label>
              <label className="text-slate-400">
                Cooldown After Loss (min)
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={rules.lossCooldownMinutes}
                  onChange={(e) => onUpdateRules({ ...rules, lossCooldownMinutes: Math.max(5, Number(e.target.value) || 45) })}
                  className="mt-1 w-full rounded border border-white/10 bg-[#0D121D] px-2.5 py-1.5 font-mono text-white"
                />
              </label>
            </div>
          </div>
        )}

        {/* Active Pre-Warnings List */}
        <div className="grid gap-3 md:grid-cols-2">
          {diagnostics.preWarnings.map((alert) => {
            const style =
              alert.severity === "LOCKOUT"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                : alert.severity === "PRE_WARNING"
                ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                : alert.severity === "CAUTION"
                ? "border-[#38BDF8]/30 bg-[#38BDF8]/10 text-sky-200"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200";
            return (
              <div key={alert.id} className={`rounded-lg border p-3.5 text-xs ${style}`}>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider">
                  {alert.severity === "CLEAR" ? (
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  ) : alert.severity === "LOCKOUT" ? (
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {alert.title}
                </div>
                <p className="mt-1.5 opacity-90">{alert.detail}</p>
                <div className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-wider opacity-95">
                  Directive: {alert.actionDirective}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. MISTAKE COST LEDGER & MANDATORY INTERROGATION QUEUE */}
      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Mistake Cost Attribution */}
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-rose-400" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                Where &amp; How Mistakes Cost Capital
              </span>
            </div>
            <div className="font-mono text-xs">
              <span className="text-slate-400">Clean Disciplined Edge: </span>
              <span className="font-bold text-emerald-400 tabular-nums">
                ${diagnostics.counterfactualCleanPnl.toFixed(0)}
              </span>
              <span className="ml-2 text-rose-400 text-[10px]">
                (-${diagnostics.totalLeakUsd.toFixed(0)} leaked)
              </span>
            </div>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {diagnostics.mistakes.map((m) => (
              <div key={m.category} className="flex items-center justify-between gap-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-white">{m.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{m.explanation}</div>
                </div>
                <div className="shrink-0 text-right font-mono tabular-nums">
                  <div className={m.netImpactUsd > 0 ? "font-bold text-rose-400" : "text-emerald-400"}>
                    {m.netImpactUsd > 0 ? `-$${m.netImpactUsd.toFixed(0)}` : "$0 leak"}
                  </div>
                  <div className="text-[10px] text-slate-500">{m.count} flagged</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ask Every Trade Interrogation Queue */}
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#D4AF37]" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                Ask Every Trade Queue
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#D4AF37]">
              {diagnostics.interrogationSummary.interrogatedCount}/{diagnostics.interrogationSummary.totalTrades} Audited (
              {diagnostics.interrogationSummary.avgDisciplineScore} Avg)
            </span>
          </div>

          {unreviewedTrades.length === 0 ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-300">
              All logged executions have completed post-trade behavioral interrogation.
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-slate-400">
                Audit your recent unreviewed tickets to separate skill from luck:
              </p>
              {unreviewedTrades.map(({ trade, key }) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#06080D] px-3 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-white">{trade.symbol}</span>{" "}
                    <span className="text-slate-400">{trade.direction} | {trade.lots}L</span>
                    <span
                      className={`ml-2 font-mono font-semibold ${
                        trade.pnl >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {trade.pnl >= 0 ? "+" : ""}${trade.pnl.toFixed(0)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTradeToInterrogate(trade, key)}
                    className="rounded bg-[#D4AF37] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#06080D] hover:bg-[#E8CC91]"
                  >
                    Audit Trade
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. FIXTURES CALCULATOR MATRIX (WEEKDAY / SESSION / SYMBOL) */}
      <div className="rounded-xl border border-white/10 bg-[#0D121D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div>
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-white">
              Quantitative Fixture Matrix
            </div>
            <p className="text-[11px] text-slate-400">
              Pinpoints exact weekday, trading session, and symbol fixtures generating positive edge vs. chronic drawdowns.
            </p>
          </div>
          <div className="flex gap-1.5 font-mono text-[10px]">
            {(["weekday", "session", "symbol"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFixtureTab(t)}
                className={`rounded border px-3 py-1.5 uppercase ${
                  fixtureTab === t
                    ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                    : "border-white/10 bg-[#06080D] text-slate-400"
                }`}
              >
                By {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left font-mono text-xs tabular-nums">
            <thead className="border-b border-white/10 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Fixture Window</th>
                <th className="px-3 py-2">Trades</th>
                <th className="px-3 py-2">Win Rate</th>
                <th className="px-3 py-2">Profit Factor</th>
                <th className="px-3 py-2">Expectancy</th>
                <th className="px-3 py-2">Net P&amp;L</th>
                <th className="py-2 pl-3 text-right">Diagnosis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {activeFixtures.map((f) => (
                <tr key={f.key} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-4 font-sans font-medium text-white">{f.label}</td>
                  <td className="px-3 py-2.5 text-slate-300">{f.trades}</td>
                  <td className="px-3 py-2.5 text-white">{f.winRatePct.toFixed(1)}%</td>
                  <td className="px-3 py-2.5 text-slate-300">{f.profitFactor.toFixed(2)}</td>
                  <td className={`px-3 py-2.5 ${f.expectancy >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    ${f.expectancy.toFixed(1)}
                  </td>
                  <td className={`px-3 py-2.5 font-bold ${f.netPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {f.netPnl >= 0 ? "+" : ""}${f.netPnl.toFixed(0)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        f.status === "EDGE"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : f.status === "LEAK"
                          ? "bg-rose-500/15 text-rose-400"
                          : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {f.status}
                    </span>
                  </td>
                </tr>
              ))}
              {activeFixtures.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    Log or import trades to populate fixture analytics.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
