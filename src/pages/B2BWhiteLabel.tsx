import React from "react";
import { ArrowUpRight, Building2, PanelsTopLeft, ShieldCheck, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { BusinessInquiryForm } from "../components/site/BusinessInquiryForm";

export const B2BWhiteLabel: React.FC = () => (
  <>
    <PageMeta
      title="Platform and white-label enquiries"
      description="Discuss platform, branding and technology requirements with IFXTrades. Scope, dependencies and delivery are assessed individually."
      path="/b2b/white-label"
    />
    <div className="ifx-page ifx-business-page">
      <header className="ifx-page-heading">
        <div>
          <p className="ifx-eyebrow"><Building2 size={14} /> Platform and brand enquiries</p>
          <h1>Explore a platform or white-label requirement.</h1>
          <p className="ifx-page-lede">
            Platform and white-label projects depend on the selected provider, permissions,
            infrastructure, regulatory model, payment arrangements, security and operational
            ownership. Start with the intended business model and the systems already in place.
          </p>
        </div>
        <div className="ifx-page-side-note">
          <ShieldCheck size={18} />
          <span>No launch timeline, payment processing capability, broker licence, server access or turnkey delivery is implied. Any available scope must be confirmed in writing.</span>
        </div>
      </header>
      <section className="ifx-business-topic-grid">
        <article><span>01</span><PanelsTopLeft size={20} /><h2>Platform requirements</h2><p>Explain the client experience, administrator roles, platform provider and required capabilities.</p></article>
        <article><span>02</span><Workflow size={20} /><h2>Operating model</h2><p>Outline ownership, support responsibilities, regions, providers and third-party services.</p></article>
        <article><span>03</span><ShieldCheck size={20} /><h2>Delivery dependencies</h2><p>Review legal, technical, security and commercial requirements before any scope is agreed.</p></article>
      </section>
      <div className="ifx-business-crosslink">
        <p>Discuss a broader project</p>
        <Link to="/solutions">Business solutions <ArrowUpRight size={13} /></Link>
      </div>
      <BusinessInquiryForm
        leadType="business_solutions"
        title="Platform and white-label enquiry"
        description="Share your company, region, platform preferences and the business model you are evaluating. The team can respond with relevant questions and next steps."
        submitLabel="Send platform enquiry"
      />
    </div>
  </>
);

export default B2BWhiteLabel;
