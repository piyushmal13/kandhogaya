import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BarChart3, Cpu, Network, ShieldCheck, Users } from "lucide-react";

interface ServicePillar {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  to: string;
  ctaText: string;
  specs: string[];
  telemetryBadge: string;
}

const PILLARS: ServicePillar[] = [
  {
    id: "acquisition",
    title: "Acquisition systems",
    subtitle: "High-volume conversion & attribution journeys",
    description: "Institutional landing journeys, zero-latency lead capture, verified attribution tracking (?ref=, ?campaign=), and real-time conversion reporting.",
    to: "/brokers",
    ctaText: "Explore broker acquisition",
    specs: ["Sub-100ms capture latency", "Deterministic attribution", "CRM & webhook orchestration"],
    telemetryBadge: "B2B BROKER GROWTH",
  },
  {
    id: "partner-ops",
    title: "Partner & IB operations",
    subtitle: "Enterprise IB network & volume rebate architecture",
    description: "Multi-tier IB onboarding, automated volume rebate structures, real-time partner tracking portals, and compliance-verified reconciliation.",
    to: "/partners",
    ctaText: "Partner & IB infrastructure",
    specs: ["Automated rebate tiers", "Master IB hierarchy", "Transparent audit trail"],
    telemetryBadge: "ENTERPRISE NETWORK",
  },
  {
    id: "integration",
    title: "Platform integration support",
    subtitle: "MT4/MT5 server-side bridges & FIX protocol routing",
    description: "Workflow scoping, MT4/MT5 server-side bridge gateways, FIX 4.4 order routing, REST/WebSocket APIs, and liquidity infrastructure scoping.",
    to: "/solutions/bridge",
    ctaText: "Scoping & API integration",
    specs: ["Sub-10ms bridge execution", "Cloudflare + Render API parity", "Zero-custody IPC sockets"],
    telemetryBadge: "INFRASTRUCTURE & APIS",
  },
];

export const BusinessServicesPillars: React.FC = () => {
  return (
    <section id="business-services" className="relative border-b border-white/[0.08] bg-[#06080D] py-20 lg:py-28">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* Section Header */}
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
            02 / BUSINESS SERVICES
          </div>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
            For brokers and financial businesses.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-400">
            Platform workflows, partner operations, acquisition journeys and market education.
          </p>
        </div>

        {/* 3 Elevated Institutional Bento Columns matching Figma layout */}
        <div className="mt-14 grid gap-8 lg:grid-cols-3">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.id}
              className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D121D] p-8 shadow-xl transition-all duration-300 hover:border-[#D4AF37]/50 hover:bg-[#111726]"
            >
              <div>
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    {pillar.telemetryBadge}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                </div>

                <h3 className="mt-6 text-2xl font-semibold text-white group-hover:text-[#D4AF37] transition-colors">
                  {pillar.title}
                </h3>
                <div className="mt-1 font-mono text-xs text-slate-400">
                  {pillar.subtitle}
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-400">
                  {pillar.description}
                </p>

                {/* Specs List */}
                <div className="mt-6 space-y-2.5 border-t border-white/5 pt-5 font-mono text-xs text-slate-300">
                  {pillar.specs.map((spec) => (
                    <div key={spec} className="flex items-center gap-2">
                      <span className="h-1 w-1 rounded-full bg-[#D4AF37]" />
                      <span>{spec}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Link */}
              <div className="mt-8 border-t border-white/10 pt-5">
                <Link
                  to={pillar.to}
                  className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] group-hover:text-white transition-colors"
                >
                  <span>{pillar.ctaText}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
