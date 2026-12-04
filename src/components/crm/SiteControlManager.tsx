import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, Globe2, ImagePlus, Loader2, MessageCircle, Save, Trash2, Upload } from "lucide-react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";

interface MediaAsset {
  id: string;
  label: string;
  folder: string;
  url: string;
  mime_type: string;
  created_at: string;
}

interface ProAlertSubscriber {
  id: string;
  email: string;
  whatsapp_number: string;
  telegram_handle: string;
  high_impact_only: boolean;
  currencies: string[];
  active: boolean;
  updated_at: string;
}

export const SiteControlManager: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [homepage, setHomepage] = useState({
    hero_eyebrow: "Institutional Desk Infrastructure",
    hero_title: "Precision Tradebook Pro, Macro Intelligence & Custom Desk Systems.",
    hero_subtitle: "Log MT5 executions in one click, catch high-impact CPI/FOMC catalysts early, and eliminate costly stop-loss mistakes.",
    primary_cta_label: "Open Tradebook",
    primary_cta_url: "/journal",
    secondary_cta_label: "Macro Intelligence",
    secondary_cta_url: "/intelligence",
    show_webinar_spotlight: true,
    show_ai_briefings_block: true,
    show_calendar_block: true,
    show_pro_tradebook_block: true,
  });

  const [community, setCommunity] = useState({
    whatsapp_url: "https://chat.whatsapp.com/IFXTradesDesk",
    whatsapp_label: "Join WhatsApp Trader Desk",
    telegram_url: "https://t.me/ifxtrades_official",
    telegram_label: "Join Telegram Macro Channel",
    pinned_notice: "Direct desk updates, high-impact release alerts, and live webinar reminders.",
  });

  const [proAlerts, setProAlerts] = useState({
    enabled: true,
    whatsapp_channel_url: "https://chat.whatsapp.com/IFXTradesProAlerts",
    telegram_channel_url: "https://t.me/ifxtrades_pro_alerts",
    alert_summary: "Direct WhatsApp & Telegram high-impact news alerts 15 minutes before CPI, FOMC & NFP.",
  });

  const [emergencyBanner, setEmergencyBanner] = useState<{
    enabled: boolean;
    severity: "info" | "warning" | "emergency";
    badge: string;
    message: string;
    cta_label: string;
    cta_url: string;
  }>({
    enabled: false,
    severity: "info",
    badge: "DESK NOTICE",
    message: "",
    cta_label: "Open Calendar",
    cta_url: "/calendar",
  });

  const [analyticsCfg, setAnalyticsCfg] = useState({
    ga4_measurement_id: "G-GK6Z1JKXS4",
    meta_pixel_id: "",
    google_ads_id: "",
    gsc_verification_token: "",
    bing_verification_token: "",
  });
  const [trustpilotCfg, setTrustpilotCfg] = useState({
    profile_url: "https://www.trustpilot.com/review/ifxtrades.com",
    evaluate_url: "https://www.trustpilot.com/evaluate/ifxtrades.com",
    business_unit_id: "",
    display_score: "",
    total_reviews: "",
  });
  const [syncingTrustpilot, setSyncingTrustpilot] = useState(false);
  const [pingingIndexNow, setPingingIndexNow] = useState(false);

  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [subscribers, setSubscribers] = useState<ProAlertSubscriber[]>([]);
  const [uploading, setUploading] = useState(false);
  const [assetLabel, setAssetLabel] = useState("");
  const [assetFolder, setAssetFolder] = useState("sponsors");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = getAdminAuthHeaders();
      const [cfgRes, mediaRes, alertRes] = await Promise.all([
        fetch("/api/admin/site-config", { headers }),
        fetch("/api/admin/media", { headers }),
        fetch("/api/admin/pro-alerts", { headers }),
      ]);
      const cfgJson = await cfgRes.json().catch(() => null);
      if (cfgRes.ok && cfgJson?.data) {
        if (cfgJson.data.homepage) setHomepage(cfgJson.data.homepage);
        if (cfgJson.data.community) setCommunity(cfgJson.data.community);
        if (cfgJson.data.pro_alerts) setProAlerts(cfgJson.data.pro_alerts);
        if (cfgJson.data.emergency_banner) setEmergencyBanner(cfgJson.data.emergency_banner);
        if (cfgJson.data.analytics) setAnalyticsCfg((prev) => ({ ...prev, ...cfgJson.data.analytics }));
        if (cfgJson.data.trustpilot) {
          const tp = cfgJson.data.trustpilot;
          setTrustpilotCfg({
            profile_url: tp.profile_url || "https://www.trustpilot.com/review/ifxtrades.com",
            evaluate_url: tp.evaluate_url || "https://www.trustpilot.com/evaluate/ifxtrades.com",
            business_unit_id: tp.business_unit_id || "",
            display_score: tp.display_score != null ? String(tp.display_score) : "",
            total_reviews: tp.total_reviews != null ? String(tp.total_reviews) : "",
          });
        }
      }
      const mediaJson = await mediaRes.json().catch(() => null);
      if (mediaRes.ok && Array.isArray(mediaJson?.data)) setMediaAssets(mediaJson.data);

      const alertJson = await alertRes.json().catch(() => null);
      if (alertRes.ok && Array.isArray(alertJson?.data)) setSubscribers(alertJson.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/site-config", {
        method: "PUT",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({
          homepage,
          community,
          pro_alerts: proAlerts,
          emergency_banner: emergencyBanner,
          analytics: analyticsCfg,
          trustpilot: {
            profile_url: trustpilotCfg.profile_url.trim() || "https://www.trustpilot.com/review/ifxtrades.com",
            evaluate_url: trustpilotCfg.evaluate_url.trim() || "https://www.trustpilot.com/evaluate/ifxtrades.com",
            business_unit_id: trustpilotCfg.business_unit_id.trim(),
            display_score: trustpilotCfg.display_score.trim() ? Number(trustpilotCfg.display_score) : null,
            total_reviews: trustpilotCfg.total_reviews.trim() ? Number(trustpilotCfg.total_reviews) : null,
          },
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setStatusMsg("Live Homepage, Pixels, Community Channels & Pro Alert config saved.");
      } else {
        setStatusMsg(json?.error || "Failed saving configuration.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAsset = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ""));
        r.onerror = () => reject(new Error("Read error"));
        r.readAsDataURL(file);
      });
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({
          dataUrl,
          label: assetLabel.trim() || file.name,
          folder: assetFolder,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setAssetLabel("");
        setStatusMsg(`Saved "${json.data.label}" into CRM Media Vault.`);
        await loadAll();
      } else {
        setStatusMsg(json?.error || "Upload failed.");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAsset = async (id: string) => {
    await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: getAdminAuthHeaders(),
    });
    setMediaAssets((curr) => curr.filter((a) => a.id !== id));
  };

  const exportSubscribersCsv = () => {
    const csv = [
      "email,whatsapp_number,telegram_handle,currencies,high_impact_only,updated_at",
      ...subscribers.map((s) =>
        [s.email, s.whatsapp_number, s.telegram_handle, s.currencies.join("|"), s.high_impact_only, s.updated_at].join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ifx-pro-alert-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 font-mono text-xs text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" /> Loading Site Control Plane...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {statusMsg && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 font-mono text-xs text-[#F8FAFC]">
          {statusMsg}
        </div>
      )}

      {/* 1. Live Homepage & Community Channels Editor */}
      <form onSubmit={handleSaveConfig} className="space-y-6 rounded-2xl border border-white/10 bg-[#0D121D] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
            <Globe2 className="h-4 w-4" /> 1. Homepage Copy, Visibility &amp; Community Channels
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#D4AF37] px-5 py-2 font-mono text-xs font-bold uppercase text-[#06080D] hover:bg-[#E5C665] disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Publish Changes Live
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Hero Eyebrow</label>
            <input
              value={homepage.hero_eyebrow}
              onChange={(e) => setHomepage((p) => ({ ...p, hero_eyebrow: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Homepage Headline (H1)</label>
            <input
              value={homepage.hero_title}
              onChange={(e) => setHomepage((p) => ({ ...p, hero_title: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Homepage Subtitle</label>
            <textarea
              rows={2}
              value={homepage.hero_subtitle}
              onChange={(e) => setHomepage((p) => ({ ...p, hero_subtitle: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Primary CTA Label / URL</label>
            <div className="flex gap-2">
              <input
                value={homepage.primary_cta_label}
                onChange={(e) => setHomepage((p) => ({ ...p, primary_cta_label: e.target.value }))}
                className="flex-1 rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
              <input
                value={homepage.primary_cta_url}
                onChange={(e) => setHomepage((p) => ({ ...p, primary_cta_url: e.target.value }))}
                className="w-32 rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Secondary CTA Label / URL</label>
            <div className="flex gap-2">
              <input
                value={homepage.secondary_cta_label}
                onChange={(e) => setHomepage((p) => ({ ...p, secondary_cta_label: e.target.value }))}
                className="flex-1 rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
              <input
                value={homepage.secondary_cta_url}
                onChange={(e) => setHomepage((p) => ({ ...p, secondary_cta_url: e.target.value }))}
                className="w-32 rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4 font-mono text-xs">
          {(
            [
              ["show_webinar_spotlight", "Webinar Spotlight + Countdown"],
              ["show_ai_briefings_block", "AI Macro Scenario Engine"],
              ["show_calendar_block", "Economic Calendar Catalysts"],
              ["show_pro_tradebook_block", "Pro Tradebook Conversion"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 text-slate-200">
              <input
                type="checkbox"
                checked={homepage[key]}
                onChange={(e) => setHomepage((p) => ({ ...p, [key]: e.target.checked }))}
                className="accent-[#D4AF37]"
              />
              {label}
            </label>
          ))}
        </div>

        {/* Community WhatsApp & Telegram Links */}
        <div className="grid gap-4 border-t border-white/10 pt-5 md:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-emerald-400">WhatsApp Community Invite URL</label>
            <input
              value={community.whatsapp_url}
              onChange={(e) => setCommunity((p) => ({ ...p, whatsapp_url: e.target.value }))}
              placeholder="https://chat.whatsapp.com/..."
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-[#38BDF8]">Telegram Community Channel URL</label>
            <input
              value={community.telegram_url}
              onChange={(e) => setCommunity((p) => ({ ...p, telegram_url: e.target.value }))}
              placeholder="https://t.me/..."
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Pro High-Impact Alerts (WhatsApp Link)</label>
            <input
              value={proAlerts.whatsapp_channel_url}
              onChange={(e) => setProAlerts((p) => ({ ...p, whatsapp_channel_url: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Pro High-Impact Alerts (Telegram Link)</label>
            <input
              value={proAlerts.telegram_channel_url}
              onChange={(e) => setProAlerts((p) => ({ ...p, telegram_channel_url: e.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
        </div>

        {/* Emergency Windows & Live Global Alert Banner */}
        <div className="space-y-4 border-t border-white/10 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-rose-300">
                Emergency Window &amp; Live Global Banner
              </div>
              <p className="text-[11px] text-slate-400">
                Display high-priority market alerts, webinar live announcements, or maintenance notices across the live website immediately.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-mono text-xs font-bold text-rose-200">
              <input
                type="checkbox"
                checked={emergencyBanner.enabled}
                onChange={(e) => setEmergencyBanner((p) => ({ ...p, enabled: e.target.checked }))}
                className="accent-rose-400"
              />
              Enable Global Banner
            </label>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Severity</label>
              <select
                value={emergencyBanner.severity}
                onChange={(e) =>
                  setEmergencyBanner((p) => ({ ...p, severity: e.target.value as "info" | "warning" | "emergency" }))
                }
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              >
                <option value="info">Desk Info (Blue)</option>
                <option value="warning">Market Alert (Amber)</option>
                <option value="emergency">Emergency Window (Rose)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Badge Label</label>
              <input
                value={emergencyBanner.badge}
                onChange={(e) => setEmergencyBanner((p) => ({ ...p, badge: e.target.value }))}
                placeholder="LIVE BRIEFING"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Banner Message *</label>
              <input
                value={emergencyBanner.message}
                onChange={(e) => setEmergencyBanner((p) => ({ ...p, message: e.target.value }))}
                placeholder="FOMC Volatility Protocol Active — Spread spikes detected across XAUUSD..."
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">CTA Label</label>
              <input
                value={emergencyBanner.cta_label}
                onChange={(e) => setEmergencyBanner((p) => ({ ...p, cta_label: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">CTA Target URL</label>
              <input
                value={emergencyBanner.cta_url}
                onChange={(e) => setEmergencyBanner((p) => ({ ...p, cta_url: e.target.value }))}
                placeholder="/webinars or /calendar"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>
        </div>

        {/* Analytics, Meta Pixel, Google Ads & Search Indexing */}
        <div className="space-y-4 border-t border-white/10 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                Google Analytics, Meta Pixel &amp; Search Indexing (Plain Control)
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Google Analytics 4 is already live on every page. Below is optional: add your Facebook/Meta Pixel ID or Google Search Console code, then click Save Changes above.
              </p>
              <div className="mt-2 flex flex-wrap gap-2 font-mono text-[10px]">
                <span className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-emerald-300 font-bold">
                  GA4 Active: {analyticsCfg.ga4_measurement_id || "G-GK6Z1JKXS4"}
                </span>
                <span
                  className={`rounded-md border px-2.5 py-1 font-bold ${
                    analyticsCfg.meta_pixel_id.trim()
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : "border-white/15 bg-white/5 text-slate-300"
                  }`}
                >
                  {analyticsCfg.meta_pixel_id.trim()
                    ? `Meta Pixel Live: ${analyticsCfg.meta_pixel_id}`
                    : "Meta Pixel: Not Set (Optional)"}
                </span>
                <span className="rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-1 text-[#38BDF8] font-bold">
                  558 Sitemap URLs Ready
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={pingingIndexNow}
              onClick={async () => {
                setPingingIndexNow(true);
                setStatusMsg(null);
                try {
                  const res = await fetch("/api/admin/seo/ping-indexnow", {
                    method: "POST",
                    headers: getAdminAuthHeaders(),
                  });
                  const json = await res.json().catch(() => null);
                  setStatusMsg(
                    res.ok && json?.success
                      ? `IndexNow submitted ${json.data?.count ?? 0} priority URLs to Bing, Yandex, Naver & AI Search.`
                      : json?.error || "IndexNow ping completed with warnings."
                  );
                } finally {
                  setPingingIndexNow(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 font-mono text-xs font-bold text-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#06080D] disabled:opacity-50"
            >
              {pingingIndexNow ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe2 className="h-3.5 w-3.5" />}
              Ping IndexNow (Global Search)
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">GA4 Measurement ID</label>
              <input
                value={analyticsCfg.ga4_measurement_id}
                onChange={(e) => setAnalyticsCfg((p) => ({ ...p, ga4_measurement_id: e.target.value }))}
                placeholder="G-GK6Z1JKXS4"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Meta (Facebook) Pixel ID</label>
              <input
                value={analyticsCfg.meta_pixel_id}
                onChange={(e) => setAnalyticsCfg((p) => ({ ...p, meta_pixel_id: e.target.value }))}
                placeholder="123456789012345"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Google Ads / Tag ID</label>
              <input
                value={analyticsCfg.google_ads_id}
                onChange={(e) => setAnalyticsCfg((p) => ({ ...p, google_ads_id: e.target.value }))}
                placeholder="AW-XXXXXXXXXX"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Google Search Console Token</label>
              <input
                value={analyticsCfg.gsc_verification_token}
                onChange={(e) => setAnalyticsCfg((p) => ({ ...p, gsc_verification_token: e.target.value }))}
                placeholder="google-site-verification content token"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Bing Webmaster Verification</label>
              <input
                value={analyticsCfg.bing_verification_token}
                onChange={(e) => setAnalyticsCfg((p) => ({ ...p, bing_verification_token: e.target.value }))}
                placeholder="msvalidate.01 content token"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>
        </div>

        {/* Live Trustpilot Link & Auto-Sync Control */}
        <div className="space-y-4 border-t border-white/10 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#00B67A]">
                Live Trustpilot Connection &amp; Rating Sync
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Connects your Trustpilot page directly to the homepage &amp; footer. Add your 24-character Trustpilot Business Unit ID (or updated rating) to auto-sync live scores and reviews.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingTrustpilot}
              onClick={async () => {
                setSyncingTrustpilot(true);
                setStatusMsg(null);
                try {
                  const res = await fetch("/api/admin/trustpilot/sync", {
                    method: "POST",
                    headers: getAdminAuthHeaders(),
                    body: JSON.stringify({
                      profile_url: trustpilotCfg.profile_url,
                      evaluate_url: trustpilotCfg.evaluate_url,
                      business_unit_id: trustpilotCfg.business_unit_id,
                      display_score: trustpilotCfg.display_score.trim() ? Number(trustpilotCfg.display_score) : undefined,
                      total_reviews: trustpilotCfg.total_reviews.trim() ? Number(trustpilotCfg.total_reviews) : undefined,
                    }),
                  });
                  const json = await res.json().catch(() => null);
                  if (res.ok && json?.success) {
                    const tp = json.data?.trustpilot;
                    if (tp) {
                      setTrustpilotCfg({
                        profile_url: tp.profile_url || trustpilotCfg.profile_url,
                        evaluate_url: tp.evaluate_url || trustpilotCfg.evaluate_url,
                        business_unit_id: tp.business_unit_id || "",
                        display_score: tp.display_score != null ? String(tp.display_score) : "",
                        total_reviews: tp.total_reviews != null ? String(tp.total_reviews) : "",
                      });
                    }
                    setStatusMsg(
                      json.data?.fetched_from_upstream
                        ? `Synced live score (${tp?.display_score}/5, ${tp?.total_reviews} reviews) straight from Trustpilot.`
                        : "Trustpilot profile URL & verified rating saved live."
                    );
                  } else {
                    setStatusMsg(json?.error || "Trustpilot sync failed.");
                  }
                } finally {
                  setSyncingTrustpilot(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00B67A]/45 bg-[#00B67A]/15 px-3 py-1.5 font-mono text-xs font-bold text-[#00B67A] hover:bg-[#00B67A] hover:text-[#06080D] disabled:opacity-50 cursor-pointer"
            >
              {syncingTrustpilot ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Sync Trustpilot Now
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Trustpilot Profile URL</label>
              <input
                value={trustpilotCfg.profile_url}
                onChange={(e) => setTrustpilotCfg((p) => ({ ...p, profile_url: e.target.value }))}
                placeholder="https://www.trustpilot.com/review/ifxtrades.com"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Trustpilot Write-Review URL</label>
              <input
                value={trustpilotCfg.evaluate_url}
                onChange={(e) => setTrustpilotCfg((p) => ({ ...p, evaluate_url: e.target.value }))}
                placeholder="https://www.trustpilot.com/evaluate/ifxtrades.com"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Business Unit ID (24-hex optional)</label>
              <input
                value={trustpilotCfg.business_unit_id}
                onChange={(e) => setTrustpilotCfg((p) => ({ ...p, business_unit_id: e.target.value }))}
                placeholder="From Trustpilot Business -> TrustBox"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Verified Live Score (1.0 - 5.0)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={trustpilotCfg.display_score}
                onChange={(e) => setTrustpilotCfg((p) => ({ ...p, display_score: e.target.value }))}
                placeholder="e.g. 4.6"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Total Verified Reviews</label>
              <input
                type="number"
                min="0"
                value={trustpilotCfg.total_reviews}
                onChange={(e) => setTrustpilotCfg((p) => ({ ...p, total_reviews: e.target.value }))}
                placeholder="e.g. 48"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>
        </div>
      </form>

      {/* 2. CRM Media Vault (Uploaded Broker Logos, Covers & Speaker Portraits) */}
      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0D121D] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
            <ImagePlus className="h-4 w-4" /> 2. CRM Media Vault ({mediaAssets.length} Assets)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={assetLabel}
              onChange={(e) => setAssetLabel(e.target.value)}
              placeholder="Asset label (e.g. Vantage Logo)"
              className="rounded-lg border border-white/15 bg-[#06080D] px-3 py-1.5 text-xs text-white"
            />
            <select
              value={assetFolder}
              onChange={(e) => setAssetFolder(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-1.5 font-mono text-xs text-white"
            >
              <option value="sponsors">Sponsors</option>
              <option value="brokers">Brokers</option>
              <option value="webinars">Webinars</option>
              <option value="speakers">Speakers</option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#F8FAFC] hover:bg-[#D4AF37] hover:text-[#06080D]">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              Upload Image
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void handleUploadAsset(f);
                }}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {mediaAssets.length === 0 ? (
          <p className="font-mono text-xs text-slate-400">
            No assets uploaded yet. Upload broker logos, sponsor banners, or speaker portraits here to reuse them across Sponsors &amp; Webinars.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {mediaAssets.map((asset) => (
              <div key={asset.id} className="rounded-xl border border-white/10 bg-[#06080D] p-2.5 space-y-2">
                <div className="aspect-video overflow-hidden rounded bg-[#0D121D] flex items-center justify-center">
                  <img src={asset.url} alt={asset.label} className="h-full w-full object-contain" />
                </div>
                <div className="truncate text-[11px] font-semibold text-white">{asset.label}</div>
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(asset.url);
                      setCopiedId(asset.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    {copiedId === asset.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedId === asset.id ? "Copied" : "Copy URL"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAsset(asset.id)}
                    className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    aria-label={`Delete ${asset.label}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Pro High-Impact Alert Subscribers (WhatsApp & Telegram) */}
      <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0D121D] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-emerald-400">
            <MessageCircle className="h-4 w-4" /> 3. Pro High-Impact Catalyst Alert Roster ({subscribers.length})
          </div>
          <button
            type="button"
            disabled={subscribers.length === 0}
            onClick={exportSubscribersCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#06080D] px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export Alert CSV
          </button>
        </div>

        {subscribers.length === 0 ? (
          <p className="font-mono text-xs text-slate-400">
            No Pro subscribers enrolled for CPI/FOMC/NFP WhatsApp &amp; Telegram alerts yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">WhatsApp</th>
                  <th className="py-2 pr-4">Telegram</th>
                  <th className="py-2 pr-4">Currencies</th>
                  <th className="py-2">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-slate-200">
                {subscribers.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-4 font-semibold text-white">{s.email}</td>
                    <td className="py-2 pr-4 text-emerald-300">{s.whatsapp_number || " - "}</td>
                    <td className="py-2 pr-4 text-[#38BDF8]">{s.telegram_handle || " - "}</td>
                    <td className="py-2 pr-4">{s.currencies.join(", ")}</td>
                    <td className="py-2 text-slate-400">{new Date(s.updated_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

