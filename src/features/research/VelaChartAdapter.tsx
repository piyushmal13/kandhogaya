import React, { useEffect, useMemo, useRef, useState } from "react";
import type { CommonChartEngineProps } from "./chartEngine";
import { ResearchChart } from "./ResearchChart";

function canUseCanvas(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext && c.getContext("2d"));
  } catch {
    return false;
  }
}

function inferVelaTimeframe(candles: readonly CommonChartEngineProps["candles"][number][]): string {
  if (candles.length < 2) return "1h";
  const deltaSec = Math.max(60, candles[1].time - candles[0].time);
  if (deltaSec < 3600) return `${Math.round(deltaSec / 60)}m`;
  if (deltaSec < 86400) return `${Math.round(deltaSec / 3600)}h`;
  return `${Math.round(deltaSec / 86400)}d`;
}

/**
 * Feature-gated Vela (@luxalgo/vela@0.11.4, Apache-2.0) adapter.
 * Keeps Vela's built-in attribution mark enabled per NOTICE Section 4(d).
 * Automatically falls back to Lightweight Charts if initialization fails.
 * Only loaded when `flags.research_vela_chart === true` (default false).
 */
export const VelaChartAdapter: React.FC<CommonChartEngineProps> = ({
  candles,
  trades = [],
  style = "candles",
  overlays = { sma: false, ema: false, bollinger: false, vwap: false },
  smaPeriod = 10,
  emaPeriod = 10,
  height = 380,
  title,
  timeframe,
  syncTime = null,
  onCrosshairTimeChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasSupported = useMemo(() => canUseCanvas(), []);
  const [status, setStatus] = useState<"idle" | "ready" | "error">("idle");
  const resolvedTf = timeframe ?? inferVelaTimeframe(candles);

  const syncedBar = useMemo(() => {
    if (syncTime === null || candles.length === 0) return null;
    let best = null;
    for (const c of candles) {
      if (c.time <= syncTime) best = c;
      else break;
    }
    return best;
  }, [candles, syncTime]);

  const readoutBar = syncedBar ?? (candles.length > 0 ? candles[candles.length - 1] : null);

  useEffect(() => {
    if (!canvasSupported || !containerRef.current || candles.length === 0) return;

    setStatus("idle");
    let destroyed = false;
    const deadline = window.setTimeout(()=>{if(!destroyed)setStatus("error")},10000);
    let instance: { destroy?: () => void; resize?: () => void } | null = null;
    const isPearl = document.documentElement.getAttribute("data-theme") === "pearl";

    (async () => {
      try {
        const { Vela } = await import("@luxalgo/vela");
        if (destroyed || !containerRef.current) return;

        const bars = candles.map((b) => ({
          time: b.time * 1000,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
          volume: b.volume ?? 0,
        }));

        const chart = new Vela(containerRef.current, {
          data: bars,
          timeframe: resolvedTf,
          theme: isPearl ? "light" : "dark",
          height,
        });
        instance = chart;
        await chart.ready();
        window.clearTimeout(deadline);
        if (!destroyed) setStatus("ready");
      } catch {
        window.clearTimeout(deadline);
        if (!destroyed) setStatus("error");
      }
    })();

    return () => {
      window.clearTimeout(deadline);
      destroyed = true;
      try {
        instance?.destroy?.();
      } catch {
        // ignore teardown errors
      }
    };
  }, [canvasSupported, candles, height, resolvedTf]);

  if (status === "error" || !canvasSupported || candles.length === 0) {
    return (
      <ResearchChart
        candles={candles}
        trades={trades}
        style={style}
        overlays={overlays}
        smaPeriod={smaPeriod}
        emaPeriod={emaPeriod}
        height={height}
        title={title ? `${title} (Fallback: LWC)` : "Lightweight Charts Fallback"}
        syncTime={syncTime}
        onCrosshairTimeChange={onCrosshairTimeChange}
      />
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600 tabular-nums">
        <div className="flex flex-wrap items-center gap-2">
          {title && (
            <span className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              {title}
            </span>
          )}
          {readoutBar && (
            <span className="font-mono">
              O {readoutBar.open.toFixed(4)} H {readoutBar.high.toFixed(4)} L {readoutBar.low.toFixed(4)} C {readoutBar.close.toFixed(4)}
            </span>
          )}
        </div>
        <span>
          Vela Engine (@luxalgo/vela@0.11.4 · Apache-2.0) · {resolvedTf} ·{" "}
          {status === "ready" ? `${candles.length} bars` : status}
        </span>
      </div>
      {canvasSupported ? (
        <div
          ref={containerRef}
          data-testid="research-vela-canvas"
          data-ready={status === "ready"}
          className="w-full"
          style={{ height }}
        />
      ) : (
        <div
          data-testid="research-vela-fallback"
          className="flex h-28 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#94A3B8]"
        >
          Vela Chart Adapter ({candles.length} bars ready, requires HTML5 Canvas)
        </div>
      )}
    </div>
  );
};
