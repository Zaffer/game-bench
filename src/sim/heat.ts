import { clamp, fbm, hyp, sat, smooth } from "../core/math";
import { STOOLS } from "./fish";
import type { GameMap } from "./map";

/**
 * One grid, 1 m cells, drives snow, water, ice, fire, plants and what creatures can feel.
 * temp: -1 bitter .. 0 freezing .. 1 burning.
 */
export class Heat {
  n: number; temp: Float32Array; snow: Float32Array; wet: Float32Array; ice: Float32Array; fire: Float32Array; fuel: Float32Array; life: Float32Array; base: Float32Array;
  /** RGBA bytes for the renderer: temp, snow, wet|ice, life. */
  tex: Uint8Array; dirty = true; thaw = 0; cold = 0.6; private acc = 0;
  burning = new Set<number>(); /** Fishing holes: somebody, or something, keeps them open. */ kept = new Set<number>();
  constructor(public map: GameMap) {
    const n = (this.n = map.size), c = n * n; this.temp = new Float32Array(c); this.snow = new Float32Array(c); this.wet = new Float32Array(c); this.ice = new Float32Array(c); this.fire = new Float32Array(c); this.fuel = new Float32Array(c); this.life = new Float32Array(c); this.base = new Float32Array(c); this.tex = new Uint8Array(c * 4); this.banks(); this.reset();
  }
  reset() {
    this.kept.clear(); if (!this.map.indoor && this.n > 200) for (const s of STOOLS) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if (hyp((s.hx | 0) + x + 0.5 - s.hx, (s.hz | 0) + z + 0.5 - s.hz) < 1.05) this.kept.add(this.idx(s.hx + x, s.hz + z));
    this.rebase();
    for (let i = 0; i < this.temp.length; i++) { const b = this.base[i]!; this.temp[i] = b; this.snow[i] = this.map.indoor ? 0 : b > 0.05 ? 0 : 1; this.wet[i] = 0; this.ice[i] = this.map.water[i] ? (b > 0.12 ? 0 : 1) : 0; this.fire[i] = 0; this.fuel[i] = 0.4; this.life[i] = sat(b * 2.2); }
    this.writeAll();
  }
  /** Ambient plus the standing warmth of lit hearths. `thaw` is the endgame spring. */
  rebase() {
    const m = this.map, n = this.n, lit = m.hearths.filter((h) => h.lit);
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      let w = 0; for (const h of lit) { const d = hyp(x + 0.5 - h.x, z + 0.5 - h.z); if (d < h.r + 5) w = Math.max(w, smooth(h.r, h.r * 0.5, d + (fbm(x / 5, z / 5, 3) - 0.5) * 7)); }
      if (!m.indoor && n > 200) w = Math.max(w, 0.72 * smooth(6.5, 4, hyp(x + 0.5 - 36, (z + 0.5 - 38) * 1.25))); if (!m.indoor && n > 200) for (const s of STOOLS) { const d = hyp(x + 0.5 - s.hx, z + 0.5 - s.hz); if (d < 2) w = Math.max(w, 0.8 * smooth(1.45, 0.9, d)); }
      const nz = (fbm(x / 13, z / 13, 61) - 0.5) * 0.5; this.base[z * n + x] = Math.max(-this.cold + this.thaw * (0.95 + nz), -this.cold + w * (this.cold + 0.5));
    }
  }
  idx(x: number, z: number) { return clamp(z | 0, 0, this.n - 1) * this.n + clamp(x | 0, 0, this.n - 1); }
  at(x: number, z: number) { return this.temp[this.idx(x, z)]!; }
  iceAt(x: number, z: number) { return this.ice[this.idx(x, z)]!; }
  /** Open water under this point? */
  hole(x: number, z: number) { const i = this.idx(x, z); return this.map.water[i] === 1 && this.ice[i]! < 0.33 && this.map.bed(x, z) < -0.1; }
  /** Add heat in a disc. Positive melts and dries, negative freezes. */
  add(x: number, z: number, r: number, k: number) {
    const x0 = Math.floor(x - r), x1 = Math.ceil(x + r), z0 = Math.floor(z - r), z1 = Math.ceil(z + r);
    for (let zi = z0; zi <= z1; zi++) for (let xi = x0; xi <= x1; xi++) { if (xi < 0 || zi < 0 || xi >= this.n || zi >= this.n) continue; const d = hyp(xi + 0.5 - x, zi + 0.5 - z); if (d > r + 0.4) continue; const i = zi * this.n + xi, f = sat(1.25 - d / (r + 0.4)); this.temp[i] = clamp(this.temp[i]! + k * f, -1, 1.15); }
    this.dirty = true;
  }
  ignite(x: number, z: number, r: number, fuel = 0.35) { const x0 = Math.floor(x - r), x1 = Math.floor(x + r), z0 = Math.floor(z - r), z1 = Math.floor(z + r); for (let zi = z0; zi <= z1; zi++) for (let xi = x0; xi <= x1; xi++) { if (xi < 0 || zi < 0 || xi >= this.n || zi >= this.n || hyp(xi + 0.5 - x, zi + 0.5 - z) > r + 0.45) continue; const i = zi * this.n + xi; if (this.map.water[i] && this.ice[i]! < 0.33) continue; this.fire[i] = Math.max(this.fire[i]!, 0.9); this.fuel[i] = Math.max(this.fuel[i]!, fuel); this.burning.add(i); } }
  douse(x: number, z: number, r: number) { for (const i of this.burning) { const cx = (i % this.n) + 0.5, cz = ((i / this.n) | 0) + 0.5; if (hyp(cx - x, cz - z) < r + 0.5) { this.fire[i] = 0; this.burning.delete(i); } } this.add(x, z, r, -0.8); }
  breakIce(x: number, z: number, r: number, k = 1, spare?: { x: number; z: number }) { let any = false; for (let zi = Math.floor(z - r); zi <= z + r; zi++) for (let xi = Math.floor(x - r); xi <= x + r; xi++) { const i = this.idx(xi, zi); if (this.map.water[i] && hyp(xi + 0.5 - x, zi + 0.5 - z) < r) { if (spare && hyp(xi + 0.5 - spare.x, zi + 0.5 - spare.z) < 1.15) continue; this.ice[i] = clamp(this.ice[i]! - k, 0, 1); any = true; } } this.dirty = true; return any; }
  /** Simulated at 10 Hz around the given points only. */
  step(dt: number, pts: readonly { x: number; z: number }[]) {
    this.acc += dt; if (this.acc < 0.1) return; const h = Math.min(this.acc, 0.2); this.acc = 0; const n = this.n, T = this.temp;
    let x0 = n, x1 = 0, z0 = n, z1 = 0; for (const p of pts) { x0 = Math.min(x0, p.x - 26); x1 = Math.max(x1, p.x + 26); z0 = Math.min(z0, p.z - 20); z1 = Math.max(z1, p.z + 20); } x0 = clamp(x0 | 0, 1, n - 2); x1 = clamp(x1 | 0, 1, n - 2); z0 = clamp(z0 | 0, 1, n - 2); z1 = clamp(z1 | 0, 1, n - 2);
    for (const i of this.burning) { const f = this.fire[i]!; this.fuel[i]! -= h * 0.22; if (this.fuel[i]! <= 0) { this.fire[i] = 0; this.burning.delete(i); continue; } T[i] = Math.min(1.1, T[i]! + h * 4 * f); }
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const i = z * n + x, t = T[i]!, avg = (T[i - 1]! + T[i + 1]! + T[i - n]! + T[i + n]!) * 0.25, b = this.base[i]!; let v = t + (avg - t) * h * 1.1; v += (b - v) * h * (v > b ? 0.38 : 0.3); if (v < b && this.kept.has(i)) v = b; T[i] = v;
      if (v > 0.03) { const m = v * h * 0.95; if (this.snow[i]! > 0) { this.snow[i] = Math.max(0, this.snow[i]! - m); this.wet[i] = Math.min(1, this.wet[i]! + m * 0.7); } else this.wet[i] = Math.max(0, this.wet[i]! - v * h * 0.12); }
      else { this.snow[i] = Math.min(this.map.indoor ? 0 : 1, this.snow[i]! + h * 0.012 * -b * 2); if (v < -0.1) this.wet[i] = Math.max(0, this.wet[i]! - h * 0.035); }
      if (this.map.water[i]) this.ice[i] = clamp(this.ice[i]! + (v > 0.08 ? -v * h * 0.5 : (0.08 - v) * h * 0.085), 0, 1);
      const L = this.life[i]!, want = sat(b * 2.4); this.life[i] = L + (want - L) * h * (want > L ? 0.5 : 0.2); this.write(i);
    }
    this.dirty = true;
  }
  /** Banks take the ice beside them, so the shore is drawn where the ground dips and not where the grid does. */
  private bank = new Map<number, number[]>(); private bankOf = new Map<number, number>();
  private banks() { const n = this.n, W = this.map.water; for (let z = 2; z < n - 2; z++) for (let x = 2; x < n - 2; x++) { const i = z * n + x; if (W[i]) continue; let b = -1, bd = 99; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const j = i + dz * n + dx, d = dx * dx + dz * dz; if (W[j] && d < bd) { bd = d; b = j; } } if (b < 0) continue; this.bankOf.set(i, b); const L = this.bank.get(b); if (L) L.push(i); else this.bank.set(b, [i]); } }
  private write(i: number) { const o = i * 4; this.tex[o] = sat(this.temp[i]! * 0.5 + 0.5) * 255; this.tex[o + 1] = sat(this.snow[i]!) * 255; this.tex[o + 2] = (this.map.water[i] ? this.ice[i]! : this.bankOf.has(i) ? this.ice[this.bankOf.get(i)!]! : this.wet[i]!) * 255; this.tex[o + 3] = this.life[i]! * 255; const L = this.bank.get(i); if (L) for (const j of L) this.tex[j * 4 + 2] = this.tex[o + 2]!; }
  writeAll() { for (let i = 0; i < this.temp.length; i++) this.write(i); this.dirty = true; }
}
