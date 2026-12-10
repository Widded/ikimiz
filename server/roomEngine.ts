import { randomBytes, randomUUID } from "node:crypto";
import type { AvatarId } from "../shared/avatars";
import { GameError } from "../shared/errors";
import {
  DATE_BUDGET,
  DATE_CARD_COUNT,
  DATE_REVEAL_MS,
  DRAW_REVEAL_MS,
  DRAW_ROUND_MS,
  DRAW_ROUNDS,
  FREKANS_ROUND_MS,
  REVEAL_DELAY_MS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  STORY_HINT_WORDS_DEFAULT,
  STORY_HINT_WORDS_MAX,
  STORY_HINT_WORDS_MIN,
  STORY_MAX_CHARS,
  STORY_ROUND_MS,
  STORY_STAGES_DEFAULT,
  STORY_STAGES_MAX,
  STORY_STAGES_MIN,
  TOTAL_ROUNDS,
  type ChatMessage,
  type DateAuctionResult,
  type DateCard,
  type DateCategory,
  type DateSnapshot,
  type DrawRoundResult,
  type FrekansRoundResult,
  type GameId,
  type GameMode,
  type Phase,
  type Question,
  type Reveal,
  type RoomSnapshot,
  type StoryItem,
  type StorySnapshot,
} from "../shared/types";

type RoomPlayer = {
  id: string;
  name: string;
  avatar: AvatarId;
  token: string;
  connected: boolean;
  score: number;
};

type AnswerValue =
  | { kind: "test"; optionIndex: number }
  | { kind: "classic"; text: string };

type DrawState = {
  roundIndex: number;
  prompts: string[];
  drawings: Record<string, string>;
  endsAt: number | null;
  history: DrawRoundResult[];
};

type DateAuction = {
  roundIndex: number;
  card: DateCard;
  currentBid: number;
  highestBidderId: string | null;
  turnPlayerId: string;
  passedPlayerIds: string[];
};

type DateState = {
  stage: "auction" | "rating" | "completed";
  cards: DateCard[];
  auction: DateAuction | null;
  lastResult: DateAuctionResult | null;
  budgets: Record<string, number>;
  collections: Record<string, DateCard[]>;
  ratings: Record<string, number>;
  ratingsSubmitted: string[];
  history: DateAuctionResult[];
  winnerPlayerId: string | null;
};

type StoryState = {
  stage: number;
  total: number;
  hintWords: number;
  stories: StoryItem[];
  submissions: Record<string, string>;
  endsAt: number | null;
};

type Room = {
  code: string;
  hostId: string;
  mode: GameMode;
  selectedGame: GameId | null;
  players: RoomPlayer[];
  messages: ChatMessage[];
  phase: Phase;
  roundIndex: number | null;
  roundEndsAt: number | null;
  questions: readonly Question[];
  usedQuestionIds: string[];
  subjectId: string | null;
  answers: Record<string, AnswerValue>;
  reveal: Reveal | null;
  frekansHistory: FrekansRoundResult[];
  draw: DrawState | null;
  date: DateState | null;
  story: StoryState | null;
  storyStages: number;
  storyWords: number;
  emptySince: number | null;
};

export type SessionInfo = {
  code: string;
  playerId: string;
  token: string;
  state: RoomSnapshot;
};

export type RoomEngineOptions = {
  now?: () => number;
  revealDelayMs?: number;
  onAutoAdvance?: (code: string) => void;
  frekansQuestions?: readonly Question[];
  kimDahaQuestions?: readonly Question[];
  frekansRoundMs?: number;
  drawPrompts?: readonly string[];
  drawRoundMs?: number;
  drawRevealMs?: number;
  dateCards?: readonly DateCard[];
  dateBudget?: number;
  dateRevealMs?: number;
  storyRoundMs?: number;
};

const EMPTY_ROOM_MS = 5 * 60 * 1000;

export class RoomEngine {
  // shortcut: in-memory rooms, upgrade when persistence/history is requested
  private readonly rooms = new Map<string, Room>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly questions: readonly Question[];
  private readonly frekansQuestions: readonly Question[];
  private readonly kimDahaQuestions: readonly Question[];
  private readonly drawPrompts: readonly string[];
  private readonly dateCards: readonly DateCard[];
  private readonly now: () => number;
  private readonly revealDelayMs: number;
  private readonly frekansRoundMs: number;
  private readonly drawRoundMs: number;
  private readonly drawRevealMs: number;
  private readonly dateBudget: number;
  private readonly dateRevealMs: number;
  private readonly storyRoundMs: number;
  private readonly onAutoAdvance?: (code: string) => void;

  constructor(questions: readonly Question[], options: RoomEngineOptions = {}) {
    this.questions = questions;
    this.frekansQuestions = options.frekansQuestions ?? questions;
    this.kimDahaQuestions = options.kimDahaQuestions ?? questions;
    this.drawPrompts = options.drawPrompts ?? [];
    this.dateCards = options.dateCards ?? [];
    this.now = options.now ?? Date.now;
    this.revealDelayMs = options.revealDelayMs ?? REVEAL_DELAY_MS;
    this.frekansRoundMs = options.frekansRoundMs ?? FREKANS_ROUND_MS;
    this.drawRoundMs = options.drawRoundMs ?? DRAW_ROUND_MS;
    this.drawRevealMs = options.drawRevealMs ?? DRAW_REVEAL_MS;
    this.dateBudget = options.dateBudget ?? DATE_BUDGET;
    this.dateRevealMs = options.dateRevealMs ?? DATE_REVEAL_MS;
    this.storyRoundMs = options.storyRoundMs ?? STORY_ROUND_MS;
    this.onAutoAdvance = options.onAutoAdvance;
  }

  createRoom(name: string, avatar: AvatarId): SessionInfo {
    const code = this.generateCode();
    const player = this.makePlayer(name, avatar);
    const room: Room = {
      code,
      hostId: player.id,
      mode: "test",
      selectedGame: null,
      players: [player],
      messages: [],
      phase: "lobby",
      roundIndex: null,
      roundEndsAt: null,
      questions: [],
      usedQuestionIds: [],
      subjectId: null,
      answers: {},
      reveal: null,
      frekansHistory: [],
      draw: null,
      date: null,
      story: null,
      storyStages: STORY_STAGES_DEFAULT,
      storyWords: STORY_HINT_WORDS_DEFAULT,
      emptySince: null,
    };
    this.rooms.set(code, room);
    return this.session(room, player);
  }

  joinRoom(code: string, name: string, avatar: AvatarId): SessionInfo {
    const room = this.requireRoom(code);
    if (room.players.length >= 2) {
      throw new GameError("Bu oda dolu 💔");
    }
    const player = this.makePlayer(name, avatar);
    room.players.push(player);
    room.emptySince = null;
    return this.session(room, player);
  }

  rejoinRoom(code: string, token: string): SessionInfo {
    const room = this.requireRoom(code);
    const player = room.players.find((p) => p.token === token);
    if (!player) {
      throw new GameError("Oturum bulunamadı. Odaya yeniden katıl.");
    }
    player.connected = true;
    room.emptySince = null;
    return this.session(room, player);
  }

  sendMessage(code: string, playerId: string, text: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    const clean = text.trim();
    if (Array.from(clean).length < 1 || Array.from(clean).length > 240) {
      throw new GameError("Mesaj 1–240 karakter olmalı.");
    }

    room.messages.push({
      id: randomUUID(),
      playerId,
      text: clean,
      at: this.now(),
    });
    if (room.messages.length > 50) {
      room.messages.splice(0, room.messages.length - 50);
    }
    return this.getSnapshot(code)!;
  }

  setGame(code: string, playerId: string, gameId: GameId): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.hostId !== playerId) {
      throw new GameError("Oyunu yalnızca oda sahibi seçebilir.");
    }
    if (room.phase !== "lobby") {
      throw new GameError("Oyun seçimi şu an değiştirilemez.");
    }
    if (room.selectedGame !== gameId) {
      room.usedQuestionIds = [];
    }
    room.selectedGame = gameId;
    return this.getSnapshot(code)!;
  }

  setMode(code: string, playerId: string, mode: GameMode): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.hostId !== playerId) {
      throw new GameError("Modu yalnızca oda sahibi seçebilir.");
    }
    if (room.selectedGame !== "know-me") {
      throw new GameError("Bu oyunda mod seçimi yok.");
    }
    if (room.phase !== "lobby" && room.phase !== "results") {
      throw new GameError("Mod şu an değiştirilemez.");
    }
    room.mode = mode;
    return this.getSnapshot(code)!;
  }

  startGame(code: string, playerId: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.phase !== "lobby") {
      throw new GameError("Oyun şu an başlatılamaz.");
    }
    this.requireTwoConnected(room);
    if (!room.selectedGame) {
      throw new GameError("Başlamak için önce bir oyun seç.");
    }
    this.clearTimer(code);
    this.beginGame(room);
    return this.getSnapshot(code)!;
  }

  submitAnswer(code: string, playerId: string, optionIndex: number): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.selectedGame === "draw") {
      throw new GameError("Bu oyunda seçenekli cevap yok.");
    }
    if (this.isMatchGame(room)) {
      return this.submitFrekansAnswer(code, room, playerId, optionIndex);
    }
    if (room.mode !== "test") {
      throw new GameError("Bu modda cevabı yazmalısın.");
    }
    if (room.phase !== "playing") {
      throw new GameError("Şu an cevap verilemez.");
    }
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
      throw new GameError("Geçersiz cevap.");
    }
    if (room.answers[playerId] !== undefined) {
      throw new GameError("Cevabını zaten verdin 💌");
    }

    room.answers[playerId] = { kind: "test", optionIndex };
    if (Object.keys(room.answers).length < 2) {
      return this.getSnapshot(code)!;
    }

    const subject = room.players[room.roundIndex! % 2];
    const guesser = room.players.find((p) => p.id !== subject.id)!;
    const subjectAnswer = room.answers[subject.id];
    const guesserAnswer = room.answers[guesser.id];
    if (subjectAnswer.kind !== "test" || guesserAnswer.kind !== "test") {
      throw new GameError("Cevaplar bu moda uygun değil.");
    }
    const correct = subjectAnswer.optionIndex === guesserAnswer.optionIndex;
    if (correct) {
      guesser.score += 1;
    }

    room.phase = "reveal";
    room.reveal = {
      mode: "test",
      subjectId: subject.id,
      guesserId: guesser.id,
      subjectAnswer: subjectAnswer.optionIndex,
      guesserAnswer: guesserAnswer.optionIndex,
      correct,
    };
    this.scheduleAdvance(code);
    return this.getSnapshot(code)!;
  }

  submitTextAnswer(code: string, playerId: string, text: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.selectedGame !== "know-me") {
      throw new GameError("Bu oyunda yazılı cevap yok.");
    }
    if (room.mode !== "classic") {
      throw new GameError("Bu modda seçeneklerden birini seçmelisin.");
    }
    if (room.phase !== "playing") {
      throw new GameError("Şu an cevap verilemez.");
    }

    const subject = room.players[room.roundIndex! % 2];
    if (playerId === subject.id) {
      throw new GameError("Konu olan kişi cevap yazmaz; tahmini aşkın yazar.");
    }

    const clean = text.trim();
    if (Array.from(clean).length < 1 || Array.from(clean).length > 80) {
      throw new GameError("Cevap 1–80 karakter olmalı.");
    }
    if (room.answers[playerId] !== undefined) {
      throw new GameError("Cevabını zaten verdin 💌");
    }

    room.answers[playerId] = { kind: "classic", text: clean };
    const guesser = room.players.find((p) => p.id !== subject.id)!;

    room.phase = "reveal";
    room.reveal = {
      mode: "classic",
      subjectId: subject.id,
      guesserId: guesser.id,
      guesserAnswer: clean,
      correct: null,
    };
    return this.getSnapshot(code)!;
  }

  returnToLobby(code: string, playerId: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.hostId !== playerId) {
      throw new GameError("Lobiye yalnızca oda sahibi döndürebilir.");
    }
    if (room.phase !== "results") {
      throw new GameError("Şu an lobiye dönülemez.");
    }
    if (room.selectedGame === "date" && room.date?.stage !== "completed") {
      throw new GameError("Önce puanlamayı tamamlayın.");
    }
    this.clearTimer(code);
    room.phase = "lobby";
    room.roundIndex = null;
    room.roundEndsAt = null;
    room.selectedGame = null;
    room.questions = [];
    room.subjectId = null;
    room.answers = {};
    room.reveal = null;
    room.frekansHistory = [];
    room.draw = null;
    room.date = null;
    room.story = null;
    for (const player of room.players) {
      player.score = 0;
    }
    return this.getSnapshot(code)!;
  }

  judgeAnswer(code: string, playerId: string, correct: boolean): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    const reveal = room.reveal;
    if (room.phase !== "reveal" || reveal?.mode !== "classic") {
      throw new GameError("Şu an değerlendirilecek bir cevap yok.");
    }
    if (reveal.subjectId !== playerId) {
      throw new GameError("Tahmini yalnızca konu olan kişi değerlendirebilir.");
    }
    if (reveal.correct !== null) {
      throw new GameError("Bu tahmin zaten değerlendirildi.");
    }

    if (correct) {
      const guesser = room.players.find((p) => p.id === reveal.guesserId);
      if (guesser) guesser.score += 1;
    }
    reveal.correct = correct;
    this.scheduleAdvance(code);
    return this.getSnapshot(code)!;
  }

  playAgain(code: string, playerId: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.phase !== "results") {
      throw new GameError("Yeni oyun şu an başlatılamaz.");
    }
    if (room.selectedGame === "date" && room.date?.stage !== "completed") {
      throw new GameError("Önce puanlamayı tamamlayın.");
    }
    this.requireTwoConnected(room);
    this.clearTimer(code);
    this.beginGame(room);
    return this.getSnapshot(code)!;
  }

  leaveRoom(
    code: string,
    playerId: string,
  ): { state: RoomSnapshot | null; closed: boolean } {
    const room = this.requireRoom(code);
    const index = room.players.findIndex((p) => p.id === playerId);
    if (index === -1) {
      throw new GameError("Oyuncu bu odada değil.");
    }

    this.clearTimer(code);
    room.players.splice(index, 1);
    room.phase = "lobby";
    room.roundIndex = null;
    room.roundEndsAt = null;
    room.selectedGame = null;
    room.messages = [];
    room.frekansHistory = [];
    room.draw = null;
    room.date = null;
    room.story = null;
    room.questions = [];
    room.subjectId = null;
    room.answers = {};
    room.reveal = null;
    for (const player of room.players) {
      player.score = 0;
    }

    if (room.players.length === 0) {
      this.rooms.delete(code);
      return { state: null, closed: true };
    }

    if (!room.players.some((p) => p.id === room.hostId)) {
      room.hostId = room.players[0].id;
    }
    room.emptySince = room.players.some((p) => p.connected) ? null : this.now();
    return { state: this.getSnapshot(code), closed: false };
  }

  markDisconnected(code: string, playerId: string): RoomSnapshot | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;

    player.connected = false;
    if (room.players.every((p) => !p.connected)) {
      room.emptySince ??= this.now();
    }
    return this.getSnapshot(code);
  }

  getSnapshot(code: string): RoomSnapshot | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    return {
      code: room.code,
      mode: room.mode,
      selectedGame: room.selectedGame,
      phase: room.phase,
      messages: room.messages.map((message) => ({ ...message })),
      roundEndsAt: room.roundEndsAt,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        connected: p.connected,
        score: p.score,
        isHost: p.id === room.hostId,
      })),
      roundIndex: room.roundIndex,
      subjectId: room.subjectId,
      question:
        room.roundIndex === null ? null : (room.questions[room.roundIndex] ?? null),
      answeredPlayerIds: Object.keys(room.answers),
      reveal: room.reveal,
      frekansSummary:
        this.isMatchGame(room) && room.phase !== "lobby"
          ? {
              matched: room.frekansHistory.filter((entry) => entry.matched).length,
              total: TOTAL_ROUNDS,
              history: room.frekansHistory.map((entry) => ({
                question: entry.question,
                answers: { ...entry.answers },
                matched: entry.matched,
              })),
            }
          : null,
      draw:
        room.selectedGame === "draw" && room.draw
          ? {
              roundIndex: room.phase === "results" ? null : room.draw.roundIndex,
              total: DRAW_ROUNDS,
              prompt:
                room.phase === "results"
                  ? null
                  : (room.draw.prompts[room.draw.roundIndex] ?? null),
              endsAt: room.draw.endsAt,
              submittedPlayerIds: Object.keys(room.draw.drawings),
              reveal:
                room.phase === "reveal"
                  ? {
                      prompt: room.draw.prompts[room.draw.roundIndex],
                      drawings: { ...room.draw.drawings },
                    }
                  : null,
              history:
                room.phase === "results"
                  ? room.draw.history.map((entry) => ({
                      prompt: entry.prompt,
                      drawings: { ...entry.drawings },
                    }))
                  : null,
            }
          : null,
      date: this.getDateSnapshot(room),
      story: this.getStorySnapshot(room),
      storyStages: room.storyStages,
      storyWords: room.storyWords,
    };
  }

  hasRoom(code: string): boolean {
    return this.rooms.has(code);
  }

  cleanup(): void {
    const now = this.now();
    for (const [code, room] of this.rooms) {
      const empty =
        room.players.length === 0 ||
        (room.players.every((p) => !p.connected) &&
          room.emptySince !== null &&
          now - room.emptySince >= EMPTY_ROOM_MS);
      if (empty) {
        this.clearTimer(code);
        this.rooms.delete(code);
      }
    }
  }

  private beginGame(room: Room): void {
    const game = room.selectedGame!;
    for (const player of room.players) {
      player.score = 0;
    }
    room.emptySince = null;

    room.story = null;
    if (game === "date") {
      this.beginDateGame(room);
      return;
    }

    if (game === "story") {
      this.beginStoryGame(room);
      return;
    }

    if (game === "draw") {
      const prompts = this.pickDrawPrompts();
      room.questions = [];
      room.phase = "playing";
      room.roundIndex = 0;
      room.subjectId = null;
      room.answers = {};
      room.reveal = null;
      room.frekansHistory = [];
      room.roundEndsAt = null;
      room.draw = {
        roundIndex: 0,
        prompts,
        drawings: {},
        endsAt: this.now() + this.drawRoundMs,
        history: [],
      };
      this.scheduleDrawEnd(room.code, room);
      return;
    }

    room.draw = null;
    room.date = null;
    const pool =
      game === "frekans"
        ? this.frekansQuestions
        : game === "kim-daha"
          ? this.kimDahaQuestions
          : this.questions;
    room.questions = this.dealQuestions(room, pool);
    room.phase = "playing";
    room.roundIndex = 0;
    room.subjectId =
      game === "frekans" || game === "kim-daha" ? null : room.players[0].id;
    room.answers = {};
    room.reveal = null;
    room.frekansHistory = [];
    room.roundEndsAt = this.isMatchGame(room)
      ? this.now() + this.frekansRoundMs
      : null;

    if (this.isMatchGame(room)) {
      this.scheduleFrekansEnd(room.code, room);
    }
  }

  private pickDrawPrompts(): string[] {
    if (this.drawPrompts.length < DRAW_ROUNDS) {
      throw new GameError("Çizim kelimeleri hazırlanamadı.");
    }
    const shuffled = [...this.drawPrompts];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, DRAW_ROUNDS);
  }

  submitDrawing(code: string, playerId: string, image: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    const draw = room.draw;
    if (room.selectedGame !== "draw" || !draw) {
      throw new GameError("Şu an çizim yapılmıyor.");
    }
    if (room.phase !== "playing") {
      throw new GameError("Şu an çizim gönderilemez.");
    }
    if (draw.endsAt !== null && this.now() >= draw.endsAt) {
      throw new GameError("Süre doldu.");
    }
    if (draw.drawings[playerId] !== undefined) {
      throw new GameError("Çizimini zaten gönderdin 🎨");
    }
    if (typeof image !== "string" || image.length > 300_000) {
      throw new GameError("Çizim gönderilemedi.");
    }

    draw.drawings[playerId] = image;
    if (Object.keys(draw.drawings).length >= 2) {
      this.finalizeDrawRound(code, room);
    }
    return this.getSnapshot(code)!;
  }

  submitBid(code: string, playerId: string, amount: number): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    const date = this.requireDateAuction(room, playerId);
    const auction = date.auction!;

    if (auction.turnPlayerId !== playerId) {
      throw new GameError("Sıra aşkında.");
    }
    if (!Number.isInteger(amount) || amount < 1) {
      throw new GameError("Teklif geçersiz.");
    }
    if (auction.currentBid === 0) {
      if (amount !== 1) {
        throw new GameError("Açılış 1 TL olmalı.");
      }
    } else {
      const diff = amount - auction.currentBid;
      if (diff < 1 || diff > 3) {
        throw new GameError("Teklif +1, +2 veya +3 olmalı.");
      }
    }
    const budget = date.budgets[playerId] ?? 0;
    if (amount > budget) {
      throw new GameError("Bütçen yetmiyor.");
    }

    auction.currentBid = amount;
    auction.highestBidderId = playerId;
    const other = this.otherPlayer(room, playerId);
    if (auction.passedPlayerIds.includes(other.id)) {
      this.finalizeDateAuction(code, room, {
        card: auction.card,
        winnerPlayerId: playerId,
        finalPrice: amount,
      });
    } else {
      auction.turnPlayerId = other.id;
    }
    return this.getSnapshot(code)!;
  }

  passBid(code: string, playerId: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    const date = this.requireDateAuction(room, playerId);
    const auction = date.auction!;

    if (auction.turnPlayerId !== playerId) {
      throw new GameError("Sıra aşkında.");
    }
    if (auction.currentBid > 0 && auction.highestBidderId) {
      this.finalizeDateAuction(code, room, {
        card: auction.card,
        winnerPlayerId: auction.highestBidderId,
        finalPrice: auction.currentBid,
      });
      return this.getSnapshot(code)!;
    }

    auction.passedPlayerIds.push(playerId);
    const other = this.otherPlayer(room, playerId);
    if (auction.passedPlayerIds.includes(other.id)) {
      this.finalizeDateAuction(code, room, {
        card: auction.card,
        winnerPlayerId: null,
        finalPrice: null,
      });
    } else {
      auction.turnPlayerId = other.id;
    }
    return this.getSnapshot(code)!;
  }

  submitDateRating(
    code: string,
    playerId: string,
    score: number,
  ): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.selectedGame !== "date" || !room.date) {
      throw new GameError("Bu oyunda puanlama yok.");
    }
    if (room.phase !== "results" || room.date.stage !== "rating") {
      throw new GameError("Şu an puan verilemez.");
    }
    if (!Number.isInteger(score) || score < 1 || score > 10) {
      throw new GameError("Puan 1–10 arasında olmalı.");
    }
    if (room.date.ratingsSubmitted.includes(playerId)) {
      throw new GameError("Puanını zaten gönderdin 💌");
    }

    room.date.ratings[playerId] = score;
    room.date.ratingsSubmitted.push(playerId);
    if (room.date.ratingsSubmitted.length >= 2) {
      const [first, second] = room.players;
      if (first && second) {
        const scoreForFirst = room.date.ratings[second.id];
        const scoreForSecond = room.date.ratings[first.id];
        room.date.winnerPlayerId =
          scoreForFirst === scoreForSecond
            ? null
            : scoreForFirst > scoreForSecond
              ? first.id
              : second.id;
      }
      room.date.stage = "completed";
    }
    return this.getSnapshot(code)!;
  }

  private requireDateAuction(room: Room, playerId: string): DateState {
    if (room.selectedGame !== "date" || !room.date) {
      throw new GameError("Bu oyunda açık artırma yok.");
    }
    if (
      room.phase !== "playing" ||
      room.date.stage !== "auction" ||
      !room.date.auction
    ) {
      throw new GameError("Şu an teklif verilemez.");
    }
    if (room.date.auction.passedPlayerIds.includes(playerId)) {
      throw new GameError("Bu karttan çekildin.");
    }
    return room.date;
  }

  private otherPlayer(room: Room, playerId: string): RoomPlayer {
    const other = room.players.find((player) => player.id !== playerId);
    if (!other) {
      throw new GameError("Diğer oyuncu bulunamadı.");
    }
    return other;
  }

  private beginDateGame(room: Room): void {
    const cards = this.pickDateCards();
    const [first, second] = room.players;
    if (!first || !second) {
      throw new GameError("Bu oyun için iki oyuncu gerekli.");
    }

    room.questions = [];
    room.reveal = null;
    room.answers = {};
    room.frekansHistory = [];
    room.draw = null;
    room.roundEndsAt = null;
    room.subjectId = null;
    room.date = {
      stage: "auction",
      cards,
      auction: null,
      lastResult: null,
      budgets: {
        [first.id]: this.dateBudget,
        [second.id]: this.dateBudget,
      },
      collections: { [first.id]: [], [second.id]: [] },
      ratings: {},
      ratingsSubmitted: [],
      history: [],
      winnerPlayerId: null,
    };
    this.startDateAuction(room, 0);
  }

  private pickDateCards(): DateCard[] {
    const categories: DateCategory[] = [
      "mekan",
      "aktivite",
      "yeme-icme",
      "romantik",
      "final",
    ];
    const picked: DateCard[] = [];
    for (const category of categories) {
      const pool = this.dateCards.filter((card) => card.category === category);
      if (pool.length < 2) {
        throw new GameError("Randevu kartları hazırlanamadı.");
      }
      const shuffled = [...pool];
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      picked.push(shuffled[0], shuffled[1]);
    }
    for (let i = picked.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    return picked;
  }

  private startDateAuction(room: Room, roundIndex: number): void {
    const date = room.date;
    if (!date) return;
    const card = date.cards[roundIndex];
    if (!card) {
      this.finishDateAuctions(room);
      return;
    }
    const opener = room.players[roundIndex % room.players.length];
    date.auction = {
      roundIndex,
      card,
      currentBid: 0,
      highestBidderId: null,
      turnPlayerId: opener.id,
      passedPlayerIds: [],
    };
    date.lastResult = null;
    date.stage = "auction";
    room.phase = "playing";
    room.roundIndex = roundIndex;
  }

  private finalizeDateAuction(
    code: string,
    room: Room,
    result: DateAuctionResult,
  ): void {
    const date = room.date;
    if (!date) return;
    this.clearTimer(code);
    if (result.winnerPlayerId && result.finalPrice !== null) {
      date.budgets[result.winnerPlayerId] =
        (date.budgets[result.winnerPlayerId] ?? 0) - result.finalPrice;
      date.collections[result.winnerPlayerId]?.push(result.card);
    }
    date.history.push(result);
    date.lastResult = result;
    date.auction = null;
    room.phase = "reveal";

    const timer = setTimeout(() => {
      this.timers.delete(code);
      const current = this.rooms.get(code);
      if (
        !current ||
        current.phase !== "reveal" ||
        current.selectedGame !== "date" ||
        !current.date
      ) {
        return;
      }
      this.advanceDateAuction(current);
      this.onAutoAdvance?.(code);
    }, this.dateRevealMs);
    timer.unref?.();
    this.timers.set(code, timer);
  }

  private advanceDateAuction(room: Room): void {
    const date = room.date;
    if (!date) return;
    const nextIndex = date.history.length;
    const bothBroke = room.players.every(
      (player) => (date.budgets[player.id] ?? 0) <= 0,
    );
    if (nextIndex >= date.cards.length || bothBroke) {
      this.finishDateAuctions(room);
      return;
    }
    this.startDateAuction(room, nextIndex);
  }

  private finishDateAuctions(room: Room): void {
    if (!room.date) return;
    room.date.stage = "rating";
    room.date.auction = null;
    room.date.lastResult = null;
    room.phase = "results";
    room.roundIndex = null;
  }

  private getDateSnapshot(room: Room): DateSnapshot | null {
    const date = room.date;
    if (room.selectedGame !== "date" || !date) return null;
    const revealCard = room.phase === "reveal" ? (date.lastResult?.card ?? null) : null;
    return {
      stage: date.stage,
      roundIndex:
        date.auction?.roundIndex ?? Math.max(0, date.history.length - 1),
      total: DATE_CARD_COUNT,
      card: date.auction?.card ?? revealCard,
      currentBid: date.auction?.currentBid ?? date.lastResult?.finalPrice ?? 0,
      highestBidderId:
        date.auction?.highestBidderId ?? date.lastResult?.winnerPlayerId ?? null,
      turnPlayerId: date.auction?.turnPlayerId ?? null,
      passedPlayerIds: date.auction ? [...date.auction.passedPlayerIds] : [],
      budgets: { ...date.budgets },
      collections: Object.fromEntries(
        Object.entries(date.collections).map(([id, cards]) => [id, [...cards]]),
      ),
      lastResult: date.lastResult,
      ratingsSubmitted: [...date.ratingsSubmitted],
      ratings: date.stage === "completed" ? { ...date.ratings } : null,
      winnerPlayerId: date.winnerPlayerId,
    };
  }

  setStoryStages(
    code: string,
    playerId: string,
    stages: number,
  ): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.hostId !== playerId) {
      throw new GameError("Aşama sayısını yalnızca oda sahibi seçebilir.");
    }
    if (room.selectedGame !== "story") {
      throw new GameError("Bu oyunda aşama ayarı yok.");
    }
    if (room.phase !== "lobby" && room.phase !== "results") {
      throw new GameError("Aşama sayısı şu an değiştirilemez.");
    }
    if (
      !Number.isInteger(stages) ||
      stages < STORY_STAGES_MIN ||
      stages > STORY_STAGES_MAX
    ) {
      throw new GameError("Aşama sayısı 2–6 arasında olmalı.");
    }
    room.storyStages = stages;
    return this.getSnapshot(code)!;
  }

  setStoryWords(code: string, playerId: string, words: number): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.hostId !== playerId) {
      throw new GameError("İpucu kelime sayısını yalnızca oda sahibi seçebilir.");
    }
    if (room.selectedGame !== "story") {
      throw new GameError("Bu oyunda ipucu ayarı yok.");
    }
    if (room.phase !== "lobby" && room.phase !== "results") {
      throw new GameError("İpucu sayısı şu an değiştirilemez.");
    }
    if (
      !Number.isInteger(words) ||
      words < STORY_HINT_WORDS_MIN ||
      words > STORY_HINT_WORDS_MAX
    ) {
      throw new GameError("İpucu 2 veya 3 kelime olmalı.");
    }
    room.storyWords = words;
    return this.getSnapshot(code)!;
  }

  submitStory(code: string, playerId: string, text: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    if (room.selectedGame !== "story" || !room.story) {
      throw new GameError("Bu oyunda hikâye yok.");
    }
    if (room.phase !== "playing") {
      throw new GameError("Şu an cümle gönderilemez.");
    }
    const story = room.story;
    if (story.stage >= story.total) {
      throw new GameError("Hikâye tamamlandı.");
    }
    if (story.submissions[playerId] !== undefined) {
      throw new GameError("Cümleni zaten gönderdin 💌");
    }
    if (typeof text !== "string") {
      throw new GameError("Cümle 1–240 karakter olmalı.");
    }
    const clean = text.trim();
    const length = Array.from(clean).length;
    if (length < 1 || length > STORY_MAX_CHARS) {
      throw new GameError("Cümle 1–240 karakter olmalı.");
    }

    story.submissions[playerId] = clean;
    if (Object.keys(story.submissions).length >= 2) {
      this.finalizeStoryStage(code, room);
    }
    return this.getSnapshot(code)!;
  }

  private beginStoryGame(room: Room): void {
    const [first, second] = room.players;
    if (!first || !second) {
      throw new GameError("Bu oyun için iki oyuncu gerekli.");
    }
    room.questions = [];
    room.reveal = null;
    room.answers = {};
    room.frekansHistory = [];
    room.draw = null;
    room.date = null;
    room.subjectId = null;
    room.roundEndsAt = null;
    room.story = {
      stage: 0,
      total: room.storyStages,
      hintWords: room.storyWords,
      stories: [
        { ownerId: first.id, sentences: [] },
        { ownerId: second.id, sentences: [] },
      ],
      submissions: {},
      endsAt: this.now() + this.storyRoundMs,
    };
    room.phase = "playing";
    room.roundIndex = 0;
    room.roundEndsAt = room.story.endsAt;
    this.scheduleStoryEnd(room.code, room);
  }

  private finalizeStoryStage(code: string, room: Room): void {
    const story = room.story;
    if (!story) return;
    this.clearTimer(code);
    room.players.forEach((player, index) => {
      const storyIndex = (story.stage + index) % story.stories.length;
      const text = story.submissions[player.id] ?? "…";
      story.stories[storyIndex].sentences.push({ authorId: player.id, text });
    });
    story.submissions = {};
    story.stage += 1;
    room.roundIndex = story.stage;

    if (story.stage >= story.total) {
      story.endsAt = null;
      room.roundEndsAt = null;
      room.phase = "results";
      return;
    }

    story.endsAt = this.now() + this.storyRoundMs;
    room.roundEndsAt = story.endsAt;
    room.phase = "playing";
    this.scheduleStoryEnd(code, room);
  }

  private scheduleStoryEnd(code: string, room: Room): void {
    this.clearTimer(code);
    const story = room.story;
    if (!story || story.endsAt === null) return;
    const delay = Math.max(0, story.endsAt - this.now());
    const timer = setTimeout(() => {
      this.timers.delete(code);
      const current = this.rooms.get(code);
      if (
        !current ||
        current.phase !== "playing" ||
        current.selectedGame !== "story" ||
        !current.story
      ) {
        return;
      }
      this.finalizeStoryStage(code, current);
      this.onAutoAdvance?.(code);
    }, delay);
    timer.unref?.();
    this.timers.set(code, timer);
  }

  private tailWords(text: string, count: number): string {
    const words = text.trim().split(/\s+/).filter(Boolean);
    return words.slice(-count).join(" ");
  }

  private getStorySnapshot(room: Room): StorySnapshot | null {
    const story = room.story;
    if (room.selectedGame !== "story" || !story) return null;
    const completed = story.stage >= story.total;
    return {
      stage: story.stage,
      total: story.total,
      previews: story.stories.map((item) => {
        const last = item.sentences[item.sentences.length - 1];
        return {
          ownerId: item.ownerId,
          snippet: last ? this.tailWords(last.text, story.hintWords) : null,
        };
      }),
      results: completed
        ? story.stories.map((item) => ({
            ownerId: item.ownerId,
            sentences: item.sentences.map((sentence) => ({ ...sentence })),
          }))
        : null,
      submittedPlayerIds: Object.keys(story.submissions),
      endsAt: story.endsAt,
      completed,
    };
  }

  private scheduleDrawEnd(code: string, room: Room): void {
    this.clearTimer(code);
    const draw = room.draw;
    if (!draw || draw.endsAt === null) return;
    const delay = Math.max(0, draw.endsAt - this.now());
    const timer = setTimeout(() => {
      this.timers.delete(code);
      const current = this.rooms.get(code);
      if (
        !current ||
        current.phase !== "playing" ||
        current.selectedGame !== "draw"
      ) {
        return;
      }
      this.finalizeDrawRound(code, current);
      this.onAutoAdvance?.(code);
    }, delay);
    timer.unref?.();
    this.timers.set(code, timer);
  }

  private finalizeDrawRound(code: string, room: Room): void {
    const draw = room.draw;
    if (!draw || room.phase !== "playing") return;
    this.clearTimer(code);
    const prompt = draw.prompts[draw.roundIndex];
    draw.history.push({ prompt, drawings: { ...draw.drawings } });
    draw.endsAt = null;
    room.phase = "reveal";
    this.scheduleDrawReveal(code, room);
  }

  private scheduleDrawReveal(code: string, room: Room): void {
    const timer = setTimeout(() => {
      this.timers.delete(code);
      const current = this.rooms.get(code);
      if (
        !current ||
        current.phase !== "reveal" ||
        current.selectedGame !== "draw" ||
        !current.draw
      ) {
        return;
      }
      const draw = current.draw;
      if (draw.roundIndex + 1 >= DRAW_ROUNDS) {
        current.phase = "results";
        current.roundIndex = null;
        current.subjectId = null;
        current.questions = [];
        current.answers = {};
        current.reveal = null;
        draw.endsAt = null;
        draw.drawings = {};
      } else {
        draw.roundIndex += 1;
        draw.drawings = {};
        draw.endsAt = this.now() + this.drawRoundMs;
        current.phase = "playing";
        this.scheduleDrawEnd(code, current);
      }
      this.onAutoAdvance?.(code);
    }, this.drawRevealMs);
    timer.unref?.();
    this.timers.set(code, timer);
  }

  private isMatchGame(room: Room): boolean {
    return room.selectedGame === "frekans" || room.selectedGame === "kim-daha";
  }

  private submitFrekansAnswer(
    code: string,
    room: Room,
    playerId: string,
    optionIndex: number,
  ): RoomSnapshot {
    if (room.phase !== "playing") {
      throw new GameError("Şu an cevap verilemez.");
    }
    if (room.roundEndsAt !== null && this.now() >= room.roundEndsAt) {
      throw new GameError("Süre doldu.");
    }
    const maxOption = room.selectedGame === "kim-daha" ? 1 : 3;
    if (
      !Number.isInteger(optionIndex) ||
      optionIndex < 0 ||
      optionIndex > maxOption
    ) {
      throw new GameError("Geçersiz cevap.");
    }

    room.answers[playerId] = { kind: "test", optionIndex };
    return this.getSnapshot(code)!;
  }

  private scheduleFrekansEnd(code: string, room: Room): void {
    this.clearTimer(code);
    if (room.roundEndsAt === null) return;
    const delay = Math.max(0, room.roundEndsAt - this.now());
    const timer = setTimeout(() => {
      this.timers.delete(code);
      const current = this.rooms.get(code);
      if (
        !current ||
        current.phase !== "playing" ||
        !this.isMatchGame(current)
      ) {
        return;
      }
      this.finalizeFrekansRound(code, current);
      this.onAutoAdvance?.(code);
    }, delay);
    timer.unref?.();
    this.timers.set(code, timer);
  }

  private finalizeFrekansRound(code: string, room: Room): void {
    const question = room.questions[room.roundIndex!];
    if (!question) return;

    const [first, second] = room.players;
    const firstAnswer = room.answers[first.id];
    const secondAnswer = room.answers[second.id];
    const answers: Record<string, number> = {};
    if (firstAnswer?.kind === "test") answers[first.id] = firstAnswer.optionIndex;
    if (secondAnswer?.kind === "test") answers[second.id] = secondAnswer.optionIndex;

    const matched =
      firstAnswer?.kind === "test" &&
      secondAnswer?.kind === "test" &&
      firstAnswer.optionIndex === secondAnswer.optionIndex;

    room.frekansHistory.push({ question, answers, matched });
    room.phase = "reveal";
    room.roundEndsAt = null;
    room.reveal =
      room.selectedGame === "kim-daha"
        ? { mode: "kim-daha", answers, matched }
        : { mode: "frekans", answers, matched };
    this.scheduleAdvance(code);
  }

  private requirePlayer(room: Room, playerId: string): RoomPlayer {
    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      throw new GameError("Oyuncu bu odada değil.");
    }
    return player;
  }

  private requireTwoConnected(room: Room): void {
    if (room.players.length !== 2 || room.players.some((p) => !p.connected)) {
      throw new GameError("Oyunu başlatmak için iki kişi de bağlı olmalı.");
    }
  }

  private dealQuestions(
    room: Room,
    pool: readonly Question[] = this.questions,
  ): Question[] {
    let available = pool.filter((q) => !room.usedQuestionIds.includes(q.id));
    if (available.length < TOTAL_ROUNDS) {
      room.usedQuestionIds = [];
      available = [...pool];
    }
    if (available.length < TOTAL_ROUNDS) {
      throw new GameError("Yeterli soru bulunamadı.");
    }

    const shuffled = [...available];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const picked = shuffled.slice(0, TOTAL_ROUNDS);
    room.usedQuestionIds.push(...picked.map((q) => q.id));
    return picked;
  }

  private scheduleAdvance(code: string): void {
    this.clearTimer(code);
    const timer = setTimeout(() => {
      this.timers.delete(code);
      const room = this.rooms.get(code);
      if (!room || room.phase !== "reveal") return;
      this.advanceRound(room);
      this.onAutoAdvance?.(code);
    }, this.revealDelayMs);
    timer.unref?.();
    this.timers.set(code, timer);
  }

  private advanceRound(room: Room): void {
    if (room.roundIndex === null) return;
    if (room.reveal?.mode === "classic" && room.reveal.correct === null) return;
    if (room.roundIndex + 1 >= TOTAL_ROUNDS) {
      room.phase = "results";
      room.roundIndex = null;
      room.roundEndsAt = null;
      room.subjectId = null;
      room.questions = [];
      room.answers = {};
      room.reveal = null;
      return;
    }

    room.roundIndex += 1;
    room.subjectId = this.isMatchGame(room)
      ? null
      : room.players[room.roundIndex % 2].id;
    room.answers = {};
    room.reveal = null;
    room.phase = "playing";
    room.roundEndsAt = this.isMatchGame(room)
      ? this.now() + this.frekansRoundMs
      : null;
    if (this.isMatchGame(room)) {
      this.scheduleFrekansEnd(room.code, room);
    }
  }

  private session(room: Room, player: RoomPlayer): SessionInfo {
    return {
      code: room.code,
      playerId: player.id,
      token: player.token,
      state: this.getSnapshot(room.code)!,
    };
  }

  private requireRoom(code: string): Room {
    const room = this.rooms.get(code);
    if (!room) {
      throw new GameError("Oda bulunamadı. Kodu kontrol et.");
    }
    return room;
  }

  private makePlayer(name: string, avatar: AvatarId): RoomPlayer {
    return {
      id: randomUUID(),
      name,
      avatar,
      token: randomBytes(16).toString("hex"),
      connected: true,
      score: 0,
    };
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const bytes = randomBytes(ROOM_CODE_LENGTH);
      let code = "";
      for (const byte of bytes) {
        code += ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new GameError("Şu an oda oluşturulamadı, tekrar dene.");
  }

  private clearTimer(code: string): void {
    const timer = this.timers.get(code);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(code);
    }
  }
}
