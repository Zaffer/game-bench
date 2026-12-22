import { angDiff, angOf, clamp, damp, dampAng, dist, hyp, sat, segDist } from "../core/math";
import type { Game, Hurt } from "./game";
import { Actor, B, Btn, Cmd, PlayerData, noCmd } from "./types";
import { stepFish } from "./fish";
import { LEAN } from "./text";
import { COATS, FITS, HEROES, KINDS, Move, TEMPERS, TOOLS, WORKINGS } from "./data";

const BUF = 0.17, RUN = 5.5, DASH_T = 0.25, DASH_INV = 0.2, COMBO_KEEP = 0.45;
const BTN = Object.keys(B) as Btn[];

export function makePlayer(g: Game, hero: string, slot: number, name?: string): Actor {
  const H = HEROES.find((h) => h.id === hero) ?? HEROES[0]!; const s = g.map.start;
  const pl: PlayerData = { slot, hero: H.id, name: name ?? H.name.split(" ")[H.id === "cob" ? 1 : 0]!, cmd: noCmd(), prev: 0, buf: {}, combo: 0, comboT: 0, teeter: 0, fx: 0, fz: 0, charge: 0, queued: "", coals: 5, maxCoals: 5, stir: 0, dashes: 2, maxDash: 2, dashT: 0, lid: 100, lidT: 0, guardT: 0, guardAt: -9, lastGuard: -9, perfect: 0, tool: H.tool, tools: { [H.tool]: 1 }, coat: "guild", coats: ["guild"], w: [...H.w], workings: [...H.w], tempers: [], fits: [], fitBag: [], mods: {}, cd: [0, 0], aimX: 0, aimZ: 1, tgt: 0, use: null, downT: 0, hugT: 0, hugWith: 0, grabbed: 0, mash: 0, safeX: s.x, safeZ: s.z, cold: 0, ease: 1, busy: false, revives: 1, buffs: {}, last: "", combatT: 9, kills: 0, downs: 0, carryEgg: false, leanT: 0, stokeT: 0, both: 0 };
  return g.spawn("hero", s.x + slot * 1.1 - 0.5, s.z + slot * 0.4, { team: 0, pl, name: pl.name, r: 0.36, hp: H.hp, max: H.hp, face: Math.PI, look: HEROES.indexOf(H) });
}
export const mod = (p: Actor, id: string) => p.pl?.mods[id] ?? 0;
export function recalc(p: Actor) {
  const pl = p.pl!, H = HEROES.find((h) => h.id === pl.hero)!, m: Record<string, number> = {}; for (const t of [...pl.tempers, ...pl.fits]) m[t] = (m[t] ?? 0) + 1; m["coat_" + pl.coat] = 1; m["hero_" + pl.hero] = 1; pl.mods = m;
  const f = p.hp / p.max; p.max = H.hp + 25 * (m.thickblood ?? 0) + (m.k_rings ? 30 : 0) + (pl.buffs.fed! > 0 ? 20 : 0); p.hp = p.max * f; pl.maxCoals = 5 + (m.deepcoat ?? 0) + (m.k_joss ? 1 : 0) + (pl.hero === "cob" ? 1 : 0); pl.maxDash = 2 + (m.longbreath ?? 0) + (pl.hero === "ines" ? 1 : 0); void FITS; void COATS; void TEMPERS;
}
const want = (pl: PlayerData, b: Btn) => (pl.buf[b] ?? 0) > 0;
const take = (pl: PlayerData, b: Btn) => { pl.buf[b] = 0; };
const held = (pl: PlayerData, b: Btn) => (pl.cmd.b & B[b]) !== 0;
const hugging = (pl: PlayerData) => held(pl, "stoke") || held(pl, "use");

/** Where should this attack go? Sticks and touch get a generous nudge, a mouse is taken at its word. */
function aimFor(g: Game, p: Actor, reach: number): number {
  const pl = p.pl!, c = pl.cmd; const base = c.aim ? angOf(c.ax, c.az) : hyp(c.mx, c.mz) > 0.3 ? angOf(c.mx, c.mz) : p.face; if (c.aim && !c.auto) return base; let best = base, bs = 1e9; pl.tgt = 0;
  for (const e of g.near(p.x, p.z, reach + 2.6, (a) => g.hostile(p, a) && a.kind !== "hare" && a.kind !== "deer")) { const d = dist(p.x, p.z, e.x, e.z), a = angOf(e.x - p.x, e.z - p.z), da = Math.abs(angDiff(base, a)); if (da > (c.auto ? 2.2 : 1.15) && d > 1.6) continue; const s = d + da * (c.auto ? 1.3 : 2.4) - (e.frozen > 0 || e.crack > 0 ? 0.8 : 0); if (s < bs) { bs = s; best = a; pl.tgt = e.id; } }
  return best;
}
function begin(g: Game, p: Actor, m: Move, name: string, tool: string) {
  const pl = p.pl!, T = TOOLS[tool]!, sp = 1 / (1 + (mod(p, "marrow") ? 0.1 : 0) + (pl.buffs.quick! > 0 ? 0.3 : 0)); p.face = aimFor(g, p, T.reach); g.setAct(p, "atk", m.dur * sp, m.pose); pl.last = name; pl.combatT = 0;
  // Step in, but never past the thing being hit.
  let L = m.lunge * (hyp(pl.cmd.mx, pl.cmd.mz) > 0.2 || L0(m) ? 1 : 0.45); const t = g.get(pl.tgt); if (t && !t.dead && m.lunge > 0) { const d = dist(p.x, p.z, t.x, t.z) - t.r - p.r - Math.min(m.range * 0.45, 0.9); L = clamp(d, 0, m.lunge * 1.35); }
  const v = L * 9; p.kx = Math.sin(p.face) * v; p.kz = Math.cos(p.face) * v; p.vx *= 0.3; p.vz *= 0.3; g.ev("swing", p.x, p.z, { id: p.id, s: m.pose, p: m.range, a: p.face, q: m.arc });
}
const L0 = (m: Move) => m.lunge > 2;
/** An edge is the smith's doing, not the iron's: what she has learned on one tool she does to all of them. */
export const rank = (pl: PlayerData) => Math.max(1, ...Object.values(pl.tools));
export const toolDmg = (p: Actor) => 1 + 0.16 * (rank(p.pl!) - 1);

function resolve(g: Game, p: Actor, m: Move, heavy: boolean) {
  const pl = p.pl!, fx = Math.sin(p.face), fz = Math.cos(p.face), kindled = mod(p, "kindled") && p.hp >= p.max * 0.97, R = m.range * (kindled ? 1.15 : 1);
  if (pl.last === "chg" && mod(p, "flue") && !p.hits.length) { for (let s = 1; s < 7; s++) { const x = p.x + fx * s, z = p.z + fz * s; if (g.map.ray(p.x, p.z, x, z) < 0.98) break; g.heat.add(x, z, 0.9, 0.5); g.heat.ignite(x, z, 0.35, 0.3 * (mod(p, "tar") ? 2 : 1)); g.ev("flue", x, z, { p: s }); } for (const e of g.near(p.x + fx * 3.5, p.z + fz * 3.5, 4.2, (a) => g.hostile(p, a))) if (segDist(e.x, e.z, p.x, p.z, p.x + fx * 6.5, p.z + fz * 6.5).d < 0.7 + e.r) g.hurt(e, { dmg: 12 * boost(p), poise: 14, kb: 2, dx: fx, dz: fz, by: p, el: "fire", burn: 3 }); }
  if (m.shape === "shot") { if (p.hits.length) return; p.hits.push(-1); const n = m.w && m.w > 0 ? m.w : 1, big = m.w === -1; for (let i = 0; i < n; i++) { const a = p.face + (n > 1 ? (i / (n - 1) - 0.5) * 2 * m.arc : g.rng.range(-0.025, 0.025)); g.shoot(big ? "bigshot" : "shot", p, a, big ? 30 : 23, { dmg: m.dmg * toolDmg(p) * boost(p), life: m.range / (big ? 30 : 23), pierce: big ? 9 : mod(p, "barb") ? 2 : 0, r: big ? 0.35 : 0.2, heat: kindled ? 1 : 0 }); } g.ev("shot", p.x + fx * 0.8, p.z + fz * 0.8, { a: p.face, p: big ? 2 : 1 }); return; }
  const ox = p.x + fx * (m.off ?? 0), oz = p.z + fz * (m.off ?? 0);
  if (!p.hits.includes(-2)) { p.hits.push(-2); if (heavy && mod(p, "k_spade")) { for (const s of [-0.2, 0, 0.2]) g.shoot("clod", p, p.face + s, 15, { dmg: 9 * toolDmg(p) * boost(p), life: 0.5, r: 0.3, pierce: 1 }); g.ev("furrow", p.x + fx, p.z + fz); } if (m.shape === "circ") { g.ev("slam", ox, oz, { p: R, s: m.sfx, id: p.id }); if (m.heat) { g.heat.add(ox, oz, R, m.heat); g.heat.ignite(ox, oz, R * 0.5, 0.25 * (mod(p, "tar") ? 2 : 1)); } } else if (m.heat) g.heat.add(p.x + fx * 1.6, p.z + fz * 1.6, 1.4, m.heat); if (m.ice && g.heat.breakIce(ox, oz, R * 0.7, m.ice, p)) g.ev("icebreak", ox, oz, { p: R * 0.7 }); g.story.onStrike(ox + fx * 0.8, oz + fz * 0.8, R, p); }
  for (const q of g.map.near(p.x + fx * 1.4, p.z + fz * 1.4)) if ((q.t === "pine" || q.t === "birch" || q.t === "deadtree" || q.t === "apple") && dist(q.x, q.z, p.x + fx * 1.2, p.z + fz * 1.2) < 1.2) g.shake(q.x, q.z);
  for (const e of g.near(ox, oz, R + 0.4, (a) => g.hostile(p, a))) {
    if (p.hits.includes(e.id)) continue; const dx = e.x - ox, dz = e.z - oz, d = hyp(dx, dz) || 0.01; let ok: boolean;
    if (m.shape === "circ") ok = d < R + e.r * 0.8; else if (m.shape === "line") ok = segDist(e.x, e.z, p.x, p.z, p.x + fx * R, p.z + fz * R).d < m.w! + e.r; else ok = d < R + e.r * 0.8 && (Math.abs(angDiff(p.face, angOf(dx, dz))) < m.arc || d < p.r + e.r + 0.15);
    if (!ok || Math.abs(e.y - p.y) > 1.7) continue; if (m.shape !== "circ" && d > 1.2 && g.map.ray(p.x, p.z, e.x, e.z) < 0.98) continue; p.hits.push(e.id);
    const back = !e.boss && e.kind !== "firedog" && Math.abs(angDiff(e.face, angOf(e.x - p.x, e.z - p.z))) < 1; const relay = mod(p, "relay") && !!e.lastBy && e.lastBy !== p.id && e.lastHit < 1.6 && !!g.get(e.lastBy)?.pl; if (relay) g.ev("relay", e.x, e.z, { id: p.id }); let dmg = m.dmg * toolDmg(p) * boost(p) * (relay ? 1.4 : 1) * (back ? 1 + (mod(p, "wolftooth") ? 0.33 : 0) + (mod(p, "coat_wolfskin") ? 0.15 : 0) + 0.1 : 1); const cold = pl.buffs.cold! > 0; if (cold) dmg *= 2;
    const third = pl.combo === TOOLS[pl.tool]!.chain.length - 1 && !heavy; const wasBurn = e.burn > 0; const hadCrack = e.crack > 0;
    const got = g.hurt(e, { dmg, poise: m.poise * (heavy || m.shape === "circ" ? 1 : [1, 0.6, 0.45][Math.min(2, p.hits.filter((q) => q > 0).length - 1)]!), kb: m.kb, dx: m.shape === "circ" ? dx / d : m.shape === "line" ? fx : (dx / d) * 0.5 + fx * 0.5, dz: m.shape === "circ" ? dz / d : m.shape === "line" ? fz : (dz / d) * 0.5 + fz * 0.5, by: p, el: m.dmg > 22 ? "blunt" : "iron", stop: m.stop, heavy, burn: (mod(p, "hotiron") && third) || kindled ? 2.4 : 0, chill: (mod(p, "coldiron") ? 14 + (heavy ? 16 : 0) : 0) + (mod(p, "bareembers") && pl.coals <= 1 ? 30 + (heavy ? 20 : 0) : 0), back });
    if (got > 0 && pl.last === "dsh" && mod(p, "sinker") && !e.dead && !e.boss && e.frozen <= 0 && e.crack <= 0) { g.release(e); g.setAct(e, "stagger", 1.3); g.ev("pin", e.x, e.z, { id: e.id }); }
    if (got > 0 && pl.buffs.draught! > 0) { pl.buffs.draught = 0; g.explode(e.x, e.z, 2.4, 24 * boost(p), p, { fire: true, kb: 9 }); }
    if (!hadCrack && e.crack > 0 && e.ai) e.ai.mem.crackBy = p.id; if (got <= 0) continue; if (cold) pl.buffs.cold = 0; p.stop = Math.max(p.stop, m.stop * 0.85); pl.combatT = 0;
    pl.stir += m.stir * (mod(p, "stirrer") ? 1.5 : 1) * [0.62, 0.3, 0.15][Math.min(2, p.hits.filter((q) => q > 0).length - 1)]! + (hadCrack && heavy ? 0.45 : 0) /* a swing through a crowd does not fill the pot; breaking something does */; if (wasBurn && mod(p, "wickwrap")) for (const o of g.near(e.x, e.z, 2.2, (a) => a !== e && g.hostile(p, a))) g.hurt(o, { dmg: 7, poise: 9, dx: 0, dz: 0, by: p, el: "fire", burn: 1.5 });
    g.ev("hit", e.x - (dx / d) * e.r, e.z - (dz / d) * e.r, { p: heavy ? 2 : m.dmg > 15 ? 1.4 : 1, a: angOf(dx, dz), id: e.id, s: KINDS[e.kind]?.cold ? "ice" : "flesh", q: p.id });
  }
  while (pl.stir >= 1) { pl.stir -= 1; if (pl.coals < pl.maxCoals) { pl.coals++; g.ev("stir", p.x, p.z, { id: p.id }); } else if (mod(p, "boilover")) { g.ev("ring", p.x, p.z, { p: 2.8 }); g.heat.add(p.x, p.z, 2, 0.4); for (const e of g.near(p.x, p.z, 2.8, (a) => g.hostile(p, a))) { const d = dist(e.x, e.z, p.x, p.z) || 1; g.hurt(e, { dmg: 14 * boost(p), poise: 18, kb: 5, dx: (e.x - p.x) / d, dz: (e.z - p.z) / d, by: p, el: "fire", burn: 2 }); } } else pl.stir = Math.min(pl.stir, 0.9); }
}
/** The nearest friend still standing, within arm's reach or a little more. */
export const beside = (g: Game, p: Actor, r: number) => g.players.some((q) => q !== p && q.act !== "down" && !q.pl!.away && dist(q.x, q.z, p.x, p.z) < r);
const boost = (p: Actor) => (p.pl!.buffs.vow! > 0 ? 1.5 : 1) * (mod(p, "banked") && p.hp < p.max / 3 ? 1.33 : 1) * (p.pl!.buffs.strong! > 0 ? 1.15 : 1);

export function stepPlayer(g: Game, p: Actor, dt: number) {
  const pl = p.pl!, c = pl.cmd; let press = c.b & ~pl.prev; const rel = pl.prev & ~c.b; pl.prev = c.b;
  // One button gives and takes: hurt, with something on offer, a tap is for the thing and a hold is for you.
  const BOTH = B.use | B.stoke; if ((press & BOTH) === BOTH && pl.use && (pl.use.key ?? "use") === "use" && !pl.fish && !pl.busy && !pl.carryEgg && p.hp < p.max - 6 && pl.coals > 0) { pl.both = 1e-6; press &= ~BOTH; } else if (press & BOTH) pl.both = 0;
  if (pl.both > 0) { pl.both += dt; if (!(c.b & B.stoke)) { if (pl.both < 0.24) press |= B.use; pl.both = 0; } else if (pl.both >= 0.24) { pl.both = -1; press |= B.stoke; } } else if (pl.both < 0 && !(c.b & B.stoke)) pl.both = 0;
  for (const b of BTN) { if (press & B[b]) pl.buf[b] = BUF; else if ((pl.buf[b] ?? 0) > 0) pl.buf[b]! -= dt; }
  p.flash = Math.max(0, p.flash - dt * 6); p.lastHit += dt; if (p.say && (p.say.t -= dt) <= 0) p.say = undefined;
  if (p.stop > 0) { p.stop -= dt; return; }
  p.t += dt; p.inv = Math.max(0, p.inv - dt); pl.combatT += dt; pl.perfect = Math.max(0, pl.perfect - dt); for (const k in pl.buffs) if (pl.buffs[k]! > 0) { pl.buffs[k]! -= dt; if (pl.buffs[k]! <= 0 && k === "fed") recalc(p); } pl.cd[0] = Math.max(0, pl.cd[0] - dt); pl.cd[1] = Math.max(0, pl.cd[1] - dt); pl.leanT = Math.max(0, pl.leanT - dt);
  if (pl.dashes < pl.maxDash) { pl.dashT += dt; if (pl.dashT > 0.72) { pl.dashT = 0; pl.dashes++; } } if (p.act !== "guard") { pl.lidT -= dt; if (pl.lidT <= 0) pl.lid = Math.min(100, pl.lid + 45 * dt); } if (pl.comboT > 0 && (pl.comboT -= dt) <= 0) pl.combo = 0;
  if (c.aim) { pl.aimX = c.ax; pl.aimZ = c.az; } else if (hyp(c.mx, c.mz) > 0.2) { pl.aimX = c.mx; pl.aimZ = c.mz; }
  if (p.alt <= 0 && g.heat.hole(p.x, p.z) && !g.heat.hole(pl.fx, pl.fz) && dist(p.x, p.z, pl.fx, pl.fz) < 0.7) { p.x = pl.fx; p.z = pl.fz; }
  if (p.alt <= 0 && !g.map.isWater(p.x, p.z)) { pl.safeX = p.x; pl.safeZ = p.z; } else if (p.alt <= 0 && g.heat.iceAt(p.x, p.z) > 0.75) { pl.safeX = p.x; pl.safeZ = p.z; }
  env(g, p, dt);
  if (p.act === "down") { down(g, p, dt, press); return; }
  if (pl.grabbed) { const e = g.get(pl.grabbed); if (!e || e.dead || e.crack > 0 || e.frozen > 0) pl.grabbed = 0; else { if (press) pl.mash += press & B.dash ? 0.16 : 0.11; pl.mash += hyp(c.mx, c.mz) * dt * 0.25 + dt * 0.48; /* nobody holds on for more than a couple of seconds, whatever else is going on */ p.vx = p.vz = 0; p.x = damp(p.x, e.x + Math.sin(e.face) * (e.r + 0.45), 14, dt); p.z = damp(p.z, e.z + Math.cos(e.face) * (e.r + 0.45), 14, dt); if (p.act !== "held") g.setAct(p, "held", 9); if (Math.floor(p.t * 2.5) !== Math.floor((p.t - dt) * 2.5)) { drain(g, p, 3 * pl.ease, "grab"); e.hp = Math.min(e.max, e.hp + 3); } if (pl.mash >= 1) { pl.grabbed = 0; g.setAct(p, "idle"); p.inv = 0.5; g.hurt(e, { dmg: 4, poise: 40, kb: 7, dx: Math.sin(e.face + Math.PI), dz: Math.cos(e.face + Math.PI), by: p }); g.ev("breakfree", p.x, p.z); } else { p.y = damp(p.y, g.map.height(p.x, p.z), 26, dt); return; } } } else if (p.act === "held") g.setAct(p, "idle");
  if (p.frozen > 0) { p.frozen -= dt + (press ? 0.12 : 0); p.vx = p.vz = 0; g.drift(p, dt); if (p.frozen <= 0) { p.chill = 0; p.inv = 0.5; g.ev("thaw", p.x, p.z); } return; }
  if (pl.fish && stepFish(g, p, dt, press)) { for (const b of BTN) pl.buf[b] = 0; g.drift(p, dt); return; }
  if (pl.busy) { p.vx = damp(p.vx, 0, 20, dt); p.vz = damp(p.vz, 0, 20, dt); if (p.act !== "idle" && p.act !== "talk") g.setAct(p, "idle"); for (const b of BTN) pl.buf[b] = 0; g.drift(p, dt); return; }

  if (pl.humT! > 0) pl.humT! -= dt; const slowK = (p.chill > 30 ? 0.82 : 1) * (pl.carryEgg ? (pl.humT! > 0.6 ? 0.42 : 0.8) : 1), spd = RUN * (HEROES[p.look]?.speed ?? 1) * slowK * (pl.combatT > 4 && !pl.carryEgg ? 1.13 : 1); let mx = c.mx, mz = c.mz; const ml = hyp(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } let k = 1, acc = 24, turn = true;
  const T = TOOLS[pl.tool]!, canCancel = () => p.act !== "dash" || p.t > DASH_T * 0.8;
  if (press & B.lean) { pl.leanT = 4; const to = g.story.leanTo(p); g.ev("lean", p.x, p.z, { id: p.id, a: to.a, p: to.p }); if (!g.client) g.story.toast2("lean", LEAN); } if (press & B.dog) { g.story.dogCommand(p); const f = g.players.find((q) => q !== p && !q.pl!.away && dist(q.x, q.z, p.x, p.z) > 7); if (f && !(p.say && p.say.t > 0.8)) { g.bark(p, ["Over here!", "To me!", "This way!", "Here! HERE!"][g.rng.int(0, 3)]!, 1.8); g.ev("call", p.x, p.z, { id: p.id }); } }

  /* ---- state-specific ---- */
  const move = p.act === "atk" ? moveOf(T, pl.last) : null;
  if (p.act === "atk" && move) {
    const s = p.dur / move.dur; if (p.t >= move.h0 * s && p.t < move.h1 * s + dt) { if (pl.last === "hvy" && T.spin === true && false) { /* */ } resolve(g, p, move, pl.last === "hvy" && !T.spin || pl.last === "chg"); }
    k = move.mk ?? 0.2; acc = 14; turn = false; if (pl.last !== "spin" && !c.auto && p.t < move.h0 * s && c.aim) p.face = dampAng(p.face, angOf(c.ax, c.az), 20, dt);
    if (T.ranged && pl.last === "c0" && c.aim) p.face = dampAng(p.face, angOf(c.ax, c.az), 26, dt);
    if (p.t >= p.dur) { if (pl.last === "spin" && held(pl, "heavy")) { p.t = 0; p.hits.length = 0; pl.charge += p.dur; g.ev("swing", p.x, p.z, { id: p.id, s: "spinhold", p: move.range, q: 3.2 }); } else { const wasSpin = pl.last === "spin"; g.setAct(p, "idle"); if (wasSpin && pl.charge > 0.85) { begin(g, p, T.charged, "chg", pl.tool); pl.charge = 0; } } }
  } else if (p.act === "dash") {
    const f = p.t / DASH_T; const v = 24 * (1 - f) * (1 - f) + 7; p.vx = Math.sin(p.mv === "b" ? p.face + Math.PI : p.face) * v; p.vz = Math.cos(p.mv === "b" ? p.face + Math.PI : p.face) * v; if (mod(p, "emberstep") && Math.floor(p.t * 24) !== Math.floor((p.t - dt) * 24)) { g.heat.add(p.x, p.z, 0.8, 0.5); g.heat.ignite(p.x, p.z, 0.2, 0.25); } if (mod(p, "backdraught") && !(pl.buffs.draught! > 0)) { const i = g.heat.idx(p.x + Math.sin(p.face) * 0.6, p.z + Math.cos(p.face) * 0.6); if (g.heat.fire[i]! > 0.05) { pl.buffs.draught = 5; g.heat.douse(p.x, p.z, 1.3); g.ev("draught", p.x, p.z, { id: p.id }); } } if (!p.hits.includes(-3)) for (const q of g.players) if (q !== p && q.act !== "down" && !q.pl!.away && dist(q.x, q.z, p.x, p.z) < 1.1 && (mod(p, "leapfrog") || mod(q, "leapfrog"))) { p.hits.push(-3); pl.buffs.wound = q.pl!.buffs.wound = 3; g.ev("leapfrog", (p.x + q.x) / 2, (p.z + q.z) / 2, { id: p.id }); } if (p.t >= DASH_T) { g.setAct(p, "idle"); p.vx *= 0.7; p.vz *= 0.7; }
    if (p.act === "dash") { if (want(pl, "strike") && p.t > 0.09) { take(pl, "strike"); begin(g, p, T.dash, "dsh", pl.tool); } g.drift(p, dt); return; }
  } else if (p.act === "charge") {
    k = 0.45; pl.charge += dt; turn = false; const a = c.aim ? angOf(c.ax, c.az) : ml > 0.3 ? angOf(mx, mz) : p.face; p.face = dampAng(p.face, a, 16, dt); if (pl.charge >= T.chargeT && pl.charge - dt < T.chargeT) g.ev("charged", p.x, p.z, { id: p.id });
    if (T.spin && pl.charge > T.chargeT && held(pl, "heavy")) { begin(g, p, T.heavy, "spin", pl.tool); pl.charge = 0; } else if (!held(pl, "heavy") && p.t > 0.05) { const full = pl.charge >= T.chargeT; if (mod(p, "magnet")) for (const e of g.near(p.x, p.z, 5, (q) => g.hostile(p, q) && !q.boss)) { const d = dist(e.x, e.z, p.x, p.z) || 1; e.kx += ((p.x - e.x) / d) * 11; e.kz += ((p.z - e.z) / d) * 11; } begin(g, p, T.spin ? T.charged : full ? T.charged : T.heavy, full && !T.spin ? "chg" : "hvy", pl.tool); if (T.spin) pl.last = "chg"; pl.charge = 0; }
  } else if (p.act === "guard") {
    k = 0.42; turn = false; pl.guardT += dt; const a = c.aim ? angOf(c.ax, c.az) : ml > 0.3 ? angOf(mx, mz) : p.face; p.face = dampAng(p.face, a, 18, dt); if (mod(p, "discus") && want(pl, "strike")) { take(pl, "strike"); throwLid(g, p); } else if (!held(pl, "guard")) g.setAct(p, "idle");
  } else if (p.act === "aim") {
    k = 0.6; turn = false; p.face = dampAng(p.face, c.aim ? angOf(c.ax, c.az) : aimFor(g, p, 8), 22, dt); if (want(pl, "guard")) { take(pl, "guard"); g.setAct(p, "idle"); } else if (!held(pl, "coal")) { if (c.aim) p.face = angOf(c.ax, c.az); /* a quick tap goes where it was pointed, however far round that is */ throwCoal(g, p); }
  } else if (p.act === "throw") { k = 0.55; turn = false; if (p.t >= p.dur) g.setAct(p, "idle"); }
  else if (p.act === "cast") { k = 0.15; turn = false; const W = WORKINGS[p.mv]!; if (!p.hits.length && p.t >= W.cast) { p.hits.push(-1); working(g, p, p.mv); } if (p.mv === "flashover" && p.t < 0.2) { p.vx = Math.sin(p.face) * 27; p.vz = Math.cos(p.face) * 27; p.inv = Math.max(p.inv, 0.06); for (const e of g.near(p.x, p.z, 0.9, (q) => g.hostile(p, q))) if (!p.hits.includes(e.id)) { p.hits.push(e.id); g.hurt(e, { dmg: 17 * boost(p), poise: 24, kb: 3, dx: Math.sin(p.face), dz: Math.cos(p.face), by: p, el: "fire", burn: 3, stop: 0.05 }); g.ev("hit", e.x, e.z, { p: 1.4, a: p.face, id: e.id, s: "fire", q: p.id }); } g.heat.add(p.x, p.z, 0.8, 0.35); g.heat.ignite(p.x, p.z, 0.4, 0.45 * (mod(p, "tar") ? 2 : 1)); g.drift(p, dt); return; } if (p.t >= p.dur) g.setAct(p, "idle"); }
  else if (p.act === "stoke") {
    k = 0.3; const need = mod(p, "hearthhand") ? 0.38 : 0.72; const f = friend(g, p); if (!held(pl, "stoke")) g.setAct(p, "idle"); else if (f) { g.setAct(p, "hug", 9); f.pl!.hugWith = p.id; pl.hugWith = f.id; } else if (p.t >= need) { if (pl.coals > 0 && p.hp < p.max - 6) { pl.coals--; const am = 30 * (mod(p, "hearthhand") ? 1.35 : 1); heal(g, p, am); if (mod(p, "k_door")) { g.ev("ring", p.x, p.z, { p: 5 }); for (const q of g.livePlayers()) if (q !== p && dist(q.x, q.z, p.x, p.z) < 6) heal(g, q, am); for (const e of g.near(p.x, p.z, 4.5, (q) => g.hostile(p, q) && !q.boss)) { const d = dist(e.x, e.z, p.x, p.z) || 1; g.hurt(e, { dmg: 4, poise: 26, kb: 10, dx: (e.x - p.x) / d, dz: (e.z - p.z) / d, by: p, el: "blunt" }); } } p.t = 0; if (p.hp >= p.max - 6) g.setAct(p, "idle"); } else { if (pl.coals <= 0) g.ev("empty", p.x, p.z, { id: p.id }); g.setAct(p, "idle"); } }
  } else if (p.act === "hug") {
    k = 0; const f = g.get(pl.hugWith); if (!f?.pl || dist(f.x, f.z, p.x, p.z) > 2 || (!hugging(pl) && f.act === "down") || (!hugging(pl) && p.t > 0.75)) { g.setAct(p, "idle"); if (f?.pl) f.pl.hugWith = 0; pl.hugWith = 0; } else { p.face = dampAng(p.face, angOf(f.x - p.x, f.z - p.z), 14, dt); const kk = pl.hero === "odd" || f.pl.hero === "odd" ? 1.5 : 1; if (f.act === "down") { f.pl.hugT += dt * (pl.combatT < 2 ? 1 : 1.3) * kk; if (f.pl.hugT >= 1.5) { revive(g, f, 0.5, p); f.pl.hugT = 0; g.setAct(p, "idle"); } } else if (p.t >= 0.65 && !p.hits.length) { p.hits.push(1); if (p.hp >= p.max - 1 && f.hp >= f.max - 1) { for (const q of [p, f]) q.pl!.buffs.soaked = Math.max(q.pl!.buffs.soaked ?? 0, 25); g.ev("hug", (p.x + f.x) / 2, (p.z + f.z) / 2, { id: p.id }); } else if (pl.coals > 0 || f.pl.coals > 0) { if (pl.coals >= f.pl.coals) pl.coals--; else f.pl.coals--; heal(g, p, 30 * kk); heal(g, f, 30 * kk); if (mod(p, "warmhands") || mod(f, "warmhands")) for (const q of [p, f]) { q.pl!.buffs.strong = Math.max(q.pl!.buffs.strong ?? 0, 12); } g.ev("hug", (p.x + f.x) / 2, (p.z + f.z) / 2, { id: p.id }); g.flags.hugs = (g.flags.hugs ?? 0) + 1; } } }
  } else if (p.act === "stagger") { k = 0; turn = false; if (p.t >= p.dur) g.setAct(p, "idle"); }
  else if (p.act === "talk") k = 0;

  /* ---- transitions, in priority order: dash beats everything ---- */
  if (want(pl, "dash") && pl.dashes > 0 && p.act !== "stagger" && canCancel() && !pl.carryEgg) {
    take(pl, "dash"); pl.dashes--; pl.dashT = 0; const back = ml < 0.25; const d = back ? p.face : angOf(mx, mz); g.setAct(p, "dash", DASH_T, back ? "b" : ""); p.face = d; p.inv = DASH_INV; pl.perfect = 0.15; p.kx = p.kz = 0; pl.charge = 0; if (pl.combo) pl.comboT = COMBO_KEEP; g.ev("dash", p.x, p.z, { id: p.id, a: back ? d + Math.PI : d }); const f = 24; p.vx = Math.sin(back ? d + Math.PI : d) * f; p.vz = Math.cos(back ? d + Math.PI : d) * f; g.drift(p, dt); return;
  }
  const free = p.act === "idle", late = p.act === "atk" && move !== null && p.t >= move.next * (p.dur / move.dur); if (pl.carryEgg && press & B.use && pl.use) g.story.use(p, pl.use); if (press & (B.strike | B.heavy)) { if (g.flags.tune && g.story.answer(p, press & B.heavy ? 1 : 0)) pl.buf.strike = pl.buf.heavy = 0; else if (pl.carryEgg) g.story.hum(p); } if (pl.carryEgg && press & (B.coal | B.dash) && g.players.length > 1) g.story.tossEgg(p);
  if (!pl.carryEgg && (free || late || (p.act === "atk" && p.t < 0.05)) && (want(pl, "guard") || (held(pl, "guard") && (free || held(pl, "strike")))) && !(pl.buffs.lidout! > 0)) { const fresh = want(pl, "guard"); take(pl, "guard"); g.setAct(p, "guard", 9); pl.guardAt = !fresh ? g.time - 1 : /* kept up, not timed */ g.time - pl.lastGuard < 0.32 ? g.time - 0.12 : g.time; pl.lastGuard = g.time; pl.guardT = 0; g.ev("lid", p.x, p.z, { id: p.id }); }
  else if (!pl.carryEgg && (free || late || p.act === "guard")) {
    if (want(pl, "w1") || want(pl, "w2")) { const i = want(pl, "w1") ? 0 : 1; take(pl, i ? "w2" : "w1"); startWorking(g, p, i); }
    else if (want(pl, "coal")) { take(pl, "coal"); if (pl.coals > 0) g.setAct(p, "aim", 9); else g.ev("empty", p.x, p.z, { id: p.id }); }
    else if (want(pl, "heavy") && pl.buffs.wound! > 0) { take(pl, "heavy"); pl.buffs.wound = 0; p.face = aimFor(g, p, 3); g.ev("charged", p.x, p.z, { id: p.id }); begin(g, p, T.charged, "chg", pl.tool); pl.charge = 0; }
    else if (want(pl, "heavy") && (free || late)) { take(pl, "heavy"); g.setAct(p, "charge", 9); pl.charge = 0; }
    else if (want(pl, "strike") || (held(pl, "strike") && free && (T.ranged || c.auto || pl.combo > 0))) { take(pl, "strike"); const i = pl.combo % T.chain.length; begin(g, p, T.chain[i]!, "c" + i, pl.tool); pl.combo = (i + 1) % T.chain.length; pl.comboT = p.dur + COMBO_KEEP; pl.comboT = Math.max(pl.comboT, 0.6); if (i === T.chain.length - 1) pl.comboT = p.dur; }
    else if (free && press & B.use && pl.use) { g.story.use(p, pl.use); }
    else if (free && held(pl, "stoke") && pl.both <= 0 && !(pl.use && held(pl, "use") && pl.both === 0) && (want(pl, "stoke") || pl.stokeT > 0.12)) { take(pl, "stoke"); pl.stokeT = 0; const f = friend(g, p); if (f) { g.setAct(p, "hug", 9); pl.hugWith = f.id; } else if (p.hp < p.max - 6 || pl.coals === 0) { if (pl.coals > 0) g.setAct(p, "stoke", 9); else { g.ev("empty", p.x, p.z, { id: p.id }); } } }
  }
  void rel; if (held(pl, "stoke")) pl.stokeT += dt; else pl.stokeT = 0;

  /* ---- locomotion ---- */
  const now = p.act as string; if (now === "idle" || now === "guard" || now === "charge" || now === "atk" || now === "aim" || now === "throw" || now === "cast" || now === "stoke" || now === "stagger" || now === "hug") {
    const tx = mx * spd * k, tz = mz * spd * k, a = hyp(tx, tz) > hyp(p.vx, p.vz) ? acc : acc * 1.5, i = g.heat.idx(p.x, p.z), slip = g.map.isWater(p.x, p.z) && g.heat.snow[i]! > 0.2 && !mod(p, "boots") ? 0.42 : g.slick(p.x, p.z) && !mod(p, "boots") ? 0.34 : 1; p.vx = damp(p.vx, tx, a * slip, dt); p.vz = damp(p.vz, tz, a * slip, dt);
    if (turn && now === "idle") { if (c.aim && !c.auto && pl.combatT < 0.7) p.face = dampAng(p.face, angOf(c.ax, c.az), 22, dt); else if (ml > 0.15) p.face = dampAng(p.face, angOf(mx, mz), 22, dt); }
    // Feet do not walk off the ice by themselves: only a dash, a shove or the ice giving way puts you in.
    if (p.alt <= 0 && hyp(p.kx, p.kz) < 3.5 && !g.heat.hole(p.x, p.z)) { const m = 0.34, nx = p.x + p.vx * dt, nz = p.z + p.vz * dt; let edge = false; if (Math.abs(p.vx) > 0.05 && g.heat.hole(nx + Math.sign(p.vx) * m, p.z)) { p.vx = 0; edge = true; } if (Math.abs(p.vz) > 0.05 && g.heat.hole(p.x, nz + Math.sign(p.vz) * m)) { p.vz = 0; edge = true; } if (!edge && (p.vx || p.vz) && g.heat.hole(nx + p.vx * 0.05, nz + p.vz * 0.05)) { p.vx = p.vz = 0; edge = true; } if (edge && ml > 0.3) { if (pl.teeter <= 0) g.ev("teeter", p.x, p.z, { id: p.id }); pl.teeter = 0.35; } }
  }
  pl.teeter = Math.max(0, pl.teeter - dt); g.drift(p, dt);
}
const moveOf = (T: (typeof TOOLS)[string], n: string): Move | null => (n[0] === "c" && n !== "chg" ? T.chain[+n[1]!] ?? null : n === "dsh" ? T.dash : n === "hvy" || n === "spin" ? T.heavy : n === "chg" ? T.charged : null);
const pl0 = (p: Actor) => p.pl!.combatT;
export function friend(g: Game, p: Actor): Actor | null { let b: Actor | null = null, bd = 1.7; for (const q of g.players) { if (q === p || q.pl!.away || (g.duel?.on && g.duel.b !== -1)) continue; const d = dist(q.x, q.z, p.x, p.z) - (q.act === "down" ? 0.6 : 0); if (d < bd && (q.act === "down" || q.hp < q.max - 1 || p.hp < p.max - 1 || (d < 1.35 && pl0(p) > 4 && pl0(q) > 4))) { bd = d; b = q; } } return b; }
export function heal(g: Game, p: Actor, n: number) { p.hp = Math.min(p.max, p.hp + n); p.chill = 0; g.ev("heal", p.x, p.z, { id: p.id, p: n }); }
export function revive(g: Game, p: Actor, f: number, by?: Actor) { p.hp = Math.max(1, p.max * f); g.setAct(p, "idle"); p.inv = 1.6; p.frozen = 0; p.chill = 0; p.pl!.downT = 0; g.story.revived = g.time; g.ev("revive", p.x, p.z, { id: p.id, q: by?.id }); }
function drain(g: Game, p: Actor, n: number, s: string) { if (g.client) return; p.hp -= n; if (p.hp <= 0) goDown(g, p); void s; }
function goDown(g: Game, p: Actor) { p.hp = 0; g.setAct(p, "down", 99); p.vx = p.vz = 0; p.pl!.grabbed = 0; p.pl!.fish = undefined; p.pl!.soak = undefined; p.pl!.downT = 0; p.pl!.hugT = 0; p.pl!.downs++; p.pl!.charge = 0; p.burn = 0; if (p.pl!.carryEgg) g.story.dropEgg(p, true); g.ev("down", p.x, p.z, { id: p.id }); for (const q of g.players) if (q !== p && q.act !== "down" && mod(q, "nottoday")) { q.pl!.buffs.vow = 9; q.pl!.dashes = q.pl!.maxDash; g.ev("ring", q.x, q.z, { p: 4 }); for (const e of g.near(p.x, p.z, 4, (a) => g.hostile(q, a) && !a.boss)) { const d = dist(e.x, e.z, p.x, p.z) || 1; g.hurt(e, { dmg: 6, poise: 50, kb: 12, dx: (e.x - p.x) / d, dz: (e.z - p.z) / d, by: q, el: "blunt" }); } } }
/** On your back in the snow you can still drag yourself a little, and you can still make a noise. */
function down(g: Game, p: Actor, dt: number, press: number) { const pl = p.pl!, c = pl.cmd; pl.downT += dt; const m = Math.min(1, hyp(c.mx, c.mz)), held = pl.hugT > 0.05, sp = pl.downT > 0.7 && !held && m > 0.2 ? 1.15 * (0.55 + 0.45 * Math.sin(pl.downT * 5.5)) : 0; p.vx = sp ? (c.mx / (m || 1)) * sp : 0; p.vz = sp ? (c.mz / (m || 1)) * sp : 0; if (sp) p.face = dampAng(p.face, angOf(c.mx, c.mz), 4, dt); if (pl.bang! > 0) pl.bang! -= dt;
  if (press & (B.strike | B.heavy | B.guard) && !(pl.bang! > 0) && pl.downT > 0.4) { pl.bang = 2.6; g.ev("bang", p.x, p.z, { id: p.id }); if (!g.client) { for (const e of g.near(p.x, p.z, 3.4, (a) => g.hostile(p, a) && !a.boss)) { const d = dist(e.x, e.z, p.x, p.z) || 1; g.hurt(e, { dmg: 1, poise: 34, kb: 6, dx: (e.x - p.x) / d, dz: (e.z - p.z) / d, by: p }); } if (g.rng.chance(0.5)) g.bark(p, ["Oi! OI! Over here!", "I'm fine! I'm lying down!", "Get off! Get OFF!", "Any time you like."][g.rng.int(0, 3)]!, 1.8); } }
  g.drift(p, dt); p.pl!.hugT = Math.max(0, p.pl!.hugT - dt * 0.15); if (g.heat.at(p.x, p.z) > 0.12 && p.pl!.downT > 5 && g.livePlayers().length) revive(g, p, 0.35); }

/** The place itself: warmth, wind, fire underfoot. */
function env(g: Game, p: Actor, dt: number) {
  const pl = p.pl!, h = g.heat.at(p.x, p.z), i = g.heat.idx(p.x, p.z), fire = g.heat.fire[i]! > 0.3 && p.alt < 0.3; p.chill = Math.max(0, p.chill - dt * ((h > 0 ? 40 : 9) + (pl.buffs.soaked! > 0 ? 14 : 0))); if (p.chill >= 100 && p.frozen <= 0 && p.act !== "down") { p.frozen = 1.5; p.chill = 0; g.setAct(p, "idle"); pl.charge = 0; g.ev("freeze", p.x, p.z, { id: p.id, p: 0.4 }); }
  if (fire && p.inv <= 0 && !mod(p, "coat_leather") && p.act !== "dash" && p.act !== "down") p.burn += dt; else p.burn = Math.max(0, p.burn - dt * 2); if (p.burn > 0.45) { p.burn = 0.15; drain(g, p, 2.5 * pl.ease, "fire"); g.ev("singe", p.x, p.z, { id: p.id }); }
  if (p.act === "down") return; const calm = pl.combatT > 3.5; if (h > 0.12 && !fire) { const near = g.map.hearths.some((q) => q.lit && dist(q.x, q.z, p.x, p.z) < 4.5); const r = near ? (calm ? 16 : 5) : calm ? 3.5 : 0.8; p.hp = Math.min(p.max, p.hp + r * dt); if (near && pl.coals < pl.maxCoals) { pl.cold += dt; if (pl.cold > 0.35) { pl.cold = 0; pl.coals++; g.ev("stir", p.x, p.z, { id: p.id }); } } }
  const wind = g.storm * (mod(p, "coat_oilskin") ? 0 : 1); if (wind > 0.2 && !(pl.buffs.soaked! > 0) && h < 0.05 && !pl.carryEgg && pl.buffs.veil! <= 0 !== false && p.hp > p.max * 0.3) p.hp -= wind * dt * 2.2 * pl.ease;
}
/** Whoever is standing where this throw is going, with room in the pot. Foes come first. */
export function catcher(g: Game, p: Actor, d: number, foe: boolean): Actor | null { if ((g.duel?.on && g.duel.b !== -1) || (foe && !d)) return null; let b: Actor | null = null, bs = 0.5; for (const q of g.players) { if (q === p || q.act === "down" || q.pl!.away) continue; const D = dist(q.x, q.z, p.x, p.z); const da = Math.abs(angDiff(p.face, angOf(q.x - p.x, q.z - p.z))); if (D < 1.1 || D > 11 || (d && Math.abs(D - d) > 1.9 && (foe || da > (D < 3.5 ? 0.6 : 0.35)))) continue; /* close by, nobody misses for being a little to one side */ const a = da * (d ? Math.max(1, D * 0.3) : 1) * (D < 3.5 && !foe ? 0.55 : 1); if (a < bs) { bs = a; b = q; } } return b; }
function throwCoal(g: Game, p: Actor) {
  const pl = p.pl!, c = pl.cmd; pl.coals--; const t = g.get(pl.tgt); let d = c.aim && !c.auto ? clamp(c.ad, 1.5, 9.5) : t && !t.dead ? dist(t.x, t.z, p.x, p.z) : 5.5; const pal = catcher(g, p, c.aim && !c.auto ? d : 0, !!t && !t.dead); if (pal) d = dist(pal.x, pal.z, p.x, p.z); const T = 0.26 + d * 0.036; let tx = p.x + Math.sin(p.face) * d, tz = p.z + Math.cos(p.face) * d; if (t && !t.dead && (!c.aim || c.auto)) { tx = t.x + t.vx * T * 0.8; tz = t.z + t.vz * T * 0.8; }
  if (pal) { p.face = angOf(pal.x - p.x, pal.z - p.z); tx = pal.x + pal.vx * T * 0.8; tz = pal.z + pal.vz * T * 0.8; } const L = g.lob("coal", p, tx, tz, T, { dmg: 14 * boost(p), heat: 1 }); if (pal) L.to = pal.id; else if (pl.coals === 0 && mod(p, "lastcoal")) L.last = true; if (mod(p, "splitcoal") && !pal) for (const s of [-1, 1]) g.lob("ember", p, tx + Math.cos(p.face) * s * 1.7, tz - Math.sin(p.face) * s * 1.7, T * 1.08, { dmg: 7, heat: 1 }); g.setAct(p, "throw", 0.24); pl.combatT = Math.min(pl.combatT, 2); g.ev("throw", p.x, p.z, { id: p.id });
}
function throwLid(g: Game, p: Actor) {
  const pl = p.pl!; p.face = aimFor(g, p, 8); g.shoot("lid", p, p.face, 21, { dmg: 13 * toolDmg(p) * boost(p), life: 4, r: 0.42, pierce: 4 }); pl.buffs.lidout = 4; g.setAct(p, "throw", 0.24); g.ev("lidthrow", p.x, p.z, { id: p.id });
}
function startWorking(g: Game, p: Actor, i: 0 | 1) {
  const pl = p.pl!, id = pl.w[i], W = WORKINGS[id]; if (!W) return; const cost = Math.max(1, W.cost - (mod(p, "oldtrade") ? 1 : 0)); if (pl.cd[i]! > 0 || pl.coals < cost) { g.ev("empty", p.x, p.z, { id: p.id, s: pl.cd[i]! > 0 ? "cd" : "coal" }); return; }
  pl.coals -= cost; pl.cd[i] = W.cd; p.face = aimFor(g, p, 6); g.setAct(p, "cast", W.dur, id); pl.combatT = Math.min(pl.combatT, 1); g.ev("cast", p.x, p.z, { id: p.id, s: id }); if (id === "flashover") p.inv = 0.22;
  if (mod(p, "chorus") && !g.client) for (const q of g.players) if (q !== p && (q.act === "idle" || q.act === "atk" || q.act === "guard") && !q.pl!.away && !q.pl!.busy && !q.pl!.carryEgg && !q.pl!.fish && dist(q.x, q.z, p.x, p.z) < 5) { q.face = p.face; g.setAct(q, "cast", W.dur, id); q.pl!.combatT = 0; g.ev("cast", q.x, q.z, { id: q.id, s: id }); g.ev("chorus", q.x, q.z, { id: q.id }); if (id === "flashover") q.inv = 0.22; }
}
function working(g: Game, p: Actor, id: string) { if (g.client) return;
  const pl = p.pl!, fx = Math.sin(p.face), fz = Math.cos(p.face), b = boost(p), foe = (a: Actor) => g.hostile(p, a);
  switch (id) {
    case "bellows": { g.ev("bellows", p.x, p.z, { a: p.face }); for (const e of g.near(p.x, p.z, 6, foe)) { const dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz) || 1; if (Math.abs(angDiff(p.face, angOf(dx, dz))) > 0.75) continue; const hot = e.burn > 0; g.hurt(e, { dmg: (hot ? 15 : 7) * b, poise: 24, kb: 17 * (1.15 - d / 9), dx: dx / d, dz: dz / d, by: p, el: hot ? "fire" : "blunt", burn: hot ? 3.5 : 0 }); if (!e.boss) e.stop = 0.04; }
      for (const q of g.projs) if (q.team !== p.team && dist(q.x, q.z, p.x, p.z) < 6.5 && Math.abs(angDiff(p.face, angOf(q.x - p.x, q.z - p.z))) < 1) { q.team = p.team; q.owner = p.id; q.vx = fx * 16; q.vz = fz * 16; q.hits.length = 0; if (q.kind === "keg") { q.rest = false; q.vy = 4; q.life = q.t + 1.2; q.vx = fx * 9; q.vz = fz * 9; } }
      for (const i of [...g.heat.burning]) { const x = (i % g.heat.n) + 0.5, z = ((i / g.heat.n) | 0) + 0.5, d = dist(x, z, p.x, p.z); if (d < 5.5 && Math.abs(angDiff(p.face, angOf(x - p.x, z - p.z))) < 0.9) for (let s = 1; s <= 3; s++) { g.heat.add(x + fx * s, z + fz * s, 0.7, 0.4); g.heat.ignite(x + fx * s, z + fz * s, 0.3, 0.3); } } break; }
    case "firedog": { const old = g.actors.filter((a) => a.kind === "firedog" && a.owner === p.id); while (old.length >= 2) old.shift()!.gone = true; const x = p.x + fx * 1.1, z = p.z + fz * 1.1; const d = g.spawn("firedog", x, z, { owner: p.id, face: p.face, hp: 70, max: 70, dur: 14 }); d.ai = undefined; d.burn = 0; g.ev("plant", x, z); break; }
    case "slag": { const t = g.get(pl.tgt), c = pl.cmd, d = c.aim && !c.auto ? clamp(c.ad, 2, 8) : t ? clamp(dist(t.x, t.z, p.x, p.z), 2, 8) : 5; g.lob("slag", p, p.x + fx * d, p.z + fz * d, 0.5 + d * 0.03, { dmg: 34 * b, heat: 2 }); break; }
    case "kettle": g.zone("kettle", p.x + fx * 0.8, p.z + fz * 0.8, 2.8, 7, p); g.ev("plant", p.x + fx * 0.8, p.z + fz * 0.8, { s: "kettle" }); break;
    case "gocold": pl.buffs.cold = 5; for (const a of g.actors) if (a.ai && a.ai.target === p.id && KINDS[a.kind]?.sense === "heat") a.ai.aware = 0; g.ev("gocold", p.x, p.z, { id: p.id }); break;
    case "quench": { g.ev("quench", p.x, p.z, { p: 3.6 }); g.heat.douse(p.x, p.z, 3.6); for (const e of g.near(p.x, p.z, 3.6, foe)) { const d = Math.max(0.1, dist(e.x, e.z, p.x, p.z)), hot = e.burn > 0; e.burn = 0; g.hurt(e, { dmg: (hot ? 24 : 12) * b, poise: hot ? 90 : 16, kb: -4, dx: (e.x - p.x) / d, dz: (e.z - p.z) / d, by: p, el: "frost", chill: KINDS[e.kind]?.cold ? 62 : 85 }); if (hot) heal(g, p, 5); } if (g.map.isWater(p.x, p.z)) for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) { const i = g.heat.idx(p.x + x, p.z + z); g.heat.ice[i] = Math.min(1, g.heat.ice[i]! + 0.6); } break; }
    case "flashover": break;
  }
}

/** Harm to a player. Returns -1 for a miss, 0 when turned aside, otherwise damage taken. */
export function playerHurt(g: Game, p: Actor, h: Hurt): number {
  const pl = p.pl!, by = h.by ?? null; if (p.act === "down" || pl.away || pl.busy || g.client || (g.duel && g.duel.t < 0)) return -1;
  if (p.inv > 0 && !h.soft) { if (pl.perfect > 0 && p.act === "dash") { pl.perfect = 0; g.ev("slip", p.x, p.z, { id: p.id }); heal2(p, 4); pl.stir += 0.5; if (mod(p, "shoes")) for (const q of g.livePlayers()) if (dist(q.x, q.z, p.x, p.z) < 7) q.pl!.buffs.quick = Math.max(q.pl!.buffs.quick ?? 0, 3); if (mod(p, "secondwind")) { pl.dashes = Math.min(pl.maxDash, pl.dashes + 1); pl.buffs.quick = 2.5; } if (g.players.length === 1) { g.slow = 0.35; g.slowT = 0.16; } } return -1; }
  pl.combatT = 0; const face = h.dx || h.dz ? Math.abs(angDiff(p.face, angOf(-h.dx, -h.dz))) : 0; const guard = p.act === "guard" && face < 1.45 && !h.soft;
  if (guard) {
    const win = 0.17 + (pl.hero === "maren" ? 0.06 : 0) + (pl.ease < 1 ? 0.05 : 0); if (g.time - pl.guardAt < win) {
      if (g.duel?.lesson) g.duel.lesson++; if (mod(p, "belt")) for (const q of g.livePlayers()) if (dist(q.x, q.z, p.x, p.z) < 6) heal(g, q, 6); g.ev("deflect", p.x + Math.sin(p.face) * 0.6, p.z + Math.cos(p.face) * 0.6, { a: p.face, id: p.id }); p.stop = 0.07; p.inv = 0.25; pl.guardAt = g.time - 0.02; const n = mod(p, "bell") ? 2 : 1; pl.coals = Math.min(pl.maxCoals, pl.coals + n); if (mod(p, "answer")) pl.buffs.wound = 1.4;
      if (h.proj) { const q = h.proj, s = hyp(q.vx, q.vz) * 1.25, a = by && !by.dead ? angOf(by.x - p.x, by.z - p.z) : p.face; q.team = p.team; q.owner = p.id; q.vx = Math.sin(a) * s; q.vz = Math.cos(a) * s; q.dmg *= 2.2; q.t = 0; if (mod(p, "mirror")) for (const s2 of [-0.25, 0.25]) g.shoot(q.kind, p, a + s2, s, { dmg: q.dmg, heat: q.heat, life: q.life }); }
      else if (by) { if (by.boss?.id === "tam") by.boss.data.warm = Math.min(100, (by.boss.data.warm ?? 0) + 6); by.stop = 0.12; g.hurt(by, { dmg: 6, poise: by.boss ? 42 : 60, kb: 5, dx: -h.dx, dz: -h.dz, by: p, el: "blunt", unblock: true }); if (by.ai && by.crack > 0) by.ai.mem.crackBy = p.id; if (by.act === "hit" || by.act === "wind") { g.release(by); g.setAct(by, by.boss ? "rec" : "stagger", by.boss ? 0.8 : 0.6); } }
      if (mod(p, "ringinglid")) { g.ev("ring", p.x, p.z, { p: 3.4 }); for (const e of g.near(p.x, p.z, 3.4, (a) => g.hostile(p, a))) { const d = dist(e.x, e.z, p.x, p.z) || 1; g.hurt(e, { dmg: 8, poise: 40, kb: 9, dx: (e.x - p.x) / d, dz: (e.z - p.z) / d, by: p, el: "blunt" }); } } return 0;
    }
    if (!h.unblock) { pl.lid -= h.dmg * 1.7; pl.lidT = 1.1; p.kx += h.dx * (h.kb ?? 3) * 0.7; p.kz += h.dz * (h.kb ?? 3) * 0.7; g.ev("block", p.x + Math.sin(p.face) * 0.6, p.z + Math.cos(p.face) * 0.6, { a: p.face, id: p.id }); if (pl.lid <= 0) { pl.lid = 40; g.setAct(p, "stagger", 0.75); g.ev("guardbreak", p.x, p.z, { id: p.id }); } const d = h.dmg * 0.12 * pl.ease * g.hard; p.hp = Math.max(1, p.hp - d); return 0; }
  }
  let d = g.duel && by?.pl ? h.dmg * 0.5 : h.dmg * pl.ease * g.hard; if (pl.grabbed && by?.id !== pl.grabbed) d *= 0.6; if (h.el === "fire" && mod(p, "coat_leather")) d *= 0.15; if (h.el === "frost" && mod(p, "coat_oilskin")) d *= 0.6; if (h.chill && !(mod(p, "coat_oilskin"))) p.chill += h.chill * (pl.ease < 1 ? 0.7 : 1); if (by?.kind === "wolf" && mod(p, "coat_wolfskin")) d *= 0.75; if (!g.duel && g.players.some((q) => mod(q, "shoulder") && (q === p ? beside(g, p, 3.2) : q.act !== "down" && dist(q.x, q.z, p.x, p.z) < 3.2))) d *= 0.78;
  p.hp -= d; p.flash = 1; p.lastHit = 0; const kb = h.kb ?? 3; p.kx += h.dx * kb; p.kz += h.dz * kb; if (h.stop) p.stop = Math.max(p.stop, h.stop); g.ev("ouch", p.x, p.z, { id: p.id, p: d, a: angOf(h.dx, h.dz), s: h.proj ? "proj:" + h.proj.kind : by ? by.kind + ":" + (h.mv ?? "") : h.el });
  if (p.hp <= 0 && mod(p, "marble") && !(pl.buffs.marble! > 0) && !g.duel) { p.hp = 12; p.inv = 1.4; pl.buffs.marble = 90; g.ev("marble", p.x, p.z, { id: p.id }); for (const e of g.near(p.x, p.z, 3.6, (a) => g.hostile(p, a))) { const q = dist(e.x, e.z, p.x, p.z) || 1; g.hurt(e, { dmg: 6, poise: 50, kb: 12, dx: (e.x - p.x) / q, dz: (e.z - p.z) / q, by: p, el: "blunt" }); } return d; }
  if (p.hp <= 0) { goDown(g, p); return d; } p.inv = Math.max(p.inv, h.soft ? 0 : 0.36); const iw = mod(p, "ironwill") && (p.act === "charge" || (p.act === "atk" && (pl.last === "hvy" || pl.last === "chg"))); if (!h.soft && !iw && !pl.carryEgg) { const hv = d > 18 || Math.abs(kb) > 9; g.setAct(p, "stagger", hv ? 0.4 : 0.2); pl.charge = 0; pl.combo = 0; } if (pl.carryEgg && d > 14 && !h.soft) g.story.dropEgg(p, true); void sat; return d;
}
const heal2 = (p: Actor, n: number) => { p.hp = Math.min(p.max, p.hp + n); };
export type { Cmd };
