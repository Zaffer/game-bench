import * as THREE from "three";
import { GameMap, HRES } from "../sim/map";
import { clamp, damp, fbm, hyp, Rng, smooth } from "../core/math";
import { Kit } from "./kit";
import { PROPS } from "./props";
import * as S from "./shaders";

const { PPM, MAXL } = S;
export interface Light { x: number; y: number; z: number; r: number; c: [number, number, number]; pr?: number }
interface Inst { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; pos: Float32Array; par: Float32Array; ap: THREE.InstancedBufferAttribute; aq: THREE.InstancedBufferAttribute; n: number }
const raw = (vs: string, fs: string, u: Record<string, THREE.IUniform>, o: Partial<THREE.ShaderMaterialParameters> = {}) => { const m = new THREE.RawShaderMaterial({ uniforms: { ...u, uHD: S.HD }, vertexShader: vs.replace("#version 300 es\n", ""), fragmentShader: fs.replace("#version 300 es\n", ""), glslVersion: THREE.GLSL3, ...o }); return m; };

/** Whose is whose, everywhere: gold, blue, green, violet. */
export const SLOT = [0xffc35a, 0x6fc8ff, 0x9fe07a, 0xe79bff];
export class Renderer {
  gl: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(); sunCam = new THREE.OrthographicCamera();
  elev = 0.72; scale = 3; lw = 640; lh = 360; zoom = 1; quality = 2;
  focus = { x: 128, y: 0, z: 240 }; private sub = { x: 0, y: 0 };
  rtG!: THREE.WebGLRenderTarget; rtL!: THREE.WebGLRenderTarget; rtB1!: THREE.WebGLRenderTarget; rtB2!: THREE.WebGLRenderTarget; rtF!: THREE.WebGLRenderTarget; rtS: THREE.WebGLRenderTarget; rtT: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.BufferGeometry()); private qs = new THREE.Scene(); private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mLight: THREE.RawShaderMaterial; mBlur: THREE.RawShaderMaterial; mGrade: THREE.RawShaderMaterial; mBlit: THREE.RawShaderMaterial; private mDown: THREE.RawShaderMaterial; private mSmooth: THREE.RawShaderMaterial;
  /** Off: the pixel look. On: the same scene at the resolution of the screen. */
  smooth = false; /** Rendered pixels per art pixel. */ private ss = 1;
  /** Shared by every world material. */
  world: Record<string, THREE.IUniform>; heatTex: THREE.DataTexture; heatData: Uint8Array;
  lights: Light[] = []; env = { sun: new THREE.Vector3(-0.5, 0.62, 0.42), sunC: new THREE.Color(1, 1, 1), sky: new THREE.Color(), gnd: new THREE.Color(), fog: new THREE.Color(), fogK: 0.5, night: 0, cold: 0, fade: 1, hurt: new THREE.Vector3(), air: new THREE.Vector3(1, 1, 1) };
  private mapGroup = new THREE.Group(); private insts = new Map<string, Inst>(); private buckets = new Map<number, number[]>(); private lastCull = { x: 1e9, z: 1e9, w: 0 };
  map!: GameMap; fades = new Float32Array(0); hidden = new Set<number>(); waterMat!: THREE.RawShaderMaterial; grassMat!: THREE.RawShaderMaterial; private grass: { m: THREE.Mesh; x: number; z: number }[] = []; private chunks: { m: THREE.Mesh; x: number; z: number }[] = [];
  actors = new THREE.Group(); fx = new THREE.Scene(); veils = new THREE.Scene(); private mVeil: THREE.RawShaderMaterial; private rtV!: THREE.WebGLRenderTarget; stampScene = new THREE.Scene(); private stampCam = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1);
  stats = { draws: 0, tris: 0 };

  constructor(public canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false });
    this.gl.autoClear = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.info.autoReset = false; THREE.ColorManagement.enabled = false;
    this.heatData = new Uint8Array(4); this.heatTex = new THREE.DataTexture(this.heatData, 1, 1);
    this.rtT = new THREE.WebGLRenderTarget(2048, 2048, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.world = { uHeat: { value: this.heatTex }, uTrail: { value: this.rtT.texture }, uSize: { value: 256 }, uTime: { value: 0 }, uIndoor: { value: 0 }, uSummer: { value: 0 }, uSlick: { value: 0 }, uHD: S.HD };
    this.rtS = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
    this.quad.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad.frustumCulled = false; this.qs.add(this.quad);
    const L = () => Array.from({ length: MAXL }, () => new THREE.Vector4());
    this.mLight = raw(S.fsq, S.lightFS, { g0: { value: null }, g1: { value: null }, gD: { value: null }, uSh: { value: this.rtS.depthTexture }, uInv: { value: new THREE.Matrix4() }, uShM: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uSun: { value: this.env.sun }, uSunC: { value: this.env.sunC }, uSky: { value: this.env.sky }, uGnd: { value: this.env.gnd }, uFog: { value: this.env.fog }, uL: { value: L() }, uLC: { value: L() }, uLN: { value: 0 }, uTime: this.world.uTime!, uShOn: { value: 1 }, uFogK: { value: 0 }, uNight: { value: 0 }, uFocus: { value: new THREE.Vector4() } }, { depthTest: false, depthWrite: false });
    this.mBlur = raw(S.fsq, S.blurFS, { t: { value: null }, uD: { value: new THREE.Vector2() } }, { depthTest: false, depthWrite: false });
    this.mGrade = raw(S.fsq, S.gradeFS, { t: { value: null }, b: { value: null }, gi: { value: null }, uTime: this.world.uTime!, uNight: { value: 0 }, uCold: { value: 0 }, uFade: { value: 1 }, uHurt: { value: this.env.hurt }, uAir: { value: this.env.air }, uPx: { value: new THREE.Vector2() } }, { depthTest: false, depthWrite: false });
    this.mBlit = raw(S.fsq, S.blitFS, { t: { value: null }, uR: { value: new THREE.Vector4(0, 0, 1, 1) } }, { depthTest: false, depthWrite: false });
    this.mDown = raw(S.fsq, S.downFS, { t: { value: null }, uD: { value: new THREE.Vector2() } }, { depthTest: false, depthWrite: false }); this.mSmooth = raw(S.fsq, S.smoothFS, { t: { value: null } }, { depthTest: false, depthWrite: false });
    this.mVeil = raw(S.fsq, S.veilMixFS, { tV: { value: null }, gD: { value: null }, g1: { value: null }, uCols: { value: SLOT.slice(0, 4).map((c) => { const q = new THREE.Color(c); return new THREE.Vector3(q.r, q.g, q.b); }) } }, { transparent: true, depthTest: false, depthWrite: false });
    this.scene.add(this.mapGroup, this.actors); this.scene.matrixWorldAutoUpdate = true; this.resize();
  }

  /** With nobody in the fourth seat, its outline is lent to whoever you are fighting. */
  veilFoe() { (this.mVeil.uniforms.uCols!.value as THREE.Vector3[])[3]!.set(1, 0.42, 0.34); }

  /** Settings that change the size of what is drawn into. */
  look(smooth: boolean, quality: number) { const was = this.smooth !== smooth || (smooth && this.quality !== quality); this.smooth = smooth; this.quality = quality; if (was) this.resize(); }
  /** Internal height sits near 360 lines whatever the panel is; upscale is always a whole number. */
  resize() {
    const dpr = window.devicePixelRatio || 1, w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr));
    const target = innerHeight < 480 ? 300 : 360; this.scale = Math.max(1, Math.round(h / target)); if (w / this.scale > 1100) this.scale = Math.ceil(w / 1100);
    this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); this.canvas.style.width = innerWidth + "px"; this.canvas.style.height = innerHeight + "px";
    this.lw = Math.ceil(w / this.scale) + 2; this.lh = Math.ceil(h / this.scale) + 2; let W = this.lw, H = this.lh; this.ss = 1; S.HD.value = 0;
    // Smooth: lw and lh go on counting art pixels, for everything that measures the view by them; only the targets get finer. Twice the screen if there is room, else the screen itself, else what the budget allows.
    if (this.smooth) { const f = Math.sqrt([1e6, 3.7e6, 8.4e6][this.quality]! / (w * h)), k = f >= 2 ? 2 : Math.min(1, f); this.lw = w / this.scale; this.lh = h / this.scale; W = Math.max(2, Math.round(w * k)); H = Math.max(2, Math.round(h * k)); this.ss = W / this.lw; S.HD.value = Math.max(1, this.ss); }
    for (const r of [this.rtV, this.rtG, this.rtL, this.rtB1, this.rtB2, this.rtF]) r?.dispose();
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const;
    this.rtG = new THREE.WebGLRenderTarget(W, H, { count: 2, ...near, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.rtL = new THREE.WebGLRenderTarget(W, H, { count: 2, ...near, type: THREE.HalfFloatType, depthBuffer: false }); this.rtL.textures[1]!.minFilter = this.rtL.textures[1]!.magFilter = THREE.LinearFilter;
    const bw = this.lw >> 1, bh = this.lh >> 1; for (const k of ["rtB1", "rtB2"] as const) this[k] = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rtV = new THREE.WebGLRenderTarget(W, H, { ...near, type: THREE.HalfFloatType, depthBuffer: false });
    this.rtF = new THREE.WebGLRenderTarget(W, H, { ...near, depthBuffer: false }); if (this.smooth) this.rtF.texture.minFilter = this.rtF.texture.magFilter = THREE.LinearFilter; this.lastCull.x = 1e9;
  }
  get ppm() { return PPM * this.zoom; }
  /** World point to CSS pixels. */
  project(x: number, y: number, z: number): [number, number] {
    const k = this.ppm, sx = (x - this.focus.x) * k, sy = ((z - this.focus.z) * Math.sin(this.elev) - (y - this.focus.y) * Math.cos(this.elev)) * k, d = this.scale / (window.devicePixelRatio || 1);
    return [innerWidth / 2 + sx * d, innerHeight / 2 + sy * d];
  }
  /** CSS pixels to the ground plane at height y. */
  unproject(cx: number, cy: number, y = this.focus.y): [number, number] {
    const d = this.scale / (window.devicePixelRatio || 1), k = this.ppm; return [this.focus.x + (cx - innerWidth / 2) / d / k, this.focus.z + ((cy - innerHeight / 2) / d / k + (y - this.focus.y) * Math.cos(this.elev)) / Math.sin(this.elev)];
  }
  viewW() { return this.lw / this.ppm; } viewH() { return this.lh / this.ppm / Math.sin(this.elev); }

  setMap(m: GameMap, heat: Uint8Array) {
    this.map = m; this.heatTex.dispose(); this.heatData = heat; this.heatTex = new THREE.DataTexture(heat, m.size, m.size, THREE.RGBAFormat); this.heatTex.minFilter = this.heatTex.magFilter = THREE.LinearFilter; this.heatTex.needsUpdate = true; this.world.uHeat!.value = this.heatTex; this.world.uSize!.value = m.size; this.world.uIndoor!.value = m.indoor ? 1 : 0;
    this.stampCam.left = 0; this.stampCam.right = m.size; this.stampCam.top = m.size; this.stampCam.bottom = 0; this.stampCam.updateProjectionMatrix();
    this.gl.setRenderTarget(this.rtT); this.gl.setClearColor(0, 1); this.gl.clear();
    this.mapGroup.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.mapGroup.clear(); this.insts.clear(); this.buckets.clear(); this.grass = []; this.chunks = [];
    this.buildTerrain(m); this.buildProps(m); this.lastCull.x = 1e9;
  }
  /** The land goes on past the edge of the map, so no camera ever looks at nothing. */
  private skirt(m: GameMap, mat: THREE.Material) {
    if (m.indoor) return; const S = m.size, n = m.hn, out = [-1.5, 0, 3, 7, 13, 22, 34], p: number[] = [], no: number[] = [], sp: number[] = [], ix: number[] = []; const at = (x: number, z: number) => clamp(Math.round(z * HRES), 0, n - 1) * n + clamp(Math.round(x * HRES), 0, n - 1);
    const strip = (len: number, f: (u: number, o: number) => [number, number], flip: boolean) => { const b = p.length / 3, k = out.length, c = Math.floor(len / 2); for (let i = 0; i <= c; i++) for (const o of out) { const [x, z] = f(i * 2, o), q = at(x, z), y = m.hgt[q]! + (o < 0 ? -0.3 : o ? (fbm(x / 9, z / 9, 77) - 0.5) * Math.min(1, o / 7) * 2.6 : 0); p.push(x, y, z); const e = 0.8, w = clamp(o / 7, 0, 1) * 2.6, hx = (fbm((x + e) / 9, z / 9, 77) - fbm((x - e) / 9, z / 9, 77)) * w / (2 * e), hz = (fbm(x / 9, (z + e) / 9, 77) - fbm(x / 9, (z - e) / 9, 77)) * w / (2 * e), l = Math.hypot(hx, 1, hz); no.push(-hx / l, 1 / l, -hz / l); for (let s = 0; s < 4; s++) sp.push(m.splat[q * 4 + s]!); } for (let i = 0; i < c; i++) for (let j = 0; j < k - 1; j++) { const a = b + i * k + j, d = a + k; if (flip) ix.push(a, a + 1, d, d, a + 1, d + 1); else ix.push(a, d, a + 1, d, d + 1, a + 1); } };
    const E = S - 1 / HRES * 0; strip(S + 68, (u, o) => [u - 34, E + o - 0.02], true); strip(S + 68, (u, o) => [u - 34, -o + 0.02], false); strip(S, (u, o) => [-o + 0.02, u], true); strip(S, (u, o) => [E + o - 0.02, u], false);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(no, 3)); g.setAttribute("splat", new THREE.Uint8BufferAttribute(sp, 4, true)); g.setIndex(ix); const me = new THREE.Mesh(g, mat); me.frustumCulled = false; this.mapGroup.add(me);
  }
  private buildTerrain(m: GameMap) {
    const mat = raw(S.terrainVS, S.terrainFS, this.world), n = m.hn, C = 32; this.waterMat = raw(S.waterVS, S.waterFS, { ...this.world, uBeast: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) }, uBeastOn: { value: 0 }, uWake: { value: 0 } });
    this.grassMat = raw(S.grassVS, S.grassFS, { ...this.world, uPush: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } }, { side: THREE.DoubleSide });
    const R = new Rng(5), blade = new THREE.BufferGeometry(); blade.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); blade.setIndex([0, 1, 2, 0, 2, 3]);
    const N = (xi: number, zi: number, o: number[]) => { const a = (x: number, z: number) => m.hgt[clamp(z, 0, n - 1) * n + clamp(x, 0, n - 1)]!; const dx = a(xi + 1, zi) - a(xi - 1, zi), dz = a(xi, zi + 1) - a(xi, zi - 1), l = Math.hypot(dx, 1, dz); o.push(-dx / l, 1 / l, -dz / l); };
    this.skirt(m, mat);
    for (let cz = 0; cz < n - 1; cz += C) for (let cx = 0; cx < n - 1; cx += C) {
      const p: number[] = [], no: number[] = [], sp: number[] = [], ix: number[] = [], w = Math.min(C, n - 1 - cx), h = Math.min(C, n - 1 - cz); let dry = false;
      for (let z = 0; z <= h; z++) for (let x = 0; x <= w; x++) { const xi = cx + x, zi = cz + z, i = zi * n + xi; const y = m.hgt[i]!; if (y > -1.8) dry = true; { /* banks wander a little: the ground was cut on a grid and should not look it */ const X = xi / HRES, Z = zi / HRES, k = y > -0.6 && y < 0.45 ? Math.min(1, (0.45 - y) * 3, (y + 0.6) * 4) * 0.46 : 0; p.push(X + k * (Math.sin(Z * 1.7 + Math.sin(X * 0.9) * 1.4) * 0.6 + Math.sin(Z * 3.9 + X * 0.6) * 0.4), y, Z + k * (Math.sin(X * 1.6 + Math.sin(Z * 0.8 + 2) * 1.4) * 0.6 + Math.sin(X * 3.7 - Z * 0.7) * 0.4)); } N(xi, zi, no); for (let k = 0; k < 4; k++) sp.push(m.splat[i * 4 + k]!); }
      for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const a = z * (w + 1) + x, b = a + 1, c = a + w + 1, d = c + 1; const ya = p[a * 3 + 1]!, yb = p[b * 3 + 1]!, yc = p[c * 3 + 1]!, yd = p[d * 3 + 1]!; if (Math.abs(ya - yd) < Math.abs(yb - yc)) ix.push(a, c, d, a, d, b); else ix.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(no, 3)); g.setAttribute("splat", new THREE.Uint8BufferAttribute(sp, 4, true)); g.setIndex(ix);
      const X = (cx + w / 2) / HRES, Z = (cz + h / 2) / HRES; if (dry) { const me = new THREE.Mesh(g, mat); me.frustumCulled = false; this.mapGroup.add(me); this.chunks.push({ m: me, x: X, z: Z }); }
      // water plane for this chunk
      const wp: number[] = [], wi: number[] = []; for (let z = cz / HRES; z < (cz + h) / HRES; z++) for (let x = cx / HRES; x < (cx + w) / HRES; x++) { let any = false; for (let b = -1; b <= 1 && !any; b++) for (let a = -1; a <= 1; a++) if (m.isWater(x + a, z + b) || m.bed(x + 0.5 + a * 0.6, z + 0.5 + b * 0.6) < 0.02) any = true; if (!any) continue; const o = wp.length / 3; wp.push(x, 0, z, x + 1, 0, z, x + 1, 0, z + 1, x, 0, z + 1); wi.push(o, o + 2, o + 1, o, o + 3, o + 2); }
      if (wi.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); const me = new THREE.Mesh(wg, this.waterMat); me.frustumCulled = false; this.mapGroup.add(me); this.chunks.push({ m: me, x: X, z: Z }); }
      // tufts
      if (!m.indoor) { const gp: number[] = [], gk: number[] = []; for (let k = 0; k < (w * h) / 1.15; k++) { const x = (cx + R.next() * w) / HRES, z = (cz + R.next() * h) / HRES, i = Math.round(z * HRES) * n + Math.round(x * HRES), den = m.splat[i * 4 + 3]! / 255, y = m.bed(x, z); if (y < 0.12 || R.next() > den * 1.15 || m.splat[i * 4 + 1]! > 170 || (m.id === "vale" && x > 120.7 && x < 125.7 && z > 149.5 && z < 152.5)) continue; /* nobody lets grass grow on the turnips */ gp.push(x, y, z, 1); gk.push(R.next()); }
        if (gk.length) { const gg = new THREE.InstancedBufferGeometry(); gg.index = blade.index; gg.setAttribute("position", blade.getAttribute("position")); gg.setAttribute("iG", new THREE.InstancedBufferAttribute(new Float32Array(gp), 4)); gg.setAttribute("iK", new THREE.InstancedBufferAttribute(new Float32Array(gk), 1)); gg.instanceCount = gk.length; const me = new THREE.Mesh(gg, this.grassMat); me.frustumCulled = false; me.layers.set(1); this.mapGroup.add(me); this.grass.push({ m: me, x: X, z: Z }); } }
    }
  }
  private propGeo = new Map<string, THREE.BufferGeometry[]>();
  geoFor(t: string) { let g = this.propGeo.get(t); if (!g) { const b = PROPS[t]; if (!b) { console.warn("no prop", t); return []; } g = b.map((f, i) => { const k = new Kit(i * 31 + 7); f(k); return k.geo(); }); this.propGeo.set(t, g); } return g; }
  private buildProps(m: GameMap) {
    this.fades = new Float32Array(m.props.length).fill(1); this.hidden.clear(); const counts = new Map<string, number>();
    m.props.forEach((p, i) => { const k = (p.z >> 4) * 64 + (p.x >> 4); (this.buckets.get(k) ?? this.buckets.set(k, []).get(k)!).push(i); const key = p.t + "#" + (p.seed % (PROPS[p.t]?.length ?? 1)); counts.set(key, (counts.get(key) ?? 0) + 1); });
    this.propMat ??= raw(S.solidVS("#define INST"), S.solidFS("#define INST"), { ...this.world, uPeep: { value: this.peep } }, { side: THREE.DoubleSide });
    for (const [key, c] of counts) { const [t, v] = key.split("#") as [string, string]; const src = this.geoFor(t)[+v]; if (!src) continue; const cap = Math.min(c, 420), g = new THREE.InstancedBufferGeometry(); for (const a of ["position", "normal", "color", "aux"]) g.setAttribute(a, src.getAttribute(a)); const pos = new Float32Array(cap * 4), par = new Float32Array(cap * 4), ap = new THREE.InstancedBufferAttribute(pos, 4), aq = new THREE.InstancedBufferAttribute(par, 4); ap.setUsage(THREE.DynamicDrawUsage); aq.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iPos", ap); g.setAttribute("iPar", aq); g.instanceCount = 0; const me = new THREE.Mesh(g, this.propMat); me.frustumCulled = false; this.mapGroup.add(me); this.insts.set(key, { mesh: me, geo: g, pos, par, ap, aq, n: 0 }); }
  }
  peep = Array.from({ length: 8 }, () => new THREE.Vector4());
  private propMat?: THREE.RawShaderMaterial;
  invalidate() { this.lastCull.x = 1e9; }
  private cull() {
    const f = this.focus, w = this.viewW() / 2 + 5, h = this.viewH() / 2; const moved = hyp(f.x - this.lastCull.x, f.z - this.lastCull.z) > 1 || Math.abs(w - this.lastCull.w) > 0.5;
    for (const c of this.chunks) c.m.visible = Math.abs(c.x - f.x) < w + 13 && c.z - f.z > -h - 14 && c.z - f.z < h + 22; for (const c of this.grass) c.m.visible = Math.abs(c.x - f.x) < w + 6 && c.z - f.z > -h - 9 && c.z - f.z < h + 13;
    if (!moved) return; this.lastCull = { x: f.x, z: f.z, w }; for (const i of this.insts.values()) i.n = 0;
    const X0 = (f.x - w - 4) >> 4, X1 = (f.x + w + 4) >> 4, Z0 = (f.z - h - 5) >> 4, Z1 = (f.z + h + 13) >> 4;
    for (let bz = Z0; bz <= Z1; bz++) for (let bx = X0; bx <= X1; bx++) for (const i of this.buckets.get(bz * 64 + bx) ?? []) {
      if (this.hidden.has(i)) continue; const p = this.map.props[i]!; const q = this.insts.get(p.t + "#" + (p.seed % (PROPS[p.t]?.length ?? 1))); if (!q || q.n * 4 >= q.pos.length) continue; const o = q.n++ * 4; q.pos[o] = p.x; q.pos[o + 1] = p.y ?? this.map.bed(p.x, p.z) - 0.04; q.pos[o + 2] = p.z; q.pos[o + 3] = p.s; q.par[o] = p.r; q.par[o + 1] = 1 + (p.seed % 251); q.par[o + 2] = this.fades[i]!; q.par[o + 3] = SLIM.has(p.t) || (this.thin && ROOF.has(p.t)) ? 1 : 0;
    }
    for (const i of this.insts.values()) { i.geo.instanceCount = i.n; i.mesh.visible = i.n > 0; i.ap.needsUpdate = i.aq.needsUpdate = true; }
  }
  /** Dither tall things that stand between a point and the camera. */
  /** On a siege night a whole roof goes thin, not only a hole round whoever is nearest: there are a dozen of them behind it. */
  thin = false;
  updateFades(pts: { x: number; y: number; z: number; r?: number }[], dt: number, more: { x: number; y: number; z: number; r?: number }[] = [], thin = false) {
    if (thin !== this.thin) { this.thin = thin; this.lastCull.x = 1e9; }
    this.peep.forEach((v, i) => { const p = pts[i]; if (!p) { v.z = 0; return; } const k = this.ppm, q = this.ss; v.set((this.lw / 2 + (p.x - this.focus.x) * k) * q, (this.lh / 2 - ((p.z - this.focus.z) * Math.sin(this.elev) - (p.y + 0.85 - this.focus.y) * Math.cos(this.elev)) * k) * q, (p.r ?? 60) * this.zoom * q, 0); });
    let ch = false; const want = new Set<number>(); const tan = Math.cos(this.elev) / Math.sin(this.elev);
    for (const p of more.length ? pts.concat(more) : pts) for (let bz = (p.z - 2) >> 4; bz <= (p.z + 12) >> 4; bz++) for (let bx = (p.x - 4) >> 4; bx <= (p.x + 4) >> 4; bx++) for (const i of this.buckets.get(bz * 64 + bx) ?? []) { const q = this.map.props[i]!; const H = TALL[q.t]; if (!H) continue; const dz = q.z + (q.bz ?? 0) - p.z, dx = Math.abs(q.x - p.x); if (dz > -0.2 && dz < H[0] * q.s * tan * 0.95 + (q.bz ?? 0) && dx < H[1] * q.s + 0.4) want.add(i); }
    for (const i of this.fading) if (!want.has(i)) { this.fades[i] = Math.min(1, this.fades[i]! + dt * 4); ch = true; if (this.fades[i]! >= 1) this.fading.delete(i); }
    for (const i of want) { this.fading.add(i); const v = Math.max(this.map.props[i]!.t === "greathearth" ? Math.min(0.76, this.fades[i]!) : 0, this.fades[i]! - dt * 6); if (v !== this.fades[i]) { this.fades[i] = v; ch = true; } } if (ch) this.lastCull.x = 1e9;
  }
  private fading = new Set<number>();

  private pass(m: THREE.Material, rt: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.gl.setRenderTarget(rt); this.gl.render(this.qs, this.qc); }
  render(time: number) {
    const g = this.gl, k = this.ppm, se = Math.sin(this.elev), ce = Math.cos(this.elev); g.info.reset(); this.world.uTime!.value = time % 3600;
    // Snap the camera to whole low-res pixels and hand the remainder to the upscale. The smooth picture goes exactly where it is pointed.
    const u = this.focus.x * k, v = (this.focus.z * se - this.focus.y * ce) * k, us = this.smooth ? u : Math.round(u), vs = this.smooth ? v : Math.round(v); this.sub.x = u - us; this.sub.y = v - vs; const fx = us / k, fzv = vs / k;
    const D = 90, c = this.cam; c.left = -this.lw / 2 / k; c.right = this.lw / 2 / k; c.top = this.lh / 2 / k; c.bottom = -this.lh / 2 / k; c.near = 1; c.far = D * 2; c.updateProjectionMatrix();
    const cz = fzv / se; c.position.set(fx, D * se, cz + D * ce); c.rotation.set(-this.elev, 0, 0); c.updateMatrixWorld(true); c.layers.enableAll();
    this.cull();
    // sun
    const sun = this.env.sun.normalize(), shOn = this.env.sunC.r + this.env.sunC.g + this.env.sunC.b > 0.05 && this.quality > 0;
    if (shOn) { /* the holes round people are cut in the camera's picture, not in the sun's */ const holes = this.smooth ? this.peep.map((v) => v.z) : null; if (holes) for (const v of this.peep) v.z = 0; const q = this.sunCam, ex = Math.max(this.viewW() / 2 + 5, this.viewH() / 2 + 11); q.left = -ex; q.right = ex; q.top = ex; q.bottom = -ex; q.near = 1; q.far = 140; q.updateProjectionMatrix(); const tx = (ex * 2) / 2048, r = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3().crossVectors(sun, r).normalize(); r.crossVectors(up, sun).normalize(); const f = new THREE.Vector3(fx, this.focus.y, this.focus.z - 1), a = Math.round(f.dot(r) / tx) * tx, b = Math.round(f.dot(up) / tx) * tx, w = f.dot(sun); const t = new THREE.Vector3().addScaledVector(r, a).addScaledVector(up, b).addScaledVector(sun, w); q.position.copy(t).addScaledVector(sun, 70); q.up.copy(up); q.lookAt(t); q.updateMatrixWorld(true); q.layers.set(0); g.setRenderTarget(this.rtS); g.setClearColor(0, 1); g.clear(); g.render(this.scene, q); if (holes) this.peep.forEach((v, i) => (v.z = holes[i]!)); this.mLight.uniforms.uShM!.value.multiplyMatrices(q.projectionMatrix, q.matrixWorldInverse); }
    g.setRenderTarget(this.rtG); g.setClearColor(0x0a0d14, 0); g.clear(); g.render(this.scene, c);
    // lights: keep the most important
    const L = this.lights, hw = this.viewW() / 2, hh = this.viewH() / 2; const vis = L.filter((l) => Math.abs(l.x - fx) < hw + l.r && Math.abs(l.z - this.focus.z) < hh + l.r + 2); if (vis.length > MAXL) vis.sort((a, b) => (b.pr ?? 0) - (a.pr ?? 0) || hyp(a.x - fx, a.z - this.focus.z) - hyp(b.x - fx, b.z - this.focus.z)); const n = Math.min(this.quality > 1 ? MAXL : this.quality ? 14 : 7, MAXL, vis.length), U = this.mLight.uniforms;
    for (let i = 0; i < n; i++) { const l = vis[i]!; U.uL!.value[i].set(l.x, l.y, l.z, l.r); U.uLC!.value[i].set(l.c[0], l.c[1], l.c[2], 0); }
    U.uLN!.value = n; U.g0!.value = this.rtG.textures[0]; U.g1!.value = this.rtG.textures[1]; U.gD!.value = this.rtG.depthTexture; U.uInv!.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); U.uShOn!.value = shOn ? 1 : 0; U.uFogK!.value = this.env.fogK; U.uFocus!.value.set(this.focus.x, this.focus.y, this.focus.z, Math.max(hw, hh)); U.uNight!.value = this.env.night;
    this.pass(this.mLight, this.rtL); this.onFx?.(this.rtG.depthTexture!, 1 / this.rtG.width, 1 / this.rtG.height, 1 / this.lw, 1 / this.lh); if (this.veils.children.length) { g.setRenderTarget(this.rtV); g.setClearColor(0xffffff, 1); g.clear(); g.render(this.veils, c); const V = this.mVeil.uniforms; V.tV!.value = this.rtV.texture; V.gD!.value = this.rtG.depthTexture; V.g1!.value = this.rtG.textures[1]; this.pass(this.mVeil, this.rtL); } g.setRenderTarget(this.rtL); g.render(this.fx, c);
    let glow = this.rtL.textures[1]!; if (this.smooth) { const D = this.mDown.uniforms; D.t!.value = glow; D.uD!.value.set(1 / this.rtB2.width, 1 / this.rtB2.height); this.pass(this.mDown, this.rtB2); glow = this.rtB2.texture; }
    const B = this.mBlur.uniforms; B.t!.value = glow; B.uD!.value.set(1.5 / this.rtB1.width, 0); this.pass(this.mBlur, this.rtB1); B.t!.value = this.rtB1.texture; B.uD!.value.set(0, 1.5 / this.rtB1.height); this.pass(this.mBlur, this.rtB2); B.t!.value = this.rtB2.texture; B.uD!.value.set(3.5 / this.rtB1.width, 0); this.pass(this.mBlur, this.rtB1); B.t!.value = this.rtB1.texture; B.uD!.value.set(0, 3.5 / this.rtB1.height); this.pass(this.mBlur, this.rtB2);
    const Q = this.mGrade.uniforms; Q.t!.value = this.rtL.textures[0]; Q.b!.value = this.rtB2.texture; Q.gi!.value = this.rtG.textures[1]; Q.uNight!.value = this.env.night; Q.uCold!.value = this.env.cold; Q.uFade!.value = this.env.fade; this.pass(this.mGrade, this.rtF);
    if (this.smooth) { this.mSmooth.uniforms.t!.value = this.rtF.texture; this.pass(this.mSmooth, null); this.stats.draws = g.info.render.calls; this.stats.tris = g.info.render.triangles; return; }
    const w = this.canvas.width / this.scale / this.lw, h = this.canvas.height / this.scale / this.lh; this.mBlit.uniforms.t!.value = this.rtF.texture; this.mBlit.uniforms.uR!.value.set((1 - w) / 2 + this.sub.x / this.lw, (1 - h) / 2 - this.sub.y / this.lh, w, h); this.pass(this.mBlit, null);
    this.stats.draws = g.info.render.calls; this.stats.tris = g.info.render.triangles;
  }
  /** Sizes come twice: of a rendered pixel, and of an art pixel. */
  onFx?: (depth: THREE.DepthTexture, px: number, py: number, ax: number, ay: number) => void;
  /** Draws queued stamps (footprints, drags) into the trail texture; fade lets snow fill them again. */
  stamp() { this.gl.setRenderTarget(this.rtT); this.gl.render(this.stampScene, this.stampCam); }
}
export { raw };
const SLIM = new Set(["pine", "birch", "apple", "deadtree", "headframe", "banner", "column", "standing", "stalag", "watchtower", "palisade"]);
const ROOF = new Set(["house", "house2", "longhouse", "cottage", "lodge", "boathouse", "shed"]);
const TALL: Record<string, [number, number]> = { headframe: [9.6, 2.6], dome: [7, 4.2], oldglass: [7.2, 4], spoil: [2.8, 2.8], banner: [3.4, 0.8], pine: [5.6, 1.3], birch: [4.6, 1.5], apple: [3, 1.5], deadtree: [3.4, 1], house: [4.6, 3.6], house2: [4.2, 3.2], longhouse: [5, 4.6], cottage: [3.6, 2.8], lodge: [4.2, 3.4], boathouse: [4.2, 3.4], shed: [2.8, 2.2], minehead: [3.8, 3.4], belltower: [8.5, 2.6], watchtower: [7.4, 2.2], greathearth: [3.4, 1.8], column: [3.1, 0.7], iceplug: [2.4, 1.8], stalag: [2, 0.7], standing: [2.6, 0.7], palisade: [2, 0.9] };
void damp; void smooth;
