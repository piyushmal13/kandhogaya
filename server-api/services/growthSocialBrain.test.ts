import { describe, expect, it } from "vitest";
import {
  buildHumanWhatsAppUpdate,
  escapeLinkedInRestText,
  generateLinkedInResearchPost,
  listWebsiteNewsletterSources,
  sanitizeWhatsAppCommunityText,
  selectDailyLinkedInPillar,
  unslopSocialCopy,
} from "./growthSocialBrain";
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
