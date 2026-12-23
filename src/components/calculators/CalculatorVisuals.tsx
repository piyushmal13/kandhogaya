import React from "react";

interface LotStressVisualizerProps {
  balance: number;
  riskPercent: number;
  riskAmount: number;
  dailyCapPct?: number;
}

export function stopsInsideLimit(limit: number, risk: number) {
  // Equality touches the threshold. Count only stops strictly inside it.
  return risk > 0 ? Math.max(0, Math.ceil(limit / risk - 1e-10) - 1) : 0;
}

export const LotStressVisualizer: React.FC<LotStressVisualizerProps> = ({
  balance, riskPercent, riskAmount, dailyCapPct = 5,
}) => {
  const [prop, setProp] = React.useState(false);
  const [daily, setDaily] = React.useState(String(dailyCapPct));
  const [total, setTotal] = React.useState("10");
  const valid = +daily > 0 && +daily <= +total && +total <= 100;
  const money = (n: number) => n.toLocaleString("en-US", { style:"currency", currency:"USD" });
  return <section className="space-y-4 rounded-2xl border border-slate-500/25 p-5 tabular-nums">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-base font-semibold">Balance after consecutive losses</h3>
      <div className="flex rounded-xl border border-slate-500/40 p-1">
        {["Personal", "Prop firm"].map((name, index) =>
          <button type="button" key={name} aria-pressed={prop === Boolean(index)}
            onClick={() => setProp(Boolean(index))}
            className="min-h-10 rounded-lg px-3 text-sm aria-pressed:bg-[#D4AF37] aria-pressed:text-black">{name}</button>)}
      </div>
    </div>
    {prop && <div className="space-y-3">
      <p className="text-xs">Example limits. Enter your own static rules assuming zero prior losses today and overall.</p>
      <div className="grid grid-cols-2 gap-3">
        {(["Daily loss %", "Overall loss %"] as const).map((label,i) =>
          <label key={label} className="text-sm">{label}
            <input type="number" min="0.01" max="100" step="any" value={i ? total : daily}
              onChange={e => (i ? setTotal : setDaily)(e.target.value)}
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-500/40 bg-transparent px-3"/>
          </label>)}
      </div>
      {valid ? [+daily,+total].map((cap,i) =>
        <div key={i} className="flex flex-wrap justify-between gap-1 text-sm">
          <span>{i ? "Overall" : "Daily"} floor · {money(balance*(1-cap/100))}</span>
          <strong>{stopsInsideLimit(cap,riskPercent)} stops above floor</strong>
        </div>) : <p role="alert">Use positive limits up to 100%. The daily limit must be within the overall limit.</p>}
    </div>}
    {[1,3,5,8].map(n => {
      const loss = n*riskAmount;
      const remaining = balance-loss;
      const warning = prop && valid && n*riskPercent >= +daily;
      return <div key={n} className="space-y-1">
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <span>{n} × {money(riskAmount)}</span>
          {warning && <span>{n*riskPercent >= +total ? "Overall" : "Daily"} limit reached</span>}
          <strong>{remaining <= 0 ? "Balance exhausted" : money(remaining)}</strong>
        </div>
        <div className="relative h-2 overflow-hidden rounded-full bg-slate-500/15">
          <div className={warning ? "h-full bg-rose-500" : "h-full bg-sky-500 motion-safe:transition-all"}
            style={{width: Math.min(100,100*loss/Math.min(balance,8*riskAmount))+"%"}}/>
        </div>
      </div>;
    })}
    <p className="text-xs leading-5">Bars compare cumulative loss with eight stops or the account balance, whichever is smaller. Fixed dollar risk excludes costs, gaps, floating losses and trailing limits.</p>
  </section>;
};

interface CryptoLiquidationRulerProps {
  symbol: string;
  side: "LONG" | "SHORT";
  entry: number;
  stopLoss: number;
  target: number;
  liquidationPrice: number;
  stopDistancePct: number;
  liquidationDistancePct: number;
}

export const CryptoLiquidationRuler: React.FC<CryptoLiquidationRulerProps> = ({
  symbol,
  side,
  entry,
  stopLoss,
  target,
  liquidationPrice,
  stopDistancePct,
  liquidationDistancePct,
}) => {
  const safeLevels = [entry, stopLoss, target, liquidationPrice].filter(
    (n) => Number.isFinite(n) && n > 0
  );
  if (safeLevels.length < 2) return null;

  const minP = Math.min(...safeLevels) * 0.996;
  const maxP = Math.max(...safeLevels) * 1.004;
  const span = Math.max(0.000001, maxP - minP);
  const pctPos = (p: number) => Math.max(4, Math.min(96, ((p - minP) / span) * 100));

  const slSafe = liquidationDistancePct > stopDistancePct;

  const markers = [
    { label: "Liq", price: liquidationPrice, color: "bg-rose-500 text-rose-200", dot: "bg-rose-400" },
    { label: "SL", price: stopLoss, color: "bg-amber-500/80 text-amber-100", dot: "bg-amber-400" },
    { label: "Entry", price: entry, color: "bg-[#38BDF8] text-[#05070B]", dot: "bg-[#38BDF8]" },
    { label: "TP", price: target, color: "bg-[#10B981] text-[#05070B]", dot: "bg-[#10B981]" },
  ].sort((a, b) => a.price - b.price);

  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-xl sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
          {symbol} {side} Price-Distance Spectrum
        </div>
        <span
          className={`font-mono text-[11px] font-semibold tabular-nums ${
            slSafe ? "text-[#10B981]" : "text-rose-400"
          }`}
        >
          {slSafe
            ? `+${(liquidationDistancePct - stopDistancePct).toFixed(2)}% Liq Cushion`
            : "Increase Margin / Lower Leverage"}
        </span>
      </div>

      <div className="relative py-5">
        <div className="h-2 w-full rounded-full bg-gradient-to-r from-rose-500/35 via-slate-700 to-[#10B981]/45 [[data-theme=pearl]_&]:via-slate-200" />
        {markers.map((m, idx) => (
          <div
            key={`${m.label}-${idx}`}
            className="absolute top-1 -translate-x-1/2 text-center"
            style={{ left: `${pctPos(m.price)}%` }}
          >
            <div className={`mx-auto h-3.5 w-3.5 rounded-full border-2 border-[#0B101B] ${m.dot} [[data-theme=pearl]_&]:border-white`} />
            <div className="mt-1 font-mono text-[10px] font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              {m.label}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 font-mono text-[11px] tabular-nums sm:grid-cols-4">
        {markers.map((m) => (
          <div
            key={m.label}
            className="rounded-lg border border-white/[0.06] bg-[#05070B] px-2.5 py-1.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
          >
            <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">{m.label}</div>
            <div className="font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              ${m.price.toLocaleString(undefined, { maximumFractionDigits: 4 })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface RiskRewardPayoffChartProps {
  rrRatio: number;
  breakevenWinRate: number | null;
  dollarRisk: number;
  dollarReward: number;
}

export const RiskRewardPayoffChart: React.FC<RiskRewardPayoffChartProps> = ({
  rrRatio,
  breakevenWinRate,
  dollarRisk,
  dollarReward,
}) => {
  const safeRatio = Math.max(0.1, rrRatio);
  const riskSharePct = (1 / (1 + safeRatio)) * 100;
  const rewardSharePct = 100 - riskSharePct;
  const winRates = [30, 40, 50, 60];

  return (
    <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-xl sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
          Payoff Asymmetry &amp; Expectancy Matrix
        </span>
        <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
          BE: {breakevenWinRate !== null ? `${breakevenWinRate.toFixed(1)}%` : "--"}
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between font-mono text-[11px] tabular-nums">
          <span className="text-rose-400">1R Risk (-${dollarRisk.toFixed(0)})</span>
          <span className="text-[#10B981]">{safeRatio.toFixed(2)}R Reward (+${dollarReward.toFixed(0)})</span>
        </div>
        <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#05070B] [[data-theme=pearl]_&]:bg-slate-100">
          <div className="h-full bg-rose-500/80 transition-all" style={{ width: `${riskSharePct}%` }} />
          <div className="h-full bg-[#10B981] transition-all" style={{ width: `${rewardSharePct}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {winRates.map((wr) => {
          const p = wr / 100;
          const expectancyR = p * safeRatio - (1 - p) * 1;
          const profitable = expectancyR >= 0;
          return (
            <div
              key={wr}
              className={`rounded-xl border px-3 py-2 font-mono tabular-nums ${
                profitable
                  ? "border-[#10B981]/30 bg-[#10B981]/10"
                  : "border-rose-500/25 bg-rose-500/10"
              }`}
            >
              <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                @ {wr}% Win
              </div>
              <div
                className={`text-sm font-bold ${
                  profitable ? "text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" : "text-rose-400"
                }`}
              >
                {expectancyR >= 0 ? "+" : ""}
                {expectancyR.toFixed(2)}R
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface CompoundingGrowthChartProps {
  startingBalance: number;
  monthlyAddition: number;
  schedule: { month: number; start: number; gain: number; end: number }[];
}

export const CompoundingGrowthChart: React.FC<CompoundingGrowthChartProps> = ({
  startingBalance,
  monthlyAddition,
  schedule,
}) => {
  if (!schedule.length) return null;

  const principalPoints = [
    startingBalance,
    ...schedule.map((row) => startingBalance + monthlyAddition * row.month),
  ];
  const equityPoints = [startingBalance, ...schedule.map((row) => row.end)];

  const minVal = Math.min(...principalPoints, ...equityPoints);
  const maxVal = Math.max(...equityPoints, minVal + 1);
  const span = Math.max(1, maxVal - minVal);
  const n = equityPoints.length - 1;

  const toX = (i: number) => 12 + (n > 0 ? (i / n) * 336 : 0);
  const toY = (v: number) => 14 + ((maxVal - v) / span) * 86;

  const eqLine = equityPoints.map((v, i) => `${toX(i)},${toY(v)}`).join(" ");
  const principalLine = principalPoints.map((v, i) => `${toX(i)},${toY(v)}`).join(" ");
  const areaPath = `M ${toX(0)},104 L ${equityPoints
    .map((v, i) => `${toX(i)},${toY(v)}`)
    .join(" L ")} L ${toX(n)},104 Z`;

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-xl sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
          Compounded Equity vs Deposited Principal
        </span>
        <div className="flex items-center gap-3 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1 text-[#10B981]">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Equity
          </span>
          <span className="inline-flex items-center gap-1 text-[#38BDF8]">
            <span className="h-0.5 w-3 bg-[#38BDF8]" /> Principal
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 360 116"
        className="w-full overflow-visible"
        role="img"
        aria-label="Projected compounding curve compared against principal deposited"
      >
        <defs>
          <linearGradient id="calcCompArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#calcCompArea)" />
        <polyline
          fill="none"
          stroke="#38BDF8"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          points={principalLine}
        />
        <polyline
          fill="none"
          stroke="#10B981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={eqLine}
        />
        <circle cx={toX(0)} cy={toY(equityPoints[0])} r="3.5" fill="#38BDF8" />
        <circle cx={toX(n)} cy={toY(equityPoints[n])} r="4" fill="#10B981" />
        <text x="12" y="114" fill="#94A3B8" fontSize="9" fontFamily="monospace">
          Start (${startingBalance.toLocaleString()})
        </text>
        <text x="348" y="114" textAnchor="end" fill="#10B981" fontSize="9" fontFamily="monospace">
          Month {schedule.length} (${Math.round(equityPoints[n]).toLocaleString()})
        </text>
      </svg>
    </div>
  );
};

interface PropThresholdMeterProps {
  accountSize: number;
  maxDailyDDPct: number;
  maxOverallDDPct: number;
}

export const PropThresholdMeter: React.FC<PropThresholdMeterProps> = ({
  accountSize,
  maxDailyDDPct,
  maxOverallDDPct,
}) => {
  const tiers = [0.25, 0.5, 1.0, 1.5];

  return (
    <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
          Recommended Risk-Per-Trade Survival Matrix
        </span>
        <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
          ${accountSize.toLocaleString()} Eval
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {tiers.map((riskPct) => {
          const dollarRisk = (accountSize * riskPct) / 100;
          const dailyShots = riskPct > 0 ? Math.floor(maxDailyDDPct / riskPct) : 0;
          const maxShots = riskPct > 0 ? Math.floor(maxOverallDDPct / riskPct) : 0;
          const safe = dailyShots >= 4;
          return (
            <div
              key={riskPct}
              className={`rounded-xl border p-3 font-mono tabular-nums ${
                safe
                  ? "border-[#10B981]/30 bg-[#0B101B] [[data-theme=pearl]_&]:bg-white"
                  : "border-rose-500/35 bg-[#0B101B] [[data-theme=pearl]_&]:bg-white"
              }`}
            >
              <div className="text-[11px] font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                {riskPct}% Risk (${dollarRisk.toFixed(0)})
              </div>
              <div
                className={`mt-1 text-xs font-semibold ${
                  safe ? "text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" : "text-rose-400"
                }`}
              >
                {dailyShots} Daily / {maxShots} Max SL
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
