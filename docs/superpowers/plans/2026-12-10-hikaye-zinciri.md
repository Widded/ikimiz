# Hikâye Zinciri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mevcut İkimiz oda motoruna, iki oyuncunun iki ayrı hikâyeyi sırayla devam ettirdiği, aşama ve ipucu kelime sayısı ayarlanabilen altıncı oyunu eklemek.

**Architecture:** Oyun durumu mevcut bellekteki `Room` içinde `story` alanında tutulur. İki hikâye, oyuncu-hikâye dönüşümü ve son 2–3 kelimelik önizleme sunucuda hesaplanır. Tam hikâye yazma sırasında snapshot’a konmaz; sonuçta açılır. Yeni bağımlılık yok.

**Tech Stack:** React 19 + Vite + TypeScript, Node/Express + Socket.IO, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-hikaye-zinciri-design.md`

## Global Constraints

- Veritabanı yok; oyun bellekte.
- İki hikâye; her hikâye N cümle. N = 2–6, varsayılan 4.
- İpucu = son 2 veya 3 kelime; varsayılan 3. Tam hikâye sonuçta açılır.
- Aşama başına 60 sn; süre dolunca eksik cümle “…”.
- Cümle 1–240 karakter; oyuncu başına aşama başına tek gönderim.
- Aşama ve ipucu ayarları host-only; lobide/sonuçta değişir; yeni oyunda geçerli.
- Mevcut 133 test ve `npm run build` bozulmaz; mobilde yatay kaydırma yok.

## Review Focus

- Aynı aşamada karşı tarafın cümlesinin ve tam hikâyenin snapshot’ta sızmaması.
- Son N kelime hesabı: kısa cümle, noktalama, ilk aşama.
- Aşama/kelime ayarının yalnızca host tarafından değişmesi ve devam eden oyunu etkilememesi.
- Süre dolunca “…” ile ilerleme; erken gönderimde sürenin beklenmemesi.
- Yeniden bağlanma/tekrar oyun/ayrılma sonrası durumun doğru sıfırlanması.

---

## File Structure

- Modify: `shared/types.ts` — sabitler, tipler, `GameId`, snapshot, olaylar.
- Modify: `server/roomEngine.ts` — story state, ayarlar, gönderim, timer, snapshot.
- Modify: `server/validate.ts` — oyun kimliği, metin, aşama/kelime doğrulaması.
- Modify: `server/app.ts` — ayarlar ve `story:submit` olayları.
- Create: `src/screens/StoryScreens.tsx` — yazma ve sonuç ekranları.
- Modify: `src/App.tsx`, `src/screens/RoomScreen.tsx`, `src/screens/HomeScreen.tsx`, `src/styles.css`.
- Tests: `tests/roomEngine.story.test.ts`, `tests/validate.test.ts`, `tests/server.e2e.test.ts`, `tests/storyScreens.test.tsx`.
- Docs: README, design doc.

---

### Task 1: Tipler, ayarlar ve motor çekirdeği

**Files:** `shared/types.ts`, `server/roomEngine.ts`, `tests/roomEngine.story.test.ts`

**Interfaces:**
- `GameId` includes `"story"`.
- `STORY_STAGES_DEFAULT = 4`, `STORY_STAGES_MIN = 2`, `STORY_STAGES_MAX = 6`,
  `STORY_ROUND_MS = 60000`, `STORY_MAX_CHARS = 240`,
  `STORY_HINT_WORDS_DEFAULT = 3`, `STORY_HINT_WORDS_MIN = 2`, `STORY_HINT_WORDS_MAX = 3`.
- `StorySentence`, `StoryPreview`, `StoryItem`, `StorySnapshot`.
- `RoomSnapshot.story`, `.storyStages`, `.storyWords`.
- `RoomEngine.setStoryStages(code, playerId, stages)`, `.setStoryWords(code, playerId, words)`,
  `.submitStory(code, playerId, text)`.

- [ ] Write failing tests for: default settings, two stories, stage 0 own-story
  assignment, submit + hidden text, stage advance, hint last N words, host-only
  settings, invalid settings, setting changes apply to next game only.
- [ ] Run to see failures.
- [ ] Add types, room fields (`storyStages`, `storyWords`, `story`), `beginStoryGame`,
  `submitStory`, `finalizeStoryStage`, `tailWords`, `getStorySnapshot`, settings methods.
- [ ] Run tests; commit.

### Task 2: Süre, “…” ve yaşam döngüsü

**Files:** `server/roomEngine.ts`, `tests/roomEngine.story.test.ts`

- [ ] Tests: timer fills missing with “…” and advances; early double submit does
  not wait; rejoin during writing preserves stage/hints; rematch starts new
  stories with current settings; leave/reset clears story.
- [ ] Add `storyRoundMs` option, `scheduleStoryEnd`, timer callback, `onAutoAdvance`.
- [ ] Run tests; commit.

### Task 3: Doğrulama, socket olayları ve e2e

**Files:** `server/validate.ts`, `server/app.ts`, `tests/validate.test.ts`, `tests/server.e2e.test.ts`

- [ ] Tests: `normalizeStoryText` 1–240; `normalizeStoryStages` 2–6;
  `normalizeStoryWords` 2–3; `normalizeGameId("story")`.
- [ ] Implement validators; add app options `storyRoundMs`; handlers
  `story:submit`, `room:set-story-stages`, `room:set-story-words`.
- [ ] E2E: two clients, 2-stage small game, hidden hint/full story, settings, results.
- [ ] Run tests; commit.

### Task 4: Arayüz, ayar seçicileri ve bağlantılar

**Files:** `src/screens/StoryScreens.tsx`, `src/App.tsx`, `src/screens/RoomScreen.tsx`, `src/screens/HomeScreen.tsx`, `src/styles.css`, `tests/storyScreens.test.tsx`

- [ ] `StoryGame`: stage counter, 60s timer, hint quote (2/3 words), textarea
  1–240, submit/wait states, auto-submit near deadline.
- [ ] `StoryResults`: both full stories with author names, rematch/lobby/leave.
- [ ] Lobby and results settings: host-only stage (2–6) and hint (2/3) pickers;
  guest sees selection. Add game card, CTA, home card, 6-card grid.
- [ ] SSR test: hint card shows only the snippet; no full story in the writing UI.
- [ ] Build; commit.

### Task 5: Dokümanlar, tam doğrulama ve tarayıcı testi

- [ ] README game/rules/settings; design doc status.
- [ ] `npm test`, `npm run build`.
- [ ] Two-tab browser: 2-stage game, hint, hidden full story, results, settings,
  rematch, no horizontal overflow.
- [ ] Commit and push.
