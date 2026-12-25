// Giriş hikâyesi: V1 miselyum çekirdeği yamaca oturur, çevresine ipliksi ağ yayılır. Ağın büyümesi temsilidir.
import * as THREE from "three";
import { kur } from "./model.js";
export class Miselyum {
  constructor(S, malzeme) {
    this.S = S; this.g = new THREE.Group(); S.s.add(this.g); const A = S.arazi, X = -41, Z = 6, taban = (x, z) => A.kot(x, z);
    this.cek = kur("ortak_salon", malzeme); this.cek.position.set(X, taban(X, Z) + 0.05, Z); this.g.add(this.cek);
    let s = 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = new THREE.MeshStandardMaterial({ color: 0xe9dfc6, roughness: 0.85, emissive: 0xffd9a0, emissiveIntensity: 0.22 }); this.ip = [];
    const iplik = (x, z, a, boy, kal, t0, kol) => { const P = [], n = Math.ceil(boy / 0.6); for (let i = 0; i <= n; i++) { P.push(new THREE.Vector3(x, taban(x, z) + kal * 0.4 + Math.abs(Math.sin(i * 1.3 + a)) * 0.05, z)); if (kol && i > 2 && i < n - 2 && r() < 0.3) iplik(x, z, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), boy * (0.3 + r() * 0.3), kal * 0.65, t0 + i / n * 2.6, kol - 1); a += (r() - 0.5) * 0.55; x += Math.cos(a) * 0.6; z += Math.sin(a) * 0.6; }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), n * 3, kal, 5), o = new THREE.Mesh(g, m); o.receiveShadow = true; this.g.add(o); this.ip.push({ g, t0, sure: 2.6 * boy / 11, n: g.index.count }); };
    for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2 + r() * 0.15; iplik(X + Math.cos(a) * 2.2, Z + Math.sin(a) * 2.2, a, 6 + r() * 7, 0.035 + r() * 0.045, r() * 0.8, 2); }
    this.kapat();
  }
  ac(t = 0) { this.t = t; this.g.visible = true; this.adim(0); this.S.golge(); }
  kapat() { this.g.visible = false; this.S.golge(); }
  adim(dt) { if (!this.g.visible) return; this.t += dt; for (const i of this.ip) i.g.setDrawRange(0, Math.floor(i.n * Math.min(1, Math.max(0, (this.t - i.t0) / i.sure)) / 30) * 30); }
}
