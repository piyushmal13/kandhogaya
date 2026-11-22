import React from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Globe,
  Terminal,
  Cpu,
  Building2,
  BookOpen,
  ArrowUpRight,
  Lock,
  Layers,
  Send,
  Radar
} from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="relative bg-[#06080D] border-t border-[#D4AF37]/20 pt-20 pb-12 overflow-hidden text-[#CBD5E1]">
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[1200px] h-[350px] bg-[radial-gradient(ellipse_at_bottom,rgba(212,175,55,0.05),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        
        {/* Top Header Row: Brand + Global Presence Badges */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-12 border-b border-white/[0.08]">
          <div className="space-y-3 max-w-xl">
            <Link to="/" className="flex items-center gap-3">
              <div className="flex h-11 w-auto min-w-10 max-w-[168px] shrink-0 items-center justify-center overflow-visible bg-transparent sm:h-12">
                <img src="/logo.png" alt="IFX Trades" width={168} height={48} className="block h-full w-auto max-h-full max-w-full rounded-none border-0 object-contain object-center" />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-lg text-[#F8FAFC] tracking-[0.2em] uppercase">
                  IFX<span className="text-[#D4AF37]">TRADES</span>
                </span>
                <span className="px-2 py-0.5 rounded text-[8.5px] font-black uppercase tracking-widest bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                  EST. 2018
                </span>
              </div>
            </Link>
            <p className="text-xs text-[#CBD5E1] leading-relaxed font-normal">
              The global institutional powerhouse for algorithmic forex networks, macroeconomic intelligence, and B2B broker growth infrastructure.
            </p>
          </div>

          {/* Global Presence Hubs */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-white/40">
              Active Regional Hubs:
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              {["Dubai • DIFC", "Bangkok • IB Desk", "London • NY4/LD4", "Mumbai • Quant Lab"].map((hub) => (
                <span
                  key={hub}
                  className="px-3 py-1 rounded-full bg-[#0D121D] border border-[#D4AF37]/30 text-[#F8FAFC] font-semibold text-[10px]"
                >
                  {hub}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 5-Pillar Navigation Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 text-xs">
          
          {/* Pillar 1: Intelligence */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#D4AF37] flex items-center gap-1.5">
              <Radar className="w-3.5 h-3.5 text-[#38BDF8]" />
              01. Intelligence
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/intelligence" className="hover:text-[#D4AF37] transition-colors flex items-center gap-1">
                  Macro Terminal <ArrowUpRight className="w-3 h-3 text-white/30" />
                </Link>
              </li>
              <li>
                <Link to="/intelligence#calendar" className="hover:text-[#D4AF37] transition-colors">
                  Economic Calendar Shield
                </Link>
              </li>
              <li>
                <Link to="/research" className="hover:text-[#D4AF37] transition-colors">
                  Central Bank Telemetry
                </Link>
              </li>
              <li>
                <Link to="/blog" className="hover:text-[#D4AF37] transition-colors">
                  Daily Desk Briefs
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 2: Algorithmic Tech */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#D4AF37] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />
              02. Technology
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/algorithms" className="hover:text-[#D4AF37] transition-colors flex items-center gap-1">
                  White-Box Algo Engine <ArrowUpRight className="w-3 h-3 text-white/30" />
                </Link>
              </li>
              <li>
                <Link to="/algorithms#gateway" className="hover:text-[#D4AF37] transition-colors">
                  Token Gateway Bridge
                </Link>
              </li>
              <li>
                <Link to="/solutions/bridge" className="hover:text-[#D4AF37] transition-colors">
                  MT4/MT5 Bridge
                </Link>
              </li>
              <li>
                <Link to="/platforms" className="hover:text-[#D4AF37] transition-colors">
                  Platform Suite
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 3: Risk Auditor */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#D4AF37] flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#38BDF8]" />
              03. Risk Auditor
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/auditor" className="hover:text-[#D4AF37] transition-colors flex items-center gap-1 font-bold text-[#F8FAFC]">
                  Free Script Auditor <ArrowUpRight className="w-3 h-3 text-[#D4AF37]" />
                </Link>
              </li>
              <li>
                <Link to="/auditor#pine" className="hover:text-[#D4AF37] transition-colors">
                  Pine Script Scanner
                </Link>
              </li>
              <li>
                <Link to="/auditor#mql5" className="hover:text-[#D4AF37] transition-colors">
                  MQL5 Drawdown Audit
                </Link>
              </li>
              <li>
                <Link to="/results" className="hover:text-[#D4AF37] transition-colors">
                  Desk Track Records
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 4: Execution Partners */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#D4AF37] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#38BDF8]" />
              04. Partners
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/partners" className="hover:text-[#D4AF37] transition-colors flex items-center gap-1">
                  Master-IB Portal <ArrowUpRight className="w-3 h-3 text-white/30" />
                </Link>
              </li>
              <li>
                <Link to="/marketplace" className="hover:text-[#D4AF37] transition-colors">
                  Vetted Broker Matrix
                </Link>
              </li>
              <li>
                <Link to="/affiliate" className="hover:text-[#D4AF37] transition-colors">
                  IB Rebate Calculator
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-[#D4AF37] transition-colors">
                  Rebate Subsidies ($0/mo)
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 5: Academy & B2B */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#D4AF37] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#38BDF8]" />
              05. Academy &amp; B2B
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/academy" className="hover:text-[#D4AF37] transition-colors flex items-center gap-1 font-bold text-[#D4AF37]">
                  Sunday Live Webinar <ArrowUpRight className="w-3 h-3 text-[#D4AF37]" />
                </Link>
              </li>
              <li>
                <Link to="/academy#pass" className="hover:text-[#D4AF37] transition-colors">
                  $10 Survival Manual &amp; App
                </Link>
              </li>
              <li>
                <Link to="/brokers" className="hover:text-[#D4AF37] transition-colors">
                  B2B Broker Growth Desk
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#D4AF37] transition-colors">
                  Institutional Inquiry
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Regulatory & Non-Broker Compliance Block */}
        <div className="p-6 rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#D4AF37]">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
            Permanent Institutional Compliance &amp; Technology Notice
          </div>
          <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
            <strong className="text-[#F8FAFC]">IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer.</strong> All algorithmic systems, indicators, research briefs, and software products are deployed exclusively in self-hosted, user-controlled environments or through independent, third-party regulated execution brokerages.
          </p>
          <p className="text-[10px] text-white/40 leading-relaxed font-mono">
            High-Risk Investment Warning: Trading foreign exchange, CFDs, and digital assets carries significant risk and can result in total loss of invested capital. Simulated backtests and historical performance metrics are not guarantees of future performance.
          </p>
        </div>

        {/* Base Copyright & Legal Links */}
        <div className="pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] font-mono text-white/40">
          <div>
            &copy; {new Date().getFullYear()} IFXTrades International Ltd. All Rights Reserved. Est. 2018.
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/privacy" className="hover:text-[#D4AF37] transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-[#D4AF37] transition-colors">Terms of Service</Link>
            <Link to="/risk" className="hover:text-[#D4AF37] transition-colors">Risk Disclosure</Link>
          </div>
        </div>

      </div>
    </footer>
  );
};
