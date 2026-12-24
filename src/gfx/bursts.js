// BAD PENNY — GPU burst particles. Thousands of sparks per explosion at zero CPU cost: every particle's whole life is a pure
// function of (its static seed, its burst's origin/start time) evaluated in the vertex shader. Works on WebGPU and WebGL2.
import * as THREE from 'three/webgpu';
import { instancedBufferAttribute, positionGeometry, uv, uniform, uniformArray, vec2, vec3, float, int, cos, sin, exp, mix, step, pow, abs, saturate, smoothstep, varying, length, fract, mod } from 'three/tsl';

const K = 20; // simultaneous bursts (round-robin)

export class Bursts {
  constructor(perBurst) {
    this.M = perBurst; this.next = 0; this.t = 0;
    const N = K * perBurst;
    const a = new Float32Array(N * 4), b = new Float32Array(N * 4);
    for (let k = 0; k < K; k++) for (let i = 0; i < perBurst; i++) {
      const j = (k * perBurst + i) * 4;
      a[j] = Math.random() * Math.PI * 2; a[j + 1] = Math.random(); a[j + 2] = Math.random(); a[j + 3] = k;
      b[j] = Math.random(); b[j + 1] = (Math.random() - 0.5) * 2; b[j + 2] = Math.random(); b[j + 3] = Math.random();
    }
    const plane = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = plane.index; geo.setAttribute('position', plane.getAttribute('position')); geo.setAttribute('uv', plane.getAttribute('uv')); geo.setAttribute('normal', plane.getAttribute('normal'));
    geo.instanceCount = N;
    const A = instancedBufferAttribute(new THREE.InstancedBufferAttribute(a, 4)), B = instancedBufferAttribute(new THREE.InstancedBufferAttribute(b, 4));
    this.org = []; this.col = [];
    for (let k = 0; k < K; k++) { this.org.push(new THREE.Vector4(0, 0, -100, 0)); this.col.push(new THREE.Vector4(1, 1, 1, 10)); }
    const uOrg = uniformArray(this.org), uCol = uniformArray(this.col);
    this.uT = uniform(0);
    const idx = int(A.w);
    const O = uOrg.element(idx), C = uCol.element(idx);
    const age = this.uT.sub(O.z);
    const life = mix(float(0.35), float(1.25), A.z).mul(O.w.mul(0.22).add(0.7));
    const k = age.div(life);
    const alive = step(0.0, age).mul(step(k, 1.0));
    const sp0 = C.w.mul(mix(float(0.2), float(1.0), A.y.mul(A.y)).add(B.z.mul(0.25)));
    const drag = float(2.4);
    const dist = sp0.mul(float(1).sub(exp(drag.mul(age).negate()))).div(drag);
    const ang = A.x.add(B.y.mul(age).mul(0.8)); // a little curl
    const dir = vec2(cos(ang), sin(ang));
    const pos = O.xy.add(dir.mul(dist));
    const vel = sp0.mul(exp(drag.mul(age).negate()));
    const size = mix(float(0.34), float(0.05), k).mul(B.x.add(0.45)).mul(alive);
    const lx = positionGeometry.x.mul(size).mul(vel.mul(0.09).add(1.0)), ly = positionGeometry.y.mul(size);
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.positionNode = vec3(pos.x.add(lx.mul(dir.x)).sub(ly.mul(dir.y)), pos.y.add(lx.mul(dir.y)).add(ly.mul(dir.x)), float(0.7));
    const vK = varying(k), vCol = varying(C.xyz), vHot = varying(B.w);
    const q = uv().sub(0.5).mul(2.0);
    const ay = saturate(float(1).sub(abs(q.y)));
    const alpha = pow(ay, 2.0).mul(smoothstep(-1.0, 0.4, q.x)).mul(smoothstep(1.0, 0.7, q.x));
    // white-hot at birth, cooling into the burst colour, then ember
    const heat = saturate(float(1).sub(vK.mul(2.2)));
    mat.colorNode = mix(vCol, vec3(2.3, 2.1, 1.8), heat.mul(vHot.mul(0.5).add(0.25)));
    mat.opacityNode = alpha.mul(pow(saturate(float(1).sub(vK)), 1.4)).mul(0.7); // sparks, not a flashbang: ships under a burst stay readable
    mat.transparent = true; mat.depthWrite = false; mat.depthTest = false; mat.blending = THREE.AdditiveBlending; mat.fog = false; mat.lights = false;
    const mesh = (this.mesh = new THREE.Mesh(geo, mat));
    mesh.frustumCulled = false; mesh.renderOrder = 13; mesh.matrixAutoUpdate = false;
  }
  /** power ≈ 0.6 small pop … 3 boss chunk; radius = how far the fastest sparks travel (world units, roughly). */
  fire(x, y, power, col, radius) {
    const k = this.next; this.next = (k + 1) % K;
    this.org[k].set(x, y, this.t, power); this.col[k].set(col[0], col[1], col[2], radius * 2.6);
  }
  update(dt) { this.t += dt; this.uT.value = this.t; }
}

/** The Lantern's accretion spiral: thousands of motes falling inward forever, stateless. */
export function makeVortex(count, R, tint = [2.2, 1.0, 3.6]) {
  const a = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { a[i * 4] = Math.random(); a[i * 4 + 1] = Math.random(); a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = Math.random(); }
  const plane = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = plane.index; geo.setAttribute('position', plane.getAttribute('position')); geo.setAttribute('uv', plane.getAttribute('uv')); geo.setAttribute('normal', plane.getAttribute('normal'));
  geo.instanceCount = count;
  const A = instancedBufferAttribute(new THREE.InstancedBufferAttribute(a, 4));
  const uT = uniform(0), uI = uniform(1);
  // each mote spirals from the rim to the core over its own period, then respawns at the rim
  const period = mix(float(7), float(16), A.y);
  const ph = fract(uT.div(period).add(A.x));           // 0 rim → 1 core
  const rad = float(R).mul(pow(float(1).sub(ph), 1.6)).add(1.5);
  const ang = A.z.mul(6.2832).add(ph.mul(mix(float(5), float(11), A.w))).add(uT.mul(0.05));
  const dir = vec2(cos(ang), sin(ang));
  const tangent = vec2(dir.y.negate(), dir.x);
  const size = mix(float(0.1), float(0.34), A.w).mul(smoothstep(0.0, 0.08, ph)).mul(float(1).sub(smoothstep(0.92, 1.0, ph)));
  const stretch = ph.mul(5.0).add(1.5);
  const lx = positionGeometry.x.mul(size).mul(stretch), ly = positionGeometry.y.mul(size);
  const mat = new THREE.MeshBasicNodeMaterial();
  // local space: the mesh is placed at the Lantern; z slightly below the play plane so ships fly over it
  mat.positionNode = vec3(dir.x.mul(rad).add(lx.mul(tangent.x)).sub(ly.mul(tangent.y)), dir.y.mul(rad).add(lx.mul(tangent.y)).add(ly.mul(tangent.x)), A.y.mul(-6).sub(1));
  const vPh = varying(ph);
  const q = uv().sub(0.5).mul(2.0);
  mat.colorNode = mix(vec3(tint[0], tint[1], tint[2]), vec3(3.6, 3.4, 3.8), pow(vPh, 3.0));
  mat.opacityNode = pow(saturate(float(1).sub(length(q))), 1.6).mul(vPh.mul(0.75).add(0.2)).mul(uI);
  mat.transparent = true; mat.depthWrite = false; mat.depthTest = false; mat.blending = THREE.AdditiveBlending; mat.fog = false; mat.lights = false;
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 7;
  mesh.userData.tick = (dt) => { uT.value += dt; };
  mesh.userData.intensity = uI;
  return mesh;
}
