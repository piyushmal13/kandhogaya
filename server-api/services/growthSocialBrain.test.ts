import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildHumanWhatsAppUpdate,
  escapeLinkedInRestText,
  generateLinkedInResearchPost,
  IFXTRADES_LINKEDIN_COMPANY_URL,
  listWebsiteNewsletterSources,
  sanitizeWhatsAppCommunityText,
  selectDailyLinkedInPillar,
  unslopSocialCopy,
} from "./growthSocialBrain";
import {
  getActiveLinkedInVersion,
  normalizeLinkedInOrgUrn,
  publishToLinkedIn,
  resetLinkedInConfigCacheForTests,
  verifyLiveWebsiteUrl,
} from "./linkedinPublisher";
import * as dbClient from "../../src/lib/db/client";
import * as freeAiWaterfallMod from "./freeAiWaterfall";
import * as seoEditorialMod from "./seoEditorialService";
import { supabaseAdmin } from "../utils/supabase";
import {
  formatCalendarAlertTelegramHtml,
  formatCommercialSpotlightTelegramHtml,
  formatCrossAssetPulseTelegramHtml,
  formatNewsWireTelegramHtml,
  formatSessionForecastTelegramHtml,
} from "./telegramFormatter";

describe("growthSocialBrain & zero-brand WhatsApp/Telegram/LinkedIn humanization", () => {
  it("strips all IFX / IFXTrades / corporate tags from WhatsApp Community messages", () => {
    const dirty =
      "*IFX Desk Briefing*\n*[MACRO BRIEF] Gold (XAUUSD) Liquidity*\n_IFXTrades Market Desk_\n\nIt's not just about inflation, it's a game-changer for IFXTrades traders delving into XAUUSD at 2,664.40.\n\nRead that again.";
    const cleaned = sanitizeWhatsAppCommunityText(dirty);

    expect(cleaned).not.toMatch(/\bIFXTrades\b/i);
    expect(cleaned).not.toMatch(/\bIFX\b/i);
    expect(cleaned).not.toContain("*[MACRO BRIEF]");
    expect(cleaned).not.toMatch(/game-changer/i);
    expect(cleaned).not.toMatch(/Read that again/i);
    expect(cleaned).toContain("2,664.40");
  });

  it("builds human peer-style WhatsApp updates with real metrics and discussion prompts", () => {
    const wa = buildHumanWhatsAppUpdate({
      topic: "US10Y Real Yields & XAUUSD",
      summary: "Real yields slipped below 2.05% ahead of NY open, lifting bullion off session lows.",
      keyNumbers: ["XAUUSD support: 2,650", "Check ATR stops before CPI print"],
      questionPrompt: "Holding flat into the release or sizing down?",
      linkUrl: "https://www.ifxtrades.com/intelligence",
    });

    const waProseOnly = wa.replace(/https?:\/\/\S+/g, "");
    expect(waProseOnly).not.toMatch(/\bIFX\b/i);
    expect(waProseOnly).not.toMatch(/\bIFXTrades\b/i);
    expect(wa).toContain("*US10Y Real Yields & XAUUSD*");
    expect(wa).toContain("- XAUUSD support: 2,650");
    expect(wa).toContain("Holding flat into the release or sizing down?");
    expect(wa).toContain("https://www.ifxtrades.com/intelligence");
  });

  it("removes common AI clichés from LinkedIn and social copy cleanly", () => {
    const sloppy =
      "In today's fast-paced markets, let's delve into a pivotal moment. It's not just about spreads; it's about unlocking the power of execution. Bottom line: EUR/USD is at 1.0842.";
    const clean = unslopSocialCopy(sloppy);

    expect(clean).not.toMatch(/fast-paced markets/i);
    expect(clean).not.toMatch(/delve/i);
    expect(clean).not.toMatch(/pivotal moment/i);
    expect(clean).not.toMatch(/It's not just/i);
    expect(clean).not.toMatch(/unlocking the power/i);
    expect(clean).not.toMatch(/Bottom line/i);
    expect(clean).toContain("1.0842");
  });

  it("rotates across 5 institutional LinkedIn B2B/Quant pillars without forbidden branding", async () => {
    const pillars = [0, 1, 2, 3, 4].map((offset) => selectDailyLinkedInPillar(offset));
    expect(new Set(pillars).size).toBe(5);

    const draft = await generateLinkedInResearchPost({
      pillar: "quant_risk_math",
      topicHint: "Fat-tailed drawdown clusters on funded prop accounts",
    });
    expect(draft.pillar).toBe("quant_risk_math");
    expect(draft.post_text.length).toBeGreaterThan(120);
    expect(draft.post_text).not.toMatch(/\bdelve\b|\bgame-changer\b|\bpivotal\b/i);
    expect(draft.post_text).toContain(`Follow IFXTrades: ${IFXTRADES_LINKEDIN_COMPANY_URL}`);
    expect(draft.post_text).toContain(draft.cta_url);
    expect(draft.cta_url).toContain("https://www.ifxtrades.com/");
    expect(draft.website_source_slug.length).toBeGreaterThan(0);

    const sources = await listWebsiteNewsletterSources(8);
    expect(Array.isArray(sources)).toBe(true);
    for (const s of sources) {
      expect(s.url).toContain("https://www.ifxtrades.com/");
    }

    const escaped = escapeLinkedInRestText(
      "Desk check (EURUSD 1.0864 | XAUUSD) https://www.ifxtrades.com/intelligence #IFXTrades"
    );
    expect(escaped).toContain("\\(EURUSD 1.0864 \\| XAUUSD\\)");
    expect(escaped).toContain("https://www.ifxtrades.com/intelligence");
    expect(escaped).toContain("#IFXTrades");
  }, 25000);

  it("preserves URLs in escapeLinkedInRestText without swallowing trailing punctuation or parentheses", () => {
    const raw =
      "Read (https://www.ifxtrades.com/blog/prop-firm-drawdown-mathematics?utm_source=linkedin&utm_medium=company_page). Follow https://www.linkedin.com/company/ifxtrades/, [brief](https://www.ifxtrades.com/blog/fomc_liquidity_2026); ready? https://www.ifxtrades.com/blog/xauusd-note!";
    const escaped = escapeLinkedInRestText(raw);

    expect(escaped).toContain(
      "\\(https://www.ifxtrades.com/blog/prop-firm-drawdown-mathematics?utm_source=linkedin&utm_medium=company_page\\)."
    );
    expect(escaped).toContain("https://www.linkedin.com/company/ifxtrades/,");
    expect(escaped).toContain("\\[brief\\]\\(https://www.ifxtrades.com/blog/fomc_liquidity_2026\\);");
    expect(escaped).toContain("https://www.ifxtrades.com/blog/xauusd-note!");
  });

  it("removes repetitive IFXTrades/IFX company sign-offs from Telegram cards", () => {
    const wire = formatNewsWireTelegramHtml({
      assetScope: "XAUUSD",
      impact: "HIGH",
      headline: "Spot Gold Holds 2,660 Ahead of US Data",
      summary: "Liquidity stays concentrated around London-NY overlap.",
      articleUrl: "https://www.ifxtrades.com/intelligence/gold",
      calendarUrl: "https://www.ifxtrades.com/calendar",
    });
    const forecast = formatSessionForecastTelegramHtml({
      sessionLabel: "London Session",
      headline: "G10 Yield Spreads Tighten",
      leadCommentary: "EUR/USD holds 1.0840.",
      quotes: [],
      intelligenceUrl: "https://www.ifxtrades.com/intelligence",
      calculatorUrl: "https://www.ifxtrades.com/calculators",
    });
    const cal = formatCalendarAlertTelegramHtml({
      currency: "USD",
      country: "US",
      title: "CPI y/y",
      timeLabel: "T-15m",
      forecast: "2.7%",
      previous: "2.6%",
      calendarUrl: "https://www.ifxtrades.com/calendar",
      journalUrl: "https://www.ifxtrades.com/journal",
    });
    const pulse = formatCrossAssetPulseTelegramHtml({
      sessionLabel: "NY Open",
      quotes: [],
      intelligenceUrl: "https://www.ifxtrades.com/intelligence",
      journalUrl: "https://www.ifxtrades.com/journal",
    });
    const promo = formatCommercialSpotlightTelegramHtml({
      tag: "TRADEBOOK PRO",
      headline: "Audit Execution Slippage Automatically",
      hookLine: "Read-only sync for FX and Metals.",
      bullets: ["Zero custody", "Pre-news warnings"],
      ctaText: "Open Tradebook",
      ctaUrl: "https://www.ifxtrades.com/journal",
    });

    for (const card of [wire.html, forecast.html, cal.html, pulse.html, promo.html]) {
      expect(card).not.toMatch(/IFXTrades|IFX Quantitative|IFX Risk Officer/i);
    }
  });
});

describe("linkedinPublisher & live blog source prioritization", () => {
  beforeEach(() => {
    resetLinkedInConfigCacheForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    resetLinkedInConfigCacheForTests();
  });

  it("prioritizes live Turso/Supabase daily blogs, maps blog-feed SEO items to /blog/<slug>, and filters equity noise", async () => {
    const fakeTursoClient = {
      execute: vi.fn().mockResolvedValue({
        rows: [
          {
            id: "drf_1",
            slug: "daily-xauusd-liquidity-2026-12-14",
            title: "Daily XAUUSD Liquidity & Real Yield Positioning",
            category: "Macro Research",
            markdown_body: "Real yields govern London-NY bullion execution spreads.",
            remotion_props_json: JSON.stringify({ summary: "Real yields govern London-NY bullion execution spreads." }),
            status: "published",
            created_at: "2026-12-14T06:00:00Z",
          },
          {
            id: "drf_noise",
            slug: "nvidia-earnings-beat-promo",
            title: "Nvidia Earnings Beat Lifts Nasdaq Growth Stocks",
            category: "Equities",
            markdown_body: "Stock market share price jumps.",
            remotion_props_json: "{}",
            status: "published",
            created_at: "2026-12-14T07:00:00Z",
          },
        ],
      }),
    };
    vi.spyOn(dbClient, "getOffloadClient").mockReturnValue(fakeTursoClient as any);
    vi.spyOn(supabaseAdmin, "from").mockImplementation(() => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        limit: async () => ({
          data: [
            {
              id: "sb_1",
              slug: "ecb-rate-path-eurusd-brief",
              title: "ECB Policy Dispersion & EURUSD Spread Regimes",
              content_type: "blog",
              content: "Sovereign yield spreads anchor EURUSD volatility ahead of CPI.",
              metadata: { seo_news_mirror: true },
              status: "published",
              published_at: "2026-12-13T12:00:00Z",
              created_at: "2026-12-13T12:00:00Z",
            },
          ],
          error: null,
        }),
      };
      return chain;
    });
    vi.spyOn(seoEditorialMod, "listPublishedSeoNewsArticles").mockResolvedValue([
      {
        id: "seo_1",
        slug: "ecb-rate-path-eurusd-brief",
        source_wire_id: null,
        title: "ECB Policy Dispersion & EURUSD Spread Regimes",
        summary: "Sovereign yield spreads anchor EURUSD volatility ahead of CPI.",
        category: "macro",
        primary_symbol: "EURUSD",
        impact: "HIGH",
        bias: "NEUTRAL",
        image_url: "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp",
        source_name: "IFXTrades Market Desk",
        source_url: null,
        markdown_body: "Body",
        faqs: [],
        keywords: ["EURUSD"],
        quality_score: 90,
        word_count: 1400,
        status: "published",
        published_at: "2026-12-13T12:00:00Z",
      },
      {
        id: "seo_2",
        slug: "boj-yield-curve-usdjpy-watch",
        source_wire_id: null,
        title: "BoJ Yield Curve Control & USDJPY Liquidity Watch",
        summary: "JGB yields dictate Tokyo session USDJPY execution depth.",
        category: "central_banks",
        primary_symbol: "USDJPY",
        impact: "HIGH",
        bias: "NEUTRAL",
        image_url: "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp",
        source_name: "IFXTrades Market Desk",
        source_url: null,
        markdown_body: "Body",
        faqs: [],
        keywords: ["USDJPY"],
        quality_score: 90,
        word_count: 1400,
        status: "published",
        published_at: "2026-12-13T08:00:00Z",
      },
    ]);

    const sources = await listWebsiteNewsletterSources(10);
    expect(sources[0].slug).toBe("daily-xauusd-liquidity-2026-12-14");
    expect(sources[0].url).toBe("https://www.ifxtrades.com/blog/daily-xauusd-liquidity-2026-12-14");
    expect(sources.some((s) => s.slug === "nvidia-earnings-beat-promo")).toBe(false);

    const ecbItem = sources.find((s) => s.slug === "ecb-rate-path-eurusd-brief");
    expect(ecbItem?.url).toBe("https://www.ifxtrades.com/blog/ecb-rate-path-eurusd-brief");

    const bojItem = sources.find((s) => s.slug === "boj-yield-curve-usdjpy-watch");
    expect(bojItem?.url).toBe("https://www.ifxtrades.com/intelligence/boj-yield-curve-usdjpy-watch");
  });

  it("enforces Company Profile CTA and verified blog URL in both AI-generated and deterministic LinkedIn drafts", async () => {
    vi.spyOn(dbClient, "getOffloadClient").mockReturnValue(null);
    vi.spyOn(seoEditorialMod, "listPublishedSeoNewsArticles").mockResolvedValue([]);
    vi.spyOn(freeAiWaterfallMod, "runFreeAiWaterfall").mockResolvedValue({
      text: JSON.stringify({
        headline: "Gold Liquidity & Drawdown Guardrails",
        post_text:
          "US 10Y TIPS real yields tightened 6 bps before London close, compressing spot XAUUSD ranges.\n\nRisk desks keep position risk near 0.40% per setup to survive 4.5% daily equity limits without forced liquidation.\n\nReview spread telemetry ahead of CPI.",
      }),
      provider: "mock_groq",
    } as any);

    const aiDraft = await generateLinkedInResearchPost({
      pillar: "macro_regime",
    });
    expect(aiDraft.model_used).toBe("mock_groq");
    expect(aiDraft.cta_url).toMatch(/^https:\/\/www\.ifxtrades\.com\/blog\//);
    expect(aiDraft.post_text).toContain(aiDraft.cta_url);
    expect(aiDraft.post_text).toContain(`Follow IFXTrades: ${IFXTRADES_LINKEDIN_COMPANY_URL}`);
    expect(aiDraft.post_text).toContain("#IFXTrades");
  });

  it("blocks urn:li:person URNs and normalizes Company Organization URNs strictly", () => {
    expect(normalizeLinkedInOrgUrn("urn:li:person:abc123")).toBe("");
    expect(normalizeLinkedInOrgUrn("urn:li:organization:10889900")).toBe("urn:li:organization:10889900");
    expect(normalizeLinkedInOrgUrn("10889900")).toBe("urn:li:organization:10889900");
    expect(normalizeLinkedInOrgUrn("https://www.linkedin.com/company/10889900/admin/")).toBe(
      "urn:li:organization:10889900"
    );
    expect(getActiveLinkedInVersion()).toMatch(/^\d{6}$/);
  });

  it("verifies live /blog/<slug> and /intelligence/<slug> URLs and falls back away from dead 404 slugs", async () => {
    vi.spyOn(dbClient, "getOffloadClient").mockReturnValue(null);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "https://api.ifxtrades.com/api/content/dead-slug-404") {
        return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
      }
      if (url === "https://api.ifxtrades.com/api/content?type=blog&limit=3") {
        return new Response(
          JSON.stringify([{ slug: "live-today-blog", title: "Live Today Blog" }]),
          { status: 200 }
        );
      }
      if (url === "https://api.ifxtrades.com/api/content/live-today-blog") {
        return new Response(
          JSON.stringify({ slug: "live-today-blog", title: "Live Today Blog" }),
          { status: 200 }
        );
      }
      if (url.startsWith("https://www.ifxtrades.com/blog/live-today-blog")) {
        return new Response("<html><body>Live</body></html>", { status: 200 });
      }
      if (url === "https://api.ifxtrades.com/api/news/live-macro-note") {
        return new Response(
          JSON.stringify({ success: true, data: { id: "live-macro-note", headline: "Macro Note" } }),
          { status: 200 }
        );
      }
      if (url === "https://www.ifxtrades.com/intelligence/live-macro-note") {
        return new Response("<html><body>Intel</body></html>", { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const deadCheck = await verifyLiveWebsiteUrl("https://www.ifxtrades.com/blog/dead-slug-404");
    expect(deadCheck.ok).toBe(false);
    expect(deadCheck.verifiedUrl).toBe("https://www.ifxtrades.com/blog/live-today-blog");

    const liveBlog = await verifyLiveWebsiteUrl(
      "https://www.ifxtrades.com/blog/live-today-blog?utm_source=linkedin"
    );
    expect(liveBlog).toEqual({
      ok: true,
      verifiedUrl: "https://www.ifxtrades.com/blog/live-today-blog?utm_source=linkedin",
      status: 200,
    });

    const liveIntel = await verifyLiveWebsiteUrl("https://www.ifxtrades.com/intelligence/live-macro-note");
    expect(liveIntel).toEqual({
      ok: true,
      verifiedUrl: "https://www.ifxtrades.com/intelligence/live-macro-note",
      status: 200,
    });
  });

  it("blocks personal LinkedIn posting, embeds native content.article cards, replaces stale URLs, and falls back to UGC ARTICLE on 4xx", async () => {
    vi.spyOn(dbClient, "getOffloadClient").mockReturnValue(null);
    vi.spyOn(supabaseAdmin, "from").mockImplementation(() => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: null, error: null }),
      };
      return chain;
    });

    // 1. Strictly block personal profile URN
    vi.stubEnv("LINKEDIN_ORG_URN", "");
    vi.stubEnv("LINKEDIN_AUTHOR_URN", "urn:li:person:personal123");
    vi.stubEnv("LINKEDIN_ACCESS_TOKEN", "li-token");
    vi.stubEnv("LINKEDIN_COMPANY_WEBHOOK_URL", "");
    vi.stubEnv("POSTIZ_WEBHOOK_URL", "");

    const blockedRes = await publishToLinkedIn(
      "Macro note.\n\nFollow IFXTrades: https://www.linkedin.com/company/ifxtrades/",
      { websiteUrl: "https://www.ifxtrades.com/blog/live-today-blog" }
    );
    expect(blockedRes.sent).toBe(false);
    expect(blockedRes.error).toMatch(/urn:li:person/i);

    // 2. Replace dead URL + attach native content.article on /rest/posts
    resetLinkedInConfigCacheForTests();
    vi.stubEnv("LINKEDIN_ORG_URN", "urn:li:organization:98765432");
    vi.stubEnv("LINKEDIN_AUTHOR_URN", "");
    const restPayloads: any[] = [];
    const fetchMockRestOk = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "https://api.ifxtrades.com/api/content/stale-404-slug") {
        return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
      }
      if (url === "https://api.ifxtrades.com/api/content?type=blog&limit=3") {
        return new Response(JSON.stringify([{ slug: "verified-live-slug" }]), { status: 200 });
      }
      if (url === "https://api.ifxtrades.com/api/content/verified-live-slug") {
        return new Response(JSON.stringify({ slug: "verified-live-slug" }), { status: 200 });
      }
      if (url === "https://www.ifxtrades.com/blog/verified-live-slug") {
        return new Response("<html>OK</html>", { status: 200 });
      }
      if (url === "https://api.linkedin.com/rest/posts") {
        restPayloads.push(JSON.parse(String(init?.body || "{}")));
        return new Response("", { status: 201, headers: { "x-restli-id": "urn:li:share:112233" } });
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMockRestOk);

    const restRes = await publishToLinkedIn(
      "XAUUSD Liquidity Note (2,650 support).\n\nRead here: https://www.ifxtrades.com/blog/stale-404-slug.\nFollow IFXTrades: https://www.linkedin.com/company/ifxtrades/\n\n#XAUUSD #IFXTrades",
      {
        title: "XAUUSD Liquidity Note",
        description: "Empirical liquidity depth around CPI windows.",
        websiteUrl: "https://www.ifxtrades.com/blog/stale-404-slug",
      }
    );
    expect(restRes.sent).toBe(true);
    expect(restRes.post_id).toBe("urn:li:share:112233");
    expect(restRes.verified_url).toBe("https://www.ifxtrades.com/blog/verified-live-slug");
    expect(restPayloads).toHaveLength(1);
    expect(restPayloads[0].author).toBe("urn:li:organization:98765432");
    expect(restPayloads[0].commentary).toContain("https://www.ifxtrades.com/blog/verified-live-slug.");
    expect(restPayloads[0].commentary).not.toContain("stale-404-slug");
    expect(restPayloads[0].commentary).toContain("\\(2,650 support\\)");
    expect(restPayloads[0].content).toEqual({
      article: {
        source: "https://www.ifxtrades.com/blog/verified-live-slug",
        title: "XAUUSD Liquidity Note",
        description: "Empirical liquidity depth around CPI windows.",
      },
    });

    // 3. Fallback to /v2/ugcPosts with shareMediaCategory: "ARTICLE" when /rest/posts returns 4xx
    const ugcPayloads: any[] = [];
    const fetchMockUgcFallback = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "https://api.ifxtrades.com/api/content/verified-live-slug") {
        return new Response(JSON.stringify({ slug: "verified-live-slug" }), { status: 200 });
      }
      if (url === "https://www.ifxtrades.com/blog/verified-live-slug") {
        return new Response("<html>OK</html>", { status: 200 });
      }
      if (url === "https://api.linkedin.com/rest/posts") {
        return new Response("Invalid article payload", { status: 400 });
      }
      if (url === "https://api.linkedin.com/v2/ugcPosts") {
        ugcPayloads.push(JSON.parse(String(init?.body || "{}")));
        return new Response("", { status: 201, headers: { "x-restli-id": "urn:li:ugcPost:445566" } });
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMockUgcFallback);

    const ugcRes = await publishToLinkedIn(
      "XAUUSD Liquidity Note.\n\nRead: https://www.ifxtrades.com/blog/verified-live-slug\nFollow IFXTrades: https://www.linkedin.com/company/ifxtrades/",
      {
        title: "XAUUSD Liquidity Note",
        description: "Execution depth benchmark.",
        websiteUrl: "https://www.ifxtrades.com/blog/verified-live-slug",
      }
    );
    expect(ugcRes.sent).toBe(true);
    expect(ugcRes.mode).toBe("linkedin_company_ugc");
    expect(ugcPayloads).toHaveLength(1);
    expect(ugcPayloads[0].specificContent["com.linkedin.ugc.ShareContent"].shareMediaCategory).toBe("ARTICLE");
    expect(ugcPayloads[0].specificContent["com.linkedin.ugc.ShareContent"].media[0].originalUrl).toBe(
      "https://www.ifxtrades.com/blog/verified-live-slug"
    );
  });
});
