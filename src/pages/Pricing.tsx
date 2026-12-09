import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence } from "motion/react";
import {
  Check,
  X,
  ArrowRight,
  ShieldCheck,
  Code2,
  Building,
  Layers,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { CompetitiveMatrix } from "../components/home/v2/CompetitiveMatrix";
import { USDT_NETWORKS } from "../config/cryptoAddresses";
import { PurchaseModal } from "../components/payments/PurchaseModal";

export const Pricing: React.FC = () => {
  const [activeCommercialTrack, setActiveCommercialTrack] = useState<"research" | "licensing">("research");
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [checkoutProduct, setCheckoutProduct] = useState<{ id: string; name: string; price: number } | null>(null);

  const handleStartCheckout = (name: string, price: number, explicitId?: string) => {
    const id =
      explicitId ||
      (name.toLowerCase().includes("tradebook")
        ? "tradebook_10_pass"
        : `IFX-${name.replace(/\s+/g, "-").toUpperCase()}`);
    setCheckoutProduct({ id, name, price });
    setPurchaseModalOpen(true);
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#05070B] text-[#F8FAFC] selection:bg-[#D4AF37]/30">
      <PageMeta
        title="Transparent Pricing — $10/mo Tradebook Pro & Custom Algo Engineering | IFXTrades"
        description="Free Tradebook Starter + Risk Auditor, recurring $10/month Tradebook Pro Pass (USDT/USDC), and white-box custom algorithmic software development."
        path="/pricing"
        keywords={[
          "IFXTrades pricing",
          "Tradebook Pro $10 monthly",
          "MQL5 algo engineering quote",
          "MT5 risk guardrails",
          "institutional trading tools pricing",
        ]}
      />

      <div className="pb-24">
        <PageHero
          eyebrow="Transparent Commercial Tracks"
          title="Institutional Plans &"
          accentTitle="Custom Engineering"
          description="Zero hidden platform fees or forced signal upsells. Clear terms across Tradebook Pro ($10 / 30 days) and bespoke MQL4/MQL5/Python/PineScript builds."
          badge={
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Non-Custodial · Zero Lock-In
            </span>
          }
          bottomSlot={
            <div className="flex flex-wrap items-center gap-3" role="tablist" aria-label="Commercial Tracks">
              <button
                type="button"
                role="tab"
                aria-selected={activeCommercialTrack === "research"}
                onClick={() => setActiveCommercialTrack("research")}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  activeCommercialTrack === "research"
                    ? "bg-[#D4AF37] text-[#05070B] shadow-sm shadow-[#D4AF37]/20"
                    : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                }`}
              >
                <Building className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Track A: Tradebook Pro &amp; Desk</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeCommercialTrack === "licensing"}
                onClick={() => setActiveCommercialTrack("licensing")}
                className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  activeCommercialTrack === "licensing"
                    ? "bg-[#D4AF37] text-[#05070B] shadow-sm shadow-[#D4AF37]/20"
                    : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                }`}
              >
                <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Track B: Custom Algo Engineering</span>
              </button>
            </div>
          }
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-14 px-4 pt-10 sm:px-6 lg:px-10">
          {/* ── TRACK A: IFX PRO DESK & TRADEBOOK ── */}
          {activeCommercialTrack === "research" && (
            <div className="space-y-10">
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#10B981]/[0.08] px-4 py-1.5 text-xs font-medium text-[#10B981] tabular-nums">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  No auto-renewal lock-in · Instant USDT/USDC &amp; Coupon activation · 30-day rolling Pro access
                </span>
              </div>

              {/* Plans Comparison Grid */}
              <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Tier 1: Free Intelligence Wire */}
                <div className="flex flex-col justify-between space-y-8 rounded-3xl border border-white/[0.08] bg-[#0B101B] p-8 sm:p-9">
                  <div className="space-y-6">
                    <span className="inline-block rounded-full border border-white/[0.12] bg-[#05070B] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D1D5DB]">
                      Open Community
                    </span>
                    <div>
                      <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
                        Free Intelligence Wire
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                        Essential daily macro calendar events, risk calculators, and central bank summaries for active FX and commodity desks.
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-black text-[#F8FAFC] tabular-nums">$0</span>
                      <span className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                        / Forever
                      </span>
                    </div>

                    <div className="space-y-3 border-t border-white/[0.08] pt-5">
                      {[
                        "Daily macro calendar event schedule & surprise delta",
                        "FOMC, ECB & BOJ policy meeting briefings",
                        "All 11 institutional position & risk calculators",
                        "Free AI Strategy Risk Auditor (<4.5% DD check)",
                        "Tradebook Starter (5 sample ticket log & sizer)",
                      ].map((feature) => (
                        <div key={feature} className="flex items-start gap-3 text-xs leading-relaxed text-[#D1D5DB]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                          <span>{feature}</span>
                        </div>
                      ))}
                      {[
                        "Unlimited MT4/MT5 statement & EA webhook sync",
                        "MAE/MFE optimizer & killzone edge attribution",
                        "30/mo quant debriefs & interactive chart replay",
                        "Custom white-box algo milestone scoping",
                      ].map((feature) => (
                        <div key={feature} className="flex items-start gap-3 text-xs leading-relaxed text-[#9CA3AF]">
                          <X className="mt-0.5 h-4 w-4 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Link
                    to="/journal"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-3.5 text-xs font-bold uppercase tracking-widest text-[#F8FAFC] transition hover:border-[#D4AF37]/50 hover:text-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                  >
                    <span>Start Free Tradebook Sandbox</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {/* Tier 2: Flagship $10 Tradebook Pro Pass */}
                <div className="relative flex flex-col justify-between space-y-8 rounded-3xl border border-[#10B981]/40 bg-[#0B101B] p-8 shadow-2xl sm:p-9">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#10B981]/80 to-transparent"
                  />
                  <div className="absolute top-0 right-8 -translate-y-1/2 rounded-full bg-[#10B981] px-4 py-1 text-[10px] font-black uppercase tracking-widest text-[#05070B] shadow-lg">
                    Trader Protection Pass
                  </div>

                  <div className="space-y-6">
                    <span className="inline-block rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                      Execution Forensics App
                    </span>
                    <div>
                      <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
                        Tradebook Pro Pass
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                        Bad-day fixture pre-warnings, anti-overtrading circuit breaker, mandatory trade interrogation, MT4/MT5 import, and PDF tear sheets.
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-black text-[#10B981] tabular-nums">$10</span>
                      <span className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] tabular-nums">
                        / 30-Day Pass (USDT/USDC)
                      </span>
                    </div>

                    <div className="space-y-3 border-t border-white/[0.08] pt-5">
                      {[
                        "Pre-session FOMC/CPI & bad-weekday pre-warnings",
                        "Anti-overtrading & revenge-sizing lockout rails",
                        "Ask-Every-Trade discipline rubric + leak attribution",
                        "Unlimited MT4/MT5 HTML/XML/CSV statement imports",
                        "Zero-VPS webhook sync + IFXTradesGateway.mq5 bridge",
                        "Print PDF tear sheet & interactive candlestick chart replay",
                      ].map((feature) => (
                        <div key={feature} className="flex items-start gap-3 text-xs leading-relaxed text-[#F8FAFC]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartCheckout("IFX Tradebook Pro Pass", 10, "tradebook_10_pass")}
                    className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 py-3.5 text-xs font-black uppercase tracking-widest text-[#05070B] shadow-lg shadow-[#10B981]/20 transition hover:bg-[#34D399] focus-visible:outline-2 focus-visible:outline-[#10B981]"
                  >
                    <span>Unlock $10 Pro Pass</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Tier 3: Custom White-Box Engineering & B2B Pilot */}
                <div className="relative flex flex-col justify-between space-y-8 rounded-3xl border border-[#D4AF37]/40 bg-[#0B101B] p-8 shadow-2xl sm:p-9">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
                  />
                  <div className="absolute top-0 right-8 -translate-y-1/2 rounded-full bg-[#D4AF37] px-4 py-1 text-[10px] font-black uppercase tracking-widest text-[#05070B] shadow-lg">
                    Bespoke &amp; Institutional
                  </div>

                  <div className="space-y-6">
                    <span className="inline-block rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                      White-Box Engineering &amp; B2B
                    </span>
                    <div>
                      <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
                        Custom Algo &amp; B2B Pilots
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                        Client-specified execution systems in MQL4, MQL5, Python, TradingView PineScript, or cTrader with milestone scoping and full source handover.
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-[#D4AF37]">Milestone Quote</span>
                      <span className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF] tabular-nums">
                        / 100% Source Ownership
                      </span>
                    </div>

                    <div className="space-y-3 border-t border-white/[0.08] pt-5">
                      {[
                        "Everything in Free Intelligence & Risk Auditor included",
                        "Custom MQL4 / MQL5 / Python / PineScript / cTrader build",
                        "Deterministic drawdown & spread-spike guardrails",
                        "Prop-firm rules compliance & tick-level stress testing",
                        "Zero black-box vendor lock-in — full source ownership",
                        "B2B Broker Growth & Master-IB corridor analytics",
                        "Written specification & acceptance test agreement",
                      ].map((feature) => (
                        <div key={feature} className="flex items-start gap-3 text-xs leading-relaxed text-[#F8FAFC]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Link
                      to="/algorithms"
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E6C25A] px-5 py-3.5 text-xs font-black uppercase tracking-widest text-[#05070B] shadow-lg shadow-[#D4AF37]/20 transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                    >
                      <span>Request Custom Scope</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/brokers#business-inquiry"
                      className="inline-flex w-full items-center justify-center py-1 text-[11px] font-mono text-[#38BDF8] hover:underline"
                    >
                      Broker / Liquidity Pilot Desk →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── TRACK B: BESPOKE CUSTOM ALGO ENGINEERING ── */}
          {activeCommercialTrack === "licensing" && (
            <div className="mx-auto max-w-4xl space-y-8">
              <div className="relative rounded-3xl border border-[#D4AF37]/40 bg-[#0B101B] p-8 shadow-2xl sm:p-12">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/75 to-transparent"
                />

                <div className="max-w-2xl space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    Bespoke Software Engineering
                  </span>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
                    Custom Trading Algorithm Development
                  </h2>
                  <p className="text-sm leading-relaxed text-[#D1D5DB]">
                    Have a trading strategy with rules you can specify clearly? IFXTrades engineers white-box execution software around your exact parameters. Before code begins, we sign off on platform targets, risk guardrails, and acceptance verification.
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-8 border-t border-white/[0.08] pt-8 md:grid-cols-2">
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                      Four Concrete Deliverables
                    </h3>
                    <div className="space-y-3">
                      {[
                        "Written technical specification & parameter guide",
                        "Agreed acceptance criteria (spreads, slippage, sessions)",
                        "Commented source code & compiled executable binaries",
                        "Handover documentation & installation walk-through",
                      ].map((item) => (
                        <div key={item} className="flex items-start gap-3 text-xs leading-relaxed text-[#F8FAFC]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
                      Supported Execution Platforms
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5 text-xs font-medium text-[#F8FAFC]">
                      {[
                        "MT5 (MQL5)",
                        "MT4 (MQL4)",
                        "PineScript Strategy",
                        "Python Async",
                        "cTrader cBot",
                        "FIX Protocol",
                      ].map((platform) => (
                        <span
                          key={platform}
                          className="rounded-xl border border-white/[0.08] bg-[#05070B] px-3 py-2.5"
                        >
                          {platform}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-10 flex flex-col items-start justify-between gap-6 border-t border-white/[0.08] pt-8 sm:flex-row sm:items-center">
                  <div>
                    <div className="text-xs font-medium text-[#9CA3AF]">Fixed Milestone Pricing</div>
                    <div className="mt-0.5 text-sm font-bold text-[#F8FAFC]">
                      Quoted per agreed technical specification &amp; execution platform
                    </div>
                  </div>
                  <Link
                    to="/algorithms#project-review"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E6C25A] px-7 py-3.5 text-xs font-black uppercase tracking-widest text-[#05070B] shadow-lg shadow-[#D4AF37]/20 transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-[#D4AF37] sm:w-auto"
                  >
                    <span>Request a Project Review</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Industry Comparison Matrix */}
          <CompetitiveMatrix />

          {/* Accepted Settlement Rails */}
          <div className="mx-auto max-w-4xl space-y-4 rounded-3xl border border-white/[0.08] bg-[#0B101B] p-6 text-center sm:p-8">
            <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
              Non-Custodial On-Chain Settlement
            </div>
            <p className="mx-auto max-w-xl text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">
              All Tradebook Pro Passes and software milestones settle directly on-chain in stablecoins with automated public RPC TXID verification.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {USDT_NETWORKS.map((n) => (
                <span
                  key={n.id}
                  className={`rounded-lg border bg-[#05070B] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tabular-nums ${n.borderColor} ${n.color}`}
                >
                  {n.name}
                </span>
              ))}
            </div>
          </div>

          {/* Legal Disclaimer */}
          <footer className="mx-auto max-w-3xl space-y-1.5 text-center text-xs leading-relaxed text-[#9CA3AF]">
            <p>
              IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
            </p>
            <p>
              All sales of downloadable software and digital research services are governed by our Terms of Service.
            </p>
          </footer>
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

export default Pricing;
