import * as THREE from "three";
import { Rng, TAU } from "../core/math";

/** Vertex layout used by every solid thing: position, normal, color(rgb + emissive), aux(bone, wind, snow, bloom). */
export class Kit {
  p: number[] = []; n: number[] = []; c: number[] = []; a: number[] = [];
  m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = [];
  bone = 0; wind = 0; snow = 1; bloom = 0; glow = 0; rng: Rng;
  constructor(seed = 1) { this.rng = new Rng(seed); }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop()!; return this; }
  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) { this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s))); return this; }
  /** Run f inside a pushed transform. */
  g(x: number, y: number, z: number, rx: number, ry: number, rz: number, f: () => void) { this.push().at(x, y, z, rx, ry, rz); f(); return this.pop(); }
  set(o: Partial<Pick<Kit, "bone" | "wind" | "snow" | "bloom" | "glow">>) { Object.assign(this, o); return this; }
  tri(a: V3, b: V3, c: V3, col: number, na?: V3, nb?: V3, nc?: V3) {
    const A = v1.set(...a).applyMatrix4(this.m), B = v2.set(...b).applyMatrix4(this.m), C = v3.set(...c).applyMatrix4(this.m);
    let N: THREE.Vector3 | null = null; if (!na) N = v4.copy(B).sub(A).cross(v5.copy(C).sub(A)).normalize();
    const nm = new THREE.Matrix3().getNormalMatrix(this.m); const r = ((col >> 16) & 255) / 255, g = ((col >> 8) & 255) / 255, bl = (col & 255) / 255;
    for (const [P, nn] of [[A, na], [B, nb], [C, nc]] as [THREE.Vector3, V3 | undefined][]) {
      this.p.push(P.x, P.y, P.z); const q = nn ? v6.set(...nn).applyMatrix3(nm).normalize() : N!; this.n.push(q.x, q.y, q.z);
      this.c.push(r, g, bl, this.glow); this.a.push(this.bone, this.wind, this.snow, this.bloom);
    }
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: number) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** Box centred on x/z, sitting on y=0 unless cy given. tx/tz taper the top. */
  box(w: number, h: number, d: number, col: number, o: { y?: number; tx?: number; tz?: number; top?: number; side?: number; sx?: number; sz?: number } = {}) {
    const x = w / 2, z = d / 2, y0 = o.y ?? 0, y1 = y0 + h, tx = x * (o.tx ?? 1), tz = z * (o.tz ?? o.tx ?? 1), sx = o.sx ?? 0, sz = o.sz ?? 0, top = o.top ?? col, side = o.side ?? col;
    const a: V3 = [-x, y0, z], b: V3 = [x, y0, z], c: V3 = [x, y0, -z], e: V3 = [-x, y0, -z], A: V3 = [-tx + sx, y1, tz + sz], B: V3 = [tx + sx, y1, tz + sz], C: V3 = [tx + sx, y1, -tz + sz], E: V3 = [-tx + sx, y1, -tz + sz];
    this.quad(a, b, B, A, col); this.quad(b, c, C, B, side); this.quad(c, e, E, C, col); this.quad(e, a, A, E, side); this.quad(A, B, C, E, top); this.quad(e, c, b, a, col); return this;
  }
  cyl(r0: number, r1: number, h: number, col: number, o: { y?: number; seg?: number; top?: number; flat?: boolean; open?: boolean } = {}) {
    const s = o.seg ?? 8, y0 = o.y ?? 0, y1 = y0 + h, sl = (r0 - r1) / h;
    for (let i = 0; i < s; i++) {
      const a = (i / s) * TAU, b = ((i + 1) / s) * TAU, ca = Math.sin(a), sa = Math.cos(a), cb = Math.sin(b), sb = Math.cos(b);
      const na: V3 = [ca, sl, sa], nb: V3 = [cb, sl, sb], f = o.flat; const P0: V3 = [ca * r0, y0, sa * r0], P1: V3 = [cb * r0, y0, sb * r0], P2: V3 = [cb * r1, y1, sb * r1], P3: V3 = [ca * r1, y1, sa * r1];
      if (f) this.quad(P0, P1, P2, P3, col); else { this.tri(P0, P1, P2, col, na, nb, nb); this.tri(P0, P2, P3, col, na, nb, na); }
      if (r1 > 0.001 && !o.open) this.tri(P3, P2, [0, y1, 0], o.top ?? col); if (r0 > 0.001 && !o.open) this.tri(P1, P0, [0, y0, 0], col);
    } return this;
  }
  ball(r: number, col: number, o: { y?: number; sy?: number; sx?: number; sz?: number; seg?: number; rough?: number; flat?: boolean; under?: number } = {}) {
    const u = o.seg ?? 7, v = Math.max(3, Math.round(u * 0.7)), sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1, y = o.y ?? 0, ro = o.rough ?? 0; const g: V3[][] = [];
    for (let j = 0; j <= v; j++) { const row: V3[] = []; for (let i = 0; i < u; i++) { const th = (j / v) * Math.PI, ph = (i / u) * TAU + (j % 2) * (Math.PI / u), k = 1 + (this.rng.next() - 0.5) * ro; row.push([Math.sin(th) * Math.sin(ph) * r * sx * k, y + Math.cos(th) * r * sy * k, Math.sin(th) * Math.cos(ph) * r * sz * k]); } g.push(row); }
    const N = (p: V3): V3 => [p[0] / (sx * sx), (p[1] - y) / (sy * sy), p[2] / (sz * sz)]; const fl = o.flat || ro > 0;
    for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const a = g[j]![i]!, b = g[j]![(i + 1) % u]!, c = g[j + 1]![(i + 1) % u]!, d = g[j + 1]![i]!; const cc = o.under !== undefined && j >= v / 2 ? o.under : col; if (fl) { if (j < v - 1) this.tri(a, d, c, cc); if (j > 0 || true) this.tri(a, c, b, cc); } else { this.tri(a, d, c, cc, N(a), N(d), N(c)); this.tri(a, c, b, cc, N(a), N(c), N(b)); } }
    return this;
  }
  /** Tapered limb between two points. */
  limb(a: V3, b: V3, r0: number, r1: number, col: number, seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B); const q = new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize());
    this.push(); this.m.multiply(new THREE.Matrix4().compose(A, q, ONE)); this.cyl(r0, r1, L, col, { seg }); return this.pop();
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Uint8BufferAttribute(this.c.map((v) => Math.round(v * 255)), 4, true)); g.setAttribute("aux", new THREE.Float32BufferAttribute(this.a, 4)); return g;
  }
}
export type V3 = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), v6 = new THREE.Vector3();
export const shade = (c: number, k: number) => { const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)))); return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255); };
