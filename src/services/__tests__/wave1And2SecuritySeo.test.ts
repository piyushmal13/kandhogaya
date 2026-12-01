import crypto from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { extractRequestContext } from "../../../server-api/utils/requestContext";
import { applyHumanizerPass } from "../../../server-api/utils/humanizerPass";
import { evaluateSeoQualityGate } from "../../../server-api/services/seoEditorialService";
import { injectMetaTags } from "../../utils/seoRoutes";

function sortKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(sortKeys);
  if (obj && typeof obj === "object") {
    return Object.keys(obj as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortKeys((obj as Record<string, unknown>)[key]);
        return acc;
      }, {});
  }
  return obj;
}

function createMockRes() {
  const res: Record<string, any> = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
  };
  res.status = vi.fn((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.setHeader = vi.fn((k: string, v: string) => {
    res.headers[k.toLowerCase()] = v;
    return res;
  });
  res.json = vi.fn((payload: unknown) => {
    res.body = payload;
    return res;
  });
  res.send = vi.fn((payload: unknown) => {
    res.body = payload;
    return res;
  });
  return res;
}

describe("Wave 1 & 2 Institutional Security, Humanizer, SEO & Telemetry Suite", () => {
  beforeEach(() => {
    process.env.NOWPAYMENTS_IPN_SECRET = "test_ipn_secret_12345";
  });

  it("extracts client IP, HMAC hash, Vercel Geo, and UA metadata accurately", () => {
    const req = {
      headers: {
        "x-forwarded-for": "203.0.113.42, 10.0.0.1",
        "x-vercel-ip-country": "GB",
        "x-vercel-ip-country-region": "ENG",
        "x-vercel-ip-city": "London",
        "x-vercel-ip-timezone": "Europe/London",
        "user-agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
      },
      socket: { remoteAddress: "127.0.0.1" },
    } as any;

    const ctx = extractRequestContext(req);
    expect(ctx.ip).toBe("203.0.113.42");
    expect(ctx.ipHash).toMatch(/^[a-f0-9]{64}$/);
    expect(ctx.country).toBe("GB");
    expect(ctx.region).toBe("ENG");
    expect(ctx.city).toBe("London");
    expect(ctx.timezone).toBe("Europe/London");
    expect(ctx.deviceType).toBe("mobile");
    expect(ctx.browser).toBe("Safari");
    expect(ctx.os).toBe("iOS");
  });

  it("verifies NOWPayments HMAC-SHA512 IPN signature and blocks tampered payloads", async () => {
    const { PaymentController } = await import(
      "../../../server-api/controllers/PaymentController"
    );

    const payload = {
      payment_id: "np_998877",
      payment_status: "waiting",
      order_id: "IFX-TEST-1001",
      order_description: "Tradebook Pro 30-Day Pass (trader@example.com)",
      price_amount: 10,
      price_currency: "usd",
    };

    const invalidReq = {
      headers: { "x-nowpayments-sig": "deadbeef" },
      body: payload,
    } as any;
    const invalidRes = createMockRes();
    await PaymentController.handleNowPaymentsIpn(invalidReq, invalidRes as any);
    expect(invalidRes.statusCode).toBe(401);

    const validSig = crypto
      .createHmac("sha512", "test_ipn_secret_12345")
      .update(JSON.stringify(sortKeys(payload)))
      .digest("hex");

    const validReq = {
      headers: { "x-nowpayments-sig": validSig },
      body: payload,
    } as any;
    const validRes = createMockRes();
    await PaymentController.handleNowPaymentsIpn(validReq, validRes as any);
    expect(validRes.statusCode).toBe(200);
    expect(validRes.body?.success).toBe(true);
  });

  it("humanizerPass removes AI phrasing tells without altering quantitative metrics", () => {
    const raw = [
      "## Gold Real Yield Snapshot",
      "In today's fast-paced markets, it is important to note that XAUUSD moved 24.5 pips after US CPI hit 2.9%.",
      "Let's delve into liquidity shifts. This game-changer is a testament to disciplined stops at $2,640.00.",
      "That's the real win.",
    ].join("\n");

    const res = applyHumanizerPass(raw);
    expect(res.removedTellsCount).toBeGreaterThanOrEqual(4);
    expect(res.cleanedText).not.toMatch(/delve|game-changer|testament to|That's the real win/i);
    expect(res.cleanedText).toContain("24.5 pips");
    expect(res.cleanedText).toContain("2.9%");
    expect(res.cleanedText).toContain("$2,640.00");
  });

  it("evaluateSeoQualityGate enforces 1,050+ word floor, H2 sections, table, FAQs, and AGENTS.md compliance", () => {
    const shortFail = evaluateSeoQualityGate({
      title: "XAUUSD Brief",
      markdown: "## Intro\nToo short copy with QuantX mention.",
      faqs: [{ question: "Q1?", answer: "A1" }],
    });
    expect(shortFail.pass).toBe(false);
    expect(shortFail.reasons).toContain("agents_md_forbidden_term");

    const longBody = [
      "## Macro Catalyst Breakdown\n" + "Institutional US real yields shifted sharply ahead of Treasury refunding announcements across London and New York liquidity desks. ".repeat(35),
      "## Multi-Pair Scenario Matrix\n| Instrument | Driver | Invalidation |\n|---|---|---|\n| XAUUSD | Real Yields | 2610 |\n" + "Market participants monitored spread depth during the initial ninety seconds following policy remarks. ".repeat(35),
      "## Central Bank Rate Pricing\n" + "Forward rate swap curves repriced terminal expectations as core services inflation held steady above target bands. ".repeat(35),
      "## Prop-Firm Execution Guardrails\n" + "Enforcing hard protective stop-losses keeps daily drawdown comfortably below four percent across volatile sessions. ".repeat(35),
    ].join("\n\n");

    const passGate = evaluateSeoQualityGate({
      title: "XAUUSD Gold Price & US Real Yield Institutional Analysis",
      markdown: longBody,
      faqs: [
        { question: "Q1?", answer: "A1" },
        { question: "Q2?", answer: "A2" },
        { question: "Q3?", answer: "A3" },
        { question: "Q4?", answer: "A4" },
      ],
    });
    expect(passGate.wordCount).toBeGreaterThan(1050);
    expect(passGate.score).toBeGreaterThanOrEqual(75);
    expect(passGate.pass).toBe(true);
  });

  it("injectMetaTags produces distinct route titles, SiteNavigationElement, SearchAction, and SSR semantic shell", () => {
    const baseHtml = `<!doctype html><html><head><title>Default</title><meta name="description" content="old" /><script type="application/ld+json">{}</script></head><body><div id="root"></div></body></html>`;
    const rendered = injectMetaTags(baseHtml, "/journal");

    expect(rendered).toContain("IFX Tradebook Pro");
    expect(rendered).toContain('<link rel="canonical" href="https://www.ifxtrades.com/journal" />');
    expect(rendered).toContain("SiteNavigationElement");
    expect(rendered).toContain("https://www.ifxtrades.com/search?q={search_term_string}");
    expect(rendered).toContain('<div id="root"><main data-ssr-shell="1"><h1>');
    expect(rendered).not.toMatch(/Micro News|QuantX|Equinix/i);
  });

  it("SeoController.getNewsSitemapXml strictly filters to the 48-hour window", async () => {
    vi.resetModules();
    vi.doMock("../../../server-api/services/seoEditorialService", () => ({
      listPublishedSeoNewsArticles: vi.fn(async () => [
        {
          id: "fresh-1",
          slug: "xauusd-cpi-fresh-brief",
          source_wire_id: null,
          title: "XAUUSD Holds Bid After Soft CPI Print",
          summary: "Summary",
          category: "gold",
          primary_symbol: "XAUUSD",
          impact: "HIGH",
          bias: "BULLISH",
          image_url: "/logo.png",
          source_name: "IFXTrades Desk",
          source_url: null,
          markdown_body: "Body",
          faqs: [],
          keywords: ["XAUUSD", "CPI"],
          quality_score: 90,
          word_count: 1500,
          status: "published",
          published_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
        },
        {
          id: "stale-1",
          slug: "stale-old-brief-should-exclude",
          source_wire_id: null,
          title: "Old Analysis Beyond 48h",
          summary: "Summary",
          category: "macro",
          primary_symbol: "EURUSD",
          impact: "MEDIUM",
          bias: "NEUTRAL",
          image_url: "/logo.png",
          source_name: "IFXTrades Desk",
          source_url: null,
          markdown_body: "Body",
          faqs: [],
          keywords: ["EURUSD"],
          quality_score: 85,
          word_count: 1400,
          status: "published",
          published_at: new Date(Date.now() - 96 * 3600_000).toISOString(),
        },
      ]),
      getSeoNewsArticleBySlugOrWireId: vi.fn(async () => null),
    }));
    vi.doMock("../../../server-api/services/freeNewsWireService", () => ({
      refreshFreeNewsWire: vi.fn(async () => []),
      getWireItemById: vi.fn(async () => null),
    }));

    const { SeoController } = await import("../../../server-api/controllers/SeoController");
    const res = createMockRes();
    await SeoController.getNewsSitemapXml({} as any, res as any);

    expect(res.statusCode).toBe(200);
    expect(String(res.body)).toContain("xauusd-cpi-fresh-brief");
    expect(String(res.body)).not.toContain("stale-old-brief-should-exclude");
    vi.doUnmock("../../../server-api/services/seoEditorialService");
    vi.doUnmock("../../../server-api/services/freeNewsWireService");
  });
});
