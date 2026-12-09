import { describe, expect, it } from "vitest";
import { createRateLimiter } from "../server/rateLimit";

describe("oda kurma hız sınırı", () => {
  it("pencere içinde limite kadar izin verir", () => {
    const allow = createRateLimiter({ max: 2, windowMs: 1000 });

    expect(allow("1.1.1.1", 0)).toBe(true);
    expect(allow("1.1.1.1", 10)).toBe(true);
    expect(allow("1.1.1.1", 20)).toBe(false);
    expect(allow("1.1.1.1", 900)).toBe(false);
  });

  it("pencere geçince yeniden izin verir", () => {
    const allow = createRateLimiter({ max: 1, windowMs: 1000 });

    expect(allow("1.1.1.1", 0)).toBe(true);
    expect(allow("1.1.1.1", 1001)).toBe(true);
  });

  it("anahtarları birbirinden ayırır", () => {
    const allow = createRateLimiter({ max: 1, windowMs: 1000 });

    expect(allow("1.1.1.1", 0)).toBe(true);
    expect(allow("2.2.2.2", 0)).toBe(true);
    expect(allow("3.3.3.3", 0)).toBe(true);
  });
});
