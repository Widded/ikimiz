import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KIM_DAHA_QUESTIONS } from "../server/kimDahaQuestions";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

beforeEach(() => {
  vi.useFakeTimers();
  engine = new RoomEngine(QUESTIONS, {
    kimDahaQuestions: KIM_DAHA_QUESTIONS,
    frekansRoundMs: 1000,
  });
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "kim-daha");
  engine.startGame(a.code, a.playerId);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("kim daha oyunu", () => {
  it("iki kişi arasında gizli seçim yapar ve aynı kişiyi seçince uyum verir", () => {
    const started = engine.getSnapshot(a.code)!;
    expect(started.selectedGame).toBe("kim-daha");
    expect(started.subjectId).toBeNull();
    expect(started.question?.options).toHaveLength(2);

    engine.submitAnswer(a.code, a.playerId, 0);
    engine.submitAnswer(a.code, b.playerId, 0);
    vi.advanceTimersByTime(1000);

    const revealed = engine.getSnapshot(a.code)!;
    expect(revealed.reveal).toEqual({
      mode: "kim-daha",
      answers: { [a.playerId]: 0, [b.playerId]: 0 },
      matched: true,
    });
    expect(revealed.frekansSummary?.matched).toBe(1);
  });

  it("farklı kişileri seçince eşleşmemiş sayar", () => {
    engine.submitAnswer(a.code, a.playerId, 0);
    engine.submitAnswer(a.code, b.playerId, 1);
    vi.advanceTimersByTime(1000);

    const revealed = engine.getSnapshot(a.code)!;
    expect(revealed.reveal).toMatchObject({ mode: "kim-daha", matched: false });
    expect(revealed.frekansSummary?.history[0].answers).toEqual({
      [a.playerId]: 0,
      [b.playerId]: 1,
    });
  });

  it("süre içinde seçim değiştirilebilir ve cevapsız tur eşleşmez", () => {
    engine.submitAnswer(a.code, a.playerId, 0);
    engine.submitAnswer(a.code, b.playerId, 0);
    engine.submitAnswer(a.code, a.playerId, 1);
    vi.advanceTimersByTime(1000);
    expect(engine.getSnapshot(a.code)!.reveal).toMatchObject({
      answers: { [a.playerId]: 1, [b.playerId]: 0 },
      matched: false,
    });

    vi.advanceTimersByTime(3200);
    engine.submitAnswer(a.code, a.playerId, 0);
    vi.advanceTimersByTime(1000);
    const missing = engine.getSnapshot(a.code)!;
    expect(missing.reveal).toEqual({
      mode: "kim-daha",
      answers: { [a.playerId]: 0 },
      matched: false,
    });
  });

  it("üçüncü bir seçeneği reddeder", () => {
    expect(() => engine.submitAnswer(a.code, a.playerId, 2)).toThrow("Geçersiz cevap");
  });

  it("kim daha oyununda mod seçimi yoktur", () => {
    expect(() => engine.setMode(a.code, a.playerId, "classic")).toThrow("mod seçimi");
  });

  it("altı tur sonunda uyum özeti verir", () => {
    for (let round = 0; round < 6; round += 1) {
      engine.submitAnswer(a.code, a.playerId, 0);
      engine.submitAnswer(a.code, b.playerId, 0);
      vi.advanceTimersByTime(1000);
      vi.advanceTimersByTime(3200);
    }
    const result = engine.getSnapshot(a.code)!;
    expect(result.phase).toBe("results");
    expect(result.frekansSummary?.matched).toBe(6);
    expect(result.frekansSummary?.history).toHaveLength(6);
  });
});
