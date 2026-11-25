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
import { supabase } from "../lib/supabase";
import { tracker } from "@/core/tracker";

const BENEFITS = [
  { icon: BarChart, title: "Macro Alignment", desc: "Review the market context and data sources relevant to your workflow." },
  { icon: Shield, title: "Risk Hardening", desc: "Discuss exposure, position sizing and operational risk requirements." },
  { icon: MessageSquare, title: "Direct Access", desc: "Describe your project and the type of support you are seeking." }
];

export const Consultation = () => {
  const [formState, setFormState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [submitError, setSubmitError] = useState('');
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
    setSubmitError('');
    setFormState('loading');

    try {
      const { error } = await supabase.from("consultations").insert([
        { 
          ...formData, 
          status: "pending",
          crm_metadata: { source: "consultation_page_v10" }
        }
      ]);

      if (error) throw error;

      tracker.track("consultation_requested", { strategy: formData.strategy });
      setFormState('success');
      
      // Auto-redirect or reset after success is handled in UI
    } catch (err) {
      console.error(err);
      setSubmitError('Your enquiry could not be saved. Please check your details and try again.');
      setFormState('idle');
    }
  };

  if (formState === 'success') {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-6">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 bg-emerald-500/20 rounded-full flex items-center justify-center mb-8 border border-emerald-500/30"
        >
          <CheckCircle2 className="w-12 h-12 text-emerald-500" />
        </motion.div>
        <h2 className="text-4xl font-black text-white uppercase italic tracking-tighter mb-4">
          Enquiry submitted
        </h2>
        <p className="text-gray-400 max-w-md mx-auto mb-12">
          Your consultation enquiry has been saved with a pending status. No appointment has been booked yet; the team will review the request and follow up using the contact details provided.
        </p>
        <EliteButton variant="secondary" onClick={() => globalThis.location.href = "/"}>
          Return home
        </EliteButton>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#080B10] py-10 sm:py-14">
      {/* Dynamic Ambient Background */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(ellipse_at_top,rgba(214,180,106,0.05)_0%,transparent_70%)]" />
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-[0.02]" />
      </div>

      <PageMeta 
        title="Institutional Consultation | Elite Boardroom"
        description="Send IFXTrades a consultation enquiry about market research, trading tools or financial technology requirements. Appointment details are confirmed separately."
        path="/consultation"
      />

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 relative z-10">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,.9fr)] lg:gap-14">
          
          {/* ── LEFT: REPUTATION & VALUE ── */}
          <div className="space-y-16">
            <motion.div 
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-10"
            >
              <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-emerald-500/[0.04] border border-emerald-500/[0.15] text-emerald-500 text-[10px] font-black uppercase tracking-[0.4em]">
                Project consultation
              </div>
              <h1 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
                Discuss your project with IFXTrades.
              </h1>
              <p className="text-lg md:text-xl text-gray-400 leading-relaxed max-w-xl font-light">
                Share your requirements, operating environment and intended outcomes. The team will review the details before agreeing the next step.
              </p>
            </motion.div>

            <div className="space-y-6">
              {BENEFITS.map((benefit, i) => (
                <motion.div 
                  key={benefit.title} 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex items-start gap-8 p-8 rounded-xl border border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.04] transition-all duration-500 group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/[0.05] border border-emerald-500/[0.1] flex items-center justify-center text-emerald-500 group-hover:bg-emerald-500 group-hover:text-black transition-all shrink-0">
                    <benefit.icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-[13px] font-black text-white uppercase tracking-[0.2em] mb-2">{benefit.title}</h3>
                    <p className="text-gray-500 text-sm leading-relaxed font-light">{benefit.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="flex items-center gap-4 text-emerald-500/60">
               <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
               <span className="text-[10px] font-black uppercase tracking-[0.4em]">Enquiries are reviewed by the IFXTrades team.</span>
            </div>
          </div>

          {/* ── RIGHT: THE FORM ── */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative"
          >
            <div className="absolute -inset-1 blur-3xl opacity-20 bg-emerald-500 -z-10" />
            <div className="rounded-xl border border-white/10 bg-[#10151D] p-5 sm:p-7">
              <form onSubmit={handleSubmit} className="space-y-10">
                <div className="space-y-8">
                  <div className="grid md:grid-cols-2 gap-8">
                    <div className="space-y-3">
                      <label htmlFor="full-name" className="text-[10px] font-black uppercase tracking-widest text-white/20 ml-2">Full Name</label>
                      <div className="relative">
                        <User className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                        <input 
                          id="full-name"
                          required
                          type="text" 
                          value={formData.name}
                          onChange={(e) => setFormData({...formData, name: e.target.value})}
                          className="w-full bg-black/40 border border-white/[0.08] px-14 py-5 rounded-2xl text-white outline-none focus:border-emerald-500/50 transition-all font-medium text-sm"
                          placeholder="Your name"
                        />
                      </div>
                    </div>
                    <div className="space-y-3">
                      <label htmlFor="institutional-email" className="text-[10px] font-black uppercase tracking-widest text-white/20 ml-2">Work email</label>
                      <div className="relative">
                        <Mail className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                        <input 
                          id="institutional-email"
                          required
                          type="email" 
                          value={formData.email}
                          onChange={(e) => setFormData({...formData, email: e.target.value})}
                          className="w-full bg-black/40 border border-white/[0.08] px-14 py-5 rounded-2xl text-white outline-none focus:border-emerald-500/50 transition-all font-medium text-sm"
                          placeholder="name@example.com"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-8">
                    <div className="space-y-3">
                      <label htmlFor="mobile-telegram" className="text-[10px] font-black uppercase tracking-widest text-white/20 ml-2">Mobile / Telegram</label>
                      <div className="relative">
                        <Phone className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                        <input 
                          id="mobile-telegram"
                          required
                          type="tel" 
                          value={formData.phone}
                          onChange={(e) => setFormData({...formData, phone: e.target.value})}
                          className="w-full bg-black/40 border border-white/[0.08] px-14 py-5 rounded-2xl text-white outline-none focus:border-emerald-500/50 transition-all font-medium text-sm"
                          placeholder="+1 (555) 000-0000"
                        />
                      </div>
                    </div>
                    <div className="space-y-3">
                      <label htmlFor="strategy-focus" className="text-[10px] font-black uppercase tracking-widest text-white/20 ml-2">Enquiry type</label>
                      <div className="relative">
                        <select 
                          id="strategy-focus"
                          value={formData.strategy}
                          onChange={(e) => setFormData({...formData, strategy: e.target.value})}
                          className="w-full bg-black/40 border border-white/[0.08] px-6 py-5 rounded-2xl text-white outline-none focus:border-emerald-500/50 transition-all font-black uppercase tracking-[0.2em] text-[10px] appearance-none"
                        >
                          <option value="Algo Trading">Algorithmic trading technology</option>
                          <option value="Macro Research">Market research</option>
                          <option value="Hybrid">Other / hybrid</option>
                        </select>
                        <ArrowRight className="absolute right-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 rotate-90" />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label htmlFor="additional-intel" className="text-[10px] font-black uppercase tracking-widest text-white/20 ml-2">Project details</label>
                    <textarea 
                      id="additional-intel"
                      rows={4}
                      value={formData.notes}
                      onChange={(e) => setFormData({...formData, notes: e.target.value})}
                      placeholder="Tell us about your project, requirements and any relevant constraints..."
                      className="w-full bg-black/40 border border-white/[0.08] px-6 py-5 rounded-2xl text-white outline-none focus:border-emerald-500/50 transition-all font-medium text-sm resize-none"
                    />
                  </div>
                </div>

                {submitError && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/[0.05] px-4 py-3 text-xs text-rose-200">{submitError}</p>}
                <button 
                  disabled={formState === 'loading'}
                  type="submit"
                  className="w-full group relative px-12 py-6 bg-white text-black font-black text-[11px] uppercase tracking-[0.3em] rounded-2xl overflow-hidden transition-all duration-500 hover:scale-[1.02] hover:shadow-[0_20px_40px_rgba(255,255,255,0.1)] active:scale-95 flex items-center justify-center gap-4"
                >
                  {formState === 'loading' ? (
                    <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Submit enquiry
                      <ArrowRight className="w-5 h-5 group-hover:translate-x-2 transition-transform" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
