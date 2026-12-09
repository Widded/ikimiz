export type RateLimiter = {
  (key: string, now?: number): boolean;
  size: () => number;
};

// shortcut: in-memory IP rate limit, upgrade to a shared store if deployed multi-instance
export function createRateLimiter(options: {
  max: number;
  windowMs: number;
  maxKeys?: number;
}): RateLimiter {
  const hits = new Map<string, number[]>();
  const maxKeys = Math.max(1, options.maxKeys ?? 10_000);

  const limiter = (key: string, now = Date.now()): boolean => {
    const cutoff = now - options.windowMs;
    const recent = (hits.get(key) ?? []).filter((time) => time > cutoff);

    if (recent.length >= options.max) {
      hits.set(key, recent);
      return false;
    }

    if (!hits.has(key) && hits.size >= maxKeys) {
      for (const [otherKey, times] of hits) {
        if (times.every((time) => time <= cutoff)) {
          hits.delete(otherKey);
        }
      }
      while (hits.size >= maxKeys) {
        const oldest = hits.keys().next().value;
        if (oldest === undefined) break;
        hits.delete(oldest);
      }
    }

    recent.push(now);
    hits.set(key, recent);
    return true;
  };

  limiter.size = () => hits.size;
  return limiter;
}
