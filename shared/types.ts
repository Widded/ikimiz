import type { AvatarId } from "./avatars";

export const TOTAL_ROUNDS = 6;
export const REVEAL_DELAY_MS = 3200;
export const FREKANS_ROUND_MS = 15000;
export const DRAW_ROUNDS = 3;
export const DRAW_ROUND_MS = 60000;
export const DRAW_REVEAL_MS = 6000;
export const DATE_BUDGET = 20;
export const DATE_CARD_COUNT = 10;
export const DATE_REVEAL_MS = 3000;
export const STORY_STAGES_DEFAULT = 4;
export const STORY_STAGES_MIN = 2;
export const STORY_STAGES_MAX = 6;
export const STORY_ROUND_MS = 60000;
export const STORY_MAX_CHARS = 240;
export const STORY_HINT_WORDS_DEFAULT = 3;
export const STORY_HINT_WORDS_MIN = 2;
export const STORY_HINT_WORDS_MAX = 3;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 5;

export type Phase = "lobby" | "playing" | "reveal" | "results";
export type GameMode = "test" | "classic";
export type GameId = "know-me" | "frekans" | "kim-daha" | "draw" | "date" | "story";

export type Question = {
  id: string;
  text: string;
  options: readonly string[];
};

export type DateCategory =
  | "mekan"
  | "aktivite"
  | "yeme-icme"
  | "romantik"
  | "final";

export type DateCard = {
  id: string;
  title: string;
  description: string;
  category: DateCategory;
  emoji: string;
};

export type PublicPlayer = {
  id: string;
  name: string;
  avatar: AvatarId;
  connected: boolean;
  score: number;
  isHost: boolean;
};

export type TestReveal = {
  mode: "test";
  subjectId: string;
  guesserId: string;
  subjectAnswer: number;
  guesserAnswer: number;
  correct: boolean;
};

export type ClassicReveal = {
  mode: "classic";
  subjectId: string;
  guesserId: string;
  guesserAnswer: string;
  correct: boolean | null;
};

export type FrekansReveal = {
  mode: "frekans";
  answers: Record<string, number>;
  matched: boolean;
};

export type KimDahaReveal = {
  mode: "kim-daha";
  answers: Record<string, number>;
  matched: boolean;
};

export type Reveal = TestReveal | ClassicReveal | FrekansReveal | KimDahaReveal;

export type FrekansRoundResult = {
  question: Question;
  answers: Record<string, number>;
  matched: boolean;
};

export type FrekansSummary = {
  matched: number;
  total: number;
  history: FrekansRoundResult[];
};

export type DrawRoundResult = {
  prompt: string;
  drawings: Record<string, string>;
};

export type DateAuctionResult = {
  card: DateCard;
  winnerPlayerId: string | null;
  finalPrice: number | null;
};

export type DateSnapshot = {
  stage: "auction" | "rating" | "completed";
  roundIndex: number;
  total: number;
  card: DateCard | null;
  currentBid: number;
  highestBidderId: string | null;
  turnPlayerId: string | null;
  passedPlayerIds: string[];
  budgets: Record<string, number>;
  collections: Record<string, DateCard[]>;
  lastResult: DateAuctionResult | null;
  ratingsSubmitted: string[];
  ratings: Record<string, number> | null;
  winnerPlayerId: string | null;
};

export type StorySentence = {
  authorId: string;
  text: string;
};

export type StoryPreview = {
  ownerId: string;
  snippet: string | null;
};

export type StoryItem = {
  ownerId: string;
  sentences: StorySentence[];
};

export type StorySnapshot = {
  stage: number;
  total: number;
  previews: StoryPreview[];
  results: StoryItem[] | null;
  submittedPlayerIds: string[];
  endsAt: number | null;
  completed: boolean;
};

export type DrawSnapshot = {
  roundIndex: number | null;
  total: number;
  prompt: string | null;
  endsAt: number | null;
  submittedPlayerIds: string[];
  reveal: DrawRoundResult | null;
  history: DrawRoundResult[] | null;
};

export type ChatMessage = {
  id: string;
  playerId: string;
  text: string;
  at: number;
};

export type RoomSnapshot = {
  code: string;
  mode: GameMode;
  selectedGame: GameId | null;
  phase: Phase;
  messages: ChatMessage[];
  players: PublicPlayer[];
  roundIndex: number | null;
  roundEndsAt: number | null;
  subjectId: string | null;
  question: Question | null;
  answeredPlayerIds: string[];
  reveal: Reveal | null;
  frekansSummary: FrekansSummary | null;
  draw: DrawSnapshot | null;
  date: DateSnapshot | null;
  story: StorySnapshot | null;
  storyStages: number;
  storyWords: number;
};

export type AnswerPayload = { optionIndex: number } | { text: string };

export type ClientToServerEvents = {
  "room:create": (payload: { name: string; avatar: AvatarId }) => void;
  "room:join": (payload: { code: string; name: string; avatar: AvatarId }) => void;
  "room:rejoin": (payload: { code: string; token: string }) => void;
  "room:set-game": (payload: { gameId: GameId }) => void;
  "room:set-mode": (payload: { mode: GameMode }) => void;
  "room:chat": (payload: { text: string }) => void;
  "game:start": () => void;
  "game:answer": (payload: AnswerPayload) => void;
  "game:judge": (payload: { correct: boolean }) => void;
  "game:again": () => void;
  "game:lobby": () => void;
  "draw:submit": (payload: { image: string }) => void;
  "date:bid": (payload: { amount: number }) => void;
  "date:pass": () => void;
  "date:rate": (payload: { score: number }) => void;
  "story:submit": (payload: { text: string }) => void;
  "room:set-story-stages": (payload: { stages: number }) => void;
  "room:set-story-words": (payload: { words: number }) => void;
  "room:leave": () => void;
};

export type ServerToClientEvents = {
  "room:joined": (payload: { code: string; playerId: string; token: string }) => void;
  "room:state": (state: RoomSnapshot) => void;
  "room:error": (payload: { message: string }) => void;
  "room:closed": (payload: { reason: string }) => void;
};
