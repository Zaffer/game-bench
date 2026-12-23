import { FISH } from './base/deep';
import { loadPack } from './core/pack';
import * as menus from './ui/menus';
import { Game } from './game';
import { load, S, save } from './core/save';
import { inp } from './core/input';
import { snd } from './core/audio';
import { ui, setPortraits } from './ui/ui';
import { syncLv, tickJobs } from './base/data';
import { openStation } from './base/stations';
import { pilot, mem } from './sim/pilot';
import { buildFor } from './ring';
import { MISSIONS, deepMission } from './sim/missions';
import type { MeshInfo } from './gfx/batch';
import { install } from './agent';
declare const PORTRAITS: string[], DEV: boolean;
async function boot() {
  load(); syncLv(); tickJobs(); const q = new URLSearchParams(location.search); const cv = document.getElementById('gl') as HTMLCanvasElement; const bar = document.querySelector('#load b') as HTMLElement | null; let got = 0; const prog = (n: number) => { got += n; if (bar) bar.style.width = Math.min(100, got / 7.2e4) + '%'; };
  inp.init(cv); document.body.dataset.dev = inp.dev; if (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches) inp.setDev('touch'); ui.init(); setPortraits(PORTRAITS);
  const meshes = new Map<string, MeshInfo>(); const [, bj] = await Promise.all([loadPack('./assets/models/', 'ships', meshes, prog), loadPack('./assets/models/', 'base', meshes, prog), snd.loadManifest(), document.fonts?.ready, Promise.all(['600 20px BS', '800 20px BS', 'italic 400 20px AS'].map(f => document.fonts?.load(f))).catch(() => { })]);
  const g = new Game(cv, meshes, bj); const ag = install(g); if (DEV) Object.assign(window, { __g: g, __S: S, __ui: ui, __open: (k: string) => openStation(g.base, k), __snd: snd, __inp: inp, __pilot: pilot, __mem: mem, __build: buildFor, __MIS: MISSIONS, __deep: deepMission, __menus: menus, __FISH: FISH }); const wake = () => { snd.unlock(); snd.preload(); if (snd.track && !snd.stems.length) { const t = snd.track; snd.track = ''; void snd.music(t); } }; for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake); let padWake = false;
  g.toTitle(); if (S.set.auto || S.set.tier < 0) g.autoTier(!q.has('manual')); else g.st.setTier(S.set.tier); document.getElementById('load')?.remove(); addEventListener('visibilitychange', () => { if (document.hidden) { save(true); if (g.mode === 'space' && !g.paused && !ui.top && !g.net?.on) g.pauseMenu(); void snd.ac?.suspend(); } else void snd.ac?.resume(); }); addEventListener('pagehide', () => save(true));
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !q.has('manual') && !q.has('nosw')) navigator.serviceWorker.register('./sw.js', { scope: './' }).then(() => navigator.serviceWorker.ready).then(r => { if (!(navigator as any).connection?.saveData) setTimeout(() => r.active?.postMessage('warm'), 25000); }).catch(() => { });
  if (q.has('join')) void import('./net').then(m => m.joinLink(g)); if (q.has('manual')) return; let last = performance.now(); const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; ag.tick(); if (ag.frozen) { if (!ag.busy) { inp.navq = []; g.frame(0); } return; } inp.poll(dt); if (!padWake && inp.dev === 'pad' && inp.navq.length) { padWake = true; wake(); } g.frame(dt); }; requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); const l = document.getElementById('load'); if (l) l.innerHTML = '<h2>The airlock is stuck</h2><p>This browser could not start WebGL 2. Try Chrome, with hardware acceleration on.</p>'; });
