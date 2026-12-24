import './ui/styles.css';
import { getMissionById, STORY_MISSIONS } from './content/missions';
import { AudioEngine } from './engine/audio';
import { InputManager } from './engine/input';
import { WebRTCNetManager } from './engine/net';
import { GameRenderer } from './engine/renderer';
import { CombatSimulation, type CombatSummary } from './game/combat';
import { computeShipStats, MODULE_CATALOG } from './state/modules';
import {
  clearOwnSave,
  createDefaultSave,
  loadSave,
  loadSettings,
  persistSave,
  persistSettings,
} from './state/save';
import type { GameSettings, SaveData, ScreenMode } from './types';
import { CombatHUD } from './ui/hud';
import { ScreenController } from './ui/screens';

class CinderwakeApp {
  private save: SaveData;
  private settings: GameSettings;
  private audio: AudioEngine;
  private input: InputManager;
  private net: WebRTCNetManager;
  private renderer: GameRenderer;
  private combat: CombatSimulation;
  private hud: CombatHUD;
  private screens: ScreenController;
  private toastRoot: HTMLElement;
  private appRoot: HTMLElement;

  private mode: ScreenMode = 'title';
  private lastTs = performance.now();
  private lastHangarVisualKey = '';

  constructor() {
    this.save = loadSave();
    this.settings = loadSettings();

    this.appRoot = document.getElementById('app')!;
    this.toastRoot = document.getElementById('toast-root')!;
    const glCanvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
    const overlayCanvas = document.getElementById('overlay-canvas') as HTMLCanvasElement;
    const hudRoot = document.getElementById('hud-root')!;
    const touchRoot = document.getElementById('touch-root')!;
    const uiRoot = document.getElementById('ui-root')!;

    this.audio = new AudioEngine(this.settings);
    this.input = new InputManager(this.settings);
    this.net = new WebRTCNetManager();
    try {
      this.renderer = new GameRenderer(glCanvas, this.settings);
    } catch (err) {
      uiRoot.innerHTML = `<div class="title-overlay"><h2>WEBGL REQUIRED</h2><p style="color:var(--text-dim);">CINDERWAKE requires WebGL hardware or software rendering to display Bay 04 and orbital combat.</p><p style="font-family:var(--font-mono);font-size:12px;color:#ff9fb0;">${String(err)}</p></div>`;
      throw err;
    }
    this.hud = new CombatHUD(hudRoot, touchRoot, this.input);

    this.combat = new CombatSimulation(
      this.renderer,
      this.audio,
      this.input,
      this.net,
      this.settings,
      overlayCanvas,
      {
        onComms: (speaker, line) => this.hud.showComms(speaker, line),
        onMissionComplete: (summary) => this.handleMissionEnd(summary),
        onMissionFailed: (summary) => this.handleMissionEnd(summary),
        onPauseRequested: () => this.openPause(),
      }
    );

    this.screens = new ScreenController(uiRoot, this.audio, this.input, this.net, {
      onPlayStory: (id, opts) => this.launchMission(id, opts),
      onNavigate: (m) => this.navigate(m),
      onSaveChanged: () => this.onSaveMutated(),
      onSettingsChanged: () => this.onSettingsMutated(),
      onResumeCombat: () => this.resumeCombat(),
      onAbortMission: () => this.abortMission(),
      onToast: (msg) => this.toast(msg),
      onPetPippin: () => this.petPippin(),
      onWeldEffect: () => {
        this.renderer.triggerHangarWeldSparks();
        this.audio.playWeldSpark();
      },
      onToggleFullscreen: () => this.toggleFullscreen(),
      onResetSave: () => this.resetSave(),
      onExitToSiteRoot: () => {
        window.location.href = '/';
      },
      onStartFreshIntro: () => {
        const stats = this.computeStats();
        this.renderer.setModalOpen(false);
        this.renderer.setDialogueFraming(true);
        this.renderer.setViewMode('hangar', stats, this.save.equippedHat);
        this.audio.setMood('hangar', 0.35);
        this.screens.startDialogue('intro_m1', this.save, () => this.navigate('hangar'));
        this.mode = 'dialogue';
        this.screens.render('dialogue', this.save, this.settings);
      },
    });

    this.input.setMenuNavHandler((act) => {
      if (act === 'pause' && this.mode === 'combat') {
        this.openPause();
        return;
      }
      this.screens.handleGamepadNav(act, this.save, this.settings);
    });

    this.input.setP2JoinHandler(() => {
      this.toast('Player 2 Joined for Couch Co-op!');
      this.audio.playPippinChirp(true);
    });

    this.net.onPeersChanged = () => {
      if (this.mode === 'multiplayer') {
        this.screens.render('multiplayer', this.save, this.settings);
      }
    };
    this.net.onMatchStart = (missionId, netMode) => {
      this.launchMission(missionId, { pvpMode: netMode === 'pvp' ? 'online' : undefined });
    };

    // Click directly on 3D Pippin in the Hangar to pet him!
    glCanvas.addEventListener('pointerdown', (e) => {
      if (this.mode === 'hangar' && this.renderer.hitTestHangarPippin(e.clientX, e.clientY)) {
        this.petPippin();
        this.screens.render('hangar', this.save, this.settings);
      }
    });

    // Full Keyboard Navigation for Dialogue & Helix Breach Minigame!
    window.addEventListener('keydown', (e) => {
      if (this.mode === 'dialogue' && (e.code === 'Space' || e.code === 'Enter')) {
        const next = document.getElementById('btn-dlg-next');
        if (next) {
          e.preventDefault();
          next.click();
        }
      } else if (this.mode === 'minigame' && this.screens.helixGame) {
        const hx = this.screens.helixGame;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          hx.handleKeyOrNav('up');
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          hx.handleKeyOrNav('down');
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          hx.handleKeyOrNav('left');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          hx.handleKeyOrNav('right');
        } else if (e.code === 'Space' || e.code === 'Enter') {
          if (document.activeElement?.tagName === 'BUTTON') return;
          e.preventDefault();
          hx.handleKeyOrNav('rotate');
        } else if (e.code === 'KeyE') {
          hx.handleKeyOrNav('emp');
        } else if (e.code === 'KeyF') {
          hx.handleKeyOrNav('launch');
        }
      }
    });

    const unlockOnce = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    this.applyBodyFlags();
    this.registerServiceWorker();
    this.installFairAgentObserver();

    this.navigate('title');
    this.loop(performance.now());
  }

  private computeStats() {
    return computeShipStats(
      this.save.chassisTier,
      this.save.placedModules,
      Date.now() < this.save.pippinBuffUntil,
      this.save.crewRapport.maren
    );
  }

  private applyBodyFlags(): void {
    document.body.classList.toggle('tv-mode', this.settings.tvMode);
    this.appRoot.dataset.storyCompleted = String(this.save.mainStoryCompleted);
  }

  private getVisualKey(): string {
    return `${this.save.chassisTier}|${this.save.equippedHat}|${this.save.placedModules.map((p) => `${p.moduleId}@${p.gx},${p.gy}`).join(',')}`;
  }

  private onSaveMutated(): void {
    persistSave(this.save);
    this.applyBodyFlags();
    const vKey = this.getVisualKey();
    if (vKey !== this.lastHangarVisualKey && (this.mode === 'hangar' || this.mode === 'engineering' || this.mode === 'crew')) {
      this.lastHangarVisualKey = vKey;
      this.renderer.refreshHangarShip(this.computeStats(), this.save.equippedHat);
    }
  }

  private onSettingsMutated(): void {
    persistSettings(this.settings);
    this.renderer.applyGraphicsQuality(this.settings.graphics);
    this.audio.applySettings(this.settings);
    this.input.updateSettings(this.settings);
    this.combat.updateSettings(this.settings);
    this.applyBodyFlags();
  }

  private navigate(next: ScreenMode): void {
    this.mode = next;
    if (next !== 'combat' && next !== 'pause') {
      this.combat.active = false;
      this.combat.clearOverlay();
      this.hud.clear();
      this.audio.setThrusterLevel(0);
    }

    const isModal = ['engineering', 'foundry', 'crew', 'minigame', 'multiplayer', 'pause', 'victory', 'gameover'].includes(next);
    document.body.classList.toggle('modal-open', isModal);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.renderer.setModalOpen(isModal);
    this.renderer.setDialogueFraming(next === 'dialogue');

    const stats = this.computeStats();
    if (next === 'title') {
      this.renderer.setViewMode('title', stats, this.save.equippedHat);
      this.renderer.setSkyTheme('vesper_core');
      this.audio.setMood('title', 0.3, 'vesper_core');
    } else if (['hangar', 'engineering', 'foundry', 'crew', 'multiplayer', 'minigame', 'dialogue', 'victory', 'gameover'].includes(next)) {
      this.lastHangarVisualKey = this.getVisualKey();
      this.renderer.setViewMode('hangar', stats, this.save.equippedHat);
      if (next !== 'minigame' && next !== 'victory') this.audio.setMood('hangar', 0.35);
    }

    this.screens.render(next, this.save, this.settings);
  }

  private launchMission(
    missionId: string,
    opts: { couchCoop?: boolean; pvpMode?: 'bot' | 'local' | 'online'; p2BuildPreset?: SaveData['p2BuildPreset'] } = {}
  ): void {
    const mission = getMissionById(missionId);
    if (!mission) return;

    const beginCombat = () => {
      this.toastRoot.innerHTML = ''; // Clear stale hangar toasts on combat launch!
      this.renderer.setModalOpen(false);
      this.mode = 'combat';
      this.screens.render('combat', this.save, this.settings);
      this.combat.startMission(mission, this.computeStats(), this.save.equippedHat, {
        ...opts,
        pvpBotDifficulty: this.save.pvpBotDifficulty,
      });
    };

    if (mission.preDialogueId && !this.save.seenDialogues.includes(mission.preDialogueId) && !opts.pvpMode) {
      this.renderer.setModalOpen(false);
      this.renderer.setDialogueFraming(true);
      this.screens.startDialogue(mission.preDialogueId, this.save, beginCombat);
      this.mode = 'dialogue';
      this.screens.render('dialogue', this.save, this.settings);
    } else {
      beginCombat();
    }
  }

  private handleMissionEnd(summary: CombatSummary): void {
    this.combat.active = false;
    this.combat.clearOverlay();
    this.hud.clear();

    this.save.scrap += summary.scrapEarned;
    this.save.starGlass += summary.starGlassEarned;
    this.save.cryoCoolant += summary.coolantEarned;
    this.save.totalKills += summary.kills;
    this.save.totalParries += summary.parries;
    this.save.totalCombos += summary.combos;

    const mission = getMissionById(summary.missionId);
    let postDlgId: string | undefined;
    const newlyUnlockedLabels: string[] = [];

    if (summary.victory) {
      if (summary.isPvp) {
        this.save.pvpWins++;
      } else if (summary.isAbyssal) {
        if (summary.waveReached > this.save.abyssalBestWave) this.save.abyssalBestWave = summary.waveReached;
      } else if (mission) {
        const firstTime = !this.save.completedMissions.includes(mission.id);
        if (firstTime) {
          this.save.completedMissions.push(mission.id);
          if (mission.unlocksChassisTier && this.save.chassisTier < mission.unlocksChassisTier) {
            this.save.chassisTier = mission.unlocksChassisTier;
            newlyUnlockedLabels.push(`CHASSIS TIER ${mission.unlocksChassisTier}`);
            this.toast(`Ship Chassis Evolved to Tier ${mission.unlocksChassisTier}!`);
          }
          if (mission.unlocksModules) {
            for (const mid of mission.unlocksModules) {
              if (!this.save.unlockedModules.includes(mid)) this.save.unlockedModules.push(mid);
              if ((this.save.moduleInventory[mid] ?? 0) === 0) {
                this.save.moduleInventory[mid] = 1;
                newlyUnlockedLabels.push(MODULE_CATALOG[mid]?.name ?? mid);
              }
            }
          }
          if (mission.id === 'm5_cinderwake') {
            this.save.mainStoryCompleted = true;
            this.save.endgameUnlocked = true;
            if (!this.save.unlockedHats.includes('crown')) {
              this.save.unlockedHats.push('crown');
              this.save.equippedHat = 'crown';
              newlyUnlockedLabels.push("PIPPIN'S SOVEREIGN CROWN");
            }
            if (!this.save.loreUnlocked.includes('log_lyra_final')) this.save.loreUnlocked.push('log_lyra_final');
          }
          const next = STORY_MISSIONS.find((m) => !this.save.completedMissions.includes(m.id));
          if (next) this.save.currentMissionId = next.id;
          postDlgId = mission.postDialogueId;
        }
      }
    }

    this.onSaveMutated();
    this.screens.setLastSummary(summary, newlyUnlockedLabels);

    const showResultScreen = () => {
      this.navigate(summary.victory ? 'victory' : 'gameover');
    };

    if (postDlgId) {
      this.renderer.setModalOpen(false);
      this.renderer.setDialogueFraming(true);
      this.renderer.setViewMode('hangar', this.computeStats(), this.save.equippedHat);
      this.screens.startDialogue(postDlgId, this.save, showResultScreen);
      this.mode = 'dialogue';
      this.screens.render('dialogue', this.save, this.settings);
    } else {
      showResultScreen();
    }
  }

  private openPause(): void {
    if (this.mode === 'combat') {
      this.combat.paused = true;
      this.hud.setPaused(true);
      this.mode = 'pause';
      this.screens.render('pause', this.save, this.settings);
    }
  }

  private resumeCombat(): void {
    this.combat.paused = false;
    this.hud.setPaused(false);
    this.mode = 'combat';
    this.screens.render('combat', this.save, this.settings);
  }

  private abortMission(): void {
    this.combat.active = false;
    this.combat.paused = false;
    this.combat.clearOverlay();
    this.hud.clear();
    this.navigate('hangar');
  }

  private petPippin(): void {
    this.save.pippinPetCount++;
    this.save.crewRapport.pippin++;
    this.save.pippinBuffUntil = Date.now() + 10 * 60_000;
    this.audio.playPippinChirp(true);
    this.toast('Pippin chirps happily! Lucky Capacitor (+8% DMG, +5 Cap Regen for 10m)!');
    this.onSaveMutated();
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }

  private resetSave(): void {
    clearOwnSave();
    this.save = createDefaultSave();
    this.onSaveMutated();
    this.toast('Save reset. Welcome back to the Cinder-0 rustbucket!');
    this.navigate('title');
  }

  private toast(msg: string): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    this.toastRoot.appendChild(el);
    window.setTimeout(() => el.remove(), 3600);
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    }
  }

  /**
   * Strictly READ-ONLY observation snapshot for AI Agents (zero cheating, zero mutators).
   */
  private installFairAgentObserver(): void {
    const observe = () => {
      const p1 = this.combat.players[0];
      const stats = this.computeStats();
      const bossBeams: Array<{ x: number; y: number; angle: number; length: number; active: boolean; windingUp: boolean }> = [];
      const weaverBeams: Array<{ ax: number; ay: number; bx: number; by: number }> = [];
      const mortars: Array<{ x: number; y: number; radius: number; eta: number }> = [];

      if (this.combat.active) {
        for (const e of this.combat.enemies) {
          if (e.beamActive && (e.type === 'boss_hearth' || e.type === 'boss_archon')) {
            const count = e.type === 'boss_archon' && e.phase === 3 ? 3 : 2;
            const len = e.type === 'boss_archon' ? 38 : 28;
            for (let b = 0; b < count; b++) {
              bossBeams.push({
                x: Math.round(e.x * 10) / 10,
                y: Math.round(e.y * 10) / 10,
                angle: Math.round((e.beamAngle + (b / count) * Math.PI * 2) * 100) / 100,
                length: len,
                active: e.beamWindup <= 0,
                windingUp: e.beamWindup > 0,
              });
            }
          }
          if (e.type === 'weaver' && e.pairId) {
            const partner = this.combat.enemies.find((o) => o.id === e.pairId);
            if (partner && e.id < partner.id && Math.hypot(partner.x - e.x, partner.y - e.y) < 28) {
              weaverBeams.push({
                ax: Math.round(e.x * 10) / 10,
                ay: Math.round(e.y * 10) / 10,
                bx: Math.round(partner.x * 10) / 10,
                by: Math.round(partner.y * 10) / 10,
              });
            }
          }
        }
        for (const pr of this.combat.projectiles) {
          if (pr.isMortar && pr.targetX !== undefined && pr.targetY !== undefined) {
            mortars.push({
              x: Math.round(pr.targetX * 10) / 10,
              y: Math.round(pr.targetY * 10) / 10,
              radius: pr.blastRadius ?? 5.6,
              eta: Math.round(pr.life * 10) / 10,
            });
          }
        }
      }

      return Object.freeze({
        gameId: 'cinderwake',
        screen: this.mode,
        story: {
          chapter: 1,
          completedMissions: [...this.save.completedMissions],
          totalStoryMissions: STORY_MISSIONS.length,
          currentMissionId: this.save.currentMissionId,
          mainStoryCompleted: this.save.mainStoryCompleted,
          endgameUnlocked: this.save.endgameUnlocked,
        },
        resources: {
          scrap: this.save.scrap,
          starGlass: this.save.starGlass,
          cryoCoolant: this.save.cryoCoolant,
          chassisTier: this.save.chassisTier,
          powerRating: stats.powerRating,
        },
        helix: this.mode === 'minigame' && this.screens.helixGame ? this.screens.helixGame.getObserveSnapshot() : null,
        combat: this.combat.active
          ? {
              missionId: this.combat.mission.id,
              isPvp: this.combat.isPvp,
              waveIndex: this.combat.waveIndex,
              waveLabel: this.combat.waveLabel,
              paused: this.combat.paused,
              duelCountdown: Math.round(this.combat.duelCountdown * 10) / 10,
              styleMultiplier: this.combat.styleMult,
              player: p1
                ? {
                    x: Math.round(p1.x * 10) / 10,
                    y: Math.round(p1.y * 10) / 10,
                    vx: Math.round(p1.vx * 10) / 10,
                    vy: Math.round(p1.vy * 10) / 10,
                    angle: Math.round(p1.angle * 100) / 100,
                    hull: Math.round(p1.hull),
                    maxHull: p1.stats.maxHull,
                    shield: Math.round(p1.shield),
                    maxShield: p1.stats.maxShield,
                    heat: Math.round(p1.heat),
                    maxHeat: p1.stats.maxHeat,
                    overheated: p1.overheated,
                    sweetSpotActive: p1.sweetSpotActive,
                    capacitor: Math.round(p1.capacitor),
                    boostReady: p1.boostCd <= 0 && p1.capacitor >= 18,
                    parryReady: p1.parryCd <= 0 && p1.capacitor >= 14,
                    alive: p1.alive,
                  }
                : null,
              otherShips: this.combat.players.slice(1).map((op) => ({
                id: op.id,
                label: op.label,
                team: op.team,
                x: Math.round(op.x * 10) / 10,
                y: Math.round(op.y * 10) / 10,
                hull: Math.round(op.hull),
                shield: Math.round(op.shield),
                alive: op.alive,
              })),
              enemies: this.combat.enemies.slice(0, 24).map((e) => ({
                id: e.id,
                type: e.type,
                x: Math.round(e.x * 10) / 10,
                y: Math.round(e.y * 10) / 10,
                hp: Math.round(e.hp),
                maxHp: e.maxHp,
                shield: Math.round(e.shield),
                primed: e.primed,
                telegraphing: e.telegraphTimer > 0,
              })),
              pylons: this.combat.pylons.map((py) => ({
                id: py.id,
                label: py.label,
                x: Math.round(py.x * 10) / 10,
                y: Math.round(py.y * 10) / 10,
                hp: Math.round(py.hp),
              })),
              obstacles: this.combat.obstacles.map((o) => ({
                x: Math.round(o.x * 10) / 10,
                y: Math.round(o.y * 10) / 10,
                r: Math.round(o.r * 10) / 10,
              })),
              bossBeams,
              weaverBeams,
              mortars,
              gravWells: this.combat.gravWells.map((g) => ({
                x: Math.round(g.x * 10) / 10,
                y: Math.round(g.y * 10) / 10,
                radius: g.radius,
              })),
              solarFlare:
                this.combat.solarFlareActive > 0
                  ? {
                      x: Math.round(this.combat.solarFlareX * 10) / 10,
                      y: Math.round(this.combat.solarFlareY * 10) / 10,
                      radius: 9.5,
                      countdown: Math.round(this.combat.solarFlareActive * 10) / 10,
                    }
                  : null,
              threatsNearby: this.combat.projectiles
                .filter((pr) => pr.team !== 'ally')
                .slice(0, 24)
                .map((pr) => ({
                  x: Math.round(pr.x * 10) / 10,
                  y: Math.round(pr.y * 10) / 10,
                  vx: Math.round(pr.vx * 10) / 10,
                  vy: Math.round(pr.vy * 10) / 10,
                  parryable: pr.parryable,
                })),
              pickups: this.combat.pickups.slice(0, 12).map((pk) => ({
                x: Math.round(pk.x * 10) / 10,
                y: Math.round(pk.y * 10) / 10,
                kind: pk.kind,
              })),
            }
          : null,
      });
    };

    Object.defineProperty(window, '__CINDERWAKE_OBSERVE__', {
      value: observe,
      writable: false,
      configurable: false,
    });
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;

    this.input.pollMenuNavigation();

    if (this.mode === 'combat' && this.combat.active) {
      this.combat.tick(dt);
      this.hud.update(this.combat, dt, this.settings.showFps, () => this.openPause());
    } else if (this.mode === 'pause' && this.combat.active) {
      this.combat.tick(dt);
    } else {
      this.renderer.updateAndRender(dt, Math.sin(ts * 0.00018) * 14, Math.cos(ts * 0.00014) * 10, 48);
    }

    requestAnimationFrame(this.loop);
  };
}

new CinderwakeApp();
