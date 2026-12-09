import React from "react";
import type { PerformanceMetrics } from "../../lib/forexMath";
import type { AdvancedJournalStats } from "../../utils/journalAnalytics";
import { MetricExplainerTooltip } from "./MetricExplainerTooltip";

interface KpiHealthStripProps {
  metrics: PerformanceMetrics;
  advanced: AdvancedJournalStats;
  slCompliancePct: number;
  quantMode: boolean;
  onEditCapital: () => void;
}

export const KpiHealthStrip: React.FC<KpiHealthStripProps> = ({
  metrics,
  advanced,
  slCompliancePct,
  quantMode,
  onEditCapital,
}) => {
  const hasTrades = metrics.totalTrades > 0;
  const returnPct =
    metrics.startingBalance > 0
      ? (metrics.netRealizedPnL / metrics.startingBalance) * 100
      : 0;
  const winBarPct =
    advanced.avgWinUsd + advanced.avgLossUsd > 0
      ? Math.round((advanced.avgWinUsd / (advanced.avgWinUsd + advanced.avgLossUsd)) * 100)
      : 50;

  return (
    <section
      aria-label="Tradebook Key Performance Metrics"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5"
    >
      {/* 1. Net Realized P&L */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Net Realized P&amp;L
          </span>
          <MetricExplainerTooltip
            title="Net Realized P&L"
            plainEnglish="Total closed profit or loss after commissions and overnight swaps."
            benchmark="Positive growth above starting balance"
            formula="Net P&L = Σ(Trade PnL + Commission + Swap)"
          />
        </div>
        <div
          className={`mt-1.5 font-mono text-2xl font-black tabular-nums ${
            !hasTrades
              ? "text-[#F8FAFC]"
              : metrics.netRealizedPnL >= 0
              ? "text-[#10B981]"
              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
          }`}
        >
          {!hasTrades
            ? "$0.00"
            : metrics.netRealizedPnL >= 0
            ? `+$${metrics.netRealizedPnL.toFixed(0)}`
            : `-$${Math.abs(metrics.netRealizedPnL).toFixed(0)}`}
        </div>
        <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[#9CA3AF] tabular-nums">
          <span>
            {hasTrades ? `${returnPct >= 0 ? "+" : ""}${returnPct.toFixed(1)}%` : "0.0%"} on $
            {metrics.startingBalance.toLocaleString()}
          </span>
          <button
            type="button"
            onClick={onEditCapital}
            className="cursor-pointer font-bold text-[#D4AF37] hover:underline"
          >
            Edit
          </button>
        </div>
      </div>

      {/* 2. Profit Factor */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Profit Factor
          </span>
          <MetricExplainerTooltip
            title="Profit Factor"
            plainEnglish="How many dollars you win for every $1 lost. Above 1.50 signals a durable edge."
            benchmark=">= 1.50 Healthy · >= 2.00 Institutional"
            formula="PF = Gross Winning $ / |Gross Losing $|"
          />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-black text-[#F8FAFC] tabular-nums">
            {!hasTrades
              ? "--"
              : metrics.profitFactor === Infinity
              ? "∞"
              : metrics.profitFactor.toFixed(2)}
          </span>
          {hasTrades && (
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                metrics.profitFactor >= 1.5
                  ? "bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                  : "bg-amber-500/15 text-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800"
              }`}
            >
              {metrics.profitFactor >= 2 ? "Strong" : metrics.profitFactor >= 1.5 ? "Healthy" : "Thin"}
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-[#9CA3AF]">
          {quantMode
            ? `Gross Win $${metrics.totalGrossProfit.toFixed(0)} / Loss $${metrics.totalGrossLoss.toFixed(0)}`
            : hasTrades
            ? `$${metrics.profitFactor === Infinity ? "∞" : metrics.profitFactor.toFixed(2)} won per $1 lost`
            : "Log trades to measure edge"}
        </p>
      </div>

      {/* 3. Expectancy ($ & Avg R) */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Trade Expectancy
          </span>
          <MetricExplainerTooltip
            title="Trade Expectancy"
            plainEnglish="The average dollar amount and R-Multiple you can expect to make (or lose) per trade."
            benchmark="> $0 / > +0.25R per trade"
            formula="E = (Win% × AvgWin) - (Loss% × AvgLoss)"
          />
        </div>
        <div
          className={`mt-1.5 font-mono text-2xl font-black tabular-nums ${
            !hasTrades
              ? "text-[#F8FAFC]"
              : metrics.expectancy >= 0
              ? "text-[#D4AF37]"
              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
          }`}
        >
          {!hasTrades
            ? "--"
            : metrics.expectancy >= 0
            ? `+$${metrics.expectancy.toFixed(0)}`
            : `-$${Math.abs(metrics.expectancy).toFixed(0)}`}
          {hasTrades && (
            <span className="ml-1.5 text-xs font-bold text-[#38BDF8]">
              ({advanced.avgR >= 0 ? "+" : ""}
              {advanced.avgR}R)
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-[#9CA3AF]">
          {quantMode
            ? `SQN ${advanced.sqn.toFixed(2)} · Total ${advanced.totalR >= 0 ? "+" : ""}${advanced.totalR}R`
            : hasTrades
            ? "Expected average return per trade"
            : "Awaiting closed trades"}
        </p>
      </div>

      {/* 4. Win Rate & Avg W/L Bar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Win Rate &amp; Payoff
          </span>
          <MetricExplainerTooltip
            title="Win Rate & Payoff"
            plainEnglish="Percentage of winning trades paired with your Average Win vs Average Loss size."
            benchmark=">= 45% with >= 1.8x Payoff Ratio"
            formula="Payoff = Avg Win ($) / Avg Loss ($)"
          />
        </div>
        <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
          <span className="text-2xl font-black text-[#F8FAFC]">
            {hasTrades ? `${metrics.winRate.toFixed(1)}%` : "--"}
          </span>
          <span className="text-[11px] text-[#9CA3AF]">
            {metrics.winningTrades}W / {metrics.losingTrades}L
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-rose-500/35">
          <div
            className="h-full rounded-full bg-[#10B981] transition-all"
            style={{ width: `${hasTrades ? winBarPct : 50}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums">
          <span className="text-[#10B981]">Avg +${advanced.avgWinUsd.toFixed(0)}</span>
          <span className="text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
            Avg -${advanced.avgLossUsd.toFixed(0)}
          </span>
        </div>
      </div>

      {/* 5. Max Drawdown & SL Discipline */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Max Drawdown &amp; SL
          </span>
          <MetricExplainerTooltip
            title="Max Drawdown & SL Discipline"
            plainEnglish="Largest peak-to-valley drop in account equity and % of trades protected by a hard Stop Loss."
            benchmark="Max DD < 4.5% (Prop Safe) · 100% SL"
            formula="Max DD% = max((Peak - Equity) / Peak)"
          />
        </div>
        <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
          <span
            className={`text-2xl font-black ${
              !hasTrades
                ? "text-[#F8FAFC]"
                : metrics.maxDrawdownPercent <= 4.5
                ? "text-[#10B981]"
                : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
            }`}
          >
            {hasTrades ? `${metrics.maxDrawdownPercent.toFixed(2)}%` : "--"}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
              !hasTrades
                ? "bg-white/10 text-[#9CA3AF]"
                : slCompliancePct >= 95
                ? "bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                : "bg-rose-500/15 text-rose-400 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700"
            }`}
          >
            {hasTrades ? `${slCompliancePct.toFixed(0)}% SL` : "-- SL"}
          </span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-[#9CA3AF] tabular-nums">
          {hasTrades ? `-$${metrics.maxDrawdownDollar.toFixed(0)} Peak-to-Valley` : "No drawdown recorded"}
        </p>
      </div>
    </section>
  );
};
