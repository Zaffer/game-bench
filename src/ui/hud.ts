import { SPEAKERS, type SpeakerId } from '../content/story';
import { InputManager } from '../engine/input';
import { CombatSimulation } from '../game/combat';

export class CombatHUD {
  private hudRoot: HTMLElement;
  private touchRoot: HTMLElement;
  private input: InputManager;
  private commsTimer = 0;
  private commsSpeaker: SpeakerId = 'sera';
  private commsLine = '';
  private touchMounted = false;
  private fpsSamples = 0;
  private fpsAccum = 0;
  private fpsDisplay = 60;

  constructor(hudRoot: HTMLElement, touchRoot: HTMLElement, input: InputManager) {
    this.hudRoot = hudRoot;
    this.touchRoot = touchRoot;
    this.input = input;
  }

  public showComms(speaker: string, line: string): void {
    this.commsSpeaker = (speaker in SPEAKERS ? speaker : 'sera') as SpeakerId;
    this.commsLine = line;
    this.commsTimer = 6.2;
  }

  public clear(): void {
    this.hudRoot.innerHTML = '';
    this.touchRoot.innerHTML = '';
    this.touchMounted = false;
    this.commsTimer = 0;
  }

  public update(sim: CombatSimulation, dt: number, showFps: boolean, onPause: () => void): void {
    if (!sim.active) {
      this.clear();
      return;
    }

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
    const boss = sim.getBossInfo();
    const hullPct = Math.round((p1.hull / p1.stats.maxHull) * 100);
    const shPct = p1.stats.maxShield > 0 ? Math.round((p1.shield / p1.stats.maxShield) * 100) : 0;
    const heatPct = Math.round((p1.heat / p1.stats.maxHeat) * 100);
    const capPct = Math.round((p1.capacitor / p1.stats.maxCapacitor) * 100);

    const sp = SPEAKERS[this.commsSpeaker];
    const remainingCount = sim.isPvp
      ? sim.players.filter((p) => p.team === 'rival' && p.alive).length
      : sim.enemies.length + sim.pylons.length;

    const rival = sim.isPvp ? sim.players.find((p) => p.team === 'rival') : null;

    this.hudRoot.innerHTML = `
      <div class="hud-top-bar">
        <div class="hud-mission-pill">
          <span class="hud-sector">${sim.mission.sectorName}</span>
          <span class="hud-wave">${sim.waveLabel}</span>
          <span class="hud-count">${sim.isPvp ? 'RIVAL ACTIVE' : `HOSTILES: ${remainingCount}`}</span>
        </div>

        ${
          boss
            ? `<div class="hud-boss-bar">
                <div class="hud-boss-title">${boss.name} <span>PHASE ${boss.phase}</span></div>
                <div class="bar-track boss-track">
                  <div class="bar-fill boss-hp" style="width:${(boss.hp / boss.maxHp) * 100}%"></div>
                </div>
                ${
                  boss.maxShield > 0 && boss.shield > 0
                    ? `<div class="bar-track boss-shield-track"><div class="bar-fill shield-fill" style="width:${(boss.shield / boss.maxShield) * 100}%"></div></div>`
                    : ''
                }
              </div>`
            : rival
              ? `<div class="hud-boss-bar">
                  <div class="hud-boss-title">${rival.label}</div>
                  <div class="bar-track boss-track"><div class="bar-fill boss-hp" style="width:${(rival.hull / rival.stats.maxHull) * 100}%"></div></div>
                  <div class="bar-track boss-shield-track"><div class="bar-fill shield-fill" style="width:${rival.stats.maxShield > 0 ? (rival.shield / rival.stats.maxShield) * 100 : 0}%"></div></div>
                </div>`
              : ''
        }

        <div class="hud-top-right">
          ${showFps ? `<span class="hud-fps">${this.fpsDisplay} FPS</span>` : ''}
          <span class="hud-scrap">⚙ ${sim.scrapCollected}</span>
          <button class="hud-pause-btn" id="hud-pause-btn" data-testid="btn-pause" aria-label="Pause">⏸</button>
        </div>
      </div>

      ${
        sim.waveBannerTimer > 0
          ? `<div class="hud-wave-banner">${sim.waveLabel}</div>`
          : ''
      }

      ${
        this.commsTimer > 0
          ? `<div class="hud-comms-box" style="border-color:${sp.accent}">
              <div class="comms-avatar" style="background:${sp.portraitBg};border-color:${sp.accent}">${sp.monogram}</div>
              <div class="comms-body">
                <div class="comms-name" style="color:${sp.accent}">${sp.name}</div>
                <div class="comms-text">${this.commsLine}</div>
              </div>
            </div>`
          : ''
      }

      <div class="hud-bottom-bar">
        <div class="hud-vitals">
          <div class="vital-row">
            <span class="vital-lbl">HULL</span>
            <div class="bar-track"><div class="bar-fill hull-fill" style="width:${hullPct}%"></div></div>
            <span class="vital-num">${Math.ceil(p1.hull)}/${p1.stats.maxHull}</span>
          </div>
          <div class="vital-row">
            <span class="vital-lbl">SHIELD</span>
            <div class="bar-track"><div class="bar-fill shield-fill" style="width:${shPct}%"></div></div>
            <span class="vital-num">${Math.ceil(p1.shield)}/${p1.stats.maxShield}</span>
          </div>
          <div class="vital-row">
            <span class="vital-lbl">${p1.overheated ? 'OVERHEAT!' : p1.sweetSpotActive ? 'OVERCLOCK!' : 'HEAT'}</span>
            <div class="bar-track heat-track">
              <div class="heat-sweet-zone"></div>
              <div class="bar-fill ${p1.overheated ? 'danger-fill' : p1.sweetSpotActive ? 'gold-fill' : 'heat-fill'}" style="width:${heatPct}%"></div>
            </div>
            <span class="vital-num">${heatPct}%</span>
          </div>
          <div class="vital-row">
            <span class="vital-lbl">CAP</span>
            <div class="bar-track"><div class="bar-fill cap-fill" style="width:${capPct}%"></div></div>
            <span class="vital-num">${Math.floor(p1.capacitor)}</span>
          </div>
        </div>

        <div class="hud-abilities">
          <div class="ab-chip ${p1.boostCd <= 0 && p1.capacitor >= 18 ? 'ready' : 'cooling'}">
            <span class="ab-key">SHIFT/LT</span><span>BOOST</span>
          </div>
          <div class="ab-chip ${p1.parryCd <= 0 && p1.capacitor >= 14 ? 'ready' : 'cooling'}">
            <span class="ab-key">RMB/LB</span><span>PARRY</span>
          </div>
          <div class="ab-chip ${p1.secondaryCd <= 0 && p1.capacitor >= 22 ? 'ready' : 'cooling'}">
            <span class="ab-key">Q/RB</span><span>TACTICAL</span>
          </div>
          <div class="ab-chip ${p1.sweetSpotActive || p1.overheated ? 'highlight' : ''}">
            <span class="ab-key">R/X</span><span>VENT</span>
          </div>
          ${sim.tetherActive ? `<div class="ab-chip highlight"><span>⚡ TETHER LINKED</span></div>` : ''}
          ${sim.pippin.active ? `<div class="ab-chip ready"><span>🐾 PIPPIN ACTIVE</span></div>` : ''}
        </div>
      </div>
    `;

    const pauseBtn = document.getElementById('hud-pause-btn');
    if (pauseBtn) pauseBtn.onclick = onPause;

    this.ensureTouchControls();
  }

  private ensureTouchControls(): void {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860;
    if (!isTouch || this.touchMounted) return;
    this.touchMounted = true;

    this.touchRoot.innerHTML = `
      <div class="touch-stick touch-left" id="touch-left"><div class="touch-knob" id="knob-left"></div></div>
      <div class="touch-stick touch-right" id="touch-right"><div class="touch-knob" id="knob-right"></div></div>
      <div class="touch-action-cluster">
        <button class="touch-btn" id="tbtn-boost">BOOST</button>
        <button class="touch-btn" id="tbtn-parry">PARRY</button>
        <button class="touch-btn" id="tbtn-sec">EMP</button>
        <button class="touch-btn" id="tbtn-vent">VENT</button>
      </div>
    `;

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

    const bindHold = (id: string, key: 'boost' | 'parry' | 'fireSecondary' | 'vent') => {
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

    bindHold('tbtn-boost', 'boost');
    bindHold('tbtn-parry', 'parry');
    bindHold('tbtn-sec', 'fireSecondary');
    bindHold('tbtn-vent', 'vent');
  }
}
