import React, { useState, useEffect } from "react";
import {
  Send,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Loader2,
  MessageSquare,
  Globe2,
  Copy,
  Check,
  ShieldCheck,
  Zap,
  Layers,
  ChevronRight
} from "lucide-react";
import { BRANDING } from "../../constants/branding";

interface BroadcasterStatus {
  dispatch_enabled: boolean;
  telegram: {
    configured: boolean;
    connected: boolean;
    bot_username?: string | null;
    target_channel: string;
    status: string;
  };
  whatsapp: {
    configured: boolean;
    mode: string;
    target_community: string;
    status: string;
  };
  n8n_bridge: {
    configured: boolean;
    status: string;
  };
  last_broadcast?: any;
}

interface BroadcastHistoryItem {
  id: string;
  recipient: string;
  channel: string;
  priority: string;
  payload: any;
  status: string;
  sent_at: string | null;
  created_at: string;
}

export const CommunityBroadcaster: React.FC = () => {
  const [status, setStatus] = useState<BroadcasterStatus | null>(null);
  const [history, setHistory] = useState<BroadcastHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispatching, setDispatching] = useState(false);
  const [copied, setCopied] = useState(false);

  // Form State
  const [channel, setChannel] = useState<"ALL" | "TELEGRAM" | "WHATSAPP">("ALL");
  const [type, setType] = useState<"daily_brief" | "macro_alert" | "calendar_alert" | "webinar_alert" | "custom">("daily_brief");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("HIGH");

  // Previews
  const [previewTelegram, setPreviewTelegram] = useState("");
  const [previewWhatsApp, setPreviewWhatsApp] = useState("");
  const [whatsappDirectLink, setWhatsappDirectLink] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const adminKey = typeof window !== "undefined" ? sessionStorage.getItem("ifx_admin_key") || "" : "";

  // Fetch status and history
  const loadStatusAndHistory = async () => {
    setLoading(true);
    try {
      const [statusRes, histRes] = await Promise.all([
        fetch("/api/broadcast/status"),
        fetch("/api/broadcast/history", {
          headers: { "x-admin-key": adminKey }
        })
      ]);

      if (statusRes.ok) {
        const sJson = await statusRes.json();
        if (sJson.data) setStatus(sJson.data);
      }

      if (histRes.ok) {
        const hJson = await histRes.json();
        if (hJson.data) setHistory(hJson.data);
      }
    } catch {
      // Non-blocking
    } finally {
      setLoading(false);
    }
  };

  // Fetch preview when type or inputs change
  const refreshPreview = async () => {
    try {
      const params = new URLSearchParams();
      params.set("type", type);
      if (headline) params.set("headline", headline);
      if (body) params.set("body", body);

      const res = await fetch(`/api/broadcast/preview?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setPreviewTelegram(json.data.telegram_html);
          setPreviewWhatsApp(json.data.whatsapp_text);
          setWhatsappDirectLink(json.data.whatsapp_direct_link);
        }
      }
    } catch {
      // Retain fallback
    }
  };

  useEffect(() => {
    void loadStatusAndHistory();
  }, []);

  useEffect(() => {
    void refreshPreview();
  }, [type, headline, body]);

  // Handle Preset selection
  const selectPreset = (newType: typeof type) => {
    setType(newType);
    setHeadline("");
    setBody("");
    setFeedback(null);
  };

  // Dispatch only an explicitly authored message after admin authorization.
  const handleDispatch = async () => {
    if (!adminKey) {
      setFeedback({ type: "error", message: "Admin authorization is required before dispatch." });
      return;
    }
    if (!body.trim()) {
      setFeedback({ type: "error", message: "Add source-checked message content before dispatch. No default sample content is sent." });
      return;
    }

    setDispatching(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/broadcast/dispatch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": adminKey
        },
        body: JSON.stringify({
          channel,
          type,
          headline: headline.trim() || undefined,
          body: body.trim(),
          priority
        })
      });

      const json = await res.json();
      if (res.ok && json.data?.results) {
        const results = json.data.results;
        const messages: string[] = [];
        let delivered = 0;

        if (channel === "ALL" || channel === "TELEGRAM") {
          const sent = results.telegram?.sent === true;
          if (sent) delivered += 1;
          messages.push(sent ? "Telegram: sent" : `Telegram: not sent (${results.telegram?.error || "provider not configured"})`);
        }

        if (channel === "ALL" || channel === "WHATSAPP") {
          const sent = results.whatsapp?.sent === true;
          if (sent) delivered += 1;
          const whatsappMessage = results.whatsapp?.mode === "MANUAL_LINK_ONLY"
            ? "WhatsApp: manual link ready — not sent"
            : sent
              ? "WhatsApp: sent"
              : `WhatsApp: not sent (${results.whatsapp?.error || "provider not configured"})`;
          messages.push(whatsappMessage);
        }

        setFeedback({
          type: delivered > 0 ? "success" : "error",
          message: `${json.data.delivery_status || (delivered > 0 ? "PARTIAL" : "NOT SENT")} · ${messages.join(" · ")}`
        });
        if (delivered > 0) void loadStatusAndHistory();
      } else {
        setFeedback({
          type: "error",
          message: json.error || "Broadcast dispatch failed"
        });
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        message: err.message || "Network error while dispatching"
      });
    } finally {
      setDispatching(false);
    }
  };

  const copyToClipboard = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8">
      
      {/* Top Banner: Broadcast Engine Overview */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0D121D] to-[#06080D] border border-[#A66B45]/30 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#A66B45]/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#A66B45]/10 border border-[#A66B45]/30 text-[10px] font-mono font-bold text-[#A66B45]">
              <Radio className="w-3.5 h-3.5 animate-pulse text-[#C99A77]" />
              <span>LIVE COMMUNITY BROADCASTER &amp; TELEGRAM BOT ENGINE</span>
            </div>
            <h2 className="text-2xl font-black text-white uppercase tracking-tight">
              Automated Desk Dispatch System
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl font-normal leading-relaxed">
              Push real-time institutional morning briefs, breaking macro wire alerts, and economic calendar risk notices synchronously to the official Telegram Group/Channel and WhatsApp Community.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadStatusAndHistory()}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-mono text-white flex items-center gap-2 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#A66B45]" : ""}`} />
              Sync Status
            </button>
          </div>
        </div>

        {/* 3 Status Nodes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-white/[0.08] mt-6 relative z-10 font-mono text-xs">
          
          {/* Node 1: Telegram */}
          <div className="p-4 rounded-2xl bg-[#06080D]/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-[#C99A77]" /> Telegram Channel
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                status?.telegram.connected ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
              }`}>
                {status?.telegram.connected ? "CONNECTED" : (status?.telegram.configured ? "CONFIGURED · UNVERIFIED" : "NOT CONFIGURED")}
              </span>
            </div>
            <div className="text-white font-semibold text-sm">
              {status?.telegram.bot_username || "Bot username not verified"}
            </div>
            <div className="text-[10px] text-slate-400">
              Target: <span className="text-[#C99A77]">{status?.telegram.target_channel || "@ifxtrades_official"}</span>
            </div>
          </div>

          {/* Node 2: WhatsApp */}
          <div className="p-4 rounded-2xl bg-[#06080D]/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-400" /> WhatsApp Community
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${status?.whatsapp.configured ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-amber-500/10 text-amber-400 border-amber-500/30"}`}>
                {status?.whatsapp.configured ? "PROVIDER CONFIGURED" : "MANUAL LINK ONLY"}
              </span>
            </div>
            <div className="text-white font-semibold text-sm">
              {status?.whatsapp.configured ? "WhatsApp delivery configured" : "Community share link available"}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Link: <span className="text-emerald-400">{status?.whatsapp.target_community || BRANDING.whatsappCommunityUrl}</span>
            </div>
          </div>

          {/* Node 3: Automation Webhook */}
          <div className="p-4 rounded-2xl bg-[#06080D]/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#A66B45]" /> n8n Automation Bridge
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                status?.n8n_bridge.configured ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-white/10 text-slate-400"
              }`}>
                {status?.n8n_bridge.configured ? "CONFIGURED" : "NOT CONFIGURED"}
              </span>
            </div>
            <div className="text-white font-semibold text-sm">
              Event Relay Hook
            </div>
            <div className="text-[10px] text-slate-400">
              Provider configuration only; delivery is confirmed per response
            </div>
          </div>

        </div>
      </div>

      {/* Main 2-Column Grid: Composer + Messaging Preview · No dispatch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Dispatch Controls & Presets */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Quick Presets */}
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-white/10 space-y-4">
            <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A66B45]" /> 1-Click Message Presets
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => selectPreset("daily_brief")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "daily_brief"
                    ? "bg-[#A66B45]/15 border-[#A66B45] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-base">🌅</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Morning Brief</div>
                <div className="text-[9px] text-slate-400">Source-checked briefing</div>
              </button>

              <button
                type="button"
                onClick={() => selectPreset("macro_alert")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "macro_alert"
                    ? "bg-[#A66B45]/15 border-[#A66B45] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-base">🚨</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Macro Wire Flash</div>
                <div className="text-[9px] text-slate-400">Verified event update</div>
              </button>

              <button
                type="button"
                onClick={() => selectPreset("calendar_alert")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "calendar_alert"
                    ? "bg-[#A66B45]/15 border-[#A66B45] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-base">📅</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Tier-1 Calendar</div>
                <div className="text-[9px] text-slate-400">FOMC / NFP / CPI</div>
              </button>

              <button
                type="button"
                onClick={() => selectPreset("webinar_alert")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "webinar_alert"
                    ? "bg-[#A66B45]/15 border-[#A66B45] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-base">🎓</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Live Webinar</div>
                <div className="text-[9px] text-slate-400">Free Registration</div>
              </button>
            </div>
          </div>

          {/* Form Composer */}
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-white/10 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#C99A77]" /> Dispatch Configuration
              </h3>
              
              {/* Channel Selectors */}
              <div className="flex items-center gap-1 bg-[#06080D] p-1 rounded-xl border border-white/10 text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => setChannel("ALL")}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    channel === "ALL" ? "bg-[#A66B45] text-[#06080D]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Both Channels
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("TELEGRAM")}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    channel === "TELEGRAM" ? "bg-[#C99A77] text-[#06080D]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Telegram Only
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("WHATSAPP")}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    channel === "WHATSAPP" ? "bg-emerald-400 text-[#06080D]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  WhatsApp Only
                </button>
              </div>
            </div>

            {/* Headline Override */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Headline (Optional)
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Optional headline for this approved message…"
                className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-xs focus:outline-none focus:border-[#A66B45]/60 placeholder:text-slate-600"
              />
            </div>

            {/* Body Text Override */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Message Body (Required · Source-checked)
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={3}
                placeholder="Enter approved content. Include source and timestamp where relevant; no sample prices are inserted…"
                className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-sans text-xs focus:outline-none focus:border-[#A66B45]/60 placeholder:text-slate-600 leading-relaxed"
              />
            </div>

            {/* Priority Selector */}
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-[10px] text-slate-400 uppercase">Priority:</span>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="radio"
                  name="priority"
                  checked={priority === "HIGH"}
                  onChange={() => setPriority("HIGH")}
                  className="accent-[#A66B45]"
                />
                <span className="text-amber-400 font-bold">HIGH (Flash Alert)</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="radio"
                  name="priority"
                  checked={priority === "MEDIUM"}
                  onChange={() => setPriority("MEDIUM")}
                  className="accent-[#A66B45]"
                />
                <span>MEDIUM (Standard Brief)</span>
              </label>
            </div>

            {/* Feedback Banner */}
            {feedback && (
              <div className={`p-4 rounded-xl border text-xs font-mono flex items-start gap-3 ${
                feedback.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-red-500/10 border-red-500/30 text-red-300"
              }`}>
                {feedback.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />}
                <p className="leading-relaxed">{feedback.message}</p>
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleDispatch()}
                disabled={dispatching || !adminKey || !body.trim() || !status?.dispatch_enabled}
                className="flex-1 py-3.5 px-6 rounded-xl bg-[#A66B45] hover:bg-[#C99A77] text-[#06080D] font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#A66B45]/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {dispatching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Broadcasting to Community…</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Dispatch approved message to {channel === "ALL" ? "Telegram & WhatsApp" : channel}</span>
                  </>
                )}
              </button>
              {!body.trim() && <p className="w-full text-[10px] text-amber-300">Enter source-checked message content to enable dispatch.</p>}
              {!status?.dispatch_enabled && <p className="w-full text-[10px] text-amber-300">Server-side dispatch is disabled until BROADCASTS_ENABLED is explicitly enabled.</p>}
              {!adminKey && <p className="w-full text-[10px] text-amber-300">Admin authorization is required to dispatch.</p>}

              {whatsappDirectLink && body.trim() && (
                <a
                  href={whatsappDirectLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3.5 px-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold uppercase tracking-wider text-xs flex items-center gap-2 transition-all"
                  title="Open a prepared message in WhatsApp. This does not send it automatically."
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Open WhatsApp manually</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

          </div>

        </div>

        {/* Right Column: Live Dual Simulator (Telegram + WhatsApp) */}
        <div className="lg:col-span-5 space-y-6">
          
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-[#A66B45]" /> Message Preview · Nothing Sent Yet
              </h3>
              <button
                type="button"
                onClick={() => copyToClipboard(previewTelegram || previewWhatsApp)}
                className="text-[10px] font-mono text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy Content"}
              </button>
            </div>

            {/* Telegram Preview Bubble */}
            {(channel === "ALL" || channel === "TELEGRAM") && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#C99A77]">
                  <span className="flex items-center gap-1">
                    <Send className="w-3 h-3" /> Telegram Preview (@ifxtrades_official)
                  </span>
                  <span>HTML Mode</span>
                </div>

                <div className="p-4 rounded-2xl bg-[#17212B] border border-[#2B5278] shadow-inner text-xs text-white leading-relaxed font-sans space-y-2">
                  <div className="text-[10px] font-mono text-slate-400 pb-1 border-b border-white/10 flex items-center justify-between">
                    <span>IFXTrades Desk Bot</span>
                    <span>Just now</span>
                  </div>
                  <div
                    className="whitespace-pre-wrap text-[11px] text-slate-200"
                    dangerouslySetInnerHTML={{ __html: previewTelegram.replace(/<a /g, '<a class="text-[#C99A77] underline" ') }}
                  />
                </div>
              </div>
            )}

            {/* WhatsApp Preview Bubble */}
            {(channel === "ALL" || channel === "WHATSAPP") && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-emerald-400">
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" /> WhatsApp Community Preview
                  </span>
                  <span>Markdown Mode</span>
                </div>

                <div className="p-4 rounded-2xl bg-[#005C4B]/30 border border-[#005C4B] shadow-inner text-xs text-white leading-relaxed font-sans space-y-2">
                  <div className="text-[10px] font-mono text-emerald-300 pb-1 border-b border-emerald-500/20 flex items-center justify-between">
                    <span>IFXTrades Sovereign Community</span>
                    <span>Just now</span>
                  </div>
                  <div className="whitespace-pre-wrap text-[11px] text-emerald-100 font-sans">
                    {previewWhatsApp}
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Quick Setup Instructions for User */}
          <div className="p-5 rounded-2xl bg-[#06080D] border border-white/5 space-y-3 font-mono text-[11px] text-slate-400">
            <div className="text-white font-bold text-xs uppercase flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#A66B45]" /> Environment Setup Reference
            </div>
            <p className="text-[10px] leading-relaxed">
              To activate direct autonomous Telegram bot posting without human intervention:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[10px] text-slate-300">
              <li>Create a bot on Telegram via <span className="text-[#C99A77]">@BotFather</span> and copy the token.</li>
              <li>Add the bot as an <strong className="text-white">Admin</strong> to your channel/group.</li>
              <li>Add <code className="text-[#A66B45]">TELEGRAM_BOT_TOKEN</code> &amp; <code className="text-[#A66B45]">TELEGRAM_CHANNEL_ID</code> to your Vercel Environment Variables.</li>
            </ol>
          </div>

        </div>

      </div>

      {/* Broadcast Dispatch Audit Log */}
      <div className="space-y-4 pt-4 border-t border-white/[0.08]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" /> Recent Community Broadcasts
          </h3>
          <span className="text-[10px] font-mono text-slate-400">
            Audit Trail (notification_queue)
          </span>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-[#0D121D] border border-white/5 font-mono text-xs text-slate-500">
            No broadcast dispatches recorded yet. Use the presets above to send the first community update!
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-[#06080D] border-b border-white/10 text-slate-400 text-[10px] uppercase">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Headline / Summary</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 bg-[#0D121D]/50 text-slate-300">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        item.channel === "TELEGRAM" ? "bg-[#C99A77]/10 text-[#C99A77] border border-[#C99A77]/30" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                      }`}>
                        {item.channel}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-white font-semibold">
                      {item.payload?.type || "Broadcast"}
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate text-[11px]">
                      {item.payload?.headline || "Community update"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                        item.status === "SENT" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                      }`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};
