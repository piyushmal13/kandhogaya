import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Globe2,
  Minus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { CinematicTerminalExplainer } from "../components/explainers/CinematicTerminalExplainer";
import { getAttribution, withAttribution } from "../lib/attribution";
import { getAllMdxBrokers, MdxBrokerProfile } from "../lib/content/mdxEngine";
import { trackConversion } from "../lib/tracking";
import { tracker } from "../core/tracker";
import { breadcrumbSchema } from "../utils/structuredData";

const BROKER_LOGOS: Record<string, string> = {
  "vantage-markets-institutional": "/vantage.svg",
  "ic-markets-raw-pricing": "/icmarkets.svg",
  "pepperstone-ecn-desk": "/pepperstone.svg",
  "exness-instant-settlement": "/exness.svg",
};

function getBrokerLogo(slug: string): string {
  return BROKER_LOGOS[slug] || "/ifx-logo.svg";
}

function sanitizeBrokerText(input: string): string {
  return input
    .replace(/\bsub-?\s*\d+\s*ms\b/gi, "Low-latency")
    .replace(/\bsub-millisecond\b/gi, "Low-latency")
    .replace(/\bequinix\s+ny4\s*(?:&|\/|and)?\s*ld4\b/gi, "Tier-1 ECN liquidity")
    .replace(/\bequinix\s+ny4\b/gi, "Tier-1 ECN")
    .replace(/\bny4\s*(?:&|\/|and)?\s*ld4\b/gi, "Tier-1 liquidity")
    .replace(/\b(?:equinix|ny4|ld4)\b/gi, "Tier-1 ECN")
    .replace(/\bguaranteed\s+returns?\b/gi, "transparent terms")
    .replace(/\s+/g, " ")
    .trim();
}

function buildAttributedBrokerUrl(rawUrl: string, brokerSlug: string): string {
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
    if (!parsed.searchParams.has("utm_medium")) parsed.searchParams.set("utm_medium", "broker_directory");
    if (!parsed.searchParams.has("utm_campaign")) {
      parsed.searchParams.set("utm_campaign", attr.campaign || brokerSlug);
    }
    return isExternal ? parsed.toString() : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return safeRaw;
  }
}

export const Brokers: React.FC = () => {
  const { comparison } = useParams<{ comparison?: string }>();
  const allBrokers = useMemo<MdxBrokerProfile[]>(() => {
    return getAllMdxBrokers().map((b) => ({
      ...b,
      execution_model: sanitizeBrokerText(b.execution_model),
      summary: sanitizeBrokerText(b.summary),
      audit_notes: sanitizeBrokerText(b.audit_notes),
      pros: b.pros.map(sanitizeBrokerText),
      constraints: b.constraints.map(sanitizeBrokerText),
    }));
  }, []);

  const comparedPair = useMemo(() => {
    if (!comparison) return null;
    const parts = comparison.split("-vs-");
    if (parts.length !== 2) return null;
    const left = allBrokers.find((b) => b.slug === parts[0]);
    const right = allBrokers.find((b) => b.slug === parts[1]);
    return left && right ? ([left, right] as const) : null;
  }, [allBrokers, comparison]);

  const [searchQuery, setSearchQuery] = useState("");
  const [regulatorFilter, setRegulatorFilter] = useState("ALL");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    brokerName: "",
    licenseJurisdiction: "",
    targetRegions: "Global / MENA / APAC",
    inquiryType: "sponsorship",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const filteredBrokers = useMemo(() => {
    return allBrokers.filter((b) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesQ =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.regulators.some((r) => r.toLowerCase().includes(q)) ||
        b.license_ids.some((id) => id.toLowerCase().includes(q)) ||
        b.platforms.some((p) => p.toLowerCase().includes(q));
      const matchesReg =
        regulatorFilter === "ALL" ||
        (regulatorFilter === "UAE_MENA" &&
          b.regulators.some((r) => /DFSA|SCA|ADGM/i.test(r))) ||
        (regulatorFilter === "UK_EU" &&
          b.regulators.some((r) => /FCA|CYSEC/i.test(r))) ||
        (regulatorFilter === "GLOBAL_ECN" &&
          b.execution_model.toLowerCase().includes("ecn")) ||
        b.regulators.some((r) => r.toUpperCase().includes(regulatorFilter));
      return matchesQ && matchesReg;
    });
  }, [allBrokers, searchQuery, regulatorFilter]);

  const trackBrokerCta = (broker: MdxBrokerProfile, destination: string, isSponsored: boolean) => {
    const attr = getAttribution();
    try {
      void tracker.track(isSponsored ? "outbound_click" : "cta_click", {
        cta_label: broker.name,
        broker_slug: broker.slug,
        destination,
        sponsored: isSponsored,
        ...attr,
      });
      trackConversion("Lead", {
        label: broker.name,
        category: isSponsored ? "broker_partner_cta" : "broker_directory_cta",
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
    const cleanBroker = formData.brokerName.trim();
    if (!cleanEmail || !cleanBroker || !cleanName) return;

    setIsSubmitting(true);
    setError("");
    const attr = getAttribution();

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withAttribution({
            name: cleanName,
            email: cleanEmail,
            company: cleanBroker,
            lead_type: "broker_business_inquiry",
            leadType: "broker_business_inquiry",
            source_channel: attr.channel || "broker_directory",
            campaign_slug: attr.campaign,
            sponsor_id: attr.sponsor,
            notes: `Jurisdiction: ${formData.licenseJurisdiction || "Not specified"} | Regions: ${formData.targetRegions} | Service: ${formData.inquiryType} | Details: ${formData.message}`,
            metadata: {
              ...formData,
              source: "ifxtrades-broker-directory",
              path: window.location.pathname,
            },
          })
        ),
      });

      const json = (await response.json().catch(() => null)) as
        | { success?: boolean; error?: string }
        | null;

      if (!response.ok || (json && json.success === false)) {
        throw new Error(json?.error || `Lead service returned ${response.status}`);
      }

      try {
        void tracker.identify(cleanEmail, cleanEmail);
        void tracker.track("lead_submit", {
          lead_type: "broker_business_inquiry",
          email: cleanEmail,
          company: cleanBroker,
          inquiry_type: formData.inquiryType,
          target_regions: formData.targetRegions,
          ...attr,
        });
        trackConversion("Lead", {
          label: cleanBroker,
          category: "broker_business_inquiry",
          metadata: {
            inquiry_type: formData.inquiryType,
            target_regions: formData.targetRegions,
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
      setError(
        err instanceof Error && err.message
          ? err.message
          : "We could not submit your inquiry. Please email support@ifxtrades.com."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const seoTitle = comparedPair
    ? `${comparedPair[0].name} vs ${comparedPair[1].name} Raw Spreads, Licenses & Execution | IFXTrades`
    : "Regulated Broker Directory & Spread Benchmarks | IFXTrades";
  const seoPath = comparedPair && comparison ? `/brokers/compare/${comparison}` : "/brokers";
  const seoDescription = comparedPair
    ? `Side-by-side benchmark comparing ${comparedPair[0].name} (${comparedPair[0].raw_spread_eurusd.toFixed(2)}p EUR/USD, $${comparedPair[0].commission_per_lot_usd.toFixed(2)}/lot) against ${comparedPair[1].name} (${comparedPair[1].raw_spread_eurusd.toFixed(2)}p EUR/USD, $${comparedPair[1].commission_per_lot_usd.toFixed(2)}/lot).`
    : "Compare multi-regulated FX and CFD brokers by license credentials, raw EUR/USD and XAU/USD spreads, commissions per lot, minimum deposits, and supported platforms.";

  return (
    <>
      <PageMeta
        title={seoTitle}
        description={seoDescription}
        path={seoPath}
        keywords={[
          "regulated forex brokers directory",
          "raw ECN spread comparison",
          "ASIC FCA broker verification",
          "MT5 execution partner",
          "broker sponsorship CRM",
        ]}
        structuredData={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Broker Directory", path: "/brokers" },
          ...(comparedPair
            ? [{ name: `${comparedPair[0].name} vs ${comparedPair[1].name}`, path: seoPath }]
            : []),
        ])}
      />

      <div className="min-h-screen bg-[#05070B] pb-24 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <PageHero
          eyebrow="Broker Cost & License Audit"
          title={comparedPair ? `${comparedPair[0].name} vs ${comparedPair[1].name}` : "Broker Directory &"}
          accentTitle={comparedPair ? undefined : "Cost Benchmarks"}
          description={seoDescription}
          actions={
            <div className="flex flex-wrap gap-3">
              <a
                href="#business-inquiry"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                Sponsor or List a Venue <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                to="/calculators"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.14] bg-[#0B101B] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
              >
                Spread Cost Calculator{" "}
                <ArrowUpRight className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
              </Link>
            </div>
          }
          bottomSlot={
            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: "Vantage vs IC Markets",
                  to: "/brokers/compare/vantage-markets-institutional-vs-ic-markets-raw-pricing",
                },
                {
                  label: "Exness vs Pepperstone",
                  to: "/brokers/compare/exness-instant-settlement-vs-pepperstone-ecn-desk",
                },
                {
                  label: "IC Markets vs Exness",
                  to: "/brokers/compare/ic-markets-raw-pricing-vs-exness-instant-settlement",
                },
              ].map((cmp) => (
                <Link
                  key={cmp.to}
                  to={cmp.to}
                  className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                    seoPath === cmp.to
                      ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                      : "border-white/[0.12] bg-[#0B101B] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                  }`}
                >
                  {cmp.label}
                </Link>
              ))}
            </div>
          }
        />

        <div className="mx-auto max-w-[1440px] space-y-10 px-4 pt-10 sm:px-8 lg:px-10">
          {comparedPair && (
            <section className="rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    Side-by-Side Cost &amp; Registry Matrix
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {comparedPair[0].name} vs {comparedPair[1].name}
                  </h2>
                </div>
                <Link
                  to="/brokers"
                  className="rounded px-1 font-mono text-xs text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                >
                  View All Venues &rarr;
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                      <th className="py-3 pr-4">Metric</th>
                      {comparedPair.map((venue) => (
                        <th key={venue.slug} className="px-4 py-3 text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={getBrokerLogo(venue.slug)}
                              alt={`${venue.name} logo`}
                              onError={(e) => {
                                e.currentTarget.src = "/ifx-logo.svg";
                              }}
                              className="h-7 w-7 rounded-lg border border-white/[0.12] bg-[#05070B] p-1 object-contain [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                            />
                            <span>{venue.name}</span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08] text-[#E2E8F0] [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:text-slate-700">
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">Audit Score</td>
                      <td className="px-4 py-3 font-bold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        {comparedPair[0].trust_score.toFixed(1)} / 10
                      </td>
                      <td className="px-4 py-3 font-bold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        {comparedPair[1].trust_score.toFixed(1)} / 10
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">EUR/USD Raw Spread</td>
                      <td className="px-4 py-3">{comparedPair[0].raw_spread_eurusd.toFixed(2)} pips</td>
                      <td className="px-4 py-3">{comparedPair[1].raw_spread_eurusd.toFixed(2)} pips</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">XAU/USD Raw Spread</td>
                      <td className="px-4 py-3">{comparedPair[0].raw_spread_xauusd.toFixed(2)}</td>
                      <td className="px-4 py-3">{comparedPair[1].raw_spread_xauusd.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">Commission / Lot</td>
                      <td className="px-4 py-3">${comparedPair[0].commission_per_lot_usd.toFixed(2)}</td>
                      <td className="px-4 py-3">${comparedPair[1].commission_per_lot_usd.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">Execution Model</td>
                      <td className="px-4 py-3 text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                        {comparedPair[0].execution_model}
                      </td>
                      <td className="px-4 py-3 text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                        {comparedPair[1].execution_model}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">Regulators</td>
                      <td className="px-4 py-3">{comparedPair[0].regulators.join(", ")}</td>
                      <td className="px-4 py-3">{comparedPair[1].regulators.join(", ")}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">Min Deposit</td>
                      <td className="px-4 py-3">${comparedPair[0].min_deposit_usd}</td>
                      <td className="px-4 py-3">${comparedPair[1].min_deposit_usd}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">Venue Action</td>
                      {comparedPair.map((venue) => {
                        const isSponsored = Boolean(venue.sponsored_slug);
                        const destination = isSponsored
                          ? buildAttributedBrokerUrl(venue.website_url, venue.slug)
                          : "/calculators";
                        return (
                          <td key={venue.slug} className="px-4 py-3">
                            {isSponsored ? (
                              <a
                                href={destination}
                                rel="sponsored"
                                onClick={() => trackBrokerCta(venue, destination, true)}
                                className="inline-flex items-center gap-1.5 rounded-md bg-[#D4AF37] px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-[#05070B] transition-colors hover:bg-[#E6C25A]"
                              >
                                Partner Desk <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            ) : (
                              <Link
                                to={destination}
                                onClick={() => trackBrokerCta(venue, destination, false)}
                                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.14] px-3 py-1.5 font-mono text-[11px] uppercase text-[#E2E8F0] transition-colors hover:border-[#D4AF37]/60 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-800"
                              >
                                Model Spread <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Native Sponsored Directory Card */}
          <BrokerSponsorSlot placement="verified_brokers_directory" />

          {/* Interactive ECN Spread Drag Walkthrough */}
          <CinematicTerminalExplainer variant="brokers" />

          {/* Search & Regulator / Corridor Filter Controls */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="relative max-w-md flex-1">
              <label htmlFor="broker-directory-search" className="sr-only">
                Filter regulated brokers by name, platform, or license
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500"
                aria-hidden="true"
              />
              <input
                id="broker-directory-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by broker, platform (MT5/cTrader), or license..."
                className="min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#0B101B] py-2 pr-4 pl-10 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
              />
            </div>

            <div className="flex flex-wrap gap-2 font-mono text-[11px]" role="group" aria-label="Filter brokers by regulator">
              {[
                { id: "ALL", label: "All Venues" },
                { id: "ASIC", label: "ASIC" },
                { id: "FCA", label: "FCA" },
                { id: "DFSA", label: "DFSA (UAE)" },
                { id: "CySEC", label: "CySEC (EU)" },
                { id: "FSCA", label: "FSCA" },
                { id: "UAE_MENA", label: "MENA Corridor" },
                { id: "GLOBAL_ECN", label: "Raw ECN" },
              ].map((reg) => {
                const isSelected = regulatorFilter === reg.id;
                return (
                  <button
                    key={reg.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setRegulatorFilter(reg.id)}
                    className={`min-h-[36px] cursor-pointer rounded-md border px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                      isSelected
                        ? "border-[#D4AF37] bg-[#D4AF37]/15 font-bold text-[#D4AF37] [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                        : "border-white/[0.12] bg-[#0B101B] text-[#CBD5E1] hover:border-[#D4AF37]/40 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                    }`}
                  >
                    {reg.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* All-Venues Benchmark Comparison Matrix */}
          {filteredBrokers.length > 0 && (
            <section
              aria-label="Multi-venue broker spread and license comparison"
              className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-6 py-4 [[data-theme=pearl]_&]:border-slate-200">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    Live Benchmark Table
                  </div>
                  <h2 className="text-base font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Regulated Partner &amp; Venue Comparison
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-[#CBD5E1] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                  {filteredBrokers.length} audited venues
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#05070B]/60 text-[10.5px] uppercase tracking-wider text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-600">
                      <th className="px-5 py-3.5">Broker Venue</th>
                      <th className="px-4 py-3.5">Primary Licenses</th>
                      <th className="px-4 py-3.5">EUR/USD Raw</th>
                      <th className="px-4 py-3.5">XAU/USD Raw</th>
                      <th className="px-4 py-3.5">Comm / Lot</th>
                      <th className="px-4 py-3.5">Min Deposit</th>
                      <th className="px-4 py-3.5">Score</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-[#E2E8F0] [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:text-slate-700">
                    {filteredBrokers.map((broker) => {
                      const isSponsored = Boolean(broker.sponsored_slug);
                      const destination = isSponsored
                        ? buildAttributedBrokerUrl(broker.website_url, broker.slug)
                        : "/calculators";
                      return (
                        <tr
                          key={broker.slug}
                          className="transition-colors hover:bg-white/[0.02] [[data-theme=pearl]_&]:hover:bg-slate-50"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <img
                                src={getBrokerLogo(broker.slug)}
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
                                <div className="text-[10px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                                  {broker.platforms.slice(0, 3).join(" · ")}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-[11px]">
                            {broker.license_ids.slice(0, 2).join(", ") || broker.regulators.slice(0, 2).join(", ")}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            {broker.raw_spread_eurusd.toFixed(2)} p
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            {broker.raw_spread_xauusd.toFixed(2)}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                            ${broker.commission_per_lot_usd.toFixed(2)}
                          </td>
                          <td className="px-4 py-3.5">${broker.min_deposit_usd}</td>
                          <td className="px-4 py-3.5 font-bold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                            {broker.trust_score.toFixed(1)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {isSponsored ? (
                              <a
                                href={destination}
                                rel="sponsored"
                                onClick={() => trackBrokerCta(broker, destination, true)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#D4AF37] px-3 py-1.5 text-[10px] font-bold uppercase text-[#05070B] transition-colors hover:bg-[#E6C25A]"
                              >
                                Partner Desk <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <a
                                href={`#${broker.slug}`}
                                onClick={() => trackBrokerCta(broker, `#${broker.slug}`, false)}
                                className="inline-flex items-center gap-1 rounded-md border border-white/[0.14] px-3 py-1.5 text-[10px] font-semibold uppercase text-[#E2E8F0] transition-colors hover:border-[#D4AF37]/60 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-800"
                              >
                                Audit <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-white/[0.08] px-6 py-3 text-[11px] leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                Published spreads and commissions reflect standard raw-account benchmarks verified against broker schedules and regulatory registries. Entity protections, leverage caps, and onboarding eligibility vary by jurisdiction.
              </div>
            </section>
          )}

          {/* Detailed Audit Cards */}
          <div className="space-y-5">
            {filteredBrokers.map((broker) => {
              const isSponsored = Boolean(broker.sponsored_slug);
              const attributedPartnerUrl = buildAttributedBrokerUrl(broker.website_url, broker.slug);
              return (
                <article
                  id={broker.slug}
                  key={broker.slug}
                  className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
                >
                  <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-center [[data-theme=pearl]_&]:border-slate-200">
                    <div className="flex items-start gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#05070B] p-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                        <img
                          src={getBrokerLogo(broker.slug)}
                          alt={`${broker.name} logo`}
                          onError={(e) => {
                            e.currentTarget.src = "/ifx-logo.svg";
                          }}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-xl font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            {broker.name}
                          </h2>
                          <span className="rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                            SCORE {broker.trust_score.toFixed(1)} / 10
                          </span>
                          {isSponsored && (
                            <span className="rounded border border-[#10B981]/35 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
                              Sponsored Partner
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-[#CBD5E1] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                            Est. {broker.established_year} | {broker.headquarters}
                          </span>
                        </div>
                        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                          {broker.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {isSponsored ? (
                        <a
                          href={attributedPartnerUrl}
                          rel="sponsored"
                          onClick={() => trackBrokerCta(broker, attributedPartnerUrl, true)}
                          className="inline-flex min-h-[38px] items-center gap-2 rounded-md bg-[#D4AF37] px-4 py-2 font-mono text-[11px] font-bold uppercase text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                        >
                          Partner Desk <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <Link
                          to="/calculators"
                          onClick={() => trackBrokerCta(broker, "/calculators", false)}
                          className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-white/[0.14] px-4 py-2 font-mono text-[11px] uppercase text-[#E2E8F0] transition-colors hover:border-[#D4AF37]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                        >
                          Model Spread Cost <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Spec Grid */}
                  <div className="mt-5 grid grid-cols-2 gap-4 font-mono text-xs tabular-nums sm:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">EUR/USD RAW</div>
                      <div className="mt-1 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {broker.raw_spread_eurusd.toFixed(2)} pips
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">XAU/USD RAW</div>
                      <div className="mt-1 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {broker.raw_spread_xauusd.toFixed(2)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">COMM / LOT</div>
                      <div className="mt-1 font-bold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        ${broker.commission_per_lot_usd.toFixed(2)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">EXECUTION</div>
                      <div className="mt-1 truncate font-bold text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                        {broker.tier}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">MIN DEPOSIT</div>
                      <div className="mt-1 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        ${broker.min_deposit_usd}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[10px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">PLATFORMS</div>
                      <div className="mt-1 truncate font-bold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                        {broker.platforms.join(", ")}
                      </div>
                    </div>
                  </div>

                  {/* Strengths, Constraints & Regulatory Disclosures */}
                  <div className="mt-5 grid gap-5 border-t border-white/[0.08] pt-5 text-xs md:grid-cols-3 [[data-theme=pearl]_&]:border-slate-200">
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                        Audited Strengths
                      </div>
                      <ul className="mt-2 space-y-2 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        {broker.pros.map((pro) => (
                          <li key={pro} className="flex items-start gap-2">
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              aria-hidden="true"
                            />
                            <span>{pro}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300 [[data-theme=pearl]_&]:text-amber-800">
                        Material Constraints
                      </div>
                      <ul className="mt-2 space-y-2 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        {broker.constraints.map((c) => (
                          <li key={c} className="flex items-start gap-2">
                            <Minus
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300 [[data-theme=pearl]_&]:text-amber-700"
                              aria-hidden="true"
                            />
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                        Registry Credentials &amp; Notes
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {broker.regulators.map((r) => (
                          <span
                            key={r}
                            className="rounded border border-white/[0.10] bg-[#05070B] px-2 py-0.5 font-mono text-[10px] text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2 leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        {broker.audit_notes}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* B2B Broker Sponsorship & Growth Intake */}
          <section
            id="business-inquiry"
            className="grid gap-10 rounded-2xl border border-[#D4AF37]/25 bg-[#0B101B] p-6 sm:p-10 lg:grid-cols-[0.85fr_1.15fr] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white"
          >
            <div className="space-y-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                B2B Broker &amp; Prop-Firm Placements
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl [[data-theme=pearl]_&]:text-slate-900">
                Sponsored placements and IB operations
              </h2>
              <p className="text-xs leading-6 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Regulated brokers and prop firms can sponsor placements in our top bar, economic calendar, calculator cards, and broker directory, with impression and click reporting.
              </p>
              <div className="space-y-3 pt-2 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                <div className="flex items-center gap-2">
                  <Globe2 className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                  <span>Reach across MENA, APAC, Europe, and the UK</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                  <span>License details and disclosures checked before any placement goes live</span>
                </div>
              </div>
            </div>

            <div>
              {submitted ? (
                <div className="rounded-xl border border-[#10B981]/30 bg-[#05070B] p-8 text-center [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                  <h3 className="mt-3 text-lg font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Inquiry logged
                  </h3>
                  <p className="mt-1 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    We have recorded your venue details and will follow up by email.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                      Your Name
                      <input
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="mt-2 min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-4 py-2 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                        placeholder="Full name and role"
                      />
                    </label>
                    <label className="block text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                      Work Email
                      <input
                        required
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="mt-2 min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-4 py-2 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                        placeholder="partnerships@broker.com"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                      Brokerage or Prop Firm
                      <input
                        required
                        value={formData.brokerName}
                        onChange={(e) => setFormData({ ...formData, brokerName: e.target.value })}
                        placeholder="Entity name"
                        className="mt-2 min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-4 py-2 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                      />
                    </label>
                    <label className="block text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                      Regulators / License ID
                      <input
                        value={formData.licenseJurisdiction}
                        onChange={(e) => setFormData({ ...formData, licenseJurisdiction: e.target.value })}
                        placeholder="e.g., ASIC 428901, FCA, DFSA"
                        className="mt-2 min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-4 py-2 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                      Program Interest
                      <select
                        value={formData.inquiryType}
                        onChange={(e) => setFormData({ ...formData, inquiryType: e.target.value })}
                        className="mt-2 min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                      >
                        <option value="sponsorship">Sponsored Placements &amp; Webinars</option>
                        <option value="master_ib">Master-IB &amp; Volume Rebates</option>
                        <option value="liquidity_pilot">B2B Growth &amp; Liquidity Pilot</option>
                      </select>
                    </label>
                    <label className="block text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                      Target Regions
                      <select
                        value={formData.targetRegions}
                        onChange={(e) => setFormData({ ...formData, targetRegions: e.target.value })}
                        className="mt-2 min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                      >
                        <option value="Global / MENA / APAC">Global / MENA / APAC</option>
                        <option value="UAE / GCC">UAE / GCC (MENA)</option>
                        <option value="UK / Europe">UK / Europe</option>
                        <option value="APAC / India / Singapore">APAC / India / Singapore</option>
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    Details
                    <textarea
                      rows={3}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Target regions, preferred placements, or IB program terms"
                      className="mt-2 w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-4 py-2 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                    />
                  </label>
                  {error && (
                    <p role="alert" className="text-xs text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting..." : "Send inquiry"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              )}
            </div>
          </section>

          {/* Permanent Non-Broker Compliance Disclaimer */}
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

export default Brokers;
