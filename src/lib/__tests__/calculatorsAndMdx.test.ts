import { describe, expect, it } from "vitest";
import {
  calculateCryptoPerpPosition,
  calculateInstrumentMargin,
  calculateKellyEdge,
  calculatePipsBetween,
  getInstrumentSpec,
  findInstrumentSpec,
  isValidLotSizingInput,
} from "../calculatorSpecs";
import { getAllMdxBlogs, getAllMdxBrokers } from "../content/mdxEngine";

describe("Calculator Specifications & MDX Content Engine", () => {
  it("computes accurate pip distances and margin across FX, JPY, Gold, Indices, and Crypto", () => {
    expect(calculatePipsBetween("EURUSD", 1.09, 1.085)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("USDJPY", 154.5, 154.0)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("XAUUSD", 2665.0, 2660.0)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("US30", 44100, 44050)).toBeCloseTo(50, 4);
    expect(calculatePipsBetween("BTCUSD", 91500, 91000)).toBeCloseTo(500, 4);

    const goldSpec = getInstrumentSpec("XAU/USD");
    expect(goldSpec.symbol).toBe("XAUUSD");
    expect(goldSpec.usdPerPipPerLot).toBe(10);

    const ethSpec = getInstrumentSpec("ETHUSDT");
    expect(ethSpec.symbol).toBe("ETHUSD");
    expect(ethSpec.assetClass).toBe("crypto");

    const margin = calculateInstrumentMargin({
      symbol: "XAUUSD",
      lots: 1,
      price: 2660,
      leverage: 100,
    });
    expect(margin.notionalUsd).toBe(266000);
    expect(margin.requiredMarginUsd).toBe(2660);
  });


  it("rejects unsupported contracts and invalid lot-sizing inputs instead of substituting a different instrument", () => {
    expect(findInstrumentSpec("EURUSD")?.symbol).toBe("EURUSD");
    expect(findInstrumentSpec("XAGUSD")).toBeNull();
    expect(findInstrumentSpec("GBPJPY")).toBeNull();
    expect(() => getInstrumentSpec("XAGUSD")).toThrow("Unsupported instrument: XAGUSD");
    expect(() => calculatePipsBetween("GBPJPY", 190, 189)).toThrow("Unsupported instrument: GBPJPY");

    expect(isValidLotSizingInput(10000, 1, 20, 10)).toBe(true);
    expect(isValidLotSizingInput(10000, 1, 0, 10)).toBe(false);
    expect(isValidLotSizingInput(10000, 0, 20, 10)).toBe(false);
    expect(isValidLotSizingInput(Number.NaN, 1, 20, 10)).toBe(false);
    expect(isValidLotSizingInput(10000, 1, 20, 0)).toBe(false);
  });

  it("computes isolated crypto perpetuals liquidation distance, funding bleed, and net ROE", () => {
    const btcLong = calculateCryptoPerpPosition({
      accountBalanceUsd: 10000,
      riskPct: 1,
      leverage: 10,
      side: "LONG",
      entryPrice: 90000,
      stopLossPrice: 88200,
      takeProfitPrice: 95400,
      feeBps: 5,
      fundingRate8hPct: 0.01,
      holdDays: 2,
    });
    expect(btcLong.maxRiskUsd).toBe(100);
    expect(btcLong.stopDistancePct).toBeCloseTo(2.0, 2);
    expect(btcLong.coinQuantity).toBeCloseTo(0.0556, 3);
    expect(btcLong.liquidationPrice).toBeCloseTo(81450, 0);
    expect(btcLong.liquidationDistancePct).toBeCloseTo(9.5, 1);
    expect(btcLong.roundTripFeesUsd).toBeCloseTo(5, 1);
    expect(btcLong.fundingCostUsd).toBeCloseTo(3, 1);
    expect(btcLong.netRewardUsd).toBeGreaterThan(285);
    expect(btcLong.netRoePct).toBeGreaterThan(50);

    const ethShort = calculateCryptoPerpPosition({
      accountBalanceUsd: 5000,
      riskPct: 2,
      leverage: 20,
      side: "SHORT",
      entryPrice: 3000,
      stopLossPrice: 3060,
      takeProfitPrice: 2820,
    });
    expect(ethShort.liquidationPrice).toBeGreaterThan(3000);
    expect(ethShort.liquidationDistancePct).toBeCloseTo(4.5, 1);
    expect(ethShort.riskRewardRatio).toBeGreaterThan(2.5);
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
