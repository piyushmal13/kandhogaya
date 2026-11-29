import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { X, Send, CheckCircle2, User, Mail, Briefcase } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getAttribution } from "@/lib/attribution";

interface SessionBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultObjective?: string;
}

export const SessionBookingModal: React.FC<SessionBookingModalProps> = ({
  isOpen,
  onClose,
  defaultObjective = "",
}) => {
  const { user, userProfile } = useAuth();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    contactHandle: "",
    scope: "",
  });

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      scope: defaultObjective || prev.scope || "Institutional Desk Discovery",
      name: prev.name || userProfile?.full_name || "",
      email: prev.email || user?.email || "",
    }));
  }, [defaultObjective, isOpen, user, userProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.scope || status !== "idle") return;

    setStatus("loading");
    try {
      const attribution = getAttribution();
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          telegram_or_phone: formData.contactHandle.trim() || undefined,
          lead_type: "consultation",
          source_channel: attribution.channel || "session_booking_modal",
          campaign_slug: attribution.campaign || undefined,
          sponsor_id: attribution.sponsor || undefined,
          notes: `Requested Scope: ${formData.scope}`,
          metadata: {
            submission_page: typeof window !== "undefined" ? window.location.pathname : "/",
            attribution,
          },
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      setStatus("success");
      setTimeout(() => {
        setStatus("idle");
        onClose();
      }, 1800);
    } catch {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 2500);
    }
  };

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/85 backdrop-blur-md"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-booking-title"
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  IFXTrades Institutional Desk
                </div>
                <h2 id="session-booking-title" className="mt-1 text-lg font-semibold text-white">
                  Request Project or Broker Review
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {status === "success" ? (
              <div className="py-10 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <p className="text-sm font-semibold text-white">Request logged in Desk CRM.</p>
                <p className="text-xs text-slate-400">An engineering or institutional partner lead will respond via email.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <label className="block text-xs text-slate-300">
                  Name / Organization
                  <div className="mt-1.5 flex items-center rounded-xl border border-white/10 bg-[#06080D] px-3">
                    <User className="h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Full Name or Firm"
                      className="w-full bg-transparent px-3 py-2.5 text-sm text-white outline-none"
                    />
                  </div>
                </label>

                <label className="block text-xs text-slate-300">
                  Work or Personal Email
                  <div className="mt-1.5 flex items-center rounded-xl border border-white/10 bg-[#06080D] px-3">
                    <Mail className="h-4 w-4 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="desk@company.com"
                      className="w-full bg-transparent px-3 py-2.5 text-sm text-white outline-none"
                    />
                  </div>
                </label>

                <label className="block text-xs text-slate-300">
                  Telegram or Direct Handle (Optional)
                  <input
                    type="text"
                    value={formData.contactHandle}
                    onChange={(e) => setFormData({ ...formData, contactHandle: e.target.value })}
                    placeholder="@handle or phone with country code"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                  />
                </label>

                <label className="block text-xs text-slate-300">
                  Inquiry Focus
                  <div className="mt-1.5 flex items-center rounded-xl border border-white/10 bg-[#06080D] px-3">
                    <Briefcase className="h-4 w-4 text-slate-500" />
                    <select
                      value={formData.scope}
                      onChange={(e) => setFormData({ ...formData, scope: e.target.value })}
                      className="w-full bg-transparent px-3 py-2.5 text-sm text-white outline-none"
                    >
                      <option value="Custom Trading Algorithm Engineering" className="bg-[#0D121D]">
                        Custom Trading Algorithm Engineering
                      </option>
                      <option value="Broker / Prop Firm Ad Sponsorship" className="bg-[#0D121D]">
                        Broker / Prop Firm Ad Sponsorship
                      </option>
                      <option value="Institutional Desk Discovery" className="bg-[#0D121D]">
                        Institutional Desk Discovery
                      </option>
                    </select>
                  </div>
                </label>

                {status === "error" && (
                  <p className="text-xs text-rose-400">Could not submit right now. Please retry.</p>
                )}

                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#06080D] hover:bg-[#E8CC91] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {status === "loading" ? "Dispatching..." : "Submit Inquiry"}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
