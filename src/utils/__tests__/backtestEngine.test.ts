import { describe, expect, it } from "vitest";
import {
  calculateEMA,
  calculateRSI,
  getPipMultiplier,
  runBacktestSimulation,
  Candle,
  StrategyRules
} from "../backtestEngine";
import { parseStrategyPromptDeterministic } from "../../services/strategyBacktestService";

describe("backtestEngine Indicator Calculations", () => {
  it("calculates EMA correctly with smoothing factor", () => {
    const prices = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
    const ema = calculateEMA(prices, 5);
    expect(ema).toHaveLength(prices.length);
    // Initial seed is SMA of first 5 items: (10+11+12+13+14)/5 = 12
    expect(ema[4]).toBeCloseTo(12, 2);
    // Values should track upward monotonically
    expect(ema[ema.length - 1]).toBeGreaterThan(ema[4]);
  });

  it("calculates RSI bounded within [0, 100]", () => {
    // 25 prices simulating an uptrend then pullback
    const prices = [
      100, 102, 104, 106, 108, 110, 112, 115, 118, 120,
      122, 125, 128, 130, 132, 130, 128, 126, 127, 129,
      131, 133, 135, 137, 140
    ];
    const rsi = calculateRSI(prices, 14);
    expect(rsi).toHaveLength(prices.length);
    for (const val of rsi) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(100);
    }
    // Strongly trending up before index 14 should have RSI > 60
    expect(rsi[14]).toBeGreaterThan(60);
  });

  it("returns correct pip multiplier for forex, gold, jpy, and crypto", () => {
    expect(getPipMultiplier("EURUSD")).toBe(10000);
    expect(getPipMultiplier("GBP/USD")).toBe(10000);
    expect(getPipMultiplier("USDJPY")).toBe(100);
    expect(getPipMultiplier("GBPJPY")).toBe(100);
    expect(getPipMultiplier("XAUUSD")).toBe(10);
    expect(getPipMultiplier("BTCUSD")).toBe(1);
  });
});

describe("runBacktestSimulation Deterministic Engine", () => {
  // Generate 60 candles with known price oscillation
  const baseCandles: Candle[] = [];
  let price = 2650.0;
  for (let i = 0; i < 60; i++) {
    const d = (i % 6 < 3) ? 2.5 : -2.0; // Oscillating upward drift
    const open = price;
    const close = price + d;
    const high = Math.max(open, close) + 1.5;
    const low = Math.min(open, close) - 1.5;
    price = close;
    baseCandles.push({
      time: `2026-01-01T${String(i % 24).padStart(2, "0")}:00:00Z`,
      open,
      high,
      low,
      close
    });
  }

  const testRules: StrategyRules = {
    name: "Gold Breakout Test",
    symbol: "XAUUSD",
    direction: "BUY",
    entry_type: "breakout",
    stop_loss_pips: 20, // $2.00 on XAUUSD
    take_profit_pips: 40, // $4.00 on XAUUSD
    risk_per_trade_pct: 1.0,
    lookback_bars: 10
  };

  it("executes trades candle-by-candle with valid metrics and equity curve", () => {
    const result = runBacktestSimulation(baseCandles, testRules, "1h");
    expect(result.candle_count).toBe(60);
    expect(result.initial_balance).toBe(10000);
    expect(typeof result.final_balance).toBe("number");
    expect(typeof result.net_profit).toBe("number");
    expect(typeof result.profit_factor).toBe("number");
    expect(result.win_rate_pct).toBeGreaterThanOrEqual(0);
    expect(result.win_rate_pct).toBeLessThanOrEqual(100);
    expect(result.max_drawdown_pct).toBeGreaterThanOrEqual(0);
    expect(result.equity_curve.length).toBeGreaterThan(0);
    expect(result.audit_critique).toBeDefined();
    expect(typeof result.audit_critique.compliance_score).toBe("number");
    expect(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).toContain(result.audit_critique.drawdown_risk);
  });

  it("throws descriptive error when candle count is insufficient", () => {
    expect(() => runBacktestSimulation(baseCandles.slice(0, 10), testRules, "1h")).toThrow(
      /insufficient historical candle data/i
    );
  });
});

describe("parseStrategyPromptDeterministic Natural Language Compiler", () => {
  it("extracts symbol, direction, entry type, and risk params accurately", () => {
    const prompt = "London Gold Breakout: BUY only when price breaks high during london with 25 pips SL and 60 pips TP risking 1.5% per trade.";
    const parsed = parseStrategyPromptDeterministic(prompt);

    expect(parsed.symbol).toBe("XAUUSD");
    expect(parsed.direction).toBe("BUY");
    expect(parsed.entry_type).toBe("breakout");
    expect(parsed.session_filter).toBe("london");
    expect(parsed.stop_loss_pips).toBe(25);
    expect(parsed.take_profit_pips).toBe(60);
    expect(parsed.risk_per_trade_pct).toBe(1.5);
  });

  it("extracts EMA cross parameters and EURUSD symbol", () => {
    const prompt = "Enter long when 20 EMA crosses 50 EMA on EUR/USD with SL 30 and TP 90";
    const parsed = parseStrategyPromptDeterministic(prompt);

    expect(parsed.symbol).toBe("EURUSD");
    expect(parsed.direction).toBe("BUY");
    expect(parsed.entry_type).toBe("ema_cross");
    expect(parsed.stop_loss_pips).toBe(30);
    expect(parsed.take_profit_pips).toBe(90);
  });

  it("extracts RSI reversal on GBPUSD", () => {
    const prompt = "Short when RSI is overbought above 70 on GBPUSD with 20 pips stop loss and 40 pips target risking 2%";
    const parsed = parseStrategyPromptDeterministic(prompt);

    expect(parsed.symbol).toBe("GBPUSD");
    expect(parsed.direction).toBe("SELL");
    expect(parsed.entry_type).toBe("rsi_reversal");
    expect(parsed.stop_loss_pips).toBe(20);
    expect(parsed.take_profit_pips).toBe(40);
    expect(parsed.risk_per_trade_pct).toBe(2.0);
  });
});
