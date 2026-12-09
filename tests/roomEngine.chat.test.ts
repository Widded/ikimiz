import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../server/questions";
import { RoomEngine } from "../server/roomEngine";

function setup() {
  const engine = new RoomEngine(QUESTIONS, { now: () => 1000 });
  const a = engine.createRoom("Ada", "bunny");
  const b = engine.joinRoom(a.code, "Efe", "bear");
  return { engine, a, b };
}

describe("oda sohbeti", () => {
  it("iki oyuncuya da mesajı anlık state ile verir", () => {
    const { engine, a } = setup();
    const state = engine.sendMessage(a.code, a.playerId, "  Seni çok özledim ");

    expect(state.messages).toHaveLength(1);
    expect(state.messages[0]).toMatchObject({
      playerId: a.playerId,
      text: "Seni çok özledim",
      at: 1000,
    });
    expect(state.messages[0].id).toBeTruthy();
  });

  it("son elli mesajı tutar", () => {
    const { engine, a } = setup();
    for (let index = 0; index < 55; index += 1) {
      engine.sendMessage(a.code, a.playerId, `mesaj ${index}`);
    }
    const messages = engine.getSnapshot(a.code)!.messages;
    expect(messages).toHaveLength(50);
    expect(messages[0].text).toBe("mesaj 5");
    expect(messages[49].text).toBe("mesaj 54");
  });

  it("boş ve uzun mesajı reddeder", () => {
    const { engine, a } = setup();
    expect(() => engine.sendMessage(a.code, a.playerId, "   ")).toThrow("1–240");
    expect(() => engine.sendMessage(a.code, a.playerId, "x".repeat(241))).toThrow(
      "1–240",
    );
  });

  it("oyuncu ayrılınca sohbeti temizler", () => {
    const { engine, a, b } = setup();
    engine.sendMessage(a.code, a.playerId, "kalp");
    expect(engine.getSnapshot(a.code)!.messages).toHaveLength(1);
    engine.leaveRoom(a.code, b.playerId);
    expect(engine.getSnapshot(a.code)!.messages).toEqual([]);
  });

  it("sohbet oyun sırasında da açık kalır", () => {
    const { engine, a } = setup();
    engine.setGame(a.code, a.playerId, "know-me");
    engine.startGame(a.code, a.playerId);
    const state = engine.sendMessage(a.code, a.playerId, "iyi şanslar");
    expect(state.phase).toBe("playing");
    expect(state.messages[0].text).toBe("iyi şanslar");
  });

  it("bilinmeyen oyuncudan gelen mesajı reddeder", () => {
    const { engine, a } = setup();
    expect(() => engine.sendMessage(a.code, "yok", "selam")).toThrow("Oyuncu");
  });
});
