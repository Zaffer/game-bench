// Input devices → per-player sim Input. Keyboard+mouse, gamepads (polled every frame), touch.
import { BTN, type Input, emptyInput, type Ent } from '../sim/ent';
import { screenToWorldDir } from '../sim/util';
import type { View } from '../render/view';

export interface Nav { up: boolean; down: boolean; left: boolean; right: boolean; ok: boolean; back: boolean; menu: boolean; map: boolean; tabL: boolean; tabR: boolean; alt: boolean }
const emptyNav = (): Nav => ({ up: false, down: false, left: false, right: false, ok: false, back: false, menu: false, map: false, tabL: false, tabR: false, alt: false });

export interface Device {
  id: string; type: 'kbm' | 'pad' | 'touch' | 'bot'; index: number;
  held: number; prevHeld: number; pressedLatch: number; releasedLatch: number;
  mx: number; my: number; ax: number; ay: number; aiming: boolean; ad: number; aimHold: number;
  nav: Nav; navHeld: Record<string, number>; anyPress: boolean; lastUsed: number;
}
function dev(id: string, type: Device['type'], index = 0): Device {
  return { id, type, index, held: 0, prevHeld: 0, pressedLatch: 0, releasedLatch: 0, mx: 0, my: 0, ax: 1, ay: 0, aiming: false, ad: 0, aimHold: 0, nav: emptyNav(), navHeld: {}, anyPress: false, lastUsed: 0 };
}

const KEYMAP: Record<string, number> = {
  KeyJ: BTN.ATK, KeyK: BTN.HEAVY, Space: BTN.DODGE, KeyL: BTN.DODGE, ShiftLeft: BTN.BLOCK, ShiftRight: BTN.BLOCK, KeyE: BTN.USE, Enter: BTN.USE,
  Digit1: BTN.S1, Digit2: BTN.S2, Digit3: BTN.S3, KeyR: BTN.S1, KeyF: BTN.S2, KeyC: BTN.S3, KeyQ: BTN.FLASK, KeyG: BTN.PET,
};
const PADMAP: [number, number][] = [[0, BTN.DODGE], [1, BTN.USE], [2, BTN.ATK], [3, BTN.HEAVY], [4, BTN.BLOCK], [5, BTN.S1], [7, BTN.S2], [6, BTN.S3], [12, BTN.FLASK], [13, BTN.PET], [11, BTN.ATK]];

export class InputSys {
  kbm = dev('kbm', 'kbm'); touch = dev('touch', 'touch'); pads: (Device | null)[] = [null, null, null, null];
  keys = new Set<string>(); mouseX = 0; mouseY = 0; mouseT = -99; mouseBtn = 0;
  now = 0; touchUsed = false;
  // touch state
  stickId = -1; stickOX = 0; stickOY = 0; stickX = 0; stickY = 0; atkId = -1; atkOX = 0; atkOY = 0;
  onAnyGesture: (() => void) | null = null;
  swapTriggers = false;

  constructor(public el: HTMLElement) {
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.repeat) { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
      const t = e.target as HTMLElement; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code); this.kbm.anyPress = true; this.kbm.lastUsed = this.now; this.gesture();
      const b = KEYMAP[e.code]; if (b) { this.kbm.held |= b; this.kbm.pressedLatch |= b; }
      const n = this.kbm.nav;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') n.up = true; if (e.code === 'ArrowDown' || e.code === 'KeyS') n.down = true; if (e.code === 'ArrowLeft' || e.code === 'KeyA') n.left = true; if (e.code === 'ArrowRight' || e.code === 'KeyD') n.right = true;
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') n.ok = true; if (e.code === 'Escape' || e.code === 'Backspace') n.back = true;
      if (e.code === 'Tab' || e.code === 'KeyI') n.menu = true; if (e.code === 'KeyM') n.map = true; if (e.code === 'KeyQ' || e.code === 'BracketLeft') n.tabL = true; if (e.code === 'KeyE' || e.code === 'BracketRight') n.tabR = true; if (e.code === 'KeyX') n.alt = true;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e: KeyboardEvent) => { this.keys.delete(e.code); const b = KEYMAP[e.code]; if (b) { let still = false; for (const k of this.keys) if (KEYMAP[k] === b) still = true; if (!still) { this.kbm.held &= ~b; this.kbm.releasedLatch |= b; } } });
    addEventListener('blur', () => { this.keys.clear(); this.kbm.held = 0; this.mouseBtn = 0; });
    el.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; this.mouseX = e.clientX; this.mouseY = e.clientY; this.mouseT = this.now; });
    el.addEventListener('pointerdown', (e) => {
      this.gesture();
      if (e.pointerType === 'touch') return;
      this.mouseX = e.clientX; this.mouseY = e.clientY; this.mouseT = this.now; this.kbm.lastUsed = this.now; this.kbm.anyPress = true;
      const b = e.button === 0 ? BTN.ATK : e.button === 2 ? BTN.HEAVY : e.button === 1 ? BTN.BLOCK : 0; if (b) { this.kbm.held |= b; this.kbm.pressedLatch |= b; this.mouseBtn |= b; }
    });
    window.addEventListener('pointerup', (e: PointerEvent) => { if (e.pointerType === 'touch') return; const b = e.button === 0 ? BTN.ATK : e.button === 2 ? BTN.HEAVY : e.button === 1 ? BTN.BLOCK : 0; if (b && (this.mouseBtn & b)) { this.mouseBtn &= ~b; this.kbm.held &= ~b; this.kbm.releasedLatch |= b; } });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('gamepadconnected', () => this.gesture());
  }
  private gesture() { if (this.onAnyGesture) this.onAnyGesture(); }

  // ---- touch API (called by the touch overlay)
  touchBtn(b: number, down: boolean) { const d = this.touch; d.lastUsed = this.now; this.touchUsed = true; if (down) { d.held |= b; d.pressedLatch |= b; d.anyPress = true; } else { d.held &= ~b; d.releasedLatch |= b; } this.gesture(); }
  touchStick(x: number, y: number) { this.stickX = x; this.stickY = y; this.touch.lastUsed = this.now; this.touchUsed = true; }
  touchAim(x: number, y: number, active: boolean) { const d = this.touch; if (active && Math.hypot(x, y) > 0.3) { const [wx, wy] = screenToWorldDir(x, y); d.ax = wx; d.ay = wy; d.aiming = true; } else d.aiming = false; }

  /** Poll gamepads; call once per frame before building inputs. */
  poll(t: number) {
    this.now = t;
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < 4; i++) {
      const g = gps[i];
      if (!g || !g.connected) { if (this.pads[i]) { this.pads[i]!.held = 0; (this.pads[i] as any).conn = false; } continue; }
      const d = (this.pads[i] ??= dev('pad' + i, 'pad', i));
      // a device that shows up with something already held (a wheel, a throttle, a resting trigger, a stuck button) must not wash a second sailor ashore: what is down at first sight is ignored until it has been let go once
      const dd = d as any; const raw = (n: number) => !!g.buttons[n] && (g.buttons[n].pressed || g.buttons[n].value > 0.35);
      let tap = false;
      if (!dd.conn || dd.gid !== g.id) { dd.conn = true; dd.gid = g.id; dd.stuck = 0; dd.seenAt = t; for (let n = 0; n < g.buttons.length && n < 31; n++) if (raw(n)) dd.stuck |= 1 << n; }
      else if (dd.stuck) for (let n = 0; n < g.buttons.length && n < 31; n++) if ((dd.stuck & (1 << n)) && !raw(n)) { dd.stuck &= ~(1 << n); if (t - dd.seenAt < 2) tap = true; } // let go again straight away: that was a person tapping to join, not a resting input
      if (!(d as any).brand) (d as any).brand = /054c|dualsense|dualshock|playstation|ps[345]/i.test(g.id) ? 'ps' : /057e|nintendo|switch|joy-con/i.test(g.id) ? 'nin' : 'xbox';
      let held = 0;
      const B = (n: number) => raw(n) && !(dd.stuck & (1 << n));
      for (const [bi, bit] of PADMAP) if (B(bi)) held |= bit;
      if (this.swapTriggers) { held &= ~(BTN.S2 | BTN.S1); if (B(7)) held |= BTN.ATK; if (B(5)) held |= BTN.HEAVY; if (B(14)) held |= BTN.S1; if (B(15)) held |= BTN.S2; }
      d.pressedLatch |= held & ~d.held; d.releasedLatch |= d.held & ~held; d.held = held;
      // sticks
      let lx = g.axes[0] ?? 0, ly = g.axes[1] ?? 0; let m = Math.hypot(lx, ly);
      if (m < 0.22) { lx = ly = 0; m = 0; } else { const k = Math.min(1, (m - 0.22) / 0.72) / m; lx *= k; ly *= k; }
      d.mx = lx; d.my = ly;
      const rx = g.axes[2] ?? 0, ry = g.axes[3] ?? 0; const rm = Math.hypot(rx, ry);
      if (rm > 0.35) { const [wx, wy] = screenToWorldDir(rx, ry); d.ax = wx; d.ay = wy; d.aiming = true; d.aimHold = t + 0.6; } else if (t > d.aimHold) d.aiming = false;
      // nav edges with repeat
      const nv = (k: keyof Nav, on: boolean) => { const key = k as string; if (on) { const since = d.navHeld[key]; if (since === undefined) { d.navHeld[key] = t; (d.nav as any)[k] = true; } else if (t - since > 0.38) { d.navHeld[key] = t - 0.27; (d.nav as any)[k] = true; } } else delete d.navHeld[key]; };
      nv('up', B(12) || ly < -0.55); nv('down', B(13) || ly > 0.55); nv('left', B(14) || lx < -0.55); nv('right', B(15) || lx > 0.55);
      const edge = (k: keyof Nav, on: boolean) => { const key = 'e_' + (k as string); if (on && d.navHeld[key] === undefined) { d.navHeld[key] = t; (d.nav as any)[k] = true; } else if (!on) delete d.navHeld[key]; };
      edge('ok', B(0)); edge('back', B(1)); edge('menu', B(9)); edge('map', B(8)); edge('tabL', B(4)); edge('tabR', B(5)); edge('alt', B(2));
      if (held || m > 0.3 || d.nav.ok || d.nav.menu) { d.lastUsed = t; if (d.pressedLatch || d.nav.ok || d.nav.menu) d.anyPress = true; }
      if (tap) { d.lastUsed = t; d.anyPress = true; }
    }
  }
  devices(): Device[] { const out: Device[] = [this.kbm]; for (const p of this.pads) if (p) out.push(p); if (this.touchUsed) out.push(this.touch); return out; }

  /** Build the sim input for a device. Consumes edge latches (call once per sim tick; later ticks in the same frame get no edges). */
  build(d: Device, player: Ent | null, view: View, out: Input = emptyInput()): Input {
    out.held = d.held; out.pressed = d.pressedLatch; out.released = d.releasedLatch; d.pressedLatch = 0; d.releasedLatch = 0;
    out.aiming = false; out.ad = 0;
    if (d.type === 'kbm') {
      let sx = 0, sy = 0; const k = this.keys;
      if (k.has('KeyW') || k.has('ArrowUp')) sy -= 1; if (k.has('KeyS') || k.has('ArrowDown')) sy += 1; if (k.has('KeyA') || k.has('ArrowLeft')) sx -= 1; if (k.has('KeyD') || k.has('ArrowRight')) sx += 1;
      if (sx || sy) { const [wx, wy] = screenToWorldDir(sx, sy); const m = k.has('ControlLeft') || k.has('AltLeft') ? 0.45 : 1; out.mx = wx * m; out.my = wy * m; } else { out.mx = out.my = 0; }
      if (player && this.now - this.mouseT < 5) {
        const [wx, wy] = view.toWorld(this.mouseX, this.mouseY - 14); const dx = wx - player.x, dy = wy - player.y; const l = Math.hypot(dx, dy);
        if (l > 0.05) { out.ax = dx / l; out.ay = dy / l; out.aiming = true; out.ad = l; }
      }
    } else if (d.type === 'pad') {
      if (d.mx || d.my) { const [wx, wy] = screenToWorldDir(d.mx, d.my); const m = Math.min(1, Math.hypot(d.mx, d.my)); out.mx = wx * m; out.my = wy * m; } else out.mx = out.my = 0;
      out.aiming = d.aiming; out.ax = d.ax; out.ay = d.ay;
    } else if (d.type === 'touch') {
      const m = Math.min(1, Math.hypot(this.stickX, this.stickY));
      if (m > 0.16) { const [wx, wy] = screenToWorldDir(this.stickX, this.stickY); out.mx = wx * m; out.my = wy * m; } else out.mx = out.my = 0;
      out.aiming = d.aiming; out.ax = d.ax; out.ay = d.ay;
    }
    return out;
  }
  takeNav(d: Device): Nav { const n = d.nav; d.nav = emptyNav(); return n; }
  clearEdges() { for (const d of this.devices()) { d.pressedLatch = 0; d.releasedLatch = 0; d.anyPress = false; } }

  rumble(d: Device | undefined, strong: number, weak: number, ms: number) {
    if (!d || d.type !== 'pad') { if (d && d.type === 'touch' && navigator.vibrate && strong > 0.5) try { navigator.vibrate(Math.min(40, ms)); } catch { /* ignore */ } return; }
    const g = navigator.getGamepads()[d.index] as any; const act = g?.vibrationActuator;
    if (act && act.playEffect) act.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {});
  }
}
