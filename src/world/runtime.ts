// World runtime: turns AreaBuilds (vale, chapel, beacon, undertow floors) into live Areas + entities and implements WorldApi (G.world).
// Owns: object instantiation, doors/travel, gates/levers, triggers, spawn zones, NPC posts, regions (banner/music), waylamps
// (rest / fast travel / waiting), the explored bitmap and the 'world' save section. It runs no dialogue and no story logic:
// everything a player uses emits `objectUse`, every trigger volume emits `trigger`.
declare const __DEV__: boolean;
import { G } from '../core/game';
import { SIM_DT, SOLID_MOVE, SOLID_SIGHT, SOLID_SHOT, type Area, type Entity, type MusicState } from '../core/types';
import type { AreaBuild, AreaObject, Poi, SpawnZone } from './types';
import type { WorldApi, WorldObjectRef } from './api';
import { buildVale } from './vale';
import { DUNGEON_BUILDERS, buildUndertowFloor } from './dungeons/index';
import type { Ent } from '../sim/types';
import { makeEntity, addEntity, adoptArea, walkable, pickFrame, setAnim, tickAnim } from '../sim/world';
import { registerInteraction, setLit as simSetLit, restAt } from '../sim/interact';
import { setTod, isNight, igniteTile } from '../sim/env';
import { explode } from '../sim/combat';
import { spawnWax } from '../sim/party';
import { mobDef } from '../sim/defs';
import { NPC_BY_ID } from '../story/npcs';
import { LORE_BY_ID } from '../story/lore';
import { waylampScreens } from '../ui/waylamp';

/** Everything the runtime offers beyond the integrator's WorldApi: `G.world as WorldRt`. */
export interface WorldRt extends WorldApi {
  /** build undertow floor `depth` from `seed`, replace area 'undertow' and move the party there */
  enterUndertow(depth: number, seed: number): Promise<void>;
  undertow: { depth: number; seed: number } | null;
  /** set by the endgame module: called when the party uses a cleared floor's exit (default: descend one floor) */
  onUndertowExit: ((depth: number) => void) | null;
  /** placed objects, optionally filtered by type and area */
  objects(type?: string, areaId?: string): WorldObjectRef[];
  /** wake passive hand-placed mobs of a group (chapel choir) */
  wakeGroup(group: string): void;
  /** sit at a kindled waylamp of the current area: heal, refill, repopulate zones, save */
  rest(lampId: string, by?: Entity | null): void;
  fastTravel(lampId: string): Promise<void>;
  waitUntil(phase: 'dawn' | 'dusk'): Promise<void>;
  /** let every cleared zone of the current area repopulate now */
  respawnZones(): void;
  /** live hostile mobs in the current area */
  hostilesLeft(): number;
  arrival(areaId: string, name?: string): { x: number; y: number } | null;
}
declare module '../core/types' {
  interface GameEvents {
    /** a buried cache is within 3 tiles of a player (Pip chirps) */
    pipHint: { id: string; x: number; y: number };
  }
}

interface Ref extends WorldObjectRef { id: string; lx: number; ly: number; moved?: boolean; inside?: boolean; t?: number; trail?: Ent[] }
interface ZoneRt { z: SpawnZone; alive: Ent[]; timer: number; populated: boolean; killed: boolean }
interface AreaRt {
  b: AreaBuild; refs: Ref[]; triggers: Ref[]; caches: Ref[]; tracks: Ref[]; npcs: Ref[]; lamps: Ref[]; wardens: Ref[];
  zones: ZoneRt[]; explored: Uint8Array;
}
interface WorldSave {
  v: number; gates: Record<string, boolean>; once: string[]; done: string[]; active: Record<string, boolean>;
  npc: Record<string, [string, number, number]>; ex: Record<string, string>; ut: { depth: number; seed: number } | null;
}

const BLOCK = SOLID_MOVE | SOLID_SIGHT | SOLID_SHOT;
const LAMPS = ['waylamp', 'lamp_post', 'brazier', 'campfire', 'candles'];
const MUSIC = ['village', 'explore', 'night', 'dungeon', 'calm', 'finale'];
const AMBS = ['none', 'marsh', 'forest', 'village', 'quarry', 'cave', 'wind', 'rain', 'night'];
/** type -> [prompt, frame candidates, solid, range] for plain "use me" objects (behaviour lives in other modules via objectUse) */
const USE: Record<string, [string, string[], boolean, number]> = {
  lever: ['Pull', ['prop/lever', 'prop/dock_post'], true, 1.5],
  lore: ['Read', ['prop/lore_stone', 'prop/gravestone_b'], true, 1.5],
  sign: ['Read', ['prop/signpost'], true, 1.5],
  shrine_moth: ['Kneel', ['prop/shrine_moth', 'prop/statue_keeper'], true, 1.7],
  fishing_spot: ['Fish', ['prop/fishing_spot', 'prop/dock_post'], false, 1.8],
  bell: ['Ring', ['prop/bell_post'], true, 1.6],
  card_table: ['Play cards', ['prop/card_table', 'prop/table'], true, 1.6],
  bed: ['Sleep', ['prop/bed', 'prop/bench'], true, 1.5],
  noticeboard: ['Read', ['prop/noticeboard'], true, 1.6],
  cooking_pot: ['Cook', ['prop/cooking_pot', 'prop/campfire_unlit'], true, 1.5],
  kiln: ['Kiln', [], false, 2.6],
  door: ['Enter', ['prop/door'], false, 1.7],
};

const areas: Record<string, AreaRt> = {};
const byId = new Map<string, Ref>();
const alias = new Map<string, Ref>();
const byEnt = new Map<number, Ref>();
const npcById = new Map<string, Ref>();
let gates: Record<string, boolean> = {};
const once = new Set<string>();
const done = new Set<string>();
let active: Record<string, boolean> = {};
let npcPos: Record<string, [string, number, number]> = {};
let spawning = true, travelling = false, bossOn = false;
let curRegion = '', lastMusic = '', lastAmb = '', bannerArea = '';
const regionSeen: Record<string, number> = {};
const QBUF: Entity[] = [];

function ev(): { emit(t: string, p: unknown): void } { return G.events as unknown as { emit(t: string, p: unknown): void }; }
function rt(): AreaRt | null { return G.area ? areas[G.area.id] || null : null; }
function str(v: unknown, d = ''): string { return typeof v === 'string' ? v : d; }
function num(v: unknown, d: number): number { return typeof v === 'number' ? v : d; }
function spot(a: Area, x: number, y: number): { x: number; y: number } {
  if (walkable(x, y, 0.3, a)) return { x, y };
  for (let ring = 1; ring < 9; ring++) for (let j = 0; j < 8; j++) {
    const ang = (j / 8) * Math.PI * 2 + ring * 0.4, d = 0.5 + ring * 0.6;
    const px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d;
    if (walkable(px, py, 0.3, a)) return { x: px, y: py };
  }
  return { x, y };
}
function nearestPlayer(x: number, y: number): { p: Entity | null; d: number } {
  let p: Entity | null = null, d = 1e9;
  for (let i = 0; i < G.players.length; i++) { const q = G.players[i], dd = Math.hypot(q.x - x, q.y - y); if (dd < d) { d = dd; p = q; } }
  return { p, d };
}

// ------------------------------------------------------------------ instantiation
function prop(area: Area, o: AreaObject, id: string, frames: string[], solid: boolean, prompt: string | null, range = 1.5, hold = 0): Ent {
  const e = makeEntity('prop', o.type, o.x, o.y);
  e.tag = id; e.mass = 0; e.solid = solid; e.radius = solid ? 0.32 : 0.2;
  e.frame = frames.length ? pickFrame(frames) : null;
  if (e.frame && G.atlas && !G.atlas.frames[e.frame]) e.frame = null;
  e.shadow = e.frame && solid ? 0.35 : 0;
  if (prompt !== null) e.interact = { kind: 'wobj', prompt, range, hold, enabled: true, btn: 'Interact', data: {} };
  return addEntity(e, area);
}
function gateCells(area: Area, o: AreaObject): number[] {
  const w = Math.max(1, Math.round(num(o.w, 1))), out: number[] = [];
  const along = o.axis === 'y' ? o.y : o.x, s = Math.floor(along - w / 2 + 0.001);
  for (let k = 0; k < w; k++) {
    const tx = o.axis === 'y' ? Math.floor(o.x) : s + k, ty = o.axis === 'y' ? s + k : Math.floor(o.y);
    if (tx >= 0 && ty >= 0 && tx < area.w && ty < area.h) out.push(ty * area.w + tx);
  }
  return out;
}
function applyGate(r: Ref, open: boolean): void {
  const a = G.areas[r.area]; if (!a) return;
  for (const i of gateCells(a, r.obj)) { if (open) a.flags[i] &= ~BLOCK; else a.flags[i] |= BLOCK; }
  r.obj.open = open;
  if (r.trail) for (const e of r.trail) { e.hidden = open; e.solid = false; }
}
function npcSprite(id: string): string {
  const d = NPC_BY_ID[id];
  let s = d ? d.sprite : '';
  if (s === 'pet_pip') s = 'pip';
  const sets = G.atlas ? G.atlas.anims : null;
  if (!s || (sets && !sets[s])) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; s = 'villager_' + 'abc'[h % 3]; }
  return s;
}
function spawnBoss(r: Ref): Ent | null {
  if (r.entity && !r.entity.remove && !r.entity.dead) return r.entity as Ent;
  const o = r.obj, def = mobDef(str(o.def)) ? str(o.def) : 'boss_' + str(o.bossId);
  if (!mobDef(def)) { console.warn('[gloamwick] world: no boss def', def); return null; }
  const e = G.sim.spawn(def, o.x, o.y, { id: r.id, area: r.area, facing: Math.PI / 4 }) as Ent;
  (e as unknown as Record<string, unknown>).bossId = o.bossId;
  if (o.warden) (e as unknown as Record<string, unknown>).warden = true;
  r.entity = e; byEnt.set(e.id, r);
  return e;
}
function instantiate(areaId: string, b: AreaBuild): AreaRt {
  const a = b.area;
  const ar: AreaRt = { b, refs: [], triggers: [], caches: [], tracks: [], npcs: [], lamps: [], wardens: [], zones: [], explored: new Uint8Array(a.w * a.h) };
  areas[areaId] = ar;
  G.areas[areaId] = a;
  adoptArea(a);
  for (const z of b.spawns) ar.zones.push({ z, alive: [], timer: 0, populated: false, killed: false });
  for (const o of b.objects) {
    const t = o.type;
    const id = o.id || areaId + ':' + t + ':' + Math.floor(o.x) + ',' + Math.floor(o.y);
    const r: Ref = { obj: o, entity: null, area: areaId, id, lx: o.x, ly: o.y };
    ar.refs.push(r);
    if (!byId.has(id)) byId.set(id, r);
    for (const k of ['gateId', 'triggerId', 'markerId', 'lampId'] as const) { const v = o[k]; if (typeof v === 'string' && !alias.has(v)) alias.set(v, r); }
    let e: Ent | null = null;
    if (LAMPS.indexOf(t) >= 0) {
      e = G.sim.spawn(t, o.x, o.y, { id, area: areaId, lit: !!o.lit, name: str(o.name) }) as Ent;
      if (t === 'waylamp' || t === 'lamp_post') ar.lamps.push(r);
    } else if (t === 'chest' || t === 'chest_rare') {
      const opt: Record<string, unknown> = { id, area: areaId };
      if (typeof o.wax === 'number') opt.wax = o.wax;
      if (typeof o.item === 'string') { opt.item = o.item; opt.n = num(o.n, 1); }
      e = G.sim.spawn(t, o.x, o.y, opt) as Ent;
    } else if (t === 'barrel_oil' || t === 'barrel' || t === 'crate') {
      e = G.sim.spawn(t, o.x, o.y, { id, area: areaId, breakable: true, hp: t === 'crate' ? 14 : 8, radius: 0.34, height: 0.8, frame: 'prop/' + t }) as Ent;
    } else if (t === 'cache') {
      e = prop(a, o, id, ['prop/dig_spot', 'mark/footprint_glow'], false, 'Dig', 1.4, 0.6);
      e.hidden = true; e.interact!.enabled = false; e.emissive = true;
      ar.caches.push(r);
    } else if (t === 'gate') {
      r.trail = [];
      const fr = [o.axis === 'y' ? 'prop/gate_y' : 'prop/gate_x', o.axis === 'y' ? 'prop/palisade_y' : 'prop/palisade_x', o.axis === 'y' ? 'prop/fence_y' : 'prop/fence_x'];
      for (const i of gateCells(a, o)) {
        const g = makeEntity('prop', 'gate', (i % a.w) + 0.5, Math.floor(i / a.w) + 0.5);
        g.tag = id; g.mass = 0; g.frame = pickFrame(fr); g.height = 1.6;
        r.trail.push(addEntity(g, a));
      }
      const gid = str(o.gateId, id);
      applyGate(r, gid in gates ? gates[gid] : !!o.open);
    } else if (t === 'npc') {
      const nid = str(o.npcId, id), d = NPC_BY_ID[nid];
      e = makeEntity('npc', nid, o.x, o.y);
      e.tag = id; e.mass = 0; e.solid = true; e.radius = 0.3; e.height = 1.5; e.shadow = 0.36; e.team = 4;
      e.sprite = npcSprite(nid); setAnim(e, 'idle'); e.animFrame = (o.x * 3 + o.y) % 4;
      e.facing = typeof o.facing === 'number' ? o.facing : Math.PI / 4;
      e.interact = { kind: 'wobj', prompt: d && d.speaks === false ? 'Greet' : 'Talk', range: 1.7, hold: 0, enabled: true, btn: 'Interact', data: { name: d ? d.short : '' } };
      addEntity(e, a);
      ar.npcs.push(r); npcById.set(nid, r);
    } else if (t === 'trigger') {
      ar.triggers.push(r);
    } else if (t === 'boss') {
      if (!alias.has(str(o.bossId))) alias.set(str(o.bossId), r);
      if (o.warden) ar.wardens.push(r);
    } else if (t === 'track') {
      r.trail = [];
      const tr = Array.isArray(o.trail) ? (o.trail as [number, number][]) : [];
      const fr = pickFrame([o.kind === 'paw' ? 'track/paw' : o.kind === 'boot' ? 'track/boot' : 'track/hoof', 'track/hoof']);
      for (let i = 0; i < tr.length; i++) {
        const s = makeEntity('fxobj', 'track', tr[i][0], tr[i][1]);
        s.mass = 0; s.frame = fr; s.alpha = 0; s.hidden = true; s.emissive = true; s.tint = 0xbfe8ff;
        r.trail.push(addEntity(s, a));
      }
      ar.tracks.push(r);
    } else if (t === 'mob') {
      const def = str(o.def);
      if (mobDef(def)) {
        e = G.sim.spawn(def, o.x, o.y, { id, area: areaId, facing: typeof o.facing === 'number' ? o.facing : undefined }) as Ent;
        if (o.passive && e.mob) { e.team = 0; e.mob.brainId = '~asleep'; setAnim(e, 'stone'); }
      }
    } else if (t === 'critter') {
      const def = str(o.def);
      if (mobDef(def)) e = G.sim.spawn(def, o.x, o.y, { id, area: areaId }) as Ent;
      else if (def === 'mothling_wild') {
        e = makeEntity('npc', def, o.x, o.y);
        e.tag = id; e.mass = 0; e.sprite = 'pip'; setAnim(e, 'idle'); e.scale = 0.85; e.tint = 0xcfe0ff; e.shadow = 0.15;
        e.light = { radius: 1.6, color: 0xbfd8ff, intensity: 0.5, flicker: 0.2, z: 0.6 };
        addEntity(e, a); ar.npcs.push(r);
      }
    } else if (t === 'pickup') {
      e = G.sim.spawn('pickup', o.x, o.y, { area: areaId, item: str(o.item, 'wax'), n: num(o.n, 1), still: true }) as Ent;
    } else if (USE[t]) {
      const u = USE[t];
      const down = t === 'door' && (o.next || o.undertow === 'mouth'), up = t === 'door' && o.undertow === 'climb';
      e = prop(a, o, id, down ? ['prop/stairs_down', 'prop/door', 'prop/well'] : up ? ['prop/rope', 'prop/door', 'prop/dock_post'] : u[1], u[2] || !!down || !!up, t === 'door' ? str(o.label, 'Enter') : u[0], down || up ? 2 : u[3]);
      if (t === 'door') { e.radius = 0.5; e.height = 1.4; }
      if (down || up) { e.tint = down ? 0xb0a2ff : 0xffd9a0; e.emissive = !!down; e.light = { radius: down ? 4 : 3, color: down ? 0x8f7bff : 0xffc27a, intensity: 1, flicker: 0.3, z: 0.8 }; }
    }
    // barricade_spot, marker, build_site: data only (look them up with G.world.object / objects)
    if (e) { r.entity = e; byEnt.set(e.id, r); }
    if (done.has(id) && e) { e.remove = true; r.entity = null; }
  }
  return ar;
}
function dropArea(areaId: string): void {
  const ar = areas[areaId]; if (!ar) return;
  for (const r of ar.refs) {
    if (byId.get(r.id) === r) byId.delete(r.id);
    if (r.entity) byEnt.delete(r.entity.id);
    for (const [k, v] of alias) if (v === r) alias.delete(k);
    delete G.flags['lit:' + r.id]; delete G.flags['open:' + r.id]; delete G.flags['lamp:' + r.id];
    once.delete(areaId + '/' + str(r.obj.triggerId, r.id)); done.delete(r.id);
  }
  delete areas[areaId];
}

// ------------------------------------------------------------------ interactions
function useObject(p: Ent, t: Ent): void {
  const r = byEnt.get(t.id); if (!r) return;
  const o = r.obj;
  switch (o.type) {
    case 'door': {
      const lock = G.flags['lock:' + r.id];
      if (typeof lock === 'string' && lock) { G.ui.toast(lock, { kind: 'info' }); G.audio.play('ui_error'); return; }
      if (o.undertow) break;   // the Undertow's mouth and its way out: the endgame module answers `objectUse`
      if (o.next) {
        const arz = rt();
        if (o.needsClear && (api.hostilesLeft() > 0 || (arz && arz.zones.some(z => !z.killed && !z.populated && z.timer <= 0 && !zoneBlocked(arz, z.z))))) { G.ui.toast('Something still stirs on this floor.', { kind: 'bad' }); G.audio.play('ui_error'); return; }
        const d = api.undertow ? api.undertow.depth : 0;
        if (api.onUndertowExit) api.onUndertowExit(d); else void api.enterUndertow(d + 1, api.undertow ? api.undertow.seed : 1);
        return;
      }
      const to = str(o.to, r.area);
      const arr = areas[to] && typeof o.arrival === 'string' && areas[to].b.arrivals && areas[to].b.arrivals![o.arrival as string];
      void api.travel(to, arr ? (o.arrival as string) : typeof o.tx === 'number' && typeof o.ty === 'number' ? { x: o.tx, y: o.ty as number } : undefined);
      break;
    }
    case 'lever': {
      const gid = str(o.gateId), g = alias.get(gid) || byId.get(gid);
      api.openGate(gid, !(g && g.obj.open));
      t.flash = 0.6;
      break;
    }
    case 'lore': case 'sign': {
      const st = (G as unknown as { story?: { lore?(id: string): { title: string; text: string } } }).story;
      const tid = str(o.textId);
      let l = o.type === 'sign' ? { title: '', text: str(o.text) } : st && st.lore ? st.lore(tid) : LORE_BY_ID[tid] || null;
      if (!l || !l.text) l = { title: 'Weathered stone', text: 'The words have worn away. Only a lamp, carved small, remains.' };
      G.audio.play('page');
      void G.ui.say([{ speaker: l.title || undefined, text: l.text }]);
      if (o.type === 'lore') G.setFlag('read:' + (tid || r.id), true);
      break;
    }
    case 'bell':
      G.audio.play('bell', { x: t.x, y: t.y }); G.fx.burst('note', t.x, t.y, 1.6, 6, { speed: 1, up: 1.5 }); t.shake = 3;
      if (typeof o.wakes === 'string') api.wakeGroup(o.wakes);
      break;
    case 'cache':
      done.add(r.id); t.remove = true; r.entity = null;
      G.audio.play('pickup_rare', { x: t.x, y: t.y }); G.fx.burst('dust', t.x, t.y, 0.2, 10, { speed: 2 });
      spawnWax(t.x, t.y, num(o.wax, 24));
      break;
    default: break;
  }
}

// ------------------------------------------------------------------ zones
function zoneBlocked(ar: AreaRt, z: SpawnZone): boolean {
  for (const l of ar.lamps) { const e = l.entity; if (e && e.interact && e.interact.data.lit && Math.hypot(e.x - z.x, e.y - z.y) < 12) return true; }
  return false;
}
function populate(ar: AreaRt, zr: ZoneRt): void {
  const z = zr.z, a = ar.b.area, night = isNight();
  const picks = z.mobs.filter(m => !m.when || m.when === 'any' || (m.when === 'night') === night);
  zr.populated = true; zr.killed = false; zr.alive.length = 0;
  if (!picks.length) return;
  let budget = z.cap + (night && a.outdoor ? 1 : 0);
  const off = G.rng.int(0, picks.length - 1);   // one rotation per populate (re-rolling per k could field the same kind twice)
  for (let k = 0; k < picks.length && budget > 0; k++) {
    const m = picks[(k + off) % picks.length];
    if (!mobDef(m.def)) continue;
    let n = Math.min(budget, G.rng.int(m.n[0], m.n[1]) + (night && z.danger >= 2 ? 1 : 0));
    for (let tries = 0; n > 0 && tries < 24; tries++) {
      const ang = G.rng.range(0, Math.PI * 2), d = Math.sqrt(G.rng.next()) * z.r;
      const x = z.x + Math.cos(ang) * d, y = z.y + Math.sin(ang) * d;
      if (!walkable(x, y, 0.45, a)) continue;
      const e = G.sim.spawn(m.def, x, y, { zone: z.id, area: a.id }) as Ent;
      zr.alive.push(e); n--; budget--;
    }
    if (z.kind !== 'pack' && z.kind !== 'wander') break;     // ambush / guard / patrol zones field one kind at a time
  }
}
function updateZones(ar: AreaRt, dt: number): void {
  const indoor = !ar.b.area.outdoor;
  for (const zr of ar.zones) {
    const z = zr.z;
    if (zr.populated) {
      let alerted = false, w = 0;
      for (let i = 0; i < zr.alive.length; i++) { const e = zr.alive[i]; if (e.dead || e.remove) { zr.killed = true; continue; } if (e.mob && e.mob.targetId) alerted = true; zr.alive[w++] = e; }
      zr.alive.length = w;
      if (w === 0) { zr.populated = false; zr.timer = zr.killed ? (z.respawn > 0 ? z.respawn : Infinity) : 0; continue; }
      if (!indoor && !alerted && nearestPlayer(z.x, z.y).d > 50 + z.r) {
        for (const e of zr.alive) e.remove = true;
        zr.alive.length = 0; zr.populated = false; zr.timer = zr.killed ? z.respawn * 0.5 : 0;
      }
      continue;
    }
    if (zr.timer > 0) { zr.timer -= dt; continue; }
    if (!spawning) continue;
    const d = nearestPlayer(z.x, z.y).d - z.r;
    if (indoor ? d < 5 : d > 34 || d < 11) continue;
    if (zoneBlocked(ar, z)) continue;
    populate(ar, zr);
  }
}

// ------------------------------------------------------------------ regions + audio
function applyAudio(): void {
  const a = G.area; if (!a || bossOn) return;
  const ar = rt(), reg = ar && ar.b.regions ? ar.b.regions.find(r => r.id === curRegion) : null;
  const night = a.outdoor && isNight();
  let m = (reg && reg.music) || a.music || '';
  if (MUSIC.indexOf(m) < 0) m = a.outdoor ? 'explore' : 'dungeon';
  if (night && m === 'explore') m = 'night';
  let amb = (reg && reg.ambience) || (a.outdoor ? 'wind' : 'cave');
  if (AMBS.indexOf(amb) < 0) amb = 'none';
  if (night && amb !== 'village' && amb !== 'marsh') amb = 'night';
  if (m !== lastMusic) { lastMusic = m; G.audio.music(m as MusicState); }
  if (amb !== lastAmb) { lastAmb = amb; G.audio.ambience(amb as Parameters<typeof G.audio.ambience>[0]); }
}
function updateRegion(a: Area): void {
  const p = G.players[0]; if (!p) return;
  const reg = api.regionAt(p.x, p.y), id = reg ? reg.id : '';
  if (id === curRegion && bannerArea === a.id) return;
  const newArea = bannerArea !== a.id;
  curRegion = id; bannerArea = a.id;
  if (reg) G.events.emit('regionChange', reg);
  const key = a.id + '/' + id, last = regionSeen[key];
  if (newArea || last === undefined || G.time.now - last > 120) {
    if (reg && reg.name) G.ui.banner(reg.name, reg.name !== a.name ? a.name : undefined, { kind: 'area' });
    else if (newArea) G.ui.banner(a.name, undefined, { kind: 'area' });
  }
  regionSeen[key] = G.time.now;
  applyAudio();
}

// ------------------------------------------------------------------ per-step
function fastTick(a: Area, ar: AreaRt): void {
  const ps = G.players;
  for (const r of ar.triggers) {
    const o = r.obj, rad = num(o.r, 2), key = a.id + '/' + str(o.triggerId, r.id);
    if (o.once && once.has(key)) continue;
    let inP: Entity | null = null;
    for (let i = 0; i < ps.length; i++) if (!ps[i].player!.downed && Math.hypot(ps[i].x - o.x, ps[i].y - o.y) <= rad) { inP = ps[i]; break; }
    if (inP && !r.inside) {
      if (o.once) once.add(key);
      G.events.emit('trigger', { id: str(o.triggerId, r.id), area: a.id, player: inP });
    }
    r.inside = !!inP;
  }
  for (const r of ar.caches) {
    const e = r.entity; if (!e || !e.hidden) continue;
    if (nearestPlayer(e.x, e.y).d < 3) {
      e.hidden = false; e.interact!.enabled = true;
      G.audio.play('chirp', { x: e.x, y: e.y }); G.fx.burst('light', e.x, e.y, 0.2, 5, { speed: 0.8, up: 1 });
      G.events.emit('pipHint', { id: r.id, x: e.x, y: e.y });
    }
  }
  for (const r of ar.tracks) {
    if (!r.trail) continue;
    for (const s of r.trail) {
      let on = false;
      for (let i = 0; i < ps.length; i++) { const d = Math.hypot(ps[i].x - s.x, ps[i].y - s.y); if (d < 4 || (d < 11 && !ps[i].player!.lanternOn)) { on = true; break; } }
      const al = on ? Math.min(0.9, s.alpha + 0.12) : Math.max(0, s.alpha - 0.12);
      s.alpha = al; s.hidden = al <= 0;
    }
  }
  for (const r of ar.npcs) {
    const e = r.entity; if (!e || e.hidden || !e.interact) continue;
    const n = nearestPlayer(e.x, e.y);
    if (n.p && n.d < 4.5) e.facing = Math.atan2(n.p.y - e.y, n.p.x - e.x);
  }
  for (const r of ar.wardens) {
    if (!r.entity && !done.has(r.id) && nearestPlayer(r.obj.x, r.obj.y).d < 9) { done.add(r.id); spawnBoss(r); }
  }
}
function slowTick(a: Area, ar: AreaRt): void {
  updateZones(ar, 0.5);
  updateRegion(a);
  // explored map + combat intensity
  const ex = ar.explored, R = 11;
  let hot = 0;
  for (let i = 0; i < G.players.length; i++) {
    const p = G.players[i], cx = Math.floor(p.x), cy = Math.floor(p.y);
    const y0 = Math.max(0, cy - R), y1 = Math.min(a.h - 1, cy + R);
    for (let y = y0; y <= y1; y++) {
      const hw = Math.floor(Math.sqrt(R * R - (y - cy) * (y - cy)));
      const x0 = Math.max(0, cx - hw), x1 = Math.min(a.w - 1, cx + hw);
      ex.fill(1, y * a.w + x0, y * a.w + x1 + 1);
    }
    const n = G.sim.query(p.x, p.y, 13, QBUF);
    for (let k = 0; k < n; k++) { const m = QBUF[k].mob; if (m && m.targetId && !QBUF[k].dead) hot++; }
  }
  if (!bossOn) G.audio.intensity(Math.min(1, hot / 4));
}
function worldStep(): void {
  const a = G.area;
  if (!a || !G.sim.started) return;
  const ar = areas[a.id]; if (!ar) return;
  for (let i = 0; i < ar.npcs.length; i++) { const e = ar.npcs[i].entity; if (e && !e.hidden) tickAnim(e, SIM_DT); }
  const st = G.time.step;
  if (st % 12 === 0) fastTick(a, ar);
  if (st % 60 === 7) slowTick(a, ar);
}

// ------------------------------------------------------------------ save helpers
function rle(b: Uint8Array): string {
  const out: string[] = []; let v = 0, n = 0;
  for (let i = 0; i < b.length; i++) { if (b[i] === v) n++; else { out.push(n.toString(36)); v ^= 1; n = 1; } }
  out.push(n.toString(36));
  return out.join('.');
}
function unrle(s: string, b: Uint8Array): void {
  let i = 0, v = 0;
  for (const part of s.split('.')) { const n = parseInt(part, 36) || 0; if (v) b.fill(1, i, Math.min(b.length, i + n)); i += n; v ^= 1; if (i >= b.length) break; }
}
function placeNpc(r: Ref, areaId: string, x: number, y: number): void {
  const e = r.entity as Ent | null, to = G.areas[areaId];
  if (!e || !to) return;
  const s = spot(to, x, y);
  if (r.area !== areaId) {
    const from = areas[r.area], fa = G.areas[r.area];
    if (fa) { const i = fa.entities.indexOf(e); if (i >= 0) fa.entities.splice(i, 1); }
    if (from) { const i = from.npcs.indexOf(r); if (i >= 0) from.npcs.splice(i, 1); }
    to.entities.push(e); if (areas[areaId]) areas[areaId].npcs.push(r);
    r.area = areaId;
  }
  e.x = s.x; e.y = s.y; e.vx = e.vy = 0;
}

/** where the Undertow opens in the vale (the Hollow) */
export const MOUTH = { x: 45.5, y: 114.5 };
// ------------------------------------------------------------------ the API
const api: WorldRt = {
  undertow: null,
  onUndertowExit: null,
  load(): void {
    for (const id in areas) delete areas[id];
    byId.clear(); alias.clear(); byEnt.clear(); npcById.clear(); once.clear(); done.clear();
    gates = {}; active = {}; npcPos = {};
    spawning = true; travelling = false; bossOn = false; curRegion = ''; lastMusic = ''; lastAmb = ''; bannerArea = '';
    for (const k in regionSeen) delete regionSeen[k];
    api.undertow = null;
    const vale = buildVale();
    // the way down (endgame): a stair in the Hollow, hidden until the story unlocks it
    vale.objects.push({ type: 'door', id: 'undertow_mouth', x: MOUTH.x, y: MOUTH.y, undertow: 'mouth', label: 'The Undertow' });
    instantiate('vale', vale);
    api.setObjectActive('undertow_mouth', false);
    for (const id in DUNGEON_BUILDERS) instantiate(id, DUNGEON_BUILDERS[id]());
    for (const id in areas) G.events.emit('areaLoaded', { id });
  },
  build(areaId: string): AreaBuild | null { return areas[areaId] ? areas[areaId].b : null; },
  arrival(areaId: string, name?: string): { x: number; y: number } | null {
    const ar = areas[areaId]; if (!ar) return null;
    return (name && ar.b.arrivals && ar.b.arrivals[name]) || ar.b.entry;
  },
  async travel(areaId: string, arrival?: string | { x: number; y: number }): Promise<void> {
    if (travelling || !G.areas[areaId]) { if (!G.areas[areaId]) console.warn('[gloamwick] travel: unknown area', areaId); return; }
    const at = typeof arrival === 'object' && arrival ? arrival : api.arrival(areaId, typeof arrival === 'string' ? arrival : undefined);
    travelling = true;
    const go = (): void => { G.audio.play('door'); G.sim.setArea(areaId, at ? at.x : undefined, at ? at.y : undefined); };
    try {
      if (G.ui && typeof G.ui.fade === 'function' && typeof document !== 'undefined') await G.ui.fade(go, 350); else go();
    } finally { travelling = false; }
    if (G.save) G.save.save(true);
  },
  async enterUndertow(depth: number, seed: number): Promise<void> {
    const make = (): void => {
      if (G.area && G.area.id === 'undertow') {
        // step out for a moment so the old floor can be thrown away
        const es = G.area.entities; for (let i = 0; i < es.length; i++) if (es[i].kind !== 'player' && es[i].kind !== 'pet') es[i].remove = true;
      }
      dropArea('undertow');
      spawning = true; bossOn = false;   // a warden left standing must not keep the next floor empty
      const b = buildUndertowFloor(depth, seed + depth * 7919);
      const old = G.areas.undertow;
      if (old) for (const e of old.entities) if (e.kind === 'player' || e.kind === 'pet') b.area.entities.push(e);
      instantiate('undertow', b);
      api.undertow = { depth, seed };
      if (old && G.area === old) G.area = b.area;      // same id, new floor: the sim treats it as the current area
      G.sim.setArea('undertow', b.entry.x, b.entry.y);
      curRegion = ''; bannerArea = '';
      G.events.emit('areaLoaded', { id: 'undertow' });
      G.ui.banner('The Undertow', 'Depth ' + depth, { kind: 'area' });
    };
    if (travelling) return;
    travelling = true;
    try { if (G.ui && typeof G.ui.fade === 'function' && typeof document !== 'undefined') await G.ui.fade(make, 350); else make(); }
    finally { travelling = false; }
  },
  object(id: string): WorldObjectRef | null { return byId.get(id) || alias.get(id) || null; },
  objects(type?: string, areaId?: string): WorldObjectRef[] {
    const out: WorldObjectRef[] = [];
    for (const k in areas) { if (areaId && k !== areaId) continue; for (const r of areas[k].refs) if (!type || r.obj.type === type) out.push(r); }
    return out;
  },
  poi(id: string): Poi | null {
    for (const k in areas) { const p = areas[k].b.pois.find(q => q.id === id); if (p) return p; }
    return null;
  },
  pois(areaId?: string): Poi[] {
    const ar = areas[areaId || (G.area ? G.area.id : '')];
    return ar ? ar.b.pois : [];
  },
  setLit(id: string, lit: boolean, by?: Entity | null): void {
    const r = byId.get(id) || alias.get(id), e = r && (r.entity as Ent | null);
    if (!r || !e || !e.interact) return;
    const cur = G.area, tgt = G.areas[r.area];
    simSetLit(e, lit, (by as Ent) || null, tgt !== cur);
    if (r.obj.type === 'waylamp') G.setFlag('lamp:' + e.tag, lit); else G.setFlag('lit:' + e.tag, lit);
  },
  isLit(id: string): boolean { const r = byId.get(id) || alias.get(id); return !!(r && r.entity && r.entity.interact && r.entity.interact.data.lit); },
  openGate(gateId: string, open = true): void {
    let hit = false;
    for (const k in areas) for (const r of areas[k].refs) {
      if (r.obj.type !== 'gate' || (r.obj.gateId !== gateId && r.id !== gateId)) continue;
      const was = !!r.obj.open; applyGate(r, open); hit = true;
      gates[str(r.obj.gateId, r.id)] = open;
      if (was !== open && G.area && r.area === G.area.id && G.sim.started) { G.audio.play('chain', { x: r.obj.x, y: r.obj.y }); G.fx.burst('dust', r.obj.x, r.obj.y, 0.2, 8, { speed: 1.5 }); }
    }
    if (hit) G.setFlag('gate:' + gateId, open);
  },
  spawnMob(def: string, x: number, y: number, opts?: Record<string, unknown>): Entity | null {
    if (!G.area || !mobDef(def)) return null;
    const s = spot(G.area, x, y);
    return G.sim.spawn(def, s.x, s.y, opts);
  },
  setObjectActive(id: string, on: boolean): void {
    const r = (byId.get(id) || alias.get(id)) as Ref | undefined; if (!r) return;
    if (r.obj.type === 'boss') {
      if (on) spawnBoss(r); else if (r.entity) { r.entity.remove = true; byEnt.delete(r.entity.id); r.entity = null; }
      return;
    }
    active[r.id] = on;
    const e = r.entity as Ent | null; if (!e) return;
    e.hidden = !on;
    if (e.interact) e.interact.enabled = on;
    if (r.obj.type === 'npc' || USE[r.obj.type]) e.solid = on && (r.obj.type === 'npc' || USE[r.obj.type][2]);
    if (e.mob) { if (on) { e.team = e.mob.def.team; e.mob.brainId = e.mob.def.brain; } else { e.team = 0; e.mob.brainId = '~asleep'; } }
  },
  moveNpc(npcId: string, areaId: string, x: number, y: number): void {
    const r = npcById.get(npcId); if (!r) return;
    r.moved = true; placeNpc(r, areaId, x, y);
    if (r.entity) npcPos[npcId] = [areaId, r.entity.x, r.entity.y];
  },
  npc(npcId: string): Entity | null { const r = npcById.get(npcId); return r ? r.entity : null; },
  regionAt(x: number, y: number): { id: string; name: string; danger: number } | null {
    const ar = rt(); if (!ar) return null;
    const b = ar.b, a = b.area, tx = Math.floor(x), ty = Math.floor(y);
    if (!b.regionMap || !b.regions || tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return null;
    const g = b.regions[b.regionMap[ty * a.w + tx]];
    return g ? { id: g.id, name: g.name, danger: g.danger } : null;
  },
  lamps(): { id: string; name: string; area: string; x: number; y: number; lit: boolean }[] {
    const out: { id: string; name: string; area: string; x: number; y: number; lit: boolean }[] = [];
    for (const k in areas) for (const r of areas[k].lamps) {
      if (r.obj.type !== 'waylamp' || !r.entity) continue;
      out.push({ id: r.id, name: str(r.obj.name, 'Waylamp'), area: k, x: r.obj.x, y: r.obj.y, lit: !!r.entity.interact!.data.lit });
    }
    return out;
  },
  explored(areaId?: string): Uint8Array | null { const ar = areas[areaId || (G.area ? G.area.id : '')]; return ar ? ar.explored : null; },
  setSpawningEnabled(on: boolean): void { spawning = on; },
  wakeGroup(group: string): void {
    for (const k in areas) for (const r of areas[k].refs) {
      const e = r.entity as Ent | null;
      if (r.obj.type !== 'mob' || r.obj.group !== group || !e || !e.mob || e.dead) continue;
      e.team = e.mob.def.team; e.mob.brainId = e.mob.def.brain; e.mob.alert = 10; setAnim(e, 'idle'); e.flash = 0.8;
    }
  },
  respawnZones(): void { const ar = rt(); if (ar) for (const zr of ar.zones) if (!zr.populated) zr.timer = 0; },
  hostilesLeft(): number {
    let n = 0; const es = G.area ? G.area.entities : [];
    for (let i = 0; i < es.length; i++) { const e = es[i]; if (e.mob && !e.dead && !e.remove && e.team !== 0 && e.team !== 1 && e.team !== 4) n++; }
    return n;
  },
  rest(lampId: string, by?: Entity | null): void {
    const r = byId.get(lampId), p = (by || G.players[0]) as Ent;
    if (!r || !r.entity || !p) return;
    restAt(r.entity as Ent, p);
    api.respawnZones();
    G.audio.play('flask', { x: r.entity.x, y: r.entity.y, vol: 0.6 });
    G.ui.toast('You rest by the lamp. The dark gathers itself again.', { kind: 'good' });
    ev().emit('rest', { lampId, player: p });
    G.save.save(true);
  },
  async fastTravel(lampId: string): Promise<void> {
    const r = byId.get(lampId); if (!r || !r.entity || !r.entity.interact!.data.lit) return;
    await api.travel(r.area, { x: r.obj.x + 0.9, y: r.obj.y + 0.9 });
    const p = G.players[0];
    if (p) G.setFlag('lamp:last', r.area + '|' + p.x.toFixed(2) + '|' + p.y.toFixed(2) + '|' + lampId);
    G.audio.play('kindle', { vol: 0.8 }); G.fx.burst('light', r.obj.x, r.obj.y, 1.4, 12, { speed: 2 });
    G.save.save(true);
  },
  async waitUntil(phase: 'dawn' | 'dusk'): Promise<void> {
    await G.ui.fade(() => { setTod(phase === 'dawn' ? 0.27 : 0.775); api.respawnZones(); }, 500);
    G.ui.toast(phase === 'dawn' ? 'Dawn. The Gloam draws back to the low ground.' : 'Dusk. The Gloam is rising.', { kind: 'lore' });
    applyAudio();
  },
};

// ------------------------------------------------------------------ init
export function initWorld(): void {
  G.world = api;
  for (const s of waylampScreens()) G.ui.registerScreen(s);

  registerInteraction('wobj', { use: useObject });
  registerInteraction('waylamp', {
    use(p, t) {
      if (t.interact!.data.lit) { G.ui.openScreen('waylamp', { lampId: t.tag }); return; }
      simSetLit(t, true, p);
      G.setFlag('lamp:' + t.tag, true);
      G.fx.screenFlash(0xffe2a6, 0.22, 0.5); G.fx.shake(0.2);
      restAt(t, p);
      G.ui.banner('Lamp kindled', String(t.interact!.data.name || ''), { kind: 'kindle' });
      G.events.emit('kindle', { lampId: t.tag, player: p });
      // the free kindling for a newly kindled waylamp is granted by src/progress on the 'kindle' event (once per lamp)
      G.save.save(true);
    },
  });

  G.events.on('interact', ({ player, target }) => {
    const r = byEnt.get(target.id);
    if (r) G.events.emit('objectUse', { obj: r.obj, entity: target, player });
  });
  G.events.on('kill', ({ target, by }) => {
    const r = byEnt.get(target.id);
    if (r) { byEnt.delete(target.id); if (r.entity === target) r.entity = null; }
    if (target.def === 'barrel_oil' && G.area) {
      const tx = Math.floor(target.x), ty = Math.floor(target.y);
      explode(target.x, target.y, 2.4, 34, 'fire', (by as Ent) || null, 0, target as Ent);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) igniteTile(G.area, tx + dx, ty + dy);
    } else if (target.def === 'barrel' || target.def === 'crate') {
      if (G.rng.chance(0.5)) spawnWax(target.x, target.y, G.rng.int(2, 6));
    } else if (target.mob && G.area && G.area.outdoor && isNight()) {
      // the night pays double
      const w = target.mob.def.drops && target.mob.def.drops.wax;
      if (w) { const n = G.rng.int(w[0], w[1]); if (n > 0) spawnWax(target.x, target.y, n); }
    }
  });
  G.events.on('areaChange', () => {
    curRegion = ''; bannerArea = ''; lastMusic = bossOn ? lastMusic : '';
    const ar = rt(); if (!ar) return;
    for (const r of ar.triggers) r.inside = false;
    if (G.area) G.events.emit('areaLoaded', { id: G.area.id });
  });
  G.events.on('timeOfDay', ({ phase }) => {
    applyAudio();
    if (phase !== 'night' && phase !== 'dawn') return;
    for (const [nid, r] of npcById) {
      const d = NPC_BY_ID[nid];
      if (!d || r.moved || !r.entity || r.obj.story === false) continue;
      if (d.night.area !== r.area || (d.night.x === d.day.x && d.night.y === d.day.y)) continue;
      if (phase === 'night') placeNpc(r, r.area, r.lx + (d.night.x - d.day.x), r.ly + (d.night.y - d.day.y)); else placeNpc(r, r.area, r.lx, r.ly);
    }
  });
  G.events.on('bossStart', () => { bossOn = true; });
  G.events.on('bossDead', () => { bossOn = false; lastMusic = ''; applyAudio(); });
  G.events.on('partyWipe', () => { bossOn = false; lastMusic = ''; });
  (G.events as unknown as { on(t: string, f: () => void): void }).on('respawn', () => { api.respawnZones(); });

  if (G.save) G.save.register('world', {
    serialize: (): WorldSave => {
      const ex: Record<string, string> = {};
      for (const k in areas) if (k !== 'undertow') ex[k] = rle(areas[k].explored);
      return { v: 1, gates: { ...gates }, once: [...once], done: [...done], active: { ...active }, npc: { ...npcPos }, ex, ut: api.undertow };
    },
    deserialize: (data) => {
      const d = data as WorldSave | null;
      if (!d || typeof d !== 'object') return;
      once.clear(); for (const k of d.once || []) once.add(k);
      for (const k of d.done || []) { done.add(k); const r = byId.get(k); if (r && r.entity && r.obj.type !== 'boss') { r.entity.remove = true; byEnt.delete(r.entity.id); r.entity = null; } }
      for (const g in d.gates || {}) api.openGate(g, !!d.gates[g]);
      for (const id in d.active || {}) api.setObjectActive(id, !!d.active[id]);
      for (const id in d.npc || {}) { const v = d.npc[id]; if (Array.isArray(v)) api.moveNpc(id, v[0], v[1], v[2]); }
      for (const k in d.ex || {}) if (areas[k]) unrle(d.ex[k], areas[k].explored);
    },
    reset: () => { once.clear(); done.clear(); gates = {}; active = {}; npcPos = {}; },
  });

  // the sim has no per-step hook: ride its step
  const step = G.sim.step;
  G.sim.step = () => { step(); worldStep(); };

  if (typeof __DEV__ !== 'undefined' && __DEV__ && G.dev && typeof window !== 'undefined') {
    const dbg = (window as unknown as { __dbg?: Record<string, unknown> }).__dbg;
    if (dbg) { dbg.world = api; dbg.poi = (id: string) => { const p = api.poi(id); if (p) G.sim.setArea(G.area.id, p.x + 0.5, p.y + 0.5); }; }
  }
}
