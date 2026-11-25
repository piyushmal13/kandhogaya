import { Request, Response, NextFunction } from "express";
import { ContentService } from "../services/contentService";
import { readServerMdxBlogBySlug, readServerMdxBlogs } from "../services/mdxRepository";
import { logger } from "../config";
import { RedisService } from "../services/redisService";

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

      let dbPosts: any[] = [];
      try {
        const fetched = await ContentService.getPosts(t, p, l, s);
        if (Array.isArray(fetched)) dbPosts = fetched;
      } catch {
        dbPosts = [];
      }

      const seenSlugs = new Set(mdxPosts.map((m) => m.slug));
      const merged = p <= 1 ? [...mdxPosts, ...dbPosts.filter((d) => !seenSlugs.has(d.slug))].slice(0, l) : dbPosts;

      await RedisService.set(cacheKey, merged, 60);
      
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
      res.json(webinars);
    } catch (err: any) {
      logger.error({ err: err.message }, "ContentController.getWebinars Failure");
      next(err);
    }
  },

  /**
   * Registers a user for a webinar.
   */
  registerWebinar: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { webinar_id, name, email } = req.body;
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
      res.json(products);
    } catch (err: any) {
      logger.error({ err: err.message }, "ContentController.getProducts Failure");
      next(err);
    }
  }
};
