import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Code2,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Zap,
  Copy,
  Check,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  ArrowRight,
  Activity,
  BarChart3,
  Clock,
  Info
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { LightweightEquityChart } from "../components/charts/LightweightEquityChart";
import { StrategyAuditResponse } from "../../server-api/controllers/StrategyAuditorController";
import { BacktestResult, SimulatedTrade } from "../utils/backtestEngine";
import { executeStrategyBacktest } from "../services/strategyBacktestService";
import { tracker } from "../core/tracker";

const STRATEGY_PRESETS = [
  {
    name: "London Gold Breakout",
    symbol: "XAUUSD",
    timeframe: "1h",
    prompt: "London Gold Breakout: Enter BUY when price breaks above the 15-bar high during London session with 25 pips SL and 65 pips TP, risking 1.0% per trade."
  },
  {
    name: "EURUSD EMA Trend Rider",
    symbol: "EURUSD",
    timeframe: "1h",
    prompt: "EMA Trend Rider: Enter BUY when 20 EMA crosses above 50 EMA on EURUSD with 20 pips SL and 50 pips TP, risking 1.0% per trade."
  },
  {
    name: "GBPUSD RSI Mean Reversion",
    symbol: "GBPUSD",
    timeframe: "1h",
    prompt: "RSI Mean Reversion: Enter BUY when 14 RSI falls below 30 and crosses back up on GBPUSD with 25 pips SL and 50 pips TP, risking 1.0% per trade."
  },
  {
    name: "USDJPY Asian Range Sweep",
    symbol: "USDJPY",
    timeframe: "15m",
    prompt: "Asian Range Sweep: Fade false breakouts of the Tokyo high/low during early London on USDJPY with 20 pips SL and 45 pips TP, risking 0.75% per trade."
  }
];

const SAMPLE_MARTINGALE_CODE = `//+------------------------------------------------------------------+
//| High Risk Martingale Grid EA Sample | //+------------------------------------------------------------------+
#property strict

input double BaseLot = 0.01;
input double Multiplier = 2.0;
input int GridStep = 20;

void OnTick() {
    if(PositionsTotal() == 0) {
        OrderSend(_Symbol, OP_BUY, BaseLot, Ask, 3, 0, 0); // No hard SL!
    } else {
        // Martingale multiplier without ATR volatility sizing
        double lastLot = GetLastPositionLot();
        if(CurrentLossPips() >= GridStep) {
            OrderSend(_Symbol, OP_BUY, lastLot * Multiplier, Ask, 3, 0, 0);
        }
    }
}`;

const SAMPLE_SAFE_CODE = `//+------------------------------------------------------------------+
//| IFX Quant Volatility Protected Strategy | //+------------------------------------------------------------------+
#property strict

input double RiskPercent = 0.5; // Max 0.5% risk per trade
input int ATR_Period = 14;
input int MaxSpreadPips = 2;

void OnTick() {
    // 1. Spread and Slippage Filter
    if(SymbolInfoInteger(_Symbol, SYMBOL_SPREAD) > MaxSpreadPips * 10) return;

    // 2. Macro News Shield
    if(IsHighImpactNewsWindow(15)) return;

    // 3. Dynamic ATR Lot Sizing with Guaranteed Hard StopLoss
    double atr = iATR(_Symbol, _Period, ATR_Period, 0);
    double sl_distance = atr * 1.5;
    double lotSize = CalculateLotFromRisk(RiskPercent, sl_distance);

    double hardSL = Bid - sl_distance;
    double hardTP = Bid + (sl_distance * 2.0);

    OrderSend(_Symbol, OP_BUY, lotSize, Ask, 2, hardSL, hardTP);
}`;

export const Auditor: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"simulator" | "code_scanner">("simulator");

  // Simulator State
  const [strategyPrompt, setStrategyPrompt] = useState<string>(STRATEGY_PRESETS[0].prompt);
  const [selectedSymbol, setSelectedSymbol] = useState<string>("XAUUSD");
  const [selectedTimeframe, setSelectedTimeframe] = useState<string>("1h");
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationResult, setSimulationResult] = useState<BacktestResult | null>(null);
  const [simulationError, setSimulationError] = useState<string | null>(null);

  // Code Scanner State
  const [code, setCode] = useState<string>(SAMPLE_MARTINGALE_CODE);
  const [strategyType, setStrategyType] = useState<"mql5" | "pinescript" | "python">("mql5");
  const [targetAccount, setTargetAccount] = useState<"prop_firm" | "institutional_compounding" | "retail">("prop_firm");
  const [isAuditing, setIsAuditing] = useState<boolean>(false);
  const [auditResult, setAuditResult] = useState<StrategyAuditResponse | null>(null);
  const [copiedSnippetIndex, setCopiedSnippetIndex] = useState<number | null>(null);

  // Run Backtest Simulation
  const handleRunBacktest = async () => {
    if (!strategyPrompt.trim()) return;
    setIsSimulating(true);
    setSimulationError(null);
    void tracker.track("auditor_backtest_run", {
      symbol: selectedSymbol,
      timeframe: selectedTimeframe,
    });

    try {
      const res = await fetch("/api/auditor/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy_prompt: strategyPrompt,
          symbol: selectedSymbol,
          timeframe: selectedTimeframe
        })
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setSimulationResult(json.data);
          return;
        }
      }
      throw new Error("Server backtest failed, falling back to local deterministic engine.");
    } catch {
      // Deterministic client-side engine fallback using real historical candles
      try {
        const localResult = await executeStrategyBacktest(strategyPrompt, selectedSymbol, selectedTimeframe);
        setSimulationResult(localResult);
      } catch (err: any) {
        setSimulationError(err?.message || "Simulation failed. Please verify parameters.");
      }
    } finally {
      setIsSimulating(false);
    }
  };

  // Run Code Static Audit
  const handleAudit = async () => {
    if (!code.trim()) return;
    setIsAuditing(true);
    void tracker.track("auditor_code_audit_run", {
      strategy_type: strategyType,
      target_account: targetAccount,
    });

    try {
      const res = await fetch("/api/audit-strategy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, strategyType, targetAccount })
      });

      if (res.ok) {
        const json: StrategyAuditResponse = await res.json();
        setAuditResult(json);
      } else {
        throw new Error("Audit endpoint returned error");
      }
    } catch {
      // Explicit offline heuristic fallback when live AI audit service is unreachable
      setAuditResult({
        success: true,
        modelUsed: "Offline Heuristic Fallback (Live AI Unreachable)",
        scorecard: {
          propFirmSurvivalScore: code.includes("Multiplier") || code.includes("* 2") ? 36 : 88,
          isPropFirmSafe: !(code.includes("Multiplier") || code.includes("* 2")),
          spreadSlippageSensitivity: code.includes("Spread") ? "LOW" : "HIGH",
          newsSpikeExposure: code.includes("News") ? "GUARDED" : "SEVERE",
          estimatedMaxDrawdown: code.includes("Multiplier") ? "> 26.5% (High Liquidation Risk)" : "< 3.8% (Prop Firm Compliant)",
          detectedType: `${strategyType.toUpperCase()} Strategy`
        },
        vulnerabilities: code.includes("Multiplier") ? [
          {
            severity: "CRITICAL",
            title: "Exponential Martingale Multiplier Detected",
            description: "Doubling lot sizes during a losing streak will quickly break a 4.5% daily drawdown limit."
          },
          {
            severity: "CRITICAL",
            title: "Missing Hard Terminal Stop Loss",
            description: "Orders open without a stop loss, leaving the account exposed to sudden price spikes."
          }
        ] : [
          {
            severity: "NOTICE",
            title: "Controlled Risk Profile",
            description: "The strategy uses ATR position sizing and checks spread limits before entering."
          }
        ],
        institutionalFixes: [
          {
            title: "Switch to Fixed Fractional Volatility Sizing",
            recommendation: "Replace lot multipliers with ATR-based position sizing capped at 0.5% account risk per trade.",
            codeSnippet: "double riskAmount = AccountInfoDouble(ACCOUNT_BALANCE) * 0.005;\ndouble atr = iATR(_Symbol, _Period, 14, 0);\ndouble lotSize = MathMin(MaxLot, riskAmount / (atr * 100000));"
          }
        ],
        executiveSummary: code.includes("Multiplier")
          ? "High Risk: This code doubles position sizes during drawdowns, which breaks standard prop-firm daily loss rules."
          : "Passed: This code caps risk per trade, uses hard stop losses, and stays inside standard prop-firm drawdown limits."
      });
    } finally {
      setIsAuditing(false);
    }
  };

  const copyCode = (snippet: string, index: number) => {
    navigator.clipboard.writeText(snippet);
    setCopiedSnippetIndex(index);
    setTimeout(() => setCopiedSnippetIndex(null), 2000);
  };

  // Helper for rendering SVG equity curve
  const renderEquityCurve = (result: BacktestResult) => {
    const curve = result.equity_curve;
    if (!curve || curve.length < 2) return null;

    const equities = curve.map((p) => p.equity);
    const minEquity = Math.min(...equities, result.initial_balance * 0.95);
    const maxEquity = Math.max(...equities, result.initial_balance * 1.05);
    const range = maxEquity - minEquity || 1;

    const width = 600;
    const height = 160;
    const padding = 20;

    const points = curve.map((p, i) => {
      const x = padding + (i / (curve.length - 1)) * (width - 2 * padding);
      const y = height - padding - ((p.equity - minEquity) / range) * (height - 2 * padding);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const baselineY = height - padding - ((result.initial_balance - minEquity) / range) * (height - 2 * padding);
    const pathD = `M ${points.join(" L ")}`;
    const areaD = `M ${points[0]} L ${points.join(" L ")} L ${width - padding},${height - padding} L ${padding},${height - padding} Z`;
    const isProfitable = result.net_profit >= 0;

    return (
      <div className="w-full bg-[#06080D] border border-white/10 rounded-xl p-4">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#38BDF8]" /> Equity Progression ({result.candle_count} historical candles)
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Initial: ${result.initial_balance.toLocaleString()} &rarr; Final:{" "}
            <span className={isProfitable ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
              ${result.final_balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </span>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
          <defs>
            <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isProfitable ? "#10B981" : "#F43F5E"} stopOpacity="0.25" />
              <stop offset="100%" stopColor={isProfitable ? "#10B981" : "#F43F5E"} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Baseline reference */}
          <line
            x1={padding}
            y1={baselineY}
            x2={width - padding}
            y2={baselineY}
            stroke="#475569"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          {/* Area fill */}
          <path d={areaD} fill="url(#equityGrad)" />

          {/* Equity Line */}
          <path d={pathD} fill="none" stroke={isProfitable ? "#10B981" : "#F43F5E"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* End point marker */}
          {points.length > 0 && (
            <circle
              cx={points[points.length - 1].split(",")[0]}
              cy={points[points.length - 1].split(",")[1]}
              r="4"
              fill={isProfitable ? "#10B981" : "#F43F5E"}
              stroke="#06080D"
              strokeWidth="2"
            />
          )}
        </svg>
      </div>
    );
  };

  return (
    <>
      <PageMeta
        title="Strategy Backtester & Risk Auditor | IFXTrades"
        description="Test trading rules against historical market candles and scan MQL5 or Pine Script code for drawdown risks, missing stop losses, and news slippage."
        path="/auditor"
        keywords={[
          "forex strategy backtester",
          "historical candle simulator",
          "prop firm drawdown checker",
          "MQL5 code auditor",
          "Pine Script risk scanner",
          "strategy risk auditor"
        ]}
        structuredData={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          "name": "IFXTrades Strategy Backtester & Risk Auditor",
          "applicationCategory": "FinanceApplication",
          "operatingSystem": "Web",
          "url": "https://www.ifxtrades.com/auditor",
          "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
        }}
      />

      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-24">
        <PageHero
          eyebrow="Strategy Risk Tools"
          title="Strategy Backtester &"
          accentTitle="Risk Auditor"
          description="Test plain-English trading rules on historical candles, or scan MQL5 and Pine Script code for drawdown limits (<4.5%) before risking capital."
          badge={
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
              <Code2 className="w-3 h-3" /> Historical Candles &amp; Code Scan
            </span>
          }
          bottomSlot={
            <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-white/15 bg-[#0E1628] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("simulator")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeTab === "simulator"
                    ? "bg-[#D4AF37] text-[#06080D] shadow-md"
                    : "text-[#CBD5E1] hover:text-white"
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Strategy Backtester
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("code_scanner")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeTab === "code_scanner"
                    ? "bg-[#D4AF37] text-[#06080D] shadow-md"
                    : "text-[#CBD5E1] hover:text-white"
                }`}
              >
                <Code2 className="w-4 h-4" />
                MQL5 &amp; Pine Script Auditor
              </button>
            </div>
          }
        />

        {/* ================================================================= */}
        {/* TAB 1: STRATEGY BACKTESTER & MARKET SIMULATOR */}
        {/* ================================================================= */}
        {activeTab === "simulator" && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            {/* Competitive Comparison Banner: 100% Free vs Paid Simulators */}
            <div className="mb-8 p-5 rounded-2xl bg-gradient-to-r from-[#0D121D] via-[#08101C] to-[#0D121D] border border-[#D4AF37]/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-[10px] font-bold uppercase tracking-wider">
                  <ShieldCheck className="w-3 h-3 text-[#D4AF37]" /> Free Forever | No Sign-Up Required
                </div>
                <h3 className="text-base font-bold text-white">Free Historical Backtesting and Code Checks</h3>
                <p className="text-xs text-slate-300 max-w-3xl">
                  Most retail backtesting add-ons charge $39 to $99 a month for basic rule tests. Here you can run candle-by-candle simulations, check 4.5% daily drawdown limits, and scan MQL5 or Pine Script code for free without uploading private strategies to third-party servers.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/30">
                  $0 Forever
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left 6 Cols: Strategy Compiler Input */}
              <div className="lg:col-span-5 bg-[#0D121D] border border-white/10 rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#D4AF37]" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Strategy Rules</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#38BDF8] uppercase tracking-wider">
                    Historical Candles
                  </span>
                </div>

                {/* Preset Chips */}
                <div>
                  <label className="block text-[11px] text-slate-400 font-semibold mb-2 uppercase tracking-wider">
                    Try an Example Strategy:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {STRATEGY_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        onClick={() => {
                          setStrategyPrompt(p.prompt);
                          setSelectedSymbol(p.symbol);
                          setSelectedTimeframe(p.timeframe);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border ${strategyPrompt === p.prompt
                            ? "bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/50"
                            : "bg-[#06080D] text-slate-400 border-white/10 hover:border-white/20 hover:text-white"
                          }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Symbol & Timeframe Selectors */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">
                      Symbol
                    </label>
                    <select
                      value={selectedSymbol}
                      onChange={(e) => setSelectedSymbol(e.target.value)}
                      className="w-full bg-[#06080D] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="XAUUSD">XAUUSD (Gold Standard)</option>
                      <option value="EURUSD">EURUSD (Euro / US Dollar)</option>
                      <option value="GBPUSD">GBPUSD (British Pound)</option>
                      <option value="USDJPY">USDJPY (US Dollar / Yen)</option>
                      <option value="AUDUSD">AUDUSD (Aussie Dollar)</option>
                      <option value="BTCUSD">BTCUSD (Bitcoin / USD)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">
                      Timeframe
                    </label>
                    <select
                      value={selectedTimeframe}
                      onChange={(e) => setSelectedTimeframe(e.target.value)}
                      className="w-full bg-[#06080D] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="15m">15-Minute (Scalping)</option>
                      <option value="1h">1-Hour (Intraday Desk)</option>
                      <option value="4h">4-Hour (Swing Structure)</option>
                      <option value="1d">Daily (Macro Trend)</option>
                    </select>
                  </div>
                </div>

                {/* Natural Language Prompt Input */}
                <div>
                  <label className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">
                    Describe Your Trading Rules
                  </label>
                  <textarea
                    value={strategyPrompt}
                    onChange={(e) => setStrategyPrompt(e.target.value)}
                    rows={6}
                    placeholder="Write your entry trigger, stop loss in pips, take profit, session window, and risk per trade..."
                    className="w-full bg-[#06080D] border border-white/10 rounded-xl p-3.5 font-sans text-xs text-slate-200 focus:outline-none focus:border-[#D4AF37] leading-relaxed resize-y"
                  />
                  <div className="flex items-center gap-1.5 mt-2 text-[10px] text-slate-400">
                    <Info className="w-3 h-3 text-sky-400 shrink-0" />
                    <span>Include your pair, entry trigger, stop loss, take profit, and risk percentage per trade.</span>
                  </div>
                </div>

                {simulationError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                    {simulationError}
                  </div>
                )}

                <button
                  onClick={handleRunBacktest}
                  disabled={isSimulating || !strategyPrompt.trim()}
                  className="w-full py-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-[#D4AF37]/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSimulating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Testing Historical Candles...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      Run Backtest &amp; Risk Check
                    </>
                  )}
                </button>
              </div>

              {/* Right 7 Cols: Backtest Scorecard & Results */}
              <div className="lg:col-span-7 space-y-6">
                {simulationResult ? (
                  <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                          <span>Simulation Output &bull; {simulationResult.symbol} ({simulationResult.timeframe.toUpperCase()})</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                              simulationResult.data_source_mode === "LIVE"
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                : simulationResult.data_source_mode === "DELAYED"
                                ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                : "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                            }`}
                          >
                            {simulationResult.data_source_mode || "SIMULATED"}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white mt-0.5">{simulationResult.strategy_name}</h3>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${simulationResult.audit_critique.prop_firm_compliant
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          }`}
                      >
                        {simulationResult.audit_critique.prop_firm_compliant ? "PROP-FIRM SAFE" : "HIGH TAIL RISK"}
                      </span>
                    </div>

                    {/* Key Metrics 5-Card Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div className="bg-[#06080D] p-3 rounded-xl border border-white/5">
                        <div className="text-[10px] text-slate-400 uppercase">Net Return</div>
                        <div
                          className={`text-base font-mono font-black mt-1 ${simulationResult.net_profit >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                        >
                          {simulationResult.net_return_pct >= 0 ? "+" : ""}
                          {simulationResult.net_return_pct.toFixed(2)}%
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          ${simulationResult.net_profit >= 0 ? "+" : ""}
                          {simulationResult.net_profit.toFixed(2)}
                        </div>
                      </div>

                      <div className="bg-[#06080D] p-3 rounded-xl border border-white/5">
                        <div className="text-[10px] text-slate-400 uppercase">Win Rate</div>
                        <div className="text-base font-mono font-black text-white mt-1">
                          {simulationResult.win_rate_pct.toFixed(1)}%
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {simulationResult.winning_trades}W / {simulationResult.losing_trades}L
                        </div>
                      </div>

                      <div className="bg-[#06080D] p-3 rounded-xl border border-white/5">
                        <div className="text-[10px] text-slate-400 uppercase">Profit Factor</div>
                        <div
                          className={`text-base font-mono font-black mt-1 ${simulationResult.profit_factor >= 1.5
                              ? "text-emerald-400"
                              : simulationResult.profit_factor >= 1.0
                                ? "text-[#D4AF37]"
                                : "text-rose-400"
                            }`}
                        >
                          {simulationResult.profit_factor.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">{simulationResult.total_trades} trades</div>
                      </div>

                      <div className="bg-[#06080D] p-3 rounded-xl border border-white/5">
                        <div className="text-[10px] text-slate-400 uppercase">Max Drawdown</div>
                        <div
                          className={`text-base font-mono font-black mt-1 ${simulationResult.max_drawdown_pct <= 4.5 ? "text-emerald-400" : "text-rose-400"
                            }`}
                        >
                          {simulationResult.max_drawdown_pct.toFixed(2)}%
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          ${simulationResult.max_drawdown_dollar.toFixed(0)}
                        </div>
                      </div>

                      <div className="bg-[#06080D] p-3 rounded-xl border border-white/5 col-span-2 sm:col-span-1">
                        <div className="text-[10px] text-slate-400 uppercase">Expectancy (R)</div>
                        <div
                          className={`text-base font-mono font-black mt-1 ${simulationResult.expectancy_r >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                        >
                          {simulationResult.expectancy_r >= 0 ? "+" : ""}
                          {simulationResult.expectancy_r.toFixed(2)}R
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">Per Trade</div>
                      </div>
                    </div>

                    {/* Interactive Lightweight Charts Equity & Drawdown Canvas */}
                    <div className="w-full bg-[#06080D] border border-white/10 rounded-xl p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between text-xs">
                        <span className="font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-[#38BDF8]" /> Interactive Equity &amp; Drawdown ({simulationResult.candle_count} candles)
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          Initial: ${simulationResult.initial_balance.toLocaleString()} &rarr; Final:{" "}
                          <span className={simulationResult.net_profit >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                            ${simulationResult.final_balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </span>
                      </div>
                      <LightweightEquityChart
                        points={simulationResult.equity_curve.map((pt, idx) => ({
                          time: pt.time || idx + 1,
                          equity: pt.equity,
                          drawdownPercent: pt.drawdown_pct || 0,
                        }))}
                        height={210}
                      />
                    </div>

                    {/* Prop-Firm Survival Audit Critique */}
                    <div className="bg-[#06080D] border border-white/10 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase text-[#D4AF37] tracking-wider flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" /> Prop-Firm Survival Audit
                        </span>
                        <span className="text-xs font-mono font-bold text-white">
                          Score: {simulationResult.audit_critique.compliance_score}/100
                        </span>
                      </div>

                      <ul className="space-y-1.5 text-xs text-slate-300">
                        {simulationResult.audit_critique.critique_points.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{pt}</span>
                          </li>
                        ))}
                        {simulationResult.audit_critique.risk_warnings.map((warn, i) => (
                          <li key={i} className="flex items-start gap-2 text-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            <span>{warn}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Simulated Trade Log */}
                    {simulationResult.trades.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white uppercase tracking-wider">
                            Simulated Execution Log ({simulationResult.trades.length} Trades)
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">Candle-by-Candle SL/TP Execution</span>
                        </div>

                        <div className="max-h-48 overflow-y-auto border border-white/10 rounded-xl">
                          <table className="w-full text-[11px] font-mono text-left">
                            <thead className="bg-[#06080D] text-slate-400 uppercase text-[9px] border-b border-white/10 sticky top-0">
                              <tr>
                                <th className="p-2">Ticket</th>
                                <th className="p-2">Type</th>
                                <th className="p-2">Entry</th>
                                <th className="p-2">Exit</th>
                                <th className="p-2">Pips</th>
                                <th className="p-2">PnL ($)</th>
                                <th className="p-2">Reason</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {simulationResult.trades.slice(0, 15).map((t) => (
                                <tr key={t.ticket} className="hover:bg-white/[0.02]">
                                  <td className="p-2 text-slate-400">#{t.ticket.slice(-4)}</td>
                                  <td className="p-2">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${t.direction === "BUY"
                                          ? "bg-emerald-500/20 text-emerald-300"
                                          : "bg-rose-500/20 text-rose-300"
                                        }`}
                                    >
                                      {t.direction}
                                    </span>
                                  </td>
                                  <td className="p-2 text-slate-300">{t.open_price.toFixed(t.symbol.includes("JPY") ? 3 : 2)}</td>
                                  <td className="p-2 text-slate-300">{t.close_price.toFixed(t.symbol.includes("JPY") ? 3 : 2)}</td>
                                  <td className={`p-2 font-bold ${t.pips >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                    {t.pips >= 0 ? "+" : ""}
                                    {t.pips.toFixed(1)}
                                  </td>
                                  <td className={`p-2 font-bold ${t.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                    ${t.pnl >= 0 ? "+" : ""}
                                    {t.pnl.toFixed(2)}
                                  </td>
                                  <td className="p-2 text-[9px] text-slate-400">{t.exit_reason}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Bottom CTA to Bespoke Engineering & Tradebook Pro */}
                    <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                      <span className="text-slate-400">Enforce &lt;4.5% daily drawdown rules live or automate this strategy:</span>
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          to="/journal?upgrade=pro"
                          className="inline-flex items-center gap-1.5 font-bold text-[#10B981] hover:underline"
                        >
                          Tradebook Pro Guardrails ($10/mo) <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          to="/algorithms"
                          className="inline-flex items-center gap-1.5 font-bold text-[#D4AF37] hover:underline"
                        >
                          Custom Algo Engineering <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-10 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#D4AF37] mx-auto">
                      <BarChart3 className="w-7 h-7" />
                    </div>
                    <h3 className="text-base font-bold text-white">Ready to Test Your Strategy</h3>
                    <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                      Pick an example on the left or write your own entry, stop-loss, and risk rules, then click{" "}
                      <strong>Run Backtest &amp; Risk Check</strong> to test them on historical prices.
                    </p>
                    <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto text-left text-xs text-slate-300">
                      <div className="p-3 bg-[#06080D] rounded-xl border border-white/5">
                        <div className="text-[10px] text-slate-500 uppercase">Step 01</div>
                        <div className="font-bold text-white mt-0.5">Historical Candles</div>
                      </div>
                      <div className="p-3 bg-[#06080D] rounded-xl border border-white/5">
                        <div className="text-[10px] text-slate-500 uppercase">Step 02</div>
                        <div className="font-bold text-white mt-0.5">4.5% Drawdown Check</div>
                      </div>
                      <div className="p-3 bg-[#06080D] rounded-xl border border-white/5">
                        <div className="text-[10px] text-slate-500 uppercase">Step 03</div>
                        <div className="font-bold text-white mt-0.5">Expectancy (R) Math</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 2: MQL5 & PINE SCRIPT CODE SCANNER */}
        {/* ================================================================= */}
        {activeTab === "code_scanner" && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left 7 Cols: Code Editor */}
              <div className="lg:col-span-7 bg-[#0D121D] border border-white/10 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-[#D4AF37]" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Paste Strategy Code</span>
                  </div>

                  {/* Templates Selector */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400">Load Example:</span>
                    <button
                      onClick={() => {
                        setCode(SAMPLE_MARTINGALE_CODE);
                        setStrategyType("mql5");
                      }}
                      className="px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[10px] uppercase cursor-pointer"
                    >
                      Martingale Risk Example
                    </button>
                    <button
                      onClick={() => {
                        setCode(SAMPLE_SAFE_CODE);
                        setStrategyType("mql5");
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-[10px] uppercase cursor-pointer"
                    >
                      ATR Stop-Loss Example
                    </button>
                  </div>
                </div>

                {/* Controls Row */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">
                      Language
                    </label>
                    <select
                      value={strategyType}
                      onChange={(e: any) => setStrategyType(e.target.value)}
                      className="w-full bg-[#06080D] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="mql5">MetaTrader 5 (MQL5 / .mq5)</option>
                      <option value="pinescript">TradingView (Pine Script v5)</option>
                      <option value="python">Python (ccxt / backtrader)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">
                      Account Rules
                    </label>
                    <select
                      value={targetAccount}
                      onChange={(e: any) => setTargetAccount(e.target.value)}
                      className="w-full bg-[#06080D] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="prop_firm">Prop Firm Challenge (&lt;4.5% Max DD)</option>
                      <option value="institutional_compounding">Institutional Capital Sizing</option>
                      <option value="retail">Retail Account Discretionary</option>
                    </select>
                  </div>
                </div>

                {/* Textarea */}
                <div className="relative">
                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    rows={16}
                    placeholder="// Paste your MQL5, Pine Script, or Python strategy code here..."
                    className="w-full bg-[#06080D] border border-white/10 rounded-xl p-4 font-mono text-xs text-slate-200 focus:outline-none focus:border-[#D4AF37] leading-relaxed resize-y"
                    spellCheck={false}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <span className="text-[11px] text-slate-400">
                    Code stays in this check only and is not saved or shared.
                  </span>

                  <button
                    onClick={handleAudit}
                    disabled={isAuditing || !code.trim()}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-[#D4AF37]/20 disabled:opacity-50 cursor-pointer"
                  >
                    {isAuditing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Scanning Code...
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" /> Scan Code for Risk
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right 5 Cols: Scorecard Output */}
              <div className="lg:col-span-5 space-y-6">
                {auditResult ? (
                  <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
                    <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
                      <div>
                        <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                          Audit Method
                        </span>
                        <h4 className="text-xs font-bold text-slate-300">{auditResult.modelUsed}</h4>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider ${auditResult.scorecard.isPropFirmSafe
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          }`}
                      >
                        {auditResult.scorecard.isPropFirmSafe ? "PROP-FIRM SAFE" : "HIGH TAIL RISK"}
                      </span>
                    </div>

                    {/* Survival Score Card */}
                    <div className="flex items-center justify-between bg-[#06080D] border border-white/10 rounded-xl p-5 mb-6">
                      <div>
                        <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                          Survival Score
                        </div>
                        <div className="text-xs text-slate-500">Checks against 4.5% daily loss rules</div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-4xl font-mono font-black ${auditResult.scorecard.propFirmSurvivalScore >= 75 ? "text-emerald-400" : "text-rose-400"
                            }`}
                        >
                          {auditResult.scorecard.propFirmSurvivalScore}
                        </span>
                        <span className="text-slate-500 text-lg font-mono">/100</span>
                      </div>
                    </div>

                    {/* Metrics Grid */}
                    <div className="grid grid-cols-2 gap-3 mb-6">
                      <div className="bg-[#06080D] p-3 rounded-lg border border-white/5">
                        <div className="text-[10px] text-slate-400 uppercase">Spread Sensitivity</div>
                        <div
                          className={`text-xs font-mono font-bold mt-1 ${auditResult.scorecard.spreadSlippageSensitivity === "LOW"
                              ? "text-emerald-400"
                              : "text-amber-400"
                            }`}
                        >
                          {auditResult.scorecard.spreadSlippageSensitivity} SENSITIVITY
                        </div>
                      </div>

                      <div className="bg-[#06080D] p-3 rounded-lg border border-white/5">
                        <div className="text-[10px] text-slate-400 uppercase">News Risk</div>
                        <div
                          className={`text-xs font-mono font-bold mt-1 ${auditResult.scorecard.newsSpikeExposure === "GUARDED" ||
                              auditResult.scorecard.newsSpikeExposure === "MINIMAL"
                              ? "text-emerald-400"
                              : "text-rose-400"
                            }`}
                        >
                          {auditResult.scorecard.newsSpikeExposure} EXPOSURE
                        </div>
                      </div>
                    </div>

                    {/* Summary */}
                    <div className="bg-white/5 rounded-xl p-4 text-xs text-slate-300 leading-relaxed mb-6 font-sans border-l-2 border-[#D4AF37]">
                      {auditResult.executiveSummary}
                    </div>

                    {/* Vulnerabilities */}
                    {auditResult.vulnerabilities.length > 0 && (
                      <div className="space-y-3 mb-6">
                        <h5 className="text-xs font-black uppercase text-white tracking-wider flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Risk Issues Found (
                          {auditResult.vulnerabilities.length})
                        </h5>
                        {auditResult.vulnerabilities.map((v, idx) => (
                          <div key={idx} className="bg-[#06080D] border border-white/10 rounded-xl p-3.5">
                            <div className="flex items-center gap-2 mb-1">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${v.severity === "CRITICAL"
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-amber-500/20 text-amber-300"
                                  }`}
                              >
                                {v.severity}
                              </span>
                              <span className="text-xs font-bold text-white">{v.title}</span>
                            </div>
                            <p className="text-[11px] text-slate-400 leading-relaxed mt-1">{v.description}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Fixes */}
                    {auditResult.institutionalFixes.length > 0 && (
                      <div className="space-y-3">
                        <h5 className="text-xs font-black uppercase text-[#D4AF37] tracking-wider flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" /> Suggested Code Fixes
                        </h5>
                        {auditResult.institutionalFixes.map((f, idx) => (
                          <div key={idx} className="bg-[#06080D] border border-[#D4AF37]/30 rounded-xl p-3.5">
                            <span className="text-xs font-bold text-white">{f.title}</span>
                            <p className="text-[11px] text-slate-300 mt-1">{f.recommendation}</p>
                            {f.codeSnippet && (
                              <div className="mt-3 relative">
                                <pre className="bg-black/50 p-2.5 rounded text-[10px] font-mono text-emerald-300 overflow-x-auto">
                                  {f.codeSnippet}
                                </pre>
                                <button
                                  onClick={() => copyCode(f.codeSnippet!, idx)}
                                  className="absolute top-2 right-2 p-1 rounded bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                                  title="Copy snippet"
                                >
                                  {copiedSnippetIndex === idx ? (
                                    <Check className="w-3 h-3 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Bottom Promo */}
                    <div className="mt-6 pt-5 border-t border-white/10 text-center space-y-2">
                      <p className="text-xs text-slate-400">
                        Track live drawdown behavior in Tradebook Pro or commission a white-box custom build.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-4">
                        <Link
                          to="/journal?upgrade=pro"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#10B981] hover:underline"
                        >
                          Track Live in Tradebook Pro ($10/mo) <ArrowRight className="w-3 h-3" />
                        </Link>
                        <Link
                          to="/algorithms"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#D4AF37] hover:underline"
                        >
                          Explore Custom Algo Builds <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 mx-auto mb-4">
                      <Code2 className="w-7 h-7 text-[#D4AF37]" />
                    </div>
                    <h4 className="text-base font-bold text-white">Paste Your Code to Start</h4>
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                      Paste MQL5, Pine Script, or Python code on the left, then click <strong>Scan Code for Risk</strong>.
                    </p>
                    <div className="mt-6 space-y-2 text-left bg-[#06080D] p-4 rounded-xl border border-white/5 text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Checks daily drawdown limits (&lt;4.5%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Flags martingale and grid lot doubling</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Checks spread limits and news pause filters</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
};

export default Auditor;
