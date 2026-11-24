import React, { useState } from "react";
import { ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";

interface BusinessInquiryFormProps {
  leadType: "broker_partnership" | "business_solutions" | "partner_program";
  title: string;
  description: string;
  submitLabel?: string;
}

export const BusinessInquiryForm: React.FC<BusinessInquiryFormProps> = ({
  leadType, title, description, submitLabel = "Send enquiry"
}) => {
  const [form, setForm] = useState({
    name: "", email: "", company: "", role: "", region: "", contact: "", message: ""
  });
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);

  const update = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          full_name: form.name.trim(),
          email: form.email.trim(),
          company: form.company.trim(),
          telegram_or_phone: form.contact.trim() || null,
          lead_type: leadType,
          source_channel: "ifxtrades_website",
          notes: form.message.trim(),
          metadata: {
            role: form.role.trim(),
            region: form.region.trim(),
            enquiry_page: window.location.pathname
          }
        })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true) {
        throw new Error(payload?.error || "The enquiry could not be submitted. Please try again.");
      }
      setReference(typeof payload.referenceId === "string" ? payload.referenceId : "Received");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The enquiry could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ifx-inquiry" id="business-enquiry" aria-labelledby="ifx-inquiry-title">
      {reference ? (
        <div className="ifx-inquiry-success" role="status">
          <CheckCircle2 size={23} />
          <div>
            <h2 id="ifx-inquiry-title">Enquiry received</h2>
            <p>Your request has been accepted by the IFXTrades enquiry endpoint.</p>
            <span>Reference: {reference}</span>
          </div>
        </div>
      ) : (
        <>
          <div className="ifx-inquiry-intro">
            <p className="ifx-eyebrow">Start a conversation</p>
            <h2 id="ifx-inquiry-title">{title}</h2>
            <p>{description}</p>
          </div>
          <form className="ifx-inquiry-form" onSubmit={submit}>
            <div className="ifx-form-grid">
              <label>Full name
                <input required autoComplete="name" value={form.name} onChange={(e) => update("name", e.target.value)} />
              </label>
              <label>Work email
                <input required type="email" autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} />
              </label>
              <label>Company or organisation
                <input value={form.company} onChange={(e) => update("company", e.target.value)} autoComplete="organization" />
              </label>
              <label>Role
                <input value={form.role} onChange={(e) => update("role", e.target.value)} autoComplete="organization-title" />
              </label>
              <label>Region
                <input value={form.region} onChange={(e) => update("region", e.target.value)} placeholder="Country or operating region" />
              </label>
              <label>Phone or preferred contact
                <input value={form.contact} onChange={(e) => update("contact", e.target.value)} autoComplete="tel" />
              </label>
              <label className="ifx-form-full">What would you like to discuss?
                <textarea required rows={4} value={form.message} onChange={(e) => update("message", e.target.value)} />
              </label>
            </div>
            {error && <p className="ifx-form-error" role="alert"><AlertCircle size={15} />{error}</p>}
            <label className="ifx-form-consent">\n              <input type="checkbox" required checked={privacyConsent} onChange={(event) => setPrivacyConsent(event.target.checked)} />\n              <span>I agree that IFXTrades may use these details to respond to this enquiry. I have read the <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span>\n            </label>\n            <div className="ifx-form-submit-row">
              <p>Submitting this form sends your details to the IFXTrades website enquiry service.</p>
              <button type="submit" disabled={busy}>{busy ? "Sending…" : submitLabel}<ArrowRight size={15} /></button>
            </div>
          </form>
        </>
      )}
    </section>
  );
};

export default BusinessInquiryForm;
