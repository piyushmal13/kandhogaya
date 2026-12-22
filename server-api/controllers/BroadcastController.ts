import { Request, Response } from "express";
import crypto from "node:crypto";
import { supabaseAdmin as supabase } from "../utils/supabase";
import { BRANDING } from "../../src/constants/branding";
import { generateHumanDeskBrief } from "../services/humanDeskBrain";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";
import { refreshFreeNewsWire, readWireArchiveItems } from "../services/freeNewsWireService";
import { ensureDailyOriginalBlogPost, ensureRichBriefingForWireItem } from "../services/seoEditorialService";
import { getLiveEconomicCalendar } from "../services/liveCalendarService";
import { getLiveMultiAssetBoard } from "../services/liveOhlcvService";
import { containsForbiddenBranding, sanitizeEditorialText } from "../services/validationPipeline";
import {
  readSocialMemory,
  isDuplicateSocialHeadline,
  selectAdaptiveHookStrategy,
  appendSocialDispatchRecord,
  type SocialHookStyle,
  type SocialDispatchMemoryRecord,
} from "../services/socialMemoryService";
import { applyHumanizerPass } from "../utils/humanizerPass";
import {
  attachUtm,
  buildWelcomeHubPost,
  dispatchRichTelegram,
  dispatchTelegramPoll,
  escapeTgHtml,
  formatCalendarAlertTelegramHtml,
  formatCommercialSpotlightTelegramHtml,
  formatCrossAssetPulseTelegramHtml,
  formatNewsWireTelegramHtml,
  formatSessionForecastTelegramHtml,
  pinTelegramMessage,
  sanitizeTelegramHtml,
  selectRotationPoll,
  type TelegramInlineButton,
} from "../services/telegramFormatter";
import {
  buildHumanWhatsAppUpdate,
  generateLinkedInResearchPost,
  listWebsiteNewsletterSources,
  sanitizeWhatsAppCommunityText,
  unslopSocialCopy,
  type LinkedInContentPillar,
  type LinkedInPostMode,
  type LinkedInResearchDraft,
} from "../services/growthSocialBrain";
import {
  normalizeLinkedInOrgUrn,
  publishToLinkedIn,
  readSavedLinkedInCompanyConfig,
  resolveLinkedInCompanyContext,
  saveLinkedInCompanyConfig,
} from "../services/linkedinPublisher";
import { describeLinkedInDelivery, isLinkedInPostId } from "../services/linkedinDeliveryDiagnostics";
import {
  acquireDispatchClaim,
  classifyDispatchOutcome,
  releaseLocalClaimLockIfOwner,
  transitionDispatchClaim,
} from "../services/socialDispatchClaimService";
import {
  formatUnsplashHqUrl,
  isKnownLowResOrGenericImage,
  pickHqCategoryPhoto,
} from "../../src/utils/hqEditorialPhotos";

export interface BroadcastPayload {
  channel: "ALL" | "TELEGRAM" | "WHATSAPP" | "LINKEDIN" | "SOCIAL" | "POSTIZ";
  type: "daily_brief" | "macro_alert" | "calendar_alert" | "webinar_alert" | "tradebook_spotlight" | "custom";
  headline?: string;
  body?: string;
  target_override?: string;
  cta_url?: string;
  priority?: "HIGH" | "MEDIUM" | "LOW";
}

async function authorizeAdmin(req: Request, res: Response): Promise<boolean> {
  const verdict = await verifyCrmEndpointAccess(req, { permission: "broadcast" });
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

export type TelegramTeamRole =
  | "auto"
  | "news_wire_editor"
  | "market_forecast"
  | "calendar_risk_officer"
  | "multi_market_pulse"
  | "commercial_desk_director"
  | "growth_poll_strategist"
  | "linkedin_thought_leader";

function resolveActiveTradingSessionLabel(): string {
  const hour = new Date().getUTCHours();
  if (hour >= 12 && hour < 16) return "London / NY Overlap";
  if (hour >= 7 && hour < 12) return "London Morning Session";
  if (hour >= 16 && hour < 21) return "New York Session";
  if (hour >= 0 && hour < 7) return "Tokyo / APAC Session";
  return "Global Transition Window";
}

interface LinkedInDailySlotOutcome {
  sent: boolean;
  reason?: string;
  mode?: string;
  post_id?: string;
  dedup_key?: string;
  verified_url?: string;
}

function getLinkedInDailySlotState(
  memory: SocialDispatchMemoryRecord[],
  todayKey: string
): {
  blogSlotKey: string;
  postSlotKey: string;
  alreadySentBlog: boolean;
  alreadySentPost: boolean;
} {
  const blogSlotKey = `linkedin_daily_blog:${todayKey}`;
  const postSlotKey = `linkedin_daily_post:${todayKey}`;

  const alreadySentBlog = memory.some(
    (m) =>
      Boolean(m.linkedin_sent) &&
      (m.dedup_key === blogSlotKey ||
        String(m.dedup_key || "").startsWith(`linkedin_daily:${todayKey}`) ||
        (String(m.sent_at || "").startsWith(todayKey) &&
          String(m.dedup_key || "").startsWith(`linkedin:${todayKey}:`) &&
          !String(m.campaign_tag || "").startsWith("linkedin_company_")))
  );

  const alreadySentPost = memory.some(
    (m) =>
      Boolean(m.linkedin_sent) &&
      (m.dedup_key === postSlotKey ||
        (String(m.sent_at || "").startsWith(todayKey) &&
          m.campaign_tag === "linkedin_auto_post"))
  );

  return { blogSlotKey, postSlotKey, alreadySentBlog, alreadySentPost };
}

function selectDailyLinkedInSlotPillars(dayNum: number): {
  blogPillar: LinkedInContentPillar;
  postPillar: LinkedInContentPillar;
} {
  const blogPillars: LinkedInContentPillar[] = [
    "macro_regime",
    "quant_risk_math",
    "execution_telemetry",
    "algo_engineering",
  ];
  const marketPostPillars: LinkedInContentPillar[] = [
    "macro_regime",
    "execution_telemetry",
    "quant_risk_math",
  ];
  const blogPillar = blogPillars[dayNum % blogPillars.length];
  const candidatePostPillar = marketPostPillars[(dayNum + 1) % marketPostPillars.length];
  const postPillar =
    candidatePostPillar === blogPillar
      ? marketPostPillars[(dayNum + 2) % marketPostPillars.length]
      : candidatePostPillar;
  return { blogPillar, postPillar };
}

async function dispatchSingleLinkedInAutoSlot(opts: {
  slot: "blog" | "post";
  dedupKey: string;
  campaignTag: string;
  pillar: LinkedInContentPillar;
  draft: LinkedInResearchDraft;
  description?: string;
  fallbackUrl: string;
}): Promise<LinkedInDailySlotOutcome> {
  const cleanText = unslopSocialCopy(opts.draft.post_text || "");
  if (cleanText.length < 40) {
    return {
      sent: false,
      reason: "draft_too_short",
      dedup_key: opts.dedupKey,
    };
  }

  const claim = await acquireDispatchClaim(opts.dedupKey);
  if (!claim.acquired && "reason" in claim) {
    return {
      sent: claim.state === "confirmed",
      post_id: claim.existing?.post_id || undefined,
      reason: claim.reason,
      dedup_key: opts.dedupKey,
    };
  }
  if (!claim.acquired) {
    return { sent: false, reason: "claim_rejected", dedup_key: opts.dedupKey };
  }

  // Re-check global kill switch AFTER acquiring claim and immediately BEFORE external HTTP send
  // inside try/finally so thrown errors never leak in-process locks.
  let publishRes: Awaited<ReturnType<typeof publishToLinkedIn>>;
  let terminalState: "confirmed" | "unknown" | "failed" = "failed";
  const headline = sanitizeEditorialText(
    opts.draft.headline || cleanText.split("\n")[0] || "IFXTrades Desk Newsletter",
    140
  );
  const targetWebsiteUrl = opts.draft.cta_url || opts.fallbackUrl;

  try {
    const preSendKillSwitch = await BroadcastController.checkBroadcastKillSwitch();
    if (preSendKillSwitch.paused) {
      await transitionDispatchClaim(opts.dedupKey, claim.ownerRunId, {
        state: "failed",
        error: preSendKillSwitch.reason || "broadcast_paused_mid_run",
      });
      return {
        sent: false,
        reason: preSendKillSwitch.reason || "broadcast_paused_mid_run",
        dedup_key: opts.dedupKey,
      };
    }

    await transitionDispatchClaim(opts.dedupKey, claim.ownerRunId, { state: "attempted" });
    publishRes = await publishToLinkedIn(cleanText, {
      title: headline,
      description: opts.description || opts.draft.research_basis || headline,
      websiteUrl: targetWebsiteUrl,
      pillar: opts.pillar,
    });
    terminalState = classifyDispatchOutcome(publishRes);
    await transitionDispatchClaim(opts.dedupKey, claim.ownerRunId, {
      state: terminalState,
      post_id: publishRes.post_id || null,
      error: publishRes.error || null,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : "provider_error_timeout";
    const errState = classifyDispatchOutcome({ sent: false, error: errMsg });
    await transitionDispatchClaim(opts.dedupKey, claim.ownerRunId, {
      state: errState,
      error: errMsg,
    });
    releaseLocalClaimLockIfOwner(opts.dedupKey, claim.ownerRunId);
    return {
      sent: false,
      reason: errState === "unknown" ? "provider_timeout_ambiguous_unknown" : errMsg,
      dedup_key: opts.dedupKey,
    };
  }

  await appendSocialDispatchRecord({
    id: `li_auto_${opts.slot}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    campaign_tag: opts.campaignTag,
    dedup_key: opts.dedupKey,
    headline,
    excerpt: cleanText.slice(0, 220),
    role: "linkedin_thought_leader",
    asset_scope: opts.pillar.toUpperCase(),
    hook_style: "direct_utility",
    promo_id: null,
    telegram_sent: false,
    telegram_message_id: null,
    whatsapp_sent: false,
    linkedin_sent: Boolean(publishRes.sent),
    linkedin_post_id: publishRes.post_id || null,
    linkedin_error: publishRes.error || (terminalState === "unknown" ? "unknown_ambiguous_timeout" : null),
    member_count_snapshot: null,
    escalated: false,
    sent_at: new Date().toISOString(),
  }).catch(() => null);

  return {
    sent: Boolean(publishRes.sent),
    post_id: publishRes.post_id,
    reason: publishRes.error || (terminalState === "unknown" ? "provider_timeout_ambiguous_unknown" : undefined),
    mode: publishRes.mode,
    dedup_key: opts.dedupKey,
    verified_url: publishRes.verified_url,
  };
}

function resolvePublicTelegramPhotoUrl(
  rawUrl?: string | null,
  category?: string | null,
  seedHeadline?: string | null
): string {
  const candidate = (rawUrl || "").trim();
  if (
    /^https:\/\//i.test(candidate) &&
    !candidate.includes("localhost") &&
    !candidate.includes("127.0.0.1") &&
    !isKnownLowResOrGenericImage(candidate)
  ) {
    try {
      const parsed = new URL(candidate);
      if (parsed.hostname.toLowerCase() === "images.unsplash.com") {
        return formatUnsplashHqUrl(candidate, 1200, "jpg");
      }
      if (/\.(?:jpg|jpeg|png)(?:$|\?)/i.test(parsed.pathname)) {
        return candidate;
      }
    } catch {
      // fall through to verified HQ JPEG fallback
    }
  }
  return pickHqCategoryPhoto(category, seedHeadline || "ifxtrades-wire", undefined, 1200, "jpg");
}

async function ensureTelegramTeamTable() {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    await client.execute(`
      CREATE TABLE IF NOT EXISTS crm_telegram_team_logs (
        dedup_key TEXT PRIMARY KEY,
        role TEXT NOT NULL,
        asset_scope TEXT NOT NULL DEFAULT 'ALL',
        headline TEXT NOT NULL,
        message_id TEXT,
        status TEXT NOT NULL DEFAULT 'sent',
        sent_at TEXT NOT NULL
      )
    `);
    return client;
  } catch {
    return null;
  }
}

const TELEGRAM_SETTINGS_KEY = "ifx_telegram_settings_v1";
const TELEGRAM_PROMOS_KEY = "ifx_telegram_promo_queue_v1";
export const CANONICAL_TELEGRAM_GROUP_ID = "-1001650734043";

export interface SavedTelegramSettings {
  target_chat_id: string;
  target_title: string | null;
  auto_live: boolean;
  updated_at: string | null;
}

export interface ScheduledTelegramPromo {
  id: string;
  headline: string;
  body: string;
  link_url: string;
  cta_label: string;
  image_url?: string | null;
  pin_message?: boolean;
  scheduled_at: string | null;
  status: "queued" | "sent" | "failed";
  sent_at?: string | null;
  message_id?: string | null;
  pinned?: boolean;
  created_at: string;
}

let memoryPromoQueue: ScheduledTelegramPromo[] = [];

async function readPromoQueue(): Promise<ScheduledTelegramPromo[]> {
  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT value_json FROM admin_settings WHERE key = ? LIMIT 1`,
        args: [TELEGRAM_PROMOS_KEY],
      });
      const raw = rs.rows?.[0]?.value_json ? String(rs.rows[0].value_json) : "";
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryPromoQueue = parsed as ScheduledTelegramPromo[];
          return memoryPromoQueue;
        }
      }
    }
  } catch {
    // fallback
  }
  if (supabase) {
    try {
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", TELEGRAM_PROMOS_KEY)
        .maybeSingle();
      if (Array.isArray(data?.value)) {
        memoryPromoQueue = data.value as ScheduledTelegramPromo[];
        return memoryPromoQueue;
      }
    } catch {
      // non-fatal
    }
  }
  return memoryPromoQueue;
}

async function writePromoQueue(items: ScheduledTelegramPromo[]): Promise<void> {
  const capped = items.slice(0, 60);
  memoryPromoQueue = capped;
  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
        args: [TELEGRAM_PROMOS_KEY, JSON.stringify(capped), new Date().toISOString()],
      });
    }
  } catch {
    // non-fatal
  }
  if (supabase) {
    try {
      await supabase
        .from("site_settings")
        .upsert({ key: TELEGRAM_PROMOS_KEY, value: capped }, { onConflict: "key" });
    } catch {
      // non-fatal
    }
  }
}

let cachedTgSettings: { expiresAt: number; value: SavedTelegramSettings } | null = null;

const WHATSAPP_SETTINGS_KEY = "whatsapp_bridge_config";

interface SavedWhatsAppSettings {
  bridge_url: string;
  bridge_secret: string;
  group_jid: string;
  group_name: string | null;
  auto_live: boolean;
  updated_at?: string | null;
}

let cachedWaSettings: { expiresAt: number; value: SavedWhatsAppSettings } | null = null;

function resolveBridgeSendUrl(rawUrl: string): string {
  const clean = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!clean) return "";
  if (/\/(send|webhook|ifx-whatsapp|messages)/i.test(clean)) return clean;
  return `${clean}/send`;
}

function normalizeBridgeBaseUrl(rawUrl: string): string {
  const clean = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!clean) return "";
  return clean.replace(/\/(send|status|pair|groups|qr|health)$/i, "");
}

async function readSavedWhatsAppSettings(forceRefresh = false): Promise<SavedWhatsAppSettings> {
  if (!forceRefresh && cachedWaSettings && Date.now() < cachedWaSettings.expiresAt) {
    return cachedWaSettings.value;
  }
  const fallback: SavedWhatsAppSettings = {
    bridge_url: "",
    bridge_secret: "",
    group_jid: "",
    group_name: null,
    auto_live: true,
    updated_at: null,
  };
  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT value_json FROM admin_settings WHERE key = ? LIMIT 1`,
        args: [WHATSAPP_SETTINGS_KEY],
      });
      const raw = rs.rows?.[0]?.value_json ? String(rs.rows[0].value_json) : "";
      if (raw) {
        const val = JSON.parse(raw) as Record<string, unknown>;
        const resolved: SavedWhatsAppSettings = {
          bridge_url: typeof val.bridge_url === "string" ? val.bridge_url.trim() : "",
          bridge_secret: typeof val.bridge_secret === "string" ? val.bridge_secret.trim() : "",
          group_jid: typeof val.group_jid === "string" ? val.group_jid.trim() : "",
          group_name: typeof val.group_name === "string" ? val.group_name : null,
          auto_live: typeof val.auto_live === "boolean" ? val.auto_live : true,
          updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
        };
        cachedWaSettings = { expiresAt: Date.now() + 15_000, value: resolved };
        return resolved;
      }
    }
  } catch {
    // fallback to Supabase
  }
  if (!supabase) return fallback;
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", WHATSAPP_SETTINGS_KEY)
      .maybeSingle();
    if (!error && data?.value && typeof data.value === "object") {
      const val = data.value as Record<string, unknown>;
      const resolved: SavedWhatsAppSettings = {
        bridge_url: typeof val.bridge_url === "string" ? val.bridge_url.trim() : "",
        bridge_secret: typeof val.bridge_secret === "string" ? val.bridge_secret.trim() : "",
        group_jid: typeof val.group_jid === "string" ? val.group_jid.trim() : "",
        group_name: typeof val.group_name === "string" ? val.group_name : null,
        auto_live: typeof val.auto_live === "boolean" ? val.auto_live : true,
        updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
      };
      cachedWaSettings = { expiresAt: Date.now() + 15_000, value: resolved };
      return resolved;
    }
  } catch {
    // non-fatal
  }
  return fallback;
}

async function saveWhatsAppSettings(
  partial: Partial<SavedWhatsAppSettings>
): Promise<SavedWhatsAppSettings> {
  const prev = await readSavedWhatsAppSettings(true);
  const next: SavedWhatsAppSettings = {
    bridge_url: partial.bridge_url !== undefined ? String(partial.bridge_url || "").trim() : prev.bridge_url,
    bridge_secret: partial.bridge_secret !== undefined ? String(partial.bridge_secret || "").trim() : prev.bridge_secret,
    group_jid: partial.group_jid !== undefined ? String(partial.group_jid || "").trim() : prev.group_jid,
    group_name: partial.group_name !== undefined ? partial.group_name : prev.group_name,
    auto_live: partial.auto_live !== undefined ? Boolean(partial.auto_live) : prev.auto_live,
    updated_at: new Date().toISOString(),
  };
  cachedWaSettings = { expiresAt: Date.now() + 15_000, value: next };
  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
        args: [WHATSAPP_SETTINGS_KEY, JSON.stringify(next), next.updated_at || new Date().toISOString()],
      });
    }
  } catch {
    // non-fatal
  }
  if (supabase) {
    try {
      await supabase
        .from("site_settings")
        .upsert({ key: WHATSAPP_SETTINGS_KEY, value: next }, { onConflict: "key" });
    } catch {
      // non-fatal
    }
  }
  return next;
}

async function resolveWhatsAppConfig() {
  const saved = await readSavedWhatsAppSettings();
  const bridgeUrl = (saved.bridge_url || process.env.WHATSAPP_BRIDGE_WEBHOOK_URL || "").trim();
  const bridgeSecret = (saved.bridge_secret || process.env.WHATSAPP_BRIDGE_SECRET || "").trim();
  const groupJid = (
    saved.group_jid ||
    process.env.WHATSAPP_COMMUNITY_RECIPIENT ||
    process.env.WHATSAPP_GROUP_ID ||
    process.env.WHATSAPP_DEFAULT_RECIPIENT ||
    ""
  ).trim();
  return {
    bridgeUrl,
    bridgeBaseUrl: normalizeBridgeBaseUrl(bridgeUrl),
    bridgeSendUrl: resolveBridgeSendUrl(bridgeUrl),
    bridgeSecret,
    groupJid,
    groupName: saved.group_name || null,
    autoLive: saved.auto_live,
  };
}

/**
 * Accepts numeric IDs (-100...), @handles, t.me/c/<group>/<msg> links,
 * Telegram Web hashes (#-100...), or public t.me/<username> links.
 * Rejects private invite links (t.me/+...) which Telegram Bot API cannot target directly.
 */
export function normalizeTelegramTargetInput(raw: string): string {
  const clean = (raw || "").trim();
  if (!clean) return "";
  if (/^-?\d+$/.test(clean)) return clean;
  if (/^@[A-Za-z0-9_]{4,}$/.test(clean)) return clean;

  const webHash = clean.match(/#(-?\d{6,})/);
  if (webHash?.[1]) return webHash[1];

  const privatePost = clean.match(/t\.me\/c\/(\d+)(?:\/\d+)?/i);
  if (privatePost?.[1]) return `-100${privatePost[1]}`;

  if (/t\.me\/(?:\+|joinchat\/)/i.test(clean)) {
    return "";
  }

  const publicUrl = clean.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})(?:[/?#].*)?$/i);
  if (publicUrl?.[1] && publicUrl[1].toLowerCase() !== "c") {
    return `@${publicUrl[1]}`;
  }
  return "";
}

async function ensureTelegramSettingsTable() {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    await client.execute(
      `CREATE TABLE IF NOT EXISTS admin_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    );
    return client;
  } catch {
    return null;
  }
}

async function readSavedTelegramSettings(forceRefresh = false): Promise<SavedTelegramSettings> {
  if (!forceRefresh && cachedTgSettings && Date.now() < cachedTgSettings.expiresAt) {
    return cachedTgSettings.value;
  }
  const fallback: SavedTelegramSettings = {
    target_chat_id: "",
    target_title: null,
    auto_live: process.env.BROADCAST_AUTO_LIVE !== "false",
    updated_at: null,
  };

  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT value_json FROM admin_settings WHERE key = ? LIMIT 1`,
        args: [TELEGRAM_SETTINGS_KEY],
      });
      const raw = rs.rows?.[0]?.value_json ? String(rs.rows[0].value_json) : "";
      if (raw) {
        const val = JSON.parse(raw) as Record<string, unknown>;
        const tid = normalizeTelegramTargetInput(String(val.target_chat_id || ""));
        if (tid || typeof val.auto_live === "boolean") {
          const resolved: SavedTelegramSettings = {
            target_chat_id: tid,
            target_title: typeof val.target_title === "string" ? val.target_title : null,
            auto_live: typeof val.auto_live === "boolean" ? val.auto_live : fallback.auto_live,
            updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
          };
          cachedTgSettings = { expiresAt: Date.now() + 15_000, value: resolved };
          return resolved;
        }
      }
    }
  } catch {
    // fallback to Supabase
  }

  if (!supabase) return fallback;
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", TELEGRAM_SETTINGS_KEY)
      .maybeSingle();
    if (!error && data?.value && typeof data.value === "object") {
      const val = data.value as Record<string, unknown>;
      const resolved: SavedTelegramSettings = {
        target_chat_id: normalizeTelegramTargetInput(String(val.target_chat_id || "")),
        target_title: typeof val.target_title === "string" ? val.target_title : null,
        auto_live: typeof val.auto_live === "boolean" ? val.auto_live : fallback.auto_live,
        updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
      };
      cachedTgSettings = { expiresAt: Date.now() + 15_000, value: resolved };
      return resolved;
    }
  } catch {
    // Non-fatal read fallback
  }
  return fallback;
}

async function saveTelegramSettings(
  partial: Partial<SavedTelegramSettings>
): Promise<SavedTelegramSettings> {
  const prev = await readSavedTelegramSettings(true);
  const next: SavedTelegramSettings = {
    target_chat_id:
      partial.target_chat_id !== undefined
        ? normalizeTelegramTargetInput(partial.target_chat_id)
        : prev.target_chat_id,
    target_title: partial.target_title !== undefined ? partial.target_title : prev.target_title,
    auto_live: partial.auto_live !== undefined ? partial.auto_live : prev.auto_live,
    updated_at: new Date().toISOString(),
  };
  cachedTgSettings = { expiresAt: Date.now() + 15_000, value: next };

  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
        args: [TELEGRAM_SETTINGS_KEY, JSON.stringify(next), next.updated_at || new Date().toISOString()],
      });
    }
  } catch {
    // non-fatal Turso persist
  }

  if (supabase) {
    try {
      await supabase
        .from("site_settings")
        .upsert({ key: TELEGRAM_SETTINGS_KEY, value: next }, { onConflict: "key" });
    } catch {
      // Non-fatal persistence
    }
  }
  return next;
}

function toSingleLineSeriousHeadline(raw: string, maxLen = 120): string {
  const cleaned = sanitizeEditorialText(raw || "", maxLen + 40)
    .replace(/\s+/g, " ")
    .replace(/^(breaking|urgent|alert|news)\s*[:\-–—|]+\s*/i, "")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 45 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

/**
 * Resolves the numerical chat ID or public @handle.
 * Checks explicit target, CRM-persisted target in site_settings, valid env target,
 * and auto-discovers + persists group/channel chats via Telegram getUpdates.
 */
async function resolveTelegramChatId(
  token: string,
  requestedTarget?: string,
  options?: { forceDiscover?: boolean }
): Promise<{ chatId: string; title?: string; source: "override" | "crm_saved" | "env" | "get_updates" | "unresolved" }> {
  const normalizedRequest = normalizeTelegramTargetInput(requestedTarget || "");
  if (!options?.forceDiscover && normalizedRequest) {
    return { chatId: normalizedRequest, source: "override" };
  }

  const saved = await readSavedTelegramSettings();
  const normalizedEnv = normalizeTelegramTargetInput(process.env.TELEGRAM_CHANNEL_ID || "");

  if (!options?.forceDiscover && saved.target_chat_id) {
    return {
      chatId: saved.target_chat_id,
      title: saved.target_title || undefined,
      source: "crm_saved",
    };
  }

  if (!options?.forceDiscover && normalizedEnv) {
    return { chatId: normalizedEnv, source: "env" };
  }

  if (token && token.includes(":")) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?limit=30&allowed_updates=${encodeURIComponent(JSON.stringify(["message", "channel_post", "my_chat_member", "chat_member"]))}`,
        { signal: AbortSignal.timeout(4000) }
      );
      const json: any = await res.json();
      if (json.ok && Array.isArray(json.result) && json.result.length > 0) {
        let fallbackPrivate: { chatId: string; title?: string } | null = null;
        for (let i = json.result.length - 1; i >= 0; i--) {
          const u = json.result[i];
          const chat =
            u.message?.forward_from_chat ||
            u.message?.forward_origin?.chat ||
            u.channel_post?.chat ||
            u.my_chat_member?.chat ||
            u.chat_member?.chat ||
            u.message?.chat;
          if (!chat?.id) continue;
          const chatType = String(chat.type || "").toLowerCase();
          const chatTitle = String(chat.title || chat.username || "").trim() || undefined;
          if (chatType === "supergroup" || chatType === "channel" || chatType === "group") {
            await saveTelegramSettings({
              target_chat_id: String(chat.id),
              target_title: chatTitle || null,
            });
            return { chatId: String(chat.id), title: chatTitle, source: "get_updates" };
          }
          if (!fallbackPrivate) {
            fallbackPrivate = { chatId: String(chat.id), title: chatTitle };
          }
        }
        if (fallbackPrivate && options?.forceDiscover) {
          return { chatId: fallbackPrivate.chatId, title: fallbackPrivate.title, source: "get_updates" };
        }
      }
    } catch {
      // Non-blocking
    }
  }

  if (saved.target_chat_id) {
    return { chatId: saved.target_chat_id, title: saved.target_title || undefined, source: "crm_saved" };
  }
  if (normalizedEnv) {
    return { chatId: normalizedEnv, source: "env" };
  }

  return {
    chatId: CANONICAL_TELEGRAM_GROUP_ID,
    title: "IFXTrades Desk Community (-1001650734043)",
    source: "crm_saved",
  };
}

export class BroadcastController {
  /**
   * Generates formatted message strings for Telegram (HTML) and WhatsApp (Markdown)
   */
  static formatMessageContent(type: string, options: {
    headline?: string;
    body?: string;
    cta_url?: string;
    macroItem?: any;
    calendarEvents?: any[];
  }) {
    const todayStr = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    if (type === "daily_brief") {
      const headline = options.headline || "Session Liquidity & Macro Desk Briefing";
      const customBody =
        options.body ||
        "Liquidity concentrates around scheduled central bank policy releases, G10 yield differentials, and London–New York session overlaps.";

      const telegram = sanitizeTelegramHtml(
        [
          `📈 <b>${escapeTgHtml(headline)}</b>`,
          `<i>${escapeTgHtml(todayStr)} · IFXTrades Market Desk</i>`,
          ``,
          escapeTgHtml(customBody),
          ``,
          `<blockquote><b>Desk Risk Protocol:</b> Verify economic release times, size from ATR stop distance, and protect daily drawdown thresholds.</blockquote>`,
        ].join("\n")
      );

      const whatsapp = buildHumanWhatsAppUpdate({
        topic: headline,
        summary: customBody,
        keyNumbers: ["Check economic release times & normalize size to current ATR stop distance."],
        questionPrompt: "What pairs or levels are on your watchlist for this session?",
        linkUrl: "https://www.ifxtrades.com/intelligence",
      });

      const social = unslopSocialCopy(`${headline}\n\n${customBody}\n\nhttps://www.ifxtrades.com/blog\n#Forex #XAUUSD #Macroeconomics`);

      return { headline, telegram, whatsapp, social };
    }

    if (type === "tradebook_spotlight") {
      const headline = options.headline || "MT5 READ-ONLY EXECUTION LOG & RISK GUARDRAILS";
      const customBody =
        options.body ||
        "Read-only MT5 sync paired with No-SL detection and pre-news volatility checks (free 5-trade sandbox; $10/30d Pro pass).";

      const telegram = sanitizeTelegramHtml(
        [
          `📒 <b>${escapeTgHtml(headline)}</b>`,
          ``,
          escapeTgHtml(customBody),
          ``,
          `<blockquote expandable>• Encrypted Read-Only MT5 &amp; Statement Sync\n• Automated No-SL &amp; Daily Drawdown Guardrails\n• <code>15m</code> Pre-News Volatility Warnings</blockquote>`,
        ].join("\n")
      );

      const whatsapp = buildHumanWhatsAppUpdate({
        topic: "Fixing the #1 funded-account drawdown leak",
        summary:
          "Most traders don't blow accounts on bad analysis — they blow them on one unlogged No-SL revenge ticket or entering 5 minutes before CPI.",
        keyNumbers: [
          "Read-only MT5 sync logs every entry & slippage automatically",
          "15m pre-news risk check + free 2-ticket sandbox ($10/30d full pass)",
        ],
        questionPrompt: "What cost you the most R-multiples last month: over-sizing or moving stops?",
        linkUrl: "https://www.ifxtrades.com/journal",
      });

      const social = unslopSocialCopy(`${headline}\n\n${customBody}\n\nhttps://www.ifxtrades.com/journal\n#TradingJournal #MT5 #ForexTraders #RiskManagement`);

      return { headline, telegram, whatsapp, social };
    }

    if (type === "macro_alert") {
      const headline = options.headline || options.macroItem?.headline || "HIGH-IMPACT MACRO INTELLIGENCE ALERT";
      const body =
        options.body ||
        options.macroItem?.summary ||
        "Central bank policy divergence and yield curve repricing elevate intraday volatility across G10 currencies and XAUUSD.";
      const bias = options.macroItem?.bias || "NEUTRAL";
      const symbols = options.macroItem?.relatedSymbols ? options.macroItem.relatedSymbols.join(", ") : "XAU/USD, EUR/USD, DXY";

      const telegram = sanitizeTelegramHtml(
        [
          `🚨 <b>MACRO BRIEF · ${escapeTgHtml(headline)}</b>`,
          ``,
          `<b>Assets:</b> <code>${escapeTgHtml(symbols)}</code>  |  <b>Bias:</b> <b>${escapeTgHtml(bias)}</b>`,
          ``,
          escapeTgHtml(body),
          ``,
          `<blockquote expandable><b>Execution Buffer:</b> Spread widening likely into active liquidity windows. Wait for top-of-book depth to normalize before market entries.</blockquote>`,
        ].join("\n")
      );

      const whatsapp = buildHumanWhatsAppUpdate({
        topic: headline,
        summary: body,
        keyNumbers: [`Watch: ${symbols} (${bias})`, "Wait for post-impulse spread normalization before entering."],
        questionPrompt: "Are you waiting for London/NY overlap confirmation on this move?",
        linkUrl: "https://www.ifxtrades.com/intelligence",
      });

      const social = unslopSocialCopy(`${headline}\n\n${body} (${symbols})\n\nhttps://www.ifxtrades.com/intelligence`);

      return { headline, telegram, whatsapp, social };
    }

    if (type === "calendar_alert") {
      const headline = options.headline || "UPCOMING TIER-1 ECONOMIC CATALYSTS";
      const body =
        options.body ||
        "• 13:30 UTC: US Non-Farm Payrolls & Unemployment Rate (USD)\n• 14:45 UTC: Global S&P Services PMI (USD, EUR)\n• 18:00 UTC: Central Bank Policy Commentary";

      const telegram = sanitizeTelegramHtml(
        [
          `⏱️ <b>CALENDAR MATRIX · ${escapeTgHtml(headline)}</b>`,
          `<i>Scheduled Macroeconomic Release Schedule</i>`,
          ``,
          escapeTgHtml(body),
          ``,
          `<blockquote><b>Prop Risk Protocol:</b> Check funded challenge news rules before executing within <code>2 minutes</code> of Tier-1 prints.</blockquote>`,
        ].join("\n")
      );

      const whatsapp = buildHumanWhatsAppUpdate({
        topic: headline,
        summary: body,
        keyNumbers: ["Liquidity thins inside the 2m release window — check stop buffers & prop rules."],
        linkUrl: "https://www.ifxtrades.com/calendar",
      });

      return {
        headline,
        telegram,
        whatsapp,
        social: unslopSocialCopy(`${headline}\n\n${body}\n\nhttps://www.ifxtrades.com/calendar`),
      };
    }

    if (type === "webinar_alert") {
      const headline = options.headline || "LIVE SUNDAY BRIEFING & SPONSORED WORKSHOP";
      const body =
        options.body ||
        "60-minute live session breaking down session liquidity sweeps, central bank yields, and <4.5% prop drawdown survival.";

      const telegram = sanitizeTelegramHtml(
        [
          `🎥 <b>LIVE WEBINAR · ${escapeTgHtml(headline)}</b>`,
          ``,
          escapeTgHtml(body),
          ``,
          `<blockquote><b>Access:</b> Free open-seat trader registration · Live Q&amp;A + Replay Archive included.</blockquote>`,
          ``,
          `<a href="https://www.ifxtrades.com/webinars">Reserve Your Free Seat &rarr;</a>`,
        ].join("\n")
      );

      const whatsapp = buildHumanWhatsAppUpdate({
        topic: headline,
        summary: body,
        keyNumbers: ["Open Q&A + replay archive included (no fee to join)."],
        questionPrompt: "Drop any pair or macro question you want broken down live.",
        linkUrl: "https://www.ifxtrades.com/webinars",
      });

      return {
        headline,
        telegram,
        whatsapp,
        social: unslopSocialCopy(`${headline}\n\n${body}\n\nhttps://www.ifxtrades.com/webinars`),
      };
    }

    // Default: Custom
    const headline = options.headline || "Session Liquidity & Risk Desk Note";
    const body = options.body || "Monitoring G10 yield differentials and session liquidity levels.";
    const cta = options.cta_url || "https://www.ifxtrades.com/intelligence";

    const telegram = sanitizeTelegramHtml(
      [
        `📌 <b>${escapeTgHtml(headline)}</b>`,
        ``,
        escapeTgHtml(body),
      ].join("\n")
    );
    const whatsapp = buildHumanWhatsAppUpdate({
      topic: headline,
      summary: body,
      linkUrl: cta,
    });

    return {
      headline,
      telegram,
      whatsapp,
      social: unslopSocialCopy(`${headline}\n\n${body}\n\n${cta}`),
    };
  }

  /**
   * GET /api/broadcast/status
   * Returns live status of Telegram bot token, channel target, WhatsApp webhook/API readiness.
   */
  static async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const cleanToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
      const hasValidTokenFormat = Boolean(cleanToken && cleanToken.includes(":"));
      const requestedTarget = (req.query.target_override as string) || "";
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;

      let telegramBotValid = false;
      let telegramBotUsername = "";
      let savedSettings: SavedTelegramSettings = {
        target_chat_id: "",
        target_title: null,
        auto_live: process.env.BROADCAST_AUTO_LIVE !== "false",
        updated_at: null,
      };
      let resolvedTarget: {
        chatId: string;
        title?: string;
        source: "override" | "crm_saved" | "env" | "get_updates" | "unresolved";
      } = {
        chatId: (requestedTarget || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl || "").trim(),
        source: "unresolved",
      };

      if (hasValidTokenFormat) {
        savedSettings = await readSavedTelegramSettings();
        try {
          const checkRes = await fetch(`https://api.telegram.org/bot${cleanToken}/getMe`, { signal: AbortSignal.timeout(3000) });
          const json: any = await checkRes.json();
          if (json.ok && json.result?.username) {
            telegramBotValid = true;
            telegramBotUsername = json.result.username;
          }
        } catch {
          // Non-blocking connectivity test
        }
        resolvedTarget = await resolveTelegramChatId(cleanToken, requestedTarget || undefined);
      }

      const shouldProbeWaConfig =
        hasValidTokenFormat ||
        Boolean((process.env.WHATSAPP_BRIDGE_WEBHOOK_URL || "").trim()) ||
        Boolean(req.headers?.["x-admin-key"] || req.headers?.authorization);

      const waConfig = shouldProbeWaConfig
        ? await resolveWhatsAppConfig()
        : {
            bridgeUrl: "",
            bridgeBaseUrl: "",
            bridgeSendUrl: "",
            bridgeSecret: "",
            groupJid: "",
            groupName: null as string | null,
            autoLive: true,
          };
      let waBridgeLiveState: { reachable: boolean; connected: boolean; phone?: string | null; pairing_code?: string | null } = {
        reachable: false,
        connected: false,
      };
      if (waConfig.bridgeBaseUrl) {
        try {
          const stRes = await fetch(`${waConfig.bridgeBaseUrl}/status`, {
            headers: waConfig.bridgeSecret ? { "x-ifx-bridge-secret": waConfig.bridgeSecret } : {},
            signal: AbortSignal.timeout(2200),
          });
          if (stRes.ok) {
            const stJson: any = await stRes.json().catch(() => ({}));
            waBridgeLiveState = {
              reachable: true,
              connected: Boolean(stJson?.connected),
              phone: stJson?.phone || null,
              pairing_code: stJson?.pairing_code || null,
            };
          }
        } catch {
          // non-fatal probe
        }
      }

      const fallbackDisplay = (savedSettings.target_chat_id || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl || "https://t.me/+rg9COtEYk2k3MTll").trim();

      const resolvedIsPostable = Boolean(
        resolvedTarget.chatId &&
          !resolvedTarget.chatId.startsWith("http") &&
          (/^-?\d+$/.test(resolvedTarget.chatId) || /^@[A-Za-z0-9_]{4,}$/.test(resolvedTarget.chatId))
      );
      const displayTarget = resolvedIsPostable
        ? resolvedTarget.title
          ? `${resolvedTarget.title} (${resolvedTarget.chatId})`
          : resolvedTarget.chatId
        : fallbackDisplay;

      // Check last dispatched broadcast (admin queue + social memory when configured; readSupabase fallback otherwise)
      let lastBroadcast: any = null;
      if (hasValidTokenFormat) {
        try {
          if (supabase) {
            const { data } = await supabase
              .from("notification_queue")
              .select("*")
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            if (data) lastBroadcast = data;
          }
        } catch {
          // Table fallback
        }
        if (!lastBroadcast) {
          try {
            const mem = await readSocialMemory();
            const latest = mem.find((m) => m.telegram_sent || m.whatsapp_sent);
            if (latest) {
              lastBroadcast = {
                id: latest.id,
                channel: "TELEGRAM",
                status: "SENT",
                sent_at: latest.sent_at,
                created_at: latest.sent_at,
                payload: {
                  role: latest.role,
                  headline: latest.headline,
                  asset_scope: latest.asset_scope,
                },
              };
            }
          } catch {
            // non-fatal
          }
        }
      } else {
        try {
          const { supabase: readSupabase } = await import("../../src/lib/supabase");
          const resQ = await readSupabase
            ?.from?.("notification_queue")
            ?.select?.("*")
            ?.order?.("created_at", { ascending: false })
            ?.limit?.(1)
            ?.single?.();
          if (resQ?.data) lastBroadcast = resQ.data;
        } catch {
          // non-fatal
        }
      }

      res.status(200).json({
        success: true,
        data: {
          telegram: {
            configured: !!cleanToken,
            connected: telegramBotValid && resolvedIsPostable,
            bot_online: telegramBotValid,
            bot_username: telegramBotUsername ? `@${telegramBotUsername}` : null,
            target_channel: displayTarget,
            raw_target_id: resolvedIsPostable ? resolvedTarget.chatId : null,
            target_title: resolvedTarget.title || savedSettings.target_title || null,
            source: resolvedTarget.source,
            needs_chat_id_resolution: !resolvedIsPostable,
            auto_live: savedSettings.auto_live && process.env.BROADCAST_AUTO_LIVE !== "false",
            status: !cleanToken
              ? "MISSING_BOT_TOKEN"
              : !resolvedIsPostable
                ? "GROUP_ID_REQUIRED"
                : telegramBotValid
                  ? "ONLINE"
                  : "CONFIGURED_TOKEN_CHECK_PENDING",
          },
          whatsapp: {
            configured:
              Boolean(waConfig.bridgeSendUrl) ||
              Boolean(
                waPhoneId &&
                  (process.env.WHATSAPP_CLOUD_TOKEN || waToken) &&
                  (waConfig.groupJid || process.env.WHATSAPP_DEFAULT_RECIPIENT)
              ) ||
              Boolean(n8nWebhook),
            connected: waBridgeLiveState.connected,
            bridge_reachable: waBridgeLiveState.reachable,
            bridge_configured: Boolean(waConfig.bridgeUrl),
            bridge_url: waConfig.bridgeBaseUrl || null,
            group_jid: waConfig.groupJid || null,
            group_name: waConfig.groupName || null,
            paired_phone: waBridgeLiveState.phone || null,
            auto_live: waConfig.autoLive,
            mode: waConfig.bridgeSendUrl
              ? "WHATSAPP_GROUP_BRIDGE"
              : (waPhoneId && (process.env.WHATSAPP_CLOUD_TOKEN || waToken))
                ? "META_CLOUD_API"
                : n8nWebhook
                  ? "N8N_AUTOMATION_BRIDGE"
                  : "1_CLICK_COMMUNITY_BLAST",
            target_community: BRANDING.whatsappCommunityUrl,
            status: waBridgeLiveState.connected
              ? "ONLINE_24_7"
              : waConfig.bridgeSendUrl
                ? "PAIRING_REQUIRED"
                : Boolean(waPhoneId && (process.env.WHATSAPP_CLOUD_TOKEN || waToken)) || Boolean(n8nWebhook)
                  ? "ONLINE"
                  : "BRIDGE_SETUP_NEEDED",
          },
          n8n_bridge: {
            configured: !!n8nWebhook,
            status: n8nWebhook ? "ONLINE" : "NOT_CONFIGURED"
          },
          linkedin: await (async () => {
            const liCtx = await resolveLinkedInCompanyContext({
              resolveOrgViaApi: false,
              allowRemoteDb: Boolean(cleanToken),
            });
            return {
              configured: Boolean((liCtx.orgUrn && liCtx.tokenConfigured) || liCtx.companyWebhook),
              company_only: true,
              personal_blocked: liCtx.personalUrnBlocked && !liCtx.orgUrn,
              author_urn: liCtx.orgUrn || null,
              org_name: liCtx.orgName,
              org_page_url: liCtx.orgPageUrl,
              newsletter_series_title: liCtx.newsletterTitle,
              auto_publish_newsletters: liCtx.autoPublishNewsletters,
              postiz_configured: Boolean(liCtx.companyWebhook),
              status: liCtx.orgUrn && liCtx.tokenConfigured
                ? "COMPANY_LIVE"
                : liCtx.companyWebhook
                  ? "WEBHOOK_READY"
                  : "COMPANY_URN_REQUIRED",
            };
          })(),
          ai_brain: {
            configured: Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY),
            provider: process.env.GEMINI_API_KEY ? "gemini-2.5-flash" : process.env.GROQ_API_KEY ? "groq-llama-3.3-70b" : "deterministic"
          },
          last_broadcast: lastBroadcast
        },
        error: null,
        meta: {
          timestamp: new Date().toISOString()
        }
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err.message || "Failed to retrieve broadcast status",
        meta: {},
      });
    }
  }

  /**
   * GET /api/broadcast/preview
   * Generates live preview for selected preset or custom input.
   */
  static async getPreview(req: Request, res: Response): Promise<void> {
    try {
      const type = (req.query.type as string) || "daily_brief";
      const headline = req.query.headline as string | undefined;
      const body = req.query.body as string | undefined;
      const cta_url = req.query.cta_url as string | undefined;

      const formatted = BroadcastController.formatMessageContent(type, {
        headline,
        body,
        cta_url
      });

      const whatsappDirectLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`;

      res.status(200).json({
        success: true,
        data: {
          type,
          headline: formatted.headline,
          telegram_html: formatted.telegram,
          whatsapp_text: formatted.whatsapp,
          social_post: formatted.social,
          whatsapp_direct_link: whatsappDirectLink,
          x_intent_link: `https://twitter.com/intent/tweet?text=${encodeURIComponent(formatted.social.slice(0, 275))}`,
          linkedin_share_link: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(formatted.social)}`
        },
        error: null,
        meta: {}
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err.message || "Failed to generate broadcast preview",
        meta: {}
      });
    }
  }

  /**
   * GET /api/broadcast/history
   * Fetches recent dispatch log from notification_queue.
   */
  static async getHistory(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const { data, error } = await supabase
        .from("notification_queue")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        res.status(200).json({
          success: true,
          data: [],
          error: null,
          meta: { warning: error.message }
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: data || [],
        error: null,
        meta: { count: Array.isArray(data) ? data.length : 0 }
      });
    } catch (err: any) {
      res.status(200).json({
        success: true,
        data: [],
        error: null,
        meta: { warning: err?.message || "Broadcast history unavailable" }
      });
    }
  }

  /**
   * POST /api/broadcast/dispatch
   * Dispatches the update to Telegram Bot, WhatsApp API/Webhook, and logs audit record.
   */
  static async dispatch(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;

    try {
      const payload: BroadcastPayload = req.body || {};
      const {
        channel = "ALL",
        type = "daily_brief",
        headline,
        body,
        target_override,
        cta_url,
        priority = "HIGH"
      } = payload;

      const formatted = BroadcastController.formatMessageContent(type, {
        headline,
        body,
        cta_url
      });

      const results: {
        telegram?: { sent: boolean; message_id?: string; error?: string; target?: string };
        whatsapp?: { sent: boolean; request_id?: string; mode?: string; direct_link?: string; error?: string };
        linkedin?: { sent: boolean; post_id?: string; error?: string };
        social?: { sent: boolean; provider?: string; error?: string; x_intent?: string };
      } = {};

      const cleanToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
      const tgChannel = (target_override || "").trim();
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;

      // ── 1. TELEGRAM DISPATCH ───────────────────────────────────────────────
      if (channel === "ALL" || channel === "TELEGRAM") {
        if (cleanToken && cleanToken.includes(":")) {
          const resolved = await resolveTelegramChatId(cleanToken, tgChannel || undefined);
          const finalChatId = resolved.chatId;
          if (!finalChatId || finalChatId.startsWith("http")) {
            results.telegram = {
              sent: false,
              error:
                "Invite links (t.me/+...) cannot receive Bot API posts directly. Open the Autonomous Telegram setup box to save your numeric group ID (-100...), @channel handle, or message link (t.me/c/...).",
              target: finalChatId,
            };
          } else {

            const dispatchCta = (cta_url || "").trim() || (type === "calendar_alert"
              ? "https://www.ifxtrades.com/calendar"
              : type === "webinar_alert"
                ? "https://www.ifxtrades.com/webinars"
                : type === "tradebook_spotlight"
                  ? "https://www.ifxtrades.com/journal"
                  : "https://www.ifxtrades.com/intelligence");
            const dispatchBtnLabel = type === "calendar_alert"
              ? "Economic Calendar"
              : type === "webinar_alert"
                ? "Webinar Schedule"
                : type === "tradebook_spotlight"
                  ? "Explore Tradebook"
                  : "Read Desk Brief";
            const tgOutcome = await dispatchRichTelegram({
              botToken: cleanToken,
              chatId: finalChatId,
              html: formatted.telegram,
              buttons: [[{ text: dispatchBtnLabel, url: dispatchCta }]],
            });
            results.telegram = tgOutcome.sent
              ? { sent: true, message_id: tgOutcome.message_id, target: tgOutcome.target }
              : {
                  sent: false,
                  error: `${tgOutcome.error || "Telegram API rejected message"}. If targeting a group, ensure @Ifxreal_bot is added as Administrator with 'Post Messages' permission.`,
                  target: tgOutcome.target,
                };
          }
        } else if (n8nWebhook) {
          // Dispatch via n8n automation webhook bridge
          try {
            await fetch(n8nWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event: "broadcast.dispatch",
                channel: "TELEGRAM",
                target: tgChannel || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl,
                text: formatted.telegram,
                type,
                timestamp: new Date().toISOString()
              }),
              signal: AbortSignal.timeout(5000)
            });
            results.telegram = {
              sent: true,
              message_id: `n8n_queued_${Date.now()}`,
              target: tgChannel
            };
          } catch (err: any) {
            results.telegram = {
              sent: false,
              error: `n8n webhook dispatch failed: ${err.message}`,
              target: tgChannel
            };
          }
        } else {
          results.telegram = {
            sent: false,
            error: "TELEGRAM_BOT_TOKEN not configured. Provide TELEGRAM_BOT_TOKEN to execute live bot dispatch.",
            target: tgChannel
          };
        }
      }

      // ── 2. WHATSAPP DISPATCH (Meta Cloud API -> Standalone Baileys Bridge -> n8n) ──
      if (channel === "ALL" || channel === "WHATSAPP") {
        const directLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`;
        const resolvedWa = await resolveWhatsAppConfig();
        const waBridgeUrl = resolvedWa.bridgeSendUrl;
        const waBridgeSecret = resolvedWa.bridgeSecret;
        const recipientTarget = (target_override || resolvedWa.groupJid || "").trim();

        if (waBridgeUrl) {
          try {
            const bridgeRes = await fetch(waBridgeUrl, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(waBridgeSecret ? { "x-ifx-bridge-secret": waBridgeSecret } : {}),
              },
              body: JSON.stringify({
                event: "whatsapp.group.broadcast",
                type,
                headline: formatted.headline,
                text: formatted.whatsapp,
                group_id: recipientTarget || process.env.WHATSAPP_GROUP_ID || undefined,
                timestamp: new Date().toISOString(),
              }),
              signal: AbortSignal.timeout(6000),
            });
            results.whatsapp = {
              sent: bridgeRes.ok,
              request_id: `bridge_${Date.now()}`,
              mode: "WHATSAPP_GROUP_BRIDGE",
              direct_link: directLink,
              ...(bridgeRes.ok ? {} : { error: `WhatsApp bridge returned HTTP ${bridgeRes.status}` }),
            };
          } catch (err: any) {
            results.whatsapp = {
              sent: false,
              mode: "WHATSAPP_GROUP_BRIDGE",
              error: `WhatsApp bridge dispatch failed: ${err.message}`,
              direct_link: directLink,
            };
          }
        } else if (waPhoneId && waToken && recipientTarget) {
          try {
            const waRes = await fetch(`https://graph.facebook.com/v19.0/${waPhoneId}/messages`, {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${waToken}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: recipientTarget,
                type: "text",
                text: { body: formatted.whatsapp }
              }),
              signal: AbortSignal.timeout(6000)
            });
            const waJson: any = await waRes.json();
            if (waRes.ok && waJson.messages?.[0]?.id) {
              results.whatsapp = {
                sent: true,
                request_id: waJson.messages[0].id,
                mode: "META_CLOUD_API",
                direct_link: directLink
              };
            } else {
              results.whatsapp = {
                sent: false,
                error: waJson.error?.message || "WhatsApp Cloud API error",
                direct_link: directLink
              };
            }
          } catch (err: any) {
            results.whatsapp = {
              sent: false,
              error: err.message,
              direct_link: directLink
            };
          }
        } else if (n8nWebhook) {
          try {
            await fetch(n8nWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event: "broadcast.dispatch",
                channel: "WHATSAPP",
                text: formatted.whatsapp,
                type,
                timestamp: new Date().toISOString()
              }),
              signal: AbortSignal.timeout(5000)
            });
            results.whatsapp = {
              sent: true,
              request_id: `n8n_queued_${Date.now()}`,
              mode: "N8N_AUTOMATION_BRIDGE",
              direct_link: directLink
            };
          } catch (err: any) {
            results.whatsapp = {
              sent: false,
              error: `n8n webhook dispatch failed: ${err.message}`,
              direct_link: directLink
            };
          }
        } else {
          results.whatsapp = {
            sent: false,
            mode: "UNCONFIGURED",
            direct_link: directLink,
            error: "Configure WHATSAPP_BRIDGE_WEBHOOK_URL or WHATSAPP_PHONE_NUMBER_ID + WHATSAPP_DEFAULT_RECIPIENT for automated WhatsApp dispatch."
          };
        }
      }

      // ── 2b. LINKEDIN DISPATCH (Explicit Company Newsletter Channel Only) ────────
      if (channel === "LINKEDIN") {
        const liText = `${formatted.headline}\n\n${body || formatted.whatsapp.replace(/[*_]/g, "")}`;
        results.linkedin = await publishToLinkedIn(liText, {
          title: formatted.headline,
          websiteUrl: (cta_url || "").trim() || "https://www.ifxtrades.com/blog",
        });
      }

      // ── 2c. POSTIZ / X / OMNICHANNEL WEBHOOK DISPATCH ───────────────────────
      if (channel === "ALL" || channel === "SOCIAL" || channel === "POSTIZ") {
        const postizWebhook = (process.env.POSTIZ_WEBHOOK_URL || process.env.X_WEBHOOK_URL || "").trim();
        const xIntent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(formatted.social.slice(0, 275))}`;
        if (postizWebhook) {
          try {
            const pRes = await fetch(postizWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event: "ifxtrades.social.post",
                type,
                headline: formatted.headline,
                text: formatted.social,
                cta_url: cta_url || "https://www.ifxtrades.com/journal",
                timestamp: new Date().toISOString(),
              }),
              signal: AbortSignal.timeout(5000),
            });
            results.social = {
              sent: pRes.ok,
              provider: process.env.POSTIZ_WEBHOOK_URL ? "POSTIZ_OPEN_SOURCE" : "X_WEBHOOK",
              x_intent: xIntent,
              ...(pRes.ok ? {} : { error: `Social webhook HTTP ${pRes.status}` }),
            };
          } catch (err: any) {
            results.social = { sent: false, provider: "WEBHOOK", error: err.message, x_intent: xIntent };
          }
        } else {
          results.social = {
            sent: false,
            provider: "1_CLICK_INTENT_READY",
            x_intent: xIntent,
            error: "Configure POSTIZ_WEBHOOK_URL or X_WEBHOOK_URL for zero-click auto-posting.",
          };
        }
      }

      // ── 3. RECORD IN NOTIFICATION QUEUE AUDIT TABLE ─────────────────────────
      try {
        await supabase.from("notification_queue").insert([{
          recipient: channel === "TELEGRAM" ? (tgChannel || "telegram") : channel === "LINKEDIN" ? "linkedin" : (BRANDING.whatsappCommunityUrl || "whatsapp"),
          channel,
          priority,
          payload: {
            type,
            headline: formatted.headline,
            telegram_snippet: formatted.telegram.slice(0, 150),
            whatsapp_snippet: formatted.whatsapp.slice(0, 150),
            results
          },
          status: (results.telegram?.sent || results.whatsapp?.sent || results.linkedin?.sent) ? "SENT" : "PENDING_CONFIGURATION",
          attempts: 1,
          sent_at: (results.telegram?.sent || results.whatsapp?.sent || results.linkedin?.sent) ? new Date().toISOString() : null
        }]);
      } catch {
        // Table logging is non-fatal
      }

      res.status(200).json({
        success: true,
        data: {
          broadcast_id: `bc_${Date.now()}`,
          channel,
          type,
          headline: formatted.headline,
          results,
          preview: {
            telegram_html: formatted.telegram,
            whatsapp_text: formatted.whatsapp,
            whatsapp_direct_link: `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`
          }
        },
        error: null,
        meta: {
          dispatched_at: new Date().toISOString()
        }
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err.message || "Failed to dispatch broadcast",
        meta: {}
      });
    }
  }

  /**
   * POST /api/broadcast/generate-ai-brief
   * Synthesizes a fresh human-voice briefing from live RSS wire & economic calendar via free LLM.
   */
  static async generateAiBrief(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const topicHint = typeof req.body?.topic === "string" ? req.body.topic : undefined;
      const brief = await generateHumanDeskBrief(topicHint);
      res.status(200).json({ success: true, data: brief, error: null, meta: {} });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || "Failed generating desk brief", meta: {} });
    }
  }

  /**
   * GET /api/broadcast/telegram-team
   * Lists recent dispatches from the autonomous Telegram Management Team.
   */
  static async getTeamHistory(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const [client, socialMemory] = await Promise.all([
        ensureTelegramTeamTable(),
        readSocialMemory(),
      ]);
      const adaptiveStrategy = selectAdaptiveHookStrategy(socialMemory);
      let tursoLogs: Array<{
        dedup_key: string;
        role: string;
        asset_scope: string;
        headline: string;
        message_id: string | null;
        status: string;
        sent_at: string;
      }> = [];
      if (client) {
        try {
          const rows = await client.execute(
            `SELECT dedup_key, role, asset_scope, headline, message_id, status, sent_at
             FROM crm_telegram_team_logs ORDER BY sent_at DESC LIMIT 30`
          );
          tursoLogs = (rows.rows || []).map((r: any) => ({
            dedup_key: String(r.dedup_key),
            role: String(r.role),
            asset_scope: String(r.asset_scope || "ALL"),
            headline: String(r.headline),
            message_id: r.message_id ? String(r.message_id) : null,
            status: String(r.status || "sent"),
            sent_at: String(r.sent_at),
          }));
        } catch {
          // continue with social memory
        }
      }

      const mergedMap = new Map<string, any>();
      for (const m of socialMemory) {
        if (!m.dedup_key) continue;
        mergedMap.set(m.dedup_key, {
          dedup_key: m.dedup_key,
          role: m.role,
          asset_scope: m.asset_scope,
          headline: m.headline,
          message_id: m.telegram_message_id,
          status: m.telegram_sent || m.whatsapp_sent ? "sent" : "staged",
          sent_at: m.sent_at,
          views: m.views,
          clicks: m.clicks,
          quality_score: m.quality_score,
          hook_style: m.hook_style,
          escalated: m.escalated,
          whatsapp_sent: m.whatsapp_sent,
        });
      }
      for (const row of tursoLogs) {
        if (!row.dedup_key || mergedMap.has(row.dedup_key)) continue;
        mergedMap.set(row.dedup_key, row);
      }
      const combinedLogs = Array.from(mergedMap.values())
        .sort((a, b) => Date.parse(b.sent_at || "") - Date.parse(a.sent_at || ""))
        .slice(0, 30);

      res.status(200).json({
        success: true,
        data: {
          logs: combinedLogs,
          memory: socialMemory.slice(0, 50),
          adaptive_strategy: adaptiveStrategy,
          turso_connected: Boolean(client),
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || "Failed loading Telegram team history", meta: {} });
    }
  }

  /**
   * Executes one scheduled or manual Autonomous Telegram Management Team cycle
   * across Forex, Gold, Crypto Majors, Tier-1 Economic Calendar alerts, and
   * Tradebook Pro / Custom Algo desk spotlights.
   */
  static async executeTelegramTeamCycle(options: {
    role?: TelegramTeamRole;
    force?: boolean;
    dryRun?: boolean;
    respectAutoSetting?: boolean;
  } = {}): Promise<{
    role: Exclude<TelegramTeamRole, "auto">;
    dedup_key: string;
    asset_scope: string;
    headline: string;
    telegram_html: string;
    dispatched: boolean;
    skipped_duplicate: boolean;
    telegram: Record<string, unknown>;
    whatsapp_text?: string;
    linkedin_text?: string;
    whatsapp_direct_link?: string;
    linkedin_share_link?: string;
    n8n_relay?: Record<string, unknown>;
    linkedin?: Record<string, unknown>;
    whatsapp_bridge?: Record<string, unknown>;
  }> {
    const requestedRole = options.role || "auto";
    const force = Boolean(options.force);
    const dryRun = Boolean(options.dryRun);

    if (options.respectAutoSetting && !force) {
      const savedSettings = await readSavedTelegramSettings();
      if (process.env.BROADCAST_AUTO_LIVE === "false" || !savedSettings.auto_live) {
        return {
          role: requestedRole === "auto" ? "news_wire_editor" : requestedRole,
          dedup_key: `paused:${new Date().toISOString().slice(0, 13)}`,
          asset_scope: "ALL",
          headline: "Auto-Pilot paused by CRM setting",
          telegram_html: "",
          dispatched: false,
          skipped_duplicate: false,
          telegram: { skipped: "auto_pilot_paused" },
        };
      }
    }

    const cycleKs = await BroadcastController.checkBroadcastKillSwitch();
    if (cycleKs.paused) {
      return {
        role: requestedRole === "auto" ? "news_wire_editor" : requestedRole,
        dedup_key: `paused:${new Date().toISOString().slice(0, 13)}`,
        asset_scope: "ALL",
        headline: "Broadcast paused by global kill switch",
        telegram_html: "",
        dispatched: false,
        skipped_duplicate: false,
        telegram: { skipped: cycleKs.reason || "broadcast_paused" },
      };
    }

    const client = await ensureTelegramTeamTable();

    const recentKeys = new Set<string>();
    let lastRole: string | null = null;
    const [socialMemory, memberCountSnapshot] = await Promise.all([
      readSocialMemory(),
      fetchTelegramMemberCount(),
    ]);
    for (const item of socialMemory) {
      if (item.dedup_key && (item.telegram_sent || item.whatsapp_sent || item.linkedin_sent)) {
        recentKeys.add(item.dedup_key);
      }
      if (!lastRole && item.role && (item.telegram_sent || item.whatsapp_sent || item.linkedin_sent)) {
        lastRole = item.role;
      }
    }
    if (client) {
      try {
        const prev = await client.execute(
          `SELECT dedup_key, role FROM crm_telegram_team_logs WHERE status = 'sent' ORDER BY sent_at DESC LIMIT 60`
        );
        for (const r of prev.rows || []) {
          if (r.dedup_key) recentKeys.add(String(r.dedup_key));
          if (!lastRole && r.role) lastRole = String(r.role);
        }
      } catch {
        // continue gracefully
      }
    }
    const adaptiveStrategy = selectAdaptiveHookStrategy(socialMemory);
    const dispatchId = crypto.randomBytes(6).toString("hex");
    const campaignTag = `soc_${dispatchId}`;
    const withSocialUtm = (baseUrl: string, platform: "telegram" | "whatsapp" | "linkedin") => {
      const sep = baseUrl.includes("?") ? "&" : "?";
      return `${baseUrl}${sep}utm_source=${platform}&utm_medium=community&utm_campaign=${campaignTag}`;
    };

    const nowMs = Date.now();
    const todayKey = new Date().toISOString().slice(0, 10);

    // 1. Gather upcoming Tier-1 calendar events
    let urgentCalendarEvent: {
      id: string;
      title: string;
      currency: string;
      country: string;
      impact: string;
      scheduled_at: string;
      forecast: string | null;
      previous: string | null;
      minsAway: number;
    } | null = null;

    try {
      const calEvents = await getLiveEconomicCalendar(false);
      const candidates = calEvents
        .filter((ev) => ev.impact === "high" || ev.impact === "medium")
        .map((ev) => {
          const ts = Date.parse(ev.scheduled_at);
          const minsAway = Number.isFinite(ts) ? Math.round((ts - nowMs) / 60000) : 9999;
          return { ...ev, minsAway };
        })
        .filter((ev) => ev.minsAway >= -15 && ev.minsAway <= 180)
        .sort((a, b) => a.minsAway - b.minsAway);

      const urgent = candidates.find((c) => c.impact === "high" && !recentKeys.has(`cal:${c.id}:${todayKey}`));
      if (urgent) {
        urgentCalendarEvent = urgent;
      } else if (requestedRole === "calendar_risk_officer") {
        const anyHigh = calEvents
          .filter((ev) => ev.impact === "high")
          .map((ev) => ({
            ...ev,
            minsAway: Number.isFinite(Date.parse(ev.scheduled_at))
              ? Math.round((Date.parse(ev.scheduled_at) - nowMs) / 60000)
              : 0,
          }))[0];
        if (anyHigh) urgentCalendarEvent = anyHigh;
      }
    } catch {
      // non-blocking calendar read
    }

    // 2. Gather live Forex/Gold/Crypto/Macro news wire
    const wireCandidates = await (async () => {
      try {
        const fresh = await refreshFreeNewsWire(false);
        if (fresh.length > 0) return fresh;
      } catch {
        // fallback below
      }
      return readWireArchiveItems({ limit: 20 })
        .then((res) => res.items)
        .catch(() => []);
    })();

    const cleanWire = wireCandidates.filter((item) => {
      if (!item.headline || containsForbiddenBranding(`${item.headline} ${item.summary}`)) {
        return false;
      }
      if (force) return true;
      const dupCheck = isDuplicateSocialHeadline(socialMemory, `wire:${item.id}`, item.headline, 48);
      return !recentKeys.has(`wire:${item.id}`) && !dupCheck.duplicate;
    });

    // 3. CEO Cadence & Anti-Spam Reach Governor (active in automatic scheduled runs)
    if (!force && !dryRun) {
      const sentRecords = socialMemory.filter((m) => m.telegram_sent);
      const todaySentCount = sentRecords.filter((m) => String(m.sent_at || "").startsWith(todayKey)).length;
      const latestSentMs = sentRecords[0]?.sent_at ? Date.parse(sentRecords[0].sent_at) : 0;
      const minsSinceLast = Number.isFinite(latestSentMs) && latestSentMs > 0
        ? Math.round((nowMs - latestSentMs) / 60000)
        : 9999;

      const isImminentHighCal = Boolean(urgentCalendarEvent && urgentCalendarEvent.minsAway <= 45);
      if (todaySentCount >= 6 && !isImminentHighCal) {
        return {
          role: requestedRole === "auto" ? "news_wire_editor" : requestedRole,
          dedup_key: `cap:${todayKey}`,
          asset_scope: "ALL",
          headline: "Daily reach protection cap reached",
          telegram_html: "",
          dispatched: false,
          skipped_duplicate: false,
          telegram: { skipped: "daily_reach_cap", today_sent: todaySentCount },
        };
      }
      const requiredCooldownMins = isImminentHighCal ? 20 : 90;
      if (minsSinceLast < requiredCooldownMins) {
        return {
          role: requestedRole === "auto" ? "news_wire_editor" : requestedRole,
          dedup_key: `cooldown:${todayKey}:${Math.floor(nowMs / (requiredCooldownMins * 60000))}`,
          asset_scope: "ALL",
          headline: `Cadence cooldown (${minsSinceLast}m/${requiredCooldownMins}m)`,
          telegram_html: "",
          dispatched: false,
          skipped_duplicate: false,
          telegram: { skipped: "cadence_cooldown", mins_since_last: minsSinceLast },
        };
      }
    }

    // 4. Determine CEO Orchestrator Team Role across specialists; LinkedIn uses IFXTrades Website Newsletters -> Company Page ONLY
    const liCompanyCtx = await resolveLinkedInCompanyContext();
    const hasLinkedInTransport = Boolean(
      ((liCompanyCtx.orgUrn && liCompanyCtx.tokenConfigured) || liCompanyCtx.companyWebhook) &&
      liCompanyCtx.autoPublishNewsletters
    );
    const todayRecordsAll = socialMemory.filter((m) => String(m.sent_at || "").startsWith(todayKey));
    const sentTodayTg = todayRecordsAll.filter((m) => m.telegram_sent);
    const liSlotState = getLinkedInDailySlotState(socialMemory, todayKey);
    const linkedinBlogSentToday = liSlotState.alreadySentBlog;
    const hasPollToday = sentTodayTg.some((m) => m.role === "growth_poll_strategist");
    const hasCommercialLast24h = socialMemory.some(
      (m) =>
        m.role === "commercial_desk_director" &&
        m.telegram_sent &&
        Number.isFinite(Date.parse(String(m.sent_at || ""))) &&
        nowMs - Date.parse(String(m.sent_at || "")) < 24 * 60 * 60 * 1000
    );

    const freshUnpostedWire = cleanWire.find(
      (w) =>
        !recentKeys.has(`wire:${w.id}`) &&
        !isDuplicateSocialHeadline(socialMemory, `wire:${w.id}`, w.headline, 24).duplicate
    );

    let selectedRole: Exclude<TelegramTeamRole, "auto"> = "news_wire_editor";
    if (requestedRole !== "auto") {
      selectedRole = requestedRole;
    } else if (urgentCalendarEvent && urgentCalendarEvent.minsAway <= 45) {
      selectedRole = "calendar_risk_officer";
    } else if (freshUnpostedWire) {
      selectedRole = "news_wire_editor";
    } else if (hasLinkedInTransport && !linkedinBlogSentToday) {
      selectedRole = "linkedin_thought_leader";
    } else {
      const rotationOrder: Array<Exclude<TelegramTeamRole, "auto" | "calendar_risk_officer">> = [
        "news_wire_editor",
        "market_forecast",
        "linkedin_thought_leader",
        "multi_market_pulse",
        "growth_poll_strategist",
        "commercial_desk_director",
      ];
      const normalizedLast =
        lastRole && rotationOrder.includes(lastRole as (typeof rotationOrder)[number])
          ? (lastRole as (typeof rotationOrder)[number])
          : null;
      const startIdx = normalizedLast ? (rotationOrder.indexOf(normalizedLast) + 1) % rotationOrder.length : 0;
      for (let step = 0; step < rotationOrder.length; step += 1) {
        const candidate = rotationOrder[(startIdx + step) % rotationOrder.length];
        if (candidate === "news_wire_editor" && cleanWire.length === 0) continue;
        if (candidate === "linkedin_thought_leader" && (!hasLinkedInTransport || linkedinBlogSentToday)) {
          continue;
        }
        if (candidate === "growth_poll_strategist" && hasPollToday) continue;
        if (candidate === "commercial_desk_director" && (hasCommercialLast24h || sentTodayTg.length === 0)) continue;
        selectedRole = candidate;
        break;
      }
    }

    const activeSessionLabel = resolveActiveTradingSessionLabel();
    const promoPool = [
      {
        id: "tradebook_pro",
        tag: "TRADEBOOK PRO ($10/30D)",
        headline: "Eliminate No-SL & Revenge-Trade Bleed Across MT5 Accounts",
        hookLine:
          "Connect any MT5 terminal via encrypted Read-Only Investor Bridge and flag unhedged drawdown exposure before it blows funded evaluations.",
        bullets: [
          "Instant MT5 quick-ticket tradebook + Read-Only Investor Bridge sync",
          "Automated No-SL & daily loss guardrail warnings (<4.5% prop-safe)",
          "15-minute pre-news catalyst alerts + free 2-ticket sandbox",
        ],
        ctaText: "Try 2-Ticket Free Demo",
        ctaUrl: withSocialUtm("https://www.ifxtrades.com/journal", "telegram"),
        secondaryText: "Compare Plans",
        secondaryUrl: withSocialUtm("https://www.ifxtrades.com/pricing", "telegram"),
      },
      {
        id: "bespoke_algo",
        tag: "CUSTOM ALGO ENGINEERING",
        headline: "White-Box MQL4, MQL5, Python & PineScript Delivery",
        hookLine:
          "Turn your verified trading rules into inspectable production code with 100% source ownership, spread filters, and calendar lockouts.",
        bullets: [
          "MQL4 / MQL5 Expert Advisors & cTrader FIX bridges built to spec",
          "Strict high-impact news pause & max-spread safety throttles",
          "Full transparent source code — zero locked black boxes",
        ],
        ctaText: "Request Algo Scope",
        ctaUrl: withSocialUtm("https://www.ifxtrades.com/algorithms", "telegram"),
        secondaryText: "Free Risk Auditor",
        secondaryUrl: withSocialUtm("https://www.ifxtrades.com/auditor", "telegram"),
      },
      {
        id: "risk_auditor",
        tag: "FREE STRATEGY AUDITOR",
        headline: "Stress-Test Any EA Before Risking Funded Capital",
        hookLine:
          "Paste MQL4, MQL5, Python, or PineScript logic for an automated audit covering martingale traps, news spikes, and <4.5% drawdown limits.",
        bullets: [
          "Detects hidden grid sizing and uncapped drawdown loops",
          "Evaluates spread & CPI/NFP slippage sensitivity",
          "100% Free with zero account credentials required",
        ],
        ctaText: "Audit Code Free",
        ctaUrl: withSocialUtm("https://www.ifxtrades.com/auditor", "telegram"),
        secondaryText: "Free Academy Track 01",
        secondaryUrl: withSocialUtm("https://www.ifxtrades.com/academy", "telegram"),
      },
      {
        id: "academy_and_webinars",
        tag: "QUANT ACADEMY & LIVE WEBINARS",
        headline: "Structured Execution Mechanics & Sunday Macro Briefings",
        hookLine:
          "Master session liquidity sweeps, non-Gaussian position sizing, and Tier-1 broker spread math across 6 interactive modules.",
        bullets: [
          "Track 01 Courses 100% Free across FX, Gold & Crypto Perps",
          "Sunday Live Macro Webinars + archived breakdown replays",
          "Direct 10-module FX, Gold & Liquidation Calculator Suite",
        ],
        ctaText: "Open Free Courses",
        ctaUrl: withSocialUtm("https://www.ifxtrades.com/academy", "telegram"),
        secondaryText: "Live Webinars",
        secondaryUrl: withSocialUtm("https://www.ifxtrades.com/webinars", "telegram"),
      },
    ];

    if (supabase) {
      try {
        const [{ data: upcomingWebinars }, { data: activeSponsors }] = await Promise.all([
          supabase
            .from("webinars")
            .select("id, title, summary, sponsor_broker_name, sponsor_brand_name, scheduled_at, status")
            .in("status", ["upcoming", "live", "published"])
            .order("scheduled_at", { ascending: true })
            .limit(1),
          supabase
            .from("banners")
            .select("id, title, description, link_url, metadata")
            .eq("is_active", true)
            .order("priority", { ascending: false })
            .limit(1),
        ]);

        const liveW = Array.isArray(upcomingWebinars) ? upcomingWebinars[0] : null;
        if (liveW && liveW.id && liveW.title && !containsForbiddenBranding(String(liveW.title))) {
          const sponsorTag = liveW.sponsor_brand_name || liveW.sponsor_broker_name;
          promoPool.unshift({
            id: `webinar_${String(liveW.id).slice(0, 12)}`,
            tag: liveW.status === "live" ? "LIVE SESSION NOW" : "UPCOMING WEBINAR",
            headline: sanitizeEditorialText(String(liveW.title), 110),
            hookLine: sanitizeEditorialText(
              String(liveW.summary || "Live institutional market structure breakdown, central bank yields, and Q&A workshop."),
              220
            ),
            bullets: [
              sponsorTag ? `Co-hosted with ${String(sponsorTag)} (Vetted Institutional Sponsor)` : "Live Macro & Liquidity Walkthrough",
              "Real-time scenario levels across Gold (XAUUSD) & G10 FX Majors",
              "Free trader seat + post-session replay access",
            ],
            ctaText: liveW.status === "live" ? "Join Live Stream" : "Reserve Free Seat",
            ctaUrl: withSocialUtm(`https://www.ifxtrades.com/webinars/${encodeURIComponent(String(liveW.id))}`, "telegram"),
            secondaryText: "Open Free Courses",
            secondaryUrl: withSocialUtm("https://www.ifxtrades.com/academy", "telegram"),
          });
        }

        const sp = Array.isArray(activeSponsors) ? activeSponsors[0] : null;
        if (sp && sp.title && sp.link_url && !containsForbiddenBranding(String(sp.title))) {
          const spHref = /^https?:\/\//i.test(String(sp.link_url))
            ? String(sp.link_url)
            : `https://www.ifxtrades.com${String(sp.link_url).startsWith("/") ? "" : "/"}${String(sp.link_url)}`;
          promoPool.push({
            id: `sponsor_${String(sp.id).slice(0, 12)}`,
            tag: "PARTNER SPOTLIGHT",
            headline: sanitizeEditorialText(String(sp.title), 110),
            hookLine: sanitizeEditorialText(
              String(sp.description || "Compare Tier-1 regulated ECN spreads, institutional execution desks, and volume rebates."),
              220
            ),
            bullets: [
              "Vetted Tier-1 regulated broker counterparty infrastructure",
              "Zero signal selling or custodial risk — direct broker execution",
              "Transparent spread & swap comparison across FX and Metals",
            ],
            ctaText: "View Partner Conditions",
            ctaUrl: withSocialUtm(spHref, "telegram"),
            secondaryText: "Compare Brokers",
            secondaryUrl: withSocialUtm("https://www.ifxtrades.com/brokers", "telegram"),
          });
        }
      } catch {
        // Non-blocking CRM promo hydration
      }
    }

    const promo = promoPool[Math.floor(Date.now() / (1000 * 60 * 30)) % promoPool.length];

    let dedupKey = `${selectedRole}:${todayKey}:${Math.floor(Date.now() / (1000 * 60 * 60))}`;
    let assetScope = "FX_CRYPTO_MACRO";
    let headline = "Global Macro & Cross-Asset Desk Update";
    let htmlBody = "";
    let linkedinText = "";
    let linkedinTargetUrl = "https://www.ifxtrades.com/blog";
    let linkedinDescription = "";
    let whatsappText = "";
    let telegramButtons: TelegramInlineButton[][] | undefined;
    let telegramPhotoUrl: string | undefined;
    let pollPayload: { question: string; options: string[] } | null = null;

    if (selectedRole === "growth_poll_strategist") {
      const selectedPoll = selectRotationPoll(recentKeys, todayKey);
      dedupKey = `poll:${selectedPoll.key}:${todayKey}`;
      assetScope = "COMMUNITY_POLL";
      headline = selectedPoll.headline;
      pollPayload = {
        question: selectedPoll.question,
        options: selectedPoll.options,
      };
      htmlBody = sanitizeTelegramHtml(
        `📊 <b>${escapeTgHtml(selectedPoll.headline)}</b>\n\n${escapeTgHtml(selectedPoll.question)}\n\n${selectedPoll.options.map((o) => `• ${escapeTgHtml(o)}`).join("\n")}`
      );
      linkedinText = unslopSocialCopy(`${selectedPoll.question}\n\n${selectedPoll.options.map((o, i) => `${i + 1}. ${o}`).join("\n")}\n\nhttps://www.ifxtrades.com/blog\n#Forex #Macroeconomics #RiskManagement`);
      whatsappText = buildHumanWhatsAppUpdate({
        topic: selectedPoll.question,
        summary: selectedPoll.options.map((o, i) => `${i + 1}. ${o}`).join("\n"),
        questionPrompt: "Reply with your number below — curious how everyone is positioning this session.",
      });
    } else if (selectedRole === "linkedin_thought_leader") {
      const { blogPillar, postPillar } = selectDailyLinkedInSlotPillars(new Date().getUTCDate());
      const useMarketPostSlot = liSlotState.alreadySentBlog && !liSlotState.alreadySentPost;
      const dailyBlog = useMarketPostSlot ? null : await ensureDailyOriginalBlogPost().catch(() => null);
      const liDraft = await generateLinkedInResearchPost(
        useMarketPostSlot
          ? {
              mode: "market_post",
              pillar: postPillar,
              newsletterTitle: liCompanyCtx.newsletterTitle,
            }
          : {
              mode: "blog_article",
              pillar: blogPillar,
              sourceSlug: dailyBlog?.slug,
              topicHint: dailyBlog?.title,
              sourceSummary: dailyBlog?.summary,
              newsletterTitle: liCompanyCtx.newsletterTitle,
            }
      );
      dedupKey = useMarketPostSlot ? liSlotState.postSlotKey : liSlotState.blogSlotKey;
      assetScope = liDraft.pillar.toUpperCase();
      headline = liDraft.headline;
      linkedinText = liDraft.post_text;
      linkedinTargetUrl =
        liDraft.cta_url ||
        (useMarketPostSlot
          ? "https://www.ifxtrades.com/intelligence"
          : dailyBlog?.slug
            ? `https://www.ifxtrades.com/blog/${encodeURIComponent(dailyBlog.slug)}`
            : "https://www.ifxtrades.com/blog");
      linkedinDescription = dailyBlog?.summary || liDraft.research_basis || headline;
      const cleanShareTarget = linkedinTargetUrl.split("?")[0] || linkedinTargetUrl;
      whatsappText = buildHumanWhatsAppUpdate({
        topic: liDraft.headline,
        summary: liDraft.post_text.split("\n\n")[0] || liDraft.research_basis,
        questionPrompt: "Curious how other desks handle this in live sizing — thoughts?",
        linkUrl: withSocialUtm(cleanShareTarget, "whatsapp"),
      });
      const leadParagraphs = liDraft.post_text
        .split("\n\n")
        .filter((p) => !p.startsWith("#") && !p.startsWith("http") && !p.startsWith("Follow IFXTrades"))
        .slice(0, 2);
      htmlBody = sanitizeTelegramHtml(
        [
          `<b>${escapeTgHtml(liDraft.pillar_label.toUpperCase())} · ${escapeTgHtml(liDraft.headline)}</b>`,
          ``,
          escapeTgHtml(leadParagraphs[0] || liDraft.research_basis),
          leadParagraphs[1] ? `\n<blockquote>${escapeTgHtml(leadParagraphs[1])}</blockquote>` : "",
        ]
          .filter(Boolean)
          .join("\n")
      );
      telegramButtons = [[{ text: "Read Desk Research", url: withSocialUtm(cleanShareTarget, "telegram") }]];
    } else if (selectedRole === "calendar_risk_officer" && urgentCalendarEvent) {
      dedupKey = `cal:${urgentCalendarEvent.id}:${todayKey}`;
      assetScope = urgentCalendarEvent.currency || "USD";
      headline = `${urgentCalendarEvent.currency} Volatility Alert: ${urgentCalendarEvent.title}`;
      const timeLabel =
        urgentCalendarEvent.minsAway <= 0
          ? "RELEASING NOW"
          : `T-${urgentCalendarEvent.minsAway}m`;
      const formattedCal = formatCalendarAlertTelegramHtml({
        currency: urgentCalendarEvent.currency,
        country: urgentCalendarEvent.country,
        title: urgentCalendarEvent.title,
        timeLabel,
        forecast: urgentCalendarEvent.forecast,
        previous: urgentCalendarEvent.previous,
        calendarUrl: withSocialUtm("https://www.ifxtrades.com/calendar", "telegram"),
      });
      htmlBody = formattedCal.html;
      telegramButtons = formattedCal.buttons;
      linkedinTargetUrl = "https://www.ifxtrades.com/calendar";
      linkedinText = unslopSocialCopy(
        `${headline} (${timeLabel})\n\nForecast: ${urgentCalendarEvent.forecast || "N/A"} vs Prior: ${urgentCalendarEvent.previous || "N/A"}. Orderbooks typically thin 10-15 minutes ahead of tier-one prints across XAUUSD and G10 crosses.\n\nhttps://www.ifxtrades.com/calendar\n#Macroeconomics #FXTrading #RiskManagement`
      );
      whatsappText = buildHumanWhatsAppUpdate({
        topic: `${headline} (${timeLabel})`,
        summary: `Forecast: ${urgentCalendarEvent.forecast || "N/A"} | Prior: ${urgentCalendarEvent.previous || "N/A"}. Spreads usually widen into the release window — check stop buffers before taking fresh risk.`,
        linkUrl: withSocialUtm("https://www.ifxtrades.com/calendar", "whatsapp"),
      });
    } else if (selectedRole === "market_forecast") {
      const [board, forecastBrief] = await Promise.all([
        getLiveMultiAssetBoard().catch(() => []),
        generateHumanDeskBrief(
          adaptiveStrategy.escalateIntensity
            ? "High-conviction FX Majors, XAUUSD Gold & BTCUSD directional liquidity scenarios and invalidation levels"
            : `${activeSessionLabel} Market Forecast for EURUSD, XAUUSD, GBPUSD, USDJPY & BTCUSD`
        ),
      ]);
      const bucket = `${todayKey}:${Math.floor(Date.now() / (1000 * 60 * 120))}`;
      dedupKey = `forecast:${bucket}`;
      assetScope = "FX_GOLD_MACRO_FORECAST";
      const rawForecastTitle = sanitizeEditorialText(forecastBrief.headline || "Session Market Forecast: EURUSD, XAUUSD & DXY Levels", 96);
      headline = applyHumanizerPass(rawForecastTitle).cleanedText || rawForecastTitle;
      const formattedForecast = formatSessionForecastTelegramHtml({
        sessionLabel: activeSessionLabel,
        headline,
        leadCommentary: forecastBrief.telegram_lead || headline,
        scenarioWatch: `${forecastBrief.telegram_scenario}\n• Risk Watch: ${forecastBrief.telegram_risk_note}`,
        quotes: board.slice(0, 5).map((s) => ({
          symbol: s.symbol,
          price: s.price,
          changePct: s.changePct,
        })),
        intelligenceUrl: withSocialUtm("https://www.ifxtrades.com/intelligence", "telegram"),
      });
      htmlBody = formattedForecast.html;
      telegramButtons = formattedForecast.buttons;
      linkedinTargetUrl = "https://www.ifxtrades.com/intelligence";
      linkedinText = unslopSocialCopy(`${headline}\n\n${forecastBrief.linkedin_text}`);
      whatsappText = buildHumanWhatsAppUpdate({
        topic: `${activeSessionLabel}: ${headline}`,
        summary: forecastBrief.whatsapp_text,
        keyNumbers: board.slice(0, 3).map((s) => `${s.symbol}: ${s.price} (${s.changePct >= 0 ? "+" : ""}${s.changePct.toFixed(2)}%)`),
        linkUrl: withSocialUtm("https://www.ifxtrades.com/intelligence", "whatsapp"),
      });
    } else if (selectedRole === "multi_market_pulse") {
      const board = await getLiveMultiAssetBoard().catch(() => []);
      const hourBucket = new Date().toISOString().slice(0, 13);
      dedupKey = `pulse:${hourBucket}`;
      assetScope = "FX_XAU_CRYPTO";
      headline = `${activeSessionLabel}: Cross-Asset Liquidity Tape`;
      const formattedPulse = formatCrossAssetPulseTelegramHtml({
        sessionLabel: activeSessionLabel,
        quotes: board.slice(0, 6).map((s) => ({
          symbol: s.symbol,
          price: s.price,
          changePct: s.changePct,
        })),
        intelligenceUrl: withSocialUtm("https://www.ifxtrades.com/intelligence", "telegram"),
      });
      htmlBody = formattedPulse.html;
      telegramButtons = [];
      linkedinTargetUrl = "https://www.ifxtrades.com/intelligence";
      linkedinText = unslopSocialCopy(
        `Session liquidity snapshot (${activeSessionLabel}):\n\n${board.slice(0, 4).map((s) => `• ${s.symbol}: ${s.price} (${s.changePct >= 0 ? "+" : ""}${s.changePct.toFixed(2)}%)`).join("\n")}\n\nComparing current spread depth against 20-period ATR before scaling intraday size.\n\nhttps://www.ifxtrades.com/intelligence\n#FXMarkets #Gold #Crypto #ExecutionQuality`
      );
      whatsappText = buildHumanWhatsAppUpdate({
        topic: `${activeSessionLabel} tape check`,
        summary: board.slice(0, 4).map((s) => `${s.symbol}: ${s.price} (${s.changePct >= 0 ? "+" : ""}${s.changePct.toFixed(2)}%)`).join(" | "),
        questionPrompt: "Which pair looks cleanest heading into the next overlap?",
        linkUrl: withSocialUtm("https://www.ifxtrades.com/intelligence", "whatsapp"),
      });
    } else if (selectedRole === "commercial_desk_director") {
      const halfDayBucket = `${todayKey}:${promo.id}`;
      dedupKey = `promo:${halfDayBucket}`;
      assetScope = "TRADEBOOK_AND_ALGO";
      headline = promo.headline;
      const formattedPromo = formatCommercialSpotlightTelegramHtml({
        tag: promo.tag,
        headline: promo.headline,
        hookLine: promo.hookLine,
        bullets: promo.bullets,
        ctaText: promo.ctaText,
        ctaUrl: promo.ctaUrl,
      });
      htmlBody = formattedPromo.html;
      telegramButtons = formattedPromo.buttons;
      linkedinTargetUrl = promo.ctaUrl.split("?")[0] || "https://www.ifxtrades.com/journal";
      linkedinText = unslopSocialCopy(`${headline}\n\n${promo.hookLine}\n\n${promo.ctaUrl}\n#TradingSystems #RiskManagement #FinTech`);
      whatsappText = buildHumanWhatsAppUpdate({
        topic: headline,
        summary: promo.hookLine,
        keyNumbers: promo.bullets.slice(0, 2),
        linkUrl: withSocialUtm(promo.ctaUrl.split("?")[0], "whatsapp"),
      });
    } else {
      const topWire = freshUnpostedWire || cleanWire[0];
      if (topWire) {
        dedupKey = `wire:${topWire.id}`;
        assetScope = topWire.primary_symbol || "MACRO";
        const persistedSeoDoc = await Promise.race([
          ensureRichBriefingForWireItem(topWire).catch(() => null),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
        ]);

        const rawWireTitle = toSingleLineSeriousHeadline(persistedSeoDoc?.title || topWire.headline, 110);
        headline = applyHumanizerPass(rawWireTitle).cleanedText || rawWireTitle;
        const impactTag = (topWire.impact || "high").toUpperCase();
        const candidateSummary =
          persistedSeoDoc?.summary &&
          persistedSeoDoc.summary.trim().length > 42 &&
          persistedSeoDoc.summary.trim().toLowerCase() !== headline.trim().toLowerCase()
            ? persistedSeoDoc.summary
            : topWire.summary &&
                topWire.summary.trim().length > 42 &&
                topWire.summary.trim().toLowerCase() !== topWire.headline.trim().toLowerCase()
              ? topWire.summary
              : `${topWire.headline}. Desk monitors ${assetScope} liquidity sensitivity, spread depth, and yield spillover ahead of active session overlap.`;
        const rawBriefSummary = sanitizeEditorialText(candidateSummary, 195);
        const briefSummary = applyHumanizerPass(rawBriefSummary).cleanedText || rawBriefSummary;
        const stableArticleKey = persistedSeoDoc?.slug || topWire.id;
        const articleBaseUrl = `https://www.ifxtrades.com/blog/${encodeURIComponent(stableArticleKey)}`;
        const tgUrl = withSocialUtm(articleBaseUrl, "telegram");
        const waUrl = withSocialUtm(articleBaseUrl, "whatsapp");

        const rawTakeaways = (topWire.paragraphs || [])
          .map((p) => sanitizeEditorialText(p, 140))
          .filter((p) => p.length > 35 && !p.startsWith(briefSummary.slice(0, 30)) && p.toLowerCase() !== headline.toLowerCase())
          .slice(0, 2);

        const formattedWire = formatNewsWireTelegramHtml({
          assetScope,
          impact: impactTag,
          headline,
          summary: briefSummary,
          articleUrl: tgUrl,
        });
        htmlBody = formattedWire.html;
        telegramButtons = formattedWire.buttons;
        telegramPhotoUrl = resolvePublicTelegramPhotoUrl(
          persistedSeoDoc?.image_url || topWire.image_url,
          topWire.category,
          headline
        );
        linkedinTargetUrl = articleBaseUrl;
        linkedinText = unslopSocialCopy(`${headline}\n\n${briefSummary}\n\n${articleBaseUrl}\n#Macroeconomics #FXTrading #Gold`);
        whatsappText = buildHumanWhatsAppUpdate({
          topic: `${assetScope}: ${headline}`,
          summary: briefSummary,
          keyNumbers: rawTakeaways,
          linkUrl: waUrl,
        });
      } else {
        const brief = await generateHumanDeskBrief("Forex Majors, XAUUSD Gold & Crypto BTC/ETH Market Briefing");
        dedupKey = `brief:${todayKey}:${Math.floor(Date.now() / (1000 * 60 * 90))}`;
        const rawBriefHead = sanitizeEditorialText(brief.headline, 120);
        headline = applyHumanizerPass(rawBriefHead).cleanedText || rawBriefHead;
        htmlBody = brief.telegram_html;
        telegramButtons = [[{ text: "Open Macro Desk", url: withSocialUtm("https://www.ifxtrades.com/intelligence", "telegram") }]];
        linkedinText = brief.linkedin_text;
        whatsappText = brief.whatsapp_text;
      }
    }

    if (containsForbiddenBranding(htmlBody)) {
      htmlBody = "<b>IFXTRADES MARKET DESK</b>\n\nLive macroeconomic headlines, economic calendar alerts, and Tradebook diagnostics: https://www.ifxtrades.com/intelligence";
    }

    const dupMemoryCheck = isDuplicateSocialHeadline(socialMemory, dedupKey, headline, 48);
    const alreadyPosted = !force && (recentKeys.has(dedupKey) || dupMemoryCheck.duplicate);
    if (alreadyPosted || dryRun) {
      return {
        role: selectedRole,
        dedup_key: dedupKey,
        asset_scope: assetScope,
        headline,
        telegram_html: htmlBody,
        dispatched: false,
        skipped_duplicate: alreadyPosted,
        telegram: { skipped: alreadyPosted ? "already_dispatched" : "dry_run" },
      };
    }

    const tgResult = pollPayload
      ? await sendDirectTelegramPoll(pollPayload.question, pollPayload.options)
      : await sendDirectTelegramHtml(htmlBody, {
          photoUrl: telegramPhotoUrl,
          buttons: telegramButtons,
        });
    const n8nWebhook = (process.env.N8N_WEBHOOK_URL || "").trim();
    let n8nRelay: Record<string, unknown> | undefined;
    if (n8nWebhook) {
      try {
        const relayRes = await fetch(n8nWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "telegram.team.dispatch",
            role: selectedRole,
            asset_scope: assetScope,
            headline,
            telegram_html: htmlBody,
            whatsapp_text: whatsappText,
            linkedin_text: linkedinText,
            timestamp: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(5000),
        });
        n8nRelay = { sent: relayRes.ok, status: relayRes.status };
      } catch (err: any) {
        n8nRelay = { sent: false, error: err?.message };
      }
    }

    let linkedinResult: { sent: boolean; post_id?: string; mode?: string; org_urn?: string; error?: string } | undefined;
    // LinkedIn publishes ONLY dedicated Website Newsletter Editions to the IFXTrades Company Page
    // and ALWAYS goes through atomic dispatch ownership so racing cron paths cannot double-post.
    const shouldPublishLinkedIn =
      hasLinkedInTransport &&
      selectedRole === "linkedin_thought_leader" &&
      linkedinText.trim().length >= 40;
    if (shouldPublishLinkedIn) {
      const liClaim = await acquireDispatchClaim(dedupKey);
      if (!liClaim.acquired && "reason" in liClaim) {
        linkedinResult = {
          sent: liClaim.state === "confirmed",
          post_id: liClaim.existing?.post_id || undefined,
          error: liClaim.reason,
        };
      } else if (liClaim.acquired && "ownerRunId" in liClaim) {
        try {
          const midKs = await BroadcastController.checkBroadcastKillSwitch();
          if (midKs.paused) {
            await transitionDispatchClaim(dedupKey, liClaim.ownerRunId, {
              state: "failed",
              error: midKs.reason || "broadcast_paused_mid_run",
            });
            linkedinResult = { sent: false, error: midKs.reason || "broadcast_paused_mid_run" };
          } else {
            await transitionDispatchClaim(dedupKey, liClaim.ownerRunId, { state: "attempted" });
            const resLi = await publishToLinkedIn(linkedinText, {
              title: headline,
              description: linkedinDescription || headline,
              websiteUrl: linkedinTargetUrl,
              pillar: assetScope,
            });
            const outcome = classifyDispatchOutcome(resLi);
            await transitionDispatchClaim(dedupKey, liClaim.ownerRunId, {
              state: outcome,
              post_id: resLi.post_id || null,
              error: resLi.error || null,
            });
            linkedinResult = resLi;
          }
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : "provider_error_timeout";
          const outcome = classifyDispatchOutcome({ sent: false, error: errMsg });
          await transitionDispatchClaim(dedupKey, liClaim.ownerRunId, { state: outcome, error: errMsg });
          releaseLocalClaimLockIfOwner(dedupKey, liClaim.ownerRunId);
          linkedinResult = { sent: false, error: outcome === "unknown" ? "provider_timeout_ambiguous_unknown" : errMsg };
        }
      }
    }

    const whatsappBridgeResult =
      selectedRole === "commercial_desk_director"
        ? { sent: false, mode: "skipped_promo_clutter" }
        : await dispatchWhatsAppCommunity(whatsappText, headline, campaignTag);

    const sentAt = new Date().toISOString();
    await appendSocialDispatchRecord({
      id: dispatchId,
      campaign_tag:
        selectedRole === "linkedin_thought_leader"
          ? dedupKey.startsWith("linkedin_daily_post:")
            ? "linkedin_auto_post"
            : "linkedin_auto_blog"
          : campaignTag,
      dedup_key: dedupKey,
      headline: headline.slice(0, 220),
      excerpt: htmlBody.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220),
      role: selectedRole,
      asset_scope: assetScope,
      hook_style: adaptiveStrategy.hookStyle,
      promo_id: promo.id,
      telegram_sent: Boolean(tgResult.sent),
      telegram_message_id: tgResult.message_id ? String(tgResult.message_id) : null,
      whatsapp_sent: Boolean(whatsappBridgeResult?.sent),
      linkedin_sent: Boolean(linkedinResult?.sent),
      linkedin_post_id: linkedinResult?.post_id ? String(linkedinResult.post_id) : null,
      linkedin_error: linkedinResult?.error ? String(linkedinResult.error) : null,
      member_count_snapshot: memberCountSnapshot,
      escalated: adaptiveStrategy.escalateIntensity,
      sent_at: sentAt,
    }).catch(() => null);
    if (client) {
      try {
        await client.execute({
          sql: `INSERT INTO crm_telegram_team_logs (dedup_key, role, asset_scope, headline, message_id, status, sent_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(dedup_key) DO UPDATE SET
                  message_id = excluded.message_id,
                  status = excluded.status,
                  sent_at = excluded.sent_at`,
          args: [
            dedupKey,
            selectedRole,
            assetScope,
            headline.slice(0, 220),
            tgResult.message_id ? String(tgResult.message_id) : null,
            tgResult.sent ? "sent" : "failed",
            sentAt,
          ],
        });
      } catch {
        // non-blocking
      }
    }

    try {
      await supabase.from("notification_queue").insert([{
        channel: "TELEGRAM",
        recipient_id: tgResult.target || process.env.TELEGRAM_CHANNEL_ID || "@Ifxreal_bot",
        payload: {
          type: `team_${selectedRole}`,
          headline,
          asset_scope: assetScope,
          message: htmlBody.slice(0, 500),
          dispatched_channels: ["TELEGRAM", ...(linkedinResult?.sent ? ["LINKEDIN"] : [])],
          results: { telegram: tgResult, n8n_relay: n8nRelay, linkedin: linkedinResult },
        },
        status: tgResult.sent ? "sent" : "failed",
        sent_at: tgResult.sent ? sentAt : null,
      }]);
    } catch {
      // non-blocking log mirror
    }

    return {
      role: selectedRole,
      dedup_key: dedupKey,
      asset_scope: assetScope,
      headline,
      telegram_html: htmlBody,
      whatsapp_text: whatsappText,
      linkedin_text: linkedinText,
      whatsapp_direct_link: `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`,
      linkedin_share_link: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(linkedinText)}`,
      dispatched: Boolean(tgResult.sent),
      skipped_duplicate: false,
      telegram: tgResult,
      n8n_relay: n8nRelay,
      linkedin: linkedinResult,
      whatsapp_bridge: whatsappBridgeResult,
    };
  }

  /**
   * POST /api/broadcast/telegram-team
   * Triggers a specific role or autonomous rotation of the Telegram Management Team from the CRM.
   */
  static async dispatchTeamUpdate(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const rawRole = String(req.body?.role || req.query?.role || "auto").trim();
      const allowedRoles: TelegramTeamRole[] = [
        "auto",
        "news_wire_editor",
        "market_forecast",
        "calendar_risk_officer",
        "multi_market_pulse",
        "commercial_desk_director",
        "growth_poll_strategist",
        "linkedin_thought_leader",
      ];
      const role: TelegramTeamRole = allowedRoles.includes(rawRole as TelegramTeamRole)
        ? (rawRole as TelegramTeamRole)
        : "auto";
      const force = req.body?.force !== false;
      const dryRun = Boolean(req.body?.dry_run);

      const outcome = await BroadcastController.executeTelegramTeamCycle({ role, force, dryRun });
      res.status(200).json({
        success: true,
        data: outcome,
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Telegram management team dispatch failed",
        meta: {},
      });
    }
  }

  /**
   * GET /api/cron/live-broadcaster
   * Automated broadcaster cron deploying the multi-role Telegram Management Team + Social bridges.
   */
  static async cronAutoBroadcast(req: Request, res: Response): Promise<void> {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    const adminSecret = (process.env.ADMIN_SECRET_KEY || "").trim();
    const rawAuth = req.headers["authorization"];
    const headerAuth = (Array.isArray(rawAuth) ? rawAuth[0] : rawAuth || "").trim();
    const rawAdmin = req.headers["x-admin-key"];
    const adminHeader = (Array.isArray(rawAdmin) ? rawAdmin[0] : rawAdmin || "").trim();
    const querySecret = String(req.query.secret || "").trim();
    const crmVerdict = await verifyCrmEndpointAccess(req, { permission: "broadcast" }).catch(() => ({ ok: false }));

    const isCronMatch = Boolean(cronSecret && (headerAuth === `Bearer ${cronSecret}` || querySecret === cronSecret));
    const isAdminMatch = Boolean(adminSecret && adminHeader === adminSecret);
    if (!isCronMatch && !isAdminMatch && !crmVerdict.ok) {
      res.status(401).json({ success: false, data: null, error: "Unauthorized cron secret", meta: {} });
      return;
    }

    try {
      const cronKs = await BroadcastController.checkBroadcastKillSwitch();
      if (cronKs.paused) {
        res.status(200).json({
          success: true,
          data: {
            mode: "PAUSED_BY_KILL_SWITCH",
            paused: true,
            reason: cronKs.reason || "broadcast_paused",
          },
          error: null,
          meta: {},
        });
        return;
      }

      const savedTgSettings = await readSavedTelegramSettings();
      const explicitDisabled =
        process.env.BROADCAST_AUTO_LIVE === "false" || !savedTgSettings.auto_live;
      const hasTelegramToken = Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim());
      const forceLive = process.env.BROADCAST_AUTO_LIVE === "true" || req.query.live === "true";

      if ((!forceLive && explicitDisabled) || (!hasTelegramToken && !forceLive)) {
        const [linkedinDaily, whatsappDaily] =
          process.env.BROADCAST_AUTO_LIVE !== "false"
            ? await Promise.all([
                BroadcastController.ensureDailyLinkedInCompanyDigest().catch(() => null),
                BroadcastController.ensureCuratedWhatsAppCommunityDigest().catch(() => null),
              ])
            : [null, null];
        const brief = await generateHumanDeskBrief();
        res.status(200).json({
          success: true,
          data: {
            mode: "APPROVAL_QUEUE_SHADOW",
            brief,
            linkedin_paused: process.env.BROADCAST_AUTO_LIVE === "false",
            linkedin_daily: linkedinDaily,
            whatsapp_daily: whatsappDaily,
            note: explicitDisabled
              ? "BROADCAST_AUTO_LIVE is paused (false)."
              : "Configure TELEGRAM_BOT_TOKEN (or set BROADCAST_AUTO_LIVE=true) to dispatch automatically.",
          },
          error: null,
          meta: {},
        });
        return;
      }

      const rawRole = String(req.query?.role || req.body?.role || "auto").trim();
      const role: TelegramTeamRole = [
        "auto",
        "news_wire_editor",
        "market_forecast",
        "calendar_risk_officer",
        "multi_market_pulse",
        "commercial_desk_director",
        "growth_poll_strategist",
        "linkedin_thought_leader",
      ].includes(rawRole)
        ? (rawRole as TelegramTeamRole)
        : "auto";

      const [teamOutcome, whatsappDaily] = await Promise.all([
        BroadcastController.executeTelegramTeamCycle({
          role,
          force: req.query.force === "true",
          dryRun: req.query.dry_run === "true",
        }),
        BroadcastController.ensureCuratedWhatsAppCommunityDigest().catch(() => null),
      ]);
      const linkedinDaily =
        teamOutcome?.linkedin?.sent
          ? { triggered: false, sent: true, reason: "dispatched_by_team_cycle", post_id: teamOutcome.linkedin.post_id }
          : await BroadcastController.ensureDailyLinkedInCompanyDigest().catch(() => null);

      // Also dispatch any due scheduled custom link promotions to Telegram cleanly (never spam WhatsApp)
      const promoQueue = await readPromoQueue();
      const nowMs = Date.now();
      let promosDispatched = 0;
      const updatedQueue = await Promise.all(
        promoQueue.map(async (promo) => {
          if (promo.status !== "queued") return promo;
          const schedMs = promo.scheduled_at ? Date.parse(promo.scheduled_at) : 0;
          if (schedMs && Number.isFinite(schedMs) && schedMs > nowMs) return promo;
          const promoBuilt = buildPromoTelegramPayload(promo);
          const sendRes = await sendDirectTelegramHtml(promoBuilt.html, {
            photoUrl: promoBuilt.photoUrl,
            buttons: promoBuilt.buttons,
          });
          let wasPinned = false;
          if (sendRes.sent) {
            promosDispatched += 1;
            const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
            if (promo.pin_message && tgToken && sendRes.target && sendRes.message_id) {
              wasPinned = await pinTelegramMessage(tgToken, sendRes.target, sendRes.message_id);
            }
          }
          return {
            ...promo,
            status: sendRes.sent ? ("sent" as const) : ("failed" as const),
            sent_at: sendRes.sent ? new Date().toISOString() : null,
            message_id: sendRes.message_id || null,
            pinned: wasPinned || promo.pinned,
          };
        })
      );
      if (promosDispatched > 0) {
        await writePromoQueue(updatedQueue);
      }

      res.status(200).json({
        success: true,
        data: {
          mode: "AUTO_LIVE_TELEGRAM_TEAM",
          promos_dispatched: promosDispatched,
          linkedin_daily: linkedinDaily,
          whatsapp_daily: whatsappDaily,
          ...teamOutcome,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || "Auto broadcaster error", meta: {} });
    }
  }

  /**
   * GET /api/broadcast/linkedin/company
   * Returns IFXTrades Company Page target state, personal-profile safety block,
   * first-party website newsletter sources, and recent LinkedIn Company dispatches.
   */
  static async getLinkedInCompanyManager(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const [ctx, sources, memory] = await Promise.all([
        resolveLinkedInCompanyContext(),
        listWebsiteNewsletterSources(16),
        readSocialMemory(),
      ]);
      const dispatches = memory
        .filter((m) => m.role === "linkedin_thought_leader" || Boolean(m.linkedin_sent) || Boolean(m.linkedin_error))
        .slice(0, 12);
      res.status(200).json({
        success: true,
        data: {
          company: {
            org_urn: ctx.orgUrn,
            org_name: ctx.orgName,
            org_page_url: ctx.orgPageUrl,
            newsletter_series_title: ctx.newsletterTitle,
            company_webhook_url: ctx.companyWebhook,
            auto_publish_newsletters: ctx.autoPublishNewsletters,
            personal_urn_blocked: ctx.personalUrnBlocked && !ctx.orgUrn,
            token_configured: ctx.tokenConfigured,
            company_ready: Boolean((ctx.orgUrn && ctx.tokenConfigured) || ctx.companyWebhook),
          },
          sources,
          dispatches,
        },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed loading LinkedIn Company Manager",
        meta: {},
      });
    }
  }

  /**
   * POST /api/broadcast/linkedin/company
   * Persists IFXTrades Company Organization ID/URN, newsletter series title, webhook, and auto-publish switch.
   */
  static async saveLinkedInCompanyManager(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const rawUrn = typeof req.body?.org_urn === "string" ? req.body.org_urn.trim() : undefined;
      if (rawUrn && rawUrn.toLowerCase().startsWith("urn:li:person:")) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Personal profile URNs (urn:li:person:...) are blocked. Enter the IFXTrades Company Organization ID or urn:li:organization:<ID>.",
          meta: {},
        });
        return;
      }
      if (rawUrn && !normalizeLinkedInOrgUrn(rawUrn)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Provide a numeric LinkedIn Company ID (e.g. 102345678) or urn:li:organization:<ID>.",
          meta: {},
        });
        return;
      }
      const saved = await saveLinkedInCompanyConfig({
        ...(rawUrn !== undefined ? { org_urn: rawUrn } : {}),
        ...(typeof req.body?.org_name === "string" ? { org_name: req.body.org_name } : {}),
        ...(typeof req.body?.org_page_url === "string" ? { org_page_url: req.body.org_page_url } : {}),
        ...(typeof req.body?.newsletter_series_title === "string"
          ? { newsletter_series_title: req.body.newsletter_series_title }
          : {}),
        ...(typeof req.body?.company_webhook_url === "string"
          ? { company_webhook_url: req.body.company_webhook_url }
          : {}),
        ...(typeof req.body?.auto_publish_newsletters === "boolean"
          ? { auto_publish_newsletters: req.body.auto_publish_newsletters }
          : {}),
      });
      res.status(200).json({
        success: true,
        data: saved,
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed saving LinkedIn Company settings",
        meta: {},
      });
    }
  }

  /**
   * POST /api/broadcast/linkedin/generate
   * Generates a full IFXTrades Website Newsletter edition strictly for the IFXTrades Company Page.
   */
  static async generateLinkedInDraft(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const rawPillar = String(req.body?.pillar || "").trim();
      const validPillars: LinkedInContentPillar[] = [
        "macro_regime",
        "quant_risk_math",
        "execution_telemetry",
        "algo_engineering",
        "b2b_fintech_growth",
      ];
      const pillar = validPillars.includes(rawPillar as LinkedInContentPillar)
        ? (rawPillar as LinkedInContentPillar)
        : undefined;
      const topicHint = typeof req.body?.topic === "string" ? req.body.topic.trim() : undefined;
      const sourceSlug = typeof req.body?.source_slug === "string" ? req.body.source_slug.trim() : undefined;
      const rawMode = String(req.body?.mode || "").trim();
      const mode: LinkedInPostMode = rawMode === "market_post" ? "market_post" : "blog_article";
      const liCtx = await resolveLinkedInCompanyContext();

      const draft = await generateLinkedInResearchPost({
        mode,
        pillar,
        topicHint,
        sourceSlug,
        newsletterTitle: liCtx.newsletterTitle,
      });
      res.status(200).json({
        success: true,
        data: {
          ...draft,
          org_page_url: liCtx.orgPageUrl,
          linkedin_share_link: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(draft.post_text)}`,
        },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed to generate IFXTrades Website Newsletter draft",
        meta: {},
      });
    }
  }

  /**
   * POST /api/broadcast/linkedin/publish
   * Publishes strictly to the IFXTrades Company Page (urn:li:organization:... or Company Webhook).
   */
  static async publishLinkedInPost(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const rawText = String(req.body?.post_text || req.body?.commentary || "").trim();
      const headline = sanitizeEditorialText(String(req.body?.headline || rawText.split("\n")[0] || "IFXTrades Desk Newsletter"), 140);
      const pillar = String(req.body?.pillar || "macro_regime").trim();
      const websiteUrl = typeof req.body?.website_url === "string" ? req.body.website_url.trim() : "https://www.ifxtrades.com/intelligence";
      const editionId = String(req.body?.edition_id || "")
        .trim()
        .replace(/[^a-zA-Z0-9._-]/g, "-")
        .slice(0, 120);
      const revisionRaw = req.body?.revision;
      const revision = revisionRaw === undefined || revisionRaw === null || revisionRaw === ""
        ? null
        : Math.max(1, Math.floor(Number(revisionRaw) || 0));

      if ((editionId && revision === null) || (!editionId && revision !== null)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "edition_id and revision must be supplied together for edition-scoped dispatch.",
          meta: {},
        });
        return;
      }

      const editionDispatchKey = editionId && revision
        ? `linkedin_edition:${editionId}:r${revision}`
        : "";
      if (editionDispatchKey) {
        const memory = await readSocialMemory();
        const existingDispatch = memory.find(
          (record) => record.dedup_key === editionDispatchKey && record.linkedin_sent
        );
        if (existingDispatch) {
          res.status(200).json({
            success: true,
            data: {
              sent: true,
              duplicate: true,
              reason: "already_published_edition_revision",
              edition_id: editionId,
              revision,
              post_id: existingDispatch.linkedin_post_id || null,
              sent_at: existingDispatch.sent_at,
            },
            error: null,
            meta: {},
          });
          return;
        }
      }

      if (rawText.length < 40) {
        res.status(400).json({
          success: false,
          data: null,
          error: "post_text must be at least 40 characters.",
          meta: {},
        });
        return;
      }

      const cleanText = unslopSocialCopy(rawText);
      const publishRes = await publishToLinkedIn(cleanText, {
        title: headline,
        websiteUrl,
        pillar,
      });
      const liCtx = await resolveLinkedInCompanyContext();

      await appendSocialDispatchRecord({
        id: `li_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
        campaign_tag: `linkedin_company_${pillar}`,
        dedup_key: editionDispatchKey || `linkedin:${new Date().toISOString().slice(0, 10)}:${pillar}:${Date.now()}`,
        headline,
        excerpt: cleanText.slice(0, 220),
        role: "linkedin_thought_leader",
        asset_scope: pillar.toUpperCase(),
        hook_style: "direct_utility",
        promo_id: null,
        telegram_sent: false,
        telegram_message_id: null,
        whatsapp_sent: false,
        linkedin_sent: Boolean(publishRes.sent),
        linkedin_post_id: publishRes.post_id || null,
        linkedin_error: publishRes.error || null,
        member_count_snapshot: null,
        escalated: false,
        sent_at: new Date().toISOString(),
      }).catch(() => null);

      res.status(200).json({
        success: true,
        data: {
          ...publishRes,
          headline,
          post_text: cleanText,
          org_page_url: liCtx.orgPageUrl,
          linkedin_share_link: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(cleanText)}`,
          edition_id: editionId || null,
          revision,
          duplicate: false,
        },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed to publish LinkedIn Company post",
        meta: {},
      });
    }
  }

/**
 * Checks env-level and DB-level global broadcast kill switches.
 * Production automated publishing ALWAYS FAILS CLOSED if the DB control row
 * (`ifx_distribution_control_state` id=1) cannot be positively verified
 * (`global_kill_switch === false && frozen === false`) — covering missing DB,
 * query timeout, missing row, permission errors, and malformed state.
 * Local development and test environments are explicitly separated unless
 * `simulateProduction: true` is passed for verification.
 */
  static async checkBroadcastKillSwitch(opts?: {
    simulateProduction?: boolean;
    timeoutMs?: number;
  }): Promise<{ paused: boolean; reason?: string }> {
    if (
      process.env.BROADCAST_AUTO_LIVE === "false" ||
      process.env.BROADCAST_KILL_SWITCH === "true" ||
      process.env.IFX_GLOBAL_KILL_SWITCH === "true"
    ) {
      return { paused: true, reason: "broadcast_paused_env" };
    }

    const isProd =
      opts?.simulateProduction === true ||
      (process.env.NODE_ENV === "production" &&
        process.env.VITEST !== "true" &&
        !process.env.JEST_WORKER_ID);

    if (!supabase) {
      return isProd
        ? { paused: true, reason: "broadcast_paused_production_db_unavailable" }
        : { paused: false };
    }

    const timeoutMs = opts?.timeoutMs ?? 4000;
    try {
      const dbPromise = supabase
        .from("ifx_distribution_control_state")
        .select("global_kill_switch, frozen")
        .eq("id", 1)
        .maybeSingle();

      const res = await Promise.race([
        dbPromise,
        new Promise<{ timedOut: true }>((resolve) =>
          setTimeout(() => resolve({ timedOut: true }), timeoutMs)
        ),
      ]);

      if (res && typeof res === "object" && "timedOut" in res && res.timedOut) {
        return isProd
          ? { paused: true, reason: "broadcast_paused_db_timeout" }
          : { paused: false };
      }

      const { data, error } = res as { data: unknown; error: unknown };
      if (error) {
        return isProd
          ? { paused: true, reason: "broadcast_paused_db_error" }
          : { paused: false };
      }
      if (!data || typeof data !== "object") {
        return isProd
          ? { paused: true, reason: "broadcast_paused_missing_control_row" }
          : { paused: false };
      }
      const row = data as Record<string, unknown>;
      if (typeof row.global_kill_switch !== "boolean" || typeof row.frozen !== "boolean") {
        return isProd
          ? { paused: true, reason: "broadcast_paused_malformed_control_state" }
          : { paused: false };
      }
      if (row.global_kill_switch === true || row.frozen === true) {
        return { paused: true, reason: "broadcast_paused_db_kill_switch" };
      }
      return { paused: false };
    } catch {
      return isProd
        ? { paused: true, reason: "broadcast_paused_db_exception" }
        : { paused: false };
    }
  }

  /**
   * Autonomous daily LinkedIn Company Page publisher with 2 distinct non-colliding slots:
   * - Slot A (`linkedin_daily_blog:${todayKey}`): Daily original Research Blog / Newsletter -> `/blog/<slug>`
   * - Slot B (`linkedin_daily_post:${todayKey}`): Standalone Market Desk insight post -> `/intelligence` or `/journal`
   */
  static async ensureDailyLinkedInCompanyDigest(): Promise<{
    triggered: boolean;
    sent: boolean;
    reason?: string;
    post_id?: string;
    blog: LinkedInDailySlotOutcome;
    post: LinkedInDailySlotOutcome;
  }> {
    try {
      const ks = await BroadcastController.checkBroadcastKillSwitch();
      if (ks.paused) {
        return {
          triggered: false,
          sent: false,
          reason: ks.reason || "broadcast_paused",
          blog: { sent: false, reason: ks.reason || "broadcast_paused" },
          post: { sent: false, reason: ks.reason || "broadcast_paused" },
        };
      }

      const liCtx = await resolveLinkedInCompanyContext();
      if (!liCtx.autoPublishNewsletters) {
        return {
          triggered: false,
          sent: false,
          reason: "auto_publish_disabled",
          blog: { sent: false, reason: "auto_publish_disabled" },
          post: { sent: false, reason: "auto_publish_disabled" },
        };
      }
      if (liCtx.personalUrnBlocked && !liCtx.orgUrn && !liCtx.companyWebhook) {
        return {
          triggered: false,
          sent: false,
          reason: "personal_profile_blocked",
          blog: { sent: false, reason: "personal_profile_blocked" },
          post: { sent: false, reason: "personal_profile_blocked" },
        };
      }
      if (!((liCtx.orgUrn && liCtx.tokenConfigured) || liCtx.companyWebhook)) {
        return {
          triggered: false,
          sent: false,
          reason: "linkedin_company_unconfigured",
          blog: { sent: false, reason: "linkedin_company_unconfigured" },
          post: { sent: false, reason: "linkedin_company_unconfigured" },
        };
      }

      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const utcHour = now.getUTCHours();
      const dayNum = now.getUTCDate();
      const memory = await readSocialMemory();
      const { blogSlotKey, postSlotKey, alreadySentBlog, alreadySentPost } =
        getLinkedInDailySlotState(memory, todayKey);

      if (alreadySentBlog && alreadySentPost) {
        return {
          triggered: false,
          sent: false,
          reason: "already_published_today",
          blog: { sent: false, reason: "already_published_today", dedup_key: blogSlotKey },
          post: { sent: false, reason: "already_published_today", dedup_key: postSlotKey },
        };
      }

      const { blogPillar, postPillar } = selectDailyLinkedInSlotPillars(dayNum);

      // Slot A — Daily Research Blog (`linkedin_daily_blog:${todayKey}`)
      let blogTriggered = false;
      let blogOutcome: LinkedInDailySlotOutcome = {
        sent: false,
        reason: "already_published_today",
        dedup_key: blogSlotKey,
      };

      if (!alreadySentBlog) {
        blogTriggered = true;
        const dailyBlog = await ensureDailyOriginalBlogPost().catch(() => null);
        const blogDraft = await generateLinkedInResearchPost({
          mode: "blog_article",
          pillar: blogPillar,
          sourceSlug: dailyBlog?.slug,
          topicHint: dailyBlog?.title,
          sourceSummary: dailyBlog?.summary,
          newsletterTitle: liCtx.newsletterTitle,
        });
        blogOutcome = await dispatchSingleLinkedInAutoSlot({
          slot: "blog",
          dedupKey: blogSlotKey,
          campaignTag: "linkedin_auto_blog",
          pillar: blogPillar,
          draft: blogDraft,
          description: dailyBlog?.summary || blogDraft.research_basis,
          fallbackUrl: dailyBlog?.slug
            ? `https://www.ifxtrades.com/blog/${encodeURIComponent(dailyBlog.slug)}`
            : "https://www.ifxtrades.com/blog",
        });
      }

      // Slot B — Market Desk Post (`linkedin_daily_post:${todayKey}`)
      let postTriggered = false;
      let postOutcome: LinkedInDailySlotOutcome = {
        sent: false,
        reason: alreadySentPost ? "already_published_today" : "before_second_window",
        dedup_key: postSlotKey,
      };

      const postWindowOpen = utcHour >= 13 || alreadySentBlog;
      if (!alreadySentPost && postWindowOpen) {
        postTriggered = true;
        const postDraft = await generateLinkedInResearchPost({
          mode: "market_post",
          pillar: postPillar,
          newsletterTitle: liCtx.newsletterTitle,
        });
        const defaultPostHub =
          postPillar === "execution_telemetry" || postPillar === "quant_risk_math"
            ? "https://www.ifxtrades.com/journal"
            : "https://www.ifxtrades.com/intelligence";
        postOutcome = await dispatchSingleLinkedInAutoSlot({
          slot: "post",
          dedupKey: postSlotKey,
          campaignTag: "linkedin_auto_post",
          pillar: postPillar,
          draft: postDraft,
          description: postDraft.research_basis,
          fallbackUrl: defaultPostHub,
        });
      }

      const anySent = Boolean(blogOutcome.sent || postOutcome.sent);
      const topReason = anySent
        ? undefined
        : blogOutcome.reason && blogOutcome.reason !== "already_published_today"
          ? blogOutcome.reason
          : postOutcome.reason;

      return {
        triggered: blogTriggered || postTriggered,
        sent: anySent,
        post_id: postOutcome.post_id || blogOutcome.post_id,
        reason: topReason,
        blog: blogOutcome,
        post: postOutcome,
      };
    } catch (err: any) {
      return {
        triggered: true,
        sent: false,
        reason: err?.message || "linkedin_auto_error",
        blog: { sent: false, reason: err?.message || "linkedin_auto_error" },
        post: { sent: false, reason: err?.message || "linkedin_auto_error" },
      };
    }
  }

  /**
   * Autonomous WhatsApp Community curated dispatcher:
   * 1. Daily Market-Open Desk Brief (once per UTC day, after 06:00 UTC)
   * 2. Weekend Live Webinar Reminder (Saturday & Sunday UTC, once per day)
   * Respects WHATSAPP_* env vars with deterministic non-500 fallback when unconfigured and zero promo clutter.
   */
  static async ensureCuratedWhatsAppCommunityDigest(): Promise<{
    triggered: boolean;
    market_open: { sent: boolean; reason?: string; mode?: string };
    weekend_webinar: { sent: boolean; reason?: string; mode?: string };
  }> {
    try {
      const ks = await BroadcastController.checkBroadcastKillSwitch();
      if (ks.paused) {
        return {
          triggered: false,
          market_open: { sent: false, reason: ks.reason || "broadcast_paused" },
          weekend_webinar: { sent: false, reason: ks.reason || "broadcast_paused" },
        };
      }

      const cfg = await resolveWhatsAppConfig();
      if (!cfg.autoLive) {
        return {
          triggered: false,
          market_open: { sent: false, reason: "whatsapp_auto_paused" },
          weekend_webinar: { sent: false, reason: "whatsapp_auto_paused" },
        };
      }

      const cloudToken = (process.env.WHATSAPP_CLOUD_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
      const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
      const n8nWebhook = (process.env.N8N_WEBHOOK_URL || "").trim();
      const hasTransport = Boolean(
        cfg.bridgeSendUrl || (cloudToken && phoneId && cfg.groupJid) || n8nWebhook
      );
      if (!hasTransport) {
        return {
          triggered: false,
          market_open: { sent: false, reason: "whatsapp_unconfigured", mode: "1_click_ready" },
          weekend_webinar: { sent: false, reason: "whatsapp_unconfigured", mode: "1_click_ready" },
        };
      }

      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const utcHour = now.getUTCHours();
      const utcDay = now.getUTCDay(); // 0 = Sunday, 6 = Saturday
      const memory = await readSocialMemory();

      let marketOpenOutcome: { sent: boolean; reason?: string; mode?: string } = {
        sent: false,
        reason: "before_market_open_window",
      };
      const marketOpenKey = `whatsapp_market_open:${todayKey}`;
      const alreadySentMarketOpen = memory.some(
        (m) => m.dedup_key === marketOpenKey && m.whatsapp_sent
      );

      if (alreadySentMarketOpen) {
        marketOpenOutcome = { sent: false, reason: "already_sent_today" };
      } else if (utcHour >= 6) {
        const [board, brief] = await Promise.all([
          getLiveMultiAssetBoard().catch(() => []),
          generateHumanDeskBrief(
            `${resolveActiveTradingSessionLabel()} Market Open: EURUSD, XAUUSD, GBPUSD, USDJPY & BTCUSD key levels`
          ),
        ]);
        const cleanBriefSummary = brief.whatsapp_text
          .split("\n\n")
          .filter((p) => p.trim() && !p.trim().endsWith("?"))
          .slice(0, 2)
          .join("\n\n");
        const marketOpenText = buildHumanWhatsAppUpdate({
          topic: `Market Open Desk Brief (${todayKey})`,
          summary: cleanBriefSummary || brief.telegram_lead,
          keyNumbers: board
            .slice(0, 3)
            .map((s) => `${s.symbol}: ${s.price} (${s.changePct >= 0 ? "+" : ""}${s.changePct.toFixed(2)}%)`),
          questionPrompt: "Which pair or yield level is on your radar for the open?",
          linkUrl: `https://www.ifxtrades.com/intelligence?utm_source=whatsapp&utm_medium=community&utm_campaign=market_open_${todayKey}`,
        });
        const sendRes = await dispatchWhatsAppCommunity(
          marketOpenText,
          `Market Open Desk Brief (${todayKey})`,
          `wa_market_open_${todayKey}`
        );
        marketOpenOutcome = {
          sent: Boolean(sendRes.sent),
          mode: typeof sendRes.mode === "string" ? sendRes.mode : undefined,
          reason: typeof sendRes.error === "string" ? sendRes.error : undefined,
        };
        await appendSocialDispatchRecord({
          id: `wa_open_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
          campaign_tag: `wa_market_open_${todayKey}`,
          dedup_key: marketOpenKey,
          headline: `Market Open Desk Brief (${todayKey})`,
          excerpt: marketOpenText.slice(0, 220),
          role: "market_forecast",
          asset_scope: "MARKET_OPEN",
          hook_style: "direct_utility",
          promo_id: null,
          telegram_sent: false,
          telegram_message_id: null,
          whatsapp_sent: Boolean(sendRes.sent),
          linkedin_sent: false,
          linkedin_post_id: null,
          linkedin_error: null,
          member_count_snapshot: null,
          escalated: false,
          sent_at: new Date().toISOString(),
        }).catch(() => null);
      }

      let webinarOutcome: { sent: boolean; reason?: string; mode?: string } = {
        sent: false,
        reason: "weekday_skipped",
      };
      const isWeekend = utcDay === 0 || utcDay === 6;
      const webinarKey = `whatsapp_webinar_reminder:${todayKey}`;
      const alreadySentWebinar = memory.some(
        (m) => m.dedup_key === webinarKey && m.whatsapp_sent
      );

      if (isWeekend) {
        if (alreadySentWebinar) {
          webinarOutcome = { sent: false, reason: "already_sent_today" };
        } else {
          let liveW: { id?: string; title?: string; summary?: string } | null = null;
          if (supabase) {
            try {
              const { data } = await supabase
                .from("webinars")
                .select("id, title, summary, scheduled_at, status")
                .in("status", ["upcoming", "live", "published"])
                .order("scheduled_at", { ascending: true })
                .limit(1);
              liveW = Array.isArray(data) && data[0] ? data[0] : null;
            } catch {
              // non-fatal webinar lookup
            }
          }
          const webinarTitle =
            liveW?.title && !containsForbiddenBranding(String(liveW.title))
              ? sanitizeEditorialText(String(liveW.title), 100)
              : "Sunday Live Macro & Liquidity Breakdown";
          const webinarSummary =
            liveW?.summary && !containsForbiddenBranding(String(liveW.summary))
              ? sanitizeEditorialText(String(liveW.summary), 240)
              : "Live walkthrough of weekly G10 FX, XAUUSD real-yield levels, and upcoming Tier-1 macro calendar catalysts.";
          const webinarBaseUrl = liveW?.id
            ? `https://www.ifxtrades.com/webinars/${encodeURIComponent(String(liveW.id))}`
            : "https://www.ifxtrades.com/webinars";
          const webinarText = buildHumanWhatsAppUpdate({
            topic: `Weekend Live Session: ${webinarTitle}`,
            summary: webinarSummary,
            questionPrompt: "Drop any pairs or macro levels you want covered live.",
            linkUrl: `${webinarBaseUrl}?utm_source=whatsapp&utm_medium=community&utm_campaign=weekend_webinar_${todayKey}`,
          });
          const sendRes = await dispatchWhatsAppCommunity(
            webinarText,
            webinarTitle,
            `wa_webinar_${todayKey}`
          );
          webinarOutcome = {
            sent: Boolean(sendRes.sent),
            mode: typeof sendRes.mode === "string" ? sendRes.mode : undefined,
            reason: typeof sendRes.error === "string" ? sendRes.error : undefined,
          };
          await appendSocialDispatchRecord({
            id: `wa_web_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
            campaign_tag: `wa_webinar_${todayKey}`,
            dedup_key: webinarKey,
            headline: webinarTitle,
            excerpt: webinarText.slice(0, 220),
            role: "news_wire_editor",
            asset_scope: "WEEKEND_WEBINAR",
            hook_style: "direct_utility",
            promo_id: null,
            telegram_sent: false,
            telegram_message_id: null,
            whatsapp_sent: Boolean(sendRes.sent),
            linkedin_sent: false,
            linkedin_post_id: null,
            linkedin_error: null,
            member_count_snapshot: null,
            escalated: false,
            sent_at: new Date().toISOString(),
          }).catch(() => null);
        }
      }

      return {
        triggered: true,
        market_open: marketOpenOutcome,
        weekend_webinar: webinarOutcome,
      };
    } catch (err: any) {
      return {
        triggered: true,
        market_open: { sent: false, reason: err?.message || "whatsapp_digest_error" },
        weekend_webinar: { sent: false, reason: err?.message || "whatsapp_digest_error" },
      };
    }
  }

  /**
   * GET /api/broadcast/daily-report
   * Aggregates today's end-of-day Social Media Boss delivery ledger across Telegram, LinkedIn & WhatsApp.
   */
  static async getDailyReport(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      const memory = await readSocialMemory();
      const todayRecords = memory.filter((r) => String(r.sent_at || "").startsWith(todayKey));

      const telegramToday = todayRecords.filter((r) => r.telegram_sent);
      const telegramNews = telegramToday.filter((r) => r.role === "news_wire_editor").length;
      const telegramPromos = telegramToday.filter((r) => r.role === "commercial_desk_director").length;
      const telegramForecasts = telegramToday.filter((r) => r.role === "market_forecast" || r.role === "multi_market_pulse").length;
      const telegramPolls = telegramToday.filter((r) => r.role === "growth_poll_strategist").length;
      const linkedinToday = todayRecords.filter((r) => r.linkedin_sent && isLinkedInPostId(r.linkedin_post_id));
      const linkedinPostCount = new Set(linkedinToday.map((r) => r.linkedin_post_id)).size;
      const linkedinErrorsToday = todayRecords.filter((r) => Boolean(r.linkedin_error));
      const whatsappToday = todayRecords.filter((r) => r.whatsapp_sent);

      const eodSummary = `Today (${todayKey}): Telegram delivered ${telegramToday.length} updates (${telegramNews} news, ${telegramPromos} promos, ${telegramForecasts} forecasts/pulse, ${telegramPolls} polls) · LinkedIn: ${linkedinPostCount} confirmed posts · WhatsApp Community: ${whatsappToday.length} automated bridge dispatches.`;

      res.status(200).json({
        success: true,
        data: {
          date: todayKey,
          eod_summary: eodSummary,
          telegram: {
            total: telegramToday.length,
            news: telegramNews,
            promos: telegramPromos,
            forecasts: telegramForecasts,
            polls: telegramPolls,
          },
          linkedin: {
            total: linkedinPostCount,
            errors: linkedinErrorsToday.length,
            last_error: linkedinErrorsToday[0]
              ? describeLinkedInDelivery({ sent: false, error: linkedinErrorsToday[0].linkedin_error }).status
              : null,
            pillars: Array.from(new Set(linkedinToday.map((r) => r.asset_scope))).filter(Boolean),
          },
          whatsapp: {
            total: whatsappToday.length,
          },
        },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed to generate daily social report",
        meta: {},
      });
    }
  }

  /**
   * POST /api/broadcast/telegram-config
   * Persists the Telegram target group/channel ID and 24/7 auto-live switch into Supabase site_settings,
   * auto-detects group IDs from recent bot updates, and optionally sends a verification card.
   */
  static async saveTelegramConfig(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const action = String(req.body?.action || "save").trim().toLowerCase();
      const rawTarget = String(req.body?.target_channel || "").trim();
      const autoLiveBody = typeof req.body?.auto_live === "boolean" ? req.body.auto_live : undefined;
      const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();

      if (action === "detect") {
        const discovered = await resolveTelegramChatId(token, undefined, { forceDiscover: true });
        if (autoLiveBody !== undefined) {
          await saveTelegramSettings({ auto_live: autoLiveBody });
        }
        const ok =
          Boolean(discovered.chatId) &&
          !discovered.chatId.startsWith("http") &&
          (/^-?\d+$/.test(discovered.chatId) || /^@[A-Za-z0-9_]{4,}$/.test(discovered.chatId));

        res.status(200).json({
          success: true,
          data: {
            discovered: ok,
            target_chat_id: ok ? discovered.chatId : null,
            target_title: discovered.title || null,
            source: discovered.source,
            message: ok
              ? `Detected & saved group ${discovered.title || discovered.chatId}.`
              : "No recent group message seen by @Ifxreal_bot yet. Make @Ifxreal_bot an Admin in your Telegram group and send one message inside the group (e.g. hi), then click Detect again — or paste a copied message link (t.me/c/...) directly.",
          },
          error: null,
          meta: {},
        });
        return;
      }

      const normalized = rawTarget ? normalizeTelegramTargetInput(rawTarget) : undefined;
      if (rawTarget && !normalized) {
        res.status(400).json({
          success: false,
          data: null,
          error:
            "Invite links (t.me/+...) cannot be targeted directly by bots. Paste your group's message link (t.me/c/...), numeric group ID (-100...), or public @channel username.",
          meta: {},
        });
        return;
      }

      const saved = await saveTelegramSettings({
        ...(normalized !== undefined ? { target_chat_id: normalized, target_title: normalized } : {}),
        ...(autoLiveBody !== undefined ? { auto_live: autoLiveBody } : {}),
      });

      let testResult: Record<string, unknown> | null = null;
      if (action === "test" || req.body?.send_test === true) {
        testResult = await sendDirectTelegramHtml(
          [
            `✅ <b>IFXTRADES AUTO-PILOT CONNECTED</b>`,
            ``,
            `Telegram Management Team is live. Breaking macro headlines (1-line alerts + brief), session forecasts, and T-15m economic warnings will publish here automatically.`,
            ``,
            `<a href="https://www.ifxtrades.com/intelligence">Open Institutional Wire &rarr;</a>`,
          ].join("\n")
        );
      }

      res.status(200).json({
        success: true,
        data: {
          settings: saved,
          test_result: testResult,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed saving Telegram configuration",
        meta: {},
      });
    }
  }

  /**
   * POST /api/broadcast/whatsapp-config
   * Saves WhatsApp Community bridge URL, secret, target Group JID, and 24/7 auto_live setting,
   * and optionally sends a live verification note to the selected WhatsApp Community Group.
   */
  static async saveWhatsAppConfig(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const action = String(req.body?.action || "save").trim().toLowerCase();
      const partial: Partial<SavedWhatsAppSettings> = {};
      if (typeof req.body?.bridge_url === "string") partial.bridge_url = req.body.bridge_url.trim();
      if (typeof req.body?.bridge_secret === "string") partial.bridge_secret = req.body.bridge_secret.trim();
      if (typeof req.body?.group_jid === "string") partial.group_jid = req.body.group_jid.trim();
      if (typeof req.body?.group_name === "string") partial.group_name = req.body.group_name.trim() || null;
      if (typeof req.body?.auto_live === "boolean") partial.auto_live = req.body.auto_live;

      const saved = await saveWhatsAppSettings(partial);
      let testResult: Record<string, unknown> | null = null;
      if (action === "test" || req.body?.send_test === true) {
        const testMsg = buildHumanWhatsAppUpdate({
          topic: "Desk Feed Sync Active",
          summary: "Automated macro briefings, FX/XAU risk levels, and CPI/FOMC pre-release warnings are now connected.",
          questionPrompt: "What pairs or setups are on your watchlist for the next session?",
        });
        testResult = await dispatchWhatsAppCommunity(testMsg, "Desk Feed Sync Active", "wa_config_test");
      }

      res.status(200).json({
        success: true,
        data: { settings: { ...saved, bridge_secret: saved.bridge_secret ? "********" : "" }, test_result: testResult },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || "Failed saving WhatsApp config", meta: {} });
    }
  }

  /**
   * POST /api/broadcast/whatsapp-pair
   * Proxies an 8-digit WhatsApp Linking Pairing Code or QR lookup from the connected Baileys bridge.
   */
  static async pairWhatsAppBridge(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const cfg = await resolveWhatsAppConfig();
      if (!cfg.bridgeBaseUrl) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Save your WhatsApp Bridge URL first (from Hugging Face Space / Docker host).",
          meta: {},
        });
        return;
      }
      const phoneNumber = String(req.body?.phoneNumber || "").replace(/[^\d]/g, "");
      const pairRes = await fetch(`${cfg.bridgeBaseUrl}/pair`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cfg.bridgeSecret ? { "x-ifx-bridge-secret": cfg.bridgeSecret } : {}),
        },
        body: JSON.stringify({ phoneNumber }),
        signal: AbortSignal.timeout(10000),
      });
      const pairJson: any = await pairRes.json().catch(() => ({}));
      res.status(pairRes.ok ? 200 : 502).json({
        success: pairRes.ok && Boolean(pairJson?.success),
        data: pairJson,
        error: pairRes.ok ? null : pairJson?.error || `Bridge returned HTTP ${pairRes.status}`,
        meta: {},
      });
    } catch (err: any) {
      res.status(502).json({ success: false, data: null, error: err?.message || "Bridge unreachable", meta: {} });
    }
  }

  /**
   * GET /api/broadcast/whatsapp-groups
   * Fetches all WhatsApp Groups & Community Announcement channels from the paired bridge.
   */
  static async listWhatsAppGroups(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const cfg = await resolveWhatsAppConfig();
      if (!cfg.bridgeBaseUrl) {
        res.status(200).json({ success: true, data: { groups: [] }, error: null, meta: {} });
        return;
      }
      const gRes = await fetch(`${cfg.bridgeBaseUrl}/groups`, {
        headers: cfg.bridgeSecret ? { "x-ifx-bridge-secret": cfg.bridgeSecret } : {},
        signal: AbortSignal.timeout(8000),
      });
      const gJson: any = await gRes.json().catch(() => ({}));
      res.status(gRes.ok ? 200 : 200).json({
        success: Boolean(gJson?.success),
        data: { groups: Array.isArray(gJson?.groups) ? gJson.groups : [] },
        error: gJson?.error || null,
        meta: {},
      });
    } catch (err: any) {
      res.status(200).json({ success: false, data: { groups: [] }, error: err?.message || "Bridge unreachable", meta: {} });
    }
  }

  static async listPromos(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const promos = await readPromoQueue();
      res.status(200).json({ success: true, data: promos, error: null, meta: { count: promos.length } });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || "Failed loading promos", meta: {} });
    }
  }

  static async createPromo(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const headline = String(req.body?.headline || "").trim();
      const body = String(req.body?.body || "").trim();
      const linkUrl = String(req.body?.link_url || "").trim();
      const ctaLabel = String(req.body?.cta_label || "Open Link").trim();
      const scheduledAt = req.body?.scheduled_at ? String(req.body.scheduled_at).trim() : null;
      const imageUrl = typeof req.body?.image_url === "string" ? req.body.image_url.trim() : null;
      const pinMessage = Boolean(req.body?.pin_message);
      const sendNow = Boolean(req.body?.send_now);

      if (!headline || !body || !/^https?:\/\//i.test(linkUrl)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Headline, body, and valid https:// link_url are required.",
          meta: {},
        });
        return;
      }

      const promo: ScheduledTelegramPromo = {
        id: `promo_${crypto.randomUUID()}`,
        headline: sanitizeEditorialText(headline, 160),
        body: sanitizeEditorialText(body, 600),
        link_url: linkUrl,
        cta_label: ctaLabel.slice(0, 60),
        image_url: imageUrl,
        pin_message: pinMessage,
        scheduled_at: sendNow ? null : scheduledAt,
        status: "queued",
        created_at: new Date().toISOString(),
      };

      if (sendNow) {
        const promoBuilt = buildPromoTelegramPayload(promo);
        const resTg = await sendDirectTelegramHtml(promoBuilt.html, {
          photoUrl: promoBuilt.photoUrl,
          buttons: promoBuilt.buttons,
        });
        promo.status = resTg.sent ? "sent" : "failed";
        promo.sent_at = resTg.sent ? new Date().toISOString() : null;
        promo.message_id = resTg.message_id || null;
        if (pinMessage && resTg.sent && resTg.target && resTg.message_id) {
          const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
          promo.pinned = tgToken ? await pinTelegramMessage(tgToken, resTg.target, resTg.message_id) : false;
        }
      }

      const existing = await readPromoQueue();
      await writePromoQueue([promo, ...existing]);
      res.status(201).json({ success: true, data: promo, error: null, meta: {} });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || "Failed saving promo", meta: {} });
    }
  }

  static async deletePromo(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const id = String(req.params?.id || "").trim();
      const existing = await readPromoQueue();
      await writePromoQueue(existing.filter((p) => p.id !== id));
      res.status(200).json({ success: true, data: { id, deleted: true }, error: null, meta: {} });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || "Failed deleting promo", meta: {} });
    }
  }

  /**
   * POST /api/broadcast/telegram-pin-welcome
   * Dispatches and pins the structured CEO Execution Desk welcome hub into the target Telegram group.
   */
  static async pinWelcomeGuide(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
      if (!token || !token.includes(":")) {
        res.status(400).json({ success: false, data: null, error: "TELEGRAM_BOT_TOKEN is not configured", meta: {} });
        return;
      }
      const welcome = buildWelcomeHubPost("https://www.ifxtrades.com");
      const welcomePhoto = resolvePublicTelegramPhotoUrl(null, "macro", "IFXTrades Market Desk Guide");
      const sent = await sendDirectTelegramHtml(welcome.html, {
        photoUrl: welcomePhoto,
        buttons: welcome.buttons,
      });
      let pinned = false;
      if (sent.sent && sent.message_id && sent.target) {
        pinned = await pinTelegramMessage(token, sent.target, sent.message_id);
      }
      res.status(200).json({
        success: true,
        data: {
          sent: sent.sent,
          pinned,
          message_id: sent.message_id || null,
          target: sent.target || null,
          error: sent.error || null,
        },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed posting and pinning welcome guide",
        meta: {},
      });
    }
  }

  /**
   * Safe autonomous scheduler tick invoked by Express production worker loop (`server.ts`).
   * Enforces saved CRM auto_live settings, cadence cooldowns, and daily caps cleanly.
   */
  static async runAutonomousSchedulerTick(): Promise<void> {
    try {
      const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
      if (!token || !token.includes(":")) return;
      const ks = await BroadcastController.checkBroadcastKillSwitch();
      if (ks.paused) {
        return;
      }
      const saved = await readSavedTelegramSettings();
      if (!saved.auto_live) return;

      await Promise.all([
        BroadcastController.executeTelegramTeamCycle({
          role: "auto",
          force: false,
          respectAutoSetting: true,
        }),
        BroadcastController.ensureDailyLinkedInCompanyDigest().catch(() => null),
      ]);

      const promoQueue = await readPromoQueue();
      const nowMs = Date.now();
      let dirty = false;
      const nextQueue = await Promise.all(
        promoQueue.map(async (promo) => {
          if (promo.status !== "queued") return promo;
          const schedMs = promo.scheduled_at ? Date.parse(promo.scheduled_at) : 0;
          if (schedMs && Number.isFinite(schedMs) && schedMs > nowMs) return promo;
          dirty = true;
          const built = buildPromoTelegramPayload(promo);
          const sentRes = await sendDirectTelegramHtml(built.html, {
            photoUrl: built.photoUrl,
            buttons: built.buttons,
          });
          let wasPinned = false;
          if (promo.pin_message && sentRes.sent && sentRes.target && sentRes.message_id) {
            wasPinned = await pinTelegramMessage(token, sentRes.target, sentRes.message_id);
          }
          return {
            ...promo,
            status: sentRes.sent ? ("sent" as const) : ("failed" as const),
            sent_at: sentRes.sent ? new Date().toISOString() : null,
            message_id: sentRes.message_id || null,
            pinned: wasPinned || promo.pinned,
          };
        })
      );
      if (dirty) {
        await writePromoQueue(nextQueue);
      }
    } catch {
      // Background tick never throws unhandled exceptions
    }
  }
}

function buildPromoTelegramPayload(promo: ScheduledTelegramPromo): {
  html: string;
  photoUrl: string;
  buttons: TelegramInlineButton[][];
} {
  const safeHref = promo.link_url.includes("t.me/")
    ? promo.link_url
    : attachUtm(promo.link_url, "custom_promo", "community");
  const lines = promo.body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lead = lines[0] || promo.body;
  const extraBullets = lines.slice(1);
  const html = sanitizeTelegramHtml(
    [
      `📣 <b>IFXTRADES PARTNER DESK · ${escapeTgHtml(promo.headline)}</b>`,
      ``,
      `✨ ${escapeTgHtml(lead)}`,
      extraBullets.length > 0 ? `` : "",
      extraBullets.length > 0
        ? `<blockquote expandable>${extraBullets.map((b) => `• ${escapeTgHtml(b.replace(/^[-•*]\s*/, ""))}`).join("\n")}</blockquote>`
        : "",
      ``,
      `🛡️ <i>IFXTrades (Est. 2018) · Official Desk Notice · Quantitative research &amp; software.</i>`,
    ]
      .filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""))
      .join("\n")
  );
  return {
    html,
    photoUrl: resolvePublicTelegramPhotoUrl(promo.image_url, "macro", promo.headline),
    buttons: [[{ text: `👉 ${promo.cta_label || "Open Resource"}`, url: safeHref }]],
  };
}

async function sendDirectTelegramPoll(
  question: string,
  options: string[]
): Promise<{
  sent: boolean;
  message_id?: string;
  target?: string;
  error?: string;
}> {
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!tgToken) {
    return { sent: false, error: "TELEGRAM_BOT_TOKEN is not configured" };
  }
  const resolved = await resolveTelegramChatId(tgToken);
  const finalChatId = resolved.chatId;
  if (!finalChatId || finalChatId.startsWith("http")) {
    return { sent: false, target: finalChatId, error: "Telegram group ID not resolved yet." };
  }
  return dispatchTelegramPoll({
    botToken: tgToken,
    chatId: finalChatId,
    question,
    options,
  });
}

async function sendDirectTelegramHtml(
  html: string,
  options?: { photoUrl?: string; buttons?: TelegramInlineButton[][] }
): Promise<{
  sent: boolean;
  message_id?: string;
  target?: string;
  error?: string;
}> {
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!tgToken) {
    return { sent: false, error: "TELEGRAM_BOT_TOKEN is not configured" };
  }
  const resolved = await resolveTelegramChatId(tgToken);
  const finalChatId = resolved.chatId;
  if (!finalChatId || finalChatId.startsWith("http")) {
    return {
      sent: false,
      target: finalChatId,
      error: "Telegram group ID not resolved yet. Use Autonomous Telegram setup in CRM to Detect Group or paste a t.me/c/... message link.",
    };
  }
  return dispatchRichTelegram({
    botToken: tgToken,
    chatId: finalChatId,
    html,
    photoUrl: options?.photoUrl,
    buttons: options?.buttons,
  });
}

async function fetchTelegramMemberCount(): Promise<number | null> {
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!tgToken) return null;
  try {
    const resolved = await resolveTelegramChatId(tgToken);
    if (!resolved.chatId || resolved.chatId.startsWith("http")) return null;
    const res = await fetch(
      `https://api.telegram.org/bot${tgToken}/getChatMemberCount?chat_id=${encodeURIComponent(resolved.chatId)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    const json: any = await res.json();
    if (json?.ok && typeof json.result === "number") {
      return json.result;
    }
  } catch {
    // non-fatal
  }
  return null;
}

async function dispatchWhatsAppCommunity(
  text: string,
  headline: string,
  campaignTag: string
): Promise<Record<string, unknown>> {
  const safeText = sanitizeWhatsAppCommunityText(text);
  const cfg = await resolveWhatsAppConfig();
  const ks = await BroadcastController.checkBroadcastKillSwitch();
  if (!cfg.autoLive || ks.paused) {
    return {
      sent: false,
      mode: "paused",
      direct_link: `https://api.whatsapp.com/send?text=${encodeURIComponent(safeText)}`,
    };
  }
  const webhookUrl = cfg.bridgeSendUrl;
  const bridgeSecret = cfg.bridgeSecret;
  const groupRecipient = cfg.groupJid;

  if (webhookUrl) {
    try {
      const bRes = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(bridgeSecret ? { "x-ifx-bridge-secret": bridgeSecret } : {}),
        },
        body: JSON.stringify({
          event: "whatsapp.group.broadcast",
          text: safeText,
          headline: sanitizeWhatsAppCommunityText(headline),
          group_id: groupRecipient || undefined,
          campaign_tag: campaignTag,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (bRes.ok) return { sent: true, mode: "bridge_webhook" };
      return { sent: false, mode: "bridge_webhook", status: bRes.status };
    } catch (e: any) {
      return { sent: false, mode: "bridge_webhook", error: e?.message };
    }
  }

  const cloudToken = (process.env.WHATSAPP_CLOUD_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
  const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  if (cloudToken && phoneId && groupRecipient) {
    try {
      const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cloudToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: groupRecipient,
          type: "text",
          text: { preview_url: true, body: safeText.slice(0, 4000) },
        }),
        signal: AbortSignal.timeout(6000),
      });
      const json: any = await res.json().catch(() => ({}));
      return { sent: res.ok, mode: "cloud_api", message_id: json?.messages?.[0]?.id || null };
    } catch (e: any) {
      return { sent: false, mode: "cloud_api", error: e?.message };
    }
  }

  const n8nWebhook = (process.env.N8N_WEBHOOK_URL || "").trim();
  if (n8nWebhook) {
    try {
      const nRes = await fetch(n8nWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "whatsapp.community.dispatch",
          text: safeText,
          headline: sanitizeWhatsAppCommunityText(headline),
          campaign_tag: campaignTag,
          timestamp: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(5000),
      });
      return { sent: nRes.ok, mode: "n8n_relay", status: nRes.status };
    } catch (e: any) {
      return { sent: false, mode: "n8n_relay", error: e?.message };
    }
  }

  return {
    sent: false,
    mode: "1_click_ready",
    direct_link: `https://api.whatsapp.com/send?text=${encodeURIComponent(safeText)}`,
  };
}
