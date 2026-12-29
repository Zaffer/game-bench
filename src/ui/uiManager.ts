import { DIFFICULTIES, GAME_TAGLINE, GAME_TITLE, type DifficultyId } from '../config/constants';
import { OPERATION_ORDER, OPERATIONS, type OperationId } from '../config/operations';
import { SUPPORT_ORDER, SUPPORTS } from '../config/supports';
import { getUpgradedWeaponStats, WEAPON_ORDER, WEAPONS, type WeaponId } from '../config/weapons';
import type { MenuNavEvent } from '../engine/input';
import type { CompletionReport, GameEngine, GamePhase, HudSnapshot } from '../game/gameEngine';

export type MenuScreen =
  | 'main'
  | 'operations'
  | 'armory'
  | 'settings'
  | 'controls'
  | 'pause'
  | 'debrief'
  | null;

const WEAPON_SVGS: Record<WeaponId, string> = {
  carbine: `<svg width="132" height="32" viewBox="0 0 132 32" fill="none"><path d="M6 13h16l5-3h40l3 2h44v2h10v3h-10l-3 1H74l-4 3H54l-4 8h-8l2-8H31l-4 5h-6l2-5H6v-8z" fill="#b9d0e4"/><rect x="34" y="6" width="22" height="3" rx="1" fill="#38e2ff"/><rect x="44" y="4" width="6" height="2" fill="#f5a623"/><rect x="76" y="13" width="26" height="2" fill="#18222c"/></svg>`,
  shotgun: `<svg width="132" height="32" viewBox="0 0 132 32" fill="none"><path d="M8 15h18l6-4h88v3h-26v2h-22l-4 3H34l-8 7H8v-11z" fill="#d4b185"/><rect x="58" y="15" width="32" height="5" rx="1.5" fill="#f5a623"/><rect x="28" y="10" width="24" height="2" fill="#38e2ff"/></svg>`,
  saw: `<svg width="132" height="32" viewBox="0 0 132 32" fill="none"><path d="M4 12h18l5-4h48l5 2h42v4h-12v2H78l-4 3H28l-6 5H4v-12z" fill="#9fb9a6"/><rect x="46" y="17" width="20" height="11" rx="1.5" fill="#f5a623"/><rect x="32" y="6" width="20" height="2.5" fill="#38e2ff"/><path d="M98 16l6 8h-4l-6-8z" fill="#6f8074"/></svg>`,
  dmr: `<svg width="132" height="32" viewBox="0 0 132 32" fill="none"><path d="M4 14h20l5-3h98v3H76l-5 3H38l-7 6H4v-9z" fill="#9bd2e8"/><rect x="32" y="5" width="30" height="4" rx="1" fill="#38e2ff"/><rect x="82" y="10" width="38" height="2" fill="#38e2ff"/><rect x="44" y="17" width="10" height="8" rx="1" fill="#5e7f92"/></svg>`,
  grenadier: `<svg width="132" height="32" viewBox="0 0 132 32" fill="none"><path d="M8 13h22l5-4h68v9H68l-5 4H36l-8 5H8v-14z" fill="#c99b76"/><circle cx="56" cy="15" r="8" fill="#f5a623" stroke="#141c24" stroke-width="2"/><circle cx="56" cy="15" r="3" fill="#141c24"/><rect x="32" y="7" width="18" height="2.5" fill="#38e2ff"/></svg>`,
  flamer: `<svg width="132" height="32" viewBox="0 0 132 32" fill="none"><path d="M10 13h24l5-3h72v5H48l-8 4H10v-6z" fill="#d4846a"/><rect x="24" y="17" width="34" height="9" rx="4.5" fill="#ff5a22"/><rect x="64" y="16" width="18" height="4" rx="1" fill="#f5a623"/><circle cx="118" cy="12" r="4.5" fill="#ffbe33"/></svg>`,
};

export class UiManager {
  private root: HTMLElement;
  private engine: GameEngine;

  public currentScreen: MenuScreen = 'main';
  private previousScreen: MenuScreen = 'main';
  private selectedOpId: OperationId = 'dustbreak';
  private focusIndex = 0;
  private confirmReset = false;

  // Persistent HUD nodes
  private hudWrap!: HTMLElement;
  private menuWrap!: HTMLElement;
  private touchLayer!: HTMLElement;
  private damageVignetteEl!: HTMLElement;
  private hitmarkerEl!: HTMLElement;
  private calloutsLayerEl!: HTMLElement;

  // HUD quick refs
  private elOpCode!: HTMLElement;
  private elWaveTitle!: HTMLElement;
  private elEnemies!: HTMLElement;
  private elScore!: HTMLElement;
  private elCombo!: HTMLElement;
  private elTimer!: HTMLElement;
  private elBossWrap!: HTMLElement;
  private elBossName!: HTMLElement;
  private elBossPhase!: HTMLElement;
  private elBossFill!: HTMLElement;
  private elRadio!: HTMLElement;
  private elStatusToast!: HTMLElement;
  private elFps!: HTMLElement;
  private elMuteBtn!: HTMLElement;
  private elHpText!: HTMLElement;
  private elHpFill!: HTMLElement;
  private elArmorText!: HTMLElement;
  private elArmorFill!: HTMLElement;
  private elStamFill!: HTMLElement;
  private elSupportChargeText!: HTMLElement;
  private elSupportChargeFill!: HTMLElement;
  private elSupportSlots: HTMLElement[] = [];
  private elTouchSupportBtn!: HTMLElement;
  private elTouchSupportCycle!: HTMLElement;
  private elMobHpFill!: HTMLElement;
  private elMobArmorFill!: HTMLElement;
  private elMobStamFill!: HTMLElement;
  private elMobWeapon!: HTMLElement;
  private elMobAmmo!: HTMLElement;
  private elMobFrag!: HTMLElement;
  private elMobReloadGauge!: HTMLElement;
  private elMobReloadSweet!: HTMLElement;
  private elMobReloadCursor!: HTMLElement;
  private elSupportKeyLabel!: HTMLElement;
  private elDashKeyLabel!: HTMLElement;
  private elWeaponName!: HTMLElement;
  private elSecondaryHint!: HTMLElement;
  private elAmmoBig!: HTMLElement;
  private elReloadGauge!: HTMLElement;
  private elReloadSweet!: HTMLElement;
  private elReloadCursor!: HTMLElement;
  private elGrenades!: HTMLElement;
  private elCreditsHud!: HTMLElement;
  private radarCanvas!: HTMLCanvasElement;
  private radarCtx!: CanvasRenderingContext2D;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.buildBaseDom();
    this.applyDisplayFlags();
    this.bindTouchSticks();
    this.renderMenu();
  }

  public applyDisplayFlags(): void {
    const s = this.engine.save.settings;
    this.root.classList.toggle('tv-safe-zone', s.tvSafeZone);
    this.root.classList.toggle('large-hud', s.largeHud);
  }

  public toggleFullscreen(): void {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // ignore fullscreen restrictions
    }
  }

  public exitToRoot(): void {
    window.location.href = '/';
  }

  private buildBaseDom(): void {
    this.root.innerHTML = `
      <div class="damage-vignette" id="damage-vignette"></div>
      <div class="hitmarker" id="hitmarker"></div>
      <div class="callouts-layer" id="callouts-layer"></div>

      <div class="hud-frame" id="hud-wrap" style="display:none;">
        <div class="hud-top">
          <div class="hud-panel mission-panel">
            <div class="hud-mission-code" id="hud-op-code">OP-01: DUSTBREAK</div>
            <div class="hud-wave-title" id="hud-wave-title">WAVE 1</div>
            <div class="hud-meta-row">
              <span>HOSTILES <strong id="hud-enemies">0</strong></span>
              <span>SCORE <strong id="hud-score">0</strong> <span class="combo-pill" id="hud-combo"></span></span>
              <span>TIME <strong id="hud-timer">00:00</strong></span>
            </div>
          </div>

          <div class="hud-center-top">
            <div class="boss-bar-wrap" id="hud-boss-wrap" style="display:none;">
              <div class="boss-bar-header">
                <span id="hud-boss-name">BOSS</span>
                <span id="hud-boss-phase">PHASE 1</span>
              </div>
              <div class="boss-bar-track">
                <div class="boss-phase-notch" style="left:32%"></div>
                <div class="boss-phase-notch" style="left:65%"></div>
                <div class="boss-bar-fill" id="hud-boss-fill" style="width:100%"></div>
              </div>
            </div>
            <div class="radio-banner" id="hud-radio" style="display:none;"></div>
            <div class="status-toast" id="hud-status-toast" style="display:none;"></div>
          </div>

          <div class="hud-top-right">
            <div class="hud-quick-btns ui-interactive">
              <span class="fps-badge" id="hud-fps" style="display:none;">60 FPS</span>
              <button class="hud-icon-btn" id="hud-btn-mute" title="Mute / Unmute Master Audio">AUDIO</button>
              <button class="hud-icon-btn" id="hud-btn-fs" title="Fullscreen (F11)">FULLSCREEN</button>
              <button class="hud-icon-btn" id="hud-btn-pause" title="Pause (Esc)">PAUSE</button>
            </div>
            <div class="radar-shell">
              <canvas class="radar-canvas" id="radar-canvas" width="160" height="128"></canvas>
            </div>
          </div>
        </div>

        <div class="mobile-top-strip">
          <div class="mob-vitals">
            <div class="mob-bar-row"><span class="mob-bar-lbl">HP</span><div class="mob-bar"><div class="bar-fill hp" id="mob-hp-fill" style="width:100%"></div></div></div>
            <div class="mob-bar-row"><span class="mob-bar-lbl">AR</span><div class="mob-bar"><div class="bar-fill armor" id="mob-armor-fill" style="width:100%"></div></div></div>
            <div class="mob-bar-row"><span class="mob-bar-lbl">ST</span><div class="mob-bar"><div class="bar-fill stamina" id="mob-stam-fill" style="width:100%"></div></div></div>
          </div>
          <div class="mob-ammo">
            <span class="mob-weap" id="mob-weap">M41A</span>
            <span id="mob-ammo">32/32</span>
            <span class="mob-frag" id="mob-frag">G:4</span>
          </div>
          <div class="reload-gauge mob-reload-wrap" id="mob-reload-gauge" style="display:none;">
            <div class="reload-sweet" id="mob-reload-sweet"></div>
            <div class="reload-cursor" id="mob-reload-cursor"></div>
          </div>
        </div>

        <div class="hud-bottom">
          <div class="hud-panel vitals-panel">
            <div class="bar-row">
              <div class="bar-label"><span>HEALTH</span><span id="hud-hp-text">100/100</span></div>
              <div class="bar-track"><div class="bar-fill hp" id="hud-hp-fill" style="width:100%"></div></div>
            </div>
            <div class="bar-row">
              <div class="bar-label"><span>ARMOR</span><span id="hud-armor-text">50/50</span></div>
              <div class="bar-track"><div class="bar-fill armor" id="hud-armor-fill" style="width:100%"></div></div>
            </div>
            <div class="bar-row">
              <div class="bar-label"><span>STAMINA</span><span class="kbm-hint" id="hud-dash-key">SHIFT / LT</span></div>
              <div class="bar-track"><div class="bar-fill stamina" id="hud-stam-fill" style="width:100%"></div></div>
            </div>
          </div>

          <div class="support-bar ui-interactive">
            <div class="support-charge-row">
              <span id="hud-sup-key">FIRE SUPPORT [F]</span>
              <div class="support-charge-track"><div class="support-charge-fill" id="hud-sup-fill" style="width:55%"></div></div>
              <span id="hud-sup-text">55%</span>
            </div>
            <div class="support-slots" id="hud-sup-slots">
              ${SUPPORT_ORDER.map(
                (id, idx) =>
                  `<button class="support-slot" data-sup-slot="${idx}"><span class="slot-key">[${idx + 1}]</span>${SUPPORTS[id].shortName}</button>`
              ).join('')}
            </div>
          </div>

          <div class="hud-panel weapon-panel ui-interactive">
            <div class="weapon-header">
              <span class="weapon-name" id="hud-weapon-name">M41A RECON CARBINE</span>
              <span class="weapon-swap-hint kbm-hint" id="hud-swap-btn">[Q] SWAP: M870</span>
            </div>
            <div class="ammo-big" id="hud-ammo-big">32 <span>/ 32</span></div>
            <div class="reload-gauge" id="hud-reload-gauge" style="display:none;">
              <div class="reload-sweet" id="hud-reload-sweet"></div>
              <div class="reload-cursor" id="hud-reload-cursor"></div>
            </div>
            <div class="ordnance-row">
              <span id="hud-grenades">FRAG: 3/4</span>
              <span id="hud-credits">REQ: +0</span>
            </div>
          </div>
        </div>
      </div>

      <div class="touch-layer" id="touch-layer">
        <div class="stick-zone left" id="stick-left"><div class="stick-knob" id="knob-left"></div></div>
        <div class="stick-zone right" id="stick-right"><div class="stick-knob" id="knob-right"></div></div>
        <div class="touch-actions">
          <button class="touch-btn" data-touch="swap">SWAP</button>
          <button class="touch-btn" data-touch="reload">RLD</button>
          <button class="touch-btn" data-touch="grenade">FRAG</button>
          <button class="touch-btn" id="touch-sup-cycle">SUP ▸</button>
          <button class="touch-btn charging" data-touch="support" id="touch-sup-btn">A-10 55%</button>
          <button class="touch-btn accent" data-touch="dash">DASH</button>
        </div>
      </div>

      <div id="menu-wrap"></div>
    `;

    this.hudWrap = this.root.querySelector('#hud-wrap')!;
    this.menuWrap = this.root.querySelector('#menu-wrap')!;
    this.touchLayer = this.root.querySelector('#touch-layer')!;
    this.damageVignetteEl = this.root.querySelector('#damage-vignette')!;
    this.hitmarkerEl = this.root.querySelector('#hitmarker')!;
    this.calloutsLayerEl = this.root.querySelector('#callouts-layer')!;

    this.elOpCode = this.root.querySelector('#hud-op-code')!;
    this.elWaveTitle = this.root.querySelector('#hud-wave-title')!;
    this.elEnemies = this.root.querySelector('#hud-enemies')!;
    this.elScore = this.root.querySelector('#hud-score')!;
    this.elCombo = this.root.querySelector('#hud-combo')!;
    this.elTimer = this.root.querySelector('#hud-timer')!;
    this.elBossWrap = this.root.querySelector('#hud-boss-wrap')!;
    this.elBossName = this.root.querySelector('#hud-boss-name')!;
    this.elBossPhase = this.root.querySelector('#hud-boss-phase')!;
    this.elBossFill = this.root.querySelector('#hud-boss-fill')!;
    this.elRadio = this.root.querySelector('#hud-radio')!;
    this.elStatusToast = this.root.querySelector('#hud-status-toast')!;
    this.elFps = this.root.querySelector('#hud-fps')!;
    this.elMuteBtn = this.root.querySelector('#hud-btn-mute')!;
    this.elHpText = this.root.querySelector('#hud-hp-text')!;
    this.elHpFill = this.root.querySelector('#hud-hp-fill')!;
    this.elArmorText = this.root.querySelector('#hud-armor-text')!;
    this.elArmorFill = this.root.querySelector('#hud-armor-fill')!;
    this.elStamFill = this.root.querySelector('#hud-stam-fill')!;
    this.elSupportChargeText = this.root.querySelector('#hud-sup-text')!;
    this.elSupportChargeFill = this.root.querySelector('#hud-sup-fill')!;
    this.elSupportSlots = Array.from(this.root.querySelectorAll('[data-sup-slot]'));
    this.elTouchSupportBtn = this.root.querySelector('#touch-sup-btn')!;
    this.elTouchSupportCycle = this.root.querySelector('#touch-sup-cycle')!;
    this.elMobHpFill = this.root.querySelector('#mob-hp-fill')!;
    this.elMobArmorFill = this.root.querySelector('#mob-armor-fill')!;
    this.elMobStamFill = this.root.querySelector('#mob-stam-fill')!;
    this.elMobWeapon = this.root.querySelector('#mob-weap')!;
    this.elMobAmmo = this.root.querySelector('#mob-ammo')!;
    this.elMobFrag = this.root.querySelector('#mob-frag')!;
    this.elMobReloadGauge = this.root.querySelector('#mob-reload-gauge')!;
    this.elMobReloadSweet = this.root.querySelector('#mob-reload-sweet')!;
    this.elMobReloadCursor = this.root.querySelector('#mob-reload-cursor')!;
    this.elSupportKeyLabel = this.root.querySelector('#hud-sup-key')!;
    this.elDashKeyLabel = this.root.querySelector('#hud-dash-key')!;
    this.elWeaponName = this.root.querySelector('#hud-weapon-name')!;
    this.elSecondaryHint = this.root.querySelector('#hud-swap-btn')!;
    this.elAmmoBig = this.root.querySelector('#hud-ammo-big')!;
    this.elReloadGauge = this.root.querySelector('#hud-reload-gauge')!;
    this.elReloadSweet = this.root.querySelector('#hud-reload-sweet')!;
    this.elReloadCursor = this.root.querySelector('#hud-reload-cursor')!;
    this.elGrenades = this.root.querySelector('#hud-grenades')!;
    this.elCreditsHud = this.root.querySelector('#hud-credits')!;
    this.radarCanvas = this.root.querySelector('#radar-canvas')!;
    this.radarCtx = this.radarCanvas.getContext('2d')!;

    this.root.querySelector('#hud-btn-mute')!.addEventListener('click', () => {
      const nextMuted = !this.engine.save.settings.muted;
      this.engine.applySettings({ ...this.engine.save.settings, muted: nextMuted });
      if (!nextMuted) this.engine.audio.playUiClick(false);
    });
    this.root.querySelector('#hud-btn-fs')!.addEventListener('click', () => this.toggleFullscreen());
    this.root.querySelector('#hud-btn-pause')!.addEventListener('click', () => this.engine.togglePause(true));
    this.elSecondaryHint.addEventListener('click', () => this.engine.input.triggerTouchAction('swap'));
    this.elSupportSlots.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        this.engine.input.selectSupportSlot(idx);
        this.engine.input.triggerTouchAction('support');
      });
    });

    this.elTouchSupportCycle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.audio.unlock();
      const idx = (SUPPORT_ORDER.indexOf(this.engine.selectedSupport) + 1) % SUPPORT_ORDER.length;
      this.engine.input.selectSupportSlot(idx);
    });

    this.root.querySelectorAll('[data-touch]').forEach((el) => {
      const action = (el as HTMLElement).dataset.touch as
        | 'dash'
        | 'reload'
        | 'grenade'
        | 'support'
        | 'swap';
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.engine.audio.unlock();
        this.engine.input.triggerTouchAction(action);
      });
    });
  }

  private bindTouchSticks(): void {
    const bindStick = (
      zoneId: string,
      knobId: string,
      onChange: (x: number, y: number, active: boolean) => void
    ) => {
      const zone = this.root.querySelector(zoneId) as HTMLElement;
      const knob = this.root.querySelector(knobId) as HTMLElement;
      let pointerId: number | null = null;

      const updateFromEvent = (e: PointerEvent) => {
        const rect = zone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width * 0.38;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        onChange(dx / maxR, dy / maxR, true);
      };

      zone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.engine.audio.unlock();
        this.engine.input.setMode('touch');
        pointerId = e.pointerId;
        zone.setPointerCapture(e.pointerId);
        updateFromEvent(e);
      });
      zone.addEventListener('pointermove', (e) => {
        if (pointerId !== e.pointerId) return;
        e.preventDefault();
        updateFromEvent(e);
      });
      const end = (e: PointerEvent) => {
        if (pointerId !== e.pointerId) return;
        pointerId = null;
        knob.style.transform = 'translate(0px, 0px)';
        onChange(0, 0, false);
      };
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);
    };

    bindStick('#stick-left', '#knob-left', (x, y) => {
      this.engine.input.touchMoveX = x;
      this.engine.input.touchMoveY = y;
    });
    bindStick('#stick-right', '#knob-right', (x, y, active) => {
      this.engine.input.touchAimX = x;
      this.engine.input.touchAimY = y;
      this.engine.input.touchAimActive = active;
    });
  }

  public onPhaseChange(phase: GamePhase): void {
    if (phase === 'playing') {
      this.currentScreen = null;
      this.hudWrap.style.display = 'flex';
      this.hudWrap.classList.remove('paused-dim');
      this.menuWrap.innerHTML = '';
      this.updateTouchVisibility();
    } else if (phase === 'paused') {
      // Hide gameplay HUD completely while Pause modal is open — zero ghosted text!
      this.hudWrap.style.display = 'none';
      this.hudWrap.classList.remove('paused-dim');
      this.touchLayer.classList.remove('visible');
      this.openScreen('pause');
    } else if (phase === 'victory' || phase === 'gameover') {
      this.hudWrap.style.display = 'none';
      this.hudWrap.classList.remove('paused-dim');
      this.touchLayer.classList.remove('visible');
      this.calloutsLayerEl.innerHTML = '';
      this.openScreen('debrief');
    } else if (phase === 'menu') {
      this.hudWrap.style.display = 'none';
      this.hudWrap.classList.remove('paused-dim');
      this.touchLayer.classList.remove('visible');
      this.calloutsLayerEl.innerHTML = '';
      this.openScreen('main');
    }
  }

  private updateTouchVisibility(): void {
    const isTouch =
      this.engine.input.mode === 'touch' ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    this.root.classList.toggle('input-touch', isTouch);
    this.touchLayer.classList.toggle('visible', this.engine.phase === 'playing' && isTouch);
  }

  public openScreen(screen: MenuScreen): void {
    if (screen === 'settings' || screen === 'controls') {
      if (this.currentScreen === 'main' || this.currentScreen === 'pause') {
        this.previousScreen = this.currentScreen;
      }
    }
    this.currentScreen = screen;
    this.focusIndex = 0;
    this.confirmReset = false;
    this.renderMenu();
  }

  public handleMenuNav(ev: MenuNavEvent): void {
    if (!this.currentScreen) return;
    const focusables = Array.from(
      this.menuWrap.querySelectorAll<HTMLElement>('.menu-focusable:not(:disabled)')
    );
    if (focusables.length === 0) return;

    if (ev.down || ev.right) {
      this.focusIndex = (this.focusIndex + 1) % focusables.length;
      this.engine.audio.playUiClick(false);
    } else if (ev.up || ev.left) {
      this.focusIndex = (this.focusIndex - 1 + focusables.length) % focusables.length;
      this.engine.audio.playUiClick(false);
    }

    focusables.forEach((el, idx) => el.classList.toggle('focused', idx === this.focusIndex));
    focusables[this.focusIndex]?.scrollIntoView({ block: 'nearest' });

    if (ev.confirm) {
      focusables[this.focusIndex]?.click();
    } else if (ev.back) {
      if (this.currentScreen === 'pause') {
        this.engine.togglePause(false);
      } else if (this.currentScreen === 'settings' || this.currentScreen === 'controls') {
        this.openScreen(this.previousScreen);
      } else if (this.currentScreen !== 'main') {
        this.openScreen('main');
      }
    }
  }

  public renderMenu(): void {
    if (!this.currentScreen) {
      this.menuWrap.innerHTML = '';
      return;
    }

    if (this.currentScreen === 'main') this.renderMainMenu();
    else if (this.currentScreen === 'operations') this.renderOperationsMenu();
    else if (this.currentScreen === 'armory') this.renderArmoryMenu();
    else if (this.currentScreen === 'settings') this.renderSettingsMenu();
    else if (this.currentScreen === 'controls') this.renderControlsMenu();
    else if (this.currentScreen === 'pause') this.renderPauseMenu();
    else if (this.currentScreen === 'debrief') this.renderDebriefMenu();

    // Only highlight initial focusable on gamepad mode so mouse users don't see spurious double-selection highlights
    if (this.engine.input.mode === 'gamepad') {
      const focusables = this.menuWrap.querySelectorAll<HTMLElement>('.menu-focusable:not(:disabled)');
      if (focusables.length > 0) {
        this.focusIndex = Math.min(this.focusIndex, focusables.length - 1);
        focusables[this.focusIndex]?.classList.add('focused');
      }
    }
  }

  private renderMainMenu(): void {
    const p = this.engine.save.profile;
    const op = OPERATIONS[this.selectedOpId];
    this.menuWrap.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card compact">
          <div class="brand-kicker">TASKFORCE SPEARHEAD // COMMAND LINK</div>
          <h1 class="brand-title">${GAME_TITLE}</h1>
          <div class="brand-sub">${GAME_TAGLINE}</div>

          <div class="status-pills">
            <span class="status-pill">REQ: ${p.credits} CR</span>
            <span class="status-pill">OPS CLEARED: ${p.totalOperationsCleared}</span>
            <span class="status-pill">HOSTILES KIA: ${p.totalKills}</span>
            <span class="status-pill">ARSENAL: ${p.unlockedWeapons.length}/6</span>
          </div>

          <div class="menu-stack">
            <button class="btn primary menu-focusable" data-action="deploy">
              DEPLOY: ${op.code} ${op.title} (${DIFFICULTIES[this.engine.save.settings.difficulty].name})
            </button>
            <div class="menu-grid">
              <button class="btn menu-focusable" data-action="operations">OPERATIONS (6)</button>
              <button class="btn menu-focusable" data-action="armory">ARMORY (${p.credits} CR)</button>
              <button class="btn menu-focusable" data-action="controls">CONTROLS & INTEL</button>
              <button class="btn menu-focusable" data-action="settings">SETTINGS</button>
              <button class="btn menu-focusable" data-action="fullscreen">FULLSCREEN</button>
              <button class="btn danger menu-focusable" data-action="exit-root" title="Exit to site root /">EXIT TO HUB</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.menuWrap.querySelector('[data-action="deploy"]')!.addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.audio.playUiClick(true);
      this.engine.startOperation(this.selectedOpId);
    });
    this.menuWrap.querySelector('[data-action="operations"]')!.addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.audio.playUiClick(false);
      this.openScreen('operations');
    });
    this.menuWrap.querySelector('[data-action="armory"]')!.addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.audio.playUiClick(false);
      this.openScreen('armory');
    });
    this.menuWrap.querySelector('[data-action="controls"]')!.addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.audio.playUiClick(false);
      this.openScreen('controls');
    });
    this.menuWrap.querySelector('[data-action="settings"]')!.addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.audio.playUiClick(false);
      this.openScreen('settings');
    });
    this.menuWrap.querySelector('[data-action="fullscreen"]')!.addEventListener('click', () => {
      this.toggleFullscreen();
    });
    this.menuWrap.querySelector('[data-action="exit-root"]')!.addEventListener('click', () => {
      this.exitToRoot();
    });
  }

  private renderOperationsMenu(): void {
    const curDiff = this.engine.save.settings.difficulty;
    const records = this.engine.save.profile.records;

    this.menuWrap.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card">
          <div class="section-header">
            <h2 class="section-title">SELECT OPERATION & DIFFICULTY</h2>
            <button class="btn small menu-focusable" data-action="back">BACK</button>
          </div>

          <div class="diff-row">
            ${(Object.keys(DIFFICULTIES) as DifficultyId[])
              .map(
                (dId) => `
              <button class="btn small diff-btn menu-focusable ${curDiff === dId ? 'active' : ''}" data-diff="${dId}">
                ${DIFFICULTIES[dId].name}
              </button>
            `
              )
              .join('')}
          </div>
          <div class="diff-summary">
            <strong>${DIFFICULTIES[curDiff].name}:</strong> ${DIFFICULTIES[curDiff].subtitle} &nbsp;•&nbsp;
            Hostiles ${Math.round(DIFFICULTIES[curDiff].enemyHpMult * 100)}% HP &nbsp;•&nbsp;
            ${DIFFICULTIES[curDiff].creditMult.toFixed(2)}× REQ &nbsp;•&nbsp;
            ${DIFFICULTIES[curDiff].scoreMult.toFixed(2)}× SCORE
          </div>

          <div class="ops-grid">
            ${OPERATION_ORDER.map((opId) => {
              const op = OPERATIONS[opId];
              const rec = records[opId];
              const isSelected = this.selectedOpId === opId;
              const biomeAccent: Record<OperationId, string> = {
                dustbreak: '#f5a623',
                blackharbor: '#38c8ff',
                foundry: '#ff5a1f',
                frostline: '#8be4ff',
                citadel: '#ff4252',
                endless: '#a97cff',
              };
              const biomeTag: Record<OperationId, string> = {
                dustbreak: 'DESERT DEPOT',
                blackharbor: 'NIGHT HARBOR',
                foundry: 'MAGMA FOUNDRY',
                frostline: 'ARCTIC RADAR',
                citadel: 'URBAN CITADEL',
                endless: 'ENDLESS OPS',
              };
              return `
                <button class="op-card menu-focusable ${isSelected ? 'selected' : ''}" data-op="${opId}" style="border-top: 3px solid ${biomeAccent[opId]}">
                  <div class="op-top">
                    <span>${op.code} • ${biomeTag[opId]}${isSelected ? ' ★' : ''}</span>
                    <span>${rec?.completed ? `RANK ${rec.rank}` : op.isEndless ? `BEST W${rec?.bestWave ?? 0}` : 'ACTIVE'}</span>
                  </div>
                  <div class="op-name">${op.title}</div>
                  <div class="op-theater">${op.theater}</div>
                  <div class="op-brief">${op.briefing}</div>
                  <div class="op-stats">
                    <span>HIGH: ${rec?.bestScore ?? 0}</span>
                    <span>${op.isEndless ? 'ENDLESS SURVIVAL' : `${op.waves.length} WAVES + BOSS`}</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="menu-grid">
            <button class="btn primary menu-focusable" data-action="launch">
              DEPLOY TO ${OPERATIONS[this.selectedOpId].title}
            </button>
            <button class="btn menu-focusable" data-action="armory">CONFIGURE ARMORY</button>
          </div>
        </div>
      </div>
    `;

    this.menuWrap.querySelector('[data-action="back"]')!.addEventListener('click', () => this.openScreen('main'));
    this.menuWrap.querySelector('[data-action="armory"]')!.addEventListener('click', () => this.openScreen('armory'));
    this.menuWrap.querySelector('[data-action="launch"]')!.addEventListener('click', () => {
      this.engine.audio.playUiClick(true);
      this.engine.startOperation(this.selectedOpId);
    });
    this.menuWrap.querySelectorAll<HTMLElement>('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = btn.dataset.diff as DifficultyId;
        this.engine.applySettings({ ...this.engine.save.settings, difficulty: d });
        this.engine.audio.playUiClick(false);
        this.renderMenu();
      });
    });
    this.menuWrap.querySelectorAll<HTMLElement>('[data-op]').forEach((card) => {
      card.addEventListener('click', () => {
        this.selectedOpId = card.dataset.op as OperationId;
        this.engine.audio.playUiClick(false);
        this.renderMenu();
      });
    });
  }

  private renderArmoryMenu(): void {
    const p = this.engine.save.profile;
    this.menuWrap.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card">
          <div class="section-header">
            <h2 class="section-title">TACTICAL ARMORY — ${p.credits} REQ CREDITS</h2>
            <button class="btn small menu-focusable" data-action="back">BACK</button>
          </div>
          <div class="brand-sub" style="margin-bottom:12px;">
            Equipped Loadout: <strong>SLOT 1: ${WEAPONS[p.equippedWeapons[0]].shortName}</strong> &nbsp;|&nbsp;
            <strong>SLOT 2: ${WEAPONS[p.equippedWeapons[1]].shortName}</strong>
            ${
              this.engine.input.mode === 'touch' || Boolean(window.matchMedia?.('(pointer: coarse)').matches)
                ? '(Tap SWAP button in combat)'
                : '(Swap live with Q / Wheel / LB)'
            }
          </div>

          <div class="armory-grid">
            ${WEAPON_ORDER.map((id) => {
              const base = WEAPONS[id];
              const unlocked = p.unlockedWeapons.includes(id);
              const lvl = p.weaponLevels[id] ?? 0;
              const stats = getUpgradedWeaponStats(id, lvl);
              const nextStats = lvl < 3 ? getUpgradedWeaponStats(id, lvl + 1) : null;
              const slot1 = p.equippedWeapons[0] === id;
              const slot2 = p.equippedWeapons[1] === id;
              const nextCost = lvl < 3 ? base.upgradeCosts[lvl] : null;
              const deltaHint = nextStats
                ? `DMG ${stats.damage}→${nextStats.damage} • MAG ${stats.magSize}→${nextStats.magSize}`
                : '';

              return `
                <div class="weapon-card ${slot1 || slot2 ? 'equipped' : ''}">
                  <div class="op-top">
                    <span>${base.role}</span>
                    <span>${unlocked ? `MK-${lvl + 1}` : 'LOCKED'}</span>
                  </div>
                  <div class="weapon-svg-box">${WEAPON_SVGS[id]}</div>
                  <div class="op-name">${base.name}</div>
                  <div class="op-brief">${base.description}</div>
                  <div class="stat-mini">
                    <span>DMG: <strong>${stats.damage}${stats.pellets > 1 ? `×${stats.pellets}` : ''}</strong></span>
                    <span>RPM: <strong>${Math.round(stats.fireRate * 60)}</strong></span>
                    <span>MAG: <strong>${stats.magSize}</strong></span>
                    <span>PEN: <strong>${Math.round(stats.armorPen * 100)}%</strong></span>
                  </div>
                  ${unlocked && deltaHint ? `<div class="upgrade-delta">NEXT MK-${lvl + 2}: ${deltaHint}</div>` : ''}
                  <div class="weapon-actions">
                    ${
                      !unlocked
                        ? `<button class="btn small primary menu-focusable" data-unlock="${id}" ${p.credits < base.unlockCost ? 'disabled' : ''}>${p.credits < base.unlockCost ? '🔒 ' : ''}UNLOCK (${base.unlockCost} CR)</button>`
                        : `
                          <button class="btn small menu-focusable ${slot1 ? 'primary' : ''}" data-equip1="${id}">${slot1 ? 'SLOT 1 ✓' : 'EQUIP 1'}</button>
                          <button class="btn small menu-focusable ${slot2 ? 'primary' : ''}" data-equip2="${id}">${slot2 ? 'SLOT 2 ✓' : 'EQUIP 2'}</button>
                          ${
                            nextCost !== null
                              ? `<button class="btn small menu-focusable" data-upgrade="${id}" ${p.credits < nextCost ? 'disabled' : ''}>${p.credits < nextCost ? '🔒 ' : ''}UPGRADE MK-${lvl + 2} (${nextCost})</button>`
                              : `<span class="status-pill">MAX TIER</span>`
                          }
                        `
                    }
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="armory-sticky-footer">
            <div class="armory-scroll-hint">↓ SCROLL FOR FULL 6-WEAPON ARSENAL</div>
            <button class="btn primary menu-focusable" style="width:100%;" data-action="deploy">DEPLOY WITH LOADOUT</button>
          </div>
        </div>
      </div>
    `;

    this.menuWrap.querySelector('[data-action="back"]')!.addEventListener('click', () => this.openScreen('main'));
    this.menuWrap.querySelector('[data-action="deploy"]')!.addEventListener('click', () => {
      this.engine.audio.playUiClick(true);
      this.engine.startOperation(this.selectedOpId);
    });

    this.menuWrap.querySelectorAll<HTMLElement>('[data-unlock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.unlock as WeaponId;
        const cost = WEAPONS[id].unlockCost;
        if (p.credits >= cost && !p.unlockedWeapons.includes(id)) {
          p.credits -= cost;
          p.unlockedWeapons.push(id);
          this.engine.save.saveProfile();
          this.engine.audio.playReloadClick(true);
          this.renderMenu();
        }
      });
    });

    this.menuWrap.querySelectorAll<HTMLElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade as WeaponId;
        const lvl = p.weaponLevels[id] ?? 0;
        const cost = WEAPONS[id].upgradeCosts[lvl];
        if (lvl < 3 && p.credits >= cost) {
          p.credits -= cost;
          p.weaponLevels[id] = lvl + 1;
          this.engine.save.saveProfile();
          this.engine.audio.playReloadClick(true);
          this.renderMenu();
        }
      });
    });

    this.menuWrap.querySelectorAll<HTMLElement>('[data-equip1]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.equip1 as WeaponId;
        if (p.equippedWeapons[1] === id) {
          p.equippedWeapons[1] = p.equippedWeapons[0];
        }
        p.equippedWeapons[0] = id;
        this.engine.save.saveProfile();
        this.engine.audio.playUiClick(true);
        this.renderMenu();
      });
    });

    this.menuWrap.querySelectorAll<HTMLElement>('[data-equip2]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.equip2 as WeaponId;
        if (p.equippedWeapons[0] === id) {
          p.equippedWeapons[0] = p.equippedWeapons[1];
        }
        p.equippedWeapons[1] = id;
        this.engine.save.saveProfile();
        this.engine.audio.playUiClick(true);
        this.renderMenu();
      });
    });
  }

  private renderSettingsMenu(): void {
    const s = this.engine.save.settings;
    const kbUsed = (this.engine.save.getStorageUsageBytes() / 1024).toFixed(1);

    this.menuWrap.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card compact">
          <div class="section-header">
            <h2 class="section-title">SETTINGS</h2>
            <button class="btn small menu-focusable" data-action="back">BACK</button>
          </div>

          <div class="settings-list">
            <div class="setting-row">
              <label>MASTER VOLUME (${Math.round(s.masterVolume * 100)}%)</label>
              <input type="range" min="0" max="100" value="${Math.round(s.masterVolume * 100)}" id="set-master" />
            </div>
            <div class="setting-row">
              <label>SFX VOLUME (${Math.round(s.sfxVolume * 100)}%)</label>
              <input type="range" min="0" max="100" value="${Math.round(s.sfxVolume * 100)}" id="set-sfx" />
            </div>
            <div class="setting-row">
              <label>MUSIC VOLUME (${Math.round(s.musicVolume * 100)}%)</label>
              <input type="range" min="0" max="100" value="${Math.round(s.musicVolume * 100)}" id="set-music" />
            </div>
            <div class="setting-row">
              <label>AUDIO OUTPUT</label>
              <button class="btn small menu-focusable ${s.muted ? 'danger' : 'ok'}" data-toggle="muted">${s.muted ? 'MUTED' : 'SOUND ON'}</button>
            </div>
            <div class="setting-row">
              <label>GRAPHICS QUALITY</label>
              <button class="btn small menu-focusable" data-action="cycle-gfx">${s.graphicsQuality.toUpperCase()}</button>
            </div>
            <div class="setting-row">
              <label>SCREEN SHAKE (${Math.round(s.screenShake * 100)}%)</label>
              <input type="range" min="0" max="100" value="${Math.round(s.screenShake * 100)}" id="set-shake" />
            </div>
            <div class="setting-row">
              <label>AUTO-FIRE ON STICK (TOUCH/PAD)</label>
              <button class="btn small menu-focusable ${s.autoFireOnStick ? 'ok' : ''}" data-toggle="autoFireOnStick">${s.autoFireOnStick ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <label>CONTROLLER RUMBLE</label>
              <button class="btn small menu-focusable ${s.vibration ? 'ok' : ''}" data-toggle="vibration">${s.vibration ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <label>TV OVERSCAN SAFE-ZONE</label>
              <button class="btn small menu-focusable ${s.tvSafeZone ? 'ok' : ''}" data-toggle="tvSafeZone">${s.tvSafeZone ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <label>LARGE 10-FOOT TV HUD</label>
              <button class="btn small menu-focusable ${s.largeHud ? 'ok' : ''}" data-toggle="largeHud">${s.largeHud ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <label>SHOW FPS / BACKEND</label>
              <button class="btn small menu-focusable ${s.showFps ? 'ok' : ''}" data-toggle="showFps">${s.showFps ? 'ON' : 'OFF'}</button>
            </div>
          </div>

          <div class="menu-grid">
            <button class="btn small menu-focusable" data-action="fullscreen">TOGGLE FULLSCREEN</button>
            <button class="btn small danger menu-focusable" data-action="reset">
              ${this.confirmReset ? 'CLICK AGAIN TO CONFIRM RESET' : `RESET SAVE (${kbUsed} kB / 500 kB)`}
            </button>
          </div>
          <div style="margin-top:10px;text-align:center;font-size:0.72em;color:var(--text-dim);letter-spacing:0.08em;">
            ENGINE: THREE.JS ${this.engine.backend.toUpperCase()} • PHYSICS: ${this.engine.physics.mode.toUpperCase()}
          </div>
        </div>
      </div>
    `;

    this.menuWrap.querySelector('[data-action="back"]')!.addEventListener('click', () => {
      this.openScreen(this.previousScreen);
    });
    this.menuWrap.querySelector('[data-action="fullscreen"]')!.addEventListener('click', () => this.toggleFullscreen());

    const bindRange = (id: string, key: 'masterVolume' | 'sfxVolume' | 'musicVolume' | 'screenShake') => {
      const input = this.menuWrap.querySelector(id) as HTMLInputElement;
      input.addEventListener('input', () => {
        this.engine.applySettings({ ...this.engine.save.settings, [key]: Number(input.value) / 100 });
        const lbl = input.parentElement?.querySelector('label');
        if (lbl) lbl.textContent = lbl.textContent!.replace(/\(\d+%\)/, `(${input.value}%)`);
      });
    };
    bindRange('#set-master', 'masterVolume');
    bindRange('#set-sfx', 'sfxVolume');
    bindRange('#set-music', 'musicVolume');
    bindRange('#set-shake', 'screenShake');

    this.menuWrap.querySelectorAll<HTMLElement>('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggle as
          | 'muted'
          | 'autoFireOnStick'
          | 'vibration'
          | 'tvSafeZone'
          | 'largeHud'
          | 'showFps';
        this.engine.applySettings({
          ...this.engine.save.settings,
          [key]: !this.engine.save.settings[key],
        });
        this.applyDisplayFlags();
        this.engine.audio.playUiClick(false);
        this.renderMenu();
      });
    });

    this.menuWrap.querySelector('[data-action="cycle-gfx"]')!.addEventListener('click', () => {
      const order: Array<'low' | 'medium' | 'high'> = ['low', 'medium', 'high'];
      const idx = (order.indexOf(this.engine.save.settings.graphicsQuality) + 1) % order.length;
      this.engine.applySettings({ ...this.engine.save.settings, graphicsQuality: order[idx] });
      this.engine.audio.playUiClick(false);
      this.renderMenu();
    });

    this.menuWrap.querySelector('[data-action="reset"]')!.addEventListener('click', () => {
      if (!this.confirmReset) {
        this.confirmReset = true;
        this.renderMenu();
      } else {
        this.engine.save.resetProfile();
        this.confirmReset = false;
        this.engine.audio.playUiClick(true);
        this.renderMenu();
      }
    });
  }

  private renderControlsMenu(): void {
    this.menuWrap.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card">
          <div class="section-header">
            <h2 class="section-title">CONTROLS & TACTICAL BRIEFING</h2>
            <button class="btn small menu-focusable" data-action="back">BACK</button>
          </div>

          <div class="controls-cols">
            <div class="ctrl-box">
              <h4>KEYBOARD & MOUSE</h4>
              <div class="ctrl-row"><span>Move</span><strong>WASD / Arrows</strong></div>
              <div class="ctrl-row"><span>Aim & Fire</span><strong>Mouse + LMB</strong></div>
              <div class="ctrl-row"><span>Combat Dash</span><strong>Shift / RMB</strong></div>
              <div class="ctrl-row"><span>Active Reload</span><strong>R (tap sweet spot!)</strong></div>
              <div class="ctrl-row"><span>Frag Grenade</span><strong>G / E</strong></div>
              <div class="ctrl-row"><span>Call Fire Support</span><strong>F (1-4 select)</strong></div>
              <div class="ctrl-row"><span>Swap Weapon</span><strong>Q / Scroll</strong></div>
              <div class="ctrl-row"><span>Pause / Fullscreen</span><strong>Esc / F11</strong></div>
            </div>

            <div class="ctrl-box">
              <h4>GAMEPAD / CONTROLLER</h4>
              <div class="ctrl-row"><span>Move / Aim</span><strong>L-Stick / R-Stick</strong></div>
              <div class="ctrl-row"><span>Fire</span><strong>RT or R-Stick Outer</strong></div>
              <div class="ctrl-row"><span>Combat Dash</span><strong>LT / A (Cross)</strong></div>
              <div class="ctrl-row"><span>Active Reload</span><strong>X (Square)</strong></div>
              <div class="ctrl-row"><span>Frag Grenade</span><strong>RB / R1</strong></div>
              <div class="ctrl-row"><span>Call Fire Support</span><strong>Y (Triangle)</strong></div>
              <div class="ctrl-row"><span>Select Support</span><strong>D-Pad</strong></div>
              <div class="ctrl-row"><span>Swap / Pause</span><strong>LB / Start</strong></div>
            </div>

            <div class="ctrl-box">
              <h4>FIELD TACTICS</h4>
              <div class="ctrl-row"><span>Active Reload</span><strong>+35% DMG Overdrive</strong></div>
              <div class="ctrl-row"><span>Red Fuel Barrels</span><strong>Chain Explosions</strong></div>
              <div class="ctrl-row"><span>Shield Heavies</span><strong>Flank or Blast</strong></div>
              <div class="ctrl-row"><span>Sniper Lasers</span><strong>Dash Sideways</strong></div>
              <div class="ctrl-row"><span>Mobile Touch</span><strong>Dual Virtual Sticks</strong></div>
              <div class="ctrl-row"><span>TV Mode</span><strong>Settings → Safe-Zone</strong></div>
            </div>
          </div>

          <button class="btn primary menu-focusable" data-action="back2">UNDERSTOOD</button>
        </div>
      </div>
    `;

    const back = () => this.openScreen(this.previousScreen);
    this.menuWrap.querySelector('[data-action="back"]')!.addEventListener('click', back);
    this.menuWrap.querySelector('[data-action="back2"]')!.addEventListener('click', back);
  }

  private renderPauseMenu(): void {
    this.menuWrap.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card compact">
          <div class="brand-kicker">MISSION PAUSED</div>
          <h2 class="section-title" style="margin:6px 0 14px;">${this.engine.currentOp.code}: ${this.engine.currentOp.title}</h2>

          <div class="menu-stack">
            <button class="btn primary menu-focusable" data-action="resume">RESUME MISSION</button>
            <button class="btn menu-focusable" data-action="restart">RESTART OPERATION</button>
            <div class="menu-grid">
              <button class="btn menu-focusable" data-action="settings">SETTINGS</button>
              <button class="btn menu-focusable" data-action="controls">CONTROLS</button>
              <button class="btn menu-focusable" data-action="fullscreen">FULLSCREEN</button>
              <button class="btn menu-focusable" data-action="hq">ABORT TO HQ</button>
            </div>
            <button class="btn danger menu-focusable" data-action="exit-root" title="Exit to site root /">EXIT TO HUB</button>
          </div>
        </div>
      </div>
    `;

    this.menuWrap.querySelector('[data-action="resume"]')!.addEventListener('click', () => this.engine.togglePause(false));
    this.menuWrap.querySelector('[data-action="restart"]')!.addEventListener('click', () => {
      this.engine.startOperation(this.engine.currentOpId);
    });
    this.menuWrap.querySelector('[data-action="settings"]')!.addEventListener('click', () => this.openScreen('settings'));
    this.menuWrap.querySelector('[data-action="controls"]')!.addEventListener('click', () => this.openScreen('controls'));
    this.menuWrap.querySelector('[data-action="fullscreen"]')!.addEventListener('click', () => this.toggleFullscreen());
    this.menuWrap.querySelector('[data-action="hq"]')!.addEventListener('click', () => this.engine.returnToMenu());
    this.menuWrap.querySelector('[data-action="exit-root"]')!.addEventListener('click', () => this.exitToRoot());
  }

  private renderDebriefMenu(): void {
    const r: CompletionReport | null = this.engine.lastCompletionReport;
    const isWin = r?.outcome === 'victory';
    const opIdx = OPERATION_ORDER.indexOf(this.engine.currentOpId);
    const nextOpId = isWin && opIdx >= 0 && opIdx < OPERATION_ORDER.length - 1 ? OPERATION_ORDER[opIdx + 1] : null;

    this.menuWrap.innerHTML = `
      <div class="menu-backdrop ui-interactive">
        <div class="menu-card compact">
          <div class="brand-kicker" style="color:${isWin ? 'var(--accent-green)' : 'var(--accent-red)'};">
            ${isWin ? 'OPERATION ACCOMPLISHED' : 'OPERATOR KIA — MISSION FAILED'}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <h2 class="section-title" style="margin:4px 0;">${this.engine.currentOp.code}: ${this.engine.currentOp.title}</h2>
              <div class="brand-sub" style="margin:0;">${DIFFICULTIES[this.engine.difficulty].name} DIFFICULTY</div>
            </div>
            <div class="debrief-rank ${r?.rank === 'F' ? 'fail' : ''}">${r?.rank ?? 'F'}</div>
          </div>

          <div class="debrief-grid">
            <div class="debrief-stat"><span>SCORE</span><strong>${(r?.score ?? 0).toLocaleString()}</strong></div>
            <div class="debrief-stat"><span>HOSTILES KIA</span><strong>${r?.kills ?? 0}</strong></div>
            <div class="debrief-stat"><span>WAVE REACHED</span><strong>${r?.waveReached ?? 1}</strong></div>
            <div class="debrief-stat"><span>ACCURACY</span><strong>${r && r.accuracy !== null ? `${Math.round(r.accuracy * 100)}%` : '—'}</strong></div>
            <div class="debrief-stat"><span>TIME</span><strong>${formatTime(r?.timeElapsed ?? 0)}</strong></div>
            <div class="debrief-stat"><span>REQ EARNED</span><strong style="color:var(--accent-amber)">+${r?.creditsEarned ?? 0}</strong></div>
          </div>

          ${
            r && r.medals.length > 0
              ? `<div class="status-pills">${r.medals.map((m) => `<span class="status-pill">★ ${m}</span>`).join('')}</div>`
              : ''
          }

          <div class="menu-stack">
            ${
              nextOpId
                ? `<button class="btn primary menu-focusable" data-action="next">NEXT: ${OPERATIONS[nextOpId].code} ${OPERATIONS[nextOpId].title}</button>`
                : ''
            }
            <button class="btn ${nextOpId ? '' : 'primary'} menu-focusable" data-action="retry">REDEPLOY OPERATION</button>
            <div class="menu-grid">
              <button class="btn menu-focusable" data-action="armory">ARMORY</button>
              <button class="btn menu-focusable" data-action="menu">MAIN MENU</button>
            </div>
            <button class="btn danger menu-focusable" data-action="exit-root" title="Exit to site root /">EXIT TO HUB</button>
          </div>
        </div>
      </div>
    `;

    this.menuWrap.querySelector('[data-action="next"]')?.addEventListener('click', () => {
      if (nextOpId) {
        this.selectedOpId = nextOpId;
        this.engine.startOperation(nextOpId);
      }
    });
    this.menuWrap.querySelector('[data-action="retry"]')!.addEventListener('click', () => {
      this.engine.startOperation(this.engine.currentOpId);
    });
    this.menuWrap.querySelector('[data-action="armory"]')!.addEventListener('click', () => {
      this.engine.returnToMenu();
      this.openScreen('armory');
    });
    this.menuWrap.querySelector('[data-action="menu"]')!.addEventListener('click', () => {
      this.engine.returnToMenu();
    });
    this.menuWrap.querySelector('[data-action="exit-root"]')!.addEventListener('click', () => this.exitToRoot());
  }

  public updateHud(s: HudSnapshot): void {
    if (s.phase !== 'playing' && s.phase !== 'paused') return;

    this.updateTouchVisibility();

    const isCompact = window.innerWidth <= 760;
    const shortDiff: Record<DifficultyId, string> = {
      recruit: 'REC',
      veteran: 'VET',
      specops: 'SPEC',
      ironman: 'IRON',
    };
    this.elOpCode.textContent = isCompact
      ? `${s.operationTitle} • ${shortDiff[s.difficulty]}`
      : `${s.operationTitle} • ${DIFFICULTIES[s.difficulty].name}`;
    this.elWaveTitle.textContent =
      s.totalWaves > 0 ? `WAVE ${s.wave}/${s.totalWaves} — ${s.waveTitle}` : `WAVE ${s.wave} — ${s.waveTitle}`;
    this.elEnemies.textContent = String(s.enemiesRemaining);
    this.elScore.textContent = s.score.toLocaleString();
    this.elCombo.textContent = s.combo > 1 ? `×${s.combo}` : '';
    this.elTimer.textContent = formatTime(s.timeElapsed);

    // Boss bar
    if (s.boss) {
      this.elBossWrap.style.display = 'block';
      this.elBossName.textContent = s.boss.name;
      this.elBossPhase.textContent = `PHASE ${s.boss.phase}`;
      this.elBossFill.style.width = `${Math.max(0, (s.boss.hp / s.boss.maxHp) * 100)}%`;
    } else {
      this.elBossWrap.style.display = 'none';
    }

    // Radio banner (hide redundant radio banner while Boss HP bar commands top center so they NEVER crowd!)
    if (s.radioBannerTimer > 0 && s.radioBanner && !s.boss) {
      this.elRadio.style.display = 'block';
      this.elRadio.textContent = s.radioBanner;
    } else {
      this.elRadio.style.display = 'none';
    }

    // Sleek non-obstructive upper-mid combat status toast (replaces center-screen reload banner!)
    if (s.statusBannerTimer > 0 && s.statusBanner) {
      this.elStatusToast.style.display = 'inline-block';
      this.elStatusToast.textContent = s.statusBanner;
      this.elStatusToast.style.color = s.statusBannerColor;
      this.elStatusToast.style.borderColor = s.statusBannerColor;
    } else {
      this.elStatusToast.style.display = 'none';
    }

    // HUD Quick-Mute button label
    const isMuted = this.engine.save.settings.muted;
    this.elMuteBtn.textContent = isMuted ? 'MUTED' : 'AUDIO';
    this.elMuteBtn.classList.toggle('muted-state', isMuted);

    // Color-coded FPS badge (green >=45, amber 25-44, red <25)
    if (this.engine.save.settings.showFps) {
      this.elFps.style.display = 'inline-block';
      this.elFps.textContent = `${s.fps} FPS • ${s.backend.toUpperCase()}`;
      this.elFps.classList.toggle('warn', s.fps >= 25 && s.fps < 45);
      this.elFps.classList.toggle('low', s.fps < 25);
    } else {
      this.elFps.style.display = 'none';
    }

    // Vitals (Desktop + Mobile Top Strip)
    const hpPct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
    this.elHpText.textContent = `${s.hp}/${s.maxHp}`;
    this.elHpFill.style.width = `${hpPct}%`;
    this.elHpFill.classList.toggle('low', hpPct < 30);
    this.elMobHpFill.style.width = `${hpPct}%`;
    this.elMobHpFill.classList.toggle('low', hpPct < 30);

    const arPct = Math.max(0, Math.min(100, (s.armor / s.maxArmor) * 100));
    this.elArmorText.textContent = `${s.armor}/${s.maxArmor}`;
    this.elArmorFill.style.width = `${arPct}%`;
    this.elMobArmorFill.style.width = `${arPct}%`;

    const stamPct = Math.max(0, Math.min(100, (s.stamina / s.maxStamina) * 100));
    this.elStamFill.style.width = `${stamPct}%`;
    this.elMobStamFill.style.width = `${stamPct}%`;

    // Adaptive KBM vs Gamepad/TV glyph badges
    const usePadGlyphs = s.inputMode === 'gamepad' || this.engine.save.settings.tvSafeZone;
    this.elDashKeyLabel.textContent = usePadGlyphs ? 'LT / A' : 'SHIFT / RMB';
    this.elSupportKeyLabel.textContent = usePadGlyphs ? 'FIRE SUPPORT [Y]' : 'FIRE SUPPORT [F]';

    // Fire Support (Desktop + Touch Cycle + Trigger)
    this.elSupportChargeText.textContent = `${s.supportCharge}%`;
    this.elSupportChargeFill.style.width = `${s.supportCharge}%`;
    const activeSupDef = SUPPORTS[s.selectedSupport];
    const supCd = s.supportCooldowns[s.selectedSupport] ?? 0;
    const supReady = s.supportCharge >= activeSupDef.chargeCost && supCd <= 0;
    this.elTouchSupportCycle.textContent = 'SUP ▸';
    const shortTag = activeSupDef.id === 'airstrike' ? 'A-10' : activeSupDef.id === 'sentry' ? 'TURR' : activeSupDef.id === 'supply' ? 'MED' : 'EMP';
    this.elTouchSupportBtn.classList.toggle('accent', supReady);
    this.elTouchSupportBtn.classList.toggle('charging', !supReady);
    const fillPct = Math.max(0, Math.min(100, Math.round((s.supportCharge / activeSupDef.chargeCost) * 100)));
    this.elTouchSupportBtn.style.background = supReady
      ? ''
      : `linear-gradient(90deg, rgba(56, 226, 255, 0.34) ${fillPct}%, rgba(12, 22, 34, 0.68) ${fillPct}%)`;
    this.elTouchSupportBtn.textContent = supReady
      ? `CALL ${shortTag}`
      : supCd > 0
        ? `${shortTag} ${Math.ceil(supCd)}s`
        : `${shortTag} ${s.supportCharge}%`;

    // Bold high-contrast SVG D-pad directional chevrons for 10-foot TV / Gamepad legibility
    const dpadSvgs = [
      `<svg width="14" height="10" viewBox="0 0 14 10" style="vertical-align:middle"><path d="M7 1L13 9H1Z" fill="currentColor"/></svg>`,
      `<svg width="10" height="14" viewBox="0 0 10 14" style="vertical-align:middle"><path d="M9 7L1 13V1Z" fill="currentColor"/></svg>`,
      `<svg width="14" height="10" viewBox="0 0 14 10" style="vertical-align:middle"><path d="M7 9L1 1H13Z" fill="currentColor"/></svg>`,
      `<svg width="10" height="14" viewBox="0 0 10 14" style="vertical-align:middle"><path d="M1 7L9 1V13Z" fill="currentColor"/></svg>`,
    ];
    SUPPORT_ORDER.forEach((id, idx) => {
      const btn = this.elSupportSlots[idx];
      if (!btn) return;
      const def = SUPPORTS[id];
      const cd = s.supportCooldowns[id];
      const ready = s.supportCharge >= def.chargeCost && cd <= 0;
      btn.classList.toggle('selected', s.selectedSupport === id);
      btn.classList.toggle('ready', ready);
      const label = cd > 0 ? `${def.shortName} <span class="slot-cd">${Math.ceil(cd)}s</span>` : def.shortName;
      const keyBadge = usePadGlyphs ? `D-PAD ${dpadSvgs[idx]}` : `[${idx + 1}]`;
      btn.innerHTML = `<span class="slot-key">${keyBadge}</span><span>${label}</span>`;
    });

    // Weapon & Active Reload (Desktop + Mobile Top Strip)
    this.elWeaponName.textContent = s.weaponName;
    this.elSecondaryHint.textContent = usePadGlyphs
      ? `[LB] SWAP: ${s.secondaryWeaponShort}`
      : `[Q] SWAP: ${s.secondaryWeaponShort}`;
    this.elMobWeapon.textContent = s.weaponShort;
    this.elMobAmmo.textContent = s.reloading ? 'RLD' : `${s.ammo}/${s.magSize}`;
    this.elMobFrag.textContent = `G:${s.grenades}`;
    this.elAmmoBig.classList.toggle('overdrive', s.activeReloadBuffTimer > 0);
    this.elAmmoBig.innerHTML = s.reloading
      ? `RELOAD <span>${s.activeReloadLocked ? '...' : usePadGlyphs ? '[X]' : '[R]'}</span>`
      : `${s.ammo} <span>/ ${s.magSize}</span>`;

    if (s.reloading) {
      this.elReloadGauge.style.display = 'block';
      const [wMin, wMax] = s.activeReloadWindow;
      this.elReloadSweet.style.left = `${wMin * 100}%`;
      this.elReloadSweet.style.width = `${(wMax - wMin) * 100}%`;
      this.elReloadCursor.style.left = `${s.reloadProgress * 100}%`;
      this.elMobReloadGauge.style.display = 'block';
      this.elMobReloadSweet.style.left = `${wMin * 100}%`;
      this.elMobReloadSweet.style.width = `${(wMax - wMin) * 100}%`;
      this.elMobReloadCursor.style.left = `${s.reloadProgress * 100}%`;
    } else {
      this.elReloadGauge.style.display = 'none';
      this.elMobReloadGauge.style.display = 'none';
    }

    const isTouch = this.root.classList.contains('input-touch');
    this.elGrenades.textContent = isTouch
      ? `FRAG: ${s.grenades}/${s.maxGrenades}`
      : usePadGlyphs
        ? `FRAG [RB]: ${s.grenades}/${s.maxGrenades}`
        : `FRAG [G]: ${s.grenades}/${s.maxGrenades}`;
    this.elCreditsHud.textContent = `REQ: +${s.creditsEarned}`;

    // Damage vignette & Reticle-anchored Hitmarker (tracks exact 3D aiming reticle instead of static screen center!)
    this.damageVignetteEl.style.opacity = String(s.damageVignette.toFixed(2));
    this.hitmarkerEl.style.left = `${s.reticleScreenX.toFixed(1)}%`;
    this.hitmarkerEl.style.top = `${s.reticleScreenY.toFixed(1)}%`;
    this.hitmarkerEl.style.opacity = s.hitmarkerTimer > 0 ? '0.95' : '0';
    this.hitmarkerEl.classList.toggle('kill', s.hitmarkerKill);

    // Floating combat callouts — hold 100% opaque for first 65% of duration so text NEVER washes out mid-action!
    if (s.callouts.length > 0) {
      this.calloutsLayerEl.innerHTML = s.callouts
        .map((c) => {
          const frac = c.age / c.duration;
          const opacity = frac < 0.65 ? '1.00' : Math.max(0, 1 - (frac - 0.65) / 0.35).toFixed(2);
          return `<div class="callout-item ${c.big ? 'big' : ''}" style="left:${c.screenX.toFixed(1)}%;top:${c.screenY.toFixed(1)}%;color:${c.color};opacity:${opacity}">${c.text}</div>`;
        })
        .join('');
    } else if (this.calloutsLayerEl.childElementCount > 0) {
      this.calloutsLayerEl.innerHTML = '';
    }

    this.drawRadar(s.radar);
  }

  private drawRadar(r: HudSnapshot['radar']): void {
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;

    ctx.fillStyle = '#07111a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 226, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 20; y < h; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const toX = (wx: number) => ((wx + r.halfW) / (r.halfW * 2)) * (w - 12) + 6;
    const toY = (wz: number) => ((wz + r.halfD) / (r.halfD * 2)) * (h - 12) + 6;
    const scaleX = (w - 12) / (r.halfW * 2);
    const scaleY = (h - 12) / (r.halfD * 2);

    // Static shipping containers & vehicles as tactical slate cover blocks
    ctx.fillStyle = 'rgba(130, 165, 195, 0.34)';
    for (const c of r.covers) {
      const cw = Math.max(3, c.hx * 2 * scaleX);
      const ch = Math.max(3, c.hz * 2 * scaleY);
      ctx.fillRect(toX(c.x) - cw / 2, toY(c.z) - ch / 2, cw, ch);
    }

    // Explosive red fuel barrels as subtle orange micro-markers
    ctx.fillStyle = 'rgba(255, 128, 48, 0.65)';
    for (const b of r.barrels) {
      ctx.fillRect(toX(b.x) - 1.5, toY(b.z) - 1.5, 3, 3);
    }

    // Tactical Field Objective Uplink Beacon (pulsing cyan-gold ring)
    if (r.objective) {
      const ox = toX(r.objective.x);
      const oy = toY(r.objective.z);
      ctx.strokeStyle = '#38e2ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ox, oy, 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const hz of r.hazards) {
      ctx.strokeStyle = hz.kind === 'emp' ? '#b088ff' : '#ff5232';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toX(hz.x), toY(hz.z), Math.max(4, (hz.radius / r.halfW) * (w * 0.45)), 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const pk of r.pickups) {
      ctx.fillStyle = pk.kind === 'medkit' ? '#4be37a' : pk.kind === 'armor' ? '#38d9ff' : '#ffd452';
      ctx.fillRect(toX(pk.x) - 2, toY(pk.z) - 2, 4, 4);
    }

    for (const e of r.enemies) {
      const ex = toX(e.x);
      const ey = toY(e.z);
      if (e.isBoss) {
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ff2a55';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ff6838';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const px = toX(r.playerX);
    const py = toY(r.playerZ);
    ctx.strokeStyle = 'rgba(56, 226, 255, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - Math.sin(r.aimAngle) * 14, py - Math.cos(r.aimAngle) * 14);
    ctx.stroke();

    ctx.fillStyle = '#38e2ff';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
