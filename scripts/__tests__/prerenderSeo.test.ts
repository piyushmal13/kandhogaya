import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { prerenderDistDirectory } from "../prerender-seo";

describe("prerenderDistDirectory", () => {
  let tempDir = "";

  afterEach(() => {
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    tempDir = "";
  });

  it("writes static route HTML shells, preserves SPA fallback without 404.html, and injects canonical tags", async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ifx-prerender-"));
    const templateHtml =
      '<!doctype html><html lang="en"><head><title>IFXTrades</title></head><body><div id="root"></div></body></html>';
    fs.writeFileSync(path.join(tempDir, "index.html"), templateHtml, "utf-8");

    const result = await prerenderDistDirectory({
      distDir: tempDir,
      includeTursoArticles: false,
    });

    expect(result.staticRoutes).toBeGreaterThan(5);
    expect(result.newsArticleRoutes).toBe(0);
    expect(result.totalWritten).toBe(result.staticRoutes + result.blogRoutes);

    const journalFile = path.join(tempDir, "journal", "index.html");
    const academyFile = path.join(tempDir, "academy", "index.html");
    const tradebookFile = path.join(tempDir, "tradebook", "index.html");

    expect(fs.existsSync(journalFile)).toBe(true);
    expect(fs.existsSync(academyFile)).toBe(true);
    expect(fs.existsSync(tradebookFile)).toBe(true);
    // Top-level 404.html must remain absent so Cloudflare Pages falls back to SPA 200 OK
    expect(fs.existsSync(path.join(tempDir, "404.html"))).toBe(false);

    const journalHtml = fs.readFileSync(journalFile, "utf-8");
    expect(journalHtml).toContain('<link rel="canonical" href="https://www.ifxtrades.com/journal"');
    expect(journalHtml).toContain("<title>");

    const rootHtml = fs.readFileSync(path.join(tempDir, "index.html"), "utf-8");
    expect(rootHtml).toContain('<link rel="alternate" hreflang="en" href="https://www.ifxtrades.com" />');
    expect(rootHtml).toContain('<link rel="alternate" hreflang="x-default" href="https://www.ifxtrades.com" />');
    expect(rootHtml).not.toContain('hreflang="de"');

    const deHtml = fs.readFileSync(path.join(tempDir, "de", "index.html"), "utf-8");
    expect(deHtml).toContain('<meta name="robots" content="noindex,follow" />');
  });
});
