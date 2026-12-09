# İkimiz

Çiftlerin iki ayrı telefondan canlı oynadığı, tatlı arayüzlü mini oyun sitesi.
Tek oyun: **Beni Ne Kadar Tanıyorsun?** — altı soru, sırayla birbirinizi tanıma.

## Nasıl çalışır?

- Hesap yok. Biri oda kurar, 5 harfli kodu veya davet linkini paylaşır.
- Diğeri linke tıklayıp aynı odaya katılır.
- İki oyuncu bağlanınca **oyun listesi** açılır. Oyunu ve modu oda sahibi seçer;
  seçim iki cihazda da anında görünür.
- Seçilen oyun için **Test** (4 seçenek) veya **Klasik** (cevabı yaz) modu seçilir.
- Oda içinde her ekrandan açılabilen **anlık sohbet** vardır. Mesajlar sadece
  odadaki iki kişiye görünür, bellekte tutulur ve oyuncu ayrılınca silinir.
- İki oyuncu da aynı anda oynar; cevaplar ikisi de gönderene kadar gizli kalır.
- Test modunda konu doğru seçeneği seçer, doğru tahmin otomatik puan alır.
  Klasik modda yalnızca tahmin eden cevabı yazar; tahmin açılınca konu olan
  kişi “Bildi / Bilemedi” diyerek puanı verir. Klasikte karar verilene kadar
  sıradaki soruya geçilmez; konunun kendi cevabı kaydedilmez veya gösterilmez.
- 6 tur sonunda skorlar ve uyum yüzdesi görünür. Sonuç ekranında mod
  değiştirilip tek tıkla yeniden oynanabilir.

## Geliştirme

```bash
npm install
npm run dev
```

- İstemci: http://localhost:5173
- Sunucu: http://localhost:3001
- Vite, `/socket.io` isteklerini sunucuya proxy'ler.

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
- Odalar bellekte tutulur. Veritabanı, hesap, sohbet, dosya yükleme ve analitik yok.
- 24 soruluk sabit havuz; aynı odada havuz tükenene kadar soru tekrar etmez.
- Oda başına 2 oyuncu; IP başına saatte 10 oda sınırı.
- Sohbet: metin, mesaj başına 240 karakter, son 50 mesaj, oyuncu başına dakikada
  30 mesaj. Kalıcı değildir; moderasyon/şikayet akışı yoktur.
- Üretimde tek servis: Express, `dist/` istemcisini ve Socket.IO'yu aynı porttan sunar.

## Sınırlar (v1)

- Sunucu yeniden başlarsa aktif odalar kaybolur. Kalıcılık sonraki sürüm.
- Kopan oyuncunun koltuğu hemen boşa düşmez; geri dönebilmesi için ayrılır.
  Kalan oyuncu odadan ayrılıp yeni oda kurabilir.
- Public ölçek için tek instance yeterli; yatay ölçekleme gerekirse Socket.IO
  Redis adapter + sticky session eklenmeli.

## Yayın (Render)

Repo kökünde `render.yaml` var: Node web service, `npm ci --include=dev && npm run build`,
ardından `npm start`. WebSocket desteklenir. Ücretsiz planda servis uykuya dalabilir;
ilk açılış birkaç saniye gecikebilir.

Sağlık kontrolü: `GET /health`
