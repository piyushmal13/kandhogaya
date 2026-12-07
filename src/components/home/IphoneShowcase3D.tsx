import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Calendar, Newspaper, ShieldCheck, Signal } from "lucide-react";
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
  initialTab?: "news" | "tradebook";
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

/**
 * Compact 3D Natural Titanium Pro Max showcase introducing IFXTrades' mobile
 * Tradebook Pro risk guardrails and real-time Macro Wire.
 */
export const IphoneShowcase3D: React.FC<IphoneShowcase3DProps> = ({
  initialTab = "news",
  newsItems,
  calendarEvents,
}) => {
  const [activeTab, setActiveTab] = useState<"news" | "tradebook">(initialTab);
  const [liveNews, setLiveNews] = useState<IphoneNewsPreviewItem[]>(newsItems || []);
  const [liveCal, setLiveCal] = useState<IphoneCalendarPreviewItem[]>(calendarEvents || []);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; hovering: boolean }>({
    rx: 4,
    ry: -7,
    hovering: false,
  });

  useEffect(() => {
    if (Array.isArray(newsItems) && newsItems.length > 0) setLiveNews(newsItems);
  }, [newsItems]);

  useEffect(() => {
    if (Array.isArray(calendarEvents) && calendarEvents.length > 0) setLiveCal(calendarEvents);
  }, [calendarEvents]);

  useEffect(() => {
    let cancelled = false;
    if (!newsItems || newsItems.length === 0) {
      fetch("/api/news?limit=4")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!cancelled && j?.success && Array.isArray(j.data)) setLiveNews(j.data);
        })
        .catch(() => {});
    }
    if (!calendarEvents || calendarEvents.length === 0) {
      fetch("/api/intelligence/calendar")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const rows = Array.isArray(j?.data) ? j.data : Array.isArray(j?.events) ? j.events : [];
          if (!cancelled && rows.length > 0) setLiveCal(rows.slice(0, 4));
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [newsItems, calendarEvents]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 10, ry: x * 14, hovering: true });
  };

  const resetTilt = () => setTilt({ rx: 4, ry: -7, hovering: false });

  const leadStory = liveNews[0];
  const nextStory = liveNews[1];
  const topEvents = liveCal.slice(0, 2);

  return (
    <div
      data-testid="iphone-showcase-3d"
      aria-label="Interactive 3D Titanium iPhone Pro Max mobile product preview"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      className="relative mx-auto flex w-full max-w-[238px] items-center justify-center py-2 select-none"
      style={{ perspective: "1200px" }}
    >
      <div
        className="relative w-full transition-transform duration-300 ease-out"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(${tilt.hovering ? 1.02 : 1})`,
        }}
      >
        {/* Subtle Titanium Side Keys */}
        <div
          aria-hidden="true"
          className="absolute -left-[2.5px] top-[64px] h-5 w-[2.5px] rounded-l bg-[#8D8981]/80"
        />
        <div
          aria-hidden="true"
          className="absolute -left-[2.5px] top-[96px] h-9 w-[2.5px] rounded-l bg-[#8D8981]/80"
        />
        <div
          aria-hidden="true"
          className="absolute -right-[2.5px] top-[84px] h-12 w-[2.5px] rounded-r bg-[#8D8981]/80"
        />

        {/* Compact Grade-5 Titanium Chassis */}
        <div className="relative rounded-[34px] border-[2px] border-[#8D8981]/65 bg-gradient-to-b from-[#2A2C30] via-[#121418] to-[#08090C] p-[6px] shadow-[0_24px_50px_-14px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,255,255,0.1)_inset]">
          <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#05070B] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white">
            {/* Compact Status Bar & Dynamic Island */}
            <div className="flex items-center justify-between px-3.5 pt-2.5 pb-1.5 text-[9px] font-semibold text-white [[data-theme=pearl]_&]:text-slate-900">
              <span className="tabular-nums">9:41</span>
              <div className="flex items-center gap-1 rounded-full bg-black px-2.5 py-0.5 text-[8px] font-mono font-bold tracking-wider text-[#F8FAFC] ring-1 ring-white/15">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>IFX DESK</span>
              </div>
              <span className="inline-flex items-center gap-0.5 font-mono text-[8px] text-[#38BDF8]">
                <Signal className="h-2.5 w-2.5" aria-hidden="true" />
                5G
              </span>
            </div>

            {/* Mode Switcher */}
            <div className="mx-3 mt-0.5 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0B101B] p-0.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100">
              <button
                type="button"
                onClick={() => setActiveTab("news")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1 text-[9px] font-bold transition cursor-pointer ${
                  activeTab === "news"
                    ? "bg-[#D4AF37] text-[#05070B]"
                    : "text-slate-300 hover:text-white [[data-theme=pearl]_&]:text-slate-700"
                }`}
              >
                <Newspaper className="h-2.5 w-2.5" aria-hidden="true" />
                <span>News Wire</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("tradebook")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1 text-[9px] font-bold transition cursor-pointer ${
                  activeTab === "tradebook"
                    ? "bg-[#D4AF37] text-[#05070B]"
                    : "text-slate-300 hover:text-white [[data-theme=pearl]_&]:text-slate-700"
                }`}
              >
                <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Tradebook</span>
              </button>
            </div>

            {/* Pocket Viewport */}
            <div className="p-3 space-y-2">
              {activeTab === "news" ? (
                <>
                  {leadStory ? (
                    <Link
                      to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                      className="group block overflow-hidden rounded-xl border border-white/10 bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                    >
                      <div className="relative h-24 w-full overflow-hidden">
                        <img
                          src={
                            proxyNewsImage(leadStory.imageUrl, leadStory.category, leadStory.headline) ||
                            getCategoryCoverImage(leadStory.category, leadStory.headline)
                          }
                          alt={leadStory.headline}
                          loading="eager"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#05070B]/90 via-transparent to-transparent" />
                        <span className="absolute left-2 top-1.5 rounded bg-[#D4AF37] px-1.5 py-0.5 font-mono text-[8px] font-black uppercase text-[#05070B]">
                          {leadStory.category.replace("_", " ")}
                        </span>
                      </div>
                      <div className="p-2">
                        <div className="line-clamp-2 text-[10px] font-bold leading-snug text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                          {leadStory.headline}
                        </div>
                      </div>
                    </Link>
                  ) : (
                    <div className="h-28 animate-pulse rounded-xl bg-white/5" />
                  )}

                  {nextStory && (
                    <Link
                      to={`/intelligence/${encodeURIComponent(nextStory.seoSlug || nextStory.id)}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B101B] px-2.5 py-2 transition hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[8px] font-bold uppercase text-[#38BDF8]">
                          {nextStory.category.replace("_", " ")} · {formatMiniTime(nextStory.publishedAt || nextStory.timestamp)}
                        </div>
                        <div className="line-clamp-1 text-[10px] font-semibold text-white [[data-theme=pearl]_&]:text-slate-900">
                          {nextStory.headline}
                        </div>
                      </div>
                      <ArrowUpRight className="h-3 w-3 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                    </Link>
                  )}

                  <Link
                    to="/intelligence"
                    className="fi-btn-gold flex items-center justify-center gap-1 rounded-xl bg-[#D4AF37] py-1.5 text-[10px] font-bold text-[#05070B] transition hover:bg-[#E6C25A]"
                  >
                    <span>Open Market Wire</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-[#D4AF37]/30 bg-[#0B101B] p-2.5 space-y-1.5 [[data-theme=pearl]_&]:border-[#9A6F0C]/30 [[data-theme=pearl]_&]:bg-amber-50/70">
                    <div className="flex items-center justify-between font-mono text-[8px] font-bold uppercase text-[#10B981]">
                      <span>MT5 Prop Guardrail</span>
                      <span>&lt;4.5% DD</span>
                    </div>
                    <div className="text-[11px] font-bold text-white [[data-theme=pearl]_&]:text-slate-900">
                      Tradebook Pro ($10/mo)
                    </div>
                    <p className="text-[9px] leading-snug text-slate-300 [[data-theme=pearl]_&]:text-slate-700">
                      Auto-syncs MT5 executions, blocks No-SL overtrading, and alerts T-15m pre-news.
                    </p>
                  </div>

                  {topEvents.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1 font-mono text-[8px] font-bold uppercase text-[#38BDF8]">
                        <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Next Macro Catalysts</span>
                      </div>
                      {topEvents.map((ev) => (
                        <Link
                          key={ev.id}
                          to="/calendar"
                          className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0B101B] px-2.5 py-1.5 text-[9px] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                        >
                          <span className="truncate font-semibold text-white [[data-theme=pearl]_&]:text-slate-900">
                            <span className="mr-1.5 font-mono font-bold text-[#D4AF37]">{ev.currency}</span>
                            {ev.title || ev.event_name}
                          </span>
                          <span className="ml-2 shrink-0 font-mono text-[8px] text-rose-400 uppercase">{ev.impact}</span>
                        </Link>
                      ))}
                    </div>
                  )}

                  <Link
                    to="/journal"
                    className="fi-btn-gold flex items-center justify-center gap-1 rounded-xl bg-[#D4AF37] py-1.5 text-[10px] font-bold text-[#05070B] transition hover:bg-[#E6C25A]"
                  >
                    <span>Launch Tradebook Pro</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>

            {/* Bottom Home Pill */}
            <div className="flex justify-center pb-1.5">
              <div className="h-[3px] w-14 rounded-full bg-white/25 [[data-theme=pearl]_&]:bg-slate-300" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
