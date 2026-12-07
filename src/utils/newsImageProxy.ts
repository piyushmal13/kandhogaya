import { resolveApiUrl } from "../lib/installApiBase";
import {
  buildNewsImageSrcSet,
  formatUnsplashHqUrl,
  isKnownLowResOrGenericImage,
  pickHqCategoryPhoto,
  upgradePublisherImageUrl,
} from "./hqEditorialPhotos";

export { buildNewsImageSrcSet };

export const CATEGORY_COVER_IMAGES: Readonly<Record<string, string>> = {
  gold: pickHqCategoryPhoto("gold", "gold bullion", undefined, 1400, "webp"),
  commodities: pickHqCategoryPhoto("commodities", "commodities energy", undefined, 1400, "webp"),
  central_banks: pickHqCategoryPhoto("central_banks", "central bank policy", undefined, 1400, "webp"),
  central_bank: pickHqCategoryPhoto("central_banks", "central bank policy", undefined, 1400, "webp"),
  macro: pickHqCategoryPhoto("macro", "macro liquidity", undefined, 1400, "webp"),
  economy: pickHqCategoryPhoto("macro", "global economy", undefined, 1400, "webp"),
  majors: pickHqCategoryPhoto("majors", "fx majors", undefined, 1400, "webp"),
  forex: pickHqCategoryPhoto("majors", "fx majors", undefined, 1400, "webp"),
  indices: pickHqCategoryPhoto("indices", "equities indices", undefined, 1400, "webp"),
  equities: pickHqCategoryPhoto("indices", "equities indices", undefined, 1400, "webp"),
  regulation: pickHqCategoryPhoto("regulation", "regulatory framework", undefined, 1400, "webp"),
  crypto: pickHqCategoryPhoto("crypto", "bitcoin digital assets", undefined, 1400, "webp"),
};

/**
 * Returns a deterministic high-resolution editorial category photograph (`1400px` WebP).
 * Never returns external low-res thumbnails, SVG placeholders, or text-only banners.
 */
export function getCategoryCoverImage(
  category?: string | null,
  seedHeadline?: string | null
): string {
  return pickHqCategoryPhoto(category, seedHeadline, undefined, 1400, "webp");
}

/**
 * Routes external `https://` news photography cleanly at HQ (1280px-1400px),
 * unwraps nested `/api/img-proxy` wrappers, skips low-res stock placeholders,
 * and upgrades Unsplash CDN assets seamlessly for instant edge delivery.
 */
export function proxyNewsImage(
  url: string | undefined | null,
  category?: string | null,
  seedHeadline?: string | null
): string {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed || isKnownLowResOrGenericImage(trimmed)) {
    return getCategoryCoverImage(category, seedHeadline);
  }

  let working = trimmed;
  for (let hop = 0; hop < 3; hop += 1) {
    if (working.startsWith("/api/img-proxy")) {
      try {
        const proxyUrl = new URL(working, "https://api.ifxtrades.com");
        const inner = proxyUrl.searchParams.get("url");
        if (inner && /^https?:\/\//i.test(inner)) {
          working = inner;
          continue;
        }
        return resolveApiUrl(working);
      } catch {
        return resolveApiUrl(working);
      }
    }
    if (/^https?:\/\/[^/]+\/api\/img-proxy/i.test(working)) {
      try {
        const proxyUrl = new URL(working);
        const inner = proxyUrl.searchParams.get("url");
        if (inner && /^https?:\/\//i.test(inner)) {
          working = inner;
          continue;
        }
        return working;
      } catch {
        return working;
      }
    }
    break;
  }

  if (isKnownLowResOrGenericImage(working)) {
    return getCategoryCoverImage(category, seedHeadline);
  }
  if (working.startsWith("/") || working.startsWith("data:image/")) {
    return working;
  }

  const upgraded = upgradePublisherImageUrl(working);
  let parsed: URL;
  try {
    parsed = new URL(upgraded);
  } catch {
    return getCategoryCoverImage(category, seedHeadline);
  }

  if (parsed.protocol !== "https:") {
    return getCategoryCoverImage(category, seedHeadline);
  }

  const lowerPath = parsed.pathname.toLowerCase();
  const host = parsed.hostname.toLowerCase();

  if (
    (host === "ifxtrades.com" || host === "www.ifxtrades.com") &&
    (lowerPath.startsWith("/generated/") ||
      lowerPath.startsWith("/assets/") ||
      lowerPath.endsWith(".svg") ||
      lowerPath.endsWith(".webp"))
  ) {
    return `${parsed.pathname}${parsed.search}`;
  }

  if (lowerPath.endsWith(".svg")) {
    return getCategoryCoverImage(category, seedHeadline);
  }

  // Serve Unsplash CDN natively at crisp HQ resolution
  if (host === "images.unsplash.com") {
    return formatUnsplashHqUrl(parsed.toString(), 1400, "webp");
  }

  const catParam = category ? `&cat=${encodeURIComponent(category)}` : "";
  return resolveApiUrl(`/api/img-proxy?url=${encodeURIComponent(parsed.toString())}${catParam}`);
}
