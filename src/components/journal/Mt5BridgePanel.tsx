import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Lock, RefreshCw, Server, ShieldCheck } from "lucide-react";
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
    if (!proUnlocked) {
      onRequirePro();
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess?.session?.access_token;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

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
          ? "Read-Only Investor Cloud Bridge connected cleanly via MetaApi. Trades will sync continuously."
          : "Read-Only Investor credentials encrypted (AES-256-GCM) and linked cleanly. Also pair IFXTradesGateway.mq5 for millisecond push backup."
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
    <div className="rounded-2xl bg-[#121D34] border border-[#D4AF37]/35 p-6 sm:p-8 space-y-6 shadow-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.12] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Read-Only Investor Auto-Sync (AES-256-GCM Encrypted)
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Automatic Broker Sync via Read-Only Investor Password
          </h2>
          <p className="text-xs text-[#CBD5E1] max-w-2xl">
            Connect your MT4/MT5 account using strictly your <strong>Read-Only Investor Password</strong> (never enter your master/trading password). IFXTrades polls closed/open positions automatically and updates your live dashboard analytics in real time.
          </p>
        </div>
        {!proUnlocked && (
          <button
            type="button"
            onClick={onRequirePro}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F3DC8E] to-[#D4AF37] px-5 py-2.5 font-mono text-xs font-bold uppercase text-[#070B14] cursor-pointer shrink-0"
          >
            <Lock className="h-3.5 w-3.5" /> Pro Pass ($10/mo) Required
          </button>
        )}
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
            {saving ? "Encrypting & Linking..." : proUnlocked ? "Connect Read-Only Account" : "Unlock Pro to Connect"}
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
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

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
