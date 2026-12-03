import React, { useState } from "react";
import { Code2, ShieldCheck, CheckCircle2, ArrowRight, X, Layers } from "lucide-react";
import { getAttribution } from "../../lib/attribution";

interface AlgoStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AlgoStudioModal: React.FC<AlgoStudioModalProps> = ({ isOpen, onClose }) => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [telegramHandle, setTelegramHandle] = useState("");
  const [platform, setPlatform] = useState<"MT5_MQL5" | "MT4_MQL4" | "Python_Fix" | "cTrader">("MT5_MQL5");
  const [targetType, setTargetType] = useState<"prop_firm" | "personal_ecn" | "fund_desk">("prop_firm");
  const [strategyBrief, setStrategyBrief] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !strategyBrief.trim()) return;

    setIsSubmitting(true);
    setErrorNotice(null);

    const attribution = getAttribution();

    try {
      // Public capture goes to the unverified intake queue, never straight into
      // a CRM pipeline owned by an admin.
      const res = await fetch("/api/v2/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fullName.trim() || undefined,
          email: email.trim().toLowerCase(),
          phone_or_telegram: telegramHandle.trim() || undefined,
          segment: targetType === "fund_desk" ? "b2b_client" : "trader",
          lead_type: "custom_algo",
          source_channel: "algo_studio_brief",
          notes: `Bespoke Algo Brief [${platform} / ${targetType}]: ${strategyBrief.trim()}`,
          utm_source: attribution.ref,
          utm_campaign: attribution.campaign,
          utm_medium: attribution.channel,
          ref: attribution.ref
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to submit algorithmic build brief");
      }

      setIsSubmitted(true);
    } catch (err: any) {
      setErrorNotice(err.message || "Failed to transmit specification");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="algo-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#D4AF37]/40 bg-[#0D121D] p-6 sm:p-8 shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {isSubmitted ? (
          <div className="text-center py-8 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37]">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-white uppercase tracking-tight">
              Bespoke Specification Received
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto font-sans">
              Our Quantitative Systems Lead will review your <strong className="text-white font-semibold">{platform}</strong> brief and drawdown constraints. A preliminary architectural breakdown and NDA will be delivered to <strong className="text-[#D4AF37]">{email}</strong> within 1 business day.
            </p>
            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-[11px] font-mono text-slate-400">
              Zero Off-The-Shelf Bots | 100% Transparent White-Box Client Architecture
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-widest hover:bg-[#e6c86e] transition-colors cursor-pointer"
            >
              Close Window
            </button>
          </div>
        ) : (
          <>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-[10px] font-bold uppercase tracking-widest mb-1.5">
                <Code2 className="w-3 h-3 text-[#D4AF37]" />
                Bespoke Engineering Studio
              </div>
              <h3 id="algo-modal-title" className="text-lg sm:text-2xl font-bold text-white leading-snug">
                Commission Custom <span className="text-[#D4AF37] font-serif italic">MQL5 / Python</span> Architecture
              </h3>
              <p className="text-xs text-slate-400 mt-1 font-sans">
                We design client-specified execution algorithms with hard drawdown ceilings (&lt;4.5%), tick slippage filters, and news kill-switches. Zero retail black-box bots sold.
              </p>
            </div>

            {errorNotice && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-mono">
                {errorNotice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Full Name / Desk Title
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="e.g. Marcus Reid"
                    className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Direct Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="trader@propdesk.com"
                    className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Target Execution Platform
                  </label>
                  <select
                    value={platform}
                    onChange={e => setPlatform(e.target.value as any)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="MT5_MQL5">MetaTrader 5 (MQL5)</option>
                    <option value="MT4_MQL4">MetaTrader 4 (MQL4)</option>
                    <option value="Python_Fix">Python / FIX Protocol</option>
                    <option value="cTrader">cTrader (C# .NET)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Risk / Deployment Target
                  </label>
                  <select
                    value={targetType}
                    onChange={e => setTargetType(e.target.value as any)}
                    className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="prop_firm">Prop Firm Challenge (&lt;4.5% Drawdown)</option>
                    <option value="personal_ecn">High-Volume Personal ECN Account</option>
                    <option value="fund_desk">Institutional Fund / B2B Prop Desk</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Telegram or Signal Handle (optional)
                </label>
                <input
                  type="text"
                  value={telegramHandle}
                  onChange={e => setTelegramHandle(e.target.value)}
                  placeholder="@username or +1..."
                  className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Core Strategy Brief &amp; Rules
                </label>
                <textarea
                  required
                  rows={3}
                  value={strategyBrief}
                  onChange={e => setStrategyBrief(e.target.value)}
                  placeholder="Outline entry logic, required indicators/price action patterns, stop-loss requirements, session filters, and desired risk limits..."
                  className="w-full rounded-xl border border-white/[0.12] bg-[#06080D] px-3.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim() || !strategyBrief.trim()}
                  className="w-full py-3 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-widest hover:bg-[#e6c86e] disabled:opacity-50 transition-all shadow-lg shadow-[#D4AF37]/20 cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? "Encrypting & Transmitting Brief..." : "Submit Algorithmic Build Brief"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 text-[10px] text-slate-500 font-mono text-center">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Strict IP Isolation | NDA upon request | Zero code custody or sharing</span>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
