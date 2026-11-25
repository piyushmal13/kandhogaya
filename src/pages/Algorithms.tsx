import React from "react";
import { PageMeta } from "../components/site/PageMeta";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";
import { CinematicTerminalExplainer } from "../components/explainers/CinematicTerminalExplainer";
import {
  Cpu,
  FileText,
  CheckCircle2,
  Code2,
  BookOpen,
  ArrowRight,
  Shield,
  Layers,
  Terminal,
  Clock,
  Sparkles
} from "lucide-react";

export const Algorithms: React.FC = () => {
  const scrollToReview = () => {
    const el = document.getElementById("project-review");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      <PageMeta
        title="Custom Trading Algorithm Development | IFXTrades"
        description="Have a trading strategy with rules you can explain? IFXTrades builds custom trading software around your requirements. Transparent process, written scope, and test criteria before development starts."
        path="/algorithms"
        keywords={[
          "custom trading algorithm development",
          "bespoke algo engineering",
          "MQL5 development",
          "MQL4 expert advisor",
          "PineScript strategy",
          "Python trading bot",
          "cTrader cBot development",
          "FIX protocol execution",
          "algorithmic trading software"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Hero Section */}
        <section className="relative pt-16 pb-16 border-b border-white/5 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.08),transparent_70%)] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-black uppercase tracking-[0.2em] mb-6">
              <Cpu className="w-4 h-4" /> Bespoke Algo Engineering
            </div>

            <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
              Custom trading <br />
              <span className="text-[#D4AF37]">algorithm development</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto mt-5 leading-relaxed font-sans">
              Have a trading strategy with rules you can explain? IFXTrades builds custom trading software around your requirements. Before development starts, we agree on the platform, deliverables, and how the software will be tested.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
              <button
                type="button"
                onClick={scrollToReview}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-sm uppercase tracking-wider hover:bg-[#E8CC91] transition-all shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
              >
                Request a project review <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Cinematic MQL5 / Python Scope Walkthrough */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
          <CinematicTerminalExplainer variant="algos" />
        </section>

        {/* 5-Step Process Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold">
              Engineering Lifecycle
            </h2>
            <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
              Five steps from concept to production
            </h3>
            <p className="text-sm text-slate-400 mt-2">
              Every custom engagement follows a clear, milestone-driven protocol with zero ambiguous handoffs.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              {
                step: "01",
                title: "Request a review",
                desc: "Submit your execution platform, markets traded, and high-level strategy overview."
              },
              {
                step: "02",
                title: "Clarify the rules",
                desc: "We verify indicators, entry/exit triggers, position sizing logic, and session filters."
              },
              {
                step: "03",
                title: "Scope & quote",
                desc: "Approve a written technical specification, fixed project quote, and test criteria."
              },
              {
                step: "04",
                title: "Build and test",
                desc: "Engineered cleanly with robust error handling and verified against defined test benchmarks."
              },
              {
                step: "05",
                title: "Handover",
                desc: "Receive complete source code, compiled binaries, installation steps, and test notes."
              }
            ].map((s) => (
              <div
                key={s.step}
                className="bg-[#0D121D] border border-white/10 rounded-2xl p-6 flex flex-col justify-between hover:border-[#D4AF37]/30 transition-colors"
              >
                <div>
                  <span className="text-xs font-mono font-bold text-[#D4AF37] mb-2 block">{s.step}</span>
                  <h4 className="text-base font-bold text-white mb-2">{s.title}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4 Concrete Deliverables */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/5">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold">
              Clear Outcomes
            </h2>
            <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
              Four concrete project deliverables
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mb-4">
                <FileText className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Written Scope</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Full technical specification detailing execution triggers, risk caps, configurable inputs, and edge-case handling.
              </p>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Agreed Test Criteria</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Explicit acceptance benchmarks across spread tolerance, slippage limits, and market session edge conditions.
              </p>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[#38BDF8] flex items-center justify-center mb-4">
                <Code2 className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Software Deliverables</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Production-ready, thoroughly commented source code and compiled executable files ready for deployment.
              </p>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 flex items-center justify-center mb-4">
                <BookOpen className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Handover Documentation</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Comprehensive setup guide, runtime configuration instructions, and verified test results for your records.
              </p>
            </div>
          </div>
        </section>

        {/* Supported Platforms */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/5">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-slate-400 mb-2 font-bold">
              Engineering Stack
            </h2>
            <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white">
              Supported Platforms &amp; Execution Frameworks
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { name: "MetaTrader 5", lang: "MQL5", icon: "MT5" },
              { name: "MetaTrader 4", lang: "MQL4", icon: "MT4" },
              { name: "TradingView", lang: "PineScript", icon: "TV" },
              { name: "Python", lang: "AsyncIO / WS", icon: "PY" },
              { name: "cTrader", lang: "cBot / C#", icon: "CT" },
              { name: "FIX Protocol", lang: "FIX 4.4 / 5.0", icon: "FIX" }
            ].map((p) => (
              <div
                key={p.name}
                className="bg-[#0D121D] border border-white/10 rounded-xl p-4 text-center hover:border-[#D4AF37]/30 transition-colors"
              >
                <div className="text-xs font-mono font-bold text-[#D4AF37] mb-1">{p.icon}</div>
                <div className="text-sm font-bold text-white">{p.name}</div>
                <div className="text-xs text-slate-400">{p.lang}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Canonical Intake Section */}
        <section id="project-review" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center mb-10">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold">
              Initiate Project
            </h2>
            <h3 className="text-3xl font-black uppercase tracking-tight text-white">
              Request a project review
            </h3>
            <p className="text-sm text-slate-400 mt-2 max-w-lg mx-auto">
              Tell us about your strategy logic, markets, and preferred execution platform. A lead engineer will review and respond with scoping questions.
            </p>
          </div>

          <ProjectReviewIntake />
        </section>
      </div>
    </>
  );
};

export default Algorithms;
