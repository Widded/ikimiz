# İkimiz — İlk Sürüm Tasarımı

Tarih: 2026-12-09
Durum: Onay bekliyor
Çalışma adı: **İkimiz** (isim değişebilir)

## 1. Niyet ve neden

Çiftlerin iki ayrı telefondan, aynı anda oynadığı, tatlı arayüzlü bir mini oyun sitesi.
Senaryo: biri "aşkım oyun oynayalım" der, site açılır, biri oda kurup linki gönderir,
diğeri katılır, ikisi canlı oynar.

Site herkese açık olacak ama odalar özel olacak (kod/link ile girilir, oda listesi yok).
İlk sürümde yalnızca 1. oyun olacak: **Beni Ne Kadar Tanıyorsun?**
Hafıza Bahçesi ve Aynı Anda sonraki sürümlere bırakılıyor.

## 2. Hedefler / hedefler dışı / anti-hedefler

**Hedefler**
- İki farklı cihazdan, kurulum derdi olmadan, canlı oynanabilen ilk oyun.
- Davet linki/kodu ile 10 saniyede odaya giriş.
- Sıcak, pembe-krem, "el yapımı" hissi veren tatlı bir arayüz; mobil öncelikli.
- Public kullanıma uygun: hesap yok, sohbet yok, dosya yok, kişisel veri yok.
- Sunucu otoriter; cevaplar açılmadan diğer oyuncuya sızmaz.

**Hedefler dışı (v1)**
- Hesap sistemi, e-posta/şifre, profil sayfası, arkadaş listesi.
- Skor geçmişi, veritabanı, liderlik tablosu.
- Serbest sohbet, fotoğraf, kullanıcı üretimi soru.
- Diğer iki oyun.
- Para/kazanç, reklam, analitik.

**Anti-hedefler**
- Sırayla/asenkron oynanan bir "mektup" deneyimi değil.
- Ciddi bir flört/terapi uygulaması değil; hafif ve eğlenceli.
- Kayıt duvarı: giriş yapmadan oynanabilmeli.

## 3. Yaklaşım kararları

| Seçenek | Artı | Eksi | Karar |
|---|---|---|---|
| **A) React + Vite + Node/Express + Socket.IO, tek deploy** | En az kurulum, canlı oda işi doğrudan, yerelde tek komutla test, v1'de veri saklamaya gerek yok | Sunucu yeniden başlarsa odalar uçar, tek instance | **Seçildi** |
| B) React + Supabase (Auth + Postgres + Realtime) | Kalıcılık, hesaplar, yönetilen altyapı | Şema/RLS/istemci senkron derdi; v1 için gereğinden büyük | Yedek plan |
| C) React + Firebase | Hızlı realtime, anonim auth | Vendor lock, kurallar, SQL yerine doküman modeli | Uygun değil |

Kullanıcı "nasıl" konusunu bana bıraktı; sonuç odaklı konuştu. A seçildi.
Odalar geçici olduğu için veritabanı yok; bu bilinçli bir v1 sadeleştirmesi.
Hesap sistemi gerekirse sonradan Supabase Auth eklenebilir.

## 4. Ürün akışı

1. **Ana sayfa:** "Aşkım, oyun oynayalım mı?" + "Oda kur" / "Odaya katıl".
2. **Oda kur:** takma ad (2–16 karakter) + 8 emojiden avatar seçimi → oda kodu üretilir.
3. **Davet:** 5 haneli kod büyükçe gösterilir; "Kodu kopyala" ve "Linki kopyala"
   (`/?oda=KOD`). Linke tıklayan kişide kod önceden dolu gelir; adını seçip katılır.
4. **Lobi:** iki koltuk. Biri boşsa "Aşkın bekleniyor..." animasyonu. İkisi de gelince
   oyun kartı ve "Başla" görünür. İki oyuncudan biri başlatabilir.
5. **Oyun:** 6 tur. Sırayla biri "konu" olur (3'er tur). Her turda iki oyuncu da aynı
   soruya tek cevap verir: konu kendi gerçeğini, diğeri tahminini seçer.
   İkisi de cevaplayınca cevaplar açılır; tahmin doğruysa tahmin eden +1 puan alır.
   3,2 saniye sonra otomatik sonraki tur.
6. **Sonuç:** "Sen onu 2/3 tanıyorsun", "O seni 3/3 tanıyor" ve ortalama uyum yüzdesi.
   "Bir tur daha"ya iki oyuncudan biri basınca ikisi için de yeni 6 soruyla oyun başlar;
   ayrı bir "hazırım" onayı yok. "Odadan ayrıl" yalnızca basan oyuncuyu çıkarır.
7. **Ayrılma:** "Odadan ayrıl" oyuncuyu odadan çıkarır; varsa oyun ve skorlar sıfırlanır,
   kalan oyuncu lobiye döner ve davet linkini yeniden paylaşabilir. Kalan oyuncuya
   "Aşkın odadan ayrıldı" bildirimi gösterilir. Son kişi de çıkarsa oda silinir.
   Lobiden yapılan her yeni başlangıç temiz bir 0–0 oyundur.

**Bağlantı kopması:** Sekme yenilenirse `sessionStorage`'daki oyuncu jetonu ile aynı
odaya dönülür; koltuk ve skor korunur. Ağ kopunca "Aşkın geri dönüyor..." gösterilir.
Socket.IO otomatik yeniden bağlanır. Kopan oyuncunun koltuğu v1'de boşa düşürülmez
(yeniden katılabilmesi için ayrılır); kalan oyuncu odadan ayrılıp yeni oda kurabilir.
Oda, iki taraf da 5 dakika bağlı değilse temizlenir.

## 5. Oyun kuralları — Beni Ne Kadar Tanıyorsun?

- 2 oyuncu, 6 tur, 3 turda A konu, 3 turda B konu. Sıra: tur 0'da oda sahibi konu,
  sonra dönüşümlü.
- 24 soruluk sabit, Türkçe, cinsiyetsiz bir soru havuzu; her oyunda 6 benzersiz soru
  karıştırılarak seçilir. Her soruda 4 seçenek. Aynı odada bir soru, havuzdaki 24 soru
  tükenene kadar tekrar etmez; 6'dan az kullanılmamış soru kalınca havuz yeniden karışır.
- Soru metni üçüncü tekil şahıs/nötr: "En sevdiği mevsim hangisi?",
  "Stresli bir günün sonunda neye ihtiyaç duyar?"
- Konu olan oyuncuya: "Senin hakkında — doğru cevabı seç."
  Tahmin edene: "Aşkının cevabını tahmin et."
- İki cevap da gelene kadar cevaplar gizli. Cevaplar gelince:
  doğru cevap = konunun seçimi; tahmin eşleşirse tahmin eden +1.
- Cevaplar açıldıktan sonra 3,2 sn reveal, sonra otomatik geçiş. Süre dolunca
  sunucu geçişi yapar; istemci sadece gösterir.
- 6. tur sonunda sonuçlar. Yeniden oynanabilir.
- v1'de tur süresi/cevap zamanlayıcısı yok; yavaş oyuncu beklenir.
- Sorular kişisel "doğru" bilgi gerektirmez; doğru, konu oyuncunun seçimidir.
  Böylece sunucuda gizli cevap anahtarı olmaz ve hile yüzeyi azalır.

## 6. Teknik mimari

```
React (Vite, TS)  ⇄  Socket.IO  ⇄  Node + Express (TS)
                                        │
                                   bellekte odalar
                                   sabit soru havuzu
```

- **İstemci:** React 19 + Vite + TypeScript. Stil: el yazımı hisli, sade özel CSS
  (Tailwind/UI kütüphanesi yok). Google Fonts: Fredoka (başlıklar) + Nunito (metin).
- **Sunucu:** Node 20+, Express, Socket.IO. Üretimde `dist/` statik dosyalarını aynı
  sunucu servis eder; tek origin, CORS derdi yok. Geliştirmede Vite proxy `/socket.io`.
- **Odalar:** `Map<code, Room>` bellekte. Veritabanı yok. Sunucu yeniden başlarsa
  odalar kaybolur (bilinçli v1 sınırı).
- **Kimlik:** hesap yok. Her oyuncuya sunucu rastgele jeton üretir; istemci
  `sessionStorage`'da tutar. Oda kodu + jeton = yeniden bağlanma.
  Aynı odada en fazla 2 oyuncu; üçüncü kişiye "Bu oda dolu" hatası.
- **Oda kodu:** karışmayan 32 karakterden 5 hane (I, O, 0, 1 yok), örn. `K7PQA`.
  Çakışırsa yeniden üretilir.
- **Doğrulama:** tüm socket payload'ları sunucuda elle doğrulanır: ad 2–16 karakter,
  kontrol karakterleri temizlenir; avatar sabit listeden; kod regex; cevap indeksi 0–3;
  faz/oyuncu yetkisi kontrol edilir. Sunucu otoriterdir; istemci durumu değiştiremez.
- **Durum yayını:** her değişimde odanın temizlenmiş (sanitize) tam anlık görüntüsü
  (`room:state`) iki oyuncuya da gider. Cevaplar reveal öncesi gönderilmez.
- **Zamanlayıcılar:** reveal → sonraki tur geçişi `Map` dışında tutulan `setTimeout`
  ile; oda silinirken/ayrılmada temizlenir.

### Socket olayları (taslak)

İstemci → sunucu:
- `room:create { name, avatar }`
- `room:join { code, name, avatar }`
- `room:rejoin { code, token }`
- `game:start`
- `game:answer { optionIndex }`
- `game:again`
- `room:leave`

Sunucu → istemci:
- `room:state { ... }` — lobi/oyun/sonuç için tek kaynak
- `room:error { message }` — kullanıcıya tatlı bir toast
- `room:closed { reason }` — oda silindi/boşaldı

### Durum modeli (özet)

```ts
type Player = {
  id: string; name: string; avatar: AvatarId;
  connected: boolean; score: number;
};
type Room = {
  code: string; hostId: string; players: Player[];
  phase: "lobby" | "playing" | "reveal" | "results";
  roundIndex: number; // 0..5, playing/reveal
  questions: Question[]; // 6 seçilmiş
  usedQuestionIds: string[]; // oda ömrü boyunca; 6'dan az kullanılmamış kalınca sıfırlanır
  subjectId: string;
  answers: Record<playerId, number>; // reveal'a kadar istemciye gitmez
  reveal?: { subjectAnswer: number; guesserAnswer: number; correct: boolean; guesserId: string };
};
```

## 7. Arayüz yönü

Tatlı ama jenerik "AI mor gradient" değil: krem zemin, gül kurusu vurgular,
yumuşak gölgeler, kalın yuvarlak köşeler, etiket/sticker hissi, bol emoji.

- **Renkler:** krem `#FFF8F3`, mürekkep `#4A3540`, gül `#E96586`, koyu gül
  `#D94B70`, allık `#FFD9E2`, şeftali `#FFE9D6`, nane `#CFEFE4`, lavanta `#E8E0FF`,
  sarı `#FFC94D`.
- **Tipografi:** Fredoka 600/700 başlık; Nunito 400/600/700 gövde. Türkçe karakterler.
- **Şekil:** 20–28 px yarıçap, 1–2 px koyu gül kenarlık, yumuşak `box-shadow`,
  hafif eğik dekoratif notlar; butonlar hap formunda ve basınca "yaylanır".
- **Hareket:** arka planda yüzen kalpler/parıltılar; doğru tahminde küçük kalp
  konfetisi (CSS, kütüphane yok); `prefers-reduced-motion` desteklenir.
- **Ekranlar:** tek sayfa, 4 görünüm: ana sayfa, oda/lobi, oyun, sonuç. Mobil öncelik
  (360 px), masaüstünde ortalanmış tek sütun + dekor.
- **Erişilebilirlik:** gerçek `button`/`input`, görünür odak halkası, `aria-live` ile
  sıra/sonuç duyuruları, renk tek başına anlam taşımaz (ikon + metin), kontrast yeterli.

### Metin tonu

Samimi, kısa, oyunbaz; "Aşkım", "tatlım" gibi hitaplar. Zorlama değil, sıcak.
Örnek: başlık "Aşkım, oyun oynayalım mı?"; alt metin "İki telefon, bir oda, altı
soru. Bakalım birbirinizi ne kadar tanıyorsunuz?"; boş koltuk "Aşkın yolda...";
yanlış tahmin "Bu sefer bilemedin. Ama kalbin doğru yerde."; sonuç
"Aşkınızın tanışma derecesi: %83".

## 8. Public güvenlik ve sınırlar

- Serbest metin yok (yalnızca takma ad), dosya yok, sohbet yok → moderasyon yüzeyi çok küçük.
- XSS: React varsayılan kaçışı + sunucuda uzunluk/kontrol karakteri doğrulaması.
- Oda listesi yok; kod bilinmeden girilemez. Oda kodu tahmin saldırısına karşı
  5 hane + giriş denemeleri için basit bağlantı başına sınır düşünülebilir; v1'de
  temel oda kurma sınırı (IP başına saatte 10 oda) yeterli.
- Kişisel veri toplanmaz, çerez yok, analitik yok. `sessionStorage` yalnızca oyun jetonu.
- Üretimde tek origin; rastgele CORS açılmaz.
- Sunucu hataları loglanır; kullanıcıya teknik detay gösterilmez.
- Takma adlarda hakaret filtresi v1'de yok (isimler yalnızca odadaki iki kişiye görünür);
  şikayet/rapor akışı da yok. Public büyürse moderasyon ayrı bir iş.

## 9. Test ve kabul kriterleri

**Otomatik (Vitest)**
- Oda mühendisliği birim testleri: oluştur/katıl, 3. oyuncu reddi, başlatma koşulu,
  6 tur akışı, puanlama, cevap sızıntısı olmaması, tek tıkla yeniden oyna, ayrılınca
  sıfırlama, devir, yeniden bağlanma, oda içinde soru tekrarı olmaması.
- İki `socket.io-client` ile uçtan uca bir oyun testi (testte rastgele port).

**Elle**
- İki ayrı tarayıcı/cihazda oda kur → linkle katıl → oyna → sonuç → yeniden oyna.
- Oyun ortasında sayfa yenile → aynı odaya dön.
- Geçersiz kod, dolu oda, bağlantı kopması mesajları.
- 360 px mobil ve masaüstü görünüm; klavye ile tam akış.
- Üretim derlemesi (`npm run build && npm start`) tek portta çalışır.

**Kabul kriterleri**
1. İki cihazdan oda kurulup canlı oynanabiliyor.
2. Cevaplar ikisi de vermeden ağda/istemcide görünmüyor.
3. 6 tur, puanlar ve sonuç ekranı doğru.
4. Yenileme ve yeniden bağlanma oyunu kaybetmiyor.
5. Arayüz mobilde taşmıyor, tatlı ve okunaklı.
6. Build + testler temiz; public meta etiketleri ve Türkçe dil tanımı var.

## 10. İnceleme sonrası verilen kararlar

- **Yeniden oyun:** "Bir tur daha"ya basan tek oyuncu ikisi için de başlatır; ayrı
  hazır-ol onayı yok. Sonuç ekranından ortak lobiye dönüş yok; devam etmek isteyen
  yeniden oynar, istemeyen odadan ayrılır.
- **Oyun ortasında ayrılma:** tur, cevaplar ve skorlar tamamen sıfırlanır; kalan oyuncu
  boş koltuklu lobide kalır. Yeni başlangıçlar temiz 0–0'dır.
- **Kopan koltuk:** v1'de otomatik serbest bırakılmaz; kalan oyuncu odadan ayrılıp yeni
  oda kurabilir. Koltuk düşürme/zaman aşımıyla yeni eş daveti sonraki sürüm.
- **Soru tekrarı:** oda ömrü boyunca havuz tükenene kadar soru tekrar etmez; 6'dan az
  kullanılmamış soru kalınca havuz yeniden karıştırılır.

## 11. Builder'a kalanlar

- 24 sorunun ve 4'er seçeneğin nihai metni (ton: samimi, cinsiyetsiz, kısa).
- Mikro animasyonların ve dekorun tam kompozisyonu.
- Sonuç ekranındaki puan kademelerine göre sevimli cümleler.
- Testlerin ve dosya yapısının somut organizasyonu.
- Deploy sağlayıcısı (öneri: tek Render Web Service; alternatif Fly.io).
- İsim/logo nihai değil; "İkimiz" çalışma adı.

## 12. Riskler ve bilinçli kısayollar

- Bellekte oda: sunucu yeniden başlarsa aktif oyun kaybolur. Public v1 için kabul.
  Kalıcılık gerekince Postgres/Supabase'e geçilir. `shortcut: in-memory rooms, upgrade when persistence/history is requested`.
- Tek instance: yatay ölçekleme yok; v1 hacmi için yeterli. Gerekirse Socket.IO
  Redis adapter + sticky session eklenir.
- Hesapsız model: istismar edilebilir (oda spam'i). Basit IP sınırı ve geçici odalar
  riski düşük tutuyor. Hesap/mod moderasyonu gerekirse sonraki sürüm.
- Deploy ücretsiz katmanda uykuya dalabilir; ilk açılış yavaş olabilir. Uygun ödeme
  planına geçilince çözülür.

## 13. Ek: Tek oyun, iki mod (2026-12-09)

Oyun sayısı artmıyor; aynı oyun iki cevap moduyla oynanıyor.

- **Oyun listesi:** İki oyuncu bağlanınca lobide oyun listesi ilk adım olarak açılır.
  Dört oyun da (Beni Ne Kadar Tanıyorsun?, Frekans, Kim Daha?, Aynı Anda Çiz)
  seçilebilir; Hafıza Bahçesi elenmiştir. Seçimi yalnızca oda sahibi yapar;
  diğer oyuncu seçimi görür ama değiştiremez. Seçim `selectedGame` alanında
  tutulur ve `room:set-game` ile iki cihaza anında yayınlanır. Oyun seçilmeden
  mod/başlat bölümü görünmez ve sunucu oyunu başlatmaz. Oyuncu ayrılınca seçim
  sıfırlanır; host ayrılırsa kalan oyuncu yeni host olur ve seçebilir.
- **Host kontrolü:** Oyun seçimini ve mod seçimini yalnızca oda sahibi yapar.
  Diğer oyuncu seçimleri görür; sunucu da bu yetkiyi zorunlu tutar. Host ayrılırsa
  kalan oyuncu host olur.
- **İkinci oyun — Frekans:** Oda listesinde ikinci aktif oyun. 6 tur; her turda
  ikinize de aynı soru ve 4 seçenek gelir. Soru başına 15 saniyelik sunucu
  zamanlayıcısı vardır; cevaplar süre boyunca değiştirilebilir. Süre dolunca
  cevaplar aynı anda açılır; iki taraf da cevaplamış ve aynı seçmişse uyum +1
  artar. Cevap vermeyen oyuncu o turda eşleşmemiş sayılır.
  Sonuçta uyum yüzdesi ve eşleşmeyen soruların listesi (iki tarafın cevaplarıyla)
  gösterilir. Frekans'ta konu/tahmin eden rolü ve Test/Klasik modu yoktur.
  Sonuçta oda sahibi “Oyun değiştir” ile lobiye dönüp diğer oyunu seçebilir.
- **Üçüncü oyun — Kim Daha?:** Oda listesinde üçüncü aktif oyun. 6 tur; her turda
  “Kim daha güzel?”, “Kim daha tatlı?” gibi bir soru ve iki oyuncunun adı gelir.
  İki oyuncu da gizli olarak bir kişi seçer; süre ve cevap değiştirme Frekans ile
  aynıdır (15 sn). Aynı kişiyi seçerlerse uyum +1. Sonuçta uyum yüzdesi ve hangi
  sorularda farklı kişileri seçtikleri gösterilir. Test/Klasik modu yoktur.
- **Test:** Mevcut 4 seçenekli akış. Doğru tahmin otomatik +1.
- **Klasik:** Yalnızca tahmin eden cevabı yazar; konu olan oyuncu cevap yazmaz.
  Tahmin gönderilince hemen açılır; konu tahmini görüp “Bildi / Bilemedi” der.
  “Bildi” ise tahmin eden +1 alır. Karar verilene kadar sonraki tura geçilmez;
  karar sonrası 3,2 sn reveal ve otomatik geçiş. Konunun doğru cevabı
  kaydedilmez ve gösterilmez; değerlendirme onun bilgisine dayanır.
- Mod, lobide ve sonuç ekranında seçilebilir; iki oyuncu da değiştirebilir.
  Varsayılan Test. Sonuçta değiştirilen mod bir sonraki turda geçerli olur.
- Klasik tahminler 1–80 karakter, sunucuda normalize edilir; tahmin gönderilene
  kadar istemciye açılmaz. Konu olan oyuncunun tahmin göndermesi sunucuda
  reddedilir.
- Yeni socket olayları: `room:set-game { gameId }`, `room:set-mode { mode }`,
  `game:answer { text }`, `game:judge { correct }`, `game:lobby`. Snapshot
  `selectedGame`, `mode`, `frekansSummary` alanları ve klasik reveal'da
  `correct: null` (karar bekleniyor) taşır.
- Mod oyun sırasında değiştirilemez. Klasikte konu kararı beklenirken oyuncu
  ayrılırsa oda lobiye döner; kopma durumunda jetonla dönüp karar verilebilir.
- Testler: mod seçimi, yazılı cevap gizliliği, yalnız konunun karar vermesi,
  karar öncesi otomatik ilerlememe, puanlama, sonuçta mod değiştirme. Frekans
  için gizli çift cevap, süre içinde cevap değiştirme, süre dolunca reveal,
  cevapsız tur, eşleşme, 6 tur özeti, ayrışma listesi, tekrar oyun ve host'un
  lobiye dönüşü test edilir. Kim Daha? için iki kişi seçimi, iki seçenek sınırı,
  eşleşme ve özet test edilir. Soru katalogları ayrı dosyalarda tutulur
  (`server/questions.ts`, `frekansQuestions.ts`, `kimDahaQuestions.ts`) ve
  ileride genişletilebilir.
- **Oda sohbeti:** Her oyuncu, lobi/oyun/sonuç ekranlarından açılan bir sohbet
  paneliyle anlık mesajlaşır. Metin 1–240 karakter; sunucuda normalize edilir ve
  React tarafından kaçışlanır. Son 50 mesaj bellekte tutulur, oyuncu ayrılınca
  temizlenir. Oyuncu başına dakikada 30 mesaj sınırı vardır. Sohbet ikinci oyuncu
  gelmeden de açılabilir; mesajlar partner katılınca görünür. Public moderasyon,
  şikayet veya kalıcılık yoktur; bu v1 bilinçli sınırıdır.
- `RoomSnapshot.messages` ile sohbet de oda state'ine dahildir; yeniden bağlanan
  oyuncu geçmişi alır. `room:chat { text }` olayı ile gönderilir.

## 14. Ek: Dördüncü oyun — Aynı Anda Çiz (2026-12-10)

Oyun listesine dördüncü aktif oyun eklendi; “Hafıza Bahçesi” fikri elendi.

- **Akış:** 3 tur. Her turda iki oyuncuya da aynı kelime gelir ve 60 saniye içinde
  kendi tuvallerine çizerler. İkiniz de gönderince veya süre dolunca çizimler
  6 saniyeliğine yan yana açılır; ardından sıradaki kelimeye geçilir. Son turdan
  sonra sonuç ekranında üç turun galerisi görünür. Kazanan ve puan yoktur.
- **Tuval:** 600×400; renk, fırça boyutu, silgi ve temizle araçları vardır. Çizim
  “Çizimi gönder” ile JPEG data URL olarak yayınlanır; süre bitmeden istemci
  otomatik gönderir. Gönderim sonrası tuval kapanır ve partnerin çizimi beklenir.
- **Gizlilik:** İki oyuncu da gönderene kadar hiçbir çizim istemciye yayınlanmaz.
  Snapshot yalnızca gönderen oyuncu kimliklerini taşır.
- **Doğrulama:** Çizim `data:image/(png|jpeg|webp);base64,...` biçiminde olmalı ve
  yaklaşık 300 KB'ı aşmamalıdır. Sunucu görselleri diske yazmaz; oda bellekte
  kaldığı sürece yaşar.
- **Socket/state:** Yeni olay `draw:submit { image }`. `RoomSnapshot.draw` alanı
  `roundIndex`, `total`, `prompt`, `endsAt`, `submittedPlayerIds`, `reveal` ve
  `history` taşır. Sunucu zamanlayıcıları `DRAW_ROUND_MS = 60000` ve
  `DRAW_REVEAL_MS = 6000` ile yönetilir; istemci geri sayımı `endsAt` üzerinden
  hesaplar.
- **Katalog:** Kelimeler `server/drawPrompts.ts` içinde tutulur ve ileride
  genişletilebilir. Her turda yeterli sayıda benzersiz kelime karıştırılıp seçilir.
- **Testler:** Çizim gizliliği, iki taraflı reveal, süre dolunca eksik çizimle
  reveal, üç tur galerisi, tekrar oyun, data URL doğrulaması ve uçtan uca socket akışı.
