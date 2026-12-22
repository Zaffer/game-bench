import { turnout } from "./relief";
import { TAU, angOf, dist } from "../core/math";
import type { Game } from "./game";
import type { Story } from "./story";
import { Actor, Team } from "./types";
import { FITS, KINDS } from "./data";
import { startAtk, travel } from "./ai";
import { revive } from "./player";

/** An emplacement: 0 bare, 1 brazier, 2 brazier with a firedog on it. */
export interface Post { x: number; z: number; s: number; dog: number }
export interface Siege { wave: number; t: number; phase: "wait" | "fight"; lanes: number[]; posts: Post[]; hp: number; best: number; grade: number; /** How many waves there are tonight. */ of: number; /** When something last had its hands in the fire. */ hurt: number; /** The last night of a winter: four waves, and then him. */ win?: number }
export const LANES = ["the north road", "the east gate", "the south pass", "the west lane"];
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const, HX = 128, HZ = 141;
/** What comes, wave by wave. A list per lane. */
const WAVES: string[][][] = [
  [["nipper", "nipper", "hollow", "hollow", "hollow"]],
  [["hollow", "hollow", "hollow", "picker"], ["nipper", "nipper", "nipper"]],
  [["wolf", "wolf", "wolf", "wolf"], ["hollow", "hollow", "hollow", "snuffer"]],
  [["warden", "hollow", "hollow", "snuffer"], ["nipper", "nipper", "nipper", "nipper", "picker"]],
  [["heron", "picker", "hollow", "hollow"], ["wolf", "wolf", "wolf", "snuffer"], ["hollow", "hollow", "hollow"]],
  [["warden", "hollow", "hollow", "picker"], ["wolf", "wolf", "heron", "snuffer"], ["ox", "hollow", "hollow"]],
];
/** The Long Night: six waves at Hob's own fire, with a breath between them to spend coal on the lanes. */
export class Night {
  on: Siege | null = null;
  constructor(private st: Story, private g: Game) {}
  start(short = !this.st.F("short_done") && !this.st.F("ended")) {
    const g = this.g, st = this.st; if (this.on) return; const posts = DIR.map(([x, z]) => { const q = g.solid(HX + x * 10.5, HZ + z * 8.5 + (z > 0 ? 3 : 0)); return { x: q.x, z: q.z, s: 0, dog: 0 }; });
    this.on = { wave: st.winter.on ? Math.max(0, (g.flags.wb ?? 0) - 2) : 0, t: 16, phase: "wait", lanes: [], posts, hp: 100, best: g.flags.nightbest ?? 0, grade: st.winter.on ? Math.min(4, st.winter.past >> 1) : short ? 0 : g.flags.nights ?? 0, of: st.winter.on ? 5 : short ? 3 : 6, hurt: -99, win: st.winter.on ? 1 : 0 }; g.clock = 20.2; g.flags.stopclock = 1; g.ev("siege", 124.5, 149.5); this.lanes(); this.fill(); this.came = false; this.turned = 0; st.works.begin(); for (const a of g.actors) if (a.npc && dist(a.x, a.z, HX, HZ) < 34) a.gone = true; g.actors = g.actors.filter((a) => !(a.npc && a.gone)); st.toast(st.winter.on ? "Doors bar, one after another. Four lots of them, and then him. Coal in the posts, and keep the cold off the great fire." : short ? "Doors bar, one after another. Three lots of them, Pip says. Put coal in the posts on the lanes, and keep the cold off the great fire." : "Doors bar, one after another. Put coal in the posts on the lanes, and keep the cold off the great fire until dawn."); for (const p of g.players) { p.hp = p.max; }
  }
  private lanes() { const S = this.on!, n = S.win && S.wave === 4 ? 1 : WAVES[Math.min(S.wave + (S.win ? 1 : 0), 5)]!.length, r = this.g.rng, L = [0, 1, 2, 3]; const o: number[] = []; while (o.length < n) o.push(L.splice(Math.floor(r.range(0, L.length - 0.001)), 1)[0]!); if (S.of === 3 && !S.wave) o[0] = 0; S.lanes = o; }
  private fill() { for (const p of this.g.players) { if (p.act === "down") revive(this.g, p, 0.5); p.pl!.coals = p.pl!.maxCoals; } }
  foes() { const o: Actor[] = []; for (const q of this.g.squads) if (q.id === "adds") for (const m of q.members) if (!m.dead && !m.gone) o.push(m); return o; }
  step(dt: number) {
    const g = this.g, S = this.on, st0 = this.st; if (!S) return; S.t -= dt; const L = this.foes(), tick = Math.floor(g.time * 4) !== Math.floor((g.time - dt) * 4);
    if (tick && S.phase === "fight") for (const m of L) { const M = m.ai!.mem; if (dist(m.x, m.z, HX, HZ) > 5 && !g.livePlayers().some((p) => dist(p.x, p.z, m.x, m.z) < 7)) { if (S.t < -14) M.hearth = 1; const px = M.px ?? 0, pz = M.pz ?? 0; if (dist(m.x, m.z, px, pz) < 1) { M.stuck = (M.stuck ?? 0) + 0.25; if (M.stuck > 5) { const [dx, dz] = DIR[S.lanes[0]!]!, q = g.solid(HX + dx * 17, HZ + dz * 15); m.x = q.x; m.z = q.z; M.stuck = 0; } } else { M.px = m.x; M.pz = m.z; M.stuck = 0; } } }
    for (const q of g.squads) if (q.id === "adds" && q.state !== "fight") { q.state = "fight"; q.morale = 1; }
    st0.works.step(dt, L); for (const p of S.posts) if (p.s) { if (tick) g.heat.add(p.x, p.z, 3, 0.12); if (p.s === 2) { const d = g.get(p.dog); if (!d || d.gone || d.hp <= 0) { p.s = 1; p.dog = 0; } else { d.dur = 99; d.hp += dt * 0.5; } } }
    { const c = g.clock < 12 ? g.clock + 24 : g.clock; g.clock = Math.min(Math.max(c, 20.2 + (S.win ? Math.max(0, S.wave - 0.5) : S.wave) * 1.5), c + dt * 0.05) % 24; }
    if (S.hp <= 0) { this.end(false); return; }
    if (S.phase === "wait" && S.t <= 0) this.send(); else if (S.phase === "fight" && !L.length && !(S.win && this.st.boss)) {
      if (S.wave >= S.of) { this.end(true); return; } S.phase = "wait"; S.t = S.wave < 2 ? 10 : S.wave < 3 ? 13 : 16; S.hp = Math.min(100, S.hp + 6); this.fill(); this.lanes(); g.ev("held", HX, HZ, { p: S.wave });
    }
  }
  private send() {
    const g = this.g, S = this.on!, last = !!S.win && S.wave === 4, W = last ? [["nipper", "nipper", "nipper", "hollow"]] : WAVES[S.wave + (S.win ? 1 : 0)]!; S.wave++; S.phase = "fight"; this.st.works.wave(); const more = g.players.length - 1;
    W.forEach((kinds, i) => { const [dx, dz] = DIR[S.lanes[i] ?? i]!, list = kinds.slice(); for (let k = 0; k < Math.round(more * 1.5) + S.grade; k++) list.push(kinds[k % kinds.length]!); list.slice(0, 12).forEach((k, j) => {
      const a = (j - list.length / 2) * 1.5, q = g.solid(HX + dx * 24 + dz * a + g.rng.range(-1, 1), HZ + 1 + dz * 21 + dx * a + g.rng.range(-1, 1)), f = this.st.addFoe(k, q.x, q.z); f.lvl += S.grade * 2 + (this.st.F("ended") ? 1 : 0); f.max *= 1 + 0.08 * S.wave + 0.12 * S.grade; f.hp = f.max;
      if (f.ai) f.ai.mem.hearth = k === "nipper" || k === "ox" || j % 3 !== 1 ? 1 : 0; }); });
    if (last) { const [dx, dz] = DIR[S.lanes[0] ?? 0]!, q = g.solid(HX + dx * 21, HZ + dz * 18); this.st.winter.arrive(q.x, q.z); }
    g.ev("wave", HX, HZ, { p: S.wave }); if (S.of === 3 && S.wave === 1 && !this.st.F("sootpeace")) this.mags(); if (S.wave >= Math.min(3, S.of - 1) && this.st.F("dagny_ally")) this.muster(S.wave); if (S.wave >= 2) this.turnOut();
  }
  /** "Light a fire and shout. We'll be the ones complaining." */
  private muster(w: number) {
    const g = this.g; let q = g.squads.find((s) => s.id === "allies"); const have = new Set(q?.members.filter((m) => !m.dead && !m.gone).map((m) => m.kind)), first = !this.came; this.came = true; if (!q) { q = { id: "allies", kind: "shield", members: [], state: "calm", t: 0, last: { x: HX, z: HZ, t: -99 }, target: 0, morale: 9, leader: 0, home: { x: HX - 3, z: HZ + 4, r: 5 }, leash: 40, tokT: 0, bark: 0, start: 3 }; g.squads.push(q); }
    ["shield", "bow", "ganger"].slice(0, w >= 5 ? 3 : 2).forEach((k, i) => { if (have.has(k)) return; const p = g.solid(HX - 17 - i, HZ + 1 + i * 1.4), a = g.spawn(k, p.x, p.z, { squad: q!, team: Team.Players }); a.ai = { role: "engage", roleT: 0, goal: { x: HX, z: HZ }, cd: 1, think: 0, tx: 1, tz: 0, seen: 0, mem: {}, home: { x: HX - 3, z: HZ + 4 }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 0, mood: "", target: 0 }; q!.members.push(a); if (!i) g.bark(a, first ? "You shouted. We're here. My feet are wet." : g.rng.pick(["Again? Again. Fine.", "I was in BED.", "Dagny says hold the line. Dagny's not even here."]), 4); }); q.leader = q.members[0]?.id ?? 0;
  }
  /** She was going to bed. */
  private mags() { const g = this.g, p = g.solid(HX + 5, HZ + 9), q: NonNullable<Actor["squad"]> = { id: "allies", kind: "ganger", members: [], state: "calm", t: 0, last: { x: HX, z: HZ, t: -99 }, target: 0, morale: 9, leader: 0, home: { x: HX + 2, z: HZ + 4, r: 5 }, leash: 40, tokT: 0, bark: 0, start: 1 }, a = g.spawn("ganger", p.x, p.z, { squad: q, team: Team.Players, name: "Mags Tun", carry: "mags" }); a.max *= 2; a.hp = a.max; a.ai = { role: "engage", roleT: 0, goal: { x: HX, z: HZ }, cd: 1, think: 0, tx: 1, tz: 0, seen: 0, mem: {}, home: { x: HX + 2, z: HZ + 4 }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 0, mood: "", target: 0 }; q.members.push(a); q.leader = a.id; g.squads.push(q); g.bark(a, "I was going to BED.", 4); }
  /** The North Watch, called by the bell, on the correct side of a door for once. */
  private turnOut() {
    const g = this.g, L = turnout(g); if (!L.length) return; let q = g.squads.find((s) => s.id === "watch"); if (!q) { q = { id: "watch", kind: "warden", members: [], state: "calm", t: 0, last: { x: HX, z: HZ, t: -99 }, target: 0, morale: 9, leader: 0, home: { x: HX + 3, z: HZ - 3, r: 5 }, leash: 40, tokT: 0, bark: 0, start: 2 }; g.squads.push(q); }
    if (q.members.some((m) => !m.dead && !m.gone)) return; const n = this.turned++; L.sort((a, b) => ((a.i + n * 2) % 5) - ((b.i + n * 2) % 5)); L.slice(0, 2).forEach((w, i) => { const p = g.solid(HX + 9 + i * 1.5, HZ - 14 - i), a = g.spawn("warden", p.x, p.z, { squad: q!, team: Team.Players, look: 1000 + w.i, name: w.name }); a.max *= 1.4; a.hp = a.max; a.ai = { role: "engage", roleT: 0, goal: { x: HX, z: HZ }, cd: 1, think: 0, tx: 0, tz: 1, seen: 0, mem: {}, home: { x: HX + 3, z: HZ - 3 }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 0, mood: "", target: 0 }; q!.members.push(a); if (!i) g.bark(a, n ? g.rng.pick(["Still here.", "Watch is out.", "I was awake."]) : "North Watch. We heard the bell. We've been meaning to come down.", 4); }); q.leader = q.members[0]?.id ?? 0;
  }
  private turned = 0;
  private came = false;
  /** Half of them did not come for you. They came for the fire. Returns true while one is about that. */
  march(a: Actor, dt: number): boolean {
    const S = this.on, b = a.ai; if (!S || S.phase !== "fight" || !b || !b.mem.hearth) return false; const g = this.g; if (a.lastHit < 3) return false;
    for (const p of g.livePlayers()) if (dist(p.x, p.z, a.x, a.z) < (a.kind === "ox" ? 1.5 : 2.6)) return false; for (const p of S.posts) if (p.s === 2 && dist(p.x, p.z, a.x, a.z) < 4) return false;
    if ((a.kind === "hollow" || a.kind === "picker") && g.zones.some((z) => z.kind === "stove" && z.t < z.dur && dist(z.x, z.z, a.x, a.z) < 6.5)) return false; const d = dist(a.x, a.z, HX, HZ); if (d > 3.3) { /* a lit post holds them at the edge of its warmth, but not for ever */ const M = b.mem; if (S.posts.some((p) => p.s && dist(p.x, p.z, a.x, a.z) < 8)) M.held = (M.held ?? 0) + dt; travel(g, a, HX, HZ, KINDS[a.kind]!.speed * 0.8, dt, 3, (M.held ?? 0) > 5.5); return true; }
    a.vx *= 0.8; a.vz *= 0.8; a.face = angOf(HX - a.x, HZ - a.z); if ((b.mem.gnaw ?? 0) < g.time) { b.mem.gnaw = g.time + 1.5 + (a.id % 4) * 0.1; const n = Object.keys(KINDS[a.kind]!.atk)[0]; if (n) startAtk(g, a, n, null); const crowd = this.foes().filter((m) => m.ai?.mem.hearth && dist(m.x, m.z, HX, HZ) < 4.2).length; /* only so many can get their hands in at once */ S.hurt = g.time; S.hp -= (a.kind === "ox" ? 9 : a.kind === "warden" ? 6 : a.kind === "nipper" ? 2.2 : 3.4) * Math.min(1, 2.6 / Math.max(1, crowd) + 0.12); g.ev("chillhearth", a.x + (HX - a.x) * 0.5, a.z + (HZ - a.z) * 0.5, { p: S.hp }); } return true;
  }
  usable(p: Actor, at: (id: string, kind: string, label: string, x: number, z: number, r: number, y?: number, bias?: number) => void) {
    const S = this.on; if (!S) return; void p; S.posts.forEach((q, i) => { const d = this.g.get(q.dog); if (q.s === 0) at("s:" + i, "post", "Light the brazier (1 coal)", q.x, q.z, 2, 1.4, -0.5); else if (q.s === 1) at("s:" + i, "post", "Set a firedog on it (3 coals)", q.x, q.z, 2, 1.8, -0.5); else if (d && d.hp < d.max * 0.7) at("s:" + i, "post", "Feed the firedog (1 coal)", q.x, q.z, 2, 1.8, -0.5); });
    if (S.hp < 95) at("s:f", "post", "Bank the great fire (1 coal)", HX, HZ, 3.6, 3.4, 0.4);
  }
  use(p: Actor, id: string) {
    const S = this.on, g = this.g, pl = p.pl!; if (!S) return; const pay = (n: number) => { if (pl.coals < n) { g.ev("empty", p.x, p.z, { id: p.id }); return false; } pl.coals -= n; return true; };
    if (id === "s:f") { if (pay(1)) { S.hp = Math.min(100, S.hp + 12); g.ev("brazier", HX, HZ - 1.4); } return; }
    const q = S.posts[+id.slice(2)]; if (!q) return; if (q.s === 0) { if (pay(1)) { q.s = 1; g.ev("brazier", q.x, q.z); g.heat.add(q.x, q.z, 3, 0.6); } }
    else if (q.s === 1) { if (pay(3)) { const [dx, dz] = DIR[S.posts.indexOf(q)]!, d = g.spawn("firedog", q.x + dx * 1.3, q.z + dz * 1.3, { owner: p.id, face: angOf(q.x - HX, q.z - HZ), hp: 170, max: 170, dur: 99, team: Team.Players }); d.ai = undefined; q.s = 2; q.dog = d.id; g.ev("plant", q.x, q.z); } }
    else { const d = g.get(q.dog); if (d && pay(1)) { d.hp = d.max; g.ev("brazier", q.x, q.z); } }
  }
  end(won: boolean) {
    const g = this.g, S = this.on, st = this.st; if (!S) return; st.works.end(); this.on = null; g.flags.stopclock = 0; const short = S.of === 3; if (!short && !S.win) g.flags.nightbest = Math.max(g.flags.nightbest ?? 0, won ? 6 : S.wave - 1); for (const m of this.foes()) g.kill(m, null, "melt"); for (const q of g.squads) if (q.id === "allies") for (const m of q.members) m.gone = true; st.people(); for (const q of S.posts) { const d = g.get(q.dog); if (d) d.gone = true; }
    if (S.win) { g.clock = won ? 6.3 : 7; if (won) st.winter.over(); else { g.flags.wb = Math.max(g.flags.wb ?? 0, S.wave); st.winter.gone(); st.toast(S.wave > 2 ? "The fire guttered. Somebody got to it with a shovel before it died. They will not have to be beaten back all over again." : "The fire guttered. Somebody got to it with a shovel before it died."); st.winter.lost(); } }
    else if (won && short) { g.clock = 6; g.flags.short_done = 1; st.give("scrip", 6); st.give("bogiron", 1); st.toast("Dawn, and every door in Hob opens at once."); for (const p of g.players) st.offer(p); st.later("hn_after"); }
    else if (won) { g.clock = 6; g.flags.nights = (g.flags.nights ?? 0) + 1; st.give("bogiron", 2 + Math.min(4, g.flags.nights)); st.give("scrip", 8 + g.flags.nights * 2); st.giveFit(g.rng.pick(Object.keys(FITS).filter((k) => !FITS[k]!.own))); st.toast(g.flags.nights === 1 ? "Dawn. Every door in Hob opens at once." : `Dawn. That is ${g.flags.nights} Long Nights. The next will be longer.`); for (const p of g.players) st.offer(p); }
    else { const n = Math.max(0, S.wave - 1); if (n) st.give("scrip", n); st.toast(`The fire guttered. Somebody got to it with a shovel before it died. You held ${n} ${n === 1 ? "wave" : "waves"} of ${short ? "three" : "six"}${n ? `, and Hob found you ${n} scrip` : ""}.`); }
    g.ev("siegeend", HX, HZ, { p: won ? 1 : 0 }); g.ev("save", 0, 0);
  }
}

export interface Bout { /** Mags is showing somebody how the lid works: how many blows have been turned so far, plus one. */ lesson?: number;  t: number; b: number; score: number[]; ids: number[]; on: boolean; round: number; say: string }
/** Wednesday nights in the square. First to two; nobody gets hurt, not properly. */
export class Ring {
  foe: Actor | null = null; private was = 0;
  constructor(private st: Story, private g: Game) {}
  start(k: string) {
    const g = this.g; this.st.dlg = null; g.duel = { t: -2.4, b: k === "pvp" ? 0 : -1, score: g.players.map(() => 0), ids: g.players.map((p) => p.id), on: true, round: 1, say: "" }; if (k !== "pvp") g.duel.score = [0, 0];
    if (k === "lesson") g.duel.lesson = 1; if (k === "mags" || k === "lesson") { const n = g.actors.find((a) => a.npc === "mags"); if (n) n.gone = true; g.flags.sootwas = g.flags.sootpeace ?? 0; g.flags.sootpeace = 0; } this.place(); g.ev("duel", 128, 152);
  }
  private place() {
    const g = this.g, D = g.duel!, L = g.players, solo = D.b === -1; L.forEach((p, i) => { const a = solo ? -Math.PI / 2 + (i - (L.length - 1) / 2) * 0.6 : (i / L.length) * TAU - Math.PI / 2; revive(g, p, 1); p.inv = 0; p.x = 128 + Math.sin(a) * 3.6; p.z = 152 + Math.cos(a) * 3; p.vx = p.vz = p.kx = p.kz = 0; p.face = angOf(128 - p.x, 152 - p.z); p.pl!.coals = Math.max(3, p.pl!.coals); p.pl!.cd = [0, 0]; });
    if (solo) { if (this.foe) this.foe.gone = true; g.squads = g.squads.filter((q) => q.id !== "duel"); const f = g.spawn("ganger", 131.6, 152, { team: Team.Soot, name: "Mags Tun", carry: "mags" }); f.max *= 1.6 + 0.3 * Math.min(8, g.flags.magswins ?? 0) + 0.7 * (L.length - 1); f.hp = f.max; f.squad = { id: "duel", kind: "ganger", members: [f], state: "fight", t: 0, last: { x: 128, z: 152, t: g.time }, target: L[0]!.id, morale: 9, leader: f.id, home: { x: 128, z: 152, r: 8 }, leash: 99, tokT: 0, bark: 0, start: 1 }; g.squads.push(f.squad); f.ai = undefined; f.face = -Math.PI / 2; this.foe = f; }
    for (const p of g.projs) p.t = 1e9; g.zones.length = 0; for (const a of g.actors) if (!a.pl && !a.npc && !a.boss && a !== this.foe && a.team !== Team.Players && a.team !== Team.Folk && dist(a.x, a.z, 128, 152) < 30) a.gone = true;
  }
  step(dt: number) {
    const g = this.g, st = this.st, D = g.duel; if (!D) return; const was = D.t; D.t += dt; for (const p of [...g.players, ...(this.foe ? [this.foe] : [])]) { const d = dist(p.x, p.z, 128, 152); if (d > 8.5) { p.x += ((128 - p.x) / d) * (d - 8.5); p.z += ((152 - p.z) / d) * (d - 8.5); } if (D.t < 0) { p.vx = p.vz = 0; if (p.ai) p.ai.cd = 0.5; } }
    for (const s of [-2.4, -1.6, -0.8]) if (was <= s && D.t > s) g.ev("count", 128, 152); if (was < 0 && D.t >= 0) g.ev("fight", 128, 152); D.say = D.t < 0 ? (D.t < -1.6 ? "Round " + ["one", "two", "three", "four", "five"][D.round - 1] : D.t < -0.8 ? "Ready" : "Set") : D.t < 0.7 ? "Go" : "";
    if (D.t < 0.2) return; const solo = D.b === -1, f = this.foe, up = g.players.filter((p) => p.act !== "down"); if (D.t > 900) { if (D.t > 902) { D.t = -2.4; D.round++; this.place(); } return; }
    if (D.lesson && f) { f.hp = f.max; f.poise = f.pmax; if (f.ai) f.ai.cd = Math.max(f.ai.cd, 0.25); for (const p of g.players) p.hp = Math.max(p.hp, p.max * 0.4); if (D.lesson !== this.was) { this.was = D.lesson; if (D.lesson > 1 && D.lesson < 4) g.bark(f, ["", "", "There. Hear that? That's the sound.", "Again. Don't look so pleased."][D.lesson]!, 2.2); } if (D.lesson < 4 && D.t < 80) return; const ok = D.lesson >= 4; g.duel = null; this.was = 0; f.gone = true; this.foe = null; g.squads = g.squads.filter((q) => q.id !== "duel"); g.flags.sootpeace = g.flags.sootwas ?? 0; if (ok) g.flags.lidlesson = 1; for (const p of g.players) { revive(g, p, 1); } st.people(); g.ev("duelend", 128, 152); st.toast(ok ? "“That's it. That's all it is.” A blow turned gives you a coal back, and leaves whoever threw it standing there wondering." : "“That'll do. It's only timing. Something bigger will finish the lesson.”"); g.ev("save", 0, 0); return; }
    let win = -1; if (solo) { if (!f || f.dead || f.gone || f.hp < f.max * 0.1) win = 0; else if (!up.length) win = 1; } else if (up.length <= 1) win = up.length ? D.ids.indexOf(up[0]!.id) : 0; if (win < 0) return;
    D.score[win]!++; g.slow = 0.25; g.slowT = 0.5; g.ev("point", 128, 152, { p: win }); if (solo && f && win === 0) { f.hp = Math.max(1, f.hp); f.dead = false; g.setAct(f, "yield", 9); if (f.squad) f.squad.state = "yield"; }
    if (D.score[win]! < 2) { D.t = 900; const n = solo ? (win ? "Mags" : g.players.length > 1 ? "You two" : g.players[0]!.pl!.name) : g.get(D.ids[win]!)?.pl?.name; D.say = `${n} ${n === "You two" ? "take" : "takes"} the round`; return; } this.end(win);
  }
  end(win: number) {
    const g = this.g, st = this.st, D = g.duel; if (!D) return; g.duel = null; if (this.foe) { this.foe.gone = true; this.foe = null; g.squads = g.squads.filter((q) => q.id !== "duel"); }
    if (D.b === -1) { g.flags.sootpeace = g.flags.sootwas ?? 0; if (win === 0) { const n = (g.flags.magswins = (g.flags.magswins ?? 0) + 1), pay = [5, 3, 2, 1, 1][n - 1] ?? 0; if (pay) st.give("scrip", pay); g.ev("place", 0, 0, { s: `${g.players.length > 1 ? "You two take it" : g.players[0]!.pl!.name + " takes it"}|${pay ? pay + " scrip" : "for the love of it"}` }); st.toast(n === 1 ? `Mags sits down heavily, delighted. ${pay} scrip.` : n < 4 ? `Mags sits down again. ${pay} scrip, and she is counting it out more slowly.` : pay ? "One scrip, and a look. She is only in it for the fighting now." : "She has run out of scrip and not out of fight. She shakes your hand, hard, and asks if you're free Thursday."); } else { g.ev("place", 0, 0, { s: "Mags takes it|she is very gracious about it" }); st.toast("Mags helps you up. She is very gracious about it, which is worse."); } }
    else { const p = g.get(D.ids[win]!), n = p?.pl?.name ?? "Somebody", won = (g.flags["bouts" + (p?.look ?? 0)] = (g.flags["bouts" + (p?.look ?? 0)] ?? 0) + 1); g.ev("place", 0, 0, { s: `${n} takes it|${D.score.slice().sort((a, b) => b - a).join(" to ")}${won > 1 ? `, and that is ${won} now` : ""}` }); }
    for (const p of g.players) revive(g, p, 1); st.people(); g.ev("duelend", 128, 152); g.ev("save", 0, 0);
  }
}
