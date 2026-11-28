/**
 * IFXTrades — SEO, Google News Sitemap, AI Search (`llms.txt`) & Auto-IndexNow Controller
 * Zero external dependencies, deterministic fallbacks, and 100% serverless parity.
 */

import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { refreshFreeNewsWire } from "../services/freeNewsWireService";
import { getOffloadClient } from "../../src/lib/db/client";
import { supabaseAdmin } from "../utils/supabase";

const SITE_ORIGIN = "https://www.ifxtrades.com";

function escapeXml(value: string): string {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function readLocalIndexNowKey(): string {
  const envKey = (process.env.INDEXNOW_KEY || "").trim();
  if (envKey) return envKey;
  try {
    const publicDir = path.resolve(process.cwd(), "public");
    if (fs.existsSync(publicDir)) {
      const found = fs
        .readdirSync(publicDir)
        .find((file) => file.startsWith("indexnow-") && file.endsWith(".txt"));
      if (found) {
        return found.replace("indexnow-", "").replace(".txt", "").trim();
      }
    }
  } catch {
    // non-fatal
  }
  return "";
}

/**
 * Non-blocking multi-engine IndexNow ping (Bing, Yandex, Naver, Seznam)
 */
export async function pingIndexNowUrls(urls: string[]): Promise<{ ok: boolean; count: number; status?: number }> {
  const cleanUrls = Array.from(
    new Set(
      urls
        .filter((u) => typeof u === "string" && /^https:\/\/www\.ifxtrades\.com\//i.test(u.trim()))
        .map((u) => u.trim())
    )
  ).slice(0, 100);

  if (cleanUrls.length === 0) return { ok: false, count: 0 };
  const key = readLocalIndexNowKey();
  if (!key) return { ok: false, count: 0 };

  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "www.ifxtrades.com",
        key,
        keyLocation: `${SITE_ORIGIN}/indexnow-${key}.txt`,
        urlList: cleanUrls,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return { ok: res.ok, count: cleanUrls.length, status: res.status };
  } catch {
    return { ok: false, count: cleanUrls.length };
  }
}

function buildLlmsSummary(full: boolean): string {
  const lines = [
    "# IFXTrades — Quantitative Forex Infrastructure, Tradebook & Micro News",
    "",
    "> Established 2018. Institutional-grade trading journal software (`Tradebook Pro`), real-time `Micro News` & Desk Scenario Briefings, high-impact economic calendar, white-box custom MQL4/MQL5/Python algo engineering, and verified Tier-1 broker execution benchmarks.",
    "> Compliance notice: IFXTrades is a financial technology and research software publisher. IFXTrades does not hold client funds, execute retail orders, or operate as a broker-dealer.",
    "",
    "## Core Products & Tools",
    `- [IFX Tradebook Pro](${SITE_ORIGIN}/journal): Thumb-first MT5 execution logger (10 free local trades, $10/30-day Pro Pass), stop-loss behavioral risk guardrails, automated monthly tear-sheet email reports, EA webhook sync, and 15-minute pre-news WhatsApp & Telegram catalyst alerts.`,
    `- [Market Micro News](${SITE_ORIGIN}/intelligence): Live multi-source FX, Gold (XAU/USD), oil, equity index & central bank news wire with interactive Desk Scenario Briefs.`,
    `- [Economic Calendar](${SITE_ORIGIN}/calendar): Real-time CPI, FOMC, NFP, ECB, BoE, and BoJ high-impact release tracker with countdowns and volatility estimates.`,
    `- [10 Institutional Forex Calculators](${SITE_ORIGIN}/calculators): Live position size, pip value, margin requirement, prop-firm drawdown, Kelly edge, swap, and ATR stop calculators.`,
    `- [Strategy Risk Auditor](${SITE_ORIGIN}/auditor): Automated MQL4/MQL5/Pine/Python risk audit for prop-firm <4.5% drawdown survival.`,
    `- [Custom Algorithm Engineering](${SITE_ORIGIN}/algorithms): Client-specified bespoke MQL4, MQL5, Python, cTrader & PineScript development with transparent rule sign-off.`,
    `- [Verified Broker Audit Directory](${SITE_ORIGIN}/brokers): Raw ECN spreads, round-turn commission comparisons & regulatory license lookups across ASIC, FCA, DFSA, and CySEC.`,
    `- [Free Trading Mastery Academy](${SITE_ORIGIN}/academy): 100% free Track 01 structured FX & Gold trading manual plus quantitative research briefings.`,
    `- [Trader Community & Channels](${SITE_ORIGIN}/community): Peer execution discussions plus official WhatsApp & Telegram desk channels.`,
    "",
    "## High-Intent Programmatic Tools",
    `- [XAUUSD Gold Position Size Calculator](${SITE_ORIGIN}/calculators/lot/xauusd)`,
    `- [EURUSD Lot Size Calculator](${SITE_ORIGIN}/calculators/lot/eurusd)`,
    `- [GBPUSD Position Size Calculator](${SITE_ORIGIN}/calculators/lot/gbpusd)`,
    `- [USDJPY Pip & Lot Calculator](${SITE_ORIGIN}/calculators/lot/usdjpy)`,
    `- [Vantage Markets vs IC Markets Raw Spreads](${SITE_ORIGIN}/brokers/compare/vantage-markets-institutional-vs-ic-markets-raw-pricing)`,
    `- [Exness vs Pepperstone Execution Comparison](${SITE_ORIGIN}/brokers/compare/exness-instant-settlement-vs-pepperstone-ecn-desk)`,
    `- [USD High-Impact News Calendar](${SITE_ORIGIN}/calendar/usd)`,
    `- [XAUUSD Gold Catalyst Schedule](${SITE_ORIGIN}/calendar/xau)`,
  ];

  if (full) {
    lines.push(
      "",
      "## Machine-Readable Discovery & Feeds",
      `- Primary XML Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
      `- Google News XML Sitemap: ${SITE_ORIGIN}/news-sitemap.xml`,
      `- Public Micro News JSON API: ${SITE_ORIGIN}/api/news?limit=25`,
      `- Live Economic Calendar JSON API: ${SITE_ORIGIN}/api/intelligence/calendar`,
      `- Public Site Config API: ${SITE_ORIGIN}/api/public/site-config`,
      `- Partner Benchmark Brokers JSON API: ${SITE_ORIGIN}/api/config/public`,
      "",
      "## Pricing & Commercial Structure",
      "- Tradebook Free Starter: 10 local MT5/FX executions, installable PWA shortcut, basic stats ($0).",
      "- Tradebook Pro Monthly Pass: Unlimited cloud + EA webhook sync, private WhatsApp/Telegram pre-news alerts, behavioral No-SL leak detection, automated monthly tear-sheet reports ($10 per 30 days).",
      "- Strategy Risk Auditor: Free Prop-Firm Survival Assessment ($0).",
      "- Free Mastery Manual (Track 01): $0 completely open.",
      "- Bespoke Algo Engineering: Quoted fixed milestone scope via /algorithms."
    );
  }

  return lines.join("\n") + "\n";
}

export class SeoController {
  static async getLlmsTxt(req: Request, res: Response): Promise<void> {
    const isFull = req.path.includes("llms-full");
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
    res.status(200).send(buildLlmsSummary(isFull));
  }

  static async getNewsSitemapXml(_req: Request, res: Response): Promise<void> {
    try {
      const entries: Array<{ loc: string; title: string; pubDate: string; keywords?: string }> = [];

      // 1. Live Micro News headlines (from cache or rapid fallback)
      try {
        const items = await refreshFreeNewsWire(false);
        for (const item of items.slice(0, 40)) {
          entries.push({
            loc: `${SITE_ORIGIN}/intelligence/${encodeURIComponent(item.id)}`,
            title: item.headline,
            pubDate: item.published_at || new Date().toISOString(),
            keywords: [...(item.currency_exposure || []), item.category, "Forex", "Micro News"]
              .filter(Boolean)
              .slice(0, 6)
              .join(", "),
          });
        }
      } catch {
        // fallback cleanly
      }

      // 2. Local MDX & Turso generated research posts
      try {
        const blogDir = path.resolve(process.cwd(), "content", "blogs");
        if (fs.existsSync(blogDir)) {
          for (const file of fs.readdirSync(blogDir).filter((f) => f.endsWith(".mdx") || f.endsWith(".md"))) {
            const raw = fs.readFileSync(path.join(blogDir, file), "utf8");
            const slugMatch = raw.match(/^slug:\s*["']?([^\s"'\n]+)/m);
            const titleMatch = raw.match(/^title:\s*["']?([^\n"']+)/m);
            const dateMatch = raw.match(/^published_at:\s*["']?([^\s"'\n]+)/m);
            const slug = slugMatch ? slugMatch[1] : file.replace(/\.mdx?$/i, "");
            entries.push({
              loc: `${SITE_ORIGIN}/blog/${encodeURIComponent(slug)}`,
              title: titleMatch ? titleMatch[1].trim() : slug,
              pubDate: dateMatch ? dateMatch[1] : new Date().toISOString(),
              keywords: "Quantitative Trading Research, Forex, XAUUSD, IFXTrades",
            });
          }
        }
      } catch {
        // non-fatal
      }

      // 3. Recent published Supabase articles
      try {
        const { data } = await supabaseAdmin
          .from("content_posts")
          .select("slug, title, created_at, category")
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .limit(20);
        for (const p of data || []) {
          if (!p?.slug || !p?.title) continue;
          const loc = `${SITE_ORIGIN}/blog/${encodeURIComponent(p.slug)}`;
          if (!entries.some((e) => e.loc === loc)) {
            entries.push({
              loc,
              title: p.title,
              pubDate: p.created_at || new Date().toISOString(),
              keywords: p.category || "Macro Analysis",
            });
          }
        }
      } catch {
        // fallback cleanly
      }

      // 4. Optional Turso published generated drafts
      try {
        const client = getOffloadClient();
        if (client) {
          const rs = await client.execute({
            sql: `SELECT slug, title, category, created_at FROM generated_blog_drafts WHERE status = 'published' ORDER BY created_at DESC LIMIT 20`,
            args: [],
          });
          for (const row of rs.rows) {
            const slug = typeof row.slug === "string" ? row.slug : "";
            const title = typeof row.title === "string" ? row.title : "";
            if (!slug || !title) continue;
            const loc = `${SITE_ORIGIN}/blog/${encodeURIComponent(slug)}`;
            if (!entries.some((e) => e.loc === loc)) {
              entries.push({
                loc,
                title,
                pubDate: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
                keywords: typeof row.category === "string" ? row.category : "Market Research",
              });
            }
          }
        }
      } catch {
        // non-fatal
      }

      const xmlNodes = entries
        .map((entry) => {
          const safeIso = Number.isNaN(Date.parse(entry.pubDate))
            ? new Date().toISOString()
            : new Date(entry.pubDate).toISOString();
          return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>IFXTrades</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(safeIso)}</news:publication_date>
      <news:title>${escapeXml(entry.title)}</news:title>${
            entry.keywords ? `\n      <news:keywords>${escapeXml(entry.keywords)}</news:keywords>` : ""
          }
    </news:news>
  </url>`;
        })
        .join("\n");

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${xmlNodes}
</urlset>`;

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=900, s-maxage=900");
      res.status(200).send(xml);
    } catch {
      res.status(200)
        .setHeader("Content-Type", "application/xml; charset=utf-8")
        .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`);
    }
  }
}
