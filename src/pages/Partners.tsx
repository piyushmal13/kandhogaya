import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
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
  Cpu,
  BarChart3,
  Layers,
  Check,
  Send
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { withAttribution } from "../lib/attribution";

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
        title="Global Influencer & Master-IB Partner Portal | IFXTrades"
        description="Partner with IFXTrades. Monetize your trading community with institutional MQL5 algorithms, co-branded tools, and high-volume partner broker rebates. Calculate your revenue potential."
        path="/partners"
        keywords={[
          "forex master IB program",
          "forex influencer partnership",
          "trading rebate calculator",
          "algo IB partnership",
          "institutional broker affiliate"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Header Hero */}
        <section className="relative pt-8 pb-12 sm:pt-10 sm:pb-14 border-b border-white/5 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.08),transparent_70%)] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-black uppercase tracking-[0.2em] mb-4">
              <Users className="w-4 h-4" /> Global Partner Network
            </div>

            <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
              Scale Your Trading Community. <br />
              <span className="text-[#D4AF37]">Capture High-Volume Rebates.</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto mt-4 leading-relaxed font-sans">
              Stop pitching low-converting signal groups. Provide your community with institutional quantitative research, prop-safe algorithmic systems, and earn up to $8/lot in automated monthly partner rebates.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
              <a
                href="#calculator"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-wider hover:bg-white transition-all shadow-lg shadow-[#D4AF37]/20"
              >
                <DollarSign className="w-4 h-4" /> Calculate Your Earnings
              </a>
              <a
                href="#apply-form"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0D121D] text-white border border-white/10 hover:border-[#D4AF37]/40 font-bold text-xs uppercase tracking-wider transition-all"
              >
                Apply as a Master IB <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* Section 1: Interactive Sub-IB & Creator Revenue Calculator */}
        <section id="calculator" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="bg-[#0D121D] border border-[#D4AF37]/30 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Live Revenue Projection</span>
              <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight mt-1">
                Sub-IB & Creator Earnings Calculator
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-2">
                Estimate your monthly and annual income based on active referred traders trading with automated algorithms or manual desk execution.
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
                      className={`px-3 py-1.5 rounded-md font-bold transition ${partnerMode === "ib" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white"}`}
                    >
                      Direct Introducing Broker
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartnerMode("master_ib")}
                      className={`px-3 py-1.5 rounded-md font-bold transition ${partnerMode === "master_ib" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white"}`}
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
                    Tradebook Survival Lift (+40% LTV)
                  </label>
                </div>

                {partnerMode === "master_ib" && (
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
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
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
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
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>5 Traders</span>
                    <span>150 Traders</span>
                    <span>300+ Traders</span>
                  </div>
                </div>

                {/* Slider 2: Monthly Lots per Trader */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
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
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>5 Lots</span>
                    <span>50 Lots</span>
                    <span>100 Lots</span>
                  </div>
                </div>

                {/* Rebate Tier Selection */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                    Rebate Allocation Tier
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { rate: 4, tier: "Standard Tier ($4/lot)" },
                      { rate: 6, tier: "Pro IB Tier ($6/lot)" },
                      { rate: 8, tier: "Institutional Tier ($8/lot)" }
                    ].map((t) => (
                      <button
                        key={t.rate}
                        type="button"
                        onClick={() => setRebatePerLot(t.rate)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold uppercase transition-all ${rebatePerLot === t.rate
                            ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20 font-black"
                            : "bg-[#0D121D] text-slate-400 border border-white/10 hover:border-white/20"
                          }`}
                      >
                        {t.tier}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Output Card */}
              <div className="lg:col-span-5 bg-gradient-to-br from-[#06080D] to-[#0A1628] border border-white/10 rounded-2xl p-6 sm:p-8 text-center">
                <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Total Monthly Volume</div>
                <div className="text-xl font-mono font-bold text-slate-200 mt-1">
                  {totalLots.toLocaleString()} Lots / Month
                </div>

                <div className="my-6 pt-6 border-t border-white/10">
                  <div className="text-xs text-[#D4AF37] uppercase tracking-wider font-bold">Estimated Monthly Rebates</div>
                  <div className="text-4xl sm:text-5xl font-mono font-black text-white mt-2">
                    ${monthlyEarnings.toLocaleString()}
                    <span className="text-sm font-sans text-slate-400 font-normal"> / mo</span>
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-4 border border-white/5">
                  <div className="text-[11px] text-slate-400 uppercase">Annualized Revenue Potential</div>
                  <div className="text-2xl font-mono font-black text-emerald-400 mt-1">
                    ${annualEarnings.toLocaleString()} / year
                  </div>
                </div>

                <a
                  href="#apply-form"
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all"
                >
                  Lock In Your Partner Tier <ArrowRight className="w-3.5 h-3.5" />
                </a>

                <div className="mt-4 rounded-xl border border-white/10 bg-[#06080D] p-3 text-left font-mono text-[10px]">
                  <div className="text-slate-400 uppercase mb-1">Instant Co-Branded Funnel Tag Preview</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={refSlug}
                      onChange={(e) => setRefSlug(e.target.value.replace(/[^a-zA-Z0-9-_]/g, ""))}
                      aria-label="Partner referral code"
                      className="w-32 rounded border border-white/10 bg-[#0D121D] px-2 py-1 text-white"
                    />
                    <span className="text-[#38BDF8] truncate">
                      https://www.ifxtrades.com/journal?ref={refSlug || "IFX"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Partner Growth Toolkit */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Partner Technology Ecosystem</span>
            <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight mt-1">
              What IFXTrades Provides Partners
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-2">
              Everything you need to convert and retain institutional and prop-firm traders.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center mb-4">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Co-Branded Algorithmic Tools</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Offer your followers co-branded versions of the Strategy Auditor and White-Box Algo Suite. Traders open accounts through your partner link to unlock access.
              </p>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center mb-4">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">3.4x Higher Retention</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Because our execution engines incorporate a strict &lt;4.2% drawdown ceiling and news kill-switches, traders don't blow accounts in their first 30 days, generating lifetime lot commissions.
              </p>
            </div>

            <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-4">
                <Share2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">Zero-Clawback Daily Settlement</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Direct broker tracking with zero clawbacks or minimum withdrawal thresholds. Receive your rebate distributions daily directly to your USDT or bank account.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Partner Application Form */}
        <section id="apply-form" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="bg-[#0D121D] border border-white/10 rounded-3xl p-8 sm:p-10">
            {submitted ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">Partner Application Received</h3>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  Our Partnerships Lead will review your community metrics and reach out via email within 12 hours with your co-branded partner link and commission contract.
                </p>
              </div>
            ) : (
              <div>
                <div className="text-center mb-8">
                  <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Fast-Track Application</span>
                  <h3 className="text-2xl font-black uppercase text-white mt-1">
                    Apply for the Master-IB Network
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Direct access to Tier-1 broker rebate agreements and institutional algo licenses.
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
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Full Name / Principal
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Alex Vance"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Business Email
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="alex@tradingdesk.com"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Primary Channel / Community URL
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
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Community Audience Size
                      </label>
                      <select
                        value={formData.audienceSize}
                        onChange={(e) => setFormData({ ...formData, audienceSize: e.target.value })}
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      >
                        <option value="1k-5k">1,000 - 5,000 Traders</option>
                        <option value="5k-25k">5,000 - 25,000 Traders</option>
                        <option value="25k-100k">25,000 - 100,000 Traders</option>
                        <option value="100k+">100,000+ Traders</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                      Trading Focus / Notes
                    </label>
                    <textarea
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Tell us about your trader base (Gold, Crypto, Prop-firm challenges, Forex)..."
                      className="w-full bg-[#06080D] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting Partner Request..." : "Submit Partner Application"}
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
