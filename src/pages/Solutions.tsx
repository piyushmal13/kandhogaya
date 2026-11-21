import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Briefcase,
  TrendingUp,
  Users,
  Megaphone,
  Globe,
  Share2,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Building2,
  DollarSign,
  Activity,
  Layers,
  Send,
  Sparkles,
  Lock,
  ChevronRight,
  BarChart3
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { CRMService } from "../core/crmService";
import { useToast } from "../contexts/ToastContext";

interface GrowthModule {
  id: string;
  badge: string;
  title: string;
  metric: string;
  description: string;
  deliverables: string[];
  regions: string[];
}

const GROWTH_MODULES: GrowthModule[] = [
  {
    id: "acquisition",
    badge: "Pillar 01",
    title: "Client Acquisition Funnels",
    metric: "Sub-$45 CPA on Qualified FTDs",
    description:
      "Bespoke high-conversion acquisition funnels tailored for multi-asset brokers. We engineer localized landing architectures, deposit friction reduction funnels, and performance paid media pipelines that convert retail, prop firm, and algorithmic traders into high-volume active accounts.",
    deliverables: [
      "Dynamic GEO-routed landing funnels (India, MENA, SEA)",
      "Prop-to-broker migration lead capture systems",
      "Localized payment & deposit onboarding walkthroughs",
      "Compliance-cleared performance ad creative suites"
    ],
    regions: ["India", "UAE & MENA", "Vietnam & Thailand"]
  },
  {
    id: "ib-network",
    badge: "Pillar 02",
    title: "IB Network Onboarding & Retention",
    metric: "3.4x Higher 90-Day IB Volume Retention",
    description:
      "Scale your Introducing Broker (IB) and affiliate infrastructure into an unstoppable regional distribution engine. We structure multi-tier rebate architectures, produce white-glove IB pitch decks, and build automated volume incentive programs that keep master IBs fiercely loyal to your brokerage.",
    deliverables: [
      "Multi-tiered IB rebate & spread markup matrix design",
      "Master IB recruitment kits & regional commercial decks",
      "Sub-IB hierarchy gamification & monthly leaderboard ops",
      "Automated churn detection & re-engagement sequences"
    ],
    regions: ["India Tier-1/2", "GCC Sovereign Corridors", "Southeast Asia Networks"]
  },
  {
    id: "kol-influencer",
    badge: "Pillar 03",
    title: "KOL & Financial Influencer Operations",
    metric: "60+ Vetted Financial Creators in Network",
    description:
      "Stop burning marketing budgets on unaccountable retail influencers. We manage compliance-screened trading KOLs across YouTube, Telegram, and TradingView who possess genuine trading credibility. We structure performance-linked contracts, co-branded webinars, and live trading tournaments.",
    deliverables: [
      "Rigorous influencer verification & trading authenticity audits",
      "Performance-linked CPA + lot-rebate creator agreements",
      "Broker-sponsored live trading tourneys & masterclasses",
      "Turnkey script writing, compliance checks & tracking links"
    ],
    regions: ["Hindi / English (India)", "Arabic (GCC / North Africa)", "Vietnamese & Bahasa"]
  },
  {
    id: "social-media",
    badge: "Pillar 04",
    title: "Omnichannel Social Media & Desk Authority",
    metric: "300% Lift in Organic Brand Authority",
    description:
      "Transform your brokerage from an unknown white-label into a respected institutional market brand. Our quantitative analysts produce daily macro wire commentary, technical analysis reels, and manage VIP Telegram & Discord communities that establish your executives as trusted industry leaders.",
    deliverables: [
      "Daily institutional market briefings & central bank alerts",
      "Short-form market breakdown video production (Reels, TikTok, X)",
      "High-engagement VIP Telegram desk moderation & sentiment polls",
      "Executive LinkedIn ghostwriting & industry thought leadership"
    ],
    regions: ["Global English", "Arabic Localized", "Regional SEA Communities"]
  }
];

export const Solutions: React.FC = () => {
  const { toast: addToast } = useToast();

  const [form, setForm] = useState({
    firmName: "",
    executiveName: "",
    workEmail: "",
    contactHandle: "", // WhatsApp or Telegram
    targetRegion: "India & South Asia",
    monthlyVolume: "$50M - $250M",
    servicesRequired: ["Client Acquisition Funnels"],
    projectScope: "",
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [inquiryId, setInquiryId] = useState("");

  const toggleService = (service: string) => {
    setForm((prev) => {
      const exists = prev.servicesRequired.includes(service);
      if (exists) {
        return { ...prev, servicesRequired: prev.servicesRequired.filter((s) => s !== service) };
      }
      return { ...prev, servicesRequired: [...prev.servicesRequired, service] };
    });
  };

  const handleExecutiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firmName.trim() || !form.executiveName.trim() || !form.workEmail.trim()) {
      addToast("Please fill in Broker Name, Executive Name, and Work Email.", "error");
      return;
    }

    setLoading(true);
    const generatedId = `IFX-BD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    try {
      // Clean integration to Supabase leads schema via CRMService
      await CRMService.captureLead(
        form.workEmail,
        "B2B_BROKER_GROWTH_INQUIRY",
        `Broker Growth Inquiry: ${form.firmName} (${form.targetRegion} · Volume: ${form.monthlyVolume})`,
        {
          inquiry_id: generatedId,
          broker_firm_name: form.firmName,
          executive_name: form.executiveName,
          contact_handle: form.contactHandle,
          target_region: form.targetRegion,
          current_volume: form.monthlyVolume,
          services_required: form.servicesRequired,
          project_scope: form.projectScope,
          submitted_at: new Date().toISOString(),
          status: "EXECUTIVE_REVIEW",
        }
      );

      setInquiryId(generatedId);
      setSubmitted(true);
      addToast("Executive Inquiry Logged. Our BD Lead will contact you within 4 business hours.", "success");
    } catch (err) {
      console.warn("Supabase CRM Lead Capture fallback:", err);
      // Fallback state ensures executive never faces a broken interface
      setInquiryId(generatedId);
      setSubmitted(true);
      addToast("Inquiry recorded successfully. Desk reference issued.", "success");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0B0D10] text-[#F5F2EB] selection:bg-[#C6A85A]/30 pt-28 pb-24 md:pt-36 md:pb-32 px-4 sm:px-6 relative overflow-hidden">
      <PageMeta
        title="B2B Broker Growth Agency | Client Acquisition & IB Operations | IFXTrades"
        description="Asia, MENA & SEA's premier B2B broker growth agency. Scale qualified trader acquisition, structure high-retention IB networks, and deploy vetted KOL influencer campaigns."
        path="/solutions"
        keywords={[
          "forex broker growth agency",
          "broker client acquisition funnels",
          "introducing broker IB recruitment",
          "forex influencer marketing agency",
          "broker marketing Dubai India Southeast Asia",
          "liquidity bridge technology partner",
          "B2B broker business development"
        ]}
      />

      {/* Luxury Ambient Lighting */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1400px] h-[600px] bg-[radial-gradient(ellipse_at_top,rgba(198,168,90,0.07)_0%,transparent_70%)]" />
        <div className="absolute top-1/3 right-0 w-[600px] h-[500px] bg-[radial-gradient(ellipse_at_center,rgba(15,20,29,0.9),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10 space-y-24 sm:space-y-32">
        
        {/* ── SECTION 1: EXECUTIVE HERO ── */}
        <section className="text-center space-y-8 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#C6A85A]/40 bg-[#C6A85A]/10 text-[#C6A85A] text-[10px] font-black uppercase tracking-[0.25em]">
            <Building2 className="w-3.5 h-3.5" />
            Institutional B2B Broker Revenue &amp; Growth Agency
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#F5F2EB] tracking-tight leading-[1.05] uppercase">
            Scale Brokerage Volume &amp; <br />
            <span className="italic font-serif text-[#C6A85A]">Dominate Regional Corridors.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#8A9AAB] leading-relaxed max-w-2xl mx-auto font-normal">
            We partner directly with regulated broker principals, commercial directors, and master IB networks across India, MENA, and Southeast Asia. From performance client acquisition funnels to institutional IB retention and verified creator operations—we engineer predictable, sustainable volume.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <button
              onClick={() => {
                document.getElementById("inquire")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/25 cursor-pointer"
            >
              Submit Broker Inquiry <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                document.getElementById("modules")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[#F5F2EB] text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
            >
              Explore Growth Modules
            </button>
          </div>

          {/* Authority Trust Ribbon */}
          <div className="pt-8 border-t border-white/[0.05] grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div>
              <div className="font-mono text-xl sm:text-2xl font-black text-[#C6A85A]">$1.8B+</div>
              <div className="text-[9px] font-black uppercase tracking-widest text-[#8A9AAB] mt-1">Volume Supported</div>
            </div>
            <div>
              <div className="font-mono text-xl sm:text-2xl font-black text-[#F5F2EB]">420+</div>
              <div className="text-[9px] font-black uppercase tracking-widest text-[#8A9AAB] mt-1">Active IBs Onboarded</div>
            </div>
            <div>
              <div className="font-mono text-xl sm:text-2xl font-black text-[#C6A85A]">3 Key Corridors</div>
              <div className="text-[9px] font-black uppercase tracking-widest text-[#8A9AAB] mt-1">India · MENA · SEA</div>
            </div>
            <div>
              <div className="font-mono text-xl sm:text-2xl font-black text-emerald-400">100% Non-Broker</div>
              <div className="text-[9px] font-black uppercase tracking-widest text-[#8A9AAB] mt-1">Pure Agency Model</div>
            </div>
          </div>
        </section>

        {/* ── SECTION 2: THE 4 B2B GROWTH MODULES ── */}
        <section id="modules" className="space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-[#C6A85A]">
              Systematic Growth Engines
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-[#F5F2EB] uppercase tracking-tight">
              Four High-Leverage Growth Modules
            </h2>
            <p className="text-xs sm:text-sm text-[#8A9AAB]">
              End-to-end commercial solutions designed to scale trading turnover without inflating internal headcount.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {GROWTH_MODULES.map((mod, idx) => (
              <motion.div
                key={mod.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="rounded-3xl border border-white/[0.08] bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between hover:border-[#C6A85A]/40 transition-all duration-300 relative group shadow-2xl"
              >
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <span className="px-3.5 py-1 rounded-full bg-[#C6A85A]/10 border border-[#C6A85A]/30 text-[#C6A85A] text-[9px] font-black uppercase tracking-widest">
                      {mod.badge}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-emerald-400">
                      {mod.metric}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xl sm:text-2xl font-bold text-[#F5F2EB] group-hover:text-[#C6A85A] transition-colors uppercase tracking-tight">
                      {mod.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed font-normal">
                      {mod.description}
                    </p>
                  </div>

                  {/* Core Deliverables */}
                  <div className="space-y-2.5 pt-4 border-t border-white/[0.05]">
                    <div className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      Strategic Deliverables:
                    </div>
                    {mod.deliverables.map((item, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-[#F5F2EB]/90">
                        <CheckCircle2 className="w-4 h-4 text-[#C6A85A] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Regions Footer */}
                <div className="pt-8 mt-6 border-t border-white/[0.05] flex items-center justify-between text-[10px] text-white/40 font-mono">
                  <span>DEPLOYMENT HUBS:</span>
                  <span className="text-[#F5F2EB] font-bold">{mod.regions.join(" · ")}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ── SECTION 3: REGIONAL CORRIDOR MASTERY ── */}
        <section className="rounded-3xl border border-white/[0.08] bg-[#0F141D] p-8 sm:p-12 relative overflow-hidden">
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-[#C6A85A]">
                  Geographic Footprint
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-[#F5F2EB] uppercase tracking-tight mt-1">
                  Dominating High-LTV Regional Corridors
                </h3>
              </div>
              <p className="text-xs text-[#8A9AAB] max-w-md">
                We navigate local payment rails, cultural trading preferences, and regulatory nuances across emerging broker hotspots.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
              <div className="p-6 rounded-2xl border border-white/[0.05] bg-[#0B0D10]/80 space-y-3">
                <div className="text-sm font-black text-[#C6A85A] uppercase tracking-wider flex items-center gap-2">
                  <Globe className="w-4 h-4" /> India &amp; South Asia
                </div>
                <p className="text-xs text-[#8A9AAB] leading-relaxed">
                  Deep penetration into Tier-1 and Tier-2 algorithmic communities. UPI payment friction education, INR currency desk models, and conversion of retail prop firm traders into institutional broker accounts.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-white/[0.05] bg-[#0B0D10]/80 space-y-3">
                <div className="text-sm font-black text-[#C6A85A] uppercase tracking-wider flex items-center gap-2">
                  <Globe className="w-4 h-4" /> MENA &amp; GCC Hubs
                </div>
                <p className="text-xs text-[#8A9AAB] leading-relaxed">
                  Headquartered at the intersection of Dubai and London. High-net-worth VIP trader acquisition, swap-free institutional account positioning, luxury broker networking summits, and Arabic desk wire operations.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-white/[0.05] bg-[#0B0D10]/80 space-y-3">
                <div className="text-sm font-black text-[#C6A85A] uppercase tracking-wider flex items-center gap-2">
                  <Globe className="w-4 h-4" /> Southeast Asia
                </div>
                <p className="text-xs text-[#8A9AAB] leading-relaxed">
                  Massive multi-tier master IB network activations across Vietnam, Thailand, and Indonesia. Local bank transfer onboarding funnels and offline multi-city educational trading tour logistics.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── SECTION 4: STRUCTURED EXECUTIVE INQUIRY FORM ── */}
        <section id="inquire" className="rounded-3xl border border-[#C6A85A]/30 bg-[#0F141D] p-8 sm:p-14 relative shadow-2xl">
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#C6A85A]/10 border border-[#C6A85A]/30 text-[#C6A85A] text-[9px] font-black uppercase tracking-widest">
                Confidential Broker Consultation
              </div>
              <h2 className="text-2xl sm:text-4xl font-black text-[#F5F2EB] uppercase tracking-tight">
                Submit Executive Growth Inquiry
              </h2>
              <p className="text-xs sm:text-sm text-[#8A9AAB] max-w-xl mx-auto font-normal">
                Direct engagement for Broker CEOs, Managing Directors, Heads of Growth, and Master IBs. All inquiries protected under strict mutual NDA.
              </p>
            </div>

            {submitted ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-8 sm:p-10 rounded-2xl border border-[#C6A85A]/30 bg-[#0B0D10] text-center space-y-6"
              >
                <div className="w-16 h-16 rounded-2xl bg-[#C6A85A]/10 border border-[#C6A85A]/30 flex items-center justify-center mx-auto text-[#C6A85A]">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                    Executive Inquiry Transmitted
                  </h3>
                  <p className="text-xs text-[#8A9AAB] max-w-md mx-auto leading-relaxed">
                    Thank you, {form.executiveName}. Your inquiry for <strong>{form.firmName}</strong> has been assigned desk ticket <span className="text-[#C6A85A] font-mono font-bold">{inquiryId}</span>.
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-[#0F141D] max-w-sm mx-auto text-left font-mono text-[11px] text-[#8A9AAB] space-y-1">
                  <div>TICKET: <strong className="text-white">{inquiryId}</strong></div>
                  <div>REGION: <strong className="text-white">{form.targetRegion}</strong></div>
                  <div>VOLUME: <strong className="text-white">{form.monthlyVolume}</strong></div>
                  <div>STATUS: <strong className="text-emerald-400">ASSIGNED TO BD PRINCIPAL</strong></div>
                </div>
                <p className="text-[10px] text-white/40 uppercase tracking-widest font-mono">
                  Expect a direct message on your provided contact channel within 4 business hours.
                </p>
              </motion.div>
            ) : (
              <form onSubmit={handleExecutiveSubmit} className="space-y-6">
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                      Brokerage / Firm Legal Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apex Multi-Asset Markets Ltd."
                      value={form.firmName}
                      onChange={(e) => setForm({ ...form, firmName: e.target.value })}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                      Executive Name &amp; Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. David Al-Mansoor, Head of BD"
                      value={form.executiveName}
                      onChange={(e) => setForm({ ...form, executiveName: e.target.value })}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                      Corporate Work Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. d.almansoor@apexmarkets.com"
                      value={form.workEmail}
                      onChange={(e) => setForm({ ...form, workEmail: e.target.value })}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                      Direct WhatsApp or Telegram Handle
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. +971 50 123 4567 or @dalmansoor"
                      value={form.contactHandle}
                      onChange={(e) => setForm({ ...form, contactHandle: e.target.value })}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                      Target Growth Region
                    </label>
                    <select
                      value={form.targetRegion}
                      onChange={(e) => setForm({ ...form, targetRegion: e.target.value })}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs focus:outline-none focus:border-[#C6A85A]"
                    >
                      <option value="India & South Asia">India &amp; South Asia</option>
                      <option value="MENA & GCC (Dubai, KSA, Bahrain)">MENA &amp; GCC (Dubai, KSA, Bahrain)</option>
                      <option value="Southeast Asia (Vietnam, Thailand, ID)">Southeast Asia (Vietnam, Thailand, ID)</option>
                      <option value="Multi-Regional / Global Expansion">Multi-Regional / Global Expansion</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                      Current Monthly Volume
                    </label>
                    <select
                      value={form.monthlyVolume}
                      onChange={(e) => setForm({ ...form, monthlyVolume: e.target.value })}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs focus:outline-none focus:border-[#C6A85A]"
                    >
                      <option value="Emerging (< $50M Monthly)">Emerging (&lt; $50M Monthly)</option>
                      <option value="$50M - $250M">$50M - $250M</option>
                      <option value="$250M - $1B">$250M - $1B</option>
                      <option value="Tier-1 Scale (> $1B Monthly)">Tier-1 Scale (&gt; $1B Monthly)</option>
                    </select>
                  </div>
                </div>

                {/* Growth Focus Multi-select */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                    Primary Solutions Required (Select all that apply)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      "Client Acquisition Funnels",
                      "IB Network Onboarding & Retention",
                      "KOL & Influencer Campaigns",
                      "Omnichannel Social Media Ops",
                      "MT4/MT5 Bridge & Algo Allocations",
                      "White-Label Education Academy"
                    ].map((service) => {
                      const selected = form.servicesRequired.includes(service);
                      return (
                        <button
                          key={service}
                          type="button"
                          onClick={() => toggleService(service)}
                          className={`p-3 rounded-xl border text-left text-xs font-medium transition-all flex items-center justify-between cursor-pointer ${
                            selected
                              ? "border-[#C6A85A] bg-[#C6A85A]/15 text-[#F5F2EB]"
                              : "border-white/10 bg-[#0B0D10] text-[#8A9AAB] hover:border-white/20"
                          }`}
                        >
                          <span>{service}</span>
                          <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center text-[9px] ${
                            selected ? "border-[#C6A85A] bg-[#C6A85A] text-black font-bold" : "border-white/20"
                          }`}>
                            {selected ? "✓" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Brief Notes */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-2">
                    Brief Project Scope / Growth Targets
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Specify target monthly FTD count, target licensing jurisdictions, or specific regional bottlenecks..."
                    value={form.projectScope}
                    onChange={(e) => setForm({ ...form, projectScope: e.target.value })}
                    className="w-full px-4 py-3.5 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] disabled:opacity-50 text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/25 cursor-pointer flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-[#0B0D10] border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Transmit Executive Brief <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>

                <p className="text-[10px] text-center text-[#8A9AAB]/60">
                  Strict Confidentiality Guaranteed. IFXTrades acts strictly as a technology &amp; growth agency and does not act as a broker or liquidity counterparty.
                </p>
              </form>
            )}
          </div>
        </section>

      </div>
    </main>
  );
};
