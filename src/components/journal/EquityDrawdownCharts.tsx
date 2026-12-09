import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { JournalAnalytics } from "../../utils/journalAnalytics";
import { useChartTheme } from "./useChartTheme";
import { MetricExplainerTooltip } from "./MetricExplainerTooltip";

interface Props {
  analytics: JournalAnalytics;
  counterfactual?: Array<{ step: number; actualEquity: number; cleanEquity: number }>;
  propMaxDdPct?: number;
  currency?: string;
}

const money = (value: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);

const Empty = () => (
  <div className="flex min-h-56 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0B101B] px-6 text-center [[data-theme=pearl]_&]:border-slate-200">
    <div>
      <p className="text-sm font-semibold text-[#F8FAFC]">Awaiting verified executions</p>
      <p className="mt-1.5 text-xs text-[#9CA3AF]">
        Equity and drawdown curves render immediately once you log a trade or switch to Sample Desk.
      </p>
    </div>
  </div>
);

export const EquityDrawdownCharts: React.FC<Props> = ({
  analytics,
  counterfactual = [],
  propMaxDdPct = 10,
  currency = "USD",
}) => {
  const palette = useChartTheme();
  const [equityUnit, setEquityUnit] = useState<"USD" | "PCT">("USD");
  const [ddUnit, setDdUnit] = useState<"PCT" | "USD">("PCT");
  const [showCleanEdge, setShowCleanEdge] = useState(true);

  const data = useMemo(() => {
    const start = Math.max(1, analytics.startingBalance);
    return analytics.points.map((point, idx) => {
      const cf = counterfactual[idx];
      const returnPct = ((point.equity - start) / start) * 100;
      const cleanPct = cf ? ((cf.cleanEquity - start) / start) * 100 : returnPct;
      return {
        ...point,
        step: idx + 1,
        label: new Date(point.closedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        returnPct: Number(returnPct.toFixed(2)),
        cleanEquity: cf ? cf.cleanEquity : point.equity,
        cleanPct: Number(cleanPct.toFixed(2)),
        drawdownNegativeUsd: -Math.abs(point.drawdownCurrency),
        drawdownNegativePct: -Math.abs(point.drawdownPercent),
      };
    });
  }, [analytics.points, analytics.startingBalance, counterfactual]);

  if (!analytics.totalTrades) return <Empty />;

  const equityKey = equityUnit === "USD" ? "equity" : "returnPct";
  const cleanKey = equityUnit === "USD" ? "cleanEquity" : "cleanPct";
  const baselineVal = equityUnit === "USD" ? analytics.startingBalance : 0;

  return (
    <section data-tour="tb-charts" className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left: Realized Equity Curve */}
      <div className="xl:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
                Realized Equity Curve
              </h3>
              <MetricExplainerTooltip
                title="Realized Equity & Clean Edge"
                plainEnglish="Tracks your account growth trade-by-trade. The dashed green line shows your equity if No-SL or revenge trades were avoided."
                benchmark="Steady upward slope above starting capital"
              />
            </div>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Starting Capital: {money(analytics.startingBalance, currency)} · Final:{" "}
              <strong className="text-[#10B981]">{money(analytics.finalEquity, currency)}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setShowCleanEdge((v) => !v)}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 font-bold transition ${
                showCleanEdge
                  ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                  : "border-white/[0.12] bg-[#05070B] text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-300"
              }`}
            >
              {showCleanEdge ? "Clean Edge: ON" : "Clean Edge: OFF"}
            </button>
            <div className="inline-flex rounded-lg border border-white/[0.12] bg-[#05070B] p-0.5 [[data-theme=pearl]_&]:border-slate-300">
              {(["USD", "PCT"] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setEquityUnit(unit)}
                  className={`cursor-pointer rounded px-2 py-0.5 font-bold ${
                    equityUnit === unit
                      ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                      : "text-[#9CA3AF]"
                  }`}
                >
                  {unit === "USD" ? "$" : "%"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="ifxEqFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={palette.gold} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={palette.gold} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tick={{ fill: palette.axisText, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={["auto", "auto"]}
                tick={{ fill: palette.axisText, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={62}
                tickFormatter={(v) =>
                  equityUnit === "USD" ? money(Number(v), currency) : `${Number(v).toFixed(1)}%`
                }
              />
              <ReferenceLine
                y={baselineVal}
                stroke={palette.axisText}
                strokeDasharray="4 4"
                strokeOpacity={0.55}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: palette.tooltipBg,
                  border: `1px solid ${palette.tooltipBorder}`,
                  borderRadius: "10px",
                  color: palette.tooltipText,
                  fontSize: "12px",
                }}
                formatter={(value: any, name: any) => {
                  const formatted =
                    equityUnit === "USD"
                      ? money(Number(value), currency)
                      : `${Number(value).toFixed(2)}%`;
                  return [
                    formatted,
                    name === cleanKey ? "With Strict Rules" : "Actual Equity",
                  ];
                }}
                labelFormatter={(label, payload) => {
                  const pt = payload?.[0]?.payload;
                  if (!pt) return label;
                  const pnlStr = pt.pnl >= 0 ? `+$${pt.pnl.toFixed(0)}` : `-$${Math.abs(pt.pnl).toFixed(0)}`;
                  return `${label} · ${pt.symbol} (${pnlStr})`;
                }}
              />
              <Area
                type="monotone"
                dataKey={equityKey}
                stroke={palette.gold}
                strokeWidth={2.5}
                fill="url(#ifxEqFill)"
                dot={false}
                activeDot={{ r: 4, fill: palette.gold }}
              />
              {showCleanEdge && counterfactual.length === data.length && (
                <Line
                  type="monotone"
                  dataKey={cleanKey}
                  stroke={palette.emerald}
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Right: Downward Underwater Drawdown */}
      <div className="xl:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
                Underwater Drawdown
              </h3>
              <MetricExplainerTooltip
                title="Underwater Drawdown"
                plainEnglish="Measures how far your account dipped below its highest peak. Smaller valleys mean smoother risk control."
                benchmark={`Keep below -${propMaxDdPct}% Prop Max Limit`}
              />
            </div>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Max Valley:{" "}
              <strong className="text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
                -{analytics.maxDrawdownPercent.toFixed(2)}% ({money(analytics.maxDrawdownCurrency, currency)})
              </strong>
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-white/[0.12] bg-[#05070B] p-0.5 font-mono text-[10px] [[data-theme=pearl]_&]:border-slate-300">
            {(["PCT", "USD"] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setDdUnit(unit)}
                className={`cursor-pointer rounded px-2 py-0.5 font-bold ${
                  ddUnit === unit
                    ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                    : "text-[#9CA3AF]"
                }`}
              >
                {unit === "PCT" ? "%" : "$"}
              </button>
            ))}
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="ifxDdFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={palette.rose} stopOpacity={0.08} />
                  <stop offset="95%" stopColor={palette.rose} stopOpacity={0.38} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={palette.grid} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tick={{ fill: palette.axisText, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={ddUnit === "PCT" ? [(dataMin: number) => Math.min(dataMin, -propMaxDdPct * 0.5), 0] : ["auto", 0]}
                tick={{ fill: palette.axisText, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={54}
                tickFormatter={(v) =>
                  ddUnit === "PCT" ? `${Number(v).toFixed(1)}%` : money(Number(v), currency)
                }
              />
              <ReferenceLine y={0} stroke={palette.axisText} strokeOpacity={0.5} />
              {ddUnit === "PCT" && (
                <ReferenceLine
                  y={-propMaxDdPct}
                  stroke={palette.rose}
                  strokeDasharray="4 4"
                  strokeOpacity={0.7}
                />
              )}
              <Tooltip
                contentStyle={{
                  backgroundColor: palette.tooltipBg,
                  border: `1px solid ${palette.rose}`,
                  borderRadius: "10px",
                  color: palette.tooltipText,
                  fontSize: "12px",
                }}
                formatter={(value: any) => [
                  ddUnit === "PCT"
                    ? `${Number(value).toFixed(2)}%`
                    : money(Number(value), currency),
                  "Drawdown",
                ]}
              />
              <Area
                type="monotone"
                dataKey={ddUnit === "PCT" ? "drawdownNegativePct" : "drawdownNegativeUsd"}
                stroke={palette.rose}
                strokeWidth={2}
                fill="url(#ifxDdFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};
