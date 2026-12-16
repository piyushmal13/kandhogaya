import { describe, expect, it } from "vitest";
import {
  attachUtm,
  buildTelegramInlineKeyboard,
  buildWelcomeHubPost,
  escapeTgHtml,
  formatCalendarAlertTelegramHtml,
  formatCommercialSpotlightTelegramHtml,
  formatCrossAssetPulseTelegramHtml,
  formatNewsWireTelegramHtml,
  formatSessionForecastTelegramHtml,
  sanitizeTelegramHtml,
  selectRotationPoll,
} from "./telegramFormatter";
import { containsForbiddenBranding } from "./validationPipeline";

describe("telegramFormatter & CEO Manager Output", () => {
  it("escapes stray entities and auto-closes malformed Telegram HTML tags", () => {
    expect(escapeTgHtml("EUR/USD < 1.0800 & XAU > 2650")).toBe(
      "EUR/USD &lt; 1.0800 &amp; XAU &gt; 2650"
    );

    const repaired = sanitizeTelegramHtml(
      '<b>Headline <script>alert(1)</script> & <blockquote expandable>Levels: <code>2,664.40</code>'
    );
    expect(repaired).not.toContain("<script>");
    expect(repaired).toContain("&lt;script&gt;");
    expect(repaired).toContain("<blockquote expandable>");
    expect(repaired.endsWith("</b>")).toBe(true);
    expect(repaired).toContain("</blockquote>");
  });

  it("builds valid inline keyboards and preserves t.me/ links cleanly", () => {
    expect(attachUtm("https://t.me/c/1650734043/1084", "promo_1")).toBe(
      "https://t.me/c/1650734043/1084"
    );
    const utmUrl = attachUtm("https://www.ifxtrades.com/journal", "soc_abc");
    expect(utmUrl).toContain("utm_source=telegram");
    expect(utmUrl).toContain("utm_campaign=soc_abc");

    const kb = buildTelegramInlineKeyboard([
      [
        { text: "Open Tradebook", url: utmUrl },
        { text: "Invalid Script URL", url: "javascript:alert(1)" },
      ],
    ]);
    expect(kb?.inline_keyboard).toHaveLength(1);
    expect(kb?.inline_keyboard[0]).toHaveLength(1);
    expect(kb?.inline_keyboard[0][0].text).toBe("Open Tradebook");
  });

  it("formats rich bold/blockquote/inline-button cards across all manager roles with zero forbidden branding", () => {
    const wire = formatNewsWireTelegramHtml({
      assetScope: "XAUUSD",
      impact: "HIGH",
      headline: "Gold Reclaims 2,665 as US Yields Retreat",
      summary: "Spot gold recovered intraday losses after real yields dipped below 2.05%.",
      takeaways: ["Buy-side absorption near 2,650", "Monitor US CPI print ahead"],
      riskBuffer: "Widen stops by 1.2x ATR during London-NY overlap.",
      articleUrl: "https://www.ifxtrades.com/intelligence/gold-brief",
      calendarUrl: "https://www.ifxtrades.com/calendar",
    });
    expect(wire.html).toContain("<b>XAUUSD · Gold Reclaims 2,665");
    expect(wire.html).toContain("IFX View:");
    expect(wire.html).not.toContain("https://");
    expect(wire.html.length).toBeLessThan(650);
    expect(wire.buttons.flat().length).toBeLessThanOrEqual(1);
    expect(wire.buttons[0][0].text).toBe("Click here ↗");
    expect(containsForbiddenBranding(wire.html)).toBe(false);

    const forecast = formatSessionForecastTelegramHtml({
      sessionLabel: "London Morning Session",
      headline: "EURUSD & XAUUSD Hold Key Pivots Ahead of Yields",
      leadCommentary: "Dollar flows remain rangebound near 105.80 ahead of sovereign auctions.",
      scenarioWatch: "Above 2,672 opens continuation toward 2,690.",
      quotes: [
        { symbol: "XAUUSD", price: 2664.4, changePct: 0.42 },
        { symbol: "EURUSD", price: 1.0842, changePct: -0.15 },
      ],
      intelligenceUrl: "https://www.ifxtrades.com/intelligence",
      calculatorUrl: "https://www.ifxtrades.com/calculators",
    });
    expect(forecast.html).toContain("<code>2664.40</code>");
    expect(forecast.html).toContain("<blockquote expandable>");
    expect(forecast.buttons.flat().length).toBeLessThanOrEqual(1);
    expect(containsForbiddenBranding(forecast.html)).toBe(false);

    const cal = formatCalendarAlertTelegramHtml({
      currency: "USD",
      country: "US",
      title: "Core CPI m/m",
      timeLabel: "T-25m",
      forecast: "0.3%",
      previous: "0.3%",
      calendarUrl: "https://www.ifxtrades.com/calendar",
      journalUrl: "https://www.ifxtrades.com/journal",
    });
    expect(cal.html).toContain("<b>Consensus:</b> <code>0.3%</code>");
    expect(cal.buttons.flat().length).toBeLessThanOrEqual(1);
    expect(cal.html).not.toMatch(/Protect Account|Tradebook/i);

    const pulse = formatCrossAssetPulseTelegramHtml({
      sessionLabel: "New York Session",
      quotes: [{ symbol: "BTCUSD", price: 92480, changePct: 1.85 }],
      intelligenceUrl: "https://www.ifxtrades.com/intelligence",
      journalUrl: "https://www.ifxtrades.com/journal",
    });
    expect(pulse.html).toContain("🟢 <b>BTCUSD</b>");
    expect(pulse.buttons.flat().length).toBeLessThanOrEqual(1);
    expect(pulse.html).not.toMatch(/Log Setup in Tradebook/i);

    const promo = formatCommercialSpotlightTelegramHtml({
      tag: "TRADEBOOK PRO",
      headline: "Stop Missing Stop-Loss Guardrails",
      hookLine: "Read-only MT5 sync keeps prop drawdowns under 4.5%.",
      bullets: ["2-Ticket Free Sandbox", "Pre-news alerts"],
      ctaText: "Try Demo",
      ctaUrl: "https://www.ifxtrades.com/journal",
      secondaryCtaText: "Compare Plans",
      secondaryCtaUrl: "https://www.ifxtrades.com/pricing",
    });
    expect(promo.html).toContain("<b>TRADEBOOK PRO · Stop Missing Stop-Loss Guardrails</b>");
    expect(promo.buttons.flat().length).toBe(1);

    const welcome = buildWelcomeHubPost();
    expect(welcome.html).toContain("Est. 2018");
    expect(welcome.buttons.flat().length).toBeLessThanOrEqual(1);
    expect(containsForbiddenBranding(welcome.html)).toBe(false);

    const poll = selectRotationPoll(new Set(), "2026-12-07");
    expect(poll.options.length).toBeGreaterThanOrEqual(4);
  });

  it("removes redundant raw footer link text while keeping inline CTA buttons valid", () => {
    const wire = formatNewsWireTelegramHtml({
      assetScope: "EURUSD",
      impact: "HIGH",
      headline: "Euro Trades Near Support Ahead of ECB Speakers",
      summary: "EURUSD tracks sovereign bond spreads ahead of policy remarks.",
      articleUrl: "https://www.ifxtrades.com/intelligence/euro-support",
      calendarUrl: "https://www.ifxtrades.com/calendar",
    });
    expect(wire.html).not.toContain('href="https://www.ifxtrades.com/intelligence/euro-support"');
    expect(wire.buttons[0][0].url).toBe("https://www.ifxtrades.com/intelligence/euro-support");
  });
});
