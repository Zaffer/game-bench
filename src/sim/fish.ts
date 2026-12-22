import { TAU, angOf, clamp, dist, hyp, lerp } from "../core/math";
import type { Game } from "./game";
import { Actor, B, Usable } from "./types";

/** What lives under the ice. `at`: which waters. `pull`: how hard it goes. Weights in grams. */
export interface Fish { id: string; name: string; at: string; lo: number; hi: number; odds: number; pull: number; night?: boolean; after?: number; col: number; belly: number; junk?: boolean; say: string }
export const FISH: Fish[] = [
  { id: "minnow", name: "Tin minnow", at: "pond marsh", lo: 20, hi: 90, odds: 5, pull: 0.1, col: 0x9fb6c4, belly: 0xe6eef2, say: "Barely a fish. More of a rumour." },
  { id: "perch", name: "Chapel perch", at: "pond", lo: 200, hi: 1400, odds: 5, pull: 0.35, col: 0x7a9a4a, belly: 0xf0d8a0, say: "Striped like a church window. Glares like one, too." },
  { id: "carp", name: "Miller's carp", at: "pond", lo: 1500, hi: 9000, odds: 2, pull: 0.7, col: 0xb8863c, belly: 0xf2dca8, say: "Older than the mill. It looks as though it remembers the miller." },
  { id: "eel", name: "Bell-rope eel", at: "marsh", lo: 300, hi: 2600, odds: 4, pull: 0.55, col: 0x4c5648, belly: 0xb8b48a, say: "It has tied itself in a knot. It seems pleased with it." },
  { id: "burbot", name: "Lantern burbot", at: "marsh mere", lo: 600, hi: 5200, odds: 5, pull: 0.5, night: true, col: 0x5c4c3c, belly: 0xffd98a, say: "Its belly glows. You could read by it. It would rather you didn't." },
  { id: "pike", name: "Ferryman pike", at: "marsh", lo: 1800, hi: 11000, odds: 2, pull: 0.85, col: 0x4e6a4a, belly: 0xe2dcb4, say: "All teeth, and an expression to go with them." },
  { id: "grayling", name: "Snow grayling", at: "mere pond", lo: 300, hi: 1900, odds: 5, pull: 0.4, col: 0x8a9cc0, belly: 0xeaf0ff, say: "Smells of thyme. Nobody knows why. Nobody has complained." },
  { id: "char", name: "Ember char", at: "mere", lo: 700, hi: 4800, odds: 4, pull: 0.6, col: 0x3f5a78, belly: 0xff7a3c, say: "Red as a stove door, and warm. Actually warm." },
  { id: "bathfish", name: "Bather's gold", at: "baths", lo: 80, hi: 1200, odds: 6, pull: 0.25, col: 0xf0a03c, belly: 0xffe6b0, say: "Fat, gold, and entirely unafraid. Somebody used to feed these." },
  { id: "reeve", name: "The Old Reeve", at: "mere", lo: 16000, hi: 24000, odds: 1.6, pull: 1.15, after: 6, col: 0x2e4a56, belly: 0xd8e6e0, say: "There are four other people's hooks in its lip. It wears them like medals." },
  { id: "tin", name: "A tin on a rope", at: "", lo: 9000, hi: 9000, odds: 0, pull: 0.62, junk: true, col: 0x8a6a4a, belly: 0xb8463c, say: "" },
  { id: "bootl", name: "A left boot", at: "pond marsh", lo: 800, hi: 900, odds: 1.6, pull: 0.15, junk: true, col: 0x5a4030, belly: 0x3a2a22, say: "Good leather. Just the one." },
  { id: "bootr", name: "A right boot", at: "mere marsh", lo: 800, hi: 900, odds: 1.6, pull: 0.15, junk: true, col: 0x5a4030, belly: 0x3a2a22, say: "Good leather. Just the one." },
];
export const fishOf = (id: string) => FISH.find((f) => f.id === id);
/** Stools somebody left out, each by a hole that something keeps open. Any other open water will do as well. */
export const STOOLS = [{ id: "pond", x: 149.9, z: 146.9, hx: 151.6, hz: 146.3 }, { id: "marsh", x: 87.2, z: 210.8, hx: 89, hz: 211 }, { id: "mere", x: 141.2, z: 97.8, hx: 140.9, hz: 96 }];

export interface Line { x: number; z: number; ph: "cast" | "wait" | "nib" | "bite" | "haul" | "land"; t: number; next: number; nibs: number; id: string; g: number; d: number; ten: number; run: number; lure: number; help: number; best?: boolean; /** Has not done this before. */ wait?: boolean; out?: number }
const water = (g: Game, x: number, z: number) => { if (dist(x, z, 36, 38) < 9) return "baths"; const k = g.map.zoneAt(x, z)?.id; return k === "marsh" ? "marsh" : k === "mere" ? "mere" : dist(x, z, 155.5, 145) < 9 ? "pond" : k === "baths" ? "mere" : "marsh"; };
/** Somewhere to put a line, within arm's reach. */
export function holeBy(g: Game, p: Actor): { x: number; z: number } | null {
  if (g.mapId !== "vale" || g.heat.hole(p.x, p.z)) return null; let b: { x: number; z: number } | null = null, bd = 9; for (let i = 0; i < 12; i++) for (const r of [1.2, 1.7]) { const a = (i / 12) * TAU, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!g.heat.hole(x, z) || !g.heat.hole(x + Math.sin(a) * 0.35, z + Math.cos(a) * 0.35)) continue; const s = r - Math.cos(a - p.face) * 0.6; if (s < bd) { bd = s; b = { x, z }; } } return b;
}
export function sitDown(g: Game, p: Actor, x: number, z: number) {
  const pl = p.pl!, by = g.players.find((q) => q !== p && q.act === "fish" && dist(q.x, q.z, p.x, p.z) < 1.15);
  if (by) { /* budge up */ const a = angOf(x - p.x, z - p.z), sx = Math.cos(a), sz = -Math.sin(a), k = (p.x - by.x) * sx + (p.z - by.z) * sz >= 0 ? 1 : -1; for (const s of [k, -k]) { const nx = by.x + sx * s * 1.2, nz = by.z + sz * s * 1.2; if (g.heat.hole(nx, nz) || g.map.blockedAt(nx, nz) || dist(nx, nz, x, z) > 2.6) continue; p.x = nx; p.z = nz; break; } }
  pl.fish = { x, z, ph: "cast", t: 0, next: 0, nibs: 0, id: "", g: 0, d: 1, ten: 0, run: 0, lure: 0, help: 0, wait: !g.flags.fished }; p.face = angOf(x - p.x, z - p.z); p.vx = p.vz = 0; g.setAct(p, "fish", 9); g.ev("castline", x, z, { id: p.id }); if (!g.flags.line) { g.flags.line = 1; }
}
export function standUp(g: Game, p: Actor) { p.pl!.fish = undefined; if (p.act === "fish") g.setAct(p, "idle"); }
const settle = (g: Game, f: Line, k = 1) => { f.ph = "wait"; f.t = 0; f.nibs = 1 + Math.floor(g.rng.next() * 3); f.next = g.rng.range(2.4, 6) * k * (f.lure > 0 ? 0.5 : 1); };
function pick(g: Game, f: Line) {
  const w = water(g, f.x, f.z), n = Object.keys(g.flags).filter((k) => k.startsWith("f_")).length, L = FISH.filter((q) => q.at.includes(w) && (!q.night || g.night) && (!q.after || n >= q.after) && !(q.junk && g.flags["f_" + q.id])); let sum = 0; const odd = (q: Fish) => q.odds * (f.lure > 0 && !q.junk ? 0.6 + q.pull * 1.6 : 1) * (g.flags["f_" + q.id] ? 1 : 1.5); for (const q of L) sum += odd(q); let r = g.rng.next() * sum; let q = L[0]!; for (const e of L) if ((r -= odd(e)) <= 0) { q = e; break; }
  f.id = q.id; f.g = Math.round(lerp(q.lo, q.hi, Math.min(1, g.rng.next() ** 2.1 * (f.lure > 0 ? 1.35 : 1))) / 10) * 10; f.d = 1; f.ten = 0; f.run = -g.rng.range(0.5, 1.1);
}
/** Does the sitting. True while there is any to do. */
export function stepFish(g: Game, p: Actor, dt: number, press: number): boolean {
  const pl = p.pl!, f = pl.fish; if (!f) return false; const c = pl.cmd; p.vx = p.vz = p.kx = p.kz = 0; if (p.act !== "fish") g.setAct(p, "fish", 9); p.face = angOf(f.x - p.x, f.z - p.z);
  if (g.client) { pl.use = lineHint(p); return true; }
  const act = press & (B.strike | B.use | B.heavy), hold = (c.b & (B.strike | B.use | B.heavy)) !== 0; f.t += dt; f.lure = Math.max(0, f.lure - dt); f.help = Math.max(0, f.help - dt);
  if (pl.combatT < 0.3 || p.lastHit < 0.3 || !g.heat.hole(f.x, f.z) || dist(p.x, p.z, f.x, f.z) > 3 || press & B.dash) { standUp(g, p); return false; }
  if (f.ph !== "haul" && f.ph !== "land") { f.out = hyp(c.mx, c.mz) > 0.6 ? (f.out ?? 0) + dt : 0; if (f.out > 0.22) { standUp(g, p); return false; } if (press & B.coal) { if (pl.coals > 0) { pl.coals--; f.lure = 40; g.heat.add(f.x, f.z, 1.3, 0.4); g.ev("hiss", f.x, f.z); g.ev("lure", f.x, f.z, { id: p.id }); if (f.ph === "wait") f.next = Math.min(f.next, f.t + 1.6); } else g.ev("empty", p.x, p.z, { id: p.id }); } }
  if (f.ph === "haul") { f.out = hyp(c.mx, c.mz) > 0.6 ? (f.out ?? 0) + dt : 0; if (f.out > 0.7) { g.ev("snap", f.x, f.z, { id: p.id }); standUp(g, p); return false; } }
  switch (f.ph) {
    case "cast": if (f.t > 0.55) { g.ev("plop", f.x, f.z, { p: 0.5 }); settle(g, f); } break;
    case "wait": if (act && f.t > 0.3) { g.ev("plop", f.x, f.z, { p: 0.4 }); settle(g, f, 1.1); } else if (f.t >= f.next) { f.t = 0; if (f.nibs-- > 0) { f.ph = "nib"; g.ev("nibble", f.x, f.z, { id: p.id }); } else { f.ph = "bite"; pick(g, f); g.ev("bite", f.x, f.z, { id: p.id }); } } break;
    case "nib": if (act) { g.ev("spook", f.x, f.z, { id: p.id }); settle(g, f, 1.4); } else if (f.t > 0.3) { f.ph = "wait"; f.t = 0; f.next = g.rng.range(0.6, 1.7); } break;
    case "bite": if (act) { f.t = 0; const w = water(g, f.x, f.z); if ((w === "marsh" || w === "mere") && !g.flags.ended && g.rng.chance(0.05)) { const n = g.story.addFoe("nipper", f.x, f.z); n.alt = 0.4; n.va = 5; n.kx = (p.x - f.x) * 3; n.kz = (p.z - f.z) * 3; g.ev("splash", f.x, f.z); g.bark(p, "That is not a fish."); standUp(g, p); return false; } f.ph = "haul"; g.ev("hook", f.x, f.z, { id: p.id }); } else if (f.t > 0.85) { g.ev("spook", f.x, f.z, { id: p.id }); settle(g, f, 1); } break;
    case "haul": {
      const F = fishOf(f.id)!, s = F.pull * (0.8 + 0.4 * (f.g / F.hi)), pal = f.help > 0; f.run += dt; const runs = f.run > 0; if (runs && f.run > 0.55 + s * 0.75) f.run = -g.rng.range(1.1, 2.1) + s * 0.35; if (runs && f.run - dt <= 0) g.ev("run", f.x, f.z, { id: p.id, p: s });
      if (hold) { f.ten += (runs ? 0.75 + s * 0.8 : 0.1 + s * 0.12) * (pal ? 0.6 : 1) * dt; f.d -= (runs ? 0.04 : 0.36 / (0.7 + s)) * (pal ? 1.6 : 1) * dt; if (!runs && Math.floor(f.t * 9) !== Math.floor((f.t - dt) * 9)) g.ev("reel", p.x, p.z, { id: p.id }); } else { f.ten -= 0.85 * dt; f.d += (runs ? 0.13 * s : 0.03) * dt; } f.ten = clamp(f.ten, 0, 1.2); f.d = Math.min(f.d, 1.3);
      if (f.ten >= 1 && f.id === "tin") { g.ev("snap", f.x, f.z, { id: p.id }); g.bark(p, "It slid back. It's still there. Slower.", 2.4); standUp(g, p); } else if (f.ten >= 1) { g.ev("snap", f.x, f.z, { id: p.id }); g.bark(p, g.rng.pick(["It had opinions.", "Gone. With the hook.", "I'll be telling people about that one.", "Bigger than that. It was bigger than that."]), 2.4); g.flags.fishlost = (g.flags.fishlost ?? 0) + 1; settle(g, f, 1.3); } else if (f.d <= 0) { f.ph = "land"; f.t = 0; caught(g, p, f, F); } break;
    }
    case "land": if (f.t > 2.6 || (act && f.t > 0.9)) { f.id = ""; settle(g, f); g.ev("castline", f.x, f.z, { id: p.id }); } break;
  }
  pl.use = lineHint(p); return pl.fish === f;
}
export function lineHint(p: Actor): Usable | null { const f = p.pl!.fish; const s = !f ? "" : f.ph === "bite" ? "Now!" : f.ph === "haul" ? (f.run > 0 ? "Let it run" : "Hold to haul") : (f.ph === "wait" || f.ph === "nib") && f.wait ? "Wait until it goes under" : ""; return s ? { id: "line", kind: "line", label: s, x: p.x, z: p.z, y: p.pl!.slot % 2 ? -2.1 : -1.4 } : null; }
function caught(g: Game, p: Actor, f: Line, F: Fish) {
  if (F.id === "tin") { g.ev("splash", f.x, f.z, { p: 1 }); standUp(g, p); g.story.round.get(4, p); return; } const k = "f_" + F.id, was = g.flags[k] ?? 0; f.best = f.g > was; if (f.best) g.flags[k] = f.g; g.ev("caught", p.x, p.z, { id: p.id, s: F.id, p: f.g, q: was ? (f.best ? 1 : 0) : 2 }); if (g.story.dog && dist(g.story.dog.x, g.story.dog.z, p.x, p.z) < 6 && g.story.dog.act !== "bite") g.setAct(g.story.dog, "happy", 1.2);
  if (!F.junk) { g.story.give("fish", 1); g.story.toast2("fish", "Cook it at any lit hearth, or let Bettany have it for the pot."); g.flags.fished = (g.flags.fished ?? 0) + 1; for (const q of g.players) if (q.pl!.fish) q.pl!.fish.wait = false; } else if (g.flags.f_bootl && g.flags.f_bootr && !was) { g.story.giveFit("boots"); } if (!was && !F.junk) g.story.give("scrip", F.id === "reeve" ? 6 : 1); const n = FISH.filter((q) => !q.junk && g.flags["f_" + q.id]).length; if (!was && n === FISH.filter((q) => !q.junk).length) g.story.giveFit("cork"); g.ev("save", 0, 0);
}
/** A friend can take hold of the line. */
export const hauling = (g: Game, p: Actor) => g.players.find((q) => q !== p && q.pl!.fish?.ph === "haul" && dist(q.x, q.z, p.x, p.z) < 2.4);
export const weigh = (n: number) => (n < 1000 ? `${n} g` : `${(n / 1000).toFixed(n < 10000 ? 2 : 1)} kg`);
