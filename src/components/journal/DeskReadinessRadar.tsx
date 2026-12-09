import React from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { ShieldCheck } from "lucide-react";
import type { TraderReadinessResult } from "../../utils/journalAnalytics";
import { useChartTheme } from "./useChartTheme";
import { MetricExplainerTooltip } from "./MetricExplainerTooltip";

interface DeskReadinessRadarProps {
  readiness: TraderReadinessResult;
  netPnl: number;
  startingBalance: number;
  maxDrawdownPct: number;
  propTargetPct?: number;
  propMaxDdPct?: number;
}

export const DeskReadinessRadar: React.FC<DeskReadinessRadarProps> = ({
  readiness,
  netPnl,
  startingBalance,
  maxDrawdownPct,
  propTargetPct = 10,
  propMaxDdPct = 10,
}) => {
  const palette = useChartTheme();
  const returnPct = startingBalance > 0 ? (netPnl / startingBalance) * 100 : 0;
  const targetProgress = Math.max(0, Math.min(100, (returnPct / propTargetPct) * 100));
  const ddHeadroomPct = Math.max(0, propMaxDdPct - maxDrawdownPct);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
            <span>Desk Readiness Score</span>
            <MetricExplainerTooltip
              title="6-Axis Desk Readiness"
              plainEnglish="Composite score across Profitability, Consistency, Stop-Loss Discipline, Reward/Risk, Drawdown Safety, and Recovery."
              benchmark=">= 78 Institutional A"
            />
          </div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-black text-[#F8FAFC] tabular-nums">
              {readiness.overallScore}
              <span className="text-sm font-normal text-[#9CA3AF]">/100</span>
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                readiness.overallScore >= 78
                  ? "bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                  : readiness.overallScore >= 56
                  ? "bg-amber-500/15 text-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800"
                  : "bg-rose-500/15 text-rose-400 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700"
              }`}
            >
              {readiness.grade}
            </span>
          </div>
        </div>
      </div>

      <div className="my-2 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="72%" data={readiness.axes}>
            <PolarGrid stroke={palette.grid} />
            <PolarAngleAxis
              dataKey="axis"
              tick={{ fill: palette.axisText, fontSize: 10, fontFamily: "monospace" }}
            />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: palette.tooltipBg,
                border: `1px solid ${palette.tooltipBorder}`,
                borderRadius: "10px",
                color: palette.tooltipText,
                fontSize: "12px",
              }}
              formatter={(value: any, _name: any, props: any) => [
                `${value}/100 (${props?.payload?.detail || ""})`,
                "Score",
              ]}
            />
            <Radar
              name="Readiness"
              dataKey="score"
              stroke={palette.gold}
              fill={palette.gold}
              fillOpacity={0.26}
              strokeWidth={2}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Prop Challenge Progress Bar */}
      <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="inline-flex items-center gap-1 font-bold uppercase text-[#38BDF8]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Prop Target (+{propTargetPct}%)
          </span>
          <span className="font-bold text-[#F8FAFC] tabular-nums">
            {returnPct >= 0 ? "+" : ""}
            {returnPct.toFixed(1)}% ({targetProgress.toFixed(0)}% reached)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#10B981] transition-all"
            style={{ width: `${Math.max(3, targetProgress)}%` }}
          />
        </div>
        <div className="flex justify-between font-mono text-[10px] text-[#9CA3AF] tabular-nums">
          <span>Max DD Used: {maxDrawdownPct.toFixed(2)}%</span>
          <span>Headroom: {ddHeadroomPct.toFixed(2)}%</span>
        </div>
      </div>
    </div>
  );
};
