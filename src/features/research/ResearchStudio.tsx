import { StrategyCoach } from "./StrategyCoach";
import { IndicatorLibraryDrawer } from "../../components/research/IndicatorLibraryDrawer";
import {
  parseStudioHandoff,
  STUDIO_HANDOFF_KEY,
  type ConversationalStrategyState,
  type StudioHandoffPayload,
} from "../../../shared/contracts/research/conversationState";
import {
  runStrategySpecV2AsBacktestResult,
  type ExitReason,
  type StrategySpecV2,
} from "../../lib/research/strategySpecV2";
import { HistoryError, pairs, periods, validateHistory, type HistoryInterval } from "../../lib/research/history";
import { describe as describeRules } from "../../../shared/contracts/research/strategyDraft";
import { VelaChartAdapter } from "./VelaChartAdapter";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { aggregateCandles } from "../../lib/research/timeframe";
import { MAX_RESEARCH_FILE_BYTES, parseResearchCsv } from "../../lib/research/csv";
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
import type { StrategyComparisonRow } from "../../lib/research/metrics";
import {
  runComparisonJob,
  runParameterSensitivity,
  type ParameterSweepPoint,
  type ResearchJobHandle,
} from "../../lib/research/workerClient";
import {
  compareTradebookWithSimulation,
  type ActualTradebookSummary,
} from "../../lib/research/tradebookCompare";
import {
  evaluateVisualStrategy,
  STRATEGY_BUILDER_TEMPLATES,
  type BuilderComparator,
  type BuilderIndicatorKind,
  type VisualStrategySpec,
} from "../../lib/research/strategyBuilder";
import {
  createPaperAccount,
  markPaperAccount,
  placePaperLimitOrder,
  setPaperRiskGuards,
  stepPaperAccountOnBar,
  submitPaperOrder,
  type PaperAccountState,
  type PaperOrderType,
} from "../../lib/research/paperTrading";

type StrategyChoice =
  | "sma_crossover"
  | "ema_crossover"
  | "momentum_roc"
  | "mean_reversion_zscore"
  | "donchian_breakout"
  | "visual_builder"
  | "spec_v2";

type StrategyHistoryRequest = Pick<ConversationalStrategyState, "instrument" | "timeframe">;

type ResultsTab =
  | "overview"
  | "compare"
  | "sensitivity"
  | "tradebook"
  | "paper"
  | "trades"
  | "robustness"
  | "assumptions";

const PREFS_STORAGE_KEY = "ifx_research_studio_prefs_v1";

type WorkspaceLayoutPreset = "single" | "dual_equity" | "multi_tf";

interface StudioPrefs {
  strategyId?: StrategyChoice;
  chartStyle?: ResearchChartStyle;
  overlays?: ResearchOverlayConfig;
  oscillator?: OscillatorKind;
  layoutPreset?: WorkspaceLayoutPreset;
}

function loadStudioPrefs(): StudioPrefs {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StudioPrefs) : {};
  } catch {
    return {};
  }
}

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

export const ResearchStudioWorkspace: React.FC<{ allowVela?: boolean }> = ({ allowVela = false }) => {
  const [engine, setEngine] = useState<"lwc" | "vela">("lwc");
  const [showIndicatorLib, setShowIndicatorLib] = useState(false);
  const initialHandoffRef = useRef<StudioHandoffPayload | null | undefined>(undefined);
  if (initialHandoffRef.current === undefined) {
    let found: StudioHandoffPayload | null = null;
    if (typeof window !== "undefined") {
      try {
        found = parseStudioHandoff(window.sessionStorage.getItem(STUDIO_HANDOFF_KEY));
        if (found) window.sessionStorage.removeItem(STUDIO_HANDOFF_KEY);
      } catch {
        found = null;
      }
    }
    initialHandoffRef.current = found;
  }
  const initialHandoff = initialHandoffRef.current;
  const isValidPair = (v: string | null | undefined): v is (typeof pairs)[number] =>
    Boolean(v && (pairs as readonly string[]).includes(v));
  const isValidTf = (v: string | null | undefined): v is HistoryInterval =>
    Boolean(v && Object.hasOwn(periods, v));
  const requestedPair = initialHandoff?.instrument;
  const requestedInterval = initialHandoff?.timeframe;
  const unsupportedHandoff = Boolean(
    (requestedPair && !isValidPair(requestedPair)) || (requestedInterval && !isValidTf(requestedInterval))
  );
  const initialPair = isValidPair(requestedPair) ? requestedPair : "EURUSD";
  const initialInterval: HistoryInterval = isValidTf(requestedInterval) ? requestedInterval : "1d";
  const initialHasV2 = Boolean(
    initialHandoff?.fastMa &&
      initialHandoff?.slowMa &&
      (initialHandoff.exitOnOppositeCross || initialHandoff.stopLossPct !== null || initialHandoff.takeProfitPct !== null)
  );
  const initialPrefs = useMemo(() => loadStudioPrefs(), []);
  const [csvText, setCsvText] = useState("");
  const [dataSourceLabel, setDataSourceLabel] = useState<"none" | "historical_market" | "user_csv" | "synthetic_fixture">("none");
  const [candles, setCandles] = useState<Candle[]>([]);
  const savedStrategy = initialPrefs.strategyId === "spec_v2" ? undefined : initialPrefs.strategyId;
  const [strategyId, setStrategyId] = useState<StrategyChoice>(
    initialHasV2 ? "spec_v2" : savedStrategy ?? "sma_crossover"
  );
  const [fastPeriod, setFastPeriod] = useState(
    initialHandoff?.fastMa ? String(initialHandoff.fastMa.period) : "2"
  );
  const [slowPeriod, setSlowPeriod] = useState(
    initialHandoff?.slowMa ? String(initialHandoff.slowMa.period) : "5"
  );
  const [specV2Config, setSpecV2Config] = useState<StrategySpecV2 | null>(null);
  const [reviewedHistory, setReviewedHistory] = useState<StrategyHistoryRequest | null>(null);
  const [v2ExitBreakdown, setV2ExitBreakdown] = useState<Record<ExitReason, number> | null>(null);
  const [loadedDatasetMeta, setLoadedDatasetMeta] = useState<{ symbol: string; timeframe: keyof typeof periods } | null>(null);
  const [initialCapital, setInitialCapital] = useState("10000");
  const [feeBps, setFeeBps] = useState("5");
  const [slippageBps, setSlippageBps] = useState("2");
  const [holdoutPct, setHoldoutPct] = useState("30");
  const [chartStyle, setChartStyle] = useState<ResearchChartStyle>(initialPrefs.chartStyle ?? "candles");
  const [overlays, setOverlays] = useState<ResearchOverlayConfig>(
    initialPrefs.overlays ?? {
      sma: true,
      ema: false,
      bollinger: false,
      vwap: false,
    }
  );
  const [oscillator, setOscillator] = useState<OscillatorKind>(initialPrefs.oscillator ?? "rsi");
  const [layoutPreset, setLayoutPreset] = useState<WorkspaceLayoutPreset>(
    initialPrefs.layoutPreset ?? "single"
  );
  // Multi-timeframe cursor syncing and execution markers remain on Lightweight Charts.
  const useVela = allowVela && engine === "vela" && layoutPreset !== "multi_tf";
  const PriceChart = useVela ? VelaChartAdapter : ResearchChart;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [syncTime, setSyncTime] = useState<number | null>(null);
  const [comparison, setComparison] = useState<StrategyComparisonRow[]>([]);
  const [isComparing, setIsComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState<ParameterSweepPoint[]>([]);
  const [actualTrades, setActualTrades] = useState("");
  const [actualReturnPct, setActualReturnPct] = useState("");
  const [actualMaxDdPct, setActualMaxDdPct] = useState("");
  const [actualWinRatePct, setActualWinRatePct] = useState("");
  const [actualProfitFactor, setActualProfitFactor] = useState("");
  const [actualTotalFees, setActualTotalFees] = useState("");
  const [builderTemplateId, setBuilderTemplateId] = useState(STRATEGY_BUILDER_TEMPLATES[0].id);
  const [customSpec, setCustomSpec] = useState<VisualStrategySpec>(() => STRATEGY_BUILDER_TEMPLATES[0]);
  const [paperAccount, setPaperAccount] = useState<PaperAccountState>(() =>
    createPaperAccount(10_000, 5, 2)
  );
  const [paperOrderType, setPaperOrderType] = useState<PaperOrderType>("MARKET");
  const [paperLimitPrice, setPaperLimitPrice] = useState("");
  const [paperFraction, setPaperFraction] = useState("1");
  const [paperStopLoss, setPaperStopLoss] = useState("");
  const [paperTakeProfit, setPaperTakeProfit] = useState("");
  const [paperError, setPaperError] = useState<string | null>(null);
  const [resultsTab, setResultsTab] = useState<ResultsTab>("overview");
  const [replayCursor, setReplayCursor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [replaySpeedMs, setReplaySpeedMs] = useState(500);
  const [error, setError] = useState<string | null>(null);
  const [singleResult, setSingleResult] = useState<BacktestResult | null>(null);
  const [holdoutResult, setHoldoutResult] = useState<HoldoutBacktestResult | null>(null);
  const [walkForward, setWalkForward] = useState<WalkForwardSummary | null>(null);
  const [monteCarlo, setMonteCarlo] = useState<MonteCarloSummary | null>(null);
  const comparisonJobRef = useRef<ResearchJobHandle<StrategyComparisonRow[]> | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ strategyId, chartStyle, overlays, oscillator, layoutPreset })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [strategyId, chartStyle, overlays, oscillator, layoutPreset]);

  useEffect(() => {
    return () => {
      comparisonJobRef.current?.cancel();
      activeJobIdRef.current = null;
    };
  }, []);

function parseFiniteOrDefault(raw: string, fallback: number): number {
  if (raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

  const applyReplayCursor = (nextRaw: number) => {
    const prev = replayCursor;
    const next = candles.length === 0 ? 0 : Math.max(1, Math.min(candles.length, nextRaw));
    setReplayCursor(next);
    if (candles.length === 0 || next === prev) return;

    if (next > prev) {
      setPaperAccount((acc) => {
        let updated = acc;
        for (let idx = Math.max(1, prev); idx < next; idx++) {
          updated = stepPaperAccountOnBar(updated, candles[idx]);
        }
        return updated;
      });
    } else {
      const cutoffTime = candles[next - 1].time;
      setPaperAccount((acc) => {
        const hasFutureOrder = acc.orders.some((o) => o.time > cutoffTime);
        if (hasFutureOrder) {
          return createPaperAccount(
            parseFiniteOrDefault(initialCapital, 10_000),
            parseFiniteOrDefault(feeBps, 5),
            parseFiniteOrDefault(slippageBps, 2)
          );
        }
        const prunedLimits = acc.pendingLimits.filter((l) => l.createdAt <= cutoffTime);
        return prunedLimits.length === acc.pendingLimits.length
          ? acc
          : { ...acc, pendingLimits: prunedLimits };
      });
    }
  };

  useEffect(() => {
    if (candles.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Escape" && isFullscreen) {
        e.preventDefault();
        setIsFullscreen(false);
      } else if (e.code === "Space") {
        e.preventDefault();
        if (replayCursor >= candles.length) applyReplayCursor(1);
        setIsPlaying((p) => !p);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        setIsPlaying(false);
        applyReplayCursor(replayCursor - 1);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        setIsPlaying(false);
        applyReplayCursor(replayCursor + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [candles, replayCursor, isFullscreen]);

  // Strict zero-lookahead replay slice
  const isReplaying = candles.length > 0 && replayCursor < candles.length;
  const visibleCandles = useMemo(
    () => (candles.length === 0 ? [] : candles.slice(0, Math.max(0, replayCursor))),
    [candles, replayCursor]
  );

  const htfCandles = useMemo(
    () => (layoutPreset === "multi_tf" ? aggregateCandles(visibleCandles, 4) : []),
    [layoutPreset, visibleCandles]
  );

  useEffect(() => {
    if (!isPlaying || candles.length === 0) return;
    const timer = window.setInterval(() => {
      if (replayCursor >= candles.length) {
        setIsPlaying(false);
      } else {
        applyReplayCursor(replayCursor + 1);
      }
    }, replaySpeedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, candles, replayCursor, replaySpeedMs]);

  const activeTrades = useMemo(() => {
    const all = holdoutResult
      ? [...holdoutResult.inSample.trades, ...holdoutResult.heldOut.trades]
      : singleResult?.trades ?? [];
    if (visibleCandles.length === 0) return [];
    if (replayCursor >= candles.length) return all;
    const maxVisibleTime = visibleCandles[visibleCandles.length - 1].time;
    return all.filter((t) => t.exitTime <= maxVisibleTime);
  }, [holdoutResult, singleResult, visibleCandles, replayCursor, candles.length]);

  const [pair,setPair]=useState<string>(initialPair);
  const [interval,setIntervalChoice]=useState<keyof typeof periods>(initialInterval);
  const [feed,setFeed]=useState("");
  const [source,setSource]=useState("");
  const [loadingHistory,setLoadingHistory]=useState(false);
  const [runName,setRunName]=useState("");
  const [coachKey,setCoachKey]=useState(0);
  const pendingHistory=useRef<AbortController|null>(null);
  const stopFeed=()=>{
    pendingHistory.current?.abort();pendingHistory.current=null;setFeed("");setSource("");setLoadingHistory(false);
  };
  const clearDataset=()=>{
    comparisonJobRef.current?.cancel();activeJobIdRef.current=null;setIsComparing(false);setIsPlaying(false);
    setHoldoutResult(null);setSingleResult(null);setCandles([]);setReplayCursor(0);setMonteCarlo(null);
    setComparison([]);setSensitivity([]);setWalkForward(null);setError(null);setRunName("");setIsFullscreen(false);
    setPaperAccount(createPaperAccount(10000,5,2));setPaperError(null);setSyncTime(null);
    setLoadedDatasetMeta(null);setV2ExitBreakdown(null);
  };
  async function history(symbol: string, tf: HistoryInterval) {
    stopFeed();
    clearDataset();
    setDataSourceLabel("none");
    const request = new AbortController();
    pendingHistory.current = request;
    setLoadingHistory(true);
    const timer = setTimeout(() => request.abort(), 18000);
    try {
      const query = new URLSearchParams({ symbol, tf, limit: "240" });
      const response = await fetch("/api/intelligence/candles?" + query, {
        signal: request.signal,
        credentials: "omit",
      });
      if (response.status === 429) throw new HistoryError("Too many requests. Wait a moment and retry.");
      if (response.status === 401 || response.status === 403) {
        throw new HistoryError("This market history is unavailable with your current access.");
      }
      if (!response.ok) throw new HistoryError("The history service is unavailable. Retry.");
      if (response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
        throw new HistoryError("The history service returned an unexpected response. Retry.");
      }
      let body: { success?: boolean; data?: unknown } | null;
      try {
        body = await response.json();
      } catch {
        throw new HistoryError("The history service returned unreadable data. Retry.");
      }
      if (body?.success !== true) throw new HistoryError("The history service could not load this market. Retry.");
      const data = validateHistory(body.data, symbol, tf);
      if (request.signal.aborted || pendingHistory.current !== request) return;
      setCandles(data.bars);
      setReplayCursor(data.bars.length);
      setSource(data.label);
      setDataSourceLabel("historical_market");
      setLoadedDatasetMeta({ symbol, timeframe: tf });
    } catch (err) {
      if (pendingHistory.current !== request) return;
      setFeed(request.signal.aborted ? "History took too long to load. Retry."
        : err instanceof HistoryError ? err.message : "Could not connect to the history service. Retry.");
    } finally {
      clearTimeout(timer);
      if (pendingHistory.current === request) {
        pendingHistory.current = null;
        setLoadingHistory(false);
      }
    }
  }

  useEffect(() => {
    if (unsupportedHandoff) setFeed("History for the requested market or interval is unavailable. Choose a supported market.");
    else void history(initialPair, initialInterval);
    return () => {
      pendingHistory.current?.abort();
      pendingHistory.current = null;
    };
  }, []);

  function useLocalDataset(bars: Candle[], label: "user_csv" | "synthetic_fixture") {
    stopFeed();
    clearDataset();
    setCandles(bars);
    setReplayCursor(bars.length);
    setDataSourceLabel(label);
  }

  function importCsv(raw: string) {
    try {
      useLocalDataset(parseResearchCsv(raw), "user_csv");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid CSV. Check its header and candle values.");
    }
  }

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > MAX_RESEARCH_FILE_BYTES) {
      setError("CSV exceeds the 2 MiB limit.");
      return;
    }
    const outstandingHistory = pendingHistory.current;
    if (outstandingHistory) stopFeed();
    const request = new AbortController();
    pendingHistory.current = request;
    try {
      const raw = await file.text();
      if (request.signal.aborted || pendingHistory.current !== request) return;
      setCsvText(raw);
      importCsv(raw);
    } catch {
      if (pendingHistory.current === request) setError("Could not read the CSV file.");
    } finally {
      if (pendingHistory.current === request) pendingHistory.current = null;
    }
  };

  const handleLoadSynthetic = () => {
    useLocalDataset(parseResearchCsv(buildSyntheticFixtureCsv()), "synthetic_fixture");
  };

  const handleReset = () => {
    stopFeed();setCoachKey(k=>k+1);setRunName("");setIsFullscreen(false);
    setSpecV2Config(null);
    setReviewedHistory(null);
    setBuilderTemplateId(STRATEGY_BUILDER_TEMPLATES[0].id);setCustomSpec(STRATEGY_BUILDER_TEMPLATES[0]);
    comparisonJobRef.current?.cancel();
    activeJobIdRef.current = null;
    setIsComparing(false);
    setCompareError(null);
    setIsPlaying(false);
    setCsvText("");
    setDataSourceLabel("none");
    setLoadedDatasetMeta(null);
    setEngine("lwc");
    setActualTrades(""); setActualReturnPct(""); setActualMaxDdPct("");
    setActualWinRatePct(""); setActualProfitFactor(""); setActualTotalFees("");
    setPaperLimitPrice(""); setPaperStopLoss(""); setPaperTakeProfit("");
    setSyncTime(null);
    setCandles([]);
    setReplayCursor(0);
    setError(null);
    setSingleResult(null);
    setHoldoutResult(null);
    setWalkForward(null);
    setMonteCarlo(null);
    setComparison([]);
    setSensitivity([]);
    setPaperError(null);
    setPaperAccount(
      createPaperAccount(
        parseFiniteOrDefault(initialCapital, 10_000),
        parseFiniteOrDefault(feeBps, 5),
        parseFiniteOrDefault(slippageBps, 2)
      )
    );
    try {
      window.localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleCancelComparison = () => {
    comparisonJobRef.current?.cancel();
    activeJobIdRef.current = null;
    setIsComparing(false);
  };

  function checkStrategyHistory(request: StrategyHistoryRequest): string | null {
    const { instrument, timeframe } = request;
    if ((instrument && !isValidPair(instrument)) || (timeframe && !isValidTf(timeframe))) {
      return "The strategy requests a market or interval that Studio history does not support.";
    }
    if (!instrument && !timeframe) return null;
    if (loadingHistory || !loadedDatasetMeta ||
        (instrument && loadedDatasetMeta.symbol !== instrument) ||
        (timeframe && loadedDatasetMeta.timeframe !== timeframe)) {
      return "Load market history that matches the strategy before running.";
    }
    return null;
  }

  const simulate = (
    selected: StrategyChoice,
    chosen: VisualStrategySpec,
    overrideV2?: StrategySpecV2,
    confirmedHistory?: StrategyHistoryRequest
  ) => {
    comparisonJobRef.current?.cancel();
    activeJobIdRef.current = null;
    setIsComparing(false);
    setCompareError(null);
    setIsPlaying(false);
    setError(null);
    setSingleResult(null);
    setHoldoutResult(null);
    setWalkForward(null);
    setMonteCarlo(null);
    setComparison([]);
    setSensitivity([]);
    setV2ExitBreakdown(null);

    if (loadingHistory || candles.length === 0) {
      setError("Load market history, import a CSV or select the sample before running.");
      return;
    }
    if (dataSourceLabel === "historical_market" &&
        (!loadedDatasetMeta || loadedDatasetMeta.symbol !== pair || loadedDatasetMeta.timeframe !== interval)) {
      setError("Load history for the selected market and interval before running.");
      return;
    }

    try {
      const coachStrategy = selected === "spec_v2" || (selected === "visual_builder" && chosen.id === "ifx_custom");
      const requiredHistory = confirmedHistory ?? (coachStrategy ? reviewedHistory : null);
      if (coachStrategy && !requiredHistory) throw new Error("Review and confirm the strategy before running.");
      if (requiredHistory) {
        const mismatch = checkStrategyHistory(requiredHistory);
        if (mismatch) throw new Error(mismatch);
      }
      const parsed = candles;
      const activeV2 = overrideV2 ?? specV2Config;
      if (selected === "spec_v2" && !activeV2) throw new Error("Review and confirm the strategy before running.");
      const fast = selected === "spec_v2" && activeV2 ? activeV2.fastMa.period : Number(fastPeriod);
      const slow = selected === "spec_v2" && activeV2 ? activeV2.slowMa.period : Number(slowPeriod);
      const cap = Number(initialCapital);
      const fee = Number(feeBps);
      const slip = Number(slippageBps);
      const pct = Number(holdoutPct);
      const exec = { initialCapital: cap, feeBps: fee, slippageBps: slip };

      const runSelected = (slice: Candle[]): BacktestResult => {
        if (selected === "spec_v2" && activeV2) {
          const out = runStrategySpecV2AsBacktestResult(slice, {
            ...activeV2,
            initialCapital: cap,
            feeBps: fee,
            slippageBps: slip,
          });
          setV2ExitBreakdown(out.exitBreakdown);
          return out.result;
        }
        if (selected === "sma_crossover") {
          return runBacktest(slice, {
            fastPeriod: fast,
            slowPeriod: slow,
            initialCapital: cap,
            feeBps: fee,
            slippageBps: slip,
          });
        }
        if (selected === "ema_crossover") {
          return runStrategyBacktest(slice, emaCrossoverStrategy, { fastPeriod: fast, slowPeriod: slow }, exec);
        }
        if (selected === "momentum_roc") {
          return runStrategyBacktest(slice, momentumRocStrategy, { lookback: Math.max(1, slow), entryPct: 1, exitPct: 0 }, exec);
        }
        if (selected === "mean_reversion_zscore") {
          return runStrategyBacktest(slice, meanReversionZScoreStrategy, { period: Math.max(2, slow), entryZ: 1.2, exitZ: 0 }, exec);
        }
        if (selected === "visual_builder") {
          return evaluateVisualStrategy(slice, chosen, exec);
        }
        return runStrategyBacktest(slice, donchianBreakoutStrategy, { entryPeriod: Math.max(2, slow), exitPeriod: Math.max(1, fast) }, exec);
      };

      let primaryTrades = [];
      if (selected === "sma_crossover" && pct > 0 && pct < 100) {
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

      if (selected === "sma_crossover") {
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

      const fastGrid = [Math.max(1, fast - 1), fast, fast + 1, fast + 2];
      const slowGrid = [Math.max(2, slow - 2), slow, slow + 2, slow + 4];
      setSensitivity(runParameterSensitivity(parsed, fastGrid, slowGrid, exec));

      // Each successful run starts an independent simulation, even without Reset.
      const nextAccount = createPaperAccount(cap, fee, slip);
      setReplayCursor(parsed.length);
      setSyncTime(null);
      setPaperAccount(nextAccount);
      setPaperError(null);
      setPaperLimitPrice(""); setPaperStopLoss(""); setPaperTakeProfit("");
      const job = runComparisonJob(parsed, fast, slow, exec);
      comparisonJobRef.current = job;
      activeJobIdRef.current = job.jobId;
      setIsComparing(true);
      job.promise
        .then((rows) => {
          if (activeJobIdRef.current === job.jobId) {
            setComparison(rows);
            setIsComparing(false);
          }
        })
        .catch((err) => {
          if (activeJobIdRef.current === job.jobId) {
            setIsComparing(false);
            const msg = err instanceof Error ? err.message : "Comparison failed.";
            if (!/cancel/i.test(msg)) setCompareError(msg);
          }
        });

      setRunName(
        selected === "spec_v2" && activeV2
          ? `${activeV2.name}${activeV2.stopLossPct ? ` · SL ${activeV2.stopLossPct}%` : ""}`
          : selected === "visual_builder"
            ? describeRules(chosen.entryRules, chosen.entryLogic) + " → " + describeRules(chosen.exitRules, chosen.exitLogic)
            : selected.replace(/_/g, " ")
      );
      setResultsTab("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed.");
    }
  };

  const tradebookBaseline = holdoutResult?.heldOut ?? singleResult;
  const tradebookDiff = useMemo(() => {
    if (!tradebookBaseline) return null;
    const fields = [actualTrades, actualReturnPct, actualMaxDdPct, actualWinRatePct, actualTotalFees];
    if (fields.some(v => !v.trim() || !Number.isFinite(Number(v))) ||
        !Number.isSafeInteger(Number(actualTrades)) || Number(actualTrades) < 0 ||
        Number(actualWinRatePct) < 0 || Number(actualWinRatePct) > 100 ||
        Number(actualTotalFees) < 0 || (actualProfitFactor.trim() &&
        (!Number.isFinite(Number(actualProfitFactor)) || Number(actualProfitFactor) < 0))) return null;
    const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
    const summary: ActualTradebookSummary = {
      closedTrades: Math.max(0, Number(actualTrades) || 0),
      netReturnPct: numOrNull(actualReturnPct),
      maxDrawdownPct: numOrNull(actualMaxDdPct),
      winRatePct: numOrNull(actualWinRatePct),
      profitFactor: numOrNull(actualProfitFactor),
      totalFees: Number(actualTotalFees) || 0,
    };
    return compareTradebookWithSimulation(summary, tradebookBaseline);
  }, [
    tradebookBaseline,
    actualTrades,
    actualReturnPct,
    actualMaxDdPct,
    actualWinRatePct,
    actualProfitFactor,
    actualTotalFees,
  ]);

  const assumptions = holdoutResult?.assumptions || singleResult?.assumptions || [];

  return (
    <div data-local-research="" className="mx-auto space-y-5 [&_button]:scroll-mt-24 [&_button]:scroll-mb-24 max-sm:[&_button]:min-h-11 max-sm:[&_select]:min-h-11 max-sm:[&_input[type=number]]:min-h-11 px-4 py-6 sm:px-6 lg:px-10">
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              IFX Research Studio
            </h1>
            <p className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
              Describe a strategy, review its rules and test historical prices. No real orders.
            </p>
          </div>
          <span className="rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-700/40 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800">
            {dataSourceLabel === "synthetic_fixture"
              ? "Synthetic Test Fixture · Not Live Data"
              : "Historical Simulation Only · No Live Orders"}
          </span>
        </div>
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-500/30 p-4 text-sm">
        <strong>History</strong>
        <select aria-label="Market" className="min-h-11 rounded-lg border border-slate-500/40 bg-[#0B101B] px-3 [[data-theme=pearl]_&]:bg-white" value={pair} onChange={e=>{setPair(e.target.value);void history(e.target.value,interval)}}>{pairs.map(v=><option key={v}>{v}</option>)}</select>
        <select aria-label="Interval" className="min-h-11 rounded-lg border border-slate-500/40 bg-[#0B101B] px-3 [[data-theme=pearl]_&]:bg-white" value={interval} onChange={e=>{const tf=e.target.value as keyof typeof periods;setIntervalChoice(tf);void history(pair,tf)}}>{Object.keys(periods).map(v=><option key={v}>{v}</option>)}</select>
        <button type="button" className="min-h-11 rounded-lg border border-slate-500/40 px-4 font-semibold" onClick={()=>void history(pair,interval)} disabled={loadingHistory}>{loadingHistory?"Loading history…":"Load history"}</button>
        <span aria-live="polite" className="text-xs">{feed||source||(!loadingHistory && (dataSourceLabel === "synthetic_fixture" ? "Synthetic sample" : dataSourceLabel === "user_csv" ? "Imported CSV" : "Select a market and load history."))}</span>
      </section>
      <StrategyCoach
        key={coachKey}
        initialHandoff={coachKey === 0 ? initialHandoff : null}
        ready={candles.length > 0 && !loadingHistory}
        checkHistory={checkStrategyHistory}
        summary={
          (source || (dataSourceLabel === "synthetic_fixture" ? "Synthetic sample" : dataSourceLabel === "user_csv" ? "User CSV" : "No dataset loaded")) +
          " · capital " + initialCapital +
          " · fees " + feeBps + " bps · slippage " + slippageBps + " bps · holdout " + holdoutPct + "%"
        }
        onSyncState={(nextState: ConversationalStrategyState) => {
          setReviewedHistory(null);
          setSpecV2Config(null);
          if (nextState.fastMa) setFastPeriod(String(nextState.fastMa.period));
          if (nextState.slowMa) setSlowPeriod(String(nextState.slowMa.period));
          if ((nextState.instrument && !isValidPair(nextState.instrument)) ||
              (nextState.timeframe && !isValidTf(nextState.timeframe))) return;

          const nextPair = nextState.instrument ?? pair;
          const nextTf = isValidTf(nextState.timeframe) ? nextState.timeframe : interval;
          if (nextPair !== pair || nextTf !== interval) {
            setPair(nextPair);
            setIntervalChoice(nextTf);
            void history(nextPair, nextTf);
          }
        }}
        onRunSpecV2={(spec, { instrument, timeframe }) => {
          const market = { instrument, timeframe };
          setReviewedHistory(market);
          setSpecV2Config(spec);
          setStrategyId("spec_v2");
          setFastPeriod(String(spec.fastMa.period));
          setSlowPeriod(String(spec.slowMa.period));
          simulate("spec_v2", customSpec, spec, market);
          requestAnimationFrame(() => document.getElementById("ifx-run-report")?.scrollIntoView?.({ block: "center" }));
        }}
        onRun={(draft, { instrument, timeframe }) => {
          const market = { instrument, timeframe };
          setReviewedHistory(market);
          setStrategyId("visual_builder");
          setBuilderTemplateId(draft.id);
          setCustomSpec(draft);
          simulate("visual_builder", draft, undefined, market);
          requestAnimationFrame(() => document.getElementById("ifx-run-report")?.scrollIntoView?.({ block: "center" }));
        }}
      />
      {tradebookBaseline&&!isReplaying&&<div id="ifx-run-report" role="status" className="rounded-xl border border-slate-500/40 p-4 text-sm">
        <strong>{holdoutResult?"Held-out simulation":"Historical simulation"}</strong> · {runName}
        <p className="mt-2 font-mono">Net return {tradebookBaseline.metrics.netReturnPct.toFixed(2)}% · Drawdown {tradebookBaseline.metrics.maxDrawdownPct.toFixed(2)}% · {tradebookBaseline.metrics.closedTrades} closed trades</p>
        {v2ExitBreakdown&&<p className="mt-1 font-mono text-xs opacity-80">Exits — Signal: {v2ExitBreakdown.signal} · Stop-Loss: {v2ExitBreakdown.stop_loss} · Take-Profit: {v2ExitBreakdown.take_profit} · Trailing: {v2ExitBreakdown.trailing_stop} · Daily Guard: {v2ExitBreakdown.daily_loss_guard}</p>}
        <p className="mt-1 text-[11px] opacity-75">
          Run manifest · {loadedDatasetMeta?.symbol ?? pair} ({loadedDatasetMeta?.timeframe ?? interval}) · {candles.length} closed bars ({dataSourceLabel}) · capital {initialCapital} · fees {feeBps} bps · slippage {slippageBps} bps · holdout {holdoutPct}% · engine v1.0.0
        </p>
        {tradebookBaseline.metrics.closedTrades===0&&<p>No closed trades. Check the warmup period and sample size.</p>}
      </div>}
      {candles.length === 0 && !isFullscreen ? (
        <div role="status" className="rounded-2xl border border-dashed border-slate-500/50 p-6 text-center text-sm text-slate-300 [[data-theme=pearl]_&]:text-slate-600">
          {loadingHistory
            ? "Loading verified historical closed candles..."
            : "Load history for a market to see its chart."}
        </div>
      ) : <div
        className={
          isFullscreen
            ? "fixed inset-0 z-[100] overflow-y-auto bg-[#05070B] px-4 pb-6 pt-20 space-y-3 [[data-theme=pearl]_&]:bg-slate-50"
            : "space-y-3"
        }
      >
        {isFullscreen && (
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              IFX Research Terminal · Fullscreen Workspace
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="h-8 rounded-lg border border-white/15 px-3 text-xs text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-800"
            >
              Close Fullscreen
            </button>
          </div>
        )}
        <div
          className={
            layoutPreset === "single"
              ? "grid grid-cols-1 gap-3"
              : "grid grid-cols-1 gap-3 lg:grid-cols-2"
          }
        >
          <PriceChart
            title={layoutPreset === "multi_tf" ? "Primary (1x)" : undefined}
            candles={visibleCandles}
            trades={activeTrades}
            style={chartStyle}
            overlays={overlays}
            smaPeriod={Math.max(2, Number(fastPeriod) || 2)}
            emaPeriod={Math.max(2, Number(slowPeriod) || 5)}
            height={isFullscreen ? 460 : 380}
            syncTime={syncTime}
            onCrosshairTimeChange={setSyncTime}
          />
          {layoutPreset === "multi_tf" && (
            <ResearchChart
              title="Higher Timeframe (4x Aggregated)"
              candles={htfCandles}
              trades={activeTrades}
              style={chartStyle}
              overlays={overlays}
              smaPeriod={Math.max(2, Number(fastPeriod) || 2)}
              emaPeriod={Math.max(2, Number(slowPeriod) || 5)}
              height={isFullscreen ? 460 : 380}
              syncTime={syncTime}
              onCrosshairTimeChange={setSyncTime}
            />
          )}
          {layoutPreset === "dual_equity" && tradebookBaseline && !isReplaying && (
            <div className="rounded-2xl border border-white/10 bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              <div className="mb-2 text-xs font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                Synchronized Equity Curve
              </div>
              <ResearchEquityChart points={tradebookBaseline.equityCurve} label="Simulated Equity" />
            </div>
          )}
        </div>
      </div>}

      {visibleCandles.length > 0 && (
        <ResearchOscillatorChart candles={visibleCandles} kind={oscillator} period={14} />
      )}

      {/* Controls & Strategy Config */}
      <form
        onSubmit={e=>{e.preventDefault();simulate(strategyId,customSpec)}}
        className="space-y-4 rounded-2xl border border-white/10 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
      >
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-7">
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
                <option value="spec_v2">Canonical Spec V2 (SL/TP/Session)</option>
                <option value="momentum_roc">Momentum ROC (v1.0.0)</option>
                <option value="mean_reversion_zscore">Mean Reversion Z-Score (v1.0.0)</option>
                <option value="donchian_breakout">Donchian Breakout (v1.0.0)</option>
                <option value="visual_builder">Visual Strategy Builder</option>
              </select>
            </div>
            {strategyId === "visual_builder" && (
              <div className="col-span-2 sm:col-span-3 space-y-2 rounded-xl border border-[#D4AF37]/30 bg-[#05070B]/60 p-2.5 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50/40">
                <div>
                  <label htmlFor="builder-template-select" className="block text-[11px] text-[#94A3B8]">
                    Strategy template
                  </label>
                  <select
                    id="builder-template-select"
                    value={builderTemplateId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setBuilderTemplateId(nextId);
                      const found = STRATEGY_BUILDER_TEMPLATES.find((t) => t.id === nextId);
                      if (found) setCustomSpec(found);
                    }}
                    className="mt-1 h-8 w-full rounded-lg border border-white/15 bg-[#05070B] px-2 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-amber-400 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  >
                    {builderTemplateId==="ifx_custom"&&<option value="ifx_custom">Your reviewed rules</option>}
                    {STRATEGY_BUILDER_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} (v{tpl.version} · {tpl.entryRules.length}E/{tpl.exitRules.length}X)
                      </option>
                    ))}
                  </select>
                </div>
                {customSpec.entryRules[0] && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px]">
                    <div>
                      <label htmlFor="builder-entry-ind" className="block text-[#94A3B8]">Entry Indicator</label>
                      <select
                        id="builder-entry-ind"
                        value={customSpec.entryRules[0].left.kind}
                        onChange={(e) => {
                          const kind = e.target.value as BuilderIndicatorKind;
                          setCustomSpec((prev) => ({
                            ...prev,
                            entryRules: [
                              { ...prev.entryRules[0], left: { ...prev.entryRules[0].left, kind } },
                              ...prev.entryRules.slice(1),
                            ],
                          }));
                        }}
                        className="mt-0.5 h-8 w-full rounded border border-white/15 bg-[#05070B] px-1.5 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                      >
                        <option value="sma">SMA</option>
                        <option value="ema">EMA</option>
                        <option value="rsi">RSI</option>
                        <option value="close">Close</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="builder-entry-period" className="block text-[#94A3B8]">Entry Period</label>
                      <input
                        id="builder-entry-period"
                        type="number"
                        min={2}
                        max={200}
                        value={customSpec.entryRules[0].left.period}
                        onChange={(e) => {
                          const period = Math.max(2, Math.min(200, Math.trunc(Number(e.target.value) || 2)));
                          setCustomSpec((prev) => ({
                            ...prev,
                            entryRules: [
                              { ...prev.entryRules[0], left: { ...prev.entryRules[0].left, period } },
                              ...prev.entryRules.slice(1),
                            ],
                          }));
                        }}
                        className="mt-0.5 h-8 w-full rounded border border-white/15 bg-[#05070B] px-1.5 text-xs text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="builder-entry-cmp" className="block text-[#94A3B8]">Comparator</label>
                      <select
                        id="builder-entry-cmp"
                        value={customSpec.entryRules[0].comparator}
                        onChange={(e) => {
                          const comparator = e.target.value as BuilderComparator;
                          setCustomSpec((prev) => ({
                            ...prev,
                            entryRules: [
                              { ...prev.entryRules[0], comparator },
                              ...prev.entryRules.slice(1),
                            ],
                          }));
                        }}
                        className="mt-0.5 h-8 w-full rounded border border-white/15 bg-[#05070B] px-1.5 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                      >
                        <option value="crosses_above">Crosses Above</option>
                        <option value="crosses_below">Crosses Below</option>
                        <option value="gt">&gt;</option>
                        <option value="lt">&lt;</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="builder-entry-logic" className="block text-[#94A3B8]">Entry Group</label>
                      <select
                        id="builder-entry-logic"
                        value={customSpec.entryLogic}
                        onChange={(e) =>
                          setCustomSpec((prev) => ({ ...prev, entryLogic: e.target.value as "AND" | "OR" }))
                        }
                        className="mt-0.5 h-8 w-full rounded border border-white/15 bg-[#05070B] px-1.5 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                      >
                        <option value="AND">AND</option>
                        <option value="OR">OR</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}
            {[
              { id: "fast-period", label: "Fast SMA", val: fastPeriod, set: setFastPeriod },
              { id: "slow-period", label: "Slow SMA", val: slowPeriod, set: setSlowPeriod },
              { id: "init-cap", label: "Capital", val: initialCapital, set: setInitialCapital },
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

          <details className="space-y-3 rounded-xl border border-white/10 bg-[#05070B]/40 p-3 lg:col-span-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50/70">
            <summary className="min-h-10 cursor-pointer text-xs font-semibold text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
              Advanced settings (optional CSV, costs &amp; chart engine)
            </summary>
            <div className="grid grid-cols-3 gap-2">
              {[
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
                    className="mt-1 h-9 w-full rounded-lg border border-white/15 bg-[#05070B] px-2.5 text-xs text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </div>
              ))}
            </div>
            {allowVela && (
              <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-200 [[data-theme=pearl]_&]:text-slate-800">
                Chart engine
                <select aria-label="Chart engine" className="min-h-9 rounded-lg border border-slate-500 bg-[#0B101B] px-2.5 text-xs [[data-theme=pearl]_&]:bg-white"
                  value={useVela ? "vela" : "lwc"}
                  onChange={e => { setSyncTime(null); setEngine(e.target.value === "vela" ? "vela" : "lwc"); }}>
                  <option value="lwc">Lightweight Charts</option>
                  <option value="vela" disabled={layoutPreset === "multi_tf"}>Vela · Candles</option>
                </select>
              </label>
            )}
            <div className="space-y-2 border-t border-white/10 pt-2 [[data-theme=pearl]_&]:border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="research-csv-text" className="text-[11px] font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                  Historical CSV · time, open, high, low, close, volume
                </label>
                <button
                  type="button"
                  onClick={handleLoadSynthetic}
                  className="inline-flex min-h-8 items-center rounded-full border border-[#D4AF37]/50 px-2.5 text-[11px] font-semibold text-[#D4AF37] cursor-pointer [[data-theme=pearl]_&]:text-[#7C5806]"
                >
                  Load synthetic sample
                </button>
              </div>
              <textarea
                id="research-csv-text"
                rows={3}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="time,open,high,low,close,volume"
                className="w-full rounded-xl border border-white/15 bg-[#05070B] p-2 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={!csvText.trim()} onClick={() => importCsv(csvText)}
                  className="min-h-9 rounded-lg border border-slate-500/40 px-3 text-xs font-semibold disabled:opacity-50">
                  Use pasted CSV
                </button>
                <input
                  id="research-csv-file"
                  aria-label="Upload OHLCV CSV file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFile}
                  className="text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                />
              </div>
            </div>
          </details>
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
              disabled={loadingHistory || candles.length === 0 ||
                ((strategyId === "spec_v2" || (strategyId === "visual_builder" && customSpec.id === "ifx_custom")) && !reviewedHistory)}
              className="h-9 rounded-xl bg-[#D4AF37] disabled:opacity-50 px-5 text-xs font-semibold text-[#05070B] hover:bg-[#E6C25A] cursor-pointer"
            >
              Run backtest
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="h-9 rounded-xl border border-white/15 px-4 text-xs font-medium text-[#CBD5E1] hover:bg-white/5 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
            >
              Reset
            </button>
          </div>

          <p className="text-xs text-slate-400 [[data-theme=pearl]_&]:text-slate-600">Each run resets the virtual Paper Desk.</p>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {useVela && <span className="text-xs text-slate-300 [[data-theme=pearl]_&]:text-slate-700">Switch to Lightweight Charts in Advanced settings for overlays and synced timeframes.</span>}
            {!useVela && <>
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
            </>}
            <button
              type="button"
              onClick={() => setShowIndicatorLib(true)}
              className="h-8 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 text-xs font-semibold text-[#E6C25A] hover:bg-[#D4AF37]/20 cursor-pointer [[data-theme=pearl]_&]:border-[#9A6F0C]/40 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
            >
              Indicators (30)
            </button>
            {showIndicatorLib && <IndicatorLibraryDrawer onClose={() => setShowIndicatorLib(false)} />}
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
            <select
              aria-label="Workspace layout"
              value={layoutPreset}
              onChange={(e) => setLayoutPreset(e.target.value as WorkspaceLayoutPreset)}
              className="h-8 rounded-lg border border-white/10 bg-[#05070B] px-2 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800"
            >
              <option value="single">Single Chart</option>
              <option value="dual_equity">Dual Split (Price + Equity)</option>
              <option value="multi_tf">Multi-TF Sync (1x / 4x)</option>
            </select>
            <button
              type="button"
              disabled={!candles.length && !isFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen chart" : "Fullscreen chart"}
              onClick={() => setIsFullscreen((f) => !f)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#CBD5E1] hover:bg-white/5 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </form>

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
              applyReplayCursor(replayCursor - 1);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? "Pause replay" : "Play replay"}
            onClick={() => {
              if (replayCursor >= candles.length) applyReplayCursor(1);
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
              applyReplayCursor(replayCursor + 1);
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
              applyReplayCursor(candles.length);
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
              applyReplayCursor(Number(e.target.value));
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
          <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-2 [[data-theme=pearl]_&]:border-slate-200">
            {(
              [
                ["overview", "Overview & Equity"],
                ["compare", isComparing ? "Compare (Running...)" : `Compare (${comparison.length})`],
                ["sensitivity", `Sensitivity (${sensitivity.length})`],
                ["tradebook", "Manual comparison"],
                ["paper", `Paper Desk (${paperAccount.orders.length})`],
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
            {isComparing && (
              <button
                type="button"
                onClick={handleCancelComparison}
                className="ml-auto h-8 rounded-lg border border-rose-500/40 px-3 text-xs font-medium text-rose-300 hover:bg-rose-500/10 cursor-pointer [[data-theme=pearl]_&]:text-rose-700"
              >
                Cancel Worker
              </button>
            )}
          </div>

          {isReplaying && resultsTab !== "paper" && resultsTab !== "trades" && (
            <div
              role="status"
              className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-900"
            >
              <strong>Replay Mode Active ({replayCursor}/{candles.length} bars)</strong> — Full-history backtest metrics are locked during chronological replay to eliminate future-data lookahead. Use <strong>Paper Desk</strong> or <strong>Trades Log</strong> for prefix-only evaluation, or click <strong>Show all bars</strong> to unlock full-history reports.
            </div>
          )}

          {!isReplaying && resultsTab === "overview" && (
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

          {!isReplaying && resultsTab === "compare" && (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              {compareError && (
                <p role="alert" className="mb-2 text-xs text-rose-300 [[data-theme=pearl]_&]:text-rose-700">
                  {compareError}
                </p>
              )}
              {isComparing && comparison.length === 0 ? (
                <p className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                  Running bounded Web Worker strategy comparison...
                </p>
              ) : (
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
              )}
            </div>
          )}

          {!isReplaying && resultsTab === "sensitivity" && (() => {
            const fastVals = Array.from(new Set(sensitivity.map((p) => p.fastPeriod))).sort((a, b) => a - b);
            const slowVals = Array.from(new Set(sensitivity.map((p) => p.slowPeriod))).sort((a, b) => a - b);
            const byPair = new Map(sensitivity.map((p) => [`${p.fastPeriod}-${p.slowPeriod}`, p]));
            return (
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <h3 className="mb-2 text-xs font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Bounded Parameter Sensitivity Heatmap (SMA Fast × Slow)
                </h3>
                {sensitivity.length === 0 ? (
                  <p className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">No valid fast &lt; slow combinations in range.</p>
                ) : (
                  <table className="w-full text-center text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-white/10 text-[#94A3B8] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                        <th className="py-2 pr-3 text-left">Fast \ Slow</th>
                        {slowVals.map((s) => (
                          <th key={s} className="py-2 px-2 font-mono">Slow {s}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {fastVals.map((f) => (
                        <tr key={f} className="border-b border-white/5 [[data-theme=pearl]_&]:border-slate-100">
                          <td className="py-2 pr-3 text-left font-mono font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            Fast {f}
                          </td>
                          {slowVals.map((s) => {
                            const pt = byPair.get(`${f}-${s}`);
                            if (!pt) {
                              return (
                                <td key={s} className="py-2 px-2 font-mono text-[#64748B]">
                                  —
                                </td>
                              );
                            }
                            const tone =
                              pt.netReturnPct > 2
                                ? "bg-emerald-500/20 text-emerald-300 [[data-theme=pearl]_&]:bg-emerald-100 [[data-theme=pearl]_&]:text-emerald-800"
                                : pt.netReturnPct >= 0
                                  ? "bg-emerald-500/10 text-emerald-200 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700"
                                  : "bg-rose-500/15 text-rose-300 [[data-theme=pearl]_&]:bg-rose-100 [[data-theme=pearl]_&]:text-rose-800";
                            return (
                              <td
                                key={s}
                                title={`Max DD: ${pt.maxDrawdownPct.toFixed(2)}% · Trades: ${pt.closedTrades}`}
                                className={`rounded px-2 py-2 font-mono ${tone}`}
                              >
                                {pt.netReturnPct.toFixed(2)}%
                                <span className="block text-[10px] opacity-80">
                                  DD {pt.maxDrawdownPct.toFixed(1)}% · {pt.closedTrades}t
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })()}

          {!isReplaying && resultsTab === "tradebook" && tradebookBaseline && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0B101B] p-4 text-xs space-y-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <h3 className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Actual Tradebook Summary (Read-Only Input)
                </h3>
                <p className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                  Manual comparison only. Enter figures for the same period and currency. Profit factor is optional. No account data is loaded or saved.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: "actual-trades", label: "Actual Trades", val: actualTrades, set: setActualTrades },
                    { id: "actual-return", label: "Actual Return %", val: actualReturnPct, set: setActualReturnPct },
                    { id: "actual-dd", label: "Actual Max DD %", val: actualMaxDdPct, set: setActualMaxDdPct },
                    { id: "actual-wr", label: "Actual Win Rate %", val: actualWinRatePct, set: setActualWinRatePct },
                    { id: "actual-pf", label: "Actual Profit Factor", val: actualProfitFactor, set: setActualProfitFactor },
                    { id: "actual-fees", label: "Actual Total Fees", val: actualTotalFees, set: setActualTotalFees },
                  ].map((f) => (
                    <div key={f.id}>
                      <label htmlFor={f.id} className="block text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                        {f.label}
                      </label>
                      <input
                        id={f.id}
                        type="number"
                        step="any"
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        className="mt-1 h-8 w-full rounded-lg border border-white/15 bg-[#05070B] px-2 text-xs text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0B101B] p-4 text-xs space-y-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <h3 className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Actual vs Simulation Delta
                </h3>
                {!tradebookDiff ? <p role="status">Enter valid Tradebook figures to see differences.</p> : <dl className="grid grid-cols-2 gap-3 tabular-nums">
                  {[
                    ["Trades Delta", String(tradebookDiff.tradeCountDelta)],
                    ["Net Return Δ", tradebookDiff.netReturnPctDelta === null ? "N/A" : `${tradebookDiff.netReturnPctDelta.toFixed(2)}%`],
                    ["Max DD Δ", tradebookDiff.maxDrawdownPctDelta === null ? "N/A" : `${tradebookDiff.maxDrawdownPctDelta.toFixed(2)}%`],
                    ["Win Rate Δ", tradebookDiff.winRatePctDelta === null ? "N/A" : `${tradebookDiff.winRatePctDelta.toFixed(1)}%`],
                    ["Profit Factor Δ", tradebookDiff.profitFactorDelta === null ? "N/A" : tradebookDiff.profitFactorDelta.toFixed(2)],
                    ["Total Fees Δ", tradebookDiff.totalFeesDelta.toFixed(2)],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/10 p-2 [[data-theme=pearl]_&]:border-slate-200">
                      <dt className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">{k}</dt>
                      <dd className="font-mono font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{v}</dd>
                    </div>
                  ))}
                </dl>}
              </div>
            </div>
          )}

          {resultsTab === "paper" && (() => {
            const lastBar = visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1] : null;
            const mark = markPaperAccount(paperAccount, lastBar?.close ?? null);
            const frac = Number(paperFraction) || 1;
            const execPaper = (side: "BUY" | "SELL") => {
              if (!lastBar) return;
              setPaperError(null);
              try {
                if (paperOrderType === "LIMIT") {
                  const lp = Number(paperLimitPrice);
                  setPaperAccount((prev) => placePaperLimitOrder(prev, side, lp, frac, lastBar.time));
                } else {
                  setPaperAccount((prev) => submitPaperOrder(prev, side, lastBar, frac));
                }
              } catch (err) {
                setPaperError(err instanceof Error ? err.message : "Paper order rejected.");
              }
            };
            const applyGuards = () => {
              setPaperError(null);
              try {
                const sl = paperStopLoss.trim() ? Number(paperStopLoss) : null;
                const tp = paperTakeProfit.trim() ? Number(paperTakeProfit) : null;
                setPaperAccount((prev) => setPaperRiskGuards(prev, sl, tp));
              } catch (err) {
                setPaperError(err instanceof Error ? err.message : "Invalid SL/TP guard.");
              }
            };
            return (
              <div className="rounded-2xl border border-white/10 bg-[#0B101B] p-4 text-xs space-y-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Isolated Paper Desk (Replay-Synced)
                    </h3>
                    <p className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                      Classification: {paperAccount.dataClassification} · Virtual capital only · Conservative intrabar SL-first fill · Never touches real brokerage or Tradebook
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Paper order type"
                      value={paperOrderType}
                      onChange={(e) => setPaperOrderType(e.target.value as PaperOrderType)}
                      className="h-8 rounded-lg border border-white/15 bg-[#05070B] px-2 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                    >
                      <option value="MARKET">MARKET</option>
                      <option value="LIMIT">LIMIT</option>
                    </select>
                    {paperOrderType === "LIMIT" && (
                      <input
                        aria-label="Paper limit price"
                        type="number"
                        step="any"
                        placeholder="Limit price"
                        value={paperLimitPrice}
                        onChange={(e) => setPaperLimitPrice(e.target.value)}
                        className="h-8 w-24 rounded-lg border border-white/15 bg-[#05070B] px-2 text-xs text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                      />
                    )}
                    <select
                      aria-label="Paper order size"
                      value={paperFraction}
                      onChange={(e) => setPaperFraction(e.target.value)}
                      className="h-8 rounded-lg border border-white/15 bg-[#05070B] px-2 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                    >
                      <option value="1">100%</option>
                      <option value="0.5">50%</option>
                      <option value="0.25">25%</option>
                    </select>
                    <button
                      type="button"
                      disabled={!lastBar}
                      onClick={() => execPaper("BUY")}
                      className="h-8 rounded-lg bg-emerald-500 px-3 font-semibold text-[#05070B] hover:bg-emerald-400 cursor-pointer disabled:opacity-40"
                    >
                      {paperOrderType === "LIMIT" ? "Place Limit BUY" : "Paper BUY"}
                    </button>
                    <button
                      type="button"
                      disabled={!lastBar || (paperOrderType === "MARKET" && paperAccount.positionQty <= 0)}
                      onClick={() => execPaper("SELL")}
                      className="h-8 rounded-lg bg-rose-500 px-3 font-semibold text-white hover:bg-rose-400 cursor-pointer disabled:opacity-40"
                    >
                      {paperOrderType === "LIMIT" ? "Place Limit SELL" : "Paper SELL"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaperError(null);
                        setPaperAccount(
                          createPaperAccount(
                            parseFiniteOrDefault(initialCapital, 10_000),
                            parseFiniteOrDefault(feeBps, 5),
                            parseFiniteOrDefault(slippageBps, 2)
                          )
                        );
                      }}
                      className="h-8 rounded-lg border border-white/15 px-3 text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
                    >
                      Reset Paper
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 p-2.5 [[data-theme=pearl]_&]:border-slate-200">
                  <span className="text-[11px] font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                    SL / TP Risk Guards:
                  </span>
                  <input
                    aria-label="Paper stop-loss"
                    type="number"
                    step="any"
                    placeholder="Stop-Loss"
                    value={paperStopLoss}
                    onChange={(e) => setPaperStopLoss(e.target.value)}
                    className="h-8 w-24 rounded-lg border border-white/15 bg-[#05070B] px-2 text-xs text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                  />
                  <input
                    aria-label="Paper take-profit"
                    type="number"
                    step="any"
                    placeholder="Take-Profit"
                    value={paperTakeProfit}
                    onChange={(e) => setPaperTakeProfit(e.target.value)}
                    className="h-8 w-24 rounded-lg border border-white/15 bg-[#05070B] px-2 text-xs text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={applyGuards}
                    className="h-8 rounded-lg border border-[#D4AF37]/40 px-3 text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer [[data-theme=pearl]_&]:border-amber-400 [[data-theme=pearl]_&]:text-[#7C5806]"
                  >
                    Set SL/TP
                  </button>
                  <span className="ml-auto font-mono text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                    Active SL: {paperAccount.stopLoss ?? "—"} · TP: {paperAccount.takeProfit ?? "—"}
                  </span>
                </div>

                {paperError && (
                  <p role="alert" className="text-rose-300 [[data-theme=pearl]_&]:text-rose-700">
                    {paperError}
                  </p>
                )}

                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5 tabular-nums">
                  {[
                    ["Virtual Equity", `$${mark.equity.toFixed(2)}`],
                    ["Cash", `$${paperAccount.cash.toFixed(2)}`],
                    ["Position Qty", paperAccount.positionQty.toFixed(4)],
                    ["Unrealized PnL", `$${mark.unrealizedPnl.toFixed(2)}`],
                    ["Realized PnL", `$${paperAccount.realizedPnl.toFixed(2)}`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/10 p-2 [[data-theme=pearl]_&]:border-slate-200">
                      <dt className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">{k}</dt>
                      <dd className="font-mono font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{v}</dd>
                    </div>
                  ))}
                </dl>

                {paperAccount.pendingLimits.length > 0 && (
                  <div className="space-y-1">
                    <h4 className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Pending Limit Orders ({paperAccount.pendingLimits.length})
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {paperAccount.pendingLimits.map((lim) => (
                        <div
                          key={lim.id}
                          className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-2.5 py-1 font-mono [[data-theme=pearl]_&]:border-slate-300"
                        >
                          <span>
                            {lim.side} {(lim.fraction * 100).toFixed(0)}% @ {lim.limitPrice.toFixed(4)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPaperAccount((prev) => ({
                                ...prev,
                                pendingLimits: prev.pendingLimits.filter((p) => p.id !== lim.id),
                              }))
                            }
                            className="text-rose-400 hover:underline cursor-pointer [[data-theme=pearl]_&]:text-rose-700"
                          >
                            Cancel
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {paperAccount.orders.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-white/10 text-[#94A3B8] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                          <th className="py-1.5 pr-3">ID</th>
                          <th className="py-1.5 pr-3">Side</th>
                          <th className="py-1.5 pr-3">Type</th>
                          <th className="py-1.5 pr-3">Qty</th>
                          <th className="py-1.5 pr-3">Fill</th>
                          <th className="py-1.5 pr-3">Fee</th>
                          <th className="py-1.5 pr-3">Realized</th>
                          <th className="py-1.5">Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paperAccount.orders.map((o) => (
                          <tr key={o.id} className="border-b border-white/5 [[data-theme=pearl]_&]:border-slate-100">
                            <td className="py-1 pr-3 font-mono">{o.id}</td>
                            <td className="py-1 pr-3 font-mono">{o.side}</td>
                            <td className="py-1 pr-3 font-mono">{o.type}</td>
                            <td className="py-1 pr-3 font-mono">{o.quantity.toFixed(4)}</td>
                            <td className="py-1 pr-3 font-mono">{o.fillPrice.toFixed(4)}</td>
                            <td className="py-1 pr-3 font-mono">${o.fee.toFixed(2)}</td>
                            <td className="py-1 pr-3 font-mono">${o.realizedPnl.toFixed(2)}</td>
                            <td className="py-1 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">{o.note ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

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

          {!isReplaying && resultsTab === "robustness" && (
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

          {!isReplaying && resultsTab === "assumptions" && (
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
