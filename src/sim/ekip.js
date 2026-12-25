// Dört ekip (K-035). Her ekip bir görevde çalışır; etkisi saat saat ya da gün sonunda işlenir. Sayılar B.ekip'tedir.
import { B, HARITA } from "./balance.js";

export const SEKTOR = { adet: 5, no: (x) => Math.min(4, Math.floor(x / 6)) };
/** Krater tabanındaki buz: bir zengin, bir riskli sektör. Oyunun tohumuna göre yerleri değişir. */
export function sektorTuru(s, no) {
  const t = s.ayar.tohum ?? 7, zengin = t % 5, riskli = (zengin + 1 + Math.floor(t / 5) % 4) % 5;
  return no === zengin ? "zengin" : no === riskli ? "riskli" : "normal";
}
/** Rafinerinin buz verimi. beklenen: oyuncunun bildiği kadarıyla (önizleme, keşfedilmemiş sırrı söylemez). */
export function buzVerimi(s, b, beklenen) {
  if (HARITA.bolge(b.y) !== "taban") return 1;
  const no = SEKTOR.no(b.x), bilinir = (s.kesif ?? []).includes(no), tur = sektorTuru(s, no);
  if (tur === "zengin") return bilinir ? B.ekip.arayici.gorev.kesif.zengin : 1; // yeri bilinmeyen yatak hedeflenemez
  return tur === "riskli" && (bilinir || !beklenen) ? B.ekip.arayici.gorev.kesif.riskli : 1;
}
export const ortulebilir = (T, b) => T[b.tip].basincli && b.tip !== "koridor" && b.durum === "hazir" && !b.ortulu;

/** Görev şu an işe yarıyor mu? Boş metin: evet. */
export function gorevEngeli(T, s, ekip, gorev, calisir) {
  if (gorev === "insaat") return s.binalar.some((b) => b.is) ? "" : "Süren inşaat yok";
  if (gorev === "ortu") return s.binalar.some((b) => ortulebilir(T, b)) ? "" : "Örtülecek hazır modül yok";
  if (gorev === "bitki") return calisir("bitki") ? "" : "19 Bitki üretimi çalışmıyor";
  if (gorev === "uyum") return calisir("bitki") && Object.values(s.kabuk).some((k) => k !== "kapali") ? "" : "Çalışan bitki üretimi ve ışık alan bir kabuk parçası gerekir";
  if (gorev === "kesif") return (s.kesif ?? []).length >= SEKTOR.adet ? "Bütün taban tarandı" : calisir("rover_istasyonu") ? "" : "29 Rover istasyonu çalışmıyor";
  if (gorev === "bakim") return calisir("hava_isi") ? "" : "21 Hava ve ısı çalışmıyor";
  if (gorev === "temizlik") return Object.keys(s.kabuk).length ? "" : "Açılmış kabuk parçası yok";
  return "";
}
/** Gün sonu işleri. Durumu değiştirir; moral farkını döndürür. */
export function ekipGunSonu(T, s, etkin) {
  const E = B.ekip; let moral = 0;
  if (etkin("yapici", "ortu")) s.binalar.filter((b) => ortulebilir(T, b)).sort((p, q) => (T[q.tip].yasam ? 1 : 0) - (T[p.tip].yasam ? 1 : 0))
    .slice(0, E.yapici.gorev.ortu.modul).forEach((b) => { b.ortulu = true; });
  if (etkin("biyolojik", "uyum")) { s.bilim += E.biyolojik.gorev.uyum.bilim; moral += E.biyolojik.gorev.uyum.moral; }
  if (etkin("arayici", "ornek")) s.bilim += E.arayici.gorev.ornek.bilim;
  if (etkin("arayici", "kesif")) {
    s.kesif = [...(s.kesif ?? [])];
    for (let no = 0, k = E.arayici.gorev.kesif.sektor; no < SEKTOR.adet && k > 0; no++) if (!s.kesif.includes(no)) { s.kesif.push(no); k--; }
  }
  return moral;
}
