import React, { useCallback, useEffect, useState } from "react";
import { ExternalLink, RefreshCw, ShieldCheck, ShieldX } from "lucide-react";

type Publisher = {
  id: string; name: string; slug: string; tier: number; category: string; country: string;
  website_url: string; feed_url: string; allowed_usage: string; attribution_text: string; status: string;
};
const adminRequest = async (path: string, init?: RequestInit) => {
  const key = sessionStorage.getItem("ifx_admin_key") || "";
  const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", "x-admin-key": key, ...(init?.headers || {}) } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
};

export const PublisherReviewManager: React.FC = () => {
  const [items, setItems] = useState<Publisher[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await adminRequest("/api/admin/manage/publishers/review"); setItems(Array.isArray(result.data) ? result.data : []); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load publisher review queue."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const update = (id: string, key: "allowed_usage" | "attribution_text", value: string) => setItems(current => current.map(item => item.id === id ? { ...item, [key]: value } : item));
  const review = async (item: Publisher, action: "approve" | "reject" | "suspend") => {
    setBusyId(item.id); setError(""); setNotice("");
    try {
      await adminRequest(`/api/admin/manage/publishers/${encodeURIComponent(item.id)}/review`, { method: "PATCH", body: JSON.stringify({ action, allowed_usage: item.allowed_usage, attribution_text: item.attribution_text }) });
      setItems(current => current.filter(row => row.id !== item.id));
      setNotice(action === "approve" ? `${item.name} approved for editorial intake.` : `${item.name} marked ${action}ed.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Publisher review failed."); }
    finally { setBusyId(null); }
  };
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-base font-semibold text-white">Publisher & usage-rights review</h2><p className="mt-1 text-xs text-slate-400">A feed is not an editorial licence. Confirm the publisher's actual reuse and attribution terms before approving its content for publication.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh</button>
    </div>
    {error && <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>}
    {notice && <p role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">{notice}</p>}
    {loading ? <p className="py-8 text-center text-xs text-slate-500">Loading publishers…</p> : items.length === 0 ? <p className="rounded-xl border border-dashed border-white/10 py-8 text-center text-xs text-slate-500">No publishers are waiting for approval.</p> : <div className="space-y-3">
      {items.map(item => <article key={item.id} className="space-y-4 rounded-xl border border-white/10 bg-[#10151D] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="text-sm font-semibold text-white">{item.name}</div><div className="mt-1 text-[10px] uppercase tracking-wider text-[#D6B46A]">{item.id} · Tier {item.tier} · {item.category} · {item.country}</div><div className="mt-2 flex flex-wrap gap-3 text-[10px]">{item.website_url && <a href={item.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-300">Publisher website <ExternalLink className="h-3 w-3" /></a>}{item.feed_url && <a href={item.feed_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-400">RSS/Atom feed <ExternalLink className="h-3 w-3" /></a>}</div></div>
          <span className="rounded border border-amber-400/20 bg-amber-400/5 px-2 py-1 text-[9px] font-semibold uppercase text-amber-200">{item.status}</span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-[10px] text-slate-400">Permitted use / licence terms<textarea rows={3} value={item.allowed_usage || ""} onChange={e => update(item.id, "allowed_usage", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-xs leading-5 text-white" placeholder="Record the publisher's actual reuse terms and restrictions." /></label>
          <label className="space-y-1 text-[10px] text-slate-400">Required attribution text<textarea rows={3} value={item.attribution_text || ""} onChange={e => update(item.id, "attribution_text", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-xs leading-5 text-white" placeholder="Exact attribution required by the publisher." /></label>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-3">
          <button type="button" disabled={busyId === item.id} onClick={() => void review(item, "reject")} className="inline-flex items-center gap-2 rounded-lg border border-rose-500/20 px-3 py-2 text-xs text-rose-300 disabled:opacity-50"><ShieldX className="h-4 w-4" />Reject source</button>
          <button type="button" disabled={busyId === item.id} onClick={() => void review(item, "suspend")} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-50">Keep suspended</button>
          <button type="button" disabled={busyId === item.id} onClick={() => void review(item, "approve")} className="inline-flex items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2 text-xs font-semibold text-[#10151D] disabled:opacity-50"><ShieldCheck className="h-4 w-4" />Approve source</button>
        </div>
      </article>)}
    </div>}
  </section>;
};
