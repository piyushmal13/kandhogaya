import fs from "node:fs";
import path from "node:path";
import dns from "node:dns/promises";
import net from "node:net";
import type { Request, Response } from "express";
import sharp from "sharp";
import { pickHqCategoryPhoto, upgradePublisherImageUrl } from "../../src/utils/hqEditorialPhotos";

const CATEGORY_LOCAL_FALLBACKS: Readonly<Record<string, string>> = {
  gold: "fomc-liquidity-gold-execution-mechanics.webp",
  commodities: "fomc-liquidity-gold-execution-mechanics.webp",
  central_banks: "institutional-desk-briefing.webp",
  central_bank: "institutional-desk-briefing.webp",
  macro: "institutional-desk-briefing.webp",
  economy: "institutional-desk-briefing.webp",
  majors: "raw-ecn-spreads-vs-market-maker-books.webp",
  forex: "raw-ecn-spreads-vs-market-maker-books.webp",
  indices: "prop-firm-drawdown-mathematics.webp",
  equities: "prop-firm-drawdown-mathematics.webp",
  regulation: "prop-firm-drawdown-mathematics.webp",
  crypto: "mql5-tick-slippage-execution-architecture.webp",
};

const fallbackBufferCache = new Map<string, Buffer>();

function serveCategoryFallbackWebp(res: Response, rawCat: unknown, seedUrl = ""): boolean {
  const norm = typeof rawCat === "string" ? rawCat.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  const pool = [
    "institutional-desk-briefing.webp",
    "fomc-liquidity-gold-execution-mechanics.webp",
    "raw-ecn-spreads-vs-market-maker-books.webp",
    "prop-firm-drawdown-mathematics.webp",
    "mql5-tick-slippage-execution-architecture.webp",
  ];
  let file = CATEGORY_LOCAL_FALLBACKS[norm];
  if (!file && seedUrl) {
    let h = 0;
    for (let i = 0; i < seedUrl.length; i += 1) h = (h * 31 + seedUrl.charCodeAt(i)) >>> 0;
    file = pool[h % pool.length];
  }
  file = file || pool[0];

  try {
    let buf = fallbackBufferCache.get(file);
    if (!buf) {
      const diskPath = path.resolve(process.cwd(), "public", "generated", "blogs", file);
      if (!fs.existsSync(diskPath)) return false;
      buf = fs.readFileSync(diskPath);
      fallbackBufferCache.set(file, buf);
    }
    res.setHeader("Content-Type", "image/webp");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(buf);
    return true;
  } catch {
    return false;
  }
}

const MAX_PROXY_CACHE = 200;
const PROXY_CACHE_TTL_MS = 6 * 3600 * 1000;
const imageResponseCache = new Map<string, { contentType: string; body: Buffer; cachedAt: number }>();

function getCachedProxyImage(key: string): { contentType: string; body: Buffer } | null {
  const hit = imageResponseCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.cachedAt > PROXY_CACHE_TTL_MS) {
    imageResponseCache.delete(key);
    return null;
  }
  imageResponseCache.delete(key);
  imageResponseCache.set(key, hit);
  return { contentType: hit.contentType, body: hit.body };
}

function putCachedProxyImage(key: string, contentType: string, body: Buffer): void {
  if (imageResponseCache.size >= MAX_PROXY_CACHE) {
    const oldestKey = imageResponseCache.keys().next().value;
    if (oldestKey) imageResponseCache.delete(oldestKey);
  }
  imageResponseCache.set(key, { contentType, body, cachedAt: Date.now() });
}

async function serveHqEditorialFallback(res: Response, rawCat: unknown, seedUrl = ""): Promise<boolean> {
  const catStr = typeof rawCat === "string" ? rawCat : "macro";
  const hqUrl = pickHqCategoryPhoto(catStr, seedUrl || catStr, undefined, 1400, "webp");
  const cacheKey = `hq:${hqUrl}`;
  const cached = getCachedProxyImage(cacheKey);
  if (cached) {
    res.setHeader("Content-Type", cached.contentType);
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(cached.body);
    return true;
  }

  try {
    const parsedHq = new URL(hqUrl);
    const payload = await fetchImageFollowingSafeRedirects(parsedHq, {
      "User-Agent": BROWSER_USER_AGENT,
      Accept: "image/webp,image/avif,image/*,*/*;q=0.8",
    });
    if (payload) {
      putCachedProxyImage(cacheKey, payload.contentType, payload.body);
      res.setHeader("Content-Type", payload.contentType);
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.end(payload.body);
      return true;
    }
  } catch {
    // fall through to local category disk cover
  }
  return serveCategoryFallbackWebp(res, rawCat, seedUrl);
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB safety cap
const MAX_REDIRECT_HOPS = 2;
const FETCH_TIMEOUT_MS = 5000;
const MIN_HERO_WIDTH_PX = 480;
const MIN_HERO_HEIGHT_PX = 240;

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const ALLOWED_RASTER_CONTENT_TYPES: ReadonlyArray<string> = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
];

const BLOCKED_HOSTNAMES: ReadonlySet<string> = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "0.0.0.0",
  "::",
  "::1",
]);

function normalizeHostLiteral(rawHost: string): string {
  const lower = rawHost.trim().toLowerCase();
  if (lower.startsWith("[") && lower.endsWith("]")) {
    return lower.slice(1, -1);
  }
  return lower;
}

function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number.parseInt(part, 10);
    if (!Number.isFinite(octet) || octet < 0 || octet > 255) return null;
    num = (num << 8) | octet;
  }
  return num >>> 0;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const val = ipv4ToUint32(ip);
  if (val === null) return true;
  const first = (val >>> 24) & 0xff;
  const second = (val >>> 16) & 0xff;

  // 0.0.0.0/8 ("this network")
  if (first === 0) return true;
  // 10.0.0.0/8 (RFC1918 private)
  if (first === 10) return true;
  // 100.64.0.0/10 (Carrier-grade NAT)
  if (first === 100 && second >= 64 && second <= 127) return true;
  // 127.0.0.0/8 (Loopback)
  if (first === 127) return true;
  // 169.254.0.0/16 (Link-local & cloud instance metadata 169.254.169.254)
  if (first === 169 && second === 254) return true;
  // 172.16.0.0/12 (RFC1918 private)
  if (first === 172 && second >= 16 && second <= 31) return true;
  // 192.0.0.0/24 & 192.0.2.0/24
  if (first === 192 && second === 0) return true;
  // 192.168.0.0/16 (RFC1918 private)
  if (first === 192 && second === 168) return true;
  // 198.18.0.0/15 (Benchmarking)
  if (first === 198 && (second === 18 || second === 19)) return true;
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved / Broadcast)
  if (first >= 224) return true;

  return false;
}

function isPrivateOrReservedIpv6(rawIp: string): boolean {
  const ip = normalizeHostLiteral(rawIp).split("%")[0];
  if (!ip) return true;

  // Unspecified or loopback (::, ::1, 0:0:0:0:0:0:0:1)
  if (ip === "::" || ip === "::1") return true;
  if (/^(?:0+:)+0*1?$/.test(ip)) return true;

  // IPv4-mapped IPv6 (::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith("::ffff:")) {
    const tail = ip.slice(7);
    if (net.isIPv4(tail)) {
      return isPrivateOrReservedIpv4(tail);
    }
    const hexParts = tail.split(":");
    if (hexParts.length === 2 && /^[0-9a-f]{1,4}$/i.test(hexParts[0]) && /^[0-9a-f]{1,4}$/i.test(hexParts[1])) {
      const hi = Number.parseInt(hexParts[0], 16);
      const lo = Number.parseInt(hexParts[1], 16);
      const mappedIpv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIpv4(mappedIpv4);
    }
    return true;
  }

  // Unique local addresses (fc00::/7 => fc00..fdff)
  if (/^f[cd][0-9a-f]{0,2}:/i.test(ip)) return true;
  // Link-local (fe80::/10)
  if (/^fe[89ab][0-9a-f]?:/i.test(ip)) return true;
  // Multicast (ff00::/8)
  if (/^ff[0-9a-f]{0,2}:/i.test(ip)) return true;

  return false;
}

export function isPrivateOrBlockedHost(rawHostname: string): boolean {
  const host = normalizeHostLiteral(rawHostname);
  if (!host) return true;
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    return true;
  }

  // Reject single-label non-public hostnames (e.g., "redis", "postgres", "intranet")
  if (!host.includes(".") && net.isIP(host) === 0) {
    return true;
  }

  // Reject decimal/octal/hex obfuscated IPv4 literals (e.g. 2130706433, 0x7f000001)
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) {
    return true;
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(host);
  }
  if (ipVersion === 6) {
    return isPrivateOrReservedIpv6(host);
  }

  return false;
}

async function validatePublicHttpsUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;

  const hostname = normalizeHostLiteral(parsed.hostname);
  if (isPrivateOrBlockedHost(hostname)) return null;

  // Prevent DNS rebinding into private/metadata IP spaces
  if (net.isIP(hostname) === 0) {
    try {
      const records = await dns.lookup(hostname, { all: true, verbatim: true });
      for (const rec of records) {
        if (rec.family === 4 && isPrivateOrReservedIpv4(rec.address)) return null;
        if (rec.family === 6 && isPrivateOrReservedIpv6(rec.address)) return null;
      }
    } catch {
      // Allow fetch layer / tests to handle unresolvable hosts cleanly without exposing private IPs
    }
  }

  return parsed;
}

function isAllowedRasterImageMime(rawContentType: string): boolean {
  const mime = rawContentType.split(";")[0].trim().toLowerCase();
  if (!mime) return false;
  return ALLOWED_RASTER_CONTENT_TYPES.includes(mime);
}

async function fetchImageFollowingSafeRedirects(
  startUrl: URL,
  headers: Record<string, string>
): Promise<{ contentType: string; body: Buffer } | null> {
  let currentUrl = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const upstream = await fetch(currentUrl.toString(), {
      method: "GET",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      if (upstream.body) upstream.body.cancel().catch(() => {});
      const location = upstream.headers.get("location");
      if (!location || hop === MAX_REDIRECT_HOPS) return null;

      let nextRaw: string;
      try {
        nextRaw = new URL(location, currentUrl.toString()).toString();
      } catch {
        return null;
      }
      const nextSafe = await validatePublicHttpsUrl(nextRaw);
      if (!nextSafe) return null;
      currentUrl = nextSafe;
      continue;
    }

    const contentType = upstream.headers.get("content-type") || "";
    if (!upstream.ok || !isAllowedRasterImageMime(contentType)) {
      if (upstream.body) upstream.body.cancel().catch(() => {});
      return null;
    }

    const contentLength = Number.parseInt(upstream.headers.get("content-length") || "", 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
      if (upstream.body) upstream.body.cancel().catch(() => {});
      return null;
    }

    const ab = await upstream.arrayBuffer();
    if (ab.byteLength === 0 || ab.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    return {
      contentType: contentType.split(";")[0].trim(),
      body: Buffer.from(ab),
    };
  }

  return null;
}

/**
 * Proxies ANY valid public `https://` publisher article image through first-party `/api/img-proxy`
 * with strict SSRF protection, browser-compatible headers, and `wsrv.nl` CDN fallback for
 * datacenter hotlink blocks (CNBC, Yahoo, CoinDesk, CoinTelegraph, Kitco, OilPrice, ForexLive, etc.).
 */
export async function handleImageProxy(req: Request, res: Response): Promise<void> {
  try {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!rawUrl || !/^https:\/\//i.test(rawUrl)) {
      res.status(400).json({ error: "Invalid or missing https:// url parameter" });
      return;
    }

    const upgradedRaw = upgradePublisherImageUrl(rawUrl) || rawUrl;
    const safeUrl = await validatePublicHttpsUrl(upgradedRaw);
    if (!safeUrl) {
      res.status(403).json({ error: "Target host or IP is blocked by SSRF policy" });
      return;
    }

    const cacheKey = `proxy:${safeUrl.toString()}`;
    const cached = getCachedProxyImage(cacheKey);
    if (cached) {
      res.setHeader("Content-Type", cached.contentType);
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.end(cached.body);
      return;
    }

    // Race high-res wsrv WebP optimizer concurrently against direct publisher fetch
    const wsrvCandidate = await validatePublicHttpsUrl(
      `https://wsrv.nl/?url=${encodeURIComponent(safeUrl.toString())}&w=1400&output=webp&q=85`
    );

    const requireHqPayload = async (
      attempt: Promise<{ contentType: string; body: Buffer } | null>
    ): Promise<{ contentType: string; body: Buffer }> => {
      const result = await attempt;
      if (!result) throw new Error("empty_image_payload");
      try {
        const meta = await sharp(result.body).metadata();
        if (
          typeof meta.width === "number" &&
          typeof meta.height === "number" &&
          (meta.width < MIN_HERO_WIDTH_PX || meta.height < MIN_HERO_HEIGHT_PX)
        ) {
          throw new Error("below_hq_dimensions");
        }
      } catch (err: any) {
        if (err?.message === "below_hq_dimensions") throw err;
        // Allow edge codecs where sharp metadata probe is unsupported
      }
      return result;
    };

    const candidates: Array<Promise<{ contentType: string; body: Buffer }>> = [
      requireHqPayload(
        fetchImageFollowingSafeRedirects(safeUrl, {
          "User-Agent": BROWSER_USER_AGENT,
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          Referer: `${safeUrl.origin}/`,
          "Sec-Fetch-Dest": "image",
          "Sec-Fetch-Mode": "no-cors",
          "Sec-Fetch-Site": "same-origin",
        })
      ),
    ];

    if (wsrvCandidate) {
      candidates.unshift(
        requireHqPayload(
          fetchImageFollowingSafeRedirects(wsrvCandidate, {
            "User-Agent": BROWSER_USER_AGENT,
            Accept: "image/webp,image/avif,image/*,*/*;q=0.8",
          })
        )
      );
    }

    const payload = await Promise.any(candidates).catch(() => null);

    if (!payload) {
      if (await serveHqEditorialFallback(res, req.query.cat, safeUrl.toString())) return;
      res.status(502).end();
      return;
    }

    putCachedProxyImage(cacheKey, payload.contentType, payload.body);
    res.setHeader("Content-Type", payload.contentType);
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(payload.body);
  } catch {
    if (await serveHqEditorialFallback(res, req.query.cat)) return;
    res.status(502).end();
  }
}
