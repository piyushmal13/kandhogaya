import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  ChevronDown,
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

type BridgePlatform = "MT5" | "MT4" | "cTrader" | "Crypto" | "Indian" | "Other";

const PLATFORM_OPTIONS: ReadonlyArray<{
  value: BridgePlatform;
  label: string;
  isDirectBridge: boolean;
  hint: string;
}> = [
  {
    value: "MT5",
    label: "MT5",
    isDirectBridge: true,
    hint: "Read-only Investor Key cannot place or close trades.",
  },
  {
    value: "MT4",
    label: "MT4",
    isDirectBridge: true,
    hint: "Read-only Investor Key cannot place or close trades.",
  },
  {
    value: "cTrader",
    label: "cTrader",
    isDirectBridge: false,
    hint: "Drop a cTrader HTML/CSV statement or closed-trade screenshot—no broker password needed.",
  },
  {
    value: "Crypto",
    label: "Crypto (Binance/Bybit)",
    isDirectBridge: false,
    hint: "Upload a Binance, Bybit, or OKX trade history CSV, PDF, or screenshot.",
  },
  {
    value: "Indian",
    label: "Indian (Zerodha/Dhan)",
    isDirectBridge: false,
    hint: "Upload a Zerodha Kite, Dhan, or Fyers tradebook CSV, PDF, or screenshot.",
  },
  {
    value: "Other",
    label: "Other",
    isDirectBridge: false,
    hint: "Upload a PDF, HTML, XML, CSV statement or trade screenshot from any global broker.",
  },
];

interface BridgeConnection {
  id: string;
  platform: string;
  brokerServer: string;
  accountLogin: string;
  status: string;
  maskedPassword: string;
  providerMode: string;
  metaApiConnected?: boolean;
  lastSyncAt: string | null;
  balance?: number;
  currency?: string;
  lastSyncedCount?: number;
}

interface Mt5BridgePanelProps {
  proUnlocked: boolean;
  onRequirePro: () => void;
  userEmail?: string | null;
  onOpenImport?: () => void;
  onTradesSynced?: (meta?: { inserted?: number; balance?: number }) => void;
}

export const Mt5BridgePanel: React.FC<Mt5BridgePanelProps> = ({
  proUnlocked,
  userEmail,
  onOpenImport,
  onTradesSynced,
}) => {
  const [platform, setPlatform] = useState<BridgePlatform>("MT5");
  const [brokerServer, setBrokerServer] = useState("");
  const [accountLogin, setAccountLogin] = useState("");
  const [cloudReady,setCloudReady]=useState(false);
  const [investorPassword, setInvestorPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [fetchingToken, setFetchingToken] = useState(false);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"webhook" | "token" | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connections, setConnections] = useState<BridgeConnection[]>([]);

  const selectedPlatform =
    PLATFORM_OPTIONS.find((item) => item.value === platform) ?? PLATFORM_OPTIONS[0];

  const apiUrl = "/api";

  const webhookUrl = "https://api.ifxtrades.com/api/journal";

  const loadStatus = useCallback(async () => {
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) return;
      const res = await fetch(
        `${apiUrl}/journal/mt5-bridge${userEmail ? `?email=${encodeURIComponent(userEmail)}` : ""}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.data)) {
        setConnections(json.data);
        setCloudReady(json.meta?.cloudReady===true);
      } else throw Error();
    } catch {
      setCloudReady(false);
      setErrorMsg("Bridge status unavailable. Retry before importing.");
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
        setErrorMsg("Sign in required to retrieve your Sync Token.");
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
        throw new Error(json?.error || "Unable to retrieve Sync Token.");
      }

      setSyncToken(fetchedToken);
      await copyText(fetchedToken, "token");
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to retrieve Sync Token.");
    } finally {
      setFetchingToken(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlatform.isDirectBridge) return;

    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) {
        setErrorMsg("Sign in required to save an encrypted MT4/MT5 link.");
        setSaving(false);
        return;
      }

      const bridgePlatform: "MT5" | "MT4" = platform === "MT4" ? "MT4" : "MT5";
      const res = await fetch("/api/journal/mt5-bridge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          platform: bridgePlatform,
          brokerServer: brokerServer.trim(),
          accountLogin: accountLogin.trim(),
          investorPassword: investorPassword.trim(),
          email: userEmail || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to link account.");
      }

      const dealsCount = Number(json?.data?.syncedDealsCount ?? json?.data?.synced_count ?? 0);
      const balanceVal =
        typeof json?.data?.balance === "number" && Number.isFinite(json.data.balance)
          ? json.data.balance
          : undefined;
      setStatusMsg(
        !json?.data?.lastSyncAt ? "Account linked. History unconfirmed. Retry Sync History Now." : json?.data?.metaApiConnected
          ? dealsCount > 0
            ? `Linked via MetaApi. Initial pull synced ${dealsCount} trade(s).`
            : "History checked. No paired closed trades returned."
          : "Read-only key saved (AES-256-GCM). Open EA / Webhook Setup below or upload a statement."
      );
      setInvestorPassword("");
      await loadStatus();
      if (json?.data?.lastSyncAt) {
        onTradesSynced?.({ inserted: dealsCount, balance: balanceVal });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Connection failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncConnection = async (conn: BridgeConnection) => {
    setSyncingId(conn.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) {
        setErrorMsg("Sign in required to sync broker history.");
        return;
      }

      const res = await fetch(`${apiUrl}/journal/mt5-bridge/${encodeURIComponent(conn.id)}/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to sync broker history.");
      }

      const syncedCount = Number(json?.data?.synced_count ?? json?.data?.syncedDealsCount ?? 0);
      const balanceVal =
        typeof json?.data?.balance === "number" && Number.isFinite(json.data.balance)
          ? json.data.balance
          : undefined;
      const currencyCode = typeof json?.data?.currency === "string" ? json.data.currency : "";
      const mode = String(json?.data?.mode || "");
      const serverMsg = typeof json?.data?.message === "string" ? json.data.message : "";

      if (mode === "local_bridge") {
        setStatusMsg(
          serverMsg ||
            "Cloud MetaApi token is not active; use the 1-command Python/EA bridge or import statement."
        );
      } else if (syncedCount > 0) {
        const balanceSnippet =
          balanceVal !== undefined
            ? ` · Balance: ${currencyCode ? `${currencyCode} ` : "$"}${balanceVal.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`
            : "";
        setStatusMsg(
          `Synced ${syncedCount} closed trade(s) from ${conn.platform} #${conn.accountLogin}${balanceSnippet}.`
        );
      } else {
        setStatusMsg(
          serverMsg ||
            `Sync complete for ${conn.platform} #${conn.accountLogin}. No new closed trades found.`
        );
      }

      await loadStatus();
      if (mode !== "local_bridge") {
        onTradesSynced?.({ inserted: syncedCount, balance: balanceVal });
      }
    } catch (err: any) {
      await loadStatus();
      setErrorMsg(err?.message || "Failed to sync broker history.");
    } finally {
      setSyncingId(null);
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
        setErrorMsg("Sign in required to remove a linked account.");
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
        throw new Error(json?.error || "Unable to remove linked account.");
      }

      setConnections((prev) => prev.filter((item) => item.id !== conn.id));
      setStatusMsg(`Removed ${conn.platform} #${conn.accountLogin} (${conn.brokerServer}).`);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to remove linked account.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="Worldwide Broker Sync"
      className="fi-terminal-card rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-5 sm:p-7 space-y-5 shadow-2xl [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-200">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Worldwide Broker Sync</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            Link Broker Account or Import Statement
          </h2>
          <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
            Direct AES-256 read-only sync for MT4/MT5, or instant statement &amp; screenshot import for any global broker.
          </p>
        </div>

        {onOpenImport && (
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.05] px-4 font-mono text-xs font-bold text-[#F8FAFC] transition hover:border-[#D4AF37]/60 hover:bg-white/[0.1] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:bg-slate-100"
          >
            <FileUp className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
            <span>Upload PDF / Screenshot / CSV</span>
          </button>
        )}
      </div>

      <form onSubmit={handleConnect} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 items-end">
        <div>
          <label
            htmlFor="mt5-bridge-platform"
            className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
          >
            Platform
          </label>
          <select
            id="mt5-bridge-platform"
            value={platform}
            onChange={(e) => {
              setPlatform(e.target.value as BridgePlatform);
              setErrorMsg(null);
            }}
            className="w-full rounded-xl border border-white/20 bg-[#05070B] px-3.5 py-2.5 font-mono text-xs text-[#F8FAFC] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
          >
            {PLATFORM_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {selectedPlatform.isDirectBridge && cloudReady ? (
          <>
            <div>
              <label
                htmlFor="mt5-bridge-server"
                className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
              >
                Broker / Server
              </label>
              <div className="relative">
                <Server
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="mt5-bridge-server"
                  required
                  type="text"
                  placeholder="e.g. ICMarketsSC-Live01"
                  value={brokerServer}
                  onChange={(e) => setBrokerServer(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-[#05070B] py-2.5 pl-9 pr-3 font-mono text-xs text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="mt5-bridge-login"
                className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
              >
                Account Login
              </label>
              <input
                id="mt5-bridge-login"
                required
                type="text"
                placeholder="e.g. 37022525"
                value={accountLogin}
                onChange={(e) => setAccountLogin(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-[#05070B] px-3.5 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
              />
            </div>

            <div>
              <label
                htmlFor="mt5-bridge-password"
                className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
              >
                Read-Only Key
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="mt5-bridge-password"
                  required
                  type="password"
                  autoComplete="off"
                  placeholder="Investor password"
                  value={investorPassword}
                  onChange={(e) => setInvestorPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-[#05070B] py-2.5 pl-9 pr-3 font-mono text-xs text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
                />
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                Use only your investor password. Linking sends it to MetaApi and stores it encrypted for history sync. Never enter a trading password.
              </p>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-5 font-mono text-xs font-extrabold uppercase tracking-wider text-[#05070B] transition hover:brightness-110 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:from-[#B48210] [[data-theme=pearl]_&]:via-[#9A6F0C] [[data-theme=pearl]_&]:to-[#7C5806] [[data-theme=pearl]_&]:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${saving ? "animate-spin" : ""}`} aria-hidden="true" />
                <span>{saving ? "Linking..." : "Link Account"}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="sm:col-span-1 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.1] bg-[#05070B] px-4 py-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
            <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              {selectedPlatform.isDirectBridge?"Cloud login unavailable. Sign in or use statement import or the EA below.":selectedPlatform.hint}
            </p>
            {onOpenImport && (
              <button
                type="button"
                onClick={onOpenImport}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-4 font-mono text-xs font-extrabold uppercase tracking-wider text-[#05070B] transition hover:brightness-110 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:from-[#B48210] [[data-theme=pearl]_&]:via-[#9A6F0C] [[data-theme=pearl]_&]:to-[#7C5806] [[data-theme=pearl]_&]:text-white"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Screenshot, PDF or CSV</span>
              </button>
            )}
          </div>
        )}
      </form>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-900">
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
        <div className="space-y-3 border-t border-white/[0.08] pt-4 [[data-theme=pearl]_&]:border-slate-200">
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
            Linked Accounts (<span className="tabular-nums">{connections.length}</span>)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#05070B] px-4 py-3 font-mono text-xs [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="truncate font-bold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                    {conn.platform} #{conn.accountLogin} · {conn.brokerServer}
                  </div>
                  <div className="truncate text-[11px] text-[#CBD5E1] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                    {conn.status} · {conn.lastSyncAt ? "Last saved sync "+new Date(conn.lastSyncAt).toLocaleString()+" · "+(conn.lastSyncedCount??0)+" closed trades" : "No confirmed sync"}
                    {typeof conn.balance === "number"
                      ? ` · Bal: ${conn.currency ? `${conn.currency} ` : "$"}${conn.balance.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      : ""}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                    onClick={() => handleSyncConnection(conn)}
                    disabled={syncingId === conn.id || deletingId === conn.id}
                    aria-label={`Sync History Now for ${conn.platform} ${conn.accountLogin}`}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 text-[10px] font-bold uppercase text-[#E6C25A] hover:bg-[#D4AF37]/25 transition cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-amber-400 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:bg-amber-100"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${syncingId === conn.id ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>{syncingId === conn.id ? "Syncing..." : "Sync History Now"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConnection(conn)}
                    disabled={deletingId === conn.id || syncingId === conn.id}
                    aria-label={`Remove ${conn.platform} ${conn.accountLogin}`}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-300 hover:bg-rose-500/20 transition cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800 [[data-theme=pearl]_&]:hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{deletingId === conn.id ? "Removing..." : "Remove"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <details className="group rounded-xl border border-white/[0.1] bg-[#05070B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-mono text-xs font-semibold text-[#D1D5DB] transition hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [&::-webkit-details-marker]:hidden [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900">
          <span>Developer / EA Webhook Setup (Optional)</span>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-200 group-open:rotate-180 [[data-theme=pearl]_&]:text-slate-500"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-3 border-t border-white/[0.08] px-4 py-3.5 [[data-theme=pearl]_&]:border-slate-200">
          <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            Allow https://api.ifxtrades.com in MetaTrader WebRequest. Keep the default API base URL and paste your private Sync Token in the EA settings. MT5 checks up to 120 closed trades from the last 90 days on attachment. Use statement import for older history.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/downloads/IFXTradesGateway.mq5"
              download="IFXTradesGateway.mq5"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 font-mono text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20 transition [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800 [[data-theme=pearl]_&]:hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>MT5 EA (.mq5)</span>
            </a>

            <a
              href="/downloads/IFXTradesGateway.mq4"
              download="IFXTradesGateway.mq4"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-400/10 px-3 font-mono text-[11px] font-bold text-sky-300 hover:bg-sky-400/20 transition [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800 [[data-theme=pearl]_&]:hover:bg-sky-100"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>MT4 EA (.mq4)</span>
            </a>

            <button
              type="button"
              onClick={handleCopyWebhook}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.06] px-3 font-mono text-[11px] font-semibold text-[#F8FAFC] hover:bg-white/[0.12] transition cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:bg-slate-100"
            >
              {copiedField === "webhook" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
              ) : (
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedField === "webhook" ? "EA base URL copied" : "Copy EA base URL"}</span>
            </button>

            <button
              type="button"
              onClick={handleCopySyncToken}
              disabled={fetchingToken}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 font-mono text-[11px] font-bold text-[#E6C25A] hover:bg-[#D4AF37]/25 transition cursor-pointer disabled:opacity-50 [[data-theme=pearl]_&]:border-amber-400 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:bg-amber-50"
            >
              {copiedField === "token" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {fetchingToken
                  ? "Fetching..."
                  : copiedField === "token"
                    ? "Token Copied"
                    : "Copy Sync Token"}
              </span>
            </button>
          </div>
        </div>
      </details>
    </section>
  );
};
