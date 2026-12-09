import { describe, expect, it } from "vitest";
import { isFatalRejoinError } from "../src/lib/rejoin";

describe("rejoin hatası sınıflandırması", () => {
  it("oda/oturum kaybını ölümcül sayar", () => {
    expect(isFatalRejoinError("Oda bulunamadı. Kodu kontrol et.")).toBe(true);
    expect(isFatalRejoinError("Oturum bulunamadı. Odaya yeniden katıl.")).toBe(true);
    expect(isFatalRejoinError("Oda kodu geçersiz.")).toBe(true);
    expect(isFatalRejoinError("Oturum bilgisi geçersiz.")).toBe(true);
  });

  it("odaya bağlı olmayan geçici eylem hatasını ölümcül saymaz", () => {
    expect(isFatalRejoinError("Önce bir odaya katıl.")).toBe(false);
    expect(isFatalRejoinError("Çok fazla oda açtın, biraz sonra tekrar dene.")).toBe(false);
    expect(isFatalRejoinError("Şu an cevap verilemez.")).toBe(false);
  });
});
