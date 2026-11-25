/**
 * IFXTrades Institutional Tradebook Diagnostics Engine ($10 Pro Web App)
 * Deterministic behavioral forensics:
 *  1. Pre-Session & Calendar Bad-Day Pre-Warnings
 *  2. Anti-Overtrading & Revenge-Sizing Circuit Breaker
 *  3. Trading Fixture Matrix (Weekday, Session, Symbol, Macro Days)
 *  4. Quantified Mistake Cost Attribution & Counterfactual Edge
 *  5. Per-Trade Interrogation Rubric ("Ask Every Trade")
 */

import type { TradeExecution } from "../lib/forexMath";

export interface DeskRulesConfig {
  startingBalance: number;
  maxTradesPerDay: number;
  maxConsecutiveLosses: number;
  maxDailyLossPct: number;
  lossCooldownMinutes: number;
  maxRiskPerTradePct: number;
}

export const DEFAULT_DESK_RULES: DeskRulesConfig = {
  startingBalance: 10000,
  maxTradesPerDay: 3,
  maxConsecutiveLosses: 2,
  maxDailyLossPct: 2.5,
  lossCooldownMinutes: 45,
  maxRiskPerTradePct: 1.0,
};

export interface CalendarReleaseInput {
  id: string;
  title: string;
  currency: string;
  impact: string;
  scheduled_at: string;
}

export type FollowedPlanOption = "A_PLUS" | "MARGINAL" | "IMPULSE";
export type StopDisciplineOption = "HONORED" | "WIDENED" | "REMOVED" | "NO_SL";
export type EmotionOption = "CALM" | "FOMO" | "REVENGE" | "HESITANT" | "OVERCONFIDENT";
export type ExitQualityOption = "TARGET_HIT" | "STOP_HIT" | "CUT_EARLY_FEAR" | "PANIC";

export interface TradeInterrogation {
  tradeKey: string;
  setupTag: string;
  followedPlan: FollowedPlanOption;
  stopDiscipline: StopDisciplineOption;
  emotion: EmotionOption;
  exitQuality: ExitQualityOption;
  lessonNote: string;
  disciplineScore: number;
  updatedAt: string;
}

export interface PreWarningAlert {
  id: string;
  severity: "LOCKOUT" | "PRE_WARNING" | "CAUTION" | "CLEAR";
  title: string;
  detail: string;
  actionDirective: string;
}

export interface FixtureBucketStat {
  key: string;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netPnl: number;
  profitFactor: number;
  expectancy: number;
  avgHoldMinutes: number;
  status: "EDGE" | "NEUTRAL" | "LEAK";
}

export interface MistakeAttributionItem {
  category: string;
  label: string;
  count: number;
  netImpactUsd: number;
  explanation: string;
}

export interface TradebookDiagnosticsResult {
  preWarnings: PreWarningAlert[];
  circuitBreaker: {
    isLockedOut: boolean;
    lockoutReasons: string[];
    tradesTodayCount: number;
    remainingTradesToday: number;
    todayPnlUsd: number;
    todayLossPct: number;
    trailingLossStreak: number;
    minutesSinceLastLoss: number | null;
    cooldownRemainingMinutes: number;
  };
  fixtures: {
    byWeekday: FixtureBucketStat[];
    bySession: FixtureBucketStat[];
    bySymbol: FixtureBucketStat[];
    weakestFixture: FixtureBucketStat | null;
    strongestFixture: FixtureBucketStat | null;
  };
  mistakes: MistakeAttributionItem[];
  actualNetPnl: number;
  totalLeakUsd: number;
  counterfactualCleanPnl: number;
  interrogationSummary: {
    totalTrades: number;
    interrogatedCount: number;
    unreviewedCount: number;
    avgDisciplineScore: number;
  };
}

export function getTradeKey(trade: TradeExecution, idx = 0): string {
  return String(trade.id || trade.ticket || `${trade.symbol}-${trade.openTime}-${idx}`);
}

export function classifyUtcSession(isoDate: string): string {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "Unclassified";
  const hour = dt.getUTCHours();
  if (hour >= 0 && hour < 7) return "Asia / Tokyo (00-07 UTC)";
  if (hour >= 7 && hour < 12) return "London Open (07-12 UTC)";
  if (hour >= 12 && hour < 16) return "LDN-NY Overlap (12-16 UTC)";
  if (hour >= 16 && hour < 21) return "New York PM (16-21 UTC)";
  return "Rollover / Late (21-00 UTC)";
}

export function classifyWeekday(isoDate: string): string {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "Unknown";
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dt.getUTCDay()];
}

export function scoreInterrogation(input: Omit<TradeInterrogation, "disciplineScore" | "updatedAt">): number {
  let score = 100;
  if (input.followedPlan === "MARGINAL") score -= 18;
  if (input.followedPlan === "IMPULSE") score -= 42;
  if (input.stopDiscipline === "WIDENED") score -= 25;
  if (input.stopDiscipline === "REMOVED" || input.stopDiscipline === "NO_SL") score -= 40;
  if (input.emotion === "FOMO") score -= 22;
  if (input.emotion === "REVENGE") score -= 35;
  if (input.emotion === "OVERCONFIDENT") score -= 15;
  if (input.emotion === "HESITANT") score -= 10;
  if (input.exitQuality === "CUT_EARLY_FEAR") score -= 12;
  if (input.exitQuality === "PANIC") score -= 25;
  return Math.max(0, Math.min(100, score));
}

function buildBucketStats(map: Map<string, TradeExecution[]>): FixtureBucketStat[] {
  const stats: FixtureBucketStat[] = [];
  for (const [key, list] of map.entries()) {
    let wins = 0;
    let losses = 0;
    let grossWin = 0;
    let grossLoss = 0;
    let netPnl = 0;
    let holdMinutesTotal = 0;
    let holdCount = 0;

    for (const t of list) {
      const net = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
      netPnl += net;
      if (net > 0) {
        wins++;
        grossWin += net;
      } else if (net < 0) {
        losses++;
        grossLoss += Math.abs(net);
      }

      const openMs = new Date(t.openTime).getTime();
      const closeMs = new Date(t.closeTime).getTime();
      if (!Number.isNaN(openMs) && !Number.isNaN(closeMs) && closeMs >= openMs) {
        holdMinutesTotal += (closeMs - openMs) / 60000;
        holdCount++;
      }
    }

    const count = list.length;
    const winRatePct = count > 0 ? (wins / count) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 9.9 : 0;
    const expectancy = count > 0 ? netPnl / count : 0;
    const avgHoldMinutes = holdCount > 0 ? holdMinutesTotal / holdCount : 0;

    let status: "EDGE" | "NEUTRAL" | "LEAK" = "NEUTRAL";
    if (count >= 2 && netPnl > 0 && profitFactor >= 1.25) status = "EDGE";
    else if (netPnl < 0 && (winRatePct < 45 || profitFactor < 0.9)) status = "LEAK";

    stats.push({
      key,
      label: key,
      trades: count,
      wins,
      losses,
      winRatePct,
      netPnl,
      profitFactor,
      expectancy,
      avgHoldMinutes,
      status,
    });
  }
  return stats.sort((a, b) => a.netPnl - b.netPnl);
}

export function analyzeTradebookDiagnostics(options: {
  trades: TradeExecution[];
  calendarEvents?: CalendarReleaseInput[];
  interrogations?: Record<string, TradeInterrogation>;
  rules?: Partial<DeskRulesConfig>;
  now?: Date;
}): TradebookDiagnosticsResult {
  const now = options.now || new Date();
  const rules: DeskRulesConfig = { ...DEFAULT_DESK_RULES, ...(options.rules || {}) };
  const interrogations = options.interrogations || {};
  const calendarEvents = options.calendarEvents || [];

  const ordered = [...options.trades].sort((a, b) =>
    (a.closeTime || a.openTime).localeCompare(b.closeTime || b.openTime)
  );

  // 1. Group Fixtures
  const weekdayMap = new Map<string, TradeExecution[]>();
  const sessionMap = new Map<string, TradeExecution[]>();
  const symbolMap = new Map<string, TradeExecution[]>();

  let actualNetPnl = 0;

  for (const t of ordered) {
    const net = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
    actualNetPnl += net;

    const wd = classifyWeekday(t.openTime || t.closeTime);
    const sess = classifyUtcSession(t.openTime || t.closeTime);
    const sym = String(t.symbol || "UNKNOWN").toUpperCase();

    weekdayMap.set(wd, [...(weekdayMap.get(wd) || []), t]);
    sessionMap.set(sess, [...(sessionMap.get(sess) || []), t]);
    symbolMap.set(sym, [...(symbolMap.get(sym) || []), t]);
  }

  const byWeekday = buildBucketStats(weekdayMap);
  const bySession = buildBucketStats(sessionMap);
  const bySymbol = buildBucketStats(symbolMap);

  const allFixtures = [...byWeekday, ...bySession, ...bySymbol];
  const weakestFixture = allFixtures.find((f) => f.netPnl < 0) || null;
  const strongestFixture =
    [...allFixtures].sort((a, b) => b.netPnl - a.netPnl).find((f) => f.netPnl > 0) || null;

  // 2. Mistake Attribution
  let revengeCount = 0;
  let revengeImpact = 0;
  let overtradeCount = 0;
  let overtradeImpact = 0;
  let noSlCount = 0;
  let noSlImpact = 0;
  let impulseInterrogatedCount = 0;
  let impulseInterrogatedImpact = 0;

  const dailyTradeCounter = new Map<string, number>();

  for (let i = 0; i < ordered.length; i++) {
    const t = ordered[i];
    const net = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
    const prev = i > 0 ? ordered[i - 1] : null;
    const prevNet = prev
      ? (Number(prev.pnl) || 0) + (Number(prev.commission) || 0) + (Number(prev.swap) || 0)
      : 0;

    // Day counter
    const dayKey = String(t.openTime || t.closeTime).slice(0, 10);
    const nextDayCount = (dailyTradeCounter.get(dayKey) || 0) + 1;
    dailyTradeCounter.set(dayKey, nextDayCount);

    if (nextDayCount > rules.maxTradesPerDay) {
      overtradeCount++;
      if (net < 0) overtradeImpact += Math.abs(net);
    }

    // Revenge check: entered within 20 mins after loss OR increased lots > 1.35x after loss
    if (prev && prevNet < 0) {
      const prevCloseMs = new Date(prev.closeTime || prev.openTime).getTime();
      const currOpenMs = new Date(t.openTime || t.closeTime).getTime();
      const minsBetween = (currOpenMs - prevCloseMs) / 60000;
      const lotRatio = (Number(prev.lots) || 0) > 0 ? (Number(t.lots) || 0) / Number(prev.lots) : 1;
      if ((minsBetween >= 0 && minsBetween <= 20) || lotRatio >= 1.35) {
        revengeCount++;
        if (net < 0) revengeImpact += Math.abs(net);
      }
    }

    // Missing stop loss
    const sl = Number(t.stopLoss ?? (t as any).stop_loss ?? 0);
    if (!Number.isFinite(sl) || sl <= 0) {
      noSlCount++;
      if (net < 0) noSlImpact += Math.abs(net);
    }

    // Post-trade interrogation tag mistakes
    const key = getTradeKey(t, i);
    const inter = interrogations[key];
    if (
      inter &&
      (inter.followedPlan === "IMPULSE" ||
        inter.emotion === "FOMO" ||
        inter.emotion === "REVENGE" ||
        inter.stopDiscipline === "WIDENED" ||
        inter.stopDiscipline === "REMOVED")
    ) {
      impulseInterrogatedCount++;
      if (net < 0) impulseInterrogatedImpact += Math.abs(net);
    }
  }

  const mistakes: MistakeAttributionItem[] = [
    {
      category: "REVENGE_EXECUTION",
      label: "Revenge Entries & Post-Loss Size Escalation",
      count: revengeCount,
      netImpactUsd: Number(revengeImpact.toFixed(2)),
      explanation: "Trades opened within 20 mins of a loss or with >=1.35x lot escalation.",
    },
    {
      category: "OVERTRADING_QUOTA",
      label: `Overtrading Beyond ${rules.maxTradesPerDay} Trades/Day`,
      count: overtradeCount,
      netImpactUsd: Number(overtradeImpact.toFixed(2)),
      explanation: `Additional low-conviction executions placed after breaching your ${rules.maxTradesPerDay}-trade daily limit.`,
    },
    {
      category: "MISSING_STOP_LOSS",
      label: "Uncapped Exposure (No Stop-Loss)",
      count: noSlCount,
      netImpactUsd: Number(noSlImpact.toFixed(2)),
      explanation: "Positions entered or held without a hard protective stop level.",
    },
    {
      category: "PROCESS_VIOLATIONS",
      label: "Logged FOMO / Widened-Stop Interrogation Flags",
      count: impulseInterrogatedCount,
      netImpactUsd: Number(impulseInterrogatedImpact.toFixed(2)),
      explanation: "Self-audited plan breaks reported in post-trade interrogation reviews.",
    },
  ];

  // Avoid double counting overlapping categories roughly in totalLeak estimate by using max of rule flags per trade
  let uniqueLeakTotal = 0;
  const leakDaySeen = new Map<string, number>();
  ordered.forEach((t, idx) => {
    const net = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
    if (net >= 0) return;
    const dayKey = String(t.openTime || t.closeTime).slice(0, 10);
    const c = (leakDaySeen.get(dayKey) || 0) + 1;
    leakDaySeen.set(dayKey, c);
    const sl = Number(t.stopLoss ?? (t as any).stop_loss ?? 0);
    const prev = idx > 0 ? ordered[idx - 1] : null;
    const prevNet = prev ? (Number(prev.pnl) || 0) + (Number(prev.commission) || 0) + (Number(prev.swap) || 0) : 0;
    const mins = prev ? (new Date(t.openTime).getTime() - new Date(prev.closeTime).getTime()) / 60000 : 999;
    const lotRatio = prev && prev.lots > 0 ? t.lots / prev.lots : 1;
    const key = getTradeKey(t, idx);
    const inter = interrogations[key];

    const isLeakTrade =
      c > rules.maxTradesPerDay ||
      !Number.isFinite(sl) ||
      sl <= 0 ||
      (prevNet < 0 && ((mins >= 0 && mins <= 20) || lotRatio >= 1.35)) ||
      Boolean(
        inter &&
          (inter.followedPlan === "IMPULSE" || inter.emotion === "FOMO" || inter.emotion === "REVENGE")
      );

    if (isLeakTrade) uniqueLeakTotal += Math.abs(net);
  });

  // 3. Intraday Circuit Breaker & Bad-Day Pre-Warnings
  const todayUtcDate = now.toISOString().slice(0, 10);
  const todaysTrades = ordered.filter(
    (t) => String(t.closeTime || t.openTime).slice(0, 10) === todayUtcDate
  );

  const todayPnlUsd = todaysTrades.reduce(
    (sum, t) => sum + (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0),
    0
  );
  const todayLossPct = todayPnlUsd < 0 ? (Math.abs(todayPnlUsd) / rules.startingBalance) * 100 : 0;

  let trailingLossStreak = 0;
  let lastLossMs: number | null = null;
  for (let i = ordered.length - 1; i >= 0; i--) {
    const net = (Number(ordered[i].pnl) || 0) + (Number(ordered[i].commission) || 0) + (Number(ordered[i].swap) || 0);
    if (net < 0) {
      trailingLossStreak++;
      if (lastLossMs === null) {
        const ms = new Date(ordered[i].closeTime || ordered[i].openTime).getTime();
        if (!Number.isNaN(ms)) lastLossMs = ms;
      }
    } else if (net > 0) {
      break;
    }
  }

  const minutesSinceLastLoss =
    lastLossMs !== null ? Math.max(0, Math.round((now.getTime() - lastLossMs) / 60000)) : null;
  const cooldownRemainingMinutes =
    trailingLossStreak >= 1 && minutesSinceLastLoss !== null && minutesSinceLastLoss < rules.lossCooldownMinutes
      ? rules.lossCooldownMinutes - minutesSinceLastLoss
      : 0;

  const lockoutReasons: string[] = [];
  if (todaysTrades.length >= rules.maxTradesPerDay) {
    lockoutReasons.push(
      `Daily execution quota reached (${todaysTrades.length}/${rules.maxTradesPerDay} trades). Stand aside until next session.`
    );
  }
  if (trailingLossStreak >= rules.maxConsecutiveLosses && cooldownRemainingMinutes > 0) {
    lockoutReasons.push(
      `Tilt Circuit Breaker: ${trailingLossStreak} consecutive losses. Cooldown active (${cooldownRemainingMinutes}m remaining).`
    );
  }
  if (todayLossPct >= rules.maxDailyLossPct) {
    lockoutReasons.push(
      `Daily drawdown cap hit (-${todayLossPct.toFixed(2)}% vs -${rules.maxDailyLossPct.toFixed(1)}% limit).`
    );
  }

  const preWarnings: PreWarningAlert[] = [];

  if (lockoutReasons.length > 0) {
    preWarnings.push({
      id: "circuit-lockout",
      severity: "LOCKOUT",
      title: "OVERTRADING CIRCUIT BREAKER ENGAGED",
      detail: lockoutReasons.join(" "),
      actionDirective: "Do not open new MT5/manual positions until lockout clears.",
    });
  }

  // Economic calendar imminent high-impact warning
  const imminentHighMacro = calendarEvents.filter((ev) => {
    const imp = String(ev.impact || "").toLowerCase();
    if (imp !== "high" && imp !== "extreme") return false;
    const diffMins = (new Date(ev.scheduled_at).getTime() - now.getTime()) / 60000;
    return diffMins >= -45 && diffMins <= 120;
  });

  if (imminentHighMacro.length > 0) {
    const nextMacro = imminentHighMacro[0];
    const diffMins = Math.round((new Date(nextMacro.scheduled_at).getTime() - now.getTime()) / 60000);
    preWarnings.push({
      id: `macro-${nextMacro.id}`,
      severity: "PRE_WARNING",
      title: `HIGH-VOLATILITY FIXTURE: ${nextMacro.currency} ${nextMacro.title}`,
      detail:
        diffMins >= 0
          ? `Scheduled in ${diffMins} minutes. Liquidity spreads widen sharply inside policy release windows.`
          : `Released ${Math.abs(diffMins)} minutes ago. Expect secondary stop-sweep turbulence.`,
      actionDirective: "Reduce risk sizing by 50% or wait until spreads normalize post-release.",
    });
  }

  // Current weekday/session bad-day historical pre-warning
  const currentWeekday = classifyWeekday(now.toISOString());
  const currentSession = classifyUtcSession(now.toISOString());
  const weakDayMatch = byWeekday.find(
    (w) => w.key === currentWeekday && w.trades >= 2 && w.netPnl < 0
  );
  const weakSessionMatch = bySession.find(
    (s) => s.key === currentSession && s.trades >= 2 && s.netPnl < 0
  );

  if (weakDayMatch) {
    preWarnings.push({
      id: `weak-day-${currentWeekday}`,
      severity: "PRE_WARNING",
      title: `BAD FIXTURE PRE-WARNING: Historical Weakness on ${currentWeekday}`,
      detail: `Your historical win rate on ${currentWeekday}s is ${weakDayMatch.winRatePct.toFixed(0)}% across ${weakDayMatch.trades} trades ($${weakDayMatch.netPnl.toFixed(0)} net).`,
      actionDirective: `Restrict ${currentWeekday} execution strictly to A+ setups only.`,
    });
  }

  if (weakSessionMatch) {
    preWarnings.push({
      id: `weak-sess-${currentSession}`,
      severity: "CAUTION",
      title: `SESSION FIXTURE CAUTION: ${currentSession}`,
      detail: `Recorded ${weakSessionMatch.winRatePct.toFixed(0)}% win rate and $${weakSessionMatch.netPnl.toFixed(0)} P&L during this session window.`,
      actionDirective: "Avoid forced setups outside your highest-expectancy session.",
    });
  }

  if (preWarnings.length === 0) {
    preWarnings.push({
      id: "clear-state",
      severity: "CLEAR",
      title: "DESK RISK CLEARANCE NOMINAL",
      detail: `0 overtrade breaches today (${todaysTrades.length}/${rules.maxTradesPerDay} used), zero imminent high-impact macro collision.`,
      actionDirective: `Proceed only on documented playbook rules (<= ${rules.maxRiskPerTradePct}% risk per ticket).`,
    });
  }

  // 4. Interrogation Coverage Summary
  let interrogatedCount = 0;
  let scoreTotal = 0;
  ordered.forEach((t, idx) => {
    const key = getTradeKey(t, idx);
    const inter = interrogations[key];
    if (inter) {
      interrogatedCount++;
      scoreTotal += inter.disciplineScore;
    }
  });

  return {
    preWarnings,
    circuitBreaker: {
      isLockedOut: lockoutReasons.length > 0,
      lockoutReasons,
      tradesTodayCount: todaysTrades.length,
      remainingTradesToday: Math.max(0, rules.maxTradesPerDay - todaysTrades.length),
      todayPnlUsd: Number(todayPnlUsd.toFixed(2)),
      todayLossPct: Number(todayLossPct.toFixed(2)),
      trailingLossStreak,
      minutesSinceLastLoss,
      cooldownRemainingMinutes,
    },
    fixtures: {
      byWeekday,
      bySession,
      bySymbol,
      weakestFixture,
      strongestFixture,
    },
    mistakes,
    actualNetPnl: Number(actualNetPnl.toFixed(2)),
    totalLeakUsd: Number(uniqueLeakTotal.toFixed(2)),
    counterfactualCleanPnl: Number((actualNetPnl + uniqueLeakTotal).toFixed(2)),
    interrogationSummary: {
      totalTrades: ordered.length,
      interrogatedCount,
      unreviewedCount: Math.max(0, ordered.length - interrogatedCount),
      avgDisciplineScore:
        interrogatedCount > 0 ? Math.round(scoreTotal / interrogatedCount) : 0,
    },
  };
}
