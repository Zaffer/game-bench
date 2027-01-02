// One merged control state per player from keyboard+mouse, gamepad or touch.
import { clamp } from './util.js';
import { KEYS } from './save.js';

const DZ = 0.18, CAST = 78;
const stick = (x, y) => { const m = Math.hypot(x, y); if (m < DZ) return [0, 0, 0]; const k = (Math.min(1, m) - DZ) / (1 - DZ); return [(x / m) * k, (y / m) * k, k]; };
const BTN = { roll: 0, reload: 2, use: 2, swap: 3, supportPrev: 4, grenade: 5, support: 6, fire: 7, back: 8, pause: 9, sprint: 10, melee: 11, up: 12, down: 13, left: 14, right: 15, cancel: 1 };

export class Input {
  constructor(dom, settings) {
    this.dom = dom; this.settings = settings;
    this.keys = new Set(); this.pressed = new Set(); this.mouse = { x: innerWidth / 2, y: innerHeight / 2, l: false, r: false, moved: 0, wheel: 0 };
    this.device = 'kb'; this.pads = {}; this.padEdge = {}; this.uiPressed = new Set(); this.touch = null; this.enabled = true;
    addEventListener('keydown', (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (this.capture) { const f = this.capture; this.capture = null; e.preventDefault(); f(e.code); return; }
      if (!e.repeat) { this.pressed.add(e.code); this.uiPressed.add(e.code); }
      this.keys.add(e.code); this.setDevice('kb');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.l = this.mouse.r = false; this.onBlur?.(); });
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.setDevice('kb'); });
    dom.addEventListener('mousedown', (e) => { if (e.button === 0) { this.mouse.l = true; this.pressed.add('MouseL'); } if (e.button === 2) { this.mouse.r = true; this.pressed.add('MouseR'); } if (e.button === 1) { this.pressed.add('MouseM'); e.preventDefault(); } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    this._touchInit();
  }
  setDevice(d) { if (this.device !== d) { this.device = d; this.onDevice?.(d); } }

  _touchInit() {
    this.t = { move: null, aim: null };
    const h = (e) => {
      if (!this.touchActive) return;
      for (const t of e.changedTouches) {
        if (e.type === 'touchstart') {
          if (t.target.closest?.('[data-touch]')) continue;
          const side = t.clientX < innerWidth * 0.5 ? 'move' : 'aim';
          if (!this.t[side]) this.t[side] = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY };
          this.setDevice('touch');
        } else for (const s of ['move', 'aim']) if (this.t[s]?.id === t.identifier) { if (e.type === 'touchmove') { this.t[s].x = t.clientX; this.t[s].y = t.clientY; } else this.t[s] = null; }
      }
      if (e.target === this.dom) e.preventDefault();
    };
    for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(k, h, { passive: false });
  }

  _pads() {
    const list = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    if (window.__fakePad) list.push(window.__fakePad);
    const out = [];
    for (const g of list) {
      const prev = this.padEdge[g.index] ?? []; const cur = g.buttons.map((b) => b.pressed || b.value > 0.35);
      const edge = cur.map((v, i) => v && !prev[i]); this.padEdge[g.index] = cur;
      const [mx, my, mm] = stick(g.axes[0] ?? 0, g.axes[1] ?? 0), [ax, ay, am] = stick(g.axes[2] ?? 0, g.axes[3] ?? 0);
      if (mm > 0.1 || am > 0.1 || edge.some(Boolean)) { this.setDevice('pad'); this.lastPad = g; }
      out.push({ g, cur, edge, mx, my, mm, ax, ay, am });
    }
    return out;
  }
  rumble(strong, weak, ms) { if (!this.settings.rumble || this.device !== 'pad') return; try { this.lastPad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong), weakMagnitude: clamp(weak) }); } catch { /* unsupported */ } }

  // Poll once per frame. Returns control states; index 1 is the co-op second player on a gamepad.
  poll(coop = false) {
    const K = this.keys, P = this.pressed, M = this.mouse, pads = this._pads();
    const blank = () => ({ mx: 0, my: 0, ax: 0, ay: 0, aim: 'none', fire: false, firePress: false, reload: false, swap: false, grenade: false, grenadeUp: false, roll: false, use: false, usePress: false, support: false, slot: -1, wheel: 0, pause: false });
    const B = { ...KEYS, ...this.settings.binds }; const a = blank();
    a.mx = (K.has(B.right) || K.has('ArrowRight') ? 1 : 0) - (K.has(B.left) || K.has('ArrowLeft') ? 1 : 0);
    a.my = (K.has(B.down) || K.has('ArrowDown') ? 1 : 0) - (K.has(B.up) || K.has('ArrowUp') ? 1 : 0);
    const l = Math.hypot(a.mx, a.my); if (l > 1) { a.mx /= l; a.my /= l; }
    a.aim = 'mouse'; a.fire = M.l; a.firePress = P.has('MouseL'); a.reload = P.has(B.reload); a.swap = P.has(B.swap); a.grenade = M.r || K.has(B.grenade); a.roll = P.has(B.roll) || (P.has('ShiftLeft') && !Object.values(B).includes('ShiftLeft'));
    a.use = K.has(B.use); a.usePress = P.has(B.use); a.support = K.has(B.support); a.wheel = M.wheel;
    for (let i = 1; i <= 7; i++) if (P.has('Digit' + i)) a.slot = i - 1;
    a.pause = P.has('Escape') || P.has('KeyP');
    const states = [a];
    const pad = (s, p) => {
      if (p.mm > 0) { s.mx = p.mx; s.my = p.my; }
      if (this.device === 'pad' || s !== a) {
        s.aim = p.am > 0.12 ? 'stick' : 'hold'; s.ax = p.ax; s.ay = p.ay;
        s.fire = p.cur[BTN.fire] || (this.settings.stickFire && p.am > 0.72); s.firePress = p.edge[BTN.fire];
      }
      s.reload ||= p.edge[BTN.reload]; s.use ||= p.cur[BTN.use]; s.usePress ||= p.edge[BTN.use]; s.swap ||= p.edge[BTN.swap]; s.grenade ||= p.cur[BTN.grenade]; s.roll ||= p.edge[BTN.roll] || p.edge[BTN.supportPrev];
      s.support ||= p.cur[BTN.support]; s.pause ||= p.edge[BTN.pause]; if (p.edge[BTN.right]) s.wheel++; if (p.edge[BTN.left]) s.wheel--;
    };
    if (coop) { const b = blank(); b.aim = 'hold'; if (pads[pads.length > 1 ? 1 : 0]) pad(b, pads[pads.length > 1 ? 1 : 0]); if (pads.length > 1) pad(a, pads[0]); states.push(b); } else if (pads[0]) pad(a, pads[0]);
    if (this.touchActive && this.device === 'touch') {
      const R = 60, m = this.t.move, q = this.t.aim;
      if (m) { const dx = (m.x - m.x0) / R, dy = (m.y - m.y0) / R, d = Math.max(1, Math.hypot(dx, dy)); a.mx = dx / d; a.my = dy / d; }
      a.aim = 'hold'; a.fire = false; if (q) { const dx = (q.x - q.x0) / R, dy = (q.y - q.y0) / R, d = Math.hypot(dx, dy); if (d > 0.2) { a.aim = 'stick'; a.ax = dx / Math.max(1, d); a.ay = dy / Math.max(1, d); a.fire = d > 0.55; } }
      // Frag and Call are aimed by a drag from the button: its direction is the direction from the soldier, its length the reach.
      const c = this.cast; if (c) { const dx = (c.x - c.x0) / CAST, dy = (c.y - c.y0) / CAST, d = Math.hypot(dx, dy); if (d > 0.15) { const k = Math.min(1, (d - 0.15) / 0.85) / d; a.aim = 'stick'; a.ax = dx * k; a.ay = dy * k; } a.fire = false; if (c.up) this.cast = null; }
      const b = this.touchBtn ?? {}; a.roll ||= b.roll; a.reload ||= b.reload; a.grenade ||= b.grenade; a.support ||= b.support; a.swap ||= b.swap; a.use ||= b.use; a.usePress ||= b.useP; b.roll = b.reload = b.swap = b.useP = false;
    }
    M.wheel = 0; P.clear();
    this.padsNow = pads;
    return states;
  }
  // Hands off the controls: a menu is open over a fight that goes on without it.
  idle(c) { Object.assign(c, { mx: 0, my: 0, aim: 'hold', fire: false, firePress: false, reload: false, swap: false, grenade: false, roll: false, use: false, usePress: false, support: false, slot: -1, wheel: 0, pause: false }); return c; }
  // Menu navigation edges.
  uiPoll() {
    const u = { up: 0, down: 0, left: 0, right: 0, ok: 0, back: 0 }, P = this.uiPressed;
    if (P.has('ArrowUp') || P.has('KeyW')) u.up = 1; if (P.has('ArrowDown') || P.has('KeyS')) u.down = 1; if (P.has('ArrowLeft') || P.has('KeyA')) u.left = 1; if (P.has('ArrowRight') || P.has('KeyD')) u.right = 1;
    if (P.has('Escape')) u.back = 1; P.clear();
    for (const p of this.padsNow ?? []) {
      const e = p.edge; if (e[12]) u.up = 1; if (e[13]) u.down = 1; if (e[14]) u.left = 1; if (e[15]) u.right = 1; if (e[0]) u.ok = 1; if (e[1]) u.back = 1;
      const dir = p.mm > 0.6 ? (Math.abs(p.mx) > Math.abs(p.my) ? (p.mx > 0 ? 'right' : 'left') : p.my > 0 ? 'down' : 'up') : null;
      if (dir && this.navDir !== dir) u[dir] = 1; this.navDir = dir;
    }
    return u;
  }
}
