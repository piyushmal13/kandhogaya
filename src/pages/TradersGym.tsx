import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarCheck, ChartNoAxesCombined, ClipboardCheck, ShieldCheck, Target } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";

const ROUTINES = [
  { icon: CalendarCheck, title: "Prepare", description: "Set the session context, identify the instruments you intend to trade and define the risk you are willing to take.", action: "Open market calendar", to: "/calendar" },
  { icon: Target, title: "Practice", description: "Work through strategy assumptions, position sizing and scenario checks before moving from a plan to a trade.", action: "Open strategy auditor", to: "/auditor" },
  { icon: ClipboardCheck, title: "Review", description: "Record the trade, capture the reason for entry and review execution against your original plan.", action: "Open Tradebook", to: "/journal" },
];

export const TradersGym: React.FC = () => (
  <>
    <PageMeta title="Traders Gym | IFXTrades" description="A structured trader practice workspace for preparation, risk review and post-trade discipline, connected to the IFXTrades Tradebook and tools." path="/traders-gym" keywords={["Traders Gym", "trading discipline", "forex trading practice", "trade review", "risk management"]} />
    <main className="min-h-screen bg-[#080B10] pb-20 pt-10 text-white sm:pt-14">
      <section className="border-b border-white/10 bg-[#090D13] py-14 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Trader development workspace</div>
          <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Train the process. Not the impulse.</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-400">Traders Gym connects preparation, strategy checks and post-trade review into one repeatable routine. Use the tools to improve process quality—not to promise trading outcomes.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/journal" className="inline-flex items-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D]">Open Tradebook <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/calculators" className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white">Risk calculators <ArrowUpRight className="h-4 w-4" /></Link>
            <Link to="/terminal/journal" className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white">MT5 sync setup <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
        <div className="max-w-2xl"><h2 className="text-2xl font-semibold text-white sm:text-3xl">A simple training loop</h2><p className="mt-3 text-sm leading-7 text-slate-400">Move through the same stages before, during and after a trading session. Each stage opens a working IFXTrades tool.</p></div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {ROUTINES.map((item, index) => { const Icon = item.icon; return <article key={item.title} className="flex flex-col rounded-xl border border-white/10 bg-[#10151D] p-6"><div className="flex items-center justify-between"><span className="text-xs tabular-nums text-[#D6B46A]">0{index + 1}</span><Icon className="h-5 w-5 text-[#D6B46A]" /></div><h3 className="mt-5 text-xl font-semibold text-white">{item.title}</h3><p className="mt-2 flex-1 text-sm leading-6 text-slate-400">{item.description}</p><Link to={item.to} className="mt-6 inline-flex items-center gap-2 border-t border-white/10 pt-4 text-sm font-semibold text-[#D6B46A]">{item.action}<ArrowUpRight className="h-4 w-4" /></Link></article>; })}
        </div>
      </section>
      <section className="mx-auto max-w-[1280px] px-5 pb-10 sm:px-8 lg:px-10">
        <div className="grid gap-4 md:grid-cols-2">
          <Link to="/journal" className="rounded-xl border border-[#D6B46A]/25 bg-[#D6B46A]/[0.05] p-6 transition hover:border-[#D6B46A]/50"><BookOpen className="h-6 w-6 text-[#D6B46A]" /><h2 className="mt-4 text-lg font-semibold text-white">Tradebook & journal</h2><p className="mt-2 text-sm leading-6 text-slate-400">Keep your trade records, imported statements and review notes in one workspace.</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A]">Open Tradebook <ArrowRight className="h-4 w-4" /></span></Link>
          <Link to="/auditor" className="rounded-xl border border-white/10 bg-[#10151D] p-6 transition hover:border-white/25"><ShieldCheck className="h-6 w-6 text-[#D6B46A]" /><h2 className="mt-4 text-lg font-semibold text-white">Strategy Auditor</h2><p className="mt-2 text-sm leading-6 text-slate-400">Review risk assumptions and strategy characteristics before relying on a system.</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A]">Review a strategy <ArrowRight className="h-4 w-4" /></span></Link>
        </div>
      </section>
    </main>
  </>
);

export default TradersGym;
