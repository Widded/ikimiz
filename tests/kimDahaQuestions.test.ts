import { describe, expect, it } from "vitest";
import { KIM_DAHA_QUESTIONS } from "../server/kimDahaQuestions";

describe("kim daha soru kataloğu", () => {
  it("16 benzersiz soru içerir", () => {
    expect(KIM_DAHA_QUESTIONS).toHaveLength(16);
    expect(new Set(KIM_DAHA_QUESTIONS.map((question) => question.id)).size).toBe(16);
  });

  it("her soruda iki seçenek vardır", () => {
    for (const question of KIM_DAHA_QUESTIONS) {
      expect(question.text.endsWith("?")).toBe(true);
      expect(question.options).toHaveLength(2);
    }
  });
});
