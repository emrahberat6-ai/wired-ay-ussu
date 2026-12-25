// Malzeme takımı. Bütün yapılar aynı on beş malzemeyi paylaşır; doku ayrıntısı (tane, baskı katmanı, güneş hücresi) gölgelendiricide üretilir.
import * as THREE from "three";

export const doku = { value: null };          // regolit.jpg, sahne.js yükler
export const ortak = { uGece: { value: 0 }, uZaman: { value: 0 } };

const TUR = { // [pürüz, metal, tane ölçeği, tane gücü, katman sıklığı, katman gücü]
  reg: [0.95, 0, 0.42, 0.75, 7, 0.5], koyureg: [0.97, 0, 0.36, 1.0, 5, 0.42], mis: [0.82, 0, 0.55, 0.4, 9, 0.3],
  metal: [0.36, 0.85, 0.5, 0.08, 0, 0], koyu: [0.55, 0.4, 0.6, 0.15, 0, 0], beyaz: [0.48, 0.05, 0.4, 0.1, 0, 0], etfe: [0.07, 0, 0, 0, 0, 0], pv: [0.16, 0.35, 0, 0, 0, 0],
  isik: [0.5, 0, 0, 0, 0, 0], bitki: [0.75, 0, 1.6, 0.9, 0, 0], su: [0.06, 0.1, 0, 0, 0, 0], sari: [0.5, 0.05, 0.4, 0.12, 0, 0], kirmizi: [0.5, 0, 0, 0, 0, 0],
  altin: [0.16, 1, 0.6, 0.06, 0, 0], buz: [0.12, 0, 0.8, 0.3, 0, 0], takim: [0.7, 0, 0, 0, 0, 0], tripo: [0.92, 0, 0.5, 0.25, 0, 0] };

export const TANIR = (ad) => ad in TUR && ad !== "tripo";
export const degisken = () => ({ uAcik: { value: 1 }, uKes: { value: 1e4 }, uGri: { value: 0 }, uBoya: { value: new THREE.Vector4(0, 0, 0, 0) }, uOrt: { value: 0 } });

export function malzeme(ad, u, kay) {
  const [pur, met, ts, tg, ks, kg] = TUR[ad] ?? TUR.reg, saydam = ad === "etfe";
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: pur, metalness: met, side: saydam ? THREE.DoubleSide : THREE.FrontSide, transparent: saydam, depthWrite: !saydam, envMapIntensity: saydam || ad === "pv" || ad === "su" ? 1.6 : 1 });
  if (kay) { m.map = kay.map; m.normalMap = kay.normalMap; m.vertexColors = false; m.color.copy(kay.color); } // Tripo'dan gelen dokulu model
  m.name = ad; m.userData.u = u; m.userData.kay = kay;
  m.customProgramCacheKey = () => "luna-" + ad + (kay ? "-d" : "");
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, ortak, { uDoku: doku });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying vec3 vON;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vON = normal;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vOP; varying vec3 vON; uniform sampler2D uDoku; uniform float uAcik, uKes, uGri, uGece, uZaman; uniform vec4 uBoya; uniform float uOrt; uniform highp mat3 normalMatrix;`)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vOP.y > uKes) discard;")
      .replace("#include <color_fragment>", `#include <color_fragment>
vec3 bA = pow(abs(normalize(vON)), vec3(4.)); bA /= bA.x + bA.y + bA.z;
${tg ? `vec3 dX = texture2D(uDoku, vOP.zy * ${ts.toFixed(3)}).rgb, dY = texture2D(uDoku, vOP.xz * ${ts.toFixed(3)}).rgb, dZ = texture2D(uDoku, vOP.xy * ${ts.toFixed(3)}).rgb;
diffuseColor.rgb *= 1. + ((dX.b * bA.x + dY.b * bA.y + dZ.b * bA.z) - .5) * ${(tg * 1.1).toFixed(2)};` : ""}
${ad === "pv" ? `vec2 hu = bA.y > .45 ? vOP.xz : bA.x > bA.z ? vOP.zy : vOP.xy; hu *= 5.5; vec2 hw = fwidth(hu), hc = abs(fract(hu) - .5); float cz = max(smoothstep(.5 - .035 - hw.x, .5, hc.x), smoothstep(.5 - .035 - hw.y, .5, hc.y)) * (1. - smoothstep(.25, .8, max(hw.x, hw.y)));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .66), cz * .6);` : ""}
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))) * .55, uGri);
diffuseColor.rgb = mix(diffuseColor.rgb, uBoya.rgb, uBoya.a);${saydam ? " diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .46, .34), uOrt);" : ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
${tg ? `vec3 dO = vec3(0., dX.y - .5, dX.x - .5) * bA.x + vec3(dY.x - .5, 0., dY.y - .5) * bA.y + vec3(dZ.x - .5, dZ.y - .5, 0.) * bA.z; dO *= ${(tg * 2).toFixed(2)};
${ks ? `float kf = vOP.y * ${ks.toFixed(1)} + (dY.b + dX.b) * .5 + .25 * sin(vOP.x * 1.7 + vOP.z * 1.3); float ks = 1. - smoothstep(.25, .7, fwidth(kf)); dO.y += cos(kf * 6.2832) * ${kg.toFixed(2)} * ks * (1. - bA.y);` : ""}
normal = normalize(normal + normalMatrix * dO);` : ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
${ad === "isik" ? "totalEmissiveRadiance += vColor.rgb * mix(1.5, 3.2, uGece) * uAcik; diffuseColor.rgb *= .25;" : ""}
${ad === "etfe" ? "totalEmissiveRadiance += vec3(1., .66, .36) * mix(.03, .22, uGece) * uAcik;" : ""}${ad === "su" ? "totalEmissiveRadiance += vec3(.1, .35, .55) * .25 * uAcik;" : ""}${ad === "bitki" ? "totalEmissiveRadiance += vColor.rgb * vec3(.9, .8, 1.) * .55 * uAcik;" : ""}
if (uKes < 1e3) totalEmissiveRadiance += vec3(1., .5, .16) * 5. * smoothstep(.12, 0., uKes - vOP.y);
totalEmissiveRadiance += uBoya.rgb * uBoya.a * .35;`)
      .replace("#include <opaque_fragment>", `${saydam ? "float kenar = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.2); diffuseColor.a = mix(mix(.16, .72, kenar), .62, uOrt);" : ""}
#include <opaque_fragment>`);
  };
  return m;
}
/** Bir durum için malzeme takımı: istendikçe üretilir. */
export function takim(ayar = {}) {
  const u = degisken(); for (const [k, v] of Object.entries(ayar)) u[k].value = v;
  const d = {}; return { u, al: (ad, kay) => (d[ad + (kay?.uuid ?? "")] ??= malzeme(ad, u, kay)), sil: () => Object.values(d).forEach((m) => m.dispose()) };
}
