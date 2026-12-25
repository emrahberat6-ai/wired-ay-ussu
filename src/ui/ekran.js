// WIRED arayüzü. HUD bir olay gönderir, çekirdek yeni durumu üretir, sahne ve paneller durumu çizer (H-001 düzeni).
import { Mekik } from "../sahne/mekik.js";
import { Miselyum } from "../sahne/miselyum.js";
import * as THREE from "three";
import { cekirdek } from "../sim/oyun.js";
import { B, HARITA, KABUK, raporKomsulari } from "../sim/balance.js";
import { boyut, bagli, yerUygun, hatSayisi, komsuluk } from "../sim/yerlesim.js";
import { sektorTuru } from "../sim/ekip.js";
import { oneriler, yerBul, asama, ASAMA } from "../oner.js";
import { Sahne, DUZEY } from "../sahne/sahne.js";
import { K, X0, Z0, merkez } from "../sahne/arazi.js";
import { yukle, kur, model } from "../sahne/model.js";
import { Us } from "../sahne/us.js";

const $ = (i) => document.getElementById(i), al = async (y) => (await fetch(y)).json();
const [yapilar, MODEL, vitrin] = await Promise.all([al("src/content/yapilar.json"), al("src/content/modeller.json"), al("src/content/vitrin.json")]);
const C = cekirdek(yapilar), T = C.T, KAYIT = "luna35-3d-1", AYAR = "luna35-ayar-1", DAR = () => innerWidth <= 820;
const say = (n, b = 0) => n.toLocaleString("tr-TR", { maximumFractionDigits: b, minimumFractionDigits: b });
const fark = (n, b = 1) => (Math.abs(n) < 0.05 ? "±0" : (n > 0 ? "+" : "−") + say(Math.abs(n), b));
const sakla = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* kayıt olmasa da oyun sürer */ } };
const getir = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const gecerli = (s) => (s?.surum === 1 && Array.isArray(s.binalar) && s.binalar.every((b) => T[b.tip]) ? s : null);

const sicak = gecerli(window.claude?.hot?.data?.oyun);
let oyun = sicak ?? gecerli(getir(KAYIT)), gecmis = [];
const ayar = { duzey: null, ozet: true, ...getir(AYAR) };
const ui = { ekran: "menu", panel: "yapi", tip: null, id: null, tasi: false, yon: 0, kare: null, mesaj: "", kotu: false, oneri: null, don: 0 };
window.claude?.hot?.snapshot?.(() => ({ oyun: ui.ekran === "oyun" ? oyun : null }));

// ---------- yükleme
let S;
try { S = new Sahne($("sahne")); } catch (e) { $("yukY").textContent = "Bu tarayıcıda 3D (WebGL) açılamadı. Donanım hızlandırmasını açıp yeniden dene."; throw e; }
const dosyalar = [...new Set([...Object.values(MODEL.yapi).map((m) => m.dosya), ...MODEL.ek.map((m) => m.dosya), "gunes_panel", "kaya0", "kaya1", "kaya2"])];
{
  let bayt = 0, biten = 0; const kuyruk = [...dosyalar];
  const yaz = () => { $("yukC").style.width = biten / dosyalar.length * 100 + "%"; $("yukY").textContent = `${biten} / ${dosyalar.length} model yüklendi, ${say(bayt / 1048576, 1)} MB`; };
  const isci = async () => { for (let ad; (ad = kuyruk.shift()); yaz()) { for (let d = 0; ; d++) { try { await yukle(ad, (n) => { bayt += n; yaz(); }); break; } catch (e) { if (d > 1) { $("yukY").textContent = `${ad} modeli yüklenemedi. Bağlantını kontrol edip sayfayı yenile.`; throw e; } } } biten++; } };
  await Promise.all([S.hazirla(), isci(), isci(), isci(), isci()]);
}
S.ayarla(ayar.duzey ?? (matchMedia("(pointer:coarse)").matches ? "orta" : "yuksek"));
const U = new Us(S, T, MODEL);

// ---------- işlemler: her oyun işlemi buradan geçer
function gonder(s, mesaj = "") {
  if (s.tamam) { gecmis.push(oyun); if (gecmis.length > 60) gecmis.shift(); oyun = s.durum; sakla(KAYIT, oyun); }
  Object.assign(ui, { mesaj: s.tamam ? mesaj : s.neden, kotu: !s.tamam }); ciz();
  if (!s.tamam) { Object.assign(ui, { mesaj: s.neden, kotu: true }); altCiz(C.akis(oyun)); } // önizleme yazısı hatanın nedenini ezmesin
  return s.tamam;
}
const secilen = () => oyun?.binalar.find((b) => b.id === ui.id), tasinan = () => (ui.tasi ? secilen() : null), elde = () => tasinan()?.tip ?? ui.tip;
const birak = () => Object.assign(ui, { tip: null, tasi: false, id: null, oneri: null, kare: null, yon: 0, bolge: null });
const kalanlar = () => oyun.binalar.filter((b) => !ui.tasi || b.id !== ui.id);
const baglanir = (liste, b) => bagli(T, [...liste.map((q) => ({ ...q, durum: "hazir" })), b], b);
function sec(tip) { const ayni = ui.tip === tip; birak(); Object.assign(ui, { tip: ayni ? null : tip, mesaj: "", kotu: false }); if (ui.tip && DAR()) ui.panel = null; ciz(); }

// ---------- paneller
const bar = (ad, d, ust, yazi, uyar = false, sinif = "", kir = "") => `<div class="o ${sinif}${uyar && d / ust < 0.2 ? " az" : ""}"${kir ? ` data-kir="${kir}" role="button" tabindex="0" title="Üretim ve tüketimi göster"` : ""}><span>${ad}</span><span>${yazi}</span><i><b style="width:${Math.max(0, Math.min(100, d / ust * 100))}%"></b></i></div>`;
function gostergeler(a, p) {
  const k = (ad, n) => bar(ad, oyun.stok[n], a.depo[n], `${say(oyun.stok[n])} kg <small class="${a.net[n] < -0.05 ? "eksi" : ""}">${fark(a.net[n])}</small>`, true, "", n);
  $("gYasam").innerHTML = k("Oksijen", "o2") + k("Su", "su") + k("Gıda", "gida") + bar("Moral", oyun.moral, 100, say(oyun.moral), true);
  const u = Math.max(a.guc.uretim, a.guc.yuk, 1), r = C.rapor(oyun).tamamlanan;
  $("gEnerji").innerHTML = bar("Üretim", a.guc.uretim, u, say(a.guc.uretim) + " kW", false, "", "uretim") + bar("İhtiyaç", a.guc.yuk, u, say(a.guc.yuk) + " kW", false, "", "yuk") + bar("Depo", oyun.stok.enerji, a.depo.enerji, say(oyun.stok.enerji) + " kWh", true) + bar("Karşılanan", a.guc.karsilanma, 1, "%" + say(a.guc.karsilanma * 100), true);
  $("gGorev").innerHTML = bar("Başarı", p.toplam, 100, `%${say(p.toplam)} <small>hedef ${B.hedef}</small>`, false, "basari") + bar("Zorunlu", r, 24, `${r} / 24`) + bar("Bilim", oyun.bilim, 60, say(oyun.bilim)) + bar("Kalan saat", C.kalanSaat(oyun), 24, say(C.kalanSaat(oyun)));
}
const KADEME = ["kapali", "yari", "acik"], KATMAN = { Landscape: "Arazi yapıları", Protective: "Koruyucu yapılar", Modular: "Modüler yapılar", Biophilic: "Biyofilik yapılar", Autonomous: "Otonom altyapı" };
const PANEL = {
  yapi() {
    const satir = (t) => { const n = oyun.binalar.filter((b) => b.tip === t.id).length; return n >= t.adet ? "" : `<button data-tip="${t.id}" aria-pressed="${ui.tip === t.id}" ${t.gun > oyun.gun || oyun.sonuc !== "suruyor" ? "disabled" : ""}><span>${t.ad}</span><small>${t.gun > oyun.gun ? t.gun + ". gün" : t.adet > 1 && t.adet < 99 ? `${n} / ${t.adet}` : t.saat + " saat"}</small></button>`; };
    const grup = (ad, f) => { const l = yapilar.filter(f).map(satir).join(""); return l ? `<h3>${ad}</h3><div class="liste">${l}</div>` : ""; }, A = asama(C, oyun), o = oneriler(C, oyun, A.no === 1 ? 1 : 3), acik = ui.tum ?? A.no > 2;
    return `<div class="asama"><p>Aşama ${A.no} / ${ASAMA.length + 1}</p><h2>${A.ad}</h2><p>${A.neden}</p>${bar("Yapı", A.d, A.ust, `${A.d} / ${A.ust}`)}</div>` + (o.yapilar.length + o.isler.length ? `<h2>Sıradaki işler</h2>${o.isler.map((k) => `<button class="is hemen" data-ipucu="${k.id}"><span>${k.ad}</span><small>${k.saat ? k.saat + " saat" : "Bedelsiz"}</small><small class="n">${k.neden}</small></button>`).join("")}${o.yapilar.map((k) => `<button class="is${ui.oneri === k.tip ? " sec" : ""}" data-oneri="${k.tip}"><span>${T[k.tip].ad}</span><small>${T[k.tip].baslatma} saat</small><small class="n">${k.neden}</small></button>`).join("")}${o.yapilar.length ? '<p class="soluk">Bir yapıya tıkla, yeri haritada gösterilsin.</p>' : '<p class="soluk">Önerilecek yeni yapı yok. Baskılar gün bitince ilerler.</p>'}` : "")
      + `<button class="tum" data-tum aria-expanded="${acik}">${acik ? "Yapı listesini gizle" : "Bütün yapıları göster"}</button>` + (!acik ? "" : grup("Kurulabilir", (t) => t.gun <= oyun.gun && t.sinif === "zorunlu") + grup("Ek puanlı", (t) => t.gun <= oyun.gun && t.sinif !== "zorunlu") + grup("Sonra açılacak", (t) => t.gun > oyun.gun));
  },
  kabuk() {
    const ad = (p) => (oyun.kabuk[p] ? B.kabuk.kademe[oyun.kabuk[p]].ad : "Kur");
    return `<h2>Atmosfer kabuğu</h2><p>Yaşam yamacı 8 parçaya bölünür. Kurmak ${B.kabuk.saat} saat ve ${B.kabuk.enerji} kWh ister, kademe değiştirmek bedelsizdir.</p>
      <div class="kabukp">${Array.from({ length: 8 }, (_, p) => `<button data-kabuk="${p}" class="${oyun.kabuk[p] ?? "yok"}" aria-label="Parça ${p + 1}: ${ad(p)}">${ad(p)}</button>`).join("")}</div><p class="soluk">Üst sıra krater kenarına, alt sıra tabana yakındır.</p>
      <h3>Hepsini ayarla</h3><div class="ucl">${KADEME.map((k) => `<button data-hepsi="${k}" ${Object.keys(oyun.kabuk).length ? "" : "disabled"}>${B.kabuk.kademe[k].ad}</button>`).join("")}</div>
      <h3>Kademeler</h3><p>Kapalı: güç ihtiyacı −%30, patlamada koruma.<br>Yarı açık: güç −%15, bitki +%20.<br>Açık: bitki +%40, moral +2.</p><p>Gündüz ışık al, uzun gecede ve patlamada kapat.</p>`;
  },
  ekip: () => "<h2>Ekipler</h2>" + C.ekipler(oyun).map((e) => `<h3>${e.ad}</h3>${Object.entries(B.ekip[e.id].gorev).map(([id, g]) => `<button class="is" data-ekip="${e.id}" data-gorev="${id}" aria-pressed="${e.gorev === id}"><span>${g.ad}</span><small></small><small class="n">${g.etki}</small></button>`).join("")}${e.engel ? `<p class="eksi">Şu an etkisiz: ${e.engel}</p>` : ""}`).join(""),
  katman: () => `<h2>Görünüm</h2>${Object.entries(KATMAN).map(([k, ad]) => `<label class="sec"><input type="checkbox" id="kat${k}" data-kat="${k}" ${U.katman[k] !== false ? "checked" : ""}>${ad}</label>`).join("")}<label class="sec"><input type="checkbox" id="katKabuk" data-kat="kabuk" ${U.kabukGoster ? "checked" : ""}>Atmosfer kabuğu</label><label class="sec"><input type="checkbox" id="katMini" data-kat="mini" ${ayar.mini !== false ? "checked" : ""}>Mini harita</label>
    <h3>Kamera</h3><div class="ucl"><button data-kam="genel">Tüm üs</button><button data-kam="tepe">Tepeden</button><button data-kam="yakin">Yakın</button></div><p class="soluk" style="margin-top:10px">Sürükleyince kayar, sağ tuşla döner, tekerlekle yaklaşır. Dokunmatikte iki parmak döndürür ve yaklaştırır.</p>`,
};
function solCiz() {
  const e = $("sol"), y = e.scrollTop; e.hidden = !ui.panel; if (ui.panel) { e.innerHTML = PANEL[ui.panel](); e.scrollTop = ui.sonPanel === ui.panel ? y : 0; } ui.sonPanel = ui.panel;
  for (const [i, k] of [["sYapi", "yapi"], ["sKabuk", "kabuk"], ["sEkip", "ekip"], ["sKatman", "katman"]]) $(i).setAttribute("aria-pressed", ui.panel === k);
  const bos = C.ekipler(oyun).filter((e) => !e.gorev).length; $("sEkip").textContent = bos ? `Ekipler (${bos})` : "Ekipler"; $("sEkip").title = bos ? `${bos} ekip boşta` : "";
}
function degisim(o) {
  const s = [["Oksijen", "o2"], ["Su", "su"], ["Gıda", "gida"]].map(([ad, k]) => [ad, o.once.net[k], o.sonra.net[k], " kg"]); s.push(["Güç dengesi", o.once.guc.uretim - o.once.guc.yuk, o.sonra.guc.uretim - o.sonra.guc.yuk, " kW"]);
  return s.filter(([, x, y]) => Math.abs(x - y) > 0.05).map(([ad, x, y, b]) => `<dt>${ad}</dt><dd class="${y > x ? "arti" : "eksi"}">${fark(x)} → ${fark(y)}${b}</dd>`).join("");
}
/** Seçili yapının koridor ve komşu bilgisi. */
function baglanti(b) {
  const t = T[b.tip], n = hatSayisi(T, oyun.binalar, b), r = raporKomsulari(b.tip), k = Math.round(komsuluk(T, oyun.binalar, b) * 100);
  return `${t.basincli && b.tip !== "koridor" && n ? `<p>${n > 1 ? "Çift hat: bir koridor kapansa da çalışır." : "Tek hat: koridoru kapanırsa çalışmaz."}</p>` : ""}${r.length ? `<h3>Komşuluk ${k ? `<span class="${k > 0 ? "arti" : "eksi"}">${k > 0 ? "+" : "−"}%${Math.abs(k)}</span>` : "±0"}</h3><p class="soluk">Raporda yanında yazanlar: ${r.map((i) => T[i].ad.replace(/^[\d/]+ /, "")).join(", ")}.</p>` : ""}`;
}
const kademe = (n, tehdit) => `<span class="kad${tehdit ? " t" : ""}" role="img" aria-label="4 üzerinden ${n}">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? "d" : ""}"></i>`).join("")}</span>`;
/** Bölge kartı: güneş ve buz çubukları balance.js çarpanlarından gelir (0–1 → 0–4). */
function bolgeKarti(id) {
  const k = { sirt: ["Ana güneş alanı. Açık tesisler ve iniş terminali için uygun.", 1], yamac: ["Basınçlı yapıların kurulabildiği tek bölge.", 2], taban: ["Sürekli gölge. Yalnız su rafinerisi ve kaynak işleme kurulur, röle kulesi ve menzil genişletici ister.", 4] }[id], c = (x) => Math.round(x * 4);
  return `<h2>${HARITA.bolgeAdi[id]}</h2><p>${k[0]}</p><dl><dt>Güneş</dt><dd>${kademe(c(B.gunesCarpani[id]))}</dd><dt>Buz</dt><dd>${kademe(c(B.buzCarpani[id]))}</dd><dt>Soğuk ve karanlık</dt><dd>${kademe(k[1], true)}</dd></dl><p class="soluk">Çubuklar <span class="roz">Oyun</span> kuralıdır.</p><div class="dg"><button data-is="kapat">Kapat</button></div>`;
}
const KIR = { o2: ["Oksijen", "kg/gün"], su: ["Su", "kg/gün"], gida: ["Gıda", "kg/gün"], uretim: ["Güç üretimi", "kW"], yuk: ["Güç ihtiyacı", "kW"] };
/** Göstergeye tıklayınca açılan üretim ve tüketim dökümü. */
function kirilim(k) {
  const a = C.akis(oyun), [ad, b] = KIR[k], top = new Map(); for (const [n, m] of a.pay[k]) top.set(n, (top.get(n) ?? 0) + m);
  const l = [...top].sort((x, y) => y[1] - x[1]), t = l.reduce((n, [, m]) => n + m, 0), stok = b !== "kW", yaz = (m) => (stok ? fark(m) : say(m, 1));
  pencere(`<h2>${ad}</h2><p>Şu anki hız, ${stok ? "günde kilogram" : "kilovat"} olarak.${stok ? ` Depoda ${say(oyun.stok[k])} kg var, en çok ${say(a.depo[k])} kg sığar.` : ""}</p>${l.length ? `<dl>${l.map(([n, m]) => `<dt>${n}</dt><dd class="${stok ? (m < 0 ? "eksi" : "arti") : ""}">${yaz(m)}</dd>`).join("")}<dt><strong>Toplam</strong></dt><dd>${yaz(t)} ${b}</dd></dl>` : "<p>Henüz çalışan bir yapı yok.</p>"}<p>${stok ? '<span class="roz nasa">NASA</span> kişi başı tüketim. ' : ""}<span class="roz">Oyun</span> yapıların değerleri.</p><div class="sat"><button class="ana" data-kapa autofocus>Kapat</button></div>`);
}
/** Takvimdeki olayın hangi yapıları etkileyeceği. */
function olayBilgi(id) {
  const ad = (l) => (l.length ? [...new Set(l.map((b) => T[b.tip].ad))].join(", ") : "Şu an yok"), hz = oyun.binalar.filter((b) => b.durum === "hazir"), son = '<div class="sat"><button class="ana" data-kapa autofocus>Kapat</button></div>';
  if (id === "gece") return pencere(`<h2>Uzun gece, ${B.olay.geceBasla}. günden sona</h2><p>Güneş paneli normalin %${B.olay.geceCarpani * 100} kadarını üretir. Bitki kabuktan ışık alamaz, kabuğun ısı kaybı iki katına çıkar. <span class="roz">Oyun</span></p><h3>Etkilenecek yapıların</h3><p>${ad(hz.filter((b) => T[b.tip].gunes || b.tip === "bitki"))}</p><h3>Güç yetmezse önce beslenenler</h3><p>${ad(hz.filter((b) => T[b.tip].kritik))}</p><h3>Hazırlık</h3><p>Enerji deposunu doldur, kabuğu kapat.</p>${son}`);
  const kes = B.olay.hatKesintisi;
  pencere(`<h2>Güneş patlaması, ${B.olay.patlama}. gün</h2><p>Çalışan bir güvenli hacim yoksa moral ${B.olay.patlamaMoral} düşer. Kapalı kabuk ve regolit örtü bu kaybı azaltır, açık kabuk artırır.${kes ? " O gün en çok yapıyı besleyen koridor kapanır, ertesi gün açılır." : ""} <span class="roz">Oyun</span></p><h3>Korunmayan yaşam yapıların</h3><p>${ad(hz.filter((b) => T[b.tip].yasam && !b.ortulu && oyun.kabuk[KABUK.parca(b.x, b.y)] !== "kapali"))}</p>${kes ? `<h3>Tek koridora bağlı yapıların</h3><p>${ad(hz.filter((b) => T[b.tip].basincli && b.tip !== "koridor" && hatSayisi(T, hz, b) === 1))}</p><h3>Hazırlık</h3><p>Güvenli hacmi ve yaşam desteğini ikinci bir koridora ya da hava kilidine değdir.</p>` : ""}${son}`);
}
for (const olay of ["click", "keydown"]) $("ust").addEventListener(olay, (e) => { const k = e.target.closest("[data-kir]")?.dataset.kir; if (k && (olay === "click" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); kirilim(k); } });
$("takvim").onclick = (e) => { const o = e.target.closest("[data-olay]")?.dataset.olay; if (o) olayBilgi(o); };

// ---------- mini harita
function miniCiz() {
  $("mini").hidden = ayar.mini === false; if ($("mini").hidden) return; const c = $("miniC").getContext("2d"), k = 18, a = C.akis(oyun), RENK = { sirt: "#d8cdb6", yamac: "#c3b79f", taban: "#6f6a66" };
  for (let y = 0; y < HARITA.h; y++) for (let x = 0; x < HARITA.w; x++) { c.fillStyle = HARITA.dik(x, y) ? "#b8584a" : RENK[HARITA.bolge(y)]; c.fillRect(x * k, y * k, k, k); }
  const kes = C.kesikHat(oyun), ag = C.ag(oyun);
  for (const b of oyun.binalar) { const [w, h] = boyut(T[b.tip], b.yon), r = [b.x * k + 2, b.y * k + 2, w * k - 4, h * k - 4]; if (b.is) { c.strokeStyle = "#1c1a17"; c.lineWidth = 2.5; c.setLineDash([6, 5]); c.strokeRect(...r); c.setLineDash([]); continue; } c.fillStyle = b.id === kes || !bagli(T, ag, b) || (T[b.tip].guc && !(a.calisan[b.id] > 0)) ? "#9d978b" : "#1c1a17"; c.fillRect(...r); if (b.id === ui.id) { c.strokeStyle = "#7f9bff"; c.lineWidth = 4; c.strokeRect(...r); } }
  const t = S.kon.target, x = (t.x - X0) / K * k, y = (t.z - Z0) / K * k; c.strokeStyle = "#22388f"; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 14, 0, 6.3); c.stroke(); miniCiz.son = t.x + t.z * 1000;
}
$("miniC").onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); S.odakla(X0 + (e.clientX - r.left) / r.width * HARITA.w * K, Z0 + (e.clientY - r.top) / r.height * HARITA.h * K, 60); };
let miniT = 0; S.her.push((dt) => { if (ui.ekran !== "oyun" || (miniT += dt) < 0.2) return; miniT = 0; if (Math.abs(S.kon.target.x + S.kon.target.z * 1000 - (miniCiz.son ?? 0)) > 0.3) miniCiz(); });
function sagCiz(a) {
  const e = $("sag"), b = secilen(); e.hidden = !(b || ui.tip || ui.bolge); if (e.hidden) return;
  if (!b && !ui.tip) { e.innerHTML = bolgeKarti(ui.bolge); return; }
  if (b) {
    const t = T[b.tip], v = a.calisan[b.id], ey = B.eylem[b.tip];
    const d = b.is ? `${{ kur: "Basılıyor", sok: "Sökülüyor", tasi: "Taşınıyor" }[b.is.tur]}, ${b.is.kalan} saatlik iş kaldı${U.bina.get(b.id)?.sirada ? ", sırada bekliyor" : ""}` : C.kesikHat(oyun) === b.id ? "Bugün kapalı: güneş patlaması bu koridoru kesti, yarın açılır" : !bagli(T, C.ag(oyun), b) ? (HARITA.bolge(b.y) === "taban" ? "Çalışmıyor: röle kulesi ve menzil genişletici gerekli" : "Çalışmıyor: bitmiş bir koridora ya da hava kilidine değmiyor") : v > 0 ? (t.guc || t.uretir ? `Çalışıyor, verim %${say(v * 100)}` : "Hazır") : "Çalışmıyor: güç yok";
    const ur = Object.entries(t.uretir ?? {}).map(([k, m]) => `<dt>${{ guc: "Güç üretimi", o2: "Oksijen", su: "Su", gida: "Gıda", bilim: "Bilim" }[k]}</dt><dd>${m} ${k === "guc" ? "kW" : k === "bilim" ? "puan/gün" : "kg/gün"}</dd>`).join("") + (t.guc ? `<dt>Güç ihtiyacı</dt><dd>${t.guc} kW</dd>` : "");
    e.innerHTML = `<h2>${t.ad}</h2><p class="${d.startsWith("Çalışmıyor") ? "eksi" : ""}">${d}</p>${b.ortulu ? "<p>Regolit örtülü, patlamada korunur.</p>" : ""}${ur ? `<dl>${ur}</dl>` : ""}${b.is ? "" : baglanti(b)}${ui.tasi ? "<p><strong>Haritada yeni yerine tıkla.</strong></p>" : ""}
      <div class="dg">${b.is ? "" : `${ey ? `<button class="ana" data-is="eylem">${ey.ad}, ${ey.saat} saat</button>` : ""}<button data-is="tasi">${ui.tasi ? "Taşımaktan vazgeç" : "Taşı"}</button><button data-is="don">Döndür</button><button data-is="sok">Sök</button>`}<button data-is="kapat">Kapat</button></div><p class="soluk" style="margin:10px 0 0">Bu sayılar <span class="roz">Oyun</span> kuralıdır.</p>`; return;
  }
  const t = T[ui.tip]; let on = ""; if (ui.kare) { const o = C.onizle(oyun, ui.tip, ...ui.kare, ui.yon); if (o.uygun) on = degisim(o); }
  e.innerHTML = `<h2>${t.ad}</h2><p>Baskı ${t.saat} saat sürer, başlatmak günden ${t.baslatma} saat alır.${t.guc ? ` ${t.guc} kW ister.` : ""}</p><p>${t.basincli ? (ui.tip === "koridor" ? "Üst iç yamaca kur. Basınçlı yapılar buna değince çalışır." : "Üst iç yamaca, bir koridora ya da hava kilidine değecek şekilde kur.") : t.robotik ? "Her bölgeye kurulabilir. Buz karanlık tabanda boldur." : "Kenar sırtına ya da yamaca kurulabilir."}</p>${on ? `<h3>Önce → sonra, günlük</h3><dl>${on}</dl>` : ""}
    <div class="dg">${ui.kare ? '<button class="ana" data-is="kur">Buraya kur</button>' : ""}<button data-is="yon">Döndür</button><button data-is="birak">Vazgeç</button></div>`;
}
function altCiz(a) {
  $("takvim").innerHTML = Array.from({ length: oyun.ayar.sure }, (_, i) => { const g = i + 1, n = g >= B.olay.geceBasla ? "gece" : g === B.olay.patlama ? "patla" : ""; return `<div class="${n} ${g < oyun.gun ? "gecti" : ""} ${g === oyun.gun ? "bugun" : ""}" style="--s:${oyun.saat / 24 * 100}%" title="${g}. gün${n === "gece" ? ", uzun gece" : n ? ", güneş patlaması" : ""}">${g}<small>${g === B.olay.geceBasla ? "Gece" : n === "patla" ? "Patlama" : ""}</small>${g === B.olay.geceBasla || n === "patla" ? `<button data-olay="${n}" aria-label="${n === "gece" ? "Uzun gece" : "Güneş patlaması"}: etkilenecek yapılar"></button>` : ""}</div>`; }).join("");
  $("durum").textContent = `Mürettebat ${B.kisi} · Gün ${oyun.gun} / ${oyun.ayar.sure}`; let m = ui.mesaj;
  if (!m) {
    const u = C.uyarilar(oyun).map((o) => o.kalanGun ? `${o.ad} ${o.kalanGun} gün sonra` : o.id === "patlama" ? (C.calisiyor(oyun, "guvenli_hacim", a) ? "Güneş patlaması bugün, mürettebat güvenli hacimde" : "Güneş patlaması bugün, güvenli hacim hazır değil") : "Uzun gece başladı, güneş paneli %20 üretiyor");
    if (a.guc.karsilanma < 0.99) u.push(`Güç yetmiyor, ihtiyacın %${say(a.guc.karsilanma * 100)} kadarı karşılanıyor`);
    const n = oyun.binalar.filter((b) => b.is).length, kp = C.kapasite(oyun, a); u.push(n ? `${Math.min(n, kp)} baskı sürüyor${n > kp ? `, ${n - kp} sırada` : ""}` : "Süren baskı yok"); m = u.join(". ") + ".";
  }
  $("mesaj").textContent = m; $("mesaj").className = ui.kotu ? "kotu" : ""; const bitti = oyun.sonuc !== "suruyor";
  $("bitir").textContent = bitti ? "Sonucu gör" : "Günü bitir"; $("ikmal").disabled = bitti; $("geri").disabled = !gecmis.length; $("ikmal").textContent = `İkmal iste (${B.ikmal.enCok - oyun.ikmal.istenen})`;
}

// ---------- sahne eşitleme
function boya() { // kurulabilir kareler yeşil, bağlantısız kalacaklar sarı, dik kareler kırmızı
  const tip = elde(), u = S.arazi.u, kes = oyun.kesif ?? []; u.uIzgara.value = tip ? 1 : ui.panel === "kabuk" ? 0.45 : kes.length ? 0.4 : 0;
  if (!tip) return S.arazi.boya((x, y) => { const n = Math.min(4, Math.floor(x / 6)); if (y < 12 || !kes.includes(n)) return [0, 0, 0, 0]; return { zengin: [60, 150, 255, 255], riskli: [255, 40, 20, 220], normal: [90, 90, 90, 120] }[sektorTuru(oyun, n)]; });
  const kalan = kalanlar(), R = new Uint8Array(HARITA.w * HARITA.h), [w, h] = boyut(T[tip], ui.yon);
  for (let y = 0; y < HARITA.h; y++) for (let x = 0; x < HARITA.w; x++) { if (!yerUygun(T, kalan, tip, x, y, ui.yon).uygun) continue; const d = baglanir(kalan, { id: -1, tip, x, y, yon: ui.yon, durum: "hazir" }) ? 2 : 1; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const q = (y + j) * HARITA.w + x + i; R[q] = Math.max(R[q], d); } }
  S.arazi.boya((x, y) => { const d = R[y * HARITA.w + x]; return d === 2 ? [30, 190, 80, 255] : d === 1 ? [200, 150, 20, 170] : HARITA.dik(x, y) ? [200, 25, 15, 200] : [0, 0, 0, 0]; });
}
function cerceve(tip, x, y, yon, renk) { const [w, h] = boyut(T[tip], yon), [cx, cz] = merkez(x, y, w, h), u = S.arazi.u; u.uSec.value.set(cx, cz, w * K / 2, h * K / 2); u.uSecR.value.set(renk); }
function hayalet() {
  const tip = elde(); if (!tip || !ui.kare) { S.arazi.u.uSec.value.set(0, 0, 0, 0); return U.hayalet(null); }
  const [x, y] = ui.kare, kalan = kalanlar(), u = yerUygun(T, kalan, tip, x, y, ui.yon), bag = u.uygun && baglanir(kalan, { id: -1, tip, x, y, yon: ui.yon, durum: "hazir" });
  U.hayalet(tip, x, y, ui.yon, !u.uygun ? "kotu" : bag ? "iyi" : "sari"); cerceve(tip, x, y, ui.yon, !u.uygun ? 0xff3322 : bag ? 0x33dd77 : 0xffb020);
  ui.mesaj = !u.uygun ? u.neden : bag ? "Buraya kurulabilir" : HARITA.bolge(y) === "taban" ? "Kurulabilir, çalışması için röle kulesi ve menzil genişletici gerekir" : "Kurulabilir, çalışması için bir koridora ya da hava kilidine değmeli"; ui.kotu = !u.uygun;
  const saat = T[tip].baslatma; if (u.uygun && C.kalanSaat(oyun) < saat) Object.assign(ui, { mesaj: `Başlatmak ${saat} saat ister, bugün ${C.kalanSaat(oyun)} saat kaldı. Günü bitir ya da daha kısa bir iş seç.`, kotu: true });
  altCiz(C.akis(oyun));
}
function etiketler() {
  const e = $("etiketler"), l = [], hatlar = ui.ekran === "oyun" ? ((a) => ({ k: C.kesikHat(oyun), v: a.calisan, kisit: a.guc.karsilanma < 0.99 }))(C.akis(oyun)) : {}; if (ui.ekran === "oyun") for (const b of oyun.binalar) { const o = U.bina.get(b.id); if (!o?.g.visible) continue; if (b.is) l.push(o.sirada ? [o, "bekle", "Sırada"] : [o, "ins", `${b.is.kalan} sa`]); else if (b.id === hatlar.k) l.push([o, "kotu", "Bugün kapalı"]); else if (o.durum === "gri") l.push([o, "kotu", hatlar.k !== undefined && bagli(T, oyun.binalar, b) ? "Hat kesik" : "Bağlı değil"]); else if (o.durum === "sonuk") l.push([o, "kotu", "Güç yok"]); else if (!hatlar.kisit && hatlar.v[b.id] < 0.95 && b.id !== ui.id) l.push([o, "dus", `Verim %${say(hatlar.v[b.id] * 100)}`]); else if (b.id === ui.id) l.push([o, "", T[b.tip].ad]); }
  e.innerHTML = l.map(([, s, y]) => `<span class="${s}">${y}</span>`).join(""); e.liste = l.map(([o], i) => [o, e.children[i]]); etiketYer();
}
const _v = new THREE.Vector3();
function etiketYer() { const w = $("sahne").clientWidth, h = $("sahne").clientHeight; for (const [o, d] of $("etiketler").liste ?? []) { _v.set(o.y.cx, o.y.y + Math.min(o.H, 6) + 0.6, o.y.cz).project(S.kam); const g = _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05; d.style.visibility = g ? "" : "hidden"; if (g) d.style.transform = `translate(${((_v.x + 1) / 2 * w).toFixed(1)}px,${((1 - _v.y) / 2 * h).toFixed(1)}px) translate(-50%,-100%)`; } }
S.her.push(etiketYer);
function ortam(s) { S.gunesKonum(s.gun - 1 + s.saat / 24); S.geceHedef = s.gun >= B.olay.geceBasla ? 1 : 0; const p = s.gun === B.olay.patlama && s.sonuc === "suruyor"; U.par.visible = p; document.body.classList.toggle("patlama", p); }
function ciz() {
  if (ui.ekran !== "oyun") return; const a = C.akis(oyun), b = secilen(); if (ui.id && !b) ui.id = null;
  gostergeler(a, C.basari(oyun)); solCiz(); sagCiz(a); U.esitle({ ...oyun, hat: C.ag(oyun) }, a, C.kapasite(oyun, a)); ortam(oyun); boya(); hayalet(); if (b && !ui.tasi) cerceve(b.tip, b.x, b.y, b.yon, 0x6f8dff); altCiz(a); etiketler(); miniCiz();
}

// ---------- fare ve klavye
const atis = new THREE.Raycaster(), nk = new THREE.Vector2(), tv = S.r.domElement; let bas = null;
const isinla = (e) => { const r = tv.getBoundingClientRect(); nk.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); atis.setFromCamera(nk, S.kam); return atis.ray; };
const hedefKare = (e) => { const k = S.arazi.kare(isinla(e)), tip = elde(); if (!k || !tip) return k; const [w, h] = boyut(T[tip], ui.yon); return [Math.max(0, Math.min(HARITA.w - w, k[0] - ((w - 1) >> 1))), Math.max(0, Math.min(HARITA.h - h, k[1] - ((h - 1) >> 1)))]; };
tv.addEventListener("pointermove", (e) => {
  if (ui.ekran !== "oyun" || e.pointerType === "touch" || e.buttons) return; if (!elde()) { tv.style.cursor = U.bul(isinla(e)) ? "pointer" : ""; return; }
  if (ui.oneri && !ui.oynadi) { ui.oynadi = [e.clientX, e.clientY]; return; } if (ui.oneri && Math.hypot(e.clientX - ui.oynadi[0], e.clientY - ui.oynadi[1]) < 60) return; // önerilen yer hemen kaçmasın
  const k = hedefKare(e); if (k && String(k) !== String(ui.kare)) { ui.kare = k; ui.oneri = null; hayalet(); if (ui.tip) sagCiz(C.akis(oyun)); }
});
tv.addEventListener("pointerdown", (e) => { bas = [e.clientX, e.clientY, e.button]; S.uc = null; });
tv.addEventListener("pointerup", (e) => {
  const b = bas; bas = null; if (!b || ui.ekran !== "oyun" || b[2] !== 0 || Math.hypot(e.clientX - b[0], e.clientY - b[1]) > 6) return;
  if (elde()) { const k = ui.oneri ? ui.kare : hedefKare(e); if (!k) return; const ilk = e.pointerType === "touch" && String(k) !== String(ui.kare); ui.kare = k; if (ilk) { hayalet(); return sagCiz(C.akis(oyun)); } return void kurKare(); }
  if (ui.panel === "kabuk") { const k = S.arazi.kare(isinla(e)), p = k ? KABUK.parca(...k) : -1; if (p >= 0) return kabukTik(p); }
  const id = U.bul(isinla(e)), zem = id || ui.id || ui.bolge ? null : S.arazi.kare(isinla(e)); Object.assign(ui, { id, mesaj: "", kotu: false, bolge: zem && HARITA.bolge(zem[1]) }); if ((id || ui.bolge) && DAR()) ui.panel = null; ciz();
});
function kurKare() {
  if (!ui.kare) return;
  const [x, y] = ui.kare; if (ui.tasi) { const s = C.tasi(oyun, ui.id, x, y, ui.yon); if (s.tamam) Object.assign(ui, { tasi: false, kare: null }); return gonder(s, "Taşınıyor"); }
  const t = ui.tip, s = C.yerlestir(oyun, t, x, y, ui.yon), onerili = ui.oneri; if (s.tamam) { ui.kare = null; ui.oneri = null; if (onerili || T[t].adet < 2 || s.durum.binalar.filter((b) => b.tip === t).length >= T[t].adet) ui.tip = null; if (onerili && DAR()) ui.panel = "yapi"; }
  return gonder(s, ui.tip ? `${T[t].ad} baskıya alındı, bir tane daha kurabilirsin` : `${T[t].ad} baskıya alındı`);
}
function oner(tip) {
  const y = yerBul(C, oyun, tip); birak(); if (!y) { Object.assign(ui, { mesaj: `${T[tip].ad} için bağlı boş yer yok. Önce bir koridor ekle.`, kotu: true }); return ciz(); }
  Object.assign(ui, { tip, kare: y, oneri: tip, oynadi: null }); if (DAR()) ui.panel = null; const [w, h] = boyut(T[tip], 0), [cx, cz] = merkez(...y, w, h); const dar = innerWidth <= 560; S.odakla(cx, cz + (DAR() ? 9 : 0), (w > 3 ? 66 : 50) * (dar ? 1.7 : 1)); ciz();
}
function kabukTik(p) { const k = oyun.kabuk[p], n = KADEME[(KADEME.indexOf(k) + 1) % 3]; return k ? gonder(C.kabukAyarla(oyun, p, n), `Parça ${p + 1}: ${B.kabuk.kademe[n].ad.toLowerCase()}`) : gonder(C.kabukAc(oyun, p), "Kabuk parçası kuruldu"); }

$("sekme").onclick = (e) => { const i = { sYapi: "yapi", sKabuk: "kabuk", sEkip: "ekip", sKatman: "katman" }[e.target.closest("button")?.id]; if (!i) return; birak(); ui.panel = ui.panel === i ? null : i; Object.assign(ui, { mesaj: "", kotu: false }); ciz(); };
$("sol").onclick = (e) => {
  const d = e.target.closest("button")?.dataset; if (!d) return;
  if (d.tum !== undefined) { ui.tum = !(ui.tum ?? asama(C, oyun).no > 2); solCiz(); } else if (d.tip) sec(d.tip); else if (d.oneri) oner(d.oneri); else if (d.ipucu) { const k = oneriler(C, oyun).isler.find((i) => i.id === d.ipucu); if (k) { birak(); gonder(k.yap(oyun), k.id === "ikmal" ? "İkmal aracı yarın sabah inecek" : k.id === "ekip" ? "Ekipler görev başında, Ekipler sekmesinden değiştirebilirsin" : `${k.ad}: yapıldı`); } } else if (d.kabuk) kabukTik(+d.kabuk); else if (d.kam) kamera(d.kam);
  else if (d.hepsi) { let s = oyun; for (const p of Object.keys(s.kabuk)) { const r = C.kabukAyarla(s, p, d.hepsi); if (!r.tamam) return void gonder(r); s = r.durum; } gonder({ tamam: true, durum: s }, `Bütün kabuk: ${B.kabuk.kademe[d.hepsi].ad.toLowerCase()}`); }
  else if (d.ekip) { gonder(C.ekipAta(oyun, d.ekip, oyun.ekip?.[d.ekip] === d.gorev ? null : d.gorev)); document.querySelector(`[data-ekip=${d.ekip}][data-gorev=${d.gorev}]`)?.focus(); }
};
$("sol").onchange = (e) => { const k = e.target.dataset.kat; if (!k) return; if (k === "mini") { ayar.mini = e.target.checked; sakla(AYAR, ayar); } else if (k === "kabuk") U.kabukGoster = e.target.checked; else U.katman[k] = e.target.checked; ciz(); };
$("sag").onclick = (e) => {
  const i = e.target.closest("[data-is]")?.dataset.is; if (!i) return;
  if (i === "kur") return void kurKare(); if (i === "eylem") return void gonder(C.eylem(oyun, ui.id), "Yapıldı"); if (i === "sok") return void gonder(C.sok(oyun, ui.id), "Sökülüyor"); if (i === "don") return void gonder(C.dondur(oyun, ui.id));
  if (i === "tasi") Object.assign(ui, { tasi: !ui.tasi, yon: secilen().yon, kare: null }); if (i === "yon") ui.yon = ui.yon ? 0 : 90; if (i === "birak" || i === "kapat") { birak(); if (DAR()) ui.panel = "yapi"; } ui.mesaj = ""; ui.kotu = false; ciz();
};
document.addEventListener("keydown", (e) => {
  if ($("pen").open || /INPUT|SELECT/.test(e.target.tagName)) return;
  if (ui.ekran === "galeri") { if (e.key === "ArrowRight") goster(galI + 1); if (e.key === "ArrowLeft") goster(galI - 1); if (e.key === "Escape") galeriKapa(); return; }
  if (ui.ekran === "hikaye") { if (e.key === "ArrowRight") $("aIleri").click(); if (e.key === "ArrowLeft" && hikI) hikaye(hikI - 1); if (e.key === "Escape") yeni(); return; }
  if (ui.ekran !== "oyun") return;
  if (e.key === "Escape") { if (S.uc) S.uc.z = 1; birak(); ui.mesaj = ""; ui.kotu = false; ciz(); }
  if (e.key.toLowerCase() === "r" && elde()) { ui.yon = ui.yon ? 0 : 90; ciz(); }
  const y = { w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!y) return;
  const f = new THREE.Vector3().subVectors(S.kon.target, S.kam.position).setY(0).normalize(), m = new THREE.Vector3(f.x * y[1] - f.z * y[0], 0, f.z * y[1] + f.x * y[0]).multiplyScalar(4); S.kam.position.add(m); S.kon.target.add(m);
});

// ---------- gün akışı
const pencere = (h) => { $("penI").innerHTML = h; for (const b of $("penI").querySelectorAll("[data-kapa]")) b.onclick = () => $("pen").close(); if (!$("pen").open) $("pen").showModal(); $("pen").scrollTop = 0; };
const ozetKutu = () => `<label class="sec"><input type="checkbox" id="ozetAc" ${ayar.ozet ? "checked" : ""}>Her gün sonunda özet göster</label>`, ozetBagla = () => { $("ozetAc").onchange = (e) => { ayar.ozet = e.target.checked; sakla(AYAR, ayar); }; };
$("pen").addEventListener("click", (e) => { if (e.target === $("pen")) $("pen").close(); });
/** Günün ilk durumu: işler günün saatinden düştüğü için özet, düğmeye basılan anla değil gün başıyla karşılaştırılır. */
function gunBasi() { let b = oyun; for (let i = gecmis.length - 1; i >= 0 && gecmis[i].gun === oyun.gun && gecmis[i].saat <= b.saat; i--) b = gecmis[i]; return b; }
function bitir() {
  if (oyun.sonuc !== "suruyor") return sonuc(); const g = oyun.gun, once = gunBasi(); birak(); if (!gonder(C.gunuBitir(oyun), `${g}. gün bitti`)) return; kamera("genel"); if (oyun.sonuc !== "suruyor") return sonuc(); if (!ayar.ozet) return;
  const a = C.akis(oyun), p = C.basari(oyun).toplam, p0 = C.basari(once).toplam, KA = { o2: "Oksijen", su: "Su", gida: "Gıda" };
  const satir = (ad, deger, f) => `<div><span>${ad}</span><strong>${deger}</strong><span class="${f < -0.5 ? "eksi" : "arti"}">${Math.abs(f) < 0.5 ? "±0" : fark(f, 0)}</span></div>`;
  const yeniler = yapilar.filter((t) => t.gun === oyun.gun).map((t) => t.ad), biten = oyun.binalar.filter((b) => b.durum === "hazir" && !once.binalar.some((o) => o.id === b.id && !o.is)).length, az = Object.keys(KA).filter((k) => a.net[k] < 0 && oyun.stok[k] / -a.net[k] < 2.5).map((k) => KA[k]);
  const uy = C.uyarilar(oyun).map((o) => (o.kalanGun ? `${o.ad} ${o.kalanGun} gün sonra.` : `${o.ad} bugün.`)).join(" ");
  pencere(`<h2>${g}. gün bitti</h2><p>${biten ? `${biten} yapı tamamlandı.` : "Tamamlanan yapı yok."} ${uy}</p>${az.length ? `<p class="eksi"><strong>${az.join(" ve ")} 2,5 günden kısa sürede bitecek.</strong> Üretimi artır ya da ikmal iste.</p>` : ""}
    <div class="ozet">${Object.keys(KA).map((k) => satir(KA[k], say(oyun.stok[k]) + " kg", oyun.stok[k] - once.stok[k])).join("")}${satir("Moral", say(oyun.moral), oyun.moral - once.moral)}${satir("Başarı", "%" + say(p), p - p0)}</div>
    <p>Kişi başı tüketim <span class="roz nasa">NASA</span> kütle dengesinden gelir. Üretim, moral ve başarı <span class="roz">Oyun</span> kuralıdır.</p>${yeniler.length ? `<h3>Bugün açılanlar</h3><p>${yeniler.join(", ")}</p>` : ""}${ozetKutu()}<div class="sat"><button class="ana" data-kapa autofocus>${oyun.gun}. güne geç</button></div>`); ozetBagla();
}
function sonuc() {
  const r = C.rapor(oyun), b = r.basari, P = [["Yaşam desteği", b.yasam, B.puan.yasam], ["Zorunlu yapılar", b.tamam, B.puan.tamam], ["Yatak kapasitesi", b.kapasite, B.puan.kapasite], ["Enerji dengesi", b.enerji, B.puan.enerji], ["Az ikmal", b.ikmal, B.puan.ikmal], ["Ek yapılar", b.ust, yapilar.filter((t) => t.sinif === "ust").length]];
  pencere(`<h2>${oyun.sonuc === "kazandi" ? "Üs ayakta kaldı" : "Üs ayakta kalamadı"}</h2><p>${oyun.bitisNedeni}. Başarı %${say(b.toplam)}, zorunlu 24'ten ${r.tamamlanan} tamam. <span class="roz">Oyun</span></p>${P.map(([ad, d, u]) => bar(ad, d, u, `${say(d, 1)} / ${u}`, false, "basari")).join("")}
    ${r.eksikler.length ? `<h3>Eksik kalanlar</h3><dl>${r.eksikler.map((q) => `<dt>${q.ad}</dt><dd class="eksi">−${say(q.kayip, 1)}</dd>`).join("")}</dl>` : ""}<div class="sat"><button class="ana" id="pYeni">Yeniden oyna</button><button data-kapa>Üssü gez</button><button id="pGeri" ${gecmis.length ? "" : "disabled"}>Son günü geri al</button></div>`);
  $("pYeni").onclick = () => { $("pen").close(); yeni(); }; $("pGeri").onclick = () => { $("pen").close(); geri(); };
}
function geri() { if (!gecmis.length) return; oyun = gecmis.pop(); sakla(KAYIT, oyun); birak(); Object.assign(ui, { mesaj: "Geri alındı", kotu: false }); ciz(); }
$("bitir").onclick = bitir; $("geri").onclick = geri; $("ikmal").onclick = () => gonder(C.ikmalIste(oyun), "İkmal aracı yarın sabah inecek"); $("menuAc").onclick = () => menu();
const KAM = { genel: [[-26, 62, 104], [-26, 0, -9]], tepe: [[0, 125, 30], [0, 0, 1]], yakin: [[-52, 19, 30], [-32, 5, -6]] }, kamera = (k, s = 1.4) => { const [p, t] = KAM[k], f = Math.max(1, 1.25 / S.kam.aspect); S.kamera(p.map((v, i) => t[i] + (v - t[i]) * Math.min(f, 1.7)), t, s); };

// ---------- menü ve oyuna giriş
function menu() { // arkada bitmiş bir üs döner
  ui.ekran = "menu"; document.body.className = ""; $("hud").hidden = $("galeri").hidden = true; $("menu").hidden = false; U.katman = {}; U.kabukGoster = true; U.hayalet(null); S.arazi.u.uIzgara.value = 0; S.arazi.u.uSec.value.set(0, 0, 0, 0); U.temizle();
  const v = { ...vitrin, ilk: true }; U.esitle(v, C.akis(v)); etiketler(); S.gunesKonum(1.4); S.geceHedef = 0; U.par.visible = false; $("mDevam").hidden = !oyun; $("mYeni").className = oyun ? "" : "ana"; S.kon.enabled = false; S.uc = null;
}
const DURGUN = matchMedia("(prefers-reduced-motion:reduce)").matches;
S.her.push((dt) => {
  if (ui.ekran === "menu") { if (!DURGUN) ui.don += dt * 0.05; const a = Math.sin(ui.don) * 0.4 - 0.2, m = DAR() ? 0 : -13; S.kam.position.set(-24 + Math.sin(a) * 56, 21, Math.cos(a) * 56 - 6); S.kon.target.set(-24 + m, 7, -8); }
  if (ui.ekran === "galeri" && galG && !galTut && !DURGUN) { galG.rotation.y += dt * 0.35; S.golge(); }
});
function basla(yeniMi) {
  Object.assign(ui, { ekran: "oyun", panel: DAR() && !yeniMi ? null : "yapi" }); $("menu").hidden = true; $("hud").hidden = false; S.kon.enabled = true; birak(); U.temizle(); U.esitle({ ...oyun, ilk: true }, C.akis(oyun));
  Object.assign(ui, { mesaj: yeniMi ? "İlk iş bir koridor. Sıradaki işlerden birine tıkla, yeri haritada görünsün." : "", kotu: false }); if (yeniMi && !DURGUN) { S.kamera([-150, 42, 120], [-30, 6, -20]); kamera("genel", 5); } else kamera("genel", 0); ciz();
}
function yeni() { if (oyun) gecmis.push(oyun); oyun = C.yeniOyun({ tohum: Math.floor(Math.random() * 20) }); ui.tum = null; sakla(KAYIT, oyun); $("anlati").hidden = true; mek?.kapat(); mis?.kapat(); U.g.visible = true; basla(true); }

// ---------- giriş hikâyesi (K-004 "Uzun gece öncesi"); kayıtlı oyun ancak "Başla" ya da "Geç" ile değişir
const BAS = C.yeniOyun({ tohum: 0 }), O2GUN = Math.floor(BAS.stok.o2 / -C.akis(BAS).net.o2);
const HIKAYE = [
  { b: "Mekiğimiz parçalandı", y: "Ay'ın güney kutbuna inerken gövde dağıldı. Parçalarla birlikte Shackleton kraterinin içine düştük.", mekik: "ucus", kam: [[-62, 15, 40], [-2, 24, -34]], son: [[-58, 14, 38], [-10, 19, -30]] },
  { b: "16 kişi kurtulduk", y: `Kraterin iç yamacındayız. Enkazdan ${say(BAS.stok.o2)} kg oksijen, ${say(BAS.stok.su)} kg su ve ${say(BAS.stok.gida)} kg gıda çıktı. Oksijen ancak ${O2GUN} gün yeter.`, mekik: "enkaz", gunes: -7, yer: true, kam: [[-52, 2.6, -10.5], [-41, -0.7, -4]], son: [[-49.5, 2.1, -9.5], [-41, -0.5, -4]] },
  { b: "Güneş sırtta alçalıyor", y: "Işık yukarıda, kraterin sırtında kaldı. 7. gün uzun karanlık başlıyor. O gün gelmeden enerji deposu, sığınak ve yaşam desteği hazır olmalı.", mekik: "enkaz", gece: 1, kam: [[-70, 16, 40], [-18, -3, 0]], son: [[-58, 12, 30], [-17, -2, 0]] },
  { b: "Miselyum çekirdeği sağlam", y: "Üssü bu çekirdekten büyüteceğiz. Dış kütleyi Ay toprağından, yani regolitten basacağız. Örgüyü ve bağlantıları miselyum kuracak.", mekik: "enkaz", mis: true, gece: 0.3, gunes: 3.4, yer: true, kam: [[-56, 7, 17.5], [-41.5, -2.6, 6]], son: [[-52, 5.6, 19.5], [-40.5, -2.3, 6]] },
  { b: "10 günde bir üs kur", y: "Yeni evimiz bu kraterin içi. Koridorlar üssü birbirine bağlar, bağlanmayan yapı çalışmaz. İlk koridoru sen kur.", us: true, kam: [[-54, 15, 36], [-26, 5, -8]], son: [[-20, 17, 38], [-6, 5, -10]] },
];
let hikI = 0, mek = null, mis = null; S.her.push((dt) => { mek?.adim(dt); mis?.adim(dt); });
function hikaye(i = 0) {
  const h = HIKAYE[hikI = i], ilk = ui.ekran !== "hikaye"; ui.ekran = "hikaye"; $("menu").hidden = true; $("anlati").hidden = false; S.kon.enabled = false;
  if (ilk || !!HIKAYE[i].us !== !!ui.hikUs) { ui.hikUs = h.us; const v = h.us ? vitrin : C.yeniOyun({ tohum: 0 }); U.temizle(); U.esitle({ ...v, ilk: true }, C.akis(v)); etiketler(); }
  if (h.mekik) { mek ??= new Mekik(S); if (h.mekik === "ucus") mek.ucus(DURGUN ? 4.2 : 0); else mek.enkaz(); } else mek?.kapat(); if (h.mis) { mis ??= new Miselyum(S, U.t.acik); mis.ac(DURGUN ? 9 : 0); } else mis?.kapat(); U.g.visible = h.mekik !== "ucus";
  S.gunesKonum(h.gunes ?? (h.us ? 1.4 : 0)); S.geceHedef = h.gece ?? 0; const f = Math.min(1.5, Math.max(1, 1.1 / S.kam.aspect)), kot = h.yer ? S.arazi.kot(-39.5, -4) : 0, uz = ([p, t]) => [p.map((v, n) => t[n] + (v - t[n]) * (h.yer && !h.mis ? 1 : f) + (n === 1 ? kot : 0)), [t[0], t[1] + kot, t[2]]];
  S.kamera(...uz(DURGUN ? h.son : h.kam)); if (!DURGUN) S.kamera(...uz(h.son), 9);
  $("aNo").textContent = `${i + 1} / ${HIKAYE.length}`; $("aB").textContent = h.b; $("aY").textContent = h.y; $("aGeri").hidden = !i; $("aGec").hidden = i === HIKAYE.length - 1; $("aIleri").textContent = i < HIKAYE.length - 1 ? "Devam" : "Başla"; $("aIleri").focus({ preventScroll: true });
}
$("aIleri").onclick = () => (hikI < HIKAYE.length - 1 ? hikaye(hikI + 1) : yeni()); $("aGeri").onclick = () => hikaye(hikI - 1); $("aGec").onclick = yeni;
$("mYeni").onclick = () => hikaye(0); $("mDevam").onclick = () => basla(false);

// ---------- model galerisi
let galG = null, galI = 0, galTut = false, zemin = null; const GAL = [...yapilar.filter((t) => t.id !== "yedek_kilit").map((t) => ({ ad: t.ad, ...MODEL.yapi[t.id], id: t.id })), ...MODEL.ek];
function galeri() {
  ui.ekran = "galeri"; $("galeri").hidden = false; $("menu").hidden = true; U.g.visible = S.arazi.ag.visible = false; S.kon.enabled = true; zemin ??= new THREE.Mesh(new THREE.CylinderGeometry(1, 1.03, 0.5, 96).translate(0, -0.27, 0), new THREE.MeshStandardMaterial({ color: 0x4d4843, roughness: 0.95 })); zemin.receiveShadow = true; S.s.add(zemin); S.gunesKonum(2.6);
  $("gL").innerHTML = GAL.map((m, i) => `<button data-i="${i}">${m.ad}</button>`).join(""); goster(galI);
}
function goster(i) {
  galI = (i + GAL.length) % GAL.length; const m = GAL[galI]; if (galG) S.s.remove(galG); galG = kur(m.dosya, U.t.acik); if (m.id === "gunes") for (const x of [-2, 2]) for (const z of [-2, 2]) { const p = kur("gunes_panel", U.t.acik); p.position.set(x, 0, z); galG.add(p); } S.s.add(galG);
  const o = new THREE.Box3().setFromObject(galG).getSize(new THREE.Vector3()), R = Math.max(Math.hypot(o.x, o.z) / 2, o.y * 0.6) * 1.02, f = Math.max(1, 1.2 / S.kam.aspect); zemin.scale.set(R * 1.12, Math.max(0.2, R * 0.12), R * 1.12);
  $("gAd").textContent = m.ad; $("gT").textContent = `${m.tasarim ? `Dayandığı tasarım: ${m.tasarim}` : "Eskizi yok, model listesindeki tarife göre kuruldu"}. ${m.tripo ? "Tripo modeli. " : ""}${say(model(m.dosya).ucgen)} üçgen.`;
  $("gE").hidden = !m.onizleme; if (m.onizleme) $("gE").firstElementChild.src = m.onizleme;
  for (const d of $("gL").children) d.setAttribute("aria-pressed", +d.dataset.i === galI); $("gL").scrollLeft = $("gL").children[galI].offsetLeft - $("gL").clientWidth / 2; S.kon.minDistance = R * 1.1; S.kamera([R * 1.5 * f, R * 1.7 * f, R * 3.2 * f], [0, o.y * 0.25, 0]); S.golge();
}
tv.addEventListener("pointerdown", () => (galTut = true)); addEventListener("pointerup", () => (galTut = false)); addEventListener("pointercancel", () => (galTut = false));
function galeriKapa() { S.s.remove(galG, zemin); galG = null; U.g.visible = S.arazi.ag.visible = true; S.kon.minDistance = 14; menu(); }
$("mModel").onclick = galeri; $("gKapa").onclick = galeriKapa; $("gOn").onclick = () => goster(galI - 1); $("gSon").onclick = () => goster(galI + 1); $("gL").onclick = (e) => { const i = e.target.dataset.i; if (i) goster(+i); };

// ---------- ayarlar ve bilgi
const DZ = { ultra: "Ortam gölgesi, parlama, 4K gölge. Güçlü ekran kartı ister.", yuksek: "Parlama ve 4K gölge. Çoğu bilgisayar için.", orta: "2K gölge. Dizüstü ve telefon için.", dusuk: "Düşük çözünürlük, parlama yok. Eski cihazlar için." };
$("mAyar").onclick = function ac() {
  pencere(`<h2>Grafik ayarları</h2>${Object.entries(DUZEY).map(([k, d]) => `<button class="is" data-dz="${k}" aria-pressed="${S.duzey === k}"><span>${d.ad}</span><small></small><small class="n">${DZ[k]}</small></button>`).join("")}<p style="margin-top:10px">Şu an saniyede ${say(S.fps)} kare. Elle seçmezsen oyun, takılma olursa düzeyi kendisi düşürür.</p>${ozetKutu()}<div class="sat"><button class="ana" data-kapa>Kapat</button></div>`); ozetBagla();
  for (const b of $("penI").querySelectorAll("[data-dz]")) b.onclick = () => { ayar.duzey = b.dataset.dz; sakla(AYAR, ayar); S.ayarla(ayar.duzey); ac(); };
};
const L = (y, a) => `<a href="${y}" target="_blank" rel="noopener">${a}</a>`;
$("mBilgi").onclick = () => pencere(`<h2>Bilgi ve kaynaklar</h2><p>Oyundaki her sayı iki türden biridir: <span class="roz nasa">NASA</span> kaynaklı veri ya da takımın <span class="roz">Oyun</span> kuralı.</p><h3>NASA verisi</h3><ul>
  <li>Kişi başı günde 0,89 kg oksijen, 2,79 kg su, 1,76 kg gıda (${L("https://ntrs.nasa.gov/citations/20190027563", "NASA kütle dengesi")}).</li><li>Suyun yaklaşık %98'i geri kazanılır (${L("https://www.nasa.gov/missions/station/iss-research/nasa-achieves-water-recovery-milestone-on-international-space-station/", "NASA ECLSS")}).</li>
  <li>Shackleton krateri 21 km genişliğinde ve 4 km derinliğindedir. Kenarı uzun süre güneş alır, tabanı kalıcı gölgededir (${L("https://science.nasa.gov/svs/visualizing-shackleton-crater/", "NASA SVS")}).</li><li>Apollo 12 inişinin tozu 155 m ötedeki Surveyor 3'ü aşındırdı. İniş terminali bu yüzden yaşam yapılarından uzak durur (${L("https://www.nasa.gov/wp-content/uploads/2017/10/617743main_nasa-usg_lunar_historic_sites_reva-508.pdf", "NASA")}).</li>
  <li>Fisyon reaktörü yaşam alanından 1 km'den uzağa kurulur (${L("https://ntrs.nasa.gov/citations/20220004670", "NTRS")}).</li><li>Ay gecesi yaklaşık 14 Dünya günü sürer, kutuplarda değişir (${L("https://ntrs.nasa.gov/citations/20080034478", "NTRS")}).</li></ul>
  <h3>Oyun kuralı</h3><p>Raporda yan yana yazılan yapılar birbirine değerse verim %10 artar (takımın tasarım raporu, yapı föyleri 01–35). Yapım süreleri, üretim miktarları, moral, komşuluk, kabuk ve ekip etkileri ile başarı puanı takımın kuralıdır. Arazi temsilidir, ölçekli harita değildir. Mekik kazası takımın kurgusudur.</p><h3>Yapım dili</h3><p>Dış kütle basılmış ay regolitidir. Örgü ve bağlantılar miselyum kompozitidir. Modeller takımın Faz 3 eskizlerinden ve model listesinden kuruldu.</p><div class="sat"><button class="ana" data-kapa>Kapat</button></div>`);
let yavas = 0; S.fpsOlay = (f) => { if (ayar.duzey) return; yavas = f < 26 && f > 3 ? yavas + 1 : 0; // 3 altı: pencere arkada, tarayıcı yavaşlatmış
   const s = Object.keys(DUZEY), i = s.indexOf(S.duzey); if (yavas >= 2 && i < 3) { yavas = 0; S.ayarla(s[i + 1]); } };

$("yukle").hidden = true; $("menuD").hidden = false; if (sicak) basla(false); else menu(); S.basla();
window.__luna = { S, U, C, ui, hikaye, get oyun() { return oyun; }, set oyun(s) { oyun = s; }, ciz, basla, menu, yeni, oner, kurKare, bitir, galeri, goster, GAL }; // konsoldan deneme için
