import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { getAdminAuthHeaders } from "@/lib/adminAuth";
import {
  CheckCircle,
  XCircle,
  Hourglass,
  ExternalLink,
  ShieldAlert,
  Tag,
  Trash2,
  Users,
  Plus,
  CreditCard,
  Copy,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { useAuth } from "@/contexts/AuthContext";

interface PaymentProof {
  id: string;
  user_id: string;
  plan: string;
  amount: number;
  screenshot_url: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

interface CouponItem {
  code: string;
  discountPct: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
}

interface SubItem {
  email: string;
  plan: string;
  source: string;
  couponCode?: string | null;
  startedAt: string;
  expiresAt: string;
  active: boolean;
}

interface DodoAdminConfig {
  enabled: boolean;
  env: "test" | "live";
  tradebook_product_id: string;
  academy_product_id: string;
  api_key_configured: boolean;
  webhook_secret_configured: boolean;
}

interface DodoAdminOrder {
  order_id: string;
  session_id: string | null;
  payment_id: string | null;
  subscription_id?: string | null;
  email: string;
  product_id: string;
  amount_usd: number;
  coupon_code?: string | null;
  env: "test" | "live";
  status: string;
  created_at: string;
}

export const PaymentManager = () => {
  const { userProfile } = useAuth();
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [actioningId, setActioningId] = useState<string | null>(null);

  // Coupons & 30-Day Pro CRM state
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [subs, setSubs] = useState<SubItem[]>([]);
  const [newCode, setNewCode] = useState("");
  const [newPct, setNewPct] = useState("100");
  const [newMaxUses, setNewMaxUses] = useState("50");
  const [grantEmail, setGrantEmail] = useState("");
  const [crmMsg, setCrmMsg] = useState<string | null>(null);
  const [dodoCfg, setDodoCfg] = useState<DodoAdminConfig>({
    enabled: true,
    env: "test",
    tradebook_product_id: "",
    academy_product_id: "",
    api_key_configured: false,
    webhook_secret_configured: false,
  });
  const [dodoOrders, setDodoOrders] = useState<DodoAdminOrder[]>([]);
  const [dodoSaving, setDodoSaving] = useState(false);

  const adminKeyHeader = (): Record<string, string> => getAdminAuthHeaders();

  const fetchCrmBilling = async () => {
    try {
      const headers = adminKeyHeader();
      const [cRes, sRes, dRes] = await Promise.all([
        fetch("/api/admin/coupons", { headers }),
        fetch("/api/admin/subscriptions", { headers }),
        fetch("/api/admin/payments/dodo", { headers }),
      ]);
      if (cRes.ok) {
        const cJson = await cRes.json();
        if (Array.isArray(cJson?.data)) setCoupons(cJson.data);
      }
      if (sRes.ok) {
        const sJson = await sRes.json();
        if (Array.isArray(sJson?.data)) setSubs(sJson.data);
      }
      if (dRes.ok) {
        const dJson = await dRes.json();
        if (dJson?.data?.config) setDodoCfg(dJson.data.config);
        if (Array.isArray(dJson?.data?.orders)) setDodoOrders(dJson.data.orders);
      }
    } catch {
      // non-fatal
    }
  };

  const handleSaveDodoConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setDodoSaving(true);
    try {
      const res = await fetch("/api/admin/payments/dodo", {
        method: "POST",
        headers: adminKeyHeader(),
        body: JSON.stringify({
          enabled: dodoCfg.enabled,
          env: dodoCfg.env,
          tradebook_product_id: dodoCfg.tradebook_product_id,
          academy_product_id: dodoCfg.academy_product_id,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.data) {
        setDodoCfg(json.data);
        setCrmMsg("Saved Dodo Payments CRM configuration.");
      } else {
        setCrmMsg(json?.error || "Failed saving Dodo Payments settings.");
      }
    } finally {
      setDodoSaving(false);
    }
  };

  const fetchProofs = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("payment_proofs")
        .select("*")
        .order("created_at", { ascending: false });

      if (filter !== "all") {
        query = query.eq("status", filter);
      }

      const { data, error } = await query;
      if (error) {
        if (error.code === "PGRST205" || error.code === "42P01" || error.message?.includes("payment_proofs")) {
          setProofs([]);
          return;
        }
        throw error;
      }
      setProofs(data || []);
    } catch {
      setProofs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchProofs();
    void fetchCrmBilling();
  }, [filter]);

  const handleAction = async (id: string, status: "approved" | "rejected") => {
    if (userProfile?.role !== "admin") return;
    setActioningId(id);
    try {
      const { error } = await supabase.from("payment_proofs").update({ status }).eq("id", id);
      if (error) throw error;
      setProofs((prev) => prev.filter((p) => p.id !== id));
    } finally {
      setActioningId(null);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;
    setCrmMsg(null);
    const parsedMaxUses = Number(newMaxUses);
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminKeyHeader() },
      body: JSON.stringify({
        code: newCode.trim().toUpperCase(),
        discountPct: Number.isFinite(Number(newPct)) ? Math.min(100, Math.max(1, Number(newPct))) : 20,
        maxUses: Number.isFinite(parsedMaxUses) && parsedMaxUses >= 0 ? parsedMaxUses : 50,
        active: true,
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setNewCode("");
      setCrmMsg(`Coupon ${json.data.code} (${json.data.discountPct}% off) saved.`);
      void fetchCrmBilling();
    } else {
      setCrmMsg(json?.error || "Enter valid x-admin-key to save coupon.");
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    await fetch(`/api/admin/coupons/${encodeURIComponent(code)}`, {
      method: "DELETE",
      headers: adminKeyHeader(),
    });
    void fetchCrmBilling();
  };

  const handleGrantSub = async (e: React.FormEvent, action: "grant_30d" | "grant_lifetime" = "grant_30d") => {
    e.preventDefault();
    if (!grantEmail.includes("@")) return;
    setCrmMsg(null);
    const res = await fetch("/api/admin/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminKeyHeader() },
      body: JSON.stringify({ email: grantEmail.trim(), action }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setGrantEmail("");
      setCrmMsg(
        action === "grant_lifetime"
          ? `Granted Lifetime Pro access to ${json.data.email}.`
          : `Granted 30-day Pro pass to ${json.data.email}.`
      );
      globalThis.dispatchEvent(new CustomEvent("ifx:pro-status-changed"));
      void fetchCrmBilling();
    } else {
      setCrmMsg(json?.error || "Unable to update subscription.");
    }
  };

  const handleRevokeSub = async (email: string) => {
    await fetch("/api/admin/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...adminKeyHeader() },
      body: JSON.stringify({ email, action: "revoke" }),
    });
    globalThis.dispatchEvent(new CustomEvent("ifx:pro-status-changed"));
    void fetchCrmBilling();
  };

  return (
    <div className="space-y-8">
      {/* 1. Promo Coupons & 30-Day Pro Subscription CRM Control */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Promo Coupons Builder */}
        <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#D4AF37]" /> Promo Coupons Manager
            </h2>
            <span className="font-mono text-[10px] text-slate-400">{coupons.length} active codes</span>
          </div>

          <form onSubmit={handleCreateCoupon} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              required
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              placeholder="CODE (e.g. VIP100)"
              className="sm:col-span-2 h-9 rounded-lg border border-white/10 bg-[#06080D] px-3 font-mono text-xs uppercase text-white focus:border-[#D4AF37] focus:outline-none"
            />
            <input
              type="number"
              min="1"
              max="100"
              value={newPct}
              onChange={(e) => setNewPct(e.target.value)}
              placeholder="% Off"
              className="h-9 rounded-lg border border-white/10 bg-[#06080D] px-3 font-mono text-xs text-white focus:border-[#D4AF37] focus:outline-none"
            />
            <button
              type="submit"
              className="h-9 inline-flex items-center justify-center gap-1 rounded-lg bg-[#D4AF37] px-3 font-mono text-[11px] font-bold uppercase text-[#06080D] hover:bg-[#E8CC91] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="divide-y divide-white/[0.06] max-h-56 overflow-y-auto">
            {coupons.map((c) => (
              <div key={c.code} className="py-2.5 flex items-center justify-between text-xs font-mono">
                <div>
                  <span className="font-bold text-[#D4AF37]">{c.code}</span>
                  <span className="ml-2 text-emerald-400">{c.discountPct}% OFF</span>
                  <span className="ml-2 text-slate-400">Uses: {c.usedCount}/{c.maxUses}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteCoupon(c.code)}
                  className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                  aria-label={`Delete ${c.code}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 30-Day Pro Subscription Directory */}
        <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#38BDF8]" /> 30-Day Pro Passes ({subs.length})
            </h2>
          </div>

          <form onSubmit={(e) => void handleGrantSub(e, "grant_30d")} className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="Grant Pro access to trader email..."
              className="h-9 min-w-[200px] flex-1 rounded-lg border border-white/10 bg-[#06080D] px-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
            />
            <button
              type="submit"
              className="h-9 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-3.5 font-mono text-[11px] font-bold uppercase text-[#F8FAFC] hover:bg-[#D4AF37] hover:text-[#06080D] cursor-pointer"
            >
              Grant 30d
            </button>
            <button
              type="button"
              onClick={(e) => void handleGrantSub(e as unknown as React.FormEvent, "grant_lifetime")}
              className="h-9 rounded-lg border border-emerald-500/45 bg-emerald-500/10 px-3.5 font-mono text-[11px] font-bold uppercase text-emerald-300 hover:bg-emerald-500 hover:text-[#06080D] cursor-pointer"
            >
              Lifetime
            </button>
          </form>

          {crmMsg && <p className="text-xs font-mono text-emerald-400">{crmMsg}</p>}

          <div className="divide-y divide-white/[0.06] max-h-56 overflow-y-auto">
            {subs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No active 30-day Pro passes recorded yet.
              </p>
            ) : (
              subs.map((s) => {
                const isExpired = Date.parse(s.expiresAt) <= Date.now() || !s.active;
                return (
                  <div key={s.email} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">{s.email}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {s.source} | Exp: {new Date(s.expiresAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase ${
                          isExpired
                            ? "bg-rose-500/10 text-rose-400"
                            : "bg-emerald-500/10 text-emerald-400"
                        }`}
                      >
                        {isExpired ? "Expired" : "Active"}
                      </span>
                      {!isExpired && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeSub(s.email)}
                          className="text-[10px] font-mono text-rose-400 hover:underline cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 2. Dodo Payments Gateway & Live Checkout Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={(e) => void handleSaveDodoConfig(e)} className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#D4AF37]" /> Dodo Payments Gateway
              <span
                className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                  dodoCfg.env === "live"
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "bg-slate-500/20 text-slate-300 border border-white/10"
                }`}
              >
                {dodoCfg.env === "live" ? "LIVE MODE" : "TEST MODE"}
              </span>
            </h2>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className={`px-2 py-0.5 rounded ${dodoCfg.api_key_configured ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300"}`}>
                API Key: {dodoCfg.api_key_configured ? "Ready" : "Set DODO_PAYMENTS_API_KEY"}
              </span>
              <span className={`px-2 py-0.5 rounded ${dodoCfg.webhook_secret_configured ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300"}`}>
                Webhook: {dodoCfg.webhook_secret_configured ? "Ready" : "Set DODO_PAYMENTS_WEBHOOK_SECRET"}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#06080D] p-3 text-[11px] font-mono flex items-center justify-between gap-2">
            <div className="truncate text-slate-300">
              Webhook URL: <span className="text-[#38BDF8]">https://www.ifxtrades.com/api/payments/dodo/webhook</span>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText("https://www.ifxtrades.com/api/payments/dodo/webhook");
                setCrmMsg("Copied Dodo Webhook URL.");
              }}
              className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[10px] text-white hover:border-[#D4AF37] cursor-pointer shrink-0"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Environment</label>
              <select
                value={dodoCfg.env}
                onChange={(e) => setDodoCfg((p) => ({ ...p, env: e.target.value === "live" ? "live" : "test" }))}
                className="h-9 w-full rounded-lg border border-white/10 bg-[#06080D] px-2.5 text-xs text-white"
              >
                <option value="test">Test Mode</option>
                <option value="live">Live Mode</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Tradebook Pro ID</label>
              <input
                type="text"
                value={dodoCfg.tradebook_product_id}
                onChange={(e) => setDodoCfg((p) => ({ ...p, tradebook_product_id: e.target.value }))}
                placeholder="pdt_..."
                className="h-9 w-full rounded-lg border border-white/10 bg-[#06080D] px-2.5 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Academy ID</label>
              <input
                type="text"
                value={dodoCfg.academy_product_id}
                onChange={(e) => setDodoCfg((p) => ({ ...p, academy_product_id: e.target.value }))}
                placeholder="pdt_... (optional)"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#06080D] px-2.5 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={dodoCfg.enabled}
                onChange={(e) => setDodoCfg((p) => ({ ...p, enabled: e.target.checked }))}
                className="accent-[#D4AF37]"
              />
              Enable Dodo Checkout on Site
            </label>
            <button
              type="submit"
              disabled={dodoSaving}
              className="h-9 rounded-lg bg-[#D4AF37] px-4 font-mono text-[11px] font-black uppercase text-[#06080D] hover:bg-[#E8CC91] cursor-pointer disabled:opacity-50"
            >
              {dodoSaving ? "Saving..." : "Save Dodo Config"}
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Dodo Payments Orders ({dodoOrders.length})
            </h2>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                Paid: {dodoOrders.filter((o) => o.status === "paid").length}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#38BDF8]/15 text-[#38BDF8]">
                Pro Activations: {subs.filter((s) => s.active && s.source === "dodo").length}
              </span>
              <span className={`px-2 py-0.5 rounded ${dodoCfg.webhook_secret_configured ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300"}`}>
                Webhook: {dodoCfg.webhook_secret_configured ? "Healthy" : "Unverified"}
              </span>
            </div>
          </div>
          <div className="divide-y divide-white/[0.06] max-h-56 overflow-y-auto">
            {dodoOrders.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No Dodo Payments checkout sessions recorded yet.
              </p>
            ) : (
              dodoOrders.map((ord) => (
                <div key={ord.order_id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">{ord.email || "Pending customer email"}</div>
                    <div className="font-mono text-[10px] text-slate-400 truncate">
                      {ord.order_id} · ${ord.amount_usd} · {ord.env.toUpperCase()}
                      {ord.coupon_code ? ` · ${ord.coupon_code}` : ""}
                      {ord.subscription_id ? ` · ${ord.subscription_id}` : ""}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase ${
                      ord.status === "paid"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : ord.status === "failed" || ord.status === "cancelled"
                        ? "bg-rose-500/15 text-rose-400"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {ord.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 3. On-Chain / Proof Fulfillment Queue */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pt-4 border-t border-white/10">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-emerald-500" />
            Payment Proof Queue
          </h2>
          <p className="text-xs text-slate-400 mt-1">Verify payment proofs and fulfill subscription entitlements.</p>
        </div>

        <div className="flex items-center gap-2 p-1 bg-white/5 border border-white/10 rounded-xl">
          {["all", "pending", "approved", "rejected"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f as any)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer",
                filter === f ? "bg-[#D4AF37] text-[#06080D]" : "text-gray-400 hover:text-white"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {(() => {
        if (loading) {
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-56 bg-white/5 rounded-2xl animate-pulse border border-white/5" />
              ))}
            </div>
          );
        }

        if (proofs.length > 0) {
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {proofs.map((proof) => (
                <div key={proof.id} className="p-6 rounded-2xl bg-[#0D121D] border border-white/10 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="text-[10px] font-mono text-gray-500 uppercase">Plan</div>
                        <div className="text-lg font-bold text-white">{proof.plan}</div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border border-white/10 text-slate-300">
                        {proof.status}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1.5 border-b border-white/5">
                        <span className="text-gray-500">Amount</span>
                        <span className="font-bold text-white">${proof.amount}</span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span className="text-gray-500">Submitted</span>
                        <span className="text-gray-400">
                          {new Date(proof.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <a
                      href={proof.screenshot_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-2 p-2.5 rounded-lg bg-white/5 border border-white/10 text-xs font-bold text-white hover:bg-white/10"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View Receipt
                    </a>

                    {proof.status === "pending" && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => handleAction(proof.id, "approved")}
                          disabled={actioningId === proof.id}
                          className="flex items-center justify-center gap-1.5 p-2.5 rounded-lg bg-emerald-500 text-black text-xs font-bold uppercase disabled:opacity-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleAction(proof.id, "rejected")}
                          disabled={actioningId === proof.id}
                          className="flex items-center justify-center gap-1.5 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold uppercase disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        }

        return (
          <div className="text-center py-16 border border-dashed border-white/10 rounded-2xl">
            <Hourglass className="w-10 h-10 text-gray-700 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-gray-400">Zero Pending Proofs</h3>
          </div>
        );
      })()}
    </div>
  );
};
