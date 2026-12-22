import { turnout } from "./relief";
import { chiefCall } from "./hollow";
import { TAU, angOf, dist, hash } from "../core/math";
import { has } from "./gifts";
import { filled, roads } from "./works";
import type { Node } from "./text";
import type { Game } from "./game";
import type { Story } from "./story";
import { Actor, Team } from "./types";
import { FITS, KINDS } from "./data";
import { startAtk, travel } from "./ai";
import { recalc, revive } from "./player";
const TOWER = { x: 135.2, z: 124.6 };

/** An emplacement: 0 bare, 1 brazier, 2 brazier with a firedog on it. */
export interface Post { x: number; z: number; s: number; dog: number }
export interface Siege { wave: number; t: number; phase: "wait" | "fight"; lanes: number[]; posts: Post[]; hp: number; best: number; grade: number; /** How many waves there are tonight. */ of: number; /** When something last had its hands in the fire. */ hurt: number; /** The last night of a winter: four waves, and then him. */ win?: number; /** Which Long Night this is, from 1, and what is the matter with it. */ n: number; tw: string[]; /** The chapel bell has been rung. */ rung?: number; /** Everybody has been told that it is nearly out. */ low?: number; }
export const LANES = ["the north road", "the east gate", "the south pass", "the west lane"];
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const, HX = 128, HZ = 141;
/** Every Long Night is a different one. They are numbered, and they do not get kinder. */
export const TWISTS: Record<string, [string, string]> = {
  plain: ["Six lots of them", "And then the dawn."], dogs: ["Dogs' night", "Something has been running with the wolves. It comes in last."], dark: ["No stars", "Fog, all the way up. You will see them when the braziers do."], wide: ["All four roads", "They have stopped taking turns."],
  tally: ["The Tally-man", "He keeps a list of who is in. He would like it to be shorter."], wind: ["The wind is up", "No brazier stays lit past the end of a wave. A firedog will."], quick: ["No time to talk", "They are not waiting for each other. Nor will you."], herd: ["The drovers", "Somebody's cattle, gone back to ice, and every one of them wants to come in."], aunt: ["Candle Aunt", "She puts things out. She has always put things out."],
};
const ORDER = ["plain", "dogs", "dark", "wide", "tally", "wind", "quick", "herd", "aunt", "tally aunt"], ODD = ["dogs", "dark", "wide", "wind", "quick", "herd"];
export const twistsOf = (n: number): string[] => (n <= 10 ? ORDER[n - 1]!.split(" ") : n % 5 === 0 ? ["tally", "aunt", ODD[Math.floor(hash(n, 3, 7) * 6)]!] : (() => { const a = Math.floor(hash(n, 1, 7) * 6), b = (a + 1 + Math.floor(hash(n, 2, 7) * 5)) % 6; return [ODD[a]!, ODD[b]!]; })());
const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"]; export const ord = (n: number) => ORD[n] ?? n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
const nextNight = (g: Game) => (g.flags.nights ?? 0) + 1, wavesOf = (n: number) => (n >= 10 ? 8 : n >= 5 ? 7 : 6), pay = (n: number) => 14 + n * 4, tempers = (n: number) => n <= 3 || n % 5 === 0;
export const nightTitle = (n: number) => twistsOf(n).map((t) => TWISTS[t]![0]).join(", and "), nightText = (n: number) => twistsOf(n).map((t) => TWISTS[t]![1]).join(" ");
export const nightLead = (g: Game): [string, string] => { const n = nextNight(g); return [n === 1 ? "Stand a Long Night" : `The ${ord(n)} Long Night`, n === 1 ? "Ring the watch bell in the square and hold Hob until dawn." : `${nightTitle(n)}. ${nightText(n)}`]; };
export const NNODES: Record<string, Node> = {
  night_ask: { l: (s) => { const n = nextNight(s.g), b = s.g.flags.nightbest ?? 0; return [["none", `The rope is cold. This would be the ${n === 1 ? "first whole" : ord(n)} Long Night${n === 1 ? ", dusk to dawn" : ""}. ${nightTitle(n)}. ${nightText(n)}`], ["none", roads(s.g)], ["pip", n > 1 ? `We've held ${n - 1}. I've put ${n - 1 === 1 ? "it" : "them"} on the door in chalk. Are we doing ${n}?` : b ? `Last time we got to ${b}. I counted from under the bed.` : "I'll do the shouting. I'm good at the shouting."]]; }, c: [
    { t: "Ring it.", big: true, do: (s) => s.startSiege() },
    { t: "Ring it for one we've held before.", big: true, if: (s) => (s.g.flags.nights ?? 0) > 1, go: "night_old" },
    { t: "What's in it for us?", go: "night_pay" }, { t: "Not tonight." }] },
  night_pay: { l: (s) => { const n = nextNight(s.g); return [["pip", `${pay(n)} scrip, out of the box. Iron. Something from Una's drawer.${tempers(n) ? " And the fire'll do something to you, it does that when it's pleased." : ""}`], ["pip", tempers(n) ? "And everybody's still there in the morning." : `The fire only does something to people every fifth one. So, ${Math.ceil(n / 5) * 5}. And everybody's still there in the morning.`]]; }, go: "night_ask" },
  night_old: { l: (s) => [["pip", `An old one. All right. It's ${5 + (s.g.flags.nights ?? 1)} scrip and it doesn't go on the door.`]], c: [{ t: "Ring it.", big: true, do: (s) => s.night.start(false, 1 + Math.floor(s.g.rng.next() * Math.max(1, s.g.flags.nights ?? 1))) }, { t: "No." }] },
};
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
  start(short = !this.st.F("short_done") && !this.st.F("ended"), n = nextNight(this.g)) {
    const g = this.g, st = this.st; if (this.on) return; const posts = DIR.map(([x, z]) => { const q = g.solid(HX + x * 10.5, HZ + z * 8.5 + (z > 0 ? 3 : 0)); return { x: q.x, z: q.z, s: 0, dog: 0 }; });
    this.on = { wave: st.winter.on ? Math.max(0, (g.flags.wb ?? 0) - 2) : 0, t: 16, phase: "wait", lanes: [], posts, hp: 100, best: g.flags.nightbest ?? 0, grade: st.winter.on ? Math.min(4, st.winter.past >> 1) : short ? 0 : Math.min(4, n - 1), of: st.winter.on ? 5 : short ? 3 : wavesOf(n), n: st.winter.on || short ? 0 : n, tw: st.winter.on || short ? [] : twistsOf(n), hurt: -99, win: st.winter.on ? 1 : 0 }; g.clock = 20.2; g.flags.stopclock = 1; st.shops = []; g.ev("siege", 124.5, 149.5); if (has(g, "lamps")) for (const q of posts) q.s = 1; if (has(g, "table")) for (const p of g.players) { p.pl!.buffs.fed = Math.max(p.pl!.buffs.fed ?? 0, 300); recalc(p); } this.lanes(); this.fill(); this.came = false; this.turned = 0; st.works.begin(); for (const a of g.actors) if (a.npc && dist(a.x, a.z, HX, HZ) < 34) a.gone = true; g.actors = g.actors.filter((a) => !(a.npc && a.gone)); st.toast(st.winter.on ? "Doors bar, one after another. Four lots of them, and then him. Coal in the posts, and keep the cold off the great fire." : short ? "Doors bar, one after another. Three lots of them, Pip says. Put coal in the posts on the lanes, and keep the cold off the great fire." : "Doors bar, one after another. Put coal in the posts on the lanes, and keep the cold off the great fire until dawn."); for (const p of g.players) { p.hp = p.max; }
  }
  private lanes() { const S = this.on!, n = S.win && S.wave === 4 ? 1 : S.tw.includes("wide") && S.wave > 0 ? 4 : WAVES[Math.min(S.wave + (S.win ? 1 : 0), 5)]!.length, r = this.g.rng, L = [0, 1, 2, 3]; const o: number[] = []; while (o.length < n) o.push(L.splice(Math.floor(r.range(0, L.length - 0.001)), 1)[0]!); if (S.of === 3 && !S.wave) o[0] = 0; S.lanes = o; }
  private fill() { for (const p of this.g.players) { if (p.act === "down") revive(this.g, p, 0.5); p.pl!.coals = p.pl!.maxCoals; } }
  foes() { const o: Actor[] = []; for (const q of this.g.squads) if (q.id === "adds") for (const m of q.members) if (!m.dead && !m.gone) o.push(m); return o; }
  step(dt: number) {
    const g = this.g, S = this.on, st0 = this.st; if (!S) return; S.t -= dt; const L = this.foes(), tick = Math.floor(g.time * 4) !== Math.floor((g.time - dt) * 4);
    if (tick && S.phase === "fight") for (const m of L) { const M = m.ai!.mem; if (dist(m.x, m.z, HX, HZ) > 5 && !g.livePlayers().some((p) => dist(p.x, p.z, m.x, m.z) < 7)) { if (S.t < -14) M.hearth = 1; const hd = dist(m.x, m.z, HX, HZ), busy = m.act === "wind" || m.act === "atk" || m.crack > 0 || m.frozen > 0; /* getting nowhere is not the same as standing still: pacing behind a house counts */ if (busy || hd < (M.bd ?? 99) - 0.7) { M.bd = Math.min(hd, M.bd ?? 99); M.stuck = 0; } else { M.stuck = (M.stuck ?? 0) + 0.25; if (M.stuck > 7) { M.lost = (M.lost ?? 0) + 1; /* round the back of the longhouse once is bad luck; twice, and he is let in at another gate */ const [dx, dz] = DIR[S.lanes[(M.lost - 1) % S.lanes.length]!]!, near = M.lost > 1 ? 0.55 : 1, q = g.solid(HX + dx * 17 * near, HZ + dz * 15 * near); m.x = q.x; m.z = q.z; M.stuck = 0; M.bd = 99; } } } }
    for (const q of g.squads) if (q.id === "adds" && q.state !== "fight") { q.state = "fight"; q.morale = 1; }
    if (tick && S.phase === "fight") this.calls(L); if (has(g, "tower") && S.phase === "fight") this.tower(dt, L); st0.works.step(dt, L); for (const p of S.posts) if (p.s) { if (tick) g.heat.add(p.x, p.z, 3, 0.12); if (p.s === 2) { const d = g.get(p.dog); if (!d || d.gone || d.hp <= 0) { p.s = 1; p.dog = 0; } else { d.dur = 99; d.hp += dt * 0.5; } } }
    { const c = g.clock < 12 ? g.clock + 24 : g.clock; g.clock = Math.min(Math.max(c, 20.2 + (S.win ? Math.max(0, S.wave - 0.5) : S.wave) * 1.5), c + dt * 0.05) % 24; }
    if (S.hp < 45 && !S.low) { S.low = 1; this.st.aloud("The fire is going. Get back to it."); } if (S.hp > 80) S.low = 0; if (S.hp <= 0) { this.end(false); return; }
    if (S.phase === "wait" && S.t <= 0) this.send(); else if (S.phase === "fight" && !L.length && !(S.win && this.st.boss)) {
      if (S.wave >= S.of) { this.end(true); return; } S.phase = "wait"; S.t = S.tw.includes("quick") ? 5 : S.wave < 2 ? 10 : S.wave < 3 ? 13 : 16; if (S.tw.includes("wind")) for (const p of S.posts) if (p.s === 1) { p.s = 0; g.ev("fizzle", p.x, p.z); } S.hp = Math.min(100, S.hp + 6); this.fill(); this.lanes(); g.ev("held", HX, HZ, { p: S.wave });
    }
  }
  private send() {
    const g = this.g, S = this.on!, last = !!S.win && S.wave === 4, W = last ? [["nipper", "nipper", "nipper", "hollow"]] : WAVES[Math.min(5, S.wave + (S.win ? 1 : 0))]!.map((l) => l.slice()); if (S.tw.includes("dogs")) W.forEach((l, i) => { if (i % 2 === S.wave % 2) l.splice(0, l.length, "wolf", "wolf", "wolf"); }); if (S.tw.includes("wide") && S.wave > 0) { while (W.length < 4) W.push(W[W.length % WAVES[Math.min(5, S.wave)]!.length]!.slice(0, 3)); } if (S.tw.includes("herd") && S.wave > 0) W[S.wave % W.length]!.push("ox"); S.wave++; S.phase = "fight"; this.st.works.wave(); const more = g.players.length - 1;
    W.forEach((kinds, i) => { const [dx, dz] = DIR[S.lanes[i] ?? i]!, list = kinds.slice(); for (let k = 0; k < Math.round((more * 1.5 + S.grade) * (W.length > 3 ? 0.4 : 1)); k++) list.push(kinds[k % kinds.length]!); list.slice(0, 12).forEach((k, j) => {
      const a = (j - list.length / 2) * 1.5, q = g.solid(HX + dx * 24 + dz * a + g.rng.range(-1, 1), HZ + 1 + dz * 21 + dx * a + g.rng.range(-1, 1)), f = this.st.addFoe(k, q.x, q.z); f.lvl += S.grade * 2 + (this.st.F("ended") ? 1 : 0); f.max *= 1 + 0.08 * S.wave + 0.12 * S.grade + 0.05 * Math.max(0, S.n - 5); f.hp = f.max;
      if (f.ai) f.ai.mem.hearth = k === "nipper" || k === "ox" || j % 3 !== 1 ? 1 : 0; }); });
    if (S.n && S.wave === S.of) this.chiefs(); if (last) { const [dx, dz] = DIR[S.lanes[0] ?? 0]!, q = g.solid(HX + dx * 21, HZ + dz * 18); this.st.winter.arrive(q.x, q.z); }
    g.ev("wave", HX, HZ, { p: S.wave }); if (S.of === 3 && S.wave === 1 && !this.st.F("sootpeace")) this.mags(); if (S.wave >= Math.min(3, S.of - 1) && this.st.F("dagny_ally")) this.muster(S.wave); if (S.wave >= 2) this.turnOut();
  }
  /** The last thing up the road on some nights has a name, and is in no hurry. */
  private chiefs() {
    const g = this.g, S = this.on!, L: [string, string, number][] = []; if (S.tw.includes("dogs")) L.push(["alpha", "White Tooth", 1.6]); if (S.tw.includes("tally")) L.push(["warden", "The Tally-man", 3.6]); if (S.tw.includes("aunt")) L.push(["snuffer", "Candle Aunt", 4.2]);
    L.forEach(([k, name, hp], i) => { const [dx, dz] = DIR[S.lanes[i] ?? i]!, q = g.solid(HX + dx * 25, HZ + dz * 21), f = this.st.addFoe(k, q.x, q.z); f.name = name; f.scale = 1.55; f.lvl += 2; f.max *= hp * (1 + 0.35 * (g.players.length - 1)); f.hp = f.max; f.pmax *= 1.8; f.poise = f.pmax; f.rime = 60; if (f.ai) f.ai.mem.hearth = 1; g.ev("roar", q.x, q.z, { id: f.id }); });
  }
  /** Two-thirds down, and again at one. */ private called = new Map<number, number>();
  private calls(L: Actor[]) { for (const m of L) if (m.scale >= 1.5 && m.name) { const n = this.called.get(m.id) ?? 0, f = m.hp / m.max; if (n < 2 && f < (n ? 0.34 : 0.67)) { this.called.set(m.id, n + 1); chiefCall(this.g, m, (k, x, z) => { const a = this.st.addFoe(k, x, z); if (a.ai) a.ai.mem.hearth = 0; return a; }); } } }
  /** Nessa, up her ladder. */
  private arrowT = 0;
  private tower(dt: number, L: Actor[]) { const g = this.g; if ((this.arrowT -= dt) > 0) return; this.arrowT = 2.4; let b: Actor | null = null, bd = 24; for (const m of L) { const d = dist(m.x, m.z, TOWER.x, TOWER.z); if (d < bd && d > 2 && m.act !== "buried") { bd = d; b = m; } } if (!b) return; const T = 0.25 + bd / 30, w = { ...b, x: TOWER.x, z: TOWER.z, r: 0, team: Team.Players, id: 0 } as Actor; g.shoot("bolt", w, angOf(b.x + b.vx * T * 0.6 - TOWER.x, b.z + b.vz * T * 0.6 - TOWER.z), 30, { dmg: 15 + this.on!.grade * 3, life: 1.1 }); g.ev("twang", TOWER.x, TOWER.z); }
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
    if (S.phase === "fight" && !S.rung && has(this.g, "chime")) at("s:b", "post", "Ring the chapel bell", 120.7, 134.4, 2, 2, 0.2); if (S.hp < 95) at("s:f", "post", "Bank the great fire (1 coal)", HX, HZ, 3.6, 3.4, 0.4);
  }
  use(p: Actor, id: string) {
    const S = this.on, g = this.g, pl = p.pl!; if (!S) return; const pay = (n: number) => { if (pl.coals < n) { g.ev("empty", p.x, p.z, { id: p.id }); return false; } pl.coals -= n; return true; };
    if (id === "s:b") { if (S.rung) return; S.rung = 1; g.ev("chapel", 120.7, 134); for (const m of this.foes()) { m.vx = m.vz = 0; g.setAct(m, "stagger", m.scale > 1.5 ? 2.5 : 5); } return; }
    if (id === "s:f") { if (pay(1)) { S.hp = Math.min(100, S.hp + 12); g.ev("brazier", HX, HZ - 1.4); } return; }
    const q = S.posts[+id.slice(2)]; if (!q) return; if (q.s === 0) { if (pay(1)) { q.s = 1; g.ev("brazier", q.x, q.z); g.heat.add(q.x, q.z, 3, 0.6); } }
    else if (q.s === 1) { if (pay(3)) { const [dx, dz] = DIR[S.posts.indexOf(q)]!, d = g.spawn("firedog", q.x + dx * 1.3, q.z + dz * 1.3, { owner: p.id, face: angOf(q.x - HX, q.z - HZ), hp: 170, max: 170, dur: 99, team: Team.Players }); d.ai = undefined; q.s = 2; q.dog = d.id; g.ev("plant", q.x, q.z); } }
    else { const d = g.get(q.dog); if (d && pay(1)) { d.hp = d.max; g.ev("brazier", q.x, q.z); } }
  }
  /** A night lost is said in the middle of the picture, with how far they got. */
  private lostCard(wave: number, of: number, s: string) { const N = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight"], n = Math.max(0, wave - 1); this.g.ev("place", HX, HZ, { s: `The fire guttered|You held ${N[n] ?? n} of ${N[of] ?? of}.`, q: 1 }); this.st.beat(3.4, () => this.st.toast(s)); }
  end(won: boolean) {
    const g = this.g, S = this.on, st = this.st; if (!S) return; st.works.end(); this.on = null; g.flags.stopclock = 0; const short = S.of === 3; if (!short && !S.win) { if (S.n === nextNight(g)) g.flags.nightbest = won ? 0 : Math.max(g.flags.nightbest ?? 0, S.wave - 1); if (has(g, "timber")) for (let i = 0; i < 8; i++) if (g.flags["k" + i]) g.flags["kh" + i] = 100; } for (const m of this.foes()) g.kill(m, null, "melt"); for (const q of g.squads) if (q.id === "allies") for (const m of q.members) m.gone = true; st.people(); for (const q of S.posts) { const d = g.get(q.dog); if (d) d.gone = true; }
    if (S.win) { g.clock = won ? 6.3 : 7; if (won) st.winter.over(); else { g.flags.wb = Math.max(g.flags.wb ?? 0, S.wave); st.winter.gone(); const out = st.winter.lost(); this.lostCard(S.wave, S.of, `${out ? `He put the ${out} out on his way past. Light it, and ring the bell again. It cost the winter something too: it will not lean so hard.` : "Somebody got to it with a shovel. Ring the bell again when you are ready."}${S.wave > 2 ? " What you beat back stays beaten." : ""}`); } }
    else if (won && short) { g.clock = 6; g.flags.short_done = 1; st.give("scrip", 6); st.give("bogiron", 2); st.toast("Dawn, and every door in Hob opens at once."); for (const p of g.players) st.offer(p); st.later("hn_after"); }
    else if (won && S.n < nextNight(g)) { g.clock = 6; st.give("scrip", 5 + (g.flags.nights ?? 1)); st.give("bogiron", 2); st.toast(`Dawn, again. ${5 + (g.flags.nights ?? 1)} scrip, and nobody writes it on the door.`); }
    else if (won) { g.clock = 6; g.flags.nights = S.n; st.give("bogiron", 2 + Math.min(4, S.n)); st.give("scrip", pay(S.n)); st.giveFit(g.rng.pick(Object.keys(FITS).filter((k) => !FITS[k]!.own))); st.toast(g.flags.nights === 1 ? "Dawn. Every door in Hob opens at once." : `Dawn. That is ${g.flags.nights} Long Nights, and ${pay(S.n)} scrip. Pip has chalked it on the door.`); if (tempers(S.n)) for (const p of g.players) st.offer(p); }
    else { const n = Math.max(0, S.wave - 1); if (n) st.give("scrip", n); this.lostCard(S.wave, S.of, `Somebody got to it with a shovel before it died${n ? `, and Hob found you ${n} scrip` : ""}.`); }
    g.ev("siegeend", HX, HZ, { p: won ? 1 : 0 }); g.ev("save", 0, 0);
  }
}
