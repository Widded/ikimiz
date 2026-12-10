import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DateCard, RoomSnapshot } from "../shared/types";
import { DateGame } from "../src/screens/DateScreens";

const CARD: DateCard = {
  id: "mekan-sahil-kafesi",
  title: "Sahil Kafesi",
  description: "Köpüklü kahve, dalga sesi.",
  category: "mekan",
  emoji: "☕",
};

function snapshot(budget: number): RoomSnapshot {
  return {
    code: "ABCDE",
    mode: "test",
    selectedGame: "date",
    phase: "playing",
    messages: [],
    players: [
      {
        id: "p1",
        name: "Ada",
        avatar: "bunny",
        connected: true,
        score: 0,
        isHost: true,
      },
      {
        id: "p2",
        name: "Efe",
        avatar: "bear",
        connected: true,
        score: 0,
        isHost: false,
      },
    ],
    roundIndex: 0,
    roundEndsAt: null,
    subjectId: null,
    question: null,
    answeredPlayerIds: [],
    reveal: null,
    frekansSummary: null,
    draw: null,
    date: {
      stage: "auction",
      roundIndex: 0,
      total: 10,
      card: CARD,
      currentBid: 1,
      highestBidderId: "p2",
      turnPlayerId: "p1",
      passedPlayerIds: [],
      budgets: { p1: budget, p2: 5 },
      collections: { p1: [], p2: [] },
      lastResult: null,
      ratingsSubmitted: [],
      ratings: null,
      winnerPlayerId: null,
    },
    story: null,
    storyStages: 4,
    storyWords: 3,
  };
}

const noop = () => {};

function render(budget: number) {
  return renderToStaticMarkup(
    <DateGame
      state={snapshot(budget)}
      playerId="p1"
      online
      onLeave={noop}
      onBid={noop}
      onPass={noop}
      onOpenChat={noop}
      unreadChat={0}
    />,
  );
}

describe("randevu bütçe arayüzü", () => {
  it("bütçesi 0 olan oyuncuya yalnızca pas seçeneği gösterir", () => {
    const html = render(0);
    expect(html).toContain("Pas geç");
    expect(html).toContain("Bütçen bitti");
    expect(html).not.toContain("date-bid-button");
    expect(html).not.toContain("1 TL ile aç");
  });

  it("bütçesi olan oyuncuya artırım düğmelerini gösterir", () => {
    const html = render(5);
    expect(html).toContain("date-bid-button");
    expect(html).toContain("+1");
    expect(html).toContain("+2");
    expect(html).toContain("+3");
    expect(html).toContain("Pas geç");
    expect(html).not.toContain("Bütçen bitti");
  });
});
