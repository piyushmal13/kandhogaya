import type { TradeExecution } from "../lib/forexMath";

export interface JournalEquityPoint {
  tradeId: string;
  closedAt: string;
  symbol: string;
  pnl: number;
  equity: number;
  peak: number;
  drawdownCurrency: number;
  drawdownPercent: number;
}

export interface JournalAnalytics {
  points: JournalEquityPoint[];
  startingBalance: number;
  finalEquity: number;
  netProfit: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  maxDrawdownCurrency: number;
  maxDrawdownPercent: number;
  totalTrades: number;
}

export interface RDistributionBucket {
  bucket: string;
  count: number;
  netUsd: number;
  isPositive: boolean;
}

export interface PlaybookStat {
  tag: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  profitFactor: number;
  netPnl: number;
  avgR: number;
  totalR: number;
  bestSymbol: string;
  avgHoldMinutes: number;
  grade: "A+" | "B" | "LEAK";
}

export interface AdvancedJournalStats {
  totalR: number;
  avgR: number;
  sqn: number;
  sqnRating: string;
  sharpeRatio: number;
  sortinoRatio: number;
  recoveryFactor: number;
  payoffRatio: number;
  avgWinUsd: number;
  avgLossUsd: number;
  bestTradeUsd: number;
  worstTradeUsd: number;
  maxWinStreak: number;
  maxLossStreak: number;
  avgWinHoldMinutes: number;
  avgLossHoldMinutes: number;
  rDistribution: RDistributionBucket[];
  playbooks: PlaybookStat[];
}

export interface RealMaeMfeOptimizationResult {
  recommendedSlPips: number;
  recommendedTpPips: number;
  baselineExpectancyPips: number;
  optimizedExpectancyPips: number;
  edgeImprovementPct: number;
  scenarios: Array<{
    sl_pips: number;
    tp_pips: number;
    win_rate_pct: number;
    expectancy_pips: number;
  }>;
}

export interface MonteCarloSimulationResult {
  iterations: number;
  horizonTrades: number;
  startingBalance: number;
  probPassPropPct: number;
  probBreachDdPct: number;
  expectedMaxDdPct: number;
  medianFinalEquity: number;
  p5FinalEquity: number;
  p95FinalEquity: number;
  paths: {
    step: number;
    p5: number;
    p25: number;
    p50: number;
    p75: number;
    p95: number;
  }[];
}

export function calculateJournalAnalytics(startingBalance: number, trades: TradeExecution[]): JournalAnalytics {
  if (!Number.isFinite(startingBalance) || startingBalance < 0) {
    throw new Error("Starting balance must be a finite non-negative amount.");
  }
  const ordered = [...trades].sort((a, b) => a.closeTime.localeCompare(b.closeTime));
  let equity = startingBalance;
  let peak = startingBalance;
  let grossWins = 0;
  let grossLosses = 0;
  let wins = 0;
  let maxDrawdownCurrency = 0;
  let maxDrawdownPercent = 0;
  let netProfit = 0;

  const points = ordered.map((trade, index) => {
    const pnl = trade.pnl + (trade.commission ?? 0) + (trade.swap ?? 0);
    if (!Number.isFinite(pnl)) throw new Error(`Trade ${trade.ticket || index + 1} has invalid net P&L.`);
    equity += pnl;
    netProfit += pnl;
    if (pnl > 0) {
      grossWins += pnl;
      wins++;
    } else if (pnl < 0) {
      grossLosses += Math.abs(pnl);
    }
    peak = Math.max(peak, equity);
    const drawdownCurrency = Math.max(0, peak - equity);
    const drawdownPercent = peak > 0 ? (drawdownCurrency / peak) * 100 : 0;
    maxDrawdownCurrency = Math.max(maxDrawdownCurrency, drawdownCurrency);
    maxDrawdownPercent = Math.max(maxDrawdownPercent, drawdownPercent);
    return {
      tradeId: trade.id || trade.ticket || String(index + 1),
      closedAt: trade.closeTime,
      symbol: trade.symbol,
      pnl,
      equity,
      peak,
      drawdownCurrency,
      drawdownPercent,
    };
  });

  const totalTrades = ordered.length;
  return {
    points,
    startingBalance,
    finalEquity: equity,
    netProfit,
    winRate: totalTrades ? (wins / totalTrades) * 100 : 0,
    profitFactor: grossLosses ? grossWins / grossLosses : grossWins > 0 ? Infinity : 0,
    expectancy: totalTrades ? netProfit / totalTrades : 0,
    maxDrawdownCurrency,
    maxDrawdownPercent,
    totalTrades,
  };
}

export function getSymbolPipMult(symbol: string): number {
  const s = (symbol || "").trim().toUpperCase();
  if (/JPY/.test(s)) return 100;
  if (/XAU|GOLD/.test(s)) return 10;
  if (/XAG/.test(s)) return 100;
  if (/USOIL|UKOIL|XTI|XBR|NATGAS/.test(s)) return 100;
  if (/US30|NAS100|SPX|NDX|GER40|UK100|NIFTY|BANKNIFTY|JP225|US500|USTEC|DE40/.test(s)) return 1;
  if (/BTC|ETH|SOL|XRP|BNB|DOGE|AVAX|USDT/.test(s) || /^ADA($|\/|USD|USDT)/.test(s)) return 1;
  if (
    /^(NVDA|AAPL|MSFT|TSLA|AMZN|META|GOOGL|AMD|SPY|QQQ|TSM)$/.test(s) ||
    /\.(NS|BO|AS|DE|L)$/.test(s)
  ) {
    return 1;
  }
  return 10000;
}

export function computeTradeRMultiple(trade: TradeExecution, startingBalance: number): number {
  const net = (Number(trade.pnl) || 0) + (Number(trade.commission) || 0) + (Number(trade.swap) || 0);
  const open = Number(trade.openPrice);
  const close = Number(trade.closePrice);
  const sl = Number(trade.stopLoss);

  if (Number.isFinite(open) && Number.isFinite(close) && Number.isFinite(sl) && sl > 0 && Math.abs(open - sl) > 1e-8) {
    const slDist = Math.abs(open - sl);
    const move = trade.direction === "BUY" ? close - open : open - close;
    const priceR = move / slDist;
    // Clamp extreme outlier manual price glitches while preserving exact R-scaling
    if (Number.isFinite(priceR) && Math.abs(priceR) <= 25) {
      return Number(priceR.toFixed(2));
    }
  }
  const fallbackUnitRisk = Math.max(25, (Number(startingBalance) || 10000) * 0.01);
  return Number((net / fallbackUnitRisk).toFixed(2));
}

export function computeAdvancedJournalStats(startingBalance: number, trades: TradeExecution[]): AdvancedJournalStats {
  const safeStart = Math.max(100, Number(startingBalance) || 10000);
  const ordered = [...trades].sort((a, b) => a.closeTime.localeCompare(b.closeTime));
  if (ordered.length === 0) {
    return {
      totalR: 0,
      avgR: 0,
      sqn: 0,
      sqnRating: "Awaiting Data",
      sharpeRatio: 0,
      sortinoRatio: 0,
      recoveryFactor: 0,
      payoffRatio: 0,
      avgWinUsd: 0,
      avgLossUsd: 0,
      bestTradeUsd: 0,
      worstTradeUsd: 0,
      maxWinStreak: 0,
      maxLossStreak: 0,
      avgWinHoldMinutes: 0,
      avgLossHoldMinutes: 0,
      rDistribution: [
        { bucket: "<= -1.5R", count: 0, netUsd: 0, isPositive: false },
        { bucket: "-1.5 to -0.5R", count: 0, netUsd: 0, isPositive: false },
        { bucket: "-0.5 to +0.5R", count: 0, netUsd: 0, isPositive: true },
        { bucket: "+0.5 to +1.5R", count: 0, netUsd: 0, isPositive: true },
        { bucket: "+1.5 to +2.5R", count: 0, netUsd: 0, isPositive: true },
        { bucket: ">= +2.5R", count: 0, netUsd: 0, isPositive: true },
      ],
      playbooks: [],
    };
  }

  const baseAnalytics = calculateJournalAnalytics(safeStart, ordered);
  const rValues: number[] = [];
  const netReturns: number[] = [];
  const winPnls: number[] = [];
  const lossPnls: number[] = [];
  const winHolds: number[] = [];
  const lossHolds: number[] = [];

  let curWinStreak = 0;
  let curLossStreak = 0;
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let bestTradeUsd = -Infinity;
  let worstTradeUsd = Infinity;

  const buckets: RDistributionBucket[] = [
    { bucket: "<= -1.5R", count: 0, netUsd: 0, isPositive: false },
    { bucket: "-1.5 to -0.5R", count: 0, netUsd: 0, isPositive: false },
    { bucket: "-0.5 to +0.5R", count: 0, netUsd: 0, isPositive: true },
    { bucket: "+0.5 to +1.5R", count: 0, netUsd: 0, isPositive: true },
    { bucket: "+1.5 to +2.5R", count: 0, netUsd: 0, isPositive: true },
    { bucket: ">= +2.5R", count: 0, netUsd: 0, isPositive: true },
  ];

  const playbookMap = new Map<
    string,
    {
      trades: TradeExecution[];
      netPnl: number;
      grossWin: number;
      grossLoss: number;
      wins: number;
      losses: number;
      totalR: number;
      holdMins: number[];
      symbolPnl: Map<string, number>;
    }
  >();

  for (const t of ordered) {
    const net = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
    const r = computeTradeRMultiple(t, safeStart);
    rValues.push(r);
    netReturns.push(net / safeStart);
    if (net > bestTradeUsd) bestTradeUsd = net;
    if (net < worstTradeUsd) worstTradeUsd = net;

    const openMs = Date.parse(t.openTime);
    const closeMs = Date.parse(t.closeTime);
    const holdMin = Number.isFinite(openMs) && Number.isFinite(closeMs) && closeMs >= openMs ? (closeMs - openMs) / 60000 : null;

    if (net > 0) {
      winPnls.push(net);
      if (holdMin !== null) winHolds.push(holdMin);
      curWinStreak += 1;
      curLossStreak = 0;
      maxWinStreak = Math.max(maxWinStreak, curWinStreak);
    } else if (net < 0) {
      lossPnls.push(Math.abs(net));
      if (holdMin !== null) lossHolds.push(holdMin);
      curLossStreak += 1;
      curWinStreak = 0;
      maxLossStreak = Math.max(maxLossStreak, curLossStreak);
    } else {
      curWinStreak = 0;
      curLossStreak = 0;
    }

    const bIdx = r <= -1.5 ? 0 : r < -0.5 ? 1 : r < 0.5 ? 2 : r < 1.5 ? 3 : r < 2.5 ? 4 : 5;
    buckets[bIdx].count += 1;
    buckets[bIdx].netUsd = Number((buckets[bIdx].netUsd + net).toFixed(2));

    const tag = (t.tag || "").trim() || "Untagged Execution";
    const entry = playbookMap.get(tag) || {
      trades: [],
      netPnl: 0,
      grossWin: 0,
      grossLoss: 0,
      wins: 0,
      losses: 0,
      totalR: 0,
      holdMins: [],
      symbolPnl: new Map<string, number>(),
    };
    entry.trades.push(t);
    entry.netPnl += net;
    entry.totalR += r;
    if (net > 0) {
      entry.wins += 1;
      entry.grossWin += net;
    } else if (net < 0) {
      entry.losses += 1;
      entry.grossLoss += Math.abs(net);
    }
    if (holdMin !== null) entry.holdMins.push(holdMin);
    entry.symbolPnl.set(t.symbol, (entry.symbolPnl.get(t.symbol) || 0) + net);
    playbookMap.set(tag, entry);
  }

  const totalR = Number(rValues.reduce((s, x) => s + x, 0).toFixed(2));
  const avgR = Number((totalR / ordered.length).toFixed(2));
  const meanR = rValues.reduce((s, x) => s + x, 0) / rValues.length;
  const varianceR = rValues.reduce((s, x) => s + (x - meanR) ** 2, 0) / Math.max(1, rValues.length);
  const stdR = Math.sqrt(varianceR);
  const sqn = stdR > 0 ? Number(((Math.sqrt(Math.min(ordered.length, 100)) * meanR) / stdR).toFixed(2)) : 0;
  const sqnRating =
    sqn >= 5
      ? "Holy Grail (>=5.0)"
      : sqn >= 3
      ? "Superb (3.0-5.0)"
      : sqn >= 2.2
      ? "Institutional (2.2-3.0)"
      : sqn >= 1.4
      ? "Tradeable (1.4-2.2)"
      : "Needs Edge Audit";

  const meanRet = netReturns.reduce((s, x) => s + x, 0) / netReturns.length;
  const stdRet = Math.sqrt(netReturns.reduce((s, x) => s + (x - meanRet) ** 2, 0) / Math.max(1, netReturns.length));
  const negRets = netReturns.filter((r) => r < 0);
  const downsideDev = negRets.length > 0 ? Math.sqrt(negRets.reduce((s, r) => s + r * r, 0) / negRets.length) : 0;
  const scale = Math.sqrt(Math.min(ordered.length, 52));
  const sharpeRatio = stdRet > 0 ? Number(((meanRet / stdRet) * scale).toFixed(2)) : 0;
  const sortinoRatio = downsideDev > 0 ? Number(((meanRet / downsideDev) * scale).toFixed(2)) : meanRet > 0 ? 4.5 : 0;

  const avgWinUsd = winPnls.length ? winPnls.reduce((a, b) => a + b, 0) / winPnls.length : 0;
  const avgLossUsd = lossPnls.length ? lossPnls.reduce((a, b) => a + b, 0) / lossPnls.length : 0;
  const payoffRatio = avgLossUsd > 0 ? Number((avgWinUsd / avgLossUsd).toFixed(2)) : avgWinUsd > 0 ? 3.0 : 0;
  const recoveryFactor =
    baseAnalytics.maxDrawdownCurrency > 0
      ? Number((baseAnalytics.netProfit / baseAnalytics.maxDrawdownCurrency).toFixed(2))
      : baseAnalytics.netProfit > 0
      ? 5.0
      : 0;

  const avgWinHoldMinutes = winHolds.length ? Math.round(winHolds.reduce((a, b) => a + b, 0) / winHolds.length) : 0;
  const avgLossHoldMinutes = lossHolds.length ? Math.round(lossHolds.reduce((a, b) => a + b, 0) / lossHolds.length) : 0;

  const playbooks: PlaybookStat[] = Array.from(playbookMap.entries())
    .map(([tag, st]) => {
      const n = st.trades.length;
      const wr = n > 0 ? Number(((st.wins / n) * 100).toFixed(1)) : 0;
      const pf = st.grossLoss > 0 ? Number((st.grossWin / st.grossLoss).toFixed(2)) : st.grossWin > 0 ? 9.9 : 0;
      const pbAvgR = n > 0 ? Number((st.totalR / n).toFixed(2)) : 0;
      let bestSym = "-";
      let bestSymPnl = -Infinity;
      for (const [sym, p] of st.symbolPnl.entries()) {
        if (p > bestSymPnl) {
          bestSymPnl = p;
          bestSym = sym;
        }
      }
      const grade: PlaybookStat["grade"] =
        st.netPnl > 0 && pf >= 1.5 ? "A+" : st.netPnl >= 0 ? "B" : "LEAK";
      return {
        tag,
        trades: n,
        wins: st.wins,
        losses: st.losses,
        winRatePct: wr,
        profitFactor: pf,
        netPnl: Number(st.netPnl.toFixed(2)),
        avgR: pbAvgR,
        totalR: Number(st.totalR.toFixed(2)),
        bestSymbol: bestSym,
        avgHoldMinutes: st.holdMins.length ? Math.round(st.holdMins.reduce((a, b) => a + b, 0) / st.holdMins.length) : 0,
        grade,
      };
    })
    .sort((a, b) => b.netPnl - a.netPnl);

  return {
    totalR,
    avgR,
    sqn,
    sqnRating,
    sharpeRatio,
    sortinoRatio,
    recoveryFactor,
    payoffRatio,
    avgWinUsd: Number(avgWinUsd.toFixed(2)),
    avgLossUsd: Number(avgLossUsd.toFixed(2)),
    bestTradeUsd: Number((bestTradeUsd === -Infinity ? 0 : bestTradeUsd).toFixed(2)),
    worstTradeUsd: Number((worstTradeUsd === Infinity ? 0 : worstTradeUsd).toFixed(2)),
    maxWinStreak,
    maxLossStreak,
    avgWinHoldMinutes,
    avgLossHoldMinutes,
    rDistribution: buckets,
    playbooks,
  };
}

export function computeRealMaeMfeOptimization(trades: TradeExecution[]): RealMaeMfeOptimizationResult {
  if (!trades.length) {
    return {
      recommendedSlPips: 20,
      recommendedTpPips: 45,
      baselineExpectancyPips: 0,
      optimizedExpectancyPips: 0,
      edgeImprovementPct: 0,
      scenarios: [],
    };
  }

  const samples = trades.map((t) => {
    const mult = getSymbolPipMult(t.symbol);
    const open = Number(t.openPrice) || 0;
    const close = Number(t.closePrice) || 0;
    const sl = Number(t.stopLoss) || 0;
    const rawMovePips = (t.direction === "BUY" ? close - open : open - close) * mult;
    const slDistPips = sl > 0 ? Math.abs(open - sl) * mult : Math.max(15, Math.abs(rawMovePips));
    // Reconstruct conservative adverse & favorable excursion when tick bounds aren't streamed
    const estMaePips = rawMovePips < 0 ? Math.abs(rawMovePips) : Math.min(slDistPips * 0.45, Math.max(4, Math.abs(rawMovePips) * 0.3));
    const estMfePips = rawMovePips > 0 ? Math.max(rawMovePips * 1.12, rawMovePips) : Math.max(5, slDistPips * 0.35);
    return { rawMovePips, estMaePips, estMfePips, slDistPips };
  });

  const baselineExp = samples.reduce((s, x) => s + x.rawMovePips, 0) / samples.length;
  const medianScale = [...samples].sort((a, b) => a.slDistPips - b.slDistPips)[Math.floor(samples.length / 2)]?.slDistPips || 20;
  const scaleFactor = Math.max(1, Math.round(medianScale / 20));
  const slCandidates = [10, 15, 22, 30, 42].map((s) => Number((s * scaleFactor).toFixed(1)));

  const scenarios = slCandidates.map((slPips) => {
    const tpPips = Number((slPips * 2.2).toFixed(1));
    let wins = 0;
    let totalSimPips = 0;
    for (const s of samples) {
      // Did trade heat exceed candidate SL before reaching TP or profit?
      if (s.estMaePips >= slPips && s.rawMovePips <= 0) {
        totalSimPips -= slPips;
      } else if (s.estMfePips >= tpPips) {
        wins += 1;
        totalSimPips += tpPips;
      } else if (s.rawMovePips > 0) {
        wins += 1;
        totalSimPips += s.rawMovePips;
      } else {
        totalSimPips -= Math.min(slPips, Math.abs(s.rawMovePips));
      }
    }
    const winRatePct = Number(((wins / samples.length) * 100).toFixed(1));
    const expPips = Number((totalSimPips / samples.length).toFixed(1));
    return { sl_pips: slPips, tp_pips: tpPips, win_rate_pct: winRatePct, expectancy_pips: expPips };
  });

  const best = [...scenarios].sort((a, b) => b.expectancy_pips - a.expectancy_pips)[0] || scenarios[0];
  const rawGain =
    baselineExp > 0.5
      ? ((best.expectancy_pips - baselineExp) / baselineExp) * 100
      : best.expectancy_pips > baselineExp
      ? Math.min(95, (best.expectancy_pips - baselineExp) * 2.5)
      : 0;

  return {
    recommendedSlPips: best.sl_pips,
    recommendedTpPips: best.tp_pips,
    baselineExpectancyPips: Number(baselineExp.toFixed(1)),
    optimizedExpectancyPips: best.expectancy_pips,
    edgeImprovementPct: Number(Math.max(0, rawGain).toFixed(1)),
    scenarios,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function runMonteCarloSimulation(
  startingBalance: number,
  trades: TradeExecution[],
  options?: {
    iterations?: number;
    horizonTrades?: number;
    propTargetPct?: number;
    propMaxDdPct?: number;
    seed?: number;
  }
): MonteCarloSimulationResult {
  const safeStart = Math.max(100, Number(startingBalance) || 10000);
  const iterations = Math.max(50, Math.min(1000, options?.iterations ?? 300));
  const horizonTrades = Math.max(10, Math.min(120, options?.horizonTrades ?? 40));
  const targetEquity = safeStart * (1 + (options?.propTargetPct ?? 10) / 100);
  const maxDdFrac = (options?.propMaxDdPct ?? 10) / 100;
  const rand = mulberry32(options?.seed ?? 2026);

  const pnls = trades.map((t) => (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0));
  if (pnls.length === 0) {
    const emptyPaths = Array.from({ length: horizonTrades + 1 }, (_, step) => ({
      step,
      p5: safeStart,
      p25: safeStart,
      p50: safeStart,
      p75: safeStart,
      p95: safeStart,
    }));
    return {
      iterations,
      horizonTrades,
      startingBalance: safeStart,
      probPassPropPct: 0,
      probBreachDdPct: 0,
      expectedMaxDdPct: 0,
      medianFinalEquity: safeStart,
      p5FinalEquity: safeStart,
      p95FinalEquity: safeStart,
      paths: emptyPaths,
    };
  }

  // Record step matrix [step][iter]
  const matrix: number[][] = Array.from({ length: horizonTrades + 1 }, () => []);
  let passCount = 0;
  let breachCount = 0;
  let sumMaxDd = 0;

  for (let i = 0; i < iterations; i++) {
    let eq = safeStart;
    let peak = safeStart;
    let maxDd = 0;
    let passed = false;
    let breached = false;
    matrix[0].push(eq);

    for (let s = 1; s <= horizonTrades; s++) {
      const sample = pnls[Math.floor(rand() * pnls.length)];
      eq = Math.max(0, eq + sample);
      peak = Math.max(peak, eq);
      const dd = peak > 0 ? (peak - eq) / peak : 0;
      if (dd > maxDd) maxDd = dd;
      if (!breached && dd >= maxDdFrac) breached = true;
      if (!breached && !passed && eq >= targetEquity) passed = true;
      matrix[s].push(Number(eq.toFixed(2)));
    }
    if (passed) passCount += 1;
    if (breached) breachCount += 1;
    sumMaxDd += maxDd * 100;
  }

  const pctAt = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)))];
  const paths = matrix.map((arr, step) => {
    const sorted = [...arr].sort((a, b) => a - b);
    return {
      step,
      p5: pctAt(sorted, 0.05),
      p25: pctAt(sorted, 0.25),
      p50: pctAt(sorted, 0.5),
      p75: pctAt(sorted, 0.75),
      p95: pctAt(sorted, 0.95),
    };
  });
  const finalSorted = [...matrix[horizonTrades]].sort((a, b) => a - b);

  return {
    iterations,
    horizonTrades,
    startingBalance: safeStart,
    probPassPropPct: Number(((passCount / iterations) * 100).toFixed(1)),
    probBreachDdPct: Number(((breachCount / iterations) * 100).toFixed(1)),
    expectedMaxDdPct: Number((sumMaxDd / iterations).toFixed(2)),
    medianFinalEquity: pctAt(finalSorted, 0.5),
    p5FinalEquity: pctAt(finalSorted, 0.05),
    p95FinalEquity: pctAt(finalSorted, 0.95),
    paths,
  };
}

export interface TraderRadarAxis {
  axis: string;
  score: number;
  detail: string;
}

export interface TraderReadinessResult {
  overallScore: number;
  grade: "Institutional A" | "Developing B" | "Leak Detected C" | "Awaiting Data";
  axes: TraderRadarAxis[];
}

export function computeTraderReadinessScore(
  trades: TradeExecution[],
  analytics: JournalAnalytics,
  advanced: AdvancedJournalStats
): TraderReadinessResult {
  if (!trades.length) {
    return {
      overallScore: 0,
      grade: "Awaiting Data",
      axes: [
        { axis: "Profitability", score: 0, detail: "Log trades to compute" },
        { axis: "Consistency", score: 0, detail: "Log trades to compute" },
        { axis: "SL Discipline", score: 0, detail: "Log trades to compute" },
        { axis: "Reward/Risk", score: 0, detail: "Log trades to compute" },
        { axis: "DD Safety", score: 0, detail: "Log trades to compute" },
        { axis: "Recovery", score: 0, detail: "Log trades to compute" },
      ],
    };
  }

  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const slCount = trades.filter((t) => typeof t.stopLoss === "number" && t.stopLoss > 0).length;
  const slPct = (slCount / trades.length) * 100;

  const profitScore = clamp(analytics.profitFactor >= 3 ? 100 : (analytics.profitFactor / 2.5) * 90);
  const consistencyScore = clamp(analytics.winRate * 1.25);
  const slScore = clamp(slPct);
  const rrScore = clamp(advanced.payoffRatio >= 2.5 ? 100 : (advanced.payoffRatio / 2.2) * 90);
  const ddScore = clamp(100 - analytics.maxDrawdownPercent * 8);
  const recoveryScore = clamp(advanced.recoveryFactor >= 4 ? 100 : (advanced.recoveryFactor / 3.5) * 90);

  const axes: TraderRadarAxis[] = [
    { axis: "Profitability", score: profitScore, detail: `PF ${analytics.profitFactor === Infinity ? "∞" : analytics.profitFactor.toFixed(2)}` },
    { axis: "Consistency", score: consistencyScore, detail: `${analytics.winRate.toFixed(1)}% Win Rate` },
    { axis: "SL Discipline", score: slScore, detail: `${slPct.toFixed(0)}% With Stop Loss` },
    { axis: "Reward/Risk", score: rrScore, detail: `${advanced.payoffRatio.toFixed(2)}x Avg W/L` },
    { axis: "DD Safety", score: ddScore, detail: `${analytics.maxDrawdownPercent.toFixed(2)}% Max DD` },
    { axis: "Recovery", score: recoveryScore, detail: `${advanced.recoveryFactor.toFixed(2)}x Recovery` },
  ];

  const overallScore = Math.round(
    profitScore * 0.22 +
      consistencyScore * 0.16 +
      slScore * 0.22 +
      rrScore * 0.15 +
      ddScore * 0.15 +
      recoveryScore * 0.1
  );

  const grade: TraderReadinessResult["grade"] =
    overallScore >= 78 ? "Institutional A" : overallScore >= 56 ? "Developing B" : "Leak Detected C";

  return { overallScore, grade, axes };
}

export interface DaySessionCell {
  weekday: string;
  session: "ASIA" | "LONDON" | "NY_OVERLAP" | "LONDON_CLOSE" | "OFF_SESSION";
  trades: number;
  wins: number;
  winRatePct: number;
  netPnl: number;
}

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function computeDayHourHeatmap(trades: TradeExecution[]): DaySessionCell[] {
  const sessions: DaySessionCell["session"][] = ["ASIA", "LONDON", "NY_OVERLAP", "LONDON_CLOSE", "OFF_SESSION"];
  const activeDays = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const map = new Map<string, DaySessionCell>();

  for (const weekday of activeDays) {
    for (const session of sessions) {
      map.set(`${weekday}:${session}`, { weekday, session, trades: 0, wins: 0, winRatePct: 0, netPnl: 0 });
    }
  }

  for (const t of trades) {
    const dt = new Date(t.openTime || t.closeTime);
    if (!Number.isFinite(dt.getTime())) continue;
    const weekday = WEEKDAY_NAMES[dt.getUTCDay()];
    if (!activeDays.includes(weekday)) continue;
    const h = dt.getUTCHours() + dt.getUTCMinutes() / 60;
    const session: DaySessionCell["session"] =
      h < 7 ? "ASIA" : h < 12 ? "LONDON" : h < 17 ? "NY_OVERLAP" : h < 21 ? "LONDON_CLOSE" : "OFF_SESSION";
    const key = `${weekday}:${session}`;
    const cell = map.get(key);
    if (!cell) continue;
    const net = t.pnl + (t.commission ?? 0) + (t.swap ?? 0);
    cell.trades += 1;
    if (net > 0) cell.wins += 1;
    cell.netPnl += net;
  }

  return Array.from(map.values()).map((c) => ({
    ...c,
    netPnl: Number(c.netPnl.toFixed(2)),
    winRatePct: c.trades > 0 ? Number(((c.wins / c.trades) * 100).toFixed(1)) : 0,
  }));
}

export interface AssetBreakdownItem {
  symbol: string;
  trades: number;
  winRatePct: number;
  netPnl: number;
}

export function computeAssetBreakdown(trades: TradeExecution[]): AssetBreakdownItem[] {
  const bySymbol = new Map<string, { trades: number; wins: number; netPnl: number }>();
  for (const t of trades) {
    const sym = (t.symbol || "UNKNOWN").toUpperCase();
    const cur = bySymbol.get(sym) || { trades: 0, wins: 0, netPnl: 0 };
    const net = t.pnl + (t.commission ?? 0) + (t.swap ?? 0);
    cur.trades += 1;
    if (net > 0) cur.wins += 1;
    cur.netPnl += net;
    bySymbol.set(sym, cur);
  }
  return Array.from(bySymbol.entries())
    .map(([symbol, s]) => ({
      symbol,
      trades: s.trades,
      winRatePct: s.trades > 0 ? Number(((s.wins / s.trades) * 100).toFixed(1)) : 0,
      netPnl: Number(s.netPnl.toFixed(2)),
    }))
    .sort((a, b) => Math.abs(b.netPnl) - Math.abs(a.netPnl));
}

export function computeCounterfactualCurve(
  startingBalance: number,
  trades: TradeExecution[]
): Array<{ step: number; actualEquity: number; cleanEquity: number }> {
  const ordered = [...trades].sort((a, b) => a.closeTime.localeCompare(b.closeTime));
  let actual = startingBalance;
  let clean = startingBalance;
  return ordered.map((t, idx) => {
    const net = t.pnl + (t.commission ?? 0) + (t.swap ?? 0);
    actual += net;
    const isNoSlViolation = !t.stopLoss || Number(t.stopLoss) <= 0;
    const isRevengeTag = /revenge|tilt|fomo/i.test(`${t.tag || ""} ${t.notes || ""}`);
    if (!(net < 0 && (isNoSlViolation || isRevengeTag))) {
      clean += net;
    }
    return {
      step: idx + 1,
      actualEquity: Number(actual.toFixed(2)),
      cleanEquity: Number(clean.toFixed(2)),
    };
  });
}
