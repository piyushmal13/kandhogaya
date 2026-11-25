import React, { useEffect, useRef, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

export type SponsorPlacement =
  | "top_liquidity_bar"
  | "journal_sidebar_card"
  | "blog_inline_sponsor"
  | "verified_brokers_directory";

interface SponsorSlotData {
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
}

const FALLBACK_BY_PLACEMENT: Record<SponsorPlacement, SponsorSlotData> = {
  top_liquidity_bar: {
    id: "slot_top_vantage",
    placement: "top_liquidity_bar",
    sponsor_slug: "vantage-raw-ecn",
    brand_name: "Vantage Markets",
    badge_text: "SPONSORED PARTNER",
    headline: "Raw ECN Spreads on Equinix NY4 / LD4 · Regulated Multi-Jurisdiction Liquidity",
    offer_copy: "Inspect raw EURUSD & XAUUSD spread schedules.",
    cta_label: "View Partner Specs",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA",
    spread_benchmark: "0.10 pip EURUSD Avg",
  },
  journal_sidebar_card: {
    id: "slot_journal_pepperstone",
    placement: "journal_sidebar_card",
    sponsor_slug: "pepperstone-ecn-desk",
    brand_name: "Pepperstone Razor",
    badge_text: "DISCLOSURE · BROKER PARTNER",
    headline: "Lower Execution Drag on MT5 & cTrader",
    offer_copy: "No-dealing-desk liquidity matching engineered to minimize negative slippage across London & New York overlaps.",
    cta_label: "Audit Broker Terms",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA · DFSA",
    spread_benchmark: "0.09 pip Avg",
  },
  blog_inline_sponsor: {
    id: "slot_blog_icmarkets",
    placement: "blog_inline_sponsor",
    sponsor_slug: "ic-markets-raw-pricing",
    brand_name: "IC Markets Global",
    badge_text: "SPONSORED EXECUTION BENCHMARK",
    headline: "Sub-10ms NY4 Order Matching for Systematic EAs",
    offer_copy: "Compare round-turn all-in costs ($6-$7/lot commission + raw spread) vs retail markups.",
    cta_label: "Inspect Cost Matrix",
    cta_url: "/brokers",
    regulator_tag: "ASIC · CySEC",
    spread_benchmark: "0.05 pip Raw",
  },
  verified_brokers_directory: {
    id: "slot_directory_exness",
    placement: "verified_brokers_directory",
    sponsor_slug: "exness-instant-settlement",
    brand_name: "Exness Institutional",
    badge_text: "FEATURED VENUE · SPONSORED",
    headline: "Raw Spread ECN & Automated Stablecoin Treasury Rails",
    offer_copy: "Evaluate multi-entity licensing, margin rules, and verified spread profiles before onboarding.",
    cta_label: "Compare Venues",
    cta_url: "/brokers",
    regulator_tag: "FCA · CySEC · FSCA",
    spread_benchmark: "0.10 pip XAUUSD",
  },
};

function sendTelemetry(placement: string, sponsorSlug: string, eventType: "impression" | "click") {
  try {
    if (typeof window === "undefined" || !window.location?.protocol?.startsWith("http")) {
      return;
    }
    const body = JSON.stringify({ placement, sponsor_slug: sponsorSlug, event_type: eventType });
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

export const BrokerSponsorSlot: React.FC<{
  placement: SponsorPlacement;
  className?: string;
}> = ({ placement, className = "" }) => {
  const inRouter = useInRouterContext();
  const [slot, setSlot] = useState<SponsorSlotData>(FALLBACK_BY_PLACEMENT[placement]);
  const containerRef = useRef<HTMLDivElement>(null);
  const impressionSentRef = useRef<string>("");

  useEffect(() => {
    if (typeof window === "undefined" || !window.location?.protocol?.startsWith("http")) return;
    let active = true;
    void Promise.resolve(fetch(`/api/ads/slots?placement=${encodeURIComponent(placement)}`))
      .then((res) => (res && res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success || !Array.isArray(json.data) || json.data.length === 0) return;
        setSlot(json.data[0]);
      })
      .catch(() => {
        // Retain static placement card cleanly
      });
    return () => {
      active = false;
    };
  }, [placement]);

  useEffect(() => {
    const key = `${placement}:${slot.sponsor_slug}`;
    if (impressionSentRef.current === key) return;
    if (typeof IntersectionObserver === "undefined" || !containerRef.current) {
      impressionSentRef.current = key;
      sendTelemetry(placement, slot.sponsor_slug, "impression");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.45)) {
          if (impressionSentRef.current !== key) {
            impressionSentRef.current = key;
            sendTelemetry(placement, slot.sponsor_slug, "impression");
          }
          observer.disconnect();
        }
      },
      { threshold: [0.45] }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [placement, slot.sponsor_slug]);

  const handleClick = () => {
    sendTelemetry(placement, slot.sponsor_slug, "click");
  };

  const isExternal = /^https?:\/\//i.test(slot.cta_url);

  if (placement === "top_liquidity_bar") {
    return (
      <div ref={containerRef} className={`border-b border-white/[0.08] bg-[#0B1018] ${className}`}>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#D4AF37]">
              {slot.badge_text}
            </span>
            <span className="font-semibold text-white">{slot.brand_name}</span>
            <span className="hidden text-slate-400 md:inline">· {slot.headline}</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span className="hidden text-slate-500 sm:inline">{slot.regulator_tag}</span>
            <span className="text-emerald-400">{slot.spread_benchmark}</span>
            {isExternal || !inRouter ? (
              <a
                href={slot.cta_url}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer sponsored" : undefined}
                onClick={handleClick}
                className="inline-flex items-center gap-1 font-semibold text-[#D4AF37] hover:underline"
              >
                {slot.cta_label} <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link
                to={slot.cta_url}
                onClick={handleClick}
                className="inline-flex items-center gap-1 font-semibold text-[#D4AF37] hover:underline"
              >
                {slot.cta_label} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside
      ref={containerRef}
      aria-label={`Sponsored partner placement: ${slot.brand_name}`}
      className={`rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
          {slot.badge_text}
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
          <ShieldCheck className="h-3 w-3" /> {slot.regulator_tag}
        </span>
      </div>

      <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-white">{slot.brand_name}</h3>
            <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
              {slot.spread_benchmark}
            </span>
          </div>
          <p className="text-xs font-medium text-slate-200">{slot.headline}</p>
          <p className="text-xs leading-relaxed text-slate-400">{slot.offer_copy}</p>
        </div>

        {isExternal || !inRouter ? (
          <a
            href={slot.cta_url}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer sponsored" : undefined}
            onClick={handleClick}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
          >
            {slot.cta_label} <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        ) : (
          <Link
            to={slot.cta_url}
            onClick={handleClick}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
          >
            {slot.cta_label} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </aside>
  );
};
