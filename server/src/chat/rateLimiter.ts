// ============================================================
//  server/src/chat/rateLimiter.ts
//  Sliding-window rate limiter (Prompt 4: max 5 messages per 5 seconds)
// ============================================================

export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
}

export class RateLimiter {
  private timestamps = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(options: RateLimitOptions = { maxRequests: 5, windowMs: 5000 }) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
  }

  /**
   * Checks whether the user can perform an action.
   * If allowed, records the action timestamp and returns { allowed: true }.
   * If exceeded, returns { allowed: false, retryAfterMs }.
   */
  checkAndConsume(key: string, now: number = Date.now()): { allowed: boolean; retryAfterMs?: number } {
    let windowTimes = this.timestamps.get(key);
    if (!windowTimes) {
      windowTimes = [];
      this.timestamps.set(key, windowTimes);
    }

    // Filter out timestamps outside the window
    const windowStart = now - this.windowMs;
    windowTimes = windowTimes.filter((t) => t > windowStart);
    this.timestamps.set(key, windowTimes);

    if (windowTimes.length >= this.maxRequests) {
      const oldestInWindow = windowTimes[0];
      const retryAfterMs = Math.max(0, oldestInWindow + this.windowMs - now);
      return { allowed: false, retryAfterMs };
    }

    windowTimes.push(now);
    return { allowed: true };
  }

  reset(key?: string): void {
    if (key) {
      this.timestamps.delete(key);
    } else {
      this.timestamps.clear();
    }
  }
}
