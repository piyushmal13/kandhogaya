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
        title="MT5 Trade Telemetry & Risk Directive Gateway | IFXTrades"
        description="IFXTradesGateway.mq5 sends closed-trade telemetry over HTTPS and retrieves account risk directives for trader-controlled MT5 strategy integrations."
        path="/algorithms"
        keywords={[
          "White-Box Algo Engine",
          "MQL5 expert advisor",
          "prop firm safe EA",
          "MT5 named pipe gateway",
          "zero password sharing algo",
          "institutional algorithmic trading",
          "MT5 trade telemetry",
          "account risk directives"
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
              A trader-controlled MT5 integration that sends closed-trade execution telemetry to IFXTrades over HTTPS and retrieves account risk directives. The gateway does not place orders or currently pause trading automatically around economic releases.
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

        {/* Implementation-backed Gateway Capabilities */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight">
              Verified Gateway Capabilities
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              The current gateway is a telemetry and risk-directive integration—not a cloud execution service.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Trade Telemetry</div>
              <div className="text-xl font-mono font-black text-white mt-3">Closed Deals</div>
              <p className="text-xs text-slate-400 mt-2">Sends symbol, direction, volume, prices, P&amp;L, commission, swap, MAE/MFE and entry spread.</p>
            </div>
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Risk Directives</div>
              <div className="text-xl font-mono font-black text-emerald-400 mt-3">Account Policy</div>
              <p className="text-xs text-slate-400 mt-2">Retrieves the account's trading permission and maximum lot ceiling when a valid sync token is configured.</p>
            </div>
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Macro Calendar</div>
              <div className="text-xl font-mono font-black text-amber-300 mt-3">Not Connected</div>
              <p className="text-xs text-slate-400 mt-2">Calendar releases are displayed separately. Automatic CPI, NFP or FOMC entry pauses are not currently wired into this gateway.</p>
            </div>
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Order Execution</div>
              <div className="text-xl font-mono font-black text-white mt-3">Trader-Controlled</div>
              <p className="text-xs text-slate-400 mt-2">A strategy must call CheckRiskDirectiveBeforeOrder before sending an order. IFXTrades does not execute retail orders in the cloud.</p>
            </div>
          </div>
        </section>

        {/* Security & Data Flow */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="bg-gradient-to-br from-[#0D121D] via-[#090D15] to-[#0D121D] border border-[#D4AF37]/30 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
            <div className="max-w-3xl mb-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-bold uppercase tracking-wider mb-3">
                <Lock className="w-3.5 h-3.5" /> Security Moat
              </div>
              <h3 className="text-2xl sm:text-4xl font-black uppercase text-white tracking-tight">
                Trader-Controlled MT5 Integration: <br />
                The <span className="text-[#D4AF37]">IFXTradesGateway.mq5</span> Architecture
              </h3>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                The Expert Advisor runs inside the trader's MT5 terminal. It sends configured trade telemetry to IFXTrades over HTTPS using an account sync token and retrieves risk directives. IFXTrades does not request the broker master password or execute retail orders from the cloud.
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
                  Runs on the trader's machine or VPS. Broker credentials remain inside the trader's MetaTrader environment.
                </p>
                <div className="mt-4 inline-block text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                  LOCAL MT5 SESSION
                </div>
              </div>

              <div className="bg-[#06080D] border border-[#D4AF37]/40 rounded-xl p-6 text-center shadow-lg shadow-[#D4AF37]/5">
                <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mx-auto mb-4">
                  <Key className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">HTTPS Sync Token</h4>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  The Expert Advisor calls the IFXTrades journal API over HTTPS and authenticates with the configured account sync token.
                </p>
                <div className="mt-4 inline-block text-[10px] font-mono font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 rounded">
                  HTTPS API INTEGRATION
                </div>
              </div>

              <div className="bg-[#06080D] border border-white/10 rounded-xl p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center mx-auto mb-4">
                  <Activity className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">IFX Cloud Telemetry</h4>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Returns account risk directives. The connected strategy is responsible for checking the directive before submitting an order.
                </p>
                <div className="mt-4 inline-block text-[10px] font-mono font-bold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded">
                  NO CLOUD ORDER EXECUTION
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
                Generate or request the account sync token from your IFXTrades account and configure it in the Expert Advisor inputs.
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
                Compile `IFXTradesGateway.mq5` in MetaEditor, configure the sync token, allow the IFXTrades API URL in MT5 WebRequest settings, and connect your strategy to CheckRiskDirectiveBeforeOrder.
              </p>
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-bold mt-4">
                <CheckCircle2 className="w-3.5 h-3.5" /> Integration Requires Configuration
              </span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Algorithms;
