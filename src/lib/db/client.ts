/**
 * IFXTrades Turso / LibSQL Offload Client
 * Seamlessly connects to Turso Free Tier (`TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`)
 * in production and gracefully degrades when unconfigured on serverless read-only environments.
 */

import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type OffloadDatabase = LibSQLDatabase<typeof schema>;

let cachedClient: Client | null = null;
let cachedDb: OffloadDatabase | null = null;
let schemaInitialized = false;

export function isTursoConfigured(): boolean {
  const url = (process.env.TURSO_DATABASE_URL || "").trim();
  return url.length > 0 && !url.includes("placeholder");
}

export function getOffloadClient(): Client | null {
  if (cachedClient) return cachedClient;

  const url = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

  if (!url) {
    // Allow explicit opt-in local SQLite file for development outside serverless environments
    if (process.env.USE_LOCAL_SQLITE === "true" && process.env.VERCEL !== "1") {
      cachedClient = createClient({ url: "file:./.data/ifx-offload.db" });
      return cachedClient;
    }
    return null;
  }

  cachedClient = createClient({
    url,
    authToken: authToken || undefined,
  });
  return cachedClient;
}

export function getOffloadDb(): OffloadDatabase | null {
  if (cachedDb) return cachedDb;
  const client = getOffloadClient();
  if (!client) return null;
  cachedDb = drizzle(client, { schema });
  return cachedDb;
}

/**
 * Idempotently creates offload tables in Turso/LibSQL if absent.
 * Never crashes callers if remote DB is unreachable or unconfigured.
 */
export async function ensureOffloadSchema(): Promise<boolean> {
  if (schemaInitialized) return true;
  const client = getOffloadClient();
  if (!client) return false;

  try {
    await client.batch(
      [
        `CREATE TABLE IF NOT EXISTS ad_telemetry_events (
          id TEXT PRIMARY KEY,
          placement TEXT NOT NULL,
          sponsor_slug TEXT NOT NULL,
          event_type TEXT NOT NULL,
          session_id TEXT,
          referrer TEXT,
          user_agent TEXT,
          utm_source TEXT,
          utm_campaign TEXT,
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crm_leads (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL,
          contact_handle TEXT,
          lead_type TEXT NOT NULL,
          segment TEXT NOT NULL DEFAULT 'trader',
          stage TEXT NOT NULL DEFAULT 'NEW',
          intent_score INTEGER NOT NULL DEFAULT 10,
          source_channel TEXT DEFAULT 'direct',
          campaign_slug TEXT,
          sponsor_slug TEXT,
          notes TEXT,
          metadata_json TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crm_sponsor_deals (
          id TEXT PRIMARY KEY,
          company_name TEXT NOT NULL,
          contact_name TEXT NOT NULL,
          contact_email TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'broker',
          stage TEXT NOT NULL DEFAULT 'DISCOVERY',
          monthly_value_usd REAL NOT NULL DEFAULT 0,
          placement_scope TEXT DEFAULT 'top_liquidity_bar',
          next_action TEXT,
          due_date TEXT,
          notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS journal_trades (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          account_id TEXT NOT NULL,
          ticket_number TEXT NOT NULL,
          symbol TEXT NOT NULL,
          direction TEXT NOT NULL,
          lots REAL NOT NULL,
          open_price REAL NOT NULL,
          close_price REAL NOT NULL,
          stop_loss REAL,
          take_profit REAL,
          open_time TEXT NOT NULL,
          close_time TEXT NOT NULL,
          pnl REAL NOT NULL,
          commission REAL DEFAULT 0,
          swap REAL DEFAULT 0,
          pips REAL DEFAULT 0,
          mae_pips REAL,
          mfe_pips REAL,
          session_name TEXT,
          setup_tag TEXT,
          emotion_state TEXT,
          rule_compliance_score INTEGER,
          mistake_tags_json TEXT,
          interrogation_json TEXT,
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS market_pulse_cache (
          cache_key TEXT PRIMARY KEY,
          payload_json TEXT NOT NULL,
          source TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crypto_checkouts (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          email TEXT NOT NULL,
          product_id TEXT NOT NULL,
          amount_usd REAL NOT NULL,
          network TEXT NOT NULL,
          tx_hash TEXT NOT NULL UNIQUE,
          receiver_address TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending_audit',
          verified_on_chain INTEGER NOT NULL DEFAULT 0,
          verification_details_json TEXT,
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS telemetry_events (
          id TEXT PRIMARY KEY,
          visitor_id TEXT NOT NULL,
          session_id TEXT,
          user_id TEXT,
          person_id TEXT,
          email TEXT,
          event_type TEXT NOT NULL,
          path TEXT,
          referrer TEXT,
          cta_label TEXT,
          dwell_ms INTEGER,
          ip_address TEXT,
          ip_hash TEXT,
          country TEXT,
          region TEXT,
          city TEXT,
          user_agent TEXT,
          device_type TEXT,
          browser TEXT,
          os TEXT,
          utm_json TEXT,
          metadata_json TEXT,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crm_coupons (
          code TEXT PRIMARY KEY,
          discount_pct INTEGER NOT NULL,
          max_uses INTEGER NOT NULL DEFAULT 100,
          used_count INTEGER NOT NULL DEFAULT 0,
          active INTEGER NOT NULL DEFAULT 1,
          expires_at TEXT,
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS newsletter_subscribers_offload (
          email TEXT PRIMARY KEY,
          name TEXT,
          segment TEXT NOT NULL DEFAULT 'FX & Gold Desk',
          source_page TEXT NOT NULL DEFAULT '/',
          status TEXT NOT NULL DEFAULT 'active',
          updated_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS shared_trade_cards_offload (
          hash TEXT PRIMARY KEY,
          symbol TEXT NOT NULL,
          direction TEXT NOT NULL,
          lots REAL,
          entry_price REAL,
          exit_price REAL,
          pnl REAL NOT NULL,
          pnl_pct REAL,
          win_rate REAL NOT NULL,
          profit_factor REAL NOT NULL,
          total_trades INTEGER NOT NULL,
          badge TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS custom_algo_projects_offload (
          id TEXT PRIMARY KEY,
          reference_id TEXT NOT NULL,
          client_submission_key TEXT NOT NULL UNIQUE,
          payload_hash TEXT NOT NULL,
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          platform TEXT NOT NULL,
          market TEXT NOT NULL,
          project_summary TEXT NOT NULL,
          timeline TEXT,
          stage TEXT NOT NULL DEFAULT 'Enquiry Received',
          version INTEGER NOT NULL DEFAULT 1,
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crm_campaigns_offload (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          destination_path TEXT NOT NULL DEFAULT '/academy',
          is_active INTEGER NOT NULL DEFAULT 1,
          clicks INTEGER NOT NULL DEFAULT 0,
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crm_execution_partners_offload (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 1,
          display_order INTEGER NOT NULL DEFAULT 0,
          payload_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crm_feature_flags (
          key TEXT PRIMARY KEY,
          enabled INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        )`,
        `CREATE INDEX IF NOT EXISTS idx_telemetry_visitor_created ON telemetry_events(visitor_id, created_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_telemetry_expires ON telemetry_events(expires_at)`,
        `CREATE INDEX IF NOT EXISTS idx_ad_telemetry_created ON ad_telemetry_events(created_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_ad_telemetry_sponsor ON ad_telemetry_events(sponsor_slug, placement, event_type)`,
        `CREATE INDEX IF NOT EXISTS idx_sponsor_deals_status ON crm_sponsor_deals(status, priority_weight DESC, updated_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_journal_trades_user_close ON journal_trades(user_id, close_time DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_crm_campaigns_active ON crm_campaigns_offload(is_active, created_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_crm_partners_active ON crm_execution_partners_offload(is_active, display_order ASC)`,
        `CREATE INDEX IF NOT EXISTS idx_crm_leads_email ON crm_leads(email)`,
        `CREATE INDEX IF NOT EXISTS idx_crm_leads_stage ON crm_leads(stage, updated_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_shared_cards_expires ON shared_trade_cards_offload(expires_at)`,
      ],
      "write"
    );
    schemaInitialized = true;
    return true;
  } catch {
    return false;
  }
}

export * from "./schema";
