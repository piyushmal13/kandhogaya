import React from "react";
import { ArrowUpRight, ChartNoAxesCombined, Code2, Monitor, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

const OPTIONS = [
  {
    icon: Monitor,
    number: "01",
    title: "MetaTrader 5",
    description: "MetaTrader 5 is a third-party trading platform from MetaQuotes. Use it with a broker that independently supports the instruments, account type and services you require.",
    points: ["Desktop and mobile platform", "Charting and technical analysis", "Expert Advisors and strategy testing"],
    action: "Visit MetaTrader",
    href: "https://www.metatrader5.com/en",
    external: true,
  },
  {
    icon: ChartNoAxesCombined,
    number: "02",
    title: "Market research and charts",
    description: "Use the IFXTrades market desk, research archive and economic calendar to review source context alongside the tools you already use.",
    points: ["Provider-labelled market information", "Research and market context", "Scheduled events when available"],
    action: "Explore market desk",
    href: "/#market-desk",
    external: false,
  },
  {
    icon: Workflow,
    number: "03",
    title: "TradingView workflows",
    description: "TradingView can support chart analysis and alert creation. Sending alerts into a broker or trading account requires a separately configured and tested integration.",
    points: ["Chart and alert workflow planning", "Webhook requirements review", "Broker-side testing and permissions"],
    action: "Discuss an integration",
    href: "/contact?subject=TradingView%20integration",
    external: false,
  },
  {
    icon: Code2,
    number: "04",
    title: "FIX and API integration",
    description: "For financial businesses evaluating system connectivity, we can help document data flows, protocol requirements, security controls and vendor dependencies.",
    points: ["Technical discovery and requirements", "FIX / API compatibility review", "Staging and acceptance criteria"],
    action: "Discuss technical scope",
    href: "/contact?subject=FIX%20or%20API%20integration",
    external: false,
  },
];

export const Platforms: React.FC = () => (
  <>
    <PageMeta
      title="Trading Platforms & Integration Workflows | IFXTrades"
      description="Explore MetaTrader 5, market research tools, TradingView workflows and integration discovery for financial businesses. IFXTrades is an independent technology and research provider, not a broker."
      path="/platforms"
      keywords={["MetaTrader 5", "TradingView workflows", "FIX API integration discovery", "broker technology", "market research tools"]}
    />

    <main className="min-h-screen bg-[#080B10] pb-16 text-white">
      <section className="border-b border-white/[0.08] bg-[#080B10] py-10 sm:py-14">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Platforms and workflows</div>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">Choose the right tools for your trading process.</h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-400 sm:text-base">A clear view of third-party trading platforms, IFXTrades research tools and technical integration services. Platform access, order execution and broker services are provided by the relevant third parties—not by IFXTrades.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
        <div className="grid gap-4 md:grid-cols-2">
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            const action = (
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A]">
                {option.action}<ArrowUpRight className="h-4 w-4" />
              </span>
            );
            return (
              <article key={option.number} className="flex flex-col rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="text-xs tabular-nums text-slate-500">{option.number}</span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/[0.05] text-[#D6B46A]"><Icon className="h-5 w-5" /></span>
                </div>
                <h2 className="mt-6 text-xl font-semibold text-white">{option.title}</h2>
                <p className="mt-3 text-sm leading-6 text-slate-400">{option.description}</p>
                <ul className="mt-5 space-y-2 border-t border-white/[0.08] pt-5">
                  {option.points.map((point) => <li key={point} className="flex gap-2 text-xs leading-5 text-slate-300"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#D6B46A]" />{point}</li>)}
                </ul>
                <div className="mt-auto pt-7">
                  {option.external ? <a href={option.href} target="_blank" rel="noopener noreferrer">{action}</a> : <Link to={option.href}>{action}</Link>}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-8 rounded-xl border border-[#D6B46A]/20 bg-[#111720] p-6 sm:p-8">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">Important distinction</div>
          <h2 className="mt-3 text-xl font-semibold text-white">Tools are not the same as brokerage or execution.</h2>
          <p className="mt-3 max-w-4xl text-sm leading-7 text-slate-400">IFXTrades does not hold trading funds, operate a retail brokerage account or claim to route customer orders through a proprietary matching engine. Any third-party integration depends on the provider, permissions, technical review, testing and a separate written agreement.</p>
        </div>
      </section>
    </main>
  </>
);

export default Platforms;
