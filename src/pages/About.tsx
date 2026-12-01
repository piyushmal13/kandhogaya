import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, Building2, CalendarDays, ChartNoAxesCombined, Compass, GraduationCap, ShieldCheck, Users, Workflow } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";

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
    <div className="min-h-screen bg-transparent text-white">
      <PageHero
        eyebrow="About IFXTrades | Est. 2018"
        title="A structured institutional desk for"
        accentTitle="financial markets."
        description="IFXTrades brings together market research, trader-focused risk software, education, and B2B broker technology to make complex workflows transparent and disciplined."
        actions={
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/calendar" className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-5 text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91] transition">Explore Platform <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/contact" className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-[#0E1628] px-5 text-xs font-semibold uppercase tracking-wider text-white hover:border-[#D4AF37]/60 transition">Talk to Desk <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" /></Link>
          </div>
        }
        bottomSlot={
          <div className="grid gap-3 sm:grid-cols-3">
            {[["01", "Research & market context"], ["02", "Trader tools & education"], ["03", "Financial business technology"]].map(([n, label]) => (
              <div key={n} className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-[#0E1628]/80 px-4 py-2.5">
                <span className="font-mono text-xs font-bold text-[#D4AF37]">{n}</span>
                <span className="text-xs sm:text-sm text-[#CBD5E1]">{label}</span>
              </div>
            ))}
          </div>
        }
      />

      <section className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:py-20">
        <div><div className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#D4AF37]">Our perspective</div><h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Useful tools. Honest context. Clear boundaries.</h2></div>
        <div className="space-y-5 text-sm leading-8 text-[#CBD5E1] sm:text-base"><p>Financial markets move quickly, but reliable decisions still depend on context, discipline and a clear understanding of risk. We build and bring together digital tools that help people follow markets, document their process and develop their knowledge.</p><p>For financial businesses, we provide a starting point for conversations about platform workflows, integrations, research operations and growth technology. Every engagement should be scoped around the client's actual requirements, available systems and applicable obligations.</p><p>We do not present ourselves as a retail broker, custodian or investment adviser. Our products are intended to support research, education and user-controlled workflows - not to promise returns or replace independent financial judgment.</p></div>
      </section>

      <section className="border-y border-white/10 bg-[#0A1120]/80">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="max-w-2xl"><div className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#D4AF37]">What we bring together</div><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">One ecosystem, distinct working paths.</h2><p className="mt-3 text-sm leading-7 text-[#CBD5E1]">Explore the areas of the platform according to the work you need to do.</p></div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {CAPABILITIES.map(({icon:Icon,title,text}) => <article key={title} className="rounded-2xl border border-white/[0.12] bg-[#0E1628] p-6"><Icon className="h-6 w-6 text-[#D4AF37]" /><h3 className="mt-4 text-lg font-bold text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-[#CBD5E1]">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
        <div className="max-w-2xl"><div className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#D4AF37]">How we work</div><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Principles that keep the work grounded.</h2></div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map(({icon:Icon,title,text}) => <article key={title} className="flex gap-4 rounded-2xl border border-white/[0.12] bg-[#0E1628] p-6"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/[0.1] text-[#E8CC91]"><Icon className="h-5 w-5" /></div><div><h3 className="text-base font-bold text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-[#CBD5E1]">{text}</p></div></article>)}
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
