import React from "react";
import {
  Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from "recharts";
import type { JournalAnalytics } from "../../utils/journalAnalytics";

interface Props { analytics: JournalAnalytics; currency?: string; }

const money = (value: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);

const Empty = () => (
  <div className="flex min-h-56 items-center justify-center rounded-xl border border-white/10 bg-[#080D17] px-6 text-center">
    <div><p className="text-sm font-semibold text-[#F5F0E6]">Awaiting verified executions</p>
      <p className="mt-2 text-xs text-white/45">Equity and drawdown charts appear after your first persisted closed trade.</p></div>
  </div>
);

export const EquityDrawdownCharts: React.FC<Props> = ({ analytics, currency = "USD" }) => {
  if (!analytics.totalTrades) return <Empty />;
  const data = analytics.points.map(point => ({
    ...point,
    label: new Date(point.closedAt).toLocaleDateString(),
    drawdownNegative: -point.drawdownCurrency
  }));
  return (
    <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5">
        <div className="mb-4"><h3 className="text-sm font-bold uppercase tracking-wider text-[#F5F0E6]">Realized equity curve</h3>
          <p className="mt-1 text-xs text-white/45">Chronological close-time balance</p></div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}><CartesianGrid stroke="#ffffff12" strokeDasharray="3 3"/>
              <XAxis dataKey="label" tick={{ fill: "#9CA3AF", fontSize: 10 }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fill: "#9CA3AF", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => money(Number(v),currency)}/>
              <Tooltip contentStyle={{ background: "#080D17", border: "1px solid #D4AF37", color: "#F5F0E6" }}
                formatter={(value) => [money(Number(value),currency), "Equity"]}/>
              <Line type="monotone" dataKey="equity" stroke="#D4AF37" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5">
        <div className="mb-4"><h3 className="text-sm font-bold uppercase tracking-wider text-[#F5F0E6]">Underwater drawdown</h3>
          <p className="mt-1 text-xs text-white/45">Peak-to-trough decline · currency and percent</p></div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}><CartesianGrid stroke="#ffffff12" strokeDasharray="3 3"/>
              <XAxis dataKey="label" tick={{ fill: "#9CA3AF", fontSize: 10 }} axisLine={false} tickLine={false}/>
              <YAxis yAxisId="left" tick={{ fill: "#9CA3AF", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => money(Math.abs(Number(v)),currency)}/>
              <YAxis yAxisId="right" orientation="right" tick={{ fill: "#D4AF37", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `${Number(v).toFixed(0)}%`}/>
              <Tooltip contentStyle={{ background: "#080D17", border: "1px solid #8B2635", color: "#F5F0E6" }}
                formatter={(value, name) => [name === "drawdownNegative" ? money(Math.abs(Number(value)),currency) : `${Number(value).toFixed(2)}%`, name === "drawdownNegative" ? "Drawdown" : "Drawdown %"]}/>
              <Area yAxisId="left" type="monotone" dataKey="drawdownNegative" stroke="#B33A4A" fill="#B33A4A" fillOpacity={0.28}/>
              <Line yAxisId="right" type="monotone" dataKey="drawdownPercent" stroke="#D4AF37" strokeWidth={1.8} dot={false}/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-right font-mono text-xs text-[#F5F0E6]">Max: {money(analytics.maxDrawdownCurrency,currency)} · {analytics.maxDrawdownPercent.toFixed(2)}%</p>
      </div>
    </section>
  );
};
