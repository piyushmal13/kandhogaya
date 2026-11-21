import React from "react";
import { Link } from "react-router-dom";
import {
  Radar,
  Cpu,
  TrendingUp,
  Layers,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Zap,
  Lock,
  ChevronRight
} from "lucide-react";

interface Pillar {
  number: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  link: string;
  badge: string;
}

const PILLARS: Pillar[] = [
  {
    number: "01",
    title: "Market Intelligence",
    subtitle: "AI-Filtered Macro & Volatility Terminal",
    description: "Real-time economic event telemetry, central bank policy reaction scoring, and pre-news volatility shield algorithms that protect accounts from toxic liquidity spikes.",
    highlights: ["FOMC, ECB & BOJ Policy Telemetry", "Event Volatility Countdown Shield", "Disaggregated CFTC COT Positioning"],
    link: "/intelligence",
    badge: "Live Telemetry"
  },
  {
    number: "02",
    title: "Algorithmic Technology",
    subtitle: "CHIMERA EA v2.0 & Token Gateway",
    description: "High-frequency MQL5 algorithmic systems with prop-firm safe drawdown ceilings (<4.5%) and our proprietary named-pipe gateway eliminating master-password sharing.",
    highlights: ["Encrypted MT5 Gateway Bridge", "<4.5% Prop Firm Drawdown Ceiling", "Automated Macro News Kill-Switch"],
    link: "/algorithms",
    badge: "MQL5 / C++"
  },
  {
    number: "03",
    title: "Broker Growth (B2B)",
    subtitle: "Master-IB Scaling & Depositor Retention",
    description: "Full-stack commercial revenue acceleration for brokerage principals, liquidity heads, and master-IB networks across India, the GCC, and Southeast Asia.",
    highlights: ["Sub-$45 CPA Acquisition Funnels", "Multi-tier IB Rebate Architecture", "Turnkey Financial Creator (KOL) Ops"],
    link: "/brokers",
    badge: "Enterprise BD"
  },
  {
    number: "04",
    title: "Execution Partners",
    subtitle: "Vetted Raw-Spread Liquidity Matrix",
    description: "We audit and curate Tier-1 regulated multi-asset brokers with 0.0 pip spreads, Equinix NY4/LD4 cross-connects, and automated weekly IB rebate cashback.",
    highlights: ["Raw ECN Spreads From 0.0 Pips", "Automated Weekly Volume Cash Rebates", "Sponsored $0/mo Algorithmic Licenses"],
    link: "/marketplace",
    badge: "0.0 Pips ECN"
  },
  {
    number: "05",
    title: "Institutional Academy",
    subtitle: "Sunday Live Webinars & $10 Survival Playbook",
    description: "Non-discretionary quantitative education. Access weekly live London/NY market breakdowns and the comprehensive 140+ page Global Trader's Survival Manual.",
    highlights: ["Weekly Live Sunday Market Breakdown", "$10 Global Trader's Survival Playbook", "Private Economic Calendar Web App"],
    link: "/academy",
    badge: "Live Sessions"
  }
];

export const FivePillarsGrid: React.FC = () => {
  return (
    <section className="py-24 bg-[#06080D] relative border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        
        {/* Section Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
            <Layers className="w-3.5 h-3.5" />
            Core Architecture
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] uppercase tracking-tight leading-tight">
            The Five Institutional <br />
            <span className="italic font-serif text-[#D4AF37]">Operating Pillars.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed max-w-2xl mx-auto font-normal">
            A cohesive quantitative ecosystem connecting market intelligence, algorithmic execution, and B2B broker liquidity infrastructure.
          </p>
        </div>

        {/* 5-Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {PILLARS.map((pillar, idx) => (
            <div
              key={pillar.number}
              className={`rounded-3xl border border-[#D4AF37]/25 bg-[#0D121D] p-8 flex flex-col justify-between hover:border-[#D4AF37] hover:shadow-[0_12px_40px_rgba(212,175,55,0.15)] transition-all duration-300 group relative ${
                idx === 3 || idx === 4 ? "lg:col-span-1.5" : ""
              }`}
            >
              <div className="space-y-6">
                
                {/* Card Top: Number + Badge */}
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-black text-[#D4AF37]">
                    {pillar.number}
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-[9px] font-mono font-bold tracking-wider uppercase bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/20">
                    {pillar.badge}
                  </span>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#D4AF37]/80 block font-mono">
                    {pillar.subtitle}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-[#F8FAFC] uppercase tracking-wide group-hover:text-[#D4AF37] transition-colors">
                    {pillar.title}
                  </h3>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed font-normal pt-1">
                    {pillar.description}
                  </p>
                </div>

                {/* Highlights List */}
                <div className="space-y-2 pt-4 border-t border-white/[0.06]">
                  {pillar.highlights.map((h, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-[#F8FAFC]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-8 mt-6 border-t border-white/[0.06]">
                <Link
                  to={pillar.link}
                  className="w-full inline-flex items-center justify-between px-4 py-3 rounded-xl border border-[#D4AF37]/30 bg-[#06080D] hover:bg-[#D4AF37] text-xs font-bold uppercase tracking-wider text-[#F8FAFC] hover:text-[#06080D] transition-all group-hover:border-[#D4AF37]"
                >
                  <span>Explore Pillar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
