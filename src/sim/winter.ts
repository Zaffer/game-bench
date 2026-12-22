import { TAU, angDiff, angOf, clamp, damp, dist, turnTo } from "../core/math";
import type { Game } from "./game";
import type { Story } from "./story";
import { Actor, Team } from "./types";
import { KINDS, TEMPERS } from "./data";
import { resetSpawns, spawnSquad, startAtk, stepAtk, steer } from "./ai";
import { approach, makeBoss, pickAtk, target } from "./boss";
import { heal, mod, playerHurt, recalc } from "./player";
import type { Choice, Node } from "./text";
import type { Twist } from "./hollow";

/**
 * Winter comes back. It is allowed to; it only used to go away again. After the ending the party can wait for the
 * next one: every fire but Hob's goes out, the tempers have gone soft over the summer, and the cold has a temper of its
 * own that year. Light four, ring the bell, and meet the man who carries it in.
 */
export const NEED = 4;
export interface Weather { beat: number; breath: number; told: boolean }
export const YEARS: { w: Twist | "ice"; name: string; short: string }[] = [
  { w: "", name: "", short: "" },
  { w: "dark", name: "A long dark", short: "No morning until it is over." },
  { w: "lung", name: "A winter that breathes", short: "When it breathes out, stand by something warm." },
  { w: "drip", name: "A falling winter", short: "Ice falls. It isn't particular who on." },
  { w: "restless", name: "A full winter", short: "They are all lying down in it. Watch the snow." },
  { w: "choir", name: "A winter that carries", short: "Fight one lot, and the next lot hear." },
  { w: "ice", name: "Black ice", short: "What starts moving keeps moving." },
];
const NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
export const nth = (n: number) => NTH[n] ?? `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** Whoever is sitting at a cold hearth when you get there. They kept it, once. */
const KEPT: Record<string, string> = { pass: "Anders, who kept the pass", orchard: "Old Hale, who kept the orchard", seam: "Bridie, who kept the pithead", marsh: "Wat, who kept the causeway", pines: "Lise, who kept the lodge", watch: "Corporal Dunn, who kept the watch", baths: "Mother Ansel, who kept the baths", shore: "Perrin, who kept the boats" };
const LOTS: [string, number][] = [["hollow*3+nipper*2", 0], ["warden+hollow*2", 0], ["picker*2+hollow+nipper*2", 0], ["snuffer+hollow*3", 0], ["warden+picker+nipper*3", 1], ["heron+picker*2", 1], ["warden*2+snuffer", 2], ["ox+hollow*2", 2], ["snuffer*2+picker*2", 3], ["warden*2+heron+nipper*3", 3]];
const TRAIT = ["", "is crusted right over. Warm it off first.", "has a coal still in there somewhere. Mind how it ends.", "isn't stiff at all. Watch that one.", "turns the ground white. Don't stand where it's been."];

export class Winter {
  private go = 0; private then: (() => void) | null = null; private more = new Map<number, number>(); private pilot = new Map<number, number>(); private a: Weather = { beat: 8, breath: 0, told: false }; private b: Weather = { beat: 14, breath: 0, told: false }; private wait = 30; private late = 0; private sat = new Map<string, Actor | null>();
  constructor(private st: Story, private g: Game) {}
  get on() { return (this.g.flags.wn ?? 0) > 0; }
  get n() { return this.g.flags.wn ?? 0; }
  /** How many have been seen off. */ get past() { return this.g.flags.winters ?? 0; }
  get types() { const F = this.g.flags; return this.on ? [YEARS[F.wt ?? 0]!, YEARS[F.wu ?? 0]!].filter((y) => y.w) : []; }
  has(w: string) { return this.on && this.g.mapId === "vale" && (YEARS[this.g.flags.wt ?? 0]!.w === w || YEARS[this.g.flags.wu ?? 0]!.w === w); }
  get fires() { return this.g.map.hearths.filter((h) => h.lit && !h.great).length; }
  get breath() { return Math.max(this.a.breath, this.b.breath); }
  g_said() { const v = this.g.flags.wv ?? 0; return !v ? "He'll have started over the pass by now. He never hurries." : v > 1 ? "He's been seen twice. Mags took her hat off to him before she thought." : "You've met him, then. He's very polite. He was polite about my boy."; }
  title() { return `The ${nth(this.n)} winter`; }
  /** Three pages, different every year, and never the one you have just had. */
  pages(): number[] { const n = this.past, L = [1, 2, 3, 4, 5, 6].filter((i) => i !== (this.g.flags.wlast ?? 0)), o: number[] = []; let s = 7 + n * 13 + (this.g.flags.ws ?? 0) % 97; while (o.length < 3) { s = (s * 31 + 11) % 997; o.push(L.splice(s % L.length, 1)[0]!); } return o; }
  private second(i: number) { if (this.past < 2) return 0; const L = [1, 2, 3, 4, 5, 6].filter((q) => q !== i); return L[(this.past * 5 + i * 3) % L.length]!; }
  pair(i: number) { const s = this.second(i); return YEARS[i]!.name + (s ? `, and ${YEARS[s]!.name.toLowerCase()}` : ""); }

  /** Screens go dark, and it is eleven weeks later. */
  begin(i: number) { if (this.on || this.then) return; const g = this.g; g.ev("dark", 0, 0); for (const p of g.players) p.inv = 3; this.go = 0.45; this.then = () => this.come(i); }
  private come(i: number) {
    const g = this.g, st = this.st, F = g.flags; F.wu = this.second(i); F.wt = i; F.wlast = i; F.wn = 12 + this.past; F.ws = g.rng.int(1, 90000); F.wv = 0; F.wx = 0; F.wh = 0; F.wb = 0; for (const k of Object.keys(F)) if (k.startsWith("wl_") || k.startsWith("wq_")) delete F[k];
    for (const p of g.players) { const pl = p.pl!; pl.tempers = pl.tempers.filter((t) => TEMPERS.find((q) => q.id === t)?.keep); pl.pick = undefined; pl.seen = []; recalc(p); p.hp = p.max; pl.coals = pl.maxCoals; pl.fish = undefined; pl.soak = undefined; this.more.set(p.id, mod(p, "k_two") ? 3 : 2); }
    for (const h of g.map.hearths) h.lit = !!h.great; for (const q of g.squads) for (const m of q.members) if (!m.pl && !m.boss) m.gone = true; g.squads = []; g.zones.length = g.projs.length = 0; st.lastHearth = "great"; st.thawTo = 0; g.heat.thaw = 0; g.heat.cold = 0.6; g.heat.reset(); g.clock = this.has("dark") ? 23 : 7.2; resetSpawns(g); this.resume(); this.wait = 9; this.late = 1.6; st.people();
    g.players.forEach((p, k) => { const q = g.solid(127 + k * 1.3, 135.4 + (k % 2)); p.x = p.pl!.safeX = q.x; p.z = p.pl!.safeZ = q.z; p.vx = p.vz = p.kx = p.kz = 0; }); if (st.dog) { st.dog.x = 125.5; st.dog.z = 136; }
    g.ev("map", 0, 0, { q: 1 }); g.ev("place", 128, 136, { s: `${this.title()}|${this.types.map((y) => y.name).join(", and ").replace(/, and A/, ", and a")}. ${this.types[0]!.short}` }); st.toast(`Every fire but Hob's went out the first night. Light ${NEED} of them, and ring the bell.`); g.ev("save", 0, 0);
  }
  /** Also when a saved game is opened in the middle of one. */
  resume() { const g = this.g; this.sat.clear(); this.a = { beat: 8, breath: 0, told: false }; this.b = { beat: 15, breath: 0, told: false }; g.levelBias = this.on ? this.weight : 0; }
  /** How hard the year leans on them. Every night it has won has cost it something too. */
  private get weight() { return Math.max(2, 4 + 1.5 * Math.min(8, this.past) - 0.9 * Math.min(12, this.g.flags.wx ?? 0)); }
  /** A fire lit for the first time this winter is worth a temper. Lit again, it is only a fire. */
  lit(id: string): boolean { if (!this.on) return true; const F = this.g.flags, k = "wl_" + id, first = !F[k]; F[k] = 1; if (first) for (const p of this.g.players) if (mod(p, "k_two")) this.more.set(p.id, (this.more.get(p.id) ?? 0) + 1); const n = this.fires; if (first) this.st.toast(n < NEED ? `${cap(["no", "one", "two", "three"][n]!)} ${n === 1 ? "fire" : "fires"}. ${cap(["four", "three", "two", "one"][n]!)} more, and we ring the bell.` : n === NEED ? "Four fires. That will do. Ring the bell in Hob, or light more, and let it get angrier." : `${n} fires. It is noticing.`); return first; }

  step(dt: number) {
    const g = this.g, st = this.st; if (this.then && (this.go -= dt) <= 0) { const f = this.then; this.then = null; f(); return; }
    for (const p of g.players) if (mod(p, "k_pilot")) { const t = p.pl!.coals > 0 ? 0 : (this.pilot.get(p.id) ?? 0) + dt; if (t > 6) { p.pl!.coals = 1; g.ev("stir", p.x, p.z, { id: p.id }); } this.pilot.set(p.id, t > 6 ? 0 : t); }
    if (this.late > 0) this.late -= dt; else if (this.more.size && !st.dlg && !st.siege) for (const [id, n] of this.more) { const p = g.get(id); if (!p?.pl) this.more.delete(id); else if (!p.pl.pick && p.act !== "down" && p.pl.combatT > 1.5) { st.offer(p); if (n > 1) this.more.set(id, n - 1); else this.more.delete(id); } }
    if (!this.on || g.mapId !== "vale") return; if (this.has("dark") && !st.siege) g.clock = 23;
    const Y = this.types; if (!st.dlg && !st.card) { if (Y[0] && Y[0].w !== "ice") weather(g, Y[0].w as Twist, dt, this.a, 2 + Math.min(8, this.past)); if (Y[1] && Y[1].w !== "ice") weather(g, Y[1].w as Twist, dt, this.b, 2 + Math.min(8, this.past)); }
    if (Math.floor(g.time * 3) !== Math.floor((g.time - dt) * 3)) this.sitters(); this.traits(dt); this.call(dt);
  }

  /* ---- whoever is sitting at the cold ones ---- */
  private sitters() {
    const g = this.g, F = g.flags; if (g.duel || this.st.siege) return; const s = F.ws ?? 1; g.map.hearths.forEach((h, i) => {
      if (h.great) return; const a = this.sat.get(h.id), near = g.players.some((p) => dist(p.x, p.z, h.x, h.z) < 34); if (a) { if (a.dead) { F["wq_" + h.id] = 1; this.sat.delete(h.id); } else if (a.gone || (!near && !g.players.some((p) => dist(p.x, p.z, h.x, h.z) < 58))) { for (const m of a.squad?.members ?? []) m.gone = true; this.sat.delete(h.id); } return; }
      if (!near || h.lit || F["wl_" + h.id] || F["wq_" + h.id] || g.players.some((p) => dist(p.x, p.z, h.x, h.z) < 15)) return; const L = LOTS.filter((l) => l[1] <= this.past), r = (s * (i + 3) * 7 + i * 131) >>> 0, lot = L[r % L.length]![0], q = spawnSquad(g, { kind: lot, x: h.x, z: h.z + 1.5, n: 1, r: 4.5, squad: "sit_" + h.id, leash: 26, lvl: 1 }), m = q.members[0]!; if (m.act === "buried") g.setAct(m, "idle");
      m.name = KEPT[h.id] ?? "Somebody"; m.scale *= 1.32; m.r *= 1.2; m.max *= 2.3; m.hp = m.max; m.pmax *= 1.6; m.poise = m.pmax; const t = 1 + ((r >> 4) % 4); m.ai!.mem.trait = t; if (t === 1) m.rime = 75; if (t === 2) { m.carry = "coal"; m.ai!.mem.stole = 2; } if (t === 3) m.ai!.mem.haste = 1e9; m.x = h.x; m.z = h.z + 1.7; this.sat.set(h.id, m);
    });
  }
  private traits(dt: number) {
    const g = this.g; for (const m of this.sat.values()) { if (!m || m.gone || !m.ai) continue; const M = m.ai.mem, t = M.trait ?? 0; if (m.dead) { if (t === 2 && !M.done) { M.done = 1; g.zone("mark", m.x, m.z, 2.8, 0.9, null); M.fuse = 0.9; } if (M.fuse! > 0 && (M.fuse! -= dt) <= 0) { g.explode(m.x, m.z, 2.8, 30, null, { all: true }); } continue; }
      if (!M.said && m.squad?.state === "fight") { M.said = 1; this.st.toast(`${m.name}. ${cap(TRAIT[t]!.startsWith("turns") || TRAIT[t]!.startsWith("is") || TRAIT[t]!.startsWith("has") ? "This one " + TRAIT[t] : TRAIT[t]!)}`); } if (t === 4 && m.squad?.state === "fight" && (M.trail ?? 0) < g.time) { M.trail = g.time + 0.9; g.zone("frost", m.x, m.z, 1.2, 3.2, m); } }
  }

  /* ---- the man with the box ---- */
  private call(dt: number) {
    const g = this.g, st = this.st, F = g.flags, v = F.wv ?? 0; if (v >= 2 || st.boss || st.siege || g.duel || st.dlg || st.card || this.fires < (v ? 4 : 2)) return; const L = g.livePlayers(); if (!L.length || L.length < g.players.length || L.some((p) => p.pl!.combatT < 7 || p.pl!.busy || p.pl!.fish || p.pl!.soak || g.map.isWater(p.x, p.z) || st.haven(p.x, p.z) || g.map.hearths.some((h) => h.lit && dist(h.x, h.z, p.x, p.z) < 15))) return; if ((this.wait -= dt) > 0) return;
    const p = L[0]!; for (let i = 0; i < 10; i++) { const an = p.face + (i % 2 ? 1 : -1) * i * 0.3, x = p.x + Math.sin(an) * 12, z = p.z + Math.cos(an) * 9; if (!g.map.walkable(x, z, 1) || g.map.isWater(x, z) || g.map.ray(p.x, p.z, x, z) < 0.95) continue; const b = makeBoss(g, "pall", x, z, { x: (x + p.x) / 2, z: (z + p.z) / 2, r: 15 }); b.boss!.data.visit = 1; b.face = angOf(p.x - x, p.z - z); F.wv = v + 1; this.wait = 20; g.ev("unbury", x, z, { id: b.id }); st.wake(b); g.bark(b, v ? "It's only me again." : "Evening.", 3); if (!v) st.toast("A tall man in a black coat, with a long box on his back. He takes his hat off to you, and puts it on again."); return; }
    this.wait = 4;
  }
  /** Beaten off, or left standing while you ran. */
  leave(b: Actor) { const g = this.g, F = g.flags; F.wh = Math.min(45, (F.wh ?? 0) + 22); g.bark(b, g.rng.pick(["Later, then.", "No hurry. I'm always early.", "I'll let you get on."]), 3.4); this.st.bossOff(b); for (let i = 0; i < 3; i++) g.drop("coal", b.x, b.z); g.drop("bogiron", b.x, b.z); g.drop("scrip", b.x, b.z, 4); for (const p of g.livePlayers()) heal(g, p, 30); this.st.toast("He picks up his box and goes. What you took off him stays off."); }
  lost() { const g = this.g, L = g.map.hearths.filter((h) => h.lit && !h.great && h.id !== this.st.lastHearth), h = L.length ? g.rng.pick(L) : undefined; if (!h || !this.on) return ""; h.lit = false; g.flags.wx = (g.flags.wx ?? 0) + 1; g.levelBias = this.weight; g.heat.rebase(); g.ev("snuff", h.x, h.z); return h.name; }
  /** The last wave is one man, walking. */
  arrive(x: number, z: number) { const g = this.g, b = makeBoss(g, "pall", x, z, { x: 128, z: 142, r: 25 }); b.max *= 1.3 + 0.12 * Math.min(8, this.past); b.hp = b.max * (1 - (g.flags.wh ?? 0) / 100); this.st.wake(b); g.bark(b, "Good evening, Hob. Is it all right if I come in?", 4); }
  /** The night was lost with him still standing in it. */
  gone() { const g = this.g, b = this.st.boss; if (b?.kind !== "pall") return; g.flags.wh = Math.min(60, Math.max(g.flags.wh ?? 0, Math.round((1 - b.hp / b.max) * 70))); b.gone = true; for (const a of g.actors) if (a.kind === "box") a.gone = true; this.st.bossOff(b); }
  get him() { return this.on ? this.g.actors.find((a) => a.kind === "pall" && !a.dead && !a.gone) : undefined; }
  over() {
    const g = this.g, st = this.st, F = g.flags, n = this.n; F.winters = this.past + 1; F.wn = 0; g.levelBias = 0; for (const h of g.map.hearths) h.lit = true; g.heat.rebase(); st.thawTo = F.end_kill ? 1.15 : 0.95; st.hurry(st.thawTo / 30, 9); g.clock = 6.3; g.storm = 0; for (const q of g.squads) for (const m of q.members) if (!m.pl && !m.dead && KINDS[m.kind]?.cold) { if (g.players.some((p) => dist(p.x, p.z, m.x, m.z) < 26)) g.kill(m, null, "melt"); else m.gone = true; } resetSpawns(g); this.sat.clear();
    st.give("scrip", 28 + 8 * F.winters!); st.give("bogiron", 3); for (const p of g.players) { this.keepsake(p); heal(g, p, 200); } g.ev("place", 128, 141, { s: `Thaw|The ${nth(n)} winter is over` }); st.later("w_after"); g.ev("winterend", 128, 141, { p: n }); g.ev("save", 0, 0);
  }
  /** What a winter leaves you with, and the next one cannot take. */
  private keepsake(p: Actor) { const g = this.g, L = g.rng.shuffle(TEMPERS.filter((t) => t.keep && !t.own && !p.pl!.tempers.includes(t.id) && (!t.pair || g.players.length > 1))); if (!L.length) { this.st.offer(p); return; } p.pl!.pick = L.slice(0, 3).map((t) => t.id); g.ev("offer", p.x, p.z, { id: p.id }); }
}

/** The weathers the Hollow keeps, and that a bad year lets out. */
export function weather(g: Game, w: Twist, dt: number, S: Weather, hard: number) {
  const L = g.livePlayers(); if (!L.length) return; S.beat -= dt; const vale = g.mapId === "vale";
  if (w === "drip" && S.beat <= 0 && !g.story.dlg) { S.beat = g.rng.range(0.55, 1.3) * (g.story.siege ? 3 : vale ? 1.5 : 1) / (1 + 0.25 * (L.length - 1)); const p = g.rng.pick(L); if (vale && g.story.haven(p.x, p.z)) return; const o = g.rng.chance(0.4) ? g.near(p.x, p.z, 7, (q) => g.hostile(p, q))[0] ?? p : p, x = o.x + o.vx * 0.55 + g.rng.range(-1.1, 1.1), z = o.z + o.vz * 0.55 + g.rng.range(-1.1, 1.1); if (g.map.walkable(x, z, 0.2)) g.zone("icicle", x, z, 1.25, 1.25, null, 1.05); }
  if (w === "choir" && S.beat <= 0) { S.beat = 0.8; const F = g.squads.filter((q) => q.state === "fight" && q.members.some((m) => !m.dead && m.team === Team.Cold)); if (F.length) for (const q of g.squads) if ((vale ? KINDS[q.members[0]?.kind ?? ""]?.cold : q.id === "deep" || q.id === "guard") && q.state !== "fight" && q.state !== "flee") { const m = q.members.find((a) => !a.dead && !a.gone); if (!m || m.boss || (vale && !F.some((f) => dist(f.home.x, f.home.z, q.home.x, q.home.z) < 40))) continue; const p = g.nearestPlayer(m.x, m.z); if (p) { if (q.state === "calm") g.ev("alert", m.x, m.z, { id: m.id, s: m.kind }); q.state = "search"; q.t = 0; q.leash = Math.max(q.leash, 48); q.last = { x: p.x, z: p.z, t: g.time }; } } }
  if (w === "lung") { if (S.breath > 0) { S.breath -= dt; if (S.breath <= 0) { S.beat = g.rng.range(13, 18) * (vale ? 1.5 : 1); g.ev("lungout", L[0]!.x, L[0]!.z); for (const p of L) { if (g.heat.at(p.x, p.z) > 0.2 || p.act === "stoke" || p.act === "warm" || p.pl!.buffs.veil! > 0) continue; playerHurt(g, p, { dmg: 14 + hard, dx: 0, dz: 0.4, el: "frost", chill: 60, unblock: true, soft: true }); } for (const a of g.actors) if (!a.pl && !a.dead && !a.boss && g.kind(a)?.cold && g.heat.at(a.x, a.z) < 0.2 && L.some((p) => dist(p.x, p.z, a.x, a.z) < 30)) a.rime = Math.max(a.rime, 26); } } else if (S.beat <= 0 && !g.story.dlg) { if (vale && L.every((p) => g.story.haven(p.x, p.z))) { S.beat = 6; return; } S.breath = 2.7; g.ev("lungin", L[0]!.x, L[0]!.z); if (!S.told) { S.told = true; g.story.toast("It is breathing in. Throw a coal down and stand by it."); } } }
}

/* ------------------------------------------------------------------ the Pallbearer */
KINDS.pall = { name: "The Pallbearer", team: Team.Cold, hp: 2700, poise: 250, r: 0.55, speed: 4.5, turn: 6.5, heat: 0.02, mass: 5, sense: "heat", range: 60, cold: true, ring: 3.2, scale: 1.42, drop: [], atk: {
  sweep: { wind: 0.5, act: 0.15, rec: 0.42, range: 2.9, shape: "arc", arc: 1.35, dmg: 18, lunge: 1.8, far: 3.7, cd: 1.3, tok: 1, kb: 7, pose: "sweepR" }, back: { wind: 0.3, act: 0.14, rec: 0.55, range: 2.9, shape: "arc", arc: 1.35, dmg: 16, lunge: 1.4, far: 3.9, cd: 1, tok: 1, kb: 8, pose: "sweepL" },
  dig: { wind: 0.62, act: 0.14, rec: 0.75, range: 4.6, shape: "line", w: 0.65, dmg: 24, lunge: 3, near: 2.2, far: 7, cd: 3.2, tok: 1, kb: 8, track: 0.66, pose: "thrust" }, bury: { wind: 0.95, act: 0.16, rec: 0.95, range: 2.3, off: 2.2, shape: "circ", dmg: 27, far: 3.6, cd: 5.5, tok: 1, kb: 6, unblock: true, chill: 40, ice: 0.6, pose: "slam" },
  clods: { wind: 0.55, act: 0.2, rec: 0.5, range: 13, shape: "proj", proj: "clod", n: 5, dmg: 11, near: 3.5, far: 13, cd: 4.5, tok: 1, pose: "sweepR" }, toll: { wind: 0.85, act: 0.2, rec: 0.8, range: 13, shape: "proj", proj: "rimefan", dmg: 18, near: 2, far: 13, cd: 8, tok: 1, chill: 50, pose: "slam" }, lay: { wind: 0.7, act: 0.16, rec: 0.35, range: 2, off: 1.6, shape: "circ", dmg: 10, far: 40, cd: 1, tok: 1, kb: 10, pose: "slam" } } };
KINDS.box = { name: "His box", team: Team.Cold, hp: 210, poise: 1e9, r: 0.62, speed: 0, turn: 0, heat: 0, mass: 60, sense: "heat", range: 0, cold: false, ring: 0, drop: [], atk: {} };

export function pall(g: Game, a: Actor, dt: number, f: number) {
  const b = a.ai!, B = a.boss!, D = B.data, M = b.mem; const box = g.get(D.box ?? 0), out = !!box && !box.gone && !box.dead; if (box && !box.gone) stepBox(g, a, box, dt);
  if (D.leave) { a.inv = 1; D.leave += dt; if (D.leave < 1.1) { a.vx = damp(a.vx, 0, 8, dt); a.vz = damp(a.vz, 0, 8, dt); return; } const p = g.nearestPlayer(a.x, a.z), d = p ? dist(p.x, p.z, a.x, a.z) || 1 : 99; steer(g, a, a.x + ((a.x - (p?.x ?? 0)) / d) * 6, a.z + ((a.z - (p?.z ?? 0)) / d) * 6, 3.4, dt, { brave: true }); if (D.leave > 5 || d > 15) { g.ev("snowburst", a.x, a.z, { p: 1.6 }); a.gone = true; } return; }
  if (D.visit && (f < 0.7 || B.t > 90) && a.act !== "wind" && a.act !== "hit") { D.leave = 0.01; g.setAct(a, "idle"); if (box) { box.gone = true; } g.story.winter.leave(a); return; }
  if (!D.visit && B.phase === 1 && f < 0.5) { B.phase = 2; g.ev("roar", a.x, a.z, { id: a.id }); g.bark(a, "I'll just put this down.", 3.4); M.box = g.time + 0.4; a.poise = a.pmax; }
  if (a.act === "side") { if (a.t > a.dur) g.setAct(a, "idle"); return; }
  if (a.act === "hit" && a.mv === "lay" && !D.laid) { D.laid = 1; const x = a.x + Math.sin(a.face) * 1.7, z = a.z + Math.cos(a.face) * 1.7, q = g.solid(x, z), o = g.spawn("box", q.x, q.z, { owner: a.id, lvl: a.lvl, face: g.rng.range(-0.35, 0.35) }); D.box = o.id; g.setAct(o, "set", 0.7); D.hot = 0; D.took = 0; g.ev("boxdown", q.x, q.z, { id: o.id }); if (!D.told) { D.told = 1; g.story.toast("It opens, and everything near it goes in. It has never once been given anything hot."); } }
  if (stepAtk(g, a, dt)) { if (a.act === "rec" && a.mv === "sweep" && a.t > 0.1 && !D.two && B.phase > 1) { const t = g.get(b.target); D.two = 1; if (t && dist(t.x, t.z, a.x, a.z) < 4) startAtk(g, a, "back", t); } return; } D.two = 0;
  /* he came for the fire, and he is conscientious about it */
  const S = g.story.siege; if (S && B.t > 9 && (M.fire ?? 0) < g.time) { const d = dist(a.x, a.z, 128, 141); if (d < 3.7) { a.face = angOf(128 - a.x, 141 - a.z); M.fire = g.time + 12; b.goal = { x: 128, z: 141 }; startAtk(g, a, "bury", null); S.hp -= 9; S.hurt = g.time; g.ev("chillhearth", 128, 142.4, { p: S.hp }); g.bark(a, g.rng.pick(["There. That's banked.", "I'll not be a minute.", "You've kept this in lovely."]), 2.6); return; } steer(g, a, 128, 141, 4.1, dt, { brave: true }); if (!g.livePlayers().some((p) => dist(p.x, p.z, a.x, a.z) < 3)) return; }
  const t = target(g, a); if (!t) return; const d = dist(a.x, a.z, t.x, t.z);
  if ((M.side ?? 0) < g.time) { const q = g.projs.find((p) => p.team === Team.Players && !p.rest && dist(p.x, p.z, a.x, a.z) < 4.2 && Math.abs(angDiff(Math.atan2(p.vx, p.vz), angOf(a.x - p.x, a.z - p.z))) < 0.5), sw = t.act === "atk" && d < 3 && g.rng.chance(0.05); if (q || sw) { M.side = g.time + (B.phase > 1 ? 2.4 : 3.6); const an = (q ? Math.atan2(q.vx, q.vz) : t.face) + (g.rng.chance(0.5) ? 1.45 : -1.45); g.setAct(a, "side", 0.28); a.inv = 0.22; a.kx = Math.sin(an) * 15; a.kz = Math.cos(an) * 15; g.ev("dash", a.x, a.z, { id: a.id, a: an }); return; } }
  if (!out && B.t > 5 && (M.box ?? 0) < g.time && d < 9) { M.box = g.time + (B.phase > 1 ? 14 : 21); D.laid = 0; startAtk(g, a, "lay", t); return; }
  if (b.cd <= 0) { const n = pickAtk(g, a, t, B.phase > 1 ? ["sweep", "dig", "bury", "clods", "toll"] : ["sweep", "dig", "bury", "clods"]); if (n) { startAtk(g, a, n, t); b.cd = B.phase > 1 ? 0.35 : 0.6; return; } }
  approach(g, a, t, out && box!.act === "open" ? 5 : 3, (B.phase > 1 ? 5 : 4.4), dt);
}
/** Open, it takes in whatever is loose: snow, coals, people. Two hot ones and it cannot keep any of it down. */
function stepBox(g: Game, a: Actor, o: Actor, dt: number) {
  const D = a.boss!.data; o.chill = o.frozen = o.crack = o.burn = 0; if (o.dead) { if (!D.spilt) { D.spilt = 1; g.ev("boxbreak", o.x, o.z); for (let i = 0; i < Math.ceil((D.took ?? 0) / 2) + 1; i++) g.drop("coal", o.x, o.z); a.poise -= a.pmax * 0.35; if (a.poise <= 0) g.crackOpen(a); } return; } D.spilt = 0;
  if (o.act === "set") { if (o.t > o.dur) { g.setAct(o, "open", 3.6); g.ev("boxopen", o.x, o.z, { id: o.id }); } return; }
  if (o.act === "open") {
    for (const p of g.livePlayers()) { const d = dist(p.x, p.z, o.x, o.z); if (d > 7.5 || d < 0.9 || p.act === "dash") continue; const k = (1 - d / 7.5) * 26 * dt + 5 * dt; p.kx += ((o.x - p.x) / d) * k; p.kz += ((o.z - p.z) / d) * k; if (d < 4.2 && p.pl!.coals > 0 && (D["s" + p.id] ?? 0) < g.time) { D["s" + p.id] = g.time + 0.85; p.pl!.coals--; D.took = (D.took ?? 0) + 1; g.ev("boxtake", p.x, p.z, { id: p.id, q: o.id }); } }
    for (const it of g.items) { const d = dist(it.x, it.z, o.x, o.z); if (d < 7 && d > 0.5) { it.x += ((o.x - it.x) / d) * 4 * dt; it.z += ((o.z - it.z) / d) * 4 * dt; } } for (const q of g.near(o.x, o.z, 6, (e) => !e.pl && !e.boss && e !== o && !e.dead && g.kind(e)?.cold && g.kind(e).mass < 1.5)) { const d = dist(q.x, q.z, o.x, o.z) || 1; q.kx += ((o.x - q.x) / d) * 9 * dt; q.kz += ((o.z - q.z) / d) * 9 * dt; }
    for (let i = g.projs.length - 1; i >= 0; i--) { const q = g.projs[i]!; if (q.team !== Team.Players || !/^(coal|ember|recoal|slag|spark|shot|bigshot|keg)$/.test(q.kind)) continue; const d = dist(q.x, q.z, o.x, o.z); if (d < 1.25) { D.hot = (D.hot ?? 0) + (q.kind === "coal" || q.kind === "slag" || q.kind === "keg" || q.kind === "recoal" ? 1 : 0.34); g.projs.splice(i, 1); g.ev("boxfed", o.x, o.z, { id: o.id }); } else if (d < 3 && q.rest) { q.x += ((o.x - q.x) / d) * 5 * dt; q.z += ((o.z - q.z) / d) * 5 * dt; } }
    if ((D.hot ?? 0) >= (g.players.length > 2 ? 3 : 2)) { o.gone = true; g.explode(o.x, o.z, 3.4, 20, null, { kb: 10, all: false }); g.ev("boxburst", o.x, o.z); for (let i = 0; i < 2 + (D.took ?? 0) + (D.hot ?? 0); i++) g.drop("coal", o.x, o.z); g.hurt(a, { dmg: a.max * 0.07, dx: 0, dz: 0, el: "fire", soft: true, by: g.get(a.ai!.target) ?? null }); if (!a.dead) { g.crackOpen(a, 2.6); a.ai!.mem.box = g.time + (a.boss!.phase > 1 ? 15 : 24); g.bark(a, g.rng.pick(["Oh. Oh dear.", "That was somebody's.", "It's never done that."]), 3); } return; }
    if (o.t > o.dur) { g.setAct(o, "shut", 7); g.zone("mark", o.x, o.z, 4.6, 0.75, a); D.ring = 0.75; const n = Math.min(4, 1 + Math.floor((D.took ?? 0) / 2) + (g.players.length > 2 ? 1 : 0) + (a.boss!.phase > 1 ? 1 : 0)); D.let = n; } return;
  }
  if (o.act === "shut") { if (D.ring! > 0 && (D.ring! -= dt) <= 0) { g.ev("boxshut", o.x, o.z, { p: 4.6 }); for (const p of g.livePlayers()) { const d = dist(p.x, p.z, o.x, o.z); if (d < 4.6) playerHurt(g, p, { dmg: 15 + a.lvl * 0.5, dx: (p.x - o.x) / (d || 1), dz: (p.z - o.z) / (d || 1), kb: 10, el: "frost", chill: 55 }); } if (g.squads.filter((q) => q.id === "adds").reduce((s, q) => s + q.members.filter((m) => !m.dead && !m.gone).length, 0) < 5 + g.players.length) for (let i = 0; i < (D.let ?? 1); i++) { const an = g.rng.range(0, TAU), m = g.story.addFoe(i % 3 === 2 ? "picker" : "hollow", o.x + Math.sin(an) * 1.2, o.z + Math.cos(an) * 1.2); g.setAct(m, "rise", 0.62); g.ev("unbury", m.x, m.z, { id: m.id }); } }
    if (o.t > 3 && (dist(o.x, o.z, a.x, a.z) < 2 || o.t > o.dur)) { o.gone = true; g.ev("snowburst", o.x, o.z, { p: 0.8 }); } }
}

/* ------------------------------------------------------------------ what is said about it */
const W = (s: Story) => s.winter, pick = (i: number): Choice => ({ t: "", dyn: (s) => { const w = W(s), k = w.pages()[i]!; return w.pair(k) + (w.past < 2 ? ". " + YEARS[k]!.short : "."); }, do: (s) => { s.g.flags.wask = W(s).pages()[i]!; }, go: "w_sure" });
export const WINTER: Record<string, Node> = {
  w_ask: { l: (s) => [...(W(s).past ? [["marrow", ["Eleven weeks, by the almanac. You'd think you'd be tired of it.", "It's round again. It's allowed. It goes away afterwards now, that's all I ever wanted of it.", "I've had the bell rope looked at."][(W(s).past - 1) % 3]!]] : [["marrow", "Winter? Eleven weeks. It does come back. It's allowed to. It used to go away again, is the thing."], ["marrow", "It'll go for the fires first. And there's a man comes over the pass with it. Black coat, long box. He's looked in on us eleven years running, to see if we were done."]]), ["marrow", W(s).past === 2 ? "I've three almanacs and they don't agree. They've started doubling up, too. Which would you like to be right?" : "I've three almanacs and they don't agree. Which would you like to be right?"]] as [string, string][], c: [pick(0), pick(1), pick(2), { t: "Let's have the summer first." }] },
  w_sure: { l: (s) => [["marrow", `${W(s).pair(s.g.flags.wask ?? 1)}. All right.`], ["marrow", `It'll all want doing again. Tempers go soft over a summer: you'll rake new ones out of each fire you light. ${s.g.players.some((p) => p.pl!.tempers.some((t) => TEMPERS.find((q) => q.id === t)?.keep)) ? "What a winter gave you, you keep." : "Your irons and your coats keep. So do you."}`]], c: [{ t: "Let it come.", big: true, do: (s) => W(s).begin(s.g.flags.wask ?? 1) }, { t: "Not yet." }] },
  w_now: { l: (s) => { const w = W(s), n = w.fires; return [["marrow", n >= NEED ? `${cap(["", "", "", "", "four", "five", "six", "seven", "all eight"][n]!)} fires. I can see them from the step. Ring it when you're ready, and I'll get everybody in.` : n ? `${cap(["", "one", "two", "three"][n]!)} so far. I count them every night from the step. Four, and it has somewhere else to look besides us.` : "Everybody's in. Everybody's got a blanket. The rest of it's out there."], ["marrow", w.g_said()]]; }, c: [{ t: "Any trouble?", go: "m_night" }, { t: "Back soon." }] },
  w_after: { l: (s) => { const n = W(s).past; return [["marrow", n === 1 ? "That's it going off the roofs. Listen to it." : `${cap(nth(11 + n))}. I've put it in the book.`], ["marrow", n === 1 ? "I kept a count, all those years, of how many it took. I've turned the book over. I'm keeping how many we took off it. One." : `${n} we've had off it now. It's getting to be a column.`], ...(n === 1 ? [["marrow", "Tell him, if you see him, that there was nobody ready. He'll be pleased. I always thought he looked tired."] as [string, string]] : [])]; } },
};
