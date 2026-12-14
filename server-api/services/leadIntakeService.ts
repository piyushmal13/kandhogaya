/**
 * IFXTrades — Campaign-neutral lead intake service (CRM v2, Phase 0)
 *
 * Single write path for every inbound lead: website forms, Meta/WhatsApp
 * relays, manual imports. Captures into `crm_intake` (unverified queue) and
 * mirrors a read-only projection into `leads` for the legacy register.
 *
 * It never creates a `crm_leads_contacts` row and never assigns an owner —
 * promotion into the pipeline is an explicit, authenticated action.
 */

import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

export type IntentTier = "hot" | "warm" | "cold";

export type LeadType =
  | "webinar"
  | "manual_10_pass"
  | "auditor"
  | "partner_ib"
  | "broker_pilot"
  | "external"
  | "newsletter"
  | "consultation"
  | "custom_algo"
  | "broker_business_inquiry";

export const LEAD_TYPES: readonly LeadType[] = [
  "webinar",
  "manual_10_pass",
  "auditor",
  "partner_ib",
  "broker_pilot",
  "external",
  "newsletter",
  "consultation",
  "custom_algo",
  "broker_business_inquiry",
];

export interface LeadCaptureInput {
  email: string;
  full_name?: string;
  name?: string;
  phone_or_telegram?: string;
  phone?: string;
  lead_type?: string;
  leadType?: string;
  segment?: string;
  source_channel?: string;
  channel?: string;
  campaign_slug?: string;
  campaign?: string;
  sponsor_id?: string;
  sponsor?: string;
  ref?: string;
  first_ref?: string;
  first_campaign?: string;
  landing_path?: string;
  tx_hash?: string;
  company?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface IntentAssessment {
  score: number;
  tier: IntentTier;
  reasons: string[];
}

export interface CaptureResult {
  ok: boolean;
  intake_id: string | null;
  persisted: boolean;
  deduped: boolean;
  intent: IntentAssessment;
  error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

export function normalizeLeadType(raw: unknown): LeadType {
  const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return (LEAD_TYPES as readonly string[]).includes(value) ? (value as LeadType) : "external";
}

export function segmentForLeadType(leadType: string): "trader" | "ib_partner" | "b2b_client" {
  if (leadType === "broker_pilot" || leadType === "broker_business_inquiry") return "b2b_client";
  if (leadType === "partner_ib") return "ib_partner";
  return "trader";
}

/**
 * Deterministic, explainable intent score. No randomness, no fabricated signal
 * counts: every point is attributable to a field the visitor actually submitted.
 */
export function scoreLeadIntent(input: {
  lead_type: string;
  has_contact_handle: boolean;
  has_company: boolean;
  has_brief: boolean;
  has_payment_proof: boolean;
  has_campaign: boolean;
  prior_submissions: number;
}): IntentAssessment {
  const reasons: string[] = [];
  let score = 10;

  switch (input.lead_type) {
    case "broker_pilot":
    case "broker_business_inquiry":
      score += 45;
      reasons.push("+45 B2B broker pilot inquiry");
      break;
    case "custom_algo":
      score += 40;
      reasons.push("+40 bespoke algorithm brief");
      break;
    case "partner_ib":
      score += 35;
      reasons.push("+35 IB partnership application");
      break;
    case "manual_10_pass":
      score += 30;
      reasons.push("+30 paid Tradebook pass interest");
      break;
    case "consultation":
      score += 25;
      reasons.push("+25 consultation request");
      break;
    case "auditor":
    case "webinar":
      score += 15;
      reasons.push("+15 auditor / webinar registration");
      break;
    default:
      reasons.push("+10 general inquiry");
  }

  if (input.has_payment_proof) {
    score += 25;
    reasons.push("+25 payment proof supplied");
  }
  if (input.has_contact_handle) {
    score += 10;
    reasons.push("+10 direct phone/Telegram handle");
  }
  if (input.has_company) {
    score += 10;
    reasons.push("+10 organization named");
  }
  if (input.has_brief) {
    score += 10;
    reasons.push("+10 detailed brief submitted");
  }
  if (input.has_campaign) {
    score += 5;
    reasons.push("+5 attributed campaign or sponsor");
  }
  if (input.prior_submissions > 0) {
    const repeatPoints = Math.min(15, input.prior_submissions * 5);
    score += repeatPoints;
    reasons.push(`+${repeatPoints} repeat visit (${input.prior_submissions} prior submission${input.prior_submissions === 1 ? "" : "s"})`);
  }

  const bounded = Math.max(0, Math.min(100, score));
  const tier: IntentTier = bounded >= 70 ? "hot" : bounded >= 40 ? "warm" : "cold";
  return { score: bounded, tier, reasons };
}

interface IntakeRow {
  id: string;
  submission_count: number | null;
  status: string | null;
}

/**
 * Capture a lead. Returns `ok: false` when nothing durable was written, so the
 * HTTP layer can answer honestly instead of faking success.
 */
export async function captureLead(input: LeadCaptureInput): Promise<CaptureResult> {
  const email = normalizeEmail(input.email);
  if (!email) {
    return {
      ok: false,
      intake_id: null,
      persisted: false,
      deduped: false,
      intent: { score: 0, tier: "cold", reasons: [] },
      error: "A valid email address is required.",
    };
  }

  const leadType = normalizeLeadType(input.lead_type ?? input.leadType);
  const segment: "trader" | "ib_partner" | "b2b_client" =
    input.segment === "trader" || input.segment === "ib_partner" || input.segment === "b2b_client"
      ? input.segment
      : segmentForLeadType(leadType);
  const fullName =
    (typeof input.full_name === "string" && input.full_name.trim()) ||
    (typeof input.name === "string" && input.name.trim()) ||
    email.split("@")[0];
  const phone = input.phone_or_telegram || input.phone || null;
  const sourceChannel = (input.source_channel || input.channel || "direct").toString().slice(0, 120);
  const campaignSlug = input.campaign_slug || input.campaign || null;
  const sponsorId = input.sponsor_id || input.sponsor || null;
  const refValue =
    (typeof input.ref === "string" && input.ref.trim()) ||
    (typeof input.metadata?.ref === "string" && input.metadata.ref.trim()) ||
    null;
  const firstRefValue =
    (typeof input.first_ref === "string" && input.first_ref.trim()) ||
    (typeof input.metadata?.first_ref === "string" && input.metadata.first_ref.trim()) ||
    null;
  const firstCampaignValue =
    (typeof input.first_campaign === "string" && input.first_campaign.trim()) ||
    (typeof input.metadata?.first_campaign === "string" && input.metadata.first_campaign.trim()) ||
    null;
  const landingPathValue =
    (typeof input.landing_path === "string" && input.landing_path.trim()) ||
    (typeof input.metadata?.landing_path === "string" && input.metadata.landing_path.trim()) ||
    null;
  const notes = typeof input.notes === "string" ? input.notes.slice(0, 4000) : "";
  const brief = notes.length >= 40 ? notes : "";

  let existing: IntakeRow | null = null;
  try {
    const { data, error } = await supabaseAdmin
      .from("crm_intake")
      .select("id, submission_count, status")
      .eq("email_normalized", email)
      .maybeSingle();
    if (error) throw new Error(error.message);
    existing = (data as IntakeRow | null) ?? null;
  } catch (err: any) {
    // A missing queue table must surface as a failure, not a silent 200.
    logger.error({ err: err?.message }, "[leadIntake] crm_intake lookup failed");
    return {
      ok: false,
      intake_id: null,
      persisted: false,
      deduped: false,
      intent: { score: 0, tier: "cold", reasons: [] },
      error: "Intake queue unavailable.",
    };
  }

  const intent = scoreLeadIntent({
    lead_type: leadType,
    has_contact_handle: Boolean(phone),
    has_company: Boolean(input.company && String(input.company).trim()),
    has_brief: Boolean(brief),
    has_payment_proof: Boolean(input.tx_hash),
    has_campaign: Boolean(campaignSlug || sponsorId),
    prior_submissions: existing?.submission_count ?? 0,
  });

  const metadata = {
    ...(input.metadata || {}),
    ref: refValue,
    campaign: campaignSlug,
    channel: sourceChannel,
    sponsor: sponsorId,
    first_ref: firstRefValue,
    first_campaign: firstCampaignValue,
    landing_path: landingPathValue,
    company: input.company || null,
    notes: notes || null,
    captured_at: new Date().toISOString(),
  } as Record<string, unknown>;

  const telemetryPatch: Record<string, unknown> = {};
  if (typeof metadata.visitor_id === "string" && metadata.visitor_id) telemetryPatch.visitor_id = metadata.visitor_id;
  if (typeof metadata.session_id === "string" && metadata.session_id) telemetryPatch.session_id = metadata.session_id;
  if (typeof metadata.ip === "string" && metadata.ip) telemetryPatch.last_ip = metadata.ip;
  if (typeof metadata.ip_hash === "string" && metadata.ip_hash) telemetryPatch.last_ip_hash = metadata.ip_hash;
  if (typeof metadata.country === "string" && metadata.country) telemetryPatch.last_country = metadata.country;
  if (typeof metadata.region === "string" && metadata.region) telemetryPatch.last_region = metadata.region;
  if (typeof metadata.city === "string" && metadata.city) telemetryPatch.last_city = metadata.city;
  if (typeof metadata.user_agent === "string" && metadata.user_agent) telemetryPatch.last_user_agent = metadata.user_agent;
  if (typeof metadata.path === "string" && metadata.path) telemetryPatch.last_seen_path = metadata.path;

  try {
    if (existing?.id) {
      const { error } = await supabaseAdmin
        .from("crm_intake")
        .update({
          full_name: fullName,
          phone_or_telegram: phone,
          lead_type: leadType,
          segment,
          source_channel: sourceChannel,
          campaign_slug: campaignSlug,
          sponsor_id: sponsorId,
          intent_score: intent.score,
          intent_tier: intent.tier,
          intent_reasons: intent.reasons,
          submission_count: (existing.submission_count ?? 1) + 1,
          last_seen_at: new Date().toISOString(),
          metadata_json: metadata,
          ...telemetryPatch,
          // A discarded visitor who comes back is new interest again.
          status: existing.status === "discarded" ? "new" : existing.status ?? "new",
        })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { data, error } = await supabaseAdmin
        .from("crm_intake")
        .insert([
          {
            email,
            full_name: fullName,
            phone_or_telegram: phone,
            lead_type: leadType,
            segment,
            source_channel: sourceChannel,
            campaign_slug: campaignSlug,
            sponsor_id: sponsorId,
            intent_score: intent.score,
            intent_tier: intent.tier,
            intent_reasons: intent.reasons,
            status: "new",
            submission_count: 1,
            first_seen_at: new Date().toISOString(),
            last_seen_at: new Date().toISOString(),
            metadata_json: metadata,
            ...telemetryPatch,
          },
        ])
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      existing = { id: data.id, submission_count: 1, status: "new" };
    }
  } catch (err: any) {
    logger.error({ err: err?.message }, "[leadIntake] crm_intake write failed");
    return {
      ok: false,
      intake_id: null,
      persisted: false,
      deduped: Boolean(existing?.id),
      intent,
      error: "Intake queue write failed.",
    };
  }

  const intakeId = existing?.id ?? null;

  if (intakeId) {
    // Append-only capture history. Best effort: the lead itself is already safe.
    try {
      await supabaseAdmin.from("crm_intake_events").insert([
        {
          intake_id: intakeId,
          event_type: "submitted",
          payload: {
            lead_type: leadType,
            source_channel: sourceChannel,
            campaign_slug: campaignSlug,
            sponsor_id: sponsorId,
            intent_score: intent.score,
            intent_tier: intent.tier,
            reasons: intent.reasons,
            notes: notes || null,
          },
        },
      ]);
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[leadIntake] intake event append skipped");
    }

    // Legacy projection for the existing Leads Register / CSV export.
    try {
      await supabaseAdmin.from("leads").insert([
        {
          full_name: fullName,
          email,
          telegram_or_phone: phone,
          phone,
          lead_type: leadType,
          source_channel: sourceChannel,
          campaign_slug: campaignSlug,
          sponsor_id: sponsorId,
          tx_hash: input.tx_hash || null,
          message: notes || null,
          metadata,
          status: "new",
          last_action_at: new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[leadIntake] legacy leads projection skipped");
    }
  }

  return { ok: true, intake_id: intakeId, persisted: true, deduped: Boolean(existing?.submission_count && existing.submission_count > 1), intent };
}
