import React from "react";
import { Clock } from "lucide-react";
import type { DaySessionCell } from "../../utils/journalAnalytics";
import { MetricExplainerTooltip } from "./MetricExplainerTooltip";

interface TimeSessionHeatmapProps {
  cells: DaySessionCell[];
}

const SESSIONS: Array<{ key: DaySessionCell["session"]; label: string; utc: string }> = [
  { key: "ASIA", label: "Asia", utc: "00-07h" },
  { key: "LONDON", label: "London", utc: "07-12h" },
  { key: "NY_OVERLAP", label: "NY Overlap", utc: "12-17h" },
  { key: "LONDON_CLOSE", label: "LDN Close", utc: "17-21h" },
  { key: "OFF_SESSION", label: "Off-Hours", utc: "21-24h" },
];

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;

export const TimeSessionHeatmap: React.FC<TimeSessionHeatmapProps> = ({ cells }) => {
  const cellMap = new Map(cells.map((c) => [`${c.weekday}:${c.session}`, c]));

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 shadow-[var(--shadow-card)] space-y-4 [[data-theme=pearl]_&]:border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
        <div>
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Weekday × Session Edge Heatmap (UTC)</span>
            <MetricExplainerTooltip
              title="Time-of-Day Edge Matrix"
              plainEnglish="Shows which market hours and weekdays generate your profits vs where you leak capital."
              benchmark="Concentrate size in green cells; avoid red cells"
            />
          </div>
          <h3 className="mt-0.5 text-sm font-bold text-[#F8FAFC]">
            Pinpoint Winning Killzones &amp; Leaking Hours
          </h3>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded bg-[#10B981]/60" /> Profitable
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded bg-rose-500/60" /> Leak
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[540px] space-y-1.5 font-mono">
          <div className="grid grid-cols-[72px_repeat(5,1fr)] gap-1.5 text-[10px] uppercase text-[#9CA3AF]">
            <div className="px-2 py-1">Day</div>
            {SESSIONS.map((s) => (
              <div key={s.key} className="px-2 py-1 text-center">
                <div className="font-bold text-[#F8FAFC]">{s.label}</div>
                <div className="text-[9px] text-[#9CA3AF]">{s.utc}</div>
              </div>
            ))}
          </div>

          {DAYS.map((day) => (
            <div key={day} className="grid grid-cols-[72px_repeat(5,1fr)] gap-1.5">
              <div className="flex items-center px-2 text-xs font-bold text-[#D1D5DB]">{day}</div>
              {SESSIONS.map((s) => {
                const cell = cellMap.get(`${day}:${s.key}`);
                const hasTrades = Boolean(cell && cell.trades > 0);
                const pos = Boolean(cell && cell.netPnl >= 0);
                return (
                  <div
                    key={s.key}
                    className={`min-h-[54px] rounded-xl border p-2 flex flex-col justify-between text-center tabular-nums ${
                      !hasTrades
                        ? "border-white/[0.05] bg-[#05070B]/50 text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200"
                        : pos
                        ? "border-[#10B981]/35 bg-[#10B981]/12 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50"
                        : "border-rose-500/35 bg-rose-500/12 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50"
                    }`}
                  >
                    {hasTrades && cell ? (
                      <>
                        <div
                          className={`text-xs font-black ${
                            pos
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-800"
                              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-800"
                          }`}
                        >
                          {pos ? `+$${cell.netPnl.toFixed(0)}` : `-$${Math.abs(cell.netPnl).toFixed(0)}`}
                        </div>
                        <div className="text-[9px] text-[#9CA3AF]">
                          {cell.trades}t · {cell.winRatePct.toFixed(0)}%
                        </div>
                      </>
                    ) : (
                      <span className="m-auto text-[10px] opacity-40">—</span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
