// Time & environment: day/night clock, ambient colour, the Gloam (fog) field, lamp-lit map, burning ground.
import { G, clamp } from '../core/game';
import { SIM_DT, T_FLAMMABLE, T_WATER, type Area } from '../core/types';
import type { Ent } from './types';
import { S } from './state';
import { makeEntity, addEntity, query, isChar } from './world';
import { applyStatus } from './combat';

export const DAY_SECONDS = 720;          // a full day is 12 real minutes
const NIGHT_GLOAM = 0.64, DAY_GLOAM = 0.1;

// ------------------------------------------------------------------ clock + ambient
const AMB: [number, number][] = [
  [0, 0x3a3c66], [0.19, 0x3e4070], [0.25, 0xb08a94], [0.31, 0xf0dcc0], [0.5, 0xfff4e0], [0.66, 0xf8dcb4],
  [0.74, 0xe89a5e], [0.79, 0x8a5c86], [0.85, 0x46447c], [1, 0x3a3c66],
];
function ambientAt(t: number): number {
  let i = 1;
  while (i < AMB.length - 1 && AMB[i][0] < t) i++;
  const a = AMB[i - 1], b = AMB[i], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
  const r = ((a[1] >> 16) & 255) + (((b[1] >> 16) & 255) - ((a[1] >> 16) & 255)) * u;
  const g = ((a[1] >> 8) & 255) + (((b[1] >> 8) & 255) - ((a[1] >> 8) & 255)) * u;
  const bl = (a[1] & 255) + ((b[1] & 255) - (a[1] & 255)) * u;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}
function smooth(a: number, b: number, x: number): number { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
export function phaseOf(t: number): 'dawn' | 'day' | 'dusk' | 'night' {
  return t >= 0.82 || t < 0.2 ? 'night' : t < 0.3 ? 'dawn' : t < 0.7 ? 'day' : 'dusk';
}
export function isNight(): boolean { return G.env.tod >= 0.82 || G.env.tod < 0.2; }
/** Jump the clock (0..1). Emits the phase change on the next step. */
export function setTod(t: number): void { G.env.tod = ((t % 1) + 1) % 1; refreshEnv(); }

function refreshEnv(): void {
  const env = G.env, a = G.area, t = env.tod;
  env.ambient = a && a.ambient != null ? a.ambient : ambientAt(t);
  const night = Math.max(smooth(0.74, 0.88, t), 1 - smooth(0.16, 0.3, t));
  env.gloam = DAY_GLOAM + (NIGHT_GLOAM - DAY_GLOAM) * night;
}

// ------------------------------------------------------------------ fog + lit map
let fogCursor = 0, litT = 0;
function rebuildLit(a: Area): void {
  const lit = a.lit!, w = a.w, h = a.h;
  lit.fill(0);
  const es = a.entities;
  for (let k = 0; k < es.length; k++) {
    const e = es[k], l = e.light;
    if (!l || e.remove) continue;
    if (e.kind === 'player') { if (!e.player || !e.player.lanternOn || e.player.downed) continue; }
    else if (e.kind !== 'prop' && e.kind !== 'structure') continue;
    const r = l.radius * 0.85, r2 = r * r;
    const x0 = Math.max(0, Math.floor(e.x - r)), x1 = Math.min(w - 1, Math.floor(e.x + r));
    const y0 = Math.max(0, Math.floor(e.y - r)), y1 = Math.min(h - 1, Math.floor(e.y + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - e.x, dy = y + 0.5 - e.y;
      if (dx * dx + dy * dy <= r2) lit[y * w + x] = 1;
    }
  }
}
function relaxFog(a: Area): void {
  // a rolling window: the whole area is visited about every quarter second (bigger maps a little slower)
  const n = a.w * a.h, fog = a.fog, elev = a.elev, lit = a.lit!, g = G.env.gloam;
  const count = Math.min(n, Math.min(3000, Math.ceil(n / 30)));
  let i = fogCursor % n;
  for (let k = 0; k < count; k++) {
    const target = lit[i] ? 0 : clamp((g - elev[i] / 255) * 5, 0, 1);
    const f = fog[i];
    if (f !== target) {
      const nf = f + (target - f) * (target < f ? (lit[i] ? 0.4 : 0.12) : 0.07);
      fog[i] = Math.abs(nf - target) < 0.004 ? target : nf;
    }
    if (++i >= n) i = 0;
  }
  fogCursor = i;
}

// ------------------------------------------------------------------ burning ground
const MAX_FIRES = 160;
interface Fire { i: number; t: number; gen: number; ent: Ent }
const fires: Fire[] = [];
const burning = new Set<number>();
let fireArea: Area | null = null, fireT = 0, lastFireSfx = -9, igniteGen = 0;
const FBUF: Ent[] = [];

/** Set a flammable cell alight (grass, litter, planks …). Returns false if it cannot burn. */
export function igniteTile(a: Area, tx: number, ty: number): boolean {
  if (!a || a !== G.area || tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return false;
  if (fireArea !== a) clearFires();
  fireArea = a;
  const i = ty * a.w + tx, fl = a.flags[i];
  if (!(fl & T_FLAMMABLE) || (fl & T_WATER) || burning.has(i) || fires.length >= MAX_FIRES) return false;
  if (G.env.weather === 'rain' && igniteGen > 0) return false;
  const ent = makeEntity('fxobj', 'fire', tx + 0.5, ty + 0.5);
  ent.light = { radius: 2.8, color: 0xff9a4a, intensity: 0.85, flicker: 0.45, z: 0.4 }; ent.emissive = true; ent.mass = 0;
  addEntity(ent, a);
  fires.push({ i, t: G.rng.range(3.2, 5.2), gen: igniteGen, ent });
  burning.add(i);
  if (G.time.now - lastFireSfx > 0.3) { lastFireSfx = G.time.now; G.audio.play('fire_start', { x: tx + 0.5, y: ty + 0.5, vol: 0.5 }); }
  G.fx.burst('ember', tx + 0.5, ty + 0.5, 0.2, 6, { speed: 1.4, up: 2.2 });
  return true;
}
export function isBurning(a: Area, tx: number, ty: number): boolean { return a === fireArea && burning.has(ty * a.w + tx); }
export function clearFires(): void {
  for (let k = 0; k < fires.length; k++) fires[k].ent.remove = true;
  fires.length = 0; burning.clear(); fireArea = null;
}
function updateFires(): void {
  const a = G.area;
  if (!fires.length) return;
  if (fireArea !== a) { clearFires(); return; }
  // flames: cheap particles every few steps, staggered per cell
  const st = G.time.step;
  for (let k = 0; k < fires.length; k++) {
    if (((st + k * 5) & 15) !== 0) continue;
    const f = fires[k], x = (f.i % a.w) + 0.5, y = Math.floor(f.i / a.w) + 0.5;
    G.fx.burst('ember', x + G.rng.range(-0.35, 0.35), y + G.rng.range(-0.35, 0.35), 0.1, 2, { speed: 0.5, up: 2.4, life: 0.5 });
    if (((st + k * 5) & 63) === 0) G.fx.burst('smoke', x, y, 0.7, 1, { speed: 0.3, up: 1.4 });
  }
  fireT += SIM_DT;
  if (fireT < 0.25) return;
  fireT = 0;
  let burnt = false;
  for (let k = fires.length - 1; k >= 0; k--) {
    const f = fires[k], x = f.i % a.w, y = Math.floor(f.i / a.w);
    f.t -= 0.25;
    // anything standing in it catches
    const n = query(x + 0.5, y + 0.5, 0.45, FBUF);
    for (let j = 0; j < n; j++) { const t = FBUF[j]; if (isChar(t) && !(t.mob && t.mob.def.flags && t.mob.def.flags.flying) && t.iframes <= 0) applyStatus(t, 'burning'); }
    // spread: each generation is less eager, so a fire always dies out on its own
    const p = 0.055 * Math.pow(0.72, f.gen);
    if (f.t > 0.5 && G.env.weather !== 'rain') {
      igniteGen = f.gen + 1;
      if (G.rng.chance(p)) igniteTile(a, x + 1, y);
      if (G.rng.chance(p)) igniteTile(a, x - 1, y);
      if (G.rng.chance(p)) igniteTile(a, x, y + 1);
      if (G.rng.chance(p)) igniteTile(a, x, y - 1);
      igniteGen = 0;
    }
    if (f.t <= 0) {
      // burnt out: scorched earth that will not burn again
      const cinder = TILE_CINDER();
      if (cinder >= 0) { a.ground[f.i] = cinder; burnt = true; }
      a.flags[f.i] &= ~T_FLAMMABLE;
      f.ent.remove = true; burning.delete(f.i);
      fires[k] = fires[fires.length - 1]; fires.pop();
      G.fx.burst('smoke', x + 0.5, y + 0.5, 0.3, 3, { speed: 0.4, up: 1.2 });
    }
  }
  if (burnt) a.tilesVersion++;
}
let cinderId = -2;
function TILE_CINDER(): number {
  if (cinderId === -2) { cinderId = -1; for (let i = 0; i < G.tiles.length; i++) if (G.tiles[i].name === 'cinder') cinderId = G.tiles[i].id; }
  return cinderId;
}

// ------------------------------------------------------------------ per step
export function resetEnv(): void { fogCursor = 0; litT = 0; clearFires(); S.lastPhase = ''; refreshEnv(); }
/** Called when the current area changes: fires belong to the area that was left. */
export function envAreaChanged(): void { clearFires(); fogCursor = 0; litT = 0; refreshEnv(); const a = G.area; if (a && a.lit) rebuildLit(a); }

export function updateEnv(): void {
  const env = G.env, a = G.area;
  env.tod += SIM_DT / DAY_SECONDS;
  if (env.tod >= 1) { env.tod -= 1; S.day++; }
  if ((G.time.step & 7) === 0) refreshEnv();
  const ph = phaseOf(env.tod);
  if (ph !== S.lastPhase) {
    const first = S.lastPhase === '';
    S.lastPhase = ph;
    if (!first) G.events.emit('timeOfDay', { phase: ph });
  }
  if (!a) return;
  if (!a.lit || a.lit.length !== a.w * a.h) a.lit = new Uint8Array(a.w * a.h);
  litT -= SIM_DT;
  if (litT <= 0) { litT = 0.25; rebuildLit(a); }
  relaxFog(a);
  updateFires();
}
