import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronRight,
  Building2,
  Clock,
  Mail,
  MessageSquare,
  Play,
  Send,
  Share2,
  ShieldCheck,
  Star,
  User,
  Users,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageMeta } from "../components/site/PageMeta";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { supabase } from "../lib/supabase";
import { fetchPublicWebinarsShared } from "../lib/siteConfigCache";
import { useWebinar } from "../hooks/useWebinars";
import { VideoPlayer } from "../components/institutional/VideoPlayer";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { getAttribution } from "../lib/attribution";
import { resolveApiUrl } from "../lib/installApiBase";
import { trackConversion } from "../lib/tracking";
import { pickHqCategoryPhoto } from "../utils/hqEditorialPhotos";
import { QA, Webinar } from "../types";

const DEFAULT_FALLBACK_IMAGE = pickHqCategoryPhoto("central_banks", "Institutional Desk Briefing", undefined, 1400, "webp");
const DEFAULT_WEBINAR_COVER = pickHqCategoryPhoto("macro", "Sunday Institutional Breakdown", undefined, 1400, "webp");

interface DetailSponsor {
  id: string;
  name: string;
  tier?: string;
  logo_url?: string;
  website_url?: string;
  active?: boolean;
}

interface NormalizedDetailWebinar {
  id: string;
  slug?: string;
  title: string;
  description: string;
  aboutContent?: string;
  dateTime: string;
  status: "upcoming" | "live" | "past";
  speakerName: string;
  speakerRole: string;
  speakerBio: string;
  speakerPortraitUrl: string;
  coverImageUrl: string;
  sponsorBrokerName?: string;
  brandLogoUrl?: string;
  sponsorLogos: string[];
  learningPoints: string[];
  coHosts: Array<{ name: string; role: string }>;
  ctaLabel?: string;
  ctaUrl?: string;
  registrationCount: number;
  maxAttendees: number;
  streamingUrl?: string;
  recordingUrl?: string;
  durationMins?: number;
  speakerImages: string[];
  qAndA: Array<QA & { asked_by?: string }>;
  cadenceBadge: string;
}

interface LocationState {
  webinar?: Record<string, unknown>;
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

function readStringArray(obj: Record<string, unknown>, keys: readonly string[]): string[] {
  for (const key of keys) {
    const val = obj[key];
    if (Array.isArray(val)) {
      return val.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
    }
  }
  return [];
}

function resolveSafeAsset(url: string, fallback: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed || /founder-expo|picsum\.photos|placeholder\.com/i.test(trimmed)) return fallback;
  if (trimmed.startsWith("data:image/")) return trimmed;
  if (trimmed.startsWith("/") || trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return resolveApiUrl(trimmed);
  }
  return fallback;
}

function computeStatus(rawStatus: string, isoDate: string, durationMins = 60): "upcoming" | "live" | "past" {
  const lowered = rawStatus.toLowerCase();
  if (lowered === "live") return "live";
  if (lowered === "past" || lowered === "archived") return "past";
  const ts = new Date(isoDate).getTime();
  if (!Number.isNaN(ts)) {
    const now = Date.now();
    const endTs = ts + Math.max(15, durationMins) * 60_000;
    if (now > endTs) return "past";
    if (now >= ts && now <= endTs) return "live";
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

function normalizeDetailWebinar(raw: unknown, fallbackId: string): NormalizedDetailWebinar | null {
  if (!isRecord(raw)) return null;
  const title = readString(raw, ["title"]);
  if (!title) return null;

  const dateTime = readString(raw, ["scheduled_at", "date_time", "date"], new Date().toISOString());
  const durationMins = readNumber(raw, ["duration_mins"], 60);
  const status = computeStatus(readString(raw, ["status"], "upcoming"), dateTime, durationMins);
  const meta = isRecord(raw.metadata) ? raw.metadata : null;
  const adv = isRecord(raw.advanced_features) ? raw.advanced_features : null;

  const coHostsRaw =
    (Array.isArray(raw.co_hosts) ? raw.co_hosts : null) ||
    (meta && Array.isArray(meta.co_hosts) ? meta.co_hosts : null) ||
    [];
  const coHosts = coHostsRaw
    .filter(isRecord)
    .map((h) => ({
      name: readString(h, ["name"]),
      role: readString(h, ["role"], "Co-Host"),
    }))
    .filter((h) => Boolean(h.name));

  const ctaLabel =
    readString(raw, ["cta_label"]) || (meta ? readString(meta, ["cta_label"]) : "") || undefined;
  const ctaUrl =
    readString(raw, ["cta_url"]) || (meta ? readString(meta, ["cta_url"]) : "") || undefined;

  const sponsorBrokerName =
    readString(raw, ["sponsor_broker_name", "co_brand_name"]) ||
    (meta ? readString(meta, ["partner_name", "co_brand_name"]) : "") ||
    undefined;

  const learningPointsRaw =
    (meta ? readStringArray(meta, ["learning_points"]) : []).length > 0
      ? readStringArray(meta as Record<string, unknown>, ["learning_points"])
      : adv
        ? readStringArray(adv, ["learning_points"])
        : [];

  const learningPoints =
    learningPointsRaw.length > 0
      ? learningPointsRaw
      : [
        "Pre-event liquidity mapping and central bank policy drivers.",
        "Drawdown survival rules (<4.5% daily risk ceilings) around news releases.",
        "Transparent MQL5 & Python risk parameter configuration.",
      ];

  const sponsorLogos: string[] = [];
  const pushLogo = (rawLogo: string) => {
    const trimmed = rawLogo.trim();
    if (
      !trimmed ||
      /founder-expo|picsum\.photos|placeholder\.com/i.test(trimmed) ||
      /\.(html?|php|aspx?|jsp)(\?|$|#)/i.test(trimmed)
    ) {
      return;
    }
    const resolved = trimmed.startsWith("/") ? resolveApiUrl(trimmed) : trimmed;
    if (!sponsorLogos.includes(resolved)) sponsorLogos.push(resolved);
  };
  for (const s of readStringArray(raw, ["sponsor_logos"])) pushLogo(s);
  for (const field of [raw.sponsor_logos_json, raw.sponsors]) {
    if (!Array.isArray(field)) continue;
    for (const entry of field) {
      if (typeof entry === "string") {
        pushLogo(entry);
      } else if (isRecord(entry)) {
        const lu = readString(entry, ["logoUrl", "logo_url", "url", "src", "imageUrl"]);
        if (lu) pushLogo(lu);
      }
    }
  }
  const rawBrandLogo = readString(raw, ["brand_logo_url", "sponsor_banner_url", "banner_image_url"]);
  if (rawBrandLogo) pushLogo(rawBrandLogo);

  const rawQa = Array.isArray(raw.q_and_a) ? raw.q_and_a : [];
  const qAndA: Array<QA & { asked_by?: string }> = [];
  for (const item of rawQa) {
    if (!isRecord(item)) continue;
    const question = readString(item, ["question"]);
    const answer = readString(item, ["answer"], "Pending desk response.");
    if (question) {
      qAndA.push({
        question,
        answer,
        asked_by: readString(item, ["asked_by"]) || undefined,
      });
    }
  }

  return {
    id: readString(raw, ["id", "slug"], fallbackId),
    slug: readString(raw, ["slug"]) || undefined,
    title,
    description: readString(
      raw,
      ["summary", "description"],
      "Live institutional macro briefing and systematic execution risk workshop."
    ),
    aboutContent: readString(raw, ["about_content", "summary", "description"]) || undefined,
    dateTime,
    status,
    speakerName: readString(raw, ["speaker_name", "instructor"], "IFXTrades Market Desk"),
    speakerRole: readString(raw, ["speaker_role"], "Quantitative Strategy Desk"),
    speakerBio:
      (meta ? readString(meta, ["author_bio"]) : "") ||
      (adv ? readString(adv, ["author_bio", "speaker_bio"]) : "") ||
      "Quantitative strategy and macro market desk covering G10 FX, spot gold liquidity, and automated risk engineering (Est. 2018).",
    speakerPortraitUrl: resolveSafeAsset(
      readString(raw, ["speaker_portrait_url", "speaker_profile_url", "speaker_photo_url"]),
      DEFAULT_FALLBACK_IMAGE
    ),
    coverImageUrl: resolveSafeAsset(
      readString(raw, ["cover_image_url", "webinar_image_url", "image_url"]),
      DEFAULT_WEBINAR_COVER
    ),
    sponsorBrokerName,
    brandLogoUrl: (() => {
      const resolved = resolveSafeAsset(
        readString(raw, ["brand_logo_url", "sponsor_banner_url", "banner_image_url"]),
        ""
      );
      return resolved || undefined;
    })(),
    sponsorLogos,
    learningPoints,
    coHosts,
    ctaLabel,
    ctaUrl,
    durationMins,
    registrationCount: readNumber(raw, ["registration_count"], 0),
    maxAttendees: readNumber(raw, ["max_attendees"], 500),
    streamingUrl: readString(raw, ["streaming_url", "stream_or_join_url"]) || undefined,
    recordingUrl: readString(raw, ["recording_url"]) || undefined,
    speakerImages: readStringArray(raw, ["speaker_images"]),
    qAndA,
    cadenceBadge: computeCadenceBadge(status, dateTime, title),
  };
}

const WebinarCountdown: React.FC<{ dateTime: string }> = ({ dateTime }) => {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);

  useEffect(() => {
    const calculateTime = () => {
      const difference = new Date(dateTime).getTime() - Date.now();
      if (Number.isNaN(difference) || difference <= 0) {
        setTimeLeft(null);
        return;
      }
      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      });
    };

    calculateTime();
    const interval = window.setInterval(calculateTime, 1000);
    return () => window.clearInterval(interval);
  }, [dateTime]);

  if (!timeLeft) {
    return (
      <div className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-3.5 text-center">
        <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#10B981]">
          Session Window Open
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#06080D] p-4">
      <span className="block text-center font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
        Countdown to Briefing
      </span>
      <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
        {[
          { label: "Days", value: timeLeft.days },
          { label: "Hours", value: timeLeft.hours },
          { label: "Mins", value: timeLeft.minutes },
          { label: "Secs", value: timeLeft.seconds },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-white/10 bg-[#0D121D] p-2">
            <div className="font-mono text-base font-bold leading-none text-[#D4AF37]">
              {String(item.value).padStart(2, "0")}
            </div>
            <div className="mt-1 font-mono text-[9px] uppercase tracking-wider text-slate-400">
              {item.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const WebinarDetail: React.FC = () => {
  const { id = "" } = useParams<{ id: string }>();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;
  const queryClient = useQueryClient();

  const { data: legacyWebinar, isLoading: legacyLoading } = useWebinar(id);
  const [apiWebinar, setApiWebinar] = useState<Record<string, unknown> | null>(
    () => state?.webinar ?? null
  );
  const [apiLoading, setApiLoading] = useState<boolean>(() => !state?.webinar);

  const [sponsors, setSponsors] = useState<DetailSponsor[]>([]);
  const [realRegCount, setRealRegCount] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<"overview" | "speaker" | "qa">("overview");
  const [questionText, setQuestionText] = useState<string>("");
  const [submittingQuestion, setSubmittingQuestion] = useState<boolean>(false);

  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [registering, setRegistering] = useState<boolean>(false);
  const [regName, setRegName] = useState<string>("");
  const [regEmail, setRegEmail] = useState<string>("");
  const [regTelegram, setRegTelegram] = useState<string>("");
  const [regSegment, setRegSegment] = useState<"forex" | "crypto" | "indices" | "algo" | "ib">("forex");
  const [confirmationId, setConfirmationId] = useState<string | null>(null);

  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  // Fetch /api/webinars to resolve CRM-saved webinar_events by id or slug
  useEffect(() => {
    let active = true;
    const fetchFromApi = async () => {
      if (!id) {
        if (active) setApiLoading(false);
        return;
      }
      try {
        const rows = await fetchPublicWebinarsShared();
        if (rows.length > 0) {
          const decodedId = decodeURIComponent(id);
          const matched = rows.find(
            (row): row is Record<string, unknown> =>
              isRecord(row) &&
              (readString(row, ["id"]) === decodedId || readString(row, ["slug"]) === decodedId)
          );
          if (active && matched) {
            setApiWebinar(matched);
          }
        }
      } catch {
        // Keep state / legacy fallback
      } finally {
        if (active) setApiLoading(false);
      }
    };
    void fetchFromApi();
    return () => {
      active = false;
    };
  }, [id]);

  const webinar = useMemo(() => {
    const candidate = apiWebinar || (legacyWebinar as unknown as Record<string, unknown> | null);
    return normalizeDetailWebinar(candidate, id);
  }, [apiWebinar, legacyWebinar, id]);

  useEffect(() => {
    if (webinar) {
      setRealRegCount(webinar.registrationCount);
    }
  }, [webinar]);

  useEffect(() => {
    const checkReg = async () => {
      if (!id || !user) return;
      try {
        const { data } = await supabase
          .from("webinar_registrations")
          .select("id")
          .eq("webinar_id", id)
          .eq("user_id", user.id)
          .maybeSingle();
        if (data) setIsRegistered(true);
      } catch {
        // Non-blocking
      }
    };
    void checkReg();
  }, [id, user]);

  useEffect(() => {
    const fetchSponsors = async () => {
      if (!id) return;
      try {
        const { data } = await supabase
          .from("webinar_sponsors")
          .select("*")
          .eq("webinar_id", id);
        if (Array.isArray(data) && data.length > 0) {
          const parsed: DetailSponsor[] = data
            .filter((row): row is Record<string, unknown> => isRecord(row) && row.active !== false)
            .map((row, idx) => ({
              id: readString(row, ["id"], `sp-${idx}`),
              name: readString(row, ["name"], "Partner Desk"),
              tier: readString(row, ["tier"]) || undefined,
              logo_url: readString(row, ["logo_url"]) || undefined,
              website_url: readString(row, ["website_url"]) || undefined,
            }));
          setSponsors(parsed);
        }
      } catch {
        // Non-blocking
      }
    };
    void fetchSponsors();
  }, [id]);

  useEffect(() => {
    if (user) {
      setRegEmail(user.email || "");
      const meta = user.user_metadata as Record<string, unknown> | undefined;
      if (meta && typeof meta.full_name === "string") {
        setRegName(meta.full_name);
      }
    }
  }, [user]);

  const handlePostQuestion = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!questionText.trim() || !user || !id || !webinar) return;
    setSubmittingQuestion(true);
    try {
      const targetId = webinar.id || id;
      const res = await fetch(`/api/webinars/${encodeURIComponent(targetId)}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          question: questionText.trim(),
          asked_by: user.email || "Registered Attendee",
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Could not submit question.");
      }
      if (apiWebinar) {
        const nextQa = Array.isArray(json?.data?.q_and_a)
          ? json.data.q_and_a
          : [
              ...webinar.qAndA,
              {
                question: questionText.trim(),
                answer: "Received by the IFXTrades Market Desk for live session Q&A.",
                asked_by: user.email || "Registered Attendee",
              },
            ];
        setApiWebinar({ ...apiWebinar, q_and_a: nextQa });
      }
      void queryClient.invalidateQueries({ queryKey: ["webinar", id] });
      success("Question queued for the live desk Q&A.");
      setQuestionText("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not submit question.";
      toastError(message);
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const handleInlineRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!id || !regEmail.trim() || !regName.trim()) return;
    setRegistering(true);
    try {
      const attribution = getAttribution();
      const targetId = webinar?.id || id;
      const res = await fetch(`/api/webinars/${encodeURIComponent(targetId)}/register`, {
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
      });

      const json: unknown = await res.json();
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg =
          isRecord(json) && typeof json.error === "string"
            ? json.error
            : "Registration request could not be completed.";
        throw new Error(errMsg);
      }

      const dataObj = isRecord(json) && isRecord(json.data) ? json.data : null;
      const regId = dataObj ? readString(dataObj, ["registration_id"]) : "";
      setConfirmationId(regId || null);
      setIsRegistered(true);
      setRealRegCount((prev) => prev + 1);
      trackConversion("CompleteRegistration", {
        label: webinar?.title || id,
        category: "webinar_registration",
      });

      void queryClient.invalidateQueries({ queryKey: ["webinar", id] });
      void queryClient.invalidateQueries({ queryKey: ["webinars"] });
      success("Seat confirmed! Calendar and access details have been queued.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Registration failed. Please try again.";
      toastError(message);
    } finally {
      setRegistering(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("?")[0] || window.location.href);
      success("Webinar link copied to clipboard.");
    } catch {
      // Ignore clipboard failure
    }
  };

  if ((legacyLoading || apiLoading) && !webinar) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06080D] text-[#F8FAFC]">
        <div className="space-y-4 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
          <p className="font-mono text-xs uppercase tracking-widest text-slate-400">
            Loading Webinar Briefing...
          </p>
        </div>
      </div>
    );
  }

  if (!webinar) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06080D] px-4 text-[#F8FAFC]">
        <div className="max-w-md space-y-5 text-center">
          <h1 className="text-2xl font-bold text-[#F8FAFC]">Webinar Session Not Found</h1>
          <p className="text-sm text-[#CBD5E1]">
            This session may have moved or concluded. Browse active weekend briefings on the webinars schedule.
          </p>
          <Link
            to="/webinars"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e]"
          >
            <ArrowLeft className="h-4 w-4" /> Return to Webinars
          </Link>
        </div>
      </div>
    );
  }

  const isLive = webinar.status === "live" && Boolean(webinar.streamingUrl);
  const isRecorded = webinar.status === "past";
  const isUpcoming = !isRecorded;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06080D] pt-0 pb-24 text-[#F8FAFC]">
      <PageMeta
        title={`${webinar.title} | IFXTrades Webinars`}
        description={webinar.description.slice(0, 155)}
        path={`/webinars/${id}`}
        type="article"
      />

      {/* Sticky Sub-Header Bar */}
      <div className="border-b border-white/10 bg-[#0D121D]/90 py-5 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="flex items-start gap-3.5 sm:items-center">
            <Link
              to="/webinars"
              aria-label="Back to webinars schedule"
              className="shrink-0 rounded-xl border border-white/10 bg-[#06080D] p-2.5 text-[#CBD5E1] transition hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${webinar.status === "live"
                    ? "bg-rose-500 text-white"
                    : webinar.status === "past"
                      ? "border border-white/15 bg-white/5 text-slate-300"
                      : "bg-[#D4AF37] text-[#06080D]"
                    }`}
                >
                  {webinar.cadenceBadge}
                </span>
                {webinar.sponsorBrokerName && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4AF37]">
                    <Building2 className="h-3 w-3" /> {webinar.sponsorBrokerName}
                  </span>
                )}
              </div>
              <h1 className="text-lg font-bold leading-snug text-[#F8FAFC] sm:text-2xl">
                {webinar.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 md:justify-end">
            <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-[#CBD5E1]">
              <Users className="h-4 w-4 text-[#D4AF37]" />
              <span>{realRegCount} Registered</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              title="Copy session link"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#06080D] px-3 py-2 text-xs font-semibold text-[#CBD5E1] transition hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
            >
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
        {/* CRM Sponsor Banner */}
        <BrokerSponsorSlot placement="webinar_sponsor_banner" />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left 8 Cols: Stage, Sponsor Logos, Tabs */}
          <div className="space-y-8 lg:col-span-8">
            {/* Video / Cover Stage */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] shadow-2xl"
            >
              {(() => {
                if (isLive && webinar.streamingUrl) {
                  const url = webinar.streamingUrl;
                  const isEmbed =
                    url.includes("youtube.com") ||
                    url.includes("youtu.be") ||
                    url.includes("embed") ||
                    url.includes("vimeo.com");
                  if (isEmbed) {
                    return (
                      <iframe
                        src={url.includes("watch?v=") ? url.replace("watch?v=", "embed/") : url}
                        title={webinar.title}
                        className="h-full w-full border-none"
                        allowFullScreen
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      />
                    );
                  }
                  return <VideoPlayer src={url} title={webinar.title} isLive />;
                }

                if (isRecorded) {
                  return (
                    <div className="relative flex h-full w-full flex-col items-center justify-center p-8 text-center">
                      <img
                        src={webinar.coverImageUrl}
                        alt={webinar.title}
                        className="absolute inset-0 h-full w-full object-cover opacity-25"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_FALLBACK_IMAGE;
                        }}
                      />
                      <div className="relative z-10 max-w-md space-y-4">
                        <span className="inline-block rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                          Session Replay Available
                        </span>
                        <h2 className="text-2xl font-bold text-[#F8FAFC]">
                          Archived Desk Recording
                        </h2>
                        <p className="text-sm text-[#CBD5E1]">
                          Review the full market structure walkthrough and Q&amp;A transcript from this session.
                        </p>
                        {webinar.recordingUrl ? (
                          <button
                            type="button"
                            onClick={() => globalThis.open(webinar.recordingUrl, "_blank")}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e]"
                          >
                            <Play className="h-4 w-4 fill-current" /> Watch Recording
                          </button>
                        ) : (
                          <p className="font-mono text-xs text-[#D4AF37]">
                            Recording link is distributed to registered attendees.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <img
                    src={webinar.coverImageUrl}
                    alt={webinar.title}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      const target = e.currentTarget;
                      target.onerror = null;
                      target.src = DEFAULT_FALLBACK_IMAGE;
                    }}
                  />
                );
              })()}
            </motion.div>

            {/* Sponsor Logos Strip */}
            {(sponsors.length > 0 || webinar.sponsorLogos.length > 0 || webinar.sponsorBrokerName) && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0D121D] px-5 py-4">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    Session Co-Host &amp; Execution Sponsors
                  </div>
                  <div className="mt-0.5 text-xs text-[#CBD5E1]">
                    {webinar.sponsorBrokerName || "Vetted Multi-Regulated Execution Partners"}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  {webinar.sponsorLogos.map((logo, idx) => (
                    <div
                      key={`${logo}-${idx}`}
                      className="rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2 shadow-xs"
                    >
                      <img
                        src={logo}
                        alt={`${webinar.sponsorBrokerName || "Session Sponsor"} logo`}
                        className="h-6 w-auto max-w-[140px] object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    </div>
                  ))}
                  {webinar.sponsorLogos.length === 0 &&
                    sponsors.map((sp) => (
                      <a
                        key={sp.id}
                        href={sp.website_url || "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#06080D] px-3 py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#D4AF37]/40"
                      >
                        {sp.logo_url ? (
                          <img
                            src={resolveApiUrl(sp.logo_url)}
                            alt={sp.name}
                            className="h-5 w-auto object-contain"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : null}
                        <span>{sp.name}</span>
                      </a>
                    ))}
                </div>
              </div>
            )}

            {/* Tabs: Overview, Speaker, Q&A */}
            <div className="space-y-6">
              <div className="flex gap-2 border-b border-white/10" role="tablist">
                {(
                  [
                    { id: "overview", label: "Overview" },
                    { id: "speaker", label: "Speaker" },
                    { id: "qa", label: "Q&A" },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative px-5 py-3 text-xs font-bold uppercase tracking-wider transition ${isActive ? "text-[#D4AF37]" : "text-slate-400 hover:text-[#F8FAFC]"
                        }`}
                    >
                      {tab.label}
                      {isActive && (
                        <motion.div
                          layoutId="activeTabDetail"
                          className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#D4AF37]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6">
                    <h2 className="mb-3 text-base font-bold text-[#F8FAFC]">Session Briefing</h2>
                    <p className="text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                      {webinar.description}
                    </p>
                    {webinar.aboutContent && webinar.aboutContent !== webinar.description && (
                      <p className="mt-4 whitespace-pre-line border-t border-white/10 pt-4 text-sm leading-relaxed text-[#CBD5E1]">
                        {webinar.aboutContent}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6">
                      <h3 className="mb-4 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                        <Star className="h-4 w-4" /> Core Curriculum
                      </h3>
                      <ul className="space-y-3">
                        {webinar.learningPoints.map((pt, i) => (
                          <li key={`pt-${i}`} className="flex items-start gap-2.5 text-sm text-[#CBD5E1]">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D121D] p-6">
                      <div>
                        <h3 className="mb-3 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                          <ShieldCheck className="h-4 w-4" /> Educational Compliance
                        </h3>
                        <p className="text-sm leading-relaxed text-[#CBD5E1]">
                          All live briefings focus strictly on macro liquidity frameworks, transparent white-box MQL5/Python engineering, and risk containment (&lt;4.5% drawdown thresholds). Zero client custody or managed-fund claims.
                        </p>
                      </div>
                      <div className="mt-4 border-t border-white/10 pt-3 font-mono text-[11px] text-slate-400">
                        IFXTrades Market Desk | Est. 2018
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "speaker" && (
                <div className="space-y-6">
                  <div className="flex flex-col items-center gap-6 rounded-2xl border border-white/10 bg-[#0D121D] p-6 sm:flex-row sm:items-start sm:p-8">
                    <img
                      src={webinar.speakerPortraitUrl}
                      alt={webinar.speakerName}
                      className="h-24 w-24 shrink-0 rounded-2xl border border-white/15 object-cover"
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.onerror = null;
                        target.src = DEFAULT_FALLBACK_IMAGE;
                      }}
                    />
                    <div className="space-y-2 text-center sm:text-left">
                      <h2 className="text-xl font-bold text-[#F8FAFC]">{webinar.speakerName}</h2>
                      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                        {webinar.speakerRole}
                      </p>
                      <p className="text-sm leading-relaxed text-[#CBD5E1]">{webinar.speakerBio}</p>
                    </div>
                  </div>

                  {webinar.speakerImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                      {webinar.speakerImages.map((imgUrl, idx) => (
                        <div
                          key={`${imgUrl}-${idx}`}
                          className="aspect-video overflow-hidden rounded-xl border border-white/10 bg-[#0D121D]"
                        >
                          <img
                            src={imgUrl}
                            alt={`${webinar.speakerName} exhibit ${idx + 1}`}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = DEFAULT_FALLBACK_IMAGE;
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "qa" && (
                <div className="space-y-6">
                  {user ? (
                    <form
                      onSubmit={handlePostQuestion}
                      className="space-y-3 rounded-2xl border border-white/10 bg-[#0D121D] p-5"
                    >
                      <label className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                        Submit a Strategy Question for Live Q&amp;A
                      </label>
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                          type="text"
                          placeholder="Ask about macro scenarios, risk sizing, or EA news filters..."
                          value={questionText}
                          onChange={(e) => setQuestionText(e.target.value)}
                          disabled={submittingQuestion}
                          className="flex-1 rounded-xl border border-white/10 bg-[#06080D] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#D4AF37]"
                        />
                        <button
                          type="submit"
                          disabled={submittingQuestion || !questionText.trim()}
                          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e] disabled:opacity-50"
                        >
                          {submittingQuestion ? "Submitting..." : "Submit"} <Send className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 text-center">
                      <p className="text-xs text-[#CBD5E1]">
                        Sign in to submit live Q&amp;A questions ahead of the broadcast.
                      </p>
                    </div>
                  )}

                  {webinar.qAndA.length > 0 ? (
                    <div className="space-y-3">
                      {webinar.qAndA.map((qa, idx) => (
                        <div
                          key={`${qa.question}-${idx}`}
                          className="rounded-2xl border border-white/10 bg-[#0D121D] p-5"
                        >
                          <div className="mb-2 flex items-start justify-between gap-3">
                            <h3 className="text-sm font-bold text-[#F8FAFC]">
                              <span className="mr-2 font-mono text-[#D4AF37]">Q.</span>
                              {qa.question}
                            </h3>
                          </div>
                          <p className="text-sm leading-relaxed text-[#CBD5E1]">
                            <span className="mr-2 font-mono font-bold text-[#10B981]">A.</span>
                            {qa.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/10 bg-[#0D121D]/50 py-10 text-center">
                      <p className="text-xs text-slate-400">
                        No attendee questions submitted yet for this briefing.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 Cols: Registration Card */}
          <aside id="registration-card" className="lg:col-span-4">
            <div className="sticky top-24 space-y-5 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-6 shadow-2xl">
              {isUpcoming && <WebinarCountdown dateTime={webinar.dateTime} />}

              <div className="space-y-2 rounded-xl border border-white/10 bg-[#06080D]/60 p-4 font-mono text-xs tabular-nums">
                <div className="flex items-center justify-between text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" /> Date
                  </span>
                  <span>
                    {new Date(webinar.dateTime).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-[#38BDF8]" /> Time
                  </span>
                  <span>
                    {new Date(webinar.dateTime).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <Users className="h-3.5 w-3.5 text-[#10B981]" /> Capacity
                  </span>
                  <span>
                    {realRegCount} / {webinar.maxAttendees}
                  </span>
                </div>
              </div>

              {isUpcoming ? (
                !isRegistered ? (
                  <form onSubmit={handleInlineRegister} className="space-y-4">
                    <div>
                      <span className="inline-block rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#10B981]">
                        Free Registration Open
                      </span>
                      <h2 className="mt-2 text-lg font-bold text-[#F8FAFC]">Reserve Your Seat</h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                        Receive the calendar invite and live desk stream link prior to broadcast.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          required
                          placeholder="Alex Morgan"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-[#06080D] py-2.5 pr-4 pl-10 text-sm text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="email"
                          required
                          placeholder="name@domain.com"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-[#06080D] py-2.5 pr-4 pl-10 text-sm text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Telegram Handle (Optional)
                      </label>
                      <div className="relative">
                        <MessageSquare className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          placeholder="@handle"
                          value={regTelegram}
                          onChange={(e) => setRegTelegram(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-[#06080D] py-2.5 pr-4 pl-10 text-sm text-[#F8FAFC] placeholder-slate-500 outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Primary Market Focus
                      </label>
                      <select
                        value={regSegment}
                        onChange={(e) =>
                          setRegSegment(
                            e.target.value as "forex" | "crypto" | "indices" | "algo" | "ib"
                          )
                        }
                        className="w-full rounded-xl border border-white/10 bg-[#06080D] px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D4AF37]"
                      >
                        <option value="forex">G10 Forex &amp; Spot Gold</option>
                        <option value="algo">MQL5 / Automated Risk Systems</option>
                        <option value="indices">Global Equity Indices</option>
                        <option value="crypto">Digital Assets</option>
                        <option value="ib">Broker / IB Partnership Desk</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={registering}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-[#06080D] shadow-lg shadow-[#D4AF37]/20 transition hover:bg-[#e6c86e] disabled:opacity-50"
                    >
                      {registering ? "Confirming Seat..." : "Confirm Webinar Seat"}
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-5 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#10B981]/20 text-[#10B981]">
                      <Check className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-bold text-[#F8FAFC]">Seat Confirmed</h3>
                    <p className="text-xs leading-relaxed text-[#CBD5E1]">
                      Your registration has been recorded
                      {confirmationId ? ` (${confirmationId})` : ""}. Watch your inbox for the broadcast join link.
                    </p>
                    {isLive && webinar.streamingUrl && (
                      <a
                        href={webinar.streamingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] py-2.5 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e]"
                      >
                        <Play className="h-4 w-4 fill-current" /> Join Live Stream
                      </a>
                    )}
                  </div>
                )
              ) : (
                <div className="space-y-3 text-center">
                  <span className="inline-block rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    Session Concluded
                  </span>
                  <h3 className="text-base font-bold text-[#F8FAFC]">Archived Replay</h3>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    This broadcast has concluded. Access the recording directly on the stage player.
                  </p>
                </div>
              )}

              <p className="border-t border-white/10 pt-3 text-[11px] leading-relaxed text-slate-400">
                IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default WebinarDetail;
