import React from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowUpRight, CalendarDays, Clock3, ExternalLink,
  FileText, RefreshCw, ShieldCheck
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { useHomepageIntelligence } from "../hooks/useHomepageIntelligence";

const formatDate = (value?: string) => {
  if (!value) return "Publication time not supplied";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Publication time not supplied"
    : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date) + " UTC";
};

const sourceHost = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); }
  catch { return "Open source"; }
};

export const Research: React.FC = () => {
  const { data, isLoading, error, refetch } = useHomepageIntelligence();
  const driver = data?.top_driver ?? null;
  const stories = data?.featured_research ?? [];
  const events = data?.live_pulse ?? [];

  return (
    <>
      <PageMeta
        title="Market research and event intelligence"
        description="Explore source-attributed market events, validated research notes and macro context from IFXTrades. Published information includes dates, references and risk limitations."
        path="/research"
        keywords={["IFXTrades research", "market research", "economic events", "forex market context", "trading research"]}
      />

      <main className="min-h-screen bg-[#f4f6f8] text-[#172c42]">
        <section className="border-b border-[#dfe5eb] bg-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.1fr_.9fr] md:px-8 md:py-20">
            <div className="max-w-3xl">
              <p className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#147d78]">
                <Activity size={14} /> IFXTrades / Research desk
              </p>
              <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-.04em] text-[#14283f] md:text-6xl">
                Market context, with its sources in view.
              </h1>
              <p className="mt-6 max-w-2xl text-sm leading-7 text-[#617286] md:text-base">
                Review published market research and event information with clear timestamps,
                original-source references and visible data limitations. We do not fill gaps
                with invented forecasts, rates or analyst commentary.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/blog" className="inline-flex min-h-11 items-center gap-2 bg-[#14283f] px-5 text-xs font-semibold text-white hover:bg-[#203d5c]">
                  Research archive <ArrowUpRight size={15} />
                </Link>
                <Link to="/calendar" className="inline-flex min-h-11 items-center gap-2 border border-[#cfd9e1] bg-white px-5 text-xs font-semibold text-[#23415d] hover:border-[#147d78]">
                  Economic calendar <CalendarDays size={15} />
                </Link>
              </div>
            </div>
            <div className="flex flex-col justify-between border border-[#dfe5eb] bg-[#f7f9fa] p-6 md:p-8">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#147d78]">Research data status</span>
                <span className="inline-flex items-center gap-2 text-[10px] text-[#6d7c8b]">
                  <span className={`h-2 w-2 rounded-full ${isLoading ? "bg-amber-400" : error ? "bg-rose-500" : "bg-[#147d78]"}`} />
                  {isLoading ? "Updating" : error ? "Feed unavailable" : "Provider response"}
                </span>
              </div>
              <div className="mt-10">
                <p className="text-3xl font-semibold tracking-tight text-[#14283f]">{stories.length.toString().padStart(2, "0")}</p>
                <p className="mt-1 text-xs text-[#657588]">Validated research items in this feed response</p>
              </div>
              <div className="mt-7 flex items-end justify-between gap-4 border-t border-[#dfe5eb] pt-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#82909d]">Last feed timestamp</p>
                  <p className="mt-1 text-xs font-medium text-[#40566c]">{formatDate(data?.as_of)}</p>
                </div>
                <button type="button" onClick={() => void refetch()} disabled={isLoading} className="inline-flex min-h-9 items-center gap-2 border border-[#d2dce4] px-3 text-[10px] font-semibold text-[#34536e] disabled:opacity-50">
                  <RefreshCw size={12} className={isLoading ? "animate-spin" : ""} /> Refresh
                </button>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl space-y-10 px-5 py-10 md:px-8 md:py-14">
          <section className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
            <article className="border border-[#dfe5eb] bg-white p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7edf1] pb-4">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#147d78]">
                  <ShieldCheck size={14} /> Current event context
                </p>
                {driver && <span className="border border-[#dfe5eb] px-2.5 py-1 text-[9px] font-semibold text-[#647588]">{driver.impact_tier} impact · score {driver.impact_score}/100</span>}
              </div>
              {driver ? (
                <>
                  <h2 className="mt-6 max-w-3xl text-2xl font-semibold leading-tight tracking-[-.025em] text-[#14283f] md:text-3xl">{driver.headline}</h2>
                  <p className="mt-3 text-sm leading-7 text-[#617286]">{driver.subheadline}</p>
                  <div className="mt-6 grid gap-5 md:grid-cols-2">
                    <div className="bg-[#f4f6f8] p-4">
                      <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#718193]">Why it matters</p>
                      <p className="mt-2 text-xs leading-6 text-[#40566c]">{driver.why_it_matters}</p>
                    </div>
                    <div className="bg-[#f4f6f8] p-4">
                      <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#718193]">Affected assets</p>
                      <p className="mt-2 text-xs leading-6 text-[#40566c]">{driver.affected_assets.length ? driver.affected_assets.join(" · ") : "Not specified by source"}</p>
                    </div>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#e7edf1] pt-4">
                    <div>
                      <p className="text-[10px] font-semibold text-[#40566c]">{driver.source_name}</p>
                      <p className="mt-1 text-[10px] text-[#84919d]">{formatDate(driver.published_at)}</p>
                    </div>
                    <a href={driver.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-semibold text-[#147d78] hover:underline">
                      View original source <ExternalLink size={13} />
                    </a>
                  </div>
                </>
              ) : (
                <div className="py-12">
                  <h2 className="text-xl font-semibold text-[#14283f]">{isLoading ? "Checking the research feed…" : "No current event context is available."}</h2>
                  <p className="mt-3 max-w-xl text-sm leading-7 text-[#6b7b8c]">
                    {error ? "The intelligence service did not return a usable response. Retry the feed or use the calendar and published archive." : "A lead event will appear here only when the connected source returns a validated item. No sample event is substituted."}
                  </p>
                </div>
              )}
            </article>

            <aside className="border border-[#dfe5eb] bg-white p-6">
              <div className="flex items-center justify-between border-b border-[#e7edf1] pb-4">
                <h2 className="text-sm font-semibold text-[#14283f]">Event pulse</h2>
                <Link to="/calendar" className="text-[10px] font-semibold text-[#147d78] hover:underline">Full calendar ↗</Link>
              </div>
              {events.length ? (
                <div className="divide-y divide-[#e7edf1]">
                  {events.slice(0, 5).map((event) => (
                    <div key={event.id} className="py-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#147d78]">{event.currency || event.country}</span>
                        <span className="text-[9px] text-[#7b8997]">{event.impact_tier} impact</span>
                      </div>
                      <p className="mt-2 text-xs font-semibold leading-5 text-[#263e55]">{event.title}</p>
                      <p className="mt-1 line-clamp-2 text-[10px] leading-5 text-[#718193]">{event.summary}</p>
                      <a href={event.source_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[9px] font-semibold text-[#147d78]">Source: {event.source_name} <ExternalLink size={10} /></a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-xs leading-6 text-[#718193]">No validated event items were returned in this response.</p>
              )}
            </aside>
          </section>

          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#147d78]">Published analysis</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#14283f]">Research notes and briefings</h2>
                <p className="mt-2 text-xs leading-6 text-[#718193]">Items appear only after passing the public editorial validation pipeline.</p>
              </div>
              <Link to="/blog" className="inline-flex items-center gap-2 text-xs font-semibold text-[#147d78] hover:underline">Browse archive <ArrowUpRight size={14} /></Link>
            </div>
            {stories.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {stories.map((story) => (
                  <article key={story.editorial_id} className="flex min-h-[290px] flex-col border border-[#dfe5eb] bg-white p-6">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[9px] font-bold uppercase tracking-[.14em] text-[#147d78]">{story.category || "Research"}</span>
                      <span className="inline-flex items-center gap-1 text-[9px] text-[#84919d]"><Clock3 size={11} /> {story.reading_time_minutes} min</span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold leading-snug text-[#203950]">{story.headline}</h3>
                    <p className="mt-3 flex-1 text-xs leading-6 text-[#6a7a8b]">{story.summary}</p>
                    <div className="mt-5 border-t border-[#e7edf1] pt-4">
                      <p className="text-[9px] text-[#8794a1]">{formatDate(story.published_at)}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[9px] text-[#718193]">{story.source_references.length} source reference(s)</span>
                        <Link to={`/blog/${story.slug}`} className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#147d78] hover:underline">Read research <ArrowUpRight size={12} /></Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="border border-dashed border-[#cfd9e1] bg-white px-6 py-12 text-center">
                <FileText size={22} className="mx-auto text-[#82909d]" />
                <h3 className="mt-4 text-sm font-semibold text-[#30485f]">{isLoading ? "Loading validated research" : "No published research items in this feed"}</h3>
                <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-[#718193]">When an item is approved for public distribution, it will appear here with its publication date and source references. You can also browse the independently published archive.</p>
                <Link to="/blog" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-[#147d78] hover:underline">Open research archive <ArrowUpRight size={13} /></Link>
              </div>
            )}
          </section>

          <section className="border border-[#dfe5eb] bg-[#eaf0f3] p-6 md:p-8">
            <div className="flex items-start gap-4">
              <ShieldCheck size={20} className="mt-1 shrink-0 text-[#147d78]" />
              <div>
                <h2 className="text-sm font-semibold text-[#203950]">Research and risk notice</h2>
                <p className="mt-2 max-w-4xl text-xs leading-6 text-[#617286]">
                  Market information and commentary are provided for general informational and educational purposes. They are not personal investment advice, an offer, a solicitation or a recommendation to transact. Data may be delayed, incomplete or revised. Verify material facts with the linked original source and consider your own circumstances and risk controls.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
};

export default Research;
