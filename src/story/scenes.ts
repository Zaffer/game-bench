// Small stages for the parts of the story that are told rather than flown. Live, in the same light as everything else.
import { World, Ent, TEAM_TINT } from '../sim/world';
import { recorder } from '../sim/missions';
import { Rng, TAU, damp, clamp } from '../core/math';
import type { View } from '../gfx/stage';
export interface Scene { w: World; env: string; hulks: number; seed: number; page: number; t: number; start: View; frame(s: Scene, v: View, dt: number): void; tender?: { x: number; y: number; a: number; z: number } }
const V = (x: number, y: number, h: number): View => ({ x, y, h, tilt: 0, roll: 0, sx: 0, sy: 0 });
const go = (v: View, x: number, y: number, h: number, k: number, dt: number) => { v.x = damp(v.x, x, k, dt); v.y = damp(v.y, y, k, dt); v.h = damp(v.h, h, k, dt); };
const deco = (w: World, m: string, x: number, y: number, z: number, a: number, s: number, glow: number, tint: number[]) => w.add({ k: 'deco', m, x, y, z, a, scale: s, r: 1, mass: 1e6, no: true, tint, glow, life: 1e9 });

/** nineteen years later: a dead patrol, one orange light, and the first warm windows it has seen since */
export function opening(): Scene {
  const w = new World(31); w.R = 120; w.noDrops = true; const r = new Rng(12); for (let i = 0; i < 40; i++) { const a = r.r(0, TAU), d = r.r(13, 90); w.addRock(Math.cos(a) * d, Math.sin(a) * d, r.chance(0.3) ? r.r(3.5, 6) : r.r(0.6, 2)); }
  recorder(w, 0, 0, false, 0); const dead = [['e_pip', 4, 3.2], ['e_pip', -5.5, -2.4], ['e_lancer', 7.5, -4.6], ['e_pip', -8, 5], ['e_herald', -15, -9], ['e_pip', 13, 7], ['e_bulwark', 17, -12]].map(([m, x, y], i) => deco(w, m as string, x as number, y as number, r.r(-2, 0.4), r.r(0, TAU), 1, 0, TEAM_TINT[1 + i % 2]!));
  return { w, env: 'graveyard', hulks: 15, seed: 19, page: 0, t: 0, start: V(24, 16, 84), tender: { x: -78, y: -26, a: 0.22, z: -9 }, frame(s, v, dt) { dead.forEach((e, i) => { e.a += dt * 0.05 * (i % 2 ? 1 : -1); e.bank = Math.sin(s.t * 0.13 + i) * 0.5; }); if (s.page === 0) go(v, 8, 5, 62, 0.22, dt); else if (s.page === 1) go(v, 0.6, -1.5, 13, 0.75, dt); else { s.tender!.x = damp(s.tender!.x, -13, 0.7, dt); s.tender!.y = damp(s.tender!.y, -8, 0.7, dt); go(v, -5, -4, 44, 0.8, dt); } } };
}

/** what the Depot did when it heard the date */
export function ended(rest: boolean): Scene {
  const w = new World(77); w.R = 260; w.noDrops = true; const r = new Rng(40); const L: { e: Ent; at: number; g: number; d: number; t: number }[] = [];
  const M = ['e_pip', 'e_pip', 'e_pip', 'e_pip', 'e_lancer', 'e_stitcher', 'e_bulwark', 'e_herald', 'e_cantor']; for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) { const x = (i - 12.5) * 5.2 + r.r(-0.5, 0.5), y = (j - 4) * 5.6 + (i % 2) * 2.4 + 5 + r.r(-0.4, 0.4); if (Math.hypot(x + 2, y + 9) < 13) continue; const t = i < 13 ? 1 : 2; const e = deco(w, M[r.i(0, M.length - 1)]!, x, y, r.r(-5, -1), t === 1 ? 0 : Math.PI, 1.1, 1.7, TEAM_TINT[t]!); L.push({ e, at: 2 + Math.hypot(x, y) / 62 * -7 + 9 + r.r(0, 3), g: rest ? 3 : 1.7, d: r.r(0, TAU), t }); }
  return { w, env: rest ? 'storm' : 'shallows', hulks: 6, seed: 8, page: 0, t: 0, start: V(0, 4, 54), tender: { x: -3, y: -13, a: 0.12, z: -8 }, frame(s, v, dt) {
    for (const q of L) { const e = q.e; if (rest) { if (s.t > q.at) q.g = damp(q.g, 0, 1.6, dt); e.glow = q.g * (0.9 + 0.1 * Math.sin(s.t * 2 + q.d)); e.bank = (1 - q.g / 3) * Math.sin(q.d) * 0.7; } else { const u = clamp((s.t - q.at * 0.6) / 4); if (q.d < 5) { const a = q.t === 1 ? Math.PI + q.d * 0.12 : q.d * 0.12 - 0.3; if (u > 0) { const da = ((a - e.a + Math.PI) % TAU + TAU) % TAU - Math.PI; e.a += da * (1 - Math.exp(-dt * 1.4)); e.vx = Math.cos(e.a) * 11 * u * u; e.vy = Math.sin(e.a) * 11 * u * u; if (u > 0.3 && e.scale > 0 && Math.random() < dt * 9) w.ev('kick', e.x, e.y, { a: e.a }); if (Math.hypot(e.x, e.y) > 140) e.scale = 0; } } e.glow = 1.7 + 0.5 * Math.sin(s.t * 1.3 + q.d); } }
    if (s.page === 0) go(v, 0, 5, 80, 0.16, dt); else if (s.page === 1) go(v, -14, 0, 40, 0.5, dt); else if (s.page === 2) go(v, -6, -11, 19, 0.6, dt); else go(v, 0, -4, 70, 0.35, dt);
  } };
}
