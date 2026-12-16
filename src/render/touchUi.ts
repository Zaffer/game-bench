import { WEAPONS } from '../config';
import type { InputManager } from '../core/input';
import type { PlayerEntity } from '../entities/types';

export class TouchOverlay {
  private root: HTMLElement;
  private appEl: HTMLElement;
  private input: InputManager;
  private mounted = false;
  private stickTouchId: number | null = null;
  private stickCenter = { x: 0, y: 0 };
  private knobEl: HTMLElement | null = null;
  private skillBtn: HTMLButtonElement | null = null;
  private parryBtn: HTMLButtonElement | null = null;
  private dashBtn: HTMLButtonElement | null = null;
  private flaskBtn: HTMLButtonElement | null = null;
  private swapBtn: HTMLButtonElement | null = null;
  private pingBtn: HTMLButtonElement | null = null;
  private atkBtn: HTMLButtonElement | null = null;
  private isRanged = false;
  private clearAimTimer: number | null = null;
  private lastHudKey = '';

  constructor(root: HTMLElement, input: InputManager) {
    this.root = root;
    this.appEl = document.getElementById('app')!;
    this.input = input;
  }

  syncVisibility(showGameplayControls: boolean): void {
    // Strictly show touch controls ONLY when genuinely using touch input OR on small coarse-pointer phones (and NEVER when using a Bluetooth/Backbone gamepad!)
    const isCoarsePhone =
      window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches &&
      window.innerWidth <= 920;
    const shouldShow =
      showGameplayControls &&
      this.input.activeDevice !== 'gamepad' &&
      (this.input.activeDevice === 'touch' || isCoarsePhone);

    this.appEl.classList.toggle('touch-active', shouldShow);

    if (shouldShow && !this.mounted) {
      this.mount();
    } else if (!shouldShow && this.mounted) {
      this.root.innerHTML = '';
      this.mounted = false;
      this.skillBtn = null;
      this.parryBtn = null;
      this.dashBtn = null;
      this.flaskBtn = null;
      this.swapBtn = null;
      this.pingBtn = null;
      this.atkBtn = null;
      this.lastHudKey = '';
      if (this.clearAimTimer !== null) {
        window.clearTimeout(this.clearAimTimer);
        this.clearAimTimer = null;
      }
      this.input.touch.moveX = 0;
      this.input.touch.moveY = 0;
      this.input.touch.aiming = false;
      this.input.touch.attackHeld = false;
    }
  }

  updateState(p: PlayerEntity, showPing = false): void {
    if (!this.mounted) return;
    const wep = p.loadout[p.weaponIndex];
    this.isRanged = Boolean(WEAPONS[wep]?.ranged);
    const skillCd = Math.ceil(p.skillCooldown * 10) / 10;
    const skillReady = p.energy >= 25 && p.skillCooldown <= 0;
    const parryCd = p.parryCooldown > 0.05;
    const dashCd = p.dashCooldown > 0.05 || p.stamina < 16;
    const key = `${wep}|${p.potions}/${p.maxPotions}|${skillReady ? 1 : 0}|${skillCd.toFixed(1)}|${parryCd ? 1 : 0}|${dashCd ? 1 : 0}|${showPing ? 1 : 0}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    if (this.pingBtn) {
      this.pingBtn.style.display = showPing ? '' : 'none';
    }
    if (this.atkBtn) {
      this.atkBtn.classList.toggle('ranged-aim', this.isRanged);
      this.atkBtn.textContent = this.isRanged ? 'AIM' : 'ATK';
    }

    if (this.skillBtn) {
      this.skillBtn.classList.toggle('ready', skillReady);
      this.skillBtn.classList.toggle('on-cd', !skillReady);
      this.skillBtn.textContent = p.skillCooldown > 0.05 ? `${p.skillCooldown.toFixed(1)}s` : skillReady ? '★SKILL' : 'SKILL';
    }
    if (this.parryBtn) {
      this.parryBtn.classList.toggle('on-cd', parryCd);
    }
    if (this.dashBtn) {
      this.dashBtn.classList.toggle('on-cd', dashCd);
    }
    if (this.flaskBtn) {
      this.flaskBtn.textContent = `FLASK ${p.potions}/${p.maxPotions}`;
      this.flaskBtn.classList.toggle('empty', p.potions <= 0);
    }
    if (this.swapBtn) {
      const shortNames: Record<string, string> = {
        ashblade: 'BLADE',
        stormsling: 'SLING',
        emberknives: 'KNIVES',
        halberd: 'HALB',
      };
      this.swapBtn.textContent = `SWAP·${shortNames[wep] ?? 'WEP'}`;
      this.swapBtn.style.borderColor = WEAPONS[wep]?.color ?? '#cf982b';
    }
  }

  private mount(): void {
    this.mounted = true;
    this.root.innerHTML = `
      <div class="touch-stick-zone" id="touch-stick">
        <div class="touch-stick-knob" id="touch-knob"></div>
      </div>
      <div class="touch-quick-pills">
        <button class="touch-pill" data-act="swap">SWAP</button>
        <button class="touch-pill" data-act="potion">FLASK</button>
        <button class="touch-pill" data-act="pet">PET</button>
        <button class="touch-pill" data-act="ping" style="display:none">PING</button>
      </div>
      <div class="touch-action-arc">
        <button class="touch-btn arc-act" data-act="interact">ACT</button>
        <button class="touch-btn arc-heavy" data-act="heavy">HVY</button>
        <button class="touch-btn arc-skill" data-act="skill">SKILL</button>
        <button class="touch-btn arc-parry" data-act="parry">PARRY</button>
        <button class="touch-btn arc-dash" data-act="dash">DASH</button>
        <button class="touch-btn primary arc-atk" data-act="attack">ATK</button>
      </div>
    `;
    const stick = this.root.querySelector<HTMLElement>('#touch-stick')!;
    this.knobEl = this.root.querySelector<HTMLElement>('#touch-knob')!;
    this.skillBtn = this.root.querySelector<HTMLButtonElement>('[data-act="skill"]');
    this.parryBtn = this.root.querySelector<HTMLButtonElement>('[data-act="parry"]');
    this.dashBtn = this.root.querySelector<HTMLButtonElement>('[data-act="dash"]');
    this.flaskBtn = this.root.querySelector<HTMLButtonElement>('[data-act="potion"]');
    this.swapBtn = this.root.querySelector<HTMLButtonElement>('[data-act="swap"]');
    this.pingBtn = this.root.querySelector<HTMLButtonElement>('[data-act="ping"]');
    this.atkBtn = this.root.querySelector<HTMLButtonElement>('[data-act="attack"]');
    this.lastHudKey = '';

    stick.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      const rect = stick.getBoundingClientRect();
      this.stickTouchId = t.identifier;
      this.stickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.updateStick(t.clientX, t.clientY);
    });

    stick.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stickTouchId) this.updateStick(t.clientX, t.clientY);
      }
    });

    const resetStick = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stickTouchId) {
          this.stickTouchId = null;
          this.input.touch.moveX = 0;
          this.input.touch.moveY = 0;
          if (this.knobEl) this.knobEl.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    stick.addEventListener('touchend', resetStick);
    stick.addEventListener('touchcancel', resetStick);

    const aimArrow = document.createElement('div');
    aimArrow.className = 'touch-aim-arrow';
    aimArrow.textContent = '➤';
    this.root.appendChild(aimArrow);

    this.root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      const act = btn.dataset.act as 'attack' | 'heavy' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'pet' | 'ping';
      let activeTouchId: number | null = null;
      let aimOrigin = { x: 0, y: 0 };
      let draggedAim = false;
      let firedOnTouchStart = false;
      const isAimable = act === 'attack' || act === 'skill' || act === 'heavy';
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (activeTouchId !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        if (this.clearAimTimer !== null) {
          window.clearTimeout(this.clearAimTimer);
          this.clearAimTimer = null;
        }
        activeTouchId = t.identifier;
        aimOrigin = { x: t.clientX, y: t.clientY };
        draggedAim = false;
        firedOnTouchStart = false;
        this.input.activeDevice = 'touch';
        if (act === 'parry' || act === 'skill' || act === 'heavy' || act === 'attack') {
          navigator.vibrate?.(10);
        }
        if (act === 'attack') {
          if (!this.isRanged) {
            // Instant 0ms melee attack responsiveness + hold-to-charge on touchstart!
            this.input.touch.attackHeld = true;
            firedOnTouchStart = true;
            this.input.triggerTouchAction('attack');
          }
        } else if (act === 'heavy') {
          // Instant 0ms Heavy Windup start on touchstart — player can still drag-steer aim during the 0.30s windup!
          this.input.triggerTouchAction('heavy');
        } else if (!isAimable) {
          // Instant 0ms responsiveness for Dash, Parry, Act, Swap, Flask, Pet, Ping!
          this.input.triggerTouchAction(act);
        }
      });
      if (isAimable) {
        btn.addEventListener('touchmove', (e) => {
          e.preventDefault();
          let t: Touch | undefined;
          for (const ch of Array.from(e.changedTouches)) {
            if (ch.identifier === activeTouchId) {
              t = ch;
              break;
            }
          }
          if (!t) return;
          const dx = t.clientX - aimOrigin.x;
          const dy = t.clientY - aimOrigin.y;
          const d = Math.hypot(dx, dy);
          if (d > 10) {
            if (this.clearAimTimer !== null) {
              window.clearTimeout(this.clearAimTimer);
              this.clearAimTimer = null;
            }
            draggedAim = true;
            this.input.touch.aimX = dx / d;
            this.input.touch.aimY = dy / d;
            this.input.touch.aiming = true;
            const angDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
            const rect = btn.getBoundingClientRect();
            const r = Math.max(rect.width, rect.height) * 0.65;
            aimArrow.style.display = 'block';
            aimArrow.style.left = `${rect.left + rect.width * 0.5 + (dx / d) * r}px`;
            aimArrow.style.top = `${rect.top + rect.height * 0.5 + (dy / d) * r}px`;
            aimArrow.style.transform = `translate(-50%, -50%) rotate(${angDeg}deg)`;
          }
        });
      }
      const clearTouch = (e: TouchEvent, cancelled = false) => {
        const matched = Array.from(e.changedTouches).some((ch) => ch.identifier === activeTouchId);
        if (!matched) return;
        activeTouchId = null;
        aimArrow.style.display = 'none';
        if (act === 'attack') {
          this.input.touch.attackHeld = false;
          // Ranged fires cleanly ONCE on release in drag-aim direction regardless of aim duration (HVY button handles Rail-Bolt!)
          if (!cancelled && !firedOnTouchStart) {
            this.input.triggerTouchAction('attack');
          }
        } else if (act === 'skill' && !cancelled) {
          this.input.triggerTouchAction('skill');
        }
        if (isAimable) {
          // Retain drag-aim vector for 95ms so released ranged shots/skills read it reliably even on 30fps throttled phones!
          if (draggedAim) {
            if (this.clearAimTimer !== null) window.clearTimeout(this.clearAimTimer);
            this.clearAimTimer = window.setTimeout(() => {
              this.input.touch.aiming = false;
              this.clearAimTimer = null;
            }, 95);
          } else {
            this.input.touch.aiming = false;
          }
        }
      };
      btn.addEventListener('touchend', (e) => clearTouch(e, false));
      btn.addEventListener('touchcancel', (e) => clearTouch(e, true));
    });
  }

  private updateStick(cx: number, cy: number): void {
    const maxR = 40;
    const dx = cx - this.stickCenter.x;
    const dy = cy - this.stickCenter.y;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(d, maxR);
    const nx = d > 1 ? dx / d : 0;
    const ny = d > 1 ? dy / d : 0;
    this.input.touch.moveX = (nx * clamped) / maxR;
    this.input.touch.moveY = (ny * clamped) / maxR;
    if (this.knobEl) {
      this.knobEl.style.transform = `translate(${Math.round(nx * clamped)}px, ${Math.round(ny * clamped)}px)`;
    }
  }
}
