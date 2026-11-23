import React from "react";
import { Link } from "react-router-dom";
import { BRANDING } from "../../constants/branding";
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
    <footer className="relative bg-[#06080D] border-t border-[#A66B45]/20 pt-20 pb-12 overflow-hidden text-[#CBD5E1]">
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[1200px] h-[350px] bg-[radial-gradient(ellipse_at_bottom,rgba(212,175,55,0.05),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        
        {/* Top Header Row: Brand + Global Presence Badges */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-12 border-b border-white/[0.08]">
          <div className="space-y-3 max-w-xl">
            <Link to="/" className="ifx-brand-lockup ifx-brand-lockup--dark" aria-label="IFXTrades home">
              <span className="ifx-brand-mark" aria-hidden="true">
                <img src={BRANDING.logoUrl} alt="" />
              </span>
              <span className="ifx-brand-word">Trades</span>
            </Link>
            <p className="text-xs text-[#CBD5E1] leading-relaxed font-normal">
              Trading tools, market research, education and technology pathways for retail traders and financial businesses.
            </p>
          </div>

        </div>

        {/* 5-Pillar Navigation Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 text-xs">
          
          {/* Pillar 1: Intelligence */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#A66B45] flex items-center gap-1.5">
              <Radar className="w-3.5 h-3.5 text-[#C99A77]" />
              01. Intelligence
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/intelligence" className="hover:text-[#A66B45] transition-colors flex items-center gap-1">
                  Market intelligence <ArrowUpRight className="w-3 h-3 text-white/30" />
                </Link>
              </li>
              <li>
                <Link to="/intelligence#calendar" className="hover:text-[#A66B45] transition-colors">
                  Economic calendar
                </Link>
              </li>
              <li>
                <Link to="/research" className="hover:text-[#A66B45] transition-colors">
                  Research library
                </Link>
              </li>
              <li>
                <Link to="/blog" className="hover:text-[#A66B45] transition-colors">
                  Market articles
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 2: Algorithmic Tech */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#A66B45] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#C99A77]" />
              02. Technology
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/algorithms" className="hover:text-[#A66B45] transition-colors flex items-center gap-1">
                  Algorithmic tools <ArrowUpRight className="w-3 h-3 text-white/30" />
                </Link>
              </li>
              <li>
                <Link to="/algorithms#gateway" className="hover:text-[#A66B45] transition-colors">
                  Gateway solutions
                </Link>
              </li>
              <li>
                <Link to="/solutions/bridge" className="hover:text-[#A66B45] transition-colors">
                  Platform integrations
                </Link>
              </li>
              <li>
                <Link to="/platforms" className="hover:text-[#A66B45] transition-colors">
                  Trading platforms
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 3: Risk Auditor */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#A66B45] flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#C99A77]" />
              03. Risk Auditor
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/auditor" className="hover:text-[#A66B45] transition-colors flex items-center gap-1 font-bold text-[#F8FAFC]">
                  Strategy auditor <ArrowUpRight className="w-3 h-3 text-[#A66B45]" />
                </Link>
              </li>
              <li>
                <Link to="/auditor#pine" className="hover:text-[#A66B45] transition-colors">
                  Pine Script tools
                </Link>
              </li>
              <li>
                <Link to="/auditor#mql5" className="hover:text-[#A66B45] transition-colors">
                  MQL5 risk review
                </Link>
              </li>
              <li>
                <Link to="/results" className="hover:text-[#A66B45] transition-colors">
                  Results & methodology
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 4: Execution Partners */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#A66B45] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#C99A77]" />
              04. Partners
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/partners" className="hover:text-[#A66B45] transition-colors flex items-center gap-1">
                  Partner portal <ArrowUpRight className="w-3 h-3 text-white/30" />
                </Link>
              </li>
              <li>
                <Link to="/marketplace" className="hover:text-[#A66B45] transition-colors">
                  Broker marketplace
                </Link>
              </li>
              <li>
                <Link to="/affiliate" className="hover:text-[#A66B45] transition-colors">
                  Rebate calculator
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-[#A66B45] transition-colors">
                  Pricing & programmes
                </Link>
              </li>
            </ul>
          </div>

          {/* Pillar 5: Academy & B2B */}
          <div className="space-y-4">
            <div className="font-mono text-[10px] font-black uppercase tracking-[0.25em] text-[#A66B45] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#C99A77]" />
              05. Academy &amp; B2B
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/academy" className="hover:text-[#A66B45] transition-colors flex items-center gap-1 font-bold text-[#A66B45]">
                  Webinars & events <ArrowUpRight className="w-3 h-3 text-[#A66B45]" />
                </Link>
              </li>
              <li>
                <Link to="/academy#pass" className="hover:text-[#A66B45] transition-colors">
                  Learning resources
                </Link>
              </li>
              <li>
                <Link to="/brokers" className="hover:text-[#A66B45] transition-colors">
                  B2B solutions
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#A66B45] transition-colors">
                  Contact IFXTrades
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Regulatory & Non-Broker Compliance Block */}
        <div className="p-6 rounded-2xl border border-[#A66B45]/30 bg-[#0D121D] space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#A66B45]">
            <ShieldCheck className="w-4 h-4 text-[#A66B45]" />
            Regulatory Compliance &amp; Technology Notice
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
            &copy; {new Date().getFullYear()} IFXTrades. All Rights Reserved.
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/privacy" className="hover:text-[#A66B45] transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-[#A66B45] transition-colors">Terms of Service</Link>
            <Link to="/risk" className="hover:text-[#A66B45] transition-colors">Risk Disclosure</Link>
          </div>
        </div>

      </div>
    </footer>
  );
};
