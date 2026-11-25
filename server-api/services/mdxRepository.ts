/**
 * Node / Server-side Git-Backed MDX Content Repository
 * Uses `gray-matter` over `/content/blogs/*.mdx` and `/content/brokers/*.mdx`
 * with zero database queries for SSR meta tags, API feeds, OG rendering, and Remotion video builds.
 */

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { MdxBlogPost, MdxBrokerProfile } from "../../src/lib/content/mdxEngine";

const ROOT_DIR = process.cwd();
const BLOGS_DIR = path.join(ROOT_DIR, "content", "blogs");
const BROKERS_DIR = path.join(ROOT_DIR, "content", "brokers");

export function readServerMdxBlogs(): MdxBlogPost[] {
  if (!fs.existsSync(BLOGS_DIR)) return [];
  const files = fs.readdirSync(BLOGS_DIR).filter((f) => f.endsWith(".mdx") || f.endsWith(".md"));

  const posts: MdxBlogPost[] = files.map((file) => {
    const slugFallback = file.replace(/\.mdx?$/i, "");
    const raw = fs.readFileSync(path.join(BLOGS_DIR, file), "utf-8");
    const parsed = matter(raw);
    const data = parsed.data || {};
    const slug = String(data.slug || slugFallback);
    const content = parsed.content.trim();
    const excerpt =
      String(data.excerpt || "") ||
      content
        .replace(/[#>*`_\[\]\(\)]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200);

    return {
      slug,
      title: String(data.title || slug),
      bold_headline: String(data.bold_headline || data.subtitle || data.title || slug),
      subtitle: String(data.subtitle || ""),
      category: String(data.category || "Macro Research"),
      published_at: String(data.published_at || "2026-11-24T08:00:00Z"),
      reading_time: String(data.reading_time || `${Math.max(3, Math.ceil(content.split(/\s+/).length / 220))} min read`),
      author: String(data.author || "IFXTrades Quantitative Desk"),
      image_url: String(data.image_url || `/generated/blogs/${slug}.webp`),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      key_insights: Array.isArray(data.key_insights) ? data.key_insights.map(String) : [],
      excerpt,
      body: content,
      featured: Boolean(data.featured),
    };
  });

  return posts.sort(
    (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  );
}

export function readServerMdxBlogBySlug(slug: string): MdxBlogPost | null {
  return readServerMdxBlogs().find((b) => b.slug === slug) || null;
}

export function readServerMdxBrokers(): MdxBrokerProfile[] {
  if (!fs.existsSync(BROKERS_DIR)) return [];
  const files = fs.readdirSync(BROKERS_DIR).filter((f) => f.endsWith(".mdx") || f.endsWith(".md"));

  return files
    .map((file) => {
      const slugFallback = file.replace(/\.mdx?$/i, "");
      const raw = fs.readFileSync(path.join(BROKERS_DIR, file), "utf-8");
      const { data, content } = matter(raw);
      return {
        slug: String(data.slug || slugFallback),
        name: String(data.name || slugFallback),
        tier: String(data.tier || "Tier-1 Regulated"),
        trust_score: Number(data.trust_score || 8.5),
        regulators: Array.isArray(data.regulators) ? data.regulators.map(String) : [],
        license_ids: Array.isArray(data.license_ids) ? data.license_ids.map(String) : [],
        headquarters: String(data.headquarters || "London / Sydney"),
        established_year: Number(data.established_year || 2012),
        min_deposit_usd: Number(data.min_deposit_usd || 100),
        raw_spread_eurusd: Number(data.raw_spread_eurusd || 0.1),
        raw_spread_xauusd: Number(data.raw_spread_xauusd || 0.12),
        commission_per_lot_usd: Number(data.commission_per_lot_usd || 6.0),
        execution_model: String(data.execution_model || "Raw ECN / STP"),
        avg_execution_ms: Number(data.avg_execution_ms || 14),
        max_leverage: String(data.max_leverage || "1:500"),
        platforms: Array.isArray(data.platforms) ? data.platforms.map(String) : ["MT5", "MT4"],
        sponsored_slug: data.sponsored_slug ? String(data.sponsored_slug) : undefined,
        website_url: String(data.website_url || "/partners"),
        summary: String(data.summary || ""),
        audit_notes: String(data.audit_notes || ""),
        pros: Array.isArray(data.pros) ? data.pros.map(String) : [],
        constraints: Array.isArray(data.constraints) ? data.constraints.map(String) : [],
        body: content.trim(),
      };
    })
    .sort((a, b) => b.trust_score - a.trust_score);
}
