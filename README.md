# WIRED

Shackleton kraterinin kenarında 16 kişilik bir Ay üssünü 10 günde kurduğun, tarayıcıda çalışan 3D simülasyon.
EarthBase Hackathon 2026, Milli Ay Üssü App Tasarımı Yarışması. Takım: WIRED.

**Oyna:** https://emrahberat6-ai.github.io/wired-ay-ussu/

## Kendi bilgisayarında açmak
Derleme adımı yok. Klasörde bir yerel web sunucusu başlat (örnek: `npx serve`) ve verdiği adresi aç.

## Klasörler
- `src/sim`: oyun kuralları ve denge sayıları (`balance.js`)
- `src/sahne`: 3D sahne
- `src/ui`: ekran
- `varliklar`: 3D modeller
- `vendor`: three.js

## Veri ve kaynaklar
Oyundaki her sayı ya NASA kaynaklıdır ya da takımın "Oyun" kuralıdır; ekranda ayrı rozetle gösterilir. Kaynak bağlantıları oyunun "Bilgi ve kaynaklar" ekranındadır. Arazi temsilidir, ölçekli harita değildir.

3D modellerin bir bölümü takımın tasarım görsellerinden Tripo ile, kalanı kodla üretildi. Kod Claude ile yazıldı. three.js MIT lisanslıdır (`vendor/LICENSE.txt`). Yazı tipi: Archivo (SIL Open Font License).
