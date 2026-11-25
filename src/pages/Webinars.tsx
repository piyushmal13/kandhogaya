import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { WebinarHub } from "../components/events/WebinarHub";
import { AdBanner } from "../components/ui/AdBanner";

export const Webinars: React.FC = () => (
  <>
    <PageMeta
      title="Webinar Schedule | IFXTrades"
      description="Browse webinars and learning sessions actually published in the IFXTrades event schedule. Dates, speakers and joining details are shown when confirmed."
      path="/webinars"
      keywords={["IFXTrades webinars", "market education", "trading workshops", "financial technology learning"]}
    />
    <main className="min-h-screen bg-[#080B10] pb-16 pt-8 text-white sm:pb-20 sm:pt-12">
      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="border-b border-white/10 pb-8 sm:pb-10">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">Events and learning</div>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">Webinars and live sessions.</h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-400 sm:text-base">Review events published by the IFXTrades team. If no session is currently scheduled, this page will say so instead of displaying sample dates, speakers or sponsor information.</p>
        </div>

        <div className="space-y-8 py-9 sm:py-12">
          <AdBanner placement="webinar" />
          <WebinarHub />
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#10151D] p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-3">
            <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-[#D6B46A]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Looking for self-paced learning?</h2>
              <p className="mt-1 text-xs leading-5 text-slate-400">Browse published courses and the lessons currently available.</p>
            </div>
          </div>
          <Link to="/courses" className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-[#D6B46A] transition hover:text-white">View courses <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
      <section className="mx-auto mt-8 max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#10151D] p-6 sm:flex-row sm:items-center">
          <div><h2 className="text-lg font-semibold text-white">Sponsor an IFXTrades session</h2><p className="mt-1 text-sm leading-6 text-slate-400">Discuss event sponsorship, partner placement and audience-fit with our team.</p></div>
          <Link to="/consultation?source=webinar_sponsorship" className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-3 text-sm font-semibold text-[#10151D]">Enquire about sponsorship <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </main>
  </>
);

export default Webinars;
