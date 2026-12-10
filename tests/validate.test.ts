import { describe, expect, it } from "vitest";
import {
  normalizeAnswerText,
  normalizeAvatar,
  normalizeBidAmount,
  normalizeChatText,
  normalizeDrawing,
  normalizeCode,
  normalizeGameId,
  normalizeMode,
  normalizeName,
  normalizeOptionIndex,
  normalizeScore,
  normalizeStoryStages,
  normalizeStoryText,
  normalizeStoryWords,
  normalizeToken,
  normalizeVerdict,
} from "../server/validate";

describe("normalizeName", () => {
  it("boşlukları toparlar", () => {
    expect(normalizeName("  Ada   Lovelace ")).toBe("Ada Lovelace");
  });

  it("kontrol karakterlerini boşluğa çevirir", () => {
    expect(normalizeName("Ada\nLovelace")).toBe("Ada Lovelace");
    expect(normalizeName("Ada\tLovelace")).toBe("Ada Lovelace");
  });

  it("2–16 karakter sınırını uygular", () => {
    expect(() => normalizeName("A")).toThrow("2–16");
    expect(() => normalizeName("x".repeat(17))).toThrow("2–16");
    expect(normalizeName("😍😍")).toBe("😍😍");
  });

  it("boş veya metin olmayan değeri reddeder", () => {
    expect(() => normalizeName("   ")).toThrow("2–16");
    expect(() => normalizeName(42)).toThrow("2–16");
  });
});

describe("normalizeCode", () => {
  it("boşluğu temizler ve büyük harfe çevirir", () => {
    expect(normalizeCode(" k7pqa ")).toBe("K7PQA");
  });

  it("geçersiz alfabeyi reddeder", () => {
    expect(() => normalizeCode("K7PQ0")).toThrow("Oda kodu");
    expect(() => normalizeCode("K7PQI")).toThrow("Oda kodu");
    expect(() => normalizeCode("K7PQ")).toThrow("Oda kodu");
    expect(() => normalizeCode(null)).toThrow("Oda kodu");
  });
});

describe("normalizeAvatar", () => {
  it("bilinen avatarı kabul eder", () => {
    expect(normalizeAvatar("bunny")).toBe("bunny");
  });

  it("bilinmeyen avatarı reddeder", () => {
    expect(() => normalizeAvatar("dragon")).toThrow("Avatar");
    expect(() => normalizeAvatar("toString")).toThrow("Avatar");
  });
});

describe("normalizeOptionIndex", () => {
  it("0–3 aralığını kabul eder", () => {
    expect(normalizeOptionIndex(0)).toBe(0);
    expect(normalizeOptionIndex(3)).toBe(3);
  });

  it("aralık dışını reddeder", () => {
    expect(() => normalizeOptionIndex(4)).toThrow("Geçersiz cevap");
    expect(() => normalizeOptionIndex(-1)).toThrow("Geçersiz cevap");
    expect(() => normalizeOptionIndex(1.5)).toThrow("Geçersiz cevap");
    expect(() => normalizeOptionIndex("1")).toThrow("Geçersiz cevap");
  });
});

describe("normalizeGameId", () => {
  it("oynanabilir oyunları kabul eder", () => {
    expect(normalizeGameId("know-me")).toBe("know-me");
    expect(normalizeGameId("frekans")).toBe("frekans");
    expect(normalizeGameId("kim-daha")).toBe("kim-daha");
    expect(normalizeGameId("draw")).toBe("draw");
    expect(normalizeGameId("date")).toBe("date");
    expect(normalizeGameId("story")).toBe("story");
  });

  it("henüz olmayan oyunu reddeder", () => {
    expect(() => normalizeGameId("memory")).toThrow("oynanamıyor");
    expect(() => normalizeGameId(null)).toThrow("oynanamıyor");
  });
});

describe("normalizeMode", () => {
  it("test ve classic modlarını kabul eder", () => {
    expect(normalizeMode("test")).toBe("test");
    expect(normalizeMode("classic")).toBe("classic");
  });

  it("bilinmeyen modu reddeder", () => {
    expect(() => normalizeMode("hard")).toThrow("mod");
    expect(() => normalizeMode(null)).toThrow("mod");
  });
});

describe("normalizeAnswerText", () => {
  it("boşlukları toparlar ve kontrol karakterlerini temizler", () => {
    expect(normalizeAnswerText("  Yaz   mevsimi ")).toBe("Yaz mevsimi");
    expect(normalizeAnswerText("Yaz\nmevsimi")).toBe("Yaz mevsimi");
  });

  it("1–80 karakter sınırını uygular", () => {
    expect(() => normalizeAnswerText("   ")).toThrow("1–80");
    expect(() => normalizeAnswerText("x".repeat(81))).toThrow("1–80");
    expect(normalizeAnswerText("😍")).toBe("😍");
  });

  it("metin olmayan değeri reddeder", () => {
    expect(() => normalizeAnswerText(5)).toThrow("1–80");
  });
});

describe("normalizeChatText", () => {
  it("boşlukları toparlar ve kontrol karakterlerini temizler", () => {
    expect(normalizeChatText("  Seni   çok özledim ")).toBe("Seni çok özledim");
    expect(normalizeChatText("a\nb")).toBe("a b");
  });

  it("1–240 karakter sınırını uygular", () => {
    expect(() => normalizeChatText("   ")).toThrow("1–240");
    expect(() => normalizeChatText("x".repeat(241))).toThrow("1–240");
    expect(normalizeChatText("😍")).toBe("😍");
  });

  it("metin olmayan değeri reddeder", () => {
    expect(() => normalizeChatText(5)).toThrow("1–240");
  });
});

describe("normalizeBidAmount", () => {
  it("1–1000 arası teklifleri kabul eder", () => {
    expect(normalizeBidAmount(1)).toBe(1);
    expect(normalizeBidAmount(20)).toBe(20);
  });

  it("geçersiz teklifleri reddeder", () => {
    expect(() => normalizeBidAmount(0)).toThrow("Teklif");
    expect(() => normalizeBidAmount(1.5)).toThrow("Teklif");
    expect(() => normalizeBidAmount("3")).toThrow("Teklif");
    expect(() => normalizeBidAmount(1001)).toThrow("Teklif");
    expect(() => normalizeBidAmount(null)).toThrow("Teklif");
  });
});

describe("normalizeScore", () => {
  it("1–10 arası puanları kabul eder", () => {
    expect(normalizeScore(1)).toBe(1);
    expect(normalizeScore(10)).toBe(10);
  });

  it("aralık dışı ve ondalık puanları reddeder", () => {
    expect(() => normalizeScore(0)).toThrow("Puan");
    expect(() => normalizeScore(11)).toThrow("Puan");
    expect(() => normalizeScore(5.5)).toThrow("Puan");
    expect(() => normalizeScore("8")).toThrow("Puan");
    expect(() => normalizeScore(null)).toThrow("Puan");
  });
});

describe("normalizeStoryText", () => {
  it("boşlukları toparlar", () => {
    expect(normalizeStoryText("  Bir   sabah  ")).toBe("Bir sabah");
  });

  it("kontrol karakterlerini boşluğa çevirir", () => {
    expect(normalizeStoryText("Bir\nsabah")).toBe("Bir sabah");
  });

  it("1–240 sınırını uygular", () => {
    expect(() => normalizeStoryText("   ")).toThrow("1–240");
    expect(() => normalizeStoryText("x".repeat(241))).toThrow("1–240");
    expect(() => normalizeStoryText(42)).toThrow("1–240");
  });
});

describe("normalizeStoryStages", () => {
  it("2–6 aralığını kabul eder", () => {
    expect(normalizeStoryStages(2)).toBe(2);
    expect(normalizeStoryStages(6)).toBe(6);
  });

  it("aralık dışını reddeder", () => {
    expect(() => normalizeStoryStages(1)).toThrow("2–6");
    expect(() => normalizeStoryStages(7)).toThrow("2–6");
    expect(() => normalizeStoryStages(2.5)).toThrow("2–6");
    expect(() => normalizeStoryStages("4")).toThrow("2–6");
  });
});

describe("normalizeStoryWords", () => {
  it("2 ve 3 değerlerini kabul eder", () => {
    expect(normalizeStoryWords(2)).toBe(2);
    expect(normalizeStoryWords(3)).toBe(3);
  });

  it("diğer değerleri reddeder", () => {
    expect(() => normalizeStoryWords(1)).toThrow("2 veya 3");
    expect(() => normalizeStoryWords(4)).toThrow("2 veya 3");
    expect(() => normalizeStoryWords(2.5)).toThrow("2 veya 3");
    expect(() => normalizeStoryWords("3")).toThrow("2 veya 3");
  });
});

describe("normalizeDrawing", () => {
  it("data URL çizimini kabul eder", () => {
    const image = `data:image/jpeg;base64,${"a".repeat(20)}`;
    expect(normalizeDrawing(image)).toBe(image);
  });

  it("farklı formatı ve aşırı büyük veriyi reddeder", () => {
    expect(() => normalizeDrawing("https://example.com/x.png")).toThrow("format");
    expect(() =>
      normalizeDrawing(`data:image/svg+xml;base64,${"a".repeat(20)}`),
    ).toThrow("format");
    expect(() =>
      normalizeDrawing(`data:image/jpeg;base64,${"a".repeat(300_001)}`),
    ).toThrow("Çizim");
  });
});

describe("normalizeVerdict", () => {
  it("boolean değer kabul eder", () => {
    expect(normalizeVerdict(true)).toBe(true);
    expect(normalizeVerdict(false)).toBe(false);
  });

  it("boolean olmayan değeri reddeder", () => {
    expect(() => normalizeVerdict("true")).toThrow("değerlendirme");
    expect(() => normalizeVerdict(1)).toThrow("değerlendirme");
  });
});

describe("normalizeToken", () => {
  it("32 haneli hex jetonu kabul eder", () => {
    expect(normalizeToken("a".repeat(32))).toBe("a".repeat(32));
  });

  it("hatalı jetonu reddeder", () => {
    expect(() => normalizeToken("abc")).toThrow("Oturum");
    expect(() => normalizeToken("A".repeat(32))).toThrow("Oturum");
    expect(() => normalizeToken(7)).toThrow("Oturum");
  });
});
