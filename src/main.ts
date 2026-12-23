import './ui/styles.css';
import { getMissionById, STORY_MISSIONS } from './content/missions';
import { AudioEngine } from './engine/audio';
import { InputManager } from './engine/input';
import { WebRTCNetManager } from './engine/net';
import { GameRenderer } from './engine/renderer';
import { CombatSimulation, type CombatSummary } from './game/combat';
import { computeShipStats } from './state/modules';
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
    this.renderer = new GameRenderer(glCanvas, this.settings);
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
      onToggleFullscreen: () => this.toggleFullscreen(),
      onResetSave: () => this.resetSave(),
      onExitToSiteRoot: () => {
        window.location.href = '/';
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
      this.toast('🎮 Player 2 Joined for Couch Co-op!');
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

    // Keyboard shortcuts for non-combat UI (Helix Breach & Dialogue)
    window.addEventListener('keydown', (e) => {
      if (this.mode === 'dialogue' && (e.code === 'Space' || e.code === 'Enter')) {
        const next = document.getElementById('btn-dlg-next');
        if (next) {
          e.preventDefault();
          next.click();
        }
      } else if (this.mode === 'minigame') {
        if (e.code === 'KeyE') document.getElementById('btn-hx-emp')?.click();
        else if (e.code === 'KeyF') document.getElementById('btn-hx-launch')?.click();
      }
    });

    // Unlock Web Audio on first gesture
    const unlockOnce = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    this.applyBodyFlags();
    this.registerServiceWorker();
    this.installFairAgentObserver();

    this.navigate('title');
    this.loop(performance.now());
  }

  private applyBodyFlags(): void {
    document.body.classList.toggle('tv-mode', this.settings.tvMode);
    this.appRoot.dataset.storyCompleted = String(this.save.mainStoryCompleted);
  }

  private onSaveMutated(): void {
    persistSave(this.save);
    this.applyBodyFlags();
    if (this.mode === 'hangar' || this.mode === 'engineering' || this.mode === 'crew') {
      const stats = computeShipStats(this.save.chassisTier, this.save.placedModules, Date.now() < this.save.pippinBuffUntil);
      this.renderer.refreshHangarShip(stats, this.save.equippedHat);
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
      this.hud.clear();
    }

    const stats = computeShipStats(this.save.chassisTier, this.save.placedModules, Date.now() < this.save.pippinBuffUntil);

    if (next === 'title') {
      this.renderer.setViewMode('space');
      this.renderer.setSkyTheme('vesper_core');
      this.audio.setMood('title', 0.3);
    } else if (['hangar', 'engineering', 'foundry', 'crew', 'multiplayer', 'minigame', 'dialogue'].includes(next)) {
      this.renderer.setViewMode('hangar', stats, this.save.equippedHat);
      if (next !== 'minigame') this.audio.setMood('hangar', 0.35);
    }

    this.screens.render(next, this.save, this.settings);
  }

  private launchMission(
    missionId: string,
    opts: { couchCoop?: boolean; pvpMode?: 'bot' | 'local' | 'online' } = {}
  ): void {
    const mission = getMissionById(missionId);
    if (!mission) return;

    const beginCombat = () => {
      this.mode = 'combat';
      this.screens.render('combat', this.save, this.settings);
      const stats = computeShipStats(
        this.save.chassisTier,
        this.save.placedModules,
        Date.now() < this.save.pippinBuffUntil
      );
      this.combat.startMission(mission, stats, this.save.equippedHat, opts);
    };

    if (mission.preDialogueId && !this.save.seenDialogues.includes(mission.preDialogueId) && !opts.pvpMode) {
      this.screens.startDialogue(mission.preDialogueId, this.save, beginCombat);
      this.mode = 'dialogue';
      this.screens.render('dialogue', this.save, this.settings);
    } else {
      beginCombat();
    }
  }

  private handleMissionEnd(summary: CombatSummary): void {
    this.combat.active = false;
    this.hud.clear();

    this.save.scrap += summary.scrapEarned;
    this.save.starGlass += summary.starGlassEarned;
    this.save.cryoCoolant += summary.coolantEarned;
    this.save.totalKills += summary.kills;
    this.save.totalParries += summary.parries;
    this.save.totalCombos += summary.combos;

    const mission = getMissionById(summary.missionId);
    let postDlgId: string | undefined;

    if (summary.victory) {
      if (summary.isPvp) {
        this.save.pvpWins++;
      } else if (summary.isAbyssal) {
        if (summary.waveReached > this.save.abyssalBestWave) {
          this.save.abyssalBestWave = summary.waveReached;
        }
      } else if (mission) {
        const firstTime = !this.save.completedMissions.includes(mission.id);
        if (firstTime) {
          this.save.completedMissions.push(mission.id);
          if (mission.unlocksChassisTier && this.save.chassisTier < mission.unlocksChassisTier) {
            this.save.chassisTier = mission.unlocksChassisTier;
            this.toast(`🚀 Ship Chassis Evolved to Tier ${mission.unlocksChassisTier}!`);
          }
          if (mission.unlocksModules) {
            for (const mid of mission.unlocksModules) {
              if (!this.save.unlockedModules.includes(mid)) this.save.unlockedModules.push(mid);
            }
          }
          if (mission.id === 'm5_cinderwake') {
            this.save.mainStoryCompleted = true;
            this.save.endgameUnlocked = true;
            if (!this.save.unlockedHats.includes('crown')) {
              this.save.unlockedHats.push('crown');
              this.save.equippedHat = 'crown';
            }
            if (!this.save.loreUnlocked.includes('log_lyra_final')) {
              this.save.loreUnlocked.push('log_lyra_final');
            }
          }
          const next = STORY_MISSIONS.find((m) => !this.save.completedMissions.includes(m.id));
          if (next) this.save.currentMissionId = next.id;
          postDlgId = mission.postDialogueId;
        }
      }
    }

    this.onSaveMutated();
    this.screens.setLastSummary(summary);

    const showResultScreen = () => {
      this.navigate(summary.victory ? 'victory' : 'gameover');
    };

    if (postDlgId) {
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
      this.mode = 'pause';
      this.screens.render('pause', this.save, this.settings);
    }
  }

  private resumeCombat(): void {
    this.combat.paused = false;
    this.mode = 'combat';
    this.screens.render('combat', this.save, this.settings);
  }

  private abortMission(): void {
    this.combat.active = false;
    this.combat.paused = false;
    this.hud.clear();
    this.navigate('hangar');
  }

  private petPippin(): void {
    this.save.pippinPetCount++;
    this.save.crewRapport.pippin++;
    this.save.pippinBuffUntil = Date.now() + 10 * 60_000;
    this.audio.playPippinChirp(true);
    this.toast('🐾 *Happy Chirp!* Pippin grants Lucky Capacitor (+8% DMG, +5 Cap Regen for 10m)!');
    this.onSaveMutated();
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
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
    window.setTimeout(() => el.remove(), 3800);
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
        // Ignore in dev or non-secure context
      });
    }
  }

  /**
   * Fair, strictly READ-ONLY observation snapshot for AI Agents (zero cheating, zero mutators).
   * Gives an agent the same perceptual information a human sees on screen.
   */
  private installFairAgentObserver(): void {
    const observe = () => {
      const p1 = this.combat.players[0];
      const stats = computeShipStats(this.save.chassisTier, this.save.placedModules, Date.now() < this.save.pippinBuffUntil);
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
        combat: this.combat.active
          ? {
              missionId: this.combat.mission.id,
              waveIndex: this.combat.waveIndex,
              waveLabel: this.combat.waveLabel,
              paused: this.combat.paused,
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
                x: Math.round(py.x * 10) / 10,
                y: Math.round(py.y * 10) / 10,
                hp: Math.round(py.hp),
              })),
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
