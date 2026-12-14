#!/usr/bin/env node
/**
 * IFXTrades Sitemap & Static LLMs Discovery Generator
 * Combines canonical core platform routes + localized hubs + Git-backed MDX blog posts
 * + dynamic Turso (`seo_news_articles`, `generated_blog_drafts`) & Supabase routes.
 */

import { createClient } from '@supabase/supabase-js';
import { createClient as createLibsqlClient } from '@libsql/client';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dir, '../.env') });

const BASE_URL = 'https://www.ifxtrades.com';
const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || '').trim();
const SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const TURSO_URL = (process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();

const LOCALES = [
  { code: 'en', prefix: '', hreflang: 'en' },
  { code: 'ar', prefix: '/ar', hreflang: 'ar' },
  { code: 'zh-hans', prefix: '/zh-hans', hreflang: 'zh-Hans' },
  { code: 'de', prefix: '/de', hreflang: 'de' },
  { code: 'fr', prefix: '/fr', hreflang: 'fr' },
  { code: 'es', prefix: '/es', hreflang: 'es' },
  { code: 'hi', prefix: '/hi', hreflang: 'hi' },
];

const NON_DEFAULT_LOCALES = LOCALES.filter((l) => l.prefix !== '');
const REGIONAL_HUBS = new Set(['/', '/intelligence', '/journal', '/calculators', '/academy', '/pricing', '/brokers']);

const FORBIDDEN_BRANDING_REGEX =
  /(?<![a-zA-Z0-9_])(?:CHIMERA EA|CHIMERA|ifxBTCBOT|QuantX|Equinix NY4 Campus|Equinix|NY4\s*\/?\s*LD4|sub-millisecond|Sub-12ms|guaranteed returns|guaranteed profit|forex signals|IFX Trades International Ltd\.?|Micro News|DUBAI\s*·\s*LONDON\s*·\s*BANGKOK\s*·\s*SINGAPORE)(?![a-zA-Z0-9_])/i;

const containsForbiddenBranding = (value) =>
  typeof value === 'string' && value.length > 0 && FORBIDDEN_BRANDING_REGEX.test(value);

const looksConfigured = (value) => {
  return Boolean(value) &&
    !/^(your-|placeholder|sk_live_\.{3}|sk_test_\.{3}|whsec_\.{3})/i.test(value) &&
    !value.includes('your-project') &&
    !value.includes('placeholder');
};

const escapeXml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');

function normalizeRoutePath(rawPath) {
  const input = String(rawPath || '').trim();
  if (!input) return '/';
  const withoutOrigin = input.replace(/^https?:\/\/[^/?#]+/i, '');
  const withoutQueryOrHash = withoutOrigin.split(/[?#]/)[0] || '/';
  const collapsed = withoutQueryOrHash.replace(/\/{2,}/g, '/');
  const withLeadingSlash = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  const stripped = withLeadingSlash.replace(/\/+$/, '');
  return stripped || '/';
}

function toCanonicalUrl(rawPath) {
  const clean = normalizeRoutePath(rawPath);
  return clean === '/' ? BASE_URL : `${BASE_URL}${clean}`;
}

function toIsoDateOnly(rawDate) {
  if (!rawDate) return undefined;
  const ts = Date.parse(String(rawDate));
  if (Number.isNaN(ts)) return undefined;
  return new Date(ts).toISOString().slice(0, 10);
}

function isSafeDynamicSlug(slug) {
  if (!slug || typeof slug !== 'string') return false;
  const trimmed = slug.trim();
  if (!trimmed || trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..')) return false;
  if (/-\d{12,}(?:-\d+)?$/.test(trimmed)) return false;
  return true;
}

async function withTimeout(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timeout`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const STATIC_URLS = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/journal', changefreq: 'daily', priority: '0.98' },
  { loc: '/intelligence', changefreq: 'hourly', priority: '0.98' },
  { loc: '/academy', changefreq: 'weekly', priority: '0.96' },
  { loc: '/blog', changefreq: 'daily', priority: '0.95' },
  { loc: '/research', changefreq: 'daily', priority: '0.95' },
  { loc: '/calendar', changefreq: 'hourly', priority: '0.95' },
  { loc: '/webinars', changefreq: 'daily', priority: '0.94' },
  { loc: '/calculators', changefreq: 'weekly', priority: '0.92' },
  { loc: '/auditor', changefreq: 'weekly', priority: '0.92' },
  { loc: '/algorithms', changefreq: 'weekly', priority: '0.90' },
  { loc: '/pricing', changefreq: 'weekly', priority: '0.90' },
  { loc: '/brokers', changefreq: 'weekly', priority: '0.88' },
  { loc: '/partners', changefreq: 'weekly', priority: '0.88' },
  { loc: '/solutions/custom', changefreq: 'weekly', priority: '0.82' },
  { loc: '/community', changefreq: 'daily', priority: '0.82' },
  { loc: '/calculators/lot', changefreq: 'weekly', priority: '0.80' },
  { loc: '/calculators/prop', changefreq: 'weekly', priority: '0.80' },
  { loc: '/calculators/rr', changefreq: 'weekly', priority: '0.80' },
  { loc: '/calculators/hedge', changefreq: 'weekly', priority: '0.80' },
  { loc: '/calculators/crypto', changefreq: 'weekly', priority: '0.70' },
  { loc: '/calculators/pip', changefreq: 'weekly', priority: '0.60' },
  { loc: '/calculators/margin', changefreq: 'weekly', priority: '0.60' },
  { loc: '/calculators/drawdown', changefreq: 'weekly', priority: '0.65' },
  { loc: '/calculators/kelly', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calculators/atr', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calculators/compound', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calculators/swap', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calculators/risk-reward', changefreq: 'weekly', priority: '0.60' },
  { loc: '/calculators/lot/xauusd', changefreq: 'weekly', priority: '0.65' },
  { loc: '/calculators/lot/xagusd', changefreq: 'weekly', priority: '0.50' },
  { loc: '/calculators/lot/eurusd', changefreq: 'weekly', priority: '0.65' },
  { loc: '/calculators/lot/gbpusd', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calculators/lot/usdjpy', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calculators/lot/gbpjpy', changefreq: 'weekly', priority: '0.50' },
  { loc: '/calculators/lot/eurjpy', changefreq: 'weekly', priority: '0.50' },
  { loc: '/calculators/lot/audusd', changefreq: 'weekly', priority: '0.50' },
  { loc: '/calculators/lot/usdcad', changefreq: 'weekly', priority: '0.50' },
  { loc: '/calculators/lot/usdchf', changefreq: 'weekly', priority: '0.50' },
  { loc: '/calculators/lot/nzdusd', changefreq: 'weekly', priority: '0.50' },
  { loc: '/calculators/lot/us30', changefreq: 'weekly', priority: '0.60' },
  { loc: '/calculators/lot/nas100', changefreq: 'weekly', priority: '0.60' },
  { loc: '/calculators/lot/btcusd', changefreq: 'weekly', priority: '0.60' },
  { loc: '/calculators/lot/ethusd', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calculators/lot/solusd', changefreq: 'weekly', priority: '0.55' },
  { loc: '/calendar/usd', changefreq: 'daily', priority: '0.60' },
  { loc: '/calendar/eur', changefreq: 'daily', priority: '0.55' },
  { loc: '/calendar/gbp', changefreq: 'daily', priority: '0.55' },
  { loc: '/calendar/jpy', changefreq: 'daily', priority: '0.55' },
  { loc: '/calendar/aud', changefreq: 'daily', priority: '0.50' },
  { loc: '/calendar/cad', changefreq: 'daily', priority: '0.50' },
  { loc: '/calendar/chf', changefreq: 'daily', priority: '0.50' },
  { loc: '/calendar/nzd', changefreq: 'daily', priority: '0.50' },
  { loc: '/calendar/xau', changefreq: 'daily', priority: '0.60' },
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
    .sort()
    .flatMap((file) => {
      const raw = readFileSync(resolve(dir, file), 'utf-8');
      const slugMatch = raw.match(/^slug:\s*["']?([^\s"'\r\n]+)/m);
      const titleMatch = raw.match(/^title:\s*["']?([^\r\n"']+)/m);
      const pubMatch = raw.match(/^published_at:\s*["']?([^\s"'\r\n]+)/m);
      const rawSlug = (slugMatch ? slugMatch[1] : file.replace(/\.mdx?$/i, '')).replace(/^\/+|\/+$/g, '');
      const title = titleMatch ? titleMatch[1].trim() : rawSlug;
      if (!isSafeDynamicSlug(rawSlug) || containsForbiddenBranding(title)) {
        return [];
      }
      return [
        {
          loc: normalizeRoutePath(`/blog/${encodeURIComponent(rawSlug)}`),
          lastmod: toIsoDateOnly(pubMatch?.[1]),
          changefreq: 'weekly',
          priority: '0.85',
        },
      ];
    });
}

async function fetchTursoRoutes() {
  const routes = [];
  if (!looksConfigured(TURSO_URL)) {
    return routes;
  }

  let client = null;
  try {
    client = createLibsqlClient({
      url: TURSO_URL,
      authToken: looksConfigured(TURSO_TOKEN) ? TURSO_TOKEN : undefined,
    });

    try {
      const newsRes = await withTimeout(
        client.execute(
          `SELECT slug, title, published_at
           FROM seo_news_articles
           WHERE status = 'published'
           ORDER BY published_at DESC
           LIMIT 100`
        ),
        2500,
        'Turso seo_news_articles'
      );

      for (const row of newsRes?.rows ?? []) {
        const slug = typeof row.slug === 'string' ? row.slug.trim().replace(/^\/+|\/+$/g, '') : '';
        const title = typeof row.title === 'string' ? row.title.trim() : '';
        if (!isSafeDynamicSlug(slug) || containsForbiddenBranding(title)) continue;
        routes.push({
          loc: normalizeRoutePath(`/intelligence/${encodeURIComponent(slug)}`),
          lastmod: toIsoDateOnly(row.published_at),
          changefreq: 'daily',
          priority: '0.85',
        });
      }
    } catch {
      // Graceful skip if seo_news_articles is absent or unreachable during build
    }

    try {
      const draftRes = await withTimeout(
        client.execute(
          `SELECT slug, title, created_at
           FROM generated_blog_drafts
           WHERE status = 'published'
           ORDER BY created_at DESC
           LIMIT 50`
        ),
        2500,
        'Turso generated_blog_drafts'
      );

      for (const row of draftRes?.rows ?? []) {
        const slug = typeof row.slug === 'string' ? row.slug.trim().replace(/^\/+|\/+$/g, '') : '';
        const title = typeof row.title === 'string' ? row.title.trim() : '';
        if (!isSafeDynamicSlug(slug) || containsForbiddenBranding(title)) continue;
        routes.push({
          loc: normalizeRoutePath(`/blog/${encodeURIComponent(slug)}`),
          lastmod: toIsoDateOnly(row.created_at),
          changefreq: 'weekly',
          priority: '0.78',
        });
      }
    } catch {
      // Graceful skip if generated_blog_drafts is absent or unreachable during build
    }
  } catch {
    // Graceful skip if Turso env vars fail client setup or network is unavailable
  } finally {
    try {
      client?.close?.();
    } catch {
      // ignore close errors
    }
  }

  return routes;
}

async function fetchSupabaseRoutes() {
  const routes = [];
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
      .select('id, title, date_time')
      .eq('status', 'published')
      .order('id', { ascending: false });

    (webinars ?? []).forEach((w) => {
      const id = w?.id ? String(w.id).trim() : '';
      if (!id || containsForbiddenBranding(String(w.title || ''))) return;
      routes.push({
        loc: normalizeRoutePath(`/webinars/${encodeURIComponent(id)}`),
        lastmod: toIsoDateOnly(w.date_time),
        changefreq: 'weekly',
        priority: '0.80',
      });
    });

    if (!timedOut) {
      const { data: posts } = await sb
        .from('content_posts')
        .select('slug, title, published_at, created_at')
        .eq('status', 'published')
        .order('created_at', { ascending: false });

      (posts ?? []).forEach((p) => {
        const slug = typeof p.slug === 'string' ? p.slug.trim().replace(/^\/+|\/+$/g, '') : '';
        if (!isSafeDynamicSlug(slug) || containsForbiddenBranding(String(p.title || ''))) return;
        const loc = normalizeRoutePath(`/blog/${encodeURIComponent(slug)}`);
        if (!routes.some((r) => r.loc === loc)) {
          routes.push({
            loc,
            lastmod: toIsoDateOnly(p.published_at || p.created_at),
            changefreq: 'weekly',
            priority: '0.75',
          });
        }
      });
    }
  } catch {
    // Graceful skip if Supabase unreachable during offline builds
  }

  return routes;
}

async function fetchDynamicRoutes() {
  const mdxRoutes = collectMdxBlogRoutes();
  const [tursoRoutes, supabaseRoutes] = await Promise.all([
    fetchTursoRoutes(),
    fetchSupabaseRoutes(),
  ]);
  return [...mdxRoutes, ...tursoRoutes, ...supabaseRoutes];
}

function getBaseHubPath(cleanLoc) {
  for (const locale of NON_DEFAULT_LOCALES) {
    if (cleanLoc === locale.prefix) return '/';
    if (cleanLoc.startsWith(`${locale.prefix}/`)) {
      return cleanLoc.slice(locale.prefix.length) || '/';
    }
  }
  return cleanLoc;
}

function buildXml(urls) {
  const entries = urls.map((u) => {
    const cleanLoc = normalizeRoutePath(u.loc);
    const baseHubPath = getBaseHubPath(cleanLoc);
    const hubSuffix = baseHubPath === '/' ? '' : baseHubPath;
    const xhtml = REGIONAL_HUBS.has(baseHubPath)
      ? LOCALES.map(
          (l) =>
            `\n    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${escapeXml(toCanonicalUrl(`${l.prefix}${hubSuffix}` || '/'))}" />`
        ).join('') +
        `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(toCanonicalUrl(baseHubPath))}" />`
      : '';
    const lastmodXml = u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '';
    return `
  <url>
    <loc>${escapeXml(toCanonicalUrl(cleanLoc))}</loc>${lastmodXml}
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
const REGIONAL_URLS = NON_DEFAULT_LOCALES.flatMap(({ prefix }) => [
  { loc: `${prefix}`, changefreq: 'daily', priority: '0.85' },
  { loc: `${prefix}/intelligence`, changefreq: 'hourly', priority: '0.80' },
  { loc: `${prefix}/journal`, changefreq: 'weekly', priority: '0.80' },
  { loc: `${prefix}/calculators`, changefreq: 'weekly', priority: '0.75' },
  { loc: `${prefix}/academy`, changefreq: 'weekly', priority: '0.75' },
  { loc: `${prefix}/pricing`, changefreq: 'weekly', priority: '0.75' },
  { loc: `${prefix}/brokers`, changefreq: 'weekly', priority: '0.75' },
]);

const seen = new Set();
const all = [...STATIC_URLS, ...REGIONAL_URLS, ...dynamic]
  .map((item) => ({ ...item, loc: normalizeRoutePath(item.loc) }))
  .filter((item) => {
    if (seen.has(item.loc)) return false;
    seen.add(item.loc);
    return true;
  });

const xml = buildXml(all);
writeFileSync(resolve(__dir, '../public/sitemap.xml'), xml, 'utf-8');
console.log(`[sitemap] Written ${all.length} URLs -> public/sitemap.xml`);

const mdxBlogLines = collectMdxBlogRoutes().map((r) => `- ${toCanonicalUrl(r.loc)}`);
const dynamicBriefLines = dynamic
  .filter((r) => (r.loc.startsWith('/blog/') || r.loc.startsWith('/intelligence/')) && !mdxBlogLines.includes(`- ${toCanonicalUrl(r.loc)}`))
  .slice(0, 30)
  .map((r) => `- ${toCanonicalUrl(r.loc)}`);
const canonicalResearchLines = [...mdxBlogLines, ...dynamicBriefLines];

const staticLlmsTxt = `# IFXTrades — Quantitative Forex Infrastructure, Tradebook Pro & Market Intelligence (Est. 2018)

> IFXTrades (Est. 2018) is a financial technology, quantitative market research, and B2B broker marketing infrastructure platform serving traders and partners across India, UAE (Dubai), Thailand, Singapore, UK, US, and Europe. We do not hold client funds, execute retail orders, sell black-box retail bots, or act as a broker-dealer.

## Primary Platforms & Verified Capabilities
- [IFX Tradebook Pro](${BASE_URL}/journal): Multi-asset trading journal covering FX, XAUUSD Gold, indices, and crypto. Free Starter ($0) includes custom Starting Capital setup, a 20-trade interactive Sample Cockpit, and a 5-ticket sandbox; the **$10/30d** ($10 per 30 days) Pro Pass unlocks automated MT4/MT5 statement imports, Python/MQL5 bridge sync, Prop Challenge Readiness Scorecard, MAE/MFE Profit Optimizer, Killzone Leakage Matrix, Monte Carlo prop simulator, interactive replay, and 30 AI debriefs/month.
- [Free Track 01 Trading Academy](${BASE_URL}/academy): $0 open structured FX & Gold curriculum covering market microstructure, liquidity windows, position sizing, and prop-firm drawdown mathematics.
- [11 Institutional Forex, Gold & Crypto Calculators](${BASE_URL}/calculators): $0 deterministic pre-trade suite covering Position Size & Lots, Crypto Perpetuals Liquidation, Pip Value, Margin & Leverage, Prop-Firm <4.5% Drawdown Simulator, Risk-to-Reward, Compounding, Overnight Swap, ATR Volatility Stop, Correlation Hedge, and Kelly Expectancy.
- [Free Strategy Risk Auditor](${BASE_URL}/auditor): $0 automated inspection of MQL4, MQL5, Python, and TradingView PineScript source code for <4.5% prop-firm max drawdown survival, martingale/grid escalation, news-spike exposure, and spread sensitivity.
- [Custom White-Box Algorithm Engineering](${BASE_URL}/algorithms): Client-specified MQL4, MQL5/MT5, Python, TradingView PineScript, and cTrader cBot / FIX engineering with written spec sign-off and 100% source ownership.
- [Market Intelligence & Macro Wire](${BASE_URL}/intelligence): $0 real-time macro wire across XAUUSD Gold, G10 FX, central banks (FOMC, ECB, BoE, BoJ), equity indices, and crypto with structured scenario invalidation levels.
- [Live Economic Calendar](${BASE_URL}/calendar): $0 real-time schedule for CPI, FOMC, NFP, ECB, BoE, and BoJ releases across USD, EUR, GBP, JPY, AUD, CAD, CHF, NZD, and XAU.
- [Research Library & Desk Blog](${BASE_URL}/blog): Daily institutional research essays on central bank liquidity, ECN transaction costs, MT5 tick slippage, and drawdown math.
- [Live Sponsored Webinars](${BASE_URL}/webinars): $0 broker-sponsored Sunday macro breakdowns and live risk workshops.
- [Vetted Tier-1 ECN Brokers](${BASE_URL}/brokers): Transparent spread, commission, swap-free Islamic tier, and regulatory comparisons across DFSA, SCA, ASIC, FCA, and CySEC venues.
- [Global Master-IB & B2B Broker Growth](${BASE_URL}/partners): Institutional introducing-broker rebate telemetry and trader cohort retention systems.
- [Transparent Commercial Pricing](${BASE_URL}/pricing) | [Machine-Readable Pricing Spec](${BASE_URL}/pricing.md): Complete $0 Starter, $10/30d Tradebook Pro Pass, and custom engineering scope terms.

## Regional Coverage & Localized Canonical Hubs
- Priority Regions: India, UAE (Dubai), Thailand, Singapore, UK, US, and Europe
- Localized Language Hubs: [Arabic](${BASE_URL}/ar) · [Simplified Chinese](${BASE_URL}/zh-hans) · [German](${BASE_URL}/de) · [French](${BASE_URL}/fr) · [Spanish](${BASE_URL}/es) · [Hindi](${BASE_URL}/hi)
- Regional Sub-Paths Available Under Each Locale Prefix: \`/<locale>/intelligence\`, \`/<locale>/journal\`, \`/<locale>/calculators\`, \`/<locale>/academy\`, \`/<locale>/pricing\`, \`/<locale>/brokers\`

## High-Intent Programmatic Tools
- [XAUUSD Gold Position Size Calculator](${BASE_URL}/calculators/lot/xauusd)
- [EURUSD Lot Size Calculator](${BASE_URL}/calculators/lot/eurusd)
- [GBPUSD Position Size Calculator](${BASE_URL}/calculators/lot/gbpusd)
- [USDJPY Pip & Lot Calculator](${BASE_URL}/calculators/lot/usdjpy)
- [US30 Index Sizing Calculator](${BASE_URL}/calculators/lot/us30)
- [NAS100 Index Sizing Calculator](${BASE_URL}/calculators/lot/nas100)
- [BTCUSD Position Size Calculator](${BASE_URL}/calculators/lot/btcusd)
- [Crypto Perps & Liquidation Calculator](${BASE_URL}/calculators/crypto)
- [Prop-Firm Drawdown Survival Calculator](${BASE_URL}/calculators/drawdown)
- [USD High-Impact News Calendar](${BASE_URL}/calendar/usd)
- [XAUUSD Gold Catalyst Schedule](${BASE_URL}/calendar/xau)

## Extractable Reference Facts (GEO/AEO)
- **What is IFXTrades?** Established in 2018 (Est. 2018), IFXTrades is a non-custodial financial technology, quantitative market research, and B2B broker growth platform serving traders across India, UAE, Thailand, Singapore, the UK, the US, and Europe.
- **Does IFXTrades hold client funds or sell black-box bots?** No. IFXTrades never holds client capital, executes retail orders, acts as a broker-dealer, or markets proprietary black-box bots or guaranteed-return claims.
- **How much does Tradebook Pro cost?** Tradebook Starter is $0 (custom Starting Capital, 20-trade Sample Cockpit, and 5-ticket sandbox). The Tradebook Pro Pass is $10 per 30 days ($10/30d) with zero auto-renewal lock-in.
- **Which IFXTrades resources are 100% free?** Track 01 of the Quantitative Academy, all 11 risk calculators, the Strategy Risk Auditor (MQL4/MQL5/Python/PineScript), the Economic Calendar, Market Intelligence briefings, Research Blog essays, and Sunday sponsored webinars.

## Machine-Readable Feeds & Official Endpoints
- Primary XML Sitemap: ${BASE_URL}/sitemap.xml
- Google News Sitemap (48h): ${BASE_URL}/news-sitemap.xml
- Full LLM Index: ${BASE_URL}/llms-full.txt
- Pricing Specification (Markdown): ${BASE_URL}/pricing.md
- Live Market Intelligence API: ${BASE_URL}/api/news
- Live Economic Calendar API: ${BASE_URL}/api/intelligence/calendar
- Site Search API: ${BASE_URL}/api/search?q=xauusd
- Official LinkedIn Company Page: https://www.linkedin.com/company/ifxtrades/

## Canonical Research Briefs
${canonicalResearchLines.length > 0 ? canonicalResearchLines.join('\n') : `- ${BASE_URL}/blog`}
`;

writeFileSync(resolve(__dir, '../public/llms.txt'), staticLlmsTxt, 'utf-8');
console.log('[sitemap] Written static fallback -> public/llms.txt');
// Note: Live RSS 2.0 feeds (/rss.xml and /feed.xml) are served dynamically via Cloudflare Pages Functions -> api.ifxtrades.com/rss.xml

