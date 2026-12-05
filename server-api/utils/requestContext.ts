import crypto from "crypto";
import type { Request } from "express";

export type DeviceCategory = "mobile" | "tablet" | "desktop" | "bot";

export interface RequestGeoContext {
  ip: string | null;
  ipHash: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
  userAgent: string | null;
  deviceType: DeviceCategory;
  browser: string | null;
  os: string | null;
  referrer: string | null;
}

function getHeader(req: Request, name: string): string | null {
  const raw = req.headers?.[name.toLowerCase()];
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(raw) && raw.length > 0) {
    const first = String(raw[0] || "").trim();
    return first.length > 0 ? first : null;
  }
  return null;
}

function safeDecode(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value).slice(0, 120);
  } catch {
    return value.slice(0, 120);
  }
}

export function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Strip port if IPv4:port format
  const ipv4PortMatch = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(cleaned);
  if (ipv4PortMatch) {
    cleaned = ipv4PortMatch[1];
  }

  // Normalize IPv4-mapped IPv6 addresses
  if (cleaned.startsWith("::ffff:")) {
    cleaned = cleaned.slice(7);
  }

  // Strip surrounding brackets on IPv6
  if (cleaned.startsWith("[") && cleaned.includes("]")) {
    cleaned = cleaned.slice(1, cleaned.indexOf("]"));
  }

  if (cleaned.length > 64 || !/^[a-fA-F0-9:.]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function extractClientIp(req: Request): string | null {
  const cfIp = normalizeIp(getHeader(req, "cf-connecting-ip"));
  if (cfIp) return cfIp;

  const forwarded = getHeader(req, "x-forwarded-for");
  if (forwarded) {
    const candidates = forwarded
      .split(",")
      .map((part) => normalizeIp(part))
      .filter((ip): ip is string => Boolean(ip));
    if (candidates.length > 0) {
      return candidates[0];
    }
  }

  const singleHeaders = [
    getHeader(req, "x-real-ip"),
    getHeader(req, "true-client-ip"),
    getHeader(req, "x-vercel-proxied-for"),
  ];
  for (const h of singleHeaders) {
    const normalized = normalizeIp(h);
    if (normalized) return normalized;
  }

  const reqIp = normalizeIp(typeof req.ip === "string" ? req.ip : null);
  if (reqIp) return reqIp;

  return normalizeIp(req.socket?.remoteAddress || null);
}

export function hashClientIp(ip: string | null): string | null {
  if (!ip) return null;
  const secret =
    process.env.IP_HASH_SECRET?.trim() ||
    process.env.ADMIN_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "ifxtrades-ip-hash-default";
  return crypto.createHmac("sha256", secret).update(ip).digest("hex");
}

export function parseUserAgent(userAgent: string | null): {
  deviceType: DeviceCategory;
  browser: string | null;
  os: string | null;
} {
  if (!userAgent) {
    return { deviceType: "desktop", browser: null, os: null };
  }
  const ua = userAgent;

  const isBot = /bot|crawler|spider|slurp|headless|lighthouse|curl|wget|python-requests/i.test(ua);
  const isTablet = /ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua);
  const isMobile = /mobi|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(ua);

  const deviceType: DeviceCategory = isBot
    ? "bot"
    : isTablet
      ? "tablet"
      : isMobile
        ? "mobile"
        : "desktop";

  let browser: string | null = null;
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (isBot) browser = "Bot";

  let os: string | null = null;
  if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua) && !/iPhone|iPad|iPod/i.test(ua)) os = "macOS";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { deviceType, browser, os };
}

export function extractRequestContext(req: Request): RequestGeoContext {
  const ip = extractClientIp(req);
  const ipHash = hashClientIp(ip);

  const country =
    getHeader(req, "x-vercel-ip-country") ||
    getHeader(req, "cf-ipcountry") ||
    null;
  const region = getHeader(req, "x-vercel-ip-country-region");
  const city = safeDecode(getHeader(req, "x-vercel-ip-city"));
  const latitude = getHeader(req, "x-vercel-ip-latitude");
  const longitude = getHeader(req, "x-vercel-ip-longitude");
  const timezone = safeDecode(getHeader(req, "x-vercel-ip-timezone"));

  const rawUa = getHeader(req, "user-agent");
  const userAgent = rawUa ? rawUa.slice(0, 300) : null;
  const { deviceType, browser, os } = parseUserAgent(userAgent);

  const rawRef = getHeader(req, "referer");
  const referrer = rawRef ? rawRef.slice(0, 400) : null;

  return {
    ip,
    ipHash,
    country: country ? country.slice(0, 8).toUpperCase() : null,
    region: region ? region.slice(0, 32) : null,
    city,
    latitude: latitude ? latitude.slice(0, 24) : null,
    longitude: longitude ? longitude.slice(0, 24) : null,
    timezone,
    userAgent,
    deviceType,
    browser,
    os,
    referrer,
  };
}
