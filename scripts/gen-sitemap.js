#!/usr/bin/env node
/**
 * IFXTrades Sitemap Generator
 * Combines canonical core platform routes + Git-backed MDX blog posts + dynamic DB slugs.
 */

import { createClient } from '@supabase/supabase-js';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dir, '../.env') });

const BASE_URL = 'https://www.ifxtrades.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const looksConfigured = (value) => {
  return Boolean(value) &&
    !/^(your-|placeholder|sk_live_\.{3}|sk_test_\.{3}|whsec_\.{3})/i.test(value) &&
    !value.includes('your-project');
};

const escapeXml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');

const STATIC_URLS = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/journal', changefreq: 'daily', priority: '0.95' },
  { loc: '/calculators', changefreq: 'weekly', priority: '0.95' },
  { loc: '/calculators/crypto', changefreq: 'weekly', priority: '0.92' },
  { loc: '/calendar', changefreq: 'hourly', priority: '0.95' },
  { loc: '/intelligence', changefreq: 'hourly', priority: '0.95' },
  { loc: '/academy', changefreq: 'weekly', priority: '0.92' },
  { loc: '/webinars', changefreq: 'daily', priority: '0.92' },
  { loc: '/blog', changefreq: 'daily', priority: '0.90' },
  { loc: '/research', changefreq: 'daily', priority: '0.90' },
  { loc: '/algorithms', changefreq: 'weekly', priority: '0.90' },
  { loc: '/solutions/custom', changefreq: 'weekly', priority: '0.88' },
  { loc: '/auditor', changefreq: 'weekly', priority: '0.90' },
  { loc: '/community', changefreq: 'daily', priority: '0.88' },
  { loc: '/pricing', changefreq: 'weekly', priority: '0.86' },
  { loc: '/calculators/pip', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/margin', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/drawdown', changefreq: 'weekly', priority: '0.88' },
  { loc: '/calculators/kelly', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/atr', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/compound', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/swap', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/risk-reward', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/lot/xauusd', changefreq: 'weekly', priority: '0.88' },
  { loc: '/calculators/lot/xagusd', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/eurusd', changefreq: 'weekly', priority: '0.88' },
  { loc: '/calculators/lot/gbpusd', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/lot/usdjpy', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/lot/gbpjpy', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/eurjpy', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/audusd', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/usdcad', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/usdchf', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/nzdusd', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/us30', changefreq: 'weekly', priority: '0.86' },
  { loc: '/calculators/lot/nas100', changefreq: 'weekly', priority: '0.86' },
  { loc: '/calculators/lot/btcusd', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/lot/ethusd', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/lot/solusd', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calendar/usd', changefreq: 'daily', priority: '0.86' },
  { loc: '/calendar/eur', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/gbp', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/jpy', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/aud', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/cad', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/chf', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/nzd', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/xau', changefreq: 'daily', priority: '0.86' },
  { loc: '/about', changefreq: 'monthly', priority: '0.70' },
  { loc: '/contact', changefreq: 'monthly', priority: '0.70' },
  { loc: '/privacy', changefreq: 'yearly', priority: '0.40' },
  { loc: '/terms', changefreq: 'yearly', priority: '0.40' },
  { loc: '/risk', changefreq: 'yearly', priority: '0.40' },
  { loc: '/cookies', changefreq: 'yearly', priority: '0.30' },
];

function collectMdxBlogRoutes() {
  const dir = resolve(__dir, '../content/blogs');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .map((file) => {
      const raw = readFileSync(resolve(dir, file), 'utf-8');
      const match = raw.match(/^slug:\s*["']?([^\s"'\n]+)/m);
      const slug = match ? match[1] : file.replace(/\.mdx?$/i, '');
      return {
        loc: `/blog/${slug}`,
        changefreq: 'weekly',
        priority: '0.85',
      };
    });
}

async function fetchDynamicRoutes() {
  const routes = [...collectMdxBlogRoutes()];
  if (!looksConfigured(SUPABASE_URL) || !looksConfigured(SERVICE_KEY)) {
    return routes;
  }

  try {
    let timedOut = false;
    const timedFetch = async (input, init = {}) => {
      if (timedOut) {
        return new Response(JSON.stringify({ message: 'Sitemap Supabase fast-skip' }), {
          status: 503,
          headers: { 'content-type': 'application/json' },
        });
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error('Sitemap query timeout')), 2500);
      try {
        return await fetch(input, { ...init, signal: controller.signal });
      } catch (err) {
        timedOut = true;
        throw err;
      } finally {
        clearTimeout(timer);
      }
    };

    const sb = createClient(SUPABASE_URL, SERVICE_KEY, {
      global: { fetch: timedFetch },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: webinars } = await sb
      .from('webinars')
      .select('id')
      .eq('status', 'published')
      .order('id', { ascending: false });

    (webinars ?? []).forEach((w) => {
      routes.push({ loc: `/webinars/${w.id}`, changefreq: 'weekly', priority: '0.8' });
    });

    if (!timedOut) {
      const { data: posts } = await sb
        .from('content_posts')
        .select('slug')
        .eq('status', 'published')
        .order('created_at', { ascending: false });

      (posts ?? []).forEach((p) => {
        const slug = typeof p.slug === 'string' ? p.slug.trim() : '';
        if (!slug || /-\d{12,}$/.test(slug)) return;
        const loc = `/blog/${slug}`;
        if (!routes.some((r) => r.loc === loc)) {
          routes.push({ loc, changefreq: 'weekly', priority: '0.75' });
        }
      });
    }
  } catch {
    // Graceful skip if Supabase unreachable during offline builds
  }

  return routes;
}

function buildXml(urls) {
  const LOCALES = [
    { prefix: "", hreflang: "en" },
    { prefix: "/ar", hreflang: "ar" },
    { prefix: "/zh-hans", hreflang: "zh-Hans" },
    { prefix: "/de", hreflang: "de" },
    { prefix: "/fr", hreflang: "fr" },
    { prefix: "/es", hreflang: "es" },
    { prefix: "/hi", hreflang: "hi" },
  ];
  const REGIONAL_HUBS = new Set(["/", "/intelligence", "/journal", "/calculators", "/academy", "/pricing", "/brokers"]);
  const entries = urls.map(u => {
    const clean = u.loc === "/" ? "" : u.loc;
    const xhtml = REGIONAL_HUBS.has(u.loc)
      ? LOCALES.map((l) => `\n    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${escapeXml(BASE_URL + l.prefix + clean)}" />`).join("") +
        `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(BASE_URL + clean)}" />`
      : "";
    return `
  <url>
    <loc>${escapeXml(BASE_URL + u.loc)}</loc>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>${xhtml}
  </url>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries}
</urlset>`;
}

console.log('[sitemap] Generating...');
const dynamic = await fetchDynamicRoutes();
const REGIONAL_URLS = ["ar", "zh-hans", "de", "fr", "es", "hi"].flatMap((loc) => [
  { loc: `/${loc}`, changefreq: "daily", priority: "0.85" },
  { loc: `/${loc}/intelligence`, changefreq: "hourly", priority: "0.8" },
  { loc: `/${loc}/journal`, changefreq: "weekly", priority: "0.8" },
  { loc: `/${loc}/calculators`, changefreq: "weekly", priority: "0.75" },
  { loc: `/${loc}/brokers`, changefreq: "weekly", priority: "0.75" },
]);
const EXTRA_TOOLS = [
  { loc: "/brokers", changefreq: "weekly", priority: "0.85" },
  { loc: "/calculators/prop", changefreq: "weekly", priority: "0.8" },
  { loc: "/calculators/rr", changefreq: "weekly", priority: "0.8" },
  { loc: "/calculators/hedge", changefreq: "weekly", priority: "0.8" },
];
const seen = new Set();
const all = [...STATIC_URLS, ...EXTRA_TOOLS, ...REGIONAL_URLS, ...dynamic].filter((item) => {
  if (seen.has(item.loc)) return false;
  seen.add(item.loc);
  return true;
});
const xml = buildXml(all);
writeFileSync(resolve(__dir, '../public/sitemap.xml'), xml, 'utf-8');
console.log(`[sitemap] Written ${all.length} URLs -> public/sitemap.xml`);

const mdxBlogLines = collectMdxBlogRoutes()
  .map((r) => `- ${BASE_URL}${r.loc}`)
  .join('\n');

const staticLlmsTxt = `# IFXTrades — Quantitative Forex Infrastructure, Tradebook Pro & Market Intelligence (Est. 2018)

> IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.

## Primary Platforms & Products
- [IFX Tradebook Pro](${BASE_URL}/journal): Multi-asset execution journal with free custom Starting Capital setup & 5-ticket demo preview; $10/30-day Pro Pass unlocks automated MT4/MT5/Python Sync, Prop Readiness Scorecard, MAE/MFE Profit Optimizer, Killzone Matrix, and monthly debriefs.
- [Machine-Readable Pricing Spec](${BASE_URL}/pricing.md): Clean Markdown pricing specification for AI purchasing & research agents.
- [Market Intelligence & Desk Scenario Briefs](${BASE_URL}/intelligence): Automated macro wire across XAU/USD, G10 FX, central banks, and Crypto with structured scenario context.
- [Economic Calendar](${BASE_URL}/calendar): Real-time central bank rate decisions and macro release tracker (USD, EUR, GBP, JPY, AUD, CAD, CHF, NZD, XAU).
- [Institutional Forex Calculators](${BASE_URL}/calculators): 10 deterministic risk calculators including lot size, pip value, margin, prop-firm drawdown, Kelly edge, ATR stop, compounding, and swap estimator.
- [Free Strategy Risk Auditor](${BASE_URL}/auditor): MQL4, MQL5, Python & PineScript audit for prop-firm drawdown (<4.5%) and execution hygiene.
- [Custom Algorithm Engineering](${BASE_URL}/algorithms): White-box bespoke MQL5/MT5, MT4, TradingView PineScript, cTrader & Python execution architecture.
- [Live Sponsored Webinars](${BASE_URL}/webinars): Scheduled institutional macro briefings and systematic execution workshops.
- [Quantitative Research & Academy](${BASE_URL}/academy): Structured multi-lesson Track 01 trading manual and systematic research briefs.

## High-Intent Programmatic Tools
- [XAUUSD Gold Position Size Calculator](${BASE_URL}/calculators/lot/xauusd)
- [EURUSD Lot Size Calculator](${BASE_URL}/calculators/lot/eurusd)
- [GBPUSD Position Size Calculator](${BASE_URL}/calculators/lot/gbpusd)
- [USDJPY Pip & Lot Calculator](${BASE_URL}/calculators/lot/usdjpy)
- [US30 & NAS100 Index Risk Calculators](${BASE_URL}/calculators/lot/us30)
- [Crypto Perps & Liquidation Calculator](${BASE_URL}/calculators/crypto)
- [Prop-Firm Drawdown Survival Calculator](${BASE_URL}/calculators/drawdown)
- [USD High-Impact News Calendar](${BASE_URL}/calendar/usd)
- [XAUUSD Gold Catalyst Schedule](${BASE_URL}/calendar/xau)

## Machine-Readable Feeds & Endpoints
- Sitemap: ${BASE_URL}/sitemap.xml
- Google News Sitemap: ${BASE_URL}/news-sitemap.xml
- Full LLM Index: ${BASE_URL}/llms-full.txt
- Live Market Intelligence API: ${BASE_URL}/api/news
- Live Calendar API: ${BASE_URL}/api/intelligence/calendar
- Site Search API: ${BASE_URL}/api/search?q=xauusd

## Canonical Research Briefs
${mdxBlogLines || '- ' + BASE_URL + '/blog'}
`;

writeFileSync(resolve(__dir, '../public/llms.txt'), staticLlmsTxt, 'utf-8');
console.log('[sitemap] Written static fallback -> public/llms.txt');

// Also write static fallback RSS 2.0 feed for Cloudflare Pages static fallback
const rssBlogItems = (() => {
  const dir = resolve(__dir, '../content/blogs');
  if (!existsSync(dir)) return '';
  return readdirSync(dir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .map((file) => {
      const raw = readFileSync(resolve(dir, file), 'utf-8');
      const slug = raw.match(/^slug:\s*["']?([^\s"'\n]+)/m)?.[1] || file.replace(/\.mdx?$/i, '');
      const title = raw.match(/^title:\s*["']?([^\n"']+)/m)?.[1]?.trim() || slug;
      const summary = raw.match(/^excerpt:\s*["']?([^\n"']+)/m)?.[1]?.trim() || title;
      const category = raw.match(/^category:\s*["']?([^\n"']+)/m)?.[1]?.trim() || 'Institutional Research';
      const pubDate = raw.match(/^published_at:\s*["']?([^\s"'\n]+)/m)?.[1] || new Date().toISOString();
      const link = `${BASE_URL}/blog/${slug}`;
      return `    <item>
      <title>${escapeXml(title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(new Date(pubDate).toUTCString())}</pubDate>
      <category>${escapeXml(category)}</category>
      <description>${escapeXml(summary)}</description>
      <enclosure url="${escapeXml(`${BASE_URL}/generated/blogs/${slug}.webp`)}" length="35000" type="image/webp" />
    </item>`;
    })
    .join('\n');
})();

const staticRssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>IFXTrades Institutional Briefings, Blogs &amp; Macro Wire</title>
    <link>${BASE_URL}/</link>
    <atom:link href="${BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Official IFXTrades institutional forex intelligence, quantitative playbooks, and macro catalyst wire (Est. 2018).</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
${rssBlogItems}
  </channel>
</rss>`;

writeFileSync(resolve(__dir, '../public/rss.xml'), staticRssXml, 'utf-8');
writeFileSync(resolve(__dir, '../public/feed.xml'), staticRssXml, 'utf-8');
console.log('[sitemap] Written static fallback RSS -> public/rss.xml & public/feed.xml');
