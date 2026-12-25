// Giriş hikâyesinin uzay mekiği: havada parçalanır, sonra enkaz olarak yerde durur. Kodla üretildi, NASA mekiği değildir.
import * as THREE from "three";
const V = (...a) => new THREE.Vector3(...a);
const rasgele = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function levha() { // gövde kaplaması: levha çizgileri ve is
  const c = document.createElement("canvas"), g = c.getContext("2d"), r = rasgele(11); c.width = c.height = 512; g.fillStyle = "#d9d4c8"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) for (let x = 0; x < 512; x += 64) { const t = 196 + r() * 34; g.fillStyle = `rgb(${t},${t - 4},${t - 14})`; g.fillRect(x + (y / 32 % 2) * 32 + 1, y + 1, 62, 30); }
  for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512, b = 20 + r() * 70, d = g.createRadialGradient(x, y, 0, x, y, b); d.addColorStop(0, `rgba(24,20,18,${0.25 + r() * 0.4})`); d.addColorStop(1, "rgba(24,20,18,0)"); g.fillStyle = d; g.fillRect(x - b, y - b, b * 2, b * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Kesit boyunca uzanan boru; yırtık uçta her açı farklı yerde biter.
function boru(kesit, y0, y1, tohum) {
  const N = 40, r = rasgele(tohum), a0 = Array.from({ length: N }, () => r()), a1 = Array.from({ length: N }, () => r()), n = kesit.length - 1, P = [], U = [], I = [];
  kesit.forEach(([x, yar], j) => { for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, k = i % N, kay = j === 0 ? y0 * a0[k] : j === n ? -y1 * a1[k] : 0; P.push(x + kay, Math.sin(a) * yar, Math.cos(a) * yar); U.push(i / N * 3, x / 6); if (j < n && i < N) { const q = j * (N + 1) + i; I.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function kanat(nk, kal) { const s = new THREE.Shape(nk.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: kal, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }); g.translate(0, 0, -kal / 2); return g; }

export class Mekik {
  constructor(S) {
    this.S = S; this.g = new THREE.Group(); this.g.visible = false; S.s.add(this.g); this.t = 0; this.hal = null;
    const dis = new THREE.MeshStandardMaterial({ map: levha(), color: 0xb9b5ad, roughness: 0.62, metalness: 0.15, side: THREE.FrontSide }), duz = dis.clone(), ic = new THREE.MeshStandardMaterial({ color: 0x2a2521, roughness: 0.95, side: THREE.BackSide }), koyu = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.8 }), metal = new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.42, metalness: 0.8, side: THREE.DoubleSide }), cam = new THREE.MeshStandardMaterial({ color: 0x0d1118, roughness: 0.15, metalness: 0.4 }), serit = new THREE.MeshStandardMaterial({ color: 0x22388f, roughness: 0.6 });
    duz.map = dis.map.clone(); duz.map.repeat.set(0.16, 0.16); const M = (g, m, k = V()) => { const o = new THREE.Mesh(g, m); o.position.copy(k); o.castShadow = o.receiveShadow = true; return o; };
    const govde = (kes, y0, y1, t) => { const p = new THREE.Group(), g = boru(kes, y0, y1, t); p.add(M(g, dis), M(g, ic)); for (let i = 1; i < kes.length - 1; i++) { const h = M(new THREE.TorusGeometry(kes[i][1] - 0.12, 0.07, 6, 32), metal, V(kes[i][0], 0, 0)); h.rotation.y = Math.PI / 2; p.add(h); } return p; };
    // x ekseni uçuş yönü; burun +x
    const burun = govde([[4.2, 1.9], [5.4, 1.9], [7, 1.75], [8.6, 1.35], [9.7, 0.8], [10.2, 0.28], [10.3, 0.01]], 1.4, 0, 3);
    for (const z of [-0.62, 0, 0.62]) { const c = M(new THREE.BoxGeometry(0.7, 0.42, 0.5), cam, V(7.75, 1.36, z)); c.rotation.z = -0.42; burun.add(c); }
    const orta = govde([[-3.6, 1.9], [-2.2, 1.9], [-0.6, 1.9], [1, 1.9], [2.6, 1.9], [4, 1.9]], 1.3, 1.5, 5); orta.add(M(new THREE.BoxGeometry(3.6, 0.5, 0.06), serit, V(0.2, 0.3, 1.9)), M(new THREE.BoxGeometry(3.6, 0.5, 0.06), serit, V(0.2, 0.3, -1.9)));
    for (let i = 0; i < 5; i++) for (const z of [1.88, -1.88]) orta.add(M(new THREE.BoxGeometry(0.34, 0.34, 0.12), cam, V(-1.3 + i * 0.75, 0.86, z * 0.93)));
    const kuyruk = govde([[-9.2, 1.75], [-8, 1.95], [-6.4, 1.95], [-5, 1.9], [-3.8, 1.9]], 0, 1.3, 7); kuyruk.add(M(new THREE.CircleGeometry(1.74, 32).rotateY(-Math.PI / 2), koyu, V(-9.15, 0, 0)));
    for (const [y, z] of [[0.75, 0], [-0.55, 0.8], [-0.55, -0.8]]) kuyruk.add(M(new THREE.CylinderGeometry(0.32, 0.72, 1.3, 20, 1, true).rotateZ(-Math.PI / 2), metal, V(-9.8, y, z)));
    const dik = M(kanat([[-9.4, 0], [-5.6, 0], [-8.2, 4.3], [-9.9, 4.3]], 0.22), duz, V(0, 1.7, 0)); const kan = (yon) => { const p = new THREE.Group(), m = M(kanat([[-8.6, 0], [2.6, 0], [-4.4, 2.2], [-6.6, 6.2], [-8.8, 6.2]], 0.3), duz); m.rotation.x = yon * Math.PI / 2; m.position.set(0, -1.1, yon * 1.5); p.add(m); return p; };
    const P = [burun, orta, kuyruk, kan(1), kan(-1), dik]; const r = rasgele(29);
    for (let i = 0; i < 26; i++) { const b = 0.35 + r() * 1.2, o = M(i % 3 ? kanat([[0, 0], [b, b * 0.2], [b * 0.8, b], [b * 0.15, b * 0.7]], 0.05) : new THREE.CylinderGeometry(0.12, 0.16, b * 1.6, 8), i % 3 ? duz : metal); const q = new THREE.Group(); o.position.set(r() * 14 - 8, r() * 2 - 1, r() * 3 - 1.5); q.add(o); P.push(q); }
    // her parça kendi ağırlık merkezi çevresinde döner
    this.parca = P.map((o, i) => { const m = new THREE.Box3().setFromObject(o).getCenter(V()), g = new THREE.Group(); o.position.sub(m); g.add(o); this.g.add(g); const k = i < 6 ? 1 : 2.6; return { g, m, v: V((r() - 0.5) * 3 * k + m.x * 0.35, (r() - 0.4) * 3.2 * k + (i === 5 ? 3 : 0), (r() - 0.5) * 4 * k + m.z * 0.7), w: V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(i < 6 ? 0.9 : 4), i }; });
    this.alev = new THREE.Group(); for (const [y, z] of [[0.75, 0], [-0.55, 0.8], [-0.55, -0.8]]) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.5, 16, 1, true).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.9, 3.2), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); a.position.set(-12.6, y, z); this.alev.add(a); } this.h = new THREE.Group(); this.g.add(this.h); this.h.add(this.alev); this.butun = M(boru([[-5.2, 1.93], [0, 1.93], [5.7, 1.92]], 0, 0, 9), dis); this.h.add(this.butun);
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), d = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 12; i++) { const u = i / 12; d.addColorStop(u, `rgba(255,${Math.round(250 - 90 * u)},${Math.round(235 - 170 * u)},${((1 - u) ** 2.6).toFixed(3)})`); } x.fillStyle = d; x.fillRect(0, 0, 128, 128); const nokta = new THREE.CanvasTexture(c); nokta.colorSpace = THREE.SRGBColorSpace;
    this.parla = new THREE.Sprite(new THREE.SpriteMaterial({ map: nokta, color: new THREE.Color(2.6, 2.2, 1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.h.add(this.parla);
    const N = 260, k = new THREE.BufferGeometry(); this.kv = Array.from({ length: N }, () => V(r() - 0.5, r() - 0.42, r() - 0.5).normalize().multiplyScalar(3 + r() * 15)); this.kp = new Float32Array(N * 3); k.setAttribute("position", new THREE.BufferAttribute(this.kp, 3));
    this.koz = new THREE.Points(k, new THREE.PointsMaterial({ map: nokta, size: 0.9, color: new THREE.Color(3, 1.7, 0.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.koz.frustumCulled = false; this.h.add(this.koz);
  }
  // Uçuş: PAT saniyede parçalanır. Havasız ortamda duman yok, parçalar düz yörüngede ayrılır.
  ucus(t = 0) { this.hal = "ucus"; this.t = t; this.g.visible = true; for (const p of this.parca) p.yer = false; this.adim(0); }
  enkaz() {
    this.hal = "enkaz"; this.g.visible = true; this.alev.visible = this.butun.visible = this.parla.visible = this.koz.visible = false; const A = this.S.arazi, r = rasgele(41);
    // burun, orta, kuyruk, iki kanat, dikey kuyruk: x, z, yükseklik, dönüşler
    const Y = [[-31, 6.5, 0.9, 0.25, 2.5, -0.16], [-22.5, 1.5, 1.15, 0.5, 0.35, 0.07], [-10.5, 6, 1.0, -0.7, -0.5, -0.1], [-25.5, 11, 1.7, 0.9, 0.7, 0.5], [-14, -3.5, 0.35, 0.12, 1.3, 0.06], [-17, 10.5, 1.0, 0.5, 2.1, 0.5]];
    for (const p of this.parca) { const [x, z, h, a, b, c] = Y[p.i] ?? [-34 + r() * 28, -3 + r() * 16, 0.12, r() * 6, r() * 6, r() * 6]; p.g.visible = true; p.g.position.set(x, A.kot(x, z) + h, z); p.g.rotation.set(a, b, c, "YXZ"); }
    this.S.golge();
  }
  kapat() { this.hal = null; this.g.visible = false; this.S.golge(); }
  adim(dt) {
    if (this.hal !== "ucus") return; const t = this.t += dt, PAT = 2.6, k = t - PAT, yon = V(-0.86, -0.3, 0.32).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), yon), m = V(30, 42, -46).addScaledVector(yon, t * 9);
    this.h.quaternion.copy(q); this.h.position.copy(m); this.alev.visible = this.butun.visible = k < 0; for (const a of this.alev.children) a.scale.x = 0.85 + Math.sin(t * 47 + a.position.z) * 0.15;
    const s = Math.max(0, k); for (const p of this.parca) { // Ay çekimiyle düşer, yere değince durur
      p.g.visible = p.i < 6 || k > 0; if (p.yer) continue; p.g.position.copy(p.m).addScaledVector(p.v, s).applyQuaternion(q).add(m); p.g.position.y -= 0.81 * s * s;
      p.g.quaternion.setFromEuler(new THREE.Euler(p.w.x * s, p.w.y * s, p.w.z * s)).premultiply(q); const y = this.S.arazi.kot(p.g.position.x, p.g.position.z) + (p.i < 3 ? 1 : 0.3); if (p.g.position.y < y) { p.g.position.y = y; p.yer = true; } }
    this.parla.visible = this.koz.visible = k > 0; if (k > 0) { const e = Math.min(1, k / 0.25), f = Math.exp(-k * 2.6); this.parla.scale.setScalar(6 + 34 * e); this.parla.material.opacity = f; this.parla.position.set(-3.7, 0, 0); this.koz.material.opacity = Math.max(0, 1 - k / 4.5); this.kv.forEach((v, i) => { this.kp[i * 3] = -3.7 + v.x * k; this.kp[i * 3 + 1] = v.y * k; this.kp[i * 3 + 2] = v.z * k; }); this.koz.geometry.attributes.position.needsUpdate = true; }
  }
}
