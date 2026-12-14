import React, { useMemo, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowUpRight, ShieldCheck, ExternalLink } from "lucide-react";
import { getAttribution } from "../../lib/attribution";
import { trackConversion } from "../../lib/tracking";
import { tracker } from "../../core/tracker";

interface BrokerAdProps {
  name: string;
  logoUrl: string;
  referralUrl: string;
  tagline?: string;
  description?: string;
  regulatorTag?: string;
}

const FALLBACK_LOGO = "/assets/images/categories/forex-currencies.svg";

function resolveSafeBrokerLogo(logoUrl: string, name: string): string {
  const lowerName = name.toLowerCase();
  if (!logoUrl || logoUrl.includes("wikimedia.org") || !/^(\/|https?:\/\/)/i.test(logoUrl.trim())) {
    if (lowerName.includes("vantage")) return "/vantage.svg";
    if (lowerName.includes("ic markets") || lowerName.includes("icmarkets")) return "/icmarkets.svg";
    if (lowerName.includes("pepperstone")) return "/pepperstone.svg";
    if (lowerName.includes("exness")) return "/exness.svg";
    if (lowerName.includes("markets4you")) return "/markets4you.svg";
    return FALLBACK_LOGO;
  }
  return logoUrl.trim();
}

function sanitizeComplianceCopy(input: string): string {
  return input
    .replace(/\b(?:equinix|ny4\s*\/?\s*ld4|ny4|ld4|sub-?\s*\d+\s*ms|sub-millisecond)\b/gi, "Institutional")
    .replace(/\b(?:guaranteed\s+returns?|risk-free)\b/gi, "transparent terms")
    .replace(/\s+/g, " ")
    .trim();
}

function buildAttributedPartnerUrl(rawUrl: string, name: string): string {
  const safeRaw =
    rawUrl && (rawUrl.trim().startsWith("/") || /^https?:\/\//i.test(rawUrl.trim()))
      ? rawUrl.trim()
      : "/partners";
  const attr = getAttribution();
  const isExternal = /^https?:\/\//i.test(safeRaw);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "partner";

  try {
    const parsed = new URL(safeRaw, "https://www.ifxtrades.com");
    if (attr.ref && !parsed.searchParams.has("ref")) parsed.searchParams.set("ref", attr.ref);
    if (attr.campaign && !parsed.searchParams.has("campaign")) parsed.searchParams.set("campaign", attr.campaign);
    if (attr.channel && !parsed.searchParams.has("channel")) parsed.searchParams.set("channel", attr.channel);
    if (attr.sponsor && !parsed.searchParams.has("sponsor")) parsed.searchParams.set("sponsor", attr.sponsor);
    if (!parsed.searchParams.has("utm_source")) parsed.searchParams.set("utm_source", attr.ref || "ifxtrades");
    if (!parsed.searchParams.has("utm_medium")) parsed.searchParams.set("utm_medium", "blog_broker_banner");
    if (!parsed.searchParams.has("utm_campaign")) {
      parsed.searchParams.set("utm_campaign", attr.campaign || slug);
    }
    return isExternal ? parsed.toString() : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return safeRaw;
  }
}

export const BrokerAdBanner: React.FC<BrokerAdProps> = ({
  name,
  logoUrl,
  referralUrl,
  tagline = "Sponsored Execution Partner",
  description = "Compare raw ECN pricing, regulatory credentials, and multi-platform support through our vetted partner desk.",
  regulatorTag = "Tier-1 Regulated Venues",
}) => {
  const inRouter = useInRouterContext();
  const [imgSrc, setImgSrc] = useState<string>(() => resolveSafeBrokerLogo(logoUrl, name));

  const resolvedUrl = useMemo(() => buildAttributedPartnerUrl(referralUrl, name), [referralUrl, name]);
  const cleanName = useMemo(() => sanitizeComplianceCopy(name), [name]);
  const cleanTagline = useMemo(() => sanitizeComplianceCopy(tagline), [tagline]);
  const cleanDescription = useMemo(() => sanitizeComplianceCopy(description), [description]);

  const isExternal = /^https?:\/\//i.test(resolvedUrl);
  const isServerRedirect = resolvedUrl.startsWith("/go/");
  const useAnchorTag = isExternal || isServerRedirect || !inRouter;

  const handleClick = () => {
    const attr = getAttribution();
    try {
      void tracker.track("outbound_click", {
        cta_label: cleanName,
        referral_url: resolvedUrl,
        placement: "blog_broker_banner",
        ...attr,
      });
      trackConversion("Lead", {
        label: cleanName,
        category: "broker_partner_cta",
        metadata: {
          placement: "blog_broker_banner",
          referral_url: resolvedUrl,
          ref: attr.ref,
          campaign: attr.campaign,
          channel: attr.channel,
          sponsor: attr.sponsor,
        },
      });
    } catch {
      // Never block partner link navigation
    }
  };

  const ctaClasses =
    "px-6 py-3.5 bg-[#D4AF37] hover:bg-[#E6C25A] text-[#05070B] font-mono font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]";

  return (
    <motion.aside
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      aria-label={`Sponsored partner placement: ${cleanName}`}
      className="my-10 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-6 md:p-8 text-[#F8FAFC] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
    >
      <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8">
        {/* Crisp Broker Logo Badge */}
        <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl bg-[#05070B] border border-white/[0.12] flex items-center justify-center p-3 shrink-0 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:border-slate-200">
          <img
            src={imgSrc}
            alt={`${cleanName} logo`}
            loading="lazy"
            onError={() => {
              if (imgSrc !== FALLBACK_LOGO) {
                setImgSrc(FALLBACK_LOGO);
              }
            }}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="flex-1 text-center md:text-left">
          <div className="flex flex-wrap items-center gap-2.5 mb-2 justify-center md:justify-start font-mono">
            <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#D4AF37] text-[10px] font-bold uppercase tracking-widest [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:text-[#7C5806]">
              Sponsored Partner
            </span>
            <span className="inline-flex items-center gap-1 text-[#10B981] text-[10px] font-bold uppercase tracking-wider [[data-theme=pearl]_&]:text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {cleanTagline === "Official Institutional Partner" ? regulatorTag : cleanTagline}
            </span>
          </div>

          <h3 className="text-xl md:text-2xl font-bold tracking-tight text-[#F8FAFC] mb-2 [[data-theme=pearl]_&]:text-slate-900">
            Execution Venue: <span className="text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">{cleanName}</span>
          </h3>

          <p className="text-[#D1D5DB] text-xs md:text-sm leading-relaxed max-w-xl [[data-theme=pearl]_&]:text-slate-700">
            {cleanDescription}
          </p>
        </div>

        <div className="shrink-0 flex flex-col gap-2 w-full md:w-auto">
          {useAnchorTag ? (
            <a
              href={resolvedUrl}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer sponsored" : isServerRedirect ? "sponsored" : undefined}
              onClick={handleClick}
              className={ctaClasses}
            >
              <span>Visit Partner Desk</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <Link to={resolvedUrl} onClick={handleClick} className={ctaClasses}>
              <span>Visit Partner Desk</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          )}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#CBD5E1] font-mono [[data-theme=pearl]_&]:text-slate-600">
            <ExternalLink className="w-3 h-3 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
            <span>Attributed Partner Link</span>
          </div>
        </div>
      </div>

      <p className="mt-5 pt-4 border-t border-white/[0.08] text-[11px] leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
        Disclosure: Sponsored placement. IFXTrades is a financial technology and market research platform, not a broker-dealer or fund custodian. Verify regulatory entity and CFD risk terms directly with the partner venue.
      </p>
    </motion.aside>
  );
};
