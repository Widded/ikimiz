# 20 TL'ye Randevu — Tasarım

Tarih: 2026-12-10
Durum: Onaylandı (2026-12-10)
Proje: İkimiz (mevcut oda motoruna beşinci oyun)

## 1. Amaç

İki oyuncunun 20 TL sanal bütçeyle 10 randevu kartını açık artırmayla
topladığı, sonunda birbirlerinin randevu planını 1–10 puanladığı canlı oyun.
Amaç gerçek para değil; bütçeyi pazarlık ederek “acaba hangi plan daha çok
beğenilecek?” heyecanını yaşatmak.

## 2. Kapsam

**İçinde**
- 2 oyuncu, oda kodu/link ile aynı lobi.
- Oyuncu başına 20 TL sanal bütçe.
- 5 kategoriden 2’şer, toplam 10 kart.
- Sıra tabanlı açık artırma; +1/+2/+3 teklif, pas, bütçe kontrolü.
- Kazanılan kartların kategorili randevu planına dönüşmesi.
- Karşılıklı 1–10 puanlama; puanlar iki taraf da verene kadar gizli.
- Kazanan/beraberlik, tekrar oyun, lobiye dönüş, sohbet.

**Dışında (v1)**
- Veritabanı/Supabase, hesap, oyun geçmişi, kalıcılık. Kartlar kodda tutulur;
  panelden kart yönetimi istenirse sonraki sürümde ayrıca değerlendirilir.
- Gerçek mekân/rezervasyon/ödeme entegrasyonu.
- 3+ oyuncu, kullanıcı kartı oluşturma, yapay zekâ.
- Teklif turunda süre sınırı (kullanıcı kararı).
- Kart fotoğrafları; bunun yerine emoji + renkli kart tasarımı.

## 3. Kesinleşen oyun kuralları

- Her oyuncu 20 TL ile başlar. TL yalnızca oyun içidir.
- Her oyunda katalogdan kategori başına 2 kart seçilir; 10 kart karıştırılır.
- Kart sırası ve açan oyuncu her turda değişir (oyuncu sırasına göre dönüşümlü).
- Açan oyuncu ya **1 TL** açılış yapar ya da **pas** geçer.
  - Açan pas geçerse diğer oyuncu 1 TL’ye açabilir; o da pas geçerse kart
    satılmadan geçilir.
- Teklif sırası gelen oyuncu, mevcut teklifin üzerine **+1, +2 veya +3 TL**
  ekleyebilir. Açılış dışında teklif 1 TL’nin altına inemez.
- Teklif veren oyuncunun bütçesi yeni tutarı karşılamalıdır. Yetmiyorsa o
  artırım seçeneği kapalıdır; oyuncu yalnızca pas geçebilir.
- Pas geçen oyuncu o kart için çekilmiş sayılır; aynı karta tekrar giremez.
- Pas gelince kart, karşı tarafın **son teklif ettiği fiyata** gider; para
  kazananın bütçesinden düşer. Kaybedenden ücret alınmaz.
- Teklif turunda **süre yoktur**; oyuncular sırayla, istedikleri kadar
  düşünerek oynar. (Kullanıcı kararı.)
- Her kartın sonucu 3 saniyelik kısa bir “satıldı/geçildi” ekranıyla gösterilir,
  sonra sıradaki karta geçilir. Bu, teklif süresi değildir.
- 10 kart bitince veya **iki oyuncunun da bütçesi 0 kalınca** puanlamaya geçilir.
  Tek oyuncunun bütçesi 0 ise diğer oyuncu kalan kartlarda devam edebilir.
- Puanlama: her oyuncu **karşı tarafın** planına 1–10 arası puan verir.
  İki oyuncu da gönderene kadar puanlar gizlidir.
- Oyuncunun aldığı puan = partnerinin ona verdiği puan. Yüksek puan alan
  kazanır; eşitlikte beraberlik ilan edilir.
- Puan, ilişkinin kalitesini değil, yalnızca planın ne kadar beğenildiğini
  gösterir; arayüzde bu açıkça yazılır.

## 4. Mevcut yapıya yerleşim

- **Veritabanı eklenmez.** Mevcut uygulamada odalar bellekte, kataloglar kodda.
  Bu oyun da aynı yapıya girer. Sayfa yenileme/geri dönüş sunucu ayaktayken
  çalışır; sunucu yeniden başlarsa oda kaybolur (mevcut v1 sınırı).
- `GameId` birliğine `"date"` eklenir.
- Kart kataloğu `server/dateCards.ts` içinde `DATE_CARDS` olarak tutulur;
  motor ve testler kataloğu parametreyle alır (diğer oyunlarla aynı desen).
- `RoomSnapshot`’a `date: DateSnapshot | null` eklenir.
- Yeni socket olayları:
  - `date:bid { amount: number }` — mutlak yeni teklif tutarı.
  - `date:pass` — sırası gelen oyuncunun pası.
  - `date:rate { score: number }` — 1–10 puan.
- Sunucu otoritesi korunur: sıra, bütçe, artırım aralığı, kartın kime
  gideceği ve puan gizliliği sunucuda doğrulanır.

## 5. Durum modeli

```ts
type DateCategory =
  | "mekan"
  | "aktivite"
  | "yeme-icme"
  | "romantik"
  | "final";

type DateCard = {
  id: string;
  title: string;
  description: string;
  category: DateCategory;
  emoji: string;
};

type DateAuctionResult = {
  card: DateCard;
  winnerPlayerId: string | null; // null: kimse istemedi
  finalPrice: number | null;
};

type DateSnapshot = {
  stage: "auction" | "rating" | "completed";
  roundIndex: number;
  total: number; // 10
  card: DateCard | null;
  currentBid: number; // 0: henüz teklif yok
  highestBidderId: string | null;
  turnPlayerId: string | null;
  passedPlayerIds: string[];
  budgets: Record<string, number>;
  collections: Record<string, DateCard[]>;
  lastResult: DateAuctionResult | null;
  ratingsSubmitted: string[];
  ratings: Record<string, number> | null; // yalnızca ikisi de verince
  winnerPlayerId: string | null; // yalnızca completed
};
```

Motor içinde ayrıca `history: DateAuctionResult[]` tutulur (sonuç ekranındaki
“kaç kart geçildi” bilgisi için); puanlar `DateState.ratings`’te saklanır ve
`getSnapshot` iki oyuncu da göndermeden bu alanı **null** yayınlar.

## 6. Akış ve ekranlar

### 6.1 Lobi
- Oyun listesine beşinci kart: **20 TL’ye Randevu** (🎟️).
- Açıklama: “20 TL bütçeyle randevu kartlarını toplayın; planınızı
  birbirinize puanlayın.”
- Seçim ve başlatma diğer oyunlarla aynı: yalnızca oda sahibi.

### 6.2 Açık artırma (oyun ekranı)
- Üstte oda kodu, sohbet, ayrıl.
- “Kart 3 / 10” göstergesi.
- Büyük kart: kategori etiketi, emoji, başlık, kısa açıklama.
- Bütçe şeridi: iki oyuncunun kalan bütçesi; sıradaki oyuncu vurgulu.
- Teklif paneli:
  - Henüz teklif yoksa: “1 TL ile aç” + “Pas geç”.
  - Teklif varsa: “+1 → 4 TL”, “+2 → 5 TL”, “+3 → 6 TL”, “Pas geç”.
    Bütçeyi aşan butonlar kapalı.
  - “Şu an 3 TL · Ada” ve “Sıra sende / Aşkın düşünüyor…”.
- Bütçesi 0 olan oyuncuda yalnızca “Pas geç” görünür.
- Alt not: “TL oyun içidir, gerçek para değildir.”
- Partner çevrimdışıysa “Aşkının bağlantısı bekleniyor…” notu; sıra beklemede
  kalır. Oyuncu üstteki “Odadan ayrıl” ile çıkabilir.

### 6.3 Kart sonucu (3 sn)
- “Kart Ada’ya gitti · 3 TL” veya “Kimse istemedi, kart geçildi.”
- Sonra otomatik olarak sıradaki kart veya puanlama ekranı gelir.

### 6.4 Puanlama
- İki plan da gösterilir; partnerinin planı önce ve vurgulu.
- Planlar kategori başlıklarıyla gruplanır:
  Mekân → Aktivite → Yeme & İçme → Romantik Dokunuş → Günün Finali.
- Her kart: emoji, başlık, kısa açıklama. Boş plan için tatlı bir boş durum.
- Partnerinin planının altında 1–10 puan seçimi + “Puanı gönder”.
- Puan gönderilince: “Puanın kaydedildi; aşkının puanı bekleniyor…”
- İki puan da gelene kadar hiçbir skor gösterilmez.
- “Bir tur daha” ve “Oyun değiştir” bu aşamada kapalıdır; puanlama
  tamamlanmadan oyun sıfırlanmaz. Zorunlu çıkış: odadan ayrıl.

### 6.5 Sonuç
- Kazanan banner’ı: “Efe’nin planı daha çok beğenildi 💘” / “Berabere 🫶”.
- İki plan yan yana (mobilde alt alta), her birinde:
  - Kazanılan kartlar, kategori gruplarıyla.
  - Harcanan / kalan bütçe.
  - Partnerinden aldığı puan: “Ada’nın planına Efe 8/10 verdi.”
- “Bu puan ilişkinizin kalitesini ölçmez; yalnızca planın ne kadar
  beğenildiğini gösterir.” notu.
- Butonlar: “Bir tur daha” (yeni kartlarla), oda sahibine “Oyun değiştir”,
  “Odadan ayrıl”.

## 7. Sunucu mantığı ve doğrulamalar

- `startGame`: seçili oyun `date` ise katalogdan 10 kart seç, bütçeleri 20 yap,
  koleksiyonları/puanları sıfırla, `phase = "playing"`, ilk açanı belirle.
- `date:bid`:
  - Oda/oyuncu/oyun kontrolü; `phase === "playing"`, `stage === "auction"`.
  - Sıra kontrolü: `playerId === turnPlayerId`; pas geçmiş olamaz.
  - `amount` tam sayı; `budget >= amount`.
  - `currentBid === 0` ise yalnızca `amount === 1`.
  - Aksi halde `amount - currentBid` 1, 2 veya 3 olmalı.
  - Teklif işlenir, en yüksek teklif/sıra güncellenir.
- `date:pass`:
  - Sıra kontrolü.
  - Teklif varsa kart en yüksek teklif sahibine `currentBid`’den gider.
  - Teklif yoksa ve karşı taraf henüz pas geçmediyse sıra ona geçer
    (1 TL’ye açabilir veya pas geçebilir).
  - Teklif yoksa ve karşı taraf da pas geçtiyse kart satılmadan geçilir.
- Satış: bütçeden düş, koleksiyona ekle, geçmişe yaz, `phase = "reveal"`,
  3 sn sonra ilerle.
- İlerleme:
  - `roundIndex + 1 >= 10` veya iki bütçe de 0 ise `phase = "results"`,
    `stage = "rating"`.
  - Aksi halde sıradaki kart, açan oyuncu dönüşümlü, `phase = "playing"`.
- `date:rate`:
  - `phase === "results"`, `stage === "rating"`, puan 1–10 tam sayı.
  - Oyuncu daha önce puan vermemiş olmalı.
  - Puan, veren oyuncunun kimliğiyle saklanır; alınan puan karşı tarafın
    verdiğidir.
  - İki puan da gelince `stage = "completed"`; kazanan/beraberlik hesaplanır.
- `playAgain`: yalnızca `stage === "completed"` iken; yeni kartlarla başlatır.
- `returnToLobby`: yalnızca `stage === "completed"` iken (host); puanlama
  yarıda bırakılamaz.
- Aynı anda gelen iki teklif: Node tek iş parçacıklı; ilk işlem sırayı
  değiştirdiği için ikincisi “Sıra aşkında” hatası alır. Atomiklik için ek
  kilit gerekmez.
- Hata mesajları Türkçe ve mevcut `GameError` deseniyle.

## 8. Kart kataloğu

- `server/dateCards.ts` → `DATE_CARDS`: **60 kart**, her kategoride 12.
- Kimlikler benzersiz (`mekan-sahil-kafesi` gibi).
- Her kartta başlık, tek cümlelik açıklama, kategori ve emoji.
- Kategoriler ve örnekler:
  - **Mekân:** sahil kafesi, manzaralı restoran, botanik bahçesi, çatı bar…
  - **Aktivite:** seramik atölyesi, bowling, kaçış odası, lunapark…
  - **Yeme & İçme:** sushi, kahve ve tatlı, brunch, akşam yemeği…
  - **Romantik Dokunuş:** çiçek, aşk mektubu, fotoğraf albümü, polaroid…
  - **Günün Finali:** gün batımı, gece sürüşü, film gecesi, yıldız izleme…
- Görsel: büyük emoji + kategori rengi + kart çerçevesi. Fotoğraf yok.
- Seçim: her kategoriden rastgele 2, sonra 10’u karıştır; tekrar yok.

## 9. Zamanlayıcı ve kopma davranışı

- Teklif turunda süre yok (kullanıcı kararı). Sunucu yalnızca kart sonucu için
  3 saniyelik zamanlayıcı kullanır (`DATE_REVEAL_MS = 3000`).
- Oyuncu koparsa oyun son geçerli durumda bekler; dönen oyuncu jetonla aynı
  yerden devam eder. Sıra onda değilse diğeri bekler.
- Partner hiç dönmezse bağlı oyuncu odadan ayrılabilir; mevcut motor ayrılınca
  odayı lobiye sıfırlar. Otomatik pas/yeniden başlatma yoktur.
- Bu, bilinçli v1 sınırıdır: `shortcut: no bid timer, upgrade if stuck rooms
  become a problem`.

## 10. Testler

- Katalog: 60 kart, 5 kategori, her kategoride 12, benzersiz kimlik.
- Dağıtım: 10 kart, her kategoriden 2, tekrar yok.
- Teklif: sıra kontrolü, açılış 1 TL, +1/+2/+3, bütçe üstü reddi, teklif
  sonrası sıra değişimi.
- Pas: teklif varken satış, açan pası, iki pasla kartın geçilmesi.
- Bütçe: düşme, negatif olmama, iki bütçe 0 → erken puanlama, tek bütçe 0 →
  devam.
- Koleksiyon: kartın kazanana gitmesi, kaybedenin bütçesinin değişmemesi.
- Puanlama: 1–10 doğrulaması, iki puan gelene kadar gizlilik, kazanan/beraberlik.
- Tekrar oyun: bütçeler, koleksiyonlar, puanlar ve kartlar sıfırlanır.
- Yeniden bağlanma: açık artırma/puanlama durumu korunur.
- E2E: iki socket, kısa katalogla açık artırma + puanlama + sonuç; geçersiz
  sıra/teklif hataları.
- Mevcut 105 test ve `npm run build` bozulmaz.

## 11. Yaklaşımlar

**A — Mevcut bellekteki oda motoru + kod kataloğu (seçilen).**
Artıları: mevcut mimari, oturum/jeton, sohbet, yeniden bağlanma ve test
desenleriyle uyumlu; yeni altyapı yok; en küçük iş. Eksileri: sunucu yeniden
başlarsa oda kaybolur; geçmiş tutulmaz.

**B — Spec’teki veritabanı tabloları.**
Artıları: kalıcılık, geçmiş, yeniden başlatmaya dayanıklılık; kartları
panelden yönetme. Eksileri: kimlik/oyuncu tabloları, migration, dağıtım ve
yeni bağımlılıklar; mevcut uygulamanın hesapsız/bellek-içi modelini büyük
ölçüde değiştirir. Kullanıcı Supabase’i yalnızca kart kataloğu için düşündü;
v1’de kod kataloğu yeterli olduğu için eklenmiyor.

**C — Ayrı servis.** Mevcut tek servis yapısına aykırı; reddedildi.

Spec’teki tablolar, ileride kalıcılık istenirse A’daki durumdan rahatça
türetilebilir.

## 12. Kabul kriterleri

- İki oyuncu aynı odada 20 TL ile başlar.
- Her oyunda 10 farklı kart (5 kategori × 2) gelir.
- Açık artırma sırayla ilerler; açan dönüşümlüdür.
- Teklifler +1/+2/+3 ve bütçeye göre doğrulanır.
- Her kart tek bir oyuncuya gider; bütçe negatif olmaz.
- Kazanılan kartlar kategorili planlarda görünür.
- İki taraf da puan verene kadar puanlar gizlidir.
- Kazanan/beraberlik doğru hesaplanır.
- Sayfa yenileme/geri dönüş (sunucu ayaktayken) oyunu kaybetmez.
- Teklif turunda süre yoktur; mobilde yatay kaydırma yoktur.

## 13. Uygulama notları

- Yeni dosyalar: `server/dateCards.ts`, `src/screens/DateScreens.tsx`,
  `src/components/DateCard.tsx` (gerekirse), `tests/roomEngine.date.test.ts`,
  `tests/dateCards.test.ts`.
- Değişecekler: `shared/types.ts`, `server/roomEngine.ts`, `server/app.ts`,
  `server/validate.ts`, `src/App.tsx`, `src/screens/RoomScreen.tsx`,
  `src/styles.css`, ana sayfa ve README/tasarım dokümanı.
- Mevcut `reveal` fazı kart sonucu için kullanılır; `results` fazı puanlama ve
  sonuç ekranlarını taşır (`date.stage` ile ayrılır).
- Puanlar `getSnapshot`’ta iki taraf da göndermeden yayınlanmaz; sızıntı yok.
- “Oyun değiştir” ve “Bir tur daha” puanlama tamamlanana kadar kapalıdır.
- Ana sayfadaki oyun rafı beş karta çıkar; grid 3+2 veya otomatik sığdırma
  olacak şekilde düzenlenir.

## 14. Açık kalan kararlar

- Veritabanı: **yok**. Kullanıcı Supabase’i yalnızca kart yönetimi için
  düşündü; v1’de kod kataloğu yeterli olduğu için eklenmiyor. İleride panel
  istenirse `date_cards` tablosu + yönetim ekranı ayrı bir iş olur.
- Teklif süresi: **yok** (kullanıcı kararı).
- Kart görselleri: **emoji + CSS** (fotoğraf değil).
- Açan pası: spec’teki gibi, diğer oyuncu 1 TL’ye açabilir; o da pas geçerse
  kart yanar.
- Puanlama sırasında “Bir tur daha” kapalı; zorunlu çıkış odadan ayrılmak.
