import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { HelpCircle, X, Send, ShieldCheck, Mail, UserCheck } from "lucide-react";
import { leadService } from "../../services/crm/leadService";
import { withAttribution } from "../../lib/attribution";
import {
  IfxFieldLabel,
  IfxFormStatus,
  IfxInput,
  IfxSubmitButton,
  IfxTextarea,
} from "./FormPrimitives";

export const CorporateIntakeWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [clientId, setClientId] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !message) return;

    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const result = await leadService.createLead({
        email: email.trim(),
        source: "desk_intake",
        stage: "HIGH_INTENT",
        referred_by_code: clientId.trim() || undefined,
        crm_metadata: withAttribution({
          chat_inquiry: message.trim(),
          client_id: clientId.trim(),
          recipient_routing: "support@ifxtrades.com",
          system_telemetry: {
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
            language: navigator.language,
          },
        }),
      });

      if (result.success) {
        setIsSuccess(true);
        setEmail("");
        setClientId("");
        setMessage("");
      } else {
        setErrorMsg("Unable to transmit inquiry right now. Please try again in a moment.");
      }
    } catch (err) {
      console.error("Operational Ingestion Error:", err);
      setErrorMsg("Unable to transmit inquiry right now. Please try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* Floating Intake Trigger Icon — Positioned safely above mobile bottom dock & hero CTA edges */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="fi-concierge-pill fixed bottom-[68px] right-3 md:bottom-5 md:right-5 z-30 h-10 w-10 md:h-10 md:w-auto md:px-3.5 bg-[#0E1628]/95 text-[#D4AF37] border border-[#D4AF37]/45 rounded-full shadow-[0_12px_32px_rgba(0,0,0,0.75)] backdrop-blur-md hover:scale-105 active:scale-95 hover:border-[#D4AF37] transition-all flex items-center justify-center gap-2 group cursor-pointer"
        aria-label="Toggle Desk Concierge Intake"
      >
        <HelpCircle className="w-4 h-4 shrink-0" />
        <span className="fi-concierge-pill-label hidden md:inline font-mono text-[10px] font-bold uppercase tracking-wider text-[#F8FAFC]">
          Desk Concierge
        </span>
      </button>

      {/* Intake Window Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            className="fi-concierge-panel fixed inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-24 sm:right-6 z-50 w-auto sm:w-[380px] max-h-[calc(100dvh-7.5rem)] overflow-y-auto rounded-2xl bg-[#0D121D] border border-[#D4AF37]/30 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
          >
            {/* Header */}
            <div className="fi-concierge-band px-5 py-4 bg-[#06080D] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div>
                  <h4 className="fi-concierge-heading text-[#F8FAFC] font-bold text-xs uppercase tracking-wider leading-none">
                    IFX Desk Intake
                  </h4>
                  <p className="fi-concierge-copy text-[11px] text-[#CBD5E1] mt-1">
                    Direct quantitative &amp; licensing desk
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close desk intake"
                onClick={() => {
                  setIsOpen(false);
                  setIsSuccess(false);
                  setErrorMsg("");
                }}
                className="fi-concierge-close min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-5">
              {!isSuccess ? (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <p className="fi-concierge-copy text-xs leading-relaxed text-[#CBD5E1]">
                    Submit your custom algorithm inquiry, broker integration request, or support question.
                  </p>

                  <div>
                    <IfxFieldLabel htmlFor="desk-intake-email" requiredMark>
                      Email Address
                    </IfxFieldLabel>
                    <IfxInput
                      id="desk-intake-email"
                      type="email"
                      required
                      leftIcon={<Mail className="w-4 h-4" />}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                    />
                  </div>

                  <div>
                    <IfxFieldLabel htmlFor="desk-intake-ref">
                      Reference Code (Optional)
                    </IfxFieldLabel>
                    <IfxInput
                      id="desk-intake-ref"
                      type="text"
                      leftIcon={<UserCheck className="w-4 h-4" />}
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      placeholder="IFX-XXXX-XXXX"
                    />
                  </div>

                  <div>
                    <IfxFieldLabel htmlFor="desk-intake-msg" requiredMark>
                      Inquiry Details
                    </IfxFieldLabel>
                    <IfxTextarea
                      id="desk-intake-msg"
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Describe your request or technical requirements..."
                      rows={3}
                    />
                  </div>

                  {errorMsg ? (
                    <IfxFormStatus variant="error" message={errorMsg} />
                  ) : null}

                  <IfxSubmitButton loading={isSubmitting} loadingLabel="Transmitting...">
                    <span>Transmit Inquiry</span>
                    <Send className="w-4 h-4" />
                  </IfxSubmitButton>
                </form>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-5 text-center space-y-4"
                >
                  <div className="w-11 h-11 rounded-full bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h5 className="fi-concierge-heading text-[#F8FAFC] font-bold text-sm uppercase tracking-wide">
                    Transmission Logged
                  </h5>
                  <p className="fi-concierge-copy text-[#CBD5E1] text-xs leading-relaxed">
                    Your inquiry has been logged and routed to our quantitative operations desk.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsSuccess(false)}
                    className="min-h-[44px] px-5 py-2 border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37] hover:text-[#06080D] rounded-xl text-xs font-bold uppercase tracking-wider text-[#D4AF37] transition-all cursor-pointer"
                  >
                    Submit Another Inquiry
                  </button>
                </motion.div>
              )}
            </div>

            {/* Footer */}
            <div className="fi-concierge-band fi-concierge-copy px-5 py-3 bg-[#06080D] border-t border-white/10 text-center flex items-center justify-center gap-2 text-[11px] font-medium text-[#CBD5E1]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              Client-Side Desk Routing
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
