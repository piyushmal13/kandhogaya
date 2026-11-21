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
    <main className="min-h-screen bg-[#0B0D10] text-[#F5F2EB] selection:bg-[#C6A85A]/30 pt-28 pb-24 md:pt-36 md:pb-32 px-4 sm:px-6 relative overflow-hidden">
      <PageMeta
        title="Institutional Pricing & Commercial Tracks | IFXTrades"
        description="Transparent institutional pricing for IFX Pro Desk Research and QuantX MQL5 algorithmic bridge licensing. Compare commercial licenses and sponsored broker allocations."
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
            Transparent Commercial Tracks
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#F5F2EB] uppercase tracking-tight leading-[1.05]">
            Institutional <br />
            <span className="italic font-serif text-[#C6A85A]">Commercial Structure.</span>
          </h1>

          <p className="text-xs sm:text-sm text-[#8A9AAB] leading-relaxed max-w-2xl mx-auto font-normal">
            No retail hidden fees or forced upsells. Clear, deterministic commercial terms for quantitative macroeconomic intelligence and production-grade MQL5 algorithmic software.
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
                Annual Billing <span className="px-2 py-0.5 rounded bg-[#C6A85A]/20 text-[#C6A85A] text-[9px] font-black uppercase">Save 25%</span>
              </span>
            </div>

            {/* Plans Comparison Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              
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
                      Essential daily macro calendar events and central bank summaries for active FX and commodity traders.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#F5F2EB]">$0</span>
                    <span className="text-xs text-white/40 uppercase font-mono">/ Forever</span>
                  </div>

                  {/* Feature checklist */}
                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Daily macro calendar event notifications",
                      "FOMC, ECB & BOJ policy meeting summaries",
                      "Weekly institutional market wrap memos",
                      "Public Telegram community access",
                      "Standard economic impact scoring"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#8A9AAB]">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                    {[
                      "Real-time institutional order flow telemetry",
                      "CFTC COT positioning models & spreadsheets",
                      "Direct desk analyst Q&A channel",
                      "The IFX Traders Manual full PDF release"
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
                  Access Live Research Wire <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Pro Desk Tier */}
              <div className="rounded-3xl border border-[#C6A85A]/40 bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative shadow-2xl">
                <div className="absolute top-0 right-8 -translate-y-1/2 px-4 py-1 rounded-full bg-[#C6A85A] text-[#0B0D10] text-[9px] font-black uppercase tracking-widest shadow-lg">
                  Flagship Institutional Desk
                </div>

                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-[#C6A85A]/15 border border-[#C6A85A]/30 text-[9px] font-mono text-[#C6A85A] uppercase">
                    Proprietary Alpha Desk
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      IFX Pro Desk Tier
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1 leading-relaxed">
                      Complete institutional intelligence wire. Real-time liquidity telemetry, proprietary positioning models, and direct desk interaction.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#C6A85A]">
                      {billingPeriod === "annual" ? "$150" : "$199"}
                    </span>
                    <span className="text-xs text-white/40 uppercase font-mono">
                      / month {billingPeriod === "annual" && "(Billed $1,800 annually)"}
                    </span>
                  </div>

                  {/* Feature checklist */}
                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Everything in Free Wire Tier included",
                      "Real-time institutional order flow telemetry (NY4 / LD4)",
                      "Proprietary CFTC COT positioning models & raw spreadsheets",
                      "Daily morning audio brief & institutional desk memos",
                      "Direct desk analyst Q&A & macro scenario briefings",
                      "The IFX Traders Manual (Vol. 1) + quarterly updates",
                      "VIP Institutional Telegram desk channel access",
                      "Priority desk support & customized event alert triggers"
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
                  Activate Pro Desk Access <ArrowRight className="w-3.5 h-3.5" />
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
                    Direct Ownership
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      Direct Software License
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1 leading-relaxed">
                      Deploy on any broker of your choice without account restrictions. Direct compiled binaries, source configuration sets, and private updates.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#F5F2EB]">$990</span>
                    <span className="text-xs text-white/40 uppercase font-mono">/ One-Time Perpetual</span>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Compiled MT4/MT5 EX5 & EX4 algorithmic binaries",
                      "Uncapped live trading accounts under licensee name",
                      "Sub-millisecond socket bridge connectors",
                      "Full parameter optimization sets (.set files)",
                      "Lifetime algorithmic updates & bug fixes",
                      "Private GitHub release repo & developer documentation"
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
                  onClick={() => handleStartCheckout("QuantX Direct Software License", 990)}
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[#F5F2EB] text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  Purchase Direct License <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Option 2: Sponsored Partner Broker Allocation */}
              <div className="rounded-3xl border border-[#C6A85A]/40 bg-[#0F141D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative shadow-2xl">
                <div className="absolute top-0 right-8 -translate-y-1/2 px-4 py-1 rounded-full bg-[#C6A85A] text-[#0B0D10] text-[9px] font-black uppercase tracking-widest shadow-lg">
                  Subsidized Institutional Path
                </div>

                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-[#C6A85A]/15 border border-[#C6A85A]/30 text-[9px] font-mono text-[#C6A85A] uppercase">
                    Partner Broker Sponsored
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      Partner Broker Allocation
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1 leading-relaxed">
                      Zero software license fee. Receive fully licensed QuantX algorithms sponsored by our vetted Tier-1 partner brokers upon account funding and active trading.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#C6A85A]">$0</span>
                    <span className="text-xs text-white/40 uppercase font-mono">
                      Direct Fee (Fund &amp; Trade Active Volume)
                    </span>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Zero upfront software charge for QuantX algorithms",
                      "Subsidized deployment on Vantage, IC Markets, or Markets4you",
                      "Automated weekly IB rebate cashback on all traded lots",
                      "Pre-configured NY4 co-located latency routing",
                      "Continuous algorithmic maintenance & desk monitoring",
                      "Complimentary IFX Pro Desk Research access while active"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#F5F2EB]">
                        <Check className="w-4 h-4 text-[#C6A85A] shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Link
                  to="/marketplace"
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/25 cursor-pointer"
                >
                  Deploy via Partner Broker <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

            </div>
          </div>
        )}

        {/* Accepted Settlement Rails */}
        <div className="p-8 rounded-3xl border border-white/[0.06] bg-[#0F141D] max-w-4xl mx-auto space-y-4 text-center">
          <div className="text-xs font-black uppercase tracking-widest text-[#C6A85A]">
            Institutional Settlement Infrastructure
          </div>
          <p className="text-xs text-[#8A9AAB] max-w-xl mx-auto font-normal">
            We accept global institutional payment methods with instant automated license key generation upon confirmation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <span className="px-3.5 py-1.5 bg-[#0B0D10] border border-white/10 rounded-lg text-[9px] font-mono text-white/70 uppercase">Bank Wire / SWIFT</span>
            <span className="px-3.5 py-1.5 bg-[#0B0D10] border border-white/10 rounded-lg text-[9px] font-mono text-white/70 uppercase">Visa / Mastercard</span>
            <span className="px-3.5 py-1.5 bg-[#0B0D10] border border-blue-500/30 text-blue-400 rounded-lg text-[9px] font-mono uppercase font-bold">UPI (PhonePe, GPay)</span>
            {USDT_NETWORKS.map((n) => (
              <span key={n.id} className={`px-3.5 py-1.5 bg-[#0B0D10] ${n.borderColor} border rounded-lg text-[9px] font-mono ${n.color} uppercase font-bold`}>
                {n.name}
              </span>
            ))}
          </div>
        </div>

        {/* Legal Disclaimer */}
        <div className="text-center text-[10px] text-[#8A9AAB]/60 max-w-2xl mx-auto space-y-1">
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
