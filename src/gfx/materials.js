// Shared surface model. One node graph covers props, buildings and rigged units: vertex colour, grime near the
// ground, sand/snow settling on upward faces, rain wetness, edge wear and a dithered cut-out around the player.
import * as THREE from 'three/webgpu';
import { Fn, uniform, texture, attribute, positionWorld, positionLocal, normalWorld, normalLocal, cameraPosition, vec2, vec3, vec4, float, mix, smoothstep, clamp, abs, dot, length, select, screenCoordinate, interleavedGradientNoise, storage, instanceIndex, transformNormalToView, cameraViewMatrix, cameraProjectionMatrix, varying, mat3, normalize, max, step, sin, time, fract } from 'three/tsl';
import { noiseTexture } from './textures.js';

export const U = {
  focus: uniform(new THREE.Vector3()), focus2: uniform(new THREE.Vector3(0, -999, 0)), cutR: uniform(3.5),
  cover: uniform(new THREE.Color('#ffffff')), coverAmt: uniform(0),
  grime: uniform(new THREE.Color('#5a4a38')), grimeAmt: uniform(0.5),
  wet: uniform(0), wind: uniform(new THREE.Vector2(1, 0.3)), windAmt: uniform(0.5), time: uniform(0),
  cloud: uniform(0), rim: uniform(1), edge: uniform(0), fxK: uniform(1),
  sunDir: uniform(new THREE.Vector3(0.5, 1, 0.3)), sunCol: uniform(new THREE.Color('#ffffff')), skyCol: uniform(new THREE.Color('#8899aa')),
};
export let noiseTex;
export function initMaterials() { noiseTex = noiseTexture(); }

// Slow cloud shadows shared by ground, props and units.
export const cloudShade = (xz) => { const n = texture(noiseTex, xz.mul(0.0075).add(U.wind.mul(U.time.mul(0.0028)))).level(0).r.mul(0.7).add(texture(noiseTex, xz.mul(0.021).add(U.wind.mul(U.time.mul(0.004)))).level(0).r.mul(0.3)); return mix(1, 0.6, smoothstep(0.46, 0.62, n).mul(U.cloud)); };
// Planar noise projected on the dominant axis of a flat-shaded face.
export const boxNoise = (p, n, scale) => {
  const a = abs(n);
  const uvp = select(a.y.greaterThan(0.6), p.xz, select(a.x.greaterThan(a.z), p.zy, p.xy));
  return texture(noiseTex, uvp.mul(scale));
};
const cutout = Fn(() => {
  const keep = float(1).toVar();
  for (const f of [U.focus, U.focus2]) {
    const d = f.sub(cameraPosition), t = dot(positionWorld.sub(cameraPosition), d).div(dot(d, d));
    const near = length(positionWorld.sub(cameraPosition.add(d.mul(t))));
    const a = smoothstep(U.cutR.mul(0.84), U.cutR, near);
    const applies = t.lessThan(0.986).and(positionWorld.y.greaterThan(f.y.sub(0.1)));
    keep.assign(keep.min(select(applies, a, float(1))));
  }
  return keep.greaterThan(0.5);
});

function surface(mat, { dead, roof, rigged, pLocal, nWorld, flash, tint, cut, top = 1, grimeH = 1.1 }) {
  const col = attribute('color', 'vec3'), surf = attribute('surf', 'vec4');
  const nz = boxNoise(pLocal, nWorld, 0.31), fine = boxNoise(pLocal, nWorld, 1.7);
  let c = col.mul(mix(0.78, 1.16, nz.r)).mul(mix(0.9, 1.08, fine.g));
  // chipped paint and streaks
  const worn = smoothstep(0.62, 0.78, fine.r.mul(0.55).add(nz.b.mul(0.55))).mul(surf.w.max(0)).mul(0.45);
  c = mix(c, c.mul(1.5).add(0.03), worn);
  if (rigged) { const cu = vec2(pLocal.x.add(pLocal.z.mul(0.8)), pLocal.y.add(pLocal.z.mul(0.35))), n1 = texture(noiseTex, cu.mul(0.62)).r, n2 = texture(noiseTex, cu.mul(0.95).add(0.37)).g; const cam = mix(float(1), 0.58, smoothstep(0.52, 0.56, n1)).mul(mix(float(1), 1.28, smoothstep(0.58, 0.62, n2))); c = c.mul(select(abs(surf.w.sub(0.07)).lessThan(0.012), cam, float(1))); }
  if (dead) c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))).mul(0.95), dead.clamp(0, 1).mul(0.85));
  if (tint) c = c.mul(tint);
  const h = positionWorld.y;
  const gr = smoothstep(grimeH, 0.0, h.add(nz.r.mul(0.6).sub(0.3))).mul(U.grimeAmt).mul(surf.z.lessThan(0.05).select(1, 0));
  c = mix(c, U.grime.mul(mix(0.7, 1.1, nz.r)), gr.mul(0.7));
  const up = smoothstep(0.55, 0.85, nWorld.y);
  const cov = up.mul(smoothstep(float(1).sub(U.coverAmt), float(1.25).sub(U.coverAmt), nz.r.mul(0.7).add(fine.r.mul(0.3)).add(0.12))).mul(U.coverAmt.greaterThan(0.01).select(1, 0)).mul(top).mul(surf.z.lessThan(0.05).select(1, 0)).mul(surf.w.greaterThan(-0.5).select(1, 0));
  c = mix(c, U.cover.mul(mix(0.88, 1.05, fine.g)), cov);
  c = c.mul(mix(1, 0.62, U.wet.mul(float(1).sub(surf.y)))).mul(cloudShade(positionWorld.xz)).mul(mix(1, 0.62, U.wet.mul(up)));
  mat.colorNode = vec4(c, 1);
  mat.roughnessNode = clamp(surf.x.add(fine.g.sub(0.5).mul(0.25)).add(worn.mul(0.1)).sub(U.wet.mul(up.mul(0.45).add(0.2))), 0.12, 1);
  mat.metalnessNode = surf.y.mul(float(1).sub(gr)).mul(float(1).sub(cov));
  let em = col.mul(surf.z); if (dead) em = em.mul(float(1).sub(dead.clamp(0, 1)));
  if (flash) em = em.add(vec3(1.0, 0.86, 0.7).mul(flash));
  // moonlit edges on scenery, only where a theatre asks for them
  if (!rigged) em = em.add(vec3(0.32, 0.46, 0.72).mul(float(1).sub(clamp(dot(nWorld, normalize(cameraPosition.sub(positionWorld))), 0, 1)).pow(2)).mul(U.edge));
  mat.emissiveNode = em;
  if (roof) mat.maskShadowNode = roof; else if (cut) mat.maskShadowNode = float(1).greaterThan(0);
  if (cut) { mat.maskNode = roof ?? cutout(); }
  return mat;
}

// Buildings carry their own fade in userData: everything above door height dissolves together.
export function houseMaterial() {
  const m = new THREE.MeshStandardNodeMaterial(), f = uniform(0).onObjectUpdate(({ object }) => object?.userData.fade ?? 0);
  const roof = positionLocal.y.lessThan(1.15).or(interleavedGradientNoise(screenCoordinate.xy).greaterThan(f.mul(1.04)));
  return surface(m, { roof, pLocal: positionWorld, nWorld: normalWorld, cut: true });
}
export function staticMaterial({ cut = true, local = false, tint = null, top = 1 } = {}) {
  const m = new THREE.MeshStandardNodeMaterial();
  return surface(m, { pLocal: local ? positionLocal : positionWorld, nWorld: normalWorld, cut, tint, top });
}

// Storage-buffer driven instanced rig: every instance owns `bones` matrices, one draw call per unit type.
export class RigBatch {
  constructor(scene, geometry, bones, cap, { shadow = true, cut = false, rim = null, rimBase = 0, rimK = 0.5, rimFixed = false, xray = null } = {}) {
    this.bones = bones; this.cap = cap; this.n = 0;
    this.mats = new Float32Array(cap * bones * 16); this.info = new Float32Array(cap * 4);
    this.attr = new THREE.StorageBufferAttribute(this.mats, 16); this.iattr = new THREE.StorageBufferAttribute(this.info, 4);
    this.attr.setUsage(THREE.DynamicDrawUsage); this.iattr.setUsage(THREE.DynamicDrawUsage);
    const M = storage(this.attr, 'mat4', cap * bones).toReadOnly(), I = storage(this.iattr, 'vec4', cap).toReadOnly();
    const g = new THREE.InstancedBufferGeometry(); for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]); g.instanceCount = 0;
    const m = new THREE.MeshStandardNodeMaterial();
    const bm = M.element(instanceIndex.mul(bones).add(attribute('bone', 'float').toUint()));
    m.positionNode = bm.mul(vec4(attribute('position', 'vec3'), 1)).xyz;
    const nw = varying(bm.mul(vec4(attribute('normal', 'vec3'), 0)).xyz);
    const nn = normalize(nw);
    m.normalNode = normalize(transformNormalToView(nn));
    const info = varying(I.element(instanceIndex));
    surface(m, { dead: info.z, rigged: true, pLocal: varying(attribute('position', 'vec3').add(info.w)), nWorld: nn, flash: info.x, tint: mix(mix(vec3(1), vec3(0.5, 0.47, 0.44), info.z.clamp(0, 1)), vec3(0.16, 0.13, 0.11), info.y), cut, top: 0.35, grimeH: 0.55 });
    // a coloured fresnel edge keeps each side readable against any ground, day or night
    if (rim) { const f = float(1).sub(clamp(dot(nn, normalize(cameraPosition.sub(positionWorld))), 0, 1)).pow(2.6); m.emissiveNode = m.emissiveNode.add(uniform(new THREE.Color(rim)).mul(f.add(rimBase)).mul(rimK).mul(rimFixed ? 1 : U.rim).mul(float(1).sub(info.y)).mul(float(1).sub(info.z))); }
    this.material = m; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.geometry = g;
    scene.add(this.mesh);
    if (xray) { // flat silhouette wherever something else is in front, so you never lose yourself
      const x = new THREE.MeshBasicNodeMaterial(); x.vertexNode = Fn(() => { const p = bm.mul(vec4(attribute('position', 'vec3'), 1)).xyz.toVar(), vp = cameraProjectionMatrix.mul(cameraViewMatrix), c = vp.mul(vec4(p, 1)).toVar(), n = vp.mul(vec4(p.add(normalize(cameraPosition.sub(p)).mul(1.7)), 1)).toVar(); return vec4(c.xy, n.z.div(n.w).mul(c.w), c.w); })(); // depth is taken 1.7 m nearer the lens, so the body never hides itself
      x.colorNode = vec4(uniform(new THREE.Color(xray)).mul(0.9), 1); x.opacityNode = float(0.62); x.transparent = true; x.depthWrite = false; x.depthFunc = THREE.GreaterDepth; x.fog = false; const q = (this.ghost = new THREE.Mesh(g, x)); q.frustumCulled = false; q.renderOrder = 26; scene.add(q);
    }
  }
  begin() { this.n = 0; }
  // Returns the float offset of the instance's first matrix, or -1 when full.
  alloc(flash = 0, char = 0, seed = 0, dead = 0) { if (this.n >= this.cap) return -1; const i = this.n++; const o = i * 4; this.info[o] = flash; this.info[o + 1] = char; this.info[o + 2] = dead; this.info[o + 3] = seed; return i * this.bones * 16; }
  end() {
    this.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.ghost) this.ghost.visible = this.n > 0 && !this.noGhost; if (!this.n) return;
    this.attr.clearUpdateRanges(); this.attr.addUpdateRange(0, this.n * this.bones * 16); this.attr.needsUpdate = true;
    this.iattr.clearUpdateRanges(); this.iattr.addUpdateRange(0, this.n * 4); this.iattr.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.ghost?.removeFromParent(); this.geometry.dispose(); this.material.dispose(); }
}

// Instanced static props with O(1) add/remove.
const Z = new THREE.Matrix4().makeScale(0, 0, 0);
export class PropBatch {
  constructor(scene, geometry, cap, opt = {}) {
    this.cap = cap; this.free = []; this.top = 0;
    this.mesh = new THREE.InstancedMesh(geometry, opt.material ?? staticMaterial(opt), cap); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = opt.shadow ?? true; this.mesh.receiveShadow = true;
    scene.add(this.mesh);
  }
  add(m) { const i = this.free.pop() ?? this.top++; if (i >= this.cap) { this.top--; return -1; } this.mesh.setMatrixAt(i, m); this.mesh.count = this.top; this.mesh.instanceMatrix.needsUpdate = true; return i; }
  set(i, m) { if (i < 0) return; this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true; }
  remove(i) { if (i < 0) return; this.mesh.setMatrixAt(i, Z); this.free.push(i); this.mesh.instanceMatrix.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
