import React from "react";
import { ArrowUpRight, ClipboardCheck, FileSearch, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

export const Results: React.FC = () => (
  <>
    <PageMeta
      title="Performance information"
      description="Review the evidence standards IFXTrades applies before publishing trading performance information."
      path="/results"
    />
    <div className="ifx-page ifx-results-page">
      <header className="ifx-page-heading">
        <div>
          <p className="ifx-eyebrow"><ClipboardCheck size={14} /> Performance reporting</p>
          <h1>Evidence before performance claims.</h1>
          <p className="ifx-page-lede">
            Performance information should be accompanied by an identifiable account or strategy,
            reporting period, calculation method, relevant costs and drawdown treatment, and
            evidence that the figures correspond to the stated record.
          </p>
        </div>
        <div className="ifx-page-side-note">
          <ShieldCheck size={18} />
          <span>Illustrative or unverified figures are not presented as audited or independently verified performance.</span>
        </div>
      </header>
      <section className="ifx-results-standard">
        <div><FileSearch size={20} /><h2>What a publishable record should include</h2></div>
        <ul>
          <li>Identifiable account, strategy or product and the responsible reporting party.</li>
          <li>Reporting period, deposits and withdrawals, fees, spreads and other relevant costs.</li>
          <li>Calculation method for return, win rate, drawdown and trade count.</li>
          <li>Evidence source and a clear statement of whether the record has been independently checked.</li>
          <li>Risk disclosures, limitations and any selection or survivorship bias.</li>
        </ul>
      </section>
      <section className="ifx-results-empty">
        <span>PUBLIC PERFORMANCE DATA</span>
        <h2>No independently verified public performance record is currently published.</h2>
        <p>
          The available performance records do not establish independent verification, calculation
          methodology or account provenance. Those figures are therefore not displayed here as
          evidence of trading performance.
        </p>
        <Link to="/contact">Contact IFXTrades <ArrowUpRight size={14} /></Link>
      </section>
    </div>
  </>
);

export default Results;
