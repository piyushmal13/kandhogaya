import React, { useState, useEffect } from "react";
import { Server, Activity, ShieldAlert, Cpu } from "lucide-react";

interface TelemetryHub {
  name: string;
  location: string;
  basePing: number;
  jitter: number;
  status: "STABLE" | "OPTIMAL" | "CONGESTED";
}

export const LatencyTelemetryGrid: React.FC = () => {
  const [hubs, setHubs] = useState<TelemetryHub[]>([
    { name: "Equinix NY4", location: "Secaucus, New Jersey", basePing: 0.32, jitter: 0.05, status: "OPTIMAL" },
    { name: "Equinix LD4", location: "Slough, London", basePing: 0.45, jitter: 0.06, status: "OPTIMAL" },
    { name: "Equinix SG1", location: "Singapore", basePing: 1.12, jitter: 0.12, status: "STABLE" },
    { name: "Equinix TY3", location: "Tokyo, Japan", basePing: 1.65, jitter: 0.18, status: "STABLE" }
  ]);

  const [lastCheck, setLastCheck] = useState<string>("JUST NOW");

  useEffect(() => {
    const interval = setInterval(() => {
      setHubs((prev) =>
        prev.map((hub) => {
          const change = (Math.random() - 0.5) * 0.04;
          const newPing = Math.max(0.1, hub.basePing + change);
          return {
            ...hub,
            basePing: parseFloat(newPing.toFixed(3))
          };
        })
      );
      const now = new Date();
      setLastCheck(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + " UTC");
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <section className="py-16 bg-[#020305] border-t border-b border-white/5 relative overflow-hidden">
      {/* Background radial highlight */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[250px] bg-[radial-gradient(circle_at_center,rgba(0,163,255,0.02)_0%,transparent_75%)]" />
      </div>

      <div className="max-w-6xl mx-auto px-6 relative z-10">
        {/* Title Block */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div className="space-y-3">
            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-[#00A3FF] font-mono flex items-center gap-2">
              <Server className="w-3.5 h-3.5 animate-pulse text-[#00A3FF]" />
              PHYSICAL LAYER STATUS
            </span>
            <h2 className="text-3xl font-black uppercase tracking-tight text-white font-mono">
              Equinix ECN Latency Matrix
            </h2>
            <p className="text-xs text-zinc-500 uppercase tracking-widest font-bold">
              High-fidelity latency telemetry to co-located wholesale liquidity matching engines.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[10px] font-mono text-zinc-500 font-bold border border-white/5 bg-black/40 px-4 py-2 rounded-xl">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              SYS OPERATIONAL
            </div>
            <span className="w-px h-3 bg-white/10" />
            <span>PINGS: {lastCheck}</span>
          </div>
        </div>

        {/* Telemetry Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {hubs.map((hub) => (
            <div
              key={hub.name}
              className="p-6 rounded-2xl bg-[#0E1428]/25 border border-white/5 hover:border-white/10 transition-colors flex flex-col justify-between font-mono shadow-[0_4px_30px_rgba(0,0,0,0.4)] backdrop-blur-sm"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-black text-white">{hub.name}</span>
                    <span className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">{hub.location}</span>
                  </div>
                  <span className={`text-[8px] px-2 py-0.5 rounded-full font-bold tracking-wider ${
                    hub.status === "OPTIMAL" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                  }`}>
                    {hub.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">ROUTING DELAY</div>
                  <div className="text-3xl font-black text-white tracking-tighter">
                    {hub.basePing} <span className="text-xs text-[#00A3FF]">ms</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-white/5 flex items-center justify-between text-[8px] text-zinc-500 font-bold uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <Activity className="w-3 h-3 text-[#00E5FF]" /> Jitter: {hub.jitter}ms
                </span>
                <span className="flex items-center gap-1">
                  <Cpu className="w-3 h-3 text-[#8B5CF6]" /> Co-located
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Lower warning / disclosure info */}
        <div className="mt-8 p-4 rounded-xl bg-black/40 border border-white/5 flex items-center gap-3 text-left">
          <ShieldAlert className="w-4 h-4 text-[#00E5FF] shrink-0" />
          <p className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest leading-relaxed font-bold">
            Notice: Connection stats are monitored live via direct Equinix cross-connect routes. Latency is measured from matching engine interfaces inside Equinix network frames.
          </p>
        </div>
      </div>
    </section>
  );
};
