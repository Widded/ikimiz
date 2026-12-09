import { describe, expect, it } from "vitest";
import { resolveClientIp } from "../server/ip";

describe("istemci IP çözümleme", () => {
  it("proxy zincirinin güvenilen ucunu kullanır", () => {
    expect(
      resolveClientIp("203.0.113.9, 198.51.100.7", "10.0.0.1", 1),
    ).toBe("198.51.100.7");
    expect(
      resolveClientIp("203.0.113.9, 198.51.100.7", "10.0.0.1", 2),
    ).toBe("203.0.113.9");
  });

  it("başlık yoksa veya güvenilen hop sıfırsa soket adresine düşer", () => {
    expect(resolveClientIp(undefined, "10.0.0.1", 1)).toBe("10.0.0.1");
    expect(resolveClientIp("", "10.0.0.1", 1)).toBe("10.0.0.1");
    expect(resolveClientIp("203.0.113.9", "10.0.0.1", 0)).toBe("10.0.0.1");
  });

  it("boşlukları temizler ve aşırı uzun anahtarı sınırlar", () => {
    expect(resolveClientIp(" 203.0.113.9 , 198.51.100.7 ", "10.0.0.1", 1)).toBe(
      "198.51.100.7",
    );
    const long = "a".repeat(200);
    expect(resolveClientIp(long, "10.0.0.1", 1)).toHaveLength(64);
  });
});
