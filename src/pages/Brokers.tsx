import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BarChart3, Building2, CheckCircle2, Globe2, Layers3, Network, ShieldCheck, Workflow } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { AdBanner } from "../components/ui/AdBanner";

const SERVICES = [
  { icon: BarChart3, title: "Acquisition systems", text: "Review landing journeys, lead capture, attribution and campaign reporting against your target markets and commercial model." },
  { icon: Network, title: "Partner and IB operations", text: "Plan partner onboarding, referral structures, communication workflows and reporting with clear commercial disclosures." },
  { icon: Layers3, title: "Platform and integration support", text: "Scope platform workflows, MT4 / MT5 integration requirements and technical discovery with your existing providers." },
  { icon: Workflow, title: "Research and client engagement", text: "Organize market education, editorial workflows and client communication resources for your business." },
];

const STEPS = [
  ["01", "Understand the business", "We review your entity, operating markets, target audience and the problem you want to solve."],
  ["02", "Define a realistic scope", "We document deliverables, dependencies, ownership, review requirements and measurable acceptance criteria."],
  ["03", "Agree delivery and reporting", "Timing, commercial terms and reporting are agreed before any work begins."],
];

export const Brokers: React.FC = () => {
  const [formData, setFormData] = useState({ name: "", email: "", brokerName: "", licenseJurisdiction: "", targetRegions: "India / South Asia", inquiryType: "technology", message: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.brokerName.trim() || !formData.name.trim()) return;
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          company: formData.brokerName,
          leadType: "broker_business_inquiry",
          notes: `Jurisdiction: ${formData.licenseJurisdiction || "Not specified"} | Regions: ${formData.targetRegions} | Service: ${formData.inquiryType} | Details: ${formData.message}`,
          metadata: { ...formData, source: "ifxtrades-broker-services" },
        }),
      });
      if (!response.ok) throw new Error(`Lead service returned ${response.status}`);
      setSubmitted(true);
    } catch (err) {
      console.error("Broker inquiry submission failed:", err);
      setError("We could not submit your inquiry. Please try again, or contact support@ifxtrades.com.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta title="Broker & Financial Business Services | IFXTrades" description="Explore IFXTrades services for brokers and financial businesses, including acquisition workflows, partner operations, platform integration discovery and market education." path="/brokers" keywords={["broker technology services","financial business technology","broker partner operations","MT4 MT5 integration discovery","financial marketing operations"]} />
      <div className="mx-auto mt-8 max-w-[1280px] px-5 sm:px-8"><AdBanner placement="marketplace" /></div>
      <main className="min-h-screen bg-[#080B10] text-white">
        <section className="relative isolate overflow-hidden border-b border-white/10">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_75%_10%,rgba(198,168,90,.16),transparent_42%),radial-gradient(ellipse_at_0%_90%,rgba(35,93,130,.14),transparent_40%)]" />
          <div className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8 sm:pb-20 sm:pt-12">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D6B46A]/30 bg-[#D6B46A]/[0.08] px-4 py-2 text-[10px] font-semibold uppercase tracking-[.2em] text-[#E8CC91]"><Building2 className="h-4 w-4" /> IFXTrades for business</div>
              <h1 className="mt-7 text-4xl font-semibold leading-[1.08] tracking-[-.045em] sm:text-6xl">A practical technology partner for <span className="font-serif font-normal italic text-[#D6B46A]">financial businesses.</span></h1>
              <p className="mt-7 max-w-2xl text-base leading-8 text-slate-300">Explore support for broker technology, partner operations, acquisition workflows and market education. Every engagement starts with a clear review of your requirements—not a promise of guaranteed trading volume or commercial outcomes.</p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <a href="#business-inquiry" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3.5 text-sm font-semibold text-[#101827] hover:bg-[#E8CC91]">Discuss a requirement <ArrowRight className="h-4 w-4" /></a>
                <Link to="/solutions" className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-5 py-3.5 text-sm font-semibold text-white hover:border-[#D6B46A]/60">Explore solutions <ArrowUpRight className="h-4 w-4" /></Link>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
          <div className="max-w-2xl"><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">Service areas</div><h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Support across the business workflow.</h2><p className="mt-4 text-sm leading-7 text-slate-400">Select a starting point. Scope, deliverables and commercial terms are confirmed during discovery.</p></div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {SERVICES.map(({icon:Icon,title,text}) => <article key={title} className="rounded-xl border border-white/10 bg-[#0B1727] p-6"><div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#D6B46A]/20 bg-[#D6B46A]/[0.08] text-[#E8CC91]"><Icon className="h-5 w-5" /></div><h3 className="mt-6 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-400">{text}</p></article>)}
          </div>
        </section>

        <section className="border-y border-white/10 bg-[#0A1524]">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
            <div className="max-w-2xl"><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">Engagement approach</div><h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">A clear process from first discussion to delivery.</h2></div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">{STEPS.map(([n,title,text]) => <article key={n} className="rounded-xl border border-white/10 bg-[#07101D] p-6"><div className="font-mono text-xs text-[#D6B46A]">{n}</div><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-400">{text}</p></article>)}</div>
            <div className="mt-8 flex items-start gap-3 rounded-xl border border-white/10 bg-[#07101D] p-5"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#D6B46A]" /><p className="text-xs leading-6 text-slate-400">IFXTrades provides technology, research and business support. We do not act as a broker, hold client funds, provide regulated investment advice or guarantee customer acquisition, deposits, trading volume or financial returns. Clients remain responsible for licensing, compliance and approvals in their jurisdictions.</p></div>
          </div>
        </section>

        <section id="business-inquiry" className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:py-24">
          <div><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#D6B46A]">Business inquiry</div><h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Tell us what your team is working on.</h2><p className="mt-4 text-sm leading-7 text-slate-400">Share your organization, operating region and the support you are exploring. The team can use this information to understand the request and determine next steps.</p><div className="mt-8 space-y-3 text-sm text-slate-300"><div className="flex items-center gap-3"><Globe2 className="h-4 w-4 text-[#D6B46A]" /> India, South Asia and international inquiries</div><div className="flex items-center gap-3"><CheckCircle2 className="h-4 w-4 text-[#D6B46A]" /> Scope and deliverables discussed before engagement</div></div></div>
          <div className="rounded-2xl border border-white/10 bg-[#0B1727] p-6 sm:p-8">
            {submitted ? <div className="py-10 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-[#D6B46A]" /><h3 className="mt-5 text-xl font-semibold">Inquiry submitted</h3><p className="mt-2 text-sm text-slate-400">Thank you. Your request has been sent to the IFXTrades team.</p></div> : <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-300">Your name<input required value={formData.name} onChange={e=>setFormData({...formData,name:e.target.value})} className="mt-2 w-full rounded-lg border border-white/10 bg-[#07101D] px-4 py-3 text-sm text-white outline-none focus:border-[#D6B46A]" placeholder="Name and role" /></label>
                <label className="block text-xs font-medium text-slate-300">Work email<input required type="email" value={formData.email} onChange={e=>setFormData({...formData,email:e.target.value})} className="mt-2 w-full rounded-lg border border-white/10 bg-[#07101D] px-4 py-3 text-sm text-white outline-none focus:border-[#D6B46A]" placeholder="name@company.com" /></label>
              </div>
              <label className="block text-xs font-medium text-slate-300">Company / brokerage<input required value={formData.brokerName} onChange={e=>setFormData({...formData,brokerName:e.target.value})} className="mt-2 w-full rounded-lg border border-white/10 bg-[#07101D] px-4 py-3 text-sm text-white outline-none focus:border-[#D6B46A]" placeholder="Organization name" /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-300">Area of interest<select value={formData.inquiryType} onChange={e=>setFormData({...formData,inquiryType:e.target.value})} className="mt-2 w-full rounded-lg border border-white/10 bg-[#07101D] px-4 py-3 text-sm text-white outline-none focus:border-[#D6B46A]"><option value="technology">Platform and technology</option><option value="partner-operations">Partner / IB operations</option><option value="acquisition">Acquisition workflows</option><option value="research">Research and education</option><option value="other">Other</option></select></label>
                <label className="block text-xs font-medium text-slate-300">Primary region<input value={formData.targetRegions} onChange={e=>setFormData({...formData,targetRegions:e.target.value})} className="mt-2 w-full rounded-lg border border-white/10 bg-[#07101D] px-4 py-3 text-sm text-white outline-none focus:border-[#D6B46A]" /></label>
              </div>
              <label className="block text-xs font-medium text-slate-300">Regulatory jurisdiction (optional)<input value={formData.licenseJurisdiction} onChange={e=>setFormData({...formData,licenseJurisdiction:e.target.value})} className="mt-2 w-full rounded-lg border border-white/10 bg-[#07101D] px-4 py-3 text-sm text-white outline-none focus:border-[#D6B46A]" placeholder="Specify jurisdiction, if relevant" /></label>
              <label className="block text-xs font-medium text-slate-300">What would you like to discuss?<textarea rows={4} value={formData.message} onChange={e=>setFormData({...formData,message:e.target.value})} className="mt-2 w-full rounded-lg border border-white/10 bg-[#07101D] px-4 py-3 text-sm text-white outline-none focus:border-[#D6B46A]" placeholder="Your requirements, current platform and intended outcome" /></label>
              {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
              <button type="submit" disabled={isSubmitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3.5 text-sm font-semibold text-[#101827] hover:bg-[#E8CC91] disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? "Submitting…" : "Send business inquiry"} <ArrowRight className="h-4 w-4" /></button>
              <p className="text-[11px] leading-5 text-slate-500">Please do not include passwords, account credentials or sensitive client information in this form.</p>
            </form>}
          </div>
        </section>
      </main>
    </>
  );
};

export default Brokers;
