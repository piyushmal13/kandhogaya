import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, KeyRound, LogIn, RefreshCw, Server, ShieldCheck, Terminal } from "lucide-react";
import { supabase } from "../../lib/supabase";

interface BridgeConnection {
  id: string;
  platform: string;
  brokerServer: string;
  accountLogin: string;
  status: string;
  maskedPassword: string;
  providerMode: string;
  lastSyncAt: string;
}

interface Mt5BridgePanelProps {
  proUnlocked: boolean;
  onRequirePro: () => void;
  userEmail?: string | null;
}

export const Mt5BridgePanel: React.FC<Mt5BridgePanelProps> = ({
  proUnlocked,
  onRequirePro,
  userEmail,
}) => {
  const [platform, setPlatform] = useState<"MT5" | "MT4">("MT5");
  const [brokerServer, setBrokerServer] = useState("");
  const [accountLogin, setAccountLogin] = useState("");
  const [investorPassword, setInvestorPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connections, setConnections] = useState<BridgeConnection[]>([]);

  const loadStatus = async () => {
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(
        `/api/journal/mt5-bridge${userEmail ? `?email=${encodeURIComponent(userEmail)}` : ""}`,
        { headers }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.data)) {
        setConnections(json.data);
      }
    } catch {
      // non-fatal
    }
  };

  useEffect(() => {
    if (proUnlocked) {
      void loadStatus();
    }
  }, [proUnlocked, userEmail]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      if (!token) {
        setErrorMsg("Sign in required to save an encrypted MT4/MT5 investor link. Use Sign In, or run the open-source Python MT5 Gateway directly with your sync token.");
        setSaving(false);
        return;
      }
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };

      const res = await fetch("/api/journal/mt5-bridge", {
        method: "POST",
        headers,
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
      setStatusMsg(
        json?.data?.metaApiConnected
          ? "Read-Only Cloud Bridge connected via MetaApi. Trades sync continuously."
          : "Read-Only Investor record saved securely (AES-256-GCM). For 100% free ($0) automatic push sync, attach IFXTradesGateway.mq4/.mq5 or run ifx-mt5-sync.py below."
      );
      setInvestorPassword("");
      await loadStatus();
    } catch (err: any) {
      setErrorMsg(err?.message || "Connection failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fi-terminal-card rounded-2xl bg-[#121D34] border border-[#D4AF37]/35 p-6 sm:p-8 space-y-6 shadow-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.12] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Read-Only MT4 / MT5 Investor Sync
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Connect MT4 or MT5 via Read-Only Investor Password
          </h2>
          <p className="text-xs text-[#CBD5E1] max-w-2xl">
            Enter your broker server, account login, and read-only Investor Password below to link your account securely (AES-256-GCM). Read-only credentials cannot place, modify, or close trades.
          </p>
        </div>
      </div>

      <form onSubmit={handleConnect} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[#CBD5E1] mb-1.5">
            Platform
          </label>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as "MT5" | "MT4")}
            className="w-full rounded-xl border border-white/20 bg-[#0B1221] px-3.5 py-3 font-mono text-xs text-white outline-none focus:border-[#D4AF37]"
          >
            <option value="MT5">MetaTrader 5 (MT5)</option>
            <option value="MT4">MetaTrader 4 (MT4)</option>
          </select>
        </div>
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[#CBD5E1] mb-1.5">
            Broker Server Name
          </label>
          <div className="relative">
            <Server className="h-3.5 w-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              required
              type="text"
              placeholder="e.g. ICMarketsSC-Live01"
              value={brokerServer}
              onChange={(e) => setBrokerServer(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-[#0B1221] pl-9 pr-3.5 py-3 font-mono text-xs text-white placeholder-[#94A3B8] outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[#CBD5E1] mb-1.5">
            Account Number / Login
          </label>
          <input
            required
            type="text"
            placeholder="e.g. 52104889"
            value={accountLogin}
            onChange={(e) => setAccountLogin(e.target.value)}
            className="w-full rounded-xl border border-white/20 bg-[#0B1221] px-3.5 py-3 font-mono text-xs text-white placeholder-[#94A3B8] outline-none focus:border-[#D4AF37]"
          />
        </div>
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[#CBD5E1] mb-1.5">
            Investor Password (Read-Only)
          </label>
          <div className="relative">
            <KeyRound className="h-3.5 w-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              required
              type="password"
              autoComplete="off"
              placeholder="Read-only password..."
              value={investorPassword}
              onChange={(e) => setInvestorPassword(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-[#0B1221] pl-9 pr-3.5 py-3 font-mono text-xs text-white placeholder-[#94A3B8] outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        <div className="md:col-span-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-[#CBD5E1]">
            Security notice: Only supply a <strong>Read-Only Investor Password</strong> generated in MT5 Tools &gt; Options &gt; Server. It cannot place or close trades.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-6 font-mono text-xs font-extrabold uppercase tracking-wider text-[#070B14] hover:brightness-110 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${saving ? "animate-spin" : ""}`} />
            {saving ? "Encrypting & Linking..." : "Save Read-Only Investor Link"}
          </button>
        </div>
      </form>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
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
              <LogIn className="h-3.5 w-3.5" /> Sign In
            </Link>
          )}
        </div>
      )}

      <details className="rounded-xl border border-white/10 bg-[#0B1221]/80 p-4 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700">
        <summary className="flex cursor-pointer items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
          <Terminal className="h-3.5 w-3.5" /> Open-Source MetaTrader 5 Python Read-Only Gateway (Direct Live Sync)
        </summary>
        <div className="mt-3 space-y-2 leading-relaxed">
          <p>
            Run our open-source read-only Python connector using the official <code className="rounded bg-white/10 px-1.5 py-0.5 [[data-theme=pearl]_&]:bg-slate-200">MetaTrader5</code> library on Windows/VPS to stream account balance, open positions, and closed deals straight into Tradebook Pro:
          </p>
          <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#05070B] p-3 font-mono text-[11px] text-emerald-300 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-900">
{`pip install -r scripts/requirements-mt5.txt
python scripts/mt5_gateway.py --login ${accountLogin || "37022525"} --investor-password "<READ_ONLY_PASSWORD>" --server "${brokerServer || "UltimaMarkets-Live 1"}" --sync-token "<YOUR_IFX_SYNC_TOKEN>"`}
          </pre>
        </div>
      </details>

      {connections.length > 0 && (
        <div className="space-y-2 border-t border-white/10 pt-4">
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#E6C86E]">
            Connected Read-Only Accounts ({connections.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="flex items-center justify-between rounded-xl border border-white/15 bg-[#0B1221] px-4 py-3 font-mono text-xs"
              >
                <div>
                  <div className="font-bold text-white">
                    {conn.platform} #{conn.accountLogin} · {conn.brokerServer}
                  </div>
                  <div className="text-[11px] text-[#CBD5E1]">
                    Investor Key: {conn.maskedPassword} · Mode: {conn.providerMode}
                  </div>
                </div>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                  {conn.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
