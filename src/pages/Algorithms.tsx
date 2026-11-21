import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Cpu,
  ShieldCheck,
  Zap,
  Lock,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Server,
  Key,
  Flame,
  Terminal,
  Activity,
  Award
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";

export const Algorithms: React.FC = () => {
  const [selectedMode, setSelectedMode] = useState<"prop" | "compounding">("prop");
  const [activeStep, setActiveStep] = useState<number>(1);

  return (
    <>
      <PageMeta
        title="White-Box Algo Suite & Named-Pipe MT5 Gateway | IFXTrades"
        description="Institutional MQL5 algorithmic execution engine with <4.2% maximum drawdown prop-firm mode and zero master-password sharing via local named-pipe token architecture."
        path="/algorithms"
        keywords={[
          "White-Box Algo Engine",
          "MQL5 expert advisor",
          "prop firm safe EA",
          "MT5 named pipe gateway",
          "zero password sharing algo",
          "institutional algorithmic trading",
          "automated news kill switch"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Hero Section */}
        <section className="relative pt-16 pb-16 border-b border-white/5 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.08),transparent_70%)] pointer-events-none" />
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-black uppercase tracking-[0.2em] mb-6">
              <Cpu className="w-4 h-4" /> Proprietary Algorithmic Architecture
            </div>

            <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
              White-Box Algo Engine <br />
              <span className="text-[#D4AF37]">& Named-Pipe Token Bridge</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto mt-4 leading-relaxed font-sans">
              Designed for institutional accounts and strict prop-firm constraints. Featuring dynamic ATR volatility sizing, automated tier-1 macro news kill-switches, and <strong className="text-white">zero master-password sharing</strong>.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-sm uppercase tracking-wider hover:bg-white transition-all shadow-lg shadow-[#D4AF37]/20"
              >
                <Zap className="w-4 h-4" /> Unlock Free via Execution Partner
              </Link>
              <Link
                to="/auditor"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0D121D] text-slate-200 border border-white/10 hover:border-[#D4AF37]/40 font-bold text-sm uppercase tracking-wider transition-all"
              >
                <Terminal className="w-4 h-4" /> Audit Your Strategy First
              </Link>
            </div>
          </div>
        </section>

        {/* Mode Selector & Realtime Telemetry Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight">
              Select Execution Mode
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Toggle between strict prop-firm evaluation constraints and institutional multi-asset compounding.
            </p>

            <div className="inline-flex items-center p-1.5 bg-[#0D121D] border border-white/10 rounded-2xl mt-6">
              <button
                onClick={() => setSelectedMode("prop")}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  selectedMode === "prop"
                    ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <ShieldCheck className="w-4 h-4" /> Prop Challenge Mode (&lt;4.2% Max DD)
              </button>
              <button
                onClick={() => setSelectedMode("compounding")}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  selectedMode === "compounding"
                    ? "bg-[#38BDF8] text-[#06080D] shadow-md shadow-[#38BDF8]/20 font-black"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <TrendingUp className="w-4 h-4" /> Institutional Compounding Mode
              </button>
            </div>
          </div>

          {/* Telemetry Display Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Max Drawdown Ceiling</div>
              <div className={`text-3xl font-mono font-black mt-2 ${selectedMode === 'prop' ? 'text-emerald-400' : 'text-[#38BDF8]'}`}>
                {selectedMode === 'prop' ? '< 3.8%' : '< 8.5%'}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                {selectedMode === 'prop' ? 'Guaranteed below 4.5% daily prop limits' : 'Optimized for high Sharpe ratio growth'}
              </div>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Macro News Kill-Switch</div>
              <div className="text-3xl font-mono font-black text-white mt-2 flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                {selectedMode === 'prop' ? 'T-15m / T+30m' : 'T-5m / T+10m'}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                Suspends order creation around US CPI, NFP & FOMC
              </div>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Position Sizing Logic</div>
              <div className="text-xl font-mono font-bold text-[#D4AF37] mt-3">
                {selectedMode === 'prop' ? '0.25% Fixed Risk / ATR' : 'Dynamic Volatility / Kelly'}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                Zero Martingale, zero uncapped grid scaling
              </div>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Average Win Rate / Profit Factor</div>
              <div className="text-3xl font-mono font-black text-white mt-2">
                {selectedMode === 'prop' ? '1.82 PF' : '2.14 PF'}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                68.4% verified win rate across 10,000+ test trades
              </div>
            </div>
          </div>
        </section>

        {/* Competitive Moat: Zero Master-Password Sharing Architecture */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="bg-gradient-to-br from-[#0D121D] via-[#090D15] to-[#0D121D] border border-[#D4AF37]/30 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
            <div className="max-w-3xl mb-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-bold uppercase tracking-wider mb-3">
                <Lock className="w-3.5 h-3.5" /> Security Moat
              </div>
              <h3 className="text-2xl sm:text-4xl font-black uppercase text-white tracking-tight">
                Zero Master-Password Sharing: <br />
                The <span className="text-[#D4AF37]">IFXTradesGateway.mq5</span> Architecture
              </h3>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                Unlike consumer bot SaaS platforms that demand your live MT5 broker login and master password to trade in the cloud, IFXTrades utilizes an encrypted local Named-Pipe bridge. Your capital and trading credentials never leave your local VPS or desktop.
              </p>
            </div>

            {/* Architecture Flow Diagram */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
              <div className="bg-[#06080D] border border-white/10 rounded-xl p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-4">
                  <Server className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">Client MT5 Terminal</h4>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Runs directly on trader's machine or VPS. Holds broker credentials safely in Windows DPAPI vault.
                </p>
                <div className="mt-4 inline-block text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                  PASSWORD STAYS LOCAL
                </div>
              </div>

              <div className="bg-[#06080D] border border-[#D4AF37]/40 rounded-xl p-6 text-center shadow-lg shadow-[#D4AF37]/5">
                <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mx-auto mb-4">
                  <Key className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">IFX Local Named-Pipe</h4>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Encrypted IPC pipe receives strategy telemetry and verified license tokens via SHA-256 HMAC.
                </p>
                <div className="mt-4 inline-block text-[10px] font-mono font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 rounded">
                  ENCRYPTED LOCAL BRIDGE
                </div>
              </div>

              <div className="bg-[#06080D] border border-white/10 rounded-xl p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center mx-auto mb-4">
                  <Activity className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">IFX Cloud Telemetry</h4>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Pushes macro news kill-switch triggers and regime volatility indicators to client terminals.
                </p>
                <div className="mt-4 inline-block text-[10px] font-mono font-bold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded">
                  ZERO ORDER INTERCEPTION
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Activation Flow */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight">
              3-Step Algo Activation Flow
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              Start trading with the IFX Execution Engine in under 5 minutes without subscription lock-ins.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6 relative">
              <span className="text-3xl font-black font-mono text-[#D4AF37]/40 absolute top-4 right-6">01</span>
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white font-bold mb-4">
                1
              </div>
              <h3 className="text-lg font-bold text-white">Create Partner Account</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Register with one of our vetted Tier-1 Execution Partner brokers (Vantage, IC Markets, FXTM) to receive $0/mo subsidized algo access through volume rebates.
              </p>
              <Link to="/marketplace" className="inline-flex items-center gap-1 text-xs text-[#D4AF37] font-bold mt-4 hover:underline">
                View Vetted Brokers <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6 relative">
              <span className="text-3xl font-black font-mono text-[#D4AF37]/40 absolute top-4 right-6">02</span>
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white font-bold mb-4">
                2
              </div>
              <h3 className="text-lg font-bold text-white">Generate License Token</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Input your partner account MT5 number in your dashboard to generate your instant cryptographically signed license token.
              </p>
              <Link to="/contact" className="inline-flex items-center gap-1 text-xs text-[#D4AF37] font-bold mt-4 hover:underline">
                Request License Token <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6 relative">
              <span className="text-3xl font-black font-mono text-[#D4AF37]/40 absolute top-4 right-6">03</span>
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white font-bold mb-4">
                3
              </div>
              <h3 className="text-lg font-bold text-white">Attach to MT5 Chart</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Drag `IFX_ExecutionGateway.ex5` onto XAUUSD or EURUSD chart on M15 timeframe. The engine immediately validates token and arms the news kill-switch.
              </p>
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-bold mt-4">
                <CheckCircle2 className="w-3.5 h-3.5" /> Ready for Live Execution
              </span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Algorithms;
