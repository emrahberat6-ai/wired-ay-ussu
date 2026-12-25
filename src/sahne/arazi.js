// Shackleton krater kenarı: oyun ızgarası (30 x 16 kare, kare = 4 birim) ve çevresindeki arazi tek ağdır.
// Yapı kurulunca altı düzlenir; ızgara, kurulabilir kareler ve seçim çerçevesi arazinin gölgelendiricisinde çizilir.
import * as THREE from "three";
import { HARITA } from "../sim/balance.js";
import { doku, ortak } from "./malzeme.js";
export const K = 4, X0 = -HARITA.w * K / 2, Z0 = -HARITA.h * K / 2;
export const merkez = (x, y, w, h) => [X0 + (x + w / 2) * K, Z0 + (y + h / 2) * K];
const yum = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const kar = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function gur(x, y) { const i = Math.floor(x), j = Math.floor(y), u = yum(0, 1, x - i), v = yum(0, 1, y - j); return (kar(i, j) * (1 - u) + kar(i + 1, j) * u) * (1 - v) + (kar(i, j + 1) * (1 - u) + kar(i + 1, j + 1) * u) * v; }
const fbm = (x, y, n = 4) => { let s = 0, a = 0.5; for (let k = 0; k < n; k++, a *= 0.5) { s += a * (gur(x, y) - 0.5); [x, y] = [x * 1.62 - y * 1.18 + 7.1, x * 1.18 + y * 1.62 + 3.3]; } return s; };

let r = 3; const ras = () => (r = (r * 16807) % 2147483647) / 2147483647;
const krater = [];
for (let i = 0; i < 260; i++) { const R = 3 + 34 * ras() ** 5, x = (ras() - 0.5) * 760, z = -40 - 330 * ras() ** 1.3; if (z + R * 1.4 < -34 || Math.abs(x) - R > 70) krater.push([x, z, R]); }
for (let i = 0; i < 60; i++) krater.push([(ras() - 0.5) * 118, Z0 + ras() * 64, 0.6 + 2.4 * ras() ** 2.5]);

function taban(x, z) {
  const ax = Math.abs(x), sag = Math.max(0, ax - 62) ** 2 / 560, q = z - sag;
  let h = 9 - 4.8 * yum(-19, -13, q) * 0.12 - 4.4 * Math.min(1, Math.max(0, (q + 16) / 30.5)) - 4 * yum(14.2, 18.4, q);
  h -= yum(34, 190, q) * 26; h += yum(230, 520, z) * 120 * (0.8 + fbm(x * 0.01, z * 0.01));
  const oyun = Math.max(yum(60, 78, ax), yum(33, 50, Math.abs(z)));
  h += fbm(x * 0.09, z * 0.09) * (0.5 + 3.2 * oyun) + fbm(x * 0.4, z * 0.4, 3) * 0.28;
  if (q < -34) h += fbm(x * 0.012 + 4, z * 0.012, 5) * 42 * yum(-34, -130, q) - yum(-34, -90, q) * 3 + yum(-150, -330, q) * 16;
  const dik = yum(43.5, 49, x) * yum(-20, -14, z) * yum(19, 13, z); h += dik * (2.2 + 5 * Math.abs(fbm(x * 0.14, z * 0.14)) + (x - 44) * 0.16);
  h += yum(62, 120, ax) * yum(-60, 20, q) * (4 + 26 * Math.abs(fbm(x * 0.02, z * 0.02 + 9)));
  for (const [cx, cz, R] of krater) { const dx = x - cx, dz = z - cz; if (Math.abs(dx) > R * 1.8 || Math.abs(dz) > R * 1.8) continue; const d = Math.hypot(dx, dz) / R; if (d < 1.8) h += R * (d < 1 ? 0.27 * (d * d - 1) + 0.075 : 0.075 * Math.exp(-((d - 1) ** 2) * 9)); }
  return h;
}

export class Arazi {
  constructor() {
    const eks = (yari, adim, dis, n) => { const a = []; for (let v = -yari; v <= yari + 1e-6; v += adim) a.push(v); let s = adim, v = yari; const ek = []; const q = dis; for (let i = 0; i < n; i++) { s *= q; v += s; ek.push(v); } return [...ek.map((e) => -e).reverse(), ...a, ...ek]; };
    this.xs = eks(66, 0.5, 1.085, 48); this.zs = eks(40, 0.5, 1.085, 48);
    const nx = this.xs.length, nz = this.zs.length, P = new Float32Array(nx * nz * 3), I = new Uint32Array((nx - 1) * (nz - 1) * 6);
    this.ham = new Float32Array(nx * nz);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { P[k * 3] = this.xs[i]; P[k * 3 + 2] = this.zs[j]; P[k * 3 + 1] = this.ham[k] = taban(this.xs[i], this.zs[j]); }
    for (let j = 0, q = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; I.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
    this.duz = []; this.nx = nx;
    this.durum = new Uint8Array(HARITA.w * HARITA.h * 4); this.dt = new THREE.DataTexture(this.durum, HARITA.w, HARITA.h); this.dt.needsUpdate = true;
    this.u = { uDurumT: { value: this.dt }, uIzgara: { value: 0 }, uSec: { value: new THREE.Vector4(0, 0, 0, 0) }, uSecR: { value: new THREE.Color() } };
    const m = new THREE.MeshStandardMaterial({ color: 0x6f6a65, roughness: 1, metalness: 0 });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u, ortak, { uDoku: doku });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vW; uniform sampler2D uDoku, uDurumT; uniform float uIzgara, uZaman; uniform vec4 uSec; uniform vec3 uSecR; uniform highp mat3 normalMatrix;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
float uz = length(vViewPosition); vec3 a1 = texture2D(uDoku, vW.xz * .115).rgb, a2 = texture2D(uDoku, vW.zx * .031 + .3).rgb, a3 = texture2D(uDoku, vW.xz * .0062 + .7).rgb;
diffuseColor.rgb *= 1. + (a1.b - .5) * .55 + (a2.b - .5) * .8 + (a3.b - .5) * .9;
float buz = smoothstep(17., 22., vW.z) * smoothstep(60., 40., vW.z) * smoothstep(.5, .62, a2.b + (a3.b - .5) * .8) * step(abs(vW.x), 90.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .47, .6), buz * .5); diffuseColor.rgb *= mix(vec3(1.), vec3(.2, .24, .33), smoothstep(14.5, 20., vW.z - max(0., abs(vW.x) - 62.) * max(0., abs(vW.x) - 62.) / 560.) * smoothstep(330., 230., vW.z));
vec2 kr = (vW.xz - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / ${K.toFixed(1)}; float ic = step(0., kr.x) * step(kr.x, ${HARITA.w}.) * step(0., kr.y) * step(kr.y, ${HARITA.h}.);
vec4 du = texture2D(uDurumT, (floor(kr) + .5) / vec2(${HARITA.w}., ${HARITA.h}.)); vec2 ff = abs(fract(kr) - .5), fw = fwidth(kr); float ciz = max(smoothstep(.5 - .012 - fw.x * 1.2, .5 - fw.x * .3, ff.x), smoothstep(.5 - .012 - fw.y * 1.2, .5 - fw.y * .3, ff.y));
vec3 isa = vec3(0.); float ig = uIzgara * ic; isa += ig * ciz * vec3(.5, .5, .46) * .32; isa += ig * du.rgb * du.a * .42 * smoothstep(.5, .44, max(ff.x, ff.y));
vec2 sm = abs(vW.xz - uSec.xy) - uSec.zw; float sd = max(sm.x, sm.y); isa += uSecR * step(.01, uSec.z) * (smoothstep(.2, .1, abs(sd)) * 1.3 + step(sd, 0.) * .14);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
vec2 dt = (a1.rg - .5) * 1.7 * smoothstep(160., 30., uz) + (a2.rg - .5) * 1.5 + (a3.rg - .5) * .9; normal = normalize(normal + normalMatrix * vec3(dt.x, 0., dt.y) * (1. - buz * .7));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(1., .32, buz);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += isa;"); };
    this.ag = new THREE.Mesh(g, m); this.ag.receiveShadow = this.ag.castShadow = true; this.ag.frustumCulled = false;
  }
  /** Düzlenen alanlar: [{x, z, a, b, h}] (merkez, yarı boylar, kot). */
  duzle(liste) {
    const anahtar = JSON.stringify(liste); if (anahtar === this.anahtar) return false; this.anahtar = anahtar; this.duz = liste;
    const p = this.geo.attributes.position; let k = 0;
    for (let j = 0; j < this.zs.length; j++) for (let i = 0; i < this.nx; i++, k++) { const x = this.xs[i], z = this.zs[j]; p.array[k * 3 + 1] = Math.abs(x) < 66 && Math.abs(z) < 38 ? this.uygula(x, z, this.ham[k]) : this.ham[k]; }
    p.needsUpdate = true; this.geo.computeVertexNormals(); return true;
  }
  uygula(x, z, h) { let agirlik = 0, top = 0, enc = 0; for (const d of this.duz) { const u = Math.max(Math.abs(x - d.x) - d.a, Math.abs(z - d.z) - d.b); if (u > 1.7) continue; const w = 1 - yum(0, 1.7, u); top += w * d.h; agirlik += w; enc = Math.max(enc, w); } return agirlik ? h * (1 - enc) + (top / agirlik) * enc : h; }
  kot(x, z) { return this.uygula(x, z, taban(x, z)); }
  ham0(x, z) { return taban(x, z); }
  /** Işının araziyi kestiği nokta (yükseklik alanında yürüyerek; ağ üzerinde aramaktan çok daha hızlı). */
  isin(ray) { const o = ray.origin, d = ray.direction; let t = 0, on = 0; for (let i = 0; i < 400 && t < 420; i++) { const x = o.x + d.x * t, z = o.z + d.z * t, f = o.y + d.y * t - this.kot(x, z); if (f < 0) { let a = on, b = t; for (let k = 0; k < 12; k++) { const c = (a + b) / 2; if (o.y + d.y * c < this.kot(o.x + d.x * c, o.z + d.z * c)) b = c; else a = c; } return new THREE.Vector3(o.x + d.x * b, 0, o.z + d.z * b); } on = t; t += Math.max(0.35, f * 0.45); } return null; }
  kare(ray) { const p = this.isin(ray); if (!p) return null; const x = Math.floor((p.x - X0) / K), y = Math.floor((p.z - Z0) / K); return x >= 0 && y >= 0 && x < HARITA.w && y < HARITA.h ? [x, y] : null; }
  boya(f) { for (let y = 0; y < HARITA.h; y++) for (let x = 0; x < HARITA.w; x++) this.durum.set(f(x, y), (y * HARITA.w + x) * 4); this.dt.needsUpdate = true; }
}
