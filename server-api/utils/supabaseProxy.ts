import type { Request, Response } from "express";

const ALLOWED_PREFIXES = ["/auth/v1/", "/rest/v1/", "/storage/v1/object/public/"];
const FORWARD_REQ_HEADERS = [
  "accept",
  "accept-language",
  "accept-profile",
  "content-profile",
  "authorization",
  "content-type",
  "prefer",
  "range",
  "x-upsert",
  "x-client-info",
  "x-supabase-api-version",
];
const FORWARD_RES_HEADERS = [
  "content-type",
  "content-range",
  "cache-control",
  "location",
  "x-total-count",
];

/**
 * First-party reverse proxy for Supabase Auth & REST (`/sb/*`) so browsers
 * communicate exclusively with `api.ifxtrades.com/sb` and never expose the
 * upstream `*.supabase.co` project hostname in client bundles or Network tabs.
 */
export async function handleSupabaseProxy(req: Request, res: Response): Promise<void> {
  const baseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || "").trim();

  if (!baseUrl || baseUrl.includes("placeholder")) {
    res.status(503).json({
      success: false,
      data: null,
      error: "Upstream auth/storage origin not configured",
      meta: {},
    });
    return;
  }

  const rawPath = req.originalUrl.replace(/^\/sb(?=\/|$)/, "") || "/";
  if (!ALLOWED_PREFIXES.some((prefix) => rawPath.startsWith(prefix))) {
    res.status(403).json({
      success: false,
      data: null,
      error: "Forbidden proxy path",
      meta: {},
    });
    return;
  }

  const targetUrl = `${baseUrl}${rawPath}`;
  const headers: Record<string, string> = {};
  for (const key of FORWARD_REQ_HEADERS) {
    const val = req.headers[key];
    if (typeof val === "string" && val) {
      headers[key] = val;
    }
  }
  const incomingApikey = req.headers["apikey"];
  if (typeof incomingApikey === "string" && incomingApikey) {
    headers["apikey"] = incomingApikey;
  } else if (anonKey) {
    headers["apikey"] = anonKey;
  }

  const method = (req.method || "GET").toUpperCase();
  const contentLength = Number(req.headers["content-length"] || "0");
  let body: string | undefined;
  if (method !== "GET" && method !== "HEAD" && req.body !== undefined) {
    if (typeof req.body === "string") {
      body = req.body;
    } else if (Object.keys(req.body as Record<string, unknown>).length > 0 || contentLength > 0) {
      body = JSON.stringify(req.body);
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });

    res.status(upstream.status);
    for (const h of FORWARD_RES_HEADERS) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err: unknown) {
    res.status(502).json({
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Upstream proxy error",
      meta: {},
    });
  }
}
