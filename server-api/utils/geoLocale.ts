import type { Request, Response } from "express";

export type SupportedLocale = "en" | "ar" | "zh-hans" | "de" | "fr" | "es" | "hi";

const ARABIC_COUNTRIES = new Set([
  "AE", "SA", "EG", "QA", "KW", "OM", "BH", "JO", "LB", "MA", "TN", "DZ", "IQ", "LY", "SD", "YE", "SY", "PS",
]);
const CHINESE_COUNTRIES = new Set(["CN", "HK", "TW", "MO"]);
const GERMAN_COUNTRIES = new Set(["DE", "AT", "CH", "LI"]);
const FRENCH_COUNTRIES = new Set(["FR", "MC", "LU"]);
const SPANISH_COUNTRIES = new Set([
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU", "BO", "DO", "HN", "PY", "SV", "NI", "CR", "PA", "UY",
]);
const HINDI_COUNTRIES = new Set(["IN"]);

const ipCountryCache = new Map<string, { country: string; expiresAt: number }>();

export function mapCountryToLanguage(countryCode: string | null | undefined): SupportedLocale {
  const code = (countryCode || "").trim().toUpperCase();
  if (!code || code === "XX" || code === "T1") return "en";
  if (ARABIC_COUNTRIES.has(code)) return "ar";
  if (CHINESE_COUNTRIES.has(code)) return "zh-hans";
  if (GERMAN_COUNTRIES.has(code)) return "de";
  if (FRENCH_COUNTRIES.has(code)) return "fr";
  if (SPANISH_COUNTRIES.has(code)) return "es";
  if (HINDI_COUNTRIES.has(code)) return "hi";
  return "en";
}

function mapAcceptLanguageFallback(header: string | undefined): SupportedLocale {
  if (!header) return "en";
  const primary = header.split(",")[0]?.trim().toLowerCase() || "";
  if (primary.startsWith("zh")) return "zh-hans";
  if (primary.startsWith("ar")) return "ar";
  if (primary.startsWith("de")) return "de";
  if (primary.startsWith("fr")) return "fr";
  if (primary.startsWith("es")) return "es";
  if (primary.startsWith("hi")) return "hi";
  return "en";
}

function extractClientIp(req: Request): string {
  const cfIp = typeof req.headers["cf-connecting-ip"] === "string" ? req.headers["cf-connecting-ip"] : "";
  const xff = typeof req.headers["x-forwarded-for"] === "string" ? req.headers["x-forwarded-for"].split(",")[0] : "";
  const raw = (cfIp || xff || req.ip || "").trim().replace(/^::ffff:/, "");
  if (
    !raw ||
    raw === "127.0.0.1" ||
    raw === "::1" ||
    raw.startsWith("10.") ||
    raw.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(raw)
  ) {
    return "";
  }
  return raw;
}

async function resolveCountryFromIp(ip: string): Promise<string> {
  const cached = ipCountryCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.country;
  }

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=country_code,success`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(750),
    });
    if (res.ok) {
      const json = (await res.json()) as { success?: boolean; country_code?: string };
      const code = json?.success && typeof json.country_code === "string" ? json.country_code.toUpperCase() : "";
      if (code) {
        if (ipCountryCache.size > 1000) ipCountryCache.clear();
        ipCountryCache.set(ip, { country: code, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
        return code;
      }
    }
  } catch {
    // Non-blocking fallback
  }

  return "";
}

/**
 * Resolves visitor country code and default localization locale using edge headers
 * (`CF-IPCountry`, `X-Vercel-IP-Country`) or cached client IP lookup, defaulting to English.
 */
export async function handleGeoDetect(req: Request, res: Response): Promise<void> {
  try {
    const edgeCountry = (
      (typeof req.headers["cf-ipcountry"] === "string" && req.headers["cf-ipcountry"]) ||
      (typeof req.headers["x-vercel-ip-country"] === "string" && req.headers["x-vercel-ip-country"]) ||
      (typeof req.headers["x-country-code"] === "string" && req.headers["x-country-code"]) ||
      ""
    )
      .trim()
      .toUpperCase();

    let country = edgeCountry && edgeCountry !== "XX" && edgeCountry !== "T1" ? edgeCountry : "";
    if (!country) {
      const ip = extractClientIp(req);
      if (ip) country = await resolveCountryFromIp(ip);
    }

    const language: SupportedLocale = country
      ? mapCountryToLanguage(country)
      : mapAcceptLanguageFallback(
          typeof req.headers["accept-language"] === "string" ? req.headers["accept-language"] : undefined
        );

    res.setHeader("Cache-Control", "private, max-age=1800");
    res.json({
      success: true,
      data: {
        country: country || "XX",
        language,
      },
      error: null,
      meta: {},
    });
  } catch {
    res.json({
      success: true,
      data: { country: "XX", language: "en" },
      error: null,
      meta: {},
    });
  }
}
