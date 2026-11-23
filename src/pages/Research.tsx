import React, { useState } from "react";
import { ArrowUpRight, BookOpen, CalendarClock, CheckCircle2, CircleAlert, ExternalLink, Mail, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { useHomepageIntelligence } from "../hooks/useHomepageIntelligence";
import { subscribeToNewsletter } from "../services/apiHandlers";

export const Research: React.FC = () => {
  const { data, isLoading, error, refetch } = useHomepageIntelligence();
  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [subscribeError, setSubscribeError] = useState<string | null>(null);

  const topDriver = data?.top_driver ?? null;
  const events = data?.live_pulse ?? [];
  const stories = data?.featured_research ?? [];

  const handleSubscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubscribeError(null);
    setSubscribing(true);
    try {
      const result = await subscribeToNewsletter(email.trim());
      if (!result.success) {
        setSubscribeError(result.error || "We could not register your email. Please try again.");
        return;
      }
      setSubscribed(true);
      setEmail("");
    } catch {
      setSubscribeError("We could not register your email. Please try again.");
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div className="ifx-editorial min-h-screen pb-24">
      <PageMeta
        title="Market research and intelligence | IFXTrades"
        description="Explore IFXTrades market research, source-backed event analysis and editorial notes. Market views are informational and may be unavailable when verified source data is not available."
        path="/research"
        keywords={["IFXTrades market research", "macro event analysis", "trading research", "economic event commentary"]}
      />
      <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
          <div>
            <p className="ifx-kicker mb-6">Research and market context</p>
            <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Read the evidence. Understand the context.</h1>
            <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
              A place for source-linked market event analysis, research notes and educational context. Information is shown when a qualifying public record is available; missing releases or quotes are not estimated or invented.
            </p>
          </div>
          <div className="ifx-dark-panel p-8 sm:p-10">
            <p className="ifx-kicker !text-[#d29a70] mb-4">How to read this page</p>
            <h2 className="ifx-display text-3xl mb-4">A source is part of the story.</h2>
            <p className="text-sm leading-7 text-white/70">Check publication time, original source, methodology, assumptions and uncertainty. Impact scores are classifications, not a prediction of price direction or a guarantee of trading outcomes.</p>
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-10 py-14 md:py-20">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="ifx-kicker mb-2">Current public intelligence</p>
              <h2 className="ifx-display text-4xl sm:text-5xl">The latest verified context.</h2>
            </div>
            <button type="button" onClick={() => void refetch()} disabled={isLoading} className="ifx-button-secondary !w-auto disabled:opacity-50">
              <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>

          {isLoading ? (
            <div className="ifx-panel p-8 text-sm" style={{ color: "var(--ifx-editorial-muted)" }}>Loading the public research feed…</div>
          ) : error ? (
            <div className="ifx-panel p-8" role="alert">
              <div className="flex items-center gap-2 font-semibold mb-2"><CircleAlert size={18} /> Research feed unavailable</div>
              <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>The current source could not be reached. No fallback figures or sample events are being displayed.</p>
            </div>
          ) : topDriver ? (
            <article className="ifx-dark-panel p-7 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <span className="ifx-kicker !text-[#d29a70]">{topDriver.category.replaceAll("_", " ")}</span>
                <span className="text-xs text-white/60">{topDriver.impact_tier} impact · score {topDriver.impact_score}/100</span>
              </div>
              <h3 className="ifx-display text-3xl sm:text-5xl mb-5">{topDriver.headline}</h3>
              <p className="text-sm sm:text-base leading-7 text-white/75 max-w-4xl">{topDriver.why_it_matters}</p>
              <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-white/60">
                <span className="inline-flex items-center gap-2"><CalendarClock size={14} /> {new Date(topDriver.published_at).toLocaleString()}</span>
                <a href={topDriver.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#d29a70] hover:underline">{topDriver.source_name} <ExternalLink size={13} /></a>
              </div>
              {topDriver.key_facts.length > 0 && (
                <div className="grid md:grid-cols-2 gap-3 mt-8">
                  {topDriver.key_facts.map((fact, index) => (
                    <div key={index} className="border border-white/10 p-4">
                      <p className="text-sm text-white/80">{fact.text}</p>
                      {(fact.actual !== undefined || fact.forecast !== undefined || fact.previous !== undefined) && (
                        <p className="text-xs text-white/50 mt-2">Actual: {fact.actual ?? "—"} · Forecast: {fact.forecast ?? "—"} · Previous: {fact.previous ?? "—"}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {topDriver.scenarios.length > 0 && (
                <div className="mt-8">
                  <h4 className="ifx-kicker !text-[#d29a70] mb-3">Conditional scenarios</h4>
                  <div className="grid md:grid-cols-2 gap-3">
                    {topDriver.scenarios.map((scenario, index) => (
                      <div key={index} className="border border-white/10 p-4">
                        <p className="text-sm font-semibold text-white mb-2">{scenario.condition}</p>
                        <p className="text-xs leading-6 text-white/60">{scenario.rationale}</p>
                        <p className="text-xs text-white/50 mt-3">Direction: {scenario.expected_direction} · Confidence: {scenario.confidence}</p>
                        <p className="text-xs text-white/50 mt-1">Invalidated by: {scenario.invalidation_condition}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-[11px] leading-5 text-white/45 mt-8">For information and education only. Scenario analysis is conditional, not a recommendation or a promise of market behaviour.</p>
            </article>
          ) : (
            <div className="ifx-panel p-8 sm:p-10">
              <p className="ifx-kicker mb-3">No qualifying event</p>
              <h3 className="ifx-display text-3xl sm:text-4xl mb-4">No verified market driver is currently available.</h3>
              <p className="text-sm leading-7 max-w-3xl" style={{ color: "var(--ifx-editorial-muted)" }}>The public feed has no event that currently meets the publication requirements for source, timestamp, score and analysis. The page will remain quiet rather than display an invented macro headline or confidence figure.</p>
            </div>
          )}
        </div>
      </section>

      <section className="px-6 sm:px-10 pb-16">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-6">
          <div className="ifx-panel p-7 sm:p-9">
            <p className="ifx-kicker mb-3">Event stream</p>
            <h2 className="ifx-display text-3xl mb-6">Recent source-backed events</h2>
            {events.length ? (
              <div className="divide-y" style={{ borderColor: "var(--ifx-editorial-line)" }}>
                {events.map((item) => (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap justify-between gap-2 mb-2 text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>
                      <span>{item.category.replaceAll("_", " ")} · {item.impact_tier}</span>
                      <time dateTime={item.published_at}>{new Date(item.published_at).toLocaleString()}</time>
                    </div>
                    <h3 className="font-semibold mb-2">{item.title}</h3>
                    <p className="text-sm leading-6 mb-3" style={{ color: "var(--ifx-editorial-muted)" }}>{item.summary}</p>
                    <a className="ifx-link inline-flex items-center gap-2" href={item.source_url} target="_blank" rel="noopener noreferrer">{item.source_name} <ExternalLink size={13} /></a>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>No public event records are available at the moment.</p>
            )}
          </div>

          <div className="ifx-panel p-7 sm:p-9">
            <p className="ifx-kicker mb-3">Published notes</p>
            <h2 className="ifx-display text-3xl mb-6">Research archive</h2>
            {stories.length ? (
              <div className="space-y-5">
                {stories.map((story) => (
                  <article key={story.editorial_id} className="border-b ifx-rule pb-5 last:border-0">
                    <h3 className="font-semibold mb-2">{story.headline}</h3>
                    <p className="text-sm leading-6 mb-3" style={{ color: "var(--ifx-editorial-muted)" }}>{story.summary}</p>
                    <div className="flex justify-between items-center gap-3 text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>
                      <span>{new Date(story.published_at).toLocaleDateString()} · {story.reading_time_minutes} min</span>
                      <Link className="ifx-link inline-flex items-center gap-1" to={`/research/${story.slug}`}>Read note <ArrowUpRight size={13} /></Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>No approved research notes are published yet. Only approved content with source links and complete publication details appears here.</p>
            )}
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-10">
        <div className="max-w-7xl mx-auto ifx-dark-panel p-8 sm:p-12 grid lg:grid-cols-[1fr_.9fr] gap-10 items-center">
          <div>
            <p className="ifx-kicker !text-[#d29a70] mb-3">Weekly research memo</p>
            <h2 className="ifx-display text-3xl sm:text-4xl mb-4">A measured read on the markets.</h2>
            <p className="text-sm leading-7 text-white/65">Register your email to receive research updates. Subscription is only confirmed after the mailing request is accepted.</p>
          </div>
          <div>
            {subscribed ? (
              <div className="flex items-center gap-3 text-sm text-white" role="status"><CheckCircle2 size={20} /> Your subscription request was recorded.</div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-3">
                <label htmlFor="research-email" className="sr-only">Email address</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input id="research-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" className="min-h-12 flex-1 px-4 bg-white text-[#171a1d] placeholder:text-[#697076] outline-none focus:ring-2 focus:ring-[#d29a70]" />
                  <button type="submit" disabled={subscribing} className="ifx-button-primary !w-auto disabled:opacity-50"><Mail size={14} /> {subscribing ? "Submitting…" : "Subscribe"}</button>
                </div>
                {subscribeError && <p className="text-xs text-red-300" role="alert">{subscribeError}</p>}
              </form>
            )}
            <p className="text-[11px] text-white/45 mt-4">You can unsubscribe from email updates. See our <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
