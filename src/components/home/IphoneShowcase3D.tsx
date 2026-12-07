import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowUpRight, Calendar, Newspaper, ShieldCheck, Signal } from "lucide-react";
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
  forecast?: string | null;
  previous?: string | null;
}

interface IphoneShowcase3DProps {
  initialTab?: "news" | "calendar";
  newsItems?: IphoneNewsPreviewItem[];
  calendarEvents?: IphoneCalendarPreviewItem[];
  compact?: boolean;
}

function formatUtcMiniTime(iso?: string): string {
  if (!iso) return "LIVE";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "LIVE";
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export const IphoneShowcase3D: React.FC<IphoneShowcase3DProps> = ({
  initialTab = "news",
  newsItems,
  calendarEvents,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<"news" | "calendar">(initialTab);
  const [liveNews, setLiveNews] = useState<IphoneNewsPreviewItem[]>(newsItems || []);
  const [liveCal, setLiveCal] = useState<IphoneCalendarPreviewItem[]>(calendarEvents || []);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; hovering: boolean }>({
    rx: 5,
    ry: -10,
    hovering: false,
  });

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
    let active = true;
    const needsNews = !newsItems || newsItems.length === 0;
    const needsCal = !calendarEvents || calendarEvents.length === 0;
    if (!needsNews && !needsCal) return;

    if (needsNews) {
      fetch("/api/news?limit=5", { headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!active || !json) return;
          const rows = Array.isArray(json.news) ? json.news : Array.isArray(json.data) ? json.data : [];
          if (rows.length > 0) setLiveNews(rows.slice(0, 5));
        })
        .catch(() => {});
    }

    if (needsCal) {
      fetch("/api/intelligence/calendar", { headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!active || !json) return;
          const rows = Array.isArray(json.events) ? json.events : Array.isArray(json.data) ? json.data : [];
          if (rows.length > 0) setLiveCal(rows.slice(0, 6));
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [newsItems, calendarEvents]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({
      rx: Number((-py * 14).toFixed(2)),
      ry: Number((px * 18).toFixed(2)),
      hovering: true,
    });
  };

  const resetTilt = () => {
    setTilt({ rx: 5, ry: -10, hovering: false });
  };

  const topStory = liveNews[0];
  const secondaryStories = liveNews.slice(1, 4);
  const topStoryImg = topStory
    ? proxyNewsImage(topStory.imageUrl, topStory.category, topStory.headline) ||
      getCategoryCoverImage(topStory.category, topStory.headline)
    : getCategoryCoverImage("gold", "Spot Gold XAUUSD Macro Terminal");

  return (
    <div
      className="relative flex items-center justify-center py-4 select-none"
      style={{ perspective: "1450px" }}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
    >
      {/* Ambient Titanium Backdrop Glow (Subtle, Theme-Adaptive) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-10 bottom-10 rounded-full bg-[#D4AF37]/12 blur-3xl [[data-theme=pearl]_&]:bg-[#9A6F0C]/10"
      />

      {/* 3D Titanium iPhone Pro Max Chassis */}
      <div
        className={`relative transition-transform duration-300 ease-out will-change-transform ${
          compact ? "w-[292px] sm:w-[310px]" : "w-[310px] sm:w-[338px]"
        }`}
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) ${
            tilt.hovering ? "translateY(-4px) scale(1.015)" : "translateY(0px)"
          }`,
        }}
      >
        {/* Left Side Titanium Action + Volume Hardware Buttons */}
        <div
          aria-hidden="true"
          className="absolute -left-[4px] top-24 h-7 w-[4px] rounded-l-sm bg-gradient-to-b from-[#9E8B6E] to-[#50493F]"
        />
        <div
          aria-hidden="true"
          className="absolute -left-[4px] top-36 h-11 w-[4px] rounded-l-sm bg-gradient-to-b from-[#9E8B6E] to-[#50493F]"
        />
        <div
          aria-hidden="true"
          className="absolute -left-[4px] top-50 h-11 w-[4px] rounded-l-sm bg-gradient-to-b from-[#9E8B6E] to-[#50493F]"
        />
        {/* Right Side Titanium Camera Control / Power Button */}
        <div
          aria-hidden="true"
          className="absolute -right-[4px] top-36 h-16 w-[4px] rounded-r-sm bg-gradient-to-b from-[#9E8B6E] to-[#50493F]"
        />

        {/* Grade-5 Titanium Outer Bezel */}
        <div className="relative rounded-[50px] bg-gradient-to-br from-[#6B6153] via-[#272932] to-[#4A433A] p-[3.5px] shadow-[0_32px_70px_-14px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,255,255,0.12)] [[data-theme=pearl]_&]:shadow-[0_28px_65px_-12px_rgba(15,23,42,0.28)]">
          {/* Ultra-Thin Black OLED Screen Gasket */}
          <div className="relative overflow-hidden rounded-[46px] bg-[#05070B] p-2.5 text-[#F8FAFC]">
            {/* Glass Specular Sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rotate-12 rounded-full bg-gradient-to-br from-white/[0.08] via-white/[0.02] to-transparent"
            />

            {/* Status Bar & Dynamic Island */}
            <div className="relative z-10 flex items-center justify-between px-3 pt-1.5 pb-2.5">
              <span className="font-mono text-[10px] font-semibold tracking-tight text-slate-200 tabular-nums">
                9:41
              </span>

              {/* Dynamic Island Pill */}
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black px-3 py-1 shadow-inner">
                <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
                <span className="font-mono text-[9px] font-bold tracking-wider text-[#F8FAFC]">
                  XAU · LIVE WIRE
                </span>
              </div>

              <div className="flex items-center gap-1 text-slate-300">
                <Signal className="h-3 w-3" aria-hidden="true" />
                <span className="font-mono text-[9px] font-bold">5G</span>
              </div>
            </div>

            {/* Interactive In-Phone App Viewport */}
            <div className="relative z-10 flex flex-col justify-between rounded-[34px] border border-white/[0.08] bg-[#0B101B] p-3.5 min-h-[452px]">
              <div className="space-y-3">
                {/* In-Phone Desk Switcher Header */}
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
                      iOS Pro Terminal
                    </div>
                    <div className="text-xs font-bold text-[#F8FAFC]">
                      IFXTrades Market Desk
                    </div>
                  </div>
                  <div className="inline-flex rounded-full border border-white/10 bg-[#05070B] p-0.5 text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setActiveTab("news")}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition cursor-pointer ${
                        activeTab === "news"
                          ? "bg-[#D4AF37] text-[#05070B]"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Newspaper className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>News</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("calendar")}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition cursor-pointer ${
                        activeTab === "calendar"
                          ? "bg-[#D4AF37] text-[#05070B]"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Calendar</span>
                    </button>
                  </div>
                </div>

                {/* Screen Content: Live News Feed */}
                {activeTab === "news" ? (
                  <div className="space-y-2.5">
                    {topStory ? (
                      <Link
                        to={`/intelligence/${encodeURIComponent(topStory.seoSlug || topStory.id)}`}
                        className="group block overflow-hidden rounded-2xl border border-white/10 bg-[#05070B]"
                      >
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D121D]">
                          <img
                            src={topStoryImg}
                            alt={topStory.headline}
                            loading="eager"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#05070B] via-transparent to-transparent" />
                          <span className="absolute left-2.5 top-2 rounded bg-[#D4AF37] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#05070B]">
                            {topStory.category.replace("_", " ")} · {topStory.impact}
                          </span>
                        </div>
                        <div className="p-2.5">
                          <h4 className="line-clamp-2 text-xs font-bold leading-snug text-[#F8FAFC] group-hover:text-[#F3DC8E]">
                            {topStory.headline}
                          </h4>
                        </div>
                      </Link>
                    ) : (
                      <div className="rounded-2xl border border-white/10 bg-[#05070B] p-4 text-xs text-slate-400">
                        Streaming live macro wire headlines...
                      </div>
                    )}

                    <div className="divide-y divide-white/[0.07]">
                      {secondaryStories.map((story) => {
                        const thumb =
                          proxyNewsImage(story.imageUrl, story.category, story.headline) ||
                          getCategoryCoverImage(story.category, story.headline);
                        return (
                          <Link
                            key={story.id}
                            to={`/intelligence/${encodeURIComponent(story.seoSlug || story.id)}`}
                            className="group flex items-center gap-2.5 py-2 transition hover:bg-white/[0.02]"
                          >
                            <img
                              src={thumb}
                              alt={story.headline}
                              loading="eager"
                              decoding="async"
                              className="h-11 w-14 shrink-0 rounded-lg border border-white/10 object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-mono text-[9px] uppercase text-[#38BDF8]">
                                {story.category.replace("_", " ")} · {story.impact}
                              </div>
                              <div className="line-clamp-2 text-[11px] font-semibold leading-tight text-[#F8FAFC] group-hover:text-[#F3DC8E]">
                                {story.headline}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="rounded-xl border border-[#D4AF37]/30 bg-[#05070B] px-3 py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Activity className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                        <span className="font-mono text-[10px] font-bold text-[#F8FAFC]">
                          UPCOMING RELEASES
                        </span>
                      </div>
                      <span className="font-mono text-[9px] text-emerald-400">LIVE FEED</span>
                    </div>

                    <div className="divide-y divide-white/[0.08]">
                      {(liveCal.length > 0 ? liveCal.slice(0, 5) : []).map((ev) => {
                        const title = ev.event_name || ev.title || "Macro Release";
                        const imp = String(ev.impact || "HIGH").toUpperCase();
                        return (
                          <Link
                            key={ev.id}
                            to={`/calendar/${(ev.currency || "usd").toLowerCase()}`}
                            className="group block py-2 transition hover:bg-white/[0.02]"
                          >
                            <div className="flex items-center justify-between font-mono text-[9px]">
                              <span className="font-bold text-[#38BDF8]">
                                {ev.currency} ·{" "}
                                <span
                                  className={
                                    imp === "HIGH" || imp === "EXTREME"
                                      ? "text-rose-400"
                                      : "text-amber-300"
                                  }
                                >
                                  {imp}
                                </span>
                              </span>
                              <span className="text-slate-400 tabular-nums">
                                {formatUtcMiniTime(ev.event_time || ev.time)}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] font-semibold text-[#F8FAFC] group-hover:text-[#F3DC8E]">
                              {title}
                            </div>
                            <div className="mt-0.5 font-mono text-[9px] text-slate-400">
                              Fcst: {ev.forecast || "—"} | Prior: {ev.previous || "—"}
                            </div>
                          </Link>
                        );
                      })}
                      {liveCal.length === 0 && (
                        <div className="py-8 text-center text-xs text-slate-400">
                          Loading central bank &amp; CPI release schedule...
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom In-Phone Action Bar */}
              <div className="mt-3 space-y-2 border-t border-white/[0.08] pt-2.5">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Non-Custodial Wire
                  </span>
                  <Link
                    to={activeTab === "news" ? "/intelligence" : "/calendar"}
                    className="inline-flex items-center gap-1 font-mono font-bold text-[#D4AF37] hover:underline"
                  >
                    <span>Open Full View</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>

                {/* iOS Home Indicator Bar */}
                <div className="mx-auto h-1 w-24 rounded-full bg-white/30" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
