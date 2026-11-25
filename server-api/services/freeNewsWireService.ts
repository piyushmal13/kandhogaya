/**
 * Zero-API Live Institutional News Wire Service
 * Aggregates public, non-paywalled central bank & financial RSS feeds at $0 cost,
 * normalizes articles cleanly with source attribution, and caches in Turso `market_pulse_cache`.
 */

import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getOffloadDb, getOffloadClient, ensureOffloadSchema, marketPulseCache } from "../../src/lib/db/client";

export interface WireItem {
  id: string;
  headline: string;
  summary: string;
  category: string;
  currency_exposure: string[];
  impact: "HIGH" | "MEDIUM" | "LOW";
  source_name: string;
  source_url: string;
  published_at: string;
}

const RSS_FEEDS: Array<{ url: string; source: string; category: string; currencies: string[]; impact: "HIGH" | "MEDIUM" | "LOW" }> = [
  {
    url: "https://www.federalreserve.gov/feeds/press_monetary.xml",
    source: "Federal Reserve Board",
    category: "central_bank",
    currencies: ["USD", "XAUUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.ecb.europa.eu/rss/press.html",
    source: "European Central Bank",
    category: "central_bank",
    currencies: ["EUR", "EURUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.bankofengland.co.uk/rss/news",
    source: "Bank of England",
    category: "central_bank",
    currencies: ["GBP", "GBPUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.fxstreet.com/rss/news",
    source: "FXStreet Desk",
    category: "forex",
    currencies: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.kitco.com/rss/category/commodities",
    source: "Kitco Metals",
    category: "commodities",
    currencies: ["XAUUSD", "XAGUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
    source: "CoinDesk Institutional",
    category: "crypto",
    currencies: ["BTCUSD", "ETHUSD"],
    impact: "MEDIUM",
  },
];

let memoryCache: { items: WireItem[]; fetchedAt: number } = { items: [], fetchedAt: 0 };
const CACHE_TTL_MS = 15 * 60 * 1000;

function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function parseRssItems(xml: string, meta: (typeof RSS_FEEDS)[number]): WireItem[] {
  const itemMatches = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  const results: WireItem[] = [];

  for (const block of itemMatches.slice(0, 5)) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch =
      block.match(/<link[^>]*href=["']([^"']+)["']/i) ||
      block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch =
      block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ||
      block.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
    const dateMatch =
      block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) ||
      block.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i) ||
      block.match(/<dc:date[^>]*>([\s\S]*?)<\/dc:date>/i);

    const headline = decodeEntities(titleMatch?.[1] || "");
    const rawUrl = decodeEntities(linkMatch?.[1] || "").trim();
    if (!headline || !rawUrl.startsWith("http")) continue;

    const summary = decodeEntities(descMatch?.[1] || "").slice(0, 260) || headline;
    const parsedDate = dateMatch ? new Date(decodeEntities(dateMatch[1])) : new Date();
    const published_at = Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString();

    results.push({
      id: `wire_${crypto.createHash("sha256").update(rawUrl).digest("hex").slice(0, 12)}`,
      headline,
      summary,
      category: meta.category,
      currency_exposure: meta.currencies,
      impact: meta.impact,
      source_name: meta.source,
      source_url: rawUrl,
      published_at,
    });
  }
  return results;
}

export async function getAllRssFeeds() {
  const client = getOffloadClient();
  if (!client) return RSS_FEEDS.map((f) => ({ ...f, id: f.url, custom: false }));
  try {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS admin_rss_sources (
        id TEXT PRIMARY KEY,
        url TEXT NOT NULL,
        source TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'macro',
        currencies_json TEXT NOT NULL DEFAULT '["USD"]',
        impact TEXT NOT NULL DEFAULT 'MEDIUM',
        created_at TEXT NOT NULL
      )`
    );
    const res = await client.execute(`SELECT * FROM admin_rss_sources ORDER BY created_at DESC LIMIT 40`);
    const custom = (res.rows || []).map((r: any) => ({
      id: String(r.id),
      url: String(r.url),
      source: String(r.source),
      category: String(r.category || "macro"),
      currencies: (() => {
        try { return JSON.parse(String(r.currencies_json || '["USD"]')); } catch { return ["USD"]; }
      })(),
      impact: (["HIGH", "MEDIUM", "LOW"].includes(String(r.impact)) ? String(r.impact) : "MEDIUM") as "HIGH" | "MEDIUM" | "LOW",
      custom: true,
    }));
    return [...custom, ...RSS_FEEDS.map((f) => ({ ...f, id: f.url, custom: false }))];
  } catch {
    return RSS_FEEDS.map((f) => ({ ...f, id: f.url, custom: false }));
  }
}

export async function refreshFreeNewsWire(force = false): Promise<WireItem[]> {
  if (!force && memoryCache.items.length > 0 && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return memoryCache.items;
  }

  // Check Turso cache first if within 15 mins
  if (!force) {
    try {
      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (db) {
        const rows = await db
          .select()
          .from(marketPulseCache)
          .where(eq(marketPulseCache.cacheKey, "live_rss_wire"))
          .limit(1);
        if (rows.length > 0) {
          const age = Date.now() - new Date(rows[0].updatedAt).getTime();
          if (age < CACHE_TTL_MS) {
            const parsed = JSON.parse(rows[0].payloadJson) as WireItem[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              memoryCache = { items: parsed, fetchedAt: Date.now() };
              return parsed;
            }
          }
        }
      }
    } catch {
      // Proceed to live fetch
    }
  }

  const activeFeeds = await getAllRssFeeds();
  const feedResults = await Promise.allSettled(
    activeFeeds.map(async (feed) => {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "IFXTrades-Intelligence/2.0 (+https://www.ifxtrades.com)" },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) return [];
      const xml = await res.text();
      return parseRssItems(xml, feed);
    })
  );

  const collected: WireItem[] = [];
  const seenHeadlines = new Set<string>();
  for (const r of feedResults) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      const key = item.headline.toLowerCase().slice(0, 64);
      if (seenHeadlines.has(key)) continue;
      seenHeadlines.add(key);
      collected.push(item);
    }
  }

  collected.sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());
  const top = collected.slice(0, 30);

  if (top.length > 0) {
    memoryCache = { items: top, fetchedAt: Date.now() };
    try {
      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (db) {
        await db
          .insert(marketPulseCache)
          .values({
            cacheKey: "live_rss_wire",
            payloadJson: JSON.stringify(top),
            source: "rss_aggregator",
            updatedAt: new Date().toISOString(),
          })
          .onConflictDoUpdate({
            target: marketPulseCache.cacheKey,
            set: { payloadJson: JSON.stringify(top), updatedAt: new Date().toISOString() },
          });
      }
    } catch {
      // Cache persistence is best-effort
    }
  }

  return top.length > 0 ? top : memoryCache.items;
}
