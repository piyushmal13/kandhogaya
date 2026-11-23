import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  GraduationCap,
  Calendar,
  CheckCircle2,
  Clock,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Zap,
  Globe2,
  Lock,
  Layers,
  Sparkles,
  Download,
  Check,
  Send,
  CreditCard,
  QrCode,
  Copy
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { WebinarHub } from "../components/events/WebinarHub";

export const Academy: React.FC = () => {

  // $10 Pass Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [passEmail, setPassEmail] = useState("");
  const [paymentNetwork, setPaymentNetwork] = useState<"TRC20" | "BEP20">("TRC20");
  const [txHash, setTxHash] = useState("");
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  const TRC20_WALLET = "TYDnP1aFv3J9z8e4b7x7G5k6UqP9r1m8Xs";
  const BEP20_WALLET = "0x892a7c41b80d53c51283fa71b6973e7f0b5d9321";

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passEmail || !passEmail.includes("@") || !txHash.trim()) return;
    setIsSubmittingOrder(true);
    setOrderError(null);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Survival Manual Purchaser",
          email: passEmail,
          leadType: "manual_purchase",
          notes: "USDT " + paymentNetwork + " Transaction Hash: " + txHash,
          metadata: { network: paymentNetwork, txHash, priceUsd: 10 }
        })
      });
      if (!response.ok) throw new Error("The transaction reference could not be recorded.");
      setOrderSubmitted(true);
    } catch {
      setOrderError("We could not record the transaction reference. Keep your transaction hash and try again, or contact support. This screen does not verify on-chain payment.");
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const copyWallet = () => {
    const addr = paymentNetwork === "TRC20" ? TRC20_WALLET : BEP20_WALLET;
    navigator.clipboard.writeText(addr);
    setCopiedWallet(true);
    setTimeout(() => setCopiedWallet(false), 2000);
  };

  return (
    <>
      <PageMeta
        title="Trading education and learning resources | IFXTrades"
        description="Explore IFXTrades education resources, published sessions and the Survival Manual offer. Review course scope, access duration and payment instructions before purchase."
        path="/academy"
        keywords={[
          "institutional forex academy",
          "forex macro webinar",
          "IFX Traders Manual",
          "order flow training",
          "central bank balance sheet trading",
          "MQL5 quantitative curriculum"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Header Hero */}
        <section className="relative pt-16 pb-16 border-b border-white/5 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.08),transparent_70%)] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-black uppercase tracking-[0.2em] mb-4">
              <GraduationCap className="w-4 h-4" /> Trading education and research
            </div>

            <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
              Trade with Institutional Rigor. <br />
              <span className="text-[#D4AF37]">Abandon Retail Illusions.</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto mt-4 leading-relaxed font-sans">
              Learn how bank market-makers engineer liquidity, how central bank interest rate differentials drive multi-month FX trends, and how to execute with MQL5 algorithmic discipline.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
              <a
                href="#webinar-section"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase tracking-wider hover:bg-white transition-all shadow-lg shadow-[#D4AF37]/20"
              >
                <Calendar className="w-4 h-4" /> Reserve Free Sunday Webinar Seat
              </a>
              <button
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0D121D] text-white border border-[#D4AF37]/40 font-bold text-xs uppercase tracking-wider hover:border-[#D4AF37] transition-all"
              >
                <BookOpen className="w-4 h-4 text-[#D4AF37]" /> Get $10 Survival Manual & App Pass
              </button>
            </div>
          </div>
        </section>

        {/* Section 1: Broker-Sponsored Webinars Hub */}
        <section id="webinar-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
          <WebinarHub />

          <div className="ifx-panel p-7 sm:p-9 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div>
              <p className="ifx-kicker mb-3">Published event schedule</p>
              <h2 className="text-xl font-semibold text-white mb-2">Join a scheduled session.</h2>
              <p className="text-sm leading-7 text-slate-400 max-w-2xl">Session dates, presenters, registration details and recordings are available only when an event is published in the webinar catalogue.</p>
            </div>
            <a href="/webinars" className="ifx-button-primary !w-auto shrink-0">Browse webinars <ArrowRight className="w-3.5 h-3.5" /></a>
          </div>
        </section>

        {/* Section 2: Structured Institutional Curriculum */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">Institutional Curriculum</span>
            <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight mt-2">
              4-Module Quantitative Framework
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-2">
              An introduction to market context, liquidity concepts, risk modelling and platform automation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                module: "Module 01",
                title: "Macro Regime Analysis",
                desc: "Understand central bank monetary policy cycles, sovereign bond yield spreads, and how interest rate differentials create directional multi-month trends.",
                hours: "12 Hours",
                topics: ["Federal Reserve Balance Sheet", "Yield Curve Inversion", "Real Yields vs. Gold"]
              },
              {
                module: "Module 02",
                title: "Liquidity Pools & Order Flow",
                desc: "Study liquidity concepts, market structure and the assumptions used when analysing price movements.",
                hours: "16 Hours",
                topics: ["Fair Value Gaps (FVG)", "Buy-Side / Sell-Side Liquidity", "Session Rollover Timing"]
              },
              {
                module: "Module 03",
                title: "Algorithmic Risk Architecture",
                desc: "Explore position sizing, volatility measures and risk modelling. No framework guarantees a prop-firm evaluation result.",
                hours: "14 Hours",
                topics: ["Kelly Criterion Sizing", "Drawdown measurement and testing assumptions", "Event-risk review and operational controls"]
              },
              {
                module: "Module 04",
                title: "MQL5 & Named-Pipe Execution",
                desc: "Review MetaTrader automation concepts, platform constraints and credential-handling practices. Compatibility must be confirmed for each environment.",
                hours: "18 Hours",
                topics: ["MQL5 Execution Functions", "White-Box Algo Deployment", "Zero-Password Architecture"]
              }
            ].map((m, idx) => (
              <div key={idx} className="bg-[#0D121D] border border-white/10 hover:border-[#D4AF37]/40 rounded-2xl p-6 transition-all">
                <span className="text-[10px] font-mono font-bold text-[#D4AF37] uppercase tracking-wider">{m.module}</span>
                <h3 className="text-base font-bold text-white mt-1">{m.title}</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">{m.desc}</p>

                <div className="mt-4 pt-4 border-t border-white/5 space-y-1.5">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Key Frameworks:</div>
                  {m.topics.map((t, i) => (
                    <div key={i} className="text-[11px] text-slate-300 flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-[#D4AF37]" />
                      <span>{t}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>Duration:</span>
                  <span className="text-white font-bold">{m.hours}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: $10 Survival Manual & App Pass Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-white/5">
          <div className="bg-[#0D121D] border border-[#D4AF37]/30 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-black uppercase tracking-wider mb-4">
                  <BookOpen className="w-3.5 h-3.5" /> High-Value Low-Barrier Entry Pass
                </div>

                <h2 className="text-2xl sm:text-4xl font-black uppercase text-white tracking-tight leading-snug">
                  The Global Trader's Survival Manual (Vol. 1) <br />
                  <span className="text-[#D4AF37]">+ 30-Day Private App Pass</span>
                </h2>

                <p className="text-sm text-slate-300 mt-4 leading-relaxed font-sans max-w-2xl">
                  For <strong>$10 one-time</strong>, the offer includes the Survival Manual and a 30-day IFX app pass as described in the order. Review the listed deliverables, access period and payment instructions before submitting a transaction.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
                  {[
                    "Survival Manual PDF (listed in the order deliverables)",
                    "30-day access pass, subject to the stated entitlement terms",
                    "MQL5 educational code examples",
                    "Community access, where available under the offer terms"
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 text-center lg:text-right">
                <div className="inline-block bg-[#06080D] border border-white/10 rounded-2xl p-6 text-center w-full max-w-xs">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">One-time listed price</div>
                  <div className="text-4xl font-mono font-black text-white mt-1">
                    $10 <span className="text-xs font-sans text-slate-400 font-normal">USDT</span>
                  </div>
                  <div className="text-[11px] text-emerald-400 font-semibold mt-1">Zero Recurring SaaS Lock-in</div>

                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all shadow-md shadow-[#D4AF37]/20"
                  >
                    Unlock Instant Access <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-slate-400">
                    <ShieldCheck className="w-3 h-3 text-[#D4AF37]" /> Instant Webhook & Download Delivery
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* $10 Checkout Drawer / Modal */}
        <AnimatePresence>
          {isModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            >
              <div className="bg-[#0D121D] border border-[#D4AF37]/40 rounded-3xl max-w-lg w-full p-6 sm:p-8 relative shadow-2xl">
                <button
                  onClick={() => { setIsModalOpen(false); setOrderSubmitted(false); }}
                  className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
                >
                  ✕
                </button>

                {orderSubmitted ? (
                  <div className="text-center py-6">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-3">
                      <Check className="w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-bold text-white">Payment Submission Recorded</h3>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                      Your transaction reference was submitted for review. Payment is not confirmed until the transaction is independently verified. Access instructions will be sent to <strong>{passEmail}</strong> after verification.
                    </p>
                    <button
                      onClick={() => setIsModalOpen(false)}
                      className="mt-6 px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-xs uppercase"
                    >
                      Close Window
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 text-xs font-black uppercase text-[#D4AF37] tracking-wider mb-2">
                      <CreditCard className="w-4 h-4" /> USDT payment submission
                    </div>
                    <h3 className="text-xl font-black uppercase text-white">
                      The $10 Survival Manual & App Pass
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Submit the $10 USDT payment using the selected network. Access is granted after the payment is received and verified.
                    </p>

                    {/* Network Selector */}
                    <div className="grid grid-cols-2 gap-3 mt-4">
                      <button
                        type="button"
                        onClick={() => setPaymentNetwork("TRC20")}
                        className={`py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                          paymentNetwork === "TRC20"
                            ? "bg-[#D4AF37] text-[#06080D]"
                            : "bg-[#06080D] text-slate-400 border border-white/10"
                        }`}
                      >
                        USDT (TRC20 - Tron)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentNetwork("BEP20")}
                        className={`py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                          paymentNetwork === "BEP20"
                            ? "bg-[#D4AF37] text-[#06080D]"
                            : "bg-[#06080D] text-slate-400 border border-white/10"
                        }`}
                      >
                        USDT (BEP20 - BSC)
                      </button>
                    </div>

                    {/* Wallet Address Box */}
                    <div className="bg-[#06080D] border border-white/10 rounded-xl p-3.5 mt-4">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>Send Exact Amount: <strong className="text-white">$10.00 USDT</strong></span>
                        <span className="text-[10px] text-[#D4AF37] font-mono">{paymentNetwork}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-xs font-mono text-emerald-300 break-all">
                          {paymentNetwork === "TRC20" ? TRC20_WALLET : BEP20_WALLET}
                        </span>
                        <button
                          type="button"
                          onClick={copyWallet}
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 shrink-0"
                          title="Copy address"
                        >
                          {copiedWallet ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Checkout Form */}
                    {orderError && <p role="alert" className="text-xs text-rose-300 mt-3">{orderError}</p>}
                    <form onSubmit={handleOrderSubmit} className="mt-4 space-y-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                          Delivery Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={passEmail}
                          onChange={(e) => setPassEmail(e.target.value)}
                          placeholder="trader@domain.com"
                          className="w-full bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                          Blockchain Transaction Hash (TxID)
                        </label>
                        <input
                          type="text"
                          required
                          value={txHash}
                          onChange={(e) => setTxHash(e.target.value)}
                          placeholder="e.g. 7f9a8b1c... or paste transaction hash"
                          className="w-full bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmittingOrder || !passEmail || !txHash}
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50"
                      >
                        {isSubmittingOrder ? "Verifying Transaction..." : "Submit Order & Unlock Access"}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};

export default Academy;
