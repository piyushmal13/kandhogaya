import React, { useEffect, useRef, useState } from 'react';
import { useMarketPulse } from '../../hooks/useMarketPulse';
import type { MarketTickerItem } from '../../services/marketService';

/**
 * TickerBar - Phase A1
 * Persistent above-fold live market ticker for every page.
 * Uses the canonical useMarketPulse hook (marketService.getMarketPairs).
 * Animated horizontal scroll, status indicator, brand-compliant styling.
 */
export const TickerBar: React.FC = () => {
  const { data: pairs, status } = useMarketPulse();
  const [offset, setOffset] = useState(0);
  const rafRef = useRef<number>(0);
  const offsetRef = useRef(0);

  // Smooth requestAnimationFrame ticker scroll
  useEffect(() => {
    const tick = () => {
      offsetRef.current -= 0.45;
      setOffset(offsetRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  if (status === 'pending' || !pairs?.length) return null;

  // Filter out unavailable entries for the bar (render "UNAVAILABLE" notice when all are gone)
  const availablePairs = (pairs as MarketTickerItem[]).filter(p => p.rawPrice !== null);
  if (!availablePairs.length) return null;

  // Determine feed quality from highest-quality status present
  const liveCount = (pairs as MarketTickerItem[]).filter(p => p.status === 'live').length;
  const delayedCount = (pairs as MarketTickerItem[]).filter(p => p.status === 'delayed').length;
  const feedLabel = liveCount > 0 ? 'LIVE' : delayedCount > 0 ? 'DELAYED' : 'LAST KNOWN';
  const dotColor = liveCount > 0 ? 'bg-emerald-500' : delayedCount > 0 ? 'bg-amber-500' : 'bg-blue-500';
  const pingColor = liveCount > 0 ? 'bg-emerald-400' : delayedCount > 0 ? 'bg-amber-400' : 'bg-blue-400';

  // Build display items
  const items = availablePairs.map(p => ({
    symbol: p.symbol,
    price: String(p.price),
    change: String(p.change),
    up: p.up !== undefined ? p.up : !String(p.change).startsWith('-'),
  }));

  const repeated = [...items, ...items, ...items];
  const totalWidth = repeated.length * 160;

  return (
    <div
      className="relative z-[60] w-full overflow-hidden border-b border-[var(--ifx-border)] bg-[rgba(3,6,12,0.95)] backdrop-blur-xl"
      style={{ height: '1.875rem', minHeight: '1.875rem' }}
      aria-label="Live market ticker"
    >
      {/* Left / right fade masks */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-[#03060c] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-[#03060c] to-transparent" />

      {/* Feed status indicator */}
      <div className="absolute left-3 top-1/2 z-20 flex -translate-y-1/2 items-center gap-1.5">
        <span className="relative flex h-1.5 w-1.5">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${pingColor} opacity-75`} />
          <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${dotColor}`} />
        </span>
        <span className="hidden font-mono text-[8px] font-black uppercase tracking-[0.25em] text-white/40 sm:inline">
          {feedLabel}
        </span>
      </div>

      {/* Scrolling content */}
      <div
        className="flex items-center whitespace-nowrap pl-20"
        style={{ transform: `translateX(${offset % totalWidth}px)`, willChange: 'transform', height: '100%' }}
      >
        {repeated.map((item, i) => (
          <span
            key={`${item.symbol}-${i}`}
            className="mx-6 inline-flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.2em]"
          >
            <span className="text-[var(--ifx-text-muted)]">{item.symbol}</span>
            <span className={item.up ? 'text-emerald-400' : 'text-red-400'}>
              {item.up ? '▲' : '▼'} {item.price}
            </span>
            <span className={`text-[8px] ${item.up ? 'text-emerald-400/70' : 'text-red-400/70'}`}>
              {item.change}
            </span>
            <span className="text-white/10"> | </span>
          </span>
        ))}
      </div>
    </div>
  );
};
