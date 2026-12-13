// Unified input: keyboard+mouse, up to 4 gamepads, touch. Produces per-player intents and menu events.
import { screenDirToWorld } from './util.js';

const keys = new Set();
const keysPressed = new Set();
const mouse = { x: 0, y: 0, l: false, r: false, lp: false, rp: false, moved: false, wheel: 0, inside: false };
export const input = {
  keys, mouse, lastDevice: 'kb', // 'kb' | 'pad' | 'touch'
  pads: [], padPrev: [],
  touch: { stick: null, buttons: {}, pressed: {}, active: false },
  menuEvents: [], // {type:'up'|'down'|'left'|'right'|'ok'|'back'|'tabL'|'tabR'|'menu', dev}
  textFocus: false,
  canvasRect: null, viewW: 480, viewH: 270,
  agent: null, // agent-API override intents per player
};

const KEYMAP = {
  attack: ['KeyJ'], skill1: ['Digit1', 'KeyK'], skill2: ['KeyQ', 'Digit2'], skill3: ['KeyE', 'Digit3'], skill4: ['KeyR', 'Digit4'],
  dodge: ['Space', 'ShiftLeft', 'ShiftRight'], interact: ['KeyF'], flare: ['KeyC'], flask: ['KeyV'],
  pause: ['Escape', 'KeyP'], map: ['Tab', 'KeyM'], inventory: ['KeyI'], talents: ['KeyT'], journal: ['KeyL'], pet: ['KeyG'],
};
export const KEY_LABEL = {
  attack: 'LMB', skill1: 'RMB', skill2: 'Q', skill3: 'E', skill4: 'R', dodge: 'Space', interact: 'F', flare: 'C', flask: 'V',
  pause: 'Esc', map: 'M', inventory: 'I', talents: 'T', journal: 'L', pet: 'G',
};
export const PAD_LABEL = {
  attack: 'A', skill1: 'X', skill2: 'Y', skill3: 'RB', skill4: 'RT', dodge: 'B', interact: 'A', flare: 'LT', flask: 'LB',
  pause: '≡', map: '□', inventory: '↑', talents: '→', journal: '←', pet: '↓',
};
// standard gamepad mapping indices
const PB = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const PADMAP = { attack: [PB.A], skill1: [PB.X], skill2: [PB.Y], skill3: [PB.RB], skill4: [PB.RT], dodge: [PB.B], flare: [PB.LT], flask: [PB.LB], interact: [PB.A, PB.RS],
  pause: [PB.START], map: [PB.BACK], inventory: [PB.UP], talents: [PB.RIGHT], journal: [PB.LEFT], pet: [PB.DOWN] };

export function label(action) {
  if (input.lastDevice === 'pad') return PAD_LABEL[action];
  if (input.lastDevice === 'touch') return '';
  return KEY_LABEL[action];
}

function menuEvent(type, dev) { input.menuEvents.push({ type, dev }); }

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (input.textFocus) { if (e.code === 'Escape') menuEvent('back', 'kb'); return; }
    if (!keys.has(e.code)) {
      keysPressed.add(e.code);
      const c = e.code;
      if (c === 'ArrowUp' || c === 'KeyW') menuEvent('up', 'kb');
      else if (c === 'ArrowDown' || c === 'KeyS') menuEvent('down', 'kb');
      else if (c === 'ArrowLeft' || c === 'KeyA') menuEvent('left', 'kb');
      else if (c === 'ArrowRight' || c === 'KeyD') menuEvent('right', 'kb');
      else if (c === 'Enter' || c === 'Space' || c === 'NumpadEnter') menuEvent('ok', 'kb');
      else if (c === 'Escape' || c === 'Backspace') menuEvent('back', 'kb');
      else if (c === 'KeyQ' || c === 'PageUp') menuEvent('tabL', 'kb');
      else if (c === 'KeyE' || c === 'PageDown') menuEvent('tabR', 'kb');
    }
    keys.add(e.code);
    input.lastDevice = 'kb';
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; });
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width * input.viewW;
    mouse.y = (e.clientY - r.top) / r.height * input.viewH;
  };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pos(e); mouse.moved = true; mouse.inside = true;
    if (input.lastDevice !== 'kb' && (Math.abs(e.movementX) + Math.abs(e.movementY) > 3)) input.lastDevice = 'kb';
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    pos(e); input.lastDevice = 'kb';
    if (e.button === 0) { mouse.l = true; mouse.lp = true; }
    if (e.button === 2) { mouse.r = true; mouse.rp = true; }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (e.button === 0) mouse.l = false;
    if (e.button === 2) mouse.r = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => { mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  window.addEventListener('gamepadconnected', () => { input.lastDevice = 'pad'; });
}

const DEAD = 0.22;
function stick(x, y) {
  const m = Math.hypot(x, y);
  if (m < DEAD) return [0, 0];
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
  return [x * k, y * k];
}

let repeatT = {};
export function pollInput(dt) {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  const menuPrev = input.pads.map((p) => p && p.buttons.slice());
  const pads = [];
  for (let i = 0; i < 4; i++) {
    const g = gps[i];
    if (!g || !g.connected) { pads[i] = null; continue; }
    const buttons = g.buttons.map((b) => b.pressed || b.value > 0.5);
    const [lx, ly] = stick(g.axes[0] || 0, g.axes[1] || 0);
    const [rx, ry] = stick(g.axes[2] || 0, g.axes[3] || 0);
    pads[i] = { buttons, lx, ly, rx, ry, raw: g };
    if (buttons.some((b) => b) || lx || ly || rx || ry) input.lastDevice = 'pad';
  }
  input.pads = pads;
  // menu events from pads (with key repeat for directions)
  for (let i = 0; i < 4; i++) {
    const p = pads[i]; if (!p) continue;
    const prev = menuPrev[i] || [];
    const pr = (b) => p.buttons[b] && !prev[b];
    if (pr(PB.A)) menuEvent('ok', 'pad' + i);
    if (pr(PB.B)) menuEvent('back', 'pad' + i);
    if (pr(PB.LB)) menuEvent('tabL', 'pad' + i);
    if (pr(PB.RB)) menuEvent('tabR', 'pad' + i);
    if (pr(PB.START)) menuEvent('menu', 'pad' + i);
    const dirs = { up: p.buttons[PB.UP] || p.ly < -0.6, down: p.buttons[PB.DOWN] || p.ly > 0.6, left: p.buttons[PB.LEFT] || p.lx < -0.6, right: p.buttons[PB.RIGHT] || p.lx > 0.6 };
    for (const d in dirs) {
      const k = i + d;
      if (dirs[d]) {
        if (repeatT[k] === undefined) { repeatT[k] = 0.38; menuEvent(d, 'pad' + i); }
        else { repeatT[k] -= dt; if (repeatT[k] <= 0) { repeatT[k] = 0.11; menuEvent(d, 'pad' + i); } }
      } else delete repeatT[k];
    }
  }
}

// called once a simulation step has consumed the edge-triggered inputs
export function clearEdges() {
  keysPressed.clear();
  mouse.lp = mouse.rp = false;
  for (const k in input.touch.pressed) input.touch.pressed[k] = false;
  input.padPrev = input.pads.map((p) => p && p.buttons.slice());
}
export function endFrameInput() {
  mouse.wheel = 0;
  input.menuEvents.length = 0;
}

export const kd = (code) => keys.has(code);
export const kp = (code) => keysPressed.has(code);
const anyKey = (arr, fn) => arr.some(fn);

// Device sets: player 0 starts with ['kb','touch','pad*']; couch co-op assigns a pad (or kb) exclusively.
export function makeController(devices) {
  return { devices, aimMode: 'auto' };
}

// Returns an intent object for a controller (world-space move/aim vectors)
export function readIntent(ctrl, camera, playerPos) {
  const it = { mx: 0, my: 0, ax: 0, ay: 0, aimSet: false, attack: false, attackP: false, skill: [false, false, false, false], skillHeld: [false, false, false, false],
    dodge: false, interact: false, flare: false, flask: false, pause: false, map: false, inventory: false, talents: false, journal: false, pet: false };
  const devs = ctrl.devices;
  let sx = 0, sy = 0;
  if (devs.includes('kb')) {
    if (kd('KeyW') || kd('ArrowUp')) sy -= 1;
    if (kd('KeyS') || kd('ArrowDown')) sy += 1;
    if (kd('KeyA') || kd('ArrowLeft')) sx -= 1;
    if (kd('KeyD') || kd('ArrowRight')) sx += 1;
    const P = (a) => anyKey(KEYMAP[a], kp), D = (a) => anyKey(KEYMAP[a], kd);
    it.attack = D('attack') || mouse.l; it.attackP = P('attack') || mouse.lp;
    it.skill[0] = P('skill1') || mouse.rp; it.skillHeld[0] = D('skill1') || mouse.r;
    it.skill[1] = P('skill2'); it.skillHeld[1] = D('skill2');
    it.skill[2] = P('skill3'); it.skillHeld[2] = D('skill3');
    it.skill[3] = P('skill4'); it.skillHeld[3] = D('skill4');
    it.dodge = P('dodge'); it.interact = P('interact'); it.flare = P('flare'); it.flask = P('flask');
    it.pause = P('pause'); it.map = P('map'); it.inventory = P('inventory'); it.talents = P('talents'); it.journal = P('journal'); it.pet = P('pet');
    if (input.lastDevice === 'kb' && mouse.inside && camera && playerPos) {
      const [wx, wy] = camera.screenToWorld(mouse.x, mouse.y);
      it.ax = wx - playerPos.x; it.ay = wy - playerPos.y; it.aimSet = true; it.mouseAim = true;
    }
  }
  for (const d of devs) {
    if (!d.startsWith('pad')) continue;
    const idxs = d === 'pad*' ? [0, 1, 2, 3] : [+d.slice(3)];
    for (const i of idxs) {
      const p = input.pads[i]; if (!p) continue;
      if (ctrl.excludePads && ctrl.excludePads.includes(i)) continue;
      if (d === 'pad*') {
        if (ctrl.primaryPad != null && ctrl.primaryPad !== i) continue;
        if (ctrl.primaryPad == null && (p.buttons.some((b) => b) || p.lx || p.ly || p.rx || p.ry)) ctrl.primaryPad = i;
      }
      const prev = input.padPrev[i] || [];
      const D = (a) => PADMAP[a].some((b) => p.buttons[b]);
      const P = (a) => PADMAP[a].some((b) => p.buttons[b] && !prev[b]);
      if (p.lx || p.ly) { sx += p.lx; sy += p.ly; }
      if (p.rx || p.ry) { const [ax, ay] = screenDirToWorld(p.rx, p.ry); it.ax = ax; it.ay = ay; it.aimSet = true; it.mouseAim = false; }
      it.attack ||= D('attack'); it.attackP ||= P('attack');
      for (let s = 0; s < 4; s++) { it.skill[s] ||= P('skill' + (s + 1)); it.skillHeld[s] ||= D('skill' + (s + 1)); }
      it.dodge ||= P('dodge'); it.interact ||= p.buttons[PB.RS] && !prev[PB.RS]; it.interactA = it.interactA || P('attack');
      it.flare ||= P('flare'); it.flask ||= P('flask'); it.pause ||= P('pause'); it.map ||= P('map');
      it.inventory ||= P('inventory'); it.talents ||= P('talents'); it.journal ||= P('journal'); it.pet ||= P('pet');
    }
  }
  if (devs.includes('touch')) {
    const t = input.touch;
    if (t.stick) { sx += t.stick.x; sy += t.stick.y; }
    const b = t.buttons, pr = t.pressed;
    it.attack ||= !!b.attack; it.attackP ||= !!pr.attack;
    for (let s = 0; s < 4; s++) { it.skill[s] ||= !!pr['skill' + (s + 1)]; it.skillHeld[s] ||= !!b['skill' + (s + 1)]; }
    it.dodge ||= !!pr.dodge; it.interact ||= !!pr.interact; it.flare ||= !!pr.flare; it.flask ||= !!pr.flask; it.pause ||= !!pr.pause; it.map ||= !!pr.map; it.pet ||= !!pr.pet;
  }
  const m = Math.hypot(sx, sy);
  if (m > 1) { sx /= m; sy /= m; }
  const [wx, wy] = screenDirToWorld(sx, sy);
  it.mx = wx; it.my = wy;
  return it;
}

export function padRumble(devs, strong = 0.5, weak = 0.5, ms = 80) {
  for (let i = 0; i < 4; i++) {
    const p = input.pads[i]; if (!p) continue;
    if (!devs.includes('pad*') && !devs.includes('pad' + i)) continue;
    const a = p.raw.vibrationActuator;
    if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }
}

// Which pad indices pressed START this frame (for couch co-op join)
export function padsPressing(btn = PB.START) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    const p = input.pads[i]; if (!p) continue;
    const prev = input.padPrev[i] || [];
    if (p.buttons[btn] && !prev[btn]) out.push(i);
  }
  return out;
}
export { PB };
