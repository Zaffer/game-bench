import { INPUT_BUFFER_WINDOW } from '../config';

export type InputDeviceKind = 'keyboard' | 'gamepad' | 'touch';

export interface PlayerInputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  hasAimVector: boolean;
  attackHeld: boolean;
  attackChargeTime: number;
  attackReleased: boolean;
  chargeReleaseBuffer: number;
  heavyBuffer: number;
  attackBuffer: number;
  dashBuffer: number;
  parryBuffer: number;
  skillBuffer: number;
  interactBuffer: number;
  swapBuffer: number;
  potionBuffer: number;
  petBuffer: number;
}

function emptyInput(): PlayerInputState {
  return {
    moveX: 0,
    moveY: 0,
    aimX: 1,
    aimY: 0,
    hasAimVector: false,
    attackHeld: false,
    attackChargeTime: 0,
    attackReleased: false,
    chargeReleaseBuffer: 0,
    heavyBuffer: 0,
    attackBuffer: 0,
    dashBuffer: 0,
    parryBuffer: 0,
    skillBuffer: 0,
    interactBuffer: 0,
    swapBuffer: 0,
    potionBuffer: 0,
    petBuffer: 0,
  };
}

export class InputManager {
  readonly keys = new Set<string>();
  readonly mouse = { x: 0, y: 0, left: false, leftShift: false, right: false, active: false, lastMoveMs: 0 };
  readonly players: PlayerInputState[] = [emptyInput(), emptyInput(), emptyInput(), emptyInput()];
  activeDevice: InputDeviceKind =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth <= 920
      ? 'touch'
      : 'keyboard';
  connectedGamepads = 0;

  readonly touch = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aiming: false,
    attackHeld: false,
  };

  // Dedicated programmatic agent movement & aim vectors (NEVER trigger touch UI!)
  readonly agentMove = { x: 0, y: 0, active: false };
  readonly agentAim = { x: 1, y: 0, active: false };

  uiEvents: Array<'pause' | 'map' | 'inventory' | 'ping' | 'confirm' | 'cancel' | 'up' | 'down' | 'left' | 'right'> = [];
  joinRequests: number[] = [];

  private prevPadButtons: Map<number, boolean[]> = new Map();
  private padToPlayer: Map<number, number> = new Map();
  private stickNavCooldown = 0;
  private canvas: HTMLCanvasElement;
  private onUnlockAudio: () => void;
  private p2KeyboardSplit = false;

  constructor(canvas: HTMLCanvasElement, onUnlockAudio: () => void) {
    this.canvas = canvas;
    this.onUnlockAudio = onUnlockAudio;
    this.bindEvents();
  }

  setP2KeyboardSplit(enabled: boolean): void {
    this.p2KeyboardSplit = enabled;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      this.onUnlockAudio();
      // Never hijack typing inside WebRTC room code inputs or text fields!
      const activeEl = document.activeElement as HTMLElement | null;
      const activeTag = activeEl?.tagName ?? '';
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeEl?.isContentEditable) {
        if (e.code === 'Escape') activeEl?.blur();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);
      this.activeDevice = 'keyboard';

      if (!wasDown) {
        if (e.code === 'KeyJ' || e.code === 'KeyZ') {
          this.mouse.active = false; // Pure keyboard combat never gets hijacked by idle mouse cursor!
          this.players[0].attackBuffer = INPUT_BUFFER_WINDOW;
        }
        if (e.code === 'KeyL') {
          this.mouse.active = false;
          this.players[0].heavyBuffer = INPUT_BUFFER_WINDOW;
        }
        if (e.code === 'Space') this.players[0].dashBuffer = INPUT_BUFFER_WINDOW;
        if (e.code === 'KeyK' || e.code === 'KeyX') this.players[0].parryBuffer = INPUT_BUFFER_WINDOW;
        if (e.code === 'KeyQ') this.players[0].skillBuffer = INPUT_BUFFER_WINDOW;
        if (e.code === 'KeyE') this.players[0].interactBuffer = INPUT_BUFFER_WINDOW;
        if (e.code === 'KeyR' || e.code === 'Tab') {
          if (e.code === 'Tab') e.preventDefault();
          this.players[0].swapBuffer = INPUT_BUFFER_WINDOW;
        }
        if (e.code === 'KeyF' || e.code === 'Digit1') this.players[0].potionBuffer = INPUT_BUFFER_WINDOW;
        if (e.code === 'KeyC') this.players[0].petBuffer = INPUT_BUFFER_WINDOW;

        if (this.p2KeyboardSplit) {
          if (e.code === 'Slash' || e.code === 'Numpad1') this.players[1].attackBuffer = INPUT_BUFFER_WINDOW;
          if (e.code === 'BracketRight' || e.code === 'Numpad6') this.players[1].heavyBuffer = INPUT_BUFFER_WINDOW;
          if (e.code === 'ShiftRight' || e.code === 'Numpad0') this.players[1].dashBuffer = INPUT_BUFFER_WINDOW;
          if (e.code === 'Period' || e.code === 'Numpad2') this.players[1].parryBuffer = INPUT_BUFFER_WINDOW;
          if (e.code === 'Comma' || e.code === 'Numpad3') this.players[1].skillBuffer = INPUT_BUFFER_WINDOW;
          if (e.code === 'Enter' || e.code === 'NumpadEnter') this.players[1].interactBuffer = INPUT_BUFFER_WINDOW;
          if (e.code === 'Quote' || e.code === 'Numpad4') this.players[1].swapBuffer = INPUT_BUFFER_WINDOW;
          if (e.code === 'Semicolon' || e.code === 'Numpad5') this.players[1].potionBuffer = INPUT_BUFFER_WINDOW;
        }

        if (e.code === 'Escape') this.uiEvents.push('pause');
        if (e.code === 'KeyM') this.uiEvents.push('map');
        if (e.code === 'KeyI') this.uiEvents.push('inventory');
        if (e.code === 'KeyG') this.uiEvents.push('ping');
        if (e.code === 'ArrowUp') this.uiEvents.push('up');
        if (e.code === 'ArrowDown') this.uiEvents.push('down');
        if (e.code === 'ArrowLeft') this.uiEvents.push('left');
        if (e.code === 'ArrowRight') this.uiEvents.push('right');
        if (e.code === 'Enter') this.uiEvents.push('confirm');
      }
    });

    window.addEventListener('gamepaddisconnected', (e: GamepadEvent) => {
      this.padToPlayer.delete(e.gamepad.index);
      this.prevPadButtons.delete(e.gamepad.index);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.left = false;
      this.mouse.leftShift = false;
      this.mouse.right = false;
      this.touch.moveX = 0;
      this.touch.moveY = 0;
      this.touch.aiming = false;
      this.touch.attackHeld = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
      this.mouse.active = true;
      this.mouse.lastMoveMs = performance.now();
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.onUnlockAudio();
      this.activeDevice = 'keyboard';
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
      this.mouse.active = true;
      this.mouse.lastMoveMs = performance.now();
      if (e.button === 0) {
        this.mouse.left = true;
        this.mouse.leftShift = e.shiftKey;
        if (e.shiftKey) {
          this.players[0].heavyBuffer = INPUT_BUFFER_WINDOW;
        } else {
          this.players[0].attackBuffer = INPUT_BUFFER_WINDOW;
        }
      } else if (e.button === 2) {
        this.mouse.right = true;
        this.players[0].parryBuffer = INPUT_BUFFER_WINDOW;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.mouse.left = false;
        this.mouse.leftShift = false;
      }
      if (e.button === 2) this.mouse.right = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('touchstart', () => {
      this.onUnlockAudio();
      this.activeDevice = 'touch';
    });

    window.addEventListener('gamepadconnected', () => {
      this.activeDevice = 'gamepad';
    });
  }

  // Triggered by real mobile touch buttons (switches glyphs to touch)
  triggerTouchAction(action: 'attack' | 'heavy' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'pet' | 'ping'): void {
    this.onUnlockAudio();
    this.activeDevice = 'touch';
    if (action === 'ping') {
      this.uiEvents.push('ping');
      return;
    }
    this.triggerBufferedAction(0, action);
  }

  // Triggered by programmatic Agent API (NEVER falsely triggers touch controls on desktop!)
  triggerAgentAction(action: 'attack' | 'heavy' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'pet'): void {
    this.onUnlockAudio();
    this.triggerBufferedAction(0, action);
  }

  private triggerBufferedAction(
    slot: number,
    action: 'attack' | 'heavy' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'pet'
  ): void {
    const p = this.players[slot];
    if (!p) return;
    if (action === 'attack') p.attackBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'heavy') p.heavyBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'dash') p.dashBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'parry') p.parryBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'skill') p.skillBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'interact') p.interactBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'swap') p.swapBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'potion') p.potionBuffer = INPUT_BUFFER_WINDOW;
    if (action === 'pet') p.petBuffer = INPUT_BUFFER_WINDOW;
  }

  rumble(playerIdx: number, strong: number, weak: number, ms: number): void {
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const [padIndex, slot] of this.padToPlayer.entries()) {
        if (slot !== playerIdx) continue;
        const gp = pads[padIndex];
        const act = gp?.vibrationActuator as
          | { playEffect?: (type: string, params: Record<string, number>) => Promise<void> }
          | undefined;
        act?.playEffect?.('dual-rumble', {
          startDelay: 0,
          duration: ms,
          weakMagnitude: Math.min(1, weak),
          strongMagnitude: Math.min(1, strong),
        });
      }
    } catch {
      // Ignore
    }
  }

  poll(dt: number, activePlayerCount: number, player0ScreenPos?: { x: number; y: number }): void {
    for (const p of this.players) {
      const wasHeld = p.attackHeld;
      p.attackBuffer = Math.max(0, p.attackBuffer - dt);
      p.heavyBuffer = Math.max(0, p.heavyBuffer - dt);
      p.chargeReleaseBuffer = Math.max(0, p.chargeReleaseBuffer - dt);
      p.dashBuffer = Math.max(0, p.dashBuffer - dt);
      p.parryBuffer = Math.max(0, p.parryBuffer - dt);
      p.skillBuffer = Math.max(0, p.skillBuffer - dt);
      p.interactBuffer = Math.max(0, p.interactBuffer - dt);
      p.swapBuffer = Math.max(0, p.swapBuffer - dt);
      p.potionBuffer = Math.max(0, p.potionBuffer - dt);
      p.petBuffer = Math.max(0, p.petBuffer - dt);
      p.moveX = 0;
      p.moveY = 0;
      p.hasAimVector = false;
      p.attackHeld = false;
      p.attackReleased = false;
      void wasHeld;
    }

    const p0 = this.players[0];
    const prevHeld0 = p0.attackChargeTime > 0;
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || (!this.p2KeyboardSplit && this.keys.has('ArrowLeft'))) kx -= 1;
    if (this.keys.has('KeyD') || (!this.p2KeyboardSplit && this.keys.has('ArrowRight'))) kx += 1;
    if (this.keys.has('KeyW') || (!this.p2KeyboardSplit && this.keys.has('ArrowUp'))) ky -= 1;
    if (this.keys.has('KeyS') || (!this.p2KeyboardSplit && this.keys.has('ArrowDown'))) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      p0.moveX = kx / len;
      p0.moveY = ky / len;
    }
    p0.attackHeld = (this.mouse.left && !this.mouse.leftShift) || this.keys.has('KeyJ') || this.keys.has('KeyZ') || this.touch.attackHeld;

    // Only apply mouse aim if mouse moved recently (< 1.6s) OR mouse button is held!
    const mouseFresh = this.mouse.left || this.mouse.right || performance.now() - this.mouse.lastMoveMs < 1600;
    if (this.mouse.active && mouseFresh && player0ScreenPos) {
      const dx = this.mouse.x - player0ScreenPos.x;
      const dy = this.mouse.y - player0ScreenPos.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        p0.aimX = dx / d;
        p0.aimY = dy / d;
        p0.hasAimVector = true;
      }
    }

    if (Math.hypot(this.touch.moveX, this.touch.moveY) > 0.08) {
      p0.moveX = this.touch.moveX;
      p0.moveY = this.touch.moveY;
    }
    if (this.agentMove.active) {
      p0.moveX = this.agentMove.x;
      p0.moveY = this.agentMove.y;
    }
    if (this.agentAim.active) {
      p0.aimX = this.agentAim.x;
      p0.aimY = this.agentAim.y;
      p0.hasAimVector = true;
    }
    if (this.touch.aiming) {
      p0.aimX = this.touch.aimX;
      p0.aimY = this.touch.aimY;
      p0.hasAimVector = true;
    }

    if (this.p2KeyboardSplit) {
      const p1 = this.players[1];
      let x2 = 0;
      let y2 = 0;
      if (this.keys.has('ArrowLeft')) x2 -= 1;
      if (this.keys.has('ArrowRight')) x2 += 1;
      if (this.keys.has('ArrowUp')) y2 -= 1;
      if (this.keys.has('ArrowDown')) y2 += 1;
      if (x2 !== 0 || y2 !== 0) {
        const l = Math.hypot(x2, y2);
        p1.moveX = x2 / l;
        p1.moveY = y2 / l;
      }
      p1.attackHeld = this.keys.has('Slash') || this.keys.has('Numpad1');
    }

    // Multi-Gamepad Polling
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let count = 0;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      count++;
      let slot = this.padToPlayer.get(gp.index);
      if (slot === undefined) {
        const used = new Set(this.padToPlayer.values());
        slot = used.size === 0 ? 0 : [1, 2, 3, 0].find((s) => !used.has(s)) ?? 0;
        this.padToPlayer.set(gp.index, slot);
      }

      const prev = this.prevPadButtons.get(gp.index) ?? [];
      const cur = gp.buttons.map((b) => b.pressed || b.value > 0.5);
      const justPressed = (idx: number) => Boolean(cur[idx] && !prev[idx]);

      if (slot >= activePlayerCount && (justPressed(9) || justPressed(0))) {
        this.joinRequests.push(slot);
      }

      const p = this.players[slot];
      const dz = 0.18;
      const lx = Math.abs(gp.axes[0] ?? 0) > dz ? gp.axes[0] : 0;
      const ly = Math.abs(gp.axes[1] ?? 0) > dz ? gp.axes[1] : 0;
      const rx = Math.abs(gp.axes[2] ?? 0) > dz ? gp.axes[2] : 0;
      const ry = Math.abs(gp.axes[3] ?? 0) > dz ? gp.axes[3] : 0;

      const lMag = Math.hypot(lx, ly);
      if (lMag > dz) {
        if (lMag > 1) {
          p.moveX = lx / lMag;
          p.moveY = ly / lMag;
        } else {
          p.moveX = lx;
          p.moveY = ly;
        }
        this.activeDevice = 'gamepad';
      }
      if (Math.hypot(rx, ry) > dz) {
        const l = Math.hypot(rx, ry);
        p.aimX = rx / l;
        p.aimY = ry / l;
        p.hasAimVector = true;
        this.activeDevice = 'gamepad';
      }

      if (justPressed(2)) {
        p.attackBuffer = INPUT_BUFFER_WINDOW;
        this.activeDevice = 'gamepad';
      }
      if (justPressed(7)) {
        p.heavyBuffer = INPUT_BUFFER_WINDOW;
        this.activeDevice = 'gamepad';
      }
      // Only X (button 2) builds Hold-Charge; RT (button 7) fires a crisp single Charged Heavy with ZERO double-fire!
      if (cur[2]) p.attackHeld = true;
      if (justPressed(1)) p.dashBuffer = INPUT_BUFFER_WINDOW;
      if (justPressed(4)) p.parryBuffer = INPUT_BUFFER_WINDOW;
      if (justPressed(3)) p.skillBuffer = INPUT_BUFFER_WINDOW;
      if (justPressed(0)) p.interactBuffer = INPUT_BUFFER_WINDOW;
      if (justPressed(5)) p.swapBuffer = INPUT_BUFFER_WINDOW;
      if (justPressed(6)) p.potionBuffer = INPUT_BUFFER_WINDOW;
      if (justPressed(11)) p.petBuffer = INPUT_BUFFER_WINDOW;

      if (slot === 0) {
        if (justPressed(9)) this.uiEvents.push('pause');
        if (justPressed(8)) this.uiEvents.push(cur[4] ? 'inventory' : 'map');
        if (justPressed(10)) this.uiEvents.push('ping');
        if (justPressed(0)) this.uiEvents.push('confirm');
        if (justPressed(1)) this.uiEvents.push('cancel');
        if (justPressed(12)) this.uiEvents.push('up');
        if (justPressed(13)) this.uiEvents.push('down');
        if (justPressed(14)) this.uiEvents.push('left');
        if (justPressed(15)) this.uiEvents.push('right');
        // Smooth debounced Left-Stick menu navigation for full TV / couch controller comfort!
        this.stickNavCooldown = Math.max(0, this.stickNavCooldown - dt);
        if (this.stickNavCooldown <= 0 && (Math.abs(lx) > 0.58 || Math.abs(ly) > 0.58)) {
          if (Math.abs(lx) > Math.abs(ly)) this.uiEvents.push(lx > 0 ? 'right' : 'left');
          else this.uiEvents.push(ly > 0 ? 'down' : 'up');
          this.stickNavCooldown = 0.2;
        } else if (Math.abs(lx) < 0.25 && Math.abs(ly) < 0.25) {
          this.stickNavCooldown = 0;
        }
      }

      this.prevPadButtons.set(gp.index, cur);
    }
    this.connectedGamepads = count;

    // Track hold-charge heavy attack timer across all players (synced 1:1 with chargeRatio & playChargeReady at 0.48s!)
    // Dedicated chargeReleaseBuffer (0.18s) survives hitstop (dt === 0) & attack recovery so Hold-Heavy NEVER drops or double-winds!
    for (const p of this.players) {
      if (p.attackHeld) {
        p.attackChargeTime += dt;
      } else {
        if (p.attackChargeTime >= 0.48) {
          p.attackReleased = true;
          p.chargeReleaseBuffer = 0.18;
        }
        p.attackChargeTime = 0;
      }
    }
    void prevHeld0;
  }

  glyph(action: 'attack' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'map'): string {
    if (this.activeDevice === 'gamepad') {
      const m = { attack: 'X', dash: 'B', parry: 'LB', skill: 'Y', interact: 'A', swap: 'RB', potion: 'LT', map: 'View' };
      return m[action];
    }
    if (this.activeDevice === 'touch') {
      const m = { attack: 'ATK', dash: 'DASH', parry: 'PARRY', skill: 'SKILL', interact: 'ACT', swap: 'SWAP', potion: 'HEAL', map: 'MAP' };
      return m[action];
    }
    const m = { attack: 'LMB/J', dash: 'SPACE', parry: 'RMB/K', skill: 'Q', interact: 'E', swap: 'R', potion: 'F', map: 'M' };
    return m[action];
  }
}
