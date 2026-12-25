// Çizici, kamera, ışık ve son işlem (ortam gölgesi, parlama). Grafik düzeyi buradan değişir.
import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { doku, ortak } from "./malzeme.js";
import { Arazi } from "./arazi.js";

export const DUZEY = { // pr: piksel oranı üst sınırı, gol: gölge haritası, ao: ortam gölgesi, isi: parlama, ms: kenar yumuşatma
  ultra: { ad: "Ultra", pr: 2, gol: 4096, ao: true, isi: true, ms: 4 }, yuksek: { ad: "Yüksek", pr: 1.5, gol: 4096, ao: false, isi: true, ms: 4 },
  orta: { ad: "Orta", pr: 1, gol: 2048, ao: false, isi: true, ms: 2 }, dusuk: { ad: "Düşük", pr: 0.75, gol: 1024, ao: false, isi: false, ms: 0 } };

export class Sahne {
  constructor(kap) {
    this.kap = kap; const r = this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.25; kap.prepend(r.domElement);
    const s = this.s = new THREE.Scene(); s.background = new THREE.Color(0x020203); this.kam = new THREE.PerspectiveCamera(34, 1, 1, 2200);
    this.gunes = new THREE.DirectionalLight(0xfff3e2, 5.2); this.gunes.castShadow = true; const g = this.gunes.shadow; g.bias = -0.0004; g.normalBias = 0.07; Object.assign(g.camera, { left: -78, right: 78, top: 58, bottom: -48, near: 10, far: 420 }); s.add(this.gunes, this.gunes.target);
    this.gok = new THREE.HemisphereLight(0x9fb4d8, 0x6d6258, 0.75); s.add(this.gok); this.dunyaI = new THREE.DirectionalLight(0x8fb4ff, 0.35); this.dunyaI.position.set(-60, 60, 120); s.add(this.dunyaI);
    this.arazi = new Arazi(); s.add(this.arazi.ag); this.yildiz(); this.dunya(); this.ortamHaritasi();
    const k = this.kon = new MapControls(this.kam, r.domElement); Object.assign(k, { enableDamping: true, dampingFactor: 0.09, minDistance: 14, maxDistance: 170, maxPolarAngle: 1.42, minPolarAngle: 0.12, zoomToCursor: true, screenSpacePanning: false }); k.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    k.addEventListener("change", () => { const t = k.target; t.x = Math.min(62, Math.max(-62, t.x)); t.z = Math.min(36, Math.max(-36, t.z)); });
    this.duzey = null; this.saat = { t: performance.now(), getDelta() { const n = performance.now(), d = (n - this.t) / 1000; this.t = n; return d; } }; this.her = []; this.fps = 60; this.aktif = true; this.gece = 0; this.geceHedef = 0; this.az = 0.9;
    new ResizeObserver(() => this.boyut()).observe(kap); this.gunesKonum(0); this.kamera([4, 62, 92], [2, 3, 2]);
  }
  async hazirla() { doku.value = await new THREE.TextureLoader().loadAsync("varliklar/regolit.jpg"); doku.value.wrapS = doku.value.wrapT = THREE.RepeatWrapping; doku.value.anisotropy = 8; }
  yildiz() { const n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, y = Math.random() * 1.1 - 0.1, q = Math.sqrt(Math.max(0, 1 - y * y)); p.set([Math.cos(a) * q * 1500, y * 1500, Math.sin(a) * q * 1500], i * 3); const b = 0.25 + 0.75 * Math.random() ** 5; c.set([b, b * 0.96, b * (0.85 + 0.2 * Math.random())], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); this.s.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true }))); }
  dunya() { // ufkun hemen üstünde yarı aydınlık Dünya
    this.kure = new THREE.Mesh(new THREE.SphereGeometry(46, 48, 32), new THREE.ShaderMaterial({ uniforms: { uI: { value: new THREE.Vector3(1, 0.3, 0.3) } }, vertexShader: "varying vec3 n,p,v;void main(){n=normalize(mat3(modelMatrix)*normal);p=position*.03;vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: `varying vec3 n,p,v;uniform vec3 uI;float h(vec3 q){return fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5);}float g(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}float b(vec3 q){return g(q)*.5+g(q*2.1)*.25+g(q*4.3)*.13+g(q*9.)*.07;}
void main(){float k=smoothstep(.48,.54,b(p*1.5+3.));float c=smoothstep(.46,.68,b(p*vec3(2.,4.,2.)+b(p*3.)*1.5));vec3 r=mix(vec3(.02,.09,.26),vec3(.16,.2,.09),k);r=mix(r,vec3(.85),c*.85);float l=smoothstep(-.12,.35,dot(n,normalize(uI)));float f=pow(1.-max(dot(n,v),0.),3.);gl_FragColor=vec4(r*l*1.25+vec3(.2,.45,1.)*f*l*.9,1.);}` })); this.kure.position.set(-360, 118, -900); this.s.add(this.kure); }
  ortamHaritasi() { // yansıma: karanlık gök, aydınlık arazi, parlak güneş
    const s = new THREE.Scene(), m = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), m(0x1a2030, 0.9)));
    const y = new THREE.Mesh(new THREE.CircleGeometry(49, 40), m(0x77706a, 0.75)); y.rotation.x = -Math.PI / 2; y.position.y = -3; s.add(y); const g = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), m(0xffe9cc, 16)); g.position.set(30, 14, 18); s.add(g); const d = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), m(0x9cc2ff, 2)); d.position.set(-24, 14, -34); s.add(d);
    const p = new THREE.PMREMGenerator(this.r); this.s.environment = p.fromScene(s, 0.03).texture; this.s.environmentIntensity = 0.55; p.dispose(); }
  gunesKonum(gun) { // Kutupta güneş ufuk boyunca döner: günde yaklaşık 12 derece.
    this.az = 0.35 + gun * 0.213; const y = 0.43; this.gunes.position.set(Math.cos(this.az) * 200, 200 * y, Math.sin(this.az) * 200); this.gunes.target.position.set(0, 0, 0); this.kure.material.uniforms.uI.value.copy(this.gunes.position).normalize(); this.golge(); }
  golge() { this.r.shadowMap.needsUpdate = true; }
  ayarla(ad) {
    const d = DUZEY[ad]; this.duzey = ad; this.gunes.shadow.mapSize.set(d.gol, d.gol); this.gunes.shadow.map?.dispose(); this.gunes.shadow.map = null; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, d.pr) * (ad === "dusuk" ? 1 : 1)); this.bes?.dispose();
    const b = this.r.getDrawingBufferSize(new THREE.Vector2()), t = new THREE.WebGLRenderTarget(b.x, b.y, { type: THREE.HalfFloatType, samples: d.ms }); const c = this.bes = new EffectComposer(this.r, t); c.addPass(new RenderPass(this.s, this.kam));
    if (d.ao) { const a = new GTAOPass(this.s, this.kam, b.x, b.y); a.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 }); a.blendIntensity = 0.85; c.addPass(a); }
    if (d.isi) c.addPass(new UnrealBloomPass(new THREE.Vector2(b.x / 2, b.y / 2), 0.32, 0.55, 1.05)); c.addPass(new OutputPass()); this.boyut(); this.golge();
  }
  boyut() { const w = this.kap.clientWidth || 1, h = this.kap.clientHeight || 1; this.r.setSize(w, h); this.bes?.setPixelRatio(this.r.getPixelRatio()); this.bes?.setSize(w, h); this.kam.aspect = w / h; this.kam.updateProjectionMatrix(); }
  kamera(p, t, sure = 0) { const P = new THREE.Vector3(...p), T = new THREE.Vector3(...t); if (!sure) { this.kam.position.copy(P); this.kon.target.copy(T); this.kon.update(); this.uc = null; return; } this.uc = { p0: this.kam.position.clone(), t0: this.kon.target.clone(), P, T, z: 0, sure }; }
  odakla(x, z, uz = 34) { const t = new THREE.Vector3(x, this.arazi.kot(x, z) + 1, z), y = this.kam.position.clone().sub(this.kon.target).normalize(); y.y = Math.max(y.y, 0.45); y.normalize(); this.kamera(t.clone().addScaledVector(y, uz).toArray(), t.toArray(), 0.9); }
  adim(dt) {
    ortak.uZaman.value += dt; if (this.uc) { const u = this.uc; u.z = Math.min(1, u.z + dt / u.sure); const e = u.z * u.z * (3 - 2 * u.z); this.kam.position.lerpVectors(u.p0, u.P, e); this.kon.target.lerpVectors(u.t0, u.T, e); if (u.z >= 1) this.uc = null; }
    if (Math.abs(this.gece - this.geceHedef) > 0.002) this.gece += (this.geceHedef - this.gece) * Math.min(1, dt * 1.4); const g = ortak.uGece.value = this.gece;
    this.gunes.intensity = 5.2 * (1 - g) + 0.5 * g; this.gunes.color.setRGB(1, 0.95 - 0.12 * g, 0.88 - 0.25 * g); this.gok.intensity = 0.75 - 0.33 * g; this.dunyaI.intensity = 0.35 + 0.75 * g; this.s.environmentIntensity = 0.55 - 0.25 * g;
    this.kon.update(); const y = this.arazi.kot(this.kam.position.x, this.kam.position.z) + 1.5; if (this.kam.position.y < y) this.kam.position.y = y; for (const f of this.her) f(dt);
  }
  ciz() { this.bes ? this.bes.render() : this.r.render(this.s, this.kam); }
  basla() { let kare = 0, t0 = performance.now(); const d = () => { if (!this.dur) requestAnimationFrame(d); if (document.hidden || !this.aktif) { this.saat.getDelta(); t0 = performance.now(); kare = 0; return; } this.adim(Math.min(0.1, this.saat.getDelta())); this.ciz(); if (++kare >= 40) { const t = performance.now(); this.fps = 40000 / (t - t0); t0 = t; kare = 0; this.fpsOlay?.(this.fps); } }; d(); }
}
