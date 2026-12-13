// Unified input: keyboard, mouse, touch (virtual stick + buttons), gamepad. Produces logical actions.
import { G } from './state.js';
import { clientToWorld } from './render.js';

export const ACTIONS = ['attack', 'dodge', 'skill1', 'skill2', 'skill3', 'skill4', 'flask', 'interact', 'pet', 'inv', 'skills', 'map', 'quests', 'pets', 'cards', 'pause', 'help', 'build'];
const KEYMAP = {
  KeyJ: 'attack', Space: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge', Digit1: 'skill1', Digit2: 'skill2', Digit3: 'skill3', Digit4: 'skill4',
  KeyQ: 'flask', KeyE: 'interact', KeyF: 'interact', KeyR: 'pet', KeyI: 'inv', Tab: 'inv', KeyK: 'skills', KeyM: 'map', KeyL: 'quests', KeyP: 'pets', KeyC: 'cards', Escape: 'pause', KeyH: 'help', KeyB: 'build',
  Numpad1: 'skill1', Numpad2: 'skill2', Numpad3: 'skill3', Numpad4: 'skill4', Enter: 'interact',
};
const MOVE_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
// standard gamepad mapping
const PADMAP = { 0: 'attack', 1: 'dodge', 2: 'interact', 3: 'flask', 4: 'skill1', 5: 'skill2', 6: 'skill3', 7: 'skill4', 8: 'map', 9: 'pause', 12: 'inv', 13: 'pet', 14: 'quests', 15: 'skills', 10: 'pets', 11: 'cards' };

export const Input = {
  held: {}, pressed: {}, // logical actions
  keys: {},
  mx: 0, my: 0,           // normalised move vector in SCREEN space
  mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false, pressed: false, rdown: false, shift: false, seen: false, over: true },
  aimStick: null,         // [x,y] screen-space from right stick, or null
  device: 'kb',           // last used: kb | mouse | touch | pad
  lastKbMove: -99,
  uiActive: false,        // an overlay is open: gameplay input suppressed, nav events generated
  nav: [],                // queued UI nav events: 'up','down','left','right','ok','back','tabL','tabR'
  stick: { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 },
  touchButtons: {},
  tap: null,              // {wx, wy} one-shot world tap (touch or classic click)
  padConnected: false,
  p2Pad: null,            // gamepad index reserved for the couch co-op partner (see coop.js); player one ignores it
  virtual: { mx: 0, my: 0, held: {}, pressed: {} }, // for agents/bots
};

function press(a) { if (!Input.held[a]) Input.pressed[a] = true; Input.held[a] = true; }
function release(a) { Input.held[a] = false; }
export function consume(a) { const v = !!Input.pressed[a]; Input.pressed[a] = false; return v; }
export function endFrame() { for (const k in Input.pressed) Input.pressed[k] = false; Input.mouse.pressed = false; Input.mouse.rpressed = false; Input.tap = null; Input.virtual.pressed = {}; }

let onFirstGesture = null;
export function initInput(canvas, opts = {}) {
  onFirstGesture = opts.onGesture || null;
  const gesture = () => { if (onFirstGesture) onFirstGesture(); };
  window.addEventListener('keydown', (e) => {
    gesture();
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (e.code === 'Escape') e.target.blur(); return; }
    Input.device = 'kb';
    if (Input.uiActive) {
      const n = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Escape: 'back', Backspace: 'back', KeyQ: 'tabL', KeyE: 'tabR' }[e.code];
      if (n) { Input.nav.push(n); e.preventDefault(); return; }
      // let menu hotkeys toggle their own menu closed
      const a = KEYMAP[e.code];
      if (a && ['inv', 'skills', 'map', 'quests', 'pets', 'cards', 'help'].includes(a) && !e.repeat) { Input.nav.push('hot:' + a); e.preventDefault(); }
      if (e.code === 'Tab') e.preventDefault();
      // nothing focused (e.g. after a click on the canvas): Enter/Space still activate the default button
      if ((e.code === 'Enter' || e.code === 'Space') && (!document.activeElement || document.activeElement === document.body || document.activeElement.tagName === 'CANVAS')) { Input.nav.push('ok'); e.preventDefault(); }
      return; // Enter/Space activate the focused button natively
    }
    if (MOVE_KEYS[e.code]) { Input.keys[e.code] = true; Input.lastKbMove = performance.now() / 1000; e.preventDefault(); return; }
    const a = KEYMAP[e.code];
    if (a) { if (!e.repeat) press(a); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    if (MOVE_KEYS[e.code]) Input.keys[e.code] = false;
    const a = KEYMAP[e.code]; if (a) release(a);
  });
  window.addEventListener('blur', () => { Input.keys = {}; Input.held = {}; Input.mouse.down = false; Input.stick.active = false; });

  // mouse
  canvas.addEventListener('mousedown', (e) => {
    gesture(); Input.device = 'mouse'; Input.mouse.seen = true;
    Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; Input.mouse.shift = e.shiftKey;
    if (e.button === 0) { Input.mouse.down = true; Input.mouse.pressed = true; }
    else if (e.button === 2) { Input.mouse.rdown = true; Input.mouse.rpressed = true; press('skill1'); }
    e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) Input.mouse.down = false; else if (e.button === 2) { Input.mouse.rdown = false; release('skill1'); } });
  window.addEventListener('mousemove', (e) => { Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; Input.mouse.shift = e.shiftKey; Input.mouse.seen = true; if (Input.device !== 'mouse' && (Math.abs(e.movementX) + Math.abs(e.movementY) > 2)) Input.device = Input.device === 'touch' ? 'touch' : 'mouse'; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // touch: left side = virtual stick, elsewhere on the canvas = tap (move / attack / interact)
  const stickEl = document.getElementById('stick'), knob = document.getElementById('stick-knob');
  const showStick = () => { if (!stickEl) return; const s = Input.stick; stickEl.style.display = s.active ? 'block' : 'none'; if (s.active) { stickEl.style.left = s.ox + 'px'; stickEl.style.top = s.oy + 'px'; knob.style.transform = `translate(${s.x * 38}px, ${s.y * 38}px)`; } };
  canvas.addEventListener('touchstart', (e) => {
    gesture(); Input.device = 'touch'; document.documentElement.classList.add('touch');
    for (const t of e.changedTouches) {
      if (!Input.stick.active && t.clientX < window.innerWidth * 0.45) {
        Object.assign(Input.stick, { active: true, id: t.identifier, ox: t.clientX, oy: t.clientY, x: 0, y: 0, t0: performance.now(), far: 0 });
      } else if (!Input.uiActive) {
        const [wx, wy] = clientToWorld(t.clientX, t.clientY);
        Input.tap = { wx, wy };
      }
    }
    showStick(); e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) if (Input.stick.active && t.identifier === Input.stick.id) {
      let dx = (t.clientX - Input.stick.ox) / 44, dy = (t.clientY - Input.stick.oy) / 44;
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      Input.stick.x = dx; Input.stick.y = dy; Input.stick.far = Math.max(Input.stick.far || 0, l);
    }
    showStick(); e.preventDefault();
  }, { passive: false });
  const tend = (e) => {
    for (const t of e.changedTouches) if (t.identifier === Input.stick.id) {
      const s = Input.stick;
      // while building, a quick tap on the stick's side of the screen is a tap on that tile, not a nudge of the stick
      if (G.building && s.active && !Input.uiActive && performance.now() - s.t0 < 300 && (s.far || 0) < 0.25) { const [wx, wy] = clientToWorld(s.ox, s.oy); Input.tap = { wx, wy }; }
      s.active = false; s.x = s.y = 0;
    }
    showStick();
  };
  canvas.addEventListener('touchend', tend); canvas.addEventListener('touchcancel', tend);

  // on-screen action buttons (data-act="attack" etc.)
  document.querySelectorAll('[data-act]').forEach((b) => {
    const a = b.dataset.act;
    const down = (e) => { gesture(); if (e.pointerType === 'touch') { Input.device = 'touch'; document.documentElement.classList.add('touch'); } press(a); b.classList.add('down'); e.preventDefault(); e.stopPropagation(); };
    const up = (e) => { release(a); b.classList.remove('down'); e.preventDefault(); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  window.addEventListener('gamepadconnected', () => { Input.padConnected = true; });
}

const padPrev = {};
let navRepeat = 0, navDir = null;
export function pollInput(dt) {
  // keyboard move
  let x = 0, y = 0;
  for (const k in MOVE_KEYS) if (Input.keys[k]) { x += MOVE_KEYS[k][0]; y += MOVE_KEYS[k][1]; }
  if (Input.stick.active) { x += Input.stick.x; y += Input.stick.y; }
  Input.aimStick = null;
  // gamepad
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let navX = 0, navY = 0;
  for (const p of pads) {
    if (!p || !p.connected || p.index === Input.p2Pad) continue;
    const dz = (v) => (Math.abs(v) < 0.22 ? 0 : v);
    const lx = dz(p.axes[0] || 0), ly = dz(p.axes[1] || 0), rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0);
    if (lx || ly) { x += lx; y += ly; Input.device = 'pad'; }
    if (Math.hypot(rx, ry) > 0.4) { Input.aimStick = [rx, ry]; Input.device = 'pad'; }
    navX += Math.abs(lx) > 0.6 ? Math.sign(lx) : 0; navY += Math.abs(ly) > 0.6 ? Math.sign(ly) : 0;
    for (let i = 0; i < p.buttons.length; i++) {
      const b = p.buttons[i].pressed || p.buttons[i].value > 0.4, key = p.index + ':' + i;
      if (b && !padPrev[key]) {
        Input.device = 'pad'; if (onFirstGesture) onFirstGesture();
        if (Input.uiActive) {
          const n = { 0: 'ok', 1: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 9: 'back', 4: 'tabL', 5: 'tabR', 8: 'back' }[i];
          if (n) Input.nav.push(n);
        } else if (PADMAP[i]) press(PADMAP[i]);
      } else if (!b && padPrev[key]) { if (PADMAP[i]) release(PADMAP[i]); }
      padPrev[key] = b;
    }
    break;
  }
  // stick-driven menu navigation with repeat
  if (Input.uiActive) {
    const d = navY < 0 ? 'up' : navY > 0 ? 'down' : navX < 0 ? 'left' : navX > 0 ? 'right' : null;
    if (d !== navDir) { navDir = d; navRepeat = 0.35; if (d) Input.nav.push(d); }
    else if (d) { navRepeat -= dt; if (navRepeat <= 0) { navRepeat = 0.13; Input.nav.push(d); } }
  }
  x += Input.virtual.mx; y += Input.virtual.my;
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  Input.mx = Input.uiActive ? 0 : x; Input.my = Input.uiActive ? 0 : y;
  for (const a in Input.virtual.held) if (Input.virtual.held[a]) Input.held[a] = true;
  for (const a in Input.virtual.pressed) if (Input.virtual.pressed[a]) Input.pressed[a] = true;
  if (Input.mouse.seen && G.map) { const w = clientToWorld(Input.mouse.x, Input.mouse.y); Input.mouse.wx = w[0]; Input.mouse.wy = w[1]; }
  if (Input.uiActive) { for (const a in Input.pressed) if (a !== 'pause') Input.pressed[a] = false; Input.mouse.pressed = false; Input.mouse.down = false; Input.tap = null; }
  document.documentElement.classList.toggle('pad', Input.device === 'pad');
}
export function kbMoveRecent() { return performance.now() / 1000 - Input.lastKbMove < 6; }
// convert a screen-space direction to a world-space unit direction
export function screenDirToWorld(sx, sy) {
  const wx = sx + sy * 2, wy = sy * 2 - sx; // inverse of iso projection (x-y, (x+y)/2)
  const l = Math.hypot(wx, wy) || 1;
  return [wx / l, wy / l];
}
// names of the control glyphs for prompts, by device
export function glyph(action) {
  const d = Input.device;
  const kb = { attack: 'J / Click', dodge: 'Space', skill1: '1', skill2: '2', skill3: '3', skill4: '4', flask: 'Q', interact: 'E', pet: 'R', inv: 'I', skills: 'K', map: 'M', quests: 'L', pets: 'P', cards: 'C', pause: 'Esc', build: 'B' };
  const pad = { attack: 'A', dodge: 'B', skill1: 'LB', skill2: 'RB', skill3: 'LT', skill4: 'RT', flask: 'Y', interact: 'X', pet: 'D-Down', inv: 'D-Up', skills: 'D-Right', map: 'Select', quests: 'D-Left', pause: 'Start' };
  if (d === 'pad') return pad[action] || '';
  if (d === 'touch') return '';
  return kb[action] || '';
}
