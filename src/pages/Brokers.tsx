import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Building2,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Zap,
  Layers,
  Server,
  Globe2,
  Award,
  Lock,
  BarChart2,
  Users2,
  Check,
  Briefcase
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";

export const Brokers: React.FC = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    brokerName: "",
    licenseJurisdiction: "FSA / Offshore",
    targetRegions: "India / SEA",
    inquiryType: "performance_pilot",
    message: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.brokerName) return;
    setIsSubmitting(true);

    try {
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name || "Broker Principal",
          email: formData.email,
          company: formData.brokerName,
          leadType: "broker_pilot",
          notes: `Jurisdiction: ${formData.licenseJurisdiction} | Regions: ${formData.targetRegions} | Details: ${formData.message}`,
          metadata: formData
        })
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="B2B Broker Growth Agency & White-Label Algo Infrastructure | IFXTrades"
        description="Broker growth, onboarding and trading-technology advisory. Engagement scope, provider availability, pricing and delivery terms are agreed after a technical and commercial review."
        path="/brokers"
        keywords={[
          "B2B forex broker growth",
          "broker client acquisition agency",
          "white-label MT5 gateway",
          "broker IB onboarding SEA",
          "forex broker performance pilot"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Header Hero */}
        <section className="relative pt-16 pb-16 border-b border-white/5 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.08),transparent_70%)] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-black uppercase tracking-[0.2em] mb-4">
              <Building2 className="w-4 h-4" /> B2B Institutional Broker Desk
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
              Institutional Growth Agency <br />
              <span className="text-[#D4AF37]">For Global Brokerages</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto mt-4 leading-relaxed font-sans">
              We work with brokerage and trading-technology teams to assess customer acquisition, onboarding workflows, partner-program operations and platform integration requirements. Services are scoped to each firm’s jurisdiction, compliance model and technical environment.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
              <a
                href="#pilot-form"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-wider hover:bg-white transition-all shadow-lg shadow-[#D4AF37]/20"
              >
                <Zap className="w-4 h-4" /> Request Engagement Review
              </a>
              <a
                href="#pillars"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0D121D] text-white border border-white/10 hover:border-[#D4AF37]/40 font-bold text-xs uppercase tracking-wider transition-all"
              >
                Explore Service Areas <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* Service Areas — not performance guarantees */}
        <section className="border-b border-white/5 bg-[#0A0E17]/60 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
              {["Acquisition planning", "Partner operations", "Platform integration", "Risk & reporting review"].map((item) => (
                <div key={item} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-5">
                  <div className="text-xs sm:text-sm font-bold text-[#D4AF37] uppercase tracking-wider">{item}</div>
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-2">Scope confirmed per engagement</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 1: Broker Growth & Technology Services */}
        <section id="pillars" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="bg-[#0D121D] border border-white/10 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
            <div className="max-w-3xl mb-12">
              <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Service Scope</span>
              <h2 className="text-2xl sm:text-4xl font-black uppercase text-white tracking-tight mt-1">
                Broker Growth & Technology Services
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-3 leading-relaxed">
                Engagement scope, pricing, delivery milestones and success measures are agreed in writing after discovery. No deposit, trading-volume, acquisition or performance outcome is guaranteed.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="bg-[#06080D] border border-white/10 rounded-2xl p-6">
                <span className="text-2xl font-mono font-black text-[#D4AF37]">01</span>
                <h3 className="text-base font-bold text-white mt-2">Acquisition & Onboarding Review</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Review funnel design, onboarding steps, attribution, lead quality controls and reporting requirements with your team.
                </p>
                <div className="mt-4 text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Scope defined after discovery
                </div>
              </div>
              <div className="bg-[#06080D] border border-white/10 rounded-2xl p-6">
                <span className="text-2xl font-mono font-black text-[#38BDF8]">02</span>
                <h3 className="text-base font-bold text-white mt-2">Partner Programme Design</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Assess proposed IB and affiliate structures, lead ownership, regional eligibility, attribution, approval workflows and reporting.
                </p>
                <div className="mt-4 text-[11px] text-[#38BDF8] font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Third-party access not implied
                </div>
              </div>
              <div className="bg-[#06080D] border border-white/10 rounded-2xl p-6">
                <span className="text-2xl font-mono font-black text-emerald-400">03</span>
                <h3 className="text-base font-bold text-white mt-2">Trading Technology Assessment</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  Map platform requirements, account authentication, risk controls and telemetry needs before any implementation commitment.
                </p>
                <div className="mt-4 text-[11px] text-[#D4AF37] font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Technical review first
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: White-Label MT5 Gateway Licensing */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Algorithmic Broker Technology</span>
              <h2 className="text-2xl sm:text-4xl font-black uppercase text-white tracking-tight leading-snug">
                Custom White-Label Gateway <br />
                <span className="text-[#38BDF8]">Directly On Your MT5 Server</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                Equip your sales team with an institutional algorithmic offering. We brand our Named-Pipe Gateway with your brokerage name, logos, and server IP addresses. Traders connect effortlessly with cryptographic zero-password authentication.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {[
                  "Branded MT5 Gateway (.ex5 & installer)",
                  "Custom broker server IP whitelisting",
                  "Automated Tier-1 Macro News Kill-Switch",
                  "Real-time volume telemetry dashboard"
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#0D121D] border border-white/10 rounded-2xl p-6 text-center">
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center mx-auto mb-4">
                <Server className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-white uppercase tracking-wider">Enterprise MT5 Gateway</h4>
              <p className="text-xs text-slate-400 mt-2">
                Deployable within 72 hours across live MT5 broker infrastructure with full technical support.
              </p>
              <div className="mt-6 p-4 rounded-xl bg-[#06080D] border border-white/5 text-left text-xs font-mono space-y-1 text-slate-300">
                <div className="text-slate-500">// Terminal Bridge Config</div>
                <div>Broker: [Your Brokerage Brand]</div>
                <div>Status: <span className="text-emerald-400">Online (Latency &lt;2ms)</span></div>
                <div>Security: Encrypted Named Pipe SHA-256</div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: B2B Pilot Request Form */}
        <section id="pilot-form" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="bg-[#0D121D] border border-[#D4AF37]/30 rounded-3xl p-8 sm:p-10">
            {submitted ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">Enquiry Received</h3>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  Your enquiry has been recorded. The team will review the information supplied and respond using the contact details provided.
                </p>
              </div>
            ) : (
              <div>
                <div className="text-center mb-8">
                  <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Institutional Consultation</span>
                  <h3 className="text-2xl font-black uppercase text-white mt-1">
                    Request a Broker Consultation
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Confidential executive evaluation for licensed brokerages and liquidity providers.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Executive Name & Title
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="John Smith, Head of BD"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Corporate Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="bd@brokerage.com"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Brokerage Firm Name
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.brokerName}
                        onChange={(e) => setFormData({ ...formData, brokerName: e.target.value })}
                        placeholder="e.g. Apex Markets Ltd"
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                        Regulatory Jurisdiction
                      </label>
                      <select
                        value={formData.licenseJurisdiction}
                        onChange={(e) => setFormData({ ...formData, licenseJurisdiction: e.target.value })}
                        className="w-full bg-[#06080D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      >
                        <option value="FCA / CySEC / ASIC (Tier 1)">FCA / CySEC / ASIC (Tier 1)</option>
                        <option value="DFSA / FSRA (MENA Tier 1)">DFSA / FSRA (MENA Tier 1)</option>
                        <option value="FSA Seychelles / Mauritius">FSA Seychelles / Mauritius</option>
                        <option value="SVG / Offshore Entity">SVG / Offshore Entity</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                      Target Growth Objectives & Message
                    </label>
                    <textarea
                      rows={3}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Outline target deposit volume, key regions (India, SEA, MENA), or white-label requirements..."
                      className="w-full bg-[#06080D] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting Pilot Request..." : "Request Executive Consultation"}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <p className="text-[10px] text-slate-500 text-center">
                    Please do not include passwords, account credentials or confidential client information in this form.
                  </p>
                </form>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};

export default Brokers;
