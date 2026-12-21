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
  ArrowRight,
  Activity,
  BarChart3,
  Info,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { ViralShareBar } from "../components/ui/ViralShareBar";
import { LightweightEquityChart } from "../components/charts/LightweightEquityChart";
import { StrategyAuditResponse } from "../../server-api/controllers/StrategyAuditorController";
import { BacktestResult } from "../utils/backtestEngine";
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
      const hasMultiplier = code.includes("Multiplier") || code.includes("* 2");
      setAuditResult({
        success: false,
        analysisStatus: "UNAVAILABLE",
        modelUsed: "UNAVAILABLE — Live audit service unreachable (static notice only)",
        scorecard: {
          propFirmSurvivalScore: null,
          isPropFirmSafe: hasMultiplier ? false : null,
          spreadSlippageSensitivity: code.includes("Spread") ? "LOW" : "HIGH",
          newsSpikeExposure: code.includes("News") ? "GUARDED" : "SEVERE",
          estimatedMaxDrawdown: "Insufficient evidence — run a historical simulation",
          detectedType: `${strategyType.toUpperCase()} Strategy`
        },
        vulnerabilities: hasMultiplier ? [
          {
            severity: "CRITICAL",
            title: "Potential Martingale Multiplier Keyword Detected",
            description: "Source contains a multiplier pattern ('Multiplier' or '* 2'). Connect the live auditor or run historical simulation before deploying."
          }
        ] : [
          {
            severity: "NOTICE",
            title: "Live Audit Service Unreachable (INSUFFICIENT_EVIDENCE)",
            description: "No safety score or drawdown estimate was computed because the backend audit service could not be reached. Retry when connected."
          }
        ],
        institutionalFixes: [
          {
            title: "Switch to Fixed Fractional Volatility Sizing",
            recommendation: "Replace lot multipliers with ATR-based position sizing capped at 0.5% account risk per trade.",
            codeSnippet: "double riskAmount = AccountInfoDouble(ACCOUNT_BALANCE) * 0.005;\ndouble atr = iATR(_Symbol, _Period, 14, 0);\ndouble lotSize = MathMin(MaxLot, riskAmount / (atr * 100000));"
          }
        ],
        executiveSummary: hasMultiplier
          ? "UNAVAILABLE (Offline keyword warning): Source contains multiplier keywords ('Multiplier' / '* 2'). Full static and simulation verification required."
          : "UNAVAILABLE: Live audit service could not be reached. No compliance score or drawdown estimate can be certified offline."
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

      <div className="min-h-screen bg-[#05070B] pb-24 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <PageHero
          eyebrow="Strategy Risk Tools"
          title="Strategy Backtester &"
          accentTitle="Risk Auditor"
          description="Test plain-English trading rules on historical candles, or scan MQL5 and Pine Script code for drawdown limits (<4.5%) before risking capital."
          badge={
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
              <Code2 className="h-3 w-3" aria-hidden="true" /> Historical Candles &amp; Code Scan
            </span>
          }
          bottomSlot={
            <div className="inline-flex flex-wrap gap-2 rounded-xl border border-white/[0.12] bg-[#0B101B] p-1 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white" role="tablist" aria-label="Auditor Modes">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "simulator"}
                onClick={() => setActiveTab("simulator")}
                className={`flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                  activeTab === "simulator"
                    ? "bg-[#D4AF37] text-[#05070B]"
                    : "text-[#CBD5E1] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                }`}
              >
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                Strategy Backtester
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "code_scanner"}
                onClick={() => setActiveTab("code_scanner")}
                className={`flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                  activeTab === "code_scanner"
                    ? "bg-[#D4AF37] text-[#05070B]"
                    : "text-[#CBD5E1] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                }`}
              >
                <Code2 className="h-4 w-4" aria-hidden="true" />
                MQL5 &amp; Pine Script Auditor
              </button>
            </div>
          }
        />

        {/* ================================================================= */}
        {/* TAB 1: STRATEGY BACKTESTER & MARKET SIMULATOR */}
        {/* ================================================================= */}
        {activeTab === "simulator" && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            {/* Competitive Comparison Banner: 100% Free vs Paid Simulators */}
            <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-5 md:flex-row md:items-center [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/15 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                  <ShieldCheck className="h-3 w-3 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" /> Free Forever | No Sign-Up Required
                </div>
                <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Free Historical Backtesting and Code Checks
                </h3>
                <p className="max-w-3xl text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Most retail backtesting add-ons charge $39 to $99 a month for basic rule tests. Here you can run candle-by-candle simulations, check 4.5% daily drawdown limits, and scan MQL5 or Pine Script code for free without uploading private strategies to third-party servers.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 font-mono text-xs">
                <span className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 font-bold text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                  $0 Forever
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              {/* Left 5 Cols: Strategy Compiler Input */}
              <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 lg:col-span-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Strategy Rules
                    </span>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                    Historical Candles
                  </span>
                </div>

                {/* Preset Chips */}
                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                    Try an Example Strategy:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {STRATEGY_PRESETS.map((p) => {
                      const active = strategyPrompt === p.prompt;
                      return (
                        <button
                          key={p.name}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setStrategyPrompt(p.prompt);
                            setSelectedSymbol(p.symbol);
                            setSelectedTimeframe(p.timeframe);
                          }}
                          className={`cursor-pointer rounded-lg border px-3 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                            active
                              ? "border-[#D4AF37]/50 bg-[#D4AF37]/20 text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-400 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                              : "border-white/[0.10] bg-[#05070B] text-[#9CA3AF] hover:border-white/25 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Symbol & Timeframe Selectors */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="auditor-symbol"
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600"
                    >
                      Symbol
                    </label>
                    <select
                      id="auditor-symbol"
                      value={selectedSymbol}
                      onChange={(e) => setSelectedSymbol(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-2 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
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
                    <label
                      htmlFor="auditor-timeframe"
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600"
                    >
                      Timeframe
                    </label>
                    <select
                      id="auditor-timeframe"
                      value={selectedTimeframe}
                      onChange={(e) => setSelectedTimeframe(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-2 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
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
                  <label
                    htmlFor="auditor-rules"
                    className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600"
                  >
                    Describe Your Trading Rules
                  </label>
                  <textarea
                    id="auditor-rules"
                    value={strategyPrompt}
                    onChange={(e) => setStrategyPrompt(e.target.value)}
                    rows={6}
                    placeholder="Write your entry trigger, stop loss in pips, take profit, session window, and risk per trade..."
                    className="w-full resize-y rounded-xl border border-white/[0.12] bg-[#05070B] p-4 font-sans text-xs leading-relaxed text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                  />
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                    <Info className="h-3.5 w-3.5 shrink-0 text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700" aria-hidden="true" />
                    <span>Include your pair, entry trigger, stop loss, take profit, and risk percentage per trade.</span>
                  </div>
                </div>

                {simulationError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-300 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                  >
                    {simulationError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleRunBacktest}
                  disabled={isSimulating || !strategyPrompt.trim()}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] py-3 text-xs font-black uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
                >
                  {isSimulating ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Testing Historical Candles...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      Run Backtest &amp; Risk Check
                    </>
                  )}
                </button>
              </div>

              {/* Right 7 Cols: Backtest Scorecard & Results */}
              <div className="space-y-6 lg:col-span-7">
                {simulationResult ? (
                  <div className="space-y-6 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-200">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          <span>Simulation Output · {simulationResult.symbol} ({simulationResult.timeframe.toUpperCase()})</span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                              simulationResult.data_source_mode === "LIVE"
                                ? "border-[#10B981]/30 bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                                : simulationResult.data_source_mode === "DELAYED"
                                ? "border-amber-500/30 bg-amber-500/15 text-amber-300 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800"
                                : "border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700"
                            }`}
                          >
                            {simulationResult.data_source_mode || "SIMULATED"}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                          {simulationResult.strategy_name}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-black uppercase tracking-wider ${
                          simulationResult.total_trades === 0
                            ? "border-amber-500/30 bg-amber-500/20 text-amber-300 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800"
                            : simulationResult.audit_critique.prop_firm_compliant
                              ? "border-[#10B981]/30 bg-[#10B981]/20 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                              : "border-rose-500/30 bg-rose-500/20 text-rose-300 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                        }`}
                      >
                        {simulationResult.total_trades === 0
                          ? "INSUFFICIENT EVIDENCE (0 TRADES)"
                          : simulationResult.audit_critique.prop_firm_compliant
                            ? "WITHIN 4.5% DD (SIMULATED)"
                            : "HIGH TAIL RISK"}
                      </span>
                    </div>

                    {/* Key Metrics 5-Card Grid */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Net Return</div>
                        <div
                          className={`mt-1 font-mono text-base font-black tabular-nums ${
                            simulationResult.net_profit >= 0
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                          }`}
                        >
                          {simulationResult.net_return_pct >= 0 ? "+" : ""}
                          {simulationResult.net_return_pct.toFixed(2)}%
                        </div>
                        <div className="font-mono text-[10px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                          ${simulationResult.net_profit >= 0 ? "+" : ""}
                          {simulationResult.net_profit.toFixed(2)}
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Win Rate</div>
                        <div className="mt-1 font-mono text-base font-black text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                          {simulationResult.win_rate_pct.toFixed(1)}%
                        </div>
                        <div className="font-mono text-[10px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                          {simulationResult.winning_trades}W / {simulationResult.losing_trades}L
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Profit Factor</div>
                        <div
                          className={`mt-1 font-mono text-base font-black tabular-nums ${
                            simulationResult.profit_factor >= 1.5
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              : simulationResult.profit_factor >= 1.0
                              ? "text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                          }`}
                        >
                          {simulationResult.profit_factor.toFixed(2)}
                        </div>
                        <div className="font-mono text-[10px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                          {simulationResult.total_trades} trades
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Max Drawdown</div>
                        <div
                          className={`mt-1 font-mono text-base font-black tabular-nums ${
                            simulationResult.max_drawdown_pct <= 4.5
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                          }`}
                        >
                          {simulationResult.max_drawdown_pct.toFixed(2)}%
                        </div>
                        <div className="font-mono text-[10px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                          ${simulationResult.max_drawdown_dollar.toFixed(0)}
                        </div>
                      </div>

                      <div className="col-span-2 rounded-xl border border-white/[0.08] bg-[#05070B] p-3 sm:col-span-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Expectancy (R)</div>
                        <div
                          className={`mt-1 font-mono text-base font-black tabular-nums ${
                            simulationResult.expectancy_r >= 0
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                          }`}
                        >
                          {simulationResult.expectancy_r >= 0 ? "+" : ""}
                          {simulationResult.expectancy_r.toFixed(2)}R
                        </div>
                        <div className="font-mono text-[10px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Per Trade</div>
                      </div>
                    </div>

                    {/* Interactive Lightweight Charts Equity & Drawdown Canvas */}
                    <div className="w-full space-y-3 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 font-mono uppercase tracking-wider text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                          <Activity className="h-3.5 w-3.5 text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700" aria-hidden="true" /> Interactive Equity &amp; Drawdown ({simulationResult.candle_count} candles)
                        </span>
                        <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                          Initial: ${simulationResult.initial_balance.toLocaleString()} &rarr; Final:{" "}
                          <span
                            className={
                              simulationResult.net_profit >= 0
                                ? "font-bold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                                : "font-bold text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                            }
                          >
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
                    <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Prop-Firm Survival Audit
                        </span>
                        <span className="font-mono text-xs font-bold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                          Score: {simulationResult.audit_critique.compliance_score}/100
                        </span>
                      </div>

                      <ul className="space-y-2 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        {simulationResult.audit_critique.critique_points.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                            <span>{pt}</span>
                          </li>
                        ))}
                        {simulationResult.audit_critique.risk_warnings.map((warn, i) => (
                          <li key={i} className="flex items-start gap-2 text-rose-300 [[data-theme=pearl]_&]:text-rose-800">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400 [[data-theme=pearl]_&]:text-rose-700" aria-hidden="true" />
                            <span>{warn}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Simulated Trade Log */}
                    {simulationResult.trades.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            Simulated Execution Log ({simulationResult.trades.length} Trades)
                          </span>
                          <span className="font-mono text-[10px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                            Candle-by-Candle SL/TP Execution
                          </span>
                        </div>

                        <div className="max-h-48 overflow-y-auto rounded-xl border border-white/[0.08] [[data-theme=pearl]_&]:border-slate-200">
                          <table className="w-full text-left font-mono text-[11px] tabular-nums">
                            <thead className="sticky top-0 border-b border-white/[0.08] bg-[#05070B] text-[9px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-600">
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
                            <tbody className="divide-y divide-white/[0.08] [[data-theme=pearl]_&]:divide-slate-200">
                              {simulationResult.trades.slice(0, 15).map((t) => (
                                <tr key={t.ticket} className="transition-colors hover:bg-white/[0.02] [[data-theme=pearl]_&]:hover:bg-slate-50">
                                  <td className="p-2 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">#{t.ticket.slice(-4)}</td>
                                  <td className="p-2">
                                    <span
                                      className={`rounded px-2 py-0.5 text-[9px] font-bold ${
                                        t.direction === "BUY"
                                          ? "bg-[#10B981]/20 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                                          : "bg-rose-500/20 text-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                                      }`}
                                    >
                                      {t.direction}
                                    </span>
                                  </td>
                                  <td className="p-2 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{t.open_price.toFixed(t.symbol.includes("JPY") ? 3 : 2)}</td>
                                  <td className="p-2 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{t.close_price.toFixed(t.symbol.includes("JPY") ? 3 : 2)}</td>
                                  <td className={`p-2 font-bold ${t.pips >= 0 ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"}`}>
                                    {t.pips >= 0 ? "+" : ""}
                                    {t.pips.toFixed(1)}
                                  </td>
                                  <td className={`p-2 font-bold ${t.pnl >= 0 ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"}`}>
                                    ${t.pnl >= 0 ? "+" : ""}
                                    {t.pnl.toFixed(2)}
                                  </td>
                                  <td className="p-2 text-[9px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">{t.exit_reason}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Bottom CTA to Bespoke Engineering & Tradebook Pro */}
                    <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs sm:flex-row [[data-theme=pearl]_&]:border-slate-200">
                      <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        Enforce &lt;4.5% daily drawdown rules live or automate this strategy:
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          to="/journal?upgrade=pro"
                          className="inline-flex items-center gap-2 rounded-md px-1 font-bold text-[#10B981] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        >
                          Tradebook Pro Guardrails ($10/mo) <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <Link
                          to="/algorithms"
                          className="inline-flex items-center gap-2 rounded-md px-1 font-bold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                        >
                          Custom Algo Engineering <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-10 text-center [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/5 text-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                      <BarChart3 className="h-7 w-7" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Ready to Test Your Strategy
                    </h3>
                    <p className="mx-auto max-w-md text-xs leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Pick an example on the left or write your own entry, stop-loss, and risk rules, then click{" "}
                      <strong className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Run Backtest &amp; Risk Check</strong> to test them on historical prices.
                    </p>
                    <div className="mx-auto grid max-w-lg grid-cols-1 gap-3 pt-4 text-left text-xs text-[#D1D5DB] sm:grid-cols-3 [[data-theme=pearl]_&]:text-slate-700">
                      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Step 1</div>
                        <div className="mt-1 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Historical Candles</div>
                      </div>
                      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Step 2</div>
                        <div className="mt-1 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">4.5% Drawdown Check</div>
                      </div>
                      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Step 3</div>
                        <div className="mt-1 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Expectancy (R) Math</div>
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
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              {/* Left 7 Cols: Code Editor */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 lg:col-span-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Paste Strategy Code
                    </span>
                  </div>

                  {/* Templates Selector */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Load Example:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCode(SAMPLE_MARTINGALE_CODE);
                        setStrategyType("mql5");
                      }}
                      className="cursor-pointer rounded border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[10px] font-bold uppercase text-rose-300 transition-colors hover:bg-rose-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                    >
                      Martingale Risk Example
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCode(SAMPLE_SAFE_CODE);
                        setStrategyType("mql5");
                      }}
                      className="cursor-pointer rounded border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[10px] font-bold uppercase text-[#10B981] transition-colors hover:bg-[#10B981]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                    >
                      ATR Stop-Loss Example
                    </button>
                  </div>
                </div>

                {/* Controls Row */}
                <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auditor-language"
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600"
                    >
                      Language
                    </label>
                    <select
                      id="auditor-language"
                      value={strategyType}
                      onChange={(e) => setStrategyType(e.target.value as "mql5" | "pinescript" | "python")}
                      className="min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-2 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                    >
                      <option value="mql5">MetaTrader 5 (MQL5 / .mq5)</option>
                      <option value="pinescript">TradingView (Pine Script v5)</option>
                      <option value="python">Python (ccxt / backtrader)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="auditor-account"
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600"
                    >
                      Account Rules
                    </label>
                    <select
                      id="auditor-account"
                      value={targetAccount}
                      onChange={(e) =>
                        setTargetAccount(e.target.value as "prop_firm" | "institutional_compounding" | "retail")
                      }
                      className="min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-2 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                    >
                      <option value="prop_firm">Prop Firm Challenge (&lt;4.5% Max DD)</option>
                      <option value="institutional_compounding">Institutional Capital Sizing</option>
                      <option value="retail">Retail Account Discretionary</option>
                    </select>
                  </div>
                </div>

                {/* Textarea */}
                <div className="relative">
                  <label htmlFor="auditor-code-input" className="sr-only">
                    Strategy Source Code
                  </label>
                  <textarea
                    id="auditor-code-input"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    rows={16}
                    placeholder="// Paste your MQL5, Pine Script, or Python strategy code here..."
                    className="w-full resize-y rounded-xl border border-white/[0.12] bg-[#05070B] p-4 font-mono text-xs leading-relaxed text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                    spellCheck={false}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <span className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                    Code stays in this check only and is not saved or shared.
                  </span>

                  <button
                    type="button"
                    onClick={handleAudit}
                    disabled={isAuditing || !code.trim()}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-black uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
                  >
                    {isAuditing ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> Scanning Code...
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4" aria-hidden="true" /> Scan Code for Risk
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right 5 Cols: Scorecard Output */}
              <div className="space-y-6 lg:col-span-5">
                {auditResult ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                    <div className="mb-5 flex items-center justify-between border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-200">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          Audit Method
                        </span>
                        <h4 className="text-xs font-bold text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-800">
                          {auditResult.modelUsed}
                        </h4>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-black uppercase tracking-wider ${
                          auditResult.scorecard.isPropFirmSafe === false
                            ? "border-rose-500/30 bg-rose-500/20 text-rose-300 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                            : "border-amber-500/30 bg-amber-500/20 text-amber-300 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800"
                        }`}
                      >
                        {auditResult.analysisStatus === "UNAVAILABLE"
                          ? "UNAVAILABLE"
                          : auditResult.scorecard.isPropFirmSafe === false
                            ? "RISK DETECTED"
                            : auditResult.analysisStatus === "PARTIAL_COVERAGE"
                              ? "PARTIAL COVERAGE"
                              : "STATIC ANALYSIS ONLY"}
                      </span>
                    </div>

                    {/* Coverage & Secret Redaction Disclosures */}
                    {(auditResult.coverage || (auditResult.redactionsApplied ?? 0) > 0) && (
                      <div className="mb-4 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                        {auditResult.coverage && (
                          <span className="rounded-lg border border-white/10 bg-[#05070B] px-2.5 py-1 tabular-nums [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                            Coverage: {auditResult.coverage.analyzedChars}/{auditResult.coverage.totalChars} chars ({auditResult.coverage.coveragePct}%)
                            {auditResult.coverage.truncated ? " · Truncated" : ""}
                          </span>
                        )}
                        {(auditResult.redactionsApplied ?? 0) > 0 && (
                          <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                            {auditResult.redactionsApplied} secret(s) redacted before analysis
                          </span>
                        )}
                      </div>
                    )}

                    {/* Survival Score Card */}
                    <div className="mb-6 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#05070B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          Survival Score
                        </div>
                        <div className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          {auditResult.scorecard.propFirmSurvivalScore === null
                            ? "Not scored — requires historical simulation evidence"
                            : "Checks against 4.5% daily loss rules"}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        {auditResult.scorecard.propFirmSurvivalScore === null ? (
                          <span className="text-2xl font-black text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                            N/A
                          </span>
                        ) : (
                          <>
                            <span
                              className={`text-4xl font-black ${
                                auditResult.scorecard.propFirmSurvivalScore >= 75
                                  ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                                  : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                              }`}
                            >
                              {auditResult.scorecard.propFirmSurvivalScore}
                            </span>
                            <span className="text-lg text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">/100</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Metrics Grid */}
                    <div className="mb-6 grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          Spread Sensitivity
                        </div>
                        <div
                          className={`mt-1 font-mono text-xs font-bold ${
                            auditResult.scorecard.spreadSlippageSensitivity === "LOW"
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              : "text-amber-300 [[data-theme=pearl]_&]:text-amber-800"
                          }`}
                        >
                          {auditResult.scorecard.spreadSlippageSensitivity} SENSITIVITY
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          News Risk
                        </div>
                        <div
                          className={`mt-1 font-mono text-xs font-bold ${
                            auditResult.scorecard.newsSpikeExposure === "GUARDED" ||
                            auditResult.scorecard.newsSpikeExposure === "MINIMAL"
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                          }`}
                        >
                          {auditResult.scorecard.newsSpikeExposure} EXPOSURE
                        </div>
                      </div>
                    </div>

                    {/* Summary */}
                    <div className="mb-6 rounded-xl border border-[#D4AF37]/30 bg-[#05070B] p-4 font-sans text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50/50 [[data-theme=pearl]_&]:text-slate-700">
                      {auditResult.executiveSummary}
                    </div>

                    {/* Vulnerabilities */}
                    {auditResult.vulnerabilities.length > 0 && (
                      <div className="mb-6 space-y-3">
                        <h5 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400 [[data-theme=pearl]_&]:text-amber-700" aria-hidden="true" /> Risk Issues Found (
                          {auditResult.vulnerabilities.length})
                        </h5>
                        {auditResult.vulnerabilities.map((v, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                          >
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                                  v.severity === "CRITICAL"
                                    ? "bg-rose-500/20 text-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                                    : v.severity === "NOTICE"
                                      ? "bg-sky-500/20 text-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800"
                                      : "bg-amber-500/20 text-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800"
                                }`}
                              >
                                {v.severity}
                              </span>
                              {v.ruleId && (
                                <span className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#E6C25A] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-[#7C5806]">
                                  {v.ruleId}
                                </span>
                              )}
                              {typeof v.line === "number" && v.line > 0 && (
                                <span className="font-mono text-[10px] tabular-nums text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                                  Line {v.line}
                                </span>
                              )}
                              <span className="text-xs font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{v.title}</span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                              {v.description}
                            </p>
                            {v.evidence && (
                              <code className="mt-2 block overflow-x-auto rounded border border-white/10 bg-[#0B101B] px-2.5 py-1.5 font-mono text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800">
                                {v.evidence}
                              </code>
                            )}
                            {v.fix && (
                              <p className="mt-1.5 text-[11px] text-emerald-300 [[data-theme=pearl]_&]:text-emerald-800">
                                <strong>Fix:</strong> {v.fix}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Fixes */}
                    {auditResult.institutionalFixes.length > 0 && (
                      <div className="space-y-3">
                        <h5 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Suggested Code Fixes
                        </h5>
                        {auditResult.institutionalFixes.map((f, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#D4AF37]/30 bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-slate-50"
                          >
                            <span className="text-xs font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{f.title}</span>
                            <p className="mt-1 text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{f.recommendation}</p>
                            {f.codeSnippet && (
                              <div className="relative mt-3">
                                <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#0B101B] p-3 pr-9 font-mono text-[10px] text-[#10B981] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-emerald-800">
                                  {f.codeSnippet}
                                </pre>
                                <button
                                  type="button"
                                  onClick={() => copyCode(f.codeSnippet!, idx)}
                                  className="absolute top-2 right-2 cursor-pointer rounded bg-white/10 p-1 text-[#D1D5DB] transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:bg-slate-200 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-slate-300"
                                  title="Copy snippet"
                                  aria-label="Copy code snippet"
                                >
                                  {copiedSnippetIndex === idx ? (
                                    <Check className="h-3 w-3 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                                  ) : (
                                    <Copy className="h-3 w-3" aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Bottom Promo */}
                    <div className="mt-6 space-y-2 border-t border-white/[0.08] pt-5 text-center [[data-theme=pearl]_&]:border-slate-200">
                      <p className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        Track live drawdown behavior in Tradebook Pro or commission a white-box custom build.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-4">
                        <Link
                          to="/journal?upgrade=pro"
                          className="inline-flex items-center gap-1 rounded-md px-1 text-xs font-bold text-[#10B981] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        >
                          Track Live in Tradebook Pro ($10/mo) <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                        <Link
                          to="/algorithms"
                          className="inline-flex items-center gap-1 rounded-md px-1 text-xs font-bold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                        >
                          Explore Custom Algo Builds <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-8 text-center [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/5 text-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                      <Code2 className="h-7 w-7" aria-hidden="true" />
                    </div>
                    <h4 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Paste Your Code to Start
                    </h4>
                    <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Paste MQL5, Pine Script, or Python code on the left, then click{" "}
                      <strong className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Scan Code for Risk</strong>.
                    </p>
                    <div className="mt-6 space-y-2 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 text-left text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                        <span>Checks daily drawdown limits (&lt;4.5%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                        <span>Flags martingale and grid lot doubling</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                        <span>Checks spread limits and news pause filters</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Viral Share & Attribution Footer */}
        <section className="mx-auto max-w-7xl px-4 pt-2 sm:px-6 lg:px-8">
          <ViralShareBar
            badgeLabel="Share Risk Audit"
            title={
              activeTab === "simulator" && simulationResult
                ? `${selectedSymbol} (${selectedTimeframe}) Backtest & Prop Survival Check — Score ${simulationResult.audit_critique.compliance_score}/100`
                : activeTab === "code_scanner" && auditResult
                ? `${strategyType.toUpperCase()} Strategy Risk Audit — ${auditResult.scorecard.propFirmSurvivalScore === null ? (auditResult.analysisStatus || "STATIC_ANALYSIS") : `Score ${auditResult.scorecard.propFirmSurvivalScore}/100`}`
                : "Free Strategy Backtester & MQL5 / Pine Script Risk Auditor | IFXTrades"
            }
            summary="Test trading rules on historical candles and scan MQL5, Pine Script, or Python strategies for <4.5% daily drawdown compliance."
            path="/auditor"
          />
        </section>
      </div>
    </>
  );
};

export default Auditor;
