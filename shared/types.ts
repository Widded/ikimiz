import type { AvatarId } from "./avatars";

export const TOTAL_ROUNDS = 6;
export const REVEAL_DELAY_MS = 3200;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 5;

export type Phase = "lobby" | "playing" | "reveal" | "results";

export type Question = {
  id: string;
  text: string;
  options: readonly [string, string, string, string];
};

export type PublicPlayer = {
  id: string;
  name: string;
  avatar: AvatarId;
  connected: boolean;
  score: number;
  isHost: boolean;
};

export type Reveal = {
  subjectId: string;
  guesserId: string;
  subjectAnswer: number;
  guesserAnswer: number;
  correct: boolean;
};

export type RoomSnapshot = {
  code: string;
  phase: Phase;
  players: PublicPlayer[];
  roundIndex: number | null;
  subjectId: string | null;
  question: Question | null;
  answeredPlayerIds: string[];
  reveal: Reveal | null;
};

export type ClientToServerEvents = {
  "room:create": (payload: { name: string; avatar: AvatarId }) => void;
  "room:join": (payload: { code: string; name: string; avatar: AvatarId }) => void;
  "room:rejoin": (payload: { code: string; token: string }) => void;
  "game:start": () => void;
  "game:answer": (payload: { optionIndex: number }) => void;
  "game:again": () => void;
  "room:leave": () => void;
};

export type ServerToClientEvents = {
  "room:joined": (payload: { code: string; playerId: string; token: string }) => void;
  "room:state": (state: RoomSnapshot) => void;
  "room:error": (payload: { message: string }) => void;
  "room:closed": (payload: { reason: string }) => void;
};
