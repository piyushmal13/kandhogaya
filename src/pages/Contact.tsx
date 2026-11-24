import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, Mail, MessageSquare } from "lucide-react";

import { PageHero } from "../components/site/PageHero";
import { PageMeta } from "../components/site/PageMeta";
import { PageSection, SectionHeading } from "../components/site/PageSection";
import { Reveal } from "../components/site/Reveal";
import { BRANDING } from "../constants/branding";
import { sendContactMessage } from "../services/apiHandlers";

type ContactStatus = "idle" | "loading" | "success" | "error";

export const Contact = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "General Inquiry",
    message: "",
  });
  const [status, setStatus] = useState<ContactStatus>("idle");

  const updateField = (field: "name" | "email" | "subject" | "message", value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("loading");

    try {
      const { success, error } = await sendContactMessage(
        formData.name,
        formData.email,
        formData.subject,
        formData.message
      );

      if (!success) throw new Error(error);

      setStatus("success");
      setFormData({
        name: "",
        email: "",
        subject: "General Inquiry",
        message: "",
      });
    } catch (error) {
      console.error("[Contact Form Error]:", error);
      setStatus("error");
    }
  };

  return (
    <div className="relative overflow-hidden pb-16">
      <PageMeta
        title="Contact"
        description="Contact IFXTrades for general support, partnership enquiries and financial technology project discussions."
        path="/contact"
        keywords={["contact IFXTrades", "trading support", "algo licensing"]}
      />

      <PageHero
        eyebrow="Contact IFXTrades"
        title={
          <>Tell us what you are working on.<span className="block text-[#D6B46A]">We’ll help define the next step.</span></>
        }
        description="Send a clear outline of your question, project or support request. We will review the details and respond using the contact information you provide."
        actions={[
          { label: "Email support", href: `mailto:${BRANDING.supportEmail}` },
          { label: "WhatsApp", href: BRANDING.whatsappUrl, variant: "secondary" as const },
        ]}
      />

      <PageSection>
        <div className="grid gap-12 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-12">
            <Reveal className="space-y-6">
              <div className="site-pill">
                <CheckCircle2 size={14} />
                <span>How we can help</span>
              </div>
              <h2 className="text-3xl font-semibold text-white tracking-tight leading-tight sm:text-4xl">
                Start with a clear brief.
              </h2>
              <p className="text-slate-400 text-sm leading-7 sm:text-base">
                Share the context, the outcome you need and any relevant constraints. We can then route the request to the most appropriate team.
              </p>
            </Reveal>

            <div className="grid gap-6">
              {[
                { 
                  title: "Platform and product questions", 
                  desc: "Ask about the tools, integrations and product workflows currently available on IFXTrades.",
                  icon: MessageSquare 
                },
                { 
                  title: "Business and partnership enquiries", 
                  desc: "Outline your business, requirements and intended operating markets so we can understand the request.",
                  icon: Mail 
                },
                { 
                  title: "Support and account assistance", 
                  desc: "For account or technical issues, include the affected page and the steps needed to reproduce the problem.",
                  icon: CheckCircle2 
                }
              ].map((item, idx) => (
                <Reveal key={idx} delay={idx * 0.1} className="p-8 rounded-3xl bg-white/[0.02] border border-white/5 hover:border-emerald-500/20 transition-all group">
                   <h3 className="text-lg font-black text-white uppercase tracking-tight mb-2 group-hover:text-emerald-400 transition-colors">{item.title}</h3>
                   <p className="text-white/40 text-sm leading-relaxed">{item.desc}</p>
                </Reveal>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#10151D] p-6">
               <div className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.5em] mb-4">Contact and data handling</div>
               <div className="flex justify-center gap-8 opacity-40 grayscale hover:grayscale-0 transition-all">
                  <span className="text-xs font-black text-white uppercase tracking-widest italic">Share only relevant details</span>
                  <span className="text-xs font-black text-white uppercase tracking-widest italic">Avoid sending passwords or payment credentials</span>
               </div>
            </div>
          </div>

          <Reveal className="site-panel p-8 md:p-12 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-3xl pointer-events-none" />
            
            <div className="mb-10">
              <h3 className="text-2xl font-black text-white uppercase tracking-tighter italic mb-4">Contact form</h3>
              <p className="text-white/40 text-sm font-medium">Use the form to send your enquiry to the IFXTrades team.</p>
            </div>

            {status === "success" ? (
              <div className="py-20 text-center">
                <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-400" />
                <h3 className="mt-8 text-3xl font-black text-white uppercase tracking-tight">Message received</h3>
                <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-white/40 font-medium">
                  Your message was submitted successfully. The team will review the details and respond using the contact information supplied.
                </p>
                <button
                  type="button"
                  onClick={() => setStatus("idle")}
                  className="btn-ghost mt-10"
                >
                  New Transmission
                </button>
              </div>
            ) : (
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <label className="mb-3 block text-[9px] font-black uppercase tracking-[0.3em] text-white/30">
                      Operator Name
                    </label>
                    <input
                      required
                      value={formData.name}
                      onChange={(event) => updateField("name", event.target.value)}
                      className="w-full rounded-xl border border-white/5 bg-white/[0.02] px-5 py-4 text-white outline-none focus:border-emerald-500/30 transition-all font-medium"
                      placeholder="Enter identity..."
                    />
                  </div>
                  <div>
                    <label className="mb-3 block text-[9px] font-black uppercase tracking-[0.3em] text-white/30">
                      Verified Email
                    </label>
                    <input
                      required
                      type="email"
                      value={formData.email}
                      onChange={(event) => updateField("email", event.target.value)}
                      className="w-full rounded-xl border border-white/5 bg-white/[0.02] px-5 py-4 text-white outline-none focus:border-emerald-500/30 transition-all font-medium"
                      placeholder="operator@nexus.com"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-3 block text-[9px] font-black uppercase tracking-[0.3em] text-white/30">
                    Operation Intent
                  </label>
                  <select
                    value={formData.subject}
                    onChange={(event) => updateField("subject", event.target.value)}
                    className="w-full rounded-xl border border-white/5 bg-white/[0.02] px-5 py-4 text-white outline-none focus:border-emerald-500/30 transition-all font-medium appearance-none"
                  >
                    <option value="General Inquiry">General Inquiry</option>
                    <option value="Algo Licensing">Algo Licensing</option>
                    <option value="Bespoke Engineering">Bespoke Engineering</option>
                    <option value="Partnership">Partnership</option>
                  </select>
                </div>
                <div>
                  <label className="mb-3 block text-[9px] font-black uppercase tracking-[0.3em] text-white/30">
                    Transmission Detail
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={formData.message}
                    onChange={(event) => updateField("message", event.target.value)}
                    className="w-full rounded-xl border border-white/5 bg-white/[0.02] px-5 py-4 text-white outline-none focus:border-emerald-500/30 transition-all font-medium"
                    placeholder="Describe your requirement..."
                  />
                </div>

                {status === "error" ? (
                  <p className="text-xs text-red-500 font-bold uppercase tracking-widest">
                    Transmission Fault: System busy.
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="btn-vault w-full py-5"
                >
                  {status === "loading" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Synchronizing...
                    </>
                  ) : (
                    "Authorize Transmission"
                  )}
                </button>

                <p className="text-[9px] text-white/25 text-center leading-normal mt-3 font-mono">
                  By transmitting message, you agree to our{" "}
                  <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Terms</a>,{" "}
                  <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Privacy</a>, and{" "}
                  <a href="/risk" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Risk Disclosures</a>.
                </p>
              </form>
            )}
          </Reveal>
        </div>
      </PageSection>
    </div>
  );
};
