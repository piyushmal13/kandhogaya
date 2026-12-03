import React, { useState } from "react";
import { ArrowUpRight, CheckCircle2, Mail, MessageSquare, ShieldCheck } from "lucide-react";

import { PageHero } from "../components/institutional/PageHero";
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
import { tracker } from "../core/tracker";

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

      void tracker.identify(formData.email.trim(), formData.email.trim());
      void tracker.track("contact_submit", {
        subject: formData.subject,
        email: formData.email.trim(),
      });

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
        eyebrow="Institutional Support Desk | Est. 2018"
        title="Direct Connectivity to the"
        accentTitle="IFX Engineering Desk"
        description="Structured communication for Tradebook Pro licensing, white-box MQL4/MQL5/Python engineering, and B2B broker partnerships."
        actions={
          <div className="flex flex-wrap gap-3">
            <a
              href={BRANDING.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void tracker.track("cta_click", { cta_label: "contact_whatsapp_secure" })}
              className="fi-btn-gold inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:brightness-105 transition"
            >
              WhatsApp Desk <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={`mailto:${BRANDING.supportEmail}`}
              onClick={() => void tracker.track("cta_click", { cta_label: "contact_direct_email" })}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-[#0E1628] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-white hover:border-[#D4AF37]/60 transition"
            >
              {BRANDING.supportEmail}
            </a>
          </div>
        }
        bottomSlot={
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["SLA", "Same-Day Desk Review", "Active FX & NY/London coverage"],
              ["SCOPE", "Written Engineering Spec", "MQL4, MQL5, Python, PineScript"],
              ["COMPLIANCE", "Zero Funds Held", "Software, research & B2B infrastructure"],
            ].map(([tag, title, sub]) => (
              <div key={tag} className="rounded-xl border border-white/[0.1] bg-[#0E1628]/80 px-4 py-2.5">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">{tag} · {title}</div>
                <div className="mt-0.5 text-xs text-[#CBD5E1]">{sub}</div>
              </div>
            ))}
          </div>
        }
      />

      <PageSection>
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-8">
            <Reveal className="space-y-4">
              <div className="site-pill">
                <ShieldCheck size={14} />
                <span>IFXTrades Support &amp; Scoping Desk</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-[#F8FAFC] tracking-tight leading-tight">
                Clear Scoping.{" "}
                <span className="text-[#D4AF37]">Direct Engineering Access.</span>
              </h2>
              <p className="text-[#CBD5E1] text-base leading-relaxed">
                Every inquiry is routed directly to our technical operations team with written deliverables, platform constraints, and non-custodial compliance clarified upfront.
              </p>
            </Reveal>

            <div className="grid gap-4">
              {[
                {
                  title: "White-Box Software Ownership",
                  desc: "Custom algorithms are engineered to your specification and delivered with clean commented source code.",
                  icon: MessageSquare,
                },
                {
                  title: "B2B Broker & Sponsor Integrations",
                  desc: "Dedicated partner routing, educational webinar co-branding, and transparent UTM conversion attribution.",
                  icon: Mail,
                },
                {
                  title: "Tradebook Pro Desk Assistance",
                  desc: "Priority onboarding for MT5 Investor Bridge read-only sync, EA risk guardrails, and institutional billing.",
                  icon: CheckCircle2,
                },
              ].map((item, idx) => (
                <Reveal key={idx} delay={idx * 0.08} className="p-5 rounded-2xl bg-[#0D121D] border border-white/10 hover:border-[#D4AF37]/35 transition-all group">
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
                      <item.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#F8FAFC] tracking-tight mb-1 group-hover:text-[#D4AF37] transition-colors">{item.title}</h3>
                      <p className="text-[#CBD5E1] text-sm leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>

            <div className="p-6 rounded-2xl bg-[#D4AF37]/[0.06] border border-[#D4AF37]/25 text-center">
               <div className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-[0.25em] mb-2">Non-Broker Technical Mandate</div>
               <p className="text-xs text-[#CBD5E1] leading-relaxed">
                 IFXTrades is a financial technology and research publisher. We do not hold client funds, manage accounts, or execute retail orders.
               </p>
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
