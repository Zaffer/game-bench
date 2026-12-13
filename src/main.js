import { G } from './state.js';
import { initGfx, gfx, camera } from './gfx.js';
import { initInput, pollInput, endFrameInput, clearEdges, input } from './input.js';
import { initAudio, resumeAudio } from './audio.js';
import { game } from './game.js';
import { ui } from './ui.js';
import { newProfile, loadSettings } from './save.js';

const canvas = document.getElementById('game');
initGfx(canvas);
initInput(canvas);
G.settings = loadSettings();
initAudio(() => [camera.x, camera.y]);
document.fonts.load('10px Lantern').then(start, start);
function start() {
  document.getElementById('boot').remove();
  const q = new URLSearchParams(location.search);
  const prof = newProfile('Ash', q.get('c') || 'vanguard');
  game.start(prof);
  ui.buildHud();
  last = performance.now();
  requestAnimationFrame(loop);
}
let last = 0, acc = 0;
const STEP = 1 / 60;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  pollInput(dt);
  acc += dt;
  let stepped = false;
  while (acc >= STEP) {
    acc -= STEP;
    if (G.hitstop > 0) { G.hitstop -= STEP; continue; }
    let sdt = STEP;
    if (G.slowmo > 0) { G.slowmo -= STEP; sdt *= 0.35; }
    if (!G.paused) game.update(sdt);
    if (!stepped) { stepped = true; clearEdges(); }
  }
  if (G.paused) clearEdges();
  ui.handleMenuInput();
  game.render(gfx.ctx);
  ui.updateHud();
  endFrameInput();
  requestAnimationFrame(loop);
}
window.G = G;
