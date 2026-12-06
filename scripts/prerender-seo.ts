import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { injectMetaTags, routeMetaMap } from "../src/utils/seoRoutes";
import { readServerMdxBlogs } from "../server-api/services/mdxRepository";
import { articleSchema, newsArticleSchema } from "../src/utils/structuredData";
import { getOffloadClient } from "../src/lib/db/client";
import { containsForbiddenBranding } from "../server-api/services/validationPipeline";

const SITE_ORIGIN = "https://www.ifxtrades.com";

export interface PrerenderResult {
  totalWritten: number;
  staticRoutes: number;
  blogRoutes: number;
  newsArticleRoutes: number;
  distDir: string;
}

function escapeHtml(value: string): string {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function writeRouteHtml(distDir: string, routePath: string, html: string): void {
  const clean = routePath === "/" ? "" : routePath.replace(/^\/+|\/+$/g, "");
  const targetFile = clean
    ? path.join(distDir, clean, "index.html")
    : path.join(distDir, "index.html");
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, html, "utf-8");
}

async function fetchPublishedTursoArticles(): Promise<
  Array<{ slug: string; title: string; summary: string; image_url?: string; category?: string; published_at?: string }>
> {
  const client = getOffloadClient();
  if (!client) return [];
  try {
    const res = await Promise.race([
      client.execute({
        sql: `SELECT slug, title, summary, image_url, category, published_at
              FROM seo_news_articles
              WHERE status = 'published'
              ORDER BY published_at DESC
              LIMIT 40`,
        args: [],
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    if (!res || !Array.isArray(res.rows)) return [];
    return res.rows
      .map((r) => ({
        slug: String(r.slug || "").trim(),
        title: String(r.title || "").trim(),
        summary: String(r.summary || "").trim(),
        image_url: typeof r.image_url === "string" ? r.image_url : undefined,
        category: typeof r.category === "string" ? r.category : undefined,
        published_at: typeof r.published_at === "string" ? r.published_at : undefined,
      }))
      .filter((r) => r.slug && r.title && !r.slug.includes("/") && !r.slug.includes("..") && !containsForbiddenBranding(r.title));
  } catch {
    return [];
  }
}

export async function prerenderDistDirectory(options?: {
  distDir?: string;
  includeTursoArticles?: boolean;
}): Promise<PrerenderResult> {
  const distDir = options?.distDir || path.resolve(process.cwd(), "dist");
  const templatePath = path.join(distDir, "index.html");
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Missing built index.html at ${templatePath}`);
  }

  const baseTemplate = fs.readFileSync(templatePath, "utf-8");

  // Keep original clean index.html as SPA fallback while also enriching '/'
  const routeKeys = Object.keys(routeMetaMap);
  let staticCount = 0;

  for (const routePath of routeKeys) {
    const html = injectMetaTags(baseTemplate, routePath);
    writeRouteHtml(distDir, routePath, html);
    staticCount += 1;
  }

  // Pre-render multi-region localized landing hubs (MENA, China, Asia, Europe)
  const localeHubs = ["ar", "zh-hans", "de", "fr", "es", "hi"];
  for (const loc of localeHubs) {
    for (const sub of ["", "/intelligence", "/journal", "/calculators", "/academy", "/pricing", "/brokers"]) {
      const locPath = `/${loc}${sub}`;
      const html = injectMetaTags(baseTemplate, locPath);
      writeRouteHtml(distDir, locPath, html);
      staticCount += 1;
    }
  }

  // Pre-render key programmatic calculator tools so AI & Google bots get full tool HTML
  for (const toolSlug of ["lot", "prop", "rr", "hedge", "crypto", "pip", "margin", "kelly", "atr", "compound", "swap"]) {
    const toolPath = `/calculators/${toolSlug}`;
    const html = injectMetaTags(baseTemplate, toolPath);
    writeRouteHtml(distDir, toolPath, html);
    staticCount += 1;
  }

  // Ensure /tradebook and /markets aliases resolve with canonical SEO metadata
  if (!routeMetaMap["/tradebook"]) {
    const tbHtml = injectMetaTags(baseTemplate, "/journal", { canonicalPath: "/journal" });
    writeRouteHtml(distDir, "/tradebook", tbHtml);
    staticCount += 1;
  }
  if (!routeMetaMap["/markets"]) {
    const mkHtml = injectMetaTags(baseTemplate, "/intelligence", { canonicalPath: "/intelligence" });
    writeRouteHtml(distDir, "/markets", mkHtml);
    staticCount += 1;
  }

  // Render Git-backed MDX Blog briefs statically
  const blogs = readServerMdxBlogs();
  let blogCount = 0;
  for (const post of blogs) {
    if (!post.slug || containsForbiddenBranding(post.title)) continue;
    const routePath = `/blog/${post.slug}`;
    const html = injectMetaTags(baseTemplate, routePath, {
      title: `${post.title} | IFXTrades Research`,
      description: post.excerpt || post.subtitle || post.title,
      h1: post.title,
      canonicalPath: routePath,
      ogType: "article",
      imageUrl: post.image_url?.startsWith("http")
        ? post.image_url
        : `${SITE_ORIGIN}${post.image_url || "/generated/blogs/institutional-desk-briefing.webp"}`,
      semanticHtml: `<main data-ssr-shell="1"><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog">Research</a></nav><article><h1>${escapeHtml(post.title)}</h1><p>${escapeHtml(
        post.excerpt || post.subtitle || ""
      )}</p></article><footer><p>IFXTrades Quantitative Research Desk (Est. 2018). IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
      extraSchemas: [
        articleSchema({
          title: post.title,
          content: post.excerpt || post.subtitle || post.title,
          slug: post.slug,
          image_url: post.image_url?.startsWith("http")
            ? post.image_url
            : `${SITE_ORIGIN}${post.image_url || "/generated/blogs/institutional-desk-briefing.webp"}`,
          published_at: post.published_at,
          author_name: post.author,
        }),
      ],
    });
    writeRouteHtml(distDir, routePath, html);
    blogCount += 1;
  }

  // Optionally pre-render published Turso SEO intelligence briefings
  let newsCount = 0;
  if (options?.includeTursoArticles !== false) {
    const articles = await fetchPublishedTursoArticles();
    for (const art of articles) {
      const routePath = `/intelligence/${art.slug}`;
      const canonicalPath = `/intelligence/${encodeURIComponent(art.slug)}`;
      const absImg =
        art.image_url && art.image_url.startsWith("http")
          ? art.image_url
          : `${SITE_ORIGIN}${art.image_url || "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp"}`;
      const html = injectMetaTags(baseTemplate, canonicalPath, {
        title: `${art.title} | IFXTrades Intelligence`,
        description: art.summary || art.title,
        h1: art.title,
        canonicalPath,
        ogType: "article",
        imageUrl: absImg,
        semanticHtml: `<main data-ssr-shell="1"><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/intelligence">Markets</a></nav><article><h1>${escapeHtml(art.title)}</h1><p>${escapeHtml(
          art.summary || ""
        )}</p></article><footer><p>IFXTrades Institutional Macro Wire (Est. 2018). IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`,
        extraSchemas: [
          newsArticleSchema({
            id: art.slug,
            headline: art.title,
            summary: art.summary || art.title,
            url: `${SITE_ORIGIN}${canonicalPath}`,
            imageUrl: absImg,
            publishedAt: art.published_at || new Date().toISOString(),
            section: art.category || "macro",
          }),
        ],
      });
      writeRouteHtml(distDir, routePath, html);
      newsCount += 1;
    }
  }

  return {
    totalWritten: staticCount + blogCount + newsCount,
    staticRoutes: staticCount,
    blogRoutes: blogCount,
    newsArticleRoutes: newsCount,
    distDir,
  };
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  prerenderDistDirectory()
    .then((res) => {
      console.log(
        `[prerender-seo] Pre-rendered ${res.totalWritten} static HTML routes (${res.staticRoutes} core + ${res.blogRoutes} MDX + ${res.newsArticleRoutes} news) into ${res.distDir}`
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("[prerender-seo] Failed:", err);
      process.exit(1);
    });
}
