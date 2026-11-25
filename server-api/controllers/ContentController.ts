import { Request, Response, NextFunction } from "express";
import { ContentService } from "../services/contentService";
import { logger } from "../config";
import { RedisService } from "../services/redisService";

export const ContentController = {
  /**
   * Fetches published institutional research or blogs.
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

      const posts = await ContentService.getPosts(t, p, l, s);
      
      // Cache for 60 seconds (high-traffic API)
      await RedisService.set(cacheKey, posts, 60);
      
      res.set('X-Cache', 'MISS');
      res.json(posts);
    } catch (err: any) {
      logger.error({ err: err.message, query: req.query }, "ContentController.getPosts Failure");
      next(err);
    }
  },

  /**
   * Fetches a single research post by its unique sovereign slug.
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

      const post = await ContentService.getPostBySlug(slug);
      if (!post) return res.status(404).json({ error: "Intelligence post not found" });
      
      // Cache for 15 minutes as posts rarely change mid-read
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
      res.json({ success: true, data: webinars || [], meta: { count: webinars?.length || 0 } });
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
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.status(200).json(result);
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
