import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, Building2, CalendarDays, ChartNoAxesCombined, Compass, GraduationCap, ShieldCheck, Users, Workflow } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";

const PRINCIPLES = [
  { icon: ShieldCheck, title: "Clear boundaries", text: "We separate software, courses, and market commentary from regulated brokerage, investment advice, and order execution." },
  { icon: ChartNoAxesCombined, title: "Sourced data", text: "Market notes carry timestamps and stated assumptions, and we describe product capabilities according to what is live today." },
  { icon: Workflow, title: "Practical tooling", text: "Every calculator, risk check, and intake workflow exists to solve a concrete sizing or execution problem." },
  { icon: Users, title: "Accountable delivery", text: "Custom software starts with written specifications and agreed test checks before coding begins." },
];

const CAPABILITIES = [
  { icon: CalendarDays, title: "Macro context", text: "Economic calendar releases, central bank notes, and gold/FX scenario briefings." },
  { icon: BookOpen, title: "Execution records", text: "MT5 trade journaling, excursion metrics, and stop-loss discipline checks." },
  { icon: GraduationCap, title: "Courses and community", text: "Structured quantitative lessons, live Sunday webinars, and trader discussion rooms." },
  { icon: Building2, title: "Broker and custom tech", text: "Sponsored broker placements, IB tracking, and custom MQL, Python, or Pine software." },
];

export const About: React.FC = () => (
  <>
    <PageMeta title="About IFXTrades | Financial Technology & Market Research" description="IFXTrades builds risk-journaling software, macro market briefings, structured courses, and B2B broker infrastructure. Est. 2018." path="/about" />
    <div className="min-h-screen bg-transparent text-white">
      <PageHero
        eyebrow="About IFXTrades | Est. 2018"
        title="Trading tools and macro research"
        accentTitle="built around risk discipline."
        description="IFXTrades builds risk-journaling software, macro market briefings, structured courses, and B2B broker infrastructure."
        actions={
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/calendar" className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-5 text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91] transition">Open calendar <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/contact" className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-[#0E1628] px-5 text-xs font-semibold uppercase tracking-wider text-white hover:border-[#D4AF37]/60 transition">Contact us <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" /></Link>
          </div>
        }
        bottomSlot={
          <div className="grid gap-3 sm:grid-cols-3">
            {[["01", "Macro wire & calendar"], ["02", "Tradebook & courses"], ["03", "Custom algos & broker tech"]].map(([n, label]) => (
              <div key={n} className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-[#0E1628]/80 px-4 py-2.5">
                <span className="font-mono text-xs font-bold text-[#D4AF37]">{n}</span>
                <span className="text-xs sm:text-sm text-[#D1D5DB]">{label}</span>
              </div>
            ))}
          </div>
        }
      />

      <section className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:py-20">
        <div><div className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#D4AF37]">Our perspective</div><h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Software and market notes with clear boundaries</h2></div>
        <div className="space-y-5 text-sm leading-8 text-[#D1D5DB] sm:text-base"><p>Consistent trading depends on position sizing, record-keeping, and knowing when high-impact data hits the tape. We build software for tracking those numbers and publish daily notes on rates, currencies, and gold.</p><p>On the B2B side, we work with brokerages and prop firms on sponsored placements, introducing-broker routing, and custom software builds. Every technical engagement starts with a written scope matched to the firm's existing platforms and licensing requirements.</p><p>IFXTrades is a software and research company. We are not a retail broker, custodian, or investment adviser, and we do not hold client funds, manage accounts, or guarantee trading outcomes.</p></div>
      </section>

      <section className="border-y border-white/10 bg-[#0A1120]/80">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="max-w-2xl"><div className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#D4AF37]">Platform areas</div><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Four parts of the platform</h2><p className="mt-3 text-sm leading-7 text-[#D1D5DB]">Each section handles a specific job in your trading or brokerage workflow.</p></div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {CAPABILITIES.map(({icon:Icon,title,text}) => <article key={title} className="rounded-2xl border border-white/[0.12] bg-[#0E1628] p-6"><Icon className="h-6 w-6 text-[#D4AF37]" /><h3 className="mt-4 text-lg font-bold text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-[#D1D5DB]">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
        <div className="max-w-2xl"><div className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#D4AF37]">How we work</div><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Operating principles</h2></div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map(({icon:Icon,title,text}) => <article key={title} className="flex gap-4 rounded-2xl border border-white/[0.12] bg-[#0E1628] p-6"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/[0.1] text-[#E8CC91]"><Icon className="h-5 w-5" /></div><div><h3 className="text-base font-bold text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-[#D1D5DB]">{text}</p></div></article>)}
        </div>
      </section>

      <section className="border-t border-white/10 bg-[#091321]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 px-5 py-16 sm:px-8 md:flex-row md:items-center">
          <div className="max-w-xl"><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">Next step</div><h2 className="mt-3 text-2xl font-semibold sm:text-3xl">Start with a tool or send a brief</h2><p className="mt-3 text-sm leading-7 text-[#D1D5DB]">Open the Tradebook, review custom software options, or message the desk directly.</p></div>
          <div className="flex flex-col gap-3 sm:flex-row"><Link to="/algorithms" className="rounded-lg border border-white/20 px-5 py-3 text-center text-sm font-medium hover:border-[#D6B46A]/60">Custom algorithms</Link><Link to="/contact" className="rounded-lg bg-[#D6B46A] px-5 py-3 text-center text-sm font-semibold text-[#101827] hover:bg-[#E8CC91]">Contact IFXTrades</Link></div>
        </div>
      </section>
    </div>
  </>
);

export default About;
