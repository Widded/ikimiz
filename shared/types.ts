import type { AvatarId } from "./avatars";

export const TOTAL_ROUNDS = 6;
export const REVEAL_DELAY_MS = 3200;
export const FREKANS_ROUND_MS = 15000;
export const DRAW_ROUNDS = 3;
export const DRAW_ROUND_MS = 60000;
export const DRAW_REVEAL_MS = 6000;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 5;

export type Phase = "lobby" | "playing" | "reveal" | "results";
export type GameMode = "test" | "classic";
export type GameId = "know-me" | "frekans" | "kim-daha" | "draw";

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
  "room:leave": () => void;
};

export type ServerToClientEvents = {
  "room:joined": (payload: { code: string; playerId: string; token: string }) => void;
  "room:state": (state: RoomSnapshot) => void;
  "room:error": (payload: { message: string }) => void;
  "room:closed": (payload: { reason: string }) => void;
};
