// WebGPU renderer, sun, environment and the post chain (GTAO, bloom, grade, vignette, grain, damage pulse).
import * as THREE from 'three/webgpu';
import { pass, uniform, vec2, vec3, vec4, float, mix, smoothstep, clamp, screenUV, length, renderOutput, texture, Fn, luminance, fract, sin, dot, screenCoordinate, time, max, min, pow, color, positionWorld, normalWorld, abs } from 'three/tsl';
import { bloom } from '../../vendor/addons/BloomNode.js';
import { ao } from '../../vendor/addons/GTAONode.js';
import { smaa } from '../../vendor/addons/SMAANode.js';
import { U } from './materials.js';

export const PU = { exposure: uniform(1), sat: uniform(1.08), contrast: uniform(1.06), lift: uniform(new THREE.Color('#000000')), tintHi: uniform(new THREE.Color('#ffffff')), tintLo: uniform(new THREE.Color('#ffffff')), vig: uniform(0.42), hurt: uniform(0), low: uniform(0), chroma: uniform(0), fade: uniform(1), grain: uniform(0.035), aoK: uniform(1), white: uniform(0), split: uniform(0) };

export class Gfx {
  constructor(settings) { this.settings = settings; }
  async init(container) {
    const r = this.r = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    await r.init(); this.webgpu = !!r.backend.isWebGPUBackend; container.append(r.domElement);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 1, 160); this.scene.add(this.cam);
    this.sun = new THREE.DirectionalLight('#ffffff', 3); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#8899aa', '#554433', 1); this.scene.add(this.hemi);
    this.torch = new THREE.SpotLight('#dfe9ff', 0, 34, 0.58, 0.6, 1.15); this.torch.position.set(0, -20, 0); this.torch.castShadow = this.settings.quality >= 2; this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.camera.near = 0.6; this.torch.shadow.bias = -0.002; this.scene.add(this.torch, this.torch.target);
    this.applyQuality(); this.buildPost(); addEventListener('resize', () => this.resize()); this.resize();
  }
  applyQuality() { const q = this.settings.quality, s = this.sun.shadow, n = q >= 3 ? 4096 : q >= 2 ? 3072 : q === 1 ? 2048 : 1024; s.mapSize.set(n, n); const e = this.shE ??= 27; Object.assign(s.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 110 }); s.bias = -0.0004; s.normalBias = 0.035; s.radius = 2.2; s.camera.updateProjectionMatrix(); }
  // Pixels drawn per CSS pixel. A phone shows the same field on a screen a third as tall, so its soldiers are a third the size: it gets
  // the lines a desktop window has, as far as its screen can show them. floor is how far Hold the frame rate may take that down.
  resize() { const q = this.settings.quality, d = devicePixelRatio, short = Math.min(innerWidth, innerHeight), desk = (q >= 3 ? Math.min(2, Math.max(1.5, d)) : Math.min(d, q >= 2 ? 1.5 : 1)) * (q === 0 ? 0.8 : 1), base = Math.max(desk, Math.min(d, ([720, 900, 1080, 1440][q] ?? 1080) / short)), sc = (this.settings.scale ?? 1) * (this.auto ?? 1); this.floor = Math.max(0.6, Math.min(1, 600 / (base * short))); this.r.setPixelRatio(base * sc); this.r.setSize(innerWidth, innerHeight); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
  buildPost() {
    const q = this.settings.quality, sp = pass(this.scene, this.cam, { samples: 0 }), col = sp.getTextureNode('output'), dep = sp.getTextureNode('depth'); this.pass = sp;
    let c = col.rgb; if (q >= 1) { const g = this.ao = ao(dep, null, this.cam); g.resolutionScale = 0.5; g.radius.value = 0.9; g.distanceExponent.value = 1.2; g.thickness.value = 1.2; g.scale.value = 1.35; g.samples.value = q >= 2 ? 16 : 10; const lum = luminance(col.rgb), a = mix(float(1), g.getTextureNode().r, PU.aoK.mul(smoothstep(2.2, 0.8, lum))); c = c.mul(a); }
    const b = this.bloom = bloom(col, 0.42, 0.55, 1.0);
    const graded = Fn(() => {
      const uvv = screenUV, d = uvv.sub(0.5), r2 = dot(d, d); let x = c.add(b.rgb).toVar();
      const ca = PU.chroma.mul(r2).mul(0.05); x.r.assign(mix(x.r, col.sample(uvv.add(d.mul(ca))).r, PU.chroma.min(1))); x.b.assign(mix(x.b, col.sample(uvv.sub(d.mul(ca))).b, PU.chroma.min(1)));
      x.mulAssign(PU.exposure); const l = luminance(x); x.assign(mix(x.mul(PU.tintLo), x.mul(PU.tintHi), smoothstep(0.02, 0.6, l))); x.addAssign(PU.lift.mul(0.05));
      return vec4(x, 1);
    })();
    const ldr = renderOutput(graded, THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace);
    const aa = q >= 1 ? smaa(ldr) : ldr;
    const fin = Fn(() => {
      const x = aa.rgb.toVar(), l = luminance(x), d = screenUV.sub(0.5), r = length(d.mul(vec2(1.05, 1.0))); x.assign(mix(vec3(l), x, PU.sat)); x.assign(x.sub(0.5).mul(PU.contrast).add(0.5));
      x.mulAssign(mix(1, smoothstep(0.86, 0.3, r), PU.vig)); const edge = smoothstep(0.46, 0.8, r); x.assign(mix(x, vec3(0.62, 0.05, 0.02), edge.mul(PU.hurt).mul(0.8))); const pulse = PU.low.mul(edge).mul(sin(time.mul(5.5)).mul(0.25).add(0.55)); x.assign(mix(x, vec3(0.4, 0.02, 0.01), pulse)); x.assign(mix(x, vec3(luminance(x)), PU.low.mul(edge.mul(0.45).add(0.12))));
      const n = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(91.7)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5); x.addAssign(n.mul(PU.grain)); x.assign(mix(x, vec3(1, 0.97, 0.9), PU.white)); x.mulAssign(PU.fade); return vec4(x, 1);
    })();
    this.pipe?.dispose?.(); this.pipe = new THREE.RenderPipeline(this.r, fin); this.pipe.outputColorTransform = false;
  }
  // Look of a theatre: sun, sky fill, fog, grade.
  look(L) {
    const sd = new THREE.Vector3(...L.sun).normalize(); this.sunDir = sd; this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.bounce); this.hemi.intensity = L.fill; U.sunDir.value.copy(sd); U.sunCol.value.set(L.sunCol).multiplyScalar(Math.min(1.6, L.sunI * 0.42)); U.skyCol.value.set(L.sky).multiplyScalar(L.fill * 0.55);
    this.scene.fog = L.fog ? new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]) : null; this.scene.background = new THREE.Color(L.fog?.[0] ?? '#223'); PU.exposure.value = L.exposure ?? 1; PU.sat.value = L.sat ?? 1.08; PU.contrast.value = L.contrast ?? 1.06; PU.lift.value.set(L.lift ?? '#000000'); PU.tintHi.value.set(L.tintHi ?? '#ffffff'); PU.tintLo.value.set(L.tintLo ?? '#ffffff'); PU.vig.value = L.vig ?? 0.42;
    U.cover.value.set(L.cover ?? '#ffffff'); U.coverAmt.value = L.coverAmt ?? 0; U.grime.value.set(L.grime ?? '#5a4a38'); U.grimeAmt.value = L.grimeAmt ?? 0.5; U.wet.value = L.wet ?? 0; U.wind.value.set(...(L.wind ?? [1, 0.3])); U.windAmt.value = L.windAmt ?? 0.5; U.cloud.value = L.cloud ?? 0; U.rim.value = L.rim ?? 1; U.edge.value = L.edge ?? 0; U.fxK.value = L.fx ?? 1; this.bloom.strength.value = L.bloom ?? 0.42; this.env(L);
  }
  env(L) {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 24, 12), m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); const n = positionWorld.normalize(), sky = uniform(new THREE.Color(L.sky)), gr = uniform(new THREE.Color(L.bounce)), sc = uniform(new THREE.Color(L.sunCol)), sd = uniform(this.sunDir.clone()); const hz = smoothstep(-0.1, 0.35, n.y); m.colorNode = mix(gr.mul(0.6), sky.mul(1.1), hz).add(sc.mul(pow(max(dot(n, sd), 0), 60).mul(6 * Math.min(1, L.sunI / 3)))).add(sc.mul(pow(max(dot(n, sd), 0), 6).mul(0.5 * Math.min(1, L.sunI / 3)))); s.add(new THREE.Mesh(g, m));
    this.pm ??= new THREE.PMREMGenerator(this.r); const rt = this.pm.fromScene(s, 0.02); this.envRT?.dispose(); this.envRT = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = L.envI ?? 0.5; g.dispose(); m.dispose();
  }
  // Keep the shadow frustum centred on the action, snapped to texels so edges do not crawl.
  // The shadows cover 27 m each way from the middle of the picture, and 37 m when the camera stands further back than the game's own furthest.
  follow(x, y, z, D) { if (D) { const e = D > 63 ? 37 : D < 57 ? 27 : this.shE; if (e !== this.shE) { this.shE = e; Object.assign(this.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e }); this.sun.shadow.camera.updateProjectionMatrix(); } } const d = 55, s = this.sun, tx = (2 * this.shE) / s.shadow.mapSize.x; const q = Math.round(x / tx / 4) * tx * 4, w = Math.round(z / tx / 4) * tx * 4; s.target.position.set(q, y, w); s.position.set(q + this.sunDir.x * d, y + this.sunDir.y * d, w + this.sunDir.z * d); s.target.updateMatrixWorld(); }
  render() { this.pipe.render(); }
}
