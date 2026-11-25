import React, { useCallback, useEffect, useState } from "react";
import { ImagePlus, Pencil, Plus, RefreshCw, Save, Trash2, X } from "lucide-react";

type BannerRecord = {
  id: string; title?: string; name?: string; description?: string | null; placement: string;
  image_url?: string | null; link_url?: string | null; is_active: boolean; priority: number;
  start_at?: string | null; end_at?: string | null; metadata?: Record<string, unknown>;
};
type BannerForm = Omit<BannerRecord, "id">;
const EMPTY: BannerForm = { title: "", description: "", placement: "home", image_url: "", link_url: "", is_active: true, priority: 0, start_at: "", end_at: "", metadata: { cta_label: "Explore" } };
const placements = ["global", "home", "webinar", "marketplace", "partner", "header", "footer", "sidebar"];

export const AdminBannerManager: React.FC = () => {
  const [items, setItems] = useState<BannerRecord[]>([]);
  const [form, setForm] = useState<BannerForm>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = async (path: string, init?: RequestInit) => {
    const key = sessionStorage.getItem("ifx_admin_key") || "";
    const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", "x-admin-key": key, ...(init?.headers || {}) } });
    const json = await response.json().catch(() => ({}));
    if (!response.ok || json.success === false) throw new Error(json.error || `Request failed (${response.status})`);
    return json;
  };
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await request("/api/admin/manage/banners"); setItems(Array.isArray(result.data) ? result.data : []); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load banners."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const startEdit = (item: BannerRecord) => {
    setEditing(item.id);
    setForm({ title: item.title || item.name || "", description: item.description || "", placement: item.placement, image_url: item.image_url || "", link_url: item.link_url || "", is_active: item.is_active, priority: item.priority || 0, start_at: item.start_at || "", end_at: item.end_at || "", metadata: item.metadata || { cta_label: "Explore" } });
    setOpen(true); setNotice(""); setError("");
  };
  const reset = () => { setEditing(null); setForm(EMPTY); setOpen(false); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      await request(editing ? `/api/admin/manage/banners/${editing}` : "/api/admin/manage/banners", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({ ...form, start_at: form.start_at || null, end_at: form.end_at || null })
      });
      reset(); setNotice("Banner saved. Its placement will appear on the public site when active and within its schedule."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save banner."); }
    finally { setSaving(false); }
  };
  const remove = async (id: string) => {
    if (!window.confirm("Delete this banner?")) return;
    try { await request(`/api/admin/manage/banners/${id}`, { method: "DELETE" }); await load(); setNotice("Banner deleted."); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not delete banner."); }
  };

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="text-base font-semibold text-white">Site banners & promotions</h3><p className="mt-1 text-xs text-slate-400">Manage homepage campaigns, webinar sponsorship placements, partner promotions and global announcements.</p></div>
      <div className="flex gap-2">
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"><RefreshCw className="h-3.5 w-3.5" />Refresh</button>
        <button type="button" onClick={() => { reset(); setOpen(true); setError(""); setNotice(""); }} className="inline-flex items-center gap-2 rounded-lg bg-[#D6B46A] px-3 py-2 text-xs font-semibold text-[#10151D]"><Plus className="h-3.5 w-3.5" />Create banner</button>
      </div>
    </div>
    {error && <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>}
    {notice && <p role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">{notice}</p>}
    {open && <form onSubmit={save} className="space-y-4 rounded-xl border border-[#D6B46A]/20 bg-[#10151D] p-5">
      <div className="flex items-center justify-between"><h4 className="text-sm font-semibold text-white">{editing ? "Edit banner" : "New banner campaign"}</h4><button type="button" onClick={reset} aria-label="Close form" className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button></div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-1 text-xs text-slate-400">Title<input required maxLength={140} value={form.title || ""} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="space-y-1 text-xs text-slate-400">Placement<select value={form.placement} onChange={e => setForm(v => ({ ...v, placement: e.target.value }))} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white">{placements.map(p => <option key={p} value={p}>{p}</option>)}</select></label>
        <label className="space-y-1 text-xs text-slate-400 md:col-span-2">Description<textarea rows={2} value={form.description || ""} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="space-y-1 text-xs text-slate-400 md:col-span-2">Image URL<input type="url" value={form.image_url || ""} onChange={e => setForm(v => ({ ...v, image_url: e.target.value }))} placeholder="https://…" className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="space-y-1 text-xs text-slate-400 md:col-span-2">Destination URL or internal path<input value={form.link_url || ""} onChange={e => setForm(v => ({ ...v, link_url: e.target.value }))} placeholder="/webinars or https://partner.example" className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="space-y-1 text-xs text-slate-400">Priority<input type="number" value={form.priority} onChange={e => setForm(v => ({ ...v, priority: Number(e.target.value) || 0 }))} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="space-y-1 text-xs text-slate-400">CTA label<input maxLength={40} value={String(form.metadata?.cta_label || "Explore")} onChange={e => setForm(v => ({ ...v, metadata: { ...(v.metadata || {}), cta_label: e.target.value } }))} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="space-y-1 text-xs text-slate-400">Start time (optional)<input type="datetime-local" value={form.start_at ? new Date(form.start_at).toISOString().slice(0,16) : ""} onChange={e => setForm(v => ({ ...v, start_at: e.target.value ? new Date(e.target.value).toISOString() : "" }))} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="space-y-1 text-xs text-slate-400">End time (optional)<input type="datetime-local" value={form.end_at ? new Date(form.end_at).toISOString().slice(0,16) : ""} onChange={e => setForm(v => ({ ...v, end_at: e.target.value ? new Date(e.target.value).toISOString() : "" }))} className="w-full rounded-lg border border-white/10 bg-[#080B10] px-3 py-2 text-sm text-white" /></label>
        <label className="flex items-center gap-2 pt-5 text-xs text-slate-300"><input type="checkbox" checked={form.is_active} onChange={e => setForm(v => ({ ...v, is_active: e.target.checked }))} />Active</label>
      </div>
      <div className="flex justify-end gap-2"><button type="button" onClick={reset} className="rounded-lg border border-white/10 px-4 py-2 text-xs text-slate-300">Cancel</button><button disabled={saving} type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2 text-xs font-semibold text-[#10151D] disabled:opacity-50"><Save className="h-3.5 w-3.5" />{saving ? "Saving…" : "Save banner"}</button></div>
    </form>}
    {loading ? <div className="py-10 text-center text-xs text-slate-500">Loading banners…</div> : items.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 py-12 text-center"><ImagePlus className="mx-auto h-8 w-8 text-slate-500" /><p className="mt-3 text-sm font-medium text-white">No banner campaigns configured</p><p className="mt-1 text-xs text-slate-500">Create a campaign to place a promotion on the website.</p></div> : <div className="grid gap-3 lg:grid-cols-2">{items.map(item => <article key={item.id} className="flex gap-4 rounded-xl border border-white/10 bg-[#10151D] p-4">
      {item.image_url ? <img src={item.image_url} alt="" className="h-20 w-28 shrink-0 rounded-lg bg-[#080B10] object-cover" /> : <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-[#080B10] text-[#D6B46A]"><ImagePlus className="h-6 w-6" /></div>}
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="truncate text-sm font-semibold text-white">{item.title || item.name}</h4><span className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-[#D6B46A]">{item.placement}</span><span className={item.is_active ? "text-[10px] text-emerald-400" : "text-[10px] text-slate-500"}>{item.is_active ? "Active" : "Paused"}</span></div><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">{item.description || "No description provided."}</p><div className="mt-3 flex gap-2"><button type="button" onClick={() => startEdit(item)} className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[10px] text-slate-300"><Pencil className="h-3 w-3" />Edit</button><button type="button" onClick={() => void remove(item.id)} className="inline-flex items-center gap-1 rounded border border-rose-500/20 px-2 py-1 text-[10px] text-rose-300"><Trash2 className="h-3 w-3" />Delete</button></div></div>
    </article>)}</div>}
  </section>;
};
