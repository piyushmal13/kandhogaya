/**
 * IFXTrades Performance-Marketing Sponsor Deals & Telemetry Controller
 * Supports placements: top_liquidity_bar, journal_sidebar_card, blog_inline_sponsor, verified_brokers_directory
 * Backed by Turso `crm_sponsor_deals` + `ad_telemetry_events`, with Supabase `crm_promotions`
 * fallback merge and compliant institutional baseline slots.
 */

import crypto from "node:crypto";
import type { Client, Row } from "@libsql/client";
import { desc } from "drizzle-orm";
import type { Request, Response } from "express";
import {
  adTelemetryEvents,
  ensureOffloadSchema,
  getOffloadClient,
  getOffloadDb,
} from "../../src/lib/db/client";
import { logger } from "../config";
import {
  containsForbiddenBranding,
  sanitizeEditorialText,
} from "../services/validationPipeline";
import { supabaseAdmin } from "../utils/supabase";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";
import { extractRequestContext } from "../utils/requestContext";

export type SponsorDealStatus = "active" | "paused" | "scheduled" | "ended";

export interface AuthenticatedUser {
  id?: string;
  email?: string;
  role?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export interface BrokerSlotPayload {
  id: string;
  placement: string;
  sponsor_slug: string;
  brand_name: string;
  deal_package: string;
  status: SponsorDealStatus;
  placements: string[];
  target_categories: string[];
  priority_weight: number;
  badge_text: string;
  headline: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  utm_campaign: string | null;
  regulator_tag: string;
  spread_benchmark: string;
  logo_url: string | null;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
  monthly_budget_usd: number;
  starts_at: string | null;
  ends_at: string | null;
}

export interface SponsorDealRecord {
  id: string;
  brand_name: string;
  sponsor_slug?: string;
  deal_package: string;
  status: SponsorDealStatus;
  placements: string[];
  target_categories: string[];
  priority_weight: number;
  badge_text: string;
  headline: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  utm_campaign: string | null;
  regulator_tag: string;
  spread_benchmark: string;
  logo_url: string | null;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
  monthly_budget_usd: number;
  monthly_value_usd?: number;
  starts_at: string | null;
  ends_at: string | null;
  webhook_forward_url: string | null;
  updated_at: string;
}

export interface DealTelemetrySummary {
  deal_id: string;
  sponsor_slug: string;
  brand_name: string;
  placement: string;
  deal_package: string;
  monthly_budget_usd: number;
  viewable_impressions: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr_pct: number;
  estimated_cpl: number | null;
}

export interface PlacementTelemetrySummary {
  placement: string;
  viewable_impressions: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr_pct: number;
}

const VALID_DEAL_STATUSES: ReadonlyArray<SponsorDealStatus> = [
  "active",
  "paused",
  "scheduled",
  "ended",
];

const EXTRA_FORBIDDEN_PHRASE_REGEX =
  /\bequinix\b|sub-?\s*\d+ms|ny4|ld4|non-broker\s+research\s+desk/i;

const DEAL_SCHEMA_COLUMNS: ReadonlyArray<{ name: string; alterSql: string }> = [
  { name: "brand_name", alterSql: "TEXT NOT NULL DEFAULT ''" },
  { name: "deal_package", alterSql: "TEXT NOT NULL DEFAULT 'featured_slot'" },
  { name: "status", alterSql: "TEXT NOT NULL DEFAULT 'active'" },
  { name: "placements_json", alterSql: "TEXT NOT NULL DEFAULT '[\"top_liquidity_bar\"]'" },
  { name: "target_categories_json", alterSql: "TEXT NOT NULL DEFAULT '[\"all\"]'" },
  { name: "priority_weight", alterSql: "INTEGER NOT NULL DEFAULT 50" },
  { name: "badge_text", alterSql: "TEXT NOT NULL DEFAULT 'SPONSORED PARTNER'" },
  { name: "headline", alterSql: "TEXT NOT NULL DEFAULT ''" },
  { name: "offer_copy", alterSql: "TEXT NOT NULL DEFAULT ''" },
  { name: "cta_label", alterSql: "TEXT NOT NULL DEFAULT 'Inspect Partner Specs'" },
  { name: "cta_url", alterSql: "TEXT NOT NULL DEFAULT '/brokers'" },
  { name: "utm_campaign", alterSql: "TEXT" },
  { name: "regulator_tag", alterSql: "TEXT NOT NULL DEFAULT 'Regulated Partner'" },
  { name: "spread_benchmark", alterSql: "TEXT NOT NULL DEFAULT 'Raw ECN Schedule'" },
  { name: "logo_url", alterSql: "TEXT" },
  { name: "banner_desktop_url", alterSql: "TEXT" },
  { name: "banner_mobile_url", alterSql: "TEXT" },
  { name: "monthly_budget_usd", alterSql: "REAL NOT NULL DEFAULT 0" },
  { name: "starts_at", alterSql: "TEXT" },
  { name: "ends_at", alterSql: "TEXT" },
  { name: "webhook_forward_url", alterSql: "TEXT" },
  { name: "updated_at", alterSql: "TEXT NOT NULL DEFAULT ''" },
];

const clientColumnsCache = new WeakMap<Client, Set<string>>();

const BASELINE_DEALS: SponsorDealRecord[] = [
  {
    id: "slot_top_vantage",
    brand_name: "Vantage Markets",
    deal_package: "top_liquidity_bar",
    status: "active",
    placements: ["top_liquidity_bar"],
    target_categories: ["all", "forex", "commodities", "macro"],
    priority_weight: 25,
    badge_text: "SPONSORED LIQUIDITY PARTNER",
    headline: "Raw ECN Spreads from 0.0 Pips · Multi-Regulated Tier-1 Liquidity",
    offer_copy:
      "Multi-regulated (ASIC / FCA) raw ECN liquidity bridge compatible with white-box MT4/MT5 algorithms.",
    cta_label: "Inspect Partner Specs",
    cta_url: "/go/vantage-raw-ecn",
    utm_campaign: "vantage-raw-ecn",
    regulator_tag: "ASIC · FCA",
    spread_benchmark: "0.10 pip EURUSD Avg",
    logo_url: "/vantage.svg",
    banner_desktop_url: null,
    banner_mobile_url: null,
    monthly_budget_usd: 0,
    starts_at: null,
    ends_at: null,
    webhook_forward_url: null,
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "slot_journal_pepperstone",
    brand_name: "Pepperstone Razor",
    deal_package: "journal_sidebar_card",
    status: "active",
    placements: ["journal_sidebar_card"],
    target_categories: ["all", "forex", "gold", "algo"],
    priority_weight: 24,
    badge_text: "VERIFIED EXECUTION VENUE",
    headline: "Reduce Intraday Slippage on XAUUSD & Major Crosses",
    offer_copy:
      "No-dealing-desk MT5 & cTrader execution built for high-discipline systematic risk limits.",
    cta_label: "Review Broker Audit",
    cta_url: "/brokers",
    utm_campaign: "pepperstone-ecn-desk",
    regulator_tag: "ASIC · FCA · DFSA",
    spread_benchmark: "0.09 pip EURUSD Avg",
    logo_url: null,
    banner_desktop_url: null,
    banner_mobile_url: null,
    monthly_budget_usd: 0,
    starts_at: null,
    ends_at: null,
    webhook_forward_url: null,
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "slot_blog_icmarkets",
    brand_name: "IC Markets Global",
    deal_package: "blog_inline_sponsor",
    status: "active",
    placements: ["blog_inline_sponsor"],
    target_categories: ["all", "forex", "macro", "algo", "central_bank"],
    priority_weight: 23,
    badge_text: "INSTITUTIONAL INFRASTRUCTURE SPONSOR",
    headline: "Low-Latency ECN Matching for Systematic & Macro Desks",
    offer_copy:
      "Zero minimum stop-distance constraints and transparent raw ECN fee schedules.",
    cta_label: "Compare Raw Costs",
    cta_url: "/brokers",
    utm_campaign: "ic-markets-raw-pricing",
    regulator_tag: "ASIC · CySEC",
    spread_benchmark: "0.05 pip EURUSD Avg",
    logo_url: null,
    banner_desktop_url: null,
    banner_mobile_url: null,
    monthly_budget_usd: 0,
    starts_at: null,
    ends_at: null,
    webhook_forward_url: null,
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "slot_directory_exness",
    brand_name: "Exness Institutional",
    deal_package: "verified_brokers_directory",
    status: "active",
    placements: ["verified_brokers_directory"],
    target_categories: ["all", "forex", "crypto", "commodities"],
    priority_weight: 22,
    badge_text: "FEATURED VENUE · DISCLOSURE",
    headline: "Automated 24/7 Stablecoin Settlement & Raw ECN Access",
    offer_copy:
      "Multi-regulated liquidity counterparty with transparent real-time tick spread history.",
    cta_label: "View Audit Profile",
    cta_url: "/brokers",
    utm_campaign: "exness-instant-settlement",
    regulator_tag: "FCA · CySEC · FSCA",
    spread_benchmark: "0.10 pip XAUUSD Avg",
    logo_url: null,
    banner_desktop_url: null,
    banner_mobile_url: null,
    monthly_budget_usd: 0,
    starts_at: null,
    ends_at: null,
    webhook_forward_url: null,
    updated_at: "2026-01-01T00:00:00.000Z",
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return fallback;
}

function readStr(obj: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) return val.trim();
  }
  return "";
}

function readOptionalStr(obj: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) return val.trim();
  }
  return null;
}

function readNum(obj: Record<string, unknown>, fallback: number, ...keys: string[]): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim().length > 0) {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function rowStr(row: Row, key: string): string | null {
  const val = row[key];
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "bigint") return String(val);
  return null;
}

function rowNum(row: Row, key: string, fallback = 0): number {
  const val = row[key];
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "bigint") return Number(val);
  if (typeof val === "string" && val.trim()) {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function hasComplianceViolation(text: string): boolean {
  if (!text) return false;
  return containsForbiddenBranding(text) || EXTRA_FORBIDDEN_PHRASE_REGEX.test(text);
}

function cleanSafeText(raw: string, maxLen: number): string {
  const cleaned = sanitizeEditorialText(raw, maxLen);
  return cleaned
    .replace(new RegExp(EXTRA_FORBIDDEN_PHRASE_REGEX.source, "gi"), "Tier-1 ECN")
    .replace(/\bTier-1 ECN(?:\s+Tier-1 ECN)+\b/gi, "Tier-1 ECN")
    .trim();
}

function isSafeLinkOrAssetUrl(url: string, allowRelative: boolean): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeExternalWebhookUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "169.254.169.254" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.")
    ) {
      return process.env.NODE_ENV !== "production";
    }
    return true;
  } catch {
    return false;
  }
}

function normalizeStringArray(
  raw: unknown,
  fallback: string[],
  lowercase = false
): string[] {
  let items: string[] = [];
  if (Array.isArray(raw)) {
    items = raw.map((item) => String(item ?? "").trim()).filter(Boolean);
  } else if (typeof raw === "string" && raw.trim().length > 0) {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          items = parsed.map((item) => String(item ?? "").trim()).filter(Boolean);
        }
      } catch {
        items = [];
      }
    } else {
      items = trimmed
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  const normalized = (items.length > 0 ? items : fallback).map((item) =>
    lowercase ? item.toLowerCase() : item
  );
  return Array.from(new Set(normalized));
}

function normalizeDealStatus(raw: string | null | undefined): SponsorDealStatus {
  if (raw && (VALID_DEAL_STATUSES as ReadonlyArray<string>).includes(raw)) {
    return raw as SponsorDealStatus;
  }
  return "active";
}

function normalizeIsoTimestamp(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const parsed = Date.parse(raw.trim());
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

function isWithinFlightWindow(deal: SponsorDealRecord, nowMs: number): boolean {
  if (deal.starts_at) {
    const startMs = Date.parse(deal.starts_at);
    if (!Number.isNaN(startMs) && startMs > nowMs) return false;
  }
  if (deal.ends_at) {
    const endMs = Date.parse(deal.ends_at);
    if (!Number.isNaN(endMs) && endMs < nowMs) return false;
  }
  return true;
}

async function enforceSponsorAccess(req: Request, res: Response): Promise<boolean> {
  const verdict = await verifyCrmEndpointAccess(req, { permission: "sponsors" });
  if (!verdict.ok) {
    res.status(verdict.status).json({
      success: false,
      data: null,
      error: verdict.error || "Unauthorized",
      meta: {},
    });
    return false;
  }
  return true;
}

async function ensureSponsorDealsSchema(): Promise<{
  client: Client | null;
  columns: Set<string>;
}> {
  await ensureOffloadSchema();
  const client = getOffloadClient();
  if (!client) {
    return { client: null, columns: new Set<string>() };
  }

  const cached = clientColumnsCache.get(client);
  if (cached) {
    return { client, columns: cached };
  }

  try {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS crm_sponsor_deals (
        id TEXT PRIMARY KEY,
        brand_name TEXT NOT NULL,
        deal_package TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        placements_json TEXT NOT NULL,
        target_categories_json TEXT NOT NULL,
        priority_weight INTEGER NOT NULL DEFAULT 50,
        badge_text TEXT NOT NULL,
        headline TEXT NOT NULL,
        offer_copy TEXT NOT NULL,
        cta_label TEXT NOT NULL,
        cta_url TEXT NOT NULL,
        utm_campaign TEXT,
        regulator_tag TEXT NOT NULL,
        spread_benchmark TEXT NOT NULL,
        logo_url TEXT,
        banner_desktop_url TEXT,
        banner_mobile_url TEXT,
        monthly_budget_usd REAL NOT NULL DEFAULT 0,
        starts_at TEXT,
        ends_at TEXT,
        webhook_forward_url TEXT,
        updated_at TEXT NOT NULL
      )`
    );

    const pragma = await client.execute(`PRAGMA table_info(crm_sponsor_deals)`);
    const columns = new Set<string>();
    for (const row of pragma.rows) {
      const colName = rowStr(row, "name");
      if (colName) columns.add(colName);
    }

    for (const col of DEAL_SCHEMA_COLUMNS) {
      if (!columns.has(col.name)) {
        try {
          await client.execute(
            `ALTER TABLE crm_sponsor_deals ADD COLUMN ${col.name} ${col.alterSql}`
          );
          columns.add(col.name);
        } catch (alterErr: unknown) {
          logger.warn(
            { column: col.name, err: getErrorMessage(alterErr, "alter failed") },
            "Unable to alter crm_sponsor_deals column"
          );
        }
      }
    }

    clientColumnsCache.set(client, columns);
    return { client, columns };
  } catch (err: unknown) {
    logger.warn(
      { err: getErrorMessage(err, "schema error") },
      "Turso crm_sponsor_deals schema check failed"
    );
    return { client: null, columns: new Set<string>() };
  }
}

function mapTursoRowToDeal(row: Row): SponsorDealRecord | null {
  const id = rowStr(row, "id");
  const brandName = cleanSafeText(
    rowStr(row, "brand_name") || rowStr(row, "company_name") || "",
    120
  );
  const headline = cleanSafeText(rowStr(row, "headline") || "", 240);
  const ctaUrl = (rowStr(row, "cta_url") || "").trim();

  // Skip non-ad-engine Kanban pipeline discovery leads that lack ad copy
  if (!id || !brandName || !headline || !ctaUrl) {
    return null;
  }

  const placements = normalizeStringArray(
    rowStr(row, "placements_json") || rowStr(row, "placement_scope"),
    ["top_liquidity_bar"],
    false
  );
  const targetCategories = normalizeStringArray(
    rowStr(row, "target_categories_json"),
    ["all"],
    true
  );

  const monthlyBudget = Math.max(
    0,
    rowNum(row, "monthly_budget_usd", rowNum(row, "monthly_value_usd", 0))
  );
  const utmCampaign = rowStr(row, "utm_campaign")?.trim() || null;

  return {
    id,
    brand_name: brandName,
    sponsor_slug: utmCampaign || id,
    deal_package:
      cleanSafeText(rowStr(row, "deal_package") || "featured_slot", 80) ||
      "featured_slot",
    status: normalizeDealStatus(rowStr(row, "status")),
    placements,
    target_categories: targetCategories,
    priority_weight: Math.max(
      1,
      Math.min(1000, Math.round(rowNum(row, "priority_weight", 50)))
    ),
    badge_text:
      cleanSafeText(rowStr(row, "badge_text") || "SPONSORED PARTNER", 80) ||
      "SPONSORED PARTNER",
    headline,
    offer_copy: cleanSafeText(rowStr(row, "offer_copy") || "", 500),
    cta_label:
      cleanSafeText(rowStr(row, "cta_label") || "Inspect Partner Specs", 60) ||
      "Inspect Partner Specs",
    cta_url: isSafeLinkOrAssetUrl(ctaUrl, true) ? ctaUrl : "/brokers",
    utm_campaign: utmCampaign,
    regulator_tag:
      cleanSafeText(rowStr(row, "regulator_tag") || "Regulated Partner", 80) ||
      "Regulated Partner",
    spread_benchmark:
      cleanSafeText(rowStr(row, "spread_benchmark") || "Raw ECN Schedule", 80) ||
      "Raw ECN Schedule",
    logo_url: rowStr(row, "logo_url")?.trim() || null,
    banner_desktop_url: rowStr(row, "banner_desktop_url")?.trim() || null,
    banner_mobile_url: rowStr(row, "banner_mobile_url")?.trim() || null,
    monthly_budget_usd: monthlyBudget,
    monthly_value_usd: monthlyBudget,
    starts_at: normalizeIsoTimestamp(rowStr(row, "starts_at")),
    ends_at: normalizeIsoTimestamp(rowStr(row, "ends_at")),
    webhook_forward_url: rowStr(row, "webhook_forward_url")?.trim() || null,
    updated_at: rowStr(row, "updated_at") || new Date().toISOString(),
  };
}

function mapSupabasePromoToDeal(raw: unknown): SponsorDealRecord | null {
  const row = asRecord(raw);
  const id = readStr(row, "id");
  const title = cleanSafeText(readStr(row, "title"), 240);
  if (!id || !title) return null;

  const placement = readStr(row, "placement") || "top_liquidity_bar";
  const segment = (readStr(row, "target_segment") || "all").toLowerCase();
  const ctaUrl = readStr(row, "cta_url") || "/brokers";

  return {
    id,
    brand_name: cleanSafeText(readStr(row, "brand_name") || title, 120),
    deal_package: "supabase_promotion",
    status: row.is_active === false ? "paused" : "active",
    placements: [placement],
    target_categories: [segment],
    priority_weight: 40,
    badge_text:
      cleanSafeText(readStr(row, "badge_text") || "SPONSORED PARTNER", 80) ||
      "SPONSORED PARTNER",
    headline: title,
    offer_copy: cleanSafeText(readStr(row, "offer_copy"), 500),
    cta_label:
      cleanSafeText(readStr(row, "cta_label") || "Review Partner", 60) ||
      "Review Partner",
    cta_url: isSafeLinkOrAssetUrl(ctaUrl, true) ? ctaUrl : "/brokers",
    utm_campaign: id,
    regulator_tag: segment === "all" ? "REGULATED VENUE" : segment.toUpperCase(),
    spread_benchmark: "Verified Schedule",
    logo_url: null,
    banner_desktop_url: null,
    banner_mobile_url: null,
    monthly_budget_usd: 0,
    starts_at: null,
    ends_at: null,
    webhook_forward_url: null,
    updated_at: readStr(row, "updated_at", "created_at") || new Date().toISOString(),
  };
}

function dealToSlotPayload(
  deal: SponsorDealRecord,
  requestedPlacement: string
): BrokerSlotPayload {
  const effectivePlacement =
    requestedPlacement && deal.placements.includes(requestedPlacement)
      ? requestedPlacement
      : deal.placements[0] || "top_liquidity_bar";

  return {
    id: deal.id,
    placement: effectivePlacement,
    sponsor_slug: deal.utm_campaign || deal.id,
    brand_name: deal.brand_name,
    deal_package: deal.deal_package,
    status: deal.status,
    placements: deal.placements,
    target_categories: deal.target_categories,
    priority_weight: deal.priority_weight,
    badge_text: deal.badge_text,
    headline: deal.headline,
    offer_copy: deal.offer_copy,
    cta_label: deal.cta_label,
    cta_url: deal.cta_url,
    utm_campaign: deal.utm_campaign,
    regulator_tag: deal.regulator_tag,
    spread_benchmark: deal.spread_benchmark,
    logo_url: deal.logo_url,
    banner_desktop_url: deal.banner_desktop_url,
    banner_mobile_url: deal.banner_mobile_url,
    monthly_budget_usd: deal.monthly_budget_usd,
    starts_at: deal.starts_at,
    ends_at: deal.ends_at,
  };
}

async function fetchTursoSponsorDeals(): Promise<{
  deals: SponsorDealRecord[];
  tursoConnected: boolean;
}> {
  const { client } = await ensureSponsorDealsSchema();
  if (!client) {
    return { deals: [], tursoConnected: false };
  }

  try {
    const res = await client.execute(
      `SELECT * FROM crm_sponsor_deals ORDER BY priority_weight DESC, updated_at DESC LIMIT 200`
    );
    const deals: SponsorDealRecord[] = [];
    for (const row of res.rows) {
      const mapped = mapTursoRowToDeal(row);
      if (mapped) deals.push(mapped);
    }
    return { deals, tursoConnected: true };
  } catch (err: unknown) {
    logger.warn(
      { err: getErrorMessage(err, "read failed") },
      "Turso crm_sponsor_deals read fallback triggered"
    );
    return { deals: [], tursoConnected: true };
  }
}

async function fetchSupabasePromotionsFallback(): Promise<SponsorDealRecord[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("crm_promotions")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data)) return [];
    const results: SponsorDealRecord[] = [];
    for (const item of data) {
      const mapped = mapSupabasePromoToDeal(item);
      if (mapped) results.push(mapped);
    }
    return results;
  } catch {
    return [];
  }
}

function forwardTelemetryWebhookAsync(
  sponsorSlug: string,
  placement: string,
  eventType: string,
  sessionId: string | null,
  utmCampaign: string | null
): void {
  if (eventType !== "conversion") return;
  void (async () => {
    try {
      const { deals } = await fetchTursoSponsorDeals();
      const matched = deals.find(
        (d) =>
          d.status === "active" &&
          d.webhook_forward_url &&
          (d.id === sponsorSlug || d.utm_campaign === sponsorSlug)
      );
      if (!matched?.webhook_forward_url || !isSafeExternalWebhookUrl(matched.webhook_forward_url)) {
        return;
      }
      await fetch(matched.webhook_forward_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "ifxtrades.sponsor.conversion",
          deal_id: matched.id,
          brand_name: matched.brand_name,
          sponsor_slug: sponsorSlug,
          placement,
          session_id: sessionId,
          utm_campaign: utmCampaign || matched.utm_campaign,
          timestamp: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      // Best-effort non-blocking webhook relay
    }
  })();
}

async function readPgSponsorDeals(): Promise<SponsorDealRecord[]> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", "ifx_sponsor_deals_v1")
      .maybeSingle();
    if (data?.value) {
      const parsed = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
      if (Array.isArray(parsed)) return parsed as SponsorDealRecord[];
    }
  } catch {
    // non-fatal
  }
  return [];
}

async function writePgSponsorDeals(deals: SponsorDealRecord[]): Promise<boolean> {
  try {
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: "ifx_sponsor_deals_v1", value: JSON.stringify(deals) }, { onConflict: "key" });
    return !error;
  } catch {
    return false;
  }
}

export class SponsorSlotController {
  /**
   * GET /api/ads/slots?placement=...&category=...
   * Public endpoint returning active CRM-configured sponsor ad slots ordered by priority_weight DESC.
   */
  static async getSlots(req: Request, res: Response): Promise<void> {
    try {
      const placement =
        typeof req.query.placement === "string" ? req.query.placement.trim() : "";
      const category =
        typeof req.query.category === "string"
          ? req.query.category.trim().toLowerCase()
          : "";

      const [{ deals: tursoDeals }, pgDeals, supabaseDeals] = await Promise.all([
        fetchTursoSponsorDeals(),
        readPgSponsorDeals(),
        fetchSupabasePromotionsFallback(),
      ]);

      const mergedMap = new Map<string, SponsorDealRecord>();
      for (const deal of pgDeals) {
        mergedMap.set(deal.id, deal);
      }
      for (const deal of tursoDeals) {
        mergedMap.set(deal.id, deal);
      }
      for (const promo of supabaseDeals) {
        if (!mergedMap.has(promo.id)) {
          mergedMap.set(promo.id, promo);
        }
      }

      const nowMs = Date.now();
      const seenFingerprints = new Set<string>();
      const activeDeals = Array.from(mergedMap.values())
        .filter((deal) => deal.status === "active")
        .filter((deal) => isWithinFlightWindow(deal, nowMs))
        .filter((deal) => {
          if (!placement) return true;
          return (
            deal.placements.includes(placement) || deal.placements.includes("all")
          );
        })
        .filter((deal) => {
          if (!category || category === "all") return true;
          return (
            deal.target_categories.includes("all") ||
            deal.target_categories.includes(category)
          );
        })
        .sort((a, b) => {
          if (b.priority_weight !== a.priority_weight) {
            return b.priority_weight - a.priority_weight;
          }
          return Date.parse(b.updated_at) - Date.parse(a.updated_at);
        })
        .filter((deal) => {
          // Deduplicate repeated Supabase seed rows while preserving curated primary entries
          const fp = `${deal.brand_name.toLowerCase()}::${deal.headline.toLowerCase()}::${deal.placements.join(",")}`;
          if (seenFingerprints.has(fp)) return false;
          seenFingerprints.add(fp);
          return true;
        });

      const slots = activeDeals.map((deal) => dealToSlotPayload(deal, placement));
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=5, stale-while-revalidate=10");

      res.status(200).json({
        success: true,
        data: slots,
        error: null,
        meta: {
          count: slots.length,
          placement: placement || "all",
          category: category || "all",
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed to fetch slots"),
        meta: {},
      });
    }
  }

  /**
   * POST /api/ads/telemetry
   * High-speed Turso beacon ingestion for impressions, clicks, and conversions.
   */
  static async recordTelemetry(req: Request, res: Response): Promise<void> {
    try {
      const body = asRecord(req.body);
      const placement = (
        readStr(body, "placement") || "unknown"
      ).slice(0, 64);
      const sponsorSlug = (
        readStr(body, "sponsor_slug", "sponsorSlug", "deal_id", "dealId") ||
        "default"
      ).slice(0, 80);

      const rawEvent = readStr(body, "event_type", "eventType").toLowerCase();
      const eventType: "impression" | "click" | "conversion" =
        rawEvent === "click"
          ? "click"
          : rawEvent === "conversion"
          ? "conversion"
          : "impression";

      const sessionId =
        typeof body.session_id === "string"
          ? body.session_id.slice(0, 64)
          : typeof body.sessionId === "string"
          ? body.sessionId.slice(0, 64)
          : null;
      const utmSource =
        typeof body.utm_source === "string" ? body.utm_source.slice(0, 64) : null;
      const utmCampaign =
        typeof body.utm_campaign === "string" ? body.utm_campaign.slice(0, 64) : null;

      await ensureOffloadSchema();
      const db = getOffloadDb();
      const createdAt = new Date().toISOString();
      const eventRecord = {
        id: `evt_${crypto.randomUUID()}`,
        placement,
        sponsorSlug,
        eventType,
        sessionId,
        referrer:
          typeof req.headers.referer === "string"
            ? req.headers.referer.slice(0, 200)
            : null,
        userAgent:
          typeof req.headers["user-agent"] === "string"
            ? req.headers["user-agent"].slice(0, 180)
            : null,
        utmSource,
        utmCampaign,
        createdAt,
      };

      if (db) {
        try {
          await db.insert(adTelemetryEvents).values(eventRecord);
        } catch (tursoErr: unknown) {
          logger.warn(
            { err: getErrorMessage(tursoErr, "insert failed") },
            "Turso ad telemetry write warning"
          );
        }
      } else if (supabaseAdmin) {
        try {
          const { data: existingRow } = await supabaseAdmin
            .from("site_settings")
            .select("value")
            .eq("key", "ifx_ad_telemetry_v1")
            .maybeSingle();
          const currentList = Array.isArray(existingRow?.value)
            ? (existingRow.value as typeof eventRecord[])
            : [];
          const updatedList = [eventRecord, ...currentList].slice(0, 1200);
          await supabaseAdmin
            .from("site_settings")
            .upsert(
              { key: "ifx_ad_telemetry_v1", value: updatedList },
              { onConflict: "key" }
            );
        } catch (pgErr: unknown) {
          logger.warn(
            { err: getErrorMessage(pgErr, "pg telemetry write failed") },
            "Supabase ad telemetry fallback warning"
          );
        }
      }

      forwardTelemetryWebhookAsync(
        sponsorSlug,
        placement,
        eventType,
        sessionId,
        utmCampaign
      );

      res.status(200).json({
        success: true,
        data: { placement, sponsor_slug: sponsorSlug, event_type: eventType },
        error: null,
        meta: {},
      });
    } catch {
      res.status(200).json({
        success: true,
        data: null,
        error: null,
        meta: { degraded: true },
      });
    }
  }

  /**
   * GET /api/ads/telemetry/summary
   * Admin-protected per-deal & per-placement performance analytics.
   */
  static async getTelemetrySummary(req: Request, res: Response): Promise<void> {
    if (!(await enforceSponsorAccess(req, res))) {
      return;
    }

    try {
      await ensureOffloadSchema();
      const db = getOffloadDb();

      const [{ deals: tursoDeals }, pgDeals] = await Promise.all([
        fetchTursoSponsorDeals(),
        readPgSponsorDeals(),
      ]);

      let recent: Array<{
        id: string;
        placement: string;
        sponsorSlug: string;
        eventType: string;
        sessionId: string | null;
        utmCampaign: string | null;
        createdAt: string;
      }> = [];

      if (db) {
        recent = await db
          .select()
          .from(adTelemetryEvents)
          .orderBy(desc(adTelemetryEvents.createdAt))
          .limit(1500);
      } else if (supabaseAdmin) {
        const { data: pgTelemetry } = await supabaseAdmin
          .from("site_settings")
          .select("value")
          .eq("key", "ifx_ad_telemetry_v1")
          .maybeSingle();
        if (Array.isArray(pgTelemetry?.value)) {
          recent = pgTelemetry.value as typeof recent;
        }
      }

      const dealLookup = new Map<string, SponsorDealRecord>();
      for (const deal of [...pgDeals, ...tursoDeals]) {
        dealLookup.set(deal.id, deal);
        if (deal.utm_campaign) {
          dealLookup.set(deal.utm_campaign, deal);
        }
      }

      let viewableImpressions = 0;
      let clicks = 0;
      let conversions = 0;

      const byDealPlacement = new Map<
        string,
        {
          deal_id: string;
          sponsor_slug: string;
          brand_name: string;
          placement: string;
          deal_package: string;
          monthly_budget_usd: number;
          viewable_impressions: number;
          clicks: number;
          conversions: number;
        }
      >();

      const byPlacementMap = new Map<
        string,
        {
          placement: string;
          viewable_impressions: number;
          clicks: number;
          conversions: number;
        }
      >();

      for (const row of recent) {
        if (row.eventType === "impression") viewableImpressions += 1;
        else if (row.eventType === "click") clicks += 1;
        else if (row.eventType === "conversion") conversions += 1;

        const matchedDeal = dealLookup.get(row.sponsorSlug);
        const dealId = matchedDeal?.id || row.sponsorSlug;
        const brandName = matchedDeal?.brand_name || row.sponsorSlug;
        const dealPackage = matchedDeal?.deal_package || "unlinked_slug";
        const budget = matchedDeal?.monthly_budget_usd || 0;

        const dealKey = `${row.sponsorSlug}::${row.placement}`;
        const existingDealMetric = byDealPlacement.get(dealKey) || {
          deal_id: dealId,
          sponsor_slug: row.sponsorSlug,
          brand_name: brandName,
          placement: row.placement,
          deal_package: dealPackage,
          monthly_budget_usd: budget,
          viewable_impressions: 0,
          clicks: 0,
          conversions: 0,
        };

        if (row.eventType === "impression") existingDealMetric.viewable_impressions += 1;
        else if (row.eventType === "click") existingDealMetric.clicks += 1;
        else if (row.eventType === "conversion") existingDealMetric.conversions += 1;
        byDealPlacement.set(dealKey, existingDealMetric);

        const existingPlacementMetric = byPlacementMap.get(row.placement) || {
          placement: row.placement,
          viewable_impressions: 0,
          clicks: 0,
          conversions: 0,
        };

        if (row.eventType === "impression") {
          existingPlacementMetric.viewable_impressions += 1;
        } else if (row.eventType === "click") {
          existingPlacementMetric.clicks += 1;
        } else if (row.eventType === "conversion") {
          existingPlacementMetric.conversions += 1;
        }
        byPlacementMap.set(row.placement, existingPlacementMetric);
      }

      const byDeal: DealTelemetrySummary[] = Array.from(byDealPlacement.values()).map(
        (entry) => {
          const ctrPct =
            entry.viewable_impressions > 0
              ? Number(((entry.clicks / entry.viewable_impressions) * 100).toFixed(2))
              : 0;
          const estimatedCpl =
            entry.monthly_budget_usd > 0 && entry.conversions > 0
              ? Number((entry.monthly_budget_usd / entry.conversions).toFixed(2))
              : null;

          return {
            deal_id: entry.deal_id,
            sponsor_slug: entry.sponsor_slug,
            brand_name: entry.brand_name,
            placement: entry.placement,
            deal_package: entry.deal_package,
            monthly_budget_usd: entry.monthly_budget_usd,
            viewable_impressions: entry.viewable_impressions,
            impressions: entry.viewable_impressions,
            clicks: entry.clicks,
            conversions: entry.conversions,
            ctr_pct: ctrPct,
            estimated_cpl: estimatedCpl,
          };
        }
      );

      const byPlacement: PlacementTelemetrySummary[] = Array.from(
        byPlacementMap.values()
      ).map((entry) => ({
        placement: entry.placement,
        viewable_impressions: entry.viewable_impressions,
        impressions: entry.viewable_impressions,
        clicks: entry.clicks,
        conversions: entry.conversions,
        ctr_pct:
          entry.viewable_impressions > 0
            ? Number(((entry.clicks / entry.viewable_impressions) * 100).toFixed(2))
            : 0,
      }));

      const mergedDeals = [...pgDeals, ...tursoDeals];
      const totalBudget = Array.from(new Set(mergedDeals.map((d) => d.id))).reduce(
        (sum, id) => {
          const deal = mergedDeals.find((d) => d.id === id);
          return sum + (deal && deal.status === "active" ? deal.monthly_budget_usd : 0);
        },
        0
      );

      res.status(200).json({
        success: true,
        data: {
          events: recent.slice(0, 100),
          campaigns: byDeal,
          by_deal: byDeal,
          by_placement: byPlacement,
          totals: {
            viewable_impressions: viewableImpressions,
            impressions: viewableImpressions,
            clicks,
            conversions,
            ctr_pct:
              viewableImpressions > 0
                ? Number(((clicks / viewableImpressions) * 100).toFixed(2))
                : 0,
            estimated_cpl:
              totalBudget > 0 && conversions > 0
                ? Number((totalBudget / conversions).toFixed(2))
                : null,
          },
          offload_active: true,
        },
        error: null,
        meta: { sample_size: recent.length },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed loading telemetry"),
        meta: {},
      });
    }
  }

  /**
   * GET /api/admin/sponsor-deals
   * Lists all Turso sponsor deals (and active fallback state) for CRM management.
   */
  static async adminListDeals(req: Request, res: Response): Promise<void> {
    if (!(await enforceSponsorAccess(req, res))) {
      return;
    }

    try {
      const [{ deals: tursoDeals, tursoConnected }, pgDeals] = await Promise.all([
        fetchTursoSponsorDeals(),
        readPgSponsorDeals(),
      ]);
      const merged = new Map<string, SponsorDealRecord>();
      for (const d of pgDeals) merged.set(d.id, d);
      for (const d of tursoDeals) merged.set(d.id, d);
      const deals = Array.from(merged.values());
      res.status(200).json({
        success: true,
        data: deals,
        error: null,
        meta: {
          count: deals.length,
          turso_connected: tursoConnected,
          postgres_connected: true,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed listing sponsor deals"),
        meta: {},
      });
    }
  }

  /**
   * POST /api/admin/sponsor-deals
   * PUT/PATCH /api/admin/sponsor-deals/:id
   * Creates or updates a performance-marketing sponsor deal in Turso `crm_sponsor_deals`.
   */
  static async adminUpsertDeal(req: Request, res: Response): Promise<void> {
    if (!(await enforceSponsorAccess(req, res))) {
      return;
    }

    try {
      const body = asRecord(req.body);
      const paramId =
        typeof req.params.id === "string" && req.params.id.trim()
          ? req.params.id.trim()
          : "";
      const bodyId = readOptionalStr(body, "id");
      const dealId = paramId || bodyId || `deal_${crypto.randomUUID().slice(0, 12)}`;
      const isExplicitUpdate = Boolean(paramId || bodyId);

      const brandName = sanitizeEditorialText(
        readStr(body, "brand_name", "brandName", "company_name", "companyName"),
        120
      );
      const headline = sanitizeEditorialText(readStr(body, "headline", "title"), 240);
      const offerCopy = sanitizeEditorialText(
        readStr(body, "offer_copy", "offerCopy", "description"),
        500
      );
      const ctaUrl = readStr(body, "cta_url", "ctaUrl");

      if (!brandName || !headline || !ctaUrl) {
        res.status(400).json({
          success: false,
          data: null,
          error: "brand_name, headline, and cta_url are required",
          meta: {},
        });
        return;
      }

      if (!isSafeLinkOrAssetUrl(ctaUrl, true)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "cta_url must be a valid relative path (/) or http(s) URL",
          meta: {},
        });
        return;
      }

      const combinedCopy = `${brandName} ${headline} ${offerCopy}`;
      if (hasComplianceViolation(combinedCopy)) {
        res.status(400).json({
          success: false,
          data: null,
          error:
            "Compliance Gate rejected sponsor deal: forbidden bot, guaranteed-return, or datacenter claims detected.",
          meta: {},
        });
        return;
      }

      const webhookForwardUrl = readOptionalStr(
        body,
        "webhook_forward_url",
        "webhookForwardUrl"
      );
      if (webhookForwardUrl && !isSafeExternalWebhookUrl(webhookForwardUrl)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "webhook_forward_url must be a valid public http(s) URL",
          meta: {},
        });
        return;
      }

      const logoUrl = readOptionalStr(body, "logo_url", "logoUrl");
      const bannerDesktopUrl = readOptionalStr(
        body,
        "banner_desktop_url",
        "bannerDesktopUrl"
      );
      const bannerMobileUrl = readOptionalStr(
        body,
        "banner_mobile_url",
        "bannerMobileUrl"
      );

      for (const [label, val] of [
        ["logo_url", logoUrl],
        ["banner_desktop_url", bannerDesktopUrl],
        ["banner_mobile_url", bannerMobileUrl],
      ] as const) {
        if (val && !isSafeLinkOrAssetUrl(val, true)) {
          res.status(400).json({
            success: false,
            data: null,
            error: `${label} must be a valid relative path (/) or http(s) URL`,
            meta: {},
          });
          return;
        }
      }

      const { client, columns } = await ensureSponsorDealsSchema();
      const nowIso = new Date().toISOString();
      const monthlyBudgetUsd = Math.max(
        0,
        readNum(
          body,
          0,
          "monthly_budget_usd",
          "monthlyBudgetUsd",
          "monthly_value_usd",
          "monthlyValueUsd"
        )
      );
      const utmCampaign = readOptionalStr(
        body,
        "utm_campaign",
        "utmCampaign",
        "sponsor_slug",
        "sponsorSlug"
      );

      const deal: SponsorDealRecord = {
        id: dealId,
        brand_name: brandName,
        sponsor_slug: utmCampaign || dealId,
        deal_package:
          sanitizeEditorialText(
            readStr(body, "deal_package", "dealPackage") || "featured_slot",
            80
          ) || "featured_slot",
        status: normalizeDealStatus(readOptionalStr(body, "status")),
        placements: normalizeStringArray(
          body.placements ?? body.placements_json ?? body.placement,
          ["top_liquidity_bar"],
          false
        ),
        target_categories: normalizeStringArray(
          body.target_categories ?? body.target_categories_json ?? body.category,
          ["all"],
          true
        ),
        priority_weight: Math.max(
          1,
          Math.min(
            1000,
            Math.round(readNum(body, 50, "priority_weight", "priorityWeight"))
          )
        ),
        badge_text:
          sanitizeEditorialText(
            readStr(body, "badge_text", "badgeText") || "SPONSORED PARTNER",
            80
          ) || "SPONSORED PARTNER",
        headline,
        offer_copy: offerCopy,
        cta_label:
          sanitizeEditorialText(
            readStr(body, "cta_label", "ctaLabel") || "Inspect Partner Specs",
            60
          ) || "Inspect Partner Specs",
        cta_url: ctaUrl,
        utm_campaign: utmCampaign,
        regulator_tag:
          sanitizeEditorialText(
            readStr(body, "regulator_tag", "regulatorTag") || "Regulated Partner",
            80
          ) || "Regulated Partner",
        spread_benchmark:
          sanitizeEditorialText(
            readStr(body, "spread_benchmark", "spreadBenchmark") ||
              "Raw ECN Schedule",
            80
          ) || "Raw ECN Schedule",
        logo_url: logoUrl,
        banner_desktop_url: bannerDesktopUrl,
        banner_mobile_url: bannerMobileUrl,
        monthly_budget_usd: monthlyBudgetUsd,
        monthly_value_usd: monthlyBudgetUsd,
        starts_at: normalizeIsoTimestamp(body.starts_at ?? body.startsAt),
        ends_at: normalizeIsoTimestamp(body.ends_at ?? body.endsAt),
        webhook_forward_url: webhookForwardUrl,
        updated_at: nowIso,
      };

      const insertCols: string[] = [
        "id",
        "brand_name",
        "deal_package",
        "status",
        "placements_json",
        "target_categories_json",
        "priority_weight",
        "badge_text",
        "headline",
        "offer_copy",
        "cta_label",
        "cta_url",
        "utm_campaign",
        "regulator_tag",
        "spread_benchmark",
        "logo_url",
        "banner_desktop_url",
        "banner_mobile_url",
        "monthly_budget_usd",
        "starts_at",
        "ends_at",
        "webhook_forward_url",
        "updated_at",
      ];

      const insertArgs: Array<string | number | null> = [
        deal.id,
        deal.brand_name,
        deal.deal_package,
        deal.status,
        JSON.stringify(deal.placements),
        JSON.stringify(deal.target_categories),
        deal.priority_weight,
        deal.badge_text,
        deal.headline,
        deal.offer_copy,
        deal.cta_label,
        deal.cta_url,
        deal.utm_campaign,
        deal.regulator_tag,
        deal.spread_benchmark,
        deal.logo_url,
        deal.banner_desktop_url,
        deal.banner_mobile_url,
        deal.monthly_budget_usd,
        deal.starts_at,
        deal.ends_at,
        deal.webhook_forward_url,
        deal.updated_at,
      ];

      // Populate legacy B2B Kanban columns seamlessly when the table originated from schema.ts
      const legacyCompatPairs: Array<[string, string | number]> = [
        ["company_name", deal.brand_name],
        ["contact_name", "Sponsor Desk"],
        ["contact_email", "sponsors@ifxtrades.com"],
        ["category", "broker"],
        ["stage", deal.status === "active" ? "LIVE_SPONSOR" : "AUDITED"],
        ["monthly_value_usd", deal.monthly_budget_usd],
        ["placement_scope", deal.placements[0] || "top_liquidity_bar"],
        ["created_at", nowIso],
      ];

      for (const [colName, colVal] of legacyCompatPairs) {
        if (columns.has(colName)) {
          insertCols.push(colName);
          insertArgs.push(colVal);
        }
      }

      if (client) {
        const placeholders = insertCols.map(() => "?").join(", ");
        const updateAssignments = insertCols
          .filter((c) => c !== "id" && c !== "created_at")
          .map((c) => `${c} = excluded.${c}`)
          .join(", ");

        await client.execute({
          sql: `INSERT INTO crm_sponsor_deals (${insertCols.join(", ")})
                VALUES (${placeholders})
                ON CONFLICT(id) DO UPDATE SET ${updateAssignments}`,
          args: insertArgs,
        });
      }

      const pgDeals = await readPgSponsorDeals();
      const nextPgDeals = [deal, ...pgDeals.filter((d) => d.id !== deal.id)];
      await writePgSponsorDeals(nextPgDeals);

      res.status(isExplicitUpdate ? 200 : 201).json({
        success: true,
        data: deal,
        error: null,
        meta: { persisted: true },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed upserting sponsor deal"),
        meta: {},
      });
    }
  }

  /**
   * PATCH /api/admin/sponsor-deals/:id/toggle
   * Toggles a deal status cleanly between `active` and `paused`.
   */
  static async adminToggleDeal(req: Request, res: Response): Promise<void> {
    if (!(await enforceSponsorAccess(req, res))) {
      return;
    }

    try {
      const body = asRecord(req.body);
      const id =
        (typeof req.params.id === "string" && req.params.id.trim()) ||
        readStr(body, "id");

      if (!id) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Deal id is required",
          meta: {},
        });
        return;
      }

      const { client, columns } = await ensureSponsorDealsSchema();
      const pgDeals = await readPgSponsorDeals();
      let currentStatus = pgDeals.find((d) => d.id === id)?.status || "";

      if (client) {
        const found = await client.execute({
          sql: `SELECT id, status FROM crm_sponsor_deals WHERE id = ? LIMIT 1`,
          args: [id],
        });
        if (found.rows.length > 0) {
          currentStatus = rowStr(found.rows[0], "status") || currentStatus || "paused";
        }
      }

      if (!currentStatus) {
        res.status(404).json({
          success: false,
          data: null,
          error: "Sponsor deal not found",
          meta: {},
        });
        return;
      }

      const requestedStatus = readOptionalStr(body, "status");
      const nextStatus: SponsorDealStatus =
        requestedStatus === "active" || requestedStatus === "paused"
          ? requestedStatus
          : currentStatus === "active"
          ? "paused"
          : "active";

      const nowIso = new Date().toISOString();
      if (client) {
        if (columns.has("stage")) {
          await client.execute({
            sql: `UPDATE crm_sponsor_deals SET status = ?, stage = ?, updated_at = ? WHERE id = ?`,
            args: [
              nextStatus,
              nextStatus === "active" ? "LIVE_SPONSOR" : "AUDITED",
              nowIso,
              id,
            ],
          });
        } else {
          await client.execute({
            sql: `UPDATE crm_sponsor_deals SET status = ?, updated_at = ? WHERE id = ?`,
            args: [nextStatus, nowIso, id],
          });
        }
      }

      const nextPgDeals = pgDeals.map((d) =>
        d.id === id ? { ...d, status: nextStatus, updated_at: nowIso } : d
      );
      await writePgSponsorDeals(nextPgDeals);

      res.status(200).json({
        success: true,
        data: { id, status: nextStatus, updated_at: nowIso },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed toggling sponsor deal"),
        meta: {},
      });
    }
  }

  /**
   * DELETE /api/admin/sponsor-deals/:id
   * Removes a sponsor deal from Turso `crm_sponsor_deals`.
   */
  static async adminDeleteDeal(req: Request, res: Response): Promise<void> {
    if (!(await enforceSponsorAccess(req, res))) {
      return;
    }

    try {
      const body = asRecord(req.body);
      const id =
        (typeof req.params.id === "string" && req.params.id.trim()) ||
        readStr(body, "id");

      if (!id) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Deal id is required",
          meta: {},
        });
        return;
      }

      const { client } = await ensureSponsorDealsSchema();
      if (client) {
        await client.execute({
          sql: `DELETE FROM crm_sponsor_deals WHERE id = ?`,
          args: [id],
        });
      }
      const pgDeals = await readPgSponsorDeals();
      await writePgSponsorDeals(pgDeals.filter((d) => d.id !== id));

      res.status(200).json({
        success: true,
        data: { id, deleted: true },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed deleting sponsor deal"),
        meta: {},
      });
    }
  }
}
