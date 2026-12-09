import { describe, expect, it } from "vitest";
import { DRAW_PROMPTS } from "../server/drawPrompts";

describe("çizim kelimeleri", () => {
  it("en az üç tur için yeterli benzersiz kelime içerir", () => {
    expect(DRAW_PROMPTS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(DRAW_PROMPTS).size).toBe(DRAW_PROMPTS.length);
    expect(DRAW_PROMPTS.every((prompt) => prompt.trim().length > 0)).toBe(true);
  });
});
