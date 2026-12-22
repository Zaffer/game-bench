import { angDiff, angOf, clamp, damp, dist, hyp, lerp, turnTo } from "../core/math";
import type { Game } from "./game";
import type { Actor } from "./types";
import { isPet } from "./pets";

/** Places she will put you down. The bathers in the mosaic were waving to her; so do you. */
export interface Dock { name: string; x: number; z: number; ax: number; az: number; lx: number; lz: number }
export const DOCKS: Record<string, Dock> = {
  shore: { name: "To Hob's shore", x: 134, z: 95.2, ax: 119, az: 94.5, lx: 132.5, lz: 100.2 }, nest: { name: "To the nest", x: 133, z: 60.4, ax: 120, az: 60.8, lx: 128, lz: 56 },
  baths: { name: "To the old baths", x: 84.5, z: 44, ax: 84.5, az: 57, lx: 79.5, lz: 45.5 }, watch: { name: "To the North Watch", x: 171, z: 47, ax: 171, az: 60, lx: 175, lz: 48 },
};
export interface Ride { from: string; to: string; ph: "come" | "board" | "ride" | "land"; t: number; first: boolean; leg: number; at: Record<number, [number, number]> }
const BOARD = 0.75, BACK = 1.62;
export const dockNear = (x: number, z: number, r = 5) => { for (const k in DOCKS) if (dist(x, z, DOCKS[k]!.lx, DOCKS[k]!.lz) < r) return k; return ""; };
const mum = (g: Game) => g.actors.find((a) => a.kind === "mother" && !a.gone);
export function hail(g: Game, to: string, x: number, z: number) { const from = dockNear(x, z, 9) || "nest"; if (from === to || g.story.ride || !mum(g)) return; g.story.ride = { from, to, ph: "come", t: 0, first: !g.flags.rode, leg: 0, at: {} }; g.flags.rode = 1; g.ev("wave_hand", x, z); }
/** Swims her along. Host only. */
export function swim(g: Game, a: Actor, dt: number) {
  const R = g.story.ride!, D = DOCKS[R.ph === "come" ? R.from : R.to]!; a.inv = 1; const go = (tx: number, tz: number, v: number, turn: number) => { let want = angOf(tx - a.x, tz - a.z); const ix = a.x - 128, iz = a.z - 52, di = hyp(ix, iz); if (di < 13.5 && dist(tx, tz, 128, 52) > 11) { const side = angDiff(angOf(ix, iz), want) > 0 ? 1 : -1; want = angOf(ix, iz) + side * (di < 11 ? 1.1 : 1.45); } a.face = turnTo(a.face, want, turn * dt); a.x += Math.sin(a.face) * v * dt; a.z += Math.cos(a.face) * v * dt; a.vx = a.vz = 0; };
  if (R.ph === "come" || R.ph === "ride") {
    const come = R.ph === "come", T = R.leg ? D : { x: D.ax, z: D.az }, d = dist(a.x, a.z, T.x, T.z), v = come ? (R.leg ? 6.5 : 15) : R.first ? 5.4 : 8.5; if (come && !R.leg) { if (a.act !== "swim") { g.setAct(a, "swim", 1e9); g.ev("plunge", a.x, a.z, { p: 1.6 }); } } else if (a.act !== "idle" && a.act !== "climb") { g.setAct(a, "climb", 0.8); g.ev("breach", a.x, a.z, { p: 1.4 }); } else if (a.act === "climb" && a.t > a.dur) g.setAct(a, "idle", 1e9);
    go(T.x, T.z, R.leg ? clamp(d * 1.6, 1.6, v) : v, come ? 3.2 : 1.5); if (Math.floor(g.time * 5) !== Math.floor((g.time - dt) * 5) && a.act !== "swim") g.ev("wake", a.x, a.z, { a: a.face });
    if (d < (R.leg ? 0.8 : 3)) { if (!R.leg) R.leg = 1; else { R.leg = 0; R.t = 0; R.at = {}; R.ph = come ? "board" : "land"; for (const p of g.actors) if (p.pl || isPet(p.kind)) R.at[p.id] = come ? [p.x, p.z] : [0, 0]; } } else if (R.t > 40) { a.x = D.x; a.z = D.z; }
    return;
  }
  if (a.act === "climb" && a.t > a.dur) g.setAct(a, "idle", 1e9);
  if (R.t > BOARD + 0.15) { if (R.ph === "board") { R.ph = "ride"; R.t = 0; R.leg = 0; g.ev("croon", a.x, a.z, { id: a.id }); } else { const to = R.to; g.story.ride = null; for (const p of g.actors) if (p.pl || isPet(p.kind)) { p.alt = 0; p.va = 0; if (p.pl) { p.pl.safeX = p.x; p.pl.safeZ = p.z; p.pl.fx = p.x; p.pl.fz = p.z; } } g.ev("landed", DOCKS[to]!.lx, DOCKS[to]!.lz, { s: to }); g.ev("save", 0, 0); } }
}
/** Keeps a passenger on her back. Runs for hosts and guests alike. */
export function seated(g: Game, p: Actor, dt: number): boolean {
  const R = g.story.ride; if (!R || R.ph === "come") return false; const m = mum(g), N = m?.boss?.nodes; if (!m || !N) return false; const crew = g.actors.filter((q) => q.pl || isPet(q.kind)).sort((a, b) => +!a.pl - +!b.pl || a.id - b.id), i = crew.indexOf(p), n = p.kind === "nymph" ? 0.6 : 2 + i * 1.25, k = clamp(n, 0, 9), a = N[Math.floor(k)]!, b = N[Math.min(11, Math.floor(k) + 1)]!, f = k % 1; let x = lerp(a.x, b.x, f), z = lerp(a.z, b.z, f), h = BACK * Math.min(1, lerp(a.r, b.r, f) / 1.6) + Math.sin(g.time * 1.4 - k * 0.5) * 0.04;
  const D = DOCKS[R.to]!, u = clamp(R.t / BOARD, 0, 1), arc = Math.sin(u * Math.PI) * 1.3; if (R.ph === "board") { const s = R.at[p.id] ?? [p.x, p.z]; x = lerp(s[0], x, u); z = lerp(s[1], z, u); h = h * u + arc; } else if (R.ph === "land") { const q = i * 1.7; x = lerp(x, D.lx + Math.sin(q) * (i ? 1.1 : 0), u); z = lerp(z, D.lz + Math.cos(q) * (i ? 0.9 : 0), u); h = h * (1 - u) + arc; }
  p.x = x; p.z = z; p.alt = Math.max(0.01, h); p.va = 0; p.vx = p.vz = p.kx = p.kz = 0; p.inv = 0.4; p.speed = 0; p.y = damp(p.y, g.map.height(x, z), 26, dt); if (p.act !== "idle") g.setAct(p, "idle"); const c = p.pl?.cmd; p.face = turnTo(p.face, c && hyp(c.mx, c.mz) > 0.3 ? angOf(c.mx, c.mz) : m.face, 6 * dt); if (p.pl) p.pl.use = null; return true;
}
