import { angOf, dist, hyp } from "../core/math";
import type { Game } from "./game";
import { Actor, B, noCmd } from "./types";
import { findPath, clear } from "./path";
import { TOOLS } from "./data";
import { tuneOf } from "./boss";

/** A competent, slightly careless player. Used for soak tests, balance and the attract mode. skill 0..1. */
export class Bot {
  path: { x: number; z: number }[] = []; pathT = 0; react = 0; hold = 0; t = 0; seen = new Map<number, number>(); goalKey = ""; stuckT = 0; lx = 0; lz = 0; side = 1; fail = false; useCool = 0; skip = new Map<number, number>(); log: string[] = [];
  constructor(public g: Game, public p: Actor, public skill = 0.7) {}
  step(dt: number, goal: { x: number; z: number } | null, opt: { use?: boolean } = {}) {
    const { g, p } = this, pl = p.pl!, c = (pl.cmd = noCmd()); this.t += dt; if (p.act === "down") return; const R = g.rng;
    const foes = g.near(p.x, p.z, g.story.boss ? 24 : 13, (a) => g.hostile(p, a) && a.kind !== "deer" && a.kind !== "hare" && a.act !== "rest" && a.act !== "yield" && !(a.squad?.state === "calm" && dist(a.x, a.z, p.x, p.z) > 7) && a.kind !== "mseg" && (this.skip.get(a.id) ?? 0) < this.t && !(a.boss && !a.boss.active) && (a.kind !== "ox" || a.squad?.state === "fight")); let e: Actor | null = null, bd = 1e9; for (const f of foes) { const d = dist(f.x, f.z, p.x, p.z) - (f.crack > 0 || f.frozen > 0 ? 3 : 0) + (f.kind === "warden" || f.kind === "shield" ? 1.5 : 0); if (d < bd) { bd = d; e = f; } }
    if (pl.grabbed) { c.b = Math.floor(this.t * 9) % 2 ? B.strike : 0; return; }
    { const T = tuneOf(g.flags); if (T?.ph === 2 && T.own[T.pos] === pl.slot && (pl.humT ?? 0) <= 0 && (pl.carryEgg || !foes.some((f) => !f.boss && dist(f.x, f.z, p.x, p.z) < 3.5))) { if (R.chance(0.07)) c.b = (R.chance(0.86 + this.skill * 0.14) ? T.n[T.pos] : 1 - T.n[T.pos]!) ? B.heavy : B.strike; if (pl.carryEgg) return; } else if (T && pl.carryEgg) return; }
    if (pl.carryEgg) { const m = g.story.boss; for (const z of g.zones) if (z.kind === "mark" && dist(z.x, z.z, p.x, p.z) < z.r + 0.3 && (pl.humT ?? 0) > 0) { const a = angOf(p.x - z.x, p.z - z.z + 0.01); c.mx = Math.sin(a); c.mz = Math.cos(a); return; } if (m?.kind === "mother" && (pl.humT ?? 0) <= 0 && dist(m.x, m.z, p.x, p.z) < (m.act === "swim" ? 6.5 : 12) && R.chance(this.skill * 0.09)) c.b = B.strike; if (opt.use && pl.use && pl.use.kind !== "eggdrop") c.b |= Math.floor(this.t * 3) % 2 ? B.use : 0; if (goal && !(m && dist(p.x, p.z, 128, 52) < 13.5 && !g.flags.kin)) this.go(c, goal.x, goal.z, dt); return; }
    const fr = g.players.find((q) => q !== p && q.act === "down" && dist(q.x, q.z, p.x, p.z) < 12); if (fr && (!e || bd > 4)) { const d = dist(fr.x, fr.z, p.x, p.z); if (d > 1.2) { this.go(c, fr.x, fr.z, dt); } else c.b = B.stoke; return; }
    // Watch tells: dodge or deflect with imperfect reactions.
    let threat: Actor | null = null; for (const f of g.near(p.x, p.z, 9, (a) => g.hostile(p, a))) if ((f.act === "wind" && f.ai?.target === p.id) || (f.act === "hit" && f.mv === "charge")) { const left = f.dur - f.t, d = dist(f.x, f.z, p.x, p.z); if (left < 0.17 && d < 6.5) threat = f; }
    for (const q of g.projs) if (q.team !== p.team && !q.rest && dist(q.x + q.vx * 0.13, q.z + q.vz * 0.13, p.x, p.z) < 1.2) threat ??= g.get(q.owner) ?? null; if (threat) { const k = threat.id * 100 + Math.floor(threat.t); if (!this.seen.has(k)) this.seen.set(k, R.next()); if (this.seen.get(k)! < 0.35 + this.skill * 0.6) { if (pl.dashes > 0 && p.act !== "dash") { const a = angOf(p.x - threat.x, p.z - threat.z) + 1.4 * this.side; c.mx = Math.sin(a); c.mz = Math.cos(a); c.b = B.dash; this.side *= R.chance(0.3) ? -1 : 1; return; } } } if (this.seen.size > 60) this.seen.clear();
    for (const z of g.zones) if ((z.kind === "bloom" || z.kind === "mark") && dist(z.x, z.z, p.x, p.z) < z.r + 0.3) { const a = angOf(p.x - z.x, p.z - z.z + 0.01); c.mx = Math.sin(a); c.mz = Math.cos(a); return; } if (g.heat.fire[g.heat.idx(p.x, p.z)]! > 0.3 && !e) { this.go(c, p.x + 2 * this.side, p.z + 2, dt); return; }
    if (p.hp < p.max * 0.45 && pl.coals > 0 && (bd > 4.5 || (e && e.crack > 0.8))) { c.b = B.stoke; return; }
    if (e) {
      const d = dist(e.x, e.z, p.x, p.z), a = angOf(e.x - p.x, e.z - p.z); c.ax = Math.sin(a); c.az = Math.cos(a); c.aim = true; c.ad = d; const T = TOOLS[pl.tool]!, reach = T.ranged ? 7 : T.reach * 0.92; if (e.act === "sky" || e.inv > 0.15 && e.boss) { c.mx = Math.sin(this.t); c.mz = Math.cos(this.t); return; }
      if (d > reach + e.r) { this.go(c, e.x, e.z, dt); if (this.stuckT > 2 || (this.path.length === 1 && this.fail)) this.skip.set(e.id, this.t + 12); if (d < 8 && d > 3.5 && pl.coals > 3 && R.chance(0.02)) c.b = B.coal; } else { this.hold -= dt; const heavy = e.crack > 0.5 || e.frozen > 0.5 || e.kind === "warden" || e.kind === "shield"; if (p.act === "charge") { if (heavy && pl.charge < 0.25) c.b = B.heavy; } else if (Math.floor(this.t * 14) % 2) c.b = heavy ? B.heavy : B.strike; if (T.ranged || d < 1) { c.mx = -c.ax * 0.7; c.mz = -c.az * 0.7; } } if (pl.coals >= 4 && foes.length >= 3 && d < 4 && R.chance(0.03)) c.b = R.chance(0.5) ? B.w1 : B.w2; return;
    }
    if (p.hp < p.max * 0.8 && pl.coals > 1) { c.b = B.stoke; return; } this.useCool -= dt; if (opt.use && pl.use && this.useCool <= 0) { c.b = B.use; this.useCool = 0.4; return; } if (goal) this.go(c, goal.x, goal.z, dt);
  }
  go(c: ReturnType<typeof noCmd>, x: number, z: number, dt: number) {
    const { g, p } = this; this.pathT -= dt; const k = `${x | 0},${z | 0}`; if (this.pathT <= 0 || k !== this.goalKey && this.pathT < 0.6) { this.goalKey = k; this.pathT = 1.2; this.fail = false; this.path = clear(g, p.x, p.z, x, z) ? [{ x, z }] : findPath(g, p.x, p.z, x, z, 40000) ?? ((this.fail = true), [{ x, z }]); if (hyp(p.x - this.lx, p.z - this.lz) < 0.3) this.stuckT++; else this.stuckT = 0; this.lx = p.x; this.lz = p.z; } while (this.path.length > 1 && dist(this.path[0]!.x, this.path[0]!.z, p.x, p.z) < 0.6) this.path.shift(); const w = this.path[0]!; let a = angOf(w.x - p.x, w.z - p.z) + (this.stuckT > 1 ? Math.sin(this.t * 2) * 1.6 : 0); for (let i = 0; i < 12; i++) { const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5; if (!g.heat.hole(p.x + Math.sin(q) * 1.3, p.z + Math.cos(q) * 1.3)) { a = q; break; } } if (dist(w.x, w.z, p.x, p.z) > 0.25) { c.mx = Math.sin(a); c.mz = Math.cos(a); }
  }
}
