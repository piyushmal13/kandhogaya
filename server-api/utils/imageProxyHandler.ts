import type { Request, Response } from "express";

const ALLOWED_IMAGE_HOSTS: ReadonlyArray<string> = [
  "content-media.investing.com",
  "trkd-images.reuters.com",
  "images.mktw.net",
  "static2.finnhub.io",
  "i.imgur.com",
  "res.cloudinary.com",
  "images.unsplash.com",
  "plus.unsplash.com",
];

function isAllowedImageHost(rawUrl: string): boolean {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    return ALLOWED_IMAGE_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

async function fetchImagePayload(url: string, headers: Record<string, string>) {
  const upstream = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(6500),
  });
  const contentType = upstream.headers.get("content-type") || "";
  if (!upstream.ok || !contentType.toLowerCase().startsWith("image/")) {
    return null;
  }
  const ab = await upstream.arrayBuffer();
  return { contentType, body: Buffer.from(ab) };
}

/**
 * Proxies allowlisted external financial publisher photos through first-party `/api/img-proxy`,
 * retrying via Cloudflare-backed `wsrv.nl` CDN if the origin returns 403/hotlink blocks from datacenter IPs.
 */
export async function handleImageProxy(req: Request, res: Response): Promise<void> {
  try {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!rawUrl || !/^https:\/\//i.test(rawUrl)) {
      res.status(400).json({ error: "Invalid or missing url parameter" });
      return;
    }

    if (!isAllowedImageHost(rawUrl)) {
      res.status(403).json({ error: "Host not in allowlist" });
      return;
    }

    let payload = await fetchImagePayload(rawUrl, {
      "User-Agent": "Mozilla/5.0 (compatible; IFXTradesBot/1.0; +https://www.ifxtrades.com)",
      Accept: "image/*",
    }).catch(() => null);

    if (!payload) {
      const wsrvUrl = `https://wsrv.nl/?url=${encodeURIComponent(rawUrl)}&output=webp&q=85`;
      payload = await fetchImagePayload(wsrvUrl, {
        Accept: "image/webp,image/*,*/*;q=0.8",
      }).catch(() => null);
    }

    if (!payload) {
      res.status(502).end();
      return;
    }

    res.setHeader("Content-Type", payload.contentType);
    res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=3600");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(payload.body);
  } catch {
    res.status(502).end();
  }
}
