import React from "react";
import { ArrowUpRight, BarChart3, Building2, Network, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { BusinessInquiryForm } from "../components/site/BusinessInquiryForm";

export const B2BLiquidity: React.FC = () => (
  <>
    <PageMeta
      title="Market data and liquidity enquiries"
      description="Discuss market-data and liquidity-related requirements with IFXTrades. Service scope and provider relationships are confirmed directly."
      path="/b2b/liquidity"
    />
    <div className="ifx-page ifx-business-page">
      <header className="ifx-page-heading">
        <div>
          <p className="ifx-eyebrow"><Building2 size={14} /> Broker and financial firms</p>
          <h1>Market-data and liquidity requirements.</h1>
          <p className="ifx-page-lede">
            Share the market-data, trading workflow or liquidity-related requirement your
            organisation is evaluating. IFXTrades can review the use case and clarify whether there
            is a relevant service or partner discussion to take forward.
          </p>
        </div>
        <div className="ifx-page-side-note">
          <ShieldCheck size={18} />
          <span>IFXTrades does not claim to be a Prime-of-Prime liquidity provider or operate NY4/LD4 infrastructure on the basis of this page. Provider, venue and execution terms require direct confirmation.</span>
        </div>
      </header>
      <section className="ifx-business-topic-grid">
        <article><span>01</span><BarChart3 size={20} /><h2>Market data</h2><p>Describe instruments, source requirements, entitlements, latency expectations and intended use.</p></article>
        <article><span>02</span><Network size={20} /><h2>Provider connectivity</h2><p>Identify any existing broker, venue, liquidity or technology providers and the access they permit.</p></article>
        <article><span>03</span><ShieldCheck size={20} /><h2>Operational scope</h2><p>Review contractual, technical, risk and compliance dependencies before a proposal is made.</p></article>
      </section>
      <div className="ifx-business-crosslink">
        <p>For wider broker technology requirements</p>
        <Link to="/solutions">Business solutions <ArrowUpRight size={13} /></Link>
      </div>
      <BusinessInquiryForm
        leadType="business_solutions"
        title="Market-data and liquidity enquiry"
        description="Provide your organisation, operating region, instrument coverage and a summary of the requirement. Do not include passwords or client account data."
        submitLabel="Send enquiry"
      />
    </div>
  </>
);

export default B2BLiquidity;
