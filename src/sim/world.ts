// The simulation: zones, entities, time/tide, physics, damage. Pure TS, deterministic fixed step.
import { Ent, K, TEAM, PS, AS, type Ev, type Input, emptyInput } from './ent';
import { Zone, genOverworld, TIDE_LOW, TIDE_HIGH, T } from './map';
import { RNG, clamp, sstep, angDiff, TAU } from './util';
import { type Char, computeStats } from './items';
import { updatePlayer, initPlayer, onPlayerDamaged, grantXp } from './player';
import { updateEnemy, onEnemyDamaged, enemyDie, ENEMIES } from './enemies';
import { updateMisc } from './objs';
import { Story } from './story';
import { genInterior } from './interiors';

export const DT = 1 / 60;
export const DAY_LEN = 840;

export interface Hit {
  dmg: number; poise?: number; kb?: number; dx?: number; dy?: number; crit?: boolean;
  kind?: 'melee' | 'proj' | 'fire' | 'shock' | 'poison' | 'env' | 'slam';
  hitstop?: number; burn?: number; shock?: number; wet?: number; poison?: number; snare?: number; slow?: number; oil?: number; dazzle?: number;
  flip?: boolean; pull?: number; unblockable?: boolean; noCrit?: boolean; heavy?: boolean; skill?: boolean; silent?: boolean;
}

const TIDE_KEYS: [number, number][] = [[0, 0.5], [0.07, TIDE_LOW], [0.5, TIDE_LOW], [0.62, TIDE_HIGH], [0.9, TIDE_HIGH], [1, 0.5]];
export function tideAt(p: number) {
  for (let i = 0; i < TIDE_KEYS.length - 1; i++) {
    const [a, va] = TIDE_KEYS[i], [b, vb] = TIDE_KEYS[i + 1];
    if (p >= a && p <= b) return va + (vb - va) * sstep(a, b, p);
  }
  return 0.5;
}
/** 0 = full night, 1 = full day */
export function daylight(p: number) {
  if (p < 0.03) return 0.55 + 0.45 * (p / 0.03);
  if (p < 0.5) return 1;
  if (p < 0.64) return 1 - sstep(0.5, 0.64, p);
  if (p < 0.92) return 0;
  return 0.55 * sstep(0.92, 1, p);
}

export class World {
  zones = new Map<string, Zone>();
  zone!: Zone;
  ents: Ent[] = [];
  byId = new Map<number, Ent>();
  players: Ent[] = [];
  nextId = 1;
  time = 0; tick = 0;
  dayT = 0.2 * DAY_LEN; day = 1;
  tide = TIDE_LOW; tideHold: number | null = null; timeFrozen = false;
  /** weather, 0..1 each (smoothed). Rain soaks everything outdoors (wet: shock bites harder, fire gutters); fog shortens every eye's reach. */
  rain = 0; fog = 0; seed = 977;
  /** A staged scene owns the screen while this is above zero: the world stands still and only the story's own clock runs. */
  cine = 0; cineId = ''; headless = typeof document === 'undefined';
  /** Where the lighthouse beam points (world angle from the Candle). The false light lingers over the Teeth; the true one turns steadily. */
  beamAngle(): number { const a = this.time * 0.42; return (this.flags.ending === 1 ? a : a + Math.sin(a - 0.3) * 0.75) - Math.PI / 4; }
  /** What the sky wants to do right now: decided per day from the world seed, so every crew member sees the same weather. */
  weatherTarget(): [number, number] {
    const f = this.flags; if (this.story.stage === 'wake' || this.story.stage === 'strand' || this.story.stage === 'surge' || this.story.stage === 'title' || (f.long_ebb && !f.ending)) return [0, 0];
    if (f.surge && f.storm) return [1, 0];
    const h = (n: number) => { let x = Math.imul((this.seed ^ (this.day * 7919 + n * 104729)) >>> 0, 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
    const p = this.dayT / DAY_LEN; let rain = 0, fog = 0;
    if (h(1) < 0.5) { const s = 0.12 + h(2) * 0.5, len = 0.14 + h(3) * 0.12; if (p > s && p < s + len) rain = 0.55 + h(4) * 0.45; }
    if (h(5) < 0.45 && (p < 0.09 || p > 0.955)) fog = 0.9; else if (h(6) < 0.3 && p > 0.5 && p < 0.62) fog = 0.7;
    return [rain, fog];
  }
  rng = new RNG(977);
  events: Ev[] = [];
  story: Story;
  isHost = true;
  grid = new Map<number, Ent[]>();
  // attack tokens: target id → count
  tokens = new Map<number, number>();
  // persistent world state (saved)
  flags: Record<string, any> = {};
  slowmo = 0;
  bossId = 0;
  /** saved per-zone state for things removed (chests opened, etc.) is in flags */
  private scratch: Ent[] = [];
  wantZone: { id: string; x: number; y: number } | null = null;
  zoneT = 0;
  restT = 0;
  pause = false;
  /** couch co-op leash in world-pixel space (set by the presenter) */
  leash: { x0: number; x1: number; y0: number; y1: number } | null = null;

  replica = false;
  constructor(seed = 977, replica = false) {
    this.rng = new RNG(seed); this.seed = seed; this.replica = replica;
    this.story = new Story(this);
    this.setZone('overworld');
  }

  // ---------------------------------------------------------------- zones
  getZone(id: string): Zone {
    let z = this.zones.get(id);
    if (!z) { z = id === 'overworld' ? genOverworld() : genInterior(id, this); this.zones.set(id, z); }
    return z;
  }
  setZone(id: string, x?: number, y?: number) {
    if (this.replica) { this.ents = []; this.byId.clear(); this.players = []; if (id === 'deeps') this.zones.delete('deeps'); this.zone = this.getZone(id); this.emit({ t: 'zone', s: id }); return; }
    // drop non-player entities of the old zone
    for (const e of this.ents) if (e.k !== K.Player && !(e.k === K.Pet)) { e.remove = true; this.byId.delete(e.id); }
    this.ents = this.ents.filter((e) => !e.remove);
    this.zone = this.getZone(id);
    this.tokens.clear(); this.bossId = 0;
    for (const p of this.ents) {
      if (x !== undefined && y !== undefined) { const o = p.pl ? p.pl.slot : 1; p.x = x + (o % 2) * 0.8 - 0.4; p.y = y + Math.floor(o / 2) * 0.8; p.px = p.x; p.py = p.y; p.vx = p.vy = 0; }
    }
    for (const p of this.players) { p.pl!.prompt = ''; p.pl!.promptId = 0; }
    this.story.onZone(this.zone);
    this.emit({ t: 'zone', s: id });
  }

  // ---------------------------------------------------------------- entities
  add(e: Ent): Ent { e.id = this.nextId++; e.px = e.x; e.py = e.y; e.pz = e.z; this.ents.push(e); this.byId.set(e.id, e); return e; }
  get(id: number) { return id ? this.byId.get(id) : undefined; }
  emit(ev: Ev) { if (this.events.length < 600) this.events.push(ev); }
  sfx(name: string, x?: number, y?: number, a = 1) { this.emit({ t: 'sfx', s: name, x, y, a }); }

  addPlayer(slot: number, char: Char, x?: number, y?: number): Ent {
    const e = new Ent(); e.k = K.Player; e.team = TEAM.PLAYER; e.def = 'player'; e.r = 0.32; e.h = 1.7; e.mass = 3;
    const m = this.zone.markers.start ?? { x: 10, y: 10 };
    const anchor = this.players.find((p) => p.alive) ?? null;
    e.x = x ?? (anchor ? anchor.x + 0.8 : m.x + slot * 0.9); e.y = y ?? (anchor ? anchor.y + 0.6 : m.y);
    initPlayer(this, e, slot, char);
    this.add(e); this.players.push(e);
    this.story.onPlayerJoin(e);
    return e;
  }
  removePlayer(e: Ent) { e.remove = true; this.players = this.players.filter((p) => p !== e); }

  // ---------------------------------------------------------------- spatial
  private gkey(x: number, y: number) { return ((y >> 2) << 10) | (x >> 2); }
  rebuildGrid() {
    this.grid.clear();
    for (const e of this.ents) {
      if (!e.alive || e.k === K.Area || e.k === K.Drop) continue;
      const k = this.gkey(e.x | 0, e.y | 0); let c = this.grid.get(k); if (!c) this.grid.set(k, (c = [])); c.push(e);
    }
  }
  /** Entities whose centre is within r (+their radius). Result array is reused — do not hold. */
  near(x: number, y: number, r: number, out: Ent[] = this.scratch): Ent[] {
    out.length = 0;
    const x0 = (Math.floor(x - r - 2) >> 2), x1 = (Math.floor(x + r + 2) >> 2), y0 = (Math.floor(y - r - 2) >> 2), y1 = (Math.floor(y + r + 2) >> 2);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
      const c = this.grid.get((gy << 10) | gx); if (!c) continue;
      for (const e of c) { const dx = e.x - x, dy = e.y - y; const rr = r + e.r; if (dx * dx + dy * dy <= rr * rr) out.push(e); }
    }
    return out;
  }
  hostile(a: Ent, b: Ent) {
    if (a.team === b.team || a.team === 0 || b.team === 0) return false;
    if (a.data?.spar || b.data?.spar) { const o = a.data?.spar ? b : a; return o.k === K.Pet; } // a scrap is between the two animals
    if (a.data?.reeve || b.data?.reeve) { const o = a.data?.reeve ? b : a; if (o.k === K.Turret || o.k === K.Npc || (o.k === K.Proj && this.get(o.owner)?.k === K.Turret)) return false; } // the town will not fire on its own Reeve
    if ((a.team === TEAM.BIRD && b.team === TEAM.BLOOM) || (a.team === TEAM.BLOOM && b.team === TEAM.BIRD)) return false;
    return true;
  }
  depthAt(x: number, y: number) { return this.zone.interior ? (this.zone.sea < -5 ? 0 : Math.max(0, this.zone.sea - this.zone.eAt(x, y))) : Math.max(0, this.tide - this.zone.eAt(x, y)); }
  /** line of walk/sight on the collision grid. lowOk: low obstacles don't block */
  los(ax: number, ay: number, bx: number, by: number, lowOk = true) {
    const d = Math.hypot(bx - ax, by - ay); const n = Math.ceil(d * 2.2);
    for (let i = 1; i < n; i++) { const t = i / n; const s = this.zone.solidAt(ax + (bx - ax) * t, ay + (by - ay) * t); if (s === 1 || (s === 2 && !lowOk)) return false; }
    return true;
  }

  // ---------------------------------------------------------------- physics
  /** Move with circle-vs-grid collision. Returns true if it hit something solid. */
  move(e: Ent, dx: number, dy: number): boolean {
    const z = this.zone; let hit = false;
    if (!e.solid || e.flying) { e.x = clamp(e.x + dx, 1, z.w - 1); e.y = clamp(e.y + dy, 1, z.h - 1); return false; }
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.24));
    const sx = dx / steps, sy = dy / steps; const r = e.r;
    for (let s = 0; s < steps; s++) {
      e.x += sx; e.y += sy;
      for (let it = 0; it < 2; it++) {
        const x0 = Math.floor((e.x - r) * 2), x1 = Math.floor((e.x + r) * 2), y0 = Math.floor((e.y - r) * 2), y1 = Math.floor((e.y + r) * 2);
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
          if (cx < 0 || cy < 0 || cx >= z.w * 2 || cy >= z.h * 2 || z.solid[cy * z.w * 2 + cx]) {
            const nx = clamp(e.x, cx / 2, cx / 2 + 0.5), ny = clamp(e.y, cy / 2, cy / 2 + 0.5);
            let ox = e.x - nx, oy = e.y - ny; const d2 = ox * ox + oy * oy;
            if (d2 < r * r) {
              hit = true;
              if (d2 > 1e-8) { const d = Math.sqrt(d2); const push = r - d; e.x += (ox / d) * push; e.y += (oy / d) * push; }
              else { // centre inside the cell: push out along the smallest axis
                const l = e.x - cx / 2, rr = cx / 2 + 0.5 - e.x, tt = e.y - cy / 2, b = cy / 2 + 0.5 - e.y; const m = Math.min(l, rr, tt, b);
                if (m === l) e.x = cx / 2 - r; else if (m === rr) e.x = cx / 2 + 0.5 + r; else if (m === tt) e.y = cy / 2 - r; else e.y = cy / 2 + 0.5 + r;
              }
            }
          }
        }
      }
    }
    return hit;
  }
  private separate() {
    const es = this.ents;
    for (const a of es) {
      if (!a.alive || !a.solid || a.flying || (a.k !== K.Player && a.k !== K.Enemy && a.k !== K.Npc && a.k !== K.Pet)) continue;
      if (a.pl && a.pl.ps === PS.Dodge) continue;
      const ns = this.near(a.x, a.y, a.r + 0.2);
      for (const b of ns) {
        if (b === a || b.id < a.id || !b.alive || !b.solid || b.flying) continue;
        if (b.k !== K.Player && b.k !== K.Enemy && b.k !== K.Npc && b.k !== K.Pet && !(b.k === K.Obj && b.solid)) continue;
        if (b.pl && b.pl.ps === PS.Dodge) continue;
        const dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy); const min = a.r + b.r;
        if (d >= min || d < 1e-5) continue;
        const push = (min - d) * 0.5; const nx = dx / d, ny = dy / d;
        const aStatic = a.k === K.Npc || (a.k as K) === K.Obj, bStatic = b.k === K.Npc || b.k === K.Obj;
        const wa = aStatic ? 0 : bStatic ? 1 : b.mass / (a.mass + b.mass), wb = bStatic ? 0 : aStatic ? 1 : a.mass / (a.mass + b.mass);
        if (wa > 0) this.move(a, -nx * push * 2 * wa, -ny * push * 2 * wa);
        if (wb > 0) this.move(b, nx * push * 2 * wb, ny * push * 2 * wb);
      }
    }
  }

  // ---------------------------------------------------------------- damage
  /** Apply a hit. Returns damage dealt (0 if dodged/immune). */
  damage(src: Ent | null, tgt: Ent, h: Hit): number {
    if (!tgt.alive || tgt.remove) return 0;
    let dmg = h.dmg;
    const dx = h.dx ?? (src ? tgt.x - src.x : 0), dy = h.dy ?? (src ? tgt.y - src.y : 0);
    const dl = Math.hypot(dx, dy) || 1; const nx = dx / dl, ny = dy / dl;
    if (tgt.k === K.Player) {
      const r = onPlayerDamaged(this, tgt, src, h, nx, ny);
      if (r <= 0) return 0; dmg = r;
    } else if (tgt.k === K.Enemy) {
      dmg = onEnemyDamaged(this, tgt, src, h, nx, ny, dmg);
      if (dmg <= 0) return 0;
    } else if (tgt.k === K.Obj || tgt.k === K.Turret || tgt.k === K.Pet || tgt.k === K.Npc) {
      if (tgt.maxHp <= 0 || tgt.invuln > 0) return 0;
      if (tgt.k === K.Pet && tgt.data?.shell > this.time) dmg *= 0.3;
      if (tgt.data?.hunk > 0 && !h.heavy) dmg *= 0.15;
      if (tgt.data) { tgt.data.lastKind = h.kind ?? 'melee'; tgt.owner = src && src.k === K.Player ? src.id : tgt.owner; }
    } else return 0;
    // wet/shock/fire interactions
    if (h.kind === 'shock' && tgt.wet > 0) dmg *= 1.5;
    if (h.kind === 'fire' && tgt.wet > 0) dmg *= 0.5;
    if (h.kind === 'fire' && tgt.oil > 0) dmg *= 1.6;
    dmg = Math.max(1, Math.round(dmg));
    tgt.hp -= dmg;
    if (!h.silent) { if (tgt.ai?.boss) { if (!(tgt.data.flashCd > this.time)) { tgt.flash = 0.06; tgt.data.flashCd = this.time + 0.24; } } else tgt.flash = 0.06; } // a boss under a flurry must stay readable, not stay white
    if (h.hitstop && tgt.k !== K.Player) tgt.hitstop = Math.max(tgt.hitstop, h.hitstop);
    if (h.kb && tgt.mass < 50) { const k = h.kb / Math.sqrt(tgt.mass); tgt.kx += nx * k; tgt.ky += ny * k; }
    if (h.pull && src && tgt.mass < 8) { const d = Math.hypot(tgt.x - src.x, tgt.y - src.y); const k = Math.min(h.pull * 5, Math.max(0, d - 1.1) * 7); tgt.kx = -nx * k; tgt.ky = -ny * k; }
    if (h.burn && tgt.wet <= 0) { tgt.burn = Math.max(tgt.burn, h.burn); tgt.burnBy = src ? src.id : 0; }
    if (h.shock) { tgt.shock = Math.max(tgt.shock, h.shock); }
    if (h.wet) tgt.wet = Math.max(tgt.wet, h.wet);
    if (h.poison) tgt.poison = Math.max(tgt.poison, h.poison);
    if (h.snare && !(tgt.ai && tgt.ai.boss)) tgt.snare = Math.max(tgt.snare, h.snare);
    if (h.slow) tgt.slow = Math.max(tgt.slow, h.slow);
    if (h.oil) tgt.oil = Math.max(tgt.oil, h.oil);
    if (!h.silent) this.emit({ t: 'hit', x: tgt.x, y: tgt.y, z: tgt.h * 0.6 + tgt.z, a: dmg, b: h.crit ? 1 : 0, c: tgt.k === K.Player ? 1 : 0, s: h.kind ?? 'melee', s2: tgt.def, id: tgt.id, o: { nx, ny, src: src ? src.id : 0 } });
    if (tgt.hp <= 0) {
      tgt.hp = 0;
      if (tgt.k === K.Enemy) enemyDie(this, tgt, src, nx, ny);
      else if (tgt.k === K.Player) { /* handled in onPlayerDamaged → Down state on next update */ }
      else if (tgt.k === K.Obj || tgt.k === K.Turret) { tgt.alive = false; tgt.t = 0; this.emit({ t: 'break', x: tgt.x, y: tgt.y, s: tgt.def, id: tgt.id }); }
      else if (tgt.k === K.Pet) { tgt.alive = false; tgt.t = 0; }
    }
    return dmg;
  }

  // ---------------------------------------------------------------- step
  step(inputs: (Input | null)[]) {
    if (this.pause) return;
    const dt = DT;
    if (this.cine > 0) { this.cine -= dt; this.story.tickTimers(dt); for (const e of this.ents) { e.px = e.x; e.py = e.y; } if (this.cine <= 0) this.cineId = ''; return; }
    this.tick++; this.time += dt;
    // time & tide
    if (!this.timeFrozen) { this.dayT += dt * (this.zone.interior ? 0.35 : 1); if (this.dayT >= DAY_LEN) { this.dayT -= DAY_LEN; this.day++; this.story.onDawn(); } }
    const target = this.tideHold !== null ? this.tideHold : tideAt(this.dayT / DAY_LEN);
    const rate = this.tideHold !== null ? 0.02 : 0.05;
    this.tide += clamp(target - this.tide, -rate * dt * (this.flags.fastTide ? 6 : 1), rate * dt * (this.flags.fastTide ? 6 : 1));
    if (this.tideHold === null && Math.abs(target - this.tide) < 0.2) this.tide = target;
    if (!this.replica) { const [tr, tf] = this.weatherTarget(); this.rain += clamp(tr - this.rain, -dt * 0.12, dt * 0.12); this.fog += clamp(tf - this.fog, -dt * 0.08, dt * 0.08);
      if (this.rain > 0.5) this.flags.rained = 1;
      if (this.rain > 0.4 && !this.zone.interior && (this.tick % 30) === 0) for (const e of this.ents) { if (!e.alive) continue; if (e.k === K.Player || e.k === K.Enemy || e.k === K.Pet) { e.wet = Math.max(e.wet, 1.2); if (e.burn > 0) e.burn = Math.max(0, e.burn - 0.5); } else if (e.k === K.Area && e.def === 'fire') e.ttl -= 0.6 * this.rain; } }
    this.rebuildGrid();
    // inputs
    for (const p of this.players) { const i = inputs[p.pl!.slot]; if (i) p.pl!.input = i; else if (!p.pl!.online) p.pl!.input = emptyInput(); }
    const es = this.ents;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      e.px = e.x; e.py = e.y; e.pz = e.z;
      if (e.flash > 0) e.flash -= dt;
      if (e.hitstop > 0) { e.hitstop -= dt; continue; }
      if (e.invuln > 0) e.invuln -= dt;
      if (e.talkT > 0) e.talkT -= dt;
      switch (e.k) {
        case K.Player: updatePlayer(this, e, dt); break;
        case K.Enemy: updateEnemy(this, e, dt); break;
        default: updateMisc(this, e, dt);
      }
      // statuses
      if (e.k === K.Player || e.k === K.Enemy || e.k === K.Pet) this.tickStatus(e, dt);
      // knockback
      if (e.kx !== 0 || e.ky !== 0) {
        if (e.alive || e.k === K.Enemy) this.move(e, e.kx * dt, e.ky * dt);
        const f = Math.pow(0.0008, dt); e.kx *= f; e.ky *= f; if (Math.abs(e.kx) + Math.abs(e.ky) < 0.05) e.kx = e.ky = 0;
      }
    }
    this.separate();
    // couch co-op: a straggler who ends up far from the crew (stuck behind a wall, knocked away) is pulled back beside a friend
    if (this.leash && (this.tick % 30) === 0 && this.players.length > 1) {
      const up = this.players.filter((p) => p.alive && !p.pl!.online && p.pl!.ps !== PS.Washed); let cx = 0, cy = 0; for (const p of up) { cx += p.x; cy += p.y; } cx /= up.length || 1; cy /= up.length || 1;
      // only someone the screen edge could not hold (a wall between them and the crew) for a couple of seconds is brought back; nobody who is simply walking is ever yanked
      const L = this.leash; for (const p of up) { const sx = (p.x - p.y) * 16, sy = (p.x + p.y) * 8; const out = sx < L.x0 - 56 || sx > L.x1 + 56 || sy < L.y0 - 56 || sy > L.y1 + 56; p.data = p.data ?? {}; p.data.offT = out ? (p.data.offT ?? 0) + 0.5 : 0; if (p.data.offT >= 2 && up.length > 1) { const a = up.find((q) => q !== p)!; p.x = a.x + 0.7; p.y = a.y + 0.5; p.px = p.x; p.py = p.y; p.kx = p.ky = 0; p.data.offT = 0; this.emit({ t: 'burst', x: p.x, y: p.y, s: 'water' }); } }
      void cx; void cy;
    }
    this.story.update(dt);
    // sweep removed
    let n = 0;
    for (let i = 0; i < es.length; i++) { const e = es[i]; if (e.remove) { this.byId.delete(e.id); } else es[n++] = e; }
    es.length = n;
    // zone change
    if (this.wantZone) {
      this.zoneT += dt;
      if (this.zoneT > 0.35) { const wz = this.wantZone; this.wantZone = null; this.zoneT = 0; this.setZone(wz.id, wz.x, wz.y); }
    }
  }

  private tickStatus(e: Ent, dt: number) {
    const depth = e.flying ? 0 : this.depthAt(e.x, e.y);
    if (depth > 0.04 && e.z < 0.3) { e.wet = Math.max(e.wet, 3); if (e.burn > 0) e.burn = 0; }
    if (e.wet > 0) e.wet -= dt;
    if (e.snare > 0) e.snare -= dt;
    if (e.slow > 0) e.slow -= dt;
    if (e.oil > 0) e.oil -= dt;
    if (e.dazzle > 0) e.dazzle -= dt;
    if (e.shock > 0) e.shock -= dt;
    if (e.burn > 0) {
      const before = Math.floor(e.burn * 2); e.burn -= dt;
      if (Math.floor(e.burn * 2) !== before && e.alive) {
        const src = this.get(e.burnBy) ?? null;
        const base = e.k === K.Player ? e.maxHp * 0.02 : Math.max(2, (src && src.pl ? src.pl.stats.dmg * 0.22 * (src.pl.stats.flags.oilwater ? 1.4 : 1) : 4));
        this.damage(src, e, { dmg: base, kind: 'fire', dx: 0, dy: 0 });
      }
    }
    if (e.poison > 0) {
      const before = Math.floor(e.poison * 2); e.poison -= dt;
      if (Math.floor(e.poison * 2) !== before && e.alive) this.damage(null, e, { dmg: e.k === K.Player ? e.maxHp * 0.015 : 3, kind: 'poison', dx: 0, dy: 0 });
    }
  }

  // ---------------------------------------------------------------- helpers
  spawnEnemy(def: string, x: number, y: number, o: { elite?: boolean; lvl?: number; tag?: string; hidden?: boolean } = {}): Ent {
    const d = ENEMIES[def]; if (!d) throw new Error('no enemy ' + def);
    const e = new Ent(); e.k = K.Enemy; e.def = def; e.model = d.model; e.team = d.team; e.r = d.r; e.h = d.h ?? 1; e.mass = d.mass ?? 1; e.x = x; e.y = y; e.flying = !!d.flying;
    // the flats keep pace with the crew: common enemies are never more than a few levels behind the saltiest sailor (bosses keep their story levels; a fresh crew is left alone)
    let lvl = o.lvl ?? this.story.enemyLevel();
    if (def === 'hullback') { let top = 1; for (const p of this.players) top = Math.max(top, p.pl!.char.level); lvl = Math.max(lvl, top - 4); } // the old shell-back on the flats is no pushover for a seasoned crew either
    if (!d.boss && def !== 'stray' && !def.startsWith('c_') && d.team !== TEAM.PLAYER) { let top = 1; for (const p of this.players) top = Math.max(top, p.pl!.char.level); if (top >= 4) { let want = top - 2; if (this.zone.id === 'overworld' && !o.tag?.startsWith('surge') && !this.flags.surge) { const tm = this.zone.markers.town; const dTown = tm ? Math.hypot(x - tm.x, y - tm.y) : 999; if (dTown < 75) want = Math.min(want, 3 + Math.floor(dTown / 25)); } lvl = Math.max(lvl, want); } }
    const hpMul = ([0.85, 1, 1.15][this.flags.diff ?? 1] ?? 1) * (d.boss ? 1 + Math.max(0, lvl - 3) * 0.3 : 1.45) * (1 + (lvl - 1) * (d.boss ? 0.2 : 0.24)) * (o.elite ? 2.2 : 1) * (1 + (Math.max(1, this.players.length) - 1) * 0.55);
    e.maxHp = e.hp = Math.round(d.hp * hpMul); e.maxPoise = e.poise = d.poise * (o.elite ? 1.6 : 1);
    // a boss you have already bled keeps the wound: fall to it and you come back to the phase you reached, not the start
    if (d.boss && def !== 'duelist') { const ck = (this.flags['bossck_' + def] as number) | 0; if (ck > 0) { e.data = e.data ?? {}; if (def === 'undertow') { const k = Math.min(2, ck); Object.assign(e.data, { phase: k, immune: true, woke: false, t: 0, glob: 3, stun: 0, flood: 0, ck: k }); e.hp = Math.round(e.maxHp * (1 - k / 3)); } else if (d.gates) { const g = Math.min(ck, d.gates.length); e.hp = Math.round(e.maxHp * d.gates[g - 1]); e.data.gate = g; e.data.ck = g; } } }
    e.face = this.rng.range(0, TAU); e.pal = o.elite ? 4 : d.pal ?? 0;
    if (def === 'w_deck' && !o.elite) e.pal = [0, 0, 11, 12][(Math.abs(Math.round(x * 7 + y * 13))) % 4];
    e.ai = { st: AS.Idle, stT: this.rng.range(0, 2), think: this.rng.range(0, 0.2), tgt: 0, homeX: x, homeY: y, seenX: x, seenY: y, seenT: 99, alert: 0, token: false, atkCd: this.rng.range(0.2, 1.2), atk: 0, strafe: this.rng.chance(0.5) ? 1 : -1, slot: this.rng.range(0, TAU), wx: x, wy: y, path: null, pathT: 0, pathI: 0, dirX: 0, dirY: 0, flag: 0, t2: 0, t3: 0, hitIds: [], lureId: 0, spawnTag: o.tag ?? '', boss: !!d.boss, elite: !!o.elite, lvl, aggroBy: 0 };
    e.data = {};
    if (o.elite && !d.boss && def !== 'jelly' && def !== 'gull') e.data.affix = this.rng.pick(['tarred', 'caller', 'shelled']);
    if (d.team === TEAM.BLOOM && !e.lightR) { e.lightR = 1.8; e.lightC = [0.25, 0.8, 0.7]; }
    if (o.elite && !d.boss) e.s = this.rng.pick(['volatile', 'frenzied', 'shocking', 'leeching']);
    if (d.init) d.init(this, e);
    if (o.hidden) { e.ai.st = AS.Hidden; }
    if (d.boss) this.bossId = this.add(e).id; else this.add(e);
    return e;
  }
  livingPlayers() { return this.players.filter((p) => p.alive && p.pl!.ps !== PS.Down && p.pl!.ps !== PS.Washed); }
  nearestPlayer(x: number, y: number, maxD = 1e9): Ent | null {
    let best: Ent | null = null, bd = maxD * maxD;
    for (const p of this.players) { if (!p.alive || p.pl!.ps === PS.Down || p.pl!.ps === PS.Washed) continue; const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  facingTo(e: Ent, x: number, y: number) { return Math.abs(angDiff(e.face, Math.atan2(y - e.y, x - e.x))); }
  giveXp(n: number, x?: number, y?: number) { for (const p of this.players) grantXp(this, p, n); if (x !== undefined) this.emit({ t: 'xp', x, y, a: n }); }
  phase() { return this.dayT / DAY_LEN; }
  bossActive() { const b = this.get(this.bossId); return !!(b && b.alive && b.ai && b.ai.alert > 0 && b.ai.st !== AS.Hidden && b.ai.st !== AS.Idle && b.ai.st !== AS.Wander && (b.data?.woke ?? true)); }
  isNight() { return daylight(this.phase()) < 0.3; }
  recalc(p: Ent) { const pl = p.pl!; const old = p.maxHp; pl.stats = computeStats(pl.char); p.maxHp = pl.stats.maxHp; if (p.maxHp > old) p.hp += p.maxHp - old; p.hp = Math.min(p.hp, p.maxHp); p.model = 'pl_' + pl.char.gear.weapon.wc; }
  tileType(x: number, y: number) { return this.zone.tAt(x, y); }
  isWoodFloor(x: number, y: number) { const t = this.zone.tAt(x, y); return t === T.PLANK || t === T.IPLANK; }
}
