/**
 * IFX Research Studio — Declarative Visual Strategy Builder (V6 Agent B6)
 * Constrained AST-only rule evaluator: zero eval(), zero Function(), bounded rules & periods.
 * Evaluates strictly at bar i close; fills are placed at bar i+1 open via runStrategyBacktest.
 */
import type { BacktestResult, Candle } from "./backtest";
import { computeEMA, computeRSI, computeSMA } from "./indicators";
import { runStrategyBacktest, type StrategyExecutionParams, type StrategySignal } from "./strategies";

export const MAX_BUILDER_RULES_PER_SIDE = 6;
export const MIN_BUILDER_PERIOD = 2;
export const MAX_BUILDER_PERIOD = 200;

export type BuilderIndicatorKind = "close" | "sma" | "ema" | "rsi";
export type BuilderComparator = "gt" | "lt" | "crosses_above" | "crosses_below";

export interface BuilderOperand {
  kind: BuilderIndicatorKind;
  period: number; // ignored for "close"
}

export interface BuilderRule {
  id: string;
  left: BuilderOperand;
  comparator: BuilderComparator;
  rightMode: "operand" | "threshold";
  rightOperand?: BuilderOperand;
  threshold?: number;
}

export interface VisualStrategySpec {
  stopLossPct?: number;
  market?: string;
  timeframe?: string;
  id: string;
  version: string;
  name: string;
  entryLogic: "AND" | "OR";
  exitLogic: "AND" | "OR";
  entryRules: readonly BuilderRule[];
  exitRules: readonly BuilderRule[];
}

export const STRATEGY_BUILDER_TEMPLATES: readonly VisualStrategySpec[] = [
  {
    id: "tpl-sma-trend",
    version: "1.0.0",
    name: "SMA Trend Cross",
    entryLogic: "AND",
    exitLogic: "OR",
    entryRules: [
      {
        id: "e1",
        left: { kind: "sma", period: 3 },
        comparator: "crosses_above",
        rightMode: "operand",
        rightOperand: { kind: "sma", period: 8 },
      },
    ],
    exitRules: [
      {
        id: "x1",
        left: { kind: "sma", period: 3 },
        comparator: "crosses_below",
        rightMode: "operand",
        rightOperand: { kind: "sma", period: 8 },
      },
    ],
  },
  {
    id: "tpl-rsi-reversion",
    version: "1.0.0",
    name: "RSI Oversold Reversal",
    entryLogic: "AND",
    exitLogic: "OR",
    entryRules: [
      {
        id: "e1",
        left: { kind: "rsi", period: 14 },
        comparator: "lt",
        rightMode: "threshold",
        threshold: 35,
      },
    ],
    exitRules: [
      {
        id: "x1",
        left: { kind: "rsi", period: 14 },
        comparator: "gt",
        rightMode: "threshold",
        threshold: 65,
      },
    ],
  },
  {
    id: "tpl-ema-rsi-filter",
    version: "1.0.0",
    name: "EMA Trend + RSI Filter",
    entryLogic: "AND",
    exitLogic: "OR",
    entryRules: [
      {
        id: "e1",
        left: { kind: "close", period: 2 },
        comparator: "gt",
        rightMode: "operand",
        rightOperand: { kind: "ema", period: 10 },
      },
      {
        id: "e2",
        left: { kind: "rsi", period: 14 },
        comparator: "lt",
        rightMode: "threshold",
        threshold: 65,
      },
    ],
    exitRules: [
      {
        id: "x1",
        left: { kind: "close", period: 2 },
        comparator: "lt",
        rightMode: "operand",
        rightOperand: { kind: "ema", period: 10 },
      },
    ],
  },
];

function validateOperand(op: BuilderOperand, label: string): void {
  if (op.kind === "close") return;
  if (!Number.isInteger(op.period) || op.period < MIN_BUILDER_PERIOD || op.period > MAX_BUILDER_PERIOD) {
    throw new Error(`${label} period must be an integer between ${MIN_BUILDER_PERIOD} and ${MAX_BUILDER_PERIOD}.`);
  }
}

export function validateVisualStrategySpec(spec: VisualStrategySpec): void {
  if (!spec.name.trim()) throw new Error("Strategy name is required.");
  if (spec.entryRules.length === 0 || spec.exitRules.length === 0) {
    throw new Error("At least 1 entry rule and 1 exit rule are required.");
  }
  if (
    spec.entryRules.length > MAX_BUILDER_RULES_PER_SIDE ||
    spec.exitRules.length > MAX_BUILDER_RULES_PER_SIDE
  ) {
    throw new Error(`Rules per side cannot exceed ${MAX_BUILDER_RULES_PER_SIDE}.`);
  }
  for (const rule of [...spec.entryRules, ...spec.exitRules]) {
    validateOperand(rule.left, "Left operand");
    if (rule.rightMode === "operand") {
      if (!rule.rightOperand) throw new Error(`Rule ${rule.id} is missing right operand.`);
      validateOperand(rule.rightOperand, "Right operand");
    } else if (rule.threshold === undefined || !Number.isFinite(rule.threshold)) {
      throw new Error(`Rule ${rule.id} requires a finite numeric threshold.`);
    }
  }
}

function computeSeries(candles: readonly Candle[], op: BuilderOperand): Array<number | null> {
  if (op.kind === "close") return candles.map((c) => c.close);
  if (op.kind === "sma") return computeSMA(candles, op.period);
  if (op.kind === "ema") return computeEMA(candles, op.period);
  return computeRSI(candles, op.period);
}

function evalRuleAt(
  i: number,
  left: Array<number | null>,
  right: Array<number | null> | number,
  cmp: BuilderComparator
): boolean {
  const l = left[i];
  const r = typeof right === "number" ? right : right[i];
  if (l === null || r === null || l === undefined || r === undefined) return false;
  if (cmp === "gt") return l > r;
  if (cmp === "lt") return l < r;
  if (i === 0) return false;
  const lPrev = left[i - 1];
  const rPrev = typeof right === "number" ? right : right[i - 1];
  if (lPrev === null || rPrev === null || lPrev === undefined || rPrev === undefined) return false;
  if (cmp === "crosses_above") return lPrev <= rPrev && l > r;
  return lPrev >= rPrev && l < r;
}

export function evaluateVisualStrategy(
  candles: readonly Candle[],
  spec: VisualStrategySpec,
  exec: StrategyExecutionParams
): BacktestResult {
  validateVisualStrategySpec(spec);

  const seriesCache = new Map<string, Array<number | null>>();
  const getSeries = (op: BuilderOperand) => {
    const key = op.kind === "close" ? "close" : `${op.kind}:${op.period}`;
    let cached = seriesCache.get(key);
    if (!cached) {
      cached = computeSeries(candles, op);
      seriesCache.set(key, cached);
    }
    return cached;
  };

  const compileSide = (rules: readonly BuilderRule[]) =>
    rules.map((r) => ({
      rule: r,
      left: getSeries(r.left),
      right: r.rightMode === "threshold" ? (r.threshold as number) : getSeries(r.rightOperand as BuilderOperand),
    }));

  const compiledEntry = compileSide(spec.entryRules);
  const compiledExit = compileSide(spec.exitRules);

  const res = runStrategyBacktest(
    candles,
    {
      id: spec.id,
      version: spec.version,
      name: spec.name,
      description: `Declarative visual strategy (${spec.entryRules.length} entry / ${spec.exitRules.length} exit rules)`,
      defaultParams: {},
      generateSignals: (bars) => {
        const signals: StrategySignal[] = new Array(bars.length).fill(null);
        for (let i = 0; i < bars.length; i++) {
          const evalGroup = (
            group: typeof compiledEntry,
            mode: "AND" | "OR"
          ) => {
            if (mode === "AND") {
              return group.every((g) => evalRuleAt(i, g.left, g.right, g.rule.comparator));
            }
            return group.some((g) => evalRuleAt(i, g.left, g.right, g.rule.comparator));
          };
          const shouldExit = evalGroup(compiledExit, spec.exitLogic);
          const shouldEnter = evalGroup(compiledEntry, spec.entryLogic);
          if (shouldExit) signals[i] = "sell";
          else if (shouldEnter) signals[i] = "buy";
        }
        return signals;
      },
    },
    {},
    { ...exec, stopLossPct: spec.stopLossPct }
  );

  return {
    ...res,
    assumptions: [
      ...res.assumptions,
      `Declarative IFX Visual Strategy Builder v${spec.version} (${spec.name}): AST-only evaluation, no arbitrary JS.`,
    ],
  };
}
