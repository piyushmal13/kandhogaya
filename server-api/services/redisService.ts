import Redis from "ioredis";
import { config, logger } from "../config";

const getRedisClient = () => {
  // Graceful degradation: If Redis URL is missing, we don't crash, we just bypass caching
  if (!process.env.REDIS_URL && config.isProduction) {
    logger.warn("[REDIS CACHE MISSING]: REDIS_URL not set in production. Bypassing cache.");
  }
  
  if (process.env.REDIS_URL) {
    const client = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      retryStrategy(times) {
        if (times > 3) {
          logger.error("[REDIS CRITICAL]: Connection failed after 3 retries. Degraded to no-cache mode.");
          return null; // Stop retrying
        }
        return Math.min(times * 50, 2000);
      }
    });

    client.on("error", (err) => {
      logger.error(`[REDIS CONNECTION ERROR]: ${err.message}`);
    });

    client.on("connect", () => {
      logger.info("[REDIS CLUSTER CONNECTED]: High-frequency caching initialized.");
    });

    return client;
  }
  return null;
};

export const redisClient = getRedisClient();

export const RedisService = {
  /**
   * Retrieves a parsed JSON object from the Redis cache.
   */
  async get<T>(key: string): Promise<T | null> {
    if (!redisClient) return null;
    try {
      const data = await redisClient.get(key);
      return data ? JSON.parse(data) : null;
    } catch (err: any) {
      logger.error(`[REDIS GET ERROR] ${key}: ${err.message}`);
      return null;
    }
  },

  /**
   * Sets a JSON object in the Redis cache with an expiration time in seconds (TTL).
   */
  async set(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    if (!redisClient) return;
    try {
      await redisClient.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch (err: any) {
      logger.error(`[REDIS SET ERROR] ${key}: ${err.message}`);
    }
  },

  /**
   * Invalidates a specific cache key.
   */
  async invalidate(key: string): Promise<void> {
    if (!redisClient) return;
    try {
      await redisClient.del(key);
    } catch (err: any) {
      logger.error(`[REDIS DEL ERROR] ${key}: ${err.message}`);
    }
  },

  /**
   * Invalidates all cache keys matching a specific pattern.
   */
  async invalidatePattern(pattern: string): Promise<void> {
    if (!redisClient) return;
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
    } catch (err: any) {
      logger.error(`[REDIS PATTERN DEL ERROR] ${pattern}: ${err.message}`);
    }
  }
};
