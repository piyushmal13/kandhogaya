import {
  extractFirstElementText,
  extractMetaImageCandidates,
  extractParagraphsFromHtml,
} from "./htmlExtract";

export interface TinyFishArticleExtract {
  url: string;
  title: string;
  paragraphs: string[];
  summary: string;
  imageUrl?: string;
  provider: "tinyfish" | "cheerio-fallback";
}

export class UnsafeExternalUrlError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "UnsafeExternalUrlError";
  }
}

const BLOCKED_EXACT_HOSTS = new Set([
  "localhost",
  "local",
  "internal",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "ip6-localhost",
  "ip6-loopback",
]);

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".localdomain"];

function parseIpv4Octets(host: string): [number, number, number, number] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isBlockedIpv4Octets([a, b, c]: [number, number, number, number]): boolean {
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // RFC1918 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 127) return true; // Loopback 127.0.0.0/8
  if (a === 169 && b === 254) return true; // Link-local / IMDS 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true; // IETF protocol assignments
  if (a === 192 && b === 168) return true; // RFC1918 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmark 198.18.0.0/15
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function expandIpv6Groups(rawHost: string): number[] | null {
  const clean = rawHost.replace(/^\[|\]$/g, "").toLowerCase();
  if (!clean || clean.includes("%") || !clean.includes(":")) return null;

  const halves = clean.split("::");
  if (halves.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(":");
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (tok.includes(".")) {
        if (i !== tokens.length - 1) return null;
        const ipv4 = parseIpv4Octets(tok);
        if (!ipv4) return null;
        out.push((ipv4[0] << 8) | ipv4[1], (ipv4[2] << 8) | ipv4[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        out.push(Number.parseInt(tok, 16));
      }
    }
    return out;
  };

  const left = parseSide(halves[0]);
  if (!left) return null;

  if (halves.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = parseSide(halves[1]);
  if (!right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

export function isBlockedIpAddress(rawIp: string): boolean {
  const clean = rawIp.trim().replace(/^\[|\]$/g, "").toLowerCase();
  if (!clean) return true;
  if (clean.includes("%")) return true;

  const ipv4 = parseIpv4Octets(clean);
  if (ipv4) return isBlockedIpv4Octets(ipv4);

  const v6 = expandIpv6Groups(clean);
  if (!v6) return false;

  const allZero = v6.every((g) => g === 0);
  if (allZero) return true; // ::
  if (v6.slice(0, 7).every((g) => g === 0) && v6[7] === 1) return true; // ::1
  if ((v6[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((v6[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((v6[0] & 0xff00) === 0xff00) return true; // ff00::/8 multicast

  const isMappedV4 = v6.slice(0, 5).every((g) => g === 0) && v6[5] === 0xffff;
  const isCompatV4 = v6.slice(0, 6).every((g) => g === 0);
  const isNat64 = v6[0] === 0x0064 && v6[1] === 0xff9b && v6.slice(2, 6).every((g) => g === 0);
  if (isMappedV4 || isCompatV4 || isNat64) {
    const octets: [number, number, number, number] = [
      (v6[6] >> 8) & 0xff,
      v6[6] & 0xff,
      (v6[7] >> 8) & 0xff,
      v6[7] & 0xff,
    ];
    return isBlockedIpv4Octets(octets);
  }

  return false;
}

function isBlockedHostname(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!host) return true;
  if (BLOCKED_EXACT_HOSTS.has(host)) return true;
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  if (isBlockedIpAddress(host)) return true;
  return false;
}

/**
 * Validates that a candidate external URL uses http(s), does not target localhost,
 * metadata endpoints, internal suffixes, or private/loopback/CGNAT/link-local IP ranges
 * (including DNS lookup verification in Node to stop DNS-rebinding attacks).
 */
export async function assertSafeExternalHttpUrl(rawUrl: string): Promise<URL> {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new UnsafeExternalUrlError("Invalid or empty target URL");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new UnsafeExternalUrlError("Malformed target URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new UnsafeExternalUrlError(`Blocked disallowed URL protocol: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new UnsafeExternalUrlError("Blocked URL containing embedded credentials");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (isBlockedHostname(host)) {
    throw new UnsafeExternalUrlError(`Blocked private or internal host: ${host}`);
  }

  const isIpLiteral = Boolean(parseIpv4Octets(host) || expandIpv6Groups(host));
  if (!isIpLiteral && typeof process !== "undefined" && Boolean(process.versions?.node)) {
    let records: Array<{ address: string }>;
    try {
      const { lookup } = await import("node:dns/promises");
      records = await lookup(host, { all: true, verbatim: true });
    } catch {
      throw new UnsafeExternalUrlError(`Unable to safely resolve external hostname: ${host}`);
    }
    if (!Array.isArray(records) || records.length === 0) {
      throw new UnsafeExternalUrlError(`No DNS records resolved for external hostname: ${host}`);
    }
    for (const record of records) {
      if (!record?.address || isBlockedIpAddress(record.address)) {
        throw new UnsafeExternalUrlError(`Blocked private or loopback DNS resolution for host: ${host}`);
      }
    }
  }

  return parsed;
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 60);
}

async function fetchPublicHttpWithValidatedRedirects(
  initialUrl: URL,
  signal: AbortSignal
): Promise<Response> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= 2; hop += 1) {
    const res = await fetch(currentUrl.toString(), {
      headers: {
        "User-Agent": "IFXTrades-Editorial-Desk/1.0 (+https://www.ifxtrades.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "manual",
      signal,
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      await res.body?.cancel?.().catch(() => {});
      if (!location || hop === 2) {
        return res;
      }
      const nextUrl = new URL(location, currentUrl);
      currentUrl = await assertSafeExternalHttpUrl(nextUrl.toString());
      continue;
    }

    return res;
  }
  throw new UnsafeExternalUrlError("Exceeded maximum validated redirects");
}

/**
 * Extracts clean, multi-paragraph journalistic content from a source URL.
 * Uses TinyFish Web Agent API when process.env.TINYFISH_API_KEY is configured,
 * and falls back deterministically to Cheerio HTML parsing on missing key or error.
 */
export async function extractJournalismFromUrl(
  url: string,
  fallbackTitle = "Macro Market Briefing",
  fallbackSummary = ""
): Promise<TinyFishArticleExtract> {
  if (!url || !url.trim()) {
    return {
      url: "",
      title: fallbackTitle,
      paragraphs: fallbackSummary ? [fallbackSummary] : [],
      summary: fallbackSummary,
      provider: "cheerio-fallback",
    };
  }

  const safeUrl = await assertSafeExternalHttpUrl(url);
  const safeHref = safeUrl.toString();

  const apiKey = process.env.TINYFISH_API_KEY;
  if (apiKey && apiKey.trim().length > 0) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetch("https://agent.tinyfish.ai/v1/automation/run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey.trim(),
        },
        body: JSON.stringify({
          url: safeHref,
          goal: "Extract the full article headline and main journalistic body paragraphs as clean plain text without ads or navigation.",
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        const rawText =
          (typeof json.result === "string" && json.result) ||
          (typeof json.text === "string" && json.text) ||
          (typeof json.content === "string" && json.content) ||
          "";
        const paragraphs = splitParagraphs(rawText).slice(0, 8);
        if (paragraphs.length >= 2) {
          return {
            url: safeHref,
            title: fallbackTitle,
            paragraphs,
            summary: paragraphs[0],
            provider: "tinyfish",
          };
        }
      }
    } catch {
      // Fall through cleanly to Cheerio static extraction
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetchPublicHttpWithValidatedRedirects(safeUrl, controller.signal);
    clearTimeout(timer);

    if (res.ok) {
      const html = await res.text();
      const ogImage =
        extractMetaImageCandidates(html).find((candidate) => Boolean(candidate.trim())) || "";
      const { paragraphs: rawParagraphs, cleanedHtml } = extractParagraphsFromHtml(html, {
        stripTags: ["script", "style", "nav", "footer", "header", "aside", "form"],
        preferArticleContainers: true,
        minArticleParagraphs: 1,
      });
      const pageTitle =
        extractFirstElementText(cleanedHtml, "h1") ||
        extractFirstElementText(html, "title") ||
        fallbackTitle;
      const paragraphs: string[] = [];
      for (const rawTxt of rawParagraphs) {
        const txt = rawTxt.replace(/\s+/g, " ").trim();
        if (txt.length >= 60 && paragraphs.length < 8 && !paragraphs.includes(txt)) {
          paragraphs.push(txt);
        }
      }

      if (paragraphs.length > 0 || ogImage) {
        return {
          url: safeHref,
          title: pageTitle,
          paragraphs,
          summary: paragraphs[0] || fallbackSummary,
          imageUrl: ogImage && /^https:\/\//i.test(ogImage.trim()) ? ogImage.trim() : undefined,
          provider: "cheerio-fallback",
        };
      }
    }
  } catch (err) {
    if (err instanceof UnsafeExternalUrlError) {
      throw err;
    }
    // Graceful fallback below
  }

  return {
    url: safeHref,
    title: fallbackTitle,
    paragraphs: fallbackSummary ? [fallbackSummary] : [],
    summary: fallbackSummary,
    provider: "cheerio-fallback",
  };
}
