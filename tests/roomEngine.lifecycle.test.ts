import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../server/questions";
import { RoomEngine } from "../server/roomEngine";

function makeEngine(now = () => 0) {
  return new RoomEngine(QUESTIONS, { now });
}

describe("oda yaşam döngüsü", () => {
  it("oda kurar ve ikinci oyuncuyu alır", () => {
    const engine = makeEngine();
    const a = engine.createRoom("Ada", "bunny");
    const b = engine.joinRoom(a.code, "Efe", "bear");
    const s = engine.getSnapshot(a.code)!;

    expect(a.code).toMatch(/^[A-HJ-NP-Z2-9]{5}$/);
    expect(b.code).toBe(a.code);
    expect(s.phase).toBe("lobby");
    expect(s.players.map((p) => [p.name, p.isHost])).toEqual([
      ["Ada", true],
      ["Efe", false],
    ]);
    expect(s.players.every((p) => p.connected)).toBe(true);
    expect(s.roundIndex).toBeNull();
    expect(s.question).toBeNull();
    expect(JSON.stringify(s)).not.toContain(a.token);
    expect(JSON.stringify(s)).not.toContain(b.token);
  });

  it("benzersiz kodlar üretir", () => {
    const engine = makeEngine();
    const codes = new Set(
      Array.from({ length: 30 }, (_, i) => engine.createRoom(`Oyuncu ${i + 1}`, "cat").code),
    );
    expect(codes.size).toBe(30);
  });

  it("üçüncü oyuncuyu, bilinmeyen odayı ve hatalı jetonu reddeder", () => {
    const engine = makeEngine();
    const a = engine.createRoom("Ada", "bunny");
    const b = engine.joinRoom(a.code, "Efe", "bear");

    expect(() => engine.joinRoom(a.code, "Üçüncü", "cat")).toThrow("dolu");
    expect(() => engine.joinRoom("ZZZZZ", "Kayıp", "cat")).toThrow("bulunamadı");
    expect(() => engine.rejoinRoom(a.code, "0".repeat(32))).toThrow("Oturum");
    expect(engine.getSnapshot(a.code)!.players.map((p) => p.id)).toEqual([
      a.playerId,
      b.playerId,
    ]);
  });

  it("kopmayı işaretler ve jetonla geri döndürür", () => {
    const engine = makeEngine();
    const a = engine.createRoom("Ada", "bunny");
    const b = engine.joinRoom(a.code, "Efe", "bear");

    engine.markDisconnected(a.code, b.playerId);
    expect(engine.getSnapshot(a.code)!.players[1].connected).toBe(false);

    const back = engine.rejoinRoom(a.code, b.token);
    expect(back.playerId).toBe(b.playerId);
    expect(back.token).toBe(b.token);
    expect(engine.getSnapshot(a.code)!.players[1].connected).toBe(true);
  });

  it("ayrılan oyuncuyu çıkarır, host'u devreder, son kişide odayı siler", () => {
    const engine = makeEngine();
    const a = engine.createRoom("Ada", "bunny");
    const b = engine.joinRoom(a.code, "Efe", "bear");

    const afterHostLeaves = engine.leaveRoom(a.code, a.playerId);
    expect(afterHostLeaves.closed).toBe(false);
    expect(afterHostLeaves.state!.players).toHaveLength(1);
    expect(afterHostLeaves.state!.players[0].id).toBe(b.playerId);
    expect(afterHostLeaves.state!.players[0].isHost).toBe(true);

    const afterLastLeaves = engine.leaveRoom(a.code, b.playerId);
    expect(afterLastLeaves).toEqual({ state: null, closed: true });
    expect(engine.hasRoom(a.code)).toBe(false);
  });

  it("bilinmeyen oyuncunun ayrılmasını reddeder", () => {
    const engine = makeEngine();
    const a = engine.createRoom("Ada", "bunny");
    expect(() => engine.leaveRoom(a.code, "yok")).toThrow("Oyuncu");
  });

  it("beş dakika boyunca tamamen kopuk odayı temizler, bağlı odayı silmez", () => {
    let now = 0;
    const engine = makeEngine(() => now);
    const a = engine.createRoom("Ada", "bunny");
    const b = engine.joinRoom(a.code, "Efe", "bear");
    const live = engine.createRoom("Can", "fox");

    engine.markDisconnected(a.code, a.playerId);
    engine.markDisconnected(a.code, b.playerId);
    now = 5 * 60 * 1000 - 1;
    engine.cleanup();
    expect(engine.hasRoom(a.code)).toBe(true);

    now = 5 * 60 * 1000;
    engine.cleanup();
    expect(engine.hasRoom(a.code)).toBe(false);
    expect(engine.hasRoom(live.code)).toBe(true);
  });
});
