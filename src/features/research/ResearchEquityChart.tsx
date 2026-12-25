import React, { useEffect, useMemo, useRef } from "react";
import {
  AreaSeries,
  ColorType,
  createChart,
  type UTCTimestamp,
} from "lightweight-charts";
import type { EquityPoint } from "../../lib/research/backtest";

function canUseCanvas(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext && c.getContext("2d"));
  } catch {
    return false;
  }
}

export const ResearchEquityChart: React.FC<{
  points: readonly EquityPoint[];
  label: string;
  height?: number;
}> = ({ points, label, height = 160 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const canvasSupported = useMemo(() => canUseCanvas(), []);

  useEffect(() => {
    if (!canvasSupported || !ref.current || points.length < 2) return;
    const isPearl = document.documentElement.getAttribute("data-theme") === "pearl";
    const chart = createChart(ref.current, {
      localization: { locale: "en-US", dateFormat: "dd MMM yyyy" },
      width: ref.current.clientWidth || 400,
      height,
      layout: {
        background: { type: ColorType.Solid, color: isPearl ? "#F8FAFC" : "#05070B" },
        textColor: isPearl ? "#334155" : "#94A3B8",
      },
      grid: {
        vertLines: { color: isPearl ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.04)" },
        horzLines: { color: isPearl ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.04)" },
      },
      rightPriceScale: { borderColor: isPearl ? "rgba(15,23,42,0.1)" : "rgba(255,255,255,0.1)" },
      timeScale: { borderColor: isPearl ? "rgba(15,23,42,0.1)" : "rgba(255,255,255,0.1)", timeVisible: true },
    });
    const series = chart.addSeries(AreaSeries, {
      lineColor: "#D4AF37",
      topColor: "rgba(212,175,55,0.28)",
      bottomColor: "rgba(212,175,55,0.02)",
      lineWidth: 2,
    });
    series.setData(points.map((p) => ({ time: p.time as UTCTimestamp, value: p.equity })));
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
  }, [canvasSupported, points, height]);

  if (!canvasSupported) {
    return (
      <div
        role="img"
        aria-label={label}
        className="flex h-24 items-center justify-center rounded-xl border border-white/10 bg-[#05070B] text-xs text-[#94A3B8]"
      >
        {label} ({points.length} equity points)
      </div>
    );
  }

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      className="w-full overflow-hidden rounded-xl border border-white/10 [[data-theme=pearl]_&]:border-slate-200"
      style={{ height }}
    />
  );
};
