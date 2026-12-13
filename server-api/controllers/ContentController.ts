import { Request, Response, NextFunction } from "express";
import { ContentService } from "../services/contentService";
import { readServerMdxBlogBySlug, readServerMdxBlogs } from "../services/mdxRepository";
import { logger } from "../config";
import { RedisService } from "../services/redisService";
import { getOffloadClient } from "../../src/lib/db/client";
import { readWireArchiveItems, getWireItemById, type WireItem } from "../services/freeNewsWireService";

async function readPublishedTursoBlogs(search: string) {
  const client = getOffloadClient();
  if (!client) return [];
  try {
    const res = await client.execute(
      `SELECT id, slug, title, category, cover_url, markdown_body, remotion_props_json, status, created_at FROM generated_blog_drafts WHERE status = 'published' ORDER BY created_at DESC LIMIT 30`
    );
    return (res.rows || [])
      .filter((r: any) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return String(r.title || "").toLowerCase().includes(q) || String(r.category || "").toLowerCase().includes(q);
      })
      .map((r: any) => {
        let meta: Record<string, unknown> = {};
        try {
          meta = JSON.parse(String(r.remotion_props_json || "{}"));
        } catch {
          meta = {};
        }
      const body = String(r.markdown_body || "");
      return {
        id: String(r.id),
        slug: String(r.slug),
        title: String(r.title),
        bold_headline: String(r.title),
        subtitle: body.replace(/[#>*_`]/g, "").slice(0, 140),
        category: String(r.category || "Macro Research"),
        content_type: "blog",
        status: "published",
        published_at: String(r.created_at),
        reading_time: `${Math.max(2, Math.ceil(body.split(/\s+/).length / 200))} min read`,
        author: typeof meta.author === "string" ? meta.author : "IFXTrades Research Desk",
        image_url: String(r.cover_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp"),
        excerpt: body.replace(/[#>*_`]/g, "").slice(0, 200),
        body,
        metadata: {
          symbol: typeof meta.symbol === "string" ? meta.symbol : "XAUUSD",
          key_insights: Array.isArray(meta.insights) ? meta.insights : [],
          source: "cms_turso",
        },
      };
    });
  } catch {
    return [];
  }
}

async function readPublishedSeoBriefsAsBlog(search: string) {
  const client = getOffloadClient();
  if (!client) return [];
  try {
    const res = await client.execute(
      `SELECT id, slug, headline, summary, full_body, category, impact, image_url, primary_symbol, published_at, created_at FROM seo_news_articles WHERE status = 'published' ORDER BY COALESCE(published_at, created_at) DESC LIMIT 20`
    );
    return (res.rows || [])
      .filter((r: any) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
          String(r.headline || "").toLowerCase().includes(q) ||
          String(r.summary || "").toLowerCase().includes(q) ||
          String(r.category || "").toLowerCase().includes(q)
        );
      })
      .map((r: any) => {
        const body = String(r.full_body || r.summary || "");
        const title = String(r.headline || "");
        return {
          id: String(r.id),
          slug: String(r.slug || r.id),
          title,
          bold_headline: title,
          subtitle: String(r.summary || body.replace(/[#>*_`]/g, "")).slice(0, 140),
          category: String(r.category || "Macro Intelligence").replace(/_/g, " "),
          content_type: "blog",
          status: "published",
          published_at: String(r.published_at || r.created_at),
          reading_time: `${Math.max(2, Math.ceil(body.split(/\s+/).length / 200))} min read`,
          author: "IFXTrades Market Desk",
          image_url: String(r.image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp"),
          excerpt: String(r.summary || body.replace(/[#>*_`]/g, "")).slice(0, 200),
          body,
          metadata: {
            symbol: String(r.primary_symbol || "XAUUSD"),
            impact: String(r.impact || "MEDIUM"),
            source: "seo_desk_wire",
          },
        };
      });
  } catch {
    return [];
  }
}

function wireItemToBlogPost(w: WireItem) {
  const paragraphs = Array.isArray(w.paragraphs) && w.paragraphs.length > 0 ? w.paragraphs : [w.full_body || w.summary || ""];
  const body = paragraphs.filter(Boolean).join("\n\n");
  const excerpt = String(w.summary || body).slice(0, 200);
  const readingTime = `${Math.max(2, Math.ceil(body.split(/\s+/).length / 200))} min read`;
  const cover = w.image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";
  return {
    id: w.id,
    slug: w.id,
    title: w.headline,
    bold_headline: w.headline,
    subtitle: String(w.summary || body).slice(0, 140),
    category: String(w.category || "Macro Wire").replace(/_/g, " "),
    content_type: "blog",
    status: "published",
    created_at: w.published_at,
    published_at: w.published_at,
    reading_time: readingTime,
    author: "IFXTrades Market Desk",
    author_name: "IFXTrades Market Desk",
    featured_image: cover,
    image_url: cover,
    content: excerpt,
    excerpt,
    body,
    metadata: {
      symbol: w.primary_symbol || "XAUUSD",
      impact: w.impact || "MEDIUM",
      reading_time: readingTime,
      tags: ["macro", w.primary_symbol || "XAUUSD", String(w.category || "wire").replace(/_/g, " ")],
      source: "wire_archive",
    },
  };
}

function mdxToPostRecord(m: ReturnType<typeof readServerMdxBlogs>[number]) {
  return {
    id: `mdx-${m.slug}`,
    slug: m.slug,
    title: m.title,
    bold_headline: m.bold_headline,
    subtitle: m.subtitle,
    category: m.category,
    content_type: "blog",
    status: "published",
    published_at: m.published_at,
    reading_time: m.reading_time,
    author: m.author,
    image_url: m.image_url,
    excerpt: m.excerpt,
    body: m.body,
    metadata: {
      tags: m.tags,
      key_insights: m.key_insights,
      source: "git_mdx",
    },
  };
}

export const ContentController = {
  /**
   * Fetches published institutional research or blogs (Git MDX + Supabase).
   */
  getPosts: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { type, page, limit, search } = req.query;
      const t = type as string || 'blog';
      const p = Number(page || 1);
      const l = Number(limit || 9);
      const s = search as string || "";

      const cacheKey = `content_posts:${t}:page_${p}:limit_${l}:search_${encodeURIComponent(s)}`;
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        res.set('X-Cache', 'HIT');
        return res.json(cached);
      }

      const mdxPosts = readServerMdxBlogs()
        .filter((m) => !s || `${m.title} ${m.excerpt} ${m.category} ${m.tags.join(" ")}`.toLowerCase().includes(s.toLowerCase()))
        .map(mdxToPostRecord);

      const [tursoPosts, seoBriefPosts, wireRes, fetchedDb] = await Promise.all([
        t === "blog" ? readPublishedTursoBlogs(s) : Promise.resolve([]),
        t === "blog" ? readPublishedSeoBriefsAsBlog(s) : Promise.resolve([]),
        t === "blog"
          ? readWireArchiveItems({
              limit: Math.max(8, l),
              offset: Math.max(0, (p - 1) * l),
              query: s,
            }).catch(() => ({ items: [] as WireItem[], total: 0 }))
          : Promise.resolve({ items: [] as WireItem[], total: 0 }),
        ContentService.getPosts(t, p, l, s).catch(() => []),
      ]);
      const wireBlogPosts = wireRes.items.map(wireItemToBlogPost);
      const dbPosts = Array.isArray(fetchedDb) ? fetchedDb : [];

      const seenSlugs = new Set<string>();
      const combined = (p <= 1
        ? [...tursoPosts, ...seoBriefPosts, ...wireBlogPosts, ...mdxPosts, ...dbPosts]
        : [...wireBlogPosts, ...dbPosts]
      )
        .filter((item) => {
          const slug = String(item.slug || item.id || "").toLowerCase();
          if (!slug || seenSlugs.has(slug)) return false;
          seenSlugs.add(slug);
          return true;
        })
        .sort((a, b) => {
          const tb = Date.parse(String(b.published_at || b.created_at || "")) || 0;
          const ta = Date.parse(String(a.published_at || a.created_at || "")) || 0;
          return tb - ta;
        });
      const merged = p <= 1 ? combined.slice(0, l) : combined.slice(0, l);

      await RedisService.set(cacheKey, merged, 30);

      res.set('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=300');
      res.set('X-Cache', 'MISS');
      res.json(merged);
    } catch (err: any) {
      logger.error({ err: err.message, query: req.query }, "ContentController.getPosts Failure");
      next(err);
    }
  },

  /**
   * Fetches a single research post by its unique sovereign slug (Git MDX + Supabase).
   */
  getPostBySlug: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { slug } = req.params;

      const cacheKey = `content_slug:${slug}`;
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        res.set('X-Cache', 'HIT');
        return res.json(cached);
      }

      const [tursoList, seoBriefList] = await Promise.all([
        readPublishedTursoBlogs(""),
        readPublishedSeoBriefsAsBlog(""),
      ]);
      const tursoMatch = tursoList.find((p) => p.slug === slug) || seoBriefList.find((p) => p.slug === slug);
      if (tursoMatch) {
        await RedisService.set(cacheKey, tursoMatch, 180);
        res.set("X-Cache", "MISS");
        return res.json(tursoMatch);
      }

      const wireItem = await getWireItemById(slug).catch(() => null);
      if (wireItem) {
        const record = wireItemToBlogPost(wireItem);
        await RedisService.set(cacheKey, record, 180);
        res.set("X-Cache", "MISS");
        return res.json(record);
      }

      const mdx = readServerMdxBlogBySlug(slug);
      if (mdx) {
        const record = mdxToPostRecord(mdx);
        await RedisService.set(cacheKey, record, 900);
        res.set('X-Cache', 'MISS');
        return res.json(record);
      }

      const post = await ContentService.getPostBySlug(slug);
      if (!post) return res.status(404).json({ error: "Intelligence post not found" });

      await RedisService.set(cacheKey, post, 900);

      res.set('X-Cache', 'MISS');
      res.json(post);
    } catch (err: any) {
      logger.error({ err: err.message, slug: req.params.slug }, "ContentController.getPostBySlug Failure");
      next(err);
    }
  },

  /**
   * Fetches upcoming and past institutional webinars.
   */
  getWebinars: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const webinars = await ContentService.getWebinars();
      res.set('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=120');
      res.json(webinars);
    } catch (err: any) {
      logger.error({ err: err.message }, "ContentController.getWebinars Failure");
      next(err);
    }
  },

  /**
   * Registers a user for a webinar and captures the registration into CRM.
   */
  registerWebinar: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { webinar_id, name, email } = req.body || {};
      const { captureLead } = await import("../services/leadIntakeService");
      if (email) {
        await captureLead({
          email: String(email),
          full_name: typeof name === "string" ? name : undefined,
          lead_type: "webinar",
          source_channel: "webinar_register_legacy",
          metadata: { webinar_id: webinar_id || null },
        }).catch(() => null);
      }
      const result = await ContentService.registerForWebinar(webinar_id, name, email);
      res.json(result);
    } catch (err: any) {
      logger.error({ err: err.message, body: req.body }, "ContentController.registerWebinar Failure");
      next(err);
    }
  },

  /**
   * Fetches the institutional product catalog.
   */
  getProducts: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const products = await ContentService.getProducts();
      res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=900');
      res.json(products);
    } catch (err: any) {
      logger.error({ err: err.message }, "ContentController.getProducts Failure");
      next(err);
    }
  }
};
