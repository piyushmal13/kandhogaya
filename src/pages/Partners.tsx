import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  DollarSign,
  TrendingUp,
  Award,
  Zap,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Share2,
  Code2,
  BarChart3,
  Layers,
  Check,
  Send
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { withAttribution } from "../lib/attribution";
import { tracker } from "../core/tracker";
import { trackConversion } from "../lib/tracking";

export const Partners: React.FC = () => {
  // Calculator state (Single IB + Master IB Sub-IB Network Modeling)
  const [partnerMode, setPartnerMode] = useState<"ib" | "master_ib">("ib");
  const [activeTraders, setActiveTraders] = useState<number>(35);
  const [subIbsCount, setSubIbsCount] = useState<number>(8);
  const [avgLots, setAvgLots] = useState<number>(20);
  const [rebatePerLot, setRebatePerLot] = useState<number>(6);
  const [survivalLift, setSurvivalLift] = useState<boolean>(true);
  const [refSlug, setRefSlug] = useState<string>("DESK-PARTNER-01");

  // Application Form state
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    channel: "",
    audienceSize: "5k-25k",
    notes: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Calculator calculations (Factoring 1.4x lifetime retention uplift with Tradebook Guardrails)
  const retentionMultiplier = survivalLift ? 1.4 : 1.0;
  const directLots = Math.round(activeTraders * avgLots * retentionMultiplier);
  const subIbOverrideLots = partnerMode === "master_ib" ? Math.round(subIbsCount * 15 * avgLots * retentionMultiplier) : 0;
  const totalLots = directLots + subIbOverrideLots;
  const monthlyEarnings = Math.round(directLots * rebatePerLot + subIbOverrideLots * 2);
  const annualEarnings = monthlyEarnings * 12;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.name) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withAttribution({
          name: formData.name,
          email: formData.email,
          leadType: partnerMode === "master_ib" ? "master_ib_network" : "partner_ib",
          company: formData.channel,
          notes: `Mode: ${partnerMode} | Audience: ${formData.audienceSize} | Details: ${formData.notes}`,
          metadata: { ...formData, partnerMode, projectedLots: totalLots, refSlug }
        }))
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || (json && json.success === false)) {
        throw new Error(json?.error || `Application submission failed (${response.status}).`);
      }
      void tracker.identify(formData.email.trim(), formData.email.trim());
      void tracker.track("lead_submit", {
        lead_type: partnerMode === "master_ib" ? "master_ib_network" : "partner_ib",
        email: formData.email.trim(),
        projected_lots: totalLots,
      });
      trackConversion("Lead", {
        label: partnerMode,
        category: "partner_inquiry",
        metadata: { projected_lots: totalLots },
      });
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err?.message || "Unable to submit application right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Introducing Broker & Partner Program | IFXTrades"
        description="Partner with IFXTrades. Connect your trading community with Tradebook Pro, risk auditing tools, and tiered partner broker rebates. Estimate your monthly volume."
        path="/partners"
        keywords={[
          "forex master IB program",
          "forex influencer partnership",
          "trading rebate calculator",
          "algo IB partnership",
          "institutional broker affiliate"
        ]}
      />

      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-24">
        <PageHero
          eyebrow="Partner & IB Network"
          title="Partner tools and"
          accentTitle="volume rebates for IBs."
          description="Give your traders Tradebook Pro risk guardrails and strategy auditing, and earn up to $8 per standard lot across partner broker accounts."
          actions={
            <div className="flex flex-wrap gap-2.5">
              <a
                href="#calculator"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91] transition shadow-lg shadow-[#D4AF37]/20"
              >
                <DollarSign className="w-4 h-4" /> Estimate Rebates
              </a>
              <a
                href="#apply-form"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-[#0E1628] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-white hover:border-[#D4AF37]/50 transition"
              >
                Apply as Master IB <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          }
        />

        {/* Section 1: Interactive Sub-IB & Creator Revenue Calculator */}
        <section id="calculator" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-[#0E1628] border border-[#D4AF37]/30 rounded-3xl p-6 sm:p-10 relative overflow-hidden">
            <div className="max-w-2xl mb-8">
              <span className="font-mono text-[11px] font-bold uppercase text-[#D4AF37] tracking-[0.2em]">Rebate Estimator</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1">
                IB &amp; Creator Rebate Calculator
              </h2>
              <p className="text-xs sm:text-sm text-[#D1D5DB] mt-2">
                Model monthly and annual payouts from active referred traders, monthly lot volume, and sub-IB overrides.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Sliders Area */}
              <div className="lg:col-span-7 space-y-6 bg-[#06080D] border border-white/10 rounded-2xl p-6 sm:p-8">
                {/* Mode Toggle: Single IB vs Master IB Network */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div className="inline-flex rounded-lg border border-white/10 bg-[#0D121D] p-1 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPartnerMode("ib")}
                      className={`px-3 py-1.5 rounded-md font-bold transition ${partnerMode === "ib" ? "bg-[#D4AF37] text-[#06080D]" : "text-[#CBD5E1] hover:text-white"}`}
                    >
                      Direct Introducing Broker
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartnerMode("master_ib")}
                      className={`px-3 py-1.5 rounded-md font-bold transition ${partnerMode === "master_ib" ? "bg-[#D4AF37] text-[#06080D]" : "text-[#CBD5E1] hover:text-white"}`}
                    >
                      Master IB (+Sub-IB Override)
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 font-mono text-[11px] text-emerald-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={survivalLift}
                      onChange={(e) => setSurvivalLift(e.target.checked)}
                      className="accent-emerald-400"
                    />
                    Modelled Assumption: Tradebook Survival Lift (+40% LTV)
                  </label>
                </div>

                {partnerMode === "master_ib" && (
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs font-bold text-[#E2E8F0] uppercase tracking-wider">
                        Sub-IB Desk Nodes ($2/lot override)
                      </label>
                      <span className="text-lg font-mono font-black text-emerald-400">{subIbsCount} Sub-IBs</span>
                    </div>
                    <input
                      type="range"
                      min="2"
                      max="100"
                      step="1"
                      value={subIbsCount}
                      onChange={(e) => setSubIbsCount(Number(e.target.value))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                )}

                {/* Slider 1: Active Traders */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-[#E2E8F0] uppercase tracking-wider">
                      Active Referred Traders
                    </label>
                    <span className="text-lg font-mono font-black text-[#D4AF37]">{activeTraders} Traders</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="300"
                    step="5"
                    value={activeTraders}
                    onChange={(e) => setActiveTraders(Number(e.target.value))}
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#CBD5E1] mt-1">
                    <span>5 Traders</span>
                    <span>150 Traders</span>
                    <span>300+ Traders</span>
                  </div>
                </div>

                {/* Slider 2: Monthly Lots per Trader */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-[#E2E8F0] uppercase tracking-wider">
                      Average Monthly Volume / Trader
                    </label>
                    <span className="text-lg font-mono font-black text-[#38BDF8]">{avgLots} Lots / Mo</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="100"
                    step="5"
                    value={avgLots}
                    onChange={(e) => setAvgLots(Number(e.target.value))}
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#CBD5E1] mt-1">
                    <span>5 Lots</span>
                    <span>50 Lots</span>
                    <span>100 Lots</span>
                  </div>
                </div>

                {/* Rebate Tier Selection */}
                <div>
                  <label className="block text-xs font-bold text-[#E2E8F0] uppercase tracking-wider mb-2">
                    Rebate Allocation Tier
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { rate: 4, tier: "Standard ($4/lot)" },
                      { rate: 6, tier: "Pro IB ($6/lot)" },
                      { rate: 8, tier: "Master ($8/lot)" }
                    ].map((t) => (
                      <button
                        key={t.rate}
                        type="button"
                        onClick={() => setRebatePerLot(t.rate)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold uppercase transition-all ${rebatePerLot === t.rate
                            ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20 font-black"
                            : "bg-[#0D121D] text-[#CBD5E1] border border-white/10 hover:border-white/20"
                          }`}
                      >
                        {t.tier}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Output Card */}
              <div className="fi-terminal-card lg:col-span-5 bg-gradient-to-br from-[#06080D] to-[#0A1628] border border-white/10 rounded-2xl p-6 sm:p-8 text-center">
                <div className="text-xs text-[#CBD5E1] uppercase tracking-wider font-semibold">Total Monthly Volume</div>
                <div className="text-xl font-mono font-bold text-slate-200 mt-1">
                  {totalLots.toLocaleString()} Lots / Month
                </div>

                <div className="my-6 pt-6 border-t border-white/10">
                  <div className="text-xs text-[#D4AF37] uppercase tracking-wider font-bold">Estimated Monthly Rebates</div>
                  <div className="text-4xl sm:text-5xl font-mono font-black text-white mt-2">
                    ${monthlyEarnings.toLocaleString()}
                    <span className="text-sm font-sans text-[#CBD5E1] font-normal"> / mo</span>
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                  <div className="text-[11px] text-[#CBD5E1] uppercase">Annualized Payout Estimate</div>
                  <div className="text-2xl font-mono font-black text-emerald-400 mt-1">
                    ${annualEarnings.toLocaleString()} / year
                  </div>
                </div>

                <a
                  href="#apply-form"
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all"
                >
                  Apply for Partner Tier <ArrowRight className="w-3.5 h-3.5" />
                </a>

                <div className="mt-4 rounded-xl border border-white/10 bg-[#06080D] p-3 text-left font-mono text-[10px]">
                  <div className="flex items-center justify-between text-[#CBD5E1] uppercase mb-1">
                    <span>Referral Link Preview</span>
                    <Link to="/brokers" className="text-[#D4AF37] hover:underline">
                      Vetted Partner Venues →
                    </Link>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={refSlug}
                      onChange={(e) => setRefSlug(e.target.value.replace(/[^a-zA-Z0-9-_]/g, ""))}
                      aria-label="Partner referral code"
                      className="w-28 rounded border border-white/10 bg-[#0D121D] px-2 py-1 text-white"
                    />
                    <span className="flex-1 text-[#38BDF8] truncate">
                      https://www.ifxtrades.com/journal?ref={refSlug || "IFX"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(`https://www.ifxtrades.com/journal?ref=${refSlug || "IFX"}`);
                      }}
                      className="rounded border border-white/15 bg-white/[0.06] px-2 py-1 text-[10px] font-bold text-white hover:border-[#D4AF37]/50 cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Partner Growth Toolkit */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Partner Infrastructure</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1">
              What partners get
            </h2>
            <p className="text-xs sm:text-sm text-[#D1D5DB] mt-2">
              Tools that keep referred traders active longer instead of blowing accounts in week one.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mb-4">
                <Code2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Co-Branded Tools</h3>
              <p className="text-xs text-[#D1D5DB] mt-2 leading-relaxed">
                Share co-branded access to the Strategy Risk Auditor and custom algo intake. Traders verify their account through your referral tag.
              </p>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center mb-4">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Longer Account Survival</h3>
              <p className="text-xs text-[#D1D5DB] mt-2 leading-relaxed">
                Missing stop-loss alerts and daily drawdown caps in Tradebook Pro help referred traders keep risk contained, which keeps monthly lot volume steady.
              </p>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-4">
                <Share2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Direct Daily Payouts</h3>
              <p className="text-xs text-[#D1D5DB] mt-2 leading-relaxed">
                Partner broker tracking logs attributed lots with no clawbacks or high withdrawal minimums. Settle payouts in USDT or by bank wire.
              </p>
            </div>
          </div>
        </section>

        {/* Live Sponsored Partner Directory Slot */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-4">
          <BrokerSponsorSlot placement="verified_brokers_directory" variant="inline" />
        </section>

        {/* Section 3: Partner Application Form */}
        <section id="apply-form" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="bg-[#0D121D] border border-white/10 rounded-3xl p-8 sm:p-10">
            {submitted ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">Application received</h3>
                <p className="text-xs text-[#D1D5DB] mt-2 leading-relaxed">
                  Our partner desk will review your channel details and email your tracking link and rebate terms within one business day.
                </p>
              </div>
            ) : (
              <div>
                <div className="text-center mb-8">
                  <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Partner Intake</span>
                  <h3 className="text-2xl font-bold text-white mt-1">
                    Apply as an IB or Master IB
                  </h3>
                  <p className="text-xs text-[#D1D5DB] mt-1">
                    Request tiered broker rebate schedules and co-branded Tradebook access for your community.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {submitError && (
                    <div role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                      {submitError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] text-[#CBD5E1] uppercase font-semibold mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Your full name"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#CBD5E1] uppercase font-semibold mb-1">
                        Work Email
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="you@company.com"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] text-[#CBD5E1] uppercase font-semibold mb-1">
                        Channel or Community URL
                      </label>
                      <input
                        type="text"
                        value={formData.channel}
                        onChange={(e) => setFormData({ ...formData, channel: e.target.value })}
                        placeholder="t.me/yourgroup or youtube.com/@channel"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#CBD5E1] uppercase font-semibold mb-1">
                        Audience Size
                      </label>
                      <select
                        value={formData.audienceSize}
                        onChange={(e) => setFormData({ ...formData, audienceSize: e.target.value })}
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      >
                        <option value="1k-5k">1,000 to 5,000 Traders</option>
                        <option value="5k-25k">5,000 to 25,000 Traders</option>
                        <option value="25k-100k">25,000 to 100,000 Traders</option>
                        <option value="100k+">100,000+ Traders</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#CBD5E1] uppercase font-semibold mb-1">
                      Markets &amp; Notes
                    </label>
                    <textarea
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Markets you cover (gold, FX, crypto, prop-firm prep)..."
                      className="w-full bg-[#06080D] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting..." : "Submit Partner Application"}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </section>

        {/* Permanent Non-Broker Compliance Disclaimer */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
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

export default Partners;
