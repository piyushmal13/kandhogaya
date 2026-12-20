import { useFlags } from "../hooks/useFlags";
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
  const { flags } = useFlags();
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

      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-24 [[data-theme=pearl]_&]:text-[#0F172A]">
        <PageHero
          eyebrow="Custom Software Development"
          title="Custom trading"
          accentTitle="algorithm builds"
          description="If you can write down the rules of your strategy, we can build the software. You sign off on the platform, technical spec, deliverables, and test checks before any coding starts."
          actions={
            <div className="flex flex-wrap items-center gap-3">
            {flags.research_studio === true && (
              <Link to="/algorithms/studio" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-current px-5 text-sm font-semibold hover:underline">
                Open Research Studio <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
            <button
              type="button"
              onClick={scrollToReview}
              className="fi-btn-gold inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-6 font-mono text-xs font-bold uppercase tracking-wider text-[#05070B] transition-all hover:bg-[#E6C25A] shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
            >
              Request a project review <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            </div>
          }
        />

        {/* 5-Step Process Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold [[data-theme=pearl]_&]:text-[#7C5806]">
              How a build runs
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
              Five steps from rules to code
            </h2>
            <p className="text-sm text-[#D1D5DB] mt-2 [[data-theme=pearl]_&]:text-[#334155]">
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
                className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6 flex flex-col justify-between hover:border-[#D4AF37]/40 transition-colors [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm"
              >
                <div>
                  <span className="text-xs font-mono font-bold tabular-nums text-[#D4AF37] mb-2 block [[data-theme=pearl]_&]:text-[#7C5806]">{s.step}</span>
                  <h3 className="text-base font-bold text-[#F8FAFC] mb-2 [[data-theme=pearl]_&]:text-[#0F172A]">{s.title}</h3>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed [[data-theme=pearl]_&]:text-[#334155]">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4 Concrete Deliverables */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/[0.08] [[data-theme=pearl]_&]:border-slate-900/10">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold [[data-theme=pearl]_&]:text-[#7C5806]">
              Deliverables
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
              What you receive
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mb-4 [[data-theme=pearl]_&]:border-[#9A6F0C]/30 [[data-theme=pearl]_&]:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-[#7C5806]">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#F8FAFC] mb-2 [[data-theme=pearl]_&]:text-[#0F172A]">Written scope</h3>
              <p className="text-xs text-[#D1D5DB] leading-relaxed [[data-theme=pearl]_&]:text-[#334155]">
                A technical spec covering order triggers, risk caps, input parameters, and edge-case rules.
              </p>
            </div>

            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-4 [[data-theme=pearl]_&]:border-[#047857]/25 [[data-theme=pearl]_&]:bg-emerald-500/10 [[data-theme=pearl]_&]:text-[#047857]">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#F8FAFC] mb-2 [[data-theme=pearl]_&]:text-[#0F172A]">Agreed test criteria</h3>
              <p className="text-xs text-[#D1D5DB] leading-relaxed [[data-theme=pearl]_&]:text-[#334155]">
                Written pass/fail checks for spread limits, slippage behavior, and session boundaries.
              </p>
            </div>

            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[#38BDF8] flex items-center justify-center mb-4 [[data-theme=pearl]_&]:border-[#0369A1]/25 [[data-theme=pearl]_&]:bg-sky-500/10 [[data-theme=pearl]_&]:text-[#0369A1]">
                <Code2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#F8FAFC] mb-2 [[data-theme=pearl]_&]:text-[#0F172A]">Source &amp; binaries</h3>
              <p className="text-xs text-[#D1D5DB] leading-relaxed [[data-theme=pearl]_&]:text-[#334155]">
                Commented source code and compiled files ready to install on your terminal or server.
              </p>
            </div>

            <div className="bg-[#0E1628] border border-white/[0.12] rounded-2xl p-6 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#E6C25A] flex items-center justify-center mb-4 [[data-theme=pearl]_&]:border-[#9A6F0C]/30 [[data-theme=pearl]_&]:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-[#7C5806]">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#F8FAFC] mb-2 [[data-theme=pearl]_&]:text-[#0F172A]">Setup &amp; test notes</h3>
              <p className="text-xs text-[#D1D5DB] leading-relaxed [[data-theme=pearl]_&]:text-[#334155]">
                Installation instructions, parameter reference, and test output from the agreed checks.
              </p>
            </div>
          </div>
        </section>

        {/* Supported Platforms */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/[0.08] [[data-theme=pearl]_&]:border-slate-900/10">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#38BDF8] mb-2 font-bold [[data-theme=pearl]_&]:text-[#0369A1]">
              Supported stack
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
              Platforms and protocols we build for
            </h2>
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
                className="bg-[#0E1628] border border-white/[0.12] rounded-xl p-4 text-center hover:border-[#D4AF37]/45 transition-colors [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm"
              >
                <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/80 bg-white p-2 shadow-sm [[data-theme=pearl]_&]:border-slate-900/10">
                  <img
                    src={p.logo}
                    alt={`${p.name} logo`}
                    width={28}
                    height={28}
                    decoding="async"
                    className="h-7 w-7 rounded-md object-contain"
                    loading="lazy"
                  />
                </div>
                <div className="text-sm font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">{p.name}</div>
                <div className="text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:text-[#475569]">{p.lang}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Canonical Intake Section */}
        <section id="project-review" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="mb-8">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4AF37] mb-2 font-bold [[data-theme=pearl]_&]:text-[#7C5806]">
              Start a project
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
              Request a project review
            </h2>
            <p className="text-sm text-[#D1D5DB] mt-2 max-w-xl [[data-theme=pearl]_&]:text-[#334155]">
              Tell us your strategy rules, markets, and platform. An engineer will review the brief and reply with scoping questions.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <Link to="/auditor" className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[#38BDF8] hover:underline [[data-theme=pearl]_&]:text-[#0369A1]">
                Test your strategy rules free first <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/pricing" className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[#D4AF37] hover:underline [[data-theme=pearl]_&]:text-[#7C5806]">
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
