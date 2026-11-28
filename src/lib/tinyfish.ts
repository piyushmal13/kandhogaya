import * as cheerio from "cheerio";

export interface TinyFishArticleExtract {
  url: string;
  title: string;
  paragraphs: string[];
  summary: string;
  imageUrl?: string;
  provider: "tinyfish" | "cheerio-fallback";
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 60);
}

/**
 * Extracts clean, multi-paragraph journalistic content from a source URL.
 * Uses TinyFish Web Agent API when process.env.TINYFISH_API_KEY is configured,
 * and falls back deterministically to Cheerio HTML parsing on missing key or error.
 */
export async function extractJournalismFromUrl(
  url: string,
  fallbackTitle = "Macro Market Briefing",
  fallbackSummary = ""
): Promise<TinyFishArticleExtract> {
  if (!url || !/^https?:\/\//i.test(url)) {
    return {
      url: url || "",
      title: fallbackTitle,
      paragraphs: fallbackSummary ? [fallbackSummary] : [],
      summary: fallbackSummary,
      provider: "cheerio-fallback",
    };
  }

  const apiKey = process.env.TINYFISH_API_KEY;
  if (apiKey && apiKey.trim().length > 0) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetch("https://agent.tinyfish.ai/v1/automation/run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey.trim(),
        },
        body: JSON.stringify({
          url,
          goal: "Extract the full article headline and main journalistic body paragraphs as clean plain text without ads or navigation.",
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        const rawText =
          (typeof json.result === "string" && json.result) ||
          (typeof json.text === "string" && json.text) ||
          (typeof json.content === "string" && json.content) ||
          "";
        const paragraphs = splitParagraphs(rawText).slice(0, 8);
        if (paragraphs.length >= 2) {
          return {
            url,
            title: fallbackTitle,
            paragraphs,
            summary: paragraphs[0],
            provider: "tinyfish",
          };
        }
      }
    } catch {
      // Fall through cleanly to Cheerio static extraction
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, {
      headers: {
        "User-Agent": "IFXTrades-Editorial-Desk/1.0 (+https://www.ifxtrades.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const html = await res.text();
      const $ = cheerio.load(html);
      const ogImage =
        $('meta[property="og:image:secure_url"]').attr("content") ||
        $('meta[property="og:image"]').attr("content") ||
        $('meta[name="twitter:image"]').attr("content") ||
        "";
      $("script, style, nav, footer, header, aside, form").remove();
      const pageTitle = $("h1").first().text().trim() || $("title").text().trim() || fallbackTitle;
      const paragraphs: string[] = [];
      $("article p, main p, p").each((_, el) => {
        const txt = $(el).text().replace(/\s+/g, " ").trim();
        if (txt.length >= 60 && paragraphs.length < 8 && !paragraphs.includes(txt)) {
          paragraphs.push(txt);
        }
      });

      if (paragraphs.length > 0 || ogImage) {
        return {
          url,
          title: pageTitle,
          paragraphs,
          summary: paragraphs[0] || fallbackSummary,
          imageUrl: ogImage && /^https:\/\//i.test(ogImage.trim()) ? ogImage.trim() : undefined,
          provider: "cheerio-fallback",
        };
      }
    }
  } catch {
    // Graceful fallback below
  }

  return {
    url,
    title: fallbackTitle,
    paragraphs: fallbackSummary ? [fallbackSummary] : [],
    summary: fallbackSummary,
    provider: "cheerio-fallback",
  };
}
