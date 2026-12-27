// Objective sequencer shared by every operation.
import { dist, dist2, rnd, rndS, clamp, pick } from '../core/util.js';
import { World } from './world.js';

export class MissionRunner {
  constructor(g, m) { this.g = g; this.m = m; this.i = -1; this.zones = []; this.lamps = []; this.obj = null; g.runner = this; m.setup?.(g, this); this.t = 0; if (!g.demo) g.after(1.2, () => this.next()); }
  // spawn a sleeping or patrolling group
  squad(types, x, z, o = {}) { const g = this.g, out = []; types.forEach((t, i) => { const s = types.length === 1 && !o.spread ? [x, z] : g.world.spot(x, z, 0.3, o.spread ?? 3.5) ?? [x, z]; const u = g.director.make(t, s[0], s[1], { state: o.state ?? 'idle', tag: o.tag, face: o.face ?? rnd(6.28), asleep: o.awake ? false : true, patrol: o.patrol?.map(([a, b]) => [a + (i % 2) * 1.2, b + (i >> 1) * 1.2]), ...(o.opt ?? {}) }); out.push(u); }); return out; }
  zone(x, z, r, fn) { this.zones.push({ x, z, r, fn }); }
  // rectangular gate line: fires when any player passes north of z
  gate(z, fn) { this.zones.push({ gate: z, fn }); }
  next() {
    const g = this.g, done = this.obj; if (done) { done.onDone?.(g, this); g.stats.score += 1000; g.audio.ui('objective', 0.8); g.players.forEach((p) => p.addCharge(20)); if (done.checkpoint) this.setCp(done.checkpoint); } this.i++; const o = (this.obj = this.m.objectives[this.i] ? { ...this.m.objectives[this.i] } : null); this.t = 0; if (!o) { g.end(true); return; }
    o.onStart?.(g, this); if (o.radio) for (let i = 0; i < o.radio.length; i++) g.after(0.4 + i * 3.6, () => { if (this.obj === o) g.radio(...o.radio[i]); });
    if (o.kind === 'use') o.pts = o.at.map(([x, z]) => ({ x, z, k: 0, done: false })); if (o.kind === 'hold') { o.left = o.time; o.wi = 0; } if (o.kind === 'boss') { o.unit = o.spawn(g, this); g.hud?.bossIntro(o.unit); g.audio.ui('alarm', 0.7); }
    g.hud?.objective(o, this.i + 1, this.m.objectives.length); g.emit('objective', o);
  }
  setCp([x, z]) { this.g.checkpoint = [x, z]; this.g.hud?.tip('CHECKPOINT', 1.4); for (const p of this.g.players) { if (p.dead && this.g.players.some((q) => !q.dead)) { p.spawn(this.g.players.find((q) => !q.dead).x + 1, this.g.players.find((q) => !q.dead).z); if (!this.g.friends.includes(p)) this.g.friends.push(p); } } }
  // where the objective arrow should point
  marker() { const o = this.obj; if (!o) return null; const p = this.g.players.find((q) => !q.dead) ?? this.g.players[0]; const near = (l) => { let b = null, bd = 1e9; for (const q of l) { const d = dist2(q.x, q.z, p.x, p.z); if (d < bd) { bd = d; b = q; } } const c = this.mk; if (c && c !== b && l.includes(c) && Math.sqrt(dist2(c.x, c.z, p.x, p.z)) < Math.sqrt(bd) + 16) return c; this.mk = b; return b; }; if (o.kind === 'kill') return near(this.g.enemies.filter((e) => e.alive && e.tag === o.tag)); if (o.kind === 'destroy') return near(this.g.world.obs.filter((q) => q.tag === o.tag)); if (o.kind === 'use') return near(o.pts.filter((q) => !q.done)); if (o.kind === 'boss') return o.unit; if (o.hunt) { const l = this.g.enemies.filter((e) => e.alive && !e.plate); return l.length && l.length < 5 ? near(l) : null; } if (o.at) return { x: o.at[0], z: o.at[1] }; return null; }
  update(dt) {
    const g = this.g, P = g.players.filter((p) => !p.dead && !p.down); for (let i = this.zones.length - 1; i >= 0; i--) { const z = this.zones[i]; if (P.some((p) => (z.gate !== undefined ? p.z < z.gate : dist2(p.x, p.z, z.x, z.z) < z.r * z.r))) { this.zones.splice(i, 1); z.fn(g, this); } }
    const o = this.obj; if (!o) return; this.t += dt; const fx = g.fx, w = g.world; o.tick?.(g, this, dt); let done = false, prog = '';
    if (o.kind === 'kill') { const n = g.enemies.filter((e) => e.alive && e.tag === o.tag).length; o.total ??= Math.max(1, n); done = n === 0 && this.t > 0.5; prog = `${o.total - n}/${o.total}`; }
    if (o.kind === 'destroy') { const l = w.obs.filter((q) => q.tag === o.tag); o.total ??= Math.max(1, l.length); done = l.length === 0; prog = `${o.total - l.length}/${o.total}`; for (const q of l) fx.marks.add(4, q.x, q.y, q.z, q.rad + 0.9, '#ffd23f', 0.6, 1 - q.hp / q.maxHp); }
    if (o.kind === 'reach') { fx.marks.add(4, o.at[0], w.at(...o.at), o.at[1], o.r, '#ffd23f', 0.8, 0); done = P.length > 0 && P.every((p) => dist2(p.x, p.z, ...o.at) < (o.r + 1) ** 2) && (!o.clear || !g.enemies.some((e) => e.alive && e.state === 'fight' && dist2(e.x, e.z, ...o.at) < 400)); }
    if (o.kind === 'use') { for (const q of o.pts) { if (q.done) continue; fx.marks.add(4, q.x, w.at(q.x, q.z), q.z, 2.0, '#ffd23f', 0.9, q.k); const p = P.find((a) => !a.vehicle && dist2(a.x, a.z, q.x, q.z) < 4.8); if (p) { g.hud?.prompt('E', o.label); if (p.wantUse && p.rollT < 0) { q.k += dt / o.time; p.lock = true; g.after(0.05, () => { p.lock = false; }); if (Math.random() < dt * 9) g.audio.ui('tick'); if (q.k >= 1) { q.done = true; p.addCharge(10); g.audio.ui('objective'); o.onUse?.(g, q, this); } } else q.k = Math.max(0, q.k - dt * 0.25); } } const n = o.pts.filter((q) => q.done).length; prog = `${n}/${o.pts.length}`; done = n === o.pts.length; }
    if (o.kind === 'hold') { const inside = P.some((p) => dist2(p.x, p.z, ...o.at) < o.r * o.r); fx.marks.add(4, o.at[0], w.at(...o.at), o.at[1], o.r, inside ? '#ffd23f' : '#ff5a3a', 0.7, 1 - o.left / o.time); if (inside) o.left -= dt; const el = o.time - o.left; while (o.wi < o.waves.length && el >= o.waves[o.wi].t) { const q = o.waves[o.wi++]; g.director.wave(q.types, o.at[0], o.at[1], q.r ?? 22, { angle: q.angle, arc: q.arc, tag: 'hold', drop: q.drop }); if (q.radio) g.radio(...q.radio); } prog = inside ? `${Math.ceil(Math.max(0, o.left))}s` : 'RETURN TO ZONE'; done = o.left <= 0; }
    if (o.kind === 'boss') { done = !o.unit.alive; g.hud?.boss(o.unit); }
    if (o.kind === 'custom') { const r = o.check(g, this, dt); done = r === true; prog = typeof r === 'string' ? r : ''; }
    g.hud?.progress(prog); if (done) this.next();
  }
}

// Layout helpers used by the operations ---------------------------------------
export const hills = (n, b, amp = 0.22) => (x, z) => { const e = Math.max(b[0] - x, x - b[2], b[1] - z, z - b[3], 0); return (n.fbm(x * 0.05 + 50, z * 0.05 + 50, 3) - 0.5) * amp * 2 + (e > 0 ? Math.min(1, e / 9) ** 1.5 * (4.5 + n.fbm(x * 0.09, z * 0.09, 3) * 6) : 0); };
export const road = (ctx, pts, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z))); ctx.stroke(); };
export const blob = (ctx, x, z, r, col) => { const s = ctx.createRadialGradient(x, z, r * 0.3, x, z, r); s.addColorStop(0, col); s.addColorStop(1, '#000'); ctx.fillStyle = s; ctx.fillRect(x - r, z - r, r * 2, r * 2); };
export const rect = (ctx, x, z, w, d, col) => { ctx.fillStyle = col; ctx.fillRect(x - w / 2, z - d / 2, w, d); };
export function scatter(w, r, type, n, area, opt = {}) { const [x0, z0, x1, z1] = area; let g = n * 12, c = 0; while (c < n && g-- > 0) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (opt.avoid?.(x, z)) continue; if (!w.inBounds(x, z) && !opt.out) continue; let ok = true; w.near(x, z, opt.gap ?? 1.6, (o) => { if (Math.hypot(o.x - x, o.z - z) < o.rad + (opt.gap ?? 1.6)) { ok = false; return true; } }); if (!ok) continue; w.prop(Array.isArray(type) ? type[(r() * type.length) | 0] : type, x, z, r() * 6.28, { s: (opt.s0 ?? 0.85) + r() * (opt.s1 ?? 0.35) }); c++; } }
