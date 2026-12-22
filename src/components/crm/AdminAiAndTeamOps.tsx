import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Cpu,
  Download,
  FileCode2,
  ImagePlus,
  Loader2,
  Network,
  Play,
  Plus,
  RefreshCw,
  Rss,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Users,
} from "lucide-react";
import { CRM_PERMISSION_OPTIONS, getAdminAuthHeaders } from "../../lib/adminAuth";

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
  permissions?: string[];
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

interface DraftRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  cover_url?: string;
  status: string;
  created_at: string;
}

type CronJobKey = | "sync-news-media" | "sync-calendar" | "live-broadcaster" | "crm-sla-digest";

type CronStatus = "PASS" | "WARN" | "FAIL";

interface CronRunRecord {
  id: string;
  jobName: string;
  status: CronStatus;
  fetchedCount: number;
  validatedCount: number;
  rejectedCount: number;
  verifiedReadback: boolean;
  durationMs: number;
  ranAt: string;
  details: Record<string, unknown>;
}

interface CronTriggerResult {
  jobKey: CronJobKey;
  ok: boolean;
  httpStatus: number;
  statusLabel: string;
  summary: string;
  durationMs: number;
  triggeredAt: string;
}

interface CronJobDefinition {
  key: CronJobKey;
  label: string;
  cadence: string;
  description: string;
}

const CRON_JOBS: ReadonlyArray<CronJobDefinition> = [
  {
    key: "sync-news-media",
    label: "News + Media Wire",
    cadence: "Every 15 mins",
    description: "Ingests RSS macro headlines, validates compliance rules, & verifies Turso readback.",
  },
  {
    key: "sync-calendar",
    label: "Macro Calendar Sync",
    cadence: "Every 30 mins",
    description: "Refreshes high-impact economic calendar events & verifies snapshot readback.",
  },
  {
    key: "live-broadcaster",
    label: "Live Broadcaster",
    cadence: "Every 2 hours",
    description: "Generates human-desk briefing and dispatches or queues channel broadcasts.",
  },
  {
    key: "crm-sla-digest",
    label: "CRM SLA Digest",
    cadence: "Daily 08:00 UTC",
    description: "Audits open retail/B2B pipeline SLA timers & triggers team digest alerts.",
  },
];

function opsHeaders(): Record<string, string> {
  return getAdminAuthHeaders();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string") return val;
  }
  return "";
}

function readNumber(obj: Record<string, unknown>, fallback: number, ...keys: string[]): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "") {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function readBoolean(obj: Record<string, unknown>, fallback: boolean, ...keys: string[]): boolean {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "boolean") return val;
    if (typeof val === "number") return val !== 0;
    if (typeof val === "string") {
      if (val.toLowerCase() === "true") return true;
      if (val.toLowerCase() === "false") return false;
    }
  }
  return fallback;
}

function normalizeCronStatus(raw: string): CronStatus {
  const upper = raw.trim().toUpperCase();
  if (upper === "WARN" || upper === "WARNING" || upper === "DEGRADED") return "WARN";
  if (upper === "FAIL" || upper === "FAILED" || upper === "ERROR") return "FAIL";
  return "PASS";
}

const linkedinStatusLabels = new Map([
  ["confirmed", "Confirmed"],
  ["not_observed", "No outcome recorded"],
  ["not_due", "Not due"],
  ["paused", "Paused"],
  ["configuration_missing", "Configuration missing"],
  ["auth_required", "Company authorization required"],
  ["no_content", "No publishable content"],
  ["duplicate", "Already recorded"],
  ["rejected", "Request rejected"],
  ["retryable", "Rate limited"],
  ["unknown_delivery", "Delivery unconfirmed"],
]);

function LinkedInCronSummary({ details }: { details: Record<string, unknown> }) {
  const delivery = details.linkedin_delivery;
  if (!isRecord(delivery)) return null;
  const slots = [["blog", "Blog"], ["post", "Market post"], ["team", "Team cycle"]];
  const summary = slots.flatMap(([key, label]) => {
    const outcome = delivery[key];
    if (!isRecord(outcome)) return [];
    const status = linkedinStatusLabels.get(readString(outcome, "status"));
    return status ? [`${label} ${status.toLowerCase()}`] : [];
  }).join(" · ");
  return summary ? <div className="mt-1 text-[11px] text-[#CBD5E1]">LinkedIn · {summary}</div> : null;
}

function parseCronHealthPayload(json: unknown): CronRunRecord[] {
  if (!isRecord(json)) return [];
  const data = json.data;
  let rows: unknown[] = [];
  if (Array.isArray(data)) rows = data;
  else if (isRecord(data)) {
    if (Array.isArray(data.runs)) rows = data.runs;
    else if (Array.isArray(data.records)) rows = data.records;
    else if (Array.isArray(data.history)) rows = data.history;
    else if (Array.isArray(data.logs)) rows = data.logs;
  }

  const parsed: CronRunRecord[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!isRecord(row)) continue;
    const jobName = readString(row, "jobName", "job_name", "job");
    if (!jobName) continue;
    parsed.push({
      id: readString(row, "id") || `cron_${i}_${jobName}`,
      jobName,
      status: normalizeCronStatus(readString(row, "status")),
      fetchedCount: readNumber(row, 0, "fetchedCount", "fetched_count", "fetched"),
      validatedCount: readNumber(row, 0, "validatedCount", "validated_count", "validated"),
      rejectedCount: readNumber(row, 0, "rejectedCount", "rejected_count", "rejected"),
      verifiedReadback: readBoolean(row, false, "verifiedReadback", "verified_readback"),
      durationMs: readNumber(row, 0, "durationMs", "duration_ms"),
      ranAt: readString(row, "ranAt", "ran_at", "createdAt", "created_at") || new Date().toISOString(),
      details: isRecord(row.details) ? row.details : {},
    });
  }
  return parsed;
}

interface EditorialAgentRole {
  id: string;
  code: string;
  name: string;
  desk: string;
  responsibility: string;
  status: string;
}

interface TokenGovernorAgentRow {
  role: string;
  label: string;
  maxTokensPerTask: number;
  usedTokens: number;
  savedTokens: number;
  zeroTokenHits: number;
  callsCount: number;
  lastTaskAt: string | null;
}

interface TokenGovernorReport {
  day: string;
  dailyBudgetTokens: number;
  remainingBudgetTokens: number;
  usedTokensToday: number;
  savedTokensToday: number;
  zeroTokenHitsToday: number;
  totalCallsToday: number;
  efficiencyPct: number;
  zeroTokenFirst: boolean;
  promptCompression: boolean;
  cacheEntries: number;
  agents: TokenGovernorAgentRow[];
}

const ROLE_PERMISSION_PRESETS: Record<string, string[]> = {
  OWNER: ["all"],
  ADMIN: ["all"],
  SALES: ["dashboard", "leads", "algos"],
  MARKETING: ["dashboard", "sponsors", "leads", "webinars", "broadcast"],
  DESIGNER: ["dashboard", "sponsors", "webinars", "blogs"],
  BDM_BROKER: ["dashboard", "sponsors", "leads"],
  SPONSOR_MANAGER: ["dashboard", "sponsors", "leads"],
  WEBINAR_MANAGER: ["dashboard", "webinars", "leads"],
  ACCOUNT_MANAGER: ["dashboard", "leads", "coupons", "webinars"],
  CONTENT_EDITOR: ["dashboard", "blogs", "broadcast", "webinars"],
  QUANT_ANALYST: ["dashboard", "algos", "blogs"],
  SUPPORT: ["dashboard", "leads", "coupons", "analytics"],
};

export const AdminAiAndTeamOps: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<AiProviderItem[]>([]);
  const [lastProvider, setLastProvider] = useState("deterministic");
  const [tokenGovernor, setTokenGovernor] = useState<TokenGovernorReport | null>(null);
  const [savingGovernor, setSavingGovernor] = useState(false);
  const [governedRole, setGovernedRole] = useState("coo_orchestrator");
  const [governedPrompt, setGovernedPrompt] = useState("");
  const [governedOutput, setGovernedOutput] = useState<string | null>(null);
  const [editorialAgents, setEditorialAgents] = useState<EditorialAgentRole[]>([]);
  const [running16Desk, setRunning16Desk] = useState(false);
  const [feeds, setFeeds] = useState<RssFeedItem[]>([]);
  const [seats, setSeats] = useState<StaffSeat[]>([]);
  const [n8nFiles, setN8nFiles] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // 24/7 Cloud Cron & Self-Healing Monitor State
  const [cronRuns, setCronRuns] = useState<CronRunRecord[]>([]);
  const [cronLoading, setCronLoading] = useState(false);
  const [runningJob, setRunningJob] = useState<CronJobKey | null>(null);
  const [lastTrigger, setLastTrigger] = useState<CronTriggerResult | null>(null);
  const [setupGuideOpen, setSetupGuideOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [bridgeTestStatus, setBridgeTestStatus] = useState<string | null>(null);
  const [testingBridge, setTestingBridge] = useState(false);

  // Colab / Custom LLM Form
  const [customUrl, setCustomUrl] = useState("");
  const [customKey, setCustomKey] = useState("");
  const [savingAi, setSavingAi] = useState(false);

  // Team Seat Form
  const [newSeat, setNewSeat] = useState({
    full_name: "",
    email: "",
    role: "WEBINAR_MANAGER",
    desk_region: "Global",
    permissions: ["dashboard", "webinars", "leads"] as string[],
  });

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

  const loadCronHealth = useCallback(async () => {
    setCronLoading(true);
    try {
      const res = await fetch("/api/cron/health-status", { headers: opsHeaders() });
      const json: unknown = await res.json().catch(() => ({}));
      if (res.ok) {
        setCronRuns(parseCronHealthPayload(json));
      }
    } catch {
      // Non-fatal: cron telemetry panel stays usable for manual triggers
    } finally {
      setCronLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [res] = await Promise.all([
        fetch("/api/admin/ops/overview-hub", { headers: opsHeaders() }),
        loadCronHealth(),
      ]);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setProviders(json.data.ai?.providers || []);
        setLastProvider(json.data.ai?.lastProviderUsed || "deterministic");
        if (json.data.token_governor) setTokenGovernor(json.data.token_governor);
        setEditorialAgents(Array.isArray(json.data.editorial_team_agents) ? json.data.editorial_team_agents : []);
        const colab = (json.data.ai?.providers || []).find((p: AiProviderItem) => p.id === "custom_colab");
        if (colab?.endpointUrl) setCustomUrl(colab.endpointUrl);
        setFeeds(json.data.rss_feeds || []);
        setSeats(json.data.staff_seats || []);
        setN8nFiles(json.data.n8n_workflows || []);
        setDrafts(Array.isArray(json.data.drafts) ? (json.data.drafts as DraftRecord[]) : []);
      }
    } catch {
      setFeedback("Unable to load AI & Team Ops overview.");
    } finally {
      setLoading(false);
    }
  }, [loadCronHealth]);

  const handleRun16DeskPipeline = async () => {
    setRunning16Desk(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ops/run-16-desk-pipeline", {
        method: "POST",
        headers: opsHeaders(),
        body: JSON.stringify({ batch_size: 6 }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const b = json.data?.seo_batch || {};
        setFeedback(
          `16-Agent Newsroom Swarm complete: refreshed ${json.data?.wire_refreshed_count ?? 0} live wire items, created ${b.created ?? 0} deep GEO/SEO briefings (${b.published ?? 0} published + IndexNow pinged).`
        );
        void loadOverview();
      } else {
        setFeedback(json?.error || "Failed executing 16-agent editorial pipeline.");
      }
    } catch {
      setFeedback("Network error triggering 16-agent newsroom pipeline.");
    } finally {
      setRunning16Desk(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleTriggerCron = async (jobKey: CronJobKey) => {
    setRunningJob(jobKey);
    const startedAt = performance.now();
    try {
      let res = await fetch(`/api/cron/${jobKey}`, {
        method: "GET",
        headers: opsHeaders(),
      });
      if (res.status === 405) {
        res = await fetch(`/api/cron/${jobKey}`, {
          method: "POST",
          headers: opsHeaders(),
          body: JSON.stringify({ trigger: "manual_admin_ops" }),
        });
      }

      const json: unknown = await res.json().catch(() => ({}));
      const elapsed = Math.round(performance.now() - startedAt);
      const dataObj = isRecord(json) && isRecord(json.data) ? json.data : isRecord(json) ? json : {};
      const statusLabel =
        readString(dataObj, "status", "mode") || (res.ok ? "PASS" : `HTTP ${res.status}`);
      const fetched = readNumber(dataObj, -1, "fetchedCount", "fetched_count", "fetched", "count");
      const validated = readNumber(dataObj, -1, "validatedCount", "validated_count", "validated");
      const rejected = readNumber(dataObj, -1, "rejectedCount", "rejected_count", "rejected");
      const readback = readBoolean(dataObj, false, "verifiedReadback", "verified_readback");
      const note =
        readString(dataObj, "note", "message") ||
        (isRecord(json) ? readString(json, "error") : "");

      const metricsParts: string[] = [];
      if (fetched >= 0) metricsParts.push(`fetched=${fetched}`);
      if (validated >= 0) metricsParts.push(`validated=${validated}`);
      if (rejected >= 0) metricsParts.push(`rejected=${rejected}`);
      if (readback) metricsParts.push("readback=VERIFIED");
      if (note) metricsParts.push(note);

      setLastTrigger({
        jobKey,
        ok: res.ok && (!isRecord(json) || json.success !== false),
        httpStatus: res.status,
        statusLabel,
        summary: metricsParts.join(" | ") || (res.ok ? "Execution completed." : "Execution failed."),
        durationMs: readNumber(dataObj, elapsed, "durationMs", "duration_ms"),
        triggeredAt: new Date().toISOString(),
      });

      await loadCronHealth();
    } catch (err: unknown) {
      setLastTrigger({
        jobKey,
        ok: false,
        httpStatus: 0,
        statusLabel: "NETWORK_ERROR",
        summary: err instanceof Error ? err.message : "Failed contacting cron endpoint.",
        durationMs: Math.round(performance.now() - startedAt),
        triggeredAt: new Date().toISOString(),
      });
    } finally {
      setRunningJob(null);
    }
  };

  const handleTestN8nBridge = async () => {
    setTestingBridge(true);
    setBridgeTestStatus(null);
    try {
      const res = await fetch("/api/n8n/bridge?type=blog", { headers: opsHeaders() });
      const json: unknown = await res.json().catch(() => ({}));
      if (res.ok) {
        const dataObj = isRecord(json) && isRecord(json.data) ? json.data : isRecord(json) ? json : {};
        const note = readString(dataObj, "status", "message", "mode") || "Bridge Online";
        setBridgeTestStatus(`HTTP ${res.status} OK | ${note}`);
      } else {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        setBridgeTestStatus(`HTTP ${res.status} | ${errMsg || "Bridge check failed"}`);
      }
    } catch (err: unknown) {
      setBridgeTestStatus(err instanceof Error ? err.message : "Network error testing /api/n8n/bridge");
    } finally {
      setTestingBridge(false);
    }
  };

  const handleCopySnippet = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setFeedback("Clipboard access denied; copy manually.");
    }
  };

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
      setNewSeat({
        full_name: "",
        email: "",
        role: "WEBINAR_MANAGER",
        desk_region: "Global",
        permissions: ["dashboard", "webinars", "leads"],
      });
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
          ? `Webhook HTTP ${d.status} OK (${d.latency_ms}ms) &rarr; ${d.target}`
          : `Webhook unreachable (${d.error || "status " + d.status}) &rarr; ${d.target}`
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

  const handleUpdateTokenGovernor = async (patch: Record<string, unknown>) => {
    setSavingGovernor(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ops/token-governor", {
        method: "POST",
        headers: opsHeaders(),
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (json.data?.token_governor) setTokenGovernor(json.data.token_governor);
        if (json.data?.output) {
          setGovernedOutput(`[${json.data.provider} · ${json.data.latency_ms}ms] ${json.data.output}`);
        } else {
          setFeedback("COO Token Governor budgets updated cleanly.");
        }
      } else {
        setFeedback(json?.error || "Failed updating Token Governor policy.");
      }
    } finally {
      setSavingGovernor(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center font-mono text-xs text-slate-400">Loading Multi-Team CRM &amp; AI Ops Hub...</div>;
  }

  const siteOrigin = typeof window !== "undefined" ? window.location.origin : "https://www.ifxtrades.com";
  const bridgeUrl = `${siteOrigin}/api/n8n/bridge`;
  const githubWorkflowYaml = `name: IFXTrades 24x7 Cloud Cron
on:
  schedule:
    - cron: "*/15 * * * *"
  workflow_dispatch:
jobs:
  trigger-ingest:
    runs-on: ubuntu-latest
    steps:
      - name: Sync Macro News & Media
        run: curl -fsS -H "Authorization: Bearer \${{ secrets.CRON_SECRET }}" "${siteOrigin}/api/cron/sync-news-media"
      - name: Sync Economic Calendar
        run: curl -fsS -H "Authorization: Bearer \${{ secrets.CRON_SECRET }}" "${siteOrigin}/api/cron/sync-calendar"
      - name: Run Autonomous Telegram Team
        run: curl -fsS -H "Authorization: Bearer \${{ secrets.CRON_SECRET }}" "${siteOrigin}/api/cron/live-broadcaster"
      - name: Generate SEO News Briefs
        run: curl -fsS -H "Authorization: Bearer \${{ secrets.CRON_SECRET }}" "${siteOrigin}/api/cron/generate-seo-news"`;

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

      {/* 0.25. ZERO-WASTE TOKEN GOVERNOR & AGENT BUDGET CONTROLLER */}
      {tokenGovernor && (
        <section className="rounded-2xl border border-emerald-500/30 bg-[#0D121D] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-2.5">
              <Cpu className="h-4 w-4 text-emerald-400" />
              <div>
                <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
                  COO Token Governor &amp; Zero-Waste Agent Allocator
                </h3>
                <p className="text-xs text-[#CBD5E1]">
                  Enforces strict token budgets per worker role, compresses prompts before dispatch, and answers repeated queries at 0 LLM tokens via semantic caching.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingGovernor}
                onClick={() =>
                  void handleUpdateTokenGovernor({
                    zero_token_first: !tokenGovernor.zeroTokenFirst,
                  })
                }
                className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold cursor-pointer ${
                  tokenGovernor.zeroTokenFirst
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                    : "border-white/15 bg-white/5 text-slate-300"
                }`}
              >
                Zero-Token Cache: {tokenGovernor.zeroTokenFirst ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                disabled={savingGovernor}
                onClick={() =>
                  void handleUpdateTokenGovernor({
                    prompt_compression: !tokenGovernor.promptCompression,
                  })
                }
                className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold cursor-pointer ${
                  tokenGovernor.promptCompression
                    ? "border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#38BDF8]"
                    : "border-white/15 bg-white/5 text-slate-300"
                }`}
              >
                Compression: {tokenGovernor.promptCompression ? "ON" : "OFF"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono">
            <div className="rounded-xl border border-white/10 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-slate-400">Used Today</div>
              <div className="mt-1 text-lg font-black text-white">{tokenGovernor.usedTokensToday.toLocaleString()}</div>
              <div className="text-[10px] text-slate-500">Cap: {tokenGovernor.dailyBudgetTokens.toLocaleString()}</div>
            </div>
            <div className="rounded-xl border border-emerald-500/25 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-emerald-300">Tokens Saved</div>
              <div className="mt-1 text-lg font-black text-emerald-400">{tokenGovernor.savedTokensToday.toLocaleString()}</div>
              <div className="text-[10px] text-slate-400">Zero-Token Cache Hits: {tokenGovernor.zeroTokenHitsToday}</div>
            </div>
            <div className="rounded-xl border border-[#D4AF37]/25 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-[#D4AF37]">Efficiency Rate</div>
              <div className="mt-1 text-lg font-black text-[#D4AF37]">{tokenGovernor.efficiencyPct}%</div>
              <div className="text-[10px] text-slate-400">{tokenGovernor.cacheEntries} cached responses</div>
            </div>
            <div className="rounded-xl border border-[#38BDF8]/25 bg-[#06080D] p-3">
              <div className="text-[10px] uppercase text-[#38BDF8]">Daily Headroom</div>
              <div className="mt-1 text-lg font-black text-[#38BDF8]">{tokenGovernor.remainingBudgetTokens.toLocaleString()}</div>
              <div className="text-[10px] text-slate-400">{tokenGovernor.totalCallsToday} total runs today</div>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {tokenGovernor.agents.map((ag) => (
              <div key={ag.role} className="rounded-xl border border-white/10 bg-[#06080D] p-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white truncate">{ag.label}</span>
                  <span className="rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#D4AF37]">
                    Max {ag.maxTokensPerTask} tok
                  </span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Used: {ag.usedTokens}</span>
                  <span className="text-emerald-400">Saved: {ag.savedTokens} ({ag.zeroTokenHits}× 0-tok)</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10">
            <select
              value={governedRole}
              onChange={(e) => setGovernedRole(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            >
              {tokenGovernor.agents.map((ag) => (
                <option key={ag.role} value={ag.role}>
                  {ag.label} (cap {ag.maxTokensPerTask}t)
                </option>
              ))}
            </select>
            <input
              value={governedPrompt}
              onChange={(e) => setGovernedPrompt(e.target.value)}
              placeholder="Assign micro-budget COO agent task (compressed + cached automatically)..."
              className="flex-1 rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              disabled={savingGovernor}
              onClick={() =>
                void handleUpdateTokenGovernor({
                  action: "execute_governed_task",
                  agent_role: governedRole,
                  task_prompt: governedPrompt || undefined,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-2 font-mono text-xs font-black text-[#06080D] hover:bg-emerald-300 disabled:opacity-50 cursor-pointer"
            >
              {savingGovernor ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Execute Strictly Within Budget
            </button>
          </div>
          {governedOutput && (
            <div className="rounded-xl border border-emerald-500/30 bg-[#06080D] p-3 font-mono text-xs text-emerald-200 whitespace-pre-wrap">
              {governedOutput}
            </div>
          )}
        </section>
      )}

      {/* 0.5. 16-AGENT AUTONOMOUS NEWSROOM, GEO & SEO DESK SWARM */}
      <section className="rounded-2xl border border-[#38BDF8]/30 bg-[#0D121D] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Bot className="h-4 w-4 text-[#38BDF8]" />
            <div>
              <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
                16-Agent Autonomous Editorial, GEO &amp; Search Growth Swarm ({editorialAgents.length || 16})
              </h3>
              <p className="text-xs text-[#CBD5E1]">
                Multi-specialist newsroom team handling wire aggregation, chronological Turso archival, verified extraction, GEO session localization, Schema JSON-LD, bespoke covers &amp; IndexNow pings.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={running16Desk}
            onClick={() => void handleRun16DeskPipeline()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#7DD3FC] disabled:opacity-50 cursor-pointer"
          >
            {running16Desk ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {running16Desk ? "Running 16-Agent Swarm..." : "Run 16-Desk SEO & Archive Pipeline"}
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {editorialAgents.map((agent) => (
            <div
              key={agent.id}
              className="rounded-xl border border-white/10 bg-[#06080D] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold text-[#38BDF8]">{agent.code} · {agent.desk}</span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                  {agent.status}
                </span>
              </div>
              <div className="text-xs font-bold text-white">{agent.name}</div>
              <p className="text-[11px] leading-relaxed text-[#CBD5E1]/80">{agent.responsibility}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 0. 24/7 CLOUD CRON & SELF-HEALING VERIFIER MONITOR */}
      <section className="rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-6 space-y-5 shadow-[0_0_24px_rgba(212,175,55,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Activity className="h-4 w-4 text-[#D4AF37]" />
            <div>
              <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
                24/7 Cloud Cron &amp; Self-Healing Verifier Monitor
              </h3>
              <p className="text-xs text-[#CBD5E1]">
                Real-time Turso verified-readback telemetry, 1-click manual triggers, and zero-cost external cloud schedulers.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSetupGuideOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 font-mono text-xs font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20"
            >
              <Terminal className="h-3.5 w-3.5" />
              5-Min Cloud Setup Guide
              {setupGuideOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              disabled={cronLoading}
              onClick={() => void loadCronHealth()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#06080D] px-3 py-1.5 font-mono text-xs text-[#CBD5E1] hover:border-[#D4AF37] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cronLoading ? "animate-spin" : ""}`} />
              Refresh Health
            </button>
          </div>
        </div>

        {/* 1-Click Run Now Trigger Buttons */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {CRON_JOBS.map((job) => {
            const isRunning = runningJob === job.key;
            return (
              <div
                key={job.key}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#06080D] p-4 space-y-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#F8FAFC]">{job.label}</span>
                    <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-[#38BDF8]">
                      <Clock className="h-2.5 w-2.5" />
                      {job.cadence}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-[#D4AF37]">/api/cron/{job.key}</div>
                  <p className="text-[11px] leading-relaxed text-[#CBD5E1]/80">{job.description}</p>
                </div>
                <button
                  type="button"
                  disabled={runningJob !== null}
                  onClick={() => void handleTriggerCron(job.key)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665] disabled:opacity-50"
                >
                  {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  {isRunning ? "Running..." : "Run Now"}
                </button>
              </div>
            );
          })}
        </div>

        {/* Live Returned Status Banner */}
        {lastTrigger && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 font-mono text-xs ${
              lastTrigger.ok
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            <div className="space-y-0.5">
              <div className="font-bold">
                [{lastTrigger.jobKey}] &rarr; HTTP {lastTrigger.httpStatus || "ERR"} | {lastTrigger.statusLabel} ({lastTrigger.durationMs}ms)
              </div>
              <div className="text-[11px] text-[#F8FAFC]/90">{lastTrigger.summary}</div>
            </div>
            <span className="text-[10px] opacity-75">
              {new Date(lastTrigger.triggeredAt).toLocaleTimeString()}
            </span>
          </div>
        )}

        {/* Recent Cron Health Runs Table */}
        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#06080D]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">
            <span>Recent Verified Cron Telemetry ({cronRuns.length})</span>
            <span className="text-emerald-400">Self-Healing Readback Active</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[10px] uppercase text-[#CBD5E1]/70">
                  <th className="px-4 py-2.5">Job Name</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Fetched / Validated / Rejected</th>
                  <th className="px-4 py-2.5">Readback Check</th>
                  <th className="px-4 py-2.5 text-right">Duration</th>
                  <th className="px-4 py-2.5 text-right">Ran At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {cronLoading && cronRuns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#CBD5E1]/70">
                      <Loader2 className="mx-auto mb-1.5 h-4 w-4 animate-spin text-[#D4AF37]" />
                      Querying /api/cron/health-status...
                    </td>
                  </tr>
                ) : cronRuns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#CBD5E1]/70">
                      No cron executions recorded yet. Click any &ldquo;Run Now&rdquo; button above to verify ingestion.
                    </td>
                  </tr>
                ) : (
                  cronRuns.slice(0, 12).map((run) => (
                    <tr key={run.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5 text-[#F8FAFC]">
                        <div className="font-semibold">{run.jobName}</div>
                        <LinkedInCronSummary details={run.details} />
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            run.status === "PASS"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : run.status === "WARN"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {run.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[#CBD5E1]">
                        <span className="text-[#F8FAFC]">{run.fetchedCount}</span>
                        {" / "}
                        <span className="text-emerald-400">{run.validatedCount}</span>
                        {" / "}
                        <span className={run.rejectedCount > 0 ? "text-amber-300" : "text-[#CBD5E1]/60"}>
                          {run.rejectedCount}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        {run.verifiedReadback ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            <ShieldCheck className="h-3 w-3" /> VERIFIED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                            <AlertTriangle className="h-3 w-3" /> UNVERIFIED
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#38BDF8]">{run.durationMs}ms</td>
                      <td className="px-4 py-2.5 text-right text-[11px] text-[#CBD5E1]/70">
                        {run.ranAt.replace("T", " ").slice(0, 19)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cloud Scheduler Setup Guide + Docker n8n Pull/Push Bridge */}
        {setupGuideOpen && (
          <div className="grid gap-4 rounded-xl border border-[#38BDF8]/30 bg-[#06080D] p-5 lg:grid-cols-3">
            {/* cron-job.org */}
            <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#0D121D] p-4">
              <div className="font-mono text-xs font-bold uppercase text-[#D4AF37]">
                1. cron-job.org (5-Min Free Setup)
              </div>
              <ol className="list-decimal space-y-1.5 pl-4 text-xs text-[#CBD5E1]">
                <li>Create a free account on cron-job.org (no credit card).</li>
                <li>Add 4 GET jobs pointing to your live endpoints below.</li>
                <li>
                  Add custom header{" "}
                  <code className="rounded bg-[#06080D] px-1 text-[#38BDF8]">
                    Authorization: Bearer YOUR_CRON_SECRET
                  </code>
                </li>
              </ol>
              <div className="space-y-1 pt-1 font-mono text-[10px]">
                {CRON_JOBS.map((job) => {
                  const fullUrl = `${siteOrigin}/api/cron/${job.key}`;
                  return (
                    <div
                      key={job.key}
                      className="flex items-center justify-between gap-2 rounded border border-white/10 bg-[#06080D] px-2 py-1"
                    >
                      <span className="truncate text-[#CBD5E1]">{fullUrl}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopySnippet(job.key, fullUrl)}
                        className="shrink-0 text-[#D4AF37] hover:text-white"
                        aria-label={`Copy ${job.key} URL`}
                      >
                        {copiedKey === job.key ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* GitHub Actions */}
            <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#0D121D] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase text-[#38BDF8]">
                  2. GitHub Actions Cron YAML
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopySnippet("gh_yaml", githubWorkflowYaml)}
                  className="inline-flex items-center gap-1 rounded border border-[#38BDF8]/40 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]"
                >
                  {copiedKey === "gh_yaml" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "gh_yaml" ? "Copied" : "Copy YAML"}
                </button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-lg border border-white/10 bg-[#06080D] p-2.5 font-mono text-[10px] leading-relaxed text-[#CBD5E1]">
                {githubWorkflowYaml}
              </pre>
            </div>

            {/* Optional Docker n8n Pull/Push Bridge */}
            <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#0D121D] p-4">
              <div className="font-mono text-xs font-bold uppercase text-emerald-400">
                3. Docker n8n Pull / Push Bridge
              </div>
              <p className="text-xs text-[#CBD5E1]">
                Connect self-hosted Docker n8n HTTP Request nodes to pull queued drafts/leads or push enriched editorial updates:
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-[11px] text-[#F8FAFC]">
                <span className="truncate">{bridgeUrl}</span>
                <button
                  type="button"
                  onClick={() => void handleCopySnippet("n8n_bridge", bridgeUrl)}
                  className="shrink-0 text-[#D4AF37]"
                  aria-label="Copy n8n bridge URL"
                >
                  {copiedKey === "n8n_bridge" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="font-mono text-[10px] text-[#CBD5E1]/75">
                Auth Header: <code className="text-[#38BDF8]">x-admin-key</code> or{" "}
                <code className="text-[#38BDF8]">Authorization: Bearer CRON_SECRET</code>
              </div>
              <button
                type="button"
                disabled={testingBridge}
                onClick={() => void handleTestN8nBridge()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
              >
                {testingBridge ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Network className="h-3.5 w-3.5" />}
                Test /api/n8n/bridge
              </button>
              {bridgeTestStatus && (
                <div className="rounded border border-white/10 bg-[#06080D] px-2.5 py-1.5 font-mono text-[10px] text-emerald-300">
                  {bridgeTestStatus}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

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
              placeholder="Paste NotebookLM Study Guide or Colab-generated Markdown brief here..."
              className="w-full rounded-lg border border-white/10 bg-[#06080D] p-3 font-mono text-xs text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <select
                  value={imageMode}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "satori" || val === "flux_or_satori") {
                      setImageMode(val);
                    }
                  }}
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
                  {generatedPreview.source} | {generatedPreview.publicUrl}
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
                onChange={(e) => {
                  const nextRole = e.target.value;
                  setNewSeat({
                    ...newSeat,
                    role: nextRole,
                    permissions: ROLE_PERMISSION_PRESETS[nextRole] || ["dashboard", "leads"],
                  });
                }}
                className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              >
                <option value="SALES">Sales Team (Leads &amp; Algo Pipeline)</option>
                <option value="MARKETING">Marketing Team (Campaigns, Sponsors &amp; Webinars)</option>
                <option value="DESIGNER">Designer (Media Vault, Creatives &amp; Branding)</option>
                <option value="WEBINAR_MANAGER">Webinar Manager</option>
                <option value="SPONSOR_MANAGER">Sponsor &amp; Partner Manager</option>
                <option value="BDM_BROKER">BDM (Broker Sponsors)</option>
                <option value="ACCOUNT_MANAGER">Account Manager (Leads &amp; Coupons)</option>
                <option value="CONTENT_EDITOR">Content &amp; Research Editor</option>
                <option value="QUANT_ANALYST">Quant / MQL5 Engineer</option>
                <option value="SUPPORT">Support Desk (Leads, Pro &amp; Academy)</option>
                <option value="ADMIN">Admin</option>
                <option value="OWNER">Co-Owner</option>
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
            <div className="sm:col-span-2 flex flex-wrap gap-1.5 pt-1">
              {CRM_PERMISSION_OPTIONS.map((perm) => {
                const checked = newSeat.permissions.includes(perm.id);
                return (
                  <button
                    key={perm.id}
                    type="button"
                    onClick={() =>
                      setNewSeat((prev) => ({
                        ...prev,
                        permissions: checked
                          ? prev.permissions.filter((p) => p !== perm.id)
                          : [...prev.permissions, perm.id],
                      }))
                    }
                    className={`rounded-md border px-2 py-1 font-mono text-[10px] transition ${
                      checked
                        ? "border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#D4AF37]"
                        : "border-white/10 bg-[#06080D] text-slate-400 hover:text-white"
                    }`}
                  >
                    {checked ? "✓ " : ""}{perm.label}
                  </button>
                );
              })}
            </div>
          </form>

          <div className="divide-y divide-white/[0.06]">
            {seats.length === 0 ? (
              <div className="py-4 font-mono text-xs text-slate-500">
                Owner mode active. Invite agents by email and assign their exact job scopes above.
              </div>
            ) : (
              seats.map((seat) => (
                <div key={seat.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-white">{seat.full_name}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {seat.email} | {seat.role} ({seat.desk_region})
                    </div>
                    {seat.permissions && seat.permissions.length > 0 && (
                      <div className="mt-0.5 font-mono text-[10px] text-[#38BDF8]">
                        Jobs: {seat.permissions.join(", ")}
                      </div>
                    )}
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
