// Tüm denge sayıları tek yerde. Kaynağı "NASA" yazmayan her sayı takımın oyun kuralıdır (Oyun rozeti).
// "taslak" işaretli olanlar kartla seçilmedi; Claude'un önerisidir, denge testinde ayarlanır.
export const B = {
  sure: 10, hedef: 80,                       // K-006, K-011
  kapasite: 3, kapasiteEnCok: 4,             // K-068 (önceden 2), üst sınır K-012
  kisi: 16,                                  // K-007
  tuketim: { o2: 0.89, su: 2.79, gida: 1.76 }, // kg/kişi/gün · NASA
  suGeriKazanim: 0.98,                       // NASA ECLSS
  elektrolizSu: 1.125,                       // kg su / kg O2 (kimyasal oran)
  stok: { o2: 60, su: 400, gida: 180, enerji: 300 },        // taslak
  depo: { o2: 120, su: 400, gida: 300, enerji: 300 },       // taslak (yapılar artırır)
  gunesCarpani: { sirt: 1, yamac: 0.7, taban: 0 },          // kurallar §1; yamaç = eski teras değeri (K-067)
  buzCarpani: { sirt: 0.2, yamac: 0.3, taban: 1 },          // taslak
  moral: { baslangic: 80, artis: 5, eksik: 5, esik: 40, carpan: 0.8 }, // başlangıç taslak
  komsuluk: { arti: 0.2, eksi: 0.2, rapor: 0.1 },
  mesafe: { inis: 6, reaktor: 3 },
  sokme: 0.25, tasima: 0.5,                  // K-012
  sogutmaEsigi: 60, sogutmasiz: 0.9,         // kW · taslak: 31 Isı atım yoksa ve yük eşiği aşarsa verim
  atikBitkiBonusu: 0.2,                      // taslak: 25 Atık işleme çalışırsa 19'a
  olay: { geceBasla: 7, geceCarpani: 0.2, patlama: 5, uyari: 2, patlamaMoral: 20,
          hatKesintisi: true }, // patlama günü taslak · hatKesintisi: patlama günü en yoğun koridor kapanır, çift hatlı yapılar çalışır (K-010)
  ikmal: { enCok: 2, saat: 2, yuk: { o2: 20, su: 60, gida: 60 } }, // taslak
  eylem: { bitki: { ad: "Hasat", ekip: "biyolojik", saat: 2, enerji: 20, gida: 8 },
           jeoloji: { ad: "Yüzey incelemesi", ekip: "arayici", saat: 2, enerji: 20, bilim: 5 },
           bilim: { ad: "Veri toplama", ekip: "arayici", saat: 2, enerji: 20, bilim: 3 } }, // değerler taslak
  puan: { yasam: 30, tamam: 30, kapasite: 15, enerji: 15, ikmal: 10, ust: 1, guvenliGun: 3 }, // K-011; guvenliGun taslak
  gunSonuKalan: 2,
  bilim: { esik: [15, 30], verim: 0.05 },    // taslak: geçilen her eşik bütün yapıların verimini artırır
  // Dört ekip (K-035), her biri 4 kişi. Görev değiştirmek bedelsizdir. Etkiler ve sayılar taslak.
  ekip: {
    yapici: { ad: "Yapıcı", gorev: {
      insaat: { ad: "İnşaata destek", etki: "Sıradaki ilk iş yarı yarıya hızlanır", herSaat: 2 },
      ortu: { ad: "Regolit örtü", etki: "Gün sonunda 4 modül örtülür; örtülü modül patlamada korur", modul: 4, koruma: 0.5 } } },
    biyolojik: { ad: "Biyolojik", gorev: {
      bitki: { ad: "Bitki bakımı", etki: "Bitki üretimi +%25", carpan: 1.25 },
      uyum: { ad: "Canlı uyumu", etki: "Kabuk altında deney: günde +3 bilim, +2 moral", bilim: 3, moral: 2 } } },
    arayici: { ad: "Arayıcı", gorev: {
      ornek: { ad: "Örnek analizi", etki: "Günde +3 bilim", bilim: 3 },
      kesif: { ad: "Buz keşfi", etki: "Gün sonunda tabanda 2 sektör taranır", sektor: 2, zengin: 1.5, riskli: 0.7 } } },
    tamir: { ad: "Tamir-Teknik", gorev: {
      bakim: { ad: "Yaşam desteği bakımı", etki: "Oksijen üretimi +%10", carpan: 1.1 },
      temizlik: { ad: "Kabuk temizliği", etki: "Kabuğun ısı kaybı yarıya iner, bitkiye ışık katkısı 1,5 katına çıkar", isi: 0.5, isik: 1.5 } } },
  },
  // Atmosfer kabuğu (K-028, K-030, K-069). Parça açmak saat, enerji ve bakım yükü harcar; kademe değiştirmek bedelsizdir. Sayılar taslak.
  // yalitim: parçanın altındaki basınçlı yapıların güç ihtiyacından düşen pay.
  kabuk: { gun: 2, saat: 2, enerji: 100, bakim: 1, geceIsi: 2, moralEnCok: 6, kapaliKoruma: 0.5,
    kademe: { kapali: { ad: "Kapalı", isi: 0, yalitim: 0.3, bitki: 0, moral: 0, patlama: 0 },
              yari: { ad: "Yarı açık", isi: 1, yalitim: 0.15, bitki: 0.2, moral: 1, patlama: 2 },
              acik: { ad: "Açık", isi: 2, yalitim: 0, bitki: 0.4, moral: 2, patlama: 5 } } },
};

// Harita: üç bölge (K-002, K-067). y=0 kenar, aşağı indikçe krater içi.
export const HARITA = {
  w: 30, h: 16,
  bolge: (y) => (y < 4 ? "sirt" : y < 12 ? "yamac" : "taban"),
  bolgeAdi: { sirt: "Kenar sırtı ve dış teras", yamac: "Üst iç yamaç (yaşam alanı)", taban: "Karanlık, buzlu taban" },
  dik: (x, y) => y >= 4 && y < 12 && (x >= 26 || (y === 11 && x % 7 === 3)), // eğim > 10°, kırmızı kare (taslak)
};

// Kabuk, yaşam yamacını 4 x 2 parçaya böler. Yapı, sol üst karesinin bulunduğu parçaya aittir.
export const KABUK = { sutun: 4, satir: 2,
  parca: (x, y) => (y < 4 || y >= 12 ? -1 : Math.min(3, Math.floor(x / 6)) + (y >= 8 ? 4 : 0)),
  komsu: (a, b) => (Math.abs(a - b) === 4) || (Math.abs(a - b) === 1 && Math.floor(a / 4) === Math.floor(b / 4)) };

const TEMIZ = [["mutfak", "uyku", 1], ["mutfak", "bilim", 1], ["bitki", "su_geri", 1], ["bitki", "mutfak", 1],
  ["mutfak", "hijyen", -1], ["mutfak", "egzersiz", -1], ["uyku", "hijyen", -1], ["uyku", "egzersiz", -1]];
// Takımın tasarım raporu (Shackleton_Luna35_Tasarim_Raporu.pdf), yapı föyleri 01–35, "İlişki" sütunu (s. 12–14). Çift bir yönde yazılıysa iki yapı için de sayılır.
// Uyku A–D tek tür, 06/10 tek türdür. Raporda olmayan yapılar (sıvı deposu, su rafinerisi, menzil genişletici, reaktör, yol, koridor) yer almaz.
export const RAPOR = Object.entries({
  uyku: ["uyku", "hijyen", "sessiz_salon", "guvenli_hacim", "yemekhane"], ortak_salon: ["guvenli_hacim", "sessiz_salon", "yemekhane", "gorev_kontrol"],
  hijyen: ["sessiz_salon", "yemekhane", "egzersiz"], mutfak: ["yemekhane", "gida_deposu", "bitki"], saglik: ["egzersiz", "gorev_kontrol", "mudahale"],
  gorev_kontrol: ["bilim", "role"], mudahale: ["yedek_kilit", "bilim"], hava_isi: ["yedek_kilit", "bakim", "isi_atim", "enerji_deposu"], su_geri: ["bitki", "atik"],
  jeoloji: ["bilim", "bakim", "hava_kilidi"], hava_kilidi: ["atik", "rover_istasyonu"], hangar: ["bakim", "kargo"], kargo: ["rover_istasyonu", "inis"],
  gunes: ["enerji_deposu"], kaynak: ["yapi_uretimi"],
}).flatMap(([a, l]) => l.map((b) => [a, b]));
const es = (l, a, b) => l.find((k) => (k[0] === a && k[1] === b) || (k[0] === b && k[1] === a));
/** İki bitişik yapının birbirine etkisi: temiz/kirli payı ve rapor payı ayrı döner, çünkü rapor payı yapı başına bir kez sayılır. */
export function ciftEtkisi(a, b) {
  const t = es(TEMIZ, a, b);
  return { temiz: t ? (t[2] > 0 ? B.komsuluk.arti : -B.komsuluk.eksi) : 0, rapor: es(RAPOR, a, b) ? B.komsuluk.rapor : 0 };
}
/** Raporda bu yapının yanında yazan yapılar. */
export const raporKomsulari = (id) => [...new Set(RAPOR.filter((k) => k.includes(id)).map(([a, b]) => (a === id ? b : a)))];
