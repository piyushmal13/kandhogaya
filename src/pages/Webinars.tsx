import React, { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, CalendarDays, CircleAlert, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { useWebinars } from "@/hooks/useWebinars";
import { WebinarCard } from "@/components/institutional/WebinarCard";
import { WebinarCardSkeleton } from "@/components/ui/Skeleton";
import { PageMeta } from "@/components/site/PageMeta";

export const Webinars: React.FC = () => {
  const { data: webinars = [], isLoading, isError, refetch } = useWebinars();
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");
  const filtered = webinars.filter(item => activeTab === "upcoming" ? item.status !== "past" : item.status === "past");

  return (
    <main className="ifx-editorial min-h-screen pb-24">
      <PageMeta
        title="Webinars and recorded sessions | IFXTrades"
        description="Browse webinars and recorded sessions published in the IFXTrades events catalogue. Session dates, speakers, access and availability are shown from the published event record."
        path="/webinars"
        keywords={["trading webinars", "market education sessions", "IFXTrades webinars"]}
      />
      <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-14 border-b ifx-rule">
        <div className="max-w-7xl mx-auto">
          <p className="ifx-kicker flex items-center gap-2 mb-6"><Video size={15} /> Webinars and sessions</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] max-w-6xl mb-8">Learn in a format that invites questions.</h1>
          <p className="max-w-3xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
            Explore sessions that have been published in the event catalogue. A session is shown only when an event record exists; no placeholder broadcast status, infrastructure feed or unannounced schedule is implied.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link to="/courses" className="ifx-button-secondary">Browse published courses <ArrowUpRight size={14} /></Link>
            <Link to="/research" className="ifx-button-secondary">Read research <ArrowUpRight size={14} /></Link>
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-10 py-12 md:py-16">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="ifx-kicker mb-2">Published event catalogue</p>
              <h2 className="ifx-display text-3xl sm:text-4xl">Sessions and recordings</h2>
            </div>
            <div className="flex gap-2">
              {(["upcoming", "past"] as const).map(tab => (
                <button key={tab} type="button" aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)} className={activeTab === tab ? "ifx-button-primary !w-auto !min-h-9 !px-4" : "ifx-button-secondary !w-auto !min-h-9 !px-4"}>
                  {tab === "upcoming" ? "Upcoming" : "Past sessions"}
                </button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {["session-1", "session-2", "session-3"].map(key => <WebinarCardSkeleton key={key} />)}
            </div>
          ) : isError ? (
            <div className="ifx-panel p-8" role="alert">
              <div className="flex items-center gap-2 font-semibold mb-3"><CircleAlert size={18} /> Event catalogue unavailable</div>
              <p className="text-sm leading-7 mb-5" style={{ color: "var(--ifx-editorial-muted)" }}>The session catalogue could not be loaded. No sample webinars or placeholder live broadcasts are being displayed.</p>
              <button type="button" onClick={() => void refetch()} className="ifx-button-secondary !w-auto">Try again</button>
            </div>
          ) : filtered.length ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map(webinar => <motion.div key={webinar.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><WebinarCard webinar={webinar} /></motion.div>)}
            </div>
          ) : (
            <div className="ifx-panel p-8 sm:p-10 text-center">
              <CalendarDays size={25} className="mx-auto mb-4" style={{ color: "var(--ifx-editorial-muted)" }} />
              <h3 className="ifx-display text-3xl mb-3">{activeTab === "upcoming" ? "No upcoming sessions are published." : "No recorded sessions are published."}</h3>
              <p className="text-sm leading-7 max-w-2xl mx-auto" style={{ color: "var(--ifx-editorial-muted)" }}>When an event or recording is approved and published, its date, presenter, access details and availability will appear here.</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
};

export default Webinars;
