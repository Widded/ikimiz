import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { RoomSnapshot } from "../shared/types";
import { StoryGame, StorySettings } from "../src/screens/StoryScreens";

function snapshot(): RoomSnapshot {
  return {
    code: "ABCDE",
    mode: "test",
    selectedGame: "story",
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
    roundIndex: 1,
    roundEndsAt: Date.now() + 60_000,
    subjectId: null,
    question: null,
    answeredPlayerIds: [],
    reveal: null,
    frekansSummary: null,
    draw: null,
    date: null,
    story: {
      stage: 1,
      total: 4,
      previews: [
        {
          ownerId: "p1",
          snippet: "deniz kenarında yürüdük",
        },
        {
          ownerId: "p2",
          snippet: "Güneş yeni doğuyordu",
        },
      ],
      results: null,
      submittedPlayerIds: [],
      endsAt: Date.now() + 60_000,
      completed: false,
    },
    storyStages: 4,
    storyWords: 3,
  };
}

const noop = () => {};

describe("Hikâye Zinciri arayüzü", () => {
  it("yazma ekranında yalnızca son kelimeleri ve aşama sayacını gösterir", () => {
    const html = renderToStaticMarkup(
      <StoryGame
        state={snapshot()}
        playerId="p1"
        online
        onLeave={noop}
        onSubmitStory={noop}
        onOpenChat={noop}
        unreadChat={0}
      />,
    );
    expect(html).toContain("Aşama 2 / 4");
    expect(html).toContain("Güneş yeni doğuyordu");
    expect(html).toContain("yalnızca son 3 kelime");
    expect(html).toContain("story-sentence");
    expect(html).not.toContain("Bir sabah deniz kenarında yürüdük");
  });

  it("ayarları host için aktif, misafir için pasif gösterir", () => {
    const host = renderToStaticMarkup(
      <StorySettings
        stages={4}
        words={3}
        isHost
        online
        onSetStages={noop}
        onSetWords={noop}
      />,
    );
    expect(host).toContain("Aşama sayısı");
    expect(host).toContain("son 2 kelime");
    expect(host).toContain("son 3 kelime");
    expect(host).not.toContain("disabled");

    const guest = renderToStaticMarkup(
      <StorySettings
        stages={4}
        words={3}
        isHost={false}
        online
        onSetStages={noop}
        onSetWords={noop}
      />,
    );
    expect(guest).toContain("disabled");
  });
});
