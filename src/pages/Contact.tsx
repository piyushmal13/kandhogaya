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
        eyebrow="Support & Scoping Desk | Est. 2018"
        title="Talk directly to the"
        accentTitle="IFXTrades team"
        description="Questions on Tradebook Pro, custom MQL4, MQL5, or Python software builds, or broker and IB partnerships."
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
              ["RESPONSE", "Same-Day Desk Reply", "NY and London session coverage"],
              ["CUSTOM WORK", "Written Technical Spec", "MQL4, MQL5, Python, PineScript"],
              ["SCOPE", "Software & Research Only", "No client funds held or trades executed"],
            ].map(([tag, title, sub]) => (
              <div key={tag} className="rounded-xl border border-white/[0.1] bg-[#0E1628]/80 px-4 py-2.5">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">{tag} · {title}</div>
                <div className="mt-0.5 text-xs text-[#D1D5DB]">{sub}</div>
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
                <span>IFXTrades Support &amp; Scoping</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-[#F8FAFC] tracking-tight leading-tight">
                Written specs and{" "}
                <span className="text-[#D4AF37]">direct engineer access.</span>
              </h2>
              <p className="text-[#D1D5DB] text-base leading-relaxed">
                Messages go straight to our engineering and partner operations team. We confirm deliverables, supported platforms, and compliance boundaries before work begins.
              </p>
            </Reveal>

            <div className="grid gap-4">
              {[
                {
                  title: "White-box source ownership",
                  desc: "Custom algorithms are built to your rules and delivered with commented source code.",
                  icon: MessageSquare,
                },
                {
                  title: "Broker and sponsor partnerships",
                  desc: "Partner tracking links, webinar co-hosting, and UTM attribution reporting.",
                  icon: Mail,
                },
                {
                  title: "Tradebook Pro support",
                  desc: "Help with read-only MT5 investor bridge setup, Gateway EA sync, and billing.",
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
                      <p className="text-[#D1D5DB] text-sm leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>

            <div className="p-6 rounded-2xl bg-[#D4AF37]/[0.06] border border-[#D4AF37]/25 text-center">
               <div className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-[0.25em] mb-2">Non-Broker Mandate</div>
               <p className="text-xs text-[#D1D5DB] leading-relaxed">
                 IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
               </p>
            </div>
          </div>

          <Reveal>
            <IfxFormCard className="relative overflow-hidden">
              <div className="mb-6 border-b border-white/10 pb-4">
                <h3 className="text-xl font-bold text-[#F8FAFC] tracking-tight mb-1">Send a message</h3>
                <p className="text-[#D1D5DB] text-xs sm:text-sm">Tell us what you are building or need help with.</p>
              </div>

              {status === "success" ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-[#10B981]" />
                  <h3 className="mt-5 text-2xl font-bold text-[#F8FAFC] tracking-tight">Message received</h3>
                  <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#D1D5DB]">
                    Our desk has logged your inquiry and will reply by email within two business hours during London and NY sessions.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStatus("idle")}
                    className="mt-7 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form className="space-y-4" onSubmit={handleSubmit}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <IfxFieldLabel htmlFor="contact-name" requiredMark>Full Name</IfxFieldLabel>
                      <IfxInput
                        id="contact-name"
                        required
                        value={formData.name}
                        onChange={(event) => updateField("name", event.target.value)}
                        placeholder="Your full name"
                      />
                    </div>
                    <div>
                      <IfxFieldLabel htmlFor="contact-email" requiredMark>Email Address</IfxFieldLabel>
                      <IfxInput
                        id="contact-email"
                        required
                        type="email"
                        value={formData.email}
                        onChange={(event) => updateField("email", event.target.value)}
                        placeholder="you@company.com"
                      />
                    </div>
                  </div>
                  <div>
                    <IfxFieldLabel htmlFor="contact-subject">Topic</IfxFieldLabel>
                    <IfxSelect
                      id="contact-subject"
                      value={formData.subject}
                      onChange={(event) => updateField("subject", event.target.value)}
                    >
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="Algo Licensing">Tradebook Pro &amp; Licensing</option>
                      <option value="Bespoke Engineering">Custom Algo Build</option>
                      <option value="Partnership">Broker or IB Partnership</option>
                    </IfxSelect>
                  </div>
                  <div>
                    <IfxFieldLabel htmlFor="contact-message" requiredMark>Message</IfxFieldLabel>
                    <IfxTextarea
                      id="contact-message"
                      required
                      rows={4}
                      value={formData.message}
                      onChange={(event) => updateField("message", event.target.value)}
                      placeholder="Share your question, platform, or project rules..."
                    />
                  </div>

                  {status === "error" ? (
                    <IfxFormStatus
                      variant="error"
                      title="Unable to send"
                      message="Something went wrong sending your message. Please try again in a moment."
                    />
                  ) : null}

                  <IfxSubmitButton loading={status === "loading"} loadingLabel="Sending...">
                    Send message
                  </IfxSubmitButton>

                  <p className="text-[11px] text-[#CBD5E1] text-center leading-normal pt-1 font-mono">
                    By sending this message, you agree to our{" "}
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
