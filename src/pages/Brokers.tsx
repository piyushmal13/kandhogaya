import React, { useState } from "react";
import { Link } from "react-router-dom";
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
import { getAttribution, withAttribution } from "../lib/attribution";
import { trackConversion } from "../lib/tracking";
import { tracker } from "../core/tracker";
export const Brokers: React.FC = () => {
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
        | { success?: boolean; persisted?: boolean; error?: string }
        | null;

      if (!response.ok || !json?.success || !json.persisted) {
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

  return (
    <>
      <PageMeta title="Business enquiries | IFXTrades" path="/brokers" description="Contact the IFXTrades team about a business proposal." />
      <div className="min-h-screen bg-[#05070B] pb-24 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <PageHero eyebrow="IFXTrades" title="Business" accentTitle="enquiries"
          description="For commercial proposals, contact our team below. For community collaborations, visit Partnerships."
          actions={<Link className="rounded-full bg-[#D4AF37] px-5 py-3 text-black" to="/partners">Community partnerships</Link>} />
        <div className="mx-auto max-w-6xl space-y-8 px-4 pt-8">
          <section
            id="business-inquiry"
            className="grid gap-10 rounded-2xl border border-[#D4AF37]/25 bg-[#0B101B] p-6 sm:p-10 lg:grid-cols-[0.85fr_1.15fr] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white"
          >
            <div className="space-y-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                B2B Broker &amp; Prop-Firm Placements
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl [[data-theme=pearl]_&]:text-slate-900">
                Submit a proposal
              </h2>
              <p className="text-xs leading-6 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Include your licence jurisdiction, audience and proposal. Submitting a request does not imply an endorsement.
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
