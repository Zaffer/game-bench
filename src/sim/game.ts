import { isTown } from "./town";
import { parry } from "./named";
import { isPet } from "./pets";
import { dancing } from "./dance";
import { seated } from "./ferry"; import { soaking } from "./soak";
import { Rng, angDiff, angOf, clamp, damp, dist, hyp, lerp, sat, segDist, wrap } from "../core/math";
import { Actor, Cmd, Ev, Flags, Item, Proj, Squad, Team, Zone, noCmd } from "./types";
import { GameMap } from "./map";
import { Heat } from "./heat";
import { EAtk, FITS, HEROES, KINDS, Kind } from "./data";
import { stepPlayer, makePlayer, playerHurt, recalc, mod, heal } from "./player";
import { stepAI, stepSquads, onHurtAI } from "./ai";
import { Story } from "./story";
import type { Bout } from "./ring";

export interface Hurt { dmg: number; poise?: number; kb?: number; dx: number; dz: number; by?: Actor | null; el?: "iron" | "fire" | "frost" | "blunt" | "steam"; stop?: number; unblock?: boolean; heavy?: boolean; chill?: number; burn?: number; proj?: Proj; mv?: string; back?: boolean; soft?: boolean }

/** The whole simulation. Knows nothing about screens, sound or devices, so bots can run it flat out. */
export class Game {
  map!: GameMap; heat!: Heat; rng: Rng; actors: Actor[] = []; projs: Proj[] = []; zones: Zone[] = []; items: Item[] = []; squads: Squad[] = []; events: Ev[] = [];
  players: Actor[] = []; time = 0; clock = 15.6; dayLen = 900; nextId = 1; slow = 1; slowT = 0; paused = false; storm = 0; duel: Bout | null = null; /** Until when the small cold things have stopped to listen. */ hushT = 0;
  flags: Flags = {}; story: Story; wipeT = 0; byId = new Map<number, Actor>(); levelBias = 0; hard = 1; noSpawn = false; client = false; me = 0; private late: { v: Actor; h: Hurt; t: number }[] = []; mapId = "vale"; private grid = new Map<number, Actor[]>();
  constructor(map: GameMap, seed = 1) { this.rng = new Rng(seed); this.useMap(map); this.story = new Story(this); }
  useMap(map: GameMap, heat?: Heat) { this.map = map; this.mapId = map.id; this.heat = heat ?? new Heat(map); this.projs = []; this.zones = []; this.items = []; this.squads = []; this.actors = this.players.slice(); this.byId = new Map(this.actors.map((a) => [a.id, a])); }

  /* ---- bookkeeping ---- */
  ev(k: string, x: number, z: number, o: Partial<Ev> = {}) { const e = { k, x, z, ...o }; this.events.push(e); if (!this.client) this.story?.company?.heard(e); }
  get night() { return this.clock >= 19.5 || this.clock < 5.5; }
  /** Challenge follows how much of the vale has been warmed, not a hidden level. */
  get tier() { return this.map.hearths.reduce((n, h) => n + (h.lit && !h.great ? 1 : 0), 0) + this.levelBias + this.worst; }
  /** Two hearths' worth of extra trouble, for as many of them as asked for the worst winter. */
  get worst() { const L = this.players; return L.length ? (2 * L.filter((p) => p.pl!.ease > 1.5).length) / L.length : 0; }
  spawn(kind: string, x: number, z: number, o: Partial<Actor> = {}): Actor {
    const k = KINDS[kind], np = Math.max(1, this.players.filter((p) => !p.pl!.away).length), T = o.lvl ?? this.tier, boss = !!o.boss, hp = k ? k.hp * (k.team === Team.Players || k.team === Team.Folk ? 1 : (1 + 0.055 * T) * (1 + (boss ? 0.55 : 0.3) * (np - 1)) * (boss ? 1 : 1)) : 100;
    const a: Actor = { id: this.nextId++, kind, team: k?.team ?? Team.Folk, x, z, vx: 0, vz: 0, kx: 0, kz: 0, face: this.rng.range(-3, 3), r: k?.r ?? 0.4, alt: 0, va: 0, hp, max: hp, poise: (k?.poise ?? 50) * (boss ? 1 + 0.5 * (np - 1) : 1 + 0.06 * T), pmax: (k?.poise ?? 50) * (boss ? 1 + 0.5 * (np - 1) : 1 + 0.06 * T), pdelay: 0, act: "idle", mv: "", t: 0, dur: 0, stop: 0, inv: 0, flash: 0, hits: [], burn: 0, wet: 0, chill: 0, frozen: 0, crack: 0, rime: 0, panic: 0, speed: 0, phase: this.rng.next() * 6, dead: false, gone: false, look: this.rng.int(0, 999), lvl: T, lastHit: 9, lastBy: 0, y: this.map.height(x, z), scale: k?.scale ?? 1, ...o };
    this.actors.push(a); this.byId.set(a.id, a); return a;
  }
  addPlayer(hero: string, slot: number, name?: string): Actor { const p = makePlayer(this, hero, slot, name); this.players.push(p); this.players.sort((a, b) => a.pl!.slot - b.pl!.slot); recalc(p); return p; }
  removePlayer(p: Actor) { p.gone = true; this.players = this.players.filter((q) => q !== p); this.actors = this.actors.filter((q) => q !== p); this.byId.delete(p.id); }
  get(id: number) { return this.byId.get(id); }
  kind(a: Actor): Kind { return KINDS[a.kind]!; }
  hostile(a: Actor, b: Actor) { if (a.act === "watch" || b.act === "watch" || b.act === "seat") return false; if (this.flags.egg_out && (b.kind === "mother" || b.kind === "mseg")) return false;
    if (a === b || b.dead || a.owner === b.id || b.owner === a.id) return false; const s = a.team, t = b.team;
    if (s === t) return s === Team.Players && !!this.duel?.on && this.duel.b !== -1 /* the two of you are in the same corner unless you asked not to be */ && !!a.pl && !!b.pl;
    if (s === Team.Folk || t === Team.Folk) return s === Team.Cold || t === Team.Cold; if (s === Team.Wild || t === Team.Wild) { const w = s === Team.Wild ? a : b, o = w === a ? b : a; return o.team === Team.Players || (o.team === Team.Cold && w.kind !== "ox") || w.kind === "ox"; }
    if ((s === Team.Soot && t === Team.Players) || (t === Team.Soot && s === Team.Players)) return !this.flags.sootpeace; return true;
  }
  near(x: number, z: number, r: number, f?: (a: Actor) => boolean): Actor[] { const o: Actor[] = []; for (let cz = (z - r - 1) >> 2; cz <= (z + r + 1) >> 2; cz++) for (let cx = (x - r - 1) >> 2; cx <= (x + r + 1) >> 2; cx++) for (const a of this.grid.get(cz * 1024 + cx) ?? NONE) if (!a.dead && !a.gone && hyp(a.x - x, a.z - z) < r + a.r && (!f || f(a))) o.push(a); return o; }
  private regrid() { this.grid.clear(); for (const a of this.actors) { const k = (a.z >> 2) * 1024 + (a.x >> 2); const b = this.grid.get(k); if (b) b.push(a); else this.grid.set(k, [a]); } }
  livePlayers() { return this.players.filter((p) => p.act !== "down" && !p.pl!.away); }
  nearestPlayer(x: number, z: number): Actor | null { let b: Actor | null = null, bd = 1e9; for (const p of this.players) { if (p.act === "down" || p.pl!.away) continue; const d = dist(x, z, p.x, p.z); if (d < bd) { bd = d; b = p; } } return b; }
  setAct(a: Actor, act: string, dur = 0, mv = "") { a.act = act; a.t = 0; a.dur = dur; a.mv = mv; a.hits.length = 0; }
  bark(a: Actor, s: string, t = 2.6) { a.say = { s, t }; this.ev("bark", a.x, a.z, { id: a.id, s }); }

  /* ---- main step ---- */
  step(dt: number) {
    if (this.paused) return; if (this.slowT > 0) { this.slowT -= dt; dt *= this.slow; } this.time += dt; if (!this.flags.stopclock) this.clock = (this.clock + (dt * 24) / this.dayLen) % 24;
    this.regrid(); this.heat.step(dt, this.story.eye ? [this.story.eye] : this.players.length ? this.players : [this.map.start]);
    const D = this.story.dlg, hush = !!D && !this.duel, by = D?.solo ? this.get(D.by) : null, cold = (a: Actor) => hush && (!by || dist(a.x, a.z, by.x, by.z) < 9) && !a.npc && !a.dead && (a.team === Team.Cold || a.team === Team.Soot) && a.kind !== "mother" && !(a.squad?.id === "pack" && a.inv > 1); for (const p of this.players) if (!this.client || p.id === this.me) { if (!dancing(this, p, dt) && !seated(this, p, dt) && !soaking(this, p, dt)) stepPlayer(this, p, dt); } for (let i = this.late.length - 1; i >= 0; i--) { const q = this.late[i]!; if ((q.t -= dt) <= 0) { this.late.splice(i, 1); if (!q.v.gone) playerHurt(this, q.v, q.h); } }
    if (!this.client && (!hush || by)) stepSquads(this, dt);
    for (const a of this.actors) { if (a.pl) continue; if (!this.client && this.story.ball.on && dancing(this, a, dt)) continue; if (!this.client && cold(a)) { /* stood still while people talk: no longer white from the last blow, and nobody bites them */ a.flash = Math.max(0, a.flash - dt * 7); a.inv = Math.max(a.inv, 0.12); continue; } if (this.client || (isPet(a.kind) && (seated(this, a, dt) || soaking(this, a, dt)))) continue; this.stepActor(a, dt); }
    if (!this.client) this.separate(); if (!hush) { this.stepProjs(dt); this.stepZones(dt); } this.stepItems(dt); this.story.step(dt);
    for (let i = this.actors.length - 1; i >= 0; i--) { const a = this.actors[i]!; if (a.gone) { this.actors.splice(i, 1); this.byId.delete(a.id); } }
    if (!this.client) this.wipe(dt);
  }
  private wipe(dt: number) {
    const act = this.players.filter((p) => !p.pl!.away); if (!act.length) return; if (act.every((p) => p.act === "down") && !this.duel?.on) { this.wipeT += dt; if (this.wipeT > 2.6) { this.wipeT = 0; this.story.wipe(); } } else this.wipeT = 0;
  }
  /** Shared body physics for everything that is not a player. */
  stepActor(a: Actor, dt: number) {
    if (a.sleep) return; a.flash = Math.max(0, a.flash - dt * 7); a.lastHit += dt; if (a.say && (a.say.t -= dt) <= 0) a.say = undefined;
    if (a.stop > 0) { a.stop -= dt; return; } a.inv = Math.max(0, a.inv - dt); a.t += dt;
    if (a.dead) { this.drift(a, dt); if (a.t > (a.boss ? 6 : a.mv === "shatter" ? 0.02 : 2.4)) a.gone = true; return; }
    this.status(a, dt); if (a.dead) return;
    if (a.frozen > 0) { a.frozen -= dt; a.vx = a.vz = 0; this.curl(a, dt); this.drift(a, dt); if (a.frozen <= 0) { a.chill = 20; this.ev("thaw", a.x, a.z); } return; }
    if (a.crack > 0) { a.crack -= dt; a.vx = a.vz = 0; this.drift(a, dt); if (a.crack <= 0) { a.poise = a.pmax; if (a.act === "crack") this.setAct(a, "idle"); } return; }
    if (a.pdelay > 0) a.pdelay -= dt; else a.poise = Math.min(a.pmax, a.poise + a.pmax * 0.25 * dt);
    if (a.act === "stagger") { if (a.t >= a.dur) this.setAct(a, "idle"); this.drift(a, dt); return; }
    stepAI(this, a, dt); this.drift(a, dt);
  }
  /** Black ice: the year the ground keeps its shine. */
  slick(x: number, z: number) { if (this.duel?.rule === "ice") return true; return this.story.winter.has("ice") && this.heat.snow[this.heat.idx(x, z)]! > 0.35; }
  /** Integrates velocity plus knockback, resolves collision, ice and water. */
  drift(a: Actor, dt: number) {
    const k = Math.exp((this.slick(a.x, a.z) && !a.boss ? (a.pl ? -5 : -2.4) : -7) * dt); a.kx *= k; a.kz *= k; const ox = a.x, oz = a.z; a.x += (a.vx + a.kx) * dt; a.z += (a.vz + a.kz) * dt; const fly = a.alt > 0.5; if (!fly && !a.boss) { const m = hyp(a.x - ox, a.z - oz); if (m > 0.004) { const up = (this.map.height(a.x, a.z) - this.map.height(ox, oz)) / m; if (up > 0.85) { const q = Math.max(0.45, 1.3 - up * 0.45); a.x = ox + (a.x - ox) * q; a.z = oz + (a.z - oz) * q; } } }
    const pushed = hyp(a.kx, a.kz) > 5; const wall = a.kind !== "mother" && a.kind !== "mseg" && this.map.collide(a, a.r * (a.boss ? 0.7 : 1), fly);
    if (wall && pushed && !a.dead && a.team !== Team.Players) { a.kx *= -0.25; a.kz *= -0.25; this.hurt(a, { dmg: 7, poise: 24, dx: 0, dz: 0, el: "blunt", soft: true }); this.ev("wall", a.x, a.z); }
    if (a.alt > 0 || a.va !== 0) { a.va -= 26 * dt; a.alt += a.va * dt; if (a.alt <= 0) { a.alt = 0; a.va = 0; } }
    const v = hyp(a.x - ox, a.z - oz) / Math.max(dt, 1e-5); a.speed = damp(a.speed, v, 18, dt); a.phase += v * dt; a.y = damp(a.y, this.map.height(a.x, a.z), 26, dt);
    if (a.pl) { if (a.alt <= 0.05 && a.act !== "dash" && (a.lastHit > 0.45 || hyp(a.kx, a.kz) < 4) && this.heat.hole(a.x, a.z) && !this.heat.hole(ox, oz)) { a.x = ox; a.z = oz; a.kx = a.kz = a.vx = a.vz = 0; a.pl.teeter = Math.max(a.pl.teeter, 0.3); } a.pl.fx = a.x; a.pl.fz = a.z; }
    if (a.alt <= 0.05 && this.heat.hole(a.x, a.z) && !(a.pl && a.act === "dash") && a.kind !== "heron" && a.kind !== "abbot" && a.kind !== "mother" && a.kind !== "mseg" && a.team !== Team.Folk) this.plunge(a);
  }
  /** Nearest footing that will hold, with a little room around it. */
  /** Everywhere a person could get to on foot, so that nothing is put where nobody can reach it. */ private feet: { m: unknown; r: Uint8Array } | null = null;
  private onFoot(x: number, z: number) { const m = this.map; if (m.id !== "vale") return true; if (this.feet?.m !== m) this.feet = { m, r: m.reach(m.start.x, m.start.z) }; return !!this.feet.r[(z | 0) * m.size + (x | 0)]; }
  solid(x: number, z: number) { const ok = (px: number, pz: number) => { if (!this.map.walkable(px, pz, 0.4) || !this.onFoot(px, pz)) return false; for (let i = 0; i < 6; i++) if (this.heat.hole(px + Math.sin(i * 1.047) * 0.9, pz + Math.cos(i * 1.047) * 0.9)) return false; return !this.heat.hole(px, pz); }; for (let r = 0; r < 14; r += 0.8) for (let i = 0; i < 10; i++) { const a = i * 0.628 + r, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (ok(px, pz)) return { x: px, z: pz }; } return { x, z }; }
  /** Through the ice. Heavy things do not come back up. */
  plunge(a: Actor) {
    this.ev("plunge", a.x, a.z, { p: a.r, id: a.pl ? a.id : undefined }); a.wet = 1; a.burn = 0;
    if (a.pl) { if (!mod(a, "cork")) playerHurt(this, a, { dmg: 8, dx: 0, dz: 0, el: "frost", unblock: true, soft: true }); const q = this.solid(a.pl.safeX, a.pl.safeZ); a.x = q.x; a.z = q.z; a.vx = a.vz = a.kx = a.kz = 0; a.inv = 0.8; a.stop = 0.12; return; }
    if (a.boss) { const d = angOf(a.boss.arena.x - a.x, a.boss.arena.z - a.z); a.x += Math.sin(d) * 3; a.z += Math.cos(d) * 3; this.hurt(a, { dmg: a.max * 0.05, poise: 90, dx: 0, dz: 0, el: "frost" }); return; }
    if (isPet(a.kind)) { const p = this.players[0]; if (p) { a.x = p.x; a.z = p.z; } return; }
    this.flags.plunged = (this.flags.plunged ?? 0) + 1; a.hp = 0; this.kill(a, null, "drown"); a.gone = true;
  }
  private status(a: Actor, dt: number) {
    const k = this.kind(a), h = this.heat.at(a.x, a.z), i = this.heat.idx(a.x, a.z), onFire = this.heat.fire[i]! > 0.2;
    if ((onFire || h > 0.85) && a.alt < 0.3 && k && a.kind !== "firedog" && !isPet(a.kind) && a.kind !== "mother" && a.team !== Team.Folk) { a.burn = Math.max(a.burn, 1.6); }
    if (a.burn > 0) { a.burn -= dt * (a.wet > 0.3 ? 3 : 1); a.chill = 0; if (a.rime > 0) { a.rime -= dt * 40; if (a.rime <= 0) this.ev("rimebreak", a.x, a.z); } const n = Math.floor(a.burn * 3) !== Math.floor((a.burn + dt) * 3); if (n) this.hurt(a, { dmg: (k.cold ? 3.2 : 2.2) * (a.boss ? 1.4 : 1), poise: 3, dx: 0, dz: 0, el: "fire", soft: true, by: this.get(a.lastBy) ?? null }); if (k.fear && !a.boss) a.panic = Math.max(a.panic, 0.5); }
    a.panic = Math.max(0, a.panic - dt); a.wet = Math.max(0, a.wet - dt * 0.09); if (this.heat.wet[i]! > 0.5) a.wet = Math.max(a.wet, 0.5); a.chill = Math.max(0, a.chill - dt * 6);
  }
  freeze(a: Actor, t = 3) { if (a.dead || a.frozen > 0) return; if (a.boss || a.kind === "ox" || a.kind === "alpha") { this.crackOpen(a, 2.2); return; } a.frozen = t; a.chill = 0; a.burn = 0; this.setAct(a, "idle"); this.ev("freeze", a.x, a.z, { id: a.id, p: a.r }); }
  crackOpen(a: Actor, t = 2.2) { if (a.dead) return; a.crack = a.boss ? t * 1.5 : t; if (a.boss) a.pmax *= 1.12; a.poise = 0; this.setAct(a, "crack", a.crack); this.release(a); this.ev("crack", a.x, a.z, { id: a.id, p: a.r }); }
  release(a: Actor) { if (a.ai) a.ai.token = 0; for (const p of this.players) if (p.pl!.grabbed === a.id) p.pl!.grabbed = 0; }

  /** All harm goes through here. Returns the damage dealt. */
  hurt(v: Actor, h: Hurt): number {
    if (v.squad?.id === "joss" && h.el === "fire" && !this.flags.joss && v.hp >= v.max) return 0;
    if (v.dead || v.gone || v.team === Team.Folk) return 0; if (v.look >= 5000 && !v.pl && !this.client && v.inv <= 0 && parry(this, v, h)) return 0; if (this.client) { if (v.pl || h.by?.id !== this.me) return 0; v.flash = 1; return h.dmg; } if (v.pl) { if (v.pl.remote && !h.soft) { this.late.push({ v, h, t: v.pl.lag ?? 0.15 }); return 0; } return playerHurt(this, v, h); } if (v.inv > 0 && !h.soft) return 0; if (isPet(v.kind)) { if (!h.soft && v.act !== "lick") { v.kx += h.dx * 4; v.kz += h.dz * 4; v.flash = 1; } return 0; }
    if (v.kind === "mseg") { const m = this.get(+v.carry!); if (!m || m.dead || m.inv > 0) return 0; if (!h.soft && h.by) { const q = "h" + h.by.id, M = m.ai!.mem; if (this.time - (M[q] ?? -9) < 0.12) return 0; M[q] = this.time; } return this.hurt(m, { ...h, dmg: h.dmg * 0.75, poise: (h.poise ?? h.dmg) * 0.8 }); }
    if (v.kind === "mother" && !h.soft && h.by && h.poise !== undefined) { const q = "m" + h.by.id, M = v.ai!.mem; if (this.time - (M[q] ?? -9) < 0.1) return 0; M[q] = this.time; }
    const k = this.kind(v), by = h.by ?? null, P = by?.pl ? by : by?.owner ? this.get(by.owner) : null; let d = h.dmg, poise = h.poise ?? d; if (P?.pl) v.lastBy = P.id;
    // Shields face you; go round, burn it, or hit hard.
    if ((v.kind === "shield" || v.kind === "warden") && !h.soft && v.frozen <= 0 && v.crack <= 0 && v.burn <= 0 && v.act !== "hit" && v.act !== "rec" && !h.unblock) {
      const a = Math.abs(angDiff(v.face, angOf(-h.dx, -h.dz))); if (a < 1.15) { const hv = h.heavy ? 0.45 : 0.12; d *= hv; poise *= h.heavy ? 1.1 : 0.6; this.ev("clang", v.x + Math.sin(v.face) * 0.5, v.z + Math.cos(v.face) * 0.5, { a: v.face }); if (v.ai) v.ai.mem.blocked = this.time; }
    }
    if (v.rime > 0 && h.el !== "fire") { d *= 0.4; v.rime -= poise * 0.9; if (v.rime <= 0) this.ev("rimebreak", v.x, v.z); } else if (v.rime > 0) { v.rime -= d * 4; if (v.rime <= 0) this.ev("rimebreak", v.x, v.z); }
    if (v.boss?.data.armor && h.el !== "fire") d *= 1 - v.boss.data.armor;
    if (v.kind === "dagny" && P?.pl && !h.soft && v.crack <= 0 && !v.boss?.data.done && Math.abs(angDiff(v.face, angOf(P.x - v.x, P.z - v.z))) > 1.75) { const D = v.boss!.data; d *= 1.2; D.hose = (D.hose ?? 0) + (h.heavy ? 2 : 1); this.ev("hose", v.x - Math.sin(v.face) * 0.5, v.z - Math.cos(v.face) * 0.5, { a: v.face + Math.PI, p: 1 }); if (D.hose >= 5 + (D.hosed ?? 0) * 2) { D.hose = 0; D.hosed = (D.hosed ?? 0) + 1; this.crackOpen(v, 1.7); this.ev("hose", v.x, v.z, { a: v.face + Math.PI, p: 3 }); this.bark(v, this.players.length > 1 ? ["My HOSE. One in front and one behind. Of COURSE you did.", "Will ONE of you stand where I can see you!", "That's twice! That's a new hose!"][Math.min(2, D.hosed! - 1)]! : ["My HOSE. That's eleven scrip!", "Get out from BEHIND me!", "That's a new hose!"][Math.min(2, D.hosed! - 1)]!, 2.6); } }
    const wasFrozen = v.frozen > 0, wasCrack = v.crack > 0; let shatter = false; if (wasFrozen || wasCrack) { d *= wasFrozen ? 1.5 : 1.3; if (P && mod(P, "finisher") && h.heavy) d *= 1.5; if (h.heavy && !h.soft) { shatter = true; d += v.boss ? h.dmg * 0.9 + 18 : v.max * (wasFrozen ? 0.6 : 0.3); } }
    if (wasFrozen && !h.heavy && !h.soft && !h.proj && P && !v.boss && mod(P, "curling") && v.ai) { const M = v.ai.mem; if (!(M.slide! > this.time + 0.35)) { M.slide = this.time + 0.95; M.slideA = angOf(h.dx, h.dz); M.slideBy = P.id; v.frozen = Math.max(v.frozen, 1.2); this.ev("slide", v.x, v.z, { id: v.id, a: M.slideA }); } }
    if (h.chill) { v.chill += h.chill * (v.wet > 0.3 ? 2 : 1) * (v.boss ? 0.4 : 1); if (v.chill >= 100) this.freeze(v); } if (h.burn) { v.burn = Math.max(v.burn, h.burn); }
    v.hp -= d; if (!h.soft) { v.flash = 1; v.lastHit = 0; }
    const m = k.mass, kb = (h.kb ?? 0) / Math.sqrt(m) * (wasFrozen ? 1.5 : 1); if (kb) { v.kx += h.dx * kb; v.kz += h.dz * kb; } if (h.stop) v.stop = Math.max(v.stop, h.stop);
    if (!wasCrack && !wasFrozen) { v.poise -= poise * (P && mod(P, "leadcore") ? 1.33 : 1); v.pdelay = 2.2; }
    if (!h.soft || d >= 6) this.ev("dmg", v.x, v.z, { p: Math.round(d), id: v.id, s: h.el ?? "iron", q: shatter ? 2 : h.heavy ? 1 : 0, y: v.y + 1.2 * v.scale });
    if (shatter) { this.ev("shatter", v.x, v.z, { p: v.r, a: angOf(h.dx, h.dz) }); if (!v.boss) { v.frozen = 0; v.crack = Math.min(v.crack, 0.25); } else { v.crack = Math.min(v.crack, 1.1); } if (P) this.onShatter(P, v); }
    if (v.hp <= 0) { this.kill(v, P ?? by, wasFrozen || shatter ? "shatter" : h.el ?? "iron", h); return d; }
    if (v.poise <= 0 && !wasCrack && !wasFrozen) this.crackOpen(v);
    else if (!h.soft && !v.boss && v.act !== "hit" && v.crack <= 0 && v.frozen <= 0 && (h.heavy || poise > v.pmax * 0.42) && v.kind !== "ox" && v.kind !== "alpha" && v.kind !== "firedog") { this.release(v); this.setAct(v, "stagger", h.heavy ? 0.42 : 0.26); }
    onHurtAI(this, v, by, h); return d;
  }
  private onShatter(p: Actor, v: Actor) {
    const pl = p.pl!; if (mod(p, "k_toll")) { this.ev("toll", v.x, v.z, { p: 6 }); for (const e of this.near(v.x, v.z, 6, (q) => q !== v && this.hostile(p, q) && this.kind(q).cold)) this.hurt(e, { dmg: 4, poise: e.pmax * (e.boss ? 0.12 : 0.4), dx: 0, dz: 0, by: p, el: "blunt", soft: true }); } pl.stir += 0.5; p.hp = Math.min(p.max, p.hp + 3 + (mod(p, "thimble") ? 6 : 0)); if (this.players.length > 1 && v.ai && v.ai.mem.crackBy && v.ai.mem.crackBy !== p.id) { this.ev("combo", v.x, v.z, { id: p.id }); for (const q of this.livePlayers()) q.hp = Math.min(q.max, q.hp + 5); }
    if (mod(p, "shatterglass")) for (const o of this.near(v.x, v.z, 3.4, (a) => a !== v && this.hostile(p, a))) { const d = Math.max(0.1, dist(o.x, o.z, v.x, v.z)); this.hurt(o, { dmg: 12, poise: 36, kb: 5, dx: (o.x - v.x) / d, dz: (o.z - v.z) / d, by: p, el: "frost", chill: 25 }); }
  }
  kill(v: Actor, by: Actor | null, how: string, h?: Hurt) {
    if (v.dead) return; v.dead = true; v.hp = 0; this.release(v); v.frozen = v.crack = 0; const sh = how === "shatter" && !v.boss; this.setAct(v, "dead", 2.4, sh ? "shatter" : how); v.vx = v.vz = 0; if (h) { v.kx = h.dx * 7; v.kz = h.dz * 7; }
    this.ev(sh ? "shatterkill" : "die", v.x, v.z, { id: v.id, s: v.kind, p: v.r, a: h ? angOf(h.dx, h.dz) : 0 }); if (by?.pl) by.pl.kills++;
    this.flags["k_" + v.kind] = (this.flags["k_" + v.kind] ?? 0) + 1; this.drops(v); if (v.squad) { v.squad.morale -= v.id === v.squad.leader ? 0.55 : 0.8 / Math.max(2, v.squad.start); } this.story.onKill(v, by, how);
  }
  drops(v: Actor) {
    const k = this.kind(v); if (v.carry === "coal") this.drop("coal", v.x, v.z, v.ai?.mem.stole ?? 1); if (v.owner) return;
    for (const [id, p] of k.drop) if (this.rng.chance(p)) { if (FITS[id]) this.story.giveFit(id, v.x, v.z); else if (id === "wolfskin") this.story.giveCoat(id); else this.drop(id, v.x, v.z, 1); }
    if (v.team === Team.Cold && !v.boss && this.rng.chance(0.22)) this.drop("ember", v.x, v.z, 1);
  }
  drop(kind: string, x: number, z: number, n = 1, sub?: string): Item { const a = this.rng.range(0, 6.28); const it: Item = { id: this.nextId++, kind, x, z, y: 0.6, vy: 4, vx: Math.sin(a) * 1.8, vz: Math.cos(a) * 1.8, t: 0, n, sub }; if (!this.client) this.items.push(it); return it; }

  /** Resolve a creature's or boss's attack volume. */
  enemyHit(a: Actor, e: EAtk, mult = 1): number {
    const s = a.boss ? 1 : a.scale, fx = Math.sin(a.face), fz = Math.cos(a.face); let n = 0; const ox = a.x + fx * (e.off ?? 0) * s, oz = a.z + fz * (e.off ?? 0) * s, R = e.range * s, dmg = e.dmg * mult * (1 + 0.045 * a.lvl);
    for (const v of this.near(ox, oz, R + 0.3, (q) => this.hostile(a, q))) {
      if (a.hits.includes(v.id)) continue; const dx = v.x - ox, dz = v.z - oz, d = hyp(dx, dz) || 0.01; let ok = false;
      if (e.shape === "circ") ok = d < R + v.r * 0.6; else if (e.shape === "line") { const q = segDist(v.x, v.z, a.x, a.z, a.x + fx * R, a.z + fz * R); ok = q.d < (e.w ?? 0.5) * s + v.r * 0.7; } else ok = d < R + v.r * 0.7 && (Math.abs(angDiff(a.face, angOf(dx, dz))) < (e.arc ?? 1) || d < a.r + v.r);
      if (!ok || Math.abs(v.y + v.alt - a.y) > 1.8) continue; a.hits.push(v.id); const kb = e.kb ?? 4, nx = e.shape === "line" || kb < 0 ? fx : dx / d, nz = e.shape === "line" || kb < 0 ? fz : dz / d;
      const got = this.hurt(v, { dmg, poise: e.poise ?? e.dmg * 1.4, kb, dx: nx, dz: nz, by: a, el: e.chill ? "frost" : "iron", unblock: e.unblock, chill: e.chill, stop: 0.06, mv: a.mv }); if (got > 0) n++;
      if (got > 0 && a.kind === "nipper" && v.pl && v.pl.coals > 0) { v.pl.coals--; a.carry = "coal"; if (a.ai) { a.ai.mem.stole = 1; a.ai.mem.run = 0; } this.ev("snatch", a.x, a.z, { id: a.id }); }
      if (e.shape === "grab" && v.pl && v.act !== "down" && got > 0 && !v.pl.grabbed) { v.pl.grabbed = a.id; v.pl.mash = 0; }
    }
    return n;
  }
  shoot(kind: string, a: Actor, ang: number, sp: number, o: Partial<Proj> = {}): Proj { const p: Proj = { id: this.nextId++, kind, x: a.x + Math.sin(ang) * (a.r + 0.35), z: a.z + Math.cos(ang) * (a.r + 0.35), y: 0.85, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, vy: 0, team: a.team, owner: a.id, t: 0, life: 2, dmg: 8, r: 0.18, hits: [], heat: 0, ...o }; if (!this.client) this.projs.push(p); return p; }
  /** Ballistic throw that lands on a point after `T` seconds. */
  lob(kind: string, a: Actor, tx: number, tz: number, T: number, o: Partial<Proj> = {}): Proj { const dx = tx - a.x, dz = tz - a.z, g = 22, dy = 0; const p: Proj = { id: this.nextId++, kind, x: a.x, z: a.z, y: 1.3, vx: dx / T, vz: dz / T, vy: (dy - 1.3 + 0.5 * g * T * T) / T, team: a.team, owner: a.id, t: 0, life: 9, dmg: 12, r: 0.25, hits: [], heat: 0, ...o }; if (!this.client) this.projs.push(p); return p; }
  zone(kind: string, x: number, z: number, r: number, dur: number, owner: Actor | null, data = 0): Zone { const q: Zone = { id: this.nextId++, kind, x, z, r, t: 0, dur, owner: owner?.id ?? 0, team: owner?.team ?? Team.Wild, data }; if (!this.client) this.zones.push(q); return q; }
  explode(x: number, z: number, r: number, dmg: number, by: Actor | null, o: { fire?: boolean; kb?: number; all?: boolean } = {}) {
    this.ev("boom", x, z, { p: r }); if (o.fire !== false) { this.heat.add(x, z, r * 0.9, 0.9); this.heat.ignite(x, z, r * 0.55, 0.3); } if (this.heat.breakIce(x, z, r * 0.8, 0.9)) this.ev("icebreak", x, z, { p: r });
    for (const v of this.near(x, z, r)) { if (by && !o.all && !this.hostile(by, v)) continue; const d = Math.max(0.1, dist(v.x, v.z, x, z)), f = 1 - 0.45 * sat(d / r); this.hurt(v, { dmg: dmg * f, poise: dmg * 2, kb: o.kb ?? 11, dx: (v.x - x) / d, dz: (v.z - z) / d, by, el: "fire", burn: o.fire === false ? 0 : 2, heavy: true, stop: 0.08 }); }
  }

  /** A lid on its way out turns for home in the end; a coal is always on its way home. True once caught. */
  private homeward(p: Proj, dt: number): boolean {
    const o = this.get(p.owner); if (!o?.pl || o.act === "down") return true; if (p.kind === "lid" && !p.data) { if (p.t > 0.5 + 0.35 * (4 - (p.pierce ?? 0))) { p.data = 1; p.hits.length = 0; } else return false; }
    const dx = o.x - p.x, dz = o.z - p.z, d = hyp(dx, dz) || 0.01, v = p.kind === "lid" ? 22 : Math.min(17, 4 + p.t * 22); p.vx = (dx / d) * v; p.vz = (dz / d) * v; p.vy = 0; p.x += p.vx * dt; p.z += p.vz * dt; p.y = damp(p.y, 0.9, 12, dt); if (p.kind === "recoal") this.heat.add(p.x, p.z, 0.8, 0.12);
    for (const v2 of this.near(p.x, p.z, p.r + 0.3, (q) => this.hostile(o, q))) if (!p.hits.includes(v2.id)) { p.hits.push(v2.id); this.hurt(v2, { dmg: p.dmg, poise: p.kind === "lid" ? 26 : 12, kb: 4, dx: dx / d, dz: dz / d, by: o, el: p.kind === "lid" ? "blunt" : "fire", burn: p.kind === "lid" ? 0 : 2.4, stop: 0.03 }); this.ev("hit", v2.x, v2.z, { p: 1, a: angOf(dx, dz), id: v2.id, s: p.kind === "lid" ? "flesh" : "fire", q: o.id }); }
    if (d > 0.7) return false; if (p.kind === "lid") { o.pl.buffs.lidout = 0; this.ev("lidback", o.x, o.z, { id: o.id }); } else { if (o.pl.coals < o.pl.maxCoals) o.pl.coals++; else o.hp = Math.min(o.max, o.hp + 6); this.ev("pickcoal", o.x, o.z, { id: o.id }); } return true;
  }
  /** The lid leaves one head for the next. */
  private skip(p: Proj, v: Actor) {
    this.ev("clang", v.x, v.z, { a: angOf(p.vx, p.vz) }); const o = this.get(p.owner); p.pierce = (p.pierce ?? 0) - 1; let n: Actor | null = null, bd = 6.5; if (o && p.pierce > 0) for (const q of this.near(v.x, v.z, 6.5, (a) => this.hostile(o, a))) { const d = dist(q.x, q.z, v.x, v.z); if (!p.hits.includes(q.id) && d < bd && this.map.ray(v.x, v.z, q.x, q.z) > 0.98) { bd = d; n = q; } }
    if (!n) { p.data = 1; p.hits.length = 0; p.hits.push(v.id); return; } const s = 21, d = dist(n.x, n.z, p.x, p.z) || 1; p.vx = ((n.x - p.x) / d) * s; p.vz = ((n.z - p.z) / d) * s;
  }
  /** Something frozen, sent sliding: it goes where it was hit and takes the legs from under the rest. */
  private curl(a: Actor, dt: number) {
    const M = a.ai?.mem; if (!M?.slide) return; if (M.slide <= this.time) { M.slide = 0; return; } const s = 15 * sat((M.slide - this.time) * 2.2); a.kx = Math.sin(M.slideA!) * s; a.kz = Math.cos(M.slideA!) * s; const by = this.get(M.slideBy!) ?? null; if (!by) return; void dt;
    for (const v of this.near(a.x, a.z, a.r + 0.35, (q) => q !== a && this.hostile(by, q))) { const k = "s" + v.id; if ((M[k] ?? -9) > this.time - 1.2) continue; M[k] = this.time; const dx = Math.sin(M.slideA!), dz = Math.cos(M.slideA!); this.hurt(v, { dmg: 16, poise: 70, kb: 11, dx, dz, by, el: "frost", chill: 30, stop: 0.05 }); this.ev("hit", v.x, v.z, { p: 2, a: M.slideA!, id: v.id, s: "ice", q: by.id }); }
  }
  private stepProjs(dt: number) {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]!; p.t += dt; if (p.t > p.life) { if (p.kind === "keg") this.explode(p.x, p.z, 2.6, p.dmg, this.get(p.owner) ?? null, { all: true }); this.projs.splice(i, 1); continue; }
      if ((p.kind === "lid" || p.kind === "recoal") && !this.client) { if (this.homeward(p, dt)) { this.projs.splice(i, 1); continue; } if (p.data) continue; }
      if (p.rest) { if (p.kind === "coal" && !this.client) { const by0 = this.get(p.owner); if (p.t > 0.9 && by0?.pl && mod(by0, "homing") && by0.act !== "down" && dist(by0.x, by0.z, p.x, p.z) < 16) { this.projs[i] = { ...p, id: this.nextId++, kind: "recoal", rest: false, y: 0.85, vx: 0, vz: 0, vy: 0, t: 0, life: 3, dmg: 12, r: 0.3, hits: [], pierce: 99, data: 1 }; this.ev("recoal", p.x, p.z); continue; } if (Math.floor(p.t * 5) !== Math.floor((p.t - dt) * 5)) this.heat.add(p.x, p.z, 1.2, 0.09); if (p.t > 0.7) for (const q of this.players) if (q.act !== "down" && q.pl!.coals < q.pl!.maxCoals && dist(q.x, q.z, p.x, p.z) < 0.9 && q.speed > 1) { q.pl!.coals++; this.ev("pickcoal", p.x, p.z, { id: q.id }); this.projs.splice(i, 1); break; } } if (p.kind === "keg" && !this.client && this.heat.at(p.x, p.z) > 0.6 && p.life - p.t > 0.25) p.life = p.t + 0.2; continue; }
      if (p.kind === "quill" || p.kind === "bolt" || p.kind === "rivet" || p.kind === "shot" || p.kind === "spark" || p.kind === "bigshot" || p.kind === "lid" || p.kind === "recoal" || p.kind === "bowlball") { p.vy = 0; } else p.vy -= 22 * dt;
      const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; const ground = this.map.height(p.x, p.z), straight = p.vy === 0; if (this.client) continue;
      if (p.to) { const q = this.get(p.to); if (q?.pl && q.act !== "down") { const s = 5 * dt; p.x += clamp(q.x - p.x, -s, s) * sat(p.t * 4); p.z += clamp(q.z - p.z, -s, s) * sat(p.t * 4); if (p.vy < 0 && p.y < ground + 1.7 && dist(q.x, q.z, p.x, p.z) < 1.25) { const by2 = this.get(p.owner); if (q.pl.coals < q.pl.maxCoals) q.pl.coals++; else heal(this, q, 10); if (by2 && mod(by2, "goodarm")) { heal(this, q, 25); q.pl.buffs.quick = Math.max(q.pl.buffs.quick ?? 0, 5); q.pl.dashes = q.pl.maxDash; } this.flags.tossed = (this.flags.tossed ?? 0) + 1; this.ev("coalcatch", q.x, q.z, { id: q.id, q: p.owner }); this.projs.splice(i, 1); continue; } } }
      // Walls and tall things.
      let stop = this.map.blockedAt(p.x, p.z) && this.map.height(p.x, p.z) > this.map.height(ox, oz) + 0.8; if (!stop && p.y < 2.4) for (const q of this.map.near(p.x, p.z)) if (!q.low && this.map.inside(q, p.x, p.z)) { stop = true; if (q.t === "pine" || q.t === "birch" || q.t === "deadtree") this.shake(q.x, q.z); break; }
      if (stop && p.kind === "lid") { this.ev("ping", p.x, p.z, { s: "lid" }); p.x = ox; p.z = oz; p.data = 1; p.hits.length = 0; continue; } if (stop) { if (straight) { this.ev("ping", p.x, p.z, { s: p.kind }); this.projs.splice(i, 1); } else { p.x = ox; p.z = oz; p.vx *= -0.3; p.vz *= -0.3; } continue; }
      // Bodies.
      const by = this.get(p.owner) ?? null; let gone = false;
      if (p.y < 1.9) for (const v of this.near(p.x, p.z, p.r + 0.25)) {
        if (p.hits.includes(v.id) || v.id === p.owner || v.team === p.team && !(this.duel?.on && this.duel.b !== -1 && v.pl && by?.pl)) continue; if (by ? !this.hostile(by, v) : v.team === p.team) continue; if (p.kind === "keg" || p.kind === "slag") { if (!straight && p.vy < 0) { p.t = p.life + 1; } continue; } if (p.dmg <= 0) continue;
        const sp = hyp(p.vx, p.vz) || 1, dx = p.vx / sp, dz = p.vz / sp, was = p.team; p.hits.push(v.id);
        const r = this.hurt(v, { dmg: p.dmg, poise: p.kind === "bigshot" ? 90 : p.kind === "bowlball" ? 34 : p.kind === "coal" ? 16 : p.dmg, kb: p.kind === "bigshot" ? 13 : p.kind === "bowlball" ? 10 : p.kind === "coal" ? 3 : 2.5, dx, dz, by, el: p.heat ? "fire" : "iron", burn: p.kind === "coal" || p.kind === "ember" ? 2.6 : p.heat ? 1 : 0, proj: p, stop: 0.03, heavy: p.kind === "bigshot", chill: p.kind === "brine" ? 30 : p.kind === "snowball" ? 12 : 0 }); if (p.kind === "bowlball" && !v.pl && v.hp > 0) { this.crackOpen(v, 1.4); if (this.rng.chance(0.5)) { const o = this.actors.find((q) => q.look === 5005 && !q.dead && !q.pl); if (o) this.bark(o, ["That's a spare.", "And they're DOWN.", "Counts double."][this.rng.int(0, 2)]!, 2); } }
        if (p.team !== was) { p.hits.length = 0; break; } if (r === -1) { p.hits.pop(); continue; } if (p.kind === "coal") { p.vx *= -0.18; p.vz *= -0.18; p.vy = 2.5; } else if (p.kind === "lid") this.skip(p, v); else if ((p.pierce ?? 0) > 0) p.pierce!--; else { gone = true; } break;
      }
      if (gone) { this.projs.splice(i, 1); continue; }
      if (straight) continue; if (p.y > 0.12) continue; p.y = 0.12; void ground;
      switch (p.kind) {
        case "coal": case "ember": { const hole = this.heat.hole(p.x, p.z); if (hole) { this.ev("hiss", p.x, p.z); this.zone("steam", p.x, p.z, 1.6, 2, by); this.projs.splice(i, 1); break; } const tar = by && mod(by, "tar") ? 2 : 1; if (!p.data && p.last) { this.explode(p.x, p.z, 2.8, 46, by, { fire: true, kb: 12 }); this.heat.ignite(p.x, p.z, 1.6, 0.4 * tar); this.projs.splice(i, 1); break; } if (!p.data) { this.heat.add(p.x, p.z, 1.5, 0.75); this.heat.ignite(p.x, p.z, p.kind === "ember" ? 0.3 : 0.75, 0.3 * tar); if (p.kind === "coal" && by && mod(by, "k_box")) { this.ev("boxpull", p.x, p.z, { p: 5 }); for (const e of this.near(p.x, p.z, 5.5, (q) => this.hostile(by, q) && !q.boss)) { const d = dist(e.x, e.z, p.x, p.z) || 1, k = Math.min(16, d * 6.5) / Math.max(1, this.kind(e).mass); e.kx += ((p.x - e.x) / d) * k; e.kz += ((p.z - e.z) / d) * k; } } if (p.kind === "coal") { this.ev("coalhit", p.x, p.z); if (this.map.isWater(p.x, p.z)) this.heat.breakIce(p.x, p.z, 1.5, 0.28); this.story.onCoal(p.x, p.z, by); } p.data = 1; } if (p.kind === "ember") { this.projs.splice(i, 1); break; } if (Math.abs(p.vy) > 3.2) { p.vy *= -0.3; p.vx *= 0.35; p.vz *= 0.35; } else { p.rest = true; p.vx = p.vz = p.vy = 0; p.t = 0; p.life = 7.5; } break; }
        case "keg": p.rest = true; p.vx = p.vz = p.vy = 0; p.life = p.t + 0.75; this.ev("kegland", p.x, p.z); break;
        case "slag": this.explode(p.x, p.z, 2.3, p.dmg, by, { kb: 6 }); this.heat.ignite(p.x, p.z, 1.9, 0.9 * (by && mod(by, "tar") ? 2 : 1)); this.projs.splice(i, 1); break;
        case "brine": this.ev("splash", p.x, p.z); this.zone("frost", p.x, p.z, 1.3, 3, by); this.projs.splice(i, 1); break;
        default: this.ev("ping", p.x, p.z, { s: p.kind }); this.projs.splice(i, 1);
      }
    }
  }
  /** Snow falls off a struck tree onto whoever is under it. */
  shake(x: number, z: number) { const k = Math.round(x * 7 + z * 13); if ((this.shaken.get(k) ?? -99) > this.time - 20 || this.heat.snow[this.heat.idx(x, z)]! < 0.4) return; this.shaken.set(k, this.time); this.ev("treesnow", x, z); for (const a of this.near(x, z, 1.7)) { if (a.pl) continue; a.wet = Math.max(a.wet, 0.4); this.hurt(a, { dmg: 2, poise: 14, dx: 0, dz: 0, el: "frost", chill: 30, soft: true }); } }
  private shaken = new Map<number, number>();

  private stepZones(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]!; const was = z.t; z.t += dt; if (z.t >= z.dur) { this.zones.splice(i, 1); continue; } if (this.client) continue; const tick = (h: number) => Math.floor(z.t / h) !== Math.floor(was / h), by = this.get(z.owner) ?? null;
      switch (z.kind) {
        case "stove": if (tick(0.5)) { for (const p of this.near(z.x, z.z, z.r, (a) => !!a.pl && a.act !== "down")) p.hp = Math.min(p.max, p.hp + 2.5); this.heat.add(z.x, z.z, 1.8, 0.09); } break;
        case "kettle": if (tick(0.5)) { for (const p of this.near(z.x, z.z, z.r, (a) => !!a.pl && a.act !== "down")) { p.hp = Math.min(p.max, p.hp + 4 * (by?.pl?.hero === "odd" ? 1.5 : 1)); p.pl!.buffs.veil = 0.7; } this.heat.add(z.x, z.z, 1.6, 0.08); } break;
        case "steam": if (tick(0.3)) for (const p of this.near(z.x, z.z, z.r, (a) => !!a.pl)) p.pl!.buffs.veil = 0.5; break;
        case "frost": if (tick(0.25)) { this.heat.add(z.x, z.z, z.r, -0.12); for (const a of this.near(z.x, z.z, z.r, (q) => !!q.pl)) { a.chill = Math.min(100, a.chill + 14); } } break;
        case "bloom": if (z.t >= z.data! && was < z.data!) { this.ev("bloom", z.x, z.z, { p: z.r }); this.heat.add(z.x, z.z, z.r, -0.9); this.heat.douse(z.x, z.z, z.r * 0.8); for (const v of this.near(z.x, z.z, z.r, (q) => (by ? this.hostile(by, q) : !!q.pl))) { const d = Math.max(0.1, dist(v.x, v.z, z.x, z.z)); this.hurt(v, { dmg: 13 * (1 + 0.035 * (by?.lvl ?? 0)), poise: 22, kb: 5, dx: (v.x - z.x) / d, dz: (v.z - z.z) / d, by, el: "frost", chill: 55 }); } } break;
        case "icicle": if (z.t >= z.data! && was < z.data!) { this.ev("icicle", z.x, z.z, { p: z.r }); for (const v of this.near(z.x, z.z, z.r, (q) => !q.npc && !isPet(q.kind))) { const d = Math.max(0.1, dist(v.x, v.z, z.x, z.z)); this.hurt(v, { dmg: v.pl ? 15 : 34, poise: 60, kb: 4, dx: (v.x - z.x) / d, dz: (v.z - z.z) / d, el: "blunt" }); } } break;
        case "pull": break;
      }
    }
  }
  private stepItems(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!; it.t += dt; if (it.vy !== 0 || it.y > 0) { it.vy -= 20 * dt; it.y += it.vy * dt; it.x += it.vx * dt; it.z += it.vz * dt; if (it.y <= 0) { it.y = 0; it.vy = Math.abs(it.vy) > 2 ? -it.vy * 0.35 : 0; it.vx *= 0.4; it.vz *= 0.4; } this.map.collide(it, 0.2); }
      if (this.client || it.t < 0.45) continue; const p = this.nearestPlayer(it.x, it.z); if (!p) continue; const d = dist(p.x, p.z, it.x, it.z), want = it.kind === "coal" || it.kind === "ember" ? p.pl!.coals < p.pl!.maxCoals || p.hp < p.max : true; if (!want) { if (it.t > 40) this.items.splice(i, 1); continue; }
      if (d < 2.4) { const k = (9 - d * 2.4) * dt; it.x += ((p.x - it.x) / (d || 1)) * k; it.z += ((p.z - it.z) / (d || 1)) * k; } if (d < 0.7) { this.items.splice(i, 1); this.story.pickup(p, it); } else if (it.t > 90 && !it.sub) this.items.splice(i, 1);
    }
  }
  private separate() {
    const A = this.actors; for (const a of A) { if (a.dead || a.sleep || a.alt > 1) continue; for (let cz = (a.z - 2) >> 2; cz <= (a.z + 2) >> 2; cz++) for (let cx = (a.x - 2) >> 2; cx <= (a.x + 2) >> 2; cx++) for (const b of this.grid.get(cz * 1024 + cx) ?? NONE) { if (b.id <= a.id || b.dead || b.sleep || b.alt > 1 || ((a.kind === "mseg" || a.kind === "mother") && (b.kind === "mseg" || b.kind === "mother"))) continue; if (a.pl && (a.act === "dash" || a.act === "down") || b.pl && (b.act === "dash" || b.act === "down")) continue; const big = a.r > 0.9 || b.r > 0.9, R = (a.r + b.r) * (a.pl && b.pl ? (a.speed < 0.6 && b.speed < 0.6 && a.act !== "stoke" && b.act !== "stoke" ? 1.5 : 1) : big ? 0.92 : a.pl || b.pl ? 1.12 : 1.32), dx = b.x - a.x, dz = (b.z - a.z) * (big ? 1 : 0.84), d2 = dx * dx + dz * dz; if (d2 >= R * R || d2 < 1e-6) continue; const d = Math.sqrt(d2), o = (R - d) * 0.5, ma = a.npc && !isTown(a) ? 99 : a.pl && !b.pl && !this.hostile(a, b) ? 30 : this.kind(a)?.mass ?? 1.2, mb = b.npc && !isTown(b) ? 99 : b.pl && !a.pl && !this.hostile(a, b) ? 30 : this.kind(b)?.mass ?? 1.2, wa = mb / (ma + mb), wb = ma / (ma + mb), nx = dx / d, nz = dz / d; if (!this.client || a.pl) { a.x -= nx * o * 2 * wa; a.z -= nz * o * 2 * wa; } if (!this.client || b.pl) { b.x += nx * o * 2 * wb; b.z += nz * o * 2 * wb; } } }
  }
  /** What a cold creature feels at this point: fires, coals, bodies. */
  signature(p: Actor) { if (p.pl) { if (p.act === "down") return 0.05; let s = 1 + p.pl.coals * 0.08; if (p.pl.buffs.cold! > 0) s = 0; if (p.pl.buffs.veil! > 0) s *= 0.12; if (p.pl.carryEgg) s = 6; if (p.act === "guard" || p.speed < 0.5) s *= 0.8; return s; } return KINDS[p.kind]?.heat ?? 0.6; }
}
const NONE: Actor[] = []; void clamp; void lerp; void wrap; void noCmd; void HEROES; export type { Cmd };
