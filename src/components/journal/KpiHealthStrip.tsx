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

function formatKpiUsd(value: number, signed = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = Math.abs(safe).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = signed ? (safe >= 0 ? "+" : "-") : safe < 0 ? "-" : "";
  return `${sign}$${formatted}`;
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
  const capitalDisplay = Number.isInteger(metrics.startingBalance)
    ? metrics.startingBalance.toLocaleString("en-US")
    : metrics.startingBalance.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

  return (
    <section
      aria-label="Tradebook Key Performance Metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      {/* 1. Net Realized P&L */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Net realized P&amp;L
          </span>
          <MetricExplainerTooltip
            title="Net Realized P&L"
            plainEnglish="Total closed profit or loss after commissions and overnight swaps."
            benchmark="Positive growth above starting balance"
            formula="Net P&L = Σ(Trade PnL + Commission + Swap)"
          />
        </div>
        <div
          className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
            !hasTrades
              ? "text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900"
              : metrics.netRealizedPnL >= 0
              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
          }`}
        >
          {!hasTrades ? "$0.00" : formatKpiUsd(metrics.netRealizedPnL, true)}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
          <span>
            {hasTrades ? `${returnPct >= 0 ? "+" : ""}${returnPct.toFixed(1)}%` : "0.0%"} on ${capitalDisplay}
          </span>
          <button
            type="button"
            onClick={onEditCapital}
            className="cursor-pointer rounded-md px-2 py-1 font-semibold text-[#D4AF37] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
          >
            Edit
          </button>
        </div>
      </div>

      {/* 2. Profit Factor */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Profit factor
          </span>
          <MetricExplainerTooltip
            title="Profit Factor"
            plainEnglish="How many dollars you win for every $1 lost. Above 1.50 signals a durable edge."
            benchmark=">= 1.50 Healthy · >= 2.00 Institutional"
            formula="PF = Gross Winning $ / |Gross Losing $|"
          />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
            {!hasTrades
              ? "--"
              : metrics.profitFactor === Infinity
              ? "∞"
              : metrics.profitFactor.toFixed(2)}
          </span>
          {hasTrades && (
            <span
              className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium ${
                metrics.profitFactor >= 1.5
                  ? "bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                  : "bg-amber-500/15 text-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800"
              }`}
            >
              {metrics.profitFactor >= 2 ? "Strong" : metrics.profitFactor >= 1.5 ? "Healthy" : "Thin"}
            </span>
          )}
        </div>
        <p className="mt-2 text-xs leading-snug text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
          {quantMode
            ? `Win ${formatKpiUsd(metrics.totalGrossProfit)} / Loss ${formatKpiUsd(metrics.totalGrossLoss)}`
            : hasTrades
            ? `$${metrics.profitFactor === Infinity ? "∞" : metrics.profitFactor.toFixed(2)} won per $1 lost`
            : "Log trades to measure edge"}
        </p>
      </div>

      {/* 3. Expectancy ($ & Avg R) */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Trade expectancy
          </span>
          <MetricExplainerTooltip
            title="Trade Expectancy"
            plainEnglish="The average dollar amount and R-Multiple you can expect to make (or lose) per trade."
            benchmark="> $0 / > +0.25R per trade"
            formula="E = (Win% × AvgWin) - (Loss% × AvgLoss)"
          />
        </div>
        <div
          className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
            !hasTrades
              ? "text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900"
              : metrics.expectancy >= 0
              ? "text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
          }`}
        >
          {!hasTrades ? "--" : formatKpiUsd(metrics.expectancy, true)}
          {hasTrades && (
            <span className="ml-2 text-xs font-semibold text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
              ({advanced.avgR >= 0 ? "+" : ""}
              {advanced.avgR}R)
            </span>
          )}
        </div>
        <p className="mt-2 text-xs leading-snug text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
          {quantMode
            ? `SQN ${advanced.sqn.toFixed(2)} · Total ${advanced.totalR >= 0 ? "+" : ""}${advanced.totalR}R`
            : hasTrades
            ? "Expected average return per trade"
            : "Awaiting closed trades"}
        </p>
      </div>

      {/* 4. Win Rate & Avg W/L Bar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Win rate &amp; payoff
          </span>
          <MetricExplainerTooltip
            title="Win Rate & Payoff"
            plainEnglish="Percentage of winning trades paired with your Average Win vs Average Loss size."
            benchmark=">= 45% with >= 1.8x Payoff Ratio"
            formula="Payoff = Avg Win ($) / Avg Loss ($)"
          />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
          <span className="text-2xl font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            {hasTrades ? `${metrics.winRate.toFixed(1)}%` : "--"}
          </span>
          <span className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            {metrics.winningTrades}W / {metrics.losingTrades}L
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-rose-500/35 [[data-theme=pearl]_&]:bg-rose-200">
          <div
            className="h-full rounded-full bg-[#10B981] transition-[width] duration-300"
            style={{ width: `${hasTrades ? winBarPct : 50}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between gap-2 font-mono text-[11px] tabular-nums">
          <span className="text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
            Avg {formatKpiUsd(advanced.avgWinUsd, true)}
          </span>
          <span className="text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
            Avg {formatKpiUsd(-Math.abs(advanced.avgLossUsd), true)}
          </span>
        </div>
      </div>

      {/* 5. Max Drawdown & SL Discipline */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Max drawdown &amp; SL
          </span>
          <MetricExplainerTooltip
            title="Max Drawdown & SL Discipline"
            plainEnglish="Largest peak-to-valley drop in account equity and % of trades protected by a hard Stop Loss."
            benchmark="Max DD < 4.5% (Prop Safe) · 100% SL"
            formula="Max DD% = max((Peak - Equity) / Peak)"
          />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
          <span
            className={`text-2xl font-semibold ${
              !hasTrades
                ? "text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900"
                : metrics.maxDrawdownPercent <= 4.5
                ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
            }`}
          >
            {hasTrades ? `${metrics.maxDrawdownPercent.toFixed(2)}%` : "--"}
          </span>
          <span
            className={`rounded-md px-2 py-1 text-[11px] font-medium ${
              !hasTrades
                ? "bg-white/[0.08] text-[#9CA3AF] [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-600"
                : slCompliancePct >= 95
                ? "bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                : "bg-rose-500/15 text-rose-400 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700"
            }`}
          >
            {hasTrades ? `${slCompliancePct.toFixed(0)}% SL` : "-- SL"}
          </span>
        </div>
        <p className="mt-2 font-mono text-[11px] leading-snug text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
          {hasTrades ? `${formatKpiUsd(-Math.abs(metrics.maxDrawdownDollar), true)} peak-to-valley` : "No drawdown recorded"}
        </p>
      </div>
    </section>
  );
};
