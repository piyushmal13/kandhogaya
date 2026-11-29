import { describe, expect, it } from "vitest";
import { formatSpotQuotePrice } from "./formatQuote";

describe("formatSpotQuotePrice", () => {
  it("returns em-dash for null, undefined, non-finite, or non-positive values", () => {
    expect(formatSpotQuotePrice("EUR/USD", null)).toBe(" - ");
    expect(formatSpotQuotePrice("EUR/USD", undefined)).toBe(" - ");
    expect(formatSpotQuotePrice("EUR/USD", Number.NaN)).toBe(" - ");
    expect(formatSpotQuotePrice("EUR/USD", Number.POSITIVE_INFINITY)).toBe(" - ");
    expect(formatSpotQuotePrice("EUR/USD", 0)).toBe(" - ");
    expect(formatSpotQuotePrice("XAU/USD", -12)).toBe(" - ");
  });

  it("formats JPY pairs to 3 decimal places", () => {
    expect(formatSpotQuotePrice("USD/JPY", 154.2)).toBe("154.200");
    expect(formatSpotQuotePrice("EURJPY", 163.4567)).toBe("163.457");
  });

  it("formats bullion, crypto, and equity index symbols to 2 decimal places", () => {
    expect(formatSpotQuotePrice("XAU/USD", 2650.5)).toBe("2,650.50");
    expect(formatSpotQuotePrice("XAG/USD", 31.2)).toBe("31.20");
    expect(formatSpotQuotePrice("BTC/USD", 92450)).toBe("92,450.00");
    expect(formatSpotQuotePrice("SPX500", 5980.1)).toBe("5,980.10");
  });

  it("formats standard FX pairs to 5 decimal places", () => {
    expect(formatSpotQuotePrice("EUR/USD", 1.085)).toBe("1.08500");
    expect(formatSpotQuotePrice("GBP/USD", 1.273456)).toBe("1.27346");
  });
});
