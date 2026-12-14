import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  KeyRound,
  Link2,
  LogIn,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

interface BridgeConnection {
  id: string;
  platform: string;
  brokerServer: string;
  accountLogin: string;
  status: string;
  maskedPassword: string;
  providerMode: string;
  metaApiConnected?: boolean;
  lastSyncAt: string;
}

interface Mt5BridgePanelProps {
  proUnlocked: boolean;
  onRequirePro: () => void;
  userEmail?: string | null;
  onOpenImport?: () => void;
}

export const Mt5BridgePanel: React.FC<Mt5BridgePanelProps> = ({
  proUnlocked,
  userEmail,
  onOpenImport,
}) => {
  const [platform, setPlatform] = useState<"MT5" | "MT4">("MT5");
  const [brokerServer, setBrokerServer] = useState("");
  const [accountLogin, setAccountLogin] = useState("");
  const [investorPassword, setInvestorPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [fetchingToken, setFetchingToken] = useState(false);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"webhook" | "token" | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connections, setConnections] = useState<BridgeConnection[]>([]);

  const webhookUrl =
    typeof window !== "undefined" && window.location?.origin
      ? `${window.location.origin}/api/journal/ingest-mt5`
      : "/api/journal/ingest-mt5";

  const loadStatus = useCallback(async () => {
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) return;
      const res = await fetch(
        `/api/journal/mt5-bridge${userEmail ? `?email=${encodeURIComponent(userEmail)}` : ""}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.data)) {
        setConnections(json.data);
      }
    } catch {
      // non-fatal
    }
  }, [userEmail]);

  useEffect(() => {
    if (proUnlocked || userEmail) {
      void loadStatus();
    }
  }, [proUnlocked, userEmail, loadStatus]);

  useEffect(() => {
    if (!copiedField) return;
    const timer = window.setTimeout(() => setCopiedField(null), 2400);
    return () => window.clearTimeout(timer);
  }, [copiedField]);

  const copyText = async (value: string, field: "webhook" | "token") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
    } catch {
      setErrorMsg("Clipboard write blocked by browser. Please copy manually.");
    }
  };

  const handleCopyWebhook = async () => {
    setErrorMsg(null);
    await copyText(webhookUrl, "webhook");
  };

  const handleCopySyncToken = async () => {
    setErrorMsg(null);
    if (syncToken) {
      await copyText(syncToken, "token");
      return;
    }

    setFetchingToken(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const accessToken = sess?.session?.access_token;
      if (!accessToken) {
        setErrorMsg("Sign in required to retrieve your Personal Sync Token.");
        return;
      }

      const res = await fetch("/api/journal/sync-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const json = await res.json().catch(() => null);
      const fetchedToken = json?.data?.sync_token;
      if (!res.ok || !json?.success || typeof fetchedToken !== "string" || !fetchedToken) {
        throw new Error(json?.error || "Unable to retrieve Personal Sync Token.");
      }

      setSyncToken(fetchedToken);
      await copyText(fetchedToken, "token");
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to retrieve Personal Sync Token.");
    } finally {
      setFetchingToken(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) {
        setErrorMsg(
          "Sign in required to save an encrypted MT4/MT5 investor link. Use Sign In to link your account or import a statement."
        );
        setSaving(false);
        return;
      }

      const res = await fetch("/api/journal/mt5-bridge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          platform,
          brokerServer: brokerServer.trim(),
          accountLogin: accountLogin.trim(),
          investorPassword: investorPassword.trim(),
          email: userEmail || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to connect Read-Only Investor Bridge.");
      }

      const dealsCount = Number(json?.data?.syncedDealsCount || 0);
      setStatusMsg(
        json?.data?.metaApiConnected
          ? dealsCount > 0
            ? `Read-Only Cloud Bridge connected via MetaApi. Initial pull synced ${dealsCount} deal(s).`
            : "Read-Only Cloud Bridge connected via MetaApi. Trades sync continuously."
          : "Read-Only Investor link saved securely (AES-256-GCM). Use the 1-Click Zero-CLI Auto-Sync EA or Statement Import below."
      );
      setInvestorPassword("");
      await loadStatus();
    } catch (err: any) {
      setErrorMsg(err?.message || "Connection failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConnection = async (conn: BridgeConnection) => {
    setDeletingId(conn.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) {
        setErrorMsg("Sign in required to remove a connected MT4/MT5 account.");
        return;
      }

      const res = await fetch(`/api/journal/mt5-bridge/${encodeURIComponent(conn.id)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to remove connected account.");
      }

      setConnections((prev) => prev.filter((item) => item.id !== conn.id));
      setStatusMsg(`Removed ${conn.platform} #${conn.accountLogin} (${conn.brokerServer}).`);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to remove connected account.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fi-terminal-card rounded-2xl bg-[#0B101B] border border-[#D4AF37]/30 p-6 sm:p-8 space-y-6 shadow-2xl [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.1] pb-5 [[data-theme=pearl]_&]:border-slate-200">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Read-Only MT4 / MT5 Investor Sync
          </div>
          <h2 className="text-xl font-bold text-[#F8FAFC] tracking-tight [[data-theme=pearl]_&]:text-slate-900">
            Connect MT4 or MT5 via Read-Only Investor Password
          </h2>
          <p className="text-xs text-[#D1D5DB] max-w-2xl [[data-theme=pearl]_&]:text-slate-700">
            Enter your broker server, account login, and read-only Investor Password below to link your account securely (AES-256-GCM). Read-only credentials cannot place, modify, or close trades.
          </p>
        </div>
      </div>

      <form onSubmit={handleConnect} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label
            htmlFor="mt5-bridge-platform"
            className="block font-mono text-[11px] uppercase tracking-wider text-[#D1D5DB] mb-1.5 [[data-theme=pearl]_&]:text-slate-700"
          >
            Platform
          </label>
          <select
            id="mt5-bridge-platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value as "MT5" | "MT4")}
            className="w-full rounded-xl border border-white/20 bg-[#05070B] px-3.5 py-3 font-mono text-xs text-[#F8FAFC] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
          >
            <option value="MT5">MetaTrader 5 (MT5)</option>
            <option value="MT4">MetaTrader 4 (MT4)</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="mt5-bridge-server"
            className="block font-mono text-[11px] uppercase tracking-wider text-[#D1D5DB] mb-1.5 [[data-theme=pearl]_&]:text-slate-700"
          >
            Broker Server Name
          </label>
          <div className="relative">
            <Server className="h-3.5 w-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 [[data-theme=pearl]_&]:text-slate-500" aria-hidden="true" />
            <input
              id="mt5-bridge-server"
              required
              type="text"
              placeholder="e.g. UltimaMarkets-Live 1"
              value={brokerServer}
              onChange={(e) => setBrokerServer(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-[#05070B] pl-9 pr-3.5 py-3 font-mono text-xs text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="mt5-bridge-login"
            className="block font-mono text-[11px] uppercase tracking-wider text-[#D1D5DB] mb-1.5 [[data-theme=pearl]_&]:text-slate-700"
          >
            Account Number / Login
          </label>
          <input
            id="mt5-bridge-login"
            required
            type="text"
            placeholder="e.g. 37022525"
            value={accountLogin}
            onChange={(e) => setAccountLogin(e.target.value)}
            className="w-full rounded-xl border border-white/20 bg-[#05070B] px-3.5 py-3 font-mono text-xs text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
          />
        </div>
        <div>
          <label
            htmlFor="mt5-bridge-password"
            className="block font-mono text-[11px] uppercase tracking-wider text-[#D1D5DB] mb-1.5 [[data-theme=pearl]_&]:text-slate-700"
          >
            Investor Password (Read-Only)
          </label>
          <div className="relative">
            <KeyRound className="h-3.5 w-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 [[data-theme=pearl]_&]:text-slate-500" aria-hidden="true" />
            <input
              id="mt5-bridge-password"
              required
              type="password"
              autoComplete="off"
              placeholder="Read-only password..."
              value={investorPassword}
              onChange={(e) => setInvestorPassword(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-[#05070B] pl-9 pr-3.5 py-3 font-mono text-xs text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
            />
          </div>
        </div>

        <div className="md:col-span-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            Security notice: Only supply a <strong>Read-Only Investor Password</strong> generated in MT5 Tools &gt; Options &gt; Server. It cannot place or close trades.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-6 font-mono text-xs font-extrabold uppercase tracking-wider text-[#05070B] hover:brightness-110 cursor-pointer disabled:opacity-50 [[data-theme=pearl]_&]:from-[#B48210] [[data-theme=pearl]_&]:via-[#9A6F0C] [[data-theme=pearl]_&]:to-[#7C5806] [[data-theme=pearl]_&]:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${saving ? "animate-spin" : ""}`} aria-hidden="true" />
            {saving ? "Encrypting & Linking..." : "Save Read-Only Investor Link"}
          </button>
        </div>
      </form>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-900">
          <span>{errorMsg}</span>
          {errorMsg.toLowerCase().includes("sign in") && (
            <Link
              to="/login"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#05070B] [[data-theme=pearl]_&]:bg-[#0F172A] [[data-theme=pearl]_&]:text-white"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign In
            </Link>
          )}
        </div>
      )}

      {connections.length > 0 && (
        <div className="space-y-4 border-t border-white/10 pt-5 [[data-theme=pearl]_&]:border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
              Connected Read-Only Accounts ({connections.length})
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#05070B] px-4 py-3.5 font-mono text-xs [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-bold text-[#F8FAFC] truncate tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                    {conn.platform} #{conn.accountLogin} · {conn.brokerServer}
                  </div>
                  <div className="text-[11px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                    Investor Key: {conn.maskedPassword} · Mode: {conn.providerMode}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      conn.status === "connected"
                        ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                        : "border-sky-400/35 bg-sky-400/10 text-sky-300 [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800"
                    }`}
                  >
                    {conn.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteConnection(conn)}
                    disabled={deletingId === conn.id}
                    aria-label={`Remove ${conn.platform} ${conn.accountLogin}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[10px] font-bold uppercase text-rose-300 hover:bg-rose-500/20 transition cursor-pointer disabled:opacity-50 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800 [[data-theme=pearl]_&]:hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{deletingId === conn.id ? "Removing..." : "Remove"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#D4AF37]/30 bg-[#05070B]/90 p-4 space-y-3 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50/60">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                  1-Click Zero-CLI Auto-Sync Options
                </div>
                <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Attach our read-only Expert Advisor in MT5/MT4 with your Webhook URL and Personal Sync Token—zero terminal or Python setup required.
                </p>
              </div>
              {onOpenImport && (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-[#05070B] hover:bg-[#E6C25A] transition cursor-pointer [[data-theme=pearl]_&]:bg-[#9A6F0C] [[data-theme=pearl]_&]:text-white [[data-theme=pearl]_&]:hover:bg-[#7C5806]"
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Import MT4/MT5 Statement Now
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="/downloads/IFXTradesGateway.mq5"
                download="IFXTradesGateway.mq5"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3.5 font-mono text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20 transition [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800 [[data-theme=pearl]_&]:hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                MT5 Auto-Sync EA (.mq5)
              </a>

              <a
                href="/downloads/IFXTradesGateway.mq4"
                download="IFXTradesGateway.mq4"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-400/10 px-3.5 font-mono text-[11px] font-bold text-sky-300 hover:bg-sky-400/20 transition [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800 [[data-theme=pearl]_&]:hover:bg-sky-100"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                MT4 Auto-Sync EA (.mq4)
              </a>

              <button
                type="button"
                onClick={handleCopyWebhook}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.06] px-3.5 font-mono text-[11px] font-semibold text-[#F8FAFC] hover:bg-white/[0.12] transition cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:bg-slate-100"
              >
                {copiedField === "webhook" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedField === "webhook" ? "Webhook URL Copied" : "Copy Webhook URL"}</span>
              </button>

              <button
                type="button"
                onClick={handleCopySyncToken}
                disabled={fetchingToken}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3.5 font-mono text-[11px] font-bold text-[#E6C25A] hover:bg-[#D4AF37]/25 transition cursor-pointer disabled:opacity-50 [[data-theme=pearl]_&]:border-amber-400 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:bg-amber-50"
              >
                {copiedField === "token" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {fetchingToken
                    ? "Fetching Token..."
                    : copiedField === "token"
                      ? "Personal Sync Token Copied"
                      : "Copy Personal Sync Token"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
