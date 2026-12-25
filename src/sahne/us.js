// Durumdan sahneye: oyun durumundaki yapıları, kabuğu, ekipleri ve iniş aracını 3D olarak kurar. Oyun kuralı bilmez, yalnız gösterir.
import * as THREE from "three";
import { kur, giydir, model } from "./model.js";
import { takim } from "./malzeme.js";
import { K, X0, Z0, merkez } from "./arazi.js";
import { boyut, bagli } from "../sim/yerlesim.js";
import { HARITA } from "../sim/balance.js";

const V = (...a) => new THREE.Vector3(...a);
export class Us {
  constructor(S, T, M) {
    Object.assign(this, { S, T, M, bina: new Map(), kabuk: new Map(), adam: [], kabukGoster: true, katman: {} }); this.g = new THREE.Group(); S.s.add(this.g);
    this.t = { acik: takim(), sonuk: takim({ uAcik: 0 }), gri: takim({ uAcik: 0, uGri: 0.85 }), iyi: takim({ uBoya: new THREE.Vector4(0.1, 0.75, 0.32, 0.55), uAcik: 0.4 }), kotu: takim({ uBoya: new THREE.Vector4(0.95, 0.08, 0.05, 0.7), uAcik: 0 }), sari: takim({ uBoya: new THREE.Vector4(0.95, 0.62, 0.05, 0.5), uAcik: 0 }), kapali: takim({ uOrt: 0.85 }), yari: takim({ uOrt: 0.18 }), ac: takim({ uOrt: 0 }) };
    this.kayalar(); this.akim(); S.her.push((dt) => this.adim(dt));
  }
  /** Yapının model dosyası. Döndürülmüş koridor, iki ana hattı bağlayan enine geçittir (K5). */
  dosya(tip, yon = 0) { const m = this.M.yapi[tip]; return (yon % 180 && m.dik) || m.dosya; }
  kayalar() { // serpme kayalar; dik karelerde sıklaşır. Altıda biri Tripo kayası, üçgeni çok olduğu için az
    let r = 11; const ras = () => (r = (r * 16807) % 2147483647) / 2147483647; this.kaya = [0, 1, 2].map((i) => { const m = model("kaya" + i)?.parca[0]; if (!m) return null; const o = new THREE.InstancedMesh(m.geo, this.t.acik.al(m.mat, m.kay), [130, 260, 390][i]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.g.add(o); return o; }); this.kayaYer = [];
    for (let i = 0; i < 780; i++) { const dik = i < 90, x = dik ? 45 + ras() * 16 : (ras() - 0.5) * 230, z = dik ? -15 + ras() * 31 : -78 + ras() * 135, b = (0.12 + 0.5 * ras() ** 4) * (dik ? 1.7 : Math.abs(x) > 62 || Math.abs(z) > 34 ? 2.4 : 0.75); this.kayaYer.push([x, z, b, ras() * 6.28, ras()]); }
    for (let x = 3; x < HARITA.w; x += 7) for (let k = 0; k < 6; k++) this.kayaYer[100 + x + k * 31] = [X0 + (x + 0.15 + ras() * 0.7) * K, Z0 + (11.15 + ras() * 0.7) * K, 0.5 + ras() * 0.8, ras() * 6.28, ras()];
    this.kayaKoy(); }
  kayaKoy() { const sira = [0, 0, 0], m = new THREE.Matrix4(), q = new THREE.Quaternion(), A = this.S.arazi; const dolu = (x, z) => A.duz.some((d) => Math.abs(x - d.x) < d.a + 0.4 && Math.abs(z - d.z) < d.b + 0.4); this.kayaYer.forEach(([x, z, b, a, w], i) => { const t = i % 6 ? 1 + i % 2 : 0, o = this.kaya[t]; if (!o) return; const y = dolu(x, z) ? 0 : b; q.setFromEuler(new THREE.Euler(w * 0.5, a, w * 0.4)); m.compose(V(x, A.kot(x, z) + b * 0.12, z), q, V(y, y * (0.7 + w * 0.5), y)); o.setMatrixAt(sira[t]++, m); }); this.kaya.forEach((o) => o && (o.instanceMatrix.needsUpdate = true)); }
  akim() { const n = 500, p = new Float32Array(n * 6); this.pt = Array.from({ length: n }, () => [(Math.random() - 0.5) * 190, Math.random() * 60, (Math.random() - 0.5) * 140]); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); this.par = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); this.par.visible = false; this.par.frustumCulled = false; this.g.add(this.par); }

  /** Yapının sahnedeki yeri. Yamaç boyunca uzanan parçalar eğime yatar, diğerlerinin altı düzlenir. */
  yer(tip, x, y, yon) {
    const [w, h] = boyut(this.T[tip], yon), [cx, cz] = merkez(x, y, w, h), A = this.S.arazi, q = new THREE.Quaternion();
    if (h > 3) { const a = A.ham0(cx, cz - h * K / 2 + 0.6), b = A.ham0(cx, cz + h * K / 2 - 0.6), X = V(0, b - a, h * K - 1.2).normalize(), Y = V(0, X.z, -X.y), Z = V().crossVectors(X, Y); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); return { cx, cz, y: (a + b) / 2, q, duz: null }; }
    let s = 0, n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { s += A.ham0(cx + i * w * K * 0.35, cz + j * h * K * 0.35); n++; } q.setFromAxisAngle(V(0, 1, 0), yon ? -yon * Math.PI / 180 : 0);
    return { cx, cz, y: s / n, q, duz: { x: cx, z: cz, a: w * K / 2 - 0.35, b: h * K / 2 - 0.35, h: s / n - 0.03 } };
  }
  esitle(oyun, a, kap = 3) {
    const islek = new Set(oyun.binalar.filter((b) => b.is).sort((p, q) => p.is.sira - q.is.sira).slice(0, kap).map((b) => b.id)); // aynı anda yalnız kap kadar baskı ilerler
    this.oyun = oyun; const var_ = new Set(), duz = [], T = this.T, hat = oyun.hat ?? oyun.binalar, kesik = new Set(hat.filter((b) => b.durum === "kesik").map((b) => b.id));
    for (const b of oyun.binalar) {
      var_.add(b.id); let o = this.bina.get(b.id); const im = [b.tip, b.x, b.y, b.yon].join();
      if (!o || o.im !== im) { if (o) this.kaldir(b.id); const y = this.yer(b.tip, b.x, b.y, b.yon), g = kur(this.dosya(b.tip, b.yon), this.t.acik); g.position.set(y.cx, y.y, y.cz); g.quaternion.copy(y.q); g.userData.id = b.id; this.g.add(g); o = { g, im, y, tip: b.tip, H: model(this.dosya(b.tip, b.yon)).kutu.max.y + 0.3, kes: o ? 0.2 : 0 }; this.bina.set(b.id, o); if (b.tip === "gunes") this.panel(o); if (!b.is || oyun.ilk) o.kes = o.H; }
      if (o.y.duz) duz.push(o.y.duz);
      const kurulu = b.durum === "hazir", bag = kurulu && !kesik.has(b.id) && bagli(T, hat, b); o.durum = !kurulu ? "insaat" : !bag ? "gri" : T[b.tip].guc && !(a.calisan[b.id] > 0) ? "sonuk" : "acik";
      const top = b.is ? { kur: T[b.tip].saat, sok: Math.max(1, Math.ceil(T[b.tip].saat * 0.25)), tasi: Math.max(1, Math.ceil(T[b.tip].saat * 0.5)) }[b.is.tur] : 1, or = b.is ? 1 - b.is.kalan / top : 1; o.hedef = b.is ? o.H * (b.is.tur === "sok" ? 1 - 0.8 * or : Math.max(0.06, or * 0.96)) : o.H; o.sirada = !!b.is && !islek.has(b.id); if (b.is && !o.sirada && !o.robot) this.robot(o, b); if (o.sirada && b.is.tur === "kur") o.hedef = o.kes = 0; this.parsel(o, b); this.kilif(o); o.g.visible = this.katman[T[b.tip].katman] !== false;
    }
    for (const id of [...this.bina.keys()]) if (!var_.has(id)) this.kaldir(id);
    if (this.S.arazi.duzle(duz)) this.kayaKoy();
    this.kabuklar(oyun); this.ekip(oyun, a); this.arac(oyun); this.S.golge();
  }
  kaldir(id) { const o = this.bina.get(id); this.g.remove(o.g); if (o.robot) this.g.remove(o.robot.g); if (o.pars) this.g.remove(o.pars); o.ozel?.sil(); this.bina.delete(id); }
  temizle() { for (const id of [...this.bina.keys()]) this.kaldir(id); for (const o of this.kabuk.values()) this.g.remove(o.g); this.kabuk.clear(); if (this.lander) { this.g.remove(this.lander.g); this.lander = null; } for (const m of this.adam) m.x = undefined; }
  kilif(o) { const ins = o.kes < o.H - 0.02 || o.durum === "insaat"; const k = ins ? "ozel" : o.durum; if (o.kilifi === k) return; o.kilifi = k; if (ins) o.ozel ??= takim({ uAcik: 0 }); giydir(o.g, ins ? o.ozel : this.t[k]); if (!ins) { o.ozel?.sil(); o.ozel = null; if (o.robot) { this.g.remove(o.robot.g); o.robot = null; } } this.S.golge(); }
  panel(o) { o.pan = []; for (const x of [-2, 2]) for (const z of [-2, 2]) { const p = kur("gunes_panel", this.t.acik); p.position.set(x, 0, z); o.g.add(p); o.pan.push(p); } }
  parsel(o, b) { // sırası gelmemiş inşaat: dört kazık ve şerit, üstünde baskı yok
    const ac = o.sirada && b.is.tur === "kur"; o.g.traverse((q) => { if (q !== o.g && q.parent === o.g) q.visible = !ac; }); if (!ac) { if (o.pars) { this.g.remove(o.pars); o.pars = null; } return; } if (o.pars) return;
    const [w, h] = boyut(this.T[b.tip], b.yon), g = new THREE.Group(), a = w * K / 2 - 0.35, c = h * K / 2 - 0.35, A = this.S.arazi, U = [[-a, -c], [a, -c], [a, c], [-a, c]].map(([x, z]) => V(o.y.cx + x, (o.y.duz ? o.y.duz.h : A.ham0(o.y.cx + x, o.y.cz + z)) + 0.55, o.y.cz + z)), k = (x, m, sx, sy, sz) => { const q = new THREE.Mesh(KUT, this.duz(m)); q.position.copy(x); q.scale.set(sx, sy, sz); g.add(q); return q; };
    U.forEach((p, i) => { k(p, 0xd9a12a, 0.12, 1.4, 0.12); const n = U[(i + 1) % 4]; k(p.clone().lerp(n, 0.5), 0xe8dfcf, 0.05, 0.1, p.distanceTo(n)).lookAt(n); }); o.pars = g; this.g.add(g); }
  robot(o, b) { // baskı köprüsü: dört ayak, inşaat kotunda gezen kol
    const [w, h] = boyut(this.T[b.tip], b.yon), g = new THREE.Group(), m = this.t.acik, a = w * K / 2 - 0.25, c = h * K / 2 - 0.25, H = Math.min(o.H + 0.8, 7.5); const kut = (mat, x, y, z, sx, sy, sz, ust = g) => { const q = new THREE.Mesh(KUT, this.duz(mat)); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.castShadow = true; ust.add(q); return q; };
    for (const x of [-a, a]) { for (const z of [-c, c]) kut(0xd9a12a, x, H / 2 - 0.5, z, 0.16, H + 1, 0.16); kut(0x3a3b3e, x, H, 0, 0.2, 0.2, c * 2); }
    const kol = new THREE.Group(); kut(0xd9a12a, 0, H, 0, 0.26, 0.26, c * 2, kol); const bas = new THREE.Group(); kol.add(bas); kut(0x3a3b3e, 0, H, 0, 0.6, 0.5, 0.6, bas); const boy = kut(0x9a9da1, 0, 0, 0, 0.12, 1, 0.12, bas), uc = new THREE.Mesh(KURE, new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.6, 0.8) })); uc.scale.setScalar(0.13); bas.add(uc); g.add(kol); g.position.copy(o.g.position); if (!o.y.duz) g.quaternion.setFromEuler(new THREE.Euler(Math.atan2(-(this.S.arazi.ham0(o.y.cx, o.y.cz + 10) - this.S.arazi.ham0(o.y.cx, o.y.cz - 10)), 20) * -1, 0, 0)); this.g.add(g); o.robot = { g, kol, bas, boy, uc, a: a - 0.3, c: c - 0.4, H, f: Math.random() * 9 }; }
  duz(c) { this.dm ??= {}; return (this.dm[c] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3 })); }

  kabuklar(oyun) {
    for (let p = 0; p < 8; p++) { const k = oyun.kabuk?.[p]; let o = this.kabuk.get(p);
      if (!k) { if (o) { this.g.remove(o.g); this.kabuk.delete(p); } continue; }
      if (!o) { const s = p % 4, w = s === 3 ? 8 : 6, [cx, cz] = merkez(s * 6, p < 4 ? 4 : 8, w, 4), A = this.S.arazi, a = A.ham0(cx, cz - 7), b = A.ham0(cx, cz + 7), g = kur("kabuk", this.t.yari); g.position.set(cx, (a + b) / 2 - 0.2, cz); g.scale.set(w / 6 * 0.985, 1, 0.97); g.rotation.x = Math.atan2(a - b, 14); g.scale.y = oyun.ilk ? 1 : 0.02; this.g.add(g); o = { g }; this.kabuk.set(p, o); }
      if (o.k !== k) { o.k = k; giydir(o.g, this.t[{ kapali: "kapali", yari: "yari", acik: "ac" }[k]]); o.g.traverse((q) => { if (q.material?.name === "etfe") q.visible = k !== "acik"; }); } o.g.visible = this.kabukGoster; }
  }
  ekip(oyun, a) { // 16 kişi, dörtlü ekipler; görevlerinin yapıldığı yerde dururlar (K-016: duran model)
    if (!this.adam.length) for (const e of ["yapici", "biyolojik", "arayici", "tamir"]) for (let i = 0; i < 4; i++) { const g = kur("astronot_" + e, this.t.acik); g.scale.setScalar(0.62); this.g.add(g); this.adam.push({ g, e, i, f: Math.random() * 6 }); }
    const bul = (...t) => { for (const x of t) { const b = oyun.binalar.find((b) => b.tip === x && b.durum === "hazir"); if (b) return b; } }, ins = oyun.binalar.find((b) => b.is), ev = bul("hava_kilidi", "ortak_salon") ?? ins;
    const g = oyun.ekip ?? {}, iv = { yapici: g.yapici === "ortu" ? oyun.binalar.filter((b) => b.ortulu).at(-1) ?? ev : ins ?? ev, biyolojik: g.biyolojik ? bul("bitki", "su_geri") ?? ev : ev, arayici: g.arayici === "kesif" ? "taban" : g.arayici ? bul("bilim", "jeoloji", "rover_istasyonu") ?? ev : ev, tamir: g.tamir === "temizlik" ? bul("bakim") ?? ev : g.tamir ? bul("hava_isi") ?? ev : ev };
    const sira = ["yapici", "biyolojik", "arayici", "tamir"]; for (const m of this.adam) { const b = iv[m.e], n = sira.indexOf(m.e); let x, z; if (b === "taban") { x = -30 + m.i * 1.6; z = 21 + (m.i % 2) * 1.5; } else if (b) { const [w, h] = boyut(this.T[b.tip], b.yon), [cx, cz] = merkez(b.x, b.y, w, h), pay = b === ev ? (n - 1.5) * 3 : 0; x = cx + pay + (m.i - 1.5) * 0.85; z = cz + h * K / 2 + 0.3 + (m.i % 2) * 0.55; } else { x = -46 + n * 4 + m.i * 0.95; z = -4 + (m.i % 2) * 0.9; }
      m.hx = x; m.hz = z; if (m.x === undefined || oyun.ilk) { m.x = x; m.z = z; } }
  }
  arac(oyun) { const b = oyun.binalar.find((b) => b.tip === "inis" && b.durum === "hazir"), gelen = (oyun.ikmal?.istenen ?? 0) - (oyun.ikmal?.yolda ?? 0); if (!b || gelen <= 0) { if (this.lander) { this.g.remove(this.lander.g); this.lander = null; } return; } const [cx, cz] = merkez(b.x, b.y, 2, 2); if (!this.lander) { const g = kur("inis_araci", this.t.acik), al = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3, 16, 1, true).rotateX(Math.PI).translate(0, -1.2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.6, 0.9), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); g.add(al); this.g.add(g); this.lander = { g, al, n: 0 }; } const L = this.lander; if (L.n < gelen) { L.n = gelen; L.z = oyun.ilk ? 1 : 0; } L.g.position.set(cx, 0, cz); L.y = this.bina.get(b.id).y.y + 0.42; }

  adim(dt) {
    let golge = false; const t = performance.now() / 1000;
    for (const o of this.bina.values()) {
      if (Math.abs(o.kes - o.hedef) > 0.01) { const f = o.hedef - o.kes; o.kes += Math.sign(f) * Math.min(Math.abs(f), dt * Math.max(1.2, Math.abs(f) * 1.6)); golge = true; if (Math.abs(o.kes - o.hedef) <= 0.01) this.kilif(o); } if (o.ozel) o.ozel.u.uKes.value = o.kes >= o.H - 0.01 ? 1e4 : o.kes;
      if (o.robot) { const r = o.robot; r.f += dt; r.kol.position.x = Math.sin(r.f * 0.7) * r.a; r.bas.position.z = Math.sin(r.f * 1.9) * r.c; const y = Math.min(r.H - 0.4, Math.max(0.1, o.kes)); r.uc.position.y = y; r.boy.position.y = (y + r.H) / 2; r.boy.scale.y = r.H - y; }
      if (o.pan) { const a = this.S.az, h = Math.PI / 2 - a; for (const p of o.pan) { const f = Math.atan2(Math.sin(h - p.rotation.y), Math.cos(h - p.rotation.y)); if (Math.abs(f) > 0.01) { p.rotation.y += f * Math.min(1, dt * 1.5); golge = true; } } }
    }
    for (const o of this.kabuk.values()) if (o.g.scale.y < 0.999) { o.g.scale.y = Math.min(1, o.g.scale.y + dt * 0.7); golge = true; }
    for (const m of this.adam) { const dx = m.hx - m.x, dz = m.hz - m.z, d = Math.hypot(dx, dz); let zip = 0; if (d > 0.05) { const v = Math.min(d, dt * Math.max(3.4, d * 0.5)); m.x += dx / d * v; m.z += dz / d * v; m.g.rotation.y = Math.atan2(dx, dz); zip = Math.abs(Math.sin(t * 3.2 + m.f)) * 0.35; golge = true; m.dur = 0; } else if (!m.dur) { m.dur = 1; m.g.rotation.y = Math.PI + (m.i - 1.5) * 0.45 + Math.sin(m.f) * 0.5; golge = true; } m.g.position.set(m.x, this.S.arazi.kot(m.x, m.z) + zip, m.z); }
    if (this.lander) { const L = this.lander; if (L.z < 1) { L.z = Math.min(1, L.z + dt / 5); golge = true; } const e = (1 - L.z) ** 2; L.g.position.y = L.y + e * 70; L.al.visible = L.z < 0.98; L.al.scale.y = 0.8 + Math.random() * 0.5; }
    if (this.par.visible) { const g = this.S.gunes.position, n = V(-g.x, -g.y * 0.6, -g.z).normalize(), p = this.par.geometry.attributes.position; this.pt.forEach((q, i) => { for (let k = 0; k < 3; k++) q[k] += n.getComponent(k) * dt * 95; if (q[1] < 0 || Math.abs(q[0]) > 100 || Math.abs(q[2]) > 75) { q[0] = (Math.random() - 0.5) * 190 - n.x * 40; q[1] = 25 + Math.random() * 40; q[2] = (Math.random() - 0.5) * 140 - n.z * 40; } p.array.set([q[0], q[1], q[2], q[0] - n.x * 2.4, q[1] - n.y * 2.4, q[2] - n.z * 2.4], i * 6); }); p.needsUpdate = true; }
    if (golge && (this.gs = (this.gs ?? 0) + dt) > 0.05) { this.gs = 0; this.S.golge(); this.sonG = 1; } else if (this.sonG && !golge) { this.sonG = 0; this.S.golge(); }
  }
  /** Fare ışınına en yakın yapı (sınır kutusuyla). */
  bul(ray) { let en = null, ed = 1e9; const v = V(), kt = new THREE.Box3(); for (const [id, o] of this.bina) { if (!o.g.visible) continue; const [w, h] = boyut(this.T[o.tip], this.oyun.binalar.find((b) => b.id === id)?.yon ?? 0); const a = w * K / 2 - 0.5, c = h * K / 2 - 0.5; kt.min.set(o.y.cx - a, o.y.y - 1, o.y.cz - c); kt.max.set(o.y.cx + a, o.y.y + Math.min(o.H, Math.max(0.4, o.kes)) * 0.85, o.y.cz + c); if (ray.intersectBox(kt, v)) { const d = v.distanceTo(ray.origin); if (d < ed) { ed = d; en = id; } } } return en; }
  /** Yerleştirme hayaleti. */
  hayalet(tip, x, y, yon, durum) { if (!tip) { if (this.hay) this.hay.g.visible = false; return; } const dos = this.dosya(tip, yon); if (this.hay?.dos !== dos) { if (this.hay) this.g.remove(this.hay.g); const g = kur(dos, this.t.iyi, false); if (tip === "gunes") for (const a of [-2, 2]) for (const b of [-2, 2]) { const p = kur("gunes_panel", this.t.iyi, false); p.position.set(a, 0, b); g.add(p); } this.g.add(g); this.hay = { dos, g }; } const h = this.hay; h.g.visible = true; if (h.durum !== durum) { h.durum = durum; giydir(h.g, this.t[durum]); } const q = this.yer(tip, x, y, yon); h.g.position.set(q.cx, q.y + 0.15, q.cz); h.g.quaternion.copy(q.q); }
}
const KUT = new THREE.BoxGeometry(1, 1, 1), KURE = new THREE.SphereGeometry(1, 12, 10);
