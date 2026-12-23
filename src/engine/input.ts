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

export class InputManager {
  private keys = new Set<string>();
  private mouseNdcX = 0;
  private mouseNdcY = 0;
  private mouseMoved = false;
  private mouseButtons = { left: false, right: false, middle: false };
  private settings: GameSettings;

  // Co-op slot management
  public couchCoopEnabled = false;
  public couchP2Joined = false;
  private prevGamepadButtons = new Map<number, boolean[]>();
  private lastNavTime = 0;
  private navCallback: ((action: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'cancel' | 'pause') => void) | null = null;
  private onP2JoinCallback: (() => void) | null = null;

  public touch: TouchState = {
    active: false,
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

  public setMenuNavHandler(cb: typeof this.navCallback): void {
    this.navCallback = cb;
  }

  public setP2JoinHandler(cb: () => void): void {
    this.onP2JoinCallback = cb;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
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
    });

    window.addEventListener('mousedown', (e) => {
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
      // Allow right-click parry/secondary smoothly in combat
      if ((e.target as HTMLElement)?.id === 'gl-canvas' || (e.target as HTMLElement)?.id === 'overlay-canvas') {
        e.preventDefault();
      }
    });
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

  public getMouseNdc(): { x: number; y: number; active: boolean } {
    return { x: this.mouseNdcX, y: this.mouseNdcY, active: this.mouseMoved };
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

      // Allow Gamepad 1 (or any extra pad) to hot-join Couch Co-op!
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

    // 1. Touch twin-stick
    if (this.touch.active) {
      const autoFire = this.settings.autoFireTouch && this.touch.aimMag > 0.42;
      return {
        moveX: this.touch.moveX,
        moveY: this.touch.moveY,
        aimX: this.touch.aimX,
        aimY: this.touch.aimY,
        aimActive: this.touch.aimMag > 0.15,
        firePrimary: this.touch.firePrimary || autoFire,
        fireSecondary: this.touch.fireSecondary,
        boost: this.touch.boost,
        parry: this.touch.parry,
        vent: this.touch.vent,
        pause: this.consumePausePress(),
        source: 'touch',
      };
    }

    // 2. Keyboard + Mouse input
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
    const kmag = Math.hypot(kx, ky);
    if (kmag > 1) {
      kx /= kmag;
      ky /= kmag;
    }

    // 3. Gamepad 0 (if no couch P2 is using pad 0, OR always allow pad 0 for P1 unless KB+M is active and pad 0 is assigned to P2)
    const kbmActive =
      kmag > 0 ||
      this.mouseButtons.left ||
      this.mouseButtons.right ||
      this.keys.has('Space') ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('KeyE') ||
      this.keys.has('KeyQ');

    const pad0 = pads[0];
    if (pad0 && !(this.couchCoopEnabled && pads.length === 1 && kbmActive)) {
      const ls = processStick(pad0.axes[0] ?? 0, (pad0.axes[1] ?? 0) * (this.settings.invertY ? -1 : 1), dz, 1.35);
      const rs = processStick(pad0.axes[2] ?? 0, (pad0.axes[3] ?? 0) * (this.settings.invertY ? -1 : 1), dz, 1.85);
      const rt = (pad0.buttons[7]?.value ?? 0) > 0.25 || Boolean(pad0.buttons[7]?.pressed);
      const lt = (pad0.buttons[6]?.value ?? 0) > 0.25 || Boolean(pad0.buttons[6]?.pressed);
      const rb = Boolean(pad0.buttons[5]?.pressed);
      const lb = Boolean(pad0.buttons[4]?.pressed);
      const btnA = Boolean(pad0.buttons[0]?.pressed);
      const btnX = Boolean(pad0.buttons[2]?.pressed);
      const btnB = Boolean(pad0.buttons[1]?.pressed);
      const padHasActivity = ls.mag > 0 || rs.mag > 0 || rt || lt || rb || lb || btnA || btnX || btnB;

      if (padHasActivity && !kbmActive) {
        return {
          moveX: ls.x,
          moveY: ls.y,
          aimX: rs.x,
          aimY: rs.y,
          aimActive: rs.mag > 0.12,
          firePrimary: rt || rs.mag > 0.85,
          fireSecondary: rb || btnB,
          boost: lt || btnA,
          parry: lb,
          vent: btnX,
          pause: this.consumePausePress(),
          source: 'gamepad',
          gamepadIndex: pad0.index,
        };
      }
    }

    const worldAim = screenToWorld(this.mouseNdcX, this.mouseNdcY);
    return {
      moveX: kx,
      moveY: ky,
      aimX: 0,
      aimY: 0,
      aimActive: this.mouseMoved,
      aimWorldX: worldAim.x,
      aimWorldY: worldAim.y,
      firePrimary: this.mouseButtons.left || this.keys.has('KeyJ'),
      fireSecondary: this.keys.has('KeyQ') || this.mouseButtons.middle || this.keys.has('KeyK'),
      boost: this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      parry: this.mouseButtons.right || this.keys.has('KeyE') || this.keys.has('KeyF'),
      vent: this.keys.has('KeyR'),
      pause: this.consumePausePress(),
      source: 'kbm',
    };
  }

  public samplePlayer2(): PlayerInputState | null {
    if (!this.couchCoopEnabled) return null;
    const pads = this.getConnectedGamepads();
    const dz = this.settings.deadzone;

    // If 2+ gamepads: pad 1 controls P2. If 1 gamepad + KB/M P1: pad 0 controls P2!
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
      return {
        moveX: ls.x,
        moveY: ls.y,
        aimX: rs.x,
        aimY: rs.y,
        aimActive: rs.mag > 0.12,
        firePrimary: rt || rs.mag > 0.78,
        fireSecondary: rb || btnB,
        boost: lt || btnA,
        parry: lb,
        vent: btnX,
        pause: false,
        source: 'gamepad',
        gamepadIndex: pad.index,
      };
    }

    // Fallback: Split-keyboard IJKL + U/O/N/M for testing couch co-op without a gamepad!
    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyJ')) mx -= 1;
    if (this.keys.has('KeyL')) mx += 1;
    if (this.keys.has('KeyI')) my -= 1;
    if (this.keys.has('KeyK')) my += 1;
    const m = Math.hypot(mx, my);
    if (m > 1) {
      mx /= m;
      my /= m;
    }
    return {
      moveX: mx,
      moveY: my,
      aimX: mx,
      aimY: my,
      aimActive: m > 0.1,
      firePrimary: this.keys.has('KeyU') || this.keys.has('Enter'),
      fireSecondary: this.keys.has('KeyO'),
      boost: this.keys.has('KeyN'),
      parry: this.keys.has('KeyM'),
      vent: this.keys.has('KeyP'),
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
