import React, { useEffect, useRef } from "react";
import { createChart, ColorType, AreaSeries, HistogramSeries, type Time } from "lightweight-charts";

export interface EquityPointInput {
  time: number | string;
  equity: number;
  drawdownPercent?: number;
}

export const LightweightEquityChart: React.FC<{
  points: EquityPointInput[];
  height?: number;
}> = ({ points, height = 240 }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || points.length < 2) return;

    try {
      const chart = createChart(el, {
        layout: {
          background: { type: ColorType.Solid, color: "#06080D" },
          textColor: "#94A3B8",
          fontFamily: "JetBrains Mono, monospace",
        },
        grid: {
          vertLines: { color: "rgba(255,255,255,0.04)" },
          horzLines: { color: "rgba(255,255,255,0.04)" },
        },
        width: el.clientWidth || 640,
        height,
        rightPriceScale: { borderColor: "rgba(255,255,255,0.08)" },
        timeScale: { borderColor: "rgba(255,255,255,0.08)" },
      });

      const areaSeries = chart.addSeries(AreaSeries, {
        lineColor: "#D4AF37",
        topColor: "rgba(212, 175, 55, 0.28)",
        bottomColor: "rgba(212, 175, 55, 0.02)",
        lineWidth: 2,
      });

      const baseTs = Math.floor(Date.now() / 1000) - points.length * 3600;
      const equityData = points.map((p, i) => {
        let ts = typeof p.time === "number" ? p.time : Math.floor(Date.parse(String(p.time)) / 1000);
        if (!Number.isFinite(ts) || ts <= 0) ts = baseTs + i * 3600;
        return { time: (ts + i) as Time, value: Number(p.equity.toFixed(2)) };
      });
      areaSeries.setData(equityData);

      if (points.some((p) => (p.drawdownPercent || 0) > 0)) {
        const ddSeries = chart.addSeries(HistogramSeries, {
          color: "rgba(244, 63, 94, 0.45)",
          priceScaleId: "dd",
        });
        chart.priceScale("dd").applyOptions({
          scaleMargins: { top: 0.78, bottom: 0 },
        });
        ddSeries.setData(
          points.map((p, i) => ({
            time: equityData[i].time,
            value: -Math.abs(p.drawdownPercent || 0),
          }))
        );
      }

      chart.timeScale().fitContent();

      const observer = new ResizeObserver((entries) => {
        if (entries[0]?.contentRect?.width) {
          chart.applyOptions({ width: entries[0].contentRect.width });
        }
      });
      observer.observe(el);

      return () => {
        observer.disconnect();
        chart.remove();
      };
    } catch {
      return undefined;
    }
  }, [points, height]);

  return (
    <div
      ref={containerRef}
      className="w-full rounded-xl border border-white/10 bg-[#06080D] overflow-hidden"
      style={{ minHeight: height }}
    />
  );
};
