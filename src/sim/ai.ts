import { isPet, stepPet } from "./pets";
import { TAU, angDiff, angOf, clamp, damp, dist, hyp, sat, turnTo, wrap } from "../core/math";
import type { Game, Hurt } from "./game";
import { Actor, Brain, Squad, Team } from "./types";
import { EAtk, KINDS } from "./data";
import type { Spawn } from "./map";
import { stepBoss } from "./boss";
import { clear, findPath } from "./path";

const brain = (a: Actor): Brain => (a.ai ??= { role: "idle", roleT: 0, goal: { x: a.x, z: a.z }, cd: 0, think: 0, tx: 0, tz: 0, seen: 0, mem: {}, home: { x: a.x, z: a.z }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 0, mood: "", target: 0 });

/* ------------------------------------------------------------------ squads */
interface Slot { s: Spawn; q: Squad | null; clearedAt: number }
const slots = new WeakMap<object, Slot[]>();
export function resetSpawns(g: Game) { slots.delete(g.map); }
/** Leaving a map: whoever stood in it is forgotten, but cleared ground stays cleared. */
export function keepSpawns(g: Game) { for (const o of slots.get(g.map) ?? []) o.q = null; }
export function spawnSquad(g: Game, s: Spawn): Squad {
  const q: Squad = { id: s.squad, kind: s.kind, members: [], state: "calm", t: 0, last: { x: s.x, z: s.z, t: -99 }, target: 0, morale: 1, leader: 0, home: { x: s.x, z: s.z, r: s.r }, leash: s.leash ?? 30, tokT: 0, bark: 0, start: 0, when: s.when, night: s.night }; const kinds = s.kind.split("+"), extra = Math.max(0, g.players.length - 1);
  let n = 0; for (const part of kinds) { const [k, c] = part.split("*") as [string, string?]; const count = +(c ?? 1) + (extra && KINDS[k]!.mass < 1.3 && +(c ?? 1) > 1 ? 1 : 0); for (let i = 0; i < count; i++) { let x = s.x, z = s.z; for (let t = 0; t < 12; t++) { const a = g.rng.range(0, TAU), r = g.rng.range(0, s.r); x = s.x + Math.sin(a) * r; z = s.z + Math.cos(a) * r; if (g.map.walkable(x, z, 0.5) && !g.map.isWater(x, z)) break; } const a = g.spawn(k, x, z, { squad: q, lvl: g.tier + (s.lvl ?? 0) }); brain(a); if (g.tier + (s.lvl ?? 0) >= 2 && KINDS[k]!.cold && KINDS[k]!.mass >= 0.8 && g.rng.chance(0.12 + 0.05 * g.tier)) a.rime = 30 + 8 * g.tier; q.members.push(a); n++; } }
  q.start = n; q.leader = q.members[0]?.id ?? 0; g.squads.push(q); return q;
}
export function stepSquads(g: Game, dt: number) {
  if (!g.noSpawn) { let L = slots.get(g.map); if (!L) slots.set(g.map, (L = g.map.spawns.map((s) => ({ s, q: null, clearedAt: -1e9 })))); const k = Math.floor(g.time * 4); if (k !== Math.floor((g.time - dt) * 4)) for (const o of L) {
    let near = 1e9; for (const p of g.players) near = Math.min(near, dist(p.x, p.z, o.s.x, o.s.z)); const ok = (!o.s.when || g.story.cond(o.s.when)) && (!o.s.night || g.night);
    if (!o.q) { const B = g.story.boss; if (ok && !(B && dist(B.x, B.z, o.s.x, o.s.z) < 44) && near < 36 && near > 17 && g.time - o.clearedAt > 700) o.q = spawnSquad(g, o.s); } else if (!o.q.members.some((m) => !m.dead && !m.gone)) { o.q.cleared = true; o.clearedAt = g.time; g.story.onClear(o.q.id); o.q = null; } else if (near > 62 || (!ok && near > 40)) { for (const m of o.q.members) m.gone = true; o.q = null; }
  } }
  for (let i = g.squads.length - 1; i >= 0; i--) { const q = g.squads[i]!; q.members = q.members.filter((m) => !m.dead && !m.gone); if (!q.members.length) { g.squads.splice(i, 1); continue; } think(g, q, dt); }
}
function sees(g: Game, a: Actor, t: Actor): number {
  const k = KINDS[a.kind]!, d = dist(a.x, a.z, t.x, t.z), sig = g.signature(t); if (k.sense === "heat") { const R = k.range * Math.min(1.5, 0.35 + sig * 0.65) * (sig <= 0.01 ? 0 : 1); return d < R ? sat(1.3 - d / R) : 0; } let R = k.range; if (t.pl?.buffs.veil! > 0) R *= 0.35; if (k.sense === "sight") { if (g.night) R *= 0.72; const ang = Math.abs(angDiff(a.face, angOf(t.x - a.x, t.z - a.z))); if (a.squad?.state === "calm" && ang > 1.25 && d > 2.6) return 0; if (d > R || g.map.ray(a.x, a.z, t.x, t.z, 1.3) < 0.97) return 0; return sat(1.3 - d / R); } if (t.act !== "atk" && t.speed < 3.4) R *= 0.72; return d < R ? sat(1.25 - d / R) : 0;
}
function think(g: Game, q: Squad, dt: number) {
  q.t += dt; q.tokT -= dt; q.bark -= dt; const L = q.members, lead = L.find((m) => m.id === q.leader) ?? L[0]!; q.leader = lead.id; if (Math.floor(q.t * 7) === Math.floor((q.t - dt) * 7)) return; const h = 1 / 7;
  // Who can be sensed, by anyone in the group?
  let best: Actor | null = null, bs = 0; for (const p of g.actors) { if (p.dead || p.gone || isPet(p.kind) || p.kind === "hare" || (p.pl && (p.act === "down" || p.pl.away || p.pl.busy)) || !g.hostile(lead, p)) continue; if ((p.pl || p.kind === "firedog") && g.story.haven(p.x, p.z)) continue; if (!p.pl && dist(p.x, p.z, lead.x, lead.z) > 22) continue; let s = 0; for (const m of L) s = Math.max(s, sees(g, m, p)); if (s <= 0) continue; s *= p.pl ? 1 : p.kind === "firedog" ? 1.25 : 0.7; if (p.id === q.target) s *= 1.25; if (s > bs) { bs = s; best = p; } }
  const far = dist(lead.x, lead.z, q.home.x, q.home.z); if (q.state !== "calm" && lead.team !== Team.Soot && L.some((m) => g.story.haven(m.x, m.z)) && !L.some((m) => m.boss)) { q.state = "calm"; q.t = 0; for (const m of L) { m.ai!.aware = -3; m.ai!.token = 0; } }
  if (q.state === "yield") return;
  if (best) { q.last = { x: best.x, z: best.z, t: g.time }; if (q.state === "calm" || q.state === "search") { for (const m of L) m.ai!.aware += h * (0.8 + bs * 4.5); if (L.some((m) => m.ai!.aware > 1)) { q.state = "fight"; q.t = 0; q.target = best.id; g.ev("alert", lead.x, lead.z, { id: lead.id, s: lead.kind }); for (const m of L) { m.ai!.cd = Math.max(m.ai!.cd, g.rng.range(0.4, 1.3)); if (m.act === "idle" && !m.boss) g.setAct(m, "alert", g.rng.range(0.25, 0.5)); m.ai!.role = "engage"; } speak(g, q, "spot"); } } else if (q.state === "fight" && (!g.get(q.target) || g.get(q.target)!.act === "down" || g.time - q.last.t > 1 || (best.id !== q.target && g.rng.chance(0.12)))) q.target = best.id; }
  else { for (const m of L) m.ai!.aware = Math.max(0, m.ai!.aware - h * 0.35); if (q.state === "fight" && g.time - q.last.t > 2.6) { q.state = "search"; q.t = 0; speak(g, q, "lost"); } else if (q.state === "search" && q.t > 8) { q.state = "calm"; q.t = 0; } }
  if (q.state === "fight" && far > q.leash + q.home.r && !L.some((m) => m.boss)) { q.state = "calm"; q.t = 0; for (const m of L) { m.ai!.aware = -1.5; m.ai!.token = 0; } }
  // Nerve.
  const hum = lead.team === Team.Soot, beast = KINDS[lead.kind]!.fear; if (q.state === "fight" && q.morale < 0.32 && q.start > 1 && !L.some((m) => m.boss)) { if (hum && L.length <= 1) { q.state = "yield"; for (const m of L) { g.setAct(m, "yield", 60); m.ai!.token = 0; } g.bark(lead, g.rng.pick(["Enough! Take the coal. Take it.", "Down! It's down! Look, hands!", "All right! I only started Tuesday.", "Not the hat. It's my dad's hat.", "Call it even? Let's call it even.", "I've soup on. I'd like to go home to it.", "You hit like my aunt. That's not an insult."]), 4); g.drop("coal", lead.x, lead.z, 2); g.drop("scrip", lead.x, lead.z, 3); } else if (beast) { q.state = "flee"; q.t = 0; g.ev("whine", lead.x, lead.z); } }
  if (q.state === "flee" && q.t > 7) { q.state = "calm"; q.morale = 0.7; for (const m of L) m.ai!.aware = -2; }
  if (q.state === "fight") roles(g, q); 
}
const LINES: Record<string, string[]> = { spot: ["Bearers! Lids up!", "There! By the light!", "That coal's ours. So's theirs.", "Oi. Oi! Company!", "Warm ones! Up, up!", "Dagny said no visitors.", "Mind the dog. Nobody hurt the dog."], lost: ["Where'd they go?", "Check the trees.", "Can't have gone far.", "Leave it. My feet are numb.", "I didn't see anything. You see anything?"], flank: ["Round the side! Go!", "Pin 'em, I've got the left.", "Get behind 'em!", "Your left. Your other left!"], back: ["Back! Back up!", "Give me room!"], bomb: ["Fire in the hole!", "Mind your toes!"], hurt: ["Gah!", "That's my good arm!", "Hot, hot, hot!", "Oh, that's going to bruise."] };
function speak(g: Game, q: Squad | undefined, k: string) { if (!q || q.bark > 0 || q.members[0]?.team !== Team.Soot) return; q.bark = 3.5; g.bark(g.rng.pick(q.members), g.rng.pick(LINES[k]!)); }

/** Hands out jobs: who presses, who circles, who waits. Attack permission is a scarce token. */
function roles(g: Game, q: Squad) {
  const t = g.get(q.target); if (!t) return; const L = q.members.filter((m) => m.crack <= 0 && m.frozen <= 0 && !m.boss), kind = q.members[0]!.kind; const press = Math.sin(g.time * 0.35 + q.t) > -0.2; const by = L.slice().sort((a, b) => dist(a.x, a.z, t.x, t.z) - dist(b.x, b.z, t.x, t.z));
  if (kind === "wolf" || kind === "alpha") { const face = t.face; let i = 0; for (const m of by) { const b = m.ai!; if (b.role === "retreat" && b.roleT > 0) continue; const ang = angDiff(face, angOf(m.x - t.x, m.z - t.z)); const front = by.reduce((x, y) => (Math.abs(angDiff(face, angOf(x.x - t.x, x.z - t.z))) < Math.abs(angDiff(face, angOf(y.x - t.x, y.z - t.z))) ? x : y)); if (m === front && by.length > 1) { b.role = "face"; b.mem.ang = angOf(m.x - t.x, m.z - t.z); } else { b.role = "flank"; const side = ang >= 0 ? 1 : -1; b.mem.ang = wrap(face + side * (1.9 + 0.55 * (i++ % 3))); } } return; }
  let n = 0; const cap = g.players.length > 1 ? 3 : 2; for (const m of by) { const b = m.ai!, k = m.kind; if (b.role === "retreat" && b.roleT > 0) continue; if (k === "bow" || k === "bomber" || k === "snuffer" || k === "heron") b.role = "range"; else if (k === "nipper") b.role = m.carry ? "home" : "thief"; else if (n < cap || press && n < cap + 1) { b.role = "engage"; n++; } else { b.role = "wait"; b.mem.ang = wrap(angOf(m.x - t.x, m.z - t.z) + 0.2 * Math.sin(m.id)); } if (b.role === "engage" && n === 2 && m.team === Team.Soot) { b.role = "flankin"; b.mem.ang = wrap(t.face + (m.id % 2 ? 1.7 : -1.7)); } }
}
/** May this creature start an attack now? Keeps blows arriving one after another, never as a wall. */
function permit(g: Game, a: Actor, e: EAtk, t: Actor): boolean {
  const need = e.tok ?? 1; if (!need || a.boss) return true; let used = 0; for (const o of g.actors) if (o !== a && o.ai && o.ai.token > 0 && o.ai.target === t.id && !o.dead) used += o.ai.token; const cap = (t.pl ? 1.5 + (g.hard > 1.05 ? 1 : 0) + 0.12 * g.tier + (t.pl.ease < 1 ? -0.5 : 0) : 3); if (used + need > Math.max(1, cap) + 0.01) return false; const last = (t as { atkAt?: number }).atkAt ?? -9; if (g.time - last < (t.pl && t.pl.ease < 1 ? 0.75 : 0.42)) return false; (t as { atkAt?: number }).atkAt = g.time; return true;
}

/* ------------------------------------------------------------------ moving */
const DIRS = Array.from({ length: 16 }, (_, i) => [Math.sin((i / 16) * TAU), Math.cos((i / 16) * TAU)] as const);
/** Context steering: score sixteen headings for want and for danger, take the best. */
export function steer(g: Game, a: Actor, gx: number, gz: number, sp: number, dt: number, o: { face?: number; loose?: boolean; brave?: boolean; stopAt?: number } = {}) {
  const b = brain(a); let dx = gx - a.x, dz = gz - a.z; const d = hyp(dx, dz), k = KINDS[a.kind]!; if (d < (o.stopAt ?? 0.25)) { a.vx = damp(a.vx, 0, 12, dt); a.vz = damp(a.vz, 0, 12, dt); if (o.face !== undefined) a.face = turnTo(a.face, o.face, k.turn * dt); return true; } dx /= d; dz /= d;
  b.think -= dt; if (b.think <= 0) {
    b.think = 0.09 + (a.id % 5) * 0.008; let bi = 0, bs = -1e9; const look = Math.min(1.5 + a.r, d + 0.2), cur = angOf(b.tx, b.tz);
    for (let i = 0; i < 16; i++) { const [ux, uz] = DIRS[i]!; let s = ux * dx + uz * dz; s += 0.16 * Math.cos(angDiff(cur, angOf(ux, uz))); const px = a.x + ux * look, pz = a.z + uz * look, hx = a.x + ux * look * 0.5, hz = a.z + uz * look * 0.5; if (!g.map.walkable(px, pz, a.r * 0.8)) s -= 1.6; if (!g.map.walkable(hx, hz, a.r * 0.8)) s -= 2.2; if (g.heat.hole(px, pz) || g.heat.hole(hx, hz)) s -= a.kind === "heron" ? 0 : 3; if (!o.brave && k) { const f = g.heat.fire[g.heat.idx(px, pz)]! > 0.2 || g.heat.at(px, pz) > 0.8; if (f && a.burn <= 0) s -= k.fear ? 4 : 1.4; if (k.fear && g.heat.at(px, pz) > 0.42) s -= 1.2; } for (const z of g.zones) if (z.kind === "bloom" && z.team !== a.team && dist(px, pz, z.x, z.z) < z.r) s -= 1; if (s > bs) { bs = s; bi = i; } }
    const sep = { x: 0, z: 0 }; for (const m of g.near(a.x, a.z, a.r + 1.1, (q) => q !== a && q.team === a.team)) { const e = dist(m.x, m.z, a.x, a.z) || 0.1; sep.x += ((a.x - m.x) / e) * (1.4 - e * 0.6); sep.z += ((a.z - m.z) / e) * (1.4 - e * 0.6); } b.tx = DIRS[bi]![0] + sep.x * 0.45; b.tz = DIRS[bi]![1] + sep.z * 0.45; const l = hyp(b.tx, b.tz) || 1; b.tx /= l; b.tz /= l;
  }
  const v = sp * (a.chill > 40 ? 0.7 : 1) * Math.min(1, 0.35 + d * 0.8); a.vx = damp(a.vx, b.tx * v, 9, dt); a.vz = damp(a.vz, b.tz * v, 9, dt); a.face = turnTo(a.face, o.face ?? angOf(a.vx, a.vz), k.turn * dt); return false;
}
/** Long way round: uses the path finder when the straight line is blocked. */
export function travel(g: Game, a: Actor, gx: number, gz: number, sp: number, dt: number, stopAt = 0.5, brave = false) {
  const b = brain(a); if (dist(a.x, a.z, gx, gz) < stopAt) { a.vx = damp(a.vx, 0, 12, dt); a.vz = damp(a.vz, 0, 12, dt); b.path = undefined; return true; } b.pathT -= dt; if (b.pathT <= 0) { b.pathT = 1.1 + (a.id % 7) * 0.1; b.path = clear(g, a.x, a.z, gx, gz, a.r) ? undefined : findPath(g, a.x, a.z, gx, gz, 2600) ?? undefined; }
  while (b.path?.length && dist(b.path[0]!.x, b.path[0]!.z, a.x, a.z) < 0.7) b.path.shift(); const w = b.path?.[0]; steer(g, a, w?.x ?? gx, w?.z ?? gz, sp, dt, brave ? { brave } : undefined); return false;
}
const halt = (a: Actor, dt: number) => { a.vx = damp(a.vx, 0, 12, dt); a.vz = damp(a.vz, 0, 12, dt); };
const faceTo = (a: Actor, t: { x: number; z: number }, dt: number, k = 1) => { a.face = turnTo(a.face, angOf(t.x - a.x, t.z - a.z), KINDS[a.kind]!.turn * k * dt); };

/* ------------------------------------------------------------------ attacking */
export function startAtk(g: Game, a: Actor, name: string, t: Actor | null) { const e = KINDS[a.kind]!.atk[name]!, b = brain(a); g.setAct(a, "wind", e.wind, name); b.token = e.tok ?? 1; b.target = t?.id ?? b.target; b.mem[name] = g.time + e.cd * g.rng.range(0.85, 1.25); if (t) { b.goal.x = t.x; b.goal.z = t.z; } g.ev("wind", a.x, a.z, { id: a.id, s: a.kind + ":" + name, p: e.wind }); }
/** Runs an attack from tell to recovery. True while busy. */
export function stepAtk(g: Game, a: Actor, dt: number): boolean {
  if (a.act !== "wind" && a.act !== "hit" && a.act !== "rec") return false; const e = KINDS[a.kind]!.atk[a.mv], b = brain(a); if (!e) { g.setAct(a, "idle"); return false; } const t = g.get(b.target);
  if (a.act === "wind") { halt(a, dt); const lock = e.track ?? 0.8; if (t && a.t < e.wind * lock) { faceTo(a, t, dt, 1.2); b.goal.x = t.x; b.goal.z = t.z; } if (a.t >= e.wind) { g.setAct(a, "hit", e.act, a.mv); launch(g, a, e, t ?? null); } return true; }
  if (a.act === "hit") {
    if (e.shape === "charge") { const u = 11.5; if (t && a.t < 0.5) a.face = turnTo(a.face, angOf(t.x - a.x, t.z - a.z), 0.7 * dt); a.vx = Math.sin(a.face) * u; a.vz = Math.cos(a.face) * u; g.enemyHit(a, { ...e, shape: "circ" }); if (e.ice && Math.floor(a.t * 12) !== Math.floor((a.t - dt) * 12) && g.map.isWater(a.x, a.z)) { g.heat.breakIce(a.x, a.z, 1.4, 0.24); g.ev("icecrack", a.x, a.z); } const px = a.x + Math.sin(a.face) * (a.r + 0.5), pz = a.z + Math.cos(a.face) * (a.r + 0.5); const bonk = !g.map.walkable(px, pz, 0.1); if (bonk) { g.ev("bonk", px, pz); for (const q of g.map.near(px, pz)) g.shake(q.x, q.z); a.vx = a.vz = 0; g.crackOpen(a, 2.8); b.token = 0; return true; } if (a.t >= e.act || (t && a.t > 0.5 && Math.abs(angDiff(a.face, angOf(t.x - a.x, t.z - a.z))) > 1.9)) g.setAct(a, "rec", e.rec, a.mv); return true; }
    if (e.lunge && e.lunge > 0) { const v = (e.lunge / e.act) * (1 - 0.5 * (a.t / e.act)); a.vx = Math.sin(a.face) * v; a.vz = Math.cos(a.face) * v; if (t && dist(a.x, a.z, t.x, t.z) < a.r + t.r + 0.25) { a.vx = a.vz = 0; } } else halt(a, dt);
    if (e.shape !== "proj" && !(a.mv === "leap" && a.t < e.act * 0.8)) g.enemyHit(a, e); if (e.n && e.shape === "proj" && a.mv !== "quills" && a.mv !== "keg" && a.mv !== "spit") { const i = Math.floor((a.t / e.act) * e.n); if (b.mem.shot !== i) { b.mem.shot = i; if (t) a.face = turnTo(a.face, angOf(t.x - a.x, t.z - a.z), 0.25); g.shoot("rivet", a, a.face + g.rng.range(-0.07, 0.07), 15, { dmg: e.dmg, life: 1.2 }); g.ev("shot", a.x + Math.sin(a.face) * 0.8, a.z + Math.cos(a.face) * 0.8, { a: a.face, p: 1 }); } }
    if (a.t >= e.act) { if (e.ice) { const x = a.x + Math.sin(a.face) * (e.off ?? 0), z = a.z + Math.cos(a.face) * (e.off ?? 0); if (g.heat.breakIce(x, z, e.range * 0.75, e.ice)) g.ev("icebreak", x, z, { p: e.range * 0.75 }); } if (e.shape === "circ") g.ev("slam", a.x + Math.sin(a.face) * (e.off ?? 0), a.z + Math.cos(a.face) * (e.off ?? 0), { p: e.range * (a.boss ? 1 : a.scale) }); g.setAct(a, "rec", e.rec, a.mv); } return true;
  }
  a.vx = damp(a.vx, 0, 8, dt); a.vz = damp(a.vz, 0, 8, dt); if (a.t >= e.rec) { b.token = 0; g.setAct(a, "idle"); b.cd = g.rng.range(0.25, 0.7); if (!a.boss && (a.kind === "wolf" || a.kind === "alpha" || a.kind === "hollow" === false && g.rng.chance(0.35))) { b.role = "retreat"; b.roleT = g.rng.range(0.7, 1.4); } } return true;
}
function launch(g: Game, a: Actor, e: EAtk, t: Actor | null) {
  const b = brain(a); g.ev("lash", a.x, a.z, { id: a.id, s: a.kind + ":" + a.mv, a: a.face, p: e.range, q: e.shape === "line" ? 0.1 : e.arc ?? 3.2 }); b.mem.shot = -1; if (a.mv === "pounce" || a.mv === "leap") { a.va = a.mv === "leap" ? 5.2 : 3.6; a.alt = 0.01; } if (e.shape !== "proj") return; const gx = b.goal.x, gz = b.goal.z, d = dist(a.x, a.z, gx, gz), dm = e.dmg * (1 + 0.035 * a.lvl);
  switch (e.proj) {
    case "bolt": { const lead = t ? { x: t.x + t.vx * (d / 24) * 0.55, z: t.z + t.vz * (d / 24) * 0.55 } : b.goal; void lead; g.shoot("bolt", a, a.face, 21, { dmg: dm, life: 1 }); g.ev("twang", a.x, a.z); break; }
    case "keg": { speak(g, a.squad ?? ({ bark: 9, members: [] } as unknown as Squad), "bomb"); const l = t ? 0.45 : 0; g.lob("keg", a, gx + (t?.vx ?? 0) * l, gz + (t?.vz ?? 0) * l, 0.5 + d * 0.04, { dmg: dm }); break; }
    case "rimebloom": { const z = g.zone("bloom", gx, gz, e.range, 1.15, a, 0.85); g.ev("bloomstart", z.x, z.z, { p: z.r }); break; }
    case "ward": { let w: Actor | null = null; for (const m of a.squad?.members ?? []) if (m !== a && !m.dead && m.rime < 20 && dist(m.x, m.z, a.x, a.z) < 12 && (!w || m.hp > w.hp)) w = m; if (w) { w.rime = 45; w.burn = 0; g.ev("ward", w.x, w.z, { id: w.id }); } break; }
    case "rimeline": for (let i = 0; i < 7; i++) { const r = 1.8 + i * 1.65, z = g.zone("bloom", a.x + Math.sin(a.face) * r, a.z + Math.cos(a.face) * r, 1.25, 0.75 + i * 0.11, a, 0.5 + i * 0.1); void z; } break;
    case "order": { const q = a.squad; if (q) { q.morale = Math.min(1, q.morale + 0.3); for (const m of q.members) { m.ai!.cd = Math.min(m.ai!.cd, 0.3); if (m !== a) m.ai!.mem.haste = g.time + 3.5; } g.bark(a, g.rng.pick(LINES.flank!)); } g.ev("whistle", a.x, a.z); break; }
    case "quill": for (let i = 0; i < (e.n ?? 5); i++) g.shoot("quill", a, a.face + (i / ((e.n ?? 5) - 1) - 0.5) * 1.5, 13, { dmg: dm, life: 1.3 }); break;
    case "brine": for (let i = 0; i < (e.n ?? 5); i++) { const an = g.rng.range(0, TAU), r = i ? g.rng.range(1, 4.2) : 0; g.lob("brine", a, gx + Math.sin(an) * r, gz + Math.cos(an) * r, 0.9 + i * 0.1, { dmg: dm, r: 0.4, y: 1.8 }); } break;
    case "spark": if (t) g.shoot("spark", a, a.face, 17, { dmg: dm, life: 0.7, heat: 1 }); break;
  }
}
/** Pick a legal attack for the current distance. */
function choose(g: Game, a: Actor, t: Actor, names?: string[]): string | null {
  const k = KINDS[a.kind]!, b = brain(a), d = dist(a.x, a.z, t.x, t.z) - t.r, ang = Math.abs(angDiff(a.face, angOf(t.x - a.x, t.z - a.z))); let best: string | null = null, bs = 0; for (const n of names ?? Object.keys(k.atk)) { const e = k.atk[n]!; if ((b.mem[n] ?? 0) > g.time || d > e.far * (a.boss ? 1 : a.scale) || d < (e.near ?? 0) || (ang > 0.7 && e.shape !== "circ" && e.proj !== "ward" && e.proj !== "order")) continue; const s = (e.wt ?? 1) * g.rng.range(0.5, 1); if (s > bs) { bs = s; best = n; } } return best;
}
export function onHurtAI(g: Game, v: Actor, by: Actor | null, h: Hurt) {
  if (!v.ai && !v.squad) return; const b = brain(v), q = v.squad; if (!by || h.soft) return; b.aware = 2; if (q && q.state !== "yield" && (q.state === "calm" || q.state === "search")) { q.state = "fight"; q.t = 0; q.target = by.id; q.last = { x: by.x, z: by.z, t: g.time }; for (const m of q.members) m.ai!.aware = Math.max(m.ai!.aware, 1.2); g.ev("alert", v.x, v.z, { id: v.id, s: v.kind }); }
  if (q?.state === "yield") { q.state = "fight"; for (const m of q.members) g.setAct(m, "idle"); q.morale = 0.5; } if (b.role === "warm") b.role = "engage"; b.target = by.pl || by.kind === "firedog" ? by.id : b.target; if (v.team === Team.Soot && g.rng.chance(0.18)) speak(g, q, "hurt");
}

/** Dagny's lot, told to keep out of it: they make a ring, and they have opinions. */
function ringside(g: Game, a: Actor, dt: number) {
  const B = g.story.boss; if (B?.kind !== "dagny") { g.setAct(a, "idle"); if (a.squad!.state === "yield" && !g.flags.sootpeace) a.squad!.state = "calm"; return; } const A = B.boss!.arena, t = angOf(a.x - A.x, a.z - A.z), R = 10.5 + (a.id % 3), gx = A.x + Math.sin(t) * R, gz = A.z + Math.cos(t) * R; if (dist(a.x, a.z, gx, gz) > 1.4 && g.map.walkable(gx, gz, 0.5)) steer(g, a, gx, gz, 3.4, dt); else { halt(a, dt); faceTo(a, B, dt); }
  if (a.squad!.bark <= 0) { a.squad!.bark = g.rng.range(4, 8); const low = B.hp < B.max * 0.5; g.bark(a, g.rng.pick(low ? ["Get up, Dag!", "Not the knee! Everyone knows about the knee!", "She's just letting them tire.", "I've got soup riding on this.", "Dag! Behind you! No, other behind!"] : ["Hammer! Hammer! Hammer!", "Two scrip on the boss.", "That's how you got ME, Dag!", "Mind the rails!", "Careful! Bystander! I'm a bystander!", "Keep your lid up, bearer!", "Ooh. That'll be a dent."]), 2.2); }
}
/* ------------------------------------------------------------------ minds */
export function stepAI(g: Game, a: Actor, dt: number) {
  const b = brain(a), k = KINDS[a.kind]; if (a.npc) { stepNpc(g, a, dt); return; } if (!k) return; b.cd -= dt; b.roleT -= dt;
  if (a.boss) { stepBoss(g, a, dt); return; } if (stepAtk(g, a, dt)) return; if (a.act === "alert") { halt(a, dt); const t = g.get(a.squad?.target ?? 0); if (t) faceTo(a, t, dt); if (a.t >= a.dur) g.setAct(a, "idle"); return; } if (a.act === "yield") { halt(a, dt); return; } if (a.act === "watch" && a.squad?.state === "yield") { ringside(g, a, dt); return; }
  if (a.kind === "firedog") { a.dur -= dt; a.hp -= dt * 0.5; if (a.dur <= 0 || a.hp <= 0) { a.gone = true; g.ev("fizzle", a.x, a.z); return; } if (Math.floor(g.time * 3) !== Math.floor((g.time - dt) * 3)) g.heat.add(a.x, a.z, 1.4, 0.07); let t: Actor | null = null, bd = 9; for (const e of g.near(a.x, a.z, 9, (q) => g.hostile(a, q) && q.kind !== "deer" && q.kind !== "hare")) { const d = dist(e.x, e.z, a.x, a.z); if (d < bd && g.map.ray(a.x, a.z, e.x, e.z) > 0.97) { bd = d; t = e; } } if (t) { faceTo(a, t, dt, 2); b.target = t.id; if ((b.mem.spit ?? 0) < g.time) startAtk(g, a, "spit", t); } return; }
  if (a.kind === "dog") { g.story.stepDog(a, dt); return; } if (a.kind === "pup" || a.kind === "nymph") { stepPet(g, a, dt); return; }
  if (a.kind === "hare" || a.kind === "deer") { prey(g, a, dt); return; }
  if (a.panic > 0 && k.fear) { const f = nearFire(g, a) ?? g.nearestPlayer(a.x, a.z); if (f) { const d = dist(a.x, a.z, f.x, f.z) || 1; steer(g, a, a.x + ((a.x - f.x) / d) * 6, a.z + ((a.z - f.z) / d) * 6, k.speed * 1.05, dt); return; } }
  if (g.story.siege && g.story.night.march(a, dt)) return;
  const q = a.squad; if (!q) { wander(g, a, dt, 0.4); return; } const t = g.get(q.target) ?? null; if (q.state === "fight") b.target = pick(g, a, t)?.id ?? 0; const me = g.get(b.target) ?? t;
  if (q.state === "flee") { const p = g.nearestPlayer(a.x, a.z); if (p) { const d = dist(a.x, a.z, p.x, p.z) || 1; steer(g, a, a.x + ((a.x - p.x) / d) * 7, a.z + ((a.z - p.z) / d) * 7, k.speed, dt); } else halt(a, dt); return; }
  if (a.kind === "hollow" || a.kind === "picker" || a.kind === "warden") if (warmth(g, a, dt)) return;
  if (q.id === "joss" && !g.story.F("joss") && a.kind === "hollow" && joss(g, a, dt)) return;
  if (a.kind === "nipper") { nipper(g, a, q, me, dt); return; }
  if (q.state === "calm") { calm(g, a, q, dt); return; } if (q.state === "search") { const i = q.members.indexOf(a), an = i * 2.1 + q.t * 0.2; steer(g, a, q.last.x + Math.sin(an) * (1.5 + i), q.last.z + Math.cos(an) * (1.5 + i), k.speed * 0.5, dt); return; }
  if (!me || me.dead || (me.pl && me.act === "down")) { calm(g, a, q, dt); return; }
  if (a.kind === "wolf" || a.kind === "alpha") wolf(g, a, me, dt); else if (a.kind === "heron") heron(g, a, me, dt); else if (a.kind === "snuffer") snuffer(g, a, me, dt); else if (a.kind === "ox") ox(g, a, me, dt); else if (a.kind === "bow" || a.kind === "bomber") shooter(g, a, me, dt); else brute(g, a, me, dt);
}
function pick(g: Game, a: Actor, t: Actor | null): Actor | null { let b = t && !t.dead && t.act !== "down" ? t : null, bs = b ? dist(a.x, a.z, b.x, b.z) - 2 : 1e9; for (const p of g.actors) { if (p.dead || p === b || !(p.pl || p.kind === "firedog") || p.act === "down" || p.pl?.busy || p.pl?.away || !g.hostile(a, p)) continue; let d = dist(a.x, a.z, p.x, p.z) + (p.kind === "firedog" && KINDS[a.kind]!.sense === "heat" ? -3.5 : 0); if (KINDS[a.kind]!.sense === "heat") d /= Math.max(0.15, g.signature(p)); if (d < bs) { bs = d; b = p; } } return b; }
function nearFire(g: Game, a: Actor): { x: number; z: number } | null { let b: { x: number; z: number } | null = null, bd = 5; for (const i of g.heat.burning) { const x = (i % g.heat.n) + 0.5, z = ((i / g.heat.n) | 0) + 0.5, d = dist(x, z, a.x, a.z); if (d < bd) { bd = d; b = { x, z }; } } for (const p of g.projs) if (p.rest && p.kind === "coal") { const d = dist(p.x, p.z, a.x, a.z); if (d < bd) { bd = d; b = p; } } return b; }
function wander(g: Game, a: Actor, dt: number, sp: number) { const b = brain(a); if (b.roleT <= 0) { b.roleT = g.rng.range(2, 6); const h = a.squad?.home ?? { ...b.home, r: 5 }; if (g.rng.chance(0.6)) { const an = g.rng.range(0, TAU), r = g.rng.range(0, h.r); b.goal = { x: h.x + Math.sin(an) * r, z: h.z + Math.cos(an) * r }; } else b.goal = { x: a.x, z: a.z }; } steer(g, a, b.goal.x, b.goal.z, KINDS[a.kind]!.speed * sp, dt, { stopAt: 0.6 }); }
function calm(g: Game, a: Actor, q: Squad, dt: number) {
  const b = brain(a); a.hp = Math.min(a.max, a.hp + a.max * 0.03 * dt); if (dist(a.x, a.z, q.home.x, q.home.z) > q.home.r + 5) { travel(g, a, q.home.x, q.home.z, KINDS[a.kind]!.speed * 0.6, dt, q.home.r); return; }
  if (a.kind === "hollow" || a.kind === "warden" || a.kind === "picker") { const i = q.members.indexOf(a), an = (i / Math.max(1, q.members.length)) * TAU, R = 0.55 + q.members.length * 0.17; const x = q.home.x + Math.sin(an) * R, z = q.home.z + Math.cos(an) * R; if (steer(g, a, x, z, 1.2, dt, { stopAt: 0.35 })) a.face = turnTo(a.face, angOf(q.home.x - a.x, q.home.z - a.z), 2 * dt); return; }
  if (a.team === Team.Soot) { const i = q.members.indexOf(a); if (i % 3 === 2) { wander(g, a, dt, 0.35); return; } const an = i * 2.4, x = q.home.x + Math.sin(an) * 1.7, z = q.home.z + Math.cos(an) * 1.7; if (steer(g, a, x, z, 1.8, dt, { stopAt: 0.4 })) { a.face = turnTo(a.face, angOf(q.home.x - a.x, q.home.z - a.z), 3 * dt); if (a.act === "idle" && b.roleT <= 0) { b.roleT = 8; } } return; }
  if (a.kind === "heron") { halt(a, dt); if (b.roleT <= 0) { b.roleT = g.rng.range(1.5, 4); b.mem.f = g.rng.range(-3, 3); } a.face = turnTo(a.face, b.mem.f ?? a.face, 2 * dt); return; } wander(g, a, dt, a.kind === "ox" ? 0.3 : 0.3);
}
/** The first one you meet. He has not come to fight; he has seen a fire, and he walks up to it with his hand out. */
function joss(g: Game, a: Actor, dt: number): boolean {
  const b = brain(a); if (a.hp < a.max || b.mem.mad) return false; const p = g.nearestPlayer(a.x, a.z); if (!p) return false; const d = dist(a.x, a.z, p.x, p.z); if (d > 15) return false; b.mem.met ??= g.time; b.token = 0;
  if (g.time - b.mem.met > 26) { b.mem.mad = 1; b.aware = 2; return false; } if (!b.mem.said && d < 8) { b.mem.said = 1; g.bark(a, "…warm?", 3.2); } if (b.mem.said === 1 && g.time - b.mem.met > 9) { b.mem.said = 2; g.bark(a, "…please. Is that…", 3.2); }
  if (d > 2.7) steer(g, a, p.x, p.z, 1.5, dt, { brave: true }); else { halt(a, dt); faceTo(a, p, dt); if (a.act !== "beg") g.setAct(a, "beg", 99); return true; } if (a.act === "beg") g.setAct(a, "idle"); return true;
}
/** The Hearthless want one thing. Give it to them and they stop. */
function warmth(g: Game, a: Actor, dt: number): boolean {
  const b = brain(a), here = g.heat.at(a.x, a.z); if (a.act === "rest") { halt(a, dt); if (a.t > 2.6) { a.dead = true; a.act = "dead"; a.mv = "rest"; a.t = 0; g.story.onRest(a); } return true; }
  let src: { x: number; z: number } | null = null, bs = 0; for (const p of g.projs) if (p.rest && p.kind === "coal") { const d = dist(p.x, p.z, a.x, a.z); if (d < (g.story.F("joss") ? 8 : 15)) { const s = 1.6 / (1 + d * 0.22); if (s > bs) { bs = s; src = p; } } } for (const z of g.zones) if (z.kind === "kettle") { const d = dist(z.x, z.z, a.x, a.z); if (d < 9 && 1.4 / (1 + d * 0.22) > bs) { bs = 1.4 / (1 + d * 0.22); src = z; } }
  const t = g.get(b.target); if (src && a.lastHit > 1.6 && !(t && dist(t.x, t.z, a.x, a.z) < 1.5 && a.kind === "warden")) { b.role = "warm"; b.token = 0; const d = dist(src.x, src.z, a.x, a.z); if (steer(g, a, src.x, src.z, 2.9, dt, { stopAt: 1.05, brave: true })) { if (a.act !== "warm") g.setAct(a, "warm", 99); faceTo(a, src, dt); } else if (a.act === "warm") g.setAct(a, "idle"); if (d < 1.9) { b.mem.warm = (b.mem.warm ?? 0) + dt * (a.kind === "warden" ? 12 : g.story.F("joss") ? 19 : 30); a.rime = Math.max(0, a.rime - dt * 12); } } else { if (a.act === "warm") g.setAct(a, "idle"); if (b.role === "warm") b.role = "engage"; if (here > 0.4) b.mem.warm = (b.mem.warm ?? 0) + dt * 9; else b.mem.warm = Math.max(0, (b.mem.warm ?? 0) - dt * 1.2); }
  if ((b.mem.warm ?? 0) >= 100) { g.setAct(a, "rest", 3); b.token = 0; g.release(a); g.ev("rest", a.x, a.z, { id: a.id }); return true; } return b.role === "warm";
}
function nipper(g: Game, a: Actor, q: Squad, t: Actor | null, dt: number) {
  const b = brain(a), k = KINDS.nipper!; if (a.carry) { const h = q.home; if (dist(a.x, a.z, h.x, h.z) < 1.4 || b.mem.run! > 11) { g.ev("burrow", a.x, a.z); a.gone = true; return; } b.mem.run = (b.mem.run ?? 0) + dt; travel(g, a, h.x, h.z, k.speed * 0.98, dt, 1); return; }
  // Loose coal first: it is easier than a boot.
  let c: { x: number; z: number } | null = null, bd = 9; for (const p of g.projs) if (p.rest && p.kind === "coal" && p.t > 0.5) { const d = dist(p.x, p.z, a.x, a.z); if (d < bd) { bd = d; c = p; } } for (const i of g.items) if (i.kind === "coal" && i.t > 0.6) { const d = dist(i.x, i.z, a.x, a.z); if (d < bd) { bd = d; c = i; } }
  if (c) { if (bd < 0.6) { const i = g.projs.indexOf(c as never); if (i >= 0) g.projs.splice(i, 1); const j = g.items.indexOf(c as never); if (j >= 0) g.items.splice(j, 1); a.carry = "coal"; b.mem.stole = 1; b.mem.run = 0; g.ev("snatch", a.x, a.z, { id: a.id }); } else steer(g, a, c.x, c.z, k.speed, dt, { brave: true }); return; }
  if (q.state === "calm" || !t) { wander(g, a, dt, 0.45); return; } if (b.role === "retreat" && b.roleT > 0) { const d = dist(a.x, a.z, t.x, t.z) || 1; steer(g, a, a.x + ((a.x - t.x) / d) * 4, a.z + ((a.z - t.z) / d) * 4, k.speed, dt); return; }
  const d = dist(a.x, a.z, t.x, t.z), busy = t.act === "atk" || t.act === "stagger" || t.act === "charge" || t.act === "stoke"; if (d < 1.9 && b.cd <= 0 && Math.abs(angDiff(a.face, angOf(t.x - a.x, t.z - a.z))) < 0.6 && permit(g, a, k.atk.bite!, t)) { startAtk(g, a, "bite", t); b.cd = 1; b.mem.steal = 1; return; } if (b.cd <= 0 && (busy || q.t % 3 < 1.6)) steer(g, a, t.x, t.z, k.speed * 0.95, dt); else { const an = angOf(a.x - t.x, a.z - t.z) + (a.id % 2 ? 0.55 : -0.55); steer(g, a, t.x + Math.sin(an) * 3.6, t.z + Math.cos(an) * 3.6, k.speed * 0.75, dt); }
}
function wolf(g: Game, a: Actor, t: Actor, dt: number) {
  const b = brain(a), k = KINDS[a.kind]!, d = dist(a.x, a.z, t.x, t.z), ring = k.ring, big = a.kind === "alpha"; const open = t.act === "atk" || t.act === "charge" || t.act === "stagger" || t.act === "stoke" || t.act === "throw" || t.frozen > 0 || t.pl?.grabbed; const behind = Math.abs(angDiff(t.face, angOf(a.x - t.x, a.z - t.z))) > 1.5; const lone = (a.squad?.members.length ?? 1) < 2;
  if (g.heat.at(t.x, t.z) > 0.5 && !big) { const an = angOf(a.x - t.x, a.z - t.z) + 0.25; steer(g, a, t.x + Math.sin(an) * 7.5, t.z + Math.cos(an) * 7.5, k.speed * 0.5, dt, { face: angOf(t.x - a.x, t.z - a.z) }); if (b.roleT <= 0) { b.roleT = 4; g.ev("growl", a.x, a.z); } return; }
  if (b.role === "retreat" && b.roleT > 0) { const e = d || 1, s = a.id % 2 ? 1 : -1; steer(g, a, a.x + ((a.x - t.x) / e) * 3 + ((a.z - t.z) / e) * 3 * s, a.z + ((a.z - t.z) / e) * 3 - ((a.x - t.x) / e) * 3 * s, k.speed * 0.9, dt); return; }
  if (b.cd <= 0) { const go = open || (behind && g.rng.chance(0.05)) || lone || big || g.rng.chance(0.012); if (go) { const n = choose(g, a, t); if (n && permit(g, a, k.atk[n]!, t)) { startAtk(g, a, n, t); return; } } }
  // The one in front feints: rushes in, pulls up short, and wants you to swing.
  if (b.role === "face" && b.feint > 0) { b.feint -= dt; if (d > 2.7) steer(g, a, t.x, t.z, k.speed * 1.05, dt); else { b.feint = 0; b.role = "retreat"; b.roleT = 0.5; g.ev("growl", a.x, a.z); } return; } if (b.role === "face" && b.roleT <= 0) { b.roleT = g.rng.range(1.4, 3); if (g.rng.chance(0.6)) { b.feint = 0.8; return; } }
  const an = (b.mem.ang ?? angOf(a.x - t.x, a.z - t.z)) + (b.role === "flank" ? 0 : Math.sin(g.time * 0.8 + a.id) * 0.5), cur = angOf(a.x - t.x, a.z - t.z), st = wrap(cur + clamp(angDiff(cur, an), -0.6, 0.6)); const R = open && behind ? ring * 0.62 : ring; steer(g, a, t.x + Math.sin(st) * R, t.z + Math.cos(st) * R, d > 9 ? k.speed : k.speed * 0.68, dt, { face: d < 8 ? angOf(t.x - a.x, t.z - a.z) : undefined });
}
function heron(g: Game, a: Actor, t: Actor, dt: number) {
  const b = brain(a), k = KINDS.heron!, d = dist(a.x, a.z, t.x, t.z); if (a.act === "hop") { if (a.alt <= 0 && a.t > 0.1) g.setAct(a, "idle"); return; }
  if (d < 2.3 && (b.mem.hop ?? 0) < g.time) { b.mem.hop = g.time + g.rng.range(2.6, 4); if (g.rng.chance(0.45) && (b.mem.gust ?? 0) < g.time) startAtk(g, a, "gust", t); else { let an = angOf(a.x - t.x, a.z - t.z) + g.rng.range(-0.8, 0.8); for (let i = 0; i < 6; i++) { if (g.map.walkable(a.x + Math.sin(an) * 5, a.z + Math.cos(an) * 5, 0.5)) break; an += 1; } g.setAct(a, "hop", 0.6); a.va = 8; a.alt = 0.01; a.vx = Math.sin(an) * 9; a.vz = Math.cos(an) * 9; g.ev("flap", a.x, a.z); } return; }
  if (b.cd <= 0) { const n = choose(g, a, t, ["spear"]); if (n && g.map.ray(a.x, a.z, t.x, t.z) > 0.97 && permit(g, a, k.atk[n]!, t)) { startAtk(g, a, n, t); return; } } const cur = angOf(a.x - t.x, a.z - t.z) + (a.id % 2 ? 0.22 : -0.22); steer(g, a, t.x + Math.sin(cur) * k.ring, t.z + Math.cos(cur) * k.ring, k.speed * (d < 3.4 || d > 8 ? 1 : 0.42), dt, { face: angOf(t.x - a.x, t.z - a.z) });
}
function snuffer(g: Game, a: Actor, t: Actor, dt: number) {
  const b = brain(a), k = KINDS.snuffer!, d = dist(a.x, a.z, t.x, t.z); let f: { x: number; z: number } | null = null, bd = 13; for (const p of g.projs) if (p.rest && p.kind === "coal") { const e = dist(p.x, p.z, a.x, a.z); if (e < bd) { bd = e; f = p; } } for (const i of g.heat.burning) { const x = (i % g.heat.n) + 0.5, z = ((i / g.heat.n) | 0) + 0.5, e = dist(x, z, a.x, a.z); if (e < bd) { bd = e; f = { x, z }; } } for (const o of g.actors) if (o.kind === "firedog" && !o.dead) { const e = dist(o.x, o.z, a.x, a.z); if (e < bd) { bd = e; f = o; } }
  if (f && d > 3) { if (bd < 1.8) { g.ev("snuff", f.x, f.z); g.heat.douse(f.x, f.z, 2); for (let i = g.projs.length - 1; i >= 0; i--) if (g.projs[i]!.rest && dist(g.projs[i]!.x, g.projs[i]!.z, f.x, f.z) < 1.5) g.projs.splice(i, 1); for (const o of g.near(f.x, f.z, 1, (q) => q.kind === "firedog")) o.hp -= 40; b.cd = 0.8; } else steer(g, a, f.x, f.z, k.speed * 1.15, dt, { brave: true }); return; }
  if (b.cd <= 0) { const w = a.squad!.members.some((m) => m !== a && m.rime < 20); const n = w && (b.mem.ward ?? 0) < g.time ? "ward" : choose(g, a, t, ["rime"]); if (n && permit(g, a, k.atk[n]!, t)) { startAtk(g, a, n, t); return; } }
  const cur = angOf(a.x - t.x, a.z - t.z) + 0.18 * Math.sin(g.time * 0.5 + a.id); steer(g, a, t.x + Math.sin(cur) * k.ring, t.z + Math.cos(cur) * k.ring, k.speed * (d < 5 ? 1.2 : 0.6), dt, { face: angOf(t.x - a.x, t.z - a.z), brave: true });
}
function ox(g: Game, a: Actor, t: Actor, dt: number) {
  const b = brain(a), k = KINDS.ox!, d = dist(a.x, a.z, t.x, t.z); if (b.cd <= 0) { const n = choose(g, a, t); if (n && (n !== "charge" || g.map.ray(a.x, a.z, t.x, t.z) > 0.9)) { startAtk(g, a, n, t); return; } } if (d < 5) { const e = d || 1; steer(g, a, a.x + ((a.x - t.x) / e) * 5, a.z + ((a.z - t.z) / e) * 5, k.speed, dt, { face: angOf(t.x - a.x, t.z - a.z) }); } else { halt(a, dt); faceTo(a, t, dt); }
}
function shooter(g: Game, a: Actor, t: Actor, dt: number) {
  const b = brain(a), k = KINDS[a.kind]!, d = dist(a.x, a.z, t.x, t.z), los = g.map.ray(a.x, a.z, t.x, t.z, 1) > 0.97; if (a.act === "hop") { if (a.t > a.dur) g.setAct(a, "idle"); return; } if (d < 2.6 && (b.mem.hop ?? 0) < g.time && g.rng.chance(0.08)) { b.mem.hop = g.time + 3.5; const an = angOf(a.x - t.x, a.z - t.z) + g.rng.range(-0.7, 0.7); g.setAct(a, "hop", 0.32); a.kx += Math.sin(an) * 14; a.kz += Math.cos(an) * 14; if (g.rng.chance(0.4) && a.squad) speak(g, a.squad, "back"); return; }
  // Hesitate to shoot their own, or a coat they recognise.
  const friend = g.near((a.x + t.x) / 2, (a.z + t.z) / 2, d / 2, (m) => m !== a && m.team === a.team).some((m) => { const ax = t.x - a.x, az = t.z - a.z, q = ((m.x - a.x) * ax + (m.z - a.z) * az) / (d * d); return q > 0 && q < 1 && hyp(m.x - a.x - ax * q, m.z - a.z - az * q) < 0.6; }); const shy = t.pl?.coat === "soot" && a.lastHit > 6;
  if (b.cd <= 0) { const n = choose(g, a, t); if (n && (n === "butt" || ((los || n === "keg") && (!friend || n === "keg") && !(shy && g.rng.chance(0.97)))) && permit(g, a, k.atk[n]!, t)) { startAtk(g, a, n, t); b.mem.side = g.rng.chance(0.5) ? 1 : -1; return; } }
  const cur = angOf(a.x - t.x, a.z - t.z) + (b.mem.side ?? 1) * (los && !friend ? 0.12 : 0.6); const R = d < k.ring * 0.6 ? k.ring * 1.2 : k.ring; steer(g, a, t.x + Math.sin(cur) * R, t.z + Math.cos(cur) * R, k.speed * (d < 5 || !los ? 1 : 0.4), dt, { face: d < 11 ? angOf(t.x - a.x, t.z - a.z) : undefined });
}
function brute(g: Game, a: Actor, t: Actor, dt: number) {
  const b = brain(a), k = KINDS[a.kind]!, d = dist(a.x, a.z, t.x, t.z), sp = k.speed * ((b.mem.haste ?? 0) > g.time ? 1.35 : 1); if (b.role === "retreat" && b.roleT > 0) { const e = d || 1, s = a.id % 2 ? 1 : -1; steer(g, a, a.x + ((a.x - t.x) / e) * 2 + ((a.z - t.z) / e) * 2 * s, a.z + ((a.z - t.z) / e) * 2 - ((a.x - t.x) / e) * 2 * s, sp * 0.6, dt, { face: angOf(t.x - a.x, t.z - a.z) }); return; }
  if (b.cd <= 0 && (b.role !== "wait" || d < 2)) { const n = choose(g, a, t); if (n && permit(g, a, k.atk[n]!, t)) { startAtk(g, a, n, t); return; } } if (b.role === "wait") { const an = b.mem.ang ?? 0; steer(g, a, t.x + Math.sin(an) * 5, t.z + Math.cos(an) * 5, sp * 0.6, dt, { face: angOf(t.x - a.x, t.z - a.z) }); return; }
  if (b.role === "flankin" && d > 2.4) { const cur = angOf(a.x - t.x, a.z - t.z), an = wrap(cur + clamp(angDiff(cur, b.mem.ang ?? cur), -0.8, 0.8)); steer(g, a, t.x + Math.sin(an) * Math.max(1.6, d * 0.6), t.z + Math.cos(an) * Math.max(1.6, d * 0.6), sp, dt); return; } if (d < k.ring * a.scale) { halt(a, dt); faceTo(a, t, dt); if (d < 1) steer(g, a, a.x * 2 - t.x, a.z * 2 - t.z, sp * 0.5, dt, { face: angOf(t.x - a.x, t.z - a.z) }); } else travel(g, a, t.x, t.z, sp, dt, k.ring * a.scale * 0.9);
}
function prey(g: Game, a: Actor, dt: number) { const b = brain(a), k = KINDS[a.kind]!; let f: Actor | null = null, bd = k.range; for (const o of g.near(a.x, a.z, k.range, (q) => q.team !== Team.Wild && q.team !== Team.Folk)) { const d = dist(o.x, o.z, a.x, a.z) * (o.speed < 1.5 ? 2 : 1); if (d < bd) { bd = d; f = o; } } if (f) { b.mem.run = 2.2; b.mem.fx = f.x; b.mem.fz = f.z; } if ((b.mem.run ?? 0) > 0) { b.mem.run! -= dt; const d = dist(a.x, a.z, b.mem.fx!, b.mem.fz!) || 1, z = Math.sin(g.time * 5 + a.id) * 2.4; steer(g, a, a.x + ((a.x - b.mem.fx!) / d) * 5 + ((a.z - b.mem.fz!) / d) * z, a.z + ((a.z - b.mem.fz!) / d) * 5 - ((a.x - b.mem.fx!) / d) * z, k.speed, dt); if (dist(a.x, a.z, b.home.x, b.home.z) > 34) a.gone = true; } else wander(g, a, dt, 0.16); }
function stepNpc(g: Game, a: Actor, dt: number) { const b = brain(a); if (a.act === "talk" || g.story.talkingTo(a)) { halt(a, dt); const p = g.nearestPlayer(a.x, a.z); if (p) a.face = turnTo(a.face, angOf(p.x - a.x, p.z - a.z), 7 * dt); return; } const h = b.home; if (dist(a.x, a.z, h.x, h.z) > 0.7) travel(g, a, h.x, h.z, 2, dt, 0.5); else { halt(a, dt); const p = g.nearestPlayer(a.x, a.z); const want = p && dist(p.x, p.z, a.x, a.z) < 4 ? angOf(p.x - a.x, p.z - a.z) : b.mem.face ?? 0; a.face = turnTo(a.face, want, 4 * dt); } }
