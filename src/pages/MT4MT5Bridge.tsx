import React from "react";
import { ArrowUpRight, Network, Server, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

const reviewAreas = [
  {
    icon: Server,
    title: "Platform and broker environment",
    description: "Identify terminal versions, broker requirements, server ownership, account types and permitted instruments. Compatibility depends on the provider and configuration."
  },
  {
    icon: Network,
    title: "Connectivity and message flow",
    description: "Define whether the project requires an API, FIX connection, bridge, notification workflow or another integration. Protocol support must be confirmed and tested for the specific environment."
  },
  {
    icon: ShieldCheck,
    title: "Security and operational controls",
    description: "Document authentication, access boundaries, logging, failover, change control, support ownership and third-party dependencies before any production connection is proposed."
  }
];

export const MT4MT5Bridge: React.FC = () => (
  <div className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="MT4 and MT5 integration enquiries | IFXTrades"
      description="Discuss MetaTrader 4 or MetaTrader 5 integration requirements. Protocol support, broker compatibility, infrastructure and availability require technical review."
      path="/solutions/bridge"
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
      <div className="max-w-7xl mx-auto">
        <p className="ifx-kicker mb-6">Platform integration enquiries</p>
        <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] max-w-6xl mb-8">Connect systems only after the route is understood.</h1>
        <p className="max-w-3xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
          MetaTrader 4 and MetaTrader 5 are third-party platforms. A bridge or integration is not implied by the platform name. Broker approval, API permissions, hosting, testing, regulatory responsibilities and commercial scope must be established for each project.
        </p>
        <div className="flex flex-wrap gap-3 mt-9">
          <Link to="/contact" className="ifx-button-primary">Discuss an integration <ArrowUpRight size={14} /></Link>
          <Link to="/platforms" className="ifx-button-secondary">Review platform resources</Link>
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10 py-14 md:py-20">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="ifx-kicker mb-3">Technical discovery</p>
          <h2 className="ifx-display text-4xl sm:text-5xl">Three areas to establish before implementation.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {reviewAreas.map((area) => {
            const Icon = area.icon;
            return (
              <article key={area.title} className="ifx-panel p-7 sm:p-8">
                <Icon size={23} strokeWidth={1.5} className="mb-8" />
                <h3 className="text-xl font-semibold mb-3">{area.title}</h3>
                <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>{area.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>

    <section className="px-6 sm:px-10">
      <div className="max-w-7xl mx-auto ifx-dark-panel p-8 sm:p-12">
        <p className="ifx-kicker !text-[#d29a70] mb-3">Before sharing a specification</p>
        <h2 className="ifx-display text-3xl sm:text-4xl mb-5">Keep credentials and client data out of a general enquiry.</h2>
        <p className="max-w-3xl text-sm leading-7 text-white/70">Describe the system at a high level first. Do not send passwords, API secrets, private keys, customer information or unredacted account statements. Sensitive technical details should only be exchanged through an agreed, appropriate channel.</p>
      </div>
    </section>
  </div>
);
