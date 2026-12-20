import React, { useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { parseResearchCsv } from "../../lib/research/csv";
import {
  runBacktest,
  runHoldoutBacktest,
  type BacktestResult,
  type Candle,
  type HoldoutBacktestResult,
} from "../../lib/research/backtest";
import {
  donchianBreakoutStrategy,
  emaCrossoverStrategy,
  meanReversionZScoreStrategy,
  momentumRocStrategy,
  runStrategyBacktest,
} from "../../lib/research/strategies";
import {
  runMonteCarloBootstrap,
  runWalkForwardValidation,
  type MonteCarloSummary,
  type WalkForwardSummary,
} from "../../lib/research/robustness";
import {
  ResearchChart,
  type ResearchChartStyle,
  type ResearchOverlayConfig,
} from "./ResearchChart";
import { ResearchEquityChart } from "./ResearchEquityChart";
import {
  ResearchOscillatorChart,
  type OscillatorKind,
} from "./ResearchOscillatorChart";
import { useFlags } from "../../hooks/useFlags";
import {
  compareAllStrategies,
  type StrategyComparisonRow,
} from "../../lib/research/metrics";

const LazyVelaChartAdapter = React.lazy(() =>
  import("./VelaChartAdapter").then((m) => ({ default: m.VelaChartAdapter }))
);

type StrategyChoice =
  | "sma_crossover"
  | "ema_crossover"
  | "momentum_roc"
  | "mean_reversion_zscore"
  | "donchian_breakout";

type ResultsTab = "overview" | "compare" | "trades" | "robustness" | "assumptions";

/** Clearly-labeled synthetic offline fixture for deterministic evaluation only. */
function buildSyntheticFixtureCsv(): string {
  const rows = ["time,open,high,low,close,volume"];
  let price = 100;
  for (let i = 0; i < 60; i++) {
    const t = 1_767_225_600 + i * 3600;
    const wave = Math.sin(i / 4) * 3.2 + Math.cos(i / 9) * 1.8;
    const open = Number(price.toFixed(4));
    const close = Number((100 + wave).toFixed(4));
    const high = Number((Math.max(open, close) + 0.8).toFixed(4));
    const low = Number((Math.min(open, close) - 0.8).toFixed(4));
    rows.push(`${t},${open},${high},${low},${close},${100 + (i % 7) * 25}`);
    price = close;
  }
  return rows.join("\n");
}

function MetricsCard({ title, result }: { title: string; result: BacktestResult }) {
  const { metrics } = result;
  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
          {title}
        </h3>
        <span className="text-xs text-[#94A3B8] tabular-nums">
          {metrics.closedTrades} closed trades
        </span>
      </div>
      <ResearchEquityChart points={result.equityCurve} label={`${title} equity curve`} />
      <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-[#94A3B8]">Final Equity</dt>
          <dd className="font-mono font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
            {metrics.finalEquity.toFixed(2)}
          </dd>
        </div>
        <div>
          <dt className="text-[#94A3B8]">Net Return</dt>
          <dd className="font-mono font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
            {metrics.netReturnPct.toFixed(2)}%
          </dd>
        </div>
        <div>
          <dt className="text-[#94A3B8]">Max Drawdown</dt>
          <dd className="font-mono font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
            {metrics.maxDrawdownPct.toFixed(2)}%
          </dd>
        </div>
        <div>
          <dt className="text-[#94A3B8]">Win Rate</dt>
          <dd className="font-mono font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
            {metrics.winRatePct === null ? "N/A" : `${metrics.winRatePct.toFixed(1)}%`}
          </dd>
        </div>
        <div>
          <dt className="text-[#94A3B8]">Total Fees</dt>
          <dd className="font-mono font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
            {metrics.totalFees.toFixed(2)}
          </dd>
        </div>
        <div>
          <dt className="text-[#94A3B8]">Open Position</dt>
          <dd className="font-mono font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            {metrics.openPosition ? "Yes (M2M)" : "Flat"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export const ResearchStudioWorkspace: React.FC = () => {
  const [csvText, setCsvText] = useState("");
  const [dataSourceLabel, setDataSourceLabel] = useState<"none" | "user_csv" | "synthetic_fixture">("none");
  const [candles, setCandles] = useState<Candle[]>([]);
  const [strategyId, setStrategyId] = useState<StrategyChoice>("sma_crossover");
  const [fastPeriod, setFastPeriod] = useState("2");
  const [slowPeriod, setSlowPeriod] = useState("5");
  const [initialCapital, setInitialCapital] = useState("10000");
  const [feeBps, setFeeBps] = useState("5");
  const [slippageBps, setSlippageBps] = useState("2");
  const [holdoutPct, setHoldoutPct] = useState("30");
  const [chartStyle, setChartStyle] = useState<ResearchChartStyle>("candles");
  const [overlays, setOverlays] = useState<ResearchOverlayConfig>({
    sma: true,
    ema: false,
    bollinger: false,
    vwap: false,
  });
  const [oscillator, setOscillator] = useState<OscillatorKind>("rsi");
  const { flags } = useFlags();
  const [chartEngine, setChartEngine] = useState<"lightweight" | "vela">("lightweight");
  const [comparison, setComparison] = useState<StrategyComparisonRow[]>([]);
  const [resultsTab, setResultsTab] = useState<ResultsTab>("overview");
  const [replayCursor, setReplayCursor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [replaySpeedMs, setReplaySpeedMs] = useState(500);
  const [error, setError] = useState<string | null>(null);
  const [singleResult, setSingleResult] = useState<BacktestResult | null>(null);
  const [holdoutResult, setHoldoutResult] = useState<HoldoutBacktestResult | null>(null);
  const [walkForward, setWalkForward] = useState<WalkForwardSummary | null>(null);
  const [monteCarlo, setMonteCarlo] = useState<MonteCarloSummary | null>(null);

  // Strict zero-lookahead replay slice
  const visibleCandles = useMemo(
    () => (replayCursor > 0 ? candles.slice(0, replayCursor) : candles),
    [candles, replayCursor]
  );

  useEffect(() => {
    if (!isPlaying || candles.length === 0) return;
    const timer = window.setInterval(() => {
      setReplayCursor((prev) => {
        if (prev >= candles.length) {
          setIsPlaying(false);
          return candles.length;
        }
        return prev + 1;
      });
    }, replaySpeedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, candles.length, replaySpeedMs]);

  const activeTrades = useMemo(() => {
    if (holdoutResult) return [...holdoutResult.inSample.trades, ...holdoutResult.heldOut.trades];
    return singleResult?.trades ?? [];
  }, [holdoutResult, singleResult]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvText(await file.text());
    setDataSourceLabel("user_csv");
  };

  const handleLoadSynthetic = () => {
    setCsvText(buildSyntheticFixtureCsv());
    setDataSourceLabel("synthetic_fixture");
    setError(null);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCsvText("");
    setDataSourceLabel("none");
    setCandles([]);
    setReplayCursor(0);
    setError(null);
    setSingleResult(null);
    setHoldoutResult(null);
    setWalkForward(null);
    setMonteCarlo(null);
    setComparison([]);
  };

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    setIsPlaying(false);
    setError(null);
    setSingleResult(null);
    setHoldoutResult(null);
    setWalkForward(null);
    setMonteCarlo(null);

    try {
      const parsed = parseResearchCsv(csvText);
      setCandles(parsed);
      setReplayCursor(parsed.length);
      if (dataSourceLabel === "none") setDataSourceLabel("user_csv");

      const fast = Number(fastPeriod);
      const slow = Number(slowPeriod);
      const cap = Number(initialCapital);
      const fee = Number(feeBps);
      const slip = Number(slippageBps);
      const pct = Number(holdoutPct);
      const exec = { initialCapital: cap, feeBps: fee, slippageBps: slip };

      const runSelected = (slice: Candle[]): BacktestResult => {
        if (strategyId === "sma_crossover") {
          return runBacktest(slice, {
            fastPeriod: fast,
            slowPeriod: slow,
            initialCapital: cap,
            feeBps: fee,
            slippageBps: slip,
          });
        }
        if (strategyId === "ema_crossover") {
          return runStrategyBacktest(slice, emaCrossoverStrategy, { fastPeriod: fast, slowPeriod: slow }, exec);
        }
        if (strategyId === "momentum_roc") {
          return runStrategyBacktest(slice, momentumRocStrategy, { lookback: Math.max(1, slow), entryPct: 1, exitPct: 0 }, exec);
        }
        if (strategyId === "mean_reversion_zscore") {
          return runStrategyBacktest(slice, meanReversionZScoreStrategy, { period: Math.max(2, slow), entryZ: 1.2, exitZ: 0 }, exec);
        }
        return runStrategyBacktest(slice, donchianBreakoutStrategy, { entryPeriod: Math.max(2, slow), exitPeriod: Math.max(1, fast) }, exec);
      };

      let primaryTrades = [];
      if (strategyId === "sma_crossover" && pct > 0 && pct < 100) {
        const splitIndex = Math.floor((parsed.length * (100 - pct)) / 100);
        const holdout = runHoldoutBacktest(
          parsed,
          { fastPeriod: fast, slowPeriod: slow, initialCapital: cap, feeBps: fee, slippageBps: slip },
          splitIndex
        );
        setHoldoutResult(holdout);
        primaryTrades = [...holdout.inSample.trades, ...holdout.heldOut.trades];
      } else if (pct > 0 && pct < 100 && parsed.length >= 12) {
        const splitIndex = Math.floor((parsed.length * (100 - pct)) / 100);
        const inSample = runSelected(parsed.slice(0, splitIndex));
        const heldOut = runSelected(parsed.slice(splitIndex));
        setHoldoutResult({
          inSample,
          heldOut,
          splitTime: parsed[splitIndex].time,
          assumptions: [
            ...inSample.assumptions,
            "Chronological non-overlapping split with independent capital and indicator warmup.",
          ],
        });
        primaryTrades = [...inSample.trades, ...heldOut.trades];
      } else {
        const full = runSelected(parsed);
        setSingleResult(full);
        primaryTrades = full.trades;
      }

      if (strategyId === "sma_crossover") {
        const minWindow = (slow + 2) * 2;
        if (parsed.length >= minWindow) {
          setWalkForward(
            runWalkForwardValidation(
              parsed,
              { fastPeriod: fast, slowPeriod: slow, initialCapital: cap, feeBps: fee, slippageBps: slip },
              Math.min(parsed.length, Math.max(minWindow, Math.floor(parsed.length / 2))),
              Math.max(1, Math.floor(parsed.length / 6)),
              0.7
            )
          );
        }
      }
      setMonteCarlo(runMonteCarloBootstrap(primaryTrades, 300, 42));
      setComparison(compareAllStrategies(parsed, fast, slow, exec));
      setResultsTab("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed.");
    }
  };

  const assumptions = holdoutResult?.assumptions || singleResult?.assumptions || [];

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              IFX Research Studio
            </h1>
            <p className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
              Isolated quantitative terminal · Lightweight Charts v5 · 5 deterministic strategies · zero-lookahead replay
            </p>
          </div>
          <span className="rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-700/40 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800">
            {dataSourceLabel === "synthetic_fixture"
              ? "Synthetic Test Fixture · Not Live Data"
              : "Historical Simulation Only · No Live Orders"}
          </span>
        </div>
      </div>

      {/* Controls & Strategy Config */}
      <form
        onSubmit={handleRun}
        className="space-y-4 rounded-2xl border border-white/10 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
      >
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="research-csv-text" className="text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                Or paste CSV rows
              </label>
              <button
                type="button"
                onClick={handleLoadSynthetic}
                className="text-[11px] font-medium text-[#D4AF37] underline cursor-pointer [[data-theme=pearl]_&]:text-[#7C5806]"
              >
                Load Synthetic Demo Fixture
              </button>
            </div>
            <textarea
              id="research-csv-text"
              rows={4}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setDataSourceLabel("user_csv");
              }}
              placeholder="time,open,high,low,close,volume"
              className="w-full rounded-xl border border-white/15 bg-[#05070B] p-2.5 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
            />
            <input
              id="research-csv-file"
              aria-label="Upload OHLCV CSV file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFile}
              className="text-xs text-[#CBD5E1]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-7">
            <div className="col-span-2 sm:col-span-3">
              <label htmlFor="strategy-select" className="block text-[11px] text-[#94A3B8]">
                Strategy
              </label>
              <select
                id="strategy-select"
                value={strategyId}
                onChange={(e) => setStrategyId(e.target.value as StrategyChoice)}
                className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#05070B] px-2.5 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
              >
                <option value="sma_crossover">SMA Crossover (v1.0.0)</option>
                <option value="ema_crossover">EMA Crossover (v1.0.0)</option>
                <option value="momentum_roc">Momentum ROC (v1.0.0)</option>
                <option value="mean_reversion_zscore">Mean Reversion Z-Score (v1.0.0)</option>
                <option value="donchian_breakout">Donchian Breakout (v1.0.0)</option>
              </select>
            </div>
            {[
              { id: "fast-period", label: "Fast SMA", val: fastPeriod, set: setFastPeriod },
              { id: "slow-period", label: "Slow SMA", val: slowPeriod, set: setSlowPeriod },
              { id: "init-cap", label: "Capital", val: initialCapital, set: setInitialCapital },
              { id: "fee-bps", label: "Fee (bps)", val: feeBps, set: setFeeBps },
              { id: "slip-bps", label: "Slip (bps)", val: slippageBps, set: setSlippageBps },
              { id: "holdout-pct", label: "Holdout %", val: holdoutPct, set: setHoldoutPct },
            ].map((f) => (
              <div key={f.id}>
                <label htmlFor={f.id} className="block text-[11px] text-[#94A3B8]">
                  {f.label}
                </label>
                <input
                  id={f.id}
                  type="number"
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#05070B] px-2.5 text-xs text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                />
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="h-9 rounded-xl bg-[#D4AF37] px-5 text-xs font-semibold text-[#05070B] hover:bg-[#E6C25A] cursor-pointer"
            >
              Run Deterministic Backtest
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="h-9 rounded-xl border border-white/15 px-4 text-xs font-medium text-[#CBD5E1] hover:bg-white/5 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {(["candles", "line", "area"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setChartStyle(s)}
                className={`h-8 rounded-lg border px-2.5 capitalize cursor-pointer ${
                  chartStyle === s
                    ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                    : "border-white/10 text-[#94A3B8] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
                }`}
              >
                {s}
              </button>
            ))}
            {(["sma", "ema", "bollinger", "vwap"] as const).map((k) => (
              <label key={k} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700">
                <input
                  type="checkbox"
                  checked={overlays[k]}
                  onChange={() => setOverlays((prev) => ({ ...prev, [k]: !prev[k] }))}
                />
                <span className="uppercase">{k}</span>
              </label>
            ))}
            <select
              aria-label="Oscillator pane"
              value={oscillator}
              onChange={(e) => setOscillator(e.target.value as OscillatorKind)}
              className="h-8 rounded-lg border border-white/10 bg-[#05070B] px-2 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800"
            >
              <option value="none">No Sub-Pane</option>
              <option value="rsi">RSI (14)</option>
              <option value="atr">ATR (14)</option>
            </select>
            {flags.research_vela_chart && (
              <select
                aria-label="Chart engine"
                value={chartEngine}
                onChange={(e) => setChartEngine(e.target.value as "lightweight" | "vela")}
                className="h-8 rounded-lg border border-white/10 bg-[#05070B] px-2 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800"
              >
                <option value="lightweight">Engine: Lightweight Charts</option>
                <option value="vela">Engine: Vela (Eval)</option>
              </select>
            )}
          </div>
        </div>
      </form>

      {/* Interactive Chart Terminal (Default: Lightweight Charts; optional feature-gated Vela adapter) */}
      {flags.research_vela_chart && chartEngine === "vela" ? (
        <React.Suspense fallback={<div className="h-[380px] rounded-2xl border border-white/10 bg-[#05070B]" />}>
          <LazyVelaChartAdapter candles={visibleCandles} />
        </React.Suspense>
      ) : (
        <ResearchChart
          candles={visibleCandles}
          trades={activeTrades}
          style={chartStyle}
          overlays={overlays}
          smaPeriod={Math.max(2, Number(fastPeriod) || 2)}
          emaPeriod={Math.max(2, Number(slowPeriod) || 5)}
        />
      )}

      {visibleCandles.length > 0 && (
        <ResearchOscillatorChart candles={visibleCandles} kind={oscillator} period={14} />
      )}

      {/* Chronological Replay Bar */}
      {candles.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#0B101B] p-3 text-xs [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
          <span className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            Bar Replay
          </span>
          <button
            type="button"
            aria-label="Replay step back"
            onClick={() => {
              setIsPlaying(false);
              setReplayCursor((c) => Math.max(1, c - 1));
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? "Pause replay" : "Play replay"}
            onClick={() => {
              if (replayCursor >= candles.length) setReplayCursor(1);
              setIsPlaying((p) => !p);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37] text-[#05070B] cursor-pointer"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            aria-label="Replay step forward"
            onClick={() => {
              setIsPlaying(false);
              setReplayCursor((c) => Math.min(candles.length, c + 1));
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Show all bars"
            onClick={() => {
              setIsPlaying(false);
              setReplayCursor(candles.length);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <input
            aria-label="Replay cursor"
            type="range"
            min={1}
            max={candles.length}
            value={replayCursor || candles.length}
            onChange={(e) => {
              setIsPlaying(false);
              setReplayCursor(Number(e.target.value));
            }}
            className="min-w-[140px] flex-1 accent-[#D4AF37]"
          />
          <select
            aria-label="Replay speed"
            value={replaySpeedMs}
            onChange={(e) => setReplaySpeedMs(Number(e.target.value))}
            className="h-8 rounded-lg border border-white/10 bg-[#05070B] px-2 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800"
          >
            <option value={1000}>1x</option>
            <option value={500}>2x</option>
            <option value={200}>5x</option>
          </select>
          <span className="font-mono text-[#94A3B8] tabular-nums">
            {replayCursor}/{candles.length}
          </span>
        </div>
      )}

      {/* Results Tabs */}
      {(holdoutResult || singleResult) && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-white/10 pb-2 [[data-theme=pearl]_&]:border-slate-200">
            {(
              [
                ["overview", "Overview & Equity"],
                ["compare", `Compare (${comparison.length})`],
                ["trades", `Trades Log (${activeTrades.length})`],
                ["robustness", "Robustness"],
                ["assumptions", "Assumptions"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setResultsTab(key)}
                className={`h-8 rounded-lg px-3 text-xs font-medium cursor-pointer ${
                  resultsTab === key
                    ? "bg-[#D4AF37] text-[#05070B]"
                    : "text-[#94A3B8] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {resultsTab === "overview" && (
            <>
              {holdoutResult && (
                <div className="grid gap-4 md:grid-cols-2">
                  <MetricsCard title="In-Sample Segment" result={holdoutResult.inSample} />
                  <MetricsCard title="Held-Out Segment" result={holdoutResult.heldOut} />
                </div>
              )}
              {singleResult && <MetricsCard title="Full-Sample Simulation" result={singleResult} />}
            </>
          )}

          {resultsTab === "compare" && (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              <table className="w-full text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[#94A3B8] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                    <th className="py-2 pr-3">Strategy</th>
                    <th className="py-2 pr-3">Return %</th>
                    <th className="py-2 pr-3">Max DD %</th>
                    <th className="py-2 pr-3">Trades</th>
                    <th className="py-2 pr-3">Win Rate</th>
                    <th className="py-2 pr-3">Profit Factor</th>
                    <th className="py-2">Expectancy</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map((row) => (
                    <tr key={row.id} className="border-b border-white/5 [[data-theme=pearl]_&]:border-slate-100">
                      <td className="py-1.5 pr-3 font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {row.name} <span className="text-[10px] text-[#94A3B8]">v{row.version}</span>
                      </td>
                      <td className="py-1.5 pr-3 font-mono">{row.result.metrics.netReturnPct.toFixed(2)}%</td>
                      <td className="py-1.5 pr-3 font-mono">{row.result.metrics.maxDrawdownPct.toFixed(2)}%</td>
                      <td className="py-1.5 pr-3 font-mono">{row.result.metrics.closedTrades}</td>
                      <td className="py-1.5 pr-3 font-mono">
                        {row.result.metrics.winRatePct === null ? "N/A" : `${row.result.metrics.winRatePct.toFixed(1)}%`}
                      </td>
                      <td className="py-1.5 pr-3 font-mono">
                        {row.extended.profitFactor === null ? "N/A" : row.extended.profitFactor.toFixed(2)}
                      </td>
                      <td className="py-1.5 font-mono">
                        {row.extended.expectancy === null ? "N/A" : row.extended.expectancy.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {resultsTab === "trades" && (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              {activeTrades.length === 0 ? (
                <p className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">No closed trades generated for this configuration.</p>
              ) : (
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-[#94A3B8] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                      <th className="py-2 pr-3">Entry Time</th>
                      <th className="py-2 pr-3">Entry</th>
                      <th className="py-2 pr-3">Exit</th>
                      <th className="py-2 pr-3">Qty</th>
                      <th className="py-2 pr-3">PnL</th>
                      <th className="py-2 pr-3">Return %</th>
                      <th className="py-2">Fees</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTrades.map((t) => (
                      <tr key={`${t.entryTime}-${t.exitTime}`} className="border-b border-white/5 [[data-theme=pearl]_&]:border-slate-100">
                        <td className="py-1.5 pr-3 font-mono text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                          {new Date(t.entryTime * 1000).toISOString().replace(".000Z", "Z")}
                        </td>
                        <td className="py-1.5 pr-3 font-mono">{t.entryPrice.toFixed(4)}</td>
                        <td className="py-1.5 pr-3 font-mono">{t.exitPrice.toFixed(4)}</td>
                        <td className="py-1.5 pr-3 font-mono">{t.quantity.toFixed(4)}</td>
                        <td className={`py-1.5 pr-3 font-mono ${t.pnl >= 0 ? "text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"}`}>
                          {t.pnl.toFixed(2)}
                        </td>
                        <td className="py-1.5 pr-3 font-mono">{t.returnPct.toFixed(2)}%</td>
                        <td className="py-1.5 font-mono">{t.fees.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {resultsTab === "robustness" && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0B101B] p-4 text-xs space-y-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <h3 className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Monte Carlo Bootstrap (Seed 42)</h3>
                {monteCarlo && (
                  <>
                    <p className="text-[#94A3B8] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                      {monteCarlo.iterations} iterations · {monteCarlo.tradeCount} closed trades
                    </p>
                    <dl className="grid grid-cols-5 gap-2 font-mono tabular-nums">
                      {(["p5", "p25", "p50", "p75", "p95"] as const).map((p) => (
                        <div key={p}>
                          <dt className="text-[#94A3B8] uppercase [[data-theme=pearl]_&]:text-slate-600">{p}</dt>
                          <dd className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            {monteCarlo.percentiles[p] === null
                              ? "N/A"
                              : `${(monteCarlo.percentiles[p] as number).toFixed(1)}%`}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {monteCarlo.warnings.map((w) => (
                      <p key={w} className="text-amber-300 [[data-theme=pearl]_&]:text-amber-800">
                        {w}
                      </p>
                    ))}
                  </>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0B101B] p-4 text-xs space-y-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <h3 className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Walk-Forward Validation</h3>
                {walkForward ? (
                  <>
                    <p className="text-[#94A3B8] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                      {walkForward.windows.length} chronological windows · Mean OOS:{" "}
                      {walkForward.meanOutOfSampleReturnPct === null
                        ? "N/A"
                        : `${walkForward.meanOutOfSampleReturnPct.toFixed(2)}%`}
                    </p>
                    {walkForward.overfittingWarnings.map((w) => (
                      <p key={w} className="text-amber-300 [[data-theme=pearl]_&]:text-amber-800">
                        {w}
                      </p>
                    ))}
                  </>
                ) : (
                  <p className="text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                    Select SMA Crossover with sufficient bars to run chronological walk-forward windows.
                  </p>
                )}
              </div>
            </div>
          )}

          {resultsTab === "assumptions" && (
            <div className="rounded-2xl border border-white/10 bg-[#0B101B] p-4 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
              <h2 className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Transparent Simulation Assumptions</h2>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
