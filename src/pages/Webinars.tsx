import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  Radio,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";
import { fetchPublicWebinarsShared } from "../lib/siteConfigCache";
import { useWebinars } from "@/hooks/useWebinars";
import { PageMeta } from "@/components/site/PageMeta";
import { PageHero } from "@/components/institutional/PageHero";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { getAttribution } from "../lib/attribution";
import { resolveApiUrl } from "../lib/installApiBase";
import { trackConversion } from "../lib/tracking";
import { buildNewsImageSrcSet, pickHqCategoryPhoto } from "../utils/hqEditorialPhotos";
import { Webinar } from "@/types";

const DEFAULT_FALLBACK_IMAGE = pickHqCategoryPhoto("central_banks", "Institutional Desk Briefing", undefined, 1400, "webp");
const DEFAULT_WEBINAR_COVER = pickHqCategoryPhoto("macro", "Sunday Institutional Breakdown", undefined, 1400, "webp");

export interface NormalizedWebinar {
  id: string;
  slug?: string;
  title: string;
  description: string;
  aboutContent?: string;
  dateTime: string;
  durationMins: number;
  status: "upcoming" | "live" | "past";
  speakerName: string;
  speakerRole: string;
  coverImageUrl: string;
  sponsorBrokerName?: string;
  sponsorLogos: string[];
  registrationCount: number;
  maxAttendees: number;
  streamingUrl?: string;
  recordingUrl?: string;
  replayStudyPath?: string;
  cadenceBadge: string;
  rawRecord: Record<string, unknown>;
}

const ARCHIVED_REPLAY_FALLBACKS: NormalizedWebinar[] = [
  {
    id: "archive-fomc-liquidity-gold",
    slug: "fomc-liquidity-gold-execution-mechanics",
    title: "FOMC Liquidity Regimes & Spot Gold (XAU/USD) Spread Mechanics",
    description:
      "Archive replay dissecting order-book depth contraction 90 seconds before FOMC statements, Q&A volatility sweeps, and ATR-normalized lot reduction.",
    dateTime: "2026-11-22T20:00:00Z",
    durationMins: 65,
    status: "past",
    speakerName: "IFXTrades Macro Research Desk",
    speakerRole: "G10 Policy & Spot Gold Liquidity",
    coverImageUrl: pickHqCategoryPhoto("gold", "archive-fomc-liquidity-gold", undefined, 1400, "webp"),
    sponsorLogos: [],
    registrationCount: 0,
    maxAttendees: 500,
    replayStudyPath: "/blog/fomc-liquidity-gold-execution-mechanics",
    cadenceBadge: "Archived Replay",
    rawRecord: {
      id: "archive-fomc-liquidity-gold",
      slug: "fomc-liquidity-gold-execution-mechanics",
      title: "FOMC Liquidity Regimes & Spot Gold (XAU/USD) Spread Mechanics",
      status: "past",
    },
  },
  {
    id: "archive-prop-drawdown-math",
    slug: "prop-firm-drawdown-mathematics",
    title: "Prop-Firm Drawdown Mathematics & Daily Loss Survival Engineering",
    description:
      "Monte Carlo simulation of consecutive loss sequences under 4.5% daily equity-trailing guardrails, MAE heat controls, and tilt circuit breakers.",
    dateTime: "2026-11-15T20:00:00Z",
    durationMins: 58,
    status: "past",
    speakerName: "Quantitative Risk Engineering Desk",
    speakerRole: "Systematic Risk & Capital Preservation",
    coverImageUrl: pickHqCategoryPhoto("regulation", "archive-prop-drawdown-math", undefined, 1400, "webp"),
    sponsorLogos: [],
    registrationCount: 0,
    maxAttendees: 500,
    replayStudyPath: "/blog/prop-firm-drawdown-mathematics",
    cadenceBadge: "Archived Replay",
    rawRecord: {
      id: "archive-prop-drawdown-math",
      slug: "prop-firm-drawdown-mathematics",
      title: "Prop-Firm Drawdown Mathematics & Daily Loss Survival Engineering",
      status: "past",
    },
  },
  {
    id: "archive-ecn-slippage-audit",
    slug: "raw-ecn-spreads-vs-market-maker-books",
    title: "Raw ECN Spread Audits vs. Dealing-Desk Execution Latency",
    description:
      "Execution telemetry review comparing raw commission schedules, stop-order fill dispersion during London/NY overlap, and MQL5 gateway routing.",
    dateTime: "2026-11-08T20:00:00Z",
    durationMins: 62,
    status: "past",
    speakerName: "Execution & Systems Desk",
    speakerRole: "MQL5 / Python Execution Infrastructure",
    coverImageUrl: pickHqCategoryPhoto("majors", "archive-ecn-slippage-audit", undefined, 1400, "webp"),
    sponsorLogos: [],
    registrationCount: 0,
    maxAttendees: 500,
    replayStudyPath: "/blog/raw-ecn-spreads-vs-market-maker-books",
    cadenceBadge: "Archived Replay",
    rawRecord: {
      id: "archive-ecn-slippage-audit",
      slug: "raw-ecn-spreads-vs-market-maker-books",
      title: "Raw ECN Spread Audits vs. Dealing-Desk Execution Latency",
      status: "past",
    },
  },
];

const DESK_CREDENTIALS = [
  {
    title: "Macro & Central Bank Desk",
    scope: "G10 Policy · Gold (XAU/USD) · Cross-Asset Flows",
    summary:
      "Structured weekly briefings dissecting rate expectations, CFTC positioning, and London-NY session liquidity maps without promotional signal hype.",
    icon: BarChart3,
    accent: "text-[#D4AF37]",
  },
  {
    title: "Quantitative Risk Engineering Desk",
    scope: "Prop-Firm Guardrails · MAE/MFE · Position Sizing",
    summary:
      "Empirical drawdown survival workshops engineered around strict <4.5% daily equity thresholds and mathematical position-size normalization.",
    icon: ShieldCheck,
    accent: "text-[#10B981]",
  },
  {
    title: "Execution & Algorithmic Systems Desk",
    scope: "MQL4 / MQL5 · Python · PineScript Architecture",
    summary:
      "White-box execution reviews covering spread-spike filters, calendar pause hooks, and deterministic zero-custody tradebook telemetry since 2018.",
    icon: Cpu,
    accent: "text-[#38BDF8]",
  },
] as const;

function buildWebinarGoogleCalendarUrl(webinar: NormalizedWebinar): string {
  const start = new Date(webinar.dateTime);
  if (Number.isNaN(start.getTime())) {
    return "https://calendar.google.com/calendar/render?action=TEMPLATE";
  }
  const end = new Date(start.getTime() + webinar.durationMins * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `[IFXTrades Briefing] ${webinar.title}`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: `${webinar.description}\n\nRegister / Join: https://www.ifxtrades.com/webinars/${encodeURIComponent(
      webinar.slug || webinar.id
    )}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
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
  const trimmed = (url || "").trim();
  if (!trimmed) return fallback;
  if (/founder-expo|picsum\.photos|placeholder\.com/i.test(trimmed)) return fallback;
  if (trimmed.startsWith("data:image/")) return trimmed;
  if (trimmed.startsWith("/") || trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return resolveApiUrl(trimmed);
  }
  return fallback;
}

function sanitizeDeskSpeaker(rawName: string): string {
  if (!rawName || /desk|team|ifx|quant|macro|research|execution|systems/i.test(rawName)) {
    return rawName || "IFXTrades Market Desk";
  }
  return "IFXTrades Market Desk";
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

function inferSponsorLogos(raw: Record<string, unknown>): string[] {
  const seen = new Set<string>();
  const collected: string[] = [];
  const pushUrl = (candidate: string) => {
    const trimmed = candidate.trim();
    if (
      !trimmed ||
      /picsum\.photos|placeholder\.com|founder-expo/i.test(trimmed) ||
      /\.(html?|php|aspx?|jsp)(\?|$|#)/i.test(trimmed)
    ) {
      return;
    }
    const resolved = trimmed.startsWith("/") ? resolveApiUrl(trimmed) : trimmed;
    if (!seen.has(resolved)) {
      seen.add(resolved);
      collected.push(resolved);
    }
  };

  for (const field of [raw.sponsor_logos, raw.sponsor_logos_json, raw.sponsors]) {
    if (!Array.isArray(field)) continue;
    for (const item of field) {
      const url =
        typeof item === "string"
          ? item
          : isRecord(item)
          ? readString(item, ["logoUrl", "logo_url", "url", "src", "imageUrl"])
          : "";
      if (url) pushUrl(url);
    }
  }

  const banner = readString(raw, ["brand_logo_url", "sponsor_banner_url", "banner_image_url"]);
  if (banner) pushUrl(banner);
  return collected;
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
  const speakerName = sanitizeDeskSpeaker(readString(raw, ["speaker_name", "instructor"], "IFXTrades Market Desk"));
  const speakerRole = readString(raw, ["speaker_role"], "Quantitative Macro & Risk Desk");
  const coverImageUrl = resolveSafeAsset(
    readString(raw, ["cover_image_url", "webinar_image_url", "image_url"]),
    pickHqCategoryPhoto("central_banks", title, undefined, 1400, "webp")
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
    durationMins: readNumber(raw, ["duration_mins"], 60),
    status,
    speakerName,
    speakerRole,
    coverImageUrl,
    sponsorBrokerName,
    sponsorLogos: inferSponsorLogos(raw),
    registrationCount: readNumber(raw, ["registration_count"], 0),
    maxAttendees: readNumber(raw, ["max_attendees"], 500),
    streamingUrl,
    recordingUrl,
    cadenceBadge: computeCadenceBadge(status, dateTime, title),
    rawRecord: raw,
  };
}

function formatCountdown(isoDate: string): string {
  const diff = new Date(isoDate).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return "Session window open";
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}

export const Webinars: React.FC = () => {
  const { data: legacyWebinars, isLoading: legacyLoading } = useWebinars();
  const [apiWebinars, setApiWebinars] = useState<NormalizedWebinar[]>([]);
  const [apiLoading, setApiLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");

  // Seat registration form state
  const regSectionRef = useRef<HTMLElement | null>(null);
  const [selectedWebinarId, setSelectedWebinarId] = useState<string>("");
  const [regName, setRegName] = useState<string>("");
  const [regEmail, setRegEmail] = useState<string>("");
  const [regTelegram, setRegTelegram] = useState<string>("");
  const [regSegment, setRegSegment] = useState<"forex" | "crypto" | "indices" | "algo" | "ib">("forex");
  const [regSubmitting, setRegSubmitting] = useState<boolean>(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<{ webinarTitle: string; confirmationId: string } | null>(null);

  useEffect(() => {
    let active = true;
    const fetchApiWebinars = async () => {
      setApiLoading(true);
      try {
        const rows = await fetchPublicWebinarsShared();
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

    const combined = Array.from(byKey.values());
    const hasPast = combined.some((w) => w.status === "past");
    if (!hasPast) {
      combined.push(...ARCHIVED_REPLAY_FALLBACKS);
    }

    return combined.sort((a, b) => {
      if (a.status === "live" && b.status !== "live") return -1;
      if (b.status === "live" && a.status !== "live") return 1;
      if (a.status !== "past" && b.status === "past") return -1;
      if (a.status === "past" && b.status !== "past") return 1;
      return a.status === "past"
        ? new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
        : new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
    });
  }, [apiWebinars, legacyWebinars]);

  const upcomingSessions = useMemo(
    () => mergedWebinars.filter((w) => w.status !== "past"),
    [mergedWebinars]
  );

  const pastSessions = useMemo(
    () => mergedWebinars.filter((w) => w.status === "past"),
    [mergedWebinars]
  );

  const filteredWebinars = activeTab === "upcoming" ? upcomingSessions : pastSessions;
  const featuredSession = activeTab === "upcoming" ? upcomingSessions[0] || null : null;
  const gridSessions =
    activeTab === "upcoming" && featuredSession
      ? filteredWebinars.slice(1)
      : filteredWebinars;

  useEffect(() => {
    if (!selectedWebinarId && upcomingSessions.length > 0) {
      setSelectedWebinarId(upcomingSessions[0].id);
    }
  }, [upcomingSessions, selectedWebinarId]);

  const selectedRegistrationTarget =
    upcomingSessions.find((w) => w.id === selectedWebinarId) || upcomingSessions[0] || null;

  const scrollToRegistration = (webinarId: string) => {
    setSelectedWebinarId(webinarId);
    setRegSuccess(null);
    setRegError(null);
    regSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSeatRegistration = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedRegistrationTarget) return;
    if (!regName.trim() || !regEmail.trim()) {
      setRegError("Enter your name and email address to reserve your briefing seat.");
      return;
    }
    setRegSubmitting(true);
    setRegError(null);
    try {
      const attribution = getAttribution();
      const res = await fetch(
        `/api/webinars/${encodeURIComponent(selectedRegistrationTarget.id)}/register`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            full_name: regName.trim(),
            email: regEmail.trim(),
            telegram_handle: regTelegram.trim() || undefined,
            trading_segment: regSegment,
            ref: attribution.ref,
            utm_source: attribution.ref,
            utm_campaign: attribution.campaign,
            utm_medium: attribution.channel,
          }),
        }
      );
      const json: unknown = await res.json().catch(() => null);
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg =
          isRecord(json) && typeof json.error === "string"
            ? json.error
            : "Registration could not be completed. Please try again.";
        throw new Error(errMsg);
      }

      const dataObj = isRecord(json) && isRecord(json.data) ? json.data : null;
      const regId = dataObj ? readString(dataObj, ["registration_id"]) : "";
      trackConversion("CompleteRegistration", {
        label: selectedRegistrationTarget.title,
        category: "webinar_registration",
      });
      setRegSuccess({
        webinarTitle: selectedRegistrationTarget.title,
        confirmationId: regId || `IFX-${Date.now().toString(36).toUpperCase()}`,
      });
      setRegName("");
      setRegEmail("");
      setRegTelegram("");
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Network error reserving seat.");
    } finally {
      setRegSubmitting(false);
    }
  };

  const isLoading = legacyLoading && apiLoading && mergedWebinars.length === 0;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#05070B] pb-20 text-[#F8FAFC] selection:bg-[#D4AF37]/30 selection:text-[#F8FAFC]">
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

      <PageHero
        eyebrow="Live Sessions & Institutional Briefings"
        title="Webinars &"
        accentTitle="Strategy Briefings"
        description="Weekend macro breakdowns, live drawdown risk reviews, and archived technical workshops presented by the IFXTrades Operations & Research Desks (Est. 2018)."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 text-xs font-medium text-[#10B981] tabular-nums">
            <Radio className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            {upcomingSessions.length} scheduled · {pastSessions.length} archived replays
          </span>
        }
        actions={
          <div className="hidden sm:flex flex-wrap items-center gap-3">
            {selectedRegistrationTarget && (
              <button
                type="button"
                onClick={() => scrollToRegistration(selectedRegistrationTarget.id)}
                className="fi-btn-gold inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A]"
              >
                <span>Reserve free seat</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
            <Link
              to="/academy#curriculum-tracks"
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-white/[0.14] bg-[#0B101B] px-4 py-2 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 hover:text-[#E6C25A]"
            >
              <BookOpen className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
              <span>Track 01 manual</span>
            </Link>
          </div>
        }
      />

      <div className="relative z-10 mx-auto max-w-7xl space-y-4 px-4 pt-3 sm:space-y-10 sm:px-6 sm:pt-8 lg:px-8">
        {/* Tabs Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 sm:gap-4">
          <div className="flex gap-6 sm:gap-8" role="tablist" aria-label="Webinar Schedule Filter">
            {(["upcoming", "past"] as const).map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab)}
                  className={`relative min-h-9 sm:min-h-10 cursor-pointer pb-2 sm:pb-3 text-xs font-medium transition-colors duration-150 ${
                    isActive ? "text-[#D4AF37]" : "text-[#9CA3AF] hover:text-[#F8FAFC]"
                  }`}
                >
                  {tab === "upcoming"
                    ? `Upcoming & Live (${upcomingSessions.length})`
                    : `Archived Replays (${pastSessions.length})`}
                  {isActive && (
                    <motion.div
                      layoutId="activeTabWebinars"
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 -bottom-3 left-0 h-[2px] bg-[#D4AF37]"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
            {filteredWebinars.length} briefing{filteredWebinars.length === 1 ? "" : "s"} available
          </span>
        </div>

        {/* Dynamic Webinar Sponsor Ad Banner (CRM Controlled) */}
        <BrokerSponsorSlot placement="webinar_sponsor_banner" />

        {/* Loading Skeleton */}
        {isLoading && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 space-y-4"
              >
                <div className="aspect-video w-full rounded-xl bg-[#121A2B] [[data-theme=pearl]_&]:bg-slate-200/70" />
                <div className="h-4 w-1/2 rounded bg-[#121A2B] [[data-theme=pearl]_&]:bg-slate-200/70" />
                <div className="h-6 w-5/6 rounded bg-[#121A2B] [[data-theme=pearl]_&]:bg-slate-200/70" />
                <div className="h-10 w-full rounded-xl bg-[#121A2B] [[data-theme=pearl]_&]:bg-slate-200/70" />
              </div>
            ))}
          </div>
        )}

        {/* Featured Upcoming / Live Flagship Spotlight */}
        {!isLoading && featuredSession && (
          <article className="overflow-hidden rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <Link
                to={`/webinars/${encodeURIComponent(featuredSession.slug || featuredSession.id)}`}
                state={{ webinar: featuredSession.rawRecord }}
                className="group relative h-32 sm:h-auto sm:aspect-video overflow-hidden bg-[#05070B] lg:col-span-6 lg:aspect-auto lg:min-h-[340px]"
              >
                <img
                  src={featuredSession.coverImageUrl}
                  srcSet={buildNewsImageSrcSet(featuredSession.coverImageUrl)}
                  sizes="(max-width: 1024px) 100vw, 680px"
                  alt={featuredSession.title}
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.onerror = null;
                    target.src = DEFAULT_FALLBACK_IMAGE;
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B101B] via-[#0B101B]/25 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#0B101B]/90" />
                <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium ${
                      featuredSession.status === "live"
                        ? "bg-rose-600 text-[#F8FAFC]"
                        : "bg-[#D4AF37] text-[#05070B]"
                    }`}
                  >
                    {featuredSession.cadenceBadge}
                  </span>
                  <span className="rounded-md border border-white/[0.15] bg-[#05070B]/85 px-2.5 py-1 font-mono text-xs font-medium text-[#F8FAFC] tabular-nums">
                    {formatCountdown(featuredSession.dateTime)}
                  </span>
                </div>
              </Link>

              <div className="flex flex-col justify-between space-y-4 sm:space-y-5 p-4 sm:p-6 lg:p-8 lg:col-span-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#D1D5DB] tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                      {new Date(featuredSession.dateTime).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.5} aria-hidden="true" />
                      {new Date(featuredSession.dateTime).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {featuredSession.durationMins}m
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                      <Users className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      {featuredSession.registrationCount} / {featuredSession.maxAttendees} seats
                    </span>
                  </div>

                  <Link
                    to={`/webinars/${encodeURIComponent(featuredSession.slug || featuredSession.id)}`}
                    state={{ webinar: featuredSession.rawRecord }}
                    className="block"
                  >
                    <h2 className="text-balance text-lg sm:text-2xl font-semibold leading-[1.2] text-[#F8FAFC] transition-colors duration-150 hover:text-[#E6C25A]">
                      {featuredSession.title}
                    </h2>
                  </Link>

                  <p className="line-clamp-2 sm:line-clamp-none text-xs sm:text-sm leading-relaxed text-[#D1D5DB]">
                    {featuredSession.aboutContent || featuredSession.description}
                  </p>
                </div>

                {/* Dynamic Seat Capacity Meter + Collective Desk Presenter Bar */}
                <div className="space-y-4 border-t border-white/[0.08] pt-4">
                  {featuredSession.maxAttendees > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#9CA3AF]">
                        <span>Seat capacity</span>
                        <span className="text-[#10B981]">
                          {Math.min(
                            100,
                            Math.round((featuredSession.registrationCount / featuredSession.maxAttendees) * 100)
                          )}% reserved
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-[#D4AF37]"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(4, Math.round((featuredSession.registrationCount / featuredSession.maxAttendees) * 100))
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#D4AF37]">
                        <Video className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#F8FAFC]">
                          {featuredSession.speakerName}
                        </div>
                        <div className="text-xs text-[#9CA3AF]">
                          {featuredSession.speakerRole}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {featuredSession.sponsorLogos.slice(0, 3).map((logoUrl, idx) => (
                        <img
                          key={`${logoUrl}-${idx}`}
                          src={logoUrl}
                          alt={featuredSession.sponsorBrokerName || `Sponsor ${idx + 1}`}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                          className="h-8 w-auto max-w-[110px] rounded-md border border-slate-200/80 bg-white/95 px-2.5 py-1 object-contain"
                        />
                      ))}
                      {featuredSession.sponsorBrokerName && (
                        <span className="rounded-lg border border-white/[0.10] bg-[#05070B] px-2.5 py-1 text-xs font-medium text-[#D1D5DB]">
                          Partner: {featuredSession.sponsorBrokerName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => scrollToRegistration(featuredSession.id)}
                      className="fi-btn-gold inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A]"
                    >
                      <span>{featuredSession.status === "live" ? "Join live desk" : "Reserve free seat"}</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        window.open(buildWebinarGoogleCalendarUrl(featuredSession), "_blank", "noopener,noreferrer")
                      }
                      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2.5 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                    >
                      <CalendarPlus className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                      <span>Google Cal</span>
                    </button>

                    <Link
                      to={`/webinars/${encodeURIComponent(featuredSession.slug || featuredSession.id)}`}
                      state={{ webinar: featuredSession.rawRecord }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2.5 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#E6C25A]"
                    >
                      <span>Briefing details</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </article>
        )}

        {/* Grid of Sessions (Additional Upcoming OR Archived Replays) */}
        {!isLoading && gridSessions.length > 0 && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {gridSessions.map((webinar) => (
              <article
                key={webinar.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]"
              >
                <Link
                  to={
                    webinar.replayStudyPath && webinar.status === "past"
                      ? webinar.replayStudyPath
                      : `/webinars/${encodeURIComponent(webinar.slug || webinar.id)}`
                  }
                  state={{ webinar: webinar.rawRecord }}
                  className="relative h-44 sm:h-auto sm:aspect-video w-full overflow-hidden bg-[#05070B]"
                >
                  <img
                    src={webinar.coverImageUrl}
                    srcSet={buildNewsImageSrcSet(webinar.coverImageUrl)}
                    sizes="(max-width: 768px) 100vw, 420px"
                    alt={webinar.title}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
                    onError={(e) => {
                      const target = e.currentTarget;
                      target.onerror = null;
                      target.src = DEFAULT_FALLBACK_IMAGE;
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B101B] via-[#0B101B]/30 to-transparent" />
                  <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                    <span
                      className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium ${
                        webinar.status === "live"
                          ? "bg-rose-600 text-[#F8FAFC]"
                          : webinar.status === "past"
                          ? "border border-white/[0.15] bg-[#05070B]/90 text-[#D1D5DB]"
                          : "bg-[#D4AF37] text-[#05070B]"
                      }`}
                    >
                      {webinar.cadenceBadge}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-4 sm:p-6">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#9CA3AF] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                        {new Date(webinar.dateTime).toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.5} aria-hidden="true" />
                        {webinar.durationMins}m
                      </span>
                      {webinar.registrationCount > 0 && (
                        <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                          <Users className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                          {webinar.registrationCount}
                        </span>
                      )}
                    </div>

                    <Link
                      to={
                        webinar.replayStudyPath && webinar.status === "past"
                          ? webinar.replayStudyPath
                          : `/webinars/${encodeURIComponent(webinar.slug || webinar.id)}`
                      }
                      state={{ webinar: webinar.rawRecord }}
                      className="block"
                    >
                      <h3 className="text-lg font-semibold leading-snug text-[#F8FAFC] transition-colors duration-150 group-hover:text-[#E6C25A]">
                        {webinar.title}
                      </h3>
                    </Link>

                    <p className="line-clamp-3 text-sm leading-relaxed text-[#D1D5DB]">
                      {webinar.description}
                    </p>
                  </div>

                  <div className="mt-5 space-y-4 border-t border-white/[0.08] pt-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.12] bg-[#05070B] text-[#D4AF37]">
                        {webinar.status === "past" ? (
                          <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                          <Video className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[#F8FAFC]">
                          {webinar.speakerName}
                        </div>
                        <div className="truncate text-xs text-[#9CA3AF]">
                          {webinar.speakerRole}
                        </div>
                      </div>
                    </div>

                    {webinar.status !== "past" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => scrollToRegistration(webinar.id)}
                          className="fi-btn-gold inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A]"
                        >
                          <span>{webinar.status === "live" ? "Join live" : "Reserve seat"}</span>
                          <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Add ${webinar.title} to Google Calendar`}
                          onClick={() =>
                            window.open(buildWebinarGoogleCalendarUrl(webinar), "_blank", "noopener,noreferrer")
                          }
                          className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-white/[0.12] bg-[#05070B] px-3 text-[#D4AF37] transition-colors duration-150 hover:border-[#D4AF37]/50"
                        >
                          <CalendarPlus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <Link
                        to={webinar.replayStudyPath || `/webinars/${encodeURIComponent(webinar.slug || webinar.id)}`}
                        state={{ webinar: webinar.rawRecord }}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-[#D4AF37] hover:text-[#05070B]"
                      >
                        <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>Watch replay and study</span>
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Zero Dead-State Fallback if Upcoming happens to have 0 live rows */}
        {!isLoading && filteredWebinars.length === 0 && (
          <div className="space-y-4 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] px-6 py-12 text-center">
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-xs font-medium text-[#D4AF37]">
              <Calendar className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Sunday briefing schedule</span>
            </div>
            <h2 className="text-xl font-semibold text-[#F8FAFC]">
              Next Institutional Macro Session Opens Shortly
            </h2>
            <p className="mx-auto max-w-xl text-sm text-[#D1D5DB]">
              Explore archived desk replays or review the live economic release schedule while our operations desk publishes the next session room.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab("past")}
                className="fi-btn-gold inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A]"
              >
                <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Browse archived replays</span>
              </button>
              <Link
                to="/calendar"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45"
              >
                Open macro calendar
              </Link>
            </div>
          </div>
        )}

        {/* Institutional Desk Faculty & Credentials */}
        <section aria-label="Instructor Desk Credentials" className="space-y-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <div className="text-xs font-medium text-[#D4AF37]">
                Briefing faculty &amp; operations matrix (Est. 2018)
              </div>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#F8FAFC] sm:text-2xl">
                Collective Institutional Desks Leading Every Session
              </h2>
            </div>
            <span className="text-xs text-[#9CA3AF]">
              Desk-led execution and macro research
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {DESK_CREDENTIALS.map((desk) => {
              const Icon = desk.icon;
              return (
                <div
                  key={desk.title}
                  className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 space-y-3 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.10] bg-[#05070B]">
                      <Icon className={`h-4 w-4 ${desk.accent}`} strokeWidth={1.5} aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#F8FAFC]">{desk.title}</h3>
                      <div className="text-xs font-medium text-[#9CA3AF]">{desk.scope}</div>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[#D1D5DB]">{desk.summary}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Direct Seat Registration Form */}
        {selectedRegistrationTarget && (
          <section
            ref={regSectionRef}
            aria-label="Reserve Webinar Seat"
            className="rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-6 sm:p-8 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]"
          >
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-3 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-xs font-medium text-[#D4AF37]">
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Direct desk registration</span>
                </span>
                <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
                  Reserve Your Briefing Seat
                </h2>
                <p className="text-sm leading-relaxed text-[#D1D5DB]">
                  Receive calendar invites, pre-session macro levels, and post-session Q&amp;A notes directly before live market open.
                </p>
                <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4 space-y-1.5">
                  <div className="text-xs font-medium text-[#9CA3AF]">
                    Selected session
                  </div>
                  <div className="text-sm font-semibold text-[#F8FAFC]">
                    {selectedRegistrationTarget.title}
                  </div>
                  <div className="font-mono text-xs text-[#D4AF37] tabular-nums">
                    {new Date(selectedRegistrationTarget.dateTime).toLocaleString([], {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                {regSuccess ? (
                  <div
                    role="status"
                    className="space-y-4 rounded-2xl border border-[#10B981]/35 bg-[#10B981]/[0.08] p-6"
                  >
                    <div className="flex items-center gap-2.5 text-[#10B981]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <h3 className="text-base font-semibold text-[#F8FAFC]">
                        Seat Reserved — Confirmation Queued
                      </h3>
                    </div>
                    <p className="text-sm text-[#D1D5DB]">
                      You are registered for <strong className="text-[#F8FAFC]">{regSuccess.webinarTitle}</strong>. Reference ID:{" "}
                      <span className="font-mono font-semibold text-[#D4AF37]">{regSuccess.confirmationId}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            buildWebinarGoogleCalendarUrl(selectedRegistrationTarget),
                            "_blank",
                            "noopener,noreferrer"
                          )
                        }
                        className="fi-btn-gold inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A]"
                      >
                        <CalendarPlus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>Add to Google Calendar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRegSuccess(null)}
                        className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:text-[#F8FAFC]"
                      >
                        Register another attendee
                      </button>
                      <Link
                        to="/journal?upgrade=pro"
                        className="inline-flex min-h-10 items-center rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-2 text-xs font-medium text-[#10B981] transition-colors duration-150 hover:bg-[#10B981]/20"
                      >
                        Try Tradebook Pro ($10/mo) &rarr;
                      </Link>
                      <Link
                        to="/auditor"
                        className="inline-flex min-h-10 items-center rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2 text-xs font-medium text-[#38BDF8] transition-colors duration-150 hover:border-[#38BDF8]/40"
                      >
                        Audit strategy risk free
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSeatRegistration} className="space-y-4">
                    {regError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300"
                      >
                        {regError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="webinar-reg-session"
                          className="mb-1.5 block text-xs font-medium text-[#D1D5DB]"
                        >
                          Briefing session
                        </label>
                        <select
                          id="webinar-reg-session"
                          value={selectedRegistrationTarget.id}
                          onChange={(e) => setSelectedWebinarId(e.target.value)}
                          className="min-h-11 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 text-base sm:text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none"
                        >
                          {upcomingSessions.map((w) => (
                            <option
                              key={w.id}
                              value={w.id}
                              className="bg-[#0B101B] text-[#F8FAFC]"
                            >
                              {w.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="webinar-reg-segment"
                          className="mb-1.5 block text-xs font-medium text-[#D1D5DB]"
                        >
                          Primary desk focus
                        </label>
                        <select
                          id="webinar-reg-segment"
                          value={regSegment}
                          onChange={(e) =>
                            setRegSegment(e.target.value as "forex" | "crypto" | "indices" | "algo" | "ib")
                          }
                          className="min-h-11 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 text-base sm:text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none"
                        >
                          <option className="bg-[#0B101B] text-[#F8FAFC]" value="forex">
                            FX Majors &amp; Gold (XAU/USD)
                          </option>
                          <option className="bg-[#0B101B] text-[#F8FAFC]" value="indices">
                            Macro Indices &amp; Yields
                          </option>
                          <option className="bg-[#0B101B] text-[#F8FAFC]" value="crypto">
                            Crypto Perpetuals &amp; Basis
                          </option>
                          <option className="bg-[#0B101B] text-[#F8FAFC]" value="algo">
                            Algo Engineering (MQL5 / Python)
                          </option>
                          <option className="bg-[#0B101B] text-[#F8FAFC]" value="ib">
                            B2B Broker / Master-IB Desk
                          </option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="webinar-reg-name"
                          className="mb-1.5 block text-xs font-medium text-[#D1D5DB]"
                        >
                          Full name <span className="text-[#D4AF37]">*</span>
                        </label>
                        <input
                          id="webinar-reg-name"
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Your name or desk alias"
                          className="min-h-11 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3.5 text-base sm:text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="webinar-reg-email"
                          className="mb-1.5 block text-xs font-medium text-[#D1D5DB]"
                        >
                          Email address <span className="text-[#D4AF37]">*</span>
                        </label>
                        <input
                          id="webinar-reg-email"
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="desk@domain.com"
                          className="min-h-11 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3.5 text-base sm:text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <label
                          htmlFor="webinar-reg-telegram"
                          className="mb-1.5 block text-xs font-medium text-[#D1D5DB]"
                        >
                          Telegram handle (optional reminder)
                        </label>
                        <input
                          id="webinar-reg-telegram"
                          type="text"
                          value={regTelegram}
                          onChange={(e) => setRegTelegram(e.target.value)}
                          placeholder="@handle"
                          className="min-h-11 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3.5 text-base sm:text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={regSubmitting}
                        className="fi-btn-gold inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37] disabled:opacity-60"
                      >
                        <span>{regSubmitting ? "Confirming seat" : "Confirm free seat"}</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Sponsor Placement After Webinars Grid */}
        <BrokerSponsorSlot placement="webinar_sponsor_banner" />

        {/* Non-Broker Compliance Notice */}
        <footer className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 text-center text-xs leading-relaxed text-[#9CA3AF]">
          IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
        </footer>
      </div>
    </div>
  );
};

export default Webinars;
