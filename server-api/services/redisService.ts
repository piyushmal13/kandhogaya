import Redis from "ioredis";
import { logger } from "../config";

const MAX_MEMORY_ENTRIES = 600;
const memoryCache = new Map<string, { value: string; expiresAt: number }>();

function memoryGet<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  // Refresh LRU recency
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  try {
    return JSON.parse(entry.value) as T;
  } catch {
    return null;
  }
}

function memorySet(key: string, value: unknown, ttlSeconds: number): void {
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
  }
  try {
    memoryCache.set(key, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000,
    });
  } catch {
    // Skip non-serializable payloads safely
  }
}

const getRedisClient = () => {
  // Zero-cost graceful mode: when REDIS_URL is unset, serve from bounded in-process LRU + Cloudflare Edge.
  if (!process.env.REDIS_URL) {
    return null;
  }

  const client = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      if (times > 3) {
        logger.error("[REDIS CRITICAL]: Connection failed after 3 retries. Degraded to in-memory LRU mode.");
        return null;
      }
      return Math.min(times * 50, 2000);
    },
  });

  client.on("error", (err) => {
    logger.error(`[REDIS CONNECTION ERROR]: ${err.message}`);
  });

  client.on("connect", () => {
    logger.info("[REDIS CLUSTER CONNECTED]: High-frequency caching initialized.");
  });

  return client;
};

export const redisClient = getRedisClient();

export const RedisService = {
  /**
   * Retrieves a parsed JSON object from Redis or the zero-cost in-process LRU cache.
   */
  async get<T>(key: string): Promise<T | null> {
    if (!redisClient) return memoryGet<T>(key);
    try {
      const data = await redisClient.get(key);
      return data ? (JSON.parse(data) as T) : memoryGet<T>(key);
    } catch (err: any) {
      logger.error(`[REDIS GET ERROR] ${key}: ${err.message}`);
      return memoryGet<T>(key);
    }
  },

  /**
   * Stores a JSON object in Redis and the bounded in-process LRU cache with TTL.
   */
  async set(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    memorySet(key, value, ttlSeconds);
    if (!redisClient) return;
    try {
      await redisClient.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch (err: any) {
      logger.error(`[REDIS SET ERROR] ${key}: ${err.message}`);
    }
  },

  /**
   * Invalidates a specific cache key from both Redis and in-memory LRU.
   */
  async invalidate(key: string): Promise<void> {
    memoryCache.delete(key);
    if (!redisClient) return;
    try {
      await redisClient.del(key);
    } catch (err: any) {
      logger.error(`[REDIS DEL ERROR] ${key}: ${err.message}`);
    }
  },

  /**
   * Invalidates all cache keys matching a glob pattern (`prefix*`).
   */
  async invalidatePattern(pattern: string): Promise<void> {
    const prefix = pattern.replace(/\*+$/, "");
    for (const k of memoryCache.keys()) {
      if (!prefix || k.startsWith(prefix)) {
        memoryCache.delete(k);
      }
    }
    if (!redisClient) return;
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
    } catch (err: any) {
      logger.error(`[REDIS PATTERN DEL ERROR] ${pattern}: ${err.message}`);
    }
  },
};
