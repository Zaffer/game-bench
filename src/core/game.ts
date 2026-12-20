// Global game context singleton + tiny utilities. Integrator-owned.
import type { Game, EventBus, GameEvents, Rng, Settings } from './types';

export function makeRng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => Math.floor(a + (b - a + 1) * next()),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

function makeBus(): EventBus {
  const m = new Map<string, Function[]>();
  return {
    on(type, fn) {
      let l = m.get(type); if (!l) m.set(type, (l = []));
      l.push(fn);
      return () => { const i = l!.indexOf(fn); if (i >= 0) l!.splice(i, 1); };
    },
    emit(type, payload) {
      const l = m.get(type); if (!l) return;
      for (let i = 0; i < l.length; i++) { try { l[i](payload); } catch (e) { console.error('[gloamwick] event handler error', type, e); } }
    },
  };
}

export const DEFAULT_SETTINGS: Settings = {
  volMaster: 0.8, volMusic: 0.6, volSfx: 0.9, difficulty: 'steady', damageNumbers: false, shake: 1,
  aimAssist: true, rumble: true, showFps: false, lowLatency: true, touchScale: 1, hints: true,
};

declare const __DEV__: boolean;

// Services are attached during boot (main.ts). Accessing them before boot is a bug.
export const G = {
  time: { now: 0, frame: 0, step: 0, paused: false, realNow: 0 },
  area: null as any, areas: {}, tiles: [], players: [],
  env: { tod: 0.5, ambient: 0xffffff, gloam: 0, fogColor: 0x8f86b8, weather: 'clear', wind: 1 },
  flags: {},
  setFlag(key: string, value: number | string | boolean) { if (G.flags[key] === value) return; G.flags[key] = value; G.events.emit('flag', { key, value }); },
  events: makeBus(),
  rng: makeRng(0x6c0a3),
  settings: { ...DEFAULT_SETTINGS },
  atlas: null as any,
  input: null as any, renderer: null as any, fx: null as any, view: null as any, audio: null as any, ui: null as any, sim: null as any, save: null as any,
  dev: typeof __DEV__ !== 'undefined' ? __DEV__ : false,
} as unknown as Game;

export function clamp(v: number, a: number, b: number): number { return v < a ? a : v > b ? b : v; }
export function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
export function angDiff(a: number, b: number): number { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
export function approach(v: number, target: number, maxDelta: number): number { return v < target ? Math.min(v + maxDelta, target) : Math.max(v - maxDelta, target); }
