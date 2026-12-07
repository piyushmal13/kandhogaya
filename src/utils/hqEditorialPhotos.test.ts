import { describe, expect, it } from "vitest";
import { ACADEMY_TRACKS } from "../data/academyCurriculum";
import {
  HQ_EDITORIAL_PHOTO_ATLAS,
  buildNewsImageSrcSet,
  formatUnsplashHqUrl,
  isKnownLowResOrGenericImage,
  normalizeEditorialCategory,
  pickHqCategoryPhoto,
  upgradePublisherImageUrl,
} from "./hqEditorialPhotos";

describe("HQ Editorial Photography Atlas", () => {
  it("exposes 54 verified Unsplash photo bases across 9 desk categories", () => {
    const categories = Object.keys(HQ_EDITORIAL_PHOTO_ATLAS) as Array<keyof typeof HQ_EDITORIAL_PHOTO_ATLAS>;
    expect(categories).toHaveLength(9);

    const uniqueBases = new Set<string>();
    for (const cat of categories) {
      const entries = HQ_EDITORIAL_PHOTO_ATLAS[cat];
      expect(entries.length).toBeGreaterThanOrEqual(6);
      for (const base of entries) {
        expect(base).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
        uniqueBases.add(base);
      }
    }
    expect(uniqueBases.size).toBe(54);
  });

  it("rejects low-resolution thumbnails, SVGs, and legacy gradient fallbacks", () => {
    expect(isKnownLowResOrGenericImage("/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp")).toBe(true);
    expect(isKnownLowResOrGenericImage("/api/og/blog?slug=test")).toBe(true);
    expect(isKnownLowResOrGenericImage("https://content-media.investing.com/abc_M.jpg")).toBe(true);
    expect(isKnownLowResOrGenericImage("https://content-media.investing.com/abc_S.png")).toBe(true);
    expect(isKnownLowResOrGenericImage("https://www.actionforex.com/wp-content/uploads/2019/08/chart.jpg")).toBe(true);
    expect(isKnownLowResOrGenericImage("https://stock.adobe.com/templates/event-cover-for-online-webinar/426148851")).toBe(true);
    expect(isKnownLowResOrGenericImage("https://example.com/assets/reuters_logo.png")).toBe(true);
    expect(isKnownLowResOrGenericImage("")).toBe(true);

    expect(isKnownLowResOrGenericImage("https://images.unsplash.com/photo-1624365169364-0640dd10e180?w=1400")).toBe(false);
    expect(isKnownLowResOrGenericImage("https://i-invdn-com.investing.com/news/LYNXMPEH_L.jpg")).toBe(false);
  });

  it("upgrades Unsplash and Investing publisher URLs to crisp high-resolution dimensions", () => {
    const upgradedUnsplash = upgradePublisherImageUrl(
      "https://images.unsplash.com/photo-1624365169364-0640dd10e180?w=400&q=60"
    );
    expect(upgradedUnsplash).toContain("w=1400");
    expect(upgradedUnsplash).toContain("fm=webp");
    expect(upgradedUnsplash).toContain("q=85");

    const upgradedInvesting = upgradePublisherImageUrl(
      "https://content-media.investing.com/news/gold_M.jpg"
    );
    expect(upgradedInvesting).toBe("https://content-media.investing.com/news/gold_L.jpg");
  });

  it("classifies gold and major FX headlines accurately without misrouting EUR/USD to crypto", () => {
    expect(normalizeEditorialCategory("crypto", "EUR/USD holds near 1.0920 ahead of ECB decision")).toBe("majors");
    expect(normalizeEditorialCategory("macro", "XAU/USD spikes above real yield resistance")).toBe("gold");
    expect(normalizeEditorialCategory("news", "Bitcoin ETF inflows push BTC above key level")).toBe("crypto");
    expect(normalizeEditorialCategory("academy", "Systematic risk management module")).toBe("academy");
  });

  it("deduplicates picks across a 16-card feed batch using usedUrls set", () => {
    const used = new Set<string>();
    const urls: string[] = [];
    for (let i = 0; i < 16; i += 1) {
      urls.push(
        pickHqCategoryPhoto("gold", `Gold Spot Headline #${i}`, used, 1400, "webp")
      );
    }
    expect(new Set(urls).size).toBe(16);
    for (const url of urls) {
      expect(url).toContain("w=1400");
      expect(url).toContain("fm=webp");
    }
  });

  it("formats JPEG 1200w URLs for Telegram sendPhoto and responsive srcSet strings for web cards", () => {
    const tgUrl = formatUnsplashHqUrl("https://images.unsplash.com/photo-1624365169364-0640dd10e180", 1200, "jpg");
    expect(tgUrl).toContain("w=1200");
    expect(tgUrl).toContain("fm=jpg");

    const srcSet = buildNewsImageSrcSet(tgUrl);
    expect(srcSet).toContain("640w");
    expect(srcSet).toContain("960w");
    expect(srcSet).toContain("1400w");
    expect(buildNewsImageSrcSet("/api/img-proxy?url=https%3A%2F%2Fexample.com%2Fa.jpg")).toBeUndefined();
  });

  it("assigns 23 distinct Unsplash HQ photography banners across all 5 Academy tracks and 18 lessons", () => {
    const banners: string[] = [];
    for (const track of ACADEMY_TRACKS) {
      expect(track.visualBannerUrl).toBeTruthy();
      expect(track.visualBannerUrl).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
      banners.push(track.visualBannerUrl!);
      for (const lesson of track.lessons) {
        expect(lesson.visualBannerUrl).toBeTruthy();
        expect(lesson.visualBannerUrl).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
        banners.push(lesson.visualBannerUrl!);
      }
    }
    expect(banners.length).toBe(23);
    expect(new Set(banners).size).toBe(23);
  });
});
