import React, { useMemo, useState } from "react";
import { Calculator, ArrowRight, ShieldCheck, AlertTriangle, Search } from "lucide-react";
import {
  KNOWN_SYMBOLS,
  SYMBOL_DEFAULTS,
  readRecentTradeSymbols,
  saveRecentTradeSymbol,
} from "./Mt5QuickTicket";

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

interface SizerSpec {
  pipStep: number;
  contractMult: number;
  unitLabel: "Lots" | "Units" | "Shares";
  decimals: number;
  defaultEntry: number;
  defaultMove: number;
}

function resolveSizerSpec(symbol: string, entryPrice?: number): SizerSpec {
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9.]/g, "");
  const preset = SYMBOL_DEFAULTS[clean];

  if (/XAU|GOLD/.test(clean)) {
    return {
      pipStep: 0.1,
      contractMult: 100,
      unitLabel: "Lots",
      decimals: 2,
      defaultEntry: preset?.open ?? 2650,
      defaultMove: 8,
    };
  }
  if (/XAG/.test(clean)) {
    return {
      pipStep: 0.01,
      contractMult: 5000,
      unitLabel: "Lots",
      decimals: 2,
      defaultEntry: preset?.open ?? 31.2,
      defaultMove: 0.35,
    };
  }
  if (/JPY$/.test(clean) && clean.length === 6 && !/BTC|ETH|SOL|XRP|BNB/.test(clean)) {
    const rate = Number.isFinite(entryPrice) && (entryPrice as number) > 0 ? (entryPrice as number) : preset?.open ?? 154.2;
    return {
      pipStep: 0.01,
      contractMult: 100000 / Math.max(50, rate),
      unitLabel: "Lots",
      decimals: 2,
      defaultEntry: preset?.open ?? 154.2,
      defaultMove: 0.45,
    };
  }
  if (/^(EUR|GBP|AUD|NZD|USD|CAD|CHF){2}$/.test(clean)) {
    return {
      pipStep: 0.0001,
      contractMult: 100000,
      unitLabel: "Lots",
      decimals: 2,
      defaultEntry: preset?.open ?? 1.085,
      defaultMove: 0.0025,
    };
  }
  if (/BTC|ETH|SOL|XRP|BNB|DOGE|AVAX|USDT/.test(clean) || /^ADA($|USD|USDT)/.test(clean)) {
    return {
      pipStep: 1,
      contractMult: 1,
      unitLabel: "Units",
      decimals: 3,
      defaultEntry: preset?.open ?? 92500,
      defaultMove: preset ? preset.step : 650,
    };
  }
  if (/USOIL|UKOIL|XTI|XBR|NATGAS/.test(clean)) {
    return {
      pipStep: 0.01,
      contractMult: 1,
      unitLabel: "Lots",
      decimals: 2,
      defaultEntry: preset?.open ?? 70.5,
      defaultMove: preset?.step ?? 0.85,
    };
  }
  if (/US30|NAS100|SPX|NDX|GER40|UK100|NIFTY|BANKNIFTY|JP225|US500|USTEC|DE40/.test(clean)) {
    return {
      pipStep: 1,
      contractMult: 1,
      unitLabel: "Lots",
      decimals: 2,
      defaultEntry: preset?.open ?? 20850,
      defaultMove: preset?.step ?? 60,
    };
  }
  return {
    pipStep: 1,
    contractMult: 1,
    unitLabel: "Shares",
    decimals: 2,
    defaultEntry: preset?.open ?? 150,
    defaultMove: preset?.step ?? 2.5,
  };
}

export const PositionSizerBar: React.FC<PositionSizerBarProps> = ({
  accountBalance,
  dailyRemainingUsd,
  onApplyToTicket,
}) => {
  const [symbol, setSymbol] = useState("XAUUSD");
  const [symbolFilterActive, setSymbolFilterActive] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [recentSymbols, setRecentSymbols] = useState<string[]>(() => readRecentTradeSymbols());
  const [direction, setDirection] = useState<"BUY" | "SELL">("BUY");
  const [riskPct, setRiskPct] = useState<number>(0.5);
  const [entryStr, setEntryStr] = useState<string>("2650.00");
  const [stopStr, setStopStr] = useState<string>("2642.00");
  const [tpStr, setTpStr] = useState<string>("2670.00");
  const [expanded, setExpanded] = useState<boolean>(false);

  const normalizedQuery = symbol.trim().toUpperCase();

  const matchingRecent = useMemo(() => {
    if (!symbolFilterActive || !normalizedQuery) return recentSymbols;
    return recentSymbols.filter((s) => s.includes(normalizedQuery));
  }, [recentSymbols, symbolFilterActive, normalizedQuery]);

  const suggestions = useMemo(() => {
    const recentSet = new Set(matchingRecent);
    const list =
      !symbolFilterActive || !normalizedQuery
        ? KNOWN_SYMBOLS
        : KNOWN_SYMBOLS.filter((s) => s.includes(normalizedQuery));
    return list.filter((s) => !recentSet.has(s)).slice(0, 8);
  }, [symbolFilterActive, normalizedQuery, matchingRecent]);

  const calc = useMemo(() => {
    const entry = Number(entryStr);
    const stop = Number(stopStr);
    const tp = Number(tpStr);
    const spec = resolveSizerSpec(symbol, entry);
    const balance = Math.max(1, Number(accountBalance) || 10000);
    const safeRiskPct = Number.isFinite(riskPct) && riskPct > 0 ? Math.min(25, riskPct) : 0;

    let invalidReason: string | null = null;
    if (!symbol.trim()) {
      invalidReason = "Enter a valid instrument symbol.";
    } else if (!Number.isFinite(entry) || entry <= 0 || !Number.isFinite(stop) || stop <= 0) {
      invalidReason = "Enter positive Entry and Stop Loss prices to compute position size.";
    } else if (entry === stop) {
      invalidReason = "Stop Loss cannot equal Entry Price. Set a distinct stop level to size risk.";
    } else if (direction === "BUY" && stop >= entry) {
      invalidReason = "For a BUY setup, Stop Loss must be below Entry Price.";
    } else if (direction === "SELL" && stop <= entry) {
      invalidReason = "For a SELL setup, Stop Loss must be above Entry Price.";
    } else if (safeRiskPct <= 0) {
      invalidReason = "Risk percentage must be greater than zero.";
    }

    const dollarRisk = (balance * safeRiskPct) / 100;
    const exceedsDailyBuffer =
      typeof dailyRemainingUsd === "number" && dailyRemainingUsd > 0 && dollarRisk > dailyRemainingUsd;

    if (invalidReason) {
      return {
        isValid: false as const,
        invalidReason,
        stopPips: 0,
        dollarRisk: Number(dollarRisk.toFixed(2)),
        recommendedLots: 0,
        rawUnits: 0,
        isMicroFloored: false,
        rrRatio: 0,
        exceedsDailyBuffer,
        entry: Number.isFinite(entry) ? entry : 0,
        stop: Number.isFinite(stop) ? stop : 0,
        tp: Number.isFinite(tp) ? tp : undefined,
        unitLabel: spec.unitLabel,
      };
    }

    const priceRisk = Math.abs(entry - stop);
    const stopPips = priceRisk / spec.pipStep;
    const rewardDist =
      Number.isFinite(tp) && tp > 0
        ? direction === "BUY"
          ? Math.max(0, tp - entry)
          : Math.max(0, entry - tp)
        : 0;
    const rrRatio = priceRisk > 0 ? rewardDist / priceRisk : 0;

    const rawUnits = dollarRisk / (priceRisk * spec.contractMult);
    const minStep = spec.decimals === 3 ? 0.001 : 0.01;
    const isMicroFloored = rawUnits > 0 && rawUnits < minStep;
    const recommendedLots = Math.max(minStep, Number(rawUnits.toFixed(spec.decimals)));

    return {
      isValid: true as const,
      invalidReason: null,
      stopPips: Number(stopPips.toFixed(1)),
      dollarRisk: Number(dollarRisk.toFixed(2)),
      recommendedLots,
      rawUnits,
      isMicroFloored,
      rrRatio: Number(rrRatio.toFixed(2)),
      exceedsDailyBuffer,
      entry,
      stop,
      tp: Number.isFinite(tp) && tp > 0 ? tp : undefined,
      unitLabel: spec.unitLabel,
    };
  }, [symbol, direction, accountBalance, riskPct, entryStr, stopStr, tpStr, dailyRemainingUsd]);

  const handleSymbolSwitch = (nextSym: string) => {
    const clean = nextSym.trim().toUpperCase();
    if (!clean) return;
    setSymbol(clean);
    setShowSuggestions(false);
    setSymbolFilterActive(false);
    setRecentSymbols(saveRecentTradeSymbol(clean));
    const spec = resolveSizerSpec(clean);
    setEntryStr(String(spec.defaultEntry));
    setStopStr(
      String(
        Number(
          (direction === "BUY" ? spec.defaultEntry - spec.defaultMove : spec.defaultEntry + spec.defaultMove).toFixed(4)
        )
      )
    );
    setTpStr(
      String(
        Number(
          (
            direction === "BUY"
              ? spec.defaultEntry + spec.defaultMove * 2.5
              : spec.defaultEntry - spec.defaultMove * 2.5
          ).toFixed(4)
        )
      )
    );
  };

  return (
    <section className="space-y-4 rounded-2xl border border-[#38BDF8]/30 bg-[#0D121D] p-4 sm:p-6 [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1]">
            <Calculator className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="font-mono text-xs font-semibold text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
              Pre-trade risk calculator
            </div>
            <h3 className="text-sm font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
              Size before entry:{" "}
              {calc.isValid ? (
                <>
                  <span className="text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    {calc.recommendedLots} {calc.unitLabel}
                  </span>{" "}
                  <span className="font-mono text-xs font-normal text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                    (${calc.dollarRisk.toFixed(2)} risk · {calc.stopPips} pips · 1:{calc.rrRatio} R:R)
                  </span>
                </>
              ) : (
                <span className="font-mono text-xs font-medium text-amber-300 [[data-theme=pearl]_&]:text-amber-800">
                  -- (fix stop placement)
                </span>
              )}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="cursor-pointer rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs font-semibold text-[#D1D5DB] transition-colors hover:border-[#38BDF8] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-sky-500"
          >
            {expanded ? "Hide sizer inputs" : "Adjust entry / stop"}
          </button>
          <button
            type="button"
            disabled={!calc.isValid}
            onClick={() => {
              if (!calc.isValid) return;
              const clean = symbol.trim().toUpperCase();
              setRecentSymbols(saveRecentTradeSymbol(clean));
              onApplyToTicket({
                symbol: clean,
                direction,
                lots: calc.recommendedLots,
                openPrice: calc.entry,
                stopLoss: calc.stop,
                takeProfit: calc.tp,
              });
            }}
            className="fi-btn-gold inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#D4AF37] px-3 py-2 font-mono text-xs font-bold text-[#06080D] transition-colors hover:bg-[#E6C25A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Load Ticket</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4 font-mono text-xs sm:grid-cols-3 lg:grid-cols-6 [[data-theme=pearl]_&]:border-slate-200">
          <div className="relative text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            <label htmlFor="sizer-symbol-input" className="block">
              Instrument
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
              <input
                id="sizer-symbol-input"
                type="text"
                value={symbol}
                onFocus={() => {
                  setRecentSymbols(readRecentTradeSymbols());
                  setSymbolFilterActive(false);
                  setShowSuggestions(true);
                }}
                onClick={() => {
                  setRecentSymbols(readRecentTradeSymbols());
                  setSymbolFilterActive(false);
                  setShowSuggestions(true);
                }}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
                onChange={(e) => {
                  setSymbol(e.target.value.toUpperCase());
                  setSymbolFilterActive(true);
                  setShowSuggestions(true);
                }}
                className="w-full rounded-lg border border-white/15 bg-[#06080D] py-2 pl-8 pr-2 uppercase text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
            </div>
            {showSuggestions && (
              <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-white/20 bg-[#0B101B] p-1 shadow-2xl [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                {matchingRecent.length > 0 && (
                  <div className="mb-1 border-b border-white/10 pb-1 [[data-theme=pearl]_&]:border-slate-200">
                    <div className="px-2 py-1 text-[11px] font-medium text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                      Recent
                    </div>
                    {matchingRecent.map((sym) => (
                      <button
                        key={`sizer-recent-${sym}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSymbolSwitch(sym);
                        }}
                        onClick={() => handleSymbolSwitch(sym)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-[#F8FAFC] hover:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-amber-50"
                      >
                        <span className="font-semibold">{sym}</span>
                        <span className="text-[10px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">Recent</span>
                      </button>
                    ))}
                  </div>
                )}
                {symbolFilterActive && normalizedQuery.length >= 2 && !KNOWN_SYMBOLS.includes(normalizedQuery) && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSymbolSwitch(normalizedQuery);
                    }}
                    onClick={() => handleSymbolSwitch(normalizedQuery)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg bg-[#D4AF37]/10 px-2 py-1.5 text-left text-xs text-[#D4AF37] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                  >
                    <span className="font-semibold">Use {normalizedQuery}</span>
                  </button>
                )}
                {suggestions.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSymbolSwitch(sym);
                    }}
                    onClick={() => handleSymbolSwitch(sym)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-[#F8FAFC] hover:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-amber-50"
                  >
                    <span className="font-semibold">{sym}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            Bias
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as "BUY" | "SELL")}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-[#F8FAFC] [color-scheme:dark] focus:border-[#38BDF8] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
            >
              <option value="BUY">BUY / LONG</option>
              <option value="SELL">SELL / SHORT</option>
            </select>
          </label>

          <label className="text-[#D1D5DB] tabular-nums [[data-theme=pearl]_&]:text-slate-700">
            Risk % ({riskPct.toFixed(2)}%)
            <input
              type="number"
              min="0.1"
              max="5"
              step="0.05"
              value={riskPct}
              onChange={(e) => setRiskPct(Math.max(0.1, Number(e.target.value) || 0.25))}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-[#F8FAFC] tabular-nums focus:border-[#38BDF8] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            />
          </label>

          <label className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            Entry Price
            <input
              type="number"
              step="any"
              value={entryStr}
              onChange={(e) => setEntryStr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-[#F8FAFC] tabular-nums focus:border-[#38BDF8] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            />
          </label>

          <label className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            Hard Stop-Loss
            <input
              type="number"
              step="any"
              value={stopStr}
              onChange={(e) => setStopStr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-rose-500/40 bg-[#06080D] px-3 py-2 text-rose-200 tabular-nums focus:border-rose-400 focus:outline-none [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-rose-700"
            />
          </label>

          <label className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            Target Take-Profit
            <input
              type="number"
              step="any"
              value={tpStr}
              onChange={(e) => setTpStr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-emerald-500/40 bg-[#06080D] px-3 py-2 text-emerald-200 tabular-nums focus:border-emerald-400 focus:outline-none [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-emerald-700"
            />
          </label>
        </div>
      )}

      {!calc.isValid ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 font-mono text-xs text-amber-200 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{calc.invalidReason}</span>
        </div>
      ) : calc.exceedsDailyBuffer ? (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Planned risk (${calc.dollarRisk.toFixed(2)}) exceeds today&apos;s remaining prop loss budget ($
            {dailyRemainingUsd?.toFixed(0)}). Lower Risk % to protect daily drawdown.
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Safe fractional sizing active on ${Number(accountBalance || 10000).toLocaleString()} balance.
          </span>
          {calc.isMicroFloored && (
            <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800">
              Minimum size floor applied (raw {calc.rawUnits.toFixed(4)})
            </span>
          )}
        </div>
      )}
    </section>
  );
};
