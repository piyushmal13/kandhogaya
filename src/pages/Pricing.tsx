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
import { getAttribution } from "../lib/attribution";
import { trackConversion } from "../lib/tracking";
import { useAuth } from "../contexts/AuthContext";

export const Pricing: React.FC = () => {
  const { user, userProfile, access } = useAuth();
  const isProMember = Boolean(user && (userProfile?.isPro || access?.tradebookPro));
  const profileWithExpiry = userProfile as
    | { pro_expires_at?: string | null; proExpiresAt?: string | null }
    | null;
  const proExpiresAt = profileWithExpiry?.pro_expires_at || profileWithExpiry?.proExpiresAt || null;
  const formattedProExpiry =
    proExpiresAt && !Number.isNaN(Date.parse(proExpiresAt))
      ? new Date(proExpiresAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;

  const [activeCommercialTrack, setActiveCommercialTrack] = useState<"research" | "licensing">("research");
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [checkoutProduct, setCheckoutProduct] = useState<{ id: string; name: string; price: number } | null>(null);

  const handleStartCheckout = (name: string, price: number, explicitId?: string) => {
    const id =
      explicitId ||
      (name.toLowerCase().includes("tradebook")
        ? "tradebook_10_pass"
        : `IFX-${name.replace(/\s+/g, "-").toUpperCase()}`);
    const attr = getAttribution();
    trackConversion("InitiateCheckout", {
      label: `${name}${attr.ref ? ` (${attr.ref})` : ""}`,
      valueUsd: price,
      category: id,
    });
    setCheckoutProduct({ id, name, price });
    setPurchaseModalOpen(true);
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#05070B] text-[#F8FAFC] selection:bg-[#D4AF37]/30">
      <PageMeta
        title="Transparent Pricing — $10/30-day Tradebook Pro & Custom Algo Engineering | IFXTrades"
        description="Free Tradebook Starter + Risk Auditor, a $10/30-day Tradebook Pro Pass (USDT/USDC), and white-box custom algorithmic software development."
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
          description="Zero hidden platform fees or forced signal upsells. Clear terms across Tradebook Pro ($10 / 30 days) and custom white-box MQL4, MQL5, Python, and PineScript builds."
          badge={
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 text-xs font-medium text-[#10B981]">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Read-only MT5 · No auto-renewal
            </span>
          }
          bottomSlot={
            <div className="flex flex-wrap items-center gap-3" role="tablist" aria-label="Commercial Tracks">
              <button
                type="button"
                role="tab"
                aria-selected={activeCommercialTrack === "research"}
                onClick={() => setActiveCommercialTrack("research")}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  activeCommercialTrack === "research"
                    ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                    : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                }`}
              >
                <Building className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>Track A: Tradebook Pro &amp; Desk</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeCommercialTrack === "licensing"}
                onClick={() => setActiveCommercialTrack("licensing")}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  activeCommercialTrack === "licensing"
                    ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                    : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                }`}
              >
                <Code2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>Track B: Custom Algo Engineering</span>
              </button>
            </div>
          }
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-12 px-4 pt-10 sm:px-6 lg:px-10">
          {/* ── TRACK A: IFX PRO DESK & TRADEBOOK ── */}
          {activeCommercialTrack === "research" && (
            <div className="space-y-8">
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/[0.08] px-4 py-1.5 text-xs font-medium text-[#10B981] tabular-nums">
                  <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  No auto-renewal lock-in · Instant Card / UPI (Dodo) &amp; USDT/USDC activation · 30-day rolling Pro access
                </span>
              </div>

              {/* Plans Comparison Grid */}
              <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Tier 1: Free Intelligence Wire */}
                <div className="flex flex-col justify-between space-y-8 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]">
                  <div className="space-y-6">
                    <span className="inline-block rounded-md border border-white/[0.12] bg-[#05070B] px-3 py-1 text-xs font-medium text-[#D1D5DB]">
                      Open community
                    </span>
                    <div>
                      <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
                        Free Intelligence Wire
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                        Essential daily macro calendar events, risk calculators, and central bank summaries for active FX and commodity desks.
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-semibold text-[#F8FAFC] tabular-nums">$0</span>
                      <span className="text-xs font-medium text-[#9CA3AF]">
                        forever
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
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" strokeWidth={1.5} aria-hidden="true" />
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
                          <X className="mt-0.5 h-4 w-4 shrink-0 text-[#9CA3AF]" strokeWidth={1.5} aria-hidden="true" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Link
                    to="/journal"
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 hover:text-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                  >
                    <span>Open free Tradebook sandbox</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>

                {/* Tier 2: Flagship $10 Tradebook Pro Pass */}
                <div className="flex flex-col justify-between space-y-8 rounded-2xl border border-[#D4AF37]/45 bg-[#0B101B] p-6 sm:p-8 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]">
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {isProMember ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/45 bg-[#10B981]/15 px-3 py-1 text-xs font-semibold text-[#10B981] tabular-nums [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>
                            Pro Pass Active{formattedProExpiry ? ` · Exp ${formattedProExpiry}` : ""}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-block rounded-md border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 text-xs font-medium text-[#10B981]">
                          Execution forensics
                        </span>
                      )}
                      <span className="font-mono text-xs font-medium text-[#D4AF37]">
                        {isProMember ? "Active plan" : "Recommended"}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
                        Tradebook Pro Pass
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                        MT4/MT5 Investor Bridge &amp; EA Webhook, unlimited Broker Statement/PDF/Screenshot imports, prop drawdown guardrails, multi-account analytics, and 30 AI execution debriefs/mo.
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-semibold text-[#10B981] tabular-nums">$10</span>
                      <span className="text-xs font-medium text-[#9CA3AF] tabular-nums">
                        per 30 days (Card / UPI / USDT / USDC)
                      </span>
                    </div>

                    <div className="space-y-3 border-t border-white/[0.08] pt-5">
                      {[
                        "MT4/MT5 Investor Bridge & zero-VPS EA webhook",
                        "Unlimited Broker Statement, PDF & Screenshot imports",
                        "Prop Drawdown (<4.5% DD) & tilt guardrails",
                        "Multi-account desk analytics & PDF tear sheets",
                        "30 AI execution debriefs/mo & MAE/MFE exit metrics",
                        "Instant Card/UPI & Crypto unlock (no auto-renewal)",
                      ].map((feature) => (
                        <div key={feature} className="flex items-start gap-3 text-xs leading-relaxed text-[#F8FAFC]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" strokeWidth={1.5} aria-hidden="true" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {isProMember ? (
                    <div className="space-y-2.5">
                      <Link
                        to="/journal"
                        className="fi-btn-gold inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                      >
                        <span>Open Tradebook Pro</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleStartCheckout("IFX Tradebook Pro Pass", 10, "tradebook_10_pass")}
                        className="inline-flex w-full cursor-pointer items-center justify-center py-1 text-xs font-medium text-[#9CA3AF] underline-offset-4 transition-colors hover:text-[#F8FAFC] hover:underline focus-visible:outline-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-950"
                      >
                        Extend +30 Days ($10)
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartCheckout("IFX Tradebook Pro Pass", 10, "tradebook_10_pass")}
                      className="fi-btn-gold inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                    >
                      <span>Get Pro Pass ($10)</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Tier 3: Custom White-Box Engineering & B2B Pilot */}
                <div className="flex flex-col justify-between space-y-8 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]">
                  <div className="space-y-6">
                    <span className="inline-block rounded-md border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-xs font-medium text-[#D4AF37]">
                      White-box engineering &amp; B2B
                    </span>
                    <div>
                      <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
                        Custom Algo &amp; B2B Pilots
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                        Client-specified execution systems in MQL4, MQL5, Python, TradingView PineScript, or cTrader with milestone scoping and full source handover.
                      </p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-semibold text-[#D4AF37]">Milestone quote</span>
                      <span className="text-xs font-medium text-[#9CA3AF] tabular-nums">
                        full source ownership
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
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Link
                      to="/algorithms"
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 hover:text-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                    >
                      <span>Request custom scope</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                    <Link
                      to="/brokers#business-inquiry"
                      className="inline-flex w-full items-center justify-center py-1 text-xs font-mono text-[#38BDF8] hover:underline"
                    >
                      Broker and liquidity pilot desk &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── TRACK B: CUSTOM WHITE-BOX ALGO ENGINEERING ── */}
          {activeCommercialTrack === "licensing" && (
            <div className="mx-auto max-w-4xl space-y-8">
              <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-6 sm:p-10 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]">
                <div className="max-w-2xl space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-xs font-medium text-[#D4AF37]">
                    <Layers className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    Custom white-box engineering
                  </span>
                  <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl">
                    Custom Trading Algorithm Development
                  </h2>
                  <p className="text-sm leading-relaxed text-[#D1D5DB]">
                    Have a trading strategy with rules you can specify clearly? IFXTrades engineers white-box execution software around your exact parameters. Before code begins, we sign off on platform targets, risk guardrails, and acceptance verification.
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-8 border-t border-white/[0.08] pt-8 md:grid-cols-2">
                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold text-[#D4AF37]">
                      Deliverables
                    </h3>
                    <div className="space-y-3">
                      {[
                        "Written technical specification & parameter guide",
                        "Agreed acceptance criteria (spreads, slippage, sessions)",
                        "Commented source code & compiled executable binaries",
                        "Handover documentation & installation walk-through",
                      ].map((item) => (
                        <div key={item} className="flex items-start gap-3 text-xs leading-relaxed text-[#F8FAFC]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" strokeWidth={1.5} aria-hidden="true" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold text-[#9CA3AF]">
                      Supported execution platforms
                    </h3>
                    <div className="grid grid-cols-2 gap-3 text-xs font-medium text-[#F8FAFC]">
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

                <div className="mt-8 flex flex-col items-start justify-between gap-6 border-t border-white/[0.08] pt-8 sm:flex-row sm:items-center">
                  <div>
                    <div className="text-xs font-medium text-[#9CA3AF]">Fixed milestone pricing</div>
                    <div className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">
                      Quoted per agreed technical specification and execution platform
                    </div>
                  </div>
                  <Link
                    to="/algorithms#project-review"
                    className="fi-btn-gold inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37] sm:w-auto"
                  >
                    <span>Request project review</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Industry Comparison Matrix */}
          <CompetitiveMatrix />

          {/* Accepted Settlement Rails */}
          <div className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 text-center sm:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]">
            <div className="text-xs font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]">
              Dodo Payments (Card / UPI) &amp; direct on-chain settlement
            </div>
            <p className="mx-auto max-w-xl text-xs leading-relaxed text-[#D1D5DB] sm:text-sm [[data-theme=pearl]_&]:text-slate-600">
              Tradebook Pro Passes settle via Dodo Payments (Cards, UPI, Apple Pay) or directly on-chain in stablecoins with automated public RPC TXID verification.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <span className="rounded-lg border border-[#38BDF8]/35 bg-[#05070B] px-3 py-1.5 font-mono text-xs font-medium text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700">
                Dodo Card / UPI
              </span>
              {USDT_NETWORKS.map((n) => (
                <span
                  key={n.id}
                  className={`rounded-lg border bg-[#05070B] px-3 py-1.5 font-mono text-xs font-medium tabular-nums [[data-theme=pearl]_&]:bg-slate-50 ${n.borderColor} ${n.color}`}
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
