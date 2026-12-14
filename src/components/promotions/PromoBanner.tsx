import React, { useMemo, useState, useEffect } from "react";
import { ShieldCheck, ArrowRight, X } from "lucide-react";
import { Link } from "react-router-dom";
import { getAttribution } from "../../lib/attribution";
import { trackConversion } from "../../lib/tracking";
import { tracker } from "../../core/tracker";

export interface PromoItem {
  id: string;
  title: string;
  badge_text: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  placement: "top_bar" | "dashboard_card" | "modal";
  target_segment: string;
  is_active: boolean;
  click_count?: number;
}

interface PromoBannerProps {
  placement?: "top_bar" | "dashboard_card" | "modal";
  className?: string;
}

const DEFAULT_TOP_BAR_PROMO: PromoItem = {
  id: "d1000000-0000-0000-0000-000000000001",
  title: "Institutional Execution Partner Sponsorship",
  badge_text: "BROKER SPONSORSHIP",
  offer_copy:
    "Compare raw 0.0 pip ECN spreads across vetted venues and run a free Algorithmic Risk Auditor check.",
  cta_label: "View Partner Desk",
  cta_url: "/partners",
  placement: "top_bar",
  target_segment: "all",
  is_active: true,
};

function sanitizePromoCopy(text: string): string {
  return text
    .replace(/\b(?:equinix|ny4\s*\/?\s*ld4|ny4|ld4|sub-?\s*\d+\s*ms|sub-millisecond)\b/gi, "Institutional")
    .replace(/\s+/g, " ")
    .trim();
}

function buildAttributedPromoUrl(rawUrl: string, promo: PromoItem): string {
  const safeRaw = rawUrl && (rawUrl.startsWith("/") || /^https?:\/\//i.test(rawUrl)) ? rawUrl.trim() : "/partners";
  const attr = getAttribution();
  const isExternal = /^https?:\/\//i.test(safeRaw);

  try {
    const parsed = new URL(safeRaw, "https://www.ifxtrades.com");
    if (attr.ref && !parsed.searchParams.has("ref")) parsed.searchParams.set("ref", attr.ref);
    if (attr.campaign && !parsed.searchParams.has("campaign")) parsed.searchParams.set("campaign", attr.campaign);
    if (attr.channel && !parsed.searchParams.has("channel")) parsed.searchParams.set("channel", attr.channel);
    if (attr.sponsor && !parsed.searchParams.has("sponsor")) parsed.searchParams.set("sponsor", attr.sponsor);
    if (!parsed.searchParams.has("utm_source")) parsed.searchParams.set("utm_source", attr.ref || "ifxtrades");
    if (!parsed.searchParams.has("utm_medium")) parsed.searchParams.set("utm_medium", `promo_${promo.placement}`);
    if (!parsed.searchParams.has("utm_campaign")) {
      parsed.searchParams.set("utm_campaign", attr.campaign || promo.id);
    }
    return isExternal ? parsed.toString() : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return safeRaw;
  }
}

export const PromoBanner: React.FC<PromoBannerProps> = ({ placement = "top_bar", className = "" }) => {
  const [promo, setPromo] = useState<PromoItem | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.sessionStorage.getItem("ifx_promo_banner_dismissed") === "true") {
        setIsDismissed(true);
        return;
      }
    } catch {
      // Ignore restricted storage environments
    }

    let active = true;
    const fetchPromo = async () => {
      try {
        const res = await fetch(`/api/promotions/active?placement=${encodeURIComponent(placement)}`);
        if (!res.ok) throw new Error(`Promotions endpoint returned ${res.status}`);
        const json = await res.json();
        if (active && json?.success && Array.isArray(json.data) && json.data.length > 0) {
          const item = json.data[0] as PromoItem;
          setPromo({
            ...item,
            offer_copy: sanitizePromoCopy(item.offer_copy || ""),
          });
          return;
        }
        if (active && placement === "top_bar") {
          setPromo(DEFAULT_TOP_BAR_PROMO);
        }
      } catch {
        if (active && placement === "top_bar") {
          setPromo(DEFAULT_TOP_BAR_PROMO);
        }
      }
    };

    void fetchPromo();
    return () => {
      active = false;
    };
  }, [placement]);

  const resolvedCtaUrl = useMemo(() => {
    if (!promo) return "/partners";
    return buildAttributedPromoUrl(promo.cta_url, promo);
  }, [promo]);

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("ifx_promo_banner_dismissed", "true");
      }
    } catch {
      // Ignore restricted storage environments
    }
  };

  const handleClick = () => {
    if (!promo) return;
    const attr = getAttribution();
    const clickPayload = JSON.stringify({
      placement: promo.placement,
      cta_url: resolvedCtaUrl,
      ...attr,
    });

    try {
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        navigator.sendBeacon(
          `/api/promotions/${encodeURIComponent(promo.id)}/click`,
          new Blob([clickPayload], { type: "application/json" })
        );
      } else {
        void fetch(`/api/promotions/${encodeURIComponent(promo.id)}/click`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: clickPayload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // Non-blocking telemetry
    }

    try {
      void tracker.track("cta_click", {
        cta_label: promo.cta_label,
        promo_id: promo.id,
        placement: promo.placement,
        target_url: resolvedCtaUrl,
        ...attr,
      });
      trackConversion("ViewContent", {
        label: promo.title || promo.cta_label,
        category: "crm_promo_banner",
        metadata: {
          promo_id: promo.id,
          placement: promo.placement,
          ref: attr.ref,
          campaign: attr.campaign,
          channel: attr.channel,
          sponsor: attr.sponsor,
        },
      });
    } catch {
      // Never block CTA navigation
    }
  };

  if (!promo || isDismissed) return null;

  const isExternal = /^https?:\/\//i.test(resolvedCtaUrl);
  const isRedirectRoute = resolvedCtaUrl.startsWith("/go/");
  const ctaClassName =
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#05070B] font-bold text-[11px] uppercase tracking-wider hover:bg-[#E6C25A] transition-colors shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]";

  return (
    <div
      role="banner"
      aria-label="Institutional Promotion Banner"
      className={`relative z-40 bg-gradient-to-r from-[#06080D] via-[#0D121D] to-[#06080D] border-b border-[#D4AF37]/25 text-[#F8FAFC] py-2 px-4 text-xs font-mono transition-all [[data-theme=pearl]_&]:from-white [[data-theme=pearl]_&]:via-[#F8FAFC] [[data-theme=pearl]_&]:to-white [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-900 ${className}`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-center sm:text-left">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#D4AF37] font-bold text-[10px] tracking-widest uppercase [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:text-[#7C5806]">
            <ShieldCheck className="w-3 h-3 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
            {promo.badge_text}
          </span>
          <span className="text-[#D1D5DB] font-sans text-xs [[data-theme=pearl]_&]:text-slate-700">
            {promo.offer_copy}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isExternal || isRedirectRoute ? (
            <a
              href={resolvedCtaUrl}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer sponsored" : "sponsored"}
              onClick={handleClick}
              className={ctaClassName}
            >
              {promo.cta_label}
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </a>
          ) : (
            <Link to={resolvedCtaUrl} onClick={handleClick} className={ctaClassName}>
              {promo.cta_label}
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss banner"
            className="p-1.5 rounded text-[#CBD5E1] hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
