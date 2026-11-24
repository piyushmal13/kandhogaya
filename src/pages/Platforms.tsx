import React from "react";
import { ArrowUpRight, Download, Monitor, ChartNoAxesCombined, Network } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

const resources = [
  {
    icon: Monitor,
    eyebrow: "Third-party platform",
    title: "MetaTrader 5",
    body: "MetaTrader 5 is a third-party trading platform. The broker or service provider supplies your account credentials, available instruments, server details and any trading permissions.",
    note: "Installer links below are hosted by MetaQuotes. They do not create a trading account or establish a broker relationship.",
  },
  {
    icon: ChartNoAxesCombined,
    eyebrow: "Charting and analysis",
    title: "TradingView",
    body: "TradingView provides charting and market-analysis tools. Any alert-to-order workflow depends on the broker, connector and permissions configured for the individual account.",
    note: "This page does not represent a universal or automatically enabled execution bridge.",
  },
  {
    icon: Network,
    eyebrow: "Institutional enquiries",
    title: "Connectivity and integrations",
    body: "FIX, bridge, white-label and bespoke connectivity requests require technical and commercial review. Supported protocols, counterparties, environments and availability are confirmed in writing before implementation.",
    note: "A request or discussion should not be treated as evidence that a live integration is already available.",
  },
];

export const Platforms: React.FC = () => (
  <div className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="Trading platforms and integration resources | IFXTrades"
      description="Platform resources for MetaTrader 5, TradingView and institutional connectivity enquiries. Compatibility and integration availability are confirmed individually."
      path="/platforms"
      keywords={["IFXTrades platforms", "MetaTrader 5 resources", "TradingView resources", "institutional connectivity enquiries"]}
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
      <div className="max-w-7xl mx-auto">
        <p className="ifx-kicker mb-6">Platform resources</p>
        <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] max-w-5xl mb-8">
          Understand the tools behind your trading workflow.
        </h1>
        <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
          Platform names, brokers and connectivity providers are not interchangeable. Review the role of each tool and confirm account-specific support before connecting a workflow.
        </p>
      </div>
    </section>
    <section className="px-6 sm:px-10 py-14 md:py-20">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-3 gap-4">
        {resources.map((item, index) => {
          const Icon = item.icon;
          return (
            <article key={item.title} className="ifx-panel p-7 sm:p-9 flex flex-col min-h-[355px]">
              <div className="flex items-center justify-between mb-10">
                <Icon size={24} strokeWidth={1.5} />
                <span className="ifx-kicker">{item.eyebrow}</span>
              </div>
              <h2 className="ifx-display text-3xl mb-5">{item.title}</h2>
              <p className="text-sm leading-7 mb-5" style={{ color: "var(--ifx-editorial-muted)" }}>{item.body}</p>
              <p className="text-xs leading-6 mt-auto pt-5 border-t ifx-rule" style={{ color: "var(--ifx-editorial-muted)" }}>{item.note}</p>
              {index === 0 && (
                <div className="flex flex-wrap gap-3 mt-6">
                  <a className="ifx-button-primary" href="https://download.mql5.com/cdn/web/metaquotes.software.corp/mt5/mt5setup.exe" target="_blank" rel="noopener noreferrer"><Download size={15} /> Windows installer</a>
                  <a className="ifx-button-secondary" href="https://www.metatrader5.com/en/download" target="_blank" rel="noopener noreferrer">More downloads <ArrowUpRight size={14} /></a>
                </div>
              )}
              {index === 1 && <a className="ifx-link mt-6 inline-flex items-center gap-2" href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">Visit TradingView <ArrowUpRight size={14} /></a>}
              {index === 2 && <Link className="ifx-link mt-6 inline-flex items-center gap-2" to="/contact">Discuss a requirement <ArrowUpRight size={14} /></Link>}
            </article>
          );
        })}
      </div>
    </section>
    <section className="px-6 sm:px-10">
      <div className="max-w-7xl mx-auto ifx-dark-panel p-8 sm:p-12">
        <p className="ifx-kicker !text-[#d29a70] mb-3">Before you connect</p>
        <h2 className="ifx-display text-3xl sm:text-4xl mb-5">Confirm the complete route, not just the platform name.</h2>
        <p className="max-w-3xl text-sm leading-7 text-white/70">
          Check the broker or provider, account type, instrument permissions, data licence, execution path, fees and support responsibilities. Do not share passwords, API secrets or account credentials through a general enquiry form.
        </p>
      </div>
    </section>
  </div>
);
