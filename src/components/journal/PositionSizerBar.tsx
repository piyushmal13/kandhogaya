import React, { useMemo, useState } from "react";
import { Calculator, ArrowRight, ShieldCheck, AlertTriangle } from "lucide-react";

interface PositionSizerBarProps {
  accountBalance: number;
  dailyRemainingUsd?: number;
  onApplyToTicket: (preset: {
    symbol: string;
    direction: "BUY" | "SELL";
    lots: number;
    openPrice: number;
    stopLoss: number;
    takeProfit?: number;
  }) => void;
}

const PRESET_SPECS: Record<
  string,
  { pipStep: number; usdPerPipPerLot: number; label: string; isCrypto?: boolean; defaultEntry: number }
> = {
  XAUUSD: { pipStep: 0.1, usdPerPipPerLot: 10, label: "Gold Spot ($10/pip per 1.0 lot)", defaultEntry: 2650 },
  EURUSD: { pipStep: 0.0001, usdPerPipPerLot: 10, label: "FX Major ($10/pip per 1.0 lot)", defaultEntry: 1.085 },
  GBPUSD: { pipStep: 0.0001, usdPerPipPerLot: 10, label: "FX Major ($10/pip per 1.0 lot)", defaultEntry: 1.268 },
  USDJPY: { pipStep: 0.01, usdPerPipPerLot: 6.5, label: "JPY Pair (~$6.5/pip per 1.0 lot)", defaultEntry: 154.2 },
  BTCUSDT: { pipStep: 1, usdPerPipPerLot: 1, label: "Crypto Perp ($1 move / 1.0 BTC)", isCrypto: true, defaultEntry: 92500 },
  ETHUSDT: { pipStep: 1, usdPerPipPerLot: 1, label: "Crypto Perp ($1 move / 1.0 ETH)", isCrypto: true, defaultEntry: 3280 },
  NAS100: { pipStep: 1, usdPerPipPerLot: 1, label: "US Tech Index ($1/pt per 1.0 lot)", defaultEntry: 20850 },
};

export const PositionSizerBar: React.FC<PositionSizerBarProps> = ({
  accountBalance,
  dailyRemainingUsd,
  onApplyToTicket,
}) => {
  const [symbol, setSymbol] = useState("XAUUSD");
  const [direction, setDirection] = useState<"BUY" | "SELL">("BUY");
  const [riskPct, setRiskPct] = useState<number>(0.5);
  const [entryStr, setEntryStr] = useState<string>("2650.00");
  const [stopStr, setStopStr] = useState<string>("2642.00");
  const [tpStr, setTpStr] = useState<string>("2670.00");
  const [expanded, setExpanded] = useState<boolean>(false);

  const calc = useMemo(() => {
    const spec = PRESET_SPECS[symbol] || PRESET_SPECS.EURUSD;
    const balance = Math.max(100, Number(accountBalance) || 10000);
    const entry = Number(entryStr) || spec.defaultEntry;
    const stop = Number(stopStr) || entry - 20 * spec.pipStep;
    const tp = Number(tpStr) || entry + 40 * spec.pipStep;

    const priceRisk = Math.abs(entry - stop);
    const stopPips = Math.max(0.5, priceRisk / spec.pipStep);
    const rewardDist = Math.abs(tp - entry);
    const rrRatio = priceRisk > 0 ? rewardDist / priceRisk : 0;

    const dollarRisk = (balance * Math.max(0.1, Math.min(5, riskPct))) / 100;
    const rawUnits = spec.isCrypto
      ? priceRisk > 0
        ? dollarRisk / priceRisk
        : 0.01
      : dollarRisk / (stopPips * spec.usdPerPipPerLot);

    const recommendedLots = Math.max(0.01, Number(rawUnits.toFixed(spec.isCrypto ? 3 : 2)));
    const exceedsDailyBuffer = typeof dailyRemainingUsd === "number" && dailyRemainingUsd > 0 && dollarRisk > dailyRemainingUsd;

    return {
      stopPips: Number(stopPips.toFixed(1)),
      dollarRisk: Number(dollarRisk.toFixed(2)),
      recommendedLots,
      rrRatio: Number(rrRatio.toFixed(2)),
      exceedsDailyBuffer,
      entry,
      stop,
      tp,
      isCrypto: Boolean(spec.isCrypto),
    };
  }, [symbol, accountBalance, riskPct, entryStr, stopStr, tpStr, dailyRemainingUsd]);

  const handleSymbolSwitch = (nextSym: string) => {
    setSymbol(nextSym);
    const spec = PRESET_SPECS[nextSym];
    if (!spec) return;
    const stepMove = nextSym === "BTCUSDT" ? 650 : nextSym === "ETHUSDT" ? 35 : nextSym === "NAS100" ? 60 : 25 * spec.pipStep;
    setEntryStr(String(spec.defaultEntry));
    setStopStr(String(Number((direction === "BUY" ? spec.defaultEntry - stepMove : spec.defaultEntry + stepMove).toFixed(4))));
    setTpStr(String(Number((direction === "BUY" ? spec.defaultEntry + stepMove * 2.5 : spec.defaultEntry - stepMove * 2.5).toFixed(4))));
  };

  return (
    <section className="rounded-2xl border border-[#38BDF8]/30 bg-[#0D121D] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8]">
              Pre-Trade Institutional Risk Calculator
            </div>
            <h3 className="text-sm font-bold text-[#F8FAFC]">
              Size Before Entry: <span className="text-[#D4AF37]">{calc.recommendedLots} {calc.isCrypto ? "Units" : "Lots"}</span>{" "}
              <span className="font-mono text-xs text-slate-300">
                (${calc.dollarRisk} risk · {calc.stopPips} pips · 1:{calc.rrRatio} R:R)
              </span>
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-lg border border-white/15 bg-[#06080D] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#CBD5E1] hover:border-[#38BDF8] cursor-pointer"
          >
            {expanded ? "Hide Sizer Inputs" : "Adjust Entry / Stop"}
          </button>
          <button
            type="button"
            onClick={() =>
              onApplyToTicket({
                symbol,
                direction,
                lots: calc.recommendedLots,
                openPrice: calc.entry,
                stopLoss: calc.stop,
                takeProfit: calc.tp,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 font-mono text-[11px] font-black uppercase text-[#06080D] hover:brightness-110 cursor-pointer"
          >
            Load Ticket <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 border-t border-white/10 pt-4 font-mono text-xs">
          <label className="text-slate-300">
            Instrument
            <select
              value={symbol}
              onChange={(e) => handleSymbolSwitch(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-2 text-white"
            >
              {Object.keys(PRESET_SPECS).map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
          </label>

          <label className="text-slate-300">
            Bias
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as "BUY" | "SELL")}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-2 text-white"
            >
              <option value="BUY">BUY / LONG</option>
              <option value="SELL">SELL / SHORT</option>
            </select>
          </label>

          <label className="text-slate-300">
            Risk % ({riskPct.toFixed(2)}%)
            <input
              type="number"
              min="0.1"
              max="5"
              step="0.05"
              value={riskPct}
              onChange={(e) => setRiskPct(Math.max(0.1, Number(e.target.value) || 0.25))}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-2 text-white"
            />
          </label>

          <label className="text-slate-300">
            Entry Price
            <input
              type="number"
              step="any"
              value={entryStr}
              onChange={(e) => setEntryStr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-2 text-white"
            />
          </label>

          <label className="text-slate-300">
            Hard Stop-Loss
            <input
              type="number"
              step="any"
              value={stopStr}
              onChange={(e) => setStopStr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rose-500/40 bg-[#06080D] px-2.5 py-2 text-rose-200"
            />
          </label>

          <label className="text-slate-300">
            Target Take-Profit
            <input
              type="number"
              step="any"
              value={tpStr}
              onChange={(e) => setTpStr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-emerald-500/40 bg-[#06080D] px-2.5 py-2 text-emerald-200"
            />
          </label>
        </div>
      )}

      {calc.exceedsDailyBuffer ? (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 font-mono text-[11px] text-rose-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Planned risk (${calc.dollarRisk}) exceeds today&apos;s remaining prop loss budget (${dailyRemainingUsd?.toFixed(0)}). Lower Risk % to protect daily drawdown.
        </div>
      ) : (
        <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-300/90">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          Safe fractional sizing active on ${Number(accountBalance || 10000).toLocaleString()} balance.
        </div>
      )}
    </section>
  );
};
