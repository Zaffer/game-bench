import type { GameSettings, PlayerInputState } from '../types';

interface StickResult {
  x: number;
  y: number;
  mag: number;
}

function processStick(rawX: number, rawY: number, deadzone: number, curvePower: number): StickResult {
  const mag = Math.hypot(rawX, rawY);
  if (mag < deadzone) return { x: 0, y: 0, mag: 0 };
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  const curved = Math.pow(scaled, curvePower);
  return {
    x: (rawX / mag) * curved,
    y: (rawY / mag) * curved,
    mag: curved,
  };
}

export interface TouchState {
  active: boolean;
  hasSeenTouchPointer: boolean;
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimMag: number;
  firePrimary: boolean;
  fireSecondary: boolean;
  boost: boolean;
  parry: boolean;
  vent: boolean;
}

interface EdgeBufferState {
  prevBoost: boolean;
  prevParry: boolean;
  prevVent: boolean;
  boostBufUntil: number;
  parryBufUntil: number;
  ventBufUntil: number;
}

const INPUT_BUFFER_MS = 135;

export class InputManager {
  private keys = new Set<string>();
  private mouseNdcX = 0;
  private mouseNdcY = 0;
  private mouseMoved = false;
  private mouseButtons = { left: false, right: false, middle: false };
  private settings: GameSettings;

  // Hysteresis so micro stick drift doesn't fight mouse+keyboard
  private lastKbmActivityMs = 0;
  private lastPad0ActivityMs = 0;

  // Per-player edge-triggered ability buffers (135ms input buffer!)
  private edgeP1: EdgeBufferState = { prevBoost: false, prevParry: false, prevVent: false, boostBufUntil: 0, parryBufUntil: 0, ventBufUntil: 0 };
  private edgeP2: EdgeBufferState = { prevBoost: false, prevParry: false, prevVent: false, boostBufUntil: 0, parryBufUntil: 0, ventBufUntil: 0 };

  public couchCoopEnabled = false;
  public couchP2Joined = false;
  private prevGamepadButtons = new Map<number, boolean[]>();
  private lastNavTime = 0;
  private navCallback: ((action: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'cancel' | 'pause') => void) | null = null;
  private onP2JoinCallback: (() => void) | null = null;

  public touch: TouchState = {
    active: false,
    hasSeenTouchPointer: false,
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aimMag: 0,
    firePrimary: false,
    fireSecondary: false,
    boost: false,
    parry: false,
    vent: false,
  };

  private pauseJustPressed = false;
  private prevEscape = false;

  constructor(settings: GameSettings) {
    this.settings = settings;
    this.bindEvents();
  }

  public updateSettings(s: GameSettings): void {
    this.settings = s;
  }

  public isAutoFireTouch(): boolean {
    return this.settings.autoFireTouch;
  }

  public setMenuNavHandler(cb: typeof this.navCallback): void {
    this.navCallback = cb;
  }

  public setP2JoinHandler(cb: () => void): void {
    this.onP2JoinCallback = cb;
  }

  public shouldShowTouchControls(): boolean {
    if (this.touch.hasSeenTouchPointer) return true;
    const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const mobileScreen = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 820;
    return Boolean(coarse && mobileScreen);
  }

  private bindEvents(): void {
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        this.touch.hasSeenTouchPointer = true;
      } else if (e.pointerType === 'mouse') {
        this.touch.active = false;
        this.touch.hasSeenTouchPointer = false;
        this.lastKbmActivityMs = performance.now();
      }
    });

    window.addEventListener('keydown', (e) => {
      this.touch.active = false;
      this.lastKbmActivityMs = performance.now();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
          e.preventDefault();
        }
      }
      this.keys.add(e.code);
      if (e.code === 'Escape' && !this.prevEscape) {
        this.pauseJustPressed = true;
        this.prevEscape = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Escape') this.prevEscape = false;
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseButtons.left = false;
      this.mouseButtons.right = false;
    });

    window.addEventListener('mousemove', (e) => {
      this.mouseNdcX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      this.mouseNdcY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      this.mouseMoved = true;
      this.lastKbmActivityMs = performance.now();
    });

    window.addEventListener('mousedown', (e) => {
      this.lastKbmActivityMs = performance.now();
      if (e.button === 0) this.mouseButtons.left = true;
      if (e.button === 2) this.mouseButtons.right = true;
      if (e.button === 1) this.mouseButtons.middle = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseButtons.left = false;
      if (e.button === 2) this.mouseButtons.right = false;
      if (e.button === 1) this.mouseButtons.middle = false;
    });

    window.addEventListener('contextmenu', (e) => {
      if ((e.target as HTMLElement)?.id === 'gl-canvas' || (e.target as HTMLElement)?.id === 'overlay-canvas') {
        e.preventDefault();
      }
    });
  }

  private sampleEdges(buf: EdgeBufferState, rawBoost: boolean, rawParry: boolean, rawVent: boolean): { boost: boolean; parry: boolean; vent: boolean } {
    const now = performance.now();
    if (rawBoost && !buf.prevBoost) buf.boostBufUntil = now + INPUT_BUFFER_MS;
    if (rawParry && !buf.prevParry) buf.parryBufUntil = now + INPUT_BUFFER_MS;
    if (rawVent && !buf.prevVent) buf.ventBufUntil = now + INPUT_BUFFER_MS;
    buf.prevBoost = rawBoost;
    buf.prevParry = rawParry;
    buf.prevVent = rawVent;
    return {
      boost: now <= buf.boostBufUntil,
      parry: now <= buf.parryBufUntil,
      vent: now <= buf.ventBufUntil,
    };
  }

  public consumeEdgeBuffer(playerIdx: 0 | 1, kind: 'boost' | 'parry' | 'vent'): void {
    const buf = playerIdx === 0 ? this.edgeP1 : this.edgeP2;
    if (kind === 'boost') buf.boostBufUntil = 0;
    else if (kind === 'parry') buf.parryBufUntil = 0;
    else buf.ventBufUntil = 0;
  }

  public getConnectedGamepads(): Gamepad[] {
    if (!navigator.getGamepads) return [];
    const list = navigator.getGamepads();
    const out: Gamepad[] = [];
    for (let i = 0; i < list.length; i++) {
      const gp = list[i];
      if (gp && gp.connected) out.push(gp);
    }
    return out;
  }

  public consumePausePress(): boolean {
    const p = this.pauseJustPressed;
    this.pauseJustPressed = false;
    return p;
  }

  public pollMenuNavigation(): void {
    const pads = this.getConnectedGamepads();
    if (pads.length === 0) return;

    const now = performance.now();
    for (const gp of pads) {
      const prev = this.prevGamepadButtons.get(gp.index) ?? [];
      const pressed = (idx: number) => Boolean(gp.buttons[idx]?.pressed);
      const justPressed = (idx: number) => pressed(idx) && !prev[idx];

      if (gp.index >= 1 && !this.couchP2Joined && (justPressed(0) || justPressed(9))) {
        this.couchCoopEnabled = true;
        this.couchP2Joined = true;
        this.onP2JoinCallback?.();
      }

      if (gp.index === 0 && this.navCallback) {
        if (justPressed(0)) this.navCallback('confirm');
        else if (justPressed(1)) this.navCallback('cancel');
        else if (justPressed(9)) {
          this.pauseJustPressed = true;
          this.navCallback('pause');
        } else if (now - this.lastNavTime > 175) {
          const lx = gp.axes[0] ?? 0;
          const ly = gp.axes[1] ?? 0;
          if (pressed(12) || ly < -0.55) {
            this.lastNavTime = now;
            this.navCallback('up');
          } else if (pressed(13) || ly > 0.55) {
            this.lastNavTime = now;
            this.navCallback('down');
          } else if (pressed(14) || lx < -0.55) {
            this.lastNavTime = now;
            this.navCallback('left');
          } else if (pressed(15) || lx > 0.55) {
            this.lastNavTime = now;
            this.navCallback('right');
          }
        }
      }

      this.prevGamepadButtons.set(
        gp.index,
        gp.buttons.map((b) => Boolean(b.pressed))
      );
    }
  }

  public samplePlayer1(screenToWorld: (ndcX: number, ndcY: number) => { x: number; y: number }): PlayerInputState {
    const pads = this.getConnectedGamepads();
    const dz = this.settings.deadzone;
    const now = performance.now();

    // 1. Touch twin-stick
    if (this.touch.active) {
      const autoFire = this.settings.autoFireTouch && this.touch.aimMag > 0.42;
      const edges = this.sampleEdges(this.edgeP1, this.touch.boost, this.touch.parry, this.touch.vent);
      return {
        moveX: this.touch.moveX,
        moveY: this.touch.moveY,
        aimX: this.touch.aimX,
        aimY: this.touch.aimY,
        aimActive: this.touch.aimMag > 0.15,
        firePrimary: this.touch.firePrimary || autoFire,
        fireSecondary: this.touch.fireSecondary,
        boost: edges.boost,
        parry: edges.parry,
        vent: edges.vent,
        pause: this.consumePausePress(),
        source: 'touch',
      };
    }

    // 2. Keyboard + Mouse input (NOTE: KeyJ/KeyK are disabled for P1 when split-keyboard Couch Co-op is active!)
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || (!this.couchCoopEnabled && this.keys.has('ArrowLeft'))) kx -= 1;
    if (this.keys.has('KeyD') || (!this.couchCoopEnabled && this.keys.has('ArrowRight'))) kx += 1;
    if (this.keys.has('KeyW') || (!this.couchCoopEnabled && this.keys.has('ArrowUp'))) ky -= 1;
    if (this.keys.has('KeyS') || (!this.couchCoopEnabled && this.keys.has('ArrowDown'))) ky += 1;
    const kmag = Math.hypot(kx, ky);
    if (kmag > 1) {
      kx /= kmag;
      ky /= kmag;
    }

    // When Couch Co-op is enabled with only 1 gamepad, lock Pad 0 permanently to P2 so P1's KBM never loses control!
    const pad0 = pads[0];
    const allowPad0ForP1 = !(this.couchCoopEnabled && pads.length === 1);
    if (pad0 && allowPad0ForP1) {
      const ls = processStick(pad0.axes[0] ?? 0, (pad0.axes[1] ?? 0) * (this.settings.invertY ? -1 : 1), dz, 1.35);
      const rs = processStick(pad0.axes[2] ?? 0, (pad0.axes[3] ?? 0) * (this.settings.invertY ? -1 : 1), dz, 1.85);
      const rt = (pad0.buttons[7]?.value ?? 0) > 0.25 || Boolean(pad0.buttons[7]?.pressed);
      const lt = (pad0.buttons[6]?.value ?? 0) > 0.25 || Boolean(pad0.buttons[6]?.pressed);
      const rb = Boolean(pad0.buttons[5]?.pressed);
      const lb = Boolean(pad0.buttons[4]?.pressed);
      const btnA = Boolean(pad0.buttons[0]?.pressed);
      const btnX = Boolean(pad0.buttons[2]?.pressed);
      const btnB = Boolean(pad0.buttons[1]?.pressed);
      const padHasActivity = ls.mag > 0.05 || rs.mag > 0.05 || rt || lt || rb || lb || btnA || btnX || btnB;

      if (padHasActivity) this.lastPad0ActivityMs = now;
      if (this.lastPad0ActivityMs > this.lastKbmActivityMs + 150) {
        const edges = this.sampleEdges(this.edgeP1, lt || btnA, lb, btnX);
        return {
          moveX: ls.x,
          moveY: ls.y,
          aimX: rs.x,
          aimY: rs.y,
          aimActive: rs.mag > 0.12,
          firePrimary: rt || rs.mag > 0.85,
          fireSecondary: rb || btnB,
          boost: edges.boost,
          parry: edges.parry,
          vent: edges.vent,
          pause: this.consumePausePress(),
          source: 'gamepad',
          gamepadIndex: pad0.index,
        };
      }
    }

    const allowAltKeys = !this.couchCoopEnabled;
    const rawBoost = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const rawParry = this.mouseButtons.right || this.keys.has('KeyE') || this.keys.has('KeyF');
    const rawVent = this.keys.has('KeyR');
    const edges = this.sampleEdges(this.edgeP1, rawBoost, rawParry, rawVent);

    const worldAim = screenToWorld(this.mouseNdcX, this.mouseNdcY);
    return {
      moveX: kx,
      moveY: ky,
      aimX: 0,
      aimY: 0,
      aimActive: this.mouseMoved,
      aimWorldX: worldAim.x,
      aimWorldY: worldAim.y,
      firePrimary: this.mouseButtons.left || (allowAltKeys && this.keys.has('KeyJ')),
      fireSecondary: this.keys.has('KeyQ') || this.mouseButtons.middle || (allowAltKeys && this.keys.has('KeyK')),
      boost: edges.boost,
      parry: edges.parry,
      vent: edges.vent,
      pause: this.consumePausePress(),
      source: 'kbm',
    };
  }

  public samplePlayer2(): PlayerInputState | null {
    if (!this.couchCoopEnabled) return null;
    const pads = this.getConnectedGamepads();
    const dz = this.settings.deadzone;

    const pad = pads.length >= 2 ? pads[1] : pads[0];
    if (pad) {
      const ls = processStick(pad.axes[0] ?? 0, pad.axes[1] ?? 0, dz, 1.35);
      const rs = processStick(pad.axes[2] ?? 0, pad.axes[3] ?? 0, dz, 1.85);
      const rt = (pad.buttons[7]?.value ?? 0) > 0.25 || Boolean(pad.buttons[7]?.pressed);
      const lt = (pad.buttons[6]?.value ?? 0) > 0.25 || Boolean(pad.buttons[6]?.pressed);
      const rb = Boolean(pad.buttons[5]?.pressed);
      const lb = Boolean(pad.buttons[4]?.pressed);
      const btnA = Boolean(pad.buttons[0]?.pressed);
      const btnX = Boolean(pad.buttons[2]?.pressed);
      const btnB = Boolean(pad.buttons[1]?.pressed);
      const edges = this.sampleEdges(this.edgeP2, lt || btnA, lb, btnX);
      return {
        moveX: ls.x,
        moveY: ls.y,
        aimX: rs.x,
        aimY: rs.y,
        aimActive: rs.mag > 0.12,
        firePrimary: rt || rs.mag > 0.78,
        fireSecondary: rb || btnB,
        boost: edges.boost,
        parry: edges.parry,
        vent: edges.vent,
        pause: false,
        source: 'gamepad',
        gamepadIndex: pad.index,
      };
    }

    // Conflict-free Split-Keyboard P2: IJKL (or Arrows) + U fire + O secondary + N boost + M parry + P vent!
    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyJ') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyL') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyI') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyK') || this.keys.has('ArrowDown')) my += 1;
    const m = Math.hypot(mx, my);
    if (m > 1) {
      mx /= m;
      my /= m;
    }
    const edges = this.sampleEdges(this.edgeP2, this.keys.has('KeyN'), this.keys.has('KeyM'), this.keys.has('KeyP'));
    return {
      moveX: mx,
      moveY: my,
      aimX: mx,
      aimY: my,
      aimActive: m > 0.1,
      firePrimary: this.keys.has('KeyU') || this.keys.has('Enter'),
      fireSecondary: this.keys.has('KeyO'),
      boost: edges.boost,
      parry: edges.parry,
      vent: edges.vent,
      pause: false,
      source: 'kbm',
    };
  }

  public triggerRumble(gamepadIndex: number | undefined, weak: number, strong: number, durationMs: number): void {
    if (!this.settings.rumble || gamepadIndex === undefined) return;
    const pads = navigator.getGamepads?.();
    const gp = pads?.[gamepadIndex];
    const actuator = (gp as Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: unknown) => Promise<void> } })
      ?.vibrationActuator;
    if (!actuator?.playEffect) return;
    try {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.min(1, Math.max(0, weak)),
          strongMagnitude: Math.min(1, Math.max(0, strong)),
        })
        .catch(() => {});
    } catch {
      // ignore unsupported hardware
    }
  }
}
