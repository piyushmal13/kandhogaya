import React, { useEffect, useMemo, useRef } from "react";
import {
  ColorType,
  createChart,
  LineSeries,
  LineStyle,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "../../lib/research/backtest";
import { computeATR, computeRSI } from "../../lib/research/indicators";

export type OscillatorKind = "none" | "rsi" | "atr";

function canUseCanvas(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext && c.getContext("2d"));
  } catch {
    return false;
  }
}

export const ResearchOscillatorChart: React.FC<{
  candles: readonly Candle[];
  kind: OscillatorKind;
  period?: number;
  height?: number;
}> = ({ candles, kind, period = 14, height = 140 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const canvasSupported = useMemo(() => canUseCanvas(), []);

  const seriesValues = useMemo(() => {
    if (kind === "none" || candles.length === 0) return [];
    const safePeriod = Math.max(2, Math.min(period, Math.max(2, candles.length - 1)));
    return kind === "rsi"
      ? computeRSI(candles, safePeriod)
      : computeATR(candles, safePeriod);
  }, [candles, kind, period]);

  const latestValue = useMemo(() => {
    for (let i = seriesValues.length - 1; i >= 0; i--) {
      if (seriesValues[i] !== null) return seriesValues[i];
    }
    return null;
  }, [seriesValues]);

  useEffect(() => {
    if (kind === "none" || !canvasSupported || !ref.current || candles.length === 0) return;

    const isPearl = document.documentElement.getAttribute("data-theme") === "pearl";
    const chart = createChart(ref.current, {
      localization: { locale: "en-US", dateFormat: "dd MMM yyyy" },
      width: ref.current.clientWidth || 720,
      height,
      layout: {
        background: { type: ColorType.Solid, color: isPearl ? "#FFFFFF" : "#05070B" },
        textColor: isPearl ? "#334155" : "#94A3B8",
      },
      grid: {
        vertLines: { color: isPearl ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.05)" },
        horzLines: { color: isPearl ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.05)" },
      },
      rightPriceScale: { borderColor: isPearl ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.1)" },
      timeScale: { borderColor: isPearl ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.1)", timeVisible: true },
    });

    const line = chart.addSeries(LineSeries, {
      color: kind === "rsi" ? "#38BDF8" : "#F59E0B",
      lineWidth: 2,
      priceLineVisible: false,
    });

    const data = candles
      .map((b, i) =>
        seriesValues[i] !== null && seriesValues[i] !== undefined
          ? { time: b.time as UTCTimestamp, value: seriesValues[i] as number }
          : null
      )
      .filter((d): d is { time: UTCTimestamp; value: number } => d !== null);

    if (data.length > 0) line.setData(data);

    if (kind === "rsi") {
      line.createPriceLine({
        price: 70,
        color: "rgba(239,68,68,0.5)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "70",
      });
      line.createPriceLine({
        price: 30,
        color: "rgba(16,185,129,0.5)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "30",
      });
    }

    chart.timeScale().fitContent();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width;
            if (w && w > 0) chart.applyOptions({ width: w });
          })
        : null;
    if (ro && ref.current) ro.observe(ref.current);

    return () => {
      ro?.disconnect();
      chart.remove();
    };
  }, [kind, canvasSupported, candles, seriesValues, height]);

  if (kind === "none") return null;

  const title = kind === "rsi" ? `RSI (${period}) · Wilder` : `ATR (${period}) · Wilder`;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="mb-1.5 flex items-center justify-between text-xs tabular-nums">
        <span className="font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
          {title}
        </span>
        <span className="font-mono text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
          {latestValue === null ? "Warmup / N/A" : latestValue.toFixed(kind === "rsi" ? 2 : 4)}
        </span>
      </div>
      {canvasSupported ? (
        <div
          ref={ref}
          data-testid={`research-oscillator-${kind}`}
          className="w-full"
          style={{ height }}
        />
      ) : (
        <div
          data-testid={`research-oscillator-${kind}-fallback`}
          className="flex h-20 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#94A3B8] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-600"
        >
          {title} ({seriesValues.filter((v) => v !== null).length} points ready)
        </div>
      )}
    </div>
  );
};
