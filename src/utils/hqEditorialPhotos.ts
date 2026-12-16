/**
 * IFXTrades Verified High-Resolution Editorial Photography Atlas
 * Shared zero-dependency module serving crisp 1200px-1400px photography across
 * Market Intelligence, News Details, Academy Curriculum, Webinars, and Telegram alerts.
 */

export type HqEditorialCategory =
  | "gold"
  | "central_banks"
  | "majors"
  | "crypto"
  | "commodities"
  | "indices"
  | "regulation"
  | "macro"
  | "academy";

export const HQ_EDITORIAL_PHOTO_ATLAS: Readonly<Record<HqEditorialCategory, ReadonlyArray<string>>> = {
  gold: [
    "https://images.unsplash.com/photo-1624365169364-0640dd10e180",
    "https://images.unsplash.com/photo-1624365168056-daf44387e2ae",
    "https://images.unsplash.com/photo-1624365168785-c65be9114821",
    "https://images.unsplash.com/photo-1624365168898-1f7189831f41",
    "https://images.unsplash.com/photo-1624365168987-9b8c0ff8333f",
    "https://images.unsplash.com/photo-1691404801714-07dab9c4dbce",
  ],
  central_banks: [
    "https://images.unsplash.com/photo-1501167786227-4cba60f6d58f",
    "https://images.unsplash.com/photo-1633059050703-0f1b50828402",
    "https://images.unsplash.com/photo-1553801613-9b225d58f429",
    "https://images.unsplash.com/photo-1607988130959-565b60578dca",
    "https://images.unsplash.com/photo-1792680016699-e441a5408c9d",
    "https://images.unsplash.com/photo-1564613655536-8033f6237184",
  ],
  majors: [
    "https://images.unsplash.com/photo-1651341050677-24dba59ce0fd",
    "https://images.unsplash.com/photo-1589560989620-61bf48e97abb",
    "https://images.unsplash.com/photo-1737301214226-3f959016436f",
    "https://images.unsplash.com/photo-1620266757065-5814239881fd",
    "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f",
    "https://images.unsplash.com/photo-1707761918029-1295034aa31e",
  ],
  crypto: [
    "https://images.unsplash.com/photo-1623227413711-25ee4388dae3",
    "https://images.unsplash.com/photo-1605792657660-596af9009e82",
    "https://images.unsplash.com/photo-1634704784915-aacf363b021f",
    "https://images.unsplash.com/photo-1518546305927-5a555bb7020d",
    "https://images.unsplash.com/photo-1622630998477-20aa696ecb05",
    "https://images.unsplash.com/photo-1628151015968-3a4429e9ef04",
  ],
  commodities: [
    "https://images.unsplash.com/photo-1588011930968-eadac80e6a5a",
    "https://images.unsplash.com/photo-1726731782158-fcf6822b6ca4",
    "https://images.unsplash.com/photo-1772376920749-afdc99c517f7",
    "https://images.unsplash.com/photo-1777915627530-fc3decb749cf",
    "https://images.unsplash.com/photo-1786532852068-a3581fc5032d",
    "https://images.unsplash.com/photo-1786532852011-443cba5dc9fe",
  ],
  indices: [
    "https://images.unsplash.com/photo-1468254095679-bbcba94a7066",
    "https://images.unsplash.com/photo-1667229961630-752af6e96ae8",
    "https://images.unsplash.com/photo-1701831737236-f365b205f578",
    "https://images.unsplash.com/photo-1728588319492-18f6d04b8678",
    "https://images.unsplash.com/photo-1708920326024-e7e3aa80ebf1",
    "https://images.unsplash.com/photo-1747893062300-dd53c62893ef",
  ],
  regulation: [
    "https://images.unsplash.com/photo-1636652966850-5ac4d02370e9",
    "https://images.unsplash.com/photo-1483600516620-7254872369ae",
    "https://images.unsplash.com/photo-1643149007777-5d3c2126d62a",
    "https://images.unsplash.com/photo-1496361945947-d0250d31222a",
    "https://images.unsplash.com/photo-1773433392027-2dff23126d86",
    "https://images.unsplash.com/photo-1750727125196-c11918763096",
  ],
  macro: [
    "https://images.unsplash.com/photo-1765187275519-547fb2d0bb6a",
    "https://images.unsplash.com/photo-1768402873162-bc882403ec03",
    "https://images.unsplash.com/photo-1775664377491-69c57be9ef6c",
    "https://images.unsplash.com/photo-1604352704611-cce8fe2a4e0d",
    "https://images.unsplash.com/photo-1772187693438-12e4b8ef3a29",
    "https://images.unsplash.com/photo-1763854021223-098e818cd783",
  ],
  academy: [
    "https://images.unsplash.com/photo-1551288049-bebda4e38f71",
    "https://images.unsplash.com/photo-1460925895917-afdab827c52f",
    "https://images.unsplash.com/photo-1608222351212-18fe0ec7b13b",
    "https://images.unsplash.com/photo-1526628953301-3e589a6a8b74",
    "https://images.unsplash.com/photo-1591696205602-2f950c417cb9",
    "https://images.unsplash.com/photo-1560221328-12fe60f83ab8",
  ],
};

function fnv1aHash(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function normalizeEditorialCategory(
  rawCategory?: string | null,
  seedHeadline?: string | null
): HqEditorialCategory {
  const norm = (rawCategory || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const head = (seedHeadline || "").trim().toLowerCase();

  if (/\b(xauusd|xau\/usd|gold|bullion)\b/i.test(head)) return "gold";
  if (/\b(eur\/usd|eurusd|gbp\/usd|gbpusd|usd\/jpy|usdjpy|nzd\/usd|aud\/usd|usd\/cad)\b/i.test(head)) {
    return "majors";
  }

  if (norm === "gold" || norm === "metals") return "gold";
  if (norm === "central_banks" || norm === "central_bank") return "central_banks";
  if (norm === "majors" || norm === "forex" || norm === "fx") return "majors";
  if (norm === "crypto" || norm === "digital_assets") return "crypto";
  if (norm === "commodities" || norm === "oil" || norm === "energy") return "commodities";
  if (norm === "indices" || norm === "equities" || norm === "stocks") return "indices";
  if (norm === "regulation" || norm === "risk") return "regulation";
  if (norm === "academy" || norm === "course" || norm === "courses" || norm === "research") return "academy";

  if (/\b(fed|fomc|ecb|boe|boj|rba|central bank|rate decision|powell|lagarde|ueda)\b/i.test(head)) {
    return "central_banks";
  }
  if (/\b(bitcoin|btc|ethereum|eth|crypto|solana|binance|coinbase|tether)\b/i.test(head)) return "crypto";
  if (/\b(oil|crude|brent|wti|opec|natural gas|silver|copper|pmi)\b/i.test(head)) return "commodities";
  if (/\b(s&p|spx|nasdaq|ndx|dow|stocks|equities|wall street|nvidia|cybersecurity stocks)\b/i.test(head)) {
    return "indices";
  }
  if (/\b(sec|cftc|fca|esma|mica|regulation|sanction)\b/i.test(head)) return "regulation";
  if (/\b(forex|currency|currencies|dollar|dxy|yen|euro|sterling)\b/i.test(head)) return "majors";
  return "macro";
}

export function formatUnsplashHqUrl(
  baseOrUrl: string,
  width = 1400,
  format: "webp" | "jpg" | "auto" = "auto"
): string {
  try {
    const u = new URL(baseOrUrl.trim());
    if (u.hostname.toLowerCase() !== "images.unsplash.com") return baseOrUrl.trim();
    const safeWidth = Math.max(400, Math.min(2000, Math.round(width)));
    const params = new URLSearchParams();
    params.set("auto", "format");
    if (format === "webp" || format === "jpg") {
      params.set("fm", format);
    }
    params.set("fit", "crop");
    params.set("w", String(safeWidth));
    params.set("q", "85");
    return `${u.origin}${u.pathname}?${params.toString()}`;
  } catch {
    return baseOrUrl.trim();
  }
}

export function getCanonicalPhotoKey(url: string): string {
  try {
    const u = new URL(url.trim(), "https://www.ifxtrades.com");
    if (u.pathname === "/api/img-proxy") {
      const inner = u.searchParams.get("url");
      if (inner) return getCanonicalPhotoKey(inner);
    }
    return `${u.origin}${u.pathname}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

export function isKnownLowResOrGenericImage(url?: string | null): boolean {
  const raw = (url || "").trim();
  if (!raw) return true;
  const lower = raw.toLowerCase();
  if (
    lower.startsWith("/generated/blogs/") ||
    lower.includes("/api/og/blog") ||
    lower.includes("picsum.photos") ||
    lower.includes("wikimedia.org") ||
    lower.includes("placeholder.com") ||
    lower.includes(".supabase.co/storage") ||
    lower.endsWith(".svg") ||
    lower.includes("/logo") ||
    lower.includes("_logo") ||
    lower.includes("-logo") ||
    lower.includes("favicon") ||
    lower.includes("avatar") ||
    lower.includes("reuters_logo") ||
    lower.includes("social-default") ||
    (lower.includes("stock.adobe.com/") && !/\.(?:jpg|jpeg|png|webp)(?:$|\?)/i.test(lower))
  ) {
    return true;
  }
  // Legacy low-resolution stock icons / thumbnails
  if (/content-media\.investing\.com\/.*_[sm]\.(?:jpg|jpeg|png|webp)/i.test(raw)) {
    return true;
  }
  if (/actionforex\.com\/wp-content\/uploads\/(?:201\d|2020|featured-images)\//i.test(raw)) {
    return true;
  }
  return false;
}

export function upgradePublisherImageUrl(rawUrl: string): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === "images.unsplash.com") {
      return formatUnsplashHqUrl(trimmed, 1400, "webp");
    }
    // Upgrade Investing.com medium/small thumbnails to high-res _L variant when clean
    if (host === "content-media.investing.com" && /_[MS]\.(jpg|jpeg|png|webp)$/i.test(parsed.pathname)) {
      parsed.pathname = parsed.pathname.replace(/_[MS]\.(jpg|jpeg|png|webp)$/i, "_L.$1");
      return parsed.toString();
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function pickHqCategoryPhoto(
  category?: string | null,
  seedHeadline?: string | null,
  usedUrls?: Set<string>,
  width = 1400,
  format: "webp" | "jpg" | "auto" = "webp"
): string {
  const cat = normalizeEditorialCategory(category, seedHeadline);
  const primaryList = HQ_EDITORIAL_PHOTO_ATLAS[cat] || HQ_EDITORIAL_PHOTO_ATLAS.macro;
  const fallbackList = [
    ...primaryList,
    ...HQ_EDITORIAL_PHOTO_ATLAS.gold,
    ...HQ_EDITORIAL_PHOTO_ATLAS.central_banks,
    ...HQ_EDITORIAL_PHOTO_ATLAS.majors,
    ...HQ_EDITORIAL_PHOTO_ATLAS.crypto,
    ...HQ_EDITORIAL_PHOTO_ATLAS.commodities,
    ...HQ_EDITORIAL_PHOTO_ATLAS.indices,
    ...HQ_EDITORIAL_PHOTO_ATLAS.regulation,
    ...HQ_EDITORIAL_PHOTO_ATLAS.macro,
    ...HQ_EDITORIAL_PHOTO_ATLAS.academy,
  ];
  const seed = (seedHeadline || cat).trim().toLowerCase();
  const startIdx = fnv1aHash(seed) % primaryList.length;

  const isUsed = (baseUrl: string): boolean => {
    if (!usedUrls) return false;
    const key = getCanonicalPhotoKey(baseUrl);
    if (usedUrls.has(baseUrl) || usedUrls.has(key)) return true;
    for (const entry of usedUrls) {
      if (getCanonicalPhotoKey(entry) === key) return true;
    }
    return false;
  };

  for (let offset = 0; offset < primaryList.length; offset += 1) {
    const base = primaryList[(startIdx + offset) % primaryList.length];
    if (!isUsed(base)) {
      const formatted = formatUnsplashHqUrl(base, width, format);
      usedUrls?.add(formatted);
      usedUrls?.add(getCanonicalPhotoKey(base));
      return formatted;
    }
  }

  for (let offset = 0; offset < fallbackList.length; offset += 1) {
    const base = fallbackList[(startIdx + offset) % fallbackList.length];
    if (!isUsed(base)) {
      const formatted = formatUnsplashHqUrl(base, width, format);
      usedUrls?.add(formatted);
      usedUrls?.add(getCanonicalPhotoKey(base));
      return formatted;
    }
  }

  const chosenBase = primaryList[startIdx];
  const chosenFormatted = formatUnsplashHqUrl(chosenBase, width, format);
  usedUrls?.add(chosenFormatted);
  usedUrls?.add(getCanonicalPhotoKey(chosenBase));
  return chosenFormatted;
}

export function buildNewsImageSrcSet(url?: string | null): string | undefined {
  const raw = (url || "").trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw, "https://www.ifxtrades.com");
    if (parsed.hostname.toLowerCase() === "images.unsplash.com") {
      return [
        `${formatUnsplashHqUrl(raw, 640, "webp")} 640w`,
        `${formatUnsplashHqUrl(raw, 960, "webp")} 960w`,
        `${formatUnsplashHqUrl(raw, 1400, "webp")} 1400w`,
      ].join(", ");
    }
  } catch {
    // ignore non-URL values
  }
  return undefined;
}

/**
 * Ensures each card in a rendered feed receives a distinct high-res cover image.
 * If preferredUrl is valid and unused, reserves it; otherwise assigns an unused curated photo.
 */
export function resolveUniqueEditorialCover(
  preferredUrl: string | undefined | null,
  category: string | undefined | null,
  seedHeadline: string | undefined | null,
  usedKeys?: Set<string>,
  width = 1400,
  format: "webp" | "jpg" | "auto" = "webp"
): string {
  const candidate = typeof preferredUrl === "string" ? preferredUrl.trim() : "";
  if (candidate && !isKnownLowResOrGenericImage(candidate)) {
    const upgraded = upgradePublisherImageUrl(candidate);
    const key = getCanonicalPhotoKey(upgraded);
    if (!usedKeys || !usedKeys.has(key)) {
      usedKeys?.add(key);
      return upgraded;
    }
  }
  return pickHqCategoryPhoto(category, seedHeadline, usedKeys, width, format);
}
