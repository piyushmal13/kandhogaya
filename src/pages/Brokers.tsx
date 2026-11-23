import React, { useState } from "react";
import { ArrowUpRight, Building2, ClipboardList, Globe2, Network } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

export const Brokers: React.FC = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    brokerName: "",
    licenseJurisdiction: "",
    targetRegions: "",
    inquiryType: "technology_review",
    message: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.email.trim() || !formData.brokerName.trim()) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          company: formData.brokerName.trim(),
          leadType: "broker_pilot",
          notes: `Jurisdiction: ${formData.licenseJurisdiction || "Not specified"} | Regions: ${formData.targetRegions || "Not specified"} | Type: ${formData.inquiryType} | Details: ${formData.message.trim()}`,
          metadata: formData
        })
      });
      if (!response.ok) throw new Error("Lead endpoint rejected the enquiry");
      setSubmitted(true);
      setFormData({
        name: "",
        email: "",
        brokerName: "",
        licenseJurisdiction: "",
        targetRegions: "",
        inquiryType: "technology_review",
        message: ""
      });
    } catch {
      setSubmitError("We could not record your enquiry. Please try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ifx-editorial min-h-screen pb-24">
      <PageMeta
        title="Broker and institutional enquiries | IFXTrades"
        description="Discuss a potential technology, platform, research or business requirement with IFXTrades. Broker relationships, partner services, regulatory permissions and commercial scope are assessed individually."
        path="/brokers"
        keywords={["broker technology enquiry", "institutional trading technology", "broker integration review"]}
      />
      <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
          <div>
            <p className="ifx-kicker flex items-center gap-2 mb-6"><Building2 size={15} /> Broker and business enquiries</p>
            <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Start with the operating requirement.</h1>
            <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
              Share a potential platform, technology, research or commercial requirement. Any brokerage relationship, service, integration, regional availability or commercial model is subject to independent diligence and written confirmation.
            </p>
            <div className="flex flex-wrap gap-3 mt-9">
              <a href="#broker-enquiry" className="ifx-button-primary">Submit an enquiry <ArrowUpRight size={14} /></a>
              <Link to="/b2b/liquidity" className="ifx-button-secondary">Institutional technology</Link>
            </div>
          </div>
          <div className="ifx-dark-panel p-8 sm:p-10">
            <p className="ifx-kicker !text-[#d29a70] mb-4">Scope before claims</p>
            <h2 className="ifx-display text-3xl mb-4">No assumed network or execution promise.</h2>
            <p className="text-sm leading-7 text-white/70">Submitting an enquiry does not establish a broker partnership, liquidity relationship, execution route, regulatory approval, pilot, client acquisition outcome, retainer model or service-level commitment.</p>
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-10 py-14 md:py-20">
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-4">
          {[
            { icon: ClipboardList, title: "Commercial scope", text: "Clarify the intended service, audience, responsibilities, cost structure and contract requirements." },
            { icon: Network, title: "Technology review", text: "Describe platform versions, integrations, data sources and operational constraints for technical assessment." },
            { icon: Globe2, title: "Regional requirements", text: "Identify relevant markets and jurisdictions. Regulatory status and permission must be verified independently." }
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

      <section id="broker-enquiry" className="px-6 sm:px-10">
        <div className="max-w-4xl mx-auto ifx-panel p-7 sm:p-10">
          {submitted ? (
            <div className="py-8 text-center" role="status">
              <p className="ifx-kicker mb-3">Enquiry recorded</p>
              <h2 className="ifx-display text-3xl mb-4">Thank you for contacting IFXTrades.</h2>
              <p className="text-sm leading-7 max-w-2xl mx-auto" style={{ color: "var(--ifx-editorial-muted)" }}>The request was accepted by the enquiry service. This does not confirm a partnership, service availability, project acceptance or response timeframe.</p>
            </div>
          ) : (
            <>
              <p className="ifx-kicker mb-3">Broker and institutional form</p>
              <h2 className="ifx-display text-3xl sm:text-4xl mb-7">Tell us about your requirement.</h2>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="broker-contact-name" className="block text-xs font-semibold mb-2">Name</label>
                    <input id="broker-contact-name" value={formData.name} onChange={event => setFormData({ ...formData, name: event.target.value })} autoComplete="name" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                  <div>
                    <label htmlFor="broker-contact-email" className="block text-xs font-semibold mb-2">Business email</label>
                    <input id="broker-contact-email" type="email" required value={formData.email} onChange={event => setFormData({ ...formData, email: event.target.value })} autoComplete="email" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="broker-firm-name" className="block text-xs font-semibold mb-2">Organisation / broker name</label>
                    <input id="broker-firm-name" required value={formData.brokerName} onChange={event => setFormData({ ...formData, brokerName: event.target.value })} className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                  <div>
                    <label htmlFor="broker-jurisdiction" className="block text-xs font-semibold mb-2">Regulatory jurisdiction (optional)</label>
                    <input id="broker-jurisdiction" value={formData.licenseJurisdiction} onChange={event => setFormData({ ...formData, licenseJurisdiction: event.target.value })} placeholder="Enter the relevant jurisdiction" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="broker-regions" className="block text-xs font-semibold mb-2">Target markets (optional)</label>
                    <input id="broker-regions" value={formData.targetRegions} onChange={event => setFormData({ ...formData, targetRegions: event.target.value })} placeholder="e.g. India, MENA, Europe" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                  <div>
                    <label htmlFor="broker-inquiry-type" className="block text-xs font-semibold mb-2">Enquiry type</label>
                    <select id="broker-inquiry-type" value={formData.inquiryType} onChange={event => setFormData({ ...formData, inquiryType: event.target.value })} className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]">
                      <option value="technology_review">Technology / integration review</option>
                      <option value="research_collaboration">Research collaboration</option>
                      <option value="commercial_discussion">Commercial discussion</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="broker-message" className="block text-xs font-semibold mb-2">Requirement details</label>
                  <textarea id="broker-message" rows={5} maxLength={3000} value={formData.message} onChange={event => setFormData({ ...formData, message: event.target.value })} placeholder="Describe the systems, objective, dependencies and constraints you want to discuss." className="w-full px-4 py-3 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                </div>
                {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                <button type="submit" disabled={isSubmitting} className="ifx-button-primary disabled:opacity-50">{isSubmitting ? "Submitting…" : "Submit broker enquiry"} <ArrowUpRight size={14} /></button>
                <p className="text-xs leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>Do not include account credentials, customer data or confidential personal information. See the <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default Brokers;
