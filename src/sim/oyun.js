// Oyun durumu ve işlemler. Her işlem yeni bir durum döndürür; eski durum değişmez. Durum düz JSON'dur (kaydet/devam).
import { B, HARITA, KABUK } from "./balance.js";
import { yerUygun, bagli, komsuluk, yogunKoridor } from "./yerlesim.js";
import { buzVerimi, gorevEngeli, ekipGunSonu } from "./ekip.js";

export function cekirdek(yapilar) {
  const T = Object.fromEntries(yapilar.map((y) => [y.id, y]));
  const kopya = (s) => structuredClone(s);
  const kaynaklar = ["o2", "su", "gida"];
  const red = (s, neden) => ({ tamam: false, neden, durum: s });
  const oldu = (s) => ({ tamam: true, neden: "", durum: s });

  /** ayar: { sure, kapasite } ile zorluk değiştirilebilir (denge denemeleri). */
  const yeniOyun = (ayar = {}) => ({
    surum: 1, ayar: { sure: B.sure, kapasite: B.kapasite, ...ayar }, gun: 1, saat: 0, sayac: 0, binalar: [],
    stok: { ...B.stok }, moral: B.moral.baslangic, bilim: 0, ikmal: { istenen: 0, yolda: 0 },
    kabuk: {}, ekip: {}, kesif: [], eylemler: {}, gunluk: [], sonuc: "suruyor", bitisNedeni: "" });

  const gece = (s, gun = s.gun) => gun >= B.olay.geceBasla;
  const kalanSaat = (s) => 24 - s.saat;
  const kademe = (s, b) => B.kabuk.kademe[s.kabuk[KABUK.parca(b.x, b.y)]];  // kabuk açılmadıysa undefined
  const hazirlar = (s, tip) => s.binalar.filter((b) => b.tip === tip && b.durum === "hazir");

  /** Patlama günü kapanan koridorun numarası; başka günlerde undefined. */
  const kesikHat = (s) => (B.olay.hatKesintisi && s.gun === B.olay.patlama && s.sonuc === "suruyor" ? yogunKoridor(T, s.binalar)?.id : undefined);
  /** Bağlantı hesabında kullanılan yapılar: kesik koridor hazır sayılmaz. */
  function ag(s) { const k = kesikHat(s); return k === undefined ? s.binalar : s.binalar.map((b) => (b.id === k ? { ...b, durum: "kesik" } : b)); }

  /** O anki akışlar (gün başına kg, kW) ve her yapının çalışma durumu. */
  function akis(s, beklenen = false) {
    const hat = ag(s), bag = hat.filter((b) => b.durum === "hazir" && bagli(T, hat, b));
    const moralC = s.moral < B.moral.esik ? B.moral.carpan : 1;
    const bilimC = 1 + B.bilim.verim * B.bilim.esik.filter((e) => s.bilim >= e).length;
    const verim = Object.fromEntries(bag.map((b) => [b.id, (1 + komsuluk(T, s.binalar, b)) * moralC * bilimC]));
    const E = B.ekip, gorev = (ekip, ad) => (s.ekip?.[ekip] === ad ? E[ekip].gorev[ad] : null);
    const temiz = gorev("tamir", "temizlik");
    let uretim = 0, kritik = 0, diger = 0; const gucler = [];
    for (const b of bag) {
      const t = T[b.tip];
      const once = uretim; if (t.uretir?.guc) uretim += t.uretir.guc * verim[b.id] * (t.gunes ? B.gunesCarpani[HARITA.bolge(b.y)] * (gece(s) ? B.olay.geceCarpani : 1) : 1);
      const guc = t.guc * (t.basincli ? 1 - (kademe(s, b)?.yalitim ?? 0) : 1);
      if (t.kritik) kritik += guc; else diger += guc; gucler.push([t.ad, uretim - once, guc]);
    }
    // Açık kabuk parçaları bakım ve ısı kaybı kadar güç çeker; gece ısı kaybı artar.
    const kabuksuz = diger;
    for (const k of Object.values(s.kabuk)) diger += B.kabuk.bakim + B.kabuk.kademe[k].isi * (gece(s) ? B.kabuk.geceIsi : 1) * (temiz?.isi ?? 1);
    gucler.push(["Atmosfer kabuğu", 0, diger - kabuksuz]);
    // Depoda bir saatlik açığı kapatacak enerji varsa tam güç; yoksa önce yaşam desteği beslenir.
    const yuk = kritik + diger, arz = Math.min(yuk, uretim + s.stok.enerji);
    const fKritik = kritik ? Math.min(1, arz / kritik) : 1, fDiger = diger ? Math.max(0, arz - kritik) / diger : 1;
    const sogut = yuk > B.sogutmaEsigi && !bag.some((b) => b.tip === "isi_atim") ? B.sogutmasiz : 1;
    const pay = { o2: [], su: [], gida: [], bilim: [], uretim: [], yuk: [] }, yaz = (k, ad, m) => { if (Math.abs(m) > 1e-9) pay[k].push([ad, m]); };
    const calisan = {}, net = { o2: 0, su: 0, gida: 0, bilim: 0 }, depo = { ...B.depo };
    let elektroliz = 0;
    for (const b of bag) {
      const t = T[b.tip], v = verim[b.id] * (t.guc ? (t.kritik ? fKritik : fDiger) * sogut : 1);
      calisan[b.id] = v;
      for (const [k, d] of Object.entries(t.depo ?? {})) depo[k] += d;
      if (v <= 0) continue;
      const atik = b.tip === "bitki" && bag.some((o) => o.tip === "atik") ? 1 + B.atikBitkiBonusu : 1;
      const isik = b.tip === "bitki" && !gece(s) ? 1 + (kademe(s, b)?.bitki ?? 0) * (temiz?.isik ?? 1) : 1;
      const ekipC = (b.tip === "bitki" ? gorev("biyolojik", "bitki")?.carpan : b.tip === "hava_isi" ? gorev("tamir", "bakim")?.carpan : 1) ?? 1;
      for (const [k, m] of Object.entries(t.uretir ?? {})) if (k !== "guc") {
        const u = m * v * atik * isik * ekipC * (t.buz ? B.buzCarpani[HARITA.bolge(b.y)] * buzVerimi(s, b, beklenen) : 1);
        if (k === "o2") elektroliz += u; else { net[k] += u; yaz(k, t.ad, u); }
      }
      for (const [k, m] of Object.entries(t.tuketir ?? {})) { net[k] -= m * v; yaz(k, t.ad, -m * v); }
    }
    const kul = Object.fromEntries(kaynaklar.map((k) => [k, B.kisi * B.tuketim[k]]));
    const geri = bag.some((b) => b.tip === "su_geri") ? Math.min(1, fKritik) * B.suGeriKazanim : 0;
    // Depo doluyken elektroliz yalnız tüketilen kadar çalışır, su boşa gitmez.
    const o2Uretim = s.stok.o2 >= depo.o2 ? Math.min(elektroliz, kul.o2) : elektroliz;
    net.o2 += o2Uretim - kul.o2;
    net.su -= o2Uretim * B.elektrolizSu + kul.su * (1 - geri);
    net.gida -= kul.gida;
    yaz("o2", T.hava_isi?.ad, o2Uretim); yaz("su", "Elektroliz (oksijen için)", -o2Uretim * B.elektrolizSu); yaz("su", "Geri kazanılan su", kul.su * geri);
    for (const k of kaynaklar) yaz(k, `Mürettebat, ${B.kisi} kişi`, -kul[k]);
    for (const [ad, u, y] of gucler) { yaz("uretim", ad, u); yaz("yuk", ad, y); }
    return { net, pay, depo, calisan, guc: { uretim, yuk, karsilanma: yuk ? arz / yuk : 1 } };
  }

  const calisiyor = (s, tip, a = akis(s)) => s.binalar.filter((b) => b.tip === tip && a.calisan[b.id] > 0).length;
  function kapasite(s, a = akis(s)) {
    let k = s.ayar.kapasite;
    for (const b of s.binalar) if (a.calisan[b.id] > 0) k += T[b.tip].kapasite ?? 0;
    return Math.min(B.kapasiteEnCok, k);
  }

  function birSaat(s) {
    const a = akis(s);
    let bos = kapasite(s, a), destek = s.ekip?.yapici === "insaat" && s.saat % B.ekip.yapici.gorev.insaat.herSaat === 0 ? 1 : 0;
    // Kuyruk sırayla işler: ilk işler inşaat yerlerini doldurur.
    for (const b of s.binalar.filter((b) => b.is).sort((p, q) => p.is.sira - q.is.sira)) {
      if (bos-- <= 0) break;
      b.is.kalan -= 1 + destek; destek = 0;
      if (b.is.kalan <= 0) { if (b.is.tur === "sok") b.silindi = true; else { b.durum = "hazir"; delete b.is; } }
    }
    s.binalar = s.binalar.filter((b) => !b.silindi);
    for (const k of kaynaklar) s.stok[k] = Math.min(a.depo[k], s.stok[k] + a.net[k] / 24);
    s.stok.enerji = Math.max(0, Math.min(a.depo.enerji, s.stok.enerji + a.guc.uretim - a.guc.yuk));
    s.bilim += a.net.bilim / 24;
    s.saat++;
    const biten = kaynaklar.find((k) => s.stok[k] <= 0);
    if (biten) { s.stok[biten] = 0; s.sonuc = "kaybetti"; s.bitisNedeni = { o2: "Oksijen", su: "Su", gida: "Gıda" }[biten] + " bitti"; }
  }
  function ilerlet(s, saat) { for (let i = 0; i < saat && s.sonuc === "suruyor"; i++) birSaat(s); return s; }

  /** Saat harcayan her işlemin ortak kontrolü. */
  const engel = (s, saat) => (s.sonuc !== "suruyor" ? "Oyun bitti" : kalanSaat(s) < saat ? `Bugün ${saat} saat kalmadı` : "");

  function yerlestir(s, tip, x, y, yon = 0) {
    const t = T[tip];
    if (!t) return red(s, "Bilinmeyen yapı");
    const e = engel(s, t.baslatma); if (e) return red(s, e);
    if (s.gun < t.gun) return red(s, `${t.ad} ${t.gun}. günde açılır`);
    if (s.binalar.filter((b) => b.tip === tip).length >= t.adet) return red(s, `Adet sınırı: ${t.adet}`);
    const u = yerUygun(T, s.binalar, tip, x, y, yon); if (!u.uygun) return red(s, u.neden);
    const n = kopya(s), id = ++n.sayac;
    n.binalar.push({ id, tip, x, y, yon, durum: "insaat", is: { tur: "kur", kalan: t.saat, sira: id } });
    return oldu(ilerlet(n, t.baslatma));
  }
  function isBaslat(s, id, tur, oran, degis = () => {}) {
    const b = s.binalar.find((b) => b.id === id);
    if (!b) return red(s, "Yapı yok");
    if (b.is) return red(s, "Yapıda süren bir iş var");
    const t = T[b.tip], e = engel(s, t.baslatma); if (e) return red(s, e);
    const n = kopya(s), m = n.binalar.find((o) => o.id === id);
    degis(m);
    m.durum = tur === "sok" ? "sokuluyor" : "tasiniyor";
    m.is = { tur, kalan: Math.max(1, Math.ceil(t.saat * oran)), sira: ++n.sayac };
    return oldu(ilerlet(n, t.baslatma));
  }
  const sok = (s, id) => isBaslat(s, id, "sok", B.sokme);
  function tasi(s, id, x, y, yon) {
    const b = s.binalar.find((b) => b.id === id); if (!b) return red(s, "Yapı yok");
    const u = yerUygun(T, s.binalar, b.tip, x, y, yon ?? b.yon, id); if (!u.uygun) return red(s, u.neden);
    return isBaslat(s, id, "tasi", B.tasima, (m) => Object.assign(m, { x, y, yon: yon ?? m.yon, ortulu: false }));
  }
  function dondur(s, id) {
    const b = s.binalar.find((b) => b.id === id); if (!b) return red(s, "Yapı yok");
    if (s.sonuc !== "suruyor") return red(s, "Oyun bitti");
    const yon = (b.yon + 90) % 360, u = yerUygun(T, s.binalar, b.tip, b.x, b.y, yon, id); if (!u.uygun) return red(s, u.neden);
    const n = kopya(s); n.binalar.find((o) => o.id === id).yon = yon; return oldu(n);
  }

  /** Kabuk parçası açar: ilk parça serbest, sonrakiler açık bir parçaya komşu olmalı. Yarı açık başlar. */
  function kabukAc(s, no) {
    const K = B.kabuk, g = engel(s, K.saat); if (g) return red(s, g);
    if (!Number.isInteger(no) || no < 0 || no >= KABUK.sutun * KABUK.satir) return red(s, "Böyle bir kabuk parçası yok");
    if (s.gun < K.gun) return red(s, `Kabuk ${K.gun}. günde açılır`);
    if (s.kabuk[no]) return red(s, "Parça zaten açık");
    const acik = Object.keys(s.kabuk).map(Number);
    if (acik.length && !acik.some((a) => KABUK.komsu(a, no))) return red(s, "Önce komşu parça açılmalı");
    if (s.stok.enerji < K.enerji) return red(s, "Depoda enerji yetersiz");
    const n = kopya(s); n.stok.enerji -= K.enerji; n.kabuk[no] = "yari"; return oldu(ilerlet(n, K.saat));
  }
  function kabukAyarla(s, no, yeni) {
    if (s.sonuc !== "suruyor") return red(s, "Oyun bitti");
    if (!s.kabuk[no]) return red(s, "Parça henüz açılmadı");
    if (!Object.hasOwn(B.kabuk.kademe, yeni)) return red(s, "Bilinmeyen kademe");
    const n = kopya(s); n.kabuk[no] = yeni; return oldu(n);
  }
  /** Ekibe görev verir; gorev null ise ekip boşta kalır. */
  function ekipAta(s, ekip, gorev) {
    if (s.sonuc !== "suruyor") return red(s, "Oyun bitti");
    if (!Object.hasOwn(B.ekip, ekip)) return red(s, "Bilinmeyen ekip");
    if (gorev !== null && !Object.hasOwn(B.ekip[ekip].gorev, gorev)) return red(s, "Bu ekibin böyle bir görevi yok");
    const n = kopya(s); n.ekip = { ...n.ekip, [ekip]: gorev }; return oldu(n);
  }
  /** Her ekibin görevi ve görev boşa gidiyorsa nedeni. */
  function ekipler(s, a = akis(s)) {
    return Object.entries(B.ekip).map(([id, e]) => { const g = s.ekip?.[id] ?? null;
      return { id, ad: e.ad, gorev: g, engel: g ? gorevEngeli(T, s, id, g, (tip) => calisiyor(s, tip, a) > 0) : "" }; });
  }

  /** Kabuğun günlük moral etkisi: gündüz ışık alan yaşam parçaları artırır, patlamada açık parçalar düşürür, kapalılar korur. */
  function kabukMoral(s, a) {
    const yasam = s.binalar.filter((b) => T[b.tip].yasam && a.calisan[b.id] > 0);
    const parcalar = [...new Set(yasam.filter((b) => kademe(s, b)).map((b) => KABUK.parca(b.x, b.y)))].map((p) => B.kabuk.kademe[s.kabuk[p]]);
    const top = (k) => parcalar.reduce((n, p) => n + p[k], 0);
    // Kapalı kabuk ve regolit örtü (kurallar §2) her modülde patlama etkisini ayrı ayrı yarıya indirir.
    const maruz = yasam.map((b) => (s.kabuk[KABUK.parca(b.x, b.y)] === "kapali" ? 1 - B.kabuk.kapaliKoruma : 1) * (b.ortulu ? 1 - B.ekip.yapici.gorev.ortu.koruma : 1));
    return { isik: gece(s) ? 0 : Math.min(B.kabuk.moralEnCok, top("moral")), patlama: top("patlama"), koruma: maruz.length ? maruz.reduce((x, y) => x + y, 0) / maruz.length : 1 };
  }

  /** Yapı eylemi (K-016): her yapıda günde bir kez. */
  function eylem(s, id) {
    const b = s.binalar.find((b) => b.id === id), e = b && B.eylem[b.tip];
    if (!e) return red(s, "Bu yapının eylemi yok");
    const g = engel(s, e.saat); if (g) return red(s, g);
    if (!(akis(s).calisan[id] > 0)) return red(s, "Yapı çalışmıyor");
    if (s.eylemler[id] === s.gun) return red(s, "Bugün yapıldı");
    if (s.stok.enerji < e.enerji) return red(s, "Depoda enerji yetersiz");
    const n = kopya(s); n.eylemler[id] = n.gun; n.stok.enerji -= e.enerji;
    n.stok.gida = Math.min(akis(n).depo.gida, n.stok.gida + (e.gida ?? 0)); n.bilim += e.bilim ?? 0;
    return oldu(ilerlet(n, e.saat));
  }
  /** İkmal ertesi sabah gelir; her istek "az ikmal" puanından düşer. */
  function ikmalIste(s) {
    const g = engel(s, B.ikmal.saat); if (g) return red(s, g);
    if (!calisiyor(s, "inis")) return red(s, "Çalışan iniş terminali yok");
    if (s.ikmal.istenen >= B.ikmal.enCok) return red(s, "İkmal hakkı bitti");
    if (s.gun >= s.ayar.sure) return red(s, "Son gün ikmal yetişmez");
    const n = kopya(s); n.ikmal.istenen++; n.ikmal.yolda++; return oldu(ilerlet(n, B.ikmal.saat));
  }

  function gunuBitir(s0) {
    if (s0.sonuc !== "suruyor") return red(s0, "Oyun bitti");
    const s = ilerlet(kopya(s0), kalanSaat(s0));
    if (s.sonuc !== "suruyor") return oldu(s);
    const a = akis(s), M = B.moral;
    const eksik = ["uyku", "hijyen", "egzersiz"].filter((t) => !calisiyor(s, t, a));
    let fark = eksik.length ? -M.eksik * eksik.length : M.artis;
    if (calisiyor(s, "sessiz_salon", a)) fark += M.artis; // üst yapı: yokluğu ceza değil, varlığı ek moral
    const kb = kabukMoral(s, a);
    if (s.gun === B.olay.patlama) fark -= kb.patlama + (calisiyor(s, "guvenli_hacim", a) ? 0 : B.olay.patlamaMoral * kb.koruma);
    else fark += kb.isik;
    const etkinler = ekipler(s, a);
    fark += ekipGunSonu(T, s, (e, g) => etkinler.some((k) => k.id === e && k.gorev === g && !k.engel));
    s.moral = Math.max(0, Math.min(100, s.moral + fark));
    s.gunluk.push({ gun: s.gun, stok: { ...s.stok }, moral: s.moral, basari: basari(s).toplam });
    if (s.gun >= s.ayar.sure) {
      s.sonuc = basari(s).toplam >= B.hedef ? "kazandi" : "kaybetti";
      s.bitisNedeni = s.sonuc === "kazandi" ? "Hedefe ulaşıldı" : `Süre doldu, başarı %${B.hedef} altında`;
      return oldu(s);
    }
    s.gun++; s.saat = 0;
    for (; s.ikmal.yolda > 0; s.ikmal.yolda--) for (const k of kaynaklar) s.stok[k] = Math.min(a.depo[k], s.stok[k] + B.ikmal.yuk[k]);
    return oldu(s);
  }

  /** Zorunlu 24 rolün tamamlanma payları (uyku 4, hijyen + egzersiz 3 yapıdan oluşur). */
  function roller(s) {
    const r = {};
    for (const t of yapilar) if (t.rol) {
      const k = (r[t.rol] ??= { ad: [], var: 0, gerek: 0 }), gerek = t.adet > 4 ? 1 : t.adet;
      k.ad.push(t.ad); k.gerek += gerek; k.var += Math.min(gerek, hazirlar(s, t.id).length);
    }
    return Object.values(r).map((k) => ({ ad: k.ad.join(" + "), pay: k.var / k.gerek }));
  }
  function basari(s) {
    const a = akis(s), P = B.puan, r = roller(s);
    const guven = kaynaklar.map((k) => (s.stok[k] <= 0 ? 0 : a.net[k] >= 0 ? 1 : Math.min(1, s.stok[k] / -a.net[k] / P.guvenliGun)));
    const p = { yasam: P.yasam * guven.reduce((x, y) => x + y, 0) / 3, tamam: P.tamam * r.reduce((x, k) => x + k.pay, 0) / r.length,
      kapasite: P.kapasite * Math.min(1, calisiyor(s, "uyku", a) * 4 / B.kisi),
      enerji: a.guc.yuk ? P.enerji * a.guc.karsilanma : 0,
      ikmal: P.ikmal * (1 - s.ikmal.istenen / B.ikmal.enCok),
      ust: P.ust * yapilar.filter((t) => t.sinif === "ust" && hazirlar(s, t.id).length).length };
    return { ...p, toplam: Math.min(100, Object.values(p).reduce((x, y) => x + y, 0)) };
  }

  /** "Önce → sonra": yapı bitmiş ve kurulmuş sayılırsa günlük akış nasıl değişir? */
  function onizle(s, tip, x, y, yon = 0) {
    const u = yerUygun(T, s.binalar, tip, x, y, yon); if (!u.uygun) return u;
    const n = kopya(s), b = { id: -1, tip, x, y, yon, durum: "hazir" }; n.binalar.push(b);
    return { uygun: true, neden: "", bagli: bagli(T, ag(n), b), once: akis(s, true), sonra: akis(n, true) };
  }
  const uyarilar = (s) => [["uzun_gece", "Uzun gece", B.olay.geceBasla], ["patlama", "Güneş patlaması", B.olay.patlama]]
    .filter(([, , g]) => g >= s.gun && g - s.gun <= B.olay.uyari).map(([id, ad, g]) => ({ id, ad, kalanGun: g - s.gun }));
  const gunSonuSorusu = (s) => s.sonuc === "suruyor" && (kalanSaat(s) <= B.gunSonuKalan || basari(s).toplam >= B.hedef);
  function rapor(s) {
    const r = roller(s), p = basari(s);
    return { sonuc: s.sonuc, neden: s.bitisNedeni, basari: p, tamamlanan: r.filter((k) => k.pay === 1).length,
      eksikler: r.filter((k) => k.pay < 1).map((k) => ({ ad: k.ad, kayip: (1 - k.pay) * B.puan.tamam / r.length })) };
  }
  return { T, kesikHat, ag, yeniOyun, yerlestir, sok, tasi, dondur, eylem, kabukAc, kabukAyarla, ekipAta, ekipler, ikmalIste, gunuBitir, akis, basari, roller, kapasite, onizle, uyarilar, gunSonuSorusu, rapor, kalanSaat, calisiyor };
}
