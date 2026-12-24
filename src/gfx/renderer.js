// BAD PENNY — renderer, camera, lights, post-processing chain, quality scaling.
import * as THREE from 'three/webgpu';
import { pass, uniform, vec2, vec3, vec4, float, screenUV, length, smoothstep, normalize, abs, max, time, fract, sin, dot, mix } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { anamorphic } from 'three/addons/tsl/display/AnamorphicNode.js';
import { S } from '../core/save.js';

const QUALITY = {
  low:    { dpr: 1.0,  scale: 0.8, particles: 0.4, bloom: 0.75, stars: 500,  octaves: 3, simHz: 60 },
  medium: { dpr: 1.25, scale: 1.0, particles: 0.7, bloom: 0.9,  stars: 900,  octaves: 4, simHz: 120 },
  high:   { dpr: 1.5,  scale: 1.0, particles: 1.0, bloom: 1.0,  stars: 1400, octaves: 5, simHz: 120 },
  ultra:  { dpr: 2.0,  scale: 1.0, particles: 1.6, bloom: 1.05, stars: 2200, octaves: 6, simHz: 120 },
};
const LIGHTS = 6;
const SHOCKS = 4;

export const gfx = {
  renderer: null, scene: null, camera: null, post: null,
  q: QUALITY.high, qName: 'high', backend: '',
  w: 1, h: 1, dynScale: 1,
  // camera state (world units)
  cam: { x: 0, y: 0, h: 46, th: 46, tilt: 0.2, shake: 0, kx: 0, ky: 0, roll: 0, ox: 0, oy: 0 },
  lights: [], shocks: [],
  u: {},
  _ft: 16, _ftN: 0, _lastAdj: 0,

  resolveQuality() {
    let q = S.settings.quality;
    if (!QUALITY[q]) {
      const mobile = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
      const cores = navigator.hardwareConcurrency || 4;
      q = mobile ? (cores >= 8 ? 'medium' : 'low') : (cores >= 8 ? 'high' : 'medium');
    }
    this.qName = q; this.q = QUALITY[q];
    return q;
  },

  async init(canvas) {
    this.resolveQuality();
    const forceWebGL = S.settings.renderer === 'webgl' || /[?&]gl=1/.test(location.search);
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, forceWebGL });
    this.renderer = renderer;
    await renderer.init();
    this.backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(0x020308);
    const camera = (this.camera = new THREE.PerspectiveCamera(36, 1, 1, 1500));
    camera.up.set(0, 1, 0);

    // lighting: warm key "sun", cool rim, soft fill; pooled point lights for flashes (count is constant => no shader rebuilds)
    const sun = new THREE.DirectionalLight(0xfff1dc, 3.3); sun.position.set(-0.55, 0.5, 0.75); scene.add(sun); this.sun = sun;
    const rim = new THREE.DirectionalLight(0x3d6bff, 1.5); rim.position.set(0.7, -0.6, 0.25); scene.add(rim); this.rim = rim;
    const hemi = new THREE.HemisphereLight(0x8fa3c8, 0x1a1420, 0.42); hemi.position.set(0, 0, 1); scene.add(hemi); this.hemi = hemi;
    const sl = (this.shipLight = new THREE.PointLight(0x70ffe0, 0, 26, 1.7)); scene.add(sl);
    for (let i = 0; i < LIGHTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 60, 1.6); l.position.set(0, 0, 4); scene.add(l); this.lights.push({ l, t: 0, dur: 1, i0: 0 }); }

    // image-based light: a tiny procedural "studio in space" so metal hulls catch warm key / cool rim reflections when you zoom in
    if (this.qName !== 'low' && !/[?&]noenv=1/.test(location.search)) {
      try {
        const es = new THREE.Scene(); es.background = new THREE.Color(0x05070c);
        const card = (col, x, y, z, sx, sy, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
        card(0xfff0dc, -6, 5, 7, 7, 5, 5.0);   // warm key (matches the sun)
        card(0x3d6bff, 7, -6, 2, 6, 6, 2.2);   // cool rim
        card(0x30c8c0, 0, -8, -4, 10, 4, 0.8); // teal bounce from below
        card(0xffffff, 0, 0, 10, 2.5, 2.5, 1.6); // small top highlight
        const pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(es, 0.03).texture; scene.environmentIntensity = 0.4;
      } catch (e) { console.warn('env map skipped', e); }
    }

    // ── post chain ────────────────────────────────────────────────────────
    const u = this.u;
    u.aspect = uniform(1);
    u.chroma = uniform(0);
    u.vignette = uniform(0.55);
    u.flash = uniform(new THREE.Color(0, 0, 0));
    u.flashAmt = uniform(0);
    u.grain = uniform(0.035);
    u.sat = uniform(1.0);
    u.fadeAmt = uniform(0);
    u.shock = []; for (let i = 0; i < SHOCKS; i++) { u.shock.push(uniform(new THREE.Vector4(0.5, 0.5, 0, 0))); this.shocks.push({ t: 1, dur: 1, x: 0, y: 0, str: 0, size: 1 }); }

    const scenePass = pass(scene, camera);
    const sceneTex = scenePass.getTextureNode();
    const asp = vec2(u.aspect, 1);
    let duv = vec2(0, 0);
    for (let i = 0; i < SHOCKS; i++) {
      const s = u.shock[i];
      const d = screenUV.sub(s.xy).mul(asp);
      const dist = length(d);
      const w = float(1).sub(smoothstep(0.0, 0.07, abs(dist.sub(s.z)))).mul(s.w);
      duv = duv.add(normalize(d.add(1e-5)).mul(w).mul(-0.035));
    }
    const uvD = screenUV.add(duv);
    const cdir = uvD.sub(0.5).mul(u.chroma);
    const cr = sceneTex.sample(uvD.add(cdir)).r;
    const cg = sceneTex.sample(uvD).g;
    const cb = sceneTex.sample(uvD.sub(cdir)).b;
    let col = vec3(cr, cg, cb);
    const bloomNode = bloom(sceneTex, 0.9, 0.62, 1.3); // threshold above lit-white hulls: only true HDR (emissives, shots, fire) blooms
    this.bloomNode = bloomNode;
    col = col.add(bloomNode.rgb);
    // anamorphic streaks: the brightest things on screen (shots, novas, the Lantern) throw thin horizontal flares, like a film lens
    u.flare = uniform(0.0);
    if (this.qName === 'high' || this.qName === 'ultra') { try { const an = anamorphic(sceneTex, float(3.4), float(2.4), 24); an.resolutionScale = 0.35; this.flareNode = an; col = col.add(an.rgb.mul(vec3(0.55, 0.75, 1.0)).mul(u.flare)); u.flare.value = 0.15; } catch (e) { console.warn('flares off', e); } }
    // saturation
    const lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(lum), col, u.sat);
    // vignette + damage/heal tint at the edges
    const vd = length(screenUV.sub(0.5).mul(vec2(1.15, 1.35)));
    const vig = smoothstep(0.35, 1.05, vd);
    col = col.mul(float(1).sub(vig.mul(u.vignette)));
    col = col.add(u.flash.mul(u.flashAmt).mul(vig.mul(1.5).add(0.025)));
    // film grain
    const n = fract(sin(dot(screenUV.add(fract(time)), vec2(12.9898, 78.233))).mul(43758.5453));
    col = col.add(n.sub(0.5).mul(u.grain).mul(max(float(0.25), float(1).sub(lum))));
    col = col.mul(float(1).sub(u.fadeAmt));
    const post = (this.post = new THREE.PostProcessing(renderer));
    post.outputNode = vec4(col, 1);

    this.resize();
    addEventListener('resize', () => this.resize());
    return this;
  },

  setQuality(name) { S.settings.quality = name; this.resolveQuality(); this.dynScale = 1; this.resize(); },

  resize() {
    const w = innerWidth, h = innerHeight;
    this.w = w; this.h = h;
    const dpr = Math.min(devicePixelRatio || 1, this.q.dpr) * this.q.scale * this.dynScale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the vertical view comparable on ultrawide; on portrait screens widen the fov so the play area stays usable
    this.camera.fov = w / h < 1 ? 36 * Math.min(1.9, 1 / (w / h)) * 0.72 : 36;
    this.camera.updateProjectionMatrix();
    this.u.aspect.value = w / h;
    if (this.bloomNode) this.bloomNode.strength.value = 0.9 * this.q.bloom;
  },

  /** Dynamic resolution: nudge render scale to hold frame time. */
  perf(dtMs, now) {
    this._ft += (dtMs - this._ft) * 0.05;
    if (now - this._lastAdj < 1500) return;
    if (S.settings.quality !== 'auto') return;
    if (this._ft > 21 && this.dynScale > 0.55) { this.dynScale = Math.max(0.55, this.dynScale - 0.1); this._lastAdj = now; this.resize(); }
    else if (this._ft < 12.5 && this.dynScale < 1) { this.dynScale = Math.min(1, this.dynScale + 0.05); this._lastAdj = now + 2500; this.resize(); }
  },

  // ── camera ─────────────────────────────────────────────────────────────
  updateCamera(dt) {
    const c = this.cam, cam = this.camera;
    if (c.slowT > 0) c.slowT -= dt;
    c.h += (c.th - c.h) * Math.min(1, dt * (c.slowT > 0 ? 1.5 : 5));
    c.shake = Math.max(0, c.shake - dt * 1.9);
    const sh = c.shake * c.shake * S.settings.shake;
    const t = performance.now() * 0.001;
    const sx = (Math.sin(t * 61.3) + Math.sin(t * 37.1 + 1.3)) * 0.5 * sh * 1.1;
    const sy = (Math.sin(t * 53.7 + 2.1) + Math.sin(t * 41.9 + 0.4)) * 0.5 * sh * 1.1;
    c.kx *= Math.exp(-dt * 14); c.ky *= Math.exp(-dt * 14);
    const x = c.x + sx + c.kx, y = c.y + sy + c.ky;
    cam.position.set(x, y - c.h * c.tilt, c.h);
    cam.up.set(Math.sin(c.roll + sx * 0.012), Math.cos(c.roll + sx * 0.012), 0);
    cam.lookAt(x, y, 0);
    cam.updateMatrixWorld();
  },
  shake(amount) { this.cam.shake = Math.min(1.6, Math.max(this.cam.shake, amount)); },
  addShake(amount) { this.cam.shake = Math.min(1.6, this.cam.shake + amount); },
  kick(dx, dy) { this.cam.kx += dx * S.settings.shake; this.cam.ky += dy * S.settings.shake; },

  _v: new THREE.Vector3(), _ray: new THREE.Raycaster(), _plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), _ndc: new THREE.Vector2(),
  screenToWorld(sx, sy, out = { x: 0, y: 0 }) {
    this._ndc.set((sx / this.w) * 2 - 1, -(sy / this.h) * 2 + 1);
    this._ray.setFromCamera(this._ndc, this.camera);
    const p = this._ray.ray.intersectPlane(this._plane, this._v);
    if (p) { out.x = p.x; out.y = p.y; }
    return out;
  },
  worldToScreen(x, y, out = { x: 0, y: 0, behind: false }) {
    const v = this._v.set(x, y, 0).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * this.w; out.y = (-v.y * 0.5 + 0.5) * this.h; out.behind = v.z > 1;
    return out;
  },
  /** Half-extents of the visible world rectangle at z=0 (approx). */
  viewHalf() { const hh = Math.tan((this.camera.fov * Math.PI) / 360) * this.cam.h * 1.04; return { hw: hh * this.camera.aspect, hh }; },

  // ── transient effects ──────────────────────────────────────────────────
  light(x, y, color, intensity = 40, dur = 0.25, z = 3.5) {
    let best = this.lights[0], bv = 1e9;
    for (const L of this.lights) { const v = L.t >= 1 ? -1 : L.l.intensity; if (v < bv) { bv = v; best = L; } }
    best.l.color.set(color); best.l.position.set(x, y, z); best.l.intensity = intensity; best.i0 = intensity; best.t = 0; best.dur = dur;
  },
  shock(x, y, strength = 1, size = 0.5, dur = 0.55) {
    let s = this.shocks[0]; for (const k of this.shocks) if (k.t >= 1) { s = k; break; } else if (k.t > s.t) s = k;
    s.x = x; s.y = y; s.str = strength; s.size = size; s.dur = dur; s.t = 0;
  },
  flash(color, amt = 0.6) { this.u.flash.value.set(color); this._flash = Math.max(this._flash || 0, amt * S.settings.flash); },
  chroma(a) { this._chroma = Math.max(this._chroma || 0, a * S.settings.flash); },

  render(dt) {
    for (const L of this.lights) { if (L.t < 1) { L.t = Math.min(1, L.t + dt / L.dur); const k = 1 - L.t; L.l.intensity = L.i0 * k * k; } }
    const sp = { x: 0, y: 0 };
    for (let i = 0; i < SHOCKS; i++) {
      const s = this.shocks[i], u = this.u.shock[i].value;
      if (s.t < 1) {
        s.t = Math.min(1, s.t + dt / s.dur);
        this.worldToScreen(s.x, s.y, sp);
        const k = 1 - s.t;
        // radius is in screen-height units; scale with zoom so it tracks world size
        const worldR = s.size * 46 * (1 - k * k);
        const { hh } = this.viewHalf();
        u.set(sp.x / this.w, this.backendFlipY ? 1 - sp.y / this.h : sp.y / this.h, (worldR / (hh * 2)), s.str * k);
      } else u.w = 0;
    }
    this._flash = Math.max(0, (this._flash || 0) - dt * 4.2); this.u.flashAmt.value = this._flash;
    this._chroma = Math.max(0, (this._chroma || 0) - dt * 3.0); const film = S.settings.film === 'full' ? 1 : S.settings.film === 'off' ? 0 : 0.42; this.u.chroma.value = 0.0035 * film + this._chroma * 0.022; this.u.grain.value = 0.035 * film;
    this.post.render();
  },
  fade(v) { this.u.fadeAmt.value = v; },
  /** Diagnostics (?probe=1): render the scene into a tiny target and report its brightness — lets headless tests verify a backend really draws. */
  async probe() {
    const rt = new THREE.RenderTarget(64, 36);
    const r = this.renderer, tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(rt); await r.renderAsync(this.scene, this.camera); r.setRenderTarget(null); r.toneMapping = tm;
    const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, 64, 36); rt.dispose();
    let s = 0, mx = 0; for (let i = 0; i < px.length; i += 4) { const v = px[i] + px[i + 1] + px[i + 2]; s += v; if (v > mx) mx = v; }
    return { backend: this.backend, avg: +(s / (64 * 36 * 3)).toFixed(4), max: +(mx / 3).toFixed(3) };
  },
};
