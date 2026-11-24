import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, ChartNoAxesCombined, ShieldCheck } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { TheMarketDesk } from "../components/home/TheMarketDesk";
import { TraderToolsBento } from "../components/home/TraderToolsBento";
import { BusinessServicesPillars } from "../components/home/BusinessServicesPillars";
import { ImportantInformationMatrix } from "../components/home/ImportantInformationMatrix";
import { BusinessEnquiriesBanner } from "../components/home/BusinessEnquiriesBanner";

const WORKFLOW = [
  { icon: BookOpen, title: "Understand the market", copy: "Read research with its source and publication context." },
  { icon: CalendarDays, title: "Prepare your process", copy: "Review scheduled events and the information available before a decision." },
  { icon: ChartNoAxesCombined, title: "Review your records", copy: "Use your own trade history to understand decisions and risk." },
];

export const Home: React.FC = () => (
  <>
    <PageMeta
      title="IFXTrades | Market Research, Trading Tools & Broker Technology"
      description="Independent market research, practical trading tools and technology services for brokers and financial businesses."
      path="/"
      keywords={["IFXTrades", "market research", "economic calendar", "trading journal", "broker technology"]}
    />

    <div className="min-h-screen bg-[#080B10] text-white selection:bg-[#D6B46A] selection:text-[#080B10]">
      <section className="relative overflow-hidden border-b border-white/[0.08] bg-[#080B10]">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-48 -top-64 h-[36rem] w-[36rem] rounded-full bg-[#D6B46A]/[0.055] blur-3xl" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D6B46A]/40 to-transparent" />
        </div>

        <div className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-5 pb-20 pt-14 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[1.15fr_.85fr] lg:gap-16 lg:px-10 lg:pb-28 lg:pt-20">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D6B46A]" />
              Independent research & trading technology
            </div>

            <h1 className="mt-7 max-w-4xl text-[clamp(2.8rem,6.3vw,5.8rem)] font-semibold leading-[0.99] tracking-[-0.055em] text-white">
              Make sense of the market.
              <span className="mt-2 block text-[#D6B46A]">Make better-informed decisions.</span>
            </h1>

            <p className="mt-7 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
              Market research, economic context and practical trading tools—brought together in one clear workspace. Built for traders and the businesses that support them.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/research" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-lg bg-[#D6B46A] px-6 py-3.5 text-sm font-semibold text-[#10151D] transition-colors hover:bg-[#E6CA8B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6B46A]">
                Explore research <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/journal" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-lg border border-white/15 bg-white/[0.025] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6B46A]">
                Open trader tools <ArrowUpRight className="h-4 w-4 text-[#D6B46A]" />
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-6 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#D6B46A]" /> Source-aware information</span>
              <span className="inline-flex items-center gap-2"><ChartNoAxesCombined className="h-4 w-4 text-[#D6B46A]" /> User-controlled records</span>
              <span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4 text-[#D6B46A]" /> Research and education</span>
            </div>
          </div>

          <aside className="rounded-2xl border border-white/10 bg-[#10151D] p-6 shadow-[0_24px_80px_rgba(0,0,0,.24)] sm:p-8">
            <div className="flex items-center justify-between border-b border-white/10 pb-5">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">A clearer workflow</div>
                <h2 className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">From context to review</h2>
              </div>
              <div className="hidden h-11 w-11 items-center justify-center rounded-xl border border-[#D6B46A]/20 bg-[#D6B46A]/10 text-[#D6B46A] sm:flex">
                <ChartNoAxesCombined className="h-5 w-5" />
              </div>
            </div>
            <div className="divide-y divide-white/[0.08]">
              {WORKFLOW.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="flex gap-4 py-5 first:pt-6 last:pb-1">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-[#D6B46A]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">0{index + 1}</div>
                      <h3 className="mt-1 text-sm font-semibold text-white">{step.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-400">{step.copy}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </section>

      <TheMarketDesk />
      <TraderToolsBento />
      <BusinessServicesPillars />
      <ImportantInformationMatrix />
      <BusinessEnquiriesBanner />
    </div>
  </>
);

export default Home;
