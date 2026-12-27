// Kitbash geometry builder. Everything solid in the game is made of chamfered boxes, tubes and prisms from here,
// merged into one BufferGeometry with vertex colour + a "surf" attribute (roughness, metalness, emissive, wear).
import * as THREE from 'three/webgpu';

const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const cache = new Map();
const lin = (hex) => { let c = cache.get(hex); if (!c) { _c.set(hex); c = [_c.r, _c.g, _c.b]; cache.set(hex, c); } return c; };

export class Kit {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.s = []; this.b = [];
    this.m = new THREE.Matrix4(); this.stack = []; this.bone = 0;
    this.def = { c: '#808080', r: 0.85, m: 0, e: 0, w: 0.5 };
  }
  mat(o) { this.def = { ...this.def, ...o }; return this; }
  setBone(i) { this.bone = i; return this; }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  move(x, y, z) { this.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); return this; }
  rot(x, y, z, order = 'XYZ') { this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, order))); return this; }
  scale(x, y = x, z = x) { this.m.multiply(new THREE.Matrix4().makeScale(x, y, z)); return this; }
  at(x, y, z, fn, rx = 0, ry = 0, rz = 0) { this.push().move(x, y, z); if (rx || ry || rz) this.rot(rx, ry, rz); fn(this); return this.pop(); }

  _local(o) {
    const m = new THREE.Matrix4();
    if (o.rx || o.ry || o.rz) m.makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'YXZ'));
    m.setPosition(o.x || 0, o.y || 0, o.z || 0);
    return new THREE.Matrix4().multiplyMatrices(this.m, m);
  }
  _tri(M, NM, a, b, c, na, nb, nc, col, o, tint) {
    const pts = [a, b, c], ns = [na, nb, nc];
    for (let i = 0; i < 3; i++) {
      _v.set(pts[i][0], pts[i][1], pts[i][2]).applyMatrix4(M); _n.set(ns[i][0], ns[i][1], ns[i][2]).applyMatrix3(NM).normalize();
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
      this.c.push(col[0] * tint, col[1] * tint, col[2] * tint);
      this.s.push(o.r, o.m, o.e, o.w); this.b.push(this.bone);
    }
  }
  _poly(M, NM, pts, col, o, tint = 1, normal) {
    let nn = normal;
    if (!nn) { _a.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]); _b.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]); _a.cross(_b).normalize(); nn = [_a.x, _a.y, _a.z]; }
    for (let i = 1; i < pts.length - 1; i++) this._tri(M, NM, pts[0], pts[i], pts[i + 1], nn, nn, nn, col, o, tint);
  }
  _o(o) { return { ...this.def, ...o }; }

  // Chamfered box centred on x/z and y. tx/tz taper the top face, sx/sz shear it.
  box(w, h, d, opt = {}) {
    const o = this._o(opt), M = this._local(o), NM = new THREE.Matrix3().getNormalMatrix(M), col = lin(o.c);
    const bv = Math.min(o.bevel ?? Math.min(0.035, Math.min(w, h, d) * 0.18), Math.min(w, h, d) * 0.49);
    const tx = o.tx ?? 1, tz = o.tz ?? 1, sx = o.sx ?? 0, sz = o.sz ?? 0;
    const X = w / 2, Y = h / 2, Z = d / 2;
    const def = (x, y, z) => { const t = y > 0 ? 1 : 0; const kx = t ? tx : 1, kz = t ? tz : 1; return [x * kx + t * sx, y, z * kz + t * sz]; };
    if (bv <= 0.001) {
      const P = (x, y, z) => def(x * X, y * Y, z * Z);
      const F = [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
      for (const f of F) this._poly(M, NM, f.map((q) => P(...q)), col, o);
      return this;
    }
    const hi = o.edge ?? 1.28;
    // three vertices per corner: pushed in on two of the three axes
    const V = (x, y, z, ax) => def(x * (X - (ax === 0 ? 0 : bv)), y * (Y - (ax === 1 ? 0 : bv)), z * (Z - (ax === 2 ? 0 : bv)));
    const s = [-1, 1];
    for (const k of s) {
      this._poly(M, NM, (k > 0 ? [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] : [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]).map((q) => V(...q, 0)), col, o);
      this._poly(M, NM, (k > 0 ? [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] : [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]).map((q) => V(...q, 1)), col, o, k > 0 ? 1.06 : 0.8);
      this._poly(M, NM, (k > 0 ? [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] : [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]).map((q) => V(...q, 2)), col, o);
    }
    const quad = (a, b, c, d2, nx, ny, nz) => {
      // orient by expected normal
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const d = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz;
      this._poly(M, NM, d > 0 ? [a, b, c, d2] : [d2, c, b, a], col, o, ny < 0 ? 0.85 : hi);
    };
    for (const a of s) for (const b of s) {
      quad(V(a, b, -1, 0), V(a, b, 1, 0), V(a, b, 1, 1), V(a, b, -1, 1), a, b, 0);
      quad(V(-1, a, b, 1), V(1, a, b, 1), V(1, a, b, 2), V(-1, a, b, 2), 0, a, b);
      quad(V(a, -1, b, 0), V(a, 1, b, 0), V(a, 1, b, 2), V(a, -1, b, 2), a, 0, b);
      for (const e of s) {
        const p = [V(a, b, e, 0), V(a, b, e, 1), V(a, b, e, 2)];
        const flip = a * b * e < 0; this._poly(M, NM, flip ? [p[0], p[2], p[1]] : p, col, o, b < 0 ? 0.85 : hi);
      }
    }
    return this;
  }

  // Tube along Y by default; axis:'x'|'z' lays it down.
  cyl(r0, r1, h, seg = 12, opt = {}) {
    const o = this._o(opt);
    if (o.axis === 'z') o.rx = (o.rx || 0) + Math.PI / 2; else if (o.axis === 'x') o.rz = (o.rz || 0) - Math.PI / 2;
    const M = this._local(o), NM = new THREE.Matrix3().getNormalMatrix(M), col = lin(o.c), Y = h / 2, sl = (r0 - r1) / h;
    const bv = o.bevel ?? 0, ring = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; ring.push([Math.sin(a), Math.cos(a)]); }
    for (let i = 0; i < seg; i++) {
      const [s0, c0] = ring[i], [s1, c1] = ring[i + 1];
      const a = [s0 * r0, -Y, c0 * r0], b = [s1 * r0, -Y, c1 * r0], c = [s1 * r1, Y - bv, c1 * r1], d = [s0 * r1, Y - bv, c0 * r1];
      const na = [s0, sl, c0], nb = [s1, sl, c1];
      if (o.flat) { const nf = [s0 + s1, sl * 2, c0 + c1]; this._tri(M, NM, a, b, c, nf, nf, nf, col, o, 1); if (r1 > 0) this._tri(M, NM, a, c, d, nf, nf, nf, col, o, 1); } else { this._tri(M, NM, a, b, c, na, nb, nb, col, o, 1); if (r1 > 0) this._tri(M, NM, a, c, d, na, nb, na, col, o, 1); }
      const rt = r1 - bv;
      if (bv) this._poly(M, NM, [d, c, [s1 * rt, Y, c1 * rt], [s0 * rt, Y, c0 * rt]], col, o, 1.28);
      if (r1 > 0 && !o.open) this._tri(M, NM, [0, Y, 0], [s0 * rt, Y, c0 * rt], [s1 * rt, Y, c1 * rt], [0, 1, 0], [0, 1, 0], [0, 1, 0], col, o, o.top ?? 1.05);
      if (r0 > 0 && !o.open) this._tri(M, NM, [0, -Y, 0], b, a, [0, -1, 0], [0, -1, 0], [0, -1, 0], col, o, 0.8);
      if (o.open) { this._tri(M, NM, b, a, d, [-s1, 0, -c1], [-s0, 0, -c0], [-s0, 0, -c0], col, o, 0.6); this._tri(M, NM, b, d, c, [-s1, 0, -c1], [-s0, 0, -c0], [-s1, 0, -c1], col, o, 0.6); }
    }
    return this;
  }

  // Ellipsoid; cut (0..1) removes the bottom, for helmets and domes.
  ball(rx, ry, rz, seg = 10, rings = 7, opt = {}) {
    const o = this._o(opt), M = this._local(o), NM = new THREE.Matrix3().getNormalMatrix(M), col = lin(o.c);
    const end = Math.PI * (1 - (o.cut ?? 0));
    const P = (i, j) => { const t = (j / rings) * end, a = (i / seg) * Math.PI * 2; const x = Math.sin(t) * Math.sin(a), y = Math.cos(t), z = Math.sin(t) * Math.cos(a); return [[x * rx, y * ry, z * rz], [x / rx, y / ry, z / rz]]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
      if (o.flat) { const q = [a[0], b[0], c[0], d[0]]; if (j === 0) this._poly(M, NM, [q[0], q[1], q[2]], col, o); else this._poly(M, NM, q, col, o); continue; }
      this._tri(M, NM, a[0], b[0], c[0], a[1], b[1], c[1], col, o, 1);
      if (j > 0) this._tri(M, NM, a[0], c[0], d[0], a[1], c[1], d[1], col, o, 1);
    }
    return this;
  }

  // Leaves over an ellipsoid. Every leaf is lit by the crown's shape, not its own angle, so a crown shades as one soft mass.
  leaves(rx, ry, rz, n, len, cols, rand, opt = {}) {
    const o = this._o({ r: 1, w: 0, ...opt }), M = this._local(o), NM = new THREE.Matrix3().getNormalMatrix(M), cx = o.cx ?? 0, cy = o.cy ?? 0, cz = o.cz ?? 0;
    for (let i = 0; i < n; i++) {
      const u = 1 - ((i + 0.5) / n) * 1.62, a = i * 2.39996 + rand() * 0.7, s = Math.sqrt(Math.max(0, 1 - u * u)), k = 0.84 + rand() * 0.24, N = [s * Math.sin(a), u, s * Math.cos(a)], P = [N[0] * rx * k, N[1] * ry * k, N[2] * rz * k];
      const nr = [N[0] * 0.6 + cx, N[1] * 0.6 + cy + 0.25, N[2] * 0.6 + cz]; // blob direction blended with crown direction
      _n.set(N[0] + (rand() - 0.5) * 0.9, N[1] + 0.25 + (rand() - 0.5) * 0.5, N[2] + (rand() - 0.5) * 0.9).normalize(); _a.set(rand() - 0.5, (rand() - 0.5) * 0.6 - 0.15, rand() - 0.5).cross(_n).normalize(); _b.copy(_n).cross(_a);
      const L = len * (0.7 + rand() * 0.6), W = L * (0.27 + rand() * 0.1), at = (p, q, h) => [P[0] + _a.x * p + _b.x * q + _n.x * h, P[1] + _a.y * p + _b.y * q + _n.y * h, P[2] + _a.z * p + _b.z * q + _n.z * h];
      const A = at(-L * 0.5, 0, 0), B = at(-L * 0.06, -W, 0.05 * L), C = at(L * 0.55, 0, -0.1 * L), D = at(-L * 0.06, W, 0.05 * L), col = lin(cols[(rand() * cols.length) | 0]), t = (0.72 + 0.42 * (u * 0.5 + 0.5)) * (0.86 + rand() * 0.3) * (k > 0.96 ? 1.1 : 1);
      this._tri(M, NM, A, B, C, nr, nr, nr, col, o, t); this._tri(M, NM, A, C, D, nr, nr, nr, col, o, t * 0.92);
    }
    return this;
  }

  // Extrude a convex-ish CCW outline [[x,y]...] along z, centred.
  prism(outline, depth, opt = {}) {
    const o = this._o(opt), M = this._local(o), NM = new THREE.Matrix3().getNormalMatrix(M), col = lin(o.c), Z = depth / 2;
    let area = 0; for (let i = 0; i < outline.length; i++) { const [x0, y0] = outline[i], [x1, y1] = outline[(i + 1) % outline.length]; area += x0 * y1 - x1 * y0; }
    const pts = area < 0 ? [...outline].reverse() : outline;
    const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), []);
    for (const [a, b, c] of tris) {
      this._tri(M, NM, [...pts[a], Z], [...pts[b], Z], [...pts[c], Z], [0, 0, 1], [0, 0, 1], [0, 0, 1], col, o, 1);
      this._tri(M, NM, [...pts[c], -Z], [...pts[b], -Z], [...pts[a], -Z], [0, 0, -1], [0, 0, -1], [0, 0, -1], col, o, 1);
    }
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const up = b[0] - a[0] < 0; this._poly(M, NM, [[a[0], a[1], -Z], [b[0], b[1], -Z], [b[0], b[1], Z], [a[0], a[1], Z]], col, o, up ? 1.05 : 0.92); }
    return this;
  }
  // Boulder: a fine sphere sliced by random planes, so faces meet in broken edges, then roughened.
  boulder(r, h, rand = Math.random, opt = {}) {
    const o = this._o({ r: 0.95, w: 0.35, ...opt }), M = this._local(o), NM = new THREE.Matrix3().getNormalMatrix(M), col = lin(o.c), g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, C = [];
    for (let i = 0; i < 17; i++) { const u = rand() * 1.7 - 0.7, a = i * 2.4 + rand(), q = Math.sqrt(Math.max(0, 1 - u * u)); C.push([q * Math.sin(a), u, q * Math.cos(a), 0.62 + rand() * 0.3]); } const j = [rand() * 9, rand() * 9, rand() * 9], memo = new Map();
    const at = (i) => { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let v = memo.get(key); if (v) return v; let k = 1; for (const c of C) { const d = x * c[0] + y * c[1] + z * c[2]; if (d > 0.05) k = Math.min(k, c[3] / d); } k += 0.022 * Math.sin(x * 13 + j[0]) * Math.sin(y * 11 + j[1]) * Math.sin(z * 12 + j[2]) + (rand() - 0.5) * 0.014; v = [x * k * r, Math.max(-0.05, (y * k + 0.42) * h * 0.76), z * k * r]; memo.set(key, v); return v; };
    for (let i = 0; i < p.count; i += 3) { const A = at(i), B = at(i + 1), D = at(i + 2); if (A[1] < 0 && B[1] < 0 && D[1] < 0) continue; this._poly(M, NM, [A, B, D], col, o, 0.9 + rand() * 0.12 + Math.max(0, (A[1] / h) * 0.14)); }
    g.dispose(); return this;
  }
  // Rough rock / rubble lump.
  rock(r, h, seg = 7, rand = Math.random, opt = {}) {
    const o = this._o(opt), M = this._local(o), NM = new THREE.Matrix3().getNormalMatrix(M), col = lin(o.c), R = [];
    const lev = [[1, 0], [1.02, 0.35], [0.75, 0.75], [0.3, 1]];
    for (const [k, y] of lev) { const ring = []; for (let i = 0; i < seg; i++) { const a = (i / seg + rand() * 0.06) * Math.PI * 2, rr = r * k * (0.75 + rand() * 0.45); ring.push([Math.sin(a) * rr, y * h * (0.85 + rand() * 0.25), Math.cos(a) * rr]); } R.push(ring); }
    for (let l = 0; l < 3; l++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this._poly(M, NM, [R[l][i], R[l][j], R[l + 1][j]], col, o, 0.92 + rand() * 0.16); this._poly(M, NM, [R[l][i], R[l + 1][j], R[l + 1][i]], col, o, 0.92 + rand() * 0.16); }
    this._poly(M, NM, R[3], col, o, 1.08);
    return this;
  }
  get count() { return this.p.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('surf', new THREE.Float32BufferAttribute(this.s, 4));
    g.setAttribute('bone', new THREE.Float32BufferAttribute(this.b, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
