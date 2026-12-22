import { Rng, clamp, dist, fbm, hyp, lerp, segDist, smooth, vnoise } from "../core/math";
import { G as _G, GameMap, HRES, Prop } from "./map";
import type { Game } from "./game";
import type { Heat } from "./heat";
import { Actor, Usable } from "./types";
import { FITS } from "./data";
import { keepSpawns, spawnSquad } from "./ai";
import { heal, playerHurt } from "./player";
import { makeBoss } from "./boss";
void _G;

/**
 * The Hollow: the Guild's first pit, older than Hob, gone back to ice. Every descent is dug afresh.
 * A floor is a string of chambers with sealed side rooms. The last chamber is held; past it are two ways down,
 * and each is chalked with what the old crews left at the end of it.
 */
export type Prize = "iron" | "scrip" | "temper" | "fit" | "coal";
export const PRIZE: Record<Prize, string> = { iron: "bog iron", scrip: "scrip", temper: "a temper", fit: "a fitting", coal: "seed and meat" };
/** What else is wrong with a floor. Chalked on the way down to it, so nobody is made to; it pays double. */
export type Twist = "" | "dark" | "drip" | "restless" | "choir" | "lung";
export const TWIST: Record<Twist, [string, string]> = { "": ["", ""], dark: ["No lamps", "They took the lamps with them. You are the light, so mind how many coals you throw."], drip: ["Loose roof", "The roof is letting go. It is not particular about whom it lands on."], restless: ["They are lying down", "Nobody is standing. That is not the same as nobody being here."], choir: ["It carries", "Every blow rings the whole way down. They will all come."], lung: ["It breathes", "The pit draws breath, and then lets it out. Be beside something warm when it does."] };
interface Room { x: number; z: number; r: number; kind: "start" | "hall" | "lake" | "last" | "side" | "camp" }
export interface Box { x: number; z: number; r: number; open: boolean; prize: Prize; n: number }
export interface Plug { x: number; z: number; r: number; hp: number; gone: number; p: Prop }
export interface Floor { map: GameMap; rooms: Room[]; boxes: Box[]; plugs: Plug[]; doors: { x: number; z: number; prize: Prize; twist: Twist }[]; twist: Twist; lamps: { x: number; z: number; y: number; r: number; c: [number, number, number] }[]; name: string; seed: number; camp: boolean; keeper: boolean }

const NAMES = ["The Adit", "Long Gallery", "The Drip", "The Choirloft", "Lamp's End", "Grandmother's Stair", "The Cold Room", "Two Brothers", "The Listening Face", "Bread and Salt", "The Wet Mile", "No. 9", "The Quiet", "Where They Stopped", "Old Shift", "The Lung"];
const NOTES = ["Chalked on the wall: all accounted for.", "Someone has left one glove.", "The draught comes from below, and it is regular.", "A tally of days. It stops in the middle of one.", "The ice here has boots in it.", "Somebody has carved a very good dog.", "Lids up. Mind the third step.", "The timbers are Guild cut. The scratches are not."];
/** Crews that hold the dark, with what each costs the budget. */
const CREWS: [string, number, number][] = [["hollow*2", 2, 0], ["nipper*4", 2, 0], ["hollow+picker", 3, 0], ["heron*2", 3, 1], ["hollow*3", 3, 1], ["wolf*3", 4, 2], ["snuffer+hollow*2", 4, 2], ["picker*2+nipper*3", 4, 3], ["warden+hollow*2", 5, 3], ["warden+snuffer", 5, 4], ["wolf*4", 5, 4], ["heron*2+picker*2", 6, 5], ["warden*2+picker", 7, 6], ["snuffer*2+warden+hollow", 8, 7]];
const KEEPERS: [string, string, string][] = [["warden", "The Tally-man", "hollow*2"], ["alpha", "White Tooth", "wolf*2"], ["snuffer", "Candle Aunt", "picker*2"], ["ganger", "The Last Foreman", "hollow*3"]];

export function digFloor(depth: number, seed: number, players: number, twist: Twist = ""): Floor {
  const R = new Rng(seed), S = 96, m = new GameMap("hollow", S, seed), n = m.hn; m.indoor = true; m.ambientCold = 0.5;
  const camp = depth % 4 === 3, keeper = depth % 4 === 0, rooms: Room[] = [], links: [number, number, number, number, number][] = [];
  // Chambers wander up the page, so the way on is mostly away from the camera.
  const count = camp ? 2 : keeper ? 3 : 4 + Math.min(2, depth >> 2); let x = S / 2 + R.range(-10, 10), z = S - 15, dir = R.chance(0.5) ? 1 : -1; rooms.push({ x, z, r: 4.6, kind: "start" });
  for (let i = 1; i < count; i++) {
    const last = i === count - 1, r = last ? (keeper ? 10 : 7.6) : R.range(5.4, 7.6), step = rooms[i - 1]!.r + r + R.range(2.5, 5), a = R.range(0.25, 1.15); if (R.chance(0.65)) dir = -dir; let nx = x + Math.sin(a) * step * dir; if (nx < 14 || nx > S - 14) { dir = -dir; nx = x + Math.sin(a) * step * dir; }
    const nz = Math.max(16, z - Math.cos(a) * step); links.push([x, z, nx, nz, R.range(1.7, 2.4)]); x = clamp(nx, 13, S - 13); z = nz; rooms.push({ x, z, r, kind: last ? "last" : camp ? "camp" : R.chance(0.32) ? "lake" : "hall" });
  }
  if (camp) rooms[rooms.length - 1]!.kind = "camp";
  // Side rooms, sealed with ice.
  const sides: { room: Room; px: number; pz: number }[] = []; for (let t = 0; t < 40 && sides.length < (camp ? 0 : 1 + (depth > 2 ? 1 : 0)); t++) { const o = rooms[R.int(1, Math.max(1, rooms.length - 2))]!, a = (R.chance(0.5) ? 1 : -1) * R.range(1.0, 2.2), r = R.range(3, 3.8), d = o.r + r + 3.2, sx = o.x + Math.sin(a) * d, sz = o.z + Math.cos(a) * d; if (sx < 8 || sz < 8 || sx > S - 8 || sz > S - 8 || rooms.some((q) => q !== o && hyp(q.x - sx, q.z - sz) < q.r + r + 3) || links.some((l) => segDist(sx, sz, l[0], l[1], l[2], l[3]).d < r + l[4] + 2)) continue; const room: Room = { x: sx, z: sz, r, kind: "side" }; rooms.push(room); links.push([o.x, o.z, sx, sz, 1.35]); sides.push({ room, px: o.x + Math.sin(a) * (o.r + 1.5), pz: o.z + Math.cos(a) * (o.r + 1.5) }); }
  const sdf = (px: number, pz: number) => { let d = 1e9; for (const r of rooms) d = Math.min(d, hyp((px - r.x) / 1.12, pz - r.z) - r.r); const w = fbm(px / 5, pz / 5, seed & 1023, 2) - 0.5; d += w * 2.6; for (const l of links) d = Math.min(d, segDist(px, pz, l[0], l[1], l[2], l[3]).d - l[4] + w * 0.7); return d; };
  const D = new Float32Array(n * n);
  for (let zi = 0; zi < n; zi++) for (let xi = 0; xi < n; xi++) {
    const X = xi / HRES, Z = zi / HRES, i = zi * n + xi, d = (D[i] = sdf(X, Z)); let h = 0.7 + (vnoise(X / 4, Z / 4, 3) - 0.5) * 0.3;
    for (const r of rooms) if (r.kind === "lake") { const q = hyp(X - r.x, Z - r.z) + (vnoise(X / 2.6, Z / 2.6, 9) - 0.5) * 2; h = lerp(h, -0.95, smooth(r.r * 0.88, r.r * 0.3, q)); } if (h > -0.3 && h < 0.12) h = h > -0.05 ? 0.14 : -0.3;
    const wall = 3.1 + (fbm(X / 3, Z / 3, 17, 2) - 0.5) * 1.6; m.hgt[i] = lerp(h, wall, smooth(0.1, 1.1, d)); const s = i * 4; m.splat[s] = smooth(1.6, 0.2, segNear(links, X, Z)) * 150; m.splat[s + 1] = smooth(-0.6, 0.3, d) * 255; m.splat[s + 2] = 60 + vnoise(X / 3, Z / 3, 5) * 90; m.splat[s + 3] = 0;
  }
  // Rock on the near side leans back, or it would hide the floor behind it.
  for (let xi = 0; xi < n; xi++) for (let zi = 1; zi < n; zi++) { const i = zi * n + xi; if (D[i]! > 0) { const cap = Math.max(0.7, m.hgt[i - n]!) + 0.5 / HRES; if (m.hgt[i]! > cap) m.hgt[i] = cap; } }
  m.finish(); for (let i = 0; i < n * n; i++) if (D[i]! > 0.35) m.block[i] = 1;
  const st = rooms[0]!, last = rooms.filter((r) => r.kind === "last" || r.kind === "camp").pop()!; m.start = { x: st.x, z: st.z + 0.8 }; m.pois.push({ id: "up", name: "Up", x: st.x - 1.8, z: st.z - st.r * 0.72, r: 2 });
  const F: Floor = { map: m, rooms, boxes: [], plugs: [], doors: [], lamps: [], twist, name: NAMES[(depth * 7 + 4) % NAMES.length]!, seed, camp, keeper };
  // Two ways down, in the far wall.
  const bag = R.shuffle<Prize>(["iron", "scrip", "temper", "fit", "coal", "iron"]); const two = R.chance(0.8) || camp; for (let i = 0; i < (two ? 2 : 1); i++) { const a = two ? (i ? 0.62 : -0.62) : 0; let q = last.r; const X = (t: number) => last.x + Math.sin(a) * t * 1.12, Z = (t: number) => last.z - Math.cos(a) * t; while (q > 2 && !m.walkable(X(q), Z(q), 0.9)) q -= 0.25; F.doors.push({ x: X(q), z: Z(q), prize: bag.find((b) => !F.doors.some((e) => e.prize === b))!, twist: "" }); m.pois.push({ id: "exit", name: "Down", x: X(q), z: Z(q), r: 2 }); }
  for (const s of sides) { const p = m.add({ t: "iceplug", x: s.px, z: s.pz, r: Math.atan2(s.room.x - s.px, s.room.z - s.pz), cr: 1.5, id: "plug" }); F.plugs.push({ x: s.px, z: s.pz, r: 1.5, hp: 5, gone: 0, p }); F.boxes.push({ x: s.room.x, z: s.room.z, r: R.range(-0.5, 0.5), open: false, prize: R.pick(["iron", "scrip", "fit", "coal"] as Prize[]), n: 1 + (depth >> 2) }); }
  if (camp) { const h = { id: "camp", name: "Crew Hearth", x: last.x, z: last.z + 0.6, r: 8, lit: false }; m.hearths.push(h); m.add({ t: "hearth", x: h.x, z: h.z, r: 0.7, cr: 0.75, id: "camp", low: true }); }
  // Dressing: spikes against walls, crystal light, what the crews left.
  const clearOf = (px: number, pz: number, d: number) => { for (const p of m.near(px, pz)) if (m.inside(p, px, pz, d)) return false; return F.doors.every((q) => dist(q.x, q.z, px, pz) > 2.6) && dist(px, pz, m.start.x, m.start.z) > 2.4 && dist(px, pz, m.pois[0]!.x, m.pois[0]!.z) > 2 && links.every((l) => segDist(px, pz, l[0], l[1], l[2], l[3]).d > 1.5); };
  for (let k = 0; k < 900; k++) { const px = R.range(4, S - 4), pz = R.range(4, S - 4), d = D[Math.round(pz * HRES) * n + Math.round(px * HRES)]!; if (d > -0.4 || d < -9 || m.bed(px, pz) < 0.1) continue; const edge = d > -1.9; if (R.next() > (edge ? 0.6 : 0.1) || !clearOf(px, pz, edge ? 0.7 : 1.3)) continue; const q = R.next(); if (q < 0.42) m.add({ t: "stalag", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.7, 1.35), cr: 0.4 }); else if (q < 0.6) { const s = R.range(0.7, 1.3); m.add({ t: "crystal", x: px, z: pz, r: R.range(0, 6.28), s, cr: 0.4 }); if (F.lamps.length < 26 && F.lamps.every((l) => dist(l.x, l.z, px, pz) > 5)) F.lamps.push({ x: px, z: pz, y: 1, r: 4.5 + s * 1.5, c: R.chance(0.75) ? [0.18, 0.5, 0.78] : [0.45, 0.26, 0.75] }); } else if (q < 0.75) m.add({ t: "rocks", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.7, 1.3) }); else if (q < 0.84) m.add({ t: "boulder", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.6, 1.1), cr: 0.62 }); else if (q < 0.93) { m.add({ t: "glowcaps", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.8, 1.4) }); if (F.lamps.length < 26 && F.lamps.every((l) => dist(l.x, l.z, px, pz) > 4)) F.lamps.push({ x: px, z: pz, y: 0.5, r: 3.4, c: [0.2, 0.55, 0.38] }); } else m.add({ t: R.pick(["crates", "barrels", "sled", "orepile"]), x: px, z: pz, r: R.range(0, 6.28), cr: 0.7, low: true }); }
  if ((depth + 1) % 4 !== 3) F.doors.forEach((d, i) => { if (R.chance(i ? 0.6 : 0.3)) d.twist = R.pick((["dark", "drip", "restless", "choir", "lung"] as Twist[]).filter((q) => q !== twist && !F.doors.some((e) => e.twist === q))); });
  if (twist === "dark") F.lamps = []; void players; return F;
}
const segNear = (L: [number, number, number, number, number][], x: number, z: number) => { let d = 1e9; for (const l of L) d = Math.min(d, segDist(x, z, l[0], l[1], l[2], l[3]).d); return d; };

export class Hollow {
  floor: Floor | null = null; depth = 0; prize: Prize = "iron"; private vale: { map: GameMap; heat: Heat } | null = null; private go: { t: number; f: () => void } | null = null; private guard = 0; done = false; keeper: Actor | null = null; private bias = 0;
  constructor(private g: Game) {}
  get moving() { return !!this.go; }
  /** Screens go dark first, then the ground changes. */
  private later(f: () => void) { if (this.go) return; this.go = { t: 0.42, f }; this.g.ev("dark", 0, 0); for (const p of this.g.players) p.inv = 2; }
  enter() { this.later(() => { const g = this.g; this.vale = { map: g.map, heat: g.heat }; g.story.litVale = g.map.hearths.filter((h) => h.lit).map((h) => h.id); g.story.thawVale = g.heat.thaw; this.bias = g.levelBias; const t = g.tier; keepSpawns(g); this.depth = 0; g.levelBias = Math.min(4, t); this.load(["iron", "scrip", "fit"][Math.floor(g.rng.next() * 3)] as Prize); }); }
  deeper(i: number) { const d = this.floor?.doors[i]; this.later(() => this.load(d?.prize ?? "iron", d?.twist)); }
  leave(now = false) { const f = () => this.surface(); if (now) f(); else this.later(f); }
  private beat = 0; private told = false; /** Counts down to the pit letting its breath go. */ breath = 0;
  private load(prize: Prize, twist: Twist = "") {
    const g = this.g; this.depth++; g.levelBias += this.depth > 1 ? 1.1 : 0; this.prize = prize; const F = (this.floor = digFloor(this.depth, (g.rng.next() * 1e9) | 0, g.players.length, twist)); this.beat = twist === "lung" ? 9 : 4; this.breath = 0; this.told = false; this.done = F.camp; this.keeper = null; const dog = g.story.dog; for (const q of g.squads) for (const m of q.members) m.gone = true; g.useMap(F.map); g.heat.cold = 0.5; g.heat.reset(); if (dog && !dog.gone) { g.actors.push(dog); g.byId.set(dog.id, dog); }
    g.players.forEach((p, k) => { const q = g.solid(F.map.start.x + (k % 2 ? 1 : -1) * (k ? 0.9 : 0), F.map.start.z + (k > 1 ? 1 : 0)); p.x = p.pl!.safeX = q.x; p.z = p.pl!.safeZ = q.z; p.y = g.map.height(q.x, q.z); p.vx = p.vz = p.kx = p.kz = 0; }); if (dog) { dog.x = F.map.start.x - 1.2; dog.z = F.map.start.z + 0.8; dog.y = g.map.height(dog.x, dog.z); }
    const D = this.depth, pool = CREWS.filter((c) => c[2] <= D); let left = 3 + D * 1.5 + (g.players.length - 1) * 2; const halls = F.rooms.filter((r) => r.kind === "hall" || r.kind === "lake");
    for (const r of halls) { const c = g.rng.pick(pool.filter((q) => q[1] <= Math.max(2, left * 0.7))); left -= c[1] * 0.5; this.crew(c[0], r, 0); if (left > 7 && g.rng.chance(0.4)) this.crew(g.rng.pick(pool.filter((q) => q[1] <= 3))[0], r, 0); }
    if (!F.camp) { const r = F.rooms.find((q) => q.kind === "last")!; if (F.keeper) { const [k, name, crew] = KEEPERS[(D / 4 - 1) % KEEPERS.length]!; this.crew(crew, r, 1); const a = g.spawn(k, r.x, r.z - 2, { lvl: g.tier + 2, name, scale: 1.55 }); a.max *= k === "alpha" ? 2 : 4.2; a.hp = a.max; a.pmax *= 1.8; a.poise = a.pmax; a.rime = 60; const q = g.squads[g.squads.length - 1]!; a.squad = q; q.members.push(a); this.keeper = a; } else { const fit = pool.filter((q) => q[1] >= Math.min(5, 1.5 + D * 0.7)); this.crew(g.rng.pick(fit.length ? fit : pool)[0], r, 1); if (D > 2) this.crew(g.rng.pick(pool.filter((q) => q[1] < 4))[0], r, 1); } }
    this.guard = g.squads.filter((q) => q.id === "guard").reduce((s, q) => s + q.members.length, 0);
    if (twist === "restless") for (const q of g.squads) for (const m of q.members) if ((m.kind === "hollow" || m.kind === "picker" || m.kind === "snuffer") && m !== this.keeper) { g.setAct(m, "buried", 1e9); m.y = g.map.height(m.x, m.z); }
    const fl = g.flags; fl.deepest = Math.max(fl.deepest ?? 0, D); g.ev("map", 0, 0); g.ev("place", F.map.start.x, F.map.start.z, { s: `${F.name}|${D === 1 ? "The Guild's first pit. The first down." : `${ORD[D] ?? D + "th"} down. ${twist ? TWIST[twist][1] : NOTES[(D * 3 + F.rooms.length) % NOTES.length]}`}` }); g.ev("save", 0, 0);
  }
  private crew(kind: string, r: Room, guard: number) { spawnSquad(this.g, { kind, x: r.x, z: r.z, n: 1, r: r.r * 0.62, squad: guard ? "guard" : "deep", leash: 60, lvl: 0 }); }
  private surface() {
    const g = this.g, v = this.vale; if (!v) return; this.floor = null; this.keeper = null; const dog = g.story.dog; g.levelBias = this.bias; g.useMap(v.map, v.heat); this.vale = null; if (dog) { g.actors.push(dog); g.byId.set(dog.id, dog); } g.players.forEach((p, k) => { const q = g.solid(222.6 + k, 37 + (k % 2)); p.x = p.pl!.safeX = q.x; p.z = p.pl!.safeZ = q.z; p.y = g.map.height(q.x, q.z); }); if (dog) { dog.x = 221; dog.z = 38.4; } g.story.begin(); g.story.zoneSeen = { ...g.story.zoneSeen }; g.ev("map", 0, 0); if (this.depth > 1) g.story.toast(`Daylight, or what passes for it. You went ${this.depth} down.`); this.depth = 0; g.ev("save", 0, 0);
  }
  step(dt: number) {
    const g = this.g; if (this.go && (this.go.t -= dt) <= 0) { const f = this.go.f; this.go = null; f(); return; } const F = this.floor; if (!F) return;
    for (const q of F.plugs) if (!q.gone && (g.heat.at(q.x, q.z) > 0.14 || g.heat.at(q.x + 0.9, q.z) > 0.24 || g.heat.at(q.x - 0.9, q.z) > 0.24 || g.heat.at(q.x, q.z + 0.9) > 0.24)) { q.hp -= dt * 3.2; if (q.hp <= 0) this.unplug(q, "melt"); }
    if (F.twist && !g.client) this.twisted(F.twist, dt);
    if (!this.done) { const n = g.squads.filter((q) => q.id === "guard").reduce((s, q) => s + q.members.filter((m) => !m.dead && m.act !== "rest").length, 0); if (this.guard && n === 0) { this.done = true; const r = F.rooms.find((q) => q.kind === "last")!; this.pay(this.prize, r.x, r.z, true); if (F.twist) this.pay(this.prize === "temper" ? "iron" : this.prize, r.x, r.z, true); if (F.keeper) { this.pay("temper", r.x, r.z, false); g.flags.keepers = (g.flags.keepers ?? 0) + 1; } g.ev("opened", F.doors[0]!.x, F.doors[0]!.z); } }
  }
  private twisted(w: Twist, dt: number) {
    const g = this.g, L = g.livePlayers(); if (!L.length) return; this.beat -= dt;
    if (w === "drip" && this.beat <= 0 && !g.story.dlg) { this.beat = g.rng.range(0.55, 1.3) / (1 + 0.25 * (L.length - 1)); const p = g.rng.pick(L), o = g.rng.chance(0.4) ? g.near(p.x, p.z, 7, (q) => g.hostile(p, q))[0] ?? p : p, x = o.x + o.vx * 0.55 + g.rng.range(-1.1, 1.1), z = o.z + o.vz * 0.55 + g.rng.range(-1.1, 1.1); if (g.map.walkable(x, z, 0.2)) g.zone("icicle", x, z, 1.25, 1.25, null, 1.05); }
    if (w === "choir" && this.beat <= 0) { this.beat = 0.8; if (g.squads.some((q) => q.state === "fight" && q.members.some((m) => !m.dead))) for (const q of g.squads) if ((q.id === "deep" || q.id === "guard") && q.state !== "fight" && q.state !== "flee") { const p = g.nearestPlayer(q.members[0]?.x ?? 0, q.members[0]?.z ?? 0); if (p && q.members.some((m) => !m.dead)) { if (q.state === "calm") g.ev("alert", q.members[0]!.x, q.members[0]!.z, { id: q.members[0]!.id, s: q.members[0]!.kind }); q.state = "search"; q.t = 0; q.last = { x: p.x, z: p.z, t: g.time }; } } }
    if (w === "lung") { if (this.breath > 0) { this.breath -= dt; if (this.breath <= 0) { this.beat = g.rng.range(13, 18); g.ev("lungout", L[0]!.x, L[0]!.z); for (const p of L) { if (g.heat.at(p.x, p.z) > 0.2 || p.act === "stoke" || p.act === "warm" || p.pl!.buffs.veil! > 0) continue; playerHurt(g, p, { dmg: 14 + this.depth, dx: 0, dz: 0.4, el: "frost", chill: 60, unblock: true, soft: true }); } for (const a of g.actors) if (!a.pl && !a.dead && g.kind(a)?.cold && g.heat.at(a.x, a.z) < 0.2) a.rime = Math.max(a.rime, 26); } } else if (this.beat <= 0 && !g.story.dlg) { this.breath = 2.7; g.ev("lungin", L[0]!.x, L[0]!.z); if (!this.told) { this.told = true; g.story.toast("It is breathing in. Throw a coal down and stand by it."); } } }
  }
  private unplug(q: Plug, how: string) { q.gone = 1; this.g.map.removeCollider(q.p); this.g.ev(how === "melt" ? "plugmelt" : "shatter", q.x, q.z, { p: 1, a: 0, s: "ice" }); this.g.ev("unplug", q.x, q.z, { q: this.g.map.props.indexOf(q.p) }); }
  strike(x: number, z: number, r: number) { for (const q of this.floor?.plugs ?? []) if (!q.gone && dist(x, z, q.x, q.z) < q.r + r * 0.5 + 0.4) { q.hp -= 1; this.g.ev("clang", q.x, q.z, { a: 0 }); if (q.hp <= 0) this.unplug(q, "break"); } }
  /** A guest's copy of wherever the host is. */
  mirror(h: { d: number; s: number; w?: Twist; done: boolean; o: number[]; g: number[] } | null) {
    const g = this.g; if (!h) { if (this.floor && this.vale) { this.floor = null; g.useMap(this.vale.map, this.vale.heat); this.vale = null; g.ev("map", 0, 0); } this.depth = 0; return; }
    if (!this.floor || this.floor.seed !== h.s) { this.vale ??= { map: g.map, heat: g.heat }; this.floor = digFloor(h.d, h.s, 1, h.w ?? ""); this.depth = h.d; g.useMap(this.floor.map); g.heat.cold = 0.5; g.heat.reset(); g.ev("map", 0, 0); }
    this.done = h.done; h.o.forEach((v, i) => (this.floor!.boxes[i]!.open = !!v)); h.g.forEach((v, i) => { const q = this.floor!.plugs[i]!; if (v && !q.gone) this.unplug(q, "break"); });
  }
  /** What the old crews left behind. */
  private pay(p: Prize, x: number, z: number, big: boolean, n = 1) {
    const g = this.g, st = g.story, D = this.depth; if (p === "iron") for (let i = 0; i < (big ? 2 : 1) + (D >> 2) * n; i++) g.drop("bogiron", x, z); else if (p === "scrip") g.drop("scrip", x, z, (big ? 5 : 3) + D); else if (p === "coal") { g.drop("meat", x, z, 2); g.flags.seeds = (g.flags.seeds ?? 0) + 2; st.toast("Seed in a sealed tin. It might still take."); } else if (p === "fit") { const own = new Set(g.players[0]!.pl!.fits.concat(g.players[0]!.pl!.fitBag)), L = Object.keys(FITS).filter((f) => !own.has(f) && !FITS[f]!.own); if (L.length) st.giveFit(g.rng.pick(L), x, z); else g.drop("scrip", x, z, 8); } else { for (const q of g.players) if (!q.pl!.pick) st.offer(q); if (!g.players.some((q) => q.pl!.pick)) g.drop("bogiron", x, z, 3); }
    for (let i = 0; i < 3; i++) g.drop("coal", x, z); for (const q of g.livePlayers()) heal(g, q, big ? 25 : 0); g.ev("treasure", x, z);
  }
  usable(p: Actor, at: (id: string, kind: string, label: string, x: number, z: number, r: number, y?: number, bias?: number) => void) {
    const F = this.floor!; if (this.go) return; F.doors.forEach((d, i) => { if (this.done) at("exit:" + i, "exit", `Go down: ${PRIZE[d.prize]}${d.twist ? `, doubled. ${TWIST[d.twist][0]}` : ""}`, d.x, d.z, 2.2, 1.8); }); const u = F.map.pois[0]!; at("up", "up", "Climb back up to daylight", u.x, u.z, 1.9, 1.8); F.boxes.forEach((b, i) => { if (!b.open) at("box:" + i, "box", "Open the strongbox", b.x, b.z, 1.7, 1); }); void p;
  }
  open(i: number) { const b = this.floor?.boxes[i]; if (!b || b.open) return; b.open = true; this.pay(b.prize, b.x, b.z + 0.8, false, b.n); this.g.ev("box", b.x, b.z); }
  hint() { const F = this.floor!; return this.done ? "The way down is open. Read the chalk and choose." : F.keeper ? "Something keeps this one. Put it to rest." : "Clear the far chamber. The way down is behind it."; }
  target() { const F = this.floor!; return this.done ? F.doors[0]! : F.rooms.find((r) => r.kind === "last") ?? F.doors[0]!; }
}
const ORD = ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];
void ({} as Usable); void makeBoss;
