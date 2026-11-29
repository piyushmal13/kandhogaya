import { describe, it, expect } from "vitest";
import { evaluateTradeRisks, isMissingStopLoss } from "../tradeRiskGuard";
import type { TradeExecution } from "../../lib/forexMath";

describe("tradeRiskGuard  -  Non-Custodial Real-Time Risk Engine", () => {
  const baseTrade: TradeExecution = {
    symbol: "EURUSD",
    direction: "BUY",
    lots: 1.0,
    openTime: "2026-11-20T10:00:00Z",
    closeTime: "2026-11-20T11:00:00Z",
    openPrice: 1.0500,
    closePrice: 1.0550,
    stopLoss: 1.0450,
    takeProfit: 1.0600,
    pnl: 50.0
  };

  it("identifies safe trades with valid stop-loss and normal lots", () => {
    const evaluation = evaluateTradeRisks([baseTrade], 10000);
    expect(evaluation.tradesWithoutStopLoss).toBe(0);
    expect(evaluation.hasCriticalAlert).toBe(false);
    expect(evaluation.riskScore).toBe("SAFE");
    expect(evaluation.alerts).toHaveLength(0);
  });

  it("flags missing stop-loss with exact CRITICAL RISK ALERT text", () => {
    const noSlTrade: TradeExecution = {
      ...baseTrade,
      symbol: "XAUUSD",
      stopLoss: undefined
    };

    expect(isMissingStopLoss(noSlTrade)).toBe(true);

    const evaluation = evaluateTradeRisks([noSlTrade], 10000);
    expect(evaluation.tradesWithoutStopLoss).toBe(1);
    expect(evaluation.hasCriticalAlert).toBe(true);
    expect(evaluation.riskScore).toBe("CRITICAL");

    const slAlert = evaluation.alerts.find(a => a.type === "NO_STOP_LOSS");
    expect(slAlert).toBeDefined();
    expect(slAlert?.severity).toBe("CRITICAL");
    expect(slAlert?.message).toBe("CRITICAL RISK ALERT: Position XAUUSD has NO Stop-Loss  -  Uncapped Account Exposure");
  });

  it("flags stopLoss of 0 or negative as missing stop-loss", () => {
    const zeroSlTrade: TradeExecution = {
      ...baseTrade,
      symbol: "BTCUSD",
      stopLoss: 0
    };
    expect(isMissingStopLoss(zeroSlTrade)).toBe(true);
    const evaluation = evaluateTradeRisks([zeroSlTrade], 10000);
    expect(evaluation.tradesWithoutStopLoss).toBe(1);
    expect(evaluation.alerts[0].message).toContain("Position BTCUSD has NO Stop-Loss");
  });

  it("detects excessive lot sizing (>= 5.0 lots)", () => {
    const bigLotTrade: TradeExecution = {
      ...baseTrade,
      symbol: "GBPUSD",
      lots: 8.5,
      stopLoss: 1.2500
    };

    const evaluation = evaluateTradeRisks([bigLotTrade], 10000);
    expect(evaluation.tradesWithoutStopLoss).toBe(0);
    const excessive = evaluation.alerts.find(a => a.type === "EXCESSIVE_RISK");
    expect(excessive).toBeDefined();
    expect(excessive?.message).toContain("Position GBPUSD exceeds safe allocation limits (8.50 lots");
  });

  it("detects behavioral tilt when 3 or more consecutive losses occur", () => {
    const losingTrades: TradeExecution[] = [
      { ...baseTrade, ticket: "101", closeTime: "2026-11-20T10:00:00Z", pnl: -120 },
      { ...baseTrade, ticket: "102", closeTime: "2026-11-20T11:00:00Z", pnl: -85 },
      { ...baseTrade, ticket: "103", closeTime: "2026-11-20T12:00:00Z", pnl: -210 }
    ];

    const evaluation = evaluateTradeRisks(losingTrades, 10000);
    expect(evaluation.consecutiveLosses).toBe(3);
    expect(evaluation.hasTiltAlert).toBe(true);

    const tiltAlert = evaluation.alerts.find(a => a.type === "CONSECUTIVE_LOSS_TILT");
    expect(tiltAlert).toBeDefined();
    expect(tiltAlert?.message).toContain("BEHAVIORAL TILT DETECTED: 3+ consecutive losses. Mandatory cooling-off recommended to prevent account liquidation.");
  });

  it("gracefully handles empty trade collections", () => {
    const evaluation = evaluateTradeRisks([], 10000);
    expect(evaluation.totalTradesEvaluated).toBe(0);
    expect(evaluation.tradesWithoutStopLoss).toBe(0);
    expect(evaluation.hasCriticalAlert).toBe(false);
    expect(evaluation.riskScore).toBe("SAFE");
  });
});
