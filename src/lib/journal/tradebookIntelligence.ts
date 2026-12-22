/**
 * IFX Tradebook Intelligence — Deterministic, Read-Only Analytical Helpers
 * Always reports sample size, confidence adequacy, and limitations.
 * Never fabricates psychological conclusions or mutates customer records.
 */

import type { TradeExecution } from "../forexMath";
import type { TradeInterrogation } from "../../utils/tradebookDiagnostics";
import { classifyUtcSession, getTradeKey } from "../../utils/tradebookDiagnostics";

export type SampleConfidence = "LOW" | "MODERATE" | "OK";

export interface IntelligenceDisclosure {
  sampleSize: number;
  minRecommendedSample: number;
  confidence: SampleConfidence;
  disclosure: string;
}

export interface SetupStatBucket {
  setupTag: string;
  count: number;
  wins: number;
  winRatePct: number;
  netPnL: number;
  expectancy: number;
}

export interface CalendarWindowEvent {
  id?: string;
  title?: string;
  currency?: string;
  impact?: string;
  scheduled_at: string;
}

function getNet(trade: TradeExecution): number {
  // Matches MT5 signed convention used in forexMath.ts and tradebookDiagnostics.ts (commissions are negative)
  return Number(trade.pnl || 0) + Number(trade.commission || 0) + Number(trade.swap || 0);
}

function getConfidence(sampleSize: number, minRecommended: number): SampleConfidence {
  if (sampleSize < minRecommended) return "LOW";
  if (sampleSize < minRecommended * 3) return "MODERATE";
  return "OK";
}

function buildBucket(key: string, trades: TradeExecution[]): SetupStatBucket {
  const count = trades.length;
  const nets = trades.map(getNet);
  const wins = nets.filter((n) => n > 0).length;
  const netPnL = Number(nets.reduce((s, n) => s + n, 0).toFixed(2));
  return {
    setupTag: key,
    count,
    wins,
    winRatePct: count > 0 ? Number(((wins / count) * 100).toFixed(1)) : 0,
    netPnL,
    expectancy: count > 0 ? Number((netPnL / count).toFixed(2)) : 0,
  };
}

/**
 * Identifies the weakest setup tag strictly from recorded interrogations and trades.
 */
export function findWorstSetup(
  trades: TradeExecution[],
  interrogations: Record<string, Partial<TradeInterrogation>> = {},
  minTrades = 3
): IntelligenceDisclosure & { buckets: SetupStatBucket[]; worst: SetupStatBucket | null } {
  const groups = new Map<string, TradeExecution[]>();
  trades.forEach((t, idx) => {
    const key = getTradeKey(t, idx);
    const rawTag = interrogations[key]?.setupTag || "UNCLASSIFIED";
    const tag = String(rawTag).trim().toUpperCase() || "UNCLASSIFIED";
    const arr = groups.get(tag) || [];
    arr.push(t);
    groups.set(tag, arr);
  });

  const buckets = Array.from(groups.entries())
    .map(([tag, arr]) => buildBucket(tag, arr))
    .sort((a, b) => a.netPnL - b.netPnL);

  const qualifying = buckets.filter((b) => b.count >= minTrades);
  const worst = qualifying.length > 0 ? qualifying[0] : null;
  const confidence = getConfidence(trades.length, minTrades * 2);

  return {
    sampleSize: trades.length,
    minRecommendedSample: minTrades * 2,
    confidence,
    disclosure: worst
      ? `Based on ${trades.length} logged trades (${qualifying.length} setup groups with >=${minTrades} trades). Descriptive only; not predictive.`
      : `Insufficient setup sample: no setup group has at least ${minTrades} logged trades yet.`,
    buckets,
    worst,
  };
}

/**
 * Compares London Open (07-12 UTC) vs New York PM (16-21 UTC), keeping
 * LDN-NY Overlap (12-16 UTC) strictly separate so trades are never double-counted.
 */
export function compareLondonVsNy(trades: TradeExecution[]): IntelligenceDisclosure & {
  london: SetupStatBucket;
  newYork: SetupStatBucket;
  overlap: SetupStatBucket;
  netPnlDeltaLondonMinusNy: number;
} {
  const londonTrades: TradeExecution[] = [];
  const nyTrades: TradeExecution[] = [];
  const overlapTrades: TradeExecution[] = [];

  for (const t of trades) {
    const session = classifyUtcSession(t.openTime || t.closeTime);
    if (session.startsWith("London Open")) londonTrades.push(t);
    else if (session.startsWith("New York PM")) nyTrades.push(t);
    else if (session.startsWith("LDN-NY Overlap")) overlapTrades.push(t);
  }

  const london = buildBucket("London Open (07-12 UTC)", londonTrades);
  const newYork = buildBucket("New York PM (16-21 UTC)", nyTrades);
  const overlap = buildBucket("LDN-NY Overlap (12-16 UTC)", overlapTrades);
  const combined = london.count + newYork.count;
  const minRecommended = 10;

  return {
    sampleSize: combined,
    minRecommendedSample: minRecommended,
    confidence: getConfidence(combined, minRecommended),
    disclosure: `Compares ${london.count} London Open vs ${newYork.count} New York PM trades. ${overlap.count} LDN-NY Overlap trades are reported separately and excluded from the delta.`,
    london,
    newYork,
    overlap,
    netPnlDeltaLondonMinusNy: Number((london.netPnL - newYork.netPnL).toFixed(2)),
  };
}

/**
 * Measures position-size behavior immediately following a losing trade.
 */
export function measurePostLossSizingBias(trades: TradeExecution[]): IntelligenceDisclosure & {
  postLossTrades: number;
  escalatedCount: number;
  sameOrReducedCount: number;
  quickReentryCount: number;
  avgPostLossLotRatio: number | null;
  escalatedNetPnL: number;
  sameOrReducedNetPnL: number;
} {
  const sorted = [...trades].sort(
    (a, b) => Date.parse(a.openTime || a.closeTime) - Date.parse(b.openTime || b.closeTime)
  );
  const ratios: number[] = [];
  let escalatedCount = 0;
  let sameOrReducedCount = 0;
  let quickReentryCount = 0;
  let escalatedNetPnL = 0;
  let sameOrReducedNetPnL = 0;

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (getNet(prev) >= 0) continue;

    const prevLots = Number(prev.lots || 0);
    const currLots = Number(curr.lots || 0);
    const net = getNet(curr);
    const prevCloseMs = Date.parse(prev.closeTime || prev.openTime);
    const currOpenMs = Date.parse(curr.openTime || curr.closeTime);
    if (Number.isFinite(prevCloseMs) && Number.isFinite(currOpenMs) && currOpenMs - prevCloseMs <= 20 * 60 * 1000 && currOpenMs >= prevCloseMs) {
      quickReentryCount += 1;
    }

    if (prevLots > 0 && currLots > 0) {
      const ratio = currLots / prevLots;
      ratios.push(ratio);
      if (ratio >= 1.25) {
        escalatedCount += 1;
        escalatedNetPnL += net;
      } else {
        sameOrReducedCount += 1;
        sameOrReducedNetPnL += net;
      }
    }
  }

  const postLossTrades = ratios.length;
  const avgRatio =
    postLossTrades > 0 ? Number((ratios.reduce((s, r) => s + r, 0) / postLossTrades).toFixed(2)) : null;
  const minRecommended = 8;

  return {
    sampleSize: postLossTrades,
    minRecommendedSample: minRecommended,
    confidence: getConfidence(postLossTrades, minRecommended),
    disclosure:
      postLossTrades === 0
        ? "No valid consecutive post-loss trades with positive lot sizes found."
        : `Observed ${postLossTrades} trades immediately following a net loss (escalation threshold >=1.25x prior lots; quick re-entry <=20m). Descriptive sizing metric only.`,
    postLossTrades,
    escalatedCount,
    sameOrReducedCount,
    quickReentryCount,
    avgPostLossLotRatio: avgRatio,
    escalatedNetPnL: Number(escalatedNetPnL.toFixed(2)),
    sameOrReducedNetPnL: Number(sameOrReducedNetPnL.toFixed(2)),
  };
}

/**
 * Tags trades opened within a configured window around high/extreme-impact calendar releases.
 */
export function computeEventWindowStats(
  trades: TradeExecution[],
  calendarEvents: CalendarWindowEvent[],
  windowMins: { before: number; after: number } = { before: 15, after: 30 }
): IntelligenceDisclosure & {
  inWindow: SetupStatBucket;
  outsideWindow: SetupStatBucket;
  matchedEventCount: number;
} {
  const highEvents = calendarEvents
    .filter((ev) => {
      const impact = String(ev.impact || "").toLowerCase();
      const cur = String(ev.currency || "").trim().toUpperCase();
      return (
        (impact === "high" || impact === "extreme") &&
        /^[A-Z]{3}$/.test(cur) &&
        Number.isFinite(Date.parse(ev.scheduled_at))
      );
    })
    .map((ev) => ({
      timeMs: Date.parse(ev.scheduled_at),
      currency: String(ev.currency).trim().toUpperCase(),
    }));

  if (highEvents.length === 0) {
    return {
      sampleSize: 0,
      minRecommendedSample: 5,
      confidence: "LOW",
      disclosure: "INSUFFICIENT_EVENTS: No timestamped high-impact economic releases supplied for window attribution.",
      inWindow: buildBucket("Within Event Window", []),
      outsideWindow: buildBucket("Outside Event Window", trades),
      matchedEventCount: 0,
    };
  }

  const beforeMs = Math.max(0, windowMins.before) * 60 * 1000;
  const afterMs = Math.max(0, windowMins.after) * 60 * 1000;
  const inTrades: TradeExecution[] = [];
  const outTrades: TradeExecution[] = [];

  for (const t of trades) {
    const openMs = Date.parse(t.openTime || t.closeTime);
    const sym = String(t.symbol || "").toUpperCase();
    const matched =
      Number.isFinite(openMs) &&
      highEvents.some((ev) => {
        const withinTime = openMs >= ev.timeMs - beforeMs && openMs <= ev.timeMs + afterMs;
        if (!withinTime) return false;
        return sym.includes(ev.currency);
      });
    if (matched) inTrades.push(t);
    else outTrades.push(t);
  }

  return {
    sampleSize: inTrades.length,
    minRecommendedSample: 5,
    confidence: getConfidence(inTrades.length, 5),
    disclosure: `Checked ${trades.length} trades against ${highEvents.length} high-impact releases (-${windowMins.before}m / +${windowMins.after}m, currency-matched).`,
    inWindow: buildBucket("Within Event Window", inTrades),
    outsideWindow: buildBucket("Outside Event Window", outTrades),
    matchedEventCount: highEvents.length,
  };
}
