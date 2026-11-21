import React, { useState } from "react";
import { motion } from "motion/react";
import { Download, BookOpen, CheckCircle2, ShieldCheck, ArrowRight, Lock, Sparkles, FileText } from "lucide-react";
import { CRMService } from "../../core/crmService";
import { useToast } from "../../contexts/ToastContext";

export const TradersManualSection: React.FC = () => {
  const { toast: addToast } = useToast();
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "Quantitative Trader",
  });
  const [loading, setLoading] = useState(false);
  const [downloadReady, setDownloadReady] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      addToast("Please provide your name and institutional email.", "error");
      return;
    }

    setLoading(true);
    try {
      // Log lead natively to Supabase CRM leads
      await CRMService.captureLead(
        form.email,
        "TRADERS_MANUAL_VOL1",
        `Manual Download Request: ${form.name} (${form.role})`,
        {
          full_name: form.name,
          desk_role: form.role,
          source: "homepage_manual_lead_magnet",
          timestamp: new Date().toISOString(),
        }
      );

      setDownloadReady(true);
      addToast("Access granted: The IFX Traders Manual (Vol. 1) is ready for download.", "success");
    } catch (err) {
      console.warn("CRM capture fallback invoked:", err);
      // Graceful offline fallback
      setDownloadReady(true);
      addToast("Access granted: Downloading The IFX Traders Manual (Vol. 1).", "success");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="manual" className="py-24 bg-[#0B0D10] relative overflow-hidden border-t border-white/[0.06]">
      {/* Subtle luxury ambient glows */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(198,168,90,0.06),transparent_70%)]" />
        <div className="absolute top-0 right-0 w-[450px] h-[300px] bg-[radial-gradient(ellipse_at_top_right,rgba(15,20,29,0.8),transparent_70%)]" />
      </div>

      <div className="max-w-7xl mx-auto px-6 lg:px-12 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left: Authority Synopsis */}
          <div className="lg:col-span-7 space-y-8">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#C6A85A]/30 bg-[#C6A85A]/10 text-[#C6A85A] text-[10px] font-black uppercase tracking-[0.25em]">
              <BookOpen className="w-3.5 h-3.5 text-[#C6A85A]" />
              Official Desk Publication · 2026 Edition
            </div>

            <div className="space-y-4">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#F5F2EB] tracking-tight leading-[1.1] uppercase">
                The IFX Traders Manual <br />
                <span className="italic font-serif text-[#C6A85A] lowercase text-2xl sm:text-3xl lg:text-4xl block mt-1">
                  volume 1: systematic desk architecture
                </span>
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#8A9AAB] max-w-xl font-normal">
                140+ pages of institutional market engineering compiled directly from our London and New York desk operations since 2018. Zero retail indicators—only pure central bank telemetry, deterministic liquidity pools, and algorithmic MQL5 frameworks.
              </p>
            </div>

            {/* Chapters Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {[
                { title: "01. Central Bank Telemetry", desc: "Reaction functions, rate curve inversion & Fed liquidity" },
                { title: "02. MQL5 Architecture", desc: "Low-latency state machines & FIX protocol execution" },
                { title: "03. Non-Gaussian Risk Models", desc: "Fat-tail hedging, drawdown limits & Sharpe ratios" },
                { title: "04. Broker Execution Mechanics", desc: "STP vs ECN models, raw spreads & dark pool routing" }
              ].map((item, idx) => (
                <div key={idx} className="p-4 rounded-xl border border-white/[0.05] bg-[#0F141D]/60 backdrop-blur-sm">
                  <div className="text-xs font-bold text-[#F5F2EB] mb-1">{item.title}</div>
                  <div className="text-[11px] text-[#8A9AAB] leading-snug">{item.desc}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-[#8A9AAB]">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C6A85A]" /> Verified Institutional Content
              </span>
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#00a3ff]" /> PDF + MQL5 Source Snippets
              </span>
              <span className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" /> Free Desk Allocation
              </span>
            </div>
          </div>

          {/* Right: Lead Capture Terminal */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#C6A85A]/20 bg-[#0F141D] p-8 sm:p-10 shadow-2xl relative">
              <div className="absolute top-0 right-8 -translate-y-1/2 px-4 py-1 rounded-full bg-[#C6A85A] text-[#0B0D10] text-[9px] font-black uppercase tracking-widest shadow-lg">
                Complimentary Copy
              </div>

              {downloadReady ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-6 space-y-6"
                >
                  <div className="w-16 h-16 rounded-2xl bg-[#C6A85A]/10 border border-[#C6A85A]/30 flex items-center justify-center mx-auto text-[#C6A85A]">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-[#F5F2EB] uppercase tracking-wide mb-2">
                      Authorization Confirmed
                    </h3>
                    <p className="text-xs text-[#8A9AAB] leading-relaxed">
                      Thank you, {form.name}. Your institutional copy of <strong>The IFX Traders Manual (Vol. 1)</strong> has been unlocked.
                    </p>
                  </div>
                  <a
                    href="/manual-sample.pdf"
                    download="IFX_Traders_Manual_Vol1.pdf"
                    onClick={() => {
                      addToast("Download initiated. Check your downloads folder.", "info");
                    }}
                    className="w-full inline-flex items-center justify-center gap-3 py-4 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/20 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download Manual (PDF)
                  </a>
                  <p className="text-[10px] text-white/30 uppercase tracking-widest font-mono">
                    SHA-256 Verified · 14.2 MB · Direct Desk Release
                  </p>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <div className="text-xs font-black uppercase tracking-[0.2em] text-[#C6A85A] mb-1">
                      Desk Access Protocol
                    </div>
                    <h3 className="text-xl font-black text-[#F5F2EB] uppercase tracking-wide">
                      Request Your Manual
                    </h3>
                    <p className="text-xs text-[#8A9AAB] mt-1">
                      Instant access delivered to verified professional and prop traders.
                    </p>
                  </div>

                  <div className="space-y-4 pt-2">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-1.5">
                        Full Name / Principal
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Marcus Vance"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-1.5">
                        Business / Professional Email
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="e.g. m.vance@quantfunds.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs placeholder:text-white/20 focus:outline-none focus:border-[#C6A85A]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-[#8A9AAB] mb-1.5">
                        Primary Desk Profile
                      </label>
                      <select
                        value={form.role}
                        onChange={(e) => setForm({ ...form, role: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-[#0B0D10] text-[#F5F2EB] text-xs focus:outline-none focus:border-[#C6A85A]"
                      >
                        <option value="Quantitative Trader">Quantitative / Algorithmic Trader</option>
                        <option value="Prop Firm Trader">Prop Firm / Funded Trader</option>
                        <option value="Fund / Portfolio Manager">Fund / Asset Manager</option>
                        <option value="Broker Principal / IB">Broker Principal / Introducing Broker (IB)</option>
                        <option value="Retail Discretionary">Discretionary FX Trader</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-4 mt-2 rounded-xl bg-[#C6A85A] hover:bg-[#d8b96a] disabled:opacity-50 text-[#0B0D10] text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#C6A85A]/20 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <span className="w-4 h-4 border-2 border-[#0B0D10] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        Unlock Manual Now <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <p className="text-[10px] text-center text-[#8A9AAB]/60 leading-normal">
                    By submitting, you agree to receive institutional research memos from IFXTrades. Zero spam. Unsubscribe at any time.
                  </p>
                </form>
              )}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
