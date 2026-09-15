/**
 * iFXTrades OS — Channel-Aware Rate Limiter Abstraction
 * Location: /ifx-os/engine/distribution/policy/rateLimiter.ts
 * 
 * Enforces per-channel and per-chat rate limiting constraints:
 * - Telegram: ~30 msg/sec global bot limit, 1 msg/sec per individual chat.
 * - WhatsApp: ~10 msg/sec Cloud API tier 1 limit.
 */

import { DistributionChannel } from '../../../contracts/distribution';

export interface RateLimitConfig {
  maxPerSecond: number;
  burstLimit: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs?: number;
}

export class DistributionRateLimiter {
  private channelConfigs: Record<DistributionChannel, RateLimitConfig> = {
    TELEGRAM: { maxPerSecond: 30, burstLimit: 30 },
    WHATSAPP: { maxPerSecond: 10, burstLimit: 10 }
  };

  // Channel-level timestamps: channel -> timestamp[]
  private channelTimestamps: Map<DistributionChannel, number[]> = new Map();

  // Chat-level timestamps: `${channel}:${targetId}` -> timestamp[]
  private targetTimestamps: Map<string, number[]> = new Map();

  constructor(customConfigs?: Partial<Record<DistributionChannel, RateLimitConfig>>) {
    if (customConfigs) {
      this.channelConfigs = { ...this.channelConfigs, ...customConfigs };
    }
  }

  /**
   * Checks whether dispatching is allowed without consuming quota.
   */
  checkLimit(channel: DistributionChannel, targetIdentifier: string, now = Date.now()): RateLimitResult {
    const config = this.channelConfigs[channel];
    const windowStart = now - 1000;

    // 1. Channel-wide check
    const channelList = (this.channelTimestamps.get(channel) ?? []).filter(t => t > windowStart);
    if (channelList.length >= config.maxPerSecond) {
      const oldest = channelList[0];
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(1, 1000 - (now - oldest))
      };
    }

    // 2. Target-specific check (e.g. max 1 msg/sec per specific chat on Telegram)
    const targetKey = `${channel}:${targetIdentifier}`;
    const targetList = (this.targetTimestamps.get(targetKey) ?? []).filter(t => t > windowStart);
    const targetLimit = channel === 'TELEGRAM' ? 1 : 5;

    if (targetList.length >= targetLimit) {
      const oldest = targetList[0];
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(1, 1000 - (now - oldest))
      };
    }

    return {
      allowed: true,
      remaining: config.maxPerSecond - channelList.length
    };
  }

  /**
   * Consumes one token if allowed.
   */
  consume(channel: DistributionChannel, targetIdentifier: string, now = Date.now()): RateLimitResult {
    const check = this.checkLimit(channel, targetIdentifier, now);
    if (!check.allowed) {
      return check;
    }

    const windowStart = now - 1000;

    // Record channel timestamp
    const channelList = (this.channelTimestamps.get(channel) ?? []).filter(t => t > windowStart);
    channelList.push(now);
    this.channelTimestamps.set(channel, channelList);

    // Record target timestamp
    const targetKey = `${channel}:${targetIdentifier}`;
    const targetList = (this.targetTimestamps.get(targetKey) ?? []).filter(t => t > windowStart);
    targetList.push(now);
    this.targetTimestamps.set(targetKey, targetList);

    return {
      allowed: true,
      remaining: this.channelConfigs[channel].maxPerSecond - channelList.length
    };
  }

  /**
   * Resets rate limiter records (useful for test isolation).
   */
  reset(): void {
    this.channelTimestamps.clear();
    this.targetTimestamps.clear();
  }
}
