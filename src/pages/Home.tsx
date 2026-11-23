import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  ArrowRight, 
  ShieldCheck, 
  Globe2, 
  Activity, 
  BookOpen, 
  Cpu, 
  Building2, 
  Video, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  BarChart3,
  UploadCloud,
  Radar,
  Clock,
  Zap,
  Users,
  PieChart,
  Check,
  X,
  Send,
  Smartphone,
  ExternalLink,
  Flame,
  Terminal
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { educationalOrganizationSchema, websiteSchema } from "../utils/structuredData";
import { WebinarHub } from "../components/events/WebinarHub";
import { AlgoStudioModal } from "../components/home/AlgoStudioModal";
import { BRANDING } from "../constants/branding";

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const [algoModalOpen, setAlgoModalOpen] = useState(false);

  // Hero Quantitative Terminal States
  const [terminalTab, setTerminalTab] = useState<"tradebook" | "backtest" | "radar">("tradebook");
  const [heroStrategyPrompt, setHeroStrategyPrompt] = useState<string>(
    "London Gold Breakout: BUY on 15-bar high breakout during London session with 25 pips SL and 65 pips TP, risking 1%."
  );
  const [heroSymbol, setHeroSymbol] = useState<string>("XAUUSD");
  const [dropzoneHover, setDropzoneHover] = useState(false);
  const [dropProcessing, setDropProcessing] = useState(false);

  // Handle statement file drop or upload in Hero
  const handleStatementFile = async (file: File) => {
    if (!file) return;
    setDropProcessing(true);
    try {
      const text = await file.text();
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("ifx_dropped_statement", text);
        window.sessionStorage.setItem("ifx_dropped_filename", file.name);
      }
      navigate("/tradebook?tab=import");
    } catch {
      setDropProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDropzoneHover(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleStatementFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void handleStatementFile(e.target.files[0]);
    }
  };

  return (
    <>
      <PageMeta
        title="The All-In-One Sovereign Trading Terminal | IFXTrades"
        description="Stop paying $50-$100/mo for fragmented trading tools. IFXTrades delivers automated Tradebook journaling, prop-firm drawdown guards, real historical backtesting, and live macroeconomic wire — 100% Free Forever."
        path="/"
        keywords={[
          "IFXTrades",
          "free forex trading journal",
          "tradezella alternative free",
          "vibetrader alternative",
          "prop firm drawdown guard",
          "real historical backtester",
          "no-SL risk guard",
          "live economic calendar wire"
        ]}
        structuredData={[educationalOrganizationSchema(), websiteSchema()]}
      />

      <main className="bg-[#06080D] text-[#F8FAFC] min-h-screen selection:bg-[#D4AF37]/30 selection:text-white">
        
        {/* ==================================================================== */}
        {/* HERO SECTION: High-Converting Sovereign Trading Terminal */}
        {/* ==================================================================== */}
        <section className="relative pt-12 pb-20 md:pt-16 md:pb-24 overflow-hidden border-b border-white/[0.06]">
          {/* Subtle Ambient Radial Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-[#D4AF37]/8 via-sky-500/5 to-transparent pointer-events-none blur-3xl" />

          <div className="max-w-7xl mx-auto px-5 sm:px-8 relative z-10 space-y-10">
            
            {/* Top Pill: Free Alternative Positioning */}
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-xs font-mono font-bold text-[#D4AF37]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>THE SOVEREIGN TRADING WORKSPACE • 100% FREE FOREVER</span>
            </div>

            {/* Split Grid: Main Copy + Live Interactive Terminal Dashboard */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              
              {/* Left Column: Value Proposition & High-Conviction CTAs */}
              <div className="lg:col-span-7 space-y-6">
                <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black uppercase tracking-tight text-white leading-[0.98]">
                  THE ALL-IN-ONE <br />
                  <span className="text-[#D4AF37] font-serif italic font-normal">SOVEREIGN DESK.</span> <br />
                  REPLACE EVERY PAID TOOL.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl font-sans font-normal">
                  Stop paying $50 to $100 every single month for fragmented retail tools. IFXTrades delivers cryptographically audited Tradebook journaling, prop-firm drawdown protection, deterministic historical backtesting, and live macroeconomic telemetry in one unified workspace — completely free.
                </p>

                {/* Primary Action Buttons */}
                <div className="flex flex-wrap gap-3.5 pt-2">
                  <Link
                    to="/tradebook"
                    className="inline-flex items-center justify-center gap-2.5 bg-[#D4AF37] text-[#06080D] px-8 py-4 rounded-xl text-xs font-black tracking-widest uppercase hover:bg-[#e6c86e] transition-all shadow-xl shadow-[#D4AF37]/25 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    Launch Free Terminal
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    to="/auditor"
                    className="inline-flex items-center justify-center gap-2.5 border border-white/20 bg-white/[0.03] px-7 py-4 rounded-xl text-xs font-black tracking-widest uppercase text-white hover:border-[#D4AF37] hover:bg-white/[0.08] transition-all cursor-pointer"
                  >
                    <Cpu className="w-4 h-4 text-[#D4AF37]" />
                    Run Strategy Backtester
                  </Link>
                </div>

                {/* Social Proof Feature Badges */}
                <div className="flex flex-wrap items-center gap-5 pt-3 text-[11px] font-mono text-slate-400">
                  <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> $0/mo Free Forever
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" /> Zero Investor Passwords
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Terminal className="w-3.5 h-3.5 text-sky-400" /> MT4/MT5 Direct Sync
                  </span>
                </div>
              </div>

              {/* Right Column: Live Interactive Trading Terminal Showcase */}
              <div className="lg:col-span-5 rounded-3xl border border-[#D4AF37]/35 bg-[#0D121D] p-5 sm:p-6 shadow-2xl space-y-4 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />

                {/* Terminal Header & Mode Badges */}
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 relative z-10">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-[11px] font-mono font-bold tracking-widest uppercase text-white">
                      IFX SOVEREIGN TERMINAL
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 font-bold">
                    VERIFIED DESK
                  </span>
                </div>

                {/* 3 Interactive Terminal Tabs */}
                <div className="grid grid-cols-3 gap-1 bg-[#06080D] p-1 rounded-xl border border-white/5 text-[10px] font-mono relative z-10">
                  <button
                    type="button"
                    onClick={() => setTerminalTab("tradebook")}
                    className={`py-2 px-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                      terminalTab === "tradebook"
                        ? "bg-[#D4AF37] text-[#06080D] shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    1. Live Tradebook
                  </button>
                  <button
                    type="button"
                    onClick={() => setTerminalTab("backtest")}
                    className={`py-2 px-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                      terminalTab === "backtest"
                        ? "bg-[#D4AF37] text-[#06080D] shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    2. Backtester
                  </button>
                  <button
                    type="button"
                    onClick={() => setTerminalTab("radar")}
                    className={`py-2 px-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                      terminalTab === "radar"
                        ? "bg-[#D4AF37] text-[#06080D] shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    3. Macro Shield
                  </button>
                </div>

                {/* TAB 1: LIVE TRADEBOOK PREVIEW */}
                {terminalTab === "tradebook" && (
                  <div className="space-y-3 pt-1 relative z-10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-semibold uppercase flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-emerald-400" /> Audited Track Record
                      </span>
                      <span className="text-emerald-400 font-mono text-[10px] font-bold">SHA256 VERIFIED</span>
                    </div>

                    {/* Live Metric Strip */}
                    <div className="grid grid-cols-3 gap-2 font-mono">
                      <div className="p-2.5 rounded-xl bg-[#06080D] border border-white/10 text-center">
                        <div className="text-[9px] text-slate-400 uppercase">Net Profit</div>
                        <div className="text-sm font-black text-emerald-400">+$18,450.20</div>
                        <div className="text-[8px] text-emerald-400/80">+32.4% Gain</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#06080D] border border-white/10 text-center">
                        <div className="text-[9px] text-slate-400 uppercase">Win Rate</div>
                        <div className="text-sm font-black text-[#D4AF37]">71.4%</div>
                        <div className="text-[8px] text-slate-400">50W / 20L</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#06080D] border border-white/10 text-center">
                        <div className="text-[9px] text-slate-400 uppercase">Max Drawdown</div>
                        <div className="text-sm font-black text-sky-400">3.1%</div>
                        <div className="text-[8px] text-emerald-400 font-bold">&lt; 4.5% FTMO Safe</div>
                      </div>
                    </div>

                    {/* SVG Equity Progression Preview */}
                    <div className="p-3 rounded-xl bg-[#06080D] border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span>Equity Curve Progression</span>
                        <span className="text-emerald-400 font-bold">140 Closed Trades</span>
                      </div>
                      <svg viewBox="0 0 300 65" className="w-full h-14 overflow-visible">
                        <defs>
                          <linearGradient id="heroEquityGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10B981" stopOpacity="0.3" />
                            <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>
                        <path d="M 0,55 Q 50,45 100,48 T 180,30 T 240,18 T 300,8 L 300,65 L 0,65 Z" fill="url(#heroEquityGrad)" />
                        <path d="M 0,55 Q 50,45 100,48 T 180,30 T 240,18 T 300,8" fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
                        <circle cx="300" cy="8" r="3.5" fill="#10B981" stroke="#06080D" strokeWidth="1.5" />
                      </svg>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono pt-1">
                      <span className="text-slate-400">Real MT4/MT5 Statement Sync</span>
                      <Link to="/tradebook" className="text-[#D4AF37] hover:underline font-bold flex items-center gap-1">
                        Open Tradebook &rarr;
                      </Link>
                    </div>
                  </div>
                )}

                {/* TAB 2: BACKTEST SIMULATOR */}
                {terminalTab === "backtest" && (
                  <div className="space-y-3 pt-1 relative z-10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-semibold uppercase">Quantitative Rule Simulation</span>
                      <span className="text-emerald-400 font-mono text-[10px]">Real OHLCV Candles</span>
                    </div>

                    {/* Quick Preset Selector */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setHeroStrategyPrompt("London Gold Breakout: BUY on 15-bar high breakout during London session with 25 pips SL and 65 pips TP, risking 1%.");
                          setHeroSymbol("XAUUSD");
                        }}
                        className={`px-2.5 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                          heroSymbol === "XAUUSD" ? "bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/50" : "bg-[#06080D] text-slate-400 border-white/10"
                        }`}
                      >
                        Gold Breakout
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHeroStrategyPrompt("EMA Trend Rider: Enter BUY when 20 EMA crosses above 50 EMA on EURUSD with 20 pips SL and 50 pips TP, risking 1%.");
                          setHeroSymbol("EURUSD");
                        }}
                        className={`px-2.5 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                          heroSymbol === "EURUSD" ? "bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/50" : "bg-[#06080D] text-slate-400 border-white/10"
                        }`}
                      >
                        EURUSD EMA
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHeroStrategyPrompt("Asian Range Sweep: Fade false breakouts of the Tokyo high/low on USDJPY with 20 pips SL and 45 pips TP, risking 0.75%.");
                          setHeroSymbol("USDJPY");
                        }}
                        className={`px-2.5 py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                          heroSymbol === "USDJPY" ? "bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/50" : "bg-[#06080D] text-slate-400 border-white/10"
                        }`}
                      >
                        USDJPY Sweep
                      </button>
                    </div>

                    <div className="p-3 bg-[#06080D] border border-white/10 rounded-xl text-xs font-mono text-slate-300">
                      <span className="text-[#D4AF37] font-bold">{heroSymbol}:</span> {heroStrategyPrompt}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] font-mono text-emerald-400">Passed Prop-Firm Test (&lt;4.5% DD)</span>
                      <Link
                        to="/auditor"
                        className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-wider hover:bg-[#e6c86e] transition-colors"
                      >
                        Run Backtest &rarr;
                      </Link>
                    </div>
                  </div>
                )}

                {/* TAB 3: MACRO SHIELD */}
                {terminalTab === "radar" && (
                  <div className="space-y-3 pt-1 relative z-10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 font-semibold uppercase">Macro Volatility Shield</span>
                      <span className="text-emerald-400 font-mono text-[10px] font-bold">AUTO KILL-SWITCH</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/10 flex items-center justify-between">
                        <span className="text-white font-bold">XAUUSD</span>
                        <span className="text-[#D4AF37] font-semibold">$3,601.55</span>
                      </div>
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/10 flex items-center justify-between">
                        <span className="text-white font-bold">EURUSD</span>
                        <span className="text-slate-300 font-semibold">1.0975</span>
                      </div>
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/10 flex items-center justify-between">
                        <span className="text-white font-bold">GBPUSD</span>
                        <span className="text-slate-300 font-semibold">1.3096</span>
                      </div>
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/10 flex items-center justify-between">
                        <span className="text-white font-bold">BTCUSD</span>
                        <span className="text-emerald-400 font-semibold">$61,143</span>
                      </div>
                    </div>

                    <div className="p-3 bg-[#06080D] border border-amber-500/30 rounded-xl flex items-center justify-between text-xs">
                      <div>
                        <div className="text-[10px] text-amber-400 font-mono font-bold uppercase">Tier-1 Macro Event Pending</div>
                        <div className="font-bold text-white text-[11px]">FOMC Rate Decision &amp; Summary of Projections</div>
                      </div>
                      <span className="px-2 py-1 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold">
                        SHIELD ARMED
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px] font-mono">
                      <span className="text-slate-400">15m Execution Kill-Switch Buffer</span>
                      <Link to="/calendar" className="text-[#D4AF37] hover:underline font-bold">
                        Open Calendar &rarr;
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-8 border-t border-white/[0.08]">
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-[#D4AF37]">$0 / mo</div>
                <div className="text-xs text-slate-400 font-mono uppercase">100% Free Forever</div>
              </div>
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">&lt; 4.5%</div>
                <div className="text-xs text-slate-400 font-mono uppercase">FTMO Drawdown Guard</div>
              </div>
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-white">0.0 Pip</div>
                <div className="text-xs text-slate-400 font-mono uppercase">Raw Spreads Supported</div>
              </div>
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-sky-400">Zero</div>
                <div className="text-xs text-slate-400 font-mono uppercase">Master Password Sharing</div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* COMPETITOR DESTROYER MATRIX: IFXTrades vs VibeTrader vs TradeZella vs WiFiFX */}
        {/* ==================================================================== */}
        <section className="py-20 bg-[#080B12] border-b border-white/[0.06]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
                <Flame className="w-3.5 h-3.5 text-[#D4AF37]" />
                Direct Cost &amp; Engineering Comparison
              </div>
              <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                Why Pay For Trading Tools? <br />
                <span className="text-[#D4AF37] font-serif italic font-normal">IFXTrades Destroys The Competition.</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">
                Compare IFXTrades feature-by-feature against expensive retail subscription apps. Save over $600 to $1,200 every year while gaining real sovereign market telemetry.
              </p>
            </div>

            {/* Comparison Table */}
            <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#06080D] border-b border-white/10 text-slate-400 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-4 px-6 text-white font-bold text-xs">Features &amp; Engineering</th>
                      <th className="py-4 px-6 text-[#D4AF37] font-black text-sm bg-[#D4AF37]/5 border-x border-[#D4AF37]/20 text-center">
                        IFXTRADES (US)
                      </th>
                      <th className="py-4 px-6 text-center">VibeTrader</th>
                      <th className="py-4 px-6 text-center">TradeZella</th>
                      <th className="py-4 px-6 text-center">WiFiFX</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-4 px-6 font-bold text-white font-sans text-sm">Monthly Subscription Cost</td>
                      <td className="py-4 px-6 text-center font-black text-emerald-400 text-sm bg-[#D4AF37]/5 border-x border-[#D4AF37]/20">
                        $0 / FREE FOREVER
                      </td>
                      <td className="py-4 px-6 text-center text-rose-400">$39 – $79 / mo</td>
                      <td className="py-4 px-6 text-center text-rose-400">$49 / mo</td>
                      <td className="py-4 px-6 text-center text-rose-400">$97+ / mo</td>
                    </tr>

                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-4 px-6 font-sans text-xs text-slate-200">
                        <div className="font-bold text-white">Automated Tradebook &amp; Daily PnL Heatmap</div>
                        <div className="text-[10px] text-slate-400">Cryptographic MT4/MT5 statement parsing</div>
                      </td>
                      <td className="py-4 px-6 text-center bg-[#D4AF37]/5 border-x border-[#D4AF37]/20 text-emerald-400 font-bold">
                        ✓ Included (Unlimited)
                      </td>
                      <td className="py-4 px-6 text-center text-amber-400">Limited / Paid Tier</td>
                      <td className="py-4 px-6 text-center text-emerald-400">✓ Included</td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                    </tr>

                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-4 px-6 font-sans text-xs text-slate-200">
                        <div className="font-bold text-white">Prop-Firm Challenge Drawdown Auto-Guard</div>
                        <div className="text-[10px] text-slate-400">Instant No-SL warning &amp; &lt;4.5% daily loss alert</div>
                      </td>
                      <td className="py-4 px-6 text-center bg-[#D4AF37]/5 border-x border-[#D4AF37]/20 text-emerald-400 font-bold">
                        ✓ Live Automated Guard
                      </td>
                      <td className="py-4 px-6 text-center text-amber-400">Paid Add-on</td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                    </tr>

                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-4 px-6 font-sans text-xs text-slate-200">
                        <div className="font-bold text-white">Historical OHLCV Candle Backtester</div>
                        <div className="text-[10px] text-slate-400">Authentic multi-timeframe candle simulation</div>
                      </td>
                      <td className="py-4 px-6 text-center bg-[#D4AF37]/5 border-x border-[#D4AF37]/20 text-emerald-400 font-bold">
                        ✓ Included (M15–D1)
                      </td>
                      <td className="py-4 px-6 text-center text-rose-400">$49/mo Upsell</td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                    </tr>

                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-4 px-6 font-sans text-xs text-slate-200">
                        <div className="font-bold text-white">Live Macroeconomic Wire &amp; Catalyst Calendar</div>
                        <div className="text-[10px] text-slate-400">Central bank policy sentiment &amp; countdowns</div>
                      </td>
                      <td className="py-4 px-6 text-center bg-[#D4AF37]/5 border-x border-[#D4AF37]/20 text-emerald-400 font-bold">
                        ✓ Live Real-Time Feed
                      </td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                      <td className="py-4 px-6 text-center text-rose-400">✗ Missing</td>
                    </tr>

                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-4 px-6 font-sans text-xs text-slate-200">
                        <div className="font-bold text-white">Investor Password Sharing Required?</div>
                        <div className="text-[10px] text-slate-400">Account security &amp; credential hygiene</div>
                      </td>
                      <td className="py-4 px-6 text-center bg-[#D4AF37]/5 border-x border-[#D4AF37]/20 text-emerald-400 font-bold">
                        NO (100% Private Client Parse)
                      </td>
                      <td className="py-4 px-6 text-center text-rose-400">YES (Password shared)</td>
                      <td className="py-4 px-6 text-center text-amber-400">API Sync Required</td>
                      <td className="py-4 px-6 text-center text-rose-400">YES</td>
                    </tr>

                    <tr className="hover:bg-white/[0.02] bg-[#D4AF37]/5">
                      <td className="py-5 px-6 font-bold text-white font-sans text-sm">Annual Savings With IFXTrades</td>
                      <td className="py-5 px-6 text-center font-black text-[#D4AF37] text-base border-x border-[#D4AF37]/20">
                        SAVE $588 – $1,164 / YEAR
                      </td>
                      <td className="py-5 px-6 text-center text-slate-400">Cost: $468–$948/yr</td>
                      <td className="py-5 px-6 text-center text-slate-400">Cost: $588/yr</td>
                      <td className="py-5 px-6 text-center text-slate-400">Cost: $1,164+/yr</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="text-center pt-2">
              <Link
                to="/tradebook"
                className="inline-flex items-center gap-2 bg-[#D4AF37] text-[#06080D] px-8 py-4 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-[#e6c86e] transition-all shadow-xl shadow-[#D4AF37]/20"
              >
                <span>Switch To IFXTrades Free Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 4 CORE PILLARS: Active Trader Infrastructure */}
        {/* ==================================================================== */}
        <section id="track-traders" className="py-20 border-b border-white/[0.06] bg-[#06080D]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
                  <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Verified Trader Infrastructure
                </div>
                <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                  Instant MT5 Statement Audit &amp; <br />
                  <span className="text-[#D4AF37] font-serif italic font-normal">No-SL Risk Guard.</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl font-sans">
                  Never risk account liquidation from unhedged exposure. Drop your MT4/MT5 statement (HTML, XML, CSV) or log executions manually. The No-SL Risk Guard immediately inspects every position with zero master-password sharing.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/tradebook"
                  className="px-6 py-3 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-widest hover:bg-[#e6c86e] transition-colors"
                >
                  Open Tradebook
                </Link>
                <Link
                  to="/auditor"
                  className="px-6 py-3 rounded-xl border border-white/20 text-white font-black text-xs uppercase tracking-widest hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
                >
                  Audit Strategy
                </Link>
              </div>
            </div>

            {/* Feature Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/30 transition-all space-y-4">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white uppercase">Automatic No-SL Guard</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Real-time client-side warning flags any position opened without a protective stop-loss, displaying critical uncapped downside warnings before slippage escalates.
                </p>
                <div className="pt-2 text-[11px] font-mono text-rose-400 flex items-center gap-1">
                  <span>Guards Prop-Firm Daily Loss Limits</span>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/30 transition-all space-y-4">
                <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white uppercase">Daily PnL Performance Heatmap</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Visual monthly calendar showing green/red days, trade frequency, Sharpe ratio, and profit factor. Identifies trading days that breach risk rules.
                </p>
                <div className="pt-2 text-[11px] font-mono text-[#D4AF37] flex items-center gap-1">
                  <span>Myfxbook &amp; TradeZella Caliber</span>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/30 transition-all space-y-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white uppercase">Instant Statement Dropzone</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Drag and drop MT4/MT5 detailed reports (HTML, XML, CSV). Parses tickets, open/close timestamps, swap, and commission instantly on-device.
                </p>
                <div className="pt-2 text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                  <span>Zero Server Data Logging</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* OFFICIAL CHANNELS: Telegram VIP Alpha & WhatsApp Community */}
        {/* ==================================================================== */}
        <section className="py-16 bg-[#080B12] border-b border-white/[0.06]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-black uppercase text-white">
                  Join The Official IFXTrades Trading Network
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Direct central bank bulletins, live desk trade setups, and prop-firm survival Q&amp;A.
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-400 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 font-bold">
                14,800+ Active Members
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Telegram Card */}
              <div className="p-7 rounded-3xl bg-gradient-to-r from-[#0D121D] to-[#081524] border border-sky-500/30 flex flex-col justify-between gap-6 shadow-2xl">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                    <Send className="w-3.5 h-3.5" /> Telegram Official Channel
                  </div>
                  <h4 className="text-xl font-bold text-white">VIP Alpha Wire &amp; Market Catalysts</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Get breaking central bank interest rate decisions, high-impact volatility alerts, and weekly desk trade setups broadcast directly to your phone.
                  </p>
                </div>
                <a
                  href={BRANDING.telegramChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-black text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all"
                >
                  Join Official Telegram Channel <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              {/* WhatsApp Card */}
              <div className="p-7 rounded-3xl bg-gradient-to-r from-[#0D121D] to-[#061810] border border-emerald-500/30 flex flex-col justify-between gap-6 shadow-2xl">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                    <Smartphone className="w-3.5 h-3.5" /> WhatsApp Official Community
                  </div>
                  <h4 className="text-xl font-bold text-white">Live Trader Community &amp; Q&amp;A</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Collaborate with verified systematic traders, discuss prop firm challenge survival rules, and get instant answers from desk analysts.
                  </p>
                </div>
                <a
                  href={BRANDING.whatsappCommunityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all"
                >
                  Join WhatsApp Community <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* SUNDAY LIVE WEBINARS SECTION */}
        {/* ==================================================================== */}
        <section id="track-webinars" className="py-20 bg-[#06080D]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="space-y-2 text-center max-w-2xl mx-auto">
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#D4AF37]">
                Live Masterclass Sessions
              </span>
              <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                Sunday Live Desk Briefings
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Weekly macroeconomic breakdown and central bank interest rate trajectory analysis.
              </p>
            </div>

            <WebinarHub />
          </div>
        </section>

        {/* Modal: Bespoke Algo Request */}
        <AlgoStudioModal
          isOpen={algoModalOpen}
          onClose={() => setAlgoModalOpen(false)}
        />

      </main>
    </>
  );
};

export default Home;
