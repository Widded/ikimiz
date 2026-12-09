import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

function setup(options = {}) {
  engine = new RoomEngine(QUESTIONS, options);
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "know-me");
}

function pair() {
  const state = engine.getSnapshot(a.code)!;
  const subjectId = state.subjectId!;
  const guesserId = state.players.find((p) => p.id !== subjectId)!.id;
  return { state, subjectId, guesserId };
}

function answerRound(code: string | undefined, subjectAnswer = 0, guesserAnswer = 0) {
  const { subjectId, guesserId } = pair();
  engine.submitAnswer(code ?? a.code, subjectId, subjectAnswer);
  return engine.submitAnswer(code ?? a.code, guesserId, guesserAnswer);
}

beforeEach(() => {
  vi.useFakeTimers();
  setup();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("oyun döngüsü", () => {
  it("oyun seçilmeden başlatılamaz, seçilince başlar", () => {
    const fresh = new RoomEngine(QUESTIONS);
    const x = fresh.createRoom("Ada", "bunny");
    const y = fresh.joinRoom(x.code, "Efe", "bear");
    expect(() => fresh.startGame(x.code, x.playerId)).toThrow("oyun seç");
    expect(() => fresh.setGame(x.code, y.playerId, "know-me")).toThrow("oda sahibi");
    const selected = fresh.setGame(x.code, x.playerId, "know-me");
    expect(selected.selectedGame).toBe("know-me");
    expect(() => fresh.startGame(x.code, x.playerId)).not.toThrow();
  });

  it("iki bağlı oyuncuyla başlar ve sırayla konu olur", () => {
    expect(() => engine.startGame(a.code, a.playerId)).not.toThrow();
    const s = engine.getSnapshot(a.code)!;

    expect(s.phase).toBe("playing");
    expect(s.roundIndex).toBe(0);
    expect(s.subjectId).toBe(a.playerId);
    expect(s.question?.options).toHaveLength(4);
    expect(s.answeredPlayerIds).toEqual([]);
    expect(s.players.map((p) => p.score)).toEqual([0, 0]);

    answerRound(a.code);
    vi.advanceTimersByTime(3200);
    expect(engine.getSnapshot(a.code)!.subjectId).toBe(b.playerId);
    answerRound(a.code);
    vi.advanceTimersByTime(3200);
    expect(engine.getSnapshot(a.code)!.subjectId).toBe(a.playerId);
  });

  it("tek oyuncuyla veya kopuk oyuncuyla başlatılamaz", () => {
    const solo = new RoomEngine(QUESTIONS);
    const lonely = solo.createRoom("Yalnız", "cat");
    expect(() => solo.startGame(lonely.code, lonely.playerId)).toThrow("iki kişi");

    engine.markDisconnected(a.code, b.playerId);
    expect(() => engine.startGame(a.code, a.playerId)).toThrow("iki kişi");
  });

  it("cevapları ikinci cevaba kadar gizler, puanı bir kez artırır", () => {
    engine.startGame(a.code, a.playerId);
    const partial = engine.submitAnswer(a.code, a.playerId, 1);

    expect(partial.phase).toBe("playing");
    expect(partial.reveal).toBeNull();
    expect(partial.answeredPlayerIds).toEqual([a.playerId]);
    expect("answers" in partial).toBe(false);
    expect(JSON.stringify(partial)).not.toContain('"answers"');

    const revealed = engine.submitAnswer(a.code, b.playerId, 1);
    expect(revealed.phase).toBe("reveal");
    expect(revealed.reveal).toEqual({
      mode: "test",
      subjectId: a.playerId,
      guesserId: b.playerId,
      subjectAnswer: 1,
      guesserAnswer: 1,
      correct: true,
    });
    expect(revealed.players.find((p) => p.id === b.playerId)!.score).toBe(1);
    expect(revealed.players.find((p) => p.id === a.playerId)!.score).toBe(0);

    expect(() => engine.submitAnswer(a.code, a.playerId, 2)).toThrow();
    vi.advanceTimersByTime(3200);
    expect(engine.getSnapshot(a.code)!.players.find((p) => p.id === b.playerId)!.score).toBe(1);
  });

  it("yanlış tahminde puan vermez", () => {
    engine.startGame(a.code, a.playerId);
    const revealed = answerRound(a.code, 0, 2);
    expect(revealed.reveal).toMatchObject({ subjectAnswer: 0, guesserAnswer: 2, correct: false });
    expect(revealed.players.every((p) => p.score === 0)).toBe(true);
  });

  it("aynı oyuncunun ikinci cevabını ve aralık dışı cevabı reddeder", () => {
    engine.startGame(a.code, a.playerId);
    engine.submitAnswer(a.code, a.playerId, 0);
    expect(() => engine.submitAnswer(a.code, a.playerId, 1)).toThrow("zaten");
    expect(() => engine.submitAnswer(a.code, b.playerId, 4)).toThrow("Geçersiz cevap");
  });

  it("altı tur sonunda sonuç verir ve yeniden oyunu sıfırdan başlatır", () => {
    engine.startGame(a.code, a.playerId);
    for (let round = 0; round < 6; round += 1) {
      answerRound(a.code, 0, 0);
      vi.advanceTimersByTime(3200);
    }

    let s = engine.getSnapshot(a.code)!;
    expect(s.phase).toBe("results");
    expect(s.roundIndex).toBeNull();
    expect(s.subjectId).toBeNull();
    expect(s.question).toBeNull();
    expect(s.reveal).toBeNull();
    expect(s.players.map((p) => p.score)).toEqual([3, 3]);

    expect(() => engine.playAgain(a.code, a.playerId)).not.toThrow();
    s = engine.getSnapshot(a.code)!;
    expect(s.phase).toBe("playing");
    expect(s.roundIndex).toBe(0);
    expect(s.subjectId).toBe(a.playerId);
    expect(s.players.map((p) => p.score)).toEqual([0, 0]);
    expect(s.answeredPlayerIds).toEqual([]);
  });

  it("results dışında yeniden başlatılamaz", () => {
    expect(() => engine.playAgain(a.code, a.playerId)).toThrow();
    engine.startGame(a.code, a.playerId);
    expect(() => engine.playAgain(a.code, a.playerId)).toThrow();
  });

  it("aynı odada yirmi dört soru tükenene kadar tekrar etmez", () => {
    engine.startGame(a.code, a.playerId);
    const seen: string[] = [];

    for (let game = 0; game < 4; game += 1) {
      for (let round = 0; round < 6; round += 1) {
        const { state, subjectId, guesserId } = pair();
        seen.push(state.question!.id);
        engine.submitAnswer(a.code, subjectId, 0);
        engine.submitAnswer(a.code, guesserId, 0);
        vi.advanceTimersByTime(3200);
      }
      expect(engine.getSnapshot(a.code)!.phase).toBe("results");
      if (game < 3) engine.playAgain(a.code, a.playerId);
    }

    expect(seen).toHaveLength(24);
    expect(new Set(seen).size).toBe(24);
  });

  it("auto advance yalnızca bir kez ve süre dolunca çalışır", () => {
    const advanced: string[] = [];
    engine = new RoomEngine(QUESTIONS, { onAutoAdvance: (code) => advanced.push(code) });
    a = engine.createRoom("Ada", "bunny");
    b = engine.joinRoom(a.code, "Efe", "bear");
    engine.setGame(a.code, a.playerId, "know-me");
    engine.startGame(a.code, a.playerId);
    answerRound(a.code);

    expect(advanced).toEqual([]);
    vi.advanceTimersByTime(3199);
    expect(advanced).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(advanced).toEqual([a.code]);
    vi.advanceTimersByTime(10000);
    expect(advanced).toEqual([a.code]);
  });

  it("reveal sırasında ayrılınca zamanlayıcı hayalet tur üretmez", () => {
    const advanced: string[] = [];
    engine = new RoomEngine(QUESTIONS, { onAutoAdvance: (code) => advanced.push(code) });
    a = engine.createRoom("Ada", "bunny");
    b = engine.joinRoom(a.code, "Efe", "bear");
    engine.setGame(a.code, a.playerId, "know-me");
    engine.startGame(a.code, a.playerId);
    answerRound(a.code);
    expect(engine.getSnapshot(a.code)!.phase).toBe("reveal");

    engine.leaveRoom(a.code, b.playerId);
    vi.advanceTimersByTime(10000);

    const s = engine.getSnapshot(a.code)!;
    expect(s.phase).toBe("lobby");
    expect(s.roundIndex).toBeNull();
    expect(s.players).toHaveLength(1);
    expect(advanced).toEqual([]);
  });

  it("reveal sırasında dönen oyuncu reveal'i korur ve tek kez ilerler", () => {
    engine.startGame(a.code, a.playerId);
    const revealed = answerRound(a.code, 0, 0);
    expect(revealed.phase).toBe("reveal");

    engine.markDisconnected(a.code, b.playerId);
    engine.rejoinRoom(a.code, b.token);

    let s = engine.getSnapshot(a.code)!;
    expect(s.phase).toBe("reveal");
    expect(s.reveal).toEqual(revealed.reveal);

    vi.advanceTimersByTime(3200);
    s = engine.getSnapshot(a.code)!;
    expect(s.phase).toBe("playing");
    expect(s.roundIndex).toBe(1);

    vi.advanceTimersByTime(5000);
    expect(engine.getSnapshot(a.code)!.roundIndex).toBe(1);
  });

  it("skorlu reveal sırasında ayrılma skorları sıfırlar", () => {
    engine.startGame(a.code, a.playerId);
    answerRound(a.code, 0, 0);
    vi.advanceTimersByTime(3200);
    const scored = answerRound(a.code, 1, 1);
    expect(scored.players.find((p) => p.id === a.playerId)!.score).toBe(1);

    engine.leaveRoom(a.code, b.playerId);
    const s = engine.getSnapshot(a.code)!;
    expect(s.phase).toBe("lobby");
    expect(s.players).toHaveLength(1);
    expect(s.players[0].score).toBe(0);
    expect(s.reveal).toBeNull();
  });

  it("oyun sırasında kopan oyuncu jetonla dönünce oyun kaldığı yerden sürer", () => {
    engine.startGame(a.code, a.playerId);
    engine.submitAnswer(a.code, a.playerId, 2);
    engine.markDisconnected(a.code, b.playerId);

    let s = engine.getSnapshot(a.code)!;
    expect(s.phase).toBe("playing");
    expect(s.answeredPlayerIds).toEqual([a.playerId]);
    expect(s.players.find((p) => p.id === b.playerId)!.connected).toBe(false);

    engine.rejoinRoom(a.code, b.token);
    s = engine.submitAnswer(a.code, b.playerId, 2);
    expect(s.phase).toBe("reveal");
    expect(s.reveal).toMatchObject({ correct: true });
  });
});
