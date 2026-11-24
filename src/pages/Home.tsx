import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  FileCode2,
  FileText,
  Lock,
  Layers,
  ShieldCheck,
  Terminal,
  Settings2,
  BookOpen,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";

export const Home: React.FC = () => {
  return (
    <>
      <PageMeta
        title="Custom Trading Algorithm Development | IFXTrades"
        description="Have a trading strategy with rules you can explain? IFXTrades builds custom trading software around your requirements. Before development starts, we agree on the platform, deliverables, and how the software will be tested."
        path="/"
        keywords={[
          "custom trading algorithm development",
          "MQL5 development",
          "MT5 custom expert advisor",
          "PineScript strategy development",
          "Python trading bot development",
          "cTrader algo development",
          "bespoke trading software",
        ]}
      />

      <main className="min-h-screen bg-[#06080D] text-white selection:bg-[#D4AF37] selection:text-[#06080D]">
        {/* =========================================================================
            SECTION 1: HERO
            Canonical Custom Trading Algorithm Development Hero
           ========================================================================= */}
        <section className="relative isolate overflow-hidden border-b border-white/[0.08] bg-[#06080D] pt-24 pb-20 md:pt-32 md:pb-28">
          {/* Subtle Ambient Radial Lighting */}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_20%,rgba(212,175,55,0.08),transparent_50%),radial-gradient(ellipse_at_80%_80%,rgba(56,189,248,0.04),transparent_50%)]" />

          {/* Micro-grid overlay */}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:4rem_4rem]" />

          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
            {/* Top Monospace Tag */}
            <div className="flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <span className="flex h-2 w-2 items-center justify-center">
                <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />
              </span>
              BESPOKE TRADING SOFTWARE & EXECUTION INFRASTRUCTURE
            </div>

            {/* Split Grid: Left Headline, Right Paragraph & CTAs */}
            <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
              <div>
                <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.04em] text-[#F8FAFC] sm:text-6xl lg:text-[72px]">
                  Custom trading algorithm development
                </h1>
              </div>

              <div className="lg:pl-6">
                <p className="text-base leading-8 text-[#CBD5E1] sm:text-lg">
                  Have a trading strategy with rules you can explain? IFXTrades builds custom trading software around your requirements. Before development starts, we agree on the platform, deliverables, and how the software will be tested.
                </p>

                {/* Primary & Secondary CTAs */}
                <div className="mt-8 flex flex-col gap-3.5 sm:flex-row">
                  <a
                    href="#project-review"
                    className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#D4AF37] px-7 py-4 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] shadow-lg shadow-[#D4AF37]/15 transition-all duration-300 hover:bg-[#E8CC91] hover:shadow-xl hover:shadow-[#D4AF37]/25 focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:outline-none"
                  >
                    <span>Request a project review</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>

                  <a
                    href="#process"
                    className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/20 bg-[#0D121D] px-7 py-4 font-mono text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 hover:border-[#D4AF37]/50 hover:bg-[#121824] focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:outline-none"
                  >
                    <span>Our 5-step process</span>
                    <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" />
                  </a>
                </div>
              </div>
            </div>

            {/* Core Architectural Guardrails */}
            <div className="mt-16 grid grid-cols-1 gap-4 border-t border-white/10 pt-8 sm:grid-cols-3">
              <div className="flex items-start gap-3">
                <Lock className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <div>
                  <div className="font-mono text-xs font-bold text-white uppercase tracking-wider">Zero Account Credential Sharing</div>
                  <div className="mt-1 text-xs text-slate-400">Never share live passwords or API secrets. Software is delivered as transparent source & binaries.</div>
                </div>
              </div>
              <div className="flex items-start gap-3 sm:border-l sm:border-white/10 sm:pl-6">
                <FileCheck2 className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                <div>
                  <div className="font-mono text-xs font-bold text-white uppercase tracking-wider">Agreed Test Criteria Upfront</div>
                  <div className="mt-1 text-xs text-slate-400">Every project includes predefined verification standards, slippage tolerance, and execution checks.</div>
                </div>
              </div>
              <div className="flex items-start gap-3 sm:border-l sm:border-white/10 sm:pl-6">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
                <div>
                  <div className="font-mono text-xs font-bold text-white uppercase tracking-wider">Fixed Written Scope & Quote</div>
                  <div className="mt-1 text-xs text-slate-400">Clear deliverables, explicit currency pricing, and zero hidden upsells or recurring lock-in.</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 2: OUR 5-STEP DEVELOPMENT PROCESS
            Request a project review → clarify the rules → approve a written scope and quote → build and test → handover
           ========================================================================= */}
        <section id="process" className="relative border-b border-white/[0.08] bg-[#06080D] py-20 md:py-28">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
            <div className="max-w-2xl">
              <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                01 / METHODOLOGY
              </div>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#F8FAFC] sm:text-5xl">
                The 5-step development process
              </h2>
              <p className="mt-4 text-base text-[#CBD5E1] leading-relaxed">
                From initial strategy concept to audited software deployment. Before development starts, we agree on the platform, deliverables, and how the software will be tested.
              </p>
            </div>

            {/* Steps Timeline Grid */}
            <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-5">
              {/* Step 1 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4 hover:border-[#D4AF37]/40 transition">
                <div className="font-mono text-2xl font-black text-[#D4AF37]">01</div>
                <h3 className="text-base font-bold text-white">Request a project review</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Submit your strategy overview, target platform, and execution goals through our canonical intake. No account credentials required.
                </p>
              </div>

              {/* Step 2 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4 hover:border-[#D4AF37]/40 transition">
                <div className="font-mono text-2xl font-black text-[#D4AF37]">02</div>
                <h3 className="text-base font-bold text-white">Clarify the rules</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Our quant engineers review entry triggers, invalidation conditions, position sizing formulas, and macro event filters to resolve edge cases.
                </p>
              </div>

              {/* Step 3 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4 hover:border-[#D4AF37]/40 transition">
                <div className="font-mono text-2xl font-black text-[#D4AF37]">03</div>
                <h3 className="text-base font-bold text-white">Approve scope & quote</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Receive a written specification, agreed test criteria, delivery milestones, and an itemized fixed quote with explicit currency.
                </p>
              </div>

              {/* Step 4 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4 hover:border-[#D4AF37]/40 transition">
                <div className="font-mono text-2xl font-black text-[#D4AF37]">04</div>
                <h3 className="text-base font-bold text-white">Build and test</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Clean-room algorithmic implementation followed by tick-level verification, slippage stress-testing, and latency benchmarking.
                </p>
              </div>

              {/* Step 5 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4 hover:border-[#D4AF37]/40 transition">
                <div className="font-mono text-2xl font-black text-[#D4AF37]">05</div>
                <h3 className="text-base font-bold text-white">Handover</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Delivery of complete source code, compiled binaries, installation guide, parameter cheat-sheet, and verification test logs.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 3: CONCRETE DELIVERABLES
            Written scope, agreed test criteria, software deliverables, handover documentation
           ========================================================================= */}
        <section className="relative border-b border-white/[0.08] bg-[#06080D] py-20 md:py-28">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
            <div className="max-w-2xl">
              <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                02 / WHAT YOU RECEIVE
              </div>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#F8FAFC] sm:text-5xl">
                Concrete project deliverables
              </h2>
              <p className="mt-4 text-base text-[#CBD5E1] leading-relaxed">
                Every bespoke algorithm engagement produces four concrete deliverables. Nothing is left ambiguous.
              </p>
            </div>

            <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Deliverable 1 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-7 space-y-4">
                <div className="h-10 w-10 rounded-xl bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37]">
                  <FileText className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-white">Written scope</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Comprehensive technical specification defining data sources, exact mathematical formulas, entry/exit logic, execution triggers, and risk constraints.
                </p>
                <ul className="text-[11px] text-slate-400 space-y-1.5 pt-2 border-t border-white/5 font-mono">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Logic & state transitions</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Risk limits & circuit breakers</li>
                </ul>
              </div>

              {/* Deliverable 2 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-7 space-y-4">
                <div className="h-10 w-10 rounded-xl bg-[#38BDF8]/10 flex items-center justify-center text-[#38BDF8]">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-white">Agreed test criteria</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Explicit pass/fail criteria agreed prior to coding. Verification against real historical tick data, slippage tolerance, and parameter sensitivity.
                </p>
                <ul className="text-[11px] text-slate-400 space-y-1.5 pt-2 border-t border-white/5 font-mono">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Real tick MAE/MFE validation</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Multi-market variance tests</li>
                </ul>
              </div>

              {/* Deliverable 3 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-7 space-y-4">
                <div className="h-10 w-10 rounded-xl bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37]">
                  <FileCode2 className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-white">Software deliverables</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Clean, production-grade source code and compiled executables (.ex5, .ex4, .pine, .py) formatted with modular architecture and transparent comments.
                </p>
                <ul className="text-[11px] text-slate-400 space-y-1.5 pt-2 border-t border-white/5 font-mono">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Source code + binaries</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Zero black-box dependencies</li>
                </ul>
              </div>

              {/* Deliverable 4 */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-7 space-y-4">
                <div className="h-10 w-10 rounded-xl bg-[#10B981]/10 flex items-center justify-center text-[#10B981]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-white">Handover documentation</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Complete operational manual covering installation, parameter configuration, recommended VPS specifications, and ongoing execution monitoring.
                </p>
                <ul className="text-[11px] text-slate-400 space-y-1.5 pt-2 border-t border-white/5 font-mono">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Installation walkthrough</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-[#10B981]" /> Input configuration guide</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 4: SUPPORTED PLATFORMS & FRAMEWORKS
           ========================================================================= */}
        <section className="relative border-b border-white/[0.08] bg-[#06080D] py-16">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
            <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37] mb-6">
              03 / SUPPORTED STACKS
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { name: "MetaTrader 5", tag: "MQL5", desc: "Expert Advisors & Indicators" },
                { name: "MetaTrader 4", tag: "MQL4", desc: "Legacy Bridge EAs" },
                { name: "TradingView", tag: "PineScript v5/v6", desc: "Strategies & Alerts" },
                { name: "Python Engine", tag: "AsyncIO / ccxt", desc: "Quantitative Execution" },
                { name: "cTrader", tag: "C# / .NET", desc: "cBots & Custom Indicators" },
                { name: "FIX Protocol", tag: "FIX 4.4 / 5.0", desc: "Direct Institutional API" },
              ].map((stack) => (
                <div key={stack.name} className="rounded-xl border border-white/10 bg-[#0D121D] p-4 text-left">
                  <div className="font-mono text-[10px] text-[#D4AF37] font-bold uppercase tracking-wider">{stack.tag}</div>
                  <div className="text-sm font-semibold text-white mt-1">{stack.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{stack.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 5: CANONICAL PROJECT INTAKE FORM
            Durable Persistence, Stable Submission Key & Idempotent Deduplication
           ========================================================================= */}
        <section id="project-review" className="relative border-b border-white/[0.08] bg-[#06080D] py-20 md:py-28">
          <div className="mx-auto max-w-[1000px] px-5 sm:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                04 / PROJECT INTAKE
              </div>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-[#F8FAFC] sm:text-5xl">
                Request a project review
              </h2>
              <p className="mt-4 text-base text-[#CBD5E1] leading-relaxed">
                Describe your strategy rules below. Our desk engineers will review your requirements, verify feasibility on your target platform, and prepare a written scope and quote.
              </p>
            </div>

            {/* Canonical Form Component */}
            <ProjectReviewIntake />
          </div>
        </section>

        {/* =========================================================================
            SECTION 6: REGULATORY & COMPLIANCE FOOTPRINT
           ========================================================================= */}
        <section className="relative bg-[#06080D] py-16">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10 text-center space-y-4">
            <div className="font-mono text-xs text-slate-500 uppercase tracking-widest">
              Dubai • Bangkok • London • Singapore | Established 2018 | Zero-Custody Protocol
            </div>
            <p className="text-xs text-slate-500 max-w-3xl mx-auto leading-relaxed">
              IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer. Custom algorithms are built purely to client specifications for self-hosted execution.
            </p>
          </div>
        </section>
      </main>
    </>
  );
};

export default Home;
