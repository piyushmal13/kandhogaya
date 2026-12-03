import React from "react";
import { Server, Activity, ShieldAlert, ShieldCheck } from "lucide-react";

interface ArchitectureModule {
  name: string;
  layer: string;
  metric: string;
  guardrail: string;
  status: "VERIFIED" | "ACTIVE";
}

const ARCHITECTURE_MODULES: readonly ArchitectureModule[] = [
  {
    name: "Named-Pipe Token Bridge",
    layer: "Zero-Custody IPC",
    metric: "SHA-256",
    guardrail: "No master password storage",
    status: "VERIFIED",
  },
  {
    name: "Spread Ceiling Guard",
    layer: "Pre-Trade Filter",
    metric: "<= 1.8 pip",
    guardrail: "Blocks thin-book spikes",
    status: "ACTIVE",
  },
  {
    name: "Macro Release Kill-Switch",
    layer: "Calendar Sync",
    metric: "T-5 / T+5m",
    guardrail: "Pauses high-impact entries",
    status: "ACTIVE",
  },
  {
    name: "Drawdown Cutoff Monitor",
    layer: "Equity Governance",
    metric: "<= 4.5% Cap",
    guardrail: "Prop-safe circuit breaker",
    status: "VERIFIED",
  },
];

export const LatencyTelemetryGrid: React.FC = () => {
  return (
    <section className="py-16 bg-[#06080D] border-t border-b border-white/5 relative overflow-hidden">
      <div className="max-w-6xl mx-auto px-6 relative z-10">
        {/* Title Block */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div className="space-y-3">
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#D4AF37] font-mono flex items-center gap-2">
              <Server className="w-3.5 h-3.5 text-[#D4AF37]" />
              NON-CUSTODIAL ARCHITECTURE
            </span>
            <h2 className="text-3xl font-black uppercase tracking-tight text-[#F8FAFC] font-mono">
              IPC Bridge &amp; Execution Guardrails
            </h2>
            <p className="text-xs text-[#CBD5E1] uppercase tracking-wider font-semibold">
              Deterministic pre-trade risk controls and local token routing with zero fund custody.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-[#CBD5E1] font-bold border border-white/10 bg-[#0D121D] px-4 py-2 rounded-xl">
            <span className="inline-block h-2 w-2 rounded-full bg-[#10B981]" />
            <span>ZERO-CUSTODY IPC PROTOCOL</span>
          </div>
        </div>

        {/* Architecture Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ARCHITECTURE_MODULES.map((mod) => (
            <div
              key={mod.name}
              className="p-5 rounded-2xl bg-[#0D121D] border border-[#D4AF37]/25 hover:border-[#D4AF37]/45 transition-colors flex flex-col justify-between font-mono shadow-xl"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-[#F8FAFC]">{mod.name}</span>
                    <span className="text-[10px] text-[#CBD5E1] uppercase tracking-wider mt-0.5">{mod.layer}</span>
                  </div>
                  <span className="text-[9px] px-2 py-0.5 rounded-full font-bold tracking-wider bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/25">
                    {mod.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] text-[#94A3B8] font-bold uppercase tracking-wider">GATE SPECIFICATION</div>
                  <div className="text-2xl font-black text-[#D4AF37] tracking-tight">
                    {mod.metric}
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between text-[10px] text-[#CBD5E1]">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-[#38BDF8]" /> {mod.guardrail}
                </span>
                <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              </div>
            </div>
          ))}
        </div>

        {/* Lower disclosure info */}
        <div className="mt-8 p-4 rounded-xl bg-[#0D121D] border border-white/10 flex items-center gap-3 text-left">
          <ShieldAlert className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <p className="text-[11px] font-mono text-[#CBD5E1] leading-relaxed">
            IFXTrades operates strictly as a financial technology and research platform. Client terminal bridges execute locally without password custody or order intermediation.
          </p>
        </div>
      </div>
    </section>
  );
};
