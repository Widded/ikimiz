export const AVATARS = {
  bunny: { emoji: "🐰", label: "Tavşan" },
  bear: { emoji: "🐻", label: "Ayı" },
  fox: { emoji: "🦊", label: "Tilki" },
  cat: { emoji: "🐱", label: "Kedi" },
  panda: { emoji: "🐼", label: "Panda" },
  koala: { emoji: "🐨", label: "Koala" },
  frog: { emoji: "🐸", label: "Kurbağa" },
  chick: { emoji: "🐥", label: "Civciv" },
} as const;

export type AvatarId = keyof typeof AVATARS;

export const AVATAR_IDS = Object.keys(AVATARS) as AvatarId[];
