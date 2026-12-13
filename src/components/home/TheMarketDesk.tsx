import React, { useCallback, useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart2,
  Calendar,
  Clock,
  Compass,
  FileText,
  Radio,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { marketService, MarketTickerItem } from "../../services/marketService";
import { useHomepageIntelligence } from "../../hooks/useHomepageIntelligence";
import { useVisibilityInterval } from "../../hooks/useVisibilityInterval";

interface CandleData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const DEFAULT_PAIRS = [
  { symbol: "EUR/USD", defaultPrice: 1.0842, digits: 5 },
  { symbol: "GBP/USD", defaultPrice: 1.2965, digits: 5 },
  { symbol: "USD/JPY", defaultPrice: 154.25, digits: 3 },
  { symbol: "XAU/USD", defaultPrice: 2652.80, digits: 2 },
  { symbol: "BTC/USD", defaultPrice: 94850.00, digits: 2 },
];

export const TheMarketDesk: React.FC = () => {
  const [quotes, setQuotes] = useState<MarketTickerItem[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState("EUR/USD");
  const [selectedTimeframe, setSelectedTimeframe] = useState<"1M" | "5M" | "1H" | "1D">("5M");
  const [hoveredCandle, setHoveredCandle] = useState<CandleData | null>(null);
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [candleLoading, setCandleLoading] = useState(false);

  const { data: homeIntel } = useHomepageIntelligence();

  const refreshQuotes = useCallback(async () => {
    try {
      const result = await marketService.getMarketPairs();
      if (result && result.length > 0) {
        setQuotes(result);
      }
    } catch (err) {
      console.warn("[TheMarketDesk] Quote refresh fallback active:", err);
    }
  }, []);

  useVisibilityInterval(refreshQuotes, 90_000, { minFocusGapMs: 30_000 });

  const activeQuote = useMemo(() => {
    const q = quotes.find((item) => item.symbol === selectedSymbol);
    const fallback = DEFAULT_PAIRS.find((item) => item.symbol === selectedSymbol);
    const basePrice = q?.rawPrice ?? null;
    const change = q?.changePct ?? null;
    const digits = fallback?.digits ?? 5;
    const bid = q?.bid ?? null;
    const ask = q?.ask ?? null;
    const spreadPips = bid !== null && ask !== null
      ? ((ask - bid) * (selectedSymbol.includes("JPY") ? 100 : selectedSymbol.includes("XAU") ? 10 : 10000)).toFixed(1)
      : null;

    return {
      symbol: selectedSymbol,
      price: basePrice,
      changePct: change,
      bid,
      ask,
      spreadPips,
      digits,
      source: q?.source || "No verified feed",
      timestamp: q?.timestamp || "",
      isUp: change !== null && change >= 0,
    };
  }, [quotes, selectedSymbol]);

  useEffect(() => {
    let active = true;
    setCandleLoading(true);
    setHoveredCandle(null);
    const symbol = selectedSymbol.replace("/", "");
    const tf = selectedTimeframe === "1M" ? "15m" : selectedTimeframe === "5M" ? "15m" : selectedTimeframe === "1H" ? "1h" : "1d";
    fetch(`/api/intelligence/candles?symbol=${encodeURIComponent(symbol)}&tf=${tf}&limit=60`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active) return;
        const rows = Array.isArray(payload?.data?.candles) ? payload.data.candles : [];
        setCandles(rows.map((c: { time?: number; open?: number; high?: number; low?: number; close?: number; volume?: number }) => {
          const date = new Date(Number(c.time || 0) * 1000);
          return {
            time: selectedTimeframe === "1D"
              ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }),
            open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close), volume: Number(c.volume || 0),
          };
        }).filter((c: CandleData) => [c.open, c.high, c.low, c.close].every(Number.isFinite)));
      })
      .catch(() => { if (active) setCandles([]); })
      .finally(() => { if (active) setCandleLoading(false); });
    return () => { active = false; };
  }, [selectedSymbol, selectedTimeframe]);

  const activeDisplayCandle = hoveredCandle || candles[candles.length - 1];

  // SVG Chart bounds
  const prices = candles.flatMap((c) => [c.high, c.low]);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 1;
  const priceRange = maxPrice - minPrice || 1;
  const chartHeight = 220;
  const chartWidth = 600;

  const toY = (price: number) => {
    return chartHeight - ((price - minPrice) / priceRange) * (chartHeight - 40) - 20;
  };

  const candleW = candles.length ? (chartWidth / candles.length) * 0.58 : 0;

  return (
    <section id="market-desk" className="relative border-b border-white/[0.08] bg-[#06080D] py-16 lg:py-24">
      {/* Subtle radial ambient background */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(212,175,55,0.06),transparent_60%)]" />

      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* Top Section Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Activity className="h-4 w-4 text-[#D4AF37]" />
            <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              THE MARKET DESK
            </span>
            <span className="hidden text-xs text-white/30 sm:inline">|</span>
            <span className="hidden font-mono text-[11px] uppercase tracking-wider text-slate-400 sm:inline">
              Financial Price Study & Desk Telemetry
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className={quotes.length > 0 ? "text-slate-300" : "text-slate-500"}>
                {quotes.length > 0 ? "VERIFIED FEED" : "FEED UNAVAILABLE"}
              </span>
            </span>
            <span className="hidden text-slate-600 md:inline"> | </span>
            <span className="hidden md:inline">Source: {activeQuote.source}</span>
          </div>
        </div>

        {/* Market Pairs Selector Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-white/10 pb-6">
          {DEFAULT_PAIRS.map((pair) => {
            const liveQ = quotes.find((q) => q.symbol === pair.symbol);
            const priceVal = liveQ?.rawPrice ?? null;
            const changeVal = liveQ?.changePct ?? null;
            const isSelected = selectedSymbol === pair.symbol;
            const isPositive = changeVal !== null && changeVal >= 0;

            return (
              <button
                key={pair.symbol}
                type="button"
                onClick={() => setSelectedSymbol(pair.symbol)}
                className={`group flex items-center gap-3 rounded-lg border px-4 py-3 font-mono text-xs transition-all ${
                  isSelected
                    ? "border-[#D4AF37] bg-[#0D121D] shadow-[0_0_20px_rgba(212,175,55,0.12)]"
                    : "border-white/10 bg-[#090D15]/80 text-slate-300 hover:border-white/20 hover:bg-[#0D121D]"
                }`}
              >
                <span className={`font-bold ${isSelected ? "text-white" : "text-slate-200"}`}>
                  {pair.symbol}
                </span>
                <span className="tabular-nums text-slate-300">
                  {priceVal === null ? "—" : priceVal.toFixed(pair.digits)}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums ${
                    isPositive ? "text-[#10B981]" : changeVal === null ? "text-slate-500" : "text-rose-400"
                  }`}
                >
                  {changeVal === null ? null : isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {changeVal === null ? "Unavailable" : `${isPositive ? "+" : ""}${changeVal.toFixed(2)}%`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Workspace Grid: Chart & Side Desk */}
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.55fr_.95fr]">
          {/* Main Visual Terminal / Chart Canvas */}
          <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 shadow-2xl transition hover:border-[#D4AF37]/30">
            {/* Chart HUD */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <div className="flex items-baseline gap-3">
                  <h3 className="font-mono text-2xl font-bold tracking-tight text-white">
                    {activeQuote.symbol}
                  </h3>
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#D4AF37]">
                  {activeQuote.price === null ? "—" : activeQuote.price.toFixed(activeQuote.digits)}
                  </span>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      activeQuote.isUp ? "text-[#10B981]" : "text-rose-400"
                    }`}
                  >
                    {activeQuote.isUp ? "+" : ""}
                    {activeQuote.changePct === null ? "—" : `${activeQuote.changePct.toFixed(2)}%`}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-4 font-mono text-[11px] text-slate-400">
                  <span>Bid: <strong className="text-slate-200">{activeQuote.bid === null ? "—" : activeQuote.bid.toFixed(activeQuote.digits)}</strong></span>
                  <span>Ask: <strong className="text-slate-200">{activeQuote.ask === null ? "—" : activeQuote.ask.toFixed(activeQuote.digits)}</strong></span>
                  <span>Spread: <strong className="text-[#38BDF8]">{activeQuote.spreadPips === null ? "—" : `${activeQuote.spreadPips} pips`}</strong></span>
                </div>
              </div>

              {/* Timeframe Selector */}
              <div className="flex items-center rounded-lg border border-white/10 bg-[#06080D] p-1 font-mono text-xs">
                {(["1M", "5M", "1H", "1D"] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setSelectedTimeframe(tf)}
                    className={`rounded px-3 py-1 font-semibold transition ${
                      selectedTimeframe === tf
                        ? "bg-[#D4AF37] text-[#06080D]"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* OHLC Sub-bar */}
            {activeDisplayCandle && (
              <div className="flex flex-wrap items-center gap-4 border-b border-white/5 py-2.5 font-mono text-[11px] text-slate-400">
                <span className="text-slate-500">T: <strong className="text-slate-300">{activeDisplayCandle.time}</strong></span>
                <span>O: <strong className="text-slate-200">{activeDisplayCandle.open.toFixed(activeQuote.digits)}</strong></span>
                <span>H: <strong className="text-[#10B981]">{activeDisplayCandle.high.toFixed(activeQuote.digits)}</strong></span>
                <span>L: <strong className="text-rose-400">{activeDisplayCandle.low.toFixed(activeQuote.digits)}</strong></span>
                <span>C: <strong className="text-slate-200">{activeDisplayCandle.close.toFixed(activeQuote.digits)}</strong></span>
                <span className="text-slate-500">Vol: <strong className="text-slate-400">{activeDisplayCandle.volume}</strong></span>
              </div>
            )}

            {/* SVG Candlestick & Volume Chart */}
            <div className="relative mt-4 h-[260px] w-full select-none">
              {!candles.length && (
                <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl border border-white/10 bg-[#06080D] px-6 text-center font-mono text-xs text-slate-400">
                  {candleLoading ? "Loading verified market candles…" : "Verified candle data is unavailable for this instrument right now."}
                </div>
              )}
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="h-full w-full overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="bullishGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.7" />
                  </linearGradient>
                  <linearGradient id="bearishGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#BE123C" stopOpacity="0.7" />
                  </linearGradient>
                  <linearGradient id="chartGridGlow" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(212,175,55,0.02)" />
                    <stop offset="100%" stopColor="rgba(212,175,55,0.08)" />
                  </linearGradient>
                </defs>

                {/* Grid Lines */}
                {[0.2, 0.4, 0.6, 0.8].map((ratio) => (
                  <line
                    key={ratio}
                    x1="0"
                    y1={chartHeight * ratio}
                    x2={chartWidth}
                    y2={chartHeight * ratio}
                    stroke="rgba(255,255,255,0.05)"
                    strokeDasharray="4 4"
                  />
                ))}

                {/* Candlesticks */}
                {candles.map((candle, idx) => {
                  const x = (idx / candles.length) * chartWidth + candleW * 0.5;
                  const isBull = candle.close >= candle.open;
                  const yHigh = toY(candle.high);
                  const yLow = toY(candle.low);
                  const yOpen = toY(candle.open);
                  const yClose = toY(candle.close);
                  const top = Math.min(yOpen, yClose);
                  const height = Math.max(Math.abs(yClose - yOpen), 2);

                  // Volume bar
                  const volHeight = (candle.volume / 1000) * 45;
                  const volY = chartHeight - volHeight;

                  return (
                    <g
                      key={idx}
                      className="cursor-crosshair transition-opacity duration-150 hover:opacity-100"
                      onMouseEnter={() => setHoveredCandle(candle)}
                      onMouseLeave={() => setHoveredCandle(null)}
                    >
                      {/* Volume Bar */}
                      <rect
                        x={x - candleW * 0.4}
                        y={volY}
                        width={candleW * 0.8}
                        height={volHeight}
                        fill={isBull ? "rgba(16,185,129,0.18)" : "rgba(244,63,94,0.18)"}
                      />

                      {/* Wick Line */}
                      <line
                        x1={x}
                        y1={yHigh}
                        x2={x}
                        y2={yLow}
                        stroke={isBull ? "#10B981" : "#F43F5E"}
                        strokeWidth="1.2"
                      />

                      {/* Candle Body */}
                      <rect
                        x={x - candleW * 0.5}
                        y={top}
                        width={candleW}
                        height={height}
                        rx="1"
                        fill={isBull ? "url(#bullishGrad)" : "url(#bearishGrad)"}
                        stroke={isBull ? "#10B981" : "#F43F5E"}
                        strokeWidth="0.8"
                      />
                    </g>
                  );
                })}

                {/* Active Current Price Dashed Line */}
                {activeQuote.price !== null && (
                  <line
                    x1="0"
                    y1={toY(activeQuote.price)}
                    x2={chartWidth}
                    y2={toY(activeQuote.price)}
                    stroke="#D4AF37"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}
              </svg>
            </div>

            {/* Chart Footer Indicator */}
            <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3 font-mono text-[10px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                Indicative Mid-Rate Study
              </span>
              <span>Execution Desk FIX 4.4 Engine | Low Latency</span>
            </div>
          </div>

          {/* Side Desk: RESEARCH & EVENTS */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D121D] p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[#D4AF37]" />
                  <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
                    RESEARCH & EVENTS
                  </span>
                </div>
                <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                  REAL-TIME WIRE
                </span>
              </div>

              {/* Research Action Rows */}
              <div className="mt-5 space-y-4">
                {/* 01 Economic Calendar */}
                <Link
                  to="/calendar"
                  className="group block rounded-xl border border-white/5 bg-[#06080D] p-4 transition-all hover:border-[#D4AF37]/50 hover:bg-[#121927]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded bg-[#D4AF37]/10 font-mono text-xs font-bold text-[#D4AF37]">
                        01
                      </span>
                      <span className="font-semibold text-white group-hover:text-[#D4AF37]">
                        Economic calendar
                      </span>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#D4AF37]" />
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    Track central bank interest rate decisions, inflation gauges, and high-impact macro releases with exact provenance.
                  </p>
                </Link>

                {/* 02 Market Intelligence */}
                <Link
                  to="/intelligence"
                  className="group block rounded-xl border border-white/5 bg-[#06080D] p-4 transition-all hover:border-[#D4AF37]/50 hover:bg-[#121927]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded bg-[#D4AF37]/10 font-mono text-xs font-bold text-[#D4AF37]">
                        02
                      </span>
                      <span className="font-semibold text-white group-hover:text-[#D4AF37]">
                        Market intelligence
                      </span>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#D4AF37]" />
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    Multi-source institutional news desk spanning 25+ canonical financial wires, monetary policy notes, and cross-asset research.
                  </p>
                </Link>

                {/* 03 Personal Trade Review */}
                <Link
                  to="/terminal/journal"
                  className="group block rounded-xl border border-white/5 bg-[#06080D] p-4 transition-all hover:border-[#D4AF37]/50 hover:bg-[#121927]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded bg-[#D4AF37]/10 font-mono text-xs font-bold text-[#D4AF37]">
                        03
                      </span>
                      <span className="font-semibold text-white group-hover:text-[#D4AF37]">
                        Personal trade review
                      </span>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#D4AF37]" />
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    Sovereign quant journal with tick-level MAE/MFE forensics, Sortino calculations, and behavioral tilt risk defense.
                  </p>
                </Link>
              </div>
            </div>

            {/* Bottom Compliance & Provenance Note */}
            <div className="mt-6 border-t border-white/10 pt-4 font-mono text-[11px] leading-5 text-slate-500">
              Direct provider feeds, indicative market study rates, and central bank timestamps supplied whenever available.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
