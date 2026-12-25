// Yerleştirme, bağlantı ve komşuluk kuralları. Saf fonksiyonlar; ekran ve three.js bilmez.
import { B, HARITA, ciftEtkisi } from "./balance.js";

export const boyut = (tip, yon = 0) => (yon % 180 ? [tip.h, tip.w] : [tip.w, tip.h]);
const kutu = (tipler, b) => { const [w, h] = boyut(tipler[b.tip], b.yon); return { x: b.x, y: b.y, w, h }; };
const ara = (a, b) => [Math.max(b.x - a.x - a.w, a.x - b.x - b.w), Math.max(b.y - a.y - a.h, a.y - b.y - b.h)];
const cakisir = (a, b) => { const [dx, dy] = ara(a, b); return dx < 0 && dy < 0; };
const bitisik = (a, b) => { const [dx, dy] = ara(a, b); return (dx === 0 && dy < 0) || (dy === 0 && dx < 0); };
export const uzaklik = (a, b) => Math.max(0, ...ara(a, b)); // aradaki boş kare sayısı

/** Yapı buraya konabilir mi? { uygun, neden } döner; ızgara önizlemesinin yeşil/kırmızı kararı budur. */
export function yerUygun(tipler, binalar, tipId, x, y, yon = 0, haricId = null) {
  const tip = tipler[tipId], hayir = (neden) => ({ uygun: false, neden });
  if (!tip) return hayir("Bilinmeyen yapı");
  const k = kutu(tipler, { tip: tipId, x, y, yon });
  if (![x, y].every(Number.isInteger) || x < 0 || y < 0 || x + k.w > HARITA.w || y + k.h > HARITA.h) return hayir("Harita dışında");
  for (let i = x; i < x + k.w; i++) for (let j = y; j < y + k.h; j++) {
    const bolge = HARITA.bolge(j);
    if (HARITA.dik(i, j)) return hayir("Eğim çok dik");
    if (tip.basincli && bolge !== "yamac") return hayir("Basınçlı yapı yalnız üst iç yamaca kurulur");
    if (bolge === "taban" && !tip.robotik) return hayir("Karanlık tabana yalnız robotik yapılar kurulur");
  }
  for (const b of binalar) {
    if (b.id === haricId) continue;
    const d = kutu(tipler, b), t = tipler[b.tip];
    if (cakisir(k, d)) return hayir("Kare dolu");
    for (const [ozel, enAz, ad] of [["inis", B.mesafe.inis, "İniş terminali"], ["reaktor", B.mesafe.reaktor, "Reaktör"]])
      if (((tipId === ozel && t.yasam) || (b.tip === ozel && tip.yasam)) && uzaklik(k, d) < enAz)
        return hayir(`${ad} yaşam yapılarından en az ${enAz} kare uzakta olmalı`);
    if (((tipId === "isi_atim" && b.tip === "gunes") || (tipId === "gunes" && b.tip === "isi_atim")) && uzaklik(k, d) < 1)
      return hayir("Isı atım sahası güneş tarlasının gölgesine giremez");
  }
  return { uygun: true, neden: "" };
}

const HAT = new Set(["koridor", "hava_kilidi", "yedek_kilit"]);
/** Bağlı mı? Basınçlı yapı bitmiş bir koridora ya da hava kilidine bitişik olmalı; tabandaki yapı röle + menzil genişletici ister. */
export function bagli(tipler, binalar, b) {
  const tip = tipler[b.tip], hazir = (id) => binalar.some((o) => o.tip === id && o.durum === "hazir");
  if (HARITA.bolge(b.y) === "taban") return hazir("role") && hazir("menzil");
  if (!tip.basincli || b.tip === "koridor") return true;
  const k = kutu(tipler, b);
  return binalar.some((o) => o !== b && HAT.has(o.tip) && o.durum === "hazir" && bitisik(k, kutu(tipler, o)));
}

/** Komşuluk verim farkı; temiz/kirli kısmı ±%20 ile sınırlı, rapor komşusu bir kez +%10. */
export function komsuluk(tipler, binalar, b) {
  const k = kutu(tipler, b);
  let temiz = 0, rapor = 0;
  for (const o of binalar) if (o !== b && o.durum === "hazir" && bitisik(k, kutu(tipler, o))) {
    const e = ciftEtkisi(b.tip, o.tip);
    temiz += e.temiz; rapor = Math.max(rapor, e.rapor);
  }
  return Math.max(-B.komsuluk.eksi, Math.min(B.komsuluk.arti, temiz)) + rapor;
}

/** Yapının değdiği hazır koridor ve hava kilidi sayısı. İkiyse yapı çift hatlıdır: biri kesilince çalışmayı sürdürür (K-010). */
export function hatSayisi(tipler, binalar, b) {
  const k = kutu(tipler, b);
  return binalar.filter((o) => o !== b && HAT.has(o.tip) && o.durum === "hazir" && bitisik(k, kutu(tipler, o))).length;
}
/** En çok yapıyı besleyen hazır koridor; eşitlikte önce kurulan. Koridor yoksa undefined. */
export function yogunKoridor(tipler, binalar) {
  let en, n = -1;
  for (const o of binalar) if (o.tip === "koridor" && o.durum === "hazir") {
    const m = binalar.filter((b) => b.durum === "hazir" && b.tip !== "koridor" && tipler[b.tip].basincli && bitisik(kutu(tipler, b), kutu(tipler, o))).length;
    if (m > n) { en = o; n = m; }
  }
  return en;
}
