import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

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

function normalizeSlotPayload(raw: unknown, placement: SponsorPlacement): SponsorSlotData | null {
  if (!isRecord(raw)) return null;

  const sponsorSlug = readOptionalString(raw, ["sponsor_slug", "sponsorSlug", "slug"]);
  const brandName = readOptionalString(raw, ["brand_name", "brandName", "name"]);
  const headline = readOptionalString(raw, ["headline", "title"]);
  const ctaLabel = readOptionalString(raw, ["cta_label", "ctaLabel"]);
  const ctaUrl = readOptionalString(raw, ["cta_url", "ctaUrl", "url"]);

  // Never invent a sponsor, offer, logo, regulator or pricing claim when a campaign is missing.
  if (!sponsorSlug || !brandName || !headline || !ctaLabel || !ctaUrl) return null;

  return {
    id: readOptionalString(raw, ["id"]) ?? sponsorSlug,
    placement: readOptionalString(raw, ["placement"]) ?? placement,
    sponsor_slug: sponsorSlug,
    brand_name: brandName,
    badge_text: readOptionalString(raw, ["badge_text", "badgeText"]) ?? "SPONSORED",
    headline,
    offer_copy: readOptionalString(raw, ["offer_copy", "offerCopy", "description"]) ?? "",
    cta_label: ctaLabel,
    cta_url: sanitizeCtaUrl(ctaUrl),
    regulator_tag: readOptionalString(raw, ["regulator_tag", "regulatorTag"]) ?? "",
    spread_benchmark: readOptionalString(raw, ["spread_benchmark", "spreadBenchmark"]) ?? "",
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
  const [slot, setSlot] = useState<SponsorSlotData | null>(null);
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [logoError, setLogoError] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const impressionSentRef = useRef<string>("");

  const activeVariant = variant ?? resolveDefaultVariant(placement);

  useEffect(() => {
    setSlot(null);
    setBannerError(false);
    setLogoError(false);

    if (typeof window === "undefined" || !window.location?.protocol?.startsWith("http")) return;
    const controller = new AbortController();
    let active = true;

    const params = new URLSearchParams({ placement });
    if (category && category.trim().length > 0) params.set("category", category.trim());

    fetch(`/api/ads/slots?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res && res.ok ? res.json() : null))
      .then((json: unknown) => {
        if (!active) return;
        if (!isRecord(json) || json.success !== true || !Array.isArray(json.data) || json.data.length === 0) {
          setSlot(null);
          return;
        }
        const normalized = normalizeSlotPayload(json.data[0], placement);
        setSlot(normalized);
      })
      .catch(() => {
        if (active) setSlot(null);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [placement, category]);

  useEffect(() => {
    if (!slot) return;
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
  }, [placement, slot?.sponsor_slug, slot?.utm_campaign]);

  const targetHref = useMemo(
    () => slot
      ? buildOutboundSponsoredUrl(slot.cta_url, placement, slot.utm_campaign, slot.sponsor_slug)
      : "/brokers",
    [slot?.cta_url, placement, slot?.utm_campaign, slot?.sponsor_slug]
  );

  if (!slot) return null;

  const handleClick = () => {
    sendTelemetry(placement, slot.sponsor_slug, "click", slot.utm_campaign);
  };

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
            {slot.regulator_tag && <span className="hidden text-slate-400 sm:inline">Regulators: {slot.regulator_tag}</span>}
            {slot.spread_benchmark && <span className="text-slate-300">Benchmark: {slot.spread_benchmark}</span>}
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
            {slot.regulator_tag && <span className="font-mono text-[10px] text-slate-400">Regulators: {slot.regulator_tag}</span>}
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
                {slot.spread_benchmark && <span className="font-mono text-[10px] text-slate-400">Benchmark: {slot.spread_benchmark}</span>}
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
          {slot.regulator_tag && <span className="font-mono text-[10px] text-slate-400">Regulators: {slot.regulator_tag}</span>}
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
            {slot.spread_benchmark && <span className="font-mono text-[10px] text-slate-400">Benchmark: {slot.spread_benchmark}</span>}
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
