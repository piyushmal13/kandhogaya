/**
 * IFXTrades Editorial Validation & Self-Healing Cron Telemetry Pipeline
 * Sanitizes external RSS/HTML text, enforces brand compliance rules,
 * and persists verified readback cron health logs into Turso.
 */

import crypto from "node:crypto";
import type { Client, Row } from "@libsql/client";
import { getOffloadClient, ensureOffloadSchema } from "../../src/lib/db/client";

export interface CronHealthRecord {
  id: string;
  jobName: string;
  status: "PASS" | "WARN" | "FAIL";
  fetchedCount: number;
  validatedCount: number;
  rejectedCount: number;
  verifiedReadback: boolean;
  durationMs: number;
  details: Record<string, unknown>;
  ranAt: string;
}

const NAMED_HTML_ENTITIES: ReadonlyMap<string, string> = new Map<string, string>([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["#39", "'"],
  ["nbsp", " "],
  ["mdash", "—"],
  ["ndash", "–"],
  ["lsquo", "‘"],
  ["rsquo", "’"],
  ["ldquo", "“"],
  ["rdquo", "”"],
  ["hellip", "..."],
]);

const FORBIDDEN_BRANDING_PATTERN =
  "(?<![a-zA-Z0-9_])(?:CHIMERA EA|CHIMERA|ifxBTCBOT|QuantX|Equinix NY4 Campus|Equinix|NY4\\s*\\/?\\s*LD4|sub-millisecond|Sub-12ms|guaranteed returns|guaranteed profit|forex signals|IFX Trades International Ltd\\.?|DUBAI\\s*·\\s*LONDON\\s*·\\s*BANGKOK\\s*·\\s*SINGAPORE)(?![a-zA-Z0-9_])";

const FORBIDDEN_BRANDING_TEST_REGEX = new RegExp(FORBIDDEN_BRANDING_PATTERN, "i");
const FORBIDDEN_BRANDING_REPLACE_REGEX = new RegExp(FORBIDDEN_BRANDING_PATTERN, "gi");

const ensuredCronHealthClients = new WeakSet<Client>();

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readRowString(row: Row, key: string): string | null {
  const value = row[key];
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  return null;
}

function readRowNumber(row: Row, key: string): number {
  const value = row[key];
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function safeFromCodePoint(code: number): string {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return "";
  if (code >= 0xd800 && code <= 0xdfff) return "";
  if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) return " ";
  return String.fromCodePoint(code);
}

function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g,
    (fullMatch: string, entity: string): string => {
      const lower = entity.toLowerCase();
      const named = NAMED_HTML_ENTITIES.get(lower);
      if (named !== undefined) {
        return named;
      }
      if (lower.startsWith("#x")) {
        const code = Number.parseInt(lower.slice(2), 16);
        return safeFromCodePoint(code) || fullMatch;
      }
      if (lower.startsWith("#")) {
        const code = Number.parseInt(lower.slice(1), 10);
        return safeFromCodePoint(code) || fullMatch;
      }
      return fullMatch;
    }
  );
}

function normalizeStatus(value: string | null): CronHealthRecord["status"] {
  if (value === "PASS" || value === "WARN" || value === "FAIL") {
    return value;
  }
  return "WARN";
}

function parseDetailsJson(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

async function getCronHealthClient(): Promise<Client | null> {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;

    if (!ensuredCronHealthClients.has(client)) {
      await client.execute(
        `CREATE TABLE IF NOT EXISTS cron_health_logs (
          id TEXT PRIMARY KEY,
          job_name TEXT NOT NULL,
          status TEXT NOT NULL,
          fetched_count INTEGER NOT NULL,
          validated_count INTEGER NOT NULL,
          rejected_count INTEGER NOT NULL,
          verified_readback INTEGER NOT NULL,
          duration_ms INTEGER NOT NULL,
          details_json TEXT NOT NULL,
          ran_at TEXT NOT NULL
        )`
      );
      ensuredCronHealthClients.add(client);
    }

    return client;
  } catch {
    return null;
  }
}

/**
 * Decodes CDATA, strips scripts/styles/HTML tags, decodes named and numeric entities,
 * normalizes whitespace, and trims cleanly at a word boundary.
 */
export function sanitizeEditorialText(raw: string, maxLen = 4000): string {
  if (typeof raw !== "string" || !raw) return "";
  const limit = Number.isFinite(maxLen) ? Math.max(0, Math.floor(maxLen)) : 4000;
  if (limit === 0) return "";

  let text = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ");

  text = decodeHtmlEntities(text);

  text = text
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[^<>]*)?>/g, " ");

  const normalized = text.replace(/[\u00A0\s]+/g, " ").trim();
  if (normalized.length <= limit) return normalized;

  const sliced = normalized.slice(0, limit);
  if (/\s/.test(normalized.charAt(limit))) {
    return sliced.trim();
  }

  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > Math.floor(limit * 0.4)) {
    return sliced.slice(0, lastSpace).trim();
  }

  return sliced.trim();
}

/**
 * Detects forbidden black-box bot, guaranteed-return, or fabricated corporate/footprint terms.
 */
export function containsForbiddenBranding(text: string): boolean {
  if (typeof text !== "string" || !text) return false;
  return FORBIDDEN_BRANDING_TEST_REGEX.test(text);
}

/**
 * Cleanly redacts forbidden brand or compliance phrases from external feed text.
 */
export function stripForbiddenTerms(text: string): string {
  if (typeof text !== "string" || !text) return "";
  return text
    .replace(FORBIDDEN_BRANDING_REPLACE_REGEX, "[redacted]")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Persists a cron run telemetry record into Turso and verifies actual storage via readback query.
 */
export async function recordCronRunHealth(
  input: Omit<CronHealthRecord, "id" | "ranAt">
): Promise<CronHealthRecord> {
  const id = `cron_${crypto.randomUUID()}`;
  const ranAt = new Date().toISOString();
  const fetchedCount = Math.max(0, Math.floor(input.fetchedCount || 0));
  const validatedCount = Math.max(0, Math.floor(input.validatedCount || 0));
  const rejectedCount = Math.max(0, Math.floor(input.rejectedCount || 0));
  const durationMs = Math.max(0, Math.floor(input.durationMs || 0));
  const details: Record<string, unknown> = isPlainRecord(input.details) ? input.details : {};
  const detailsJson = JSON.stringify(details);

  const client = await getCronHealthClient();
  if (!client) {
    return {
      id,
      jobName: input.jobName,
      status: input.status,
      fetchedCount,
      validatedCount,
      rejectedCount,
      verifiedReadback: false,
      durationMs,
      details,
      ranAt,
    };
  }

  let verifiedReadback = false;
  try {
    await client.execute({
      sql: `INSERT INTO cron_health_logs (
        id, job_name, status, fetched_count, validated_count,
        rejected_count, verified_readback, duration_ms, details_json, ran_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        input.jobName,
        input.status,
        fetchedCount,
        validatedCount,
        rejectedCount,
        1,
        durationMs,
        detailsJson,
        ranAt,
      ],
    });

    const readback = await client.execute({
      sql: `SELECT id FROM cron_health_logs WHERE id = ?`,
      args: [id],
    });

    verifiedReadback = readback.rows.length > 0 && readRowString(readback.rows[0], "id") === id;
  } catch {
    verifiedReadback = false;
  }

  return {
    id,
    jobName: input.jobName,
    status: input.status,
    fetchedCount,
    validatedCount,
    rejectedCount,
    verifiedReadback,
    durationMs,
    details,
    ranAt,
  };
}

/**
 * Fetches recent cron run health records ordered newest-first.
 */
export async function getRecentCronHealth(limit = 30): Promise<CronHealthRecord[]> {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(200, Math.floor(limit))) : 30;
  const client = await getCronHealthClient();
  if (!client) return [];

  try {
    const res = await client.execute({
      sql: `SELECT id, job_name, status, fetched_count, validated_count,
                   rejected_count, verified_readback, duration_ms, details_json, ran_at
            FROM cron_health_logs
            ORDER BY ran_at DESC
            LIMIT ?`,
      args: [safeLimit],
    });

    const records: CronHealthRecord[] = [];
    for (const row of res.rows) {
      const id = readRowString(row, "id");
      const jobName = readRowString(row, "job_name");
      if (!id || !jobName) continue;

      records.push({
        id,
        jobName,
        status: normalizeStatus(readRowString(row, "status")),
        fetchedCount: readRowNumber(row, "fetched_count"),
        validatedCount: readRowNumber(row, "validated_count"),
        rejectedCount: readRowNumber(row, "rejected_count"),
        verifiedReadback: readRowNumber(row, "verified_readback") === 1,
        durationMs: readRowNumber(row, "duration_ms"),
        details: parseDetailsJson(readRowString(row, "details_json")),
        ranAt: readRowString(row, "ran_at") || new Date(0).toISOString(),
      });
    }

    return records;
  } catch {
    return [];
  }
}
