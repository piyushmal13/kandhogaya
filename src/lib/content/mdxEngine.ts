/**
 * IFXTrades Git-Backed MDX Content Engine
 * Zero Supabase database reads, infinite Git storage, works identically in
 * browser Vite SPA bundle and SSR/Node tooling without Buffer polyfills.
 */

export interface MdxBlogPost {
  slug: string;
  title: string;
  bold_headline: string;
  subtitle: string;
  category: string;
  published_at: string;
  reading_time: string;
  author: string;
  image_url: string;
  tags: string[];
  key_insights: string[];
  excerpt: string;
  body: string;
  featured?: boolean;
}

export interface MdxBrokerProfile {
  slug: string;
  name: string;
  tier: string;
  trust_score: number;
  regulators: string[];
  license_ids: string[];
  headquarters: string;
  established_year: number;
  min_deposit_usd: number;
  raw_spread_eurusd: number;
  raw_spread_xauusd: number;
  commission_per_lot_usd: number;
  execution_model: string;
  avg_execution_ms: number;
  max_leverage: string;
  platforms: string[];
  sponsored_slug?: string;
  website_url: string;
  summary: string;
  audit_notes: string;
  pros: string[];
  constraints: string[];
  body: string;
}

/**
 * Dependency-free YAML-like frontmatter parser safe for browser + Vitest + Node.
 */
export function parseFrontmatter(raw: string): { data: Record<string, any>; content: string } {
  const trimmed = raw.trimStart();
  if (!trimmed.startsWith("---")) {
    return { data: {}, content: raw };
  }
  const endIdx = trimmed.indexOf("\n---", 3);
  if (endIdx === -1) {
    return { data: {}, content: raw };
  }

  const fmBlock = trimmed.slice(3, endIdx).trim();
  const content = trimmed.slice(endIdx + 4).trim();
  const data: Record<string, any> = {};

  let currentArrayKey: string | null = null;

  for (const rawLine of fmBlock.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim() || line.trim().startsWith("#")) continue;

    if (/^\s*-\s+/.test(line) && currentArrayKey) {
      const itemVal = line.replace(/^\s*-\s+/, "").trim().replace(/^["']|["']$/g, "");
      if (!Array.isArray(data[currentArrayKey])) data[currentArrayKey] = [];
      data[currentArrayKey].push(itemVal);
      continue;
    }

    currentArrayKey = null;
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const key = line.slice(0, colonIdx).trim();
    const valRaw = line.slice(colonIdx + 1).trim();

    if (valRaw === "") {
      currentArrayKey = key;
      data[key] = [];
      continue;
    }

    if (valRaw.startsWith("[") && valRaw.endsWith("]")) {
      data[key] = valRaw
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
      continue;
    }

    if (valRaw === "true") {
      data[key] = true;
      continue;
    }
    if (valRaw === "false") {
      data[key] = false;
      continue;
    }
    if (/^-?\d+(\.\d+)?$/.test(valRaw)) {
      data[key] = Number(valRaw);
      continue;
    }

    data[key] = valRaw.replace(/^["']|["']$/g, "");
  }

  return { data, content };
}

const rawBlogModules = import.meta.glob("/content/blogs/*.mdx", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const rawBrokerModules = import.meta.glob("/content/brokers/*.mdx", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export function getAllMdxBlogs(): MdxBlogPost[] {
  const items: MdxBlogPost[] = Object.entries(rawBlogModules).map(([filePath, raw]) => {
    const filenameSlug = filePath.split("/").pop()?.replace(/\.mdx$/i, "") || "post";
    const { data, content } = parseFrontmatter(raw);
    const slug = String(data.slug || filenameSlug);
    const plainExcerpt =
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
      tags: Array.isArray(data.tags) ? data.tags : [],
      key_insights: Array.isArray(data.key_insights) ? data.key_insights : [],
      excerpt: plainExcerpt,
      body: content,
      featured: Boolean(data.featured),
    };
  });

  return items.sort(
    (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  );
}

export function getMdxBlogBySlug(slug: string): MdxBlogPost | null {
  return getAllMdxBlogs().find((p) => p.slug === slug) || null;
}

export function getAllMdxBrokers(): MdxBrokerProfile[] {
  const items: MdxBrokerProfile[] = Object.entries(rawBrokerModules).map(([filePath, raw]) => {
    const filenameSlug = filePath.split("/").pop()?.replace(/\.mdx$/i, "") || "broker";
    const { data, content } = parseFrontmatter(raw);
    return {
      slug: String(data.slug || filenameSlug),
      name: String(data.name || filenameSlug),
      tier: String(data.tier || "Tier-1 Regulated"),
      trust_score: Number(data.trust_score || 8.5),
      regulators: Array.isArray(data.regulators) ? data.regulators : [],
      license_ids: Array.isArray(data.license_ids) ? data.license_ids : [],
      headquarters: String(data.headquarters || "London / Sydney"),
      established_year: Number(data.established_year || 2012),
      min_deposit_usd: Number(data.min_deposit_usd || 100),
      raw_spread_eurusd: Number(data.raw_spread_eurusd || 0.1),
      raw_spread_xauusd: Number(data.raw_spread_xauusd || 0.12),
      commission_per_lot_usd: Number(data.commission_per_lot_usd || 6.0),
      execution_model: String(data.execution_model || "Raw ECN / STP"),
      avg_execution_ms: Number(data.avg_execution_ms || 14),
      max_leverage: String(data.max_leverage || "1:500 (Pro) / 1:30 (Regulated)"),
      platforms: Array.isArray(data.platforms) ? data.platforms : ["MT5", "MT4"],
      sponsored_slug: data.sponsored_slug ? String(data.sponsored_slug) : undefined,
      website_url: String(data.website_url || "/partners"),
      summary: String(data.summary || ""),
      audit_notes: String(data.audit_notes || ""),
      pros: Array.isArray(data.pros) ? data.pros : [],
      constraints: Array.isArray(data.constraints) ? data.constraints : [],
      body: content,
    };
  });

  return items.sort((a, b) => b.trust_score - a.trust_score);
}
