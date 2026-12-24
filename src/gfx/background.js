// BAD PENNY — deep-space backdrop: procedural nebula, parallax starfield, gas giant, the Lantern anomaly glow, near dust.
import * as THREE from 'three/webgpu';
import { uniform, vec2, vec3, vec4, float, positionWorld, positionLocal, uv, mx_fractal_noise_float, mx_noise_float, smoothstep, mix, pow, saturate, length, sin, cos, time, normalWorld, normalLocal, dot, abs, max, instancedBufferAttribute, positionGeometry, mod, fract, atan, exp } from 'three/tsl';
import { gfx } from './renderer.js';
import { asteroidGeometry, MAT_ROCK } from './models.js';

export const THEMES = {
  hollow:   { a: [0.02, 0.05, 0.11], b: [0.10, 0.30, 0.36], c: [0.55, 0.22, 0.10], dust: 0.9, planet: [0.62, 0.38, 0.22], planet2: [0.25, 0.14, 0.12], px: 255, py: 120, ps: 66, sun: 0xfff1dc },
  combine:  { a: [0.03, 0.03, 0.09], b: [0.20, 0.09, 0.30], c: [0.55, 0.12, 0.26], dust: 0.7, planet: [0.62, 0.38, 0.22], planet2: [0.25, 0.14, 0.12], px: -260, py: 110, ps: 60, sun: 0xffe6f0 },
  anvil:    { a: [0.02, 0.06, 0.09], b: [0.08, 0.32, 0.30], c: [0.20, 0.45, 0.55], dust: 1.0, planet: [0.55, 0.70, 0.80], planet2: [0.15, 0.25, 0.35], px: 250, py: -130, ps: 80, sun: 0xe6f4ff },
  boneyard: { a: [0.05, 0.03, 0.03], b: [0.34, 0.16, 0.08], c: [0.16, 0.30, 0.20], dust: 1.3, planet: [0.50, 0.28, 0.18], planet2: [0.2, 0.1, 0.08], px: -250, py: -130, ps: 84, sun: 0xffd9b0 },
  lantern:  { a: [0.04, 0.02, 0.10], b: [0.30, 0.14, 0.55], c: [0.75, 0.55, 0.95], dust: 1.1, planet: [0.4, 0.3, 0.6], planet2: [0.1, 0.06, 0.2], px: 400, py: 300, ps: 60, sun: 0xe0d0ff },
  sim:      { a: [0.01, 0.04, 0.05], b: [0.04, 0.22, 0.20], c: [0.10, 0.40, 0.30], dust: 0.4, planet: [0.2, 0.5, 0.4], planet2: [0.05, 0.15, 0.12], px: 500, py: 500, ps: 10, sun: 0xd8fff0 },
};

export const bg = {
  group: null, u: {},
  init(scene) {
    const g = (this.group = new THREE.Group());
    scene.add(g);
    const u = this.u;
    u.cam = uniform(new THREE.Vector2());
    u.a = uniform(new THREE.Color(0.02, 0.05, 0.11)); u.b = uniform(new THREE.Color(0.1, 0.3, 0.36)); u.c = uniform(new THREE.Color(0.55, 0.22, 0.1));
    u.seed = uniform(0);
    u.lantern = uniform(0); // 0..1 intensity of the anomaly
    u.lanternPos = uniform(new THREE.Vector2(0, 0));
    u.pc1 = uniform(new THREE.Color(0.62, 0.38, 0.22)); u.pc2 = uniform(new THREE.Color(0.25, 0.14, 0.12));
    const oct = gfx.q.octaves;

    // ── nebula plane (far below the play plane, follows the camera with heavy parallax) ──
    const neb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicNodeMaterial());
    const wp = positionWorld.xy.mul(0.0016).add(u.cam.mul(0.00022)).add(u.seed);
    const drift = time.mul(0.004); // the sky is alive: gas folds over itself very slowly
    const warp = vec2(mx_noise_float(wp.mul(2.1).add(7.3).add(drift)), mx_noise_float(wp.mul(2.1).add(19.1).sub(drift))).mul(0.35);
    const n1 = mx_fractal_noise_float(wp.add(warp), oct, 2.1, 0.52).mul(0.5).add(0.5);
    const n2 = mx_fractal_noise_float(wp.mul(1.7).add(warp.mul(1.6)).add(31.7), Math.max(2, oct - 1), 2.2, 0.5).mul(0.5).add(0.5);
    const cloud = smoothstep(0.38, 0.85, n1);
    const wisps = pow(saturate(n2), 3.0);
    let col = mix(u.a, u.b, cloud);
    col = col.add(u.c.mul(wisps).mul(cloud.mul(0.9).add(0.1)));
    const dark = smoothstep(0.55, 0.3, mx_fractal_noise_float(wp.mul(0.9).add(53.0), 3, 2, 0.5).mul(0.5).add(0.5));
    col = col.mul(mix(float(1), float(0.25), dark));
    // the Lantern: a soft violet wound in the sky around lanternPos (world coords)
    const ld = length(positionWorld.xy.sub(u.lanternPos.mul(1.0))).mul(0.004);
    col = col.add(vec3(0.55, 0.3, 1.0).mul(exp(ld.mul(-3.4))).mul(u.lantern).mul(n1.mul(0.7).add(0.25)));
    neb.material.colorNode = col.mul(col).mul(1.7).add(col.mul(0.24));
    neb.material.depthWrite = false; neb.material.depthTest = false;
    neb.renderOrder = -10; neb.frustumCulled = false; neb.position.z = -420; neb.scale.set(1900, 1300, 1);
    g.add(neb); this.neb = neb;

    // ── stars: instanced quads, tile-wrapped around the camera in the vertex stage ──
    const N = gfx.q.stars;
    const sd = new Float32Array(N * 4), sc = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const depth = Math.random();
      sd[i * 4] = Math.random(); sd[i * 4 + 1] = Math.random(); sd[i * 4 + 2] = depth; sd[i * 4 + 3] = 0.18 + Math.pow(Math.random(), 6) * 1.5 + depth * 0.15;
      const t = Math.random(); const warm = t < 0.2, blue = t > 0.75;
      const k = 0.5 + Math.pow(Math.random(), 3) * 3.5;
      sc[i * 4] = (warm ? 1.3 : blue ? 0.7 : 1) * k; sc[i * 4 + 1] = (warm ? 0.9 : blue ? 0.9 : 1) * k; sc[i * 4 + 2] = (warm ? 0.6 : blue ? 1.5 : 1) * k; sc[i * 4 + 3] = Math.random() * 6.28;
    }
    const sgeo = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(1, 1);
    sgeo.index = pl.index; sgeo.setAttribute('position', pl.getAttribute('position')); sgeo.setAttribute('uv', pl.getAttribute('uv')); sgeo.setAttribute('normal', pl.getAttribute('normal')); sgeo.instanceCount = N;
    const aD = instancedBufferAttribute(new THREE.InstancedBufferAttribute(sd, 4)), aC = instancedBufferAttribute(new THREE.InstancedBufferAttribute(sc, 4));
    const smat = new THREE.MeshBasicNodeMaterial();
    const TILE = 520;
    const par = aD.z.mul(0.5).add(0.38); // parallax factor: far stars move with the camera
    const base = aD.xy.mul(TILE);
    const rel = mod(base.sub(u.cam.mul(float(1).sub(par))).add(TILE * 0.5), TILE).sub(TILE * 0.5);
    const sz = aD.w.mul(0.9);
    smat.positionNode = vec3(u.cam.x.add(rel.x).add(positionGeometry.x.mul(sz)), u.cam.y.add(rel.y).add(positionGeometry.y.mul(sz)), float(-60).sub(aD.z.mul(200)));
    const q = uv().sub(0.5).mul(2), r = length(q);
    const tw = sin(time.mul(1.3).add(aC.w)).mul(0.25).add(0.85);
    smat.colorNode = aC.rgb.mul(tw);
    smat.opacityNode = pow(saturate(float(1).sub(r)), 2.5);
    smat.transparent = true; smat.depthWrite = false; smat.depthTest = false; smat.blending = THREE.AdditiveBlending;
    const stars = new THREE.Mesh(sgeo, smat); stars.frustumCulled = false; stars.renderOrder = -9;
    g.add(stars);

    // ── gas giant with banding + lit limb ──
    const pm = new THREE.MeshBasicNodeMaterial();
    const nl = normalLocal;
    const band = mx_fractal_noise_float(vec3(nl.y.mul(5.0), nl.x.mul(0.6), nl.z.mul(0.6)).add(u.seed), 4, 2.2, 0.55).mul(0.5).add(0.5);
    const swirl = mx_noise_float(vec3(nl.x.mul(3), nl.y.mul(14).add(band.mul(3)), nl.z.mul(3))).mul(0.5).add(0.5);
    let pc = mix(u.pc2, u.pc1, smoothstep(0.25, 0.8, band.mul(0.7).add(swirl.mul(0.3))));
    const L = vec3(-0.62, 0.42, 0.66);
    const nd = saturate(dot(normalWorld, L));
    const limb = pow(float(1).sub(saturate(normalWorld.z)), 3.0);
    pc = pc.mul(pow(nd, 0.8).mul(1.25).add(0.015)).add(mix(u.pc1, vec3(0.6, 0.75, 1.0), 0.5).mul(limb).mul(nd.add(0.08)).mul(0.9));
    pm.colorNode = pc.mul(0.42);
    pm.depthWrite = false; pm.depthTest = false; pm.transparent = true;
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), pm); planet.renderOrder = -8; planet.frustumCulled = false; planet.rotation.set(0.5, 0.3, 0.35);
    g.add(planet); this.planet = planet;

    // ── near dust motes above and below the play plane: sells speed ──
    const M = Math.round(gfx.q.stars * 0.22);
    const dd = new Float32Array(M * 4);
    for (let i = 0; i < M; i++) { dd[i * 4] = Math.random(); dd[i * 4 + 1] = Math.random(); dd[i * 4 + 2] = Math.random(); dd[i * 4 + 3] = 0.05 + Math.random() * 0.12; }
    const dgeo = new THREE.InstancedBufferGeometry(); dgeo.index = pl.index; dgeo.setAttribute('position', pl.getAttribute('position')); dgeo.setAttribute('uv', pl.getAttribute('uv')); dgeo.setAttribute('normal', pl.getAttribute('normal')); dgeo.instanceCount = M;
    const aM = instancedBufferAttribute(new THREE.InstancedBufferAttribute(dd, 4));
    const dmat = new THREE.MeshBasicNodeMaterial();
    const DT = 150;
    const drel = mod(aM.xy.mul(DT).sub(u.cam).add(DT * 0.5), DT).sub(DT * 0.5);
    dmat.positionNode = vec3(u.cam.x.add(drel.x).add(positionGeometry.x.mul(aM.w)), u.cam.y.add(drel.y).add(positionGeometry.y.mul(aM.w)), aM.z.mul(26).sub(16));
    const dq = uv().sub(0.5).mul(2);
    u.dust = uniform(0.9);
    dmat.colorNode = vec3(0.75, 0.8, 0.9);
    dmat.opacityNode = pow(saturate(float(1).sub(length(dq))), 2).mul(0.42).mul(u.dust);
    dmat.transparent = true; dmat.depthWrite = false; dmat.depthTest = true; dmat.blending = THREE.AdditiveBlending;
    const dust = new THREE.Mesh(dgeo, dmat); dust.frustumCulled = false; dust.renderOrder = 6;
    g.add(dust);
    // ── a thin veil of gas ABOVE the play plane: the fight happens inside the nebula, not in front of a painting ──
    if (gfx.qName !== 'low') {
      const vm = new THREE.MeshBasicNodeMaterial();
      const vp = positionWorld.xy.mul(0.012).add(u.cam.mul(0.004)).add(u.seed.mul(1.7));
      const vn = mx_fractal_noise_float(vp.add(time.mul(0.012)), 3, 2.1, 0.5).mul(0.5).add(0.5);
      vm.colorNode = mix(u.b, u.c, vn).mul(0.9);
      vm.opacityNode = smoothstep(0.5, 0.95, vn).mul(0.11);
      vm.transparent = true; vm.depthWrite = false; vm.depthTest = false; vm.blending = THREE.AdditiveBlending;
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), vm); veil.frustumCulled = false; veil.renderOrder = 14; veil.position.z = 6; veil.scale.set(420, 300, 1);
      g.add(veil); this.veil = veil;
    }
    // ── the debris ring itself: tumbling rock far below and a little above the play plane (pure depth cue, never collides) ──
    const FAR = gfx.qName === 'low' ? 60 : 150;
    const fm = new THREE.InstancedMesh(asteroidGeometry(5, gfx.qName === 'low' ? 0 : 1), MAT_ROCK, FAR);
    const m4 = new THREE.Matrix4(), fq = new THREE.Quaternion(), fv = new THREE.Vector3(), fsc = new THREE.Vector3(), fax = new THREE.Vector3(), fc = new THREE.Color();
    this.far = [];
    for (let i = 0; i < FAR; i++) {
      const z = -48 - Math.pow(Math.random(), 1.4) * 170, r = 2 + Math.pow(Math.random(), 3) * 13;
      const o = { x: (Math.random() - 0.5) * 900, y: (Math.random() - 0.5) * 740, z, r, ax: fax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().clone(), a: Math.random() * 6, w: (Math.random() - 0.5) * 0.25 };
      this.far.push(o);
      const k = 0.3 - Math.min(0.2, -z / 700); fc.setRGB(k, k * 0.98, k * 1.05); fm.setColorAt(i, fc);
      fq.setFromAxisAngle(o.ax, o.a); m4.compose(fv.set(o.x, o.y, o.z), fq, fsc.setScalar(o.r)); fm.setMatrixAt(i, m4);
    }
    fm.frustumCulled = false; fm.renderOrder = -5; g.add(fm); this.farMesh = fm; this._ft = 0;
    this.setTheme('hollow', 1);
  },

  setTheme(name, seed = 1) {
    const t = (this.theme = THEMES[name] || THEMES.hollow), u = this.u;
    u.a.value.setRGB(...t.a); u.b.value.setRGB(...t.b); u.c.value.setRGB(...t.c);
    u.pc1.value.setRGB(...t.planet); u.pc2.value.setRGB(...t.planet2);
    u.seed.value = seed * 3.71; u.dust.value = t.dust * 0.9;
    u.lantern.value = name === 'lantern' ? 1 : 0;
    gfx.sun.color.set(t.sun);
  },

  update(cx, cy) {
    const u = this.u, t = this.theme;
    u.cam.value.set(cx, cy);
    this.neb.position.x = cx; this.neb.position.y = cy;
    if (this.veil) { this.veil.position.x = cx; this.veil.position.y = cy; }
    // planet sits far away; tiny parallax
    this.planet.position.set(t.px + cx * 0.72, t.py + cy * 0.72, -330);
    this.planet.scale.setScalar(t.ps);
    // slow tumble of the far rocks (a few per frame is plenty)
    if (this.far) { const fm = this.farMesh, n = this.far.length, m4 = this._m4 || (this._m4 = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), v = this._v || (this._v = new THREE.Vector3()), sc = this._s || (this._s = new THREE.Vector3()); for (let k = 0; k < 12; k++) { const i = this._ft++ % n, o = this.far[i]; o.a += o.w * 0.4; q.setFromAxisAngle(o.ax, o.a); m4.compose(v.set(o.x, o.y, o.z), q, sc.setScalar(o.r)); fm.setMatrixAt(i, m4); } fm.instanceMatrix.needsUpdate = true; }
  },
};
