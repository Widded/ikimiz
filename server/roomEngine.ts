import { randomBytes, randomUUID } from "node:crypto";
import type { AvatarId } from "../shared/avatars";
import { GameError } from "../shared/errors";
import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  type Phase,
  type Question,
  type Reveal,
  type RoomSnapshot,
} from "../shared/types";

type RoomPlayer = {
  id: string;
  name: string;
  avatar: AvatarId;
  token: string;
  connected: boolean;
  score: number;
};

type Room = {
  code: string;
  hostId: string;
  players: RoomPlayer[];
  phase: Phase;
  roundIndex: number | null;
  questions: readonly Question[];
  usedQuestionIds: string[];
  subjectId: string | null;
  answers: Record<string, number>;
  reveal: Reveal | null;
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
};

const EMPTY_ROOM_MS = 5 * 60 * 1000;

export class RoomEngine {
  private readonly rooms = new Map<string, Room>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly questions: readonly Question[];
  private readonly now: () => number;
  private readonly revealDelayMs: number;
  private readonly onAutoAdvance?: (code: string) => void;

  constructor(questions: readonly Question[], options: RoomEngineOptions = {}) {
    this.questions = questions;
    this.now = options.now ?? Date.now;
    this.revealDelayMs = options.revealDelayMs ?? 3200;
    this.onAutoAdvance = options.onAutoAdvance;
  }

  createRoom(name: string, avatar: AvatarId): SessionInfo {
    const code = this.generateCode();
    const player = this.makePlayer(name, avatar);
    const room: Room = {
      code,
      hostId: player.id,
      players: [player],
      phase: "lobby",
      roundIndex: null,
      questions: [],
      usedQuestionIds: [],
      subjectId: null,
      answers: {},
      reveal: null,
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
      phase: room.phase,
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
