import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

beforeEach(() => {
  vi.useFakeTimers();
  engine = new RoomEngine(QUESTIONS);
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "know-me");
  engine.setMode(a.code, a.playerId, "classic");
  engine.startGame(a.code, a.playerId);
});

afterEach(() => {
  vi.useRealTimers();
});

function guessAndJudge(correct = true) {
  const state = engine.getSnapshot(a.code)!;
  const subjectId = state.subjectId!;
  const guesserId = state.players.find((p) => p.id !== subjectId)!.id;
  engine.submitTextAnswer(a.code, guesserId, "tahmin");
  return engine.judgeAnswer(a.code, subjectId, correct);
}

describe("klasik mod", () => {
  it("konu olan kişi cevap yazamaz", () => {
    expect(() =>
      engine.submitTextAnswer(a.code, a.playerId, "benim cevabım"),
    ).toThrow("Konu olan");
    expect(engine.getSnapshot(a.code)!.phase).toBe("playing");
  });

  it("tahmin eden yazınca tahmin hemen açılır, konu karar verir", () => {
    const revealed = engine.submitTextAnswer(a.code, b.playerId, "  Kahve  ");

    expect(revealed.phase).toBe("reveal");
    expect(revealed.answeredPlayerIds).toEqual([b.playerId]);
    expect(revealed.reveal).toMatchObject({
      mode: "classic",
      subjectId: a.playerId,
      guesserId: b.playerId,
      guesserAnswer: "Kahve",
      correct: null,
    });
    expect(revealed.reveal).not.toHaveProperty("subjectAnswer");
    expect(revealed.players.every((p) => p.score === 0)).toBe(true);

    vi.advanceTimersByTime(10000);
    expect(engine.getSnapshot(a.code)!.phase).toBe("reveal");

    const judged = engine.judgeAnswer(a.code, a.playerId, true);
    expect(judged.reveal).toMatchObject({ correct: true });
    expect(judged.players.find((p) => p.id === b.playerId)!.score).toBe(1);

    vi.advanceTimersByTime(3200);
    expect(engine.getSnapshot(a.code)!.roundIndex).toBe(1);
    expect(engine.getSnapshot(a.code)!.phase).toBe("playing");
  });

  it("bilemedi denince puan vermez", () => {
    const judged = guessAndJudge(false);
    expect(judged.reveal).toMatchObject({ correct: false });
    expect(judged.players.every((p) => p.score === 0)).toBe(true);
  });

  it("ikinci tahmini, tahmin edenin karar vermesini ve erken kararı reddeder", () => {
    expect(() => engine.judgeAnswer(a.code, a.playerId, true)).toThrow("değerlendirilecek");

    engine.submitTextAnswer(a.code, b.playerId, "Kahve");
    expect(() => engine.submitTextAnswer(a.code, b.playerId, "Çay")).toThrow("cevap verilemez");
    expect(() => engine.judgeAnswer(a.code, b.playerId, true)).toThrow("konu");

    const judged = engine.judgeAnswer(a.code, a.playerId, true);
    expect(judged.reveal).toMatchObject({ correct: true });
  });

  it("moda uygun olmayan cevap yöntemini reddeder", () => {
    expect(() => engine.submitAnswer(a.code, b.playerId, 0)).toThrow("yazmalısın");

    const c = engine.createRoom("Can", "cat");
    engine.joinRoom(c.code, "Deniz", "fox");
    engine.setGame(c.code, c.playerId, "know-me");
    engine.setMode(c.code, c.playerId, "test");
    engine.startGame(c.code, c.playerId);
    expect(() => engine.submitTextAnswer(c.code, c.playerId, "Yaz")).toThrow("seçeneklerden");
  });

  it("modu yalnızca oda sahibi ve yalnızca lobide/sonuçta değiştirir", () => {
    expect(engine.getSnapshot(a.code)!.mode).toBe("classic");
    expect(() => engine.setMode(a.code, b.playerId, "test")).toThrow("oda sahibi");
    expect(() => engine.setMode(a.code, a.playerId, "test")).toThrow("değiştirilemez");
  });

  it("sonuçta mod değiştirilip yeni tur o modda başlar", () => {
    guessAndJudge(true);

    for (let round = 1; round < 6; round += 1) {
      vi.advanceTimersByTime(3200);
      guessAndJudge(true);
    }
    vi.advanceTimersByTime(3200);
    expect(engine.getSnapshot(a.code)!.phase).toBe("results");

    const switched = engine.setMode(a.code, a.playerId, "test");
    expect(switched.mode).toBe("test");
    engine.playAgain(a.code, a.playerId);
    expect(engine.getSnapshot(a.code)!.mode).toBe("test");
    expect(engine.getSnapshot(a.code)!.phase).toBe("playing");
  });
});
