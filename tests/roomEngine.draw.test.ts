import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAW_PROMPTS } from "../server/drawPrompts";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";

const IMAGE_A = "data:image/jpeg;base64,AAAA";
const IMAGE_B = "data:image/jpeg;base64,BBBB";

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

beforeEach(() => {
  vi.useFakeTimers();
  engine = new RoomEngine(QUESTIONS, {
    drawPrompts: DRAW_PROMPTS,
    drawRoundMs: 1000,
    drawRevealMs: 500,
  });
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "draw");
  engine.startGame(a.code, a.playerId);
});

afterEach(() => {
  vi.useRealTimers();
});

function roundSnapshot() {
  return engine.getSnapshot(a.code)!;
}

function submitBoth() {
  engine.submitDrawing(a.code, a.playerId, IMAGE_A);
  return engine.submitDrawing(a.code, b.playerId, IMAGE_B);
}

describe("aynı anda çiz", () => {
  it("üç tur için aynı kelimeyi ve süreyi başlatır", () => {
    const state = roundSnapshot();
    expect(state.selectedGame).toBe("draw");
    expect(state.phase).toBe("playing");
    expect(state.draw).toMatchObject({
      roundIndex: 0,
      total: 3,
      submittedPlayerIds: [],
      reveal: null,
      history: null,
    });
    expect(state.draw?.prompt).toBeTruthy();
    expect(state.draw?.endsAt).not.toBeNull();
  });

  it("çizimleri ikisi de gönderene kadar gizler", () => {
    const first = engine.submitDrawing(a.code, a.playerId, IMAGE_A);
    expect(first.draw?.submittedPlayerIds).toEqual([a.playerId]);
    expect(first.draw?.reveal).toBeNull();
    expect(JSON.stringify(first)).not.toContain(IMAGE_A);

    const revealed = engine.submitDrawing(a.code, b.playerId, IMAGE_B);
    expect(revealed.phase).toBe("reveal");
    expect(revealed.draw?.reveal).toEqual({
      prompt: expect.any(String),
      drawings: { [a.playerId]: IMAGE_A, [b.playerId]: IMAGE_B },
    });
  });

  it("süre dolunca eksik çizimle de reveal yapar", () => {
    engine.submitDrawing(a.code, a.playerId, IMAGE_A);
    vi.advanceTimersByTime(1000);
    const revealed = roundSnapshot();
    expect(revealed.phase).toBe("reveal");
    expect(revealed.draw?.reveal?.drawings).toEqual({ [a.playerId]: IMAGE_A });
  });

  it("üç tur sonunda galeri ve sonuç verir", () => {
    submitBoth();
    vi.advanceTimersByTime(500);
    expect(roundSnapshot().draw?.roundIndex).toBe(1);
    submitBoth();
    vi.advanceTimersByTime(500);
    expect(roundSnapshot().draw?.roundIndex).toBe(2);
    submitBoth();
    vi.advanceTimersByTime(500);

    const result = roundSnapshot();
    expect(result.phase).toBe("results");
    expect(result.draw?.history).toHaveLength(3);
    expect(result.draw?.roundIndex).toBeNull();
    expect(result.draw?.reveal).toBeNull();
    expect(new Set(result.draw?.history?.map((entry) => entry.prompt)).size).toBe(3);
  });

  it("aynı çizimi iki kez göndermeyi ve seçenekli cevabı reddeder", () => {
    engine.submitDrawing(a.code, a.playerId, IMAGE_A);
    expect(() => engine.submitDrawing(a.code, a.playerId, IMAGE_B)).toThrow(
      "zaten",
    );
    expect(() => engine.submitAnswer(a.code, b.playerId, 0)).toThrow(
      "seçenekli",
    );
  });

  it("yeniden oyunda galeriyi sıfırlar", () => {
    for (let round = 0; round < 3; round += 1) {
      submitBoth();
      vi.advanceTimersByTime(500);
    }
    expect(roundSnapshot().phase).toBe("results");
    engine.playAgain(a.code, a.playerId);
    const state = roundSnapshot();
    expect(state.phase).toBe("playing");
    expect(state.draw?.roundIndex).toBe(0);
    expect(state.draw?.history).toBeNull();
    expect(state.draw?.submittedPlayerIds).toEqual([]);
  });
});
