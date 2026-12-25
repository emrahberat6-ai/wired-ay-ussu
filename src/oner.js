// Sıradaki iş önerisi: denge testindeki otomatik oyuncunun yer bulma mantığı, oyuncuya ipucu olarak sunulur.
import { B, HARITA } from "./sim/balance.js";
import { boyut, komsuluk, bagli, yerUygun } from "./sim/yerlesim.js";
const HAT = [[0, 6], [6, 6], [12, 6], [18, 6], [0, 9], [6, 9]];
export function yerBul(C, s, tip) {
  const T = C.T, t = T[tip], hazir = s.binalar.map((q) => ({ ...q, durum: "hazir" }));
  if (tip === "koridor") { for (const [x, y] of HAT) if (yerUygun(T, s.binalar, tip, x, y).uygun) return [x, y]; }
  let en = null, puan = -Infinity;
  for (let y = 0; y < HARITA.h; y++) for (let x = 0; x < HARITA.w; x++) {
    if (!yerUygun(T, s.binalar, tip, x, y).uygun) continue;
    const b = { id: -1, tip, x, y, yon: 0, durum: "hazir" }, hepsi = [...hazir, b];
    if (t.basincli && [6, 9].some((k) => y <= k && y + t.h > k)) continue;
    if (t.basincli && tip !== "koridor" && !bagli(T, hepsi, b)) continue;
    const bolge = HARITA.bolge(y), p = komsuluk(T, hepsi, b) * 10 + (tip === "inis" ? x : t.basincli ? -x / 100 : 0) + (t.buz ? (bolge === "taban") * 50 : (bolge === "sirt") * 5) - (!t.basincli && tip !== "inis" && bolge === "yamac" ? 20 : 0);
    if (p > puan) { puan = p; en = [x, y]; }
  }
  return en;
}
const SIRA = ["koridor", "hava_kilidi", "gunes", "hava_isi", "uyku", "uyku", "su_geri", "hijyen", "egzersiz", "koridor", "uyku", "uyku", "enerji_deposu", "role", "bitki", "guvenli_hacim", "yol", "hijyen", "sessiz_salon", "mutfak", "menzil", "su_rafinerisi", "inis", "ortak_salon", "koridor", "saglik", "kargo", "sivi_deposu", "rover_istasyonu", "isi_atim", "bilim", "hangar", "koridor", "gida_deposu", "bakim", "atik", "yedek_kilit", "mudahale", "yemekhane", "gorev_kontrol", "jeoloji", "kaynak", "yapi_uretimi"];
const NEDEN = { koridor: "Basınçlı yapılar buna değince çalışır", hava_kilidi: "Ağın girişi, çevresini de bağlar", gunes: "Ana enerji", hava_isi: "Oksijen üretir", uyku: "16 kişiye 4 birim gerekir", su_geri: "Suyun %98'ini geri kazanır", hijyen: "Morali korur", egzersiz: "Morali korur", enerji_deposu: "Uzun gece için enerji saklar", role: "Tabandaki yapılara bağlantı", bitki: "Gıda üretir", guvenli_hacim: "5. gündeki güneş patlamasında korur", menzil: "Tabandaki yapılara bağlantı", su_rafinerisi: "Tabandaki buzdan su çıkarır", isi_atim: "60 kW üstünde verimi korur", inis: "İkmal yalnız buraya iner", sessiz_salon: "Her gün ek moral" };
const GOREV = { yapici: "insaat", biyolojik: "bitki", arayici: "ornek", tamir: "bakim" }, KABUK_SIRA = [0, 1, 4, 5];
/** Yapı kurmak dışındaki işler. Her iş bir çekirdek çağrısıdır; kural eklemez, yalnız doğru günü hatırlatır. */
function isler(C, s) {
  const o = [], a = C.akis(s), ekle = (id, ad, saat, neden, yap) => o.push({ id, ad, saat, neden, yap }), gunKaldi = s.ayar.sure - s.gun + 1;
  if (a.net.gida < 0 && s.stok.gida + a.net.gida * gunKaldi < 6 && s.stok.gida < 90 && !s.ikmal.yolda && C.ikmalIste(s).tamam) ekle("ikmal", "İkmal iste", B.ikmal.saat, "Gıda 10. güne yetmiyor, araç yarın iner", (q) => C.ikmalIste(q));
  const ist = s.gun === B.olay.patlama || s.gun >= B.olay.geceBasla ? "kapali" : "acik", ters = Object.keys(s.kabuk).filter((p) => s.kabuk[p] !== ist), hepsi = (q) => Object.keys(q.kabuk).reduce((r, p) => (r.tamam ? C.kabukAyarla(r.durum, p, ist) : r), { tamam: true, durum: q });
  if (ters.length) ekle("kademe", ist === "acik" ? "Kabuğu aç" : "Kabuğu kapat", 0, ist === "acik" ? "Gündüz ışığı bitkiyi ve morali artırır" : s.gun === B.olay.patlama ? "Patlamada mürettebatı korur" : "Uzun gecede güç ihtiyacını düşürür", hepsi);
  const bos = C.ekipler(s).filter((e) => !e.gorev); if (bos.length) ekle("ekip", "Ekipleri görevlendir", 0, `${bos.length} ekip boşta, görev vermek bedelsiz`, (q) => bos.reduce((r, e) => C.ekipAta(r.durum, e.id, GOREV[e.id]), { tamam: true, durum: q }));
  const hasat = s.binalar.find((b) => b.tip === "bitki" && C.eylem(s, b.id).tamam); if (hasat && a.net.gida < 0) ekle("hasat", "Hasat yap", B.eylem.bitki.saat, `${B.eylem.bitki.gida} kg gıda verir`, (q) => C.eylem(q, hasat.id));
  const p = KABUK_SIRA.find((k) => !s.kabuk[k]); if (p !== undefined && s.gun >= 3 && s.gun < B.olay.geceBasla && C.kabukAc(s, p).tamam) ekle("kabuk", "Kabuk parçası kur", B.kabuk.saat, "Yaşam alanını örter, gücü ve morali korur", (q) => C.kabukAc(q, p));
  return o;
}
/** Kurulabilecek sıradaki en çok n yapı ve o gün yapılacak diğer işler. */
export function oneriler(C, s, n = 3) {
  if (s.sonuc !== "suruyor") return { isler: [], yapilar: [] }; const say = {}, o = [];
  for (const t of SIRA) { say[t] = (say[t] ?? 0) + 1; if (o.length >= n) break; if (s.gun < C.T[t].gun || o.some((k) => k.tip === t) || s.binalar.filter((b) => b.tip === t).length >= say[t]) continue; o.push({ tip: t, neden: NEDEN[t] ?? (C.T[t].sinif === "zorunlu" ? "Zorunlu 24 yapıdan biri" : "Ek puan getirir") }); }
  return { isler: isler(C, s).slice(0, 3), yapilar: o };
}
/** Oyunu küçük adımlara böler. Yalnız gösterimdir, kural eklemez: baskıya alınan yapı da sayılır. */
export const ASAMA = [
  { ad: "İlk nefes", neden: "Giriş, enerji ve hava", yapi: { koridor: 1, hava_kilidi: 1, gunes: 1, hava_isi: 1 } },
  { ad: "Barınma", neden: "16 kişiye yatak, su ve temizlik", yapi: { uyku: 4, su_geri: 1, hijyen: 1 } },
  { ad: "Patlamaya hazırlık", neden: "Gıda, enerji deposu ve güvenli hacim", yapi: { enerji_deposu: 1, bitki: 1, guvenli_hacim: 1 } },
  { ad: "Krater tabanı", neden: "Bağlantı kur, buzdan su çıkar", yapi: { role: 1, menzil: 1, su_rafinerisi: 1 } },
];
export function asama(C, s) {
  const say = {}; for (const b of s.binalar) if (b.is?.tur !== "sok") say[b.tip] = (say[b.tip] ?? 0) + 1;
  for (const [i, a] of ASAMA.entries()) { const l = Object.entries(a.yapi), ust = l.reduce((n, [, m]) => n + m, 0), d = l.reduce((n, [t, m]) => n + Math.min(m, say[t] ?? 0), 0); if (d < ust) return { no: i + 1, ad: a.ad, neden: a.neden, d, ust }; }
  const d = C.rapor(s).tamamlanan; return { no: ASAMA.length + 1, ad: "Bütün üs", neden: d < 24 ? "Kalan zorunlu yapıları bitir" : "Zorunlu yapılar bitti, uzun geceyi atlat", d, ust: 24 };
}
