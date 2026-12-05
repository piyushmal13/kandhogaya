/**
 * IFXTrades Lifetime-Free Data Offload Schema (Drizzle ORM + Turso/LibSQL)
 * Offloads high-volume telemetry, CRM pipeline data, trade logs, and market cache
 * away from Supabase Free Tier limits while preserving Supabase solely for lightweight Auth.
 */

import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const adTelemetryEvents = sqliteTable("ad_telemetry_events", {
  id: text("id").primaryKey(),
  placement: text("placement").notNull(),
  sponsorSlug: text("sponsor_slug").notNull(),
  eventType: text("event_type").notNull(), // 'impression' | 'click' | 'conversion'
  sessionId: text("session_id"),
  referrer: text("referrer"),
  userAgent: text("user_agent"),
  utmSource: text("utm_source"),
  utmCampaign: text("utm_campaign"),
  createdAt: text("created_at").notNull(),
});

export const crmLeadsOffload = sqliteTable("crm_leads", {
  id: text("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  contactHandle: text("contact_handle"),
  leadType: text("lead_type").notNull(), // 'external' | 'tradebook_pass' | 'custom_algo' | 'broker_sponsor' | 'webinar'
  segment: text("segment").notNull().default("trader"), // 'trader' | 'ib_partner' | 'b2b_broker' | 'prop_firm'
  stage: text("stage").notNull().default("NEW"), // 'NEW' | 'QUALIFIED' | 'PROPOSAL' | 'PAYMENT_PENDING' | 'CONVERTED'
  intentScore: integer("intent_score").notNull().default(10),
  sourceChannel: text("source_channel").default("direct"),
  campaignSlug: text("campaign_slug"),
  sponsorSlug: text("sponsor_slug"),
  notes: text("notes"),
  metadataJson: text("metadata_json"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const crmSponsorDeals = sqliteTable("crm_sponsor_deals", {
  id: text("id").primaryKey(),
  companyName: text("company_name").notNull(),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  category: text("category").notNull().default("broker"), // 'broker' | 'prop_firm' | 'liquidity'
  stage: text("stage").notNull().default("DISCOVERY"), // 'DISCOVERY' | 'AUDITED' | 'CONTRACT_SENT' | 'LIVE_SPONSOR' | 'CHURNED'
  monthlyValueUsd: real("monthly_value_usd").notNull().default(0),
  placementScope: text("placement_scope").default("top_liquidity_bar"),
  nextAction: text("next_action"),
  dueDate: text("due_date"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const journalTradesOffload = sqliteTable("journal_trades", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  accountId: text("account_id").notNull(),
  ticketNumber: text("ticket_number").notNull(),
  symbol: text("symbol").notNull(),
  direction: text("direction").notNull(), // 'BUY' | 'SELL'
  lots: real("lots").notNull(),
  openPrice: real("open_price").notNull(),
  closePrice: real("close_price").notNull(),
  stopLoss: real("stop_loss"),
  takeProfit: real("take_profit"),
  openTime: text("open_time").notNull(),
  closeTime: text("close_time").notNull(),
  pnl: real("pnl").notNull(),
  commission: real("commission").default(0),
  swap: real("swap").default(0),
  pips: real("pips").default(0),
  maePips: real("mae_pips"),
  mfePips: real("mfe_pips"),
  sessionName: text("session_name"),
  setupTag: text("setup_tag"),
  emotionState: text("emotion_state"),
  ruleComplianceScore: integer("rule_compliance_score"),
  mistakeTagsJson: text("mistake_tags_json"),
  interrogationJson: text("interrogation_json"),
  createdAt: text("created_at").notNull(),
});

export const marketPulseCache = sqliteTable("market_pulse_cache", {
  cacheKey: text("cache_key").primaryKey(),
  payloadJson: text("payload_json").notNull(),
  source: text("source").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const cryptoCheckouts = sqliteTable("crypto_checkouts", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  email: text("email").notNull(),
  productId: text("product_id").notNull(), // 'tradebook_10_pass' | 'custom_algo_deposit' | etc.
  amountUsd: real("amount_usd").notNull(),
  network: text("network").notNull(), // 'USDT_TRC20' | 'USDT_BEP20' | 'USDC_POLYGON'
  txHash: text("tx_hash").notNull().unique(),
  receiverAddress: text("receiver_address").notNull(),
  status: text("status").notNull().default("pending_audit"), // 'verified' | 'pending_audit' | 'rejected'
  verifiedOnChain: integer("verified_on_chain", { mode: "boolean" }).notNull().default(false),
  verificationDetailsJson: text("verification_details_json"),
  createdAt: text("created_at").notNull(),
});

export const telemetryEventsOffload = sqliteTable("telemetry_events", {
  id: text("id").primaryKey(),
  visitorId: text("visitor_id").notNull(),
  sessionId: text("session_id"),
  userId: text("user_id"),
  personId: text("person_id"),
  email: text("email"),
  eventType: text("event_type").notNull(),
  path: text("path"),
  referrer: text("referrer"),
  ctaLabel: text("cta_label"),
  dwellMs: integer("dwell_ms"),
  ipAddress: text("ip_address"),
  ipHash: text("ip_hash"),
  country: text("country"),
  region: text("region"),
  city: text("city"),
  userAgent: text("user_agent"),
  deviceType: text("device_type"),
  browser: text("browser"),
  os: text("os"),
  utmJson: text("utm_json"),
  metadataJson: text("metadata_json"),
  createdAt: text("created_at").notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const crmCouponsOffload = sqliteTable("crm_coupons", {
  code: text("code").primaryKey(),
  discountPct: integer("discount_pct").notNull(),
  maxUses: integer("max_uses").notNull().default(100),
  usedCount: integer("used_count").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  expiresAt: text("expires_at"),
  createdAt: text("created_at").notNull(),
});

export const newsletterSubscribersOffload = sqliteTable("newsletter_subscribers_offload", {
  email: text("email").primaryKey(),
  name: text("name"),
  segment: text("segment").notNull().default("FX & Gold Desk"),
  sourcePage: text("source_page").notNull().default("/"),
  status: text("status").notNull().default("active"),
  updatedAt: text("updated_at").notNull(),
});

export const sharedTradeCardsOffload = sqliteTable("shared_trade_cards_offload", {
  hash: text("hash").primaryKey(),
  symbol: text("symbol").notNull(),
  direction: text("direction").notNull(),
  lots: real("lots"),
  entryPrice: real("entry_price"),
  exitPrice: real("exit_price"),
  pnl: real("pnl").notNull(),
  pnlPct: real("pnl_pct"),
  winRate: real("win_rate").notNull(),
  profitFactor: real("profit_factor").notNull(),
  totalTrades: integer("total_trades").notNull(),
  badge: text("badge").notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const customAlgoProjectsOffload = sqliteTable("custom_algo_projects_offload", {
  id: text("id").primaryKey(),
  referenceId: text("reference_id").notNull(),
  clientSubmissionKey: text("client_submission_key").notNull().unique(),
  payloadHash: text("payload_hash").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  platform: text("platform").notNull(),
  market: text("market").notNull(),
  projectSummary: text("project_summary").notNull(),
  timeline: text("timeline"),
  stage: text("stage").notNull().default("Enquiry Received"),
  version: integer("version").notNull().default(1),
  payloadJson: text("payload_json").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
