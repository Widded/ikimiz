const MAX_KEY_LENGTH = 64;

export function resolveClientIp(
  forwarded: string | string[] | undefined,
  address: string | undefined,
  trustedProxyHops = 1,
): string {
  const fallback = (address?.trim() || "unknown").slice(0, MAX_KEY_LENGTH);
  const hops = Math.max(0, Math.floor(trustedProxyHops));
  if (hops === 0) return fallback;

  const header = Array.isArray(forwarded) ? forwarded.join(",") : forwarded;
  if (!header) return fallback;

  const chain = header
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (chain.length === 0) return fallback;

  const index = Math.max(0, chain.length - hops);
  return (chain[index] || fallback).slice(0, MAX_KEY_LENGTH);
}
