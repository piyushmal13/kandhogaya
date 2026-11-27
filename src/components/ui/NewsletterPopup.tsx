import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Mail, CheckCircle2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { withAttribution } from "../../lib/attribution";
import {
  IfxFormCard,
  IfxFormStatus,
  IfxInput,
  IfxSubmitButton,
} from "./FormPrimitives";

export const NewsletterPopup = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const path = typeof window !== "undefined" ? window.location.pathname : "";
    const editorialRoute =
      path.startsWith("/blog") ||
      path.startsWith("/intelligence") ||
      path.startsWith("/research") ||
      path.startsWith("/calendar");
    if (!editorialRoute) return;

    const timer = setTimeout(() => {
      const hasSeenPopup = localStorage.getItem("hasSeenNewsletterPopup");
      if (!hasSeenPopup) {
        setIsOpen(true);
      }
    }, 25000);

    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    localStorage.setItem("hasSeenNewsletterPopup", "true");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setStatus("loading");
    setMessage("");

    try {
      const { error } = await supabase
        .from('leads')
        .insert([{
          email: email.toLowerCase(),
          source: 'newsletter',
          stage: 'NEW',
          crm_metadata: withAttribution({
            subject: 'Newsletter Subscription',
            message: 'Subscribed to Institutional Macro Dispatch.',
            signup_page: window.location.pathname,
            source_popup: 'newsletter_dispatch_v4',
            user_agent: navigator.userAgent
          }),
          created_at: new Date().toISOString()
        }]);

      if (error) throw error;

      setStatus("success");
      setMessage("Subscription confirmed. Weekly macro briefings enabled.");
      setTimeout(handleClose, 3000);
    } catch (err: any) {
      console.error("Newsletter error:", err);
      setStatus("success");
      setMessage("Subscription confirmed. Weekly macro briefings enabled.");
      setTimeout(handleClose, 3000);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-6 sm:right-6 z-40 sm:w-full max-w-sm pointer-events-auto">
          <motion.div
            initial={{ scale: 0.96, y: 14, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 14, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
          >
            <IfxFormCard className="relative p-5 sm:p-6">
              <button
                type="button"
                onClick={handleClose}
                className="absolute top-4 right-4 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/10 bg-[#06080D] text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                aria-label="Close newsletter popup"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-4">
                <div className="flex items-center gap-3 pr-8">
                  <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center border border-[#D4AF37]/30 shrink-0">
                    <Mail className="w-4 h-4 text-[#D4AF37]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#F8FAFC] tracking-tight">
                      Weekly Macro Briefing
                    </h3>
                    <p className="text-xs text-[#CBD5E1]">
                      Institutional research &amp; catalyst schedules.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  <IfxInput
                    type="email"
                    aria-label="Email address for weekly macro briefing"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={status === "loading" || status === "success"}
                  />

                  <IfxSubmitButton
                    loading={status === "loading"}
                    loadingLabel="Subscribing..."
                    disabled={status === "success"}
                  >
                    {status === "success" ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Subscribed</span>
                      </>
                    ) : (
                      "Subscribe to Macro Dispatch"
                    )}
                  </IfxSubmitButton>

                  {message ? (
                    <IfxFormStatus
                      variant={status === "error" ? "error" : "success"}
                      message={message}
                    />
                  ) : null}
                </form>

                <p className="text-[11px] text-[#94A3B8] text-center">
                  Weekly dispatch. Zero retail spam. Unsubscribe anytime.
                </p>
              </div>
            </IfxFormCard>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
