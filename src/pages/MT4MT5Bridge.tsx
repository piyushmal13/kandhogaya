import React from "react";
import { ArrowUpRight, Network, Monitor, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { BusinessInquiryForm } from "../components/site/BusinessInquiryForm";

export const MT4MT5Bridge: React.FC = () => (
  <>
    <PageMeta
      title="Trading platform integration enquiries"
      description="Discuss MT4 and MT5 platform integration requirements and implementation dependencies with IFXTrades."
      path="/solutions/bridge"
    />
    <div className="ifx-page ifx-business-page">
      <header className="ifx-page-heading">
        <div>
          <p className="ifx-eyebrow"><Network size={14} /> Platform integration</p>
          <h1>Discuss your trading platform requirements.</h1>
          <p className="ifx-page-lede">
            MT4 and MT5 environments differ by broker, server configuration, vendor permissions
            and available interfaces. Share your integration requirement so technical scope and
            dependencies can be reviewed before any delivery commitment.
          </p>
        </div>
        <div className="ifx-page-side-note">
          <Monitor size={18} />
          <span>This page does not imply IFXTrades operates an execution venue, broker server, data-centre cross-connect or guaranteed latency service.</span>
        </div>
      </header>
      <section className="ifx-business-topic-grid">
        <article><span>01</span><Workflow size={20} /><h2>Workflow requirements</h2><p>Describe the platform, environment, users and intended workflow.</p></article>
        <article><span>02</span><Network size={20} /><h2>Integration dependencies</h2><p>Identify broker permissions, vendor access, protocols and security constraints.</p></article>
        <article><span>03</span><Monitor size={20} /><h2>Scope assessment</h2><p>Review feasibility, testing needs and operational ownership before agreeing a scope.</p></article>
      </section>
      <div className="ifx-business-crosslink">
        <p>Looking for third-party platform information?</p>
        <Link to="/platforms">Platform resources <ArrowUpRight size={13} /></Link>
      </div>
      <BusinessInquiryForm
        leadType="business_solutions"
        title="Platform integration enquiry"
        description="Tell us which platform and broker environment you use, what needs to integrate and what outcome you expect."
        submitLabel="Send integration enquiry"
      />
    </div>
  </>
);

export default MT4MT5Bridge;
