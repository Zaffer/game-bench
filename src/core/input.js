// BAD PENNY — unified input: keyboard+mouse, gamepads (2 players), touch twin-stick, agent virtual pad.
// Polled once at the top of every frame. Edge actions are latched (xxxQ) until the sim consumes them.
import { S } from './save.js';

function mkPlayer(i) {
  return {
    index: i, active: i === 0, device: i === 0 ? 'kbm' : 'pad', padIndex: -1,
    mx: 0, my: 0, ax: 1, ay: 0, aimMag: 0, aimScreen: null,
    fire: false, alt: false, tether: false,
    kickQ: false, ventQ: false, tetherQ: false, interactQ: false, zoomStep: 0, zoom: 0,
    _prev: {},
  };
}

const keys = new Set();
const mouse = { x: 0, y: 0, l: false, r: false, m: false, moved: 0, wheel: 0 };
const touch = { move: null, aim: null, btn: { kick: false, tether: false, vent: false, alt: false }, tetherOn: false };
const padJoined = new Set();
const uiRepeat = {};
let uiQueue = [];
let touchRoot = null;

export const input = {
  players: [mkPlayer(0), mkPlayer(1)],
  mode: 'ui',            // 'ui' | 'game'
  lastDevice: 'kbm',     // 'kbm' | 'pad' | 'touch'
  uiHandler: null,       // fn(ev, playerIndex)
  onDeviceChange: null,
  onAnyInput: null,      // first gesture hook (audio unlock)
  agent: null,           // {mx,my,ax,ay,fire,alt,tether,kick,vent} virtual pad for P1 when set
  mouse, keys,
  padCount: 0,

  init(canvas) {
    const any = () => { if (this.onAnyInput) this.onAnyInput(); };
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'TEXTAREA' || (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox'))) { if (e.code === 'Escape') e.target.blur(); return; }
      // Enter is ours too: the browser's own button activation would fire alongside the nav 'ok' (a toggle would flip twice)
      if (['Tab', 'Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      // menu keys act synchronously, in press order: Down then Enter can never land on the old focus
      const fire = (ev) => { if (this.uiHandler) this.uiHandler(ev, 0); else uiQueue.push([ev, 0]); };
      if (e.repeat) { const ev = KEY_UI[e.code]; if (ev && this.mode === 'ui' && 'up down left right'.includes(ev)) fire(ev); return; }
      keys.add(e.code); this._dev('kbm'); any();
      const ev = KEY_UI[e.code];
      if (this.mode === 'ui') { if (ev) fire(ev); }
      else {
        const p = this.players[0];
        if (e.code === 'Space' || e.code === 'ShiftLeft') p.kickQ = true;
        if (e.code === 'KeyF' || e.code === 'KeyQ') p.ventQ = true;
        if (e.code === 'KeyR') p.interactQ = true;
        if (e.code === 'KeyZ') p.zoomStep = 1;
        if (e.code === 'Escape' || e.code === 'KeyP') uiQueue.push(['start', 0]);
      }
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = mouse.m = false; });
    addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = performance.now(); if (this.lastDevice !== 'kbm' && (Math.abs(e.movementX) + Math.abs(e.movementY) > 3)) this._dev('kbm'); });
    addEventListener('mousedown', (e) => {
      any(); if (e.pointerType === 'touch') return;
      if (this.mode !== 'game') return;
      if (e.button === 0) mouse.l = true; if (e.button === 2) { mouse.r = true; this.players[0].tetherQ = true; } if (e.button === 1) { mouse.m = true; e.preventDefault(); }
      this._dev('kbm');
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; if (e.button === 1) mouse.m = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (this.mode === 'game') mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('gamepadconnected', () => {});
    addEventListener('gamepaddisconnected', (e) => { padJoined.delete(e.gamepad.index); });
    this._initTouch(any);
    // phones/tablets: show touch glyphs before the first touch ever lands
    try { if (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches) { this.lastDevice = 'touch'; document.documentElement.dataset.device = 'touch'; } } catch {}
  },

  _dev(d) { if (this.lastDevice !== d) { this.lastDevice = d; document.documentElement.dataset.device = d; if (this.onDeviceChange) this.onDeviceChange(d); } },

  setMode(m) {
    this.mode = m;
    if (m !== 'game') { mouse.l = mouse.r = mouse.m = false; for (const p of this.players) { p.fire = p.alt = p.tether = false; p.mx = p.my = 0; p.kickQ = p.ventQ = p.tetherQ = p.interactQ = false; } }
    if (touchRoot) touchRoot.classList.toggle('on', m === 'game' && this.lastDevice === 'touch');
    uiQueue = [];
  },

  /** Read devices; fill players[]; dispatch UI events. Call once per frame, first thing. */
  poll(now) {
    const pads = [];
    const raw = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of raw) if (g && g.connected && g.buttons.length >= 10) pads.push(g);
    this.padCount = pads.length;
    const kbP2 = S.settings.kbP2;
    const [p0, p1] = this.players;
    // pad -> player assignment
    let pad0 = null, pad1 = null;
    for (const g of pads) { if (g.buttons.some((b) => b.pressed)) { padJoined.add(g.index); } }
    const joined = pads.filter((g) => padJoined.has(g.index));
    if (kbP2) { pad1 = joined[0] || null; } else { pad0 = joined[0] || null; pad1 = joined[1] || null; }
    p1.active = !!pad1;
    // P1's controller vanished mid-flight: let go of everything and pause instead of flying on with the last stick position
    if (!pad0 && !kbP2 && this.lastDevice === 'pad' && this.mode === 'game' && !this.agent) { p0.mx = p0.my = 0; p0.fire = p0.alt = p0.tether = false; p0.aimMag = 0; if (this._hadPad0) uiQueue.push(['start', 0]); }
    this._hadPad0 = !!pad0;
    // UI + game from pads
    if (pad0) this._pad(pad0, p0, 0, now);
    if (pad1) this._pad(pad1, p1, 1, now);
    if (!pad1) { p1.mx = p1.my = 0; p1.fire = p1.alt = p1.tether = false; }

    if (this.mode === 'game') {
      // P1 from keyboard/mouse (if that's the active device) or touch
      if (this.lastDevice === 'kbm' && !this.agent) {
        let mx = 0, my = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
        const l = Math.hypot(mx, my) || 1;
        p0.mx = mx / l; p0.my = my / l;
        p0.aimScreen = mouse; p0.aimMag = 1;
        p0.fire = mouse.l;
        if (S.settings.toggleTether) { /* handled by tetherQ in sim */ p0.tether = false; } else p0.tether = mouse.r || keys.has('KeyC');
        p0.alt = mouse.m || keys.has('KeyE');
        p0.zoom = mouse.wheel; mouse.wheel = 0;
        p0.device = 'kbm';
      } else if (this.lastDevice === 'touch' && !this.agent) {
        this._touchToPlayer(p0);
      }
      if (this.agent) {
        const a = this.agent; p0.device = 'agent';
        const ml = Math.hypot(a.mx || 0, a.my || 0); const k = ml > 1 ? 1 / ml : 1;
        p0.mx = (a.mx || 0) * k; p0.my = (a.my || 0) * k;
        const al = Math.hypot(a.ax || 0, a.ay || 0);
        p0.aimScreen = null;
        if (al > 0.2) { p0.ax = a.ax / al; p0.ay = a.ay / al; p0.aimMag = 1; } else p0.aimMag = 0;
        p0.fire = !!a.fire; p0.alt = !!a.alt; p0.tether = !!a.tether;
        if (a.kick) { p0.kickQ = true; a.kick = false; }
        if (a.vent) { p0.ventQ = true; a.vent = false; }
        if (a.tether && !a._t) p0.tetherQ = true; a._t = !!a.tether;
      }
    }
    // flush UI queue
    if (uiQueue.length) {
      const q = uiQueue; uiQueue = [];
      if (this.uiHandler) for (const it of q) this.uiHandler(it[0], it[1], it[2]);
    }
  },

  _pad(g, p, pi, now) {
    const b = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.45));
    const prev = p._prev; const edge = (i) => b(i) && !prev[i];
    const lx = g.axes[0] || 0, ly = g.axes[1] || 0, rx = g.axes[2] || 0, ry = g.axes[3] || 0;
    const anyBtn = g.buttons.some((x) => x.pressed);
    const lm = Math.hypot(lx, ly), rm = Math.hypot(rx, ry);
    if (anyBtn || lm > 0.5 || rm > 0.5) { if (pi === 0 || S.settings.kbP2 === false) { if (pi === 0) this._dev('pad'); } if (this.onAnyInput && anyBtn) this.onAnyInput(); }
    p.padIndex = g.index;
    if (this.mode === 'game' && (pi === 1 || this.lastDevice === 'pad') && !(pi === 0 && this.agent)) {
      p.device = 'pad';
      // radial deadzone + gentle curve on move; aim uses direction only
      const DZ = 0.16;
      if (lm > DZ) { const m = Math.min(1, (lm - DZ) / (0.94 - DZ)); const c = Math.pow(m, 1.15) / lm; p.mx = lx * c; p.my = -ly * c; } else { p.mx = p.my = 0; }
      if (rm > 0.28) { p.ax = rx / rm; p.ay = -ry / rm; p.aimMag = rm; } else p.aimMag = 0;
      p.aimScreen = null;
      p.fire = b(7) || (S.settings.fireOnAim && rm > 0.6);
      const tHeld = b(6);
      if (S.settings.toggleTether) p.tether = false; else p.tether = tHeld;
      if (edge(6)) p.tetherQ = true;
      p.alt = b(5) || b(1);
      if (edge(4) || edge(0)) p.kickQ = true;
      if (edge(2)) p.ventQ = true;
      if (edge(3)) p.interactQ = true;
      if (edge(11)) p.zoomStep = 1;
      p.zoom = (b(13) ? 0.12 : 0) - (b(12) ? 0.12 : 0);
      if (edge(9)) uiQueue.push(['start', pi]);
    } else if (this.mode === 'ui') {
      const dirs = { up: b(12) || ly < -0.6, down: b(13) || ly > 0.6, left: b(14) || lx < -0.6, right: b(15) || lx > 0.6 };
      for (const d in dirs) {
        const k = pi + d; const st = uiRepeat[k] || (uiRepeat[k] = { on: false, t: 0 });
        if (dirs[d]) { if (!st.on) { st.on = true; st.t = now + 380; uiQueue.push([d, pi]); } else if (now >= st.t) { st.t = now + 110; uiQueue.push([d, pi]); } } else st.on = false;
      }
      if (edge(0)) uiQueue.push(['ok', pi]);
      if (edge(1)) uiQueue.push(['back', pi]);
      if (edge(2)) uiQueue.push(['x', pi]);
      if (edge(3)) uiQueue.push(['y', pi]);
      if (edge(4)) uiQueue.push(['tabL', pi]);
      if (edge(5)) uiQueue.push(['tabR', pi]);
      if (edge(9)) uiQueue.push(['start', pi]);
      // right stick scrolls the focused scroll area
      if (Math.abs(ry) > 0.3) uiQueue.push(['scroll', pi, ry]);
    }
    for (let i = 0; i < g.buttons.length; i++) prev[i] = b(i);
  },

  // ── touch twin-stick ────────────────────────────────────────────────────
  _initTouch(any) {
    touchRoot = document.getElementById('touch');
    if (!touchRoot) return;
    touchRoot.innerHTML = `<div class="tstick" id="ts-l"><i></i></div><div class="tstick" id="ts-r"><i></i></div>
      <div class="tbtns"><button class="tb" data-b="vent">VENT</button><button class="tb" data-b="alt">ALT</button><button class="tb" data-b="tether">TETHER</button><button class="tb big" data-b="kick">KICK</button></div>
      <button class="tb tpause" data-b="pause">II</button>`;
    const L = touchRoot.querySelector('#ts-l'), R = touchRoot.querySelector('#ts-r');
    const RAD = () => Math.max(46, Math.min(innerWidth, innerHeight) * 0.11);
    const place = (el, s) => { el.style.display = s ? 'block' : 'none'; if (!s) return; const r = RAD(); el.style.width = el.style.height = r * 2 + 'px'; el.style.left = s.ox - r + 'px'; el.style.top = s.oy - r + 'px'; const k = el.firstChild; k.style.transform = `translate(${s.dx * r}px,${s.dy * r}px)`; };
    const upd = (s, t) => { const r = RAD(); let dx = (t.clientX - s.ox) / r, dy = (t.clientY - s.oy) / r; const m = Math.hypot(dx, dy); if (m > 1) { // drag origin along so the thumb never leaves the pad
        s.ox += (dx - dx / m) * r; s.oy += (dy - dy / m) * r; dx /= m; dy /= m; } s.dx = dx; s.dy = dy; };
    const onStart = (e) => {
      this._dev('touch'); any();
      if (this.mode !== 'game') return;
      touchRoot.classList.add('on');
      for (const t of e.changedTouches) {
        const tb = t.target.closest && t.target.closest('.tb');
        if (tb) { const k = tb.dataset.b; tb.classList.add('dn'); tb._tid = t.identifier;
          if (k === 'pause') uiQueue.push(['start', 0]); else if (k === 'kick') this.players[0].kickQ = true; else if (k === 'vent') this.players[0].ventQ = true;
          else if (k === 'tether') { this.players[0].tetherQ = true; touch.btn.tether = true; } else touch.btn[k] = true; continue; }
        if (t.clientX < innerWidth * 0.5) { if (!touch.move) { touch.move = { id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 }; place(L, touch.move); } }
        else if (!touch.aim) { touch.aim = { id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 }; place(R, touch.aim); }
      }
      e.preventDefault();
    };
    const onMove = (e) => { for (const t of e.changedTouches) { if (touch.move && t.identifier === touch.move.id) { upd(touch.move, t); place(L, touch.move); } if (touch.aim && t.identifier === touch.aim.id) { upd(touch.aim, t); place(R, touch.aim); } } e.preventDefault(); };
    const onEnd = (e) => { for (const t of e.changedTouches) {
        if (touch.move && t.identifier === touch.move.id) { touch.move = null; place(L, null); }
        if (touch.aim && t.identifier === touch.aim.id) { touch.aim = null; place(R, null); }
        for (const tb of touchRoot.querySelectorAll('.tb.dn')) if (tb._tid === t.identifier) { tb.classList.remove('dn'); const k = tb.dataset.b; if (k in touch.btn) touch.btn[k] = false; }
      } };
    touchRoot.addEventListener('touchstart', onStart, { passive: false });
    touchRoot.addEventListener('touchmove', onMove, { passive: false });
    touchRoot.addEventListener('touchend', onEnd); touchRoot.addEventListener('touchcancel', onEnd);
    // any touch anywhere marks the device (menus are plain buttons)
    addEventListener('touchstart', () => { this._dev('touch'); any(); if (touchRoot) touchRoot.classList.toggle('on', this.mode === 'game'); }, { passive: true, capture: true });
  },
  _touchToPlayer(p) {
    p.device = 'touch'; p.aimScreen = null;
    const m = touch.move, a = touch.aim;
    if (m) { const l = Math.hypot(m.dx, m.dy); if (l > 0.12) { const c = Math.min(1, (l - 0.12) / 0.8) / l; p.mx = m.dx * c; p.my = -m.dy * c; } else p.mx = p.my = 0; } else p.mx = p.my = 0;
    // aim only updates past a tilt threshold; holds last angle on lift (thumb-lift registers at edge & corrupts aim otherwise)
    if (a) { const l = Math.hypot(a.dx, a.dy); if (l > 0.3) { p.ax = a.dx / l; p.ay = -a.dy / l; p.aimMag = l; } p.fire = l > 0.42; } else { p.fire = false; p.aimMag = 0; }
    p.alt = touch.btn.alt;
    p.tether = S.settings.toggleTether ? false : touch.btn.tether;
  },

  /** Human-readable control glyph for the active device. */
  glyph(action, pi = 0) {
    const d = pi === 1 ? 'pad' : this.lastDevice;
    const G = {
      kbm: { move: 'WASD', aim: 'MOUSE', fire: 'LMB', tether: 'RMB', kick: 'SPACE', vent: 'F', alt: 'E', zoom: 'WHEEL', pause: 'ESC', ok: 'ENTER', back: 'ESC', tabs: 'Q / E' },
      pad: { move: 'L-STICK', aim: 'R-STICK', fire: 'RT', tether: 'LT', kick: 'LB', vent: 'X', alt: 'RB', zoom: 'D-PAD', pause: 'START', ok: 'A', back: 'B', tabs: 'LB / RB' },
      touch: { move: 'LEFT THUMB', aim: 'RIGHT THUMB', fire: 'RIGHT THUMB', tether: 'TETHER', kick: 'KICK', vent: 'VENT', alt: 'ALT', zoom: 'PINCH', pause: 'II', ok: 'TAP', back: '‹ BACK', tabs: 'TAP' },
    };
    return (G[d] || G.kbm)[action] || action;
  },

  rumble(pi, strong = 0.5, weak = 0.5, ms = 120) {
    if (!S.settings.vibration) return;
    const p = this.players[pi]; if (!p || p.device !== 'pad') { if (pi === 0 && this.lastDevice === 'touch' && navigator.vibrate && ms > 60) { try { navigator.vibrate(Math.min(40, ms * 0.3)); } catch {} } return; }
    const g = (navigator.getGamepads ? navigator.getGamepads() : [])[p.padIndex];
    const act = g && g.vibrationActuator;
    if (act && act.playEffect) { try { act.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }); } catch {} }
  },
};

const KEY_UI = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  Enter: 'ok', Space: 'ok', NumpadEnter: 'ok', Escape: 'back', Backspace: 'back', KeyQ: 'tabL', KeyE: 'tabR', KeyX: 'x', KeyY: 'y', Tab: 'tabR',
};
