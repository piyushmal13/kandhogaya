import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck, ExternalLink, Server, RefreshCw, Loader2,
  Zap, TrendingUp, Award
} from "lucide-react";

interface Partner {
  id: string;
  broker_name: string;
  regulation_tier: string;
  min_spread: string;
  avg_latency: string;
  rebate_per_lot: number;
  prop_compatible: boolean;
  ib_tracking_url: string;
  display_order: number;
}

const STATIC_FALLBACK: Partner[] = [
  {
    id: "s1", broker_name: "Vantage Markets", regulation_tier: "ASIC • FCA • VFSC",
    min_spread: "0.0 Pips", avg_latency: "<0.9ms", rebate_per_lot: 7.0,
    prop_compatible: true, ib_tracking_url: "https://www.vantagemarkets.com", display_order: 1,
  },
  {
    id: "s2", broker_name: "IC Markets Global", regulation_tier: "ASIC • CySEC • FSA",
    min_spread: "0.0 Pips", avg_latency: "<1.1ms", rebate_per_lot: 6.5,
    prop_compatible: true, ib_tracking_url: "https://www.icmarkets.com", display_order: 2,
  },
  {
    id: "s3", broker_name: "FXTM Liquidity Prime", regulation_tier: "FCA • FSC",
    min_spread: "0.1 Pips", avg_latency: "<1.4ms", rebate_per_lot: 6.0,
    prop_compatible: true, ib_tracking_url: "https://www.forextime.com", display_order: 3,
  },
];

export const ExecutionPartnersTable: React.FC = () => {
  const [partners, setPartners] = useState<Partner[]>(STATIC_FALLBACK);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<"live" | "fallback">("fallback");

  const fetchPartners = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/config/public");
      if (!res.ok) throw new Error("API unavailable");
      const json = await res.json();
      if (json.partners && json.partners.length > 0) {
        setPartners(json.partners);
        setSource(json.meta?.source === "supabase" ? "live" : "fallback");
      }
    } catch {
      // silent — keep static fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPartners(); }, [fetchPartners]);

  return (
    <section className="py-24 bg-[#06080D] relative border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">

        {/* Section Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
            <Server className="w-3.5 h-3.5" />
            Execution Infrastructure
            {source === "live" && (
              <span className="ml-1 w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
            )}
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
                  <th className="py-5 px-6">IFX Rebate / Lot</th>
                  <th className="py-5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {loading && partners.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-white/40 font-mono text-xs">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Loading partners…
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => (
                    <tr key={p.id} className="hover:bg-white/[0.01] transition-colors">
                      <td className="py-4 px-6 font-bold text-[#F8FAFC]">{p.broker_name}</td>
                      <td className="py-4 px-6 text-white/60 font-mono text-[11px]">{p.regulation_tier}</td>
                      <td className="py-4 px-6 font-mono font-bold text-[#10B981]">{p.min_spread}</td>
                      <td className="py-4 px-6 font-mono text-[#38BDF8]">{p.avg_latency}</td>
                      <td className="py-4 px-6">
                        {p.prop_compatible ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981] font-mono text-[10px] font-bold">
                            <ShieldCheck className="w-3.5 h-3.5" /> Passed
                          </span>
                        ) : (
                          <span className="text-white/30 font-mono text-[10px]">—</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center gap-1 text-[#D4AF37] font-mono font-bold text-[11px]">
                          <Award className="w-3 h-3" />
                          ${p.rebate_per_lot.toFixed(2)} / lot
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <a
                          href={p.ib_tracking_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase text-[10px] tracking-wider transition-all shadow-md shadow-[#D4AF37]/20 cursor-pointer"
                        >
                          <span>Unlock Free Algo</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="p-5 bg-[#06080D]/90 border-t border-white/[0.08] flex items-center justify-between text-[10px] font-mono text-white/40">
            <span>Direct broker account opening · Zero spread markup guarantee.</span>
            <Link to="/marketplace" className="text-[#D4AF37] hover:underline font-bold">
              View Complete Vetted Broker Matrix →
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
};
