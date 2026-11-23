import React, { useState } from "react";
import { ArrowUpRight, Handshake, Mail, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { leadService } from "../services/crm/leadService";

export const Partners: React.FC = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    channel: "",
    audienceSize: "1k-5k",
    notes: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const result = await leadService.createLead({
        email: formData.email.trim(),
        source: "partner_enquiry",
        stage: "B2B_PARTNER",
        crm_metadata: {
          contact_name: formData.name.trim(),
          channel_or_organisation: formData.channel.trim(),
          audience_size: formData.audienceSize,
          partnership_notes: formData.notes.trim()
        }
      });
      if (!result.success) {
        setSubmitError(result.error || "We could not record your enquiry. Please try again.");
        return;
      }
      setSubmitted(true);
      setFormData({ name: "", email: "", channel: "", audienceSize: "1k-5k", notes: "" });
    } catch {
      setSubmitError("The enquiry service is temporarily unavailable. Please try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ifx-editorial min-h-screen pb-24">
      <PageMeta
        title="Partnership enquiries | IFXTrades"
        description="Discuss an education, content, technology or business partnership with IFXTrades. Commercial terms, referral arrangements and deliverables are assessed individually."
        path="/partners"
        keywords={["IFXTrades partnership", "trading education collaboration", "technology partnership"]}
      />
      <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
          <div>
            <p className="ifx-kicker flex items-center gap-2 mb-6"><Handshake size={15} /> Partnership enquiries</p>
            <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Build a useful collaboration, not a promised payout.</h1>
            <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
              We welcome relevant enquiries from educators, publishers, technology providers, trading communities and business partners. Each proposal is reviewed for audience fit, scope, compliance, data use and commercial terms.
            </p>
            <div className="flex flex-wrap gap-3 mt-9">
              <a href="#partnership-enquiry" className="ifx-button-primary">Start an enquiry <ArrowUpRight size={14} /></a>
              <Link to="/about" className="ifx-button-secondary">About IFXTrades</Link>
            </div>
          </div>
          <div className="ifx-dark-panel p-8 sm:p-10">
            <p className="ifx-kicker !text-[#d29a70] mb-4">Before a partnership</p>
            <h2 className="ifx-display text-3xl mb-4">Written scope comes first.</h2>
            <p className="text-sm leading-7 text-white/70">No rebate rate, revenue share, broker relationship, audience conversion, return, delivery date or commercial benefit is guaranteed by submitting this form. Any arrangement requires due diligence and written approval.</p>
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-10 py-14 md:py-20">
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-4">
          {[
            { icon: Users, title: "Community and education", text: "Discuss educational content, webinars, research distribution or community learning initiatives." },
            { icon: Handshake, title: "Commercial collaboration", text: "Outline a potential referral, publisher or channel arrangement for individual review and written terms." },
            { icon: Mail, title: "Technology and content", text: "Share integration, research, publishing or product collaboration requirements with relevant context." }
          ].map(item => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="ifx-panel p-7 sm:p-8">
                <Icon size={22} strokeWidth={1.5} className="mb-8" />
                <h3 className="text-xl font-semibold mb-3">{item.title}</h3>
                <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>{item.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section id="partnership-enquiry" className="px-6 sm:px-10">
        <div className="max-w-4xl mx-auto ifx-panel p-7 sm:p-10">
          {submitted ? (
            <div className="py-8 text-center" role="status">
              <p className="ifx-kicker mb-3">Enquiry received</p>
              <h2 className="ifx-display text-3xl mb-4">Thank you for contacting IFXTrades.</h2>
              <p className="text-sm leading-7 max-w-2xl mx-auto" style={{ color: "var(--ifx-editorial-muted)" }}>Your enquiry was recorded. This is not confirmation of a partnership, commission, payment or service commitment. The team may follow up using your supplied email address.</p>
            </div>
          ) : (
            <>
              <p className="ifx-kicker mb-3">Partnership form</p>
              <h2 className="ifx-display text-3xl sm:text-4xl mb-7">Tell us what you have in mind.</h2>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="partner-name" className="block text-xs font-semibold mb-2">Name</label>
                    <input id="partner-name" required autoComplete="name" value={formData.name} onChange={event => setFormData({ ...formData, name: event.target.value })} className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                  <div>
                    <label htmlFor="partner-email" className="block text-xs font-semibold mb-2">Business email</label>
                    <input id="partner-email" type="email" required autoComplete="email" value={formData.email} onChange={event => setFormData({ ...formData, email: event.target.value })} className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="partner-channel" className="block text-xs font-semibold mb-2">Organisation or channel URL</label>
                    <input id="partner-channel" value={formData.channel} onChange={event => setFormData({ ...formData, channel: event.target.value })} placeholder="https://" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                  <div>
                    <label htmlFor="partner-audience" className="block text-xs font-semibold mb-2">Approximate audience size</label>
                    <select id="partner-audience" value={formData.audienceSize} onChange={event => setFormData({ ...formData, audienceSize: event.target.value })} className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]">
                      <option value="under-1k">Under 1,000</option>
                      <option value="1k-5k">1,000–5,000</option>
                      <option value="5k-25k">5,000–25,000</option>
                      <option value="25k-100k">25,000–100,000</option>
                      <option value="100k+">Over 100,000</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="partner-notes" className="block text-xs font-semibold mb-2">Partnership idea or requirements</label>
                  <textarea id="partner-notes" rows={5} maxLength={3000} required value={formData.notes} onChange={event => setFormData({ ...formData, notes: event.target.value })} placeholder="Describe the audience, objectives, proposed scope and any important dependencies." className="w-full px-4 py-3 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                </div>
                {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                <button type="submit" disabled={isSubmitting} className="ifx-button-primary disabled:opacity-50">{isSubmitting ? "Sending…" : "Submit partnership enquiry"} <ArrowUpRight size={14} /></button>
                <p className="text-xs leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>Do not include passwords, customer data or confidential trading-account information. See the <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default Partners;
