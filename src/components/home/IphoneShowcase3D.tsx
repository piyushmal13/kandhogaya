import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Calendar, Newspaper, ShieldCheck, Signal } from "lucide-react";
import { motion } from "motion/react";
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
  initialTab?: "news" | "tradebook" | "calendar";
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
 * Studio-grade 3D Natural Titanium Pro Max showcase with depth extrusion,
 * pointer-reactive specular reflection, and elevated parallax telemetry badges.
 */
export const IphoneShowcase3D: React.FC<IphoneShowcase3DProps> = ({
  initialTab = "tradebook",
  newsItems,
  calendarEvents,
}) => {
  const [activeTab, setActiveTab] = useState<"news" | "tradebook" | "calendar">(initialTab);
  const [liveNews, setLiveNews] = useState<IphoneNewsPreviewItem[]>(newsItems || []);
  const [liveCal, setLiveCal] = useState<IphoneCalendarPreviewItem[]>(calendarEvents || []);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; px: number; py: number; hovering: boolean }>({
    rx: 6,
    ry: -11,
    px: 65,
    py: 24,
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
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 14,
      ry: (nx - 0.5) * 20,
      px: Math.round(nx * 100),
      py: Math.round(ny * 100),
      hovering: true,
    });
  };

  const resetTilt = () =>
    setTilt({ rx: 6, ry: -11, px: 65, py: 24, hovering: false });

  const leadStory = liveNews[0];
  const nextStory = liveNews[1];
  const topEvents = liveCal.slice(0, 3);

  return (
    <div
      data-testid="iphone-showcase-3d"
      aria-label="Interactive 3D Titanium iPhone Pro Max mobile product showcase"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      className="relative mx-auto lg:mx-0 flex w-full max-w-[244px] items-center justify-center py-3 select-none"
      style={{ perspective: "1350px" }}
    >
      {/* Subtle Ambient Stage Glow (Zero Card Outline) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full blur-3xl opacity-55"
        style={{
          background:
            "radial-gradient(circle at 52% 46%, rgba(212,175,55,0.18), rgba(56,189,248,0.10) 52%, transparent 78%)",
        }}
      />

      {/* Ground Contact Shadow Tracking Phone Tilt */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 h-7 w-[210px] rounded-full blur-xl transition-transform duration-300"
        style={{
          background: "rgba(2, 6, 14, 0.45)",
          transform: `translateX(${(-tilt.ry * 0.9).toFixed(1)}px) scale(${tilt.hovering ? 0.96 : 1})`,
        }}
      />

      {/* Floating 3D Assembly */}
      <div
        className="relative w-[216px] sm:w-[228px] transition-transform duration-300 ease-out"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(${tilt.hovering ? 1.02 : 1})`,
        }}
      >
        {/* Back Extruded Titanium Edge Plane (Real 3D Chassis Depth) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[40px]"
          style={{
            transform: "translateZ(-9px) translateX(3px) translateY(2px)",
            background:
              "linear-gradient(140deg, #D9D3C7 0%, #6A665E 32%, #292B30 68%, #9B958B 100%)",
            boxShadow: "0 28px 55px -16px rgba(5, 8, 16, 0.58)",
          }}
        />

        {/* Titanium Side Hardware Keys (Action, Volume Up/Down, Power) */}
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[72px] h-5 w-[3px] rounded-l"
          style={{ background: "linear-gradient(180deg, #DCD6CA, #6D6960)", transform: "translateZ(-3px)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[104px] h-9 w-[3px] rounded-l"
          style={{ background: "linear-gradient(180deg, #DCD6CA, #6D6960)", transform: "translateZ(-3px)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-[148px] h-9 w-[3px] rounded-l"
          style={{ background: "linear-gradient(180deg, #DCD6CA, #6D6960)", transform: "translateZ(-3px)" }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-[3px] top-[116px] h-14 w-[3px] rounded-r"
          style={{ background: "linear-gradient(180deg, #DCD6CA, #6D6960)", transform: "translateZ(-3px)" }}
        />

        {/* Brushed Natural Titanium Outer Frame */}
        <div
          className="relative rounded-[40px] p-[3px]"
          style={{
            background:
              "linear-gradient(138deg, #E2DDD3 0%, #7F7B72 28%, #2E3036 56%, #B4AEA3 84%, #4F4C46 100%)",
            boxShadow:
              "0 24px 48px -12px rgba(2, 6, 16, 0.52), inset 0 0 0 1px rgba(255,255,255,0.28)",
          }}
        >
          {/* Obsidian OLED Glass Bezel */}
          <div
            className="relative overflow-hidden rounded-[37px] p-[5px]"
            style={{ backgroundColor: "#090B10" }}
          >
            {/* Dynamic Specular Reflection Layer Across Front Glass */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 rounded-[37px] transition-opacity duration-300"
              style={{
                background: `radial-gradient(circle at ${tilt.px}% ${tilt.py}%, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 34%, transparent 64%)`,
                mixBlendMode: "screen",
              }}
            />

            {/* Screen Canvas (Fixed Dark Terminal Interior for Unmistakable Hardware Contrast) */}
            <div
              className="ifx-phone-oled relative overflow-hidden rounded-[32px]"
              style={{
                background: "linear-gradient(180deg, #070B14 0%, #05070C 100%)",
                color: "#F8FAFC",
              }}
            >
              {/* Status Bar & Permanent Dark Dynamic Island */}
              <div className="flex items-center justify-between px-4 pt-2.5 pb-2 text-[9px] font-semibold">
                <span className="ifx-oled-title tabular-nums text-[#F8FAFC]">9:41</span>
                <div
                  className="ifx-oled-title flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[8px] font-mono font-bold tracking-wider"
                  style={{
                    backgroundColor: "#020306",
                    color: "#F8FAFC",
                    border: "1px solid rgba(255,255,255,0.12)",
                  }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>IFX · LIVE</span>
                </div>
                <span className="ifx-oled-cyan inline-flex items-center gap-0.5 font-mono text-[8px] text-[#38BDF8]">
                  <Signal className="h-2.5 w-2.5" aria-hidden="true" />
                  5G
                </span>
              </div>

              {/* 3-Tab Pill Switcher with Smooth Layout Indicator */}
              <div
                className="mx-3 grid grid-cols-3 gap-0.5 rounded-xl p-0.5"
                style={{
                  backgroundColor: "#0D1322",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                {(
                  [
                    { id: "news", label: "Wire", Icon: Newspaper },
                    { id: "tradebook", label: "Tradebook", Icon: ShieldCheck },
                    { id: "calendar", label: "Events", Icon: Calendar },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const selected = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`relative flex items-center justify-center gap-1 rounded-[9px] py-1.5 text-[9px] font-bold transition-transform duration-150 active:scale-[0.96] cursor-pointer ${
                        selected ? "ifx-oled-ink" : "ifx-oled-muted"
                      }`}
                      style={{ color: selected ? "#05070B" : "#CBD5E1" }}
                    >
                      {selected && (
                        <motion.span
                          layoutId="iphone-showcase-tab-pill"
                          transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                          className="absolute inset-0 rounded-[9px]"
                          style={{ backgroundColor: "#D4AF37" }}
                        />
                      )}
                      <Icon className="relative z-10 h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Screen Content */}
              <div className="p-3 space-y-2.5 min-h-[258px] flex flex-col justify-between">
                {activeTab === "news" && (
                  <>
                    <div className="space-y-2">
                      {leadStory ? (
                        <Link
                          to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                          className="group block overflow-hidden rounded-2xl"
                          style={{
                            backgroundColor: "#0C1220",
                            border: "1px solid rgba(255,255,255,0.09)",
                          }}
                        >
                          <div className="relative h-[104px] w-full overflow-hidden">
                            <img
                              src={
                                proxyNewsImage(leadStory.imageUrl, leadStory.category, leadStory.headline) ||
                                getCategoryCoverImage(leadStory.category, leadStory.headline)
                              }
                              alt={leadStory.headline}
                              loading="eager"
                              className="h-full w-full object-cover outline outline-1 -outline-offset-1 outline-white/10 transition-transform duration-500 group-hover:scale-105"
                            />
                            <div
                              className="absolute inset-0"
                              style={{
                                background:
                                  "linear-gradient(180deg, rgba(5,7,11,0.1) 0%, rgba(5,7,11,0.88) 100%)",
                              }}
                            />
                            <span
                              className="ifx-oled-ink absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-[8px] font-black uppercase"
                              style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                            >
                              {leadStory.category.replace("_", " ")}
                            </span>
                            <div className="ifx-oled-title absolute inset-x-2 bottom-2 line-clamp-2 text-[10px] font-bold leading-snug text-[#F8FAFC]">
                              {leadStory.headline}
                            </div>
                          </div>
                        </Link>
                      ) : (
                        <Link
                          to="/intelligence"
                          className="flex h-[104px] flex-col justify-between rounded-2xl p-3 text-left transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: "#0C1220",
                            border: "1px solid rgba(255,255,255,0.08)",
                          }}
                        >
                          <span className="font-mono text-[8px] font-bold uppercase text-[#D4AF37]">
                            Market Wire Desk
                          </span>
                          <span className="text-[11px] font-semibold text-[#F8FAFC]">
                            Open Live Macro &amp; Gold Feed →
                          </span>
                        </Link>
                      )}

                      {nextStory && (
                        <Link
                          to={`/intelligence/${encodeURIComponent(nextStory.seoSlug || nextStory.id)}`}
                          className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: "#0C1220",
                            border: "1px solid rgba(255,255,255,0.08)",
                          }}
                        >
                          <div className="min-w-0">
                            <div className="ifx-oled-cyan font-mono text-[8px] font-bold uppercase text-[#38BDF8]">
                              {nextStory.category.replace("_", " ")} ·{" "}
                              {formatMiniTime(nextStory.publishedAt || nextStory.timestamp)}
                            </div>
                            <div className="ifx-oled-title line-clamp-1 text-[10px] font-semibold text-[#F8FAFC]">
                              {nextStory.headline}
                            </div>
                          </div>
                          <ArrowUpRight className="ifx-oled-gold h-3 w-3 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                        </Link>
                      )}
                    </div>

                    <Link
                      to="/intelligence"
                      className="ifx-oled-ink flex items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold transition-transform duration-150 active:scale-[0.96]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Open Market Wire</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </>
                )}

                {activeTab === "tradebook" && (
                  <>
                    <div className="space-y-2">
                      <div
                        className="rounded-2xl p-3 space-y-2"
                        style={{
                          background: "linear-gradient(145deg, #0E1526 0%, #0A0F1B 100%)",
                          border: "1px solid rgba(212,175,55,0.34)",
                        }}
                      >
                        <div className="flex items-center justify-between font-mono text-[8px] font-bold uppercase">
                          <span className="ifx-oled-emerald text-[#10B981]">MT5 SYNC · ACTIVE</span>
                          <span className="ifx-oled-gold text-[#D4AF37]">+2.4R WK</span>
                        </div>
                        <div>
                          <div className="ifx-oled-title text-[11px] font-extrabold text-[#F8FAFC]">
                            Tradebook Pro Pass
                          </div>
                          <div className="ifx-oled-muted mt-0.5 text-[9px] text-[#CBD5E1]">
                            $10 / 30 days · Full Prop Forensics
                          </div>
                        </div>
                        <div className="space-y-1 pt-0.5">
                          <div className="flex justify-between font-mono text-[8px]">
                            <span className="ifx-oled-muted text-[#94A3B8]">Daily Drawdown Buffer</span>
                            <span className="ifx-oled-emerald text-emerald-400">0.8% / 4.5%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div className="h-full w-[18%] rounded-full bg-emerald-400" />
                          </div>
                        </div>
                      </div>

                      <div
                        className="grid grid-cols-2 gap-1.5 text-[9px]"
                        style={{ color: "#E2E8F0" }}
                      >
                        <div
                          className="rounded-xl p-2"
                          style={{ backgroundColor: "#0C1220", border: "1px solid rgba(255,255,255,0.08)" }}
                        >
                          <div className="ifx-oled-cyan font-mono text-[8px] text-[#38BDF8]">SL GUARD</div>
                          <div className="ifx-oled-title mt-0.5 font-semibold">No-Tilt Lock</div>
                        </div>
                        <div
                          className="rounded-xl p-2"
                          style={{ backgroundColor: "#0C1220", border: "1px solid rgba(255,255,255,0.08)" }}
                        >
                          <div className="ifx-oled-gold font-mono text-[8px] text-[#D4AF37]">MAE / MFE</div>
                          <div className="ifx-oled-title mt-0.5 font-semibold">AI Debriefs</div>
                        </div>
                      </div>
                    </div>

                    <Link
                      to="/journal"
                      className="ifx-oled-ink flex items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold transition-transform duration-150 active:scale-[0.96]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Launch Tradebook Pro</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </>
                )}

                {activeTab === "calendar" && (
                  <>
                    <div className="space-y-1.5">
                      <div className="ifx-oled-cyan font-mono text-[8px] font-bold uppercase tracking-wider text-[#38BDF8]">
                        High-Impact Desk Radar
                      </div>
                      {topEvents.length > 0 ? (
                        topEvents.map((ev) => (
                          <Link
                            key={ev.id}
                            to="/calendar"
                            className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-opacity hover:opacity-90"
                            style={{
                              backgroundColor: "#0C1220",
                              border: "1px solid rgba(255,255,255,0.08)",
                            }}
                          >
                            <div className="min-w-0">
                              <span className="ifx-oled-gold mr-1.5 font-mono text-[9px] font-bold text-[#D4AF37]">
                                {ev.currency}
                              </span>
                              <span className="ifx-oled-title text-[9px] font-semibold text-[#F8FAFC] line-clamp-1">
                                {ev.title || ev.event_name}
                              </span>
                            </div>
                            <span className="ifx-oled-rose shrink-0 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase text-rose-300">
                              {ev.impact}
                            </span>
                          </Link>
                        ))
                      ) : (
                        <div className="ifx-oled-muted rounded-xl p-3 text-[10px] text-[#94A3B8]" style={{ backgroundColor: "#0C1220" }}>
                          CPI, FOMC, NFP &amp; BoJ catalysts synced live.
                        </div>
                      )}
                    </div>

                    <Link
                      to="/calendar"
                      className="ifx-oled-ink flex items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold transition-transform duration-150 active:scale-[0.96]"
                      style={{ backgroundColor: "#D4AF37", color: "#05070B" }}
                    >
                      <span>Open Full Calendar</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </>
                )}
              </div>

              {/* Bottom Home Indicator */}
              <div className="flex justify-center pb-2">
                <div className="h-[3px] w-16 rounded-full bg-white/30" />
              </div>
            </div>
          </div>
        </div>

        {/* Parallax Depth Telemetry Chips (Outside Screen Canvas so Buttons Stay Unobscured) */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-mono font-bold shadow-lg"
          style={{
            position: "absolute",
            top: "-14px",
            left: "-52px",
            transform: "translateZ(26px)",
            backgroundColor: "rgba(11, 16, 27, 0.94)",
            color: "#F8FAFC",
            border: "1px solid rgba(56, 189, 248, 0.38)",
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>MT5 Read-Only Sync</span>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-mono font-bold shadow-lg"
          style={{
            position: "absolute",
            bottom: "-14px",
            right: "-44px",
            transform: "translateZ(30px)",
            backgroundColor: "rgba(11, 16, 27, 0.94)",
            color: "#E6C25A",
            border: "1px solid rgba(212, 175, 55, 0.45)",
          }}
        >
          <span>Prop DD &lt;4.5% Guard</span>
        </div>
      </div>
    </div>
  );
};
