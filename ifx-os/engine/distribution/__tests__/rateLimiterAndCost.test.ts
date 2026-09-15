/**
 * iFXTrades OS — Rate Limiter & Cost Guard Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/rateLimiterAndCost.test.ts
 */

import { describe, expect, it } from 'vitest';
import { DistributionCostGuard } from '../policy/costGuard';
import { DistributionRateLimiter } from '../policy/rateLimiter';

describe('DistributionRateLimiter', () => {
  it('enforces channel rate limits correctly', () => {
    const limiter = new DistributionRateLimiter({
      TELEGRAM: { maxPerSecond: 2, burstLimit: 2 }
    });

    const now = 100000;
    // 1st call
    const res1 = limiter.consume('TELEGRAM', '@chat1', now);
    expect(res1.allowed).toBe(true);

    // 2nd call to same chat hits per-chat limit (1 msg/sec on Telegram)
    const res2 = limiter.consume('TELEGRAM', '@chat1', now + 100);
    expect(res2.allowed).toBe(false);

    // Call to different chat within limit
    const res3 = limiter.consume('TELEGRAM', '@chat2', now + 200);
    expect(res3.allowed).toBe(true);

    // 3rd call to channel hits channel limit (maxPerSecond: 2)
    const res4 = limiter.consume('TELEGRAM', '@chat3', now + 300);
    expect(res4.allowed).toBe(false);
  });
});

describe('DistributionCostGuard', () => {
  it('calculates theoretical costs without actual expenditure', () => {
    const costGuard = new DistributionCostGuard({
      dailyBudgetUsd: 10.0,
      rates: {
        TELEGRAM: 0.0,
        WHATSAPP: 0.05
      }
    });

    // Telegram is free
    expect(costGuard.estimateCost('TELEGRAM', 10)).toBe(0.0);

    // WhatsApp costs 0.05 each
    expect(costGuard.estimateCost('WHATSAPP', 2)).toBe(0.1);

    // Record simulated dispatch
    costGuard.recordSimulatedDispatch('WHATSAPP', 4);
    const status = costGuard.getStatus();
    expect(status.dailySpentUsd).toBe(0.2);
    expect(status.dailyRemainingUsd).toBe(9.8);
    expect(status.totalMessagesSimulated).toBe(4);
    expect(status.isBudgetExceeded).toBe(false);
  });
});
