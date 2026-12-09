# İkimiz — İlk Oyun Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** İki cihazdan canlı oynanan, oda kodlu, tek oyunlu ("Beni Ne Kadar Tanıyorsun?") çiftler için tatlı bir web sitesi çıkarmak.

**Architecture:** React + Vite tek sayfa istemci; Node/Express + Socket.IO tek sunucu. Oyun durumu bellekte, sunucu otoriter; istemciye yalnızca temizlenmiş durum yayınlanır. Üretimde Express `dist/` klasörünü servis eder.

**Tech Stack:** TypeScript, React 19, Vite, Node 24, Express 4, Socket.IO 4, Vitest, özel CSS.

**Spec:** `docs/superpowers/specs/2026-12-09-ikimiz-ilk-oyun-design.md`

## Global Constraints

- Tüm kullanıcı metinleri Türkçe; ton samimi, cinsiyetsiz, kısa ve oyunbaz.
- Oda başına en fazla 2 oyuncu; 6 tur; her oyuncu 3 kez konu; her soruda 4 seçenek.
- 24 soruluk sabit havuz; aynı odada havuz tükenene kadar soru tekrarı yok.
- Oda kodu: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` alfabesinden 5 karakter.
- Takma ad 2–16 Unicode kod noktası; avatarlar sabit 8 seçenek; başka kullanıcı içeriği yok.
- Hesap, veritabanı, sohbet, dosya yükleme, analitik, çerez yok; `sessionStorage` yalnızca oyun jetonu.
- Sunucu otoriter; reveal öncesi cevaplar ve hiçbir koşulda jetonlar istemciye gitmez.
- Reveal 3200 ms sonra otomatik ilerler (testlerde 20 ms'e düşürülebilir).
- Mobil öncelikli, 360 px'te taşmaz; Fredoka + Nunito; belirtilen palet; UI kütüphanesi/Tailwind yok.
- Oda kurma sınırı: IP başına saatte 10 oda.
- Tek Express+Socket.IO sunucusu; üretimde `dist/` statik; geliştirmede Vite `/socket.io` proxy.
- Test: Vitest. Build: `tsc --noEmit && vite build`. Üretim başlangıcı: `npm start`.
- Yorumlar yalnızca neden'i açıklar; bilinçli kısayollar `shortcut:` etiketiyle işaretlenir.

## Review Focus

1. **Çift/aynı an cevap ve hızlı tıklama:** aynı oyuncudan ikinci cevap reddedilmeli, puan bir kez artmalı, tek reveal olmalı.
2. **Oyun ortasında yenileme/yeniden bağlanma:** koltuk, cevaplar, skor ve faz kaybolmamalı; reveal sırasında reconnect doğru sahneyi göstermeli.
3. **Geçersiz/dolu oda ve üçüncü oyuncu:** dostça Türkçe hata dönmeli, sunucu çökmemeli.
4. **Bozuk payload'lar:** uzun/kısa/emoji ad, beyaz boşluk, bilinmeyen avatar, hatalı kod ve cevap indeksi sunucuda reddedilmeli; istemcide XSS oluşmamalı.
5. **Reveal zamanlayıcısı beklerken ayrılma/başlatma:** zamanlayıcı iptal edilmeli, hayalet oda veya çift ilerleme kalmamalı.

---

## File Structure

```
package.json, tsconfig.json, vite.config.ts, vitest.config.ts, index.html
public/favicon.svg
shared/types.ts        # AvatarId, Question, RoomSnapshot, socket event tipleri, sabitler
shared/avatars.ts      # 8 avatar + emoji/etiket
shared/errors.ts       # GameError
server/questions.ts    # 24 soru havuzu
server/validate.ts     # sınır doğrulaması
server/roomEngine.ts   # oda + oyun durum makinesi (saf TS, socket bilmez)
server/rateLimit.ts    # IP başına oda kurma sınırı
server/app.ts          # Express + Socket.IO bağlama, statik servis
server/index.ts        # dinleyici
src/main.tsx, src/App.tsx, src/styles.css
src/lib/socket.ts, src/lib/session.ts, src/lib/invite.ts
src/components/{AvatarPicker,Logo,Toast,PlayerSeat,CopyButton}.tsx
src/screens/HomeScreen.tsx
src/screens/RoomScreen.tsx
tests/{questions,validate,roomEngine.lifecycle,roomEngine.game,rateLimit,server.e2e}.test.ts
README.md, render.yaml
```

---

### Task 1: Proje iskeleti ve tasarım temelleri

**Files:**
- Create: `package.json`, `.gitignore`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `public/favicon.svg`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `README.md`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test`, `npm start` komutları; CSS değişkenleri (`--cream`, `--ink`, `--rose`, `--rose-dark`, `--blush`, `--peach`, `--mint`, `--lavender`, `--gold`).

- [ ] **Step 1: Git deposu ve npm iskeletini kur**

```powershell
git init
npm.cmd init -y
npm.cmd install react react-dom express socket.io socket.io-client tsx
npm.cmd install -D typescript vite @vitejs/plugin-react @types/react @types/react-dom @types/node @types/express concurrently vitest
```

`package.json` script'leri: `dev` (concurrently ile `dev:server` + `dev:client`), `dev:server` = `tsx watch server/index.ts`, `dev:client` = `vite`, `build` = `tsc --noEmit && vite build`, `start` = `tsx server/index.ts`, `test` = `vitest run`, `test:watch` = `vitest`. `"type": "module"` ekle.

- [ ] **Step 2: TypeScript/Vite/Vitest ayarlarını yaz**

`tsconfig.json`: `strict: true`, `noEmit: true`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `types: ["vite/client", "node"]`, include `src`, `server`, `shared`, `tests`.

`vite.config.ts`: React eklentisi + `/socket.io` için `http://localhost:3001` hedefli `ws: true` proxy.

`vitest.config.ts`: `environment: "node"`, include `tests/**/*.test.ts`.

`.gitignore`: `node_modules`, `dist`, `.env*`, `*.log`.

- [ ] **Step 3: HTML iskeletini ve tasarım temellerini koy**

`index.html`: `lang="tr"`, başlık `İkimiz — Aşkım, oyun oynayalım mı?`, meta description, OG başlık/açıklama, Google Fonts (Fredoka 600/700, Nunito 400/600/700), favicon.

`src/styles.css`: belirtilen palet CSS değişkenleri, `box-sizing: border-box`, Fredoka/Nunito font aileleri, krem zemin, `::selection`, görünür `:focus-visible` halkası, `prefers-reduced-motion` sıfırlaması.

`src/App.tsx` geçici olarak `İkimiz` başlıklı imleç göstermelik ekran döndürsün; `src/main.tsx` React kökünü bağlasın.

- [ ] **Step 4: Derlemenin geçtiğini doğrula**

Run: `npm.cmd run build`
Expected: `tsc --noEmit` hatasız, Vite `dist/` üretir.

- [ ] **Step 5: İlk commit**

```powershell
git add -A
git commit -m "chore: scaffold Vite React app with design tokens"
```

---

### Task 2: Alan tipleri, avatar listesi, soru havuzu ve doğrulama

**Files:**
- Create: `shared/types.ts`, `shared/avatars.ts`, `shared/errors.ts`, `server/questions.ts`, `server/validate.ts`
- Test: `tests/questions.test.ts`, `tests/validate.test.ts`

**Interfaces:**
- Produces:
  - `AvatarId = "bunny" | "bear" | "fox" | "cat" | "panda" | "koala" | "frog" | "chick"`; `AVATARS: Record<AvatarId, { emoji: string; label: string }>`; `AVATAR_IDS: AvatarId[]`.
  - `Question = { id: string; text: string; options: readonly [string, string, string, string] }`; `QUESTIONS: readonly Question[]` (24 adet).
  - `TOTAL_ROUNDS = 6`, `REVEAL_DELAY_MS = 3200`, `ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"`, `ROOM_CODE_LENGTH = 5`.
  - `RoomSnapshot`, `PublicPlayer`, `Phase`, `Reveal`, `ClientToServerEvents`, `ServerToClientEvents`.
  - `GameError extends Error`.
  - `normalizeName(raw: unknown): string`, `normalizeAvatar(raw: unknown): AvatarId`, `normalizeCode(raw: unknown): string`, `normalizeOptionIndex(raw: unknown): number`, `normalizeToken(raw: unknown): string`.

- [ ] **Step 1: Soru havuzu testini yaz**

`tests/questions.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../server/questions";

describe("soru havuzu", () => {
  it("24 benzersiz, 4 seçenekli soru içerir", () => {
    expect(QUESTIONS).toHaveLength(24);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(24);
    for (const q of QUESTIONS) {
      expect(q.text.endsWith("?")).toBe(true);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options.every((o) => o.trim().length > 0)).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Testin başarısız olduğunu gör**

Run: `npm.cmd test -- tests/questions.test.ts`
Expected: FAIL — `server/questions.ts` yok.

- [ ] **Step 3: Tipleri, avatarları, hatayı ve 24 soruyu yaz**

`shared/types.ts` en az şunları içersin:

```ts
export type Phase = "lobby" | "playing" | "reveal" | "results";
export type Question = { id: string; text: string; options: readonly [string, string, string, string] };
export type PublicPlayer = { id: string; name: string; avatar: AvatarId; connected: boolean; score: number; isHost: boolean };
export type Reveal = { subjectId: string; guesserId: string; subjectAnswer: number; guesserAnswer: number; correct: boolean };
export type RoomSnapshot = {
  code: string; phase: Phase; players: PublicPlayer[];
  roundIndex: number | null; subjectId: string | null;
  question: Pick<Question, "id" | "text" | "options"> | null;
  answeredPlayerIds: string[]; reveal: Reveal | null;
};
```

`ClientToServerEvents` / `ServerToClientEvents` design §6'daki olaylarla birebir; `room:joined` yükü `{ code, playerId, token }`. `server/questions.ts` yukarıdaki testi geçen 24 nötr soruyu içerir (design §5'teki ton; seçenekler samimi ve kısa).

`server/validate.ts` davranışı:
- `normalizeName`: kontrol karakterlerini boşluğa çevir, boşlukları tekille, trim et; Unicode kod noktası 2–16 değilse `GameError("Takma ad 2–16 karakter olmalı.")`.
- `normalizeAvatar`: `AVATAR_IDS` dışındaysa `GameError("Avatar seçimi geçersiz.")`.
- `normalizeCode`: `trim().toUpperCase()`, `^[A-HJ-NP-Z2-9]{5}$` değilse `GameError("Oda kodu geçersiz.")`.
- `normalizeOptionIndex`: `Number.isInteger` ve 0–3 değilse `GameError("Geçersiz cevap.")`.
- `normalizeToken`: `^[a-f0-9]{32}$` değilse `GameError("Oturum bilgisi geçersiz.")`.

- [ ] **Step 4: Doğrulama testlerini yaz ve geçir**

`tests/validate.test.ts` örnekleri:

```ts
expect(normalizeName("  Ada   Lovelace ")).toBe("Ada Lovelace");
expect(() => normalizeName("A")).toThrow("2–16");
expect(() => normalizeName("x".repeat(17))).toThrow("2–16");
expect(normalizeName("Ada\nLovelace")).toBe("Ada Lovelace");
expect(normalizeCode(" k7pqa ")).toBe("K7PQA");
expect(() => normalizeCode("K7PQ0")).toThrow("Oda kodu");
expect(normalizeOptionIndex(3)).toBe(3);
expect(() => normalizeOptionIndex(4)).toThrow("Geçersiz cevap");
expect(() => normalizeAvatar("dragon")).toThrow("Avatar");
```

Run: `npm.cmd test -- tests/questions.test.ts tests/validate.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add shared server tests package.json
git commit -m "feat: add domain types, question pool, and input validation"
```

---

### Task 3: Oda yaşam döngüsü motoru

**Files:**
- Create: `server/roomEngine.ts`
- Test: `tests/roomEngine.lifecycle.test.ts`

**Interfaces:**
- Produces:
  - `RoomEngine` sınıfı: `constructor(questions: readonly Question[], options?: { now?: () => number; revealDelayMs?: number; onAutoAdvance?: (code: string) => void })`
  - `createRoom(name: string, avatar: AvatarId): SessionInfo`
  - `joinRoom(code: string, name: string, avatar: AvatarId): SessionInfo`
  - `rejoinRoom(code: string, token: string): SessionInfo`
  - `leaveRoom(code: string, playerId: string): { state: RoomSnapshot | null; closed: boolean }`
  - `markDisconnected(code: string, playerId: string): RoomSnapshot | null`
  - `getSnapshot(code: string): RoomSnapshot | null`
  - `hasRoom(code: string): boolean`
  - `cleanup(): void`
  - `SessionInfo = { code: string; playerId: string; token: string; state: RoomSnapshot }`
- Consumes: Task 2 tipleri, `GameError`, `ROOM_CODE_ALPHABET`, `TOTAL_ROUNDS`.

- [ ] **Step 1: Yaşam döngüsü testlerini yaz**

`tests/roomEngine.lifecycle.test.ts` şunları doğrulasın:

```ts
it("oda kurar ve ikinci oyuncuyu alır", () => {
  const a = engine.createRoom("Ada", "bunny");
  const b = engine.joinRoom(a.code, "Efe", "bear");
  const s = engine.getSnapshot(a.code)!;
  expect(s.players.map((p) => [p.name, p.isHost])).toEqual([["Ada", true], ["Efe", false]]);
  expect(s.phase).toBe("lobby");
  expect(JSON.stringify(s)).not.toContain(a.token);
});

it("üçüncü oyuncuyu ve hatalı jetonu reddeder", () => {
  expect(() => engine.joinRoom(a.code, "Üçüncü", "cat")).toThrow("dolu");
  expect(() => engine.rejoinRoom(a.code, "0".repeat(32))).toThrow();
});

it("kopmayı işaretler, jetonla geri döndürür", () => {
  engine.markDisconnected(a.code, b.playerId);
  expect(engine.getSnapshot(a.code)!.players[1].connected).toBe(false);
  const back = engine.rejoinRoom(a.code, b.token);
  expect(engine.getSnapshot(a.code)!.players[1].connected).toBe(true);
  expect(back.playerId).toBe(b.playerId);
});

it("ayrılan oyuncuyu çıkarır, host'u devreder, son kişide odayı siler", () => {
  engine.leaveRoom(a.code, a.playerId);
  const s = engine.getSnapshot(a.code)!;
  expect(s.players).toHaveLength(1);
  expect(s.players[0].isHost).toBe(true);
  expect(engine.leaveRoom(a.code, b.playerId)).toEqual({ state: null, closed: true });
  expect(engine.hasRoom(a.code)).toBe(false);
});
```

Ayrıca: 5 haneli kod alfabesi, oda kodlarının benzersizliği, `cleanup()` ile 5 dakika kopuk odanın silinmesi ve bağlı odanın silinmemesi.

- [ ] **Step 2: Testi çalıştır, başarısız olduğunu gör**

Run: `npm.cmd test -- tests/roomEngine.lifecycle.test.ts`
Expected: FAIL — `RoomEngine` yok.

- [ ] **Step 3: Motorun oda kısmını uygula**

`Room` iç alanları: `code`, `hostId`, `players` (`id`, `name`, `avatar`, `token`, `connected`, `score`), `phase`, `roundIndex`, `questions`, `usedQuestionIds`, `subjectId`, `answers`, `reveal`, `emptySince`. `rooms: Map<string, Room>`; `timers: Map<string, ReturnType<typeof setTimeout>>`.

Kurallar:
- Kod üretimi `ROOM_CODE_ALPHABET` + `randomBytes`; çakışırsa yeniden dene.
- `randomBytes(16).toString("hex")` jeton; `randomUUID()` oyuncu kimliği.
- Oda yoksa `GameError("Oda bulunamadı. Kodu kontrol et.")`; doluysa `GameError("Bu oda dolu 💔")`.
- Snapshot'ta jeton ve ham cevap yok; `answeredPlayerIds = Object.keys(answers)`.
- `leaveRoom` host'u kalan oyuncuya devreder, oyun alanlarını ve skorları sıfırlar, bekleyen zamanlayıcıyı iptal eder.
- `markDisconnected` tüm oyuncular kopuksa `emptySince = now()`; yeniden bağlanınca `null`.
- `cleanup()`: tüm oyuncular kopuk ve `now - emptySince >= 5 dakika` olan odaları siler; zamanlayıcılarını iptal eder.

- [ ] **Step 4: Testleri geçir**

Run: `npm.cmd test -- tests/roomEngine.lifecycle.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add server/roomEngine.ts tests/roomEngine.lifecycle.test.ts
git commit -m "feat: add room lifecycle engine"
```

---

### Task 4: Oyun döngüsü, puanlama ve soru destesi

**Files:**
- Modify: `server/roomEngine.ts`
- Test: `tests/roomEngine.game.test.ts`

**Interfaces:**
- Produces: `startGame(code, playerId): RoomSnapshot`, `submitAnswer(code, playerId, optionIndex): RoomSnapshot`, `playAgain(code, playerId): RoomSnapshot`.
- Consumes: Task 3 `RoomEngine`; `TOTAL_ROUNDS`, `REVEAL_DELAY_MS`; `onAutoAdvance(code)`.

- [ ] **Step 1: Oyun testlerini yaz**

`tests/roomEngine.game.test.ts`:

```ts
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("iki bağlı oyuncuyla başlar, sırayla konu olur ve puanı bir kez artırır", () => {
  const a = engine.createRoom("Ada", "bunny");
  const b = engine.joinRoom(a.code, "Efe", "bear");
  let s = engine.startGame(a.code, a.playerId);
  expect(s.phase).toBe("playing");
  expect(s.subjectId).toBe(a.playerId);

  s = engine.submitAnswer(a.code, a.playerId, 1);
  expect(s.reveal).toBeNull(); // ikinci cevap gelmeden açılmaz
  expect(s.answeredPlayerIds).toEqual([a.playerId]);

  s = engine.submitAnswer(a.code, b.playerId, 1);
  expect(s.phase).toBe("reveal");
  expect(s.reveal).toMatchObject({ subjectAnswer: 1, guesserAnswer: 1, correct: true });
  expect(s.players.find((p) => p.id === b.playerId)!.score).toBe(1);

  vi.advanceTimersByTime(3200);
  expect(engine.getSnapshot(a.code)!.roundIndex).toBe(1);
  expect(engine.getSnapshot(a.code)!.subjectId).toBe(b.playerId);
});

it("ikinci cevabı ve reveal sonrası cevabı reddeder", () => {
  expect(() => engine.submitAnswer(a.code, a.playerId, 2)).toThrow();
});

it("6 tur sonunda sonuç verir, yeniden oyunda skoru sıfırlar", () => { /* 6 tur tamamla, results bekle, playAgain */ });

it("aynı odada 24 soru tükenene kadar tekrar etmez", () => { /* 4 oyun oyna, tüm soru id'lerini topla, 24 benzersiz bekle */ });

it("reveal beklerken ayrılınca zamanlayıcıyı iptal eder", () => {
  /* reveal'e gel, leaveRoom, 3200 ms ilerlet, odada hayalet tur olmadığını doğrula */
});
```

- [ ] **Step 2: Testleri çalıştır, başarısız olduğunu gör**

Run: `npm.cmd test -- tests/roomEngine.game.test.ts`
Expected: FAIL — `startGame` yok.

- [ ] **Step 3: Oyun döngüsünü uygula**

- `startGame`: oda lobide, 2 oyuncu, ikisi de bağlı; skorlar 0; soru destesinden 6; `phase="playing"`, `roundIndex=0`, `subjectId=players[0].id`.
- Deste: `available = questions.filter(q => !usedQuestionIds.includes(q.id))`; 6'dan azsa `usedQuestionIds=[]` ve tüm havuz; Fisher–Yates; 6 seç; id'leri kullanıldıya ekle.
- `submitAnswer`: faz `playing`, oyuncu odada, indeks 0–3, oyuncu daha önce cevaplamadı. İki cevap gelince `subject = players[roundIndex % 2]`, diğeri guesser; `reveal` hesapla; doğruysa guesser +1; faz `reveal`; 3200 ms sonra bir kez `advance`.
- `advance`: oda varsa ve faz hâlâ `reveal` ise; `roundIndex === 5` → `results` (answers/reveal temiz, roundIndex/subjectId null), değilse `roundIndex++`, answers/reveal temiz, faz `playing`; `onAutoAdvance(code)` çağır. Zamanlayıcı kaydını sil.
- `playAgain`: yalnızca `results`; yeni deste, skorlar 0, faz playing, round 0; eski zamanlayıcıyı iptal et.
- Konu/cevap sızıntısı yok: snapshot'ta `answers` alanı hiç yok; reveal yokken cevaplar görünmez.

- [ ] **Step 4: Testleri geçir**

Run: `npm.cmd test -- tests/roomEngine.game.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add server/roomEngine.ts tests/roomEngine.game.test.ts
git commit -m "feat: implement six-round guessing game loop"
```

---

### Task 5: Socket.IO sunucusu, hız sınırı ve uçtan uca test

**Files:**
- Create: `server/rateLimit.ts`, `server/app.ts`, `server/index.ts`
- Test: `tests/rateLimit.test.ts`, `tests/server.e2e.test.ts`
- Modify: `package.json` (gerekirse script yok)

**Interfaces:**
- Produces:
  - `createRateLimiter(opts: { max: number; windowMs: number }): (key: string, now?: number) => boolean`
  - `createGameServer(opts?: { revealDelayMs?: number; rateLimitMax?: number }): { app: Express; httpServer: Server; io: SocketIOServer; engine: RoomEngine; close(): Promise<void> }`
  - Varsayılan port `3001` (`PORT` env ile ezilir).
- Consumes: Task 2 doğrulama, Task 3/4 `RoomEngine`.

- [ ] **Step 1: Hız sınırı testini yaz**

`tests/rateLimit.test.ts`:

```ts
const allow = createRateLimiter({ max: 2, windowMs: 1000 });
expect(allow("1.1.1.1", 0)).toBe(true);
expect(allow("1.1.1.1", 10)).toBe(true);
expect(allow("1.1.1.1", 20)).toBe(false);
expect(allow("1.1.1.1", 1100)).toBe(true);
expect(allow("2.2.2.2", 30)).toBe(true);
```

- [ ] **Step 2: Hız sınırını uygula ve testi geçir**

`createRateLimiter` her anahtar için zaman damgası dizisi tutar; pencere dışındakileri atar; limit aşılırsa `false`. Bellekte; `shortcut: in-memory IP rate limit, upgrade if multi-instance deployment`.

Run: `npm.cmd test -- tests/rateLimit.test.ts`
Expected: PASS.

- [ ] **Step 3: Uçtan uca testi yaz**

`tests/server.e2e.test.ts` gerçek Socket.IO istemcileriyle:
- Sunucuyu `listen(0)` ile rastgele portta aç; `close()` ile kapat.
- A `room:create` → `room:joined` + `room:state` (lobi, 1 oyuncu).
- B `room:join` → iki oyuncu; üçüncü C `room:join` → `room:error` (dolu).
- A `game:start`; 6 tur boyunca doğru sırayla iki cevap gönder; her turda ikinci cevaptan sonra `reveal`; `revealDelayMs: 20` ile kısa bekle; 6. tur sonunda `results`.
- A cevap verdikten sonra B'nin aldığı state'te `reveal === null` ve `"answers" in state === false`; `answeredPlayerIds` sadece A.
- Skorlar sonuçta doğru; `game:again` yeni oyunu başlatır.
- B ayrılır; A state'inde tek oyuncu ve lobi.
- A kopar; `room:rejoin` ile jetonu kullanarak döner; state korunur.
- Geçersiz kod / bozuk payload (`normalizeName` sınırı) `room:error` döndürür.

- [ ] **Step 4: Sunucuyu uygula ve testleri geçir**

`server/app.ts`:
- `express()`, `createServer`, `new Server<ClientToServerEvents, ServerToClientEvents>(httpServer)`.
- Socket başına `{ code?, playerId? }`; olaylar: create/join/rejoin/start/answer/again/leave.
- Her başarılı işlemden sonra `io.to(code).emit("room:state", engine.getSnapshot(code)!)`; `room:joined` önce gider.
- `onAutoAdvance`: oda varsa state yayınla.
- `room:error` Türkçe `GameError.message`; bilinmeyen hata loglanır, genel mesaj gider.
- `disconnect`: `engine.markDisconnected` + state yayını.
- Oda kurma: `rateLimitMax` (varsayılan 10) / saat; IP `x-forwarded-for` ilk değeri veya `socket.handshake.address`; aşılırsa `GameError("Çok fazla oda açtın, biraz sonra tekrar dene.")`.
- `express.static(resolve(process.cwd(), "dist"))` + GET fallback `dist/index.html`; `GET /health` → `{ ok: true }`.
- `close()`: cleanup interval temizle, `io.close()`, `httpServer.close()` promise.
- `server/index.ts`: `createGameServer().httpServer.listen(process.env.PORT ?? 3001)`; `console.log` tek satır.

Run: `npm.cmd test`
Expected: tüm testler PASS.

- [ ] **Step 5: Commit**

```powershell
git add server tests package.json
git commit -m "feat: expose authoritative game server over Socket.IO"
```

---

### Task 6: İstemci kabuğu, ana sayfa ve lobi

**Files:**
- Create: `src/lib/socket.ts`, `src/lib/session.ts`, `src/lib/invite.ts`, `src/components/AvatarPicker.tsx`, `src/components/Logo.tsx`, `src/components/Toast.tsx`, `src/components/PlayerSeat.tsx`, `src/components/CopyButton.tsx`, `src/screens/HomeScreen.tsx`, `src/screens/RoomScreen.tsx`
- Modify: `src/App.tsx`, `src/styles.css`, `index.html`
- Test: manuel tarayıcı

**Interfaces:**
- Produces:
  - `socket: Socket<ServerToClientEvents, ClientToServerEvents>`
  - `loadSession(): SavedSession | null`, `saveSession(s)`, `clearSession()`; `SavedSession = { code; playerId; token }`; anahtar `ikimiz.session.v1`.
  - `readRoomCode(search: string): string | null`, `buildInviteLink(code: string): string` (origin + `?oda=CODE`).
  - `AvatarPicker({ value, onChange, disabled })`, `CopyButton({ text, label })`.
- Consumes: Task 2 paylaşılan tipler/avatarlar; Task 5 socket olayları.

- [ ] **Step 1: İstemci yardımcılarını yaz**

- `socket.ts`: `io()` tek örnek; tip parametreleriyle.
- `session.ts`: `sessionStorage`, bozuk JSON'u yok say, `saveSession` doğrulamalı.
- `invite.ts`: `URLSearchParams`; kod normalize (büyük harf, 5 karakter) ve `buildInviteLink`.

- [ ] **Step 2: App bağlantı akışını kur**

- Açılışta `readRoomCode(location.search)`, `loadSession`.
- Socket `connect` olduğunda: URL kodu yoksa veya oturum koduyla aynıysa `room:rejoin { code, token }`; farklı URL kodu varsa ana sayfada join formu.
- `room:joined` → oturumu kaydet, `playerId` state'e al, URL'yi `?oda=CODE` yap.
- `room:state` → state'e yaz; lobi/oyun/sonuç `RoomScreen`'e geç.
- `room:error` → toast; `room:closed` → oturumu temizle, ana sayfaya dön.
- `disconnect` → üstte "Bağlantı koptu, tekrar deniyoruz..." bandı; `connect` → otomatik rejoin.
- Odadan ayrıl: `room:leave` gönder, oturumu temizle, URL'yi temizle, ana sayfa.

- [ ] **Step 3: Ana sayfayı tasarla**

- Hero: sol metin ("Aşkım, oyun oynayalım mı?"), sağda iki telefon/avatar illüstrasyonu (CSS); iki ana buton: "Oda kur" / "Odaya katıl".
- Butonla açılan panelde iki sekme; ad alanı, avatar seçici, oda kodu alanı (join), gönder butonu; yükleniyor durumu; URL'de kod varsa join sekmesi ve kod dolu.
- "Nasıl oynanır?" 3 adım; oyun kartı "Beni Ne Kadar Tanıyorsun?"; diğer oyunlar "yakında"; footer.
- Dekoratif yüzen kalpler; `prefers-reduced-motion` ile durur. Mobil 360 px'te tek sütun.

- [ ] **Step 4: Lobiyi tasarla**

- `RoomScreen` lobi: üstte logo + oda kodu + kopyala; iki `PlayerSeat` (boş koltukta "Aşkın yolda..." animasyonu); davet panelinde kod ve link kopyalama; bağlantı durumu; "Odadan ayrıl".
- İki oyuncu varsa oyun kartı görünür; "Başla" butonu bu görevde pasif/yer tutucu (Task 7'de bağlanır). Oyun fazı gelirse basit yer tutucu metin.
- Bağlantısı kopan oyuncu koltuğunda "Bağlantı bekleniyor..." göster.

- [ ] **Step 5: İki sekmede elle doğrula**

Run: `npm.cmd run dev`
- Sekme 1: oda kur → kod/link görünür.
- Sekme 2: linkle aç → join formu kod dolu; katıl → iki koltuk da dolu.
- Sekme 1'de yenile → aynı odaya dön.
- Sekme 2'yi kapat/aç → rejoin; sekme 1'de "bağlantı bekleniyor" → geri dönünce düzelir.
- 360 px görünümde taşma yok; klavye ile form doldurulabiliyor.

- [ ] **Step 6: Build + commit**

Run: `npm.cmd run build`
Expected: PASS.

```powershell
git add src index.html
git commit -m "feat: add landing page, room join flow, and lobby"
```

---

### Task 7: Oyun ekranı ve start akışı

**Files:**
- Modify: `src/screens/RoomScreen.tsx`, `src/App.tsx`, `src/styles.css`
- Test: manuel iki sekmeli oyun

**Interfaces:**
- Consumes: `RoomSnapshot`, `answeredPlayerIds`, `reveal`, `subjectId`; `socket.emit("game:start")`, `socket.emit("game:answer", { optionIndex })`.
- Produces: lobi "Başla" butonu; oyun ve reveal görünümleri.

- [ ] **Step 1: Lobi start butonunu bağla**

İki oyuncu bağlıysa "Başla" aktif; tıklayınca `game:start`; hata toast'a düşer. (Sunucu zaten 2 bağlı oyuncu ister.)

- [ ] **Step 2: Oyun ekranını uygula**

- Üstte iki oyuncunun avatarı, adı, skoru; ortada tur göstergesi (6 nokta) ve sıra bandı.
- Konu oyuncuya "Senin hakkında — doğru cevabı seç.", diğerine "Aşkının cevabını tahmin et."; `aria-live="polite"`.
- Soru kartı + 4 büyük seçenek butonu; seçince `game:answer`; seçim kilitlenir.
- Cevap verdikten sonra "Cevabın kaydedildi 💌 / Aşkın bekleniyor..." durumu; partner cevaplamadıysa bekleme animasyonu.
- `answeredPlayerIds` kendi kimliğini içeriyorsa cevap kilidini yeniden kur (yenileme sonrası).
- Reveal: doğru seçenek (konunun cevabı) nane vurgulu ve "Gerçek cevap"; tahmin ayrı etiketli; doğruysa "Tam isabet! 💘" + CSS kalp konfetisi, yanlışsa "Bu sefer olmadı 💔"; skor güncellenir; 3,2 sn ilerleme çubuğu (süs; geçişi sunucu yapar).
- Seçenekler klavyeyle seçilebilir; renk tek başına anlam taşımaz.

- [ ] **Step 3: İki sekmede tam oyunu doğrula**

Run: `npm.cmd run dev`
- Başla → her iki ekranda aynı soru.
- Sırayla cevaplayın → ikinci cevaptan sonra reveal iki ekranda aynı; puan doğru.
- 3,2 sn sonra otomatik sonraki tur; konu sırayla değişiyor.
- Oyun ortasında bir sekmeyi yenile → aynı turda, verdiğin cevap kilitli, partner cevabı bekliyor.
- DevTools Network/WS çerçevelerinde reveal öncesi cevap görünmüyor.

- [ ] **Step 4: Build + commit**

Run: `npm.cmd run build`
Expected: PASS.

```powershell
git add src
git commit -m "feat: implement live question, answer, and reveal screens"
```

---

### Task 8: Sonuç ekranı, cila, erişilebilirlik ve yayına hazırlık

**Files:**
- Modify: `src/screens/RoomScreen.tsx`, `src/App.tsx`, `src/styles.css`, `index.html`, `README.md`
- Create: `render.yaml`
- Test: manuel uçtan uca + otomatik testler

**Interfaces:**
- Consumes: `phase === "results"`, `players[].score`; `game:again`, `room:leave`.
- Produces: tamamlanmış ürün, README, Render blueprint.

- [ ] **Step 1: Sonuç ekranını uygula**

- İki oyuncu için "X, Y'yi 2/3 tanıyor" kartları; ortalama uyum yüzdesi; skora göre sevimli tek cümle (design §7 tonu).
- "Bir tur daha" → `game:again` (tek tık, ikisi için de başlar); "Odadan ayrıl".
- Sonuç ekranında skorlar ve isimler taşmadan 360 px'e sığar.

- [ ] **Step 2: Bağlantı/hata cilasını tamamla**

- Yeniden bağlanma bandı, boş oda, dolu oda, geçersiz kod, "Aşkın odadan ayrıldı" toast'ları.
- Reveal/konu değişimleri için `aria-live`; odak halkaları; `prefers-reduced-motion` tüm dekoru durdurur.
- `index.html` meta/OG/favicon son hali; sayfa başlığı Türkçe.

- [ ] **Step 3: README ve deploy dosyasını yaz**

README: ne olduğu, `npm install`, `npm run dev`, `npm test`, `npm run build`, `npm start`, tek Render servisi notu, geçici bellek sınırı. `render.yaml`: Node web service, `buildCommand: npm ci && npm run build`, `startCommand: npm start`, `NODE_VERSION: 24`.

- [ ] **Step 4: Tam doğrulama**

Run: `npm.cmd test`
Expected: tüm testler PASS.

Run: `npm.cmd run build`
Expected: PASS.

Run: `npm.cmd start`
Expected: `http://localhost:3001` üretim build'ini servis eder; iki sekmede tam oyun, yenileme, sonuç ve yeniden oyna.

- [ ] **Step 5: Son commit**

```powershell
git add -A
git commit -m "feat: add results, polish, and deployment readiness"
```

---

## Self-Review Notları

- Kapsam: design §4–§9 tüm akışlar Task 3–8'e bağlı; §8 güvenlik Task 2/5'te; §9 testler Task 2–5'te; §7 arayüz Task 6–8'de.
- Tip tutarlılığı: `RoomSnapshot`, `SessionInfo`, `createGameServer`, `RoomEngine` imzaları görevler arasında aynı.
- Review Focus maddeleri: 1 → Task 4, 2 → Task 3/5, 3 → Task 3/5, 4 → Task 2/5, 5 → Task 4.
- Kapsam dışı: diğer iki oyun, hesaplar, kalıcılık, moderasyon araçları — design ile uyumlu.
