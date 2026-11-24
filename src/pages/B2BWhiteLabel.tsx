import React, { useState } from "react";
import { motion } from "motion/react";
import { 
  Building, 
  ShieldCheck, 
  Send, 
  Cpu, 
  Zap, 
  Globe, 
  Server, 
  Layout, 
  Smartphone,
  CreditCard,
  Network
} from "lucide-react";
import { leadService } from "../services/crm/leadService";
import { useToast } from "../contexts/ToastContext";
import { PageMeta } from "../components/site/PageMeta";

export const B2BWhiteLabel = () => {
  const { success, error: toastError } = useToast();
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [audienceSize, setAudienceSize] = useState("0 - 1,000 clients");
  const [timeline, setTimeline] = useState("Immediate (< 30 days)");
  const [requirements, setRequirements] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [trackingId, setTrackingId] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName || !contactName || !email || !requirements) return;

    setIsSubmitting(true);
    try {
      const generatedId = Math.random().toString(36).substring(2, 12).toUpperCase();
      const result = await leadService.createLead({
        email: email.trim(),
        source: "b2b_whitelabel_desk",
        stage: "B2B_PARTNER",
        crm_metadata: {
          organization_name: orgName.trim(),
          contact_officer: contactName.trim(),
          audience_size: audienceSize,
          target_timeline: timeline,
          custom_requirements: requirements.trim(),
          tracking_id: `IFX-WLB-${generatedId}`,
          system_telemetry: {
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent
          }
        }
      });

      if (result.success) {
        setTrackingId(`IFX-WLB-${generatedId}`);
        success("B2B White Label Partner Brief safely logged.");
        setIsSuccess(true);
        setOrgName("");
        setContactName("");
        setEmail("");
        setRequirements("");
      } else {
        toastError(result.error || "Failed to submit request.");
      }
    } catch (err) {
      console.error("B2B White Label Submission Error:", err);
      toastError("Network connection interrupted. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#080B10] text-white selection:bg-[#D6B46A] selection:text-[#080B10] min-h-screen pt-8 pb-16 overflow-hidden relative">
      <PageMeta 
        title="White Label Technology Project Enquiries | IFXTrades" 
        description="Discuss website, client portal, platform integration and workflow requirements for a white-label financial technology project. Scope and delivery depend on providers and a written agreement."
        path="/b2b/white-label"
      />

      {/* Ambient background VFX */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[140%] h-[700px] bg-[radial-gradient(ellipse_at_center,rgba(214,180,106,0.045)_0%,transparent_70%)] pointer-events-none" />

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 relative z-10">
        
        {/* Header Block */}
        <div className="max-w-3xl mb-10 space-y-5">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-emerald-500/5 border border-emerald-500/10 text-[#D6B46A] text-[10px] font-black uppercase tracking-[0.25em]">
            <Server className="w-3.5 h-3.5 animate-pulse" />
            White-label project enquiries
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold leading-tight tracking-tight">
            Plan a white-label technology project.
          </h1>
          <p className="text-gray-400 text-sm leading-relaxed max-w-xl mx-auto font-medium">
            Discuss the frontend, brand experience, platform integrations, payment-provider dependencies and back-office workflows your business needs. Each deliverable, vendor dependency, security requirement and timeline is reviewed before implementation is agreed.
          </p>
        </div>

        {/* Dynamic Deliverables Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 max-w-5xl mb-12">
          {[
            { label: "Bespoke Frontend", value: "Custom Website", desc: "Requirements-led design and development" },
            { label: "Corporate Identity", value: "Branded Logos", desc: "Identity and design requirements" },
            { label: "Execution Layer", value: "MT4 / MT5 Desk", desc: "Third-party platform dependencies" },
            { label: "Billing & Settlement", value: "Fiat & Crypto", desc: "Provider selection and integration planning" }
          ].map((m, idx) => (
            <div key={idx} className="p-6 rounded-xl bg-white/[0.01] border border-white/5 text-center">
              <span className="text-[8px] font-semibold tracking-wide text-[#D6B46A]/75 block mb-2">{m.label}</span>
              <h3 className="text-lg font-semibold text-white tracking-tight mb-1">{m.value}</h3>
              <span className="text-[8px] text-gray-500 font-bold uppercase tracking-widest">{m.desc}</span>
            </div>
          ))}
        </div>

        {/* Split Grid: Deliverables detail & Intake form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start max-w-[1280px] mx-auto">
          
          {/* Left panel: Core Value Props */}
          <div className="lg:col-span-6 space-y-10">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D6B46A]/[0.06] border border-[#D6B46A]/20 text-[#D6B46A] text-[8px] font-black uppercase tracking-[0.25em]">
                Project scope
              </div>
              <h2 className="text-3xl font-black uppercase tracking-tight italic">
                Start with your requirements.
              </h2>
            </div>

            <div className="space-y-8">
              {[
                { 
                  icon: Layout, 
                  title: "Custom Website & Brand Styling", 
                  desc: "We design a professional, high-converting frontend website featuring your custom brand logo, matching colors, clean typography, and a tailored visual identity." 
                },
                { 
                  icon: Cpu, 
                  title: "Pre-Configured System Connectivity", 
                  desc: "Review the trading platform, data interfaces, account permissions and third-party systems required for your project." 
                },
                { 
                  icon: Smartphone, 
                  title: "Client & Admin Portals", 
                  desc: "Define the user roles, reporting needs and data access model for customer and administrative workflows." 
                },
                { 
                  icon: CreditCard, 
                  title: "Payment & Checkout Integration", 
                  desc: "Document payment methods, payment-provider approval, settlement flows and applicable compliance requirements." 
                }
              ].map((prop, idx) => (
                <div key={idx} className="flex gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-[#D6B46A]/10 flex items-center justify-center text-emerald-400 shrink-0 border border-[#D6B46A]/20">
                    <prop.icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-white tracking-tight">{prop.title}</h3>
                    <p className="text-xs text-gray-400 leading-relaxed font-medium">{prop.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right panel: Intake Form */}
          <div className="lg:col-span-6">
            <div className="p-6 sm:p-8 rounded-xl bg-[#10151D] border border-white/10">
              {!isSuccess ? (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <h3 className="text-xl font-black text-white uppercase italic tracking-tighter mb-2">White-label project enquiry</h3>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Describe your business and the integrations you need.</p>
                  </div>

                  {/* Company name */}
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-black uppercase tracking-widest text-emerald-400">Company name</label>
                    <input 
                      type="text" 
                      required 
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="e.g. Apex Trading International"
                      className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-[#D6B46A]/50 transition-all font-medium"
                    />
                  </div>

                  {/* Authorized Officer */}
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-black uppercase tracking-widest text-emerald-400">Contact person</label>
                    <input 
                      type="text" 
                      required 
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Sarah Sterling"
                      className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/30 transition-all font-medium"
                    />
                  </div>

                  {/* Corporate Email */}
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-black uppercase tracking-widest text-emerald-400">Corporate Email Address</label>
                    <input 
                      type="email" 
                      required 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. integration@apextrading.com"
                      className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/30 transition-all font-mono"
                    />
                  </div>

                  {/* Dropdowns */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[8px] font-black uppercase tracking-widest text-emerald-400">Est. Audience Size</label>
                      <select 
                        value={audienceSize}
                        onChange={(e) => setAudienceSize(e.target.value)}
                        className="w-full bg-[#030508] border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/30 transition-all font-medium"
                      >
                        <option value="0 - 1,000 clients">0 - 1,000 clients</option>
                        <option value="1,000 - 5,000 clients">1,000 - 5,000 clients</option>
                        <option value="5,000 - 20,000 clients">5,000 - 20,000 clients</option>
                        <option value="Above 20,000 clients">Above 20,000 clients</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[8px] font-black uppercase tracking-widest text-emerald-400">Target Launch Window</label>
                      <select 
                        value={timeline}
                        onChange={(e) => setTimeline(e.target.value)}
                        className="w-full bg-[#030508] border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/30 transition-all font-medium"
                      >
                        <option value="Immediate (< 30 days)">Immediate (&lt; 30 days)</option>
                        <option value="Short Term (1 - 3 months)">Short Term (1 - 3 mos)</option>
                        <option value="Strategic (3 - 6 months)">Strategic (3 - 6 mos)</option>
                      </select>
                    </div>
                  </div>

                  {/* Requirements Textarea */}
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-black uppercase tracking-widest text-emerald-400">Project requirements</label>
                    <textarea 
                      required
                      value={requirements}
                      onChange={(e) => setRequirements(e.target.value)}
                      placeholder="Please summarize your target market, custom integrations needed (MT4, MT5, or custom web terminal), billing preferences, and brand vision..."
                      rows={4}
                      className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/30 transition-all font-medium resize-none"
                    />
                  </div>

                  {/* Submit button */}
                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 bg-[#D6B46A] hover:bg-[#E6CA8B] disabled:opacity-50 text-black rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                  >
                    {isSubmitting ? (
                      <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        Submit project enquiry
                        <Send className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>

                  <p className="text-[8px] text-white/20 text-center leading-normal mt-3 font-mono">
                    By submitting this request, you agree to our{" "}
                    <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Terms of Service</a>,{" "}
                    <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Privacy Policy</a>, and{" "}
                    <a href="/risk" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Risk Disclosure</a>.
                  </p>
                </form>
              ) : (
                <div className="text-center py-10 space-y-6">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-2xl">
                    <ShieldCheck className="w-8 h-8 animate-pulse" />
                  </div>
                  <h4 className="text-white font-black text-xl uppercase tracking-tighter">Enquiry submitted</h4>
                  <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
                    Your project enquiry has been saved. The team will review the requirements and respond using the contact details you provided. No implementation or vendor connection has been activated.
                  </p>
                  <div className="bg-black/40 border border-white/5 p-4 rounded-xl font-mono text-xs max-w-xs mx-auto">
                    <div className="text-[#849396] uppercase tracking-wider mb-1">Reference</div>
                    <div className="text-emerald-400 font-bold tracking-widest">{trackingId}</div>
                  </div>
                  <button 
                    onClick={() => setIsSuccess(false)}
                    className="px-6 py-2.5 border border-white/5 bg-white/[0.02] hover:bg-white/5 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-400 hover:text-white transition-all"
                  >
                    Submit another enquiry
                  </button>
                </div>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
