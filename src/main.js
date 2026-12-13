// Boot + main loop.
import { G } from './state.js';
import { initGfx, gfx, camera } from './gfx.js';
import { initInput, pollInput, endFrameInput, clearEdges, input, padsPressing } from './input.js';
import { initAudio, resumeAudio, setVolumes, playMusic } from './audio.js';
import { game } from './game.js';
import { ui } from './ui.js';
import './menus.js';
import './shops.js';
import { title } from './title.js';
import { loadSettings } from './save.js';
import { renderWorld } from './render.js';
import { agent } from './agent.js';
import { net } from './net.js';
import { pets } from './pets.js';
import { siege } from './siege.js';
import { ID } from './util.js';

const canvas = document.getElementById('game');
initGfx(canvas);
initInput(canvas);
G.settings = loadSettings();
initAudio(() => [camera.x, camera.y]);
setVolumes(G.settings.master, G.settings.sfx, G.settings.music);
const unlock = () => { resumeAudio(); if (G.mode === 'title') playMusic('title'); };
window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
window.addEventListener('touchstart', () => { if (G.mode === 'play' && !ui.touchOn) ui.enableTouch(); input.lastDevice = 'touch'; }, { passive: true });

const params = new URLSearchParams(location.search);
G.agentMode = params.has('agent');

let booted = false;
async function boot() {
  if (booted) return; booted = true;
  try { await Promise.race([document.fonts.load('10px Lantern'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
  document.getElementById('boot')?.remove();
  title.show();
  agent.init();
  last = performance.now();
  requestAnimationFrame(loop);
}
boot();

let last = 0, acc = 0, fpsT = 0, frames = 0;
const STEP = 1 / 60;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  frames++; fpsT += dt; if (fpsT >= 1) { G.fps = frames; frames = 0; fpsT = 0; }
  pollInput(dt);
  if (!G.agentMode || !agent.manual) step(dt);
  draw();
  requestAnimationFrame(loop);
}
export function step(dt) {
  acc += dt;
  let stepped = false;
  while (acc >= STEP) {
    acc -= STEP;
    tick(STEP);
    if (!stepped) { stepped = true; clearEdges(); }
  }
  if (G.paused) clearEdges();
}
export function tick(STEP) {
  if (G.mode === 'title') { title.update(STEP); return; }
  if (G.hitstop > 0) { G.hitstop -= STEP; return; }
  let sdt = STEP;
  if (G.slowmo > 0) { G.slowmo -= STEP; sdt *= 0.35; }
  if (!G.paused) {
    game.update(sdt);
    if (net.active) { net.tick(sdt); net.duelUpdate(); }
    if (G.buildMode) siege.buildInput();
    hotkeys();
  } else if (net.active) net.tick(sdt);
}
function draw() {
  if (G.mode === 'title') { if (G.level) renderWorld(gfx.ctx); ui.handleMenuInput(); endFrameInput(); return; }
  ui.handleMenuInput();
  game.render(gfx.ctx);
  ui.updateHud();
  endFrameInput();
}
function hotkeys() {
  if (ui.anyOpen) return;
  for (const p of G.players) {
    if (!p.local || !p.intent) continue;
    const it = p.intent;
    const args = { p };
    if (it.pause) { ui.open('menu', Object.assign(args, { tab: 'system' })); return; }
    if (it.inventory) { ui.open('menu', Object.assign(args, { tab: 'hero' })); return; }
    if (it.talents) { ui.open('menu', Object.assign(args, { tab: 'talents' })); return; }
    if (it.journal) { ui.open('menu', Object.assign(args, { tab: 'journal' })); return; }
    if (it.map) { ui.open('menu', Object.assign(args, { tab: 'map' })); return; }
    if (it.pet) pets.command(p);
  }
  // couch co-op drop-in: START on an unassigned pad
  const pr = padsPressing(9);
  for (const i of pr) {
    if (G.players.some((p) => p.local && p.slot === 1)) break;
    const c = G.players[0].ctrl;
    if (c.devices.includes('pad*') && c.primaryPad != null && c.primaryPad !== i) { ui.open('coopJoin', { dev: 'pad' + i }); break; }
    if (!c.devices.includes('pad*') || (c.primaryPad == null && input.lastDevice === 'kb')) { ui.open('coopJoin', { dev: 'pad' + i }); break; }
  }
}

// PWA service worker (relative scope)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {}));
}
window[ID] = { G, game, ui };
