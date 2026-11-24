import React from "react";
import { Activity, Globe, Lock, ShieldCheck, Terminal, Zap } from "lucide-react";

interface NodeData {
  city: string;
  country: string;
  role: string;
  status: "ACTIVE" | "LOW_LATENCY";
  ping: string;
}

const NODES: NodeData[] = [
  { city: "Dubai", country: "UAE", role: "DIFC Technology & Regional Desk", status: "ACTIVE", ping: "4.2ms" },
  { city: "London", country: "UK", role: "Canary Wharf Telemetry Hub", status: "LOW_LATENCY", ping: "1.8ms" },
  { city: "Bangkok", country: "Thailand", role: "APAC Operations Node", status: "ACTIVE", ping: "8.1ms" },
  { city: "Singapore", country: "Singapore", role: "Marina Bay Liquidity Gateway", status: "LOW_LATENCY", ping: "2.4ms" },
];

export const GlobalOperationsMatrix: React.FC = () => {
  return (
    <section className="relative border-b border-white/[0.08] bg-[#06080D] py-16 lg:py-20">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* Footprint Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Globe className="h-4 w-4 text-[#D4AF37]" />
            <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              INSTITUTIONAL OPERATIONS MATRIX
            </span>
          </div>
          <div className="font-mono text-xs text-slate-400">
            Dubai • Bangkok • London • Singapore | Est. 2018
          </div>
        </div>

        {/* 4 Global Desk Nodes */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {NODES.map((node) => (
            <div
              key={node.city}
              className="rounded-xl border border-white/10 bg-[#0D121D] p-5 shadow-lg transition hover:border-[#D4AF37]/40"
            >
              <div className="flex items-center justify-between">
                <div className="font-mono text-sm font-bold text-white">{node.city}</div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#10B981]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                  <span>{node.ping}</span>
                </div>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">{node.country}</div>
              <div className="mt-4 border-t border-white/5 pt-3 text-xs leading-5 text-slate-300">
                {node.role}
              </div>
            </div>
          ))}
        </div>

        {/* Operational Guardrails Bar */}
        <div className="mt-8 grid gap-4 rounded-xl border border-white/10 bg-[#090D15] p-6 md:grid-cols-3">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 shrink-0 text-[#D4AF37]" />
            <div>
              <div className="font-mono text-xs font-bold uppercase text-white">Zero-Custody Architecture</div>
              <div className="mt-1 text-xs text-slate-400">Client funds never held or accepted. Complete segregation.</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Zap className="h-5 w-5 shrink-0 text-[#38BDF8]" />
            <div>
              <div className="font-mono text-xs font-bold uppercase text-white">Sub-10ms Bridge Execution</div>
              <div className="mt-1 text-xs text-slate-400">Direct FIX 4.4 gateway sockets with microsecond logging.</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#10B981]" />
            <div>
              <div className="font-mono text-xs font-bold uppercase text-white">25+ Canonical Wires</div>
              <div className="mt-1 text-xs text-slate-400">Independent multi-source verified intelligence desk.</div>
            </div>
          </div>
        </div>

        {/* Permanent Compliance Disclaimer */}
        <div className="mt-8 rounded-xl border border-white/5 bg-[#080B11] p-5 text-center text-xs leading-6 text-slate-400">
          <strong className="text-slate-300">Compliance Notice:</strong>{" "}
          IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer.
        </div>
      </div>
    </section>
  );
};
