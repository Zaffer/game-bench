// ENDGAME: the Undertow. A stair opens in the Hollow once the chapter is done (flag `unlock:undertow`).
// A descent is a push-your-luck run: every floor cleared adds wax to the HAUL, which is only yours for certain once you
// climb out (a rope hangs by every floor's entry). Fall and the tide keeps half of the haul and half of your purse.
// Lasting rewards: a free kindling for each new deepest floor; every 4th floor is a warden, and a fallen warden leaves a
// stair you can start from next time. Floors toughen with depth (more health, elites from depth 3).
import { G } from '../core/game';
declare const __DEV__: boolean;
import type { Entity } from '../core/types';
import { makeElite, type EliteMod } from '../ai/index';
import { advanceLead, registerHook } from '../story/runner';
import { play } from '../story/runtime/rt';
import type { WorldRt } from '../world/runtime';
import { MOUTH } from '../world/runtime';

interface Run { depth: number; haul: number; cleared: number; start: number }
const st = { best: 0, checkpoint: 0, runs: 0, banked: 0, run: null as Run | null };
let purse = 0, installed = false, toughened = new WeakSet<Entity>();
const world = (): WorldRt => G.world as unknown as WorldRt;
const flag = (k: string): unknown => G.flags[k];
const open = (): boolean => !!flag('unlock:undertow') || !!flag('endgame');
const MODS: EliteMod[] = ['kindled', 'bulwark', 'veiled', 'splitting'];

/** wax a cleared floor adds to the haul */
export function floorReward(depth: number): number { return 40 + depth * 20 + (depth % 4 === 0 ? 150 : 0); }
export function undertowState(): { best: number; checkpoint: number; runs: number; banked: number; run: Run | null } { return { ...st, run: st.run ? { ...st.run } : null }; }
/** one line for the HUD tracker (the story runtime shows it once the endgame is open) */
export function undertowObjective(): { run: boolean; text: string } {
  const r = st.run;
  if (r && G.area && G.area.id === 'undertow') {
    const left = world().hostilesLeft ? world().hostilesLeft() : 0;
    const warden = r.depth % 4 === 0;
    return { run: true, text: `Undertow, depth ${r.depth}: ${left > 0 || warden && !r.cleared ? (warden ? 'put the warden down' : 'clear the floor') : 'take the stair down'}  (haul ${r.haul} wax: climb out to keep it)` };
  }
  return { run: false, text: st.best > 0 ? `Go deeper into the Undertow, below the Hollow (deepest: ${st.best})` : 'The valley is yours to walk. A stair has opened in the Hollow: the Undertow' };
}

function pay(n: number): void {
  if (n <= 0) return;
  const inv = G.progress as unknown as { give?: (who: Entity | null, item: string, n: number) => void };
  if (inv && inv.give) inv.give(null, 'wax', n); else for (const p of G.players) if (p.player) p.player.wax += n;
  st.banked += n;
}
function syncMouth(): void {
  try { world().setObjectActive('undertow_mouth', open()); } catch { /* world not built yet */ }
  if (open()) { advanceLead('undertow', 'open'); if (st.runs > 0) advanceLead('undertow', 'descended'); if (st.checkpoint > 0) advanceLead('undertow', 'warden'); }
  G.setFlag('undertow_cp', st.checkpoint); G.setFlag('undertow_best', st.best);
}
function enter(depth: number): void {
  st.run = { depth, haul: 0, cleared: 0, start: depth };
  st.runs++;
  advanceLead('undertow', 'descended');
  purse = 0;
  void world().enterUndertow(depth, ((Math.random() * 1e6) | 0) + 1).then(() => arrive());
}
function arrive(): void {
  const r = st.run; if (!r) return;
  toughened = new WeakSet();
  const warden = r.depth % 4 === 0;
  G.ui.toast(warden ? `Depth ${r.depth}. Something keeps this floor.` : `Depth ${r.depth}. Deepest: ${Math.max(st.best, r.depth - 1)}. Haul: ${r.haul} wax.`, { kind: 'info', ms: 4200 });
}
/** the party used a cleared floor's stair */
function descend(depth: number): void {
  const r = st.run || (st.run = { depth, haul: 0, cleared: 0, start: depth });
  const gain = floorReward(depth);
  r.haul += gain; r.cleared++;
  if (depth > st.best) {
    st.best = depth;
    const pr = G.progress as unknown as { grantKindling?: (n: number) => void };
    if (pr && pr.grantKindling) { pr.grantKindling(1); G.ui.toast(`New deepest floor: ${depth}. A free kindling.`, { icon: 'icon/flame_pip', kind: 'good', ms: 4200 }); }
  }
  if (depth % 4 === 0 && depth > st.checkpoint) { st.checkpoint = depth; advanceLead('undertow', 'warden'); G.ui.toast("The warden's stair will remember you.", { kind: 'lore', ms: 4200 }); }
  G.ui.toast(`Depth ${depth} cleared: +${gain} wax to the haul (${r.haul}).`, { icon: 'icon/wax', kind: 'good', ms: 3600 });
  G.setFlag('undertow_cp', st.checkpoint); G.setFlag('undertow_best', st.best);
  r.depth = depth + 1; r.cleared = 0;
  void world().enterUndertow(r.depth, world().undertow ? world().undertow!.seed : 1).then(() => arrive());
}
function settle(): void { try { (G.bosses as unknown as { reset?: () => void })?.reset?.(); } catch { /* optional */ } try { world().setSpawningEnabled(true); } catch { /* optional */ } }
function surface(): Promise<void> { return world().travel('vale', { x: MOUTH.x + 1.2, y: MOUTH.y + 1.2 }); }
function climbOut(): void {
  const r = st.run; st.run = null;
  const haul = r ? r.haul : 0, deep = r ? r.depth - 1 : 0;
  settle();
  void surface().then(() => {
    pay(haul);
    G.ui.banner('Out of the Undertow', haul > 0 ? `Reached depth ${deep}. ${haul} wax carried up. Deepest: ${st.best}` : 'Nothing carried up. It will keep.', { kind: 'victory', ms: 6000 });
    G.audio.play('quest_done');
    G.save.save(true);
  });
}
/** the party fell below: they wake at their waylamp; the tide keeps half of the haul and half of the purse */
function fell(): void {
  const r = st.run; if (!r) return;
  st.run = null; settle();
  const keep = Math.floor(r.haul / 2) + Math.floor(purse / 2);
  // the spill itself lies on a floor that no longer exists
  const es = G.area ? G.area.entities : [];
  for (let i = 0; i < es.length; i++) if (es[i].pickup && es[i].pickup!.item === 'wax_lost') es[i].remove = true;
  pay(keep);
  G.ui.toast(`The Undertow put you back out at depth ${r.depth}. The tide kept half: ${keep} wax came up with you.`, { kind: 'bad', ms: 7000 });
  G.save.save(true);
}
function tick(): void {
  const r = st.run;
  if (!r || !G.area || G.area.id !== 'undertow') return;
  let w = 0;
  for (const p of G.players) if (p.player && p.player.wax > w) w = p.player.wax;
  if (w > 0) purse = w;
  // deeper floors hit back: more health per depth, and from depth 3 some of them are elite
  const es = G.area.entities, d = r.depth;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (!e.mob || e.dead || toughened.has(e) || e.team === 0 || e.team === 1 || e.team === 4) continue;
    toughened.add(e);
    const boss = e.def.startsWith('boss_');
    const k = boss ? 1 + 0.2 * ((d >> 2) - 1) : 1 + 0.07 * (d - 1);
    if (k > 1) { e.maxHp = Math.round(e.maxHp * k); e.hp = e.maxHp; }
    if (!boss && d >= 3 && Math.random() < Math.min(0.4, 0.05 * (d - 1))) makeElite(e, MODS[(Math.random() * Math.min(MODS.length, d - 1)) | 0]);
  }
  if (d % 4 === 0 && !r.cleared && world().hostilesLeft() === 0 && es.some(e => e.def.startsWith('boss_') && e.dead)) r.cleared = 1;
}

export function initEndgame(): void {
  if (installed) return;
  installed = true;
  const ev = G.events as unknown as { on(t: string, f: (p: any) => void): void };
  G.save.register('endgame', {
    serialize: () => ({ best: st.best, checkpoint: st.checkpoint, runs: st.runs, banked: st.banked }),
    deserialize(data: unknown) {
      const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
      const n = (k: string): number => (typeof d[k] === 'number' ? (d[k] as number) : 0);
      st.best = n('best'); st.checkpoint = n('checkpoint'); st.runs = n('runs'); st.banked = n('banked'); st.run = null;
    },
    reset() { st.best = st.checkpoint = st.runs = st.banked = 0; st.run = null; },
  });
  world().onUndertowExit = descend;
  ev.on('objectUse', (p: { obj: Record<string, unknown>; player: Entity }) => {
    const u = p && p.obj ? p.obj.undertow : null;
    if (u === 'climb') climbOut();
    else if (u === 'mouth' && open()) void play('undertow_mouth', { player: p.player });
  });
  registerHook('undertow_enter', a => { enter(a && a.from === 'checkpoint' && st.checkpoint > 0 ? st.checkpoint + 1 : 1); });
  ev.on('flag', (p: { key: string }) => { if (p && (p.key === 'unlock:undertow' || p.key === 'endgame')) syncMouth(); });
  ev.on('areaLoaded', (p: { id: string }) => { if (p && p.id === 'vale') syncMouth(); });
  ev.on('playerJoin', () => syncMouth());
  ev.on('respawn', () => fell());
  const sim = G.sim as unknown as { step(): void };
  const step = sim.step.bind(sim); let n = 0;
  sim.step = () => { step(); if (++n >= 30) { n = 0; tick(); } };
  if (typeof __DEV__ !== 'undefined' && __DEV__ && G.dev && typeof window !== 'undefined') {
    const dbg = (window as unknown as { __dbg?: Record<string, unknown> }).__dbg;
    if (dbg) dbg.endgame = { st, enter, descend, climbOut, undertowObjective };
  }
}
