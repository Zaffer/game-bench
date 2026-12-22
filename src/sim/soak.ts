import { angOf, dist, hyp, lerp, turnTo } from "../core/math";
import type { Game } from "./game";
import { Actor, B, Usable } from "./types";
import { isPet } from "./pets";
import { BENCH, has } from "./gifts";

/** The Old Baths. Nothing to win. You get in, and after a while you are warm all the way through. */
export interface Soak { s: number; t: number; x: number; z: number; out: number; mv: number }
const SEATS = [[34.7, 36.3], [37.3, 36.3], [32.6, 37.6], [39.4, 37.6], [BENCH.x + 0.2, BENCH.z - 0.42], [BENCH.x - 0.2, BENCH.z + 0.42]] as const, PADDLE = [[36, 38], [34.2, 39], [37.9, 39]] as const;
const HOP = 0.5;
export const bathLit = (g: Game) => g.mapId === "vale" && !!g.map.hearths.find((h) => h.id === "baths")?.lit;
/** Near enough to the rim to step in, and somewhere free to sit. */
export function seatFor(g: Game, p: Actor): number { if (has(g, "bench") && dist(p.x, p.z, BENCH.x, BENCH.z) < 2 && !g.story.siege && !g.story.boss) { const o = [4, 5].filter((i) => !g.players.some((q) => q.pl!.soak?.s === i)); return o.length ? o.sort((a, b) => dist(p.x, p.z, SEATS[a]![0], SEATS[a]![1]) - dist(p.x, p.z, SEATS[b]![0], SEATS[b]![1]))[0]! : -1; } if (!bathLit(g) || hyp((p.x - 36) / 9, (p.z - 38) / 8) > 1 || g.story.siege || g.story.boss) return -1; return SEATS.findIndex((_, i) => i < 4 && !g.players.some((q) => q.pl!.soak?.s === i)); }
export function getIn(g: Game, p: Actor) { const s = seatFor(g, p); if (s < 0) return; p.pl!.soak = { s, t: 0, x: p.x, z: p.z, out: 0, mv: 0 }; p.vx = p.vz = p.kx = p.kz = 0; g.setAct(p, s >= 4 ? "perch" : "soak", 1e9); g.ev("lift", p.x, p.z, { id: p.id }); }
const place = (g: Game, a: Actor, sx: number, sz: number, x: number, z: number, u: number, dry = false) => { const k = Math.min(1, Math.max(0, u)); a.x = lerp(x, sx, k); a.z = lerp(z, sz, k); a.alt = k < 1 && k > 0 ? Math.sin(k * Math.PI) * (dry ? 0.35 : 1.2) + 0.01 : 0; a.va = 0; a.vx = a.vz = a.kx = a.kz = 0; a.speed = 0; a.y = lerp(g.map.height(x, z), g.map.height(sx, sz) - (dry ? 0 : a.pl ? 0.72 : 0.26), k); };
export const outHint = (p: Actor): Usable | null => { const S = p.pl!.soak!; return S.t > 7 && S.t < 12 && !S.out ? { id: "out", key: "dash", kind: "line", label: S.s >= 4 ? "Get up" : "Climb out", x: p.x, z: p.z, y: p.pl!.slot % 2 ? 2.2 : 1.7 } : null; };
/** Runs for hosts and guests alike. True while it is doing somebody's sitting for them. */
export function soaking(g: Game, p: Actor, dt: number): boolean {
  if (!p.pl) return paddle(g, p, dt); const pl = p.pl, S = pl.soak; if (!S) return false; const [sx, sz] = SEATS[S.s]!, dry = S.s >= 4, A = dry ? "perch" : "soak";
  if (p.act === "down" || p.frozen > 0) { if (!g.client) pl.soak = undefined; return false; } const was = S.t; S.t += dt; p.t += dt; p.stop = 0; p.inv = Math.max(p.inv - dt, 0); p.lastHit += dt; pl.combatT += dt; if (p.act !== A) g.setAct(p, A, 1e9);
  const c = pl.cmd, press = c.b & ~pl.prev; pl.prev = c.b; for (const k in pl.buffs) if (pl.buffs[k]! > 0) pl.buffs[k]! -= dt;
  if (S.out > 0) { S.out += dt; const u = S.out / HOP; place(g, p, sx, sz, S.x, S.z, 1 - u, dry); p.face = turnTo(p.face, angOf(S.x - sx, S.z - sz), 12 * dt); if (u >= 1 && !g.client) { pl.soak = undefined; p.alt = 0; p.x = pl.safeX = pl.fx = S.x; p.z = pl.safeZ = pl.fz = S.z; g.setAct(p, "idle"); } pl.use = null; return true; }
  place(g, p, sx, sz, S.x, S.z, S.t / HOP, dry); p.face = turnTo(p.face, S.t < HOP ? angOf(sx - S.x, sz - S.z) : dry ? BENCH.f : (S.s % 2 ? -0.28 : 0.28), 7 * dt); if (was < HOP && S.t >= HOP && !dry) g.ev("splash", p.x, p.z, { p: 1 }); if (g.client) { pl.use = null; return true; }
  p.hp = Math.min(p.max, p.hp + 9 * dt); p.chill = 0; if (Math.floor(S.t / 1.4) !== Math.floor(was / 1.4) && pl.coals < pl.maxCoals) { pl.coals++; g.ev("stir", p.x, p.z, { id: p.id }); }
  if (dry) { const o = g.players.find((q) => q !== p && q.pl!.soak && q.pl!.soak.s >= 4); if (o && o.pl!.soak!.t > 8 && was < 8 && S.t >= 8 || (o && S.t > 8 && o.pl!.soak!.t >= 8 && !p.pl.buffs.soaked)) { for (const q of [p, o]) q.pl!.buffs.soaked = 240; g.story.toast2("sat", "Sat with somebody by a fire. You will both keep warm longer."); } }
  else if (was < 6 && S.t >= 6) { pl.buffs.soaked = 420; g.story.toast2("soaked", "Warmed right through. The cold will have to work at it for a while."); if (!g.flags.saw_mural && !g.story.dlg) g.story.say("bath", null, p); g.flags.soaks = (g.flags.soaks ?? 0) + 1; }
  S.mv = hyp(c.mx, c.mz) > 0.6 ? S.mv + dt : 0; pl.use = outHint(p);
  if ((S.t > 0.9 && (press & (B.dash | B.use) || S.mv > 0.25) && !g.story.dlg) || p.lastHit < 0.3) S.out = 0.001; return true;
}
/** The animals do not need asking. */
function paddle(g: Game, a: Actor, dt: number): boolean {
  if (!isPet(a.kind) || g.client || !a.ai) return false; const M = a.ai.mem, host = g.players.find((p) => p.pl!.soak && p.pl!.soak.s < 4 && p.pl!.soak.t > 1.3 + (a.id % 3) * 0.5 && !p.pl!.soak.out), i = g.actors.filter((q) => isPet(q.kind)).indexOf(a), [sx, sz] = PADDLE[i % 3]!;
  if (!M.sk) { if (!host || dist(a.x, a.z, 36, 38) > 14 || a.act === "bite") return false; const u = angOf(a.x - 36, a.z - 38), q = g.solid(36 + Math.sin(u) * 7.4, 38 + Math.cos(u) * 6.2); if (dist(a.x, a.z, 36, 38) > 8.6) { M.sx = a.x; M.sz = a.z; } else { M.sx = q.x; M.sz = q.z; } M.sk = 0.001; M.so = 0; }
  a.t += dt; a.inv = 1; if (!host && !M.so) M.so = 0.001; if (M.so) { M.so += dt; place(g, a, sx, sz, M.sx!, M.sz!, 1 - M.so / HOP); if (M.so >= HOP) { M.sk = 0; M.so = 0; a.alt = 0; g.setAct(a, "happy", 1); } return true; }
  const was = M.sk; M.sk += dt; place(g, a, sx, sz, M.sx!, M.sz!, M.sk / HOP); if (was < HOP && M.sk >= HOP) g.ev("splash", a.x, a.z, { p: 0.7 }); if (M.sk > HOP) { const w = g.time * 0.5 + i * 2; a.x += Math.sin(w) * 0.5; a.z += Math.cos(w * 1.3) * 0.25; a.face = turnTo(a.face, Math.sin(w * 0.7) * 1.2, 2 * dt); } if (a.act !== "sit") g.setAct(a, "sit", 1e9); return true;
}
