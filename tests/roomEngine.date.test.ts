import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DATE_CARDS } from "../server/dateCards";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";
import type { DateCard } from "../shared/types";

const CATEGORIES = ["mekan", "aktivite", "yeme-icme", "romantik", "final"] as const;

const TEST_CARDS: DateCard[] = CATEGORIES.flatMap((category) =>
  [1, 2].map((index) => ({
    id: `${category}-${index}`,
    title: `${category} ${index}`,
    description: `${category} açıklama ${index}`,
    category,
    emoji: "💗",
  })),
);

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

function setup(budget = 3, cards: readonly DateCard[] = TEST_CARDS) {
  engine = new RoomEngine(QUESTIONS, {
    dateCards: cards,
    dateBudget: budget,
    dateRevealMs: 500,
  });
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "date");
  engine.startGame(a.code, a.playerId);
}

beforeEach(() => {
  vi.useFakeTimers();
  setup(3);
});

afterEach(() => {
  vi.useRealTimers();
});

function state() {
  return engine.getSnapshot(a.code)!;
}

function finishAuctionsWithBudgetOne() {
  setup(1);
  engine.submitBid(a.code, a.playerId, 1);
  engine.passBid(a.code, b.playerId);
  vi.advanceTimersByTime(500);
  engine.submitBid(a.code, b.playerId, 1);
  engine.passBid(a.code, a.playerId);
  vi.advanceTimersByTime(500);
  expect(state().date?.stage).toBe("rating");
}

describe("20 TL'ye Randevu motoru", () => {
  it("10 kart ve eşit bütçeyle açık artırmayı başlatır", () => {
    const current = state();
    expect(current.selectedGame).toBe("date");
    expect(current.phase).toBe("playing");
    expect(current.date).toMatchObject({
      stage: "auction",
      roundIndex: 0,
      total: 10,
      currentBid: 0,
      highestBidderId: null,
      turnPlayerId: a.playerId,
      passedPlayerIds: [],
    });
    expect(current.date?.budgets).toEqual({
      [a.playerId]: 3,
      [b.playerId]: 3,
    });
    expect(current.date?.collections).toEqual({
      [a.playerId]: [],
      [b.playerId]: [],
    });
    expect(current.date?.card?.id).toBeTruthy();
  });

  it("sırayla artırır ve pas geçenin rakibine kartı son fiyattan verir", () => {
    const firstCardId = state().date!.card!.id;

    const first = engine.submitBid(a.code, a.playerId, 1);
    expect(first.date?.currentBid).toBe(1);
    expect(first.date?.highestBidderId).toBe(a.playerId);
    expect(first.date?.turnPlayerId).toBe(b.playerId);

    const raised = engine.submitBid(a.code, b.playerId, 3);
    expect(raised.date?.currentBid).toBe(3);
    expect(raised.date?.highestBidderId).toBe(b.playerId);
    expect(raised.date?.turnPlayerId).toBe(a.playerId);

    const sold = engine.passBid(a.code, a.playerId);
    expect(sold.phase).toBe("reveal");
    expect(sold.date?.lastResult).toEqual({
      card: expect.objectContaining({ id: firstCardId }),
      winnerPlayerId: b.playerId,
      finalPrice: 3,
    });
    expect(sold.date?.budgets).toEqual({
      [a.playerId]: 3,
      [b.playerId]: 0,
    });
    expect(sold.date?.collections[b.playerId]).toHaveLength(1);
  });

  it("sırası olmayan ve aralık dışı teklifleri reddeder", () => {
    expect(() => engine.submitBid(a.code, a.playerId, 2)).toThrow("Açılış");

    engine.submitBid(a.code, a.playerId, 1);
    expect(() => engine.submitBid(a.code, a.playerId, 2)).toThrow("Sıra");
    expect(() => engine.submitBid(a.code, b.playerId, 5)).toThrow("+1");
    expect(() => engine.submitBid(a.code, b.playerId, 4)).toThrow("Bütçen");
    expect(() => engine.submitBid(a.code, b.playerId, 0)).toThrow("Teklif");
    expect(() => engine.submitBid(a.code, b.playerId, 1.5)).toThrow("Teklif");
  });

  it("açan pas geçerse diğer oyuncu kartı 1 TL'ye alır", () => {
    engine.passBid(a.code, a.playerId);
    const waiting = state();
    expect(waiting.date?.currentBid).toBe(0);
    expect(waiting.date?.turnPlayerId).toBe(b.playerId);
    expect(waiting.date?.passedPlayerIds).toEqual([a.playerId]);

    const sold = engine.submitBid(a.code, b.playerId, 1);
    expect(sold.date?.lastResult).toMatchObject({
      winnerPlayerId: b.playerId,
      finalPrice: 1,
    });
    expect(sold.date?.budgets[b.playerId]).toBe(2);
  });

  it("iki oyuncu da pas geçerse kart satılmadan geçilir", () => {
    const cardId = state().date!.card!.id;
    engine.passBid(a.code, a.playerId);
    const skipped = engine.passBid(a.code, b.playerId);
    expect(skipped.date?.lastResult).toEqual({
      card: expect.objectContaining({ id: cardId }),
      winnerPlayerId: null,
      finalPrice: null,
    });

    vi.advanceTimersByTime(500);
    const next = state();
    expect(next.phase).toBe("playing");
    expect(next.date?.roundIndex).toBe(1);
    expect(next.date?.turnPlayerId).toBe(b.playerId);
  });

  it("teklif turunda süre yoktur", () => {
    engine.submitBid(a.code, a.playerId, 1);
    vi.advanceTimersByTime(60_000);
    const current = state();
    expect(current.phase).toBe("playing");
    expect(current.date?.turnPlayerId).toBe(b.playerId);
    expect(current.date?.currentBid).toBe(1);
  });

  it("sonucu kısa süre gösterip sıradaki karta geçer", () => {
    engine.submitBid(a.code, a.playerId, 1);
    engine.passBid(a.code, b.playerId);
    expect(state().phase).toBe("reveal");

    vi.advanceTimersByTime(499);
    expect(state().phase).toBe("reveal");

    vi.advanceTimersByTime(1);
    const next = state();
    expect(next.phase).toBe("playing");
    expect(next.date?.roundIndex).toBe(1);
    expect(next.date?.currentBid).toBe(0);
    expect(next.date?.turnPlayerId).toBe(b.playerId);
  });

  it("iki bütçe de bitince kalan kartları açmadan puanlamaya geçer", () => {
    setup(1);
    engine.submitBid(a.code, a.playerId, 1);
    engine.passBid(a.code, b.playerId);
    vi.advanceTimersByTime(500);

    engine.submitBid(a.code, b.playerId, 1);
    engine.passBid(a.code, a.playerId);
    vi.advanceTimersByTime(500);

    const finished = state();
    expect(finished.phase).toBe("results");
    expect(finished.date?.stage).toBe("rating");
    expect(finished.date?.roundIndex).toBe(1);
    expect(finished.date?.budgets).toEqual({
      [a.playerId]: 0,
      [b.playerId]: 0,
    });
    expect(finished.date?.card).toBeNull();
  });

  it("60 kartlık katalogdan 10 kartı ikişer kategoriyle dağıtır", () => {
    setup(20, DATE_CARDS);

    for (let round = 0; round < 10; round += 1) {
      const current = state();
      const openerId = current.date!.turnPlayerId!;
      const otherId = openerId === a.playerId ? b.playerId : a.playerId;
      engine.submitBid(a.code, openerId, 1);
      engine.passBid(a.code, otherId);
      vi.advanceTimersByTime(500);
    }

    const finished = state();
    expect(finished.phase).toBe("results");
    expect(finished.date?.stage).toBe("rating");
    const cards = [
      ...(finished.date?.collections[a.playerId] ?? []),
      ...(finished.date?.collections[b.playerId] ?? []),
    ];
    expect(cards).toHaveLength(10);
    expect(new Set(cards.map((card) => card.id)).size).toBe(10);
    for (const category of CATEGORIES) {
      expect(cards.filter((card) => card.category === category)).toHaveLength(2);
    }
  });

  it("bir oyuncunun bütçesi bitse de diğeri oynamaya devam eder", () => {
    setup(2);
    engine.submitBid(a.code, a.playerId, 1);
    engine.submitBid(a.code, b.playerId, 2);
    engine.passBid(a.code, a.playerId);
    vi.advanceTimersByTime(500);

    let current = state();
    expect(current.phase).toBe("playing");
    expect(current.date?.budgets).toEqual({
      [a.playerId]: 2,
      [b.playerId]: 0,
    });

    engine.passBid(a.code, b.playerId);
    engine.submitBid(a.code, a.playerId, 1);
    expect(state().date?.lastResult?.winnerPlayerId).toBe(a.playerId);
    vi.advanceTimersByTime(500);

    current = state();
    expect(current.phase).toBe("playing");
    expect(current.date?.budgets).toEqual({
      [a.playerId]: 1,
      [b.playerId]: 0,
    });

    engine.submitBid(a.code, a.playerId, 1);
    engine.passBid(a.code, b.playerId);
    vi.advanceTimersByTime(500);

    const finished = state();
    expect(finished.phase).toBe("results");
    expect(finished.date?.stage).toBe("rating");
  });

  it("açık artırma sırasında yeniden bağlanma durumu korur", () => {
    engine.submitBid(a.code, a.playerId, 1);
    const rejoined = engine.rejoinRoom(a.code, b.token);
    expect(rejoined.state.date?.currentBid).toBe(1);
    expect(rejoined.state.date?.turnPlayerId).toBe(b.playerId);
    expect(rejoined.state.date?.budgets).toEqual({
      [a.playerId]: 3,
      [b.playerId]: 3,
    });
    expect(rejoined.state.date?.card?.id).toBe(state().date?.card?.id);
  });

  it("oyuncu ayrılınca date durumu sıfırlanır", () => {
    engine.submitBid(a.code, a.playerId, 1);
    const left = engine.leaveRoom(a.code, a.playerId);
    expect(left.state?.phase).toBe("lobby");
    expect(left.state?.date).toBeNull();
    expect(left.state?.selectedGame).toBeNull();
  });

  it("puanları ikisi de verene kadar gizler ve kazananı belirler", () => {
    finishAuctionsWithBudgetOne();

    const afterA = engine.submitDateRating(a.code, a.playerId, 8);
    expect(afterA.date?.stage).toBe("rating");
    expect(afterA.date?.ratings).toBeNull();
    expect(afterA.date?.ratingsSubmitted).toEqual([a.playerId]);

    const afterB = engine.submitDateRating(a.code, b.playerId, 9);
    expect(afterB.date?.stage).toBe("completed");
    expect(afterB.date?.ratings).toEqual({
      [a.playerId]: 8,
      [b.playerId]: 9,
    });
    expect(afterB.date?.winnerPlayerId).toBe(a.playerId);
  });

  it("geçersiz ve ikinci puanı reddeder", () => {
    finishAuctionsWithBudgetOne();

    expect(() => engine.submitDateRating(a.code, a.playerId, 0)).toThrow("Puan");
    expect(() => engine.submitDateRating(a.code, a.playerId, 11)).toThrow("Puan");
    expect(() => engine.submitDateRating(a.code, a.playerId, 5.5)).toThrow("Puan");

    engine.submitDateRating(a.code, a.playerId, 8);
    expect(() => engine.submitDateRating(a.code, a.playerId, 9)).toThrow("zaten");
  });

  it("eşit puanda beraberlik verir", () => {
    finishAuctionsWithBudgetOne();
    engine.submitDateRating(a.code, a.playerId, 8);
    const tied = engine.submitDateRating(a.code, b.playerId, 8);
    expect(tied.date?.stage).toBe("completed");
    expect(tied.date?.winnerPlayerId).toBeNull();
  });

  it("puanlama bitmeden tekrar oyunu ve lobiye dönüşü engeller", () => {
    finishAuctionsWithBudgetOne();
    expect(() => engine.playAgain(a.code, a.playerId)).toThrow("puanlama");
    expect(() => engine.returnToLobby(a.code, a.playerId)).toThrow("puanlama");
  });

  it("tamamlanan oyunda tekrar oynayınca her şeyi sıfırlar", () => {
    finishAuctionsWithBudgetOne();
    engine.submitDateRating(a.code, a.playerId, 8);
    engine.submitDateRating(a.code, b.playerId, 9);

    const again = engine.playAgain(a.code, a.playerId);
    expect(again.phase).toBe("playing");
    expect(again.date?.stage).toBe("auction");
    expect(again.date?.roundIndex).toBe(0);
    expect(again.date?.budgets).toEqual({
      [a.playerId]: 1,
      [b.playerId]: 1,
    });
    expect(again.date?.collections).toEqual({
      [a.playerId]: [],
      [b.playerId]: [],
    });
    expect(again.date?.ratings).toBeNull();
    expect(again.date?.ratingsSubmitted).toEqual([]);
    expect(again.date?.winnerPlayerId).toBeNull();
  });

  it("tamamlanan oyundan lobiye dönünce date durumu temizlenir", () => {
    finishAuctionsWithBudgetOne();
    engine.submitDateRating(a.code, a.playerId, 8);
    engine.submitDateRating(a.code, b.playerId, 9);

    const lobby = engine.returnToLobby(a.code, a.playerId);
    expect(lobby.phase).toBe("lobby");
    expect(lobby.selectedGame).toBeNull();
    expect(lobby.date).toBeNull();
  });

  it("yeniden bağlanma puanlama durumunu korur", () => {
    finishAuctionsWithBudgetOne();
    engine.submitDateRating(a.code, a.playerId, 8);

    const rejoined = engine.rejoinRoom(a.code, b.token);
    expect(rejoined.state.date?.stage).toBe("rating");
    expect(rejoined.state.date?.ratings).toBeNull();
    expect(rejoined.state.date?.ratingsSubmitted).toEqual([a.playerId]);
  });
});
