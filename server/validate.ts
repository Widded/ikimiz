import { AVATARS, type AvatarId } from "../shared/avatars";
import { GameError } from "../shared/errors";
import {
  STORY_HINT_WORDS_MAX,
  STORY_HINT_WORDS_MIN,
  STORY_MAX_CHARS,
  STORY_STAGES_MAX,
  STORY_STAGES_MIN,
  type GameId,
  type GameMode,
} from "../shared/types";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

export function normalizeName(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new GameError("Takma ad 2–16 karakter olmalı.");
  }
  const cleaned = raw.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
  const length = Array.from(cleaned).length;
  if (length < 2 || length > 16) {
    throw new GameError("Takma ad 2–16 karakter olmalı.");
  }
  return cleaned;
}

export function normalizeAvatar(raw: unknown): AvatarId {
  if (typeof raw !== "string" || !Object.hasOwn(AVATARS, raw)) {
    throw new GameError("Avatar seçimi geçersiz.");
  }
  return raw as AvatarId;
}

export function normalizeCode(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new GameError("Oda kodu geçersiz.");
  }
  const code = raw.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{5}$/.test(code)) {
    throw new GameError("Oda kodu geçersiz.");
  }
  return code;
}

export function normalizeOptionIndex(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0 || raw > 3) {
    throw new GameError("Geçersiz cevap.");
  }
  return raw;
}

export function normalizeToken(raw: unknown): string {
  if (typeof raw !== "string" || !/^[a-f0-9]{32}$/.test(raw)) {
    throw new GameError("Oturum bilgisi geçersiz.");
  }
  return raw;
}

export function normalizeGameId(raw: unknown): GameId {
  if (
    raw !== "know-me" &&
    raw !== "frekans" &&
    raw !== "kim-daha" &&
    raw !== "draw" &&
    raw !== "date" &&
    raw !== "story"
  ) {
    throw new GameError("Bu oyun henüz oynanamıyor.");
  }
  return raw;
}

export function normalizeBidAmount(raw: unknown): number {
  if (
    typeof raw !== "number" ||
    !Number.isInteger(raw) ||
    raw < 1 ||
    raw > 1000
  ) {
    throw new GameError("Teklif geçersiz.");
  }
  return raw;
}

export function normalizeScore(raw: unknown): number {
  if (
    typeof raw !== "number" ||
    !Number.isInteger(raw) ||
    raw < 1 ||
    raw > 10
  ) {
    throw new GameError("Puan 1–10 arasında olmalı.");
  }
  return raw;
}

export function normalizeStoryText(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new GameError("Cümle 1–240 karakter olmalı.");
  }
  const cleaned = raw.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
  const length = Array.from(cleaned).length;
  if (length < 1 || length > STORY_MAX_CHARS) {
    throw new GameError("Cümle 1–240 karakter olmalı.");
  }
  return cleaned;
}

export function normalizeStoryStages(raw: unknown): number {
  if (
    typeof raw !== "number" ||
    !Number.isInteger(raw) ||
    raw < STORY_STAGES_MIN ||
    raw > STORY_STAGES_MAX
  ) {
    throw new GameError("Aşama sayısı 2–6 arasında olmalı.");
  }
  return raw;
}

export function normalizeStoryWords(raw: unknown): number {
  if (
    typeof raw !== "number" ||
    !Number.isInteger(raw) ||
    raw < STORY_HINT_WORDS_MIN ||
    raw > STORY_HINT_WORDS_MAX
  ) {
    throw new GameError("İpucu 2 veya 3 kelime olmalı.");
  }
  return raw;
}

export function normalizeMode(raw: unknown): GameMode {
  if (raw !== "test" && raw !== "classic") {
    throw new GameError("Oyun modu geçersiz.");
  }
  return raw;
}

export function normalizeDrawing(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > 300_000) {
    throw new GameError("Çizim gönderilemedi.");
  }
  if (!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(raw)) {
    throw new GameError("Çizim formatı geçersiz.");
  }
  return raw;
}

export function normalizeChatText(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new GameError("Mesaj 1–240 karakter olmalı.");
  }
  const cleaned = raw.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
  const length = Array.from(cleaned).length;
  if (length < 1 || length > 240) {
    throw new GameError("Mesaj 1–240 karakter olmalı.");
  }
  return cleaned;
}

export function normalizeAnswerText(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new GameError("Cevap 1–80 karakter olmalı.");
  }
  const cleaned = raw.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
  const length = Array.from(cleaned).length;
  if (length < 1 || length > 80) {
    throw new GameError("Cevap 1–80 karakter olmalı.");
  }
  return cleaned;
}

export function normalizeVerdict(raw: unknown): boolean {
  if (typeof raw !== "boolean") {
    throw new GameError("Geçersiz değerlendirme.");
  }
  return raw;
}
