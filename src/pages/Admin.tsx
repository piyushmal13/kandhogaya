import React, { useState, useEffect } from "react";
import {
  ShieldCheck, Users, Link2, BarChart3, LogOut, Plus, Pencil,
  Trash2, Copy, Check, Eye, Download, RefreshCw, Loader2,
  Building2, Globe2, Radio, Cpu, Video, FileText, Megaphone
} from "lucide-react";
import { useLocation } from "react-router-dom";
import { BusinessWorkspace } from "../components/crm/BusinessWorkspace";
import { CommunityBroadcaster } from "../components/admin/CommunityBroadcaster";
import { CustomAlgoProjectRegister } from "../components/crm/CustomAlgoProjectRegister";
import { DualKanbanCrm } from "../components/crm/DualKanbanCrm";
import { AdminAiAndTeamOps } from "../components/crm/AdminAiAndTeamOps";
import { SponsorAdDealsManager } from "../components/crm/SponsorAdDealsManager";
import { WebinarCrmManager } from "../components/crm/WebinarCrmManager";
import { BlogEditorialCms } from "../components/crm/BlogEditorialCms";

type Tab =
  | "dashboard"
  | "kanban_crm"
  | "sponsor_deals"
  | "webinars_cms"
  | "blogs_cms"
  | "ai_ops"
  | "algo_projects"
  | "broadcast"
  | "sponsors"
  | "partners"
  | "campaigns"
  | "leads";

interface DashStats { totalLeads: number; activePartners: number; activeCampaigns: number; activeSponsor: number; }

// ── Utility ───────────────────────────────────────────────────────────────────
function adminFetch(path: string, opts?: RequestInit) {
  const key = sessionStorage.getItem("ifx_admin_key") || "";
  return fetch(path, {
    ...opts,
    headers: { "Content-Type": "application/json", "x-admin-key": key, ...(opts?.headers || {}) },
  });
}

function AdminGate({ onAuth }: { onAuth: () => void }) {
  const [key, setKey] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setErr("");
    sessionStorage.setItem("ifx_admin_key", key);
    const res = await adminFetch("/api/admin/manage/dashboard");
    if (res.ok) { onAuth(); }
    else { sessionStorage.removeItem("ifx_admin_key"); setErr("Invalid admin key — access denied."); }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#06080D] flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-[9px] font-black uppercase tracking-widest">
            <Radio className="w-3 h-3" /> Control Plane
          </div>
          <h1 className="text-2xl font-black text-[#F8FAFC] uppercase tracking-wide">IFX Admin<br />
            <span className="text-[#D4AF37] italic font-serif text-xl normal-case">Command Center</span>
          </h1>
          <p className="text-xs text-white/40 font-mono">Stealth Access — Not linked in public navigation</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono text-white/50 uppercase tracking-wider mb-1.5">
              Admin Secret Key
            </label>
            <input
              type="password"
              value={key}
              onChange={e => setKey(e.target.value)}
              placeholder="Enter ADMIN_SECRET_KEY…"
              className="w-full px-4 py-3 rounded-xl bg-[#0D121D] border border-white/10 text-[#F8FAFC] font-mono text-sm focus:outline-none focus:border-[#D4AF37]/50 placeholder:text-white/20"
              required
            />
          </div>
          {err && <p className="text-xs text-red-400 font-mono">{err}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            Authenticate
          </button>
        </form>
      </div>
    </div>
  );
}

// ── Generic list table ─────────────────────────────────────────────────────────
function DataTable({ rows, columns, onDelete }: {
  rows: Record<string, unknown>[];
  columns: { key: string; label: string }[];
  onDelete?: (id: string) => void;
}) {
  if (!rows.length) return <p className="text-white/40 text-xs font-mono py-8 text-center">No records found.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
      <table className="w-full text-xs font-mono">
        <thead>
          <tr className="bg-[#06080D]/80 border-b border-white/[0.08]">
            {columns.map(c => (
              <th key={c.key} className="py-3 px-4 text-left text-white/40 uppercase tracking-wider text-[10px]">{c.label}</th>
            ))}
            {onDelete && <th className="py-3 px-4" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-white/[0.01]">
              {columns.map(c => (
                <td key={c.key} className="py-3 px-4 text-[#CBD5E1] max-w-[200px] truncate">
                  {String(row[c.key] ?? "—")}
                </td>
              ))}
              {onDelete && (
                <td className="py-3 px-4 text-right">
                  <button onClick={() => onDelete(String(row.id))} className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-400 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Sponsor Form ───────────────────────────────────────────────────────────────
function SponsorForm({ onSave }: { onSave: () => void }) {
  const [form, setForm] = useState({ brand_name: "", tagline: "", logo_url: "", offer_badge: "Official Session Partner", cta_text: "Claim Partner Rebate Tier", cta_url: "", webhook_forward_url: "", is_active: true });
  const [saving, setSaving] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    await adminFetch("/api/admin/manage/sponsors", { method: "POST", body: JSON.stringify(form) });
    setSaving(false); onSave();
  };
  const F = (key: keyof typeof form) => ({
    value: String(form[key]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [key]: e.target.value }))
  });
  return (
    <form onSubmit={save} className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-[#0D121D] border border-[#D4AF37]/20">
      {[["brand_name", "Brand Name *"], ["tagline", "Tagline *"], ["logo_url", "Logo URL"], ["offer_badge", "Offer Badge"], ["cta_text", "CTA Text"], ["cta_url", "CTA URL *"], ["webhook_forward_url", "Webhook Forward URL"]].map(([k, l]) => (
        <div key={k}>
          <label className="block text-[9px] text-white/40 uppercase tracking-wider mb-1">{l}</label>
          <input {...F(k as keyof typeof form)} required={l.includes("*")} className="w-full px-3 py-2 rounded-lg bg-[#06080D] border border-white/10 text-[#F8FAFC] text-xs font-mono focus:outline-none focus:border-[#D4AF37]/40" />
        </div>
      ))}
      <div className="flex items-end">
        <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#D4AF37] text-[#06080D] font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-50">
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />} Add Sponsor
        </button>
      </div>
    </form>
  );
}

// ── Campaign Form ──────────────────────────────────────────────────────────────
function CampaignForm({ onSave }: { onSave: () => void }) {
  const [form, setForm] = useState({ slug: "", channel: "youtube", partner_or_brand: "", destination_path: "/academy" });
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = `https://www.ifxtrades.com/go/${form.slug}`;
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    await adminFetch("/api/admin/manage/campaigns", { method: "POST", body: JSON.stringify({ ...form, is_active: true }) });
    setSaving(false); onSave();
  };
  const copy = () => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <form onSubmit={save} className="space-y-3 p-4 rounded-2xl bg-[#0D121D] border border-[#38BDF8]/20">
      <div className="grid grid-cols-2 gap-3">
        {([["slug", "Link Slug (e.g. yt-gold-bot) *"], ["partner_or_brand", "Partner / Brand"], ["destination_path", "Destination Path"]] as [string, string][]).map(([k, l]) => (
          <div key={k}>
            <label className="block text-[9px] text-white/40 uppercase tracking-wider mb-1">{l}</label>
            <input value={(form as any)[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} required={l.includes("*")} className="w-full px-3 py-2 rounded-lg bg-[#06080D] border border-white/10 text-[#F8FAFC] text-xs font-mono focus:outline-none" />
          </div>
        ))}
        <div>
          <label className="block text-[9px] text-white/40 uppercase tracking-wider mb-1">Channel</label>
          <select value={form.channel} onChange={e => setForm(f => ({ ...f, channel: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-[#06080D] border border-white/10 text-[#F8FAFC] text-xs font-mono focus:outline-none">
            {["youtube", "instagram", "telegram", "sponsor", "expo", "direct"].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>
      {form.slug && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#06080D] border border-white/10 font-mono text-[11px] text-[#38BDF8]">
          <span className="flex-1 truncate">{url}</span>
          <button type="button" onClick={copy} className="shrink-0 p-1 rounded hover:bg-white/10">
            {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}
      <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#38BDF8] text-[#06080D] font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-50">
        {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />} Generate Link
      </button>
    </form>
  );
}

// ── Main Admin Page ────────────────────────────────────────────────────────────
export const Admin: React.FC = () => {
  const location = useLocation();
  const [authed, setAuthed] = useState(() => !!sessionStorage.getItem("ifx_admin_key"));
  const [tab, setTab] = useState<Tab>(() =>
    location.pathname.endsWith("/crm") ? "kanban_crm" : "dashboard"
  );
  const [stats, setStats] = useState<DashStats | null>(null);
  const [sponsors, setSponsors] = useState<Record<string, unknown>[]>([]);
  const [partners, setPartners] = useState<Record<string, unknown>[]>([]);
  const [campaigns, setCampaigns] = useState<Record<string, unknown>[]>([]);
  const [leads, setLeads] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async (t: Tab) => {
    setLoading(true);
    try {
      if (t === "dashboard") {
        const r = await adminFetch("/api/admin/manage/dashboard");
        if (r.ok) setStats((await r.json()).stats);
      } else if (t === "sponsors") {
        const r = await adminFetch("/api/admin/manage/sponsors");
        if (r.ok) setSponsors((await r.json()).data);
      } else if (t === "partners") {
        const r = await adminFetch("/api/admin/manage/partners");
        if (r.ok) setPartners((await r.json()).data);
      } else if (t === "campaigns") {
        const r = await adminFetch("/api/admin/manage/campaigns");
        if (r.ok) setCampaigns((await r.json()).data);
      } else if (t === "leads") {
        const [leadResponse, partnerResponse] = await Promise.all([
          adminFetch("/api/admin/manage/leads"),
          adminFetch("/api/admin/manage/partners")
        ]);
        if (leadResponse.ok) setLeads((await leadResponse.json()).data);
        if (partnerResponse.ok) setPartners((await partnerResponse.json()).data);
      }
    } catch { /* silent */ }
    setLoading(false);
  };

  useEffect(() => { if (authed) load(tab); }, [authed, tab]);

  const logout = () => { sessionStorage.removeItem("ifx_admin_key"); setAuthed(false); };

  if (!authed) return <AdminGate onAuth={() => setAuthed(true)} />;

  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "dashboard", label: "Dashboard", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "kanban_crm", label: "Dual Kanban & Ad ROI", icon: <Building2 className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "sponsor_deals", label: "Ad Deals & Inventory", icon: <Megaphone className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "webinars_cms", label: "Webinars & Emailer", icon: <Video className="w-4 h-4 text-[#38BDF8]" /> },
    { id: "blogs_cms", label: "Blogs & Research", icon: <FileText className="w-4 h-4 text-emerald-400" /> },
    { id: "ai_ops", label: "24/7 Crons, AI & Team", icon: <Cpu className="w-4 h-4 text-[#38BDF8]" /> },
    { id: "algo_projects", label: "Algo Projects", icon: <Cpu className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "broadcast", label: "Broadcaster", icon: <Radio className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "sponsors",  label: "Legacy Sponsors",  icon: <Building2 className="w-4 h-4" /> },
    { id: "partners",  label: "Partners",  icon: <Globe2 className="w-4 h-4" /> },
    { id: "campaigns", label: "Campaigns", icon: <Link2 className="w-4 h-4" /> },
    { id: "leads", label: "Leads Register", icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#06080D] text-[#F8FAFC]">
      {/* Top Bar */}
      <div className="border-b border-white/[0.06] bg-[#0D121D] px-4 py-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-black text-sm tracking-wide text-[#D4AF37]">IFX</span>
          <span className="text-white/20">|</span>
          <span className="font-mono text-xs text-white/50 uppercase tracking-widest">Control Plane</span>
        </div>
        <button onClick={logout} className="flex items-center gap-1.5 text-xs font-mono text-white/40 hover:text-white/70 transition-colors">
          <LogOut className="w-3.5 h-3.5" /> Logout
        </button>
      </div>

      <div className="flex min-h-[calc(100vh-57px)] flex-col lg:flex-row">
        {/* Sidebar */}
        <nav aria-label="Admin sections" className="flex w-full shrink-0 gap-1 overflow-x-auto border-b border-white/[0.06] bg-[#0D121D] p-2 sm:p-3 lg:w-52 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:p-4">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`w-full shrink-0 flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all ${tab === t.id
                ? "bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/25"
                : "text-white/50 hover:text-white/80 hover:bg-white/[0.04]"
                }`}
            >
              {t.icon}{t.label}
            </button>
          ))}
        </nav>

        {/* Main Content */}
        <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black uppercase tracking-wide">{TABS.find(t => t.id === tab)?.label}</h2>
            <button onClick={() => load(tab)} className="flex items-center gap-1.5 text-[10px] font-mono text-white/40 hover:text-white/70">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>

          {/* DASHBOARD */}
          {tab === "dashboard" && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Total Leads", value: stats?.totalLeads ?? "—", color: "text-[#10B981]" },
                { label: "Active Partners", value: stats?.activePartners ?? "—", color: "text-[#D4AF37]" },
                { label: "Active Campaigns", value: stats?.activeCampaigns ?? "—", color: "text-[#38BDF8]" },
                { label: "Active Sponsor", value: stats?.activeSponsor ? "Yes" : "None", color: "text-[#F8FAFC]" },
              ].map(s => (
                <div key={s.label} className="p-5 rounded-2xl bg-[#0D121D] border border-white/[0.08]">
                  <div className={`text-3xl font-black ${s.color}`}>{String(s.value)}</div>
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mt-1">{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* DUAL KANBAN CRM & AD TELEMETRY */}
          {tab === "kanban_crm" && <DualKanbanCrm />}

          {/* DEAL-BASED PERFORMANCE SPONSOR INVENTORY */}
          {tab === "sponsor_deals" && <SponsorAdDealsManager />}

          {/* WEEKEND WEBINAR CMS & 1-CLICK EMAILER */}
          {tab === "webinars_cms" && <WebinarCrmManager />}

          {/* EDITORIAL BLOGS CMS WITH CLOUDINARY & UNSPLASH */}
          {tab === "blogs_cms" && <BlogEditorialCms />}

          {/* TEAM, AI WATERFALL, NOTEBOOKLM, AUTO-IMAGE, RSS & 24/7 CRONS */}
          {tab === "ai_ops" && <AdminAiAndTeamOps />}

          {/* ALGO PROJECTS REGISTER */}
          {tab === "algo_projects" && <CustomAlgoProjectRegister />}

          {/* BROADCASTER */}
          {tab === "broadcast" && <CommunityBroadcaster />}

          {/* SPONSORS */}
          {tab === "sponsors" && (
            <div className="space-y-5">
              <SponsorForm onSave={() => load("sponsors")} />
              <DataTable
                rows={sponsors}
                columns={[
                  { key: "brand_name", label: "Brand" }, { key: "tagline", label: "Tagline" },
                  { key: "offer_badge", label: "Badge" }, { key: "cta_url", label: "CTA URL" },
                  { key: "is_active", label: "Active" }, { key: "session_date", label: "Session Date" }
                ]}
                onDelete={async id => { await adminFetch(`/api/admin/manage/sponsors/${id}`, { method: "DELETE" }); load("sponsors"); }}
              />
            </div>
          )}

          {/* PARTNERS */}
          {tab === "partners" && (
            <DataTable
              rows={partners}
              columns={[
                { key: "broker_name", label: "Broker" }, { key: "regulation_tier", label: "Regulation" },
                { key: "min_spread", label: "Spread" }, { key: "avg_latency", label: "Latency" },
                { key: "rebate_per_lot", label: "Rebate/Lot" }, { key: "is_active", label: "Active" }
              ]}
            />
          )}

          {/* CAMPAIGNS */}
          {tab === "campaigns" && (
            <div className="space-y-5">
              <CampaignForm onSave={() => load("campaigns")} />
              <DataTable
                rows={campaigns}
                columns={[
                  { key: "slug", label: "Slug" }, { key: "channel", label: "Channel" },
                  { key: "partner_or_brand", label: "Partner" }, { key: "destination_path", label: "Destination" },
                  { key: "clicks", label: "Clicks" }, { key: "is_active", label: "Active" }
                ]}
                onDelete={async id => { await adminFetch(`/api/admin/manage/campaigns/${id}`, { method: "DELETE" }); load("campaigns"); }}
              />
            </div>
          )}

          {/* LEADS */}
          {tab === "leads" && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <a
                  href={`data:text/csv;charset=utf-8,${encodeURIComponent(
                    ["full_name,email,lead_type,source_channel,campaign_slug,tx_hash,status,created_at",
                      ...leads.map(r => [r.full_name, r.email, r.lead_type, r.source_channel, r.campaign_slug, r.tx_hash, r.status, r.created_at].join(","))
                    ].join("\n")
                  )}`}
                  download="ifx_leads.csv"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D121D] border border-white/10 text-xs font-mono text-white/60 hover:text-white/90 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </a>
              </div>
              <BusinessWorkspace leads={leads} partners={partners} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
