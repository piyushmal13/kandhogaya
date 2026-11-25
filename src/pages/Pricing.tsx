import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  X,
  Zap,
  ArrowRight,
  ShieldCheck,
  Terminal,
  Cpu,
  Layers,
  Sparkles,
  HelpCircle,
  Building,
  CreditCard,
  Lock,
  Gift
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { USDT_NETWORKS } from "../config/cryptoAddresses";
import { PurchaseModal } from "../components/payments/PurchaseModal";

export const Pricing: React.FC = () => {
  const [activeCommercialTrack, setActiveCommercialTrack] = useState<"research" | "licensing">("research");
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("annual");
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [checkoutProduct, setCheckoutProduct] = useState<{ id: string; name: string; price: number } | null>(null);

  const { user } = useAuth();
  const { info, success } = useToast();

  const handleStartCheckout = (name: string, price: number) => {
    setCheckoutProduct({ id: `IFX-${name.replace(/\s+/g, "-").toUpperCase()}`, name, price });
    setPurchaseModalOpen(true);
  };

  return (
    <main className="min-h-screen bg-[#080B10] text-[#F5F2EB] selection:bg-[#C6A85A]/30 pt-8 pb-16 md:pt-12 md:pb-20 px-4 sm:px-6 relative overflow-hidden">
      <PageMeta
        title="Plans and Pricing | IFXTrades"
        description="Review IFXTrades research and technology plans. Current deliverables, eligibility and payment-review requirements are confirmed before access or licence delivery."
        path="/pricing"
        keywords={[
          "IFXTrades pricing",
          "institutional forex research cost",
          "MQL5 algo licensing plans",
          "MT5 liquidity bridge cost",
          "sponsored broker algo allocation"
        ]}
      />

      {/* Atmospheric Radial Lights */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1400px] h-[550px] bg-[radial-gradient(ellipse_at_top,rgba(198,168,90,0.06)_0%,transparent_70%)]" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[400px] bg-[radial-gradient(ellipse_at_bottom_right,rgba(15,20,29,0.8),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10 space-y-16">
        
        {/* Header Block */}
        <div className="text-center space-y-5 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#C6A85A]/30 bg-[#C6A85A]/10 text-[#C6A85A] text-[10px] font-black uppercase tracking-[0.25em]">
            <Layers className="w-3.5 h-3.5" />
            Plans and access
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#F5F2EB] uppercase tracking-tight leading-[1.05]">
            Plans for research and technology
          </h1>

          <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed max-w-2xl mx-auto font-normal">
            Review the listed prices and product scope before proceeding. Availability, included deliverables, platform compatibility and renewal terms are confirmed before payment.
          </p>

          {/* Track Switcher */}
          <div className="flex items-center justify-center gap-3 pt-6">
            <button
              onClick={() => setActiveCommercialTrack("research")}
              className={`px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                activeCommercialTrack === "research"
                  ? "bg-[#C6A85A] text-[#0B0D10] shadow-lg shadow-[#C6A85A]/20"
                  : "border border-white/10 bg-[#0F141D] text-white/50 hover:text-white"
              }`}
            >
              <Building className="w-4 h-4" /> Track A: Pro Desk Research
            </button>

            <button
              onClick={() => setActiveCommercialTrack("licensing")}
              className={`px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                activeCommercialTrack === "licensing"
                  ? "bg-[#C6A85A] text-[#0B0D10] shadow-lg shadow-[#C6A85A]/20"
                  : "border border-white/10 bg-[#0F141D] text-white/50 hover:text-white"
              }`}
            >
              <Cpu className="w-4 h-4" /> Track B: Algo &amp; Bridge Licensing
            </button>
          </div>
        </div>

        {/* ── TRACK A: IFX PRO DESK RESEARCH ── */}
        {activeCommercialTrack === "research" && (
          <div className="space-y-12">
            {/* Billing period toggle */}
            <div className="flex items-center justify-center gap-3">
              <span className={`text-xs font-bold uppercase tracking-wider ${billingPeriod === "monthly" ? "text-white" : "text-white/40"}`}>
                Monthly Billing
              </span>
              <button
                type="button"
                onClick={() => setBillingPeriod(billingPeriod === "monthly" ? "annual" : "monthly")}
                className="w-14 h-8 rounded-full bg-[#0F141D] border border-white/15 p-1 relative transition-colors cursor-pointer"
                aria-label="Toggle annual or monthly billing"
              >
                <div
                  className={`w-6 h-6 rounded-full bg-[#C6A85A] transition-transform ${
                    billingPeriod === "annual" ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
              <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${billingPeriod === "annual" ? "text-white" : "text-white/40"}`}>
                Annual Billing <span className="px-2 py-0.5 rounded bg-[#C6A85A]/20 text-[#C6A85A] text-[9px] font-black uppercase">Lower annual rate</span>
              </span>
            </div>

            {/* Plans Comparison Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 max-w-6xl mx-auto">
              
              {/* Free Wire Tier */}
              <div className="rounded-3xl border border-white/10 bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between space-y-8">
                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[9px] font-mono text-white/60 uppercase">
                    Open Community
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      Free Intelligence Wire
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1 leading-relaxed">
                      Explore published market research and source-attributed economic information when available.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#F5F2EB]">$0</span>
                    <span className="text-xs text-white/40 uppercase font-mono">/ Forever</span>
                  </div>

                  {/* Feature checklist */}
                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Provider-sourced calendar events when available",
                      "Published central-bank and macro research",
                      "Research archive and market context",
                      "Public community links",
                      "Source and timestamp context where supplied"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#8A9AAB]">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                    {[
                      "Live order-flow data is not included in this plan",
                      "COT datasets only when explicitly listed in the current plan",
                      "Support and briefing access as stated in the written plan",
                      "Downloadable material only when published and included"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-white/20">
                        <X className="w-4 h-4 text-white/20 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Link
                  to="/research"
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[#F5F2EB] text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  Browse published research <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Pro Playbook — one-time entry product */}
              <div className="rounded-3xl border border-white/10 bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between space-y-8">
                <div className="space-y-6">
                  <div className="inline-block rounded-full border border-[#C6A85A]/30 bg-[#C6A85A]/10 px-3 py-1 text-[9px] font-mono uppercase text-[#C6A85A]">One-time digital product</div>
                  <div>
                    <h3 className="text-2xl font-black uppercase tracking-wide text-[#F5F2EB]">IFX Pro Playbook</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#8A9AAB]">A practical trader resource for preparation, risk discipline and structured post-trade review.</p>
                  </div>
                  <div className="flex items-baseline gap-2"><span className="text-4xl font-black text-[#C6A85A]">$10</span><span className="text-xs font-mono uppercase text-white/40">/ one time</span></div>
                  <div className="space-y-3 border-t border-white/[0.05] pt-4">
                    {["Trade preparation and review framework", "Risk and position-sizing discipline", "Journal prompts and process checklists"].map(item => <div key={item} className="flex items-center gap-3 text-xs text-[#F5F2EB]"><Check className="h-4 w-4 shrink-0 text-[#C6A85A]" /><span>{item}</span></div>)}
                  </div>
                </div>
                <Link to="/consultation?source=pro-playbook" className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#C6A85A]/40 bg-[#C6A85A]/10 py-4 text-xs font-black uppercase tracking-widest text-[#C6A85A] transition hover:bg-[#C6A85A] hover:text-[#0B0D10]">Request Pro Playbook access <ArrowRight className="h-3.5 w-3.5" /></Link><p className="text-[10px] leading-5 text-[#8A9AAB]">The team confirms the current edition, payment method and delivery before taking payment.</p>
              </div>

              {/* Pro Desk Tier */}
              <div className="rounded-3xl border border-[#C6A85A]/40 bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative shadow-2xl">
                <div className="absolute top-0 right-8 -translate-y-1/2 px-4 py-1 rounded-full bg-[#C6A85A] text-[#0B0D10] text-[9px] font-black uppercase tracking-widest shadow-lg">
                  Pro research plan
                </div>

                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-[#C6A85A]/15 border border-[#C6A85A]/30 text-[9px] font-mono text-[#C6A85A] uppercase">
                    Research subscription
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      IFX Pro Desk Tier
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1 leading-relaxed">
                      Research access based on the material currently published and the deliverables set out in your subscription confirmation.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#C6A85A]">
                      {billingPeriod === "annual" ? "$150" : "$199"}
                    </span>
                    <span className="text-xs text-white/40 uppercase font-mono">
                      / month {billingPeriod === "annual" && "(billed annually at $1,800)"}
                    </span>
                  </div>

                  {/* Feature checklist */}
                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Public market and research pages included",
                      "No execution or order-flow feed is included",
                      "Any additional datasets are listed in the written subscription scope",
                      "Briefings only when scheduled and listed in the current plan",
                      "Any analyst sessions are confirmed separately in writing",
                      "Published learning materials included where specified",
                      "Community access as identified in the subscription confirmation",
                      "Support and alert services only where separately agreed"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#F5F2EB]">
                        <Check className="w-4 h-4 text-[#C6A85A] shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleStartCheckout(
                      "IFX Pro Desk Research Access",
                      billingPeriod === "annual" ? 1800 : 199
                    )
                  }
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/25 cursor-pointer"
                >
                  Request research access <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ── TRACK B: QUANTX ALGO & BRIDGE LICENSING ── */}
        {activeCommercialTrack === "licensing" && (
          <div className="space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              
              {/* Option 1: Direct Commercial License */}
              <div className="rounded-3xl border border-white/10 bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between space-y-8">
                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[9px] font-mono text-white/60 uppercase">
                    Licence enquiry
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      Software licence scope
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1 leading-relaxed">
                      A software licence request for the supported files and configuration listed in the written licence scope. Platform and broker compatibility must be confirmed before purchase.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#F5F2EB]">$990</span>
                    <span className="text-xs text-white/40 uppercase font-mono">/ One-Time Perpetual</span>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Compiled files supplied only when listed in the confirmed licence package",
                      "Account limits and permitted use are defined in the licence agreement",
                      "No execution-latency or bridge-performance guarantee is included",
                      "Configuration files supplied where listed in the package",
                      "Updates and support period are defined in the written licence terms",
                      "Delivery method and documentation are confirmed before payment"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#F5F2EB]">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleStartCheckout("QuantX Software licence scope", 990)}
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[#F5F2EB] text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  Discuss licence scope <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Option 2: Sponsored Partner Broker Allocation */}
              <div className="rounded-3xl border border-[#C6A85A]/40 bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative shadow-2xl">
                <div className="absolute top-0 right-8 -translate-y-1/2 px-4 py-1 rounded-full bg-[#C6A85A] text-[#0B0D10] text-[9px] font-black uppercase tracking-widest shadow-lg">
                  Terms subject to agreement
                </div>

                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-[#C6A85A]/15 border border-[#C6A85A]/30 text-[9px] font-mono text-[#C6A85A] uppercase">
                    Partnership enquiry
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      Partner Broker Allocation
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1 leading-relaxed">
                      A sponsored arrangement may be available only where an eligible broker relationship has been confirmed. Broker identity, conditions and any costs are disclosed in writing before you proceed.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#C6A85A]">Terms agreed</span>
                    <span className="text-xs text-white/40 uppercase font-mono">
                      Eligibility and terms confirmed in writing
                    </span>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Eligibility and included software are subject to a written partner agreement",
                      "No broker relationship is implied. Any participating broker is identified in the agreement",
                      "Rebates or referrals apply only when explicitly documented in the broker agreement",
                      "No co-location or execution-latency service is implied",
                      "Maintenance and support are included only where specified in the agreement",
                      "Any research access is identified in the partner agreement"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#F5F2EB]">
                        <Check className="w-4 h-4 text-[#C6A85A] shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Link
                  to="/contact?subject=Partner%20broker%20enquiry"
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/25"
                >
                  Discuss partner eligibility <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

            </div>
          </div>
        )}

        {/* Accepted Settlement Rails */}
        <div className="p-8 rounded-3xl border border-white/[0.06] bg-[#0F141D] max-w-4xl mx-auto space-y-4 text-center">
          <div className="text-xs font-black uppercase tracking-widest text-[#C6A85A]">
            Payment and approval process
          </div>
          <p className="text-xs text-[#8A9AAB] max-w-xl mx-auto font-normal">
            The current checkout accepts UPI and supported USDT networks. Payment receipts are submitted for manual review. Access or licence delivery is not automatic and begins only after approval and confirmation of the agreed deliverables.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                        <span className="px-3.5 py-1.5 bg-[#0B0D10] border border-blue-500/30 text-blue-400 rounded-lg text-[9px] font-mono uppercase font-bold">UPI</span>
            {USDT_NETWORKS.map((n) => (
              <span key={n.id} className={`px-3.5 py-1.5 bg-[#0B0D10] ${n.borderColor} border rounded-lg text-[9px] font-mono ${n.color} uppercase font-bold`}>
                {n.name}
              </span>
            ))}
          </div>
        </div>

        {/* Legal Disclaimer */}
        <div className="text-center text-xs text-[#8A9AAB]/80 max-w-3xl mx-auto space-y-1">
          <p>IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p>
          <p>All sales of downloadable software and digital research services are governed by our Terms of Service.</p>
        </div>

      </div>

      {/* Checkout Modal */}
      <AnimatePresence>
        {purchaseModalOpen && checkoutProduct && (
          <PurchaseModal
            plan={checkoutProduct.name}
            amount={checkoutProduct.price}
            productId={checkoutProduct.id}
            onClose={() => {
              setPurchaseModalOpen(false);
              setCheckoutProduct(null);
            }}
          />
        )}
      </AnimatePresence>
    </main>
  );
};
