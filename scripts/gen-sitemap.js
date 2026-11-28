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
  { loc: '/intelligence', changefreq: 'hourly', priority: '0.95' },
  { loc: '/calendar', changefreq: 'hourly', priority: '0.95' },
  { loc: '/journal', changefreq: 'daily', priority: '0.95' },
  { loc: '/calculators', changefreq: 'weekly', priority: '0.95' },
  { loc: '/brokers', changefreq: 'weekly', priority: '0.95' },
  { loc: '/blog', changefreq: 'daily', priority: '0.92' },
  { loc: '/research', changefreq: 'daily', priority: '0.92' },
  { loc: '/algorithms', changefreq: 'weekly', priority: '0.90' },
  { loc: '/solutions/custom', changefreq: 'weekly', priority: '0.90' },
  { loc: '/auditor', changefreq: 'weekly', priority: '0.90' },
  { loc: '/community', changefreq: 'daily', priority: '0.88' },
  { loc: '/webinars', changefreq: 'daily', priority: '0.88' },
  { loc: '/academy', changefreq: 'weekly', priority: '0.88' },
  { loc: '/partners', changefreq: 'weekly', priority: '0.82' },
  { loc: '/pricing', changefreq: 'weekly', priority: '0.80' },
  { loc: '/calculators/lot/xauusd', changefreq: 'weekly', priority: '0.88' },
  { loc: '/calculators/lot/eurusd', changefreq: 'weekly', priority: '0.88' },
  { loc: '/calculators/lot/gbpusd', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/lot/usdjpy', changefreq: 'weekly', priority: '0.85' },
  { loc: '/calculators/lot/btcusd', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/pip/xauusd', changefreq: 'weekly', priority: '0.84' },
  { loc: '/calculators/margin/eurusd', changefreq: 'weekly', priority: '0.82' },
  { loc: '/brokers/compare/vantage-markets-institutional-vs-ic-markets-raw-pricing', changefreq: 'weekly', priority: '0.88' },
  { loc: '/brokers/compare/exness-instant-settlement-vs-pepperstone-ecn-desk', changefreq: 'weekly', priority: '0.86' },
  { loc: '/brokers/compare/ic-markets-raw-pricing-vs-exness-instant-settlement', changefreq: 'weekly', priority: '0.86' },
  { loc: '/calendar/usd', changefreq: 'daily', priority: '0.86' },
  { loc: '/calendar/eur', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/gbp', changefreq: 'daily', priority: '0.84' },
  { loc: '/calendar/jpy', changefreq: 'daily', priority: '0.84' },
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
    const sb = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: webinars } = await sb
      .from('webinars')
      .select('id')
      .eq('status', 'published')
      .order('id', { ascending: false });

    (webinars ?? []).forEach((w) => {
      routes.push({ loc: `/webinars/${w.id}`, changefreq: 'weekly', priority: '0.8' });
    });

    const { data: posts } = await sb
      .from('content_posts')
      .select('slug')
      .eq('status', 'published')
      .order('created_at', { ascending: false });

    (posts ?? []).forEach((p) => {
      const loc = `/blog/${p.slug}`;
      if (!routes.some((r) => r.loc === loc)) {
        routes.push({ loc, changefreq: 'weekly', priority: '0.75' });
      }
    });
  } catch {
    // Graceful skip if Supabase unreachable during offline builds
  }

  return routes;
}

function buildXml(urls) {
  const entries = urls.map(u => `
  <url>
    <loc>${escapeXml(BASE_URL + u.loc)}</loc>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}
</urlset>`;
}

console.log('[sitemap] Generating...');
const dynamic = await fetchDynamicRoutes();
const all = [...STATIC_URLS, ...dynamic];
const xml = buildXml(all);
writeFileSync(resolve(__dir, '../public/sitemap.xml'), xml, 'utf-8');
console.log(`[sitemap] Written ${all.length} URLs -> public/sitemap.xml`);

const mdxBlogLines = collectMdxBlogRoutes()
  .map((r) => `- ${BASE_URL}${r.loc}`)
  .join('\n');

const staticLlmsTxt = `# IFXTrades - Institutional Forex Intelligence, Tradebook Pro & Algo Engineering (Est. 2018)

> IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.

## Primary Platforms & Products
- [IFX Tradebook Pro (MT5 Execution Diary)](${BASE_URL}/journal): Cloud MT5 journal ($10/month Starter Pass, 10 free live tickets), pre-execution risk firewall, and behavioral bias analytics.
- [Live Micro News & Desk Scenario Briefs](${BASE_URL}/intelligence): Automated RSS macro wire across XAU/USD, G10 FX, central banks, and Crypto with AI scenario context.
- [Economic Calendar](${BASE_URL}/calendar): Real-time central bank rate decisions and macro release tracker (USD, EUR, GBP, JPY, XAU).
- [Institutional Forex Calculators](${BASE_URL}/calculators): 10 deterministic risk calculators including lot size, pip value, margin, prop firm drawdown, Kelly edge, and swap estimator.
- [Broker Audit Directory](${BASE_URL}/brokers): Multi-regulated ECN spread benchmarks, latency telemetry, and licensing verification.
- [Free Strategy Risk Auditor](${BASE_URL}/auditor): MQL5 & Pine Script audit for prop firm drawdown (<4.5%) and execution hygiene.
- [Custom Algorithm Engineering](${BASE_URL}/algorithms): White-box bespoke MQL5/MT5, MT4, and Python execution architecture.
- [Quantitative Research & Academy](${BASE_URL}/research): Structured multi-lesson trading manuals and systematic research briefs.

## Machine-Readable Feeds & Endpoints
- Sitemap: ${BASE_URL}/sitemap.xml
- Google News Sitemap: ${BASE_URL}/news-sitemap.xml
- Full AI Index: ${BASE_URL}/llms-full.txt
- Live Micro News API: ${BASE_URL}/api/intelligence/news
- Live Calendar API: ${BASE_URL}/api/intelligence/calendar

## Canonical Research Briefs
${mdxBlogLines || '- ' + BASE_URL + '/blog'}
`;

writeFileSync(resolve(__dir, '../public/llms.txt'), staticLlmsTxt, 'utf-8');
console.log('[sitemap] Written static fallback -> public/llms.txt');
