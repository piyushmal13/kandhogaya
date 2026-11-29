import React, { useCallback, useEffect, useState } from "react";
import { Flame, Loader2, RefreshCw, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";

interface IntakeRow {
  id: string;
  email: string;
  full_name: string | null;
  phone_or_telegram: string | null;
  lead_type: string;
  segment: string;
  source_channel: string;
  campaign_slug: string | null;
  sponsor_id: string | null;
  intent_score: number;
  intent_tier: "hot" | "warm" | "cold";
  intent_reasons: string[] | null;
  status: "new" | "reviewing" | "promoted" | "discarded";
  submission_count: number;
  first_seen_at: string;
  last_seen_at: string;
  promoted_contact_id: string | null;
}

type TierFilter = "all" | "hot" | "warm" | "cold";

const TIER_STYLES: Record<IntakeRow["intent_tier"], string> = {
  hot: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  warm: "bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30",
  cold: "bg-white/[0.04] text-slate-400 border-white/10",
};

const STATUS_STYLES: Record<IntakeRow["status"], string> = {
  new: "text-[#38BDF8]",
  reviewing: "text-amber-300",
  promoted: "text-emerald-400",
  discarded: "text-slate-500",
};

function formatWhen(value: string): string {
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return "—";
  const minutes = Math.floor((Date.now() - ts) / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return new Date(ts).toLocaleDateString();
}

export function IntakeQueue() {
  const [rows, setRows] = useState<IntakeRow[]>([]);
  const [tier, setTier] = useState<TierFilter>("all");
  const [showClosed, setShowClosed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v2/intake?limit=200", { headers: getAdminAuthHeaders() });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Intake queue unavailable.");
      }
      setRows(Array.isArray(json.data) ? (json.data as IntakeRow[]) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Intake queue unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const promote = async (row: IntakeRow) => {
    setBusyId(row.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v2/intake/${encodeURIComponent(row.id)}/promote`, {
        method: "POST",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Promotion failed.");
      }
      setNotice(`${row.email} added to the CRM pipeline.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Promotion failed.");
    } finally {
      setBusyId(null);
    }
  };

  const discard = async (row: IntakeRow) => {
    const reason = window.prompt(`Reason for discarding ${row.email}? (optional)`);
    if (reason === null) return;
    setBusyId(row.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v2/intake/${encodeURIComponent(row.id)}/discard`, {
        method: "POST",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ reason: reason.trim() || null }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Discard failed.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Discard failed.");
    } finally {
      setBusyId(null);
    }
  };

  const visible = rows
    .filter((row) => (showClosed ? true : row.status === "new" || row.status === "reviewing"))
    .filter((row) => tier === "all" || row.intent_tier === tier);

  const hotCount = rows.filter((row) => row.intent_tier === "hot" && row.status === "new").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "hot", "warm", "cold"] as TierFilter[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTier(value)}
            className={`px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              tier === value
                ? "bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37]"
                : "bg-[#0D121D] border-white/10 text-white/50 hover:text-white/80"
            }`}
          >
            {value === "all" ? "All intake" : value}
            {value === "hot" && hotCount > 0 ? ` · ${hotCount}` : ""}
          </button>
        ))}

        <label className="ml-auto flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-white/40">
          <input
            type="checkbox"
            checked={showClosed}
            onChange={(event) => setShowClosed(event.target.checked)}
            className="accent-[#D4AF37]"
          />
          Show promoted / discarded
        </label>

        <button
          type="button"
          onClick={() => void load()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D121D] border border-white/10 text-[10px] font-mono uppercase tracking-wider text-white/50 hover:text-white/90 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0D121D]">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-white/[0.06]">
              {["Lead", "Intent", "Type / Source", "Seen", "Status", ""].map((label) => (
                <th
                  key={label}
                  className="px-4 py-3 text-left text-[10px] font-mono uppercase tracking-wider text-white/40"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {visible.map((row) => (
              <tr key={row.id} className="hover:bg-white/[0.01] align-top">
                <td className="px-4 py-3">
                  <div className="font-semibold text-[#F8FAFC]">{row.full_name || "Unnamed visitor"}</div>
                  <div className="font-mono text-[11px] text-white/50">{row.email}</div>
                  {row.phone_or_telegram && (
                    <div className="font-mono text-[11px] text-[#38BDF8]">{row.phone_or_telegram}</div>
                  )}
                  {row.submission_count > 1 && (
                    <div className="mt-1 inline-block rounded border border-[#D4AF37]/30 px-1.5 py-0.5 text-[9px] font-mono text-[#D4AF37]">
                      {row.submission_count} submissions
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${TIER_STYLES[row.intent_tier]}`}
                  >
                    {row.intent_tier === "hot" && <Flame className="w-3 h-3" />}
                    {row.intent_tier} · {row.intent_score}
                  </span>
                  {Array.isArray(row.intent_reasons) && row.intent_reasons.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5 text-[10px] text-white/40">
                      {row.intent_reasons.slice(0, 3).map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-4 py-3 text-[11px] text-white/60">
                  <div className="font-mono">{row.lead_type}</div>
                  <div className="text-white/40">
                    {row.source_channel}
                    {row.campaign_slug ? ` · ${row.campaign_slug}` : ""}
                  </div>
                  {row.sponsor_id && <div className="text-[#38BDF8]">sponsor: {row.sponsor_id}</div>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-white/50">
                  {formatWhen(row.last_seen_at)}
                </td>
                <td className={`px-4 py-3 text-[10px] font-mono uppercase tracking-wider ${STATUS_STYLES[row.status]}`}>
                  {row.status}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    {row.status !== "promoted" && row.status !== "discarded" && (
                      <>
                        <button
                          type="button"
                          onClick={() => void promote(row)}
                          disabled={busyId === row.id}
                          title="Add to CRM pipeline"
                          className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          {busyId === row.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <UserPlus className="w-3 h-3" />
                          )}
                          Promote
                        </button>
                        <button
                          type="button"
                          onClick={() => void discard(row)}
                          disabled={busyId === row.id}
                          title="Discard"
                          className="rounded-lg border border-white/10 p-1.5 text-slate-500 hover:text-rose-300 hover:border-rose-500/30 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {row.status === "promoted" && row.promoted_contact_id && (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" /> In pipeline
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-white/40">
                  No intake records in this view.
                </td>
              </tr>
            )}
            {loading && visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-white/40">
                  <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin text-[#D4AF37]" /> Loading intake queue…
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
