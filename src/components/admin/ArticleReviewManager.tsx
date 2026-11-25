import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw, ShieldAlert, XCircle } from "lucide-react";

type ReviewArticle = {
  id: string; original_title: string; editorial_headline: string; editorial_summary: string;
  original_url: string; attribution_name: string; attribution_url: string; category: string;
  impact: string; bias: string; published_at?: string | null; why_it_matters?: string | null;
  market_implications?: string | null; risk_factors?: string | null;
};
const CATEGORIES = ["forex", "gold", "commodities", "crypto", "economy", "indices", "regulation", "central_banks", "macro", "industry", "other"];
const IMPACTS = ["UNKNOWN", "HIGH", "MEDIUM", "LOW"];
const BIASES = ["UNKNOWN", "BULLISH", "BEARISH", "NEUTRAL"];

const adminRequest = async (path: string, init?: RequestInit) => {
  const key = sessionStorage.getItem("ifx_admin_key") || "";
  const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", "x-admin-key": key, ...(init?.headers || {}) } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
};

export const ArticleReviewManager: React.FC = () => {
  const [items, setItems] = useState<ReviewArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await adminRequest("/api/admin/manage/articles/review"); setItems(Array.isArray(result.data) ? result.data : []); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load editorial review queue."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const update = (id: string, key: keyof ReviewArticle, value: string) => setItems(current => current.map(item => item.id === id ? { ...item, [key]: value } : item));
  const review = async (item: ReviewArticle, action: "publish" | "archive") => {
    setBusyId(item.id); setError(""); setNotice("");
    try {
      await adminRequest(`/api/admin/manage/articles/${encodeURIComponent(item.id)}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action, editorial_headline: item.editorial_headline, editorial_summary: item.editorial_summary, category: item.category, impact: item.impact, bias: item.bias, why_it_matters: item.why_it_matters || "", market_implications: item.market_implications || "", risk_factors: item.risk_factors || "" })
      });
      setItems(current => current.filter(row => row.id !== item.id));
      setNotice(action === "publish" ? "Article published after editorial review." : "Article archived.");
    } catch (err) { setError(err instanceof Error ? err.message : "Editorial action failed."); }
    finally { setBusyId(null); }
  };

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-base font-semibold text-white">Market Intelligence review queue</h2><p className="mt-1 text-xs text-slate-400">Incoming source items stay unpublished until an editor verifies attribution, writes the IFXTrades summary and approves the article.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh queue</button>
    </div>
    {error && <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>}
    {notice && <p role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">{notice}</p>}
    {loading ? <p className="py-8 text-center text-xs text-slate-500">Loading source items…</p> : items.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 py-12 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" /><p className="mt-3 text-sm font-medium text-white">No articles awaiting review</p><p className="mt-1 text-xs text-slate-500">New ingested source items will appear here before public publication.</p></div> : <div className="space-y-4">
      {items.map(item => <article key={item.id} className="space-y-4 rounded-xl border border-white/10 bg-[#10151D] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D6B46A]">{item.attribution_name || "Publisher not supplied"}</div><h3 className="mt-2 text-sm font-semibold leading-6 text-white">{item.original_title}</h3><div className="mt-2 flex flex-wrap gap-3 text-[10px] text-slate-500">{item.published_at && <span>{new Date(item.published_at).toLocaleString()}</span>}{item.original_url && <a href={item.original_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#D6B46A]">Open original source <ExternalLink className="h-3 w-3" /></a>}{item.attribution_url && <a href={item.attribution_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-400">Attribution <ExternalLink className="h-3 w-3" /></a>}</div></div>
          <span className="shrink-0 rounded border border-amber-400/20 bg-amber-400/5 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-amber-200">Review required</span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-[10px] text-slate-400 md:col-span-2">IFXTrades editorial headline<input value={item.editorial_headline || ""} onChange={e => update(item.id, "editorial_headline", e.target.value)} maxLength={220} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
          <label className="space-y-1 text-[10px] text-slate-400 md:col-span-2">Original reporting summary<textarea rows={3} value={item.editorial_summary || ""} onChange={e => update(item.id, "editorial_summary", e.target.value)} maxLength={2400} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm leading-6 text-white" /></label>
          <label className="space-y-1 text-[10px] text-slate-400">Category<select value={item.category || "other"} onChange={e => update(item.id, "category", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white">{CATEGORIES.map(v => <option key={v} value={v}>{v.replaceAll("_", " ")}</option>)}</select></label>
          <label className="space-y-1 text-[10px] text-slate-400">Impact<select value={item.impact || "UNKNOWN"} onChange={e => update(item.id, "impact", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white">{IMPACTS.map(v => <option key={v}>{v}</option>)}</select></label>
          <label className="space-y-1 text-[10px] text-slate-400">Directional bias<select value={item.bias || "UNKNOWN"} onChange={e => update(item.id, "bias", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white">{BIASES.map(v => <option key={v}>{v}</option>)}</select></label>
          <label className="space-y-1 text-[10px] text-slate-400">Why it matters<textarea rows={2} value={item.why_it_matters || ""} onChange={e => update(item.id, "why_it_matters", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
          <label className="space-y-1 text-[10px] text-slate-400">Market implications<textarea rows={2} value={item.market_implications || ""} onChange={e => update(item.id, "market_implications", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
          <label className="space-y-1 text-[10px] text-slate-400 md:col-span-2">Risk factors<textarea rows={2} value={item.risk_factors || ""} onChange={e => update(item.id, "risk_factors", e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
          <button type="button" disabled={busyId === item.id} onClick={() => void review(item, "archive")} className="inline-flex items-center gap-2 rounded-lg border border-rose-500/20 px-4 py-2.5 text-xs font-semibold text-rose-300 disabled:opacity-50"><XCircle className="h-4 w-4" />Archive</button>
          <button type="button" disabled={busyId === item.id} onClick={() => void review(item, "publish")} className="inline-flex items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2.5 text-xs font-semibold text-[#10151D] disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />{busyId === item.id ? "Saving…" : "Verify & publish"}</button>
        </div>
      </article>)}
    </div>}
    <div className="flex items-start gap-3 rounded-lg border border-amber-400/15 bg-amber-400/[0.04] p-4 text-xs leading-5 text-amber-100/80"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /><p>Publishing marks the source and editorial record as verified. Only do this after checking the original publisher page and confirming that the summary is original, attributed and within the source's permitted usage. Unverified images remain hidden unless their rights are separately confirmed.</p></div>
  </section>;
};
