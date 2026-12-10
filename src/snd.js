// Thin audio facade so the game never depends on WebAudio being available.
import { G } from './state.js';
let S = null;
export async function loadAudio() {
  try { const m = await import('./audio.js'); S = m.Sound; applyVolumes(); } catch (e) { console.warn('audio unavailable', e); }
}
export function applyVolumes() { if (!S) return; S.setVolume('master', G.settings.master); S.setVolume('music', G.settings.music); S.setVolume('sfx', G.settings.sfx); }
export function audioInit() { if (S) S.init(); }
export function sfx(name, opts) { if (S && !G.muteSfx) S.sfx(name, opts); }
// positional sfx: quieter with distance from the player, panned by screen x
export function sfxAt(name, x, y, opts = {}) {
  if (!S || G.muteSfx) return;
  const p = G.player; if (!p) return S.sfx(name, opts);
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d > 16) return;
  S.sfx(name, { ...opts, vol: (opts.vol ?? 1) * Math.max(0.12, 1 - d / 16), pan: Math.max(-1, Math.min(1, (dx - dy) / 12)) });
}
let curMusic = null;
export function music(track) { if (track === curMusic) return; curMusic = track; if (S) S.music(track); }
export function stinger(name) { if (S) S.stinger(name); }
export function audioSuspend(on) { if (S) on ? S.suspend() : S.resume(); }
export function currentMusic() { return curMusic; }
