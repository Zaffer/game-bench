// Unified Input Manager: Keyboard + Mouse (WASD & Click-to-Move) + Touch + Multi-Gamepad + Rumble + Agent hooks
import { screenDirToWorldDir } from './math.js';

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouse = {
      x: 0,
      y: 0,
      down: false,
      rightDown: false,
      justClicked: false,
      justRightClicked: false,
      wheelDelta: 0,
      worldX: 0,
      worldY: 0,
    };

    this.touch = {
      active: false,
      joyX: 0,
      joyY: 0,
      actions: new Set(),
      justActions: new Set(),
    };

    // Active input mode for adaptive HUD prompts ('kbm' | 'gamepad' | 'touch')
    this.mode = 'kbm';
    this.tvMode = false;

    // Gamepad state for up to 2 players (Couch Co-op!)
    this.pads = [
      { connected: false, id: '', lx: 0, ly: 0, rx: 0, ry: 0, buttons: {}, prevButtons: {} },
      { connected: false, id: '', lx: 0, ly: 0, rx: 0, ry: 0, buttons: {}, prevButtons: {} },
    ];

    // Agent virtual override state
    this.agentMove = null; // { wx, wy, until }
    this.agentQueue = [];

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const code = e.code;
      if (!this.keys.has(code)) this.justPressed.add(code);
      this.keys.add(code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (this.mode !== 'kbm') this.mode = 'kbm';
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      this.mouse.rightDown = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mode !== 'kbm') this.mode = 'kbm';
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      if (e.button === 0) {
        this.mouse.down = true;
        this.mouse.justClicked = true;
      } else if (e.button === 2) {
        this.mouse.rightDown = true;
        this.mouse.justRightClicked = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rightDown = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('wheel', (e) => {
      this.mouse.wheelDelta += Math.sign(e.deltaY);
    }, { passive: true });

    window.addEventListener('touchstart', () => {
      this.mode = 'touch';
      this.touch.active = true;
    }, { passive: true });

    window.addEventListener('gamepadconnected', (e) => {
      this.mode = 'gamepad';
      const idx = Math.min(1, e.gamepad.index);
      this.pads[idx].connected = true;
      this.pads[idx].id = e.gamepad.id;
    });

    window.addEventListener('gamepaddisconnected', (e) => {
      const idx = Math.min(1, e.gamepad.index);
      this.pads[idx].connected = false;
    });
  }

  triggerTouchAction(name) {
    this.mode = 'touch';
    this.touch.active = true;
    this.touch.justActions.add(name);
    this.touch.actions.add(name);
  }

  releaseTouchAction(name) {
    this.touch.actions.delete(name);
  }

  setTouchJoy(x, y) {
    this.mode = 'touch';
    this.touch.active = true;
    this.touch.joyX = x;
    this.touch.joyY = y;
  }

  pollGamepads() {
    if (!navigator.getGamepads) return;
    const rawPads = navigator.getGamepads();
    for (let i = 0; i < 2; i++) {
      const p = this.pads[i];
      const gp = rawPads[i];
      if (!gp || !gp.connected) {
        p.connected = false;
        continue;
      }
      p.connected = true;
      p.id = gp.id;
      const dz = 0.18;
      const ax0 = Math.abs(gp.axes[0] || 0) > dz ? gp.axes[0] : 0;
      const ax1 = Math.abs(gp.axes[1] || 0) > dz ? gp.axes[1] : 0;
      const ax2 = Math.abs(gp.axes[2] || 0) > dz ? gp.axes[2] : 0;
      const ax3 = Math.abs(gp.axes[3] || 0) > dz ? gp.axes[3] : 0;
      p.lx = ax0;
      p.ly = ax1;
      p.rx = ax2;
      p.ry = ax3;
      p.prevButtons = { ...p.buttons };
      p.buttons = {};
      gp.buttons.forEach((b, bi) => {
        const pressed = b.pressed || b.value > 0.45;
        p.buttons[bi] = pressed;
        if (pressed && !p.prevButtons[bi] && i === 0) {
          this.mode = 'gamepad';
        }
      });
      if ((Math.abs(ax0) > 0.3 || Math.abs(ax1) > 0.3) && i === 0) {
        this.mode = 'gamepad';
      }
    }
  }

  padPressed(padIdx, btn) {
    const p = this.pads[padIdx];
    return !!(p && p.connected && p.buttons[btn]);
  }

  padJustPressed(padIdx, btn) {
    const p = this.pads[padIdx];
    return !!(p && p.connected && p.buttons[btn] && !p.prevButtons[btn]);
  }

  rumble(padIdx = 0, duration = 90, weak = 0.35, strong = 0.55) {
    try {
      const gps = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = gps[padIdx];
      if (gp && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
        gp.vibrationActuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          weakMagnitude: weak,
          strongMagnitude: strong,
        }).catch(() => {});
      }
    } catch {
      // ignore unsupported
    }
  }

  // Returns normalized world-space movement vector for Player 1
  getP1MoveVector() {
    // Agent override
    if (this.agentMove && performance.now() < this.agentMove.until) {
      return { x: this.agentMove.wx, y: this.agentMove.wy, active: true };
    }

    let sx = 0;
    let sy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) sy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) sy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sx += 1;

    // Touch joystick
    if (Math.abs(this.touch.joyX) > 0.05 || Math.abs(this.touch.joyY) > 0.05) {
      sx = this.touch.joyX;
      sy = this.touch.joyY;
    }

    // Gamepad 0 left stick or d-pad
    const p0 = this.pads[0];
    if (p0.connected) {
      if (Math.abs(p0.lx) > 0 || Math.abs(p0.ly) > 0) {
        sx = p0.lx;
        sy = p0.ly;
      } else {
        if (p0.buttons[14]) sx -= 1;
        if (p0.buttons[15]) sx += 1;
        if (p0.buttons[12]) sy -= 1;
        if (p0.buttons[13]) sy += 1;
      }
    }

    if (Math.abs(sx) < 1e-3 && Math.abs(sy) < 1e-3) {
      return { x: 0, y: 0, active: false };
    }
    const w = screenDirToWorldDir(sx, sy);
    const mag = Math.min(1, Math.hypot(sx, sy));
    return { x: w.x * mag, y: w.y * mag, active: true };
  }

  // Returns normalized world-space movement vector for Couch Co-op Player 2 (Gamepad 1 or IJKL)
  getP2MoveVector() {
    let sx = 0;
    let sy = 0;
    const p1 = this.pads[1];
    if (p1.connected) {
      if (Math.abs(p1.lx) > 0 || Math.abs(p1.ly) > 0) {
        sx = p1.lx;
        sy = p1.ly;
      }
    }
    if (this.keys.has('Numpad8')) sy -= 1;
    if (this.keys.has('Numpad5')) sy += 1;
    if (this.keys.has('Numpad4')) sx -= 1;
    if (this.keys.has('Numpad6')) sx += 1;
    if (Math.abs(sx) < 1e-3 && Math.abs(sy) < 1e-3) return { x: 0, y: 0, active: false };
    const w = screenDirToWorldDir(sx, sy);
    return { x: w.x, y: w.y, active: true };
  }

  // High-level action queries for P1 (Standard Gamepad mapping: 0=A, 1=B, 2=X, 3=Y, 4=LB, 5=RB, 6=LT, 7=RT, 8=Select, 9=Start, 12=Up, 13=Down, 14=Left, 15=Right)
  actionJustPressed(action) {
    if (this.touch.justActions.has(action)) return true;
    switch (action) {
      case 'attack': return this.justPressed.has('Space') || this.justPressed.has('KeyJ') || this.padJustPressed(0, 2);
      case 'dodge': return this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight') || this.justPressed.has('KeyK') || this.padJustPressed(0, 1);
      case 'parry': return this.justPressed.has('KeyT') || this.mouse.justRightClicked || this.padJustPressed(0, 4);
      case 'interact': return this.justPressed.has('KeyE') || this.justPressed.has('Enter') || this.padJustPressed(0, 0);
      case 'flask': return this.justPressed.has('KeyH') || this.justPressed.has('Digit5') || this.padJustPressed(0, 3);
      case 'lantern': return this.justPressed.has('KeyL') || this.padJustPressed(0, 12);
      case 'skill0': return this.justPressed.has('Digit1') || this.justPressed.has('KeyQ') || this.padJustPressed(0, 5);
      case 'skill1': return this.justPressed.has('Digit2') || this.justPressed.has('KeyR') || this.padJustPressed(0, 7);
      case 'skill2': return this.justPressed.has('Digit3') || this.justPressed.has('KeyF') || this.padJustPressed(0, 6);
      case 'skill3': return this.justPressed.has('Digit4') || this.justPressed.has('KeyV') || this.padJustPressed(0, 11);
      case 'petSkill': return this.justPressed.has('KeyZ') || this.padJustPressed(0, 13);
      case 'inventory': return this.justPressed.has('KeyI') || this.justPressed.has('KeyB');
      case 'skills': return this.justPressed.has('KeyU') || this.justPressed.has('KeyN');
      case 'map': return this.justPressed.has('KeyM') || this.justPressed.has('Tab') || this.padJustPressed(0, 8);
      case 'menu': return this.justPressed.has('Escape') || this.padJustPressed(0, 9);
      case 'quests': return this.justPressed.has('KeyO');
      case 'pets': return this.justPressed.has('KeyP');
      case 'cards': return this.justPressed.has('KeyG');
      case 'craft': return this.justPressed.has('KeyC');
      case 'homestead': return this.justPressed.has('KeyY');
      case 'uiUp': return this.justPressed.has('ArrowUp') || this.justPressed.has('KeyW') || this.padJustPressed(0, 12);
      case 'uiDown': return this.justPressed.has('ArrowDown') || this.justPressed.has('KeyS') || this.padJustPressed(0, 13);
      case 'uiLeft': return this.justPressed.has('ArrowLeft') || this.justPressed.has('KeyA') || this.padJustPressed(0, 14);
      case 'uiRight': return this.justPressed.has('ArrowRight') || this.justPressed.has('KeyD') || this.padJustPressed(0, 15);
      case 'uiConfirm': return this.justPressed.has('Enter') || this.justPressed.has('Space') || this.padJustPressed(0, 0);
      case 'uiBack': return this.justPressed.has('Escape') || this.justPressed.has('Backspace') || this.padJustPressed(0, 1);
      case 'uiPrevTab': return this.justPressed.has('BracketLeft') || this.padJustPressed(0, 4);
      case 'uiNextTab': return this.justPressed.has('BracketRight') || this.padJustPressed(0, 5);
      default: return false;
    }
  }

  p2ActionJustPressed(action) {
    switch (action) {
      case 'attack': return this.padJustPressed(1, 2) || this.padJustPressed(1, 0) || this.justPressed.has('Numpad0');
      case 'dodge': return this.padJustPressed(1, 1) || this.justPressed.has('NumpadDecimal');
      case 'skill0': return this.padJustPressed(1, 5) || this.justPressed.has('Numpad7');
      case 'skill1': return this.padJustPressed(1, 7) || this.justPressed.has('Numpad9');
      case 'flask': return this.padJustPressed(1, 3) || this.justPressed.has('Numpad1');
      case 'join': return this.padJustPressed(1, 9) || this.padJustPressed(1, 0);
      default: return false;
    }
  }

  endFrame() {
    this.justPressed.clear();
    this.touch.justActions.clear();
    this.mouse.justClicked = false;
    this.mouse.justRightClicked = false;
    this.mouse.wheelDelta = 0;
  }
}
