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
    <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] selection:bg-[#D4AF37]/30 pt-8 pb-16 md:pt-10 md:pb-24 px-4 sm:px-6 relative overflow-hidden">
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
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
            <Layers className="w-3.5 h-3.5" />
            Transparent Commercial Tracks
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#F8FAFC] uppercase tracking-tight leading-[1.05]">
            Institutional <br />
            <span className="italic font-serif text-[#D4AF37]">Commercial Structure.</span>
          </h1>

          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed max-w-2xl mx-auto font-normal">
            No retail hidden fees or forced upsells. Clear, deterministic commercial terms for quantitative macroeconomic intelligence and production-grade MQL5 algorithmic software.
          </p>

          {/* Track Switcher */}
          <div className="flex items-center justify-center gap-3 pt-6">
            <button
              onClick={() => setActiveCommercialTrack("research")}
              className={`px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${activeCommercialTrack === "research"
                ? "bg-[#D4AF37] text-[#06080D] shadow-lg shadow-[#D4AF37]/20"
                : "border border-white/10 bg-[#0D121D] text-white/50 hover:text-white"
                }`}
            >
              <Building className="w-4 h-4" /> Track A: Pro Desk Research
            </button>

            <button
              onClick={() => setActiveCommercialTrack("licensing")}
              className={`px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${activeCommercialTrack === "licensing"
                ? "bg-[#D4AF37] text-[#06080D] shadow-lg shadow-[#D4AF37]/20"
                : "border border-white/10 bg-[#0D121D] text-white/50 hover:text-white"
                }`}
            >
              <Cpu className="w-4 h-4" /> Track B: Custom Algo Engineering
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
                className="w-14 h-8 rounded-full bg-[#0D121D] border border-white/15 p-1 relative transition-colors cursor-pointer"
                aria-label="Toggle annual or monthly billing"
              >
                <div
                  className={`w-6 h-6 rounded-full bg-[#D4AF37] transition-transform ${billingPeriod === "annual" ? "translate-x-6" : "translate-x-0"
                    }`}
                />
              </button>
              <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${billingPeriod === "annual" ? "text-white" : "text-white/40"}`}>
                Annual Billing <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#D4AF37] text-[9px] font-black uppercase">Save 25%</span>
              </span>
            </div>

            {/* Plans Comparison Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">

              {/* Free Wire Tier */}
              <div className="rounded-3xl border border-white/10 bg-[#0D121D] p-8 sm:p-10 flex flex-col justify-between space-y-8">
                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[9px] font-mono text-white/60 uppercase">
                    Open Community
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F8FAFC] uppercase tracking-wide">
                      Free Intelligence Wire
                    </h3>
                    <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                      Essential daily macro calendar events and central bank summaries for active FX and commodity traders.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#F8FAFC]">$0</span>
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
                      <div key={i} className="flex items-center gap-3 text-xs text-[#CBD5E1]">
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
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[#F8FAFC] text-xs font-black uppercase tracking-widest transition-all cursor-pointer"
                >
                  Access Live Research Wire <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Flagship $10 Tradebook Pro Pass */}
              <div className="rounded-3xl border border-emerald-500/40 bg-[#0D121D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative shadow-2xl">
                <div className="absolute top-0 right-8 -translate-y-1/2 px-4 py-1 rounded-full bg-emerald-400 text-[#06080D] text-[9px] font-black uppercase tracking-widest shadow-lg">
                  Trader Protection Pass
                </div>

                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-mono text-emerald-400 uppercase">
                    Execution Forensics App
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F8FAFC] uppercase tracking-wide">
                      $10 Tradebook Pro Pass
                    </h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      Bad-day fixture pre-warnings, anti-overtrading circuit breaker, mandatory trade interrogation, MT4/MT5 import, and PDF tear sheets.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-emerald-400">$10</span>
                    <span className="text-xs text-white/40 uppercase font-mono">/ 30-Day Pass (USDT/USDC)</span>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-white/[0.05]">
                    {[
                      "Pre-session FOMC/CPI & bad-weekday pre-warnings",
                      "Anti-overtrading & revenge-sizing lockout rails",
                      "Ask-Every-Trade discipline rubric + leak attribution",
                      "Unlimited MT4/MT5 HTML/XML/CSV statement imports",
                      "Print PDF tear sheet & Interactive candlestick chart replay"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#F8FAFC]">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleStartCheckout("IFX Tradebook Pro Pass", 10)}
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#06080D] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-emerald-500/20 cursor-pointer"
                >
                  Unlock $10 Pro Pass (USDT/USDC) <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Pro Desk Tier */}
              <div className="rounded-3xl border border-[#D4AF37]/40 bg-[#0D121D] p-8 sm:p-10 flex flex-col justify-between space-y-8 relative shadow-2xl">
                <div className="absolute top-0 right-8 -translate-y-1/2 px-4 py-1 rounded-full bg-[#D4AF37] text-[#06080D] text-[9px] font-black uppercase tracking-widest shadow-lg">
                  Flagship Institutional Desk
                </div>

                <div className="space-y-6">
                  <div className="inline-block px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[9px] font-mono text-[#D4AF37] uppercase">
                    Proprietary Alpha Desk
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-[#F8FAFC] uppercase tracking-wide">
                      IFX Pro Desk Tier
                    </h3>
                    <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                      Complete institutional intelligence wire. Real-time liquidity telemetry, proprietary positioning models, and direct desk interaction.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-[#D4AF37]">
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
                      "Real-time institutional order flow telemetry (ECN Liquidity Telemetry)",
                      "Proprietary CFTC COT positioning models & raw spreadsheets",
                      "Daily morning audio brief & institutional desk memos",
                      "Direct desk analyst Q&A & macro scenario briefings",
                      "The IFX Traders Manual (Vol. 1) + quarterly updates",
                      "VIP Institutional Telegram desk channel access",
                      "Priority desk support & customized event alert triggers"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#F8FAFC]">
                        <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />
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
                  className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-[#D4AF37] hover:bg-[#d8b96a] text-[#06080D] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#D4AF37]/25 cursor-pointer"
                >
                  Activate Pro Desk Access <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ── TRACK B: BESPOKE CUSTOM ALGO ENGINEERING ── */}
        {activeCommercialTrack === "licensing" && (
          <div className="space-y-12">
            <div className="max-w-4xl mx-auto rounded-3xl border border-[#D4AF37]/40 bg-[#0D121D] p-8 sm:p-12 relative shadow-2xl">
              <div className="max-w-2xl space-y-4">
                <div className="inline-block px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[9px] font-mono text-[#D4AF37] uppercase">
                  Bespoke Software Engineering
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-[#F8FAFC] uppercase tracking-wide">
                  Custom Trading Algorithm Development
                </h3>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  Have a trading strategy with rules you can explain? IFXTrades builds custom trading software around your requirements. Before development starts, we agree on the platform, deliverables, and how the software will be tested.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8 pt-8 border-t border-white/[0.08]">
                <div className="space-y-4">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] font-bold">
                    Four Concrete Deliverables
                  </h4>
                  <div className="space-y-2.5">
                    {[
                      "Written technical specification & parameter guide",
                      "Agreed acceptance criteria (spreads, slippage, sessions)",
                      "Commented source code & compiled executable binaries",
                      "Handover documentation & installation walk-through"
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-[#F8FAFC]">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold">
                    Supported Execution Platforms
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs text-[#CBD5E1] font-mono">
                    <span className="p-2 rounded bg-white/5 border border-white/5">MT5 (MQL5)</span>
                    <span className="p-2 rounded bg-white/5 border border-white/5">MT4 (MQL4)</span>
                    <span className="p-2 rounded bg-white/5 border border-white/5">PineScript Strategy Code</span>
                    <span className="p-2 rounded bg-white/5 border border-white/5">Python Async</span>
                    <span className="p-2 rounded bg-white/5 border border-white/5">cTrader cBot</span>
                    <span className="p-2 rounded bg-white/5 border border-white/5">FIX Protocol</span>
                  </div>
                </div>
              </div>

              <div className="mt-10 pt-8 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-6">
                <div>
                  <div className="text-xs text-slate-400">Fixed Milestone Pricing</div>
                  <div className="text-sm font-semibold text-white">Quoted per agreed technical specification</div>
                </div>
                <Link
                  to="/solutions/custom"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#D4AF37] hover:bg-[#d8b96a] text-[#06080D] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#D4AF37]/25 cursor-pointer"
                >
                  Request a project review <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Accepted Settlement Rails */}
        <div className="p-8 rounded-3xl border border-white/[0.06] bg-[#0D121D] max-w-4xl mx-auto space-y-4 text-center">
          <div className="text-xs font-black uppercase tracking-widest text-[#D4AF37]">
            Non-Custodial On-Chain Settlement
          </div>
          <p className="text-xs text-[#CBD5E1] max-w-xl mx-auto font-normal">
            All Tradebook Pro Passes and software milestones settle directly on-chain in stablecoins with automated public RPC TXID verification.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {USDT_NETWORKS.map((n) => (
              <span key={n.id} className={`px-3.5 py-1.5 bg-[#06080D] ${n.borderColor} border rounded-lg text-[9px] font-mono ${n.color} uppercase font-bold`}>
                {n.name}
              </span>
            ))}
          </div>
        </div>

        {/* Legal Disclaimer */}
        <div className="text-center text-[10px] text-[#CBD5E1]/60 max-w-2xl mx-auto space-y-1">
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
    </div>
  );
};
