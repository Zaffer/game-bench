// GLOAMWICK input: keyboard + mouse, up to four gamepads, touch overlay, virtual frames, glyphs, rumble.
//
// Latency rules followed here:
//  * every button edge from an event-driven device (keys, mouse, touch) is recorded IN the event handler, so a
//    press + release that both land between two frames still reaches the sim as pressed|released;
//  * poll() only folds device state into the per-slot InputFrames and never allocates;
//  * gamepads are re-read from navigator.getGamepads() every poll (pad objects are never cached).
import { G } from '../core/game';
import { Btn, emptyFrame, type BtnName, type DeviceKind, type InputFrame, type InputService, type UiAction, type Vec2 } from '../core/types';
import {
  BTN_COUNT, btnBit, KEY_BTN, KEY_DIR, KEY_UI, KEY_PARKS_MOUSE, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_ACTION,
  PAD_BTN, PAD_UI, PAD_BUTTONS, PB_LT, PB_RT, PB_UP, PB_DOWN, PB_LEFT, PB_RIGHT, PB_A, PB_B, PB_X, PB_Y, PB_LB, PB_RB, PB_VIEW, PB_START, PB_HOME, PB_L3, PB_R3,
  STICK_DEADZONE, STICK_OUTER, AIM_DEADZONE, TRIGGER_ON, TRIGGER_OFF, UI_STICK_ON, UI_STICK_OFF, REPEAT_FIRST_MS, REPEAT_NEXT_MS,
  padFamily, GLYPHS, UI_GLYPHS,
} from './bindings';
import { TouchPad } from './touch';

export { DEFAULT_BINDINGS, GLYPHS, UI_GLYPHS, type BindingRow } from './bindings';

declare module '../core/types' {
  interface InputService {
    /** Free a couch co-op slot (>= 1). Its pad becomes unassigned and may join again with a fresh button press. */
    releaseSlot?(slot: number): void;
    /** Default true: a new pad pressing a button asks to join as the next player. False = solo: every pad drives slot 0. */
    padsJoin?: boolean;
    /** Glyph for a menu action on the device last used by `slot` (default 0), e.g. 'A' / 'Enter' / '✕'. */
    uiGlyph?(a: UiAction, slot?: number): string;
    /** Touch only: light up the Interact pill with a context label ("Talk", "Kindle"). Call every frame while valid; it fades by itself. */
    touchPrompt?(label: string | null): void;
  }
}

const MAX_SLOTS = 4, MAX_PADS = 8, MIX = 4;
const CLAIM_NONE = 0, CLAIM_TOUCH = 1, CLAIM_KBM = 2, CLAIM_PAD = 3;
/** Keyboard diagonals follow the 2:1 tile axes so all eight key directions line up with the grid and the sprite facings. */
const DIAG_X = 2 / Math.sqrt(5), DIAG_Y = 1 / Math.sqrt(5);
/** Linux/Firefox raw xpad layout (mapping === '') -> standard indices */
const RAW_XPAD = [PB_A, PB_B, PB_X, PB_Y, PB_LB, PB_RB, PB_VIEW, PB_START, PB_HOME, PB_L3, PB_R3];
const INTERACTIVE = 'button,a[href],input,select,textarea,label,summary,[role="button"],[role="slider"],[role="tab"],[contenteditable=""],[contenteditable="true"],[data-ui-click]';

function zero(f: InputFrame): void {
  f.moveX = 0; f.moveY = 0; f.aimX = 0; f.aimY = 0; f.aimWX = 0; f.aimWY = 0; f.hasAimPoint = false; f.held = 0; f.pressed = 0; f.released = 0;
}
function isEditable(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}
function noop(): void { }

class Input implements InputService {
  uiCapture = false;
  onJoinRequest: ((slot: number, device: DeviceKind) => void) | null = null;
  padsJoin = true;

  private canvas: HTMLCanvasElement | null = null;
  private root: HTMLElement | null = null;
  private touch: TouchPad | null = null;
  private ready = false;

  // ---- slots
  private frames: InputFrame[] = [emptyFrame(), emptyFrame(), emptyFrame(), emptyFrame()];
  private nullFrame: InputFrame = emptyFrame();
  private virt: (InputFrame | null)[] = [null, null, null, null];
  private slotPad = new Int8Array(MAX_SLOTS).fill(-1);
  private slotBound = new Uint8Array(MAX_SLOTS);
  private slotLast: DeviceKind[] = ['kbm', 'kbm', 'kbm', 'kbm'];
  private heldAtCap = new Int32Array(MAX_SLOTS);
  private claim = CLAIM_NONE;
  private cap = false;

  // ---- keyboard + mouse (edges accumulate in handlers)
  private kHeld = 0; private kPressed = 0; private kReleased = 0; private kSupp = 0; private kAct = false;
  private kCnt = new Uint8Array(BTN_COUNT);
  private keys = new Set<string>();
  private dirCnt = new Uint8Array(4);
  private lastH = 0; private lastV = 0;
  private mouseBtn = new Uint8Array(5);
  private mx = 0; private my = 0; private mSeen = false; private mouseAim = false; private parkX = 0; private parkY = 0;
  private wheelAcc = 0; private wheelT = 0; private wheelStepT = 0;
  private rl = 0; private rt = 0; private rw = 1; private rh = 1; private rectDirty = true;
  private ptr: Vec2 = { x: 0, y: 0 };
  private tmp: Vec2 = { x: 0, y: 0 };

  // ---- touch
  private tAct = false; private touchAllowed = true; private promptT = 0;

  // ---- gamepads (indexed by gamepad.index)
  private pPresent = new Uint8Array(MAX_PADS);
  private pRaw = new Int32Array(MAX_PADS);      // standard-button bitmask
  private pHeld = new Int32Array(MAX_PADS);     // Btn mask
  private pPress = new Int32Array(MAX_PADS);    // this poll's Btn edges
  private pRel = new Int32Array(MAX_PADS);
  private pSupp = new Int32Array(MAX_PADS);
  private pSlot = new Int8Array(MAX_PADS).fill(-1);
  private pFam: DeviceKind[] = ['xbox', 'xbox', 'xbox', 'xbox', 'xbox', 'xbox', 'xbox', 'xbox'];
  private pId: string[] = ['', '', '', '', '', '', '', ''];
  private pMX = new Float32Array(MAX_PADS); private pMY = new Float32Array(MAX_PADS);
  private pAX = new Float32Array(MAX_PADS); private pAY = new Float32Array(MAX_PADS);
  private pAim = new Uint8Array(MAX_PADS);
  private pDirs = new Uint8Array(MAX_PADS);     // bits 0-3 d-pad, 4-7 stick (menu directions)

  // ---- UI actions
  private uiQ: UiAction[] = [];
  private uiOut: UiAction[] = [];
  private repOn = new Uint8Array(4);
  private repT = new Float64Array(4);

  // ---- rumble mixer (MIX entries per slot)
  private rS = new Float32Array(MAX_SLOTS * MIX); private rW = new Float32Array(MAX_SLOTS * MIX); private rEnd = new Float64Array(MAX_SLOTS * MIX);
  private rNext = new Float64Array(MAX_SLOTS);
  private rAppS = new Float32Array(MAX_SLOTS); private rAppW = new Float32Array(MAX_SLOTS); private rAppEnd = new Float64Array(MAX_SLOTS);
  private rParams = { startDelay: 0, duration: 0, strongMagnitude: 0, weakMagnitude: 0 };

  // ================================================================== init
  init(root: HTMLElement, canvas: HTMLCanvasElement): void {
    if (this.ready) return;
    this.ready = true; this.root = root; this.canvas = canvas;
    canvas.style.touchAction = 'none'; root.style.touchAction = 'none';
    (root.style as any).webkitUserSelect = 'none'; root.style.userSelect = 'none';
    this.touch = new TouchPad(root, {
      activity: () => { this.slotLast[0] = 'touch'; this.tAct = true; },
      ui: (a) => { this.uiQ.push(a); },
    });
    try { if (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) this.slotLast[0] = 'touch'; } catch { /* old browsers */ }

    const cap = { capture: true } as const, capActive = { capture: true, passive: false } as const;
    window.addEventListener('keydown', this.onKeyDown, cap);
    window.addEventListener('keyup', this.onKeyUp, cap);
    window.addEventListener('pointerdown', this.onPointerDown, capActive);
    window.addEventListener('pointerup', this.onPointerUp, cap);
    window.addEventListener('pointercancel', this.onPointerUp, cap);
    window.addEventListener('pointermove', this.onPointerMove, { capture: true, passive: true });
    // sub-frame pointer samples where available (secure contexts, Chromium); the handler only stores coordinates
    if ('onpointerrawupdate' in window) window.addEventListener('pointerrawupdate' as any, this.onPointerRaw as EventListener, { capture: true, passive: true });
    window.addEventListener('wheel', this.onWheel, capActive);
    window.addEventListener('contextmenu', this.onContext, cap);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVis);
    const dirty = () => { this.rectDirty = true; };
    window.addEventListener('resize', dirty); window.addEventListener('scroll', dirty, { passive: true });
    document.addEventListener('fullscreenchange', dirty);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(dirty).observe(canvas);
    // belt and braces against scroll / double-tap zoom / long-press callouts on the play field
    const stopTouch = (e: Event) => { if (!this.captured() && this.isGameSurface(e.target) && e.cancelable) e.preventDefault(); };
    canvas.addEventListener('touchstart', stopTouch, { passive: false });
    root.addEventListener('touchstart', stopTouch, { passive: false });
    document.addEventListener('gesturestart', (e) => { if (e.cancelable) e.preventDefault(); });
  }

  // ================================================================== capture (menus own the input)
  private captured(): boolean { this.sync(); return this.cap; }
  private sync(): void {
    const ui = G.ui;
    const c = this.uiCapture || (ui ? ui.capturing === true : false);
    if (c === this.cap) return;
    this.cap = c;
    // Whatever is physically down when a menu opens or closes is parked until it is let go, so the button that
    // confirmed/closed a menu never doubles as a dodge, and nothing "held" leaks through a menu.
    this.kSupp |= this.kHeld;
    const t = this.touch; if (t) t.suppress |= t.held;
    for (let i = 0; i < MAX_PADS; i++) this.pSupp[i] |= this.pHeld[i];
    this.kPressed = 0; this.kReleased = 0; if (t) { t.pressed = 0; t.released = 0; }
    for (let s = 0; s < MAX_SLOTS; s++) {
      const f = this.frames[s];
      if (c) { this.heldAtCap[s] = f.held; zero(f); }
      else { f.released |= this.heldAtCap[s]; this.heldAtCap[s] = 0; }   // the sim never saw these go up
    }
  }

  private isGameSurface(t: EventTarget | null): boolean {
    const el = t as Element | null;
    if (!el || !el.closest) return true;                         // window / document
    if (el === this.canvas || el === this.root || el === document.body || el === document.documentElement) return true;
    return el.closest(INTERACTIVE) === null;
  }

  // ================================================================== keyboard
  private kDown(mask: number): void {
    const i = btnBit(mask);
    if (this.kCnt[i]++ !== 0) return;
    this.kHeld |= mask;
    if (this.cap) this.kSupp |= mask; else { this.kPressed |= mask; this.kAct = true; }
  }
  private kUp(mask: number): void {
    const i = btnBit(mask);
    if (this.kCnt[i] === 0 || --this.kCnt[i] !== 0) return;
    this.kHeld &= ~mask;
    if (this.kSupp & mask) this.kSupp &= ~mask; else this.kReleased |= mask;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (isEditable(e.target)) { if (code === 'Escape') this.uiQ.push('cancel'); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;            // leave browser shortcuts alone
    const btn = KEY_BTN[code], dir = KEY_DIR[code], ua = KEY_UI[code];
    if (btn === undefined && dir === undefined && ua === undefined) return;
    e.preventDefault();                                        // Tab, Space, arrows, Backspace must not move focus / scroll / navigate
    if (e.repeat || this.keys.has(code)) return;
    this.keys.add(code);
    this.sync();
    this.slotLast[0] = 'kbm';
    if (btn !== undefined) { this.kDown(btn); if (KEY_PARKS_MOUSE[code]) { this.mouseAim = false; this.parkX = this.mx; this.parkY = this.my; } }
    if (dir !== undefined) {
      this.dirCnt[dir]++;
      if (dir === DIR_LEFT) this.lastH = -1; else if (dir === DIR_RIGHT) this.lastH = 1; else if (dir === DIR_UP) this.lastV = -1; else this.lastV = 1;
      if (!this.cap) this.kAct = true;
      this.uiQ.push(DIR_ACTION[dir]);
    }
    if (code === 'Escape') this.uiQ.push(this.cap ? 'cancel' : 'menu');   // one action per press: back out of a menu, or open the pause menu
    else if (ua !== undefined) this.uiQ.push(ua);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'MetaLeft' || code === 'MetaRight') { this.clearKbm(); return; }   // macOS swallows keyups while Cmd is down
    if (!this.keys.delete(code)) return;
    this.sync();
    const btn = KEY_BTN[code], dir = KEY_DIR[code];
    if (btn !== undefined) this.kUp(btn);
    if (dir !== undefined && this.dirCnt[dir] > 0) this.dirCnt[dir]--;
  };

  /** Drop every key/mouse button (focus lost): emits release edges so nothing sticks. */
  private clearKbm(): void {
    this.keys.clear();
    for (let i = 0; i < BTN_COUNT; i++) {
      if (this.kCnt[i] === 0) continue;
      this.kCnt[i] = 0; const m = 1 << i;
      this.kHeld &= ~m;
      if (this.kSupp & m) this.kSupp &= ~m; else this.kReleased |= m;
    }
    this.dirCnt.fill(0); this.mouseBtn.fill(0); this.repOn.fill(0);
  }
  private onBlur = (): void => { this.clearKbm(); if (this.touch) this.touch.cancelAll(); };
  private onVis = (): void => { if (document.visibilityState !== 'visible') this.onBlur(); };

  // ================================================================== mouse + touch pointers
  private mouseMask(button: number): number { return button === 0 ? Btn.Attack : button === 2 ? Btn.Heavy : 0; }

  private onPointerDown = (e: PointerEvent): void => {
    this.sync();
    if (e.pointerType === 'mouse') {
      this.mx = e.clientX; this.my = e.clientY; this.mSeen = true;
      if (this.cap || !this.isGameSurface(e.target)) return;
      const b = e.button, m = this.mouseMask(b);
      if (b === 1) e.preventDefault();                          // no middle-click autoscroll over the play field
      if (!m || b > 4 || this.mouseBtn[b]) return;
      this.mouseBtn[b] = 1; this.mouseAim = true; this.slotLast[0] = 'kbm';
      this.kDown(m);
      return;
    }
    // touch / pen
    const t = this.touch;
    if (!t || !this.touchAllowed) return;
    if (this.cap) { t.enabled = true; this.slotLast[0] = 'touch'; return; }   // menus are plain DOM: let the tap through
    if (!this.isGameSurface(e.target)) return;
    t.enabled = true;
    if (t.down(e) && e.cancelable) e.preventDefault();
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      const b = e.button;
      if (b >= 0 && b <= 4 && this.mouseBtn[b]) { this.mouseBtn[b] = 0; this.sync(); this.kUp(this.mouseMask(b)); }
      return;
    }
    if (this.touch) this.touch.up(e);
  };

  /** Latest mouse sample. Moving the mouse (re)arms mouse aim after the keyboard strike keys parked it. */
  private mouseAt(x: number, y: number): void {
    this.mx = x; this.my = y;
    if (!this.mSeen) { this.mSeen = true; this.mouseAim = true; }
    else if (!this.mouseAim && Math.abs(x - this.parkX) + Math.abs(y - this.parkY) > 8) this.mouseAim = true;
  }
  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      this.mouseAt(e.clientX, e.clientY);
      // a button let go outside the window never sends pointerup: reconcile from the live button mask
      const mb = this.mouseBtn;
      if (mb[0] && !(e.buttons & 1)) { mb[0] = 0; this.kUp(Btn.Attack); }
      if (mb[2] && !(e.buttons & 2)) { mb[2] = 0; this.kUp(Btn.Heavy); }
      return;
    }
    if (this.touch) this.touch.move(e);
  };
  /** pointerrawupdate: store-only (runs off the frame clock, possibly many times per frame). */
  private onPointerRaw = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') this.mouseAt(e.clientX, e.clientY);
    else if (this.touch) this.touch.move(e);
  };

  private onWheel = (e: WheelEvent): void => {
    if (e.ctrlKey || this.captured() || !this.isGameSurface(e.target)) return;   // menus keep their scrolling
    if (e.cancelable) e.preventDefault();
    let d = e.deltaY || e.deltaX;
    if (e.deltaMode === 1) d *= 32; else if (e.deltaMode === 2) d *= 240;
    const now = e.timeStamp;
    if (now - this.wheelT > 240) this.wheelAcc = 0;
    this.wheelT = now; this.wheelAcc += d;
    if (Math.abs(this.wheelAcc) < 40 || now - this.wheelStepT < 70) return;
    this.wheelAcc = 0; this.wheelStepT = now;
    this.kPressed |= Btn.ItemNext; if (!(this.kHeld & Btn.ItemNext)) this.kReleased |= Btn.ItemNext;
    this.kAct = true; this.slotLast[0] = 'kbm';
  };
  private onContext = (e: Event): void => { if (this.isGameSurface(e.target)) e.preventDefault(); };

  // ================================================================== gamepads
  private bind(pad: number, slot: number): void {
    const old = this.slotPad[slot];
    if (old >= 0 && old !== pad) this.pSlot[old] = -1;
    this.slotPad[slot] = pad; this.pSlot[pad] = slot; this.slotBound[slot] = 1; this.slotLast[slot] = this.pFam[pad];
  }
  /** A so-far unassigned pad produced input during play: give it a slot. `button` = a button went down (sticks never join). */
  private assign(pad: number, button: boolean): void {
    if (!this.padsJoin) { this.bind(pad, 0); this.claim = CLAIM_PAD; return; }               // solo: last pad touched drives slot 0
    if (this.slotPad[0] === -1 && this.claim !== CLAIM_KBM) { this.bind(pad, 0); this.claim = CLAIM_PAD; return; }
    if (!button) return;
    for (let s = 0; s < MAX_SLOTS; s++) {                                                    // adopt a slot whose pad has gone away
      const p = this.slotPad[s];
      if (p >= 0 && !this.pPresent[p]) { this.bind(pad, s); if (s > 0) this.pSupp[pad] |= this.pHeld[pad]; return; }
    }
    for (let s = 1; s < MAX_SLOTS; s++) {
      if (this.slotBound[s] || this.virt[s]) continue;
      this.bind(pad, s);
      this.pSupp[pad] |= this.pHeld[pad]; this.pPress[pad] = 0;                               // the join press is not also an attack
      const cb = this.onJoinRequest;
      if (cb) { try { cb(s, this.pFam[pad]); } catch (err) { console.error('[gloamwick] onJoinRequest failed', err); } }
      return;
    }
  }

  private pollPads(): void {
    let pads: (Gamepad | null)[] | null = null;
    try { pads = navigator.getGamepads ? navigator.getGamepads() : null; } catch { pads = null; }
    const cap = this.cap, np = pads ? pads.length : 0;
    for (let i = 0; i < MAX_PADS; i++) {
      const p = i < np ? pads![i] : null;
      if (!p || !p.connected) {
        if (this.pPresent[i]) {                                   // vanished: let go of everything, keep the slot for reconnection
          this.pPresent[i] = 0; this.pRel[i] = this.pHeld[i] & ~this.pSupp[i]; this.pPress[i] = 0;
          this.pHeld[i] = 0; this.pRaw[i] = 0; this.pSupp[i] = 0; this.pMX[i] = 0; this.pMY[i] = 0; this.pAim[i] = 0; this.pDirs[i] = 0;
        } else this.pRel[i] = 0;
        continue;
      }
      if (!this.pPresent[i] || p.id !== this.pId[i]) {
        this.pPresent[i] = 1; this.pId[i] = p.id; this.pFam[i] = padFamily(p.id);
        const s = this.pSlot[i]; if (s >= 0) this.slotLast[s] = this.pFam[i];
      }
      const btns = p.buttons, axes = p.axes, nb = btns.length, na = axes.length, prev = this.pRaw[i];
      let raw = 0, lx = 0, ly = 0, rx = 0, ry = 0;
      if (p.mapping === 'standard' || nb >= 16 || na < 6) {
        const n = nb < PAD_BUTTONS ? nb : PAD_BUTTONS;
        for (let b = 0; b < n; b++) {
          const gb = btns[b], bit = 1 << b;
          if (b === PB_LT || b === PB_RT) { const v = gb.value; if (v > (prev & bit ? TRIGGER_OFF : TRIGGER_ON) || (v === 0 && gb.pressed)) raw |= bit; }
          else if (gb.pressed) raw |= bit;
        }
        if (na > 1) { lx = axes[0]; ly = axes[1]; }
        if (na > 3) { rx = axes[2]; ry = axes[3]; }
      } else {
        // unmapped xpad-style layout (Firefox/Linux): triggers and d-pad live on axes
        const n = nb < RAW_XPAD.length ? nb : RAW_XPAD.length;
        for (let b = 0; b < n; b++) if (btns[b].pressed) raw |= 1 << RAW_XPAD[b];
        lx = axes[0]; ly = axes[1]; rx = axes[3]; ry = axes[4];
        const lt = axes[2] === 0 ? 0 : (axes[2] + 1) / 2, rtv = axes[5] === 0 ? 0 : (axes[5] + 1) / 2;
        if (lt > (prev & (1 << PB_LT) ? TRIGGER_OFF : TRIGGER_ON)) raw |= 1 << PB_LT;
        if (rtv > (prev & (1 << PB_RT) ? TRIGGER_OFF : TRIGGER_ON)) raw |= 1 << PB_RT;
        if (na > 7) {
          if (axes[6] < -0.5) raw |= 1 << PB_LEFT; else if (axes[6] > 0.5) raw |= 1 << PB_RIGHT;
          if (axes[7] < -0.5) raw |= 1 << PB_UP; else if (axes[7] > 0.5) raw |= 1 << PB_DOWN;
        }
      }
      this.pRaw[i] = raw;
      const rawDown = raw & ~prev;

      // left stick: radial deadzone, rescaled so the response starts at 0 right outside it
      const m = Math.hypot(lx, ly);
      if (m < STICK_DEADZONE) { this.pMX[i] = 0; this.pMY[i] = 0; }
      else { const k = Math.min(1, (m - STICK_DEADZONE) / (STICK_OUTER - STICK_DEADZONE)) / m; this.pMX[i] = lx * k; this.pMY[i] = ly * k; }
      // right stick: unit aim vector with a little hysteresis so it does not chatter at the rim of the deadzone
      const am = Math.hypot(rx, ry);
      if (am > (this.pAim[i] ? AIM_DEADZONE - 0.06 : AIM_DEADZONE)) { this.pAim[i] = 1; this.pAX[i] = rx / am; this.pAY[i] = ry / am; }
      else { this.pAim[i] = 0; this.pAX[i] = 0; this.pAY[i] = 0; }

      // gameplay buttons
      let held = 0;
      for (let b = 0, r = raw; r !== 0; b++, r >>>= 1) if (r & 1) held |= PAD_BTN[b];
      const prevHeld = this.pHeld[i];
      let pressed = held & ~prevHeld, released = prevHeld & ~held, supp = this.pSupp[i];
      if (cap) { supp |= pressed; pressed = 0; }
      released &= ~supp; supp &= held; pressed &= ~supp;
      this.pHeld[i] = held; this.pSupp[i] = supp; this.pPress[i] = pressed; this.pRel[i] = released;

      // menu actions (always produced; the UI decides what to do with them)
      if (rawDown) for (let b = 0, r = rawDown; r !== 0; b++, r >>>= 1) { if (r & 1) { const a = PAD_UI[b]; if (a) this.uiQ.push(a); } }
      const pd = this.pDirs[i];
      let dirs = 0;
      if (raw & (1 << PB_UP)) dirs |= 1 << DIR_UP;
      if (raw & (1 << PB_DOWN)) dirs |= 1 << DIR_DOWN;
      if (raw & (1 << PB_LEFT)) dirs |= 1 << DIR_LEFT;
      if (raw & (1 << PB_RIGHT)) dirs |= 1 << DIR_RIGHT;
      const alx = Math.abs(lx), aly = Math.abs(ly);
      if (aly >= alx) {
        if (ly < -(pd & (16 << DIR_UP) ? UI_STICK_OFF : UI_STICK_ON)) dirs |= 16 << DIR_UP;
        else if (ly > (pd & (16 << DIR_DOWN) ? UI_STICK_OFF : UI_STICK_ON)) dirs |= 16 << DIR_DOWN;
      } else {
        if (lx < -(pd & (16 << DIR_LEFT) ? UI_STICK_OFF : UI_STICK_ON)) dirs |= 16 << DIR_LEFT;
        else if (lx > (pd & (16 << DIR_RIGHT) ? UI_STICK_OFF : UI_STICK_ON)) dirs |= 16 << DIR_RIGHT;
      }
      this.pDirs[i] = dirs;
      const dirDown = dirs & ~pd;
      if (dirDown) for (let d = 0; d < 4; d++) if (dirDown & (17 << d)) this.uiQ.push(DIR_ACTION[d]);

      // slot assignment + last-used device
      const active = rawDown !== 0 || m > 0.5 || this.pAim[i] === 1;
      if (!active) continue;
      if (this.pSlot[i] === -1 && !cap) this.assign(i, rawDown !== 0);
      const s = this.pSlot[i];
      if (s >= 0) this.slotLast[s] = this.pFam[i];
      else if (cap && this.slotPad[0] === -1) this.slotLast[0] = this.pFam[i];     // an unassigned pad steering the menus sets the glyphs
    }
  }

  // ================================================================== frame composition
  private compose(): void {
    const cap = this.cap, t = this.touch;
    for (let s = 0; s < MAX_SLOTS; s++) {
      const f = this.frames[s];
      if (cap || this.virt[s]) {
        if (s === 0) { this.kPressed = 0; this.kReleased = 0; if (t) { t.pressed = 0; t.released = 0; } }
        if (cap) zero(f);
        continue;
      }
      let held = 0, pressed = 0, released = 0, mx = 0, my = 0, ax = 0, ay = 0, pt = false;
      if (s === 0) {
        held = this.kHeld & ~this.kSupp; pressed = this.kPressed; released = this.kReleased;
        this.kPressed = 0; this.kReleased = 0;
        const dc = this.dirCnt;
        const L = dc[DIR_LEFT] > 0, R = dc[DIR_RIGHT] > 0, U = dc[DIR_UP] > 0, D = dc[DIR_DOWN] > 0;
        mx = L && R ? this.lastH : R ? 1 : L ? -1 : 0;            // opposing keys: the most recent one wins
        my = U && D ? this.lastV : D ? 1 : U ? -1 : 0;
        if (mx !== 0 && my !== 0) { mx *= DIAG_X; my *= DIAG_Y; }
        if (t) {
          held |= t.held & ~t.suppress; pressed |= t.pressed; released |= t.released; t.pressed = 0; t.released = 0;
          if (t.moveX !== 0 || t.moveY !== 0) { mx = t.moveX; my = t.moveY; }
          if (t.aiming) { ax = t.aimX; ay = t.aimY; }
        }
      }
      const pi = this.slotPad[s];
      if (pi >= 0) {
        held |= this.pHeld[pi] & ~this.pSupp[pi]; pressed |= this.pPress[pi]; released |= this.pRel[pi];
        if (this.pMX[pi] !== 0 || this.pMY[pi] !== 0) { mx = this.pMX[pi]; my = this.pMY[pi]; }
        if (this.pAim[pi]) { ax = this.pAX[pi]; ay = this.pAY[pi]; }
      }
      released &= ~held;                                         // still down on another device of the same player
      if (s === 0 && ax === 0 && ay === 0 && this.mouseAim && this.mSeen && this.slotLast[0] === 'kbm') {
        const cx = this.mx - this.rl, cy = this.my - this.rt, r = G.renderer;
        let ox = this.rw * 0.5, oy = this.rh * 0.5;               // without a renderer/player: aim from the middle of the view
        if (r) {
          try {
            const tmp = this.tmp;
            r.screenToWorld(cx, cy, tmp);
            if (tmp.x === tmp.x && tmp.y === tmp.y) { f.aimWX = tmp.x; f.aimWY = tmp.y; pt = true; }
            const pl = G.players;
            for (let i = 0; i < pl.length; i++) {
              const e = pl[i], ps = e.player;
              if (ps && ps.local && ps.inputSlot === 0) { r.worldToScreen(e.x, e.y, e.z + e.height * 0.5, tmp); if (tmp.x === tmp.x && tmp.y === tmp.y) { ox = tmp.x; oy = tmp.y; } break; }
            }
          } catch { pt = false; }
        }
        const dx = cx - ox, dy = cy - oy, dm = Math.hypot(dx, dy);
        if (dm > 2) { ax = dx / dm; ay = dy / dm; }
      }
      f.moveX = mx; f.moveY = my; f.aimX = ax; f.aimY = ay; f.hasAimPoint = pt;
      if (!pt) { f.aimWX = 0; f.aimWY = 0; }
      f.held = held; f.pressed |= pressed; f.released |= released;
    }
  }

  // ================================================================== poll
  poll(): void {
    const now = performance.now();
    this.sync();
    if (this.rectDirty && this.canvas) {
      this.rectDirty = false;
      const r = this.canvas.getBoundingClientRect(); this.rl = r.left; this.rt = r.top; this.rw = r.width || 1; this.rh = r.height || 1;
    }
    this.pollPads();

    // slot 0 belongs to whoever plays first; menu-only input never claims it
    if (!this.cap) {
      if (this.kAct && this.slotPad[0] === -1 && this.claim !== CLAIM_KBM) this.claim = CLAIM_KBM;
      else if (this.tAct && this.claim === CLAIM_NONE) this.claim = CLAIM_TOUCH;
      if (this.claim !== CLAIM_NONE) this.slotBound[0] = 1;
    }
    this.kAct = false; this.tAct = false;

    this.compose();

    // menu direction auto-repeat (merged across keyboard, d-pads and sticks)
    let any = 0;
    for (let i = 0; i < MAX_PADS; i++) any |= this.pDirs[i];
    for (let d = 0; d < 4; d++) {
      const on = this.dirCnt[d] > 0 || (any & (17 << d)) !== 0;
      const opp = d ^ 1, oppOn = this.dirCnt[opp] > 0 || (any & (17 << opp)) !== 0;
      if (!on || oppOn) { this.repOn[d] = 0; continue; }
      if (!this.repOn[d]) { this.repOn[d] = 1; this.repT[d] = now + REPEAT_FIRST_MS; }
      else if (now >= this.repT[d]) { this.uiQ.push(DIR_ACTION[d]); this.repT[d] = now - this.repT[d] > REPEAT_NEXT_MS ? now + REPEAT_NEXT_MS : this.repT[d] + REPEAT_NEXT_MS; }
    }

    // rumble mixer: re-issue the blend when its strongest part runs out
    for (let s = 0; s < MAX_SLOTS; s++) { const nt = this.rNext[s]; if (nt !== 0 && now >= nt) this.applyRumble(s, now); }

    const t = this.touch;
    if (t) {
      if (this.promptT !== 0 && now > this.promptT) { this.promptT = 0; t.setPrompt(null); }
      t.update(t.enabled && this.touchAllowed && !this.cap && !this.virt[0] && this.slotLast[0] === 'touch');
    }
  }

  // ================================================================== service API
  localSlots(): number {
    let n = 1;
    for (let s = 1; s < MAX_SLOTS; s++) if (this.slotBound[s] || this.virt[s]) n = s + 1;
    return n;
  }
  frame(slot: number): InputFrame {
    if (slot < 0 || slot >= MAX_SLOTS) { zero(this.nullFrame); return this.nullFrame; }
    const v = this.virt[slot]; if (v) return v;
    this.sync();
    return this.frames[slot];
  }
  consume(slot: number): void {
    if (slot < 0 || slot >= MAX_SLOTS) return;
    const f = this.virt[slot] || this.frames[slot];
    f.pressed = 0; f.released = 0;
  }
  device(slot: number): DeviceKind {
    if (slot < 0 || slot >= MAX_SLOTS) return 'kbm';
    return this.virt[slot] ? 'virtual' : this.slotLast[slot];
  }
  glyph(slot: number, btn: BtnName): string { return GLYPHS[this.device(slot)][btn] || ''; }
  uiGlyph(a: UiAction, slot = 0): string { return UI_GLYPHS[this.device(slot)][a] || ''; }
  uiActions(): UiAction[] {
    const q = this.uiQ, o = this.uiOut;
    if (o.length) o.length = 0;
    if (q.length) { for (let i = 0; i < q.length; i++) o.push(q[i]); q.length = 0; }
    return o;
  }
  setVirtual(slot: number, f: InputFrame | null): void {
    if (slot < 0 || slot >= MAX_SLOTS) return;
    this.virt[slot] = f;
    zero(this.frames[slot]);
    if (!f) {                                                   // hand back to the devices without replaying anything held meanwhile
      const p = this.slotPad[slot]; if (p >= 0) this.pSupp[p] |= this.pHeld[p];
      if (slot === 0) { this.kSupp |= this.kHeld; const t = this.touch; if (t) t.suppress |= t.held; }
    }
  }
  setTouchVisible(v: boolean): void {
    this.touchAllowed = v;
    const t = this.touch; if (!t) return;
    if (!v) { t.cancelAll(); return; }
    let hasTouch = false; try { hasTouch = navigator.maxTouchPoints > 0; } catch { /* ignore */ }
    if (hasTouch) { t.enabled = true; if (this.claim === CLAIM_NONE || this.claim === CLAIM_TOUCH) this.slotLast[0] = 'touch'; }
  }
  touchPrompt(label: string | null): void {
    const t = this.touch; if (!t) return;
    if (label) { t.setPrompt(label); this.promptT = performance.now() + 220; } else { t.setPrompt(null); this.promptT = 0; }
  }
  pointer(): Vec2 | null {
    const t = this.touch;
    if (this.slotLast[0] === 'touch' && t) {
      if (!t.freeSeen) return null;
      this.ptr.x = t.freeX - this.rl; this.ptr.y = t.freeY - this.rt; return this.ptr;
    }
    if (!this.mSeen) return null;
    this.ptr.x = this.mx - this.rl; this.ptr.y = this.my - this.rt; return this.ptr;
  }
  releaseSlot(slot: number): void {
    if (slot < 1 || slot >= MAX_SLOTS) return;
    const p = this.slotPad[slot];
    if (p >= 0) { this.pSlot[p] = -1; this.pSupp[p] |= this.pHeld[p]; }
    this.slotPad[slot] = -1; this.slotBound[slot] = 0; this.slotLast[slot] = 'kbm';
    zero(this.frames[slot]);
    for (let i = 0; i < MIX; i++) this.rEnd[slot * MIX + i] = 0;
    this.rNext[slot] = 0;
  }

  // ================================================================== rumble
  rumble(slot: number, strong: number, weak: number, ms: number): void {
    if (slot < 0 || slot >= MAX_SLOTS || !(ms > 0) || this.virt[slot]) return;
    if (G.settings && G.settings.rumble === false) return;
    strong = strong > 1 ? 1 : strong > 0 ? strong : 0; weak = weak > 1 ? 1 : weak > 0 ? weak : 0;
    const peak = strong > weak ? strong : weak;
    if (peak <= 0) return;
    const last = this.slotLast[slot], p = this.slotPad[slot];
    if (last === 'touch') { if (peak >= 0.3 && navigator.vibrate) { try { navigator.vibrate(Math.min(ms, 80)); } catch { /* not allowed */ } } return; }
    if (p < 0 || !this.pPresent[p] || last === 'kbm') return;     // only buzz a pad that is actually in the player's hands
    const now = performance.now(), o = slot * MIX;
    let k = -1, low = 9, lowK = 0;
    for (let i = 0; i < MIX; i++) {
      if (this.rEnd[o + i] <= now) { k = i; break; }
      const m = Math.max(this.rS[o + i], this.rW[o + i]); if (m < low) { low = m; lowK = i; }
    }
    if (k < 0) { if (peak < low) return; k = lowK; }
    this.rS[o + k] = strong; this.rW[o + k] = weak; this.rEnd[o + k] = now + Math.min(ms, 2000);
    this.applyRumble(slot, now);
  }
  /** Blend every live effect of a slot (per-motor max) and send it, unless that blend is already what is playing. */
  private applyRumble(slot: number, now: number): void {
    const o = slot * MIX;
    let S = 0, W = 0, first = Infinity, lastEnd = 0;
    const off = G.settings && G.settings.rumble === false;
    for (let i = 0; i < MIX; i++) {
      const e = this.rEnd[o + i];
      if (e <= now) continue;
      if (off) { this.rEnd[o + i] = 0; continue; }
      if (this.rS[o + i] > S) S = this.rS[o + i];
      if (this.rW[o + i] > W) W = this.rW[o + i];
      if (e < first) first = e;
      if (e > lastEnd) lastEnd = e;
    }
    if (lastEnd === 0) { this.rNext[slot] = 0; this.rAppEnd[slot] = 0; this.rAppS[slot] = 0; this.rAppW[slot] = 0; if (off) this.playRumble(slot, 0, 0, 0); return; }
    this.rNext[slot] = first;
    // a weaker or shorter newcomer changes nothing audible: never restart (and so never cut) the running effect
    if (S === this.rAppS[slot] && W === this.rAppW[slot] && this.rAppEnd[slot] > now && this.rAppEnd[slot] >= first - 1) return;
    const dur = first === lastEnd ? first - now : first - now + 24;   // overlap the hand-over to the next blend by a frame
    this.rAppS[slot] = S; this.rAppW[slot] = W; this.rAppEnd[slot] = first;
    this.playRumble(slot, S, W, dur);
  }
  private playRumble(slot: number, strong: number, weak: number, ms: number): void {
    const pi = this.slotPad[slot]; if (pi < 0) return;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : null;
      const pad = pads && pi < pads.length ? pads[pi] : null;
      const act = pad ? (pad as any).vibrationActuator : null;
      if (!act) return;
      if (ms <= 0) { if (act.reset) { const r = act.reset(); if (r && r.catch) r.catch(noop); } return; }
      if (!act.playEffect) return;
      const prm = this.rParams; prm.duration = Math.max(1, Math.round(ms)); prm.strongMagnitude = strong; prm.weakMagnitude = weak;
      const pr = act.playEffect('dual-rumble', prm);
      if (pr && pr.catch) pr.catch(noop);
    } catch { /* haptics are a nicety */ }
  }
}

export function createInput(): InputService { return new Input(); }
