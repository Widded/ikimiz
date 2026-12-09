export type SavedSession = {
  code: string;
  playerId: string;
  token: string;
};

const KEY = "ikimiz.session.v1";
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{5}$/;
const TOKEN_PATTERN = /^[a-f0-9]{32}$/;

export function loadSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (
      typeof parsed.code !== "string" ||
      !CODE_PATTERN.test(parsed.code) ||
      typeof parsed.playerId !== "string" ||
      !parsed.playerId ||
      typeof parsed.token !== "string" ||
      !TOKEN_PATTERN.test(parsed.token)
    ) {
      return null;
    }
    return {
      code: parsed.code,
      playerId: parsed.playerId,
      token: parsed.token,
    };
  } catch {
    return null;
  }
}

export function saveSession(session: SavedSession): void {
  sessionStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  sessionStorage.removeItem(KEY);
}
