import { describe, expect, it } from "vitest";
import {
  calculateInstrumentMargin,
  calculateKellyEdge,
  calculatePipsBetween,
  getInstrumentSpec,
} from "../calculatorSpecs";
import { getAllMdxBlogs, getAllMdxBrokers } from "../content/mdxEngine";

describe("Calculator Specifications & MDX Content Engine", () => {
  it("computes accurate pip distances and margin across FX, JPY, Gold, Indices, and BTC", () => {
    expect(calculatePipsBetween("EURUSD", 1.09, 1.085)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("USDJPY", 154.5, 154.0)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("XAUUSD", 2665.0, 2660.0)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("US30", 44100, 44050)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("BTCUSD", 91500, 91000)).toBeCloseTo(500, 4);

    const goldSpec = getInstrumentSpec("XAU/USD");
    expect(goldSpec.symbol).toBe("XAUUSD");
    expect(goldSpec.usdPerPipPerLot).toBe(10);

    const margin = calculateInstrumentMargin({
      symbol: "XAUUSD",
      lots: 1,
      price: 2660,
      leverage: 100,
    });
    expect(margin.notionalUsd).toBe(266000);
    expect(margin.requiredMarginUsd).toBe(2660);
  });

  it("caps Half-Kelly fraction safely below 25% even on high expectancy", () => {
    const k = calculateKellyEdge({
      winRatePct: 65,
      avgWinR: 2.5,
      avgLossR: 1.0,
    });
    expect(k.fullKellyPct).toBeGreaterThan(25);
    expect(k.halfKellyPct).toBeLessThanOrEqual(25);
    expect(k.expectancyR).toBeGreaterThan(0);
  });

  it("loads Git-backed MDX research articles and broker reviews with zero DB dependency", () => {
    const blogs = getAllMdxBlogs();
    const brokers = getAllMdxBrokers();
    expect(blogs.length).toBeGreaterThanOrEqual(4);
    expect(blogs[0].image_url).toMatch(/^\/generated\/blogs\/.*\.webp$/);
    expect(brokers.length).toBeGreaterThanOrEqual(4);
    expect(brokers.every((b) => b.regulators.length > 0 && b.website_url.length > 0)).toBe(true);
  });
});
