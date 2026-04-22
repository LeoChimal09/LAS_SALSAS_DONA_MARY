/**
 * Rate Limiter with Enhanced Redis Support
 * 
 * This module provides backward-compatible rate limiting with optional Redis support.
 * For new code, consider using the enhanced async version from enhanced-rate-limiter.ts
 */

import { 
  isRateLimited as isRateLimitedAsync, 
  getRemainingAttempts as getRemainingAttemptsAsync,
  isRateLimitedSync,
  cleanupExpiredEntries
} from "./enhanced-rate-limiter";

// Re-export async versions for new code that can handle async operations
export { isRateLimitedAsync, getRemainingAttemptsAsync };

/**
 * Rate limiting function (backward compatible)
 * Uses Redis if available, falls back to in-memory store
 */
export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  // For synchronous compatibility, use the sync version
  // In production with Redis, consider migrating to async version
  return isRateLimitedSync(key, limit, windowMs);
}

/**
 * Get remaining attempts before hitting rate limit (backward compatible)
 */
export function getRemainingAttempts(key: string, limit: number): number {
  // Synchronous version for backward compatibility
  const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || now >= entry.resetAt) {
    return limit;
  }

  return Math.max(0, limit - entry.count);
}

// Cleanup expired entries periodically
setInterval(cleanupExpiredEntries, 5 * 60 * 1000);