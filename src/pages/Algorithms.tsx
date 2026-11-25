import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, Code2, Download, Layers3, ShieldCheck } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";

const WORKSTREAMS = [
  { icon: ChartNoAxesCombined, title: "Strategy and risk review", description: "Document strategy rules, instruments, trading hours, position-sizing assumptions and loss limits before evaluating automation.", details: ["Entry and exit logic", "Risk and exposure assumptions", "Backtest data and limitations"] },
  { icon: Code2, title: "Platform compatibility", description: "Review the trading platform, account environment, permissions, supported file formats and dependencies required by a proposed integration.", details: ["MT4 / MT5 environment", "Vendor and broker dependencies", "Installation and update requirements"] },
  { icon: Layers3, title: "Integration and testing", description: "Define system boundaries, data flows, test scenarios and acceptance criteria. Production access and deployments are agreed separately.", details: ["Interface and authentication design", "Staging and test plan", "Monitoring and support scope"] },
  { icon: ShieldCheck, title: "Security and governance", description: "Consider credential handling, account permissions, auditability and operational safeguards in the context of the actual deployment model.", details: ["Least-privilege access", "Change and release controls", "Operational risk review"] },
];

export const Algorithms: React.FC = () => (
  <>
    <PageMeta
      title="Algorithmic Trading Technology & Integration | IFXTrades"
      description="Explore algorithmic trading strategy review, MT4 and MT5 compatibility, integration discovery and operational risk requirements with IFXTrades."
      path="/algorithms"
      keywords={["algorithmic trading technology", "MT4 integration", "MT5 integration", "strategy risk review", "trading automation requirements"]}
    />
    <main className="min-h-screen bg-[#080B10] pb-16 text-white sm:pb-20">
      <section className="border-b border-white/[0.08] bg-[#080B10] py-10 sm:py-14">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Algorithmic trading technology</div>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">A disciplined approach to automated trading systems.</h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">Evaluate strategy logic, platform dependencies, risk controls and integration requirements before deploying automation. Product availability, supported files and delivery scope are confirmed for each project.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/contact?subject=Algorithmic%20trading%20technology%20enquiry" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">Discuss a project <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/auditor" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/30">Review trading risk <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
        <div className="max-w-2xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">Project workstreams</div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Start with the system you actually have.</h2>
          <p className="mt-3 text-sm leading-7 text-slate-400">No sample performance figures or guaranteed outcomes are used to describe an algorithmic product. Test evidence, platform access and licensing details must be reviewed before a product is offered.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {WORKSTREAMS.map((item, index) => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7">
                <div className="flex items-center justify-between"><span className="text-xs tabular-nums text-slate-500">0{index + 1}</span><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D6B46A]/10 text-[#D6B46A]"><Icon className="h-5 w-5" /></span></div>
                <h3 className="mt-5 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-400">{item.description}</p>
                <ul className="mt-5 space-y-2 border-t border-white/10 pt-5">{item.details.map((detail) => <li key={detail} className="flex gap-2 text-xs leading-5 text-slate-300"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#D6B46A]" />{detail}</li>)}</ul>
              </article>
            );
          })}
        </div>
        <div className="mt-8 rounded-xl border border-[#D6B46A]/20 bg-[#111720] p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-white">Important product distinction</h2>
          <p className="mt-3 max-w-4xl text-sm leading-7 text-slate-400">IFXTrades does not claim this page provides a live execution engine, funded trading account, broker connection, verified backtest or guaranteed drawdown limit. Any software, licence, integration, risk control or performance evidence is subject to separate technical review and written confirmation.</p>
          <div className="mt-5 flex flex-wrap gap-5"><Link to="/platforms" className="text-sm font-semibold text-[#D6B46A] hover:text-white">Platform options</Link><Link to="/pricing" className="text-sm font-semibold text-[#D6B46A] hover:text-white">Plans and pricing</Link></div>
        </div>
      </section>
      <section className="mx-auto max-w-[1280px] px-5 pb-12 sm:px-8 lg:px-10">
        <div className="grid gap-5 rounded-xl border border-[#D6B46A]/20 bg-[#10151D] p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">MT5 gateway source</div>
            <h2 className="mt-3 text-xl font-semibold text-white">IFXTrades Gateway for technical evaluation.</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">A source package is available for review by technically capable MT5 users. Inspect the code, configure your own endpoint and token, and test on a demo account before considering any live deployment. It is not a verified performance product and does not guarantee trading results.</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:flex-col">
            <a href="/downloads/IFXTradesGateway.mq5" download="IFXTradesGateway.mq5" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-3 text-sm font-semibold text-[#10151D]"><Download className="h-4 w-4" /> Download source</a>
            <Link to="/terminal/journal" className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-3 text-sm font-semibold text-white">MT5 sync setup <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>
    </main>
  </>
);

export default Algorithms;
