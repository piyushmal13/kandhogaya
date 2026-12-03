import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

export type SponsorPlacement = | "top_liquidity_bar" | "news_feed_inline" | "news_sidebar_rail" | "news_article_inline" | "blog_inline_sponsor" | "blog_sidebar_sponsor" | "webinar_sponsor_banner" | "journal_sidebar_card" | "calendar_banner" | "verified_brokers_directory";

export type SponsorSlotVariant = "bar" | "card" | "inline";

export interface BrokerSponsorSlotProps {
  placement: SponsorPlacement;
  category?: string;
  variant?: SponsorSlotVariant;
  className?: string;
}

export interface SponsorSlotData {
  id: string;
  placement: string;
  sponsor_slug: string;
  brand_name: string;
  badge_text: string;
  headline: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  regulator_tag: string;
  spread_benchmark: string;
  logo_url?: string | null;
  banner_desktop_url?: string | null;
  banner_mobile_url?: string | null;
  utm_campaign?: string | null;
  category?: string | null;
}

export const FALLBACK_BY_PLACEMENT: Record<SponsorPlacement, SponsorSlotData> = {
  top_liquidity_bar: {
    id: "slot_top_vantage",
    placement: "top_liquidity_bar",
    sponsor_slug: "ifx-partner-desk",
    brand_name: "Institutional Partner Desk",
    badge_text: "SPONSORED SLOT",
    headline: "CRM-Controlled Execution Partner Banner & Live Briefing Access",
    offer_copy: "Configure campaign sponsorships, partner routing, or webinar promotions from /crm.",
    cta_label: "Explore Partners",
    cta_url: "/partners",
    regulator_tag: "VETTED PARTNER",
    spread_benchmark: "Institutional Tier",
    logo_url: "/vantage.svg",
  },
  news_feed_inline: {
    id: "slot_news_feed_pepperstone",
    placement: "news_feed_inline",
    sponsor_slug: "ifx-tradebook-pro",
    brand_name: "IFX Tradebook Pro",
    badge_text: "FEATURED INFRASTRUCTURE",
    headline: "Automated MT5 Read-Only Execution Diary & Prop Drawdown Guard",
    offer_copy: "Track killzone leakage, MAE/MFE optimization, and structured session debriefs at $10/mo.",
    cta_label: "Open Tradebook Pro",
    cta_url: "/journal",
    regulator_tag: "ZERO CUSTODY",
    spread_benchmark: "MT5 + CSV + EA",
    logo_url: "/pepperstone.svg",
  },
  news_sidebar_rail: {
    id: "slot_news_rail_icmarkets",
    placement: "news_sidebar_rail",
    sponsor_slug: "ifx-live-webinars",
    brand_name: "Institutional Webinars",
    badge_text: "LIVE BRIEFINGS",
    headline: "Weekly Macro Positioning & Algo Risk Breakdowns",
    offer_copy: "Register in one click for scheduled central bank event breakdowns and Q&A.",
    cta_label: "View Webinars",
    cta_url: "/webinars",
    regulator_tag: "FREE ACCESS",
    spread_benchmark: "Weekly Live Desk",
    logo_url: "/icmarkets.svg",
  },
  news_article_inline: {
    id: "slot_news_article_vantage",
    placement: "news_article_inline",
    sponsor_slug: "ifx-calculators-suite",
    brand_name: "Precision Risk Sizers",
    badge_text: "DESK TOOLING",
    headline: "Size XAUUSD, EURUSD & Crypto Perps Before High-Impact Releases",
    offer_copy: "Verify exact lot sizes and prop-firm drawdown caps before execution.",
    cta_label: "Open Risk Calculators",
    cta_url: "/calculators",
    regulator_tag: "INSTANT MATH",
    spread_benchmark: "10 Quant Modules",
    logo_url: "/vantage.svg",
  },
  blog_inline_sponsor: {
    id: "slot_blog_icmarkets",
    placement: "blog_inline_sponsor",
    sponsor_slug: "ifx-custom-algos",
    brand_name: "Bespoke Algo Desk",
    badge_text: "WHITE-BOX CODE",
    headline: "Custom MQL4, MQL5, Python & Pine Execution Algorithms",
    offer_copy: "Transparent rule specification with full source-code handover and prop-firm filters.",
    cta_label: "Request Algo Audit",
    cta_url: "/algorithms",
    regulator_tag: "SOURCE OWNERSHIP",
    spread_benchmark: "Fixed Scope Spec",
    logo_url: "/icmarkets.svg",
  },
  blog_sidebar_sponsor: {
    id: "slot_blog_sidebar_exness",
    placement: "blog_sidebar_sponsor",
    sponsor_slug: "ifx-academy-curriculum",
    brand_name: "Quant Academy",
    badge_text: "FREE TRACK 01",
    headline: "Sequential Playbooks on Market Structure & Prop Compliance",
    offer_copy: "Master institutional liquidity sweeps, bond yields, and execution discipline.",
    cta_label: "Start Academy",
    cta_url: "/academy",
    regulator_tag: "5 STRUCTURED TRACKS",
    spread_benchmark: "Free Foundation",
    logo_url: "/exness.svg",
  },
  webinar_sponsor_banner: {
    id: "slot_webinar_vantage",
    placement: "webinar_sponsor_banner",
    sponsor_slug: "ifx-partner-webinar",
    brand_name: "Institutional Session Desk",
    badge_text: "SESSION PARTNER",
    headline: "Sponsored Live Market Briefings & Macro Strategy Workshops",
    offer_copy: "Co-hosted educational webinars covering central bank rate cycles and risk architecture.",
    cta_label: "Explore Partnerships",
    cta_url: "/partners",
    regulator_tag: "SPONSORED",
    spread_benchmark: "Live + Replay",
    logo_url: "/vantage.svg",
  },
  journal_sidebar_card: {
    id: "slot_journal_pepperstone",
    placement: "journal_sidebar_card",
    sponsor_slug: "ifx-risk-auditor",
    brand_name: "Strategy Risk Auditor",
    badge_text: "FREE CODE CHECK",
    headline: "Scan Existing EAs or Scripts Before Syncing Live Capital",
    offer_copy: "Detect missing stop-losses, martingale sizing traps, and CPI slippage exposure.",
    cta_label: "Audit Strategy Code",
    cta_url: "/auditor",
    regulator_tag: "STATIC + RULE CHECK",
    spread_benchmark: "Instant Risk Score",
    logo_url: "/pepperstone.svg",
  },
  calendar_banner: {
    id: "slot_calendar_icmarkets",
    placement: "calendar_banner",
    sponsor_slug: "ifx-pro-alerts",
    brand_name: "Macro Catalyst Alerts",
    badge_text: "EVENT GATE",
    headline: "Receive Direct Pre-Event Warnings 15 Minutes Before CPI & FOMC",
    offer_copy: "Protect active prop and personal accounts with scheduled economic release notices.",
    cta_label: "Unlock Tradebook Alerts",
    cta_url: "/journal",
    regulator_tag: "CPI · FOMC · NFP",
    spread_benchmark: "Live Countdown",
    logo_url: "/icmarkets.svg",
  },
  verified_brokers_directory: {
    id: "slot_directory_vantage",
    placement: "verified_brokers_directory",
    sponsor_slug: "ifx-partner-program",
    brand_name: "IFX Partner Network",
    badge_text: "B2B INFRASTRUCTURE",
    headline: "Institutional Liquidity & Sponsored Webinar Partnerships",
    offer_copy: "Verified sponsorship placements managed end-to-end inside the IFXTrades CRM.",
    cta_label: "View Partner Program",
    cta_url: "/partners",
    regulator_tag: "B2B DESK",
    spread_benchmark: "Global Distribution",
    logo_url: "/vantage.svg",
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOptionalString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

function isSafeMediaUrl(raw?: string | null): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith("/");
}

function sanitizeCtaUrl(raw?: string | null): string {
  if (!raw) return "/partners";
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "/partners";
}

function buildOutboundSponsoredUrl(
  rawUrl: string,
  placement: SponsorPlacement,
  utmCampaign: string | null | undefined,
  sponsorSlug: string
): string {
  const safeUrl = sanitizeCtaUrl(rawUrl);
  if (!/^https?:\/\//i.test(safeUrl)) {
    // Internal app route, attach query params
    try {
      const parsed = new URL(safeUrl, "https://www.ifxtrades.com");
      if (!parsed.searchParams.has("utm_source")) parsed.searchParams.set("utm_source", "ifxtrades");
      if (!parsed.searchParams.has("utm_medium")) parsed.searchParams.set("utm_medium", placement);
      if (!parsed.searchParams.has("utm_campaign")) parsed.searchParams.set("utm_campaign", utmCampaign || sponsorSlug);
      return `${parsed.pathname}${parsed.search}`;
    } catch {
      return safeUrl;
    }
  }

  try {
    const parsed = new URL(safeUrl);
    if (!parsed.searchParams.has("utm_source")) {
      parsed.searchParams.set("utm_source", "ifxtrades");
    }
    if (!parsed.searchParams.has("utm_medium")) {
      parsed.searchParams.set("utm_medium", placement);
    }
    if (!parsed.searchParams.has("utm_campaign")) {
      parsed.searchParams.set(
        "utm_campaign",
        (utmCampaign && utmCampaign.trim()) || sponsorSlug || placement
      );
    }
    return parsed.toString();
  } catch {
    return safeUrl;
  }
}

function sanitizeComplianceCopy(input: string): string {
  return input
    .replace(/\b(?:equinix|sub-?\s*\d+ms|ny4\s*\/?\s*ld4|ny4|ld4)\b/gi, "Institutional")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSlotPayload(raw: unknown, placement: SponsorPlacement): SponsorSlotData | null {
  if (!isRecord(raw)) return null;

  const sponsorSlug = readOptionalString(raw, ["sponsor_slug", "sponsorSlug", "slug"]);
  const brandName = readOptionalString(raw, ["brand_name", "brandName", "name"]);
  const rawHeadline = readOptionalString(raw, ["headline", "title"]);
  const ctaLabel = readOptionalString(raw, ["cta_label", "ctaLabel"]);
  const ctaUrl = readOptionalString(raw, ["cta_url", "ctaUrl", "url"]);

  if (!sponsorSlug || !brandName || !rawHeadline || !ctaLabel || !ctaUrl) return null;

  const headline = sanitizeComplianceCopy(rawHeadline);
  const rawOffer = readOptionalString(raw, ["offer_copy", "offerCopy", "description"]) ?? "";

  return {
    id: readOptionalString(raw, ["id"]) ?? sponsorSlug,
    placement: readOptionalString(raw, ["placement"]) ?? placement,
    sponsor_slug: sponsorSlug,
    brand_name: sanitizeComplianceCopy(brandName),
    badge_text: readOptionalString(raw, ["badge_text", "badgeText"]) ?? "SPONSORED",
    headline,
    offer_copy: sanitizeComplianceCopy(rawOffer),
    cta_label: ctaLabel,
    cta_url: sanitizeCtaUrl(ctaUrl),
    regulator_tag: readOptionalString(raw, ["regulator_tag", "regulatorTag"]) ?? "",
    spread_benchmark: readOptionalString(raw, ["spread_benchmark", "spreadBenchmark"]) ?? "",
    logo_url: readOptionalString(raw, ["logo_url", "logoUrl"]),
    banner_desktop_url: readOptionalString(raw, ["banner_desktop_url", "bannerDesktopUrl", "banner_url"]),
    banner_mobile_url: readOptionalString(raw, ["banner_mobile_url", "bannerMobileUrl", "mobile_banner_url"]),
    utm_campaign: readOptionalString(raw, ["utm_campaign", "utmCampaign"]),
    category: readOptionalString(raw, ["category"]),
  };
}

function resolveDefaultVariant(placement: SponsorPlacement): SponsorSlotVariant {
  if (placement === "top_liquidity_bar") return "bar";
  if (
    placement === "news_feed_inline" ||
    placement === "news_article_inline" ||
    placement === "blog_inline_sponsor" ||
    placement === "webinar_sponsor_banner" ||
    placement === "calendar_banner"
  ) {
    return "inline";
  }
  return "card";
}

function sendTelemetry(
  placement: string,
  sponsorSlug: string,
  eventType: "impression" | "click",
  utmCampaign?: string | null
): void {
  try {
    if (typeof window === "undefined" || !window.location?.protocol?.startsWith("http")) {
      return;
    }
    const body = JSON.stringify({
      placement,
      sponsor_slug: sponsorSlug,
      event_type: eventType,
      utm_source: "ifxtrades",
      utm_campaign: utmCampaign || sponsorSlug,
    });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon("/api/ads/telemetry", new Blob([body], { type: "application/json" }));
    } else if (typeof fetch === "function") {
      void Promise.resolve(
        fetch("/api/ads/telemetry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: true,
        })
      ).catch(() => {});
    }
  } catch {
    // Non-blocking
  }
}

const slotResponseCache = new Map<string, { data: SponsorSlotData | null; expiresAt: number }>();
const slotInFlight = new Map<string, Promise<SponsorSlotData | null>>();
const SLOT_CACHE_TTL_MS = 15_000;

export const BrokerSponsorSlot: React.FC<BrokerSponsorSlotProps> = ({
  placement,
  category,
  variant,
  className = "",
}) => {
  const inRouter = useInRouterContext();
  const [slot, setSlot] = useState<SponsorSlotData | null>(null);
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [logoError, setLogoError] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const impressionSentRef = useRef<string>("");

  const activeVariant = variant ?? resolveDefaultVariant(placement);

  useEffect(() => {
    setBannerError(false);
    setLogoError(false);

    if (typeof window === "undefined" || !window.location?.protocol?.startsWith("http")) return;
    let active = true;

    const params = new URLSearchParams({ placement });
    if (category && category.trim().length > 0) params.set("category", category.trim());
    const cacheKey = params.toString();

    const cached = slotResponseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      setSlot(cached.data);
      return;
    }

    let reqPromise = slotInFlight.get(cacheKey);
    if (!reqPromise) {
      reqPromise = fetch(`/api/ads/slots?${cacheKey}`)
        .then((res) => (res && res.ok ? res.json() : null))
        .then((json: unknown) => {
          const normalized =
            isRecord(json) && json.success === true && Array.isArray(json.data) && json.data.length > 0
              ? normalizeSlotPayload(json.data[0], placement)
              : null;
          slotResponseCache.set(cacheKey, { data: normalized, expiresAt: Date.now() + SLOT_CACHE_TTL_MS });
          return normalized;
        })
        .catch(() => null)
        .finally(() => {
          slotInFlight.delete(cacheKey);
        });
      slotInFlight.set(cacheKey, reqPromise);
    }

    reqPromise.then((normalized) => {
      if (active) setSlot(normalized);
    });

    return () => {
      active = false;
    };
  }, [placement, category]);

  // Use API slot if available; otherwise use verified institutional fallback to avoid layout shift (CLS)
  const activeSlot = slot ?? FALLBACK_BY_PLACEMENT[placement] ?? FALLBACK_BY_PLACEMENT.top_liquidity_bar;

  useEffect(() => {
    if (!activeSlot) return;
    const key = `${placement}:${activeSlot.sponsor_slug}`;
    if (impressionSentRef.current === key) return;
    if (typeof IntersectionObserver === "undefined" || !containerRef.current) {
      impressionSentRef.current = key;
      sendTelemetry(placement, activeSlot.sponsor_slug, "impression", activeSlot.utm_campaign);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.45)) {
          if (impressionSentRef.current !== key) {
            impressionSentRef.current = key;
            sendTelemetry(placement, activeSlot.sponsor_slug, "impression", activeSlot.utm_campaign);
          }
          observer.disconnect();
        }
      },
      { threshold: 0.45 }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [activeSlot, placement]);

  const targetHref = useMemo(() => {
    if (!activeSlot) return "/brokers";
    return buildOutboundSponsoredUrl(
      activeSlot.cta_url,
      placement,
      activeSlot.utm_campaign,
      activeSlot.sponsor_slug
    );
  }, [activeSlot, placement]);

  if (!activeSlot) return null;

  const handleClick = () => {
    sendTelemetry(placement, activeSlot.sponsor_slug, "click", activeSlot.utm_campaign);
  };

  const isExternal = /^https?:\/\//i.test(targetHref);
  const isServerRedirect = targetHref.startsWith("/go/");
  const useAnchorTag = isExternal || isServerRedirect || !inRouter;

  const showLogo = !logoError && isSafeMediaUrl(activeSlot.logo_url);
  const desktopBannerUrl = isSafeMediaUrl(activeSlot.banner_desktop_url)
    ? activeSlot.banner_desktop_url
    : isSafeMediaUrl(activeSlot.banner_mobile_url)
    ? activeSlot.banner_mobile_url
    : null;
  const mobileBannerUrl = isSafeMediaUrl(activeSlot.banner_mobile_url)
    ? activeSlot.banner_mobile_url
    : desktopBannerUrl;
  const showBanner = !bannerError && Boolean(desktopBannerUrl || mobileBannerUrl);
  const showSecondaryBadge =
    Boolean(activeSlot.badge_text) &&
    activeSlot.badge_text.trim().toUpperCase() !== "SPONSORED";

  const renderCta = (buttonClasses: string) =>
    useAnchorTag ? (
      <a
        href={targetHref}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer sponsored" : isServerRedirect ? "sponsored" : undefined}
        onClick={handleClick}
        className={buttonClasses}
      >
        <span>{activeSlot.cta_label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      </a>
    ) : (
      <Link to={targetHref} onClick={handleClick} className={buttonClasses}>
        <span>{activeSlot.cta_label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      </Link>
    );

  // 1. TOP LIQUIDITY BAR: Ultra-compact 36px mobile-first strip showing full brand clearly
  if (activeVariant === "bar") {
    return (
      <div
        ref={containerRef}
        role="region"
        aria-label={`Sponsored partner placement: ${activeSlot.brand_name}`}
        className={`w-full border-b border-white/[0.08] bg-[#080B12]/90 backdrop-blur-md text-white select-none ${className}`}
      >
        <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between gap-2 px-3 text-xs sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#D4AF37]/90 shrink-0">
              Sponsored
            </span>
            <span className="text-white/25 shrink-0"> | </span>
            {showLogo && activeSlot.logo_url && (
              <img
                src={activeSlot.logo_url}
                alt={`${activeSlot.brand_name} partner logo`}
                onError={() => setLogoError(true)}
                className="hidden sm:block h-3.5 w-3.5 rounded object-contain shrink-0"
              />
            )}
            <span className="whitespace-nowrap font-semibold text-[#F8FAFC] text-[11.5px] sm:text-xs tracking-tight shrink-0">
              {activeSlot.brand_name}
            </span>
            <span className="hidden truncate text-slate-400 lg:inline"> | {activeSlot.headline}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0 font-mono">
            {activeSlot.spread_benchmark && (
              <span className="hidden xl:inline text-emerald-400/90 text-[10px]">
                {activeSlot.spread_benchmark}
              </span>
            )}
            {useAnchorTag ? (
              <a
                href={targetHref}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer sponsored" : isServerRedirect ? "sponsored" : undefined}
                onClick={handleClick}
                className="inline-flex h-6 items-center gap-1 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/[0.08] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
              >
                <span className="sm:hidden">Visit</span>
                <span className="hidden sm:inline">{activeSlot.cta_label}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0" />
              </a>
            ) : (
              <Link
                to={targetHref}
                onClick={handleClick}
                className="inline-flex h-6 items-center gap-1 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/[0.08] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
              >
                <span className="sm:hidden">Visit</span>
                <span className="hidden sm:inline">{activeSlot.cta_label}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0" />
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. INLINE LEADERBOARD / NATIVE BANNER: Clean fintech surface + translucent CTA
  if (activeVariant === "inline") {
    return (
      <aside
        ref={containerRef}
        aria-label={`Sponsored partner placement: ${activeSlot.brand_name}`}
        className={`my-5 overflow-hidden rounded-xl border border-white/[0.1] bg-[#0D121D]/90 backdrop-blur-md transition hover:border-[#D4AF37]/40 ${className}`}
      >
        {showBanner && (
          <div className="relative flex w-full items-center justify-center border-b border-white/[0.08] bg-[#06080D]">
            {mobileBannerUrl && (
              <img
                src={mobileBannerUrl}
                alt={`${activeSlot.brand_name} mobile sponsored banner`}
                onError={() => setBannerError(true)}
                className="sm:hidden max-h-40 w-full object-contain object-center"
              />
            )}
            {desktopBannerUrl && (
              <img
                src={desktopBannerUrl}
                alt={`${activeSlot.brand_name} sponsored banner`}
                onError={() => setBannerError(true)}
                className="hidden sm:block max-h-48 w-full object-contain object-center"
              />
            )}
            <span className="absolute left-3 top-2.5 rounded border border-white/15 bg-[#06080D]/80 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#D4AF37] backdrop-blur-sm">
              Sponsored
            </span>
          </div>
        )}

        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
              {!showBanner && (
                <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#D4AF37]">
                  Sponsored
                </span>
              )}
              {showSecondaryBadge && (
                <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400"> | {activeSlot.badge_text}
                </span>
              )}
              {activeSlot.regulator_tag && (
                <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
                  <ShieldCheck className="h-3 w-3 text-[#10B981]" /> {activeSlot.regulator_tag}
                </span>
              )}
            </div>
            {activeSlot.spread_benchmark && (
              <span className="font-mono text-[10px] font-semibold text-emerald-400">
                {activeSlot.spread_benchmark}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1 flex-1">
              <div className="flex items-center gap-2">
                {showLogo && activeSlot.logo_url && (
                  <img
                    src={activeSlot.logo_url}
                    alt={`${activeSlot.brand_name} partner logo`}
                    onError={() => setLogoError(true)}
                    className="h-8 w-auto max-w-[140px] rounded border border-[#D4AF37]/25 bg-[#0A1118] object-contain px-2 py-1 shrink-0"
                  />
                )}
                <h3 className="text-sm sm:text-base font-semibold text-[#F8FAFC] tracking-tight">{activeSlot.brand_name}</h3>
              </div>
              <p className="text-xs font-medium text-slate-200">{activeSlot.headline}</p>
              <p className="text-xs leading-relaxed text-slate-400 line-clamp-2">{activeSlot.offer_copy}</p>
            </div>

            {renderCta(
              "inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/[0.08] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
            )}
          </div>
        </div>
      </aside>
    );
  }

  // 3. CARD / MEDIUM RECTANGLE: Compact sidebar/briefing sponsor card with translucent button
  return (
    <aside
      ref={containerRef}
      aria-label={`Sponsored partner placement: ${activeSlot.brand_name}`}
      className={`overflow-hidden rounded-xl border border-white/[0.1] bg-[#0D121D]/90 backdrop-blur-md transition hover:border-[#D4AF37]/40 ${className}`}
    >
      {showBanner && (
        <div className="relative w-full border-b border-white/[0.08] bg-[#06080D]">
          {mobileBannerUrl && (
            <img
              src={mobileBannerUrl}
              alt={`${activeSlot.brand_name} mobile sponsored partner banner`}
              onError={() => setBannerError(true)}
              className="sm:hidden max-h-32 w-full object-cover object-center"
            />
          )}
          {desktopBannerUrl && (
            <img
              src={desktopBannerUrl}
              alt={`${activeSlot.brand_name} sponsored partner banner`}
              onError={() => setBannerError(true)}
              className="hidden sm:block max-h-32 w-full object-cover object-center"
            />
          )}
          <span className="absolute left-3 top-2.5 rounded border border-white/15 bg-[#06080D]/80 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#D4AF37] backdrop-blur-sm">
            Sponsored
          </span>
        </div>
      )}

      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {!showBanner && (
              <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#D4AF37]">
                Sponsored
              </span>
            )}
            {showSecondaryBadge && (
              <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400"> | {activeSlot.badge_text}
              </span>
            )}
          </div>
          {activeSlot.regulator_tag && <span className="text-slate-400">{activeSlot.regulator_tag}</span>}
        </div>

        <div className="mt-3 space-y-1.5">
          <div className="flex items-center gap-2.5">
            {showLogo && activeSlot.logo_url && (
              <img
                src={activeSlot.logo_url}
                alt={`${activeSlot.brand_name} partner logo`}
                onError={() => setLogoError(true)}
                className="h-6 w-6 rounded-md border border-[#D4AF37]/30 bg-[#0A1118] object-contain p-0.5 shrink-0"
              />
            )}
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC] tracking-tight">{activeSlot.brand_name}</h3>
              {activeSlot.spread_benchmark && (
                <span className="font-mono text-[10px] font-semibold text-emerald-400">
                  {activeSlot.spread_benchmark}
                </span>
              )}
            </div>
          </div>
          <p className="text-xs font-medium text-slate-200">{activeSlot.headline}</p>
          <p className="text-xs leading-relaxed text-slate-400 line-clamp-2">{activeSlot.offer_copy}</p>
        </div>

        <div className="mt-3.5">
          {renderCta(
            "inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/[0.08] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
          )}
        </div>
      </div>
    </aside>
  );
};
