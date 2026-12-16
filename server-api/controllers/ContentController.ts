import { Request, Response, NextFunction } from "express";
import { ContentService } from "../services/contentService";
import { readServerMdxBlogBySlug, readServerMdxBlogs } from "../services/mdxRepository";
import { logger } from "../config";
import { RedisService } from "../services/redisService";
import { getOffloadClient } from "../../src/lib/db/client";
import { readWireArchiveItems, getWireItemById, type WireItem } from "../services/freeNewsWireService";
import {
  getSeoNewsArticleBySlugOrWireId,
  isBlogEligibleWireItem,
  isCleanEditorialText,
  type SeoNewsArticleRecord,
} from "../services/seoEditorialService";
import { resolveUniqueEditorialCover } from "../../src/utils/hqEditorialPhotos";

const DEFAULT_COVER_URL = "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";

interface BlogPostRecord {
  id: string;
  slug: string;
  title: string;
  bold_headline: string;
  subtitle: string;
  category: string;
  content_type: string;
  status: string;
  created_at: string;
  published_at: string;
  reading_time: string;
  author: string;
  author_name: string;
  featured_image: string;
  image_url: string;
  content: string;
  excerpt: string;
  body: string;
  metadata: Record<string, unknown>;
}

function stripMarkdownPreview(text: string, maxLen: number): string {
  return text.replace(/[#>*_`]/g, "").slice(0, maxLen);
}

function toBlogRecord(input: {
  id: string;
  slug: string;
  title: string;
  boldHeadline?: string;
  subtitle?: string;
  excerpt?: string;
  body: string;
  category: string;
  publishedAt: string;
  readingTime?: string;
  author?: string;
  imageUrl?: string;
  metadata?: Record<string, unknown>;
}): BlogPostRecord {
  const readingTime =
    input.readingTime || `${Math.max(2, Math.ceil(input.body.split(/\s+/).filter(Boolean).length / 200))} min read`;
  const cover = input.imageUrl || DEFAULT_COVER_URL;
  const author = input.author || "IFXTrades Market Desk";
  const subtitle = input.subtitle || stripMarkdownPreview(input.body, 140);
  const excerpt = input.excerpt || stripMarkdownPreview(input.body, 200);
  return {
    id: input.id,
    slug: input.slug,
    title: input.title,
    bold_headline: input.boldHeadline || input.title,
    subtitle,
    category: input.category,
    content_type: "blog",
    status: "published",
    created_at: input.publishedAt,
    published_at: input.publishedAt,
    reading_time: readingTime,
    author,
    author_name: author,
    featured_image: cover,
    image_url: cover,
    content: excerpt,
    excerpt,
    body: input.body,
    metadata: {
      reading_time: readingTime,
      ...(input.metadata || {}),
    },
  };
}

function matchesSearchQuery(search: string, ...fields: Array<unknown>): boolean {
  if (!search) return true;
  const q = search.toLowerCase();
  return fields.some((f) => String(f || "").toLowerCase().includes(q));
}

async function readPublishedTursoBlogs(search: string, exactSlug?: string): Promise<BlogPostRecord[]> {
  const client = getOffloadClient();
  if (!client) return [];
  try {
    const res = exactSlug
      ? await client.execute({
          sql: `SELECT id, slug, title, category, cover_url, markdown_body, remotion_props_json, status, created_at FROM generated_blog_drafts WHERE status = 'published' AND slug = ? LIMIT 1`,
          args: [exactSlug],
        })
      : await client.execute(
          `SELECT id, slug, title, category, cover_url, markdown_body, remotion_props_json, status, created_at FROM generated_blog_drafts WHERE status = 'published' ORDER BY created_at DESC LIMIT 30`
        );
    return (res.rows || [])
      .filter((r: any) => {
        const title = String(r.title || "");
        const body = String(r.markdown_body || "");
        return isCleanEditorialText(title, body.slice(0, 300)) && matchesSearchQuery(search, title, r.category);
      })
      .map((r: any) => {
        let meta: Record<string, unknown> = {};
        try {
          meta = JSON.parse(String(r.remotion_props_json || "{}"));
        } catch {
          meta = {};
        }
        const body = String(r.markdown_body || "");
        return toBlogRecord({
          id: String(r.id),
          slug: String(r.slug),
          title: String(r.title),
          category: String(r.category || "Macro Research"),
          publishedAt: String(r.created_at),
          author: typeof meta.author === "string" ? meta.author : "IFXTrades Research Desk",
          imageUrl: String(r.cover_url || DEFAULT_COVER_URL),
          body,
          metadata: {
            symbol: typeof meta.symbol === "string" ? meta.symbol : "XAUUSD",
            key_insights: Array.isArray(meta.insights) ? meta.insights : [],
            source: "cms_turso",
          },
        });
      });
  } catch {
    return [];
  }
}

async function readPublishedSeoBriefsAsBlog(search: string, exactSlug?: string): Promise<BlogPostRecord[]> {
  const client = getOffloadClient();
  if (!client) return [];
  try {
    const res = exactSlug
      ? await client.execute({
          sql: `SELECT id, slug, title, summary, markdown_body, category, impact, image_url, primary_symbol, published_at FROM seo_news_articles WHERE status = 'published' AND slug = ? LIMIT 1`,
          args: [exactSlug],
        })
      : await client.execute(
          `SELECT id, slug, title, summary, markdown_body, category, impact, image_url, primary_symbol, published_at FROM seo_news_articles WHERE status = 'published' ORDER BY published_at DESC LIMIT 20`
        );
    return (res.rows || [])
      .filter((r: any) => {
        const title = String(r.title || "");
        const summary = String(r.summary || "");
        return (
          isBlogEligibleWireItem({
            headline: title,
            summary,
            category: String(r.category || "macro"),
            primary_symbol: (String(r.primary_symbol || "XAUUSD") as WireItem["primary_symbol"]),
          }) && matchesSearchQuery(search, title, summary, r.category)
        );
      })
      .map((r: any) => {
        const body = String(r.markdown_body || r.summary || "");
        const title = String(r.title || "");
        const summaryText = String(r.summary || stripMarkdownPreview(body, 200));
        return toBlogRecord({
          id: String(r.id),
          slug: String(r.slug || r.id),
          title,
          subtitle: summaryText.slice(0, 140),
          excerpt: summaryText.slice(0, 200),
          category: String(r.category || "Macro Intelligence").replace(/_/g, " "),
          publishedAt: String(r.published_at || new Date().toISOString()),
          author: "IFXTrades Market Desk",
          imageUrl: String(r.image_url || DEFAULT_COVER_URL),
          body,
          metadata: {
            symbol: String(r.primary_symbol || "XAUUSD"),
            impact: String(r.impact || "MEDIUM"),
            source: "seo_desk_wire",
          },
        });
      });
  } catch {
    return [];
  }
}

function wireItemToBlogPost(w: WireItem): BlogPostRecord | null {
  if (!isBlogEligibleWireItem(w)) return null;
  const paragraphs = Array.isArray(w.paragraphs) && w.paragraphs.length > 0 ? w.paragraphs : [w.full_body || w.summary || ""];
  const body = paragraphs.filter(Boolean).join("\n\n");
  const excerpt = String(w.summary || body).slice(0, 200);
  const category = String(w.category || "Macro Wire").replace(/_/g, " ");
  return toBlogRecord({
    id: w.id,
    slug: w.id,
    title: w.headline,
    subtitle: String(w.summary || body).slice(0, 140),
    excerpt,
    category,
    publishedAt: w.published_at,
    author: "IFXTrades Market Desk",
    imageUrl: w.image_url || DEFAULT_COVER_URL,
    body,
    metadata: {
      symbol: w.primary_symbol || "XAUUSD",
      impact: w.impact || "MEDIUM",
      tags: ["macro", w.primary_symbol || "XAUUSD", String(w.category || "wire").replace(/_/g, " ")],
      source: "wire_archive",
    },
  });
}

function seoRecordToBlogRecord(r: SeoNewsArticleRecord): BlogPostRecord {
  return toBlogRecord({
    id: r.id,
    slug: r.slug,
    title: r.title,
    subtitle: r.summary.slice(0, 140),
    excerpt: r.summary.slice(0, 200),
    category: r.category.replace(/_/g, " "),
    publishedAt: r.published_at,
    author: r.source_name || "IFXTrades Market Desk",
    imageUrl: r.image_url,
    body: r.markdown_body,
    metadata: {
      symbol: r.primary_symbol,
      impact: r.impact,
      tags: r.keywords,
      faqs: r.faqs,
      source: "seo_desk_wire",
    },
  });
}

function mdxToPostRecord(m: ReturnType<typeof readServerMdxBlogs>[number]): BlogPostRecord {
  return toBlogRecord({
    id: `mdx-${m.slug}`,
    slug: m.slug,
    title: m.title,
    boldHeadline: m.bold_headline,
    subtitle: m.subtitle,
    excerpt: m.excerpt,
    category: m.category,
    publishedAt: m.published_at,
    readingTime: m.reading_time,
    author: m.author,
    imageUrl: m.image_url,
    body: m.body,
    metadata: {
      tags: m.tags,
      key_insights: m.key_insights,
      source: "git_mdx",
    },
  });
}

export const ContentController = {
  /**
   * Fetches published institutional research or blogs (Git MDX + Turso + Supabase).
   */
  getPosts: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { type, page, limit, search } = req.query;
      const t = (type as string) || "blog";
      const p = Number(page || 1);
      const l = Number(limit || 9);
      const s = (search as string) || "";

      const cacheKey = `content_posts:${t}:page_${p}:limit_${l}:search_${encodeURIComponent(s)}`;
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        res.set("X-Cache", "HIT");
        return res.json(cached);
      }

      const mdxPosts = readServerMdxBlogs()
        .filter((m) => matchesSearchQuery(s, m.title, m.excerpt, m.category, m.tags.join(" ")))
        .map(mdxToPostRecord);

      const [tursoPosts, seoBriefPosts, wireRes, fetchedDb] = await Promise.all([
        t === "blog" ? readPublishedTursoBlogs(s) : Promise.resolve([]),
        t === "blog" ? readPublishedSeoBriefsAsBlog(s) : Promise.resolve([]),
        t === "blog"
          ? readWireArchiveItems({
              limit: Math.max(24, l * 3),
              offset: Math.max(0, (p - 1) * l),
              query: s,
            }).catch(() => ({ items: [] as WireItem[], total: 0 }))
          : Promise.resolve({ items: [] as WireItem[], total: 0 }),
        ContentService.getPosts(t, p, l, s).catch(() => []),
      ]);
      const wireBlogPosts = wireRes.items
        .map(wireItemToBlogPost)
        .filter((item): item is BlogPostRecord => item !== null);
      const dbPosts = (Array.isArray(fetchedDb) ? fetchedDb : []).filter((item: any) =>
        isCleanEditorialText(String(item?.title || ""), String(item?.body || item?.content || "").slice(0, 300))
      );

      const normalizeTitleKey = (raw: unknown): string =>
        String(raw || "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, " ")
          .trim()
          .slice(0, 52);

      const seenSlugs = new Set<string>();
      const seenTitles = new Set<string>();
      const usedImageKeys = new Set<string>();

      const rawPool =
        p <= 1
          ? [...mdxPosts, ...tursoPosts, ...seoBriefPosts, ...dbPosts, ...wireBlogPosts]
          : [...wireBlogPosts, ...dbPosts];

      const isCuratedPlaybook = (post: BlogPostRecord): boolean => {
        const src = String((post.metadata as any)?.source || "");
        const slug = String(post.slug || "");
        return src === "git_mdx" || src === "cms_turso" || slug.startsWith("daily-");
      };

      const deduped = rawPool
        .filter((item) => {
          const slug = String(item.slug || item.id || "").toLowerCase();
          const titleKey = normalizeTitleKey(item.title);
          if (!slug || seenSlugs.has(slug)) return false;
          if (titleKey && seenTitles.has(titleKey)) return false;
          seenSlugs.add(slug);
          if (titleKey) seenTitles.add(titleKey);
          return true;
        })
        .sort((a, b) => {
          const rankDiff = (isCuratedPlaybook(b) ? 1 : 0) - (isCuratedPlaybook(a) ? 1 : 0);
          if (p <= 1 && rankDiff !== 0) return rankDiff;
          const tb = Date.parse(String(b.published_at || b.created_at || "")) || 0;
          const ta = Date.parse(String(a.published_at || a.created_at || "")) || 0;
          return tb - ta;
        });

      // Guarantee unique, high-resolution, non-repeating cover imagery across every card
      const merged = deduped.slice(0, l).map((post) => {
        const uniqueCover = resolveUniqueEditorialCover(
          post.image_url || post.featured_image,
          post.category,
          post.title || post.slug,
          usedImageKeys,
          1400,
          "webp"
        );
        return {
          ...post,
          image_url: uniqueCover,
          featured_image: uniqueCover,
        };
      });

      await RedisService.set(cacheKey, merged, 30);

      res.set("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
      res.set("X-Cache", "MISS");
      res.json(merged);
    } catch (err: any) {
      logger.error({ err: err.message, query: req.query }, "ContentController.getPosts Failure");
      next(err);
    }
  },

  /**
   * Fetches a single research post by its unique sovereign slug (Turso + Git MDX + Supabase).
   */
  getPostBySlug: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { slug } = req.params;

      const cacheKey = `content_slug:${slug}`;
      const cached = await RedisService.get(cacheKey);
      if (cached) {
        res.set("X-Cache", "HIT");
        return res.json(cached);
      }

      const sendHit = async (payload: unknown, ttl: number) => {
        await RedisService.set(cacheKey, payload, ttl);
        res.set("X-Cache", "MISS");
        return res.json(payload);
      };

      const [tursoList, seoBriefList] = await Promise.all([
        readPublishedTursoBlogs("", slug),
        readPublishedSeoBriefsAsBlog("", slug),
      ]);
      const tursoMatch = tursoList[0] || seoBriefList[0];
      if (tursoMatch) return sendHit(tursoMatch, 180);

      const seoDirect = await getSeoNewsArticleBySlugOrWireId(slug).catch(() => null);
      if (seoDirect && isCleanEditorialText(seoDirect.title, seoDirect.summary)) {
        return sendHit(seoRecordToBlogRecord(seoDirect), 180);
      }

      const wireItem = await getWireItemById(slug).catch(() => null);
      const wireRecord = wireItem ? wireItemToBlogPost(wireItem) : null;
      if (wireRecord) return sendHit(wireRecord, 180);

      const mdx = readServerMdxBlogBySlug(slug);
      if (mdx) return sendHit(mdxToPostRecord(mdx), 900);

      const post = await ContentService.getPostBySlug(slug);
      if (
        !post ||
        !isCleanEditorialText(String(post.title || ""), String(post.body || post.content || "").slice(0, 300))
      ) {
        return res.status(404).json({ error: "Intelligence post not found" });
      }

      return sendHit(post, 900);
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
