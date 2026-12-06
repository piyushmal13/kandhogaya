import React, { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Calculator,
  ArrowRight,
  CheckCircle2,
  Activity,
  ShieldCheck,
  RefreshCw,
  LineChart,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { softwareApplicationSchema } from "../utils/structuredData";
import { calculateLotSize } from "../lib/forexMath";
import {
  calculateCryptoPerpPosition,
  calculateInstrumentMargin,
  calculateKellyEdge,
  calculatePipsBetween,
  getInstrumentSpec,
} from "../lib/calculatorSpecs";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { marketService } from "../services/marketService";
import { tracker } from "../core/tracker";

type TabType = | "lot" | "crypto" | "pip" | "margin" | "prop" | "rr" | "compound" | "swap" | "atr" | "hedge" | "kelly";

const VALID_TABS: TabType[] = ["lot", "crypto", "pip", "margin", "prop", "rr", "compound", "swap", "atr", "hedge", "kelly"];

const CALCULATOR_TABS: Array<{ id: TabType; label: string }> = [
  { id: "lot", label: "Position Size & Lots" },
  { id: "crypto", label: "Crypto Perps & Liquidation" },
  { id: "pip", label: "Pip Value" },
  { id: "margin", label: "Margin & Leverage" },
  { id: "prop", label: "Prop Firm Simulator" },
  { id: "rr", label: "Risk / Reward" },
  { id: "compound", label: "Compounding" },
  { id: "swap", label: "Overnight Swap" },
  { id: "atr", label: "ATR Volatility Stop" },
  { id: "hedge", label: "Correlation Hedge" },
  { id: "kelly", label: "Expectancy & Kelly" },
];

export const CalculatorsHub: React.FC = () => {
  const navigate = useNavigate();
  const { tool, pair: pairParam } = useParams<{ tool?: string; pair?: string }>();
  const normalizedUrlPair = pairParam ? pairParam.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() : "";
  const [activeTab, setActiveTab] = useState<TabType>(() =>
    tool && VALID_TABS.includes(tool as TabType) ? (tool as TabType) : "lot"
  );
  const [applyLivePriceToMargin, setApplyLivePriceToMargin] = useState(false);

  useEffect(() => {
    if (tool && VALID_TABS.includes(tool as TabType)) {
      setActiveTab(tool as TabType);
    }
  }, [tool]);

  // Live Rates State
  const [liveQuotes, setLiveQuotes] = useState<Record<string, number>>({});
  const [loadingQuotes, setLoadingQuotes] = useState<boolean>(false);

  // Lot Size State
  const [balance, setBalance] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [stopLossPips, setStopLossPips] = useState<number>(20);
  const [pair, setPair] = useState<string>(() => normalizedUrlPair || 'EURUSD');

  // Pip Converter State
  const [pipLots, setPipLots] = useState<number>(1.0);
  const [pipPair, setPipPair] = useState<string>(() => normalizedUrlPair || 'EURUSD');

  useEffect(() => {
    if (normalizedUrlPair) {
      setPair(normalizedUrlPair);
      setPipPair(normalizedUrlPair);
    }
  }, [normalizedUrlPair]);

  // Margin State
  const [marginLots, setMarginLots] = useState<number>(1.0);
  const [leverage, setLeverage] = useState<number>(100);

  // Prop Firm Simulator State
  const [accountSize, setAccountSize] = useState<number>(100000);
  const [maxDailyDDPct, setMaxDailyDDPct] = useState<number>(5.0);
  const [maxOverallDDPct, setMaxOverallDDPct] = useState<number>(10.0);

  // Risk to Reward State
  const [rrEntryPrice, setRrEntryPrice] = useState<number>(1.0850);
  const [rrStopLoss, setRrStopLoss] = useState<number>(1.0810);
  const [rrTakeProfit, setRrTakeProfit] = useState<number>(1.0950);
  const [rrLots, setRrLots] = useState<number>(1.0);

  // Compounding Simulator State
  const [compStartingBalance, setCompStartingBalance] = useState<number>(10000);
  const [compMonthlyGainPct, setCompMonthlyGainPct] = useState<number>(4.5);
  const [compMonths, setCompMonths] = useState<number>(12);
  const [compMonthlyAddition, setCompMonthlyAddition] = useState<number>(0);

  // Calculator 7: Overnight Swap Estimator
  const [swapLots, setSwapLots] = useState<number>(1.0);
  const [swapNights, setSwapNights] = useState<number>(5);
  const [swapSide, setSwapSide] = useState<"BUY" | "SELL">("BUY");

  // Calculator 8: Volatility ATR Stop Sizer
  const [atrValuePips, setAtrValuePips] = useState<number>(28);
  const [atrMultiplier, setAtrMultiplier] = useState<number>(1.5);

  // Calculator 9: Multi-Currency Hedge Ratio
  const [hedgeBaseLots, setHedgeBaseLots] = useState<number>(1.0);
  const [hedgeCorrelation, setHedgeCorrelation] = useState<number>(0.85);
  const [hedgeSecondaryAtr, setHedgeSecondaryAtr] = useState<number>(35);

  // Calculator 10: Expectancy & Kelly Edge
  const [kellyWinRate, setKellyWinRate] = useState<number>(52);
  const [kellyAvgWinR, setKellyAvgWinR] = useState<number>(2.1);
  const [kellyAvgLossR, setKellyAvgLossR] = useState<number>(1.0);

  // Calculator 11: Crypto Perpetuals, Leverage & Liquidation Suite
  const [cryptoSymbol, setCryptoSymbol] = useState<string>("BTCUSDT");
  const [cryptoSide, setCryptoSide] = useState<"LONG" | "SHORT">("LONG");
  const [cryptoBalance, setCryptoBalance] = useState<number>(10000);
  const [cryptoRiskPct, setCryptoRiskPct] = useState<number>(1.0);
  const [cryptoLeverage, setCryptoLeverage] = useState<number>(10);
  const [cryptoEntry, setCryptoEntry] = useState<number>(92500);
  const [cryptoStop, setCryptoStop] = useState<number>(90500);
  const [cryptoTarget, setCryptoTarget] = useState<number>(97800);
  const [cryptoFeeBps, setCryptoFeeBps] = useState<number>(5);
  const [cryptoFunding8h, setCryptoFunding8h] = useState<number>(0.01);
  const [cryptoHoldDays, setCryptoHoldDays] = useState<number>(2);

  const cryptoCalc = calculateCryptoPerpPosition({
    accountBalanceUsd: cryptoBalance,
    riskPct: cryptoRiskPct,
    leverage: cryptoLeverage,
    side: cryptoSide,
    entryPrice: cryptoEntry,
    stopLossPrice: cryptoStop,
    takeProfitPrice: cryptoTarget,
    feeBps: cryptoFeeBps,
    fundingRate8hPct: cryptoFunding8h,
    holdDays: cryptoHoldDays,
  });

  const applyCryptoPreset = (sym: string, entry: number, sl: number, tp: number) => {
    setCryptoSymbol(sym);
    setCryptoSide("LONG");
    setCryptoEntry(entry);
    setCryptoStop(sl);
    setCryptoTarget(tp);
  };

  // Fetch live market quotes on mount
  useEffect(() => {
    let active = true;
    const fetchRates = async () => {
      setLoadingQuotes(true);
      try {
        const pairs = await marketService.getMarketPairs();
        if (active && Array.isArray(pairs)) {
          const map: Record<string, number> = {};
          for (const p of pairs) {
            if (p.rawPrice !== null) {
              map[p.symbol.replace('/', '').toUpperCase()] = p.rawPrice;
            }
          }
          setLiveQuotes(map);
        }
      } catch {
        // Fallback to offline defaults
      } finally {
        if (active) setLoadingQuotes(false);
      }
    };
    void fetchRates();
    return () => { active = false; };
  }, []);

  // Sync selected pair with live price
  const syncWithLivePrice = (selectedSymbol: string) => {
    const clean = selectedSymbol.replace('/', '').toUpperCase();
    const live = liveQuotes[clean];
    if (live) {
      setRrEntryPrice(live);
      if (clean === 'XAUUSD') {
        setRrStopLoss(Number((live - 5.0).toFixed(2)));
        setRrTakeProfit(Number((live + 12.0).toFixed(2)));
      } else if (clean.includes('JPY')) {
        setRrStopLoss(Number((live - 0.25).toFixed(3)));
        setRrTakeProfit(Number((live + 0.60).toFixed(3)));
      } else {
        setRrStopLoss(Number((live - 0.0020).toFixed(5)));
        setRrTakeProfit(Number((live + 0.0050).toFixed(5)));
      }
    }
  };

  // Instrument-accurate specifications
  const activeSpec = getInstrumentSpec(pair);
  const getPipValue = (symbol: string, lots: number = 1.0) =>
    getInstrumentSpec(symbol).usdPerPipPerLot * lots;

  const currentPipVal = getPipValue(pair, 1.0);
  const lotResult = calculateLotSize(balance, riskPercent, stopLossPips, currentPipVal);
  const defaultSymbolPrice =
    activeSpec.symbol === "XAUUSD"
      ? 2660
      : activeSpec.symbol === "BTCUSD"
      ? 91000
      : activeSpec.symbol.includes("JPY")
      ? 154
      : 1.085;
  const liveSymbolPrice =
    applyLivePriceToMargin && liveQuotes[activeSpec.symbol]
      ? liveQuotes[activeSpec.symbol]
      : defaultSymbolPrice;
  const marginCalc = calculateInstrumentMargin({
    symbol: activeSpec.symbol,
    lots: marginLots,
    price: liveSymbolPrice,
    leverage,
  });
  const requiredMargin = marginCalc.requiredMarginUsd;

  // Instrument-aware RR calculations (fixes XAUUSD/BTCUSD/US30 hardcoded 10000x bug)
  const riskDistance = calculatePipsBetween(activeSpec.symbol, rrEntryPrice, rrStopLoss);
  const rewardDistance = calculatePipsBetween(activeSpec.symbol, rrTakeProfit, rrEntryPrice);
  const rrRatio = riskDistance > 0 ? rewardDistance / riskDistance : 0;
  const dollarRisk = riskDistance * currentPipVal * rrLots;
  const dollarReward = rewardDistance * currentPipVal * rrLots;
  const breakevenWinRate = rrRatio > 0 ? (1 / (1 + rrRatio)) * 100 : 50;

  // Extended Calculators 7-10 outputs
  const dailySwapRate = swapSide === "BUY" ? activeSpec.longSwapPerLot : activeSpec.shortSwapPerLot;
  const tripleDayBonus = swapNights >= 3 ? 2 : 0;
  const totalSwapCost = dailySwapRate * swapLots * (swapNights + tripleDayBonus);
  const atrStopPips = Math.max(1, Number((atrValuePips * atrMultiplier).toFixed(1)));
  const atrLotResult = calculateLotSize(balance, riskPercent, atrStopPips, currentPipVal);
  const hedgeSecondaryLots = Number(
    (hedgeBaseLots * Math.abs(hedgeCorrelation) * (atrValuePips > 0 && hedgeSecondaryAtr > 0 ? atrValuePips / hedgeSecondaryAtr : 1)).toFixed(2)
  );
  const kellyResult = calculateKellyEdge({
    winRatePct: kellyWinRate,
    avgWinR: kellyAvgWinR,
    avgLossR: kellyAvgLossR,
  });

  // Compounding calculations
  const calculateCompoundTrajectory = () => {
    let current = compStartingBalance;
    const schedule: { month: number; start: number; gain: number; end: number }[] = [];
    for (let m = 1; m <= compMonths; m++) {
      const gain = current * (compMonthlyGainPct / 100);
      const end = current + gain + compMonthlyAddition;
      schedule.push({ month: m, start: current, gain, end });
      current = end;
    }
    const finalBalance = current;
    const totalDeposited = compStartingBalance + compMonthlyAddition * compMonths;
    const totalProfit = finalBalance - totalDeposited;
    const totalReturnPct = totalDeposited > 0 ? (totalProfit / totalDeposited) * 100 : 0;
    return { finalBalance, totalProfit, totalReturnPct, schedule };
  };

  const compoundResult = calculateCompoundTrajectory();

  const seoPath = normalizedUrlPair && tool
    ? `/calculators/${tool}/${normalizedUrlPair.toLowerCase()}`
    : tool
      ? `/calculators/${tool}`
      : "/calculators";
  const seoTitle = normalizedUrlPair
    ? `${normalizedUrlPair} Forex ${activeTab.toUpperCase()} & Position Size Calculator | IFXTrades`
    : "Forex Position Size, Pip Value & Compounding Calculators | IFXTrades";
  const seoDesc = normalizedUrlPair
    ? `Calculate exact ${normalizedUrlPair} MT5 lot sizing, pip value, margin requirement, and prop-firm drawdown limits using live market telemetry.`
    : "Deterministic institutional forex calculators. Position sizing, pip conversions, margin requirements, prop-firm survival limits, risk-to-reward ratios, and compounding simulators.";

  return (
    <>
      <PageMeta
        title={seoTitle}
        description={seoDesc}
        path={seoPath}
        keywords={[
          normalizedUrlPair ? `${normalizedUrlPair} lot size calculator` : "forex lot size calculator",
          "pip value calculator",
          "margin requirement calculator",
          "prop firm drawdown calculator",
          "risk reward ratio calculator",
          "forex compounding calculator"
        ]}
        structuredData={softwareApplicationSchema({
          name: normalizedUrlPair
            ? `IFXTrades ${normalizedUrlPair} ${activeTab.toUpperCase()} Calculator`
            : "IFXTrades Institutional Forex Calculators",
          description: seoDesc,
          path: seoPath,
          price: 0,
        })}
      />

      <div className="min-h-screen bg-transparent text-[#CBD5E1] pb-20 selection:bg-[#D4AF37]/30 selection:text-white">
        <PageHero
          eyebrow="Position Sizing & Risk Desk"
          title={normalizedUrlPair ? `${normalizedUrlPair} Position & Pip` : "Forex Calculators"}
          accentTitle="& Risk Tools"
          description="Calculate exact MT5 lot sizes, pip values, margin requirements, risk-to-reward ratios, and prop-firm drawdown limits using live market quotes."
          badge={
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                Object.keys(liveQuotes).length > 0
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                  : "border-white/20 bg-white/5 text-[#CBD5E1]"
              }`}
            >
              {Object.keys(liveQuotes).length > 0 ? "Live Quotes Ready" : "Desk Reference Rates"}
            </span>
          }
          bottomSlot={
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "ETHUSD", "SOLUSD"].map((sym) => (
                  <Link
                    key={sym}
                    to={sym === "ETHUSD" || sym === "SOLUSD" ? "/calculators/crypto" : `/calculators/lot/${sym.toLowerCase()}`}
                    onClick={() => {
                      if (sym === "ETHUSD") applyCryptoPreset("ETHUSDT", 3280, 3160, 3620);
                      if (sym === "SOLUSD") applyCryptoPreset("SOLUSDT", 218, 206, 252);
                    }}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition ${
                      normalizedUrlPair === sym || (activeTab !== "crypto" && !normalizedUrlPair && pair === sym) || (activeTab === "crypto" && cryptoSymbol.startsWith(sym.replace("USD", "")))
                        ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                        : "border-white/[0.14] bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/40 hover:text-white"
                    }`}
                  >
                    {sym} {sym === "ETHUSD" || sym === "SOLUSD" || sym === "BTCUSD" ? "Perps / Lot" : "Lot Size"}
                  </Link>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {CALCULATOR_TABS.map((t) => {
                  const isActive = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(t.id);
                        void tracker.track("calculator_tab_switch", {
                          tab: t.id,
                          label: t.label,
                          path: window.location.pathname,
                        });
                        navigate(t.id === "lot" && normalizedUrlPair ? `/calculators/lot/${normalizedUrlPair.toLowerCase()}` : `/calculators/${t.id}`);
                      }}
                      className={`shrink-0 rounded-full px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition cursor-pointer ${
                        isActive
                          ? "bg-[#D4AF37] font-bold text-[#06080D] shadow-sm shadow-[#D4AF37]/20"
                          : "border border-white/15 bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/40 hover:text-white"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-10">

          {/* Tab 1: Position Size & Lot Calculator */}
          {activeTab === 'lot' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white uppercase tracking-wider">Position Parameters</h2>
                  {liveQuotes[pair.replace('/', '').toUpperCase()] && (
                    <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                      <Activity className="w-3 h-3" />
                      Live: {liveQuotes[pair.replace('/', '').toUpperCase()].toFixed(pair.includes('JPY') ? 3 : 4)}
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Account Balance (USD)</label>
                    <input
                      type="number"
                      value={balance}
                      onChange={(e) => setBalance(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Risk Percentage (%)</label>
                      <input
                        type="number"
                        step="0.25"
                        value={riskPercent}
                        onChange={(e) => setRiskPercent(Number(e.target.value) || 0)}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Stop Loss (Pips)</label>
                      <input
                        type="number"
                        value={stopLossPips}
                        onChange={(e) => setStopLossPips(Number(e.target.value) || 0)}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Instrument</label>
                    <select
                      value={pair}
                      onChange={(e) => setPair(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="EURUSD">EUR/USD (Standard 10.00 USD/pip)</option>
                      <option value="GBPUSD">GBP/USD (Standard 10.00 USD/pip)</option>
                      <option value="USDJPY">USD/JPY (~6.50 USD/pip)</option>
                      <option value="AUDUSD">AUD/USD (Standard 10.00 USD/pip)</option>
                      <option value="USDCAD">USD/CAD (~7.20 USD/pip)</option>
                      <option value="XAUUSD">XAU/USD Spot Gold ($10.00 / 0.10 point)</option>
                      <option value="BTCUSD">BTC/USD Bitcoin ($1.00 / $1 move)</option>
                      <option value="ETHUSD">ETH/USD Ethereum ($1.00 / $1 move)</option>
                      <option value="SOLUSD">SOL/USD Solana ($0.10 / $0.10 move)</option>
                      <option value="XRPUSD">XRP/USD Ripple (100 XRP / lot)</option>
                      <option value="BNBUSD">BNB/USD ($0.10 / $0.10 move)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Results Bento */}
              <div className="space-y-4">
                <div className="fi-terminal-card p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 space-y-6 shadow-2xl relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-[#D4AF37] uppercase tracking-widest">Recommended Execution</span>
                    <Calculator className="h-4 w-4 text-[#D4AF37]" />
                  </div>

                  <div>
                    <div className="text-xs text-slate-300 font-mono uppercase">Calculated Lot Size</div>
                    <div className="text-4xl sm:text-5xl font-black text-white font-mono tracking-tight mt-1">
                      {lotResult.lotSize} <span className="text-lg text-[#D4AF37]">Lots</span>
                    </div>
                    <div className="text-xs text-[#CBD5E1] font-mono mt-1">
                      Units: {(lotResult.lotSize * activeSpec.contractSize).toLocaleString()} {activeSpec.symbol}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/[0.08] font-mono">
                    <div>
                      <div className="text-[11px] text-slate-400 uppercase">Max Capital at Risk</div>
                      <div className="text-xl font-bold text-rose-400 mt-0.5">
                        -${lotResult.riskAmount.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 uppercase">Pip Value @ {lotResult.lotSize}L</div>
                      <div className="text-xl font-bold text-white mt-0.5">
                        ${(currentPipVal * lotResult.lotSize).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`p-4 rounded-xl bg-[#0D121D] border flex items-center justify-between ${
                  riskPercent <= 1
                    ? "border-emerald-500/25"
                    : riskPercent <= 2
                    ? "border-amber-500/35"
                    : "border-rose-500/45"
                }`}>
                  <div className="flex items-center gap-3">
                    <ShieldCheck className={`w-5 h-5 ${
                      riskPercent <= 1
                        ? "text-emerald-400"
                        : riskPercent <= 2
                        ? "text-amber-400"
                        : "text-rose-400"
                    }`} />
                    <span className="text-xs text-[#CBD5E1]">
                      {riskPercent <= 1
                        ? "Prop Firm Risk Compliance Guard Active"
                        : riskPercent <= 2
                        ? "Elevated Risk Per Trade — Monitor Daily Drawdown"
                        : "High Breach Risk — Exceeds Institutional 2.0% Cap"}
                    </span>
                  </div>
                  <span className={`text-xs font-mono font-bold ${
                    riskPercent <= 1
                      ? "text-emerald-400"
                      : riskPercent <= 2
                      ? "text-amber-400"
                      : "text-rose-400"
                  }`}>
                    {riskPercent <= 1
                      ? `${riskPercent}% SAFE`
                      : riskPercent <= 2
                      ? `${riskPercent}% CAUTION`
                      : `${riskPercent}% BREACH RISK`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 1.5: Dedicated Crypto Perpetuals, Spot, Leverage & Liquidation Suite */}
          {activeTab === 'crypto' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.10] space-y-5 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white uppercase tracking-wider">Crypto Perps &amp; Spot Risk Engine</h2>
                    <p className="text-xs text-slate-400">Size BTC, ETH, SOL &amp; altcoins with isolated liquidation buffer, 8h funding bleed &amp; maker/taker fees.</p>
                  </div>
                </div>

                {/* Crypto Token Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { s: "BTCUSDT", e: 92500, sl: 90500, tp: 97800 },
                    { s: "ETHUSDT", e: 3280, sl: 3160, tp: 3620 },
                    { s: "SOLUSDT", e: 218, sl: 206, tp: 252 },
                    { s: "XRPUSDT", e: 2.35, sl: 2.21, tp: 2.75 },
                    { s: "BNBUSDT", e: 645, sl: 620, tp: 710 },
                  ].map((p) => (
                    <button
                      key={p.s}
                      type="button"
                      onClick={() => applyCryptoPreset(p.s, p.e, p.sl, p.tp)}
                      className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition cursor-pointer ${
                        cryptoSymbol === p.s
                          ? "bg-[#D4AF37] text-[#06080D]"
                          : "border border-white/15 bg-[#06080D] text-slate-300 hover:border-[#D4AF37]/50"
                      }`}
                    >
                      {p.s}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Custom Token</label>
                    <input
                      type="text"
                      value={cryptoSymbol}
                      onChange={(e) => setCryptoSymbol(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Side</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(["LONG", "SHORT"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setCryptoSide(s)}
                          className={`h-[42px] rounded-xl font-mono text-xs font-bold transition cursor-pointer ${
                            cryptoSide === s
                              ? s === "LONG"
                                ? "bg-emerald-700 text-white"
                                : "bg-rose-700 text-white"
                              : "border border-white/15 bg-[#06080D] text-slate-300"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Leverage ({cryptoLeverage}x)</label>
                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={cryptoLeverage}
                      onChange={(e) => setCryptoLeverage(Number(e.target.value) || 1)}
                      className="w-full mt-2 accent-[#D4AF37]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Portfolio Equity ($)</label>
                    <input
                      type="number"
                      value={cryptoBalance}
                      onChange={(e) => setCryptoBalance(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Risk Per Setup (%)</label>
                    <input
                      type="number"
                      step="0.25"
                      value={cryptoRiskPct}
                      onChange={(e) => setCryptoRiskPct(Number(e.target.value) || 0.25)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Entry ($)</label>
                    <input
                      type="number"
                      step="any"
                      value={cryptoEntry}
                      onChange={(e) => setCryptoEntry(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Stop Loss ($)</label>
                    <input
                      type="number"
                      step="any"
                      value={cryptoStop}
                      onChange={(e) => setCryptoStop(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Target ($)</label>
                    <input
                      type="number"
                      step="any"
                      value={cryptoTarget}
                      onChange={(e) => setCryptoTarget(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Fee (bps / side)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={cryptoFeeBps}
                      onChange={(e) => setCryptoFeeBps(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Funding / 8h (%)</label>
                    <input
                      type="number"
                      step="0.005"
                      value={cryptoFunding8h}
                      onChange={(e) => setCryptoFunding8h(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-300 uppercase mb-1">Hold (Days)</label>
                    <input
                      type="number"
                      step="1"
                      min={0}
                      value={cryptoHoldDays}
                      onChange={(e) => setCryptoHoldDays(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="fi-terminal-card rounded-2xl border border-[#D4AF37]/35 bg-[#0D121D] p-6 sm:p-8 space-y-5 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
                      {cryptoSymbol} · {cryptoSide} · {cryptoLeverage}x Position Profile
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                      cryptoCalc.liquidationDistancePct > cryptoCalc.stopDistancePct
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-rose-500/20 text-rose-300"
                    }`}>
                      {cryptoCalc.liquidationDistancePct > cryptoCalc.stopDistancePct
                        ? "SL Triggers Before Liquidation"
                        : "DANGER: Liq Closer Than SL"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="font-mono text-[10px] uppercase text-slate-400">Position Size (Coins)</div>
                      <div className="mt-1 font-mono text-3xl font-black text-white">
                        {cryptoCalc.coinQuantity} <span className="text-base text-[#D4AF37]">{cryptoSymbol.replace(/USDT?$/, "")}</span>
                      </div>
                      <div className="font-mono text-xs text-slate-400">
                        Notional: ${cryptoCalc.notionalUsd.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-slate-400">Est. Isolated Liquidation</div>
                      <div className="mt-1 font-mono text-3xl font-black text-rose-300">
                        ${cryptoCalc.liquidationPrice.toLocaleString()}
                      </div>
                      <div className="font-mono text-xs text-slate-400">
                        Buffer: {cryptoCalc.liquidationDistancePct}% vs SL {cryptoCalc.stopDistancePct}%
                      </div>
                    </div>
                  </div>

                  {/* Visual Buffer SVG Meter */}
                  <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#080F1E] p-3.5">
                    <div className="flex justify-between font-mono text-[10px] text-slate-300">
                      <span>Stop Distance: {cryptoCalc.stopDistancePct}%</span>
                      <span>Liquidation Cushion: {cryptoCalc.liquidationDistancePct}%</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all ${
                          cryptoCalc.liquidationDistancePct > cryptoCalc.stopDistancePct * 1.4
                            ? "bg-emerald-400"
                            : "bg-amber-400"
                        }`}
                        style={{ width: `${Math.min(100, Math.round(cryptoCalc.liquidationDistancePct * 4.5))}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-white/10 pt-4 font-mono text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Init Margin</div>
                      <div className="mt-0.5 font-bold text-white">${cryptoCalc.initialMarginUsd.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Fees + Funding</div>
                      <div className="mt-0.5 font-bold text-amber-300">-${(cryptoCalc.roundTripFeesUsd + cryptoCalc.fundingCostUsd).toFixed(2)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Net Profit Target</div>
                      <div className="mt-0.5 font-bold text-emerald-300">+${cryptoCalc.netRewardUsd.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Net ROE / R:R</div>
                      <div className="mt-0.5 font-bold text-[#38BDF8]">{cryptoCalc.netRoePct}% ({cryptoCalc.riskRewardRatio}R)</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Pip Value Converter */}
          {activeTab === 'pip' && (
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl max-w-3xl">
              <h2 className="text-base font-bold text-white uppercase tracking-wider">Exact Value per Pip / Point</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Instrument</label>
                  <select
                    value={pipPair}
                    onChange={(e) => setPipPair(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  >
                    <option value="EURUSD">EUR/USD</option>
                    <option value="GBPUSD">GBP/USD</option>
                    <option value="USDJPY">USD/JPY</option>
                    <option value="AUDUSD">AUD/USD</option>
                    <option value="USDCAD">USD/CAD</option>
                    <option value="USDCHF">USD/CHF</option>
                    <option value="XAUUSD">XAU/USD (Spot Gold)</option>
                    <option value="BTCUSD">BTC/USD (Bitcoin)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Lot Size</label>
                  <input
                    type="number"
                    step="0.01"
                    value={pipLots}
                    onChange={(e) => setPipLots(Number(e.target.value) || 0)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/[0.08] font-mono text-center">
                <div className="p-4 rounded-xl bg-[#06080D] border border-white/10">
                  <div className="text-[10px] text-slate-400 uppercase">Standard (1.0 Lot)</div>
                  <div className="text-xl font-bold text-[#D4AF37] mt-1">
                    ${getPipValue(pipPair, 1.0).toFixed(2)} / pip
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#06080D] border border-white/10">
                  <div className="text-[10px] text-slate-400 uppercase">Custom ({pipLots} Lot)</div>
                  <div className="text-xl font-bold text-white mt-1">
                    ${getPipValue(pipPair, pipLots).toFixed(2)} / pip
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#06080D] border border-white/10">
                  <div className="text-[10px] text-slate-400 uppercase">Micro (0.01 Lot)</div>
                  <div className="text-xl font-bold text-white/70 mt-1">
                    ${getPipValue(pipPair, 0.01).toFixed(2)} / pip
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Margin & Leverage Check */}
          {activeTab === 'margin' && (
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl max-w-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white uppercase tracking-wider">Required Margin Calculation</h2>
                <button
                  type="button"
                  onClick={() => setApplyLivePriceToMargin((v) => !v)}
                  disabled={loadingQuotes || !liveQuotes[activeSpec.symbol]}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold transition cursor-pointer disabled:opacity-45 ${
                    applyLivePriceToMargin
                      ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                      : "border-[#D4AF37]/40 bg-[#06080D] text-[#D4AF37] hover:border-[#D4AF37]"
                  }`}
                >
                  <RefreshCw className="h-3 w-3" />
                  {applyLivePriceToMargin ? "Using Live Spot" : "Sync Live Spot"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Lots (Standard)</label>
                  <input
                    type="number"
                    value={marginLots}
                    onChange={(e) => setMarginLots(Number(e.target.value) || 0)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Broker Leverage (1:X)</label>
                  <select
                    value={leverage}
                    onChange={(e) => setLeverage(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  >
                    <option value={30}>1:30 (FCA / CySEC Retail Cap)</option>
                    <option value={50}>1:50 (US Retail Cap)</option>
                    <option value={100}>1:100 (Standard ECN)</option>
                    <option value={200}>1:200 (Institutional Tier)</option>
                    <option value={500}>1:500 (Offshore / High Leverage)</option>
                  </select>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-[#06080D] border border-white/[0.08]">
                <div className="text-[11px] font-mono text-slate-300 uppercase">Required Margin Withheld</div>
                <div className="text-3xl font-black text-[#D4AF37] font-mono mt-1">
                  ${requiredMargin.toFixed(2)} USD
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">Margin required to maintain position without margin call</div>
              </div>
            </div>
          )}

          {/* Tab 4: Prop Firm Challenge Simulator */}
          {activeTab === 'prop' && (
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl max-w-3xl">
              <h2 className="text-base font-bold text-white uppercase tracking-wider">Prop Firm Challenge Capital Thresholds</h2>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Challenge Size ($)</label>
                  <select
                    value={accountSize}
                    onChange={(e) => setAccountSize(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  >
                    <option value={25000}>$25,000</option>
                    <option value={50000}>$50,000</option>
                    <option value={100000}>$100,000</option>
                    <option value={200000}>$200,000</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Daily DD Limit (%)</label>
                  <input
                    type="number"
                    value={maxDailyDDPct}
                    onChange={(e) => setMaxDailyDDPct(Number(e.target.value) || 0)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Max DD Limit (%)</label>
                  <input
                    type="number"
                    value={maxOverallDDPct}
                    onChange={(e) => setMaxOverallDDPct(Number(e.target.value) || 0)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-5 rounded-xl bg-[#06080D] border border-rose-500/20">
                  <div className="text-[11px] font-mono text-rose-400 uppercase">Max Daily Loss Cutoff</div>
                  <div className="text-2xl font-black text-rose-400 font-mono mt-1">
                    -${(accountSize * (maxDailyDDPct / 100)).toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-1">Breaching this in a single day fails the evaluation</div>
                </div>

                <div className="p-5 rounded-xl bg-[#06080D] border border-rose-500/20">
                  <div className="text-[11px] font-mono text-rose-400 uppercase">Max Total Loss Ceiling</div>
                  <div className="text-2xl font-black text-rose-400 font-mono mt-1">
                    -${(accountSize * (maxOverallDDPct / 100)).toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-1">Absolute maximum cumulative drawdown allowance</div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 5: Risk to Reward & Breakeven Calculator */}
          {activeTab === 'rr' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white uppercase tracking-wider">Trade Parameters</h2>
                  <button
                    type="button"
                    onClick={() => syncWithLivePrice(pair)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-mono font-bold hover:bg-sky-500/20 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingQuotes ? 'animate-spin' : ''}`} />
                    Sync Live Price
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Entry Price</label>
                    <input
                      type="number"
                      step="any"
                      value={rrEntryPrice}
                      onChange={(e) => setRrEntryPrice(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-rose-400 uppercase mb-2">Stop Loss Price</label>
                    <input
                      type="number"
                      step="any"
                      value={rrStopLoss}
                      onChange={(e) => setRrStopLoss(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-rose-500/30 text-rose-300 font-mono text-sm focus:border-rose-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-emerald-400 uppercase mb-2">Take Profit Price</label>
                    <input
                      type="number"
                      step="any"
                      value={rrTakeProfit}
                      onChange={(e) => setRrTakeProfit(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-emerald-500/30 text-emerald-300 font-mono text-sm focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Lots Traded</label>
                    <input
                      type="number"
                      step="0.01"
                      value={rrLots}
                      onChange={(e) => setRrLots(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Pair Model</label>
                    <select
                      value={pair}
                      onChange={(e) => {
                        setPair(e.target.value);
                        syncWithLivePrice(e.target.value);
                      }}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="EURUSD">EUR/USD</option>
                      <option value="GBPUSD">GBP/USD</option>
                      <option value="USDJPY">USD/JPY</option>
                      <option value="XAUUSD">XAU/USD Gold</option>
                      <option value="BTCUSD">BTC/USD Bitcoin</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* RR Results */}
              <div className="space-y-4">
                <div className="fi-terminal-card p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 space-y-6 shadow-2xl">
                  <div>
                    <div className="text-xs text-slate-300 font-mono uppercase">Risk-to-Reward Ratio</div>
                    <div className="text-4xl sm:text-5xl font-black text-[#D4AF37] font-mono tracking-tight mt-1">
                      1 : {rrRatio.toFixed(2)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/[0.08] font-mono">
                    <div>
                      <div className="text-[11px] text-rose-400 uppercase">Potential Loss</div>
                      <div className="text-xl font-bold text-rose-400 mt-0.5">
                        -${dollarRisk.toFixed(2)} ({riskDistance.toFixed(1)} pips)
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-emerald-400 uppercase">Potential Profit</div>
                      <div className="text-xl font-bold text-emerald-400 mt-0.5">
                        +${dollarReward.toFixed(2)} ({rewardDistance.toFixed(1)} pips)
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-300 uppercase">Required Breakeven Win Rate:</span>
                      <span className="text-base font-bold text-white">{breakevenWinRate.toFixed(1)}%</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      At a 1:{rrRatio.toFixed(2)} RR, winning at least {breakevenWinRate.toFixed(1)}% of your trades guarantees long-term profitability.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 6: Account Compounding & Wealth Growth Simulator */}
          {activeTab === 'compound' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Parameters */}
              <div className="lg:col-span-5 p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-5 shadow-2xl">
                <h2 className="text-base font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <LineChart className="w-4 h-4 text-[#D4AF37]" />
                  Growth Parameters
                </h2>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Initial Starting Capital ($)</label>
                    <input
                      type="number"
                      value={compStartingBalance}
                      onChange={(e) => setCompStartingBalance(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Monthly Target (%)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={compMonthlyGainPct}
                        onChange={(e) => setCompMonthlyGainPct(Number(e.target.value) || 0)}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Horizon (Months)</label>
                      <input
                        type="number"
                        value={compMonths}
                        onChange={(e) => setCompMonths(Math.min(60, Math.max(1, Number(e.target.value) || 1)))}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-300 uppercase mb-2">Monthly Addition ($ optional)</label>
                    <input
                      type="number"
                      value={compMonthlyAddition}
                      onChange={(e) => setCompMonthlyAddition(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Trajectory Output */}
              <div className="lg:col-span-7 space-y-6">
                <div className="fi-terminal-card p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 space-y-6 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-[#D4AF37] uppercase tracking-widest">Compounding Trajectory</span>
                    <span className="text-xs font-mono text-emerald-400 font-bold">+{compoundResult.totalReturnPct.toFixed(1)}% Projected</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-[#06080D] border border-white/10 font-mono">
                      <div className="text-[10px] text-slate-400 uppercase">Projected Balance</div>
                      <div className="text-2xl font-black text-white mt-1">
                        ${compoundResult.finalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#06080D] border border-white/10 font-mono">
                      <div className="text-[10px] text-slate-400 uppercase">Total Profit Earned</div>
                      <div className="text-2xl font-black text-emerald-400 mt-1">
                        +${compoundResult.totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#06080D] border border-white/10 font-mono col-span-2 sm:col-span-1">
                      <div className="text-[10px] text-slate-400 uppercase">Duration</div>
                      <div className="text-2xl font-black text-[#D4AF37] mt-1">
                        {compMonths} Months
                      </div>
                    </div>
                  </div>

                  {/* Monthly Progression Preview Table */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-white uppercase tracking-wider">
                      Month-by-Month Compounding Breakdown
                    </div>
                    <div className="max-h-56 overflow-y-auto border border-white/10 rounded-xl">
                      <table className="w-full text-xs font-mono text-left">
                        <thead className="bg-[#06080D] text-slate-400 uppercase text-[9px] border-b border-white/10 sticky top-0">
                          <tr>
                            <th className="p-2.5">Month</th>
                            <th className="p-2.5">Starting ($)</th>
                            <th className="p-2.5">Monthly Gain ($)</th>
                            <th className="p-2.5">Ending Balance ($)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {compoundResult.schedule.map((row) => (
                            <tr key={row.month} className="hover:bg-white/[0.02]">
                              <td className="p-2.5 text-slate-400">Month {row.month}</td>
                              <td className="p-2.5 text-slate-300">${row.start.toFixed(2)}</td>
                              <td className="p-2.5 text-emerald-400 font-bold">+${row.gain.toFixed(2)}</td>
                              <td className="p-2.5 text-white font-bold">${row.end.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 7/8: Swap Financing Calculator */}
          {activeTab === 'swap' && (
            <div className="grid gap-8 lg:grid-cols-2 rounded-2xl border border-white/10 bg-[#0D121D] p-6 sm:p-8">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-white">Overnight Financing &amp; Rollover Cost ({activeSpec.label})</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-xs text-slate-400">Direction
                    <select value={swapSide} onChange={(e) => setSwapSide(e.target.value as "BUY" | "SELL")} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 text-white">
                      <option value="BUY">Long (BUY)</option>
                      <option value="SELL">Short (SELL)</option>
                    </select>
                  </label>
                  <label className="text-xs text-slate-400">Volume (Lots)
                    <input type="number" step="0.01" value={swapLots} onChange={(e) => setSwapLots(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                  <label className="text-xs text-slate-400">Nights Held
                    <input type="number" min={1} value={swapNights} onChange={(e) => setSwapNights(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-5 font-mono flex flex-col justify-center">
                <div className="text-[10px] uppercase text-slate-400">Estimated Total Overnight Swap (incl. Wednesday 3x rollover)</div>
                <div className={`mt-2 text-3xl font-bold ${totalSwapCost >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {totalSwapCost >= 0 ? "+" : "-"}${Math.abs(totalSwapCost).toFixed(2)}
                </div>
                <div className="mt-2 text-xs text-slate-400">Benchmark daily rate: ${dailySwapRate.toFixed(2)}/lot/night</div>
              </div>
            </div>
          )}

          {/* Tab 8/9: ATR Volatility Stop Sizer */}
          {activeTab === 'atr' && (
            <div className="grid gap-8 lg:grid-cols-2 rounded-2xl border border-white/10 bg-[#0D121D] p-6 sm:p-8">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-white">Volatility-Adjusted ATR Position Sizer</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs text-slate-400">Current 14-Period ATR (Pips)
                    <input type="number" min={1} value={atrValuePips} onChange={(e) => setAtrValuePips(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                  <label className="text-xs text-slate-400">ATR Stop Multiple
                    <input type="number" step="0.1" min={0.5} value={atrMultiplier} onChange={(e) => setAtrMultiplier(Math.max(0.5, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-5 font-mono grid grid-cols-2 gap-4 items-center">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Volatility Stop Distance</div>
                  <div className="mt-1 text-2xl font-bold text-[#38BDF8]">{atrStopPips} pips</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Adjusted Safe Size</div>
                  <div className="mt-1 text-2xl font-bold text-[#D4AF37]">{atrLotResult.lotSize.toFixed(2)} lots</div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 9: Multi-Currency Correlation Hedge */}
          {activeTab === 'hedge' && (
            <div className="grid gap-8 lg:grid-cols-2 rounded-2xl border border-white/10 bg-[#0D121D] p-6 sm:p-8">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-white">Beta &amp; Correlation Hedge Ratio Sizer</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-xs text-slate-400">Primary Lots
                    <input type="number" step="0.01" value={hedgeBaseLots} onChange={(e) => setHedgeBaseLots(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                  <label className="text-xs text-slate-400">Correlation (r)
                    <input type="number" step="0.05" min={-1} max={1} value={hedgeCorrelation} onChange={(e) => setHedgeCorrelation(Math.max(-1, Math.min(1, Number(e.target.value) || 0)))} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                  <label className="text-xs text-slate-400">Hedge Pair ATR (pips)
                    <input type="number" min={1} value={hedgeSecondaryAtr} onChange={(e) => setHedgeSecondaryAtr(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-5 font-mono flex flex-col justify-center">
                <div className="text-[10px] uppercase text-slate-400">Volatility-Adjusted Offset Volume</div>
                <div className="mt-2 text-3xl font-bold text-[#D4AF37]">{hedgeSecondaryLots} lots</div>
                <div className="mt-1 text-xs text-slate-400">
                  Direction bias: {hedgeCorrelation >= 0 ? "Opposite direction offset required" : "Same direction offset required"}
                </div>
              </div>
            </div>
          )}

          {/* Tab 10: Expectancy & Kelly Criterion */}
          {activeTab === 'kelly' && (
            <div className="grid gap-8 lg:grid-cols-2 rounded-2xl border border-white/10 bg-[#0D121D] p-6 sm:p-8">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-white">Strategy Expectancy &amp; Fractional Kelly Sizer</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-xs text-slate-400">Win Rate (%)
                    <input type="number" min={1} max={99} value={kellyWinRate} onChange={(e) => setKellyWinRate(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                  <label className="text-xs text-slate-400">Avg Winner (R)
                    <input type="number" step="0.1" value={kellyAvgWinR} onChange={(e) => setKellyAvgWinR(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                  <label className="text-xs text-slate-400">Avg Loser (R)
                    <input type="number" step="0.1" value={kellyAvgLossR} onChange={(e) => setKellyAvgLossR(Number(e.target.value) || 1)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-white" />
                  </label>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-5 font-mono grid grid-cols-3 gap-3 items-center">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Expectancy</div>
                  <div className={`mt-1 text-xl font-bold ${kellyResult.expectancyR >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {kellyResult.expectancyR}R
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Full Kelly</div>
                  <div className="mt-1 text-xl font-bold text-white">{kellyResult.fullKellyPct}%</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Desk Half-Kelly</div>
                  <div className="mt-1 text-xl font-bold text-[#D4AF37]">{kellyResult.halfKellyPct}%</div>
                </div>
              </div>
            </div>
          )}

          {/* Native Disclosed Broker Sponsor Card */}
          <BrokerSponsorSlot placement="blog_inline_sponsor" />

          {/* Institutional Funnel Conversion Banner */}
          <div className="mt-12 p-8 rounded-3xl bg-gradient-to-r from-[#0D121D] via-[#101827] to-[#0D121D] border border-[#D4AF37]/30 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-mono uppercase tracking-widest font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Disciplined Execution Framework
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
                  Convert Position Math Into Repeatable Risk Control.
                </h3>
                <p className="text-xs sm:text-sm text-white/60 leading-relaxed font-normal">
                  Never trade manual guesswork again. Log your position sizes directly into the IFX Tradebook, audit your prop-firm survival odds, or commission bespoke MQL5 algorithms.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <Link
                  to="/tradebook"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-white font-mono text-xs uppercase tracking-wider font-bold hover:bg-white/[0.08] transition-all cursor-pointer"
                >
                  Open Tradebook
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    globalThis.dispatchEvent(new CustomEvent('ifx:open-auth', { detail: { mode: 'signup' } }));
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#D4AF37] text-[#06080D] font-mono text-xs uppercase tracking-wider font-black hover:bg-[#e6c86e] transition-all shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
                >
                  <span>Free Trader Pass</span>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </>
  );
};

export default CalculatorsHub;
