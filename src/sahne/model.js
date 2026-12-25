// GLB yükleyici: her modeli malzeme adına göre ayrılmış, ölçüsü yapıya işlenmiş geometrilere çevirir.
import * as THREE from "three";
import { TANIR } from "./malzeme.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const yukleyici = new GLTFLoader(), depo = new Map();
// Doku GLB'nin içinden doğrudan çözülür; yayın sayfası blob: adresine istek atılmasına izin vermeyebilir.
yukleyici.register((c) => ({ name: "luna_doku", loadTexture: async (i) => { const g = c.json.images[c.json.textures[i].source], b = await c.getDependency("bufferView", g.bufferView), t = new THREE.Texture(await createImageBitmap(new Blob([b], { type: g.mimeType }), { colorSpaceConversion: "none" })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; } }));

/** Yayın paketi: GLB dosyaları gzip + base64 olarak JSON içinde gelir (yayınla.py). */
async function coz(m) { const h = atob(m), u = new Uint8Array(h.length); for (let i = 0; i < u.length; i++) u[i] = h.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }

export async function yukle(ad, bayt) {
  if (depo.has(ad)) return depo.get(ad);
  const paket = document.documentElement.dataset.paket !== undefined, y = await fetch(`varliklar/${ad}.${paket ? "json" : "glb"}`); if (!y.ok) throw new Error(`${ad}: ${y.status}`);
  let veri; if (paket) veri = await coz((await y.json()).gz); else veri = await y.arrayBuffer(); bayt?.(veri.byteLength);
  const g = await yukleyici.parseAsync(veri, ""); g.scene.updateMatrixWorld(true);
  const p = []; let kutu = new THREE.Box3();
  g.scene.traverse((o) => { if (!o.isMesh) return;
    const e = o.geometry, P = e.getAttribute("position"), f = new Float32Array(P.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(f, i * 3);
    e.setAttribute("position", new THREE.BufferAttribute(f, 3)); e.computeBoundingBox(); e.computeBoundingSphere(); kutu.union(e.boundingBox);
    const t = TANIR(o.material.name); p.push({ mat: t ? o.material.name : "tripo", kay: t ? null : o.material, geo: e }); });
  if (p.length && p.every((q) => q.kay) && !g.asset?.extras?.olcekli) sigdir(p, kutu); // Tripo modeli: tabanını yapının kare alanına oturt
  const m = { ad, parca: p, kutu, ucgen: p.reduce((n, q) => n + q.geo.index.count / 3, 0) }; depo.set(ad, m); return m;
}
function sigdir(p, kutu) { const b = kutu.getSize(new THREE.Vector3()), o = kutu.getCenter(new THREE.Vector3()), k = 7.7 / Math.max(b.x, b.z); for (const { geo } of p) { geo.translate(-o.x, -kutu.min.y, -o.z).scale(k, k, k); geo.computeBoundingSphere(); } kutu.makeEmpty(); for (const { geo } of p) { geo.computeBoundingBox(); kutu.union(geo.boundingBox); } }
export const model = (ad) => depo.get(ad);
export function kur(ad, takim, golge = true) {
  const m = depo.get(ad), g = new THREE.Group(); g.name = ad;
  for (const { mat, geo, kay } of m?.parca ?? []) { const o = new THREE.Mesh(geo, takim.al(mat, kay)); o.castShadow = golge && mat !== "etfe" && mat !== "isik"; o.receiveShadow = mat !== "etfe" && mat !== "isik"; if (mat === "etfe") o.renderOrder = 3; g.add(o); }
  return g;
}
export function giydir(g, takim) { g.traverse((o) => { if (o.isMesh && o.material.name) o.material = takim.al(o.material.name, o.material.userData.kay); }); }
