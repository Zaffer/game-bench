// Ground: heightfield, four splatted detail layers, and a persistent GPU decal layer (scorch, blood, tracks, snow trails).
import * as THREE from 'three/webgpu';
import { Fn, If, texture, uniform, positionWorld, vec2, vec3, vec4, float, mix, smoothstep, clamp, normalize, transformNormalToView, varying, attribute, storage, instanceIndex, step, length, atan, sin, cos, fract, abs, max, min, exp, pow, dot, positionLocal, floor, select, uniformArray } from 'three/tsl';
import { U, noiseTex, cloudShade } from './materials.js';
import { groundArray } from './textures.js';
import { rgb } from './fx.js';

let ground;
export const D = { SCORCH: 0, BLOOD: 1, TRACK: 2, PRINT: 3, CHIP: 4, SPLAT: 5, OIL: 6, CLEAR: 7 };

export class DecalLayer {
  constructor(size, res) {
    this.size = size; this.cap = 600; this.n = 0; this.queue = [];
    const o = { depthBuffer: false, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true };
    this.color = new THREE.RenderTarget(res, res, o); this.height = new THREE.RenderTarget(res / 2, res / 2, { ...o });
    this.color.texture.anisotropy = 8;
    this.cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, -10, 10);
    this.data = new Float32Array(this.cap * 12); this.attr = new THREE.StorageBufferAttribute(this.data, 4);
    const buf = storage(this.attr, 'vec4', this.cap * 3).toReadOnly(), el = (k) => buf.element(instanceIndex.mul(3).add(k));
    const a = el(0), b = el(1), c = el(2); // a: x,z,w,h | b: rot,type,seed,alpha | c: rgb,-
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); this.geo = geo;
    const mk = (heightPass) => {
      const m = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthTest = m.depthWrite = false; m.side = THREE.DoubleSide; m.fog = false; m.toneMapped = false;
      m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
      const q = attribute('position', 'vec3').xy, p = q.mul(a.zw), cs = cos(b.x), sn = sin(b.x);
      // local +y runs along heading (sin rot, cos rot) in x/z; target v axis is -z
      m.positionNode = vec3(a.x.add(p.x.mul(cs)).add(p.y.mul(sn)), a.y.add(p.y.mul(cs)).sub(p.x.mul(sn)).negate(), 0);
      const vq = varying(q), vb = varying(b), vc = varying(c.xyz), vs = varying(a.zw);
      m.fragmentNode = Fn(() => {
        const ty = vb.y.add(0.5).floor(), sd = vb.z, r = length(vq), an = atan(vq.y, vq.x);
        const n = texture(noiseTex, vq.mul(0.19).add(vec2(sd, sd.mul(3.7)))).level(0), n2 = texture(noiseTex, vq.mul(0.6).add(vec2(sd.mul(5.1), sd))).level(0);
        const al = float(0).toVar(), dep = float(0).toVar();
        If(ty.equal(0), () => {
          const ray = texture(noiseTex, vec2(an.mul(0.55), r.mul(0.08).add(sd))).level(0).b;
          const kind = floor(sd.mul(4)); const rayK = select(kind.equal(0), 0.75, select(kind.equal(1), 0.12, select(kind.equal(2), 0.3, 0.05))), lump = select(kind.equal(0), 0.3, select(kind.equal(1), 1.0, select(kind.equal(2), 0.7, 1.35)));
          al.assign(smoothstep(0.98, select(kind.equal(1), 0.35, 0.12), r.add(ray.sub(0.5).mul(rayK)).add(n.r.sub(0.5).mul(lump)).add(n2.r.sub(0.5).mul(0.35))).mul(smoothstep(1, 0.85, r)).mul(mix(0.62, 0.86, fract(sd.mul(17)))));
          const rr = r.add(n.r.sub(0.5).mul(0.5)); dep.assign(smoothstep(0.5, 0.05, rr).negate().mul(0.6).add(smoothstep(0.35, 0.5, rr).mul(smoothstep(0.75, 0.5, rr)).mul(0.28)));
        }).ElseIf(ty.equal(1).or(ty.equal(6)), () => { al.assign(smoothstep(0.62, 0.5, r.add(n.r.sub(0.5).mul(1.1)).add(n2.r.sub(0.5).mul(0.3))).mul(0.85)); }).ElseIf(ty.equal(5), () => {
          const sp = texture(noiseTex, vq.mul(1.1).add(sd.mul(9))).level(0).g; al.assign(smoothstep(0.62, 0.72, sp.sub(r.mul(0.45)).add(0.14)).mul(0.85));
        }).ElseIf(ty.equal(2), () => { // two tread lines, lugs across
          const e = abs(abs(vq.x).sub(0.74)), lug = step(0.4, fract(vq.y.mul(vs.y).mul(3.2).add(select(vq.x.greaterThan(0), 0.0, 0.0)))); const w = smoothstep(0.24, 0.18, e);
          al.assign(w.mul(mix(0.35, 0.75, lug)).mul(mix(0.6, 1, n.r))); dep.assign(w.mul(-0.5).mul(mix(0.6, 1, lug)));
        }).ElseIf(ty.equal(3), () => { const f = smoothstep(1, 0.7, r); al.assign(f.mul(0.6)); dep.assign(f.mul(-0.55)); }).ElseIf(ty.equal(4), () => { al.assign(smoothstep(1, 0.2, r.add(n2.r.sub(0.5))).mul(0.8)); dep.assign(smoothstep(0.7, 0, r).mul(-0.5)); });
        const o = al.mul(vb.w);
        if (heightPass) { const k = abs(dep).mul(vb.w).min(1); return vec4(vec3(dep.mul(0.5).add(0.5)).mul(k), k); }
        return vec4(vc.mul(o), o);
      })();
      const s = new THREE.Scene(), mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; s.add(mesh); return s;
    };
    this.sc = mk(false); this.sh = mk(true); this.dirty = true;
  }
  add(type, x, z, w, h, rot, color, alpha = 1) { if (this.queue.length < 4000) this.queue.push([x, z, w, h, rot, type, Math.random(), alpha, ...rgb(color), 0]); }
  clear() { this.queue.length = 0; this.dirty = true; }
  flush(renderer) {
    if (!this.dirty && !this.queue.length) return;
    const n = Math.min(this.cap, this.queue.length);
    for (let i = 0; i < n; i++) this.data.set(this.queue[i], i * 12); this.queue.splice(0, n);
    this.geo.instanceCount = Math.max(1, n); if (!n) this.data.fill(0, 0, 12); this.attr.needsUpdate = true;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear, col = renderer.getClearColor(new THREE.Color()).clone(), ca = renderer.getClearAlpha();
    renderer.autoClear = this.dirty;
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(this.color); renderer.render(this.sc, this.cam);
    renderer.setClearColor(new THREE.Color(0.5, 0.5, 0.5), 0); renderer.setRenderTarget(this.height); renderer.render(this.sh, this.cam);
    renderer.setRenderTarget(prev); renderer.autoClear = ac; renderer.setClearColor(col, ca); this.dirty = false;
  }
  dispose() { this.color.dispose(); this.height.dispose(); this.geo.dispose(); }
}

export class Terrain {
  // def: { size, height(x,z), layers:[{id,scale,tint,rough}x4], splat(ctx,toPx,px) paints R,G,B weights for layers 1..3; water:{} }
  constructor(scene, def, decals) {
    ground ??= groundArray();
    this.size = def.size; this.scene = scene; const N = this.N = def.size, half = N / 2;
    this.h = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) this.h[j * (N + 1) + i] = def.height(i - half, j - half);
    const g = new THREE.PlaneGeometry(N, N, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setY(k, this.h[k]); g.computeVertexNormals();
    // splat
    const px = 1024, cv = document.createElement('canvas'); cv.width = cv.height = px; const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, px, px); ctx.globalCompositeOperation = 'lighten'; ctx.save(); ctx.scale(px / N, px / N); ctx.translate(half, half); def.splat?.(ctx); ctx.restore();
    const st = this.splat = new THREE.CanvasTexture(cv); st.colorSpace = THREE.NoColorSpace; st.flipY = false; st.generateMipmaps = false; st.minFilter = THREE.LinearFilter; this.canvas = cv;
    const m = this.mat = new THREE.MeshStandardNodeMaterial();
    const w = positionWorld.xz, suv = w.div(N).add(0.5), duv = vec2(suv.x, suv.y);
    const macro = texture(noiseTex, w.mul(0.011)), macro2 = texture(noiseTex, w.mul(0.037));
    const wob = suv.add(macro2.rg.sub(0.5).mul(1.6 / N));
    const fineN = texture(noiseTex, w.mul(0.21)).g; const sp = texture(st, wob).level(0).add(texture(st, wob.add(vec2(0.004, 0.002))).level(0)).add(texture(st, wob.add(vec2(-0.002, 0.004))).level(0)).add(texture(st, wob.add(vec2(-0.002, -0.004))).level(0)).mul(0.25).toVar();
    const L = def.layers, smp = (l) => { const u = w.div(l.scale ?? 4), a = texture(ground, u).depth(l.id), b = texture(ground, u.mul(0.37).add(0.37)).depth(l.id); return mix(a, b, 0.32); };
    const tint = (l) => uniform(new THREE.Color(l.tint));
    const node = Fn(() => {
      const s0 = smp(L[0]).toVar(), nrm = s0.xy.toVar(), alb = tint(L[0]).mul(s0.z).toVar(), h = s0.w.toVar(), ro = float(L[0].rough ?? 0.95).toVar();
      const ws = [sp.r, sp.g, sp.b];
      for (let i = 1; i < L.length; i++) {
        const s = smp(L[i]).toVar(), wi = ws[i - 1], k = smoothstep(0.24, 0.76, wi.add(s.w.sub(h).mul(0.2)).add(macro2.b.sub(0.5).mul(0.28)).add(fineN.sub(0.5).mul(0.3))).mul(smoothstep(0.02, 0.2, wi)).toVar();
        alb.assign(mix(alb, tint(L[i]).mul(s.z), k)); nrm.assign(mix(nrm, s.xy, k)); ro.assign(mix(ro, L[i].rough ?? 0.95, k)); h.assign(mix(h, s.w, k));
      }
      alb.mulAssign(mix(0.72, 1.24, macro.r)).mulAssign(mix(0.88, 1.1, macro2.g));
      return vec4(alb, ro).toVar();
    });
    const nNode = Fn(() => {
      const s0 = smp(L[0]).toVar(), nrm = s0.xy.toVar(), ws = [sp.r, sp.g, sp.b]; for (let i = 1; i < L.length; i++) { const s = smp(L[i]); nrm.assign(mix(nrm, s.xy, smoothstep(0.4, 0.6, ws[i - 1]))); }
      return nrm.mul(2).sub(1);
    });
    const dc = texture(decals.color.texture, duv), e = 1 / decals.height.width, dh = (o) => texture(decals.height.texture, duv.add(o)).r;
    const hx = dh(vec2(e, 0)).sub(dh(vec2(-e, 0))), hz = dh(vec2(0, e)).sub(dh(vec2(0, -e))), hC = dh(vec2(0));
    const base = node(), wetA = clamp(U.wet.mul(1.4).mul(smoothstep(0.42, 0.68, macro2.r.mul(0.7).add(macro.g.mul(0.3)))), 0, 1).add(float(0)).toVar();
    const alb = base.rgb.mul(mix(1, 0.55, U.wet)).toVar();
    const n2 = nNode();
    m.colorNode = Fn(() => { const c = alb.toVar(); c.assign(c.mul(clamp(hC.sub(0.5).mul(1.1).add(1), 0.45, 1.3))); c.assign(c.mul(dc.a.oneMinus()).add(dc.rgb)); return vec4(c.mul(cloudShade(w)), 1); })();
    m.roughnessNode = clamp(mix(base.a, 0.27, wetA.mul(0.92)).sub(dc.a.mul(0.12)).sub(U.wet.mul(0.2)), 0.08, 1);
    m.metalnessNode = float(0);
    const geoN = varying(attribute('normal', 'vec3'));
    const nx = n2.x.mul(mix(0.9, 0.08, wetA)).sub(hx.mul(3.2)), nz = n2.y.mul(mix(0.9, 0.08, wetA)).sub(hz.mul(3.2));
    m.normalNode = normalize(transformNormalToView(normalize(geoN.add(vec3(nx, 0, nz)))));
    this.mesh = new THREE.Mesh(g, m); this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = -2; scene.add(this.mesh);
  }
  at(x, z) {
    const N = this.N, fx = Math.max(0, Math.min(N - 0.001, x + N / 2)), fz = Math.max(0, Math.min(N - 0.001, z + N / 2)), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, w = N + 1, h = this.h, k = j * w + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + w] * (1 - u) + h[k + w + 1] * u) * v;
  }
  splatAt(x, z) { this._sd ??= this.canvas.getContext('2d').getImageData(0, 0, 1024, 1024).data; const i = (((z / this.N + 0.5) * 1024) | 0) * 1024 + (((x / this.N + 0.5) * 1024) | 0); return [this._sd[i * 4] / 255, this._sd[i * 4 + 1] / 255, this._sd[i * 4 + 2] / 255]; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); this.splat.dispose(); }
}

// Wind-blown tufts that lie down around explosions and boots.
export class Grass {
  constructor(scene, terrain, decals, { count: base, density, color, color2, h = 0.5, w = 0.05, blades = 5 }) {
    const count = Math.round(base * (Grass.scale ?? 1)); const pts = []; const half = terrain.N / 2 - 2; let guard = count * 6;
    while (pts.length / 4 < count && guard-- > 0) { const x = (Math.random() * 2 - 1) * half, z = (Math.random() * 2 - 1) * half; if (Math.random() < density(x, z)) pts.push(x, terrain.at(x, z), z, Math.random()); }
    const n = pts.length / 4; if (!n) return; const g = new THREE.InstancedBufferGeometry(), P = [], I = [];
    for (let b = 0; b < blades; b++) { const a = (b / blades) * 6.28 + b, r = 0.05 + 0.13 * ((b * 0.37) % 1), ln = 0.65 + ((b * 0.61) % 1) * 0.5, cx = Math.cos(a), cz = Math.sin(a), o = P.length / 4; const bx = cx * r, bz = cz * r, px = -cz * w, pz = cx * w; P.push(bx - px, 0, bz - pz, 0, bx + px, 0, bz + pz, 0, bx + cx * 0.16 * ln, ln, bz + cz * 0.16 * ln, 1); I.push(o, o + 1, o + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.filter((_, i) => i % 4 !== 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length / 4).fill([0, 1, 0]).flat(), 3)); g.setIndex(I);
    g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(pts), 4)); g.instanceCount = n;
    const m = new THREE.MeshStandardNodeMaterial(); m.side = THREE.DoubleSide; m.roughness = 0.95;
    const i = attribute('inst', 'vec4'), p = attribute('position', 'vec3'), rot = i.w.mul(43.7), cs = cos(rot), sn = sin(rot), sc = mix(0.6, 1.35, fract(i.w.mul(17.3)));
    const lp = vec3(p.x.mul(cs).sub(p.z.mul(sn)), p.y.mul(h), p.x.mul(sn).add(p.z.mul(cs))).mul(sc);
    const gust = texture(noiseTex, i.xz.mul(0.012).sub(U.wind.mul(U.time.mul(0.03)))).level(0).r;
    const sway = U.wind.mul(gust.mul(1.5).sub(0.2).mul(U.windAmt).add(sin(U.time.mul(4).add(i.x.mul(2)).add(i.z)).mul(0.08))).mul(p.y.mul(p.y)).mul(h * 0.9);
    const push = vec3(0).toVar(); const bend = Fn(() => { const s = vec3(0).toVar(); for (let k = 0; k < 6; k++) { const b = Grass.bend.element(k), d = i.xz.sub(b.xy), l = length(d).max(0.05), f = smoothstep(b.z, 0, l).mul(b.w); s.addAssign(vec3(d.x.div(l), -0.8, d.y.div(l)).mul(f)); } return s; })();
    // blasts and tracks burn or flatten whatever grew there
    const burn = texture(decals.color.texture, i.xz.div(decals.size).add(0.5)).level(1).a, keep = smoothstep(0.75, 0.2, burn);
    m.positionNode = i.xyz.add(lp.mul(vec3(1, keep, 1))).add(vec3(sway.x, 0, sway.y).mul(keep)).add(bend.mul(p.y).mul(h * 0.8).mul(keep));
    m.normalNode = normalize(transformNormalToView(vec3(0, 1, 0)));
    const t = varying(p.y), v = varying(fract(i.w.mul(7.7)));
    m.colorNode = vec4(mix(uniform(new THREE.Color(color)).mul(0.45), mix(uniform(new THREE.Color(color)), uniform(new THREE.Color(color2 ?? color)), v), t).mul(cloudShade(i.xz)).mul(varying(mix(0.25, 1, keep))), 1);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  dispose() { this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.mesh?.material.dispose(); }
}
Grass.vals = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0.01, 0));
Grass.bend = uniformArray(Grass.vals, 'vec4');
Grass.push = (slot, x, z, r, s) => Grass.vals[slot].set(x, z, r, s);
