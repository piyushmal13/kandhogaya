import { test } from "node:test";
import assert from "node:assert/strict";
import { runBacktest, runHoldoutBacktest, MAX_BACKTEST_BARS } from "../../src/lib/research/backtest.ts";

const config = { fastPeriod: 1, slowPeriod: 2, initialCapital: 1000, feeBps: 0, slippageBps: 0 };
function bars(closes, opens = closes) {
  return closes.map((close, i) => ({
    time: 1_700_000_000 + i * 60, open: opens[i],
    high: Math.max(opens[i], close), low: Math.min(opens[i], close), close,
    volume: 1,
  }));
}
function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${expected}; received ${actual}`);
}

test("SMA crossover places orders only at following opens (gap-aware)", () => {
  const data = bars([10, 9, 10, 12, 11, 10, 9], [10, 9, 10, 20, 11, 15, 9]);
  const result = runBacktest(data, config);
  assert.equal(result.trades.length, 1);
  const [trade] = result.trades;
  assert.equal(trade.entryTime, data[3].time);
  assert.equal(trade.exitTime, data[5].time);
  near(trade.entryPrice, 20);
  near(trade.exitPrice, 15);
  near(trade.quantity, 50);
  near(trade.pnl, -250);
  near(result.metrics.finalEquity, 750);
  near(result.metrics.netReturnPct, -25);
  near(result.metrics.maxDrawdownPct, 45);
  assert.equal(result.metrics.winRatePct, 0);
  assert.equal(result.metrics.openPosition, false);
});

test("Both side fees, adverse slippage and fractional quantity reconcile", () => {
  const data = bars([10, 9, 10, 12, 11, 10], [10, 9, 10, 10, 11, 12]);
  const result = runBacktest(data, {...config, feeBps: 100, slippageBps: 100});
  const [trade] = result.trades;
  const quantity = 1000 / (10.10 * 1.01);
  const net = quantity * 11.88 * 0.99;
  near(trade.quantity, quantity);
  near(trade.entryPrice, 10.1);
  near(trade.exitPrice, 11.88);
  near(trade.pnl, net - 1000);
  near(trade.fees, quantity * (10.10 + 11.88) * .01);
  near(result.metrics.totalFees, trade.fees);
  near(result.metrics.finalEquity, net);
  assert.equal(result.metrics.winRatePct, 100);
});

test("Flat and monotonically rising history are not manufactured into trades", () => {
  for (const close of [[1,1,1,1,1], [1,2,3,4,5]]) {
    const result = runBacktest(bars(close), config);
    assert.deepEqual(result.trades, []);
    assert.equal(result.metrics.finalEquity, 1000);
    assert.equal(result.metrics.maxDrawdownPct, 0);
    assert.equal(result.metrics.winRatePct, null);
    assert.equal(result.metrics.totalFees, 0);
  }
});

test("Signal at final close remains unfilled", () => {
  const result = runBacktest(bars([5, 4, 3, 6]), config);
  assert.equal(result.metrics.openPosition, false);
  assert.equal(result.metrics.closedTrades, 0);
  assert.equal(result.metrics.finalEquity, 1000);
});

test("Open position reports marked equity and excluded from win rate", () => {
  const result = runBacktest(bars([10, 9, 10, 11, 20], [10,9,10,10,15]), config);
  assert.equal(result.metrics.openPosition, true);
  assert.equal(result.metrics.closedTrades, 0);
  assert.equal(result.metrics.winRatePct, null);
  near(result.metrics.finalEquity, 2000);
  near(result.metrics.netReturnPct, 100);
});

test("Appending future bars cannot change equity or fills already completed", () => {
  const data = bars([10,9,10,12,11,10,9,12,13,8,7,9]);
  const prefix = runBacktest(data.slice(0,6), config);
  const complete = runBacktest(data, config);
  assert.deepEqual(complete.equityCurve.slice(0,6), prefix.equityCurve);
  assert.deepEqual(complete.trades.filter((trade) => trade.exitTime <= data[5].time), prefix.trades);
});

test("Repeated crossovers produce separate long trades, no overlapping positions", () => {
  const data = bars([9,8,9,12,10,9,8,9,12,10,9,8]);
  const result = runBacktest(data, config);
  assert.equal(result.trades.length, 2);
  assert.ok(result.trades[0].exitTime < result.trades[1].entryTime);
  near(result.metrics.finalEquity, config.initialCapital * 9/12 * 9/12);
});

test("Deterministic results and inputs remain unchanged", () => {
  const data = bars([10,9,10,12,11,10,9,12,13,8,7,9]);
  data.forEach(Object.freeze);
  Object.freeze(data);
  const frozenConfig = Object.freeze({...config, feeBps: 10, slippageBps: 5});
  assert.deepEqual(runBacktest(data, frozenConfig), runBacktest(data, frozenConfig));
});

test("Rejects duplicate, reversed, nonfinite and millisecond timestamps", () => {
  for (const time of [1_700_000_000, 1_699_999_999, Infinity, 1700000000000, 1.1]) {
    const data = bars([1,2,3,4]);
    data[1].time = time;
    assert.throws(() => runBacktest(data, config), /timestamps/);
  }
});

test("Rejects invalid OHLC, ambiguous price range, negative volume", () => {
  const badFields = [
    {open: 0}, {close: NaN}, {high: .5}, {low: 6}, {volume: -1}, {volume: Infinity},
  ];
  for (const change of badFields) {
    const data = bars([1,2,3,4]);
    data[1] = {...data[1], ...change};
    assert.throws(() => runBacktest(data, config), /invalid/);
  }
});

test("Rejects invalid periods, capital, costs and bounded input length", () => {
  const data = bars([1,2,3,4]);
  for (const patch of [
    {fastPeriod:0}, {slowPeriod:1}, {slowPeriod:2001}, {fastPeriod:.5},
    {initialCapital:0}, {initialCapital:Infinity}, {initialCapital:1e10},
    {feeBps:NaN}, {feeBps:-1}, {slippageBps:1001},
  ]) assert.throws(() => runBacktest(data, {...config, ...patch}));
  assert.throws(() => runBacktest(data.slice(0,3), config), /candles/);
  assert.throws(() => runBacktest(new Array(MAX_BACKTEST_BARS + 1).fill(data[0]), config), /candles/);
});

test("Held-out data is isolated, independent, and chronological", () => {
  const data = bars([10,9,10,12,11,10,9,12,13,8,7,9]);
  const result = runHoldoutBacktest(data, config, 6);
  assert.equal(result.splitTime, data[6].time);
  assert.deepEqual(result.inSample, runBacktest(data.slice(0,6), config));
  assert.deepEqual(result.heldOut, runBacktest(data.slice(6), config));
  const alternate = structuredClone(data);
  alternate[11] = {...alternate[11], high: 40, close: 40};
  assert.deepEqual(runHoldoutBacktest(alternate, config, 6).inSample, result.inSample);
  assert.throws(() => runHoldoutBacktest(data, config, 3), /segments/);
  const duplicate = structuredClone(data);
  duplicate[6].time = duplicate[5].time;
  assert.throws(() => runHoldoutBacktest(duplicate, config, 6), /timestamps/);
});

test("Maximum allowed bar count runs with finite metrics", () => {
  const data = bars(Array.from({length: MAX_BACKTEST_BARS}, (_, i) => 100 + (i % 30)/10));
  const result = runBacktest(data, {...config, fastPeriod: 10, slowPeriod: 25});
  assert.equal(result.equityCurve.length, MAX_BACKTEST_BARS);
  assert.ok(Number.isFinite(result.metrics.finalEquity));
});

test("Long flat decimal history does not invent crossover trades", () => {
  const data = bars(Array.from({length: MAX_BACKTEST_BARS}, () => 0.1));
  const result = runBacktest(data, {...config, fastPeriod: 7, slowPeriod: 37});
  assert.equal(result.metrics.closedTrades, 0);
  assert.equal(result.metrics.openPosition, false);
  assert.equal(result.metrics.finalEquity, config.initialCapital);
});

test("Sub-cent and underflow inputs cannot create invalid fractional quantities", () => {
  assert.throws(() => runBacktest(bars([1,2,3,4]), {...config, initialCapital: Number.MIN_VALUE}), /capital/);
});
