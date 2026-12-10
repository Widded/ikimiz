# İkimiz

Çiftlerin iki ayrı telefondan canlı oynadığı, tatlı arayüzlü mini oyun sitesi.
Oyunlar:

- **Beni Ne Kadar Tanıyorsun?** — sırayla birbirinizi tanıma; Test veya Klasik mod.
- **Frekans** — aynı soruya ikiniz de gizli cevap; aynı cevap uyum kazandırır.
- **Kim Daha?** — “Kim daha güzel?”, “Kim daha tatlı?” gibi sorularda ikinizden
  birini seçersiniz; aynı kişiyi seçerseniz uyum artar.
- **Aynı Anda Çiz** — üç kelime, her biri için 60 saniye; ikiniz de aynı kelimeyi
  çizersiniz, sonra çizimler alt alta açılır. Kazanan yok, galeri sizin.
- **20 TL'ye Randevu** — 20 TL sanal bütçeyle 10 randevu kartını açık artırmayla
  toplayın; sonunda planlarınızı birbirinize 1–10 puanlayın.
- **Hikâye Zinciri** — iki hikâye, seçtiğiniz kadar aşama. Her turda hikâyeler
  el değiştirir; karşı taraf yalnızca son 2–3 kelimeyi görür.

## Nasıl çalışır?

- Hesap yok. Biri oda kurar, 5 harfli kodu veya davet linkini paylaşır.
- Diğeri linke tıklayıp aynı odaya katılır.
- İki oyuncu bağlanınca **oyun listesi** açılır. Oyunu (ve gerekiyorsa modu)
  oda sahibi seçer; seçim iki cihazda da anında görünür.
- **Beni Ne Kadar Tanıyorsun?** için **Test** (4 seçenek) veya **Klasik**
  (sadece tahmin eden yazar, konu onaylar) modu seçilir.
- Oda içinde her ekrandan açılabilen **anlık sohbet** vardır. Mesajlar sadece
  odadaki iki kişiye görünür, bellekte tutulur ve oyuncu ayrılınca silinir.
- İki oyuncu da aynı anda oynar; cevaplar ikisi de gönderene kadar gizli kalır.
- Test modunda konu doğru seçeneği seçer, doğru tahmin otomatik puan alır.
  Klasik modda yalnızca tahmin eden cevabı yazar; tahmin açılınca konu olan
  kişi “Bildi / Bilemedi” diyerek puanı verir. Klasikte karar verilene kadar
  sıradaki soruya geçilmez; konunun kendi cevabı kaydedilmez veya gösterilmez.
- **Frekans** ve **Kim Daha?** 6 tur sürer. Her turda ikiniz de aynı soruya gizli
  cevap verirsiniz; soru başına **15 saniye** vardır ve süre bitene kadar seçiminizi
  değiştirebilirsiniz. Süre dolunca cevaplar aynı anda açılır; Frekans’ta aynı
  seçenek, Kim Daha?’da aynı kişi uyumu +1 artırır. Cevap vermeyen oyuncu o turda
  eşleşmemiş sayılır. Sonuçta uyum yüzdesi ve ayrıştığınız sorular listelenir.
- 6 tur sonunda skorlar/uyum görünür. Sonuç ekranında “Bir tur daha” aynı oyunu
  yeniden başlatır; oda sahibi “Oyun değiştir” ile lobiye dönüp diğer oyunu seçebilir.
- **Aynı Anda Çiz** 3 tur sürer. Her turda ikinize de aynı kelime gelir ve 60 saniye
  içinde çizersiniz. İkiniz de gönderince (veya süre dolunca) çizimler altı saniyeliğine
  alt alta açılır; ardından sıradaki kelimeye geçilir. Sonuçta üç turun galerisi görünür.
  Çizimler tarayıcıda üretilen JPEG data URL'leri olarak yalnızca bellekte tutulur.
- **20 TL'ye Randevu** 10 kartlık sıra tabanlı bir açık artırmadır. Her oyuncu 20 TL
  sanal bütçeyle başlar. Sırası gelen oyuncu 1 TL'lik açılış yapar veya pas geçer;
  sonraki teklifler +1/+2/+3 TL artırılır. Teklif turunda süre yoktur. Pas geçen
  oyuncu çekilir; kart, karşı tarafın son teklif fiyatına gider. Hiç teklif yoksa
  kart yanar. İki bütçe de biterse kalan kartlar açılmadan puanlamaya geçilir.
  Sonunda her oyuncu karşı tarafın randevu planına 1–10 puan verir; puanlar iki
  taraf da gönderene kadar gizlidir. Yüksek puan alan kazanır, eşitlik beraberliktir.
  Kart kataloğu 60 karttır (5 kategori × 12); her oyuna her kategoriden 2 kart girer.
- **Hikâye Zinciri** iki ayrı hikâye üzerinden oynanır. Oda sahibi **2–6 aşama**
  ve **son 2 veya 3 kelime** ipucu ayarını seçer. Her aşamada iki oyuncu da
  aynı anda bir cümle yazar; cümleler karşı tarafın hikâyesine eklenir ve
  hikâyeler el değiştirir. Karşı tarafa tam hikâye değil, yalnızca son 2–3
  kelime gösterilir. Aşama başına 60 saniye vardır; süre dolunca eksik cümle
  “…” olarak eklenir. Sonunda iki hikâye, cümle yazarlarıyla birlikte açılır;
  kazanan yoktur.

## Geliştirme

```bash
npm install
npm run dev
```

- İstemci: http://localhost:5173
- Sunucu: http://localhost:3001
- Vite, `/socket.io` isteklerini sunucuya proxy'ler.

## Telefondan test (aynı Wi-Fi)

Vite `host: true` ile çalışır. `npm run dev` sonrası terminaldeki **Network**
adresini kullan, örneğin `http://192.168.1.15:5173`.

- Telefon ve bilgisayar aynı Wi-Fi'da olmalı.
- Oda linki, sayfayı hangi adresten açtıysan onu kullanır. Telefonda çalışan bir
  link kopyalayacaksan bilgisayarda da `http://<yerel-ip>:5173` adresini aç.
- Windows güvenlik duvarı engellerse Node.js için özel ağ izni ver.
- Farklı ağdan (mobil veri) erişmek için tünel veya gerçek deploy gerekir.

## Komutlar

```bash
npm test        # Vitest: motor + uçtan uca Socket.IO testleri
npm run build   # tsc --noEmit && vite build
npm start       # üretim: Express dist/ klasörünü servis eder
```

`PORT` ortam değişkeni verilmezse 3001 kullanılır.

Oda kurma sınırı istemci IP'sine göre uygulanır. Varsayılan olarak proxy'nin
eklediği son `X-Forwarded-For` değeri kullanılır (Render için doğru olan budur).
Proxy olmadan doğrudan çalıştırıyorsan `TRUST_PROXY_HOPS=0` ver; aksi halde
istemci başlığı taklit edebilir.

## Mimari

- React 19 + Vite + TypeScript, özel CSS (UI kütüphanesi yok).
- Node + Express + Socket.IO; sunucu otoriter.
- Odalar bellekte tutulur. Veritabanı, hesap, dosya depolama ve analitik yok.
- 24 soruluk sabit havuz; aynı odada havuz tükenene kadar soru tekrar etmez.
- 60 randevu kartı koddaki katalogda (`server/dateCards.ts`); her oyuna 10 kart girer.
- Hikâye Zinciri metinleri odada bellekte tutulur; veritabanına yazılmaz.
- Oda başına 2 oyuncu; IP başına saatte 10 oda sınırı.
- Sohbet: metin, mesaj başına 240 karakter, son 50 mesaj, oyuncu başına dakikada
  30 mesaj. Kalıcı değildir; moderasyon/şikayet akışı yoktur.
- Çizim: oyuncu başına data URL, yaklaşık 300 KB üst sınır; görseller diske yazılmaz,
  oda bellekte kaldığı sürece yaşar. Üç turun çizimleri sonuç ekranından sonra da
  oda kapanana kadar saklanır.
- Üretimde tek servis: Express, `dist/` istemcisini ve Socket.IO'yu aynı porttan sunar.

## Sınırlar (v1)

- Sunucu yeniden başlarsa aktif odalar kaybolur. Kalıcılık sonraki sürüm.
- 20 TL'ye Randevu'da teklif turu süresizdir; kopan oyuncu dönene kadar oyun bekler.
  Kalan oyuncu odadan ayrılırsa oda lobiye sıfırlanır. Otomatik pas yoktur.
- Kopan oyuncunun koltuğu hemen boşa düşmez; geri dönebilmesi için ayrılır.
  Kalan oyuncu odadan ayrılıp yeni oda kurabilir.
- Public ölçek için tek instance yeterli; yatay ölçekleme gerekirse Socket.IO
  Redis adapter + sticky session eklenmeli.

## Yayın (Render)

Repo kökünde `render.yaml` var: Node web service, `npm ci --include=dev && npm run build`,
ardından `npm start`. WebSocket desteklenir. Ücretsiz planda servis uykuya dalabilir;
ilk açılış birkaç saniye gecikebilir.

Sağlık kontrolü: `GET /health`
