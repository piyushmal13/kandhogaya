import React from "react";
import { ArrowUpRight, ClipboardCheck, Code2, FileSearch, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

const workflow = [
  {
    number: "01",
    title: "Specification",
    description: "Define the instruments, platform, entry and exit rules, order types, operating limits, failure states and acceptance criteria with the client."
  },
  {
    number: "02",
    title: "Implementation",
    description: "Assess the target environment and implement the agreed logic in the appropriate supported language or platform. Compatibility is confirmed for the specified broker and terminal."
  },
  {
    number: "03",
    title: "Validation",
    description: "Review unit behaviour, historical test assumptions, out-of-sample results, spread, commission, slippage and forward testing. A backtest is not a live performance record."
  },
  {
    number: "04",
    title: "Handover and operation",
    description: "Document configuration, version, dependencies, monitoring, update responsibilities and support boundaries before the solution is considered for deployment."
  }
];

export const Algorithms: React.FC = () => (
  <div className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="Custom algorithm engineering | IFXTrades"
      description="Discuss custom, client-specified trading algorithm development and validation. Platform support, implementation scope, risk controls and delivery terms are established for each project."
      path="/algorithms"
      keywords={["custom trading algorithm development", "MQL4", "MQL5", "MT4", "MT5", "Python trading tools"]}
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
        <div>
          <p className="ifx-kicker mb-6 flex items-center gap-2"><Code2 size={15} /> Custom algorithm engineering</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Transparent logic. Defined scope. Tested assumptions.</h1>
          <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
            IFXTrades accepts enquiries about custom, client-specified algorithmic workflows for supported trading platforms and languages. The specification, implementation method, testing and handover depend on the project and its technical environment.
          </p>
          <div className="flex flex-wrap gap-3 mt-9">
            <Link to="/contact" className="ifx-button-primary">Discuss an algorithm requirement <ArrowUpRight size={14} /></Link>
            <Link to="/auditor" className="ifx-button-secondary">Review strategy analysis tools</Link>
          </div>
        </div>
        <div className="ifx-dark-panel p-8 sm:p-10">
          <p className="ifx-kicker !text-[#d29a70] mb-4">No black-box promise</p>
          <h2 className="ifx-display text-3xl mb-4">A specification is not a guarantee.</h2>
          <p className="text-sm leading-7 text-white/70">No win rate, profit factor, drawdown ceiling, prop-firm pass, execution speed or future return is promised. Broker rules and market conditions can invalidate a strategy or cause losses.</p>
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10 py-14 md:py-20">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="ifx-kicker mb-3">Project workflow</p>
          <h2 className="ifx-display text-4xl sm:text-5xl">From a documented idea to a reviewed implementation.</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {workflow.map(step => (
            <article key={step.number} className="ifx-panel p-7 sm:p-9">
              <div className="flex items-center justify-between mb-8">
                <span className="font-mono text-xs" style={{ color: "var(--ifx-editorial-copper-dark)" }}>{step.number}</span>
                <ClipboardCheck size={21} strokeWidth={1.5} />
              </div>
              <h3 className="ifx-display text-2xl sm:text-3xl mb-3">{step.title}</h3>
              <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>{step.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10 pb-16">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-4">
        <div className="ifx-panel p-8 sm:p-10">
          <FileSearch size={22} className="mb-7" />
          <h2 className="ifx-display text-3xl mb-4">What validation should include</h2>
          <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>Data provenance, assumptions, sample size, in-sample and out-of-sample periods, spread, commission, slippage, rejected orders, drawdown, exposure, and operational failure cases.</p>
        </div>
        <div className="ifx-dark-panel p-8 sm:p-10">
          <ShieldCheck size={22} className="mb-7 text-[#d29a70]" />
          <h2 className="ifx-display text-3xl mb-4">Protect your trading account</h2>
          <p className="text-sm leading-7 text-white/70">Never share master passwords, private keys or account credentials through a general enquiry. Test software in a suitable non-live environment and independently verify broker and prop-firm rules.</p>
        </div>
      </div>
    </section>
  </div>
);

export default Algorithms;
