import React, { useState } from "react";
import { 
  Calculator, 
  DollarSign, 
  ShieldCheck, 
  TrendingUp, 
  Layers, 
  Percent, 
  AlertTriangle,
  ArrowRight,
  Info
} from "lucide-react";
import { calculateLotSize } from "../lib/forexMath";

export const CalculatorsHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'lot' | 'pip' | 'margin' | 'prop'>('lot');

  // Lot Size State
  const [balance, setBalance] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [stopLossPips, setStopLossPips] = useState<number>(20);
  const [pair, setPair] = useState<string>('EURUSD');

  // Margin State
  const [marginLots, setMarginLots] = useState<number>(1.0);
  const [leverage, setLeverage] = useState<number>(100);

  // Prop Firm Simulator State
  const [accountSize, setAccountSize] = useState<number>(100000);
  const [maxDailyDDPct, setMaxDailyDDPct] = useState<number>(5.0);
  const [maxOverallDDPct, setMaxOverallDDPct] = useState<number>(10.0);

  // Calculation results
  const pipVal = pair === 'EURUSD' || pair === 'GBPUSD' || pair === 'AUDUSD' ? 10.0 : pair.includes('JPY') ? 6.5 : 10.0;
  const lotResult = calculateLotSize(balance, riskPercent, stopLossPips, pipVal);
  const requiredMargin = (marginLots * 100000) / leverage;

  return (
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
            Precision position sizing, tick-level pip conversions, margin requirements, and prop firm survival thresholds. 100% deterministic arithmetic with zero LLM hallucination.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex flex-wrap border-b border-white/[0.08] gap-4 sm:gap-8">
          <button
            onClick={() => setActiveTab('lot')}
            className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
              activeTab === 'lot'
                ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            Position Size &amp; Lot Calculator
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
            Margin &amp; Leverage Check
          </button>
          <button
            onClick={() => setActiveTab('prop')}
            className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
              activeTab === 'prop'
                ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            Prop Firm Challenge Simulator
          </button>
        </div>

        {/* Tab 1: Position Size & Lot Calculator */}
        {activeTab === 'lot' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl">
              <h2 className="text-base font-bold text-white uppercase tracking-wider">Position Parameters</h2>
              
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
                  <label className="block text-xs font-mono text-white/50 uppercase mb-2">Currency Pair</label>
                  <select
                    value={pair}
                    onChange={(e) => setPair(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-sm focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="EURUSD">EURUSD (Euro / US Dollar)</option>
                    <option value="GBPUSD">GBPUSD (British Pound / US Dollar)</option>
                    <option value="USDJPY">USDJPY (US Dollar / Japanese Yen)</option>
                    <option value="AUDUSD">AUDUSD (Australian Dollar / US Dollar)</option>
                    <option value="XAUUSD">XAUUSD (Spot Gold / US Dollar)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Calculated Output Card */}
            <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0D121D] to-[#06080D] border border-[#D4AF37]/40 space-y-6 shadow-2xl">
              <h2 className="text-base font-bold text-[#D4AF37] uppercase tracking-wider">Recommended Execution</h2>
              
              <div className="space-y-4">
                <div className="p-5 rounded-xl bg-[#06080D] border border-white/[0.08]">
                  <div className="text-[11px] font-mono text-white/50 uppercase">Calculated Lot Size</div>
                  <div className="text-4xl font-black text-[#D4AF37] font-mono mt-1">
                    {lotResult.lotSize.toFixed(2)} <span className="text-sm text-white/50">Lots</span>
                  </div>
                  <div className="text-[10px] text-white/40 font-mono mt-1">Standard MT4/MT5 volume representation</div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#06080D] border border-white/[0.08]">
                    <div className="text-[11px] font-mono text-white/50 uppercase">Total Capital at Risk</div>
                    <div className="text-xl font-black text-rose-400 font-mono mt-1">
                      ${lotResult.riskAmount.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-white/40 font-mono mt-1">Exact dollar stop risk</div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#06080D] border border-white/[0.08]">
                    <div className="text-[11px] font-mono text-white/50 uppercase">Pip Value at Volume</div>
                    <div className="text-xl font-black text-white font-mono mt-1">
                      ${(lotResult.lotSize * pipVal).toFixed(2)} / pip
                    </div>
                    <div className="text-[10px] text-white/40 font-mono mt-1">Tick sensitivity</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Pip Value Converter */}
        {activeTab === 'pip' && (
          <div className="p-6 sm:p-8 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-6 shadow-2xl max-w-2xl">
            <h2 className="text-base font-bold text-white uppercase tracking-wider">Standard Pip Values (per 1.00 Lot)</h2>
            <div className="divide-y divide-white/[0.06] text-xs font-mono">
              <div className="py-3 flex justify-between items-center">
                <span className="text-white font-bold">EURUSD, GBPUSD, AUDUSD, NZDUSD</span>
                <span className="text-emerald-400 font-bold">$10.00 / pip</span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-white font-bold">USDJPY (at ~154.60 exchange rate)</span>
                <span className="text-white font-bold">$6.47 / pip</span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-white font-bold">USDCAD (at ~1.3900 exchange rate)</span>
                <span className="text-white font-bold">$7.19 / pip</span>
              </div>
              <div className="py-3 flex justify-between items-center">
                <span className="text-white font-bold">XAUUSD (Spot Gold, 100oz contract, 0.01 tick)</span>
                <span className="text-[#D4AF37] font-bold">$10.00 / 0.10 point</span>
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
                  <option value={30}>1:30 (FCA / CySEC Retail Cap)</option>
                  <option value={50}>1:50 (US Retail Cap)</option>
                  <option value={100}>1:100 (Standard ECN)</option>
                  <option value={200}>1:200 (Institutional Tier)</option>
                  <option value={500}>1:500 (Offshore / High Leverage)</option>
                </select>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#06080D] border border-white/[0.08]">
              <div className="text-[11px] font-mono text-white/50 uppercase">Required Margin Withheld</div>
              <div className="text-3xl font-black text-[#D4AF37] font-mono mt-1">
                ${requiredMargin.toFixed(2)} USD
              </div>
              <div className="text-[10px] text-white/40 font-mono mt-1">Margin required to maintain position without margin call</div>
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

      </div>
    </div>
  );
};

export default CalculatorsHub;
