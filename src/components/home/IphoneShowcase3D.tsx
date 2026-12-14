import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Calendar,
  Lock,
  Newspaper,
  ShieldCheck,
  Signal,
  Wifi,
} from "lucide-react";
import { motion } from "motion/react";
import { resolveApiUrl } from "../../lib/installApiBase";
import { getCategoryCoverImage, proxyNewsImage } from "../../utils/newsImageProxy";

export interface IphoneNewsPreviewItem {
  id: string;
  seoSlug?: string;
  headline: string;
  summary?: string;
  category: string;
  impact: string;
  imageUrl?: string;
  publishedAt?: string;
  timestamp?: string;
}

export interface IphoneCalendarPreviewItem {
  id: string;
  currency: string;
  title?: string;
  event_name?: string;
  impact: string;
  time?: string;
  event_time?: string;
  scheduled_at?: string;
  scheduled_time?: string;
  forecast?: string | null;
  previous?: string | null;
}

type ShowcaseTab = "tradebook" | "news" | "calendar";

interface IphoneShowcase3DProps {
  initialTab?: ShowcaseTab;
  newsItems?: IphoneNewsPreviewItem[];
  calendarEvents?: IphoneCalendarPreviewItem[];
}

function formatMiniTime(iso?: string): string {
  if (!iso) return "LIVE";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "LIVE";
  return new Date(ts).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatEventSchedule(ev: IphoneCalendarPreviewItem): string {
  const raw = ev.scheduled_at || ev.scheduled_time || ev.time || ev.event_time;
  if (!raw) return "Scheduled";
  const ts = Date.parse(raw);
  if (Number.isNaN(ts)) return raw;
  return new Date(ts).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function getImpactBadgeColors(impact?: string): { bg: string; className: string; label: string } {
  const upper = (impact || "MEDIUM").toUpperCase();
  if (upper === "HIGH" || upper === "EXTREME") {
    return {
      bg: "rgba(244, 63, 94, 0.16)",
      className: "ifx-oled-rose",
      label: upper === "EXTREME" ? "EXTREME" : "HIGH",
    };
  }
  if (upper === "LOW") {
    return {
      bg: "rgba(148, 163, 184, 0.16)",
      className: "ifx-oled-muted",
      label: "LOW",
    };
  }
  return {
    bg: "rgba(212, 175, 55, 0.16)",
    className: "ifx-oled-gold",
    label: "MEDIUM",
  };
}

const TABS: ReadonlyArray<{ id: ShowcaseTab; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { id: "tradebook", label: "Tradebook", Icon: ShieldCheck },
  { id: "news", label: "Wire", Icon: Newspaper },
  { id: "calendar", label: "Events", Icon: Calendar },
];

/**
 * Retina-crisp front-facing iPhone Titanium Studio Mockup.
 * Zero 3D transform blur, zero overlapping corner stickers, and live data parity.
 */
export const IphoneShowcase3D: React.FC<IphoneShowcase3DProps> = ({
  initialTab = "tradebook",
  newsItems,
  calendarEvents,
}) => {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>(initialTab);
  const [liveNews, setLiveNews] = useState<IphoneNewsPreviewItem[]>(newsItems || []);
  const [liveCal, setLiveCal] = useState<IphoneCalendarPreviewItem[]>(calendarEvents || []);

  useEffect(() => {
    if (Array.isArray(newsItems) && newsItems.length > 0) {
      setLiveNews(newsItems);
    }
  }, [newsItems]);

  useEffect(() => {
    if (Array.isArray(calendarEvents) && calendarEvents.length > 0) {
      setLiveCal(calendarEvents);
    }
  }, [calendarEvents]);

  useEffect(() => {
    let cancelled = false;
    if (!newsItems || newsItems.length === 0) {
      fetch(resolveApiUrl("/api/news?limit=4"))
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const rows = Array.isArray(j?.data) ? j.data : Array.isArray(j?.news) ? j.news : [];
          if (!cancelled && rows.length > 0) setLiveNews(rows);
        })
        .catch(() => {});
    }
    if (!calendarEvents || calendarEvents.length === 0) {
      fetch(resolveApiUrl("/api/intelligence/calendar"))
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const rows = Array.isArray(j)
            ? j
            : Array.isArray(j?.data?.events)
              ? j.data.events
              : Array.isArray(j?.events)
                ? j.events
                : Array.isArray(j?.data)
                  ? j.data
                  : [];
          if (!cancelled && rows.length > 0) setLiveCal(rows.slice(0, 4));
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [newsItems, calendarEvents]);

  const leadStory = liveNews[0];
  const secondaryStories = liveNews.slice(1, 3);
  const topEvents = liveCal.slice(0, 3);

  return (
    <div
      data-testid="iphone-showcase-3d"
      aria-label="Interactive iPhone Titanium Studio mobile product showcase"
      className="relative mx-auto lg:mx-0 flex w-full max-w-[360px] flex-col items-center justify-center py-2 select-none"
    >
      {/* Subtle Dual-Theme Studio Halo (Adapts cleanly to Obsidian Dark & Pearl Light) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 inset-y-8 rounded-full blur-3xl opacity-55 [[data-theme=pearl]_&]:opacity-40"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(212,175,55,0.20), rgba(56,189,248,0.10) 54%, transparent 78%)",
        }}
      />

      {/* Grounded Studio Contact Shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 h-6 w-[250px] sm:w-[276px] rounded-full blur-xl bg-black/55 [[data-theme=pearl]_&]:bg-slate-900/20"
      />

      {/* Front-Facing iPhone Titanium Chassis */}
      <div className="relative w-[310px] sm:w-[340px]">
        {/* Machined Titanium Side Hardware Keys */}
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[98px] h-6 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[140px] h-11 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[194px] h-11 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-[3px] top-[158px] h-16 w-[3px] rounded-r-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />

        {/* Outer Brushed Graphite & Natural Titanium Frame */}
        <div
          className="relative rounded-[48px] p-[3.5px] shadow-[0_28px_60px_-14px_rgba(2,6,14,0.75)] [[data-theme=pearl]_&]:shadow-[0_24px_48px_-14px_rgba(15,23,42,0.24),0_4px_14px_-2px_rgba(15,23,42,0.10)]"
          style={{
            background:
              "linear-gradient(142deg, #E6E1D8 0%, #8C877F 22%, #363941 50%, #ACA69C 78%, #524F49 100%)",
            boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.34)",
          }}
        >
          {/* Precision Black OLED Glass Bezel */}
          <div
            className="relative overflow-hidden rounded-[44.5px] p-[8px]"
            style={{
              backgroundColor: "#07090D",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
            }}
          >
            {/* High-Contrast Retina OLED Screen */}
            <div
              className="ifx-phone-oled relative overflow-hidden rounded-[37px]"
              style={{
                background: "linear-gradient(180deg, #080D18 0%, #05070C 100%)",
                color: "#F8FAFC",
              }}
            >
              {/* Status Bar & Subtle Dynamic Island Pill */}
              <div className="flex items-center justify-between px-5 pt-3 pb-2.5">
                <span className="ifx-oled-title text-[12px] font-semibold tracking-tight tabular-nums">
                  9:41
                </span>

                {/* Subtle Dynamic Island Pill */}
                <div
                  aria-hidden="true"
                  className="flex h-[24px] w-[96px] items-center justify-between rounded-full px-3"
                  style={{
                    backgroundColor: "#020306",
                    border: "1px solid rgba(255,255,255,0.08)",
                    boxShadow: "inset 0 1px 2px rgba(0,0,0,0.9)",
                  }}
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-400/90" />
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      background:
                        "radial-gradient(circle at 35% 35%, #1E293B 0%, #090D16 65%, #020408 100%)",
                      border: "1px solid rgba(255,255,255,0.12)",
                    }}
                  />
                </div>

                <div className="ifx-oled-title flex items-center gap-1.5 text-[11px] font-semibold">
                  <Signal className="h-3.5 w-3.5" aria-hidden="true" />
                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
              </div>

              {/* Interactive Segmented Switcher (Tradebook | Wire | Events) */}
              <div
                role="tablist"
                aria-label="Pocket workspace sections"
                className="mx-4 grid grid-cols-3 gap-1 rounded-2xl p-1"
                style={{
                  backgroundColor: "#0D1424",
                  border: "1px solid rgba(255,255,255,0.09)",
                }}
              >
                {TABS.map(({ id, label, Icon }) => {
                  const selected = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(id)}
                      className={`relative flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-semibold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
                        selected ? "ifx-oled-ink" : "ifx-oled-muted"
                      }`}
                      style={{ color: selected ? "#05070B" : "#CBD5E1" }}
                    >
                      {selected && (
                        <motion.span
                          layoutId="iphone-showcase-tab-pill"
                          transition={{ type: "spring", duration: 0.28, bounce: 0 }}
                          className="absolute inset-0 rounded-xl"
                          style={{ backgroundColor: "#D4AF37" }}
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Screen Body */}
              <div className="flex min-h-[378px] flex-col justify-between gap-3.5 px-4 pt-3.5 pb-4">
                {activeTab === "tradebook" && (
                  <>
                    <div className="space-y-3">
                      {/* Authentic MT5 Read-Only & Prop Guard Card */}
                      <div
                        className="rounded-2xl p-4 space-y-3"
                        style={{
                          background: "linear-gradient(155deg, #10182B 0%, #0A101D 100%)",
                          border: "1px solid rgba(212,175,55,0.34)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="ifx-oled-emerald inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wide uppercase">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            MT5 Read-Only Sync
                          </span>
                          <span
                            className="ifx-oled-gold rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums"
                            style={{
                              backgroundColor: "rgba(212,175,55,0.14)",
                              border: "1px solid rgba(212,175,55,0.30)",
                            }}
                          >
                            $10 / 30d
                          </span>
                        </div>

                        <div>
                          <div className="ifx-oled-title text-[15px] font-bold tracking-tight">
                            Tradebook Pro Pass
                          </div>
                          <p className="ifx-oled-muted mt-1 text-[12px] leading-relaxed">
                            Investor-password telemetry, MAE/MFE analytics &amp; AI trade debriefs.
                          </p>
                        </div>

                        <div
                          className="space-y-1.5 rounded-xl p-3"
                          style={{
                            backgroundColor: "rgba(5, 7, 12, 0.55)",
                            border: "1px solid rgba(255,255,255,0.08)",
                          }}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="ifx-oled-muted font-medium">Prop Drawdown Guard</span>
                            <span className="ifx-oled-emerald font-mono font-bold tabular-nums">
                              &lt; 4.5% Cap Armed
                            </span>
                          </div>
                          <div
                            className="h-2 w-full overflow-hidden rounded-full"
                            style={{ backgroundColor: "rgba(255,255,255,0.10)" }}
                          >
                            <div
                              className="h-full w-[32%] rounded-full"
                              style={{
                                background: "linear-gradient(90deg, #10B981 0%, #34D399 100%)",
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Two Clean Hardware-Calibrated Status Tiles */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div
                          className="rounded-xl p-3"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="ifx-oled-cyan flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase">
                            <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Zero Custody</span>
                          </div>
                          <div className="ifx-oled-title mt-1 text-[13px] font-semibold">
                            Read-Only API
                          </div>
                          <div className="ifx-oled-muted mt-0.5 text-[11px]">
                            No trade execution
                          </div>
                        </div>

                        <div
                          className="rounded-xl p-3"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="ifx-oled-gold flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase">
                            <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Risk Lock</span>
                          </div>
                          <div className="ifx-oled-title mt-1 text-[13px] font-semibold">
                            No-Tilt Guard
                          </div>
                          <div className="ifx-oled-muted mt-0.5 text-[11px]">
                            SL &amp; session rules
                          </div>
                        </div>
                      </div>
                    </div>

                    <Link
                      to="/journal"
                      className="ifx-oled-ink flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-transform duration-150 active:scale-[0.98]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Launch Tradebook Pro</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </>
                )}

                {activeTab === "news" && (
                  <>
                    <div className="space-y-2.5">
                      {leadStory ? (
                        <Link
                          to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                          className="group block overflow-hidden rounded-2xl"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.10)",
                          }}
                        >
                          <div className="relative h-[132px] w-full overflow-hidden">
                            <img
                              src={
                                proxyNewsImage(
                                  leadStory.imageUrl,
                                  leadStory.category,
                                  leadStory.headline
                                ) || getCategoryCoverImage(leadStory.category, leadStory.headline)
                              }
                              alt={leadStory.headline}
                              loading="eager"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            <div
                              className="absolute inset-0"
                              style={{
                                background:
                                  "linear-gradient(180deg, rgba(5,7,11,0.15) 0%, rgba(5,7,11,0.92) 100%)",
                              }}
                            />
                            <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                              <span
                                className="ifx-oled-ink rounded-md px-2 py-0.5 font-mono text-[11px] font-bold uppercase"
                                style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                              >
                                {leadStory.category.replace("_", " ")}
                              </span>
                              <span
                                className="ifx-oled-title rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
                                style={{ backgroundColor: "rgba(5,7,11,0.75)" }}
                              >
                                {formatMiniTime(leadStory.publishedAt || leadStory.timestamp)}
                              </span>
                            </div>
                            <div className="ifx-oled-title absolute inset-x-3 bottom-3 line-clamp-2 text-[13px] font-bold leading-snug">
                              {leadStory.headline}
                            </div>
                          </div>
                        </Link>
                      ) : (
                        <Link
                          to="/intelligence"
                          className="flex h-[132px] flex-col justify-between rounded-2xl p-4 text-left transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.10)",
                          }}
                        >
                          <span className="ifx-oled-gold font-mono text-[11px] font-bold uppercase">
                            Market Wire Desk
                          </span>
                          <span className="ifx-oled-title text-[14px] font-semibold leading-snug">
                            Open Live Macro, Gold &amp; FX Briefings &rarr;
                          </span>
                        </Link>
                      )}

                      {secondaryStories.map((story) => (
                        <Link
                          key={story.id}
                          to={`/intelligence/${encodeURIComponent(story.seoSlug || story.id)}`}
                          className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="ifx-oled-cyan font-mono text-[11px] font-semibold uppercase tabular-nums">
                              {story.category.replace("_", " ")} &middot;{" "}
                              {formatMiniTime(story.publishedAt || story.timestamp)}
                            </div>
                            <div className="ifx-oled-title mt-0.5 line-clamp-1 text-[12px] font-semibold">
                              {story.headline}
                            </div>
                          </div>
                          <ArrowUpRight
                            className="ifx-oled-gold h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    </div>

                    <Link
                      to="/intelligence"
                      className="ifx-oled-ink flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-transform duration-150 active:scale-[0.98]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Open Market Wire</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </>
                )}

                {activeTab === "calendar" && (
                  <>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="ifx-oled-cyan font-mono text-[11px] font-bold uppercase tracking-wider">
                          Macro Release Radar
                        </span>
                        <span className="ifx-oled-muted font-mono text-[11px] tabular-nums">
                          UTC Desk
                        </span>
                      </div>

                      {topEvents.length > 0 ? (
                        topEvents.map((ev) => {
                          const badge = getImpactBadgeColors(ev.impact);
                          const title = ev.title || ev.event_name || "Macro Release";
                          const sched = formatEventSchedule(ev);
                          return (
                            <Link
                              key={ev.id}
                              to={`/calendar/${encodeURIComponent((ev.currency || "usd").toLowerCase())}`}
                              className="block rounded-xl px-3.5 py-2.5 transition-opacity hover:opacity-90"
                              style={{
                                backgroundColor: "#0C1322",
                                border: "1px solid rgba(255,255,255,0.09)",
                              }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="ifx-oled-gold font-mono text-[11px] font-bold">
                                    {ev.currency}
                                  </span>
                                  <span className="ifx-oled-muted font-mono text-[11px] tabular-nums">
                                    {sched}
                                  </span>
                                </div>
                                <span
                                  className={`${badge.className} shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold uppercase`}
                                  style={{ backgroundColor: badge.bg }}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <div className="ifx-oled-title mt-1 line-clamp-1 text-[13px] font-semibold">
                                {title}
                              </div>
                              {(ev.forecast || ev.previous) && (
                                <div className="ifx-oled-muted mt-0.5 flex items-center gap-3 font-mono text-[11px] tabular-nums">
                                  {ev.forecast && <span>Fcst: {ev.forecast}</span>}
                                  {ev.previous && <span>Prev: {ev.previous}</span>}
                                </div>
                              )}
                            </Link>
                          );
                        })
                      ) : (
                        <div
                          className="rounded-2xl p-4 space-y-1.5"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="ifx-oled-title text-[13px] font-semibold">
                            Live Central Bank &amp; CPI Radar
                          </div>
                          <p className="ifx-oled-muted text-[12px] leading-relaxed">
                            CPI, FOMC, NFP &amp; BoJ catalysts load directly from the live economic feed.
                          </p>
                        </div>
                      )}
                    </div>

                    <Link
                      to="/calendar"
                      className="ifx-oled-ink flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-bold transition-transform duration-150 active:scale-[0.98]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Open Full Calendar</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </>
                )}
              </div>

              {/* Bottom Home Indicator */}
              <div className="flex justify-center pb-2.5">
                <div
                  className="h-[4px] w-28 rounded-full"
                  style={{ backgroundColor: "rgba(255,255,255,0.28)" }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
