// Encounters the story starts: waves, sieges (the kiln's tower-defence night) and boss fights with their outcomes.
import { G } from '../../core/game';
import { TEAM_NEUTRAL, TEAM_PLAYER } from '../../core/types';
import type { Entity } from '../../core/types';
import { SCRIPTS, runScript } from '../index';
import { X, RT, emit, flag, now, play, later, place, objPos, alive, players, lead, playerNear, findEnt, npcEnt, spawnMob, itemCount, itemAdd, busy } from './rt';

type Pt = { x: number; y: number };
type Group = [def: string, n: number][];
interface Enc {
  id: string; area: string; name: string;
  target: Pt; lanes: Pt[]; waves: Group[]; wi: number;
  queue: { def: string; at: Pt; t: number }[];
  mobs: { e: Entity; born: number }[];
  nextT: number; heat: number; useHeat: boolean; low: boolean; burnT: number;
  then?: string; fail?: string;
}
const encs: Enc[] = [];
export const activeEncounter = (id?: string): boolean => encs.some(e => !id || e.id === id);

// ------------------------------------------------------------------------------------------------ tables
const WAVES: Record<string, { mobs: Group; then?: string; r?: number }> = {
  opening_dimlings: { mobs: [['dimling', 3]], then: 'opening_shutter', r: 5 },
  opening_cart: { mobs: [['dimling', 3]], r: 5 },
  glade_poachers: { mobs: [['poacher_blade', 2], ['poacher_bow', 2]], r: 7 },
};
const SIEGES: Record<string, Group[]> = {
  kiln_siege: [
    [['dimling', 5], ['husk', 2]],
    [['dimling', 4], ['snuffer', 2], ['husk', 2]],
    [['dimling', 6], ['husk', 3], ['snuffer', 2]],
  ],
  fenwick_night: [[['dimling', 4], ['mourner', 1]], [['dimling', 4], ['mourner', 2], ['lurker', 1]]],
  homestead_raid: [[['dimling', 4]], [['dimling', 5], ['husk', 1]], [['dimling', 4], ['snuffer', 2]], [['husk', 3], ['dimling', 4]], [['dimling', 6], ['snuffer', 2], ['husk', 2]]],
};
const KILN_LANES: Record<string, [number, number]> = { east: [78, 124], west: [47, 116], south: [61, 138] };
const KILN_BRAZIERS: Record<string, [number, number]> = { east: [67, 119], west: [54, 117], south: [62, 128] };
const SPOTS: Record<string, [number, number]> = {
  east_a: [70, 120], east_b: [70, 123], west_a: [51, 118], west_b: [51, 121], south_a: [59, 131], south_b: [62, 131],
};
const KILN_LAMP: [number, number] = [62, 123];

// ------------------------------------------------------------------------------------------------ barricades
interface Barricade { id: string; x: number; y: number; hp: number; e: Entity | null }
const barricades: Record<string, Barricade> = {};
const BARRICADE_HP = 70;
const spotKey = (id: string): string => id.replace(/^barricade:/, '').replace(/^sb:/, '');

/** Make sure the six barricade spots around the kiln can be used (the world may already have placed them). */
export function ensureSpots(): void {
  if (G.area?.id !== 'vale' || !flag('unlock:build') || flag('lead_glass') === 2 && !activeEncounter('kiln_siege')) return;
  for (const k in SPOTS) {
    const id = 'barricade:' + k;
    let e: Entity | null = null;
    try { e = X.world?.object?.(id)?.entity || null; } catch { e = null; }
    if (!e) e = findEnt(q => (q as any).tag === id);
    const ic = { kind: 'barricade_spot', prompt: 'Build barricade', range: 1.7, hold: 0.5, enabled: true, btn: 'Interact', data: {} };
    if (e) { if (!(e as any).interact) (e as any).interact = ic; continue; }
    const p = objPos(id, SPOTS[k][0], SPOTS[k][1]);
    try {
      const s = X.sim?.spawn?.('barricade_spot', p.x, p.y, { id, solid: false, frame: 'prop/log', radius: 0.3, interact: ic });
      if (s) { s.alpha = 0.6; s.outline = 0xffd98a; }
    } catch { /* headless */ }
  }
}
export function spotPrompt(target: Entity): string | null {
  const k = spotKey(String((target as any).tag || ''));
  if (barricades[k]) return null;
  const n = itemCount('barricade_kit');
  return n === null ? 'Build barricade' : n > 0 ? `Build barricade (${n} kit${n === 1 ? '' : 's'})` : 'Needs a barricade kit';
}
export function buildBarricade(spotId: string, by?: Entity | null): boolean {
  const k = spotKey(spotId);
  if (!SPOTS[k] || barricades[k]) return false;
  const n = itemCount('barricade_kit');
  if (n !== null && n <= 0) { G.ui?.toast?.('No barricade kits left. Marta has more, for a price.', { kind: 'bad' }); G.audio?.play?.('build_bad'); return false; }
  if (n !== null) itemAdd('barricade_kit', -1, by);
  const p = objPos('barricade:' + k, SPOTS[k][0], SPOTS[k][1]);
  let e: Entity | null = null;
  try {
    e = X.sim?.spawn?.('barricade', p.x, p.y, { id: 'built:' + k, solid: true, radius: 0.75, height: 1, frame: k.startsWith('south') ? 'prop/palisade_x' : 'prop/palisade_y', team: TEAM_PLAYER }) || null;
  } catch { e = null; }
  barricades[k] = { id: k, x: p.x, y: p.y, hp: BARRICADE_HP, e };
  const spot = findEnt(q => (q as any).tag === 'barricade:' + k);
  if (spot) spot.hidden = true;
  G.audio?.play?.('build', { x: p.x, y: p.y });
  G.fx?.burst?.('dust', p.x, p.y, 0.3, 10);
  G.ui?.toast?.('Barricade up. Whatever comes down this lane has to chew through it first.', { kind: 'good' });
  emit('barricadeBuilt', { id: k, x: p.x, y: p.y });
  return true;
}
function dropBarricade(k: string, refund: boolean): void {
  const b = barricades[k];
  if (!b) return;
  if (b.e) b.e.remove = true;
  delete barricades[k];
  const spot = findEnt(q => (q as any).tag === 'barricade:' + k);
  if (spot) spot.hidden = false;
  if (refund) itemAdd('barricade_kit', 1);
  else { G.fx?.burst?.('shard', b.x, b.y, 0.4, 12); G.audio?.play?.('hit_wood', { x: b.x, y: b.y }); }
}

// ------------------------------------------------------------------------------------------------ waves & sieges
const partyScale = (): number => 1 + 0.5 * Math.max(0, players().length - 1);
function launch(enc: Enc): void {
  const g = enc.waves[enc.wi++];
  if (!g) return;
  let k = 0;
  for (const [def, n] of g) {
    const count = Math.max(1, Math.round(n * (enc.useHeat ? partyScale() : 1)));
    for (let i = 0; i < count; i++, k++) {
      const l = enc.lanes[k % enc.lanes.length];
      enc.queue.push({ def, at: { x: l.x + ((k * 7) % 5 - 2) * 0.5, y: l.y + ((k * 3) % 5 - 2) * 0.5 }, t: now() + (enc.useHeat ? 0.9 : 0.25) * k });
    }
  }
  if (enc.waves.length > 1) {
    G.ui?.banner?.(`Wave ${enc.wi} of ${enc.waves.length}`, enc.name, { kind: 'boss', ms: 2200 });
    const bark = enc.id === 'kiln_siege' ? 'glass_siege_wave' + enc.wi : '';
    if (bark && SCRIPTS[bark]) void runScript(bark).catch(() => {});
  }
  G.audio?.play?.('howl');
}
function ring(c: Pt, r: number, n: number): Pt[] {
  const out: Pt[] = [], a0 = G.rng?.range?.(0, 6.28) ?? 0;
  for (let i = 0; i < n; i++) {
    let p = { x: c.x + Math.cos(a0 + (i * 6.283) / n) * r, y: c.y + Math.sin(a0 + (i * 6.283) / n) * r };
    try { if (X.sim?.walkable && !X.sim.walkable(p.x, p.y, 0.4)) p = { x: c.x + Math.cos(a0 + i) * r * 0.5, y: c.y + Math.sin(a0 + i) * r * 0.5 }; } catch { /* keep */ }
    out.push(p);
  }
  return out;
}
function begin(enc: Enc, delay: number): void {
  encs.push(enc);
  enc.nextT = now() + delay;
  try { X.world?.setSpawningEnabled?.(false); } catch { /* optional */ }
  emit('siegeStart', { id: enc.id, x: enc.target.x, y: enc.target.y, waves: enc.waves.length });
}

export function startWave(args: Record<string, unknown>): void {
  const id = String(args.id || ''), t = WAVES[id];
  if (activeEncounter(id)) return;
  const c = place(String(args.near || '')) || lead() || { x: 0, y: 0 };
  const p = lead();
  // come out of the dark beyond the place, on the far side from the party
  const centre = { x: c.x, y: c.y };
  begin({
    id, area: G.area?.id || 'vale', name: '', target: p && Math.hypot(p.x - c.x, p.y - c.y) < 14 ? { x: p.x, y: p.y } : centre,
    lanes: ring(centre, t?.r || 6, 4), waves: [t?.mobs || [['dimling', 3]]], wi: 0, queue: [], mobs: [],
    nextT: 0, heat: 0, useHeat: false, low: false, burnT: 0,
    then: typeof args.then === 'string' ? args.then : t?.then,
  }, 0.6);
}

export function startSiege(args: Record<string, unknown>): void {
  const id = String(args.id || 'siege');
  if (activeEncounter(id)) return;
  const then = typeof args.then === 'string' ? args.then : undefined, fail = typeof args.fail === 'string' ? args.fail : undefined;
  if (id === 'homestead_raid' && typeof X.home?.startSiege === 'function') {
    const c = place('fallow_rise') || { x: 150, y: 112 };
    try { X.home.startSiege({ x: c.x, y: c.y, waves: Number(args.waves) || 5, onDone: (won: boolean) => { if (won !== false && then) void play(then); else if (fail) void play(fail); } }); return; } catch { /* built-in */ }
  }
  const kiln = id === 'kiln_siege';
  const near = kiln ? 'kiln' : String(args.near || (id === 'homestead_raid' ? 'fallow_rise' : ''));
  const target = (kiln ? place('kiln') : null) || place(near) || (kiln ? { x: 60.5, y: 119.5 } : lead()) || { x: 0, y: 0 };
  const lanes: Pt[] = kiln
    ? Object.keys(KILN_LANES).map(l => objPos('siege_lane:' + l, KILN_LANES[l][0], KILN_LANES[l][1]))
    : ring(target, 11, 3);
  let waves = SIEGES[id] || SIEGES.fenwick_night;
  const n = Number(args.waves) || waves.length;
  waves = waves.slice(0, Math.max(1, n));
  if (kiln) { try { X.world?.setLit?.('kiln', true, lead()); } catch { /* optional */ } ensureSpots(); }
  G.setFlag('siege_active', id);
  begin({
    id, area: G.area?.id || 'vale', name: kiln ? 'The Kiln' : id === 'fenwick_night' ? "Fenwick's Lamp" : 'Fallow Rise',
    target: { x: target.x, y: target.y }, lanes, waves, wi: 0, queue: [], mobs: [],
    nextT: 0, heat: 100, useHeat: true, low: false, burnT: 0, then, fail,
  }, kiln ? 5 : 3);
  G.ui?.toast?.(kiln ? 'They come up three lanes: east road, west cut, south flats. Braziers burn dimlings; barricades hold the rest.'
    : 'Stand in the lamplight and keep them off it until dawn.', { kind: 'info', ms: 6000 });
}

function finish(enc: Enc, won: boolean): void {
  const i = encs.indexOf(enc);
  if (i < 0) return;
  encs.splice(i, 1);
  for (const m of enc.mobs) if (alive(m.e)) { m.e.remove = true; G.fx?.burst?.('gloam', m.e.x, m.e.y, 0.5, 8); }
  if (enc.useHeat) { G.ui?.bossBar?.(null); G.setFlag('siege_active', ''); }
  if (!encs.length) { try { X.world?.setSpawningEnabled?.(true); } catch { /* optional */ } }
  emit('siegeEnd', { id: enc.id, won });
  if (enc.id === 'kiln_siege') for (const k of Object.keys(barricades)) dropBarricade(k, !won);
  if (won) {
    if (enc.useHeat) { G.audio?.play?.('quest_done'); G.ui?.banner?.('Dawn', enc.name + ' still burns', { kind: 'victory', ms: 2600 }); }
    if (enc.then) void play(enc.then);
    return;
  }
  // lost: the fire is out. Wake the party at the nearest waylamp and let them try again.
  if (enc.id === 'kiln_siege') { try { X.world?.setLit?.('kiln', false); } catch { /* optional */ } }
  if (enc.id === 'fenwick_night') { G.setFlag('fenwick_saved', false); G.setFlag('world:fenwick_dark', true); emit('worldChange', { id: 'fenwick_dark' }); }
  G.ui?.banner?.(enc.id === 'kiln_siege' ? 'The Kiln Is Cold' : 'The Lamp Is Out', 'Overrun', { kind: 'death', ms: 2600 });
  const back = (): void => {
    if (enc.id !== 'kiln_siege' || G.area?.id !== enc.area) return;
    const lamp = objPos('lamp:kiln_camp', KILN_LAMP[0], KILN_LAMP[1]);
    try { X.sim?.setArea?.(enc.area, lamp.x + 0.8, lamp.y + 0.8); } catch { /* headless */ }
    for (const p of players()) { if (!p.dead) p.hp = Math.max(p.hp, Math.ceil(p.maxHp * 0.6)); }
  };
  const run = async (): Promise<void> => {
    try { if (RT.fast || typeof G.ui?.fade !== 'function') back(); else await G.ui.fade(back, 700); } catch { back(); }
    if (enc.fail) void play(enc.fail);
  };
  void run();
}
/** The party fell (or left): every running encounter is lost. */
export function failEncounters(): void {
  for (const e of encs.slice()) {
    if (e.useHeat || e.fail) { finish(e, false); continue; }
    for (const m of e.mobs) if (alive(m.e)) m.e.remove = true;
    e.mobs.length = 0; e.queue.length = 0;
    // a plain wave with an outcome waits for the party to come back (nextT -1), others are simply over
    if (e.then && e.id !== 'opening_dimlings') { e.wi = 0; e.nextT = -1; } else encs.splice(encs.indexOf(e), 1);
  }
}

function tickEnc(enc: Enc, dt: number): void {
  const t = now();
  if (enc.nextT === -1) { if (G.area?.id === enc.area && playerNear(enc.target.x, enc.target.y, 9)) enc.nextT = t + 1; return; }
  if (G.area?.id !== enc.area) { finish(enc, !enc.useHeat); return; }
  for (let i = enc.queue.length - 1; i >= 0; i--) {
    const q = enc.queue[i];
    if (q.t > t) continue;
    enc.queue.splice(i, 1);
    const e = spawnMob(q.def, q.at.x, q.at.y, { siege: enc.id, objective: { x: enc.target.x, y: enc.target.y }, zone: 'story:' + enc.id });
    if (!e) continue;
    const m = (e as any).mob;
    if (m) { m.homeX = enc.target.x; m.homeY = enc.target.y; m.alert = 999; if (m.mem) { m.mem.objX = enc.target.x; m.mem.objY = enc.target.y; } }
    G.fx?.burst?.('gloam', e.x, e.y, 0.5, 6);
    enc.mobs.push({ e, born: t });
  }
  const lit: Pt[] = [];
  if (enc.id === 'kiln_siege') {
    for (const l in KILN_BRAZIERS) {
      const id = 'brazier:kiln_' + l;
      let on = flag('lit:' + id) === true;
      try { const w = X.world?.isLit?.(id); if (typeof w === 'boolean') on = w; } catch { /* flag */ }
      if (on) lit.push(objPos(id, KILN_BRAZIERS[l][0], KILN_BRAZIERS[l][1]));
    }
  }
  enc.burnT += dt;
  const burn = enc.burnT >= 1;
  if (burn) enc.burnT = 0;
  let atTarget = 0;
  for (let i = enc.mobs.length - 1; i >= 0; i--) {
    const { e, born } = enc.mobs[i];
    if (!alive(e)) { enc.mobs.splice(i, 1); continue; }
    const m = (e as any).mob, d = Math.hypot(enc.target.x - e.x, enc.target.y - e.y);
    // nobody may stall the night: a straggler lost in the dark for too long burns off
    if (t - born > 110 && !playerNear(e.x, e.y, 12) && d > 6) { e.remove = true; enc.mobs.splice(i, 1); continue; }
    let held = false;
    for (const k in barricades) {
      const b = barricades[k];
      if (Math.hypot(b.x - e.x, b.y - e.y) < 1.5) { held = true; b.hp -= (e.def === 'husk' ? 9 : 5) * dt; if (b.e) b.e.shake = 1.5; if (b.hp <= 0) dropBarricade(k, false); break; }
    }
    if (e.def === 'dimling') {
      for (const b of lit) if (Math.hypot(b.x - e.x, b.y - e.y) < 5) {
        if (m) m.fear = Math.max(m.fear || 0, 1.2);
        if (burn) { try { X.sim?.damage?.(e, { amount: 6, type: 'light', src: null, x: e.x, y: e.y, dirX: 0, dirY: 0 }); } catch { /* headless */ } }
        break;
      }
    }
    if (m && !m.atk) {
      if (held) { m.moveX = 0; m.moveY = 0; }
      else if (!m.targetId && d > 1.6 && !(m.fear > 0)) { m.moveX = ((enc.target.x - e.x) / d) * 0.8; m.moveY = ((enc.target.y - e.y) / d) * 0.8; }
    }
    if (d < 2.6 && !held) atTarget += e.def === 'snuffer' ? 2 : 1;
  }
  if (enc.useHeat) {
    if (atTarget) enc.heat -= atTarget * 3.2 * dt; else enc.heat = Math.min(100, enc.heat + 1.2 * dt);
    G.ui?.bossBar?.({ name: enc.name, hp: Math.max(0, enc.heat), maxHp: 100, sub: enc.wi ? `Wave ${enc.wi} of ${enc.waves.length}` : 'They are coming' });
    if (!enc.low && enc.heat < 40) { enc.low = true; if (enc.id === 'kiln_siege') void runScript('glass_siege_low').catch(() => {}); G.audio?.play?.('lamp_out'); }
    if (enc.heat <= 0) { finish(enc, false); return; }
  }
  if (enc.queue.length || enc.mobs.length) return;
  if (enc.wi >= enc.waves.length) { finish(enc, true); return; }
  if (!enc.nextT) { enc.nextT = t + (enc.wi ? 6 : 0); if (enc.wi) G.ui?.toast?.('A breath. Mend what you can before the next lot.', { kind: 'info' }); }
  if (t >= enc.nextT) { enc.nextT = 0; launch(enc); }
}

// ------------------------------------------------------------------------------------------------ bosses
interface BossRun { id: string; then: string; area: string; x: number; y: number; e: Entity | null; checkT: number }
const bosses: Record<string, BossRun> = {};
const BOSS_AT: Record<string, [string, number, number]> = {
  glimmerhart: ['vale', 188, 45], hollow_maw: ['vale', 36, 114], brannoch: ['vale', 185, 49],
};
export const bossPending = (id?: string): boolean => (id ? !!bosses[id] : Object.keys(bosses).length > 0);
const bossEnt = (id: string): Entity | null => findEnt(e => !e.dead && e.kind === 'mob' && (e.def === 'boss_' + id || e.def === id || (e as unknown as { bossId?: string }).bossId === id));

function ensureBoss(id: string, passive = false): Entity | null {
  let e = bossEnt(id);
  if (!e) { try { e = X.bosses?.spawn?.(id) || null; } catch { e = null; } }
  if (!e) { try { X.world?.setObjectActive?.('boss:' + id, true); } catch { /* optional */ } e = bossEnt(id); }
  if (!e) {
    const p = lead(), at = BOSS_AT[id], npc = id === 'maren' || id === 'brannoch' ? npcEnt(id) : null;
    let pos: Pt = at && at[0] === G.area?.id ? objPos('boss:' + id, at[1], at[2]) : { x: (p?.x || 0) + 3, y: (p?.y || 0) - 1.5 };
    try { const o = X.world?.object?.('boss:' + id)?.obj; if (o && !at) pos = { x: o.x + 0.5, y: o.y + 0.5 }; } catch { /* keep */ }
    if (npc) pos = { x: npc.x, y: npc.y };
    if (id === 'undertow') { const h = place('beacon_hearth', G.area?.id); if (h && G.area?.id === 'beacon') pos = { x: h.x, y: h.y + 2 }; }
    e = spawnMob('boss_' + id, pos.x, pos.y, { id: 'boss:' + id, boss: true });
  }
  if (e) {
    e.hidden = false;
    const m = (e as any).mob;
    if (passive) { (e as any).passive = true; e.team = TEAM_NEUTRAL; if (m?.mem) m.mem.passive = 1; }
    else if ((e as any).passive) { (e as any).passive = false; e.team = m?.def?.team ?? 3; if (m?.mem) m.mem.passive = 0; }
  }
  return e;
}
/** hook reveal_boss: the creature is in the world but will not fight (yet). */
export function revealBoss(id: string, passive: boolean): void {
  const e = ensureBoss(id, passive);
  emit('storyBossReveal', { bossId: id, def: 'boss_' + id, passive, entity: e });
}
export function passiveBoss(id: string): Entity | null { const e = bossEnt(id); return e && (e as any).passive ? e : null; }

/** hook spawn_boss: start the fight; `then` runs when it is won. */
export function startBoss(id: string, then: string): void {
  // the NPC steps aside for their fighting self
  if (id === 'maren' || id === 'brannoch') { try { X.world?.setObjectActive?.('npc:' + id, false); } catch { /* optional */ } }
  const p = lead();
  const e = ensureBoss(id);
  bosses[id] = { id, then, area: G.area?.id || '', x: e?.x ?? p?.x ?? 0, y: e?.y ?? p?.y ?? 0, e, checkT: now() + 3 };
  G.setFlag('boss_due:' + id, then);   // survives Continue: see offerDueBosses
  try { X.world?.setSpawningEnabled?.(false); } catch { /* optional */ }
  try { X.bosses?.start?.(id, e); } catch { /* optional */ }
  emit('storyBoss', { bossId: id, def: 'boss_' + id, then, entity: e });
  if (!e && !X.bosses) {
    // no boss module and no such mob: the story must still be completable
    console.warn('[story] boss could not be spawned: ' + id);
    later(1.5, () => bossDown(id));
  }
}
/** The boss fell (bossDead event, or its entity died): run the outcome script once. */
export function bossDown(id: string): void {
  const b = bosses[id];
  if (!b) return;
  delete bosses[id];
  G.setFlag('boss_dead:' + id, true);
  G.setFlag('boss_due:' + id, false);
  if (!bossPending() && !encs.length) { try { X.world?.setSpawningEnabled?.(true); } catch { /* optional */ } }
  void play(b.then);
}
export function onKill(target: Entity): void {
  const d = target?.def || '';
  if (d.startsWith('boss_') && bosses[d.slice(5)] && !(target as any).mob?.def?.flags?.warden) {
    const id = d.slice(5);
    later(1.4, () => bossDown(id));   // bosses' own `bossDead` normally lands first; this is the safety net
  }
}
// A fight in progress lives only in memory. After Continue / reload / a reset the story still knows a fight is DUE
// (saved flags + lead stage): offer it again, once, when the party is back at its place.
const lt2 = (k: string): boolean => Number(flag(k) || 0) < 2;
const DUE: { id: string; then: string; area: string; at: string; r: number; due?: () => boolean }[] = [
  { id: 'choirmaster', then: 'flame_choirmaster_dead', area: 'chapel', at: 'chapel_crypt', r: 9, due: () => !!flag('beat:flame_choirmaster_pre') && lt2('lead_flame') },
  { id: 'hollow_maw', then: 'glass_maw_dead', area: 'vale', at: 'hollow', r: 10, due: () => !!flag('beat:glass_hollow') && lt2('lead_glass') && !itemCount('sunstone') },
  { id: 'glimmerhart', then: 'oil_hart_dead', area: 'vale', at: 'hart_glade', r: 14, due: () => !!flag('boss_due:glimmerhart') && lt2('lead_oil') },
  { id: 'brannoch', then: 'oil_brannoch_down', area: 'vale', at: 'hart_glade', r: 14, due: () => !!flag('boss_due:brannoch') && lt2('lead_oil') },
  { id: 'maren', then: 'beacon_maren_down', area: 'beacon', at: 'beacon_hearth', r: 14, due: () => !!flag('boss_due:maren') && !flag('ending') },
  { id: 'undertow', then: 'beacon_undertow_dead', area: 'beacon', at: 'beacon_hearth', r: 16, due: () => !flag('ending') && (!!flag('boss_due:undertow') || !!flag('boss_dead:maren')) },
];
function offerDueBosses(): void {
  if (busy() || encs.length || bossPending()) return;
  for (const d of DUE) {
    if (G.area?.id !== d.area || flag('boss_dead:' + d.id) || (d.id === 'undertow' && flag('undertow_down')) || !d.due?.()) continue;
    const at = BOSS_AT[d.id], pos = place(d.at, d.area) || (at ? { x: at[1], y: at[2] } : null);
    if (pos && !playerNear(pos.x, pos.y, d.r)) continue;
    try { G.audio?.music?.('boss'); } catch { /* optional */ }
    startBoss(d.id, d.then);
    return;
  }
}
function tickBosses(): void {
  const t = now();
  offerDueBosses();
  for (const id in bosses) {
    const b = bosses[id];
    if (t < b.checkT || G.area?.id !== b.area) continue;
    b.checkT = t + 2;
    // after a wipe the fight waits where it was: walk back in and it is there again
    if (!bossEnt(id) && !busy() && playerNear(b.x, b.y, 10)) { b.e = ensureBoss(id); if (b.e) emit('storyBoss', { bossId: id, def: 'boss_' + id, then: b.then, entity: b.e, again: true }); }
  }
}

export function tickEncounters(dt: number): void {
  for (const e of encs.slice()) tickEnc(e, dt);
  tickBosses();
}
export function resetEncounters(): void {
  encs.length = 0;
  for (const k in bosses) delete bosses[k];
  for (const k in barricades) delete barricades[k];
}
