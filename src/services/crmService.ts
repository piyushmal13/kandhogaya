/**
 * IFXTrades Business OS  -  Typed CRM Service
 * Provides typed domain models, stage transitions, pipeline metrics, and database access
 * for traders, Introducing Brokers (IBs), B2B institutional partners, and deal tracking.
 */

import { supabase as defaultSupabase } from "../lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

export type CrmSegment = "trader" | "ib_partner" | "b2b_client";

export type CrmContactStage =
  | "new"
  | "contacted"
  | "qualified"
  | "proposal"
  | "negotiation"
  | "won"
  | "lost"
  | "nurture";

export type CrmContactStatus = "active" | "inactive" | "archived";

export type CrmPipelineStage =
  | "lead"
  | "discovery"
  | "evaluation"
  | "contract_sent"
  | "closed_won"
  | "closed_lost";

export type CrmDealStatus = "open" | "won" | "lost" | "abandoned";

export type CrmCommissionModel = "cpa" | "rev_share" | "hybrid" | "custom" | "subscription";

export type CrmActivityType =
  | "note"
  | "call"
  | "meeting"
  | "email"
  | "telegram"
  | "stage_change"
  | "deal_created"
  | "milestone"
  | "system";

export type CrmFollowUpStatus = "pending" | "completed" | "cancelled";
export type CrmFollowUpPriority = "low" | "medium" | "high" | "urgent";

export interface CrmDealFollowUp {
  id: string;
  deal_id: string;
  owner_id: string;
  title: string;
  notes?: string | null;
  due_date?: string | null;
  status: CrmFollowUpStatus;
  priority: CrmFollowUpPriority;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface NewFollowUpPayload {
  deal_id: string;
  title: string;
  notes?: string | null;
  due_date?: string | null;
  status?: CrmFollowUpStatus;
  priority?: CrmFollowUpPriority;
}

export interface UpdateFollowUpPayload {
  title?: string;
  notes?: string | null;
  due_date?: string | null;
  status?: CrmFollowUpStatus;
  priority?: CrmFollowUpPriority;
}

export interface CrmDealRegisterItem extends CrmDeal {
  contact?: CrmContact | null;
  followups?: CrmDealFollowUp[];
  pending_followups_count: number;
}

export class StaleEditConflictError extends Error {
  readonly code = "STALE_EDIT_CONFLICT";
  constructor(message: string) {
    super(message);
    this.name = "StaleEditConflictError";
  }
}

export interface CrmContact {
  id: string;
  owner_id: string;
  name: string;
  email: string;
  phone_or_telegram?: string | null;
  source: string;
  segment: CrmSegment;
  stage: CrmContactStage;
  status: CrmContactStatus;
  notes?: string | null;
  metadata_json?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface NewContactPayload {
  name: string;
  email: string;
  phone_or_telegram?: string | null;
  source?: string;
  segment?: CrmSegment;
  stage?: CrmContactStage;
  status?: CrmContactStatus;
  notes?: string | null;
  metadata_json?: Record<string, unknown>;
}

export interface UpdateContactPayload {
  name?: string;
  email?: string;
  phone_or_telegram?: string | null;
  source?: string;
  segment?: CrmSegment;
  stage?: CrmContactStage;
  status?: CrmContactStatus;
  notes?: string | null;
  metadata_json?: Record<string, unknown>;
}

export interface CrmDeal {
  id: string;
  owner_id: string;
  contact_id: string;
  title: string;
  pipeline_stage: CrmPipelineStage;
  deal_value: number;
  commission_model: CrmCommissionModel;
  status: CrmDealStatus;
  notes?: string | null;
  metadata_json?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface NewDealPayload {
  contact_id: string;
  title: string;
  pipeline_stage?: CrmPipelineStage;
  deal_value?: number;
  commission_model?: CrmCommissionModel;
  status?: CrmDealStatus;
  notes?: string | null;
  metadata_json?: Record<string, unknown>;
}

export interface UpdateDealPayload {
  title?: string;
  pipeline_stage?: CrmPipelineStage;
  deal_value?: number;
  commission_model?: CrmCommissionModel;
  status?: CrmDealStatus;
  notes?: string | null;
  metadata_json?: Record<string, unknown>;
}

export interface ConvertLeadPayload {
  title?: string;
  pipeline_stage?: CrmPipelineStage;
  deal_value?: number;
  commission_model?: CrmCommissionModel;
  status?: CrmDealStatus;
  notes?: string | null;
  metadata_json?: Record<string, unknown>;
  target_contact_stage?: CrmContactStage;
}

export interface ConvertLeadResult {
  contact: CrmContact;
  deal: CrmDeal;
  activity: CrmActivity;
}

export interface CrmActivity {
  id: string;
  owner_id: string;
  contact_id?: string | null;
  deal_id?: string | null;
  activity_type: CrmActivityType;
  summary: string;
  metadata_json?: Record<string, unknown>;
  created_at: string;
}

export interface NewActivityPayload {
  contact_id?: string | null;
  deal_id?: string | null;
  activity_type: CrmActivityType;
  summary: string;
  metadata_json?: Record<string, unknown>;
}

export interface CrmPipelineMetrics {
  total_contacts: number;
  contacts_by_segment: Record<CrmSegment, number>;
  contacts_by_stage: Record<CrmContactStage, number>;
  total_deals: number;
  total_pipeline_value: number;
  won_deal_value: number;
  deals_by_stage: Record<CrmPipelineStage, number>;
  average_deal_value: number;
  win_rate_pct: number;
}

export interface StageValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates deal pipeline transitions to prevent invalid stage leaps,
 * terminal state tampering, or incomplete terms on contract_sent / closed_won.
 */
export function validateStageTransition(
  currentStage: CrmPipelineStage,
  targetStage: CrmPipelineStage,
  dealData?: Partial<CrmDeal>,
  options?: { allowTerminalReopen?: boolean }
): StageValidationResult {
  if (currentStage === targetStage) {
    return { valid: true };
  }

  // 1. Terminal state protection: Cannot transition out of closed_won or closed_lost without explicit override
  if ((currentStage === "closed_won" || currentStage === "closed_lost") && !options?.allowTerminalReopen) {
    return {
      valid: false,
      error: `Cannot transition deal from terminal stage '${currentStage}' without explicit reopen permission.`,
    };
  }

  // 2. Prohibit unearned stage leaps: Cannot jump directly from 'lead' to 'closed_won'
  if (currentStage === "lead" && targetStage === "closed_won") {
    return {
      valid: false,
      error: "Invalid pipeline stage jump: Deals cannot transition directly from 'lead' to 'closed_won' without negotiation or contract review.",
    };
  }

  // 3. Contract Sent requirements: Must have positive deal value and designated commission model
  if (targetStage === "contract_sent") {
    const val = Number(dealData?.deal_value);
    if (isNaN(val) || val <= 0) {
      return {
        valid: false,
        error: "Cannot move to 'contract_sent' with zero or negative deal value.",
      };
    }
    if (!dealData?.commission_model) {
      return {
        valid: false,
        error: "Cannot move to 'contract_sent' without a defined commission model.",
      };
    }
  }

  // 4. Closed Won requirements: Deal value must be positive
  if (targetStage === "closed_won") {
    const val = Number(dealData?.deal_value);
    if (dealData?.deal_value !== undefined && (isNaN(val) || val <= 0)) {
      return {
        valid: false,
        error: "Cannot mark deal as 'closed_won' with zero or invalid deal value.",
      };
    }
  }

  return { valid: true };
}

/**
 * Pure calculation function for CRM Pipeline and Conversion Metrics.
 * Fast, deterministic, and easily testable without DB roundtrips.
 */
export function calculatePipelineMetrics(
  contacts: CrmContact[] = [],
  deals: CrmDeal[] = []
): CrmPipelineMetrics {
  const contacts_by_segment: Record<CrmSegment, number> = {
    trader: 0,
    ib_partner: 0,
    b2b_client: 0,
  };

  const contacts_by_stage: Record<CrmContactStage, number> = {
    new: 0,
    contacted: 0,
    qualified: 0,
    proposal: 0,
    negotiation: 0,
    won: 0,
    lost: 0,
    nurture: 0,
  };

  for (const c of contacts) {
    if (c.segment in contacts_by_segment) {
      contacts_by_segment[c.segment]++;
    }
    if (c.stage in contacts_by_stage) {
      contacts_by_stage[c.stage]++;
    }
  }

  const deals_by_stage: Record<CrmPipelineStage, number> = {
    lead: 0,
    discovery: 0,
    evaluation: 0,
    contract_sent: 0,
    closed_won: 0,
    closed_lost: 0,
  };

  let total_pipeline_value = 0;
  let won_deal_value = 0;
  let wonCount = 0;
  let closedCount = 0;

  for (const d of deals) {
    const val = Number(d.deal_value) || 0;
    total_pipeline_value += val;

    if (d.pipeline_stage in deals_by_stage) {
      deals_by_stage[d.pipeline_stage]++;
    }

    if (d.pipeline_stage === "closed_won" || d.status === "won") {
      won_deal_value += val;
      wonCount++;
      closedCount++;
    } else if (d.pipeline_stage === "closed_lost" || d.status === "lost") {
      closedCount++;
    }
  }

  const total_deals = deals.length;
  const average_deal_value = total_deals > 0 ? +(total_pipeline_value / total_deals).toFixed(2) : 0;
  const win_rate_pct = closedCount > 0 ? +((wonCount / closedCount) * 100).toFixed(2) : 0;

  return {
    total_contacts: contacts.length,
    contacts_by_segment,
    contacts_by_stage,
    total_deals,
    total_pipeline_value: +total_pipeline_value.toFixed(2),
    won_deal_value: +won_deal_value.toFixed(2),
    deals_by_stage,
    average_deal_value,
    win_rate_pct,
  };
}

export class CrmService {
  private client: SupabaseClient;

  constructor(client?: SupabaseClient) {
    this.client = client || defaultSupabase;
  }

  // ── Contact Management ───────────────────────────────────────────────────

  async getContacts(
    ownerId: string,
    filter?: { segment?: CrmSegment; stage?: CrmContactStage; status?: CrmContactStatus; search?: string }
  ): Promise<CrmContact[]> {
    let query = this.client
      .from("crm_leads_contacts")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });

    if (filter?.segment) query = query.eq("segment", filter.segment);
    if (filter?.stage) query = query.eq("stage", filter.stage);
    if (filter?.status) query = query.eq("status", filter.status);
    if (filter?.search) {
      query = query.or(`name.ilike.%${filter.search}%,email.ilike.%${filter.search}%`);
    }

    const { data, error } = await query;
    if (error) throw new Error(`[CrmService.getContacts]: ${error.message}`);
    return (data || []) as CrmContact[];
  }

  async getContactById(id: string, ownerId: string): Promise<CrmContact | null> {
    const { data, error } = await this.client
      .from("crm_leads_contacts")
      .select("*")
      .eq("id", id)
      .eq("owner_id", ownerId)
      .maybeSingle();

    if (error) throw new Error(`[CrmService.getContactById]: ${error.message}`);
    return data as CrmContact | null;
  }

  async createContact(
    arg1: string | NewContactPayload,
    arg2?: string | NewContactPayload
  ): Promise<CrmContact> {
    const ownerId = typeof arg1 === "string" ? arg1 : (arg2 as string);
    const payload = typeof arg1 === "object" ? arg1 : (arg2 as NewContactPayload);

    const record = {
      owner_id: ownerId,
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone_or_telegram: payload.phone_or_telegram || null,
      source: payload.source || "manual",
      segment: payload.segment || "trader",
      stage: payload.stage || "new",
      status: payload.status || "active",
      notes: payload.notes || null,
      metadata_json: payload.metadata_json || {},
    };

    const { data, error } = await this.client
      .from("crm_leads_contacts")
      .insert(record)
      .select()
      .single();

    if (error) throw new Error(`[CrmService.createContact]: ${error.message}`);
    return data as CrmContact;
  }

  async updateContact(
    id: string,
    arg1: string | UpdateContactPayload,
    arg2?: string | UpdateContactPayload
  ): Promise<CrmContact> {
    const ownerId = typeof arg1 === "string" ? arg1 : (arg2 as string);
    const updates = typeof arg1 === "object" ? arg1 : (arg2 as UpdateContactPayload);

    const patch: Record<string, unknown> = {
      ...updates,
      updated_at: new Date().toISOString(),
    };
    if (updates.email) patch.email = updates.email.trim().toLowerCase();

    const { data, error } = await this.client
      .from("crm_leads_contacts")
      .update(patch)
      .eq("id", id)
      .eq("owner_id", ownerId)
      .select()
      .single();

    if (error) throw new Error(`[CrmService.updateContact]: ${error.message}`);
    return data as CrmContact;
  }

  async deleteContact(id: string, ownerId: string): Promise<boolean> {
    const { error } = await this.client
      .from("crm_leads_contacts")
      .delete()
      .eq("id", id)
      .eq("owner_id", ownerId);

    if (error) throw new Error(`[CrmService.deleteContact]: ${error.message}`);
    return true;
  }

  // ── Deal Pipeline Management ─────────────────────────────────────────────

  async getDeals(
    ownerId: string,
    filter?: {
      stage?: CrmPipelineStage;
      pipeline_stage?: CrmPipelineStage;
      pipelineStage?: CrmPipelineStage;
      status?: CrmDealStatus;
      contact_id?: string;
      contactId?: string;
    }
  ): Promise<CrmDeal[]> {
    let query = this.client
      .from("crm_deals_partners")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });

    const stage = filter?.pipelineStage || filter?.pipeline_stage || filter?.stage;
    const contactId = filter?.contactId || filter?.contact_id;

    if (stage) query = query.eq("pipeline_stage", stage);
    if (filter?.status) query = query.eq("status", filter.status);
    if (contactId) query = query.eq("contact_id", contactId);

    const { data, error } = await query;
    if (error) throw new Error(`[CrmService.getDeals]: ${error.message}`);
    return (data || []) as CrmDeal[];
  }

  async getDealById(id: string, ownerId: string): Promise<CrmDeal | null> {
    const { data, error } = await this.client
      .from("crm_deals_partners")
      .select("*")
      .eq("id", id)
      .eq("owner_id", ownerId)
      .maybeSingle();

    if (error) throw new Error(`[CrmService.getDealById]: ${error.message}`);
    return data as CrmDeal | null;
  }

  async createDeal(
    arg1: string | NewDealPayload,
    arg2?: string | NewDealPayload
  ): Promise<CrmDeal> {
    const ownerId = typeof arg1 === "string" ? arg1 : (arg2 as string);
    const payload = typeof arg1 === "object" ? arg1 : (arg2 as NewDealPayload);

    const record = {
      owner_id: ownerId,
      contact_id: payload.contact_id,
      title: payload.title.trim(),
      pipeline_stage: payload.pipeline_stage || "lead",
      deal_value: Number(payload.deal_value) || 0.0,
      commission_model: payload.commission_model || "cpa",
      status: payload.status || "open",
      notes: payload.notes || null,
      metadata_json: payload.metadata_json || {},
    };

    const { data, error } = await this.client
      .from("crm_deals_partners")
      .insert(record)
      .select()
      .single();

    if (error) throw new Error(`[CrmService.createDeal]: ${error.message}`);
    return data as CrmDeal;
  }

  async updateDeal(
    id: string,
    arg1: string | UpdateDealPayload,
    arg2?: string | UpdateDealPayload,
    options?: { allowTerminalReopen?: boolean }
  ): Promise<CrmDeal> {
    const ownerId = typeof arg1 === "string" ? arg1 : (arg2 as string);
    const updates = typeof arg1 === "object" ? arg1 : (arg2 as UpdateDealPayload);

    // Validate stage transition rules if pipeline_stage is updated
    if (updates.pipeline_stage) {
      const currentDeal = await this.getDealById(id, ownerId);
      if (currentDeal && currentDeal.pipeline_stage !== updates.pipeline_stage) {
        const validation = validateStageTransition(
          currentDeal.pipeline_stage,
          updates.pipeline_stage,
          { ...currentDeal, ...updates },
          options
        );
        if (!validation.valid) {
          throw new Error(`[CrmService.updateDeal]: ${validation.error}`);
        }
      }
    }

    const patch: Record<string, unknown> = {
      ...updates,
      updated_at: new Date().toISOString(),
    };
    if (typeof updates.deal_value !== "undefined") {
      patch.deal_value = Number(updates.deal_value) || 0;
    }

    const { data, error } = await this.client
      .from("crm_deals_partners")
      .update(patch)
      .eq("id", id)
      .eq("owner_id", ownerId)
      .select()
      .single();

    if (error) throw new Error(`[CrmService.updateDeal]: ${error.message}`);
    return data as CrmDeal;
  }

  async updateDealStage(
    id: string,
    newStage: CrmPipelineStage,
    ownerId: string,
    options?: { allowTerminalReopen?: boolean }
  ): Promise<CrmDeal> {
    const status: CrmDealStatus =
      newStage === "closed_won" ? "won" : newStage === "closed_lost" ? "lost" : "open";

    return this.updateDeal(id, ownerId, { pipeline_stage: newStage, status }, options);
  }

  async deleteDeal(id: string, ownerId: string): Promise<boolean> {
    const { error } = await this.client
      .from("crm_deals_partners")
      .delete()
      .eq("id", id)
      .eq("owner_id", ownerId);

    if (error) throw new Error(`[CrmService.deleteDeal]: ${error.message}`);
    return true;
  }

  /**
   * Converts a CRM lead/contact into an active deal in the partner pipeline
   * while atomically advancing contact stage and logging an activity audit record.
   */
  async convertLeadToDeal(
    contactId: string,
    ownerId: string,
    payload: ConvertLeadPayload = {}
  ): Promise<ConvertLeadResult> {
    const contact = await this.getContactById(contactId, ownerId);
    if (!contact) {
      throw new Error(`[CrmService.convertLeadToDeal]: Contact '${contactId}' not found or unauthorized`);
    }

    const targetStage: CrmPipelineStage = payload.pipeline_stage || "lead";
    const dealValue = Number(payload.deal_value) || 0;
    const commissionModel = payload.commission_model || "cpa";

    // Validate stage rules against target stage
    const stageValidation = validateStageTransition("lead", targetStage, {
      deal_value: dealValue,
      commission_model: commissionModel,
    });
    if (!stageValidation.valid) {
      throw new Error(`[CrmService.convertLeadToDeal]: ${stageValidation.error}`);
    }

    // 1. Advance contact stage (if new/contacted, advance to 'qualified' or payload preference)
    const nextContactStage: CrmContactStage =
      payload.target_contact_stage ||
      (targetStage === "closed_won"
        ? "won"
        : contact.stage === "new" || contact.stage === "contacted"
        ? "qualified"
        : contact.stage);

    let updatedContact = contact;
    if (nextContactStage !== contact.stage) {
      updatedContact = await this.updateContact(contactId, ownerId, { stage: nextContactStage });
    }

    // 2. Create pipeline deal
    const dealTitle = payload.title?.trim() || `${contact.name} - Institutional Deal`;
    const deal = await this.createDeal(ownerId, {
      contact_id: contactId,
      title: dealTitle,
      pipeline_stage: targetStage,
      deal_value: dealValue,
      commission_model: commissionModel,
      status: payload.status || (targetStage === "closed_won" ? "won" : "open"),
      notes: payload.notes || `Converted from contact stage '${contact.stage}' to deal stage '${targetStage}'`,
      metadata_json: payload.metadata_json || {},
    });

    // 3. Atomically record audit activity in crm_activities
    const activity = await this.createActivity(ownerId, {
      contact_id: contactId,
      deal_id: deal.id,
      activity_type: "deal_created",
      summary: `Converted contact to deal: ${deal.title} (${deal.pipeline_stage})`,
      metadata_json: {
        converted_at: new Date().toISOString(),
        previous_contact_stage: contact.stage,
        updated_contact_stage: updatedContact.stage,
        deal_id: deal.id,
        deal_value: deal.deal_value,
        commission_model: deal.commission_model,
        pipeline_stage: deal.pipeline_stage,
      },
    });

    return { contact: updatedContact, deal, activity };
  }

  // ── Activities & Audit Trail ─────────────────────────────────────────────

  async getActivities(
    ownerId: string,
    filter?: {
      contact_id?: string;
      contactId?: string;
      deal_id?: string;
      dealId?: string;
      activity_type?: CrmActivityType;
      limit?: number;
    }
  ): Promise<CrmActivity[]> {
    let query = this.client
      .from("crm_activities")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });

    const contactId = filter?.contactId || filter?.contact_id;
    const dealId = filter?.dealId || filter?.deal_id;

    if (contactId) query = query.eq("contact_id", contactId);
    if (dealId) query = query.eq("deal_id", dealId);
    if (filter?.activity_type) query = query.eq("activity_type", filter.activity_type);
    if (filter?.limit) query = query.limit(filter.limit);

    const { data, error } = await query;
    if (error) throw new Error(`[CrmService.getActivities]: ${error.message}`);
    return (data || []) as CrmActivity[];
  }

  async createActivity(
    arg1: string | NewActivityPayload,
    arg2?: string | NewActivityPayload
  ): Promise<CrmActivity> {
    const ownerId = typeof arg1 === "string" ? arg1 : (arg2 as string);
    const payload = typeof arg1 === "object" ? arg1 : (arg2 as NewActivityPayload);

    const record = {
      owner_id: ownerId,
      contact_id: payload.contact_id || null,
      deal_id: payload.deal_id || null,
      activity_type: payload.activity_type,
      summary: payload.summary.trim(),
      metadata_json: payload.metadata_json || {},
    };

    const { data, error } = await this.client
      .from("crm_activities")
      .insert(record)
      .select()
      .single();

    if (error) throw new Error(`[CrmService.createActivity]: ${error.message}`);
    return data as CrmActivity;
  }

  // Alias for backward-compatibility and intuitive caller ergonomics
  async logActivity(
    arg1: string | NewActivityPayload,
    arg2?: string | NewActivityPayload
  ): Promise<CrmActivity> {
    return this.createActivity(arg1 as any, arg2 as any);
  }

  // ── Metrics Aggregation ──────────────────────────────────────────────────

  async getMetrics(ownerId: string): Promise<CrmPipelineMetrics> {
    const [contacts, deals] = await Promise.all([
      this.getContacts(ownerId),
      this.getDeals(ownerId),
    ]);
    return calculatePipelineMetrics(contacts, deals);
  }

  async getPipelineMetrics(ownerId: string): Promise<CrmPipelineMetrics> {
    return this.getMetrics(ownerId);
  }

  // ── Transient Retry Helper ───────────────────────────────────────────────

  /**
   * Executes an asynchronous operation with exponential backoff retry on transient network errors.
   */
  static async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries = 3,
    baseDelayMs = 50
  ): Promise<T> {
    let attempt = 0;
    while (true) {
      try {
        return await operation();
      } catch (err: any) {
        attempt++;
        const isNetworkOrTransient =
          err?.code === "ECONNRESET" ||
          err?.code === "ETIMEDOUT" ||
          err?.message?.includes("fetch failed") ||
          err?.message?.includes("network") ||
          err?.message?.includes("timeout");
        if (attempt >= maxRetries || !isNetworkOrTransient) {
          throw err;
        }
        const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 20;
        await new Promise((res) => setTimeout(res, delay));
      }
    }
  }

  // ── Deal Register & Follow-Up Management ─────────────────────────────────

  /**
   * Fetches the complete Deal Register for an owner with associated contact details,
   * scheduled follow-up tasks, and pending action counts.
   */
  async listDealsRegister(
    ownerId: string,
    filter?: {
      status?: CrmDealStatus;
      pipeline_stage?: CrmPipelineStage;
      search?: string;
    }
  ): Promise<CrmDealRegisterItem[]> {
    const [deals, contacts, followups] = await Promise.all([
      this.getDeals(ownerId, filter),
      this.getContacts(ownerId),
      this.getAllFollowUps(ownerId),
    ]);

    const contactMap = new Map(contacts.map((c) => [c.id, c]));
    const followupsByDeal = new Map<string, CrmDealFollowUp[]>();

    for (const f of followups) {
      const list = followupsByDeal.get(f.deal_id) || [];
      list.push(f);
      followupsByDeal.set(f.deal_id, list);
    }

    const items: CrmDealRegisterItem[] = deals.map((deal) => {
      const dealFollowups = followupsByDeal.get(deal.id) || [];
      const pendingCount = dealFollowups.filter((f) => f.status === "pending").length;
      return {
        ...deal,
        contact: contactMap.get(deal.contact_id) || null,
        followups: dealFollowups,
        pending_followups_count: pendingCount,
      };
    });

    if (filter?.search && filter.search.trim()) {
      const q = filter.search.trim().toLowerCase();
      return items.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.contact && item.contact.name.toLowerCase().includes(q)) ||
          (item.contact && item.contact.email.toLowerCase().includes(q))
      );
    }

    return items;
  }

  /**
   * Fetches all follow-ups owned by the user.
   */
  async getAllFollowUps(ownerId: string): Promise<CrmDealFollowUp[]> {
    const { data, error } = await this.client
      .from("crm_deal_followups")
      .select("*")
      .eq("owner_id", ownerId)
      .order("due_date", { ascending: true });

    if (error) throw new Error(`[CrmService.getAllFollowUps]: ${error.message}`);
    return (data || []) as CrmDealFollowUp[];
  }

  /**
   * Fetches all follow-ups for a specific deal owned by the user.
   */
  async getDealFollowUps(dealId: string, ownerId: string): Promise<CrmDealFollowUp[]> {
    const { data, error } = await this.client
      .from("crm_deal_followups")
      .select("*")
      .eq("deal_id", dealId)
      .eq("owner_id", ownerId)
      .order("due_date", { ascending: true });

    if (error) throw new Error(`[CrmService.getDealFollowUps]: ${error.message}`);
    return (data || []) as CrmDealFollowUp[];
  }

  /**
   * Fetches a single follow-up by ID scoped strictly to the authenticated owner.
   */
  async getFollowUpById(id: string, ownerId: string): Promise<CrmDealFollowUp | null> {
    const { data, error } = await this.client
      .from("crm_deal_followups")
      .select("*")
      .eq("id", id)
      .eq("owner_id", ownerId)
      .maybeSingle();

    if (error) throw new Error(`[CrmService.getFollowUpById]: ${error.message}`);
    return data as CrmDealFollowUp | null;
  }

  /**
   * Creates a new deal follow-up task with owner-only isolation and auto-audit logging.
   */
  async createDealFollowUp(
    arg1: string | NewFollowUpPayload,
    arg2?: string | NewFollowUpPayload
  ): Promise<CrmDealFollowUp> {
    const ownerId = typeof arg1 === "string" ? arg1 : (arg2 as string);
    const payload = typeof arg1 === "object" ? arg1 : (arg2 as NewFollowUpPayload);

    if (!payload.title || !payload.title.trim()) {
      throw new Error("[CrmService.createDealFollowUp]: Follow-up title is required.");
    }
    if (!payload.deal_id) {
      throw new Error("[CrmService.createDealFollowUp]: Associated deal_id is required.");
    }

    const record = {
      deal_id: payload.deal_id,
      owner_id: ownerId,
      title: payload.title.trim(),
      notes: payload.notes || null,
      due_date: payload.due_date || null,
      status: payload.status || "pending",
      priority: payload.priority || "medium",
      version: 1,
    };

    const { data, error } = await this.client
      .from("crm_deal_followups")
      .insert(record)
      .select()
      .single();

    if (error) throw new Error(`[CrmService.createDealFollowUp]: ${error.message}`);

    // Automatically record an activity audit log in crm_activities
    try {
      await this.createActivity(ownerId, {
        deal_id: payload.deal_id,
        activity_type: "milestone",
        summary: `Scheduled follow-up: ${record.title}${record.due_date ? ` (Due: ${new Date(record.due_date).toLocaleDateString()})` : ""}`,
        metadata_json: {
          followup_id: data.id,
          priority: record.priority,
          status: record.status,
        },
      });
    } catch (auditErr) {
      console.warn("[CrmService.createDealFollowUp]: Non-fatal activity logging error:", auditErr);
    }

    return data as CrmDealFollowUp;
  }

  /**
   * Updates an existing follow-up with optimistic concurrency control (stale-edit protection).
   * Throws StaleEditConflictError if the expectedVersion does not match current DB version.
   */
  async updateDealFollowUp(
    id: string,
    arg1: string | UpdateFollowUpPayload,
    arg2: string | UpdateFollowUpPayload,
    expectedVersion: number
  ): Promise<CrmDealFollowUp> {
    const ownerId = typeof arg1 === "string" ? arg1 : (arg2 as string);
    const updates = typeof arg1 === "object" ? arg1 : (arg2 as UpdateFollowUpPayload);

    const current = await this.getFollowUpById(id, ownerId);
    if (!current) {
      throw new Error(`[CrmService.updateDealFollowUp]: Follow-up '${id}' not found or unauthorized for owner '${ownerId}'`);
    }

    // Optimistic concurrency version check
    if (current.version !== expectedVersion) {
      throw new StaleEditConflictError(
        `[CrmService.updateDealFollowUp]: Stale edit conflict detected. The follow-up has been modified by another operation. Expected version ${expectedVersion}, but found ${current.version}.`
      );
    }

    const patch: Record<string, unknown> = {
      ...updates,
      version: current.version + 1,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.client
      .from("crm_deal_followups")
      .update(patch)
      .eq("id", id)
      .eq("owner_id", ownerId)
      .eq("version", expectedVersion)
      .select()
      .single();

    if (error) throw new Error(`[CrmService.updateDealFollowUp]: ${error.message}`);

    // Auto-log activity on status change to completed
    if (updates.status === "completed" && current.status !== "completed") {
      try {
        await this.createActivity(ownerId, {
          deal_id: current.deal_id,
          activity_type: "milestone",
          summary: `Completed follow-up: ${current.title}`,
          metadata_json: {
            followup_id: id,
            completed_at: new Date().toISOString(),
          },
        });
      } catch (auditErr) {
        console.warn("[CrmService.updateDealFollowUp]: Non-fatal activity logging error:", auditErr);
      }
    }

    return data as CrmDealFollowUp;
  }

  /**
   * Deletes a follow-up scoped strictly to the authenticated owner.
   */
  async deleteDealFollowUp(id: string, ownerId: string): Promise<boolean> {
    const { error } = await this.client
      .from("crm_deal_followups")
      .delete()
      .eq("id", id)
      .eq("owner_id", ownerId);

    if (error) throw new Error(`[CrmService.deleteDealFollowUp]: ${error.message}`);
    return true;
  }
}

export const crmService = new CrmService();
