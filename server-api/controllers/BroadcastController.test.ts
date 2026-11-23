import { describe, expect, it, vi } from "vitest";

vi.mock("../../src/lib/supabase", () => ({
  supabase: { from: vi.fn() },
}));

import {
  BroadcastController,
  isBroadcastDispatchEnabled,
  normalizeWhatsAppRecipient,
  validateBroadcastPayload,
} from "./BroadcastController";

describe("BroadcastController message integrity", () => {
  it("uses a non-publishable placeholder instead of invented daily market rates", () => {
    const preview = BroadcastController.formatMessageContent("daily_brief", {});

    expect(preview.telegram).toContain("[Preview only: add source-checked content before dispatch.]");
    expect(preview.telegram).not.toMatch(/\$3,625\.10|1\.0975|1\.3096|158\.70|61,812/);
    expect(preview.whatsapp).not.toMatch(/\$3,625\.10|1\.0975|1\.3096|158\.70|61,812/);
    expect(preview.telegram).not.toContain("4.5%");
    expect(preview.whatsapp).not.toContain("Free Sovereign Tradebook");
  });

  it("escapes untrusted Telegram HTML and preserves readable line breaks", () => {
    const message = BroadcastController.formatMessageContent("daily_brief", {
      headline: "Market <update>",
      body: "Verified line one\nVerified line two & source",
      cta_url: "https://example.invalid/phishing",
    });

    expect(message.telegram).toContain("Market &lt;update&gt;");
    expect(message.telegram).toContain("Verified line one\nVerified line two &amp; source");
    expect(message.telegram).not.toContain("example.invalid");
    expect(message.telegram).toContain('href="https://ifxtrades.com/intelligence"');
  });

  it("does not invent macro bias, instruments or event commentary", () => {
    const macro = BroadcastController.formatMessageContent("macro_alert", {});
    const calendar = BroadcastController.formatMessageContent("calendar_alert", {});
    const webinar = BroadcastController.formatMessageContent("webinar_alert", {});

    expect(macro.telegram).not.toContain("NEUTRAL");
    expect(macro.telegram).not.toContain("XAU/USD, EUR/USD, DXY");
    expect(macro.telegram).not.toContain("Federal Reserve signals");
    expect(calendar.telegram).not.toContain("13:30 UTC");
    expect(calendar.telegram).not.toContain("Non-Farm Payrolls");
    expect(webinar.telegram).not.toMatch(/100% Free|Tier-1 Broker Partners|Sponsored by/i);
    expect(webinar.whatsapp).not.toMatch(/100% Free|Tier-1 Broker Partners|Sponsored by/i);
  });

  it("requires authored content and blocks arbitrary targets or external CTA domains", () => {
    expect(
      validateBroadcastPayload({ channel: "ALL", type: "daily_brief" }),
    ).toMatch(/source-checked message body is required/i);

    expect(
      validateBroadcastPayload({
        channel: "ALL",
        type: "daily_brief",
        body: "Source-checked market commentary.",
        target_override: "@someone_else",
      }),
    ).toMatch(/recipient overrides are disabled/i);

    expect(
      validateBroadcastPayload({
        channel: "TELEGRAM",
        type: "custom",
        body: "Approved announcement.",
        cta_url: "https://example.invalid",
      }),
    ).toMatch(/IFXTrades HTTPS domain/i);

    expect(
      validateBroadcastPayload({
        channel: "TELEGRAM",
        type: "daily_brief",
        body: "Approved market summary. Source: provider feed; checked 12:00 UTC.",
        cta_url: "https://ifxtrades.com/intelligence",
      }),
    ).toBeNull();
  });

  it("keeps outbound dispatch disabled unless the server explicitly enables it", () => {
    const previous = process.env.BROADCASTS_ENABLED;
    try {
      process.env.BROADCASTS_ENABLED = "false";
      expect(isBroadcastDispatchEnabled()).toBe(false);
      process.env.BROADCASTS_ENABLED = "true";
      expect(isBroadcastDispatchEnabled()).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.BROADCASTS_ENABLED;
      else process.env.BROADCASTS_ENABLED = previous;
    }
  });

  it("does not invent a WhatsApp recipient when server configuration is absent", () => {
    expect(normalizeWhatsAppRecipient(undefined)).toBe("");
    expect(normalizeWhatsAppRecipient("not-a-number")).toBe("");
    expect(normalizeWhatsAppRecipient("+447700900123")).toBe("447700900123");
  });
});
