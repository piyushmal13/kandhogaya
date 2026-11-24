import React from "react";
import { ArrowUpRight, CheckCircle2, ClipboardList, Database, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

const WORKFLOW = [
  {
    icon: ClipboardList,
    title: "Requirements discovery",
    description: "Document your trading platform, broker environment, intended users, instruments, data requirements and operational constraints.",
  },
  {
    icon: Database,
    title: "Integration design",
    description: "Map the systems and data that need to connect, including authentication, permissions, message handling, error states and audit requirements.",
  },
  {
    icon: ShieldCheck,
    title: "Testing and acceptance",
    description: "Define a staging plan, test cases, responsible vendors and clear acceptance criteria before a production change is considered.",
  },
];

export const MT4MT5Bridge: React.FC = () => (
  <>
    <PageMeta
      title="MT4 / MT5 Integration Discovery | IFXTrades"
      description="Plan MT4 and MT5 integration requirements for broker technology projects. Review platform dependencies, data flows, security controls and validation steps with IFXTrades."
      path="/solutions/bridge"
      keywords={["MT4 integration requirements", "MT5 platform integration", "broker technology", "trading platform API", "FIX integration discovery"]}
    />

    <main className="min-h-screen bg-[#080B10] pb-16 text-white">
      <section className="border-b border-white/[0.08] bg-[#080B10] py-10 sm:py-14">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Broker technology</div>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">MT4 and MT5 integration support.</h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-400 sm:text-base">A practical starting point for brokers and financial businesses evaluating platform connectivity, reporting workflows or third-party integrations. The exact scope depends on your platform vendor, broker environment and approved technical access.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/contact?subject=MT4%20or%20MT5%20integration" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">Discuss your requirements <ArrowUpRight className="h-4 w-4" /></Link>
            <Link to="/platforms" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/30">View platform options</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
        <div className="max-w-2xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">How an engagement is scoped</div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Start with the systems you actually use.</h2>
          <p className="mt-3 text-sm leading-7 text-slate-400">We do not assume access to a broker's server, liquidity venue or production environment. The platform owner and relevant vendors must approve access and any change to their systems.</p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {WORKFLOW.map((step, index) => {
            const Icon = step.icon;
            return (
              <article key={step.title} className="rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="text-xs tabular-nums text-slate-500">0{index + 1}</span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/[0.05] text-[#D6B46A]"><Icon className="h-5 w-5" /></span>
                </div>
                <h3 className="mt-6 text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-400">{step.description}</p>
              </article>
            );
          })}
        </div>

        <div className="mt-8 rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#D6B46A]" />
            <div>
              <h3 className="text-base font-semibold text-white">What this page does—and does not—promise</h3>
              <p className="mt-2 text-sm leading-7 text-slate-400">This is an integration discovery service, not a live bridge endpoint. IFXTrades does not claim Equinix co-location, sub-millisecond routing, a proprietary matching engine or guaranteed execution quality. Any implementation, hosting, provider relationship and performance target must be separately validated and agreed in writing.</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  </>
);

export default MT4MT5Bridge;
