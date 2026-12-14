/**
 * IFXTrades — Unified Webinars CMS, Registration CRM Bridge & Batch Emailer
 * Location: server-api/controllers/WebinarController.ts
 *
 * Reconciles Turso offload (`cms_webinars`, `crm_webinar_registrations`, `crm_leads`)
 * with Supabase (`webinar_events`, `webinars`, `webinar_registrations`, `crm_leads_contacts`)
 * and clean institutional baseline sessions.
 */

import crypto from "node:crypto";
import type { Client, Row } from "@libsql/client";
import type { Request, Response } from "express";
import nodemailer from "nodemailer";
import {
  crmLeadsOffload,
  ensureOffloadSchema,
  getOffloadClient,
  getOffloadDb,
} from "../../src/lib/db/client";
import { logger } from "../config";
import {
  containsForbiddenBranding,
  sanitizeEditorialText,
} from "../services/validationPipeline";
import { hasCrmPermission, resolveCrmPrincipal } from "../utils/crmAccess";
import { supabaseAdmin } from "../utils/supabase";
import {
  getCanonicalPhotoKey,
  isKnownLowResOrGenericImage,
  pickHqCategoryPhoto,
} from "../../src/utils/hqEditorialPhotos";

export type WebinarCadence = "weekend" | "one_off" | "recurring";
export type WebinarStatus = "upcoming" | "live" | "past";

export interface SponsorLogoItem {
  name: string;
  logoUrl: string;
  ctaUrl?: string;
}

export interface WebinarCoHostItem {
  name: string;
  role: string;
}

export interface WebinarQaItem {
  question: string;
  answer: string;
}

export interface UnifiedWebinarRecord {
  id: string;
  title: string;
  slug: string;
  summary: string;
  about_content: string;
  about_markdown?: string;
  cadence: WebinarCadence;
  scheduled_at: string;
  duration_mins: number;
  status: WebinarStatus;
  speaker_name: string;
  speaker_role: string;
  speaker_photo_url: string | null;
  speaker_profile_url?: string | null;
  cover_image_url: string | null;
  webinar_image_url?: string | null;
  banner_image_url: string | null;
  sponsor_banner_url?: string | null;
  brand_logo_url?: string | null;
  sponsor_brand_name: string;
  sponsor_broker_name: string;
  sponsor_logos?: string[];
  sponsor_logos_json: SponsorLogoItem[];
  sponsors?: SponsorLogoItem[];
  co_hosts?: WebinarCoHostItem[];
  cta_label?: string;
  cta_url?: string | null;
  q_and_a?: WebinarQaItem[];
  featured_on_home?: boolean;
  show_countdown?: boolean;
  metadata?: Record<string, unknown>;
  stream_url: string | null;
  streaming_url?: string | null;
  stream_or_join_url: string | null;
  recording_url: string | null;
  max_attendees: number;
  registration_count: number;
  is_published: boolean;
  source?: string;
  created_at?: string;
  updated_at?: string;
}

export interface WebinarRegistrationRecord {
  id: string;
  webinar_id: string;
  webinar_title: string;
  full_name: string;
  email: string;
  telegram_handle: string | null;
  trading_segment: string;
  sponsor_brand_name: string | null;
  utm_source: string | null;
  utm_campaign: string | null;
  utm_medium: string | null;
  ref: string | null;
  attended: boolean;
  created_at: string;
}

interface AuthenticatedUser {
  id?: string;
  email?: string;
  role?: string;
}

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const VALID_CADENCES: ReadonlyArray<WebinarCadence> = [
  "weekend",
  "one_off",
  "recurring",
];
const VALID_STATUSES: ReadonlyArray<WebinarStatus> = ["upcoming", "live", "past"];
const VALID_SEGMENTS: ReadonlyArray<string> = [
  "forex",
  "crypto",
  "indices",
  "algo",
  "ib",
];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EXTRA_FORBIDDEN_REGEX =
  /\b(?:equinix|ny4|ld4)\b|ny4\s*\/?\s*ld4|non-broker\s+research\s+desk/i;

const DEFAULT_BANNER_A = pickHqCategoryPhoto("majors", "webinar-banner-a", undefined, 1400, "webp");

const ensuredWebinarClients = new WeakSet<Client>();

function getNextSunday20UtcIso(): string {
  const now = new Date();
  const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 20, 0, 0, 0));
  const day = target.getUTCDay(); // 0 = Sunday
  let daysAhead = (7 - day) % 7;
  if (daysAhead === 0 && target.getTime() <= now.getTime() + 60 * 60 * 1000) {
    daysAhead = 7;
  }
  target.setUTCDate(target.getUTCDate() + daysAhead);
  return target.toISOString();
}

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
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function readOptStr(obj: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return null;
}

function readNum(obj: Record<string, unknown>, fallback: number, ...keys: string[]): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim()) {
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
  return containsForbiddenBranding(text) || EXTRA_FORBIDDEN_REGEX.test(text);
}

function cleanText(raw: string, maxLen: number): string {
  return sanitizeEditorialText(raw, maxLen)
    .replace(EXTRA_FORBIDDEN_REGEX, "Institutional ECN")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeMultilineBody(raw: string, maxLen = 12000): string {
  const stripped = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(EXTRA_FORBIDDEN_REGEX, "Institutional ECN")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return stripped.length > maxLen ? stripped.slice(0, maxLen).trim() : stripped;
}

function isSafeUrl(url: string | null | undefined, allowRelative = true): boolean {
  if (!url) return false;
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

function isSafeDataImageUrl(url: string): boolean {
  if (!url.startsWith("data:image/")) return false;
  if (url.length > 2_600_000) return false;
  if (/data:image\/svg\+xml/i.test(url)) {
    const lower = url.toLowerCase();
    if (lower.includes("<script") || lower.includes("onload=") || lower.includes("onerror=")) {
      return false;
    }
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif|avif|svg\+xml);/i.test(url);
}

function sanitizeWebinarMediaUrl(
  raw: string | null | undefined,
  fallback: string | null = null
): string | null {
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  if (
    /picsum\.photos|placeholder\.com|founder-expo/i.test(trimmed) ||
    /\.(html?|php|aspx?|jsp)(\?|$|#)/i.test(trimmed)
  ) {
    return fallback;
  }
  if (isSafeDataImageUrl(trimmed)) {
    return trimmed;
  }
  return isSafeUrl(trimmed, true) ? trimmed : fallback;
}

function sanitizeMediaUrl(
  raw: string | null | undefined,
  fallback: string | null = null
): string | null {
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  if (
    /picsum\.photos|placeholder\.com|\.supabase\.co\/storage/i.test(trimmed) ||
    isKnownLowResOrGenericImage(trimmed)
  ) {
    return fallback;
  }
  return isSafeUrl(trimmed, true) ? trimmed : fallback;
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base || `webinar-${Date.now()}`;
}

function normalizeCadence(raw: string | null | undefined): WebinarCadence {
  if (raw && (VALID_CADENCES as ReadonlyArray<string>).includes(raw)) {
    return raw as WebinarCadence;
  }
  return "weekend";
}

function normalizeStatus(raw: string | null | undefined, scheduledAt: string): WebinarStatus {
  const lower = (raw || "").trim().toLowerCase();
  if (lower === "ended" || lower === "completed" || lower === "archived") {
    return "past";
  }
  if ((VALID_STATUSES as ReadonlyArray<string>).includes(lower)) {
    return lower as WebinarStatus;
  }
  const ts = Date.parse(scheduledAt);
  if (!Number.isNaN(ts) && ts < Date.now() - 3 * 3600 * 1000) {
    return "past";
  }
  return "upcoming";
}

function parseSponsorLogos(raw: unknown): SponsorLogoItem[] {
  let candidate: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(candidate)) return [];
  const items: SponsorLogoItem[] = [];
  for (const entry of candidate) {
    if (typeof entry === "string") {
      const safeLogo = sanitizeWebinarMediaUrl(entry, null);
      if (safeLogo) {
        items.push({ name: "Session Sponsor", logoUrl: safeLogo });
      }
      continue;
    }
    const rec = asRecord(entry);
    const name =
      cleanText(readStr(rec, "name", "brandName", "brand_name"), 80) ||
      "Session Sponsor";
    const logoUrl = readStr(rec, "logoUrl", "logo_url", "url", "src", "imageUrl", "image_url");
    const ctaUrl = readOptStr(rec, "ctaUrl", "cta_url");
    const safeLogo = sanitizeWebinarMediaUrl(logoUrl, null);
    if (!safeLogo) continue;
    items.push({
      name,
      logoUrl: safeLogo,
      ...(ctaUrl && isSafeUrl(ctaUrl, true) ? { ctaUrl } : {}),
    });
  }
  return items;
}

function buildCombinedSponsorLogoUrls(
  sponsorLogos: SponsorLogoItem[],
  bannerImageUrl: string | null
): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const item of sponsorLogos) {
    if (item.logoUrl && !seen.has(item.logoUrl)) {
      seen.add(item.logoUrl);
      urls.push(item.logoUrl);
    }
  }
  if (bannerImageUrl && bannerImageUrl !== DEFAULT_BANNER_A && !seen.has(bannerImageUrl)) {
    urls.push(bannerImageUrl);
  }
  return urls;
}

function parseJsonRecord(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return asRecord(parsed);
    } catch {
      return {};
    }
  }
  return asRecord(raw);
}

function parseCoHosts(raw: unknown): WebinarCoHostItem[] {
  if (!Array.isArray(raw)) return [];
  const list: WebinarCoHostItem[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    const name = cleanText(readStr(rec, "name", "full_name"), 100);
    if (!name) continue;
    const role = cleanText(readStr(rec, "role", "title") || "Co-Host", 120);
    list.push({ name, role });
  }
  return list.slice(0, 8);
}

function parseQaItems(raw: unknown): WebinarQaItem[] {
  if (!Array.isArray(raw)) return [];
  const list: WebinarQaItem[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    const question = cleanText(readStr(rec, "question", "q"), 300);
    const answer = cleanText(readStr(rec, "answer", "a"), 1000);
    if (!question || !answer) continue;
    list.push({ question, answer });
  }
  return list.slice(0, 12);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

async function isAuthorizedAdmin(req: Request): Promise<boolean> {
  const principal = await resolveCrmPrincipal(req);
  return principal.authorized && hasCrmPermission(principal, "webinars");
}

async function ensureWebinarTursoSchema(): Promise<Client | null> {
  await ensureOffloadSchema();
  const client = getOffloadClient();
  if (!client) return null;

  if (ensuredWebinarClients.has(client)) {
    return client;
  }

  try {
    await client.batch(
      [
        `CREATE TABLE IF NOT EXISTS cms_webinars (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          summary TEXT NOT NULL,
          about_content TEXT NOT NULL,
          cadence TEXT NOT NULL DEFAULT 'weekend',
          scheduled_at TEXT NOT NULL,
          duration_mins INTEGER NOT NULL DEFAULT 60,
          status TEXT NOT NULL DEFAULT 'upcoming',
          speaker_name TEXT NOT NULL,
          speaker_role TEXT NOT NULL,
          speaker_photo_url TEXT,
          cover_image_url TEXT,
          banner_image_url TEXT,
          sponsor_brand_name TEXT NOT NULL,
          sponsor_logos_json TEXT NOT NULL DEFAULT '[]',
          metadata_json TEXT NOT NULL DEFAULT '{}',
          stream_url TEXT,
          recording_url TEXT,
          max_attendees INTEGER NOT NULL DEFAULT 250,
          registration_count INTEGER NOT NULL DEFAULT 0,
          is_published INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS crm_webinar_registrations (
          id TEXT PRIMARY KEY,
          webinar_id TEXT NOT NULL,
          webinar_title TEXT NOT NULL,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL,
          telegram_handle TEXT,
          trading_segment TEXT NOT NULL DEFAULT 'forex',
          sponsor_brand_name TEXT,
          utm_source TEXT,
          utm_campaign TEXT,
          utm_medium TEXT,
          ref TEXT,
          attended INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          UNIQUE(webinar_id, email)
        )`,
        `CREATE TABLE IF NOT EXISTS cms_webinar_tombstones (
          id TEXT PRIMARY KEY,
          deleted_at TEXT NOT NULL
        )`,
      ],
      "write"
    );
    try {
      await client.execute(
        `ALTER TABLE cms_webinars ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}'`
      );
    } catch {
      // Column already exists on upgraded schemas
    }
    ensuredWebinarClients.add(client);
    return client;
  } catch (err: unknown) {
    logger.warn(
      { err: getErrorMessage(err, "schema error") },
      "Turso webinar schema initialization warning"
    );
    return null;
  }
}

function mapTursoWebinarRow(row: Row): UnifiedWebinarRecord | null {
  const id = rowStr(row, "id");
  const title = cleanText(rowStr(row, "title") || "", 200);
  if (!id || !title) return null;

  const rawCadence = normalizeCadence(rowStr(row, "cadence"));
  const rawStatusStr = rowStr(row, "status").toLowerCase();
  const rawScheduledAt = rowStr(row, "scheduled_at") || new Date().toISOString();
  const parsedScheduledMs = Date.parse(rawScheduledAt);
  const isArchivedStatus =
    rawStatusStr === "past" || rawStatusStr === "ended" || rawStatusStr === "completed" || rawStatusStr === "archived";
  const scheduledAt =
    rawCadence === "weekend" &&
    !isArchivedStatus &&
    !Number.isNaN(parsedScheduledMs) &&
    parsedScheduledMs < Date.now() - 2 * 3600 * 1000
      ? getNextSunday20UtcIso()
      : rawScheduledAt;
  const sponsorBrand =
    cleanText(rowStr(row, "sponsor_brand_name") || "Vetted Partner Desk", 120) ||
    "Vetted Partner Desk";
  const streamUrl = sanitizeMediaUrl(rowStr(row, "stream_url"), null);

  const aboutContent = sanitizeMultilineBody(
    rowStr(row, "about_content") || rowStr(row, "summary") || title,
    8000
  );
  const speakerPhotoUrl = sanitizeWebinarMediaUrl(rowStr(row, "speaker_photo_url"), null);
  const coverImageUrl = sanitizeWebinarMediaUrl(rowStr(row, "cover_image_url"), null);
  const rawBannerUrl = sanitizeWebinarMediaUrl(rowStr(row, "banner_image_url"), null);
  const bannerImageUrl = rawBannerUrl && rawBannerUrl !== DEFAULT_BANNER_A ? rawBannerUrl : null;
  const sponsorLogos = parseSponsorLogos(rowStr(row, "sponsor_logos_json"));
  const sponsorLogoUrls = buildCombinedSponsorLogoUrls(sponsorLogos, bannerImageUrl);
  const metadata = parseJsonRecord(rowStr(row, "metadata_json"));
  const coHosts = parseCoHosts(metadata.co_hosts);
  const qAndA = parseQaItems(metadata.q_and_a);
  const ctaLabel = cleanText(readStr(metadata, "cta_label", "ctaLabel"), 80);
  const ctaUrl = sanitizeMediaUrl(readOptStr(metadata, "cta_url", "ctaUrl"), null);
  const featuredOnHome = Boolean(metadata.featured_on_home ?? metadata.featuredOnHome);
  const showCountdown =
    metadata.show_countdown === undefined && metadata.showCountdown === undefined
      ? true
      : Boolean(metadata.show_countdown ?? metadata.showCountdown);

  return {
    id,
    title,
    slug: rowStr(row, "slug") || slugify(title),
    summary: cleanText(rowStr(row, "summary") || title, 600),
    about_content: aboutContent,
    about_markdown: aboutContent,
    cadence: normalizeCadence(rowStr(row, "cadence")),
    scheduled_at: scheduledAt,
    duration_mins: Math.max(10, Math.round(rowNum(row, "duration_mins", 60))),
    status: normalizeStatus(rowStr(row, "status"), scheduledAt),
    speaker_name:
      cleanText(rowStr(row, "speaker_name") || "Lead Macro Strategist", 100) ||
      "Lead Macro Strategist",
    speaker_role:
      cleanText(rowStr(row, "speaker_role") || "Institutional Research Desk", 120) ||
      "Institutional Research Desk",
    speaker_photo_url: speakerPhotoUrl,
    speaker_profile_url: speakerPhotoUrl,
    cover_image_url: coverImageUrl,
    webinar_image_url: coverImageUrl,
    banner_image_url: bannerImageUrl,
    sponsor_banner_url: bannerImageUrl,
    brand_logo_url: bannerImageUrl,
    sponsor_brand_name: sponsorBrand,
    sponsor_broker_name: sponsorBrand,
    sponsor_logos: sponsorLogoUrls,
    sponsor_logos_json: sponsorLogos,
    sponsors: sponsorLogos,
    co_hosts: coHosts,
    cta_label: ctaLabel,
    cta_url: ctaUrl,
    q_and_a: qAndA,
    featured_on_home: featuredOnHome,
    show_countdown: showCountdown,
    metadata,
    stream_url: streamUrl,
    streaming_url: streamUrl,
    stream_or_join_url: streamUrl,
    recording_url: sanitizeMediaUrl(rowStr(row, "recording_url"), null),
    max_attendees: Math.max(10, Math.round(rowNum(row, "max_attendees", 250))),
    registration_count: Math.max(0, Math.round(rowNum(row, "registration_count", 0))),
    is_published: rowNum(row, "is_published", 1) === 1,
    source: "turso_cms",
    created_at: rowStr(row, "created_at") || undefined,
    updated_at: rowStr(row, "updated_at") || undefined,
  };
}

function mapSupabaseWebinarEventRow(raw: unknown): UnifiedWebinarRecord | null {
  const row = asRecord(raw);
  const id = readStr(row, "id");
  const title = cleanText(readStr(row, "title"), 200);
  if (!id || !title) return null;

  const rawCadence = normalizeCadence(readOptStr(row, "cadence"));
  const rawStatusStr = (readOptStr(row, "status") || "").toLowerCase();
  const rawScheduledAt =
    readStr(row, "scheduled_at", "date_time", "date") || new Date().toISOString();
  const parsedScheduledMs = Date.parse(rawScheduledAt);
  const isArchivedStatus =
    rawStatusStr === "past" || rawStatusStr === "ended" || rawStatusStr === "completed" || rawStatusStr === "archived";
  const scheduledAt =
    rawCadence === "weekend" &&
    !isArchivedStatus &&
    !Number.isNaN(parsedScheduledMs) &&
    parsedScheduledMs < Date.now() - 2 * 3600 * 1000
      ? getNextSunday20UtcIso()
      : rawScheduledAt;
  const sponsorBrand =
    cleanText(
      readStr(row, "sponsor_brand_name", "sponsor_broker_name") ||
        "Vantage Markets (Institutional ECN Desk)",
      120
    ) || "Vantage Markets (Institutional ECN Desk)";
  const summary = cleanText(
    readStr(row, "summary", "description") || "Institutional Live Briefing",
    600
  );
  const streamUrl = sanitizeMediaUrl(
    readOptStr(row, "stream_url", "stream_or_join_url"),
    null
  );

  const aboutContent = sanitizeMultilineBody(
    readStr(row, "about_content", "about_markdown", "description") || summary,
    8000
  );
  const speakerPhotoUrl = sanitizeWebinarMediaUrl(
    readOptStr(row, "speaker_photo_url", "speaker_profile_url", "speaker_image"),
    null
  );
  const coverImageUrl = sanitizeWebinarMediaUrl(
    readOptStr(row, "cover_image_url", "webinar_image_url", "cover_image"),
    null
  );
  const rawBannerUrl = sanitizeWebinarMediaUrl(
    readOptStr(row, "banner_image_url", "sponsor_banner_url", "brand_logo_url"),
    null
  );
  const bannerImageUrl = rawBannerUrl && rawBannerUrl !== DEFAULT_BANNER_A ? rawBannerUrl : null;
  const sponsorLogos = parseSponsorLogos(
    row.sponsor_logos_json ?? row.sponsor_logos ?? row.sponsors
  );
  const sponsorLogoUrls = buildCombinedSponsorLogoUrls(sponsorLogos, bannerImageUrl);
  const metadata = parseJsonRecord(row.metadata_json ?? row.metadata);
  const coHosts = parseCoHosts(row.co_hosts ?? metadata.co_hosts);
  const qAndA = parseQaItems(row.q_and_a ?? metadata.q_and_a);
  const ctaLabel = cleanText(
    readStr(row, "cta_label", "ctaLabel") || readStr(metadata, "cta_label", "ctaLabel"),
    80
  );
  const ctaUrl = sanitizeMediaUrl(
    readOptStr(row, "cta_url", "ctaUrl") ?? readOptStr(metadata, "cta_url", "ctaUrl"),
    null
  );
  const featuredOnHome = Boolean(
    row.featured_on_home ?? metadata.featured_on_home ?? false
  );
  const showCountdown =
    row.show_countdown !== undefined
      ? Boolean(row.show_countdown)
      : metadata.show_countdown !== undefined
        ? Boolean(metadata.show_countdown)
        : true;

  return {
    id,
    title,
    slug: readStr(row, "slug") || slugify(title),
    summary,
    about_content: aboutContent,
    about_markdown: aboutContent,
    cadence: normalizeCadence(readOptStr(row, "cadence")),
    scheduled_at: scheduledAt,
    duration_mins: Math.max(
      10,
      Math.round(readNum(row, 60, "duration_mins", "duration"))
    ),
    status: normalizeStatus(readOptStr(row, "status"), scheduledAt),
    speaker_name:
      cleanText(
        readStr(row, "speaker_name", "instructor") || "Lead Macro Strategist",
        100
      ) || "Lead Macro Strategist",
    speaker_role:
      cleanText(
        readStr(row, "speaker_role") || "Institutional Macro Research Desk",
        120
      ) || "Institutional Macro Research Desk",
    speaker_photo_url: speakerPhotoUrl,
    speaker_profile_url: speakerPhotoUrl,
    cover_image_url: coverImageUrl,
    webinar_image_url: coverImageUrl,
    banner_image_url: bannerImageUrl,
    sponsor_banner_url: bannerImageUrl,
    brand_logo_url: bannerImageUrl,
    sponsor_brand_name: sponsorBrand,
    sponsor_broker_name: sponsorBrand,
    sponsor_logos: sponsorLogoUrls,
    sponsor_logos_json: sponsorLogos,
    sponsors: sponsorLogos,
    co_hosts: coHosts,
    cta_label: ctaLabel,
    cta_url: ctaUrl,
    q_and_a: qAndA,
    featured_on_home: featuredOnHome,
    show_countdown: showCountdown,
    metadata,
    stream_url: streamUrl,
    streaming_url: streamUrl,
    stream_or_join_url: streamUrl,
    recording_url: sanitizeMediaUrl(readOptStr(row, "recording_url"), null),
    max_attendees: Math.max(10, Math.round(readNum(row, 250, "max_attendees"))),
    registration_count: Math.max(
      0,
      Math.round(readNum(row, 0, "registration_count"))
    ),
    is_published: row.is_published === undefined ? true : Boolean(row.is_published),
    source: "supabase_webinar_events",
    created_at: readOptStr(row, "created_at") || undefined,
    updated_at: readOptStr(row, "updated_at") || undefined,
  };
}

async function loadMergedWebinars(options: {
  includeUnpublished: boolean;
}): Promise<{ webinars: UnifiedWebinarRecord[]; sources: string[] }> {
  const sources: string[] = [];
  const tursoRecords: UnifiedWebinarRecord[] = [];
  const tombstones = new Set<string>();
  const tursoRegCounts = new Map<string, number>();

  const client = await ensureWebinarTursoSchema();
  if (client) {
    try {
      const [wRes, tRes, cRes] = await Promise.all([
        client.execute(`SELECT * FROM cms_webinars ORDER BY scheduled_at ASC LIMIT 200`),
        client.execute(`SELECT id FROM cms_webinar_tombstones LIMIT 200`),
        client.execute(
          `SELECT webinar_id, COUNT(*) AS cnt FROM crm_webinar_registrations GROUP BY webinar_id`
        ),
      ]);

      for (const row of wRes.rows) {
        const mapped = mapTursoWebinarRow(row);
        if (mapped) tursoRecords.push(mapped);
      }
      if (tursoRecords.length > 0) sources.push("turso_cms_webinars");

      for (const row of tRes.rows) {
        const tid = rowStr(row, "id");
        if (tid) tombstones.add(tid);
      }

      for (const row of cRes.rows) {
        const wid = rowStr(row, "webinar_id");
        const cnt = rowNum(row, "cnt", 0);
        if (wid) tursoRegCounts.set(wid, cnt);
      }
    } catch (err: unknown) {
      logger.warn(
        { err: getErrorMessage(err, "turso read warning") },
        "Turso webinar read fallback"
      );
    }
  }

  const supabaseEventRecords: UnifiedWebinarRecord[] = [];
  const supabaseLegacyRecords: UnifiedWebinarRecord[] = [];

  try {
    const [eventsRes, legacyRes] = await Promise.all([
      supabaseAdmin
        .from("webinar_events")
        .select("*")
        .order("scheduled_at", { ascending: true })
        .limit(100),
      supabaseAdmin.from("webinars").select("*").limit(50),
    ]);

    if (Array.isArray(eventsRes.data) && eventsRes.data.length > 0) {
      for (const item of eventsRes.data) {
        const mapped = mapSupabaseWebinarEventRow(item);
        if (mapped) supabaseEventRecords.push(mapped);
      }
      if (supabaseEventRecords.length > 0) sources.push("supabase_webinar_events");
    }

    if (Array.isArray(legacyRes.data) && legacyRes.data.length > 0) {
      for (const item of legacyRes.data) {
        const mapped = mapSupabaseWebinarEventRow(item);
        if (mapped) {
          mapped.source = "supabase_webinars";
          supabaseLegacyRecords.push(mapped);
        }
      }
      if (supabaseLegacyRecords.length > 0) sources.push("supabase_webinars");
    }
  } catch {
    // Non-blocking: Turso + baseline catalog remain intact
  }

  // Reconcile with deterministic precedence: Turso CMS > webinar_events > webinars > defaults
  const byKey = new Map<string, UnifiedWebinarRecord>();
  const slugIndex = new Map<string, string>();
  const usedCoverKeys = new Set<string>();

  const registerRecord = (record: UnifiedWebinarRecord) => {
    if (tombstones.has(record.id) || tombstones.has(record.slug)) return;
    const existingIdForSlug = slugIndex.get(record.slug);
    if (byKey.has(record.id) || (existingIdForSlug && byKey.has(existingIdForSlug))) {
      return;
    }

    let resolvedCover = record.cover_image_url;
    if (!resolvedCover) {
      resolvedCover = pickHqCategoryPhoto("central_banks", record.title, usedCoverKeys, 1400, "webp");
    } else {
      usedCoverKeys.add(getCanonicalPhotoKey(resolvedCover));
    }

    const regCount = Math.max(
      record.registration_count,
      tursoRegCounts.get(record.id) ?? 0
    );
    const reconciled: UnifiedWebinarRecord = {
      ...record,
      cover_image_url: resolvedCover,
      webinar_image_url: resolvedCover,
      registration_count: regCount,
    };

    byKey.set(record.id, reconciled);
    slugIndex.set(record.slug, record.id);
  };

  for (const r of tursoRecords) registerRecord(r);
  for (const r of supabaseEventRecords) registerRecord(r);
  for (const r of supabaseLegacyRecords) registerRecord(r);

  if (sources.length === 0) {
    sources.push("crm_empty");
  }

  const priorityRank = (w: UnifiedWebinarRecord): number => {
    if (w.featured_on_home) return 0;
    if (w.status === "live") return 1;
    if (w.status === "upcoming") return 2;
    return 3;
  };

  const all = Array.from(byKey.values()).sort((a, b) => {
    const rankDiff = priorityRank(a) - priorityRank(b);
    if (rankDiff !== 0) return rankDiff;
    if (a.status === "past" && b.status === "past") {
      return Date.parse(b.scheduled_at) - Date.parse(a.scheduled_at);
    }
    return Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at);
  });

  const filtered = options.includeUnpublished
    ? all
    : all.filter((w) => w.is_published);

  return { webinars: filtered, sources };
}

function buildInstitutionalEmailHtml(params: {
  subject: string;
  headline: string;
  body: string;
  ctaUrl?: string | null;
  ctaLabel?: string;
}): string {
  const safeHeadline = sanitizeEditorialText(params.headline, 240);
  const safeBodyHtml = sanitizeMultilineBody(params.body, 8000)
    .split(/\n+/)
    .map((para) => `<p style="margin:0 0 14px;color:#CBD5E1;line-height:1.65;">${para}</p>`)
    .join("");
  const ctaHtml =
    params.ctaUrl && isSafeUrl(params.ctaUrl, false)
      ? `<div style="margin:26px 0 8px;">
           <a href="${params.ctaUrl}" style="display:inline-block;padding:12px 24px;background:#D4AF37;color:#06080D;text-decoration:none;font-weight:700;border-radius:6px;font-size:14px;">
             ${sanitizeEditorialText(params.ctaLabel || "Open Institutional Session", 60)}
           </a>
         </div>`
      : "";

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#06080D;font-family:Inter,Arial,sans-serif;color:#F8FAFC;">
    <div style="max-width:600px;margin:0 auto;background:#0D121D;border:1px solid rgba(212,175,55,0.28);border-radius:12px;padding:30px;">
      <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#D4AF37;font-weight:700;margin-bottom:10px;">
        IFXTRADES INSTITUTIONAL BRIEFINGS · EST. 2018
      </div>
      <h1 style="margin:0 0 18px;font-size:22px;line-height:1.3;color:#F8FAFC;">${safeHeadline}</h1>
      ${safeBodyHtml}
      ${ctaHtml}
      <hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin:26px 0 16px;" />
      <p style="margin:0;font-size:11px;line-height:1.5;color:#94A3B8;">
        IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
      </p>
    </div>
  </body>
</html>`;
}

async function sendViaResendApi(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: params.from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
      signal: AbortSignal.timeout(6500),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        ok: false,
        error: `Resend API (${res.status}): ${errText.slice(0, 180)}`,
      };
    }

    const json = asRecord(await res.json().catch(() => ({})));
    return { ok: true, id: readStr(json, "id") || undefined };
  } catch (err: unknown) {
    return {
      ok: false,
      error: getErrorMessage(err, "Resend network error"),
    };
  }
}

function getSmtpConfig(): {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
} | null {
  const host = (process.env.SMTP_HOST || "").trim();
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();
  if (!host || !user || !pass) return null;

  const portNum = Number.parseInt((process.env.SMTP_PORT || "587").trim(), 10);
  const port = Number.isFinite(portNum) && portNum > 0 ? portNum : 587;
  const from =
    (process.env.MAIL_FROM_EMAIL || process.env.SMTP_FROM || user).trim();

  return {
    host,
    port,
    secure: port === 465 || process.env.SMTP_SECURE === "true",
    user,
    pass,
    from,
  };
}

export class WebinarController {
  /**
   * GET /api/webinars
   * Public endpoint returning published webinars reconciled across Turso, Supabase, and clean defaults.
   */
  static async getWebinars(req: Request, res: Response): Promise<void> {
    try {
      const statusFilter =
        typeof req.query.status === "string"
          ? req.query.status.trim().toLowerCase()
          : "";
      const cadenceFilter =
        typeof req.query.cadence === "string"
          ? req.query.cadence.trim().toLowerCase()
          : "";

      const { webinars, sources } = await loadMergedWebinars({
        includeUnpublished: false,
      });

      const filtered = webinars.filter((w) => {
        if (statusFilter && w.status !== statusFilter) return false;
        if (cadenceFilter && w.cadence !== cadenceFilter) return false;
        return true;
      });

      if (typeof res.setHeader === "function") {
        res.setHeader("Cache-Control", "public, max-age=15, s-maxage=30, stale-while-revalidate=120");
      }
      res.status(200).json({
        success: true,
        data: filtered,
        error: null,
        meta: {
          count: filtered.length,
          sources,
        },
      });
    } catch (err: unknown) {
      logger.error(
        { err: getErrorMessage(err, "unknown") },
        "Unhandled error in WebinarController.getWebinars"
      );
      res.status(500).json({
        success: false,
        data: null,
        error: "Internal server error fetching webinars",
        meta: {},
      });
    }
  }

  /**
   * GET /api/webinars/:id
   * Public detail endpoint resolving a webinar by ID or slug.
   */
  static async getWebinarById(req: Request, res: Response): Promise<void> {
    try {
      const idOrSlug = typeof req.params.id === "string" ? req.params.id.trim() : "";
      if (!idOrSlug) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Missing webinar identifier",
          meta: {},
        });
        return;
      }

      const includeUnpublished = await isAuthorizedAdmin(req);
      const { webinars } = await loadMergedWebinars({ includeUnpublished });
      const found = webinars.find(
        (w) => w.id === idOrSlug || w.slug === idOrSlug
      );

      if (!found) {
        res.status(404).json({
          success: false,
          data: null,
          error: "Webinar session not found",
          meta: {},
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: found,
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed fetching webinar detail"),
        meta: {},
      });
    }
  }

  /**
   * POST /api/webinars/:id/register
   * Persists registration across Turso (`crm_webinar_registrations`, `crm_leads`)
   * and Supabase (`crm_leads_contacts`, `webinar_registrations`), plus optional confirmation email.
   */
  static async registerWebinar(req: Request, res: Response): Promise<void> {
    try {
      const webinarIdOrSlug =
        typeof req.params.id === "string" ? req.params.id.trim() : "";
      if (!webinarIdOrSlug) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Missing webinar identifier in route parameter",
          meta: {},
        });
        return;
      }

      const body = asRecord(req.body);
      const rawEmail = body.email;

      if (
        typeof rawEmail !== "string" ||
        !rawEmail.includes("@") ||
        !EMAIL_REGEX.test(rawEmail.trim())
      ) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Valid email address is required for webinar registration",
          meta: {},
        });
        return;
      }

      const cleanEmail = rawEmail.trim().toLowerCase();
      const rawName = readOptStr(body, "full_name", "fullName", "name");
      const cleanName = sanitizeEditorialText(
        rawName || cleanEmail.split("@")[0] || "Trader",
        100
      );
      const cleanTelegram = readOptStr(
        body,
        "telegram_handle",
        "telegramHandle",
        "phone_or_telegram"
      );
      const rawSegment = readStr(body, "trading_segment", "tradingSegment").toLowerCase();
      const segment = VALID_SEGMENTS.includes(rawSegment) ? rawSegment : "forex";

      const utmSource = readOptStr(body, "utm_source", "utmSource");
      const utmCampaign = readOptStr(body, "utm_campaign", "utmCampaign");
      const utmMedium = readOptStr(body, "utm_medium", "utmMedium");
      const ref = readOptStr(body, "ref");

      const { webinars } = await loadMergedWebinars({ includeUnpublished: true });
      const webinar =
        webinars.find(
          (w) => w.id === webinarIdOrSlug || w.slug === webinarIdOrSlug
        ) || null;

      const effectiveWebinarId = webinar?.id || webinarIdOrSlug;
      const webinarTitle = webinar?.title || "Institutional Live Webinar";
      const scheduledAt =
        webinar?.scheduled_at || new Date(Date.now() + 3 * 86400000).toISOString();
      const sponsorBrand =
        webinar?.sponsor_brand_name || "Vetted Partner Desk";
      const streamUrl =
        webinar?.stream_url || "https://www.ifxtrades.com/academy#live";

      const regId = `reg_${crypto.randomUUID().slice(0, 12)}`;
      const nowIso = new Date().toISOString();

      // 1. Turso registration + registration_count + CRM lead offload
      const tursoClient = await ensureWebinarTursoSchema();
      if (tursoClient) {
        try {
          const existingReg = await tursoClient.execute({
            sql: `SELECT id FROM crm_webinar_registrations WHERE webinar_id = ? AND email = ? LIMIT 1`,
            args: [effectiveWebinarId, cleanEmail],
          });
          const isNewRegistration = existingReg.rows.length === 0;

          await tursoClient.execute({
            sql: `INSERT INTO crm_webinar_registrations (
                    id, webinar_id, webinar_title, full_name, email, telegram_handle,
                    trading_segment, sponsor_brand_name, utm_source, utm_campaign,
                    utm_medium, ref, attended, created_at
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                  ON CONFLICT(webinar_id, email) DO UPDATE SET
                    full_name = excluded.full_name,
                    telegram_handle = COALESCE(excluded.telegram_handle, crm_webinar_registrations.telegram_handle),
                    trading_segment = excluded.trading_segment`,
            args: [
              regId,
              effectiveWebinarId,
              webinarTitle,
              cleanName,
              cleanEmail,
              cleanTelegram,
              segment,
              sponsorBrand,
              utmSource,
              utmCampaign,
              utmMedium,
              ref,
              nowIso,
            ],
          });

          if (isNewRegistration) {
            await tursoClient.execute({
              sql: `UPDATE cms_webinars SET registration_count = registration_count + 1, updated_at = ? WHERE id = ?`,
              args: [nowIso, effectiveWebinarId],
            });
          }
        } catch (tursoRegErr: unknown) {
          logger.warn(
            { err: getErrorMessage(tursoRegErr, "turso reg warning") },
            "Turso crm_webinar_registrations upsert warning"
          );
        }
      }

      const offloadDb = getOffloadDb();
      if (offloadDb) {
        try {
          await offloadDb.insert(crmLeadsOffload).values({
            id: `lead_${crypto.randomUUID()}`,
            fullName: cleanName,
            email: cleanEmail,
            contactHandle: cleanTelegram,
            leadType: "webinar",
            segment: segment === "ib" ? "ib_partner" : "trader",
            stage: "QUALIFIED",
            intentScore: 65,
            sourceChannel: utmMedium || utmSource || "webinar",
            campaignSlug: utmCampaign || webinar?.slug || effectiveWebinarId,
            sponsorSlug: ref || sponsorBrand,
            notes: `Registered for live webinar: ${webinarTitle}`,
            metadataJson: JSON.stringify({
              webinar_id: effectiveWebinarId,
              webinar_title: webinarTitle,
              sponsor_brand_name: sponsorBrand,
              utm_source: utmSource,
              utm_campaign: utmCampaign,
              utm_medium: utmMedium,
              ref,
            }),
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        } catch (leadErr: unknown) {
          logger.warn(
            { err: getErrorMessage(leadErr, "lead insert warning") },
            "Turso crm_leads webinar mirror skipped"
          );
        }
      }

      // 2. Best-effort Supabase CRM + legacy table mirror
      let contactId: string | null = null;
      try {
        const crmSegment = segment === "ib" ? "ib_partner" : "trader";
        const metaJson: Record<string, unknown> = {
          registered_webinar_id: effectiveWebinarId,
          registered_webinar_title: webinarTitle,
          sponsor_broker_name: sponsorBrand,
          utm_source: utmSource,
          utm_campaign: utmCampaign,
          utm_medium: utmMedium,
          ref,
          registered_at: nowIso,
        };

        const existing = await supabaseAdmin
          .from("crm_leads_contacts")
          .select("id, metadata_json")
          .eq("email", cleanEmail)
          .maybeSingle();

        const existingData = asRecord(existing.data);
        const existingId = readOptStr(existingData, "id");
        if (existingId) {
          contactId = existingId;
          const mergedMeta = {
            ...asRecord(existingData.metadata_json),
            ...metaJson,
          };
          await supabaseAdmin
            .from("crm_leads_contacts")
            .update({
              phone_or_telegram: cleanTelegram || undefined,
              metadata_json: mergedMeta,
              updated_at: nowIso,
            })
            .eq("id", contactId);
        } else {
          const adminUser = await supabaseAdmin
            .from("users")
            .select("id")
            .eq("role", "admin")
            .limit(1)
            .maybeSingle();
          const adminUserRec = asRecord(adminUser.data);
          const ownerId =
            readOptStr(adminUserRec, "id") ||
            "00000000-0000-0000-0000-000000000000";

          const inserted = await supabaseAdmin
            .from("crm_leads_contacts")
            .insert([
              {
                owner_id: ownerId,
                name: cleanName,
                email: cleanEmail,
                phone_or_telegram: cleanTelegram,
                source: "webinar",
                segment: crmSegment,
                stage: "qualified",
                status: "active",
                notes: `Registered for sponsored webinar: ${webinarTitle} (Sponsor: ${sponsorBrand})`,
                metadata_json: metaJson,
              },
            ])
            .select("id")
            .single();

          const insertedRec = asRecord(inserted.data);
          contactId = readOptStr(insertedRec, "id");
        }
      } catch (crmErr: unknown) {
        logger.warn(
          { err: getErrorMessage(crmErr, "crm sync warning") },
          "CRM contact upsert skipped during webinar registration"
        );
      }

      if (isUuid(effectiveWebinarId)) {
        try {
          await supabaseAdmin.from("webinar_registrations").upsert(
            [
              {
                webinar_id: effectiveWebinarId,
                contact_id: contactId,
                full_name: cleanName,
                email: cleanEmail,
                telegram_handle: cleanTelegram,
                trading_segment: segment,
                attended: false,
                metadata_json: {
                  sponsor_broker: sponsorBrand,
                  utm_source: utmSource,
                },
              },
            ],
            { onConflict: "webinar_id,email" }
          );
        } catch {
          // Best-effort mirror
        }
      }

      // 3. Optional Resend confirmation email if configured (never blocks or fakes delivery)
      let emailConfirmationSent = false;
      const resendKey = (process.env.RESEND_API_KEY || "").trim();
      if (resendKey) {
        const fromAddress = (
          process.env.RESEND_FROM_EMAIL ||
          process.env.MAIL_FROM_EMAIL ||
          "IFXTrades Institutional Desk <onboarding@resend.dev>"
        ).trim();
        const emailSubject = `Confirmed Seat: ${webinarTitle}`;
        const emailBody = `Hello ${cleanName},\n\nYour seat is confirmed for "${webinarTitle}" scheduled at ${scheduledAt}.\nSession Sponsor: ${sponsorBrand}.\n\nJoin link: ${streamUrl}`;
        const html = buildInstitutionalEmailHtml({
          subject: emailSubject,
          headline: `Registration Confirmed: ${webinarTitle}`,
          body: emailBody,
          ctaUrl: streamUrl,
          ctaLabel: "Access Webinar Room",
        });
        const sent = await sendViaResendApi({
          apiKey: resendKey,
          from: fromAddress,
          to: cleanEmail,
          subject: emailSubject,
          html,
          text: emailBody,
        });
        emailConfirmationSent = sent.ok;
      }

      res.status(200).json({
        success: true,
        data: {
          registration_id: regId,
          webinar_id: effectiveWebinarId,
          webinar_title: webinarTitle,
          scheduled_at: scheduledAt,
          sponsor_brand_name: sponsorBrand,
          sponsor_broker_name: sponsorBrand,
          attendee_email: cleanEmail,
          status: "confirmed",
          email_confirmation_sent: emailConfirmationSent,
        },
        error: null,
        meta: {
          message: `Registration confirmed for ${webinarTitle}. Access details prepared for ${cleanEmail}.`,
        },
      });
    } catch (err: unknown) {
      logger.error(
        { err: getErrorMessage(err, "unknown") },
        "Unhandled error in WebinarController.registerWebinar"
      );
      res.status(500).json({
        success: false,
        data: null,
        error: "Internal server error during webinar registration",
        meta: {},
      });
    }
  }

  /**
   * GET /api/admin/webinars
   * Lists all webinars (published + drafts) for CRM & CMS editing.
   */
  static async adminListWebinars(req: Request, res: Response): Promise<void> {
    if (!(await isAuthorizedAdmin(req))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized",
        meta: {},
      });
      return;
    }

    try {
      const { webinars, sources } = await loadMergedWebinars({
        includeUnpublished: true,
      });

      res.status(200).json({
        success: true,
        data: webinars,
        error: null,
        meta: { count: webinars.length, sources },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed listing webinars"),
        meta: {},
      });
    }
  }

  /**
   * POST /api/admin/webinars
   * PUT/PATCH /api/admin/webinars/:id
   * Creates or updates a rich webinar across Turso `cms_webinars` and Supabase mirrors.
   */
  static async adminSaveWebinar(req: Request, res: Response): Promise<void> {
    if (!(await isAuthorizedAdmin(req))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized",
        meta: {},
      });
      return;
    }

    try {
      const body = asRecord(req.body);
      const paramId =
        typeof req.params.id === "string" && req.params.id.trim()
          ? req.params.id.trim()
          : "";
      const bodyId = readOptStr(body, "id");
      const isUpdate = Boolean(paramId || bodyId);
      const id = paramId || bodyId || crypto.randomUUID();

      const rawTitle = readStr(body, "title");
      const title = cleanText(rawTitle, 200);
      if (!title) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Webinar title is required",
          meta: {},
        });
        return;
      }

      const rawSummary = readStr(body, "summary", "description") || title;
      const rawAbout =
        readStr(body, "about_content", "aboutContent", "about_markdown") ||
        rawSummary;
      const rawSpeaker = readStr(body, "speaker_name", "speakerName") || "Lead Macro Strategist";
      const rawSponsor =
        readStr(
          body,
          "sponsor_brand_name",
          "sponsorBrandName",
          "sponsor_broker_name",
          "sponsorBrokerName"
        ) || "Vantage Markets (Institutional ECN Desk)";

      if (
        hasComplianceViolation(
          `${rawTitle} ${rawSummary} ${rawAbout} ${rawSpeaker} ${rawSponsor}`
        )
      ) {
        res.status(400).json({
          success: false,
          data: null,
          error:
            "Compliance Gate rejected webinar: forbidden bot, guaranteed-return, or datacenter claims detected.",
          meta: {},
        });
        return;
      }

      const rawScheduledAt = readStr(body, "scheduled_at", "scheduledAt", "date_time");
      const parsedScheduledMs = rawScheduledAt ? Date.parse(rawScheduledAt) : Number.NaN;
      const scheduledAt = !Number.isNaN(parsedScheduledMs)
        ? new Date(parsedScheduledMs).toISOString()
        : new Date(Date.now() + 3 * 86400000).toISOString();

      let slug = slugify(readOptStr(body, "slug") || title);
      const summary = cleanText(rawSummary, 600);
      const aboutContent = sanitizeMultilineBody(rawAbout, 10000);
      const cadence = normalizeCadence(readOptStr(body, "cadence"));
      const durationMins = Math.max(
        10,
        Math.min(480, Math.round(readNum(body, 60, "duration_mins", "durationMins", "duration")))
      );
      const status = normalizeStatus(readOptStr(body, "status"), scheduledAt);
      const speakerName = cleanText(rawSpeaker, 100);
      const speakerRole =
        cleanText(
          readStr(body, "speaker_role", "speakerRole") ||
            "Institutional Research Desk",
          120
        ) || "Institutional Research Desk";
      const speakerPhotoUrl = sanitizeWebinarMediaUrl(
        readOptStr(body, "speaker_photo_url", "speakerPhotoUrl", "speaker_profile_url"),
        null
      );
      const coverImageUrl = sanitizeWebinarMediaUrl(
        readOptStr(
          body,
          "cover_image_url",
          "coverImageUrl",
          "webinar_image_url",
          "cover_image"
        ),
        null
      );
      const bannerImageUrl = sanitizeWebinarMediaUrl(
        readOptStr(
          body,
          "banner_image_url",
          "bannerImageUrl",
          "sponsor_banner_url",
          "brand_logo_url"
        ),
        null
      );
      const sponsorBrandName = cleanText(rawSponsor, 120);
      const sponsorLogos = parseSponsorLogos(
        body.sponsor_logos_json ?? body.sponsorLogos ?? body.sponsor_logos ?? body.sponsors
      );
      const sponsorLogoUrls = buildCombinedSponsorLogoUrls(sponsorLogos, bannerImageUrl);
      const bodyMeta = parseJsonRecord(body.metadata ?? body.metadata_json);
      const coHosts = parseCoHosts(body.co_hosts ?? body.coHosts ?? bodyMeta.co_hosts);
      const qAndA = parseQaItems(body.q_and_a ?? body.qAndA ?? bodyMeta.q_and_a);
      const ctaLabel = cleanText(
        readStr(body, "cta_label", "ctaLabel") || readStr(bodyMeta, "cta_label", "ctaLabel"),
        80
      );
      const ctaUrl = sanitizeMediaUrl(
        readOptStr(body, "cta_url", "ctaUrl") ?? readOptStr(bodyMeta, "cta_url", "ctaUrl"),
        null
      );
      const featuredOnHome = Boolean(
        body.featured_on_home ?? body.featuredOnHome ?? bodyMeta.featured_on_home
      );
      const showCountdown =
        body.show_countdown === undefined && body.showCountdown === undefined && bodyMeta.show_countdown === undefined
          ? true
          : Boolean(body.show_countdown ?? body.showCountdown ?? bodyMeta.show_countdown);
      const mergedMetadata: Record<string, unknown> = {
        ...bodyMeta,
        co_hosts: coHosts,
        q_and_a: qAndA,
        featured_on_home: featuredOnHome,
        show_countdown: showCountdown,
        ...(ctaLabel ? { cta_label: ctaLabel } : {}),
        ...(ctaUrl ? { cta_url: ctaUrl } : {}),
      };
      const streamUrl = sanitizeMediaUrl(
        readOptStr(body, "stream_url", "streamUrl", "streaming_url", "stream_or_join_url"),
        null
      );
      const recordingUrl = sanitizeMediaUrl(
        readOptStr(body, "recording_url", "recordingUrl"),
        null
      );
      const maxAttendees = Math.max(
        5,
        Math.min(50000, Math.round(readNum(body, 250, "max_attendees", "maxAttendees")))
      );
      const registrationCount = Math.max(
        0,
        Math.round(readNum(body, 0, "registration_count", "registrationCount"))
      );
      const isPublished =
        body.is_published === undefined &&
        body.isPublished === undefined &&
        body.published === undefined
          ? true
          : Boolean(body.is_published ?? body.isPublished ?? body.published);

      const nowIso = new Date().toISOString();
      const tursoClient = await ensureWebinarTursoSchema();
      let tursoSaved = false;

      if (tursoClient) {
        // Avoid slug collision on different ID
        const slugCollision = await tursoClient.execute({
          sql: `SELECT id FROM cms_webinars WHERE slug = ? AND id != ? LIMIT 1`,
          args: [slug, id],
        });
        if (slugCollision.rows.length > 0) {
          slug = `${slug.slice(0, 62)}-${id.slice(0, 6)}`;
        }

        await tursoClient.execute({
          sql: `DELETE FROM cms_webinar_tombstones WHERE id = ?`,
          args: [id],
        });

        await tursoClient.execute({
          sql: `INSERT INTO cms_webinars (
                  id, title, slug, summary, about_content, cadence, scheduled_at,
                  duration_mins, status, speaker_name, speaker_role, speaker_photo_url,
                  cover_image_url, banner_image_url, sponsor_brand_name, sponsor_logos_json,
                  metadata_json, stream_url, recording_url, max_attendees, registration_count,
                  is_published, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  title = excluded.title,
                  slug = excluded.slug,
                  summary = excluded.summary,
                  about_content = excluded.about_content,
                  cadence = excluded.cadence,
                  scheduled_at = excluded.scheduled_at,
                  duration_mins = excluded.duration_mins,
                  status = excluded.status,
                  speaker_name = excluded.speaker_name,
                  speaker_role = excluded.speaker_role,
                  speaker_photo_url = excluded.speaker_photo_url,
                  cover_image_url = excluded.cover_image_url,
                  banner_image_url = excluded.banner_image_url,
                  sponsor_brand_name = excluded.sponsor_brand_name,
                  sponsor_logos_json = excluded.sponsor_logos_json,
                  metadata_json = excluded.metadata_json,
                  stream_url = excluded.stream_url,
                  recording_url = excluded.recording_url,
                  max_attendees = excluded.max_attendees,
                  registration_count = CASE
                    WHEN excluded.registration_count > cms_webinars.registration_count
                    THEN excluded.registration_count
                    ELSE cms_webinars.registration_count
                  END,
                  is_published = excluded.is_published,
                  updated_at = excluded.updated_at`,
          args: [
            id,
            title,
            slug,
            summary,
            aboutContent,
            cadence,
            scheduledAt,
            durationMins,
            status,
            speakerName,
            speakerRole,
            speakerPhotoUrl,
            coverImageUrl,
            bannerImageUrl,
            sponsorBrandName,
            JSON.stringify(sponsorLogos),
            JSON.stringify(mergedMetadata),
            streamUrl,
            recordingUrl,
            maxAttendees,
            registrationCount,
            isPublished ? 1 : 0,
            nowIso,
            nowIso,
          ],
        });
        tursoSaved = true;
      }

      // Mirror best-effort to Supabase webinar_events (when ID is UUID-compatible)
      let supabaseSynced = false;
      if (isUuid(id)) {
        try {
          const { error } = await supabaseAdmin.from("webinar_events").upsert(
            [
              {
                id,
                title,
                slug,
                summary,
                speaker_name: speakerName,
                sponsor_broker_name: sponsorBrandName,
                scheduled_at: scheduledAt,
                stream_or_join_url: streamUrl,
                is_published: isPublished,
                updated_at: nowIso,
              },
            ],
            { onConflict: "id" }
          );
          if (!error) supabaseSynced = true;
        } catch {
          // Non-blocking fallback
        }
      }

      if (!tursoSaved && !supabaseSynced) {
        res.status(503).json({
          success: false,
          data: null,
          error:
            "Configure TURSO_DATABASE_URL (or USE_LOCAL_SQLITE=true) or Supabase service credentials to persist webinars.",
          meta: {},
        });
        return;
      }

      const saved: UnifiedWebinarRecord = {
        id,
        title,
        slug,
        summary,
        about_content: aboutContent,
        about_markdown: aboutContent,
        cadence,
        scheduled_at: scheduledAt,
        duration_mins: durationMins,
        status,
        speaker_name: speakerName,
        speaker_role: speakerRole,
        speaker_photo_url: speakerPhotoUrl,
        speaker_profile_url: speakerPhotoUrl,
        cover_image_url: coverImageUrl,
        webinar_image_url: coverImageUrl,
        banner_image_url: bannerImageUrl,
        sponsor_banner_url: bannerImageUrl,
        brand_logo_url: bannerImageUrl,
        sponsor_brand_name: sponsorBrandName,
        sponsor_broker_name: sponsorBrandName,
        sponsor_logos: sponsorLogoUrls,
        sponsor_logos_json: sponsorLogos,
        sponsors: sponsorLogos,
        co_hosts: coHosts,
        cta_label: ctaLabel,
        cta_url: ctaUrl,
        q_and_a: qAndA,
        featured_on_home: featuredOnHome,
        show_countdown: showCountdown,
        metadata: mergedMetadata,
        stream_url: streamUrl,
        streaming_url: streamUrl,
        stream_or_join_url: streamUrl,
        recording_url: recordingUrl,
        max_attendees: maxAttendees,
        registration_count: registrationCount,
        is_published: isPublished,
        source: tursoSaved ? "turso_cms" : "supabase_webinar_events",
        updated_at: nowIso,
      };

      res.status(isUpdate ? 200 : 201).json({
        success: true,
        data: saved,
        error: null,
        meta: { turso_saved: tursoSaved, supabase_synced: supabaseSynced },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed saving webinar"),
        meta: {},
      });
    }
  }

  /**
   * DELETE /api/admin/webinars/:id
   * Deletes a webinar from Turso `cms_webinars` and Supabase mirrors.
   */
  static async adminDeleteWebinar(req: Request, res: Response): Promise<void> {
    if (!(await isAuthorizedAdmin(req))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized",
        meta: {},
      });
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
          error: "Webinar id is required",
          meta: {},
        });
        return;
      }

      const idsToDelete = new Set<string>([id]);
      const slugsToDelete = new Set<string>();
      if (!isUuid(id)) {
        slugsToDelete.add(id);
      }

      // Best-effort lookup in Supabase so cross-store id/slug pairs are both cleaned up & tombstoned.
      try {
        const lookupPromises: PromiseLike<unknown>[] = isUuid(id)
          ? [
              supabaseAdmin.from("webinar_events").select("id, slug").eq("id", id).maybeSingle(),
              supabaseAdmin.from("webinars").select("id").eq("id", id).maybeSingle(),
            ]
          : [
              supabaseAdmin.from("webinar_events").select("id, slug").eq("slug", id).maybeSingle(),
            ];
        const lookupResults = await Promise.allSettled(lookupPromises);
        for (const result of lookupResults) {
          if (result.status !== "fulfilled") continue;
          const rec = asRecord((result.value as { data?: unknown })?.data);
          const foundId = readStr(rec, "id");
          const foundSlug = readStr(rec, "slug");
          if (foundId) idsToDelete.add(foundId);
          if (foundSlug) slugsToDelete.add(foundSlug);
        }
      } catch {
        // Non-blocking
      }

      let tursoDeleted = false;
      try {
        const tursoClient = await ensureWebinarTursoSchema();
        if (tursoClient) {
          const existingTurso = await tursoClient.execute({
            sql: `SELECT id, slug FROM cms_webinars WHERE id = ? OR slug = ?`,
            args: [id, id],
          });
          for (const row of existingTurso.rows) {
            const foundId = rowStr(row, "id");
            const foundSlug = rowStr(row, "slug");
            if (foundId) idsToDelete.add(foundId);
            if (foundSlug) slugsToDelete.add(foundSlug);
          }

          const nowIso = new Date().toISOString();
          for (const targetId of idsToDelete) {
            await tursoClient.execute({
              sql: `DELETE FROM cms_webinars WHERE id = ? OR slug = ?`,
              args: [targetId, targetId],
            });
            await tursoClient.execute({
              sql: `INSERT INTO cms_webinar_tombstones (id, deleted_at) VALUES (?, ?)
                    ON CONFLICT(id) DO UPDATE SET deleted_at = excluded.deleted_at`,
              args: [targetId, nowIso],
            });
          }
          for (const targetSlug of slugsToDelete) {
            await tursoClient.execute({
              sql: `DELETE FROM cms_webinars WHERE id = ? OR slug = ?`,
              args: [targetSlug, targetSlug],
            });
            await tursoClient.execute({
              sql: `INSERT INTO cms_webinar_tombstones (id, deleted_at) VALUES (?, ?)
                    ON CONFLICT(id) DO UPDATE SET deleted_at = excluded.deleted_at`,
              args: [targetSlug, nowIso],
            });
          }
          tursoDeleted = true;
        }
      } catch (tursoErr: unknown) {
        logger.warn(
          { err: getErrorMessage(tursoErr, "turso delete warning"), id },
          "Turso webinar delete failed; continuing with Supabase delete"
        );
      }

      let supabaseDeleted = false;
      for (const targetId of idsToDelete) {
        if (!isUuid(targetId)) continue;
        try {
          const r1 = await supabaseAdmin.from("webinar_events").delete().eq("id", targetId);
          if (!r1.error) supabaseDeleted = true;
        } catch {
          // Non-blocking
        }
        try {
          const r2 = await supabaseAdmin.from("webinars").delete().eq("id", targetId);
          if (!r2.error) supabaseDeleted = true;
        } catch {
          // Non-blocking
        }
      }
      for (const targetSlug of slugsToDelete) {
        try {
          const r3 = await supabaseAdmin.from("webinar_events").delete().eq("slug", targetSlug);
          if (!r3.error) supabaseDeleted = true;
        } catch {
          // Non-blocking
        }
      }

      if (!tursoDeleted && !supabaseDeleted) {
        res.status(503).json({
          success: false,
          data: null,
          error: "No persistent webinar storage available (Turso & Supabase unavailable).",
          meta: {},
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: { id, deleted: true },
        error: null,
        meta: { turso_deleted: tursoDeleted, supabase_deleted: supabaseDeleted },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed deleting webinar"),
        meta: {},
      });
    }
  }

  /**
   * GET /api/admin/webinars/registrations
   * GET /api/admin/webinars/:id/registrations
   * Lists webinar registrants across Turso & Supabase.
   */
  static async adminListRegistrations(req: Request, res: Response): Promise<void> {
    if (!(await isAuthorizedAdmin(req))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized",
        meta: {},
      });
      return;
    }

    try {
      const rawWebinarId =
        (typeof req.params.id === "string" && req.params.id.trim()) ||
        (typeof req.query.webinarId === "string" && req.query.webinarId.trim()) ||
        (typeof req.query.webinar_id === "string" && req.query.webinar_id.trim()) ||
        "";

      let webinarId = rawWebinarId;
      if (rawWebinarId) {
        const { webinars } = await loadMergedWebinars({ includeUnpublished: true });
        const matched = webinars.find(
          (w) => w.id === rawWebinarId || w.slug === rawWebinarId
        );
        if (matched) webinarId = matched.id;
      }

      const deduped = new Map<string, WebinarRegistrationRecord>();

      const tursoClient = await ensureWebinarTursoSchema();
      if (tursoClient) {
        const result = webinarId
          ? await tursoClient.execute({
              sql: `SELECT * FROM crm_webinar_registrations WHERE webinar_id = ? ORDER BY created_at DESC LIMIT 500`,
              args: [webinarId],
            })
          : await tursoClient.execute(
              `SELECT * FROM crm_webinar_registrations ORDER BY created_at DESC LIMIT 500`
            );

        for (const row of result.rows) {
          const wId = rowStr(row, "webinar_id") || "";
          const email = (rowStr(row, "email") || "").trim().toLowerCase();
          if (!email) continue;

          deduped.set(`${wId}::${email}`, {
            id: rowStr(row, "id") || `reg_${wId}`,
            webinar_id: wId,
            webinar_title: rowStr(row, "webinar_title") || "Institutional Webinar",
            full_name: rowStr(row, "full_name") || "Trader",
            email,
            telegram_handle: rowStr(row, "telegram_handle"),
            trading_segment: rowStr(row, "trading_segment") || "forex",
            sponsor_brand_name: rowStr(row, "sponsor_brand_name"),
            utm_source: rowStr(row, "utm_source"),
            utm_campaign: rowStr(row, "utm_campaign"),
            utm_medium: rowStr(row, "utm_medium"),
            ref: rowStr(row, "ref"),
            attended: rowNum(row, "attended", 0) === 1,
            created_at: rowStr(row, "created_at") || new Date().toISOString(),
          });
        }
      }

      if (!webinarId || isUuid(webinarId)) {
        try {
          let query = supabaseAdmin
            .from("webinar_registrations")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(300);

          if (webinarId) {
            query = query.eq("webinar_id", webinarId);
          }

          const { data } = await query;
          if (Array.isArray(data)) {
            for (const item of data) {
              const rec = asRecord(item);
              const email = readStr(rec, "email").toLowerCase();
              const wId = readStr(rec, "webinar_id") || webinarId;
              if (!email) continue;
              const key = `${wId}::${email}`;
              if (!deduped.has(key)) {
                const meta = asRecord(rec.metadata_json);
                deduped.set(key, {
                  id: readStr(rec, "id") || `sb_${key}`,
                  webinar_id: wId,
                  webinar_title: "Institutional Webinar",
                  full_name: readStr(rec, "full_name", "name") || "Trader",
                  email,
                  telegram_handle: readOptStr(rec, "telegram_handle"),
                  trading_segment: readStr(rec, "trading_segment") || "forex",
                  sponsor_brand_name: readOptStr(meta, "sponsor_broker"),
                  utm_source: readOptStr(meta, "utm_source"),
                  utm_campaign: null,
                  utm_medium: null,
                  ref: null,
                  attended: Boolean(rec.attended),
                  created_at:
                    readStr(rec, "created_at", "registration_date") ||
                    new Date().toISOString(),
                });
              }
            }
          }
        } catch {
          // Best-effort fallback
        }
      }

      const list = Array.from(deduped.values()).sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
      );

      res.status(200).json({
        success: true,
        data: list,
        error: null,
        meta: {
          count: list.length,
          webinar_id: webinarId || "all",
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed listing webinar registrations"),
        meta: {},
      });
    }
  }

  /**
   * POST /api/admin/webinars/notify
   * Sends batch emails to unique registered attendees via Resend API or SMTP Nodemailer,
   * or returns an honest `preview_export` payload when no mailer is configured.
   * Never fakes `sent: true` if delivery fails.
   */
  static async adminNotifyRegistrants(req: Request, res: Response): Promise<void> {
    if (!(await isAuthorizedAdmin(req))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized",
        meta: {},
      });
      return;
    }

    try {
      const body = asRecord(req.body);
      const subject = sanitizeEditorialText(readStr(body, "subject"), 180);
      const headline =
        sanitizeEditorialText(readStr(body, "headline") || subject, 220) ||
        subject;
      const bodyText = sanitizeMultilineBody(readStr(body, "body", "message"), 10000);
      const ctaUrl = readOptStr(body, "ctaUrl", "cta_url", "joinUrl");
      const rawWebinarId =
        readOptStr(body, "webinarId", "webinar_id") ||
        (typeof req.params.id === "string" && req.params.id.trim()) ||
        null;

      let webinarId = rawWebinarId;
      if (rawWebinarId) {
        const { webinars } = await loadMergedWebinars({ includeUnpublished: true });
        const matched = webinars.find(
          (w) => w.id === rawWebinarId || w.slug === rawWebinarId
        );
        if (matched) webinarId = matched.id;
      }

      if (!subject || !bodyText) {
        res.status(400).json({
          success: false,
          data: null,
          error: "subject and body are required to notify registrants",
          meta: {},
        });
        return;
      }

      if (hasComplianceViolation(`${subject} ${headline} ${bodyText}`)) {
        res.status(400).json({
          success: false,
          data: null,
          error:
            "Compliance Gate rejected email payload: forbidden bot, guaranteed-return, or datacenter claims detected.",
          meta: {},
        });
        return;
      }

      if (ctaUrl && !isSafeUrl(ctaUrl, false)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "ctaUrl must be a valid http(s) URL",
          meta: {},
        });
        return;
      }

      // Collect unique valid attendee emails across Turso + Supabase
      const emailSet = new Set<string>();
      const tursoClient = await ensureWebinarTursoSchema();
      if (tursoClient) {
        const rowsRes = webinarId
          ? await tursoClient.execute({
              sql: `SELECT DISTINCT email FROM crm_webinar_registrations WHERE webinar_id = ?`,
              args: [webinarId],
            })
          : await tursoClient.execute(
              `SELECT DISTINCT email FROM crm_webinar_registrations`
            );

        for (const row of rowsRes.rows) {
          const email = (rowStr(row, "email") || "").trim().toLowerCase();
          if (EMAIL_REGEX.test(email)) emailSet.add(email);
        }
      }

      if (!webinarId || isUuid(webinarId)) {
        try {
          let sbQuery = supabaseAdmin
            .from("webinar_registrations")
            .select("email, webinar_id")
            .limit(500);
          if (webinarId) {
            sbQuery = sbQuery.eq("webinar_id", webinarId);
          }
          const { data } = await sbQuery;
          if (Array.isArray(data)) {
            for (const item of data) {
              const rec = asRecord(item);
              const email = readStr(rec, "email").toLowerCase();
              if (EMAIL_REGEX.test(email)) emailSet.add(email);
            }
          }
        } catch {
          // Non-blocking fallback
        }
      }

      const recipients = Array.from(emailSet).sort();
      const previewHtml = buildInstitutionalEmailHtml({
        subject,
        headline,
        body: bodyText,
        ctaUrl,
      });

      if (recipients.length === 0) {
        res.status(200).json({
          success: true,
          data: {
            mode: "no_recipients",
            sent: false,
            sentCount: 0,
            failedCount: 0,
            recipients: [],
            previewHtml,
          },
          error: null,
          meta: { webinarId: webinarId || "all" },
        });
        return;
      }

      const resendKey = (process.env.RESEND_API_KEY || "").trim();
      const smtpCfg = getSmtpConfig();

      if (resendKey) {
        const fromAddress = (
          process.env.RESEND_FROM_EMAIL ||
          process.env.MAIL_FROM_EMAIL ||
          "IFXTrades Institutional Desk <onboarding@resend.dev>"
        ).trim();

        let sentCount = 0;
        let failedCount = 0;
        const deliveryErrors: string[] = [];

        const chunkSize = 5;
        for (let i = 0; i < recipients.length; i += chunkSize) {
          const chunk = recipients.slice(i, i + chunkSize);
          const outcomes = await Promise.all(
            chunk.map((recipient) =>
              sendViaResendApi({
                apiKey: resendKey,
                from: fromAddress,
                to: recipient,
                subject,
                html: previewHtml,
                text: `${headline}\n\n${bodyText}${ctaUrl ? `\n\n${ctaUrl}` : ""}`,
              })
            )
          );
          for (const outcome of outcomes) {
            if (outcome.ok) {
              sentCount += 1;
            } else {
              failedCount += 1;
              if (outcome.error && deliveryErrors.length < 10) {
                deliveryErrors.push(outcome.error);
              }
            }
          }
        }

        const anySent = sentCount > 0;
        res.status(anySent ? 200 : 502).json({
          success: anySent,
          data: {
            mode: anySent
              ? failedCount > 0
                ? "resend_partial"
                : "resend_sent"
              : "delivery_failed",
            sent: anySent,
            sentCount,
            failedCount,
            totalRegistrants: recipients.length,
            provider: "Resend",
            previewMode: false,
            bcc: recipients,
            bccList: recipients.join(", "),
            recipients,
            errors: deliveryErrors,
          },
          error: anySent
            ? null
            : deliveryErrors[0] || "Resend email delivery failed for all recipients",
          meta: { provider: "resend", webinarId: webinarId || "all" },
        });
        return;
      }

      if (smtpCfg) {
        const transporter = nodemailer.createTransport({
          host: smtpCfg.host,
          port: smtpCfg.port,
          secure: smtpCfg.secure,
          auth: {
            user: smtpCfg.user,
            pass: smtpCfg.pass,
          },
        });

        let sentCount = 0;
        let failedCount = 0;
        const deliveryErrors: string[] = [];

        const bccBatchSize = 25;
        for (let i = 0; i < recipients.length; i += bccBatchSize) {
          const chunk = recipients.slice(i, i + bccBatchSize);
          try {
            await transporter.sendMail({
              from: smtpCfg.from,
              to: smtpCfg.from,
              bcc: chunk,
              subject,
              text: `${headline}\n\n${bodyText}${ctaUrl ? `\n\n${ctaUrl}` : ""}`,
              html: previewHtml,
            });
            sentCount += chunk.length;
          } catch (smtpErr: unknown) {
            failedCount += chunk.length;
            if (deliveryErrors.length < 10) {
              deliveryErrors.push(getErrorMessage(smtpErr, "SMTP batch failed"));
            }
          }
        }

        const anySent = sentCount > 0;
        res.status(anySent ? 200 : 502).json({
          success: anySent,
          data: {
            mode: anySent
              ? failedCount > 0
                ? "smtp_partial"
                : "smtp_sent"
              : "delivery_failed",
            sent: anySent,
            sentCount,
            failedCount,
            totalRegistrants: recipients.length,
            provider: "SMTP",
            previewMode: false,
            bcc: recipients,
            bccList: recipients.join(", "),
            recipients,
            errors: deliveryErrors,
          },
          error: anySent
            ? null
            : deliveryErrors[0] || "SMTP email delivery failed for all recipients",
          meta: { provider: "smtp", webinarId: webinarId || "all" },
        });
        return;
      }

      // Neither Resend nor SMTP active -> honest preview_export mode
      res.status(200).json({
        success: true,
        data: {
          mode: "preview_export",
          sent: false,
          sentCount: 0,
          failedCount: 0,
          recipientCount: recipients.length,
          totalRegistrants: recipients.length,
          provider: "Preview Export",
          previewMode: true,
          bcc: recipients,
          bccList: recipients.join(", "),
          recipients,
          subject,
          headline,
          body: bodyText,
          ctaUrl,
          previewHtml,
          note: "Configure RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS to enable automated email delivery.",
        },
        error: null,
        meta: { provider: "none", webinarId: webinarId || "all" },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed notifying webinar registrants"),
        meta: {},
      });
    }
  }

  /**
   * Public attendee live Q&A question submission (`POST /api/webinars/:id/questions`).
   * Appends sanitized attendee question into webinar `q_and_a` list across Turso + Supabase.
   */
  static async submitQuestion(req: Request, res: Response): Promise<void> {
    try {
      const webinarId = String(req.params.id || "").trim();
      const body = asRecord(req.body);
      const question = cleanText(readStr(body, "question"), 500);
      const askedBy = cleanText(readStr(body, "asked_by", "askedBy") || "Verified Attendee", 120);

      if (!webinarId || !question || question.length < 4) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Question must be at least 4 characters.",
          meta: {},
        });
        return;
      }

      if (containsForbiddenBranding(question)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Question contains disallowed promotional content.",
          meta: {},
        });
        return;
      }

      const nextEntry = {
        question,
        answer: "Queued for live desk response.",
        asked_by: askedBy,
      };
      let updatedQa: Array<WebinarQaItem & { asked_by?: string }> = [nextEntry];

      if (supabaseAdmin) {
        try {
          const { data: existing } = await supabaseAdmin
            .from("webinars")
            .select("id, q_and_a")
            .eq("id", webinarId)
            .maybeSingle();
          if (existing) {
            const currentQa = Array.isArray(existing.q_and_a) ? existing.q_and_a : [];
            updatedQa = [...currentQa, nextEntry];
            await supabaseAdmin.from("webinars").update({ q_and_a: updatedQa }).eq("id", webinarId);
          }
        } catch {
          // non-fatal
        }
      }

      try {
        await ensureOffloadSchema();
        const client = getOffloadClient();
        if (client) {
          const rs = await client.execute({
            sql: `SELECT id, metadata_json FROM cms_webinars WHERE id = ? OR slug = ? LIMIT 1`,
            args: [webinarId, webinarId],
          });
          const row = rs.rows[0] as Record<string, unknown> | undefined;
          if (row && typeof row.id === "string") {
            const meta = parseJsonRecord(row.metadata_json);
            const currentQa = Array.isArray(meta.q_and_a) ? meta.q_and_a : [];
            updatedQa = [...currentQa, nextEntry];
            meta.q_and_a = updatedQa;
            await client.execute({
              sql: `UPDATE cms_webinars SET metadata_json = ?, updated_at = ? WHERE id = ?`,
              args: [JSON.stringify(meta), new Date().toISOString(), row.id],
            });
          }
        }
      } catch {
        // non-fatal
      }

      res.status(200).json({
        success: true,
        data: { q_and_a: updatedQa },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed saving webinar question."),
        meta: {},
      });
    }
  }
}
