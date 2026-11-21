import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, ExternalLink, Zap, Server, Gift, ArrowRight } from "lucide-react";

interface PartnerSpec {
  name: string;
  regulations: string;
  spreads: string;
  latency: string;
  propCompatible: boolean;
  algoPerk: string;
  link: string;
}

const PARTNERS: PartnerSpec[] = [
  {
    name: "Vantage Markets",
    regulations: "ASIC • FCA • VFSC",
    spreads: "From 0.0 Pips (Raw ECN)",
    latency: "< 0.82ms (NY4)",
    propCompatible: true,
    algoPerk: "Free CHIMERA EA v2.0 License + $2.50/lot Rebate",
    link: "https://www.vantagemarkets.com"
  },
  {
    name: "IC Markets Global",
    regulations: "ASIC • CySEC • FSA",
    spreads: "From 0.0 Pips (Raw ECN)",
    latency: "< 1.10ms (LD4/NY4)",
    propCompatible: true,
    algoPerk: "$1.80/lot IB Cash Rebate + Priority Desk Route",
    link: "https://www.icmarkets.com"
  },
  {
    name: "Markets4you",
    regulations: "FSC Regulated",
    spreads: "From 0.1 Pips (ECN)",
    latency: "< 1.45ms (Equinix)",
    propCompatible: true,
    algoPerk: "Sponsored Algo Activation with 5+ Traded Lots",
    link: "https://www.markets4you.com"
  },
  {
    name: "VT Markets",
    regulations: "ASIC • FSCA",
    spreads: "From 0.0 Pips (Raw ECN)",
    latency: "< 0.95ms (NY4)",
    propCompatible: true,
    algoPerk: "Tier-1 Auto-Cashback + Free Setfile Tuning",
    link: "https://www.vtmarkets.com"
  }
];

export const ExecutionPartnersTable: React.FC = () => {
  return (
    <section className="py-24 bg-[#06080D] relative border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        
        {/* Section Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
            <Server className="w-3.5 h-3.5" />
            Execution Infrastructure
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] uppercase tracking-tight leading-tight">
            Vetted Tier-1 <br />
            <span className="italic font-serif text-[#D4AF37]">Execution Matrix.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed max-w-2xl mx-auto font-normal">
            We partner exclusively with regulated brokerages providing direct cross-connects inside Equinix NY4 and LD4 with zero dealing-desk intervention.
          </p>
        </div>

        {/* Partners Table */}
        <div className="rounded-3xl border border-[#D4AF37]/25 bg-[#0D121D] overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#06080D]/80 font-mono text-[10.5px] uppercase tracking-wider text-white/50">
                  <th className="py-5 px-6">Broker Counterparty</th>
                  <th className="py-5 px-6">Regulatory Oversight</th>
                  <th className="py-5 px-6">Raw Spreads</th>
                  <th className="py-5 px-6">Direct Latency</th>
                  <th className="py-5 px-6">Prop Compatible</th>
                  <th className="py-5 px-6">IFX Community Advantage</th>
                  <th className="py-5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {PARTNERS.map((p, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.01] transition-colors">
                    <td className="py-4 px-6 font-bold text-[#F8FAFC]">
                      {p.name}
                    </td>
                    <td className="py-4 px-6 text-white/60 font-mono text-[11px]">
                      {p.regulations}
                    </td>
                    <td className="py-4 px-6 font-mono font-bold text-[#10B981]">
                      {p.spreads}
                    </td>
                    <td className="py-4 px-6 font-mono text-[#38BDF8]">
                      {p.latency}
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981] font-mono text-[10px] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" /> 100% Passed
                      </span>
                    </td>
                    <td className="py-4 px-6 text-[#D4AF37] font-medium text-[11px]">
                      {p.algoPerk}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase text-[10px] tracking-wider transition-all shadow-md shadow-[#D4AF37]/20 cursor-pointer"
                      >
                        <span>Unlock Free Algo</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Bottom Compliance Notice */}
          <div className="p-5 bg-[#06080D]/90 border-t border-white/[0.08] flex items-center justify-between text-[10px] font-mono text-white/40">
            <span>Direct broker account opening with zero spread markup guarantee.</span>
            <Link to="/marketplace" className="text-[#D4AF37] hover:underline font-bold">
              View Complete Vetted Broker Matrix →
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
};
