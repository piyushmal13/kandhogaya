import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Network, ShieldCheck, Users } from "lucide-react";

const SERVICES = [
  {
    icon: Network,
    eyebrow: "Acquisition & operations",
    title: "Broker growth journeys",
    description: "Plan clearer acquisition journeys, enquiry capture and attribution workflows for broker-facing businesses.",
    points: ["Landing-page and funnel planning", "Lead capture and attribution", "CRM workflow scoping"],
    to: "/brokers",
    action: "Explore broker services",
  },
  {
    icon: Users,
    eyebrow: "Partner operations",
    title: "Partner and IB workflows",
    description: "Structure partner onboarding, relationship management and operational reporting around your business requirements.",
    points: ["Partner onboarding flows", "IB relationship structure", "Activity and follow-up workflows"],
    to: "/partners",
    action: "Explore partnerships",
  },
  {
    icon: ShieldCheck,
    eyebrow: "Technology integration",
    title: "Platform integration support",
    description: "Scope the technical work around trading platforms, reporting interfaces and business systems before implementation.",
    points: ["MT4 / MT5 integration scoping", "API and data-flow planning", "Implementation requirements"],
    to: "/solutions",
    action: "Explore technology solutions",
  },
];

export const BusinessServicesPillars: React.FC = () => (
  <section id="business-services" className="border-b border-white/[0.08] bg-[#090D13] py-16 sm:py-20">
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
      <div className="max-w-2xl">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">For brokers and businesses</div>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Technology and workflows for the business behind the trade.</h2>
        <p className="mt-3 text-sm leading-7 text-slate-400">Start with a clearly scoped requirement. Services, integrations and delivery are agreed around the project—not assumed from a marketing claim.</p>
      </div>

      <div className="mt-9 grid gap-4 lg:grid-cols-3">
        {SERVICES.map((service) => {
          const Icon = service.icon;
          return (
            <article key={service.title} className="flex flex-col rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D6B46A]/10 text-[#D6B46A]"><Icon className="h-5 w-5" /></div>
              <div className="mt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{service.eyebrow}</div>
              <h3 className="mt-2 text-xl font-semibold text-white">{service.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">{service.description}</p>
              <ul className="mt-5 space-y-2 border-t border-white/[0.08] pt-5">
                {service.points.map((point) => <li key={point} className="flex gap-2 text-xs leading-5 text-slate-300"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#D6B46A]" />{point}</li>)}
              </ul>
              <Link to={service.to} className="mt-7 inline-flex items-center gap-2 border-t border-white/[0.08] pt-4 text-sm font-semibold text-[#D6B46A] transition hover:text-white">{service.action}<ArrowUpRight className="h-4 w-4" /></Link>
            </article>
          );
        })}
      </div>
    </div>
  </section>
);

export default BusinessServicesPillars;
