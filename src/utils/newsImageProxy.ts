import { resolveApiUrl } from "../lib/installApiBase";

export const CATEGORY_COVER_IMAGES: Readonly<Record<string, string>> = {
  gold: "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp",
  commodities: "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp",
  central_banks: "/generated/blogs/institutional-desk-briefing.webp",
  central_bank: "/generated/blogs/institutional-desk-briefing.webp",
  macro: "/generated/blogs/institutional-desk-briefing.webp",
  economy: "/generated/blogs/institutional-desk-briefing.webp",
  majors: "/generated/blogs/raw-ecn-spreads-vs-market-maker-books.webp",
  forex: "/generated/blogs/raw-ecn-spreads-vs-market-maker-books.webp",
  indices: "/generated/blogs/prop-firm-drawdown-mathematics.webp",
  equities: "/generated/blogs/prop-firm-drawdown-mathematics.webp",
  regulation: "/generated/blogs/prop-firm-drawdown-mathematics.webp",
  crypto: "/generated/blogs/mql5-tick-slippage-execution-architecture.webp",
};

const COVER_POOL: ReadonlyArray<string> = [
  "/generated/blogs/institutional-desk-briefing.webp",
  "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp",
  "/generated/blogs/raw-ecn-spreads-vs-market-maker-books.webp",
  "/generated/blogs/prop-firm-drawdown-mathematics.webp",
  "/generated/blogs/mql5-tick-slippage-execution-architecture.webp",
];

function simpleHash(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Returns a deterministic high-resolution local `.webp` category cover from `/generated/blogs/`.
 * Never returns external domains, SVG placeholders, or text-only OG cards.
 */
export function getCategoryCoverImage(
  category?: string | null,
  seedHeadline?: string | null
): string {
  const norm = (category || "macro").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const mapped = CATEGORY_COVER_IMAGES[norm];
  if (mapped) return mapped;
  if (seedHeadline && seedHeadline.trim()) {
    return COVER_POOL[simpleHash(seedHeadline.trim().toLowerCase()) % COVER_POOL.length];
  }
  return COVER_POOL[0];
}

/**
 * Routes external `https://` news photography seamlessly through `/api/img-proxy?url=...`
 * while preserving local `/` paths, `/api/img-proxy` URLs, and allowed local `.webp`/`.svg` assets.
 */
export function proxyNewsImage(
  url: string | undefined | null,
  category?: string | null,
  seedHeadline?: string | null
): string {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed) {
    return category || seedHeadline ? getCategoryCoverImage(category, seedHeadline) : "";
  }

  // Already local (/generated/..., /api/img-proxy?..., /assets/...) or inline data URI
  if (trimmed.startsWith("/api/img-proxy")) {
    return resolveApiUrl(trimmed);
  }
  if (trimmed.startsWith("/") || trimmed.startsWith("data:image/")) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return getCategoryCoverImage(category, seedHeadline);
  }

  if (parsed.protocol !== "https:") {
    return getCategoryCoverImage(category, seedHeadline);
  }

  const lowerPath = parsed.pathname.toLowerCase();
  const host = parsed.hostname.toLowerCase();

  // First-party local assets served cleanly without proxying
  if (
    (host === "ifxtrades.com" || host === "www.ifxtrades.com") &&
    (lowerPath.startsWith("/generated/") ||
      lowerPath.startsWith("/assets/") ||
      lowerPath.endsWith(".svg") ||
      lowerPath.endsWith(".webp"))
  ) {
    return `${parsed.pathname}${parsed.search}`;
  }

  // Skip external .svg logos/icons and route to deterministic category photography instead
  if (lowerPath.endsWith(".svg")) {
    return getCategoryCoverImage(category, seedHeadline);
  }

  // Serve Unsplash CDN natively with responsive sizing for instant mobile load
  if (host === "images.unsplash.com") {
    parsed.searchParams.set("w", "760");
    parsed.searchParams.set("q", "78");
    parsed.searchParams.set("auto", "format");
    return parsed.toString();
  }

  return resolveApiUrl(`/api/img-proxy?url=${encodeURIComponent(parsed.toString())}`);
}
