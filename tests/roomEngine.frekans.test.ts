import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FREKANS_QUESTIONS } from "../server/frekansQuestions";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

function setup() {
  engine = new RoomEngine(QUESTIONS, { frekansQuestions: FREKANS_QUESTIONS });
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "frekans");
  engine.startGame(a.code, a.playerId);
}

beforeEach(() => {
  vi.useFakeTimers();
  setup();
});

afterEach(() => {
  vi.useRealTimers();
});

function answerBoth(first: number, second: number) {
  engine.submitAnswer(a.code, a.playerId, first);
  return engine.submitAnswer(a.code, b.playerId, second);
}

describe("frekans oyunu", () => {
  it("aynı soruya iki cevabı gizler, eşleşince uyum verir", () => {
    const start = engine.getSnapshot(a.code)!;
    expect(start.selectedGame).toBe("frekans");
    expect(start.subjectId).toBeNull();
    expect(start.frekansSummary).toEqual({ matched: 0, total: 6, history: [] });

    const partial = engine.submitAnswer(a.code, a.playerId, 0);
    expect(partial.phase).toBe("playing");
    expect(partial.reveal).toBeNull();
    expect(partial.answeredPlayerIds).toEqual([a.playerId]);

    const revealed = engine.submitAnswer(a.code, b.playerId, 0);
    expect(revealed.phase).toBe("reveal");
    expect(revealed.reveal).toEqual({
      mode: "frekans",
      answers: { [a.playerId]: 0, [b.playerId]: 0 },
      matched: true,
    });
    expect(revealed.frekansSummary?.matched).toBe(1);
    expect(revealed.frekansSummary?.history).toHaveLength(1);
    expect(revealed.players.every((player) => player.score === 0)).toBe(true);
  });

  it("farklı cevapları eşleşmemiş olarak kaydeder", () => {
    const revealed = answerBoth(0, 1);
    expect(revealed.reveal).toMatchObject({ mode: "frekans", matched: false });
    expect(revealed.frekansSummary?.matched).toBe(0);
    expect(revealed.frekansSummary?.history[0].answers).toEqual({
      [a.playerId]: 0,
      [b.playerId]: 1,
    });
  });

  it("altı tur sonunda uyum özeti ve ayrışılan soruları verir", () => {
    const answers = [
      [0, 0],
      [1, 2],
      [2, 2],
      [3, 0],
      [0, 1],
      [2, 2],
    ];

    for (let round = 0; round < 6; round += 1) {
      answerBoth(answers[round][0], answers[round][1]);
      vi.advanceTimersByTime(3200);
    }

    const result = engine.getSnapshot(a.code)!;
    expect(result.phase).toBe("results");
    expect(result.frekansSummary?.matched).toBe(3);
    expect(result.frekansSummary?.total).toBe(6);
    expect(result.frekansSummary?.history).toHaveLength(6);
    expect(
      result.frekansSummary?.history.filter((entry) => !entry.matched),
    ).toHaveLength(3);
    expect(result.frekansSummary?.history[0].question.id).not.toBe(
      result.frekansSummary?.history[1].question.id,
    );
  });

  it("yeniden oyunda özeti sıfırlar", () => {
    answerBoth(0, 0);
    vi.advanceTimersByTime(3200);
    for (let round = 1; round < 6; round += 1) {
      answerBoth(0, 0);
      vi.advanceTimersByTime(3200);
    }
    expect(engine.getSnapshot(a.code)!.phase).toBe("results");
    expect(engine.getSnapshot(a.code)!.frekansSummary?.matched).toBe(6);

    engine.playAgain(a.code, a.playerId);
    const next = engine.getSnapshot(a.code)!;
    expect(next.phase).toBe("playing");
    expect(next.frekansSummary).toEqual({ matched: 0, total: 6, history: [] });
    expect(next.frekansSummary?.history).toHaveLength(0);
  });

  it("frekans oyununda mod ve yazılı cevap yoktur", () => {
    expect(() => engine.setMode(a.code, a.playerId, "classic")).toThrow("mod seçimi");
    expect(() => engine.submitTextAnswer(a.code, a.playerId, "deneme")).toThrow(
      "yazılı cevap",
    );
  });

  it("oda sahibi lobiye dönebilir, misafir dönemez", () => {
    for (let round = 0; round < 6; round += 1) {
      answerBoth(0, 0);
      vi.advanceTimersByTime(3200);
    }
    expect(engine.getSnapshot(a.code)!.phase).toBe("results");
    expect(() => engine.returnToLobby(a.code, b.playerId)).toThrow("oda sahibi");

    const lobby = engine.returnToLobby(a.code, a.playerId);
    expect(lobby.phase).toBe("lobby");
    expect(lobby.selectedGame).toBeNull();
    expect(lobby.frekansSummary).toBeNull();
    expect(lobby.players.every((player) => player.score === 0)).toBe(true);
  });
});
