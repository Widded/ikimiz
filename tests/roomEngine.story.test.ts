import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

function setup(stages = 4, words = 3) {
  engine = new RoomEngine(QUESTIONS, { storyRoundMs: 500 });
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "story");
  if (stages !== 4) engine.setStoryStages(a.code, a.playerId, stages);
  if (words !== 3) engine.setStoryWords(a.code, a.playerId, words);
  engine.startGame(a.code, a.playerId);
}

beforeEach(() => {
  vi.useFakeTimers();
  setup();
});

afterEach(() => {
  vi.useRealTimers();
});

function state() {
  return engine.getSnapshot(a.code)!;
}

function submitBoth(textA = "Ada cümlesi", textB = "Efe cümlesi") {
  engine.submitStory(a.code, a.playerId, textA);
  return engine.submitStory(a.code, b.playerId, textB);
}

describe("Hikâye Zinciri motoru", () => {
  it("iki hikâye ve varsayılan ayarlarla başlar", () => {
    const current = state();
    expect(current.selectedGame).toBe("story");
    expect(current.phase).toBe("playing");
    expect(current.storyStages).toBe(4);
    expect(current.storyWords).toBe(3);
    expect(current.story).toMatchObject({
      stage: 0,
      total: 4,
      completed: false,
      results: null,
      submittedPlayerIds: [],
    });
    expect(current.story?.previews).toHaveLength(2);
    expect(current.story?.previews.every((preview) => preview.snippet === null)).toBe(
      true,
    );
    expect(current.story?.endsAt).not.toBeNull();
  });

  it("karşı tarafın cümlesini ve tam hikâyeyi yazma sırasında gizler", () => {
    engine.submitStory(
      a.code,
      a.playerId,
      "Bir sabah deniz kenarında yürüdük",
    );
    const afterA = state();
    expect(afterA.story?.submittedPlayerIds).toEqual([a.playerId]);
    expect(JSON.stringify(afterA)).not.toContain("Bir sabah");

    engine.submitStory(a.code, b.playerId, "Güneş yeni doğuyordu");
    const next = state();
    expect(next.story?.stage).toBe(1);
    expect(next.story?.submittedPlayerIds).toEqual([]);
    expect(next.story?.results).toBeNull();
    expect(next.story?.previews[0]?.snippet).toBe("deniz kenarında yürüdük");
    expect(next.story?.previews[1]?.snippet).toBe("Güneş yeni doğuyordu");
    expect(JSON.stringify(next)).not.toContain("Bir sabah deniz kenarında yürüdük");
  });

  it("iki aşamada hikâyeleri tamamlar ve yazarları doğru eşleştirir", () => {
    setup(2, 3);
    submitBoth("Bir sabah deniz kenarında yürüdük", "Güneş yeni doğuyordu");
    expect(state().story?.stage).toBe(1);

    const finished = submitBoth(
      "Kuşlar da bize eşlik etti",
      "Sonra kahve içmeye gittik",
    );
    expect(finished.phase).toBe("results");
    expect(finished.story?.stage).toBe(2);
    expect(finished.story?.completed).toBe(true);
    expect(finished.story?.endsAt).toBeNull();

    const results = finished.story?.results ?? [];
    expect(results).toHaveLength(2);
    expect(results[0].ownerId).toBe(a.playerId);
    expect(results[0].sentences).toEqual([
      { authorId: a.playerId, text: "Bir sabah deniz kenarında yürüdük" },
      { authorId: b.playerId, text: "Sonra kahve içmeye gittik" },
    ]);
    expect(results[1].ownerId).toBe(b.playerId);
    expect(results[1].sentences).toEqual([
      { authorId: b.playerId, text: "Güneş yeni doğuyordu" },
      { authorId: a.playerId, text: "Kuşlar da bize eşlik etti" },
    ]);
  });

  it("süre dolunca eksik cümleyi üç nokta ile tamamlar", () => {
    setup(2, 3);
    engine.submitStory(a.code, a.playerId, "Yalnız kalan cümle");
    vi.advanceTimersByTime(500);

    const next = state();
    expect(next.story?.stage).toBe(1);
    expect(next.story?.submittedPlayerIds).toEqual([]);
    expect(next.story?.previews[0]?.snippet).toBe("Yalnız kalan cümle");
    expect(next.story?.previews[1]?.snippet).toBe("…");

    vi.advanceTimersByTime(500);
    const completed = state();
    expect(completed.phase).toBe("results");
    expect(completed.story?.results?.[0].sentences[1].text).toBe("…");
  });

  it("iki oyuncu da erken gönderince süre beklemez", () => {
    const next = submitBoth("Ada", "Efe");
    expect(next.story?.stage).toBe(1);
    expect(next.story?.endsAt).not.toBeNull();
    expect(next.story?.submittedPlayerIds).toEqual([]);
  });

  it("aynı aşamada ikinci gönderimi ve geçersiz metni reddeder", () => {
    engine.submitStory(a.code, a.playerId, "İlk cümle");
    expect(() =>
      engine.submitStory(a.code, a.playerId, "İkinci cümle"),
    ).toThrow("zaten");
    expect(() => engine.submitStory(a.code, b.playerId, "   ")).toThrow("1–240");
    expect(() =>
      engine.submitStory(a.code, b.playerId, "x".repeat(241)),
    ).toThrow("1–240");
  });

  it("ayarları yalnızca host değiştirir ve yeni oyunda kullanır", () => {
    setup(2, 3);
    submitBoth("Bir", "İki");
    submitBoth("Üç", "Dört");
    expect(state().phase).toBe("results");

    expect(() => engine.setStoryStages(a.code, b.playerId, 5)).toThrow(
      "oda sahibi",
    );
    expect(() => engine.setStoryStages(a.code, a.playerId, 1)).toThrow("2–6");
    expect(() => engine.setStoryStages(a.code, a.playerId, 7)).toThrow("2–6");
    expect(() => engine.setStoryWords(a.code, a.playerId, 1)).toThrow("2 veya 3");
    expect(() => engine.setStoryWords(a.code, a.playerId, 4)).toThrow("2 veya 3");

    const updated = engine.setStoryStages(a.code, a.playerId, 3);
    expect(updated.storyStages).toBe(3);
    expect(engine.setStoryWords(a.code, a.playerId, 2).storyWords).toBe(2);

    const again = engine.playAgain(a.code, a.playerId);
    expect(again.phase).toBe("playing");
    expect(again.story?.stage).toBe(0);
    expect(again.story?.total).toBe(3);
    expect(again.story?.results).toBeNull();
    expect(again.storyStages).toBe(3);
    expect(again.storyWords).toBe(2);
  });

  it("yazma sırasında yeniden bağlanma durumu korur", () => {
    engine.submitStory(a.code, a.playerId, "Gizli kalacak cümle");
    const rejoined = engine.rejoinRoom(a.code, b.token);
    expect(rejoined.state.story?.stage).toBe(0);
    expect(rejoined.state.story?.submittedPlayerIds).toEqual([a.playerId]);
    expect(rejoined.state.story?.previews[0]?.snippet).toBeNull();
    expect(JSON.stringify(rejoined.state)).not.toContain("Gizli kalacak cümle");
  });

  it("oyuncu ayrılınca hikâye temizlenir, ayarlar kalır", () => {
    setup(2, 2);
    const left = engine.leaveRoom(a.code, a.playerId);
    expect(left.state?.phase).toBe("lobby");
    expect(left.state?.story).toBeNull();
    expect(left.state?.storyStages).toBe(2);
    expect(left.state?.storyWords).toBe(2);
  });
});
