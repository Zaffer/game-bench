import { ABYSSAL_RIFT_MISSION, PVP_ARENA_MISSION, STORY_MISSIONS } from '../content/missions';
import {
  CREW_LOUNGE_CHATTER,
  DIALOGUE_SCENES,
  FOUNDRY_RECIPES,
  LORE_ENTRIES,
  PIPPIN_HATS,
  SPEAKERS,
  type DialogueScene,
} from '../content/story';
import { AudioEngine } from '../engine/audio';
import { InputManager } from '../engine/input';
import { WebRTCNetManager, type NetMode } from '../engine/net';
import type { CombatSummary } from '../game/combat';
import { HelixBreachGame, type HelixResult } from '../game/helixBreach';
import {
  autoOptimizeLoadout,
  computeShipStats,
  getGridSizeForTier,
  getPlacedCount,
  isCellActiveInChassis,
  MODULE_CATALOG,
} from '../state/modules';
import { clearOwnSave, getSaveSizeBytes } from '../state/save';
import type { GameSettings, GraphicsQuality, PippinHatId, PlacedModule, SaveData, ScreenMode } from '../types';
import { getSpeakerPortraitSvg } from './portraits';

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatStoryText(raw: string): string {
  return escapeHtml(raw).replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

export interface UIActions {
  onPlayStory: (
    missionId: string,
    opts?: { couchCoop?: boolean; pvpMode?: 'bot' | 'local' | 'online'; p2BuildPreset?: SaveData['p2BuildPreset'] }
  ) => void;
  onNavigate: (mode: ScreenMode) => void;
  onSaveChanged: () => void;
  onSettingsChanged: () => void;
  onResumeCombat: () => void;
  onAbortMission: () => void;
  onToast: (msg: string) => void;
  onPetPippin: () => void;
  onWeldEffect: () => void;
  onToggleFullscreen: () => void;
  onResetSave: () => void;
  onExitToSiteRoot: () => void;
  onStartFreshIntro: () => void;
}

export class ScreenController {
  private root: HTMLElement;
  private audio: AudioEngine;
  private input: InputManager;
  private net: WebRTCNetManager;
  private actions: UIActions;

  public mode: ScreenMode = 'title';
  private focusIndex = 0;
  private currentSettings: GameSettings | null = null;
  private confirmingNewSave = false;

  private selectedModuleId: string = 'reactor_scrap';
  private engUndoStack: PlacedModule[][] = [];

  private activeScene: DialogueScene | null = null;
  private dialogueLineIdx = 0;
  private pendingChoiceReply: { speaker: keyof typeof SPEAKERS; text: string } | null = null;
  private onDialogueDone: (() => void) | null = null;
  private typewriterTimer: number | null = null;
  private typewriterDone = true;
  private typewriterFullHtml = '';

  private selectedCrew: 'sera' | 'orin' | 'maren' | 'pippin' = 'sera';
  public helixGame: HelixBreachGame | null = null;
  private helixLastResult: HelixResult | null = null;
  private helixTierToPlay = 1;
  private lastSummary: CombatSummary | null = null;
  private lastUnlocks: string[] = [];
  private foundryInterval: number | null = null;

  constructor(
    root: HTMLElement,
    audio: AudioEngine,
    input: InputManager,
    net: WebRTCNetManager,
    actions: UIActions
  ) {
    this.root = root;
    this.audio = audio;
    this.input = input;
    this.net = net;
    this.actions = actions;
  }

  public stopTimers(): void {
    if (this.foundryInterval !== null) {
      clearInterval(this.foundryInterval);
      this.foundryInterval = null;
    }
    if (this.typewriterTimer !== null) {
      clearInterval(this.typewriterTimer);
      this.typewriterTimer = null;
    }
    if (this.helixGame) {
      this.helixGame.stop();
      this.helixGame = null;
    }
  }

  public startDialogue(sceneId: string, save: SaveData, onDone: () => void): void {
    const sc = DIALOGUE_SCENES[sceneId];
    if (!sc) {
      onDone();
      return;
    }
    this.activeScene = sc;
    this.dialogueLineIdx = 0;
    this.pendingChoiceReply = null;
    this.onDialogueDone = onDone;
    if (!save.seenDialogues.includes(sceneId)) {
      save.seenDialogues.push(sceneId);
      this.actions.onSaveChanged();
    }
    this.mode = 'dialogue';
  }

  public setLastSummary(summary: CombatSummary, unlocks: string[] = []): void {
    this.lastSummary = summary;
    this.lastUnlocks = unlocks;
  }

  public handleGamepadNav(
    action: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'cancel' | 'pause',
    _save: SaveData,
    _settings: GameSettings
  ): void {
    if (this.mode === 'combat') return;

    if (this.mode === 'minigame' && this.helixGame && (this.helixGame.active || this.helixGame.previewOnly)) {
      if (action === 'confirm') this.helixGame.handleKeyOrNav('rotate');
      else if (action === 'cancel') this.helixGame.handleKeyOrNav('emp');
      else if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.helixGame.handleKeyOrNav(action);
      }
      return;
    }

    if (action === 'cancel' && !['title', 'hangar', 'dialogue'].includes(this.mode)) {
      this.audio.playUiClick(420);
      if (this.mode === 'pause') this.actions.onResumeCombat();
      else this.actions.onNavigate('hangar');
      return;
    }

    const buttons = Array.from(this.root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    if (buttons.length === 0) return;

    if (action === 'confirm') {
      const target = buttons[this.focusIndex % buttons.length];
      target?.click();
      return;
    }

    if (action === 'down' || action === 'right') {
      this.focusIndex = (this.focusIndex + 1) % buttons.length;
      this.audio.playUiHover();
    } else if (action === 'up' || action === 'left') {
      this.focusIndex = (this.focusIndex + buttons.length - 1) % buttons.length;
      this.audio.playUiHover();
    }

    buttons.forEach((b, i) => {
      b.classList.toggle('gp-focus', i === this.focusIndex);
      if (i === this.focusIndex) b.scrollIntoView({ block: 'nearest' });
    });
  }

  public render(mode: ScreenMode, save: SaveData, settings: GameSettings): void {
    this.mode = mode;
    this.currentSettings = settings;
    this.stopTimers();
    this.focusIndex = 0;

    if (mode === 'combat') {
      this.root.innerHTML = '';
      return;
    }

    const pippinBuff = Date.now() < save.pippinBuffUntil;
    const stats = computeShipStats(save.chassisTier, save.placedModules, pippinBuff, save.crewRapport.maren);

    if (mode === 'title') this.renderTitle(save, settings);
    else if (mode === 'hangar') this.renderHangar(save, stats, pippinBuff);
    else if (mode === 'dialogue') this.renderDialogue(save);
    else if (mode === 'engineering') this.renderEngineering(save, stats);
    else if (mode === 'foundry') this.renderFoundry(save);
    else if (mode === 'crew') this.renderCrew(save);
    else if (mode === 'minigame') this.renderMinigame(save);
    else if (mode === 'multiplayer') this.renderMultiplayer(save, stats);
    else if (mode === 'pause') this.renderPause(save, settings);
    else if (mode === 'victory' || mode === 'gameover') this.renderPostMission(save);

    if (settings.tvMode || this.input.getConnectedGamepads().length > 0) {
      const firstBtn = this.root.querySelector<HTMLButtonElement>('button:not(:disabled)');
      if (firstBtn) firstBtn.classList.add('gp-focus');
    }
  }

  private getSettings(): GameSettings {
    return (
      this.currentSettings ?? {
        graphics: 'high',
        masterVolume: 0.78,
        musicVolume: 0.52,
        sfxVolume: 0.88,
        muted: false,
        screenShake: 0.85,
        aimAssist: false,
        autoFireTouch: true,
        rumble: true,
        deadzone: 0.14,
        tvMode: false,
        showFps: false,
        invertY: false,
      }
    );
  }

  private countSpareModules(save: SaveData): number {
    let spare = 0;
    for (const [mid, owned] of Object.entries(save.moduleInventory)) {
      const placed = getPlacedCount(save.placedModules, mid);
      if (owned > placed) spare += owned - placed;
    }
    return spare;
  }

  private renderTitle(save: SaveData, settings: GameSettings): void {
    const hasProgress = save.completedMissions.length > 0 || save.seenDialogues.length > 0;
    const pads = this.input.getConnectedGamepads();
    this.root.innerHTML = `
      <div class="title-overlay title-hero">
        <div class="title-kicker">CHAPTER ONE // THE CALDERA RUN</div>
        <h1 class="title-logo">CINDERWAKE</h1>
        <p class="title-tagline">
          Salvage a burning orbital ring, outsmart a syndicate that owns your breath, and rewire a dying tug into a god-killer.
        </p>

        <div class="title-actions title-grid-2x2">
          <button class="primary" id="btn-start" data-testid="btn-start">
            ${hasProgress ? 'CONTINUE CAMPAIGN' : 'LAUNCH CHAPTER 1'}
          </button>
          <button class="cyan" id="btn-title-mp" data-testid="btn-title-multiplayer">
            CO-OP / PVP ARENA
          </button>
          <button id="btn-title-fs" data-testid="btn-fullscreen">
            ⛶ FULLSCREEN
          </button>
          <button class="danger" id="btn-exit-root" data-testid="btn-exit">
            EXIT TO PORTAL
          </button>
        </div>

        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <label style="font-size:12px;color:var(--text-dim);display:flex;align-items:center;gap:6px;">
            Graphics:
            <select id="title-gfx" data-testid="select-graphics">
              ${(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[])
                .map((q) => `<option value="${q}" ${settings.graphics === q ? 'selected' : ''}>${q.toUpperCase()}</option>`)
                .join('')}
            </select>
          </label>
          <button class="small" id="btn-title-mute" data-testid="btn-mute">
            ${settings.muted ? '🔇 MUTED' : '🔊 AUDIO ON'}
          </button>
          <button class="small" id="btn-title-tv" data-testid="btn-tv-mode">
            Large TV Mode: ${settings.tvMode ? 'ON' : 'OFF'}
          </button>
          ${hasProgress ? `<button class="small danger" id="btn-new-save" data-testid="btn-reset-save">NEW SAVE</button>` : ''}
        </div>

        ${
          this.confirmingNewSave
            ? `<div class="inline-confirm" data-testid="confirm-reset-box">
                <span style="font-size:13px;color:#ffd0d9;">Erase your Cinderwake save and restart in the Cinder-0 rustbucket?</span>
                <div style="display:flex;gap:8px;">
                  <button class="small danger" id="btn-confirm-reset-yes">YES, ERASE SAVE</button>
                  <button class="small" id="btn-confirm-reset-no">CANCEL</button>
                </div>
              </div>`
            : ''
        }

        <div class="title-footer" style="margin-top:14px;">
          <span>Controllers: ${pads.length > 0 ? `${pads.length} Connected (Twin-Stick Ready)` : 'KB+M / Touch / Plug-in Gamepad'}</span>
          <span>Story: ${save.mainStoryCompleted ? 'CHAPTER 1 COMPLETE · ENDGAME UNLOCKED' : `${save.completedMissions.length}/5 Missions`}</span>
        </div>
      </div>
    `;

    document.getElementById('btn-start')!.onclick = () => {
      this.confirmingNewSave = false;
      this.audio.unlock();
      this.audio.playUiClick(760);
      if (!save.seenDialogues.includes('intro_m1') && save.completedMissions.length === 0) {
        this.actions.onStartFreshIntro();
      } else {
        this.actions.onNavigate('hangar');
      }
    };
    document.getElementById('btn-title-mp')!.onclick = () => {
      this.confirmingNewSave = false;
      this.audio.unlock();
      this.audio.playUiClick(680);
      this.actions.onNavigate('multiplayer');
    };
    document.getElementById('btn-title-fs')!.onclick = () => {
      this.audio.unlock();
      this.actions.onToggleFullscreen();
    };
    document.getElementById('btn-exit-root')!.onclick = () => this.actions.onExitToSiteRoot();
    (document.getElementById('title-gfx') as HTMLSelectElement).onchange = (e) => {
      settings.graphics = (e.target as HTMLSelectElement).value as GraphicsQuality;
      this.actions.onSettingsChanged();
    };
    document.getElementById('btn-title-mute')!.onclick = () => {
      settings.muted = !settings.muted;
      this.actions.onSettingsChanged();
      this.render('title', save, settings);
    };
    document.getElementById('btn-title-tv')!.onclick = () => {
      settings.tvMode = !settings.tvMode;
      this.actions.onSettingsChanged();
      this.render('title', save, settings);
    };
    const resetBtn = document.getElementById('btn-new-save');
    if (resetBtn) {
      resetBtn.onclick = () => {
        this.confirmingNewSave = !this.confirmingNewSave;
        this.audio.playUiClick(440);
        this.render('title', save, settings);
      };
    }
    const yesBtn = document.getElementById('btn-confirm-reset-yes');
    if (yesBtn) {
      yesBtn.onclick = () => {
        this.confirmingNewSave = false;
        this.actions.onResetSave();
      };
    }
    const noBtn = document.getElementById('btn-confirm-reset-no');
    if (noBtn) {
      noBtn.onclick = () => {
        this.confirmingNewSave = false;
        this.render('title', save, settings);
      };
    }
  }

  private renderHangar(save: SaveData, stats: ReturnType<typeof computeShipStats>, pippinBuff: boolean): void {
    const nextMission = STORY_MISSIONS.find((m) => !save.completedMissions.includes(m.id)) ?? ABYSSAL_RIFT_MISSION;
    const shipNames = { 1: 'CINDER-0 // RUST TUG', 2: 'CINDER-II // INTERCEPTOR', 3: 'SOLARIS SOVEREIGN // GODSHIP' };
    const readyJobs = save.foundryJobs.filter((j) => !j.claimed && Date.now() >= j.startedAt + j.durationMs).length;
    const activeJobs = save.foundryJobs.filter((j) => !j.claimed).length;
    const spareMods = this.countSpareModules(save);

    this.root.innerHTML = `
      <div class="hangar-shell">
        <div class="hangar-topbar">
          <div class="hangar-brand">
            <strong style="font-size:18px;letter-spacing:0.12em;">THE BRIMSTONE LADY</strong>
            <span class="hangar-ship-badge">${shipNames[save.chassisTier]}</span>
            <span class="badge">RATING ${stats.powerRating}</span>
            ${save.mainStoryCompleted ? `<span class="badge mint" data-testid="badge-story-complete">★ STORY COMPLETE · ENDGAME LIVE</span>` : ''}
          </div>
          <div class="resource-strip">
            <span class="res-pill" style="color:#ffd166">SCRAP: ${save.scrap}</span>
            <span class="res-pill" style="color:#3be8ff">STAR-GLASS: ${save.starGlass}</span>
            <span class="res-pill" style="color:#52ffd8">COOLANT: ${save.cryoCoolant}</span>
            <button class="small" id="btn-hangar-mute" title="Toggle Audio">${this.getSettings().muted ? '🔇' : '🔊'}</button>
            <button class="small" id="btn-hangar-settings" data-testid="btn-settings">SETTINGS</button>
            <button class="small danger" id="btn-hangar-exit" data-testid="btn-exit">EXIT TO PORTAL</button>
          </div>
        </div>

        <div class="hangar-middle">
          <div class="hangar-side-card">
            <div style="font-family:var(--font-mono);font-size:11px;color:var(--accent-amber);letter-spacing:0.14em;">
              NEXT CONTRACT // ${nextMission.sectorName}
            </div>
            <h3 style="margin:6px 0 4px;">${nextMission.title}</h3>
            <p style="margin:0 0 12px;font-size:13px;color:var(--text-dim);line-height:1.45;">
              ${nextMission.tagline}
            </p>
            <div style="display:flex;justify-content:space-between;font-size:12px;font-family:var(--font-mono);margin-bottom:10px;">
              <span>Rec. Rating: ${nextMission.recommendedRating}</span>
              <span style="color:${stats.powerRating >= nextMission.recommendedRating ? '#34f5a4' : '#ff9e3d'}">
                Yours: ${stats.powerRating}
              </span>
            </div>
            <button class="primary" style="width:100%" id="btn-quick-launch" data-testid="btn-launch-next">
              ▶ LAUNCH: ${nextMission.title.toUpperCase()}
            </button>
          </div>

          <div class="hangar-side-card" style="text-align:right;">
            <div style="font-family:var(--font-mono);font-size:11px;color:#ffd166;letter-spacing:0.12em;">
              MASCOT // PIPPIN (${PIPPIN_HATS[save.equippedHat].name})
            </div>
            <p style="margin:6px 0 10px;font-size:13px;color:var(--text-dim);">
              ${
                pippinBuff
                  ? 'Pippin is purring! (+8% DMG, +5 Cap Regen active!)'
                  : 'Drag to orbit Bay 04 or click Pippin for a Lucky Capacitor buff!'
              }
            </p>
            <button class="cyan small" id="btn-pet-pippin" data-testid="btn-pet-pippin">
              ♥ PET PIPPIN (${save.pippinPetCount})
            </button>
          </div>
        </div>

        <div class="hangar-dock-nav">
          <button class="dock-btn primary" id="nav-missions" data-testid="nav-missions">
            <span>LAUNCH BAY</span>
            <span class="sub">${save.completedMissions.length}/5 Story · Abyssal · PvP</span>
          </button>
          <button class="dock-btn" id="nav-eng" data-testid="nav-engineering">
            <span>ENGINEERING GRID ${spareMods > 0 ? `<span class="dock-badge">${spareMods} SPARE</span>` : ''}</span>
            <span class="sub">${stats.synergyCount} Synergies · ${stats.powerConsumed}/${stats.powerGenerated}W</span>
          </button>
          <button class="dock-btn" id="nav-foundry" data-testid="nav-foundry">
            <span>ALLOY FOUNDRY ${readyJobs > 0 ? `<span class="dock-badge">★${readyJobs} READY</span>` : ''}</span>
            <span class="sub">${activeJobs > 0 ? `${activeJobs} Real-Time ${activeJobs === 1 ? 'Job' : 'Jobs'}` : 'Exclusive Crafts & Probes'}</span>
          </button>
          <button class="dock-btn" id="nav-helix" data-testid="nav-minigame">
            <span>HELIX BREACH</span>
            <span class="sub">Minigame · Best Tier ${save.helixBestTier}/12</span>
          </button>
          <button class="dock-btn" id="nav-crew" data-testid="nav-crew">
            <span>CREW & PIPPIN</span>
            <span class="sub">Sera · Orin · Maren · Hats</span>
          </button>
          <button class="dock-btn" id="nav-mp" data-testid="nav-multiplayer">
            <span>CO-OP & PVP DUEL</span>
            <span class="sub">${this.net.isConnected ? `Room ${this.net.roomCode}` : this.input.couchCoopEnabled ? 'Couch Co-op ON' : 'Couch + WebRTC'}</span>
          </button>
        </div>
      </div>
    `;

    document.getElementById('btn-quick-launch')!.onclick = () => {
      this.audio.playUiClick(820);
      this.actions.onPlayStory(nextMission.id);
    };
    document.getElementById('btn-pet-pippin')!.onclick = () => {
      this.actions.onPetPippin();
      this.render('hangar', save, this.getSettings());
    };
    document.getElementById('nav-missions')!.onclick = () => this.actions.onNavigate('multiplayer');
    document.getElementById('nav-eng')!.onclick = () => this.actions.onNavigate('engineering');
    document.getElementById('nav-foundry')!.onclick = () => this.actions.onNavigate('foundry');
    document.getElementById('nav-helix')!.onclick = () => this.actions.onNavigate('minigame');
    document.getElementById('nav-crew')!.onclick = () => this.actions.onNavigate('crew');
    document.getElementById('nav-mp')!.onclick = () => this.actions.onNavigate('multiplayer');
    document.getElementById('btn-hangar-mute')!.onclick = () => {
      const s = this.getSettings();
      s.muted = !s.muted;
      this.actions.onSettingsChanged();
      if (!s.muted) this.audio.playUiClick(780);
      this.render('hangar', save, s);
    };
    document.getElementById('btn-hangar-settings')!.onclick = () => this.actions.onNavigate('pause');
    document.getElementById('btn-hangar-exit')!.onclick = () => this.actions.onExitToSiteRoot();
  }

  private renderDialogue(save: SaveData): void {
    const sc = this.activeScene;
    if (!sc) return;

    if (this.typewriterTimer !== null) {
      clearInterval(this.typewriterTimer);
      this.typewriterTimer = null;
    }

    const line = sc.lines[this.dialogueLineIdx];
    const speakerId = this.pendingChoiceReply ? this.pendingChoiceReply.speaker : line.speaker;

    // Resolve story-flag callback variants cleanly!
    let rawText = this.pendingChoiceReply ? this.pendingChoiceReply.text : line.text;
    if (!this.pendingChoiceReply && line.flagOverrides) {
      for (const ov of line.flagOverrides) {
        if (save.storyFlags?.[ov.flag] === ov.value) {
          rawText = ov.text;
          break;
        }
      }
    }

    const sp = SPEAKERS[speakerId];
    const showChoices = !this.pendingChoiceReply && Boolean(line.choices && line.choices.length > 0);
    const formattedFull = formatStoryText(rawText);
    this.typewriterFullHtml = formattedFull;
    this.typewriterDone = false;

    this.root.innerHTML = `
      <div class="dialogue-box" style="border-color:${sp.accent}" data-testid="dialogue-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim);letter-spacing:0.14em;">${sc.title}</span>
          <button class="small" id="btn-dlg-skip" data-testid="btn-dialogue-skip">SKIP ⏭</button>
        </div>
        <div class="dialogue-top">
          <div class="dialogue-avatar" style="background:${sp.portraitBg};border-color:${sp.accent};width:82px;height:82px;">
            ${getSpeakerPortraitSvg(speakerId)}
          </div>
          <div style="flex:1;">
            <div style="font-weight:800;font-size:16px;color:${sp.accent}">${sp.name}</div>
            <div style="font-size:11px;color:var(--text-dim);">${sp.role}</div>
            <div class="dialogue-text" id="dlg-text-el"></div>
            ${!this.pendingChoiceReply && line.tipBadge ? `<div class="dlg-tip-badge">${escapeHtml(line.tipBadge)}</div>` : ''}
          </div>
        </div>
        ${
          showChoices
            ? `<div class="dialogue-choices" style="margin-top:12px;">
                ${line.choices!
                  .map(
                    (c, idx) =>
                      `<button class="dlg-choice-btn" data-idx="${idx}" data-testid="dialogue-choice-${idx}">${escapeHtml(c.text)}</button>`
                  )
                  .join('')}
              </div>`
            : `<div style="display:flex;justify-content:flex-end;margin-top:12px;">
                <button class="primary" id="btn-dlg-next" data-testid="btn-dialogue-next">
                  ${this.dialogueLineIdx + 1 >= sc.lines.length ? 'CONTINUE ▶' : 'NEXT ▶'}
                </button>
              </div>`
        }
      </div>
    `;

    // Typewriter reveal with expressive per-speaker voice blips!
    const textEl = document.getElementById('dlg-text-el')!;
    let charIdx = 0;
    const finishTypewriter = () => {
      if (this.typewriterTimer !== null) {
        clearInterval(this.typewriterTimer);
        this.typewriterTimer = null;
      }
      textEl.innerHTML = this.typewriterFullHtml;
      this.typewriterDone = true;
    };

    // Fast readable cadence (~55 chars/sec) with live speaker-colored blinking caret!
    this.typewriterTimer = window.setInterval(() => {
      charIdx = Math.min(rawText.length, charIdx + 3);
      textEl.innerHTML = `${formatStoryText(rawText.slice(0, charIdx))}<span class="tw-caret" style="color:${sp.accent}">▌</span>`;
      if (charIdx % 6 === 0 && rawText[charIdx - 1] && rawText[charIdx - 1] !== ' ') {
        this.audio.playVoiceBlip(speakerId);
      }
      if (charIdx >= rawText.length) {
        finishTypewriter();
      }
    }, 22);

    document.getElementById('btn-dlg-skip')!.onclick = () => {
      finishTypewriter();
      this.audio.playUiClick(640);
      const cb = this.onDialogueDone;
      this.activeScene = null;
      this.onDialogueDone = null;
      cb?.();
    };

    const advance = () => {
      if (!this.typewriterDone) {
        finishTypewriter();
        return;
      }
      this.audio.playUiClick(680);
      this.pendingChoiceReply = null;
      this.dialogueLineIdx++;
      if (this.dialogueLineIdx >= sc.lines.length) {
        const cb = this.onDialogueDone;
        this.activeScene = null;
        this.onDialogueDone = null;
        cb?.();
      } else {
        this.renderDialogue(save);
      }
    };

    const nextBtn = document.getElementById('btn-dlg-next');
    if (nextBtn) nextBtn.onclick = advance;

    this.root.querySelectorAll<HTMLButtonElement>('.dlg-choice-btn').forEach((btn) => {
      btn.onclick = () => {
        finishTypewriter();
        const idx = Number(btn.dataset.idx);
        const choice = line.choices![idx];
        if (choice.rapport) {
          for (const [k, v] of Object.entries(choice.rapport)) {
            save.crewRapport[k as keyof SaveData['crewRapport']] += v ?? 0;
          }
        }
        if (choice.bonusScrap) save.scrap += choice.bonusScrap;
        if (choice.setFlag) {
          save.storyFlags[choice.setFlag.key] = choice.setFlag.value;
        }
        this.actions.onSaveChanged();
        this.audio.playPippinChirp(true);
        this.pendingChoiceReply = { speaker: choice.replySpeaker, text: choice.replyText };
        this.renderDialogue(save);
      };
    });
  }

  private renderEngineering(save: SaveData, stats: ReturnType<typeof computeShipStats>): void {
    const gridSize = getGridSizeForTier(save.chassisTier);
    const byCell = new Map<string, { instanceId: string; moduleId: string }>();
    for (const p of save.placedModules) byCell.set(`${p.gx},${p.gy}`, p);

    if ((save.moduleInventory[this.selectedModuleId] ?? 0) <= 0) {
      this.selectedModuleId = Object.keys(save.moduleInventory).find((k) => save.moduleInventory[k] > 0) ?? 'reactor_scrap';
    }
    const selDef = MODULE_CATALOG[this.selectedModuleId];
    const seraDiscount = save.crewRapport.sera >= 3 ? 0.85 : 1.0;

    let cellsHtml = '';
    for (let gy = 0; gy < gridSize; gy++) {
      for (let gx = 0; gx < gridSize; gx++) {
        const active = isCellActiveInChassis(gx, gy, gridSize);
        const placed = byCell.get(`${gx},${gy}`);
        const def = placed ? MODULE_CATALOG[placed.moduleId] : null;
        cellsHtml += `
          <button
            class="eng-cell ${!active ? 'inactive' : ''} ${def ? 'filled' : ''}"
            data-gx="${gx}"
            data-gy="${gy}"
            data-testid="eng-cell-${gx}-${gy}"
            style="${def ? `border-color:${def.color};background:linear-gradient(145deg, ${def.color}28, rgba(10,16,30,0.92))` : ''}"
            title="${def ? `${def.name} (Click to remove/replace)` : `Install ${selDef?.name ?? ''}`}"
          >
            ${
              def
                ? `<span class="cell-icon">${def.icon}</span><span class="cell-name" style="color:${def.color}">${def.shortName}</span>`
                : active
                  ? `<span style="opacity:0.38;font-size:16px;">+</span>`
                  : ''
            }
          </button>
        `;
      }
    }

    const allModules = Object.values(MODULE_CATALOG).sort((a, b) => a.tier - b.tier);

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <div>
            <h2>ENGINEERING BAY // ${gridSize}×${gridSize} CHASSIS (TIER ${save.chassisTier})</h2>
            <div style="font-size:12px;color:var(--text-dim);">
              Finite module stock & real adjacency synergies! ${seraDiscount < 1 ? '<span style="color:#34f5a4">★ Sera Lv.3 Discount (-15%) Active!</span>' : ''}
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="res-pill" style="color:#ffd166">SCRAP ${save.scrap}</span>
            <button class="small" id="btn-eng-undo" ${this.engUndoStack.length === 0 ? 'disabled' : ''}>↶ UNDO</button>
            <button class="cyan small" id="btn-eng-back" data-testid="btn-back-hangar">← HANGAR</button>
          </div>
        </div>

        <div class="modal-body">
          <div class="eng-layout">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:13px;">CHASSIS GRID (Hover for stat delta)</strong>
                <span class="badge mint">${stats.synergyCount} SYNERGY LINKS</span>
              </div>
              <div class="eng-grid-wrap">
                <div class="eng-grid" style="grid-template-columns: repeat(${gridSize}, 1fr);">
                  ${cellsHtml}
                </div>
                <svg class="eng-synergy-svg" viewBox="0 0 ${gridSize * 100} ${gridSize * 100}" preserveAspectRatio="none">
                  ${stats.synergyLinks
                    .map((l) => {
                      const x1 = l.ax * 100 + 50;
                      const y1 = l.ay * 100 + 50;
                      const x2 = l.bx * 100 + 50;
                      const y2 = l.by * 100 + 50;
                      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${l.color}" stroke-width="8" stroke-linecap="round" stroke-opacity="0.72" />
                              <circle cx="${(x1 + x2) / 2}" cy="${(y1 + y2) / 2}" r="6" fill="${l.color}" />`;
                    })
                    .join('')}
                </svg>
              </div>

              <div class="eng-hover-preview" id="eng-hover-preview">
                Hover any grid cell to preview Rating, Power, Hull & Synergy changes for <strong>${selDef?.shortName ?? 'module'}</strong>.
              </div>

              <div class="auto-preset-bar">
                <button class="small primary" id="auto-bal" data-testid="btn-auto-balanced">Balanced</button>
                <button class="small" id="auto-brawl">Brawler</button>
                <button class="small" id="auto-combo">Combo</button>
                <button class="small" id="auto-sniper">Precision</button>
              </div>

              ${
                stats.warnings.length > 0
                  ? `<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(255,56,92,0.16);border:1px solid #ff385c;font-size:12px;color:#ff9fb0;">
                      ${stats.warnings.join('<br/>')}
                    </div>`
                  : ''
              }
            </div>

            <div>
              <strong style="font-size:13px;display:block;margin-bottom:8px;">INVENTORY & BLUEPRINTS (Finite Stock)</strong>
              <div class="module-list">
                ${allModules
                  .map((m) => {
                    const owned = save.moduleInventory[m.id] ?? 0;
                    const placed = getPlacedCount(save.placedModules, m.id);
                    const spare = owned - placed;
                    const maxCopies = m.maxCopies ?? 2;
                    const isSel = m.id === this.selectedModuleId;
                    const cost = Math.round((m.unlockCost ?? 120) * (1 + owned * 0.45) * seraDiscount);
                    return `
                      <div class="mod-card ${isSel ? 'active' : ''}" data-mod="${m.id}" data-testid="mod-${m.id}">
                        <div style="flex:1;min-width:0;">
                          <div style="font-weight:800;font-size:13px;color:${m.color};line-height:1.25;">
                            ${m.icon} ${m.name}
                          </div>
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px;">
                            <span class="mod-stock-pill">T${m.tier} · ${spare}/${owned} (Max ${maxCopies})</span>
                            <span style="font-size:10.5px;font-family:var(--font-mono);color:#c2d4f0;">PWR ${m.powerDelta >= 0 ? `+${m.powerDelta}` : m.powerDelta}W · MASS ${m.mass}t</span>
                          </div>
                          <div style="font-size:11px;color:var(--text-dim);margin-top:4px;">${m.description}</div>
                          <div style="font-size:11px;color:#52ffd8;margin-top:2px;">${m.synergyText}</div>
                        </div>
                        <div style="display:flex;flex-direction:column;gap:5px;align-items:flex-end;flex-shrink:0;">
                          ${
                            owned > 0
                              ? `<button class="small ${isSel ? 'primary' : ''}" data-select="${m.id}">${isSel ? 'SELECTED' : spare > 0 ? 'SELECT' : 'INSTALLED'}</button>`
                              : ''
                          }
                          ${
                            m.foundryOnly
                              ? owned === 0
                                ? `<button class="small cyan" data-goto-foundry="1">FOUNDRY →</button>`
                                : ''
                              : owned < maxCopies
                                ? `<button class="small cyan" data-buy="${m.id}" ${save.scrap < cost ? 'disabled' : ''}>${owned > 0 ? '+1 COPY' : 'BUY'} ⚙${cost}</button>`
                                : ''
                          }
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>

            <div>
              <strong style="font-size:13px;display:block;margin-bottom:8px;">LIVE TELEMETRY & SYNERGIES</strong>
              <div class="stat-grid">
                <div class="stat-box"><span>POWER RATING</span><strong style="color:#ffd166">${stats.powerRating}</strong></div>
                <div class="stat-box"><span>REACTOR BUS</span><strong style="color:${stats.powerGenerated >= stats.powerConsumed ? '#34f5a4' : '#ff385c'}">${stats.powerConsumed}/${stats.powerGenerated}W (${stats.powerGenerated - stats.powerConsumed >= 0 ? `+${stats.powerGenerated - stats.powerConsumed}` : stats.powerGenerated - stats.powerConsumed}W)</strong></div>
                <div class="stat-box"><span>HULL / SHIELD</span><strong>${stats.maxHull} / ${stats.maxShield}</strong></div>
                <div class="stat-box"><span>THRUST SPEED</span><strong>${stats.maxSpeed} m/s</strong></div>
                <div class="stat-box"><span>DMG × ROF</span><strong>${stats.damageMult}x × ${stats.fireRateMult}x</strong></div>
                <div class="stat-box"><span>HEAT GEN / COOL</span><strong>${Math.round(stats.heatGenMult * 100)}% · ${stats.coolingRate}/s</strong></div>
                <div class="stat-box"><span>PRIMARY</span><strong style="font-size:11px">${stats.primaryWeapon.replace(/_/g, ' ').toUpperCase()}</strong></div>
                <div class="stat-box"><span>TACTICAL</span><strong style="font-size:11px;color:${stats.hasMountedSecondary ? 'var(--text-main)' : '#ff9e3d'}">${stats.hasMountedSecondary ? stats.secondaryWeapon.replace(/_/g, ' ').toUpperCase() : 'EMP POD (BUILTIN)'}</strong></div>
              </div>

              <div style="margin-top:12px;">
                <strong style="font-size:12px;color:var(--text-dim);">ACTIVE ADJACENCY LINKS (${stats.synergyLinks.length})</strong>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
                  ${
                    stats.synergyLinks.length === 0
                      ? '<span style="font-size:12px;color:var(--text-dim);">Place modules side-by-side to form links!</span>'
                      : stats.synergyLinks
                          .map((l) => `<span class="badge" style="color:${l.color};border:1px solid ${l.color}55">${l.label}</span>`)
                          .join('')
                  }
                </div>
              </div>

              ${
                save.chassisTier < 3
                  ? `<div class="card" style="margin-top:14px;">
                      <strong style="font-size:12px;color:var(--accent-amber);">CHASSIS UPGRADE</strong>
                      <div style="font-size:12px;color:var(--text-dim);">
                        ${
                          save.chassisTier === 1
                            ? 'Complete Mission 2 (or spend Scrap) to upgrade to Mk-II 5×5 Interceptor!'
                            : 'Complete Mission 3 (or spend Scrap) to ascend to Mk-III 6×6 Solaris Sovereign!'
                        }
                      </div>
                      <button class="small primary" id="btn-upgrade-chassis" ${
                        save.scrap < Math.round((save.chassisTier === 1 ? 340 : 680) * seraDiscount) ? 'disabled' : ''
                      }>
                        UPGRADE CHASSIS (${Math.round((save.chassisTier === 1 ? 340 : 680) * seraDiscount)} SCRAP)
                      </button>
                    </div>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    `;

    const pushUndo = () => {
      this.engUndoStack.push(save.placedModules.map((p) => ({ ...p })));
      if (this.engUndoStack.length > 20) this.engUndoStack.shift();
    };

    document.getElementById('btn-eng-back')!.onclick = () => this.actions.onNavigate('hangar');
    document.getElementById('btn-eng-undo')!.onclick = () => {
      const prev = this.engUndoStack.pop();
      if (!prev) return;
      save.placedModules = prev;
      this.audio.playUiClick(500);
      this.actions.onSaveChanged();
      this.render('engineering', save, this.getSettings());
    };

    const previewEl = document.getElementById('eng-hover-preview')!;
    const pippinBuff = Date.now() < save.pippinBuffUntil;
    const fmtDelta = (d: number, unit = '') =>
      d === 0 ? '' : `<span style="color:${d > 0 ? '#34f5a4' : '#ff4d6d'}">${d > 0 ? '+' : ''}${d}${unit}</span>`;

    this.root.querySelectorAll<HTMLButtonElement>('.eng-cell').forEach((cell) => {
      cell.onmouseenter = () => {
        const gx = Number(cell.dataset.gx);
        const gy = Number(cell.dataset.gy);
        const clone = save.placedModules.map((p) => ({ ...p }));
        const idx = clone.findIndex((p) => p.gx === gx && p.gy === gy);
        const owned = save.moduleInventory[this.selectedModuleId] ?? 0;
        const placed = getPlacedCount(save.placedModules, this.selectedModuleId);
        const spare = owned - placed;

        let actionLabel = '';
        if (idx >= 0 && clone[idx].moduleId === this.selectedModuleId) {
          actionLabel = `REMOVE ${MODULE_CATALOG[clone[idx].moduleId]?.shortName}`;
          clone.splice(idx, 1);
        } else {
          if (spare <= 0) {
            previewEl.innerHTML = `<strong style="color:#ff9e3d">NO SPARE ${selDef?.shortName?.toUpperCase()} IN STOCK (${placed}/${owned} INSTALLED)</strong> — Buy +1 Copy or click an installed copy to move it.`;
            return;
          }
          if (idx >= 0) {
            actionLabel = `SWAP → ${selDef?.shortName}`;
            clone[idx].moduleId = this.selectedModuleId;
          } else {
            actionLabel = `INSTALL ${selDef?.shortName}`;
            clone.push({ instanceId: 'preview', moduleId: this.selectedModuleId, gx, gy });
          }
        }
        const proj = computeShipStats(save.chassisTier, clone, pippinBuff, save.crewRapport.maren);
        const dRat = proj.powerRating - stats.powerRating;
        const dHull = proj.maxHull - stats.maxHull;
        const dSh = proj.maxShield - stats.maxShield;
        const dSyn = proj.synergyCount - stats.synergyCount;
        const dSpd = Math.round((proj.maxSpeed - stats.maxSpeed) * 10) / 10;
        previewEl.innerHTML = `<strong style="color:#a8eeff">${actionLabel}</strong> · Rating ${fmtDelta(dRat) || '0'} · Syn ${fmtDelta(dSyn) || '0'} · Hull ${fmtDelta(dHull) || '0'} · Shield ${fmtDelta(dSh) || '0'} · Spd ${fmtDelta(dSpd) || '0'}`;
      };

      cell.onclick = () => {
        const gx = Number(cell.dataset.gx);
        const gy = Number(cell.dataset.gy);
        const idx = save.placedModules.findIndex((p) => p.gx === gx && p.gy === gy);
        const owned = save.moduleInventory[this.selectedModuleId] ?? 0;
        const placed = getPlacedCount(save.placedModules, this.selectedModuleId);

        if (idx >= 0) {
          pushUndo();
          if (save.placedModules[idx].moduleId === this.selectedModuleId) {
            save.placedModules.splice(idx, 1);
            this.audio.playUiClick(420);
          } else {
            if (placed >= owned) {
              this.actions.onToast(`All owned copies (${owned}) of ${selDef?.shortName} are installed! Buy another copy or remove one first.`);
              this.audio.playUiError();
              return;
            }
            save.placedModules[idx].moduleId = this.selectedModuleId;
            this.actions.onWeldEffect();
          }
        } else {
          if (placed >= owned) {
            this.actions.onToast(`No spare copies of ${selDef?.shortName} left (${placed}/${owned} installed)!`);
            this.audio.playUiError();
            return;
          }
          pushUndo();
          save.placedModules.push({
            instanceId: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            moduleId: this.selectedModuleId,
            gx,
            gy,
          });
          this.actions.onWeldEffect();
        }
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettings());
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        this.selectedModuleId = btn.dataset.select!;
        this.audio.playUiClick(660);
        this.render('engineering', save, this.getSettings());
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-goto-foundry]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        this.actions.onNavigate('foundry');
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.buy!;
        const def = MODULE_CATALOG[id];
        const owned = save.moduleInventory[id] ?? 0;
        if (!def || def.foundryOnly || owned >= (def.maxCopies ?? 2)) return;
        const cost = Math.round((def.unlockCost ?? 120) * (1 + owned * 0.45) * seraDiscount);
        if (save.scrap < cost) return;
        save.scrap -= cost;
        save.moduleInventory[id] = owned + 1;
        if (!save.unlockedModules.includes(id)) save.unlockedModules.push(id);
        this.selectedModuleId = id;
        this.actions.onWeldEffect();
        this.actions.onToast(`Acquired ${def.name} (Stock: ${owned + 1})! Click any grid cell to install.`);
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettings());
      };
    });

    const bindAuto = (id: string, style: 'balanced' | 'brawler' | 'combo' | 'sniper') => {
      document.getElementById(id)!.onclick = () => {
        pushUndo();
        save.placedModules = autoOptimizeLoadout(save.chassisTier, save.moduleInventory, style);
        this.actions.onWeldEffect();
        this.actions.onToast(`Auto-optimized grid for ${style.toUpperCase()} synergies!`);
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettings());
      };
    };
    bindAuto('auto-bal', 'balanced');
    bindAuto('auto-brawl', 'brawler');
    bindAuto('auto-combo', 'combo');
    bindAuto('auto-sniper', 'sniper');

    const upgBtn = document.getElementById('btn-upgrade-chassis');
    if (upgBtn) {
      upgBtn.onclick = () => {
        const cost = Math.round((save.chassisTier === 1 ? 340 : 680) * seraDiscount);
        if (save.scrap < cost) return;
        save.scrap -= cost;
        save.chassisTier = (save.chassisTier + 1) as 2 | 3;
        this.actions.onWeldEffect();
        this.audio.playClaimFanfare();
        this.actions.onToast(`Chassis upgraded to Tier ${save.chassisTier}! Check your evolved ship in Bay 04!`);
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettings());
      };
    }
  }

  private renderFoundry(save: SaveData): void {
    const drawFull = () => {
      const now = Date.now();
      const activeJobs = save.foundryJobs.filter((j) => !j.claimed);

      this.root.innerHTML = `
        <div class="station-modal">
          <div class="modal-header">
            <div>
              <h2>ALLOY FOUNDRY // REAL-WORLD TIME FABRICATION</h2>
              <div style="font-size:12px;color:var(--text-dim);">Real wall-clock fabrication—ticks during missions & offline! Forge Foundry-Exclusive Tier 3/4 gear or rush with Cryo-Coolant & Helix Breach.</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <span class="res-pill" style="color:#ffd166">SCRAP ${save.scrap}</span>
              <span class="res-pill" style="color:#3be8ff">STAR-GLASS ${save.starGlass}</span>
              <span class="res-pill" style="color:#52ffd8">COOLANT ${save.cryoCoolant}</span>
              <button class="cyan small" id="btn-f-back" data-testid="btn-back-hangar">← HANGAR</button>
            </div>
          </div>

          <div class="modal-body">
            <h3 style="margin-top:0;">ACTIVE FOUNDRY QUEUE (${activeJobs.length})</h3>
            ${
              activeJobs.length === 0
                ? `<div class="card" style="margin-bottom:18px;color:var(--text-dim);">No active real-time jobs. Queue an Exclusive Blueprint, Salvage Probe, or Ledger Decryption below!</div>`
                : `<div class="card-grid" style="margin-bottom:20px;">
                    ${activeJobs
                      .map((job) => {
                        const rec = FOUNDRY_RECIPES.find((r) => r.id === job.recipeId);
                        const remMs = Math.max(0, job.startedAt + job.durationMs - now);
                        const pct = Math.min(100, ((job.durationMs - remMs) / job.durationMs) * 100);
                        const ready = remMs <= 0;
                        const mm = Math.floor(remMs / 60000);
                        const ss = Math.floor((remMs % 60000) / 1000);
                        return `
                          <div class="card ${ready ? 'done' : 'highlight'}" data-job-card="${job.id}">
                            <strong>${rec?.name ?? job.recipeId}</strong>
                            <div style="font-size:12px;color:var(--text-dim);">${rec?.rewardText ?? ''}</div>
                            <div class="bar-track"><div class="bar-fill ${ready ? 'hull-fill' : 'cap-fill'}" data-job-bar="${job.id}" style="width:${pct}%;background:${ready ? '#34f5a4' : ''}"></div></div>
                            <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px;">
                              <span data-job-timer="${job.id}">${ready ? 'COMPLETE!' : `${mm}:${String(ss).padStart(2, '0')} remaining`}</span>
                              ${
                                ready
                                  ? `<button class="small primary" data-claim="${job.id}" data-testid="btn-claim-${job.id}">CLAIM REWARD</button>`
                                  : `<button class="small cyan" data-rush="${job.id}" ${save.cryoCoolant <= 0 ? 'disabled' : ''}>RUSH (-90s · 1 COOLANT)</button>`
                              }
                            </div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
            }

            <h3>FOUNDRY BLUEPRINTS & DEEP-SPACE PROBES</h3>
            <div class="card-grid">
              ${FOUNDRY_RECIPES.map((r) => {
                const ownedCount = r.rewardModuleId ? save.moduleInventory[r.rewardModuleId] ?? 0 : 0;
                const maxC = r.rewardModuleId ? MODULE_CATALOG[r.rewardModuleId]?.maxCopies ?? 1 : 1;
                const alreadyOwned =
                  (r.rewardModuleId && ownedCount >= maxC) ||
                  (r.rewardHatId && save.unlockedHats.includes(r.rewardHatId));
                const inProgress = activeJobs.some((j) => j.recipeId === r.id);
                const canAfford = save.scrap >= r.costScrap && save.starGlass >= r.costStarGlass;
                return `
                  <div class="card ${alreadyOwned ? 'done' : ''}">
                    <div style="display:flex;justify-content:space-between;">
                      <span class="badge amber">${r.category.toUpperCase()}</span>
                      <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim);">${Math.floor(r.durationSec / 60)}m ${r.durationSec % 60}s</span>
                    </div>
                    <strong>${r.name}</strong>
                    <div style="font-size:12px;color:var(--text-dim);">${r.description}</div>
                    <div style="font-size:12px;color:#52ffd8;">${r.rewardText}</div>
                    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:8px;">
                      <span style="font-family:var(--font-mono);font-size:12px;">SCRAP ${r.costScrap} ${r.costStarGlass > 0 ? `· STAR-GLASS ${r.costStarGlass}` : ''}</span>
                      <button class="small ${alreadyOwned ? '' : 'primary'}" data-start-rec="${r.id}" data-testid="btn-foundry-${r.id}" ${alreadyOwned || inProgress || !canAfford ? 'disabled' : ''}>
                        ${alreadyOwned ? 'FORGED' : inProgress ? 'IN PROGRESS' : 'START JOB'}
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;

      document.getElementById('btn-f-back')!.onclick = () => this.actions.onNavigate('hangar');

      this.root.querySelectorAll<HTMLButtonElement>('[data-start-rec]').forEach((btn) => {
        btn.onclick = () => {
          const rec = FOUNDRY_RECIPES.find((r) => r.id === btn.dataset.startRec);
          if (!rec || save.scrap < rec.costScrap || save.starGlass < rec.costStarGlass) return;
          save.scrap -= rec.costScrap;
          save.starGlass -= rec.costStarGlass;
          save.foundryJobs.push({
            id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            recipeId: rec.id,
            startedAt: Date.now(),
            durationMs: rec.durationSec * 1000,
            completed: false,
            claimed: false,
          });
          this.audio.playUiClick(760);
          this.actions.onToast(`Started ${rec.name}! Ticks in real time.`);
          this.actions.onSaveChanged();
          drawFull();
        };
      });

      this.root.querySelectorAll<HTMLButtonElement>('[data-rush]').forEach((btn) => {
        btn.onclick = () => {
          if (save.cryoCoolant <= 0) return;
          const job = save.foundryJobs.find((j) => j.id === btn.dataset.rush);
          if (!job) return;
          save.cryoCoolant--;
          job.startedAt -= 90_000;
          this.audio.playVent(true);
          this.actions.onSaveChanged();
          drawFull();
        };
      });

      this.root.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach((btn) => {
        btn.onclick = () => {
          const job = save.foundryJobs.find((j) => j.id === btn.dataset.claim);
          if (!job) return;
          const rec = FOUNDRY_RECIPES.find((r) => r.id === job.recipeId);
          job.claimed = true;
          job.completed = true;
          if (rec) {
            if (rec.rewardScrap) save.scrap += rec.rewardScrap;
            if (rec.rewardStarGlass) save.starGlass += rec.rewardStarGlass;
            if (rec.category === 'probe') save.cryoCoolant += 1;
            if (rec.rewardModuleId) {
              save.moduleInventory[rec.rewardModuleId] = (save.moduleInventory[rec.rewardModuleId] ?? 0) + 1;
              if (!save.unlockedModules.includes(rec.rewardModuleId)) save.unlockedModules.push(rec.rewardModuleId);
            }
            if (rec.rewardHatId && !save.unlockedHats.includes(rec.rewardHatId)) {
              save.unlockedHats.push(rec.rewardHatId);
              save.equippedHat = rec.rewardHatId;
            }
            if (rec.rewardLoreId && !save.loreUnlocked.includes(rec.rewardLoreId)) {
              save.loreUnlocked.push(rec.rewardLoreId);
            }
            this.audio.playClaimFanfare();
            this.actions.onToast(`Claimed: ${rec.rewardText}!`);
          }
          this.actions.onSaveChanged();
          drawFull();
        };
      });
    };

    drawFull();
    this.foundryInterval = window.setInterval(() => {
      const now = Date.now();
      let needRebuild = false;
      for (const job of save.foundryJobs) {
        if (job.claimed) continue;
        const remMs = Math.max(0, job.startedAt + job.durationMs - now);
        const timerEl = this.root.querySelector<HTMLElement>(`[data-job-timer="${job.id}"]`);
        const barEl = this.root.querySelector<HTMLElement>(`[data-job-bar="${job.id}"]`);
        if (remMs <= 0 && timerEl && timerEl.textContent !== 'COMPLETE!') {
          needRebuild = true;
          break;
        }
        if (timerEl && remMs > 0) {
          const mm = Math.floor(remMs / 60000);
          const ss = Math.floor((remMs % 60000) / 1000);
          timerEl.textContent = `${mm}:${String(ss).padStart(2, '0')} remaining`;
        }
        if (barEl) {
          const pct = Math.min(100, ((job.durationMs - remMs) / job.durationMs) * 100);
          barEl.style.width = `${pct}%`;
        }
      }
      if (needRebuild) drawFull();
    }, 500);
  }

  private renderCrew(save: SaveData): void {
    const crewIds = ['sera', 'orin', 'maren', 'pippin'] as const;
    const sp = SPEAKERS[this.selectedCrew];
    const chatterList = CREW_LOUNGE_CHATTER[this.selectedCrew].filter(
      (c) => c.unlockMissionIndex <= save.completedMissions.length
    );
    const activeChat = chatterList[chatterList.length - 1] ?? CREW_LOUNGE_CHATTER[this.selectedCrew][0];
    const crewChoiceKey = `${this.selectedCrew}:${activeChat.unlockMissionIndex}`;
    const alreadyDiscussed = save.seenCrewChoices.includes(crewChoiceKey);
    const loreHints: Record<string, string> = {
      log_siphon_ledger: 'Alloy Foundry: Decrypt Concord Ledger #04',
      log_pippin_origin: "Alloy Foundry: Tailor Pippin's Astro-Cat Ears",
      log_hearth_foundry: 'Alloy Foundry: Temper Star-Glass Carapace',
      log_archon_protocol: 'Alloy Foundry: Forge Solaris Orbital Lance',
      log_lyra_final: 'Complete Chapter 1 (Act V: CINDERWAKE)',
    };

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <h2>CREW LOUNGE & PIPPIN'S WARDROBE</h2>
          <button class="cyan small" id="btn-crew-back" data-testid="btn-back-hangar">← HANGAR</button>
        </div>
        <div class="modal-body">
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
            ${crewIds
              .map((cid) => {
                const p = SPEAKERS[cid];
                return `<button class="${this.selectedCrew === cid ? 'primary' : ''}" data-crew="${cid}" data-testid="crew-${cid}">
                  ${p.shortName} · ♥${save.crewRapport[cid]}
                </button>`;
              })
              .join('')}
          </div>

          <div class="card highlight" style="margin-bottom:18px;border-color:${sp.accent}">
            <div class="dialogue-top">
              <div class="dialogue-avatar" style="background:${sp.portraitBg};border-color:${sp.accent};width:96px;height:96px;">
                ${getSpeakerPortraitSvg(this.selectedCrew)}
              </div>
              <div style="flex:1;">
                <strong style="font-size:18px;color:${sp.accent}">${sp.name}</strong>
                <div style="font-size:12px;color:var(--text-dim);margin-bottom:6px;">
                  ${sp.role} · Rapport Lv.${save.crewRapport[this.selectedCrew]}
                  ${sp.perkDesc ? (save.crewRapport[this.selectedCrew] >= 3 ? `<span class="badge mint" style="margin-left:6px;">PERK ACTIVE ✓</span>` : `<span style="margin-left:6px;color:#ffd166;font-family:var(--font-mono);font-size:11px;">(${Math.min(3, save.crewRapport[this.selectedCrew])}/3 to Perk)</span>`) : ''}
                </div>
                ${sp.perkDesc ? `<div style="font-size:12px;color:#34f5a4;margin-bottom:10px;font-family:var(--font-mono);">PERK: ${sp.perkDesc}</div>` : ''}
                ${activeChat.lines.map((l) => `<p style="margin:0 0 8px;line-height:1.5;">${formatStoryText(l)}</p>`).join('')}
                ${
                  this.selectedCrew !== 'pippin' && alreadyDiscussed && activeChat.choice
                    ? `<div style="margin:8px 0;padding:8px 12px;border-left:3px solid ${sp.accent};background:rgba(255,255,255,0.04);border-radius:0 8px 8px 0;font-size:13px;color:#e6f2ff;">
                        <strong style="color:${sp.accent}">${sp.shortName}:</strong> "${escapeHtml(activeChat.choice.replyText)}"
                      </div>`
                    : ''
                }
                ${
                  this.selectedCrew === 'pippin'
                    ? `<div style="margin-top:12px;">
                        <button class="primary" id="btn-crew-pet">♥ BOOP & PET PIPPIN (${save.pippinPetCount})</button>
                        <div style="margin-top:14px;font-weight:700;font-size:12px;color:#ffd166;">PIPPIN'S HATS (Visible on 3D Model in Hangar & Combat!)</div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                          ${(Object.keys(PIPPIN_HATS) as PippinHatId[])
                            .map((hid) => {
                              const unlocked = save.unlockedHats.includes(hid);
                              const eq = save.equippedHat === hid;
                              const h = PIPPIN_HATS[hid];
                              return `<button class="small ${eq ? 'cyan' : ''}" data-hat="${hid}" ${unlocked ? '' : 'disabled'}>
                                ${h.name} ${unlocked ? (eq ? '✓' : '') : '(Locked)'}
                              </button>`;
                            })
                            .join('')}
                        </div>
                      </div>`
                    : activeChat.choice
                      ? alreadyDiscussed
                        ? `<span class="badge mint">✓ DISCUSSED (+1 RAPPORT EARNED)</span>`
                        : `<button class="small cyan" id="btn-crew-reply">${escapeHtml(activeChat.choice.text)}</button>`
                      : ''
                }
              </div>
            </div>
          </div>

          <h3>DECRYPTED RING LORE ARCHIVE (${save.loreUnlocked.length}/${Object.keys(LORE_ENTRIES).length})</h3>
          <div class="card-grid">
            ${Object.entries(LORE_ENTRIES)
              .map(([lid, entry]) => {
                const unlocked = save.loreUnlocked.includes(lid);
                if (unlocked) {
                  return `<div class="card done"><strong style="color:var(--accent-cyan);font-size:13px;">${entry.title}</strong><div style="font-size:12px;color:var(--text-dim);line-height:1.45;">${entry.body}</div></div>`;
                }
                const isFoundryHint = (loreHints[lid] ?? '').startsWith('Alloy Foundry');
                return `<div class="card ${isFoundryHint ? 'clickable-lore' : ''}" ${isFoundryHint ? 'data-goto-foundry="1"' : ''} style="opacity:0.72;border-style:dashed;${isFoundryHint ? 'cursor:pointer;' : ''}"><strong style="color:var(--text-dim);font-size:12px;">🔒 ENCRYPTED ARCHIVE FILE</strong><div style="font-size:11px;font-family:var(--font-mono);color:#ff9e3d;">Unlock: ${loreHints[lid] ?? 'Progress Campaign'}${isFoundryHint ? ' →' : ''}</div></div>`;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-crew-back')!.onclick = () => this.actions.onNavigate('hangar');
    this.root.querySelectorAll<HTMLButtonElement>('[data-crew]').forEach((b) => {
      b.onclick = () => {
        this.selectedCrew = b.dataset.crew as typeof this.selectedCrew;
        this.audio.playUiClick(640);
        this.render('crew', save, this.getSettings());
      };
    });
    const petBtn = document.getElementById('btn-crew-pet');
    if (petBtn) {
      petBtn.onclick = () => {
        this.actions.onPetPippin();
        this.render('crew', save, this.getSettings());
      };
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-hat]').forEach((b) => {
      b.onclick = () => {
        save.equippedHat = b.dataset.hat as PippinHatId;
        this.audio.playPippinChirp(true);
        this.actions.onSaveChanged();
        this.render('crew', save, this.getSettings());
      };
    });
    this.root.querySelectorAll<HTMLElement>('[data-goto-foundry]').forEach((el) => {
      el.onclick = () => {
        this.audio.playUiClick(700);
        this.actions.onNavigate('foundry');
      };
    });
    const replyBtn = document.getElementById('btn-crew-reply');
    if (replyBtn && activeChat.choice && !alreadyDiscussed) {
      replyBtn.onclick = () => {
        save.seenCrewChoices.push(crewChoiceKey);
        save.crewRapport[this.selectedCrew] += 1;
        this.audio.playUiClick(780);
        this.actions.onSaveChanged();
        this.render('crew', save, this.getSettings());
      };
    }
  }

  private renderMinigame(save: SaveData): void {
    const maxUnlockedTier = Math.min(12, save.helixBestTier + 1);
    this.helixTierToPlay = Math.max(1, Math.min(maxUnlockedTier, this.helixTierToPlay || maxUnlockedTier));

    const tierRewards: Record<number, string> = {
      2: '🥽',
      3: '⚡',
      5: '🧣',
      8: '💎',
      12: '👑',
    };

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <div>
            <h2>ORIN'S HELIX BREACH // SIGNAL-ROUTING MINIGAME</h2>
            <div style="font-size:12px;color:var(--text-dim);">Route the live Data Pulse from IN → OUT! 2 Signal Integrity pips buffer ICE hits. Left-click CW, Right-click CCW.</div>
          </div>
          <button class="cyan small" id="btn-mg-back" data-testid="btn-back-hangar">← HANGAR</button>
        </div>
        <div class="modal-body">
          <div class="helix-wrap">
            <div>
              <canvas id="helix-canvas" data-testid="helix-canvas"></canvas>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center;">
                <button class="small primary" id="btn-hx-start" data-testid="btn-helix-start">▶ START TIER ${this.helixTierToPlay}</button>
                <button class="small cyan" id="btn-hx-launch" data-testid="btn-helix-launch">LAUNCH / BOOST [F]</button>
                <button class="small" id="btn-hx-emp" data-testid="btn-helix-emp" disabled>EMP FREEZE [E]</button>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="card highlight">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong>SECURITY NODE LADDER</strong>
                  <span style="font-family:var(--font-mono);font-size:12px;color:#ffd166">BEST ${save.helixBestScore}</span>
                </div>
                <div class="tier-ladder">
                  ${Array.from({ length: 12 }, (_, i) => {
                    const t = i + 1;
                    const cleared = t <= save.helixBestTier;
                    const unlocked = t <= maxUnlockedTier;
                    const isCur = t === this.helixTierToPlay;
                    return `<button class="tier-node ${cleared ? 'cleared' : ''} ${isCur ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-hx-tier="${t}" ${unlocked ? '' : 'disabled'}>
                      T${t}${tierRewards[t] ? ` ${tierRewards[t]}` : cleared ? ' ✓' : ''}
                    </button>`;
                  }).join('')}
                </div>
                <div style="font-size:11px;color:var(--text-dim);line-height:1.45;margin-top:6px;">
                  • <strong>Every Tier</strong>: +Scrap & speeds up ALL Foundry jobs!<br/>
                  • <strong>T2 🥽</strong>: ICE Firewalls + Pippin's Welder Goggles<br/>
                  • <strong>T3 ⚡</strong>: Orin's Unique <strong>Ghost-Overclock Chip</strong><br/>
                  • <strong>T5 🧣</strong>: 7×7 Grid + Pippin's Cozy Thermal Scarf
                </div>
              </div>
              ${
                this.helixLastResult
                  ? `<div class="card ${this.helixLastResult.success ? 'done' : ''}" data-testid="helix-result">
                      <strong style="color:${this.helixLastResult.success ? '#34f5a4' : '#ff4d6d'}">
                        ${this.helixLastResult.success ? `BREACH SUCCESSFUL (TIER ${this.helixLastResult.tier})!` : `BREACH FAILED: ${this.helixLastResult.failReason ?? 'TRACE LOCKED'}`}
                      </strong>
                      <div style="font-size:12px;font-family:var(--font-mono);">
                        Score: ${this.helixLastResult.score} · Shards: ${this.helixLastResult.shards}<br/>
                        Reward: +${this.helixLastResult.scrapReward} Scrap ${this.helixLastResult.starGlassReward > 0 ? `· +${this.helixLastResult.starGlassReward} Star-Glass` : ''}<br/>
                        ${this.helixLastResult.foundrySpeedupSec > 0 ? `Foundry Accelerated: -${this.helixLastResult.foundrySpeedupSec}s!` : ''}
                      </div>
                    </div>`
                  : ''
              }
              <div class="card">
                <strong style="font-size:12px;">CONTROLS (MOUSE, TOUCH, KEYBOARD, GAMEPAD)</strong>
                <div style="font-size:12px;color:var(--text-dim);">
                  • Left-Click / Tap: Rotate CW · Right-Click: Rotate CCW<br/>
                  • Keys / Pad: Arrows/WASD move, Space/A rotate, E/B EMP Freeze, F Launch Early
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const canvas = document.getElementById('helix-canvas') as HTMLCanvasElement;
    this.helixGame = new HelixBreachGame(canvas, this.audio, (res: HelixResult) => {
      this.helixLastResult = res;
      save.scrap += res.scrapReward;
      save.starGlass += res.starGlassReward;
      if (res.score > save.helixBestScore) save.helixBestScore = res.score;
      if (res.success && res.tier > save.helixBestTier) {
        save.helixBestTier = res.tier;
        this.helixTierToPlay = Math.min(12, res.tier + 1);
        if (res.tier >= 2 && !save.unlockedHats.includes('goggles')) {
          save.unlockedHats.push('goggles');
          this.actions.onToast("Unlocked Pippin's Welder Goggles!");
        }
        if (res.tier >= 3 && (save.moduleInventory['ai_ghost_cloak'] ?? 0) === 0) {
          save.moduleInventory['ai_ghost_cloak'] = 1;
          if (!save.unlockedModules.includes('ai_ghost_cloak')) save.unlockedModules.push('ai_ghost_cloak');
          this.actions.onToast("Unlocked Orin's Unique Ghost-Overclock Chip!");
        }
        if (res.tier >= 5 && !save.unlockedHats.includes('scarf')) {
          save.unlockedHats.push('scarf');
          this.actions.onToast("Unlocked Pippin's Cozy Thermal Scarf!");
        }
      }
      if (res.foundrySpeedupSec > 0) {
        for (const job of save.foundryJobs) {
          if (!job.claimed) job.startedAt -= res.foundrySpeedupSec * 1000;
        }
      }
      this.actions.onSaveChanged();
      this.render('minigame', save, this.getSettings());
    });

    const syncHelixControls = () => {
      const startBtn = document.getElementById('btn-hx-start') as HTMLButtonElement | null;
      const launchBtn = document.getElementById('btn-hx-launch') as HTMLButtonElement | null;
      const empBtn = document.getElementById('btn-hx-emp') as HTMLButtonElement | null;
      const gx = this.helixGame;
      if (!gx) return;
      if (startBtn) startBtn.textContent = gx.active ? `↻ RESTART TIER ${this.helixTierToPlay}` : `▶ START TIER ${this.helixTierToPlay}`;
      if (launchBtn) {
        launchBtn.textContent = !gx.active
          ? 'LAUNCH EARLY [F]'
          : !gx.pulseLaunched
            ? 'LAUNCH EARLY [F]'
            : gx.boostActive
              ? 'BOOST ×2.4: ON [F]'
              : 'BOOST ×2.4 [F]';
      }
      if (empBtn) {
        empBtn.disabled = !gx.active || gx.empCharges <= 0;
        empBtn.textContent = `EMP FREEZE [E] (${gx.empCharges})`;
      }
    };
    this.helixGame.onStateChange = syncHelixControls;

    const startCurrent = () => {
      this.helixLastResult = null;
      this.audio.setMood('minigame', 0.6);
      this.helixGame?.start(this.helixTierToPlay, save.crewRapport.orin);
      syncHelixControls();
    };
    canvas.addEventListener('pointerdown', syncHelixControls);

    document.getElementById('btn-mg-back')!.onclick = () => {
      this.helixGame?.stop();
      this.actions.onNavigate('hangar');
    };
    document.getElementById('btn-hx-start')!.onclick = startCurrent;
    document.getElementById('btn-hx-launch')!.onclick = () => {
      if (this.helixGame?.previewOnly) startCurrent();
      else this.helixGame?.launchOrBoost();
    };
    document.getElementById('btn-hx-emp')!.onclick = () => this.helixGame?.triggerEmpFreeze();

    this.root.querySelectorAll<HTMLButtonElement>('[data-hx-tier]').forEach((btn) => {
      btn.onclick = () => {
        const t = Number(btn.dataset.hxTier);
        if (t > maxUnlockedTier) return;
        this.helixTierToPlay = t;
        this.audio.playUiClick(640);
        this.render('minigame', save, this.getSettings());
      };
    });

    this.helixGame.preparePreview(this.helixTierToPlay, save.crewRapport.orin);
    syncHelixControls();
  }

  private renderMultiplayer(save: SaveData, stats: ReturnType<typeof computeShipStats>): void {
    const pads = this.input.getConnectedGamepads();
    const peers = Array.from(this.net.peers.values());

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <div>
            <h2>LAUNCH BAY // STORY, CO-OP & PVP ARENA</h2>
            <div style="font-size:12px;color:var(--text-dim);">Fly Solo with Pippin, Couch Co-op (Resonance Tether!), Authoritative WebRTC Co-op, or Build-vs-Build PvP Duels.</div>
          </div>
          <button class="cyan small" id="btn-mp-back" data-testid="btn-back-hangar">← HANGAR</button>
        </div>

        <div class="modal-body">
          <div class="card-grid mp-top-grid" style="margin-bottom:20px;">
            <div class="card ${this.input.couchCoopEnabled ? 'highlight' : ''}">
              <span class="badge amber">LOCAL COUCH CO-OP</span>
              <strong>2-Player Shared-Screen</strong>
              <div style="font-size:12px;color:var(--text-dim);">
                P1: WASD+Mouse or Pad 1 · P2: Pad 2 (or IJKL+U/O/N/M with auto-aim cone).<br/>
                Connected Gamepads: <strong>${pads.length}</strong><br/>
                Includes Resonance Tether beam, Cross-Combos & Escape Pod Revives!
              </div>
              <button class="${this.input.couchCoopEnabled ? 'primary' : 'cyan'}" id="btn-toggle-couch" data-testid="btn-couch-coop" style="white-space:nowrap;">
                ${this.input.couchCoopEnabled ? '✓ COUCH CO-OP ON' : 'COUCH CO-OP'}
              </button>
            </div>

            <div class="card ${this.net.isConnected ? 'done' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="badge">ONLINE WEBRTC</span>
                ${this.net.rttMs !== null ? `<span class="badge mint">RTT ${this.net.rttMs}ms</span>` : ''}
              </div>
              <strong>Online Co-op & PvP Room</strong>
              <div style="font-size:12px;color:var(--text-dim);">
                Status: <strong>${this.net.statusText}</strong><br/>
                Peers (${peers.length}): ${peers.length === 0 ? 'None yet' : peers.map((p) => `${p.callsign} [T${p.chassisTier}${p.rttMs ? ` · ${p.rttMs}ms` : ''}]`).join(', ')}
              </div>
              <div style="display:grid;grid-template-columns:minmax(0,1fr) 82px auto;gap:6px;align-items:center;">
                <input type="text" id="mp-callsign" value="${escapeHtml(save.netCallsign)}" placeholder="Callsign" style="min-width:0;width:100%;padding:6px 8px;font-size:12px;" aria-label="Callsign" />
                <input type="text" id="mp-room-code" value="${this.net.roomCode || this.net.generateRoomCode()}" style="width:82px;padding:6px 6px;font-size:12px;" aria-label="Room Code" />
                <button class="small" id="btn-mp-copy" title="Copy room code">COPY</button>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;align-items:center;margin-top:auto;">
                <select id="mp-mode" aria-label="Multiplayer Mode" style="padding:6px 8px;font-size:12px;">
                  <option value="coop" ${this.net.mode === 'coop' ? 'selected' : ''}>CO-OP</option>
                  <option value="pvp" ${this.net.mode === 'pvp' ? 'selected' : ''}>PVP DUEL</option>
                </select>
                ${
                  this.net.isConnected
                    ? `<button class="small danger" id="btn-mp-leave" style="grid-column:span 2;">LEAVE ROOM</button>`
                    : `<button class="small cyan" id="btn-mp-host" data-testid="btn-webrtc-host">HOST</button>
                       <button class="small" id="btn-mp-join" data-testid="btn-webrtc-join">JOIN</button>`
                }
              </div>
            </div>

            <div class="card highlight">
              <span class="badge mint">PVP ARENA // TEST YOUR BUILD</span>
              <strong>Caldera Proving Ring (${save.pvpWins} Wins)</strong>
              <div style="font-size:12px;color:var(--text-dim);">
                Duel an AI rival matched to your chassis, challenge P2 locally, or clash online!
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11px;color:var(--text-dim);">
                <label style="display:flex;align-items:center;gap:5px;">
                  Bot
                  <select id="pvp-diff-sel" style="padding:4px 6px;font-size:11px;flex:1;">
                    ${(['fair', 'veteran', 'apex'] as const)
                      .map((d) => `<option value="${d}" ${save.pvpBotDifficulty === d ? 'selected' : ''}>${d.toUpperCase()}</option>`)
                      .join('')}
                  </select>
                </label>
                <label style="display:flex;align-items:center;gap:5px;">
                  P2
                  <select id="p2-preset-sel" style="padding:4px 6px;font-size:11px;flex:1;">
                    ${(['balanced', 'brawler', 'combo', 'sniper'] as const)
                      .map((pr) => `<option value="${pr}" ${save.p2BuildPreset === pr ? 'selected' : ''}>${pr.toUpperCase()}</option>`)
                      .join('')}
                  </select>
                </label>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:auto;">
                <button class="small primary" id="btn-pvp-bot" data-testid="btn-pvp-bot">DUEL AI BOT</button>
                <button class="small cyan" id="btn-pvp-local" data-testid="btn-pvp-local">1v1 COUCH PVP</button>
                ${this.net.isConnected && peers.length > 0 ? `<button class="small primary" id="btn-pvp-online" style="grid-column:span 2;">ONLINE PVP</button>` : ''}
              </div>
            </div>
          </div>

          <h3>CHAPTER 1 CAMPAIGN & ENDGAME SECTORS</h3>
          <div class="card-grid campaign-grid">
            ${STORY_MISSIONS.map((m, idx) => {
              const done = save.completedMissions.includes(m.id);
              const unlocked = idx === 0 || save.completedMissions.includes(STORY_MISSIONS[idx - 1].id);
              return `
                <div class="card ${done ? 'done' : unlocked ? 'highlight' : ''}">
                  <div style="display:flex;justify-content:space-between;">
                    <span class="badge ${done ? 'mint' : 'amber'}">${done ? '✓ CLEARED' : `ACT ${m.number}`}</span>
                    <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim);">Rec. ${m.recommendedRating}</span>
                  </div>
                  <strong>${m.title}</strong>
                  <div style="font-size:11px;color:var(--accent-cyan);">${m.sectorName}</div>
                  <div style="font-size:12px;color:var(--text-dim);">${m.tagline}</div>
                  <div style="font-size:11px;font-family:var(--font-mono);color:#ffd166;">Reward: ${m.rewardScrap} Scrap · ${m.rewardStarGlass} Star-Glass</div>
                  <button class="small ${unlocked ? 'primary' : ''}" data-mission="${m.id}" data-testid="btn-mission-${m.id}" ${unlocked ? '' : 'disabled'}>
                    ${unlocked ? (done ? 'REPLAY MISSION' : '▶ LAUNCH MISSION') : 'LOCKED'}
                  </button>
                </div>
              `;
            }).join('')}

            <div class="card ${save.endgameUnlocked ? 'highlight' : ''}">
              <div style="display:flex;justify-content:space-between;">
                <span class="badge mint">ENDGAME</span>
                <span style="font-family:var(--font-mono);font-size:11px;">Best Wave: ${save.abyssalBestWave}</span>
              </div>
              <strong>${ABYSSAL_RIFT_MISSION.title}</strong>
              <div style="font-size:12px;color:var(--text-dim);">${ABYSSAL_RIFT_MISSION.tagline}</div>
              <button class="small ${save.endgameUnlocked ? 'cyan' : 'locked-cta'}" id="btn-launch-abyssal" data-testid="btn-mission-abyssal" style="white-space:nowrap;margin-top:auto;" ${save.endgameUnlocked ? '' : 'disabled'}>
                ${save.endgameUnlocked ? '▶ ENTER ABYSSAL RIFT' : '🔒 LOCKED (CLEAR ACT 5)'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-mp-back')!.onclick = () => this.actions.onNavigate('hangar');
    document.getElementById('btn-toggle-couch')!.onclick = () => {
      this.input.couchCoopEnabled = !this.input.couchCoopEnabled;
      this.audio.playUiClick(740);
      this.render('multiplayer', save, this.getSettings());
    };

    const callsignEl = document.getElementById('mp-callsign') as HTMLInputElement;
    callsignEl.onchange = () => {
      save.netCallsign = callsignEl.value.trim() || 'Cinder-01';
      this.actions.onSaveChanged();
    };

    document.getElementById('btn-mp-copy')!.onclick = () => {
      const code = (document.getElementById('mp-room-code') as HTMLInputElement).value;
      navigator.clipboard?.writeText(code).catch(() => {});
      this.actions.onToast(`Copied Room Code: ${code}`);
    };

    (document.getElementById('pvp-diff-sel') as HTMLSelectElement).onchange = (e) => {
      save.pvpBotDifficulty = (e.target as HTMLSelectElement).value as SaveData['pvpBotDifficulty'];
      this.actions.onSaveChanged();
    };
    (document.getElementById('p2-preset-sel') as HTMLSelectElement).onchange = (e) => {
      save.p2BuildPreset = (e.target as HTMLSelectElement).value as SaveData['p2BuildPreset'];
      this.actions.onSaveChanged();
    };

    const hostBtn = document.getElementById('btn-mp-host');
    const joinBtn = document.getElementById('btn-mp-join');
    const leaveBtn = document.getElementById('btn-mp-leave');
    if (hostBtn) {
      hostBtn.onclick = () => {
        const code = (document.getElementById('mp-room-code') as HTMLInputElement).value;
        const m = (document.getElementById('mp-mode') as HTMLSelectElement).value as NetMode;
        this.net.join(code, m, callsignEl.value || save.netCallsign, stats, true);
        this.actions.onToast(`Hosting WebRTC room ${this.net.roomCode}! Share code with friends.`);
        this.render('multiplayer', save, this.getSettings());
      };
    }
    if (joinBtn) {
      joinBtn.onclick = () => {
        const code = (document.getElementById('mp-room-code') as HTMLInputElement).value;
        const m = (document.getElementById('mp-mode') as HTMLSelectElement).value as NetMode;
        this.net.join(code, m, callsignEl.value || save.netCallsign, stats, false);
        this.actions.onToast(`Joining WebRTC room ${this.net.roomCode}...`);
        this.render('multiplayer', save, this.getSettings());
      };
    }
    if (leaveBtn) {
      leaveBtn.onclick = () => {
        this.net.leave();
        this.render('multiplayer', save, this.getSettings());
      };
    }

    document.getElementById('btn-pvp-bot')!.onclick = () => {
      this.actions.onPlayStory(PVP_ARENA_MISSION.id, { pvpMode: 'bot' });
    };
    document.getElementById('btn-pvp-local')!.onclick = () => {
      this.input.couchCoopEnabled = true;
      this.actions.onPlayStory(PVP_ARENA_MISSION.id, {
        pvpMode: 'local',
        couchCoop: true,
        p2BuildPreset: save.p2BuildPreset,
      });
    };
    const pvpOnline = document.getElementById('btn-pvp-online');
    if (pvpOnline) {
      pvpOnline.onclick = () => {
        this.net.broadcastMatchStart(PVP_ARENA_MISSION.id, 'pvp');
        this.actions.onPlayStory(PVP_ARENA_MISSION.id, { pvpMode: 'online' });
      };
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-mission]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.mission!;
        if (this.net.isConnected && this.net.isHost) this.net.broadcastMatchStart(id, 'coop');
        this.actions.onPlayStory(id, { couchCoop: this.input.couchCoopEnabled });
      };
    });

    const aby = document.getElementById('btn-launch-abyssal');
    if (aby) {
      aby.onclick = () => {
        if (this.net.isConnected && this.net.isHost) this.net.broadcastMatchStart(ABYSSAL_RIFT_MISSION.id, 'coop');
        this.actions.onPlayStory(ABYSSAL_RIFT_MISSION.id, { couchCoop: this.input.couchCoopEnabled });
      };
    }
  }

  private renderPause(save: SaveData, settings: GameSettings): void {
    const saveKb = (getSaveSizeBytes() / 1024).toFixed(1);
    const inCombat = document.getElementById('hud-root')?.innerHTML.trim() !== '';

    this.root.innerHTML = `
      <div class="station-modal" style="max-width:680px;">
        <div class="modal-header">
          <h2>${inCombat ? 'PAUSED // TACTICAL OPTIONS' : 'SETTINGS & SYSTEM'}</h2>
          <button class="cyan small" id="btn-close-pause" data-testid="btn-resume">${inCombat ? '▶ RESUME' : '← BACK'}</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <div class="card">
            <strong>GRAPHICS & DISPLAY SCALING</strong>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <span>Quality Preset (Phone → Gaming PC)</span>
              <select id="set-gfx" data-testid="pause-select-graphics">
                ${(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[])
                  .map((q) => `<option value="${q}" ${settings.graphics === q ? 'selected' : ''}>${q.toUpperCase()}</option>`)
                  .join('')}
              </select>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="small" id="set-fs">⛶ Toggle Fullscreen</button>
              <button class="small" id="set-tv">Large TV Mode: ${settings.tvMode ? 'ON' : 'OFF'}</button>
              <button class="small" id="set-fps">FPS Counter: ${settings.showFps ? 'ON' : 'OFF'}</button>
            </div>
          </div>

          <div class="card">
            <strong>AUDIO, CONTROLLER & GAME FEEL</strong>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              Master Volume (${Math.round(settings.masterVolume * 100)}%)
              <input type="range" id="set-vol" min="0" max="1" step="0.05" value="${settings.masterVolume}" />
            </label>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              SFX Volume (${Math.round(settings.sfxVolume * 100)}%)
              <input type="range" id="set-sfx" min="0" max="1" step="0.05" value="${settings.sfxVolume}" />
            </label>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              Music Volume (${Math.round(settings.musicVolume * 100)}%)
              <input type="range" id="set-mus" min="0" max="1" step="0.05" value="${settings.musicVolume}" />
            </label>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              Screen Shake (${Math.round(settings.screenShake * 100)}%)
              <input type="range" id="set-shake" min="0" max="1" step="0.05" value="${settings.screenShake}" />
            </label>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              Stick Deadzone (${Math.round(settings.deadzone * 100)}%)
              <input type="range" id="set-dz" min="0.05" max="0.35" step="0.01" value="${settings.deadzone}" />
            </label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="small" id="set-aim">Aim Assist: ${settings.aimAssist ? 'ON' : 'OFF'}</button>
              <button class="small" id="set-rumble">Rumble: ${settings.rumble ? 'ON' : 'OFF'}</button>
              <button class="small" id="set-touchfire">Touch Auto-Fire: ${settings.autoFireTouch ? 'ON' : 'OFF'}</button>
            </div>
          </div>

          <div class="card">
            <strong>CONTROLS REFERENCE</strong>
            <div style="font-size:12px;color:var(--text-dim);line-height:1.5;">
              • <strong>Move</strong>: WASD / Left Stick · <strong>Aim</strong>: Mouse / Right Stick<br/>
              • <strong>Fire Primary</strong>: LMB / RT · <strong>Tactical Secondary</strong>: Q / RB<br/>
              • <strong>Boost (i-frames)</strong>: Space / Shift / LT / A · <strong>Parry-Reflect</strong>: RMB / E / LB<br/>
              • <strong>Active Heat Vent</strong>: R / X
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim);">Save Size: ${saveKb} kB / 500 kB</span>
            <div style="display:flex;gap:8px;">
              ${inCombat ? `<button class="danger" id="btn-abort" data-testid="btn-abort">RETURN TO HANGAR</button>` : ''}
              <button class="danger" id="btn-pause-exit" data-testid="btn-exit">EXIT TO PORTAL</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-close-pause')!.onclick = () => {
      if (inCombat) this.actions.onResumeCombat();
      else this.actions.onNavigate('hangar');
    };
    (document.getElementById('set-gfx') as HTMLSelectElement).onchange = (e) => {
      settings.graphics = (e.target as HTMLSelectElement).value as GraphicsQuality;
      this.actions.onSettingsChanged();
    };
    document.getElementById('set-fs')!.onclick = () => this.actions.onToggleFullscreen();
    document.getElementById('set-tv')!.onclick = () => {
      settings.tvMode = !settings.tvMode;
      this.actions.onSettingsChanged();
      this.render('pause', save, settings);
    };
    document.getElementById('set-fps')!.onclick = () => {
      settings.showFps = !settings.showFps;
      this.actions.onSettingsChanged();
      this.render('pause', save, settings);
    };
    (document.getElementById('set-vol') as HTMLInputElement).oninput = (e) => {
      settings.masterVolume = Number((e.target as HTMLInputElement).value);
      this.actions.onSettingsChanged();
    };
    (document.getElementById('set-sfx') as HTMLInputElement).oninput = (e) => {
      settings.sfxVolume = Number((e.target as HTMLInputElement).value);
      this.actions.onSettingsChanged();
    };
    (document.getElementById('set-mus') as HTMLInputElement).oninput = (e) => {
      settings.musicVolume = Number((e.target as HTMLInputElement).value);
      this.actions.onSettingsChanged();
    };
    (document.getElementById('set-shake') as HTMLInputElement).oninput = (e) => {
      settings.screenShake = Number((e.target as HTMLInputElement).value);
      this.actions.onSettingsChanged();
    };
    (document.getElementById('set-dz') as HTMLInputElement).oninput = (e) => {
      settings.deadzone = Number((e.target as HTMLInputElement).value);
      this.actions.onSettingsChanged();
    };
    document.getElementById('set-aim')!.onclick = () => {
      settings.aimAssist = !settings.aimAssist;
      this.actions.onSettingsChanged();
      this.render('pause', save, settings);
    };
    document.getElementById('set-rumble')!.onclick = () => {
      settings.rumble = !settings.rumble;
      this.actions.onSettingsChanged();
      this.render('pause', save, settings);
    };
    document.getElementById('set-touchfire')!.onclick = () => {
      settings.autoFireTouch = !settings.autoFireTouch;
      this.actions.onSettingsChanged();
      this.render('pause', save, settings);
    };
    const abortBtn = document.getElementById('btn-abort');
    if (abortBtn) abortBtn.onclick = () => this.actions.onAbortMission();
    document.getElementById('btn-pause-exit')!.onclick = () => this.actions.onExitToSiteRoot();
  }

  private renderPostMission(save: SaveData): void {
    const s = this.lastSummary;
    const isWin = s?.victory ?? false;
    const justFinishedStory = s?.missionId === 'm5_cinderwake' && isWin;
    const rank = s?.rank ?? (isWin ? 'A' : 'C');
    const rankColors: Record<string, string> = { S: '#ffd166', A: '#34f5a4', B: '#3be8ff', C: '#ff7b54' };
    const nextMission = STORY_MISSIONS.find((m) => !save.completedMissions.includes(m.id));
    const mins = Math.floor((s?.durationSec ?? 0) / 60);
    const secs = String((s?.durationSec ?? 0) % 60).padStart(2, '0');

    this.root.innerHTML = `
      <div class="title-overlay" style="max-width:700px;" data-testid="${isWin ? 'screen-victory' : 'screen-gameover'}">
        <div class="title-kicker">${
          justFinishedStory
            ? '★ CHAPTER ONE MAIN STORY COMPLETED ★'
            : s?.isPvp
              ? 'CALDERA ARENA RESULT'
              : isWin
                ? 'CONTRACT COMPLETE'
                : 'HULL BREACHED — EMERGENCY TOW'
        }</div>

        <div style="display:flex;align-items:center;justify-content:center;gap:20px;margin:8px 0 12px;">
          ${isWin ? `<div class="rank-medal" style="color:${rankColors[rank]};border-color:${rankColors[rank]}">${rank}</div>` : ''}
          <div style="text-align:${isWin ? 'left' : 'center'};">
            <h2 style="font-size:36px;margin:0;color:${isWin ? '#34f5a4' : '#ff4d6d'}">
              ${
                justFinishedStory
                  ? 'THE SKY IS OPEN'
                  : s?.isPvp
                    ? `${s.pvpWinnerLabel ?? 'CINDER-1'} WINS!`
                    : isWin
                      ? 'VICTORY'
                      : 'SORTIE FAILED'
              }
            </h2>
            <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-dim);margin-top:4px;">
              SORTIE TIME ${mins}:${secs} · WAVE ${s?.waveReached ?? 1} · GRAZES ${s?.grazes ?? 0}
            </div>
          </div>
        </div>

        ${
          justFinishedStory
            ? `<p style="color:#ffd166;font-weight:700;margin:0 0 14px;" data-testid="story-complete-banner">
                MAIN STORY COMPLETED! ARCHON-IX IS SHATTERED. ABYSSAL RIFT ENDGAME & PIPPIN'S SOVEREIGN CROWN UNLOCKED!
              </p>`
            : ''
        }

        ${
          this.lastUnlocks.length > 0
            ? `<div style="margin:12px 0;padding:10px 14px;border-radius:12px;background:rgba(52,245,164,0.12);border:1px solid rgba(52,245,164,0.45);">
                <div style="font-family:var(--font-mono);font-size:10px;color:#34f5a4;letter-spacing:0.14em;margin-bottom:6px;">NEW SALVAGE & UNLOCKS</div>
                <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;">
                  ${this.lastUnlocks.map((u) => `<span class="badge mint">★ ${u}</span>`).join('')}
                </div>
              </div>`
            : ''
        }

        <div class="stat-grid" style="margin:16px 0;text-align:left;">
          <div class="stat-box"><span>HOSTILES DESTROYED</span><strong>${s?.kills ?? 0}</strong></div>
          <div class="stat-box"><span>PARRIES / COMBOS</span><strong>${s?.parries ?? 0} / ${s?.combos ?? 0}</strong></div>
          <div class="stat-box"><span>SCRAP SALVAGED</span><strong style="color:#ffd166">+${s?.scrapEarned ?? 0}</strong></div>
          <div class="stat-box"><span>STAR-GLASS / COOLANT</span><strong style="color:#3be8ff">+${s?.starGlassEarned ?? 0} / +${s?.coolantEarned ?? 0}</strong></div>
        </div>

        <div class="title-actions" style="margin-bottom:0;">
          ${
            justFinishedStory
              ? `<button class="primary" id="btn-post-abyssal" data-testid="btn-post-abyssal">▶ ENTER ABYSSAL RIFT</button>`
              : isWin && !s?.isPvp && !s?.isAbyssal && nextMission
                ? `<button class="primary" id="btn-post-next" data-testid="btn-next-mission">▶ NEXT: ${nextMission.title.toUpperCase()}</button>`
                : ''
          }
          <button class="${justFinishedStory || (isWin && nextMission) ? 'cyan' : 'primary'}" id="btn-post-hangar" data-testid="btn-return-hangar">RETURN TO BRIMSTONE LADY</button>
          ${!isWin && s ? `<button class="cyan" id="btn-post-retry" data-testid="btn-retry-mission">↻ RETRY MISSION</button>` : ''}
        </div>
      </div>
    `;

    document.getElementById('btn-post-hangar')!.onclick = () => this.actions.onNavigate('hangar');
    const abyBtn = document.getElementById('btn-post-abyssal');
    if (abyBtn) abyBtn.onclick = () => this.actions.onPlayStory(ABYSSAL_RIFT_MISSION.id);
    const nextBtn = document.getElementById('btn-post-next');
    if (nextBtn && nextMission) nextBtn.onclick = () => this.actions.onPlayStory(nextMission.id);
    const retry = document.getElementById('btn-post-retry');
    if (retry && s) retry.onclick = () => this.actions.onPlayStory(s.missionId);
  }
}

export { clearOwnSave };
