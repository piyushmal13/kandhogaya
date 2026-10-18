import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  X,
  ShieldCheck,
  Zap,
  ArrowRight,
  HelpCircle,
  CreditCard,
  Building2,
  Terminal,
  Cpu,
  Sparkles,
  Lock,
  ChevronDown
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { cn } from "../utils/cn";

interface AccountTier {
  id: string;
  name: string;
  badge?: string;
  popular?: boolean;
  tagline: string;
  minDeposit: string;
  spreads: string;
  commission: string;
  leverage: string;
  minLot: string;
  platforms: string[];
  executionSpeed: string;
  vps: string;
  features: string[];
  ctaText: string;
}

const ACCOUNT_TIERS: AccountTier[] = [
  {
    id: "standard",
    name: "Standard ECN",
    tagline: "Direct institutional market access with zero commission and all-inclusive raw spreads.",
    minDeposit: "$100",
    spreads: "From 0.8 pips",
    commission: "$0.00 / lot",
    leverage: "Up to 1:500",
    minLot: "0.01 Lot",
    platforms: ["MetaTrader 5", "WebTrader", "iOS / Android"],
    executionSpeed: "< 1.5ms",
    vps: "Available upon request",
    features: [
      "No dealing desk (100% STP)",
      "Zero commission per trade",
      "Over 150+ tradeable instruments",
      "Negative balance protection",
      "Hedging & scalping permitted",
      "Full EA automated trading support",
      "Standard 24/5 support desk"
    ],
    ctaText: "Open Standard Account"
  },
  {
    id: "pro",
    name: "Pro Algorithmic",
    badge: "MOST POPULAR",
    popular: true,
    tagline: "Ultra-tight raw spreads from 0.0 pips engineered for high-frequency EAs and quantitative systematic models.",
    minDeposit: "$1,000",
    spreads: "From 0.0 pips",
    commission: "$3.00 / lot per side",
    leverage: "Up to 1:500",
    minLot: "0.01 Lot",
    platforms: ["MetaTrader 5", "TradingView Webhooks", "WebTrader", "Mobile"],
    executionSpeed: "< 1.0ms (NY4)",
    vps: "Free Equinix NY4 VPS",
    features: [
      "Direct Tier-1 bank ECN order book",
      "True raw spreads from 0.0 pips",
      "Sub-millisecond Equinix NY4 cross-connect",
      "TradingView webhook bridging included",
      "Free ultra-low latency NY4 VPS included",
      "Unrestricted tick scalping & news execution",
      "Dedicated quantitative technical support"
    ],
    ctaText: "Open Pro Algorithmic"
  },
  {
    id: "prime",
    name: "Institutional Prime",
    badge: "INSTITUTIONAL / FAMILY OFFICE",
    tagline: "Bespoke liquidity streams, dedicated FIX 4.4/5.0 engine, and direct fiber cross-connect for high-volume desks.",
    minDeposit: "$25,000",
    spreads: "From 0.0 pips (Custom Pool)",
    commission: "From $1.75 / lot (Volume Tiers)",
    leverage: "Up to 1:200",
    minLot: "0.1 Lot",
    platforms: ["MetaTrader 5 Institutional", "FIX 4.4 / 5.0 API", "Bloomberg Console"],
    executionSpeed: "< 0.8ms (Direct Port)",
    vps: "Dedicated Bare-Metal Server",
    features: [
      "Custom multi-asset liquidity aggregation",
      "Volume-tiered commission down to $1.75/lot",
      "Dedicated FIX protocol 4.4/5.0 direct ports",
      "Bloomberg Command Console access",
      "Dedicated Senior Institutional Desk Director",
      "Custom margin terms & tri-party custody",
      "Daily institutional macro intelligence briefings"
    ],
    ctaText: "Apply For Prime Desk"
  }
];

interface SpecComparisonRow {
  category: string;
  name: string;
  standard: string | boolean;
  pro: string | boolean;
  prime: string | boolean;
}

const COMPARISON_SPECS: SpecComparisonRow[] = [
  { category: "Pricing & Spreads", name: "Spreads Model", standard: "Spread-Only (No Commission)", pro: "Raw ECN Spreads", prime: "Custom Prime Liquidity" },
  { category: "Pricing & Spreads", name: "EUR/USD Typical Spread", standard: "0.8 pips", pro: "0.0 - 0.1 pips", prime: "0.0 pips (Zero markup)" },
  { category: "Pricing & Spreads", name: "Commission per Lot", standard: "$0.00", pro: "$3.00 / side ($6 RT)", prime: "From $1.75 / side" },
  { category: "Pricing & Spreads", name: "Deposit Fees", standard: "0.00%", pro: "0.00%", prime: "0.00%" },
  { category: "Pricing & Spreads", name: "Withdrawal Fees", standard: "0.00%", pro: "0.00%", prime: "0.00%" },

  { category: "Execution & Technology", name: "Execution Type", standard: "STP Market Execution", pro: "True ECN DMA", prime: "DMA / FIX API Direct" },
  { category: "Execution & Technology", name: "Server Location", standard: "Equinix NY4 (Secaucus)", pro: "Equinix NY4 (Secaucus)", prime: "Equinix NY4 / LD4 Dual" },
  { category: "Execution & Technology", name: "Average Latency", standard: "< 1.5ms", pro: "< 1.0ms", prime: "< 0.8ms" },
  { category: "Execution & Technology", name: "Requotes", standard: "Zero Requotes", pro: "Zero Requotes", prime: "Zero Requotes" },
  { category: "Execution & Technology", name: "Free NY4 VPS", standard: "Balance > $3,000", pro: "Included Free", prime: "Dedicated Bare-Metal" },
  { category: "Execution & Technology", name: "TradingView Webhooks", standard: false, pro: true, prime: true },
  { category: "Execution & Technology", name: "FIX 4.4 / 5.0 API", standard: false, pro: false, prime: true },

  { category: "Account Trading Rules", name: "Min Deposit", standard: "$100", pro: "$1,000", prime: "$25,000" },
  { category: "Account Trading Rules", name: "Max Leverage", standard: "1:500", pro: "1:500", prime: "1:200" },
  { category: "Account Trading Rules", name: "Minimum Lot Size", standard: "0.01 Lot", pro: "0.01 Lot", prime: "0.10 Lot" },
  { category: "Account Trading Rules", name: "Expert Advisors (EAs)", standard: true, pro: true, prime: true },
  { category: "Account Trading Rules", name: "Scalping Allowed", standard: true, pro: true, prime: true },
  { category: "Account Trading Rules", name: "Hedging Allowed", standard: true, pro: true, prime: true },
  { category: "Account Trading Rules", name: "Swap-Free (Islamic)", standard: true, pro: true, prime: true },
  { category: "Account Trading Rules", name: "Negative Balance Protection", standard: true, pro: true, prime: true },
  { category: "Account Trading Rules", name: "Support Level", standard: "24/5 Standard Support", pro: "Priority Tech Support", prime: "Dedicated Desk Executive" }
];

export const Accounts: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  return (
    <>
      <PageMeta
        title="Institutional Account Tiers — Raw ECN, Pro Algo & Prime Desk | IFX Trades"
        description="Choose the institutional trading account tailored to your strategy. Raw spreads from 0.0 pips, sub-millisecond Equinix NY4 cross-connect, and zero fee funding."
        path="/accounts"
        keywords={[
          "IFX Trades accounts",
          "institutional ECN account",
          "raw spread trading account",
          "FIX API forex broker",
          "MT5 low spread account",
          "Equinix NY4 VPS trading",
          "algorithmic forex account"
        ]}
      />

      <div className="relative min-h-screen bg-[var(--ifx-bg)] text-[var(--ifx-text)] pb-24">
        {/* Ambient Top Glow */}
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[400px] bg-[radial-gradient(ellipse_at_top,rgba(0,163,255,0.12),transparent_70%)]" />

        {/* ── HEADER ── */}
        <section className="relative z-10 pt-10 pb-16 max-w-7xl mx-auto px-6 sm:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#00a3ff]/30 bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-[0.25em] mb-4">
            <Cpu className="w-3.5 h-3.5" /> Institutional Account Architecture
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
            Engineered For Scale. <br />
            <span className="text-shimmer">Discretionary to Algorithmic.</span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--ifx-text-muted)] max-w-2xl mx-auto mt-4 leading-relaxed">
            Select the account structure that matches your capital volume and algorithmic execution speed. All tiers benefit from 100% segregated client funds and Equinix NY4 cross-connects.
          </p>
        </section>

        {/* ── THREE FLAGSHIP TIER CARDS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-20">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
            {ACCOUNT_TIERS.map((tier) => (
              <div
                key={tier.id}
                className={cn(
                  "relative flex flex-col justify-between rounded-3xl p-8 sm:p-10 transition-all duration-300 backdrop-blur-2xl",
                  tier.popular
                    ? "border-2 border-[#00a3ff] bg-gradient-to-b from-[rgba(14,24,48,0.85)] to-[rgba(7,14,28,0.95)] shadow-2xl shadow-[#00a3ff]/20 lg:-translate-y-2"
                    : "border border-white/10 bg-[rgba(10,16,28,0.7)] hover:border-white/20"
                )}
              >
                {/* Popular / Tier Badge */}
                {tier.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-[#00a3ff] text-white text-[9px] font-black uppercase tracking-widest shadow-md">
                    {tier.badge}
                  </div>
                )}

                <div>
                  {/* Title & Tagline */}
                  <div className="border-b border-white/10 pb-6 mb-6">
                    <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white">
                      {tier.name}
                    </h3>
                    <p className="text-xs text-[var(--ifx-text-muted)] mt-2 leading-relaxed min-h-[3rem]">
                      {tier.tagline}
                    </p>
                  </div>

                  {/* Core Metrics Grid */}
                  <div className="grid grid-cols-2 gap-4 pb-6 mb-6 border-b border-white/10 font-mono text-center">
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[var(--ifx-text-muted)]">Min Deposit</div>
                      <div className="text-lg font-bold text-white mt-1">{tier.minDeposit}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[var(--ifx-text-muted)]">Raw Spreads</div>
                      <div className="text-lg font-bold text-[#00a3ff] mt-1">{tier.spreads}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[var(--ifx-text-muted)]">Commission</div>
                      <div className="text-xs font-bold text-white mt-2">{tier.commission}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[var(--ifx-text-muted)]">Max Leverage</div>
                      <div className="text-lg font-bold text-emerald-400 mt-1">{tier.leverage}</div>
                    </div>
                  </div>

                  {/* Features List */}
                  <div className="space-y-3 mb-8">
                    <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--ifx-text-muted)] mb-3">
                      Tier Specifications
                    </div>
                    {tier.features.map((feature, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-white/80">
                        <Check className="w-4 h-4 text-[#00a3ff] shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card CTA */}
                <div className="pt-4 border-t border-white/10">
                  <Link
                    to="/contact"
                    className={cn(
                      "w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                      tier.popular
                        ? "bg-[#00a3ff] hover:bg-[#008bff] text-white shadow-xl shadow-[#00a3ff]/30 hover:scale-[1.02]"
                        : "border border-white/20 bg-white/5 hover:bg-white/10 text-white"
                    )}
                  >
                    {tier.ctaText} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── SIDE-BY-SIDE TECHNICAL COMPARISON MATRIX ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-20">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
              Full Account Specification Matrix
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] mt-2">
              Compare operational parameters, fee structures, and execution technology across all account classes.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-[10px] font-black uppercase tracking-[0.25em] text-[var(--ifx-text-muted)]">
                    <th className="py-5 px-6">Parameters</th>
                    <th className="py-5 px-6 text-center">Standard ECN</th>
                    <th className="py-5 px-6 text-center text-[#00a3ff]">Pro Algorithmic</th>
                    <th className="py-5 px-6 text-center">Institutional Prime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {COMPARISON_SPECS.map((row, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-6 font-sans font-medium text-white/90">
                        {row.name}
                      </td>

                      {/* Standard */}
                      <td className="py-3.5 px-6 text-center text-[var(--ifx-text-muted)]">
                        {typeof row.standard === "boolean" ? (
                          row.standard ? <Check className="w-4 h-4 text-emerald-400 mx-auto" /> : <X className="w-4 h-4 text-red-400/60 mx-auto" />
                        ) : (
                          row.standard
                        )}
                      </td>

                      {/* Pro */}
                      <td className="py-3.5 px-6 text-center font-bold text-white bg-[#00a3ff]/5">
                        {typeof row.pro === "boolean" ? (
                          row.pro ? <Check className="w-4 h-4 text-[#00a3ff] mx-auto" /> : <X className="w-4 h-4 text-red-400/60 mx-auto" />
                        ) : (
                          row.pro
                        )}
                      </td>

                      {/* Prime */}
                      <td className="py-3.5 px-6 text-center font-bold text-emerald-400">
                        {typeof row.prime === "boolean" ? (
                          row.prime ? <Check className="w-4 h-4 text-emerald-400 mx-auto" /> : <X className="w-4 h-4 text-red-400/60 mx-auto" />
                        ) : (
                          row.prime
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── FUNDING & WITHDRAWAL RAILS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-20">
          <div className="rounded-3xl border border-white/10 bg-[rgba(10,16,28,0.6)] backdrop-blur-2xl p-8 sm:p-12">
            <div className="max-w-2xl mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-black uppercase tracking-wider mb-2">
                <CreditCard className="w-3.5 h-3.5" /> 0% Deposit & Withdrawal Fees
              </div>
              <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
                Instant Funding & Segregated Rails
              </h3>
              <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] mt-1">
                Fund and withdraw seamlessly across global banking channels, institutional crypto wallets, and local settlement networks.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { name: "USDT / USDC", type: "TRC-20 / ERC-20 Crypto", fee: "0% Fee", speed: "Instant (1-3 min confirmation)" },
                { name: "Bank Wire / SWIFT", type: "Tier-1 Custodian Accounts", fee: "0% Deposit Fee", speed: "Same-Day / 24h Settlement" },
                { name: "Credit & Debit Cards", type: "Visa & Mastercard Secure", fee: "0% Fee", speed: "Instant Settlement" },
                { name: "Local Rails / UPI", type: "Instant Banking & NetBanking", fee: "0% Fee", speed: "Instant Processing" }
              ].map((rail, i) => (
                <div key={i} className="p-5 rounded-2xl border border-white/5 bg-white/[0.02]">
                  <div className="text-sm font-black text-white">{rail.name}</div>
                  <div className="text-[10px] text-[var(--ifx-text-muted)] mt-0.5">{rail.type}</div>
                  <div className="mt-4 flex items-center justify-between text-xs font-mono">
                    <span className="text-emerald-400 font-bold">{rail.fee}</span>
                    <span className="text-white/40 text-[10px]">{rail.speed}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── ONBOARDING IN 3 STEPS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-20 text-center">
          <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mb-2">
            Get Started In 3 Simple Steps
          </h3>
          <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] mb-12">
            From application to sub-millisecond execution in under 5 minutes.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { step: "01", title: "Select Account & Register", desc: "Choose your tier and complete institutional identity verification in minutes." },
              { step: "02", title: "Fund via Zero-Fee Rails", desc: "Deposit instantly via Crypto, Bank Wire, or Cards with 100% funds segregation." },
              { step: "03", title: "Connect MT5 & Deploy", desc: "Receive your credentials instantly. Connect MT5, webhooks, or FIX API and trade." }
            ].map((step) => (
              <div key={step.step} className="p-8 rounded-2xl border border-white/10 bg-[rgba(14,20,40,0.4)] backdrop-blur-xl relative">
                <div className="text-3xl font-mono font-black text-[#00a3ff] mb-4">{step.step}</div>
                <h4 className="text-base font-bold text-white mb-2">{step.title}</h4>
                <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── INSTITUTIONAL FAQ ── */}
        <section className="relative z-10 max-w-4xl mx-auto px-6 sm:px-8 mb-16">
          <div className="text-center mb-8">
            <h3 className="text-xl sm:text-3xl font-black uppercase tracking-tight text-white">
              Frequently Asked Questions
            </h3>
          </div>

          <div className="space-y-3">
            {[
              {
                q: "How are client funds protected?",
                a: "All client funds are held in strictly segregated bank accounts at Tier-1 credit institutions. Client money is never used for company operations, hedging, or liquidity provider guarantees."
              },
              {
                q: "What is the difference between Standard ECN and Pro Algorithmic?",
                a: "Standard ECN has zero commission per lot with all-inclusive spreads starting at 0.8 pips. Pro Algorithmic gives you direct access to raw interbank spreads starting from 0.0 pips, with a transparent $3.00 commission per standard lot."
              },
              {
                q: "Are Expert Advisors (EAs) and high-frequency scalping allowed?",
                a: "Yes, 100%. All trading styles including latency arbitrage mitigation, news trading, grid systems, and high-frequency algorithms are supported without restriction or artificial execution delays."
              },
              {
                q: "How do I qualify for the free Equinix NY4 VPS?",
                a: "Clients on the Pro Algorithmic tier or maintaining an account equity of $1,000+ receive complimentary access to an ultra-low latency Windows/Linux VPS co-located in Equinix NY4."
              }
            ].map((faq, i) => (
              <div
                key={i}
                className="rounded-xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-xl overflow-hidden"
              >
                <button
                  onClick={() => toggleFaq(i)}
                  className="w-full py-4 px-6 text-left flex items-center justify-between text-xs sm:text-sm font-bold text-white hover:text-[#00a3ff] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={cn("w-4 h-4 transition-transform duration-200", openFaq === i && "rotate-180 text-[#00a3ff]")} />
                </button>
                <AnimatePresence>
                  {openFaq === i && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="px-6 pb-4 text-xs text-[var(--ifx-text-muted)] leading-relaxed border-t border-white/5 pt-3"
                    >
                      {faq.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </section>

        {/* ── FOOTER CALL TO ACTION ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 text-center">
          <div className="p-8 sm:p-12 rounded-3xl border border-[#00a3ff]/30 bg-gradient-to-r from-[#030914] via-[#051426] to-[#030914]">
            <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mb-3">
              Open Your Institutional Account Today
            </h3>
            <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] max-w-xl mx-auto mb-6">
              Join thousands of systematic quants and professional traders executing on sub-millisecond liquidity.
            </p>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#00a3ff]/30 hover:scale-105"
            >
              Start Account Registration <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
};

export default Accounts;
