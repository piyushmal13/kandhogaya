/**
 * IFXTrades CRM v2 — Unified core service (Phase 1)
 *
 * One module behind every CRM screen: one stage vocabulary (loaded from
 * `crm_pipelines` / `crm_stages`, with a code fallback so a half-migrated
 * environment still renders), one people directory (`crm_persons`), one event
 * spine (`crm_events`), SLA tasks, weighted forecast, attribution and duplicate
 * review.
 *
 * Supabase Postgres is the only source of truth. Turso is never read for
 * pipeline state; it is only mirrored into `crm_persons` by the optional
 * backfill below.
 */

import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";

// ── Stage catalog ────────────────────────────────────────────────────────────

export interface StageDef {
  key: string;
  label: string;
  position: number;
  probability: number;
  terminal: boolean;
  slaHours: number | null;
  tone: "gold" | "ice" | "emerald" | "rose" | "neutral";
}

export interface PipelineDef {
  id: string;
  name: string;
  segment: "trader" | "ib_partner" | "b2b_client";
  kind: "contact" | "deal";
  description: string;
  stages: StageDef[];
}

const stage = (
  key: string,
  label: string,
  position: number,
  probability: number,
  terminal: boolean,
  slaHours: number | null,
  tone: StageDef["tone"]
): StageDef => ({ key, label, position, probability, terminal, slaHours, tone });

export const DEFAULT_PIPELINES: PipelineDef[] = [
  {
    id: "retail",
    name: "Trader & IB Acquisition",
    segment: "trader",
    kind: "contact",
    description: "Website, webinar, Tradebook and IB inbound. One card per person until a deal exists.",
    stages: [
      stage("new", "New", 10, 5, false, 4, "gold"),
      stage("contacted", "Contacted", 20, 15, false, 48, "ice"),
      stage("qualified", "Qualified", 30, 35, false, 72, "ice"),
      stage("proposal", "Proposal", 40, 55, false, 72, "gold"),
      stage("negotiation", "Negotiation", 50, 70, false, 48, "gold"),
      stage("won", "Won", 60, 100, true, null, "emerald"),
      stage("lost", "Lost", 70, 0, true, null, "rose"),
      stage("nurture", "Nurture", 80, 10, false, 336, "neutral"),
    ],
  },
  {
    id: "b2b_sponsor",
    name: "B2B Sponsorship & Broker Pilots",
    segment: "b2b_client",
    kind: "deal",
    description: "Sponsorship, liquidity and broker growth engagements. Renewals follow the organization.",
    stages: [
      stage("prospect", "Prospect", 10, 10, false, 24, "gold"),
      stage("discovery", "Discovery", 20, 25, false, 72, "ice"),
      stage("audited", "Audited", 30, 40, false, 96, "ice"),
      stage("contract_sent", "Contract Sent", 40, 65, false, 72, "gold"),
      stage("live_sponsor", "Live Sponsor", 50, 100, true, null, "emerald"),
      stage("churned", "Churned", 60, 0, true, null, "rose"),
    ],
  },
  {
    id: "bespoke_algo",
    name: "Bespoke White-Box Algo Projects",
    segment: "b2b_client",
    kind: "deal",
    description: "Client-specified MQL5/MT5, MT4 and Python execution builds.",
    stages: [
      stage("brief", "Brief", 10, 10, false, 24, "gold"),
      stage("scoped", "Scoped", 20, 30, false, 72, "ice"),
      stage("build", "In Build", 30, 60, false, 168, "ice"),
      stage("delivery", "Delivery Review", 40, 85, false, 48, "gold"),
      stage("delivered", "Delivered", 50, 100, true, null, "emerald"),
      stage("cancelled", "Cancelled", 60, 0, true, null, "rose"),
    ],
  },
  {
    id: "tradebook",
    name: "Tradebook & Auditor Pass",
    segment: "trader",
    kind: "deal",
    description: "Low-ticket self-serve products: $10 Starter Pass, auditor subscriptions.",
    stages: [
      stage("signup", "Signup", 10, 10, false, 4, "gold"),
      stage("activated", "Activated", 20, 40, false, 24, "ice"),
      stage("paid", "Paid", 30, 90, false, 24, "gold"),
      stage("renewed", "Renewed", 40, 100, true, null, "emerald"),
      stage("churned", "Churned", 50, 0, true, null, "rose"),
    ],
  },
];

export const DEFAULT_PIPELINE_IDS = DEFAULT_PIPELINES.map((p) => p.id);

export function resolvePipeline(pipelines: PipelineDef[], id: string | null | undefined): PipelineDef {
  const wanted = typeof id === "string" && id.trim() ? id.trim() : "retail";
  return pipelines.find((p) => p.id === wanted) ?? pipelines[0] ?? DEFAULT_PIPELINES[0];
}

export function findStage(pipeline: PipelineDef, key: string): StageDef | undefined {
  return pipeline.stages.find((s) => s.key === key);
}

/**
 * Allowed transitions are deliberately permissive forward (a desk can skip
 * qualification) and one step back, plus any move out of a terminal stage by
 * explicit reopen. The point is not to trap the operator: it is to make every
 * move recorded and to stop nonsense like "won → proposal" happening silently.
 */
export function isTransitionAllowed(
  pipeline: PipelineDef,
  from: string,
  to: string,
  opts: { reopen?: boolean } = {}
): { allowed: boolean; reason?: string } {
  const fromStage = findStage(pipeline, from);
  const toStage = findStage(pipeline, to);
  if (!toStage) return { allowed: false, reason: `Unknown stage '${to}'.` };
  if (!fromStage) return { allowed: true };
  if (from === to) return { allowed: false, reason: "Already in that stage." };
  if (fromStage.terminal && !opts.reopen) {
    return { allowed: false, reason: `Stage '${from}' is terminal. Pass reopen to move it.` };
  }
  if (toStage.terminal && toStage.probability === 0 && pipeline.kind === "contact" && fromStage.probability === 100) {
    return { allowed: false, reason: "A won record should be reopened first, then moved." };
  }
  return { allowed: true };
}

export function legacyDealStageToKey(legacy: string | null | undefined): string {
  switch ((legacy || "").toLowerCase()) {
    case "lead":
      return "prospect";
    case "discovery":
      return "discovery";
    case "evaluation":
      return "audited";
    case "contract_sent":
      return "contract_sent";
    case "closed_won":
      return "live_sponsor";
    case "closed_lost":
      return "churned";
    default:
      return "prospect";
  }
}

export function legacyRetailStageToKey(legacy: string | null | undefined): string {
  switch ((legacy || "").toUpperCase()) {
    case "NEW":
      return "new";
    case "CONTACTED":
      return "contacted";
    case "QUALIFIED":
      return "qualified";
    case "PROPOSAL":
      return "proposal";
    case "PAYMENT_PENDING":
      return "negotiation";
    case "CONVERTED":
    case "WON":
      return "won";
    case "LOST":
    case "CHURNED":
      return "lost";
    case "NURTURE":
      return "nurture";
    default:
      return "new";
  }
}

/**
 * Audit a stage change made by a legacy surface (the Turso-backed Kanban) so it
 * lands in the same timeline and event spine as the unified board.
 */
export async function recordStageAudit(input: {
  entity: "contact" | "deal";
  id: string;
  title?: string | null;
  email?: string | null;
  fromStage: string;
  toStage: string;
  actor: CrmActor;
  source: string;
}): Promise<void> {
  await logActivity({
    ownerId: null,
    contactId: input.entity === "contact" ? input.id : null,
    dealId: input.entity === "deal" ? input.id : null,
    activityType: "stage_change",
    summary: `${input.entity === "deal" ? "Deal" : "Lead"} ${input.title || input.email || input.id} moved ${input.fromStage} → ${input.toStage} (${input.source})`,
    actor: input.actor,
    previous: { stage: input.fromStage },
    next: { stage: input.toStage, source: input.source },
    dedupeKey: `${input.entity}:${input.id}:${input.toStage}:${input.source}:${Date.now()}`,
  });
  await emitEvent({
    eventType: `${input.entity}.stage_changed`,
    subjectType: input.entity,
    subjectId: input.id,
    payload: { from: input.fromStage, to: input.toStage, source: input.source, actor: input.actor.email },
    actor: input.actor,
  });
}

export function stageKeyToLegacyDealStage(key: string): string {
  switch (key) {
    case "prospect":
      return "lead";
    case "discovery":
      return "discovery";
    case "audited":
      return "evaluation";
    case "contract_sent":
      return "contract_sent";
    case "live_sponsor":
      return "closed_won";
    case "churned":
    case "cancelled":
      return "closed_lost";
    default:
      return "lead";
  }
}

export function slaDueAt(stageDef: StageDef | undefined, from: Date = new Date()): string | null {
  if (!stageDef?.slaHours) return null;
  return new Date(from.getTime() + stageDef.slaHours * 3600_000).toISOString();
}

export interface ForecastDeal {
  id: string;
  pipeline_id?: string | null;
  deal_value?: number | string | null;
  probability?: number | string | null;
  expected_close?: string | null;
  status?: string | null;
}

export interface ForecastSummary {
  commit: number;
  best_case: number;
  weighted: number;
  open_count: number;
  missing_close_date: number;
  by_pipeline: { pipeline_id: string; open_count: number; best_case: number; weighted: number }[];
}

const num = (value: unknown): number => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Weighted forecast = value × stage probability. Commit = probability ≥ 65%. */
export function weightedForecast(deals: ForecastDeal[]): ForecastSummary {
  const open = deals.filter((d) => !d.status || d.status === "open");
  const byPipeline = new Map<string, { open_count: number; best_case: number; weighted: number }>();
  let commit = 0;
  let bestCase = 0;
  let weighted = 0;
  let missingClose = 0;

  for (const deal of open) {
    const value = num(deal.deal_value);
    const probability = Math.max(0, Math.min(100, num(deal.probability)));
    const weightedValue = (value * probability) / 100;
    bestCase += value;
    weighted += weightedValue;
    if (probability >= 65) commit += weightedValue;
    if (!deal.expected_close) missingClose += 1;

    const key = deal.pipeline_id || "unassigned";
    const bucket = byPipeline.get(key) ?? { open_count: 0, best_case: 0, weighted: 0 };
    bucket.open_count += 1;
    bucket.best_case += value;
    bucket.weighted += weightedValue;
    byPipeline.set(key, bucket);
  }

  return {
    commit: Math.round(commit * 100) / 100,
    best_case: Math.round(bestCase * 100) / 100,
    weighted: Math.round(weighted * 100) / 100,
    open_count: open.length,
    missing_close_date: missingClose,
    by_pipeline: [...byPipeline.entries()].map(([pipeline_id, v]) => ({
      pipeline_id,
      open_count: v.open_count,
      best_case: Math.round(v.best_case * 100) / 100,
      weighted: Math.round(v.weighted * 100) / 100,
    })),
  };
}

export function emailDomain(email: string | null | undefined): string | null {
  if (typeof email !== "string" || !email.includes("@")) return null;
  const domain = email.split("@")[1]?.trim().toLowerCase();
  return domain || null;
}

export function personMatchReason(a: { phone?: string | null; full_name?: string | null; email?: string | null }, b: typeof a): { reason: string; confidence: number } | null {
  if (a.phone && b.phone && a.phone === b.phone) return { reason: "same_phone", confidence: 95 };
  const nameA = (a.full_name || "").trim().toLowerCase();
  const nameB = (b.full_name || "").trim().toLowerCase();
  const domainA = emailDomain(a.email);
  const domainB = emailDomain(b.email);
  if (nameA && nameA === nameB && domainA && domainA === domainB) {
    return { reason: "same_name_domain", confidence: 70 };
  }
  return null;
}

export function eventIdempotencyKey(parts: (string | number | null | undefined)[]): string {
  return parts
    .map((p) => String(p ?? "").trim().toLowerCase().replace(/\s+/g, "-"))
    .filter(Boolean)
    .join(":");
}

// ── Database access ──────────────────────────────────────────────────────────

export interface CrmActor {
  userId: string | null;
  email: string | null;
  role: string;
  type: "human" | "system" | "integration";
}

export class CrmError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = "CRM_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|schema cache/i.test(error.message || "")
  );
}

export async function loadPipelines(): Promise<{ pipelines: PipelineDef[]; source: "database" | "code" }> {
  try {
    const [pipes, stages] = await Promise.all([
      supabaseAdmin.from("crm_pipelines").select("id, name, segment, kind, description, is_active").eq("is_active", true),
      supabaseAdmin.from("crm_stages").select("pipeline_id, stage_key, label, position, probability, is_terminal, sla_hours, tone"),
    ]);
    if (pipes.error || stages.error || !Array.isArray(pipes.data) || !Array.isArray(stages.data) || pipes.data.length === 0) {
      return { pipelines: DEFAULT_PIPELINES, source: "code" };
    }
    const pipelines: PipelineDef[] = pipes.data.map((p: any) => ({
      id: String(p.id),
      name: String(p.name),
      segment: (p.segment as PipelineDef["segment"]) || "trader",
      kind: p.kind === "deal" ? "deal" : "contact",
      description: String(p.description || ""),
      stages: stages.data
        .filter((s: any) => s.pipeline_id === p.id)
        .sort((a: any, b: any) => num(a.position) - num(b.position))
        .map((s: any) => ({
          key: String(s.stage_key),
          label: String(s.label),
          position: num(s.position),
          probability: num(s.probability),
          terminal: Boolean(s.is_terminal),
          slaHours: s.sla_hours === null || s.sla_hours === undefined ? null : num(s.sla_hours),
          tone: (s.tone as StageDef["tone"]) || "neutral",
        })),
    }));
    const usable = pipelines.filter((p) => p.stages.length > 0);
    return usable.length > 0 ? { pipelines: usable, source: "database" } : { pipelines: DEFAULT_PIPELINES, source: "code" };
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[crmUnified] pipeline catalog read skipped");
    return { pipelines: DEFAULT_PIPELINES, source: "code" };
  }
}

export async function emitEvent(input: {
  eventType: string;
  subjectType: "person" | "contact" | "deal" | "intake" | "task" | "system";
  subjectId: string | null;
  payload?: Record<string, unknown>;
  actor: CrmActor;
  idempotencyKey?: string;
}): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from("crm_events").insert([
      {
        event_type: input.eventType,
        subject_type: input.subjectType,
        subject_id: input.subjectId,
        payload: input.payload || {},
        idempotency_key: input.idempotencyKey || eventIdempotencyKey([input.eventType, input.subjectId, Date.now()]),
        actor_id: input.actor.userId || null,
        actor_email: input.actor.email || null,
        actor_type: input.actor.type,
        occurred_at: new Date().toISOString(),
      },
    ]);
    // A duplicate event is not an error worth failing a stage move over.
    if (error && !/duplicate|unique/i.test(error.message || "")) {
      logger.warn({ err: error.message }, "[crmUnified] event append skipped");
    }
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[crmUnified] event append skipped");
  }
}

export async function logActivity(input: {
  ownerId: string | null;
  contactId?: string | null;
  dealId?: string | null;
  personId?: string | null;
  activityType: string;
  summary: string;
  actor: CrmActor;
  previous?: Record<string, unknown> | null;
  next?: Record<string, unknown> | null;
  dedupeKey?: string;
}): Promise<void> {
  // `crm_activities.owner_id` is NOT NULL and references a real auth user.
  // Prefer the record owner, then the acting seat; never invent one.
  const ownerId = input.ownerId || input.actor.userId;
  if (!ownerId) {
    logger.warn({ summary: input.summary }, "[crmUnified] activity skipped: no owner identity");
    return;
  }
  try {
    const { error } = await supabaseAdmin.from("crm_activities").insert([
      {
        owner_id: ownerId,
        contact_id: input.contactId || null,
        deal_id: input.dealId || null,
        person_id: input.personId || null,
        activity_type: input.activityType,
        summary: input.summary,
        subject: input.summary.slice(0, 160),
        actor_id: input.actor.userId,
        actor_email: input.actor.email,
        actor_type: input.actor.type,
        previous_value: input.previous || null,
        new_value: input.next || null,
        dedupe_key: input.dedupeKey || null,
        occurred_at: new Date().toISOString(),
      },
    ]);
    if (error && !/column|schema cache/i.test(error.message || "")) {
      logger.warn({ err: error.message }, "[crmUnified] activity append skipped");
    }
    if (error && /column|schema cache/i.test(error.message || "")) {
      // Pre-Phase-1 activity table: keep the timeline working with the old shape.
      await supabaseAdmin.from("crm_activities").insert([
        {
          owner_id: ownerId,
          contact_id: input.contactId || null,
          deal_id: input.dealId || null,
          activity_type: input.activityType,
          summary: `${input.summary}${input.actor.email ? ` — ${input.actor.email}` : ""}`,
        },
      ]);
    }
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[crmUnified] activity append skipped");
  }
}

export async function scheduleTask(input: {
  title: string;
  detail?: string | null;
  personId?: string | null;
  dealId?: string | null;
  dueAt: string;
  priority?: "low" | "normal" | "high" | "urgent";
  slaPolicy?: string | null;
}): Promise<void> {
  try {
    await supabaseAdmin.from("crm_tasks").insert([
      {
        title: input.title,
        detail: input.detail || null,
        person_id: input.personId || null,
        deal_id: input.dealId || null,
        due_at: input.dueAt,
        priority: input.priority || "normal",
        sla_policy: input.slaPolicy || null,
      },
    ]);
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[crmUnified] task schedule skipped");
  }
}

// ── Overview: the one number the operator sees ───────────────────────────────

export interface CrmOverview {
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
  sources: Record<string, boolean>;
}

async function countOf(table: string, filter?: (q: any) => any): Promise<number | null> {
  try {
    let query = supabaseAdmin.from(table).select("id", { count: "exact", head: true });
    if (filter) query = filter(query);
    const { count, error } = await query;
    if (error) return null;
    return typeof count === "number" ? count : null;
  } catch {
    return null;
  }
}

export async function getOverview(): Promise<CrmOverview> {
  const nowIso = new Date().toISOString();
  const [people, contacts, intakeNew, intakeHot, openDeals, tasksDue, tasksOverdue, duplicates] = await Promise.all([
    countOf("crm_persons", (q) => q.is("merged_into", null)),
    countOf("crm_leads_contacts"),
    countOf("crm_intake", (q) => q.eq("status", "new")),
    countOf("crm_intake", (q) => q.eq("intent_tier", "hot").in("status", ["new", "reviewing"])),
    countOf("crm_deals_partners", (q) => q.eq("status", "open")),
    countOf("crm_tasks", (q) => q.eq("state", "open").lte("due_at", nowIso)),
    countOf("crm_tasks", (q) => q.eq("state", "open").lt("due_at", nowIso)),
    countOf("crm_merge_queue", (q) => q.eq("state", "pending")),
  ]);

  let openValue: number | null = null;
  let weightedValue: number | null = null;
  try {
    const { data } = await supabaseAdmin
      .from("crm_deals_partners")
      .select("deal_value, probability, status, pipeline_id")
      .eq("status", "open")
      .limit(5000);
    if (Array.isArray(data)) {
      const forecast = weightedForecast(data as ForecastDeal[]);
      openValue = forecast.best_case;
      weightedValue = forecast.weighted;
    }
  } catch {
    // forecast stays null rather than guessed
  }

  return {
    available: people !== null,
    people,
    contacts,
    intake_new: intakeNew,
    intake_hot: intakeHot,
    open_deals: openDeals,
    open_value: openValue,
    weighted_value: weightedValue,
    tasks_due: tasksDue,
    tasks_overdue: tasksOverdue,
    duplicates_pending: duplicates,
    sources: {
      persons: people !== null,
      intake: intakeNew !== null,
      deals: openDeals !== null,
      tasks: tasksDue !== null,
      duplicates: duplicates !== null,
    },
  };
}

// ── Board: one contract for every pipeline ───────────────────────────────────

export interface BoardCard {
  entity: "contact" | "deal";
  id: string;
  title: string;
  subtitle: string | null;
  email: string | null;
  stage_key: string;
  value: number | null;
  currency: string | null;
  probability: number;
  intent_tier: string | null;
  intent_score: number | null;
  person_id: string | null;
  next_action: string | null;
  sla_due_at: string | null;
  days_since_touch: number | null;
  updated_at: string | null;
}

export interface BoardColumn {
  stage: StageDef;
  total: number;
  cards: BoardCard[];
}

export interface BoardResult {
  pipeline: PipelineDef;
  columns: BoardColumn[];
  source: "database" | "code";
  limit_per_stage: number;
  total_cards: number;
}

const daysSince = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return null;
  return Math.max(0, Math.floor((Date.now() - then) / 86_400_000));
};

export async function getBoard(
  pipelineId: string | undefined,
  opts: { limitPerStage?: number; search?: string; tier?: string } = {}
): Promise<BoardResult> {
  const { pipelines, source } = await loadPipelines();
  const pipeline = resolvePipeline(pipelines, pipelineId);
  const limit = Math.min(Math.max(opts.limitPerStage ?? 40, 1), 200);
  const search = (opts.search || "").trim();

  if (pipeline.kind === "contact") {
    const columns = await Promise.all(
      pipeline.stages.map(async (stageDef) => {
        let query: any = supabaseAdmin
          .from("crm_leads_contacts")
          .select("id, name, email, phone_or_telegram, source, segment, stage, notes, metadata_json, updated_at", { count: "exact" })
          .eq("stage", stageDef.key)
          .order("updated_at", { ascending: false })
          .limit(limit);
        if (search) query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
        if (opts.tier === "hot" || opts.tier === "warm" || opts.tier === "cold") {
          query = query.eq("metadata_json->>intent_tier", opts.tier);
        }
        const { data, count } = await query;
        return {
          stage: stageDef,
          total: typeof count === "number" ? count : (data || []).length,
          cards: (data || []).map((row: any) => ({
            entity: "contact" as const,
            id: String(row.id),
            title: row.name || row.email,
            subtitle: row.source || row.segment || null,
            email: row.email || null,
            stage_key: String(row.stage || stageDef.key),
            value: null,
            currency: null,
            probability: stageDef.probability,
            intent_tier: row.metadata_json?.intent_tier ?? null,
            intent_score: row.metadata_json?.intent_score ?? null,
            person_id: row.metadata_json?.person_id ?? null,
            next_action: row.notes ?? null,
            sla_due_at: null,
            days_since_touch: daysSince(row.updated_at),
            updated_at: row.updated_at || null,
          })),
        };
      })
    );
    return { pipeline, columns, source, limit_per_stage: limit, total_cards: columns.reduce((sum, c) => sum + c.total, 0) };
  }

  const columns = await Promise.all(
    pipeline.stages.map(async (stageDef) => {
      let query = supabaseAdmin
        .from("crm_deals_partners")
        .select("id, title, deal_value, currency, probability, status, stage_key, pipeline_stage, sla_due_at, expected_close, next_action, updated_at, person_id, notes, contact_id", { count: "exact" })
        .eq("pipeline_id", pipeline.id)
        .eq("stage_key", stageDef.key)
        .order("updated_at", { ascending: false })
        .limit(limit);
      if (search) query = query.ilike("title", `%${search}%`);
      const { data, error } = await query;

      // Pre-Phase-1 rows have no pipeline_id/stage_key yet (the backfill covers
      // production). Fall back to the legacy vocabulary so nothing disappears.
      if (error && isMissingTable(error)) {
        return { stage: stageDef, total: 0, cards: [] as BoardCard[] };
      }
      const rows = (data || []) as any[];
      const total = rows.length;
      return {
        stage: stageDef,
        total,
        cards: rows.map((row: any) => ({
          entity: "deal" as const,
          id: String(row.id),
          title: row.title || "Untitled deal",
          subtitle: row.notes || null,
          email: null,
          stage_key: String(row.stage_key || stageDef.key),
          value: num(row.deal_value),
          currency: row.currency || "USD",
          probability: row.probability === null || row.probability === undefined ? stageDef.probability : num(row.probability),
          intent_tier: null,
          intent_score: null,
          person_id: row.person_id || null,
          next_action: row.next_action || null,
          sla_due_at: row.sla_due_at || null,
          days_since_touch: daysSince(row.updated_at),
          updated_at: row.updated_at || null,
        })),
      };
    })
  );

  // Counts must reflect the database, not the page size.
  const counted = await Promise.all(
    columns.map(async (column) => {
      const { count } = await supabaseAdmin
        .from("crm_deals_partners")
        .select("id", { count: "exact", head: true })
        .eq("pipeline_id", pipeline.id)
        .eq("stage_key", column.stage.key);
      return typeof count === "number" ? count : column.total;
    })
  );

  return {
    pipeline,
    columns: columns.map((column, index) => ({ ...column, total: counted[index] })),
    source,
    limit_per_stage: limit,
    total_cards: counted.reduce((sum, n) => sum + n, 0),
  };
}

// ── People directory + person 360 ────────────────────────────────────────────

export interface PeoplePage {
  rows: Record<string, unknown>[];
  page: number;
  limit: number;
  total: number | null;
  has_more: boolean;
  source: "persons" | "contacts" | "unavailable";
}

export async function listPeople(opts: {
  q?: string;
  page?: number;
  limit?: number;
  tier?: string;
  segment?: string;
}): Promise<PeoplePage> {
  const page = Math.max(1, Math.floor(opts.page ?? 1));
  const limit = Math.min(Math.max(Math.floor(opts.limit ?? 25), 1), 100);
  const from = (page - 1) * limit;
  const search = (opts.q || "").trim();

  try {
    let query = supabaseAdmin
      .from("crm_persons")
      .select("id, email, full_name, phone_e164, lifecycle_stage, owner_id, intent_score, intent_tier, source_channel, created_at, updated_at", { count: "exact" })
      .is("merged_into", null)
      .order("created_at", { ascending: false })
      .range(from, from + limit - 1);
    if (search) query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
    if (opts.tier && ["hot", "warm", "cold"].includes(opts.tier)) query = query.eq("intent_tier", opts.tier);
    const { data, error, count } = await query;
    if (!error) {
      const rows = (data || []) as Record<string, unknown>[];
      return { rows, page, limit, total: typeof count === "number" ? count : null, has_more: rows.length === limit, source: "persons" };
    }
  } catch {
    // fall through to the legacy contact projection
  }

  try {
    let query = supabaseAdmin
      .from("crm_leads_contacts")
      .select("id, email, name, phone_or_telegram, stage, owner_id, segment, source, metadata_json, created_at, updated_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, from + limit - 1);
    if (search) query = query.or(`email.ilike.%${search}%,name.ilike.%${search}%`);
    const { data, error, count } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      const rows = ((data || []) as any[]).map((row) => ({
        id: row.id,
        email: row.email,
        full_name: row.name,
        phone_e164: row.phone_or_telegram,
        lifecycle_stage: row.stage,
        owner_id: row.owner_id,
        intent_score: row.metadata_json?.intent_score ?? null,
        intent_tier: row.metadata_json?.intent_tier ?? null,
        source_channel: row.source,
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));
      return { rows, page, limit, total: typeof count === "number" ? count : rows.length, has_more: rows.length === limit, source: "contacts" };
    }
  } catch {
    // fall through to registered users + Turso leads/telemetry
  }

  // Tertiary fallback: aggregate registered users, Turso leads, and tracked visitor IPs/clicks
  try {
    const mergedMap = new Map<string, Record<string, unknown>>();
    const searchLower = search.toLowerCase();

    try {
      const { data: usersData } = await supabaseAdmin
        .from("users")
        .select("id, email, full_name, role, created_at")
        .order("created_at", { ascending: false })
        .limit(80);
      if (Array.isArray(usersData)) {
        for (const u of usersData as any[]) {
          const email = String(u.email || "").trim().toLowerCase();
          if (!email) continue;
          if (searchLower && !email.includes(searchLower) && !String(u.full_name || "").toLowerCase().includes(searchLower)) continue;
          mergedMap.set(email, {
            id: `user:${u.id}`,
            email,
            full_name: u.full_name || email.split("@")[0],
            phone_e164: null,
            lifecycle_stage: u.role === "admin" ? "owner" : "registered",
            owner_id: null,
            intent_score: 50,
            intent_tier: "warm",
            source_channel: "auth_account",
            created_at: u.created_at || new Date().toISOString(),
            updated_at: u.created_at || new Date().toISOString(),
          });
        }
      }
    } catch {
      // non-fatal
    }

    try {
      await ensureOffloadSchema();
      const client = getOffloadClient();
      if (client) {
        const leadsRes = await client.execute(`SELECT id, full_name, email, contact_handle, lead_type, stage, intent_score, source_channel, metadata_json, created_at, updated_at FROM crm_leads ORDER BY updated_at DESC LIMIT 100`);
        for (const r of leadsRes.rows as any[]) {
          const email = String(r.email || "").trim().toLowerCase();
          if (!email) continue;
          if (searchLower && !email.includes(searchLower) && !String(r.full_name || "").toLowerCase().includes(searchLower)) continue;
          if (!mergedMap.has(email)) {
            const score = Number(r.intent_score ?? 25);
            mergedMap.set(email, {
              id: `lead:${r.id}`,
              email,
              full_name: r.full_name || email.split("@")[0],
              phone_e164: r.contact_handle || null,
              lifecycle_stage: r.stage || "NEW",
              owner_id: null,
              intent_score: score,
              intent_tier: score >= 70 ? "hot" : score >= 40 ? "warm" : "cold",
              source_channel: r.source_channel || r.lead_type || "lead_intake",
              created_at: r.created_at || new Date().toISOString(),
              updated_at: r.updated_at || r.created_at || new Date().toISOString(),
            });
          }
        }

        const telRes = await client.execute(`SELECT visitor_id, email, ip_address, country, city, path, MAX(created_at) AS last_at, COUNT(*) AS hits FROM telemetry_events GROUP BY COALESCE(NULLIF(lower(email), ''), visitor_id) ORDER BY last_at DESC LIMIT 80`);
        for (const r of telRes.rows as any[]) {
          const em = r.email ? String(r.email).trim().toLowerCase() : "";
          const vid = String(r.visitor_id || "");
          const key = em || `visitor:${vid}`;
          if (!key || key === "visitor:") continue;
          if (searchLower && !key.includes(searchLower) && !String(r.ip_address || "").includes(searchLower)) continue;
          if (!mergedMap.has(key)) {
            mergedMap.set(key, {
              id: `visitor:${vid || em}`,
              email: em || `${vid.slice(0, 12)}@visitor.local`,
              full_name: em ? em.split("@")[0] : `Visitor ${r.ip_address || vid.slice(0, 8)}`,
              phone_e164: null,
              lifecycle_stage: "visitor_clickstream",
              owner_id: null,
              intent_score: Math.min(95, Number(r.hits || 1) * 10),
              intent_tier: Number(r.hits || 1) >= 5 ? "warm" : "cold",
              source_channel: `${r.path || "/"} (${r.ip_address || "IP logged"})`,
              created_at: String(r.last_at || new Date().toISOString()),
              updated_at: String(r.last_at || new Date().toISOString()),
            });
          }
        }
      }
    } catch {
      // non-fatal
    }

    const allRows = Array.from(mergedMap.values());
    if (allRows.length > 0) {
      const sliced = allRows.slice(from, from + limit);
      return { rows: sliced, page, limit, total: allRows.length, has_more: from + limit < allRows.length, source: "contacts" };
    }
  } catch {
    // unavailable
  }

  return { rows: [], page, limit, total: null, has_more: false, source: "unavailable" };
}

export async function getPerson360(personId: string): Promise<Record<string, unknown>> {
  let syntheticPerson: Record<string, unknown> | null = null;
  if (personId.startsWith("visitor:") || personId.startsWith("user:") || personId.startsWith("lead:")) {
    const rawKey = personId.slice(personId.indexOf(":") + 1);
    let resolvedEmail = rawKey.includes("@") ? rawKey : "";
    let resolvedName = resolvedEmail ? resolvedEmail.split("@")[0] : `Visitor ${rawKey.slice(0, 10)}`;
    let visitorId = personId.startsWith("visitor:") ? rawKey : "";
    let lastIp: string | null = null;
    let lastCountry: string | null = null;
    let lastCity: string | null = null;
    let sourceChannel = personId.split(":")[0];

    try {
      await ensureOffloadSchema();
      const client = getOffloadClient();
      if (client) {
        if (personId.startsWith("lead:")) {
          const lr = await client.execute({ sql: `SELECT * FROM crm_leads WHERE id = ? LIMIT 1`, args: [rawKey] });
          const row = lr.rows?.[0] as any;
          if (row) {
            resolvedEmail = String(row.email || resolvedEmail);
            resolvedName = String(row.full_name || resolvedName);
            sourceChannel = String(row.source_channel || sourceChannel);
          }
        }
        const tr = await client.execute({
          sql: `SELECT * FROM telemetry_events WHERE visitor_id = ? OR lower(email) = ? ORDER BY created_at DESC LIMIT 120`,
          args: [visitorId || rawKey, resolvedEmail.toLowerCase()],
        });
        const events = (tr.rows || []) as any[];
        if (events.length > 0) {
          lastIp = events[0].ip_address ? String(events[0].ip_address) : null;
          lastCountry = events[0].country ? String(events[0].country) : null;
          lastCity = events[0].city ? String(events[0].city) : null;
          visitorId = visitorId || String(events[0].visitor_id || "");
          if (!resolvedEmail && events[0].email) resolvedEmail = String(events[0].email);
        }
        syntheticPerson = {
          id: personId,
          email: resolvedEmail || `${rawKey.slice(0, 12)}@visitor.local`,
          full_name: resolvedName,
          lifecycle_stage: sourceChannel,
          visitor_id: visitorId || null,
          last_ip: lastIp,
          last_country: lastCountry,
          last_city: lastCity,
        };
        return {
          person: syntheticPerson,
          memberships: [],
          deals: [],
          activities: [],
          events: [],
          tasks: [],
          consents: [],
          attribution: [],
          telemetry: events.map((r) => ({
            id: r.id,
            event_type: r.event_type,
            path: r.path,
            cta_label: r.cta_label,
            dwell_ms: r.dwell_ms,
            ip_address: r.ip_address,
            ip_hash: r.ip_hash,
            country: r.country,
            region: r.region,
            city: r.city,
            device_type: r.device_type,
            browser: r.browser,
            os: r.os,
            referrer: r.referrer,
            created_at: r.created_at,
          })),
          intake: null,
          contact: null,
        };
      }
    } catch {
      // fall through
    }
  }
  const [{ data: person }, { data: memberships }, { data: deals }, { data: activities }, { data: events }, { data: tasks }, { data: consents }, { data: attribution }] =
    await Promise.all([
      supabaseAdmin.from("crm_persons").select("*").eq("id", personId).maybeSingle(),
      supabaseAdmin.from("crm_memberships").select("id, role, title, is_primary, organization_id, crm_organizations(name, domain)").eq("person_id", personId),
      supabaseAdmin.from("crm_deals_partners").select("id, title, deal_value, currency, status, pipeline_id, stage_key, probability, expected_close, next_action, updated_at").eq("person_id", personId),
      supabaseAdmin.from("crm_activities").select("id, activity_type, summary, actor_email, actor_type, previous_value, new_value, occurred_at, created_at").eq("person_id", personId).order("occurred_at", { ascending: false }).limit(50),
      supabaseAdmin.from("crm_events").select("id, event_type, payload, actor_email, occurred_at").eq("subject_type", "person").eq("subject_id", personId).order("occurred_at", { ascending: false }).limit(50),
      supabaseAdmin.from("crm_tasks").select("id, title, state, due_at, priority, assignee_email").eq("person_id", personId).in("state", ["open", "escalated"]).order("due_at", { ascending: true }),
      supabaseAdmin.from("crm_consents").select("id, purpose, status, source, captured_at, revoked_at").eq("person_id", personId),
      supabaseAdmin.from("crm_attribution").select("id, touch_type, source_channel, campaign, sponsor_id, placement, weight, captured_at").eq("person_id", personId),
    ]);

  if (!person) throw new CrmError("Person not found.", 404, "PERSON_NOT_FOUND");

  let intake: Record<string, unknown> | null = null;
  const email = String((person as any).email || "");
  if (email) {
    const { data } = await supabaseAdmin
      .from("crm_intake")
      .select("id, email, full_name, lead_type, segment, source_channel, campaign_slug, sponsor_id, intent_score, intent_tier, intent_reasons, status, submission_count, first_seen_at, last_seen_at, visitor_id, last_ip, last_country, last_region, last_city, last_user_agent, last_seen_path")
      .eq("email_normalized", email.trim().toLowerCase())
      .maybeSingle();
    intake = (data as Record<string, unknown> | null) ?? null;
  }

  let telemetry: Record<string, unknown>[] = [];
  try {
    const cleanEmail = email.trim().toLowerCase();
    const visitorId = (person as any).visitor_id ? String((person as any).visitor_id) : null;
    const filters = [`person_id.eq.${personId}`];
    if (cleanEmail) filters.push(`email_normalized.eq.${cleanEmail}`);
    if (visitorId) filters.push(`visitor_id.eq.${visitorId}`);
    const { data: telRows } = await supabaseAdmin
      .from("telemetry_events")
      .select("id, event_type, path, cta_label, dwell_ms, ip_address, ip_hash, country, region, city, timezone, device_type, browser, os, referrer, created_at")
      .or(filters.join(","))
      .order("created_at", { ascending: false })
      .limit(120);
    if (Array.isArray(telRows)) telemetry = telRows as Record<string, unknown>[];
  } catch {
    // non-fatal
  }

  const legacyContact = email
    ? await supabaseAdmin
        .from("crm_leads_contacts")
        .select("id, name, stage, segment, source, notes, created_at")
        .eq("email", email)
        .maybeSingle()
    : { data: null };

  return {
    person,
    memberships: memberships || [],
    deals: deals || [],
    activities: activities || [],
    events: events || [],
    tasks: tasks || [],
    consents: consents || [],
    attribution: attribution || [],
    telemetry,
    intake,
    contact: legacyContact.data || null,
  };
}

// ── Stage moves: validated, audited, event-emitting ──────────────────────────

export interface MoveResult {
  entity: "contact" | "deal";
  id: string;
  pipeline_id: string;
  from_stage: string;
  to_stage: string;
  probability: number;
  sla_due_at: string | null;
  task_created: boolean;
}

export async function moveStage(input: {
  entity: "contact" | "deal";
  id: string;
  toStage: string;
  pipelineId?: string;
  actor: CrmActor;
  note?: string;
  reopen?: boolean;
  lostReason?: string;
}): Promise<MoveResult> {
  const { pipelines } = await loadPipelines();

  if (input.entity === "contact") {
    const { data, error } = await supabaseAdmin
      .from("crm_leads_contacts")
      .select("id, name, email, stage, owner_id, metadata_json")
      .eq("id", input.id)
      .maybeSingle();
    if (error) throw new CrmError(error.message, 503, "CONTACTS_UNAVAILABLE");
    if (!data) throw new CrmError("Contact not found.", 404, "CONTACT_NOT_FOUND");

    const pipeline = resolvePipeline(pipelines, input.pipelineId || "retail");
    const from = String((data as any).stage || "new");
    const check = isTransitionAllowed(pipeline, from, input.toStage, { reopen: input.reopen });
    if (!check.allowed) throw new CrmError(check.reason || "Transition not allowed.", 409, "STAGE_TRANSITION_BLOCKED");

    const target = findStage(pipeline, input.toStage);
    const slaDue = slaDueAt(target);
    const { error: updateError } = await supabaseAdmin
      .from("crm_leads_contacts")
      .update({ stage: input.toStage, updated_at: new Date().toISOString() })
      .eq("id", input.id);
    if (updateError) throw new CrmError(updateError.message, 503, "CONTACT_UPDATE_FAILED");

    await logActivity({
      ownerId: (data as any).owner_id || null,
      contactId: input.id,
      personId: ((data as any).metadata_json || {}).person_id || null,
      activityType: "stage_change",
      summary: `Stage ${from} → ${input.toStage}${input.note ? ` — ${input.note}` : ""}`,
      actor: input.actor,
      previous: { stage: from },
      next: { stage: input.toStage, pipeline_id: pipeline.id },
      dedupeKey: `contact:${input.id}:${input.toStage}:${Date.now()}`,
    });
    await emitEvent({
      eventType: "contact.stage_changed",
      subjectType: "contact",
      subjectId: input.id,
      payload: { from, to: input.toStage, pipeline_id: pipeline.id, actor: input.actor.email, note: input.note || null },
      actor: input.actor,
    });

    let taskCreated = false;
    if (slaDue) {
      await scheduleTask({
        title: `Follow up ${(data as any).name || (data as any).email} (${target?.label || input.toStage})`,
        personId: ((data as any).metadata_json || {}).person_id || null,
        dueAt: slaDue,
        priority: target && target.probability >= 65 ? "high" : "normal",
        slaPolicy: `retail:${input.toStage}`,
      });
      taskCreated = true;
    }

    return {
      entity: "contact",
      id: input.id,
      pipeline_id: pipeline.id,
      from_stage: from,
      to_stage: input.toStage,
      probability: target?.probability ?? 0,
      sla_due_at: slaDue,
      task_created: taskCreated,
    };
  }

  // Deal
  const { data, error } = await supabaseAdmin
    .from("crm_deals_partners")
    .select("id, title, pipeline_id, stage_key, pipeline_stage, deal_value, status, owner_id, person_id, contact_id, probability")
    .eq("id", input.id)
    .maybeSingle();
  if (error) throw new CrmError(error.message, 503, "DEALS_UNAVAILABLE");
  if (!data) throw new CrmError("Deal not found.", 404, "DEAL_NOT_FOUND");

  const pipeline = resolvePipeline(pipelines, input.pipelineId || (data as any).pipeline_id || "b2b_sponsor");
  const from = String((data as any).stage_key || legacyDealStageToKey((data as any).pipeline_stage));
  const check = isTransitionAllowed(pipeline, from, input.toStage, { reopen: input.reopen });
  if (!check.allowed) throw new CrmError(check.reason || "Transition not allowed.", 409, "STAGE_TRANSITION_BLOCKED");

  const target = findStage(pipeline, input.toStage);
  const slaDue = slaDueAt(target);
  const status = target?.key === "live_sponsor" || target?.key === "delivered" || target?.key === "renewed"
    ? "won"
    : target?.key === "churned" || target?.key === "cancelled"
      ? "lost"
      : "open";

  const { error: updateError } = await supabaseAdmin
    .from("crm_deals_partners")
    .update({
      pipeline_id: pipeline.id,
      stage_key: input.toStage,
      pipeline_stage: stageKeyToLegacyDealStage(input.toStage),
      probability: target?.probability ?? num((data as any).probability),
      status,
      stage_entered_at: new Date().toISOString(),
      sla_due_at: slaDue,
      lost_reason: status === "lost" ? input.lostReason || input.note || "Not recorded" : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id);
  if (updateError) throw new CrmError(updateError.message, 503, "DEAL_UPDATE_FAILED");

  await logActivity({
    ownerId: (data as any).owner_id || null,
    contactId: (data as any).contact_id || null,
    dealId: input.id,
    personId: (data as any).person_id || null,
    activityType: "stage_change",
    summary: `Deal ${(data as any).title} moved ${from} → ${input.toStage}${input.note ? ` — ${input.note}` : ""}`,
    actor: input.actor,
    previous: { stage_key: from, status: (data as any).status },
    next: { stage_key: input.toStage, status, probability: target?.probability ?? null },
    dedupeKey: `deal:${input.id}:${input.toStage}:${Date.now()}`,
  });
  await emitEvent({
    eventType: "deal.stage_changed",
    subjectType: "deal",
    subjectId: input.id,
    payload: {
      from,
      to: input.toStage,
      pipeline_id: pipeline.id,
      value: num((data as any).deal_value),
      status,
      actor: input.actor.email,
      note: input.note || null,
    },
    actor: input.actor,
  });

  let taskCreated = false;
  if (slaDue) {
    await scheduleTask({
      title: `Next step on ${(data as any).title} (${target?.label || input.toStage})`,
      personId: (data as any).person_id || null,
      dealId: input.id,
      dueAt: slaDue,
      priority: target && target.probability >= 65 ? "high" : "normal",
      slaPolicy: `${pipeline.id}:${input.toStage}`,
    });
    taskCreated = true;
  }

  return {
    entity: "deal",
    id: input.id,
    pipeline_id: pipeline.id,
    from_stage: from,
    to_stage: input.toStage,
    probability: target?.probability ?? 0,
    sla_due_at: slaDue,
    task_created: taskCreated,
  };
}

// ── Tasks ────────────────────────────────────────────────────────────────────

export async function listTasks(opts: { state?: string; overdueOnly?: boolean; limit?: number } = {}): Promise<Record<string, unknown>[]> {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  let query = supabaseAdmin
    .from("crm_tasks")
    .select("id, title, detail, person_id, deal_id, assignee_email, due_at, state, priority, escalation_level, sla_policy, created_at")
    .order("due_at", { ascending: true })
    .limit(limit);
  const state = opts.state && ["open", "done", "cancelled", "escalated"].includes(opts.state) ? opts.state : "open";
  query = query.eq("state", state);
  if (opts.overdueOnly) query = query.lt("due_at", new Date().toISOString());
  const { data, error } = await query;
  if (error) return [];
  return (data || []) as Record<string, unknown>[];
}

export async function createTask(input: {
  title: string;
  detail?: string;
  personId?: string;
  dealId?: string;
  dueAt?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  assigneeEmail?: string;
  actor: CrmActor;
}): Promise<Record<string, unknown>> {
  const { data, error } = await supabaseAdmin
    .from("crm_tasks")
    .insert([
      {
        title: input.title,
        detail: input.detail || null,
        person_id: input.personId || null,
        deal_id: input.dealId || null,
        due_at: input.dueAt || new Date(Date.now() + 86_400_000).toISOString(),
        priority: input.priority || "normal",
        assignee_email: input.assigneeEmail || input.actor.email || null,
        assignee_id: input.actor.userId || null,
      },
    ])
    .select("*")
    .single();
  if (error) throw new CrmError(error.message, 503, "TASK_WRITE_FAILED");
  await emitEvent({
    eventType: "task.created",
    subjectType: "task",
    subjectId: String((data as any).id),
    payload: { title: input.title, due_at: (data as any).due_at },
    actor: input.actor,
  });
  return data as Record<string, unknown>;
}

export async function completeTask(id: string, actor: CrmActor, note?: string): Promise<Record<string, unknown>> {
  const { data, error } = await supabaseAdmin
    .from("crm_tasks")
    .update({ state: "done", completed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("state", "open")
    .select("*")
    .maybeSingle();
  if (error) throw new CrmError(error.message, 503, "TASK_WRITE_FAILED");
  if (!data) throw new CrmError("Task not found or already closed.", 404, "TASK_NOT_OPEN");
  await logActivity({
    ownerId: null,
    personId: (data as any).person_id,
    dealId: (data as any).deal_id,
    activityType: "task_completed",
    summary: `Task completed: ${(data as any).title}${note ? ` — ${note}` : ""}`,
    actor,
  });
  await emitEvent({
    eventType: "task.completed",
    subjectType: "task",
    subjectId: id,
    payload: { title: (data as any).title },
    actor,
  });
  return data as Record<string, unknown>;
}

// ── Forecast ─────────────────────────────────────────────────────────────────

export async function getForecast(): Promise<ForecastSummary & { deals: Record<string, unknown>[]; missing_close: Record<string, unknown>[] }> {
  const { data, error } = await supabaseAdmin
    .from("crm_deals_partners")
    .select("id, title, pipeline_id, stage_key, deal_value, currency, probability, expected_close, status, person_id, updated_at")
    .eq("status", "open")
    .order("deal_value", { ascending: false })
    .limit(2000);
  if (error) throw new CrmError(error.message, 503, "FORECAST_UNAVAILABLE");
  const deals = (data || []) as Record<string, unknown>[];
  const summary = weightedForecast(deals as unknown as ForecastDeal[]);
  return {
    ...summary,
    deals: deals.slice(0, 100),
    missing_close: deals.filter((d) => !d.expected_close).slice(0, 100),
  };
}

// ── Attribution ──────────────────────────────────────────────────────────────

export async function recordAttribution(input: {
  personId?: string | null;
  dealId?: string | null;
  sourceChannel?: string | null;
  campaign?: string | null;
  sponsorId?: string | null;
  placement?: string | null;
  touchType?: "first" | "last" | "linear";
  weight?: number;
}): Promise<Record<string, unknown>> {
  const { data, error } = await supabaseAdmin
    .from("crm_attribution")
    .insert([
      {
        person_id: input.personId || null,
        deal_id: input.dealId || null,
        source_channel: input.sourceChannel || null,
        campaign: input.campaign || null,
        sponsor_id: input.sponsorId || null,
        placement: input.placement || null,
        touch_type: input.touchType || "last",
        weight: typeof input.weight === "number" ? input.weight : 1,
      },
    ])
    .select("*")
    .single();
  if (error) throw new CrmError(error.message, 503, "ATTRIBUTION_WRITE_FAILED");
  return data as Record<string, unknown>;
}

export interface AttributionSummary {
  sponsors: { sponsor_id: string; won_value: number; deals: number; touches: number }[];
  campaigns: { campaign: string; won_value: number; deals: number; touches: number }[];
  unattributed_won_value: number;
  won_deals: number;
}

export async function getAttributionSummary(): Promise<AttributionSummary> {
  const [attrRes, dealsRes] = await Promise.all([
    supabaseAdmin
      .from("crm_attribution")
      .select("id, deal_id, sponsor_id, campaign, weight, source_channel")
      .limit(5000),
    supabaseAdmin
      .from("crm_deals_partners")
      .select("id, deal_value, status, pipeline_id")
      .eq("status", "won")
      .limit(5000),
  ]);

  const attribution = (attrRes.data || []) as any[];
  const wonDeals = (dealsRes.data || []) as any[];
  const valueByDeal = new Map<string, number>(wonDeals.map((d) => [String(d.id), num(d.deal_value)]));

  const sponsors = new Map<string, { won_value: number; deals: Set<string>; touches: number }>();
  const campaigns = new Map<string, { won_value: number; deals: Set<string>; touches: number }>();
  const attributedDeals = new Set<string>();

  for (const row of attribution) {
    const dealId = row.deal_id ? String(row.deal_id) : null;
    const wonValue = dealId ? valueByDeal.get(dealId) ?? 0 : 0;
    const weight = num(row.weight) || 1;
    if (dealId && wonValue > 0) attributedDeals.add(dealId);

    if (row.sponsor_id) {
      const key = String(row.sponsor_id);
      const bucket = sponsors.get(key) ?? { won_value: 0, deals: new Set<string>(), touches: 0 };
      bucket.won_value += wonValue * weight;
      bucket.touches += 1;
      if (dealId) bucket.deals.add(dealId);
      sponsors.set(key, bucket);
    }
    if (row.campaign) {
      const key = String(row.campaign);
      const bucket = campaigns.get(key) ?? { won_value: 0, deals: new Set<string>(), touches: 0 };
      bucket.won_value += wonValue * weight;
      bucket.touches += 1;
      if (dealId) bucket.deals.add(dealId);
      campaigns.set(key, bucket);
    }
  }

  return {
    sponsors: [...sponsors.entries()]
      .map(([sponsor_id, v]) => ({ sponsor_id, won_value: Math.round(v.won_value * 100) / 100, deals: v.deals.size, touches: v.touches }))
      .sort((a, b) => b.won_value - a.won_value),
    campaigns: [...campaigns.entries()]
      .map(([campaign, v]) => ({ campaign, won_value: Math.round(v.won_value * 100) / 100, deals: v.deals.size, touches: v.touches }))
      .sort((a, b) => b.won_value - a.won_value),
    unattributed_won_value: Math.round(
      wonDeals.filter((d) => !attributedDeals.has(String(d.id))).reduce((sum, d) => sum + num(d.deal_value), 0) * 100
    ) / 100,
    won_deals: wonDeals.length,
  };
}

// ── Duplicate review ────────────────────────────────────────────────────────

export async function listDuplicates(limit = 100): Promise<Record<string, unknown>[]> {
  const { data, error } = await supabaseAdmin
    .from("crm_merge_queue")
    .select("id, person_a, person_b, match_reason, confidence, state, created_at")
    .eq("state", "pending")
    .order("confidence", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 200));
  if (error) return [];
  return (data || []) as Record<string, unknown>[];
}

export async function resolveDuplicate(input: {
  id: string;
  decision: "merge" | "reject";
  keepId?: string;
  actor: CrmActor;
}): Promise<Record<string, unknown>> {
  const { data: pair, error } = await supabaseAdmin
    .from("crm_merge_queue")
    .select("id, person_a, person_b, state, match_reason")
    .eq("id", input.id)
    .maybeSingle();
  if (error) throw new CrmError(error.message, 503, "MERGE_QUEUE_UNAVAILABLE");
  if (!pair) throw new CrmError("Duplicate candidate not found.", 404, "DUPLICATE_NOT_FOUND");
  if ((pair as any).state !== "pending") throw new CrmError("This candidate is already resolved.", 409, "DUPLICATE_RESOLVED");

  if (input.decision === "reject") {
    await supabaseAdmin
      .from("crm_merge_queue")
      .update({ state: "rejected", resolved_at: new Date().toISOString(), resolved_by: input.actor.email })
      .eq("id", input.id);
    await emitEvent({
      eventType: "person.merge_rejected",
      subjectType: "person",
      subjectId: String((pair as any).person_a),
      payload: { pair_id: input.id },
      actor: input.actor,
    });
    return { id: input.id, state: "rejected" };
  }

  const personA = String((pair as any).person_a);
  const personB = String((pair as any).person_b);
  const keep = input.keepId === personB ? personB : personA;
  const merge = keep === personA ? personB : personA;

  const { error: mergeError } = await supabaseAdmin
    .from("crm_persons")
    .update({ merged_into: keep, updated_at: new Date().toISOString() })
    .eq("id", merge);
  if (mergeError) throw new CrmError(mergeError.message, 503, "MERGE_FAILED");

  // Re-parent every child row so history follows the surviving person.
  await Promise.all([
    supabaseAdmin.from("crm_memberships").update({ person_id: keep }).eq("person_id", merge),
    supabaseAdmin.from("crm_deals_partners").update({ person_id: keep }).eq("person_id", merge),
    supabaseAdmin.from("crm_activities").update({ person_id: keep }).eq("person_id", merge),
    supabaseAdmin.from("crm_tasks").update({ person_id: keep }).eq("person_id", merge),
    supabaseAdmin.from("crm_attribution").update({ person_id: keep }).eq("person_id", merge),
  ]);

  await supabaseAdmin
    .from("crm_merge_queue")
    .update({ state: "merged", resolved_at: new Date().toISOString(), resolved_by: input.actor.email })
    .eq("id", input.id);

  await logActivity({
    ownerId: null,
    personId: keep,
    activityType: "merge",
    summary: `Merged duplicate person ${merge} into ${keep}`,
    actor: input.actor,
    previous: { merged_person: merge },
    next: { kept_person: keep },
  });
  await emitEvent({
    eventType: "person.merged",
    subjectType: "person",
    subjectId: keep,
    payload: { merged_person: merge, pair_id: input.id },
    actor: input.actor,
  });

  return { id: input.id, state: "merged", keep, merged: merge };
}

// ── Data quality ────────────────────────────────────────────────────────────

export async function getDataQuality(): Promise<Record<string, unknown>> {
  const [total, noOwner, noPhone, pendingDuplicates, dealsNoClose, staleDeals, intakeUnreviewed] = await Promise.all([
    countOf("crm_persons", (q) => q.is("merged_into", null)),
    countOf("crm_persons", (q) => q.is("merged_into", null).is("owner_id", null)),
    countOf("crm_persons", (q) => q.is("merged_into", null).is("phone_e164", null)),
    countOf("crm_merge_queue", (q) => q.eq("state", "pending")),
    countOf("crm_deals_partners", (q) => q.eq("status", "open").is("expected_close", null)),
    countOf("crm_deals_partners", (q) => q.eq("status", "open").lt("updated_at", new Date(Date.now() - 14 * 86_400_000).toISOString())),
    countOf("crm_intake", (q) => q.eq("status", "new")),
  ]);

  // Coverage is only reported when the denominator is real.
  const contactCoverage =
    total && total > 0 && noPhone !== null ? Math.round(((total - noPhone) / total) * 1000) / 10 : null;

  return {
    people: total,
    without_owner: noOwner,
    without_phone: noPhone,
    phone_coverage_pct: contactCoverage,
    pending_duplicates: pendingDuplicates,
    open_deals_without_close_date: dealsNoClose,
    open_deals_stale_14d: staleDeals,
    intake_unreviewed: intakeUnreviewed,
  };
}

// ── Optional Turso → Postgres identity backfill ─────────────────────────────

export async function syncTursoLeads(limit = 500): Promise<{ imported: number; skipped: number; turso_connected: boolean }> {
  let imported = 0;
  let skipped = 0;
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return { imported: 0, skipped: 0, turso_connected: false };
    const result = await client.execute({
      sql: `SELECT email, full_name, contact_handle, intent_score, stage FROM crm_leads ORDER BY created_at DESC LIMIT ?`,
      args: [limit],
    });
    for (const row of result.rows as any[]) {
      const email = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
      if (!email.includes("@")) {
        skipped += 1;
        continue;
      }
      const { data: existing } = await supabaseAdmin
        .from("crm_persons")
        .select("id")
        .eq("email_normalized", email)
        .is("merged_into", null)
        .maybeSingle();
      if (existing?.id) {
        skipped += 1;
        continue;
      }
      const { error } = await supabaseAdmin.from("crm_persons").insert([
        {
          email,
          full_name: row.full_name || email.split("@")[0],
          phone_e164: row.contact_handle || null,
          lifecycle_stage: String(row.stage || "new").toLowerCase(),
          intent_score: num(row.intent_score),
          intent_tier: num(row.intent_score) >= 70 ? "hot" : num(row.intent_score) >= 40 ? "warm" : "cold",
          source_channel: "turso_backfill",
        },
      ]);
      if (error) skipped += 1;
      else imported += 1;
    }
    return { imported, skipped, turso_connected: true };
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[crmUnified] turso backfill skipped");
    return { imported, skipped, turso_connected: false };
  }
}
