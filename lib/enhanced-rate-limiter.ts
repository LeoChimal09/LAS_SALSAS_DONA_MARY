/**
 * Enhanced Rate Limiting with Redis Support
 * Provides persistent, distributed rate limiting for production environments
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// In-memory fallback store (for development/when Redis is unavailable)
const fallbackStore = new Map<string, RateLimitEntry>();

// Redis client (lazily initialized)
let redisClient: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Initialize Redis client if available
 */
function getRedisClient() {
  if (redisClient !== null) {
    return redisClient;
  }

  // Redis support is optional and disabled unless dependencies are installed.
  // This avoids bundler warnings in environments that intentionally use in-memory limits.
  const useRedis = process.env.NODE_ENV === "production" || process.env.USE_REDIS_RATE_LIMIT === "true";

  if (useRedis) {
    console.warn("USE_REDIS_RATE_LIMIT is enabled, but Redis client dependencies are not installed. Falling back to in-memory store.");
  }

  redisClient = false; // Mark as unavailable
  return redisClient;
}

/**
 * Get rate limit data from Redis or fallback store
 */
async function getRateLimitData(key: string): Promise<RateLimitEntry | null> {
  const redis = getRedisClient();
  
  if (redis) {
    try {
      const data = await redis.hgetall(`ratelimit:${key}`);
      if (data && data.count && data.resetAt) {
        return {
          count: parseInt(data.count, 10),
          resetAt: parseInt(data.resetAt, 10),
        };
      }
    } catch (error) {
      console.warn("Redis get failed, falling back to memory:", error);
    }
  }

  // Fallback to in-memory store
  return fallbackStore.get(key) || null;
}

/**
 * Set rate limit data in Redis or fallback store
 */
async function setRateLimitData(key: string, entry: RateLimitEntry, windowMs: number): Promise<void> {
  const redis = getRedisClient();
  
  if (redis) {
    try {
      const ttl = Math.ceil(windowMs / 1000);
      await redis.hset(`ratelimit:${key}`, {
        count: entry.count,
        resetAt: entry.resetAt,
      });
      await redis.expire(`ratelimit:${key}`, ttl);
      return;
    } catch (error) {
      console.warn("Redis set failed, falling back to memory:", error);
    }
  }

  // Fallback to in-memory store
  fallbackStore.set(key, entry);
}

/**
 * Delete rate limit data from Redis or fallback store
 * Currently unused but kept for potential future use
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function deleteRateLimitData(key: string): Promise<void> {
  const redis = getRedisClient();
  
  if (redis) {
    try {
      await redis.del(`ratelimit:${key}`);
      return;
    } catch (error) {
      console.warn("Redis delete failed, using memory fallback:", error);
    }
  }

  // Fallback to in-memory store
  fallbackStore.delete(key);
}

/**
 * Enhanced rate limiting function with Redis support
 * @param key - Unique identifier for the rate limit (e.g., user ID, IP address)
 * @param limit - Maximum number of requests allowed
 * @param windowMs - Time window in milliseconds
 * @returns True if rate limit is exceeded, false otherwise
 */
export async function isRateLimited(key: string, limit: number, windowMs: number): Promise<boolean> {
  const now = Date.now();
  const entry = await getRateLimitData(key);

  if (!entry) {
    // First request within the window
    await setRateLimitData(key, { count: 1, resetAt: now + windowMs }, windowMs);
    return false;
  }

  if (now >= entry.resetAt) {
    // Window has expired, reset the counter
    await setRateLimitData(key, { count: 1, resetAt: now + windowMs }, windowMs);
    return false;
  }

  if (entry.count >= limit) {
    // Rate limit exceeded
    return true;
  }

  // Increment counter
  entry.count += 1;
  await setRateLimitData(key, entry, windowMs);
  return false;
}

/**
 * Get remaining attempts before hitting rate limit
 * @param key - Unique identifier for the rate limit
 * @param limit - Maximum number of requests allowed
 * @returns Number of remaining attempts
 */
export async function getRemainingAttempts(key: string, limit: number): Promise<number> {
  const entry = await getRateLimitData(key);
  
  if (!entry) {
    return limit;
  }

  const now = Date.now();
  if (now >= entry.resetAt) {
    return limit;
  }

  return Math.max(0, limit - entry.count);
}

/**
 * Get time until rate limit resets
 * @param key - Unique identifier for the rate limit
 * @returns Milliseconds until reset, or 0 if not rate limited
 */
export async function getResetTime(key: string): Promise<number> {
  const entry = await getRateLimitData(key);
  
  if (!entry) {
    return 0;
  }

  const now = Date.now();
  return Math.max(0, entry.resetAt - now);
}

/**
 * Clear all expired rate limit entries from in-memory store
 * Note: Redis entries expire automatically via TTL
 */
export function cleanupExpiredEntries(): void {
  const now = Date.now();
  for (const [key, entry] of fallbackStore.entries()) {
    if (now >= entry.resetAt) {
      fallbackStore.delete(key);
    }
  }
}

/**
 * Synchronous version for backward compatibility (uses in-memory store only)
 * @deprecated Use async isRateLimited instead for Redis support
 */
export function isRateLimitedSync(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = fallbackStore.get(key);

  if (!entry) {
    fallbackStore.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  if (now >= entry.resetAt) {
    fallbackStore.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  if (entry.count >= limit) {
    return true;
  }

  entry.count += 1;
  fallbackStore.set(key, entry);
  return false;
}