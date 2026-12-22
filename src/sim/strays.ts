import { angOf, clamp, dist, turnTo } from "../core/math";
import { steer, travel } from "./ai";
import type { Game } from "./game";
import { heal, recalc } from "./player";
import type { Story } from "./story";
import type { Choice, Node } from "./text";
import { Team, type Actor, type Squad } from "./types";

/**
 * Things that happen on the road, between the places with names. One at a time, a little way ahead of whoever is walking.
 * What is out there now lives in flags so that a guest can draw it: st_k (which), st_x, st_z, st_s (how far along). sy1..sy6 count how often each was met.
 */
export const enum S { None, Scent, Chimney, Duchess, Pair, Cart, Line }
/** Lamps Wen Harrow puts back up along the roads, once he has been thawed out of his own house. */
export const LAMPS: [number, number][] = [[131, 209], [125.5, 192], [124.8, 174], [161, 135], [179, 125.5], [96, 135.4], [77, 128.4], [100, 193], [82, 206.4], [152, 216.6], [177, 205], [220.4, 86], [215, 162], [33.8, 80], [46.6, 170]];
const LODGE = { x: 189.5, z: 203.5 };
/** Where nothing should happen, because something already does. */
const TAKEN: [number, number, number][] = [[206, 112, 24], [46, 111, 26], [62, 216, 20], [219, 211, 20], [128, 142, 32], [216, 45, 18], [224, 34, 16], [38, 40, 16], [128, 62, 46], [128, 234, 14]];
const A = (g: Game) => g.flags.st_k ?? 0;
const brainOf = (x: number, z: number) => ({ role: "engage" as const, roleT: 0, goal: { x, z }, cd: 1, think: 0, tx: 0, tz: 1, seen: 0, mem: {} as Record<string, number>, home: { x, z }, feint: 0, token: 0, pathT: 0, stuck: 0, aware: 0, mood: "", target: 0 });

export class Strays {
  /** Raised while the frozen walk by. */ storm = 0;
  private wait = 30; private trail: { x: number; z: number }[] = []; private tt = 0; private t = 0; private crew: Actor[] = []; private foes: Actor[] = []; private hurt = 0; private dir = { x: 0, z: -1 }; private bark = 0; private next: S = 0; private tries = 0; private awake = false; private melt = 0;
  constructor(private st: Story, private g: Game) {}
  get s() { return this.g.flags.st_s ?? 0; } set s(v: number) { this.g.flags.st_s = v; } get x() { return this.g.flags.st_x ?? 0; } get z() { return this.g.flags.st_z ?? 0; }
  private near(r: number) { return this.g.livePlayers().find((p) => dist(p.x, p.z, this.x, this.z) < r); }
  private squad(id: string, kind: string, team?: Team): Squad { const q: Squad = { id, kind, members: [], state: "calm", t: 0, last: { x: this.x, z: this.z, t: -99 }, target: 0, morale: 1, leader: 0, home: { x: this.x, z: this.z, r: 3 }, leash: 30, tokT: 0, bark: 0, start: 1 }; this.g.squads.push(q); void team; return q; }
  private put(q: Squad, kind: string, x: number, z: number, o: Partial<Actor> = {}) { const g = this.g; for (let i = 0; i < 8 && !g.map.walkable(x, z, 0.5); i++) { x += g.rng.range(-1, 1); z += g.rng.range(-1, 1); } const a = g.spawn(kind, x, z, { squad: q, ...o }); a.ai = brainOf(x, z); q.members.push(a); q.leader ||= a.id; q.start = q.members.length; return a; }

  /** Put something at a place. The tests and the road both come through here. */
  begin(k: S, x: number, z: number, dx = 0, dz = -1) {
    const g = this.g, f = g.flags; this.end(); f.st_k = k; f.st_x = x; f.st_z = z; f.st_s = 0; this.t = this.hurt = this.bark = this.melt = 0; this.dir = { x: dx, z: dz };
    if (k === S.Duchess) { const o = this.put(this.squad("~ox", "ox"), "ox", x, z, { name: "Duchess", team: Team.Folk, face: g.rng.range(-0.6, 0.6) }); o.max *= 2; o.hp = o.max; this.crew = [o]; }
    if (k === S.Pair) { const q = this.squad("~pair", "hollow"); this.crew = [this.put(q, "hollow", x - 0.42, z, { team: Team.Folk, face: 0.5 }), this.put(q, "picker", x + 0.42, z + 0.05, { team: Team.Folk, face: -0.5 })]; }
    if (k === S.Cart) { const q = this.squad("~cart", "ganger"), n = 1 + g.players.length, w = this.squad("~cold", "hollow"); this.crew = [this.put(q, "ganger", x + 1.4, z + 1.2), this.put(q, "shield", x - 1.5, z + 1)]; for (const a of this.crew) { a.max *= 1.5; a.hp = a.max; } for (let i = 0; i < n + 1; i++) this.foes.push(this.put(w, i % 3 === 2 ? "picker" : "hollow", x + Math.sin(i * 1.9) * 7, z + Math.cos(i * 1.9) * 6)); for (const q2 of [q, w]) { q2.state = "fight"; q2.target = (q2 === q ? this.foes : this.crew)[0]!.id; q2.last = { x, z, t: g.time }; for (const m of q2.members) m.ai!.aware = 2; } }
    if (k === S.Line) { const q = this.squad("~line", "hollow"), n = 7; for (let i = 0; i < n; i++) this.crew.push(this.put(q, i === 2 ? "warden" : i % 3 === 1 ? "picker" : "hollow", x - dx * i * 1.9, z - dz * i * 1.9, { team: Team.Folk, face: angOf(dx, dz) })); }
  }
  end() { const g = this.g; for (const a of [...this.crew, ...this.foes]) if (!a.dead) { a.gone = true; } this.crew = []; this.foes = []; g.flags.st_k = 0; g.flags.st_s = 0; }
  private met() { const k = "sy" + A(this.g); this.g.flags[k] = (this.g.flags[k] ?? 0) + 1; }

  usable(at: (id: string, kind: string, label: string, x: number, z: number, r: number, y?: number, bias?: number) => void) {
    const k = A(this.g), coal = " (1 coal)"; if (!k || this.st.F("egg_out")) return;
    if (k === S.Chimney && this.s === 0) at("~", "talk", this.t > 0 && this.bark > 0 ? "Answer the chimney" : "Listen at the chimney", this.x, this.z, 2.7, 2.3);
    if (k === S.Duchess && this.s === 0) at("~", "look", "Set a coal against the ice" + coal, this.x, this.z, 3.1, 2.6);
    if (k === S.Pair && this.s === 0) at("~", "look", "Look closer", this.x, this.z, 2.4, 2.4);
    if (k === S.Cart && this.s === 1) at("~", "look", this.hurt ? "Help yourself to the cart" : "Take what they are offering", this.x, this.z, 2.8, 1.9);
    if (k === S.Line && this.s < 2) { const l = this.crew[this.crew.length - 1]; if (l) at("~", "look", "Look at the last one", l.x, l.z, 2.6, 2.4); }
  }
  use(p: Actor) {
    const g = this.g, st = this.st, k = A(g); if (k === S.Chimney) st.say(st.F("sy2") ? "y_wen3" : "y_wen", null, p); else if (k === S.Pair) st.say("y_pair", null, p); else if (k === S.Line) { this.s = 1; st.say("y_line", null, p); }
    else if (k === S.Duchess) { if (p.pl!.coals < 1) { g.ev("empty", p.x, p.z, { id: p.id }); return; } p.pl!.coals--; g.heat.add(this.x, this.z, 2.2, 0.8); this.melt += 1.6; g.ev("brazier", this.x, this.z); }
    else if (k === S.Cart) { this.s = 2; for (const q of g.players) q.pl!.coals = q.pl!.maxCoals; st.give("scrip", 4); st.give("bogiron", 1); g.ev("box", this.x, this.z); st.toast(this.hurt ? "Full pots, four scrip and a lump of bog iron. Nobody is left to tell Dagny who it was." : "Full pots, four scrip and a lump of bog iron. “We never saw you,” they say, and wave."); if (!this.hurt) g.flags.sootowe = (g.flags.sootowe ?? 0) + 1; this.met(); this.leave(); }
  }
  /** What the dialogue does. */
  pay() { const g = this.g, by = g.get(this.st.dlg?.by ?? 0) ?? g.players[0]!, q = by.pl!.coals > 0 ? by : g.players.find((p) => p.pl!.coals > 0); if (q) q.pl!.coals--; g.ev("brazier", this.x, this.z); }
  warm() { const g = this.g; this.pay(); g.heat.add(this.x, this.z, 2, 0.7); this.s = 1; this.t = 0; for (const a of this.crew) { g.setAct(a, "rest", 9); g.ev("rest", a.x, a.z, { id: a.id }); } this.met(); }
  stoveLit() { const g = this.g; this.pay(); g.heat.add(this.x, this.z, 4.5, 1); this.s = 1; this.t = 0; for (let i = 0; i < 5; i++) g.ev("snowburst", this.x + Math.sin(i * 1.3) * 1.7, this.z + Math.cos(i * 1.3) * 1.4, { p: 2 }); g.ev("box", this.x, this.z); g.flags.lamps = 1; this.st.give("scrip", 5); this.met(); }
  lightLine() { const g = this.g; this.pay(); this.s = 2; this.t = 0; const l = this.crew[this.crew.length - 1]!; g.ev("lantern", l.x, l.z); this.met(); }
  /** Bettany pays for good news in the only coin she has. */ dance() { const g = this.g; for (const p of g.livePlayers()) { heal(g, p, 200); p.pl!.buffs.fed = 420; recalc(p); p.hp = p.max; } this.st.give("scrip", 6); }
  private leave() { this.wait = 75; }
  /** Which way the procession is going. */ get heading() { return this.dir; }

  step(dt: number) {
    const g = this.g, st = this.st; if (g.client || g.mapId !== "vale") return; this.lamps(); if (!this.awake) { this.awake = true; this.end(); }
    if (g.flags.duchess && Math.floor(g.time) !== Math.floor(g.time - dt) && g.players.some((p) => dist(p.x, p.z, LODGE.x, LODGE.z) < 44) && !g.actors.some((a) => a.kind === "ox" && a.team === Team.Folk && !a.gone)) { const o = g.spawn("ox", LODGE.x, LODGE.z, { name: "Duchess", team: Team.Folk }); o.max *= 2; o.hp = o.max; o.ai = brainOf(LODGE.x, LODGE.z); }
    const want = A(g) === S.Line && this.s < 3 ? 0.85 : 0; this.storm += clamp(want - this.storm, -dt * 0.25, dt * 0.25);
    if (A(g)) { if (st.F("egg_out") || st.siege || g.duel || g.livePlayers().length && !this.near(54)) { this.end(); this.leave(); return; } this.t += dt; this.bark -= dt; this.run(dt); return; }
    if (!st.F("met_marrow") || st.F("egg_out") || st.siege || st.boss || g.duel || st.dlg || st.ride || g.noSpawn) return; const L = g.livePlayers(), p = L[0]; if (!p || L.some((q) => q.pl!.combatT < 5)) return;
    if ((this.tt += dt) > 1) { this.tt = 0; this.trail.push({ x: p.x, z: p.z }); if (this.trail.length > 5) this.trail.shift(); } const o = this.trail[0]; if (!o || this.trail.length < 5) return; const d = dist(p.x, p.z, o.x, o.z); if (d < 11) return; this.wait -= dt; if (this.wait > 0) return;
    const k = this.next || this.choose(); this.next = k; if (!k) { this.wait = 30; return; } const dx = (p.x - o.x) / d, dz = (p.z - o.z) / d;
    for (let i = 0; i < 14; i++) { const an = Math.atan2(dx, dz) + g.rng.range(-0.3, 0.3) * (1 + i * 0.25), r = k === S.Scent ? g.rng.range(15, 19) : g.rng.range(25, 32), x = p.x + Math.sin(an) * r, z = p.z + Math.cos(an) * r; if (!this.fits(x, z, k)) continue; this.next = 0; this.tries = 0; const s = g.rng.chance(0.5) ? 1 : -1; k === S.Line ? this.begin(k, x + dz * s * 13, z - dx * s * 13, -dz * s, dx * s) : this.begin(k, x, z, dx, dz); return; } this.wait = 2; if (++this.tries > 14) { this.tries = 0; this.next = 0; }
  }
  private fits(x: number, z: number, k: S) { const g = this.g; if (x < 14 || z < 14 || x > 242 || z > 236) return false; if (TAKEN.some(([a, b, r]) => dist(x, z, a, b) < r) || g.map.hearths.some((h) => dist(x, z, h.x, h.z) < 15) || g.squads.some((q) => dist(q.home.x, q.home.z, x, z) < 15) || g.map.spawns.some((q) => dist(q.x, q.z, x, z) < (k === S.Scent ? 6 : 10))) return false; const R = k === S.Chimney ? 2.6 : k === S.Line ? 1.4 : 1.6; for (let i = 0; i < 9; i++) { const a = i * 0.785, r = i ? R : 0, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (!g.map.walkable(px, pz, 0.5) || g.map.isWater(px, pz) || Math.abs(g.map.height(px, pz) - g.map.height(x, z)) > 0.7) return false; } return true; }
  /** New things first, and the dog's nose in between. */
  private choose(): S { const g = this.g, f = g.flags, n = (k: S) => f["sy" + k] ?? 0, pool: S[] = []; if (st0(this.st) && !f.st_sc) { f.st_sc = 1; return (f.st_last = S.Scent); } if (!n(S.Chimney)) pool.push(S.Chimney); if (!n(S.Duchess)) pool.push(S.Duchess); if (!n(S.Pair)) pool.push(S.Pair); if (!n(S.Cart) && !f.ended) pool.push(S.Cart); if (!n(S.Line) && !f.ended && this.st.heard() > 0) pool.push(S.Line); const last = f.st_last ?? 0; if (last !== S.Scent && st0(this.st) && g.rng.chance(pool.length ? 0.4 : 1)) pool.splice(0, 99, S.Scent); if (!pool.length && !f.ended && st0(this.st)) pool.push(S.Cart); const k = pool.length ? g.rng.pick(pool) : 0; f.st_last = k; return k; }

  private run(dt: number) {
    const g = this.g, st = this.st, k = A(g); if (k === S.Chimney || k === S.Cart) { const R = k === S.Chimney ? 1.75 : 1; for (const a of g.near(this.x, this.z, R)) { const d = dist(a.x, a.z, this.x, this.z) || 1e-3; /* only ever outward: near() counts anyone whose coat touches the ring, and pulling those in made the cart a trap */ if (d >= R) continue; a.x = this.x + ((a.x - this.x) / d) * R; a.z = this.z + ((a.z - this.z) / d) * R; } }
    if (k === S.Scent) {
      if (!st.dog || st.dog.gone) { this.end(); return; } const d = st.dog; if (this.s === 0 && this.t > 0.4) { this.s = 1; g.ev("dogsave", d.x, d.z); st.toast2("scent", "Suet has smelled something. Follow him."); }
      if (this.s === 2 && this.t > 1.7) { this.s = 3; this.t = 0; this.find(); } if (this.s === 3 && this.t > 1.5) { this.met(); this.end(); this.wait = st.F("ended") ? 100 : 45; return; } if (this.t > 60) { this.end(); this.leave(); }
    } else if (k === S.Chimney) {
      if (this.s === 0 && this.bark <= 0 && !st.dlg && this.near(13)) { this.bark = 7; g.ev("voice", this.x, this.z, { s: ["Hello?", "HELLO?", "Somebody's walking on my roof.", "I can hear boots!", "Mind the gutter!"][(this.melt++) % 5]! }); }
      if (this.s === 1 && this.t > 2.4 && !st.dlg) { this.s = 2; st.say("y_wen2", null); this.leave(); } if (this.s === 2 && Math.floor(this.t * 3) !== Math.floor((this.t - dt) * 3)) g.heat.add(this.x, this.z, 3, 0.06);
    } else if (k === S.Duchess) {
      const o = this.crew[0]!; if (this.s === 0) { o.x = this.x; o.z = this.z; o.vx = o.vz = 0; o.hp = o.max; const h = g.heat.at(this.x, this.z); this.melt = Math.max(0, this.melt + (h > 0.15 ? h * dt * 0.9 : 0)); if (this.near(12)) st.toast2("duchess", "A rime ox, up to her chest in a hole that froze while she was still deciding. She has a brass tag in her ear."); if (this.bark <= 0 && this.near(16)) { this.bark = 6; g.ev("alert", o.x, o.z, { s: "ox" }); } if (this.melt > 3) { this.s = 1; this.t = 0; g.ev("icebreak", o.x, o.z, { p: 2 }); g.ev("splash", o.x, o.z); g.ev("snowburst", o.x, o.z, { p: 2.5 }); st.toast("DUCHESS, says the tag. RETURN TO BRAND. She shakes herself over everybody and sets off for the lodge at her own pace."); this.met(); } }
      else { this.g.flags.st_x = o.x; this.g.flags.st_z = o.z; if (o.dead) { this.end(); this.leave(); } else if (dist(o.x, o.z, LODGE.x, LODGE.z) < 5) this.home(); }
    } else if (k === S.Pair) { if (this.s === 1 && this.t > 5 && !st.dlg) { this.s = 2; st.say("y_pair2", null); this.crew = []; this.end(); this.leave(); } }
    else if (k === S.Cart) {
      for (const a of this.crew) if (!a.dead && a.lastHit < 0.1 && g.get(a.lastBy)?.pl) this.hurt = 1; const cold = this.foes.some((a) => !a.dead && !a.gone), men = this.crew.filter((a) => !a.dead && !a.gone); if (this.bark <= 0 && cold && men[0] && this.near(20)) { this.bark = 6; g.bark(g.rng.pick(men), g.rng.pick(["Get OFF it! You don't even EAT coal!", "Bearers! Don't just stand there!", "Not the cart! Dagny counts the cart!", "They're after the load! Swing at something!"]), 3); }
      if (this.s === 0 && !cold) { this.s = 1; this.t = 0; if (men[0] && !this.hurt && !st.F("sootpeace")) { const q = men[0].squad!; q.state = "yield"; for (const m of men) { g.setAct(m, "watch", 999); m.ai!.token = 0; } if (this.near(24)) g.bark(men[0], "…You didn't have to do that. Go on. Fill your pots.", 4); } else if (men[0] && this.near(24) && !this.hurt) g.bark(men[0], "Good to have you on the right side of it. Fill your pots.", 4); } if (this.s === 2 && this.t > 4 && !this.near(20)) { this.end(); this.leave(); }
    } else if (k === S.Line) {
      const L = this.crew.filter((a) => !a.gone), l = L[L.length - 1]; if (this.s < 2 && L[0]) { this.g.flags.st_x = L[(L.length - 1) >> 1]!.x; this.g.flags.st_z = L[(L.length - 1) >> 1]!.z; if (g.livePlayers().some((p) => L.some((a) => dist(p.x, p.z, a.x, a.z) < 13))) st.toast2("line", "They are all going the same way. Not one of them has looked at you."); if (this.t > 70) { this.end(); this.leave(); return; } }
      if (this.s === 2) { const n = Math.floor((this.t - 3.2) / 0.55); L.forEach((a, i) => { if (L.length - 1 - i <= n && a.act !== "rest" && !a.dead) { g.setAct(a, "rest", 9); g.ev("rest", a.x, a.z, { id: a.id }); } }); if (L.every((a) => a.dead) && !st.dlg) { this.s = 3; st.say("y_line2", null); g.flags.st_x = l?.x ?? this.x; g.flags.st_z = l?.z ?? this.z; this.crew = []; this.end(); this.leave(); } }
    }
  }
  /** She is Nessa's, and everybody will see her standing there from now on. */
  private home() { const g = this.g, st = this.st, by = g.livePlayers().some((p) => dist(p.x, p.z, LODGE.x, LODGE.z) < 26); g.flags.duchess = 1; const o = this.crew[0]!; o.squad = undefined; o.ai!.home = { ...LODGE }; g.squads = g.squads.filter((q) => q.id !== "~ox"); this.crew = []; this.end(); this.leave(); if (by) { st.give("meat", 2); const n = g.actors.find((a) => a.npc === "nessa"); if (n) g.bark(n, "That's my ox. That is MY OX.", 4); } }
  private find() {
    const g = this.g, st = this.st, n = g.flags.sy1 ?? 0, x = this.x, z = this.z, d = (k: string, c: number) => g.drop(k, x, z, c); g.ev("snowburst", x, z, { p: 1.6 }); g.ev("treasure", x, z);
    const r = n < 4 ? n : 4 + g.rng.int(0, 3); if (r === 0) { d("scrip", 3); d("bogiron", 1); st.toast("A bearer's pack with the strap cut. Somebody's pay, and a photograph of a horse."); } else if (r === 1) { d("bogiron", 2); st.toast("Bog iron, wrapped in a good shirt. They must have meant to come back."); } else if (r === 2) { st.giveFit(["wickwrap", "wolftooth", "tar", "leadcore"][g.rng.int(0, 3)]!, x, z); } else if (r === 3) { d("keepsake", 2); st.toast("Two mittens on one string. Pip will want to know about these."); } else if (r === 4) { d("scrip", 4); st.toast("A tin with four scrip in it and a note: FOR THE DENTIST."); } else if (r === 5) { d("bogiron", 2); } else if (r === 6) { d("meat", 1); st.toast("A bone. He is very proud. There is some meat on it."); } else { d("scrip", 2); d("bogiron", 1); }
    if (st.dog) g.setAct(st.dog, "happy", 1.2);
  }
  /** Lit lamps keep a little patch of road clear. */
  private lamps() { const g = this.g; if (!g.flags.lamps || Math.floor(g.time * 2) === this.lampT) return; this.lampT = Math.floor(g.time * 2); for (const [x, z] of LAMPS) if (g.players.some((p) => dist(p.x, p.z, x, z) < 30)) g.heat.add(x, z, 2.2, 0.12); }
  private lampT = -1;
  /** Suet has the scent: he runs ahead, looks round for you, and digs. True while he is busy with it. */
  nose(d: Actor, dt: number): boolean {
    const g = this.g; if (A(g) !== S.Scent || this.s < 1 || this.s > 2) return false; const p = g.nearestPlayer(d.x, d.z); if (!p || g.livePlayers().some((q) => q.pl!.combatT < 1.5)) return false; if (d.act === "sit") g.setAct(d, "idle"); const r = dist(d.x, d.z, this.x, this.z), m = dist(p.x, p.z, d.x, d.z);
    if (r < 1) { d.vx = d.vz = 0; d.face = turnTo(d.face, 0.4 + Math.sin(g.time * 2) * 0.5, 6 * dt); if (this.s === 1) { this.s = 2; this.t = m < 9 ? 0 : -1.5; } if (Math.floor(g.time * 7) !== Math.floor((g.time - dt) * 7)) g.ev("dig", d.x + Math.sin(d.face) * 0.5, d.z + Math.cos(d.face) * 0.5); return true; }
    if (m > 7.5) { d.vx *= 0.8; d.vz *= 0.8; d.face = turnTo(d.face, angOf(p.x - d.x, p.z - d.z), 9 * dt); if (this.bark <= 0) { this.bark = 2.4; g.ev("woof", d.x, d.z); } return true; } travel(g, d, this.x, this.z, clamp(8.4 - m * 0.4, 4, 7.6), dt, 0.5); return true;
  }
}
const st0 = (s: Story) => !!s.dog && !s.dog.gone && !s.dog.ai?.mem.stay;

/** Anybody the road is looking after. True if they have been told what to do this step. */
export function strayed(g: Game, a: Actor, dt: number): boolean {
  const id = a.squad?.id; if (!id || id[0] !== "~") return false; const Y = g.story.strays;
  if (a.act === "rest") { a.vx = a.vz = 0; if (a.t > 2.6) { a.dead = true; a.act = "dead"; a.mv = "rest"; a.t = 0; if (id === "~line" && a.id % 7 > 2) { g.flags.rested = (g.flags.rested ?? 0) + 1; g.ev("rested", a.x, a.z, { id: a.id }); } else g.story.onRest(a); } return true; }
  if (id === "~pair") { a.vx = a.vz = 0; a.x = a.ai!.home.x; a.z = a.ai!.home.z; return true; }
  if (id === "~ox") { if (Y.s === 0) { a.vx = a.vz = 0; return true; } let f: Actor | null = null, fd = 9; for (const e of g.near(a.x, a.z, 9, (q) => g.hostile(a, q) && !q.boss)) { const d = dist(e.x, e.z, a.x, a.z); if (d < fd && e.squad?.state === "fight") { fd = d; f = e; } } const q = a.squad!; if (f) { q.state = "fight"; q.target = a.ai!.target = f.id; q.last = { x: f.x, z: f.z, t: g.time }; return false; } q.state = "calm"; q.home = { x: a.x, z: a.z, r: 3 }; if (g.nearestPlayer(a.x, a.z) && dist(g.nearestPlayer(a.x, a.z)!.x, g.nearestPlayer(a.x, a.z)!.z, a.x, a.z) > 16) { a.vx *= 0.9; a.vz *= 0.9; return true; } travel(g, a, LODGE.x, LODGE.z, 3.4, dt, 1, true); return true; }
  if (id === "~line") { const L = a.squad!.members, i = L.indexOf(a); if (Y.s === 2) { const l = L[L.length - 1]!; a.vx *= 0.85; a.vz *= 0.85; if (a !== l) a.face = turnTo(a.face, angOf(l.x - a.x, l.z - a.z), 2.2 * dt); return true; } if (g.story.dlg) { a.vx = a.vz = 0; return true; } const d = Y.heading, m = L[i - 1], gx = m ? m.x - Math.sin(m.face) * 1.7 : a.x + d.x * 5, gz = m ? m.z - Math.cos(m.face) * 1.7 : a.z + d.z * 5; steer(g, a, gx, gz, m ? clamp(dist(a.x, a.z, gx, gz) * 1.6, 0.6, 2) : 1.25, dt, { brave: true, stopAt: 0.1 }); return true; }
  return false;
}
const c = (t: string, f: (s: Story) => void): Choice => ({ t, if: (s) => s.coalIn(), do: f });
export const YPEOPLE = { wen: { name: "A chimney", role: "in the snow", col: 0xb98a4e } };
export const YNODES: Record<string, Node> = {
  y_wen: { l: [["none", "A stovepipe, sticking out of a drift. It is talking."], ["wen", "Hello? Is that God, or is it a person? Only I've a list for each."], ["wen", "Harrow. Wen Harrow. I do the road lamps. Did. The whole lot came down off the roof on Tuesday, and I've been in here with a tin of sprats and a candle, and now I've neither."]], c: [c("Drop a coal down the pipe. (1 coal)", (s) => s.strays.stoveLit()), { t: "What do you do down there?", go: "y_wenq" }, { t: "Hold on." }] },
  y_wenq: { l: [["wen", "Patience. The card one. I'm clean out of the other."], ["wen", "I've let the fire go and the wood's wet and I can't feel my moustache. It's no way for a man to go, is it? Upright, in a cardigan."]], c: [c("Drop a coal down the pipe. (1 coal)", (s) => s.strays.stoveLit()), { t: "Hold on." }] },
  y_wen3: { l: [["wen", "Oh, you came back. I'd started on the God list."]], c: [c("Drop a coal down the pipe. (1 coal)", (s) => s.strays.stoveLit()), { t: "Hold on." }] },
  y_wen2: { l: [["wen", "Oh, that's GOT it. That's the stove going. Oh, you lovely people. I can hear it sliding off the roof."], ["wen", "Right. Give me an hour to find my ladder and there'll be lamps on these roads again. I'm not a hero, mind. I'll do them one at a time and I'll complain."]] },
  y_pair: { l: [["none", "Two of the Hearthless, standing very close. They don't look round. A long time ago one of them put the other one's hand in their own coat pocket, and it is still there."]], c: [c("Put a coal down between them. (1 coal)", (s) => s.strays.warm()), { t: "Leave them be." }] },
  y_pair2: { l: [["none", "They go down together, slowly, like people getting into a bed they know."], ["none", "In the pocket, under where the hand was: two tickets for the Candlemas dance at Hob. Admit one. Admit one."]] },
  y_line: { l: [["none", "The last one is holding a lantern up, so that the ones in front can see where they are going. The wick has been trimmed. It is out. It has been out for years."]], c: [c("Light it. (1 coal)", (s) => s.strays.lightLine()), { t: "Let them go by." }] },
  y_line2: { l: [["none", "They had been walking to the Mere, because something down there was warm and nothing else was."], ["none", "Any light would have done. It was only that nobody had thought to bring one."]] },
  b_tix: { do: (s) => { s.g.flags.b_tix = 1; s.strays.dance(); }, l: [["bettany", "Where did you find those. Oh. Oh, no, don't tell me, I know that coat you mean."], ["bettany", "We sold forty for the Candlemas dance and thirty-eight came. People said they'd had a row. People were quite sure about it. I'd made a cake with their names on, for after, because he was going to ask."], ["bettany", "So they were on their way. I'm going round every house in Hob tonight to say so. I'll do it before I've washed up. Here. It isn't cake."]], c: [{ t: "Keep warm." }] },
  m_line: { do: (s) => { s.g.flags.m_line = 1; }, l: [["marrow", "Seven, in a row. With a lantern at the back."], ["marrow", "That's Tanner's Yard. They went in the second winter, all seven, the same night. I wrote down 'moved away'. There was nowhere to move to. I wrote it in ink."], ["marrow", "I'll get the ledger. No. In a minute. I'll get it in a minute."]], c: [{ t: "Sit with her a moment." }] },
  m_lamps: { do: (s) => { s.g.flags.m_lamps = 1; }, l: [["marrow", "There are lamps on the south road. I thought I was having a stroke."], ["marrow", "Wen Harrow left a bill. Fifteen lamps, one cardigan, and 'distress'. I'm going to pay it. I'm going to have it framed, and then I'm going to pay it."]], c: [{ t: "Keep warm." }] },
  n_duchess: { do: (s) => { s.g.flags.n_duch = 1; s.give("scrip", 6); s.give("horn", 1); }, l: [["nessa", "Eleven years I've had that ox. She went out for a look round in November."], ["nessa", "I'd given her a stone. I'd carved it and everything. I'll have to turn it round and use it for the step."], ["nessa", "Take this. It's what I'd put by for the funeral."]] },
};
/** People in Hob have opinions about what happens on the roads. */
export const YCHOICES: [string, Choice][] = [
  ["b_again", { t: "Show her the two tickets.", go: "b_tix", if: (s) => s.F("sy4") && !s.F("b_tix") }], ["b_home", { t: "Show her the two tickets.", go: "b_tix", if: (s) => s.F("sy4") && !s.F("b_tix") }], ["b_grief", { t: "Show her the two tickets.", go: "b_tix", if: (s) => s.F("sy4") && !s.F("b_tix") }], ["b_after", { t: "Show her the two tickets.", go: "b_tix", if: (s) => s.F("sy4") && !s.F("b_tix") }],
  ["m_again", { t: "There were seven people on the road.", go: "m_line", if: (s) => s.F("sy6") && !s.F("m_line") }], ["m_after", { t: "There were seven people on the road.", go: "m_line", if: (s) => s.F("sy6") && !s.F("m_line") }],
  ["m_again", { t: "Have you seen the lamps?", go: "m_lamps", if: (s) => s.F("lamps") && !s.F("m_lamps") }], ["m_after", { t: "Have you seen the lamps?", go: "m_lamps", if: (s) => s.F("lamps") && !s.F("m_lamps") }],
];
