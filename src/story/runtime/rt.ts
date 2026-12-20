// Story runtime — shared helpers: defensive access to parallel modules, the script queue, timers, places, items.
import { G } from '../../core/game';
import type { Entity } from '../../core/types';
import { PLACES, SCRIPTS, NPC_BY_ID, runScript } from '../index';
import type { StoryCtx } from '../index';

/** Loose view of G for modules written in parallel (world, bosses, progress, pets, home …). Always optional-chain. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const X = G as any;
export const RT = {
  /** tests: waits and fades resolve at once */
  fast: false,
  /** last "chapter complete" banner text (tests / agent API) */
  banner: '',
  /** scripts played, in order (dev + tests) */
  log: [] as string[],
};

export const emit = (name: string, payload: unknown): void => { X.events?.emit?.(name, payload); };
export const on = (name: string, fn: (p: any) => void): void => { X.events?.on?.(name, fn); };
export const flag = (k: string): number | string | boolean | undefined => G.flags[k];
export const now = (): number => G.time?.now || 0;
/** Pause a script: resolves after `s` seconds of real time OR of game time, whichever passes first — so a stepped
 *  (agent) game, where game time runs far ahead of the wall clock, never leaves a script asleep. */
export const sleep = (s: number): Promise<void> => (RT.fast || s <= 0 ? Promise.resolve() : new Promise(r => {
  let done = false; const fin = (): void => { if (!done) { done = true; r(); } };
  setTimeout(fin, s * 1000); later(s, fin);
}));

// ---------------------------------------------------------------- script queue (one script at a time, no duplicates)
let chain: Promise<void> = Promise.resolve();
const queued = new Set<string>();
let after: (() => void) | null = null;
export function onScriptEnd(fn: () => void): void { after = fn; }
export function isQueued(id: string): boolean { return queued.has(id); }
export function play(id: string, ctx: StoryCtx = {}): Promise<void> {
  if (!id || !SCRIPTS[id] || queued.has(id)) return chain;
  queued.add(id);
  chain = chain.then(async () => {
    RT.log.push(id);
    try { await runScript(id, ctx); } catch (e) { console.warn('[story] script failed: ' + id, e); }
    queued.delete(id);
    try { after?.(); } catch { /* objective refresh must never break the queue */ }
  });
  return chain;
}
/** Resolves when the queue has drained (tests). */
export async function idle(): Promise<void> {
  let c: Promise<void>;
  do { c = chain; await c; await new Promise(r => setTimeout(r, 0)); } while (c !== chain);
}
export const busy = (): boolean => queued.size > 0 || !!X.story?.busy;

// ---------------------------------------------------------------- sim-time timers (driven by tick)
const timers: { t: number; fn: () => void }[] = [];
export function later(s: number, fn: () => void): void { timers.push({ t: now() + s, fn }); }
export function runTimers(): void {
  const t = now();
  for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= t) { const f = timers[i].fn; timers.splice(i, 1); try { f(); } catch (e) { console.warn('[story] timer', e); } }
}
export function clearTimers(): void { timers.length = 0; }

// ---------------------------------------------------------------- places / entities
export interface Spot3 { area: string; x: number; y: number }
/** A story place id → where it really is: the world's POI wins over the bible's table. */
export function place(id: string, area?: string): Spot3 | null {
  const p = PLACES[id];
  let w: { x: number; y: number } | null = null;
  try { w = X.world?.poi?.(id) || null; } catch { w = null; }
  if (w && (!p || p.area === (area || p.area))) return { area: area || p?.area || G.area?.id || 'vale', x: w.x, y: w.y };
  return p ? { area: p.area, x: p.x + 0.5, y: p.y + 0.5 } : null;
}
export function objPos(id: string, fx: number, fy: number): { x: number; y: number } {
  let o: { x: number; y: number } | null = null;
  try { o = X.world?.object?.(id)?.obj || null; } catch { o = null; }
  return o && typeof o.x === 'number' ? { x: o.x + (Number.isInteger(o.x) ? 0.5 : 0), y: o.y + (Number.isInteger(o.y) ? 0.5 : 0) } : { x: fx + 0.5, y: fy + 0.5 };
}
export const alive = (e: Entity | null | undefined): e is Entity => !!e && !e.dead && !e.remove;
export function players(): Entity[] { return (G.players || []).filter(p => !p.remove); }
export function lead(): Entity | null { return players()[0] || null; }
export function playerNear(x: number, y: number, r: number): Entity | null {
  for (const p of players()) if (!p.dead && Math.hypot(p.x - x, p.y - y) <= r) return p;
  return null;
}
export function findEnt(pred: (e: Entity) => boolean): Entity | null {
  const es = G.area?.entities || [];
  for (let i = 0; i < es.length; i++) if (!es[i].remove && pred(es[i])) return es[i];
  return null;
}
export function npcEnt(id: string): Entity | null {
  let e: Entity | null = null;
  try { e = X.world?.npc?.(id) || null; } catch { e = null; }
  if (e) return e;
  const sprite = NPC_BY_ID[id]?.sprite;
  return findEnt(q => q.kind === 'npc' && ((q as any).tag === 'npc:' + id || q.def === id || q.def === 'npc_' + id || (!!sprite && q.sprite === sprite)));
}
/** Spawn a mob through the world (validated tile) or straight through the sim. Null if the def is unknown. */
export function spawnMob(def: string, x: number, y: number, opts: Record<string, unknown> = {}): Entity | null {
  let e: Entity | null = null;
  try { e = X.world?.spawnMob?.(def, x, y, opts) || null; } catch { e = null; }
  if (!e) { try { e = X.sim?.spawn?.(def, x, y, opts) || null; } catch { e = null; } }
  if (e && e.kind !== 'mob') { e.remove = true; return null; }
  return e;
}

// ---------------------------------------------------------------- items (src/progress owns inventory; flags are the fallback)
export function itemCount(id: string): number | null {
  for (const api of [X.progress, X.inv]) {
    for (const fn of ['count', 'itemCount', 'has']) {
      if (typeof api?.[fn] === 'function') { try { const v = api[fn](id); return typeof v === 'number' ? v : v ? 1 : 0; } catch { /* next */ } }
    }
  }
  const f = flag('item:' + id);
  return typeof f === 'number' ? f : null;
}
export function itemAdd(id: string, n: number, who?: Entity | null): void {
  const p = who || lead();
  for (const api of [X.progress, X.inv]) {
    const fn = n >= 0 ? api?.give || api?.addItem : api?.take || api?.removeItem;
    if (typeof fn === 'function') { try { fn.call(api, p, id, Math.abs(n)); return; } catch { /* fall through to flags */ } }
  }
  G.setFlag('item:' + id, Math.max(0, ((flag('item:' + id) as number) || 0) + n));
}
