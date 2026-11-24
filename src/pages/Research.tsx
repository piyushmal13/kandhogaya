import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, ExternalLink, FileText, Radar } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { useHomepageIntelligence } from "../hooks/useHomepageIntelligence";

const formatPublishedAt = (value?: string) => {
  if (!value || !Number.isFinite(Date.parse(value))) return "Publication time unavailable";
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

export const Research: React.FC = () => {
  const { data, isLoading, error } = useHomepageIntelligence();
  const topDriver = data?.top_driver ?? null;
  const stories = data?.featured_research ?? [];

  return (
    <>
      <PageMeta
        title="Market Research & Insights | IFXTrades"
        description="Explore source-attributed market research, macro context, key facts and scenario analysis from the connected IFXTrades research feed."
        path="/research"
        keywords={["market research", "macro research", "forex research", "market insights", "trading research"]}
      />

      <main className="ifx-editorial ifx-research-page min-h-screen pb-20">
        <section className="ifx-research-intro">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <p className="ifx-research-kicker"><Radar size={14} /> RESEARCH / MARKET CONTEXT</p>
            <div className="mt-7 grid gap-8 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <h1 className="ifx-display max-w-4xl text-5xl leading-[.98] sm:text-6xl lg:text-7xl">
                  Context before conviction.
                </h1>
                <p className="mt-6 max-w-2xl text-sm leading-7 text-[#697076] sm:text-base">
                  Read market developments with their sources, dates, key facts and uncertainties in view. Research is context for your own decisions—not a trade instruction or a promise of outcomes.
                </p>
              </div>
              <div className="lg:col-span-4 lg:justify-self-end">
                <Link to="/calendar" className="ifx-research-link">
                  Open economic calendar <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pt-12 sm:px-8 sm:pt-16">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <p className="ifx-research-kicker">CONNECTED INTELLIGENCE FEED</p>
              <h2 className="ifx-display mt-2 text-3xl sm:text-4xl">Market context</h2>
            </div>
            <span className="ifx-research-asof">{data?.as_of ? `Feed as of ${formatPublishedAt(data.as_of)}` : "Awaiting feed"}</span>
          </div>

          {isLoading ? (
            <div className="ifx-research-empty">Loading source-backed market context…</div>
          ) : error ? (
            <div className="ifx-research-empty">
              <strong>Research feed unavailable</strong>
              <p className="mt-2">The connected feed could not be reached. No sample market view is substituted.</p>
            </div>
          ) : topDriver ? (
            <article className="ifx-research-driver">
              <div className="flex flex-wrap items-center gap-3">
                <span className="ifx-research-impact">{topDriver.impact_tier} IMPACT</span>
                <span className="ifx-research-meta">{topDriver.category}</span>
                <span className="ifx-research-meta">{formatPublishedAt(topDriver.published_at)}</span>
              </div>
              <h3 className="ifx-display mt-6 max-w-4xl text-3xl leading-tight text-white sm:text-5xl">{topDriver.headline}</h3>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-white/65">{topDriver.subheadline}</p>
              <div className="mt-8 grid gap-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <p className="ifx-research-section-label">WHY IT MATTERS</p>
                  <p className="mt-3 text-sm leading-7 text-white/75">{topDriver.why_it_matters}</p>
                  {topDriver.affected_assets?.length > 0 && (
                    <div className="mt-6">
                      <p className="ifx-research-section-label">AFFECTED MARKETS REFERENCED</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {topDriver.affected_assets.map(asset => <span className="ifx-research-chip" key={asset}>{asset}</span>)}
                      </div>
                    </div>
                  )}
                </div>
                <aside className="ifx-research-source-panel lg:col-span-5">
                  <p className="ifx-research-section-label">PRIMARY SOURCE</p>
                  <a href={topDriver.source_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#e2b999] hover:underline">
                    {topDriver.source_name} <ExternalLink size={13} />
                  </a>
                  <p className="mt-4 text-xs leading-6 text-white/45">
                    Source and publication time are shown as supplied by the connected research feed.
                  </p>
                </aside>
              </div>
              {topDriver.key_facts?.length > 0 && (
                <div className="mt-8 border-t border-white/10 pt-6">
                  <p className="ifx-research-section-label">KEY FACTS</p>
                  <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                    {topDriver.key_facts.map((fact, index) => <li className="text-sm leading-6 text-white/70" key={index}>— {fact.text}</li>)}
                  </ul>
                </div>
              )}
            </article>
          ) : (
            <div className="ifx-research-empty">
              <strong>No current market driver is available.</strong>
              <p className="mt-2">The feed has not supplied a verified lead item. Browse published research or check the calendar for scheduled releases.</p>
              <Link to="/blog" className="ifx-research-link mt-5">Browse research archive <ArrowRight size={14} /></Link>
            </div>
          )}
        </section>

        <section className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 sm:pt-20">
          <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="ifx-research-kicker">PUBLISHED RESEARCH</p>
              <h2 className="ifx-display mt-2 text-3xl sm:text-4xl">Research notes & analysis</h2>
            </div>
            <Link to="/blog" className="ifx-research-link">Full article archive <ArrowUpRight size={14} /></Link>
          </div>

          {stories.length > 0 ? (
            <div className="ifx-research-story-grid">
              {stories.map(story => (
                <article className="ifx-research-story" key={story.editorial_id}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="ifx-research-meta">{formatPublishedAt(story.published_at)}</span>
                    <span className="ifx-research-meta">{story.reading_time_minutes} min read</span>
                  </div>
                  <h3 className="mt-6 text-xl font-semibold leading-snug text-[#171a1d]">{story.headline}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#697076]">{story.summary}</p>
                  <div className="mt-6 border-t border-[var(--ifx-editorial-line)] pt-4">
                    <p className="ifx-research-section-label !text-[#895638]">SOURCE REFERENCES</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                      {story.source_references?.slice(0, 3).map(source => (
                        <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#77472e] hover:underline">
                          {source.source_name} <ExternalLink size={11} className="inline" />
                        </a>
                      ))}
                    </div>
                  </div>
                  <Link to={`/blog/${story.slug}`} className="ifx-research-link mt-6">
                    Read research note <ArrowRight size={14} />
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="ifx-research-empty">
              <BookOpen size={22} />
              <strong>No featured research is available in the connected feed.</strong>
              <p className="mt-2">The page will not invent dated research notes or performance claims to fill this space.</p>
              <Link to="/blog" className="ifx-research-link mt-5">Browse published articles <ArrowRight size={14} /></Link>
            </div>
          )}
        </section>

        <section className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 sm:pt-20">
          <div className="ifx-research-disclaimer">
            <FileText size={18} className="text-[#d7aa88]" />
            <div>
              <p className="ifx-research-section-label">RESEARCH USE & RISK</p>
              <p className="mt-2 text-xs leading-6 text-white/60">
                Market research is informational and may be incomplete, delayed or revised. It is not personalised investment advice, a recommendation to transact, or a guarantee of future results. Verify material information with the linked primary sources and consider the risks of leveraged products.
              </p>
            </div>
          </div>
        </section>
      </main>
    </>
  );
};

export default Research;
