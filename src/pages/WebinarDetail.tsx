import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Mail,
  MessageSquare,
  Play,
  Send,
  Share2,
  ShieldCheck,
  Star,
  TrendingUp,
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
import { AdBanner } from "../components/ui/AdBanner";
import { getAttribution } from "../lib/attribution";
import { resolveApiUrl } from "../lib/installApiBase";
import { trackConversion } from "../lib/tracking";
import { pickHqCategoryPhoto } from "../utils/hqEditorialPhotos";
import { QA } from "../types";

const DEFAULT_FALLBACK_IMAGE = pickHqCategoryPhoto("central_banks", "Institutional Desk Briefing", undefined, 1400, "webp");
const DEFAULT_WEBINAR_COVER = pickHqCategoryPhoto("macro", "Sunday Institutional Breakdown", undefined, 1400, "webp");
const DEFAULT_SPONSOR_LOGO = "/assets/images/categories/forex-currencies.svg";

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
  sponsorLogoUrl: string;
  sponsorBannerUrl?: string;
  sponsorLogos: string[];
  sponsorAdvantages: string[];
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
    readString(raw, ["sponsor_broker_name", "sponsor_brand_name", "co_brand_name"]) ||
    (meta ? readString(meta, ["partner_name", "co_brand_name", "sponsor_brand_name"]) : "") ||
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
  const rawPrimaryLogo =
    readString(raw, [
      "sponsor_logo",
      "sponsor_logo_url",
      "brand_logo_url",
      "sponsor_banner_url",
      "banner_image_url",
    ]) ||
    (meta
      ? readString(meta, ["sponsor_logo", "sponsor_logo_url", "brand_logo_url", "sponsor_banner_url"])
      : "");
  if (rawPrimaryLogo) pushLogo(rawPrimaryLogo);

  const rawBrandLogo = readString(raw, ["brand_logo_url", "sponsor_banner_url", "banner_image_url"]);
  if (rawBrandLogo) pushLogo(rawBrandLogo);

  const sponsorLogoUrl = resolveSafeAsset(
    rawPrimaryLogo || sponsorLogos[0] || "",
    DEFAULT_SPONSOR_LOGO
  );
  const sponsorBannerUrl =
    resolveSafeAsset(readString(raw, ["sponsor_banner_url", "banner_image_url"]), "") || undefined;

  const customAdvantages =
    (meta ? readStringArray(meta, ["sponsor_advantages"]) : []).length > 0
      ? readStringArray(meta as Record<string, unknown>, ["sponsor_advantages"])
      : adv
        ? readStringArray(adv, ["sponsor_advantages"])
        : [];
  const sponsorAdvantages =
    customAdvantages.length > 0
      ? customAdvantages
      : [
          "Tier-1 multi-regulated execution counterparties with segregated client account frameworks.",
          "Raw ECN spread schedules engineered for G10 FX, Spot Gold (XAU/USD), and systematic flows.",
          "Transparent Master-IB volume rebate tiers and pre-session liquidity support.",
        ];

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
    sponsorLogoUrl,
    sponsorBannerUrl,
    sponsorLogos,
    sponsorAdvantages,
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
      <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 p-4 text-center [[data-theme=pearl]_&]:border-emerald-700/25 [[data-theme=pearl]_&]:bg-emerald-50">
        <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]">
          Session Window Open
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-white/12 bg-[#06080D] p-4 sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
      <span className="block text-center font-mono text-xs font-semibold uppercase tracking-widest text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
        Countdown to Briefing
      </span>
      <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
        {[
          { label: "Days", value: timeLeft.days },
          { label: "Hours", value: timeLeft.hours },
          { label: "Mins", value: timeLeft.minutes },
          { label: "Secs", value: timeLeft.seconds },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-white/12 bg-[#0D121D] px-2 py-2.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-xs"
          >
            <div className="font-mono text-lg font-bold leading-none text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
              {String(item.value).padStart(2, "0")}
            </div>
            <div className="mt-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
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
      <div className="flex min-h-screen items-center justify-center bg-[#06080D] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <div className="space-y-4 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
            Loading Webinar Briefing...
          </p>
        </div>
      </div>
    );
  }

  if (!webinar) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06080D] px-4 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <div className="max-w-md space-y-5 text-center">
          <h1 className="text-2xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            Webinar Session Not Found
          </h1>
          <p className="text-sm leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
            This session may have moved or concluded. Browse active weekend briefings on the webinars schedule.
          </p>
          <Link
            to="/webinars"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#e6c86e]"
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

  const primarySponsor = sponsors[0];
  const sponsorDisplayName =
    webinar.sponsorBrokerName ||
    primarySponsor?.name ||
    "IFXTrades Institutional Partners";
  const primarySponsorLogo =
    webinar.sponsorLogoUrl !== DEFAULT_SPONSOR_LOGO
      ? webinar.sponsorLogoUrl
      : primarySponsor?.logo_url
        ? resolveSafeAsset(primarySponsor.logo_url, DEFAULT_SPONSOR_LOGO)
        : DEFAULT_SPONSOR_LOGO;
  const extraSponsorLogos = webinar.sponsorLogos.filter((logo) => logo !== primarySponsorLogo);
  const capacityRatio =
    webinar.maxAttendees > 0
      ? Math.min(100, Math.max(4, Math.round((realRegCount / webinar.maxAttendees) * 100)))
      : 0;

  const partnerAdvantages = [
    {
      title: "Tier-1 Regulated Venues",
      detail: webinar.sponsorAdvantages[0],
      icon: ShieldCheck,
      accent: "text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]",
    },
    {
      title: "Raw ECN Liquidity",
      detail: webinar.sponsorAdvantages[1] || "Institutional spread schedules for FX, Spot Gold & MQL5 execution.",
      icon: TrendingUp,
      accent: "text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]",
    },
    {
      title: "Master-IB Rebate Terms",
      detail: webinar.sponsorAdvantages[2] || "Transparent volume rebate tiers aligned with risk guardrails.",
      icon: Award,
      accent: "text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]",
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#06080D] pt-0 pb-24 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
      <PageMeta
        title={`${webinar.title} | IFXTrades Webinars`}
        description={webinar.description.slice(0, 155)}
        path={`/webinars/${id}`}
        type="article"
      />

      {/* Sticky Sub-Header Bar */}
      <div className="border-b border-white/10 bg-[#0D121D]/95 py-5 sm:py-6 backdrop-blur-md [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white/95">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="flex items-start gap-3.5 sm:items-center">
            <Link
              to="/webinars"
              aria-label="Back to webinars schedule"
              className="shrink-0 rounded-xl border border-white/15 bg-[#06080D] p-2.5 text-[#E2E8F0] transition hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-0.5 font-mono text-xs font-bold uppercase tracking-wider ${
                    webinar.status === "live"
                      ? "bg-rose-600 text-white"
                      : webinar.status === "past"
                        ? "border border-white/20 bg-white/10 text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-700"
                        : "bg-[#D4AF37] text-[#05070B]"
                  }`}
                >
                  {webinar.cadenceBadge}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-3 py-0.5 font-mono text-xs font-semibold text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/30 [[data-theme=pearl]_&]:bg-[#9A6F0C]/10 [[data-theme=pearl]_&]:text-[#7C5806]">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" /> {sponsorDisplayName}
                </span>
              </div>
              <h1 className="text-xl font-bold leading-snug tracking-tight text-[#F8FAFC] sm:text-2xl lg:text-[28px] [[data-theme=pearl]_&]:text-slate-900">
                {webinar.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 md:justify-end">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#06080D]/80 px-3.5 py-2 font-mono text-xs font-semibold tabular-nums text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700">
              <Users className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
              <span>{realRegCount} Registered</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              title="Copy session link"
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] transition hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
        {/* CRM-Managed Broker & Webinar Promotion Banners */}
        <div className="space-y-4">
          <BrokerSponsorSlot placement="webinar_sponsor_banner" />
          <AdBanner placement="webinars" />
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left 8 Cols: Stage, Session Sponsor Showcase, Tabs */}
          <div className="space-y-8 lg:col-span-8">
            {/* Video / Cover Stage */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="relative aspect-video overflow-hidden rounded-2xl border border-white/12 bg-[#0D121D] shadow-2xl [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-900"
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
                        <span className="inline-block rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3.5 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                          Session Replay Available
                        </span>
                        <h2 className="text-2xl font-bold text-[#F8FAFC]">
                          Archived Desk Recording
                        </h2>
                        <p className="text-sm leading-relaxed text-[#E2E8F0]">
                          Review the full market structure walkthrough and Q&amp;A transcript from this session.
                        </p>
                        {webinar.recordingUrl ? (
                          <button
                            type="button"
                            onClick={() => globalThis.open(webinar.recordingUrl, "_blank")}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#e6c86e]"
                          >
                            <Play className="h-4 w-4 fill-current" /> Watch Recording
                          </button>
                        ) : (
                          <p className="font-mono text-xs font-semibold text-[#E6C25A]">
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

            {/* Session Sponsor & Regulated Partner Showcase Card */}
            <section
              aria-label="Session Sponsor and Regulated Partner Showcase"
              className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-br from-[#0E1422] via-[#0B101B] to-[#080C15] p-6 sm:p-7 shadow-xl [[data-theme=pearl]_&]:border-[#9A6F0C]/25 [[data-theme=pearl]_&]:from-white [[data-theme=pearl]_&]:via-white [[data-theme=pearl]_&]:to-[#F8FAFC] [[data-theme=pearl]_&]:shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
            >
              <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  {/* Crisp bg-white Logo Badge */}
                  <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm">
                    <img
                      src={primarySponsorLogo}
                      alt={`${sponsorDisplayName} logo`}
                      className="max-h-full max-w-full object-contain"
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.onerror = null;
                        target.src = DEFAULT_SPONSOR_LOGO;
                      }}
                    />
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/30 [[data-theme=pearl]_&]:bg-[#9A6F0C]/10 [[data-theme=pearl]_&]:text-[#7C5806]">
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Session Sponsor &amp; Regulated Partner
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-2.5 py-1 font-mono text-xs font-semibold text-[#34D399] [[data-theme=pearl]_&]:border-emerald-700/25 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Vetted Counterparty
                      </span>
                    </div>

                    <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl [[data-theme=pearl]_&]:text-slate-900">
                      {sponsorDisplayName}
                    </h2>

                    <p className="max-w-2xl text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                      This institutional briefing is backed by vetted multi-regulated execution partners supporting transparent ECN market access, prop-grade risk compliance, and Master-IB desk terms.
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row md:flex-col">
                  <Link
                    to="/partners"
                    className="fi-btn-gold inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#05070B] shadow-md shadow-[#D4AF37]/20 transition hover:bg-[#E6C25A]"
                  >
                    <span>Explore Vetted Partner Terms</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>

                  {webinar.ctaUrl && webinar.ctaLabel && webinar.ctaUrl !== "/partners" && (
                    <a
                      href={webinar.ctaUrl}
                      target={webinar.ctaUrl.startsWith("http") ? "_blank" : undefined}
                      rel={webinar.ctaUrl.startsWith("http") ? "noopener noreferrer sponsored" : undefined}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-4 py-2 text-xs font-semibold text-[#E2E8F0] transition hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800"
                    >
                      <span>{webinar.ctaLabel}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              {/* Partner Execution Advantages */}
              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-3 [[data-theme=pearl]_&]:border-slate-200">
                {partnerAdvantages.map((adv) => {
                  const AdvIcon = adv.icon;
                  return (
                    <div
                      key={adv.title}
                      className="rounded-xl border border-white/10 bg-[#06080D]/80 p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                    >
                      <div className={`mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${adv.accent}`}>
                        <AdvIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{adv.title}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                        {adv.detail}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Co-Sponsor Badges Strip (when additional sponsors are attached) */}
              {(sponsors.length > 0 || extraSponsorLogos.length > 0) && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 [[data-theme=pearl]_&]:border-slate-200">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                    Supporting Partner Network
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {extraSponsorLogos.map((logo, idx) => (
                      <div
                        key={`${logo}-${idx}`}
                        className="flex h-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white px-3.5 py-1.5 shadow-xs"
                      >
                        <img
                          src={logo}
                          alt={`${sponsorDisplayName} partner badge ${idx + 1}`}
                          className="h-6 w-auto max-w-[130px] object-contain"
                          onError={(e) => {
                            const target = e.currentTarget;
                            target.onerror = null;
                            target.src = DEFAULT_SPONSOR_LOGO;
                          }}
                        />
                      </div>
                    ))}
                    {sponsors.map((sp) => (
                      <a
                        key={sp.id}
                        href={sp.website_url || "/partners"}
                        target={sp.website_url ? "_blank" : undefined}
                        rel={sp.website_url ? "noopener noreferrer sponsored" : undefined}
                        className="inline-flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#06080D] px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white p-1">
                          <img
                            src={sp.logo_url ? resolveSafeAsset(sp.logo_url, DEFAULT_SPONSOR_LOGO) : DEFAULT_SPONSOR_LOGO}
                            alt={`${sp.name} logo`}
                            className="max-h-full max-w-full object-contain"
                            onError={(e) => {
                              const target = e.currentTarget;
                              target.onerror = null;
                              target.src = DEFAULT_SPONSOR_LOGO;
                            }}
                          />
                        </span>
                        <span>{sp.name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Tabs: Overview, Speaker, Q&A */}
            <div className="space-y-6">
              <div
                className="flex gap-2 border-b border-white/12 [[data-theme=pearl]_&]:border-slate-200"
                role="tablist"
              >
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
                      className={`relative cursor-pointer px-5 py-3.5 text-xs font-bold uppercase tracking-wider transition sm:text-sm ${
                        isActive
                          ? "text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                          : "text-[#CBD5E1] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                      {isActive && (
                        <motion.div
                          layoutId="activeTabDetail"
                          className="absolute right-0 bottom-0 left-0 h-[2.5px] bg-[#D4AF37] [[data-theme=pearl]_&]:bg-[#9A6F0C]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-white/12 bg-[#0D121D] p-6 sm:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
                    <span className="mb-1.5 block font-mono text-xs font-semibold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                      Institutional Briefing Scope
                    </span>
                    <h2 className="mb-3 text-lg font-bold text-[#F8FAFC] sm:text-xl [[data-theme=pearl]_&]:text-slate-900">
                      Session Briefing
                    </h2>
                    <p className="text-sm leading-relaxed text-[#E2E8F0] sm:text-base [[data-theme=pearl]_&]:text-slate-700">
                      {webinar.description}
                    </p>
                    {webinar.aboutContent && webinar.aboutContent !== webinar.description && (
                      <p className="mt-5 whitespace-pre-line border-t border-white/10 pt-5 text-sm leading-relaxed text-[#CBD5E1] sm:text-base [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-700">
                        {webinar.aboutContent}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="rounded-2xl border border-white/12 bg-[#0D121D] p-6 sm:p-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
                      <h3 className="mb-4 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        <Star className="h-4 w-4 shrink-0" aria-hidden="true" /> Core Curriculum
                      </h3>
                      <ul className="space-y-3.5">
                        {webinar.learningPoints.map((pt, i) => (
                          <li
                            key={`pt-${i}`}
                            className="flex items-start gap-3 text-sm leading-relaxed text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700"
                          >
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]"
                              aria-hidden="true"
                            />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#0D121D] p-6 sm:p-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
                      <div>
                        <h3 className="mb-3 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> Educational Compliance
                        </h3>
                        <p className="text-sm leading-relaxed text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700">
                          All live briefings focus strictly on macro liquidity frameworks, transparent white-box MQL5/Python engineering, and risk containment (&lt;4.5% drawdown thresholds). Zero client custody or managed-fund claims.
                        </p>
                      </div>
                      <div className="mt-5 border-t border-white/10 pt-3.5 font-mono text-xs font-semibold text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                        IFXTrades Market Desk · Est. 2018
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "speaker" && (
                <div className="space-y-6">
                  <div className="flex flex-col items-center gap-6 rounded-2xl border border-white/12 bg-[#0D121D] p-6 sm:flex-row sm:items-start sm:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
                    <img
                      src={webinar.speakerPortraitUrl}
                      alt={webinar.speakerName}
                      className="h-24 w-24 shrink-0 rounded-2xl border border-[#D4AF37]/30 object-cover shadow-md [[data-theme=pearl]_&]:border-slate-200"
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.onerror = null;
                        target.src = DEFAULT_FALLBACK_IMAGE;
                      }}
                    />
                    <div className="space-y-2.5 text-center sm:text-left">
                      <span className="inline-block font-mono text-xs font-semibold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                        Presenting Institutional Desk
                      </span>
                      <h2 className="text-xl font-bold text-[#F8FAFC] sm:text-2xl [[data-theme=pearl]_&]:text-slate-900">
                        {webinar.speakerName}
                      </h2>
                      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        {webinar.speakerRole}
                      </p>
                      <p className="text-sm leading-relaxed text-[#E2E8F0] sm:text-base [[data-theme=pearl]_&]:text-slate-700">
                        {webinar.speakerBio}
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 pt-2 sm:justify-start">
                        {["Est. 2018", "White-Box Research", "Zero Client Custody"].map((badge) => (
                          <span
                            key={badge}
                            className="rounded-lg border border-white/12 bg-[#06080D] px-3 py-1 font-mono text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
                          >
                            {badge}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {webinar.coHosts.length > 0 && (
                    <div className="rounded-2xl border border-white/12 bg-[#0D121D] p-6 sm:p-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
                      <h3 className="mb-4 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        Co-Host &amp; Supporting Desks
                      </h3>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {webinar.coHosts.map((host, idx) => (
                          <div
                            key={`${host.name}-${idx}`}
                            className="rounded-xl border border-white/10 bg-[#06080D] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                          >
                            <div className="text-sm font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                              {host.name}
                            </div>
                            <div className="mt-0.5 text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                              {host.role}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {webinar.speakerImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                      {webinar.speakerImages.map((imgUrl, idx) => (
                        <div
                          key={`${imgUrl}-${idx}`}
                          className="aspect-video overflow-hidden rounded-xl border border-white/12 bg-[#0D121D] [[data-theme=pearl]_&]:border-slate-200"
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
                      className="space-y-3.5 rounded-2xl border border-white/12 bg-[#0D121D] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm"
                    >
                      <label
                        htmlFor="webinar-qa-input"
                        className="block font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                      >
                        Submit a Strategy Question for Live Q&amp;A
                      </label>
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                          id="webinar-qa-input"
                          type="text"
                          placeholder="Ask about macro scenarios, risk sizing, or EA news filters..."
                          value={questionText}
                          onChange={(e) => setQuestionText(e.target.value)}
                          disabled={submittingQuestion}
                          className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#06080D] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder:text-slate-400 outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                        />
                        <button
                          type="submit"
                          disabled={submittingQuestion || !questionText.trim()}
                          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#e6c86e] disabled:opacity-50"
                        >
                          {submittingQuestion ? "Submitting..." : "Submit"} <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="rounded-2xl border border-white/12 bg-[#0D121D] p-6 text-center [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm">
                      <p className="text-sm font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                        Sign in to submit live Q&amp;A questions ahead of the broadcast.
                      </p>
                    </div>
                  )}

                  {webinar.qAndA.length > 0 ? (
                    <div className="space-y-4">
                      {webinar.qAndA.map((qa, idx) => (
                        <div
                          key={`${qa.question}-${idx}`}
                          className="rounded-2xl border border-white/12 bg-[#0D121D] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm"
                        >
                          <div className="mb-2.5 flex items-start justify-between gap-3">
                            <h3 className="text-sm font-bold text-[#F8FAFC] sm:text-base [[data-theme=pearl]_&]:text-slate-900">
                              <span className="mr-2 font-mono text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">Q.</span>
                              {qa.question}
                            </h3>
                          </div>
                          <p className="text-sm leading-relaxed text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700">
                            <span className="mr-2 font-mono font-bold text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]">A.</span>
                            {qa.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-[#0D121D]/60 py-10 text-center [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white">
                      <p className="text-sm font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                        No attendee questions submitted yet for this briefing.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 Cols: Reserve Your Seat Panel */}
          <aside id="registration-card" className="lg:col-span-4">
            <div className="sticky top-24 space-y-5 rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-6 sm:p-7 shadow-2xl [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[0_14px_36px_rgba(15,23,42,0.08)]">
              {isUpcoming && <WebinarCountdown dateTime={webinar.dateTime} />}

              <div className="space-y-3 rounded-xl border border-white/12 bg-[#06080D]/80 p-4 sm:p-5 font-mono text-xs tabular-nums [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                <div className="flex items-center justify-between text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  <span className="inline-flex items-center gap-2 font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                    <Calendar className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" /> Date
                  </span>
                  <span className="font-semibold">
                    {new Date(webinar.dateTime).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  <span className="inline-flex items-center gap-2 font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                    <Clock className="h-4 w-4 text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]" aria-hidden="true" /> Time
                  </span>
                  <span className="font-semibold">
                    {new Date(webinar.dateTime).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="space-y-2 border-t border-white/10 pt-2.5 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="flex items-center justify-between text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    <span className="inline-flex items-center gap-2 font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                      <Users className="h-4 w-4 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" aria-hidden="true" /> Seat Allocation
                    </span>
                    <span className="font-semibold">
                      {realRegCount} / {webinar.maxAttendees}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10 [[data-theme=pearl]_&]:bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#D4AF37]"
                      style={{ width: `${capacityRatio}%` }}
                    />
                  </div>
                </div>
              </div>

              {isUpcoming ? (
                !isRegistered ? (
                  <form onSubmit={handleInlineRegister} className="space-y-4">
                    <div className="space-y-1.5">
                      <span className="inline-block rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#34D399] [[data-theme=pearl]_&]:border-emerald-700/25 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]">
                        Free Registration Open
                      </span>
                      <h2 className="pt-1 text-xl font-bold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        Reserve Your Seat
                      </h2>
                      <p className="text-sm leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                        Receive the calendar invite and live desk stream link prior to broadcast.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="detail-reg-name"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Full Name
                      </label>
                      <div className="relative">
                        <User
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                          aria-hidden="true"
                        />
                        <input
                          id="detail-reg-name"
                          type="text"
                          required
                          placeholder="Alex Morgan"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#06080D] py-2.5 pr-4 pl-10 text-sm text-[#F8FAFC] placeholder:text-slate-400 outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/20 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="detail-reg-email"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                          aria-hidden="true"
                        />
                        <input
                          id="detail-reg-email"
                          type="email"
                          required
                          placeholder="name@domain.com"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#06080D] py-2.5 pr-4 pl-10 text-sm text-[#F8FAFC] placeholder:text-slate-400 outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/20 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="detail-reg-telegram"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Telegram Handle (Optional)
                      </label>
                      <div className="relative">
                        <MessageSquare
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                          aria-hidden="true"
                        />
                        <input
                          id="detail-reg-telegram"
                          type="text"
                          placeholder="@handle"
                          value={regTelegram}
                          onChange={(e) => setRegTelegram(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#06080D] py-2.5 pr-4 pl-10 text-sm text-[#F8FAFC] placeholder:text-slate-400 outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/20 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="detail-reg-segment"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Primary Market Focus
                      </label>
                      <select
                        id="detail-reg-segment"
                        value={regSegment}
                        onChange={(e) =>
                          setRegSegment(
                            e.target.value as "forex" | "crypto" | "indices" | "algo" | "ib"
                          )
                        }
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/20 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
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
                      className="fi-btn-gold flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] py-3 text-xs font-bold uppercase tracking-wider text-[#05070B] shadow-lg shadow-[#D4AF37]/20 transition hover:bg-[#e6c86e] disabled:opacity-50"
                    >
                      {registering ? "Confirming Seat..." : "Confirm Free Webinar Seat"}
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4 rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 p-6 text-center [[data-theme=pearl]_&]:border-emerald-700/25 [[data-theme=pearl]_&]:bg-emerald-50">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#10B981]/20 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]">
                      <Check className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Seat Confirmed
                    </h3>
                    <p className="text-sm leading-relaxed text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-700">
                      Your registration has been recorded
                      {confirmationId ? ` (${confirmationId})` : ""}. Watch your inbox for the broadcast join link.
                    </p>
                    {isLive && webinar.streamingUrl && (
                      <a
                        href={webinar.streamingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] py-2.5 text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#e6c86e]"
                      >
                        <Play className="h-4 w-4 fill-current" /> Join Live Stream
                      </a>
                    )}
                  </div>
                )
              ) : (
                <div className="space-y-3 rounded-xl border border-white/10 bg-[#06080D]/60 p-5 text-center [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <span className="inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
                    Session Concluded
                  </span>
                  <h3 className="text-lg font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Archived Replay
                  </h3>
                  <p className="text-sm leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                    This broadcast has concluded. Access the recording directly on the stage player.
                  </p>
                </div>
              )}

              <p className="border-t border-white/12 pt-4 text-xs leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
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
