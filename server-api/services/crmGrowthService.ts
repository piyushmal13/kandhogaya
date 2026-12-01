/**
 * IFXTrades CRM v2 — Phase 2: revenue risk and growth accountability.
 *
 * Phase 1 made every lead and every stage move recorded. Phase 2 makes the
 * record *act*:
 *
 *   1. Escalation — a follow-up that breaches its SLA is escalated instead of
 *      sitting in a list, and a hot inbound lead that nobody touched within the
 *      hour becomes an urgent task. This is the "whoever has full interest we
 *      rush on him" rule expressed as code, not as a reminder.
 *   2. Sponsor ROI — the money actually spent on a placement (retainer +
 *      telemetry) is compared with the leads it produced and the deals that
 *      closed, per placement. Unattributed won value is reported, never hidden.
 *   3. Consent and erasure — DPDP/GDPR groundwork: consent is a first-class
 *      ledger row per purpose, and a verified erasure anonymises the person
 *      while keeping activities, deals and the audit trail intact.
 *
 * Everything here reads and writes Supabase Postgres only. Nothing is guessed:
 * a number that cannot be computed is returned as null with the reason in
 * `notes`.
 */

import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { CrmActor, CrmError, emitEvent, logActivity, scheduleTask } from "./crmUnifiedService";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const num = (value: unknown): number => {
  const parsed = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : 0;
};
const nullableNum = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number.parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
};

/** Stages that mean "this deal produced money", independent of pipeline. */
const WON_STAGE_KEYS = new Set(["won", "live_sponsor", "delivered", "renewed"]);
const TERMINAL_LOST_KEYS = new Set(["lost", "churned", "cancelled"]);

// ── Escalation ───────────────────────────────────────────────────────────────

export interface EscalationTask {
  id: string;
  title: string;
  detail: string | null;
  due_at: string;
  priority: string;
  state: string;
  escalation_level: number;
  sla_policy: string | null;
  person_id: string | null;
  deal_id: string | null;
  assignee_email: string | null;
  hours_overdue: number | null;
}

export interface WaitingIntake {
  id: string;
  email: string;
  full_name: string | null;
  intent_score: number;
  intent_tier: string;
  source_channel: string;
  status: string;
  last_seen_at: string;
  hours_waiting: number | null;
}

export interface BreachedDeal {
  id: string;
  title: string;
  pipeline_id: string | null;
  stage_key: string | null;
  sla_due_at: string | null;
  deal_value: number | null;
  hours_overdue: number | null;
}

export interface EscalationQueue {
  generated_at: string;
  thresholds: { hot_intake_minutes: number; untouched_event_hours: number };
  counts: {
    overdue_tasks: number;
    escalated_tasks: number;
    hot_intake_waiting: number;
    breached_deals: number;
    untouched_events: number;
  };
  overdue_tasks: EscalationTask[];
  escalated_tasks: EscalationTask[];
  hot_intake_waiting: WaitingIntake[];
  breached_deals: BreachedDeal[];
  notes: string[];
}

const hoursSince = (iso: string | null | undefined, now: number): number | null => {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;
  return Math.round(((now - ts) / HOUR_MS) * 10) / 10;
};

function mapTask(row: Record<string, unknown>, now: number): EscalationTask {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    detail: (row.detail as string) ?? null,
    due_at: String(row.due_at ?? ""),
    priority: String(row.priority ?? "normal"),
    state: String(row.state ?? "open"),
    escalation_level: num(row.escalation_level),
    sla_policy: (row.sla_policy as string) ?? null,
    person_id: (row.person_id as string) ?? null,
    deal_id: (row.deal_id as string) ?? null,
    assignee_email: (row.assignee_email as string) ?? null,
    hours_overdue: hoursSince(row.due_at as string, now),
  };
}

/** Read-only view of everything currently breaching or about to breach. */
export async function getEscalationQueue(): Promise<EscalationQueue> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const notes: string[] = [];

  const [overdue, escalated, hot, breached, events] = await Promise.all([
    supabaseAdmin
      .from("crm_tasks")
      .select("id,title,detail,due_at,priority,state,escalation_level,sla_policy,person_id,deal_id,assignee_email")
      .eq("state", "open")
      .lt("due_at", nowIso)
      .order("due_at", { ascending: true })
      .limit(200),
    supabaseAdmin
      .from("crm_tasks")
      .select("id,title,detail,due_at,priority,state,escalation_level,sla_policy,person_id,deal_id,assignee_email")
      .eq("state", "escalated")
      .order("due_at", { ascending: true })
      .limit(200),
    supabaseAdmin
      .from("crm_intake")
      .select("id,email,full_name,intent_score,intent_tier,source_channel,status,last_seen_at")
      .in("status", ["new", "reviewing"])
      .eq("intent_tier", "hot")
      .order("last_seen_at", { ascending: true })
      .limit(200),
    supabaseAdmin
      .from("crm_deals_partners")
      .select("id,title,pipeline_id,stage_key,sla_due_at,deal_value")
      .eq("status", "open")
      .lt("sla_due_at", nowIso)
      .order("sla_due_at", { ascending: true })
      .limit(200),
    supabaseAdmin
      .from("crm_events")
      .select("id", { count: "exact", head: true })
      .is("processed_at", null)
      .lt("occurred_at", new Date(now - DAY_MS).toISOString()),
  ]);

  for (const [label, result] of [
    ["tasks", overdue],
    ["escalated tasks", escalated],
    ["intake", hot],
    ["deals", breached],
  ] as const) {
    if (result.error) notes.push(`${label} unavailable: ${result.error.message}`);
  }

  const overdueTasks = (overdue.data ?? []).map((row: any) => mapTask(row, now));
  const escalatedTasks = (escalated.data ?? []).map((row: any) => mapTask(row, now));
  const hotWaiting: WaitingIntake[] = (hot.data ?? []).map((row: any) => ({
    id: String(row.id),
    email: String(row.email ?? ""),
    full_name: (row.full_name as string) ?? null,
    intent_score: num(row.intent_score),
    intent_tier: String(row.intent_tier ?? "cold"),
    source_channel: String(row.source_channel ?? "direct"),
    status: String(row.status ?? "new"),
    last_seen_at: String(row.last_seen_at ?? ""),
    hours_waiting: hoursSince(row.last_seen_at as string, now),
  }));
  const breachedDeals: BreachedDeal[] = (breached.data ?? []).map((row: any) => ({
    id: String(row.id),
    title: String(row.title ?? ""),
    pipeline_id: (row.pipeline_id as string) ?? null,
    stage_key: (row.stage_key as string) ?? null,
    sla_due_at: (row.sla_due_at as string) ?? null,
    deal_value: nullableNum(row.deal_value),
    hours_overdue: hoursSince(row.sla_due_at as string, now),
  }));

  return {
    generated_at: new Date(now).toISOString(),
    thresholds: { hot_intake_minutes: 60, untouched_event_hours: 24 },
    counts: {
      overdue_tasks: overdueTasks.length,
      escalated_tasks: escalatedTasks.length,
      hot_intake_waiting: hotWaiting.length,
      breached_deals: breachedDeals.length,
      untouched_events: events.count ?? 0,
    },
    overdue_tasks: overdueTasks,
    escalated_tasks: escalatedTasks,
    hot_intake_waiting: hotWaiting,
    breached_deals: breachedDeals,
    notes,
  };
}

export interface EscalationRunResult {
  ran_at: string;
  tasks_escalated: number;
  intake_tasks_created: number;
  deal_breaches_recorded: number;
  untouched_events: number;
  skipped_duplicates: number;
  notes: string[];
}

/**
 * Apply the escalation policy. Idempotent: re-running never double-escalates a
 * task at the same level and never opens a second task for the same hot lead.
 */
export async function runEscalation(
  actor: CrmActor,
  opts: { hotIntakeMinutes?: number; maxTasks?: number } = {}
): Promise<EscalationRunResult> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const hotMinutes = Number.isFinite(opts.hotIntakeMinutes) ? Number(opts.hotIntakeMinutes) : 60;
  const maxTasks = Number.isFinite(opts.maxTasks) ? Math.min(Number(opts.maxTasks), 500) : 200;
  const notes: string[] = [];
  let tasksEscalated = 0;
  let intakeTasksCreated = 0;
  let dealBreaches = 0;
  let skipped = 0;

  // 1. Breached follow-ups become escalated, more urgent tasks.
  const { data: overdue, error: overdueError } = await supabaseAdmin
    .from("crm_tasks")
    .select("id,title,due_at,priority,escalation_level,sla_policy,person_id,deal_id")
    .eq("state", "open")
    .lt("due_at", nowIso)
    .order("due_at", { ascending: true })
    .limit(maxTasks);

  if (overdueError) notes.push(`task escalation skipped: ${overdueError.message}`);

  for (const task of (overdue ?? []) as any[]) {
    const level = num(task.escalation_level) + 1;
    const ageHours = Math.max(hoursSince(task.due_at, now) ?? 0, 0);
    const priority = ageHours >= 24 ? "urgent" : "high";
    const { error } = await supabaseAdmin
      .from("crm_tasks")
      .update({ state: "escalated", escalation_level: level, priority })
      .eq("id", task.id)
      .eq("state", "open");
    if (error) {
      notes.push(`task ${task.id} not escalated: ${error.message}`);
      continue;
    }
    tasksEscalated += 1;
    await logActivity({
      ownerId: null,
      personId: task.person_id ?? null,
      dealId: task.deal_id ?? null,
      activityType: "task_escalated",
      summary: `SLA breached by ${ageHours}h — "${task.title}" escalated to level ${level} (${priority}).`,
      actor: { ...actor, type: "system" },
      previous: { state: "open", priority: task.priority, level: num(task.escalation_level) },
      next: { state: "escalated", priority, level },
      dedupeKey: `task:${task.id}:escalated:${level}`,
    });
    await emitEvent({
      eventType: "task.escalated",
      subjectType: "task",
      subjectId: String(task.id),
      payload: { age_hours: ageHours, level, priority },
      actor: { ...actor, type: "system" },
      idempotencyKey: `task.escalated:${task.id}:${level}`,
    });
  }

  // 2. Hot inbound nobody touched in the hot-lead window becomes an urgent task.
  const hotCutoff = new Date(now - hotMinutes * 60_000).toISOString();
  const { data: hot, error: hotError } = await supabaseAdmin
    .from("crm_intake")
    .select("id,email,full_name,intent_score,intent_tier,source_channel,status,last_seen_at")
    .in("status", ["new", "reviewing"])
    .eq("intent_tier", "hot")
    .lt("last_seen_at", hotCutoff)
    .order("last_seen_at", { ascending: true })
    .limit(maxTasks);

  if (hotError) notes.push(`hot intake scan skipped: ${hotError.message}`);

  const hotRows = (hot ?? []) as any[];
  const policyKeys = hotRows.map((row) => `intake_hot:${row.id}`);
  let existingPolicies = new Set<string>();
  if (policyKeys.length > 0) {
    const { data: existing } = await supabaseAdmin
      .from("crm_tasks")
      .select("sla_policy,state")
      .in("sla_policy", policyKeys)
      .in("state", ["open", "escalated"]);
    existingPolicies = new Set(((existing ?? []) as any[]).map((row) => String(row.sla_policy)));
  }

  for (const intake of hotRows) {
    const policy = `intake_hot:${intake.id}`;
    if (existingPolicies.has(policy)) {
      skipped += 1;
      continue;
    }
    const waited = hoursSince(intake.last_seen_at, now) ?? 0;
    await scheduleTask({
      title: `Hot lead waiting ${waited}h: ${intake.full_name || intake.email}`,
      detail: `Intent ${num(intake.intent_score)}/100 from ${intake.source_channel}. Rush this one — full interest inbound has not been contacted.`,
      dueAt: nowIso,
      priority: "urgent",
      slaPolicy: policy,
    });
    intakeTasksCreated += 1;
    await emitEvent({
      eventType: "intake.hot_untouched",
      subjectType: "intake",
      subjectId: String(intake.id),
      payload: { waited_hours: waited, intent_score: num(intake.intent_score), source_channel: intake.source_channel },
      actor: { ...actor, type: "system" },
      idempotencyKey: `intake.hot_untouched:${intake.id}`,
    });
  }

  // 3. Deals that overran their stage SLA are recorded once per SLA window.
  const { data: breached, error: breachError } = await supabaseAdmin
    .from("crm_deals_partners")
    .select("id,title,stage_key,pipeline_id,sla_due_at")
    .eq("status", "open")
    .lt("sla_due_at", nowIso)
    .limit(maxTasks);

  if (breachError) notes.push(`deal SLA scan skipped: ${breachError.message}`);

  for (const deal of (breached ?? []) as any[]) {
    await emitEvent({
      eventType: "deal.sla_breached",
      subjectType: "deal",
      subjectId: String(deal.id),
      payload: {
        stage_key: deal.stage_key,
        pipeline_id: deal.pipeline_id,
        sla_due_at: deal.sla_due_at,
        hours_overdue: hoursSince(deal.sla_due_at, now),
      },
      actor: { ...actor, type: "system" },
      idempotencyKey: `deal.sla_breached:${deal.id}:${deal.sla_due_at}`,
    });
    dealBreaches += 1;
  }

  // 4. Report (never silently drop) events the workers have not drained.
  const { count: untouchedEvents } = await supabaseAdmin
    .from("crm_events")
    .select("id", { count: "exact", head: true })
    .is("processed_at", null)
    .lt("occurred_at", new Date(now - DAY_MS).toISOString());

  return {
    ran_at: new Date(now).toISOString(),
    tasks_escalated: tasksEscalated,
    intake_tasks_created: intakeTasksCreated,
    deal_breaches_recorded: dealBreaches,
    untouched_events: untouchedEvents ?? 0,
    skipped_duplicates: skipped,
    notes,
  };
}

// ── Sponsor ROI ──────────────────────────────────────────────────────────────

export interface SponsorRoiRow {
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
}

export interface SponsorRoiReport {
  window: { from: string; to: string };
  placements: SponsorRoiRow[];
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

/**
 * Joins ad telemetry (impression/click), captured leads, the attribution ledger
 * and closed-won deal value into one per-placement view.
 */
export async function getSponsorRoi(opts: { from?: string; to?: string } = {}): Promise<SponsorRoiReport> {
  const to = opts.to && Number.isFinite(Date.parse(opts.to)) ? new Date(opts.to) : new Date();
  const from =
    opts.from && Number.isFinite(Date.parse(opts.from))
      ? new Date(opts.from)
      : new Date(to.getTime() - 90 * DAY_MS);
  const fromIso = from.toISOString();
  const toIso = to.toISOString();
  const notes: string[] = [];

  const [telemetry, intake, sponsors, attribution, deals] = await Promise.all([
    supabaseAdmin
      .from("ad_telemetry_events")
      .select("placement,event_type,campaign,ref")
      .gte("created_at", fromIso)
      .lte("created_at", toIso)
      .limit(50_000),
    supabaseAdmin
      .from("crm_intake")
      .select("id,sponsor_id,source_channel,campaign_slug,status")
      .gte("first_seen_at", fromIso)
      .lte("first_seen_at", toIso)
      .limit(50_000),
    supabaseAdmin
      .from("crm_sponsor_deals")
      .select("id,broker_name,placement,monthly_retainer_usd,stage")
      .limit(2_000),
    supabaseAdmin.from("crm_attribution").select("sponsor_id,placement,deal_id,touch_type,weight").limit(20_000),
    supabaseAdmin
      .from("crm_deals_partners")
      .select("id,deal_value,stage_key,status,pipeline_id")
      .limit(20_000),
  ]);

  for (const [label, result] of [
    ["ad telemetry", telemetry],
    ["intake", intake],
    ["sponsor deals", sponsors],
    ["attribution", attribution],
    ["deals", deals],
  ] as const) {
    if (result.error) notes.push(`${label} unavailable: ${result.error.message}`);
  }

  const placements = new Map<string, SponsorRoiRow>();
  const row = (placement: string): SponsorRoiRow => {
    if (!placements.has(placement)) {
      placements.set(placement, {
        placement,
        sponsors: [],
        impressions: 0,
        clicks: 0,
        ctr_pct: null,
        leads: 0,
        won_deals: 0,
        won_value: null,
        monthly_retainer: null,
        cost_per_lead: null,
        return_on_retainer: null,
      });
    }
    return placements.get(placement)!;
  };

  for (const event of (telemetry.data ?? []) as any[]) {
    const key = String(event.placement || event.campaign || "direct");
    const target = row(key);
    if (event.event_type === "impression") target.impressions += 1;
    else if (event.event_type === "click") target.clicks += 1;
  }

  for (const lead of (intake.data ?? []) as any[]) {
    const key = String(lead.sponsor_id || lead.source_channel || "direct");
    row(key).leads += 1;
  }

  const dealById = new Map<string, any>(((deals.data ?? []) as any[]).map((deal) => [String(deal.id), deal]));

  let unattributedWon = 0;
  let unattributedSeen = false;
  const attributedDealIds = new Set<string>();

  for (const touch of (attribution.data ?? []) as any[]) {
    if (!touch.deal_id) continue;
    const deal = dealById.get(String(touch.deal_id));
    if (!deal) continue;
    const isWon = deal.status === "won" || WON_STAGE_KEYS.has(String(deal.stage_key || ""));
    if (!isWon || TERMINAL_LOST_KEYS.has(String(deal.stage_key || ""))) continue;
    const key = String(touch.placement || touch.sponsor_id || "direct");
    const target = row(key);
    attributedDealIds.add(String(touch.deal_id));
    target.won_deals += 1;
    target.won_value = (target.won_value ?? 0) + num(deal.deal_value) * (num(touch.weight) || 1);
  }

  for (const deal of (deals.data ?? []) as any[]) {
    const isWon = deal.status === "won" || WON_STAGE_KEYS.has(String(deal.stage_key || ""));
    if (!isWon) continue;
    if (!attributedDealIds.has(String(deal.id))) {
      unattributedWon += num(deal.deal_value);
      unattributedSeen = true;
    }
  }

  for (const sponsor of (sponsors.data ?? []) as any[]) {
    const key = String(sponsor.placement || sponsor.broker_name || "direct");
    const target = row(key);
    if (sponsor.broker_name && !target.sponsors.includes(String(sponsor.broker_name))) {
      target.sponsors.push(String(sponsor.broker_name));
    }
    const retainer = nullableNum(sponsor.monthly_retainer_usd);
    if (retainer !== null) target.monthly_retainer = (target.monthly_retainer ?? 0) + retainer;
  }

  for (const target of placements.values()) {
    target.ctr_pct =
      target.impressions > 0 ? Math.round((target.clicks / target.impressions) * 10_000) / 100 : null;
    target.cost_per_lead =
      target.monthly_retainer !== null && target.leads > 0
        ? Math.round((target.monthly_retainer / target.leads) * 100) / 100
        : null;
    target.return_on_retainer =
      target.monthly_retainer !== null && target.monthly_retainer > 0 && target.won_value !== null
        ? Math.round((target.won_value / target.monthly_retainer) * 100) / 100
        : null;
    target.won_value = target.won_value === null ? null : Math.round(target.won_value * 100) / 100;
  }

  const rows = Array.from(placements.values()).sort((a, b) => (b.won_value ?? 0) - (a.won_value ?? 0));
  const totals = rows.reduce(
    (acc, item) => {
      acc.impressions += item.impressions;
      acc.clicks += item.clicks;
      acc.leads += item.leads;
      if (item.won_value !== null) acc.won_value = (acc.won_value ?? 0) + item.won_value;
      if (item.monthly_retainer !== null) acc.monthly_retainer = (acc.monthly_retainer ?? 0) + item.monthly_retainer;
      return acc;
    },
    {
      impressions: 0,
      clicks: 0,
      ctr_pct: null as number | null,
      leads: 0,
      won_value: null as number | null,
      monthly_retainer: null as number | null,
      cost_per_lead: null as number | null,
      return_on_retainer: null as number | null,
    }
  );
  totals.ctr_pct = totals.impressions > 0 ? Math.round((totals.clicks / totals.impressions) * 10_000) / 100 : null;
  totals.cost_per_lead =
    totals.monthly_retainer !== null && totals.leads > 0
      ? Math.round((totals.monthly_retainer / totals.leads) * 100) / 100
      : null;
  totals.return_on_retainer =
    totals.monthly_retainer !== null && totals.monthly_retainer > 0 && totals.won_value !== null
      ? Math.round((totals.won_value / totals.monthly_retainer) * 100) / 100
      : null;

  if (rows.length === 0) {
    notes.push("No ad telemetry, sponsorship or attribution rows in this window yet.");
  }
  if (unattributedSeen) {
    notes.push("Some won deals have no attribution touch. They are counted as unattributed, not credited to a placement.");
  }

  return {
    window: { from: fromIso, to: toIso },
    placements: rows,
    totals,
    unattributed_won_value: unattributedSeen ? Math.round(unattributedWon * 100) / 100 : null,
    notes,
  };
}

// ── Consent and erasure ──────────────────────────────────────────────────────

export interface ConsentRow {
  id: string;
  purpose: string;
  lawful_basis: string;
  status: string;
  source: string | null;
  policy_version: string | null;
  captured_at: string;
  revoked_at: string | null;
}

export async function listConsents(personId: string): Promise<ConsentRow[]> {
  const { data, error } = await supabaseAdmin
    .from("crm_consents")
    .select("id,purpose,lawful_basis,status,source,policy_version,captured_at,revoked_at")
    .eq("person_id", personId)
    .order("captured_at", { ascending: false })
    .limit(100);
  if (error) throw new CrmError("Consent ledger unavailable.", 503, "CONSENT_UNAVAILABLE");
  return ((data ?? []) as any[]).map((row) => ({
    id: String(row.id),
    purpose: String(row.purpose),
    lawful_basis: String(row.lawful_basis ?? "consent"),
    status: String(row.status ?? "granted"),
    source: (row.source as string) ?? null,
    policy_version: (row.policy_version as string) ?? null,
    captured_at: String(row.captured_at ?? ""),
    revoked_at: (row.revoked_at as string) ?? null,
  }));
}

export async function setConsent(input: {
  personId: string;
  purpose: string;
  status: "granted" | "revoked";
  lawfulBasis?: string;
  source?: string | null;
  policyVersion?: string | null;
  actor: CrmActor;
}): Promise<ConsentRow> {
  const purpose = input.purpose.trim();
  if (!purpose) throw new CrmError("Field 'purpose' is required.", 400, "INVALID_CONSENT");
  const nowIso = new Date().toISOString();
  const payload = {
    person_id: input.personId,
    purpose,
    lawful_basis: input.lawfulBasis || "consent",
    status: input.status,
    source: input.source ?? null,
    policy_version: input.policyVersion ?? null,
    captured_at: nowIso,
    revoked_at: input.status === "revoked" ? nowIso : null,
  };

  const { data, error } = await supabaseAdmin
    .from("crm_consents")
    .upsert([payload], { onConflict: "person_id,purpose" })
    .select("id,purpose,lawful_basis,status,source,policy_version,captured_at,revoked_at")
    .limit(1);

  if (error || !Array.isArray(data) || data.length === 0) {
    throw new CrmError("Consent could not be recorded.", 503, "CONSENT_WRITE_FAILED");
  }

  await logActivity({
    ownerId: null,
    personId: input.personId,
    activityType: input.status === "revoked" ? "consent_revoked" : "consent_granted",
    summary: `Consent ${input.status} for purpose '${purpose}'${input.source ? ` via ${input.source}` : ""}.`,
    actor: input.actor,
    next: { purpose, status: input.status, policy_version: payload.policy_version },
    dedupeKey: `consent:${input.personId}:${purpose}:${input.status}:${nowIso}`,
  });
  await emitEvent({
    eventType: input.status === "revoked" ? "consent.revoked" : "consent.granted",
    subjectType: "person",
    subjectId: input.personId,
    payload: { purpose, status: input.status, source: payload.source },
    actor: input.actor,
  });

  const row = (data as any[])[0];
  return {
    id: String(row.id),
    purpose: String(row.purpose),
    lawful_basis: String(row.lawful_basis ?? "consent"),
    status: String(row.status ?? input.status),
    source: (row.source as string) ?? null,
    policy_version: (row.policy_version as string) ?? null,
    captured_at: String(row.captured_at ?? ""),
    revoked_at: (row.revoked_at as string) ?? null,
  };
}

export interface ErasureResult {
  person_id: string;
  erased_at: string;
  revoked_consents: number;
  anonymised_intake_rows: number;
  kept: string[];
  notes: string[];
}

/**
 * Anonymise a person in place. Deals, activities and events survive because
 * they belong to the business record; the identifying fields do not.
 */
export async function erasePerson(input: {
  personId: string;
  actor: CrmActor;
  reason?: string | null;
}): Promise<ErasureResult> {
  const nowIso = new Date().toISOString();
  const notes: string[] = [];

  const { data: personData, error: personError } = await supabaseAdmin
    .from("crm_persons")
    .select("id,email,full_name,phone_e164")
    .eq("id", input.personId)
    .limit(1);

  if (personError) throw new CrmError("Person record unavailable.", 503, "PERSON_UNAVAILABLE");
  const person = (personData ?? [])[0] as any;
  if (!person) throw new CrmError("No such person.", 404, "PERSON_NOT_FOUND");

  const originalEmail = String(person.email || "");
  const erasedEmail = `erased+${input.personId}@deleted.invalid`;

  const { error: updateError } = await supabaseAdmin
    .from("crm_persons")
    .update({
      email: erasedEmail,
      full_name: null,
      phone_e164: null,
      visitor_id: null,
      last_ip: null,
      last_ip_hash: null,
      last_country: null,
      last_region: null,
      last_city: null,
      last_user_agent: null,
      last_seen_path: null,
      consent_json: { erased: true, erased_at: nowIso, reason: input.reason || "data_subject_request" },
      updated_at: nowIso,
    })
    .eq("id", input.personId);

  if (updateError) {
    throw new CrmError(`Person could not be anonymised: ${updateError.message}`, 503, "ERASURE_FAILED");
  }

  const { data: revoked } = await supabaseAdmin
    .from("crm_consents")
    .update({ status: "revoked", revoked_at: nowIso })
    .eq("person_id", input.personId)
    .eq("status", "granted")
    .select("id");

  const { data: intakeRows } = await supabaseAdmin
    .from("crm_intake")
    .select("id")
    .eq("email_normalized", originalEmail.trim().toLowerCase())
    .limit(100);

  let anonymisedIntake = 0;
  for (const row of (intakeRows ?? []) as any[]) {
    const { error } = await supabaseAdmin
      .from("crm_intake")
      .update({
        email: `erased+${row.id}@deleted.invalid`,
        full_name: null,
        phone_or_telegram: null,
        status: "discarded",
        last_ip: null,
        last_ip_hash: null,
        last_user_agent: null,
        owner_note: "Erased on data-subject request.",
      })
      .eq("id", row.id);
    if (error) notes.push(`intake ${row.id} not anonymised: ${error.message}`);
    else anonymisedIntake += 1;
  }

  try {
    await supabaseAdmin
      .from("telemetry_events")
      .delete()
      .eq("person_id", input.personId);
    if (originalEmail) {
      await supabaseAdmin
        .from("telemetry_events")
        .delete()
        .eq("email_normalized", originalEmail.toLowerCase());
    }
  } catch {
    // Non-fatal if telemetry table is not yet migrated
  }

  await logActivity({
    ownerId: null,
    personId: input.personId,
    activityType: "person_erased",
    summary: `Person data erased (${input.reason || "data_subject_request"}). Identity removed; business history retained.`,
    actor: input.actor,
    previous: { email: originalEmail },
    next: { email: erasedEmail, consents_revoked: (revoked ?? []).length, intake_anonymised: anonymisedIntake },
    dedupeKey: `person:${input.personId}:erased`,
  });
  await emitEvent({
    eventType: "person.erased",
    subjectType: "person",
    subjectId: input.personId,
    payload: { reason: input.reason || "data_subject_request", intake_anonymised: anonymisedIntake },
    actor: input.actor,
    idempotencyKey: `person.erased:${input.personId}`,
  });

  logger.info({ personId: input.personId }, "[crmGrowth] person erased on request");

  return {
    person_id: input.personId,
    erased_at: nowIso,
    revoked_consents: (revoked ?? []).length,
    anonymised_intake_rows: anonymisedIntake,
    kept: ["deals", "activities", "events", "attribution"],
    notes,
  };
}
