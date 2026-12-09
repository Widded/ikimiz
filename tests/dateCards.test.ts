import { describe, expect, it } from "vitest";
import { DATE_CARDS } from "../server/dateCards";
import type { DateCategory } from "../shared/types";

const CATEGORIES: DateCategory[] = [
  "mekan",
  "aktivite",
  "yeme-icme",
  "romantik",
  "final",
];

describe("randevu kartları", () => {
  it("60 kart, her kategoride 12 benzersiz kart içerir", () => {
    expect(DATE_CARDS).toHaveLength(60);
    for (const category of CATEGORIES) {
      expect(DATE_CARDS.filter((card) => card.category === category)).toHaveLength(
        12,
      );
    }
    expect(new Set(DATE_CARDS.map((card) => card.id)).size).toBe(60);
  });

  it("her kartta başlık, açıklama ve emoji vardır", () => {
    for (const card of DATE_CARDS) {
      expect(card.title.trim().length).toBeGreaterThan(1);
      expect(card.description.trim().length).toBeGreaterThan(3);
      expect(card.emoji.length).toBeGreaterThan(0);
      expect(card.id).toMatch(/^[a-z0-9-]+$/);
    }
  });
});
