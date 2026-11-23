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
  PieChart
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { educationalOrganizationSchema, websiteSchema } from "../utils/structuredData";
import { WebinarHub } from "../components/events/WebinarHub";
import { AlgoStudioModal } from "../components/home/AlgoStudioModal";

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const [algoModalOpen, setAlgoModalOpen] = useState(false);

  // Hero Quantitative Terminal States
  const [terminalTab, setTerminalTab] = useState<"backtest" | "dropzone" | "radar">("backtest");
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
        title="Quantitative Forex Intelligence, Bespoke Algo Engineering & Broker Growth | IFXTrades"
        description="Established in 2018. Quantitative macroeconomic research, bespoke algorithmic strategy engineering, free verified trader tradebook with No-SL risk guard, and professional broker growth systems."
        path="/"
        keywords={[
          "IFXTrades",
          "institutional forex research",
          "macro wire telemetry",
          "bespoke MQL5 algo engineering",
          "free trading tradebook",
          "no-SL risk guard",
          "broker sponsored webinars",
          "broker growth infrastructure",
          "IB acquisition network"
        ]}
        structuredData={[educationalOrganizationSchema(), websiteSchema()]}
      />

      <main className="bg-[#06080D] text-[#F8FAFC] min-h-screen selection:bg-[#D4AF37]/30 selection:text-white">
        
        {/* ==================================================================== */}
        {/* HERO SECTION: Quiet Luxury Institutional Authority & Interactive Tools */}
        {/* ==================================================================== */}
        <section className="relative pt-12 pb-20 md:pt-20 md:pb-28 overflow-hidden">
          {/* Subtle Champagne Gold Ambient Gradient */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-[#D4AF37]/5 via-transparent to-transparent pointer-events-none blur-3xl" />

          <div className="max-w-7xl mx-auto px-5 sm:px-8 relative z-10 space-y-12">
            {/* Top Corporate Footprint Badge */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37] animate-pulse" />
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#D4AF37] font-bold">
                Global Quantitative Execution &amp; Algorithmic Trading Systems | Est. 2018
              </span>
              <span className="hidden sm:inline-block w-8 h-px bg-[#D4AF37]/40" />
              <span className="text-[11px] font-mono text-slate-400">
                Non-Custodial Financial Intelligence &amp; Technology Firm
              </span>
            </div>

            {/* Split Grid: Main Copy + 3-Tab Interactive Quant Terminal */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black uppercase tracking-tight text-white leading-[0.96]">
                  Clarity for <br />
                  <span className="text-[#D4AF37] font-serif italic font-normal">the Markets.</span> <br />
                  Discipline for Every Trade.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl font-sans">
                  IFXTrades unites quantitative macroeconomic telemetry, client-specified MQL5 strategy engineering, 100% free risk-audited journaling, and vetted broker growth counterparties into one high-conviction workspace.
                </p>

                {/* Primary Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    to="/tradebook"
                    className="inline-flex items-center justify-center gap-2.5 bg-[#D4AF37] text-[#06080D] px-7 py-4 rounded-xl text-xs font-black tracking-widest uppercase hover:bg-[#e6c86e] transition-all shadow-xl shadow-[#D4AF37]/20 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    Launch Free Tradebook
                  </Link>
                  <button
                    type="button"
                    onClick={() => setAlgoModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2.5 border border-[#D4AF37]/40 px-7 py-4 rounded-xl text-xs font-black tracking-widest uppercase text-white hover:border-[#D4AF37] hover:bg-[#D4AF37]/10 transition-all cursor-pointer"
                  >
                    <Cpu className="w-4 h-4 text-[#D4AF37]" />
                    Commission Bespoke Algo
                  </button>
                </div>
              </div>

              {/* Interactive Institutional Quantitative Terminal */}
              <div className="lg:col-span-5 rounded-3xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 sm:p-6 shadow-2xl space-y-4">
                {/* Terminal Header & Mode Badges */}
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#D4AF37]" />
                    <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-[#D4AF37]">
                      IFX Quant Terminal
                    </span>
                  </div>
                  <span className="text-[9px] font-mono text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live Telemetry
                  </span>
                </div>

                {/* 3 Interactive Terminal Tabs */}
                <div className="grid grid-cols-3 gap-1 bg-[#06080D] p-1 rounded-xl border border-white/5 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() => setTerminalTab("backtest")}
                    className={`py-2 px-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                      terminalTab === "backtest"
                        ? "bg-[#D4AF37] text-[#06080D] shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    1. Backtest
                  </button>
                  <button
                    type="button"
                    onClick={() => setTerminalTab("dropzone")}
                    className={`py-2 px-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                      terminalTab === "dropzone"
                        ? "bg-[#D4AF37] text-[#06080D] shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    2. MT5 Drop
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
                    3. Macro Radar
                  </button>
                </div>

                {/* TAB 1: STRATEGY AUDITOR & BACKTEST QUICK LAUNCHER */}
                {terminalTab === "backtest" && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-semibold uppercase">Historical Backtest Simulator</span>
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
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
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
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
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
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                          heroSymbol === "USDJPY" ? "bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]/50" : "bg-[#06080D] text-slate-400 border-white/10"
                        }`}
                      >
                        USDJPY Sweep
                      </button>
                    </div>

                    <textarea
                      value={heroStrategyPrompt}
                      onChange={(e) => setHeroStrategyPrompt(e.target.value)}
                      rows={3}
                      className="w-full bg-[#06080D] border border-white/10 rounded-xl p-3 font-sans text-xs text-slate-200 focus:outline-none focus:border-[#D4AF37] resize-none"
                    />

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-[10px] text-slate-400 font-mono">
                        Validates &lt;4.5% prop-firm drawdown rules
                      </span>
                      <Link
                        to="/auditor"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-wider hover:bg-white transition-all shadow-md cursor-pointer shrink-0"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        Run Simulation &rarr;
                      </Link>
                    </div>
                  </div>
                )}

                {/* TAB 2: MT5/MT4 STATEMENT REPORT DROPZONE */}
                {terminalTab === "dropzone" && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-semibold uppercase">Instant Statement Importer</span>
                      <span className="text-emerald-400 font-mono text-[10px]">No-SL Risk Guard</span>
                    </div>

                    <div
                      onDragOver={(e) => { e.preventDefault(); setDropzoneHover(true); }}
                      onDragLeave={() => setDropzoneHover(false)}
                      onDrop={handleDrop}
                      className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                        dropzoneHover
                          ? "border-[#D4AF37] bg-[#D4AF37]/10"
                          : "border-white/15 bg-[#06080D] hover:border-[#D4AF37]/50"
                      }`}
                    >
                      <input
                        type="file"
                        accept=".htm,.html,.xml,.csv,.txt"
                        onChange={handleFileChange}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        title="Upload MT5/MT4 Statement"
                      />
                      <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] mx-auto mb-2">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <div className="text-xs font-bold text-white">
                        {dropProcessing ? "Parsing Statement..." : "Drop MT5 / MT4 Report Here"}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        Accepts HTML, XML, CSV, or TXT statements &bull; Zero password required
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>Instant No-SL risk warning detection</span>
                      <Link to="/tradebook?tab=import" className="text-[#D4AF37] hover:underline font-bold">
                        Open Importer &rarr;
                      </Link>
                    </div>
                  </div>
                )}

                {/* TAB 3: LIVE MACRO RADAR & RATES */}
                {terminalTab === "radar" && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-semibold uppercase">Central Bank Telemetry</span>
                      <span className="text-[#38BDF8] font-mono text-[10px] flex items-center gap-1">
                        <Activity className="w-3 h-3" /> Live Feed
                      </span>
                    </div>

                    {/* Key Pairs Snapshot Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/5 flex items-center justify-between">
                        <span className="text-white font-bold">XAUUSD</span>
                        <span className="text-[#D4AF37] font-semibold">$2,684.20</span>
                      </div>
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/5 flex items-center justify-between">
                        <span className="text-white font-bold">EURUSD</span>
                        <span className="text-slate-300 font-semibold">1.0542</span>
                      </div>
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/5 flex items-center justify-between">
                        <span className="text-white font-bold">GBPUSD</span>
                        <span className="text-slate-300 font-semibold">1.2615</span>
                      </div>
                      <div className="bg-[#06080D] p-2.5 rounded-lg border border-white/5 flex items-center justify-between">
                        <span className="text-white font-bold">USDJPY</span>
                        <span className="text-slate-300 font-semibold">154.30</span>
                      </div>
                    </div>

                    {/* Next Macro Event Banner */}
                    <div className="p-3 bg-[#06080D] border border-white/10 rounded-xl flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <div className="text-[10px] text-amber-400 font-mono font-bold uppercase flex items-center gap-1">
                          <Clock className="w-3 h-3" /> High-Impact Macro Catalyst
                        </div>
                        <div className="font-bold text-white text-[11px]">US Non-Farm Payrolls &amp; Unemployment</div>
                      </div>
                      <span className="px-2 py-1 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold">
                        T-14h 22m
                      </span>
                    </div>

                    <div className="pt-1 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 font-mono">Real-time global macro radar</span>
                      <Link
                        to="/calendar"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#D4AF37] hover:underline"
                      >
                        Open Full Calendar <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}

                {/* Jump-Links to 4 Ecosystem Tracks */}
                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="text-white/40">Growth Tracks:</span>
                  <div className="flex items-center gap-2.5">
                    <a href="#track-traders" className="hover:text-[#D4AF37] transition-colors">Traders</a>
                    <span>&bull;</span>
                    <a href="#track-webinars" className="hover:text-[#D4AF37] transition-colors">Webinars</a>
                    <span>&bull;</span>
                    <a href="#track-algo" className="hover:text-[#D4AF37] transition-colors">Algos</a>
                    <span>&bull;</span>
                    <a href="#track-brokers" className="hover:text-[#D4AF37] transition-colors">Brokers</a>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Stats Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-8 border-t border-white/[0.08]">
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-[#D4AF37]">100%</div>
                <div className="text-xs text-slate-400 font-mono uppercase">Free Forever Tradebook</div>
              </div>
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-white">&lt;4.5%</div>
                <div className="text-xs text-slate-400 font-mono uppercase">Drawdown Compliance</div>
              </div>
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">0.0 Pip</div>
                <div className="text-xs text-slate-400 font-mono uppercase">Raw ECN Counterparties</div>
              </div>
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-black font-mono text-sky-400">Zero</div>
                <div className="text-xs text-slate-400 font-mono uppercase">Fund Custody / VPS Free</div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* TRACK 1: Forex & Crypto Traders (100% Free Forever) */}
        {/* ==================================================================== */}
        <section id="track-traders" className="py-20 border-t border-white/[0.06] bg-[#080B12]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
                  <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Track 1 &bull; Active Trader Infrastructure
                </div>
                <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                  Instant MT5 Audit &amp; <br />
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
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/30 transition-all space-y-4">
                <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                  <PieChart className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white uppercase">Deterministic Equity Curves</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Mathematical expectancy, peak-to-valley drawdown percentages, profit factors, and Kelly criterion position sizing computed strictly from your closed trades.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/30 transition-all space-y-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white uppercase">100% Zero-VPS Architecture</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  No remote VPS servers, no third-party bridge daemons, and zero investor password custody. Every calculation executes in your browser with Supabase RLS security.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* TRACK 2: Broker-Sponsored Webinars & Live Events */}
        {/* ==================================================================== */}
        <section id="track-webinars" className="py-20 border-t border-white/[0.06] bg-[#06080D]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <WebinarHub />
          </div>
        </section>

        {/* ==================================================================== */}
        {/* TRACK 3: Custom Algo Development Studio */}
        {/* ==================================================================== */}
        <section id="track-algo" className="py-20 border-t border-white/[0.06] bg-[#080B12]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
                  <Cpu className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Track 3 &bull; Bespoke Quantitative Engineering
                </div>
                <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                  White-Box Strategy Studio &amp; <br />
                  <span className="text-[#D4AF37] font-serif italic font-normal">Custom MQL5 Engineering.</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl font-sans">
                  We engineer bespoke, client-specified execution algorithms for individual traders, proprietary desks, and multi-asset funds. Zero off-the-shelf black-box bots sold. Full source code and encrypted keys delivered to your desk.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setAlgoModalOpen(true)}
                className="px-6 py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-widest hover:bg-[#e6c86e] transition-colors cursor-pointer shadow-xl shadow-[#D4AF37]/20 flex items-center gap-2"
              >
                <Cpu className="w-4 h-4" />
                Submit Build Brief
              </button>
            </div>

            {/* 3-Step Protocol Bento */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/40 transition-all space-y-3">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#D4AF37]">
                  Phase 01 &bull; Blueprint
                </span>
                <h3 className="text-base font-bold text-white uppercase">Client Specification &amp; Risk Envelope</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  You define entry/exit criteria, session filters, and hard drawdown ceilings (&lt;4.5% prop firm compliance). We formalize deterministic pseudocode under NDA.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/40 transition-all space-y-3">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-sky-400">
                  Phase 02 &bull; Stress Testing
                </span>
                <h3 className="text-base font-bold text-white uppercase">Tick-Level Slippage &amp; News Filters</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Real tick modeling against high-volatility Tier-1 releases (NFP, CPI, FOMC). Automatic spread-spike kill-switches protect your equity from execution slippage.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] hover:border-[#D4AF37]/40 transition-all space-y-3">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400">
                  Phase 03 &bull; Deployment
                </span>
                <h3 className="text-base font-bold text-white uppercase">Zero-Custody Handover &amp; Source Code</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Complete white-box delivery: clean MQL5/Python source code, backtest logbook, and direct MT5 deployment guide. You retain 100% intellectual property.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* TRACK 4: Introducing Brokers (IBs) & Partner Brokers */}
        {/* ==================================================================== */}
        <section id="track-brokers" className="py-20 border-t border-white/[0.06] bg-[#06080D]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
                  <Building2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Track 4 &bull; Institutional Broker Growth
                </div>
                <h2 className="text-3xl sm:text-5xl font-black uppercase text-white tracking-tight">
                  Vetted Partner Brokers &amp; <br />
                  <span className="text-[#D4AF37] font-serif italic font-normal">Master-IB Scaling.</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl font-sans">
                  We audit Tier-1 regulated counterparties offering true 0.0 pip raw ECN spreads, sub-12ms Equinix NY4/LD4 cross-connects, and automated weekly volume rebate cashback.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/partners"
                  className="px-6 py-3 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-widest hover:bg-[#e6c86e] transition-colors"
                >
                  View Partner Desks
                </Link>
                <Link
                  to="/brokers"
                  className="px-6 py-3 rounded-xl border border-white/20 text-white font-black text-xs uppercase tracking-widest hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
                >
                  B2B Broker Pilots
                </Link>
              </div>
            </div>

            {/* Vetted Broker Perks Bento */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-3">
                <Building2 className="w-6 h-6 text-[#D4AF37]" />
                <h3 className="text-base font-bold text-white uppercase">Raw ECN Liquidity</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Direct market access with spreads from 0.0 pips on EURUSD, USDJPY, and XAUUSD. Uncapped fill velocity through London and New York financial hubs.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-3">
                <Users className="w-6 h-6 text-sky-400" />
                <h3 className="text-base font-bold text-white uppercase">Automated IB Cash Rebates</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Systematic weekly rebates credited back to trader wallets for every lot transacted, reducing the net breakeven spread on systematic algorithmic strategies.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-3">
                <Globe2 className="w-6 h-6 text-emerald-400" />
                <h3 className="text-base font-bold text-white uppercase">Sponsored Webinar Slots</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Vetted partner brokers sponsor our Sunday Live Institutional Macro Briefings, gaining verified high-intent trader registrations directly via the CRM pipeline.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* COMPLIANCE & GLOBAL TELEMETRY MATRIX */}
        {/* ==================================================================== */}
        <section className="py-16 border-t border-white/[0.08] bg-[#06080D]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center font-mono">
              <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06]">
                <div className="text-xs font-bold text-[#D4AF37]">DUBAI</div>
                <div className="text-[10px] text-slate-400 mt-0.5">DIFC Gate Precinct</div>
              </div>
              <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06]">
                <div className="text-xs font-bold text-[#D4AF37]">LONDON</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Bishopsgate EC2N</div>
              </div>
              <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06]">
                <div className="text-xs font-bold text-[#D4AF37]">SINGAPORE</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Marina Bay Financial</div>
              </div>
              <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06]">
                <div className="text-xs font-bold text-[#D4AF37]">BANGKOK</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Sathorn Square Tower</div>
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* Bespoke Algo Build Brief Modal */}
      <AlgoStudioModal
        isOpen={algoModalOpen}
        onClose={() => setAlgoModalOpen(false)}
      />
    </>
  );
};

export default Home;
