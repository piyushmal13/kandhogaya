import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Globe2,
  Search,
  ShieldCheck,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { CinematicTerminalExplainer } from "../components/explainers/CinematicTerminalExplainer";
import { withAttribution } from "../lib/attribution";
import { getAllMdxBrokers } from "../lib/content/mdxEngine";
import { breadcrumbSchema } from "../utils/structuredData";

export const Brokers: React.FC = () => {
  const { comparison } = useParams<{ comparison?: string }>();
  const allBrokers = useMemo(() => getAllMdxBrokers(), []);
  const comparedPair = useMemo(() => {
    if (!comparison) return null;
    const parts = comparison.split("-vs-");
    if (parts.length !== 2) return null;
    const left = allBrokers.find((b) => b.slug === parts[0]);
    const right = allBrokers.find((b) => b.slug === parts[1]);
    return left && right ? [left, right] as const : null;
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.brokerName.trim() || !formData.name.trim()) return;
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withAttribution({
          name: formData.name,
          email: formData.email,
          company: formData.brokerName,
          leadType: "broker_business_inquiry",
          notes: `Jurisdiction: ${formData.licenseJurisdiction || "Not specified"} | Regions: ${formData.targetRegions} | Service: ${formData.inquiryType} | Details: ${formData.message}`,
          metadata: { ...formData, source: "ifxtrades-broker-directory" },
        })),
      });
      if (!response.ok) throw new Error(`Lead service returned ${response.status}`);
      setSubmitted(true);
    } catch {
      setError("We could not submit your inquiry. Please email support@ifxtrades.com.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const seoTitle = comparedPair
    ? `${comparedPair[0].name} vs ${comparedPair[1].name} Raw Spreads, Licenses & Execution | IFXTrades`
    : "Broker Audit Directory & Cost Benchmarks | IFXTrades";
  const seoPath = comparedPair && comparison ? `/brokers/compare/${comparison}` : "/brokers";
  const seoDescription = comparedPair
    ? `Head-to-head execution audit comparing ${comparedPair[0].name} (${comparedPair[0].raw_spread_eurusd.toFixed(2)}p EUR/USD, ${comparedPair[0].avg_execution_ms}ms) against ${comparedPair[1].name} (${comparedPair[1].raw_spread_eurusd.toFixed(2)}p EUR/USD, ${comparedPair[1].avg_execution_ms}ms).`
    : "Compare multi-regulated FX and CFD execution venues by license credentials, raw ECN spreads, commissions, latency benchmarks, and trading platforms.";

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
          ...(comparedPair ? [{ name: `${comparedPair[0].name} vs ${comparedPair[1].name}`, path: seoPath }] : []),
        ])}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Header Band */}
        <section className="border-b border-white/[0.08] bg-[#06080D] pt-6 pb-10 sm:pt-10 sm:pb-12">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="max-w-3xl space-y-4">
                <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <Building2 className="h-3.5 w-3.5" /> Execution Venue &amp; Regulation Audit
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                  {comparedPair
                    ? `${comparedPair[0].name} vs ${comparedPair[1].name}`
                    : "Broker Directory & Cost Benchmarks"}
                </h1>
                <p className="text-sm leading-7 text-slate-300 sm:text-base">
                  {seoDescription}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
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
                      className={`rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                        seoPath === cmp.to
                          ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                          : "border-white/10 bg-[#0D121D] text-slate-400 hover:text-white"
                      }`}
                    >
                      {cmp.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href="#business-inquiry"
                  className="inline-flex items-center gap-2 rounded-md bg-[#D4AF37] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91]"
                >
                  List / Sponsor a Venue <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  to="/calculators"
                  className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-[#0D121D] px-5 py-3 font-mono text-xs font-semibold uppercase tracking-wider text-white hover:border-[#D4AF37]/50"
                >
                  Spread Cost Calculator <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1440px] space-y-10 px-5 pt-10 sm:px-8 lg:px-10">
          {comparedPair && (
            <section className="rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                    Side-by-Side Execution Matrix
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-white">
                    {comparedPair[0].name} vs {comparedPair[1].name}
                  </h2>
                </div>
                <Link to="/brokers" className="font-mono text-xs text-slate-400 hover:text-white">
                  View All Venues &rarr;
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-2.5 pr-4">Metric</th>
                      <th className="py-2.5 px-4 text-white">{comparedPair[0].name}</th>
                      <th className="py-2.5 pl-4 text-white">{comparedPair[1].name}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300">
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-400">Trust Score</td>
                      <td className="py-2.5 px-4 font-bold text-[#D4AF37]">{comparedPair[0].trust_score.toFixed(1)} / 10</td>
                      <td className="py-2.5 pl-4 font-bold text-[#D4AF37]">{comparedPair[1].trust_score.toFixed(1)} / 10</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-400">EUR/USD Raw Spread</td>
                      <td className="py-2.5 px-4">{comparedPair[0].raw_spread_eurusd.toFixed(2)} pips</td>
                      <td className="py-2.5 pl-4">{comparedPair[1].raw_spread_eurusd.toFixed(2)} pips</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-400">XAU/USD Raw Spread</td>
                      <td className="py-2.5 px-4">{comparedPair[0].raw_spread_xauusd.toFixed(2)}</td>
                      <td className="py-2.5 pl-4">{comparedPair[1].raw_spread_xauusd.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-400">Commission / Lot</td>
                      <td className="py-2.5 px-4">${comparedPair[0].commission_per_lot_usd.toFixed(2)}</td>
                      <td className="py-2.5 pl-4">${comparedPair[1].commission_per_lot_usd.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-400">Avg Execution Fill</td>
                      <td className="py-2.5 px-4 text-[#38BDF8]">{comparedPair[0].avg_execution_ms} ms</td>
                      <td className="py-2.5 pl-4 text-[#38BDF8]">{comparedPair[1].avg_execution_ms} ms</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-400">Regulators</td>
                      <td className="py-2.5 px-4">{comparedPair[0].regulators.join(", ")}</td>
                      <td className="py-2.5 pl-4">{comparedPair[1].regulators.join(", ")}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-400">Min Deposit</td>
                      <td className="py-2.5 px-4">${comparedPair[0].min_deposit_usd}</td>
                      <td className="py-2.5 pl-4">${comparedPair[1].min_deposit_usd}</td>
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
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by broker, platform (MT5/cTrader), or license..."
                className="w-full rounded-lg border border-white/10 bg-[#0D121D] py-2.5 pl-10 pr-4 text-xs text-white outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              {[
                { id: "ALL", label: "All Venues" },
                { id: "ASIC", label: "ASIC" },
                { id: "FCA", label: "FCA" },
                { id: "DFSA", label: "DFSA (UAE)" },
                { id: "CySEC", label: "CySEC (EU)" },
                { id: "FSCA", label: "FSCA" },
                { id: "UAE_MENA", label: "MENA Corridor" },
                { id: "GLOBAL_ECN", label: "Raw ECN" },
              ].map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setRegulatorFilter(reg.id)}
                  className={`rounded-md border px-3 py-1.5 transition ${regulatorFilter === reg.id
                    ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                    : "border-white/10 bg-[#0D121D] text-slate-400 hover:text-white"
                    }`}
                >
                  {reg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Detailed Audit Cards */}
          <div className="space-y-5">
            {filteredBrokers.map((broker) => (
              <article
                id={broker.slug}
                key={broker.slug}
                className="rounded-xl border border-white/[0.1] bg-[#0D121D] p-6 sm:p-7"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xl font-semibold text-white">{broker.name}</h2>
                      <span className="rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#D4AF37]">
                        SCORE {broker.trust_score.toFixed(1)} / 10
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        Est. {broker.established_year} | {broker.headquarters}
                      </span>
                    </div>
                    <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-300">
                      {broker.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {broker.sponsored_slug ? (
                      <a
                        href={broker.website_url}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#D4AF37] px-4 py-2 font-mono text-[11px] font-bold uppercase text-[#06080D] hover:bg-[#E8CC91]"
                      >
                        Partner Desk <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <Link
                        to="/calculators"
                        className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-4 py-2 font-mono text-[11px] uppercase text-slate-200 hover:border-[#D4AF37]"
                      >
                        Model Spread Cost <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>

                {/* Spec Grid */}
                <div className="mt-5 grid grid-cols-2 gap-4 font-mono text-xs sm:grid-cols-4 lg:grid-cols-6">
                  <div className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3">
                    <div className="text-[10px] text-slate-500">EUR/USD RAW</div>
                    <div className="mt-1 font-bold text-white">{broker.raw_spread_eurusd.toFixed(2)} pips</div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3">
                    <div className="text-[10px] text-slate-500">XAU/USD RAW</div>
                    <div className="mt-1 font-bold text-white">{broker.raw_spread_xauusd.toFixed(2)}</div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3">
                    <div className="text-[10px] text-slate-500">COMM / LOT</div>
                    <div className="mt-1 font-bold text-[#D4AF37]">${broker.commission_per_lot_usd.toFixed(2)}</div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3">
                    <div className="text-[10px] text-slate-500">AVG FILL</div>
                    <div className="mt-1 font-bold text-[#38BDF8]">{broker.avg_execution_ms} ms</div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3">
                    <div className="text-[10px] text-slate-500">MIN DEPOSIT</div>
                    <div className="mt-1 font-bold text-white">${broker.min_deposit_usd}</div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#06080D] p-3">
                    <div className="text-[10px] text-slate-500">PLATFORMS</div>
                    <div className="mt-1 truncate font-bold text-emerald-400">
                      {broker.platforms.join(", ")}
                    </div>
                  </div>
                </div>

                {/* Strengths, Constraints & Regulatory Disclosures */}
                <div className="mt-5 grid gap-5 border-t border-white/[0.06] pt-5 md:grid-cols-3 text-xs">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Audited Strengths
                    </div>
                    <ul className="mt-2 space-y-1.5 text-slate-300">
                      {broker.pros.map((pro) => (
                        <li key={pro} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      Material Constraints
                    </div>
                    <ul className="mt-2 space-y-1.5 text-slate-400">
                      {broker.constraints.map((c) => (
                        <li key={c}> | {c}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Registry Credentials &amp; Notes
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {broker.regulators.map((r) => (
                        <span
                          key={r}
                          className="rounded border border-white/10 bg-[#06080D] px-2 py-0.5 font-mono text-[10px] text-slate-300"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 leading-relaxed text-slate-400">{broker.audit_notes}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* B2B Broker Sponsorship & Growth Intake */}
          <section
            id="business-inquiry"
            className="grid gap-10 rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-6 sm:p-10 lg:grid-cols-[0.85fr_1.15fr]"
          >
            <div className="space-y-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                B2B Broker &amp; Prop-Firm CRM Intake
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Sponsor placements, IB operations &amp; technical discovery
              </h2>
              <p className="text-xs leading-6 text-slate-300">
                Brokers and prop firms may request placement inside our Top Liquidity Bar, Economic Calendar, Calculator native cards, or Verified Directory with transparent impression and CTR telemetry.
              </p>
              <div className="space-y-2.5 pt-2 text-xs text-slate-300">
                <div className="flex items-center gap-2.5">
                  <Globe2 className="h-4 w-4 text-[#D4AF37]" /> MENA, APAC, Europe &amp; UK corridor reach
                </div>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" /> Disclosures &amp; regulatory licenses verified prior to activation
                </div>
              </div>
            </div>

            <div>
              {submitted ? (
                <div className="rounded-xl border border-emerald-500/30 bg-[#06080D] p-8 text-center">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" />
                  <h3 className="mt-3 text-lg font-semibold text-white">Inquiry Logged to CRM</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Your organization request has entered the IFXTrades B2B Sponsorship register.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs text-slate-300">
                      Your Name
                      <input
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                        placeholder="Full name & title"
                      />
                    </label>
                    <label className="block text-xs text-slate-300">
                      Work Email
                      <input
                        required
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                        placeholder="partnerships@broker.com"
                      />
                    </label>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs text-slate-300">
                      Brokerage / Prop Firm Name
                      <input
                        required
                        value={formData.brokerName}
                        onChange={(e) => setFormData({ ...formData, brokerName: e.target.value })}
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                      />
                    </label>
                    <label className="block text-xs text-slate-300">
                      Primary Regulators / License ID
                      <input
                        value={formData.licenseJurisdiction}
                        onChange={(e) => setFormData({ ...formData, licenseJurisdiction: e.target.value })}
                        placeholder="e.g. ASIC 428901, FCA, DFSA"
                        className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                      />
                    </label>
                  </div>
                  <label className="block text-xs text-slate-300">
                    Scope Details
                    <textarea
                      rows={3}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Target regions, sponsored slot preference, or IB program terms"
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                    />
                  </label>
                  {error && <p className="text-xs text-rose-400">{error}</p>}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91] disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting..." : "Send Partnership Inquiry"} <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>
          </section>

          {/* Permanent Non-Broker Compliance Disclaimer */}
          <div className="rounded-xl border border-white/10 bg-[#0D121D] px-5 py-4 text-xs leading-relaxed text-[#CBD5E1] flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#D4AF37] mt-0.5" />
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
