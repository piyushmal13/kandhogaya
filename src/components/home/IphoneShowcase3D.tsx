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
  if (!iso) return "Live";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "Live";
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

function getImpactMeta(impact?: string): { bg: string; className: string; label: string } {
  const upper = (impact || "MEDIUM").toUpperCase();
  if (upper === "HIGH" || upper === "EXTREME") {
    return {
      bg: "rgba(244, 63, 94, 0.16)",
      className: "ifx-oled-rose",
      label: upper === "EXTREME" ? "Extreme" : "High",
    };
  }
  if (upper === "LOW") {
    return {
      bg: "rgba(148, 163, 184, 0.16)",
      className: "ifx-oled-muted",
      label: "Low",
    };
  }
  return {
    bg: "rgba(212, 175, 55, 0.16)",
    className: "ifx-oled-gold",
    label: "Medium",
  };
}

const TABS: ReadonlyArray<{
  id: ShowcaseTab;
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: "tradebook", label: "Tradebook", Icon: ShieldCheck },
  { id: "news", label: "Wire", Icon: Newspaper },
  { id: "calendar", label: "Events", Icon: Calendar },
];

/**
 * Titanium iPhone product preview:
 * - Mobile (< md): Upright portrait cutaway (~215px tall) fading cleanly at the bottom cut edge.
 * - Tablet / Desktop (>= md): Full vertical Titanium device with live Tradebook, Wire, and Events views.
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
  const leadEvent = topEvents[0];

  const mobileDestination =
    activeTab === "tradebook"
      ? { to: "/journal", ariaLabel: "Open Tradebook Pro", cta: "Open Tradebook Pro" }
      : activeTab === "news"
        ? { to: "/intelligence", ariaLabel: "Open Market Wire", cta: "Open Market Wire" }
        : { to: "/calendar", ariaLabel: "Open Economic Calendar", cta: "Open Calendar" };

  return (
    <div
      data-testid="iphone-showcase-3d"
      aria-label="Interactive iPhone Titanium mobile product showcase"
      className="relative mx-auto lg:mx-0 flex w-full max-w-[320px] flex-col items-center justify-center py-2 select-none"
    >
      {/* ===================================================================
          MOBILE (< md): UPRIGHT PORTRAIT TITANIUM CUTAWAY (~215px tall)
         =================================================================== */}
      <div
        className="md:hidden relative mx-auto w-full max-w-[248px]"
        style={{
          WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 86%, transparent 100%)",
          maskImage: "linear-gradient(to bottom, #000 0%, #000 86%, transparent 100%)",
        }}
      >
        {/* Vertical Left Mute & Volume Keys */}
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-12 h-4 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[72px] h-7 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[108px] h-7 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />

        {/* Vertical Right Power Key */}
        <div
          aria-hidden="true"
          className="absolute -right-[3px] top-[84px] h-11 w-[3px] rounded-r-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />

        {/* Upright Portrait Titanium Top Frame (open at bottom cut edge) */}
        <div
          className="relative rounded-t-[34px] p-[3px] pb-0"
          style={{
            background:
              "linear-gradient(142deg, #E6E1D8 0%, #8C877F 24%, #363941 52%, #ACA69C 78%, #524F49 100%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.34)",
          }}
        >
          {/* Black OLED Glass Top Bezel */}
          <div
            className="relative overflow-hidden rounded-t-[31px] p-[5px] pb-0"
            style={{
              backgroundColor: "#07090D",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
            }}
          >
            {/* Upper Portrait OLED Screen (212px tall, ~220px outer cutaway) */}
            <div
              className="ifx-phone-oled relative h-[212px] overflow-hidden rounded-t-[26px] px-3 pt-2 pb-4"
              style={{
                backgroundColor: "#070B13",
                color: "#F8FAFC",
              }}
            >
              {/* Portrait Status Bar + Centered Dynamic Island */}
              <div className="mb-2 flex h-4 items-center justify-between gap-2 px-1">
                <span className="ifx-oled-title text-[11px] font-medium leading-none tabular-nums">
                  9:41
                </span>

                <div
                  aria-hidden="true"
                  className="flex h-4 w-[68px] items-center justify-between rounded-full px-2"
                  style={{
                    backgroundColor: "#020306",
                    border: "1px solid rgba(255,255,255,0.10)",
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: "#34D399" }}
                  />
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: "#0E1420",
                      border: "1px solid rgba(255,255,255,0.12)",
                    }}
                  />
                </div>

                <div className="ifx-oled-title flex items-center gap-1">
                  <Signal className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                  <Wifi className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                </div>
              </div>

              {/* Segmented Tabs (Tradebook | Wire | Events) */}
              <div
                role="tablist"
                aria-label="Pocket workspace switcher"
                className="mb-2 grid grid-cols-3 gap-1 rounded-lg p-1"
                style={{
                  backgroundColor: "#0D1424",
                  border: "1px solid rgba(255,255,255,0.09)",
                }}
              >
                {TABS.map(({ id, label }) => {
                  const selected = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(id)}
                      className={`relative flex h-7 items-center justify-center rounded-md px-1 text-[11px] font-medium transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
                        selected ? "ifx-oled-ink" : "ifx-oled-muted"
                      }`}
                      style={{ color: selected ? "#05070B" : "#CBD5E1" }}
                    >
                      {selected && (
                        <motion.span
                          layoutId="iphone-showcase-tab-pill-mobile"
                          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 rounded-md"
                          style={{ backgroundColor: "#D4AF37" }}
                        />
                      )}
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 1-Glance Active Mode Readout */}
              <div
                className="mb-2 flex h-[58px] flex-col justify-between rounded-lg p-2"
                style={{
                  backgroundColor: "#0C1322",
                  border: "1px solid rgba(255,255,255,0.09)",
                }}
              >
                {activeTab === "tradebook" && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="ifx-oled-title truncate text-[12px] font-medium leading-tight">
                        Tradebook Pro
                      </span>
                      <span className="ifx-oled-gold shrink-0 font-mono text-[11px] font-medium leading-tight tabular-nums">
                        $10/30d
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                      <span className="ifx-oled-muted truncate">MT5 read-only</span>
                      <span className="ifx-oled-emerald shrink-0 font-mono font-medium tabular-nums">
                        Prop DD &lt;4.5%
                      </span>
                    </div>
                  </>
                )}

                {activeTab === "news" && (
                  <>
                    <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                      <span className="ifx-oled-cyan truncate capitalize">
                        {leadStory ? leadStory.category.replace("_", " ") : "Market wire"}
                      </span>
                      <span className="ifx-oled-muted shrink-0 font-mono tabular-nums">
                        {leadStory
                          ? formatMiniTime(leadStory.publishedAt || leadStory.timestamp)
                          : "Live"}
                      </span>
                    </div>
                    <div className="ifx-oled-title line-clamp-1 text-[11.5px] font-medium leading-snug">
                      {leadStory
                        ? leadStory.headline
                        : "Gold, G10 FX, and central bank desk briefings"}
                    </div>
                  </>
                )}

                {activeTab === "calendar" && (
                  <>
                    <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                      <span className="ifx-oled-gold font-mono font-medium">
                        {leadEvent ? leadEvent.currency : "USD"}
                      </span>
                      <span className="ifx-oled-muted shrink-0 font-mono tabular-nums">
                        {leadEvent ? formatEventSchedule(leadEvent) : "Upcoming"}
                      </span>
                    </div>
                    <div className="ifx-oled-title line-clamp-1 text-[11.5px] font-medium leading-snug">
                      {leadEvent
                        ? leadEvent.title || leadEvent.event_name || "Scheduled macro release"
                        : "CPI, FOMC, and NFP release countdowns"}
                    </div>
                  </>
                )}
              </div>

              {/* Action Button */}
              <Link
                to={mobileDestination.to}
                aria-label={mobileDestination.ariaLabel}
                className="ifx-oled-ink flex h-9 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-[12px] font-medium transition-colors duration-150 active:scale-[0.98]"
                style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
              >
                <span>{mobileDestination.cta}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              </Link>

              {/* Subtle Cutaway Continuation Peek Inside Bottom Mask */}
              <div
                aria-hidden="true"
                className="mt-2 h-8 rounded-t-lg"
                style={{
                  backgroundColor: "#0C1322",
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                  borderLeft: "1px solid rgba(255,255,255,0.06)",
                  borderRight: "1px solid rgba(255,255,255,0.06)",
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================
          TABLET / DESKTOP (>= md): FULL INTERACTIVE TITANIUM STUDIO iPHONE
         =================================================================== */}
      <div className="relative hidden md:block w-[276px] lg:w-[300px]">
        {/* Grounded Neutral Contact Shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 -bottom-2 h-6 rounded-full blur-xl bg-slate-950/60 [[data-theme=pearl]_&]:bg-slate-900/18"
        />

        {/* Machined Titanium Side Hardware Keys */}
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[96px] h-6 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[140px] h-11 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[196px] h-11 w-[3px] rounded-l-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-[3px] top-[160px] h-16 w-[3px] rounded-r-sm"
          style={{ background: "linear-gradient(180deg, #E4DFD5, #6D6A62)" }}
        />

        {/* Outer Brushed Natural Titanium Frame */}
        <div
          className="relative rounded-[44px] lg:rounded-[48px] p-1 shadow-[0_24px_48px_-14px_rgba(2,6,14,0.68)] [[data-theme=pearl]_&]:shadow-[0_20px_40px_-14px_rgba(15,23,42,0.20),0_4px_12px_-2px_rgba(15,23,42,0.08)]"
          style={{
            background:
              "linear-gradient(142deg, #E6E1D8 0%, #8C877F 22%, #363941 50%, #ACA69C 78%, #524F49 100%)",
            boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.32)",
          }}
        >
          {/* Black OLED Glass Bezel */}
          <div
            className="relative overflow-hidden rounded-[40px] lg:rounded-[44px] p-2"
            style={{
              backgroundColor: "#07090D",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
            }}
          >
            {/* High-Contrast Retina OLED Screen */}
            <div
              className="ifx-phone-oled relative overflow-hidden rounded-[32px] lg:rounded-[36px]"
              style={{
                backgroundColor: "#070B13",
                color: "#F8FAFC",
              }}
            >
              {/* Status Bar & Dynamic Island Pill */}
              <div className="flex items-center justify-between px-4 lg:px-5 pt-3 pb-3">
                <span className="ifx-oled-title text-[12px] font-medium tracking-tight tabular-nums">
                  9:41
                </span>

                <div
                  aria-hidden="true"
                  className="flex h-[22px] lg:h-6 w-[84px] lg:w-[92px] items-center justify-between rounded-full px-3"
                  style={{
                    backgroundColor: "#020306",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: "rgba(52, 211, 153, 0.9)" }}
                  />
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: "#0E1420",
                      border: "1px solid rgba(255,255,255,0.12)",
                    }}
                  />
                </div>

                <div className="ifx-oled-title flex items-center gap-1.5">
                  <Signal className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <Wifi className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </div>
              </div>

              {/* Interactive Segmented Switcher (Tradebook | Wire | Events) */}
              <div
                role="tablist"
                aria-label="Pocket workspace sections"
                className="mx-3 lg:mx-4 grid grid-cols-3 gap-1 rounded-xl p-1"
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
                      className={`relative flex min-h-[34px] items-center justify-center gap-1 lg:gap-1.5 rounded-lg px-1.5 text-[11px] lg:text-[12px] font-medium transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
                        selected ? "ifx-oled-ink" : "ifx-oled-muted"
                      }`}
                      style={{ color: selected ? "#05070B" : "#CBD5E1" }}
                    >
                      {selected && (
                        <motion.span
                          layoutId="iphone-showcase-tab-pill-desktop"
                          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 rounded-lg"
                          style={{ backgroundColor: "#D4AF37" }}
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Screen Body */}
              <div className="flex min-h-[364px] lg:min-h-[378px] flex-col justify-between gap-3 px-3 lg:px-4 pt-3 pb-4">
                {activeTab === "tradebook" && (
                  <>
                    <div className="space-y-3">
                      <div
                        className="rounded-xl p-4 space-y-3"
                        style={{
                          backgroundColor: "#0E1627",
                          border: "1px solid rgba(212,175,55,0.28)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="ifx-oled-emerald inline-flex items-center gap-1.5 font-mono text-[11px] font-medium">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: "#34D399" }}
                            />
                            MT5 read-only sync
                          </span>
                          <span className="ifx-oled-gold shrink-0 font-mono text-[11px] font-medium tabular-nums">
                            $10/30d
                          </span>
                        </div>

                        <div>
                          <div className="ifx-oled-title text-[15px] font-semibold tracking-tight">
                            Tradebook Pro Pass
                          </div>
                          <p className="ifx-oled-muted mt-1 text-[12px] leading-relaxed">
                            Investor-password sync, MAE/MFE stops, and trade debriefs
                          </p>
                        </div>

                        <div
                          className="space-y-2 rounded-lg p-3"
                          style={{
                            backgroundColor: "rgba(5, 7, 12, 0.55)",
                            border: "1px solid rgba(255,255,255,0.08)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="ifx-oled-muted font-medium">Prop Guard</span>
                            <span className="ifx-oled-emerald font-mono font-medium tabular-nums">
                              &lt; 4.5% limit active
                            </span>
                          </div>
                          <div
                            className="h-2 w-full overflow-hidden rounded-full"
                            style={{ backgroundColor: "rgba(255,255,255,0.10)" }}
                          >
                            <div
                              className="h-full w-[32%] rounded-full"
                              style={{ backgroundColor: "#10B981" }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div
                          className="rounded-xl p-3"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="ifx-oled-cyan flex items-center gap-1.5 font-mono text-[11px] font-medium">
                            <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                            <span>Zero custody</span>
                          </div>
                          <div className="ifx-oled-title mt-1 text-[13px] font-medium">
                            Read-only API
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
                          <div className="ifx-oled-gold flex items-center gap-1.5 font-mono text-[11px] font-medium">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                            <span>Risk lock</span>
                          </div>
                          <div className="ifx-oled-title mt-1 text-[13px] font-medium">
                            No-tilt guard
                          </div>
                          <div className="ifx-oled-muted mt-0.5 text-[11px]">
                            SL and session rules
                          </div>
                        </div>
                      </div>
                    </div>

                    <Link
                      to="/journal"
                      className="ifx-oled-ink flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors duration-150 active:scale-[0.98]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Open Tradebook Pro</span>
                      <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </>
                )}

                {activeTab === "news" && (
                  <>
                    <div className="space-y-3">
                      {leadStory ? (
                        <Link
                          to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                          className="group block overflow-hidden rounded-xl"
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
                              className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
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
                                className="ifx-oled-ink rounded-md px-2 py-0.5 font-mono text-[11px] font-medium capitalize"
                                style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                              >
                                {leadStory.category.replace("_", " ")}
                              </span>
                              <span
                                className="ifx-oled-title rounded-md px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums"
                                style={{ backgroundColor: "rgba(5,7,11,0.75)" }}
                              >
                                {formatMiniTime(leadStory.publishedAt || leadStory.timestamp)}
                              </span>
                            </div>
                            <div className="ifx-oled-title absolute inset-x-3 bottom-3 line-clamp-2 text-[13px] font-medium leading-snug">
                              {leadStory.headline}
                            </div>
                          </div>
                        </Link>
                      ) : (
                        <Link
                          to="/intelligence"
                          className="flex h-[132px] flex-col justify-between rounded-xl p-4 text-left transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.10)",
                          }}
                        >
                          <span className="ifx-oled-gold font-mono text-[11px] font-medium">
                            Market Wire desk
                          </span>
                          <span className="ifx-oled-title text-[14px] font-medium leading-snug">
                            Open live gold, FX, and central bank briefings
                          </span>
                        </Link>
                      )}

                      {secondaryStories.map((story) => (
                        <Link
                          key={story.id}
                          to={`/intelligence/${encodeURIComponent(story.seoSlug || story.id)}`}
                          className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="ifx-oled-cyan font-mono text-[11px] font-medium capitalize tabular-nums">
                              {story.category.replace("_", " ")} ·{" "}
                              {formatMiniTime(story.publishedAt || story.timestamp)}
                            </div>
                            <div className="ifx-oled-title mt-0.5 line-clamp-1 text-[12px] font-medium">
                              {story.headline}
                            </div>
                          </div>
                          <ArrowUpRight
                            className="ifx-oled-gold h-4 w-4 shrink-0"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    </div>

                    <Link
                      to="/intelligence"
                      className="ifx-oled-ink flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors duration-150 active:scale-[0.98]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Open Market Wire</span>
                      <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </>
                )}

                {activeTab === "calendar" && (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="ifx-oled-cyan font-mono text-[11px] font-medium">
                          Macro release radar
                        </span>
                        <span className="ifx-oled-muted font-mono text-[11px] tabular-nums">
                          UTC desk
                        </span>
                      </div>

                      {topEvents.length > 0 ? (
                        topEvents.map((ev) => {
                          const badge = getImpactMeta(ev.impact);
                          const title = ev.title || ev.event_name || "Macro release";
                          const sched = formatEventSchedule(ev);
                          return (
                            <Link
                              key={ev.id}
                              to={`/calendar/${encodeURIComponent((ev.currency || "usd").toLowerCase())}`}
                              className="block rounded-xl px-3 py-2 transition-opacity hover:opacity-90"
                              style={{
                                backgroundColor: "#0C1322",
                                border: "1px solid rgba(255,255,255,0.09)",
                              }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="ifx-oled-gold font-mono text-[11px] font-medium">
                                    {ev.currency}
                                  </span>
                                  <span className="ifx-oled-muted font-mono text-[11px] tabular-nums">
                                    {sched}
                                  </span>
                                </div>
                                <span
                                  className={`${badge.className} shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium`}
                                  style={{ backgroundColor: badge.bg }}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <div className="ifx-oled-title mt-1 line-clamp-1 text-[13px] font-medium">
                                {title}
                              </div>
                              {(ev.forecast || ev.previous) && (
                                <div className="ifx-oled-muted mt-1 flex items-center gap-3 font-mono text-[11px] tabular-nums">
                                  {ev.forecast && <span>Fcst: {ev.forecast}</span>}
                                  {ev.previous && <span>Prev: {ev.previous}</span>}
                                </div>
                              )}
                            </Link>
                          );
                        })
                      ) : (
                        <div
                          className="rounded-xl p-4 space-y-2"
                          style={{
                            backgroundColor: "#0C1322",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="ifx-oled-title text-[13px] font-medium">
                            Live central bank and CPI radar
                          </div>
                          <p className="ifx-oled-muted text-[12px] leading-relaxed">
                            CPI, FOMC, NFP, and BoJ catalysts load directly from the live economic feed.
                          </p>
                        </div>
                      )}
                    </div>

                    <Link
                      to="/calendar"
                      className="ifx-oled-ink flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors duration-150 active:scale-[0.98]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Open Economic Calendar</span>
                      <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </>
                )}
              </div>

              {/* Bottom Home Indicator */}
              <div className="flex justify-center pb-3">
                <div
                  className="h-1 w-28 rounded-full"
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
