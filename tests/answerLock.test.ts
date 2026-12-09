import { describe, expect, it } from "vitest";
import { canPickAnswer } from "../src/lib/answerLock";

const base = {
  online: true,
  hasAnswered: false,
  reveal: false,
  selected: null as number | null,
};

describe("cevap kilidi", () => {
  it("yalnızca çevrimiçi, cevaplanmamış ve bekleyen seçim yokken seçim yaptırır", () => {
    expect(canPickAnswer(base)).toBe(true);
    expect(canPickAnswer({ ...base, selected: 2 })).toBe(false);
  });

  it("çevrimdışıyken, cevap verilmişken veya reveal açıkken seçim yaptırmaz", () => {
    expect(canPickAnswer({ ...base, online: false })).toBe(false);
    expect(canPickAnswer({ ...base, hasAnswered: true })).toBe(false);
    expect(canPickAnswer({ ...base, reveal: true })).toBe(false);
  });
});
