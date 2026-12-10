import type { AddressInfo } from "node:net";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import type { AvatarId } from "../shared/avatars";
import type {
  ClientToServerEvents,
  DateCard,
  GameId,
  RoomSnapshot,
  ServerToClientEvents,
} from "../shared/types";
import { createGameServer, type GameServer } from "../server/app";

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type Joined = { code: string; playerId: string; token: string };

const DATE_TEST_CARDS: DateCard[] = (
  ["mekan", "aktivite", "yeme-icme", "romantik", "final"] as const
).flatMap((category) =>
  [1, 2].map((index) => ({
    id: `${category}-${index}`,
    title: `${category} ${index}`,
    description: `${category} açıklama ${index}`,
    category,
    emoji: "💗",
  })),
);

function connect(port: number): Promise<TestSocket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(`http://127.0.0.1:${port}`, {
      transports: ["websocket"],
      forceNew: true,
    }) as unknown as TestSocket;
    const timeout = setTimeout(() => reject(new Error("connect timeout")), 3000);
    socket.once("connect", () => {
      clearTimeout(timeout);
      resolve(socket);
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

function waitForJoined(socket: TestSocket): Promise<Joined> {
  return new Promise((resolve) => socket.once("room:joined", resolve));
}

function waitForError(socket: TestSocket): Promise<string> {
  return new Promise((resolve) =>
    socket.once("room:error", ({ message }) => resolve(message)),
  );
}

function waitForState(
  socket: TestSocket,
  predicate: (state: RoomSnapshot) => boolean,
): Promise<RoomSnapshot> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off("room:state", handler);
      reject(new Error("state timeout"));
    }, 3000);
    const handler = (state: RoomSnapshot) => {
      if (!predicate(state)) return;
      clearTimeout(timeout);
      socket.off("room:state", handler);
      resolve(state);
    };
    socket.on("room:state", handler);
  });
}

describe("Socket.IO sunucusu", () => {
  let server: GameServer;
  let port: number;
  const sockets: TestSocket[] = [];

  async function client(): Promise<TestSocket> {
    const socket = await connect(port);
    sockets.push(socket);
    return socket;
  }

  async function createRoom(socket: TestSocket, name = "Ada", avatar: AvatarId = "bunny") {
    const joined = waitForJoined(socket);
    const state = waitForState(socket, (s) => s.players.length === 1);
    socket.emit("room:create", { name, avatar });
    return { joined: await joined, state: await state };
  }

  async function joinRoom(
    socket: TestSocket,
    code: string,
    name = "Efe",
    avatar: AvatarId = "bear",
  ) {
    const joined = waitForJoined(socket);
    const state = waitForState(socket, (s) => s.players.length === 2);
    socket.emit("room:join", { code, name, avatar });
    return { joined: await joined, state: await state };
  }

  async function selectGame(socket: TestSocket, gameId: GameId = "know-me") {
    const state = waitForState(socket, (s) => s.selectedGame === gameId);
    socket.emit("room:set-game", { gameId });
    return state;
  }

  async function setupSockets() {
    server = createGameServer({
      revealDelayMs: 20,
      frekansRoundMs: 80,
      drawRoundMs: 300,
      drawRevealMs: 30,
      dateCards: DATE_TEST_CARDS,
      dateBudget: 1,
      dateRevealMs: 20,
      storyRoundMs: 500,
    });
    await new Promise<void>((resolve) => server.httpServer.listen(0, resolve));
    port = (server.httpServer.address() as AddressInfo).port;
  }

  afterEach(async () => {
    for (const socket of sockets.splice(0)) {
      socket.close();
    }
    await server.close();
  });

  it("iki istemciyle altı tur oynar, sonuç ve yeniden oyun çalışır", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    const b = await joinRoom(B, a.joined.code);
    await hostSawTwo;

    const C = await client();
    const fullError = waitForError(C);
    C.emit("room:join", {
      code: a.joined.code,
      name: "Üçüncü",
      avatar: "cat",
    });
    expect(await fullError).toContain("dolu");

    await selectGame(A);
    const guestGameError = waitForError(B);
    B.emit("room:set-game", { gameId: "know-me" });
    expect(await guestGameError).toContain("oda sahibi");
    const guestModeError = waitForError(B);
    B.emit("room:set-mode", { mode: "classic" });
    expect(await guestModeError).toContain("oda sahibi");
    const startA = waitForState(A, (s) => s.phase === "playing");
    const startB = waitForState(B, (s) => s.phase === "playing");
    A.emit("game:start");
    const [started, startedB] = await Promise.all([startA, startB]);
    expect(startedB.phase).toBe("playing");
    expect(started.players.map((p) => p.score)).toEqual([0, 0]);

    let state = started;
    for (let round = 0; round < 6; round += 1) {
      const subjectIsA = state.subjectId === a.joined.playerId;
      const subject = subjectIsA ? A : B;
      const guesser = subjectIsA ? B : A;

      const partialP = waitForState(guesser, (s) => s.answeredPlayerIds.length === 1);
      subject.emit("game:answer", { optionIndex: 0 });
      const partial = await partialP;
      expect(partial.reveal).toBeNull();
      expect(Object.hasOwn(partial, "answers")).toBe(false);

      const nextP = waitForState(A, (s) =>
        round < 5
          ? s.phase === "playing" && s.roundIndex === round + 1
          : s.phase === "results",
      );
      const revealP = waitForState(A, (s) => s.phase === "reveal");
      guesser.emit("game:answer", { optionIndex: 0 });

      const reveal = await revealP;
      expect(reveal.reveal).toMatchObject({
        subjectAnswer: 0,
        guesserAnswer: 0,
        correct: true,
      });
      state = await nextP;
    }

    expect(state.phase).toBe("results");
    expect(state.players.map((p) => p.score)).toEqual([3, 3]);
    expect(state.players.map((p) => p.id)).toEqual([
      a.joined.playerId,
      b.joined.playerId,
    ]);

    const againP = waitForState(A, (s) => s.phase === "playing" && s.roundIndex === 0);
    A.emit("game:again");
    const again = await againP;
    expect(again.players.map((p) => p.score)).toEqual([0, 0]);

    const leftP = waitForState(A, (s) => s.phase === "lobby" && s.players.length === 1);
    B.emit("room:leave");
    const left = await leftP;
    expect(left.players[0].id).toBe(a.joined.playerId);
    expect(left.players[0].isHost).toBe(true);
  });

  it("kopan oyuncu jetonla döner ve reveal tamamlanır", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    const b = await joinRoom(B, a.joined.code);
    await hostSawTwo;

    await selectGame(A);
    const startP = waitForState(A, (s) => s.phase === "playing");
    A.emit("game:start");
    await startP;

    const partialP = waitForState(A, (s) => s.answeredPlayerIds.length === 1);
    A.emit("game:answer", { optionIndex: 2 });
    await partialP;

    const disconnectedP = waitForState(
      A,
      (s) => s.players.find((p) => p.id === b.joined.playerId)?.connected === false,
    );
    B.close();
    await disconnectedP;

    const B2 = await client();
    const joinedP = waitForJoined(B2);
    const reconnectedP = waitForState(A, (s) => s.players.every((p) => p.connected));
    B2.emit("room:rejoin", { code: a.joined.code, token: b.joined.token });
    const rejoined = await joinedP;
    expect(rejoined.playerId).toBe(b.joined.playerId);
    await reconnectedP;

    const revealP = waitForState(A, (s) => s.phase === "reveal");
    B2.emit("game:answer", { optionIndex: 2 });
    const reveal = await revealP;
    expect(reveal.reveal).toMatchObject({ correct: true });
  });

  it("frekansı iki cihazda oynatır, uyum özeti ve lobi dönüşü verir", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    await joinRoom(B, a.joined.code);
    await hostSawTwo;
    await selectGame(A, "frekans");

    const startP = waitForState(A, (s) => s.phase === "playing");
    A.emit("game:start");
    const started = await startP;
    expect(started.selectedGame).toBe("frekans");
    expect(started.subjectId).toBeNull();

    let state = started;
    for (let round = 0; round < 6; round += 1) {
      const bothP = waitForState(
        A,
        (s) =>
          round < 5
            ? s.phase === "playing" && s.roundIndex === round + 1
            : s.phase === "results",
      );
      const revealP = waitForState(A, (s) => s.reveal?.mode === "frekans");
      A.emit("game:answer", { optionIndex: 0 });
      B.emit("game:answer", { optionIndex: 0 });
      const reveal = await revealP;
      expect(reveal.reveal).toMatchObject({ mode: "frekans", matched: true });
      state = await bothP;
    }

    expect(state.phase).toBe("results");
    expect(state.frekansSummary?.matched).toBe(6);
    expect(state.frekansSummary?.history).toHaveLength(6);

    const guestLobby = waitForError(B);
    B.emit("game:lobby");
    expect(await guestLobby).toContain("oda sahibi");

    const lobbyP = waitForState(A, (s) => s.phase === "lobby");
    A.emit("game:lobby");
    const lobby = await lobbyP;
    expect(lobby.selectedGame).toBeNull();
    expect(lobby.frekansSummary).toBeNull();
  });

  it("kim daha oyununu iki kişi arasında seçimle oynatır", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    await joinRoom(B, a.joined.code);
    await hostSawTwo;
    await selectGame(A, "kim-daha");

    const startP = waitForState(A, (s) => s.phase === "playing");
    A.emit("game:start");
    const started = await startP;
    expect(started.selectedGame).toBe("kim-daha");
    expect(started.question?.options).toHaveLength(2);

    const invalid = waitForError(B);
    B.emit("game:answer", { optionIndex: 2 });
    expect(await invalid).toContain("Geçersiz");

    const revealP = waitForState(
      A,
      (s) => s.reveal?.mode === "kim-daha",
    );
    A.emit("game:answer", { optionIndex: 0 });
    B.emit("game:answer", { optionIndex: 0 });
    const reveal = await revealP;
    expect(reveal.reveal).toMatchObject({ mode: "kim-daha", matched: true });
    expect(reveal.frekansSummary?.matched).toBe(1);
  });

  it("aynı anda çiz oyununda çizimleri saklar ve reveal eder", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    const b = await joinRoom(B, a.joined.code);
    await hostSawTwo;
    await selectGame(A, "draw");

    const startP = waitForState(A, (s) => s.phase === "playing");
    A.emit("game:start");
    const started = await startP;
    expect(started.selectedGame).toBe("draw");
    expect(started.draw?.prompt).toBeTruthy();

    const partialP = waitForState(
      A,
      (s) => s.draw?.submittedPlayerIds.length === 1,
    );
    const imageA = "data:image/jpeg;base64,AAAA";
    const imageB = "data:image/jpeg;base64,BBBB";
    A.emit("draw:submit", { image: imageA });
    const partial = await partialP;
    expect(partial.draw?.reveal).toBeNull();
    expect(JSON.stringify(partial)).not.toContain(imageA);

    const revealP = waitForState(A, (s) => s.draw?.reveal !== null);
    B.emit("draw:submit", { image: imageB });
    const reveal = await revealP;
    expect(reveal.draw?.reveal?.drawings).toEqual({
      [a.joined.playerId]: imageA,
      [b.joined.playerId]: imageB,
    });
  });

  it("20 TL'ye Randevu açık artırmasını ve puanlamayı yayınlar", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    const b = await joinRoom(B, a.joined.code);
    await hostSawTwo;
    await selectGame(A, "date");

    const startedP = waitForState(
      A,
      (s) => s.phase === "playing" && s.date?.stage === "auction",
    );
    A.emit("game:start");
    const started = await startedP;
    expect(started.date?.budgets).toEqual({
      [a.joined.playerId]: 1,
      [b.joined.playerId]: 1,
    });
    expect(started.date?.turnPlayerId).toBe(a.joined.playerId);

    const bidP = waitForState(
      A,
      (s) =>
        s.date?.currentBid === 1 && s.date?.turnPlayerId === b.joined.playerId,
    );
    A.emit("date:bid", { amount: 1 });
    await bidP;

    const turnError = waitForError(A);
    A.emit("date:bid", { amount: 2 });
    expect(await turnError).toContain("Sıra");

    const soldP = waitForState(
      A,
      (s) =>
        s.phase === "reveal" &&
        s.date?.lastResult?.winnerPlayerId === a.joined.playerId,
    );
    B.emit("date:pass");
    const sold = await soldP;
    expect(sold.date?.lastResult?.finalPrice).toBe(1);
    expect(sold.date?.budgets[a.joined.playerId]).toBe(0);

    const nextP = waitForState(
      A,
      (s) => s.phase === "playing" && s.date?.roundIndex === 1,
    );
    const next = await nextP;
    expect(next.date?.turnPlayerId).toBe(b.joined.playerId);

    const secondBidP = waitForState(
      A,
      (s) =>
        s.date?.currentBid === 1 && s.date?.turnPlayerId === a.joined.playerId,
    );
    B.emit("date:bid", { amount: 1 });
    await secondBidP;

    const ratingP = waitForState(
      A,
      (s) => s.phase === "results" && s.date?.stage === "rating",
    );
    A.emit("date:pass");
    const rating = await ratingP;
    expect(rating.date?.collections[a.joined.playerId]).toHaveLength(1);
    expect(rating.date?.collections[b.joined.playerId]).toHaveLength(1);
    expect(rating.date?.budgets).toEqual({
      [a.joined.playerId]: 0,
      [b.joined.playerId]: 0,
    });

    const afterRatingP = waitForState(
      A,
      (s) => s.date?.ratingsSubmitted.includes(a.joined.playerId) ?? false,
    );
    A.emit("date:rate", { score: 8 });
    const afterRating = await afterRatingP;
    expect(afterRating.date?.ratings).toBeNull();

    const completedP = waitForState(
      A,
      (s) => s.date?.stage === "completed",
    );
    B.emit("date:rate", { score: 9 });
    const completed = await completedP;
    expect(completed.date?.ratings).toEqual({
      [a.joined.playerId]: 8,
      [b.joined.playerId]: 9,
    });
    expect(completed.date?.winnerPlayerId).toBe(a.joined.playerId);
  });

  it("Hikâye Zinciri'nde ayarları, ipucunu ve sonucu yayınlar", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    const b = await joinRoom(B, a.joined.code);
    await hostSawTwo;
    await selectGame(A, "story");

    const stagesP = waitForState(A, (s) => s.storyStages === 2);
    A.emit("room:set-story-stages", { stages: 2 });
    await stagesP;

    const guestError = waitForError(B);
    B.emit("room:set-story-stages", { stages: 3 });
    expect(await guestError).toContain("oda sahibi");

    const wordsP = waitForState(A, (s) => s.storyWords === 2);
    A.emit("room:set-story-words", { words: 2 });
    await wordsP;

    const startedP = waitForState(
      A,
      (s) => s.phase === "playing" && s.story?.stage === 0,
    );
    A.emit("game:start");
    const started = await startedP;
    expect(started.story?.total).toBe(2);
    expect(started.story?.previews).toHaveLength(2);

    const firstP = waitForState(
      A,
      (s) => s.story?.submittedPlayerIds.includes(a.joined.playerId) ?? false,
    );
    A.emit("story:submit", { text: "Bir sabah deniz kenarında yürüdük" });
    const first = await firstP;
    expect(JSON.stringify(first)).not.toContain(
      "Bir sabah deniz kenarında yürüdük",
    );

    const secondP = waitForState(A, (s) => s.story?.stage === 1);
    B.emit("story:submit", { text: "Güneş yeni doğuyordu" });
    const second = await secondP;
    expect(second.story?.previews[0]?.snippet).toBe("kenarında yürüdük");
    expect(second.story?.previews[1]?.snippet).toBe("yeni doğuyordu");
    expect(second.story?.results).toBeNull();
    expect(JSON.stringify(second)).not.toContain(
      "Bir sabah deniz kenarında yürüdük",
    );

    const finishP = waitForState(A, (s) => s.phase === "results");
    A.emit("story:submit", { text: "Kuşlar da bize eşlik etti" });
    B.emit("story:submit", { text: "Sonra kahve içmeye gittik" });
    const finished = await finishP;
    expect(finished.story?.completed).toBe(true);
    expect(finished.story?.results?.[0].sentences).toEqual([
      {
        authorId: a.joined.playerId,
        text: "Bir sabah deniz kenarında yürüdük",
      },
      {
        authorId: b.joined.playerId,
        text: "Sonra kahve içmeye gittik",
      },
    ]);
    expect(finished.story?.results?.[1].sentences).toEqual([
      { authorId: b.joined.playerId, text: "Güneş yeni doğuyordu" },
      { authorId: a.joined.playerId, text: "Kuşlar da bize eşlik etti" },
    ]);
  });

  it("odaya özel sohbeti iki cihaza anlık yayınlar", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    await joinRoom(B, a.joined.code);
    await hostSawTwo;

    const firstA = waitForState(A, (s) => s.messages.length === 1);
    const firstB = waitForState(B, (s) => s.messages.length === 1);
    A.emit("room:chat", { text: "  Selam aşkım  " });
    const [chatA, chatB] = await Promise.all([firstA, firstB]);

    expect(chatA.messages[0]).toMatchObject({
      playerId: a.joined.playerId,
      text: "Selam aşkım",
    });
    expect(chatB.messages[0].text).toBe("Selam aşkım");

    const replyP = waitForState(A, (s) => s.messages.length === 2);
    B.emit("room:chat", { text: "Ben de seni" });
    const reply = await replyP;
    expect(reply.messages[1].text).toBe("Ben de seni");
    expect(reply.messages[1].playerId).not.toBe(a.joined.playerId);
  });

  it("klasik modda yalnız tahmin eden yazar, konu onaylayınca puan verir", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    const b = await joinRoom(B, a.joined.code);
    await hostSawTwo;

    await selectGame(A);
    const modeA = waitForState(A, (s) => s.mode === "classic");
    const modeB = waitForState(B, (s) => s.mode === "classic");
    A.emit("room:set-mode", { mode: "classic" });
    await Promise.all([modeA, modeB]);

    const startP = waitForState(A, (s) => s.phase === "playing");
    A.emit("game:start");
    await startP;

    const subjectError = waitForError(A);
    A.emit("game:answer", { text: "Yaz" });
    expect(await subjectError).toContain("Konu olan");

    const revealP = waitForState(A, (s) => s.phase === "reveal");
    B.emit("game:answer", { text: "  Yaz  " });
    const reveal = await revealP;
    expect(reveal.reveal).toMatchObject({
      mode: "classic",
      subjectId: a.joined.playerId,
      guesserId: b.joined.playerId,
      guesserAnswer: "Yaz",
      correct: null,
    });
    expect(reveal.reveal).not.toHaveProperty("subjectAnswer");
    expect(reveal.answeredPlayerIds).toEqual([b.joined.playerId]);
    expect(reveal.players.every((p) => p.score === 0)).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(server.engine.getSnapshot(a.joined.code)!.phase).toBe("reveal");

    const wrongJudge = waitForError(B);
    B.emit("game:judge", { correct: true });
    expect(await wrongJudge).toContain("konu");

    const judgedP = waitForState(
      A,
      (s) => s.reveal?.mode === "classic" && s.reveal.correct === true,
    );
    const nextP = waitForState(A, (s) => s.phase === "playing" && s.roundIndex === 1);
    A.emit("game:judge", { correct: true });
    const judged = await judgedP;
    expect(judged.players.find((p) => p.id === b.joined.playerId)!.score).toBe(1);
    await nextP;
  });

  it("canlı soket jetonla değiştirilince eski bağlantı düşer ve oyuncu kopuk kalmaz", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    const b = await joinRoom(B, a.joined.code);
    await hostSawTwo;

    const oldDisconnected = new Promise<void>((resolve) => {
      B.once("disconnect", () => resolve());
    });
    const B2 = await client();
    const joined = waitForJoined(B2);
    const connectedAgain = waitForState(
      A,
      (s) => s.players.length === 2 && s.players.every((p) => p.connected),
    );

    B2.emit("room:rejoin", { code: a.joined.code, token: b.joined.token });
    const rejoined = await joined;
    expect(rejoined.playerId).toBe(b.joined.playerId);
    await connectedAgain;
    await oldDisconnected;
    expect(B.connected).toBe(false);

    await selectGame(A);
    const startP = waitForState(A, (s) => s.phase === "playing");
    A.emit("game:start");
    const started = await startP;
    expect(started.players.every((p) => p.connected)).toBe(true);
  });

  it("odadayken yeni oda kuran soket eski odadan temizce ayrılır", async () => {
    await setupSockets();
    const A = await client();
    const B = await client();

    const hostSawTwo = waitForState(A, (s) => s.players.length === 2);
    const a = await createRoom(A);
    await joinRoom(B, a.joined.code);
    await hostSawTwo;

    const oldRoomUpdated = waitForState(
      A,
      (s) => s.players.length === 1 && s.players[0].id === a.joined.playerId,
    );
    const second = await createRoom(B, "Yeni", "fox");
    const oldState = await oldRoomUpdated;

    expect(second.joined.code).not.toBe(a.joined.code);
    expect(oldState.phase).toBe("lobby");
    expect(oldState.players).toHaveLength(1);
    expect(oldState.players[0].isHost).toBe(true);
  });

  it("bozuk payload'ı ve bilinmeyen kodu dostça reddeder", async () => {
    await setupSockets();
    const C = await client();

    const shortName = waitForError(C);
    C.emit("room:create", { name: "A", avatar: "bunny" });
    expect(await shortName).toContain("2–16");

    const badCode = waitForError(C);
    C.emit("room:join", { code: "abc", name: "Deniz", avatar: "cat" });
    expect(await badCode).toContain("Oda kodu");

    const unknownRoom = waitForError(C);
    C.emit("room:join", { code: "ZZZZZ", name: "Deniz", avatar: "cat" });
    expect(await unknownRoom).toContain("bulunamadı");

    const badAvatar = waitForError(C);
    C.emit("room:create", {
      name: "Deniz",
      avatar: "dragon" as AvatarId,
    });
    expect(await badAvatar).toContain("Avatar");

    const health = await fetch(`http://127.0.0.1:${port}/health`);
    expect(await health.json()).toEqual({ ok: true });
  });
});
