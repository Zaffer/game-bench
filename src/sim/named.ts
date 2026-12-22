import { angDiff, angOf, clamp, dist } from "../core/math";
import type { Game, Hurt } from "./game";
import type { Node } from "./text";
import { Actor, Squad } from "./types";
import { KINDS } from "./data";
import { choose, halt, startAtk, steer, travel } from "./ai";

/**
 * Some of the Hearthless still remember one thing about themselves, and they do it to you.
 * A tale rides on `look` (5000 + index), so it crosses the wire and picks the coat they wear without any new plumbing.
 * flags tl_<id>: 1 met, 2 broken, 3 laid to rest.
 */
export interface Tale { id: string; kind: string; name: string; was: string; hp: number; first: string; say: string[]; end: string }
export const TALES: Tale[] = [
  { id: "lamp", kind: "hollow", name: "Petra Lune", was: "who lit the street", hp: 1.7, first: "She puts out every coal she finds. Her own lantern has been dark for years. Somebody could throw her a light.", say: ["That one's out. And that one.", "Nobody's paid for these."], end: "She did both sides of the street, and she never once sent a bill." },
  { id: "choir", kind: "hollow", name: "Hanna Reeve", was: "who led the choir", hp: 1.7, first: "She counts them in: one, two, three, and on four they all swing. Hit her before four.", say: ["From the top.", "Breathe. And."], end: "Sopranos, she always said, are born and not made. She was an alto." },
  { id: "dogs", kind: "picker", name: "Dov Miller", was: "who was afraid of dogs", hp: 1.5, first: "He throws well, and from a long way off. He has not taken his eyes off Suet.", say: ["Is it friendly?", "Does it. Does it bite?", "Nice. Nice dog. No.", "It's LOOKING at me."], end: "He crossed the road for forty years. Suet has lain down next to him." },
  { id: "bees", kind: "picker", name: "Fenn Abery", was: "who kept bees", hp: 1.6, first: "The bees go to the warmest person. They do not like fire, and they cannot abide smoke.", say: ["Don't flap. They don't like it if you flap.", "They're only cold."], end: "You are supposed to tell the bees. So you do. They settle." },
  { id: "twins", kind: "hollow", name: "Col Aske", was: "one of two", hp: 1.05, first: "The Aske brothers did everything together. If one goes down, the other goes to fetch him.", say: ["Up. Come on. Up.", "Where's he got to?"], end: "They had one coat between them, turn and turn about. Neither of them was ever wearing it." },
  { id: "bowl", kind: "hollow", name: "Grete Bolt", was: "who never lost at skittles", hp: 1.7, first: "She will bowl at anything standing. She does not much mind whose side it is on.", say: ["Mind your ankles.", "Set 'em up again."], end: "There was a shelf of cups. They burned them in the third winter. They were only plate." },
  { id: "duel", kind: "warden", name: "Marshal Oke", was: "who settled things properly", hp: 1.5, first: "One of you, and him. The others will keep back for as long as it is fair. Light blows from the front will not get past him: go heavy, or wait until he has swung.", say: ["If you would.", "Again. Properly."], end: "He never lost one, and he never slept after. He wrote to all of them." },
];
export const taleOf = (a: Actor): Tale | null => (a.look >= 5000 && !a.pl && !a.npc ? TALES[a.look - 5000] ?? null : null);
const F = (g: Game, t: Tale) => g.flags["tl_" + t.id] ?? 0;
export const met = (g: Game) => TALES.filter((t) => F(g, t)).length;
export const settled = (g: Game) => TALES.filter((t) => F(g, t) > 1).length;
let lastAt = new WeakMap<Game, number>();
const M = (a: Actor) => a.ai!.mem;
function dress(g: Game, a: Actor, i: number) { const t = TALES[i]!; a.look = 5000 + i; a.name = t.name; a.max = a.hp = a.max * t.hp; a.pmax *= 1.35; a.poise = a.pmax; a.scale *= 1.08; a.rime = 0; M(a).tale = 1; }
/** One of a big enough crowd turns out to be somebody. */
/** Nobody with a story of their own comes up while the egg is out. There is one story going on. */
const F0 = (g: Game) => !!g.flags.egg_out;
export function promote(g: Game, q: Squad, force?: string) {
  if (!force && (g.tier < 2 || q.members.length < 3 || g.story.siege || F0(g) || q.id === "joss" || q.id.startsWith("~") || q.night || g.time - (lastAt.get(g) ?? -999) < 150 || !g.rng.chance(g.map.indoor ? 0.4 : 0.6))) return; if (g.actors.some((a) => taleOf(a) && !a.dead && !a.gone)) return;
  const has = (k: string) => q.members.find((m) => m.kind === k && m.look < 5000 && m.act !== "buried"); let L = TALES.filter((t) => (force ? t.id === force : F(g, t) < 2) && has(t.kind) && (t.id !== "dogs" || g.story.dog) && (t.id !== "twins" || q.members.filter((m) => m.kind === "hollow" && m.act !== "buried").length > 1)); if (!L.length) return; const fresh = L.filter((t) => !F(g, t)); if (fresh.length) L = fresh;
  const t = g.rng.pick(L), i = TALES.indexOf(t), a = has(t.kind)!; dress(g, a, i); q.leader = a.id; lastAt.set(g, g.time); if (t.id === "twins") { const b = has("hollow"); if (b) { dress(g, b, i); b.name = "Wil Aske"; M(b).bro = a.id; M(a).bro = b.id; } }
}
const note = (g: Game, a: Actor, n: number) => g.ev("note", a.x, a.z, { id: a.id, p: n, s: "her" });
/** What they do instead of what the rest of them do. True when it has decided for them. */
export function stepTale(g: Game, a: Actor, t: Actor | null, dt: number): boolean {
  const T = taleOf(a), q = a.squad; if (!q) return false; const duel = !T && q.state === "fight" && q.members.find((m) => m.look === 5006 && !m.dead && M(m).bow && !M(m).foul);
  if (duel && t) { if (M(a).loose || a.lastHit < 1.5) { M(duel).foul = 1; g.bark(duel, "…As you like, then. All of you.", 2.6); return false; } const o = g.get(duel.ai!.target) ?? t, cx = (duel.x + o.x) / 2, cz = (duel.z + o.z) / 2, an = angOf(a.x - cx, a.z - cz) + 0.1 * Math.sin(g.time * 0.4 + a.id); a.ai!.token = 0; if (steer(g, a, cx + Math.sin(an) * 6.6, cz + Math.cos(an) * 6.6, 2.6, dt, { stopAt: 0.6, face: angOf(cx - a.x, cz - a.z) }) && a.act === "idle" && g.rng.chance(dt * 0.25)) g.setAct(a, "watch", 2); return true; }
  if (!T || q.state !== "fight" || !t) return false; const m = M(a), d = dist(a.x, a.z, t.x, t.z), b = a.ai!;
  if (!m.shown && d < 13 && !g.story.haven(t.x, t.z)) { m.shown = 1; g.ev("named", a.x, a.z, { id: a.id, s: T.id }); if (!F(g, T)) { g.flags["tl_" + T.id] = 1; g.story.toast(T.first); } g.story.named = { t: g.time }; } m.sayT = (m.sayT ?? 2.5) - dt; if (m.sayT <= 0 && d < 13) { m.sayT = g.rng.range(7, 12); if (T.id !== "dogs" && T.id !== "choir") g.bark(a, g.rng.pick(T.say), 2.4); }
  const keep = (R: number, sp = 2.6) => { const an = angOf(a.x - t.x, a.z - t.z) + 0.25 * (a.id % 2 ? 1 : -1); steer(g, a, t.x + Math.sin(an) * R, t.z + Math.cos(an) * R, sp, dt, { face: angOf(t.x - a.x, t.z - a.z) }); };
  switch (T.id) {
    case "choir": {
      const L = q.members.filter((o) => o !== a && !o.dead && o.crack <= 0 && o.frozen <= 0 && o.act !== "buried" && !o.ai!.mem.warmed); if (!L.length) { m.sing = 0; return false; }
      if (m.sing) { halt(a, dt); a.face += clamp(angDiff(a.face, angOf(t.x - a.x, t.z - a.z)), -3 * dt, 3 * dt); if (a.act !== "alert") g.setAct(a, "alert", 9); if (a.lastHit < 0.12) { m.sing = 0; m.next = g.time + 5; g.ev("notebad", a.x, a.z, { id: a.id }); g.setAct(a, "idle"); g.crackOpen(a, 2.6); g.bark(a, "No. No, no. From the TOP.", 2.4); return true; }
        const was = m.beat ?? 0; m.beat = was + dt; const n = Math.floor(m.beat / 0.55), w = Math.floor(was / 0.55); if (n !== w && n < 4) { note(g, a, n === 2 ? 1 : 0); g.ev("ring", a.x, a.z, { p: 2 + n * 1.6 }); for (const o of L) g.ev("ring", o.x, o.z, { p: 1.1 }); }
        for (const o of L) { o.ai!.cd = Math.max(o.ai!.cd, 0.3); o.ai!.token = 0; } if (m.beat >= 2.2) { note(g, a, 1); for (const o of L) { const v = g.get(o.ai!.target) ?? t, e = dist(o.x, o.z, v.x, v.z); if (e > 9 || o.act === "wind" || o.act === "hit") continue; const nm = choose(g, o, v) ?? (e < 3.4 ? Object.keys(KINDS[o.kind]!.atk)[0]! : null); if (nm) startAtk(g, o, nm, v); else { o.ai!.mem.haste = g.time + 2; o.ai!.cd = 0; } } m.sing = 0; m.beat = 0; m.next = g.time + g.rng.range(4.2, 5.6); g.setAct(a, "idle"); } return true; }
      if ((m.next ?? 0) < g.time && d < 12) { m.next ??= 0; m.sing = 1; m.beat = 0; g.bark(a, g.rng.pick(T.say), 1.6); note(g, a, 0); return true; } keep(6.2); return true;
    }
    case "dogs": {
      const o = g.story.dog, e = o ? dist(o.x, o.z, a.x, a.z) : 99; if (o && e < 6.4 && !g.players.every((p) => p.act === "down")) { m.scare = (m.scare ?? 0) + dt; if (a.act === "wind") g.setAct(a, "idle"); b.token = 0; if (m.sayT! < 0 || !m.eek) { m.eek = 1; m.sayT = 2.6; g.bark(a, g.rng.pick(T.say), 2); } const an = angOf(a.x - o.x, a.z - o.z); let gx = a.x + Math.sin(an) * 5, gz = a.z + Math.cos(an) * 5; for (let i = 1; i < 6 && !g.map.walkable(gx, gz, 0.5); i++) { const k = an + (i % 2 ? 1 : -1) * i * 0.4; gx = a.x + Math.sin(k) * 5; gz = a.z + Math.cos(k) * 5; } steer(g, a, gx, gz, 3.9, dt); if (e < 1.7) { m.near = (m.near ?? 0) + dt; if (m.near > 0.5) { m.near = 0; g.crackOpen(a, 3.4); g.bark(a, "All right. All right. All right.", 2.6); } } return true; } m.eek = 0;
      if (b.cd <= 0 && d > 3 && d < 13 && g.map.ray(a.x, a.z, t.x, t.z) > 0.9) { startAtk(g, a, "pelt", t); return true; } keep(8); return true;
    }
    case "bees": {
      let v: Actor | null = null, bs = 0.1; for (const p of g.livePlayers()) { const e = dist(p.x, p.z, m.bx ?? a.x, m.bz ?? a.z), s = g.signature(p) / (1 + e * 0.12); if (e < 16 && s > bs) { bs = s; v = p; } } if (m.bx === undefined) { m.bx = a.x; m.bz = a.z; } const by = m.bz!; m.smoke = Math.max(0, (m.smoke ?? 0) - dt); if (!m.smoke) { const hot = g.projs.some((p) => p.rest && p.kind === "coal" && dist(p.x, p.z, m.bx!, by) < 2.4) || g.heat.at(m.bx, by) > 0.75 || g.zones.some((z) => (z.kind === "steam" || z.kind === "kettle") && dist(z.x, z.z, m.bx!, by) < z.r + 0.8); if (hot) { m.smoke = 5; g.ev("fizzle", m.bx, by); } }
      const to = m.smoke || !v || a.crack > 0 ? a : v, e = dist(to.x, to.z, m.bx, by), sp = Math.min(e, (m.smoke ? 5 : 3.5) * dt); if (e > 0.05) { m.bx += ((to.x - m.bx) / e) * sp; m.bz = by + ((to.z - by) / e) * sp; } if (Math.floor(g.time * 10) !== Math.floor((g.time - dt) * 10)) g.ev("bees", m.bx, m.bz!, { p: m.smoke ? 0.4 : 1 });
      m.sting = (m.sting ?? 0) - dt; if (!m.smoke && m.sting <= 0) for (const p of g.livePlayers()) if (dist(p.x, p.z, m.bx, m.bz!) < 1.15 && p.act !== "dash") { m.sting = 0.5; g.hurt(p, { dmg: 5, poise: 2, dx: 0, dz: 0, by: a, el: "frost", soft: true }); g.ev("singe", p.x, p.z, { id: p.id }); } return false;
    }
    case "twins": {
      const o = g.get(m.bro ?? 0); if (m.grave) { if (a.lastHit < 0.25) m.kneel = 0; if (dist(a.x, a.z, m.gx!, m.gz!) > 1.3) { travel(g, a, m.gx!, m.gz!, 3.4, dt, 1.1, true); return true; } halt(a, dt); if (a.act !== "beg") { g.setAct(a, "beg", 99); g.bark(a, T.say[0]!, 2.4); } m.kneel = (m.kneel ?? 0) + dt; if (Math.floor(m.kneel * 2) !== Math.floor((m.kneel - dt) * 2)) g.ev("ring", m.gx!, m.gz!, { p: 1 + m.kneel * 0.4 }); if (m.kneel > 3.2) { m.grave = 0; m.kneel = 0; m.fetched = (m.fetched ?? 0) + 1; g.setAct(a, "idle"); const n = g.spawn("hollow", m.gx!, m.gz!, { squad: q, lvl: a.lvl }); n.ai = { ...b, mem: {}, home: { ...b.home }, goal: { x: n.x, z: n.z }, path: undefined, token: 0, target: b.target }; dress(g, n, a.look - 5000); n.hp = n.max * 0.6; n.name = a.name === "Col Aske" ? "Wil Aske" : "Col Aske"; M(n).bro = a.id; M(n).shown = 1; M(n).fetched = m.fetched; m.bro = n.id; q.members.push(n); g.setAct(n, "rise", 0.62); g.ev("unbury", n.x, n.z, { id: n.id }); g.bark(n, "Was I long?", 2.2); } return true; } void o; return false;
    }
    case "bowl": if (b.cd <= 0 && d > 2.6 && d < 12 && (m.bowl ?? 0) < g.time && g.map.ray(a.x, a.z, t.x, t.z) > 0.9) { startAtk(g, a, "bowl", t); return true; } if (d > 3.2 || (m.bowl ?? 0) < g.time) { keep(6.4); return true; } return false;
    case "duel": { if (!m.bow) { if (d > 6) return false; if (!m.bowT) { m.bowT = 1.3; g.setAct(a, "beg", 1.3); g.bark(a, T.say[0]!, 2.4); } halt(a, dt); m.bowT -= dt; if (m.bowT <= 0) { m.bow = 1; b.target = t.id; g.setAct(a, "idle"); b.cd = 0.5; } return true; } b.role = "engage"; m.haste = g.time + 1; return false; }
    default: return false;
  }
}
/** Before a blow counts. True when it does not. */
export function parry(g: Game, v: Actor, h: Hurt): boolean {
  const T = taleOf(v); if (!T || !v.ai) return false; const m = M(v);
  if (T.id === "lamp" && h.el === "fire" && h.proj?.kind === "coal" && !m.lit) { m.lit = 1; g.ev("lantern", v.x, v.z); g.bark(v, "Oh. There you are.", 3); m.warm = 100; m.warmed = 1; g.zone("stove", v.x, v.z, 2.6, 14, h.by ?? null); for (const o of v.squad?.members ?? []) if (o !== v && !o.dead && dist(o.x, o.z, v.x, v.z) < 11) { o.lastHit = 9; if (o.act === "wind" || o.act === "hit") g.setAct(o, "idle"); o.ai!.token = 0; o.ai!.mem.warm = Math.max(o.ai!.mem.warm ?? 0, 45); } g.story.toast("The lantern catches, and all of them turn round to look at it."); return true; }
  if (T.id === "duel" && m.bow && !m.foul && h.by?.pl && !h.soft) { if (h.by.id !== v.ai.target && g.players.length > 1) { m.foul = 1; g.bark(v, "…As you like, then. All of you.", 2.6); for (const o of v.squad?.members ?? []) o.ai!.cd = Math.min(o.ai!.cd, 0.4); return false; } }
  return false;
}
/** A brother is down, or somebody with a name is. */
export function fell(g: Game, v: Actor, how: "killed" | "rest") {
  const T = taleOf(v); if (!T || !v.ai) return; const m = M(v); if (T.id === "twins") { const o = g.get(m.bro ?? 0); if (o && !o.dead && !o.gone) { if (how === "rest") { o.ai!.mem.warm = 100; o.ai!.mem.warmed = 1; g.bark(o, "Budge up.", 2.6); return; } if ((o.ai!.mem.fetched ?? 0) < 2 && o.act !== "rest") { o.ai!.mem.grave = 1; o.ai!.mem.gx = v.x; o.ai!.mem.gz = v.z; o.ai!.mem.kneel = 0; if (o.act === "wind") g.setAct(o, "idle"); g.story.toast2("twin", "His brother is coming for him. Do not let him kneel."); } return; } }
  const was = F(g, T); g.flags["tl_" + T.id] = Math.max(was, how === "rest" ? 3 : 2); g.drop("scrip", v.x, v.z, how === "rest" ? 4 : 2); g.drop("coal", v.x, v.z, 2); if (how === "rest" || T.id === "duel" && !m.foul) for (const o of v.squad?.members ?? []) if (T.id === "duel" && o !== v && !o.dead) { o.ai!.mem.warm = 100; o.ai!.mem.warmed = 1; }
  g.story.epitaph(T.id === "twins" ? "Col and Wil Aske" : T.name, T.id === "twins" ? "who did everything together" : T.was, how === "rest" || T.id === "duel" && !m.foul ? T.end : "There was not much left to bury."); if (was < 2 && settled(g) === TALES.length) g.story.later("tale_all"); g.ev("save", 0, 0);
}
export const TNODES: Record<string, Node> = {
  tale_all: { do: (s) => { s.giveFit("ledgerpin"); s.give("scrip", 10); }, l: (s) => { const n = TALES.filter((t) => s.g.flags["tl_" + t.id] === 3).length; return [["pip", "That's all of them. That's everyone who said who they were. I've got them in the book, look, with what they did."], ["pip", "Marrow's got a book as well. Hers has got numbers in."], ["pip", n >= 5 ? "I put a little fire next to the ones you were nice to. It's nearly all fires." : n ? "I put a little fire next to the ones you were nice to. There's room for more fires." : "I was going to put a little fire next to the ones who went quietly. I haven't needed to sharpen the red."], ["pip", "This was on the front. It's for holding the page. I don't need it, I know the page."]]; } },
};
