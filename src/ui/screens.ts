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
  isCellActiveInChassis,
  MODULE_CATALOG,
} from '../state/modules';
import { clearOwnSave, getSaveSizeBytes } from '../state/save';
import type { GameSettings, GraphicsQuality, PippinHatId, SaveData, ScreenMode } from '../types';

export interface UIActions {
  onPlayStory: (missionId: string, opts?: { couchCoop?: boolean; pvpMode?: 'bot' | 'local' | 'online' }) => void;
  onNavigate: (mode: ScreenMode) => void;
  onSaveChanged: () => void;
  onSettingsChanged: () => void;
  onResumeCombat: () => void;
  onAbortMission: () => void;
  onToast: (msg: string) => void;
  onPetPippin: () => void;
  onToggleFullscreen: () => void;
  onResetSave: () => void;
  onExitToSiteRoot: () => void;
}

export class ScreenController {
  private root: HTMLElement;
  private audio: AudioEngine;
  private input: InputManager;
  private net: WebRTCNetManager;
  private actions: UIActions;

  public mode: ScreenMode = 'title';
  private focusIndex = 0;

  // Engineering state
  private selectedModuleId: string = 'reactor_scrap';
  // Dialogue state
  private activeScene: DialogueScene | null = null;
  private dialogueLineIdx = 0;
  private pendingChoiceReply: { speaker: keyof typeof SPEAKERS; text: string } | null = null;
  private onDialogueDone: (() => void) | null = null;
  // Crew Lounge state
  private selectedCrew: 'sera' | 'orin' | 'maren' | 'pippin' = 'sera';
  // Helix Breach minigame state
  private helixGame: HelixBreachGame | null = null;
  private helixLastResult: HelixResult | null = null;
  private helixTierToPlay = 1;
  // Last combat summary
  private lastSummary: CombatSummary | null = null;
  // Foundry live countdown timer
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

  public setLastSummary(summary: CombatSummary): void {
    this.lastSummary = summary;
  }

  public handleGamepadNav(action: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'cancel' | 'pause', save: SaveData, settings: GameSettings): void {
    if (this.mode === 'combat') return;

    if (this.mode === 'minigame' && this.helixGame?.active) {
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
      this.audio.playUiClick(580);
    } else if (action === 'up' || action === 'left') {
      this.focusIndex = (this.focusIndex + buttons.length - 1) % buttons.length;
      this.audio.playUiClick(520);
    }

    buttons.forEach((b, i) => {
      b.classList.toggle('gp-focus', i === this.focusIndex);
      if (i === this.focusIndex) b.scrollIntoView({ block: 'nearest' });
    });
  }

  public render(mode: ScreenMode, save: SaveData, settings: GameSettings): void {
    this.mode = mode;
    this.stopTimers();
    this.focusIndex = 0;

    if (mode === 'combat') {
      this.root.innerHTML = '';
      return;
    }

    const pippinBuff = Date.now() < save.pippinBuffUntil;
    const stats = computeShipStats(save.chassisTier, save.placedModules, pippinBuff);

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
  }

  private renderTitle(save: SaveData, settings: GameSettings): void {
    const hasProgress = save.completedMissions.length > 0 || save.scrap !== 95;
    const pads = this.input.getConnectedGamepads();
    this.root.innerHTML = `
      <div class="title-overlay">
        <div class="title-kicker">CHAPTER ONE // THE CALDERA RUN</div>
        <h1 class="title-logo">CINDERWAKE</h1>
        <p class="title-tagline">
          Salvage a burning orbital ring, outsmart a syndicate that owns your breath, and rewire a dying tug into a god-killer.
        </p>

        <div class="title-actions">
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
            EXIT TO HUB /
          </button>
        </div>

        <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <label style="font-size:12px;color:var(--text-dim);display:flex;align-items:center;gap:6px;">
            Graphics:
            <select id="title-gfx" data-testid="select-graphics">
              ${(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[])
                .map((q) => `<option value="${q}" ${settings.graphics === q ? 'selected' : ''}>${q.toUpperCase()}</option>`)
                .join('')}
            </select>
          </label>
          <button class="small" id="btn-title-tv" data-testid="btn-tv-mode">
            TV 10ft UI: ${settings.tvMode ? 'ON' : 'OFF'}
          </button>
          ${
            hasProgress
              ? `<button class="small danger" id="btn-new-save" data-testid="btn-reset-save">NEW SAVE</button>`
              : ''
          }
        </div>

        <div class="title-footer">
          <span>🎮 Controllers: ${pads.length > 0 ? `${pads.length} Connected (Twin-Stick Ready)` : 'KB+M / Touch / Plug-in Gamepad'}</span>
          <span>Story: ${save.mainStoryCompleted ? 'CHAPTER 1 COMPLETE · ENDGAME UNLOCKED' : `${save.completedMissions.length}/5 Missions`}</span>
        </div>
      </div>
    `;

    document.getElementById('btn-start')!.onclick = () => {
      this.audio.unlock();
      this.audio.playUiClick(760);
      if (save.completedMissions.length === 0 && !save.seenDialogues.includes('intro_m1')) {
        this.actions.onNavigate('hangar');
      } else {
        this.actions.onNavigate('hangar');
      }
    };
    document.getElementById('btn-title-mp')!.onclick = () => {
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
    document.getElementById('btn-title-tv')!.onclick = () => {
      settings.tvMode = !settings.tvMode;
      this.actions.onSettingsChanged();
      this.render('title', save, settings);
    };
    const resetBtn = document.getElementById('btn-new-save');
    if (resetBtn) {
      resetBtn.onclick = () => {
        if (confirm('Erase your Cinderwake save and start fresh in the Cinder-0 rustbucket?')) {
          this.actions.onResetSave();
        }
      };
    }
  }

  private renderHangar(save: SaveData, stats: ReturnType<typeof computeShipStats>, pippinBuff: boolean): void {
    const nextMission =
      STORY_MISSIONS.find((m) => !save.completedMissions.includes(m.id)) ?? ABYSSAL_RIFT_MISSION;
    const shipNames = { 1: 'CINDER-0 // RUST TUG', 2: 'CINDER-II // INTERCEPTOR', 3: 'SOLARIS SOVEREIGN // GODSHIP' };
    const readyJobs = save.foundryJobs.filter((j) => !j.claimed && Date.now() >= j.startedAt + j.durationMs).length;
    const activeJobs = save.foundryJobs.filter((j) => !j.claimed).length;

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
            <span class="res-pill" style="color:#ffd166">⚙ SCRAP: ${save.scrap}</span>
            <span class="res-pill" style="color:#3be8ff">✦ STAR-GLASS: ${save.starGlass}</span>
            <span class="res-pill" style="color:#52ffd8">❄ COOLANT: ${save.cryoCoolant}</span>
            <button class="small" id="btn-hangar-settings" data-testid="btn-settings">⚙ SETTINGS</button>
            <button class="small danger" id="btn-hangar-exit" data-testid="btn-exit">EXIT /</button>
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
              MASCOT // PIPPIN (${PIPPIN_HATS[save.equippedHat].icon} ${PIPPIN_HATS[save.equippedHat].name})
            </div>
            <p style="margin:6px 0 10px;font-size:13px;color:var(--text-dim);">
              ${
                pippinBuff
                  ? '🐾 Pippin is purring! (+8% DMG, +5 Cap Regen active!)'
                  : 'Pippin is bobbing happily around your hull. Boop him for a Lucky Capacitor buff!'
              }
            </p>
            <button class="cyan small" id="btn-pet-pippin" data-testid="btn-pet-pippin">
              ♥ PET PIPPIN (${save.pippinPetCount})
            </button>
          </div>
        </div>

        <div class="hangar-dock-nav">
          <button class="dock-btn primary" id="nav-missions" data-testid="nav-missions">
            <span>🚀 LAUNCH BAY</span>
            <span class="sub">${save.completedMissions.length}/5 Story · Abyssal · PvP</span>
          </button>
          <button class="dock-btn" id="nav-eng" data-testid="nav-engineering">
            <span>🔧 ENGINEERING GRID</span>
            <span class="sub">${stats.synergyCount} Synergies · ${stats.powerGenerated}/${stats.powerConsumed}W</span>
          </button>
          <button class="dock-btn" id="nav-foundry" data-testid="nav-foundry">
            <span>🔥 ALLOY FOUNDRY ${readyJobs > 0 ? `(★${readyJobs} READY!)` : ''}</span>
            <span class="sub">${activeJobs > 0 ? `${activeJobs} Real-Time Job(s)` : 'Craft & Dispatch Probes'}</span>
          </button>
          <button class="dock-btn" id="nav-helix" data-testid="nav-minigame">
            <span>💠 HELIX BREACH</span>
            <span class="sub">Minigame · Best Tier ${save.helixBestTier}</span>
          </button>
          <button class="dock-btn" id="nav-crew" data-testid="nav-crew">
            <span>💬 CREW & PIPPIN</span>
            <span class="sub">Sera · Orin · Maren · Hats</span>
          </button>
          <button class="dock-btn" id="nav-mp" data-testid="nav-multiplayer">
            <span>🌐 CO-OP & PVP DUEL</span>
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
      this.render('hangar', save, this.getSettingsFallback());
    };
    document.getElementById('nav-missions')!.onclick = () => this.actions.onNavigate('multiplayer');
    document.getElementById('nav-eng')!.onclick = () => this.actions.onNavigate('engineering');
    document.getElementById('nav-foundry')!.onclick = () => this.actions.onNavigate('foundry');
    document.getElementById('nav-helix')!.onclick = () => this.actions.onNavigate('minigame');
    document.getElementById('nav-crew')!.onclick = () => this.actions.onNavigate('crew');
    document.getElementById('nav-mp')!.onclick = () => this.actions.onNavigate('multiplayer');
    document.getElementById('btn-hangar-settings')!.onclick = () => this.actions.onNavigate('pause');
    document.getElementById('btn-hangar-exit')!.onclick = () => this.actions.onExitToSiteRoot();
  }

  private getSettingsFallback(): GameSettings {
    return {
      graphics: 'high',
      masterVolume: 0.78,
      musicVolume: 0.52,
      sfxVolume: 0.88,
      screenShake: 0.85,
      aimAssist: false,
      autoFireTouch: true,
      rumble: true,
      deadzone: 0.14,
      tvMode: false,
      showFps: false,
      invertY: false,
    };
  }

  private renderDialogue(save: SaveData): void {
    const sc = this.activeScene;
    if (!sc) return;

    const line = sc.lines[this.dialogueLineIdx];
    const speakerId = this.pendingChoiceReply ? this.pendingChoiceReply.speaker : line.speaker;
    const text = this.pendingChoiceReply ? this.pendingChoiceReply.text : line.text;
    const sp = SPEAKERS[speakerId];
    const showChoices = !this.pendingChoiceReply && Boolean(line.choices && line.choices.length > 0);

    this.root.innerHTML = `
      <div class="dialogue-box" style="border-color:${sp.accent}" data-testid="dialogue-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim);letter-spacing:0.14em;">${sc.title}</span>
          <button class="small" id="btn-dlg-skip" data-testid="btn-dialogue-skip">SKIP ⏭</button>
        </div>
        <div class="dialogue-top">
          <div class="dialogue-avatar" style="background:${sp.portraitBg};border-color:${sp.accent};color:#fff;">
            ${sp.monogram}
          </div>
          <div style="flex:1;">
            <div style="font-weight:800;font-size:15px;color:${sp.accent}">${sp.name}</div>
            <div style="font-size:11px;color:var(--text-dim);">${sp.role}</div>
            <div class="dialogue-text">${text}</div>
          </div>
        </div>
        ${
          showChoices
            ? `<div class="dialogue-choices">
                ${line.choices!
                  .map(
                    (c, idx) =>
                      `<button class="dlg-choice-btn" data-idx="${idx}" data-testid="dialogue-choice-${idx}">${c.text}</button>`
                  )
                  .join('')}
              </div>`
            : `<div style="display:flex;justify-content:flex-end;">
                <button class="primary" id="btn-dlg-next" data-testid="btn-dialogue-next">
                  ${this.dialogueLineIdx + 1 >= sc.lines.length ? 'CONTINUE ▶' : 'NEXT ▶'}
                </button>
              </div>`
        }
      </div>
    `;

    document.getElementById('btn-dlg-skip')!.onclick = () => {
      this.audio.playUiClick(640);
      const cb = this.onDialogueDone;
      this.activeScene = null;
      this.onDialogueDone = null;
      cb?.();
    };

    const advance = () => {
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
        const idx = Number(btn.dataset.idx);
        const choice = line.choices![idx];
        if (choice.rapport) {
          for (const [k, v] of Object.entries(choice.rapport)) {
            save.crewRapport[k as keyof SaveData['crewRapport']] += v ?? 0;
          }
        }
        if (choice.bonusScrap) save.scrap += choice.bonusScrap;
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

    if (!save.unlockedModules.includes(this.selectedModuleId)) {
      this.selectedModuleId = save.unlockedModules[0] ?? 'reactor_scrap';
    }
    const selDef = MODULE_CATALOG[this.selectedModuleId];

    // Build cells HTML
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
                : `<span style="opacity:0.35;font-size:16px;">+</span>`
            }
          </button>
        `;
      }
    }

    // Shop + Unlocked modules list
    const allModules = Object.values(MODULE_CATALOG).sort((a, b) => a.tier - b.tier);

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <div>
            <h2>🔧 ENGINEERING BAY // ${gridSize}×${gridSize} REACTOR CHASSIS (TIER ${save.chassisTier})</h2>
            <div style="font-size:12px;color:var(--text-dim);">Place adjacent Reactors, Conduits, Radiators & Weapons to unlock real physical synergies!</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="res-pill" style="color:#ffd166">⚙ ${save.scrap}</span>
            <button class="cyan small" id="btn-eng-back" data-testid="btn-back-hangar">← HANGAR</button>
          </div>
        </div>

        <div class="modal-body">
          <div class="eng-layout">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:13px;">CHASSIS GRID (Click cell to Install / Remove)</strong>
                <span class="badge mint">${stats.synergyCount} SYNERGY LINKS</span>
              </div>
              <div class="eng-grid" style="grid-template-columns: repeat(${gridSize}, 1fr);">
                ${cellsHtml}
              </div>

              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;">
                <button class="small primary" id="auto-bal" data-testid="btn-auto-balanced">⚡ Auto: Balanced</button>
                <button class="small" id="auto-brawl">💥 Brawler</button>
                <button class="small" id="auto-combo">🌀 Combo IQ</button>
                <button class="small" id="auto-sniper">☄ Precision</button>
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
              <strong style="font-size:13px;display:block;margin-bottom:8px;">MODULES & BLUEPRINTS (Select to Paint onto Grid)</strong>
              <div class="module-list">
                ${allModules
                  .map((m) => {
                    const owned = save.unlockedModules.includes(m.id);
                    const isSel = m.id === this.selectedModuleId;
                    const cost = m.unlockCost ?? 0;
                    return `
                      <div class="mod-card ${isSel ? 'active' : ''}" data-mod="${m.id}" data-testid="mod-${m.id}">
                        <div>
                          <div style="font-weight:800;font-size:13px;color:${m.color}">
                            ${m.icon} ${m.name} <span style="opacity:0.7;font-size:11px;">T${m.tier}</span>
                          </div>
                          <div style="font-size:11px;color:var(--text-dim);margin-top:2px;">${m.description}</div>
                          <div style="font-size:11px;color:#52ffd8;margin-top:2px;">Synergy: ${m.synergyText}</div>
                          <div style="font-size:10px;font-family:var(--font-mono);color:#9ab0d4;margin-top:3px;">
                            PWR ${m.powerDelta >= 0 ? `+${m.powerDelta}` : m.powerDelta}W · MASS ${m.mass}t
                          </div>
                        </div>
                        <div>
                          ${
                            owned
                              ? `<button class="small ${isSel ? 'primary' : ''}" data-select="${m.id}">${isSel ? 'SELECTED' : 'SELECT'}</button>`
                              : `<button class="small cyan" data-buy="${m.id}" ${save.scrap < cost ? 'disabled' : ''}>BUY ⚙${cost}</button>`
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
                <div class="stat-box"><span>REACTOR BUS</span><strong style="color:${stats.powerGenerated >= stats.powerConsumed ? '#34f5a4' : '#ff385c'}">${stats.powerGenerated}/${stats.powerConsumed}W</strong></div>
                <div class="stat-box"><span>HULL / SHIELD</span><strong>${stats.maxHull} / ${stats.maxShield}</strong></div>
                <div class="stat-box"><span>THRUST SPEED</span><strong>${stats.maxSpeed} m/s</strong></div>
                <div class="stat-box"><span>DMG × ROF</span><strong>${stats.damageMult}x × ${stats.fireRateMult}x</strong></div>
                <div class="stat-box"><span>COOLING / CAP</span><strong>${stats.coolingRate}/s · ${stats.maxCapacitor}</strong></div>
                <div class="stat-box"><span>PRIMARY</span><strong style="font-size:11px">${stats.primaryWeapon.replace(/_/g, ' ').toUpperCase()}</strong></div>
                <div class="stat-box"><span>TACTICAL</span><strong style="font-size:11px">${stats.secondaryWeapon.replace(/_/g, ' ').toUpperCase()}</strong></div>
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
                            ? 'Complete Mission 2 (or spend 340 Scrap) to upgrade to Mk-II 5×5 Interceptor!'
                            : 'Complete Mission 3 (or spend 680 Scrap) to ascend to Mk-III 6×6 Solaris Sovereign!'
                        }
                      </div>
                      <button class="small primary" id="btn-upgrade-chassis" ${
                        save.scrap < (save.chassisTier === 1 ? 340 : 680) ? 'disabled' : ''
                      }>
                        UPGRADE CHASSIS (⚙ ${save.chassisTier === 1 ? 340 : 680})
                      </button>
                    </div>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-eng-back')!.onclick = () => this.actions.onNavigate('hangar');

    this.root.querySelectorAll<HTMLButtonElement>('.eng-cell').forEach((cell) => {
      cell.onclick = () => {
        const gx = Number(cell.dataset.gx);
        const gy = Number(cell.dataset.gy);
        const idx = save.placedModules.findIndex((p) => p.gx === gx && p.gy === gy);
        if (idx >= 0) {
          // If clicking same module type, remove it; otherwise replace it!
          if (save.placedModules[idx].moduleId === this.selectedModuleId) {
            save.placedModules.splice(idx, 1);
            this.audio.playUiClick(420);
          } else {
            save.placedModules[idx].moduleId = this.selectedModuleId;
            this.audio.playUiClick(780);
          }
        } else {
          save.placedModules.push({
            instanceId: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            moduleId: this.selectedModuleId,
            gx,
            gy,
          });
          this.audio.playUiClick(820);
        }
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettingsFallback());
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-select]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        this.selectedModuleId = btn.dataset.select!;
        this.audio.playUiClick(660);
        this.render('engineering', save, this.getSettingsFallback());
      };
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.buy!;
        const def = MODULE_CATALOG[id];
        if (!def || save.scrap < (def.unlockCost ?? 0)) return;
        save.scrap -= def.unlockCost ?? 0;
        save.unlockedModules.push(id);
        this.selectedModuleId = id;
        this.audio.playParry();
        this.actions.onToast(`Unlocked ${def.name}! Click any grid cell to install.`);
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettingsFallback());
      };
    });

    const bindAuto = (id: string, style: 'balanced' | 'brawler' | 'combo' | 'sniper') => {
      document.getElementById(id)!.onclick = () => {
        save.placedModules = autoOptimizeLoadout(save.chassisTier, save.unlockedModules, style);
        this.audio.playParry();
        this.actions.onToast(`Auto-optimized grid for ${style.toUpperCase()} synergies!`);
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettingsFallback());
      };
    };
    bindAuto('auto-bal', 'balanced');
    bindAuto('auto-brawl', 'brawler');
    bindAuto('auto-combo', 'combo');
    bindAuto('auto-sniper', 'sniper');

    const upgBtn = document.getElementById('btn-upgrade-chassis');
    if (upgBtn) {
      upgBtn.onclick = () => {
        const cost = save.chassisTier === 1 ? 340 : 680;
        if (save.scrap < cost) return;
        save.scrap -= cost;
        save.chassisTier = (save.chassisTier + 1) as 2 | 3;
        this.audio.playParry();
        this.actions.onToast(`Chassis upgraded to Tier ${save.chassisTier}! Look at your ship in the Hangar!`);
        this.actions.onSaveChanged();
        this.render('engineering', save, this.getSettingsFallback());
      };
    }
  }

  private renderFoundry(save: SaveData): void {
    const draw = () => {
      const now = Date.now();
      const activeJobs = save.foundryJobs.filter((j) => !j.claimed);

      this.root.innerHTML = `
        <div class="station-modal">
          <div class="modal-header">
            <div>
              <h2>🔥 ALLOY FOUNDRY // REAL-WORLD TIME FABRICATION</h2>
              <div style="font-size:12px;color:var(--text-dim);">Jobs run on real wall-clock time—even while you fly missions or close the browser! Spend Cryo-Coolant or beat Helix Breach to rush.</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <span class="res-pill" style="color:#ffd166">⚙ ${save.scrap}</span>
              <span class="res-pill" style="color:#3be8ff">✦ ${save.starGlass}</span>
              <span class="res-pill" style="color:#52ffd8">❄ ${save.cryoCoolant}</span>
              <button class="cyan small" id="btn-f-back" data-testid="btn-back-hangar">← HANGAR</button>
            </div>
          </div>

          <div class="modal-body">
            <h3 style="margin-top:0;">ACTIVE FOUNDRY QUEUE (${activeJobs.length})</h3>
            ${
              activeJobs.length === 0
                ? `<div class="card" style="margin-bottom:18px;color:var(--text-dim);">No active real-time fabrication jobs. Queue an alloy forge, probe dispatch, or Black-Box decryption below!</div>`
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
                          <div class="card ${ready ? 'done' : 'highlight'}">
                            <strong>${rec?.name ?? job.recipeId}</strong>
                            <div style="font-size:12px;color:var(--text-dim);">${rec?.rewardText ?? ''}</div>
                            <div class="bar-track"><div class="bar-fill ${ready ? 'hull-fill' : 'cap-fill'}" style="width:${pct}%;background:${ready ? '#34f5a4' : ''}"></div></div>
                            <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px;">
                              <span>${ready ? 'COMPLETE!' : `${mm}:${String(ss).padStart(2, '0')} remaining`}</span>
                              ${
                                ready
                                  ? `<button class="small primary" data-claim="${job.id}" data-testid="btn-claim-${job.id}">CLAIM REWARD</button>`
                                  : `<button class="small cyan" data-rush="${job.id}" ${save.cryoCoolant <= 0 ? 'disabled' : ''}>❄ RUSH (-90s)</button>`
                              }
                            </div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
            }

            <h3>AVAILABLE BLUEPRINTS & PROBES</h3>
            <div class="card-grid">
              ${FOUNDRY_RECIPES.map((r) => {
                const alreadyOwned =
                  (r.rewardModuleId && save.unlockedModules.includes(r.rewardModuleId)) ||
                  (r.rewardHatId && save.unlockedHats.includes(r.rewardHatId));
                const inProgress = activeJobs.some((j) => j.recipeId === r.id);
                const canAfford = save.scrap >= r.costScrap && save.starGlass >= r.costStarGlass;
                return `
                  <div class="card ${alreadyOwned ? 'done' : ''}">
                    <div style="display:flex;justify-content:space-between;">
                      <span class="badge amber">${r.category.toUpperCase()}</span>
                      <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim);">⏱ ${Math.floor(r.durationSec / 60)}m ${r.durationSec % 60}s</span>
                    </div>
                    <strong>${r.name}</strong>
                    <div style="font-size:12px;color:var(--text-dim);">${r.description}</div>
                    <div style="font-size:12px;color:#52ffd8;">${r.rewardText}</div>
                    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:8px;">
                      <span style="font-family:var(--font-mono);font-size:12px;">⚙${r.costScrap} ${r.costStarGlass > 0 ? `· ✦${r.costStarGlass}` : ''}</span>
                      <button class="small ${alreadyOwned ? '' : 'primary'}" data-start-rec="${r.id}" data-testid="btn-foundry-${r.id}" ${alreadyOwned || inProgress || !canAfford ? 'disabled' : ''}>
                        ${alreadyOwned ? 'UNLOCKED' : inProgress ? 'IN PROGRESS' : 'START JOB'}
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
          draw();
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
          draw();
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
            if (rec.rewardModuleId && !save.unlockedModules.includes(rec.rewardModuleId)) {
              save.unlockedModules.push(rec.rewardModuleId);
            }
            if (rec.rewardHatId && !save.unlockedHats.includes(rec.rewardHatId)) {
              save.unlockedHats.push(rec.rewardHatId);
              save.equippedHat = rec.rewardHatId;
            }
            if (rec.rewardLoreId && !save.loreUnlocked.includes(rec.rewardLoreId)) {
              save.loreUnlocked.push(rec.rewardLoreId);
            }
            this.audio.playParry();
            this.actions.onToast(`Claimed: ${rec.rewardText}!`);
          }
          this.actions.onSaveChanged();
          draw();
        };
      });
    };

    draw();
    this.foundryInterval = window.setInterval(draw, 1000);
  }

  private renderCrew(save: SaveData): void {
    const crewIds = ['sera', 'orin', 'maren', 'pippin'] as const;
    const sp = SPEAKERS[this.selectedCrew];
    const chatterList = CREW_LOUNGE_CHATTER[this.selectedCrew].filter(
      (c) => c.unlockMissionIndex <= save.completedMissions.length
    );
    const activeChat = chatterList[chatterList.length - 1] ?? CREW_LOUNGE_CHATTER[this.selectedCrew][0];

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <h2>💬 CREW LOUNGE & PIPPIN'S WARDROBE</h2>
          <button class="cyan small" id="btn-crew-back" data-testid="btn-back-hangar">← HANGAR</button>
        </div>
        <div class="modal-body">
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
            ${crewIds
              .map((cid) => {
                const p = SPEAKERS[cid];
                return `<button class="${this.selectedCrew === cid ? 'primary' : ''}" data-crew="${cid}" data-testid="crew-${cid}">
                  ${p.monogram} ${p.name.split(' ')[0]} · ♥${save.crewRapport[cid]}
                </button>`;
              })
              .join('')}
          </div>

          <div class="card highlight" style="margin-bottom:18px;border-color:${sp.accent}">
            <div class="dialogue-top">
              <div class="dialogue-avatar" style="background:${sp.portraitBg};border-color:${sp.accent};">${sp.monogram}</div>
              <div style="flex:1;">
                <strong style="font-size:17px;color:${sp.accent}">${sp.name}</strong>
                <div style="font-size:12px;color:var(--text-dim);margin-bottom:10px;">${sp.role} · Rapport Lv.${save.crewRapport[this.selectedCrew]}</div>
                ${activeChat.lines.map((l) => `<p style="margin:0 0 8px;line-height:1.5;">${l}</p>`).join('')}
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
                                ${h.icon} ${h.name} ${unlocked ? (eq ? '✓' : '') : '(Locked)'}
                              </button>`;
                            })
                            .join('')}
                        </div>
                      </div>`
                    : activeChat.choice
                      ? `<button class="small cyan" id="btn-crew-reply">${activeChat.choice.text}</button>`
                      : ''
                }
              </div>
            </div>
          </div>

          <h3>DECRYPTED RING LORE ARCHIVE (${save.loreUnlocked.length}/${Object.keys(LORE_ENTRIES).length})</h3>
          <div class="card-grid">
            ${save.loreUnlocked
              .map((lid) => {
                const entry = LORE_ENTRIES[lid];
                if (!entry) return '';
                return `<div class="card"><strong style="color:var(--accent-cyan);font-size:13px;">${entry.title}</strong><div style="font-size:12px;color:var(--text-dim);line-height:1.45;">${entry.body}</div></div>`;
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
        this.render('crew', save, this.getSettingsFallback());
      };
    });
    const petBtn = document.getElementById('btn-crew-pet');
    if (petBtn) {
      petBtn.onclick = () => {
        this.actions.onPetPippin();
        this.render('crew', save, this.getSettingsFallback());
      };
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-hat]').forEach((b) => {
      b.onclick = () => {
        save.equippedHat = b.dataset.hat as PippinHatId;
        this.audio.playPippinChirp(true);
        this.actions.onSaveChanged();
        this.render('crew', save, this.getSettingsFallback());
      };
    });
    const replyBtn = document.getElementById('btn-crew-reply');
    if (replyBtn && activeChat.choice) {
      replyBtn.onclick = () => {
        save.crewRapport[this.selectedCrew] += 1;
        this.audio.playUiClick(780);
        this.actions.onToast(`${sp.name.split(' ')[0]}: "${activeChat.choice!.replyText}"`);
        this.actions.onSaveChanged();
        this.render('crew', save, this.getSettingsFallback());
      };
    }
  }

  private renderMinigame(save: SaveData): void {
    this.helixTierToPlay = Math.max(1, Math.min(12, save.helixBestTier + 1));

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <div>
            <h2>💠 ORIN'S HELIX BREACH // SIGNAL-ROUTING MINIGAME</h2>
            <div style="font-size:12px;color:var(--text-dim);">Rotate conduits in real time to guide the live Data Pulse from IN → OUT! Captures Scrap, speeds up Foundry jobs & unlocks Black-Market gear.</div>
          </div>
          <button class="cyan small" id="btn-mg-back" data-testid="btn-back-hangar">← HANGAR</button>
        </div>
        <div class="modal-body">
          <div class="helix-wrap">
            <div>
              <canvas id="helix-canvas" data-testid="helix-canvas"></canvas>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
                <button class="primary" id="btn-hx-start" data-testid="btn-helix-start">▶ START TIER ${this.helixTierToPlay}</button>
                <button class="cyan" id="btn-hx-launch" data-testid="btn-helix-launch">⚡ LAUNCH / SPEED BOOST</button>
                <button id="btn-hx-emp" data-testid="btn-helix-emp">❄ EMP FREEZE [E]</button>
                <button class="small" id="btn-hx-prev">◀ Tier -</button>
                <button class="small" id="btn-hx-next">Tier + ▶</button>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="card highlight">
                <strong>BREACHER PROGRESSION</strong>
                <div style="font-family:var(--font-mono);font-size:13px;">
                  Best Security Tier: <strong>${save.helixBestTier} / 12</strong><br/>
                  High Score: <strong>${save.helixBestScore}</strong>
                </div>
                <div style="font-size:12px;color:var(--text-dim);line-height:1.45;">
                  • <strong>Tier 1+</strong>: +Scrap & speeds up ALL Foundry jobs by 45–200s!<br/>
                  • <strong>Tier 2</strong>: Unlocks Pippin's Welder Goggles 🥽<br/>
                  • <strong>Tier 3</strong>: Unlocks Orin's Legendary <strong>Ghost-Overclock Chip</strong>!<br/>
                  • <strong>Tier 5</strong>: Unlocks Pippin's Cozy Thermal Scarf 🧣
                </div>
              </div>
              ${
                this.helixLastResult
                  ? `<div class="card ${this.helixLastResult.success ? 'done' : ''}" data-testid="helix-result">
                      <strong style="color:${this.helixLastResult.success ? '#34f5a4' : '#ff4d6d'}">
                        ${this.helixLastResult.success ? `BREACH SUCCESSFUL (TIER ${this.helixLastResult.tier})!` : 'SIGNAL LOST / TRACE LOCKED'}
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
                <strong style="font-size:12px;">CONTROLS</strong>
                <div style="font-size:12px;color:var(--text-dim);">
                  • Click / Tap any conduit tile to rotate 90°<br/>
                  • Keyboard / Gamepad: Arrows/D-Pad + Space/A to rotate, E/B for EMP Freeze, F to Launch Early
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
        if (res.tier >= 2 && !save.unlockedHats.includes('goggles')) {
          save.unlockedHats.push('goggles');
          this.actions.onToast("Unlocked Pippin's Welder Goggles! 🥽");
        }
        if (res.tier >= 3 && !save.unlockedModules.includes('ai_ghost_cloak')) {
          save.unlockedModules.push('ai_ghost_cloak');
          this.actions.onToast("Unlocked Orin's Legendary Ghost-Overclock Chip!");
        }
        if (res.tier >= 5 && !save.unlockedHats.includes('scarf')) {
          save.unlockedHats.push('scarf');
          this.actions.onToast("Unlocked Pippin's Cozy Thermal Scarf! 🧣");
        }
      }
      if (res.foundrySpeedupSec > 0) {
        for (const job of save.foundryJobs) {
          if (!job.claimed) job.startedAt -= res.foundrySpeedupSec * 1000;
        }
      }
      this.actions.onSaveChanged();
      this.render('minigame', save, this.getSettingsFallback());
    });

    const startCurrent = () => {
      this.helixLastResult = null;
      this.audio.setMood('minigame', 0.6);
      this.helixGame?.start(this.helixTierToPlay);
    };

    document.getElementById('btn-mg-back')!.onclick = () => {
      this.helixGame?.stop();
      this.actions.onNavigate('hangar');
    };
    document.getElementById('btn-hx-start')!.onclick = startCurrent;
    document.getElementById('btn-hx-launch')!.onclick = () => this.helixGame?.launchOrBoost();
    document.getElementById('btn-hx-emp')!.onclick = () => this.helixGame?.triggerEmpFreeze();
    document.getElementById('btn-hx-prev')!.onclick = () => {
      this.helixTierToPlay = Math.max(1, this.helixTierToPlay - 1);
      document.getElementById('btn-hx-start')!.textContent = `▶ START TIER ${this.helixTierToPlay}`;
    };
    document.getElementById('btn-hx-next')!.onclick = () => {
      this.helixTierToPlay = Math.min(12, Math.max(1, save.helixBestTier + 1, this.helixTierToPlay + 1));
      document.getElementById('btn-hx-start')!.textContent = `▶ START TIER ${this.helixTierToPlay}`;
    };

    // Auto-start Tier board cleanly so the player immediately sees an alive interactive circuit!
    startCurrent();
  }

  private renderMultiplayer(save: SaveData, stats: ReturnType<typeof computeShipStats>): void {
    const pads = this.input.getConnectedGamepads();
    const peers = Array.from(this.net.peers.values());

    this.root.innerHTML = `
      <div class="station-modal">
        <div class="modal-header">
          <div>
            <h2>🚀 LAUNCH BAY // STORY, CO-OP & PVP ARENA</h2>
            <div style="font-size:12px;color:var(--text-dim);">Fly Solo with Pippin, Couch Co-op with a friend (Resonance Tether!), Online WebRTC Co-op, or PvP Build Duels.</div>
          </div>
          <button class="cyan small" id="btn-mp-back" data-testid="btn-back-hangar">← HANGAR</button>
        </div>

        <div class="modal-body">
          <div class="card-grid" style="margin-bottom:20px;">
            <div class="card ${this.input.couchCoopEnabled ? 'highlight' : ''}">
              <span class="badge amber">LOCAL COUCH CO-OP</span>
              <strong>2-Player Shared-Screen Co-op</strong>
              <div style="font-size:12px;color:var(--text-dim);">
                P1: KB+M or Pad 1 · P2: Pad 2 (or Pad 1 if P1 uses KB+M, or IJKL fallback).<br/>
                Connected Gamepads: <strong>${pads.length}</strong><br/>
                Includes Resonance Tether beam, Cross-Combos & Escape Pod Revives!
              </div>
              <button class="${this.input.couchCoopEnabled ? 'primary' : 'cyan'}" id="btn-toggle-couch" data-testid="btn-couch-coop">
                ${this.input.couchCoopEnabled ? '✓ COUCH CO-OP ACTIVE' : 'ENABLE COUCH CO-OP'}
              </button>
            </div>

            <div class="card ${this.net.isConnected ? 'done' : ''}">
              <span class="badge">ONLINE WEBRTC (TRYSTERO)</span>
              <strong>Online Co-op & PvP Room</strong>
              <div style="font-size:12px;color:var(--text-dim);">
                Status: <strong>${this.net.statusText}</strong><br/>
                Peers in room: <strong>${peers.length}</strong> ${peers.map((p) => `(${p.callsign})`).join(' ')}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <input type="text" id="mp-room-code" value="${this.net.roomCode || this.net.generateRoomCode()}" style="width:118px;" aria-label="Room Code" />
                <select id="mp-mode" aria-label="Multiplayer Mode">
                  <option value="coop" ${this.net.mode === 'coop' ? 'selected' : ''}>CO-OP</option>
                  <option value="pvp" ${this.net.mode === 'pvp' ? 'selected' : ''}>PVP DUEL</option>
                </select>
                ${
                  this.net.isConnected
                    ? `<button class="small danger" id="btn-mp-leave">LEAVE</button>`
                    : `<button class="small cyan" id="btn-mp-host" data-testid="btn-webrtc-host">HOST</button>
                       <button class="small" id="btn-mp-join" data-testid="btn-webrtc-join">JOIN</button>`
                }
              </div>
            </div>

            <div class="card highlight">
              <span class="badge mint">PVP ARENA // TEST YOUR BUILD</span>
              <strong>Caldera Proving Ring (${save.pvpWins} Wins)</strong>
              <div style="font-size:12px;color:var(--text-dim);">
                Pit your engineered ship build against an Apex AI Duelist, a local couch rival, or an online WebRTC opponent!
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;">
                <button class="small primary" id="btn-pvp-bot" data-testid="btn-pvp-bot">⚔ DUEL APEX BOT</button>
                <button class="small cyan" id="btn-pvp-local" data-testid="btn-pvp-local">🎮 1v1 COUCH PVP</button>
                ${
                  this.net.isConnected && peers.length > 0
                    ? `<button class="small primary" id="btn-pvp-online">🌐 ONLINE PVP</button>`
                    : ''
                }
              </div>
            </div>
          </div>

          <h3>CHAPTER 1 CAMPAIGN & ENDGAME SECTORS</h3>
          <div class="card-grid">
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
                  <div style="font-size:11px;font-family:var(--font-mono);color:#ffd166;">Reward: ⚙${m.rewardScrap} · ✦${m.rewardStarGlass}</div>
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
              <button class="small cyan" id="btn-launch-abyssal" data-testid="btn-mission-abyssal" ${save.endgameUnlocked ? '' : 'disabled'}>
                ${save.endgameUnlocked ? '▶ ENTER ABYSSAL RIFT' : 'COMPLETE CHAPTER 1 TO UNLOCK'}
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
      this.render('multiplayer', save, this.getSettingsFallback());
    };

    const hostBtn = document.getElementById('btn-mp-host');
    const joinBtn = document.getElementById('btn-mp-join');
    const leaveBtn = document.getElementById('btn-mp-leave');
    if (hostBtn) {
      hostBtn.onclick = () => {
        const code = (document.getElementById('mp-room-code') as HTMLInputElement).value;
        const m = (document.getElementById('mp-mode') as HTMLSelectElement).value as NetMode;
        this.net.join(code, m, 'Host-Cinder', stats, true);
        this.actions.onToast(`Hosting WebRTC room ${this.net.roomCode}! Share code with friends.`);
        this.render('multiplayer', save, this.getSettingsFallback());
      };
    }
    if (joinBtn) {
      joinBtn.onclick = () => {
        const code = (document.getElementById('mp-room-code') as HTMLInputElement).value;
        const m = (document.getElementById('mp-mode') as HTMLSelectElement).value as NetMode;
        this.net.join(code, m, 'Wing-Pilot', stats, false);
        this.actions.onToast(`Joining WebRTC room ${this.net.roomCode}...`);
        this.render('multiplayer', save, this.getSettingsFallback());
      };
    }
    if (leaveBtn) {
      leaveBtn.onclick = () => {
        this.net.leave();
        this.render('multiplayer', save, this.getSettingsFallback());
      };
    }

    document.getElementById('btn-pvp-bot')!.onclick = () => {
      this.actions.onPlayStory(PVP_ARENA_MISSION.id, { pvpMode: 'bot' });
    };
    document.getElementById('btn-pvp-local')!.onclick = () => {
      this.input.couchCoopEnabled = true;
      this.actions.onPlayStory(PVP_ARENA_MISSION.id, { pvpMode: 'local', couchCoop: true });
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
        if (this.net.isConnected && this.net.isHost) {
          this.net.broadcastMatchStart(id, 'coop');
        }
        this.actions.onPlayStory(id, { couchCoop: this.input.couchCoopEnabled });
      };
    });

    const aby = document.getElementById('btn-launch-abyssal');
    if (aby) {
      aby.onclick = () => {
        if (this.net.isConnected && this.net.isHost) {
          this.net.broadcastMatchStart(ABYSSAL_RIFT_MISSION.id, 'coop');
        }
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
          <h2>⚙ ${inCombat ? 'PAUSED // TACTICAL OPTIONS' : 'SETTINGS & SYSTEM'}</h2>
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
              <button class="small" id="set-tv">TV 10ft Scale: ${settings.tvMode ? 'ON' : 'OFF'}</button>
              <button class="small" id="set-fps">FPS Counter: ${settings.showFps ? 'ON' : 'OFF'}</button>
            </div>
          </div>

          <div class="card">
            <strong>AUDIO & GAME FEEL</strong>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              Master Volume (${Math.round(settings.masterVolume * 100)}%)
              <input type="range" id="set-vol" min="0" max="1" step="0.05" value="${settings.masterVolume}" />
            </label>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              Music Volume (${Math.round(settings.musicVolume * 100)}%)
              <input type="range" id="set-mus" min="0" max="1" step="0.05" value="${settings.musicVolume}" />
            </label>
            <label style="display:flex;justify-content:space-between;font-size:13px;">
              Screen Shake (${Math.round(settings.screenShake * 100)}%)
              <input type="range" id="set-shake" min="0" max="1" step="0.05" value="${settings.screenShake}" />
            </label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="small" id="set-aim">Aim Assist: ${settings.aimAssist ? 'ON' : 'OFF'}</button>
              <button class="small" id="set-rumble">Controller Rumble: ${settings.rumble ? 'ON' : 'OFF'}</button>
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
              <button class="danger" id="btn-pause-exit" data-testid="btn-exit">EXIT TO /</button>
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
    (document.getElementById('set-mus') as HTMLInputElement).oninput = (e) => {
      settings.musicVolume = Number((e.target as HTMLInputElement).value);
      this.actions.onSettingsChanged();
    };
    (document.getElementById('set-shake') as HTMLInputElement).oninput = (e) => {
      settings.screenShake = Number((e.target as HTMLInputElement).value);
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
    const abortBtn = document.getElementById('btn-abort');
    if (abortBtn) abortBtn.onclick = () => this.actions.onAbortMission();
    document.getElementById('btn-pause-exit')!.onclick = () => this.actions.onExitToSiteRoot();
  }

  private renderPostMission(save: SaveData): void {
    const s = this.lastSummary;
    const isWin = s?.victory ?? false;
    const justFinishedStory = s?.missionId === 'm5_cinderwake' && isWin;

    this.root.innerHTML = `
      <div class="title-overlay" style="max-width:660px;" data-testid="${isWin ? 'screen-victory' : 'screen-gameover'}">
        <div class="title-kicker">${
          justFinishedStory
            ? '★ CHAPTER ONE MAIN STORY COMPLETED ★'
            : s?.isPvp
              ? 'CALDERA ARENA RESULT'
              : isWin
                ? 'CONTRACT COMPLETE'
                : 'HULL BREACHED — EMERGENCY TOW'
        }</div>
        <h2 style="font-size:36px;margin:0 0 10px;color:${isWin ? '#34f5a4' : '#ff4d6d'}">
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
        ${
          justFinishedStory
            ? `<p style="color:#ffd166;font-weight:700;margin:0 0 14px;" data-testid="story-complete-banner">
                MAIN STORY COMPLETED! ARCHON-IX IS SHATTERED. ABYSSAL RIFT ENDGAME & PIPPIN'S SOVEREIGN CROWN UNLOCKED!
              </p>`
            : ''
        }

        <div class="stat-grid" style="margin:18px 0;text-align:left;">
          <div class="stat-box"><span>HOSTILES DESTROYED</span><strong>${s?.kills ?? 0}</strong></div>
          <div class="stat-box"><span>PARRIES / COMBOS</span><strong>${s?.parries ?? 0} / ${s?.combos ?? 0}</strong></div>
          <div class="stat-box"><span>SCRAP SALVAGED</span><strong style="color:#ffd166">+${s?.scrapEarned ?? 0}</strong></div>
          <div class="stat-box"><span>STAR-GLASS / COOLANT</span><strong style="color:#3be8ff">+${s?.starGlassEarned ?? 0} / +${s?.coolantEarned ?? 0}</strong></div>
        </div>

        <div class="title-actions" style="margin-bottom:0;">
          <button class="primary" id="btn-post-hangar" data-testid="btn-return-hangar">RETURN TO BRIMSTONE LADY</button>
          ${
            !isWin && s
              ? `<button class="cyan" id="btn-post-retry" data-testid="btn-retry-mission">↻ RETRY MISSION</button>`
              : ''
          }
        </div>
      </div>
    `;

    document.getElementById('btn-post-hangar')!.onclick = () => this.actions.onNavigate('hangar');
    const retry = document.getElementById('btn-post-retry');
    if (retry && s) {
      retry.onclick = () => this.actions.onPlayStory(s.missionId);
    }
  }
}

export { clearOwnSave };
