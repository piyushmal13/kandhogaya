import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

export type SocialHookStyle =
  | "catalyst_alert"
  | "level_forecast"
  | "contrarian_macro"
  | "direct_utility";

export interface SocialDispatchMemoryRecord {
  id: string;
  campaign_tag: string;
  dedup_key: string;
  normalized_headline: string;
  headline: string;
  excerpt: string;
  role: string;
  asset_scope: string;
  hook_style: SocialHookStyle;
  promo_id: string | null;
  telegram_sent: boolean;
  telegram_message_id: string | null;
  whatsapp_sent: boolean;
  linkedin_sent?: boolean;
  linkedin_post_id?: string | null;
  linkedin_error?: string | null;
  member_count_snapshot: number | null;
  views: number;
  clicks: number;
  quality_score: number;
  escalated: boolean;
  sent_at: string;
  last_engagement_at: string | null;
}

const SETTING_KEY = "ifx_social_dispatch_memory_v1";
const CACHE_FILE = path.resolve(process.cwd(), ".cache", "social-dispatch-memory.json");
const MAX_RECORDS = 400;

let memoryCache: SocialDispatchMemoryRecord[] = [];
let loadedFromDisk = false;

export function normalizeSocialHeadline(raw: string): string {
  return String(raw || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenSet(norm: string): Set<string> {
  const stop = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "for",
    "to",
    "of",
    "in",
    "on",
    "at",
    "with",
    "as",
    "is",
    "are",
    "by",
    "from",
    "into",
    "amid",
  ]);
  return new Set(
    norm
      .split(" ")
      .filter((w) => w.length > 2 && !stop.has(w))
  );
}

export function headlineSimilarity(a: string, b: string): number {
  const setA = tokenSet(normalizeSocialHeadline(a));
  const setB = tokenSet(normalizeSocialHeadline(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const w of setA) {
    if (setB.has(w)) overlap += 1;
  }
  const union = setA.size + setB.size - overlap;
  return union > 0 ? overlap / union : 0;
}

function readLocalCacheFile(): SocialDispatchMemoryRecord[] {
  if (loadedFromDisk && memoryCache.length > 0) return memoryCache;
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"));
      if (Array.isArray(parsed)) {
        memoryCache = parsed as SocialDispatchMemoryRecord[];
      }
    }
  } catch {
    // Vercel serverless filesystem may be ephemeral/read-only
  }
  loadedFromDisk = true;
  return memoryCache;
}

function writeLocalCacheFile(records: SocialDispatchMemoryRecord[]): void {
  memoryCache = records.slice(0, MAX_RECORDS);
  try {
    const dir = path.dirname(CACHE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(memoryCache, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only serverless runtimes
  }
}

export async function readSocialMemory(): Promise<SocialDispatchMemoryRecord[]> {
  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("site_settings")
        .select("value")
        .eq("key", SETTING_KEY)
        .maybeSingle();
      if (!error && Array.isArray(data?.value)) {
        const list = (data.value as SocialDispatchMemoryRecord[]).slice(0, MAX_RECORDS);
        memoryCache = list;
        return list;
      }
    } catch (err: unknown) {
      logger.warn(
        { err: err instanceof Error ? err.message : "unknown" },
        "[SocialMemory] Supabase read warning"
      );
    }
  }
  return readLocalCacheFile();
}

export async function writeSocialMemory(records: SocialDispatchMemoryRecord[]): Promise<void> {
  const capped = records.slice(0, MAX_RECORDS);
  writeLocalCacheFile(capped);
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin
      .from("site_settings")
      .upsert({ key: SETTING_KEY, value: capped }, { onConflict: "key" });
  } catch (err: unknown) {
    logger.warn(
      { err: err instanceof Error ? err.message : "unknown" },
      "[SocialMemory] Supabase write warning"
    );
  }
}

export function computeMessageQualityScore(rec: {
  views: number;
  clicks: number;
  member_count_snapshot: number | null;
}): number {
  const members = Math.max(rec.member_count_snapshot || 0, 25);
  const viewRatio = Math.min(1, rec.views / Math.max(10, members * 0.35));
  const clickBoost = Math.min(1, rec.clicks / 8);
  return Math.round(viewRatio * 65 + clickBoost * 35);
}

export function isDuplicateSocialHeadline(
  records: SocialDispatchMemoryRecord[],
  dedupKey: string,
  headline: string,
  windowHours = 48
): { duplicate: boolean; reason?: string } {
  const cutoffMs = Date.now() - windowHours * 60 * 60 * 1000;
  for (const item of records) {
    if (!item.telegram_sent && !item.whatsapp_sent && !item.linkedin_sent) {
      continue;
    }
    if (item.dedup_key === dedupKey) {
      return { duplicate: true, reason: `exact_key:${dedupKey}` };
    }
    const ts = Date.parse(item.sent_at);
    if (Number.isFinite(ts) && ts >= cutoffMs) {
      const sim = headlineSimilarity(item.headline, headline);
      if (sim >= 0.62) {
        return { duplicate: true, reason: `similar_headline:${(sim * 100).toFixed(0)}%` };
      }
    }
  }
  return { duplicate: false };
}

export function selectAdaptiveHookStrategy(records: SocialDispatchMemoryRecord[]): {
  hookStyle: SocialHookStyle;
  escalateIntensity: boolean;
  avgQualityScore: number;
  bestHookStyle: SocialHookStyle;
} {
  const recent = records.slice(0, 20);
  if (recent.length < 3) {
    return {
      hookStyle: "level_forecast",
      escalateIntensity: false,
      avgQualityScore: 100,
      bestHookStyle: "level_forecast",
    };
  }

  const avgQualityScore = Math.round(
    recent.reduce((sum, r) => sum + (r.quality_score || 0), 0) / recent.length
  );

  const byHook = new Map<SocialHookStyle, { totalScore: number; count: number }>();
  for (const r of recent) {
    const prev = byHook.get(r.hook_style) || { totalScore: 0, count: 0 };
    byHook.set(r.hook_style, {
      totalScore: prev.totalScore + (r.quality_score || 0),
      count: prev.count + 1,
    });
  }

  const candidates: SocialHookStyle[] = [
    "level_forecast",
    "catalyst_alert",
    "contrarian_macro",
    "direct_utility",
  ];
  let bestHookStyle: SocialHookStyle = "level_forecast";
  let bestAvg = -1;
  for (const style of candidates) {
    const stat = byHook.get(style);
    if (!stat) continue;
    const avg = stat.totalScore / stat.count;
    if (avg > bestAvg) {
      bestAvg = avg;
      bestHookStyle = style;
    }
  }

  // Rotate away from lagging hooks when views/clicks are underperforming (< 60%)
  const escalateIntensity = avgQualityScore < 60;
  const lastHook = recent[0]?.hook_style;
  let hookStyle = bestHookStyle;
  if (escalateIntensity && lastHook === bestHookStyle) {
    const nextIdx = (candidates.indexOf(bestHookStyle) + 1) % candidates.length;
    hookStyle = candidates[nextIdx];
  }

  return { hookStyle, escalateIntensity, avgQualityScore, bestHookStyle };
}

export async function appendSocialDispatchRecord(
  input: Omit<
    SocialDispatchMemoryRecord,
    "id" | "campaign_tag" | "normalized_headline" | "views" | "clicks" | "quality_score" | "last_engagement_at"
  > & { id?: string; campaign_tag?: string }
): Promise<SocialDispatchMemoryRecord> {
  const records = await readSocialMemory();
  const id = input.id || crypto.randomBytes(6).toString("hex");
  const campaignTag = input.campaign_tag || `soc_${id}`;
  const rec: SocialDispatchMemoryRecord = {
    ...input,
    id,
    campaign_tag: campaignTag,
    normalized_headline: normalizeSocialHeadline(input.headline),
    views: input.telegram_sent || input.whatsapp_sent || input.linkedin_sent ? 1 : 0,
    clicks: 0,
    quality_score: 0,
    last_engagement_at: null,
  };
  rec.quality_score = computeMessageQualityScore(rec);

  const filtered = records.filter((r) => r.dedup_key !== rec.dedup_key);
  await writeSocialMemory([rec, ...filtered]);
  return rec;
}

export async function recordSocialCampaignEngagement(campaignTag: string): Promise<void> {
  if (!campaignTag || !campaignTag.startsWith("soc_")) return;
  const records = await readSocialMemory();
  const idx = records.findIndex((r) => r.campaign_tag === campaignTag);
  if (idx < 0) return;
  const curr = records[idx];
  const updated: SocialDispatchMemoryRecord = {
    ...curr,
    clicks: (curr.clicks || 0) + 1,
    views: (curr.views || 0) + 1,
    last_engagement_at: new Date().toISOString(),
  };
  updated.quality_score = computeMessageQualityScore(updated);
  records[idx] = updated;
  await writeSocialMemory(records);
}
