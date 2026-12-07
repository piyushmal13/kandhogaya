import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck, Users, Link2, BarChart3, LogOut, Plus, BookOpen,
  Trash2, Copy, Check, Download, RefreshCw, Loader2,
  Building2, Globe2, Radio, Video, FileText, Megaphone, Tag, TrendingUp
} from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import {
  CrmPermission,
  getAdminAuthHeaders,
  hasCrmPermission,
} from "../lib/adminAuth";
import { BusinessWorkspace } from "../components/crm/BusinessWorkspace";
import { CrmCommandCenter } from "../components/crm/CrmCommandCenter";
import { CommunityBroadcaster } from "../components/admin/CommunityBroadcaster";
import { CustomAlgoProjectRegister } from "../components/crm/CustomAlgoProjectRegister";
import { DualKanbanCrm } from "../components/crm/DualKanbanCrm";
import { IntakeQueue } from "../components/crm/IntakeQueue";
import { AdminAiAndTeamOps } from "../components/crm/AdminAiAndTeamOps";
import { SponsorAdDealsManager } from "../components/crm/SponsorAdDealsManager";
import { WebinarCrmManager } from "../components/crm/WebinarCrmManager";
import { BlogEditorialCms } from "../components/crm/BlogEditorialCms";
import { PaymentManager } from "../modules/admin/PaymentManager";
import { SiteControlManager } from "../components/crm/SiteControlManager";
import { AcademyLearnersPanel } from "../components/crm/AcademyLearnersPanel";
import { AdminCoursesManager } from "../components/crm/AdminCoursesManager";
import { TeamAccessManager } from "../components/crm/TeamAccessManager";

type Tab =
  | "command_center"
  | "pipeline"
  | "pro_licenses"
  | "sponsors"
  | "courses"
  | "webinars"
  | "editorial"
  | "automation";

interface AdminSessionState {
  checked: boolean;
  authorized: boolean;
  isOwner: boolean;
  email: string | null;
  role: string;
  permissions: string[];
  failureReason?: string | null;
}

interface DashStats {
  totalLeads: number;
  activePartners: number;
  activeCampaigns: number;
  activeSponsor: number;
  monthlyRecurringRevenue?: number;
  activeProPasses?: number;
  proPassMrr?: number;
  algoPipelineValue?: number;
  algoProjects?: Array<Record<string, unknown>>;
  newLeads30d?: number;
  activeSponsorDeals?: Array<Record<string, unknown>>;
  topCampaigns?: Array<Record<string, unknown>>;
  sponsorMrr?: number;
  actionQueue?: {
    expiringDealsCount: number;
    expiringDeals: Array<Record<string, unknown>>;
    pendingAlgoStages: number;
  };
}

// ── Utility ───────────────────────────────────────────────────────────────────
function adminFetch(path: string, opts?: RequestInit) {
  return fetch(path, {
    ...opts,
    headers: getAdminAuthHeaders(opts?.headers as Record<string, string> | undefined),
  });
}

function AdminGate({
  onAuth,
  signedInEmail,
  failureReason,
  onSignOutUser,
}: {
  onAuth: (token?: string) => void | Promise<void>;
  signedInEmail?: string | null;
  failureReason?: string | null;
  onSignOutUser: () => Promise<void>;
}) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [key, setKey] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      const res = await login(email.trim(), password);
      if (!res.success) {
        setErr(res.error || "Invalid email or password.");
      } else {
        const { data: { session } } = await supabase.auth.getSession();
        const freshToken = session?.access_token || "";
        if (freshToken) {
          sessionStorage.setItem("ifx_admin_jwt", freshToken);
        }
        await onAuth(freshToken);
      }
    } catch {
      setErr("Email login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshSessionNow = async () => {
    setLoading(true);
    setErr("");
    try {
      const { data } = await supabase.auth.refreshSession();
      const freshToken = data?.session?.access_token || "";
      if (freshToken) {
        sessionStorage.setItem("ifx_admin_jwt", freshToken);
        await onAuth(freshToken);
      } else {
        setErr("Browser session could not be refreshed automatically. Sign in again below or click Continue with Google.");
      }
    } catch {
      setErr("Unable to refresh browser session. Please sign in below.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErr("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/admin` },
    });
    if (error) setErr(error.message);
  };

  const handleKeyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      sessionStorage.setItem("ifx_admin_key", key.trim());
      const res = await adminFetch("/api/admin/session", {
        signal:
          typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
            ? AbortSignal.timeout(6000)
            : undefined,
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.data?.authorized) {
        onAuth();
      } else {
        sessionStorage.removeItem("ifx_admin_key");
        setErr("Invalid secondary admin key - access denied.");
      }
    } catch {
      sessionStorage.removeItem("ifx_admin_key");
      setErr("Verification request timed out. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090F1E] flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6 rounded-3xl border border-white/15 bg-[#121D34]/95 p-7 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
            CRM Control Plane
          </div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
            IFXTrades <span className="text-[#D4AF37]">Admin Center</span>
          </h1>
          <p className="text-xs text-slate-400">
            Sign in with the owner account or an invited team seat
          </p>
        </div>

        {signedInEmail && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-2.5">
            <div>
              {failureReason === "unauthorized_email" ? (
                <>
                  Signed in as <span className="font-mono font-bold">{signedInEmail}</span> — this email is not on the invited CRM staff allowlist yet.
                </>
              ) : (
                <>
                  Signed in as <span className="font-mono font-bold">{signedInEmail}</span> — your CRM security token needs a quick refresh or fresh login.
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRefreshSessionNow()}
                className="rounded-lg bg-[#D4AF37] px-3 py-1.5 font-mono text-[11px] font-bold text-[#06080D] hover:bg-[#e6c86e] disabled:opacity-50 cursor-pointer"
              >
                Refresh Session Now
              </button>
              <button
                type="button"
                onClick={() => void onSignOutUser()}
                className="font-mono text-[11px] text-[#D4AF37] underline cursor-pointer"
              >
                Sign out and switch account
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleEmailLogin} className="space-y-3.5">
          <div>
            <label className="block text-[10px] font-mono text-white/50 uppercase tracking-wider mb-1">
              Owner / Team Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourdesk.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D121D] border border-white/10 text-[#F8FAFC] font-mono text-xs focus:outline-none focus:border-[#D4AF37]/60"
              required
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono text-white/50 uppercase tracking-wider mb-1">
              Account Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D121D] border border-white/10 text-[#F8FAFC] font-mono text-xs focus:outline-none focus:border-[#D4AF37]/60"
              required
            />
          </div>
          {err && <p className="text-xs text-rose-400 font-mono">{err}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-full bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            Sign In with Email
          </button>
        </form>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          className="w-full py-2.5 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-white transition cursor-pointer"
        >
          Continue with Google
        </button>

        <details className="border-t border-white/10 pt-4">
          <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-slate-400 hover:text-[#D4AF37]">
            Secondary Key Fallback (ADMIN_SECRET_KEY)
          </summary>
          <form onSubmit={handleKeyLogin} className="mt-3 flex gap-2">
            <input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="ADMIN_SECRET_KEY"
              className="flex-1 px-3 py-2 rounded-lg bg-[#0D121D] border border-white/10 text-[#F8FAFC] font-mono text-xs focus:outline-none focus:border-[#D4AF37]/50"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="px-3.5 py-2 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37] font-mono text-xs font-semibold hover:bg-[#D4AF37] hover:text-[#06080D] cursor-pointer"
            >
              Unlock
            </button>
          </form>
        </details>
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
                  {String(row[c.key] ?? " - ")}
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
  const { user, session, sessionReady, logout: signOutSupabase } = useAuth();
  const [sessionInfo, setSessionInfo] = useState<AdminSessionState>({
    checked: false,
    authorized: false,
    isOwner: false,
    email: null,
    role: "guest",
    permissions: [],
  });
  const [tab, setTab] = useState<Tab>("command_center");
  const [commandSubTab, setCommandSubTab] = useState<"overview" | "visitors" | "academy" | "site" | "team">(() =>
    location.pathname.endsWith("/crm") ? "visitors" : "overview"
  );
  const [pipelineSubTab, setPipelineSubTab] = useState<"kanban" | "intake" | "leads" | "algos">("kanban");
  const [sponsorSubTab, setSponsorSubTab] = useState<"deals" | "legacy" | "partners" | "campaigns">("deals");
  const [automationSubTab, setAutomationSubTab] = useState<"broadcast" | "ops">("broadcast");
  const [stats, setStats] = useState<DashStats | null>(null);
  const [sponsors, setSponsors] = useState<Record<string, unknown>[]>([]);
  const [partners, setPartners] = useState<Record<string, unknown>[]>([]);
  const [campaigns, setCampaigns] = useState<Record<string, unknown>[]>([]);
  const [leads, setLeads] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  const verifyCrmSession = useCallback(async (overrideToken?: string) => {
    const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((resolve) => {
          setTimeout(() => resolve(fallback), ms);
        }),
      ]);

    const abortTimeout = (ms: number) =>
      typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
        ? AbortSignal.timeout(ms)
        : undefined;

    try {
      let liveToken = overrideToken || session?.access_token || "";
      if (!liveToken) {
        const { data } = await withTimeout(
          supabase.auth.getSession().catch(() => ({ data: { session: null } })),
          3000,
          { data: { session: null } } as any
        );
        liveToken = data?.session?.access_token || "";
      }
      if (liveToken) {
        sessionStorage.setItem("ifx_admin_jwt", liveToken);
      }
      const makeHeaders = (tk?: string) =>
        getAdminAuthHeaders(tk ? { Authorization: `Bearer ${tk}` } : undefined);

      let res = await fetch("/api/admin/session", {
        headers: makeHeaders(liveToken),
        signal: abortTimeout(5500),
      });
      let json = await res.json().catch(() => null);

      // Mobile wake / stale JWT recovery: refresh Supabase session once and retry
      if ((!res.ok || !json?.data?.authorized) && (liveToken || user?.email)) {
        const { data: refreshed } = await withTimeout(
          supabase.auth.refreshSession().catch(() => ({ data: { session: null } })),
          3500,
          { data: { session: null } } as any
        );
        const freshToken = refreshed?.session?.access_token || "";
        if (freshToken && freshToken !== liveToken) {
          sessionStorage.setItem("ifx_admin_jwt", freshToken);
          res = await fetch("/api/admin/session", {
            headers: makeHeaders(freshToken),
            signal: abortTimeout(5500),
          });
          json = await res.json().catch(() => null);
        }
      }

      if (res.ok && json?.data) {
        setSessionInfo({
          checked: true,
          authorized: Boolean(json.data.authorized),
          isOwner: Boolean(json.data.isOwner),
          email: json.data.email || null,
          role: String(json.data.role || "guest"),
          permissions: Array.isArray(json.data.permissions) ? json.data.permissions : [],
          failureReason: json.data.failureReason || null,
        });
        return;
      }
    } catch {
      // fall through to unblock UI cleanly
    }
    setSessionInfo((prev) => ({ ...prev, checked: true, authorized: false, failureReason: "token_expired_or_invalid" }));
  }, [session?.access_token, user?.email]);

  useEffect(() => {
    void verifyCrmSession();
  }, [verifyCrmSession, user?.email, sessionReady]);

  // Safety fail-open guard: never allow infinite "Verifying CRM credentials..." spinner
  useEffect(() => {
    if (sessionInfo.checked) return;
    const timer = window.setTimeout(() => {
      setSessionInfo((prev) => (prev.checked ? prev : { ...prev, checked: true }));
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [sessionInfo.checked]);

  const load = async (t: Tab) => {
    setLoading(true);
    try {
      if (t === "command_center") {
        const r = await adminFetch("/api/admin/manage/dashboard");
        if (r.ok) setStats((await r.json()).stats);
      } else if (t === "sponsors") {
        const [sRes, pRes, cRes] = await Promise.all([
          adminFetch("/api/admin/manage/sponsors"),
          adminFetch("/api/admin/manage/partners"),
          adminFetch("/api/admin/manage/campaigns"),
        ]);
        if (sRes.ok) setSponsors((await sRes.json()).data);
        if (pRes.ok) setPartners((await pRes.json()).data);
        if (cRes.ok) setCampaigns((await cRes.json()).data);
      } else if (t === "pipeline") {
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

  useEffect(() => { if (sessionInfo.authorized) void load(tab); }, [sessionInfo.authorized, tab]);

  const ALL_TABS: { id: Tab; label: string; anyPermission: CrmPermission[]; icon: React.ReactNode }[] = [
    { id: "command_center", label: "Command Center & 360°", anyPermission: ["dashboard", "leads"], icon: <BarChart3 className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "pipeline", label: "Pipeline & Forecast", anyPermission: ["leads", "algos"], icon: <TrendingUp className="w-4 h-4 text-[#38BDF8]" /> },
    { id: "pro_licenses", label: "Pro & Licenses", anyPermission: ["coupons"], icon: <Tag className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "sponsors", label: "Sponsors & Ad Media", anyPermission: ["sponsors"], icon: <Megaphone className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "courses", label: "Courses & Curriculum", anyPermission: ["courses", "blogs"], icon: <BookOpen className="w-4 h-4 text-[#D4AF37]" /> },
    { id: "webinars", label: "Webinars & Registrations", anyPermission: ["webinars"], icon: <Video className="w-4 h-4 text-[#38BDF8]" /> },
    { id: "editorial", label: "News & Editorial Desk", anyPermission: ["blogs"], icon: <FileText className="w-4 h-4 text-emerald-400" /> },
    { id: "automation", label: "Automation, Telegram & WhatsApp", anyPermission: ["broadcast", "ai_ops"], icon: <Radio className="w-4 h-4 text-[#D4AF37]" /> },
  ];

  const TABS = ALL_TABS.filter((t) =>
    t.anyPermission.some((perm) => hasCrmPermission(sessionInfo.permissions, perm))
  );

  const canOverview = hasCrmPermission(sessionInfo.permissions, "dashboard");
  const canLeads = hasCrmPermission(sessionInfo.permissions, "leads");
  const canAlgos = hasCrmPermission(sessionInfo.permissions, "algos");
  const canBroadcast = hasCrmPermission(sessionInfo.permissions, "broadcast");
  const canAiOps = hasCrmPermission(sessionInfo.permissions, "ai_ops");

  const isBossOrAdmin = sessionInfo.isOwner || sessionInfo.role === "OWNER" || sessionInfo.role === "ADMIN" || hasCrmPermission(sessionInfo.permissions, "all");

  const effectiveCommandSubTab =
    commandSubTab === "visitors" && canLeads
      ? "visitors"
      : commandSubTab === "academy" && hasCrmPermission(sessionInfo.permissions, "analytics")
      ? "academy"
      : commandSubTab === "site" && canOverview
      ? "site"
      : commandSubTab === "team" && isBossOrAdmin
      ? "team"
      : canOverview
      ? "overview"
      : "visitors";

  const effectivePipelineSubTab =
    pipelineSubTab === "algos" && canAlgos
      ? "algos"
      : canLeads
      ? pipelineSubTab === "algos"
        ? "kanban"
        : pipelineSubTab
      : "algos";

  const effectiveAutomationSubTab =
    automationSubTab === "ops" && canAiOps
      ? "ops"
      : canBroadcast
      ? "broadcast"
      : "ops";

  useEffect(() => {
    if (sessionInfo.authorized && TABS.length > 0 && !TABS.some((t) => t.id === tab)) {
      setTab(TABS[0].id);
    }
  }, [sessionInfo.authorized, TABS, tab]);

  const logout = async () => {
    sessionStorage.removeItem("ifx_admin_key");
    sessionStorage.removeItem("ifx_admin_jwt");
    if (user) await signOutSupabase();
    setSessionInfo({
      checked: true,
      authorized: false,
      isOwner: false,
      email: null,
      role: "guest",
      permissions: [],
    });
  };

  if (!sessionInfo.checked) {
    return (
      <div className="min-h-screen bg-[#06080D] flex items-center justify-center font-mono text-xs text-slate-400 gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" /> Verifying CRM credentials...
      </div>
    );
  }

  if (!sessionInfo.authorized) {
    return (
      <AdminGate
        onAuth={(tk) => verifyCrmSession(tk)}
        signedInEmail={user?.email || null}
        failureReason={sessionInfo.failureReason}
        onSignOutUser={signOutSupabase}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#06080D] text-[#F8FAFC]">
      {/* Top Bar */}
      <div className="border-b border-white/[0.06] bg-[#0D121D] px-3 py-3 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <span className="font-bold text-sm tracking-tight text-white shrink-0">IFX<span className="text-[#D4AF37]">Trades</span></span>
          <span className="text-white/20">|</span>
          <span className="font-mono text-[10px] sm:text-xs text-white/60 uppercase tracking-wider truncate">
            {sessionInfo.email || "Authenticated desk seat"} · {sessionInfo.role}
          </span>
        </div>
        <button onClick={() => void logout()} className="flex items-center gap-1.5 text-xs font-mono text-white/60 hover:text-white transition-colors shrink-0 cursor-pointer px-2 py-1 rounded-lg border border-white/10 lg:border-0">
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>

      <div className="flex min-h-[calc(100vh-57px)] flex-col lg:flex-row">
        {/* Sidebar (Swipeable horizontal bar on mobile, fixed rail on desktop) */}
        <nav aria-label="Admin sections" className="flex w-full shrink-0 gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-[#0D121D] px-3 py-2.5 lg:w-56 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:p-4">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`w-auto lg:w-full shrink-0 whitespace-nowrap flex items-center gap-2 px-3 py-2.5 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${tab === t.id
                ? "bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35"
                : "text-white/60 hover:text-white/90 hover:bg-white/[0.04] border border-transparent"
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

          {/* 1. COMMAND CENTER & LIVE VISITORS 360 */}
          {tab === "command_center" && (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "overview" as const, label: "Overview & MRR", allowed: hasCrmPermission(sessionInfo.permissions, "dashboard") },
                  { id: "visitors" as const, label: "Live Visitors 360°", allowed: hasCrmPermission(sessionInfo.permissions, "leads") },
                  { id: "academy" as const, label: "Academy Learners", allowed: hasCrmPermission(sessionInfo.permissions, "analytics") },
                  { id: "site" as const, label: "Site, Pixels & Trustpilot", allowed: hasCrmPermission(sessionInfo.permissions, "dashboard") },
                  { id: "team" as const, label: "Team & Access (RBAC)", allowed: isBossOrAdmin },
                ]
                  .filter((sub) => sub.allowed)
                  .map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setCommandSubTab(sub.id)}
                      className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                        effectiveCommandSubTab === sub.id
                          ? "bg-[#D4AF37] text-[#06080D]"
                          : "border border-white/10 bg-[#0D121D] text-slate-300 hover:border-[#D4AF37]/40"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
              </div>

              {effectiveCommandSubTab === "overview" && (
                <div className="space-y-6">
                  {/* MRR Revenue Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      {
                        label: "Monthly Recurring Revenue",
                        value: stats?.monthlyRecurringRevenue != null
                          ? `$${Number(stats.monthlyRecurringRevenue).toLocaleString()}`
                          : " - ",
                        sub: "Tradebook Pro + Sponsor Contracts",
                        color: "text-[#D4AF37]",
                        border: "border-[#D4AF37]/30",
                      },
                      {
                        label: "Active Pro Passes",
                        value: stats?.activeProPasses ?? " - ",
                        sub: `$${Number(stats?.proPassMrr ?? 0).toLocaleString()} / mo`,
                        color: "text-[#10B981]",
                        border: "border-[#10B981]/20",
                      },
                      {
                        label: "Algo Pipeline",
                        value: stats?.algoPipelineValue != null
                          ? `$${Number(stats.algoPipelineValue).toLocaleString()}`
                          : " - ",
                        sub: `${Array.isArray(stats?.algoProjects) ? stats.algoProjects.length : 0} open projects`,
                        color: "text-[#38BDF8]",
                        border: "border-[#38BDF8]/20",
                      },
                      {
                        label: "Total Leads",
                        value: stats?.totalLeads ?? " - ",
                        sub: `+${stats?.newLeads30d ?? 0} in last 30d`,
                        color: "text-[#F8FAFC]",
                        border: "border-white/10",
                      },
                    ].map((s) => (
                      <div key={s.label} className={`p-5 rounded-2xl bg-[#0D121D] border ${s.border}`}>
                        <div className={`text-3xl font-black ${s.color}`}>{String(s.value)}</div>
                        <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mt-1">{s.label}</div>
                        {s.sub && <div className="text-[11px] text-white/30 mt-0.5">{s.sub}</div>}
                      </div>
                    ))}
                  </div>

                  {/* Action Queue */}
                  {stats?.actionQueue && (
                    <div className="rounded-2xl border border-rose-500/20 bg-[#0D121D] p-5 space-y-3">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-rose-400">
                        Action Queue
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {stats.actionQueue.expiringDealsCount > 0 && (
                          <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3">
                            <div className="font-semibold text-rose-300">
                              {stats.actionQueue.expiringDealsCount} Sponsor Deal{stats.actionQueue.expiringDealsCount > 1 ? "s" : ""} Expiring Soon
                            </div>
                            <div className="text-white/50 mt-1 space-y-0.5">
                              {Array.isArray(stats.actionQueue.expiringDeals) &&
                                stats.actionQueue.expiringDeals.map((d: Record<string, unknown>) => (
                                  <div key={String(d.id)}>
                                    {String(d.company_name)} | {new Date(String(d.contract_end_date)).toLocaleDateString()}
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                        {stats.actionQueue.pendingAlgoStages > 0 && (
                          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                            <div className="font-semibold text-amber-300">
                              {stats.actionQueue.pendingAlgoStages} Algo Project{stats.actionQueue.pendingAlgoStages > 1 ? "s" : ""} Awaiting Action
                            </div>
                            <div className="text-white/50 mt-1">Proposal sent or awaiting deposit - follow up.</div>
                          </div>
                        )}
                        {stats.actionQueue.expiringDealsCount === 0 && stats.actionQueue.pendingAlgoStages === 0 && (
                          <div className="text-white/40 font-mono text-[11px]">No urgent items in queue.</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Active Sponsor Deals */}
                  {Array.isArray(stats?.activeSponsorDeals) && stats.activeSponsorDeals.length > 0 && (
                    <div className="rounded-2xl border border-[#D4AF37]/15 bg-[#0D121D] p-5 space-y-3">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                        Active Sponsor Contracts
                      </div>
                      <div className="divide-y divide-white/5">
                        {stats.activeSponsorDeals.map((d: Record<string, unknown>) => (
                          <div key={String(d.id)} className="flex items-center justify-between py-2.5 text-xs">
                            <span className="font-semibold text-[#F8FAFC]">{String(d.company_name)}</span>
                            <div className="flex items-center gap-3 font-mono text-white/50">
                              <span className="text-[#10B981] font-bold">${Number(d.monthly_value).toLocaleString()}/mo</span>
                              {d.contract_end_date && (
                                <span>Expires {new Date(String(d.contract_end_date)).toLocaleDateString()}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Top Campaigns */}
                  {Array.isArray(stats?.topCampaigns) && stats.topCampaigns.length > 0 && (
                    <div className="rounded-2xl border border-[#38BDF8]/15 bg-[#0D121D] p-5 space-y-3">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                        Top Performing /go/ Campaigns
                      </div>
                      <div className="divide-y divide-white/5">
                        {stats.topCampaigns.map((c: Record<string, unknown>) => (
                          <div key={String(c.slug)} className="flex items-center justify-between py-2.5 text-xs">
                            <span className="font-mono text-[#F8FAFC]">/go/{String(c.slug)}</span>
                            <div className="flex items-center gap-3 font-mono text-white/50">
                              <span className="text-[#38BDF8]">{Number(c.click_count ?? 0).toLocaleString()} clicks</span>
                              {c.conversion_count != null && (
                                <span className="text-[#10B981]">{Number(c.conversion_count).toLocaleString()} conv.</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CEO & COO Executive Command Launchpad */}
                  <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                        Executive CEO &amp; COO Operations Control
                      </div>
                      <span className="font-mono text-[10px] text-emerald-400">
                        Role: {sessionInfo.role} · Zero-Custody Stack
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isBossOrAdmin && (
                        <button
                          type="button"
                          onClick={() => setCommandSubTab("team")}
                          className="rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1.5 font-mono text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] transition cursor-pointer"
                        >
                          Delegate Employee Seats &amp; Roles
                        </button>
                      )}
                      {canOverview && (
                        <button
                          type="button"
                          onClick={() => setCommandSubTab("site")}
                          className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-300 hover:bg-emerald-500 hover:text-[#06080D] transition cursor-pointer"
                        >
                          Sync Trustpilot &amp; Pixels
                        </button>
                      )}
                      {canLeads && (
                        <button
                          type="button"
                          onClick={() => setCommandSubTab("visitors")}
                          className="rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#06080D] transition cursor-pointer"
                        >
                          Inspect 360° Funnel &amp; SLA
                        </button>
                      )}
                      {hasCrmPermission(sessionInfo.permissions, "sponsors") && (
                        <button
                          type="button"
                          onClick={() => setTab("sponsors")}
                          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:border-[#D4AF37] transition cursor-pointer"
                        >
                          Manage Broker Ads &amp; Slots
                        </button>
                      )}
                      {canBroadcast && (
                        <button
                          type="button"
                          onClick={() => {
                            setTab("automation");
                            setAutomationSubTab("broadcast");
                          }}
                          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:border-[#D4AF37] transition cursor-pointer"
                        >
                          Telegram 24/7 Auto-Pilot
                        </button>
                      )}
                      {canAiOps && (
                        <button
                          type="button"
                          onClick={() => {
                            setTab("automation");
                            setAutomationSubTab("ops");
                          }}
                          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:border-emerald-400 transition cursor-pointer"
                        >
                          Token Governor &amp; 16-Agent Wire
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Nav tiles */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { label: "Active Campaigns", value: stats?.activeCampaigns ?? " - ", color: "text-[#38BDF8]" },
                      { label: "Active Partners", value: stats?.activePartners ?? " - ", color: "text-[#D4AF37]" },
                      { label: "Active Sponsor Slots", value: stats?.activeSponsor ? "Yes" : "None", color: "text-[#F8FAFC]" },
                      { label: "Sponsor MRR", value: stats?.sponsorMrr != null ? `$${Number(stats.sponsorMrr).toLocaleString()}` : " - ", color: "text-[#10B981]" },
                    ].map((s) => (
                      <div key={s.label} className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06]">
                        <div className={`text-2xl font-black ${s.color}`}>{String(s.value)}</div>
                        <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mt-1">{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {effectiveCommandSubTab === "visitors" && <CrmCommandCenter />}
              {effectiveCommandSubTab === "academy" && <AcademyLearnersPanel />}
              {effectiveCommandSubTab === "site" && <SiteControlManager />}
              {effectiveCommandSubTab === "team" && <TeamAccessManager ownerEmail={sessionInfo.email} />}
            </div>
          )}

          {/* 2. PIPELINE & REVENUE FORECAST */}
          {tab === "pipeline" && (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "kanban" as const, label: "Pipeline & Ad ROI", allowed: hasCrmPermission(sessionInfo.permissions, "leads") },
                  { id: "intake" as const, label: "Intake Queue", allowed: hasCrmPermission(sessionInfo.permissions, "leads") },
                  { id: "leads" as const, label: "Leads Register", allowed: hasCrmPermission(sessionInfo.permissions, "leads") },
                  { id: "algos" as const, label: "Algo Projects", allowed: hasCrmPermission(sessionInfo.permissions, "algos") },
                ]
                  .filter((sub) => sub.allowed)
                  .map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setPipelineSubTab(sub.id)}
                      className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                        effectivePipelineSubTab === sub.id
                          ? "bg-[#D4AF37] text-[#06080D]"
                          : "border border-white/10 bg-[#0D121D] text-slate-300 hover:border-[#D4AF37]/40"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
              </div>

              {effectivePipelineSubTab === "kanban" && <DualKanbanCrm />}
              {effectivePipelineSubTab === "intake" && <IntakeQueue />}
              {effectivePipelineSubTab === "algos" && <CustomAlgoProjectRegister />}
              {effectivePipelineSubTab === "leads" && (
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
            </div>
          )}

          {/* 3. PRO & LICENSE MANAGER */}
          {tab === "pro_licenses" && <PaymentManager />}

          {/* 4. SPONSORS & AD MEDIA */}
          {tab === "sponsors" && (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "deals" as const, label: "Ad Deals & Media Inventory" },
                  { id: "legacy" as const, label: "Legacy Sponsors" },
                  { id: "partners" as const, label: "Broker Partners" },
                  { id: "campaigns" as const, label: "/go/ Campaigns" },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSponsorSubTab(sub.id)}
                    className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                      sponsorSubTab === sub.id
                        ? "bg-[#D4AF37] text-[#06080D]"
                        : "border border-white/10 bg-[#0D121D] text-slate-300 hover:border-[#D4AF37]/40"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {sponsorSubTab === "deals" && <SponsorAdDealsManager />}
              {sponsorSubTab === "legacy" && (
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
              {sponsorSubTab === "partners" && (
                <DataTable
                  rows={partners}
                  columns={[
                    { key: "broker_name", label: "Broker" }, { key: "regulation_tier", label: "Regulation" },
                    { key: "min_spread", label: "Spread" }, { key: "avg_latency", label: "Latency" },
                    { key: "rebate_per_lot", label: "Rebate/Lot" }, { key: "is_active", label: "Active" }
                  ]}
                />
              )}
              {sponsorSubTab === "campaigns" && (
                <div className="space-y-5">
                  <CampaignForm onSave={() => load("sponsors")} />
                  <DataTable
                    rows={campaigns}
                    columns={[
                      { key: "slug", label: "Slug" }, { key: "channel", label: "Channel" },
                      { key: "partner_or_brand", label: "Partner" }, { key: "destination_path", label: "Destination" },
                      { key: "clicks", label: "Clicks" }, { key: "is_active", label: "Active" }
                    ]}
                    onDelete={async id => { await adminFetch(`/api/admin/manage/campaigns/${id}`, { method: "DELETE" }); load("sponsors"); }}
                  />
                </div>
              )}
            </div>
          )}

          {/* 4B. COURSES & CURRICULUM CMS */}
          {tab === "courses" && <AdminCoursesManager />}

          {/* 5. WEBINARS & REGISTRATIONS */}
          {tab === "webinars" && <WebinarCrmManager />}

          {/* 6. NEWS & EDITORIAL DESK */}
          {tab === "editorial" && <BlogEditorialCms />}

          {/* 7. AUTOMATION & TELEGRAM DESK */}
          {tab === "automation" && (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "broadcast" as const, label: "Telegram & Broadcaster", allowed: hasCrmPermission(sessionInfo.permissions, "broadcast") },
                  { id: "ops" as const, label: "16-Role Team, Wire & Crons", allowed: hasCrmPermission(sessionInfo.permissions, "ai_ops") },
                ]
                  .filter((sub) => sub.allowed)
                  .map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setAutomationSubTab(sub.id)}
                      className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                        effectiveAutomationSubTab === sub.id
                          ? "bg-[#D4AF37] text-[#06080D]"
                          : "border border-white/10 bg-[#0D121D] text-slate-300 hover:border-[#D4AF37]/40"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
              </div>

              {effectiveAutomationSubTab === "broadcast" && <CommunityBroadcaster />}
              {effectiveAutomationSubTab === "ops" && <AdminAiAndTeamOps />}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
