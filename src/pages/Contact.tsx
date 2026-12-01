import React, { useState } from "react";
import { CheckCircle2, Mail, MessageSquare } from "lucide-react";

import { PageHero } from "../components/site/PageHero";
import { PageMeta } from "../components/site/PageMeta";
import { PageSection } from "../components/site/PageSection";
import { Reveal } from "../components/site/Reveal";
import {
  IfxFieldLabel,
  IfxFormCard,
  IfxFormStatus,
  IfxInput,
  IfxSelect,
  IfxSubmitButton,
  IfxTextarea,
} from "../components/ui/FormPrimitives";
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
        description="Contact IFXTrades for support, partnership inquiries, Tradebook Pro licensing, or custom algorithm engineering requests."
        path="/contact"
        keywords={["contact IFXTrades", "trading support", "algo licensing"]}
      />

      <PageHero
        eyebrow="Institutional Support Desk"
        title={
          <>
            Direct Connectivity to the <br />
            <span className="text-[#D4AF37]">IFX Engineering Desk.</span>
          </>
        }
        description="Secure high-fidelity communication for institutional partners, algorithmic licensees, and professional research enclaves. Our desk operates with zero friction and absolute technical transparency."
        actions={[
          { label: "WhatsApp Secure", href: BRANDING.whatsappUrl },
          { label: "Direct Email", href: `mailto:${BRANDING.supportEmail}`, variant: "secondary" as const },
        ]}
        metrics={[
          { label: "Response SLA", value: "< 2 Hours", helper: "During active market cycles" },
          { label: "Encryption", value: "End-to-End", helper: "Secure institutional data handling" },
        ]}
      />

      <PageSection>
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-8">
            <Reveal className="space-y-4">
              <div className="site-pill">
                <CheckCircle2 size={14} />
                <span>Why IFX Intelligence?</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-[#F8FAFC] tracking-tight uppercase leading-none">
                Engineering <br />
                <span className="text-[#CBD5E1]">Differentiation.</span>
              </h2>
              <p className="text-[#CBD5E1] text-base leading-relaxed">
                Unlike retail signal providers, IFX operates as a sovereign engineering hub. Every interaction with our desk is backed by quantitative rigor and institutional heritage.
              </p>
            </Reveal>

            <div className="grid gap-4">
              {[
                { 
                  title: "Sovereign Infrastructure", 
                  desc: "We own our C++ and Python stacks. No third-party dependencies in our core execution logic.",
                  icon: MessageSquare 
                },
                { 
                  title: "Quant Council Oversight", 
                  desc: "Every partnership is reviewed by our internal risk governance team for long-term viability.",
                  icon: Mail 
                },
                { 
                  title: "Verified Performance", 
                  desc: "Direct access to audited research and algorithmic backtest enclaves for verified licensees.",
                  icon: CheckCircle2 
                }
              ].map((item, idx) => (
                <Reveal key={idx} delay={idx * 0.08} className="p-5 rounded-2xl bg-[#0D121D] border border-white/10 hover:border-[#D4AF37]/35 transition-all group">
                   <h3 className="text-base font-bold text-[#F8FAFC] uppercase tracking-tight mb-1.5 group-hover:text-[#D4AF37] transition-colors">{item.title}</h3>
                   <p className="text-[#CBD5E1] text-sm leading-relaxed">{item.desc}</p>
                </Reveal>
              ))}
            </div>

            <div className="p-6 rounded-2xl bg-[#D4AF37]/[0.06] border border-[#D4AF37]/25 text-center">
               <div className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-[0.35em] mb-3">Institutional Trust Compliance</div>
               <div className="flex flex-wrap justify-center gap-6 text-[#CBD5E1]">
                  <span className="text-xs font-semibold uppercase tracking-widest">Bank-Grade Security</span>
                  <span className="text-xs font-semibold uppercase tracking-widest">End-to-End Encryption</span>
               </div>
            </div>
          </div>

          <Reveal>
            <IfxFormCard className="relative overflow-hidden">
              <div className="mb-6 border-b border-white/10 pb-4">
                <h3 className="text-xl font-bold text-[#F8FAFC] tracking-tight mb-1">Secure Intake Form</h3>
                <p className="text-[#CBD5E1] text-xs sm:text-sm">Structured requests for priority queue placement.</p>
              </div>

              {status === "success" ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-[#10B981]" />
                  <h3 className="mt-5 text-2xl font-bold text-[#F8FAFC] tracking-tight">Transmission Secured</h3>
                  <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#CBD5E1]">
                    Your request has been prioritized for our quantitative desk review. Expect direct synchronization within 2 business hours.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStatus("idle")}
                    className="mt-7 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                  >
                    New Transmission
                  </button>
                </div>
              ) : (
                <form className="space-y-4" onSubmit={handleSubmit}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <IfxFieldLabel htmlFor="contact-name" requiredMark>Operator Name</IfxFieldLabel>
                      <IfxInput
                        id="contact-name"
                        required
                        value={formData.name}
                        onChange={(event) => updateField("name", event.target.value)}
                        placeholder="Enter full name..."
                      />
                    </div>
                    <div>
                      <IfxFieldLabel htmlFor="contact-email" requiredMark>Verified Email</IfxFieldLabel>
                      <IfxInput
                        id="contact-email"
                        required
                        type="email"
                        value={formData.email}
                        onChange={(event) => updateField("email", event.target.value)}
                        placeholder="name@company.com"
                      />
                    </div>
                  </div>
                  <div>
                    <IfxFieldLabel htmlFor="contact-subject">Operation Intent</IfxFieldLabel>
                    <IfxSelect
                      id="contact-subject"
                      value={formData.subject}
                      onChange={(event) => updateField("subject", event.target.value)}
                    >
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="Algo Licensing">Algo Licensing</option>
                      <option value="Bespoke Engineering">Bespoke Engineering</option>
                      <option value="Partnership">Partnership</option>
                    </IfxSelect>
                  </div>
                  <div>
                    <IfxFieldLabel htmlFor="contact-message" requiredMark>Transmission Detail</IfxFieldLabel>
                    <IfxTextarea
                      id="contact-message"
                      required
                      rows={4}
                      value={formData.message}
                      onChange={(event) => updateField("message", event.target.value)}
                      placeholder="Describe your requirement..."
                    />
                  </div>

                  {status === "error" ? (
                    <IfxFormStatus
                      variant="error"
                      title="Transmission Fault"
                      message="Unable to transmit right now. Please try again in a moment."
                    />
                  ) : null}

                  <IfxSubmitButton loading={status === "loading"} loadingLabel="Synchronizing...">
                    Authorize Transmission
                  </IfxSubmitButton>

                  <p className="text-[11px] text-[#94A3B8] text-center leading-normal pt-1 font-mono">
                    By transmitting message, you agree to our{" "}
                    <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F8FAFC]">Terms</a>,{" "}
                    <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F8FAFC]">Privacy</a>, and{" "}
                    <a href="/risk" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F8FAFC]">Risk Disclosures</a>.
                  </p>
                </form>
              )}
            </IfxFormCard>
          </Reveal>
        </div>
      </PageSection>
    </div>
  );
};
