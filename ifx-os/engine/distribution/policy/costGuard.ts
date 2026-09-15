/**
 * iFXTrades OS — Distribution Cost Guard & Budget Accounting
 * Location: /ifx-os/engine/distribution/policy/costGuard.ts
 * 
 * Tracks simulated provider consumption and enforces budgetary accounting:
 * - Telegram: $0.00 (Free standard bot API).
 * - WhatsApp: Estimated $0.045 per marketing/utility broadcast (Meta Cloud API).
 * 
 * In SHADOW mode, actual expenditure is strictly $0.00.
 */

import { DistributionChannel } from '../../../contracts/distribution';

export interface BudgetConfig {
  dailyBudgetUsd: number;
  monthlyBudgetUsd: number;
  rates: Record<DistributionChannel, number>; // Cost per message in USD
}

export interface BudgetStatus {
  dailySpentUsd: number;
  dailyBudgetUsd: number;
  dailyRemainingUsd: number;
  monthlySpentUsd: number;
  monthlyBudgetUsd: number;
  totalMessagesSimulated: number;
  isBudgetExceeded: boolean;
}

export class DistributionCostGuard {
  private config: BudgetConfig = {
    dailyBudgetUsd: 50.0,
    monthlyBudgetUsd: 1200.0,
    rates: {
      TELEGRAM: 0.0,    // Free
      WHATSAPP: 0.045   // Meta tier standard
    }
  };

  private dailySpent = 0.0;
  private monthlySpent = 0.0;
  private totalMessages = 0;

  constructor(customConfig?: Partial<BudgetConfig>) {
    if (customConfig) {
      this.config = {
        ...this.config,
        ...customConfig,
        rates: { ...this.config.rates, ...(customConfig.rates ?? {}) }
      };
    }
  }

  /**
   * Estimates cost for a contemplated dispatch.
   */
  estimateCost(channel: DistributionChannel, messageCount = 1): number {
    const rate = this.config.rates[channel] ?? 0.0;
    return Number.parseFloat((rate * messageCount).toFixed(4));
  }

  /**
   * Assesses if adding this dispatch would breach daily or monthly budget.
   */
  isWithinBudget(channel: DistributionChannel, messageCount = 1): boolean {
    const cost = this.estimateCost(channel, messageCount);
    return (
      this.dailySpent + cost <= this.config.dailyBudgetUsd &&
      this.monthlySpent + cost <= this.config.monthlyBudgetUsd
    );
  }

  /**
   * Records a simulated dispatch for budget accounting.
   */
  recordSimulatedDispatch(channel: DistributionChannel, messageCount = 1): number {
    const cost = this.estimateCost(channel, messageCount);
    this.dailySpent += cost;
    this.monthlySpent += cost;
    this.totalMessages += messageCount;
    return cost;
  }

  /**
   * Returns current budget status.
   */
  getStatus(): BudgetStatus {
    return {
      dailySpentUsd: Number.parseFloat(this.dailySpent.toFixed(4)),
      dailyBudgetUsd: this.config.dailyBudgetUsd,
      dailyRemainingUsd: Number.parseFloat(Math.max(0, this.config.dailyBudgetUsd - this.dailySpent).toFixed(4)),
      monthlySpentUsd: Number.parseFloat(this.monthlySpent.toFixed(4)),
      monthlyBudgetUsd: this.config.monthlyBudgetUsd,
      totalMessagesSimulated: this.totalMessages,
      isBudgetExceeded: this.dailySpent > this.config.dailyBudgetUsd || this.monthlySpent > this.config.monthlyBudgetUsd
    };
  }

  /**
   * Resets daily spending (e.g. at 00:00 UTC).
   */
  resetDaily(): void {
    this.dailySpent = 0.0;
  }

  /**
   * Resets all accounting counters.
   */
  resetAll(): void {
    this.dailySpent = 0.0;
    this.monthlySpent = 0.0;
    this.totalMessages = 0;
  }
}
