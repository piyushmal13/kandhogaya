import React from "react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";
import { Cpu, FileText, CheckCircle2, Code2, BookOpen, Layers } from "lucide-react";

export const CustomRequestTerminal: React.FC = () => {
  return (
    <>
      <PageMeta
        title="Custom Trading Algorithm Development | Project Review"
        description="Have a trading strategy with rules you can explain? IFXTrades builds custom trading software around your requirements. Transparent process, written scope, and test criteria before development starts."
        path="/solutions/custom"
        keywords={[
          "custom trading algorithm development",
          "MQL5 development",
          "MQL4 development",
          "PineScript development",
          "Python trading bot",
          "cTrader cBot",
          "FIX protocol execution",
          "algorithmic trading engineering"
        ]}
      />

      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-24">
        <PageHero
          eyebrow="Bespoke Engineering Desk"
          title="Custom Trading"
          accentTitle="Algorithm Development"
          description="Have a trading strategy with rules you can explain? We build custom trading software around your specifications, agreeing on platform, deliverables, and test criteria upfront."
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          {/* 5-Step Process Summary Banner */}
          <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6 sm:p-8 mb-12 shadow-xl">
            <h2 className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-[#D4AF37] mb-6">
              The 5-Step Engineering Process
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { step: "01", title: "Request a review", desc: "Submit your platform, market, and rule summary." },
                { step: "02", title: "Clarify the rules", desc: "We review edge cases, indicators, and execution logic." },
                { step: "03", title: "Scope & quote", desc: "Approve a fixed written scope, price, and milestones." },
                { step: "04", title: "Build & test", desc: "Engineered and validated against agreed criteria." },
                { step: "05", title: "Handover", desc: "Clean source code, compiled binaries, and setup guide." }
              ].map((s) => (
                <div key={s.step} className="bg-[#06080D]/60 border border-white/5 rounded-xl p-4 flex flex-col justify-between">
                  <div className="text-xs font-mono font-bold text-[#D4AF37] mb-1">{s.step}</div>
                  <div className="text-sm font-bold text-white mb-1">{s.title}</div>
                  <div className="text-xs text-slate-400">{s.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Concrete Deliverables Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-14">
            <div className="bg-[#0D121D]/80 border border-white/5 rounded-xl p-5">
              <FileText className="w-5 h-5 text-[#D4AF37] mb-2" />
              <h3 className="text-sm font-bold text-white mb-1">Written Scope</h3>
              <p className="text-xs text-slate-400">Exact technical specifications, parameters, and input configurations.</p>
            </div>
            <div className="bg-[#0D121D]/80 border border-white/5 rounded-xl p-5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-2" />
              <h3 className="text-sm font-bold text-white mb-1">Agreed Test Criteria</h3>
              <p className="text-xs text-slate-400">Defined validation checklist across spreads, latency, and market sessions.</p>
            </div>
            <div className="bg-[#0D121D]/80 border border-white/5 rounded-xl p-5">
              <Code2 className="w-5 h-5 text-[#38BDF8] mb-2" />
              <h3 className="text-sm font-bold text-white mb-1">Software Deliverables</h3>
              <p className="text-xs text-slate-400">Complete, commented source code and production-compiled files.</p>
            </div>
            <div className="bg-[#0D121D]/80 border border-white/5 rounded-xl p-5">
              <BookOpen className="w-5 h-5 text-[#D4AF37] mb-2" />
              <h3 className="text-sm font-bold text-white mb-1">Handover Docs</h3>
              <p className="text-xs text-slate-400">Step-by-step installation instructions, parameter guide, and test runs.</p>
            </div>
          </div>

          {/* Form Anchor & Component */}
          <div id="project-review" className="max-w-4xl mx-auto">
            <ProjectReviewIntake />
          </div>

          {/* Supported Platforms */}
          <div className="mt-16 text-center">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-4">
              Supported Platforms &amp; Execution Environments
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {[
                "MetaTrader 5 (MQL5)",
                "MetaTrader 4 (MQL4)",
                "TradingView (PineScript)",
                "Python (Async/Websocket)",
                "cTrader (cBot / C#)",
                "FIX Protocol 4.4"
              ].map((platform) => (
                <span
                  key={platform}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0D121D] border border-white/10 text-xs font-medium text-slate-300"
                >
                  {platform}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
