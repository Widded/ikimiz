# 20 TL'ye Randevu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mevcut İkimiz oda motoruna, 20 TL bütçeli sıra tabanlı kart açık artırması ve karşılıklı randevu planı puanlaması olan beşinci oyunu eklemek.

**Architecture:** Oyun durumu mevcut bellekteki `Room` içinde `date` alanında tutulur; kart kataloğu kodda (`server/dateCards.ts`) yaşar. Sunucu sıra, bütçe, teklif aralığı, pas ve puan gizliliğini doğrular. İstemci aynı `RoomSnapshot` akışını kullanır; yeni ekranlar `RoomScreen` içinden yönlendirilir.

**Tech Stack:** React 19 + Vite + TypeScript, Node/Express + Socket.IO, Vitest. Yeni bağımlılık yok.

**Spec:** `docs/superpowers/specs/2026-12-10-20-tl-ye-randevu-design.md`

## Global Constraints

- Veritabanı/Supabase yok; kartlar `server/dateCards.ts` içinde.
- Katalog 60 kart, her kategoride 12; her oyunda her kategoriden 2, toplam 10 kart.
- Oyuncu başına 20 TL sanal bütçe; gerçek para yok.
- Açılış 1 TL veya pas; artırımlar +1/+2/+3; teklif turunda süre yok.
- Pas: kart karşı tarafın son teklif fiyatına gider; hiç teklif yoksa kart yanar.
- Kart sonucu 3 saniye gösterilir; bu teklif süresi değildir.
- İki bütçe de 0 ise kalan kartlar açılmadan puanlamaya geçilir.
- Puanlar 1–10; iki oyuncu da göndermeden gizli; yüksek alan kazanır, eşitlik beraberlik.
- Mevcut 105 test ve `npm run build` bozulmaz; Türkçe metin; mobilde yatay kaydırma yok.

## Review Focus

- Bütçe asla negatif olmamalı; bütçeyi aşan teklif reddedilmeli.
- Sırası olmayan oyuncunun teklifi/pası reddedilmeli; aynı anda gelen bayat teklif kabul edilmemeli.
- Pas sonrası kart doğru oyuncuya, doğru fiyata gitmeli; iki pas kartı yakmalı.
- Puanlar iki taraf da göndermeden snapshot’ta görünmemeli; kazanan/beraberlik doğru olmalı.
- Teklif süresi olmadığı için kopan oyuncu oyunu bekletir; durum korunmalı, yanlış otomatik pas olmamalı.

---

## File Structure

- Create: `server/dateCards.ts` — 60 kartlık katalog.
- Create: `src/components/DateCardView.tsx` — kartın teklif ve plan görünümü.
- Create: `src/screens/DateScreens.tsx` — açık artırma, puanlama, sonuç ekranları.
- Create: `tests/dateCards.test.ts`, `tests/roomEngine.date.test.ts`.
- Modify: `shared/types.ts` — tipler, sabitler, `GameId`, snapshot, olaylar.
- Modify: `server/roomEngine.ts` — date state, teklif/pas/puan, snapshot, resetler.
- Modify: `server/validate.ts` — oyun kimliği, teklif, puan doğrulaması.
- Modify: `server/app.ts` — katalog/opsiyonlar, socket olayları.
- Modify: `tests/server.e2e.test.ts`, `tests/validate.test.ts`.
- Modify: `src/App.tsx`, `src/screens/RoomScreen.tsx`, `src/screens/HomeScreen.tsx`, `src/styles.css`.
- Modify: `README.md`, `docs/superpowers/specs/2026-12-10-20-tl-ye-randevu-design.md` (durum).

---

### Task 1: Kart kataloğu ve temel tipler

**Files:**
- Modify: `shared/types.ts`
- Create: `server/dateCards.ts`
- Test: `tests/dateCards.test.ts`

**Interfaces:**
- Produces: `DateCategory`, `DateCard`, `DATE_CARDS: readonly DateCard[]`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { DATE_CARDS } from "../server/dateCards";
import type { DateCategory } from "../shared/types";

const CATEGORIES: DateCategory[] = [
  "mekan",
  "aktivite",
  "yeme-icme",
  "romantik",
  "final",
];

describe("randevu kartları", () => {
  it("60 kart, her kategoride 12 benzersiz kart içerir", () => {
    expect(DATE_CARDS).toHaveLength(60);
    for (const category of CATEGORIES) {
      expect(DATE_CARDS.filter((card) => card.category === category)).toHaveLength(12);
    }
    expect(new Set(DATE_CARDS.map((card) => card.id)).size).toBe(60);
  });

  it("her kartta başlık, açıklama ve emoji vardır", () => {
    for (const card of DATE_CARDS) {
      expect(card.title.trim().length).toBeGreaterThan(1);
      expect(card.description.trim().length).toBeGreaterThan(3);
      expect(card.emoji.length).toBeGreaterThan(0);
      expect(card.id).toMatch(/^[a-z0-9-]+$/);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/dateCards.test.ts`
Expected: FAIL — `server/dateCards.ts` yok.

- [ ] **Step 3: Add the types and the 60-card catalog**

`shared/types.ts`:

```ts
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
```

`server/dateCards.ts` exports `DATE_CARDS`. Kategoriler: Mekân, Aktivite, Yeme & İçme,
Romantik Dokunuş, Günün Finali. Her kategoride 12 kart; kimlikler kebab-case
(`mekan-sahil-kafesi` gibi); açıklamalar tek cümle; emoji bir karakter.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm.cmd test -- tests/dateCards.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add shared/types.ts server/dateCards.ts tests/dateCards.test.ts
git commit -m "feat: add date card catalog"
```

---

### Task 2: Açık artırma motoru

**Files:**
- Modify: `shared/types.ts`
- Modify: `server/roomEngine.ts`
- Test: `tests/roomEngine.date.test.ts`

**Interfaces:**
- Produces:
  - `DATE_BUDGET = 20`, `DATE_CARD_COUNT = 10`, `DATE_REVEAL_MS = 3000`.
  - `GameId` includes `"date"`.
  - `DateAuctionResult`, `DateSnapshot`, `RoomSnapshot.date`.
  - Events: `date:bid { amount }`, `date:pass`.
  - `RoomEngineOptions.dateCards?`, `.dateBudget?`, `.dateRevealMs?`.
  - `RoomEngine.submitBid(code, playerId, amount): RoomSnapshot`.
  - `RoomEngine.passBid(code, playerId): RoomSnapshot`.

- [ ] **Step 1: Write the failing engine tests**

Use a small catalog of 2 cards per category (10 total) and a low budget so
tests reach the end quickly:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "../server/questions";
import { RoomEngine, type SessionInfo } from "../server/roomEngine";
import type { DateCard } from "../shared/types";

const CARDS: DateCard[] = (["mekan", "aktivite", "yeme-icme", "romantik", "final"] as const)
  .flatMap((category) => [1, 2].map((n) => ({
    id: `${category}-${n}`,
    title: `${category} ${n}`,
    description: `${category} açıklama ${n}`,
    category,
    emoji: "💗",
  })));

let engine: RoomEngine;
let a: SessionInfo;
let b: SessionInfo;

beforeEach(() => {
  vi.useFakeTimers();
  engine = new RoomEngine(QUESTIONS, {
    dateCards: CARDS,
    dateBudget: 3,
    dateRevealMs: 500,
  });
  a = engine.createRoom("Ada", "bunny");
  b = engine.joinRoom(a.code, "Efe", "bear");
  engine.setGame(a.code, a.playerId, "date");
  engine.startGame(a.code, a.playerId);
});

afterEach(() => vi.useRealTimers());

function state() {
  return engine.getSnapshot(a.code)!;
}
```

Assertions to cover:

- Başlangıç: `phase === "playing"`, `date.stage === "auction"`, budgets 3/3,
  10 kart, `currentBid === 0`, `turnPlayerId === a.playerId`, `total === 10`.
- Sıra: A 1 TL; sıra B’ye geçer. B 3 TL (+2) yapar; sıra A’ya geçer. A pas
  geçer; `phase === "reveal"`, `lastResult = { card: <aynı kart>, winnerPlayerId: b.playerId, finalPrice: 3 }`,
  B bütçesi 0, B koleksiyonunda 1 kart.
- Geçersizler: sırası olmayan teklif `"Sıra aşkında."`; A açılışta 2 TL
  `"Açılış 1 TL olmalı."`; +4 artırım `"Teklif +1, +2 veya +3 olmalı."`;
  bütçe üstü `"Bütçen yetmiyor."`.
- Açan pası: A pas; B 1 TL açar; açık artırma hemen biter, kart B’ye 1 TL’ye
  gider (A paslı).
- İki pas: A pas, B pas; `lastResult.winnerPlayerId === null`,
  `finalPrice === null`, 3 sn sonra sıradaki kart.
- Süre yok: A 1 TL verdikten sonra 60 sn ilerlet; hâlâ `playing`, sıra B’de.
- Reveal: satıştan sonra `reveal`; 500 ms sonra sıradaki kart, sıra dönüşümlü.
- Erken bitiş: `dateBudget: 1` ile A 1 TL, B pas; reveal; B 1 TL, A pas;
  reveal; `phase === "results"`, `date.stage === "rating"`, kalan kartlar
  açılmaz.
- Koleksiyon: aynı kart ikinci kez satılmaz; kazananın bütçesi düşer,
  kaybedeninki değişmez.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/roomEngine.date.test.ts`
Expected: FAIL — `submitBid`/`passBid` yok.

- [ ] **Step 3: Implement the date state and auction logic**

`shared/types.ts` additions:

```ts
export const DATE_BUDGET = 20;
export const DATE_CARD_COUNT = 10;
export const DATE_REVEAL_MS = 3000;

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
```

Add `date: DateSnapshot | null` to `RoomSnapshot`; add `"date"` to `GameId`;
add `date:bid` and `date:pass` to `ClientToServerEvents`.

In `server/roomEngine.ts`:

```ts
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
```

Add `date: DateState | null` to `Room`; initialize `date: null` in `createRoom`;
add options `dateCards`, `dateBudget`, `dateRevealMs` and private fields
(defaults: `[]`, `DATE_BUDGET`, `DATE_REVEAL_MS`).

In `beginGame`, branch before the question games:

```ts
if (game === "date") {
  this.beginDateGame(room);
  return;
}
room.date = null;
```

`beginDateGame` resets questions/answers/reveal/draw/roundEndsAt, sets
`phase = "playing"`, picks 10 cards (2 per category, shuffle, then shuffle all),
sets budgets to `dateBudget`, empty collections, empty ratings, and starts
auction 0 with the first player as opener.

`pickDateCards` throws `GameError("Randevu kartları hazırlanamadı.")` if any
category has fewer than 2 cards.

`submitBid` and `passBid` follow design §7. Use `this.requireRoom`,
`this.requirePlayer`, and clear Turkish `GameError` messages. The turn always
switches after a valid bid unless the opponent has already passed; then
finalize immediately.

`finalizeDateAuction(code, room, result)` deducts the price, appends to the
winner's collection, pushes `history`, sets `lastResult`, `phase = "reveal"`,
`auction = null`, and schedules `advanceDateAuction` after `dateRevealMs`.

`advanceDateAuction` moves to the next card if `history.length < cards.length`
and at least one budget is above 0; otherwise sets `phase = "results"`,
`date.stage = "rating"`, clears auction/lastResult, `room.roundIndex = null`,
and calls `onAutoAdvance` via the reveal timer.

`getSnapshot` adds `date: this.getDateSnapshot(room)`; the helper returns null
unless the selected game is `"date"`, copies budgets/collections, and publishes
`ratings: null` until `stage === "completed"`.

Add `room.date = null` to `returnToLobby` and `leaveRoom` resets; `playAgain`
calls `beginGame` so it resets naturally.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm.cmd test -- tests/roomEngine.date.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add shared/types.ts server/roomEngine.ts tests/roomEngine.date.test.ts
git commit -m "feat: add date auction engine"
```

---

### Task 3: Puanlama, sonuç ve geçiş kilitleri

**Files:**
- Modify: `shared/types.ts`
- Modify: `server/roomEngine.ts`
- Test: `tests/roomEngine.date.test.ts`

**Interfaces:**
- Produces: `date:rate { score }` event;
  `RoomEngine.submitDateRating(code, playerId, score): RoomSnapshot`.
- `playAgain`/`returnToLobby` only when `date.stage === "completed"`.

- [ ] **Step 1: Add failing tests**

With `dateBudget: 1`, finish two auctions (A opens 1 → B passes → reveal;
B opens 1 → A passes → reveal) to reach `stage === "rating"`.

```ts
it("puanları ikisi de verene kadar gizler", () => {
  finishAuctions();
  const afterA = engine.submitDateRating(a.code, a.playerId, 8);
  expect(afterA.date?.ratings).toBeNull();
  expect(afterA.date?.ratingsSubmitted).toEqual([a.playerId]);

  const afterB = engine.submitDateRating(a.code, b.playerId, 9);
  expect(afterB.date?.ratings).toEqual({ [a.playerId]: 8, [b.playerId]: 9 });
  expect(afterB.date?.stage).toBe("completed");
  expect(afterB.date?.winnerPlayerId).toBe(a.playerId); // A'nın planı 9 aldı
});
```

Also: invalid 0/11/5.5; duplicate rating; tie → winner null; `playAgain` and
`returnToLobby` throw while `rating`; after completed they work and reset;
rejoin preserves budgets/collections/ratings.

- [ ] **Step 2: Run to verify failure**

Run: `npm.cmd test -- tests/roomEngine.date.test.ts`
Expected: FAIL — `submitDateRating` yok / kilitler yok.

- [ ] **Step 3: Implement**

Add `date:rate` to `ClientToServerEvents`. Implement `submitDateRating` per
design §7. Compute the winner from received scores:

```ts
const scoreForA = date.ratings[b.id]; // B, A'nın planını puanladı
const scoreForB = date.ratings[a.id]; // A, B'nin planını puanladı
date.winnerPlayerId =
  scoreForA === scoreForB ? null : scoreForA > scoreForB ? a.id : b.id;
```

Publish `ratings` only when completed. Gate `playAgain` and `returnToLobby`:
if `room.selectedGame === "date" && room.date?.stage !== "completed"`, throw
`GameError("Önce puanlamayı tamamlayın.")`.

- [ ] **Step 4: Run tests**

Run: `npm.cmd test -- tests/roomEngine.date.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add shared/types.ts server/roomEngine.ts tests/roomEngine.date.test.ts
git commit -m "feat: add date plan ratings"
```

---

### Task 4: Socket olayları, doğrulama ve e2e

**Files:**
- Modify: `server/validate.ts`
- Modify: `server/app.ts`
- Modify: `tests/validate.test.ts`
- Modify: `tests/server.e2e.test.ts`

**Interfaces:**
- Consumes: `DATE_CARDS`, `submitBid`, `passBid`, `submitDateRating`.
- Produces: `normalizeBidAmount`, `normalizeScore`; handlers for
  `date:bid`, `date:pass`, `date:rate`.

- [ ] **Step 1: Add failing validation tests**

```ts
expect(normalizeBidAmount(1)).toBe(1);
expect(normalizeBidAmount(20)).toBe(20);
expect(() => normalizeBidAmount(0)).toThrow("Teklif");
expect(() => normalizeBidAmount(1.5)).toThrow("Teklif");
expect(() => normalizeBidAmount("3")).toThrow("Teklif");

expect(normalizeScore(1)).toBe(1);
expect(normalizeScore(10)).toBe(10);
expect(() => normalizeScore(0)).toThrow("Puan");
expect(() => normalizeScore(11)).toThrow("Puan");
expect(normalizeGameId("date")).toBe("date");
```

- [ ] **Step 2: Run to verify failure**

Run: `npm.cmd test -- tests/validate.test.ts`
Expected: FAIL — functions missing.

- [ ] **Step 3: Implement validation and handlers**

`normalizeBidAmount`: integer 1–1000, else `GameError("Teklif geçersiz.")`.
`normalizeScore`: integer 1–10, else `GameError("Puan 1–10 arasında olmalı.")`.
Add `"date"` to `normalizeGameId`.

`server/app.ts`: import `DATE_CARDS`, add `dateCards`, `dateBudget`,
`dateRevealMs` to `GameServerOptions`, pass them to the engine
(`dateCards: options.dateCards ?? DATE_CARDS`). Add handlers following the
existing `draw:submit` pattern; use `context`, `readPayload`, `respond`, and
`broadcast`.

- [ ] **Step 4: Add the e2e test**

`createGameServer({ dateCards: TEN_TEST_CARDS, dateBudget: 1, dateRevealMs: 20 })`.
Two clients: create/join, select `"date"`, start. A bids 1; B passes; wait for
`lastResult` and `phase === "reveal"`; after 20 ms the next auction starts.
B bids 1; A passes; wait for `date.stage === "rating"`. A emits `date:rate 8`,
B emits `date:rate 9`; wait for `date.stage === "completed"`; expect
`winnerPlayerId === a.joined.playerId` and ratings map. Also assert A’s
out-of-turn bid emits `"Sıra aşkında."`.

- [ ] **Step 5: Run tests**

Run: `npm.cmd test -- tests/validate.test.ts tests/server.e2e.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add server/validate.ts server/app.ts tests/validate.test.ts tests/server.e2e.test.ts
git commit -m "feat: add date game socket events"
```

---

### Task 5: Oyun arayüzü

**Files:**
- Create: `src/components/DateCardView.tsx`
- Create: `src/screens/DateScreens.tsx`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `RoomSnapshot`, `DateSnapshot`, `DateCard`, `DateCategory`,
  `DATE_BUDGET`.
- Produces: `DateGame`, `DateResults`, `DateCardView`.

- [ ] **Step 1: Build the card view**

`DateCardView({ card, variant = "auction" }: { card: DateCard; variant?: "auction" | "plan" })`
renders an article with category label, emoji, title, description. Category
labels: Mekân, Aktivite, Yeme & İçme, Romantik Dokunuş, Günün Finali.
Category class: `date-card--${card.category}`.

- [ ] **Step 2: Build `DateGame`**

Props: `state`, `playerId`, `online`, `onLeave`, `onBid`, `onPass`,
`onOpenChat`, `unreadChat`.

- If `state.phase === "reveal"`: show `date.lastResult` card and
  “{name}’e gitti · {price} TL” or “Kimse istemedi, kart geçildi.”; no countdown.
- Else: round meter “Kart {roundIndex + 1} / {total}”, card, budget chips,
  current bid, turn status.
- Your turn:
  - `currentBid === 0`: one “1 TL ile aç” button + “Pas geç”.
  - Else: +1/+2/+3 buttons with resulting total, disabled above budget;
    “Pas geç”.
  - Budget 0: only “Pas geç”.
- Not your turn: “Aşkın düşünüyor…” and no active bid buttons.
- Footnote: “TL oyun içidir, gerçek para değildir.” and the pass rule.
- Partner offline note when `!partner.connected`.

- [ ] **Step 3: Build `DateResults`**

Props: `state`, `playerId`, `online`, `onLeave`, `onAgain`, `onLobby`, `onRate`,
`onOpenChat`, `unreadChat`.

Rating stage:
- Show partner’s plan first with 1–10 buttons and “Puanı gönder”.
- After submitting, show “Puanın kaydedildi; aşkının puanı bekleniyor…”.
- Show your own plan below. Hide all scores. Keep “Bir tur daha” and
  “Oyun değiştir” disabled/hidden until completed.

Completed:
- Winner banner: you / partner / “Berabere 🫶”.
- Both plans, spent/remaining budget, and the two scores with clear labels:
  “Aşkının planına verdiğin puan: X/10” and
  “Senin planına aşkının verdiği puan: Y/10”.
- Note that the score only measures the plan, not the relationship.
- Buttons: “Bir tur daha”, host “Oyun değiştir”, “Odadan ayrıl”.

Plan grouping: category order
`mekan, aktivite, yeme-icme, romantik, final`; show only categories with cards.
Empty plan: “Bu planda henüz kart yok.”

- [ ] **Step 4: Add styles**

Add `.date-*` classes to `src/styles.css`: big auction card, category colors,
budget chips, bid grid, pass button, reveal, plan pair (2 columns desktop,
1 column mobile), mini plan cards, rating 5×2 grid, winner banner. Use
`min-width: 0` and wrapping; no fixed widths that overflow at 390 px.

- [ ] **Step 5: Typecheck/build**

Run: `npm.cmd run build`
Expected: build passes (components not wired yet).

- [ ] **Step 6: Commit**

```bash
git add src/components/DateCardView.tsx src/screens/DateScreens.tsx src/styles.css
git commit -m "feat: add date game screens"
```

---

### Task 6: Bağlantılar, lobi ve ana sayfa

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/screens/RoomScreen.tsx`
- Modify: `src/screens/HomeScreen.tsx`
- Modify: `src/styles.css`

- [ ] **Step 1: Wire App actions**

```ts
function placeBid(amount: number) {
  socket.emit("date:bid", { amount });
}
function passBid() {
  socket.emit("date:pass");
}
function rateDate(score: number) {
  socket.emit("date:rate", { score });
}
```

Pass `onBid`, `onPass`, `onRate` to `RoomScreen`.

- [ ] **Step 2: Wire RoomScreen**

Add the props; import `DateGame`/`DateResults`. In playing/reveal:
`selectedGame === "date"` → `DateGame`. In results → `DateResults`. Add the
fifth room-list button “20 TL’ye Randevu” (🎟️) with the same host/guest
patterns. Add the game CTA branches: “oyun 05 · 20 tl’ye randevu”, title,
description, start label “Açık artırmayı başlat 🎟️”.

- [ ] **Step 3: Add the home card and grid**

Add a fifth `game-card--live` for “20 TL’ye Randevu”. Change `.game-grid`
desktop columns to fit five cards (`repeat(auto-fit, minmax(230px, 1fr))`);
keep the existing <=980 px single-column behavior.

- [ ] **Step 4: Build**

Run: `npm.cmd run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/screens/RoomScreen.tsx src/screens/HomeScreen.tsx src/styles.css
git commit -m "feat: wire date game into rooms"
```

---

### Task 7: Dokümanlar, tam doğrulama ve tarayıcı testi

**Files:**
- Modify: `README.md`
- Modify: `docs/superpowers/specs/2026-12-10-20-tl-ye-randevu-design.md`

- [ ] **Step 1: Update README**

Add the game to the list, the 60-card catalog, 20 TL/+1/+2/+3/no timer/pass
rules, ratings and the no-DB/in-memory limit. Update the test count after the
final run.

- [ ] **Step 2: Mark the design approved**

Change `Durum: Onay bekliyor` to `Durum: Onaylandı (2026-12-10)`.

- [ ] **Step 3: Run the full suite**

Run: `npm.cmd test`
Expected: all tests pass (105 existing + new).

Run: `npm.cmd run build`
Expected: PASS.

- [ ] **Step 4: Browser smoke test**

With `npm.cmd run dev` running, open two tabs. Create/join a room, select
“20 TL’ye Randevu”, start. For each of 10 cards: opener bids 1 TL, the other
passes; verify the 3 s result and the next card. After 10 cards, rate the
partner’s plan from both tabs; verify scores are hidden until both submit,
the winner/draw is correct, and the plans show spent/remaining budgets.
Check “Bir tur daha” resets budgets/collections and the host can return to the
lobby after completion. Check 390 px width for horizontal overflow (DOM
`scrollWidth <= clientWidth`).

- [ ] **Step 5: Final commit**

```bash
git add README.md docs/superpowers/specs/2026-12-10-20-tl-ye-randevu-design.md
git commit -m "docs: document date auction game"
```

---

## Self-Review Notes

- Spec coverage: catalog, budget, auction, +1/+2/+3, pass, no timer, early finish,
  collections, plans, ratings, winner/tie, rejoin, rematch, no DB.
- Type consistency: `DateSnapshot`, `DateAuctionResult`, `submitBid`, `passBid`,
  `submitDateRating`, `date:bid`, `date:pass`, `date:rate` match across tasks.
- Review Focus tests live in Tasks 2–4 (budget, turn, pass, rating leak, no-timer).
