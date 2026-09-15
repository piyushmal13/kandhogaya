/**
 * iFXTrades OS — Per-Source Deterministic Rate Limiter
 * Location: /ifx-os/engine/ingest/rateLimiter.ts
 */

export interface RateLimitStatus {
  isAllowed: boolean;
  waitTimeMs: number;
  nextAllowedAt: number;
}

export class SourceRateLimiter {
  private readonly nextAllowedMap = new Map<string, number>();
  private readonly requestTimestamps = new Map<string, number[]>();

  /**
   * Checks if a source is currently allowed to make a network request.
   * @param sourceId Unique source identifier
   * @param rateLimitPerMinute Maximum allowed requests per 60s
   */
  canRequest(sourceId: string, rateLimitPerMinute = 20): RateLimitStatus {
    const now = Date.now();
    const explicitNextAllowed = this.nextAllowedMap.get(sourceId) || 0;

    if (now < explicitNextAllowed) {
      return {
        isAllowed: false,
        waitTimeMs: explicitNextAllowed - now,
        nextAllowedAt: explicitNextAllowed
      };
    }

    // Sliding window check for rate limit per minute
    const timestamps = (this.requestTimestamps.get(sourceId) || []).filter(t => now - t < 60000);
    this.requestTimestamps.set(sourceId, timestamps);

    if (timestamps.length >= rateLimitPerMinute) {
      const oldest = timestamps[0];
      const waitTimeMs = Math.max(0, 60000 - (now - oldest));
      return {
        isAllowed: false,
        waitTimeMs,
        nextAllowedAt: now + waitTimeMs
      };
    }

    return {
      isAllowed: true,
      waitTimeMs: 0,
      nextAllowedAt: now
    };
  }

  /**
   * Records that a request was successfully initiated for a source.
   */
  recordRequest(sourceId: string): void {
    const now = Date.now();
    const timestamps = this.requestTimestamps.get(sourceId) || [];
    timestamps.push(now);
    this.requestTimestamps.set(sourceId, timestamps);
  }

  /**
   * Applies an explicit penalty or Retry-After delay (e.g. from an HTTP 429 response).
   */
  penalize(sourceId: string, delayMs: number): void {
    const nextAllowed = Date.now() + Math.max(1000, delayMs);
    this.nextAllowedMap.set(sourceId, nextAllowed);
  }

  /**
   * Resets rate limit tracking for a given source or all sources.
   */
  reset(sourceId?: string): void {
    if (sourceId) {
      this.nextAllowedMap.delete(sourceId);
      this.requestTimestamps.delete(sourceId);
    } else {
      this.nextAllowedMap.clear();
      this.requestTimestamps.clear();
    }
  }
}

export const defaultRateLimiter = new SourceRateLimiter();
