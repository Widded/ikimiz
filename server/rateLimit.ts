// shortcut: in-memory IP rate limit, upgrade to a shared store if deployed multi-instance
export function createRateLimiter(options: { max: number; windowMs: number }) {
  const hits = new Map<string, number[]>();

  return (key: string, now = Date.now()): boolean => {
    const cutoff = now - options.windowMs;
    const recent = (hits.get(key) ?? []).filter((time) => time > cutoff);
    if (recent.length >= options.max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}
