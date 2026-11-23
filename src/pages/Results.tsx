import React from "react";
import { ArrowUpRight, ClipboardCheck, FileSearch, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

const publicationCriteria = [
  "A defined strategy, account type and reporting period.",
  "Clear distinction between live trading, demo, simulated and backtested results.",
  "Underlying source records and permission to publish the information.",
  "Calculation methodology, costs, spreads, fees, slippage and relevant assumptions.",
  "Risk measures, sample size, drawdown context and independent verification where claimed.",
];

export const Results: React.FC = () => (
  <div className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="Strategy reporting standards | IFXTrades"
      description="Learn how IFXTrades distinguishes live, simulated and backtested strategy information. No performance figures are presented without adequate provenance and publication evidence."
      path="/results"
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
        <div>
          <p className="ifx-kicker mb-6">Performance and reporting</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Evidence belongs behind every number.</h1>
          <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
            Strategy performance is meaningful only when its origin, timeframe, calculation method and risk are visible. We do not present sample charts, unverified database rows or backtests as audited live results.
          </p>
        </div>
        <div className="ifx-dark-panel p-8 sm:p-10">
          <div className="flex items-center gap-3 mb-5 text-[#d29a70]"><ShieldCheck size={21} /><span className="ifx-kicker !text-[#d29a70]">Publication standard</span></div>
          <h2 className="ifx-display text-3xl mb-4">No provenance, no performance claim.</h2>
          <p className="text-sm leading-7 text-white/70">A record is not labelled verified solely because it exists in a database. Verification status, ownership permissions, methodology and complete risk context must be available for review.</p>
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10 py-16 md:py-24">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-[.8fr_1.2fr] gap-12">
        <div>
          <p className="ifx-kicker mb-3">What must accompany a report</p>
          <h2 className="ifx-display text-4xl sm:text-5xl mb-5">A result without context is incomplete.</h2>
          <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>Before any strategy results appear publicly, the report must make these details understandable to the reader.</p>
        </div>
        <div className="ifx-panel p-7 sm:p-9">
          <ul className="space-y-5">
            {publicationCriteria.map((criterion, index) => (
              <li key={criterion} className="flex gap-4 text-sm leading-7">
                <span className="font-mono text-xs pt-1" style={{ color: "var(--ifx-editorial-copper-dark)" }}>0{index + 1}</span>
                <span>{criterion}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10">
      <div className="max-w-7xl mx-auto ifx-panel p-8 sm:p-12">
        <div className="flex items-start gap-4">
          <FileSearch size={22} className="mt-1 shrink-0" />
          <div>
            <p className="ifx-kicker mb-3">Current public reporting</p>
            <h2 className="ifx-display text-3xl sm:text-4xl mb-4">No verified performance report is currently published.</h2>
            <p className="text-sm leading-7 max-w-3xl" style={{ color: "var(--ifx-editorial-muted)" }}>The website does not currently expose a complete public verification record for strategy outcomes. Performance charts and headline metrics are therefore withheld rather than inferred from unverified fields. This does not mean that no trading or testing activity exists; it means the publication evidence is not available in this public view.</p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link to="/contact" className="ifx-button-primary">Request reporting information <ArrowUpRight size={14} /></Link>
              <Link to="/risk" className="ifx-button-secondary">Read risk disclosure</Link>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10 pt-14">
      <div className="max-w-7xl mx-auto border-t ifx-rule pt-10 flex gap-4 items-start text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>
        <ClipboardCheck size={19} className="shrink-0 mt-1" />
        <p>Historical, simulated and backtested performance is not indicative of future results. Trading can result in loss of capital. Figures, where later published, must be read with their full methodology and assumptions.</p>
      </div>
    </section>
  </div>
);
