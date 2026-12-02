import React, { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CalendarPlus,
  Clock,
  HelpCircle,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";

function buildWebinarGoogleCalendarUrl(webinar: NormalizedWebinar): string {
  const start = new Date(webinar.dateTime);
  if (Number.isNaN(start.getTime())) {
    return "https://calendar.google.com/calendar/render?action=TEMPLATE";
  }
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `[IFXTrades Webinar] ${webinar.title}`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: `${webinar.description}\n\nRegister / Join: https://www.ifxtrades.com/webinars/${encodeURIComponent(webinar.slug || webinar.id)}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
import { useWebinars } from "@/hooks/useWebinars";
import { WebinarCardSkeleton } from "@/components/ui/Skeleton";
import { PageMeta } from "@/components/site/PageMeta";
import { PageHero } from "@/components/institutional/PageHero";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { Webinar } from "@/types";

const DEFAULT_FALLBACK_IMAGE = "/generated/blogs/institutional-desk-briefing.webp";
const DEFAULT_WEBINAR_COVER = "/generated/blogs/institutional-desk-briefing.webp";

export interface NormalizedWebinar {
  id: string;
  slug?: string;
  title: string;
  description: string;
  aboutContent?: string;
  dateTime: string;
  status: "upcoming" | "live" | "past";
  speakerName: string;
  speakerRole: string;
  speakerPortraitUrl: string;
  coverImageUrl: string;
  sponsorBrokerName?: string;
  sponsorLogos: string[];
  registrationCount: number;
  maxAttendees: number;
  streamingUrl?: string;
  recordingUrl?: string;
  cadenceBadge: string;
  rawRecord: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, keys: readonly string[], fallback = ""): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) return val.trim();
  }
  return fallback;
}

function readNumber(obj: Record<string, unknown>, keys: readonly string[], fallback: number): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "") {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function resolveSafeAsset(url: string, fallback: string): string {
  if (!url) return fallback;
  if (url.startsWith("/") || url.startsWith("https://") || url.startsWith("http://")) {
    return url;
  }
  return fallback;
}

function computeStatus(rawStatus: string, isoDate: string): "upcoming" | "live" | "past" {
  const lowered = rawStatus.toLowerCase();
  if (lowered === "live") return "live";
  if (lowered === "past" || lowered === "archived") return "past";
  const ts = new Date(isoDate).getTime();
  if (!Number.isNaN(ts)) {
    const diff = ts - Date.now();
    if (diff < -2 * 60 * 60 * 1000) return "past";
    if (diff <= 0) return "live";
  }
  return "upcoming";
}

function computeCadenceBadge(status: "upcoming" | "live" | "past", isoDate: string, title: string): string {
  if (status === "live") return "Live Session";
  if (status === "past") return "Archived Replay";
  const d = new Date(isoDate);
  const isSunday = !Number.isNaN(d.getTime()) && d.getUTCDay() === 0;
  if (isSunday || title.toLowerCase().includes("sunday")) {
    return "Sunday Live Desk";
  }
  return "Upcoming Briefing";
}

function inferSponsorLogos(raw: Record<string, unknown>, sponsorName: string): string[] {
  const logosField = raw.sponsor_logos;
  if (Array.isArray(logosField)) {
    const valid = logosField.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    if (valid.length > 0) return valid;
  }
  const lower = sponsorName.toLowerCase();
  const logos: string[] = [];
  if (lower.includes("vantage")) logos.push("/vantage.svg");
  if (lower.includes("vt")) logos.push("/vtmarkets.svg");
  if (lower.includes("markets4you")) logos.push("/markets4you.svg");
  if (logos.length === 0 && sponsorName) {
    logos.push("/vantage.svg");
  }
  return logos;
}

function normalizeWebinarRecord(raw: unknown, index: number): NormalizedWebinar | null {
  if (!isRecord(raw)) return null;
  const title = readString(raw, ["title"]);
  if (!title) return null;

  const id = readString(raw, ["id", "slug"], `webinar-${index}`);
  const slug = readString(raw, ["slug"]) || undefined;
  const dateTime = readString(raw, ["scheduled_at", "date_time", "date"], new Date().toISOString());
  const rawStatus = readString(raw, ["status"], "upcoming");
  const status = computeStatus(rawStatus, dateTime);

  const description = readString(
    raw,
    ["summary", "description"],
    "Live macro structure breakdown, central bank liquidity review, and systematic risk workshop."
  );
  const aboutContent = readString(raw, ["about_content", "summary", "description"]) || undefined;
  const speakerName = readString(raw, ["speaker_name", "instructor"], "IFXTrades Market Desk");
  const speakerRole = readString(raw, ["speaker_role"], "Quantitative Strategy Desk");
  const speakerPortraitUrl = resolveSafeAsset(
    readString(raw, ["speaker_portrait_url", "speaker_profile_url"]),
    DEFAULT_FALLBACK_IMAGE
  );
  const coverImageUrl = resolveSafeAsset(
    readString(raw, ["cover_image_url", "webinar_image_url", "image_url"]),
    DEFAULT_WEBINAR_COVER
  );
  const meta = isRecord(raw.metadata) ? raw.metadata : null;
  const sponsorBrokerName =
    readString(raw, ["sponsor_broker_name", "co_brand_name"]) ||
    (meta ? readString(meta, ["partner_name", "co_brand_name"]) : "") ||
    undefined;

  const streamingUrl = readString(raw, ["streaming_url", "stream_or_join_url"]) || undefined;
  const recordingUrl = readString(raw, ["recording_url"]) || undefined;

  return {
    id,
    slug,
    title,
    description,
    aboutContent,
    dateTime,
    status,
    speakerName,
    speakerRole,
    speakerPortraitUrl,
    coverImageUrl,
    sponsorBrokerName,
    sponsorLogos: inferSponsorLogos(raw, sponsorBrokerName || ""),
    registrationCount: readNumber(raw, ["registration_count"], 0),
    maxAttendees: readNumber(raw, ["max_attendees"], 500),
    streamingUrl,
    recordingUrl,
    cadenceBadge: computeCadenceBadge(status, dateTime, title),
    rawRecord: raw,
  };
}

export const Webinars: React.FC = () => {
  const { data: legacyWebinars, isLoading: legacyLoading } = useWebinars();
  const [apiWebinars, setApiWebinars] = useState<NormalizedWebinar[]>([]);
  const [apiLoading, setApiLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");

  useEffect(() => {
    let active = true;
    const fetchApiWebinars = async () => {
      setApiLoading(true);
      try {
        const res = await fetch("/api/webinars", { headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error(`Webinars API returned ${res.status}`);
        const json: unknown = await res.json();
        const rows = Array.isArray(json)
          ? json
          : isRecord(json) && Array.isArray(json.data)
          ? json.data
          : [];
        const normalized = rows
          .map((item, idx) => normalizeWebinarRecord(item, idx))
          .filter((item): item is NormalizedWebinar => item !== null);
        if (active) setApiWebinars(normalized);
      } catch {
        if (active) setApiWebinars([]);
      } finally {
        if (active) setApiLoading(false);
      }
    };
    void fetchApiWebinars();
    return () => {
      active = false;
    };
  }, []);

  const mergedWebinars = useMemo(() => {
    const legacyNormalized = Array.isArray(legacyWebinars)
      ? legacyWebinars
          .map((item: Webinar, idx) =>
            normalizeWebinarRecord(item as unknown as Record<string, unknown>, idx)
          )
          .filter((item): item is NormalizedWebinar => item !== null)
      : [];

    const byKey = new Map<string, NormalizedWebinar>();
    for (const item of [...apiWebinars, ...legacyNormalized]) {
      const dedupeKey = item.id || item.slug || item.title.toLowerCase();
      if (!byKey.has(dedupeKey)) {
        byKey.set(dedupeKey, item);
      }
    }

    return Array.from(byKey.values()).sort((a, b) => {
      if (a.status === "live" && b.status !== "live") return -1;
      if (b.status === "live" && a.status !== "live") return 1;
      return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
    });
  }, [apiWebinars, legacyWebinars]);

  const filteredWebinars = useMemo(
    () =>
      mergedWebinars.filter((w) =>
        activeTab === "upcoming" ? w.status !== "past" : w.status === "past"
      ),
    [mergedWebinars, activeTab]
  );

  const isLoading = legacyLoading && apiLoading && mergedWebinars.length === 0;

  return (
    <div className="relative min-h-screen overflow-hidden bg-transparent pt-4 pb-20 text-[#F8FAFC] sm:pt-6">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute top-0 left-1/2 h-[420px] w-full max-w-5xl -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.08),transparent_65%)]" />
      </div>

      <PageMeta
        title="Live Webinars & Macro Strategy Briefings | IFXTrades"
        description="Reserve your seat for Sunday Live Institutional Macro Briefings, risk engineering workshops, and broker-sponsored educational sessions from the IFXTrades Market Desk."
        path="/webinars"
        keywords={[
          "live forex webinars",
          "sunday institutional macro breakdown",
          "MQL5 risk workshop",
          "trading education webinars",
        ]}
      />

      <div className="min-h-screen bg-transparent pb-16">
        <PageHero
          eyebrow="Live Sessions & Partner Briefings"
          title="Webinars &"
          accentTitle="Strategy Briefings"
          description="Weekend macro breakdowns, live risk reviews, and archived session replays co-hosted with vetted tier-1 institutional venues."
          actions={
            <Link
              to="/academy#curriculum-tracks"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/[0.12] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[#F8FAFC] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
            >
              <BookOpen className="h-3.5 w-3.5" /> Free Track 01 Manual
            </Link>
          }
        />

        <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">

        {/* Webinars Grid Section - Immediately Above the Fold on Mobile */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
            <div className="flex gap-6 sm:gap-8">
              {(["upcoming", "past"] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`relative pb-3 text-xs font-bold uppercase tracking-wider transition ${
                      isActive ? "text-[#D4AF37]" : "text-slate-400 hover:text-[#F8FAFC]"
                    }`}
                  >
                    {tab === "upcoming" ? "Upcoming & Live Sessions" : "Archived Replays"}
                    {isActive && (
                      <motion.div
                        layoutId="activeTabWebinars"
                        className="absolute right-0 bottom-[-13px] left-0 h-[2px] bg-[#D4AF37]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-xs text-slate-400">
              {filteredWebinars.length} session{filteredWebinars.length === 1 ? "" : "s"}
            </span>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {["sk1", "sk2", "sk3"].map((key) => (
                <WebinarCardSkeleton key={key} />
              ))}
            </div>
          ) : filteredWebinars.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredWebinars.map((webinar) => (
                <article
                  key={webinar.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0E1628] transition hover:border-[#D4AF37]/45"
                >
                  <Link
                    to={`/webinars/${encodeURIComponent(webinar.id)}`}
                    state={{ webinar: webinar.rawRecord }}
                    className="flex h-full flex-col"
                  >
                    {/* Cover Photography */}
                    <div className="relative aspect-video w-full overflow-hidden bg-[#06080D]">
                      <img
                        src={webinar.coverImageUrl}
                        alt={webinar.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = DEFAULT_FALLBACK_IMAGE;
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D121D] via-[#0D121D]/30 to-transparent" />

                      {/* Cadence / Status Badge */}
                      <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                            webinar.status === "live"
                              ? "bg-rose-500 text-white"
                              : webinar.status === "past"
                              ? "border border-white/15 bg-[#06080D]/80 text-slate-300"
                              : "bg-[#D4AF37] text-[#06080D]"
                          }`}
                        >
                          {webinar.cadenceBadge}
                        </span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" />
                            {new Date(webinar.dateTime).toLocaleDateString("en-US", {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                            {new Date(webinar.dateTime).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {webinar.registrationCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5 text-[#10B981]" />
                              {webinar.registrationCount}
                            </span>
                          )}
                        </div>

                        <h2 className="text-lg font-bold leading-snug text-[#F8FAFC] transition group-hover:text-[#D4AF37]">
                          {webinar.title}
                        </h2>

                        <p className="line-clamp-3 text-sm leading-relaxed text-[#CBD5E1]">
                          {webinar.description}
                        </p>
                      </div>

                      <div className="mt-5 space-y-4 border-t border-white/10 pt-4">
                        {/* Speaker Portrait & Name */}
                        <div className="flex items-center gap-3">
                          <img
                            src={webinar.speakerPortraitUrl}
                            alt={webinar.speakerName}
                            className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                            onError={(e) => {
                              const target = e.currentTarget;
                              target.onerror = null;
                              target.src = DEFAULT_FALLBACK_IMAGE;
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[#F8FAFC]">
                              {webinar.speakerName}
                            </div>
                            <div className="truncate text-[11px] text-slate-400">
                              {webinar.speakerRole}
                            </div>
                          </div>
                        </div>

                        {/* Sponsor Logos Strip */}
                        {(webinar.sponsorBrokerName || webinar.sponsorLogos.length > 0) && (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-[#06080D]/60 px-3 py-2">
                            <span className="truncate text-[10px] font-medium text-slate-400">
                              {webinar.sponsorBrokerName
                                ? `Sponsored by ${webinar.sponsorBrokerName}`
                                : "Session Partner"}
                            </span>
                            {webinar.sponsorLogos.length > 0 && (
                              <div className="flex shrink-0 items-center gap-2">
                                {webinar.sponsorLogos.slice(0, 3).map((logo, idx) => (
                                  <img
                                    key={`${logo}-${idx}`}
                                    src={logo}
                                    alt={`${webinar.sponsorBrokerName || "Partner"} logo`}
                                    className="h-4 w-auto object-contain opacity-80"
                                    onError={(e) => {
                                      e.currentTarget.style.display = "none";
                                    }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {webinar.status !== "past" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              window.open(buildWebinarGoogleCalendarUrl(webinar), "_blank", "noopener,noreferrer");
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                            Add to Google Calendar
                          </button>
                        )}

                        <div className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/[0.08] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F8FAFC] transition group-hover:bg-[#D4AF37] group-hover:text-[#06080D]">
                          {webinar.status === "past"
                            ? "Watch Session Replay"
                            : webinar.status === "live"
                            ? "Join Live Desk"
                            : "Reserve Free Seat"}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </div>
                      </div>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#0E1628] px-6 py-12 text-center space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                <Calendar className="h-3.5 w-3.5" /> Sunday Live Briefing Schedule
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                {activeTab === "upcoming"
                  ? "Weekly Sunday Macro Desk Briefings Open Shortly"
                  : "Session Replays & Strategy Archives Available in Academy"}
              </h2>
              <p className="mx-auto max-w-xl text-sm text-[#CBD5E1]">
                {activeTab === "upcoming"
                  ? "Every Sunday our macro and systems leads break down FOMC policy expectations, XAU/USD liquidity zones, and prop-firm drawdown controls. Explore live macro catalysts or start Track 01 in the meantime."
                  : "Browse past technical workshop notes or jump straight into our structured 6-lesson Open Desk Manual while new recordings finish encoding."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  to="/calendar"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91]"
                >
                  Open Macro Calendar <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/academy#curriculum-tracks"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-[#06080D]/60 px-5 font-mono text-xs font-semibold uppercase tracking-wider text-white hover:border-[#D4AF37]/50"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" /> Free Track 01 Manual
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Sponsor Placement After Webinars Grid */}
        <BrokerSponsorSlot placement="webinar_sponsor_banner" />

        {/* Non-Broker Compliance Notice */}
        <footer className="rounded-2xl border border-white/10 bg-[#0E1628] p-5 text-center text-xs leading-relaxed text-[#CBD5E1]">
          IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
        </footer>
      </div>
    </div>
    </div>
  );
};

export default Webinars;
