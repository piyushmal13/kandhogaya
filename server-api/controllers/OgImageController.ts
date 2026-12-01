/**
 * Dynamic & Static Institutional OG Image Controller
 * Route: GET /api/og/blog?slug=...&title=...&category=...
 * Zero external paid APIs — uses local Satori + Resvg + Sharp pipeline.
 */

import { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { readServerMdxBlogBySlug } from "../services/mdxRepository";
import { renderInstitutionalCard } from "../../scripts/generate-blog-images";

export class OgImageController {
  static async getBlogOgImage(req: Request, res: Response): Promise<void> {
    try {
      const slug = typeof req.query.slug === "string" ? req.query.slug.trim() : "";
      const format = req.query.format === "png" ? "png" : "webp";

      if (slug) {
        const prebuiltWebp = path.join(process.cwd(), "public", "generated", "blogs", `${slug}.webp`);
        if (format === "webp" && fs.existsSync(prebuiltWebp)) {
          res.setHeader("Content-Type", "image/webp");
          res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=86400");
          res.send(fs.readFileSync(prebuiltWebp));
          return;
        }
      }

      const mdxPost = slug ? readServerMdxBlogBySlug(slug) : null;
      const title =
        mdxPost?.title ||
        (typeof req.query.title === "string" && req.query.title.trim()) ||
        "IFXTrades Institutional Research";
      const subtitle =
        mdxPost?.subtitle ||
        (typeof req.query.subtitle === "string" ? req.query.subtitle.trim() : "") ||
        "Quantitative Market Research, Economic Calendar & Execution Architecture";
      const category =
        mdxPost?.category ||
        (typeof req.query.category === "string" && req.query.category.trim()) ||
        "Institutional Desk";
      const symbol =
        (typeof req.query.symbol === "string" && req.query.symbol.trim()) || "MULTI-ASSET";
      const source =
        mdxPost?.author ||
        (typeof req.query.source === "string" && req.query.source.trim()) ||
        "IFXTrades Desk";

      const rendered = await renderInstitutionalCard({
        title,
        subtitle,
        category,
        author: source,
        readingTime: mdxPost?.reading_time || "Desk Brief",
        slug,
        symbol,
      });

      res.setHeader("Content-Type", format === "webp" ? "image/webp" : "image/png");
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
      res.status(200).send(format === "webp" ? rendered.webp : rendered.png);
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err?.message || "Failed to generate OG image",
        meta: {},
      });
    }
  }
}
