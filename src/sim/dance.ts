import type { Game } from "./game";
import type { Story } from "./story";
import type { Node } from "./text";
import { Actor, Cmd, Team } from "./types";
import { B } from "./types";
import { TAU, angDiff, angOf, clamp, damp, dampAng, dist, hash, hyp, lerp, sat } from "../core/math";
import { has } from "./gifts";
import { DEN } from "./map";

/**
 * The dance at midsummer. Isolde calls a figure on four beats, the ring answers it on the next four, and every step that
 * lands on the beat brings somebody else out of their house. There are forty-two people in Hob, and it is possible to get all of them.
 */
export type Step = "in" | "out" | "left" | "right" | "clap" | "-";
export interface Figure { n: string; say: string; t: number; b: number; s: [Step[], Step[]]; pair: boolean; last?: boolean }
export interface Beat { t: number; f: number; i: number; k: [Step, Step] }
/** 0 not yet, 1 missed, 2 near enough, 3 good, 4 on it. */
export interface Dancer { role: 0 | 1; res: number[]; run: number; k: Step | "x"; at: number }
export interface Dance { t: number; n: number; figs: Figure[]; beats: Beat[]; R: Record<number, Dancer>; o: number[]; i: number[]; edge: number[]; warm: number; count: number; over: number; end: number; with: string }

export const FIRE = { x: 128, z: 141 }, OUTER = 5.85, INNER = 4.15, WINDOW = 0.21;
type P = [string, string, Step[], Step[]?];
const I: Step = "in", O: Step = "out", L: Step = "left", R: Step = "right", C: Step = "clap", N: Step = "-";
const ONE: P[] = [
  ["In and Out", "In. And out. And in. And clap.", [I, O, I, C]], ["The Miller", "Left, and left. And right. And clap.", [L, L, R, C]], ["Round the Kettle", "Left. Right. Left. Clap.", [L, R, L, C]],
  ["The Wet Boot", "Out! In. Out! And clap.", [O, I, O, C]], ["Mind the Step", "In, clap. Out, clap.", [I, C, O, C]], ["The Late Husband", "Right, and right. In. Clap.", [R, R, I, C]],
];
const TWO: P[] = [
  ["The Saw", "One goes in, and one goes out. And change!", [I, O, I, O], [O, I, O, I]], ["Pass the Salt", "Cross over. Clap. Cross back. Clap.", [R, C, L, C], [L, C, R, C]], ["The Argument", "You. Then you. Then you. Then you.", [C, N, C, N], [N, C, N, C]],
  ["The Married Couple", "In. In. Out. Out. And don't look at each other.", [I, N, O, N], [N, I, N, O]], ["The Narrow Bed", "One left, one right. And both in. And clap.", [L, R, I, C], [R, L, I, C]],
];
const THREE: P[] = [
  ["Everybody's Aunt", "Left! Clap, clap! Right!", [L, C, C, R]], ["Dagny's Left Foot", "Left, left, left. Oh, right, then.", [L, L, L, R]], ["The Goat", "In! In! Clap! OUT!", [I, I, C, O]],
  ["The Long Winter", "Out. And out. And in. And IN.", [O, O, I, I]], ["The Quarrel in the Bakery", "In and clap! Out and clap! And change!", [I, C, O, C], [O, C, I, C]], ["The Ferry", "Left with the oar. Right with the oar. All in. All out.", [L, R, I, O], [R, L, I, O]],
];
export const VERSES = [0.6, 0.52, 0.455], LEAD = 4.2;
export function compose(n: number, seed: number): { figs: Figure[]; beats: Beat[]; end: number } {
  const figs: Figure[] = [], beats: Beat[] = []; let t = LEAD; const pick = (A: P[], k: number, s: number) => { const L = A.slice(), o: P[] = []; for (let i = 0; i < k; i++) o.push(L.splice(Math.floor(hash(seed + i * 7, s, 5) * L.length) % L.length, 1)[0]!); return o; };
  // The very first figure anybody is ever asked for is always the easy one.
  const V = [n ? pick(ONE, 3, 1) : [ONE[0]!, ONE[1]!, ONE[4]!], pick(TWO, 4, 2), pick(THREE, 4, 3)];
  V.forEach((L, v) => { const b = VERSES[v]!; if (v) t += b * 4; for (const [name, say, s, s2] of L) { figs.push({ n: name, say, t, b, s: [s, s2 ?? s], pair: !!s2 }); for (let i = 0; i < 4; i++) beats.push({ t: t + (4 + i) * b, f: figs.length - 1, i, k: [s[i]!, (s2 ?? s)[i]!] }); t += b * 8; } });
  const b = 0.43, s: Step[] = [C, C, C, C, C, C, C, I]; t += b * 4; figs.push({ n: "All the Way Round", say: "Clap till I tell you, and then everybody IN!", t, b, s: [s, s], pair: false, last: true }); for (let i = 0; i < 8; i++) beats.push({ t: t + (4 + i) * b, f: figs.length - 1, i, k: [s[i]!, s[i]!] }); return { figs, beats, end: t + 12.6 * b };
}
/** Where the tune is, in beats, for everything that nods along to it. */
export function beatAt(d: Dance): { b: number; u: number; f: number; k: number } {
  let f = -1; for (let i = 0; i < d.figs.length; i++) if (d.t >= d.figs[i]!.t - d.figs[i]!.b * 4) f = i; const F = d.figs[Math.max(0, f)]!, k = (d.t - F.t) / F.b; return { b: F.b, u: k - Math.floor(k), f, k: Math.floor(k) };
}
const stepOf = (c: Cmd): Step => { if (c.b & B.strike) return "clap"; const l = hyp(c.mx, c.mz); if (l < 0.5) return "-"; return Math.abs(c.mx) > Math.abs(c.mz) ? (c.mx < 0 ? "left" : "right") : c.mz < 0 ? "in" : "out"; };
const NAMED = ["bettany", "mags", "una", "tam", "nessa", "vesper", "pip", "dagny", "corrie"];
/** How often each of them gets it wrong, and what they have to say about it. */
const FEET: Record<string, [number, string[]]> = {
  tam: [0.22, ["Sorry! Sorry. Other way.", "I had it a minute ago.", "Which one's left?"]], bettany: [0.08, ["Ooh, mind.", "Budge up, love.", "Haven't laughed like this since the oven."]], mags: [0.16, ["That was somebody's foot!", "LEFT! No. LEFT!", "I don't do it small."]], una: [0.05, ["Boards are holding.", "Hm. Good timber, that."]], pip: [0.14, ["I did it early! I did it before everybody!", "Is it always this many people?", "Again! Do that one again!"]], nessa: [0, ["Mm.", "I'm counting. Don't talk to me."]], vesper: [0.06, ["I think I'm smiling. Is it all right?", "They rang for this one, once."]], dagny: [0.2, ["Whose idea was a left foot?", "If any of mine are laughing, I'll know."]], corrie: [0.1, ["My mum said there was a dance. I thought she made it up."]],
};
const RATE: [number, string, string][] = [[0.92, "Eleven years, and not a foot wrong.", "gold"], [0.75, "They'll be talking about it in the Seam.", ""], [0.55, "Hob has seen worse, and married them.", ""], [0.3, "It was recognisably a dance.", ""], [-1, "Nobody was hurt.", ""]];
export const rating = (w: number) => RATE.find((q) => w >= q[0])!;
export const FULL = 42;

export class Ball {
  on: Dance | null = null; private prev: Record<number, Step> = {}; private extra: number[] = []; private queue: string[] = []; private rung = -9; private said = 0; private last = { warm: 0, count: 0, who: "" };
  constructor(private st: Story, private g: Game) {}
  start(who = "") {
    const g = this.g, st = this.st, n = g.flags.danced ?? 0, C = compose(n, 11 + n * 31), pl = g.players.filter((p) => !p.pl!.away); st.dlg = null; for (const p of g.players) if (p.act === "down") p.act = "idle"; for (const a of g.actors) a.say = undefined; g.clock = 20.4; g.flags.stopclock = 1; g.projs = []; g.zones = []; for (const q of g.squads) for (const m of q.members) if (!m.boss && dist(m.x, m.z, FIRE.x, FIRE.z) < 34) m.gone = true;
    const folk = g.actors.filter((a) => a.npc && !a.gone && a.kind === "npc" && NAMED.includes(a.npc) && dist(a.x, a.z, 128, 143) < 60); this.extra = [];
    // Everybody who lives a long walk away has made it.
    for (const k of ["nessa", "vesper"]) if (!folk.some((a) => a.npc === k) && (k !== "vesper" || g.flags.abbot_done)) { const a = g.actors.find((q) => q.npc === k && !q.gone); if (a) folk.push(a); }
    const mate = pl.length === 1 ? (who === "suet" ? st.dog : who === "marrow" ? g.actors.find((a) => a.npc === "marrow") : folk.find((a) => a.npc === who)) ?? folk[0] : undefined, rest = folk.filter((a) => a !== mate);
    const d: Dance = this.on = { t: 0, n, ...C, R: {}, o: [...pl.map((p) => p.id), ...(mate ? [mate.id] : []), ...rest.map((a) => a.id)], i: [], edge: [], warm: 0, count: 0, over: 0, with: who }; pl.forEach((p, i) => (d.R[p.id] = { role: (i % 2) as 0 | 1, res: C.beats.map(() => 0), run: 0, k: "-", at: -9 }));
    this.queue = []; const W = [0, 1, 2, 3, 4].filter((i) => g.flags["w" + i]).map((i) => "w" + i), S = g.flags.dagny_gone ? 0 : 5, out = 28 - d.o.length, inn = FULL - 1 - 28 - W.length - S; const v: string[] = []; for (let i = 0; i < out; i++) v.push("v" + i); const kids: string[] = []; for (let i = 0; i < inn; i++) kids.push("k" + i);
    const late = [...W, ...Array.from({ length: S }, (_, i) => "s" + i)]; for (let i = 0; i < 60; i++) { if (v.length && i % 3 !== 1) this.queue.push(v.shift()!); else if (kids.length && i < 14) this.queue.push(kids.shift()!); else if (i > 13 && late.length) this.queue.push(late.shift()!); else if (v.length) this.queue.push(v.shift()!); else if (kids.length) this.queue.push(kids.shift()!); } this.queue.push(...late, ...v, ...kids);
    for (const id of [...d.o]) { const a = g.get(id)!, q = spot(d, a.id)!; a.x = q.x; a.z = q.z; a.y = g.map.height(a.x, a.z); a.vx = a.vz = a.kx = a.kz = a.alt = 0; a.face = q.f; g.setAct(a, "idle"); if (a.pl) { a.pl.use = null; a.pl.combatT = 9; } }
    const m = g.actors.find((a) => a.npc === "marrow"); if (m && m !== mate) { m.x = 129.1; m.z = 143.3; m.y = g.map.height(m.x, m.z); m.face = 0; } if (st.dog && who !== "suet") { st.dog.x = 125.6; st.dog.z = 148.6; } d.count = d.o.length + 1; this.rung = -9; this.said = 0; this.prev = {}; for (const p of pl) this.prev[p.id] = stepOf(p.pl!.cmd); g.ev("wipe", 0, 0); g.ev("dancestart", FIRE.x, FIRE.z); if (m) g.bark(m, "Take hands. Watch me, and then do it back.", 3.6);
  }
  step(dt: number) {
    const d = this.on, g = this.g; if (!d) return; if (g.client) { d.t += dt; return; } const t0 = d.t; d.t += dt; if (!g.players.some((p) => d.R[p.id])) { this.stop(); return; }
    const m = g.actors.find((a) => a.npc === "marrow"), q = beatAt(d), win = (p: Actor) => WINDOW * (p.pl!.ease < 0.9 ? 1.25 : p.pl!.ease > 1.1 ? 0.8 : 1) * Math.min(1, q.b / 0.5 + 0.1);
    // The band is told a little early, so that it is never late.
    { const F = d.figs[Math.max(0, q.f)]!, ahead = 0.24, k = Math.floor((d.t + ahead - F.t) / F.b), g2 = q.f * 100 + k; if (q.f >= 0 && k < 13 && this.rung !== g2 && d.t < d.end) { this.rung = g2; const nx = d.figs[q.f + 1]; if (!nx || F.t + k * F.b < nx.t - nx.b * 4 - 0.02) g.ev("band", FIRE.x, FIRE.z, { p: k, a: Math.max(0, F.t + k * F.b - d.t), y: F.b, q: q.f, s: F.last ? "last" : k < 0 ? "wait" : k < 4 ? "call" : "all" }); } }
    d.figs.forEach((F, i) => { const at = F.t - F.b * 1.2; if (t0 < at && d.t >= at) { if (m) g.bark(m, F.say, F.b * 5.5); g.ev("figure", 0, 0, { p: i }); } });
    // Steps.
    for (const p of g.players) {
      const M = d.R[p.id]; if (!M) continue; const s = stepOf(p.pl!.cmd), was = this.prev[p.id] ?? "-"; this.prev[p.id] = s; if (s !== "-" && s !== was && !d.over) {
        let b = -1, e = 9; d.beats.forEach((o, i) => { const x = Math.abs(o.t - d.t); if (o.k[M.role] !== "-" && !M.res[i] && x < e && x < win(p)) { e = x; b = i; } }); M.k = s; M.at = d.t;
        if (b >= 0) { const o = d.beats[b]!, good = o.k[M.role] === s, r = !good ? 1 : e < 0.07 ? 4 : e < 0.125 ? 3 : 2; M.res[b] = r; if (good) { M.run++; this.warm(r); } else { M.run = 0; M.k = "x"; this.oops(p); } g.ev("dstep", p.x, p.z, { id: p.id, p: r, a: M.run, s }); }
        else g.ev("dstep", p.x, p.z, { id: p.id, p: 0, s });
      }
      d.beats.forEach((o, i) => { if (!M.res[i] && o.k[M.role] !== "-" && d.t > o.t + win(p)) { M.res[i] = 1; M.run = 0; M.k = "x"; M.at = d.t; g.ev("dstep", p.x, p.z, { id: p.id, p: 1 }); } });
    }
    // Somebody else comes out of their house.
    const want = d.o.length + d.i.length + 1, goal = 12 + Math.floor(sat(d.warm / 0.82) * (FULL - 12)); if (this.queue.length && want < Math.min(FULL, Math.max(goal, d.count))) this.join(this.queue.shift()!); d.count = d.o.length + d.i.length + 1;
    if (d.warm > 0.62 && d.edge.length < 4 && g.rng.chance(dt * 1.5)) this.wolf();
    if (d.t > this.said && !d.over && q.f >= 0) { this.said = d.t + g.rng.range(3.5, 6); const L = d.o.map((id) => g.get(id)).filter((a) => a?.npc && FEET[a.npc]) as Actor[]; if (L.length) { const a = g.rng.pick(L); g.bark(a, g.rng.pick(FEET[a.npc!]![1]), 2); } }
    if (!d.over && d.t > d.end) { d.over = d.t; g.ev("danceend", FIRE.x, FIRE.z, { p: d.count, a: d.warm }); const [, s] = rating(d.warm); g.ev("place", 0, 0, { s: `${d.count === FULL ? "All forty-two" : d.count + " of forty-two"}|${s}` }); const L = d.o.map((id) => g.get(id)).filter((a) => a?.npc && FEET[a.npc]) as Actor[]; for (const a of L.slice(0, 4)) g.bark(a, g.rng.pick(["Again!", "HA!", "Oh, my knees.", "Hob! HOB!", "Who trod on me? Do it again."]), 3); } if (d.over && d.t > d.over + 5.5) this.stop();
  }
  private warm(r: number) { const d = this.on!, all = Object.values(d.R).reduce((s, q) => s + d.beats.filter((b) => b.k[q.role] !== "-").length, 0); d.warm = Math.min(1, d.warm + [0, 0, 0.72, 0.95, 1.03][r]! / Math.max(1, all)); }
  private oopsAt = -9;
  private oops(p: Actor) { const g = this.g; if (g.time - this.oopsAt < 4) return; this.oopsAt = g.time; const o = g.players.find((q) => q !== p && this.on!.R[q.id]); if (o && g.rng.chance(0.6)) g.bark(o, g.rng.pick(["That's MY foot.", "Other left.", "You're doing a different dance.", "Just follow me. No. Don't."]), 1.8); else g.bark(p, g.rng.pick(["Sorry.", "I meant that.", "Which—", "Ow. That was me."]), 1.6); }
  private join(k: string) {
    const g = this.g, d = this.on!, n = +k.slice(1), W = k[0] === "w", S = k[0] === "s"; const from: [number, number][] = W ? [[126.5, 124], [129.5, 124]] : S ? [[111, 141], [111, 143]] : [[119.5, 134], [137.5, 135], [119, 150], [138, 151.5], [128, 155], [143, 144]]; const [x, z] = from[n % from.length]!; let a: Actor;
    if (S) a = g.spawn("ganger", x, z, { team: Team.Folk, look: n * 3 + 1 }); else a = g.spawn("npc", x, z, { npc: k, team: Team.Folk, name: W ? undefined : "Somebody from Hob", r: 0.38, scale: k[0] === "k" ? 0.62 + (n % 3) * 0.06 : 0.94 + (n % 4) * 0.04 }); a.ai = undefined; this.extra.push(a.id); (W || S || k[0] === "k" ? d.i : d.o).push(a.id); g.ev("joins", x, z, { id: a.id, p: d.o.length + d.i.length + 1 });
    if (W && n === 0) g.bark(a, "Is it midsummer?", 3.4); else if (S && n === 0) g.bark(a, "We heard a noise. Is there beer?", 3); else if (k === "k0") g.bark(a, "I'm not in bed!", 2.6);
  }
  private wolf() { const g = this.g, d = this.on!, n = d.edge.length, a0 = [2.35, -2.3, 1.95, -1.9][n]!, big = n === 0 && (g.flags.fed ?? 0) > 0 && !g.actors.some((q) => q.kind === "hunger" && dist(q.x, q.z, DEN.x, DEN.z) > 30); const a = g.spawn("wolf", FIRE.x + Math.sin(a0) * 15, FIRE.z + Math.cos(a0) * 13, { team: Team.Folk, scale: big ? 1.7 : 1 }); a.ai = undefined; a.face = a0 + Math.PI; this.extra.push(a.id); d.edge.push(a.id); g.ev("howlfar", a.x, a.z); }
  stop() {
    const g = this.g, d = this.on, st = this.st; if (!d) return; this.on = null; g.flags.stopclock = 0; g.clock = 21.8; for (const id of this.extra) { const a = g.get(id); if (a) a.gone = true; } this.extra = []; for (const id of d.o) { const a = g.get(id); if (a) { a.alt = 0; g.setAct(a, "idle"); } } st.people(); g.ev("wipe", 0, 0); this.last = { warm: d.warm, count: d.count, who: d.with }; if (!d.over) return;
    const first = !g.flags.danced, W = Math.round(d.warm * 100); g.flags.danced = (g.flags.danced ?? 0) + 1; g.flags.dancebest = Math.max(g.flags.dancebest ?? 0, W); g.flags.dancefull = Math.max(g.flags.dancefull ?? 0, d.count); const day = Math.floor(g.time / 60); if (first || (g.flags.dancedat ?? -99) < day - 8) { g.flags.dancedat = day; st.give("scrip", first ? 20 : Math.round(4 + d.warm * 8)); } if (first) { st.giveFit("shoes"); for (const p of g.players) st.offer(p); } st.later(first ? "dance_after" : "dance_more"); g.ev("save", 0, 0);
  }
  /** Lines for afterwards, about how it really went. */
  verdict(): [string, string][] { const w = this.last.warm, c = this.last.count; return [["pip", c >= FULL ? "Forty-two. That's everybody. I counted twice, and then I counted me." : `${c}. I counted. There's ${FULL - c} still in their houses with the lamp on, pretending they didn't hear.`], ["marrow", rating(w)[1]]]; }
}
/** Which way this one is facing, and where their feet go, at this moment of the dance. */
export function spot(d: Dance, id: number): { x: number; z: number; f: number; a: number; r: number; role: 0 | 1; out: boolean } | null {
  let n = d.o.indexOf(id); const out = n >= 0; if (!out) n = d.i.indexOf(id); if (n < 0) return null; const L = out ? Math.max(9, d.o.length) : Math.max(8, d.i.length), k = (n % 2 ? (n + 1) / 2 : -n / 2) - 0.5, gap = Math.min(TAU / L, 0.52), wide = TAU / L; void wide; let a = out ? k * gap : (n / L) * TAU + 0.3; const role = (n % 2) as 0 | 1, F = d.figs[d.figs.length - 1]!, u = sat((d.t - (F.t + 3.4 * F.b)) / (F.b * 8)); a += (out ? 1 : -1) * TAU * (u * u * (3 - 2 * u)); return { a, r: out ? OUTER : INNER, x: FIRE.x + Math.sin(a) * (out ? OUTER : INNER), z: FIRE.z + Math.cos(a) * (out ? OUTER : INNER), f: a + Math.PI, role, out };
}
const wrong = (id: number, i: number, k: number) => hash(id * 13, i * 3, 7) < k;
/** Puts one dancer where the figure says. Runs for hosts and for guests' own heroes alike. */
export function dancing(g: Game, a: Actor, dt: number): boolean {
  const d = g.story.ball?.on; if (!d) return false; if (a.say && !g.client && (d.edge.includes(a.id) || a.npc === "marrow" || spot(d, a.id)) && (a.say.t -= dt) <= 0) a.say = undefined; if (d.edge.includes(a.id)) { a.vx = a.vz = 0; a.face = angOf(FIRE.x - a.x, FIRE.z - a.z); a.alt = 0; return true; }
  if (a.npc === "marrow" && !d.o.includes(a.id)) { caller(g, d, a, dt); return true; } const S = spot(d, a.id); if (!S) return false; const q = beatAt(d), M = d.R[a.id], mem = ((a as any).dn ??= { a: S.a, r: 0, dr: 0, da: 0, in: a.pl || dist(a.x, a.z, S.x, S.z) < 1 ? 1 : 0, b: -99 }) as { a: number; r: number; dr: number; da: number; in: number; b: number }; if (d.t < 0.2) { mem.a = S.a; mem.in = 1; mem.dr = mem.da = 0; }
  // Which step they are on: their own if somebody is driving, the figure's if nobody is, and now and then the wrong one.
  let k: Step | "x" | "u" = "-", since = 9; const flip: Record<string, Step> = { in: "out", out: "in", left: "right", right: "left", clap: "clap", "-": "-" };
  if (M) { k = M.k; since = d.t - M.at; } else { const off = a.npc === "pip" ? 0.09 : ((a.id * 37) % 7) * 0.008, er = FEET[a.npc ?? ""]?.[0] ?? 0.06; for (let i = d.beats.length - 1; i >= 0; i--) { const o = d.beats[i]!; if (o.t - off <= d.t) { if (o.k[S.role] === "-") { if (d.t - o.t > q.b) break; continue; } k = o.k[S.role]!; since = d.t - o.t + off; if (wrong(a.id, i + d.n * 50, er)) k = flip[k]!; break; } } }
  if (d.over) { k = "u"; since = (d.t - d.over + ((a.id * 0.31) % 0.4)) % 0.62; } else if (since > q.b * 1.05) k = "-"; const near = S.out ? 1 : 0.6, dr = k === "in" ? -0.95 * near : k === "out" ? 0.6 * near : 0, da = k === "left" ? -0.19 : k === "right" ? 0.19 : 0; mem.dr = damp(mem.dr, dr, 13, dt); mem.da = damp(mem.da, da, since < q.b ? 12 : 5, dt); mem.a += clamp(angDiff(mem.a, S.a), -1, 1) * Math.min(1, dt * (d.t > d.figs[d.figs.length - 1]!.t ? 12 : 2.4)); 
  const ang = mem.a + mem.da, rad = S.r + mem.dr, x = FIRE.x + Math.sin(ang) * rad, z = FIRE.z + Math.cos(ang) * rad;
  if (mem.in < 1) { const D = dist(a.x, a.z, x, z), v = 6.4; if (D < 0.35) mem.in = 1; else { const w = angOf(x - a.x, z - a.z), rr = hyp(a.x - FIRE.x, a.z - FIRE.z), push = rr < 3 ? 1 : 0; a.vx = Math.sin(w) * v; a.vz = Math.cos(w) * v; a.x += a.vx * dt + (push ? (a.x - FIRE.x) * dt * 3 : 0); a.z += a.vz * dt + (push ? (a.z - FIRE.z) * dt * 3 : 0); a.y = damp(a.y, g.map.height(a.x, a.z), 20, dt); a.face = dampAng(a.face, w, 12, dt); a.speed = v; if (a.act !== "idle") g.setAct(a, "idle"); a.t += dt; return true; } }
  a.vx = a.vz = a.kx = a.kz = 0; a.speed = 0; a.x = x; a.z = z; a.y = damp(a.y, g.map.height(x, z), 26, dt); a.inv = Math.max(a.inv, 0.3); const pal = d.o[0] === a.id ? d.o[1] : d.o[1] === a.id ? d.o[0] : 0, P2 = pal ? g.get(pal) : null; a.face = dampAng(a.face, k === "clap" && P2 ? angOf(P2.x - a.x, P2.z - a.z) * 1 : ang + Math.PI, 16, dt); a.alt = Math.max(0, k === "u" ? Math.sin(sat(since / 0.42) * Math.PI) * 0.5 : k !== "-" && k !== "x" && since < 0.22 ? Math.sin((since / 0.22) * Math.PI) * 0.16 : 0); a.va = 0;
  const mv = k === "in" ? "i" : k === "out" ? "o" : k === "left" ? "l" : k === "right" ? "r" : k === "clap" ? "c" : k === "x" ? "x" : k === "u" ? "u" : "b", bar = k === "-" ? q.f * 40 + q.k : Math.round((d.t - since) * 50) + 100000; if (a.act !== "dance" || a.mv !== mv || mem.b !== bar) { mem.b = bar; g.setAct(a, "dance", q.b, mv); } a.t += dt; if (a.pl) { a.pl.use = null; a.pl.combatT = 9; } return true;
}
/** She calls it, and does it as she calls it, so that you can see what she means. */
function caller(g: Game, d: Dance, a: Actor, dt: number) {
  const q = beatAt(d), F = d.figs[Math.max(0, q.f)]!, k = q.f >= 0 && q.k >= 0 && q.k < 4 && !F.last ? F.s[0][q.k]! : "-", dx = k === "left" ? -0.55 : k === "right" ? 0.55 : 0, dz = k === "in" ? -0.6 : k === "out" ? 0.55 : 0; a.x = damp(a.x, 129.1 + dx, 12, dt); a.z = damp(a.z, 143.35 + dz, 12, dt); a.y = damp(a.y, g.map.height(a.x, a.z), 20, dt); a.vx = a.vz = a.speed = 0; a.face = dampAng(a.face, 0, 10, dt); const mv = d.over ? "u" : k === "in" ? "o" : k === "out" ? "i" : k === "left" ? "r" : k === "right" ? "l" : k === "clap" ? "c" : "b", bar = q.f * 40 + q.k, m = a as any; if (a.act !== "dance" || m.dnb !== bar) { m.dnb = bar; g.setAct(a, "dance", q.b, mv); } a.alt = Math.max(0, q.u < 0.4 && k !== "-" ? Math.sin((q.u / 0.4) * Math.PI) * 0.12 : 0); a.t += dt;
}
void lerp;

export const DNODES: Record<string, Node> = {
  dance_ask: { l: (s) => (s.F("danced") ? [["marrow", "It's midsummer until I say it isn't. That's what the ration book is for."]] : [["marrow", "I was the one who called it, before. I was good. I had a green dress, and a voice like a gate."], ["marrow", "I call four, and you do them back. In is towards the fire. The rest of it is only not falling over."], ["marrow", "Do it well, and they'll come out. They won't be able to help it. There are forty-two of us, and I've not seen them all in one place since it froze."]]), c: [{ t: "Tonight. Strike up.", go: "dance_who", big: true }, { t: "Another night." }] },
  dance_who: { l: (s) => (s.g.players.length > 1 ? [["marrow", "You two stand together, where I can see your feet."]] : [["marrow", "You'll want somebody to stand next to. Some of the figures are for two."]]), c: [{ t: "We're ready.", if: (s: Story) => s.g.players.length > 1, do: (s: Story) => s.ball.start() }, ...[["Suet. Obviously.", "suet"], ["Bettany.", "bettany"], ["Mags.", "mags"], ["Nessa. She'll be good.", "nessa"], ["Tam. He'll be terrible.", "tam"]].map(([t, w]) => ({ t: t!, if: (s: Story) => s.g.players.length === 1 && (w === "suet" ? !!s.dog : s.g.actors.some((a) => a.npc === w && !a.gone)), do: (s: Story) => s.ball.start(w!) }))] },
  dance_after: { l: (s) => [...s.ball.verdict(), ["none", "Somebody puts a shawl round Isolde Marrow. She keeps hold of the hand that did it."], ["marrow", s.F("end_kill") ? "They left a gap in the ring, on the north side. Did you see? Nobody told them to. I'd have liked to thank them, and I hadn't the nerve." : "She was singing. Did you hear it? Under the fiddle, all the way from the Mere. She had the tune before I did."], ["marrow", "I stopped it because I thought we couldn't afford it. Eleven years, and I was wrong about the lamp oil."], ["pip", "Same time tomorrow?"]] },
  dance_more: { l: (s) => s.ball.verdict() },
};
export const danceReady = (g: Game) => has(g, "boards") && !!g.flags.ended && g.mapId === "vale";
