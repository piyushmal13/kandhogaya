import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ArrowRight,
  Terminal,
  Cpu,
  Layers,
  Sparkles,
  Lock,
  Play
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { getCourses } from "../services/apiHandlers";
import { Course } from "../types";

// Curated Institutional Fallback Curriculum (Ensures immediate authoritative presentation)
const INSTITUTIONAL_CURRICULUM: Array<{
  id: string;
  title: string;
  slug: string;
  description: string;
  level: "Foundation" | "Advanced Quant" | "Desk Lead";
  duration: string;
  modulesCount: number;
  featured: boolean;
  topics: string[];
}> = [
  {
    id: "inst-curriculum-1",
    title: "Systematic Algorithmic Engineering in MQL5 & C++",
    slug: "systematic-algorithmic-engineering",
    description:
      "A comprehensive blueprint for building institutional-grade Expert Advisors (EAs). Covers asynchronous execution loops, low-latency state machines, Equinix NY4 socket bridge protocol, and dynamic spread filters.",
    level: "Advanced Quant",
    duration: "18.5 Hours",
    modulesCount: 12,
    featured: true,
    topics: [
      "MQL5 Event-driven Frameworks",
      "Order Routing & Slip Slippage Mitigation",
      "Dynamic Spread Ceilings & ATR Filters",
      "Backtesting & Monte Carlo Stress Testing"
    ]
  },
  {
    id: "inst-curriculum-2",
    title: "Macroeconomic Central Bank Telemetry & FX Order Flow",
    slug: "macroeconomic-central-bank-telemetry",
    description:
      "Deconstruct Federal Reserve, ECB, and BOJ policy reaction functions. Map interest rate differentials, Treasury term premia, and CFTC Commitments of Traders (COT) institutional positioning.",
    level: "Foundation",
    duration: "14 Hours",
    modulesCount: 9,
    featured: false,
    topics: [
      "OIS Swaps & Central Bank Reaction Models",
      "Treasury Yield Curve Telemetry (2Y/10Y)",
      "CFTC COT Disaggregated Breakdown",
      "High-Frequency Macro Release Profiling"
    ]
  },
  {
    id: "inst-curriculum-3",
    title: "Non-Gaussian Quantitative Risk & Capital Preservation",
    slug: "non-gaussian-risk-engineering",
    description:
      "Risk architecture for proprietary firms and multi-asset trading desks. Implement Value-at-Risk (VaR), Conditional VaR, volatility-adjusted position sizing, and maximum equity drawdown circuit breakers.",
    level: "Desk Lead",
    duration: "16 Hours",
    modulesCount: 11,
    featured: false,
    topics: [
      "Fat-tail Kurtosis & Black Swan Resiliency",
      "Kelly Criterion vs Fractional Risk Sizing",
      "Sharpe, Sortino & Omega Optimization",
      "Hard Execution Cutoffs & Auto-Deleveraging"
    ]
  },
  {
    id: "inst-curriculum-4",
    title: "Broker Liquidity Protocols & Execution Bridge Architecture",
    slug: "liquidity-protocols-bridge-architecture",
    description:
      "Understand how liquidity actually routes across Tier-1 Prime of Primes, aggregation engines, and cross-connect facilities. Optimize FIX 4.4 routing and sub-millisecond MT4/MT5 server configurations.",
    level: "Advanced Quant",
    duration: "12 Hours",
    modulesCount: 8,
    featured: false,
    topics: [
      "Prime of Prime (PoP) & ECN Liquidity Corridors",
      "FIX Protocol 4.4 Integration Mechanics",
      "Bridge Router Latency Profiling (NY4 / LD4)",
      "Toxic Flow Profiling & Spread Markup Modeling"
    ]
  }
];

export const Courses: React.FC = () => {
  const [selectedLevel, setSelectedLevel] = useState<string>("all");

  const { data: dbCourses = [] } = useQuery<Course[]>({
    queryKey: ["institutional_courses"],
    queryFn: () => getCourses(),
    staleTime: 300000,
  });

  const displayList = INSTITUTIONAL_CURRICULUM.filter(
    (item) => selectedLevel === "all" || item.level.toLowerCase() === selectedLevel.toLowerCase()
  );

  return (
    <main className="min-h-screen bg-[#0B0D10] text-[#F5F2EB] pt-28 pb-24 md:pt-36 md:pb-32 px-4 sm:px-6 relative overflow-hidden">
      <PageMeta
        title="Structured Institutional Trading Curriculum | IFXTrades Academy"
        description="Comprehensive quantitative trading curriculum. Master MQL5 algorithmic systems, central bank telemetry, and institutional risk preservation frameworks."
        path="/courses"
        keywords={[
          "institutional trading courses",
          "MQL5 quantitative curriculum",
          "forex algorithmic engineering course",
          "central bank macro trading",
          "quant trading desk education"
        ]}
      />

      {/* Atmospheric Backlight */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1200px] h-[500px] bg-[radial-gradient(ellipse_at_top,rgba(198,168,90,0.06),transparent_70%)]" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[400px] bg-[radial-gradient(ellipse_at_bottom_right,rgba(15,20,29,0.7),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10 space-y-16">
        
        {/* Header Section */}
        <div className="text-center space-y-5 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#C6A85A]/30 bg-[#C6A85A]/10 text-[#C6A85A] text-[10px] font-black uppercase tracking-[0.25em]">
            <BookOpen className="w-3.5 h-3.5 text-[#C6A85A]" />
            Pillar 5 · Academy &amp; Quantitative Curriculum
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#F5F2EB] uppercase tracking-tight leading-[1.05]">
            Structured <br />
            <span className="italic font-serif text-[#C6A85A]">Institutional Curriculum.</span>
          </h1>

          <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed max-w-2xl mx-auto font-normal">
            No retail lagging indicators or speculative psychology. Pure deterministic engineering, central bank macroeconomic telemetry, and systematic algorithmic execution logic designed by active desk architects.
          </p>

          {/* Level Filter Tabs */}
          <div className="flex items-center justify-center gap-2 pt-4">
            {["all", "Foundation", "Advanced Quant", "Desk Lead"].map((level) => (
              <button
                key={level}
                onClick={() => setSelectedLevel(level)}
                className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  selectedLevel.toLowerCase() === level.toLowerCase()
                    ? "bg-[#C6A85A] text-[#0B0D10] shadow-lg shadow-[#C6A85A]/20"
                    : "border border-white/10 bg-white/[0.02] text-white/50 hover:text-white hover:bg-white/5"
                }`}
              >
                {level === "all" ? "All Modules" : level}
              </button>
            ))}
          </div>
        </div>

        {/* Featured Curriculum Banner */}
        <div className="rounded-3xl border border-[#C6A85A]/30 bg-[#0F141D] p-8 sm:p-12 relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-[radial-gradient(circle_at_top_right,rgba(198,168,90,0.12),transparent_70%)] pointer-events-none" />
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 rounded-full bg-[#C6A85A]/20 border border-[#C6A85A]/40 text-[#C6A85A] text-[9px] font-black uppercase tracking-widest">
                  Flagship Track
                </span>
                <span className="text-[10px] text-[#8A9AAB] uppercase tracking-wider font-mono">
                  18.5 Hours · 12 Modules · MQL5 Source Code Included
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#F5F2EB] uppercase tracking-wide">
                Systematic Algorithmic Engineering in MQL5 &amp; C++
              </h2>
              <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed max-w-2xl font-normal">
                Master the full lifecycle of quantitative execution bots. Learn socket programming, asynchronous order sending, low-latency event-driven architecture, and deterministic risk management.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/webinars"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/20 cursor-pointer"
                >
                  Join Live Desk Masterclass <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <a
                  href="/#manual"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[#F5F2EB] text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  Download Syllabus PDF
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 p-6 rounded-2xl border border-white/10 bg-[#0B0D10]/80 space-y-4 font-mono text-xs">
              <div className="flex items-center justify-between text-white/50 border-b border-white/10 pb-3">
                <span className="text-[10px] uppercase font-bold">Desk Verification</span>
                <span className="text-emerald-400 font-bold">100% Passed</span>
              </div>
              <div className="space-y-2 text-[11px] text-[#8A9AAB]">
                <div className="flex items-center justify-between">
                  <span>Architecture:</span>
                  <span className="text-[#F5F2EB]">MT5 / FIX 4.4</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Code Artifacts:</span>
                  <span className="text-[#F5F2EB]">Full Source (.mq5)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Co-location Specs:</span>
                  <span className="text-[#F5F2EB]">Equinix NY4</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Certificate:</span>
                  <span className="text-[#C6A85A]">Institutional Desk Pass</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {displayList.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="rounded-3xl border border-white/[0.08] bg-[#0F141D] p-8 flex flex-col justify-between hover:border-[#C6A85A]/40 transition-all duration-300 group"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[9px] font-black uppercase tracking-widest text-[#C6A85A]">
                    {item.level}
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] text-white/40 font-mono">
                    <Clock className="w-3.5 h-3.5" /> {item.duration} · {item.modulesCount} Modules
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-[#F5F2EB] group-hover:text-[#C6A85A] transition-colors uppercase tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#8A9AAB] leading-relaxed font-normal">
                    {item.description}
                  </p>
                </div>

                {/* Topics list */}
                <div className="space-y-2 pt-2 border-t border-white/[0.05]">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/30">Key Syllabus Units:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {item.topics.map((topic, i) => (
                      <div key={i} className="flex items-start gap-2 text-[11px] text-[#F5F2EB]/80">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A85A] shrink-0 mt-0.5" />
                        <span>{topic}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-8 flex items-center justify-between border-t border-white/[0.05] mt-6">
                <Link
                  to="/webinars"
                  className="inline-flex items-center gap-2 text-xs font-bold text-[#C6A85A] hover:text-[#d8b96a] uppercase tracking-wider group-hover:translate-x-1 transition-all"
                >
                  Join Desk Track <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <a
                  href="/#manual"
                  className="text-[10px] text-white/40 hover:text-white uppercase tracking-widest font-mono transition-colors"
                >
                  Review Manual Chapter
                </a>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Bottom Institutional Disclaimer */}
        <div className="p-6 rounded-2xl border border-white/5 bg-[#0B0D10] text-center max-w-2xl mx-auto space-y-2">
          <ShieldCheck className="w-5 h-5 text-[#C6A85A] mx-auto" />
          <p className="text-[10px] text-[#8A9AAB] uppercase tracking-wider leading-relaxed">
            All educational curricula are non-discretionary and quantitative. We do not provide financial advice, managed account services, or capital guarantees.
          </p>
        </div>

      </div>
    </main>
  );
};
