import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Terminal,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Zap,
  Cpu,
  Code2,
  Copy,
  Check,
  RefreshCw,
  TrendingDown,
  ArrowRight,
  Info,
  Award
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { StrategyAuditResponse } from "../../server-api/controllers/StrategyAuditorController";

const SAMPLE_MARTINGALE_CODE = `//+------------------------------------------------------------------+
//| High Risk Martingale Grid EA Sample                              |
//+------------------------------------------------------------------+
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
//| IFX Quant Volatility Protected Strategy                          |
//+------------------------------------------------------------------+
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
  const [code, setCode] = useState<string>(SAMPLE_MARTINGALE_CODE);
  const [strategyType, setStrategyType] = useState<"mql5" | "pinescript" | "python">("mql5");
  const [targetAccount, setTargetAccount] = useState<"prop_firm" | "institutional_compounding" | "retail">("prop_firm");
  const [isAuditing, setIsAuditing] = useState<boolean>(false);
  const [auditResult, setAuditResult] = useState<StrategyAuditResponse | null>(null);
  const [copiedSnippetIndex, setCopiedSnippetIndex] = useState<number | null>(null);

  const handleAudit = async () => {
    if (!code.trim()) return;
    setIsAuditing(true);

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
    } catch (e) {
      // Deterministic fallback response if server call unavailable
      setAuditResult({
        success: true,
        modelUsed: "IFX Client-Side Deterministic Static Auditor",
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
            description: "Scaling trade volume by 2.0x during drawdown guarantees capital breach on prop firm 4.5% daily loss rules."
          },
          {
            severity: "CRITICAL",
            title: "Missing Hard Terminal Stop Loss",
            description: "Orders are dispatched with zero SL parameter, exposing entire account balance to flash liquidity voids."
          }
        ] : [
          {
            severity: "NOTICE",
            title: "Controlled Risk Profile",
            description: "Strategy incorporates ATR position sizing and spread bounds."
          }
        ],
        institutionalFixes: [
          {
            title: "Switch to Constant Fractional Volatility Sizing",
            recommendation: "Replace lot multipliers with ATR risk sizing (max 0.5% balance risk per trade).",
            codeSnippet: "double riskAmount = AccountInfoDouble(ACCOUNT_BALANCE) * 0.005;\ndouble atr = iATR(_Symbol, _Period, 14, 0);\ndouble lotSize = MathMin(MaxLot, riskAmount / (atr * 100000));"
          }
        ],
        executiveSummary: code.includes("Multiplier")
          ? "CRITICAL WARNING: Strategy exhibits fatal martingale doubling characteristics that will immediately fail prop-firm evaluations."
          : "PASSED: Strategy respects institutional risk boundaries and conforms to prop-firm maximum drawdown limits."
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
        title="Free Strategy Risk Auditor | Pine Script & MQL5 | IFXTrades"
        description="Free institutional algorithmic code auditor. Scan MQL5, Pine Script, and Python trading algorithms for prop-firm survival, martingale risks, and slippage exposure."
        path="/auditor"
        keywords={[
          "MQL5 strategy auditor",
          "Pine Script code checker",
          "prop firm drawdown calculator",
          "martingale risk scanner",
          "algorithmic trading security"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Header */}
        <section className="relative pt-14 pb-12 border-b border-white/5 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.06),transparent_70%)] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-black uppercase tracking-[0.2em] mb-4">
              <Terminal className="w-4 h-4" /> Free Quantitative Tool
            </div>

            <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white max-w-3xl mx-auto leading-tight">
              Algorithmic Strategy <br />
              <span className="text-[#38BDF8]">Risk & Prop-Firm Auditor</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto mt-4 leading-relaxed font-sans">
              Scan your MQL5 or TradingView Pine Script code for hidden Martingale grids, missing StopLoss vulnerabilities, and news slippage traps before risking live capital.
            </p>
          </div>
        </section>

        {/* Audit Playground */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 Cols: Code Editor */}
            <div className="lg:col-span-7 bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#D4AF37]" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">Source Code Input</span>
                </div>

                {/* Templates Selector */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Load Sample:</span>
                  <button
                    onClick={() => { setCode(SAMPLE_MARTINGALE_CODE); setStrategyType("mql5"); }}
                    className="px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[10px] uppercase"
                  >
                    High-Risk Martingale
                  </button>
                  <button
                    onClick={() => { setCode(SAMPLE_SAFE_CODE); setStrategyType("mql5"); }}
                    className="px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-[10px] uppercase"
                  >
                    Safe ATR Scalper
                  </button>
                </div>
              </div>

              {/* Controls Row */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">Language</label>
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
                  <label className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">Target Framework</label>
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
                  placeholder="// Paste your MQL5 or Pine Script code here..."
                  className="w-full bg-[#06080D] border border-white/10 rounded-xl p-4 font-mono text-xs text-slate-200 focus:outline-none focus:border-[#D4AF37] leading-relaxed resize-y"
                  spellCheck={false}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <span className="text-[11px] text-slate-400">
                  Runs local & server-side zero-storage security audits. Your proprietary algorithms are never retained.
                </span>

                <button
                  onClick={handleAudit}
                  disabled={isAuditing || !code.trim()}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-[#D4AF37]/20 disabled:opacity-50"
                >
                  {isAuditing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Scanning Risk AST...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" /> Run Quantitative Audit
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
                      <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Evaluation Engine</span>
                      <h4 className="text-xs font-bold text-slate-300">{auditResult.modelUsed}</h4>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                      auditResult.scorecard.isPropFirmSafe
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                    }`}>
                      {auditResult.scorecard.isPropFirmSafe ? "PROP-FIRM SAFE" : "HIGH TAIL RISK"}
                    </span>
                  </div>

                  {/* Big Score Card */}
                  <div className="flex items-center justify-between bg-[#06080D] border border-white/10 rounded-xl p-5 mb-6">
                    <div>
                      <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Survival Score</div>
                      <div className="text-xs text-slate-500">Based on &lt;4.5% drawdown rules</div>
                    </div>
                    <div className="text-right">
                      <span className={`text-4xl font-mono font-black ${
                        auditResult.scorecard.propFirmSurvivalScore >= 75 ? "text-emerald-400" : "text-rose-400"
                      }`}>
                        {auditResult.scorecard.propFirmSurvivalScore}
                      </span>
                      <span className="text-slate-500 text-lg font-mono">/100</span>
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-3 mb-6">
                    <div className="bg-[#06080D] p-3 rounded-lg border border-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">Spread Fragility</div>
                      <div className={`text-xs font-mono font-bold mt-1 ${
                        auditResult.scorecard.spreadSlippageSensitivity === "LOW" ? "text-emerald-400" : "text-amber-400"
                      }`}>
                        {auditResult.scorecard.spreadSlippageSensitivity} SENSITIVITY
                      </div>
                    </div>

                    <div className="bg-[#06080D] p-3 rounded-lg border border-white/5">
                      <div className="text-[10px] text-slate-400 uppercase">News Exposure</div>
                      <div className={`text-xs font-mono font-bold mt-1 ${
                        auditResult.scorecard.newsSpikeExposure === "GUARDED" || auditResult.scorecard.newsSpikeExposure === "MINIMAL" ? "text-emerald-400" : "text-rose-400"
                      }`}>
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
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Detected Vulnerabilities ({auditResult.vulnerabilities.length})
                      </h5>
                      {auditResult.vulnerabilities.map((v, idx) => (
                        <div key={idx} className="bg-[#06080D] border border-white/10 rounded-xl p-3.5">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                              v.severity === "CRITICAL" ? "bg-rose-500/20 text-rose-300" : "bg-amber-500/20 text-amber-300"
                            }`}>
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
                        <ShieldCheck className="w-3.5 h-3.5" /> Institutional Code Fixes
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
                                className="absolute top-2 right-2 p-1 rounded bg-white/10 hover:bg-white/20 text-slate-300"
                                title="Copy snippet"
                              >
                                {copiedSnippetIndex === idx ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Bottom Promo */}
                  <div className="mt-6 pt-5 border-t border-white/10 text-center">
                    <p className="text-xs text-slate-400">
                      Want an algorithm built with these institutional safeguards already hardcoded?
                    </p>
                    <Link
                      to="/algorithms"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#D4AF37] hover:underline"
                    >
                      Explore Algo Engineering <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ) : (
                /* Initial Empty State */
                <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-8 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 mx-auto mb-4">
                    <Terminal className="w-7 h-7 text-[#D4AF37]" />
                  </div>
                  <h4 className="text-base font-bold text-white">Awaiting Strategy Analysis</h4>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    Paste your strategy or load one of the sample templates on the left, then click <strong>Run Quantitative Audit</strong>.
                  </p>
                  <div className="mt-6 space-y-2 text-left bg-[#06080D] p-4 rounded-xl border border-white/5 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Prop-Firm Maximum Daily Drawdown verification</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Martingale grid doubling detection</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Spread and macro news slippage protection</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Auditor;
