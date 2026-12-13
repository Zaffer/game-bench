// Global game state container shared across modules.
import { clamp, lerp } from './util.js';
import { mix } from './gfx.js';

export const G = {
  level: null, overworld: null,
  entities: [], players: [], groundFx: [], airFx: [], textFx: [],
  time: 0, dt: 1 / 60, hitstop: 0, slowmo: 0, flash: 0, flashCol: '#fff',
  dayTime: 0.3, // 0..1 (0.25 dawn, 0.5 noon, 0.75 dusk, 0 midnight)
  lanternPower: 0.35,
  mode: 'boot', paused: false, menuOpen: null,
  save: null, // persistent profile (see save.js)
  rift: null, // active rift run state
  siege: null,
  net: null,
  nextId: 1,
  areaName: '', biome: 0,
  events: [], // queued UI/story events
  darkness() {
    const L = this.level;
    if (!L) return 0;
    if (L.kind !== 'overworld') return L.dark;
    // day/night curve: darkest at 0, light 0.3..0.7
    const t = this.dayTime;
    const day = clamp(Math.cos((t - 0.5) * Math.PI * 2) * 1.6 + 0.35, 0, 1);
    let d = (1 - day) * 0.72;
    if (this.biome === 4) d = Math.max(d, 0.5);
    if (this.siege) d = Math.max(d, 0.6);
    return d + (this.save && this.save.settings && this.save.settings.bright ? -0.15 : 0);
  },
  ambientTint() {
    const L = this.level;
    if (L.kind !== 'overworld') return L.tint || '#06040c';
    const t = this.dayTime;
    const dusk = clamp(1 - Math.abs(t - 0.78) * 10, 0, 1) + clamp(1 - Math.abs(t - 0.22) * 10, 0, 1);
    return mix('#0a0818', '#2a1020', clamp(dusk, 0, 1) * 0.6);
  },
};
export function newId() { return G.nextId++; }
