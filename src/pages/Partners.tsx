import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  DollarSign,
  ShieldCheck,
  ArrowRight,
  ArrowUpRight,
  Share2,
  Code2,
  BarChart3,
  Check,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { getAttribution, withAttribution } from "../lib/attribution";
import { getAllMdxBrokers, MdxBrokerProfile } from "../lib/content/mdxEngine";
import { tracker } from "../core/tracker";
import { trackConversion } from "../lib/tracking";

const PARTNER_LOGOS: Record<string, string> = {
  "vantage-markets-institutional": "/vantage.svg",
  "ic-markets-raw-pricing": "/icmarkets.svg",
  "pepperstone-ecn-desk": "/pepperstone.svg",
  "exness-instant-settlement": "/exness.svg",
};

function getPartnerLogo(slug: string): string {
  return PARTNER_LOGOS[slug] || "/ifx-logo.svg";
}

function sanitizePartnerCopy(input: string): string {
  return input
    .replace(/\bsub-?\s*\d+\s*ms\b/gi, "Low-latency")
    .replace(/\bsub-millisecond\b/gi, "Low-latency")
    .replace(/\bequinix\s+ny4\s*(?:&|\/|and)?\s*ld4\b/gi, "Tier-1 ECN liquidity")
    .replace(/\bequinix\s+ny4\b/gi, "Tier-1 ECN")
    .replace(/\bny4\s*(?:&|\/|and)?\s*ld4\b/gi, "Tier-1 liquidity")
    .replace(/\b(?:equinix|ny4|ld4)\b/gi, "Tier-1 ECN")
    .replace(/\s+/g, " ")
    .trim();
}

function buildAttributedUrl(rawUrl: string, slug: string): string {
  const safeRaw =
    rawUrl && (rawUrl.startsWith("/") || /^https?:\/\//i.test(rawUrl))
      ? rawUrl.trim()
      : "/brokers";
  const attr = getAttribution();
  const isExternal = /^https?:\/\//i.test(safeRaw);

  try {
    const parsed = new URL(safeRaw, "https://www.ifxtrades.com");
    if (attr.ref && !parsed.searchParams.has("ref")) parsed.searchParams.set("ref", attr.ref);
    if (attr.campaign && !parsed.searchParams.has("campaign")) parsed.searchParams.set("campaign", attr.campaign);
    if (attr.channel && !parsed.searchParams.has("channel")) parsed.searchParams.set("channel", attr.channel);
    if (attr.sponsor && !parsed.searchParams.has("sponsor")) parsed.searchParams.set("sponsor", attr.sponsor);
    if (!parsed.searchParams.has("utm_source")) parsed.searchParams.set("utm_source", attr.ref || "ifxtrades");
    if (!parsed.searchParams.has("utm_medium")) parsed.searchParams.set("utm_medium", "partner_program");
    if (!parsed.searchParams.has("utm_campaign")) {
      parsed.searchParams.set("utm_campaign", attr.campaign || slug);
    }
    return isExternal ? parsed.toString() : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return safeRaw;
  }
}

export const Partners: React.FC = () => {
  const vettedBrokers = useMemo<MdxBrokerProfile[]>(() => {
    return getAllMdxBrokers().map((b) => ({
      ...b,
      execution_model: sanitizePartnerCopy(b.execution_model),
      summary: sanitizePartnerCopy(b.summary),
    }));
  }, []);

  // Calculator state (Single IB + Master IB Sub-IB Network Modeling)
  const [partnerMode, setPartnerMode] = useState<"ib" | "master_ib">("ib");
  const [activeTraders, setActiveTraders] = useState<number>(35);
  const [subIbsCount, setSubIbsCount] = useState<number>(8);
  const [avgLots, setAvgLots] = useState<number>(20);
  const [rebatePerLot, setRebatePerLot] = useState<number>(6);
  const [survivalLift, setSurvivalLift] = useState<boolean>(true);
  const [refSlug, setRefSlug] = useState<string>("DESK-PARTNER-01");
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Application Form state
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    channel: "",
    audienceSize: "5k-25k",
    notes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Calculator calculations (Factoring 1.4x modeled retention uplift with Tradebook Guardrails)
  const retentionMultiplier = survivalLift ? 1.4 : 1.0;
  const directLots = Math.round(activeTraders * avgLots * retentionMultiplier);
  const subIbOverrideLots =
    partnerMode === "master_ib" ? Math.round(subIbsCount * 15 * avgLots * retentionMultiplier) : 0;
  const totalLots = directLots + subIbOverrideLots;
  const monthlyEarnings = Math.round(directLots * rebatePerLot + subIbOverrideLots * 2);
  const annualEarnings = monthlyEarnings * 12;

  const trackPartnerAction = (ctaLabel: string, extra: Record<string, unknown> = {}) => {
    const attr = getAttribution();
    try {
      void tracker.track("cta_click", {
        cta_label: ctaLabel,
        partner_mode: partnerMode,
        ...attr,
        ...extra,
      });
    } catch {
      // Non-blocking telemetry
    }
  };

  const trackVenueClick = (broker: MdxBrokerProfile, destination: string, isSponsored: boolean) => {
    const attr = getAttribution();
    try {
      void tracker.track(isSponsored ? "outbound_click" : "cta_click", {
        cta_label: broker.name,
        broker_slug: broker.slug,
        destination,
        ...attr,
      });
      trackConversion("Lead", {
        label: broker.name,
        category: "partner_venue_cta",
        metadata: {
          broker_slug: broker.slug,
          destination,
          ref: attr.ref,
          campaign: attr.campaign,
          channel: attr.channel,
          sponsor: attr.sponsor,
        },
      });
    } catch {
      // Non-blocking telemetry
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formData.name.trim();
    const cleanEmail = formData.email.trim().toLowerCase();
    if (!cleanEmail || !cleanName) return;

    setIsSubmitting(true);
    setSubmitError(null);
    const attr = getAttribution();

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withAttribution({
            name: cleanName,
            email: cleanEmail,
            lead_type: "partner_ib",
            leadType: partnerMode === "master_ib" ? "master_ib_network" : "partner_ib",
            company: formData.channel.trim(),
            source_channel: attr.channel || "partner_program",
            campaign_slug: attr.campaign,
            sponsor_id: attr.sponsor,
            notes: `Mode: ${partnerMode} | Audience: ${formData.audienceSize} | RefSlug: ${refSlug} | Details: ${formData.notes}`,
            metadata: {
              ...formData,
              partnerMode,
              projectedLots: totalLots,
              refSlug,
              path: window.location.pathname,
            },
          })
        ),
      });

      const json = (await response.json().catch(() => null)) as
        | { success?: boolean; error?: string }
        | null;

      if (!response.ok || (json && json.success === false)) {
        throw new Error(json?.error || `Application submission failed (${response.status}).`);
      }

      try {
        void tracker.identify(cleanEmail, cleanEmail);
        void tracker.track("lead_submit", {
          lead_type: partnerMode === "master_ib" ? "master_ib_network" : "partner_ib",
          email: cleanEmail,
          projected_lots: totalLots,
          ref_slug: refSlug,
          ...attr,
        });
        trackConversion("Lead", {
          label: partnerMode,
          category: "partner_inquiry",
          metadata: {
            projected_lots: totalLots,
            ref_slug: refSlug,
            ref: attr.ref,
            campaign: attr.campaign,
            channel: attr.channel,
            sponsor: attr.sponsor,
          },
        });
      } catch {
        // Non-blocking telemetry
      }

      setSubmitted(true);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to submit application right now. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Introducing Broker & Partner Program | IFXTrades"
        description="Partner with IFXTrades. Connect your trading community with Tradebook Pro, risk auditing tools, and vetted multi-regulated broker comparisons."
        path="/partners"
        keywords={[
          "forex master IB program",
          "forex influencer partnership",
          "trading rebate calculator",
          "algo IB partnership",
          "institutional broker affiliate",
        ]}
      />

      <div className="min-h-screen bg-[#05070B] pb-24 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <PageHero
          eyebrow="Partner & IB Network"
          title="Partner tools and"
          accentTitle="volume rebates for IBs."
          description="Equip your traders with Tradebook Pro risk guardrails and strategy auditing while connecting them with vetted, multi-regulated broker venues."
          actions={
            <div className="flex flex-wrap gap-3">
              <a
                href="#calculator"
                onClick={() => trackPartnerAction("hero_estimate_rebates")}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                <DollarSign className="h-4 w-4" aria-hidden="true" /> Estimate Rebates
              </a>
              <a
                href="#apply-form"
                onClick={() => trackPartnerAction("hero_apply_master_ib")}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.14] bg-[#0B101B] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
              >
                Apply as Master IB <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          }
        />

        {/* Section 1: Interactive Sub-IB & Creator Revenue Calculator */}
        <section id="calculator" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-6 sm:p-10 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
            <div className="mb-8 max-w-2xl">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                Rebate Estimator
              </span>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl [[data-theme=pearl]_&]:text-slate-900">
                IB &amp; Creator Rebate Calculator
              </h2>
              <p className="mt-2 text-xs text-[#D1D5DB] sm:text-sm [[data-theme=pearl]_&]:text-slate-700">
                Model illustrative monthly and annual volume rebates from active referred traders, monthly lot volume, and sub-IB tiers.
              </p>
            </div>

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              {/* Sliders Area */}
              <div className="space-y-6 rounded-2xl border border-white/[0.08] bg-[#05070B] p-6 sm:p-8 lg:col-span-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                {/* Mode Toggle: Single IB vs Master IB Network */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-200">
                  <div
                    role="group"
                    aria-label="Partner Mode"
                    className="inline-flex rounded-lg border border-white/[0.08] bg-[#0B101B] p-1 font-mono text-[11px] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white"
                  >
                    <button
                      type="button"
                      aria-pressed={partnerMode === "ib"}
                      onClick={() => setPartnerMode("ib")}
                      className={`cursor-pointer rounded-md px-3 py-1 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                        partnerMode === "ib"
                          ? "bg-[#D4AF37] text-[#05070B]"
                          : "text-[#CBD5E1] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                      }`}
                    >
                      Direct Introducing Broker
                    </button>
                    <button
                      type="button"
                      aria-pressed={partnerMode === "master_ib"}
                      onClick={() => setPartnerMode("master_ib")}
                      className={`cursor-pointer rounded-md px-3 py-1 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                        partnerMode === "master_ib"
                          ? "bg-[#D4AF37] text-[#05070B]"
                          : "text-[#CBD5E1] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                      }`}
                    >
                      Master IB (+Sub-IB Override)
                    </button>
                  </div>

                  <label
                    htmlFor="partner-survival-lift"
                    className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                  >
                    <input
                      id="partner-survival-lift"
                      type="checkbox"
                      checked={survivalLift}
                      onChange={(e) => setSurvivalLift(e.target.checked)}
                      className="rounded accent-[#10B981] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981]"
                    />
                    Modeled Assumption: Risk Guardrail Retention (+40% LTV)
                  </label>
                </div>

                {partnerMode === "master_ib" && (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label
                        htmlFor="partner-sub-ibs"
                        className="text-xs font-bold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-800"
                      >
                        Sub-IB Desk Nodes ($2/lot override)
                      </label>
                      <span className="font-mono text-lg font-black text-[#10B981] tabular-nums [[data-theme=pearl]_&]:text-emerald-700">
                        {subIbsCount} Sub-IBs
                      </span>
                    </div>
                    <input
                      id="partner-sub-ibs"
                      type="range"
                      min="2"
                      max="100"
                      step="1"
                      value={subIbsCount}
                      onChange={(e) => setSubIbsCount(Number(e.target.value))}
                      className="w-full cursor-pointer accent-[#10B981]"
                    />
                  </div>
                )}

                {/* Slider 1: Active Traders */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="partner-active-traders"
                      className="text-xs font-bold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-800"
                    >
                      Active Referred Traders
                    </label>
                    <span className="font-mono text-lg font-black text-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:text-[#7C5806]">
                      {activeTraders} Traders
                    </span>
                  </div>
                  <input
                    id="partner-active-traders"
                    type="range"
                    min="5"
                    max="300"
                    step="5"
                    value={activeTraders}
                    onChange={(e) => setActiveTraders(Number(e.target.value))}
                    className="w-full cursor-pointer accent-[#D4AF37]"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-[#CBD5E1] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                    <span>5 Traders</span>
                    <span>150 Traders</span>
                    <span>300+ Traders</span>
                  </div>
                </div>

                {/* Slider 2: Monthly Lots per Trader */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="partner-avg-lots"
                      className="text-xs font-bold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-800"
                    >
                      Average Monthly Volume / Trader
                    </label>
                    <span className="font-mono text-lg font-black text-[#38BDF8] tabular-nums [[data-theme=pearl]_&]:text-sky-700">
                      {avgLots} Lots / Mo
                    </span>
                  </div>
                  <input
                    id="partner-avg-lots"
                    type="range"
                    min="5"
                    max="100"
                    step="5"
                    value={avgLots}
                    onChange={(e) => setAvgLots(Number(e.target.value))}
                    className="w-full cursor-pointer accent-[#38BDF8]"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-[#CBD5E1] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                    <span>5 Lots</span>
                    <span>50 Lots</span>
                    <span>100 Lots</span>
                  </div>
                </div>

                {/* Rebate Tier Selection */}
                <div>
                  <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-800">
                    Rebate Allocation Tier
                  </span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      { rate: 4, tier: "Standard ($4/lot)" },
                      { rate: 6, tier: "Pro IB ($6/lot)" },
                      { rate: 8, tier: "Master ($8/lot)" },
                    ].map((t) => {
                      const active = rebatePerLot === t.rate;
                      return (
                        <button
                          key={t.rate}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setRebatePerLot(t.rate)}
                          className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-2 text-xs font-bold uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                            active
                              ? "bg-[#D4AF37] font-black text-[#05070B]"
                              : "border border-white/[0.12] bg-[#0B101B] text-[#CBD5E1] hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                          }`}
                        >
                          {t.tier}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Output Card */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#05070B] p-6 text-center sm:p-8 lg:col-span-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                  Modeled Monthly Volume
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                  {totalLots.toLocaleString()} Lots / Month
                </div>

                <div className="my-6 border-t border-white/[0.08] pt-6 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    Estimated Monthly Rebates
                  </div>
                  <div className="mt-2 font-mono text-4xl font-black text-[#F8FAFC] tabular-nums sm:text-5xl [[data-theme=pearl]_&]:text-slate-900">
                    ${monthlyEarnings.toLocaleString()}
                    <span className="font-sans text-sm font-normal text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                      {" "}
                      / mo
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <div className="text-[11px] uppercase text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                    Annualized Payout Estimate
                  </div>
                  <div className="mt-1 font-mono text-2xl font-black text-[#10B981] tabular-nums [[data-theme=pearl]_&]:text-emerald-700">
                    ${annualEarnings.toLocaleString()} / year
                  </div>
                </div>

                <a
                  href="#apply-form"
                  onClick={() => trackPartnerAction("calculator_apply_partner_tier", { projected_lots: totalLots })}
                  className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-xs font-black uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                >
                  Apply for Partner Tier <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>

                <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0B101B] p-3 text-left font-mono text-[10px] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <div className="mb-2 flex items-center justify-between uppercase text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                    <span>Referral Link Preview</span>
                    <Link
                      to="/brokers"
                      onClick={() => trackPartnerAction("calculator_vetted_partner_venues")}
                      className="inline-flex items-center gap-1 rounded px-1 text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                    >
                      Vetted Partner Venues <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={refSlug}
                      onChange={(e) => setRefSlug(e.target.value.replace(/[^a-zA-Z0-9-_]/g, ""))}
                      aria-label="Partner referral code"
                      className="w-28 rounded border border-white/[0.12] bg-[#05070B] px-2 py-1 text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                    />
                    <span className="flex-1 truncate text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                      https://www.ifxtrades.com/journal?ref={refSlug || "IFX"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const previewUrl = `https://www.ifxtrades.com/journal?ref=${refSlug || "IFX"}`;
                        if (navigator.clipboard?.writeText) {
                          void navigator.clipboard.writeText(previewUrl).catch(() => {});
                        }
                        trackPartnerAction("copy_partner_ref_link", { ref_slug: refSlug || "IFX" });
                        setCopiedLink(true);
                        window.setTimeout(() => setCopiedLink(false), 2000);
                      }}
                      className="cursor-pointer rounded border border-white/[0.14] bg-white/[0.06] px-2 py-1 text-[10px] font-bold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-900"
                    >
                      {copiedLink ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                  Figures shown are illustrative estimates only and depend on referred client activity, instrument mix, and partner broker payout schedules.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Vetted Partner Broker Comparison Table (Real MDX Benchmarks + Crisp SVG Logos) */}
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-6 py-5 [[data-theme=pearl]_&]:border-slate-200">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                  Audited Counterparties
                </span>
                <h2 className="mt-1 text-xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Partner Venue Spread &amp; License Comparison
                </h2>
              </div>
              <Link
                to="/brokers"
                onClick={() => trackPartnerAction("view_full_broker_directory")}
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline [[data-theme=pearl]_&]:text-[#7C5806]"
              >
                Full Broker Audits <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#05070B]/60 text-[10.5px] uppercase tracking-wider text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-600">
                    <th className="px-6 py-3.5">Partner Venue</th>
                    <th className="px-4 py-3.5">Regulators</th>
                    <th className="px-4 py-3.5">EUR/USD Raw</th>
                    <th className="px-4 py-3.5">XAU/USD Raw</th>
                    <th className="px-4 py-3.5">Comm / Lot</th>
                    <th className="px-4 py-3.5">Platforms</th>
                    <th className="px-6 py-3.5 text-right">Venue Desk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-[#E2E8F0] [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:text-slate-700">
                  {vettedBrokers.map((broker) => {
                    const isSponsored = Boolean(broker.sponsored_slug);
                    const targetUrl = isSponsored
                      ? buildAttributedUrl(broker.website_url, broker.slug)
                      : `/brokers#${broker.slug}`;
                    return (
                      <tr
                        key={broker.slug}
                        className="transition-colors hover:bg-white/[0.02] [[data-theme=pearl]_&]:hover:bg-slate-50"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={getPartnerLogo(broker.slug)}
                              alt={`${broker.name} logo`}
                              onError={(e) => {
                                e.currentTarget.src = "/ifx-logo.svg";
                              }}
                              className="h-8 w-8 shrink-0 rounded-lg border border-white/[0.12] bg-[#05070B] p-1 object-contain [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                            />
                            <div>
                              <div className="font-sans text-xs font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                                {broker.name}
                              </div>
                              <div className="text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                                Est. {broker.established_year} · Score {broker.trust_score.toFixed(1)}/10
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[11px]">
                          {broker.license_ids.slice(0, 2).join(", ") || broker.regulators.slice(0, 2).join(", ")}
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                          {broker.raw_spread_eurusd.toFixed(2)} p
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                          {broker.raw_spread_xauusd.toFixed(2)}
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                          ${broker.commission_per_lot_usd.toFixed(2)}
                        </td>
                        <td className="px-4 py-4 text-[11px]">{broker.platforms.join(", ")}</td>
                        <td className="px-6 py-4 text-right">
                          {isSponsored ? (
                            <a
                              href={targetUrl}
                              rel="sponsored"
                              onClick={() => trackVenueClick(broker, targetUrl, true)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#D4AF37] px-3 py-1.5 text-[10px] font-bold uppercase text-[#05070B] transition-colors hover:bg-[#E6C25A]"
                            >
                              Partner Desk <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <Link
                              to={targetUrl}
                              onClick={() => trackVenueClick(broker, targetUrl, false)}
                              className="inline-flex items-center gap-1 rounded-md border border-white/[0.14] px-3 py-1.5 text-[10px] font-semibold uppercase text-[#E2E8F0] transition-colors hover:border-[#D4AF37]/60 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-800"
                            >
                              Review Audit <ArrowRight className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-white/[0.08] px-6 py-3 text-[11px] leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
              Rebate eligibility, regional entity onboarding, and spread conditions are governed directly by each regulated counterparty. Verify entity licenses before onboarding clients.
            </div>
          </div>
        </section>

        {/* Section 3: Partner Growth Toolkit */}
        <section className="mx-auto max-w-7xl border-t border-white/[0.08] px-4 py-16 sm:px-6 lg:px-8 [[data-theme=pearl]_&]:border-slate-200">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-xs font-black uppercase tracking-[0.2em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
              Partner Infrastructure
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl [[data-theme=pearl]_&]:text-slate-900">
              What partners get
            </h2>
            <p className="mt-2 text-xs text-[#D1D5DB] sm:text-sm [[data-theme=pearl]_&]:text-slate-700">
              Tools that help referred traders manage risk systematically instead of over-leveraging accounts in week one.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                <Code2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                Co-Branded Tools
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Share co-branded access to the Strategy Risk Auditor and custom algo intake. Traders register with your referral tag preserved across sessions.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700">
                <BarChart3 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                Structured Risk Guardrails
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Missing stop-loss alerts and daily drawdown limits in Tradebook Pro help referred traders contain downside risk and sustain steady trading activity.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
                <Share2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                Transparent Rebate Tracking
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Attributed lot volumes and tier schedules reconciled across vetted partner broker accounts, subject to each venue&apos;s partner agreement.
              </p>
            </div>
          </div>
        </section>

        {/* Live Sponsored Partner Directory Slot */}
        <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
          <BrokerSponsorSlot placement="verified_brokers_directory" variant="inline" />
        </section>

        {/* Section 4: Partner Application Form */}
        <section
          id="apply-form"
          className="mx-auto max-w-3xl border-t border-white/[0.08] px-4 py-16 sm:px-6 lg:px-8 [[data-theme=pearl]_&]:border-slate-200"
        >
          <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-8 sm:p-10 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
            {submitted ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
                  <Check className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Application received
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Our partner desk will review your channel details and email your tracking link and rebate terms within one business day.
                </p>
              </div>
            ) : (
              <div>
                <div className="mb-8 text-center">
                  <span className="text-xs font-black uppercase tracking-[0.2em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    Partner Intake
                  </span>
                  <h3 className="mt-1 text-2xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Apply as an IB or Master IB
                  </h3>
                  <p className="mt-1 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    Request tiered broker rebate schedules and co-branded Tradebook access for your community.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                    >
                      {submitError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="partner-full-name"
                        className="mb-1 block text-[11px] font-semibold uppercase text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Full Name
                      </label>
                      <input
                        id="partner-full-name"
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Your full name"
                        className="min-h-[40px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-4 py-2 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="partner-work-email"
                        className="mb-1 block text-[11px] font-semibold uppercase text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Work Email
                      </label>
                      <input
                        id="partner-work-email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="you@company.com"
                        className="min-h-[40px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-4 py-2 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="partner-channel-url"
                        className="mb-1 block text-[11px] font-semibold uppercase text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Channel or Community URL
                      </label>
                      <input
                        id="partner-channel-url"
                        type="text"
                        value={formData.channel}
                        onChange={(e) => setFormData({ ...formData, channel: e.target.value })}
                        placeholder="t.me/yourgroup or youtube.com/@channel"
                        className="min-h-[40px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-4 py-2 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="partner-audience-size"
                        className="mb-1 block text-[11px] font-semibold uppercase text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                      >
                        Audience Size
                      </label>
                      <select
                        id="partner-audience-size"
                        value={formData.audienceSize}
                        onChange={(e) => setFormData({ ...formData, audienceSize: e.target.value })}
                        className="min-h-[40px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-4 py-2 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                      >
                        <option value="1k-5k">1,000 to 5,000 Traders</option>
                        <option value="5k-25k">5,000 to 25,000 Traders</option>
                        <option value="25k-100k">25,000 to 100,000 Traders</option>
                        <option value="100k+">100,000+ Traders</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="partner-notes"
                      className="mb-1 block text-[11px] font-semibold uppercase text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                    >
                      Markets &amp; Notes
                    </label>
                    <textarea
                      id="partner-notes"
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Markets you cover (gold, FX, crypto, prop-firm prep)..."
                      className="w-full rounded-xl border border-white/[0.12] bg-[#05070B] p-3 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-xs font-black uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting..." : "Submit Partner Application"}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </section>

        {/* Permanent Non-Broker Compliance Disclaimer */}
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#0B101B] px-5 py-4 text-xs leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
            <p>
              IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

export default Partners;
