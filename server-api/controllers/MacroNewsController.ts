import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";

export interface MacroNewsItem {
  id: string;
  headline: string;
  summary: string;
  category: string;
  impact: "HIGH" | "MEDIUM" | "LOW" | "UNRATED";
  source: string;
  sourceUrl: string;
  timestamp: string;
  relatedSymbols: string[];
  bias: "BULLISH" | "BEARISH" | "NEUTRAL" | "UNRATED";
}

export class MacroNewsController {
  static async getNews(req: Request, res: Response): Promise<void> {
    const category = String(req.query.category || "all").toLowerCase();
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));
    const since = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    try {
      const { data, error } = await supabase.from("macro_news")
        .select("id, external_id, headline, title, summary, content, description, category, impact, impact_score, source_name, source, source_url, url, link, published_at, affected_pairs, related_symbols, symbols, sentiment, bias")
        .gte("published_at", since).order("published_at", { ascending: false }).limit(limit);
      if (error) throw error;
      let newsItems: MacroNewsItem[] = (Array.isArray(data) ? data : []).filter((item: any) =>
        typeof (item.headline || item.title) === "string" && (item.headline || item.title).trim() &&
        typeof item.published_at === "string" && Number.isFinite(Date.parse(item.published_at))
      ).map((item: any) => {
        const rawImpact = String(item.impact || "").toUpperCase();
        const score = Number(item.impact_score);
        const impact: MacroNewsItem["impact"] = ["HIGH", "MEDIUM", "LOW"].includes(rawImpact)
          ? rawImpact as MacroNewsItem["impact"]
          : Number.isFinite(score) ? (score >= 3 ? "HIGH" : score >= 2 ? "MEDIUM" : "LOW") : "UNRATED";
        const rawBias = String(item.sentiment || item.bias || "").toUpperCase();
        return {
          id: String(item.id || item.external_id || item.published_at),
          headline: String(item.headline || item.title),
          summary: String(item.summary || item.content || item.description || ""),
          category: String(item.category || "macro"),
          impact,
          source: String(item.source_name || item.source || ""),
          sourceUrl: String(item.source_url || item.url || item.link || ""),
          timestamp: String(item.published_at),
          relatedSymbols: Array.isArray(item.affected_pairs) ? item.affected_pairs : Array.isArray(item.related_symbols) ? item.related_symbols : Array.isArray(item.symbols) ? item.symbols : [],
          bias: (["BULLISH", "BEARISH", "NEUTRAL"].includes(rawBias) ? rawBias : "UNRATED") as MacroNewsItem["bias"]
        };
      });
      if (category === "high" || category === "high_impact") newsItems = newsItems.filter(item => item.impact === "HIGH");
      else if (category !== "all") newsItems = newsItems.filter(item => item.category === category);
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
      res.status(200).json({ success: true, count: newsItems.length, status: newsItems.length ? "available" : "empty", news: newsItems });
    } catch (error) {
      console.error("[MacroNews] Source query failed:", error);
      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({ success: false, count: 0, status: "unavailable", news: [], message: "The configured macro news source could not be queried." });
    }
  }
}
