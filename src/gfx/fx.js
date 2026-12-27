// GPU effects: compute-driven particles and debris, CPU-fed beams (tracers) and ground markers, pooled lights.
import * as THREE from 'three/webgpu';
import { Fn, If, instancedArray, storage, instanceIndex, uniform, attribute, hash, vec2, vec3, vec4, float, uint, mix, smoothstep, clamp, dot, length, select, normalize, cross, varying, cameraViewMatrix, cameraProjectionMatrix, cameraPosition, texture, exp, sin, cos, max, min, abs, fract, floor, atan, step, pow, transformNormalToView } from 'three/tsl';
import { U, noiseTex } from './materials.js';
import { rnd, rndS, clamp as cl } from '../core/util.js';

export const T = { SMOKE: 0, FIRE: 1, SPARK: 2, DUST: 3, EMBER: 4, GLOW: 5, MIST: 6, RING: 7, STAR: 8 };
const EVT = 256, STR = 6, MAXSPAWN = 8192;
const c3 = new THREE.Color(); const cc = new Map();
export const rgb = (hex) => { let c = cc.get(hex); if (!c) { c3.set(hex); c = [c3.r, c3.g, c3.b]; cc.set(hex, c); } return c; };
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

// A second, read-only view of a compute buffer for the vertex stage (toReadOnly mutates the node it is called on).
const ro = (n) => storage(n.value, 'vec4', n.value.count).toReadOnly().element(instanceIndex);

class Emitter {
  constructor(cap) {
    this.cap = cap; this.head = 0; this.n = 0; this.e = 0;
    this.ev = new Float32Array(EVT * STR * 4); this.map = new Uint32Array(MAXSPAWN);
    this.evA = new THREE.StorageBufferAttribute(this.ev, 4); this.mapA = new THREE.StorageBufferAttribute(this.map, 1);
    this.uHead = uniform(0, 'uint'); this.uSeed = uniform(0, 'uint'); this.dt = uniform(0.016);
    this.evN = storage(this.evA, 'vec4', EVT * STR).toReadOnly(); this.mapN = storage(this.mapA, 'uint', MAXSPAWN).toReadOnly();
  }
  push(n, vals) {
    n = Math.min(n | 0, MAXSPAWN - this.n); if (n <= 0 || this.e >= EVT) return;
    this.ev.set(vals, this.e * STR * 4); this.map.fill(this.e, this.n, this.n + n); this.n += n; this.e++;
  }
  flush(renderer, dt) {
    if (this.n) {
      this.evA.clearUpdateRanges(); this.evA.addUpdateRange(0, this.e * STR * 4); this.evA.needsUpdate = true;
      this.mapA.clearUpdateRanges(); this.mapA.addUpdateRange(0, this.n); this.mapA.needsUpdate = true;
      this.uHead.value = this.head; this.uSeed.value = (Math.random() * 1e6) | 0; this.spawn.count = this.n;
      renderer.compute(this.spawn); this.head = (this.head + this.n) % this.cap; this.n = 0; this.e = 0;
    }
    this.dt.value = dt; if (dt > 0) renderer.compute(this.update);
  }
}

export class Particles extends Emitter {
  constructor(scene, cap = 24000) {
    super(cap);
    const A = instancedArray(cap, 'vec4'), B = instancedArray(cap, 'vec4'), C = instancedArray(cap, 'vec4'), D = instancedArray(cap, 'vec4');
    this.spawn = Fn(() => {
      const slot = this.uHead.add(instanceIndex).mod(uint(cap)), b = this.mapN.element(instanceIndex).mul(STR), sd = this.uSeed.add(instanceIndex.mul(17));
      const h = (k) => hash(sd.add(k * 7919));
      const e = (k) => this.evN.element(b.add(k));
      const e0 = e(0).toVar(), e1 = e(1).toVar(), e2 = e(2).toVar(), e3 = e(3).toVar(), e4 = e(4).toVar(), e5 = e(5).toVar();
      const th = h(1).mul(6.2832), cz = h(2).mul(2).sub(1), sz = cz.mul(cz).oneMinus().max(0).sqrt();
      const sph = vec3(sz.mul(cos(th)), cz, sz.mul(sin(th))).toVar();
      const dir = normalize(mix(e1.xyz.add(vec3(0, 0.0001, 0)), sph, e1.w));
      const spd = mix(e2.x, e2.y, h(3)), life = mix(e2.z, e2.w, h(4));
      const off = vec3(h(5).sub(0.5), h(6).sub(0.5), h(7).sub(0.5)).mul(2).mul(vec3(e0.w, e5.y, e0.w));
      A.element(slot).assign(vec4(e0.xyz.add(off), life));
      B.element(slot).assign(vec4(dir.mul(spd).add(vec3(e5.z, 0, e5.w)), life));
      const sc = mix(0.7, 1.3, h(8));
      C.element(slot).assign(vec4(e3.x.mul(sc), e3.y.mul(sc), e3.z.add(h(9).mul(0.98)), e5.x));
      D.element(slot).assign(vec4(e4.xyz.mul(mix(0.82, 1.18, h(10))), e4.w));
    })().compute(MAXSPAWN);
    this.update = Fn(() => {
      const a = A.element(instanceIndex), b = B.element(instanceIndex);
      If(a.w.greaterThan(0), () => {
        const c = C.element(instanceIndex), ty = floor(c.z), v = b.xyz.toVar(), p = a.xyz.toVar();
        const is = (k) => ty.equal(k);
        const drag = select(is(0), 1.7, select(is(1), 2.6, select(is(2), 1.6, select(is(3), 2.8, select(is(4), 0.9, select(is(6), 3.2, 0))))));
        const g = select(is(0), 0.75, select(is(1), 2.6, select(is(2), -15, select(is(3), -0.15, select(is(4), 0.9, select(is(6), -4, 0))))));
        const wnd = select(is(0), 1.6, select(is(3), 1.1, select(is(4), 1.4, select(is(1), 0.7, 0)))).mul(U.windAmt);
        v.mulAssign(exp(drag.mul(this.dt).negate())); v.y.addAssign(g.mul(this.dt));
        v.xz.addAssign(U.wind.mul(wnd).mul(this.dt).mul(2));
        const sw = sin(p.x.mul(1.3).add(p.y.mul(2.1)).add(U.time.mul(3))).mul(select(is(4), 2.2, select(is(0), 0.35, 0)));
        v.x.addAssign(sw.mul(this.dt)); v.z.addAssign(cos(p.z.mul(1.7).add(U.time.mul(2.3))).mul(sw.abs()).mul(this.dt));
        p.addAssign(v.mul(this.dt));
        If(p.y.lessThan(c.w).and(is(2).or(is(6))), () => { p.y.assign(c.w.add(0.01)); v.y.assign(v.y.abs().mul(0.35)); v.xz.mulAssign(0.55); });
        a.assign(vec4(p, a.w.sub(this.dt))); b.assign(vec4(v, b.w));
      });
    })().compute(cap);

    const g = quad(); g.instanceCount = cap;
    const m = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide;
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    const a = ro(A), b = ro(B), c = ro(C), d = ro(D);
    const q = attribute('position', 'vec3').xy, ty = floor(c.z), age = clamp(a.w.div(b.w).oneMinus(), 0, 1), seed = fract(c.z);
    // how close this particle is to the sight line between the lens and either player
    const lineD = (f) => { const d = f.sub(cameraPosition), t = clamp(dot(a.xyz.sub(cameraPosition), d).div(dot(d, d)), 0, 1.02); return length(a.xyz.sub(cameraPosition.add(d.mul(t)))); };
    const clearV = varying(smoothstep(1.2, 6.5, min(lineD(U.focus), lineD(U.focus2))));
    const vUv = varying(q), vA = varying(vec4(age, ty, seed, d.w)), vC = varying(d.xyz), vW = varying(vec2(0));
    m.vertexNode = Fn(() => {
      const grow = age.oneMinus().pow(2.2).oneMinus();
      const s = mix(c.x, c.y, grow).toVar();
      const vc = cameraViewMatrix.mul(vec4(a.xyz, 1)).xyz.toVar();
      const rot = seed.mul(6.283).add(age.mul(seed.sub(0.5)).mul(2.2)), cs = cos(rot), sn = sin(rot);
      const off = vec2(q.x.mul(cs).sub(q.y.mul(sn)), q.x.mul(sn).add(q.y.mul(cs))).mul(s).toVar();
      const vv = cameraViewMatrix.mul(vec4(b.xyz, 0)).xy, sp = length(vv).max(0.001), dv = vv.div(sp);
      const streak = dv.mul(q.y).mul(s.add(sp.mul(0.028))).add(vec2(dv.y.negate(), dv.x).mul(q.x).mul(s));
      off.assign(select(ty.equal(2), streak, off));
      const up = vec3(cameraViewMatrix.element(0).y, cameraViewMatrix.element(1).y, cameraViewMatrix.element(2).y);
      vW.assign(vec2(a.y.add(off.y.mul(up.y)).sub(c.w), s));
      const flat = cameraViewMatrix.mul(vec4(a.xyz.add(vec3(q.x, 0, q.y).mul(s)), 1)).xyz;
      const pull = select(ty.equal(5).or(ty.equal(8)), s.mul(0.95).min(7), select(ty.equal(1), s.mul(0.5), select(ty.equal(0).or(ty.equal(3)).or(ty.equal(6)), s.mul(0.62).min(5), 0))); const vp = vc.mul(vc.z.negate().sub(pull).div(vc.z.negate())); // glows are drawn nearer the lens so the ground cannot slice them
      const pos = select(ty.equal(7), flat, vp.add(vec3(off, 0)));
      const clip = cameraProjectionMatrix.mul(vec4(pos, 1));
      return select(a.w.greaterThan(0), clip, vec4(2, 2, 2, 1));
    })();
    const sunV = varying(cameraViewMatrix.mul(vec4(U.sunDir, 0)).xyz);
    m.fragmentNode = Fn(() => {
      const ag = vA.x, t = vA.y.add(0.5).floor(), sd = vA.z, em = vA.w, r = length(vUv).toVar();
      const nUv = vUv.mul(0.23).add(vec2(sd.mul(7.3), sd.mul(3.1).add(ag.mul(0.1))));
      const n = texture(noiseTex, nUv).r.mul(0.65).add(texture(noiseTex, nUv.mul(2.7)).r.mul(0.35));
      const soft = smoothstep(0, 1, vW.x.div(vW.y.mul(0.55).max(0.02)).add(0.1));
      const out = vec4(0).toVar();
      If(t.equal(0).or(t.equal(3)).or(t.equal(6)), () => {
        const den = smoothstep(1.0, 0.25, r.add(n.sub(0.5).mul(1.5)).add(ag.mul(0.35))).mul(smoothstep(1.0, 0.62, r)); // the last factor keeps every sprite inside its own quad
        const fadeA = smoothstep(0, 0.06, ag).mul(smoothstep(1, 0.35, ag));
        const al = den.mul(fadeA).mul(soft).mul(select(t.equal(0), mix(0.4, 0.62, U.fxK), select(t.equal(3), 0.4, 0.52))).mul(select(t.equal(6), 1, mix(0.12, 1, clearV))).toVar();
        const nn = normalize(vec3(vUv.add(n.sub(0.5).mul(0.9)), r.mul(r).oneMinus().max(0.05).sqrt()));
        const li = clamp(dot(nn, sunV).mul(0.65).add(0.35), 0, 1);
        const lit = mix(vec3(0.36, 0.38, 0.41), vC.mul(mix(0.5, 1, U.fxK)), mix(0.35, 1, U.fxK)).mul(U.sunCol.mul(li).mul(0.85).add(U.skyCol.mul(0.75)));
        const hot = vec3(1.0, 0.3, 0.06).mul(em).mul(smoothstep(0.45, 0, ag)).mul(n);
        out.assign(vec4(lit.add(hot).mul(al), al));
      }).ElseIf(t.equal(1), () => {
        const den = smoothstep(1.0, 0.15, r.add(n.sub(0.45).mul(1.7)).add(ag.mul(0.55))).mul(smoothstep(1.0, 0.66, r));
        const heat = den.mul(ag.oneMinus()).toVar();
        const colr = mix(vC.mul(0.35), vC, smoothstep(0, 0.4, heat)).toVar(); colr.assign(mix(colr, vec3(1.0, 0.82, 0.5), smoothstep(0.45, 0.95, heat)));
        const al = den.mul(smoothstep(1, 0.55, ag)).mul(mix(0.24, 1, clearV));
        out.assign(vec4(colr.mul(em).mul(U.fxK).mul(al).mul(heat.mul(1.4).add(0.12)), al.mul(mix(0.8, 0.55, U.fxK))));
      }).ElseIf(t.equal(7), () => {
        const w = smoothstep(0.8, 0.96, r).mul(smoothstep(1, 0.97, r)).mul(ag.oneMinus().pow(1.8)).mul(mix(0.35, 1, n));
        out.assign(vec4(vC.mul(em).mul(U.fxK).mul(w), w.mul(0.12)));
      }).ElseIf(t.equal(8), () => {
        const an = atan(vUv.y, vUv.x), sp = pow(abs(sin(an.mul(2.5).add(sd.mul(6.28)))), 6).mul(0.75).add(0.25);
        const w = smoothstep(1, 0, r.div(sp)).pow(1.5).add(exp(r.mul(r).mul(-14))).mul(ag.oneMinus());
        out.assign(vec4(vC.mul(em).mul(w), 0));
      }).Else(() => {
        const core = exp(r.mul(select(t.equal(5), -5.2, -4.5)).mul(select(t.equal(5), float(1), r))).sub(0.012).max(0).mul(smoothstep(1, 0.35, r));
        const fl = select(t.equal(4), sin(U.time.mul(22).add(sd.mul(40))).mul(0.4).add(0.8), 1);
        out.assign(vec4(vC.mul(em).mul(select(t.equal(5), U.fxK.mul(mix(0.3, 1, clearV)), 1)).mul(core).mul(smoothstep(1, select(t.equal(5), 0, 0.5), ag)).mul(fl), 0));
      });
      return out;
    })();
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
  }
  // o: x,y,z,spread,sy | dx,dy,dz,cone | v0,v1 | l0,l1 | s0,s1 | color,em | g ground | vx,vz inherited
  emit(type, n, o) {
    const c = typeof o.color === 'string' ? rgb(o.color) : o.color ?? [1, 1, 1];
    this.push(n, [o.x, o.y, o.z, o.spread ?? 0, o.dx ?? 0, o.dy ?? 1, o.dz ?? 0, o.cone ?? 1, o.v0 ?? 0, o.v1 ?? 1, o.l0 ?? 0.5, o.l1 ?? 1, o.s0 ?? 0.2, o.s1 ?? 0.6, type, 0, c[0], c[1], c[2], o.em ?? 0, o.g ?? 0, o.sy ?? o.spread ?? 0, o.vx ?? 0, o.vz ?? 0]);
  }
}

// Solid debris: boxes (chunks) or cylinders (casings), integrated and bounced on the GPU, left lying on the ground.
export class Debris extends Emitter {
  constructor(scene, geometry, cap, { bounce = 0.35, metal = 0, rough = 0.9 } = {}) {
    super(cap);
    const A = instancedArray(cap, 'vec4'), B = instancedArray(cap, 'vec4'), R = instancedArray(cap, 'vec4'), S = instancedArray(cap, 'vec4'), D = instancedArray(cap, 'vec4');
    this.spawn = Fn(() => {
      const slot = this.uHead.add(instanceIndex).mod(uint(cap)), b = this.mapN.element(instanceIndex).mul(STR), sd = this.uSeed.add(instanceIndex.mul(13));
      const h = (k) => hash(sd.add(k * 6151)), e = (k) => this.evN.element(b.add(k));
      const e0 = e(0).toVar(), e1 = e(1).toVar(), e2 = e(2).toVar(), e3 = e(3).toVar(), e4 = e(4).toVar(), e5 = e(5).toVar();
      const th = h(1).mul(6.2832), cz = h(2).mul(2).sub(1), sz = cz.mul(cz).oneMinus().max(0).sqrt();
      const sph = vec3(sz.mul(cos(th)), cz, sz.mul(sin(th)));
      const dir = normalize(mix(e1.xyz.add(vec3(0, 0.0001, 0)), sph, e1.w));
      const off = vec3(h(5).sub(0.5), h(6).sub(0.5), h(7).sub(0.5)).mul(2).mul(vec3(e0.w, e5.y, e0.w));
      const size = mix(e3.x, e3.y, h(8).mul(h(12)));
      A.element(slot).assign(vec4(e0.xyz.add(off), size));
      B.element(slot).assign(vec4(dir.mul(mix(e2.x, e2.y, h(3))).add(vec3(e5.z, 0, e5.w)), mix(e2.z, e2.w, h(4))));
      R.element(slot).assign(vec4(normalize(vec3(h(9).sub(0.5), h(10).sub(0.5).mul(e3.w), h(11).sub(0.5)).add(0.001)), h(13).mul(6.28)));
      S.element(slot).assign(vec4(mix(-18, 18, h(14)), mix(0.6, 1.5, h(15)), mix(0.4, 1.1, h(16)), e4.w));
      D.element(slot).assign(vec4(e4.xyz.mul(mix(0.7, 1.15, h(17))), e5.x));
    })().compute(MAXSPAWN);
    this.update = Fn(() => {
      const a = A.element(instanceIndex), b = B.element(instanceIndex);
      If(b.w.greaterThan(0), () => {
        const g = D.element(instanceIndex).w, p = a.xyz.toVar(), v = b.xyz.toVar(), s = S.element(instanceIndex), r = R.element(instanceIndex), rest = a.w.mul(0.32).add(g);
        const life = b.w.sub(this.dt);
        If(p.y.greaterThan(rest.add(0.004)).or(v.y.abs().greaterThan(0.3)), () => {
          v.y.subAssign(this.dt.mul(20)); p.addAssign(v.mul(this.dt)); r.w.addAssign(s.x.mul(this.dt));
          If(p.y.lessThan(rest), () => { p.y.assign(rest); v.y.assign(v.y.negate().mul(bounce)); v.xz.mulAssign(0.62); s.x.mulAssign(0.55); If(v.y.lessThan(0.9), () => { v.assign(vec3(0)); }); });
        });
        a.assign(vec4(p, a.w)); b.assign(vec4(v, life));
      });
    })().compute(cap);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', geometry.attributes.position); g.setAttribute('normal', geometry.attributes.normal); if (geometry.index) g.setIndex(geometry.index); g.instanceCount = cap;
    const m = new THREE.MeshStandardNodeMaterial();
    const a = ro(A), b = ro(B), r = ro(R), s = ro(S), d = ro(D);
    const rotv = (v) => { const k = r.xyz, c = cos(r.w), sn = sin(r.w); return v.mul(c).add(cross(k, v).mul(sn)).add(k.mul(dot(k, v)).mul(c.oneMinus())); };
    const sc = a.w.mul(smoothstep(0, 1.2, b.w));
    m.positionNode = select(b.w.greaterThan(0), rotv(attribute('position', 'vec3').mul(vec3(1, s.y, s.z)).mul(sc)).add(a.xyz), vec3(0, -50, 0));
    m.normalNode = normalize(transformNormalToView(normalize(varying(rotv(attribute('normal', 'vec3'))))));
    const hot = varying(s.w.mul(smoothstep(0, 1.5, b.w.sub(6)))); const vc = varying(d.xyz);
    m.colorNode = vec4(vc, 1); m.roughnessNode = float(rough); m.metalnessNode = float(metal); m.emissiveNode = vec3(1, 0.35, 0.08).mul(hot);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  // l0/l1 life seconds; em makes chunks glow while young; flat biases spin axes to horizontal
  emit(n, o) {
    const c = typeof o.color === 'string' ? rgb(o.color) : o.color ?? [0.5, 0.5, 0.5];
    this.push(n, [o.x, o.y, o.z, o.spread ?? 0, o.dx ?? 0, o.dy ?? 1, o.dz ?? 0, o.cone ?? 1, o.v0 ?? 1, o.v1 ?? 5, o.l0 ?? 9, o.l1 ?? 16, o.s0 ?? 0.05, o.s1 ?? 0.25, 0, o.flat ?? 1, c[0], c[1], c[2], o.em ?? 0, o.g ?? 0, o.sy ?? o.spread ?? 0, o.vx ?? 0, o.vz ?? 0]);
  }
}

class StorageQuads {
  constructor(scene, cap, stride, order) {
    this.cap = cap; this.n = 0; this.stride = stride; this.data = new Float32Array(cap * stride * 4); this.attr = new THREE.StorageBufferAttribute(this.data, 4); this.attr.setUsage(THREE.DynamicDrawUsage);
    this.buf = storage(this.attr, 'vec4', cap * stride).toReadOnly(); this.geo = quad(); this.geo.instanceCount = 0;
    const m = this.mat = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide;
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
  }
  el(k) { return this.buf.element(instanceIndex.mul(this.stride).add(k)); }
  begin() { this.n = 0; }
  put(v) { if (this.n >= this.cap) return; this.data.set(v, this.n++ * this.stride * 4); }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n) return; this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, this.n * this.stride * 4); this.attr.needsUpdate = true; }
}

// Camera-facing beams for tracers, lasers and wires.
export class Beams extends StorageQuads {
  constructor(scene, cap = 1500) {
    super(scene, cap, 3, 22);
    const a = this.el(0), b = this.el(1), c = this.el(2), q = attribute('position', 'vec3').xy;
    const vq = varying(q), vc = varying(vec4(c.xyz, b.w)), vk = varying(c.w);
    const mid = mix(a.xyz, b.xyz, q.y.mul(0.5).add(0.5)), ax = normalize(b.xyz.sub(a.xyz).add(vec3(0.00001, 0, 0)));
    const side = normalize(cross(ax, cameraPosition.sub(mid)));
    this.mat.positionNode = mid.add(side.mul(q.x).mul(a.w)).add(ax.mul(q.y).mul(a.w));
    this.mat.fragmentNode = Fn(() => {
      const e = abs(vq.x), core = smoothstep(0.42, 0.1, e), halo = e.oneMinus().max(0).pow(2.4);
      const tail = mix(1, smoothstep(-1, 0.9, vq.y).pow(1.6), vk);
      const w = tail.mul(smoothstep(1, 0.94, abs(vq.y)));
      const hostile = step(vc.y.add(vc.z), vc.x.mul(0.9)); return vec4(vc.xyz.mul(halo.mul(0.7)).add(mix(vc.xyz, vec3(1), mix(0.7, 0.1, hostile)).mul(core)).mul(vc.w).mul(w), core.mul(w).mul(hostile).mul(0.6));
    })();
  }
  add(x0, y0, z0, x1, y1, z1, w, color, em = 4, tail = 1) { const c = typeof color === 'string' ? rgb(color) : color; this.put([x0, y0, z0, w, x1, y1, z1, em, c[0], c[1], c[2], tail]); }
}

// Flat ground markers: threat rings, support designators, player ring, objective zones.
export class Markers extends StorageQuads {
  constructor(scene, cap = 256) {
    super(scene, cap, 3, 10);
    // a: xyz, radius | b: type, progress, rot, aspect | c: rgb, alpha
    const a = this.el(0), b = this.el(1), c = this.el(2), q = attribute('position', 'vec3').xy;
    const cs = cos(b.z), sn = sin(b.z), p = q.mul(vec2(b.w, 1)).mul(a.w);
    this.mat.positionNode = a.xyz.add(vec3(p.x.mul(cs).add(p.y.mul(sn)), 0.06, p.y.mul(cs).sub(p.x.mul(sn))));
    // painted straight after the terrain and before anything standing on it, so slopes never bury a warning
    this.mat.depthTest = false; this.mat.transparent = false; this.mesh.renderOrder = -1;
    const vq = varying(q), vb = varying(b), vc = varying(c), vr = varying(a.w);
    this.mat.fragmentNode = Fn(() => {
      const ty = vb.x.add(0.5).floor(), r = length(vq), pr = vb.y, px = float(0.05).div(vr.max(0.2)).add(0.008);
      const ring = (rad, w) => smoothstep(w.add(px), w, abs(r.sub(rad)));
      const an = atan(vq.x, vq.y).div(6.2832).add(0.5);
      const al = float(0).toVar();
      If(ty.equal(0), () => { // threat: outline plus filling disc
        al.assign(ring(float(0.96), px).add(smoothstep(pr.add(px), pr, r).mul(0.44)).add(ring(pr, px).mul(0.6)));
      }).ElseIf(ty.equal(1), () => { // player ring with a facing tick; pr = health arc
        const arc = step(an, pr); al.assign(ring(float(0.86), px.mul(1.1)).mul(mix(0.18, 1, arc)));
        const tick = smoothstep(0.1, 0.05, abs(vq.x)).mul(step(0.9, vq.y)); al.assign(al.add(tick));
      }).ElseIf(ty.equal(2), () => { // designator: dashed ring, cross hairs
        const dash = step(0.35, fract(an.mul(24).add(U.time.mul(0.4))));
        al.assign(ring(float(0.95), px).mul(dash).add(ring(float(0.5), px.mul(0.6)).mul(0.5)));
        const cr = smoothstep(px, px.mul(0.4), min(abs(vq.x), abs(vq.y))).mul(step(r, 0.3)); al.assign(al.add(cr).add(smoothstep(0.95, 0.9, r).mul(0.1)));
      }).ElseIf(ty.equal(3), () => { // strip for gun runs, chevrons along +y
        const ed = smoothstep(0.93, 0.97, abs(vq.x)).add(smoothstep(0.985, 0.995, abs(vq.y)));
        const ch = step(0.62, fract(vq.y.mul(7).sub(abs(vq.x).mul(1.3)).sub(U.time.mul(1.4)))); al.assign(ed.mul(0.9).add(ch.mul(0.28)).mul(step(abs(vq.x), 1)));
      }).ElseIf(ty.equal(4), () => { // objective zone: slow pulse
        const w = fract(U.time.mul(0.45)); al.assign(ring(float(0.97), px).add(ring(w, float(0.03)).mul(w.oneMinus()).mul(0.7)).add(smoothstep(0.55, 1, r).mul(step(r, 0.97)).mul(0.1)));
        const arc = step(an, pr).mul(ring(float(0.88), px.mul(2))); al.assign(al.add(arc));
      }).ElseIf(ty.equal(6), () => { // friendly shell: a thin closing ring, never a fill
        al.assign(ring(pr.oneMinus().mul(0.8).add(0.12), px.mul(0.8)).add(smoothstep(0.1, 0.05, r)));
      }).Else(() => { // soft blob shadow
        al.assign(smoothstep(1, 0, r).mul(0.6));
      });
      const o = clamp(al, 0, 1.4).mul(vc.w);
      const hot = select(ty.equal(0), ring(float(0.905), px.mul(0.45)), 0); const bed = select(ty.equal(0), step(r, 0.97).mul(0.3).mul(vc.w), 0);
      return vec4(mix(vc.xyz, vec3(1, 0.93, 0.85), hot.clamp(0, 1)).mul(o.add(hot.mul(vc.w))).mul(select(ty.equal(5), 0, 1.5)), o.mul(0.85).add(bed).min(1));
    })();
  }
  add(type, x, y, z, radius, color, alpha = 1, progress = 1, rot = 0, aspect = 1) { const c = rgb(color); this.put([x, y, z, radius, type, progress, rot, aspect, c[0], c[1], c[2], alpha]); }
}

export class LightPool {
  constructor(scene, n = 10) {
    this.l = []; for (let i = 0; i < n; i++) { const p = new THREE.PointLight('#ffffff', 0, 12, 1.8); p.position.set(0, -50, 0); scene.add(p); this.l.push({ p, t: 0, d: 1, i: 0, pr: 0 }); }
  }
  flash(x, y, z, color, intensity, range, dur, priority = 1) {
    let best = null; for (const s of this.l) { if (s.t <= 0) { best = s; break; } const k = s.pr * (s.t / s.d); if (!best || k < best.pr * (best.t / best.d)) best = s; }
    if (best.t > 0 && best.pr * (best.t / best.d) > priority) return;
    best.p.position.set(x, y, z); best.p.color.set(color); best.i = intensity * U.fxK.value; best.d = best.t = dur; best.p.distance = range; best.pr = priority;
  }
  update(dt) { for (const s of this.l) { if (s.t > 0) { s.t -= dt; const k = cl(s.t / s.d); s.p.intensity = s.i * k * k; } else s.p.intensity = 0; } }
  clear() { for (const s of this.l) s.t = 0; }
}
