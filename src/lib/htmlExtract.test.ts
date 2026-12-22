import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decodeHtmlEntities,
  extractFirstElementText,
  extractImagesFromHtml,
  extractMetaImageCandidates,
  extractParagraphsFromHtml,
  stripTagsToText,
} from "./htmlExtract";
import { extractJournalismFromUrl } from "./tinyfish";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("htmlExtract — dependency-free HTML metadata and article extraction", () => {
  it("decodes entities and strips scripts, styles, nav, and footer before reading paragraphs", () => {
    const html = `
      <html>
        <head>
          <meta content="https://cdn.example.com/tw.jpg" name="twitter:image" />
          <meta property="og:image" content="https://cdn.example.com/og.jpg?a=1&amp;b=2" />
          <meta property="og:image:secure_url" content="https://cdn.example.com/secure.jpg" />
          <title>Fed Hold Rates &amp; Dollar Move</title>
        </head>
        <body>
          <nav><p>Ignore menu paragraph with lots of navigation words in the bar.</p></nav>
          <main>
            <div class="article-body">
              <div><p>First institutional paragraph explaining EUR/USD swap basis shifts cleanly.</p></div>
              <p>Second paragraph detailing US treasury real yield differential effects on spot gold.</p>
              <p>Third paragraph reviewing central bank policy communication and forward curve moves.</p>
            </div>
          </main>
          <script>window.secret = "<p>injected script paragraph</p>";</script>
          <footer><p>All rights reserved footer text should be excluded from body extraction.</p></footer>
        </body>
      </html>
    `;

    expect(extractMetaImageCandidates(html)).toEqual([
      "https://cdn.example.com/secure.jpg",
      "https://cdn.example.com/og.jpg?a=1&b=2",
      "https://cdn.example.com/tw.jpg",
    ]);
    expect(extractFirstElementText(html, "title")).toBe("Fed Hold Rates & Dollar Move");

    const { paragraphs, cleanedHtml } = extractParagraphsFromHtml(html, {
      preferArticleContainers: true,
    });
    expect(paragraphs).toHaveLength(3);
    expect(paragraphs[0]).toContain("First institutional paragraph");
    expect(cleanedHtml).not.toContain("injected script paragraph");
    expect(stripTagsToText("<p>Hello &ldquo;FX&rdquo;&#39;s</p>")).toBe('Hello "FX"\'s');
    expect(decodeHtmlEntities("A &amp; B &#65; &#x42;")).toBe("A & B A B");
  });

  it("extracts article-scoped images and lazy attributes cleanly", () => {
    const html = `
      <header><img src="https://cdn.example.com/logo.png" /></header>
      <article>
        <img width="1" height="1" src="https://cdn.example.com/pixel.png" />
        <img data-lazy-src="https://cdn.example.com/chart.webp" width="1200" height="675" />
      </article>
    `;
    const scoped = extractImagesFromHtml(html, true);
    expect(scoped).toHaveLength(2);
    expect(scoped[1].src).toBe("https://cdn.example.com/chart.webp");
  });

  it("runs tinyfish static HTML fallback cleanly without external HTML DOM dependencies", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          `<html><head><meta property="og:image" content="https://cdn.example.com/hero.jpg"></head>
           <body><h1>BoJ Yield Curve Briefing</h1>
           <article><p>${"Japanese government bond yields climbed as traders repriced upcoming policy meetings across Tokyo desks.".repeat(1)}</p></article>
           </body></html>`,
          { status: 200, headers: { "content-type": "text/html" } }
        )
      )
    );

    const extracted = await extractJournalismFromUrl("https://93.184.216.34/briefing", "Fallback");
    expect(extracted.provider).toBe("cheerio-fallback");
    expect(extracted.title).toBe("BoJ Yield Curve Briefing");
    expect(extracted.imageUrl).toBe("https://cdn.example.com/hero.jpg");
    expect(extracted.paragraphs[0]).toContain("Japanese government bond yields");
  });
});
