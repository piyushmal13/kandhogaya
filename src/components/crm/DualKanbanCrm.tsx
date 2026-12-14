import React, { useCallback, useEffect, useState } from "react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";
import { Plus, RefreshCw, Download, Building2, Users, BarChart3, ArrowRight, Loader2 } from "lucide-react";

interface RetailLeadCard {
  id: string;
  fullName: string;
  email: string;
  leadType: string;
  segment: string;
  stage: string;
  intentScore: number;
  sourceChannel?: string;
  createdAt?: string;
}

interface SponsorDealCard {
  id: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  category: string;
  stage: string;
  monthlyValueUsd: number;
  placementScope: string;
  nextAction?: string;
}

interface TelemetrySummary {
  totals: { impressions: number; clicks: number; conversions: number; ctr_pct: number };
  campaigns?: Array<{
    sponsor_slug: string;
    placement: string;
    impressions: number;
    clicks: number;
    conversions: number;
    ctr_pct: number;
  }>;
  events: any[];
  offload_active: boolean;
}

const RETAIL_STAGES = ["NEW", "QUALIFIED", "PROPOSAL", "PAYMENT_PENDING", "CONVERTED"];
const B2B_STAGES = ["DISCOVERY", "AUDITED", "CONTRACT_SENT", "LIVE_SPONSOR", "CHURNED"];

function adminHeaders() {
  return getAdminAuthHeaders();
}

export const DualKanbanCrm: React.FC = () => {
  const [board, setBoard] = useState<"retail" | "b2b">("b2b");
  const [retailLeads, setRetailLeads] = useState<RetailLeadCard[]>([]);
  const [b2bDeals, setB2bDeals] = useState<SponsorDealCard[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetrySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newDeal, setNewDeal] = useState({
    companyName: "",
    contactName: "",
    contactEmail: "",
    category: "broker",
    monthlyValueUsd: "1500",
    placementScope: "top_liquidity_bar",
  });
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [kanbanRes, telRes] = await Promise.all([
        fetch("/api/crm/kanban", { headers: adminHeaders() }),
        fetch("/api/ads/telemetry/summary", { headers: adminHeaders() }),
      ]);
      const kJson = await kanbanRes.json().catch(() => null);
      if (!kanbanRes.ok || !kJson?.success) {
        throw new Error(kJson?.error || `HTTP ${kanbanRes.status} loading Dual Kanban CRM.`);
      }
      setRetailLeads(kJson.data.retail_leads || []);
      setB2bDeals(kJson.data.b2b_deals || []);

      const tJson = await telRes.json().catch(() => null);
      if (telRes.ok && tJson?.success) {
        setTelemetry(tJson.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed loading Dual Kanban CRM telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const moveRetailStage = async (id: string, nextStage: string) => {
    const previous = retailLeads;
    setError(null);
    setRetailLeads((curr) => curr.map((l) => (l.id === id ? { ...l, stage: nextStage } : l)));
    try {
      const res = await fetch(`/api/crm/kanban/leads/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ stage: nextStage }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || `HTTP ${res.status} updating lead stage`);
      }
    } catch (err) {
      setRetailLeads(previous);
      setError(err instanceof Error ? err.message : "Failed moving lead stage.");
    }
  };

  const moveB2bStage = async (id: string, nextStage: string) => {
    const previous = b2bDeals;
    setError(null);
    setB2bDeals((curr) => curr.map((d) => (d.id === id ? { ...d, stage: nextStage } : d)));
    try {
      const res = await fetch(`/api/crm/kanban/deals/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ stage: nextStage }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || `HTTP ${res.status} updating deal stage`);
      }
    } catch (err) {
      setB2bDeals(previous);
      setError(err instanceof Error ? err.message : "Failed moving deal stage.");
    }
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/crm/kanban/deals", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({
          ...newDeal,
          monthlyValueUsd: Number(newDeal.monthlyValueUsd) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Unable to create B2B deal");
      } else {
        setNewDeal({
          companyName: "",
          contactName: "",
          contactEmail: "",
          category: "broker",
          monthlyValueUsd: "1500",
          placementScope: "top_liquidity_bar",
        });
        await loadData();
      }
    } catch {
      setError("Network failure creating B2B sponsorship deal.");
    } finally {
      setCreating(false);
    }
  };

  const exportCsvProof = () => {
    const events = telemetry?.events || [];
    const header = "timestamp,placement,sponsor_slug,event_type,utm_source\n";
    const rows = events
      .map((e) => `${e.createdAt},${e.placement},${e.sponsorSlug},${e.eventType},${e.utmSource || ""}`)
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ifx-ad-telemetry-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Ad Telemetry Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="font-mono text-[10px] uppercase text-slate-400">Ad Impressions</div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {telemetry?.totals.impressions ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="font-mono text-[10px] uppercase text-slate-400">Tracked Clicks</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#38BDF8] tabular-nums">
            {telemetry?.totals.clicks ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="font-mono text-[10px] uppercase text-slate-400">Blended CTR</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#D4AF37] tabular-nums">
            {telemetry?.totals.ctr_pct ?? 0}%
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4 flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase text-slate-400">Turso Offload</div>
            <div className="mt-1 font-mono text-xs font-bold text-emerald-400">
              {telemetry?.offload_active ? "ACTIVE (LIBSQL)" : "ENV PENDING"}
            </div>
          </div>
          <button
            type="button"
            onClick={exportCsvProof}
            title="Export Ad Proof-of-Delivery CSV"
            className="rounded-lg border border-white/15 p-2 text-slate-300 hover:border-[#D4AF37] hover:text-[#D4AF37]"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Per-Sponsor Placement ROI Matrix */}
      {telemetry?.campaigns && telemetry.campaigns.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4 space-y-3">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
            Verified Sponsor Campaign Performance (Per-Placement Viewability Proof)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-white/10 text-[10px] text-slate-400 uppercase">
                <tr>
                  <th className="py-2 pr-4">Sponsor</th>
                  <th className="py-2 pr-4">Placement</th>
                  <th className="py-2 pr-4">Impressions</th>
                  <th className="py-2 pr-4">Clicks</th>
                  <th className="py-2 text-right">Viewable CTR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {telemetry.campaigns.map((c, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-4 font-semibold text-white">{c.sponsor_slug}</td>
                    <td className="py-2 pr-4 text-[#38BDF8]">{c.placement}</td>
                    <td className="py-2 pr-4">{c.impressions}</td>
                    <td className="py-2 pr-4">{c.clicks}</td>
                    <td className="py-2 text-right text-[#D4AF37] font-bold">{c.ctr_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Board Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setBoard("b2b")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold uppercase ${
              board === "b2b"
                ? "bg-[#D4AF37] text-[#06080D]"
                : "border border-white/10 bg-[#0D121D] text-slate-300"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" /> B2B Broker Sponsorships ({b2bDeals.length})
          </button>
          <button
            type="button"
            onClick={() => setBoard("retail")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold uppercase ${
              board === "retail"
                ? "bg-[#D4AF37] text-[#06080D]"
                : "border border-white/10 bg-[#0D121D] text-slate-300"
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Retail Trader Leads ({retailLeads.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 font-mono text-[11px] text-slate-300 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Board
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* B2B Deal Composer */}
      {board === "b2b" && (
        <form onSubmit={handleCreateDeal} className="grid gap-3 rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-4 sm:grid-cols-6">
          <input
            required
            placeholder="Broker / Prop Firm *"
            value={newDeal.companyName}
            onChange={(e) => setNewDeal({ ...newDeal, companyName: e.target.value })}
            className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
          />
          <input
            required
            placeholder="Contact Person *"
            value={newDeal.contactName}
            onChange={(e) => setNewDeal({ ...newDeal, contactName: e.target.value })}
            className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
          />
          <input
            required
            type="email"
            placeholder="Partner Email *"
            value={newDeal.contactEmail}
            onChange={(e) => setNewDeal({ ...newDeal, contactEmail: e.target.value })}
            className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            placeholder="Monthly USD"
            value={newDeal.monthlyValueUsd}
            onChange={(e) => setNewDeal({ ...newDeal, monthlyValueUsd: e.target.value })}
            className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
          />
          <select
            value={newDeal.placementScope}
            onChange={(e) => setNewDeal({ ...newDeal, placementScope: e.target.value })}
            className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
          >
            <option value="top_liquidity_bar">top_liquidity_bar</option>
            <option value="journal_sidebar_card">journal_sidebar_card</option>
            <option value="blog_inline_sponsor">blog_inline_sponsor</option>
            <option value="verified_brokers_directory">verified_brokers_directory</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 font-mono text-xs font-bold uppercase text-[#06080D] hover:bg-[#E8CC91] disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Add Sponsor Deal
          </button>
        </form>
      )}

      {/* Kanban Columns */}
      {loading ? (
        <div className="py-12 text-center font-mono text-xs text-slate-400">Loading pipeline...</div>
      ) : board === "b2b" ? (
        <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-5">
          {B2B_STAGES.map((stage) => {
            const col = b2bDeals.filter((d) => d.stage === stage);
            const stageIdx = B2B_STAGES.indexOf(stage);
            const prevStage = stageIdx > 0 ? B2B_STAGES[stageIdx - 1] : null;
            const nextStage = stageIdx + 1 < B2B_STAGES.length ? B2B_STAGES[stageIdx + 1] : null;
            const stageVal = col.reduce((s, d) => s + (d.monthlyValueUsd || 0), 0);
            return (
              <div key={stage} className="rounded-xl border border-white/10 bg-[#0D121D] p-3.5 space-y-3 min-w-[220px]">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-mono text-[10px] font-bold text-[#D4AF37]">{stage}</span>
                  <span className="font-mono text-[10px] text-slate-400">${stageVal.toLocaleString()}/mo</span>
                </div>
                <div className="space-y-2.5">
                  {col.map((deal) => (
                    <div key={deal.id} className="rounded-lg border border-white/[0.08] bg-[#06080D] p-3 space-y-2">
                      <div className="text-xs font-semibold text-white">{deal.companyName}</div>
                      <div className="text-[11px] text-slate-400">{deal.contactEmail}</div>
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-emerald-400">${deal.monthlyValueUsd}/mo</span>
                        <span className="text-[#38BDF8] truncate max-w-[105px]">{deal.placementScope}</span>
                      </div>
                      <select
                        aria-label={`Move deal ${deal.companyName} to stage`}
                        value={deal.stage}
                        onChange={(e) => void moveB2bStage(deal.id, e.target.value)}
                        className="w-full rounded border border-white/15 bg-[#0D121D] px-2 py-1 font-mono text-[10px] text-slate-200 focus:border-[#D4AF37] focus:outline-none"
                      >
                        {B2B_STAGES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        {prevStage && (
                          <button
                            type="button"
                            onClick={() => void moveB2bStage(deal.id, prevStage)}
                            className="flex-1 rounded border border-white/10 py-1 font-mono text-[9px] uppercase text-slate-400 hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                          >
                            &larr; {prevStage.slice(0, 6)}
                          </button>
                        )}
                        {nextStage && (
                          <button
                            type="button"
                            onClick={() => void moveB2bStage(deal.id, nextStage)}
                            className="flex-1 rounded border border-white/10 py-1 font-mono text-[9px] uppercase text-slate-300 hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                          >
                            {nextStage.slice(0, 6)} &rarr;
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {col.length === 0 && <div className="py-4 text-center font-mono text-[10px] text-slate-600">Empty</div>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-5">
          {RETAIL_STAGES.map((stage) => {
            const col = retailLeads.filter((l) => l.stage === stage);
            const stageIdx = RETAIL_STAGES.indexOf(stage);
            const prevStage = stageIdx > 0 ? RETAIL_STAGES[stageIdx - 1] : null;
            const nextStage = stageIdx + 1 < RETAIL_STAGES.length ? RETAIL_STAGES[stageIdx + 1] : null;
            return (
              <div key={stage} className="rounded-xl border border-white/10 bg-[#0D121D] p-3.5 space-y-3 min-w-[220px]">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-mono text-[10px] font-bold text-[#38BDF8]">{stage}</span>
                  <span className="font-mono text-[10px] text-slate-400">{col.length}</span>
                </div>
                <div className="space-y-2.5">
                  {col.slice(0, 15).map((lead) => (
                    <div key={lead.id} className="rounded-lg border border-white/[0.08] bg-[#06080D] p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-white">{lead.fullName}</span>
                        <span className="shrink-0 rounded bg-[#D4AF37]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D4AF37]">
                          {lead.intentScore}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-400">{lead.email}</div>
                      <div className="font-mono text-[10px] text-slate-500">{lead.leadType}</div>
                      <select
                        aria-label={`Move lead ${lead.fullName} to stage`}
                        value={lead.stage}
                        onChange={(e) => void moveRetailStage(lead.id, e.target.value)}
                        className="w-full rounded border border-white/15 bg-[#0D121D] px-2 py-1 font-mono text-[10px] text-slate-200 focus:border-[#D4AF37] focus:outline-none"
                      >
                        {RETAIL_STAGES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        {prevStage && (
                          <button
                            type="button"
                            onClick={() => void moveRetailStage(lead.id, prevStage)}
                            className="flex-1 rounded border border-white/10 py-1 font-mono text-[9px] uppercase text-slate-400 hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                          >
                            &larr; {prevStage.slice(0, 6)}
                          </button>
                        )}
                        {nextStage && (
                          <button
                            type="button"
                            onClick={() => void moveRetailStage(lead.id, nextStage)}
                            className="flex-1 rounded border border-white/10 py-1 font-mono text-[9px] uppercase text-slate-300 hover:border-[#D4AF37] hover:text-[#D4AF37] cursor-pointer"
                          >
                            {nextStage.slice(0, 6)} &rarr;
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {col.length === 0 && <div className="py-4 text-center font-mono text-[10px] text-slate-600">Empty</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
