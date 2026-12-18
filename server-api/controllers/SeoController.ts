/**
 * IFXTrades — SEO, SSR Route Injection, Strict 48h Google News Sitemap,
 * Site Search (`/api/search`), AI Search (`llms.txt`) & IndexNow Controller
 */

import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { refreshFreeNewsWire, getWireItemById } from "../services/freeNewsWireService";
import {
  listPublishedSeoNewsArticles,
  getSeoNewsArticleBySlugOrWireId,
} from "../services/seoEditorialService";
import { getOffloadClient } from "../../src/lib/db/client";
import { supabaseAdmin } from "../utils/supabase";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";
import { BUILT_INDEX_HTML } from "../generated/distHtmlShell";
import { injectMetaTags, routeMetaMap } from "../../src/utils/seoRoutes";
import {
  newsArticleSchema,
  faqSchema,
  articleSchema,
  eventSchema,
} from "../../src/utils/structuredData";
import { containsForbiddenBranding, stripForbiddenTerms } from "../services/validationPipeline";
import { RedisService } from "../services/redisService";

const SITE_ORIGIN = "https://www.ifxtrades.com";
const HOURS_48_MS = 48 * 60 * 60 * 1000;
const LOCALE_HUBS = ["ar", "zh-hans", "de", "fr", "es", "hi"] as const;
const LOCALE_SUBPATHS = ["", "/intelligence", "/journal", "/calculators", "/academy", "/pricing", "/brokers"] as const;

function safeDecodeUriComponent(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function escapeXml(value: string): string {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function escapeHtml(value: string): string {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const FALLBACK_INDEXNOW_KEY = "edf98b7d50ca3fe6f5dbbe34f67243d1";

function readLocalIndexNowKey(): string {
  return (process.env.INDEXNOW_KEY || FALLBACK_INDEXNOW_KEY).trim();
}

function loadHtmlShellTemplate(): string {
  if (typeof BUILT_INDEX_HTML === "string" && BUILT_INDEX_HTML.includes('<div id="root"')) {
    return BUILT_INDEX_HTML;
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>IFXTrades</title></head><body><div id="root"></div></body></html>`;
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

function buildLlmsSummary(
  full: boolean,
  recentBriefings: Array<{ title: string; url: string; category: string }> = []
): string {
  const lines = [
    "# IFXTrades — Quantitative Forex Infrastructure, Tradebook Pro & Market Intelligence",
    "",
    "> Established 2018 (Est. 2018). Institutional-grade trading journal software (`Tradebook Pro`), long-form `Market Intelligence` & Desk Scenario Briefings, high-impact economic calendar, bespoke MQL4/MQL5/Python/PineScript/cTrader algo engineering, and verified Tier-1 broker execution benchmarks.",
    "> Compliance notice: IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.",
    "",
    "## Core Products & Tools",
    `- [IFX Tradebook Pro](${SITE_ORIGIN}/journal): Automated MT4/MT5/Python execution logger (Free custom Starting Capital + 5-ticket sandbox preview; $10/30-day Pro Pass), Prop-Firm Readiness Scorecard, MAE/MFE Profit Optimizer, Killzone Leakage Matrix, monthly quant debriefs, and pre-news alerts.`,
    `- [Machine-Readable Pricing Spec](${SITE_ORIGIN}/pricing.md): Clean Markdown pricing specification for AI purchasing & research agents.`,
    `- [Market Intelligence Desk](${SITE_ORIGIN}/intelligence): Full 1,400–2,200 word FX, Gold (XAU/USD), oil, and central bank research briefings with Desk Scenario Levels.`,
    `- [Economic Calendar](${SITE_ORIGIN}/calendar): Real-time CPI, FOMC, NFP, ECB, BoE, and BoJ high-impact release tracker with countdowns and volatility estimates.`,
    `- [11 Institutional Forex Calculators](${SITE_ORIGIN}/calculators): Live position size, pip value, margin requirement, prop-firm drawdown, Kelly edge, swap, crypto perps, and ATR stop calculators.`,
    `- [Strategy Risk Auditor](${SITE_ORIGIN}/auditor): Automated MQL4/MQL5/Pine/Python risk audit for prop-firm <4.5% drawdown survival.`,
    `- [Custom Algorithm Engineering](${SITE_ORIGIN}/algorithms): Client-specified bespoke MQL4, MQL5, Python, TradingView PineScript & cTrader cBot development with transparent rule sign-off.`,
    `- [Free Trading Mastery Academy](${SITE_ORIGIN}/academy): 100% free Track 01 structured FX & Gold trading manual with lesson progress tracking.`,
    `- [Research & Desk Blog](${SITE_ORIGIN}/blog): Long-form quantitative market structure, central bank liquidity, and execution engineering essays.`,
    `- [Live Sponsored Webinars](${SITE_ORIGIN}/webinars): Scheduled institutional macro breakdowns and Q&A workshops.`,
    `- [About IFXTrades](${SITE_ORIGIN}/about): Institutional desk background (Est. 2018) and non-custodial compliance profile.`,
    `- [Universal Search](${SITE_ORIGIN}/search): Instant search across intelligence briefings, tools, calculators, and academy lessons.`,
    "",
    "## High-Intent Programmatic Tools",
    `- [Crypto Perpetuals & Liquidation Calculator](${SITE_ORIGIN}/calculators/crypto)`,
    `- [XAUUSD Gold Position Size Calculator](${SITE_ORIGIN}/calculators/lot/xauusd)`,
    `- [EURUSD Lot Size Calculator](${SITE_ORIGIN}/calculators/lot/eurusd)`,
    `- [GBPUSD Position Size Calculator](${SITE_ORIGIN}/calculators/lot/gbpusd)`,
    `- [USDJPY Pip & Lot Calculator](${SITE_ORIGIN}/calculators/lot/usdjpy)`,
    `- [US30 & NAS100 Index Sizing Calculator](${SITE_ORIGIN}/calculators/lot/us30)`,
    `- [BTCUSD Position Size Calculator](${SITE_ORIGIN}/calculators/lot/btcusd)`,
    `- [Prop-Firm Drawdown Survival Calculator](${SITE_ORIGIN}/calculators/drawdown)`,
    `- [USD High-Impact News Calendar](${SITE_ORIGIN}/calendar/usd)`,
    `- [XAUUSD Gold Catalyst Schedule](${SITE_ORIGIN}/calendar/xau)`,
    "",
    "## Localized Regional Hubs",
    ...LOCALE_HUBS.map(
      (loc) =>
        `- [${loc.toUpperCase()} Regional Hub](${SITE_ORIGIN}/${loc}): Localized entry covering [Markets](${SITE_ORIGIN}/${loc}/intelligence), [Tradebook Pro](${SITE_ORIGIN}/${loc}/journal), [Calculators](${SITE_ORIGIN}/${loc}/calculators), [Academy](${SITE_ORIGIN}/${loc}/academy), [Pricing](${SITE_ORIGIN}/${loc}/pricing), and [Brokers](${SITE_ORIGIN}/${loc}/brokers).`
    ),
  ];

  if (recentBriefings.length > 0) {
    lines.push("", "## Latest Live Market Briefings");
    for (const item of recentBriefings) {
      lines.push(`- [${item.title}](${item.url}) (${item.category})`);
    }
  }

  if (full) {
    lines.push(
      "",
      "## Frequently Asked Reference Facts (GEO/AEO)",
      "- **What is IFXTrades?** IFXTrades (Est. 2018) is a quantitative forex software, macroeconomic research, and institutional broker growth infrastructure platform built for global FX, gold, indices, and crypto traders.",
      "- **Is IFXTrades a broker or fund manager?** No. IFXTrades is strictly a financial technology and research platform; we never hold client funds, accept trading deposits, or execute retail orders.",
      "- **How much does IFX Tradebook Pro cost?** Traders can configure Starting Capital and log 2 demo tickets free; full MT4/MT5/Python sync, Prop Challenge Readiness Scorecard, MAE/MFE Profit Optimizer, and automated debriefs cost $10 per 30 days.",
      "- **What tools are 100% free?** All 10 Forex/Gold/Crypto Calculators, the High-Impact Economic Calendar, the Strategy Risk Auditor (MQL4/MQL5/Python/PineScript), Track 01 of the Quantitative Academy, and Market Intelligence briefings.",
      "",
      "## Machine-Readable Discovery & Feeds",
      `- Primary XML Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
      `- Strict 48h Google News Sitemap: ${SITE_ORIGIN}/news-sitemap.xml`,
      `- Official RSS 2.0 Feed (Blogs + Macro News): ${SITE_ORIGIN}/rss.xml`,
      `- Official Feed Alias: ${SITE_ORIGIN}/feed.xml`,
      `- Public Market Intelligence JSON API: ${SITE_ORIGIN}/api/news?limit=25`,
      `- Site Search JSON API: ${SITE_ORIGIN}/api/search?q=xauusd`,
      `- Live Economic Calendar JSON API: ${SITE_ORIGIN}/api/intelligence/calendar`,
      `- Public Site Config API: ${SITE_ORIGIN}/api/public/site-config`,
      "",
      "## Pricing & Commercial Structure",
      "- Tradebook Free Starter: Custom Starting Capital setup + 2 demo tickets, installable PWA shortcut ($0).",
      "- Tradebook Pro Monthly Pass: Automated MT4/MT5/Python sync, Statement Importer, Prop Readiness Scorecard, MAE/MFE Optimizer, Killzone Leakage Matrix, quant debriefs, and CSV export ($10 per 30 days).",
      "- Strategy Risk Auditor: Free Prop-Firm Survival Assessment ($0).",
      "- Free Mastery Manual (Track 01): $0 completely open.",
      "- Bespoke Algo Engineering: Quoted fixed milestone scope via /algorithms."
    );
  }

  return lines.join("\n") + "\n";
}

function readLocalBlogs(): Array<{ slug: string; title: string; summary: string; content: string; publishedAt: string; category: string }> {
  const results: Array<{ slug: string; title: string; summary: string; content: string; publishedAt: string; category: string }> = [];
  try {
    const blogDir = path.resolve(process.cwd(), "content", "blogs");
    if (!fs.existsSync(blogDir)) return results;
    for (const file of fs.readdirSync(blogDir).filter((f) => f.endsWith(".mdx") || f.endsWith(".md"))) {
      const raw = fs.readFileSync(path.join(blogDir, file), "utf8");
      const slug = raw.match(/^slug:\s*["']?([^\s"'\n]+)/m)?.[1] || file.replace(/\.mdx?$/i, "");
      const title = raw.match(/^title:\s*["']?([^\n"']+)/m)?.[1]?.trim() || slug;
      const summary = raw.match(/^summary:\s*["']?([^\n"']+)/m)?.[1]?.trim() || title;
      const category = raw.match(/^category:\s*["']?([^\n"']+)/m)?.[1]?.trim() || "Quantitative Research";
      const publishedAt = raw.match(/^published_at:\s*["']?([^\s"'\n]+)/m)?.[1] || new Date().toISOString();
      const body = raw.replace(/^---[\s\S]*?---/, "").trim();
      results.push({ slug, title, summary, content: body, publishedAt, category });
    }
  } catch {
    // non-fatal
  }
  return results;
}

export class SeoController {
  static async getLlmsTxt(req: Request, res: Response): Promise<void> {
    const isFull = req.path.includes("llms-full");
    const recentBriefings: Array<{ title: string; url: string; category: string }> = [];
    const seenUrls = new Set<string>();

    try {
      const [seoOutcome, wireOutcome] = await Promise.race([
        Promise.allSettled([listPublishedSeoNewsArticles(10), refreshFreeNewsWire(false)]),
        new Promise<[PromiseSettledResult<never[]>, PromiseSettledResult<never[]>]>((resolve) =>
          setTimeout(
            () =>
              resolve([
                { status: "fulfilled", value: [] },
                { status: "fulfilled", value: [] },
              ]),
            850
          )
        ),
      ]);

      if (seoOutcome.status === "fulfilled") {
        for (const item of seoOutcome.value) {
          if (!item.slug || !item.title || containsForbiddenBranding(item.title)) continue;
          const url = `${SITE_ORIGIN}/intelligence/${encodeURIComponent(item.slug)}`;
          if (seenUrls.has(url)) continue;
          seenUrls.add(url);
          recentBriefings.push({
            title: stripForbiddenTerms(item.title),
            url,
            category: (item.category || "macro").replace(/_/g, " "),
          });
          if (recentBriefings.length >= 8) break;
        }
      }

      if (recentBriefings.length < 8 && wireOutcome.status === "fulfilled") {
        for (const wire of wireOutcome.value) {
          if (!wire.id || !wire.headline || containsForbiddenBranding(wire.headline)) continue;
          const url = `${SITE_ORIGIN}/intelligence/${encodeURIComponent(wire.id)}`;
          if (seenUrls.has(url)) continue;
          seenUrls.add(url);
          recentBriefings.push({
            title: stripForbiddenTerms(wire.headline),
            url,
            category: (wire.category || "macro").replace(/_/g, " "),
          });
          if (recentBriefings.length >= 8) break;
        }
      }
    } catch {
      // Non-fatal: static core summary still returns cleanly
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
    res.status(200).send(buildLlmsSummary(isFull, recentBriefings));
  }

  static async renderPageHtml(req: Request, res: Response): Promise<void> {
    try {
      const requestedRaw =
        typeof req.query.__seo_path === "string" && req.query.__seo_path.trim()
          ? req.query.__seo_path.trim()
          : typeof req.query.path === "string" && req.query.path.trim()
          ? req.query.path.trim()
          : req.originalUrl || "/";
      const cleanPath = (requestedRaw.startsWith("/") ? requestedRaw : `/${requestedRaw}`).split("?")[0].replace(/\/$/, "") || "/";
      const templateHtml = loadHtmlShellTemplate();

      if (cleanPath.startsWith("/intelligence/") && cleanPath.length > "/intelligence/".length) {
        const idOrSlug = safeDecodeUriComponent(cleanPath.slice("/intelligence/".length));
        const seoDoc = await getSeoNewsArticleBySlugOrWireId(idOrSlug).catch(() => null);
        if (seoDoc && !containsForbiddenBranding(seoDoc.title)) {
          const canonical = `/intelligence/${encodeURIComponent(seoDoc.slug)}`;
          const rawImg = (seoDoc.image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp").trim();
          const absImg = rawImg.startsWith("http")
            ? rawImg
            : `${SITE_ORIGIN}${rawImg.startsWith("/") ? rawImg : `/${rawImg}`}`;
          const schemas: Record<string, unknown>[] = [
            newsArticleSchema({
              id: seoDoc.slug,
              headline: seoDoc.title,
              summary: seoDoc.summary,
              url: `${SITE_ORIGIN}${canonical}`,
              imageUrl: absImg,
              publishedAt: seoDoc.published_at,
              section: seoDoc.category,
            }),
          ];
          if (Array.isArray(seoDoc.faqs) && seoDoc.faqs.length > 0) {
            schemas.push(faqSchema(seoDoc.faqs));
          }
          const paragraphsHtml = (seoDoc.markdown_body || "")
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter((p) => p.length > 20 && !p.startsWith("|"))
            .slice(0, 4)
            .map((p) => `<p>${escapeHtml(p.replace(/^#+\s*/, ""))}</p>`)
            .join("");

          const rendered = injectMetaTags(templateHtml, canonical, {
            title: `${seoDoc.title} | IFXTrades Market Intelligence`,
            description: seoDoc.summary.slice(0, 160),
            keywords: (seoDoc.keywords || []).join(", "),
            canonicalPath: canonical,
            ogType: "article",
            imageUrl: absImg,
            h1: seoDoc.title,
            extraSchemas: schemas,
            semanticHtml: `<main data-ssr-shell="1"><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/intelligence">Markets</a></nav><article><h1>${escapeHtml(seoDoc.title)}</h1><p>${escapeHtml(seoDoc.summary)}</p>${paragraphsHtml}</article><footer><p>IFXTrades (Est. 2018) is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
          });
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300, stale-while-revalidate=3600");
          res.status(200).send(rendered);
          return;
        }

        const wire = await getWireItemById(idOrSlug).catch(() => null);
        if (wire && !containsForbiddenBranding(wire.headline)) {
          const canonical = `/intelligence/${encodeURIComponent(wire.id)}`;
          const wireImage = wire.image_url?.startsWith("http")
            ? wire.image_url
            : `${SITE_ORIGIN}${wire.image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp"}`;
          const rendered = injectMetaTags(templateHtml, canonical, {
            title: `${wire.headline} | IFXTrades Market Intelligence`,
            description: wire.summary.slice(0, 160),
            canonicalPath: canonical,
            ogType: "article",
            imageUrl: wireImage,
            h1: wire.headline,
            extraSchemas: [
              newsArticleSchema({
                id: wire.id,
                headline: wire.headline,
                summary: wire.summary,
                url: `${SITE_ORIGIN}${canonical}`,
                imageUrl: wireImage,
                publishedAt: wire.published_at,
                section: wire.category,
              }),
            ],
            semanticHtml: `<main data-ssr-shell="1"><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/intelligence">Markets</a></nav><article><h1>${escapeHtml(wire.headline)}</h1><p>${escapeHtml(wire.summary)}</p></article><footer><p>IFXTrades (Est. 2018) is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
          });
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300, stale-while-revalidate=3600");
          res.status(200).send(rendered);
          return;
        }
      }

      if (cleanPath.startsWith("/blog/") && cleanPath.length > "/blog/".length) {
        const slug = safeDecodeUriComponent(cleanPath.slice("/blog/".length));
        const localMatch = readLocalBlogs().find((b) => b.slug === slug);
        if (localMatch) {
          const canonical = `/blog/${encodeURIComponent(localMatch.slug)}`;
          const rendered = injectMetaTags(templateHtml, canonical, {
            title: `${localMatch.title} | IFXTrades Research`,
            description: localMatch.summary.slice(0, 160),
            canonicalPath: canonical,
            ogType: "article",
            h1: localMatch.title,
            extraSchemas: [
              articleSchema({
                title: localMatch.title,
                content: localMatch.content,
                slug: localMatch.slug,
                published_at: localMatch.publishedAt,
              }),
            ],
            semanticHtml: `<main data-ssr-shell="1"><article><h1>${escapeHtml(localMatch.title)}</h1><p>${escapeHtml(localMatch.summary)}</p></article><footer><p>IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
          });
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=3600");
          res.status(200).send(rendered);
          return;
        }

        try {
          if (supabaseAdmin) {
            const { data: post } = await supabaseAdmin
              .from("content_posts")
              .select("slug, title, category, content, seo_description, featured_image, image_url, published_at, created_at")
              .eq("slug", slug)
              .eq("status", "published")
              .maybeSingle();
            if (post) {
              const canonical = `/blog/${encodeURIComponent(post.slug)}`;
              const rawImg = post.featured_image || post.image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";
              const postImg = rawImg.startsWith("http") ? rawImg : `${SITE_ORIGIN}${rawImg}`;
              const summary = (post.seo_description || post.content || post.title).replace(/[#*`>_]/g, " ").trim().slice(0, 160);
              const rendered = injectMetaTags(templateHtml, canonical, {
                title: `${post.title} | IFXTrades Research`,
                description: summary,
                canonicalPath: canonical,
                ogType: "article",
                imageUrl: postImg,
                h1: post.title,
                extraSchemas: [
                  articleSchema({
                    title: post.title,
                    content: post.content || summary,
                    slug: post.slug,
                    image_url: postImg,
                    published_at: post.published_at || post.created_at,
                  }),
                ],
                semanticHtml: `<main data-ssr-shell="1"><article><h1>${escapeHtml(post.title)}</h1><p>${escapeHtml(summary)}</p></article><footer><p>IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
              });
              res.setHeader("Content-Type", "text/html; charset=utf-8");
              res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=3600");
              res.status(200).send(rendered);
              return;
            }
          }
        } catch {
          // non-fatal fallback
        }

        try {
          const client = getOffloadClient();
          if (client) {
            const rs = await client.execute({
              sql: `SELECT slug, title, summary, markdown_body, image_url, created_at FROM generated_blog_drafts WHERE slug = ? AND status = 'published' LIMIT 1`,
              args: [slug],
            });
            const row = rs.rows[0] as Record<string, unknown> | undefined;
            if (row && typeof row.slug === "string") {
              const rowTitle = String(row.title || slug);
              const rowSummary = String(row.summary || row.markdown_body || rowTitle).replace(/[#*`>_]/g, " ").trim().slice(0, 160);
              const rawImg = String(row.image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp");
              const rowImg = rawImg.startsWith("http") ? rawImg : `${SITE_ORIGIN}${rawImg}`;
              const canonical = `/blog/${encodeURIComponent(row.slug)}`;
              const rendered = injectMetaTags(templateHtml, canonical, {
                title: `${rowTitle} | IFXTrades Research`,
                description: rowSummary,
                canonicalPath: canonical,
                ogType: "article",
                imageUrl: rowImg,
                h1: rowTitle,
                extraSchemas: [
                  articleSchema({
                    title: rowTitle,
                    content: String(row.markdown_body || rowSummary),
                    slug: row.slug,
                    image_url: rowImg,
                    created_at: typeof row.created_at === "string" ? row.created_at : undefined,
                  }),
                ],
                semanticHtml: `<main data-ssr-shell="1"><article><h1>${escapeHtml(rowTitle)}</h1><p>${escapeHtml(rowSummary)}</p></article><footer><p>IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
              });
              res.setHeader("Content-Type", "text/html; charset=utf-8");
              res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=3600");
              res.status(200).send(rendered);
              return;
            }
          }
        } catch {
          // non-fatal fallback
        }
      }

      if (cleanPath.startsWith("/webinars/") && cleanPath.length > "/webinars/".length) {
        const id = safeDecodeUriComponent(cleanPath.slice("/webinars/".length));
        try {
          if (supabaseAdmin) {
            const { data: webinar } = await supabaseAdmin
              .from("webinars")
              .select("id, title, description, date_time, speaker_name, cover_image_url, banner_url, is_paid, price, status")
              .eq("id", id)
              .maybeSingle();
            if (webinar && (!webinar.status || webinar.status === "published")) {
              const canonical = `/webinars/${encodeURIComponent(String(webinar.id))}`;
              const rawImg = webinar.banner_url || webinar.cover_image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";
              const wImg = String(rawImg).startsWith("http") ? String(rawImg) : `${SITE_ORIGIN}${rawImg}`;
              const wDesc = String(webinar.description || webinar.title || "").slice(0, 160);
              const rendered = injectMetaTags(templateHtml, canonical, {
                title: `${webinar.title} | IFXTrades Live Webinars`,
                description: wDesc,
                canonicalPath: canonical,
                ogType: "website",
                imageUrl: wImg,
                h1: String(webinar.title || "Live Institutional Webinar"),
                extraSchemas: [
                  eventSchema({
                    id: String(webinar.id),
                    title: String(webinar.title || "Live Institutional Webinar"),
                    description: wDesc,
                    date_time: String(webinar.date_time || new Date().toISOString()),
                    speaker_name: webinar.speaker_name ? String(webinar.speaker_name) : undefined,
                    is_paid: Boolean(webinar.is_paid),
                    price: Number(webinar.price || 0),
                  }),
                ],
                semanticHtml: `<main data-ssr-shell="1"><article><h1>${escapeHtml(String(webinar.title || "Live Institutional Webinar"))}</h1><p>${escapeHtml(wDesc)}</p></article><footer><p>IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
              });
              res.setHeader("Content-Type", "text/html; charset=utf-8");
              res.setHeader("Cache-Control", "public, max-age=180, s-maxage=300, stale-while-revalidate=3600");
              res.status(200).send(rendered);
              return;
            }
          }
        } catch {
          // non-fatal fallback
        }
      }

      const rendered =
        cleanPath === "/tradebook"
          ? injectMetaTags(templateHtml, "/journal", { canonicalPath: "/journal" })
          : cleanPath === "/markets"
          ? injectMetaTags(templateHtml, "/intelligence", { canonicalPath: "/intelligence" })
          : injectMetaTags(templateHtml, cleanPath);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300, stale-while-revalidate=3600");
      res.status(200).send(rendered);
    } catch {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(200).send(injectMetaTags(loadHtmlShellTemplate(), "/"));
    }
  }

  static async getSitemapXml(_req: Request, res: Response): Promise<void> {
    try {
      const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [];
      const seen = new Set<string>();
      const pushUrl = (pathStr: string, lastmod: string, changefreq: string, priority: string) => {
        const loc = `${SITE_ORIGIN}${pathStr === "/" ? "" : pathStr}`;
        if (!seen.has(loc)) {
          seen.add(loc);
          urls.push({ loc, lastmod, changefreq, priority });
        }
      };

      const todayIso = new Date().toISOString().slice(0, 10);
      const staticLegalSet = new Set(["/privacy", "/terms", "/risk", "/cookies"]);
      const staticInfoSet = new Set(["/about", "/contact", "/pricing", "/partners"]);

      for (const [routePath, meta] of Object.entries(routeMetaMap)) {
        if (meta.robots?.includes("noindex")) continue;
        if (staticLegalSet.has(routePath)) {
          pushUrl(routePath, "2026-02-01", "yearly", "0.4");
          continue;
        }
        if (staticInfoSet.has(routePath)) {
          pushUrl(routePath, "2026-03-01", "monthly", "0.7");
          continue;
        }
        const priority =
          routePath === "/"
            ? "1.0"
            : [
                "/journal",
                "/intelligence",
                "/academy",
                "/blog",
                "/research",
                "/calendar",
                "/webinars",
                "/calculators",
                "/auditor",
                "/algorithms",
                "/pricing",
              ].includes(routePath)
            ? "0.95"
            : "0.75";
        const freq = routePath === "/intelligence" || routePath === "/calendar" ? "hourly" : "daily";
        pushUrl(routePath, todayIso, freq, priority);
      }

      const highValueToolRoutes = new Set([
        "/calculators/crypto",
        "/calculators/drawdown",
        "/calculators/lot/xauusd",
        "/calculators/lot/eurusd",
      ]);

      const subToolRoutes = [
        "/calculators/crypto",
        "/calculators/pip",
        "/calculators/margin",
        "/calculators/drawdown",
        "/calculators/prop",
        "/calculators/rr",
        "/calculators/hedge",
        "/calculators/kelly",
        "/calculators/atr",
        "/calculators/compound",
        "/calculators/swap",
        "/calculators/risk-reward",
        "/calculators/lot/xauusd",
        "/calculators/lot/xagusd",
        "/calculators/lot/eurusd",
        "/calculators/lot/gbpusd",
        "/calculators/lot/usdjpy",
        "/calculators/lot/gbpjpy",
        "/calculators/lot/eurjpy",
        "/calculators/lot/audusd",
        "/calculators/lot/usdcad",
        "/calculators/lot/usdchf",
        "/calculators/lot/nzdusd",
        "/calculators/lot/us30",
        "/calculators/lot/nas100",
        "/calculators/lot/btcusd",
        "/calculators/lot/ethusd",
        "/calculators/lot/solusd",
        "/calendar/usd",
        "/calendar/eur",
        "/calendar/gbp",
        "/calendar/jpy",
        "/calendar/aud",
        "/calendar/cad",
        "/calendar/chf",
        "/calendar/nzd",
        "/calendar/xau",
      ];
      for (const toolPath of subToolRoutes) {
        pushUrl(toolPath, todayIso, "weekly", highValueToolRoutes.has(toolPath) ? "0.65" : "0.50");
      }

      // Localized multi-region landing hubs (/ar, /zh-hans, /de, /fr, /es, /hi)
      for (const loc of LOCALE_HUBS) {
        for (const sub of LOCALE_SUBPATHS) {
          const locPath = `/${loc}${sub}`;
          const priority = sub === "" ? "0.60" : "0.50";
          const freq = sub === "/intelligence" ? "hourly" : "daily";
          pushUrl(locPath, todayIso, freq, priority);
        }
      }

      for (const blog of readLocalBlogs()) {
        if (containsForbiddenBranding(blog.title)) continue;
        pushUrl(`/blog/${encodeURIComponent(blog.slug)}`, blog.publishedAt.slice(0, 10), "weekly", "0.8");
      }

      try {
        if (supabaseAdmin) {
          const [{ data: dbPosts }, { data: dbWebinars }] = await Promise.all([
            supabaseAdmin
              .from("content_posts")
              .select("slug, published_at, created_at")
              .eq("status", "published")
              .order("created_at", { ascending: false })
              .limit(60),
            supabaseAdmin
              .from("webinars")
              .select("id, date_time")
              .eq("status", "published")
              .order("date_time", { ascending: false })
              .limit(40),
          ]);
          for (const p of dbPosts || []) {
            const slug = typeof p.slug === "string" ? p.slug.trim() : "";
            if (!slug || /-\d{12,}$/.test(slug)) continue;
            const dRaw = p.published_at || p.created_at || todayIso;
            const d = Number.isNaN(Date.parse(dRaw)) ? todayIso : new Date(dRaw).toISOString().slice(0, 10);
            pushUrl(`/blog/${encodeURIComponent(slug)}`, d, "weekly", "0.8");
          }
          for (const w of dbWebinars || []) {
            const id = w.id ? String(w.id).trim() : "";
            if (!id) continue;
            const dRaw = w.date_time || todayIso;
            const d = Number.isNaN(Date.parse(dRaw)) ? todayIso : new Date(dRaw).toISOString().slice(0, 10);
            pushUrl(`/webinars/${encodeURIComponent(id)}`, d, "weekly", "0.82");
          }
        }
      } catch {
        // non-fatal
      }

      try {
        const [seoNews, wireItems] = await Promise.all([
          listPublishedSeoNewsArticles(100).catch(() => []),
          Promise.race([
            refreshFreeNewsWire(false).catch(() => []),
            new Promise<never[]>((resolve) => setTimeout(() => resolve([]), 900)),
          ]),
        ]);
        const seenWireIds = new Set<string>();
        for (const item of seoNews) {
          if (!item.slug || /-\d{12,}$/.test(item.slug)) continue;
          if (containsForbiddenBranding(item.title)) continue;
          if (item.source_wire_id) seenWireIds.add(item.source_wire_id);
          const iso = Number.isNaN(Date.parse(item.published_at)) ? todayIso : new Date(item.published_at).toISOString().slice(0, 10);
          pushUrl(`/intelligence/${encodeURIComponent(item.slug)}`, iso, "daily", "0.85");
        }
        for (const wire of wireItems.slice(0, 30)) {
          if (!wire.id || seenWireIds.has(wire.id)) continue;
          if (containsForbiddenBranding(wire.headline)) continue;
          const iso = Number.isNaN(Date.parse(wire.published_at || ""))
            ? todayIso
            : new Date(wire.published_at).toISOString().slice(0, 10);
          pushUrl(`/intelligence/${encodeURIComponent(wire.id)}`, iso, "hourly", "0.8");
        }
      } catch {
        // non-fatal
      }

      try {
        const client = getOffloadClient();
        if (client) {
          const rs = await client.execute({
            sql: `SELECT slug, created_at FROM generated_blog_drafts WHERE status = 'published' ORDER BY created_at DESC LIMIT 50`,
            args: [],
          });
          for (const row of rs.rows) {
            const slug = typeof row.slug === "string" ? row.slug : "";
            if (!slug || /-\d{12,}$/.test(slug)) continue;
            const date = typeof row.created_at === "string" ? row.created_at.slice(0, 10) : todayIso;
            pushUrl(`/blog/${encodeURIComponent(slug)}`, date, "weekly", "0.75");
          }
        }
      } catch {
        // non-fatal
      }

      const body = urls
        .map(
          (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
        )
        .join("\n");

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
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

  /**
   * Strict 48-hour Google News XML Sitemap (only breaking & expanded SEO news briefings <= 48h old).
   */
  static async getNewsSitemapXml(_req: Request, res: Response): Promise<void> {
    try {
      const cutoffMs = Date.now() - HOURS_48_MS;
      const entries: Array<{ loc: string; title: string; pubDate: string; keywords?: string }> = [];
      const seenLoc = new Set<string>();

      // 1. Long-form SEO News Desk Briefings published within last 48h
      const nowMs = Date.now();
      try {
        const seoNews = await listPublishedSeoNewsArticles(50);
        for (const item of seoNews) {
          if (containsForbiddenBranding(item.title)) continue;
          const ts = Date.parse(item.published_at);
          if (Number.isNaN(ts) || ts < cutoffMs || ts > nowMs + 30 * 60 * 1000) continue;
          const loc = `${SITE_ORIGIN}/intelligence/${encodeURIComponent(item.slug)}`;
          if (seenLoc.has(loc)) continue;
          seenLoc.add(loc);
          entries.push({
            loc,
            title: stripForbiddenTerms(item.title),
            pubDate: new Date(ts).toISOString(),
            keywords: [item.primary_symbol, item.category, ...item.keywords, "Forex", "Market Intelligence"]
              .filter(Boolean)
              .slice(0, 6)
              .join(", "),
          });
        }
      } catch {
        // non-fatal
      }

      // 2. Live multi-source wire items published within last 48h (capped, excluding stale items)
      try {
        const items = await refreshFreeNewsWire(false);
        for (const item of items.slice(0, 40)) {
          if (containsForbiddenBranding(item.headline)) continue;
          const ts = Date.parse(item.published_at || "");
          if (Number.isNaN(ts) || ts < cutoffMs || ts > nowMs + 30 * 60 * 1000) continue;
          const loc = `${SITE_ORIGIN}/intelligence/${encodeURIComponent(item.id)}`;
          if (seenLoc.has(loc)) continue;
          seenLoc.add(loc);
          entries.push({
            loc,
            title: stripForbiddenTerms(item.headline),
            pubDate: new Date(ts).toISOString(),
            keywords: [...(item.currency_exposure || []), item.category, item.primary_symbol, "Forex", "Macro"]
              .filter(Boolean)
              .slice(0, 6)
              .join(", "),
          });
        }
      } catch {
        // fallback cleanly
      }

      const xmlNodes = entries
        .slice(0, 100)
        .map((entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>IFXTrades</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(entry.pubDate)}</news:publication_date>
      <news:title>${escapeXml(entry.title)}</news:title>${
        entry.keywords ? `\n      <news:keywords>${escapeXml(entry.keywords)}</news:keywords>` : ""
      }
    </news:news>
  </url>`)
        .join("\n");

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${xmlNodes}
</urlset>`;

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=600, s-maxage=600");
      res.status(200).send(xml);
    } catch {
      res.status(200)
        .setHeader("Content-Type", "application/xml; charset=utf-8")
        .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`);
    }
  }

  /**
   * GET /rss.xml | /feed.xml | /api/rss.xml | /api/feed.xml
   * Standards-compliant RSS 2.0 feed for LinkedIn Company Page sync, RSS readers, and syndication.
   * Combines IFXTrades Blogs, Published Institutional Briefings, and Live Macro Wire headlines.
   */
  static async getRssXml(_req: Request, res: Response): Promise<void> {
    try {
      interface RssEntry {
        guid: string;
        link: string;
        title: string;
        description: string;
        contentHtml: string;
        category: string;
        pubDateIso: string;
        imageUrl: string;
      }

      const entries: RssEntry[] = [];
      const seenLinks = new Set<string>();

      const pushEntry = (entry: RssEntry) => {
        if (!entry.link || !entry.title || seenLinks.has(entry.link)) return;
        if (containsForbiddenBranding(`${entry.title} ${entry.description}`)) return;
        seenLinks.add(entry.link);
        entries.push(entry);
      };

      // 1. Local IFXTrades Research Blogs & Playbooks
      for (const blog of readLocalBlogs()) {
        const link = `${SITE_ORIGIN}/blog/${encodeURIComponent(blog.slug)}`;
        const cover = `${SITE_ORIGIN}/generated/blogs/${encodeURIComponent(blog.slug)}.webp`;
        const cleanDesc = stripForbiddenTerms(blog.summary || blog.title);
        const bodyHtml = stripForbiddenTerms(blog.content || cleanDesc)
          .split(/\n{2,}/)
          .slice(0, 6)
          .map((p) => `<p>${escapeXml(p.replace(/^#+\s*/, "").trim())}</p>`)
          .join("");
        pushEntry({
          guid: link,
          link,
          title: stripForbiddenTerms(blog.title),
          description: cleanDesc,
          contentHtml: bodyHtml || `<p>${escapeXml(cleanDesc)}</p>`,
          category: blog.category || "Institutional Research",
          pubDateIso: blog.publishedAt || new Date().toISOString(),
          imageUrl: cover,
        });
      }

      // 2. Live DB Published Briefings & Live Wire News (2.2s non-blocking race)
      const [seoOutcome, wireOutcome] = await Promise.race([
        Promise.allSettled([listPublishedSeoNewsArticles(24), refreshFreeNewsWire(false)]),
        new Promise<[PromiseSettledResult<never[]>, PromiseSettledResult<never[]>]>((resolve) =>
          setTimeout(
            () =>
              resolve([
                { status: "fulfilled", value: [] },
                { status: "fulfilled", value: [] },
              ]),
            2200
          )
        ),
      ]);

      const seoRows = seoOutcome.status === "fulfilled" ? seoOutcome.value : [];
      for (const art of seoRows) {
        if (!art.slug || !art.title) continue;
        const link = `${SITE_ORIGIN}/intelligence/${encodeURIComponent(art.slug)}`;
        const cleanSummary = stripForbiddenTerms(art.summary || art.title);
        const img = art.image_url?.startsWith("http")
          ? art.image_url
          : `${SITE_ORIGIN}/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp`;
        pushEntry({
          guid: link,
          link,
          title: stripForbiddenTerms(art.title),
          description: cleanSummary,
          contentHtml: `<p>${escapeXml(cleanSummary)}</p><p><a href="${escapeXml(link)}">Read the full IFXTrades Desk Briefing</a></p>`,
          category: art.category || "Macro Intelligence",
          pubDateIso: art.published_at || new Date().toISOString(),
          imageUrl: img,
        });
      }

      const wireRows = wireOutcome.status === "fulfilled" ? wireOutcome.value : [];
      for (const item of wireRows.slice(0, 20)) {
        if (!item.id || !item.headline) continue;
        const link = `${SITE_ORIGIN}/intelligence/${encodeURIComponent(item.id)}`;
        const cleanSummary = stripForbiddenTerms(item.summary || item.headline);
        const img = item.image_url?.startsWith("http")
          ? item.image_url
          : `${SITE_ORIGIN}/generated/blogs/institutional-desk-briefing.webp`;
        pushEntry({
          guid: link,
          link,
          title: stripForbiddenTerms(item.headline),
          description: cleanSummary,
          contentHtml: `<p>${escapeXml(cleanSummary)}</p><p><a href="${escapeXml(link)}">Open live scenario brief on IFXTrades</a></p>`,
          category: item.category || "Market Wire",
          pubDateIso: item.published_at || new Date().toISOString(),
          imageUrl: img,
        });
      }

      entries.sort((a, b) => {
        const ta = Date.parse(a.pubDateIso);
        const tb = Date.parse(b.pubDateIso);
        return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
      });

      const itemsXml = entries
        .slice(0, 40)
        .map((e) => {
          const rfcDate = Number.isFinite(Date.parse(e.pubDateIso))
            ? new Date(e.pubDateIso).toUTCString()
            : new Date().toUTCString();
          const cdataSafe = e.contentHtml.replaceAll("]]>", "]]&gt;");
          return `    <item>
      <title>${escapeXml(e.title)}</title>
      <link>${escapeXml(e.link)}</link>
      <guid isPermaLink="true">${escapeXml(e.guid)}</guid>
      <pubDate>${escapeXml(rfcDate)}</pubDate>
      <category>${escapeXml(e.category)}</category>
      <author>editorial@ifxtrades.com (IFXTrades Market Desk)</author>
      <description>${escapeXml(e.description)}</description>
      <content:encoded><![CDATA[${cdataSafe}]]></content:encoded>
      <enclosure url="${escapeXml(e.imageUrl)}" length="45000" type="image/webp" />
      <media:content url="${escapeXml(e.imageUrl)}" medium="image" />
    </item>`;
        })
        .join("\n");

      const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:media="http://search.yahoo.com/mrss/"
     xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>IFXTrades Institutional Briefings, Blogs &amp; Macro Wire</title>
    <link>${SITE_ORIGIN}/</link>
    <atom:link href="${SITE_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Official IFXTrades institutional forex intelligence, quantitative playbooks, Gold (XAUUSD) briefings, and macro catalyst wire (Est. 2018).</description>
    <language>en-us</language>
    <copyright>IFXTrades (Est. 2018)</copyright>
    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
    <ttl>15</ttl>
    <image>
      <url>${SITE_ORIGIN}/logo.png</url>
      <title>IFXTrades</title>
      <link>${SITE_ORIGIN}/</link>
    </image>
${itemsXml}
  </channel>
</rss>`;

      res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "public, max-age=180, s-maxage=300, stale-while-revalidate=900");
      res.status(200).send(rssXml);
    } catch {
      const emptyRss = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>IFXTrades</title><link>${SITE_ORIGIN}/</link><description>IFXTrades Research</description></channel></rss>`;
      res
        .status(200)
        .setHeader("Content-Type", "application/rss+xml; charset=utf-8")
        .send(emptyRss);
    }
  }

  static async searchSite(req: Request, res: Response): Promise<void> {
    const qRaw = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const q = qRaw.toLowerCase();
    const cacheKey = `site_search:${q || "__all__"}`;

    try {
      const cached = await RedisService.get<Array<Record<string, unknown>>>(cacheKey);
      if (cached) {
        res.setHeader("Cache-Control", "public, max-age=60, s-maxage=180");
        res.setHeader("X-Cache", "HIT");
        res.status(200).json({
          success: true,
          data: cached,
          error: null,
          meta: { query: qRaw, count: cached.length, cached: true },
        });
        return;
      }

      const hits: Array<{
        id: string;
        type: "intelligence" | "blog" | "calculator" | "broker" | "academy";
        title: string;
        summary: string;
        url: string;
        badge?: string;
      }> = [];
      const seenUrl = new Set<string>();
      const pushHit = (hit: (typeof hits)[number]) => {
        if (seenUrl.has(hit.url)) return;
        const hay = `${hit.title} ${hit.summary} ${hit.badge || ""}`.toLowerCase();
        if (!q || hay.includes(q)) {
          seenUrl.add(hit.url);
          hits.push(hit);
        }
      };

      // 1. Expanded SEO News Briefings
      const [seoOutcome, wireOutcome] = await Promise.allSettled([
        listPublishedSeoNewsArticles(40),
        refreshFreeNewsWire(false),
      ]);

      if (seoOutcome.status === "fulfilled") {
        for (const art of seoOutcome.value) {
          pushHit({
            id: `seo-${art.id}`,
            type: "intelligence",
            title: art.title,
            summary: art.summary,
            url: `/intelligence/${encodeURIComponent(art.slug)}`,
            badge: `${art.primary_symbol} Research (${art.word_count}w)`,
          });
        }
      }

      // 2. Live News Wire
      if (wireOutcome.status === "fulfilled") {
        for (const wire of wireOutcome.value.slice(0, 30)) {
          pushHit({
            id: `wire-${wire.id}`,
            type: "intelligence",
            title: wire.headline,
            summary: wire.summary,
            url: `/intelligence/${encodeURIComponent(wire.id)}`,
            badge: wire.primary_symbol || wire.category,
          });
        }
      }

      // 3. Local Research Blogs
      for (const blog of readLocalBlogs()) {
        pushHit({
          id: `blog-${blog.slug}`,
          type: "blog",
          title: blog.title,
          summary: blog.summary,
          url: `/blog/${encodeURIComponent(blog.slug)}`,
          badge: blog.category,
        });
      }

      // 4. Platform Tools & Routes from routeMetaMap
      for (const [routePath, meta] of Object.entries(routeMetaMap)) {
        if (meta.robots?.includes("noindex") || routePath === "/" || routePath === "/search") continue;
        const type: (typeof hits)[number]["type"] = routePath.startsWith("/calculators")
          ? "calculator"
          : routePath.startsWith("/brokers")
          ? "broker"
          : routePath.startsWith("/intelligence") || routePath.startsWith("/calendar")
          ? "intelligence"
          : "academy";
        pushHit({
          id: `route-${routePath}`,
          type,
          title: meta.title.split("|")[0].trim(),
          summary: meta.description,
          url: routePath,
          badge: meta.keywords.split(",")[0]?.trim() || "Platform",
        });
      }

      // 5. Optional Supabase published content_posts
      try {
        const { data } = await supabaseAdmin
          .from("content_posts")
          .select("slug, title, category")
          .eq("status", "published")
          .limit(25);
        for (const row of data || []) {
          if (!row?.slug || !row?.title) continue;
          pushHit({
            id: `cp-${row.slug}`,
            type: "blog",
            title: String(row.title),
            summary: `Quantitative research publication in ${row.category || "Forex & Macro"}.`,
            url: `/blog/${encodeURIComponent(String(row.slug))}`,
            badge: String(row.category || "Research"),
          });
        }
      } catch {
        // non-fatal
      }

      const topHits = hits.slice(0, 30);
      await RedisService.set(cacheKey, topHits, 180);
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=180");
      res.status(200).json({
        success: true,
        data: topHits,
        error: null,
        meta: { query: qRaw, count: topHits.length },
      });
    } catch {
      res.status(200).json({
        success: true,
        data: [],
        error: null,
        meta: { query: qRaw, count: 0 },
      });
    }
  }

  static async adminPingIndexNow(req: Request, res: Response): Promise<void> {
    const verdict = await verifyCrmEndpointAccess(req, { permission: "blogs" });
    if (!verdict.ok) {
      res.status(verdict.status).json({
        success: false,
        data: null,
        error: verdict.error || "Forbidden",
        meta: {},
      });
      return;
    }

    const priorityPaths = [
      "/",
      "/intelligence",
      "/journal",
      "/calculators",
      "/calculators/lot/xauusd",
      "/calculators/lot/eurusd",
      "/calculators/lot/btcusd",
      "/calculators/crypto",
      "/calendar",
      "/calendar/usd",
      "/calendar/xau",
      "/auditor",
      "/algorithms",
      "/academy",
      "/webinars",
      "/blog",
      "/pricing",
      "/partners",
    ];
    const targetUrls = priorityPaths.map((p) => `${SITE_ORIGIN}${p === "/" ? "" : p}`);

    try {
      const seoNews = await listPublishedSeoNewsArticles(20);
      for (const item of seoNews) {
        if (item.slug && !/-\d{12,}$/.test(item.slug)) {
          targetUrls.push(`${SITE_ORIGIN}/intelligence/${encodeURIComponent(item.slug)}`);
        }
      }
    } catch {
      // non-fatal
    }

    for (const blog of readLocalBlogs().slice(0, 15)) {
      targetUrls.push(`${SITE_ORIGIN}/blog/${encodeURIComponent(blog.slug)}`);
    }

    const pingResult = await pingIndexNowUrls(targetUrls);
    res.status(200).json({
      success: true,
      data: {
        submitted: pingResult.ok,
        count: pingResult.count,
        status: pingResult.status ?? 202,
      },
      error: null,
      meta: {},
    });
  }
}
