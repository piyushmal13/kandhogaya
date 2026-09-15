/**
 * iFXTrades OS — AI Token Budget Guard
 * Location: /ifx-os/engine/ai/cache/budgetGuard.ts
 * 
 * Enforces hourly and daily token budgets to prevent cost runaway.
 */

export interface BudgetGuardConfig {
  hourlyBudgetTokens: number;
  dailyBudgetTokens: number;
}

export class BudgetGuard {
  private hourlyBudgetTokens: number;
  private dailyBudgetTokens: number;
  private hourlyTokensUsed: number = 0;
  private dailyTokensUsed: number = 0;
  private currentHourBucket: number;
  private currentDayBucket: number;

  constructor(config: Partial<BudgetGuardConfig> = {}) {
    this.hourlyBudgetTokens = config.hourlyBudgetTokens || 500000;
    this.dailyBudgetTokens = config.dailyBudgetTokens || 5000000;
    const now = new Date();
    this.currentHourBucket = now.getUTCHours();
    this.currentDayBucket = now.getUTCDate();
  }

  private rotateBucketsIfNeeded(): void {
    const now = new Date();
    const hour = now.getUTCHours();
    const day = now.getUTCDate();

    if (hour !== this.currentHourBucket) {
      this.hourlyTokensUsed = 0;
      this.currentHourBucket = hour;
    }

    if (day !== this.currentDayBucket) {
      this.dailyTokensUsed = 0;
      this.currentDayBucket = day;
    }
  }

  public checkBudget(estimatedTokens: number = 1000): void {
    this.rotateBucketsIfNeeded();

    if (this.hourlyTokensUsed + estimatedTokens > this.hourlyBudgetTokens) {
      throw new Error(
        `AI_BUDGET_EXCEEDED: Hourly token limit exceeded (${this.hourlyTokensUsed}/${this.hourlyBudgetTokens}).`
      );
    }

    if (this.dailyTokensUsed + estimatedTokens > this.dailyBudgetTokens) {
      throw new Error(
        `AI_BUDGET_EXCEEDED: Daily token limit exceeded (${this.dailyTokensUsed}/${this.dailyBudgetTokens}).`
      );
    }
  }

  public recordUsage(tokensUsed: number): void {
    this.rotateBucketsIfNeeded();
    this.hourlyTokensUsed += tokensUsed;
    this.dailyTokensUsed += tokensUsed;
  }

  public getStatus() {
    this.rotateBucketsIfNeeded();
    return {
      hourlyTokensUsed: this.hourlyTokensUsed,
      hourlyBudgetTokens: this.hourlyBudgetTokens,
      dailyTokensUsed: this.dailyTokensUsed,
      dailyBudgetTokens: this.dailyBudgetTokens
    };
  }

  public reset(): void {
    this.hourlyTokensUsed = 0;
    this.dailyTokensUsed = 0;
  }
}
