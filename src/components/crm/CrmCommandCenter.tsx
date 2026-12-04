import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Flame,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Merge,
  MousePointerClick,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";

/**
 * CRM Command Center — the one screen that reads the unified Phase 1 API.
 * Board, people, SLA queue, forecast and duplicate review all come from
 * /api/v2/crm/* so no two screens can disagree about the same lead.
 */

interface StageDef {
  key: string;
  label: string;
  position: number;
  probability: number;
  terminal: boolean;
  slaHours: number | null;
  tone: string;
}

interface PipelineDef {
  id: string;
  name: string;
  segment: string;
  kind: "contact" | "deal";
  description: string;
  stages: StageDef[];
}

interface BoardCard {
  entity: "contact" | "deal";
  id: string;
  title: string;
  subtitle: string | null;
  email: string | null;
  stage_key: string;
  value: number | null;
  currency: string | null;
  probability: number | null;
  intent_tier: string | null;
  intent_score: number | null;
  person_id: string | null;
  next_action: string | null;
  sla_due_at: string | null;
  days_since_touch: number | null;
  updated_at: string | null;
}

interface BoardColumn {
  stage: StageDef;
  total: number;
  cards: BoardCard[];
}

interface BoardResponse {
  pipeline: PipelineDef;
  columns: BoardColumn[];
  source: "database" | "code";
  limit_per_stage: number;
  total_cards: number;
}

interface Overview {
  available: boolean;
  people: number | null;
  contacts: number | null;
  intake_new: number | null;
  intake_hot: number | null;
  open_deals: number | null;
  open_value: number | null;
  weighted_value: number | null;
  tasks_due: number | null;
  tasks_overdue: number | null;
  duplicates_pending: number | null;
}

interface PersonRow {
  id: string;
  email: string;
  full_name: string | null;
  phone_e164: string | null;
  lifecycle_stage: string | null;
  intent_score: number | null;
  intent_tier: string | null;
  source_channel: string | null;
  created_at: string | null;
}

interface TaskRow {
  id: string;
  title: string;
  detail: string | null;
  due_at: string;
  priority: string;
  state: string;
  person_id: string | null;
  deal_id: string | null;
  sla_policy: string | null;
}

interface ForecastResponse {
  commit: number | null;
  best_case: number | null;
  weighted: number | null;
  open_count: number;
  missing_close_date: number;
  by_pipeline: { pipeline_id: string; open_count: number; best_case: number; weighted: number }[];
  missing_close: Record<string, unknown>[];
}

interface DuplicateRow {
  id: string;
  person_a: string;
  person_b: string;
  match_reason: string;
  confidence: number;
}

interface Person360 {
  person: Record<string, unknown>;
  memberships: Record<string, unknown>[];
  deals: Record<string, unknown>[];
  activities: Record<string, unknown>[];
  events: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
  intake: Record<string, unknown> | null;
  contact: Record<string, unknown> | null;
  attribution?: Record<string, unknown>[];
  telemetry?: Record<string, unknown>[];
}

interface PersonIpProfile {
  ip: string;
  ip_hash: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  hits: number;
  first_seen: string;
  last_seen: string;
}

interface PersonTelemetryData {
  person_id: string;
  snapshot: Record<string, unknown> | null;
  ip_profiles: PersonIpProfile[];
  timeline: Record<string, unknown>[];
}

interface EscalationQueue {
  generated_at: string;
  thresholds: { hot_intake_minutes: number; untouched_event_hours: number };
  counts: {
    overdue_tasks: number;
    escalated_tasks: number;
    hot_intake_waiting: number;
    breached_deals: number;
    untouched_events: number;
  };
  overdue_tasks: {
    id: string;
    title: string;
    due_at: string;
    priority: string;
    hours_overdue: number | null;
    sla_policy: string | null;
  }[];
  hot_intake_waiting: {
    id: string;
    email: string;
    full_name: string | null;
    intent_score: number;
    source_channel: string;
    hours_waiting: number | null;
  }[];
  breached_deals: { id: string; title: string; stage_key: string | null; hours_overdue: number | null }[];
  notes: string[];
}

interface SponsorRoiReport {
  window: { from: string; to: string };
  placements: {
    placement: string;
    sponsors: string[];
    impressions: number;
    clicks: number;
    ctr_pct: number | null;
    leads: number;
    won_deals: number;
    won_value: number | null;
    monthly_retainer: number | null;
    cost_per_lead: number | null;
    return_on_retainer: number | null;
  }[];
  totals: {
    impressions: number;
    clicks: number;
    ctr_pct: number | null;
    leads: number;
    won_value: number | null;
    monthly_retainer: number | null;
    cost_per_lead: number | null;
    return_on_retainer: number | null;
  };
  unattributed_won_value: number | null;
  notes: string[];
}

type View = "board" | "people" | "visitors" | "today" | "forecast" | "quality" | "growth";

interface VisitorSessionSummary {
  visitor_key: string;
  visitor_id: string | null;
  person_id: string | null;
  email: string | null;
  ip: string;
  country: string | null;
  city: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  referrer: string | null;
  hits: number;
  pages: string[];
  ctas: string[];
  last_seen: string;
}

interface VisitorFeedPayload {
  visitors: VisitorSessionSummary[];
  events: Array<{
    id: string;
    visitor_id: string | null;
    person_id: string | null;
    email_normalized: string | null;
    event_type: string;
    path: string | null;
    cta_label: string | null;
    ip_address: string | null;
    ip_hash: string | null;
    country: string | null;
    city: string | null;
    device_type: string | null;
    browser: string | null;
    os: string | null;
    created_at: string;
  }>;
  total_events: number;
}

const money = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return "—";
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

const relative = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "—";
  const minutes = Math.floor((Date.now() - ts) / 60000);
  if (minutes < 60) return `${Math.max(minutes, 1)}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return new Date(ts).toLocaleDateString();
};

const TIER_STYLE: Record<string, string> = {
  hot: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  warm: "bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30",
  cold: "bg-white/[0.04] text-slate-400 border-white/10",
};

async function api<T>(path: string, init?: RequestInit): Promise<{ data: T; meta: Record<string, unknown> }> {
  const res = await fetch(path, {
    ...init,
    headers: getAdminAuthHeaders(init?.headers as Record<string, string> | undefined),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || `Request failed (${res.status}).`);
  }
  return { data: json.data as T, meta: (json.meta || {}) as Record<string, unknown> };
}

export function CrmCommandCenter() {
  const [view, setView] = useState<View>("board");
  const [pipelines, setPipelines] = useState<PipelineDef[]>([]);
  const [pipelineId, setPipelineId] = useState("retail");
  const [board, setBoard] = useState<BoardResponse | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [people, setPeople] = useState<PersonRow[]>([]);
  const [peoplePage, setPeoplePage] = useState(1);
  const [peopleTotal, setPeopleTotal] = useState<number | null>(null);
  const [peopleSource, setPeopleSource] = useState<string>("persons");
  const [selectedPerson, setSelectedPerson] = useState<Person360 | null>(null);
  const [personTelemetry, setPersonTelemetry] = useState<PersonTelemetryData | null>(null);

  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateRow[]>([]);
  const [quality, setQuality] = useState<Record<string, unknown> | null>(null);
  const [escalations, setEscalations] = useState<EscalationQueue | null>(null);
  const [roi, setRoi] = useState<SponsorRoiReport | null>(null);
  const [visitorFeed, setVisitorFeed] = useState<VisitorFeedPayload | null>(null);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catalog, boardData, overviewData] = await Promise.all([
        api<PipelineDef[]>("/api/v2/crm/pipelines"),
        api<BoardResponse>(`/api/v2/crm/board?pipeline=${encodeURIComponent(pipelineId)}&limit=40${search ? `&q=${encodeURIComponent(search)}` : ""}`),
        api<Overview>("/api/v2/crm/overview"),
      ]);
      setPipelines(catalog.data);
      setBoard(boardData.data);
      setOverview(overviewData.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "CRM board unavailable.");
    } finally {
      setLoading(false);
    }
  }, [pipelineId, search]);

  const loadPeople = useCallback(async (page: number) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<{ rows: PersonRow[] }>(
        `/api/v2/crm/people?page=${page}&limit=25${search ? `&q=${encodeURIComponent(search)}` : ""}`
      );
      setPeople(result.data.rows || []);
      setPeopleTotal(typeof result.meta.total === "number" ? (result.meta.total as number) : null);
      setPeopleSource(String(result.meta.source || "persons"));
      setPeoplePage(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "People directory unavailable.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<TaskRow[]>("/api/v2/crm/tasks?state=open&limit=100");
      setTasks(result.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Task queue unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadForecast = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<ForecastResponse>("/api/v2/crm/forecast");
      setForecast(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Forecast unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadQuality = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dupes, report] = await Promise.all([
        api<DuplicateRow[]>("/api/v2/crm/duplicates?limit=100"),
        api<Record<string, unknown>>("/api/v2/crm/data-quality"),
      ]);
      setDuplicates(dupes.data || []);
      setQuality(report.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Data quality report unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGrowth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [queue, roiReport] = await Promise.all([
        api<EscalationQueue>("/api/v2/crm/escalations"),
        api<SponsorRoiReport>("/api/v2/crm/sponsors/roi"),
      ]);
      setEscalations(queue.data);
      setRoi(roiReport.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Escalation queue unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadVisitors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<VisitorFeedPayload>(
        `/api/admin/crm/telemetry/feed${search ? `?q=${encodeURIComponent(search)}` : ""}`
      );
      setVisitorFeed(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Live visitor feed unavailable.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (view === "board") void loadBoard();
    else if (view === "people") void loadPeople(1);
    else if (view === "visitors") void loadVisitors();
    else if (view === "today") void loadToday();
    else if (view === "forecast") void loadForecast();
    else if (view === "quality") void loadQuality();
    else void loadGrowth();
  }, [view, loadBoard, loadPeople, loadVisitors, loadToday, loadForecast, loadQuality, loadGrowth]);

  const openPerson = async (id: string) => {
    setBusy(id);
    setError(null);
    setPersonTelemetry(null);
    try {
      const [personOutcome, telemetryOutcome] = await Promise.allSettled([
        api<Person360>(`/api/v2/crm/people/${encodeURIComponent(id)}`),
        api<PersonTelemetryData>(`/api/admin/crm/person/${encodeURIComponent(id)}/telemetry`),
      ]);
      if (personOutcome.status === "fulfilled") {
        setSelectedPerson(personOutcome.value.data);
      } else if (id.startsWith("visitor:") && telemetryOutcome.status === "fulfilled") {
        setSelectedPerson({
          person: {
            id,
            full_name: "Anonymous Website Visitor",
            email: "",
            lifecycle_stage: "visitor",
            intent_tier: "warm",
            intent_score: null,
          },
          memberships: [],
          deals: [],
          activities: [],
          events: [],
          tasks: [],
          intake: null,
          contact: null,
        });
      } else {
        throw personOutcome.reason;
      }
      if (telemetryOutcome.status === "fulfilled") {
        setPersonTelemetry(telemetryOutcome.value.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Person record unavailable.");
    } finally {
      setBusy(null);
    }
  };

  const erasePerson = async (id: string, email: string) => {
    if (!window.confirm(`Permanently erase PII, IP addresses, and telemetry logs for ${email || id}? This GDPR erasure cannot be undone.`)) {
      return;
    }
    setBusy(id);
    setError(null);
    try {
      await api(`/api/v2/crm/people/${encodeURIComponent(id)}/erase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "admin_crm_gdpr_erasure" }),
      });
      setSelectedPerson(null);
      setPersonTelemetry(null);
      setNotice(`PII & IP telemetry permanently erased for ${email || id}.`);
      await loadPeople(peoplePage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "GDPR erasure failed.");
    } finally {
      setBusy(null);
    }
  };

  const manageProAccess = async (email: string, action: "grant_30d" | "grant_lifetime" | "revoke") => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes("@") || clean.endsWith("@visitor.local")) {
      setError("A registered user or lead email is required to grant Tradebook Pro.");
      return;
    }
    setBusy(clean);
    setError(null);
    try {
      await api("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean, action }),
      });
      setNotice(
        action === "revoke"
          ? `Revoked Tradebook Pro access for ${clean}.`
          : action === "grant_lifetime"
          ? `Granted Permanent Lifetime Pro Access to ${clean}.`
          : `Granted 30-Day Tradebook Pro Pass to ${clean}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed updating Pro access.");
    } finally {
      setBusy(null);
    }
  };

  const moveCard = async (card: BoardCard, toStage: string) => {
    if (!toStage || toStage === card.stage_key) return;
    setBusy(card.id);
    setError(null);
    setNotice(null);
    try {
      const result = await api<{ from_stage: string; to_stage: string; task_created: boolean; probability: number }>(
        "/api/v2/crm/stage",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entity: card.entity,
            id: card.id,
            to_stage: toStage,
            pipeline_id: board?.pipeline.id,
          }),
        }
      );
      setNotice(
        `${card.title}: ${result.data.from_stage} → ${result.data.to_stage} · ${result.data.probability}%${
          result.data.task_created ? " · follow-up scheduled" : ""
        }`
      );
      await loadBoard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stage move failed.");
    } finally {
      setBusy(null);
    }
  };

  const completeTask = async (task: TaskRow) => {
    setBusy(task.id);
    setError(null);
    try {
      await api(`/api/v2/crm/tasks/${encodeURIComponent(task.id)}/complete`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      setTasks((prev) => prev.filter((row) => row.id !== task.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Task could not be completed.");
    } finally {
      setBusy(null);
    }
  };

  const resolveDuplicate = async (row: DuplicateRow, decision: "merge" | "reject") => {
    setBusy(row.id);
    setError(null);
    try {
      await api(`/api/v2/crm/duplicates/${encodeURIComponent(row.id)}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      setDuplicates((prev) => prev.filter((item) => item.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duplicate could not be resolved.");
    } finally {
      setBusy(null);
    }
  };

  const runEscalation = async () => {
    setBusy("escalate");
    setError(null);
    setNotice(null);
    try {
      const result = await api<{
        tasks_escalated: number;
        intake_tasks_created: number;
        deal_breaches_recorded: number;
        skipped_duplicates: number;
      }>("/api/v2/crm/escalations/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      setNotice(
        `Sweep done: ${result.data.tasks_escalated} escalated · ${result.data.intake_tasks_created} hot-lead tasks · ${result.data.deal_breaches_recorded} deal breaches`
      );
      await loadGrowth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Escalation run failed.");
    } finally {
      setBusy(null);
    }
  };

  const stageOptions = useMemo(() => board?.pipeline.stages ?? [], [board]);

  const views: { id: View; label: string; icon: React.ReactNode }[] = [
    { id: "board", label: "Pipeline", icon: <Layers className="w-3.5 h-3.5" /> },
    { id: "people", label: "People", icon: <Users className="w-3.5 h-3.5" /> },
    { id: "visitors", label: "Live Visitors", icon: <MousePointerClick className="w-3.5 h-3.5" /> },
    { id: "today", label: "Today / SLA", icon: <CalendarClock className="w-3.5 h-3.5" /> },
    { id: "forecast", label: "Forecast", icon: <CircleDollarSign className="w-3.5 h-3.5" /> },
    { id: "quality", label: "Data Quality", icon: <AlertTriangle className="w-3.5 h-3.5" /> },
    { id: "growth", label: "Growth & SLA", icon: <Flame className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {views.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              view === item.id
                ? "bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37]"
                : "bg-[#0D121D] border-white/10 text-white/50 hover:text-white/80"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-white/30" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  if (view === "people") void loadPeople(1);
                  else if (view === "visitors") void loadVisitors();
                  else void loadBoard();
                }
              }}
              placeholder={view === "visitors" ? "Search IP, path, geo, CTA" : "Search name or email"}
              className="w-52 rounded-lg border border-white/10 bg-[#0D121D] py-1.5 pl-8 pr-3 text-[11px] text-white/80 placeholder:text-white/25 focus:border-[#D4AF37]/40 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              view === "people"
                ? void loadPeople(peoplePage)
                : view === "visitors"
                ? void loadVisitors()
                : view === "today"
                ? void loadToday()
                : view === "forecast"
                ? void loadForecast()
                : view === "quality"
                ? void loadQuality()
                : view === "growth"
                ? void loadGrowth()
                : void loadBoard()
            }
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D121D] border border-white/10 text-[10px] font-mono uppercase tracking-wider text-white/50 hover:text-white/90 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {overview && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "People", value: overview.people ?? "—", hint: "canonical identities" },
            { label: "New intake", value: overview.intake_new ?? "—", hint: "unverified queue" },
            { label: "Hot intake", value: overview.intake_hot ?? "—", hint: "rush these first" },
            { label: "Open deals", value: overview.open_deals ?? "—", hint: "across pipelines" },
            { label: "Weighted", value: money(overview.weighted_value), hint: "value × stage %" },
            { label: "Tasks overdue", value: overview.tasks_overdue ?? "—", hint: "SLA breach" },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-white/[0.08] bg-[#0D121D] px-3 py-2.5">
              <div className="text-[9px] font-mono uppercase tracking-wider text-white/35">{kpi.label}</div>
              <div className="mt-0.5 text-base font-black text-[#F8FAFC]">{kpi.value}</div>
              <div className="text-[9px] text-white/30">{kpi.hint}</div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">{error}</div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">{notice}</div>
      )}

      {view === "board" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {pipelines.map((pipeline) => (
              <button
                key={pipeline.id}
                type="button"
                onClick={() => setPipelineId(pipeline.id)}
                title={pipeline.description}
                className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                  pipelineId === pipeline.id
                    ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]"
                    : "border-white/10 bg-[#0D121D] text-white/45 hover:text-white/75"
                }`}
              >
                {pipeline.name}
              </button>
            ))}
            {board && (
              <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-white/30">
                {board.total_cards} cards · {board.source === "database" ? "stage catalog live" : "stage catalog fallback"}
              </span>
            )}
          </div>

          {loading && !board && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D121D] p-8 text-center text-xs text-white/40">
              <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin text-[#D4AF37]" /> Loading pipeline…
            </div>
          )}

          {board && (
            <div className="grid gap-2 overflow-x-auto pb-2" style={{ gridTemplateColumns: `repeat(${Math.max(board.columns.length, 1)}, minmax(220px, 1fr))` }}>
              {board.columns.map((column) => (
                <div key={column.stage.key} className="rounded-xl border border-white/[0.07] bg-[#0A0F18] p-2">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">{column.stage.label}</span>
                    <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-white/40">{column.total}</span>
                  </div>
                  <div className="space-y-1.5">
                    {column.cards.map((card) => (
                      <div key={`${card.entity}-${card.id}`} className="rounded-lg border border-white/[0.07] bg-[#0D121D] p-2">
                        <div className="flex items-start justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => (card.person_id ? void openPerson(card.person_id) : undefined)}
                            className="text-left text-[11px] font-semibold text-[#F8FAFC] hover:text-[#D4AF37]"
                          >
                            {card.title}
                          </button>
                          {card.intent_tier && (
                            <span className={`rounded border px-1 py-0.5 text-[8px] font-bold uppercase ${TIER_STYLE[card.intent_tier] || TIER_STYLE.cold}`}>
                              {card.intent_tier}
                            </span>
                          )}
                        </div>
                        {card.email && <div className="truncate font-mono text-[10px] text-white/40">{card.email}</div>}
                        <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-white/35">
                          <span>{card.value !== null ? money(card.value) : `${card.probability ?? 0}%`}</span>
                          <span>{relative(card.updated_at)}</span>
                        </div>
                        <select
                          value=""
                          disabled={busy === card.id}
                          onChange={(event) => void moveCard(card, event.target.value)}
                          className="mt-1.5 w-full rounded border border-white/10 bg-[#06080D] px-1.5 py-1 text-[9px] uppercase tracking-wider text-white/50 focus:border-[#D4AF37]/40 focus:outline-none cursor-pointer"
                        >
                          <option value="">Move to…</option>
                          {stageOptions
                            .filter((stage) => stage.key !== card.stage_key)
                            .map((stage) => (
                              <option key={stage.key} value={stage.key}>
                                {stage.label}
                              </option>
                            ))}
                        </select>
                      </div>
                    ))}
                    {column.cards.length === 0 && (
                      <div className="rounded-lg border border-dashed border-white/[0.06] px-2 py-4 text-center text-[10px] text-white/25">
                        Empty
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "people" && (
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D121D]">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2 text-[10px] font-mono uppercase tracking-wider text-white/35">
            <span>
              {peopleTotal !== null ? `${peopleTotal} people` : "People"} · source {peopleSource}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={peoplePage <= 1 || loading}
                onClick={() => void loadPeople(peoplePage - 1)}
                className="rounded border border-white/10 p-1 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span>page {peoplePage}</span>
              <button
                type="button"
                disabled={loading || (peopleTotal !== null && peoplePage * 25 >= peopleTotal)}
                onClick={() => void loadPeople(peoplePage + 1)}
                className="rounded border border-white/10 p-1 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/[0.06]">
                {["Person", "Stage", "Intent", "Source", "Created", ""].map((label) => (
                  <th key={label} className="px-4 py-2.5 text-left text-[10px] font-mono uppercase tracking-wider text-white/35">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {people.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.01]">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-[#F8FAFC]">{row.full_name || "Unnamed"}</div>
                    <div className="font-mono text-[10px] text-white/45">{row.email}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px] uppercase text-white/50">{row.lifecycle_stage || "—"}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${TIER_STYLE[row.intent_tier || "cold"] || TIER_STYLE.cold}`}>
                      {row.intent_tier || "cold"}
                      {row.intent_score !== null ? ` · ${row.intent_score}` : ""}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-[10px] text-white/40">{row.source_channel || "—"}</td>
                  <td className="px-4 py-2.5 font-mono text-[10px] text-white/35">{relative(row.created_at)}</td>
                  <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                    {row.email && !row.email.endsWith("@visitor.local") && (
                      <button
                        type="button"
                        onClick={() => void manageProAccess(row.email, "grant_30d")}
                        disabled={busy === row.email.toLowerCase()}
                        className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/20 cursor-pointer disabled:opacity-50"
                      >
                        Grant Pro
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void openPerson(row.id)}
                      disabled={busy === row.id}
                      className="text-[10px] font-mono uppercase tracking-wider text-[#38BDF8] hover:text-[#D4AF37] cursor-pointer"
                    >
                      {busy === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Open"}
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && people.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-white/35">
                    No people in this view. Apply the Phase 1 migration to populate `crm_persons`.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {view === "today" && (
        <div className="space-y-2">
          {tasks.map((task) => {
            const overdue = Date.parse(task.due_at) < Date.now();
            return (
              <div
                key={task.id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                  overdue ? "border-rose-500/25 bg-rose-500/[0.06]" : "border-white/[0.07] bg-[#0D121D]"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-semibold text-[#F8FAFC]">{task.title}</div>
                  <div className="font-mono text-[9px] uppercase tracking-wider text-white/35">
                    due {task.due_at ? new Date(task.due_at).toLocaleString() : "—"} · {task.priority}
                    {task.sla_policy ? ` · ${task.sla_policy}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void completeTask(task)}
                  disabled={busy === task.id}
                  className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 cursor-pointer"
                >
                  {busy === task.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />} Done
                </button>
              </div>
            );
          })}
          {!loading && tasks.length === 0 && (
            <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] px-4 py-8 text-center text-xs text-white/35">
              Nothing due. Stage moves create SLA follow-ups automatically.
            </div>
          )}
        </div>
      )}

      {view === "forecast" && forecast && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[
              { label: "Weighted pipeline", value: money(forecast.weighted) },
              { label: "Commit (≥65%)", value: money(forecast.commit) },
              { label: "Best case", value: money(forecast.best_case) },
              { label: "Open deals", value: String(forecast.open_count) },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-white/[0.08] bg-[#0D121D] px-3 py-2.5">
                <div className="text-[9px] font-mono uppercase tracking-wider text-white/35">{item.label}</div>
                <div className="mt-0.5 text-lg font-black text-[#F8FAFC]">{item.value}</div>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D121D]">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  {["Pipeline", "Open", "Best case", "Weighted"].map((label) => (
                    <th key={label} className="px-4 py-2.5 text-left text-[10px] font-mono uppercase tracking-wider text-white/35">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {forecast.by_pipeline.map((row) => (
                  <tr key={row.pipeline_id}>
                    <td className="px-4 py-2.5 font-semibold text-white/80">{row.pipeline_id}</td>
                    <td className="px-4 py-2.5 font-mono text-white/50">{row.open_count}</td>
                    <td className="px-4 py-2.5 font-mono text-white/50">{money(row.best_case)}</td>
                    <td className="px-4 py-2.5 font-mono text-[#D4AF37]">{money(row.weighted)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {forecast.missing_close_date > 0 && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-2.5 text-[11px] text-amber-200">
              {forecast.missing_close_date} open deal{forecast.missing_close_date === 1 ? "" : "s"} have no expected close date, so the
              forecast understates the month. Add close dates on the deal register.
            </div>
          )}
        </div>
      )}

      {view === "quality" && (
        <div className="space-y-3">
          {quality && (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {[
                { label: "People", value: quality.people ?? "—" },
                { label: "Without owner", value: quality.without_owner ?? "—" },
                { label: "Phone coverage", value: quality.phone_coverage_pct !== null ? `${quality.phone_coverage_pct}%` : "—" },
                { label: "Pending duplicates", value: quality.pending_duplicates ?? "—" },
                { label: "Deals missing close date", value: quality.open_deals_without_close_date ?? "—" },
                { label: "Deals stale 14d", value: quality.open_deals_stale_14d ?? "—" },
                { label: "Intake unreviewed", value: quality.intake_unreviewed ?? "—" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/[0.08] bg-[#0D121D] px-3 py-2.5">
                  <div className="text-[9px] font-mono uppercase tracking-wider text-white/35">{item.label}</div>
                  <div className="mt-0.5 text-base font-black text-[#F8FAFC]">{String(item.value)}</div>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-2">
            {duplicates.map((row) => (
              <div key={row.id} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0D121D] px-3 py-2.5">
                <Merge className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-[#F8FAFC]">
                    {row.match_reason.replace(/_/g, " ")} · {row.confidence}% confidence
                  </div>
                  <div className="truncate font-mono text-[9px] text-white/35">
                    {row.person_a.slice(0, 8)} ↔ {row.person_b.slice(0, 8)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void resolveDuplicate(row, "merge")}
                  disabled={busy === row.id}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-300 disabled:opacity-40 cursor-pointer"
                >
                  Merge
                </button>
                <button
                  type="button"
                  onClick={() => void resolveDuplicate(row, "reject")}
                  disabled={busy === row.id}
                  className="rounded-lg border border-white/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-white/40 hover:text-rose-300 disabled:opacity-40 cursor-pointer"
                >
                  Keep both
                </button>
              </div>
            ))}
            {!loading && duplicates.length === 0 && (
              <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] px-4 py-8 text-center text-xs text-white/35">
                No duplicate candidates. Email duplicates are blocked by the unique index.
              </div>
            )}
          </div>
        </div>
      )}

      {view === "growth" && (
        <div className="space-y-3">
          {escalations && (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
              {[
                { label: "SLA breached", value: escalations.counts.overdue_tasks },
                { label: "Escalated", value: escalations.counts.escalated_tasks },
                { label: "Hot leads waiting", value: escalations.counts.hot_intake_waiting },
                { label: "Deals off SLA", value: escalations.counts.breached_deals },
                { label: "Undrained events", value: escalations.counts.untouched_events },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/[0.08] bg-[#0D121D] px-3 py-2.5">
                  <div className="text-[9px] font-mono uppercase tracking-wider text-white/35">{item.label}</div>
                  <div
                    className={`mt-0.5 text-lg font-black ${
                      item.label === "Hot leads waiting" && item.value > 0 ? "text-rose-300" : "text-[#F8FAFC]"
                    }`}
                  >
                    {String(item.value)}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#D4AF37]/25 bg-[#D4AF37]/[0.05] px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">Escalation sweep</div>
              <div className="text-[10px] leading-relaxed text-white/50">
                Escalates every breached follow-up and opens an urgent task for any hot lead untouched for over{" "}
                {escalations?.thresholds.hot_intake_minutes ?? 60} minutes. Re-running never duplicates a task.
              </div>
            </div>
            <button
              type="button"
              onClick={() => void runEscalation()}
              disabled={busy === "escalate"}
              className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] hover:bg-[#D4AF37]/25 disabled:opacity-40 cursor-pointer"
            >
              {busy === "escalate" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Flame className="h-3 w-3" />} Run now
            </button>
          </div>

          {escalations && escalations.hot_intake_waiting.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-white/35">Rush these first</div>
              {escalations.hot_intake_waiting.map((lead) => (
                <div key={lead.id} className="flex items-center gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] px-3 py-2.5">
                  <Flame className="h-4 w-4 shrink-0 text-rose-300" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-semibold text-[#F8FAFC]">{lead.full_name || lead.email}</div>
                    <div className="truncate font-mono text-[9px] uppercase tracking-wider text-white/35">
                      intent {lead.intent_score}/100 · {lead.source_channel} · waiting {lead.hours_waiting ?? "—"}h
                    </div>
                  </div>
                  <span className="rounded border border-rose-500/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-300">hot</span>
                </div>
              ))}
            </div>
          )}

          {escalations && escalations.overdue_tasks.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-white/35">Breached follow-ups</div>
              {escalations.overdue_tasks.slice(0, 12).map((task) => (
                <div key={task.id} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0D121D] px-3 py-2.5">
                  <CalendarClock className="h-4 w-4 shrink-0 text-amber-300" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] text-[#F8FAFC]">{task.title}</div>
                    <div className="font-mono text-[9px] uppercase tracking-wider text-white/35">
                      {task.hours_overdue ?? 0}h over · {task.priority}
                      {task.sla_policy ? ` · ${task.sla_policy}` : ""}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {escalations &&
            escalations.counts.overdue_tasks === 0 &&
            escalations.counts.hot_intake_waiting === 0 &&
            escalations.counts.breached_deals === 0 && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-3 text-[11px] text-emerald-300">
                Nothing is breaching. Every follow-up is inside its SLA and no hot lead is waiting.
              </div>
            )}

          {roi && (
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D121D]">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-white/35">
                  Sponsor ROI · {new Date(roi.window.from).toLocaleDateString()} → {new Date(roi.window.to).toLocaleDateString()}
                </div>
                <div className="font-mono text-[10px] text-[#D4AF37]">
                  {roi.totals.leads} leads · {money(roi.totals.won_value)} won
                </div>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    {["Placement", "Impr.", "CTR", "Leads", "Won", "Retainer", "CPL", "ROI"].map((label) => (
                      <th key={label} className="px-3 py-2 text-left text-[9px] font-mono uppercase tracking-wider text-white/35">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {roi.placements.map((row) => (
                    <tr key={row.placement}>
                      <td className="px-3 py-2 font-semibold text-white/80">{row.placement}</td>
                      <td className="px-3 py-2 font-mono text-white/45">{row.impressions}</td>
                      <td className="px-3 py-2 font-mono text-white/45">{row.ctr_pct !== null ? `${row.ctr_pct}%` : "—"}</td>
                      <td className="px-3 py-2 font-mono text-white/45">{row.leads}</td>
                      <td className="px-3 py-2 font-mono text-white/45">{money(row.won_value)}</td>
                      <td className="px-3 py-2 font-mono text-white/45">{money(row.monthly_retainer)}</td>
                      <td className="px-3 py-2 font-mono text-white/45">{money(row.cost_per_lead)}</td>
                      <td className="px-3 py-2 font-mono text-[#D4AF37]">
                        {row.return_on_retainer !== null ? `${row.return_on_retainer}x` : "—"}
                      </td>
                    </tr>
                  ))}
                  {roi.placements.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-xs text-white/35">
                        No telemetry, sponsorship or attribution rows in this window yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {(roi.unattributed_won_value !== null || roi.notes.length > 0) && (
                <div className="space-y-1 border-t border-white/[0.06] px-4 py-2.5 text-[10px] text-white/40">
                  {roi.unattributed_won_value !== null && (
                    <div>
                      Unattributed won value: <span className="font-mono text-amber-300">{money(roi.unattributed_won_value)}</span> —
                      these deals closed without an attribution touch and are not credited to any placement.
                    </div>
                  )}
                  {roi.notes.map((note) => (
                    <div key={note}>{note}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {view === "visitors" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#0D121D] px-3.5 py-2.5">
              <div className="text-[9px] font-mono uppercase tracking-wider text-white/40">Tracked Sessions</div>
              <div className="mt-0.5 text-lg font-black text-[#F8FAFC]">{visitorFeed?.visitors.length ?? 0}</div>
              <div className="text-[9px] text-white/35">anonymous &amp; stitched visitors</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0D121D] px-3.5 py-2.5">
              <div className="text-[9px] font-mono uppercase tracking-wider text-white/40">Captured Events</div>
              <div className="mt-0.5 text-lg font-black text-[#D4AF37]">{visitorFeed?.total_events ?? 0}</div>
              <div className="text-[9px] text-white/35">page views, reads &amp; CTA clicks</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0D121D] px-3.5 py-2.5">
              <div className="text-[9px] font-mono uppercase tracking-wider text-white/40">Known Leads Stitched</div>
              <div className="mt-0.5 text-lg font-black text-emerald-400">
                {visitorFeed?.visitors.filter((v) => Boolean(v.person_id || v.email)).length ?? 0}
              </div>
              <div className="text-[9px] text-white/35">linked to canonical CRM profile</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0D121D]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.06] text-[9px] font-mono uppercase tracking-wider text-white/40">
                <tr>
                  <th className="px-4 py-2.5">Visitor / Identity</th>
                  <th className="px-4 py-2.5">IP &amp; Geo</th>
                  <th className="px-4 py-2.5">Device / Browser</th>
                  <th className="px-4 py-2.5">Visited Pages &amp; CTAs</th>
                  <th className="px-4 py-2.5">Hits</th>
                  <th className="px-4 py-2.5 text-right">Clickstream</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {(visitorFeed?.visitors || []).map((v) => {
                  const inspectId = v.person_id || (v.visitor_id ? `visitor:${v.visitor_id}` : "");
                  return (
                    <tr key={v.visitor_key} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#F8FAFC] truncate max-w-[200px]">
                          {v.email || (v.visitor_id ? `Visitor ${v.visitor_id.slice(0, 12)}` : v.ip)}
                        </div>
                        <div className="font-mono text-[9px] text-white/35">
                          {v.person_id ? "Identified CRM Person" : "Anonymous Session"} · {relative(v.last_seen)}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[10px] text-slate-200">
                        <div>{v.ip}</div>
                        <div className="text-[9px] text-white/40">
                          {[v.city, v.country].filter(Boolean).join(", ") || "Geo pending"}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[10px] text-slate-300">
                        <div>{v.device_type || "desktop"} · {v.browser || "browser"}</div>
                        <div className="text-[9px] text-white/40">{v.os || "unknown OS"}</div>
                      </td>
                      <td className="px-4 py-2.5 text-[10px] text-slate-200 max-w-[260px]">
                        <div className="truncate font-mono text-[#38BDF8]">
                          {v.pages.join(", ") || "/"}
                        </div>
                        {v.ctas.length > 0 && (
                          <div className="truncate font-mono text-[9px] text-[#D4AF37]">
                            CTA: {v.ctas.join(", ")}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-bold text-[#F8FAFC]">
                        {v.hits}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {inspectId ? (
                          <button
                            type="button"
                            onClick={() => void openPerson(inspectId)}
                            disabled={busy === inspectId}
                            className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#D4AF37] hover:bg-[#D4AF37]/20 cursor-pointer disabled:opacity-40"
                          >
                            {busy === inspectId ? <Loader2 className="h-3 w-3 animate-spin" /> : "Inspect 360"}
                          </button>
                        ) : (
                          <span className="font-mono text-[9px] text-white/30">No ID</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!loading && (!visitorFeed || visitorFeed.visitors.length === 0) && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-white/40">
                      No captured visitor clickstream rows yet. Public visits, news clicks, and calculator events appear here automatically.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {visitorFeed && visitorFeed.events.length > 0 && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D121D] p-4 space-y-2">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                Recent Raw Clickstream Logs (Latest {visitorFeed.events.length})
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.05] font-mono text-[10px]">
                {visitorFeed.events.slice(0, 40).map((ev) => (
                  <div key={ev.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-slate-300">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] uppercase text-[#D4AF37]">
                        {ev.event_type}
                      </span>
                      <span className="truncate text-white font-semibold">{ev.path || "/"}</span>
                      {ev.cta_label && <span className="text-emerald-300">[{ev.cta_label}]</span>}
                    </div>
                    <div className="text-[9px] text-white/45 shrink-0">
                      {ev.ip_address || (ev.ip_hash ? `hash:${ev.ip_hash.slice(0, 8)}` : "ip:n/a")} ·{" "}
                      {[ev.city, ev.country].filter(Boolean).join(", ") || "Global"} · {relative(ev.created_at)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {selectedPerson && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={() => setSelectedPerson(null)}>
          <div
            className="h-full w-full max-w-xl overflow-y-auto border-l border-[#D4AF37]/20 bg-[#06080D] p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-lg font-black text-[#F8FAFC]">{String(selectedPerson.person.full_name || "Unnamed person")}</div>
                <div className="font-mono text-[11px] text-white/45">{String(selectedPerson.person.email || "")}</div>
                <div className="mt-1 flex items-center gap-2">
                  {selectedPerson.person.intent_tier && (
                    <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${TIER_STYLE[String(selectedPerson.person.intent_tier)] || TIER_STYLE.cold}`}>
                      {String(selectedPerson.person.intent_tier)} · {String(selectedPerson.person.intent_score ?? 0)}
                    </span>
                  )}
                  <span className="font-mono text-[10px] uppercase tracking-wider text-white/35">
                    {String(selectedPerson.person.lifecycle_stage || "new")}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {Boolean(selectedPerson.person.email && !String(selectedPerson.person.email).endsWith("@visitor.local")) && (
                  <>
                    <button
                      type="button"
                      onClick={() => void manageProAccess(String(selectedPerson.person.email), "grant_30d")}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      Grant 30d Pro
                    </button>
                    <button
                      type="button"
                      onClick={() => void manageProAccess(String(selectedPerson.person.email), "grant_lifetime")}
                      className="rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase text-[#D4AF37] hover:bg-[#D4AF37]/25 cursor-pointer"
                    >
                      Lifetime Pro
                    </button>
                    <button
                      type="button"
                      onClick={() => void manageProAccess(String(selectedPerson.person.email), "revoke")}
                      className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                    >
                      Revoke Pro
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void erasePerson(String(selectedPerson.person.id || ""), String(selectedPerson.person.email || ""))}
                  disabled={busy === String(selectedPerson.person.id || "")}
                  title="GDPR Erase PII & IP Logs"
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase text-rose-300 hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Erase PII
                </button>
                <button type="button" onClick={() => setSelectedPerson(null)} className="rounded-lg border border-white/10 p-1.5 text-white/40 hover:text-white cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Client IP, Geo, Device & Attribution Forensics */}
            <div className="mt-4 rounded-xl border border-[#38BDF8]/25 bg-[#0D121D] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#38BDF8]">
                  <Globe className="h-3.5 w-3.5" /> Client IP, Geo &amp; Visitor Forensics (90d Window)
                </div>
                <span className="font-mono text-[9px] text-white/40">
                  VID: {String(selectedPerson.person.visitor_id || personTelemetry?.snapshot?.visitor_id || "—").slice(0, 18)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="rounded-lg border border-white/5 bg-[#06080D] p-2">
                  <div className="text-[9px] uppercase text-white/40">Latest Client IP</div>
                  <div className="text-white font-semibold truncate">
                    {String(personTelemetry?.snapshot?.last_ip || selectedPerson.person.last_ip || selectedPerson.intake?.last_ip || "Unavailable")}
                  </div>
                  {(personTelemetry?.snapshot?.last_ip_hash || selectedPerson.person.last_ip_hash) && (
                    <div className="text-[9px] text-white/35 truncate">
                      hash:{String(personTelemetry?.snapshot?.last_ip_hash || selectedPerson.person.last_ip_hash).slice(0, 16)}
                    </div>
                  )}
                </div>
                <div className="rounded-lg border border-white/5 bg-[#06080D] p-2">
                  <div className="text-[9px] uppercase text-white/40">Geo Location</div>
                  <div className="flex items-center gap-1 text-emerald-300 truncate">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {[
                      personTelemetry?.snapshot?.last_city || selectedPerson.person.last_city || selectedPerson.intake?.last_city,
                      personTelemetry?.snapshot?.last_region || selectedPerson.person.last_region || selectedPerson.intake?.last_region,
                      personTelemetry?.snapshot?.last_country || selectedPerson.person.last_country || selectedPerson.intake?.last_country,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Pending location"}
                  </div>
                </div>
              </div>

              {personTelemetry && personTelemetry.ip_profiles.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="text-[9px] font-mono uppercase text-white/40">
                    Observed Sessions &amp; Devices ({personTelemetry.ip_profiles.length})
                  </div>
                  {personTelemetry.ip_profiles.slice(0, 4).map((prof, idx) => (
                    <div key={`${prof.ip}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#06080D] px-2.5 py-1.5 font-mono text-[10px] text-white/75">
                      <span>
                        {prof.ip} ({[prof.city, prof.country].filter(Boolean).join(", ") || "Unknown"})
                      </span>
                      <span className="text-white/45">
                        {[prof.browser, prof.os, prof.device_type].filter(Boolean).join(" · ") || "Browser"} · {prof.hits} hits
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(selectedPerson.attribution) && selectedPerson.attribution.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedPerson.attribution.map((att, aIdx) => (
                    <span key={String(att.id || aIdx)} className="rounded border border-[#D4AF37]/25 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[9px] text-[#D4AF37]">
                      {String(att.touch_type || "touch")}: {String(att.source_channel || "direct")}
                      {att.campaign ? ` / ${String(att.campaign)}` : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {selectedPerson.intake && (
              <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#0D121D] p-3">
                <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-white/35">Intake record</div>
                <div className="text-[11px] text-white/70">
                  {String(selectedPerson.intake.lead_type || "—")} · {String(selectedPerson.intake.source_channel || "—")} ·{" "}
                  {String(selectedPerson.intake.submission_count || 0)} submissions · {String(selectedPerson.intake.status || "—")}
                </div>
                {Array.isArray(selectedPerson.intake.intent_reasons) && selectedPerson.intake.intent_reasons.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-[10px] text-white/40">
                    {(selectedPerson.intake.intent_reasons as string[]).map((reason) => (
                      <li key={reason}>· {reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-3">
                <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-white/35">Deals</div>
                {selectedPerson.deals.length === 0 && <div className="text-[10px] text-white/30">None</div>}
                {selectedPerson.deals.map((deal) => (
                  <div key={String(deal.id)} className="mt-1 text-[10px] text-white/60">
                    <span className="text-white/85">{String(deal.title)}</span>
                    <span className="ml-1 font-mono text-[#D4AF37]">{money(Number(deal.deal_value))}</span>
                    <div className="font-mono text-[9px] uppercase text-white/30">
                      {String(deal.stage_key || deal.status || "")} · {String(deal.probability ?? "—")}%
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#0D121D] p-3">
                <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-white/35">Open tasks</div>
                {selectedPerson.tasks.length === 0 && <div className="text-[10px] text-white/30">None</div>}
                {selectedPerson.tasks.map((task) => (
                  <div key={String(task.id)} className="mt-1 text-[10px] text-white/60">
                    {String(task.title)}
                    <div className="font-mono text-[9px] text-white/30">due {String(task.due_at || "—")}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Client Clickstream Timeline */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#D4AF37]">
                <MousePointerClick className="h-3.5 w-3.5" /> Client Clickstream &amp; Navigation Log
              </div>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {(personTelemetry?.timeline?.length ? personTelemetry.timeline : selectedPerson.telemetry || []).slice(0, 35).map((ev, eIdx) => (
                  <div key={String(ev.id || eIdx)} className="rounded-lg border border-white/[0.06] bg-[#0D121D] px-3 py-2 font-mono text-[10px]">
                    <div className="flex items-center justify-between gap-2 text-white/85">
                      <span className="font-semibold text-[#38BDF8]">
                        {String(ev.event_type || "event")} · {String(ev.path || "/")}
                      </span>
                      <span className="text-white/40">{relative(String(ev.created_at || ""))}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-[9px] text-white/45">
                      {ev.cta_label && <span>CTA: {String(ev.cta_label)}</span>}
                      {ev.dwell_ms && <span>Dwell: {(Number(ev.dwell_ms) / 1000).toFixed(1)}s</span>}
                      {(ev.ip_address || ev.country) && (
                        <span>
                          {String(ev.ip_address || "")} {ev.city || ev.country ? `(${[ev.city, ev.country].filter(Boolean).join(", ")})` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {(personTelemetry?.timeline?.length || 0) === 0 && (!selectedPerson.telemetry || selectedPerson.telemetry.length === 0) && (
                  <div className="rounded-lg border border-dashed border-white/[0.06] px-3 py-3 text-center text-[10px] text-white/25">
                    No clickstream telemetry captured for this contact yet.
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-white/35">CRM Activity Timeline</div>
              <div className="space-y-1.5">
                {selectedPerson.activities.map((activity) => (
                  <div key={String(activity.id)} className="rounded-lg border border-white/[0.06] bg-[#0D121D] px-3 py-2">
                    <div className="flex items-center gap-2 text-[10px] text-white/70">
                      <ArrowRight className="h-3 w-3 text-[#D4AF37]" />
                      {String(activity.summary || "")}
                    </div>
                    <div className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-white/30">
                      {String(activity.activity_type || "")} · {String(activity.actor_email || "system")} ·{" "}
                      {relative(String(activity.occurred_at || activity.created_at || ""))}
                    </div>
                  </div>
                ))}
                {selectedPerson.activities.length === 0 && (
                  <div className="rounded-lg border border-dashed border-white/[0.06] px-3 py-4 text-center text-[10px] text-white/25">
                    No activity yet.
                  </div>
                )}
              </div>
            </div>

            {selectedPerson.memberships.length > 0 && (
              <div className="mt-4">
                <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-white/35">Roles & organizations</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedPerson.memberships.map((membership) => (
                    <span key={String(membership.id)} className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] text-white/60">
                      <Building2 className="h-3 w-3 text-[#38BDF8]" />
                      {String(membership.role)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {overview?.available === false && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-2.5 text-[11px] text-amber-200">
          <Flame className="mr-1 inline h-3 w-3" />
          The unified tables are not present yet. Apply `supabase/migrations/20261203_crm_unified_core.sql` to this environment; until
          then the board falls back to the legacy stage vocabulary.
        </div>
      )}
    </div>
  );
}
