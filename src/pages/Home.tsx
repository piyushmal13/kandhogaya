import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, ChartNoAxesCombined, ShieldCheck, Users, Network } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { TheMarketDesk } from "../components/home/TheMarketDesk";
import { TraderToolsBento } from "../components/home/TraderToolsBento";
import { BusinessServicesPillars } from "../components/home/BusinessServicesPillars";
import { ImportantInformationMatrix } from "../components/home/ImportantInformationMatrix";
import { BusinessEnquiriesBanner } from "../components/home/BusinessEnquiriesBanner";
import { WebinarHub } from "../components/events/WebinarHub";
import { AdBanner } from "../components/ui/AdBanner";

const CORE_PATHWAYS = [
  { number: "01", icon: ShieldCheck, title: "Strategy Auditor", description: "Inspect strategy assumptions, risk parameters and test results before relying on a trading system.", href: "/auditor", action: "Explore auditor" },
  { number: "02", icon: ChartNoAxesCombined, title: "Traders Gym & Tradebook", description: "Build a repeatable trading routine, organise your trades and review your process.", href: "/traders-gym", action: "Open trader workspace" },
  { number: "03", icon: BookOpen, title: "Academy & Webinars", description: "Learn through published courses, confirmed live sessions and available recordings.", href: "/academy", action: "Explore academy" },
  { number: "04", icon: Network, title: "Broker & IB Marketplace", description: "Explore broker services, partnership pathways and business technology solutions.", href: "/brokers", action: "Explore broker services" },
];

export const Home: React.FC = () => (
  <>
    <PageMeta
      title="IFXTrades | Forex Research, Trader Tools, Academy & Broker Technology"
      description="A connected forex and prop-trading technology ecosystem: market intelligence, economic calendar, Tradebook, strategy auditor, Academy, webinars and broker services."
      path="/"
      keywords={["IFXTrades", "forex research", "market intelligence", "economic calendar", "trading journal", "strategy auditor", "forex academy", "broker technology"]}
    />

    <main className="min-h-screen bg-[#06080D] text-white selection:bg-[#D4AF37] selection:text-[#06080D]">
      {/* 01 — Brand and product proposition */}
      <section className="relative isolate overflow-hidden border-b border-white/[0.08] bg-[#06080D] py-14 sm:py-20 lg:py-24">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_24%_12%,rgba(212,175,55,0.09),transparent_48%),linear-gradient(to_right,rgba(255,255,255,0.014)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.014)_1px,transparent_1px)] bg-[size:auto,4rem_4rem,4rem_4rem]" />
        <div className="relative mx-auto grid max-w-[1440px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-14 lg:px-10">
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]"><span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" /> IFXTrades · Forex & financial markets</div>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[1.03] tracking-[-0.045em] text-[#F8FAFC] sm:text-6xl lg:text-[68px]">One ecosystem for the work behind every trade.</h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">Market context, trader workspaces, strategy review, education and broker technology—connected under one IFXTrades experience.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/journal" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-6 py-3.5 text-sm font-semibold text-[#080B10] transition hover:bg-[#E8CC91]">Open trader workspace <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/solutions" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/[0.03] px-6 py-3.5 text-sm font-semibold text-white transition hover:border-[#D4AF37]/50">Business & broker services <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" /></Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/10 pt-6 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#D4AF37]" /> Source-aware research</span>
              <span className="inline-flex items-center gap-2"><ChartNoAxesCombined className="h-4 w-4 text-[#D4AF37]" /> User-controlled trade records</span>
              <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-[#D4AF37]" /> Trader and business pathways</span>
            </div>
          </div>
          <div className="relative">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#10151D] shadow-[0_28px_90px_rgba(0,0,0,.4)]">
              <img src="/backtest_dashboard.png" alt="IFXTrades strategy analysis and backtest dashboard" className="block aspect-[4/3] w-full object-cover object-top" />
              <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 sm:px-5">
                <div><div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#D4AF37]">Trader technology</div><div className="mt-1 text-sm font-medium text-white">Strategy analysis & risk review</div></div>
                <Link to="/auditor" className="shrink-0 text-xs font-semibold text-[#D4AF37]">Explore <ArrowUpRight className="inline h-3.5 w-3.5" /></Link>
              </div>
            </div>
            <div className="pointer-events-none absolute -bottom-5 -left-5 -z-10 h-36 w-36 rounded-full bg-[#D4AF37]/10 blur-3xl" />
          </div>
        </div>
      </section>

      {/* 02 — Market desk */}
      <TheMarketDesk />

      {/* 03 — Trader tools */}
      <TraderToolsBento />

      {/* 04 — Four original business funnels */}
      <section className="border-b border-white/10 bg-[#090D13] py-16 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
          <div className="max-w-3xl"><div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">The IFXTrades ecosystem</div><h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Four connected business divisions.</h2><p className="mt-3 text-sm leading-7 text-slate-400">Each division has its own product experience and conversion path, while sharing the wider IFXTrades account and support ecosystem.</p></div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {CORE_PATHWAYS.map(item => { const Icon = item.icon; return <article key={item.number} className="flex min-h-[245px] flex-col rounded-xl border border-white/10 bg-[#10151D] p-6 transition hover:border-[#D4AF37]/40"><div className="flex items-center justify-between"><span className="text-xs tabular-nums text-[#D4AF37]">{item.number}</span><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D4AF37]/10 text-[#D4AF37]"><Icon className="h-5 w-5" /></span></div><h3 className="mt-5 text-lg font-semibold text-white">{item.title}</h3><p className="mt-2 flex-1 text-sm leading-6 text-slate-400">{item.description}</p><Link to={item.href} className="mt-5 inline-flex items-center gap-2 border-t border-white/10 pt-4 text-sm font-semibold text-[#D4AF37] hover:text-white">{item.action}<ArrowUpRight className="h-4 w-4" /></Link></article>; })}
          </div>
        </div>
      </section>

      {/* 05 — Academy and webinars: events remain CRM-fed, not hard-coded */}
      <section className="border-b border-white/10 bg-[#06080D] py-16 sm:py-20">
        <div className="mx-auto max-w-[1440px] space-y-8 px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div className="max-w-2xl"><div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">Academy · Events · Partnerships</div><h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Education that stays connected to the market.</h2><p className="mt-3 text-sm leading-7 text-slate-400">Browse published learning resources and confirmed sessions. Speakers, dates, sponsor assets and registration status are drawn from the event catalogue.</p></div><div className="flex flex-wrap gap-4"><Link to="/courses" className="text-sm font-semibold text-[#D4AF37] hover:text-white">Courses <ArrowUpRight className="inline h-4 w-4" /></Link><Link to="/webinars" className="text-sm font-semibold text-[#D4AF37] hover:text-white">All webinars <ArrowUpRight className="inline h-4 w-4" /></Link></div></div>
          <AdBanner placement="home" />
          <WebinarHub compact />
        </div>
      </section>

      {/* 06 — Business services */}
      <BusinessServicesPillars />

      {/* 07 — Trust and business enquiry */}
      <ImportantInformationMatrix />
      <BusinessEnquiriesBanner />
    </main>
  </>
);

export default Home;
