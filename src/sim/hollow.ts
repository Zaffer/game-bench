import { Rng, angOf, clamp, dist, fbm, hyp, lerp, segDist, smooth, vnoise } from "../core/math";
import { G as _G, GameMap, HRES, Prop } from "./map";
import type { Game } from "./game";
import type { Heat } from "./heat";
import { Actor, Team, Usable } from "./types";
import { FITS } from "./data";
import { keepSpawns, spawnSquad } from "./ai";
import { heal, playerHurt, recalc } from "./player";
import { makeBoss } from "./boss";
import type { Node } from "./text";
import { weather } from "./winter";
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
export interface Floor { map: GameMap; rooms: Room[]; boxes: Box[]; plugs: Plug[]; doors: { x: number; z: number; prize: Prize; twist: Twist }[]; twist: Twist; /** What it is made of. */ made: number; lamps: { x: number; z: number; y: number; r: number; c: [number, number, number] }[]; name: string; seed: number; camp: boolean; keeper: boolean }

const NAMES = ["The Adit", "Long Gallery", "The Drip", "The Choirloft", "Lamp's End", "Grandmother's Stair", "The Cold Room", "Two Brothers", "The Listening Face", "Bread and Salt", "The Wet Mile", "No. 9", "The Quiet", "Where They Stopped", "Old Shift", "The Lung"];
/** What a floor is made of, by its name: 0 ice, 1 crystal, 2 things that grow, 3 the crews' own workings, 4 water. */
const MADE = [3, 3, 4, 1, 3, 1, 0, 1, 0, 2, 4, 3, 2, 0, 3, 2];
/** How the dressing falls out on each: spikes, crystal, rubble, boulders, caps, and what the crews left. */
const DRESS = [[0.62, 0.74, 0.86, 0.94, 0.96], [0.12, 0.72, 0.84, 0.93, 0.97], [0.12, 0.2, 0.34, 0.44, 0.95], [0.08, 0.13, 0.33, 0.42, 0.46], [0.34, 0.5, 0.68, 0.8, 0.95]];
const NOTES = ["Chalked on the wall: all accounted for.", "Someone has left one glove.", "The draught comes from below, and it is regular.", "A tally of days. It stops in the middle of one.", "The ice here has boots in it.", "Somebody has carved a very good dog.", "Lids up. Mind the third step.", "The timbers are Guild cut. The scratches are not."];
/** Crews that hold the dark, with what each costs the budget. */
const CREWS: [string, number, number][] = [["hollow*2", 2, 0], ["nipper*4", 2, 0], ["hollow+picker", 3, 0], ["heron*2", 3, 1], ["hollow*3", 3, 1], ["wolf*3", 4, 2], ["snuffer+hollow*2", 4, 2], ["picker*2+nipper*3", 4, 3], ["warden+hollow*2", 5, 3], ["warden+snuffer", 5, 4], ["wolf*4", 5, 4], ["heron*2+picker*2", 6, 5], ["warden*2+picker", 7, 6], ["snuffer*2+warden+hollow", 8, 7]];
const KEEPERS: [string, string, string][] = [["warden", "The Tally-man", "hollow*2"], ["alpha", "White Tooth", "wolf*2"], ["snuffer", "Candle Aunt", "picker*2"], ["ganger", "The Last Foreman", "hollow*3"]];

export function digFloor(depth: number, seed: number, players: number, twist: Twist = ""): Floor {
  const R = new Rng(seed), S = 96, m = new GameMap("hollow", S, seed), n = m.hn; m.indoor = true; m.ambientCold = 0.5;
  const camp = depth % 4 === 3, keeper = depth % 4 === 0, rooms: Room[] = [], links: [number, number, number, number, number][] = [];
  // Chambers wander up the page, so the way on is mostly away from the camera.
  const made = MADE[seed % NAMES.length]!, dress = DRESS[made]!; const count = camp ? 2 : keeper ? 3 : 4 + Math.min(2, depth >> 2); let x = S / 2 + R.range(-10, 10), z = S - 15, dir = R.chance(0.5) ? 1 : -1; rooms.push({ x, z, r: 4.6, kind: "start" });
  for (let i = 1; i < count; i++) {
    const last = i === count - 1, r = last ? (keeper ? 10 : 7.6) : R.range(5.4, 7.6), step = rooms[i - 1]!.r + r + R.range(2.5, 5), a = R.range(0.25, 1.15); if (R.chance(0.65)) dir = -dir; let nx = x + Math.sin(a) * step * dir; if (nx < 14 || nx > S - 14) { dir = -dir; nx = x + Math.sin(a) * step * dir; }
    const nz = Math.max(16, z - Math.cos(a) * step); links.push([x, z, nx, nz, R.range(1.7, 2.4)]); x = clamp(nx, 13, S - 13); z = nz; rooms.push({ x, z, r, kind: last ? "last" : camp ? "camp" : R.chance([0.4, 0.2, 0.2, 0.06, 0.8][made]!) ? "lake" : "hall" });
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
  const F: Floor = { map: m, rooms, boxes: [], plugs: [], doors: [], lamps: [], twist, made, name: NAMES[seed % NAMES.length]!, seed, camp, keeper };
  // Two ways down, in the far wall.
  const bag = R.shuffle<Prize>(["iron", "scrip", "temper", "fit", "coal", "iron"]); const two = R.chance(0.8) || camp; for (let i = 0; i < (two ? 2 : 1); i++) { const a = two ? (i ? 0.62 : -0.62) : 0; let q = last.r; const X = (t: number) => last.x + Math.sin(a) * t * 1.12, Z = (t: number) => last.z - Math.cos(a) * t; while (q > 2 && !m.walkable(X(q), Z(q), 0.9)) q -= 0.25; F.doors.push({ x: X(q), z: Z(q), prize: bag.find((b) => !F.doors.some((e) => e.prize === b))!, twist: "" }); m.pois.push({ id: "exit", name: "Down", x: X(q), z: Z(q), r: 2 }); }
  for (const s of sides) { const p = m.add({ t: "iceplug", x: s.px, z: s.pz, r: Math.atan2(s.room.x - s.px, s.room.z - s.pz), cr: 1.5, id: "plug" }); F.plugs.push({ x: s.px, z: s.pz, r: 1.5, hp: 5, gone: 0, p }); F.boxes.push({ x: s.room.x, z: s.room.z, r: R.range(-0.5, 0.5), open: false, prize: R.pick(["iron", "scrip", "fit", "coal"] as Prize[]), n: 1 + (depth >> 2) }); }
  if (camp) { const h = { id: "camp", name: "Crew Hearth", x: last.x, z: last.z + 0.6, r: 8, lit: false }; m.hearths.push(h); m.add({ t: "hearth", x: h.x, z: h.z, r: 0.7, cr: 0.75, id: "camp", low: true }); }
  // Dressing: spikes against walls, crystal light, what the crews left.
  const clearOf = (px: number, pz: number, d: number) => { for (const p of m.near(px, pz)) if (m.inside(p, px, pz, d)) return false; return F.doors.every((q) => dist(q.x, q.z, px, pz) > 2.6) && dist(px, pz, m.start.x, m.start.z) > 2.4 && dist(px, pz, m.pois[0]!.x, m.pois[0]!.z) > 2 && links.every((l) => segDist(px, pz, l[0], l[1], l[2], l[3]).d > 1.5); };
  for (let k = 0; k < 1500; k++) { const px = R.range(4, S - 4), pz = R.range(4, S - 4), d = D[Math.round(pz * HRES) * n + Math.round(px * HRES)]!; if (d > -0.4 || d < -9 || m.bed(px, pz) < 0.1) continue; const edge = d > -1.9; if (R.next() > (edge ? 0.7 : 0.08) || !clearOf(px, pz, edge ? 0.7 : 1.3)) continue; const q = R.next(); if (q < dress[0]!) m.add({ t: "stalag", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.7, 1.35), cr: 0.4 }); else if (q < dress[1]!) { const s = R.range(0.7, 1.3); m.add({ t: "crystal", x: px, z: pz, r: R.range(0, 6.28), s, cr: 0.4 }); if (F.lamps.length < 26 && F.lamps.every((l) => dist(l.x, l.z, px, pz) > 5)) F.lamps.push({ x: px, z: pz, y: 1, r: 4.5 + s * 1.5, c: R.chance(made === 1 ? 0.3 : 0.85) ? [0.2, 0.54, 0.84] : [0.55, 0.3, 0.9] }); } else if (q < dress[2]!) m.add({ t: "rocks", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.7, 1.3) }); else if (q < dress[3]!) m.add({ t: "boulder", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.6, 1.1), cr: 0.62 }); else if (q < dress[4]!) { m.add({ t: "glowcaps", x: px, z: pz, r: R.range(0, 6.28), s: R.range(0.8, 1.4) }); if (F.lamps.length < 26 && F.lamps.every((l) => dist(l.x, l.z, px, pz) > 4)) F.lamps.push({ x: px, z: pz, y: 0.5, r: made === 2 ? 4.6 : 3.4, c: made === 2 ? [0.3, 0.72, 0.36] : [0.2, 0.55, 0.38] }); } else if (made === 3 && !twist.startsWith("dark") && edge && R.chance(0.42) && F.lamps.length < 26 && F.lamps.every((l) => dist(l.x, l.z, px, pz) > 6.5)) { /* somebody still trims these */ m.add({ t: "lamppost", x: px, z: pz, r: R.range(-0.6, 0.6), cr: 0.25 }); F.lamps.push({ x: px, z: pz, y: 2, r: 6.4, c: [0.3, 0.15, 0.05] }); } else m.add({ t: R.pick(["crates", "barrels", "sled", "orepile"]), x: px, z: pz, r: R.range(0, 6.28), cr: 0.7, low: true }); }
  if ((depth + 1) % 4 !== 3) F.doors.forEach((d, i) => { if (R.chance(i ? 0.6 : 0.3)) d.twist = R.pick((["dark", "drip", "restless", "choir", "lung"] as Twist[]).filter((q) => q !== twist && !F.doors.some((e) => e.twist === q))); });
  if (twist === "dark") F.lamps = []; void players; return F;
}
const segNear = (L: [number, number, number, number, number][], x: number, z: number) => { let d = 1e9; for (const l of L) d = Math.min(d, segDist(x, z, l[0], l[1], l[2], l[3]).d); return d; };

/** What the big ones do when they are losing. Each has one trick, and does it twice. */
export function chiefCall(g: Game, a: Actor, add: (k: string, x: number, z: number) => Actor) {
  const round = (n: number, r: number, f: (x: number, z: number) => void) => { for (let i = 0; i < n; i++) { const t = (i / n) * 6.28 + a.id, q = g.solid(a.x + Math.sin(t) * r, a.z + Math.cos(t) * r); f(q.x, q.z); } }, more = g.players.length - 1; g.ev("roar", a.x, a.z, { id: a.id });
  if (a.name === "The Tally-man") { g.bark(a, "Answer your names.", 2.6); round(3 + more, 3.4, (x, z) => { const m = add("hollow", x, z); g.setAct(m, "buried", 1e9); m.y = g.map.height(x, z); m.ai!.mem.roll = g.time + g.rng.range(0.5, 1.3); }); }
  else if (a.name === "White Tooth") { g.ev("howlfar", a.x, a.z); round(2 + more, 5, (x, z) => add("wolf", x, z)); a.ai && (a.ai.mem.haste = g.time + 6); }
  else if (a.name === "Candle Aunt") { g.bark(a, "Bedtime.", 2.4); for (const p of g.livePlayers()) if (dist(p.x, p.z, a.x, a.z) < 12) { const n = Math.min(2, p.pl!.coals); p.pl!.coals -= n; if (n) g.ev("fizzle", p.x, p.z, { id: p.id }); } for (const q of g.projs) if (q.rest && (q.kind === "coal" || q.kind === "ember")) { q.t = 1e9; g.ev("fizzle", q.x, q.z); } g.story.hollow.snuff = 9; const n = g.story.night.on; if (n) for (const q of n.posts) if (q.s === 1) { q.s = 0; g.ev("fizzle", q.x, q.z); } }
  else { g.bark(a, "Mind your heads.", 2.4); g.story.hollow.roof = 7; }
}
export class Hollow {
  /** Tempers the pit has given each of them on this way down. They are not theirs until they carry one out. */
  run = new Map<number, string[]>(); /** Tempers still to be offered. */ owed = new Map<number, number>(); private base = { scrip: 0, bogiron: 0 }; /** How far the rope let them down for nothing. */ private from = 0; /** Seconds of dark, and of falling roof. */ snuff = 0; roof = 0; private called = 0; private order: number[] = []; who = 0;
  /** What is really theirs, whatever they are carrying at the moment. */
  owns(p: Actor) { const L = (this.run.get(p.id) ?? []).slice(); return p.pl!.tempers.slice().reverse().filter((t) => { const i = L.indexOf(t); if (i < 0) return true; L.splice(i, 1); return false; }).reverse(); }
  picked(p: Actor, id: string) { if (this.g.mapId !== "hollow") return; const L = this.run.get(p.id) ?? []; L.push(id); this.run.set(p.id, L); this.g.story.toast2("pitgift", "What the pit gives you stays in the pit. Climb out on your own feet, and one of them comes with you."); }
  /** Takes back what was lent. Climbing out, they may each keep one. */
  private settle(alive: boolean) {
    const g = this.g, st = g.story; let any = false; for (const p of g.players) { const L = this.run.get(p.id) ?? []; p.pl!.pick = undefined; if (!L.length) continue; any = true; for (const id of L) { const i = p.pl!.tempers.lastIndexOf(id); if (i >= 0) p.pl!.tempers.splice(i, 1); } recalc(p); p.hp = Math.min(p.hp, p.max); if (alive && this.depth > this.from) { p.pl!.pick = g.rng.shuffle([...new Set(L)]).slice(0, 3); p.pl!.pickWhy = "up"; g.ev("offer", p.x, p.z, { id: p.id }); } }
    if (alive && any && this.depth <= this.from) st.toast("What the rope lent you goes back down the rope. Beat a floor of your own, and one is yours to keep."); if (!alive) { let lost = 0; for (const k of ["scrip", "bogiron"] as const) { const n = Math.floor(Math.max(0, st.has(k) - this.base[k]) / 2); if (n) { st.give(k, -n); lost += n; } } if (any || lost) st.toast(`${any ? "What the pit gave you, it has taken back" : "You left some of it down there"}${lost ? `, and half of what you had picked up` : ""}.`); } this.run.clear(); this.owed.clear();
  }

  floor: Floor | null = null; depth = 0; prize: Prize = "iron"; private vale: { map: GameMap; heat: Heat } | null = null; private go: { t: number; f: () => void } | null = null; private guard = 0; done = false; keeper: Actor | null = null; private bias = 0;
  constructor(private g: Game) {}
  get moving() { return !!this.go; }
  /** Screens go dark first, then the ground changes. */
  private later(f: () => void) { if (this.go) return; this.go = { t: 0.42, f }; this.g.ev("dark", 0, 0); for (const p of this.g.players) p.inv = 2; }
  enter(at = 0) { this.later(() => { const g = this.g; this.run.clear(); this.owed.clear(); this.base = { scrip: g.story.has("scrip"), bogiron: g.story.has("bogiron") }; this.order = g.rng.shuffle(NAMES.map((_, i) => i)); this.who = Math.floor(g.rng.next() * KEEPERS.length); this.vale = { map: g.map, heat: g.heat }; g.story.litVale = g.map.hearths.filter((h) => h.lit).map((h) => h.id); g.story.thawVale = g.heat.thaw; this.bias = g.levelBias; const t = g.tier - g.worst; keepSpawns(g); this.depth = Math.max(0, at - 1); this.from = at; g.levelBias = Math.min(4, t) + clamp((g.players.reduce((s, p) => s + p.pl!.tempers.length, 0) / g.players.length - 2) * 0.4, 0, 2.4) /* the pit is as deep as whoever is in it */ + (at > 1 ? (at - 2) * 1.1 : 0); if (at > 1) for (const p of g.players) this.owed.set(p.id, Math.ceil(at / 2)); this.load(["iron", "scrip", "fit"][Math.floor(g.rng.next() * 3)] as Prize); }); }
  deeper(i: number) { const d = this.floor?.doors[i]; this.later(() => this.load(d?.prize ?? "iron", d?.twist)); }
  private fell = false;
  leave(now = false) { const f = () => this.surface(); if (now) { this.fell = true; f(); } else this.later(f); }
  beat = 0; told = false; /** Counts down to the pit letting its breath go. */ breath = 0;
  private load(prize: Prize, twist: Twist = "") {
    const g = this.g; this.depth++; g.levelBias += this.depth > 1 ? 1.1 : 0; this.prize = prize; const F = (this.floor = digFloor(this.depth, Math.floor(g.rng.next() * 6e7) * NAMES.length + (this.order[this.depth % NAMES.length] ?? 0), g.players.length, twist)); this.called = this.snuff = this.roof = 0; this.beat = twist === "lung" ? 9 : 4; this.breath = 0; this.told = false; this.done = F.camp; this.keeper = null; const dog = g.story.dog; for (const q of g.squads) for (const m of q.members) m.gone = true; g.useMap(F.map); g.heat.cold = 0.5; g.heat.reset(); if (dog && !dog.gone) { g.actors.push(dog); g.byId.set(dog.id, dog); }
    g.players.forEach((p, k) => { const q = g.solid(F.map.start.x + (k % 2 ? 1 : -1) * (k ? 0.9 : 0), F.map.start.z + (k > 1 ? 1 : 0)); p.x = p.pl!.safeX = q.x; p.z = p.pl!.safeZ = q.z; p.y = g.map.height(q.x, q.z); p.vx = p.vz = p.kx = p.kz = 0; }); if (dog) { dog.x = F.map.start.x - 1.2; dog.z = F.map.start.z + 0.8; dog.y = g.map.height(dog.x, dog.z); }
    const D = this.depth, pool = CREWS.filter((c) => c[2] <= D); let left = 3 + D * 1.5 + (g.players.length - 1) * 2; const like = ["wolf", "snuffer", "nipper", "picker", "heron"][F.made]!, draw = (L: typeof CREWS) => { const f = L.filter((c) => c[0].includes(like)); return g.rng.pick(f.length && g.rng.chance(0.5) ? f : L); }; const halls = F.rooms.filter((r) => r.kind === "hall" || r.kind === "lake");
    for (const r of halls) { const c = draw(pool.filter((q) => q[1] <= Math.max(2, left * 0.7))); left -= c[1] * 0.5; this.crew(c[0], r, 0); if (left > 7 && g.rng.chance(0.4)) this.crew(draw(pool.filter((q) => q[1] <= 3))[0], r, 0); }
    if (!F.camp) { const r = F.rooms.find((q) => q.kind === "last")!; if (F.keeper) { const [k, name, crew] = KEEPERS[(D / 4 - 1 + this.who) % KEEPERS.length]!; this.crew(crew, r, 1); const a = g.spawn(k, r.x, r.z - 2, { lvl: g.tier + 2, name, scale: 1.55, /* whatever he was, he is not one of Dagny's now, and no peace of hers covers him */ ...(k === "ganger" ? { team: Team.Cold } : {}) }); a.max *= k === "alpha" ? 2 : 4.2; a.hp = a.max; a.pmax *= 1.8; a.poise = a.pmax; a.rime = 60; const q = g.squads[g.squads.length - 1]!; a.squad = q; q.members.push(a); this.keeper = a; } else { const fit = pool.filter((q) => q[1] >= Math.min(5, 1.5 + D * 0.7)); this.crew(draw(fit.length ? fit : pool)[0], r, 1); if (D > 2) this.crew(g.rng.pick(pool.filter((q) => q[1] < 4))[0], r, 1); } }
    this.guard = g.squads.filter((q) => q.id === "guard").reduce((s, q) => s + q.members.length, 0);
    if (F.camp) { const r = F.rooms[F.rooms.length - 1]!, c = g.solid(r.x + 1.9, r.z + 1.5); g.story.settler("chalk", c.x, c.z, angOf(-1.9, -0.9)); } if (twist === "restless") for (const q of g.squads) for (const m of q.members) if ((m.kind === "hollow" || m.kind === "picker" || m.kind === "snuffer") && m !== this.keeper) { g.setAct(m, "buried", 1e9); m.y = g.map.height(m.x, m.z); }
    const fl = g.flags; if (D > (fl.deepest ?? 0) && D > 1 && fl.deepest) g.story.toast2("deep" + D, `Nobody in Hob has been ${D} down. Not to come back.`); fl.deepest = Math.max(fl.deepest ?? 0, D); if (F.camp) fl.deepcamp = Math.max(fl.deepcamp ?? 0, D); g.ev("map", 0, 0); g.ev("place", F.map.start.x, F.map.start.z, { s: `${F.name}|${D === 1 ? "The Guild's first pit. The first down." : `${ORD[D] ?? D + "th"} down. ${twist ? TWIST[twist][1] : NOTES[(D + this.who * 2) % NOTES.length]}`}` }); g.ev("save", 0, 0);
  }
  private crew(kind: string, r: Room, guard: number) { spawnSquad(this.g, { kind, x: r.x, z: r.z, n: 1, r: r.r * 0.62, squad: guard ? "guard" : "deep", leash: 60, lvl: 0 }); }
  private surface() {
    const g = this.g, v = this.vale; if (!v) return; this.floor = null; this.keeper = null; const dog = g.story.dog; g.levelBias = this.bias; g.useMap(v.map, v.heat); this.vale = null; if (dog) { g.actors.push(dog); g.byId.set(dog.id, dog); } g.players.forEach((p, k) => { const q = g.solid(222.6 + k, 37 + (k % 2)); p.x = p.pl!.safeX = q.x; p.z = p.pl!.safeZ = q.z; p.y = g.map.height(q.x, q.z); }); if (dog) { dog.x = 221; dog.z = 38.4; } g.story.begin(); g.story.zoneSeen = { ...g.story.zoneSeen }; g.ev("map", 0, 0); if (this.depth > 1) g.story.toast(`Daylight, or what passes for it. You went ${this.depth} down.`); this.settle(!this.fell); this.fell = false; this.depth = 0; g.ev("save", 0, 0);
  }
  step(dt: number) {
    const g = this.g; if (this.go && (this.go.t -= dt) <= 0) { const f = this.go.f; this.go = null; f(); return; } const F = this.floor; if (!F) return; if (!g.client) this.keep(dt);
    for (const q of F.plugs) if (!q.gone && (g.heat.at(q.x, q.z) > 0.14 || g.heat.at(q.x + 0.9, q.z) > 0.24 || g.heat.at(q.x - 0.9, q.z) > 0.24 || g.heat.at(q.x, q.z + 0.9) > 0.24)) { q.hp -= dt * 3.2; if (q.hp <= 0) this.unplug(q, "melt"); }
    if (F.twist && !g.client) weather(g, F.twist, dt, this, this.depth);
    if (!this.done) { const n = g.squads.filter((q) => q.id === "guard").reduce((s, q) => s + q.members.filter((m) => !m.dead && m.act !== "rest").length, 0); if (this.guard && n === 0) { this.done = true; const r = F.rooms.find((q) => q.kind === "last")!; this.pay(this.prize, r.x, r.z, true); if (F.twist) this.pay(this.prize === "temper" ? "iron" : this.prize, r.x, r.z, true); if (F.keeper) { this.pay("temper", r.x, r.z, false); g.flags.keepers = (g.flags.keepers ?? 0) + 1; } else if (this.prize !== "temper") for (const p of g.players) this.owed.set(p.id, (this.owed.get(p.id) ?? 0) + 1); g.ev("opened", F.doors[0]!.x, F.doors[0]!.z); } }
  }
  private keep(dt: number) {
    const g = this.g, K = this.keeper, F = this.floor!; if (this.snuff > 0) this.snuff -= dt; if (this.roof > 0) { this.roof -= dt; weather(g, "drip", dt * 2.2, this, this.depth); }
    if (K && !K.dead && !K.gone) { const f = K.hp / K.max; if (this.called < 2 && f < (this.called ? 0.34 : 0.67)) { this.called++; chiefCall(g, K, (k, x, z) => { const a = g.spawn(k, x, z, { squad: K.squad, lvl: g.tier }); a.ai = { role: "engage", roleT: 0, goal: { x, z }, cd: 1, think: 0, tx: 0, tz: 1, seen: 0, mem: {}, home: { x, z }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 2, mood: "", target: 0 }; K.squad?.members.push(a); return a; }); } }
    if (Math.floor(g.time * 3) !== Math.floor((g.time - dt) * 3)) for (const p of g.players) { const n = this.owed.get(p.id) ?? 0; if (n > 0 && !p.pl!.pick && !g.story.dlg && p.pl!.combatT > 2) { this.owed.set(p.id, n - 1); g.story.offer(p); } } void F;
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
    const g = this.g, st = g.story, D = this.depth; if (p === "iron") for (let i = 0; i < (big ? 2 : 1) + (D >> 2) * n; i++) g.drop("bogiron", x, z); else if (p === "scrip") g.drop("scrip", x, z, (big ? 8 : 4) + D * 2); else if (p === "coal") { g.drop("meat", x, z, 2); g.flags.seeds = (g.flags.seeds ?? 0) + 2; st.toast("Seed in a sealed tin. It might still take."); } else if (p === "fit") { const own = new Set(g.players.flatMap((q) => q.pl!.fits.concat(q.pl!.fitBag))), L = Object.keys(FITS).filter((f) => !own.has(f) && !FITS[f]!.own); if (L.length) st.giveFit(g.rng.pick(L), x, z); else g.drop("scrip", x, z, 8); } else { for (const q of g.players) if (!q.pl!.pick) st.offer(q); if (!g.players.some((q) => q.pl!.pick)) g.drop("bogiron", x, z, 3); }
    for (let i = 0; i < 3; i++) g.drop("coal", x, z); for (const q of g.livePlayers()) heal(g, q, big ? 25 : 0); g.ev("treasure", x, z);
  }
  usable(p: Actor, at: (id: string, kind: string, label: string, x: number, z: number, r: number, y?: number, bias?: number) => void) {
    const F = this.floor!; if (this.go || p.pl!.combatT < 2) return; const W = F.camp ? this.g.actors.find((a) => a.npc === "chalk" && !a.gone) : null; if (W) at("n:chalk", "talk", "Talk to Wren", W.x, W.z, 2.3, 1.9, -0.3); F.doors.forEach((d, i) => { if (this.done) at("exit:" + i, "exit", `Go down: ${PRIZE[d.prize]}${d.twist ? `, doubled. ${TWIST[d.twist][0]}` : ""}`, d.x, d.z, 2.2, 1.8); }); const u = F.map.pois[0]!; at("climb", "climb", "Climb back up to daylight", u.x, u.z, 1.9, 1.8); F.boxes.forEach((b, i) => { if (!b.open) at("box:" + i, "box", "Open the strongbox", b.x, b.z, 1.7, 1); }); void p;
  }
  open(i: number) { const b = this.floor?.boxes[i]; if (!b || b.open) return; b.open = true; this.pay(b.prize, b.x, b.z + 0.8, false, b.n); this.g.ev("box", b.x, b.z); }
  hint() { const F = this.floor!; const n = this.depth > this.from ? Math.max(0, ...[...this.run.values()].map((l) => l.length)) : 0; return this.done ? n ? `The way down is open. So is the ladder: ${n === 1 ? "what the pit gave you is yours if you climb" : `climb, and one of the ${n} tempers is yours for good`}. Go deeper, and it might be a better one.` : "The way down is open. Read the chalk and choose." : F.keeper ? "Something keeps this one. Put it to rest." : "Clear the far chamber. The way down is behind it."; }
  target() { const F = this.floor!; return this.done ? F.doors[0]! : F.rooms.find((r) => r.kind === "last") ?? F.doors[0]!; }
}
export const HNODES: Record<string, Node> = {
  hollow_ask: { l: (s) => [["none", `The crew's rope still goes down to the hearth at ${s.g.flags.deepcamp}, and it will bear you. The deepest anybody has been is ${s.g.flags.deepest}.`]], c: [
    { t: "Down the rope.", big: true, do: (s) => s.hollow.enter(s.g.flags.deepcamp) }, { t: "From the top.", big: true, do: (s) => s.hollow.enter() }, { t: "Not today." }] },
};
const ORD = ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];
/** Who keeps the next one, as told by somebody who has been and looked. */
const WARN: Record<string, string> = { warden: "He counts you. Out loud. He'll have his board up, so go round him, or hit it till it goes.", alpha: "It's a wolf, only it isn't. Don't stand where it was looking. It does come back for the second bite.", snuffer: "She'll have your coals out of your pot before you've said hello. Keep hitting her and she can't draw breath.", ganger: "He still thinks it's a shift. He'll shout for the others. Let him shout, and be stood somewhere else." };
const nextKeeper = (h: Hollow) => KEEPERS[((h.depth + 1) / 4 - 1 + h.who) % KEEPERS.length] ?? KEEPERS[0]!;
Object.assign(HNODES, {
  chalk: { l: (s: Game["story"]) => { const K = nextKeeper(s.hollow), n = (s.g.flags.chalked ?? 1) - 1; /* counted as she looks up */ return [...(n ? [["chalk", ["You again. Budge up. I've drawn you, look. I've done the nose wrong.", "I heard you coming four floors up. You breathe like a bellows.", "I'd have done you an arrow, only you never look at the arrows."][n % 3]!]] : [["none", "Somebody about fourteen is sitting on an upturned tub with a lump of chalk behind each ear. The doors are her handwriting."], ["chalk", "Wren Clinker. Dagny's my aunt. She thinks I'm at the Trivet, peeling."], ["chalk", "I go in, I look, I come out, I write it on the door. Nobody asked me to. People kept going in the wrong ones."]]), ["chalk", `Next one down is ${K[1].replace(/^The /, "the ")}. ${WARN[K[0]]}`]] as [string, string][]; }, do: (s: Game["story"]) => { s.g.flags.chalked = (s.g.flags.chalked ?? 0) + 1; }, c: [
    { t: "Share a mug of tea.", do: (s: Game["story"]) => { for (const q of s.g.livePlayers()) { heal(s.g, q, 200); q.pl!.coals = q.pl!.maxCoals; s.g.ev("eat", q.x, q.z, { id: q.id }); } s.toast("Tea, off a crew hearth, a quarter mile down. It has some of the roof in it."); } },
    { t: "\"Does Dagny know?\"", go: "chalk_dag", if: (s: Game["story"]) => (s.g.flags.chalked ?? 0) < 2 }, { t: "Mind how you go." }] },
  chalk_dag: { l: [["chalk", "She's known since the first door. She pays me a scrip a floor to write neater."], ["chalk", "We don't talk about it. It's better than talking about it."]] },
} as Record<string, Node>);
void ({} as Usable); void makeBoss;
