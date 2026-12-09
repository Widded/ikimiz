import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../server/questions";

describe("soru havuzu", () => {
  it("24 benzersiz, 4 seçenekli soru içerir", () => {
    expect(QUESTIONS).toHaveLength(24);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(24);
    for (const q of QUESTIONS) {
      expect(q.text.endsWith("?")).toBe(true);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options.every((o) => o.trim().length > 0)).toBe(true);
    }
  });
});
