import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CalendarDays, ChartNoAxesCombined, GraduationCap } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { WebinarHub } from "../components/events/WebinarHub";
import { AdBanner } from "../components/ui/AdBanner";

const LEARNING_PATHS = [
  {
    icon: BookOpen,
    title: "Published courses",
    description: "Browse the current course catalogue, including lesson information and prices where those fields have been published.",
    to: "/courses",
    action: "Explore courses"
  },
  {
    icon: CalendarDays,
    title: "Webinars and sessions",
    description: "See confirmed sessions from the event schedule. Registration is saved through the event service; joining details are shared separately by the organiser.",
    to: "/webinars",
    action: "View webinars"
  },
  {
    icon: ChartNoAxesCombined,
    title: "Market research",
    description: "Build context around economic releases, market structure and source-attributed research before making trading decisions.",
    to: "/research",
    action: "Read research"
  },
  {
    icon: BookOpen,
    title: "Pro Playbook",
    description: "A focused trader resource designed to support preparation, risk discipline and structured review. One-time price: $10.",
    to: "/pricing",
    action: "View Pro Playbook"
  }
];

export const Academy: React.FC = () => (
  <>
    <PageMeta
      title="IFXTrades Academy | Courses, Webinars and Market Education"
      description="Explore the published IFXTrades course catalogue, upcoming webinars and market research. Learning resources and event details are shown when available."
      path="/academy"
      keywords={["IFXTrades Academy", "trading education", "market research", "forex learning", "webinars"]}
    />

    <main className="min-h-screen bg-[#080B10] pb-16 text-white sm:pb-20">
      <section className="relative overflow-hidden border-b border-white/[0.08] bg-[#080B10] py-12 sm:py-16">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(214,180,106,0.06),transparent_48%)]" />
        <div className="relative mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">
            <GraduationCap className="h-4 w-4" /> IFXTrades learning
          </div>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Build a stronger understanding of the markets.</h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
            Explore practical learning material, published courses and scheduled discussions. We show course and event information from their respective services rather than promising sessions, speakers or access that have not been confirmed.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/courses" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">
              Browse courses <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/webinars" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/30">
              View event schedule
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
        <div className="max-w-2xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">Learning pathways</div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Choose where to start.</h2>
        </div>

        <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {LEARNING_PATHS.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="flex flex-col rounded-xl border border-white/10 bg-[#10151D] p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D6B46A]/10 text-[#D6B46A]"><Icon className="h-5 w-5" /></div>
                <h3 className="mt-5 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-400">{item.description}</p>
                <Link to={item.to} className="mt-6 inline-flex items-center gap-2 border-t border-white/10 pt-4 text-sm font-semibold text-[#D6B46A] transition hover:text-white">
                  {item.action} <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-t border-white/10 bg-[#080B10] py-12 sm:py-16">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">Curriculum focus areas</div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Learn the disciplines behind the trade.</h2>
            <p className="mt-3 text-sm leading-7 text-slate-400">These are the Academy's core subject areas. Enrolment, lesson availability, instructor details and pricing are shown on a course record only when published.</p>
          </div>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { n: "01", title: "Macro regime analysis", text: "Central-bank policy, rate differentials, economic releases and cross-asset context." },
              { n: "02", title: "Liquidity & market structure", text: "Session behaviour, liquidity pools, order-flow concepts and execution context." },
              { n: "03", title: "Quantitative risk architecture", text: "Position sizing, drawdown limits, expectancy, exposure and capital preservation." },
              { n: "04", title: "Algorithmic execution", text: "MQL5 concepts, testing methodology, platform compatibility and integration safeguards." }
            ].map(track => <article key={track.n} className="rounded-xl border border-white/10 bg-[#10151D] p-5"><div className="text-xs tabular-nums text-[#D6B46A]">{track.n}</div><h3 className="mt-4 text-base font-semibold text-white">{track.title}</h3><p className="mt-2 text-sm leading-6 text-slate-400">{track.text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="border-t border-white/[0.08] bg-[#090D13] py-10 sm:py-14">
        <div className="mx-auto mb-8 max-w-[1280px] px-5 sm:px-8 lg:px-10"><AdBanner placement="webinar" /></div>
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <WebinarHub />
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-8 sm:px-8 lg:px-10">
        <p className="max-w-4xl text-xs leading-6 text-slate-500">
          IFXTrades learning resources are general educational information. They do not constitute personalised investment advice, trading signals or a guarantee of financial results. Always review course access, payment and event details before proceeding.
        </p>
      </section>
    </main>
  </>
);

export default Academy;
