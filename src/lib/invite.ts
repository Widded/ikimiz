const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{5}$/;

export function readRoomCode(search: string): string | null {
  const raw = new URLSearchParams(search).get("oda")?.trim().toUpperCase();
  return raw && CODE_PATTERN.test(raw) ? raw : null;
}

export function buildInviteLink(code: string): string {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("oda", code);
  return url.toString();
}

export function updateRoomUrl(code: string | null): void {
  const url = new URL(window.location.href);
  if (code) {
    url.searchParams.set("oda", code);
  } else {
    url.searchParams.delete("oda");
  }
  window.history.replaceState({}, "", url);
}
