# Hikâye Zinciri — Tasarım

Tarih: 2026-12-10
Durum: Onaylandı (2026-12-10)
Proje: İkimiz (mevcut oda motoruna altıncı oyun)

## 1. Amaç

İki oyuncunun sırayla birbirinin hikâyesine cümle eklediği, aşama sayısı
ayarlanabilen, Gartic Phone hikâye modundan esinlenen canlı oyun. Kazanan yok;
amaç iki hikâyeyi birlikte okumak ve gülmek.

## 2. Kapsam

**İçinde**
- İki ayrı hikâye; her hikâye seçilen sayıda cümle (2–6, varsayılan 4).
- Aşama sayısı oda sahibi tarafından lobide/sonuç ekranında seçilir; misafir
  seçimi görür.
- Her aşamada iki oyuncu da aynı anda yazar; cümleler karşı tarafın
  hikâyesine eklenir ve hikâyeler el değiştirir.
- Karşı tarafa geçerken **yalnızca son 2–3 kelime** gösterilir (ayarlanabilir);
  tam hikâye sonuçta açılır.
- Aşama başına 60 saniye; süre dolunca eksik cümle “…” olarak eklenir.
- Cümle başına 1–240 karakter; tek cümle.
- Sonunda iki hikâye, cümle yazarlarıyla birlikte açılır.
- Tekrar oyun, lobiye dönüş, sohbet.

**Dışında**
- Veritabanı/hesap/geçmiş; oyun bellekte.
- Oylama, kazanan, puanlama.
- 3+ oyuncu, hazır hikâye başlangıçları, yapay zekâ.
- Süresiz mod (varsayılan 60 sn; kullanıcı isterse sonraki sürüm).

## 3. Oyun akışı

Oyuncular A ve B; iki hikâye: Hikâye 0 (A başlatır), Hikâye 1 (B başlatır).
Aşağıdaki tablo **4 aşamalı örnek**tir; N = seçilen aşama sayısı (2–6).
Aşama numarası 0’dan başlar; son aşama N−1’dir.

| Aşama | A ne yazar? | B ne yazar? | Sonuç |
|---|---|---|---|
| 0 | Hikâye 0, 1. cümle | Hikâye 1, 1. cümle | İki hikâye başlar |
| 1 | Hikâye 1, 2. cümle | Hikâye 0, 2. cümle | Hikâyeler el değiştirir |
| 2 | Hikâye 0, 3. cümle | Hikâye 1, 3. cümle | Tekrar el değiştirir |
| 3 | Hikâye 1, 4. cümle | Hikâye 0, 4. cümle | Hikâyeler tamamlanır |

- Her oyuncu, o aşamada yazacağı hikâyenin yalnızca **son 2–3 kelimesini**
  görür; tam metin sonuçta açılır.
- Aynı aşamada yazılan cümleler, iki oyuncu da gönderene kadar gizlidir.
- İki oyuncu da gönderince aşama ilerler; sıradaki hikâye ekrana gelir.
- Son aşama bitince iki hikâye de N cümle olur ve sonuç ekranı açılır.
- Sonuçta her cümle yazarıyla gösterilir; kazanan yoktur.

## 4. Süre ve kenar durumlar

- Aşama sayısı **2–6**, varsayılan **4**; ipucu kelime sayısı **2 veya 3**,
  varsayılan **3**. Oda sahibi ikisini de lobide ve sonuç ekranında
  değiştirebilir; misafir seçimi görür. Seçim bir sonraki oyunda geçerli olur;
  devam eden oyunun aşama/kelime sayısını değiştirmez.
- Aşama süresi 60 saniyedir (`STORY_ROUND_MS = 60000`); toplam süre
  N × 60 saniyedir.
- İstemci süre bitmeden elindeki metni otomatik gönderir (yaklaşık 1,2 sn
  önce). Metin boşsa göndermez; sunucu süre dolunca “…” ekler.
- Sunucu zamanlayıcısı, süre dolduğunda eksik oyuncuların yerine “…” yazar
  ve aşamayı ilerletir. Böylece kopan oyuncu oyunu kilitlemez.
- İki oyuncu da erken gönderirse süre beklenmez; aşama hemen ilerler.
- Oyuncu ayrılırsa mevcut motor odayı lobiye sıfırlar. Kopma (disconnect)
  durumunda oyun bekler; süre dolarsa “…” ile ilerler.
- Aynı oyuncu aynı aşamada iki kez gönderemez; sunucu reddeder.
- Cümle 1–240 karakter; baş/son boşluklar temizlenir; kontrol karakterleri
  boşluğa çevrilir.
- İpucu: son **2 veya 3 kelime** (varsayılan 3); cümle seçilenden kısaysa
  tamamı gösterilir.
- Yazma sırasında snapshot tam hikâyeyi taşımaz; yalnızca her hikâyenin son
  2–3 kelimelik önizlemesini taşır. Tam hikâye sonuçta yayınlanır.
- Sayfa yenileme/geri dönüş sunucu ayaktayken durumu korur; sunucu yeniden
  başlarsa oda kaybolur (mevcut sınır).

## 5. Mevcut yapıya yerleşim

- `GameId` birliğine `"story"` eklenir.
- `RoomSnapshot`’a `story: StorySnapshot | null`, `storyStages: number` ve
  `storyWords: number` eklenir.
- Yeni olaylar: `story:submit { text: string }`,
  `room:set-story-stages { stages: number }` ve
  `room:set-story-words { words: number }`.
- Ayar olayları yalnızca oda sahibi tarafından, lobide veya sonuç ekranında
  kullanılabilir; `stages` 2–6, `words` 2–3 arası tam sayı doğrulanır. Ayar
  bir sonraki oyunda geçerlidir.
- Sunucu otoritesi: aşama, oyuncu başına tek gönderim, süre, “…” doldurma
  ve hikâye ataması sunucuda doğrulanır.
- Yeni dosyalar: `src/screens/StoryScreens.tsx`,
  `src/components/StoryCard.tsx` (gerekirse),
  `tests/roomEngine.story.test.ts`.
- Değişecekler: `shared/types.ts`, `server/roomEngine.ts`, `server/app.ts`,
  `server/validate.ts`, `src/App.tsx`, `src/screens/RoomScreen.tsx`,
  `src/screens/HomeScreen.tsx`, `src/styles.css`, README.

## 6. Durum modeli

```ts
export const STORY_STAGES_DEFAULT = 4;
export const STORY_STAGES_MIN = 2;
export const STORY_STAGES_MAX = 6;
export const STORY_ROUND_MS = 60000;
export const STORY_MAX_CHARS = 240;
export const STORY_HINT_WORDS_DEFAULT = 3;
export const STORY_HINT_WORDS_MIN = 2;
export const STORY_HINT_WORDS_MAX = 3;

export type StorySentence = {
  authorId: string;
  text: string;
};

export type StoryPreview = {
  ownerId: string;
  snippet: string | null; // son 2–3 kelime; ilk aşamada null
};

export type StoryItem = {
  ownerId: string;
  sentences: StorySentence[];
};

export type StorySnapshot = {
  stage: number; // 0..total-1 yazma, total tamamlandı
  total: number; // seçilen aşama sayısı
  previews: StoryPreview[]; // yazma sırasında yalnızca son 2–3 kelime
  results: StoryItem[] | null; // yalnızca completed
  submittedPlayerIds: string[];
  endsAt: number | null;
  completed: boolean;
};
```

Motor içinde tam hikâyeler (`StoryItem[]`), `submissions: Record<string, string>`
ve oyun başında sabitlenen `hintWords: number` tutulur. Snapshot yazma
sırasında tam hikâyeyi **taşımaz**; yalnızca `previews` alanındaki son 2–3
kelimeyi taşır. `submissions` hiç yayınlanmaz; karşı tarafın cümlesi sıradaki
aşamaya kadar gizli kalır.

## 7. Sunucu mantığı

- `beginStoryGame`: iki hikâye (owner A/B), `total = room.storyStages`,
  `hintWords = room.storyWords`, stage 0, submissions boş,
  `endsAt = now + storyRoundMs`, `phase = "playing"`, süre kur.
- `submitStory(code, playerId, text)`:
  - Oda/oyuncu/oyun kontrolü; `phase === "playing"`,
    `stage < story.total`.
  - Oyuncu bu aşamada göndermemiş olmalı.
  - Metin 1–240 karakter; normalize edilir.
  - `submissions[playerId] = text`.
  - İki oyuncu da gönderdiyse `finalizeStoryStage`.
- `finalizeStoryStage`:
  - Her oyuncu için `storyIndex = (stage + playerIndex) % 2`.
  - Cümleyi `stories[storyIndex].sentences`’e ekle; eksikse “…”.
  - `submissions = {}`, `stage += 1`.
  - `stage >= story.total` ise `phase = "results"`, `endsAt = null`;
    değilse yeni `endsAt` ve zamanlayıcı.
- `setStoryStages(code, playerId, stages)`:
  - Oda/oyuncu/oyun kontrolü; yalnızca oda sahibi.
  - `phase === "lobby" || phase === "results"`.
  - `stages` 2–6 arası tam sayı; `room.storyStages = stages`.
  - Devam eden `story.total` değişmez; yeni oyun bu ayarı kullanır.
- `setStoryWords(code, playerId, words)`:
  - Oda/oyuncu/oyun kontrolü; yalnızca oda sahibi.
  - `phase === "lobby" || phase === "results"`.
  - `words` 2 veya 3; `room.storyWords = words`.
  - Devam eden `story.hintWords` değişmez; yeni oyun bu ayarı kullanır.
- Zamanlayıcı: süre dolunca `finalizeStoryStage`; `onAutoAdvance` ile yayınla.
- `getStorySnapshot`: yazma sırasında `previews` üretir:
  her hikâye için `{ ownerId, snippet: tailWords(sonCümle, story.hintWords) }`;
  ilk aşamada `snippet` null’dur. `results` yalnızca `completed` ise tam
  hikâyeleri taşır. Tam hikâye yazma sırasında **yayınlanmaz**.
- `tailWords(text, count)`: metni kelimelere ayırır, son `count` kelimeyi
  birleştirir; cümle kısaysa tamamını döndürür. Noktalama kelimeye bağlı kalır.
- Reset: `createRoom`, `returnToLobby`, `leaveRoom`, yeni oyun başlangıcı
  `story` alanını temizler.
- `playAgain` sonuç ekranından yeni hikâyeler başlatır; `returnToLobby`
  host için çalışır (puanlama gibi bir kilit yok).

## 8. Arayüz

### 8.1 Lobi ve ana sayfa
- Oyun listesine altıncı kart: **Hikâye Zinciri** (📖).
- “İki hikâye, seçtiğiniz kadar cümle; her turda hikâyeler el değiştirir.”
- Oyun seçildiğinde **Aşama sayısı** (2–6) ve **İpucu** (son 2 / son 3
  kelime) seçicileri görünür. Yalnızca oda sahibi değiştirir; misafir seçimi
  görür. Varsayılanlar: 4 aşama, 3 kelime.
- Ana sayfa oyun rafı 6 karta çıkar; masaüstünde 3’lü iki sıra.
- Seçim/başlatma diğer oyunlarla aynı: yalnızca oda sahibi.

### 8.2 Yazma ekranı
- “Aşama 2 / N” göstergesi ve 60 sn geri sayım.
- “Elinde: Aşkının hikâyesi” / “Kendi hikâyen”.
- Yalnızca **son 2–3 kelime** bir alıntı kartında gösterilir:
  “Aşkın burada bıraktı: ‘…’”. Tam hikâye yazma sırasında gösterilmez;
  sürpriz sona kalır.
- İlk aşamada alıntı yoktur; “İlk cümleyi sen yaz.”
- Textarea (en az 16px, 240 karakter sayacı) + “Cümleyi gönder”.
- Gönderince: “Cümlen gönderildi; aşkının cümlesi bekleniyor…”.
- Partner gönderdiyse ama sen göndermediysen: “Aşkın yazdı; sıra sende.”
- Süre dolunca boş cümle “…” olarak eklenir; kısa bir not.
- Sohbet ve odadan ayrıl her ekranda mevcut.

### 8.3 Sonuç
- İki hikâye yan yana (mobilde alt alta).
- Her hikâyenin başlığı: “Ada’nın başlattığı hikâye”.
- N cümle; her cümlede yazarın avatarı ve adı.
- “…” cümlesi “(bu turda cümle gelmedi)” olarak yumuşak gösterilir.
- Kazanan/beraberlik yok; kısa bir “iki hikâye, bir sürü kahkaha” satırı.
- Butonlar: “Bir tur daha”, host “Oyun değiştir”, “Odadan ayrıl”.
- Sonuç ekranında host, bir sonraki tur için aşama sayısını ve ipucu kelime
  sayısını değiştirebilir.

## 9. Testler

- İki hikâye, N aşama, doğru oyuncu-hikâye ataması.
- Aynı aşamada karşı tarafın cümlesinin snapshot’ta görünmemesi.
- Son 2–3 kelime önizlemesi: 2 ve 3 ayarları, uzun cümlede son N kelime,
  kısa cümlede tamamı, ilk aşamada null.
- Yazma sırasında snapshot’ta tam hikâye/cümle metni bulunmaması; yalnızca
  `previews` alanının yayınlanması.
- Sonuçta tam hikâyelerin ve yazarların açılması.
- İki gönderim sonrası aşamanın ilerlemesi ve hikâyelerin el değiştirmesi.
- Son aşama sonunda iki hikâyenin de N cümle olması ve yazarların doğru
  eşleşmesi.
- Süre dolunca eksik cümlenin “…” olması ve aşamanın ilerlemesi.
- Erken iki gönderimde sürenin beklenmemesi.
- Aynı oyuncunun ikinci gönderiminin reddedilmesi.
- Metin 1–240 doğrulaması.
- Aşama sayısı: varsayılan 4; 2 ve 6 sınırları; geçersiz değer reddi;
  yalnızca host; lobide/sonuçta değişim; yeni oyunun yeni sayıyı kullanması;
  devam eden oyunun `total` değerinin değişmemesi.
- İpucu kelime sayısı: varsayılan 3; 2 ve 3 kabul; 1/4 reddi; yalnızca host;
  lobide/sonuçta değişim; yeni oyunun yeni sayıyı kullanması; devam eden
  oyunun `hintWords` değerinin değişmemesi.
- Yeniden bağlanma, tekrar oyun, lobiye dönüş, odadan ayrılma.
- E2E: iki socket, N aşama, sonuç.
- Mevcut 133 test ve build bozulmaz.

## 10. Yaklaşımlar

**A — Mevcut bellekteki oda motoru (seçilen).** Diğer oyunlarla aynı
snapshot/olay/timer deseni; yeni altyapı yok.

**B — Veritabanı/geçmiş.** Hikâyeleri kalıcı saklamak için DB; v1 için
gereksiz, mevcut mimariyi büyütür.

**C — Tek hikâye.** Kullanıcı iki hikâye seçti; bu yaklaşım elendi.

## 11. Kabul kriterleri

- İki oyuncu aynı odada N aşama oynar; N = 2–6, varsayılan 4.
- Her aşamada iki oyuncu da bir cümle yazar; cümleler karşı tarafın hikâyesine
  eklenir.
- Karşı tarafa yalnızca son 2–3 kelime gösterilir; tam hikâye sonuçta açılır.
- Her hikâye N cümle olur; yazarlar dönüşümlüdür.
- Aşama sayısı ve ipucu kelime sayısı yalnızca oda sahibi tarafından
  değiştirilebilir; misafir seçimi görür.
- Süre 60 sn; eksik cümle “…” ile tamamlanır.
- Sonuçta iki hikâye ve cümle yazarları görünür.
- Tekrar oyun yeni hikâyeler başlatır.
- Mobilde yatay kaydırma yok; textarea 16px.

## 12. Açık kararlar

- Aşama sayısı: **2–6**, varsayılan **4**; oda sahibi lobide/sonuçta seçer.
  Aralık farklı olsun istersen söyle.
- İpucu: **2 veya 3 kelime**, varsayılan **3**; oda sahibi seçer.
- Süre: **60 sn** (öneri). Kullanıcı “süresiz” derse kaldırılır.
- İsim: **Hikâye Zinciri** (öneri).
- Kazanan/oylama: **yok** (v1).
