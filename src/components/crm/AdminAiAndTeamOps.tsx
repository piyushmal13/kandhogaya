import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Cpu,
  Download,
  FileCode2,
  ImagePlus,
  Loader2,
  Network,
  Plus,
  Rss,
  Send,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";

interface AiProviderItem {
  id: string;
  label: string;
  tier: string;
  configured: boolean;
  endpointUrl?: string;
  lastError?: string | null;
}

interface StaffSeat {
  id: string;
  full_name: string;
  email: string;
  role: string;
  desk_region: string;
  active: boolean;
}

interface RssFeedItem {
  id: string;
  url: string;
  source: string;
  category: string;
  impact: string;
  currencies: string[];
  custom?: boolean;
}

function opsHeaders() {
  const key = sessionStorage.getItem("ifx_admin_key") || "";
  return { "Content-Type": "application/json", "x-admin-key": key };
}

export const AdminAiAndTeamOps: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<AiProviderItem[]>([]);
  const [lastProvider, setLastProvider] = useState("deterministic");
  const [feeds, setFeeds] = useState<RssFeedItem[]>([]);
  const [seats, setSeats] = useState<StaffSeat[]>([]);
  const [n8nFiles, setN8nFiles] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Colab / Custom LLM Form
  const [customUrl, setCustomUrl] = useState("");
  const [customKey, setCustomKey] = useState("");
  const [savingAi, setSavingAi] = useState(false);

  // Team Seat Form
  const [newSeat, setNewSeat] = useState({ full_name: "", email: "", role: "BDM_BROKER", desk_region: "Global" });

  // RSS Feed Form
  const [newFeed, setNewFeed] = useState({ url: "", source: "", category: "macro", impact: "MEDIUM", currencies: "EURUSD, XAUUSD" });

  // NotebookLM Workbench State
  const [packData, setPackData] = useState<{ filename: string; markdown: string; promptSuggestion: string } | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftCategory, setDraftCategory] = useState("Macro Research");
  const [draftMarkdown, setDraftMarkdown] = useState("");
  const [imageMode, setImageMode] = useState<"satori" | "flux_or_satori">("satori");
  const [publishNow, setPublishNow] = useState(false);
  const [importingDraft, setImportingDraft] = useState(false);
  const [generatedPreview, setGeneratedPreview] = useState<{ publicUrl: string; source: string; bytes: number } | null>(null);
  const [webhookTestUrl, setWebhookTestUrl] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/ops/overview-hub", { headers: opsHeaders() });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setProviders(json.data.ai?.providers || []);
        setLastProvider(json.data.ai?.lastProviderUsed || "deterministic");
        const colab = (json.data.ai?.providers || []).find((p: AiProviderItem) => p.id === "custom_colab");
        if (colab?.endpointUrl) setCustomUrl(colab.endpointUrl);
        setFeeds(json.data.rss_feeds || []);
        setSeats(json.data.staff_seats || []);
        setN8nFiles(json.data.n8n_workflows || []);
        setDrafts(json.data.drafts || []);
      }
    } catch {
      setFeedback("Unable to load AI & Team Ops overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSaveCustomAi = async (testPing: boolean) => {
    setSavingAi(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ops/ai-config", {
        method: "POST",
        headers: opsHeaders(),
        body: JSON.stringify({
          custom_endpoint_url: customUrl,
          custom_api_key: customKey,
          test_ping: testPing,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setProviders(json.data.ai?.providers || []);
        const pingInfo = json.data.testResult
          ? ` Live test response via ${json.data.testResult.provider} (${json.data.testResult.latencyMs}ms): "${json.data.testResult.text}"`
          : " Saved endpoint config.";
        setFeedback(`AI Waterfall updated.${pingInfo}`);
      } else {
        setFeedback(json.error || "Failed saving AI config.");
      }
    } catch {
      setFeedback("Network error saving AI config.");
    } finally {
      setSavingAi(false);
    }
  };

  const handleAddSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/ops/team-seats", {
      method: "POST",
      headers: opsHeaders(),
      body: JSON.stringify(newSeat),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setNewSeat({ full_name: "", email: "", role: "BDM_BROKER", desk_region: "Global" });
      setFeedback(`Staff seat assigned for ${json.data.full_name} (${json.data.role}).`);
      void loadOverview();
    } else {
      setFeedback(json.error || "Failed creating team seat.");
    }
  };

  const handleDeleteSeat = async (id: string) => {
    await fetch(`/api/admin/ops/team-seats/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: opsHeaders(),
    });
    void loadOverview();
  };

  const handleAddFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/ops/rss-sources", {
      method: "POST",
      headers: opsHeaders(),
      body: JSON.stringify(newFeed),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setNewFeed({ url: "", source: "", category: "macro", impact: "MEDIUM", currencies: "EURUSD, XAUUSD" });
      setFeedback(`Added RSS feed: ${json.data.source}`);
      void loadOverview();
    } else {
      setFeedback(json.error || "Failed adding RSS feed.");
    }
  };

  const handleDeleteFeed = async (id: string) => {
    await fetch(`/api/admin/ops/rss-sources/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: opsHeaders(),
    });
    void loadOverview();
  };

  const handleExportNotebookLmPack = async () => {
    setFeedback(null);
    const res = await fetch("/api/admin/ops/notebooklm-pack", { headers: opsHeaders() });
    const json = await res.json();
    if (res.ok && json.success) {
      setPackData(json.data);
      const blob = new Blob([json.data.markdown], { type: "text/markdown;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = json.data.filename;
      link.click();
      URL.revokeObjectURL(url);
      setFeedback("Downloaded NotebookLM / Colab Markdown Research Pack.");
    }
  };

  const handleGenerateCover = async () => {
    setFeedback(null);
    const res = await fetch("/api/admin/ops/auto-image", {
      method: "POST",
      headers: opsHeaders(),
      body: JSON.stringify({
        title: draftTitle || "IFXTrades Quantitative Research Brief",
        category: draftCategory,
        mode: imageMode,
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setGeneratedPreview(json.data);
      setFeedback(`Generated cached WebP via ${json.data.source} (${Math.round(json.data.bytes / 1024)} KB).`);
    } else {
      setFeedback(json.error || "Failed generating cover.");
    }
  };

  const handleImportDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportingDraft(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ops/notebooklm-import", {
        method: "POST",
        headers: opsHeaders(),
        body: JSON.stringify({
          title: draftTitle,
          category: draftCategory,
          markdown: draftMarkdown,
          image_mode: imageMode,
          publish_now: publishNow,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setGeneratedPreview({ publicUrl: json.data.cover_url, source: json.data.image_source, bytes: 32000 });
        setDraftTitle("");
        setDraftMarkdown("");
        setFeedback(`Saved "${json.data.title}" (${json.data.status}) with cached cover ${json.data.cover_url} and Remotion Video Props.`);
        void loadOverview();
      } else {
        setFeedback(json.error || "Draft import rejected.");
      }
    } finally {
      setImportingDraft(false);
    }
  };

  const handlePingWebhook = async () => {
    const res = await fetch("/api/admin/ops/webhook-ping", {
      method: "POST",
      headers: opsHeaders(),
      body: JSON.stringify({ webhook_url: webhookTestUrl || undefined }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      const d = json.data;
      setFeedback(
        d.ok
          ? `Webhook HTTP ${d.status} OK (${d.latency_ms}ms) -> ${d.target}`
          : `Webhook unreachable (${d.error || "status " + d.status}) -> ${d.target}`
      );
    } else {
      setFeedback(json.error || "Webhook test failed.");
    }
  };

  const handleDownloadWorkflow = async (filename: string) => {
    const res = await fetch(`/api/admin/ops/n8n/${encodeURIComponent(filename)}`, { headers: opsHeaders() });
    if (!res.ok) return;
    const text = await res.text();
    const blob = new Blob([text], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="py-16 text-center font-mono text-xs text-slate-400">Loading Multi-Team CRM &amp; AI Ops Hub…</div>;
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#0D121D] p-4 font-mono text-xs text-[#F8FAFC] flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* 1. FREE AI WATERFALL + COLAB / OLLAMA BRIDGE */}
      <section className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-[#D4AF37]" />
            <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-white">
              Zero-Subscription AI Waterfall &amp; Colab / Notebook LLM Router
            </h3>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] text-emerald-300">
            Active Engine: {lastProvider}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {providers.map((p) => (
            <div key={p.id} className="rounded-xl border border-white/[0.08] bg-[#06080D] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-bold text-white uppercase">{p.id}</span>
                <span className={p.configured ? "text-emerald-400 font-bold" : "text-slate-500"}>
                  {p.configured ? "ACTIVE" : "UNSET"}
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-200">{p.label}</div>
              <div className="text-[10px] text-slate-500">{p.tier}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3 pt-2">
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="Custom Colab / Ollama Tunnel URL (https://...)"
            className="sm:col-span-1 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
          />
          <input
            type="password"
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
            placeholder="Optional Bearer Key for Self-Hosted LLM"
            className="sm:col-span-1 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={savingAi}
              onClick={() => void handleSaveCustomAi(false)}
              className="flex-1 rounded-lg border border-white/15 px-3 py-2 font-mono text-xs font-bold text-white hover:border-[#D4AF37]"
            >
              Save Endpoint
            </button>
            <button
              type="button"
              disabled={savingAi}
              onClick={() => void handleSaveCustomAi(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 font-mono text-xs font-bold text-[#06080D] hover:bg-[#E8CC91]"
            >
              {savingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Test AI Waterfall
            </button>
          </div>
        </div>
      </section>

      {/* 2. GOOGLE NOTEBOOKLM RESEARCH PACK + AUTO-IMAGE STUDIO */}
      <section className="rounded-2xl border border-[#38BDF8]/25 bg-[#0D121D] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Bot className="h-4 w-4 text-[#38BDF8]" />
            <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-white">
              Google NotebookLM Bridge &amp; Zero-Credit WebP Image Studio
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void handleExportNotebookLmPack()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-2 font-mono text-xs font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20"
          >
            <Download className="h-3.5 w-3.5" /> Export Live Research Pack (.md)
          </button>
        </div>

        {packData && (
          <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 space-y-2 text-xs">
            <div className="font-mono text-[10px] font-bold uppercase text-[#D4AF37]">Recommended NotebookLM Prompt</div>
            <p className="font-mono text-slate-300 select-all">{packData.promptSuggestion}</p>
          </div>
        )}

        <form onSubmit={handleImportDraft} className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Article Headline (e.g. BOJ Yield Shift & USDJPY Slippage)"
                className="sm:col-span-2 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              >
                <option value="Macro Research">Macro Research</option>
                <option value="Algorithmic Systems">Algorithmic Systems</option>
                <option value="Risk Engineering">Risk Engineering</option>
                <option value="Liquidity & Venues">Liquidity &amp; Venues</option>
              </select>
            </div>
            <textarea
              required
              rows={5}
              value={draftMarkdown}
              onChange={(e) => setDraftMarkdown(e.target.value)}
              placeholder="Paste NotebookLM Study Guide or Colab-generated Markdown brief here…"
              className="w-full rounded-lg border border-white/10 bg-[#06080D] p-3 font-mono text-xs text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <select
                  value={imageMode}
                  onChange={(e) => setImageMode(e.target.value as any)}
                  className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-xs text-white"
                >
                  <option value="satori">Zero-Credit Satori WebP Card</option>
                  <option value="flux_or_satori">Free Flux / HF + WebP Cache Fallback</option>
                </select>
                <label className="inline-flex items-center gap-2 font-mono text-xs text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} className="accent-[#D4AF37]" />
                  Publish Immediately
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleGenerateCover()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 font-mono text-xs text-slate-200 hover:border-[#D4AF37]"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#D4AF37]" /> Preview Auto-Cover
                </button>
                <button
                  type="submit"
                  disabled={importingDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 font-mono text-xs font-bold uppercase text-[#06080D] hover:bg-[#E8CC91] disabled:opacity-50"
                >
                  {importingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Save Draft &amp; Video Props
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#06080D] p-4 flex flex-col justify-between space-y-3">
            <div className="font-mono text-[10px] uppercase text-slate-400">Cached Editorial Cover Preview</div>
            {generatedPreview ? (
              <div className="space-y-2">
                <img
                  src={generatedPreview.publicUrl}
                  alt="Generated WebP cover preview"
                  className="aspect-[1200/630] w-full rounded-lg border border-white/10 object-cover"
                />
                <div className="font-mono text-[10px] text-emerald-400">
                  {generatedPreview.source} · {generatedPreview.publicUrl}
                </div>
              </div>
            ) : (
              <div className="aspect-[1200/630] flex items-center justify-center rounded-lg border border-dashed border-white/15 text-center text-xs text-slate-500 p-4">
                Enter headline &amp; click "Preview Auto-Cover" for instant WebP generation.
              </div>
            )}
            <div className="font-mono text-[10px] text-slate-400">Stored Drafts: {drafts.length}</div>
          </div>
        </form>
      </section>

      {/* 3. MULTI-EMPLOYEE CRM SEATS & RSS FEED SOURCES */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Employee Team RBAC Seats */}
        <section className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4">
          <div className="flex items-center gap-2 font-mono text-sm font-bold uppercase text-white">
            <Users className="h-4 w-4 text-[#D4AF37]" /> Multi-Employee Team Seats ({seats.length})
          </div>
          <form onSubmit={handleAddSeat} className="grid gap-2.5 sm:grid-cols-2">
            <input
              required
              placeholder="Employee Full Name"
              value={newSeat.full_name}
              onChange={(e) => setNewSeat({ ...newSeat, full_name: e.target.value })}
              className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
            <input
              required
              type="email"
              placeholder="Work Email"
              value={newSeat.email}
              onChange={(e) => setNewSeat({ ...newSeat, email: e.target.value })}
              className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
            <select
              value={newSeat.role}
              onChange={(e) => setNewSeat({ ...newSeat, role: e.target.value })}
              className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            >
              <option value="BDM_BROKER">BDM (Broker Sponsors)</option>
              <option value="ACCOUNT_MANAGER">Account Manager (IB/Traders)</option>
              <option value="CONTENT_EDITOR">Content &amp; Social Editor</option>
              <option value="QUANT_ANALYST">Quant / MQL5 Engineer</option>
              <option value="OWNER">Owner / Admin</option>
            </select>
            <div className="flex gap-2">
              <input
                placeholder="Region (MENA/EU/APAC)"
                value={newSeat.desk_region}
                onChange={(e) => setNewSeat({ ...newSeat, desk_region: e.target.value })}
                className="flex-1 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
              <button type="submit" className="rounded-lg bg-[#D4AF37] px-3 py-2 font-mono text-xs font-bold text-[#06080D]">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="divide-y divide-white/[0.06]">
            {seats.length === 0 ? (
              <div className="py-4 font-mono text-xs text-slate-500">
                Single-owner mode active. Add BDMs or Content Editors as your team grows.
              </div>
            ) : (
              seats.map((seat) => (
                <div key={seat.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-white">{seat.full_name}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {seat.email} · {seat.role} ({seat.desk_region})
                    </div>
                  </div>
                  <button type="button" onClick={() => void handleDeleteSeat(seat.id)} className="text-rose-400 hover:text-rose-300">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Dynamic RSS News & Blog Sources */}
        <section className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4">
          <div className="flex items-center gap-2 font-mono text-sm font-bold uppercase text-white">
            <Rss className="h-4 w-4 text-[#38BDF8]" /> News &amp; Central Bank RSS Feeds ({feeds.length})
          </div>
          <form onSubmit={handleAddFeed} className="grid gap-2.5 sm:grid-cols-2">
            <input
              required
              placeholder="Publisher Name (e.g. BIS Speeches)"
              value={newFeed.source}
              onChange={(e) => setNewFeed({ ...newFeed, source: e.target.value })}
              className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
            <input
              required
              type="url"
              placeholder="https://.../rss.xml"
              value={newFeed.url}
              onChange={(e) => setNewFeed({ ...newFeed, url: e.target.value })}
              className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
            <input
              placeholder="Currencies (USD, XAUUSD)"
              value={newFeed.currencies}
              onChange={(e) => setNewFeed({ ...newFeed, currencies: e.target.value })}
              className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            />
            <button type="submit" className="rounded-lg bg-[#38BDF8] px-3 py-2 font-mono text-xs font-bold uppercase text-[#06080D]">
              Add Custom RSS Source
            </button>
          </form>

          <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.06] pr-1">
            {feeds.map((f) => (
              <div key={f.id} className="flex items-center justify-between py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {f.source}{" "}
                    <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-[#D4AF37]">
                      {f.custom ? "CUSTOM" : "CORE"}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 truncate">{f.url}</div>
                </div>
                {f.custom && (
                  <button type="button" onClick={() => void handleDeleteFeed(f.id)} className="shrink-0 text-rose-400 hover:text-rose-300 ml-2">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 4. REAL N8N WEBHOOK TESTER & 1-CLICK WORKFLOW PACK */}
      <section className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-sm font-bold uppercase text-white">
            <Network className="h-4 w-4 text-emerald-400" /> n8n Automation Bridge &amp; Exportable Blueprints
          </div>
          <div className="flex gap-2">
            <input
              type="url"
              value={webhookTestUrl}
              onChange={(e) => setWebhookTestUrl(e.target.value)}
              placeholder="Override n8n Webhook URL (optional)"
              className="w-64 rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-xs text-white"
            />
            <button
              type="button"
              onClick={() => void handlePingWebhook()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1.5 font-mono text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
            >
              <Send className="h-3.5 w-3.5" /> Real Webhook Ping
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {n8nFiles.map((file) => (
            <button
              key={file}
              type="button"
              onClick={() => void handleDownloadWorkflow(file)}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-[#06080D] p-3.5 text-left font-mono text-xs text-slate-200 hover:border-[#D4AF37]"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <FileCode2 className="h-4 w-4 text-[#D4AF37] shrink-0" />
                <span className="truncate">{file}</span>
              </span>
              <Download className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
