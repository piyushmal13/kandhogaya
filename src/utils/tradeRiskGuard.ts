/**
 * iFXTrades - Zero-VPS Real-Time Tradebook Risk Guard
 * Location: src/utils/tradeRiskGuard.ts
 * 
 * Evaluates trade logs and MT5 imports completely client-side in the browser:
 * 1. Missing Stop-Loss (No-SL Risk Guard) -> Uncapped Account Exposure Alert
 * 2. Excessive Risk / Over-Lot Allocation
 * 3. Behavioral Consecutive Loss Tilt Detection
 */

import type { TradeExecution } from "../lib/forexMath";

export type RiskAlertSeverity = "CRITICAL" | "WARNING" | "INFO";

export type RiskAlertType = "NO_STOP_LOSS" | "EXCESSIVE_RISK" | "CONSECUTIVE_LOSS_TILT";

export interface TradeRiskAlert {
  id: string;
  type: RiskAlertType;
  severity: RiskAlertSeverity;
  title: string;
  message: string;
  symbol?: string;
  ticket?: string;
  timestamp: string;
  details?: Record<string, unknown>;
}

export interface TradeRiskEvaluation {
  alerts: TradeRiskAlert[];
  totalTradesEvaluated: number;
  tradesWithoutStopLoss: number;
  consecutiveLosses: number;
  hasCriticalAlert: boolean;
  hasTiltAlert: boolean;
  riskScore: "SAFE" | "ELEVATED" | "CRITICAL";
}

/**
 * Checks if a trade is missing a valid positive stop loss level.
 */
export function isMissingStopLoss(trade: TradeExecution): boolean {
  const anyTrade = trade as unknown as Record<string, unknown>;
  const sl = trade.stopLoss ?? anyTrade.stop_loss;
  if (sl === undefined || sl === null) return true;
  const num = typeof sl === "number" ? sl : parseFloat(String(sl));
  return !Number.isFinite(num) || num <= 0;
}

function getTradeNetPnl(trade: TradeExecution): number {
  return (Number(trade.pnl) || 0) + (Number(trade.commission) || 0) + (Number(trade.swap) || 0);
}

/**
 * Evaluates trade collection for non-custodial risk compliance.
 * Runs 100% in-browser with zero external VPS or server dependencies.
 */
export function evaluateTradeRisks(
  trades: TradeExecution[],
  startingBalance: number = 10000
): TradeRiskEvaluation {
  const alerts: TradeRiskAlert[] = [];
  const safeBalance = Number.isFinite(startingBalance) && startingBalance > 0 ? startingBalance : 10000;

  if (!Array.isArray(trades) || trades.length === 0) {
    return {
      alerts: [],
      totalTradesEvaluated: 0,
      tradesWithoutStopLoss: 0,
      consecutiveLosses: 0,
      hasCriticalAlert: false,
      hasTiltAlert: false,
      riskScore: "SAFE"
    };
  }

  let tradesWithoutStopLoss = 0;

  // 1. Check Missing Stop-Loss on each trade
  for (let i = 0; i < trades.length; i++) {
    const trade = trades[i];
    const ticketId = trade.ticket || trade.id || `T-${i + 1}`;
    const symbol = trade.symbol ? trade.symbol.toUpperCase() : "UNKNOWN";

    if (isMissingStopLoss(trade)) {
      tradesWithoutStopLoss++;
      alerts.push({
        id: `no-sl-${ticketId}-${i}`,
        type: "NO_STOP_LOSS",
        severity: "CRITICAL",
        title: "CRITICAL RISK GUARD: Uncapped Exposure",
        message: `CRITICAL RISK ALERT: Position ${symbol} has NO Stop-Loss - Uncapped Account Exposure`,
        symbol,
        ticket: ticketId,
        timestamp: trade.closeTime || trade.openTime || new Date().toISOString(),
        details: {
          direction: trade.direction,
          lots: trade.lots,
          openPrice: trade.openPrice
        }
      });
    }

    // 2. Check Over-Lot / Excessive Risk (> 5.0 lots or net loss >= 5% of starting balance)
    const lotSize = Number(trade.lots) || 0;
    const netPnl = getTradeNetPnl(trade);
    const lossPctOfBalance = netPnl < 0 ? (Math.abs(netPnl) / safeBalance) * 100 : 0;

    if (lotSize >= 5.0 || lossPctOfBalance >= 5.0) {
      alerts.push({
        id: `excessive-risk-${ticketId}-${i}`,
        type: "EXCESSIVE_RISK",
        severity: "WARNING",
        title: "EXCESSIVE RISK ALLOCATION",
        message: `EXCESSIVE RISK WARNING: Position ${symbol} exceeds safe allocation limits (${lotSize.toFixed(2)} lots, ${lossPctOfBalance > 0 ? lossPctOfBalance.toFixed(1) + "% account drawdown" : "oversized exposure"}). High risk of liquidation.`,
        symbol,
        ticket: ticketId,
        timestamp: trade.closeTime || trade.openTime || new Date().toISOString(),
        details: {
          lots: lotSize,
          lossPct: lossPctOfBalance
        }
      });
    }
  }

  // 3. Consecutive Loss Tilt Detection (ordered chronologically by closeTime, using net P&L)
  const ordered = [...trades].sort((a, b) => {
    const timeA = a.closeTime || a.openTime || "";
    const timeB = b.closeTime || b.openTime || "";
    return timeA.localeCompare(timeB);
  });

  let currentStreak = 0;
  let maxConsecutiveLosses = 0;

  for (const trade of ordered) {
    const netPnl = getTradeNetPnl(trade);
    if (netPnl < 0) {
      currentStreak++;
      if (currentStreak > maxConsecutiveLosses) {
        maxConsecutiveLosses = currentStreak;
      }
    } else if (netPnl > 0) {
      currentStreak = 0;
    }
  }

  const trailingStreak = currentStreak; // Active trailing consecutive losses

  if (trailingStreak >= 3 || maxConsecutiveLosses >= 3) {
    const streakCount = trailingStreak >= 3 ? trailingStreak : maxConsecutiveLosses;
    alerts.push({
      id: `tilt-streak-${streakCount}`,
      type: "CONSECUTIVE_LOSS_TILT",
      severity: streakCount >= 4 ? "CRITICAL" : "WARNING",
      title: "BEHAVIORAL TILT DETECTED",
      message: `BEHAVIORAL TILT DETECTED: ${streakCount}+ consecutive losses. Mandatory cooling-off recommended to prevent account liquidation.`,
      timestamp: ordered[ordered.length - 1]?.closeTime || new Date().toISOString(),
      details: {
        consecutiveLosses: streakCount,
        trailingStreak
      }
    });
  }

  // Sort alerts: CRITICAL first, then WARNING, then INFO
  const severityWeight: Record<RiskAlertSeverity, number> = {
    CRITICAL: 3,
    WARNING: 2,
    INFO: 1
  };
  alerts.sort((a, b) => severityWeight[b.severity] - severityWeight[a.severity]);

  const hasCriticalAlert = alerts.some(a => a.severity === "CRITICAL");
  const hasTiltAlert = alerts.some(a => a.type === "CONSECUTIVE_LOSS_TILT");

  let riskScore: "SAFE" | "ELEVATED" | "CRITICAL" = "SAFE";
  if (hasCriticalAlert || tradesWithoutStopLoss > 0) {
    riskScore = "CRITICAL";
  } else if (alerts.length > 0 || maxConsecutiveLosses >= 2) {
    riskScore = "ELEVATED";
  }

  return {
    alerts,
    totalTradesEvaluated: trades.length,
    tradesWithoutStopLoss,
    consecutiveLosses: maxConsecutiveLosses,
    hasCriticalAlert,
    hasTiltAlert,
    riskScore
  };
}
