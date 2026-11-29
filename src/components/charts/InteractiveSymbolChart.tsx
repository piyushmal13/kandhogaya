import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createChart,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  AlertCircle,
  Camera,
  Check,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

export const CHART_SYMBOLS = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "BTCUSD",
  "SPX",
] as const;

export type ChartSymbol = (typeof CHART_SYMBOLS)[number];
export type ChartTimeframe = "15m" | "1h" | "4h" | "1d";

export interface InteractiveSymbolChartProps {
  defaultSymbol?: string;
  defaultTimeframe?: ChartTimeframe;
  compact?: boolean;
  height?: number;
  showSymbolPicker?: boolean;
  className?: string;
}

interface NormalizedCandle {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface ParsedCandlesResponse {
  candles: NormalizedCandle[];
  price: number | null;
  change24hPct: number | null;
  source: string | null;
  unavailable: boolean;
}

interface CrosshairOhlc {
  open: number;
  high: number;
  low: number;
  close: number;
}

const TIMEFRAME_TABS: ReadonlyArray<{ value: ChartTimeframe; label: string }> = [
  { value: "15m", label: "15m" },
  { value: "1h", label: "1H" },
  { value: "4h", label: "4H" },
  { value: "1d", label: "1D" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeSymbol(input?: string): string {
  if (!input) return "XAUUSD";
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return cleaned || "XAUUSD";
}

function getPricePrecision(symbol: string): { precision: number; minMove: number } {
  if (symbol === "USDJPY" || symbol.endsWith("JPY")) {
    return { precision: 3, minMove: 0.001 };
  }
  if (symbol === "EURUSD" || symbol === "GBPUSD" || symbol === "AUDUSD" || symbol === "USDCAD" || symbol === "USDCHF") {
    return { precision: 5, minMove: 0.00001 };
  }
  return { precision: 2, minMove: 0.01 };
}

function formatPrice(value: number | null, symbol: string): string {
  if (value === null || !Number.isFinite(value)) return " - ";
  const { precision } = getPricePrecision(symbol);
  return value.toLocaleString("en-US", {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}

function parseTimestamp(rawTime: unknown): UTCTimestamp | null {
  if (typeof rawTime === "number" && Number.isFinite(rawTime) && rawTime > 0) {
    const seconds = rawTime > 1e11 ? Math.floor(rawTime / 1000) : Math.floor(rawTime);
    return seconds as UTCTimestamp;
  }
  if (typeof rawTime === "string" && rawTime.trim() !== "") {
    const numeric = Number(rawTime);
    if (Number.isFinite(numeric) && numeric > 0) {
      const seconds = numeric > 1e11 ? Math.floor(numeric / 1000) : Math.floor(numeric);
      return seconds as UTCTimestamp;
    }
    const parsedMs = Date.parse(rawTime);
    if (Number.isFinite(parsedMs) && parsedMs > 0) {
      return Math.floor(parsedMs / 1000) as UTCTimestamp;
    }
  }
  return null;
}

function parseCandleItem(item: unknown): NormalizedCandle | null {
  if (!isRecord(item)) return null;
  const time = parseTimestamp(item.time ?? item.timestamp ?? item.t);
  const open = toFiniteNumber(item.open ?? item.o);
  const high = toFiniteNumber(item.high ?? item.h);
  const low = toFiniteNumber(item.low ?? item.l);
  const close = toFiniteNumber(item.close ?? item.c);

  if (time === null || open === null || high === null || low === null || close === null) {
    return null;
  }

  return { time, open, high, low, close };
}

function parseCandlesPayload(raw: unknown): ParsedCandlesResponse {
  if (!isRecord(raw)) {
    return { candles: [], price: null, change24hPct: null, source: null, unavailable: true };
  }

  if (raw.success === false) {
    return { candles: [], price: null, change24hPct: null, source: null, unavailable: true };
  }

  const meta = isRecord(raw.meta) ? raw.meta : null;
  const dataField = raw.data !== undefined ? raw.data : raw;

  let rawList: unknown[] = [];
  let containerObj: Record<string, unknown> | null = null;

  if (Array.isArray(dataField)) {
    rawList = dataField;
  } else if (isRecord(dataField)) {
    containerObj = dataField;
    if (Array.isArray(dataField.candles)) {
      rawList = dataField.candles;
    } else if (Array.isArray(dataField.bars)) {
      rawList = dataField.bars;
    } else if (Array.isArray(dataField.series)) {
      rawList = dataField.series;
    }
  }

  const deduped = new Map<number, NormalizedCandle>();
  for (const item of rawList) {
    const parsed = parseCandleItem(item);
    if (parsed) {
      deduped.set(parsed.time, parsed);
    }
  }

  const candles = Array.from(deduped.values()).sort((a, b) => a.time - b.time);

  const quoteObj =
    (containerObj && isRecord(containerObj.spot) ? containerObj.spot : null) ??
    (containerObj && isRecord(containerObj.quote) ? containerObj.quote : null) ??
    (meta && isRecord(meta.spot) ? meta.spot : null) ??
    (meta && isRecord(meta.quote) ? meta.quote : null);

  const statusVal =
    (containerObj && typeof containerObj.status === "string" ? containerObj.status : null) ??
    (meta && typeof meta.status === "string" ? meta.status : null) ??
    (quoteObj && typeof quoteObj.status === "string" ? quoteObj.status : null);

  const explicitPrice =
    toFiniteNumber(containerObj?.price) ??
    toFiniteNumber(containerObj?.last_price) ??
    toFiniteNumber(containerObj?.lastPrice) ??
    toFiniteNumber(quoteObj?.price) ??
    toFiniteNumber(meta?.price);

  const explicitChange =
    toFiniteNumber(containerObj?.change_24h_pct) ??
    toFiniteNumber(containerObj?.change24hPct) ??
    toFiniteNumber(containerObj?.change_pct) ??
    toFiniteNumber(containerObj?.changePct) ??
    toFiniteNumber(quoteObj?.change_24h_pct) ??
    toFiniteNumber(quoteObj?.change24hPct) ??
    toFiniteNumber(quoteObj?.changePct) ??
    toFiniteNumber(quoteObj?.change_pct) ??
    toFiniteNumber(meta?.change_24h_pct) ??
    toFiniteNumber(meta?.change24hPct) ??
    toFiniteNumber(meta?.changePct);

  const source =
    (containerObj && typeof containerObj.source === "string" ? containerObj.source : null) ??
    (meta && typeof meta.source === "string" ? meta.source : null) ??
    (quoteObj && typeof quoteObj.source === "string" ? quoteObj.source : null);

  const lastCandle = candles.length > 0 ? candles[candles.length - 1] : null;
  const firstCandle = candles.length > 0 ? candles[0] : null;

  const derivedPrice = explicitPrice ?? (lastCandle ? lastCandle.close : null);
  let derivedChange = explicitChange;
  if (derivedChange === null && firstCandle && lastCandle && firstCandle.open > 0) {
    derivedChange = ((lastCandle.close - firstCandle.open) / firstCandle.open) * 100;
  }

  const unavailable = candles.length === 0 || statusVal === "unavailable";

  return {
    candles,
    price: derivedPrice,
    change24hPct: derivedChange,
    source,
    unavailable,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export const InteractiveSymbolChart: React.FC<InteractiveSymbolChartProps> = ({
  defaultSymbol = "XAUUSD",
  defaultTimeframe = "15m",
  compact = false,
  height,
  showSymbolPicker = true,
  className = "",
}) => {
  const initialSymbol = useMemo(() => normalizeSymbol(defaultSymbol), [defaultSymbol]);
  const [activeSymbol, setActiveSymbol] = useState<string>(initialSymbol);
  const [activeTimeframe, setActiveTimeframe] = useState<ChartTimeframe>(defaultTimeframe);
  const [candles, setCandles] = useState<NormalizedCandle[]>([]);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [change24hPct, setChange24hPct] = useState<number | null>(null);
  const [feedSource, setFeedSource] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedUnavailable, setFeedUnavailable] = useState<boolean>(false);
  const [hoveredOhlc, setHoveredOhlc] = useState<CrosshairOhlc | null>(null);
  const [exportState, setExportState] = useState<"idle" | "exported" | "error">("idle");
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick", Time> | null>(null);

  const chartHeight = height ?? (compact ? 260 : 380);

  useEffect(() => {
    setActiveSymbol(initialSymbol);
  }, [initialSymbol]);

  useEffect(() => {
    setActiveTimeframe(defaultTimeframe);
  }, [defaultTimeframe]);

  const symbolTabs = useMemo(() => {
    const base: string[] = [...CHART_SYMBOLS];
    if (!base.includes(activeSymbol)) {
      base.unshift(activeSymbol);
    }
    return base;
  }, [activeSymbol]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    setIsLoading(true);
    setFeedUnavailable(false);
    setHoveredOhlc(null);

    const url = `/api/intelligence/candles?symbol=${encodeURIComponent(activeSymbol)}&tf=${encodeURIComponent(activeTimeframe)}`;

    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json: unknown = await res.json();
        return parseCandlesPayload(json);
      })
      .then((parsed) => {
        if (!isActive) return;
        setCandles(parsed.candles);
        setLivePrice(parsed.price);
        setChange24hPct(parsed.change24hPct);
        setFeedSource(parsed.source);
        setFeedUnavailable(parsed.unavailable || parsed.candles.length === 0);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isActive) return;
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setCandles([]);
        setLivePrice(null);
        setChange24hPct(null);
        setFeedSource(null);
        setFeedUnavailable(true);
        setIsLoading(false);
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [activeSymbol, activeTimeframe, reloadNonce]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) {
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        seriesRef.current = null;
      }
      return;
    }

    const { precision, minMove } = getPricePrecision(activeSymbol);

    const chart = createChart(el, {
      width: el.clientWidth || 640,
      height: chartHeight,
      layout: {
        background: { type: ColorType.Solid, color: "#06080D" },
        textColor: "#CBD5E1",
        fontSize: compact ? 10 : 11,
        fontFamily: "IBM Plex Mono, JetBrains Mono, ui-monospace, monospace",
      },
      grid: {
        vertLines: { color: "rgba(212, 175, 55, 0.05)" },
        horzLines: { color: "rgba(212, 175, 55, 0.05)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "rgba(212, 175, 55, 0.45)",
          width: 1,
          labelBackgroundColor: "#0D121D",
        },
        horzLine: {
          color: "rgba(212, 175, 55, 0.45)",
          width: 1,
          labelBackgroundColor: "#0D121D",
        },
      },
      rightPriceScale: {
        borderColor: "rgba(212, 175, 55, 0.18)",
        scaleMargins: { top: 0.14, bottom: 0.12 },
      },
      timeScale: {
        borderColor: "rgba(212, 175, 55, 0.18)",
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10B981",
      downColor: "#F87171",
      borderUpColor: "#10B981",
      borderDownColor: "#F87171",
      wickUpColor: "#10B981",
      wickDownColor: "#F87171",
      priceFormat: {
        type: "price",
        precision,
        minMove,
      },
    });

    const seriesData: CandlestickData<UTCTimestamp>[] = candles.map((c) => ({
      time: c.time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    candlestickSeries.setData(seriesData);
    chart.timeScale().fitContent();

    chartRef.current = chart;
    seriesRef.current = candlestickSeries;

    const handleCrosshairMove = (param: MouseEventParams<Time>) => {
      if (!param.time || !seriesRef.current) {
        setHoveredOhlc(null);
        return;
      }
      const point = param.seriesData.get(seriesRef.current);
      if (isRecord(point)) {
        const open = toFiniteNumber(point.open);
        const high = toFiniteNumber(point.high);
        const low = toFiniteNumber(point.low);
        const close = toFiniteNumber(point.close);
        if (open !== null && high !== null && low !== null && close !== null) {
          setHoveredOhlc({ open, high, low, close });
          return;
        }
      }
      setHoveredOhlc(null);
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);

    const applyResponsiveWidth = () => {
      if (containerRef.current && chartRef.current) {
        const nextWidth = containerRef.current.clientWidth;
        if (nextWidth > 0) {
          chartRef.current.applyOptions({ width: nextWidth, height: chartHeight });
        }
      }
    };

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            const width = entries[0]?.contentRect?.width;
            if (width && width > 0) {
              chart.applyOptions({ width, height: chartHeight });
            }
          })
        : null;

    if (observer) {
      observer.observe(el);
    }
    window.addEventListener("resize", applyResponsiveWidth);

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      if (observer) {
        observer.disconnect();
      }
      window.removeEventListener("resize", applyResponsiveWidth);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [candles, chartHeight, activeSymbol, compact]);

  const handleCapturePng = useCallback(() => {
    const chart = chartRef.current;
    if (!chart || candles.length === 0) {
      setExportState("error");
      return;
    }

    try {
      const screenshotCanvas = chart.takeScreenshot();
      if (!screenshotCanvas || screenshotCanvas.width === 0 || screenshotCanvas.height === 0) {
        setExportState("error");
        return;
      }

      const offscreen = document.createElement("canvas");
      offscreen.width = screenshotCanvas.width;
      offscreen.height = screenshotCanvas.height;

      const ctx = offscreen.getContext("2d");
      if (!ctx) {
        setExportState("error");
        return;
      }

      ctx.drawImage(screenshotCanvas, 0, 0);

      const tfLabel =
        TIMEFRAME_TABS.find((tab) => tab.value === activeTimeframe)?.label ??
        activeTimeframe.toUpperCase();
      const watermarkText = `IFXTRADES • ${activeSymbol} • ${tfLabel}`;

      const fontSize = Math.max(11, Math.round(offscreen.width * 0.013));
      ctx.font = `600 ${fontSize}px "IBM Plex Mono", "JetBrains Mono", monospace`;
      ctx.textBaseline = "middle";

      const metrics = ctx.measureText(watermarkText);
      const padX = 12;
      const boxHeight = fontSize + 12;
      const dotRadius = 3;
      const boxWidth = metrics.width + padX * 2 + dotRadius * 2 + 8;

      const marginRight = 14;
      const marginBottom = 12;
      const boxX = Math.max(8, offscreen.width - boxWidth - marginRight);
      const boxY = Math.max(8, offscreen.height - boxHeight - marginBottom);

      ctx.fillStyle = "rgba(6, 8, 13, 0.78)";
      drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 6);
      ctx.fill();

      ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 6);
      ctx.stroke();

      ctx.fillStyle = "#D4AF37";
      ctx.beginPath();
      ctx.arc(boxX + padX + dotRadius, boxY + boxHeight / 2, dotRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
      ctx.fillText(
        watermarkText,
        boxX + padX + dotRadius * 2 + 8,
        boxY + boxHeight / 2
      );

      const fileName = `ifx-${activeSymbol}-${activeTimeframe}.png`;

      const triggerDownload = (href: string, revokeAfter: boolean) => {
        const link = document.createElement("a");
        link.href = href;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        if (revokeAfter) {
          window.setTimeout(() => URL.revokeObjectURL(href), 1000);
        }
        setExportState("exported");
        window.setTimeout(() => setExportState("idle"), 2200);
      };

      if (typeof offscreen.toBlob === "function") {
        offscreen.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            triggerDownload(url, true);
          } else {
            triggerDownload(offscreen.toDataURL("image/png"), false);
          }
        }, "image/png");
      } else {
        triggerDownload(offscreen.toDataURL("image/png"), false);
      }
    } catch {
      setExportState("error");
      window.setTimeout(() => setExportState("idle"), 2200);
    }
  }, [activeSymbol, activeTimeframe, candles.length]);

  const latestCandle = candles.length > 0 ? candles[candles.length - 1] : null;
  const displayedOhlc = hoveredOhlc ?? (latestCandle ? {
    open: latestCandle.open,
    high: latestCandle.high,
    low: latestCandle.low,
    close: latestCandle.close,
  } : null);

  const isPositiveChange = change24hPct !== null && change24hPct >= 0;
  const changeFormatted =
    change24hPct !== null
      ? `${change24hPct >= 0 ? "+" : ""}${change24hPct.toFixed(2)}%`
      : null;

  return (
    <section
      aria-label={`Interactive candlestick chart for ${activeSymbol}`}
      className={`rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] shadow-2xl overflow-hidden ${className}`}
    >
      {/* Top Toolbar */}
      <div
        className={`flex flex-col gap-3 border-b border-white/[0.08] bg-[#080C14] ${
          compact ? "px-3.5 py-3" : "px-4 py-3.5 sm:px-6"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Active Symbol + Live Quote Pill */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-[#D4AF37]" />
              <span className="font-mono text-sm font-bold tracking-wider text-[#F8FAFC] sm:text-base">
                {activeSymbol}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#06080D] px-2.5 py-1 font-mono text-xs">
              <span className="font-semibold text-[#F8FAFC]">
                {isLoading ? "•••" : formatPrice(livePrice, activeSymbol)}
              </span>
              {changeFormatted !== null && !isLoading && (
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                    isPositiveChange
                      ? "bg-[#10B981]/15 text-[#10B981]"
                      : "bg-rose-500/15 text-rose-400"
                  }`}
                >
                  {isPositiveChange ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {changeFormatted}
                </span>
              )}
              {feedSource && !isLoading && (
                <span className="hidden text-[10px] uppercase tracking-wider text-[#38BDF8] sm:inline">
                  • {feedSource}
                </span>
              )}
            </div>
          </div>

          {/* Timeframe Tabs & PNG Export */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Chart timeframe selector"
              className="inline-flex items-center rounded-lg border border-white/10 bg-[#06080D] p-0.5 font-mono text-[11px]"
            >
              {TIMEFRAME_TABS.map((tf) => {
                const selected = activeTimeframe === tf.value;
                return (
                  <button
                    key={tf.value}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTimeframe(tf.value)}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${
                      selected
                        ? "bg-[#D4AF37] text-[#06080D]"
                        : "text-[#CBD5E1] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCapturePng}
              disabled={isLoading || feedUnavailable || candles.length === 0}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {exportState === "exported" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>PNG Saved</span>
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5" />
                  <span>Capture Chart PNG</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Symbol Picker Row */}
        {showSymbolPicker && (
          <div
            role="tablist"
            aria-label="Instrument selector"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {symbolTabs.map((sym) => {
              const selected = activeSymbol === sym;
              return (
                <button
                  key={sym}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveSymbol(sym)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wide transition ${
                    selected
                      ? "border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#D4AF37]"
                      : "border-white/[0.07] bg-[#06080D]/70 text-[#CBD5E1] hover:border-white/20 hover:text-[#F8FAFC]"
                  }`}
                >
                  {sym}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Chart Canvas Area */}
      <div
        className="relative w-full bg-[#06080D]"
        style={{ height: chartHeight }}
      >
        {/* Crosshair / Latest OHLC Readout */}
        {displayedOhlc && !isLoading && !feedUnavailable && (
          <div className="pointer-events-none absolute left-3 top-2.5 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-white/[0.08] bg-[#06080D]/80 px-2.5 py-1 font-mono text-[10px] backdrop-blur-sm">
            <span className="text-[#CBD5E1]">
              O <span className="text-[#F8FAFC]">{formatPrice(displayedOhlc.open, activeSymbol)}</span>
            </span>
            <span className="text-[#CBD5E1]">
              H <span className="text-[#10B981]">{formatPrice(displayedOhlc.high, activeSymbol)}</span>
            </span>
            <span className="text-[#CBD5E1]">
              L <span className="text-rose-400">{formatPrice(displayedOhlc.low, activeSymbol)}</span>
            </span>
            <span className="text-[#CBD5E1]">
              C <span className="text-[#D4AF37]">{formatPrice(displayedOhlc.close, activeSymbol)}</span>
            </span>
          </div>
        )}

        {/* Lightweight-Charts Mount Target */}
        <div
          ref={containerRef}
          className={`h-full w-full ${feedUnavailable || isLoading ? "opacity-0" : "opacity-100"} transition-opacity duration-200`}
        />

        {/* Loading Shimmer Overlay */}
        {isLoading && (
          <div
            aria-busy="true"
            aria-live="polite"
            className="absolute inset-0 z-20 flex flex-col justify-between bg-[#06080D] p-5"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-44 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-4 w-24 animate-pulse rounded bg-[#D4AF37]/15" />
            </div>
            <div className="my-auto flex items-end gap-2 px-2">
              {[42, 65, 51, 74, 60, 82, 58, 90, 72, 68, 84, 77].map((barHeight, idx) => (
                <div
                  key={idx}
                  className="flex-1 animate-pulse rounded-sm bg-gradient-to-t from-[#D4AF37]/10 to-white/[0.06]"
                  style={{ height: `${barHeight}%`, minHeight: 40, maxHeight: Math.max(80, chartHeight - 110) }}
                />
              ))}
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] text-[#CBD5E1]">
              <span>Synchronizing {activeSymbol} ({activeTimeframe}) OHLC feed...</span>
              <span className="text-[#38BDF8]">TELEMETRY</span>
            </div>
          </div>
        )}

        {/* Honest Feed Unavailable State */}
        {!isLoading && feedUnavailable && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#06080D] px-6 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#0D121D]">
              <AlertCircle className="h-5 w-5 text-[#D4AF37]" />
            </div>
            <p className="font-mono text-sm font-semibold text-[#F8FAFC]">
              Feed unavailable
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#CBD5E1]">
              Verified market candles for {activeSymbol} ({activeTimeframe}) are currently unavailable from the upstream feed. No synthetic bars are displayed.
            </p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Feed
            </button>
          </div>
        )}
      </div>

      {/* Subtle Compliance / Export Status Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#080C14] px-4 py-2 font-mono text-[10px] text-[#CBD5E1]">
        <span>
          Indicative market feed • Quantitative research visualization only (non-advisory).
        </span>
        {exportState === "error" && (
          <span className="text-rose-400">Unable to export chart PNG in current viewport.</span>
        )}
      </div>
    </section>
  );
};

export default InteractiveSymbolChart;
