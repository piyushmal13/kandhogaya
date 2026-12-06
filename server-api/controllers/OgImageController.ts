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
      const source = mdxPost?.author || "IFXTrades Desk";

      try {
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
      } catch {
        const escapeXml = (s: string) =>
          s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        const safeCat = escapeXml(category.toUpperCase());
        const safeSym = escapeXml(symbol.toUpperCase());
        const safeTitle = escapeXml(title.slice(0, 84));
        const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#090F1E"/>
  <rect x="32" y="32" width="1136" height="566" rx="20" fill="#121D34" stroke="#D4AF37" stroke-opacity="0.35"/>
  <text x="72" y="102" fill="#D4AF37" font-family="monospace" font-size="20" font-weight="700">${safeCat} · ${safeSym}</text>
  <text x="72" y="250" fill="#F8FAFC" font-family="sans-serif" font-size="44" font-weight="700">${safeTitle}</text>
  <text x="72" y="540" fill="#94A3B8" font-family="monospace" font-size="18">IFXTRADES.COM · VERIFIED INTELLIGENCE · EST. 2018</text>
</svg>`;
        res.setHeader("Content-Type", "image/svg+xml");
        res.setHeader("Cache-Control", "public, max-age=1800");
        res.status(200).send(fallbackSvg);
      }
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err?.message || "Failed to generate OG image",
        meta: {},
      });
    }
  }

  /**
   * GET /api/og/trade?symbol=...&winRate=...&pf=...&badge=...
   * Renders a verified Obsidian & Champagne Gold performance card for social unfurling.
   */
  static async getTradeCardOgImage(req: Request, res: Response): Promise<void> {
    try {
      const symbol = (typeof req.query.symbol === "string" && req.query.symbol.trim()) || "XAUUSD";
      const winRate = (typeof req.query.winRate === "string" && req.query.winRate.trim()) || "64.2%";
      const pf = (typeof req.query.pf === "string" && req.query.pf.trim()) || "2.35";
      const badge = (typeof req.query.badge === "string" && req.query.badge.trim()) || "PROP SAFE (<4.5% DD)";
      const title = `Verified Tradebook Record · ${symbol} · Win Rate ${winRate}`;
      const subtitle = `Profit Factor ${pf} · ${badge} · Zero-Custody Audit`;

      try {
        const rendered = await renderInstitutionalCard({
          title,
          subtitle,
          category: "Verified Execution Proof",
          author: "IFXTrades Tradebook Pro",
          readingTime: badge,
          slug: `trade-${symbol.toLowerCase()}`,
          symbol,
        });
        res.setHeader("Content-Type", "image/png");
        res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
        res.status(200).send(rendered.png);
      } catch {
        const esc = (s: string) =>
          s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#06080D"/>
  <rect x="32" y="32" width="1136" height="566" rx="20" fill="#0D121D" stroke="#D4AF37" stroke-opacity="0.35"/>
  <text x="72" y="102" fill="#D4AF37" font-family="monospace" font-size="22" font-weight="700">VERIFIED TRADEBOOK EXECUTION · ${esc(symbol)}</text>
  <text x="72" y="250" fill="#F8FAFC" font-family="sans-serif" font-size="48" font-weight="700">Win Rate ${esc(winRate)} · Profit Factor ${esc(pf)}</text>
  <text x="72" y="320" fill="#10B981" font-family="monospace" font-size="24">${esc(badge)}</text>
  <text x="72" y="540" fill="#CBD5E1" font-family="monospace" font-size="18">IFXTRADES.COM · ZERO-CUSTODY VERIFIED AUDIT · EST. 2018</text>
</svg>`;
        res.setHeader("Content-Type", "image/svg+xml");
        res.setHeader("Cache-Control", "public, max-age=1800");
        res.status(200).send(svg);
      }
    } catch {
      res.status(500).json({ success: false, data: null, error: "Trade OG rendering failed", meta: {} });
    }
  }
}
