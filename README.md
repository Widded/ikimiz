# İkimiz

Çiftlerin iki ayrı telefondan canlı oynadığı, tatlı arayüzlü mini oyun sitesi.
İlk oyun: **Beni Ne Kadar Tanıyorsun?**

## Geliştirme

```bash
npm install
npm run dev
```

İstemci: http://localhost:5173 · Sunucu: http://localhost:3001

## Test ve üretim

```bash
npm test
npm run build
npm start
```

Sunucu üretimde `dist/` klasörünü tek porttan servis eder.

## Notlar

Odalar bellekte tutulur ve hesaplar yoktur; sunucu yeniden başlarsa aktif odalar kaybolur.
