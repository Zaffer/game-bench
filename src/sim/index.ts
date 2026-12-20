// The sim: createSim() — fixed-step loop, areas, spawning, new game / continue, save sections.
// Public helpers other modules may import directly:
//   ./defs      register*/lookups (also G.defs)          ./mob       registerBrain, mobAttack, mobReady, mobTarget, acquireTarget
//   ./interact  registerInteraction, setLit, spawnProp   ./combat    applyDamage, applyStatus, explode, spawnProjectile
//   ./player    equipWeapon, setArt, addFlame            ./env       igniteTile, setTod, isNight
//   ./world     makeArea, addDeco, setTile, adoptArea    ./index     setWorldBuilder
declare const __DEV__: boolean;
import { G, makeRng } from '../core/game';
import { SIM_DT, emptyFrame, type Sim, type Entity, type DamageInfo, type Area } from '../core/types';
import { TILES, TILE_ID } from '../content/tiles';
import type { Ent } from './types';
import { S } from './state';
import { attachDefs, mobDef } from './defs';
import './content';
import './arts';
import {
  W, makeArea, adoptArea, setTile, addDeco, makeEntity, addEntity, entityById, sweep, isChar, rebuildHash, query, resolveTiles,
  walkable, los, separate, BLOCK_ALL, BLOCK_LOW, BLOCK_TRUNK,
} from './world';
import { applyDamage, updateStatuses, updateProjectile } from './combat';
import { updatePlayer, equipWeapon, setArt, setLantern } from './player';
import { spawnMob, updateMob } from './mob';
import { addPlayer, removePlayer, updateTether, updateParty, updatePickup, spawnPickup, spawnLostWax, wakePoint } from './party';
import { spawnProp, updateInteract, restoreProps } from './interact';
import { updateEnv, resetEnv, envAreaChanged, setTod } from './env';

/** Wave-2 content: replace the world built by newGame()/continueGame(). Return the starting area + position. */
export function setWorldBuilder(fn: (() => { area: string; x: number; y: number }) | null): void { S.worldBuilder = fn; }

const EMPTY = emptyFrame();

function fillSimFields(e: Entity): void {
  // an entity somebody else pushed into area.entities as a bare contract literal
  const x = e as Ent;
  x.tag = x.tag || ''; x.kx = x.kx || 0; x.ky = x.ky || 0; x.iframes = x.iframes || 0;
  x.poise = x.poise || 0; x.maxPoise = x.maxPoise || 0; x.poiseT = 0; x.stagger = x.stagger || 0;
  x.statuses = []; x.speedMul = 1; x.mass = x.mass === undefined ? (isChar(e) ? 1 : 0) : x.mass; x.solid = !!x.solid; x.age = 0;
  if (!e.id) e.id = W.nextId++;
  if (!W.byId.has(e.id)) W.byId.set(e.id, x);
}
function spot(a: Area, x: number, y: number, k: number): { x: number; y: number } {
  if (k === 0 && walkable(x, y, 0.3, a)) return { x, y };
  for (let ring = 1; ring < 7; ring++) for (let j = 0; j < 8; j++) {
    const ang = ((j + k * 3) / 8) * Math.PI * 2 + ring * 0.4, d = 0.5 + ring * 0.5;
    const px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d;
    if (walkable(px, py, 0.3, a)) return { x: px, y: py };
  }
  return { x, y };
}

// ------------------------------------------------------------------ the sandbox (used until the world runtime exists)
function buildSandbox(): { area: string; x: number; y: number } {
  const T = TILE_ID, N = 72;
  const a = makeArea('sandbox', 'The Proving Green', N, N, true, T.grass);
  const r = makeRng(0x5a4d);
  const rect = (x0: number, y0: number, x1: number, y1: number, t: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setTile(a, x, y, t); };
  a.elev.fill(180);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (r.chance(0.12)) setTile(a, x, y, T.meadow);
    // the south-west corner sinks into a marsh hollow: the Gloam pools there first
    const d = Math.hypot(x - 12, y - 58);
    if (d < 22) a.elev[y * N + x] = Math.round(24 + 156 * Math.min(1, Math.max(0, (d - 9) / 13)));
    if (d < 15) setTile(a, x, y, d < 4.2 ? T.water : d < 6.5 ? T.shallows : d < 12 || r.chance(0.5) ? T.marsh : T.mud);
  }
  rect(6, 6, 26, 26, T.litter);                       // pinewood, north-west
  rect(46, 6, 66, 24, T.moor);                        // heather moor, north-east
  rect(6, 36, 66, 37, T.path); rect(36, 8, 37, 31, T.path);
  rect(31, 31, 42, 42, T.cobble);                     // the green's paved heart
  rect(48, 44, 56, 50, T.planks);
  const keep: [number, number, number][] = [[36.5, 36.5, 6.5], [52, 36, 4], [37, 15, 4], [30.5, 46.5, 3]];
  const free = (x: number, y: number): boolean => {
    const g = a.ground[y * N + x];
    if (g === T.path || g === T.cobble || g === T.water || g === T.planks || a.flags[y * N + x] & 1) return false;
    for (const k of keep) if (Math.hypot(x + 0.5 - k[0], y + 0.5 - k[1]) < k[2]) return false;
    return true;
  };
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    if (!free(x, y)) continue;
    const g = a.ground[y * N + x], cx = x + 0.5, cy = y + 0.5, v = r.next();
    if (g === T.litter) {
      if (v < 0.1) addDeco(a, { frame: r.chance(0.7) ? 'prop/pine_a' : 'prop/oak_a', x: cx, y: cy, sway: true, fadeWhenBehind: true, flipX: r.chance(0.5) }, BLOCK_TRUNK);
      else if (v < 0.14) addDeco(a, { frame: 'prop/bush_a', x: cx, y: cy, sway: true }, BLOCK_LOW);
    } else if (g === T.moor) {
      if (v < 0.05) addDeco(a, { frame: 'prop/rock_a', x: cx, y: cy, flipX: r.chance(0.5) }, BLOCK_LOW);
      else if (v < 0.12) addDeco(a, { frame: 'prop/tallgrass_a', x: cx, y: cy, sway: true });
    } else if (g === T.marsh || g === T.mud || g === T.shallows) {
      if (v < 0.12) addDeco(a, { frame: 'prop/tallgrass_a', x: cx, y: cy, sway: true });
    } else {
      if (v < 0.018) addDeco(a, { frame: 'prop/oak_a', x: cx, y: cy, sway: true, fadeWhenBehind: true, flipX: r.chance(0.5) }, BLOCK_TRUNK);
      else if (v < 0.03) addDeco(a, { frame: 'prop/bush_a', x: cx, y: cy, sway: true }, BLOCK_LOW);
      else if (v < 0.04) addDeco(a, { frame: 'prop/rock_a', x: cx, y: cy }, BLOCK_LOW);
      else if (v < 0.1) addDeco(a, { frame: 'prop/tallgrass_a', x: cx, y: cy, sway: true });
    }
  }
  addDeco(a, { frame: 'prop/house_a', x: 30.5, y: 46.5, fw: 3, fh: 3, fadeWhenBehind: true }, BLOCK_ALL);
  for (let x = 45; x <= 50; x++) addDeco(a, { frame: 'prop/stonewall_x', x: x + 0.5, y: 30.5 }, BLOCK_ALL);
  for (let x = 45; x <= 50; x++) addDeco(a, { frame: 'prop/stonewall_x', x: x + 0.5, y: 42.5 }, BLOCK_ALL);
  a.tilesVersion++;
  const prev = G.area; G.area = a;
  spawnProp('waylamp', 34.5, 38.5, { id: 'sandbox:waylamp', name: 'The Proving Green' });
  spawnProp('lamp_post', 31.5, 31.5, { lit: true }); spawnProp('lamp_post', 42.5, 42.5); spawnProp('lamp_post', 27.5, 35.5);
  spawnProp('brazier', 20.5, 52.5);
  spawnProp('chest', 39.5, 40.5, { wax: 15 });
  spawnMob('dummy', 33.5, 32.5, { facing: Math.PI / 4 }); spawnMob('dummy', 36.5, 32); spawnMob('dummy', 39.5, 32.5);
  for (let i = 0; i < 4; i++) spawnMob('dimling', 51.5 + (i % 2) * 1.6, 35.5 + (i >> 1) * 1.8);
  for (let i = 0; i < 3; i++) spawnMob('thornwolf', 35.5 + i * 1.7, 14.5 + (i & 1));
  G.area = prev;
  return { area: 'sandbox', x: 36.5, y: 36.5 };
}

// ------------------------------------------------------------------ createSim
interface SimSave {
  v: number; area: string; tod: number; day: number; start: { area: string; x: number; y: number };
  lostWax: typeof S.lostWax;
  p: { x: number; y: number; hp: number; maxHp: number; wax: number; flask: number; maxFlask: number; flame: number; maxFlame: number; maxStamina: number;
    weapon: string; arts: (string | null)[]; kindled: number; lanternOn: boolean; atkMul: number; defMul: number } | null;
}

export function createSim(): Sim {
  let pending: SimSave | null = null;

  function resetAll(): void {
    sim.started = false;
    for (const k in G.flags) delete G.flags[k];
    G.players.length = 0;
    for (const k in G.areas) delete G.areas[k];
    G.area = null as unknown as Area;
    W.byId.clear();
    S.timeScale = 1; S.slowT = 0; S.wipeT = 0; S.lostWax = null; S.day = 1; S.cx = S.cy = 0; S.tetherN = 0;
    G.time.now = 0; G.time.step = 0;
    G.env.tod = 0.64; G.env.weather = 'clear';   // late afternoon: dusk falls on the road, night as you reach the village
    resetEnv();
    if (G.fx && G.fx.clear) G.fx.clear();
  }
  function buildWorld(): { area: string; x: number; y: number } {
    let at: { area: string; x: number; y: number } | null = null;
    if (S.worldBuilder) at = S.worldBuilder();
    else if (G.world && typeof G.world.load === 'function') {
      G.world.load();
      const b = G.world.build('vale');
      if (b) { if (!G.areas[b.area.id]) adoptArea(b.area); at = { area: b.area.id, x: b.entry.x, y: b.entry.y }; }
      else { const id = Object.keys(G.areas)[0]; if (id) at = { area: id, x: G.areas[id].w / 2, y: G.areas[id].h / 2 }; }
    }
    if (!at || !G.areas[at.area]) at = buildSandbox();
    for (const id in G.areas) adoptArea(G.areas[id]);
    return at;
  }
  function begin(at: { area: string; x: number; y: number }): Ent {
    S.start = { area: at.area, x: at.x, y: at.y };
    G.area = G.areas[at.area];
    return addPlayer(0);
  }

  function setArea(id: string, x?: number, y?: number): void {
    const to = G.areas[id];
    if (!to) { console.warn('[gloamwick] setArea: unknown area', id); return; }
    adoptArea(to);
    const from = G.area as Area | null;
    if (from && from !== to) {
      // the party (and its pets) walk out; stray shots are forgotten
      const es = from.entities; let w = 0;
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        if (e.kind === 'proj' || e.remove) { W.byId.delete(e.id); continue; }
        if (e.kind === 'player' || e.kind === 'pet') { to.entities.push(e); continue; }
        es[w++] = e;
      }
      es.length = w;
    }
    G.area = to;
    for (let i = 0; i < G.players.length; i++) if (to.entities.indexOf(G.players[i]) < 0) to.entities.push(G.players[i]);
    const px = x === undefined ? to.w / 2 : x, py = y === undefined ? to.h / 2 : y;
    for (let i = 0; i < G.players.length; i++) {
      const e = G.players[i] as Ent, s = spot(to, px, py, i);
      e.x = s.x; e.y = s.y; e.vx = e.vy = e.kx = e.ky = 0;
      if (e.ctl) { e.ctl.holdT = 0; e.ctl.buf = 0; }
    }
    for (let i = 0; i < to.entities.length; i++) { const e = to.entities[i]; if (e.kind === 'pet') { e.x = px + 0.6; e.y = py - 0.4; e.vx = e.vy = 0; } }
    rebuildHash(to);
    envAreaChanged();
    if (G.renderer) G.renderer.setArea(to);
    if (G.view) G.view.snap();
    if (from !== to) G.events.emit('areaChange', { from: from ? from.id : '', to: id });
  }

  function spawn(def: string, x: number, y: number, opts?: Record<string, unknown>): Entity {
    // opts.area = spawn into another loaded area (world runtime populating areas up front)
    const prev = G.area, tgt = opts && typeof opts.area === 'string' ? G.areas[opts.area] : null;
    if (tgt) G.area = tgt;
    try {
      if (mobDef(def)) { const e = spawnMob(def, x, y, opts)!; if (opts && typeof opts.id === 'string') e.tag = opts.id; return e; }
      if (def === 'wax' || def === 'pickup') {
        const n = opts && typeof opts.count === 'number' ? opts.count : opts && typeof opts.n === 'number' ? opts.n : 1;
        const e = spawnPickup(def === 'wax' ? 'wax' : String((opts && opts.item) || 'wax'), n, x, y);
        if (opts && opts.still) { e.vx = e.vy = e.vz = 0; e.z = 0; }
        return e;
      }
      if (def === 'entity') { const e = makeEntity('prop', String((opts && opts.def) || 'entity'), x, y); return addEntity(Object.assign(e, opts || {}) as Ent); }
      return spawnProp(def, x, y, opts);
    } finally { if (tgt) G.area = prev; }
  }

  function step(): void {
    const a = G.area;
    if (!sim.started || !a) return;
    const diff = G.settings.difficulty;
    S.dmgTaken = diff === 'gentle' ? 0.55 : diff === 'grim' ? 1.35 : 1;
    S.mobSpeed = diff === 'grim' ? 1.12 : 1; S.mobTele = diff === 'grim' ? 0.88 : diff === 'gentle' ? 1.15 : 1;
    // the perfect-dodge beat slows the WORLD, never the player who earned it
    if (S.slowT > 0) { S.slowT -= SIM_DT; S.timeScale = 0.3; } else S.timeScale = 1;
    const dt = SIM_DT * S.timeScale;
    G.time.step++; G.time.now += dt;

    const ps = G.players;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i].player!;
      ps[i].ctl!.input = p.local && p.inputSlot >= 0 ? G.input.frame(p.inputSlot) : p.remoteFrame || EMPTY;
    }
    rebuildHash(a);
    updateTether();

    const es = a.entities as Ent[], n = es.length;
    for (let i = 0; i < n; i++) {
      const e = es[i];
      if (!e || e.remove) continue;
      if (e.statuses === undefined) fillSimFields(e);
      switch (e.kind) {
        case 'player': updateStatuses(e, dt); updatePlayer(e, dt); break;
        case 'mob': if (e.mob) { if (!e.dead) updateStatuses(e, dt); updateMob(e, dt); } break;
        case 'proj': if (e.proj) updateProjectile(e, dt); break;
        case 'pickup': if (e.pickup) updatePickup(e, dt); break;
        default:
          if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 9);
          if (e.shake > 0) e.shake = Math.max(0, e.shake - dt * 30);
          if (e.freeze > 0) e.freeze -= SIM_DT;
          if (e.statuses.length) updateStatuses(e, dt);
      }
      if (G.area !== a) break;      // something travelled mid-step
    }
    if (G.area === a) {
      separate(a);
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        if (!e || e.remove || e.mass <= 0 || !isChar(e)) continue;
        resolveTiles(e, a, !!(e.mob && e.mob.def.flags && e.mob.def.flags.flying));
      }
    }
    updateParty(dt);
    updateInteract(dt);
    updateEnv();
    for (let i = 0; i < ps.length; i++) { const p = ps[i].player!; if (p.local && p.inputSlot >= 0) G.input.consume(p.inputSlot); }
    sweep(a);
    if (G.area !== a) sweep(G.area);
  }

  const sim: Sim = {
    started: false,
    init(): void {
      G.tiles = TILES;
      attachDefs();
      if (G.save) {
        G.save.register('flags', {
          serialize: () => ({ ...G.flags }),
          deserialize: (d) => { for (const k in G.flags) delete G.flags[k]; if (d && typeof d === 'object') Object.assign(G.flags, d); },
          reset: () => { for (const k in G.flags) delete G.flags[k]; },
        });
        G.save.register('sim', {
          serialize: (): SimSave => {
            const e = G.players[0] as Ent | undefined, p = e && e.player, c = e && e.ctl;
            return {
              v: 1, area: G.area ? G.area.id : '', tod: G.env.tod, day: S.day, start: S.start, lostWax: S.lostWax,
              p: e && p && c ? {
                x: e.x, y: e.y, hp: p.downed ? e.maxHp : e.hp, maxHp: e.maxHp, wax: p.wax, flask: p.flask, maxFlask: p.maxFlask, flame: p.flame, maxFlame: p.maxFlame,
                maxStamina: p.maxStamina, weapon: p.weapon, arts: p.arts.map(s => (s ? s.id : null)), kindled: p.kindled, lanternOn: p.lanternOn, atkMul: c.atkMul, defMul: c.defMul,
              } : null,
            };
          },
          deserialize: (d) => { pending = d && typeof d === 'object' ? (d as SimSave) : null; },
          reset: () => { pending = null; },
        });
      }
      if (G.input) G.input.onJoinRequest = (slot) => { if (sim.started && !G.ui.blocking) addPlayer(slot); };
      if (__DEV__ && G.dev && typeof window !== 'undefined') {
        (window as unknown as Record<string, unknown>).__dbg = {
          G, spawn,
          tp: (x: number, y: number, area?: string) => setArea(area || G.area.id, x, y),
          setTod,
          god: (on = true) => { for (const e of G.players) e.ctl!.defMul = on ? 0 : 1; },
          equip: (id: string) => equipWeapon(G.players[0] as Ent, id),
        };
      }
    },
    newGame(): void {
      resetAll();
      G.events.emit('newGame', {});
      const at = buildWorld();
      begin(at);
      sim.started = true;
      setArea(at.area, at.x, at.y);
      G.events.emit('areaChange', { from: '', to: at.area });
    },
    continueGame(): boolean {
      if (!G.save || !G.save.hasSave()) return false;
      resetAll();
      pending = null;
      const at = buildWorld();
      const e = begin(at);
      if (!G.save.load() || !pending) { resetAll(); return false; }
      const d = pending as SimSave; pending = null;
      G.env.tod = typeof d.tod === 'number' ? d.tod : 0.34; S.day = d.day || 1; S.lostWax = d.lostWax || null;
      const q = d.p, p = e.player!, c = e.ctl!;
      if (q) {
        e.maxHp = q.maxHp || 100; e.hp = Math.max(1, Math.min(e.maxHp, q.hp || e.maxHp));
        p.wax = q.wax || 0; p.maxFlask = q.maxFlask || 3; p.flask = Math.min(p.maxFlask, q.flask ?? p.maxFlask);
        p.maxFlame = q.maxFlame || 5; p.flame = Math.min(p.maxFlame, q.flame || 0); p.maxStamina = q.maxStamina || 100; p.stamina = p.maxStamina;
        p.kindled = q.kindled || 0; c.atkMul = q.atkMul || 1; c.defMul = q.defMul || 1;
        if (q.weapon) equipWeapon(e, q.weapon);
        if (Array.isArray(q.arts)) for (let i = 0; i < 3; i++) setArt(e, i, q.arts[i] || null);
        if (q.lanternOn === false) setLantern(e, false);
      }
      restoreProps();
      let area = d.area, x = q ? q.x : at.x, y = q ? q.y : at.y;
      if (!G.areas[area] || !walkable(x, y, 0.3, G.areas[area])) { const w = wakePoint(); area = w.area; x = w.x; y = w.y; }
      if (!G.areas[area]) { area = at.area; x = at.x; y = at.y; }
      sim.started = true;
      const first = G.area;
      setArea(area, x, y);
      if (first === G.area) G.events.emit('areaChange', { from: '', to: area });
      spawnLostWax();
      return true;
    },
    step,
    spawn,
    addPlayer: (inputSlot: number): Entity => addPlayer(inputSlot),
    removePlayer,
    damage(target: Entity, info: DamageInfo): void { if (target.statuses === undefined) fillSimFields(target); applyDamage(target as Ent, info); },
    setArea,
    query,
    los: (x0, y0, x1, y1) => los(x0, y0, x1, y1),
    walkable: (x, y, r) => walkable(x, y, r === undefined ? 0.3 : r),
    entityById,
  };
  return sim;
}
