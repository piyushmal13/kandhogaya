import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

export type SponsorPlacement =
  | "top_liquidity_bar"
  | "news_feed_inline"
  | "news_sidebar_rail"
  | "news_article_inline"
  | "blog_inline_sponsor"
  | "blog_sidebar_sponsor"
  | "webinar_sponsor_banner"
  | "journal_sidebar_card"
  | "calendar_banner"
  | "verified_brokers_directory";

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
  utm_campaign?: string | null;
  category?: string | null;
}

const FALLBACK_BY_PLACEMENT: Record<SponsorPlacement, SponsorSlotData> = {
  top_liquidity_bar: {
    id: "slot_top_vantage",
    placement: "top_liquidity_bar",
    sponsor_slug: "vantage-raw-ecn",
    brand_name: "Vantage Markets",
    badge_text: "EXECUTION PARTNER",
    headline: "Regulated ECN Spreads from 0.0 Pips · Multi-Jurisdiction Liquidity",
    offer_copy: "Inspect raw EURUSD & XAUUSD spread schedules and account tiers.",
    cta_label: "View Partner Specs",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA",
    spread_benchmark: "0.10 pip EURUSD Avg",
  },
  news_feed_inline: {
    id: "slot_news_feed_pepperstone",
    placement: "news_feed_inline",
    sponsor_slug: "pepperstone-raw-feed",
    brand_name: "Pepperstone Razor",
    badge_text: "MACRO EXECUTION DESK",
    headline: "Regulated ECN Spreads from 0.0 Pips · Multi-Jurisdiction Liquidity",
    offer_copy: "Compare non-dealing-desk liquidity depth across major FX pairs and spot metals during high-impact releases.",
    cta_label: "Review Broker Terms",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA · DFSA",
    spread_benchmark: "0.09 pip Avg",
  },
  news_sidebar_rail: {
    id: "slot_news_rail_icmarkets",
    placement: "news_sidebar_rail",
    sponsor_slug: "ic-markets-raw-pricing",
    brand_name: "IC Markets Global",
    badge_text: "EXECUTION BENCHMARK",
    headline: "Transparent Raw ECN Cost Schedules for Macro Desks",
    offer_copy: "Audit commission-plus-raw spread profiles on MT5 and cTrader before allocating trading capital.",
    cta_label: "Inspect Cost Matrix",
    cta_url: "/brokers",
    regulator_tag: "ASIC · CySEC",
    spread_benchmark: "0.05 pip Raw",
  },
  news_article_inline: {
    id: "slot_news_article_vantage",
    placement: "news_article_inline",
    sponsor_slug: "vantage-raw-ecn",
    brand_name: "Vantage Markets",
    badge_text: "EXECUTION VENUE",
    headline: "Multi-Regulated ECN Access for Event-Driven FX & Gold",
    offer_copy: "Evaluate verified institutional spread benchmarks and margin tiers across major sessions.",
    cta_label: "Compare Venue Specs",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA",
    spread_benchmark: "0.10 pip EURUSD Avg",
  },
  blog_inline_sponsor: {
    id: "slot_blog_icmarkets",
    placement: "blog_inline_sponsor",
    sponsor_slug: "ic-markets-raw-pricing",
    brand_name: "IC Markets Global",
    badge_text: "EXECUTION BENCHMARK",
    headline: "Raw ECN Order Routing for Systematic & Discretionary Strategies",
    offer_copy: "Compare round-turn all-in costs ($6–$7/lot commission + raw spread) against standard retail markups.",
    cta_label: "Inspect Cost Matrix",
    cta_url: "/brokers",
    regulator_tag: "ASIC · CySEC",
    spread_benchmark: "0.05 pip Raw",
  },
  blog_sidebar_sponsor: {
    id: "slot_blog_sidebar_exness",
    placement: "blog_sidebar_sponsor",
    sponsor_slug: "exness-institutional",
    brand_name: "Exness Institutional",
    badge_text: "FEATURED VENUE",
    headline: "Transparent Tick Spread History & Flexible Settlement Rails",
    offer_copy: "Review multi-entity regulatory coverage and published historical spread distributions.",
    cta_label: "View Audit Profile",
    cta_url: "/brokers",
    regulator_tag: "FCA · CySEC · FSCA",
    spread_benchmark: "0.10 pip XAUUSD",
  },
  webinar_sponsor_banner: {
    id: "slot_webinar_vantage",
    placement: "webinar_sponsor_banner",
    sponsor_slug: "vantage-webinar-partner",
    brand_name: "Vantage Markets",
    badge_text: "SESSION PARTNER",
    headline: "Regulated ECN Spreads from 0.0 Pips · Multi-Jurisdiction Liquidity",
    offer_copy: "Official execution benchmark partner for IFXTrades institutional market briefings.",
    cta_label: "Explore Partner Specs",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA",
    spread_benchmark: "0.10 pip EURUSD Avg",
  },
  journal_sidebar_card: {
    id: "slot_journal_pepperstone",
    placement: "journal_sidebar_card",
    sponsor_slug: "pepperstone-ecn-desk",
    brand_name: "Pepperstone Razor",
    badge_text: "BROKER PARTNER",
    headline: "Lower Execution Drag on MT5 & cTrader",
    offer_copy: "No-dealing-desk liquidity matching engineered to help minimize negative slippage across London & New York overlaps.",
    cta_label: "Audit Broker Terms",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA · DFSA",
    spread_benchmark: "0.09 pip Avg",
  },
  calendar_banner: {
    id: "slot_calendar_icmarkets",
    placement: "calendar_banner",
    sponsor_slug: "ic-markets-calendar-venue",
    brand_name: "IC Markets Global",
    badge_text: "LIQUIDITY VENUE",
    headline: "Macro Event Spread Monitoring & Raw ECN Pricing",
    offer_copy: "Benchmark high-impact release spread behavior across tier-1 regulated execution counterparties.",
    cta_label: "Compare Venues",
    cta_url: "/brokers",
    regulator_tag: "ASIC · CySEC",
    spread_benchmark: "0.05 pip Raw",
  },
  verified_brokers_directory: {
    id: "slot_directory_exness",
    placement: "verified_brokers_directory",
    sponsor_slug: "exness-instant-settlement",
    brand_name: "Exness Institutional",
    badge_text: "FEATURED VENUE",
    headline: "Raw Spread ECN & Multi-Jurisdiction Settlement Rails",
    offer_copy: "Evaluate multi-entity licensing, margin rules, and verified spread profiles before onboarding.",
    cta_label: "Compare Venues",
    cta_url: "/brokers",
    regulator_tag: "FCA · CySEC · FSCA",
    spread_benchmark: "0.10 pip XAUUSD",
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
  if (!raw) return "/brokers";
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "/brokers";
}

function buildOutboundSponsoredUrl(
  rawUrl: string,
  placement: SponsorPlacement,
  utmCampaign: string | null | undefined,
  sponsorSlug: string
): string {
  const safeUrl = sanitizeCtaUrl(rawUrl);
  if (!/^https?:\/\//i.test(safeUrl)) {
    return safeUrl;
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

function normalizeSlotPayload(raw: unknown, fallback: SponsorSlotData): SponsorSlotData {
  if (!isRecord(raw)) return fallback;

  return {
    id: readOptionalString(raw, ["id"]) ?? fallback.id,
    placement: readOptionalString(raw, ["placement"]) ?? fallback.placement,
    sponsor_slug: readOptionalString(raw, ["sponsor_slug", "sponsorSlug", "slug"]) ?? fallback.sponsor_slug,
    brand_name: readOptionalString(raw, ["brand_name", "brandName", "name"]) ?? fallback.brand_name,
    badge_text: readOptionalString(raw, ["badge_text", "badgeText"]) ?? fallback.badge_text,
    headline: readOptionalString(raw, ["headline", "title"]) ?? fallback.headline,
    offer_copy: readOptionalString(raw, ["offer_copy", "offerCopy", "description"]) ?? fallback.offer_copy,
    cta_label: readOptionalString(raw, ["cta_label", "ctaLabel"]) ?? fallback.cta_label,
    cta_url: sanitizeCtaUrl(readOptionalString(raw, ["cta_url", "ctaUrl", "url"]) ?? fallback.cta_url),
    regulator_tag: readOptionalString(raw, ["regulator_tag", "regulatorTag"]) ?? fallback.regulator_tag,
    spread_benchmark: readOptionalString(raw, ["spread_benchmark", "spreadBenchmark"]) ?? fallback.spread_benchmark,
    logo_url: readOptionalString(raw, ["logo_url", "logoUrl"]),
    banner_desktop_url: readOptionalString(raw, ["banner_desktop_url", "bannerDesktopUrl", "banner_url"]),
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

export const BrokerSponsorSlot: React.FC<BrokerSponsorSlotProps> = ({
  placement,
  category,
  variant,
  className = "",
}) => {
  const inRouter = useInRouterContext();
  const fallbackSlot = FALLBACK_BY_PLACEMENT[placement] ?? FALLBACK_BY_PLACEMENT.verified_brokers_directory;

  const [slot, setSlot] = useState<SponsorSlotData>(fallbackSlot);
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [logoError, setLogoError] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const impressionSentRef = useRef<string>("");

  const activeVariant = variant ?? resolveDefaultVariant(placement);

  useEffect(() => {
    setSlot(fallbackSlot);
    setBannerError(false);
    setLogoError(false);
  }, [fallbackSlot]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.location?.protocol?.startsWith("http")) return;
    const controller = new AbortController();
    let active = true;

    const params = new URLSearchParams({ placement });
    if (category && category.trim().length > 0) {
      params.set("category", category.trim());
    }

    fetch(`/api/ads/slots?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res && res.ok ? res.json() : null))
      .then((json: unknown) => {
        if (!active || !isRecord(json) || json.success !== true || !Array.isArray(json.data) || json.data.length === 0) {
          return;
        }
        const normalized = normalizeSlotPayload(json.data[0], fallbackSlot);
        setSlot(normalized);
        setBannerError(false);
        setLogoError(false);
      })
      .catch(() => {
        // Retain static fallback placement cleanly
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [placement, category, fallbackSlot]);

  useEffect(() => {
    const key = `${placement}:${slot.sponsor_slug}`;
    if (impressionSentRef.current === key) return;
    if (typeof IntersectionObserver === "undefined" || !containerRef.current) {
      impressionSentRef.current = key;
      sendTelemetry(placement, slot.sponsor_slug, "impression", slot.utm_campaign);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.45)) {
          if (impressionSentRef.current !== key) {
            impressionSentRef.current = key;
            sendTelemetry(placement, slot.sponsor_slug, "impression", slot.utm_campaign);
          }
          observer.disconnect();
        }
      },
      { threshold: [0.45] }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [placement, slot.sponsor_slug, slot.utm_campaign]);

  const handleClick = () => {
    sendTelemetry(placement, slot.sponsor_slug, "click", slot.utm_campaign);
  };

  const targetHref = useMemo(
    () => buildOutboundSponsoredUrl(slot.cta_url, placement, slot.utm_campaign, slot.sponsor_slug),
    [slot.cta_url, placement, slot.utm_campaign, slot.sponsor_slug]
  );

  const isExternal = /^https?:\/\//i.test(targetHref);
  const isServerRedirect = targetHref.startsWith("/go/");
  const useAnchorTag = isExternal || isServerRedirect || !inRouter;

  const showLogo = !logoError && isSafeMediaUrl(slot.logo_url);
  const showBanner = !bannerError && isSafeMediaUrl(slot.banner_desktop_url);
  const showSecondaryBadge =
    Boolean(slot.badge_text) &&
    slot.badge_text.trim().toUpperCase() !== "SPONSORED";

  const renderCta = (buttonClasses: string) =>
    useAnchorTag ? (
      <a
        href={targetHref}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer sponsored" : isServerRedirect ? "sponsored" : undefined}
        onClick={handleClick}
        className={buttonClasses}
      >
        <span>{slot.cta_label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      </a>
    ) : (
      <Link to={targetHref} onClick={handleClick} className={buttonClasses}>
        <span>{slot.cta_label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      </Link>
    );

  if (activeVariant === "bar") {
    return (
      <div
        ref={containerRef}
        role="region"
        aria-label={`Sponsored partner placement: ${slot.brand_name}`}
        className={`border-b border-white/[0.08] bg-[#0B1018] ${className}`}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs sm:px-8 lg:px-10">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <span className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#D4AF37]">
              Sponsored
            </span>
            {showSecondaryBadge && (
              <span className="hidden rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#CBD5E1] sm:inline">
                {slot.badge_text}
              </span>
            )}
            {showLogo && slot.logo_url && (
              <img
                src={slot.logo_url}
                alt={`${slot.brand_name} partner logo`}
                onError={() => setLogoError(true)}
                className="h-4 w-auto max-w-[72px] rounded object-contain"
              />
            )}
            <span className="font-semibold text-[#F8FAFC]">{slot.brand_name}</span>
            <span className="hidden truncate text-[#CBD5E1] md:inline">· {slot.headline}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="hidden text-[#CBD5E1] sm:inline">{slot.regulator_tag}</span>
            <span className="text-[#10B981]">{slot.spread_benchmark}</span>
            {renderCta(
              "inline-flex items-center gap-1 font-semibold text-[#D4AF37] hover:underline"
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeVariant === "inline") {
    return (
      <aside
        ref={containerRef}
        aria-label={`Sponsored partner placement: ${slot.brand_name}`}
        className={`overflow-hidden rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] ${className}`}
      >
        {showBanner && slot.banner_desktop_url && (
          <div className="relative w-full border-b border-white/[0.08] bg-[#06080D]">
            <img
              src={slot.banner_desktop_url}
              alt={`${slot.brand_name} sponsored liquidity banner`}
              onError={() => setBannerError(true)}
              className="max-h-40 w-full object-cover object-center"
            />
            <span className="absolute left-3 top-3 rounded border border-[#D4AF37]/45 bg-[#06080D]/85 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#D4AF37] backdrop-blur-sm">
              Sponsored
            </span>
          </div>
        )}

        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {!showBanner && (
                <span className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                  Sponsored
                </span>
              )}
              {showSecondaryBadge && (
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#CBD5E1]">
                  {slot.badge_text}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#10B981]">
              <ShieldCheck className="h-3 w-3" /> {slot.regulator_tag}
            </span>
          </div>

          <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                {showLogo && slot.logo_url && (
                  <img
                    src={slot.logo_url}
                    alt={`${slot.brand_name} partner logo`}
                    onError={() => setLogoError(true)}
                    className="h-6 w-6 rounded border border-white/10 bg-[#06080D] object-contain p-0.5"
                  />
                )}
                <h3 className="text-base font-semibold text-[#F8FAFC]">{slot.brand_name}</h3>
                <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                  {slot.spread_benchmark}
                </span>
              </div>
              <p className="text-xs font-medium text-[#F8FAFC]">{slot.headline}</p>
              <p className="text-xs leading-relaxed text-[#CBD5E1]">{slot.offer_copy}</p>
            </div>

            {renderCta(
              "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
            )}
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      ref={containerRef}
      aria-label={`Sponsored partner placement: ${slot.brand_name}`}
      className={`overflow-hidden rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] ${className}`}
    >
      {showBanner && slot.banner_desktop_url && (
        <div className="relative w-full border-b border-white/[0.08] bg-[#06080D]">
          <img
            src={slot.banner_desktop_url}
            alt={`${slot.brand_name} sponsored partner banner`}
            onError={() => setBannerError(true)}
            className="max-h-36 w-full object-cover object-center"
          />
          <span className="absolute left-3 top-3 rounded border border-[#D4AF37]/45 bg-[#06080D]/85 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#D4AF37] backdrop-blur-sm">
            Sponsored
          </span>
        </div>
      )}

      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {!showBanner && (
              <span className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                Sponsored
              </span>
            )}
            {showSecondaryBadge && (
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#CBD5E1]">
                {slot.badge_text}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#10B981]">
            <ShieldCheck className="h-3 w-3" /> {slot.regulator_tag}
          </span>
        </div>

        <div className="mt-3.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            {showLogo && slot.logo_url && (
              <img
                src={slot.logo_url}
                alt={`${slot.brand_name} partner logo`}
                onError={() => setLogoError(true)}
                className="h-7 w-7 rounded-md border border-white/10 bg-[#06080D] object-contain p-1"
              />
            )}
            <h3 className="text-base font-semibold text-[#F8FAFC]">{slot.brand_name}</h3>
            <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
              {slot.spread_benchmark}
            </span>
          </div>
          <p className="text-xs font-medium text-[#F8FAFC]">{slot.headline}</p>
          <p className="text-xs leading-relaxed text-[#CBD5E1]">{slot.offer_copy}</p>
        </div>

        <div className="mt-4">
          {renderCta(
            "inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
          )}
        </div>
      </div>
    </aside>
  );
};
