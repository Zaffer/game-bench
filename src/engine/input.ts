import * as THREE from 'three/webgpu';

export type InputMode = 'kbm' | 'gamepad' | 'touch';

export interface TacticalInputFrame {
  moveX: number; // -1..1
  moveY: number; // -1..1 (-1 = North/-Z, +1 = South/+Z)
  aimDirX: number;
  aimDirZ: number;
  hasAimVector: boolean;
  aimWorldX: number | null;
  aimWorldZ: number | null;
  fire: boolean;
  dashPressed: boolean;
  reloadPressed: boolean;
  grenadePressed: boolean;
  supportPressed: boolean;
  swapWeaponPressed: boolean;
  supportSlotRequested: number | null;
  pausePressed: boolean;
}

export interface AgentInputOverride {
  moveX?: number;
  moveY?: number;
  aimX?: number;
  aimY?: number;
  aimWorldX?: number;
  aimWorldZ?: number;
  fire?: boolean;
  dash?: boolean;
  reload?: boolean;
  grenade?: boolean;
  support?: boolean;
  swapWeapon?: boolean;
  supportSlot?: number | null;
}

export interface MenuNavEvent {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  back: boolean;
}

export class InputManager {
  public mode: InputMode = 'kbm';
  public gamepadConnected = false;
  public gamepadName = '';
  public autoFireOnStick = true;
  public vibrationEnabled = true;

  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseNdc = new THREE.Vector2(0, 0);
  private mouseMoved = false;

  // Edge triggers queued for next simulation poll
  private qDash = false;
  private qReload = false;
  private qGrenade = false;
  private qSupport = false;
  private qSwapWeapon = false;
  private qPause = false;
  private qSupportSlot: number | null = null;

  // Touch dual-stick state
  public touchMoveX = 0;
  public touchMoveY = 0;
  public touchAimX = 0;
  public touchAimY = 0;
  public touchAimActive = false;
  public touchFire = false;

  // Gamepad previous button states & resting axis baseline (blocks stuck/drifting non-gamepad HID devices!)
  private prevGpButtons: boolean[] = [];
  private gpNavCooldown = 0;
  private gpAxisBaseline = new Map<number, number[]>();

  // Agent fair input override
  private agentOverride: AgentInputOverride | null = null;
  private prevAgentDash = false;
  private prevAgentReload = false;
  private prevAgentGrenade = false;
  private prevAgentSupport = false;
  private prevAgentSwap = false;

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private rayHit = new THREE.Vector3();
  private canvasEl: HTMLElement | null = null;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundBlur: () => void;
  private boundGpConnected: (e: GamepadEvent) => void;
  private boundGpDisconnected: () => void;

  public onModeChange?: (mode: InputMode) => void;
  public onFullscreenHotkey?: () => void;

  constructor() {
    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundMouseUp = (e) => this.handleMouseUp(e);
    this.boundWheel = (e) => this.handleWheel(e);
    this.boundContextMenu = (e) => {
      if (this.canvasEl && (e.target === this.canvasEl || this.canvasEl.contains(e.target as Node))) {
        e.preventDefault();
      }
    };
    this.boundBlur = () => {
      this.keys.clear();
      this.mouseDownLeft = false;
    };
    this.boundGpConnected = (e) => {
      this.gamepadConnected = true;
      this.gamepadName = e.gamepad.id;
      this.setMode('gamepad');
    };
    this.boundGpDisconnected = () => {
      this.gamepadConnected = false;
      this.gamepadName = '';
    };
  }

  public attach(canvasEl: HTMLElement): void {
    this.canvasEl = canvasEl;
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    window.addEventListener('wheel', this.boundWheel, { passive: true });
    window.addEventListener('contextmenu', this.boundContextMenu);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('gamepadconnected', this.boundGpConnected);
    window.addEventListener('gamepaddisconnected', this.boundGpDisconnected);

    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      this.setMode('touch');
    }
  }

  public detach(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('wheel', this.boundWheel);
    window.removeEventListener('contextmenu', this.boundContextMenu);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('gamepadconnected', this.boundGpConnected);
    window.removeEventListener('gamepaddisconnected', this.boundGpDisconnected);
  }

  public setMode(newMode: InputMode): void {
    if (this.mode !== newMode) {
      this.mode = newMode;
      this.onModeChange?.(newMode);
    }
  }

  public triggerTouchAction(action: 'dash' | 'reload' | 'grenade' | 'support' | 'swap' | 'pause'): void {
    this.setMode('touch');
    if (action === 'dash') this.qDash = true;
    else if (action === 'reload') this.qReload = true;
    else if (action === 'grenade') this.qGrenade = true;
    else if (action === 'support') this.qSupport = true;
    else if (action === 'swap') this.qSwapWeapon = true;
    else if (action === 'pause') this.qPause = true;
  }

  public selectSupportSlot(slot: number): void {
    this.qSupportSlot = Math.max(0, Math.min(3, slot));
  }

  public setAgentInput(override: AgentInputOverride | null): void {
    this.agentOverride = override;
    if (!override) {
      this.prevAgentDash = false;
      this.prevAgentReload = false;
      this.prevAgentGrenade = false;
      this.prevAgentSupport = false;
      this.prevAgentSwap = false;
    }
  }

  public rumble(intensity = 0.5, durationMs = 90): void {
    if (!this.vibrationEnabled) return;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const pad of pads) {
        if (!pad) continue;
        const actuator = (pad as unknown as {
          vibrationActuator?: {
            playEffect?: (type: string, params: Record<string, number>) => Promise<void>;
          };
        }).vibrationActuator;
        if (actuator?.playEffect) {
          void actuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: durationMs,
            weakMagnitude: Math.min(1, intensity * 0.65),
            strongMagnitude: Math.min(1, intensity),
          });
          break;
        }
      }
    } catch {
      // ignore unsupported haptics
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) &&
      !(e.target instanceof HTMLInputElement)
    ) {
      e.preventDefault();
    }
    this.setMode('kbm');
    if (!this.keys.has(code)) {
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.qDash = true;
      if (code === 'KeyR') this.qReload = true;
      if (code === 'KeyG' || code === 'KeyE') this.qGrenade = true;
      if (code === 'KeyF') this.qSupport = true;
      if (code === 'KeyQ') this.qSwapWeapon = true;
      if (code === 'Escape' || code === 'KeyP') this.qPause = true;
      if (code === 'Digit1') this.qSupportSlot = 0;
      if (code === 'Digit2') this.qSupportSlot = 1;
      if (code === 'Digit3') this.qSupportSlot = 2;
      if (code === 'Digit4') this.qSupportSlot = 3;
      if (code === 'F11') {
        e.preventDefault();
        this.onFullscreenHotkey?.();
      }
    }
    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.canvasEl) return;
    const rect = this.canvasEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.mouseMoved = true;
    this.setMode('kbm');
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.canvasEl) return;
    // Only engage firing when clicking inside canvas host (not UI buttons)
    const target = e.target as HTMLElement | null;
    if (target && target.closest('.ui-interactive')) return;
    this.setMode('kbm');
    if (e.button === 0) this.mouseDownLeft = true;
    if (e.button === 2) this.qDash = true;
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.mouseDownLeft = false;
  }

  private handleWheel(e: WheelEvent): void {
    if (Math.abs(e.deltaY) > 6) {
      this.qSwapWeapon = true;
    }
  }

  private getActiveGamepad(): Gamepad | null {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      if (pad.buttons.length < 10 || pad.axes.length < 4) continue;
      const idLow = (pad.id || '').toLowerCase();
      const isControllerLike =
        pad.mapping === 'standard' ||
        /xbox|playstation|dualshock|dualsense|gamepad|controller|pro controller|switch|8bitdo|logitech|mock/.test(idLow);
      if (!isControllerLike) continue;
      if (!this.gpAxisBaseline.has(pad.index)) {
        // Record initial resting axis values; any axis stuck near ±1 at rest is masked until centered
        this.gpAxisBaseline.set(
          pad.index,
          Array.from(pad.axes, (v) => (Math.abs(v) > 0.35 ? v : 0))
        );
      }
      this.gamepadConnected = true;
      this.gamepadName = pad.id;
      return pad;
    }
    return null;
  }

  private getCleanAxis(pad: Gamepad, idx: number, deadzone = 0.22): number {
    const raw = pad.axes[idx] ?? 0;
    const base = this.gpAxisBaseline.get(pad.index);
    if (base && base[idx] !== 0) {
      // Unmask once the user actually moves the stick back through center
      if (Math.abs(raw) < 0.25) {
        base[idx] = 0;
      } else if (Math.abs(raw - base[idx]) < 0.12) {
        return 0;
      }
    }
    return this.applyDeadzone(raw, deadzone);
  }

  private applyDeadzone(val: number, deadzone = 0.18): number {
    if (Math.abs(val) < deadzone) return 0;
    const sign = Math.sign(val);
    return (sign * (Math.abs(val) - deadzone)) / (1 - deadzone);
  }

  public pollMenuNavigation(dt: number): MenuNavEvent {
    const ev: MenuNavEvent = {
      up: false,
      down: false,
      left: false,
      right: false,
      confirm: false,
      back: false,
    };
    const pad = this.getActiveGamepad();
    if (!pad) return ev;

    this.gpNavCooldown = Math.max(0, this.gpNavCooldown - dt);
    const buttons = pad.buttons.map((b) => b.pressed);
    const edge = (i: number): boolean => Boolean(buttons[i] && !this.prevGpButtons[i]);

    const lx = this.getCleanAxis(pad, 0, 0.35);
    const ly = this.getCleanAxis(pad, 1, 0.35);

    if (edge(12) || (ly < -0.5 && this.gpNavCooldown <= 0)) {
      ev.up = true;
      this.gpNavCooldown = 0.2;
      this.setMode('gamepad');
    } else if (edge(13) || (ly > 0.5 && this.gpNavCooldown <= 0)) {
      ev.down = true;
      this.gpNavCooldown = 0.2;
      this.setMode('gamepad');
    }
    if (edge(14) || (lx < -0.5 && this.gpNavCooldown <= 0)) {
      ev.left = true;
      this.gpNavCooldown = 0.2;
      this.setMode('gamepad');
    } else if (edge(15) || (lx > 0.5 && this.gpNavCooldown <= 0)) {
      ev.right = true;
      this.gpNavCooldown = 0.2;
      this.setMode('gamepad');
    }

    if (edge(0)) {
      ev.confirm = true;
      this.setMode('gamepad');
    }
    if (edge(1) || edge(9)) {
      ev.back = true;
      this.setMode('gamepad');
    }

    this.prevGpButtons = buttons;
    return ev;
  }

  public pollGameplay(camera: THREE.Camera, playerX: number, playerZ: number): TacticalInputFrame {
    // 1. Fair Agent Override (if active)
    if (this.agentOverride) {
      const a = this.agentOverride;
      const moveX = clamp(a.moveX ?? 0, -1, 1);
      const moveY = clamp(a.moveY ?? 0, -1, 1);
      const len = Math.hypot(moveX, moveY);
      const nmx = len > 1 ? moveX / len : moveX;
      const nmy = len > 1 ? moveY / len : moveY;

      let aimDirX = 0;
      let aimDirZ = -1;
      let hasAimVector = false;
      let aimWorldX: number | null = null;
      let aimWorldZ: number | null = null;

      if (typeof a.aimWorldX === 'number' && typeof a.aimWorldZ === 'number') {
        aimWorldX = a.aimWorldX;
        aimWorldZ = a.aimWorldZ;
        const dx = aimWorldX - playerX;
        const dz = aimWorldZ - playerZ;
        const d = Math.hypot(dx, dz);
        if (d > 0.01) {
          aimDirX = dx / d;
          aimDirZ = dz / d;
          hasAimVector = true;
        }
      } else if (typeof a.aimX === 'number' || typeof a.aimY === 'number') {
        const ax = a.aimX ?? 0;
        const ay = a.aimY ?? 0;
        const d = Math.hypot(ax, ay);
        if (d > 0.05) {
          aimDirX = ax / d;
          aimDirZ = ay / d;
          hasAimVector = true;
        }
      }

      const dashPressed = Boolean(a.dash) && !this.prevAgentDash;
      const reloadPressed = Boolean(a.reload) && !this.prevAgentReload;
      const grenadePressed = Boolean(a.grenade) && !this.prevAgentGrenade;
      const supportPressed = Boolean(a.support) && !this.prevAgentSupport;
      const swapWeaponPressed = Boolean(a.swapWeapon) && !this.prevAgentSwap;

      this.prevAgentDash = Boolean(a.dash);
      this.prevAgentReload = Boolean(a.reload);
      this.prevAgentGrenade = Boolean(a.grenade);
      this.prevAgentSupport = Boolean(a.support);
      this.prevAgentSwap = Boolean(a.swapWeapon);

      const pausePressed = this.qPause;
      this.qPause = false;

      return {
        moveX: nmx,
        moveY: nmy,
        aimDirX,
        aimDirZ,
        hasAimVector,
        aimWorldX,
        aimWorldZ,
        fire: Boolean(a.fire),
        dashPressed,
        reloadPressed,
        grenadePressed,
        supportPressed,
        swapWeaponPressed,
        supportSlotRequested: typeof a.supportSlot === 'number' ? a.supportSlot : null,
        pausePressed,
      };
    }

    // 2. Keyboard Movement
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    // Touch Move
    if (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.05) {
      moveX = this.touchMoveX;
      moveY = this.touchMoveY;
    }

    let aimDirX = 0;
    let aimDirZ = 0;
    let hasAimVector = false;
    let aimWorldX: number | null = null;
    let aimWorldZ: number | null = null;
    let fire = this.mouseDownLeft || this.keys.has('Space') || this.touchFire;

    // 3. Gamepad Poll
    const pad = this.getActiveGamepad();
    if (pad) {
      const buttons = pad.buttons.map((b) => b.pressed);
      const edge = (i: number): boolean => Boolean(buttons[i] && !this.prevGpButtons[i]);

      const lx = this.getCleanAxis(pad, 0, 0.22);
      const ly = this.getCleanAxis(pad, 1, 0.22);
      if (Math.hypot(lx, ly) > 0.08) {
        moveX = lx;
        moveY = ly;
        this.setMode('gamepad');
      }

      const rx = this.getCleanAxis(pad, 2, 0.24);
      const ry = this.getCleanAxis(pad, 3, 0.24);
      const rMag = Math.hypot(rx, ry);
      if (rMag > 0.1) {
        aimDirX = rx / rMag;
        aimDirZ = ry / rMag;
        hasAimVector = true;
        this.setMode('gamepad');
        if (this.autoFireOnStick && rMag > 0.55) {
          fire = true;
        }
      }

      const rtVal = pad.buttons[7]?.value ?? 0;
      const ltVal = pad.buttons[6]?.value ?? 0;
      if (rtVal > 0.25 || buttons[7]) {
        fire = true;
        this.setMode('gamepad');
      }
      if ((ltVal > 0.45 && !(this.prevGpButtons[6])) || edge(0)) this.qDash = true; // LT or A
      if (edge(2)) this.qReload = true; // X / Square
      if (edge(5)) this.qGrenade = true; // RB / R1
      if (edge(3)) this.qSupport = true; // Y / Triangle
      if (edge(4)) this.qSwapWeapon = true; // LB / L1
      if (edge(9)) this.qPause = true; // Start / Options
      if (edge(12)) this.qSupportSlot = 0; // D-pad Up
      if (edge(15)) this.qSupportSlot = 1; // D-pad Right
      if (edge(13)) this.qSupportSlot = 2; // D-pad Down
      if (edge(14)) this.qSupportSlot = 3; // D-pad Left

      this.prevGpButtons = buttons;
    }

    // 4. Touch Aim Stick
    if (this.touchAimActive && Math.hypot(this.touchAimX, this.touchAimY) > 0.1) {
      const m = Math.hypot(this.touchAimX, this.touchAimY);
      aimDirX = this.touchAimX / m;
      aimDirZ = this.touchAimY / m;
      hasAimVector = true;
      if (this.autoFireOnStick && m > 0.42) {
        fire = true;
      }
    }

    // 5. Mouse Ground Raycast (if in KBM mode and no stick aim)
    if (!hasAimVector && this.mode === 'kbm' && this.mouseMoved) {
      this.raycaster.setFromCamera(this.mouseNdc, camera);
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit)) {
        aimWorldX = this.rayHit.x;
        aimWorldZ = this.rayHit.z;
        const dx = aimWorldX - playerX;
        const dz = aimWorldZ - playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.1) {
          aimDirX = dx / dist;
          aimDirZ = dz / dist;
          hasAimVector = true;
        }
      }
    }

    // Normalize movement vector
    const mLen = Math.hypot(moveX, moveY);
    if (mLen > 1) {
      moveX /= mLen;
      moveY /= mLen;
    }

    const frame: TacticalInputFrame = {
      moveX,
      moveY,
      aimDirX,
      aimDirZ,
      hasAimVector,
      aimWorldX,
      aimWorldZ,
      fire,
      dashPressed: this.qDash,
      reloadPressed: this.qReload,
      grenadePressed: this.qGrenade,
      supportPressed: this.qSupport,
      swapWeaponPressed: this.qSwapWeapon,
      supportSlotRequested: this.qSupportSlot,
      pausePressed: this.qPause,
    };

    // Consume edge triggers
    this.qDash = false;
    this.qReload = false;
    this.qGrenade = false;
    this.qSupport = false;
    this.qSwapWeapon = false;
    this.qSupportSlot = null;
    this.qPause = false;

    return frame;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
