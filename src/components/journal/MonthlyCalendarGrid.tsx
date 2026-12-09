import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { TradeExecution } from "../../lib/forexMath";

interface MonthlyCalendarGridProps {
  trades: TradeExecution[];
}

export const MonthlyCalendarGrid: React.FC<MonthlyCalendarGridProps> = ({ trades }) => {
  const initialDate = useMemo(() => {
    const sorted = [...trades]
      .filter((t) => t.closeTime)
      .sort((a, b) => b.closeTime.localeCompare(a.closeTime));
    if (sorted[0]) {
      const d = new Date(sorted[0].closeTime);
      if (!Number.isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [trades]);

  const [viewMonth, setViewMonth] = useState<Date>(initialDate);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    setViewMonth(initialDate);
    setSelectedDay(null);
  }, [initialDate]);

  const dayMap = useMemo(() => {
    const map = new Map<string, { pnl: number; wins: number; losses: number; trades: TradeExecution[] }>();
    for (const t of trades) {
      const d = new Date(t.closeTime || t.openTime);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const net = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
      const cur = map.get(key) || { pnl: 0, wins: 0, losses: 0, trades: [] };
      cur.pnl += net;
      if (net > 0) cur.wins += 1;
      else if (net < 0) cur.losses += 1;
      cur.trades.push(t);
      map.set(key, cur);
    }
    return map;
  }, [trades]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // Mon=0 .. Sun=6

  const weeks = useMemo(() => {
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDow; i++) cells.push({ dateKey: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ dateKey: `${year}-${mm}-${dd}`, dayNum: d });
    }
    while (cells.length % 7 !== 0) cells.push({ dateKey: null, dayNum: null });

    const out: Array<{
      days: Array<{ dateKey: string | null; dayNum: number | null }>;
      weekPnl: number;
      weekTrades: number;
    }> = [];
    for (let i = 0; i < cells.length; i += 7) {
      const slice = cells.slice(i, i + 7);
      let weekPnl = 0;
      let weekTrades = 0;
      for (const c of slice) {
        if (c.dateKey && dayMap.has(c.dateKey)) {
          const d = dayMap.get(c.dateKey)!;
          weekPnl += d.pnl;
          weekTrades += d.trades.length;
        }
      }
      out.push({ days: slice, weekPnl, weekTrades });
    }
    return out;
  }, [year, month, daysInMonth, firstDow, dayMap]);

  const monthStats = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    let totalPnl = 0;
    let activeDays = 0;
    let greenDays = 0;
    for (const [k, v] of dayMap.entries()) {
      if (k.startsWith(prefix)) {
        totalPnl += v.pnl;
        activeDays += 1;
        if (v.pnl >= 0) greenDays += 1;
      }
    }
    return { totalPnl, activeDays, greenDays };
  }, [dayMap, year, month]);

  const selectedDayData = selectedDay ? dayMap.get(selectedDay) || null : null;

  return (
    <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] p-4 sm:p-6 space-y-5 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <h3 className="text-base font-bold text-white uppercase tracking-wider">
            Monthly Execution &amp; Weekly Subtotal Calendar
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Click any trading day to inspect individual closed tickets, SL discipline, and notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <div className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5">
            Month Net:{" "}
            <strong className={monthStats.totalPnl >= 0 ? "text-emerald-400" : "text-rose-400"}>
              {monthStats.totalPnl >= 0 ? `+$${monthStats.totalPnl.toFixed(0)}` : `-$${Math.abs(monthStats.totalPnl).toFixed(0)}`}
            </strong>{" "}
            <span className="text-slate-400">({monthStats.greenDays}/{monthStats.activeDays} Green Days)</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month - 1, 1))}
              className="rounded-lg border border-white/15 bg-[#06080D] p-1.5 text-slate-300 hover:border-[#D4AF37] cursor-pointer"
              aria-label="Previous Month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[115px] text-center font-bold text-[#D4AF37]">
              {viewMonth.toLocaleDateString("en-US", { month: "short", year: "numeric" })}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month + 1, 1))}
              className="rounded-lg border border-white/15 bg-[#06080D] p-1.5 text-slate-300 hover:border-[#D4AF37] cursor-pointer"
              aria-label="Next Month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Scrollable 8-Column Month + Weekly Summary Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[660px] space-y-1.5 font-mono">
          <div className="grid grid-cols-8 gap-1.5 text-[10px] uppercase tracking-wider text-slate-400 pb-1">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Week Net"].map((h) => (
              <div key={h} className={`px-2 py-1 ${h === "Week Net" ? "text-right text-[#D4AF37]" : ""}`}>
                {h}
              </div>
            ))}
          </div>

          {weeks.map((wk, wIdx) => (
            <div key={wIdx} className="grid grid-cols-8 gap-1.5">
              {wk.days.map((cell, dIdx) => {
                if (!cell.dateKey) {
                  return <div key={dIdx} className="min-h-[76px] rounded-xl bg-[#06080D]/40 border border-white/[0.04]" />;
                }
                const stat = dayMap.get(cell.dateKey);
                const isSelected = selectedDay === cell.dateKey;
                const pos = stat ? stat.pnl >= 0 : false;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDay(stat ? (isSelected ? null : cell.dateKey) : null)}
                    className={`min-h-[76px] rounded-xl border p-2 text-left flex flex-col justify-between transition ${
                      isSelected
                        ? "ring-2 ring-[#D4AF37] border-[#D4AF37] bg-[#131C30]"
                        : stat
                        ? pos
                          ? "bg-emerald-500/10 border-emerald-500/35 hover:border-emerald-400 cursor-pointer"
                          : "bg-rose-500/10 border-rose-500/35 hover:border-rose-400 cursor-pointer"
                        : "bg-[#06080D] border-white/[0.06] cursor-default"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>{cell.dayNum}</span>
                      {stat && (
                        <span className="rounded bg-black/30 px-1 text-[9px] text-slate-300">
                          {stat.trades.length}t
                        </span>
                      )}
                    </div>
                    {stat ? (
                      <>
                        <div className={`text-xs font-black ${pos ? "text-emerald-300" : "text-rose-300"}`}>
                          {pos ? `+$${stat.pnl.toFixed(0)}` : `-$${Math.abs(stat.pnl).toFixed(0)}`}
                        </div>
                        <div className="text-[9px] text-slate-400">
                          {stat.wins}W-{stat.losses}L
                        </div>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-600">—</span>
                    )}
                  </button>
                );
              })}

              {/* Weekly Total Summary Cell */}
              <div className="min-h-[76px] rounded-xl border border-[#D4AF37]/25 bg-[#06080D] p-2 flex flex-col justify-between text-right">
                <span className="text-[9px] uppercase text-slate-400">Wk {wIdx + 1}</span>
                <span
                  className={`text-xs font-black ${
                    wk.weekTrades === 0 ? "text-slate-500" : wk.weekPnl >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {wk.weekTrades === 0 ? "$0" : wk.weekPnl >= 0 ? `+$${wk.weekPnl.toFixed(0)}` : `-$${Math.abs(wk.weekPnl).toFixed(0)}`}
                </span>
                <span className="text-[9px] text-slate-400">{wk.weekTrades} trades</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Day Drilldown Drawer */}
      {selectedDay && selectedDayData && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#06080D] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div className="font-mono text-xs font-bold text-[#D4AF37]">
              Session Breakdown: {selectedDay} · {selectedDayData.trades.length} Executions
            </div>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="rounded border border-white/15 p-1 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Close day breakdown"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {selectedDayData.trades.map((t, i) => (
              <div key={t.id || t.ticket || i} className="rounded-lg border border-white/10 bg-[#0D121D] p-3 font-mono text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-white">
                    {t.symbol} · <span className={t.direction === "BUY" ? "text-emerald-400" : "text-rose-400"}>{t.direction}</span> · {t.lots} lots
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {t.tag || "Untagged"} · {t.stopLoss ? `SL ${t.stopLoss}` : "NO SL"}
                  </div>
                </div>
                <div className={`font-black ${t.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {t.pnl >= 0 ? `+$${t.pnl.toFixed(2)}` : `-$${Math.abs(t.pnl).toFixed(2)}`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
