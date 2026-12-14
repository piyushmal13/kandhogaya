import React from "react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";
import {
  FileText,
  CheckCircle2,
  Code2,
  BookOpen,
  ArrowRight,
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
        description="If you can write down the rules of your strategy, IFXTrades builds custom white-box trading software to your specification, with fixed deliverables and test criteria agreed upfront."
        path="/algorithms"
        keywords={[
          "custom trading algorithm development",
          "custom algo engineering",
          "MQL5 development",
          "MQL4 expert advisor",
          "PineScript strategy",
          "Python trading bot",
          "cTrader cBot development",
          "FIX protocol execution",
          "algorithmic trading software"
        ]}
        structuredData={{
          "@context": "https://schema.org",
          "@type": "Service",
          "name": "Bespoke White-Box Algorithmic Trading Engineering",
          "provider": { "@type": "Organization", "name": "IFXTrades", "url": "https://www.ifxtrades.com" },
          "serviceType": "Custom MQL4, MQL5, Python, PineScript & cTrader Software Engineering",
          "url": "https://www.ifxtrades.com/algorithms",
        }}
      />

      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-24">
        <PageHero
          eyebrow="Custom Software Development"
          title="Custom trading"
          accentTitle="algorithm builds"
          description="If you can write down the rules of your strategy, we can build the software. You sign off on the platform, technical spec, deliverables, and test checks before any coding starts."
          actions={
            <button
              type="button"
              onClick={scrollToReview}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#D4AF37] px-6 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] transition-all hover:bg-[#E8CC91] shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
            >
              Request a project review <ArrowRight className="w-4 h-4" />
            </button>
          }
        />

        {/* 5-Step Process Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-2xl mb-10">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold">
              How a build runs
            </h2>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Five steps from rules to code
            </h3>
            <p className="text-sm text-[#D1D5DB] mt-2">
              Rules, spread limits, and disconnect handling are locked in writing before testing starts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              {
                step: "01",
                title: "Request a review",
                desc: "Share your target platform, traded markets, and entry and exit rules."
              },
              {
                step: "02",
                title: "Clarify the rules",
                desc: "We confirm indicators, position sizing, session filters, and disconnect or spread checks."
              },
              {
                step: "03",
                title: "Scope & quote",
                desc: "You approve a written specification, a fixed price, and the acceptance test checks."
              },
              {
                step: "04",
                title: "Build and test",
                desc: "We write the software with error and reconnect handling, then verify it against the agreed tests."
              },
              {
                step: "05",
                title: "Handover",
                desc: "You receive the full source code, compiled binaries, setup instructions, and test logs."
              }
            ].map((s) => (
              <div
                key={s.step}
                className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6 flex flex-col justify-between hover:border-[#D4AF37]/40 transition-colors"
              >
                <div>
                  <span className="text-xs font-mono font-bold text-[#D4AF37] mb-2 block">{s.step}</span>
                  <h4 className="text-base font-bold text-white mb-2">{s.title}</h4>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4 Concrete Deliverables */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/[0.08]">
          <div className="max-w-2xl mb-10">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold">
              Deliverables
            </h2>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              What you receive
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mb-4">
                <FileText className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Written scope</h4>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                A technical spec covering order triggers, risk caps, input parameters, and edge-case rules.
              </p>
            </div>

            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Agreed test criteria</h4>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                Written pass/fail checks for spread limits, slippage behavior, and session boundaries.
              </p>
            </div>

            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[#38BDF8] flex items-center justify-center mb-4">
                <Code2 className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Source &amp; binaries</h4>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                Commented source code and compiled files ready to install on your terminal or server.
              </p>
            </div>

            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 flex items-center justify-center mb-4">
                <BookOpen className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white mb-2">Setup &amp; test notes</h4>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                Installation instructions, parameter reference, and test output from the agreed checks.
              </p>
            </div>
          </div>
        </section>

        {/* Supported Platforms */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/[0.08]">
          <div className="max-w-2xl mb-8">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#38BDF8] mb-2 font-bold">
              Supported stack
            </h2>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Platforms and protocols we build for
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { name: "MetaTrader 5", lang: "MQL5", logo: "/metatrader5.svg" },
              { name: "MetaTrader 4", lang: "MQL4", logo: "/metatrader4.svg" },
              { name: "TradingView", lang: "PineScript", logo: "/tradingview.svg" },
              { name: "Python", lang: "AsyncIO / WS", logo: "/python.svg" },
              { name: "cTrader", lang: "cBot / C#", logo: "/ctrader.png" },
              { name: "FIX Protocol", lang: "FIX 4.4 / 5.0", logo: "/fix.svg" }
            ].map((p) => (
              <div
                key={p.name}
                className="bg-[#0E1628] border border-white/[0.12] rounded-xl p-4 text-center hover:border-[#D4AF37]/45 transition-colors"
              >
                <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/80 bg-white/95 p-2 shadow-sm">
                  <img src={p.logo} alt={`${p.name} logo`} className="h-7 w-7 object-contain" loading="lazy" />
                </div>
                <div className="text-sm font-bold text-white">{p.name}</div>
                <div className="text-xs text-[#CBD5E1]">{p.lang}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Canonical Intake Section */}
        <section id="project-review" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="mb-8">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold">
              Start a project
            </h2>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Request a project review
            </h3>
            <p className="text-sm text-[#D1D5DB] mt-2 max-w-xl">
              Tell us your strategy rules, markets, and platform. An engineer will review the brief and reply with scoping questions.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
              <Link to="/auditor" className="inline-flex items-center gap-1 font-semibold text-[#38BDF8] hover:underline">
                Test your strategy rules free first <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/pricing" className="inline-flex items-center gap-1 font-semibold text-[#D4AF37] hover:underline">
                View milestone terms &amp; pricing <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <ProjectReviewIntake />
        </section>
      </div>
    </>
  );
};

export default Algorithms;
