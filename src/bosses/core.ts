// Boss framework on top of the sim's mob body: per-entity BossState, scripted "specials" (posed states the body
// cannot express), ground hazards (telegraph -> strike), phases, shroud (light mechanic), wipe reset, bar + events.
import { G } from '../core/game';
import { SIM_DT, TEAM_NEUTRAL, type DamageInfo, type Entity, type MusicState } from '../core/types';
import type { Ent } from '../sim/types';
import type { MobAttackDef, MobDef, DamageType } from './deps';
import { applyDamage, applyStatus, shapeHit, staggerEnt, spawnMob, mobDie, registerBrain, setAnim, tickAnim, walkable, entityById, propByTag, isLit, setLit, spawnWax, mobDef, SIMSTATE } from './deps';

export interface Special {
  kind: string; t: number; dur: number; anim: string;
  /** untouchable for the duration (rolls, burrowed, phase pose) */
  iframes?: boolean; vx?: number; vy?: number;
  step?: (e: Ent, b: BossState, sp: Special, dt: number) => void;
  end?: (e: Ent, b: BossState) => void;
}
export interface BossState {
  id: string; name: string; area: string;
  dormant: boolean; started: boolean; done: boolean; phase: number;
  warden: boolean; dmgMul: number;
  /** fight clock (s) */
  t: number; introT: number;
  sp: Special | null; shroud: boolean; gates: number;
  adds: number[]; struck: Record<number, boolean>;
  lit0: Record<string, boolean>;
  baseWeak: MobDef['weak'];
  /** kit scratch (timers, counters) */
  v: Record<string, number>;
}
export interface Kit {
  id: string; name: string; epithet: string;
  /** hp fraction at which phase 2 begins */
  p2: number; phaseAnim?: string;
  music?: MusicState; wake?: number; introAnim?: string;
  /** bar text while shrouded (the answer, in five words) */
  shroudHint?: string;
  braziers?: string[];
  /** immortal bosses stop at this hp fraction and yield / kneel instead of dying (wardens die) */
  yieldAt?: number; yieldAnim?: string; yieldFlag?: string;
  think(e: Ent, b: BossState, t: Ent, dist: number, dt: number): void;
  tick?(e: Ent, b: BossState, dt: number): void;
  onStart?(e: Ent, b: BossState): void;
  onPhase?(e: Ent, b: BossState): void;
  onHit?(e: Ent, b: BossState, info: DamageInfo): void;
  onAttackEnd?(e: Ent, b: BossState, atk: MobAttackDef, hit: boolean): void;
  canTarget?(e: Ent, b: BossState, p: Ent): boolean;
  shrouded?(e: Ent, b: BossState, lit: Ent[], all: Ent[]): boolean;
}
export interface BossesApi {
  /** spawn boss `bossId` (def `boss_<bossId>`); position defaults to its placed world object. null if already beaten (unless warden/force). */
  spawn(bossId: string, x?: number, y?: number, opts?: { dormant?: boolean; warden?: boolean; depth?: number; id?: string; force?: boolean }): Entity | null;
  /** wake + begin the fight (intro beat, bar, music, `bossStart`). Accepts a bossId or the entity. */
  start(boss: string | Entity, opts?: { banner?: boolean }): boolean;
  entity(bossId: string): Entity | null;
  /** the boss currently being fought in this area, if any */
  active(): Entity | null;
  isDead(bossId: string): boolean;
  /** true while the Glimmerhart has no one it is willing to fight (lanterns shuttered, never struck) */
  hartCalm(e?: Entity): boolean;
  setDormant(e: Entity, on: boolean): void;
  makeWarden(e: Entity, depth?: number): void;
  /** heal + rewind every unfinished fight (also runs on party wipe / area change) */
  reset(): void;
  /** ground telegraphs currently drawn (what a player can see): shape, place and seconds until they strike */
  hazards(): { shape: string; x: number; y: number; r: number; r2: number; angle: number; arc: number; len: number; width: number; t: number }[];
}
declare module '../core/types' {
  interface Entity { boss?: BossState }
  interface Game { bosses: BossesApi }
  interface GameEvents { bossPhase: { bossId: string; phase: number; entity: Entity } }
}

export const KITS: Record<string, Kit> = {};
const LIST: Ent[] = [];
const SHROUD: MobDef['weak'] = { phys: 0.25, fire: 0.25, gloam: 0.25, shock: 0.25, frost: 0.25, poison: 0.25, true: 0.25, light: 0.7 };
const TICKERS: ((dt: number) => void)[] = [];
const RESETTERS: (() => void)[] = [];
export function addTicker(fn: (dt: number) => void, reset?: () => void): void { TICKERS.push(fn); if (reset) RESETTERS.push(reset); }
export const now = (): number => G.time.now;

// ------------------------------------------------------------------ hazards
export interface Hazard {
  shape: 'circle' | 'ring' | 'cone' | 'line';
  x: number; y: number; r?: number; r2?: number; angle?: number; arc?: number; len?: number; width?: number;
  /** seconds before the telegraph appears, then telegraph seconds before it strikes */
  wait?: number; t: number;
  dmg: number; dtype?: DamageType; src?: Ent | null; heavy?: boolean; knock?: number; color?: number;
  status?: { id: string; dur: number };
  filter?: (p: Ent) => boolean;
  fire?: (h: Hazard, hits: number) => void;
  shown?: boolean;
}
const HAZ: Hazard[] = [];
export function hazard(h: Hazard): void { h.wait = h.wait || 0; h.shown = false; HAZ.push(h); }
function hazHit(h: Hazard, p: Ent): boolean {
  const d = Math.hypot(p.x - h.x, p.y - h.y);
  if (h.shape === 'circle') return d <= (h.r || 1);
  if (h.shape === 'ring') return d <= (h.r || 1) && d >= (h.r2 || 0);
  if (h.shape === 'cone') return shapeHit('arc', h.x, h.y, h.angle || 0, h.arc || 1.6, h.r || 1, 0, p);
  return shapeHit('thrust', h.x, h.y, h.angle || 0, 0, h.len || 1, (h.width || 0.6) * 0.5 - p.radius * 0.5, p);
}
function tickHazards(dt: number): void {
  for (let i = HAZ.length - 1; i >= 0; i--) {
    const h = HAZ[i];
    if (h.wait! > 0) { h.wait! -= dt; continue; }
    if (!h.shown) {
      h.shown = true;
      G.fx.telegraph(h.shape, h.x, h.y, { r: h.r, r2: h.r2, angle: h.angle, arc: h.arc, len: h.len, width: h.width, color: h.color ?? (h.heavy ? 0xff5a4a : 0xe8a33d) }, h.t);
      G.audio.play('telegraph', { x: h.x, y: h.y, vol: 0.5, pitch: h.heavy ? 0.7 : 1 });
    }
    h.t -= dt;
    if (h.t > 0) continue;
    HAZ.splice(i, 1);
    let hits = 0;
    const src = h.src && !h.src.dead && !h.src.remove ? h.src : null;
    if (h.dmg > 0 || h.status) for (let k = 0; k < G.players.length; k++) {
      const p = G.players[k] as Ent;
      if (p.dead || !p.player || p.player.downed || !hazHit(h, p) || (h.filter && !h.filter(p))) continue;
      const mul = h.src && h.src.boss ? h.src.boss.dmgMul : 1;
      let dx = p.x - h.x, dy = p.y - h.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      if (h.dmg <= 0) { hits++; if (h.status && p.iframes <= 0) applyStatus(p, h.status.id, h.status.dur, src); continue; }
      const info: DamageInfo = { amount: h.dmg * mul, type: h.dtype || 'gloam', src, x: p.x, y: p.y, dirX: dx, dirY: dy, ranged: true, noParry: true, heavy: !!h.heavy, knock: h.knock ?? 3, status: h.status };
      if (applyDamage(p, info)) hits++;
    }
    if (h.fire) h.fire(h, hits);
  }
}
export function visibleHazards(): ReturnType<BossesApi['hazards']> {
  const out: ReturnType<BossesApi['hazards']> = [];
  for (const h of HAZ) if (h.shown) out.push({ shape: h.shape, x: h.x, y: h.y, r: h.r || 0, r2: h.r2 || 0, angle: h.angle || 0, arc: h.arc || 0, len: h.len || 0, width: h.width || 0, t: h.t });
  return out;
}
function clearHazards(src?: Ent): void { for (let i = HAZ.length - 1; i >= 0; i--) if (!src || HAZ[i].src === src) HAZ.splice(i, 1); }

// ------------------------------------------------------------------ helpers for kits
export function braziers(tags: string[] | undefined): Ent[] {
  const out: Ent[] = [];
  if (tags) for (let i = 0; i < tags.length; i++) { const p = propByTag(tags[i]); if (p && p.interact) out.push(p); }
  return out;
}
export function special(e: Ent, b: BossState, sp: Omit<Special, 't'>): void {
  const m = e.mob!; m.atk = null; m.engaging = false; m.moveX = m.moveY = 0; e.vx = e.vy = 0;
  b.sp = { ...sp, t: 0 }; setAnim(e, sp.anim); e.animFrame = 0; e.freeze = Math.max(e.freeze, 2 * SIM_DT);
}
function dropSpecial(e: Ent, b: BossState): void { if (b.sp) { b.sp = null; e.hidden = false; e.iframes = 0; } }
export function gate(e: Ent, b: BossState, frac: number, bit: number): boolean {
  if ((b.gates & bit) || e.hp > frac * e.maxHp || e.dead) return false;
  b.gates |= bit; return true;
}
export function summon(e: Ent, b: BossState, def: string, n: number, dist = 3, team?: number, sprite?: string): void {
  for (let i = 0; i < n; i++) {
    let x = e.x, y = e.y;
    for (let k = 0; k < 8; k++) {
      const a = G.rng.range(0, Math.PI * 2), nx = e.x + Math.cos(a) * dist, ny = e.y + Math.sin(a) * dist;
      if (walkable(nx, ny, 0.4)) { x = nx; y = ny; break; }
    }
    const s = spawnMob(def, x, y);
    if (!s) continue;
    if (team !== undefined) s.team = team;
    if (sprite && G.atlas && G.atlas.anims && G.atlas.anims[sprite]) s.sprite = sprite;
    s.mob!.alert = 30; b.adds.push(s.id);
    G.fx.burst(s.team === 2 ? 'gloam' : 'dust', x, y, 0.5, 12, { speed: 2, up: 1.5 });
  }
}
export function liveAdds(b: BossState): number {
  let n = 0;
  for (let i = b.adds.length - 1; i >= 0; i--) { const a = entityById(b.adds[i]); if (!a || a.dead) b.adds.splice(i, 1); else n++; }
  return n;
}
export function bark(text: string): void { G.ui.toast(text, { kind: 'lore', ms: 3200 }); }

// ------------------------------------------------------------------ lifecycle
function attach(e: Ent, kit: Kit): void {
  const m = e.mob!, d = m.def;
  m.def = { ...d, weak: { ...(d.weak || {}) } };       // per-entity copy: shroud + warden scaling mutate it
  e.boss = {
    id: kit.id, name: kit.name, area: G.area ? G.area.id : '', dormant: false, started: false, done: false, phase: 1, warden: false, dmgMul: 1,
    t: 0, introT: 0, sp: null, shroud: false, gates: 0, adds: [], struck: {}, lit0: {}, baseWeak: m.def.weak, v: {},
  };
  e.facing = Math.PI * 0.25;
  LIST.push(e);
}
export function registerKit(kit: Kit, def: MobDef): void {
  KITS[kit.id] = kit;
  const bid = def.brain;
  registerBrain(bid, {
    init(e) { attach(e, kit); },
    think(e, dt) {
      const b = e.boss, m = e.mob!;
      if (!b || !b.started || b.done || b.sp || b.introT > 0) { m.moveX = m.moveY = 0; m.engaging = false; return; }
      const t = pickTarget(e, b, kit);
      if (!t) { m.moveX = m.moveY = 0; m.targetId = 0; return; }
      m.targetId = t.id; m.alert = 5;
      const dist = Math.hypot(t.x - e.x, t.y - e.y) || 0.001;
      m.face = Math.atan2(t.y - e.y, t.x - e.x);
      kit.think(e, b, t, dist, dt);
    },
    onHit(e, info) {
      const b = e.boss; if (!b || b.done) return;
      const src = info.src;
      if (src && src.player) { b.struck[src.id] = true; if (!b.started && !b.dormant) startBoss(e); }
      if (kit.onHit) kit.onHit(e, b, info);
    },
    onAttackEnd(e, atk, hit) { const b = e.boss; if (b && b.started && !b.done && kit.onAttackEnd) kit.onAttackEnd(e, b, atk, hit); },
    onDeath(e) { const b = e.boss; if (b && !b.done) { b.done = true; finish(e, b, false); } },
  });
}
export function pickTarget(e: Ent, b: BossState, kit: Kit): Ent | null {
  let best: Ent | null = null, bd = 1e9;
  for (let i = 0; i < G.players.length; i++) {
    const p = G.players[i] as Ent;
    if (p.dead || p.remove || !p.player || p.player.downed) continue;
    if (kit.canTarget && !kit.canTarget(e, b, p)) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
export function findBoss(bossId: string): Ent | null {
  for (let i = 0; i < LIST.length; i++) { const e = LIST[i]; if (e.boss!.id === bossId && !e.remove && !e.dead && e.boss!.area === G.area.id) return e; }
  return null;
}
export function activeBoss(): Ent | null {
  for (let i = 0; i < LIST.length; i++) { const b = LIST[i].boss!; if (b.started && !b.done && !LIST[i].remove && b.area === G.area.id) return LIST[i]; }
  return null;
}
export function startBoss(boss: string | Entity, opts?: { banner?: boolean }): boolean {
  const e = (typeof boss === 'string' ? findBoss(boss.replace(/^boss[_:]/, '')) : boss) as Ent | null;
  const b = e ? e.boss : undefined;
  if (!e || !b || b.started || b.done || e.dead) return false;
  const kit = KITS[b.id];
  b.dormant = false; e.hidden = false; e.iframes = 0;
  b.started = true; b.t = 0; b.introT = 1.7; b.phase = 1; b.gates = 0;
  b.lit0 = {};
  for (const p of braziers(kit.braziers)) b.lit0[p.tag] = isLit(p);
  if (!opts || opts.banner !== false) G.ui.banner(b.name, kit.epithet, { kind: 'boss' });
  G.audio.play('boss_roar', { x: e.x, y: e.y });
  G.audio.music(kit.music || 'boss');
  G.fx.shake(0.4); G.fx.burst(e.team === 2 ? 'gloam' : 'dust', e.x, e.y, 0.8, 18, { speed: 3.5, up: 2 });
  setAnim(e, kit.introAnim || kit.phaseAnim || 'windup'); e.animFrame = 0;
  if (G.world && G.world.setSpawningEnabled) G.world.setSpawningEnabled(false);
  if (kit.onStart) kit.onStart(e, b);
  G.events.emit('bossStart', { bossId: b.id, def: 'boss_' + b.id });
  return true;
}
function restoreMusic(): void {
  const a = G.area;
  G.audio.music(((a && a.music) || (a && a.outdoor ? 'explore' : 'dungeon')) as MusicState);
  if (G.world && G.world.setSpawningEnabled) G.world.setSpawningEnabled(true);
}
function finish(e: Ent, b: BossState, yielded: boolean): void {
  const kit = KITS[b.id];
  clearHazards(e); b.sp = null; e.hidden = false;
  for (let i = 0; i < b.adds.length; i++) {
    const a = entityById(b.adds[i]);
    if (a && !a.dead) { a.remove = true; G.fx.burst('smoke', a.x, a.y, 0.6, 8, { speed: 1, up: 1.4 }); }
  }
  b.adds.length = 0;
  G.ui.bossBar(null);
  restoreMusic();
  G.fx.shake(0.9); G.fx.screenFlash(0xfff0c8, 0.45, 0.9);
  SIMSTATE.slowT = Math.max(SIMSTATE.slowT, 0.45);                       // the killing blow hangs in the air
  for (let k = 0; k < 3; k++) G.fx.telegraph('ring', e.x, e.y, { r: 2.2 + k * 2.4, r2: 1.6 + k * 2.4, color: 0xfff0c8 }, 0.5 + k * 0.25);
  G.fx.floatText(yielded ? 'YIELDED' : 'SNUFFED', e.x, e.y, 2.4, 0xfff0c8, { big: true, life: 1.8 });
  G.fx.burst('wax', e.x, e.y, 1, 30, { speed: 4, up: 3 }); G.fx.burst('light', e.x, e.y, 1, 16, { speed: 2.5 });
  if (!yielded) G.fx.burst('smoke', e.x, e.y, 1, 20, { speed: 1.2, up: 1.6, life: 1.6 });
  spawnWax(e.x, e.y, Math.round((b.warden ? 60 : 40) * b.dmgMul));
  if (!b.warden) G.setFlag('boss:' + b.id, yielded ? (kit.yieldFlag || 'yielded') : 'dead');
  const payload = { bossId: b.id, def: 'boss_' + b.id, yielded, warden: b.warden, entity: e as Entity };
  G.events.emit('bossDead', payload);
}
function yieldBoss(e: Ent, b: BossState, kit: Kit): void {
  const m = e.mob!;
  if (b.warden) {
    b.done = true; e.hp = 0;
    const info: DamageInfo = { amount: 1, type: 'true', src: null, x: e.x, y: e.y, dirX: 0, dirY: 0, killed: true };
    mobDie(e, null, info); G.events.emit('kill', { target: e, by: null });
    finish(e, b, false);
    return;
  }
  b.done = true; m.atk = null; m.engaging = false; m.moveX = m.moveY = 0; e.vx = e.vy = e.kx = e.ky = 0;
  e.team = TEAM_NEUTRAL; e.statuses.length = 0; e.stagger = 0; e.tint = 0xffffff; e.hp = 1;
  setAnim(e, kit.yieldAnim || 'stagger'); e.animFrame = 1; e.freeze = 1e9;      // holds the pose; the story takes it from here
  finish(e, b, true);
}
export function resetBosses(): void {
  HAZ.length = 0;
  for (let i = 0; i < RESETTERS.length; i++) RESETTERS[i]();
  for (let i = 0; i < LIST.length; i++) {
    const e = LIST[i], b = e.boss!, m = e.mob!;
    if (!b.started || b.done || e.dead || e.remove) continue;
    b.started = false; b.phase = 1; b.gates = 0; b.t = 0; b.introT = 0; b.v = {}; b.shroud = false;
    dropSpecial(e, b);
    m.def.weak = b.baseWeak; m.atk = null; m.engaging = false; m.targetId = 0; m.moveX = m.moveY = 0;
    for (let k = 0; k < m.cd.length; k++) m.cd[k] = 0;
    e.hp = e.maxHp; e.poise = e.maxPoise; e.stagger = 0; e.statuses.length = 0; e.tint = 0xffffff;
    e.x = m.homeX; e.y = m.homeY; e.vx = e.vy = e.kx = e.ky = 0;
    for (let k = 0; k < b.adds.length; k++) { const a = entityById(b.adds[k]); if (a) a.remove = true; }
    b.adds.length = 0;
    for (const p of braziers(KITS[b.id].braziers)) if (p.tag in b.lit0 && isLit(p) !== b.lit0[p.tag]) setLit(p, b.lit0[p.tag], null, false);
  }
  G.ui.bossBar(null);
}
export function makeWarden(e: Entity, depth = 4): void {
  const b = e.boss, m = e.mob;
  if (!b || !m) return;
  const tier = Math.max(1, Math.round(depth / 4));
  const hpMul = 0.7 + 0.2 * tier, dm = 1 + 0.12 * (tier - 1);
  b.warden = true; b.dmgMul = dm; b.name = 'Warden: ' + KITS[b.id].name;
  m.def = { ...m.def, attacks: m.def.attacks.map(a => ({ ...a, damage: a.damage * dm })) };
  e.maxHp = Math.round(e.maxHp * hpMul); e.hp = e.maxHp; e.tint = 0xc8b8ff;
}
export function spawnBoss(bossId: string, x?: number, y?: number, opts?: { dormant?: boolean; warden?: boolean; depth?: number; id?: string; force?: boolean }): Ent | null {
  const id = bossId.replace(/^boss[_:]/, '');
  if (!KITS[id] || !mobDef('boss_' + id)) return null;
  if (G.flags['boss:' + id] && !(opts && (opts.warden || opts.force))) return null;
  if (x === undefined || y === undefined) {
    const ref = G.world && G.world.object ? (G.world.object('boss_' + id) || G.world.object('boss:' + id)) : null;
    const p0 = G.players[0];
    x = ref ? ref.obj.x : p0 ? p0.x + 4 : 0; y = ref ? ref.obj.y : p0 ? p0.y : 0;
  }
  const e = spawnMob('boss_' + id, x, y);
  if (!e || !e.boss) return null;
  e.tag = (opts && opts.id) || 'boss_' + id;
  if (opts && opts.warden) makeWarden(e, opts.depth);
  if (opts && opts.dormant) setDormant(e, true);
  return e;
}
export function setDormant(e: Entity, on: boolean): void {
  const b = e.boss; if (!b || b.started || b.done) return;
  b.dormant = on; e.hidden = on; (e as Ent).iframes = on ? 1 : 0;
}

// ------------------------------------------------------------------ per-step tick (runs after every sim step)
let barT = 0, wakeT = 0;
export function bossTick(dt: number): void {
  if (!G.area) return;
  tickHazards(dt);
  for (let i = 0; i < TICKERS.length; i++) TICKERS[i](dt);
  barT -= dt; wakeT -= dt;
  const wake = wakeT <= 0; if (wake) wakeT = 0.25;
  for (let i = LIST.length - 1; i >= 0; i--) {
    const e = LIST[i], b = e.boss!, m = e.mob!;
    if (e.remove) { LIST.splice(i, 1); continue; }
    if (b.done || e.dead || b.area !== G.area.id) continue;
    const kit = KITS[b.id];
    if (b.dormant) { e.hidden = true; e.iframes = 0.2; e.freeze = Math.max(e.freeze, 2 * SIM_DT); continue; }
    if (!b.started) {
      if (wake && G.sim.started && !(e as unknown as { passive?: boolean }).passive) {   // a passive boss (the hart before you choose) never opens the fight itself
        const t = pickTarget(e, b, kit);
        if (t && Math.hypot(t.x - e.x, t.y - e.y) <= (kit.wake || 8) && G.sim.los(e.x, e.y, t.x, t.y)) startBoss(e);
      }
      continue;
    }
    b.t += dt;
    if (b.introT > 0) {
      b.introT -= dt; e.freeze = Math.max(e.freeze, 2 * SIM_DT);
      setAnim(e, kit.introAnim || kit.phaseAnim || 'windup'); tickAnim(e, dt);
      // skippable: swing or dodge and the fight is on
      if (b.introT < 1.3) for (let k = 0; k < G.players.length; k++) { const c = (G.players[k] as Ent).ctl; if (c && (c.state === 'attack' || c.state === 'dodge')) b.introT = 0; }
      e.iframes = b.introT > 0 ? 0.1 : 0;
      if (b.introT <= 0) m.gcd = Math.max(m.gcd, 0.6);
      continue;
    }
    // ---- scripted state
    const sp = b.sp;
    if (sp) {
      if (e.stagger > 0) dropSpecial(e, b);
      else {
        sp.t += dt; e.freeze = Math.max(e.freeze, 2 * SIM_DT);
        setAnim(e, sp.anim); tickAnim(e, dt);
        if (sp.iframes) e.iframes = 0.1;
        if (sp.vx || sp.vy) {
          const nx = e.x + (sp.vx || 0) * dt, ny = e.y + (sp.vy || 0) * dt;
          if (walkable(nx, ny, e.radius)) { e.x = nx; e.y = ny; }
        }
        if (sp.step) sp.step(e, b, sp, dt);
        if (b.sp === sp && sp.t >= sp.dur) { b.sp = null; if (sp.iframes) e.iframes = 0; if (sp.end) sp.end(e, b); }
      }
    }
    // ---- phase 2 beat: brief invulnerable pose, shake, roar
    if (b.phase === 1 && e.hp <= kit.p2 * e.maxHp && !(b.sp && b.sp.iframes)) {
      b.phase = 2; e.hidden = false;
      special(e, b, { kind: 'phase', dur: 1.2, anim: kit.phaseAnim || 'windup', iframes: true, end: (e2, b2) => { e2.mob!.gcd = 0.5; if (kit.onPhase) kit.onPhase(e2, b2); } });
      e.stagger = 0; e.poise = e.maxPoise; clearHazards(e);
      G.fx.shake(0.6); G.fx.screenFlash(0x5a4c8a, 0.25, 0.5); G.audio.play('boss_roar', { x: e.x, y: e.y, pitch: 0.85 });
      G.fx.burst(e.team === 2 ? 'gloam' : 'dust', e.x, e.y, 1, 24, { speed: 4, up: 2 });
      G.events.emit('bossPhase', { bossId: b.id, phase: 2, entity: e });
    }
    if (kit.yieldAt !== undefined && e.hp <= Math.max(1.01, kit.yieldAt * e.maxHp)) { yieldBoss(e, b, kit); continue; }
    // ---- shroud: only light makes it fully hurtable
    if (wake && kit.shrouded) {
      const all = braziers(kit.braziers), lit = all.filter(isLit);
      const sh = all.length > 0 && kit.shrouded(e, b, lit, all);
      if (sh !== b.shroud) {
        b.shroud = sh; m.def.weak = sh ? SHROUD : b.baseWeak; e.tint = sh ? 0x7a6aa8 : (b.warden ? 0xc8b8ff : 0xffffff);
        G.fx.burst(sh ? 'gloam' : 'light', e.x, e.y, 1, 14, { speed: 2.5, up: 1.5 });
        if (!sh) G.audio.play('shine', { x: e.x, y: e.y });
      }
    }
    if (wake && b.shroud) {
      b.v.beck = (b.v.beck || 0) + 1;
      if (b.v.beck % 4 === 0) for (const p of braziers(kit.braziers)) if (!isLit(p)) {
        G.fx.telegraph('ring', p.x, p.y, { r: 1.5, r2: 1.15, color: 0xfff2c0 }, 0.9);
        G.fx.burst('spark', p.x, p.y, 1, 5, { speed: 1.2, up: 2.4, color: 0xffd98a });
        if (b.v.beck % 12 === 0) G.fx.floatText('Kindle', p.x, p.y, 1.8, 0xffd98a, { life: 1.4 });
      }
    }
    if (kit.tick) kit.tick(e, b, dt);
    if (barT <= 0) G.ui.bossBar({ name: b.name, hp: Math.max(0, e.hp), maxHp: e.maxHp, sub: b.shroud ? (kit.shroudHint || 'Shrouded in Gloam: light a brazier') : e.stagger > 0 ? 'Staggered' : b.phase === 2 ? kit.epithet : '' });
  }
  if (barT <= 0) barT = 0.1;
}
