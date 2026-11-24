import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { 
  Calculator, 
  ShieldCheck, 
  ArrowRight, 
  Sparkles, 
  CheckCircle2,
  TrendingUp,
  Activity,
  RefreshCw,
  LineChart
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { calculateLotSize } from "../lib/forexMath";
import { marketService, MarketTickerItem } from "../services/marketService";

type TabType = 'lot' | 'pip' | 'margin' | 'prop' | 'rr' | 'compound';

export const CalculatorsHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('lot');

  // Live Rates State
  const [liveQuotes, setLiveQuotes] = useState<Record<string, number>>({});
  const [loadingQuotes, setLoadingQuotes] = useState<boolean>(false);

  // Lot Size State
  const [balance, setBalance] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [stopLossPips, setStopLossPips] = useState<number>(20);
  const [pair, setPair] = useState<string>('EURUSD');

  // Pip Converter State
  const [pipLots, setPipLots] = useState<number>(1.0);
  const [pipPair, setPipPair] = useState<string>('EURUSD');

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
            if (p.rawPrice !== null && (p.status === "live" || p.status === "delayed")) {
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
      } else if (clean === "BTCUSD") {
        setRrStopLoss(Number((live - 50).toFixed(2)));
        setRrTakeProfit(Number((live + 100).toFixed(2)));
      } else {
        setRrStopLoss(Number((live - 0.0020).toFixed(5)));
        setRrTakeProfit(Number((live + 0.0050).toFixed(5)));
      }
    }
  };

  // Calculation results
  // USD-account pip values use the current conversion quote where the quote currency is not USD.
  // Contract assumptions: FX 100,000 base units; XAUUSD 100 oz with a 0.10 price-point pip;
  // BTCUSD 1 BTC per lot with a $1 point. Confirm the broker's contract specification before use.
  const getPipValue = (symbol: string, lots: number = 1.0): number | null => {
    const clean = symbol.replace("/", "").toUpperCase();
    if (!Number.isFinite(lots) || lots < 0) return null;
    if (clean === "XAUUSD") return 10 * lots;
    if (clean === "BTCUSD") return 1 * lots;
    if (clean === "EURUSD" || clean === "GBPUSD" || clean === "AUDUSD") return 10 * lots;
    if (clean === "USDJPY") {
      const conversion = liveQuotes.USDJPY;
      return conversion && conversion > 0 ? (1000 / conversion) * lots : null;
    }
    if (clean === "USDCAD" || clean === "USDCHF") {
      const conversion = liveQuotes[clean];
      return conversion && conversion > 0 ? (10 / conversion) * lots : null;
    }
    return null;
  };

  const getRequiredMarginUSD = (symbol: string, lots: number, selectedLeverage: number): number | null => {
    const clean = symbol.replace("/", "").toUpperCase();
    if (!Number.isFinite(lots) || lots < 0 || !Number.isFinite(selectedLeverage) || selectedLeverage <= 0) return null;
    let notionalUSD: number;
    if (clean === "XAUUSD" || clean === "BTCUSD" || clean === "EURUSD" || clean === "GBPUSD" || clean === "AUDUSD") {
      const price = liveQuotes[clean];
      if (!price || price <= 0) return null;
      const contractUnits = clean === "XAUUSD" ? 100 : clean === "BTCUSD" ? 1 : 100000;
      notionalUSD = price * contractUnits;
    } else if (clean === "USDJPY" || clean === "USDCAD" || clean === "USDCHF") {
      notionalUSD = 100000;
    } else {
      return null;
    }
    return (notionalUSD * lots) / selectedLeverage;
  };

  const currentPipVal = getPipValue(pair, 1.0);
  const lotResult = calculateLotSize(balance, riskPercent, stopLossPips, currentPipVal ?? 0);
  const requiredMargin = getRequiredMarginUSD(pair, marginLots, leverage);

  // Price-to-pip conversion differs for FX, gold and bitcoin point conventions.
  const cleanPair = pair.replace("/", "").toUpperCase();
  const pipMultiplier = cleanPair === "XAUUSD" ? 10 : cleanPair === "BTCUSD" ? 1 : cleanPair.endsWith("JPY") ? 100 : 10000;
  const riskDistance = Math.abs(rrEntryPrice - rrStopLoss) * pipMultiplier;
  const rewardDistance = Math.abs(rrTakeProfit - rrEntryPrice) * pipMultiplier;
  const rrRatio = riskDistance > 0 ? (rewardDistance / riskDistance) : 0;
  const dollarRisk = currentPipVal === null ? null : riskDistance * currentPipVal * rrLots;
  const dollarReward = currentPipVal === null ? null : rewardDistance * currentPipVal * rrLots;
  const breakevenWinRate = rrRatio > 0 ? (1 / (1 + rrRatio)) * 100 : 50;
  const formatPipValue = (value: number | null) => value === null ? "—" : value.toFixed(2);
  const pipUnitLabel = cleanPair === "BTCUSD" ? "points" : cleanPair === "XAUUSD" ? "0.10 points" : "pips";
  const breakevenWinRate = rrRatio > 0 ? (1 / (1 + rrRatio)) * 100 : 50;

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

  return (
    <>
      <PageMeta
        title="Forex Position Size, Pip Value & Compounding Calculators | IFXTrades"
        description="Deterministic institutional forex calculators. Position sizing, pip conversions, margin requirements, prop-firm survival limits, risk-to-reward ratios, and compounding simulators."
        path="/calculators"
        keywords={[
          "forex lot size calculator",
          "pip value calculator",
          "margin requirement calculator",
          "prop firm drawdown calculator",
          "risk reward ratio calculator",
          "forex compounding calculator"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#CBD5E1] pt-28 pb-20 selection:bg-[#D4AF37]/30 selection:text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          {/* Header Hero Section */}
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
              <Calculator className="w-3.5 h-3.5 text-[#D4AF37]" />
              Deterministic Financial Mathematics
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] tracking-tight uppercase">
              Forex Calculators <br />
              <span className="italic font-serif text-[#D4AF37]">&amp; Prop-Firm Risk Tools.</span>
            </h1>
            <p className="text-xs sm:text-sm text-white/60 leading-relaxed font-normal">
              Position sizing, pip-value conversion, margin estimates and risk/reward calculations. Conversion-dependent results are withheld when a required market quote is unavailable.
            </p>
          </div>

          {/* Tab Controls */}
          <div className="flex flex-wrap border-b border-white/[0.08] gap-4 sm:gap-6">
            <button
              onClick={() => setActiveTab('lot')}
              className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
                activeTab === 'lot'
                  ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              Position Size &amp; Lots
            </button>
            <button
              onClick={() => setActiveTab('pip')}
              className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
                activeTab === 'pip'
                  ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              Pip Value Converter
            </button>
            <button
              onClick={() => setActiveTab('margin')}
              className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
                activeTab === 'margin'
                  ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              Margin &amp; Leverage
            </button>
            <button
              onClick={() => setActiveTab('prop')}
              className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
                activeTab === 'prop'
                  ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              Prop Firm Simulator
            </button>
            <button
              onClick={() => setActiveTab('rr')}
              className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
                activeTab === 'rr'
                  ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              Risk / Reward &amp; Breakeven
            </button>
            <button
              onClick={() => setActiveTab('compound')}
              className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
                activeTab === 'compound'
                  ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              Account Compounding
            </button>
          </div>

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
                    <label className="block text-xs font-mono text-white/50 uppercase mb-2">Account Balance (USD)</label>
                    <input
                      type="number"
                      value={balance}
                      onChange={(e) => setBalance(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-white/50 uppercase mb-2">Risk Percentage (%)</label>
                      <input
                        type="number"
                        step="0.25"
                        value={riskPercent}
                        onChange={(e) => setRiskPercent(Number(e.target.value) || 0)}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-white/50 uppercase mb-2">Stop Loss (Pips)</label>
                      <input
                        type="number"
                        value={stopLossPips}
                        onChange={(e) => setStopLossPips(Number(e.target.value) || 0)}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-white/50 uppercase mb-2">Instrument</label>
                    <select
                      value={pair}
                      onChange={(e) => setPair(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="EURUSD">EUR/USD (100,000 EUR contract; USD quote)</option>
                      <option value="GBPUSD">GBP/USD (100,000 GBP contract; USD quote)</option>
                      <option value="USDJPY">USD/JPY (pip value uses live USD/JPY conversion)</option>
                      <option value="AUDUSD">AUD/USD (100,000 AUD contract; USD quote)</option>
                      <option value="USDCAD">USD/CAD (pip value uses live USD/CAD conversion)</option>
                      <option value="USDCHF">USD/CHF (pip value uses live USD/CHF conversion)</option>
                      <option value="XAUUSD">XAU/USD (assumes 100 oz; 0.10 point pip)</option>
                      <option value="BTCUSD">BTC/USD (assumes 1 BTC per lot; $1 point)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Results Bento */}
              <div className="space-y-4">
                <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 space-y-6 shadow-2xl relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-[#D4AF37] uppercase tracking-widest">Recommended Execution</span>
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                  </div>

                  <div>
                    <div className="text-xs text-white/50 font-mono uppercase">Calculated Lot Size</div>
                    <div className="text-4xl sm:text-5xl font-black text-white font-mono tracking-tight mt-1">
                      {currentPipVal === null ? "—" : lotResult.lotSize} <span className="text-lg text-[#D4AF37]">Lots</span>
                    </div>
                    <div className="text-xs text-white/40 font-mono mt-1">
                      Units: {(lotResult.lotSize * (pair === "XAUUSD" ? 100 : pair === "BTCUSD" ? 1 : 100000)).toLocaleString()} assumed contract units
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/[0.08] font-mono">
                    <div>
                      <div className="text-[11px] text-white/40 uppercase">Max Capital at Risk</div>
                      <div className="text-xl font-bold text-rose-400 mt-0.5">
                        -${lotResult.riskAmount.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/40 uppercase">Pip Value @ {lotResult.lotSize}L</div>
                      <div className="text-xl font-bold text-white mt-0.5">
                        {currentPipVal === null ? "—" : "$" + (currentPipVal * lotResult.lotSize).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    <span className="text-xs text-white/70">Prop Firm Risk Compliance Guard Active</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400 font-bold">Firm rules not validated</span>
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
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Instrument</label>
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
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Lot Size</label>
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
                  <div className="text-[10px] text-white/40 uppercase">Standard (1.0 Lot)</div>
                  <div className="text-xl font-bold text-[#D4AF37] mt-1">
                    ${formatPipValue(getPipValue(pipPair, 1.0))} / {pipPair === "BTCUSD" ? "point" : pipPair === "XAUUSD" ? "0.10 point" : "pip"}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#06080D] border border-white/10">
                  <div className="text-[10px] text-white/40 uppercase">Custom ({pipLots} Lot)</div>
                  <div className="text-xl font-bold text-white mt-1">
                    ${formatPipValue(getPipValue(pipPair, pipLots))} / {pipPair === "BTCUSD" ? "point" : pipPair === "XAUUSD" ? "0.10 point" : "pip"}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#06080D] border border-white/10">
                  <div className="text-[10px] text-white/40 uppercase">Micro (0.01 Lot)</div>
                  <div className="text-xl font-bold text-white/70 mt-1">
                    ${formatPipValue(getPipValue(pipPair, 0.01))} / {pipPair === "BTCUSD" ? "point" : pipPair === "XAUUSD" ? "0.10 point" : "pip"}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Margin & Leverage Check */}
          {activeTab === 'margin' && (
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl max-w-2xl">
              <h2 className="text-base font-bold text-white uppercase tracking-wider">Required Margin Calculation</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Lots (Standard)</label>
                  <input
                    type="number"
                    value={marginLots}
                    onChange={(e) => setMarginLots(Number(e.target.value) || 0)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Broker Leverage (1:X)</label>
                  <select
                    value={leverage}
                    onChange={(e) => setLeverage(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  >
                    <option value={30}>1:30</option>
                    <option value={50}>1:50</option>
                    <option value={100}>1:100</option>
                    <option value={200}>1:200</option>
                    <option value={500}>1:500</option>
                  </select>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-[#06080D] border border-white/[0.08]">
                <div className="text-[11px] font-mono text-white/50 uppercase">Required Margin Withheld</div>
                <div className="text-3xl font-black text-[#D4AF37] font-mono mt-1">
                  {requiredMargin === null ? "Awaiting required instrument quote" : "$" + requiredMargin.toFixed(2) + " USD"}
                </div>
                <div className="text-[10px] text-white/40 font-mono mt-1">Estimated initial margin using the selected leverage and stated contract assumptions; broker rules may differ.</div>
              </div>
            </div>
          )}

          {/* Tab 4: Prop Firm Challenge Simulator */}
          {activeTab === 'prop' && (
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl max-w-3xl">
              <h2 className="text-base font-bold text-white uppercase tracking-wider">Prop Firm Challenge Capital Thresholds</h2>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Challenge Size ($)</label>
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
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Daily DD Limit (%)</label>
                  <input
                    type="number"
                    value={maxDailyDDPct}
                    onChange={(e) => setMaxDailyDDPct(Number(e.target.value) || 0)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Max DD Limit (%)</label>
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
                  <div className="text-[10px] text-white/40 font-mono mt-1">Breaching this in a single day fails the evaluation</div>
                </div>

                <div className="p-5 rounded-xl bg-[#06080D] border border-rose-500/20">
                  <div className="text-[11px] font-mono text-rose-400 uppercase">Max Total Loss Ceiling</div>
                  <div className="text-2xl font-black text-rose-400 font-mono mt-1">
                    -${(accountSize * (maxOverallDDPct / 100)).toFixed(2)}
                  </div>
                  <div className="text-[10px] text-white/40 font-mono mt-1">Absolute maximum cumulative drawdown allowance</div>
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
                    <label className="block text-xs font-mono text-white/50 uppercase mb-2">Entry Price</label>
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
                    <label className="block text-xs font-mono text-white/50 uppercase mb-2">Lots Traded</label>
                    <input
                      type="number"
                      step="0.01"
                      value={rrLots}
                      onChange={(e) => setRrLots(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-white/50 uppercase mb-2">Pair Model</label>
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
                <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 space-y-6 shadow-2xl">
                  <div>
                    <div className="text-xs text-white/50 font-mono uppercase">Risk-to-Reward Ratio</div>
                    <div className="text-4xl sm:text-5xl font-black text-[#D4AF37] font-mono tracking-tight mt-1">
                      1 : {rrRatio.toFixed(2)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/[0.08] font-mono">
                    <div>
                      <div className="text-[11px] text-rose-400 uppercase">Potential Loss</div>
                      <div className="text-xl font-bold text-rose-400 mt-0.5">
                        {dollarRisk === null ? "—" : "-$" + dollarRisk.toFixed(2)} ({riskDistance.toFixed(1)} {pipUnitLabel})
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-emerald-400 uppercase">Potential Profit</div>
                      <div className="text-xl font-bold text-emerald-400 mt-0.5">
                        {dollarReward === null ? "—" : "+$" + dollarReward.toFixed(2)} ({rewardDistance.toFixed(1)} {pipUnitLabel})
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-white/50 uppercase">Required Breakeven Win Rate:</span>
                      <span className="text-base font-bold text-white">{breakevenWinRate.toFixed(1)}%</span>
                    </div>
                    <div className="text-[10px] text-white/40 mt-1">
                      This is a mathematical breakeven estimate before commissions, swaps, slippage, taxes and changing market conditions; it does not guarantee profitability.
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
                    <label className="block text-xs font-mono text-white/50 uppercase mb-2">Initial Starting Capital ($)</label>
                    <input
                      type="number"
                      value={compStartingBalance}
                      onChange={(e) => setCompStartingBalance(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-white/50 uppercase mb-2">Assumed monthly change (%)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={compMonthlyGainPct}
                        onChange={(e) => setCompMonthlyGainPct(Number(e.target.value) || 0)}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-white/50 uppercase mb-2">Horizon (Months)</label>
                      <input
                        type="number"
                        value={compMonths}
                        onChange={(e) => setCompMonths(Math.min(60, Math.max(1, Number(e.target.value) || 1)))}
                        className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-white/50 uppercase mb-2">Monthly Addition ($ optional)</label>
                    <input
                      type="number"
                      value={compMonthlyAddition}
                      onChange={(e) => setCompMonthlyAddition(Number(e.target.value) || 0)}
                      className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Hypothetical scenario output */}
              <div className="lg:col-span-7 space-y-6">
                <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 space-y-6 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-[#D4AF37] uppercase tracking-widest">Hypothetical compounding scenario</span>
                    <span className="text-xs font-mono text-slate-400 font-bold">Illustrative scenario · assumed return</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-[#06080D] border border-white/10 font-mono">
                      <div className="text-[10px] text-white/40 uppercase">Scenario balance (not forecast)</div>
                      <div className="text-2xl font-black text-white mt-1">
                        ${compoundResult.finalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#06080D] border border-white/10 font-mono">
                      <div className="text-[10px] text-white/40 uppercase">Illustrative change</div>
                      <div className="text-2xl font-black text-emerald-400 mt-1">
                        +${compoundResult.totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#06080D] border border-white/10 font-mono col-span-2 sm:col-span-1">
                      <div className="text-[10px] text-white/40 uppercase">Scenario duration</div>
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

          {/* Institutional Funnel Conversion Banner */}
          <div className="mt-12 p-8 rounded-3xl bg-gradient-to-r from-[#0D121D] via-[#101827] to-[#0D121D] border border-[#D4AF37]/30 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-mono uppercase tracking-widest font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Zero-Emotion Execution Machine
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
                  Use calculations to support a disciplined process.
                </h3>
                <p className="text-xs sm:text-sm text-white/60 leading-relaxed font-normal">
                  Record assumptions in your journal and review strategy rules before taking risk. Calculators are educational tools and do not predict outcomes or guarantee compliance with a third-party firm.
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
