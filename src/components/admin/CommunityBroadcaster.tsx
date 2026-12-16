import React, { useState, useEffect } from "react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";
import {
  Send,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Clock,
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

function escapeHtmlChars(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sanitizes Telegram preview HTML strictly by escaping everything and selectively
 * restoring safe Telegram tags and http(s) links without event handlers or JS URLs.
 */
export function sanitizeTelegramPreviewHtml(rawHtml: string): string {
  const src = String(rawHtml || "");
  if (!src) return "";
  const anchors: string[] = [];
  const withPlaceholders = src.replace(
    /<a\s+[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi,
    (_m, dqHref, sqHref, label) => {
      const candidate = String(dqHref || sqHref || "").trim();
      if (!/^https?:\/\//i.test(candidate)) {
        return escapeHtmlChars(String(label || ""));
      }
      const safeHref = escapeHtmlChars(candidate);
      const safeLabel = escapeHtmlChars(String(label || candidate));
      const token = `__IFX_ANCHOR_${anchors.length}__`;
      anchors.push(
        `<a class="text-[#38BDF8] underline font-semibold" href="${safeHref}" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`
      );
      return token;
    }
  );

  let escaped = escapeHtmlChars(withPlaceholders);
  escaped = escaped
    .replace(/&lt;(b|strong|i|em|u|s|code|pre|blockquote)&gt;/gi, (_m, tag: string) => `<${tag.toLowerCase()}>`)
    .replace(/&lt;blockquote\s+expandable&gt;/gi, "<blockquote>")
    .replace(/&lt;\/(b|strong|i|em|u|s|code|pre|blockquote)&gt;/gi, (_m, tag: string) => `</${tag.toLowerCase()}>`)
    .replace(/&lt;br\s*\/?&gt;/gi, "<br />");

  anchors.forEach((anchorHtml, idx) => {
    escaped = escaped.replace(`__IFX_ANCHOR_${idx}__`, anchorHtml);
  });
  return escaped;
}

interface BroadcasterStatus {
  telegram: {
    configured: boolean;
    connected: boolean;
    bot_online?: boolean;
    bot_username?: string | null;
    target_channel: string;
    raw_target_id?: string | null;
    target_title?: string | null;
    source?: string;
    needs_chat_id_resolution?: boolean;
    auto_live?: boolean;
    status: string;
  };
  whatsapp: {
    configured: boolean;
    connected?: boolean;
    bridge_reachable?: boolean;
    bridge_configured?: boolean;
    bridge_url?: string | null;
    group_jid?: string | null;
    group_name?: string | null;
    paired_phone?: string | null;
    auto_live?: boolean;
    mode: string;
    target_community: string;
    status: string;
  };
  linkedin?: {
    configured: boolean;
    company_only?: boolean;
    personal_blocked?: boolean;
    author_urn: string | null;
    org_name?: string;
    org_page_url?: string;
    newsletter_series_title?: string;
    auto_publish_newsletters?: boolean;
    status: string;
  };
  ai_brain?: {
    configured: boolean;
    provider: string;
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
  const [channel, setChannel] = useState<"ALL" | "TELEGRAM" | "WHATSAPP" | "LINKEDIN">("ALL");
  const [type, setType] = useState<"daily_brief" | "macro_alert" | "calendar_alert" | "webinar_alert" | "custom">("daily_brief");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [generatingAi, setGeneratingAi] = useState(false);
  const [priority, setPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("HIGH");
  const [teamRole, setTeamRole] = useState<
    "auto" | "news_wire_editor" | "market_forecast" | "calendar_risk_officer" | "multi_market_pulse" | "commercial_desk_director" | "growth_poll_strategist" | "linkedin_thought_leader"
  >("auto");
  const [runningTeam, setRunningTeam] = useState(false);
  const [linkedinPillar, setLinkedinPillar] = useState<
    "macro_regime" | "quant_risk_math" | "execution_telemetry" | "algo_engineering" | "b2b_fintech_growth"
  >("macro_regime");
  const [linkedinTopic, setLinkedinTopic] = useState("");
  const [linkedinDraftText, setLinkedinDraftText] = useState("");
  const [linkedinDraftUrl, setLinkedinDraftUrl] = useState("https://www.ifxtrades.com/intelligence");
  const [linkedinShareLink, setLinkedinShareLink] = useState("");
  const [researchingLinkedIn, setResearchingLinkedIn] = useState(false);
  const [publishingLinkedIn, setPublishingLinkedIn] = useState(false);
  const [savingLiConfig, setSavingLiConfig] = useState(false);
  const [liOrgUrnInput, setLiOrgUrnInput] = useState("");
  const [liOrgPageUrlInput, setLiOrgPageUrlInput] = useState("https://www.linkedin.com/company/ifxtrades/");
  const [liNewsletterTitleInput, setLiNewsletterTitleInput] = useState("IFXTrades Institutional Desk Newsletter");
  const [liWebhookInput, setLiWebhookInput] = useState("");
  const [liAutoPublish, setLiAutoPublish] = useState(true);
  const [liPersonalBlocked, setLiPersonalBlocked] = useState(false);
  const [liWebsiteSources, setLiWebsiteSources] = useState<Array<{
    id: string;
    slug: string;
    source_type: string;
    title: string;
    summary: string;
    category: string;
    url: string;
  }>>([]);
  const [selectedLiSourceSlug, setSelectedLiSourceSlug] = useState("");
  const [tgTargetInput, setTgTargetInput] = useState("");
  const [savingTgConfig, setSavingTgConfig] = useState(false);
  const [waBridgeUrlInput, setWaBridgeUrlInput] = useState("");
  const [waBridgeSecretInput, setWaBridgeSecretInput] = useState("");
  const [waGroupJidInput, setWaGroupJidInput] = useState("");
  const [waPhonePairInput, setWaPhonePairInput] = useState("");
  const [waPairingCode, setWaPairingCode] = useState<string | null>(null);
  const [waQrDataUrl, setWaQrDataUrl] = useState<string | null>(null);
  const [waGroups, setWaGroups] = useState<Array<{ id: string; subject: string; isCommunity?: boolean; size?: number }>>([]);
  const [savingWaConfig, setSavingWaConfig] = useState(false);
  const [promos, setPromos] = useState<Array<{
    id: string;
    headline: string;
    body: string;
    link_url: string;
    cta_label: string;
    scheduled_at: string | null;
    status: string;
  }>>([]);
  const [promoHeadline, setPromoHeadline] = useState("");
  const [promoBody, setPromoBody] = useState("");
  const [promoLink, setPromoLink] = useState("https://t.me/c/1650734043/1084");
  const [promoCta, setPromoCta] = useState("Read Full Desk Note");
  const [promoSchedule, setPromoSchedule] = useState("");
  const [savingPromo, setSavingPromo] = useState(false);
  const [teamLogs, setTeamLogs] = useState<
    Array<{
      dedup_key: string;
      role: string;
      asset_scope: string;
      headline: string;
      status: string;
      sent_at: string;
      views?: number;
      clicks?: number;
      quality_score?: number;
      hook_style?: string;
      escalated?: boolean;
      whatsapp_sent?: boolean;
    }>
  >([]);
  const [adaptiveStrategy, setAdaptiveStrategy] = useState<{
    hookStyle?: string;
    escalateIntensity?: boolean;
    avgQualityScore?: number;
  } | null>(null);

  // Previews
  const [previewTelegram, setPreviewTelegram] = useState("");
  const [previewWhatsApp, setPreviewWhatsApp] = useState("");
  const [whatsappDirectLink, setWhatsappDirectLink] = useState("");
  const [dailyReport, setDailyReport] = useState<{
    date: string;
    eod_summary: string;
    telegram: { total: number; news: number; promos: number; forecasts: number; polls: number };
    linkedin: { total: number; pillars: string[] };
    whatsapp: { total: number };
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Fetch status and history
  const loadStatusAndHistory = async () => {
    setLoading(true);
    try {
      const [statusRes, histRes, teamRes, promosRes, reportRes, liRes] = await Promise.all([
        fetch("/api/broadcast/status", {
          headers: getAdminAuthHeaders()
        }),
        fetch("/api/broadcast/history", {
          headers: getAdminAuthHeaders()
        }),
        fetch("/api/broadcast/telegram-team", {
          headers: getAdminAuthHeaders()
        }),
        fetch("/api/broadcast/promos", {
          headers: getAdminAuthHeaders()
        }),
        fetch("/api/broadcast/daily-report", {
          headers: getAdminAuthHeaders()
        }),
        fetch("/api/broadcast/linkedin/company", {
          headers: getAdminAuthHeaders()
        })
      ]);
      if (liRes.ok) {
        const liJson = await liRes.json().catch(() => null);
        if (liJson?.data?.company) {
          const c = liJson.data.company;
          if (c.org_urn) setLiOrgUrnInput(c.org_urn);
          if (c.org_page_url) setLiOrgPageUrlInput(c.org_page_url);
          if (c.newsletter_series_title) setLiNewsletterTitleInput(c.newsletter_series_title);
          if (c.company_webhook_url) setLiWebhookInput(c.company_webhook_url);
          if (typeof c.auto_publish_newsletters === "boolean") setLiAutoPublish(c.auto_publish_newsletters);
          setLiPersonalBlocked(Boolean(c.personal_urn_blocked));
        }
        if (Array.isArray(liJson?.data?.sources)) {
          setLiWebsiteSources(liJson.data.sources);
        }
      }
      if (reportRes.ok) {
        const rJson = await reportRes.json().catch(() => null);
        if (rJson?.data) setDailyReport(rJson.data);
      }
      if (promosRes.ok) {
        const pJson = await promosRes.json().catch(() => null);
        if (pJson?.success && Array.isArray(pJson.data)) setPromos(pJson.data);
      }

      if (statusRes.ok) {
        const sJson = await statusRes.json();
        if (sJson.data) {
          setStatus(sJson.data);
          if (sJson.data.telegram?.raw_target_id) {
            setTgTargetInput(sJson.data.telegram.raw_target_id);
          }
          if (sJson.data.whatsapp?.bridge_url && !waBridgeUrlInput) {
            setWaBridgeUrlInput(sJson.data.whatsapp.bridge_url);
          }
          if (sJson.data.whatsapp?.group_jid && !waGroupJidInput) {
            setWaGroupJidInput(sJson.data.whatsapp.group_jid);
          }
        }
      }

      if (histRes.ok) {
        const hJson = await histRes.json();
        if (hJson.data) setHistory(hJson.data);
      }

      if (teamRes.ok) {
        const tJson = await teamRes.json();
        if (Array.isArray(tJson?.data?.logs)) setTeamLogs(tJson.data.logs);
        if (tJson?.data?.adaptive_strategy) setAdaptiveStrategy(tJson.data.adaptive_strategy);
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

  // Synthesize human-voice brief using free Gemini/Groq Desk Brain
  const handleGenerateAiBrief = async () => {
    setGeneratingAi(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/broadcast/generate-ai-brief", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          topic: headline || `Institutional ${type.replace("_", " ")} update`,
          channel: channel === "LINKEDIN" ? "LINKEDIN" : "COMMUNITY",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const d = json.data;
        if (d.headline) setHeadline(d.headline);
        const plainTg = typeof d.telegram_html === "string"
          ? d.telegram_html.replace(/<[^>]+>/g, "").trim()
          : "";
        const draftBody = d.whatsapp_text || d.linkedin_text || plainTg || d.body || "";
        if (draftBody) setBody(draftBody);
        if (d.telegram_html) setPreviewTelegram(d.telegram_html);
        if (d.whatsapp_text) setPreviewWhatsApp(d.whatsapp_text);
        setFeedback({
          type: "success",
          message: `Editorial Desk synthesized ${d.model_used || d.modelUsed || "live"} draft for ${channel}. Review before dispatching.`,
        });
      } else {
        setFeedback({ type: "error", message: json.error || "Unable to synthesize desk brief" });
      }
    } catch (err: any) {
      setFeedback({ type: "error", message: err?.message || "Failed to contact Editorial Desk" });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleRunTelegramTeam = async () => {
    setRunningTeam(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/broadcast/telegram-team", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({ role: teamRole, force: true }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const out = json.data;
        if (out.telegram_html) setPreviewTelegram(out.telegram_html);
        if (out.whatsapp_text) setPreviewWhatsApp(out.whatsapp_text);
        if (out.whatsapp_direct_link) setWhatsappDirectLink(out.whatsapp_direct_link);
        if (out.linkedin_text) setLinkedinDraftText(out.linkedin_text);
        if (out.linkedin_share_link) setLinkedinShareLink(out.linkedin_share_link);
        if (out.headline) setHeadline(out.headline);
        setFeedback({
          type: out.dispatched ? "success" : "error",
          message: out.dispatched
            ? `Telegram Team [${out.role}] published: "${out.headline}"`
            : `Telegram Team [${out.role}] staged draft; dispatch reported: ${String(out.telegram?.error || "check bot token/channel")}`,
        });
        await loadStatusAndHistory();
      } else {
        setFeedback({ type: "error", message: json.error || "Failed triggering Telegram Management Team." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", message: err?.message || "Network error reaching Telegram Management Team endpoint." });
    } finally {
      setRunningTeam(false);
    }
  };

  const handleSaveLinkedInCompany = async (autoOverride?: boolean) => {
    setSavingLiConfig(true);
    setFeedback(null);
    try {
      const nextAuto = typeof autoOverride === "boolean" ? autoOverride : liAutoPublish;
      const res = await fetch("/api/broadcast/linkedin/company", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          org_urn: liOrgUrnInput.trim(),
          org_page_url: liOrgPageUrlInput.trim(),
          newsletter_series_title: liNewsletterTitleInput.trim(),
          company_webhook_url: liWebhookInput.trim(),
          auto_publish_newsletters: nextAuto,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setLiAutoPublish(nextAuto);
        setFeedback({
          type: "success",
          message: json.data?.org_urn
            ? `Saved IFXTrades LinkedIn Company target (${json.data.org_urn}). Personal profile posting stays blocked.`
            : "Saved LinkedIn Company Newsletter settings.",
        });
        await loadStatusAndHistory();
      } else {
        setFeedback({ type: "error", message: json.error || "Failed saving LinkedIn Company settings." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", message: err?.message || "Error saving LinkedIn Company settings." });
    } finally {
      setSavingLiConfig(false);
    }
  };

  const handleGenerateLinkedInResearch = async () => {
    setResearchingLinkedIn(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/broadcast/linkedin/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          pillar: linkedinPillar,
          topic: linkedinTopic.trim() || undefined,
          source_slug: selectedLiSourceSlug || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setLinkedinDraftText(json.data.post_text || "");
        setLinkedinDraftUrl(json.data.cta_url || "https://www.ifxtrades.com/intelligence");
        setLinkedinShareLink(json.data.linkedin_share_link || "");
        if (json.data.headline) setHeadline(json.data.headline);
        setFeedback({
          type: "success",
          message: `IFXTrades Website Newsletter drafted (${json.data.pillar_label}) from ${json.data.website_source_title || "website archive"}.`,
        });
      } else {
        setFeedback({ type: "error", message: json.error || "Unable to draft Website Newsletter edition." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", message: err?.message || "Failed to reach LinkedIn Newsletter engine." });
    } finally {
      setResearchingLinkedIn(false);
    }
  };

  const handlePublishLinkedIn = async () => {
    if (!linkedinDraftText.trim()) return;
    setPublishingLinkedIn(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/broadcast/linkedin/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          pillar: linkedinPillar,
          headline: headline || linkedinDraftText.split("\n")[0],
          post_text: linkedinDraftText,
          website_url: linkedinDraftUrl,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        if (json.data.linkedin_share_link) setLinkedinShareLink(json.data.linkedin_share_link);
        setFeedback({
          type: json.data.sent ? "success" : "error",
          message: json.data.sent
            ? `Published to IFXTrades Company Page (${json.data.post_id || "LIVE"} · ${json.data.org_urn || "Company"}).`
            : `${json.data.error || "Configure IFXTrades Organization URN or Company Webhook below."}`,
        });
        await loadStatusAndHistory();
      } else {
        setFeedback({ type: "error", message: json.error || "Failed to publish to IFXTrades Company Page." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", message: err?.message || "LinkedIn publish error." });
    } finally {
      setPublishingLinkedIn(false);
    }
  };

  const handleTelegramConfig = async (action: "detect" | "save" | "test" | "toggle_auto", nextAutoLive?: boolean) => {
    setSavingTgConfig(true);
    setFeedback(null);
    try {
      const payload =
        action === "detect"
          ? { action: "detect" }
          : action === "toggle_auto"
            ? { action: "save", auto_live: nextAutoLive }
            : {
                action: action === "test" ? "test" : "save",
                target_channel: tgTargetInput.trim(),
                send_test: action === "test",
              };
      const res = await fetch("/api/broadcast/telegram-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", message: json.error || "Unable to update Telegram configuration." });
        return;
      }
      if (action === "detect") {
        setFeedback({
          type: json.data?.discovered ? "success" : "error",
          message: json.data?.message || "Detection finished.",
        });
      } else if (action === "test") {
        const testSent = Boolean(json.data?.test_result?.sent);
        setFeedback({
          type: testSent ? "success" : "error",
          message: testSent
            ? `Test message sent live to ${json.data?.test_result?.target || "your Telegram group"}!`
            : `Saved target, but test send failed: ${json.data?.test_result?.error || "Make @Ifxreal_bot an Admin in the group."}`,
        });
      } else {
        setFeedback({
          type: "success",
          message:
            action === "toggle_auto"
              ? `Telegram 24/7 Auto-Pilot is now ${nextAutoLive ? "ACTIVE (automatic)" : "PAUSED"}.`
              : "Telegram target group saved permanently.",
        });
      }
      await loadStatusAndHistory();
    } catch (err: any) {
      setFeedback({ type: "error", message: err?.message || "Network error saving Telegram config." });
    } finally {
      setSavingTgConfig(false);
    }
  };

  const handleWhatsAppBridgeAction = async (
    action: "save" | "test" | "toggle_auto" | "pair" | "fetch_groups",
    override?: { group_jid?: string; group_name?: string; auto_live?: boolean }
  ) => {
    setSavingWaConfig(true);
    setFeedback(null);
    try {
      if (action === "pair") {
        const res = await fetch("/api/broadcast/whatsapp-pair", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAdminAuthHeaders() },
          body: JSON.stringify({ phoneNumber: waPhonePairInput.trim() }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setFeedback({ type: "error", message: json.error || "Unable to reach WhatsApp Bridge for pairing." });
          return;
        }
        if (json.data?.pairing_code) setWaPairingCode(json.data.pairing_code);
        if (json.data?.qr_data_url) setWaQrDataUrl(json.data.qr_data_url);
        setFeedback({
          type: "success",
          message: json.data?.already_connected
            ? `WhatsApp already linked (+${json.data.phone || "connected"}).`
            : json.data?.pairing_code
              ? `Enter pairing code ${json.data.pairing_code} inside WhatsApp > Linked Devices > Link with phone number.`
              : "QR / pairing session refreshed cleanly.",
        });
        await loadStatusAndHistory();
        return;
      }

      if (action === "fetch_groups") {
        const res = await fetch("/api/broadcast/whatsapp-groups", {
          headers: getAdminAuthHeaders(),
        });
        const json = await res.json();
        const rows = Array.isArray(json?.data?.groups) ? json.data.groups : [];
        setWaGroups(rows);
        setFeedback({
          type: rows.length > 0 ? "success" : "error",
          message:
            rows.length > 0
              ? `Loaded ${rows.length} WhatsApp Groups & Community channels. Click one to target it.`
              : json?.error || "No WhatsApp groups returned (verify bridge is paired first).",
        });
        return;
      }

      const payload: Record<string, unknown> = {
        action: action === "test" ? "test" : "save",
        send_test: action === "test",
      };
      if (action === "toggle_auto") {
        payload.auto_live = override?.auto_live;
      } else {
        if (waBridgeUrlInput.trim()) payload.bridge_url = waBridgeUrlInput.trim();
        if (waBridgeSecretInput.trim()) payload.bridge_secret = waBridgeSecretInput.trim();
        if (override?.group_jid || waGroupJidInput.trim()) {
          payload.group_jid = (override?.group_jid || waGroupJidInput).trim();
        }
        if (override?.group_name) payload.group_name = override.group_name;
      }

      const res = await fetch("/api/broadcast/whatsapp-config", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAdminAuthHeaders() },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", message: json.error || "Unable to save WhatsApp Bridge config." });
        return;
      }
      if (action === "test") {
        const ok = Boolean(json.data?.test_result?.sent);
        setFeedback({
          type: ok ? "success" : "error",
          message: ok
            ? "Test update sent live to your WhatsApp Community Group!"
            : json.data?.test_result?.error || "Bridge saved, but test message did not deliver (pair phone or check group JID).",
        });
      } else {
        setFeedback({
          type: "success",
          message:
            action === "toggle_auto"
              ? `WhatsApp 24/7 Auto-Pilot is now ${override?.auto_live ? "ACTIVE" : "PAUSED"}.`
              : "WhatsApp Bridge & Community Group saved permanently.",
        });
      }
      await loadStatusAndHistory();
    } catch (err: any) {
      setFeedback({ type: "error", message: err?.message || "Network error updating WhatsApp Bridge." });
    } finally {
      setSavingWaConfig(false);
    }
  };

  // Dispatch Broadcast
  const handleDispatch = async () => {
    setDispatching(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/broadcast/dispatch", {
        method: "POST",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({
          channel,
          type,
          headline: headline || undefined,
          body: body || undefined,
          priority
        })
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setFeedback({
          type: "success",
          message: `Broadcast dispatched successfully! Telegram: ${json.data.results?.telegram?.sent ? "SENT" : "QUEUED/OFFLINE"}, WhatsApp: ${json.data.results?.whatsapp?.sent ? "READY/SENT" : "FAILED"}`
        });
        void loadStatusAndHistory();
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
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[10px] font-mono font-bold text-[#D4AF37]">
              <Radio className="w-3.5 h-3.5 animate-pulse text-[#38BDF8]" />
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
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#D4AF37]" : ""}`} />
              Sync Status
            </button>
          </div>
        </div>

        {dailyReport && (
          <div className="mt-5 rounded-2xl border border-[#D4AF37]/30 bg-[#06080D]/90 p-4 relative z-10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                Social Media Boss · Daily Delivery Ledger ({dailyReport.date})
              </span>
              <div className="flex flex-wrap gap-2 font-mono text-[10px]">
                <span className="rounded bg-[#38BDF8]/10 border border-[#38BDF8]/30 px-2 py-0.5 text-[#38BDF8]">
                  TG: {dailyReport.telegram.total} ({dailyReport.telegram.news} news · {dailyReport.telegram.promos} promo · {dailyReport.telegram.polls} poll)
                </span>
                <span className="rounded bg-[#0A66C2]/20 border border-[#0A66C2]/40 px-2 py-0.5 text-sky-300">
                  LI: {dailyReport.linkedin.total} research
                </span>
                <span className="rounded bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-emerald-300">
                  WA: {dailyReport.whatsapp.total} delivered
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{dailyReport.eod_summary}</p>
          </div>
        )}

        {/* 4 Status Nodes */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-6 border-t border-white/[0.08] mt-6 relative z-10 font-mono text-xs">
          
          {/* Node 1: Telegram */}
          <div className="p-4 rounded-2xl bg-[#06080D]/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-[#38BDF8]" /> Telegram Channel
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                status?.telegram.connected
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
              }`}>
                {status?.telegram.connected
                  ? (status?.telegram.auto_live ? "AUTO 24/7" : "CONNECTED")
                  : status?.telegram.needs_chat_id_resolution
                    ? "NEEDS GROUP ID"
                    : status?.telegram.configured
                      ? "ONLINE"
                      : "PENDING TOKEN"}
              </span>
            </div>
            <div className="text-white font-semibold text-sm">
              {status?.telegram.bot_username || "@Ifxreal_bot"}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Target: <span className="text-[#38BDF8]">{status?.telegram.target_channel || "Add Group ID below"}</span>
            </div>
          </div>

          {/* Node 2: WhatsApp */}
          <div className="p-4 rounded-2xl bg-[#06080D]/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-400" /> WhatsApp Community
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                status?.whatsapp?.connected
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : status?.whatsapp?.configured
                    ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                    : "bg-rose-500/10 text-rose-300 border-rose-500/30"
              }`}>
                {status?.whatsapp?.connected
                  ? (status?.whatsapp?.auto_live ? "AUTO 24/7" : "CONNECTED")
                  : status?.whatsapp?.bridge_configured
                    ? "PAIR PHONE"
                    : "SETUP BRIDGE"}
              </span>
            </div>
            <div className="text-white font-semibold text-sm truncate">
              {status?.whatsapp?.group_name || (status?.whatsapp?.paired_phone ? `+${status.whatsapp.paired_phone}` : "Community Auto-Bridge")}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Target: <span className="text-emerald-400">{status?.whatsapp?.group_jid || status?.whatsapp?.bridge_url || "Configure below"}</span>
            </div>
          </div>

          {/* Node 3: LinkedIn Company Newsletter Feed */}
          <div className="p-4 rounded-2xl bg-[#06080D]/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1.5">
                <Globe2 className="w-3.5 h-3.5 text-[#38BDF8]" /> LinkedIn Company Page
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                status?.linkedin?.configured ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
              }`}>
                {status?.linkedin?.status || "COMPANY URN REQUIRED"}
              </span>
            </div>
            <div className="text-white font-semibold text-sm">
              IFXTrades Company Only
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Org URN: <span className="text-[#38BDF8]">{status?.linkedin?.author_urn || "Set Org ID (Personal Blocked)"}</span>
            </div>
          </div>

          {/* Node 4: Automation Webhook + Human Desk Brain */}
          <div className="p-4 rounded-2xl bg-[#06080D]/80 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#D4AF37]" /> Desk Brain &amp; Relay
              </span>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                status?.ai_brain?.configured || status?.n8n_bridge.configured ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-white/10 text-slate-400"
              }`}>
                {status?.ai_brain?.configured ? "AI READY" : "DETERMINISTIC"}
              </span>
            </div>
            <div className="text-white font-semibold text-sm">
              {status?.ai_brain?.provider || "Gemini / Groq Brain"}
            </div>
            <div className="text-[10px] text-slate-400">
              Always-on macro desk + webhook relay
            </div>
          </div>

        </div>
      </div>

      {/* Main 2-Column Grid: Composer + Live Smartphone Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Dispatch Controls & Presets */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Autonomous Telegram Management Team */}
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-[#D4AF37]/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-mono font-bold text-[#D4AF37] uppercase tracking-widest flex items-center gap-2">
                  <Radio className="w-4 h-4" /> Autonomous Telegram Master Team (24/7 Auto-Pilot)
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  No manual publish button needed when Auto-Pilot is ON. Posts crisp 1-line serious breaking headlines + short brief, T-15m Tier-1 calendar warnings, market forecasts, and WhatsApp relays automatically.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTelegramConfig("toggle_auto", !(status?.telegram?.auto_live ?? true))}
                  disabled={savingTgConfig}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-mono font-bold cursor-pointer ${
                    (status?.telegram?.auto_live ?? true)
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{(status?.telegram?.auto_live ?? true) ? "Auto-Pilot: ON" : "Auto-Pilot: PAUSED"}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setRunningTeam(true);
                    setFeedback(null);
                    try {
                      const res = await fetch("/api/broadcast/telegram-pin-welcome", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", ...getAdminAuthHeaders() },
                      });
                      const json = await res.json();
                      setFeedback({
                        type: json?.data?.sent ? "success" : "error",
                        message: json?.data?.sent
                          ? `CEO Desk Welcome Hub posted (${json.data.pinned ? "and pinned!" : "enable Pin Messages permission to auto-pin"}).`
                          : json?.data?.error || json?.error || "Failed pinning Welcome Hub.",
                      });
                    } catch (e: any) {
                      setFeedback({ type: "error", message: e?.message || "Network error pinning Welcome Hub." });
                    } finally {
                      setRunningTeam(false);
                    }
                  }}
                  disabled={runningTeam}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-2 text-[11px] font-mono font-bold text-[#38BDF8] hover:bg-[#38BDF8]/25 disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Pin Welcome Hub</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRunTelegramTeam()}
                  disabled={runningTeam}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#06080D] hover:bg-[#e5c452] disabled:opacity-50 cursor-pointer"
                >
                  {runningTeam ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                  <span>{runningTeam ? "Posting..." : "Post Now"}</span>
                </button>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 space-y-2.5 ${
              status?.telegram?.needs_chat_id_resolution
                ? "border-amber-500/35 bg-amber-500/[0.06]"
                : "border-white/10 bg-[#06080D]/80"
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#F8FAFC]">
                  {status?.telegram?.needs_chat_id_resolution
                    ? "Connect Your Telegram Group Once (No Coding Needed)"
                    : `Connected Group Target: ${status?.telegram?.target_channel || "Ready"}`}
                </span>
                <span className="font-mono text-[10px] text-[#38BDF8]">
                  Bot: {status?.telegram?.bot_username || "@Ifxreal_bot"}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300">
                Invite links (t.me/+...) cannot receive automatic bot posts directly. In Telegram: make <strong className="text-white">{status?.telegram?.bot_username || "@Ifxreal_bot"}</strong> an Admin in your group/channel and send 1 message (or forward 1 post from that channel directly to {status?.telegram?.bot_username || "@Ifxreal_bot"}), then click <strong className="text-[#D4AF37]">Auto-Detect Group</strong> — or paste a post link (<code className="text-[#38BDF8]">t.me/c/...</code>), <code className="text-[#38BDF8]">-100...</code> ID, or <code className="text-[#38BDF8]">@handle</code> below.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={tgTargetInput}
                  onChange={(e) => setTgTargetInput(e.target.value)}
                  placeholder="Paste -100... ID, @channel, or t.me/c/... link"
                  className="flex-1 rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTelegramConfig("detect")}
                    disabled={savingTgConfig}
                    className="rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-2 text-[11px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/25 disabled:opacity-50 cursor-pointer"
                  >
                    Auto-Detect Group
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTelegramConfig("test")}
                    disabled={savingTgConfig || !tgTargetInput.trim()}
                    className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
                  >
                    Save &amp; Test Send
                  </button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {([
                { id: "auto", label: "Auto Cycle" },
                { id: "news_wire_editor", label: "News Headline" },
                { id: "market_forecast", label: "Market Forecast" },
                { id: "calendar_risk_officer", label: "Calendar T-15m" },
                { id: "multi_market_pulse", label: "FX / XAU / Crypto" },
                { id: "commercial_desk_director", label: "Tradebook & EA" },
                { id: "growth_poll_strategist", label: "Engage Poll" },
                { id: "linkedin_thought_leader", label: "LinkedIn Research" },
              ] as const).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setTeamRole(r.id)}
                  className={`rounded-lg px-2.5 py-2 text-[11px] font-semibold border transition cursor-pointer ${
                    teamRole === r.id
                      ? "bg-[#D4AF37]/15 border-[#D4AF37] text-[#F3DC8E]"
                      : "bg-[#06080D] border-white/10 text-slate-300 hover:border-white/25"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            {adaptiveStrategy && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#38BDF8]/25 bg-[#06080D] px-3 py-2 font-mono text-[10px] text-slate-300">
                <span>
                  Memory Optimizer Hook: <strong className="text-[#D4AF37]">{adaptiveStrategy.hookStyle || "level_forecast"}</strong> · Avg Reach Quality:{" "}
                  <strong className={Number(adaptiveStrategy.avgQualityScore ?? 100) >= 60 ? "text-emerald-400" : "text-amber-300"}>
                    {adaptiveStrategy.avgQualityScore ?? 100}%
                  </strong>
                </span>
                <span className={adaptiveStrategy.escalateIntensity ? "font-bold text-amber-300" : "text-emerald-400"}>
                  {adaptiveStrategy.escalateIntensity ? "ESCALATED MODE ACTIVE (Boosting Hooks)" : "Anti-Duplicate Memory Gate Active"}
                </span>
              </div>
            )}
            {teamLogs.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5 max-h-44 overflow-y-auto">
                {teamLogs.slice(0, 6).map((log) => (
                  <div key={log.dedup_key} className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300 bg-[#06080D]/80 rounded-lg px-3 py-1.5 border border-white/5">
                    <span className="truncate max-w-[55%]">
                      <span className="text-[#D4AF37] mr-2">[{log.role}]</span>
                      {log.headline}
                    </span>
                    <div className="flex items-center gap-2 text-[10px]">
                      {typeof log.views === "number" && (
                        <span className="text-[#38BDF8]">{log.views}v / {log.clicks || 0}c</span>
                      )}
                      {typeof log.quality_score === "number" && (
                        <span className={log.quality_score >= 60 ? "text-emerald-400" : "text-amber-300"}>
                          Q:{log.quality_score}%
                        </span>
                      )}
                      <span className={log.status === "sent" ? "text-emerald-400" : "text-amber-300"}>
                        {log.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* WhatsApp Community 24/7 Auto-Bridge Manager */}
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-emerald-500/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" /> WhatsApp Community 24/7 Bridge (Zero-Chromium)
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Every 30-min news flash, CPI/FOMC warning &amp; scheduled promo automatically posts into your WhatsApp Community without disturbing ifxtrades-api. Deploy <code className="text-emerald-300">whatsapp-bridge/</code> on any $0 Docker host (Hugging Face Spaces / Koyeb) and pair below using your 8-digit phone code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleWhatsAppBridgeAction("toggle_auto", { auto_live: !(status?.whatsapp?.auto_live ?? true) })}
                disabled={savingWaConfig}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-mono font-bold cursor-pointer ${
                  (status?.whatsapp?.auto_live ?? true)
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{(status?.whatsapp?.auto_live ?? true) ? "WA Auto-Pilot: ON" : "WA Auto-Pilot: PAUSED"}</span>
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={waBridgeUrlInput}
                onChange={(e) => setWaBridgeUrlInput(e.target.value)}
                placeholder="Bridge URL (e.g. https://user-ifx-wa.hf.space)"
                className="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
              />
              <input
                type="password"
                value={waBridgeSecretInput}
                onChange={(e) => setWaBridgeSecretInput(e.target.value)}
                placeholder="Bridge Secret (WHATSAPP_BRIDGE_SECRET)"
                className="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
              />
              <input
                type="text"
                value={waGroupJidInput}
                onChange={(e) => setWaGroupJidInput(e.target.value)}
                placeholder="Target Group / Community JID (e.g. 120363...@g.us)"
                className="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleWhatsAppBridgeAction("save")}
                  disabled={savingWaConfig}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
                >
                  Save Bridge
                </button>
                <button
                  type="button"
                  onClick={() => void handleWhatsAppBridgeAction("fetch_groups")}
                  disabled={savingWaConfig}
                  className="rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-2 text-[11px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/25 disabled:opacity-50 cursor-pointer"
                >
                  Load My Groups
                </button>
                <button
                  type="button"
                  onClick={() => void handleWhatsAppBridgeAction("test")}
                  disabled={savingWaConfig || !waGroupJidInput.trim()}
                  className="rounded-xl bg-emerald-400 px-3 py-2 text-[11px] font-bold text-[#05070B] hover:bg-emerald-300 disabled:opacity-50 cursor-pointer"
                >
                  Save &amp; Test Post
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#06080D]/80 p-3.5 space-y-2.5">
              <div className="text-[11px] font-bold text-white">
                Link Your WhatsApp Admin Phone (8-Digit Code · No QR Camera Required)
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={waPhonePairInput}
                  onChange={(e) => setWaPhonePairInput(e.target.value)}
                  placeholder="Phone with country code (e.g. 9198XXXXXXXX)"
                  className="flex-1 min-w-[210px] rounded-xl border border-white/15 bg-[#0B101B] px-3 py-2 font-mono text-xs text-white placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => void handleWhatsAppBridgeAction("pair")}
                  disabled={savingWaConfig}
                  className="rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-4 py-2 text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#05070B] disabled:opacity-50 cursor-pointer"
                >
                  Get 8-Digit Pair Code
                </button>
              </div>
              {waPairingCode && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2 font-mono text-sm font-black tracking-[0.2em] text-emerald-300">
                  PAIRING CODE: {waPairingCode}
                </div>
              )}
              {waQrDataUrl && (
                <img src={waQrDataUrl} alt="WhatsApp Linking QR Code" className="h-36 w-36 rounded-xl bg-white p-1.5" />
              )}
              {waGroups.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <div className="text-[10px] font-mono uppercase text-slate-400">Select Community / Group Target:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {waGroups.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setWaGroupJidInput(g.id);
                          void handleWhatsAppBridgeAction("save", { group_jid: g.id, group_name: g.subject });
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                          waGroupJidInput === g.id
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                            : "border-white/10 bg-[#0B101B] text-slate-300 hover:border-emerald-500/40"
                        }`}
                      >
                        {g.isCommunity ? "Community: " : ""}{g.subject} ({g.size || 0})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Custom Scheduled Promotion & Link Planner */}
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-mono font-bold text-[#38BDF8] uppercase tracking-widest flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#D4AF37]" /> Custom Link Promotion &amp; Schedule Planner
              </h3>
              <span className="text-[11px] font-mono text-slate-400">Auto-dispatched on schedule or 1-click live</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={promoHeadline}
                onChange={(e) => setPromoHeadline(e.target.value)}
                placeholder="Promo Headline (e.g. Tradebook Pro $10 Pass)"
                className="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
              <input
                value={promoLink}
                onChange={(e) => setPromoLink(e.target.value)}
                placeholder="https://t.me/c/1650734043/1084 or https://www.ifxtrades.com/..."
                className="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
              <input
                value={promoCta}
                onChange={(e) => setPromoCta(e.target.value)}
                placeholder="Link Button Text"
                className="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
              <input
                type="datetime-local"
                value={promoSchedule}
                onChange={(e) => setPromoSchedule(e.target.value)}
                className="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white [color-scheme:dark]"
              />
            </div>
            <textarea
              rows={2}
              value={promoBody}
              onChange={(e) => setPromoBody(e.target.value)}
              placeholder="Write plain human desk announcement text to go with this link..."
              className="w-full rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={savingPromo || !promoHeadline.trim() || !promoBody.trim()}
                onClick={async () => {
                  setSavingPromo(true);
                  try {
                    const res = await fetch("/api/broadcast/promos", {
                      method: "POST",
                      headers: getAdminAuthHeaders(),
                      body: JSON.stringify({
                        headline: promoHeadline,
                        body: promoBody,
                        link_url: promoLink,
                        cta_label: promoCta,
                        scheduled_at: promoSchedule ? new Date(promoSchedule).toISOString() : null,
                        send_now: false,
                      }),
                    });
                    if (res.ok) {
                      setPromoHeadline("");
                      setPromoBody("");
                      setPromoSchedule("");
                      setFeedback({ type: "success", message: "Scheduled promo queued successfully." });
                      await loadStatusAndHistory();
                    } else {
                      const errData = await res.json().catch(() => null);
                      setFeedback({ type: "error", message: errData?.error || `Failed to queue promo (${res.status})` });
                    }
                  } finally {
                    setSavingPromo(false);
                  }
                }}
                className="rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-4 py-2 text-xs font-bold text-[#38BDF8] hover:bg-[#38BDF8]/25 disabled:opacity-50 cursor-pointer"
              >
                Queue Scheduled Promo
              </button>
              <button
                type="button"
                disabled={savingPromo || !promoHeadline.trim() || !promoBody.trim()}
                onClick={async () => {
                  setSavingPromo(true);
                  try {
                    const res = await fetch("/api/broadcast/promos", {
                      method: "POST",
                      headers: getAdminAuthHeaders(),
                      body: JSON.stringify({
                        headline: promoHeadline,
                        body: promoBody,
                        link_url: promoLink,
                        cta_label: promoCta,
                        send_now: true,
                      }),
                    });
                    if (res.ok) {
                      setPromoHeadline("");
                      setPromoBody("");
                      setFeedback({ type: "success", message: "Promo dispatched live." });
                      await loadStatusAndHistory();
                    } else {
                      const errData = await res.json().catch(() => null);
                      setFeedback({ type: "error", message: errData?.error || `Failed to send promo (${res.status})` });
                    }
                  } finally {
                    setSavingPromo(false);
                  }
                }}
                className="rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#05070B] hover:bg-[#E6C25A] disabled:opacity-50 cursor-pointer"
              >
                Send Promo Live Now
              </button>
            </div>
            {promos.length > 0 && (
              <div className="space-y-1.5 border-t border-white/10 pt-3">
                {promos.slice(0, 5).map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-white">{p.headline}</span>
                      <span className="ml-2 font-mono text-[10px] text-[#38BDF8] truncate">{p.link_url}</span>
                    </div>
                    <span className={`font-mono text-[10px] font-bold uppercase ${p.status === "sent" ? "text-emerald-400" : p.status === "failed" ? "text-rose-400" : "text-amber-300"}`}>
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Presets */}
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-white/10 space-y-4">
            <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#D4AF37]" /> 1-Click Message Presets
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => selectPreset("daily_brief")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "daily_brief"
                    ? "bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-xs font-mono font-bold text-[#D4AF37]">OPEN</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Morning Brief</div>
                <div className="text-[9px] text-slate-400">Rates &amp; Sentiment</div>
              </button>

              <button
                type="button"
                onClick={() => selectPreset("macro_alert")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "macro_alert"
                    ? "bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-xs font-mono font-bold text-rose-400">ALERT</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Macro Wire Flash</div>
                <div className="text-[9px] text-slate-400">Breaking News</div>
              </button>

              <button
                type="button"
                onClick={() => selectPreset("calendar_alert")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "calendar_alert"
                    ? "bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-xs font-mono font-bold text-[#38BDF8]">CALENDAR</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Tier-1 Calendar</div>
                <div className="text-[9px] text-slate-400">FOMC / NFP / CPI</div>
              </button>

              <button
                type="button"
                onClick={() => selectPreset("webinar_alert")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  type === "webinar_alert"
                    ? "bg-[#D4AF37]/15 border-[#D4AF37] text-white shadow"
                    : "bg-[#06080D] border-white/5 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                <div className="text-xs font-mono font-bold text-emerald-400">ACADEMY</div>
                <div className="text-[11px] font-bold font-mono text-white mt-1">Live Webinar</div>
                <div className="text-[9px] text-slate-400">Free Registration</div>
              </button>
            </div>
          </div>

          {/* Form Composer */}
          <div className="p-6 rounded-3xl bg-[#0D121D] border border-white/10 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#38BDF8]" /> Dispatch Configuration
              </h3>
              
              {/* Channel Selectors */}
              <div className="flex items-center gap-1 bg-[#06080D] p-1 rounded-xl border border-white/10 text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => setChannel("ALL")}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    channel === "ALL" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Both Channels
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("TELEGRAM")}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    channel === "TELEGRAM" ? "bg-[#38BDF8] text-[#06080D]" : "text-slate-400 hover:text-white"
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
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("LINKEDIN")}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    channel === "LINKEDIN" ? "bg-[#0A66C2] text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  LinkedIn
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/25 bg-[#06080D] p-3">
              <span className="text-[11px] font-mono text-slate-300">
                Synthesize realistic institutional desk commentary (0 AI clichés):
              </span>
              <button
                type="button"
                onClick={() => void handleGenerateAiBrief()}
                disabled={generatingAi}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 px-3 py-1.5 text-[11px] font-mono font-bold text-[#D4AF37] hover:bg-[#D4AF37]/25 disabled:opacity-50 cursor-pointer"
              >
                {generatingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                <span>{generatingAi ? "Synthesizing Brief..." : "Generate Desk Brief"}</span>
              </button>
            </div>

            {/* Headline Override */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Headline (Optional Override)
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Leave blank to use verified desk default..."
                className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-mono text-xs focus:outline-none focus:border-[#D4AF37]/60 placeholder:text-slate-600"
              />
            </div>

            {/* Body Text Override */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Custom Body Content (Optional)
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={3}
                placeholder="Provide custom market commentary or leave blank for preset defaults..."
                className="w-full px-4 py-3 rounded-xl bg-[#06080D] border border-white/10 text-white font-sans text-xs focus:outline-none focus:border-[#D4AF37]/60 placeholder:text-slate-600 leading-relaxed"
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
                  className="accent-[#D4AF37]"
                />
                <span className="text-amber-400 font-bold">HIGH (Flash Alert)</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="radio"
                  name="priority"
                  checked={priority === "MEDIUM"}
                  onChange={() => setPriority("MEDIUM")}
                  className="accent-[#D4AF37]"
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
                disabled={dispatching}
                className="flex-1 py-3.5 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {dispatching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Broadcasting to Community...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Broadcast Live to {channel === "ALL" ? "Telegram, WhatsApp & LinkedIn" : channel}</span>
                  </>
                )}
              </button>

              {whatsappDirectLink && (
                <a
                  href={whatsappDirectLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3.5 px-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold uppercase tracking-wider text-xs flex items-center gap-2 transition-all"
                  title="Open in WhatsApp to broadcast directly to community chats"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>1-Click WhatsApp Blast</span>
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
                <Globe2 className="w-4 h-4 text-[#D4AF37]" /> Live Message Simulator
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
                <div className="flex items-center justify-between text-[10px] font-mono text-[#38BDF8]">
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
                    className="whitespace-pre-wrap text-[11px] text-slate-200 [&_b]:font-bold [&_b]:text-white [&_code]:rounded [&_code]:bg-black/30 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[#38BDF8] [&_blockquote]:my-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-[#38BDF8] [&_blockquote]:bg-white/[0.04] [&_blockquote]:px-2.5 [&_blockquote]:py-1.5 [&_blockquote]:rounded-r"
                    dangerouslySetInnerHTML={{ __html: sanitizeTelegramPreviewHtml(previewTelegram) }}
                  />
                </div>
              </div>
            )}

            {/* LinkedIn Company Page & Website Newsletter Manager */}
            {(channel === "ALL" || channel === "LINKEDIN") && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#38BDF8]">
                  <span className="flex items-center gap-1">
                    <Globe2 className="w-3 h-3" /> IFXTrades LinkedIn Company Newsletter Manager
                  </span>
                  <span>Company Page Only · Website Sources Only</span>
                </div>

                {liPersonalBlocked && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-200 leading-relaxed">
                    <strong>Personal Profile Guard Active:</strong> Personal profile URNs (<code>urn:li:person:...</code>) are permanently blocked so IFXTrades newsletters never post to your personal profile. Enter your IFXTrades LinkedIn Company Organization ID (<code>urn:li:organization:...</code>) with <code>w_organization_social</code> scope or connect a Company Webhook below.
                  </div>
                )}

                {/* Company Page Target & Autonomous Newsletter Config */}
                <div className="p-3.5 rounded-2xl bg-[#06080D] border border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-[#D4AF37] uppercase">
                      IFXTrades Company Page Connection
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleSaveLinkedInCompany(!liAutoPublish)}
                      disabled={savingLiConfig}
                      className={`rounded-md px-2.5 py-1 text-[10px] font-mono font-bold border cursor-pointer ${
                        liAutoPublish
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                          : "border-white/15 bg-[#0B101B] text-slate-400"
                      }`}
                    >
                      Auto-Newsletter: {liAutoPublish ? "ON" : "PAUSED"}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={liOrgUrnInput}
                      onChange={(e) => setLiOrgUrnInput(e.target.value)}
                      placeholder="IFXTrades Company ID or urn:li:organization:..."
                      className="rounded-lg border border-white/10 bg-[#0B101B] px-3 py-1.5 text-xs font-mono text-white placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      value={liOrgPageUrlInput}
                      onChange={(e) => setLiOrgPageUrlInput(e.target.value)}
                      placeholder="https://www.linkedin.com/company/ifxtrades/"
                      className="rounded-lg border border-white/10 bg-[#0B101B] px-3 py-1.5 text-xs font-mono text-white placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      value={liNewsletterTitleInput}
                      onChange={(e) => setLiNewsletterTitleInput(e.target.value)}
                      placeholder="IFXTrades Institutional Desk Newsletter"
                      className="rounded-lg border border-white/10 bg-[#0B101B] px-3 py-1.5 text-xs text-white placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      value={liWebhookInput}
                      onChange={(e) => setLiWebhookInput(e.target.value)}
                      placeholder="Optional Company Page Webhook (Make / Postiz / Zapier)"
                      className="rounded-lg border border-white/10 bg-[#0B101B] px-3 py-1.5 text-xs font-mono text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div className="rounded-xl border border-[#38BDF8]/25 bg-[#0B101B] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase text-[#38BDF8]">
                        Official IFXTrades RSS Feed (For LinkedIn Company RSS / Auto-Sync)
                      </div>
                      <div className="text-[11px] font-mono text-slate-200 truncate">
                        https://www.ifxtrades.com/rss.xml
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyToClipboard("https://www.ifxtrades.com/rss.xml")}
                        className="rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1 text-[10px] font-mono font-bold text-[#38BDF8] hover:bg-[#38BDF8]/25 cursor-pointer"
                      >
                        Copy RSS URL
                      </button>
                      <button
                        type="button"
                        onClick={() => copyToClipboard("https://www.ifxtrades.com/feed.xml")}
                        className="rounded-md border border-white/15 bg-[#06080D] px-2.5 py-1 text-[10px] font-mono text-slate-300 hover:text-white cursor-pointer"
                      >
                        Copy /feed.xml
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={liOrgPageUrlInput || "https://www.linkedin.com/company/ifxtrades/"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[#38BDF8] hover:underline"
                    >
                      <span>Open IFXTrades Company Page</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleSaveLinkedInCompany()}
                      disabled={savingLiConfig}
                      className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-[11px] font-bold text-[#05070B] hover:bg-[#E6C25A] disabled:opacity-50 cursor-pointer"
                    >
                      {savingLiConfig ? "Saving..." : "Save Company Settings"}
                    </button>
                  </div>
                </div>

                {/* Website Newsletter Edition Studio */}
                <div className="p-3.5 rounded-2xl bg-[#06080D] border border-[#0A66C2]/35 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-[#38BDF8] uppercase">
                      Website Newsletter Edition Studio
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {([
                        ["macro_regime", "Macro"],
                        ["quant_risk_math", "Quant Risk"],
                        ["execution_telemetry", "Execution"],
                        ["algo_engineering", "MQL5/Algo"],
                        ["b2b_fintech_growth", "B2B Growth"],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setLinkedinPillar(id)}
                          className={`rounded-md px-2 py-1 text-[10px] font-semibold border cursor-pointer ${
                            linkedinPillar === id
                              ? "border-[#0A66C2] bg-[#0A66C2]/25 text-white"
                              : "border-white/10 bg-[#0B101B] text-slate-400 hover:text-white"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {liWebsiteSources.length > 0 && (
                    <select
                      value={selectedLiSourceSlug}
                      onChange={(e) => setSelectedLiSourceSlug(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B101B] px-3 py-1.5 text-xs text-slate-200"
                    >
                      <option value="">Auto-pick Latest IFXTrades Website Newsletter / Briefing</option>
                      {liWebsiteSources.map((src) => (
                        <option key={src.id} value={src.slug}>
                          [{src.source_type === "mdx_playbook" ? "Playbook" : "Briefing"}] {src.title}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={linkedinTopic}
                      onChange={(e) => setLinkedinTopic(e.target.value)}
                      placeholder="Optional Newsletter headline focus..."
                      className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#0B101B] px-3 py-1.5 text-xs text-white placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => void handleGenerateLinkedInResearch()}
                      disabled={researchingLinkedIn}
                      className="rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-1.5 text-[11px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/25 disabled:opacity-50 cursor-pointer"
                    >
                      {researchingLinkedIn ? "Building Edition..." : "Draft Website Newsletter"}
                    </button>
                  </div>

                  {linkedinDraftText && (
                    <>
                      <textarea
                        rows={7}
                        value={linkedinDraftText}
                        onChange={(e) => setLinkedinDraftText(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#0B101B] p-2.5 text-xs text-slate-100 leading-relaxed"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handlePublishLinkedIn()}
                          disabled={publishingLinkedIn}
                          className="rounded-lg bg-[#0A66C2] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0855A1] disabled:opacity-50 cursor-pointer"
                        >
                          {publishingLinkedIn ? "Publishing..." : "Publish to IFXTrades Company Page"}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(linkedinDraftText)}
                          className="rounded-lg border border-white/15 bg-[#0B101B] px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-white/30 cursor-pointer"
                        >
                          Copy Newsletter Edition
                        </button>
                        {linkedinShareLink && (
                          <a
                            href={liOrgPageUrlInput || linkedinShareLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1.5 text-[11px] font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/20"
                          >
                            <span>Open IFXTrades Page</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* WhatsApp Preview Bubble */}
            {(channel === "ALL" || channel === "WHATSAPP") && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-emerald-400">
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" /> WhatsApp Community Preview (Zero-Brand Human Tone)
                  </span>
                  <span>Zero Company Footer</span>
                </div>

                <div className="p-4 rounded-2xl bg-[#005C4B]/30 border border-[#005C4B] shadow-inner text-xs text-white leading-relaxed font-sans space-y-2">
                  <div className="text-[10px] font-mono text-emerald-300 pb-1 border-b border-emerald-500/20 flex items-center justify-between">
                    <span>Community Peer Desk Note</span>
                    <span>Just now</span>
                  </div>
                  <div className="whitespace-pre-wrap text-[11px] text-emerald-100 font-sans">
                    {previewWhatsApp}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-500/20">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(previewWhatsApp)}
                      className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      Copy WhatsApp Note
                    </button>
                    {whatsappDirectLink && (
                      <a
                        href={whatsappDirectLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        <span>Open in WhatsApp</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Quick Setup Instructions for User */}
          <div className="p-5 rounded-2xl bg-[#06080D] border border-white/5 space-y-3 font-mono text-[11px] text-slate-400">
            <div className="text-white font-bold text-xs uppercase flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" /> Environment Setup Reference
            </div>
            <p className="text-[10px] leading-relaxed">
              To activate direct autonomous Telegram bot posting without human intervention:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[10px] text-slate-300">
              <li>Create a bot on Telegram via <span className="text-[#38BDF8]">@BotFather</span> and copy the token.</li>
              <li>Add the bot as an <strong className="text-white">Admin</strong> to your channel/group.</li>
              <li>Add <code className="text-[#D4AF37]">TELEGRAM_BOT_TOKEN</code> &amp; <code className="text-[#D4AF37]">TELEGRAM_CHANNEL_ID</code> to the Render service environment.</li>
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
                        item.channel === "TELEGRAM" ? "bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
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
