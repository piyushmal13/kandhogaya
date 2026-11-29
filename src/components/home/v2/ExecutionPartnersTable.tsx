import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building, ExternalLink, Server } from "lucide-react";

interface PartnerListing {
  id: string;
  broker_name: string;
  ib_tracking_url?: string | null;
  display_order?: number;
}

function safeExternalUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export const ExecutionPartnersTable: React.FC = () => {
  const [partners, setPartners] = useState<PartnerListing[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPartners = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/config/public");
      if (!response.ok) throw new Error("Provider directory unavailable");
      const payload = await response.json();
      setPartners(Array.isArray(payload.partners) ? payload.partners : []);
    } catch {
      setPartners([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPartners();
  }, [fetchPartners]);

  return (
    <section className="py-24 bg-[#06080D] relative border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-12">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
            <Server className="w-3.5 h-3.5" />
            External provider directory
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] uppercase tracking-tight leading-tight">
            Independent Provider <br />
            <span className="italic font-serif text-[#D4AF37]">Directory.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed max-w-2xl mx-auto">
            Listings are informational only. They do not imply an IFXTrades partnership, endorsement, regulatory verification, execution-quality review, fee arrangement or rebate guarantee.
          </p>
        </div>

        <div className="rounded-3xl border border-[#D4AF37]/20 bg-[#0D121D] overflow-hidden shadow-2xl">
          {loading ? (
            <div className="py-14 text-center text-white/40 font-mono text-xs">Loading configured listings...</div>
          ) : partners.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2">
              <Building className="w-7 h-7 text-white/25 mx-auto" />
              <p className="text-sm font-bold text-white">No external providers configured</p>
              <p className="text-xs text-white/45">Provider listings will appear here after they are explicitly configured.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#06080D]/80 font-mono text-[10.5px] uppercase tracking-wider text-white/50">
                    <th className="py-5 px-6">Provider</th>
                    <th className="py-5 px-6">Listing basis</th>
                    <th className="py-5 px-6 text-right">External information</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {partners.map((partner) => {
                    const externalUrl = safeExternalUrl(partner.ib_tracking_url);
                    return (
                      <tr key={partner.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-5 px-6 font-bold text-[#F8FAFC]">{partner.broker_name}</td>
                        <td className="py-5 px-6 text-white/55">Configured third-party listing | Not an endorsement</td>
                        <td className="py-5 px-6 text-right">
                          {externalUrl ? (
                            <a
                              href={externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 text-[#D4AF37] hover:underline font-bold"
                            >
                              Visit external site <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-white/30">No website configured</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-5 bg-[#06080D]/90 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] font-mono text-white/40">
            <span>Verify legal entity, fees, jurisdiction and account terms with the provider.</span>
            <Link to="/marketplace" className="text-[#D4AF37] hover:underline font-bold">
              View provider directory &rarr;
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
