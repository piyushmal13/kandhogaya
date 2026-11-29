import React, { useState } from "react";
import { motion } from "motion/react";
import { 
  Shield, 
  MessageSquare, 
  BarChart, 
  CheckCircle2, 
  ArrowRight,
  User,
  Mail,
  Phone,
} from "lucide-react";
import { EliteButton } from "../components/ui/Button";
import { PageMeta } from "../components/site/PageMeta";
import {
  IfxFieldLabel,
  IfxFormCard,
  IfxFormStatus,
  IfxInput,
  IfxSelect,
  IfxSubmitButton,
  IfxTextarea,
} from "../components/ui/FormPrimitives";
import { withAttribution } from "../lib/attribution";
import { supabase } from "../lib/supabase";
import { tracker } from "@/core/tracker";

const BENEFITS = [
  { icon: BarChart, title: "Macro Alignment", desc: "Sync your portfolio with global liquidity shifts." },
  { icon: Shield, title: "Risk Hardening", desc: "Enterprise-grade hedging and exposure limits." },
  { icon: MessageSquare, title: "Direct Access", desc: "1-on-1 session with our quantitative desk lead." }
];

export const Consultation = () => {
  const [formState, setFormState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    strategy: "Algo Trading",
    notes: ""
  });

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormState('loading');
    setErrorMessage("");

    try {
      const { error } = await supabase.from("consultations").insert([
        { 
          ...formData, 
          status: "pending",
          crm_metadata: withAttribution({ source: "consultation_page_v10" })
        }
      ]);

      if (error) throw error;

      tracker.track("consultation_requested", { strategy: formData.strategy });
      setFormState('success');
    } catch (err) {
      console.error(err);
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : "Unable to log consultation request right now. Please try again shortly."
      );
      setFormState('error');
    }
  };

  if (formState === 'success') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center bg-[#06080D] text-center px-6 py-12">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-20 h-20 bg-[#10B981]/15 rounded-full flex items-center justify-center mb-6 border border-[#10B981]/30"
        >
          <CheckCircle2 className="w-10 h-10 text-[#10B981]" />
        </motion.div>
        <h2 className="text-3xl font-black text-[#F8FAFC] uppercase tracking-tight mb-3">
          Request Authorized
        </h2>
        <p className="text-[#CBD5E1] max-w-md mx-auto mb-8 text-sm leading-relaxed">
          Your institutional consultation request has been logged. A senior desk analyst will reach out to verify your credentials within 24 business hours.
        </p>
        <EliteButton variant="secondary" onClick={() => globalThis.location.href = "/"}>
          Return to Terminal
        </EliteButton>
      </div>
    );
  }

  return (
    <div className="bg-[#06080D] pt-8 pb-16 sm:pt-10 sm:pb-20 relative overflow-hidden">
      {/* Subtle Ambient Background */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.06)_0%,transparent_70%)]" />
      </div>

      <PageMeta 
        title="Institutional Consultation | Desk Advisory"
        description="Book a strategic session with the IFXTrades quantitative desk. Execution architecture and risk governance."
        path="/consultation"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 relative z-10">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 items-start">
          
          {/* ── LEFT: REPUTATION & VALUE ── */}
          <div className="space-y-8">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-5"
            >
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-[11px] font-bold uppercase tracking-[0.2em]">
                Executive Access Tier
              </div>
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#F8FAFC] leading-[1.08]">
                Strategic <span className="italic font-serif text-[#D4AF37]">Boardroom.</span>
              </h1>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-xl">
                Engage in a structured technical review of your execution architecture, drawdown controls, and quantitative systems with IFXTrades architects.
              </p>
            </motion.div>

            <div className="space-y-4">
              {BENEFITS.map((benefit, i) => (
                <motion.div 
                  key={benefit.title} 
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="flex items-start gap-4 p-5 rounded-2xl border border-white/10 bg-[#0D121D] hover:border-[#D4AF37]/35 transition-colors group"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/25 flex items-center justify-center text-[#D4AF37] group-hover:bg-[#D4AF37] group-hover:text-[#06080D] transition-all shrink-0">
                    <benefit.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#F8FAFC] uppercase tracking-wider mb-1">{benefit.title}</h3>
                    <p className="text-[#CBD5E1] text-xs sm:text-sm leading-relaxed">{benefit.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="flex items-center gap-3 text-[#D4AF37]">
              <div className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em]">Desk Intake Active • Weekly Review Slots</span>
            </div>
          </div>

          {/* ── RIGHT: COMPACT INTAKE FORM ── */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative"
          >
            <IfxFormCard>
              <div className="mb-5 border-b border-white/10 pb-4">
                <h2 className="text-xl font-semibold text-[#F8FAFC]">Request Strategic Review</h2>
                <p className="mt-1 text-xs text-[#CBD5E1]">Compact intake for execution architecture and desk advisory.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <IfxFieldLabel htmlFor="full-name" requiredMark>Full Name</IfxFieldLabel>
                    <IfxInput
                      id="full-name"
                      required
                      type="text"
                      leftIcon={<User className="h-4 w-4" />}
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Full name"
                    />
                  </div>
                  <div>
                    <IfxFieldLabel htmlFor="institutional-email" requiredMark>Institutional Email</IfxFieldLabel>
                    <IfxInput
                      id="institutional-email"
                      required
                      type="email"
                      leftIcon={<Mail className="h-4 w-4" />}
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="name@institution.com"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <IfxFieldLabel htmlFor="mobile-telegram" requiredMark>Mobile / Telegram</IfxFieldLabel>
                    <IfxInput
                      id="mobile-telegram"
                      required
                      type="tel"
                      leftIcon={<Phone className="h-4 w-4" />}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000 or @handle"
                    />
                  </div>
                  <div>
                    <IfxFieldLabel htmlFor="strategy-focus">Strategy Focus</IfxFieldLabel>
                    <IfxSelect
                      id="strategy-focus"
                      value={formData.strategy}
                      onChange={(e) => setFormData({ ...formData, strategy: e.target.value })}
                    >
                      <option value="Algo Trading">Algo Trading Architecture</option>
                      <option value="Macro Research">Macro Intelligence Hub</option>
                      <option value="Hybrid">Hybrid (Retail to Institutional)</option>
                    </IfxSelect>
                  </div>
                </div>

                <div>
                  <IfxFieldLabel htmlFor="additional-intel">Additional Context</IfxFieldLabel>
                  <IfxTextarea
                    id="additional-intel"
                    rows={3}
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Tell us about your current desk setup, platform, or risk rules..."
                  />
                </div>

                {formState === 'error' && errorMessage ? (
                  <IfxFormStatus variant="error" title="Submission Interrupted" message={errorMessage} />
                ) : null}

                <IfxSubmitButton loading={formState === 'loading'} loadingLabel="Submitting Request...">
                  <span>Confirm Strategic Request</span>
                  <ArrowRight className="w-4 h-4" />
                </IfxSubmitButton>
              </form>
            </IfxFormCard>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
