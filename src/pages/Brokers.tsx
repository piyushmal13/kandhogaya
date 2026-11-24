import React from "react";
import { ArrowRight, ArrowUpRight, Building2, Code2, Database, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { BusinessInquiryForm } from "../components/site/BusinessInquiryForm";

const SERVICE_AREAS = [
  {
    number: "01",
    icon: Workflow,
    title: "Trading workflow integration",
    description: "Scope the connections between trading platforms, internal operations and trader-facing workflows. Requirements and supported environments are confirmed during discovery."
  },
  {
    number: "02",
    icon: Code2,
    title: "Platform and custom development",
    description: "Discuss MT4/MT5-related integrations, custom tools and software requirements. Compatibility, access and delivery scope are assessed before any commitment."
  },
  {
    number: "03",
    icon: Database,
    title: "Market data and research systems",
    description: "Plan source-aware market information, event data and research workflows with explicit provider attribution, timestamps and availability states."
  },
  {
    number: "04",
    icon: Building2,
    title: "Broker and partner operations",
    description: "Discuss business requirements, partner workflows and operational tooling. Any commercial model, service level or regulatory responsibility is agreed in writing."
  }
];

export const Brokers: React.FC = () => (
  <>
    <PageMeta
      title="Broker and financial business solutions"
      description="Explore trading technology, workflow integration, market data and software discussions for brokers and financial businesses."
      path="/brokers"
      keywords={["broker technology", "MT4 MT5 integration", "financial business solutions", "trading workflow software"]}
    />

    <div className="ifx-page ifx-broker-business">
      <header className="ifx-page-heading">
        <div>
          <p className="ifx-eyebrow"><Building2 size={14} /> IFXTrades business desk</p>
          <h1>Technology and workflows for financial businesses.</h1>
          <p className="ifx-page-lede">
            A direct route for brokerages, platform operators and financial businesses to discuss
            integration, software and market-information requirements with the IFXTrades team.
          </p>
        </div>
        <div className="ifx-page-side-note">
          <Building2 size={17} />
          <span>Retail traders use the public tools. Business enquiries are handled separately, with scope and responsibilities agreed before work begins.</span>
        </div>
      </header>

      <section className="ifx-broker-business-intro">
        <div>
          <p className="ifx-eyebrow">A practical starting point</p>
          <h2>Start with the operating requirement.</h2>
          <p>We do not publish unverified execution statistics, client-acquisition outcomes, deployment timelines or regulatory claims. Each engagement begins by defining the actual environment, access requirements, constraints and acceptance criteria.</p>
        </div>
        <div className="ifx-broker-business-links">
          <Link to="/solutions">Explore business solutions <ArrowUpRight size={14} /></Link>
          <Link to="/platforms">Platform information <ArrowUpRight size={14} /></Link>
          <Link to="/partners">Partnership enquiries <ArrowUpRight size={14} /></Link>
        </div>
      </section>

      <section className="ifx-broker-service-grid" aria-label="Business service areas">
        {SERVICE_AREAS.map((service) => {
          const Icon = service.icon;
          return (
            <article key={service.number}>
              <div className="ifx-broker-service-top"><span>{service.number}</span><Icon size={19} /></div>
              <h2>{service.title}</h2>
              <p>{service.description}</p>
            </article>
          );
        })}
      </section>

      <section className="ifx-broker-process">
        <p className="ifx-eyebrow">How an enquiry is handled</p>
        <div className="ifx-broker-process-grid">
          <article><span>01</span><h3>Discovery</h3><p>Understand the business requirement, current environment and intended outcome.</p></article>
          <article><span>02</span><h3>Scope and feasibility</h3><p>Confirm dependencies, access, security, compliance boundaries and deliverables.</p></article>
          <article><span>03</span><h3>Written proposal</h3><p>Agree scope, timeline, responsibilities and commercial terms before implementation.</p></article>
        </div>
      </section>

      <BusinessInquiryForm
        leadType="broker_partnership"
        title="Discuss a broker or platform requirement"
        description="Share the organisation, your role and the problem you want to solve. The form reports a reference only after the enquiry service accepts the submission."
        submitLabel="Send business enquiry"
      />

      <p className="ifx-broker-disclaimer">
        IFXTrades does not imply that it is a broker, custodian, liquidity venue or regulator. Any third-party
        provider remains responsible for its own products, permissions, client terms and disclosures.
      </p>
    </div>
  </>
);

export default Brokers;
