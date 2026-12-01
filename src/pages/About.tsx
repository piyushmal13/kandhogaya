import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, Building2, CalendarDays, ChartNoAxesCombined, Compass, GraduationCap, ShieldCheck, Users, Workflow } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";

const PRINCIPLES = [
  { icon: ShieldCheck, title: "Clear boundaries", text: "We distinguish research, education and software tools from regulated brokerage, investment advice and order execution." },
  { icon: ChartNoAxesCombined, title: "Evidence before claims", text: "Market information should be traceable to a source and timestamp. Product capabilities are described according to what is actually available." },
  { icon: Workflow, title: "Practical technology", text: "We focus on workflows that help traders organize research and records, and help financial businesses evaluate technology requirements." },
  { icon: Users, title: "People and process", text: "Tools are only useful when they support thoughtful decisions, responsible use and clear communication." },
];

const CAPABILITIES = [
  { icon: CalendarDays, title: "Market context", text: "Economic events, market updates and research tools designed to help users follow developments." },
  { icon: BookOpen, title: "Trading workflows", text: "Journaling, trade review and risk-analysis utilities for more structured personal processes." },
  { icon: GraduationCap, title: "Education and community", text: "Learning resources and discussion spaces for continued market knowledge." },
  { icon: Building2, title: "Business technology", text: "Technology discovery and project discussions for brokers, platform operators and financial businesses." },
];

export const About: React.FC = () => (
  <>
    <PageMeta title="About IFXTrades | Financial Technology & Market Research" description="Learn about IFXTrades, a financial technology and market research company building practical tools, education and technology services for market participants." path="/about" />
    <div className="min-h-screen bg-[#06080D] text-white">
      <section className="relative isolate overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_10%,rgba(198,168,90,.17),transparent_42%),radial-gradient(ellipse_at_0%_90%,rgba(35,93,130,.16),transparent_40%)]" />
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8 sm:pb-20 sm:pt-12">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D6B46A]/30 bg-[#D6B46A]/[0.08] px-4 py-2 text-[10px] font-semibold uppercase tracking-[.2em] text-[#E8CC91]"><Compass className="h-3.5 w-3.5" /> About IFXTrades</div>
            <h1 className="mt-7 text-4xl font-semibold leading-[1.08] tracking-[-.045em] sm:text-6xl">A more considered way to work with <span className="font-serif font-normal italic text-[#D6B46A]">financial markets.</span></h1>
            <p className="mt-7 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">IFXTrades brings together market research, trader-focused software, education and technology services for financial businesses. Our aim is to make complex workflows clearer, more organized and easier to evaluate.</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/calendar" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3.5 text-sm font-semibold text-[#101827] hover:bg-[#E8CC91]">Explore the platform <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/contact" className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-5 py-3.5 text-sm font-semibold text-white hover:border-[#D6B46A]/60">Talk to our team <ArrowUpRight className="h-4 w-4" /></Link>
            </div>
          </div>
          <div className="mt-16 grid gap-3 border-t border-white/10 pt-7 sm:grid-cols-3">
            {[["01","Research & market context"],["02","Trader tools & education"],["03","Financial business technology"]].map(([n,label]) => <div key={n} className="flex items-center gap-4"><span className="font-mono text-xs text-[#D6B46A]">{n}</span><span className="text-sm text-slate-300">{label}</span></div>)}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:py-24">
        <div><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">Our perspective</div><h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Useful tools. Honest context. Clear responsibilities.</h2></div>
        <div className="space-y-5 text-sm leading-8 text-slate-300 sm:text-base"><p>Financial markets move quickly, but reliable decisions still depend on context, discipline and a clear understanding of risk. We build and bring together digital tools that help people follow markets, document their process and develop their knowledge.</p><p>For financial businesses, we provide a starting point for conversations about platform workflows, integrations, research operations and growth technology. Every engagement should be scoped around the client's actual requirements, available systems and applicable obligations.</p><p>We do not present ourselves as a retail broker, custodian or investment adviser. Our products are intended to support research, education and user-controlled workflows - not to promise returns or replace independent financial judgment.</p></div>
      </section>

      <section className="border-y border-white/10 bg-[#0A1524]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
          <div className="max-w-2xl"><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">What we bring together</div><h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">One ecosystem, distinct working paths.</h2><p className="mt-4 text-sm leading-7 text-slate-400">Explore the areas of the platform according to the work you need to do.</p></div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {CAPABILITIES.map(({icon:Icon,title,text}) => <article key={title} className="rounded-xl border border-white/10 bg-[#07101D] p-6"><Icon className="h-6 w-6 text-[#D6B46A]" /><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-400">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <div className="max-w-2xl"><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">How we work</div><h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Principles that keep the work grounded.</h2></div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map(({icon:Icon,title,text}) => <article key={title} className="flex gap-4 rounded-xl border border-white/10 bg-[#0B1727] p-6"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D6B46A]/20 bg-[#D6B46A]/[0.08] text-[#E8CC91]"><Icon className="h-5 w-5" /></div><div><h3 className="text-sm font-semibold">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-400">{text}</p></div></article>)}
        </div>
      </section>

      <section className="border-t border-white/10 bg-[#091321]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 px-5 py-16 sm:px-8 md:flex-row md:items-center">
          <div className="max-w-xl"><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">Next step</div><h2 className="mt-3 text-2xl font-semibold sm:text-3xl">Find the right place to begin.</h2><p className="mt-3 text-sm leading-7 text-slate-400">Browse the tools, learn about our business services or send the team a project inquiry.</p></div>
          <div className="flex flex-col gap-3 sm:flex-row"><Link to="/algorithms" className="rounded-lg border border-white/20 px-5 py-3 text-center text-sm font-medium hover:border-[#D6B46A]/60">Engineering services</Link><Link to="/contact" className="rounded-lg bg-[#D6B46A] px-5 py-3 text-center text-sm font-semibold text-[#101827] hover:bg-[#E8CC91]">Contact IFXTrades</Link></div>
        </div>
      </section>
    </div>
  </>
);

export default About;
