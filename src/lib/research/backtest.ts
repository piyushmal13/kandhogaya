/**
 * IFX Research Studio — bounded, deterministic historical simulation.
 * Research-only. No data fetch, account access, persistence or live orders.
 */
export interface Candle {
  /** UTC Unix timestamp in seconds. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface BacktestConfig {
  fastPeriod: number;
  slowPeriod: number;
  initialCapital: number;
  feeBps: number;
  slippageBps: number;
}

export interface BacktestTrade {
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnl: number;
  returnPct: number;
  fees: number;
}
export interface EquityPoint {
  time: number;
  equity: number;
}
export interface BacktestMetrics {
  initialCapital: number;
  finalEquity: number;
  netReturnPct: number;
  maxDrawdownPct: number;
  closedTrades: number;
  winRatePct: number | null;
  totalFees: number;
  openPosition: boolean;
}
export interface BacktestResult {
  trades: BacktestTrade[];
  equityCurve: EquityPoint[];
  metrics: BacktestMetrics;
  assumptions: string[];
}
export interface HoldoutBacktestResult {
  inSample: BacktestResult;
  heldOut: BacktestResult;
  splitTime: number;
  assumptions: string[];
}

export const MAX_BACKTEST_BARS = 50_000;
const MAX_PERIOD = 2_000;
const MAX_CAPITAL = 1_000_000_000;
const MAX_PRICE = 1_000_000_000_000;
const MIN_PRICE = 0.00000001;
const MAX_BPS = 1_000;
const MAX_UNIX_SECONDS = 253402300799;

function validateConfig(config: BacktestConfig): void {
  if (!config || !Number.isInteger(config.fastPeriod) || !Number.isInteger(config.slowPeriod) ||
      config.fastPeriod < 1 || config.slowPeriod <= config.fastPeriod || config.slowPeriod > MAX_PERIOD) {
    throw new Error("Require integer periods 1 <= fast < slow <= 2000.");
  }
  if (!Number.isFinite(config.initialCapital) || config.initialCapital < 0.01 || config.initialCapital > MAX_CAPITAL) {
    throw new Error("Initial capital must be between 0.01 and 1,000,000,000.");
  }
  for (const [label, value] of [["Fee", config.feeBps], ["Slippage", config.slippageBps]] as const) {
    if (!Number.isFinite(value) || value < 0 || value > MAX_BPS) {
      throw new Error(label + " must be between 0 and 1000 basis points.");
    }
  }
}

function validateCandles(candles: readonly Candle[], minimum: number): void {
  if (!Array.isArray(candles) || candles.length < minimum || candles.length > MAX_BACKTEST_BARS) {
    throw new Error("Require " + minimum + "–" + MAX_BACKTEST_BARS + " candles.");
  }
  let previous = -1;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (!c || !Number.isSafeInteger(c.time) || c.time < 0 ||
        c.time > MAX_UNIX_SECONDS || c.time <= previous) {
      throw new Error("Candle " + (i + 1) + ": timestamps must be increasing UTC Unix seconds.");
    }
    const prices = [c.open, c.high, c.low, c.close];
    if (prices.some((value) => !Number.isFinite(value) || value < MIN_PRICE || value > MAX_PRICE) ||
        c.high < Math.max(c.open, c.close, c.low) || c.low > Math.min(c.open, c.close, c.high)) {
      throw new Error("Candle " + (i + 1) + ": invalid OHLC prices.");
    }
    if (c.volume !== undefined && (!Number.isFinite(c.volume) || c.volume < 0)) {
      throw new Error("Candle " + (i + 1) + ": invalid volume.");
    }
    previous = c.time;
  }
}

const ASSUMPTIONS = [
  "Historical simulation only; not a live trade ledger, advice, or prediction.",
  "Long-only SMA crossover of closing prices; no position before the first observed crossover.",
  "Signals at bar close fill only at the next bar open; no fill on the final signal.",
  "All available cash is allocated on entry; fractional quantity, no leverage or borrowing.",
  "Per-side fee and adverse slippage are fixed basis points. No spread, funding, taxes, or liquidity model.",
  "Open positions are marked at the last close; no forced liquidation. Win rate covers closed trades only.",
  "Equity drawdown is sampled at each closing bar; intrabar drawdown is not measured.",
  "Prices and capital use the same quote currency. Missing intervals are not reconstructed.",
  "Uses bounded IEEE-754 arithmetic with a machine-precision tolerance for equal SMA values; not an execution-grade ledger.",
] as const;

/** Compensated rolling sums reduce drift on long histories. */
function addToSum(sum: number, correction: number, value: number): [number, number] {
  const adjusted = value - correction;
  const next = sum + adjusted;
  return [next, (next - sum) - adjusted];
}

interface Position {
  time: number;
  price: number;
  quantity: number;
  fee: number;
  cost: number;
}

/** O(n) time and space; signals depend only on current and previous closes. */
export function runBacktest(candles: readonly Candle[], config: BacktestConfig): BacktestResult {
  validateConfig(config);
  // One complete slow SMA, another bar for crossover, one bar for execution.
  validateCandles(candles, config.slowPeriod + 2);
  const { fastPeriod, slowPeriod, initialCapital, feeBps, slippageBps } = config;
  const feeRate = feeBps / 10_000;
  const slipRate = slippageBps / 10_000;
  const trades: BacktestTrade[] = [];
  const equityCurve: EquityPoint[] = [];
  let cash = initialCapital;
  let position: Position | undefined;
  let pending: "buy" | "sell" | undefined;
  let previousDiff: number | undefined;
  let fastSum = 0;
  let slowSum = 0;
  let fastCorrection = 0;
  let slowCorrection = 0;
  let peak = initialCapital;
  let maxDrawdown = 0;
  let totalFees = 0;
  let wins = 0;

  for (let i = 0; i < candles.length; i++) {
    const bar = candles[i];
    // Pending signal was determined on the PRIOR close. Fill before reading this close.
    if (pending === "buy" && !position && cash > 0) {
      const price = bar.open * (1 + slipRate);
      const cost = cash;
      const quantity = cost / (price * (1 + feeRate));
      if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("Simulation quantity exceeded supported numeric range.");
      const fee = quantity * price * feeRate;
      position = {time: bar.time, price, quantity, fee, cost};
      totalFees += fee;
      cash = 0;
    } else if (pending === "sell" && position) {
      const price = bar.open * (1 - slipRate);
      const proceeds = position.quantity * price;
      const fee = proceeds * feeRate;
      const pnl = proceeds - fee - position.cost;
      totalFees += fee;
      cash = proceeds - fee;
      trades.push({
        entryTime: position.time, exitTime: bar.time,
        entryPrice: position.price, exitPrice: price,
        quantity: position.quantity, pnl, returnPct: (pnl / position.cost) * 100,
        fees: position.fee + fee,
      });
      if (pnl > 0) wins++;
      position = undefined;
    }
    pending = undefined;

    const equity = cash + (position ? position.quantity * bar.close : 0);
    if (!Number.isFinite(equity) || !Number.isFinite(totalFees)) {
      throw new Error("Simulation exceeded supported numeric range.");
    }
    equityCurve.push({time: bar.time, equity});
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, ((peak - equity) / peak) * 100);

    if (i >= fastPeriod) [fastSum, fastCorrection] = addToSum(fastSum, fastCorrection, -candles[i - fastPeriod].close);
    if (i >= slowPeriod) [slowSum, slowCorrection] = addToSum(slowSum, slowCorrection, -candles[i - slowPeriod].close);
    [fastSum, fastCorrection] = addToSum(fastSum, fastCorrection, bar.close);
    [slowSum, slowCorrection] = addToSum(slowSum, slowCorrection, bar.close);
    if (i >= slowPeriod - 1) {
      const fastMean = fastSum / fastPeriod;
      const slowMean = slowSum / slowPeriod;
      const rawDiff = fastMean - slowMean;
      const tolerance = 32 * Number.EPSILON * Math.max(Math.abs(fastMean), Math.abs(slowMean));
      const diff = Math.abs(rawDiff) <= tolerance ? 0 : rawDiff;
      if (previousDiff !== undefined) {
        if (!position && previousDiff <= 0 && diff > 0) pending = "buy";
        else if (position && previousDiff >= 0 && diff < 0) pending = "sell";
      }
      previousDiff = diff;
    }
  }

  const finalEquity = equityCurve[equityCurve.length - 1].equity;
  const netReturnPct = ((finalEquity - initialCapital) / initialCapital) * 100;
  if (!Number.isFinite(netReturnPct)) throw new Error("Simulation return exceeded supported numeric range.");
  return {
    trades,
    equityCurve,
    metrics: {
      initialCapital, finalEquity, netReturnPct, maxDrawdownPct: maxDrawdown,
      closedTrades: trades.length, winRatePct: trades.length ? wins / trades.length * 100 : null,
      totalFees, openPosition: !!position,
    },
    assumptions: [...ASSUMPTIONS],
  };
}

/**
 * Split before any calculations. Both periods begin with the same capital and
 * independently warm up their indicators; neither can consume the other's bars.
 * This does not optimize parameters or prove that a user chose them independently.
 */
export function runHoldoutBacktest(
  candles: readonly Candle[], config: BacktestConfig, splitIndex: number,
): HoldoutBacktestResult {
  validateConfig(config);
  const minimum = config.slowPeriod + 2;
  validateCandles(candles, minimum * 2);
  if (!Number.isInteger(splitIndex) || splitIndex < minimum || candles.length - splitIndex < minimum) {
    throw new Error("Both in-sample and held-out segments need at least " + minimum + " candles.");
  }
  return {
    inSample: runBacktest(candles.slice(0, splitIndex), config),
    heldOut: runBacktest(candles.slice(splitIndex), config),
    splitTime: candles[splitIndex].time,
    assumptions: [
      "Chronological, non-overlapping periods with independent capital and indicator warmup.",
      "Identical fixed settings in both segments. No optimization or statistical proof of generalization.",
      "Do not retune on held-out results and claim that the same data remains unseen.",
    ],
  };
}
