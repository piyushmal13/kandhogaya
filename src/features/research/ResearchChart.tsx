import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import type { BacktestTrade, Candle } from "../../lib/research/backtest";
import {
  computeBollinger,
  computeEMA,
  computeSMA,
  computeVWAP,
} from "../../lib/research/indicators";

export type ResearchChartStyle = "candles" | "line" | "area";

export interface ResearchOverlayConfig {
  sma: boolean;
  ema: boolean;
  bollinger: boolean;
  vwap: boolean;
}

interface ResearchChartProps {
  candles: readonly Candle[];
  trades?: readonly BacktestTrade[];
  style: ResearchChartStyle;
  overlays: ResearchOverlayConfig;
  smaPeriod?: number;
  emaPeriod?: number;
  height?: number;
  title?: string;
  syncTime?: number | null;
  onCrosshairTimeChange?: (time: number | null) => void;
}

function canUseCanvas(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext && c.getContext("2d"));
  } catch {
    return false;
  }
}

export const ResearchChart: React.FC<ResearchChartProps> = ({
  candles,
  trades = [],
  style,
  overlays,
  smaPeriod = 10,
  emaPeriod = 10,
  height = 380,
  title,
  syncTime = null,
  onCrosshairTimeChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const onCrosshairRef = useRef(onCrosshairTimeChange);
  onCrosshairRef.current = onCrosshairTimeChange;
  const [hovered, setHovered] = useState<Candle | null>(null);
  const canvasSupported = useMemo(() => canUseCanvas(), []);

  const syncedBar = useMemo(() => {
    if (syncTime === null || candles.length === 0) return null;
    let best: Candle | null = null;
    for (const c of candles) {
      if (c.time <= syncTime) best = c;
      else break;
    }
    return best;
  }, [candles, syncTime]);

  const visibleLastBar = candles.length > 0 ? candles[candles.length - 1] : null;
  const readoutBar = hovered ?? syncedBar ?? visibleLastBar;

  const smaValues = useMemo(
    () => (overlays.sma && candles.length > 0 ? computeSMA(candles, Math.max(2, smaPeriod)) : []),
    [candles, overlays.sma, smaPeriod]
  );
  const emaValues = useMemo(
    () => (overlays.ema && candles.length > 0 ? computeEMA(candles, Math.max(2, emaPeriod)) : []),
    [candles, overlays.ema, emaPeriod]
  );
  const bbValues = useMemo(
    () => (overlays.bollinger && candles.length >= 2 ? computeBollinger(candles, Math.min(20, Math.max(2, candles.length)), 2) : []),
    [candles, overlays.bollinger]
  );
  const vwapValues = useMemo(
    () => (overlays.vwap && candles.length > 0 ? computeVWAP(candles) : []),
    [candles, overlays.vwap]
  );

  useEffect(() => {
    if (!canvasSupported || !containerRef.current || candles.length === 0) return;

    const isPearl = document.documentElement.getAttribute("data-theme") === "pearl";
    const bg = isPearl ? "#FFFFFF" : "#05070B";
    const text = isPearl ? "#334155" : "#94A3B8";
    const grid = isPearl ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.05)";
    const border = isPearl ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.1)";

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth || 720,
      height,
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor: text,
      },
      grid: {
        vertLines: { color: grid },
        horzLines: { color: grid },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: border },
      timeScale: { borderColor: border, timeVisible: true },
    });
    chartRef.current = chart;

    let mainSeries: ISeriesApi<any>;
    if (style === "candles") {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: "#10B981",
        downColor: "#EF4444",
        borderVisible: false,
        wickUpColor: "#10B981",
        wickDownColor: "#EF4444",
      });
      mainSeries.setData(
        candles.map((b) => ({
          time: b.time as UTCTimestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
        }))
      );
    } else if (style === "line") {
      mainSeries = chart.addSeries(LineSeries, { color: "#D4AF37", lineWidth: 2 });
      mainSeries.setData(candles.map((b) => ({ time: b.time as UTCTimestamp, value: b.close })));
    } else {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor: "#D4AF37",
        topColor: "rgba(212,175,55,0.28)",
        bottomColor: "rgba(212,175,55,0.02)",
        lineWidth: 2,
      });
      mainSeries.setData(candles.map((b) => ({ time: b.time as UTCTimestamp, value: b.close })));
    }

    // Execution markers restricted to currently visible replay window
    const minTime = candles[0].time;
    const maxTime = candles[candles.length - 1].time;
    const markers: SeriesMarker<Time>[] = [];
    for (const t of trades) {
      if (t.entryTime >= minTime && t.entryTime <= maxTime) {
        markers.push({
          time: t.entryTime as UTCTimestamp,
          position: "belowBar",
          color: "#10B981",
          shape: "arrowUp",
          text: `BUY ${t.entryPrice.toFixed(2)}`,
        });
      }
      if (t.exitTime >= minTime && t.exitTime <= maxTime) {
        markers.push({
          time: t.exitTime as UTCTimestamp,
          position: "aboveBar",
          color: t.pnl >= 0 ? "#D4AF37" : "#EF4444",
          shape: "arrowDown",
          text: `SELL ${t.exitPrice.toFixed(2)}`,
        });
      }
    }
    markers.sort((a, b) => Number(a.time) - Number(b.time));
    if (markers.length > 0) {
      createSeriesMarkers(mainSeries, markers);
    }

    const addLineOverlay = (values: Array<number | null>, color: string, lineWidth = 1) => {
      const data = candles
        .map((b, i) => (values[i] !== null && values[i] !== undefined ? { time: b.time as UTCTimestamp, value: values[i] as number } : null))
        .filter((d): d is { time: UTCTimestamp; value: number } => d !== null);
      if (data.length === 0) return;
      const s = chart.addSeries(LineSeries, {
        color,
        lineWidth: lineWidth as 1 | 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(data);
    };

    if (overlays.sma) addLineOverlay(smaValues, "#38BDF8", 2);
    if (overlays.ema) addLineOverlay(emaValues, "#A78BFA", 2);
    if (overlays.vwap) addLineOverlay(vwapValues, "#F59E0B", 2);
    if (overlays.bollinger && bbValues.length === candles.length) {
      addLineOverlay(bbValues.map((p) => p?.upper ?? null), "rgba(148,163,184,0.65)", 1);
      addLineOverlay(bbValues.map((p) => p?.middle ?? null), "rgba(148,163,184,0.9)", 1);
      addLineOverlay(bbValues.map((p) => p?.lower ?? null), "rgba(148,163,184,0.65)", 1);
    }

    const candleByTime = new Map<number, Candle>();
    for (const c of candles) candleByTime.set(c.time, c);
    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHovered(null);
        onCrosshairRef.current?.(null);
        return;
      }
      const match = candleByTime.get(Number(param.time));
      setHovered(match ?? null);
      onCrosshairRef.current?.(match ? match.time : null);
    });

    chart.timeScale().fitContent();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            const width = entries[0]?.contentRect?.width;
            if (width && width > 0) chart.applyOptions({ width });
          })
        : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);

    return () => {
      ro?.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [canvasSupported, candles, trades, style, overlays, smaValues, emaValues, bbValues, vwapValues, height]);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        {title && (
          <span className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            {title}
          </span>
        )}
        {readoutBar ? (
          <div className="flex flex-wrap items-center gap-3 font-mono text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
            <span className="text-[#94A3B8]">
              {new Date(readoutBar.time * 1000).toISOString().replace(".000Z", "Z")}
            </span>
            <span>O {readoutBar.open.toFixed(4)}</span>
            <span>H {readoutBar.high.toFixed(4)}</span>
            <span>L {readoutBar.low.toFixed(4)}</span>
            <span>C {readoutBar.close.toFixed(4)}</span>
            {readoutBar.volume !== undefined && <span>V {readoutBar.volume}</span>}
          </div>
        ) : (
          <span className="text-[#94A3B8]">Load CSV data to inspect bars</span>
        )}
        <span className="text-[11px] text-[#94A3B8]">
          {candles.length} visible bars · Chart: Lightweight Charts v5 (Apache 2.0)
        </span>
      </div>

      {canvasSupported ? (
        <div
          ref={containerRef}
          data-testid="research-lwc-canvas"
          className="w-full"
          style={{ height }}
        />
      ) : (
        <div
          data-testid="research-lwc-fallback"
          className="flex items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#94A3B8]"
          style={{ height: 120 }}
        >
          Interactive chart requires HTML5 Canvas 2D ({candles.length} bars ready, {trades.length} trade markers).
        </div>
      )}
    </div>
  );
};
