import React, { useState } from "react";
import { ArrowUpRight, Building2, Compass, FileCheck2, Globe2, Layers3, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { CRMService } from "../core/crmService";

const serviceAreas = [
  {
    number: "01",
    icon: Compass,
    title: "Customer and channel strategy",
    description: "Map the intended audience, customer journey, content needs and channel responsibilities before committing to an acquisition programme.",
    considerations: ["Audience definition and eligibility", "Landing pages and content scope", "Attribution and reporting requirements"]
  },
  {
    number: "02",
    icon: Users,
    title: "Partner and community programmes",
    description: "Discuss potential publisher, educator, introducing-broker or community relationships. Any commercial arrangement requires due diligence and written terms.",
    considerations: ["Partner selection criteria", "Disclosure and compliance review", "Approved commercial model"]
  },
  {
    number: "03",
    icon: Layers3,
    title: "Technology and workflow review",
    description: "Assess the platform, CRM, analytics, reporting and third-party integration requirements relevant to the proposed project.",
    considerations: ["Existing system inventory", "Provider and data dependencies", "Access, security and acceptance criteria"]
  },
  {
    number: "04",
    icon: FileCheck2,
    title: "Content and research operations",
    description: "Scope research publishing, educational material, webinars and editorial processes with clear source, approval and ownership responsibilities.",
    considerations: ["Content calendar and formats", "Fact-checking and editorial approval", "Publishing and measurement workflow"]
  }
];

export const Solutions: React.FC = () => {
  const [form, setForm] = useState({
    firmName: "",
    contactName: "",
    workEmail: "",
    contactHandle: "",
    targetRegion: "",
    servicesRequired: ["Customer and channel strategy"],
    projectScope: ""
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const toggleService = (service: string) => {
    setForm(current => ({
      ...current,
      servicesRequired: current.servicesRequired.includes(service)
        ? current.servicesRequired.filter(item => item !== service)
        : [...current.servicesRequired, service]
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.firmName.trim() || !form.contactName.trim() || !form.workEmail.trim()) {
      setSubmitError("Please enter your organisation, contact name and business email.");
      return;
    }
    setLoading(true);
    setSubmitError(null);
    try {
      const result = await CRMService.captureLead(
        form.workEmail.trim(),
        "B2B_SOLUTION_ENQUIRY",
        `Business enquiry from ${form.firmName.trim()}`,
        {
          organisation_name: form.firmName.trim(),
          contact_name: form.contactName.trim(),
          contact_handle: form.contactHandle.trim(),
          target_region: form.targetRegion,
          areas_of_interest: form.servicesRequired,
          project_scope: form.projectScope.trim()
        }
      );
      if (result.error) throw result.error;
      setSubmitted(true);
      setForm({
        firmName: "",
        contactName: "",
        workEmail: "",
        contactHandle: "",
        targetRegion: "",
        servicesRequired: ["Customer and channel strategy"],
        projectScope: ""
      });
    } catch {
      setSubmitError("The enquiry could not be recorded. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ifx-editorial min-h-screen pb-24">
      <PageMeta
        title="Business and institutional solutions | IFXTrades"
        description="Discuss customer strategy, partner programmes, technology workflows or research operations with IFXTrades. Scope, availability and commercial terms are confirmed individually."
        path="/solutions"
        keywords={["IFXTrades business solutions", "institutional technology enquiry", "partner programme", "research operations"]}
      />
      <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.1fr_.9fr] gap-12 items-end">
          <div>
            <p className="ifx-kicker flex items-center gap-2 mb-6"><Building2 size={15} /> Business and institutional solutions</p>
            <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Start with the business problem.</h1>
            <p className="max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
              IFXTrades welcomes enquiries about audience strategy, partner programmes, platform workflows and research operations. Every engagement begins with discovery, feasibility, ownership and a documented scope—not a promise of volume, revenue or delivery.
            </p>
            <div className="flex flex-wrap gap-3 mt-9">
              <a href="#business-enquiry" className="ifx-button-primary">Discuss a requirement <ArrowUpRight size={14} /></a>
              <Link to="/brokers" className="ifx-button-secondary">Broker &amp; institutional enquiries</Link>
            </div>
          </div>
          <div className="ifx-dark-panel p-8 sm:p-10">
            <p className="ifx-kicker !text-[#d29a70] mb-4">Commercial clarity</p>
            <h2 className="ifx-display text-3xl mb-4">No assumed performance.</h2>
            <p className="text-sm leading-7 text-white/70">No lead volume, acquisition cost, retention, rebate, revenue share, broker access, regulatory status or launch date is guaranteed. Any proposal depends on evidence, permissions, third parties and written agreement.</p>
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-10 py-14 md:py-20">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-10">
            <p className="ifx-kicker mb-3">Areas for discussion</p>
            <h2 className="ifx-display text-4xl sm:text-5xl">A scope that fits the actual requirement.</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {serviceAreas.map(area => {
              const Icon = area.icon;
              return (
                <article key={area.number} className="ifx-panel p-7 sm:p-9">
                  <div className="flex items-center justify-between mb-8">
                    <Icon size={22} strokeWidth={1.5} />
                    <span className="font-mono text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>{area.number}</span>
                  </div>
                  <h3 className="ifx-display text-2xl sm:text-3xl mb-3">{area.title}</h3>
                  <p className="text-sm leading-7 mb-6" style={{ color: "var(--ifx-editorial-muted)" }}>{area.description}</p>
                  <ul className="space-y-2 border-t ifx-rule pt-5">
                    {area.considerations.map(item => <li key={item} className="text-xs leading-6 flex gap-2"><span style={{ color: "var(--ifx-editorial-copper-dark)" }}>—</span>{item}</li>)}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="px-6 sm:px-10 pb-16">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[.8fr_1.2fr] gap-10 items-start">
          <div>
            <p className="ifx-kicker flex items-center gap-2 mb-3"><Globe2 size={14} /> Regional and operational context</p>
            <h2 className="ifx-display text-3xl sm:text-4xl mb-4">Understand local constraints.</h2>
            <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>Tell us which markets, languages, providers, licences, customer groups and internal stakeholders are relevant. Any geographic capability, provider relationship or regulatory permission must be confirmed for the specific project.</p>
          </div>
          <div id="business-enquiry" className="ifx-panel p-7 sm:p-10">
            {submitted ? (
              <div className="py-8 text-center" role="status">
                <p className="ifx-kicker mb-3">Enquiry recorded</p>
                <h3 className="ifx-display text-3xl mb-4">Thank you for the context.</h3>
                <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>The CRM accepted your enquiry. This does not confirm project acceptance, a partnership, service availability or response timeframe.</p>
              </div>
            ) : (
              <>
                <p className="ifx-kicker mb-3">Business enquiry</p>
                <h3 className="ifx-display text-3xl sm:text-4xl mb-7">Describe the work to assess.</h3>
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="solutions-firm" className="block text-xs font-semibold mb-2">Organisation</label>
                      <input id="solutions-firm" required value={form.firmName} onChange={event => setForm({ ...form, firmName: event.target.value })} className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                    </div>
                    <div>
                      <label htmlFor="solutions-contact" className="block text-xs font-semibold mb-2">Contact name</label>
                      <input id="solutions-contact" required value={form.contactName} onChange={event => setForm({ ...form, contactName: event.target.value })} autoComplete="name" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="solutions-email" className="block text-xs font-semibold mb-2">Business email</label>
                      <input id="solutions-email" type="email" required value={form.workEmail} onChange={event => setForm({ ...form, workEmail: event.target.value })} autoComplete="email" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                    </div>
                    <div>
                      <label htmlFor="solutions-handle" className="block text-xs font-semibold mb-2">Other contact (optional)</label>
                      <input id="solutions-handle" value={form.contactHandle} onChange={event => setForm({ ...form, contactHandle: event.target.value })} className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="solutions-region" className="block text-xs font-semibold mb-2">Relevant markets / jurisdictions</label>
                    <input id="solutions-region" value={form.targetRegion} onChange={event => setForm({ ...form, targetRegion: event.target.value })} placeholder="Optional" className="w-full min-h-12 px-4 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                  <fieldset>
                    <legend className="block text-xs font-semibold mb-3">Areas of interest</legend>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {serviceAreas.map(area => (
                        <label key={area.number} className="flex items-center gap-3 p-3 border ifx-rule text-xs cursor-pointer">
                          <input type="checkbox" checked={form.servicesRequired.includes(area.title)} onChange={() => toggleService(area.title)} />
                          {area.title}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div>
                    <label htmlFor="solutions-scope" className="block text-xs font-semibold mb-2">Project context</label>
                    <textarea id="solutions-scope" rows={5} maxLength={4000} value={form.projectScope} onChange={event => setForm({ ...form, projectScope: event.target.value })} placeholder="Outline your objectives, current systems, desired outcomes and important constraints." className="w-full px-4 py-3 border ifx-rule bg-white/50 text-[#171a1d] outline-none focus:ring-2 focus:ring-[#ad704b]" />
                  </div>
                  {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                  <button type="submit" disabled={loading} className="ifx-button-primary disabled:opacity-50">{loading ? "Submitting…" : "Submit business enquiry"} <ArrowUpRight size={14} /></button>
                  <p className="text-xs leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>Do not include credentials, client personal data or confidential account information. See our <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
                </form>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Solutions;
