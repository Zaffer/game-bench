import { SPEAKERS, type SpeakerId } from '../content/story';
import { InputManager } from '../engine/input';
import { CombatSimulation } from '../game/combat';
import type { WeaponKind } from '../types';
import { getSpeakerPortraitSvg } from './portraits';

const SHORT_WEAPON_NAME: Record<WeaponKind, string> = {
  rust_autocannon: 'AUTOCANNON',
  rotary_gatling: 'VULCAN',
  plasma_repeater: 'PLASMA',
  arc_flak: 'ARC FLAK',
  rail_lance: 'RAIL LANCE',
  solaris_beam: 'SOLARIS',
  singularity_mortar: 'GRAV WELL',
  emp_torpedo: 'EMP TORP',
  tether_harpoon: 'HARPOON',
  prism_nova: 'PRISM NOVA',
};

const TOUCH_SEC_LABEL: Record<string, string> = {
  emp_torpedo: 'EMP',
  tether_harpoon: 'POON',
  singularity_mortar: 'GRAV',
  prism_nova: 'PRISM',
};

export class CombatHUD {
  private hudRoot: HTMLElement;
  private touchRoot: HTMLElement;
  private input: InputManager;
  private commsTimer = 0;
  private commsSpeaker: SpeakerId = 'sera';
  private commsLine = '';
  private commsDirty = false;
  private hudMounted = false;
  private touchMounted = false;
  private pauseHandler: (() => void) | null = null;
  private fpsSamples = 0;
  private fpsAccum = 0;
  private fpsDisplay = 60;

  // Persistent DOM refs (ZERO innerHTML thrashing at 60 FPS!)
  private elSector!: HTMLElement;
  private elWave!: HTMLElement;
  private elCount!: HTMLElement;
  private elBossWrap!: HTMLElement;
  private elBossTitle!: HTMLElement;
  private elBossHp!: HTMLElement;
  private elBossShieldWrap!: HTMLElement;
  private elBossShield!: HTMLElement;
  private elFps!: HTMLElement;
  private elStyle!: HTMLElement;
  private elScrap!: HTMLElement;
  private elWaveBanner!: HTMLElement;
  private elCommsWrap!: HTMLElement;
  private elCommsAvatar!: HTMLElement;
  private elCommsName!: HTMLElement;
  private elCommsText!: HTMLElement;
  private elHullBar!: HTMLElement;
  private elHullNum!: HTMLElement;
  private elShieldBar!: HTMLElement;
  private elShieldNum!: HTMLElement;
  private elHeatLbl!: HTMLElement;
  private elHeatBar!: HTMLElement;
  private elHeatNum!: HTMLElement;
  private elCapBar!: HTMLElement;
  private elCapNum!: HTMLElement;
  private elAbBoost!: HTMLElement;
  private elAbBoostBar!: HTMLElement;
  private elAbParry!: HTMLElement;
  private elAbParryBar!: HTMLElement;
  private elAbSec!: HTMLElement;
  private elAbSecLbl!: HTMLElement;
  private elAbSecBar!: HTMLElement;
  private elAbVent!: HTMLElement;
  private elAbVentBar!: HTMLElement;
  private elAbTether!: HTMLElement;
  private elAbPippin!: HTMLElement;
  private elTouchSecBtn: HTMLElement | null = null;
  private elTouchFireBtn: HTMLElement | null = null;

  constructor(hudRoot: HTMLElement, touchRoot: HTMLElement, input: InputManager) {
    this.hudRoot = hudRoot;
    this.touchRoot = touchRoot;
    this.input = input;
  }

  public showComms(speaker: string, line: string): void {
    this.commsSpeaker = (speaker in SPEAKERS ? speaker : 'sera') as SpeakerId;
    this.commsLine = line.replace(/\*/g, '');
    this.commsTimer = 5.8;
    this.commsDirty = true;
  }

  public setPaused(paused: boolean): void {
    if (this.elCommsWrap) this.elCommsWrap.style.display = paused ? 'none' : this.commsTimer > 0 ? 'flex' : 'none';
    if (this.elWaveBanner) this.elWaveBanner.style.display = paused ? 'none' : 'block';
  }

  public clear(): void {
    this.hudRoot.innerHTML = '';
    this.touchRoot.innerHTML = '';
    this.hudMounted = false;
    this.touchMounted = false;
    this.elTouchSecBtn = null;
    this.commsTimer = 0;
    this.pauseHandler = null;
  }

  private mountHud(): void {
    if (this.hudMounted) return;
    this.hudMounted = true;
    this.hudRoot.innerHTML = `
      <div class="hud-top-bar">
        <div class="hud-mission-pill">
          <span class="hud-sector" id="h-sector"></span>
          <span class="hud-wave" id="h-wave"></span>
          <span class="hud-count" id="h-count"></span>
        </div>

        <div class="hud-boss-bar" id="h-boss-wrap" style="display:none;">
          <div class="hud-boss-title" id="h-boss-title"></div>
          <div class="bar-track boss-track">
            <div class="bar-fill boss-hp" id="h-boss-hp" style="width:100%"></div>
          </div>
          <div class="bar-track boss-shield-track" id="h-boss-sh-wrap" style="display:none;">
            <div class="bar-fill shield-fill" id="h-boss-sh" style="width:100%"></div>
          </div>
        </div>

        <div class="hud-top-right">
          <span class="hud-fps" id="h-style" style="display:none;color:#ffd166;border-color:rgba(255,209,102,0.5);">×2</span>
          <span class="hud-fps" id="h-fps" style="display:none;">60 FPS</span>
          <span class="hud-scrap" id="h-scrap">⚙ 0</span>
          <button class="hud-pause-btn" id="hud-pause-btn" data-testid="btn-pause" aria-label="Pause">⏸</button>
        </div>
      </div>

      <div class="hud-wave-banner" id="h-wave-banner" style="display:none;"></div>

      <div class="hud-comms-box" id="h-comms-wrap" style="display:none;">
        <div class="comms-avatar" id="h-comms-avatar"></div>
        <div class="comms-body">
          <div class="comms-name" id="h-comms-name"></div>
          <div class="comms-text" id="h-comms-text"></div>
        </div>
      </div>

      <div class="hud-bottom-bar">
        <div class="hud-vitals">
          <div class="vital-row">
            <span class="vital-lbl">HULL</span>
            <div class="bar-track"><div class="bar-fill hull-fill" id="h-hull-bar"></div></div>
            <span class="vital-num" id="h-hull-num"></span>
          </div>
          <div class="vital-row">
            <span class="vital-lbl">SHIELD</span>
            <div class="bar-track"><div class="bar-fill shield-fill" id="h-sh-bar"></div></div>
            <span class="vital-num" id="h-sh-num"></span>
          </div>
          <div class="vital-row">
            <span class="vital-lbl" id="h-heat-lbl">HEAT</span>
            <div class="bar-track heat-track">
              <div class="heat-sweet-zone"></div>
              <div class="bar-fill heat-fill" id="h-heat-bar"></div>
            </div>
            <span class="vital-num" id="h-heat-num"></span>
          </div>
          <div class="vital-row">
            <span class="vital-lbl">CAP</span>
            <div class="bar-track"><div class="bar-fill cap-fill" id="h-cap-bar"></div></div>
            <span class="vital-num" id="h-cap-num"></span>
          </div>
        </div>

        <div class="hud-abilities">
          <div class="ab-chip ready" id="h-ab-boost"><span class="ab-key">SHIFT/LT</span><span>BOOST</span><div class="ab-cd-bar"><div class="ab-cd-fill" id="h-cd-boost"></div></div></div>
          <div class="ab-chip ready" id="h-ab-parry"><span class="ab-key">RMB/LB</span><span>PARRY</span><div class="ab-cd-bar"><div class="ab-cd-fill" id="h-cd-parry"></div></div></div>
          <div class="ab-chip ready" id="h-ab-sec"><span class="ab-key">Q/RB</span><span id="h-ab-sec-lbl">EMP TORP</span><div class="ab-cd-bar"><div class="ab-cd-fill" id="h-cd-sec"></div></div></div>
          <div class="ab-chip" id="h-ab-vent"><span class="ab-key">R/X</span><span>VENT</span><div class="ab-cd-bar"><div class="ab-cd-fill" id="h-cd-vent"></div></div></div>
          <div class="ab-chip highlight" id="h-ab-tether" style="display:none;"><span>⚡ TETHER</span></div>
          <div class="ab-chip ready" id="h-ab-pippin" style="display:none;" title="Pippin Companion & Emergency Revive"><span>♥ PIPPIN</span></div>
        </div>
      </div>
    `;

    this.elSector = document.getElementById('h-sector')!;
    this.elWave = document.getElementById('h-wave')!;
    this.elCount = document.getElementById('h-count')!;
    this.elBossWrap = document.getElementById('h-boss-wrap')!;
    this.elBossTitle = document.getElementById('h-boss-title')!;
    this.elBossHp = document.getElementById('h-boss-hp')!;
    this.elBossShieldWrap = document.getElementById('h-boss-sh-wrap')!;
    this.elBossShield = document.getElementById('h-boss-sh')!;
    this.elFps = document.getElementById('h-fps')!;
    this.elStyle = document.getElementById('h-style')!;
    this.elScrap = document.getElementById('h-scrap')!;
    this.elWaveBanner = document.getElementById('h-wave-banner')!;
    this.elCommsWrap = document.getElementById('h-comms-wrap')!;
    this.elCommsAvatar = document.getElementById('h-comms-avatar')!;
    this.elCommsName = document.getElementById('h-comms-name')!;
    this.elCommsText = document.getElementById('h-comms-text')!;
    this.elHullBar = document.getElementById('h-hull-bar')!;
    this.elHullNum = document.getElementById('h-hull-num')!;
    this.elShieldBar = document.getElementById('h-sh-bar')!;
    this.elShieldNum = document.getElementById('h-sh-num')!;
    this.elHeatLbl = document.getElementById('h-heat-lbl')!;
    this.elHeatBar = document.getElementById('h-heat-bar')!;
    this.elHeatNum = document.getElementById('h-heat-num')!;
    this.elCapBar = document.getElementById('h-cap-bar')!;
    this.elCapNum = document.getElementById('h-cap-num')!;
    this.elAbBoost = document.getElementById('h-ab-boost')!;
    this.elAbBoostBar = document.getElementById('h-cd-boost')!;
    this.elAbParry = document.getElementById('h-ab-parry')!;
    this.elAbParryBar = document.getElementById('h-cd-parry')!;
    this.elAbSec = document.getElementById('h-ab-sec')!;
    this.elAbSecLbl = document.getElementById('h-ab-sec-lbl')!;
    this.elAbSecBar = document.getElementById('h-cd-sec')!;
    this.elAbVent = document.getElementById('h-ab-vent')!;
    this.elAbVentBar = document.getElementById('h-cd-vent')!;
    this.elAbTether = document.getElementById('h-ab-tether')!;
    this.elAbPippin = document.getElementById('h-ab-pippin')!;

    document.getElementById('hud-pause-btn')!.onclick = () => this.pauseHandler?.();
  }

  public update(sim: CombatSimulation, dt: number, showFps: boolean, onPause: () => void): void {
    if (!sim.active) {
      this.clear();
      return;
    }

    this.pauseHandler = onPause;
    this.mountHud();

    if (this.commsTimer > 0) this.commsTimer = Math.max(0, this.commsTimer - dt);

    this.fpsAccum += dt;
    this.fpsSamples++;
    if (this.fpsAccum >= 0.4) {
      this.fpsDisplay = Math.round(this.fpsSamples / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsSamples = 0;
    }

    const p1 = sim.players[0];
    if (!p1) return;

    this.elSector.textContent = sim.mission.sectorName;
    this.elWave.textContent = sim.waveLabel;

    // Separate orbiting boss pods from regular hostile count so wave readouts are crystal clear!
    const anchorPylons = sim.pylons.filter((py) => py.orbitBossId === undefined).length;
    const bossPods = sim.pylons.length - anchorPylons;
    const activeHostiles = sim.enemies.length + anchorPylons;
    this.elCount.textContent = sim.isPvp
      ? 'RIVAL ACTIVE'
      : bossPods > 0
        ? `HOSTILES: ${activeHostiles} · PODS: ${bossPods}`
        : `HOSTILES: ${activeHostiles}`;

    const boss = sim.getBossInfo();
    const rival = sim.isPvp ? sim.players.find((p) => p.team === 'rival') : null;
    if (boss) {
      this.elBossWrap.style.display = 'block';
      this.elBossTitle.innerHTML = `${boss.name} <span>PHASE ${boss.phase}</span>`;
      this.elBossHp.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      if (boss.maxShield > 0 && boss.shield > 0) {
        this.elBossShieldWrap.style.display = 'block';
        this.elBossShield.style.width = `${(boss.shield / boss.maxShield) * 100}%`;
      } else {
        this.elBossShieldWrap.style.display = 'none';
      }
    } else if (rival) {
      this.elBossWrap.style.display = 'block';
      this.elBossTitle.textContent = rival.label;
      this.elBossHp.style.width = `${Math.max(0, (rival.hull / rival.stats.maxHull) * 100)}%`;
      this.elBossShieldWrap.style.display = rival.stats.maxShield > 0 ? 'block' : 'none';
      this.elBossShield.style.width = `${rival.stats.maxShield > 0 ? (rival.shield / rival.stats.maxShield) * 100 : 0}%`;
    } else {
      this.elBossWrap.style.display = 'none';
    }

    this.elFps.style.display = showFps ? 'inline-block' : 'none';
    if (showFps) this.elFps.textContent = `${this.fpsDisplay} FPS`;
    this.elStyle.style.display = sim.styleMult > 1 ? 'inline-block' : 'none';
    if (sim.styleMult > 1) this.elStyle.textContent = `CHAIN ×${sim.styleMult}`;
    this.elScrap.textContent = `⚙ ${sim.scrapCollected}`;

    const suppressBannerForBossComms = Boolean((boss || rival) && this.commsTimer > 0);
    if (sim.waveBannerTimer > 0 && sim.duelCountdown <= 0 && !suppressBannerForBossComms) {
      this.elWaveBanner.style.display = 'block';
      this.elWaveBanner.textContent = sim.waveLabel;
    } else {
      this.elWaveBanner.style.display = 'none';
    }

    if (this.commsTimer > 0 && !sim.paused && sim.duelCountdown <= 0) {
      this.elCommsWrap.style.display = 'flex';
      if (this.commsDirty) {
        this.commsDirty = false;
        const sp = SPEAKERS[this.commsSpeaker];
        this.elCommsWrap.style.borderColor = sp.accent;
        this.elCommsAvatar.style.borderColor = sp.accent;
        this.elCommsAvatar.innerHTML = getSpeakerPortraitSvg(this.commsSpeaker);
        this.elCommsName.style.color = sp.accent;
        this.elCommsName.textContent = sp.name;
        this.elCommsText.textContent = this.commsLine;
      }
    } else {
      this.elCommsWrap.style.display = 'none';
    }

    const hullPct = Math.max(0, Math.round((p1.hull / p1.stats.maxHull) * 100));
    const shPct = p1.stats.maxShield > 0 ? Math.max(0, Math.round((p1.shield / p1.stats.maxShield) * 100)) : 0;
    const heatPct = Math.round((p1.heat / p1.stats.maxHeat) * 100);
    const capPct = Math.round((p1.capacitor / p1.stats.maxCapacitor) * 100);

    this.elHullBar.style.width = `${hullPct}%`;
    this.elHullNum.textContent = `${Math.ceil(p1.hull)}/${p1.stats.maxHull}`;
    this.elShieldBar.style.width = `${shPct}%`;
    this.elShieldNum.textContent = `${Math.ceil(p1.shield)}/${p1.stats.maxShield}`;
    this.elHeatLbl.textContent = p1.overheated ? 'OVERHEAT!' : p1.sweetSpotActive ? 'OVERCLOCK!' : 'HEAT';
    this.elHeatBar.style.width = `${heatPct}%`;
    this.elHeatBar.className = `bar-fill ${p1.overheated ? 'danger-fill' : p1.sweetSpotActive ? 'gold-fill' : 'heat-fill'}`;
    this.elHeatNum.textContent = `${heatPct}%`;
    this.elCapBar.style.width = `${capPct}%`;
    this.elCapNum.textContent = `${Math.floor(p1.capacitor)}`;

    this.elAbBoost.className = `ab-chip ${p1.boostCd <= 0 && p1.capacitor >= 18 ? 'ready' : 'cooling'}`;
    this.elAbBoostBar.style.width = `${Math.max(0, Math.min(100, (1 - p1.boostCd / 0.72) * 100))}%`;

    const parryMax = p1.stats.hasParryOverclock ? 0.8 : 1.15;
    this.elAbParry.className = `ab-chip ${p1.parryCd <= 0 && p1.capacitor >= 14 ? 'ready' : 'cooling'}`;
    this.elAbParryBar.style.width = `${Math.max(0, Math.min(100, (1 - p1.parryCd / parryMax) * 100))}%`;

    this.elAbSecLbl.textContent = SHORT_WEAPON_NAME[p1.stats.secondaryWeapon] ?? 'TACTICAL';
    this.elAbSec.className = `ab-chip ${p1.secondaryCd <= 0 && p1.capacitor >= 22 ? 'ready' : 'cooling'}`;
    this.elAbSecBar.style.width = `${Math.max(0, Math.min(100, (1 - p1.secondaryCd / Math.max(0.5, p1.secondaryCdMax)) * 100))}%`;

    this.elAbVent.className = `ab-chip ${p1.sweetSpotActive || p1.overheated ? 'highlight' : ''}`;
    this.elAbVentBar.style.width = `${Math.max(0, Math.min(100, heatPct))}%`;
    this.elAbTether.style.display = sim.tetherActive ? 'flex' : 'none';
    this.elAbPippin.style.display = sim.pippin.active ? 'flex' : 'none';
    if (sim.pippin.active) {
      this.elAbPippin.innerHTML = sim.autoJumpStartUsed
        ? '<span>🐾 PIPPIN</span>'
        : '<span>♥ PIPPIN</span>';
    }

    this.ensureTouchControls(p1.stats.secondaryWeapon);
  }

  private ensureTouchControls(secKind: WeaponKind): void {
    const show = this.input.shouldShowTouchControls();
    const manualFire = !this.input.isAutoFireTouch();
    if (!show) {
      if (this.touchMounted) {
        this.touchRoot.innerHTML = '';
        this.touchMounted = false;
        this.elTouchSecBtn = null;
        this.elTouchFireBtn = null;
      }
      return;
    }
    if (this.touchMounted) {
      if (this.elTouchSecBtn) this.elTouchSecBtn.textContent = TOUCH_SEC_LABEL[secKind] ?? 'EMP';
      if (this.elTouchFireBtn) this.elTouchFireBtn.style.display = manualFire ? 'block' : 'none';
      return;
    }
    this.touchMounted = true;

    this.touchRoot.innerHTML = `
      <div class="touch-stick touch-left" id="touch-left"><span class="touch-stick-lbl">MOVE</span><div class="touch-knob" id="knob-left"></div></div>
      <div class="touch-stick touch-right" id="touch-right"><span class="touch-stick-lbl">AIM</span><div class="touch-fire-ring"></div><div class="touch-knob" id="knob-right"></div></div>
      <div class="touch-action-cluster">
        <button class="touch-btn fire-btn" id="tbtn-fire" style="display:${manualFire ? 'block' : 'none'};grid-column:span 2;">FIRE</button>
        <button class="touch-btn" id="tbtn-boost">BOOST</button>
        <button class="touch-btn" id="tbtn-parry">PARRY</button>
        <button class="touch-btn" id="tbtn-sec">${TOUCH_SEC_LABEL[secKind] ?? 'EMP'}</button>
        <button class="touch-btn" id="tbtn-vent">VENT</button>
      </div>
    `;
    this.elTouchSecBtn = document.getElementById('tbtn-sec');
    this.elTouchFireBtn = document.getElementById('tbtn-fire');

    const bindStick = (
      el: HTMLElement,
      knob: HTMLElement,
      onVec: (x: number, y: number, mag: number) => void
    ) => {
      let pid: number | null = null;
      const update = (clientX: number, clientY: number) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const maxR = r.width * 0.42;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.input.touch.active = true;
        onVec(dx / maxR, dy / maxR, Math.min(1, dist / maxR));
      };

      el.addEventListener('pointerdown', (e) => {
        pid = e.pointerId;
        el.setPointerCapture(pid);
        update(e.clientX, e.clientY);
      });
      el.addEventListener('pointermove', (e) => {
        if (e.pointerId === pid) update(e.clientX, e.clientY);
      });
      const reset = (e: PointerEvent) => {
        if (e.pointerId !== pid) return;
        pid = null;
        knob.style.transform = 'translate(0px, 0px)';
        onVec(0, 0, 0);
      };
      el.addEventListener('pointerup', reset);
      el.addEventListener('pointercancel', reset);
    };

    bindStick(document.getElementById('touch-left')!, document.getElementById('knob-left')!, (x, y) => {
      this.input.touch.moveX = x;
      this.input.touch.moveY = y;
    });

    bindStick(document.getElementById('touch-right')!, document.getElementById('knob-right')!, (x, y, mag) => {
      this.input.touch.aimX = x;
      this.input.touch.aimY = y;
      this.input.touch.aimMag = mag;
    });

    const bindHold = (id: string, key: 'firePrimary' | 'boost' | 'parry' | 'fireSecondary' | 'vent') => {
      const btn = document.getElementById(id)!;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.input.touch.active = true;
        this.input.touch[key] = true;
      });
      const off = () => {
        this.input.touch[key] = false;
      };
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
    };

    bindHold('tbtn-fire', 'firePrimary');
    bindHold('tbtn-boost', 'boost');
    bindHold('tbtn-parry', 'parry');
    bindHold('tbtn-sec', 'fireSecondary');
    bindHold('tbtn-vent', 'vent');
  }
}
