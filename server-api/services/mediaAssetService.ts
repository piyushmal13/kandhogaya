/**
 * IFXTrades Institutional Media Asset Service
 * Handles Cloudinary CMS uploads, 12-hour Turso-cached Unsplash editorial lookup,
 * strict image URL validation, and deterministic topic cover resolution.
 */

import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import type { Client, Row } from "@libsql/client";
import { getOffloadClient, ensureOffloadSchema } from "../../src/lib/db/client";
import {
  formatUnsplashHqUrl,
  isKnownLowResOrGenericImage,
  pickHqCategoryPhoto,
} from "../../src/utils/hqEditorialPhotos";

export interface UnsplashPhoto {
  id: string;
  url: string;
  thumbUrl: string;
  alt: string;
  photographer: string;
  photographerUrl: string;
}

const UNSPLASH_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const UNSPLASH_TIMEOUT_MS = 8000;
const IMAGE_VALIDATION_TIMEOUT_MS = 5000;

export function buildDynamicNewsCoverUrl(opts: {
  headline?: string;
  category?: string;
  symbol?: string;
  source?: string;
}): string {
  const title = (opts.headline || "IFXTrades Institutional Market Briefing").trim().slice(0, 110);
  const category = (opts.category || "macro").replace(/[\s_-]+/g, " ").trim().toUpperCase();
  const symbol = (opts.symbol || "MACRO").trim().toUpperCase();
  const source = (opts.source || "IFXTrades Market Desk").trim().slice(0, 48);
  const params = new URLSearchParams({
    title,
    category,
    symbol,
    source,
    format: "webp",
  });
  return `/api/og/blog?${params.toString()}`;
}

const BLOCKED_HOTLINK_DOMAINS: ReadonlyArray<string> = [
  "picsum.photos",
  "wikimedia.org",
  "placeholder.com",
];

const BLOCKED_URL_SUBSTRINGS: ReadonlyArray<string> = [
  ".supabase.co/storage",
];

const DEFAULT_UNSPLASH_QUERY = "stock market financial analytics screen";

const CATEGORY_UNSPLASH_QUERY_MAP: ReadonlyMap<string, string> = new Map<string, string>([
  ["gold", "gold bullion chart vault finance"],
  ["central_bank", "central bank architecture federal reserve"],
  ["central_banks", "central bank architecture federal reserve"],
  ["crypto", "digital finance market terminal"],
  ["commodities", "energy commodities shipping oil"],
  ["forex", "currency trading desk monitors"],
  ["majors", "currency trading desk monitors"],
  ["regulation", "financial district courthouse architecture"],
  ["webinar", "financial conference speaker presentation"],
  ["macro", DEFAULT_UNSPLASH_QUERY],
]);

const HEADLINE_VISUAL_HINTS: ReadonlyArray<{ pattern: RegExp; hint: string }> = [
  { pattern: /\b(gold|bullion|xau|xauusd|metals)\b/i, hint: "gold" },
  { pattern: /\b(oil|crude|brent|wti|energy|opec)\b/i, hint: "oil" },
  { pattern: /\b(bitcoin|btc|ethereum|eth|crypto|blockchain)\b/i, hint: "bitcoin" },
  { pattern: /\b(treasury|yield|bond|bonds|yields)\b/i, hint: "treasury" },
  { pattern: /\b(tokyo|boj|yen|jpy|usdjpy)\b/i, hint: "tokyo" },
  { pattern: /\b(london|boe|pound|sterling|gbp|gbpusd)\b/i, hint: "london" },
  { pattern: /\b(ecb|frankfurt|euro|eur|eurusd)\b/i, hint: "frankfurt" },
  { pattern: /\b(fed|fomc|powell|reserve|dollar|usd)\b/i, hint: "bank" },
  { pattern: /\b(chart|liquidity|spread|execution|volatility)\b/i, hint: "chart" },
];

const ensuredMediaCacheClients = new WeakSet<Client>();
let lastCloudinarySignature = "";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractString(obj: Record<string, unknown>, key: string): string {
  const value = obj[key];
  return typeof value === "string" ? value.trim() : "";
}

function readRowString(row: Row, key: string): string | null {
  const value = row[key];
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  return null;
}

function getCloudinaryCredentials(): { cloudName: string; apiKey: string; apiSecret: string } | null {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

async function getMediaCacheClient(): Promise<Client | null> {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;

    if (!ensuredMediaCacheClients.has(client)) {
      await client.execute(
        `CREATE TABLE IF NOT EXISTS media_asset_cache (
          cache_key TEXT PRIMARY KEY,
          payload_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      );
      ensuredMediaCacheClients.add(client);
    }

    return client;
  } catch {
    return null;
  }
}

function isUnsplashPhoto(value: unknown): value is UnsplashPhoto {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.url === "string" &&
    typeof value.thumbUrl === "string" &&
    typeof value.alt === "string" &&
    typeof value.photographer === "string" &&
    typeof value.photographerUrl === "string"
  );
}

function parseCachedPhotos(rawJson: string): UnsplashPhoto[] | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return null;
    const valid = parsed.filter(isUnsplashPhoto);
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

function parseUnsplashApiResponse(payload: unknown, fallbackAlt: string): UnsplashPhoto[] {
  if (!isRecord(payload) || !Array.isArray(payload.results)) {
    return [];
  }

  const photos: UnsplashPhoto[] = [];
  for (const item of payload.results) {
    if (!isRecord(item)) continue;
    const id = extractString(item, "id");
    const width = Number(item.width || 0);
    if (width > 0 && width < 1000) continue;
    const urls = isRecord(item.urls) ? item.urls : null;
    const raw = urls ? extractString(urls, "raw") : "";
    const regular = urls ? extractString(urls, "regular") : "";
    const small = urls ? extractString(urls, "small") : "";

    const bestSource = raw.startsWith("https://") ? raw : regular;
    if (!id || !bestSource.startsWith("https://")) continue;

    const hqUrl = formatUnsplashHqUrl(bestSource, 1400, "webp");
    const user = isRecord(item.user) ? item.user : null;
    const userLinks = user && isRecord(user.links) ? user.links : null;
    const altDescription = extractString(item, "alt_description");
    const description = extractString(item, "description");
    const photographer = (user ? extractString(user, "name") : "") || "Unsplash Contributor";
    const photographerUrl = (userLinks ? extractString(userLinks, "html") : "") || "https://unsplash.com";

    photos.push({
      id,
      url: hqUrl,
      thumbUrl: small.startsWith("https://") ? small : hqUrl,
      alt: altDescription || description || fallbackAlt,
      photographer,
      photographerUrl,
    });
  }

  return photos;
}

function isBlockedHotlink(lowerUrl: string, hostname?: string): boolean {
  for (const sub of BLOCKED_URL_SUBSTRINGS) {
    if (lowerUrl.includes(sub)) return true;
  }
  const host = (hostname || "").toLowerCase();
  for (const domain of BLOCKED_HOTLINK_DOMAINS) {
    if (host === domain || host.endsWith(`.${domain}`)) {
      return true;
    }
  }
  return false;
}

function isTimeoutOrAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
}

async function probeImageEndpoint(
  targetUrl: string,
  method: "HEAD" | "GET"
): Promise<{ ok: boolean; isImage: boolean }> {
  const res = await fetch(targetUrl, {
    method,
    redirect: "follow",
    headers: {
      "User-Agent": "IFXTrades-MediaValidator/1.0 (+https://www.ifxtrades.com)",
      Accept: "image/*,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(IMAGE_VALIDATION_TIMEOUT_MS),
  });

  if (res.body) {
    res.body.cancel().catch(() => {});
  }

  if (res.url) {
    try {
      const redirected = new URL(res.url);
      if (
        redirected.protocol !== "https:" ||
        isBlockedHotlink(res.url.toLowerCase(), redirected.hostname)
      ) {
        return { ok: false, isImage: false };
      }
    } catch {
      // Ignore non-standard response.url strings in mocked environments
    }
  }

  const contentType = (res.headers.get("content-type") || "").toLowerCase().trim();
  return {
    ok: res.ok,
    isImage: contentType.startsWith("image/"),
  };
}

function fnv1aHash(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function extractHeadlineVisualHint(headline: string | undefined, baseQuery: string): string | null {
  if (!headline) return null;
  const lowerBase = baseQuery.toLowerCase();
  for (const entry of HEADLINE_VISUAL_HINTS) {
    if (entry.pattern.test(headline) && !lowerBase.includes(entry.hint)) {
      return entry.hint;
    }
  }
  return null;
}

/**
 * Returns whether all required Cloudinary credentials are present in environment variables.
 */
export function isCloudinaryConfigured(): boolean {
  return getCloudinaryCredentials() !== null;
}

/**
 * Lazily configures Cloudinary and uploads a base64 image data URI or remote HTTPS image URL.
 */
export async function uploadMediaToCloudinary(
  input: string,
  folder = "ifxtrades/cms"
): Promise<{ url: string; publicId: string; width: number; height: number }> {
  const creds = getCloudinaryCredentials();
  if (!creds) {
    throw new Error(
      "Cloudinary is not configured: missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET."
    );
  }

  const trimmedInput = typeof input === "string" ? input.trim() : "";
  const headerSlice = trimmedInput.slice(0, 256);
  const isBase64DataUri =
    /^data:image\/[a-zA-Z0-9.+_-]+(?:;[a-zA-Z0-9=._-]+)*;base64,\S+/i.test(headerSlice);
  const isHttpsUrl = /^https:\/\/.+/i.test(trimmedInput);

  if (!trimmedInput || (!isBase64DataUri && !isHttpsUrl)) {
    throw new Error(
      "Invalid media upload input: expected a data:image/*;base64,... URI or https:// URL."
    );
  }

  const credentialSignature = `${creds.cloudName}:${creds.apiKey}:${creds.apiSecret}`;
  if (lastCloudinarySignature !== credentialSignature) {
    cloudinary.config({
      cloud_name: creds.cloudName,
      api_key: creds.apiKey,
      api_secret: creds.apiSecret,
      secure: true,
    });
    lastCloudinarySignature = credentialSignature;
  }

  const targetFolder = folder.trim() || "ifxtrades/cms";

  try {
    const result: UploadApiResponse = await cloudinary.uploader.upload(trimmedInput, {
      folder: targetFolder,
      resource_type: "image",
      overwrite: false,
    });

    const url = (result.secure_url || result.url || "").trim();
    if (!url || !result.public_id) {
      throw new Error("Cloudinary upload completed without a valid URL or public_id.");
    }

    return {
      url,
      publicId: result.public_id,
      width: typeof result.width === "number" ? result.width : 0,
      height: typeof result.height === "number" ? result.height : 0,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Cloudinary upload failed: ${message}`);
  }
}

/**
 * Searches Unsplash landscape photography with a 12-hour Turso cache to respect API rate limits.
 */
export async function searchUnsplashPhotos(
  query: string,
  perPage = 8
): Promise<UnsplashPhoto[]> {
  const cleanQuery = typeof query === "string" ? query.trim() : "";
  if (!cleanQuery) return [];

  const limit = Number.isFinite(perPage)
    ? Math.max(1, Math.min(12, Math.floor(perPage)))
    : 8;
  const cacheKey = `unsplash:${cleanQuery.toLowerCase()}:${limit}`;

  const client = await getMediaCacheClient();
  if (client) {
    try {
      const cachedRes = await client.execute({
        sql: `SELECT payload_json, updated_at FROM media_asset_cache WHERE cache_key = ? LIMIT 1`,
        args: [cacheKey],
      });
      if (cachedRes.rows.length > 0) {
        const row = cachedRes.rows[0];
        const payloadJson = readRowString(row, "payload_json");
        const updatedAt = readRowString(row, "updated_at");
        const updatedMs = updatedAt ? Date.parse(updatedAt) : Number.NaN;
        if (
          payloadJson &&
          Number.isFinite(updatedMs) &&
          Date.now() - updatedMs < UNSPLASH_CACHE_TTL_MS
        ) {
          const cachedPhotos = parseCachedPhotos(payloadJson);
          if (cachedPhotos) return cachedPhotos;
        }
      }
    } catch {
      // Cache read failure falls through to live Unsplash lookup
    }
  }

  const accessKey = (process.env.UNSPLASH_ACCESS_KEY || "").trim();
  if (!accessKey) return [];

  try {
    const endpoint = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
      cleanQuery
    )}&per_page=${limit}&orientation=landscape&content_filter=high`;

    const res = await fetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UNSPLASH_TIMEOUT_MS),
    });

    if (!res.ok) return [];

    const payload: unknown = await res.json();
    const photos = parseUnsplashApiResponse(payload, cleanQuery);

    if (client && photos.length > 0) {
      try {
        await client.execute({
          sql: `INSERT INTO media_asset_cache (cache_key, payload_json, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET
                  payload_json = excluded.payload_json,
                  updated_at = excluded.updated_at`,
          args: [cacheKey, JSON.stringify(photos), new Date().toISOString()],
        });
      } catch {
        // Cache persistence is best-effort
      }
    }

    return photos;
  } catch {
    return [];
  }
}

/**
 * Validates that an editorial image URL is safe, non-blocked, and serves an image/* MIME type.
 */
export async function validateImageUrl(url: string): Promise<boolean> {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("..") || /[\s<>"]/.test(trimmed)) {
      return false;
    }
    return !isBlockedHotlink(lower);
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") {
    return false;
  }

  if (isBlockedHotlink(lower, parsed.hostname)) {
    return false;
  }

  try {
    const headResult = await probeImageEndpoint(parsed.toString(), "HEAD");
    if (headResult.ok && headResult.isImage) {
      return true;
    }
  } catch (err: unknown) {
    if (isTimeoutOrAbortError(err)) {
      return false;
    }
  }

  try {
    const getResult = await probeImageEndpoint(parsed.toString(), "GET");
    return getResult.ok && getResult.isImage;
  } catch {
    return false;
  }
}

/**
 * Public zero-key topic photo search via Openverse CC catalog when Unsplash API key is absent or empty.
 */
async function searchOpenversePhotos(query: string, limit = 6): Promise<UnsplashPhoto[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];
  const cacheKey = `openverse:${cleanQuery.toLowerCase()}:${limit}`;
  const client = await getMediaCacheClient();
  if (client) {
    try {
      const cached = await client.execute({
        sql: `SELECT payload_json, updated_at FROM media_asset_cache WHERE cache_key = ? LIMIT 1`,
        args: [cacheKey],
      });
      if (cached.rows.length > 0) {
        const updatedAt = readRowString(cached.rows[0], "updated_at");
        const payloadJson = readRowString(cached.rows[0], "payload_json");
        if (updatedAt && payloadJson && Date.now() - Date.parse(updatedAt) < UNSPLASH_CACHE_TTL_MS) {
          const parsed = parseCachedPhotos(payloadJson);
          if (parsed) return parsed;
        }
      }
    } catch {
      // ignore cache failure
    }
  }

  try {
    const endpoint = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(cleanQuery)}&aspect_ratio=wide&page_size=${limit}`;
    const res = await fetch(endpoint, {
      method: "GET",
      headers: { "User-Agent": "IFXTrades-NewsDesk/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const json: unknown = await res.json();
    if (!isRecord(json) || !Array.isArray(json.results)) return [];
    const photos: UnsplashPhoto[] = [];
    for (const row of json.results) {
      if (!isRecord(row)) continue;
      const url = extractString(row, "url");
      if (!url.startsWith("https://")) continue;
      let host = "";
      try {
        host = new URL(url).hostname;
      } catch {
        continue;
      }
      if (isBlockedHotlink(url.toLowerCase(), host)) continue;
      photos.push({
        id: extractString(row, "id") || `ov-${photos.length}`,
        url,
        thumbUrl: extractString(row, "thumbnail") || url,
        alt: extractString(row, "title") || cleanQuery,
        photographer: extractString(row, "creator") || "Openverse Contributor",
        photographerUrl: extractString(row, "creator_url") || extractString(row, "foreign_landing_url") || "https://openverse.org",
      });
    }
    if (client && photos.length > 0) {
      client
        .execute({
          sql: `INSERT INTO media_asset_cache (cache_key, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`,
          args: [cacheKey, JSON.stringify(photos), new Date().toISOString()],
        })
        .catch(() => {});
    }
    return photos;
  } catch {
    return [];
  }
}

/**
 * Resolves a verified authentic photo for an editorial topic and headline:
 * Stage 2a: Unsplash search -> Stage 2b: Openverse topic photo lookup -> Stage 3: dynamic /api/og/blog card.
 * Enforces batch-level uniqueness via excludeUrls so adjacent news stories never share identical imagery.
 */
export async function resolveTopicEditorialImage(
  category: string,
  headline?: string,
  symbol?: string,
  source?: string,
  excludeUrls?: Set<string>
): Promise<{ imageUrl: string; attribution: string; attributionUrl?: string }> {
  const normalizedCategory = (category || "macro")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const baseQuery = CATEGORY_UNSPLASH_QUERY_MAP.get(normalizedCategory) ?? DEFAULT_UNSPLASH_QUERY;
  const visualHint = extractHeadlineVisualHint(headline, baseQuery);
  const queryWithHint = visualHint ? `${baseQuery} ${visualHint}` : baseQuery;

  const unsplashPhotos = await searchUnsplashPhotos(queryWithHint, 24);
  const broadUnsplash =
    unsplashPhotos.length < 6 && visualHint ? await searchUnsplashPhotos(baseQuery, 24) : [];
  const combinedUnsplash = [...unsplashPhotos, ...broadUnsplash];
  const unusedUnsplash = excludeUrls
    ? combinedUnsplash.filter((p) => !excludeUrls.has(p.url))
    : combinedUnsplash;

  const seed = (headline || "").trim().toLowerCase();
  if (unusedUnsplash.length > 0) {
    const idx = seed ? fnv1aHash(seed) % unusedUnsplash.length : 0;
    const ordered = [
      unusedUnsplash[idx],
      ...unusedUnsplash.filter((_, i) => i !== idx),
    ].filter(Boolean);
    for (const selected of ordered.slice(0, 4)) {
      if (!selected || !selected.url.startsWith("https://")) continue;
      if (excludeUrls?.has(selected.url)) continue;
      excludeUrls?.add(selected.url);
      return {
        imageUrl: selected.url,
        attribution: "",
        attributionUrl: selected.photographerUrl,
      };
    }
  }

  const topicQuery = visualHint
    ? `${visualHint} ${baseQuery.split(" ").slice(0, 2).join(" ")}`.trim()
    : baseQuery.split(" ").slice(0, 3).join(" ");
  const openversePhotos = await searchOpenversePhotos(topicQuery, 24);
  const unusedOpenverse = excludeUrls
    ? openversePhotos.filter((p) => !excludeUrls.has(p.url))
    : openversePhotos;

  if (unusedOpenverse.length > 0) {
    const idx = seed ? fnv1aHash(seed) % unusedOpenverse.length : 0;
    const ordered = [
      unusedOpenverse[idx],
      ...unusedOpenverse.filter((_, i) => i !== idx),
    ].filter(Boolean);
    for (const selected of ordered.slice(0, 5)) {
      if (!selected || !selected.url.startsWith("https://")) continue;
      if (excludeUrls?.has(selected.url)) continue;
      const ok = await validateImageUrl(selected.url).catch(() => false);
      if (!ok) continue;
      excludeUrls?.add(selected.url);
      return {
        imageUrl: selected.url,
        attribution: "",
        attributionUrl: selected.photographerUrl,
      };
    }
  }

  const atlasFallback = pickHqCategoryPhoto(normalizedCategory, headline || symbol, excludeUrls, 1400, "webp");
  if (!isKnownLowResOrGenericImage(atlasFallback)) {
    return {
      imageUrl: atlasFallback,
      attribution: "",
    };
  }

  const dynamicCover = buildDynamicNewsCoverUrl({ headline, category: normalizedCategory, symbol, source });
  excludeUrls?.add(dynamicCover);
  return {
    imageUrl: dynamicCover,
    attribution: "",
  };
}
