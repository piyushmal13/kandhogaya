import type { NextFunction, Request, Response } from "express";
import { config } from "../config";

const STATIC_ALLOWED_ORIGINS = new Set([
  "https://www.ifxtrades.com",
  "https://ifxtrades.com",
  "https://api.ifxtrades.com",
]);

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  const clean = origin.trim().replace(/\/$/, "");
  if (!clean) return false;
  if (STATIC_ALLOWED_ORIGINS.has(clean)) return true;

  if (config.appUrl && clean === config.appUrl.trim().replace(/\/$/, "")) {
    return true;
  }
  if (config.corsAllow.some((entry) => entry.replace(/\/$/, "") === clean)) {
    return true;
  }

  try {
    const parsed = new URL(clean);
    if (parsed.protocol === "https:" && parsed.hostname.endsWith(".pages.dev")) {
      return true;
    }
    if (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

export function applyCors(req: Request, res: Response, next: NextFunction): void {
  const origin = typeof req.headers.origin === "string" ? req.headers.origin : undefined;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, apikey, accept-profile, content-profile, x-upsert, x-client-info, x-supabase-api-version, prefer, range, cache-control, pragma, if-none-match, x-admin-key, x-request-id, x-cron-secret, x-ifx-sync-token, x-sync-token"
    );
    res.setHeader("Access-Control-Expose-Headers", "content-range, x-total-count");
    res.setHeader("Access-Control-Max-Age", "86400");
  }

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  next();
}
