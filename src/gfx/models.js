// BAD PENNY — procedural ship / prop models. Everything is built from code, merged into
// at most two geometries per model (body + glow) with per-vertex colours and cached per kind.
// Convention: nose = +X, up (toward camera) = +Z, gameplay plane = XY.
import * as THREE from 'three/webgpu';

export const MAT_BODY = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.5, flatShading: true });
export const MAT_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
export const MAT_ROCK = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.95, flatShading: true });

// ───────────────────────────────────────────────────────────── palette
const P = { yel: 0xe6a81a, cream: 0xddd3b6, dark: 0x33363c, metal: 0x959ba4, blk: 0x131315, rust: 0x93502c, primer: 0xa85f3e, glass: 0x0d1d24, red: 0xb5382a };
const G = { rust: 0x8e4722, dk: 0x532a18, bone: 0xddd4bc, dark: 0x241f1c, flesh: 0x3c4a1e };
const C = { white: 0xeceff4, grey: 0xb3bac6, navy: 0x1c2e66, dark: 0x262b36 };
const H = { teal: 0x5f8482, tealDk: 0x47686a, orange: 0xc26a2a, cream: 0xcfc6ac, dark: 0x2c3034, metal: 0x8a9096, primer: 0x9a5a3c, deck: 0x3c4246 };
const GL = {
  teal: [0.12, 0.85, 1.0], amber: [1.0, 0.5, 0.06], green: [0.4, 1.0, 0.12], mag: [1.0, 0.06, 0.3], violet: [0.55, 0.22, 1.0],
  warm: [1.0, 0.62, 0.28], blue: [0.45, 0.75, 1.0], orange: [1.0, 0.3, 0.04], red: [1.0, 0.04, 0.03], pale: [0.72, 0.6, 1.0],
};
const PAL_PLAYER = { main: P.yel, alt: P.cream, dark: P.dark, metal: P.metal, glass: P.glass, hazA: P.yel, hazB: P.blk, glow: GL.teal, lamp: GL.amber, vane: GL.orange, tank: P.rust };
const PAL_ECHO = { main: 0x2b2d37, alt: 0x474b59, dark: 0x0e0e13, metal: 0x5a5e6c, glass: 0x08060f, hazA: 0x4a3470, hazB: 0x0a0a0d, glow: GL.violet, lamp: GL.violet, vane: GL.violet, tank: 0x1c1d24 };

// ───────────────────────────────────────────────────────────── helpers
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const XAXIS = new THREE.Vector3(1, 0, 0), ONE = new THREE.Vector3(1, 1, 1), Z3 = [0, 0, 0];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** mirror a half outline ([x,y>=0] nose→tail) into a closed symmetric outline */
function sym(pts) {
  const out = pts.map((p) => [p[0], p[1]]);
  for (let i = pts.length - 1; i >= 0; i--) if (pts[i][1] > 1e-6) out.push([pts[i][0], -pts[i][1]]);
  return out;
}
/** skin a list of closed convex-ish rings (arrays of [x,y,z]) into a capped solid, auto-oriented outward */
function skinGeo(rings) {
  const out = [];
  const n = rings[0].length;
  const tri = (a, b, c) => { out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], Bn = rings[i + 1];
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; tri(A[j], A[k], Bn[k]); tri(A[j], Bn[k], Bn[j]); }
  }
  const F = rings[0], L = rings[rings.length - 1];
  for (let j = 1; j < n - 1; j++) { tri(F[0], F[j + 1], F[j]); tri(L[0], L[j], L[j + 1]); }
  // orientation fix via signed volume
  let vol = 0;
  for (let i = 0; i < out.length; i += 9) {
    const ax = out[i], ay = out[i + 1], az = out[i + 2], bx = out[i + 3], by = out[i + 4], bz = out[i + 5], cx = out[i + 6], cy = out[i + 7], cz = out[i + 8];
    vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (vol < 0) for (let i = 0; i < out.length; i += 9) for (let k = 0; k < 3; k++) { const t = out[i + 3 + k]; out[i + 3 + k] = out[i + 6 + k]; out[i + 6 + k] = t; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
  return g;
}
/** octagonal fuselage loft along X. secs: [x, halfW, halfH, zc=0, yc=0]; t = top narrowing, c = chamfer */
function loftGeo(secs, t = 1, c = 0.3) {
  const u = (1 + t) / 2;
  return skinGeo(secs.map(([x, w, h, zc = 0, yc = 0]) => [
    [x, yc + w * t * (1 - c), zc + h], [x, yc + w * u, zc + h * (1 - c)], [x, yc + w, zc - h * (1 - c)], [x, yc + w * (1 - c), zc - h],
    [x, yc - w * (1 - c), zc - h], [x, yc - w, zc - h * (1 - c)], [x, yc - w * u, zc + h * (1 - c)], [x, yc - w * t * (1 - c), zc + h],
  ]));
}
/** box-section arc in the XY plane around the origin */
function arcGeo(R, a0, a1, w, h, steps, z = 0) {
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * i / steps, cs = Math.cos(a), sn = Math.sin(a), r0 = R - w / 2, r1 = R + w / 2, hh = h / 2, ch = Math.min(w, h) * 0.28;
    rings.push([[cs * (r0 + ch), sn * (r0 + ch), z + hh], [cs * (r1 - ch), sn * (r1 - ch), z + hh], [cs * r1, sn * r1, z + hh - ch], [cs * r1, sn * r1, z - hh + ch],
      [cs * (r1 - ch), sn * (r1 - ch), z - hh], [cs * (r0 + ch), sn * (r0 + ch), z - hh], [cs * r0, sn * r0, z - hh + ch], [cs * r0, sn * r0, z + hh - ch]]);
  }
  return skinGeo(rings);
}

class B {
  constructor(seed = 1) { this.rng = mulberry(seed); this.body = []; this.glow = []; this.engines = []; this.muzzles = []; this.extra = {}; }
  /** o: p [x,y,z], r [rx,ry,rz], s scale, m Matrix4, g glow intensity, j colour jitter, tag */
  add(geo, col, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const src = g.attributes.position.array, n = src.length / 3;
    const Pp = new Float32Array(src.length), Cc = new Float32Array(src.length);
    let m = o.m;
    if (!m) {
      const p = o.p || Z3, r = o.r, s = o.s;
      _e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0); _q.setFromEuler(_e);
      if (typeof s === 'number') _s.set(s, s, s); else if (s) _s.set(s[0], s[1], s[2]); else _s.set(1, 1, 1);
      m = _m.compose(_v.set(p[0], p[1], p[2]), _q, _s);
    }
    const flip = m.determinant() < 0;
    for (let i = 0; i < n; i++) { _v.fromArray(src, i * 3).applyMatrix4(m); _v.toArray(Pp, i * 3); }
    if (flip) for (let i = 0; i < Pp.length; i += 9) for (let k = 0; k < 3; k++) { const t = Pp[i + 3 + k]; Pp[i + 3 + k] = Pp[i + 6 + k]; Pp[i + 6 + k] = t; }
    let r, gg, bb;
    if (o.g) { r = col[0] * o.g; gg = col[1] * o.g; bb = col[2] * o.g; } else {
      if (Array.isArray(col)) { r = col[0]; gg = col[1]; bb = col[2]; } else { _c.setHex(col); r = _c.r; gg = _c.g; bb = _c.b; }
      const j = 1 + (this.rng() - 0.5) * 2 * (o.j ?? 0.09);
      r *= j; gg *= j; bb *= j;
    }
    for (let i = 0; i < n; i++) { Cc[i * 3] = r; Cc[i * 3 + 1] = gg; Cc[i * 3 + 2] = bb; }
    (o.g ? this.glow : this.body).push({ P: Pp, C: Cc, tag: o.tag });
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }
  box(sz, p, col, o) { return this.add(new THREE.BoxGeometry(sz[0], sz[1], sz[2]), col, { ...o, p }); }
  /** cylinder/cone along axis (default x): r1 at the negative end, r2 at the positive end */
  cyl(r1, r2, len, p, col, o = {}) {
    const g = new THREE.CylinderGeometry(r2, r1, len, o.seg || 8, 1, false);
    const ax = o.ax || 'x';
    if (ax === 'x') g.rotateZ(-Math.PI / 2); else if (ax === 'z') g.rotateX(Math.PI / 2);
    return this.add(g, col, { ...o, p });
  }
  sph(r, p, col, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.d ?? 1), col, { ...o, p }); }
  /** extruded top-view outline, total thickness `depth` centred on p.z */
  ext(pts, depth, p, col, o = {}) {
    const sh = new THREE.Shape();
    pts.forEach((q, i) => (i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])));
    sh.closePath();
    const bev = Math.min(o.bev ?? 0, depth * 0.49);
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth - 2 * bev, steps: 1, curveSegments: 1, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: o.grow ? 0 : -bev, bevelSegments: 1 });
    g.translate(0, 0, -(depth / 2 - bev));
    return this.add(g, col, { ...o, p });
  }
  loft(secs, col, o = {}) { return this.add(loftGeo(secs, o.t ?? 1, o.c ?? 0.3), col, o); }
  torus(R, tube, p, col, o = {}) { return this.add(new THREE.TorusGeometry(R, tube, o.rs || 5, o.ts || 16, o.arc || Math.PI * 2), col, { ...o, p }); }
  /** strut between two points (box, or tapered cylinder if o.round) */
  seg(a, c, w, col, o = {}) {
    const A = V(a[0], a[1], a[2]), Cn = V(c[0], c[1], c[2]), d = Cn.clone().sub(A), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(XAXIS, d.normalize());
    const m = new THREE.Matrix4().compose(A.add(Cn).multiplyScalar(0.5), q, ONE);
    let g;
    if (o.round) { g = new THREE.CylinderGeometry(w / 2 * (o.taper ?? 1), w / 2, len, o.round, 1, false); g.rotateZ(-Math.PI / 2); } else g = new THREE.BoxGeometry(len, w, o.h ?? w);
    return this.add(g, col, { ...o, m, p: undefined });
  }
  limb(pts, w, col, o = {}) { for (let i = 0; i < pts.length - 1; i++) this.seg(pts[i], pts[i + 1], w * (1 - 0.22 * i), col, o); return this; }
  light(p, r, gc, g = 3.5) { return this.add(new THREE.OctahedronGeometry(r, 0), gc, { p, g }); }
  /** engine nozzle whose exhaust exit is at p, facing -X */
  engine(p, r, gc = GL.teal, col = P.dark, lo = false, len = r * 1.7) {
    this.cyl(r, r * 0.7, len, [p[0] + len / 2, p[1], p[2]], col, { seg: lo ? 6 : 8 });
    if (!lo) this.cyl(r * 1.08, r * 1.08, len * 0.18, [p[0] + len * 0.55, p[1], p[2]], P.metal, { seg: 8 });
    this.cyl(r * 0.3, r * 0.72, r * 0.55, [p[0] - r * 0.26, p[1], p[2]], gc, { g: 4, seg: lo ? 4 : 6 });
    this.engines.push(V(p[0] - r * 0.3, p[1], p[2]));
    return this;
  }
  /** gun barrel starting at p, pointing +X */
  gun(p, len, r, col = P.dark, gc = null, lo = false) {
    this.cyl(r, r, len, [p[0] + len / 2, p[1], p[2]], col, { seg: lo ? 5 : 6 });
    if (lo) this.box([r * 2.4, r * 2.8, r * 2.8], [p[0] + len - r * 1.8, p[1], p[2]], col);
    else this.cyl(r * 1.55, r * 1.55, r * 2.4, [p[0] + len - r * 1.8, p[1], p[2]], col, { seg: 6 });
    if (gc) { if (lo) this.box([r * 0.7, r * 1.6, r * 1.6], [p[0] + len + r * 0.3, p[1], p[2]], gc, { g: 3 }); else this.cyl(r * 0.95, r * 0.95, r * 0.7, [p[0] + len + r * 0.3, p[1], p[2]], gc, { g: 3, seg: 5 }); }
    this.muzzles.push(V(p[0] + len, p[1], p[2]));
    return this;
  }
  /** hazard-stripe bar: alternating blocks along Y (or X) */
  hazard(p, sz, n, ca = P.yel, cb = P.blk, ax = 1) {
    for (let i = 0; i < n; i++) {
      const s = [sz[0], sz[1], sz[2]], q = [p[0], p[1], p[2]];
      s[ax] = sz[ax] / n; q[ax] = p[ax] - sz[ax] / 2 + (i + 0.5) * sz[ax] / n;
      this.box(s, q, i % 2 ? cb : ca, { j: 0.03 });
    }
    return this;
  }
}

function mergeParts(parts) {
  let n = 0;
  for (const p of parts) n += p.P.length;
  const pos = new Float32Array(n), col = new Float32Array(n);
  let o = 0;
  for (const p of parts) { pos.set(p.P, o); col.set(p.C, o); o += p.P.length; }
  return { pos, col };
}
function toGeometry(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(d.col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// ───────────────────────────────────────────────────────────── PLAYER
function tugCab(b, pal, x, y, z, s = 1) {
  // boxy cab with glass band + roof junk; shared DNA across runt/mongrel/dreadful
  b.loft([[x - 0.02 * s, 0.33 * s, 0.2 * s, z, y], [x + 0.36 * s, 0.35 * s, 0.22 * s, z, y], [x + 0.6 * s, 0.25 * s, 0.12 * s, z - 0.06 * s, y]], pal.alt, { t: 0.72 });
  b.box([0.1 * s, 0.5 * s, 0.07 * s], [x + 0.47 * s, y, z + 0.12 * s], pal.glass, { r: [0, 0.5, 0], j: 0 });
  b.box([0.03 * s, 0.4 * s, 0.03 * s], [x + 0.5 * s, y, z + 0.135 * s], pal.glow, { g: 1.6, r: [0, 0.5, 0] });
  b.box([0.2 * s, 0.3 * s, 0.04 * s], [x + 0.16 * s, y, z + 0.22 * s], pal.main);
  b.box([0.08 * s, 0.08 * s, 0.05 * s], [x + 0.04 * s, y + 0.2 * s, z + 0.23 * s], pal.dark);
  b.light([x + 0.04 * s, y + 0.2 * s, z + 0.28 * s], 0.035 * s, pal.lamp, 3);
}
function winch(b, pal, x, y, z, s = 1, lo = false) {
  for (const sg of [1, -1]) b.box([0.3 * s, 0.05 * s, 0.34 * s], [x + 0.05 * s, y + sg * 0.3 * s, z], pal.dark);
  b.cyl(0.13 * s, 0.13 * s, 0.56 * s, [x, y, z + 0.03 * s], pal.metal, { ax: 'y', seg: 8 });
  b.cyl(0.19 * s, 0.19 * s, 0.34 * s, [x, y, z + 0.03 * s], 0x6b5a45, { ax: 'y', seg: 8 });
  if (!lo) for (const sg of [1, -1]) b.cyl(0.24 * s, 0.24 * s, 0.04 * s, [x, y + sg * 0.21 * s, z + 0.03 * s], pal.main, { ax: 'y', seg: 8 });
  if (!lo) b.box([0.22 * s, 0.03 * s, 0.03 * s], [x - 0.25 * s, y + 0.04 * s, z + 0.05 * s], pal.metal);
  b.box([0.08 * s, 0.1 * s, 0.06 * s], [x - 0.38 * s, y + 0.04 * s, z + 0.05 * s], pal.hazA);
}
function tank(b, x, y, z, r, len, col, strap = P.dark, lo = false) {
  b.cyl(r, r, len, [x, y, z], col, { seg: lo ? 6 : 8 });
  if (lo) { for (const k of [-0.28, 0.28]) b.box([len * 0.08, r * 2.15, r * 1.5], [x + len * k, y, z + r * 0.3], strap); return; }
  b.cyl(r * 0.7, r * 0.7, len + r * 0.5, [x, y, z], col, { seg: 6 });
  for (const k of [-0.3, 0.3]) b.cyl(r * 1.08, r * 1.08, len * 0.07, [x + len * k, y, z], strap, { seg: 8 });
}

function runt(b) {
  const pal = PAL_PLAYER;
  // stubby hull
  b.loft([[-0.72, 0.3, 0.2], [-0.52, 0.42, 0.26], [0.22, 0.42, 0.26], [0.4, 0.36, 0.22]], P.yel, { t: 0.82 });
  b.loft([[-0.5, 0.46, 0.1, -0.2], [0.3, 0.46, 0.1, -0.2]], P.dark, { t: 1 });
  tugCab(b, pal, 0.32, 0.07, 0.08);
  // bull bar with hazard stripes
  b.hazard([0.99, 0.07, -0.06], [0.1, 0.86, 0.16], 7);
  for (const sg of [1, -1]) b.box([0.14, 0.06, 0.08], [0.9, 0.07 + sg * 0.3, -0.06], P.dark);
  // starboard arm + oversized rivet gun
  b.box([0.16, 0.36, 0.1], [0.05, -0.56, 0.02], P.dark);
  b.box([0.1, 0.3, 0.06], [-0.2, -0.56, 0.05], P.metal, { r: [0, 0, 0.5] });
  b.box([0.56, 0.22, 0.24], [0.12, -0.8, 0.03], P.metal);
  b.box([0.3, 0.24, 0.1], [0.02, -0.8, 0.17], P.primer);
  b.cyl(0.15, 0.15, 0.12, [-0.06, -0.8, 0.25], P.dark, { ax: 'z', seg: 8 });
  b.gun([0.38, -0.8, 0.03], 0.8, 0.075, P.dark, GL.amber);
  b.hazard([-0.2, -0.8, 0.0], [0.08, 0.23, 0.25], 3);
  // port exposed tanks
  tank(b, -0.12, 0.58, 0.02, 0.15, 0.62, P.cream);
  tank(b, -0.2, 0.84, 0.0, 0.1, 0.44, P.rust);
  b.box([0.08, 0.3, 0.06], [-0.2, 0.7, -0.06], P.dark);
  // mismatched panels
  b.box([0.3, 0.3, 0.03], [-0.3, -0.14, 0.262], P.metal);
  b.box([0.22, 0.26, 0.03], [0.02, 0.16, 0.262], P.primer);
  b.box([0.16, 0.2, 0.05], [-0.32, 0.2, 0.27], P.dark);
  b.box([0.34, 0.05, 0.035], [-0.15, -0.34, 0.25], P.cream);
  // winch drum at the rear
  winch(b, pal, -0.9, 0, 0.04);
  // mismatched engines
  b.engine([-0.82, -0.42, -0.06], 0.17);
  b.engine([-0.74, 0.36, -0.1], 0.11);
  b.box([0.3, 0.2, 0.2], [-0.52, -0.42, -0.04], P.cream);
  // lights + antenna
  b.light([0.2, -0.8, 0.2], 0.04, GL.amber);
  b.seg([0.4, 0.3, 0.3], [0.2, 0.42, 0.62], 0.025, P.metal);
}

function mongrel(b) {
  const pal = PAL_PLAYER;
  b.loft([[-0.85, 0.24, 0.17], [-0.6, 0.36, 0.24], [0.3, 0.36, 0.24], [0.5, 0.3, 0.2]], P.yel, { t: 0.8 });
  b.loft([[-0.6, 0.4, 0.09, -0.19], [0.4, 0.4, 0.09, -0.19]], P.dark);
  tugCab(b, pal, 0.42, 0, 0.07);
  b.hazard([1.08, 0, -0.05], [0.09, 0.62, 0.14], 5);
  for (const s of [1, -1]) {
    // wing + radiator fins
    b.ext([[0.35, 0.3], [0.12, 0.8], [-0.3, 1.08], [-0.62, 1.08], [-0.5, 0.3]], 0.1, [0, 0, -0.02], P.cream, { s: [1, s, 1], bev: 0.03 });
    for (let i = 0; i < 4; i++) b.box([0.34, 0.035, 0.05], [-0.36, s * (0.82 + i * 0.075), 0.04], i % 2 ? P.dark : P.metal, { j: 0.03 });
    b.hazard([-0.47, s * 1.1, -0.02], [0.34, 0.05, 0.11], 5, P.yel, P.blk, 0);
    // nacelle
    b.loft([[-0.8, 0.13, 0.14, 0, s * 0.58], [-0.5, 0.17, 0.17, 0, s * 0.58], [0.25, 0.17, 0.17, 0, s * 0.58], [0.5, 0.1, 0.1, 0, s * 0.58]], P.dark, { t: 0.85 });
    b.ext([[0.3, -0.12], [0.3, 0.12], [-0.35, 0.15], [-0.45, 0], [-0.35, -0.15]], 0.05, [0, s * 0.58, 0.18], s > 0 ? P.yel : P.metal, { bev: 0.015 });
    b.engine([-0.92, s * 0.58, 0], 0.15);
    b.gun([0.45, s * 0.58, 0], 0.62, 0.055, P.dark, GL.amber);
    b.light([-0.1, s * 1.06, 0.05], 0.035, GL.amber);
  }
  // bolted armour plates
  b.ext([[0.3, 0.26], [-0.1, 0.3], [-0.15, 0.04], [0.3, 0.04]], 0.05, [0, 0, 0.255], P.metal, { bev: 0.015 });
  b.ext([[0.3, -0.26], [-0.05, -0.3], [-0.1, -0.04], [0.3, -0.04]], 0.05, [0, 0, 0.255], P.yel, { bev: 0.015 });
  b.box([0.3, 0.44, 0.05], [-0.38, 0, 0.25], P.primer);
  for (const [x, y] of [[0.24, 0.2], [-0.08, 0.24], [0.24, -0.2], [-0.02, -0.24]]) b.box([0.035, 0.035, 0.03], [x, y, 0.29], P.dark, { j: 0 });
  tank(b, -0.36, 0.12, 0.3, 0.09, 0.3, P.rust);
  winch(b, pal, -0.95, 0, 0.02, 0.72);
  b.seg([0.5, -0.24, 0.26], [0.34, -0.34, 0.58], 0.025, P.metal);
}

function dread(b, pal, echo) {
  // long aggressive prow
  b.loft([[-1.0, 0.3, 0.2], [-0.7, 0.4, 0.26], [0.1, 0.4, 0.26], [0.6, 0.28, 0.2], [1.2, 0.14, 0.1], [1.72, 0.03, 0.03]], pal.main, { t: 0.78 });
  b.loft([[-0.7, 0.44, 0.09, -0.2], [0.5, 0.36, 0.09, -0.2], [1.1, 0.14, 0.05, -0.12]], pal.dark);
  for (const s of [1, -1]) {
    // prow blades
    b.ext([[1.78, 0.05], [0.95, 0.3], [0.25, 0.5], [0.2, 0.4], [0.85, 0.17]], 0.1, [0, 0, 0.02], pal.alt, { s: [1, s, 1], bev: 0.03 });
    b.hazard([0.62, s * 0.36, 0.08], [0.4, 0.05, 0.03], 4, pal.hazA, pal.hazB, 0);
    // wings
    b.ext([[0.2, 0.36], [-0.05, 1.1], [-0.5, 1.36], [-0.82, 1.3], [-0.72, 0.36]], 0.11, [0, 0, -0.02], pal.main, { s: [1, s, 1], bev: 0.035 });
    b.ext([[0.0, 0.5], [-0.15, 0.82], [-0.6, 0.82], [-0.6, 0.5]], 0.03, [0, 0, 0.045], pal.metal, { s: [1, s, 1] });
    // outboard nacelle + engines
    b.loft([[-1.0, 0.12, 0.13, 0, s * 0.98], [-0.6, 0.16, 0.16, 0, s * 0.98], [0.0, 0.16, 0.16, 0, s * 0.98], [0.3, 0.08, 0.08, 0, s * 0.98]], pal.dark, { t: 0.85 });
    b.engine([-1.12, s * 0.98, 0], 0.14, pal.glow, pal.dark, true);
    b.engine([-1.16, s * 0.24, 0], 0.17, pal.glow, pal.dark, !echo);
    b.gun([0.25, s * 0.98, 0], 0.6, 0.05, pal.dark, pal.lamp, true);
    b.gun([0.85, s * 0.25, -0.02], 0.62, 0.045, pal.dark, pal.lamp, true);
    // radiator vanes, fanned, faint glow strips
    for (let i = 0; i < 3; i++) {
      const rz = -s * (0.12 + i * 0.27), L = 0.78 - i * 0.14;
      const cx = -0.66 + i * 0.06, cy = s * (0.44 + i * 0.1), zz = 0.17 - i * 0.03;
      b.ext([[0, -0.08], [0, 0.08], [-L, 0.06], [-L - 0.1, -0.02]], 0.03, [cx, cy, zz], pal.metal, { r: [0, 0, rz] });
      b.box([L * 0.7, 0.024, 0.02], [cx - Math.cos(rz) * L * 0.5, cy - Math.sin(rz) * L * 0.5, zz + 0.02], pal.vane, { g: 1.5, r: [0, 0, rz] });
    }
    b.light([-0.6, s * 1.33, 0.04], 0.04, pal.lamp);
    tank(b, -0.3, s * 0.26, 0.3, 0.085, 0.34, pal.tank, pal.dark, true);
    if (echo) {
      b.ext([[0.9, 1.05], [-0.1, 1.2], [-0.2, 1.36]], 0.05, [0, 0, 0.0], pal.alt, { s: [1, s, 1] });
      b.ext([[0.55, 0.62], [-0.2, 0.68], [-0.25, 0.8]], 0.05, [0, 0, 0.05], pal.alt, { s: [1, s, 1] });
      b.ext([[-0.8, 1.3], [-1.5, 1.52], [-0.72, 1.12]], 0.05, [0, 0, 0.0], pal.alt, { s: [1, s, 1] });
    }
  }
  tugCab(b, pal, 0.12, 0, 0.14, 0.9);
  b.ext(sym([[0.05, 0], [-0.1, 0.2], [-0.6, 0.24], [-0.7, 0]]), 0.06, [0, 0, 0.26], pal.alt, { bev: 0.02 });
  winch(b, pal, -1.0, 0, 0.1, 0.6, true);
  if (echo) {
    b.ext([[0.2, 0], [-0.9, 0.05], [-1.25, 0.0], [-0.9, -0.05]], 0.3, [0, 0, 0.4], pal.alt, { bev: 0.0, r: [0, 0, 0], s: [1, 0.5, 1] });
    b.light([1.3, 0, 0.11], 0.035, pal.glow);
  }
}

function pip(b) {
  const o8 = (hx, hy, c) => [[hx, hy - c], [hx - c, hy], [-hx + c, hy], [-hx, hy - c], [-hx, -hy + c], [-hx + c, -hy], [hx - c, -hy], [hx, -hy + c]];
  b.ext(o8(0.5, 0.44, 0.14), 0.52, [0, 0, 0], P.cream, { bev: 0.12 });
  b.ext(o8(0.3, 0.3, 0.08), 0.06, [-0.1, 0, 0.27], P.yel, { bev: 0.02 });
  // eye visor on the upper-front slope
  b.box([0.2, 0.72, 0.16], [0.4, 0, 0.17], P.dark, { r: [0, 0.6, 0], j: 0 });
  for (const s of [1, -1]) {
    b.cyl(0.13, 0.13, 0.05, [0.44, s * 0.2, 0.24], GL.teal, { g: 2.2, ax: 'z', seg: 8, r: [0, 0.6, 0] });
    b.cyl(0.1, 0.07, 0.24, [-0.5, s * 0.3, -0.05], P.dark, { seg: 6 });
    b.cyl(0.03, 0.06, 0.06, [-0.65, s * 0.3, -0.05], GL.teal, { g: 4, seg: 5 });
    b.engines.push(V(-0.66, s * 0.3, -0.05));
    b.box([0.12, 0.08, 0.2], [0.05, s * 0.5, -0.05], P.yel);
  }
  b.box([0.2, 0.56, 0.1], [0.6, 0, -0.18], P.dark, { r: [0, -0.3, 0] });
  b.seg([-0.2, 0.18, 0.25], [-0.34, 0.3, 0.62], 0.035, P.metal);
  b.light([-0.34, 0.3, 0.65], 0.06, GL.amber);
  b.hazard([-0.38, 0, 0.27], [0.08, 0.5, 0.03], 5);
}

function drone(b) {
  b.ext(sym([[0.75, 0], [0.3, 0.3], [-0.45, 0.48], [-0.7, 0.22], [-0.6, 0]]), 0.3, [0, 0, 0], P.yel, { bev: 0.1 });
  b.ext(sym([[0.4, 0], [0.1, 0.18], [-0.4, 0.22], [-0.45, 0]]), 0.08, [0, 0, 0.16], P.dark, { bev: 0.03 });
  for (const s of [1, -1]) {
    b.ext([[0.1, 0.4], [-0.5, 0.78], [-0.7, 0.74], [-0.5, 0.4]], 0.06, [0, 0, 0], P.cream, { s: [1, s, 1] });
    b.light([-0.55, s * 0.74, 0.05], 0.045, GL.amber);
  }
  b.gun([0.3, 0, -0.04], 0.75, 0.07, P.dark, GL.amber);
  b.box([0.3, 0.2, 0.14], [0.3, 0, -0.06], P.metal);
  b.engine([-0.74, 0, 0], 0.17);
  b.box([0.05, 0.3, 0.02], [0.12, 0, 0.21], GL.teal, { g: 2 });
}

// ───────────────────────────────────────────────────────────── GLEANERS
function legs(b, list, w, col, tip = G.bone) {
  for (const [x, y, ax, len, lift = 0.18] of list) {
    const s = Math.sign(y), dx = Math.cos(ax), dy = Math.sin(ax) * s;
    const k = [x + dx * len * 0.5, y + dy * len * 0.5, lift], e = [x + dx * len * 0.75 + 0.1 * len, y + dy * len, -0.22 * len - 0.05];
    b.seg([x, y, 0], k, w, col, { h: w * 0.8 });
    b.seg(k, e, w * 0.65, tip, { h: w * 0.5 });
  }
}
function mite(b) {
  b.loft([[-0.62, 0.22, 0.14], [-0.3, 0.5, 0.3], [0.15, 0.44, 0.26], [0.42, 0.24, 0.15]], G.rust, { t: 0.55 });
  b.ext(sym([[0.2, 0], [0.05, 0.2], [-0.4, 0.26], [-0.58, 0]]), 0.1, [-0.02, 0.03, 0.28], G.dk, { bev: 0.03 });
  b.loft([[0.36, 0.2, 0.12], [0.62, 0.15, 0.09]], G.bone, { t: 0.7 });
  for (const s of [1, -1]) {
    const k = s > 0 ? 1 : 0.82; // asymmetric pincers
    b.ext([[0.5, 0.1], [0.78, 0.4], [1.08 * k, 0.36], [1.26 * k, 0.07], [1.02 * k, 0.2], [0.84, 0.2], [0.64, 0.02]], 0.12, [0, 0, 0], G.bone, { s: [1, s, 1] });
    b.light([0.6, s * 0.1, 0.1], 0.05, GL.green, 3.5);
  }
  legs(b, [[0.2, 0.36, 1.1, 0.6], [-0.05, 0.44, 1.6, 0.62], [-0.3, 0.4, 2.1, 0.62], [0.2, -0.36, 1.1, 0.6], [-0.05, -0.44, 1.6, 0.62], [-0.3, -0.4, 2.1, 0.5]], 0.09, G.dk);
  b.box([0.03, 0.03, 0.03], [-0.66, 0, 0], GL.green, { g: 3 });
  b.engines.push(V(-0.7, 0, 0));
  b.seg([-0.2, -0.2, 0.3], [-0.6, -0.36, 0.42], 0.03, G.dark);
}
function welder(b) {
  b.ext(sym([[0.4, 0], [0.34, 0.42], [0.02, 0.72], [-0.36, 0.56], [-0.46, 0]]), 0.4, [0, 0, 0], G.rust, { bev: 0.12 });
  b.ext(sym([[0.2, 0], [0.16, 0.3], [-0.05, 0.5], [-0.3, 0.38], [-0.36, 0]]), 0.1, [0, 0.03, 0.22], G.bone);
  b.ext([[0.1, -0.1], [-0.2, -0.38], [-0.3, -0.1]], 0.06, [0, 0, 0.26], G.dk);
  legs(b, [[0.12, 0.6, 1.0, 0.6], [-0.1, 0.66, 1.5, 0.62], [-0.3, 0.5, 2.1, 0.6], [0.12, -0.6, 1.3, 0.5], [-0.1, -0.66, 1.6, 0.62], [-0.3, -0.5, 2.2, 0.6]], 0.1, G.dk);
  // torch arm (starboard, big)
  b.limb([[0.3, -0.34, 0.05], [0.72, -0.62, 0.22], [1.2, -0.3, 0.06]], 0.17, G.bone, { h: 0.14 });
  b.cyl(0.07, 0.045, 0.32, [1.36, -0.24, 0.05], G.dark, { seg: 5, r: [0, 0, 0.3] });
  b.light([1.56, -0.18, 0.05], 0.055, GL.green, 5);
  b.muzzles.push(V(1.56, -0.18, 0.05));
  b.seg([0.72, -0.62, 0.24], [0.0, -0.3, 0.3], 0.035, G.dark);
  // gas bottle on the back + small claw
  tank(b, -0.16, 0.2, 0.3, 0.1, 0.36, G.bone, G.dark, true);
  b.ext([[0.36, 0.2], [0.66, 0.44], [0.9, 0.36], [0.98, 0.14], [0.8, 0.26], [0.66, 0.24], [0.44, 0.1]], 0.1, [0, 0, 0], G.bone);
  for (const y of [0.08, -0.1]) b.light([0.4, y, 0.12], 0.035, GL.green, 3);
  b.engines.push(V(-0.5, 0, 0));
}
function hauler(b) {
  b.loft([[-0.75, 0.4, 0.26], [-0.5, 0.52, 0.34], [0.4, 0.5, 0.32], [0.7, 0.34, 0.22]], G.rust, { t: 0.8 });
  b.ext(sym([[0.98, 0], [1.2, 0.3], [0.86, 0.36], [0.6, 0.48], [0.56, 0]]), 0.26, [0, 0, -0.04], G.bone);
  // cargo lumps (asymmetric)
  b.box([0.4, 0.36, 0.2], [0.0, 0.2, 0.38], G.dk, { r: [0, 0, 0.12] });
  b.box([0.3, 0.3, 0.16], [0.08, -0.24, 0.36], 0x5d6a52, { r: [0, 0, -0.2] });
  tank(b, 0.36, 0.0, 0.36, 0.1, 0.3, G.bone, G.dark, true);
  // rear crane / grapple arms
  const arm = (s, k) => {
    const pts = [[-0.45, s * 0.46, 0.2], [-1.0 * k, s * 0.98, 0.5], [-1.62 * k, s * 0.62, 0.2]];
    b.limb(pts, 0.2, G.dk, { h: 0.16 });
    b.box([0.24, 0.24, 0.2], pts[1], G.bone, { r: [0, 0, 0.6] });
    const e = pts[2];
    b.ext([[0, 0.1], [-0.34, 0.26], [-0.5, 0.08], [-0.3, 0.12], [-0.12, 0], [-0.3, -0.12], [-0.5, -0.08], [-0.34, -0.26], [0, -0.1]], 0.1, e, G.bone, { r: [0, 0, s * 0.3] });
    b.seg([-0.4, s * 0.2, 0.42], pts[1], 0.035, G.dark);
  };
  arm(1, 1); arm(-1, 0.84);
  for (const s of [1, -1]) for (const x of [0.4, 0.0]) b.seg([x, s * 0.45, 0], [x + 0.12, s * 0.86, -0.12], 0.13, G.dk, { round: 4, taper: 0.3 });
  for (const s of [1, -1]) {
    b.light([0.84, s * 0.2, 0.11], 0.05, GL.green, 3.5);
    b.box([0.2, 0.22, 0.2], [-0.8, s * 0.2, -0.04], G.dark);
    b.box([0.05, 0.14, 0.1], [-0.92, s * 0.2, -0.04], GL.green, { g: 3.5 });
    b.engines.push(V(-0.94, s * 0.2, -0.04));
  }
  b.muzzles.push(V(1.15, 0, 0));
}
function matriarch(b) {
  // layered frontal carapace
  const shell = (rx, ry, a) => { const pts = []; for (let i = 0; i <= 10; i++) { const t = -a + 2 * a * i / 10; pts.push([Math.cos(t) * rx, Math.sin(t) * ry]); } return pts; };
  b.ext(shell(0.78, 0.8, 1.95), 0.36, [0.22, 0, 0], G.rust, { bev: 0.1 });
  b.ext(shell(0.62, 0.62, 1.8), 0.22, [0.28, 0, 0.22], G.dk, { bev: 0.07 });
  b.ext(shell(0.42, 0.4, 1.7), 0.18, [0.36, 0, 0.38], G.bone, { bev: 0.07 });
  // armour ridge plates along the front rim
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36;
    b.ext([[0.14, 0], [0, 0.13], [-0.12, 0.1], [-0.12, -0.1], [0, -0.13]], 0.14, [0.22 + Math.cos(a) * 0.7, Math.sin(a) * 0.72, 0.16], i % 2 ? G.bone : 0xbfb49a, { r: [0, 0, a], bev: 0.04 });
  }
  // mandibles
  for (const s of [1, -1]) b.ext([[0.9, 0.12], [1.12, 0.34], [1.3, 0.2], [1.26, 0.04], [1.14, 0.16], [1.0, 0.04]], 0.12, [0, 0, -0.05], G.bone, { s: [1, s, 1], bev: 0.03 });
  for (const [y, x] of [[0.1, 0.72], [-0.1, 0.72], [0.24, 0.66], [-0.24, 0.66], [0, 0.56]]) b.light([x + 0.22, y, 0.4 - Math.abs(y) * 0.3], 0.03, GL.green, 4);
  // abdomen spine + exposed brood sac at the rear
  b.loft([[-0.2, 0.34, 0.2], [-0.6, 0.3, 0.16], [-0.95, 0.16, 0.1]], G.dark, { t: 0.8 });
  b.sph(0.3, [-0.72, 0, 0.1], G.flesh, { s: [1.25, 1.05, 0.8], d: 1 });
  const pods = [[-0.62, 0.14, 0.3], [-0.84, -0.1, 0.28], [-0.7, -0.2, 0.26], [-0.94, 0.12, 0.2], [-0.52, -0.06, 0.32], [-1.02, -0.04, 0.12]];
  for (const p of pods) b.sph(0.085, p, GL.green, { g: 2.6, d: 0 });
  for (const s of [1, -1]) {
    // ribs arching over the sac
    for (let i = 0; i < 3; i++) {
      const x = -0.5 - i * 0.2;
      b.limb([[x, s * 0.36, 0.0], [x - 0.03, s * 0.3, 0.3], [x - 0.05, s * 0.07, 0.42 - i * 0.04]], 0.07, G.bone, { h: 0.05 });
    }
    // vents
    b.box([0.2, 0.04, 0.05], [-0.36, s * 0.38, 0.14], GL.green, { g: 2.2, r: [0, 0, s * 0.3] });
    b.box([0.28, 0.1, 0.12], [-0.36, s * 0.38, 0.1], G.dark, { r: [0, 0, s * 0.3] });
  }
  const L = [];
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) L.push([0.5 - i * 0.26, s * (0.6 + (i === 2 ? 0.1 : 0.05)), 0.7 + i * 0.4, 0.42 + (i % 2) * 0.08, 0.2]);
  legs(b, L, 0.1, G.dk);
  b.seg([-0.3, 0.3, 0.2], [0.2, 0.5, 0.26], 0.03, G.dark);
  b.seg([-0.3, -0.26, 0.2], [0.1, -0.56, 0.24], 0.03, G.dark);
  b.engines.push(V(-1.05, 0.3, 0), V(-1.05, -0.3, 0));
  b.muzzles.push(V(1.25, 0, 0));
  b.extra.weak = V(-0.76, 0, 0.1);
}

// ───────────────────────────────────────────────────────────── COMBINE
function bailiff(b) {
  b.loft([[-0.82, 0.15, 0.13], [-0.5, 0.26, 0.18], [0.2, 0.22, 0.16], [1.2, 0.015, 0.015]], C.white, { t: 0.6 });
  b.ext(sym([[0.62, 0], [0.15, 0.13], [-0.1, 0]]), 0.1, [0, 0, 0.13], C.navy);
  b.box([0.26, 0.03, 0.02], [0.28, 0, 0.185], GL.mag, { g: 2.5 });
  for (const s of [1, -1]) {
    b.ext([[-0.72, 0.18], [-0.05, 0.18], [0.8, 0.98], [0.5, 1.06], [-0.2, 0.62]], 0.1, [0, 0, 0], C.white, { s: [1, s, 1], bev: 0.035 });
    b.ext([[-0.5, 0.26], [-0.16, 0.26], [0.45, 0.82], [0.28, 0.86], [-0.2, 0.52]], 0.03, [0, 0, 0.055], C.navy, { s: [1, s, 1] });
    b.box([0.5, 0.16, 0.14], [0.2, s * 0.56, -0.02], C.grey);
    b.gun([0.4, s * 0.56, -0.02], 0.66, 0.045, C.dark, GL.mag, true);
    b.ext([[-0.5, 0.1], [-0.98, 0.34], [-0.9, 0.1]], 0.05, [0, 0, 0.12], C.navy, { s: [1, s, 1], r: [s * 0.5, 0, 0] });
    b.engine([-0.9, s * 0.12, 0], 0.1, GL.mag, C.dark, true);
  }
}
function notary(b) {
  b.torus(0.84, 0.1, [0, 0, 0], C.white, { rs: 5, ts: 14 });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; b.box([0.26, 0.3, 0.26], [Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0], C.navy, { r: [0, 0, a] }); }
  b.loft([[-0.5, 0.14, 0.14], [-0.2, 0.26, 0.22], [0.2, 0.26, 0.22], [0.42, 0.12, 0.1]], C.white, { t: 0.7 });
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) b.seg([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0], 0.07, C.grey);
  b.torus(0.68, 0.022, [0, 0, 0.03], GL.mag, { g: 2.2, rs: 3, ts: 12 });
  b.cyl(0.13, 0.13, 0.05, [0.02, 0, 0.23], GL.mag, { g: 2.5, ax: 'z', seg: 6 });
  b.engines.push(V(-0.55, 0, 0));
  b.muzzles.push(V(0.45, 0, 0));
}
function auditor(b) {
  b.loft([[-0.62, 0.14, 0.12], [-0.3, 0.26, 0.2], [0.15, 0.24, 0.18], [0.45, 0.1, 0.09]], C.white, { t: 0.65 });
  b.ext(sym([[0.3, 0], [0.1, 0.12], [-0.2, 0.14], [-0.3, 0]]), 0.07, [0, 0, 0.17], C.navy);
  b.cyl(0.05, 0.04, 1.75, [1.2, 0, 0], C.dark, { seg: 6 });
  b.cyl(0.085, 0.085, 0.5, [0.6, 0, 0], C.grey, { seg: 6 });
  b.box([0.07, 0.15, 0.15], [1.3, 0, 0], C.navy);
  b.box([0.2, 0.2, 0.06], [2.0, 0, 0], C.dark);
  b.light([2.14, 0, 0], 0.045, GL.mag, 4);
  b.muzzles.push(V(2.1, 0, 0));
  for (const s of [1, -1]) {
    b.ext([[-0.1, 0.2], [-0.5, 0.78], [-0.95, 0.86], [-0.7, 0.2]], 0.06, [0, 0, 0], C.white, { s: [1, s, 1], bev: 0.02 });
    b.ext([[-0.3, 0.36], [-0.55, 0.7], [-0.8, 0.74], [-0.66, 0.36]], 0.025, [0, 0, 0.035], C.navy, { s: [1, s, 1] });
    b.ext([[0.3, 0.12], [0.1, 0.4], [-0.05, 0.4], [0.0, 0.12]], 0.04, [0, 0, 0], C.grey, { s: [1, s, 1] });
    b.light([-0.9, s * 0.84, 0.02], 0.035, GL.mag);
  }
  b.ext([[-0.2, 0], [-0.72, 0.0], [-0.8, 0.36], [-0.6, 0.36]], 0.04, [0, 0.02, 0.1], C.navy, { r: [Math.PI / 2, 0, 0] });
  b.box([0.2, 0.03, 0.02], [0.02, 0, 0.21], GL.mag, { g: 2.5 });
  b.engine([-0.7, 0, 0], 0.12, GL.mag, C.dark, true);
}
function lien(b) {
  b.sph(0.52, [0, 0, 0], C.white, { d: 0 });
  b.sph(0.4, [-0.12, 0, 0.0], C.navy, { d: 0, r: [0.5, 0.3, 0.6], s: [1.2, 1.2, 1.2] });
  const dirs = [[0.5, 0.86, 0], [0.5, -0.86, 0], [-0.5, 0.86, 0], [-0.5, -0.86, 0], [-1, 0, 0], [0.0, 0.5, 0.86], [0.0, -0.5, 0.86], [0.0, 0.5, -0.86], [0, -0.5, -0.86], [0.8, 0.45, 0.5], [0.8, -0.45, 0.5]];
  for (const d of dirs) b.seg([d[0] * 0.38, d[1] * 0.38, d[2] * 0.38], [d[0] * 0.98, d[1] * 0.98, d[2] * 0.98], 0.2, C.grey, { round: 4, taper: 0.05 });
  b.cyl(0.2, 0.16, 0.12, [0.5, 0, 0.0], C.dark, { seg: 8 });
  b.sph(0.14, [0.56, 0, 0.0], GL.red, { g: 4, d: 0 });
  b.box([0.1, 0.1, 0.03], [0.1, 0, 0.5], GL.red, { g: 3 });
  b.engines.push(V(-0.6, 0, 0));
}
function frigate(b) {
  const hull = [[1.2, 0], [0.98, 0.1], [0.5, 0.2], [0.12, 0.32], [-0.5, 0.36], [-0.92, 0.3], [-1.16, 0.2], [-1.2, 0]];
  b.ext(sym(hull), 0.22, [0, 0, 0], C.white, { bev: 0.06 });
  b.ext(sym(hull.map(([x, y]) => [x * 0.94 - 0.03, y * 1.12])), 0.1, [0, 0, -0.1], C.grey, { bev: 0.04 });
  b.ext(sym([[0.86, 0], [0.5, 0.08], [0.1, 0.16], [-0.9, 0.16], [-1.0, 0]]), 0.1, [0, 0, 0.13], C.grey, { bev: 0.03 });
  // prow navy chevrons + flank panels
  for (const s of [1, -1]) {
    b.ext([[1.05, 0.05], [0.6, 0.16], [0.5, 0.16], [0.9, 0.05]], 0.02, [0, 0, 0.115], C.navy, { s: [1, s, 1] });
    b.ext([[0.06, 0.3], [-0.5, 0.33], [-0.5, 0.25], [0.06, 0.22]], 0.02, [0, 0, 0.115], C.navy, { s: [1, s, 1] });
    b.ext([[-0.3, 0.34], [-0.62, 0.62], [-1.04, 0.62], [-0.98, 0.28]], 0.08, [0, 0, -0.02], C.white, { s: [1, s, 1], bev: 0.025 });
    b.ext([[-0.5, 0.4], [-0.68, 0.56], [-0.96, 0.56], [-0.92, 0.4]], 0.02, [0, 0, 0.03], C.navy, { s: [1, s, 1] });
    // shield generator sponsons
    b.box([0.2, 0.22, 0.1], [-0.12, s * 0.42, 0.0], C.grey);
    b.cyl(0.085, 0.085, 0.05, [-0.12, s * 0.48, 0.07], C.navy, { ax: 'z', seg: 8 });
    // engines
    b.engine([-1.24, s * 0.09, 0], 0.07, GL.mag, C.dark);
    b.engine([-1.2, s * 0.24, 0], 0.055, GL.mag, C.dark);
    b.engine([-1.08, s * 0.5, -0.02], 0.045, GL.mag, C.dark);
    for (const x of [0.9, 0.5, 0.1, -0.3]) b.box([0.03, 0.012, 0.012], [x, s * (x > 0.5 ? 0.115 - (x - 0.5) * 0.2 : x > 0.12 ? 0.2 + (0.5 - x) * 0.3 : 0.325), 0.115], GL.mag, { g: 3 });
    b.box([0.5, 0.02, 0.012], [0.42, s * 0.04, 0.185], GL.mag, { g: 1.6 });
  }
  // hardpoint pads
  const hp = [[0.66, 0.1], [0.66, -0.1], [0.2, 0.22], [0.2, -0.22], [-0.86, 0.22], [-0.86, -0.22]];
  for (const [x, y] of hp) { b.cyl(0.075, 0.085, 0.03, [x, y, 0.125], C.dark, { ax: 'z', seg: 8 }); b.cyl(0.05, 0.05, 0.02, [x, y, 0.145], C.navy, { ax: 'z', seg: 8 }); }
  b.extra.hardpoints = hp.map(([x, y]) => V(x, y, 0.16));
  b.extra.shieldgens = [V(-0.12, 0.48, 0.1), V(-0.12, -0.48, 0.1)];
  // bridge tower
  b.loft([[-0.78, 0.12, 0.1, 0.26], [-0.36, 0.14, 0.1, 0.26], [-0.26, 0.08, 0.06, 0.24]], C.white, { t: 0.7 });
  b.loft([[-0.7, 0.07, 0.07, 0.42], [-0.44, 0.09, 0.07, 0.42], [-0.38, 0.05, 0.04, 0.4]], C.navy, { t: 0.7 });
  b.box([0.02, 0.14, 0.02], [-0.385, 0, 0.44], GL.mag, { g: 3 });
  b.box([0.02, 0.2, 0.02], [-0.3, 0, 0.3], GL.mag, { g: 2 });
  b.seg([-0.66, 0.0, 0.48], [-0.74, 0.0, 0.72], 0.02, C.grey);
  b.cyl(0.07, 0.02, 0.05, [-0.6, -0.08, 0.5], C.grey, { ax: 'z', seg: 6 });
  // dorsal trench greebles
  for (let i = 0; i < 5; i++) b.box([0.08, 0.1 + (i % 2) * 0.06, 0.03], [0.0 - i * 0.04 + (i > 2 ? -0.85 : 0), (i % 2 ? 0.05 : -0.05), 0.19], i % 2 ? C.dark : C.white);
  b.box([0.3, 0.06, 0.04], [0.36, 0, 0.19], C.dark);
  b.muzzles.push(V(1.2, 0, 0));
}
function turret(b) {
  b.cyl(0.86, 0.72, 0.26, [0, 0, 0], C.grey, { ax: 'z', seg: 10 });
  b.cyl(0.58, 0.44, 0.26, [0, 0, 0.24], C.white, { ax: 'z', seg: 8 });
  b.box([0.5, 0.8, 0.24], [0.3, 0, 0.2], C.navy);
  for (const s of [1, -1]) { b.gun([0.4, s * 0.24, 0.2], 1.1, 0.085, C.dark, GL.mag); b.box([0.3, 0.14, 0.14], [0.7, s * 0.24, 0.2], C.grey); }
  b.box([0.2, 0.04, 0.02], [-0.1, 0, 0.375], GL.mag, { g: 2.5 });
  for (let i = 0; i < 5; i++) { const a = 0.9 + i * 1.12; b.box([0.14, 0.14, 0.1], [Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.13], C.navy, { r: [0, 0, a] }); }
}
function shieldgen(b) {
  b.cyl(0.8, 0.62, 0.24, [0, 0, 0], C.navy, { ax: 'z', seg: 6 });
  b.cyl(0.5, 0.38, 0.2, [0, 0, 0.2], C.white, { ax: 'z', seg: 6 });
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 3, cs = Math.cos(a), sn = Math.sin(a);
    b.limb([[cs * 0.66, sn * 0.66, 0.08], [cs * 0.9, sn * 0.9, 0.5], [cs * 0.5, sn * 0.5, 0.86]], 0.17, C.white, { h: 0.12 });
    b.box([0.06, 0.03, 0.03], [cs * 0.86, sn * 0.86, 0.56], GL.mag, { g: 3, r: [0, 0, a] });
  }
  b.sph(0.23, [0, 0, 0.62], [1.0, 0.35, 0.6], { g: 2.2, d: 1 });
  b.cyl(0.2, 0.14, 0.14, [0, 0, 0.36], C.dark, { ax: 'z', seg: 6 });
}

// ───────────────────────────────────────────────────────────── PROPS
function blackbox(b) {
  const o8 = (hx, hy, c) => [[hx, hy - c], [hx - c, hy], [-hx + c, hy], [-hx, hy - c], [-hx, -hy + c], [-hx + c, -hy], [hx - c, -hy], [hx, -hy + c]];
  b.ext(o8(0.62, 0.42, 0.1), 0.5, [0, 0, 0], 0xf06a14, { bev: 0.1 });
  for (const x of [-0.3, 0.3]) b.box([0.1, 0.86, 0.52], [x, 0, 0], 0xe9e4d6, { j: 0.02 });
  b.box([0.3, 0.4, 0.05], [0, 0, 0.26], P.dark);
  for (const s of [1, -1]) {
    b.box([0.06, 0.4, 0.06], [s * 0.78, 0, 0.05], P.metal);
    for (const t of [1, -1]) b.box([0.2, 0.06, 0.06], [s * 0.7, t * 0.2, 0.05], P.metal);
  }
  b.light([0, 0, 0.31], 0.075, GL.red, 4);
  for (const y of [0.12, -0.12]) b.box([0.2, 0.03, 0.02], [0, y, 0.29], 0xf06a14, { j: 0 });
}
function cell(b) {
  b.cyl(0.36, 0.36, 1.2, [0, 0, 0], P.dark, { seg: 10 });
  for (const s of [1, -1]) {
    b.cyl(0.42, 0.42, 0.16, [s * 0.62, 0, 0], P.yel, { seg: 10 });
    b.cyl(0.2, 0.2, 0.1, [s * 0.73, 0, 0], P.metal, { seg: 6 });
    b.cyl(0.385, 0.385, 0.07, [s * 0.3, 0, 0], GL.blue, { g: 2.6, seg: 10 });
  }
  b.cyl(0.385, 0.385, 0.05, [0, 0, 0], GL.blue, { g: 2.0, seg: 10 });
  b.box([0.5, 0.06, 0.06], [0, 0, 0.44], P.metal);
  for (const s of [1, -1]) b.box([0.06, 0.06, 0.12], [s * 0.24, 0, 0.4], P.metal);
}
function pylon(b) {
  b.cyl(0.8, 0.66, 0.24, [0, 0, 0], P.dark, { ax: 'z', seg: 6 });
  b.cyl(0.52, 0.46, 0.16, [0, 0, 0.18], P.yel, { ax: 'z', seg: 6 });
  b.torus(0.3, 0.07, [0, 0, 0.28], P.metal, { rs: 4, ts: 8 });
  b.cyl(0.25, 0.25, 0.04, [0, 0, 0.265], P.blk, { ax: 'z', seg: 8, j: 0 });
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3, cs = Math.cos(a), sn = Math.sin(a);
    b.limb([[cs * 0.6, sn * 0.6, 0.1], [cs * 1.0, sn * 1.0, 0.45], [cs * 0.62, sn * 0.62, 0.9]], 0.2, i ? P.cream : P.yel, { h: 0.12 });
    b.light([cs * 0.6, sn * 0.6, 0.94], 0.045, GL.amber, 2.5);
    const m = a + Math.PI / 3;
    b.hazard([Math.cos(m) * 0.62, Math.sin(m) * 0.62, 0.13], [0.06, 0.4, 0.02], 4, P.yel, P.blk, 1);
  }
  b.extra.socket = V(0, 0, 0.4);
}
function mine(b) {
  b.sph(0.46, [0, 0, 0], P.dark, { d: 1, s: [1, 1, 0.75] });
  b.torus(0.47, 0.06, [0, 0, 0], P.metal, { rs: 4, ts: 10 });
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + 0.2, L = i % 2 ? 0.95 : 0.74, cs = Math.cos(a), sn = Math.sin(a);
    b.seg([cs * 0.4, sn * 0.4, 0], [cs * L, sn * L, 0], 0.16, P.metal, { round: 5, taper: 0.3 });
    if (i % 2) b.light([cs * (L + 0.03), sn * (L + 0.03), 0], 0.05, GL.amber, 3.5);
  }
  for (const s of [1, -1]) b.seg([0, 0, s * 0.3], [0, 0, s * 0.62], 0.14, P.metal, { round: 5, taper: 0.3 });
  b.cyl(0.16, 0.16, 0.04, [0.14, 0.1, 0.33], GL.amber, { g: 3, ax: 'z', seg: 6 });
  b.cyl(0.21, 0.21, 0.03, [0.14, 0.1, 0.32], P.blk, { ax: 'z', seg: 6, j: 0 });
}
function cargo(b) {
  b.box([1.2, 0.86, 0.74], [0, 0, 0], 0x4f7384);
  for (const x of [-0.56, 0, 0.56]) b.box([0.09, 0.92, 0.8], [x, 0, 0], 0x3a5868);
  for (const y of [-0.4, 0.4]) b.box([1.26, 0.08, 0.8], [0, y, 0], 0x3a5868);
  for (const sx of [1, -1]) for (const sy of [1, -1]) b.box([0.14, 0.14, 0.84], [sx * 0.57, sy * 0.4, 0], P.yel);
  b.box([0.3, 0.2, 0.02], [-0.28, 0.12, 0.38], P.cream);
  b.box([0.18, 0.5, 0.03], [0.28, 0, 0.385], P.primer, { r: [0, 0, 0.2] });
}
function missile(b) {
  b.cyl(0.1, 0.1, 0.9, [0, 0, 0], 0xd8d8d2, { seg: 6 });
  b.cyl(0.1, 0.01, 0.3, [0.6, 0, 0], 0xc0392b, { seg: 6 });
  b.cyl(0.105, 0.105, 0.1, [0.2, 0, 0], P.dark, { seg: 6 });
  for (let i = 0; i < 4; i++) b.ext([[-0.2, 0.08], [-0.45, 0.3], [-0.52, 0.3], [-0.45, 0.08]], 0.025, [0, 0, 0], P.dark, { r: [i * Math.PI / 2 + Math.PI / 4, 0, 0] });
  b.cyl(0.04, 0.09, 0.12, [-0.5, 0, 0], GL.amber, { g: 4, seg: 5 });
  b.engines.push(V(-0.56, 0, 0));
}

function lantern(b) {
  // broken ring gate, centre left empty for the engine-rendered core
  const arcs = [[0.15, 1.25], [1.5, 2.35], [2.62, 3.5], [3.86, 4.42], [4.7, 5.95]];
  const R = 1.0;
  const nodes = [];
  arcs.forEach(([a0, a1], k) => {
    const steps = Math.max(3, Math.round((a1 - a0) / 0.14));
    b.add(arcGeo(R, a0, a1, 0.19, 0.16, steps), k % 2 ? 0x565b6b : 0x646a7c, { j: 0.05 });
    b.add(arcGeo(R + 0.11, a0 + 0.06, a1 - 0.1, 0.06, 0.24, Math.max(2, steps >> 1)), 0x3a3d4a, { j: 0.05 });
    b.add(arcGeo(R - 0.1, a0 + 0.12, a1 - 0.05, 0.03, 0.05, Math.max(2, steps >> 1), 0.05), 0x8a8fa0, { j: 0.05 });
    // ribs / collars
    for (let a = a0 + 0.1; a < a1 - 0.05; a += 0.22) {
      const cs = Math.cos(a), sn = Math.sin(a);
      b.box([0.25, 0.05, 0.22], [cs * R, sn * R, 0], 0x2e313c, { r: [0, 0, a] });
    }
    // inner emitter spines pointing at the centre
    const ns = Math.max(1, Math.round((a1 - a0) / 0.42));
    for (let i = 0; i < ns; i++) {
      const a = a0 + (a1 - a0) * (i + 0.5) / ns, cs = Math.cos(a), sn = Math.sin(a), L = 0.26 + ((i + k) % 3) * 0.06;
      b.seg([cs * (R - 0.06), sn * (R - 0.06), 0], [cs * (R - 0.06 - L), sn * (R - 0.06 - L), 0], 0.09, 0x9096a8, { round: 4, taper: 0.15 });
      b.box([0.1, 0.1, 0.08], [cs * (R - 0.1), sn * (R - 0.1), 0], 0x30333f, { r: [0, 0, a] });
      if ((i + k) % 2 === 0) { b.light([cs * (R - 0.09 - L), sn * (R - 0.09 - L), 0], 0.028, GL.pale, 3.5); nodes.push(V(cs * (R - 0.09 - L), sn * (R - 0.09 - L), 0)); }
    }
    // torn struts dangling into the gaps
    for (const [a, dir] of [[a0, -1], [a1, 1]]) {
      const cs = Math.cos(a), sn = Math.sin(a);
      for (let i = 0; i < 3; i++) {
        const rr = R - 0.06 + i * 0.06, len = 0.08 + b.rng() * 0.16, da = dir * len / rr, zz = (b.rng() - 0.5) * 0.12;
        b.seg([cs * rr, sn * rr, (i - 1) * 0.04], [Math.cos(a + da) * (rr + (b.rng() - 0.5) * 0.1), Math.sin(a + da) * (rr + (b.rng() - 0.5) * 0.1), zz], 0.022, 0x4a4e5c);
      }
      b.box([0.03, 0.17, 0.15], [cs * R, sn * R, 0], 0x1c1d24, { r: [0, 0, a + Math.PI / 2 + 0.2 * dir] });
    }
    const am = (a0 + a1) / 2;
    b.box([0.05, 0.03, 0.02], [Math.cos(am) * (R + 0.02), Math.sin(am) * (R + 0.02), 0.075], GL.pale, { g: 3, r: [0, 0, am + Math.PI / 2] });
  });
  // drifting broken chunks in the gaps
  for (const [a, r, s] of [[1.38, 1.02, 0.07], [2.5, 0.97, 0.05], [3.68, 1.05, 0.08], [4.56, 0.98, 0.05], [6.1, 1.01, 0.06]]) {
    b.box([s * 1.6, s, s * 0.9], [Math.cos(a) * r, Math.sin(a) * r, (b.rng() - 0.5) * 0.1], 0x555a6a, { r: [b.rng() * 3, b.rng() * 3, b.rng() * 3] });
    b.box([s * 0.9, s * 0.2, s * 1.3], [Math.cos(a + 0.05) * (r - 0.08), Math.sin(a + 0.05) * (r - 0.08), (b.rng() - 0.5) * 0.1], 0x3a3d4a, { r: [b.rng() * 3, b.rng() * 3, b.rng() * 3] });
  }
  b.extra.nodes = nodes;
}

// ───────────────────────────────────────────────────────────── THE BAD PENNY (+ wrecks)
function pennyParts(b, wreck) {
  const hullCols = [H.teal, H.teal, H.tealDk, H.teal, H.teal, H.tealDk, H.primer, H.teal, H.cream, H.teal, H.tealDk, H.teal];
  // fat hull built as mismatched ring sections
  const xs = [-1.0, -0.85, -0.68, -0.51, -0.34, -0.17, 0, 0.17, 0.34, 0.51, 0.68, 0.85, 1.0, 1.1];
  const sec = (x) => (x > 0.9 ? [x, 0.36 - (x - 0.85) * 0.75, 0.3 - (x - 0.85) * 0.6] : x < -0.9 ? [x, 0.32, 0.26] : [x, 0.36, 0.3]);
  for (let i = 0; i < xs.length - 1; i++) b.loft([sec(xs[i]), sec(xs[i + 1])], i === 9 ? H.orange : hullCols[i % hullCols.length], { t: 0.8, j: 0.1, tag: 'hull' });
  // faded orange stripe along the spine, broken
  for (const [x, l] of [[-0.6, 0.42], [-0.1, 0.36], [0.33, 0.24]]) b.box([l, 0.09, 0.012], [x, 0.14, 0.303], H.orange, { j: 0.12 });
  // keel
  b.loft([[-0.8, 0.2, 0.08, -0.33], [0.7, 0.2, 0.08, -0.33], [0.95, 0.1, 0.05, -0.28]], H.dark);
  // bridge (front top) with warm windows
  b.loft([[0.5, 0.2, 0.1, 0.36], [0.82, 0.22, 0.1, 0.36], [0.98, 0.14, 0.06, 0.32]], H.cream, { t: 0.7 });
  b.box([0.16, 0.2, 0.05], [0.62, -0.02, 0.48], H.tealDk);
  if (!wreck) {
    b.box([0.02, 0.26, 0.025], [0.925, 0, 0.385], GL.warm, { g: 2.6, r: [0, 0.4, 0] });
    for (const x of [0.56, 0.66, 0.76]) for (const s of [1, -1]) b.box([0.04, 0.012, 0.02], [x, s * 0.19, 0.4], GL.warm, { g: 2.4 });
    b.light([0.62, -0.02, 0.53], 0.02, GL.amber, 3);
  }
  // hangar mouth on the +Y side: frame, dark opening, landing deck with guide lights
  b.box([0.64, 0.12, 0.44], [-0.05, 0.4, -0.02], H.dark, { j: 0.02 });
  b.box([0.08, 0.2, 0.5], [-0.38, 0.42, -0.02], H.cream);
  b.box([0.08, 0.2, 0.5], [0.28, 0.42, -0.02], H.metal);
  b.hazard([-0.05, 0.47, 0.21], [0.58, 0.1, 0.05], 8, P.yel, P.blk, 0);
  b.box([0.62, 0.36, 0.04], [-0.05, 0.62, -0.2], H.deck);
  b.box([0.5, 0.03, 0.045], [-0.05, 0.78, -0.2], H.orange);
  for (const s of [1, -1]) b.seg([-0.05 + s * 0.3, 0.78, -0.2], [-0.05 + s * 0.36, 0.42, 0.18], 0.02, H.metal);
  if (!wreck) {
    b.box([0.5, 0.03, 0.03], [-0.05, 0.465, -0.16], GL.warm, { g: 3 });
    for (const x of [-0.26, -0.12, 0.02, 0.16]) b.box([0.025, 0.025, 0.012], [x, 0.7, -0.176], GL.warm, { g: 3 });
    b.box([0.3, 0.02, 0.012], [-0.05, 0.56, -0.177], GL.warm, { g: 1.5 });
  }
  // crane arms
  b.cyl(0.08, 0.07, 0.1, [0.22, -0.12, 0.33], P.yel, { ax: 'z', seg: 8 });
  b.limb([[0.22, -0.12, 0.38], [0.5, -0.5, 0.56], [0.86, -0.62, 0.36]], 0.06, P.yel);
  b.seg([0.86, -0.62, 0.36], [0.86, -0.62, 0.14], 0.015, H.dark);
  b.box([0.06, 0.06, 0.05], [0.86, -0.62, 0.12], H.metal);
  b.cyl(0.07, 0.06, 0.1, [-0.56, 0.14, 0.33], H.cream, { ax: 'z', seg: 8 });
  b.limb([[-0.56, 0.14, 0.38], [-0.3, 0.3, 0.52], [-0.08, 0.6, 0.3]], 0.05, H.cream);
  // dish antenna + mast
  b.seg([-0.3, -0.2, 0.28], [-0.34, -0.26, 0.5], 0.03, H.metal);
  b.cyl(0.03, 0.17, 0.08, [-0.36, -0.29, 0.54], H.cream, { ax: 'z', seg: 8, r: [0.5, -0.3, 0] });
  b.seg([0.3, 0.16, 0.3], [0.3, 0.16, 0.6], 0.02, H.metal);
  // side tanks + lashed containers on the -Y side
  tank(b, -0.2, -0.47, -0.02, 0.12, 0.5, H.cream, H.dark);
  tank(b, 0.34, -0.45, -0.05, 0.09, 0.32, H.primer, H.dark);
  b.box([0.2, 0.16, 0.12], [-0.72, -0.1, 0.34], 0x4f7384);
  b.box([0.2, 0.16, 0.12], [-0.72, 0.1, 0.34], H.primer);
  b.box([0.16, 0.14, 0.1], [-0.74, 0.0, 0.45], P.yel, { r: [0, 0, 0.3] });
  // hull patches (mismatched plates)
  const patch = [[0.1, -0.22, 0.26, 0.2, H.metal], [-0.42, -0.12, 0.2, 0.16, H.cream], [0.42, 0.2, 0.14, 0.12, H.primer], [-0.2, 0.2, 0.16, 0.1, H.metal], [0.0, 0.02, 0.12, 0.2, H.tealDk]];
  for (const [x, y, w, d, c] of patch) b.box([w, d, 0.02], [x, y, 0.305], c, { r: [0, 0, (x + y) * 0.3] });
  // funnel (a bit ridiculous)
  b.cyl(0.07, 0.05, 0.22, [-0.86, 0.0, 0.36], H.dark, { ax: 'z', seg: 6, r: [0, -0.3, 0] });
  b.cyl(0.062, 0.062, 0.03, [-0.9, 0.0, 0.44], H.orange, { ax: 'z', seg: 6, r: [0, -0.3, 0] });
  // big twin engines
  for (const s of [1, -1]) {
    b.loft([[-1.24, 0.17, 0.19, 0, s * 0.3], [-1.0, 0.22, 0.24, 0, s * 0.3], [-0.6, 0.2, 0.22, 0, s * 0.3], [-0.4, 0.1, 0.12, 0, s * 0.3]], s > 0 ? H.tealDk : H.metal, { t: 0.85, tag: 'hull' });
    b.cyl(0.21, 0.16, 0.2, [-1.33, s * 0.3, 0], H.dark, { seg: 8 });
    b.box([0.3, 0.1, 0.03], [-0.86, s * 0.3, 0.24], s > 0 ? H.orange : H.cream);
    if (!wreck) b.cyl(0.07, 0.15, 0.08, [-1.45, s * 0.3, 0], GL.teal, { g: 4, seg: 8 });
    b.engines.push(V(-1.47, s * 0.3, 0));
    b.box([0.16, 0.05, 0.3], [-0.7, s * 0.52, 0], H.dark);
    if (!wreck) { for (const x of [-0.5, -0.3, 0.26, 0.42]) b.box([0.035, 0.012, 0.018], [x, s * 0.3, 0.262], GL.warm, { g: 2.4 }); b.light([-1.0, s * 0.53, 0.05], 0.02, s > 0 ? GL.red : GL.green, 3); }
  }
  b.extra.hangar = V(-0.05, 0.62, -0.1);
  b.extra.bridge = V(0.7, 0, 0.45);
}
function penny(b) { pennyParts(b, false); }
function wreck(b, seed) {
  const t = new B(16);
  pennyParts(t, true);
  const r = mulberry(seed * 7919 + 13), variant = seed % 3;
  const ph = [r() * 6, r() * 6, r() * 6], slope = (r() - 0.5) * 0.9;
  const cA = variant === 0 ? -0.15 + r() * 0.35 : variant === 1 ? 0.2 - r() * 0.35 : -0.6 + r() * 0.15;
  const cB = 0.3 + r() * 0.2;
  const jag = (y, z, k) => 0.11 * Math.sin(y * 9 + ph[0] + k) + 0.08 * Math.sin(z * 14 + ph[1] + k * 2) + 0.05 * Math.sin((y - z) * 25 + ph[2]) + slope * y * (k ? -0.6 : 1);
  // distance (signed, >0 = kept) from the tear(s)
  const keep = (x, y, z) => {
    if (variant === 0) return x - (cA + jag(y, z, 0));
    if (variant === 1) return (cA + jag(y, z, 0)) - x;
    return Math.min(x - (cA + jag(y, z, 0)), (cB + jag(y, z, 3)) - x);
  };
  const soot = [0.02, 0.018, 0.016];
  for (const part of t.body) {
    const Pp = [], Cc = [], Pi = [], Ci = [];
    const src = part.P, col = part.C;
    for (let i = 0; i < src.length; i += 9) {
      const cx = (src[i] + src[i + 3] + src[i + 6]) / 3, cy = (src[i + 1] + src[i + 4] + src[i + 7]) / 3, cz = (src[i + 2] + src[i + 5] + src[i + 8]) / 3;
      const d = keep(cx, cy, cz);
      if (d < 0) continue;
      const k = Math.min(1, 0.42 + 0.58 * Math.max(0, 1 - d / 0.6)) * (0.75 + 0.25 * Math.sin(cx * 31 + cy * 17));
      for (let v = 0; v < 3; v++) {
        Pp.push(src[i + v * 3], src[i + v * 3 + 1], src[i + v * 3 + 2]);
        for (let c = 0; c < 3; c++) Cc.push(col[i + v * 3 + c] * 0.5 * (1 - k) + soot[c] * k);
      }
      if (part.tag === 'hull') { // inner faces so the torn hull is not see-through
        for (const v of [0, 2, 1]) { Pi.push(src[i + v * 3] , src[i + v * 3 + 1], src[i + v * 3 + 2]); Ci.push(0.035, 0.03, 0.028); }
      }
    }
    if (Pp.length) b.body.push({ P: new Float32Array(Pp), C: new Float32Array(Cc) });
    if (Pi.length) b.body.push({ P: new Float32Array(Pi), C: new Float32Array(Ci) });
  }
  // exposed bulkheads / ribs near the tear + floating panels
  const cuts = variant === 2 ? [cA, cB] : [cA];
  cuts.forEach((c, ci) => {
    const inward = variant === 0 ? 1 : variant === 1 ? -1 : (ci ? -1 : 1);
    b.box([0.03, 0.62, 0.5], [c + inward * 0.16, 0, 0], 0x15120f, { j: 0.2 });
    b.box([0.5, 0.03, 0.44], [c + inward * 0.3, (r() - 0.5) * 0.3, 0], 0x1a1613, { j: 0.2 });
    for (let i = 0; i < 4; i++) b.seg([c + inward * 0.12, (r() - 0.5) * 0.6, (r() - 0.5) * 0.4], [c - inward * (0.05 + r() * 0.22), (r() - 0.5) * 0.7, (r() - 0.5) * 0.5], 0.02 + r() * 0.02, 0x2a2420);
    const np = 4 + (seed % 3);
    for (let i = 0; i < np; i++) {
      const w = 0.08 + r() * 0.16, cc = [H.teal, H.tealDk, H.orange, H.metal][Math.floor(r() * 4)];
      _c.setHex(cc);
      b.box([w, w * (0.5 + r() * 0.6), 0.015], [c - inward * (0.1 + r() * 0.5), (r() - 0.5) * 1.1, (r() - 0.5) * 0.5], [_c.r * 0.4 + 0.01, _c.g * 0.4 + 0.01, _c.b * 0.4 + 0.01], { r: [r() * 3, r() * 3, r() * 3] });
    }
  });
}

function fallback(b) {
  b.ext(sym([[1, 0], [-0.6, 0.7], [-0.4, 0]]), 0.35, [0, 0, 0], 0x9aa0aa, { bev: 0.1 });
  b.box([0.1, 0.2, 0.03], [0.1, 0, 0.19], GL.amber, { g: 3 });
  b.engines.push(V(-0.5, 0, 0)); b.muzzles.push(V(1, 0, 0));
}

// ───────────────────────────────────────────────────────────── registry
// fit: bounding circle (XY) = fit × radius.  unit: fixed design-unit scale (× radius), no re-centring.
const DEFS = {
  runt: { r: 1.0, f: runt }, mongrel: { r: 1.1, f: mongrel },
  dreadful: { r: 1.25, f: (b) => dread(b, PAL_PLAYER, false), fit: 1.3 }, echo: { r: 1.3, f: (b) => dread(b, PAL_ECHO, true), fit: 1.35 },
  pip: { r: 0.35, f: pip, fit: 1.25 }, drone: { r: 0.4, f: drone, fit: 1.3 },
  mite: { r: 0.55, f: mite, fit: 1.3 }, welder: { r: 0.8, f: welder, fit: 1.3 }, hauler: { r: 1.5, f: hauler, fit: 1.3 }, matriarch: { r: 5.0, f: matriarch, fit: 1.2 },
  bailiff: { r: 1.1, f: bailiff, fit: 1.25 }, notary: { r: 1.0, f: notary, noCenter: true }, auditor: { r: 1.2, f: auditor, fit: 1.5 }, lien: { r: 0.6, f: lien, fit: 1.4, noCenter: true },
  frigate: { r: 9.0, f: frigate, unit: 1.0 }, turret: { r: 0.9, f: turret, unit: 1.0 }, shieldgen: { r: 1.1, f: shieldgen, unit: 1.15 },
  penny: { r: 16, f: penny, fit: 1.1 }, wreck: { r: 7, f: wreck, seeded: 12, fit: 1.15 },
  blackbox: { r: 0.7, f: blackbox }, cell: { r: 0.8, f: cell }, pylon: { r: 1.6, f: pylon, unit: 1.0 }, mine: { r: 0.6, f: mine, noCenter: true, fit: 1.3 },
  cargo: { r: 0.9, f: cargo }, missile: { r: 0.3, f: missile, fit: 1.6 }, lantern: { r: 30, f: lantern, unit: 1.0 },
};
export const MODEL_KINDS = Object.keys(DEFS);
export function defaultRadius(kind) { return DEFS[kind]?.r ?? 1; }

const CACHE = new Map();
function buildEntry(kind, seed) {
  const def = DEFS[kind] || { r: 1, f: fallback };
  const b = new B(1000 + seed * 31 + kind.length * 7 + (kind.charCodeAt(0) || 0));
  try { def.f(b, seed); } catch (e) { console.warn('[models] build failed for', kind, e); b.body.length = 0; b.glow.length = 0; b.engines.length = 0; b.muzzles.length = 0; fallback(b); }
  if (!b.body.length) fallback(b);
  const body = mergeParts(b.body), glow = b.glow.length ? mergeParts(b.glow) : null;
  let cx = 0, cy = 0, s;
  const pos = body.pos;
  if (def.unit) s = def.r * def.unit;
  else {
    if (!def.noCenter) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
    }
    let m = 0;
    for (let i = 0; i < pos.length; i += 3) { const d = Math.hypot(pos[i] - cx, pos[i + 1] - cy); if (d > m) m = d; }
    s = def.r * (def.fit ?? 1.15) / (m || 1);
  }
  const xf = (arr) => { for (let i = 0; i < arr.length; i += 3) { arr[i] = (arr[i] - cx) * s; arr[i + 1] = (arr[i + 1] - cy) * s; arr[i + 2] *= s; } };
  xf(body.pos); if (glow) xf(glow.pos);
  const xv = (v) => v.set((v.x - cx) * s, (v.y - cy) * s, v.z * s);
  b.engines.forEach(xv); b.muzzles.forEach(xv);
  const extra = {};
  for (const k in b.extra) { const e = b.extra[k]; extra[k] = Array.isArray(e) ? e.map(xv) : xv(e); }
  return { body: toGeometry(body), glow: glow ? toGeometry(glow) : null, radius: def.r, engines: b.engines, muzzles: b.muzzles, extra };
}

/**
 * Build a model. Returns a Group with children 'body' (MAT_BODY) and optionally 'glow' (MAT_GLOW).
 * userData: { kind, radius, engines:[Vector3], muzzles:[Vector3], ...extras (hardpoints, shieldgens, hangar, weak, socket, nodes) }
 */
export function buildModel(kind, opts = {}) {
  const def = DEFS[kind];
  const seed = def?.seeded ? (((opts.seed ?? 0) | 0) % def.seeded + def.seeded) % def.seeded : 0;
  const key = def ? (def.seeded ? kind + ':' + seed : kind) : '?fallback';
  let e = CACHE.get(key);
  if (!e) { e = buildEntry(def ? kind : '?', seed); CACHE.set(key, e); }
  const radius = opts.radius ?? e.radius, k = radius / e.radius;
  const g = new THREE.Group();
  g.name = kind;
  const body = new THREE.Mesh(e.body, MAT_BODY); body.name = 'body'; body.scale.setScalar(k); g.add(body);
  if (e.glow) { const glow = new THREE.Mesh(e.glow, MAT_GLOW); glow.name = 'glow'; glow.scale.setScalar(k); g.add(glow); }
  const cl = (v) => v.clone().multiplyScalar(k);
  g.userData = { kind, radius, engines: e.engines.map(cl), muzzles: e.muzzles.map(cl) };
  for (const n in e.extra) { const x = e.extra[n]; g.userData[n] = Array.isArray(x) ? x.map(cl) : cl(x); }
  return g;
}

// ───────────────────────────────────────────────────────────── asteroids
const ROCK_CACHE = new Map();
/** unit-radius lumpy rock, non-indexed, with 'color' attribute. detail 1 = 320 tris, detail 0 = 80 tris. */
export function asteroidGeometry(seed = 0, detail = 1) {
  const key = (seed | 0) + ':' + detail;
  if (ROCK_CACHE.has(key)) return ROCK_CACHE.get(key);
  const r = mulberry((seed | 0) * 2654435 + 97);
  let g = new THREE.IcosahedronGeometry(1, detail >= 1 ? 3 : 1);
  if (g.index) g = g.toNonIndexed();
  const pos = g.attributes.position.array, n = pos.length / 3;
  const rv = () => { const v = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); return v.lengthSq() < 1e-4 ? v.set(1, 0, 0) : v.normalize(); };
  const style = (seed | 0) % 4; // 0 lumpy potato, 1 elongated shard, 2 flat-cut chunk, 3 cratered ball
  const stretch = style === 1 ? [1.0, 0.55 + r() * 0.15, 0.5 + r() * 0.2] : style === 2 ? [1, 0.8 + r() * 0.2, 0.6 + r() * 0.15] : [1, 0.78 + r() * 0.22, 0.7 + r() * 0.25];
  const lobes = []; for (let i = 0; i < 5; i++) lobes.push({ d: rv(), a: (r() - 0.35) * (style === 3 ? 0.16 : 0.34), w: 1.2 + r() * 2.2 });
  const cuts = []; for (let i = 0, nc = style === 2 ? 4 : style === 1 ? 3 : 2; i < nc; i++) cuts.push({ d: rv(), t: (style === 2 ? 0.42 : 0.62) + r() * 0.22 });
  const craters = []; for (let i = 0, nc = style === 3 ? 5 : 2; i < nc; i++) craters.push({ d: rv(), rad: 0.3 + r() * 0.3, dep: 0.12 + r() * 0.14 });
  const tint = new Float32Array(n); // crater darkness
  const p = V(0, 0, 0), q = V(0, 0, 0);
  let maxR = 0;
  for (let i = 0; i < n; i++) {
    p.fromArray(pos, i * 3).normalize(); q.copy(p);
    let rad = 1;
    for (const l of lobes) rad += l.a * Math.max(0, Math.cos(Math.acos(Math.min(1, Math.max(-1, q.dot(l.d)))) * l.w));
    rad += 0.05 * Math.sin(q.x * 9.1 + seed) * Math.sin(q.y * 7.3 + seed * 1.7) + 0.04 * Math.sin(q.z * 11.7 + q.x * 5.3 + seed * 0.3);
    let dark = 0;
    for (const c of craters) { const ang = Math.acos(Math.min(1, Math.max(-1, q.dot(c.d)))); if (ang < c.rad) { const u = ang / c.rad; rad -= c.dep * (1 - u * u); dark = Math.max(dark, 1 - u); } else if (ang < c.rad * 1.25) rad += c.dep * 0.25; }
    p.multiplyScalar(rad);
    for (const c of cuts) { const dd = p.dot(c.d); if (dd > c.t) { p.addScaledVector(c.d, c.t - dd); dark = Math.max(dark, 0.25); } }
    p.set(p.x * stretch[0], p.y * stretch[1], p.z * stretch[2]);
    tint[i] = dark;
    p.toArray(pos, i * 3);
    maxR = Math.max(maxR, p.length());
  }
  const col = new Float32Array(n * 3);
  const base = [[0.36, 0.33, 0.3], [0.3, 0.29, 0.3], [0.4, 0.34, 0.27], [0.33, 0.3, 0.26]][style];
  for (let i = 0; i < n; i += 3) {
    let dk = (tint[i] + tint[i + 1] + tint[i + 2]) / 3;
    const cz = (pos[i * 3 + 2] + pos[i * 3 + 5] + pos[i * 3 + 8]) / 3, cx = (pos[i * 3] + pos[i * 3 + 3] + pos[i * 3 + 6]) / 3;
    const v = (0.72 + r() * 0.5 + 0.14 * Math.sin(cx * 4 + cz * 3 + seed)) * (1 - dk * 0.5);
    const warm = r() * 0.08;
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = (base[0] + warm) * v; col[(i + k) * 3 + 1] = base[1] * v; col[(i + k) * 3 + 2] = (base[2] - warm * 0.5) * v; }
  }
  for (let i = 0; i < pos.length; i++) pos[i] /= maxR;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals(); out.computeBoundingSphere(); out.computeBoundingBox();
  g.dispose();
  ROCK_CACHE.set(key, out);
  return out;
}
