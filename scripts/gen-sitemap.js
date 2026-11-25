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
  { loc: '/academy', changefreq: 'weekly', priority: '0.85' },
  { loc: '/partners', changefreq: 'weekly', priority: '0.82' },
  { loc: '/pricing', changefreq: 'weekly', priority: '0.80' },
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
