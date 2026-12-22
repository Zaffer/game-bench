import type { Game } from "./game";
import type { Actor } from "./types";
import { Team } from "./types";
import { angOf, clamp, dist } from "../core/math";
import { startAtk, stepAtk, steer, travel } from "./ai";

/** Company that is earned: a wolf pup from the peace, and the child from the nest. */
export const PETS: Record<string, { flag: string; name: string; side: number }> = { pup: { flag: "pup", name: "Splinter", side: 1.9 }, nymph: { flag: "nymph", name: "Dumpling", side: -1.7 } };
export const isPet = (k: string) => k === "dog" || k === "pup" || k === "nymph";
export function bringPets(g: Game) {
  if (g.client) return; const m = g.players[0]; if (!m) return;
  for (const k in PETS) { const P = PETS[k]!; if (!g.flags[P.flag] || g.actors.some((a) => a.kind === k && !a.gone)) continue; g.spawn(k, m.x + P.side, m.z + 1.4, { name: P.name, team: Team.Players }); }
}
/** It is there at somebody's boot before anybody has decided anything. If it is told to stay, it goes back to the nest. */
export function hatchling(g: Game, here: boolean) {
  const a = g.actors.find((q) => q.kind === "nymph" && !q.gone); if (!here) { if (a) { g.ev("brazier", a.x, a.z); a.gone = true; } return; } if (a) return;
  const p = [...g.livePlayers()].sort((q, r) => dist(q.x, q.z, 128, 52) - dist(r.x, r.z, 128, 52))[0]; if (!p) return; const n = g.spawn("nymph", p.x - 0.62, p.z + 0.3, { name: PETS.nymph!.name, team: Team.Players }); n.face = angOf(p.x - n.x, p.z - n.z); g.setAct(n, "happy", 2.5); g.ev("lookat", p.x, p.z + 0.6);
}
export function stepPet(g: Game, a: Actor, dt: number) {
  const b = (a.ai ??= { role: "pet", roleT: 0, goal: { x: a.x, z: a.z }, cd: 2, think: 0, tx: 0, tz: 1, seen: 0, mem: {}, home: { x: a.x, z: a.z }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 0, mood: "", target: 0 }), P = PETS[a.kind]!, nymph = a.kind === "nymph"; if (stepAtk(g, a, dt)) return;
  if (a.act === "happy") { a.vx = a.vz = 0; if (a.t > a.dur) g.setAct(a, "idle"); return; }
  const up = g.livePlayers(), m = up[a.id % Math.max(1, up.length)] ?? g.players[0]; if (!m) return; const dm = dist(a.x, a.z, m.x, m.z); if (dm > 28) { a.x = m.x + P.side; a.z = m.z + 1.4; return; } b.cd -= dt; b.roleT -= dt;
  const sit = (t: number) => { if (a.act !== "sit") g.setAct(a, "sit", 99); b.roleT = t; }, stand = () => { if (a.act === "sit") g.setAct(a, "idle"); };
  // The child is a small stove. The snow knows it.
  if (nymph && (b.think -= dt) <= 0) { b.think = 0.5; g.heat.add(a.x, a.z, 1.7, 0.09); for (const p of up) if (p.pl!.combatT > 3 && dist(p.x, p.z, a.x, a.z) < 3.2) p.hp = Math.min(p.max, p.hp + 0.9); }
  let foe: Actor | null = null, fd = 9; for (const e of g.near(m.x, m.z, 9, (q) => g.hostile(m, q) && !q.boss && q.kind !== "deer" && q.kind !== "hare" && q.kind !== "ox")) { if (e.squad?.state !== "fight" || e.act === "yield" || e.act === "rest" || e.act === "warm") continue; const d = dist(e.x, e.z, a.x, a.z); if (d < fd) { fd = d; foe = e; } }
  if (foe) { stand();
    if (nymph) { if (b.cd <= 0 && fd < 7) { b.cd = 6.5; a.face = angOf(foe.x - a.x, foe.z - a.z); g.setAct(a, "alert", 0.4); g.lob("ember", m, foe.x, foe.z, 0.45, { dmg: 9 }); g.ev("sneeze", a.x, a.z); return; } const an = angOf(m.x - foe.x, m.z - foe.z); steer(g, a, m.x + Math.sin(an) * 2, m.z + Math.cos(an) * 2, 4.6, dt); return; } // keeps you between it and them
    if (fd < 1.4 && b.cd <= 0) { startAtk(g, a, "bite", foe); b.cd = 2.2; } else { const an = angOf(a.x - foe.x, a.z - foe.z) + 0.7; steer(g, a, foe.x + Math.sin(an) * (b.cd > 0.3 ? 2.8 : 0), foe.z + Math.cos(an) * (b.cd > 0.3 ? 2.8 : 0), 6, dt); } return; }
  if (dm > 4.6 || (dm > 2.6 && m.speed > 1)) { stand(); b.mood = ""; travel(g, a, m.x + P.side * 0.9, m.z + 1.5, clamp(dm * 1.8, 2.4, 7.8), dt, 0.9); b.roleT = 1.5; return; }
  if (b.mood && b.roleT > 0) { if (b.mood === "sit") { a.vx *= 0.8; a.vz *= 0.8; return; } const mate = g.actors.find((q) => q.id === b.target); if (b.mood === "chase" && mate) { b.goal = { x: mate.x, z: mate.z }; if (dist(mate.x, mate.z, a.x, a.z) < 0.9) { g.setAct(a, "happy", 0.7); b.mood = ""; mate.ai && (mate.ai.roleT = 0); return; } } if (dist(b.goal.x, b.goal.z, a.x, a.z) > 0.6) travel(g, a, b.goal.x, b.goal.z, b.mood === "chase" ? 5.6 : 1.9, dt, 0.5); else { a.vx *= 0.8; a.vz *= 0.8; if (b.mood === "warm") { b.mood = "sit"; sit(9); } } return; }
  // Nobody needs anything. Think of something.
  stand(); const r = g.rng.next(), h = g.map.hearths.find((q) => q.lit && dist(q.x, q.z, a.x, a.z) < 9), mate = g.actors.find((q) => q !== a && isPet(q.kind) && !q.gone && dist(q.x, q.z, a.x, a.z) < 7); if (h && r < 0.45) { const an = g.rng.range(0, 6.28); b.mood = "warm"; b.goal = { x: h.x + Math.sin(an) * (h.great ? 2.6 : 1.5), z: h.z + Math.abs(Math.cos(an)) * (h.great ? 2.6 : 1.5) }; b.roleT = 6; } else if (mate && r < 0.7) { b.mood = "chase"; b.target = mate.id; b.roleT = 3.5; } else if (r < 0.85) { b.mood = "sit"; sit(g.rng.range(3, 7)); } else { b.mood = "nose"; b.goal = { x: m.x + g.rng.range(-3, 3), z: m.z + g.rng.range(-2.5, 2.5) }; b.roleT = 3; }
}
