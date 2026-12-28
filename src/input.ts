export interface Actions {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  aimActive: boolean;
  fire: boolean;
  dash: boolean;
  grenade: boolean;
  reload: boolean;
  swap: boolean;
  pause: boolean;
  usingGamepad: boolean;
  usingTouch: boolean;
}

const empty = (): Actions => ({
  moveX: 0,
  moveZ: 0,
  aimX: 0,
  aimZ: 0,
  aimActive: false,
  fire: false,
  dash: false,
  grenade: false,
  reload: false,
  swap: false,
  pause: false,
  usingGamepad: false,
  usingTouch: false,
});

export class Input {
  keys = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  mouseDown = false;
  wheel = 0;
  actions = empty();
  prev = empty();
  invertY = false;
  agent: Partial<Actions> | null = null;
  touchMove = { x: 0, y: 0, id: -1 };
  touchAim = { x: 0, y: 0, id: -1 };
  touchFire = false;
  touchDash = false;
  touchNade = false;
  touchReload = false;
  touchSwap = false;
  touchPause = false;
  gpIndex = -1;
  menuDir = { x: 0, y: 0 };
  menuConfirm = false;
  menuBack = false;
  anyStart = false;
  // Enter and Escape as the menus take them: set once for each press, and cleared by the menus each frame.
  uiKeys = { confirm: false, back: false };
  // The way the last weapon swap went: the wheel up is -1, all else is 1.
  swapDir = 1;
  latch = { dash: false, grenade: false, reload: false, swap: false, pause: false };

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") this.latch.dash = true;
      if (e.code === "KeyG" || e.code === "KeyE") this.latch.grenade = true;
      if (e.code === "KeyR") this.latch.reload = true;
      if (e.code === "KeyQ") this.latch.swap = true;
      if (e.code === "Escape" || e.code === "KeyP") this.latch.pause = true;
      if (!e.repeat) {
        if (e.code === "Enter" || e.code === "NumpadEnter") this.uiKeys.confirm = true;
        if (e.code === "Escape") this.uiKeys.back = true;
      }
      this.anyStart = true;
      this.markPointer();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    canvas.addEventListener("mousemove", (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.markPointer();
    });
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 0) this.mouseDown = true;
      this.anyStart = true;
      this.markPointer();
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    canvas.addEventListener("wheel", (e) => {
      this.wheel += Math.sign(e.deltaY);
    }, { passive: true });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.bindTouch();
    window.addEventListener("gamepadconnected", (e) => {
      if (e.gamepad) this.gpIndex = e.gamepad.index;
    });
  }

  bindTouch() {
    const moveEl = document.getElementById("stick-move")!;
    const aimEl = document.getElementById("stick-aim")!;
    const bindStick = (
      el: HTMLElement,
      slot: { x: number; y: number; id: number },
    ) => {
      const knob = el.querySelector(".knob") as HTMLElement;
      const set = (cx: number, cy: number) => {
        const r = el.getBoundingClientRect();
        const x = cx - (r.left + r.width / 2);
        const y = cy - (r.top + r.height / 2);
        const m = Math.hypot(x, y) || 1;
        const max = r.width * 0.38;
        const k = Math.min(1, m / max);
        slot.x = (x / m) * k;
        slot.y = (y / m) * k;
        knob.style.left = `${38 + slot.x * 32}px`;
        knob.style.top = `${38 + slot.y * 32}px`;
      };
      const clear = () => {
        slot.x = 0;
        slot.y = 0;
        slot.id = -1;
        knob.style.left = "38px";
        knob.style.top = "38px";
      };
      el.addEventListener("pointerdown", (e) => {
        el.setPointerCapture(e.pointerId);
        slot.id = e.pointerId;
        set(e.clientX, e.clientY);
        this.markTouch();
        this.anyStart = true;
      });
      el.addEventListener("pointermove", (e) => {
        if (slot.id === e.pointerId) set(e.clientX, e.clientY);
      });
      el.addEventListener("pointerup", (e) => {
        if (slot.id === e.pointerId) clear();
      });
      el.addEventListener("pointercancel", () => clear());
    };
    bindStick(moveEl, this.touchMove);
    bindStick(aimEl, this.touchAim);

    const hold = (id: string, flag: "touchFire" | "touchDash" | "touchNade" | "touchReload" | "touchSwap" | "touchPause") => {
      const el = document.getElementById(id)!;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this[flag] = true;
        this.markTouch();
        this.anyStart = true;
      });
      el.addEventListener("pointerup", () => {
        this[flag] = false;
      });
      el.addEventListener("pointerleave", () => {
        this[flag] = false;
      });
    };
    hold("btn-fire", "touchFire");
    hold("btn-dash", "touchDash");
    hold("btn-nade", "touchNade");
    hold("btn-reload", "touchReload");
    hold("btn-swap", "touchSwap");
    hold("btn-pause-touch", "touchPause");
  }

  markTouch() {
    this.actions.usingTouch = true;
  }

  markPointer() {
    if (!matchMedia("(pointer: coarse)").matches) this.actions.usingTouch = false;
  }

  pollGamepad() {
    const pads = navigator.getGamepads?.() ?? [];
    let gp: Gamepad | null = null;
    if (this.gpIndex >= 0) gp = pads[this.gpIndex];
    if (!gp) {
      for (const p of pads) if (p) { gp = p; this.gpIndex = p.index; break; }
    }
    return gp;
  }

  // The pad as the menus read it. sample() does the same in a mission; outside one nothing calls
  // sample(), so the menus call this each frame.
  pollMenu() {
    this.menuDir = { x: 0, y: 0 };
    this.menuConfirm = false;
    this.menuBack = false;
    const gp = this.pollGamepad();
    if (!gp) return;
    const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
    const lx = dz(gp.axes[0] ?? 0);
    const ly = dz(gp.axes[1] ?? 0);
    const b = gp.buttons;
    this.menuDir.x = (b[15]?.pressed ? 1 : 0) - (b[14]?.pressed ? 1 : 0) || (Math.abs(lx) > 0.6 ? Math.sign(lx) : 0);
    this.menuDir.y = (b[13]?.pressed ? 1 : 0) - (b[12]?.pressed ? 1 : 0) || (Math.abs(ly) > 0.6 ? Math.sign(ly) : 0);
    this.menuConfirm = !!(b[0]?.pressed);
    this.menuBack = !!(b[1]?.pressed);
    if (lx || ly || b.some((x) => x?.pressed)) this.anyStart = true;
  }

  sample(aimWorld: { x: number; z: number } | null) {
    this.prev = { ...this.actions };
    const a = empty();
    a.usingTouch = this.actions.usingTouch;
    const k = this.keys;
    a.moveX = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    a.moveZ = (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
    a.fire = this.mouseDown || k.has("KeyJ");
    a.dash = this.latch.dash || k.has("Space") || k.has("ShiftLeft") || k.has("ShiftRight");
    a.grenade = this.latch.grenade || k.has("KeyG") || k.has("KeyE");
    a.reload = this.latch.reload || k.has("KeyR");
    a.swap = this.latch.swap || k.has("KeyQ") || this.wheel !== 0;
    a.pause = this.latch.pause || k.has("Escape") || k.has("KeyP");
    this.latch.dash = this.latch.grenade = this.latch.reload = this.latch.swap = this.latch.pause = false;
    this.swapDir = this.wheel < 0 ? -1 : 1;
    this.wheel = 0;

    if (Math.hypot(this.touchMove.x, this.touchMove.y) > 0.12) {
      a.moveX = this.touchMove.x;
      a.moveZ = this.touchMove.y;
      a.usingTouch = true;
    }
    if (Math.hypot(this.touchAim.x, this.touchAim.y) > 0.18) {
      a.aimX = this.touchAim.x;
      a.aimZ = this.invertY ? -this.touchAim.y : this.touchAim.y;
      a.aimActive = true;
      a.fire = a.fire || Math.hypot(this.touchAim.x, this.touchAim.y) > 0.55;
      a.usingTouch = true;
    }
    if (this.touchFire) a.fire = true;
    if (this.touchDash) a.dash = true;
    if (this.touchNade) a.grenade = true;
    if (this.touchReload) a.reload = true;
    if (this.touchSwap) a.swap = true;
    if (this.touchPause) a.pause = true;

    const gp = this.pollGamepad();
    this.menuDir = { x: 0, y: 0 };
    this.menuConfirm = false;
    this.menuBack = false;
    if (gp) {
      const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
      const lx = dz(gp.axes[0] ?? 0);
      const ly = dz(gp.axes[1] ?? 0);
      const rx = dz(gp.axes[2] ?? 0);
      const ry = dz(gp.axes[3] ?? 0);
      if (lx || ly) {
        a.moveX = lx;
        a.moveZ = ly;
        a.usingGamepad = true;
      }
      if (rx || ry) {
        a.aimX = rx;
        a.aimZ = this.invertY ? -ry : ry;
        a.aimActive = true;
        a.usingGamepad = true;
      }
      const b = gp.buttons;
      if ((b[7]?.value ?? 0) > 0.3 || b[0]?.pressed) a.fire = true;
      if (b[1]?.pressed) a.dash = true;
      if (b[2]?.pressed) a.reload = true;
      if (b[3]?.pressed) a.swap = true;
      if (b[4]?.pressed) a.grenade = true;
      if (b[5]?.pressed) a.fire = true;
      if (b[9]?.pressed) a.pause = true;
      if (b[0]?.pressed || b[9]?.pressed || Math.abs(lx) + Math.abs(ly) + Math.abs(rx) + Math.abs(ry) > 0) {
        a.usingGamepad = true;
        this.anyStart = true;
      }
      this.menuDir.x = (b[15]?.pressed ? 1 : 0) - (b[14]?.pressed ? 1 : 0) || (Math.abs(lx) > 0.6 ? Math.sign(lx) : 0);
      this.menuDir.y = (b[13]?.pressed ? 1 : 0) - (b[12]?.pressed ? 1 : 0) || (Math.abs(ly) > 0.6 ? Math.sign(ly) : 0);
      this.menuConfirm = !!(b[0]?.pressed);
      this.menuBack = !!(b[1]?.pressed);
    }

    if (aimWorld && !a.aimActive) {
      a.aimX = aimWorld.x;
      a.aimZ = aimWorld.z;
      a.aimActive = true;
    }

    if (this.agent) {
      if (this.agent.moveX !== undefined) a.moveX = this.agent.moveX;
      if (this.agent.moveZ !== undefined) a.moveZ = this.agent.moveZ;
      if (this.agent.aimX !== undefined) a.aimX = this.agent.aimX;
      if (this.agent.aimZ !== undefined) a.aimZ = this.agent.aimZ;
      if (this.agent.fire !== undefined) a.fire = this.agent.fire;
      if (this.agent.dash !== undefined) a.dash = this.agent.dash;
      if (this.agent.grenade !== undefined) a.grenade = this.agent.grenade;
      if (this.agent.reload !== undefined) a.reload = this.agent.reload;
      if (this.agent.swap !== undefined) a.swap = this.agent.swap;
      a.aimActive = true;
    }

    const ml = Math.hypot(a.moveX, a.moveZ);
    if (ml > 1) {
      a.moveX /= ml;
      a.moveZ /= ml;
    }
    this.actions = a;
    return a;
  }

  pressed(name: keyof Actions) {
    return !!this.actions[name] && !this.prev[name];
  }

  rumble(ms = 80, mag = 0.4) {
    const gp = this.pollGamepad();
    const act = gp?.vibrationActuator;
    if (act) act.playEffect("dual-rumble", { duration: ms, strongMagnitude: mag, weakMagnitude: mag * 0.6 }).catch(() => {});
  }
}
