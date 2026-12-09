import type { JournalTrade } from "../services/journalService";

/**
 * Deterministic 20-trade multi-asset institutional sample dataset spanning ~24 days.
 * Includes wins, planned -1R stops, multi-session coverage (Asia/London/NY/Overlap),
 * and 1 clearly tagged No-SL tilt outlier so every chart, heatmap, calendar cell,
 * Monte Carlo cone, and counterfactual curve tells a cohesive story on first load.
 */
export function buildSampleTradebook(): JournalTrade[] {
  const nowMs = Date.now();
  const iso = (hoursAgo: number) => new Date(nowMs - hoursAgo * 3600_000).toISOString();

  const rows: Array<
    Omit<
      JournalTrade,
      | "id"
      | "account_id"
      | "user_id"
      | "open_time"
      | "close_time"
      | "open_price"
      | "close_price"
      | "ticket_number"
      | "account_currency"
    >
  > = [
    { ticket: "SMP-101", symbol: "XAUUSD", direction: "BUY", lots: 0.4, openTime: iso(552), closeTime: iso(549), openPrice: 2618.0, closePrice: 2631.5, stopLoss: 2611.0, takeProfit: 2632.0, pnl: 540, commission: -2.8, swap: 0, tag: "London Sweep", notes: "Swept Asian low at 07:30 UTC; honored hard SL." },
    { ticket: "SMP-102", symbol: "EURUSD", direction: "SELL", lots: 0.8, openTime: iso(528), closeTime: iso(525), openPrice: 1.091, closePrice: 1.0865, stopLoss: 1.0935, takeProfit: 1.086, pnl: 360, commission: -5.6, swap: 0, tag: "NY ORB", notes: "Clean NY opening range breakdown." },
    { ticket: "SMP-103", symbol: "GBPUSD", direction: "BUY", lots: 0.6, openTime: iso(504), closeTime: iso(502), openPrice: 1.264, closePrice: 1.2615, stopLoss: 1.2615, takeProfit: 1.270, pnl: -150, commission: -4.2, swap: 0, tag: "London Sweep", notes: "Planned -1R stop on BoE headline." },
    { ticket: "SMP-104", symbol: "BTCUSDT", direction: "BUY", lots: 0.2, openTime: iso(480), closeTime: iso(475), openPrice: 89400, closePrice: 91600, stopLoss: 88400, takeProfit: 91800, pnl: 440, commission: -8.0, swap: -1.5, tag: "BTC Funding Squeeze", notes: "Negative funding squeeze at US cash open." },
    { ticket: "SMP-105", symbol: "NAS100", direction: "SELL", lots: 0.3, openTime: iso(454), closeTime: iso(451), openPrice: 20780, closePrice: 20640, stopLoss: 20850, takeProfit: 20630, pnl: 420, commission: -3.0, swap: 0, tag: "NY ORB", notes: "Failed EQH sweep into NY Overlap." },
    { ticket: "SMP-106", symbol: "XAUUSD", direction: "BUY", lots: 0.5, openTime: iso(430), closeTime: iso(427), openPrice: 2634.0, closePrice: 2628.0, stopLoss: 2628.0, takeProfit: 2648.0, pnl: -300, commission: -3.5, swap: 0, tag: "HTF FVG Reclaim", notes: "Stopped cleanly; respected invalidation." },
    { ticket: "SMP-107", symbol: "USDJPY", direction: "BUY", lots: 0.7, openTime: iso(406), closeTime: iso(402), openPrice: 153.2, closePrice: 153.95, stopLoss: 152.85, takeProfit: 154.0, pnl: 341, commission: -4.9, swap: 0, tag: "NY ORB", notes: "US10Y yield breakout continuation." },
    { ticket: "SMP-108", symbol: "EURUSD", direction: "BUY", lots: 0.9, openTime: iso(382), closeTime: iso(379), openPrice: 1.084, closePrice: 1.0888, stopLoss: 1.0818, takeProfit: 1.089, pnl: 432, commission: -6.3, swap: 0, tag: "London Sweep", notes: "Frankfurt open liquidity grab." },
    { ticket: "SMP-109", symbol: "US30", direction: "SELL", lots: 0.25, openTime: iso(358), closeTime: iso(356), openPrice: 43820, closePrice: 43940, stopLoss: 43940, takeProfit: 43580, pnl: -300, commission: -2.5, swap: 0, tag: "NY ORB", notes: "Choppy pre-FOMC range; took -1R." },
    { ticket: "SMP-110", symbol: "XAUUSD", direction: "BUY", lots: 0.55, openTime: iso(310), closeTime: iso(306), openPrice: 2642.0, closePrice: 2657.0, stopLoss: 2635.0, takeProfit: 2658.0, pnl: 825, commission: -3.9, swap: 0, tag: "HTF FVG Reclaim", notes: "H4 Discount FVG reclaim during NY Overlap." },
    { ticket: "SMP-111", symbol: "NVDA", direction: "BUY", lots: 15, openTime: iso(286), closeTime: iso(282), openPrice: 136.4, closePrice: 139.8, stopLoss: 134.8, takeProfit: 140.0, pnl: 510, commission: -3.0, swap: 0, tag: "NY ORB", notes: "Semiconductor relative strength breakout." },
    { ticket: "SMP-112", symbol: "GBPUSD", direction: "SELL", lots: 0.7, openTime: iso(262), closeTime: iso(259), openPrice: 1.271, closePrice: 1.2662, stopLoss: 1.2735, takeProfit: 1.266, pnl: 336, commission: -4.9, swap: 0, tag: "London Sweep", notes: "Clean London Open reversal." },
    { ticket: "SMP-113", symbol: "BTCUSDT", direction: "SELL", lots: 0.2, openTime: iso(238), closeTime: iso(235), openPrice: 93200, closePrice: 94100, stopLoss: 94100, takeProfit: 91200, pnl: -180, commission: -8.0, swap: 0, tag: "BTC Funding Squeeze", notes: "Shorted into spot bid; -1R exit." },
    { ticket: "SMP-114", symbol: "XAUUSD", direction: "BUY", lots: 0.6, openTime: iso(190), closeTime: iso(186), openPrice: 2648.0, closePrice: 2663.5, stopLoss: 2640.5, takeProfit: 2665.0, pnl: 930, commission: -4.2, swap: 0, tag: "London Sweep", notes: "A+ Asian low sweep + displacement." },
    { ticket: "SMP-115", symbol: "EURUSD", direction: "SELL", lots: 1.0, openTime: iso(166), closeTime: iso(163), openPrice: 1.089, closePrice: 1.0842, stopLoss: 1.0915, takeProfit: 1.084, pnl: 480, commission: -7.0, swap: 0, tag: "NY ORB", notes: "Post-CPI USD repricing below 15m ORB." },
    { ticket: "SMP-116", symbol: "USDJPY", direction: "BUY", lots: 0.6, openTime: iso(142), closeTime: iso(140), openPrice: 154.1, closePrice: 153.75, stopLoss: 153.75, takeProfit: 154.9, pnl: -136, commission: -4.2, swap: 0, tag: "NY ORB", notes: "Planned -1R invalidation on yields dip." },
    { ticket: "SMP-117", symbol: "NAS100", direction: "BUY", lots: 0.35, openTime: iso(94), closeTime: iso(90), openPrice: 20810, closePrice: 20960, stopLoss: 20740, takeProfit: 20970, pnl: 525, commission: -3.5, swap: 0, tag: "HTF FVG Reclaim", notes: "NY cash open FVG continuation." },
    { ticket: "SMP-118", symbol: "XAUUSD", direction: "BUY", lots: 1.2, openTime: iso(70), closeTime: iso(69), openPrice: 2672.0, closePrice: 2666.5, stopLoss: undefined, takeProfit: 2690.0, pnl: -660, commission: -8.4, swap: 0, tag: "Revenge Recovery", notes: "Escalated size without Stop-Loss — flagged by Risk Guard." },
    { ticket: "SMP-119", symbol: "GBPUSD", direction: "BUY", lots: 0.75, openTime: iso(46), closeTime: iso(43), openPrice: 1.265, closePrice: 1.2708, stopLoss: 1.2625, takeProfit: 1.271, pnl: 435, commission: -5.3, swap: 0, tag: "London Sweep", notes: "Returned to 0.5% risk after cooldown." },
    { ticket: "SMP-120", symbol: "XAUUSD", direction: "BUY", lots: 0.5, openTime: iso(22), closeTime: iso(19), openPrice: 2660.0, closePrice: 2672.0, stopLoss: 2653.0, takeProfit: 2673.0, pnl: 600, commission: -3.5, swap: 0, tag: "HTF FVG Reclaim", notes: "Disciplined A+ execution; trailed to target." },
  ];

  return rows.map((row, idx) => ({
    ...row,
    id: `sample-${idx + 1}`,
    account_id: "sample-desk",
    user_id: "sample-user",
    ticket_number: row.ticket || `SMP-${101 + idx}`,
    open_time: row.openTime,
    close_time: row.closeTime,
    open_price: row.openPrice,
    close_price: row.closePrice,
    account_currency: "USD",
  }));
}
