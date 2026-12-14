import React, { useEffect, useRef, useState } from 'react';
import {
  createChart,
  CandlestickSeries,
  createSeriesMarkers,
  LineStyle,
  IChartApi,
  ISeriesApi,
  UTCTimestamp
} from 'lightweight-charts';
import { ShieldAlert, Crosshair, ArrowUpRight, ArrowDownRight, Maximize2 } from 'lucide-react';
import { useChartTheme } from './useChartTheme';

export interface CandleDataPoint {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface ReplayTrade {
  ticket: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  lots: number;
  open_price: number;
  close_price: number;
  stop_loss?: number | null;
  take_profit?: number | null;
  open_time: string;
  close_time: string;
  pnl: number;
  pips: number;
  mae_pips?: number;
  mfe_pips?: number;
  capture_efficiency_ratio?: number;
}

interface TradeReplayCanvasProps {
  trade: ReplayTrade;
  candles?: CandleDataPoint[];
}

export const TradeReplayCanvas: React.FC<TradeReplayCanvasProps> = ({ trade, candles }) => {
  const palette = useChartTheme();
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const [activeLayer, setActiveLayer] = useState<'ALL' | 'EXECUTION' | 'EXCURSION'>('ALL');
  const [fetchedCandles, setFetchedCandles] = useState<CandleDataPoint[]>([]);
  const hasLiveCandles = Boolean((candles && candles.length > 0) || fetchedCandles.length > 0);

  // Automatically hydrate historical OHLCV bars around [open_time - 60m, close_time + 60m]
  useEffect(() => {
    if (candles && candles.length > 0) {
      setFetchedCandles(candles);
      return;
    }

    let isSubscribed = true;
    const openMs = new Date(trade.open_time).getTime();
    const closeMs = new Date(trade.close_time).getTime();
    const fromIso = new Date(openMs - 60 * 60 * 1000).toISOString();
    const toIso = new Date(closeMs + 60 * 60 * 1000).toISOString();

    fetch(`/api/journal/candles?symbol=${encodeURIComponent(trade.symbol)}&from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}&timeframe=15m`)
      .then(res => res.json())
      .then(json => {
        if (isSubscribed && json.success && Array.isArray(json.data) && json.data.length > 0) {
          setFetchedCandles(json.data);
        }
      })
      .catch(() => {
        // Fallback to deterministic synthesis
      });

    return () => { isSubscribed = false; };
  }, [trade.ticket, trade.symbol, trade.open_time, trade.close_time, candles]);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create Chart instance
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 380,
      layout: {
        background: { color: palette.canvasBg },
        textColor: palette.axisText,
        fontSize: 11,
        fontFamily: 'JetBrains Mono, monospace'
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid }
      },
      crosshair: {
        vertLine: { color: 'rgba(212, 175, 55, 0.3)', width: 1, style: LineStyle.Dashed },
        horzLine: { color: 'rgba(212, 175, 55, 0.3)', width: 1, style: LineStyle.Dashed }
      },
      rightPriceScale: {
        borderColor: 'rgba(212, 175, 55, 0.15)',
        scaleMargins: { top: 0.15, bottom: 0.15 }
      },
      timeScale: {
        borderColor: 'rgba(212, 175, 55, 0.15)',
        timeVisible: true,
        secondsVisible: false
      }
    });

    chartRef.current = chart;

    // Add Candlestick Series (v5 API)
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#10B981',
      downColor: '#EF4444',
      borderUpColor: '#10B981',
      borderDownColor: '#EF4444',
      wickUpColor: '#10B981',
      wickDownColor: '#EF4444'
    });

    seriesRef.current = series;

    // Prepare candles
    const openSec = Math.floor(new Date(trade.open_time).getTime() / 1000);
    const closeSec = Math.floor(new Date(trade.close_time).getTime() / 1000);
    const durationSec = Math.max(300, closeSec - openSec);
    const barInterval = Math.max(60, Math.floor(durationSec / 15));

    let chartData: CandleDataPoint[] = [];

    const effectiveCandles = (candles && candles.length > 0) ? candles : fetchedCandles;
    if (effectiveCandles && effectiveCandles.length > 0) {
      chartData = [...effectiveCandles];
    } else {
      // Deterministically synthesize realistic tick/candle bars between open & close
      const steps = 24;
      const stepSec = Math.floor(durationSec / steps);
      const isBuy = trade.direction === 'BUY';
      const openP = trade.open_price;
      const closeP = trade.close_price;
      const diff = closeP - openP;

      let currentPrice = openP * (1 - (isBuy ? 0.0012 : -0.0012));
      let curTime = openSec - (stepSec * 4);

      for (let i = 0; i <= steps + 6; i++) {
        let targetP: number;
        if (i < 4) {
          targetP = openP + ((Math.sin(i) * 0.0004) * openP);
        } else if (i === 4) {
          targetP = openP;
        } else if (i <= steps + 4) {
          const progress = (i - 4) / steps;
          // Add adverse excursion dip/spike in the middle
          const excursionBias = Math.sin(progress * Math.PI) * (isBuy ? -0.0018 : 0.0018) * openP;
          targetP = openP + (diff * progress) + excursionBias;
        } else {
          targetP = closeP + ((Math.cos(i) * 0.0003) * closeP);
        }

        const barOpen = currentPrice;
        const barClose = targetP;
        const barHigh = Math.max(barOpen, barClose) + (Math.abs(diff) * 0.15) + (openP * 0.0002);
        const barLow = Math.min(barOpen, barClose) - (Math.abs(diff) * 0.15) - (openP * 0.0002);

        chartData.push({
          time: curTime as UTCTimestamp,
          open: Number(barOpen.toFixed(5)),
          high: Number(barHigh.toFixed(5)),
          low: Number(barLow.toFixed(5)),
          close: Number(barClose.toFixed(5))
        });

        currentPrice = barClose;
        curTime += stepSec;
      }
    }

    // Ensure ascending unique timestamps
    chartData.sort((a, b) => a.time - b.time);
    const deduplicatedData = chartData.filter((pt, idx, arr) => idx === 0 || pt.time > arr[idx - 1].time);

    series.setData(deduplicatedData as any);

    // Add Execution Markers using createSeriesMarkers (v5 API)
    const markers: any[] = [];
    const openBar = deduplicatedData.find(d => d.time >= openSec) || deduplicatedData[0];
    const closeBar = deduplicatedData.find(d => d.time >= closeSec) || deduplicatedData[deduplicatedData.length - 1];

    if (openBar) {
      markers.push({
        time: openBar.time,
        position: trade.direction === 'BUY' ? 'belowBar' : 'aboveBar',
        color: '#00A3FF',
        shape: trade.direction === 'BUY' ? 'arrowUp' : 'arrowDown',
        text: `ENTRY ${trade.direction} @ ${trade.open_price}`
      });
    }

    if (closeBar) {
      markers.push({
        time: closeBar.time,
        position: trade.pnl >= 0 ? 'aboveBar' : 'belowBar',
        color: trade.pnl >= 0 ? '#10B981' : '#EF4444',
        shape: 'circle',
        text: `EXIT (${trade.pnl >= 0 ? '+' : ''}$${trade.pnl.toFixed(2)})`
      });
    }

    createSeriesMarkers(series as any, markers);

    // Price Lines
    // 1. Entry Line
    series.createPriceLine({
      price: trade.open_price,
      color: '#00A3FF',
      lineWidth: 1,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: 'ENTRY'
    });

    // 2. Stop-Loss Line
    if (trade.stop_loss && trade.stop_loss > 0) {
      series.createPriceLine({
        price: trade.stop_loss,
        color: '#EF4444',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'SL'
      });
    }

    // 3. Take-Profit Line
    if (trade.take_profit && trade.take_profit > 0) {
      series.createPriceLine({
        price: trade.take_profit,
        color: '#10B981',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'TP'
      });
    }

    // 4. MAE & MFE Price Lines if Excursion layer enabled
    if (activeLayer !== 'EXECUTION') {
      const mult = trade.symbol.includes('JPY') ? 0.01 : trade.symbol.includes('XAU') ? 0.1 : 0.0001;
      if (trade.mae_pips) {
        const maePrice = trade.direction === 'BUY'
          ? trade.open_price - (trade.mae_pips * mult)
          : trade.open_price + (trade.mae_pips * mult);
        series.createPriceLine({
          price: maePrice,
          color: '#F59E0B',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: `MAE (-${trade.mae_pips}p)`
        });
      }

      if (trade.mfe_pips) {
        const mfePrice = trade.direction === 'BUY'
          ? trade.open_price + (trade.mfe_pips * mult)
          : trade.open_price - (trade.mfe_pips * mult);
        series.createPriceLine({
          price: mfePrice,
          color: '#D4AF37',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: `MFE (+${trade.mfe_pips}p)`
        });
      }
    }

    chart.timeScale().fitContent();

    // Responsive resize handler
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
    };
  }, [trade, candles, fetchedCandles, activeLayer, palette]);

  return (
    <div className="w-full rounded-2xl bg-[#06080D] border border-[#D4AF37]/20 overflow-hidden shadow-2xl">
      {/* Header telemetry bar */}
      <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#0D121D]/80 flex flex-wrap items-center justify-between gap-3 font-mono">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-bold tracking-wider">
            <Crosshair className="w-3.5 h-3.5" />
            <span>EXCURSION REPLAY</span>
          </div>
          <span className="text-[#F8FAFC] font-bold text-sm tracking-wide">
            {trade.symbol} | {trade.direction} {trade.lots}L
          </span>
          <span className="text-slate-300 text-xs">#{trade.ticket}</span>
        </div>

        {/* Telemetry Metrics Pill */}
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            <span className="text-slate-300">Realized:</span>
            <span className={`font-bold ${trade.pnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
              {trade.pnl >= 0 ? '+' : ''}${trade.pnl.toFixed(2)} ({trade.pips} pips)
            </span>
          </div>

          {trade.mae_pips != null && (
            <div className="flex items-center gap-1">
              <span className="text-slate-300">Heat (MAE):</span>
              <span className="text-[#F59E0B] font-bold">-{trade.mae_pips} pips</span>
            </div>
          )}

          {trade.mfe_pips != null && (
            <div className="flex items-center gap-1">
              <span className="text-slate-300">Peak (MFE):</span>
              <span className="text-[#D4AF37] font-bold">+{trade.mfe_pips} pips</span>
            </div>
          )}

          {trade.capture_efficiency_ratio != null && (
            <div className="flex items-center gap-1">
              <span className="text-slate-300">Capture:</span>
              <span className="text-[#00A3FF] font-bold">
                {(trade.capture_efficiency_ratio * 100).toFixed(0)}%
              </span>
            </div>
          )}

          {/* Layer toggles */}
          <div className="flex items-center rounded-lg bg-[#06080D] p-0.5 border border-white/10 text-[10px]">
            {(['ALL', 'EXECUTION', 'EXCURSION'] as const).map(layer => (
              <button
                key={layer}
                onClick={() => setActiveLayer(layer)}
                className={`px-2 py-0.5 rounded transition-all ${
                  activeLayer === layer
                    ? 'bg-[#D4AF37] text-[#06080D] font-bold shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {layer}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="relative w-full h-[380px]">
        <div ref={chartContainerRef} className="w-full h-full" />
      </div>

      {/* Legend & Forensic Summary Footer */}
      <div className="px-5 py-2.5 bg-[#0D121D]/40 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#00A3FF]" /> Entry
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#EF4444]" /> Stop Loss
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#10B981]" /> Take Profit
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#F59E0B]" /> MAE (Adverse Heat)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#D4AF37]" /> MFE (Max Run)
          </span>
        </div>
        <div className="text-slate-300 text-[10px]">
          {hasLiveCandles
            ? "Live OHLCV Telemetry Feed"
            : "Estimated path between trade open and close (live feed unavailable)"}
        </div>
      </div>
    </div>
  );
};
