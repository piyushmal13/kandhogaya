import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, Building2, CalendarDays, ChartNoAxesCombined, GraduationCap, ShieldCheck, Users, Workflow } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";

const PRINCIPLES = [
  { icon: ShieldCheck, title: "Clear boundaries", text: "We separate software, courses, and market commentary from regulated brokerage, investment advice, and order execution." },
  { icon: ChartNoAxesCombined, title: "Sourced data", text: "Market notes carry timestamps and stated assumptions. Product descriptions cover only features that are live." },
  { icon: Workflow, title: "Practical tooling", text: "Calculators, risk checks, and intake workflows are built around concrete sizing and execution tasks." },
  { icon: Users, title: "Accountable delivery", text: "Custom software starts with written specifications and agreed test checks before coding begins." },
];

const CAPABILITIES = [
  { icon: CalendarDays, title: "Macro context", text: "Economic calendar releases, central bank notes, and gold/FX scenario briefings." },
  { icon: BookOpen, title: "Execution records", text: "MT5 trade journaling, excursion metrics, and stop-loss discipline checks." },
  { icon: GraduationCap, title: "Courses and desk updates", text: "Structured quantitative lessons, live Sunday webinars, and public macro desk channels." },
  { icon: Building2, title: "Broker and custom tech", text: "Sponsored broker placements, IB tracking, and custom MQL, Python, or Pine software." },
];

export const About: React.FC = () => (
  <>
    <PageMeta title="About IFXTrades | Financial Technology & Market Research" description="IFXTrades builds risk-journaling software, macro market briefings, structured courses, and B2B broker infrastructure. Est. 2018." path="/about" />
    <div className="min-h-screen bg-transparent text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
      <PageHero
        eyebrow="About IFXTrades | Est. 2018"
        title="Trading tools and macro research"
        accentTitle="built around risk discipline."
        description="IFXTrades builds risk-journaling software, macro market briefings, structured courses, and B2B broker infrastructure."
        actions={
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link to="/calendar" className="fi-btn-gold inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-5 text-xs font-bold uppercase tracking-wider text-[#05070B] hover:bg-[#E6C25A] transition-colors duration-150">Open calendar <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            <Link to="/contact" className="inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-[#0E1628] px-5 text-xs font-semibold uppercase tracking-wider text-[#F8FAFC] hover:border-[#D4AF37]/60 transition-colors duration-150 [[data-theme=pearl]_&]:border-slate-900/15 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A]">Contact us <ArrowUpRight className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" /></Link>
          </div>
        }
        bottomSlot={
          <div className="grid gap-3 sm:grid-cols-3">
            {[["01", "Macro wire & calendar"], ["02", "Tradebook & courses"], ["03", "Custom algos & broker tech"]].map(([n, label]) => (
              <div key={n} className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-[#0E1628]/80 px-4 py-2.5 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white">
                <span className="font-mono text-xs font-bold tabular-nums text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">{n}</span>
                <span className="text-xs sm:text-sm text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">{label}</span>
              </div>
            ))}
          </div>
        }
      />

      <section className="mx-auto grid max-w-7xl gap-8 sm:gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[.8fr_1.2fr] lg:px-8 lg:py-20">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">Our perspective</p>
          <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-[#F8FAFC] sm:text-4xl [[data-theme=pearl]_&]:text-[#0F172A]">Software and market notes with clear boundaries</h2>
        </div>
        <div className="space-y-5 text-sm leading-8 text-[#D1D5DB] sm:text-base [[data-theme=pearl]_&]:text-[#334155]"><p>Consistent trading depends on position sizing, record-keeping, and knowing when high-impact data hits the tape. We build software for tracking those numbers and publish daily notes on rates, currencies, and gold.</p><p>We also work with brokerages and prop firms on sponsored placements, introducing-broker routing, and custom software builds. Every build starts with a written scope matched to the firm's platforms and licensing rules.</p><p>IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, manage accounts, or act as a broker-dealer or investment adviser.</p></div>
      </section>

      <section className="border-y border-white/10 bg-[#0A1120]/80 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">Platform areas</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl [[data-theme=pearl]_&]:text-[#0F172A]">Four parts of the platform</h2>
          </div>
          <div className="mt-8 sm:mt-10 grid gap-4 sm:grid-cols-2">
            {CAPABILITIES.map(({icon:Icon,title,text}) => (
              <article key={title} className="rounded-2xl border border-white/[0.12] bg-[#0E1628] p-6 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
                <Icon className="h-6 w-6 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">How we work</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl [[data-theme=pearl]_&]:text-[#0F172A]">Operating principles</h2>
        </div>
        <div className="mt-8 sm:mt-10 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map(({icon:Icon,title,text}) => (
            <article key={title} className="flex gap-4 rounded-2xl border border-white/[0.12] bg-[#0E1628] p-6 [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/[0.1] text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/25 [[data-theme=pearl]_&]:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-[#7C5806]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">{text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-white/10 bg-[#091321] [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-[#EBF0F7]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 px-4 py-12 sm:px-6 sm:py-16 md:flex-row md:items-center lg:px-8">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-[.18em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">Next step</p>
            <h2 className="mt-3 text-2xl font-semibold text-[#F8FAFC] sm:text-3xl [[data-theme=pearl]_&]:text-[#0F172A]">Start with a tool or send a brief</h2>
            <p className="mt-3 text-sm leading-7 text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">Open the Tradebook, review custom software options, or message the desk directly.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/algorithms" className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/20 px-5 py-3 text-center text-sm font-medium text-[#F8FAFC] hover:border-[#D4AF37]/60 transition-colors duration-150 [[data-theme=pearl]_&]:border-slate-900/15 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A]">Custom algorithms</Link>
            <Link to="/contact" className="fi-btn-gold inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#D4AF37] px-5 py-3 text-center text-sm font-semibold text-[#05070B] hover:bg-[#E6C25A] transition-colors duration-150">Contact IFXTrades</Link>
          </div>
        </div>
      </section>
    </div>
  </>
);

export default About;
