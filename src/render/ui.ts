import {
  BOSS_RELICS,
  CHARMS,
  HEARTH_TIERS,
  RIFT_MUTATORS,
  RUNES,
  WEAPONS,
  type CharmId,
  type RelicId,
  type RiftMutatorId,
  type RuneId,
  type SettingsData,
  type WeaponId,
} from '../config';
import type { InputManager } from '../core/input';
import { getSaveSizeBytes } from '../core/storage';
import { CROPS, DEFENSES } from '../entities/homestead';
import { PET_ELEMENT_LABEL, type PetBattleState, type PetMoveKind } from '../entities/petBattle';
import { PET_META } from '../entities/pets';
import type {
  CropId,
  DefenseKind,
  DefenseNode,
  EnemyEntity,
  FarmPlot,
  InventoryState,
  PetEntity,
  PlayerEntity,
  StoryState,
  TileKind,
} from '../entities/types';
import type { WebRTCMultiplayer } from '../net/multiplayer';
import {
  formatRank,
  getCardById,
  getCardScores,
  getElementDelta,
  previewCellCaptures,
  SIGIL_CARDS,
  type CardElement,
  type CardMatchState,
} from '../systems/cardGame';
import { BESTIARY_ENTRIES, REACTION_CODEX } from '../systems/codex';
import { getBossRushMedal, PVP_CHAMPIONS, PVP_MODIFIERS, type PvpMatchState, type PvpModifierId } from '../systems/pvp';
import { getDiegeticHint, getResolvedAnomalyCount } from '../world/story';
import { CRUCIBLE_CENTER, LORE_ENTRIES, type WorldLandmark } from '../world/worldGen';
import type { SpriteAtlas } from './atlas';

export type ModalKind =
  | null
  | 'title'
  | 'map'
  | 'forge'
  | 'cook'
  | 'pets'
  | 'defense'
  | 'cards'
  | 'pvp'
  | 'pvp_result'
  | 'coop'
  | 'codex'
  | 'rift'
  | 'pause'
  | 'ending';

export interface UIActions {
  startOrContinue: (forceNew?: boolean) => void;
  closeModal: () => void;
  openModal: (m: ModalKind) => void;
  toggleFullscreen: () => void;
  exitToRoot: () => void;
  fastTravelTo: (x: number, y: number, label: string) => void;
  selectForgePlayer: (slot: number) => void;
  equipWeapon: (id: WeaponId, slotIdx?: 0 | 1) => void;
  upgradeWeapon: (id: WeaponId) => void;
  toggleRune: (id: RuneId) => void;
  unlockRune: (id: RuneId) => void;
  forgeOrEquipCharm: (id: CharmId) => void;
  equipRelic: (id: RelicId) => void;
  upgradeHearth: () => void;
  cookRecipe: (r: 'stew' | 'loaf' | 'fire_oil' | 'frost_oil' | 'storm_oil' | 'flask') => void;
  plantCrop: (plotId: string, crop: CropId) => void;
  waterAllCrops: () => void;
  harvestAllCrops: () => void;
  harvestSingleCrop: (plotId: string) => void;
  petAction: (
    petId: string,
    act: 'pet' | 'feed' | 'train_pow' | 'train_agi' | 'train_foc' | 'activate' | 'station' | 'adopt' | 'spar'
  ) => void;
  petBattleMove: (move: PetMoveKind) => void;
  petBattleSwitch: (nextPetId: string) => void;
  nextPetCupBout: () => void;
  startPetCup: (petId: string, tier: 1 | 2 | 3) => void;
  closePetBattle: () => void;
  selectDefenseNode: (nodeId: string) => void;
  buildDefense: (nodeId: string, kind: DefenseKind) => void;
  upgradeDefense: (nodeId: string) => void;
  demolishDefense: (nodeId: string) => void;
  repairAllDefenses: () => void;
  reinforceBarricades: () => void;
  startSiege: (endless: boolean) => void;
  startCardMatch: (mode: 'ai' | 'local2p' | 'online_pvp', diff: 1 | 2 | 3, challengerName?: string, isSuddenDeath?: boolean) => void;
  toggleDeckCard: (cardId: string) => void;
  selectCardHand: (idx: number) => void;
  playCardCell: (cellIdx: number) => void;
  claimCardPrize: (cardId: string) => void;
  closeCardMatch: () => void;
  distillCard: (cardId: string) => void;
  startPvp: (mode: 'ai_duel' | 'local_pvp', champId?: string) => void;
  setPvpModifier: (mod: PvpModifierId) => void;
  startBossRush: () => void;
  rematchPvp: () => void;
  stopPvp: () => void;
  addLocalPlayer: () => void;
  removeLastLocalPlayer: () => void;
  toggleP2AiCompanion: () => void;
  hostWebRTC: (code: string) => void;
  joinWebRTC: (code: string) => void;
  leaveWebRTC: () => void;
  launchRift: () => void;
  pickRiftBoon: (boonId: string) => void;
  chooseEnding: (choice: 'rekindle' | 'cinder_crown') => void;
  updateSetting: <K extends keyof SettingsData>(k: K, v: SettingsData[K]) => void;
  manualSave: () => void;
  resetSave: () => void;
  onFocusTick?: () => void;
}

export interface UISnapshot {
  modal: ModalKind;
  hasSave: boolean;
  nearOakhaven?: boolean;
  biomeTitle: string;
  timeOfDayLabel: string;
  players: PlayerEntity[];
  aiPartnerActive?: boolean[];
  selectedForgeSlot: number;
  pets: PetEntity[];
  petBattle: PetBattleState | null;
  activeBoss: EnemyEntity | null;
  hearthHp: number;
  hearthMaxHp: number;
  raidersRemaining?: number;
  activeRiftBoons?: string[];
  activeRiftMutators?: RiftMutatorId[];
  activeRiftEnemies?: number;
  pendingRiftDraft?: string[] | null;
  inventory: InventoryState;
  story: StoryState;
  farmPlots: FarmPlot[];
  defenseNodes: DefenseNode[];
  selectedDefenseNodeId: string | null;
  cardDeck: string[];
  cardMatch: CardMatchState | null;
  pvp: PvpMatchState;
  pvpSummary?: {
    title: string;
    subtitle: string;
    won: boolean;
    mode: 'ai_duel' | 'local_pvp' | 'online_pvp' | 'boss_rush';
    modifierLabel: string;
    medalLabel?: string;
    medalColor?: string;
    rewardText?: string;
    matchParries?: number;
    matchShadowSteps?: number;
    matchSynergies?: number;
    wardenScores?: Array<{ name: string; weapon: string; kos: number; rounds: number }>;
  } | null;
  pvpOpponentNames?: string;
  pvpOpponents?: Array<{ name: string; hp: number; maxHp: number; poise: number; maxPoise: number }>;
  net: WebRTCMultiplayer;
  settings: SettingsData;
  toastText: string;
  bossBarkText: string;
  interactPill: { x: number; y: number; text: string } | null;
  fps: number;
  tiles: TileKind[];
  exploredChunks?: Set<number>;
  landmarks: WorldLandmark[];
}

const EL_ICON: Record<CardElement, string> = {
  none: '',
  fire: '🔥',
  water: '💧',
  frost: '❄️',
  blight: '✦',
};

const JOURNAL_TABS: Array<{ id: ModalKind; label: string }> = [
  { id: 'forge', label: '⚒ Forge & Pack' },
  { id: 'cook', label: '🍲 Kettle & Farm' },
  { id: 'pets', label: '🐾 Hearth-Kin' },
  { id: 'defense', label: '🏰 Base Defense' },
  { id: 'cards', label: '🃏 Sigil-Board' },
  { id: 'pvp', label: '⚔ Crucible PvP' },
  { id: 'coop', label: '👥 Co-op' },
  { id: 'codex', label: '📖 Field Codex' },
];

export class GameUI {
  private hudRoot: HTMLElement;
  private modalRoot: HTMLElement;
  private bannerEl: HTMLElement;
  private actions: UIActions;
  private input: InputManager;
  private atlas: SpriteAtlas;
  private lastHudStamp = '';
  private lastHudLayoutKey = '';
  private lastModalKey = '';
  private lastRenderedModal: ModalKind = null;
  private gpFocusIdx = 0;
  private selectedSeed: CropId = 'sunberry';
  private forgeTab: 'all' | 'weapons' | 'charms' | 'runes' | 'relics' = 'weapons';
  private touchPreviewCell: number | null = null;
  private confirmResetSave = false;
  private defaultRoomCode = `HEARTH-${Math.floor(100 + Math.random() * 900)}`;

  constructor(
    hudRoot: HTMLElement,
    modalRoot: HTMLElement,
    bannerEl: HTMLElement,
    actions: UIActions,
    input: InputManager,
    atlas: SpriteAtlas
  ) {
    this.hudRoot = hudRoot;
    this.modalRoot = modalRoot;
    this.bannerEl = bannerEl;
    this.actions = actions;
    this.input = input;
    this.atlas = atlas;
  }

  invalidateModal(): void {
    this.lastModalKey = '';
  }

  // 100% True 2D Spatial Controller / Gamepad Menu Navigation across Title, 3x3 Sigil-Board, SVG Blueprint & Sliders!
  handleGamepadNav(ev: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'cancel'): void {
    const controls = Array.from(
      this.modalRoot.querySelectorAll<HTMLElement>('button:not(:disabled):not(.ai-preview), input[type="range"], [data-sel-node]')
    ).filter((el) => el.getBoundingClientRect().width > 0);
    if (controls.length === 0) return;

    if (ev === 'cancel') {
      const closeBtn = this.modalRoot.querySelector<HTMLButtonElement>('#modal-close');
      if (closeBtn) closeBtn.click();
      return;
    }

    const curIdx = Math.min(this.gpFocusIdx, controls.length - 1);
    const curEl = controls[curIdx] ?? controls[0];

    // Allow D-pad Left/Right to smoothly adjust range sliders in Pause/Settings!
    if (curEl instanceof HTMLInputElement && curEl.type === 'range' && (ev === 'left' || ev === 'right')) {
      const step = parseFloat(curEl.step || '0.05');
      const min = parseFloat(curEl.min || '0');
      const max = parseFloat(curEl.max || '1');
      const nextVal = Math.max(min, Math.min(max, parseFloat(curEl.value) + (ev === 'right' ? step : -step)));
      curEl.value = nextVal.toFixed(2);
      curEl.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    if (ev === 'confirm') {
      if (
        this.input.activeDevice === 'keyboard' &&
        this.lastRenderedModal !== 'title' &&
        !this.modalRoot.querySelector('.gp-focus')
      ) {
        const primaryIdx = controls.findIndex((b) => b.classList.contains('btn-primary'));
        this.gpFocusIdx = primaryIdx >= 0 ? primaryIdx : 0;
        this.actions.onFocusTick?.();
        this.applyGamepadFocus(controls);
        return;
      }
      curEl?.click();
      return;
    }

    // 2D Spatial Nearest-Neighbor Directional Focus using real viewport bounding boxes!
    const cr = curEl.getBoundingClientRect();
    const cx = cr.left + cr.width * 0.5;
    const cy = cr.top + cr.height * 0.5;
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let i = 0; i < controls.length; i++) {
      if (i === curIdx) continue;
      const r = controls[i].getBoundingClientRect();
      const tx = r.left + r.width * 0.5;
      const ty = r.top + r.height * 0.5;
      const dx = tx - cx;
      const dy = ty - cy;
      let primary = 0;
      let cross = 0;
      if (ev === 'right') {
        if (dx <= 6) continue;
        primary = dx;
        cross = Math.abs(dy);
      } else if (ev === 'left') {
        if (dx >= -6) continue;
        primary = -dx;
        cross = Math.abs(dy);
      } else if (ev === 'down') {
        if (dy <= 6) continue;
        primary = dy;
        cross = Math.abs(dx);
      } else {
        if (dy >= -6) continue;
        primary = -dy;
        cross = Math.abs(dx);
      }
      const score = primary + cross * 2.4;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      this.gpFocusIdx = bestIdx;
    } else {
      const delta = ev === 'right' || ev === 'down' ? 1 : -1;
      this.gpFocusIdx = (curIdx + delta + controls.length) % controls.length;
    }
    this.actions.onFocusTick?.();
    this.applyGamepadFocus(controls);
  }

  private applyGamepadFocus(controls: HTMLElement[]): void {
    controls.forEach((b) => b.classList.remove('gp-focus'));
    const cur = controls[Math.min(this.gpFocusIdx, controls.length - 1)];
    if (cur) {
      cur.classList.add('gp-focus');
      cur.scrollIntoView({ block: 'nearest' });
    }
  }

  private portraitHtml(spriteName: string): string {
    const url = this.atlas.getPortraitUrl(spriteName);
    return url ? `<div class="pixel-portrait"><img src="${url}" alt="" /></div>` : '';
  }

  private miniIcon(spriteName: string, fallback = ''): string {
    const url = this.atlas.getPortraitUrl(spriteName);
    return url ? `<img class="hud-ico" src="${url}" alt="" />` : fallback;
  }

  render(snap: UISnapshot): void {
    if (snap.story.storyCompleted) {
      // Hide banner visually whenever any modal is open so it NEVER collides with Ending/Journal/HUD!
      this.bannerEl.hidden = snap.modal !== null;
      this.bannerEl.dataset.storyCompleted = 'true';
      this.bannerEl.dataset.ending = snap.story.endingChoice;
      this.bannerEl.textContent =
        snap.story.endingChoice === 'rekindle'
          ? '★ CHAPTER I COMPLETE — GOLDEN HEARTH RESTORED (ENDGAME)'
          : '★ CHAPTER I COMPLETE — CINDER-CROWN CLAIMED (ENDGAME)';
    } else {
      this.bannerEl.hidden = true;
      this.bannerEl.dataset.storyCompleted = 'false';
    }

    document.body.classList.toggle('modal-open', snap.modal !== null && snap.modal !== 'title');
    if (snap.modal === 'title') {
      if (this.lastHudStamp !== 'empty') {
        this.hudRoot.innerHTML = '';
        this.lastHudStamp = 'empty';
        this.lastHudLayoutKey = '';
      }
    } else {
      const pet = snap.pets.find((pt) => pt.active && pt.unlocked);
      const pillKey = snap.interactPill
        ? `${Math.round(snap.interactPill.x / 3)}:${Math.round(snap.interactPill.y / 3)}:${snap.interactPill.text}`
        : 'none';
      const isNarrow = window.innerWidth <= 720;
      const layoutKey = `${snap.players.length}|${snap.pvp.active ? 1 : 0}|${isNarrow ? 1 : 0}|${this.input.activeDevice}`;
      const stamp = [
        layoutKey,
        snap.biomeTitle,
        snap.timeOfDayLabel,
        snap.toastText,
        snap.bossBarkText,
        pillKey,
        snap.players
          .map(
            (p) =>
              `${Math.round(p.hp)}/${p.maxHp}/${Math.round(p.stamina)}/${Math.round(p.energy)}/${p.potions}/${p.weaponIndex}/${p.loadout.join(',')}/${p.bladeOil}/${p.hearthBuffTimer > 0 ? 1 : 0}/${p.state === 'downed' ? 1 : 0}/${Math.ceil(p.parryCooldown * 10)}/${Math.ceil(p.skillCooldown * 10)}`
          )
          .join('|'),
        pet ? `${pet.name}:${pet.level}:${pet.affection}:${pet.evolved}` : 'none',
        snap.activeBoss
          ? `${snap.activeBoss.name}:${Math.round(snap.activeBoss.hp)}/${snap.activeBoss.maxHp}:${Math.round(snap.activeBoss.poise)}:${snap.activeBoss.phase}:${snap.activeBoss.kilnShieldActive ? 1 : 0}:${snap.activeBoss.status.burning > 0 ? 1 : 0}${snap.activeBoss.status.oiled > 0 ? 1 : 0}${snap.activeBoss.status.wet > 0 ? 1 : 0}${snap.activeBoss.status.frosted > 0 ? 1 : 0}${snap.activeBoss.status.shocked > 0 ? 1 : 0}`
          : 'noboss',
        snap.activeRiftEnemies ? `${snap.activeRiftEnemies}:${(snap.activeRiftMutators ?? []).join(',')}` : 'norift',
        snap.inventory.embers,
        snap.inventory.wood,
        snap.inventory.iron,
        snap.story.siegeActive ? `${snap.story.siegeWave}:${Math.round(snap.hearthHp)}:${snap.raidersRemaining ?? 0}` : 0,
        snap.pvp.active
          ? `${snap.pvp.mode}:${snap.pvp.modifier}:${snap.pvp.round}:${Math.ceil(snap.pvp.countdown)}:${snap.pvp.scores.join('-')}:${snap.pvp.bossRushStage ?? 0}:${Math.floor(snap.pvp.bossRushTime ?? 0)}:${Math.ceil(42 - snap.pvp.suddenDeathTimer)}`
          : 'nopvp',
      ].join('#');

      if (layoutKey !== this.lastHudLayoutKey) {
        this.lastHudLayoutKey = layoutKey;
        this.lastHudStamp = stamp;
        this.mountHudSkeleton(snap, isNarrow);
        this.patchHudValues(snap, isNarrow);
      } else if (stamp !== this.lastHudStamp) {
        this.lastHudStamp = stamp;
        this.patchHudValues(snap, isNarrow);
      }
    }

    const modalChanged = snap.modal !== this.lastRenderedModal;
    if (modalChanged) {
      this.lastRenderedModal = snap.modal;
      this.gpFocusIdx = 0;
      this.confirmResetSave = false;
      this.touchPreviewCell = null;
    }

    const cookDigest =
      snap.modal === 'cook'
        ? `${snap.inventory.frostmint}:${snap.inventory.emberroot}:${snap.inventory.ironwheat}:${snap.inventory.herbs}:${snap.farmPlots.map((pl) => `${pl.crop ?? ''}${pl.watered ? 'w' : ''}${pl.growth >= 1 ? 'r' : ''}`).join(',')}`
        : '';
    const defenseDigest =
      snap.modal === 'defense'
        ? `${Math.round(snap.hearthHp)}:${snap.defenseNodes.map((n) => `${n.kind ?? ''}${n.level}:${Math.round(n.hp)}:${n.fortified ? 1 : 0}`).join(',')}`
        : '';
    const bestiaryTotal = snap.modal === 'codex' ? Object.values(snap.inventory.bestiaryKills ?? {}).reduce((a, b) => a + b, 0) : 0;
    const modalKey =
      snap.modal === null
        ? 'none'
        : `${snap.modal}|${snap.hasSave}|${snap.players.length}|${snap.selectedForgeSlot}|${snap.inventory.embers}|${snap.inventory.iron}|${snap.inventory.wood}|${snap.inventory.sunberry}|${snap.inventory.hearthLevel ?? 1}|${snap.players[snap.selectedForgeSlot]?.relic ?? ''}|${snap.inventory.collectedCards.length}|${snap.cardDeck.join(',')}|${snap.story.storyCompleted}|${snap.story.endingChoice}|${snap.story.cluesFound.length}|${(snap.inventory.reactionsDiscovered ?? []).length}|${bestiaryTotal}|${snap.net.statusText}|${cookDigest}|${defenseDigest}|${snap.cardMatch ? `${snap.cardMatch.turn}:${snap.cardMatch.selectedHandIdx}:${snap.cardMatch.finished}:${snap.cardMatch.lastComboText}` : ''}|${snap.petBattle ? `${snap.petBattle.turn}:${snap.petBattle.petHp}:${snap.petBattle.rival.hp}:${snap.petBattle.finished}:${snap.petBattle.awaitingNextBout ? 1 : 0}:${snap.petBattle.awaitingForcedSwitch ? 1 : 0}` : ''}|${snap.selectedDefenseNodeId ?? ''}`;

    if (modalKey !== this.lastModalKey) {
      this.lastModalKey = modalKey;
      this.renderModal(snap);
      if (snap.modal !== null) {
        const btns = Array.from(
          this.modalRoot.querySelectorAll<HTMLElement>('button:not(:disabled):not(.ai-preview), input[type="range"], [data-sel-node]')
        ).filter((el) => el.getBoundingClientRect().width > 0);
        if (modalChanged && btns.length > 0) {
          const primaryIdx = btns.findIndex((b) => b.classList.contains('btn-primary'));
          this.gpFocusIdx = primaryIdx >= 0 ? primaryIdx : 0;
        } else {
          this.gpFocusIdx = Math.min(this.gpFocusIdx, Math.max(0, btns.length - 1));
        }
        if (this.input.activeDevice === 'gamepad') {
          this.applyGamepadFocus(btns);
        }
      }
    }
  }

  private mountHudSkeleton(snap: UISnapshot, isNarrow: boolean): void {
    const g = (a: 'attack' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'map') =>
      this.input.glyph(a);
    const playerCards = snap.players
      .map(
        (_, i) => `
      <div class="hud-player-card" data-pcard="${i}">
        <div class="hud-player-header">
          <span data-pname="${i}"></span>
          <span data-pmeta="${i}" style="font-size:10px"></span>
        </div>
        <div class="vial-row"><span class="vial-label">HP</span><div class="vial-track"><div class="vial-fill vial-hp" data-php="${i}"></div></div></div>
        <div class="vial-row"><span class="vial-label">STM</span><div class="vial-track"><div class="vial-fill vial-stam" data-pstm="${i}"></div></div></div>
        <div class="vial-row"><span class="vial-label">EMB</span><div class="vial-track"><div class="vial-fill vial-eng" data-peng="${i}"></div></div></div>
      </div>`
      )
      .join('');

    const quickBtns = snap.pvp.active
      ? `<button class="hud-btn" data-open="pause">☰</button>`
      : isNarrow
        ? `<button class="hud-btn" data-open="map">Map</button>
           <button class="hud-btn" data-open="forge">Journal</button>
           <button class="hud-btn" data-open="pause">☰</button>`
        : `<button class="hud-btn" data-open="map">Map</button>
           <button class="hud-btn" data-open="forge">Journal</button>
           <button class="hud-btn" data-open="coop">Co-op (${snap.players.length})</button>
           <button class="hud-btn" data-act="fullscreen" title="Fullscreen">⛶</button>
           <button class="hud-btn" data-open="pause">☰</button>`;

    this.hudRoot.innerHTML = `
      <div class="hud-top-bar">
        <div class="hud-top-left">
          ${playerCards}
          <div class="hud-pet-pill" id="hud-pet-pill" hidden></div>
        </div>
        <div class="hud-top-center" id="hud-top-center"></div>
        <div class="hud-top-right">
          <div class="hud-biome-badge">
            <div class="hud-biome-title" id="hud-biome-title"></div>
            <div class="hud-biome-sub" id="hud-biome-sub"></div>
          </div>
          <div class="hud-quick-btns">${quickBtns}</div>
        </div>
      </div>

      <button type="button" class="world-interact-pill" id="hud-interact-pill" hidden></button>

      <div class="hud-bottom-bar">
        <div class="hud-bottom-left">
          <div class="hud-weapon-dock" id="hud-weapon-dock"></div>
          <div class="hud-weapon-dock hud-key-legend" style="gap:7px;flex-wrap:wrap">
            <span><span class="hud-key">${g('attack')}</span> Combo · <span class="hud-key">${this.input.activeDevice === 'gamepad' ? 'RT' : 'Shift+LMB / Hold / L'}</span> Heavy</span>
            <span><span class="hud-key">${g('dash')}</span> Dash</span>
            <span id="hud-parry-ind"><span class="hud-key">${g('parry')}</span> Parry</span>
            <span id="hud-skill-ind"><span class="hud-key">${g('skill')}</span> Skill</span>
            <span><span class="hud-key">${g('potion')}</span> Flask</span>
            <span><span class="hud-key">${g('interact')}</span> Act</span>
          </div>
        </div>
        <div class="hud-bottom-hint" id="hud-bottom-hint"></div>
      </div>
    `;

    // Bind button click handlers ONCE per layout mount — NEVER dropped mid-combat!
    this.hudRoot.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((b) => {
      b.onclick = () => this.actions.openModal(b.dataset.open as ModalKind);
    });
    const fsBtn = this.hudRoot.querySelector<HTMLButtonElement>('[data-act="fullscreen"]');
    if (fsBtn) fsBtn.onclick = () => this.actions.toggleFullscreen();
    const pillBtn = this.hudRoot.querySelector<HTMLButtonElement>('#hud-interact-pill');
    if (pillBtn) pillBtn.onclick = () => this.input.triggerTouchAction('interact');
  }

  private patchHudValues(snap: UISnapshot, isNarrow: boolean): void {
    const g = (a: 'attack' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'map') =>
      this.input.glyph(a);
    const p0 = snap.players[0];
    const wep = WEAPONS[p0.loadout[p0.weaponIndex]];
    const altWep = WEAPONS[p0.loadout[p0.weaponIndex === 0 ? 1 : 0]];
    const activePet = snap.pets.find((pt) => pt.active && pt.unlocked);

    for (let i = 0; i < snap.players.length; i++) {
      const p = snap.players[i];
      const pw = WEAPONS[p.loadout[p.weaponIndex]];
      const oilBadge =
        p.bladeOil === 'fire' ? ' 🔥' : p.bladeOil === 'frost' ? ' ❄' : p.bladeOil === 'lightning' ? ' ⚡' : '';
      const mealBadge = p.hearthBuffTimer > 0 || (p.loafBuffTimer ?? 0) > 0 ? ' 🍲' : '';
      const nm = this.hudRoot.querySelector<HTMLElement>(`[data-pname="${i}"]`);
      const mt = this.hudRoot.querySelector<HTMLElement>(`[data-pmeta="${i}"]`);
      const hp = this.hudRoot.querySelector<HTMLElement>(`[data-php="${i}"]`);
      const stm = this.hudRoot.querySelector<HTMLElement>(`[data-pstm="${i}"]`);
      const eng = this.hudRoot.querySelector<HTMLElement>(`[data-peng="${i}"]`);
      const isAiActive = Boolean(p.aiControlled || snap.aiPartnerActive?.[i]);
      if (nm) nm.textContent = `${p.name}${isAiActive ? ' (AI)' : ''}${p.state === 'downed' ? ' (DOWN)' : ''}${oilBadge}${mealBadge}`;
      if (mt) {
        mt.style.color = pw.color;
        const flaskIco = this.miniIcon('loot_potion', '🧪');
        const showWepInline = p.slot > 0 || window.innerHeight <= 460 || window.innerWidth <= 720 || this.input.activeDevice === 'touch';
        mt.innerHTML = showWepInline ? `${pw.name} · ${flaskIco}${p.potions}/${p.maxPotions}` : `${flaskIco} ${p.potions}/${p.maxPotions}`;
      }
      if (hp) hp.style.width = `${Math.round((p.hp / p.maxHp) * 100)}%`;
      if (stm) stm.style.width = `${Math.round((p.stamina / p.maxStamina) * 100)}%`;
      if (eng) eng.style.width = `${Math.round(p.energy)}%`;
    }

    const petEl = this.hudRoot.querySelector<HTMLElement>('#hud-pet-pill');
    if (petEl) {
      if (activePet && !snap.pvp.active) {
        petEl.hidden = false;
        const pIco = this.miniIcon(`pet_${activePet.species}${activePet.evolved ? '_apex' : ''}_r_0`, '🐾');
        const isTouchUi =
          this.input.activeDevice === 'touch' ||
          Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 920);
        const petKeyBadge = isTouchUi ? '' : `<span class="hud-key">${this.input.activeDevice === 'gamepad' ? 'R3' : 'C'}</span>`;
        petEl.innerHTML = `<span>${pIco} <b>${activePet.name}</b> Lv.${activePet.level}${activePet.evolved ? ' ★' : ''}</span><span style="color:#ff94a8">♥${activePet.affection}</span>${petKeyBadge}`;
      } else {
        petEl.hidden = true;
      }
    }

    const centerItems: string[] = [];
    if (snap.activeBoss) {
      const hpPct = Math.max(0, Math.round((snap.activeBoss.hp / snap.activeBoss.maxHp) * 100));
      const poisePct = Math.max(0, Math.round((snap.activeBoss.poise / snap.activeBoss.maxPoise) * 100));
      let bossStatusPill = '';
      if (!snap.activeBoss.isRift && !snap.activeBoss.isPvpBot && snap.activeBoss.kind === 'boss_matriarch' && snap.story.millValvesTurned < 3) {
        bossStatusPill = `<span class="boss-mech-pill" style="border-color:#a7d962;color:#c9f58c">◆ SILT ARMOR · ${snap.story.millValvesTurned}/3 VALVES</span>`;
      } else if (!snap.activeBoss.isRift && !snap.activeBoss.isPvpBot && snap.activeBoss.kind === 'boss_revenant' && snap.story.barrowBraziersLit < 3) {
        bossStatusPill = `<span class="boss-mech-pill" style="border-color:#8ad8ff;color:#c5ecff">❄ SPECTRAL VEIL · ${snap.story.barrowBraziersLit}/3 BRAZIERS</span>`;
      } else if (snap.activeBoss.kind === 'boss_vesper' && snap.activeBoss.kilnShieldActive) {
        bossStatusPill = `<span class="boss-mech-pill" style="border-color:#ff9c2a;color:#ffe27a">★ OVERHEATED SHIELD · COOL WITH FROST/WATER</span>`;
      }
      let rushHeaderHtml = '';
      if (snap.pvp.active && snap.pvp.mode === 'boss_rush') {
        const secs = Math.floor(snap.pvp.bossRushTime ?? 0);
        const mm = Math.floor(secs / 60);
        const ss = String(secs % 60).padStart(2, '0');
        const cd = snap.pvp.countdown > 0 ? ` · ${Math.ceil(snap.pvp.countdown)}...` : '';
        const modTag = snap.pvp.modifier === 'oil_chaos' ? ' · 🛢 OIL CHAOS' : snap.pvp.modifier === 'sekiro_parry' ? ' · ⚔ PARRY DUEL' : '';
        rushHeaderHtml = `<div style="font-size:9.5px;letter-spacing:0.06em;color:#ffe27a;margin-bottom:2px">★ TRIAL OF FOUR HEARTHS · BOSS ${(snap.pvp.bossRushStage ?? 0) + 1}/4 · ⏱ ${mm}:${ss}${modTag}${cd}</div>`;
      }
      const bossSubtitles: Record<string, string> = {
        boss_matriarch: 'Corrupted Guardian of the Sluice',
        boss_vaelen: 'Oathbreaker of the Iron-Covenant',
        boss_revenant: 'The Frost-Bound Founder',
        boss_vesper: 'Architect of the Cracked Kiln',
      };
      const bossSub = bossSubtitles[snap.activeBoss.kind] ?? '';
      const st = snap.activeBoss.status;
      const elemPills = [
        st.burning > 0 ? `<span class="boss-mech-pill" style="border-color:#ff9c2a;color:#ffbe6b">🔥 BURN</span>` : '',
        st.oiled > 0 ? `<span class="boss-mech-pill" style="border-color:#c48f5a;color:#e8c196">🛢 OIL</span>` : '',
        st.wet > 0 ? `<span class="boss-mech-pill" style="border-color:#7cc9f5;color:#bce8ff">💧 WET</span>` : '',
        st.frosted > 0 ? `<span class="boss-mech-pill" style="border-color:#96e8ff;color:#d6f5ff">❄ FROST</span>` : '',
        st.shocked > 0 ? `<span class="boss-mech-pill" style="border-color:#ffe27a;color:#fff2a8">⚡ SHOCK</span>` : '',
      ].filter(Boolean);
      const elemRowHtml = elemPills.length > 0 ? `<div class="rift-mut-row" style="margin-top:2px">${elemPills.join('')}</div>` : '';
      const mutPillsHtml =
        snap.activeBoss.isRift && (snap.activeRiftMutators?.length ?? 0) > 0
          ? `<div class="rift-mut-row">${snap.activeRiftMutators!
              .map((mid) => `<span class="rift-mut-pill" style="border-color:${RIFT_MUTATORS[mid].color};color:${RIFT_MUTATORS[mid].color}">${RIFT_MUTATORS[mid].name}</span>`)
              .join('')}</div>`
          : '';
      centerItems.push(`
        <div class="hud-boss-bar">
          ${rushHeaderHtml}
          <div class="hud-boss-name">${snap.activeBoss.phase === 2 ? '<span style="color:#ff9c2a">✦</span> ' : ''}${snap.activeBoss.name} ${bossStatusPill}</div>
          ${bossSub && !rushHeaderHtml ? `<div style="font-size:9.5px;letter-spacing:0.04em;color:#cfc4ba;margin:-1px 0 2px;font-style:italic">${bossSub}</div>` : ''}
          <div class="vial-track" style="height:10px;margin-bottom:2px"><div class="vial-fill vial-hp" style="width:${hpPct}%"></div></div>
          <div class="vial-track" style="height:4px"><div class="vial-fill vial-poise" style="width:${poisePct}%"></div></div>
          ${elemRowHtml}
          ${mutPillsHtml}
        </div>`);
    } else if ((snap.activeRiftEnemies ?? 0) > 0 && (snap.activeRiftMutators?.length ?? 0) > 0) {
      const mutPillsHtml = snap.activeRiftMutators!
        .map((mid) => `<span class="rift-mut-pill" style="border-color:${RIFT_MUTATORS[mid].color};color:${RIFT_MUTATORS[mid].color}">${RIFT_MUTATORS[mid].name}</span>`)
        .join('');
      centerItems.push(`
        <div class="hud-boss-bar">
          <div class="hud-boss-name">ASHEN RIFT DEPTH ${snap.story.riftDepth + 1} · ${snap.activeRiftEnemies} Rift Foes Left</div>
          <div class="rift-mut-row">${mutPillsHtml}</div>
        </div>`);
    }
    if (snap.story.siegeActive) {
      const hPct = Math.max(0, Math.round((snap.hearthHp / snap.hearthMaxHp) * 100));
      const raidersTag = snap.raidersRemaining !== undefined ? ` · ${snap.raidersRemaining} Raiders Left` : '';
      centerItems.push(`
        <div class="hud-boss-bar">
          <div class="hud-boss-name">OAKHAVEN HEARTH · DUSK-TIDE WAVE ${snap.story.siegeWave}${raidersTag}</div>
          <div class="vial-track" style="height:9px"><div class="vial-fill vial-eng" style="width:${hPct}%"></div></div>
        </div>`);
    }
    if (snap.pvp.active) {
      if (snap.pvp.mode === 'boss_rush') {
        if (!snap.activeBoss) {
          const secs = Math.floor(snap.pvp.bossRushTime ?? 0);
          const mm = Math.floor(secs / 60);
          const ss = String(secs % 60).padStart(2, '0');
          const cd = snap.pvp.countdown > 0 ? ` · ${Math.ceil(snap.pvp.countdown)}...` : '';
          centerItems.push(`
            <div class="hud-boss-bar">
              <div class="hud-boss-name">★ TRIAL OF FOUR HEARTHS · Boss ${(snap.pvp.bossRushStage ?? 0) + 1}/4 · ⏱ ${mm}:${ss}<span style="color:#ffe27a">${cd}</span></div>
            </div>`);
        }
      } else {
        const sdRem = Math.max(0, Math.ceil(42 - snap.pvp.suddenDeathTimer));
        const sdTag = snap.pvp.countdown > 0 ? '' : sdRem > 0 ? ` · Ring ${sdRem}s` : ' · 🔥 SUDDEN DEATH!';
        const cd = snap.pvp.countdown > 0 ? ` · ${Math.ceil(snap.pvp.countdown)}...` : snap.toastText ? ` · ${snap.toastText}` : '';
        const oppTag = snap.pvpOpponentNames ? ` vs ${snap.pvpOpponentNames}` : '';
        const modTag = snap.pvp.modifier === 'oil_chaos' ? ' · 🛢 OIL CHAOS' : snap.pvp.modifier === 'sekiro_parry' ? ' · ⚔ PARRY DUEL' : '';
        const isFfaMulti = snap.pvp.mode !== 'ai_duel' && snap.players.length > 2;
        const pipCols = ['#7db0eb', '#eb6c75', '#93ba6a', '#ffe27a'];
        const scoreHtml = isFfaMulti
          ? snap.players
              .slice(0, 4)
              .map((pl, idx) => {
                const sc = snap.pvp.scores[pl.team] ?? 0;
                const pips = '●'.repeat(sc) + '○'.repeat(Math.max(0, 2 - sc));
                return `<span style="color:${pipCols[idx % 4]}">P${idx + 1}:${pips}</span>`;
              })
              .join(' · ')
          : `<span style="color:#7db0eb">${'●'.repeat(snap.pvp.scores[0] ?? 0) + '○'.repeat(Math.max(0, 2 - (snap.pvp.scores[0] ?? 0)))}</span> vs <span style="color:#eb6c75">${'●'.repeat(snap.pvp.scores[1] ?? 0) + '○'.repeat(Math.max(0, 2 - (snap.pvp.scores[1] ?? 0)))}</span>`;
        const oppBarsHtml =
          snap.pvpOpponents && snap.pvpOpponents.length > 0
            ? `<div class="pvp-opp-bars">${snap.pvpOpponents
                .slice(0, 3)
                .map(
                  (o) => `<div class="pvp-opp-chip">
                    <div class="pvp-opp-head"><span>${o.name}</span><span>${Math.max(0, Math.round(o.hp))}/${o.maxHp}</span></div>
                    <div class="pvp-opp-track"><div class="pvp-opp-hp" style="width:${Math.max(0, Math.min(100, Math.round((o.hp / Math.max(1, o.maxHp)) * 100)))}%"></div></div>
                    <div class="pvp-opp-poise-track"><div class="pvp-opp-poise" style="width:${Math.max(0, Math.min(100, Math.round((o.poise / Math.max(1, o.maxPoise)) * 100)))}%"></div></div>
                  </div>`
                )
                .join('')}</div>`
            : '';
        centerItems.push(`
          <div class="hud-boss-bar">
            <div class="hud-boss-name">CRUCIBLE ARENA${oppTag}${modTag} · Rd ${snap.pvp.round}/${snap.pvp.maxRounds} · ${scoreHtml}<span style="color:${sdRem === 0 && snap.pvp.countdown <= 0 ? '#ff7d6b' : '#cfc8d9'}">${sdTag}</span><span style="color:#ffe27a">${cd}</span></div>
            ${oppBarsHtml}
          </div>`);
      }
    }
    if (!snap.pvp.active) {
      if (snap.bossBarkText && centerItems.length < 2) {
        const bark = snap.bossBarkText.includes('“') ? snap.bossBarkText : `“${snap.bossBarkText}”`;
        centerItems.push(`<div class="hud-toast" style="border-color:#eb6c75;color:#ffd9c2">${bark}</div>`);
      } else if (snap.toastText && centerItems.length < 2) {
        centerItems.push(`<div class="hud-toast">${snap.toastText}</div>`);
      }
    }
    const centerEl = this.hudRoot.querySelector<HTMLElement>('#hud-top-center');
    if (centerEl) centerEl.innerHTML = centerItems.join('');

    const biomeTitleEl = this.hudRoot.querySelector<HTMLElement>('#hud-biome-title');
    const biomeSubEl = this.hudRoot.querySelector<HTMLElement>('#hud-biome-sub');
    if (biomeTitleEl) biomeTitleEl.textContent = snap.biomeTitle;
    if (biomeSubEl) {
      const eIco = this.miniIcon('loot_ember', '🔥');
      const wIco = this.miniIcon('loot_wood', '🪵');
      const iIco = this.miniIcon('loot_iron', '⛏');
      biomeSubEl.innerHTML = isNarrow
        ? `${eIco}${snap.inventory.embers} ${wIco}${snap.inventory.wood} ${iIco}${snap.inventory.iron}`
        : `${snap.timeOfDayLabel} · ${eIco}${snap.inventory.embers} · ${wIco}${snap.inventory.wood} · ${iIco}${snap.inventory.iron}`;
    }

    const safeMinY = isNarrow ? 116 : centerItems.length >= 2 ? 150 : 122;
    const pillEl = this.hudRoot.querySelector<HTMLElement>('#hud-interact-pill');
    if (pillEl) {
      const suppressTopCrowd = centerItems.length >= 2 && snap.interactPill && snap.interactPill.y < 146;
      if (snap.interactPill && !suppressTopCrowd) {
        pillEl.hidden = false;
        pillEl.textContent = snap.interactPill.text;
        const estHalfW = Math.min(window.innerWidth * 0.46, Math.max(96, snap.interactPill.text.length * 3.7 + 20));
        pillEl.style.left = `${Math.round(Math.max(estHalfW + 8, Math.min(window.innerWidth - estHalfW - 8, snap.interactPill.x)))}px`;
        pillEl.style.top = `${Math.round(Math.max(safeMinY, Math.min(window.innerHeight - 90, snap.interactPill.y)))}px`;
      } else {
        pillEl.hidden = true;
      }
    }

    const dockEl = this.hudRoot.querySelector<HTMLElement>('#hud-weapon-dock');
    if (dockEl) {
      dockEl.innerHTML = `
        <b style="color:${wep.color}">${wep.name}</b>
        <span style="color:var(--muted)">/ ${altWep.name}${isNarrow ? '' : ` <span class="hud-key">${g('swap')}</span>`}</span>
        ${p0.bladeOil !== 'none' ? `<span style="color:var(--fire)">● ${p0.bladeOil.toUpperCase()} OIL</span>` : ''}
        ${p0.hearthBuffTimer > 0 ? `<span style="color:var(--moss)">● ${p0.hearthBuffName}</span>` : ''}
      `;
    }
    // Live Parry & Skill readiness pips (matches exact 25-Ember Skill cost in combat.ts; >= 0.05 prevents '0.0s' rounding flash!)
    const parryInd = this.hudRoot.querySelector<HTMLElement>('#hud-parry-ind');
    if (parryInd) {
      const parryCooling = p0.parryCooldown >= 0.05;
      parryInd.style.opacity = parryCooling ? '0.48' : '1';
      parryInd.innerHTML = parryCooling
        ? `<span class="hud-key">${g('parry')}</span> ${p0.parryCooldown.toFixed(1)}s`
        : `<span class="hud-key">${g('parry')}</span> Parry`;
    }
    const skillInd = this.hudRoot.querySelector<HTMLElement>('#hud-skill-ind');
    if (skillInd) {
      const skillCooling = p0.skillCooldown >= 0.05;
      const skillReady = !skillCooling && p0.energy >= 25;
      skillInd.style.opacity = skillReady ? '1' : '0.52';
      skillInd.style.color = skillReady ? 'var(--gold)' : '';
      skillInd.innerHTML = skillCooling
        ? `<span class="hud-key">${g('skill')}</span> ${p0.skillCooldown.toFixed(1)}s`
        : skillReady
          ? `<span class="hud-key" style="border-color:var(--gold);color:var(--gold)">${g('skill')}</span> <b>Skill ★</b>`
          : `<span class="hud-key">${g('skill')}</span> Skill`;
    }

    let bottomHint = getDiegeticHint(snap.story);
    if (snap.pvp.active) {
      bottomHint = 'CRUCIBLE RING — Stone pillars block bolts, oil kegs turn the tide, and timed Parries claim the initiative.';
    } else if (snap.activeBoss) {
      if (snap.activeBoss.isRift) {
        bottomHint = 'ASHEN RIFT ECHO — Volatile frontier currents surge through the Barrow; quell every Echo to claim an Ember Boon.';
      } else {
        const bk = snap.activeBoss.kind;
        bottomHint =
          bk === 'boss_matriarch'
            ? 'THE FLOODED MILL — Three jammed aqueduct valves still feed the black silt coating the Matriarch’s shell.'
            : bk === 'boss_vaelen'
              ? 'THORNWATCH KEEP — Vaelen’s heavy bull-charge rattles stone walls, and only a heavy blow cracks his raised guard.'
              : bk === 'boss_revenant'
                ? 'WHISPERING BARROW — Three unlit ward braziers ring the cairn; fire weakens the frost-bound shroud.'
                : 'THE SUNKEN KILN — Stone cooling cisterns hiss beside the caldera floor, steaming against Vesper’s molten shell.';
      }
    }
    const hintEl = this.hudRoot.querySelector<HTMLElement>('#hud-bottom-hint');
    if (hintEl) {
      const hideDupEndgame = snap.story.storyCompleted && !snap.activeBoss && !snap.pvp.active;
      const hideDupToast = Boolean(snap.toastText && snap.toastText.includes('horizon smoke') && !snap.activeBoss && !snap.pvp.active);
      hintEl.hidden = hideDupEndgame || hideDupToast;
      hintEl.textContent = bottomHint;
    }
  }

  private renderModal(snap: UISnapshot): void {
    if (snap.modal === null) {
      this.modalRoot.innerHTML = '';
      return;
    }

    document.body.classList.toggle('modal-open', snap.modal !== null && snap.modal !== 'title');
    if (snap.modal === 'title') {
      this.modalRoot.innerHTML = `
        <div class="title-backdrop">
          <div class="title-crest">
            <div class="title-eyebrow">✦ CHAPTER I · THE CRACKED KILN ✦</div>
            <h1 class="title-wordmark">KINDLEFELL</h1>
            <div class="title-divider"></div>
            <p class="title-subtitle">
              The ancient Kiln beneath the valley is cracking—rekindle Oakhaven's wards, uncover the Architect's betrayal, and survive the Ash-Tide alone or with friends.
            </p>
          </div>
          <div class="title-menu">
            ${
              snap.hasSave
                ? `<button class="btn btn-primary" id="t-play">Continue Journey</button><button class="btn" id="t-new">New Chapter I</button>`
                : `<button class="btn btn-primary btn-span2" id="t-play">Begin Chapter I</button>`
            }
            <button class="btn" id="t-couch">Couch Co-op (2P)</button>
            <button class="btn" id="t-online">Online Co-op (WebRTC)</button>
            <button class="btn" id="t-pvp">Crucible Arena (PvP)</button>
            <button class="btn" id="t-cards">Sigil-Board Cards</button>
            <button class="btn" id="t-fs">Fullscreen</button>
            <button class="btn" id="t-exit">Exit Game</button>
          </div>
          <p style="margin-top:16px;font-size:12px;color:var(--muted);text-align:center">
            Keyboard + Mouse · Full Controller TV Menus · Mobile Twin-Stick Touch · WebRTC P2P
          </p>
        </div>
      `;
      this.bind('#t-play', () => this.actions.startOrContinue(false));
      this.bind('#t-new', () => this.actions.startOrContinue(true));
      this.bind('#t-couch', () => {
        this.actions.startOrContinue(false);
        this.actions.addLocalPlayer();
      });
      this.bind('#t-online', () => {
        this.actions.startOrContinue(false);
        this.actions.openModal('coop');
      });
      this.bind('#t-pvp', () => {
        this.actions.startOrContinue(false);
        this.actions.openModal('pvp');
      });
      this.bind('#t-cards', () => {
        this.actions.startOrContinue(false);
        this.actions.openModal('cards');
      });
      this.bind('#t-fs', () => this.actions.toggleFullscreen());
      this.bind('#t-exit', () => this.actions.exitToRoot());
      return;
    }

    const isJournalTab = JOURNAL_TABS.some((t) => t.id === snap.modal);
    const tabsHtml = isJournalTab
      ? `<div class="modal-tabs">${JOURNAL_TABS.map(
          (t) => `<button class="modal-tab ${snap.modal === t.id ? 'active' : ''}" data-jtab="${t.id}">${t.label}</button>`
        ).join('')}</div>`
      : '';

    const wrap = (title: string, body: string, hideTabs = false) => {
      const isTouchDevice =
        this.input.activeDevice === 'touch' ||
        (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 920);
      this.modalRoot.innerHTML = `
        <div class="overlay-backdrop" id="modal-bg">
          <div class="modal-panel" role="dialog" aria-label="${title}">
            <div class="modal-header">
              <h2>${title}</h2>
              <button class="btn" id="modal-close" style="padding:5px 10px">${isTouchDevice ? 'Close ✕' : 'Close [Esc/B]'}</button>
            </div>
            ${hideTabs ? '' : tabsHtml}
            <div class="modal-body">${body}</div>
          </div>
        </div>
      `;
      this.bind('#modal-close', () => this.actions.closeModal());
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-jtab]').forEach((b) => {
        b.onclick = () => this.actions.openModal(b.dataset.jtab as ModalKind);
      });
      const bg = this.modalRoot.querySelector<HTMLElement>('#modal-bg');
      if (bg) {
        bg.onclick = (e) => {
          if (e.target === bg) this.actions.closeModal();
        };
      }
    };

    if (snap.modal === 'map') {
      const resolved = getResolvedAnomalyCount(snap.story);
      const diegeticDir: Record<string, string> = {
        oakhaven: 'Heart of Valley',
        birchwoods: 'South Road',
        mill: 'NW · Mire Creek',
        thornwatch: 'NE · High Crags',
        barrow: 'SW · Mist Woods',
        kiln: 'SE · Ash Trench',
      };
      const lmList = snap.landmarks
        .map((lm) => {
          const done =
            lm.id === 'oakhaven' ||
            (lm.id === 'mill' && snap.story.millPurified) ||
            (lm.id === 'thornwatch' && snap.story.thornwatchReclaimed) ||
            (lm.id === 'barrow' && snap.story.barrowUnlocked) ||
            (lm.id === 'kiln' && snap.story.vesperDefeated);
          return `<div class="item-card ${done ? 'active' : ''}">
            <div class="item-title"><span>${lm.name}</span><span style="color:var(--muted);font-size:11px">${done ? '✓ Restored' : diegeticDir[lm.id] ?? 'Frontier'}</span></div>
            <div class="item-desc">${lm.desc}</div>
            ${done ? `<button class="btn" data-ft="${lm.x}:${lm.y}:${lm.name}">Fast Travel Here</button>` : ''}
          </div>`;
        })
        .join('');
      const cluesHtml =
        snap.story.cluesFound.length > 0
          ? `<div class="item-card active"><div class="item-title">Field Notes — The Architect's Betrayal (${snap.story.cluesFound.length}/${Object.keys(LORE_ENTRIES).length})</div>${snap.story.cluesFound.map((c) => `<div class="item-desc" style="color:var(--text)">• ${c}</div>`).join('')}</div>`
          : '';
      wrap(
        "Surveyor's Parchment — Kindlefell Valley",
        `
        <div class="stat-bar">
          <span>Anomalies: <b>${resolved}/3</b></span>
          <span>Oakhaven Siege: <b>${snap.story.siegeCleared ? 'Survived ✓' : snap.story.siegeActive ? 'ACTIVE!' : 'Pending'}</b></span>
          <span>Furnace-Heart: <b>${snap.story.storyCompleted ? 'Decided ★' : snap.story.vesperDefeated ? 'Open!' : 'Sealed'}</b></span>
        </div>
        <div class="map-canvas-wrap"><canvas id="parchment-map" width="320" height="320" style="cursor:pointer" title="Click any restored landmark pin to Fast Travel"></canvas></div>
        <div style="text-align:center;font-size:11px;color:var(--muted)">Click any restored landmark pin directly on the parchment to Fast Travel</div>
        ${cluesHtml}
        <div class="card-grid-2">${lmList}</div>
      `
      );
      this.drawParchmentMap(snap);
      const mapCv = this.modalRoot.querySelector<HTMLCanvasElement>('#parchment-map');
      if (mapCv) {
        mapCv.onclick = (ev) => {
          const rect = mapCv.getBoundingClientRect();
          const wx = ((ev.clientX - rect.left) / rect.width) * 128;
          const wy = ((ev.clientY - rect.top) / rect.height) * 128;
          for (const lm of snap.landmarks) {
            const unlocked =
              lm.id === 'oakhaven' ||
              (lm.id === 'mill' && snap.story.millPurified) ||
              (lm.id === 'thornwatch' && snap.story.thornwatchReclaimed) ||
              (lm.id === 'barrow' && snap.story.barrowUnlocked) ||
              (lm.id === 'kiln' && snap.story.vesperDefeated);
            if (unlocked && Math.hypot(wx - lm.x, wy - lm.y) < 10) {
              this.actions.fastTravelTo(lm.x, lm.y, lm.name);
              return;
            }
          }
        };
      }
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-ft]').forEach((b) => {
        const [x, y, name] = b.dataset.ft!.split(':');
        b.onclick = () => this.actions.fastTravelTo(Number(x), Number(y), name);
      });
      return;
    }

    if (snap.modal === 'forge') {
      const localPlayers = snap.players
        .map((pl, idx) => ({ pl, idx }))
        .filter((x) => !x.pl.isRemote);
      const targetP =
        (!snap.players[snap.selectedForgeSlot]?.isRemote ? snap.players[snap.selectedForgeSlot] : null) ??
        localPlayers[0]?.pl ??
        snap.players[0];
      const playerTabs =
        localPlayers.length > 1
          ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${localPlayers
              .map(
                ({ pl, idx }) =>
                  `<button class="btn ${pl.id === targetP.id ? 'btn-primary' : ''}" data-fplayer="${idx}">Customize ${pl.name}</button>`
              )
              .join('')}</div>`
          : '';

      const WEAPON_KIT_META: Record<WeaponId, { skill: string; heavy: string; mastery: string }> = {
        ashblade: {
          skill: 'Q: Ember Cleave',
          heavy: 'Heavy: Sunder Thrust',
          mastery: '+2 Perk: Finisher Flame Wave',
        },
        emberknives: {
          skill: 'Q: Blazing Lunge',
          heavy: 'Heavy: Blazing Cyclone',
          mastery: '+2 Perk: +8 Stamina on Bleed',
        },
        halberd: {
          skill: 'Q: Frost Earthshaker',
          heavy: 'Heavy: Crater Cleave',
          mastery: '+2 Perk: Seismic Stagger Wave',
        },
        stormsling: {
          skill: 'Q: 5-Bolt Storm Volley',
          heavy: 'Heavy: Piercing Rail-Bolt',
          mastery: '+2 Perk: Twin Forked Bolts',
        },
      };
      const awayFromOakhaven = snap.nearOakhaven === false;
      const wIco = this.miniIcon('loot_wood', '🪵');
      const iIco = this.miniIcon('loot_iron', '⛏');
      const eIco = this.miniIcon('loot_ember', '🔥');
      const awayBanner = awayFromOakhaven
        ? `<div class="stat-bar" style="border-color:var(--gold);justify-content:space-between;align-items:center">
             <span>🏕 Away from Oakhaven Outpost — swap equipped gear anytime, or return home to forge at Bram’s Anvil!</span>
             <button class="btn btn-primary" style="padding:4px 9px;font-size:11px" id="btn-home-ft">Fast Travel to Oakhaven</button>
           </div>`
        : '';

      const weps = (Object.keys(WEAPONS) as WeaponId[])
        .map((id) => {
          const w = WEAPONS[id];
          const kit = WEAPON_KIT_META[id];
          const unlocked = snap.inventory.unlockedWeapons.includes(id) || targetP.loadout.includes(id);
          const upg = snap.inventory.weaponUpgrades[id] ?? 0;
          const maxTemper = (snap.inventory.hearthLevel ?? 1) >= 2 ? 4 : 3;
          const atCap = upg >= maxTemper;
          const costIron = 4 + upg * 4;
          const costEmb = 15 + upg * 12;
          const curDmg = Math.round(w.damage * (1 + upg * 0.2));
          const nextDmg = Math.round(w.damage * (1 + (upg + 1) * 0.2));
          const equipped = targetP.loadout.includes(id);
          const spdMap: Record<WeaponId, string> = {
            emberknives: 'Blazing',
            stormsling: 'Quick',
            ashblade: 'Balanced',
            halberd: 'Heavy',
          };
          const spdLabel = spdMap[id];
          return `<div class="item-card forge-compact-card ${equipped ? 'active' : ''}">
            <div class="item-head-row">
              ${this.portraitHtml(`icon_${id}`)}
              <div style="flex:1;min-width:0">
                <div class="item-title"><span style="color:${w.color}">${w.name} +${upg}${upg >= 4 ? ' ★' : ''}</span><span>DMG ${curDmg}${unlocked && !atCap ? ` → <b style="color:var(--moss)">${nextDmg}</b>` : ''}</span></div>
                <div class="item-desc">${w.desc}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:10px;color:#d6cce0;font-family:var(--font-mono)">
              <span>SPD: <b>${spdLabel}</b></span><span>REACH: <b>${w.range.toFixed(1)}</b></span><span>POISE: <b>${w.poiseDamage}</b></span>
            </div>
            <div style="font-size:10px;color:var(--muted);line-height:1.28">
              <b>${kit.skill}</b> · <b>${kit.heavy}</b> · <span style="color:${upg >= 2 ? 'var(--moss)' : 'var(--gold)'}">${upg >= 2 ? '★ ' : '🔒 '}${kit.mastery}</span>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:auto">
              ${
                unlocked
                  ? `<button class="btn ${targetP.loadout[0] === id ? 'btn-primary' : ''}" style="padding:4px 8px;font-size:11px" data-equip="${id}:0">${targetP.loadout[0] === id ? 'Slot 1 ✓' : 'Slot 1'}</button>
                     <button class="btn ${targetP.loadout[1] === id ? 'btn-primary' : ''}" style="padding:4px 8px;font-size:11px" data-equip="${id}:1">${targetP.loadout[1] === id ? 'Slot 2 ✓' : 'Slot 2'}</button>
                     ${
                       atCap
                         ? `<button class="btn" style="padding:4px 8px;font-size:11px;margin-left:auto" disabled>${upg >= 4 ? '★ Masterwork MAX' : 'Hearth T2 for +4'}</button>`
                         : `<button class="btn btn-primary" style="padding:4px 8px;font-size:11px;margin-left:auto" data-upg="${id}" ${awayFromOakhaven ? 'disabled title="Return to Oakhaven to temper at Bram’s Forge"' : ''}>Temper +1 (${costIron}${iIco} ${costEmb}${eIco})</button>`
                     }`
                  : `<button class="btn btn-primary" style="padding:4px 9px;font-size:11px" data-upg="${id}" ${awayFromOakhaven ? 'disabled title="Return to Oakhaven to forge"' : ''}>Forge Weapon (6${iIco} 25${eIco})</button>`
              }
            </div>
          </div>`;
        })
        .join('');

      const charmsHtml = (Object.keys(CHARMS) as CharmId[])
        .map((id) => {
          const ch = CHARMS[id];
          const owned = snap.inventory.unlockedCharms.includes(id);
          const equipped = targetP.charm === id;
          return `<div class="item-card ${equipped ? 'active' : ''}">
            <div class="item-head-row">
              ${this.portraitHtml(ch.icon)}
              <div style="flex:1;min-width:0">
                <div class="item-title"><span>${ch.name}</span><span>${equipped ? 'Equipped ✓' : owned ? 'Owned' : `${ch.costIron}${iIco} ${ch.costEmbers}${eIco}`}</span></div>
                <div class="item-desc">${ch.desc}</div>
              </div>
            </div>
            <button class="btn ${owned ? '' : 'btn-primary'}" data-charm="${id}" ${!owned && awayFromOakhaven ? 'disabled title="Return to Oakhaven to forge"' : ''}>${equipped ? 'Equipped ✓' : owned ? 'Equip Charm' : `Forge Charm`}</button>
          </div>`;
        })
        .join('');

      const runes = (Object.keys(RUNES) as RuneId[])
        .map((id) => {
          const r = RUNES[id];
          const unlocked = snap.inventory.unlockedRunes.includes(id);
          const active = targetP.runes.includes(id);
          return `<div class="item-card ${active ? 'active' : ''}">
            <div class="item-title"><span style="color:${r.color}">◈ ${r.name}</span><span>${active ? 'Socketed ✓' : unlocked ? 'Owned' : 'Locked'}</span></div>
            <div class="item-desc">${r.desc}</div>
            ${
              unlocked
                ? `<button class="btn" data-rune="${id}">${active ? 'Unsocket' : 'Socket Rune'}</button>`
                : `<button class="btn btn-primary" data-unlock-rune="${id}" ${awayFromOakhaven ? 'disabled title="Return to Oakhaven to forge"' : ''}>Forge Rune (30🔥)</button>`
            }
          </div>`;
        })
        .join('');

      const ownedRelics = snap.inventory.unlockedRelics ?? [];
      const relicsHtml = (Object.keys(BOSS_RELICS) as RelicId[])
        .map((id) => {
          const rl = BOSS_RELICS[id];
          const owned = ownedRelics.includes(id);
          const equipped = targetP.relic === id;
          return `<div class="item-card ${equipped ? 'active' : ''}">
            <div class="item-head-row">
              ${this.portraitHtml(rl.icon)}
              <div style="flex:1;min-width:0">
                <div class="item-title"><span style="color:${rl.color}">★ ${rl.name}</span><span>${equipped ? 'Equipped ✓' : owned ? 'Forged' : `Defeat ${rl.source}`}</span></div>
                <div class="item-desc">${rl.desc}</div>
              </div>
            </div>
            <button class="btn ${owned && !equipped ? 'btn-primary' : ''}" data-relic="${id}" ${!owned ? 'disabled' : ''}>${equipped ? 'Unequip Relic' : owned ? 'Equip Boss Relic' : `Drop: ${rl.source}`}</button>
          </div>`;
        })
        .join('');

      const curHearthLv = Math.max(1, Math.min(3, snap.inventory.hearthLevel ?? 1));
      const nextHearth = HEARTH_TIERS.find((h) => h.level === curHearthLv + 1);
      const hearthBanner = nextHearth
        ? `<div class="stat-bar" style="border-color:var(--fire);justify-content:space-between;align-items:center;gap:10px;flex-wrap:nowrap">
             <span style="flex:1;min-width:0">${eIco} <b>Hearthfire Tier ${curHearthLv}/3</b> → <b>${nextHearth.name}</b>: ${nextHearth.desc}</span>
             <button class="btn btn-primary" style="padding:5px 10px;font-size:11px;white-space:nowrap;flex-shrink:0" id="btn-upg-hearth" ${awayFromOakhaven ? 'disabled' : ''}>Upgrade (${nextHearth.wood}${wIco} ${nextHearth.iron}${iIco} ${nextHearth.embers}${eIco})</button>
           </div>`
        : `<div class="stat-bar" style="border-color:var(--gold)">
             <span>${eIco} <b>Oakhaven Sovereign Hearth (Tier 3 MAX)</b> — +2 Max Flasks · +20 Max HP · +50% Farm Growth · +4 Masterwork Tempering Unlocked!</span>
           </div>`;

      const forgeSubTabs = `
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <button class="hud-btn ${this.forgeTab === 'all' ? 'active-seed' : ''}" data-ftab="all">All Gear</button>
          <button class="hud-btn ${this.forgeTab === 'weapons' ? 'active-seed' : ''}" data-ftab="weapons">Weapons (4)</button>
          <button class="hud-btn ${this.forgeTab === 'relics' ? 'active-seed' : ''}" data-ftab="relics">Boss Relics (${ownedRelics.length}/4)</button>
          <button class="hud-btn ${this.forgeTab === 'charms' ? 'active-seed' : ''}" data-ftab="charms">Charms (4)</button>
          <button class="hud-btn ${this.forgeTab === 'runes' ? 'active-seed' : ''}" data-ftab="runes">Skill Runes (${targetP.runes.length}/3)</button>
        </div>`;

      wrap(
        `Bram's Forge & Warden Pack (${targetP.name})`,
        `
        ${awayBanner}
        ${hearthBanner}
        ${playerTabs}
        <div class="stat-bar">
          <span>Embers: <b>${snap.inventory.embers}</b></span>
          <span>Iron: <b>${snap.inventory.iron}</b></span>
          <span>Wood: <b>${snap.inventory.wood}</b></span>
          <span>Slot 1: <b style="color:${WEAPONS[targetP.loadout[0]].color}">${WEAPONS[targetP.loadout[0]].name}</b></span>
          <span>Slot 2: <b style="color:${WEAPONS[targetP.loadout[1]].color}">${WEAPONS[targetP.loadout[1]].name}</b></span>
          <span>Relic: <b style="color:var(--gold)">${targetP.relic ? BOSS_RELICS[targetP.relic].name : 'None'}</b></span>
        </div>
        ${forgeSubTabs}
        ${this.forgeTab === 'all' || this.forgeTab === 'weapons' ? `<h3 style="margin:2px 0;color:var(--gold);font-size:13px">Frontier Weapons (Tap Combo · Shift+LMB / Hold / L / RT for Charged Heavy!)</h3><div class="card-grid-even">${weps}</div>` : ''}
        ${this.forgeTab === 'all' || this.forgeTab === 'relics' ? `<h3 style="margin:4px 0 2px;color:var(--gold);font-size:13px">Boss-Forged Masterwork Relics (Active Combat Aspects)</h3><div class="card-grid-even">${relicsHtml}</div>` : ''}
        ${this.forgeTab === 'all' || this.forgeTab === 'runes' ? `<h3 style="margin:4px 0 2px;color:var(--gold);font-size:13px">Transformative Skill Runes</h3><div class="card-grid-2">${runes}</div>` : ''}
        ${this.forgeTab === 'all' || this.forgeTab === 'charms' ? `<h3 style="margin:4px 0 2px;color:var(--gold);font-size:13px">Frontier Charms & Trinkets</h3><div class="card-grid-even">${charmsHtml}</div>` : ''}
      `
      );
      this.bind('#btn-home-ft', () => this.actions.fastTravelTo(64, 67.5, 'Oakhaven Outpost'));
      this.bind('#btn-upg-hearth', () => this.actions.upgradeHearth());
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-fplayer]').forEach((b) => {
        b.onclick = () => this.actions.selectForgePlayer(Number(b.dataset.fplayer));
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-ftab]').forEach((b) => {
        b.onclick = () => {
          this.forgeTab = b.dataset.ftab as 'all' | 'weapons' | 'charms' | 'runes' | 'relics';
          this.invalidateModal();
        };
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-relic]').forEach((b) => {
        b.onclick = () => this.actions.equipRelic(b.dataset.relic as RelicId);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((b) => {
        const [wid, sl] = b.dataset.equip!.split(':');
        b.onclick = () => this.actions.equipWeapon(wid as WeaponId, sl !== undefined ? (Number(sl) as 0 | 1) : undefined);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((b) => {
        b.onclick = () => this.actions.upgradeWeapon(b.dataset.upg as WeaponId);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-charm]').forEach((b) => {
        b.onclick = () => this.actions.forgeOrEquipCharm(b.dataset.charm as CharmId);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-rune]').forEach((b) => {
        b.onclick = () => this.actions.toggleRune(b.dataset.rune as RuneId);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-unlock-rune]').forEach((b) => {
        b.onclick = () => this.actions.unlockRune(b.dataset.unlockRune as RuneId);
      });
      return;
    }

    if (snap.modal === 'cook') {
      const awayHome = snap.nearOakhaven === false;
      const awayBanner = awayHome
        ? `<div class="stat-bar" style="border-color:var(--gold);justify-content:space-between;align-items:center">
             <span>🏕 Away from Oakhaven — return to the Hearth Kettle & Farm Beds to cook or tend crops!</span>
             <button class="btn btn-primary" style="padding:4px 9px;font-size:11px" id="btn-home-ft">Fast Travel to Oakhaven</button>
           </div>`
        : '';
      const seedIds: CropId[] = ['sunberry', 'frostmint', 'emberroot', 'ironwheat'];
      const eIco = this.miniIcon('loot_ember', '🔥');
      const seedBrushHtml = seedIds
        .map(
          (cid) =>
            `<button class="hud-btn ${this.selectedSeed === cid ? 'active-seed' : ''}" data-sel-seed="${cid}">${CROPS[cid].name} (${CROPS[cid].seedCostEmbers}${eIco})</button>`
        )
        .join('');
      const plotsHtml = snap.farmPlots
        .map((pl, idx) => {
          const status = !pl.crop
            ? 'Empty Raised Bed'
            : pl.growth >= 1
              ? `READY: ${CROPS[pl.crop].name}!`
              : `${CROPS[pl.crop].name} (${Math.round(pl.growth * 100)}%)${pl.watered ? ' · Watered' : ''}`;
          return `<div class="item-card ${pl.growth >= 1 ? 'active' : ''}" style="padding:7px 9px">
            <div class="item-head-row">
              ${this.portraitHtml(pl.crop ? (pl.growth >= 1 ? `crop_${pl.crop}` : 'crop_seed') : 'tile_soil_dry')}
              <div style="flex:1;min-width:0">
                <div class="item-title"><span>Bed ${idx + 1}</span><span>${pl.growth >= 1 ? '★' : ''}</span></div>
                <div class="item-desc">${status}</div>
              </div>
              ${
                pl.growth >= 1
                  ? `<button class="btn btn-primary" style="padding:5px 8px;font-size:11px" data-harvest-one="${pl.id}" ${awayHome ? 'disabled' : ''}>Harvest</button>`
                  : !pl.crop
                    ? `<button class="btn" style="padding:5px 8px;font-size:11px" data-plant="${pl.id}:${this.selectedSeed}" ${awayHome ? 'disabled' : ''}>Plant</button>`
                    : ''
              }
            </div>
          </div>`;
        })
        .join('');

      wrap(
        'Hearth Kettle, Blade Oils & Oakhaven Farm',
        `
        ${awayBanner}
        <div class="stat-bar">
          <span>Sun-Berry: <b>${snap.inventory.sunberry}</b></span>
          <span>Frost-Mint: <b>${snap.inventory.frostmint}</b></span>
          <span>Ember-Root: <b>${snap.inventory.emberroot}</b></span>
          <span>Iron-Wheat: <b>${snap.inventory.ironwheat}</b></span>
          <span>${snap.story.millPurified ? 'Pure Mill Water (1.85× Growth!)' : 'Mill Silt Slows Growth'}</span>
        </div>
        <div class="card-grid-2">
          <div class="item-card"><div class="item-title">Sun-Berry Hearth Stew</div><div class="item-desc">Full HP + 3 min regen, speed & +15% damage for all co-op Wardens.</div><button class="btn btn-primary" data-cook="stew" ${awayHome ? 'disabled' : ''}>Cook (2 Sun-Berry)</button></div>
          <div class="item-card"><div class="item-title">Iron-Wheat Stamina Loaf</div><div class="item-desc">+25 Max Stamina & +38% faster stamina recovery for 3.5 min!</div><button class="btn btn-primary" data-cook="loaf" ${awayHome ? 'disabled' : ''}>Bake (1 Wheat / 12${eIco})</button></div>
          <div class="item-card"><div class="item-title">Ember Blade Oil</div><div class="item-desc">Coats weapons in fire (150s) — detonates oiled foes!</div><button class="btn btn-primary" data-cook="fire_oil" ${awayHome ? 'disabled' : ''}>Brew (1 Root / 12${eIco})</button></div>
          <div class="item-card"><div class="item-title">Frost Blade Oil</div><div class="item-desc">Chills foes & primes devastating Thermal Shatter!</div><button class="btn btn-primary" data-cook="frost_oil" ${awayHome ? 'disabled' : ''}>Brew (1 Mint / 12${eIco})</button></div>
          <div class="item-card"><div class="item-title">Storm Blade Oil</div><div class="item-desc">Electrifies strikes — arcs lightning through water!</div><button class="btn btn-primary" data-cook="storm_oil" ${awayHome ? 'disabled' : ''}>Brew (1 Herb / 14${eIco})</button></div>
          <div class="item-card"><div class="item-title">Hearth Overfill Tonic</div><div class="item-desc">Overfills every Warden +1 bonus Flask above cap &amp; fills 100% Ember Energy!</div><button class="btn" data-cook="flask" ${awayHome ? 'disabled' : ''}>Brew (2 Herbs / 12${eIco})</button></div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:2px">
          <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">
            <b style="color:var(--gold);font-size:12px">Seed Brush:</b>
            ${seedBrushHtml}
          </div>
          <div style="display:flex;gap:5px">
            <button class="btn" id="btn-plant-all" style="padding:5px 8px;font-size:11px" ${awayHome ? 'disabled' : ''}>Plant All Empty</button>
            <button class="btn" id="btn-water-all" style="padding:5px 8px;font-size:11px" ${awayHome ? 'disabled' : ''}>Water All</button>
            <button class="btn btn-primary" id="btn-harvest-all" style="padding:5px 8px;font-size:11px" ${awayHome ? 'disabled' : ''}>Harvest Ready</button>
          </div>
        </div>
        <div class="card-grid-2">${plotsHtml}</div>
      `
      );
      this.bind('#btn-home-ft', () => this.actions.fastTravelTo(64, 67.5, 'Oakhaven Outpost'));
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-cook]').forEach((b) => {
        b.onclick = () =>
          this.actions.cookRecipe(b.dataset.cook as 'stew' | 'loaf' | 'fire_oil' | 'frost_oil' | 'storm_oil' | 'flask');
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-sel-seed]').forEach((b) => {
        b.onclick = () => {
          this.selectedSeed = b.dataset.selSeed as CropId;
          this.invalidateModal();
        };
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-plant]').forEach((b) => {
        const [plotId, crop] = b.dataset.plant!.split(':');
        b.onclick = () => this.actions.plantCrop(plotId, crop as CropId);
      });
      this.bind('#btn-plant-all', () => {
        for (const pl of snap.farmPlots) {
          if (!pl.crop) this.actions.plantCrop(pl.id, this.selectedSeed);
        }
      });
      this.bind('#btn-water-all', () => this.actions.waterAllCrops());
      this.bind('#btn-harvest-all', () => this.actions.harvestAllCrops());
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-harvest-one]').forEach((b) => {
        b.onclick = () => this.actions.harvestSingleCrop(b.dataset.harvestOne!);
      });
      return;
    }

    if (snap.modal === 'pets') {
      const pb = snap.petBattle;
      if (pb) {
        // PLAYABLE HEARTH-KIN BEAST SPARRING ARENA (Clean focused stage — no journal tabs, no NONE enum!)
        const intentLabel =
          pb.rivalStaggered
            ? '★ STAGGERED! (Loses next turn!)'
            : pb.rival.nextIntent === 'heavy'
              ? '▲ Preparing HEAVY CHARGE! (Use Bristle Guard!)'
              : pb.rival.nextIntent === 'guard'
                ? '◆ Bracing in Guard (Good turn to Cheer!)'
                : '⚔ Ready to Strike';
        const elTagColor: Record<string, string> = {
          fire: '#ff9c2a',
          water: '#7cc9f5',
          lightning: '#ffe27a',
          none: '#cfc8d9',
        };
        const burstColor = elTagColor[pb.petElement] ?? '#ff9c2a';
        const statusBadges = [
          pb.rivalBurn > 0 ? `<span style="color:#ff9c2a;font-size:10px;font-weight:700">[BURN ${pb.rivalBurn}T]</span>` : '',
          (pb.rivalDrench ?? 0) > 0 ? `<span style="color:#7cc9f5;font-size:10px;font-weight:700">[DRENCH ${pb.rivalDrench}T]</span>` : '',
          (pb.rivalShock ?? 0) > 0 ? `<span style="color:#ffe27a;font-size:10px;font-weight:700">[SHOCK ${pb.rivalShock}T]</span>` : '',
          (pb.rivalArmorCrack ?? 0) > 0 ? `<span style="color:#eb6c75;font-size:10px;font-weight:700">[CRACKED ${pb.rivalArmorCrack}T]</span>` : '',
          pb.rivalStaggered ? `<span style="color:#ffe27a;font-size:10px;font-weight:700">[STAGGERED]</span>` : '',
        ].join(' ');
        const benchPets = snap.pets.filter((pt) => pt.unlocked && pt.id !== pb.petId);
        const renderBenchBtn = (bp: PetEntity, forced = false) => {
          const bMax = 58 + bp.level * 14 + Math.round(bp.power * 1.4 + bp.focus * 0.8);
          const bHp = pb.petHpMap[bp.id] !== undefined ? pb.petHpMap[bp.id] : bMax;
          const fainted = bHp <= 0;
          const elLbl = PET_ELEMENT_LABEL[PET_META[bp.species].element];
          return `<button class="btn ${forced && !fainted ? 'btn-primary' : ''}" style="padding:5px 9px;font-size:11px;${fainted ? 'opacity:0.42;cursor:not-allowed' : ''}" data-pb-swap="${bp.id}" ${fainted ? 'disabled' : ''}>⇄ ${bp.name} (${elLbl} · ${fainted ? 'FAINTED' : `${bHp}/${bMax} HP`})</button>`;
        };
        const tagSwitchHtml =
          !pb.finished && !pb.awaitingForcedSwitch && benchPets.length > 0
            ? `<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:4px">
                 <span style="font-size:11px;color:var(--muted);align-self:center">Tag-Switch Partner:</span>
                 ${benchPets.map((bp) => renderBenchBtn(bp, false)).join('')}
               </div>`
            : '';
        wrap(
          `${pb.cupName} — Bout ${pb.bout}/${pb.totalBouts} · Turn ${pb.turn}`,
          `
          <div class="pet-arena-stage">
            <svg class="pet-arena-backdrop" viewBox="0 0 560 156" preserveAspectRatio="none" aria-hidden="true">
              <!-- Distant twilight pine hills & Oakhaven timber sparring fence with glowing lanterns -->
              <path d="M0 44 L60 26 L130 40 L210 22 L300 38 L390 20 L470 36 L560 24 L560 56 L0 56 Z" fill="#1d1828" />
              <rect x="0" y="50" width="560" height="5" fill="#4f3524" />
              <rect x="0" y="61" width="560" height="4" fill="#3a2518" />
              <g fill="#6b4831" stroke="#1c120d" stroke-width="1.5">
                <rect x="28" y="38" width="10" height="32" /><rect x="116" y="38" width="10" height="32" />
                <rect x="210" y="38" width="10" height="32" /><rect x="340" y="38" width="10" height="32" />
                <rect x="434" y="38" width="10" height="32" /><rect x="522" y="38" width="10" height="32" />
              </g>
              <circle cx="33" cy="36" r="5" fill="#ffe27a" /><circle cx="33" cy="36" r="14" fill="rgba(255,190,72,0.22)" />
              <circle cx="527" cy="36" r="5" fill="#ffe27a" /><circle cx="527" cy="36" r="14" fill="rgba(255,190,72,0.22)" />
              <!-- Packed golden-clay timber sparring ring floor cleanly beneath BOTH fighters & VS! -->
              <ellipse cx="280" cy="116" rx="232" ry="38" fill="#593d28" stroke="#8a6240" stroke-width="3" />
              <ellipse cx="280" cy="116" rx="194" ry="27" fill="#6b4b32" stroke="#d1a55c" stroke-width="1.5" stroke-dasharray="6 5" />
            </svg>
            <div class="pet-fighter ${pb.lastFlash === 'pet' ? 'flash' : ''}">
              <b class="pet-stage-name" style="color:var(--gold)">${pb.petName} · <span style="color:${burstColor}">${pb.petElementLabel}</span></b>
              <div class="pet-sprite-wrap"><img src="${this.atlas.getPortraitUrl(pb.petSprite)}" alt="${pb.petName}" /></div>
            </div>
            <div class="pet-vs">VS</div>
            <div class="pet-fighter ${pb.lastFlash === 'rival' ? 'flash' : ''}">
              <b class="pet-stage-name" style="color:#eb6c75">${pb.rival.name} · <span style="color:${elTagColor[pb.rival.element] ?? '#cfc8d9'}">${pb.rivalElementLabel}</span> ${statusBadges}</b>
              <div class="pet-sprite-wrap"><img src="${this.atlas.getPortraitUrl(pb.rival.sprite)}" alt="${pb.rival.name}" /></div>
            </div>
          </div>
          <div class="pet-stats-row">
            <div class="pet-stats-card">
              <div class="vial-row"><span class="vial-label">HP</span><div class="vial-track"><div class="vial-fill vial-hp" style="width:${Math.round((pb.petHp / pb.petMaxHp) * 100)}%"></div></div><span style="font-size:10px">${pb.petHp}/${pb.petMaxHp}</span></div>
              <div class="vial-row"><span class="vial-label">FOC</span><div class="vial-track"><div class="vial-fill vial-eng" style="width:${pb.petFocus}%"></div><div class="vial-threshold" style="left:35%" title="Burst Ready (35 Focus)"></div></div><span style="font-size:10px">${pb.petFocus}/100</span></div>
              <div style="font-size:10px;color:#cfc8d9;text-align:center">AGI ${pb.petAgility} ${pb.petAgility >= pb.rival.agility ? '⚡ Faster' : ''}</div>
              <div class="pet-intent-pill" style="color:${pb.petFocus >= 35 ? '#ffe07d' : '#b8e0ff'};border-color:${pb.petFocus >= 35 ? 'var(--gold)' : 'rgba(138,196,255,0.45)'}">${pb.finished ? (pb.won ? '★ CHAMPION!' : 'FAINTED') : pb.awaitingNextBout ? '★ READY FOR NEXT BOUT' : pb.petFocus >= 35 ? '★ BURST READY!' : 'Ready — Choose Move'}</div>
            </div>
            <div class="pet-stats-card">
              <div class="vial-row"><span class="vial-label">HP</span><div class="vial-track"><div class="vial-fill vial-hp" style="width:${Math.round((pb.rival.hp / pb.rival.maxHp) * 100)}%"></div></div><span style="font-size:10px">${pb.rival.hp}/${pb.rival.maxHp}</span></div>
              <div class="vial-row"><span class="vial-label">FOC</span><div class="vial-track"><div class="vial-fill vial-eng" style="width:${pb.rivalFocus ?? 25}%"></div><div class="vial-threshold" style="left:35%" title="Rival Burst Threshold (35 Focus)"></div></div><span style="font-size:10px">${pb.rivalFocus ?? 25}/100</span></div>
              <div style="font-size:10px;color:#cfc8d9;text-align:center">AGI ${pb.rival.agility} ${pb.rival.agility > pb.petAgility ? '⚡ Faster' : ''}</div>
              <div class="pet-intent-pill">${pb.finished ? (pb.won ? 'DEFEATED!' : 'VICTORIOUS') : pb.awaitingNextBout ? 'BOUT CLEARED!' : intentLabel}</div>
            </div>
          </div>
          <div style="text-align:center;font-size:11px;color:var(--muted)">Elemental Advantage: <b style="color:#ff9c2a">Flame</b> › <b style="color:#ffe27a">Storm</b> › <b style="color:#7cc9f5">Tide</b> › <b style="color:#ff9c2a">Flame</b></div>
          <div class="item-card">${pb.log.map((l) => `<div style="font-size:12px;color:var(--text)">• ${l}</div>`).join('')}</div>
          ${
            pb.finished
              ? `<div style="display:flex;gap:8px;justify-content:center">
                  <button class="btn btn-primary" id="pb-close">Return to Pen</button>
                </div>`
              : pb.awaitingNextBout
                ? `<div style="display:flex;gap:8px;justify-content:center">
                    <button class="btn btn-primary" id="pb-next-bout">⚔ Advance to Bout ${pb.bout + 1}/${pb.totalBouts} (+35% HP)</button>
                    <button class="btn" id="pb-close">Retire to Pen</button>
                  </div>`
                : pb.awaitingForcedSwitch
                  ? `<div class="item-card active" style="gap:8px;text-align:center">
                      <b style="color:var(--gold);font-size:12px">💔 ${pb.petName} fainted! Choose your next Hearth-Kin to send into the Ring:</b>
                      <div style="display:flex;gap:7px;justify-content:center;flex-wrap:wrap">
                        ${benchPets.map((bp) => renderBenchBtn(bp, true)).join('')}
                      </div>
                    </div>`
                  : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                    <button class="btn btn-primary" data-pb="strike">⚔ Quick Pounce (+28 Focus)</button>
                    <button class="btn ${pb.petFocus >= 35 ? 'btn-primary' : ''}" data-pb="element" ${pb.petFocus < 35 ? 'disabled style="opacity:0.48;cursor:not-allowed"' : `style="border-color:${burstColor}"`}>★ ${pb.petBurstName} (${pb.petFocus}/35 Focus)</button>
                    <button class="btn" data-pb="guard">◆ Bristle Guard (-65% DMG + Heal)</button>
                    <button class="btn" data-pb="cheer">♥ Warden Cheer (+Heal & +40% Next Hit)</button>
                  </div>
                  ${tagSwitchHtml}
                  <div style="text-align:center"><button class="btn" id="pb-close">Leave Sparring Ring</button></div>`
          }
        `,
          true
        );
        this.bind('#pb-next-bout', () => this.actions.nextPetCupBout());
        this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pb]').forEach((b) => {
          b.onclick = () => this.actions.petBattleMove(b.dataset.pb as PetMoveKind);
        });
        this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pb-swap]').forEach((b) => {
          b.onclick = () => this.actions.petBattleSwitch(b.dataset.pbSwap!);
        });
        this.bind('#pb-close', () => this.actions.closePetBattle());
        return;
      }

      const awayHome = snap.nearOakhaven === false;
      const awayBanner = awayHome
        ? `<div class="stat-bar" style="border-color:var(--gold);justify-content:space-between;align-items:center">
             <span>🏕 Away from Pip’s Pen — pet & switch companions anywhere, or return to Oakhaven for drills & Valley Beast Cups!</span>
             <button class="btn btn-primary" style="padding:4px 9px;font-size:11px" id="btn-home-ft">Fast Travel to Oakhaven</button>
           </div>`
        : '';
      const petCards = snap.pets
        .map((pet) => {
          const meta = PET_META[pet.species];
          const spName = `pet_${pet.species}${pet.evolved ? '_apex' : ''}_r_0`;
          return `<div class="item-card ${pet.active ? 'active' : ''}">
            <div class="item-head-row">
              ${this.portraitHtml(spName)}
              <div style="flex:1;min-width:0">
                <div class="item-title">
                  <span>${pet.name} (${pet.evolved ? `★ ${meta.apexTitle}` : meta.title})</span>
                  <span>Lv.${pet.level} ♥${pet.affection}</span>
                </div>
                <div class="item-desc">${meta.cuteDesc}</div>
              </div>
            </div>
            <div class="item-desc" style="color:#e6d5b8">${meta.combatRole}</div>
            <div class="stat-bar" style="padding:4px 7px;font-size:10px">
              <span>POW ${pet.power}</span><span>AGI ${pet.agility}</span><span>FOC ${pet.focus}</span>
              <span>Drills: <b>${Math.max(0, 2 - (pet.drillsThisLevel ?? 0))}/2</b></span>
              <span>${pet.evolved ? '★ APEX FORM' : 'Evolves Lv.4 / ♥80'}</span>
            </div>
            ${
              pet.unlocked
                ? `<div style="display:flex;gap:5px;flex-wrap:wrap">
                    <button class="btn btn-primary" data-pet-cup="${pet.id}:1" ${awayHome ? 'disabled' : ''}>🥉 Bronze Cup</button>
                    <button class="btn" data-pet-cup="${pet.id}:2" ${awayHome ? 'disabled' : ''}>🥈 Silver Cup</button>
                    <button class="btn" data-pet-cup="${pet.id}:3" ${awayHome ? 'disabled' : ''}>🥇 Gold Cup</button>
                    <button class="btn" data-pet="${pet.id}:activate">${pet.active ? 'Following ✓' : 'Follow Me'}</button>
                    <button class="btn" data-pet="${pet.id}:station">${pet.stationedAtBase ? 'Guarding ✓' : 'Guard Base'}</button>
                  </div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    <button class="btn" style="padding:4px 7px;font-size:11px" data-pet="${pet.id}:pet">♥ Pet</button>
                    <button class="btn" style="padding:4px 7px;font-size:11px" data-pet="${pet.id}:feed">🍓 Feed</button>
                    <button class="btn" style="padding:4px 7px;font-size:11px" data-pet="${pet.id}:train_pow" ${awayHome || (pet.drillsThisLevel ?? 0) >= 2 ? 'disabled' : ''}>+POW 8🔥</button>
                    <button class="btn" style="padding:4px 7px;font-size:11px" data-pet="${pet.id}:train_agi" ${awayHome || (pet.drillsThisLevel ?? 0) >= 2 ? 'disabled' : ''}>+AGI 8🔥</button>
                    <button class="btn" style="padding:4px 7px;font-size:11px" data-pet="${pet.id}:train_foc" ${awayHome || (pet.drillsThisLevel ?? 0) >= 2 ? 'disabled' : ''}>+FOC 8🔥</button>
                  </div>`
                : `<button class="btn btn-primary" data-pet="${pet.id}:adopt" ${awayHome ? 'disabled' : ''}>Befriend (35🔥 or Free Cage in Valley)</button>`
            }
          </div>`;
        })
        .join('');

      const trophies = snap.story.petCupsWon ?? [];
      const trophyStr = [1, 2, 3].map((t) => (trophies.includes(t) ? (t === 1 ? '🥉' : t === 2 ? '🥈' : '🥇') : '○')).join(' ');
      wrap(
        "Pip's Hearth-Kin Pen — Bond, Train, Battle & Evolve",
        `
        ${awayBanner}
        <div class="stat-bar">
          <span>Sun-Berries: <b>${snap.inventory.sunberry}</b></span>
          <span>Embers: <b>${snap.inventory.embers}</b></span>
          <span>Cup Trophies: <b>${trophyStr}</b></span>
          <span>${this.input.activeDevice === 'touch' ? 'Tap PET in the world to pet your companion, or rescue caged beasts in the Mill & Bastion!' : 'Press <b>[C]</b> in the world to pet your companion, or rescue caged beasts in the Mill & Bastion!'}</span>
        </div>
        <div class="card-grid-even">${petCards}</div>
      `
      );
      this.bind('#btn-home-ft', () => this.actions.fastTravelTo(64, 67.5, 'Oakhaven Outpost'));
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pet-cup]').forEach((b) => {
        const [petId, tier] = b.dataset.petCup!.split(':');
        b.onclick = () => this.actions.startPetCup(petId, Number(tier) as 1 | 2 | 3);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pet]').forEach((b) => {
        const [petId, act] = b.dataset.pet!.split(':');
        b.onclick = () =>
          this.actions.petAction(
            petId,
            act as 'pet' | 'feed' | 'train_pow' | 'train_agi' | 'train_foc' | 'activate' | 'station' | 'adopt' | 'spar'
          );
      });
      return;
    }

    if (snap.modal === 'defense') {
      const awayHome = snap.nearOakhaven === false;
      const awayBanner = awayHome
        ? `<div class="stat-bar" style="border-color:var(--gold);justify-content:space-between;align-items:center">
             <span>🏕 Away from Oakhaven — return home to build, upgrade, or repair defenses!</span>
             <button class="btn btn-primary" style="padding:4px 9px;font-size:11px" id="btn-home-ft">Fast Travel to Oakhaven</button>
           </div>`
        : '';
      const targetNode =
        snap.defenseNodes.find((n) => n.id === snap.selectedDefenseNodeId) ??
        snap.defenseNodes.find((n) => !n.kind) ??
        snap.defenseNodes[0];

      const wIco = this.miniIcon('loot_wood', '🪵');
      const iIco = this.miniIcon('loot_iron', '⛏');
      const eIco = this.miniIcon('loot_ember', '🔥');
      const buildOptions = (Object.keys(DEFENSES) as DefenseKind[])
        .map((k) => {
          const d = DEFENSES[k];
          const occupied = Boolean(targetNode.kind);
          const locked = occupied || awayHome;
          return `<div class="item-card" ${occupied ? 'style="opacity:0.62"' : ''}>
            <div class="item-head-row">
              ${this.portraitHtml(`def_${k}`)}
              <div style="flex:1;min-width:0">
                <div class="item-title"><span>${d.name}</span><span class="cost-pill">${d.wood}${wIco} ${d.iron}${iIco} ${d.embers}${eIco}</span></div>
                <div class="item-desc">${d.desc}</div>
              </div>
            </div>
            <button class="btn ${locked ? '' : 'btn-primary'}" data-build="${targetNode.id}:${k}" ${locked ? 'disabled' : ''}>${occupied ? 'Post Occupied (Demolish First)' : `Build at ${targetNode.label}`}</button>
          </div>`;
        })
        .join('');

      const nodeSummary = snap.defenseNodes
        .map(
          (n) =>
            `<button class="hud-btn" style="${n.id === targetNode.id ? 'border-color:var(--gold);color:var(--gold)' : ''}" data-sel-node="${n.id}">${n.label}: ${n.kind ? `${DEFENSES[n.kind].name.split(' ')[0]} T${n.level}` : 'Open'}</button>`
        )
        .join('');

      const manageBuiltHtml = targetNode.kind
        ? `<div class="stat-bar" style="align-items:center;justify-content:space-between">
            <span>Selected: <b>${targetNode.label}</b> — ${DEFENSES[targetNode.kind].name} (Tier ${targetNode.level}/3${targetNode.fortified ? ' · ★ Fortified' : ''} · HP ${Math.round(targetNode.hp)}/${targetNode.maxHp})</span>
            <div style="display:flex;gap:6px">
              ${targetNode.level < 3 ? `<button class="btn btn-primary" id="btn-upg-def" ${awayHome ? 'disabled' : ''}>Upgrade Tier ${targetNode.level + 1} (6${iIco} 18${eIco})</button>` : ''}
              <button class="btn btn-danger" id="btn-dem-def" ${awayHome ? 'disabled' : ''}>Demolish (+75% Refund)</button>
            </div>
          </div>`
        : '';

      // Interactive Top-Down Spatial Oakhaven Defense Blueprint SVG!
      const kindCode: Record<DefenseKind, { ch: string; col: string }> = {
        watchtower: { ch: 'A', col: '#ffe27a' },
        flametower: { ch: 'F', col: '#ff8a24' },
        frostward: { ch: 'I', col: '#8ad8ff' },
        barricade: { ch: 'B', col: '#c49b6c' },
        healshrine: { ch: 'H', col: '#93ba6a' },
        oiltrap: { ch: 'O', col: '#c48f5a' },
      };
      const blueprintNodes = snap.defenseNodes
        .map((n) => {
          const sx = Math.round(380 + (n.x - 64) * 23.0);
          const sy = Math.round(90 + (n.y - 64) * 5.0);
          const sel = n.id === targetNode.id;
          const info = n.kind ? kindCode[n.kind] : { ch: '+', col: '#7d7588' };
          const rng = n.kind ? Math.round(DEFENSES[n.kind].range * 8.4) : 0;
          const hpPct = n.kind && n.maxHp > 0 ? Math.max(0, Math.min(1, n.hp / n.maxHp)) : 0;
          const hpCol = hpPct > 0.55 ? '#93ba6a' : hpPct > 0.25 ? '#ffe27a' : '#eb6c75';
          return `
            ${rng > 0 ? `<circle cx="${sx}" cy="${sy}" r="${rng}" fill="none" stroke="${info.col}" stroke-opacity="0.24" stroke-dasharray="3 3" />` : ''}
            <g class="bp-node" data-sel-node="${n.id}" style="cursor:pointer">
              <circle cx="${sx}" cy="${sy}" r="${sel ? 13 : 10.5}" fill="${n.kind ? '#2b2238' : '#181321'}" stroke="${sel ? '#ffe07d' : info.col}" stroke-width="${sel ? 2.5 : 1.5}" />
              <text x="${sx}" y="${sy + 3.5}" text-anchor="middle" fill="${sel ? '#ffe07d' : info.col}" font-size="10.5" font-family="monospace" font-weight="800">${info.ch}</text>
              ${n.kind ? `<rect x="${sx - 11}" y="${sy + 12}" width="22" height="3" rx="1" fill="#120e17" /><rect x="${sx - 11}" y="${sy + 12}" width="${Math.round(22 * hpPct)}" height="3" rx="1" fill="${hpCol}" />` : ''}
            </g>`;
        })
        .join('');

      const blueprintHtml = `
        <div class="defense-blueprint">
          <svg viewBox="0 0 760 180" width="100%" height="134" preserveAspectRatio="xMidYMid meet" aria-label="Oakhaven Defense Blueprint">
            <rect x="2" y="2" width="756" height="176" rx="4" fill="#17131f" stroke="#5c4738" stroke-width="1.5" />
            <!-- Oakhaven Frontier Approach Roads -->
            <line x1="18" y1="90" x2="742" y2="90" stroke="#2f273d" stroke-width="12" />
            <line x1="380" y1="10" x2="380" y2="170" stroke="#2f273d" stroke-width="14" />
            <!-- Oakhaven Cobble Plaza, Farm Beds & Forge Cottage -->
            <rect x="255" y="42" width="250" height="96" rx="6" fill="#231e30" stroke="#453d54" stroke-width="1.2" />
            <rect x="272" y="66" width="24" height="10" rx="1" fill="#3a2a20" stroke="#664b36" stroke-width="0.9" />
            <rect x="272" y="82" width="24" height="10" rx="1" fill="#3a2a20" stroke="#664b36" stroke-width="0.9" />
            <rect x="272" y="98" width="24" height="10" rx="1" fill="#3a2a20" stroke="#664b36" stroke-width="0.9" />
            <rect x="454" y="54" width="38" height="24" rx="2" fill="#3d2424" stroke="#854a3b" stroke-width="1.2" />
            <text x="473" y="69" text-anchor="middle" fill="#d6c5b8" font-size="8" font-family="monospace">HALL</text>
            <text x="284" y="122" text-anchor="middle" fill="#8ea378" font-size="7.5" font-family="monospace">FARM</text>
            <!-- Corner Incoming Raid Arrows (Generous full-width spacing — ZERO overlap!) -->
            <text x="16" y="20" fill="#eb6c75" font-size="10.5" font-family="monospace" font-weight="700">↘ NW MILL APPROACH</text>
            <text x="614" y="20" fill="#eb6c75" font-size="10.5" font-family="monospace" font-weight="700">NE BASTION RAID ↙</text>
            <text x="16" y="168" fill="#eb6c75" font-size="10.5" font-family="monospace" font-weight="700">↗ SW BARROW PATH</text>
            <text x="632" y="168" fill="#eb6c75" font-size="10.5" font-family="monospace" font-weight="700">SE KILN GATE ↖</text>
            <!-- Wide Central Oakhaven Hearthfire Ring -->
            <circle cx="380" cy="90" r="24" fill="rgba(255,156,42,0.18)" stroke="#ff9c2a" stroke-width="2" />
            <text x="380" y="93.5" text-anchor="middle" fill="#ffe27a" font-size="10" font-family="monospace" font-weight="800">HEARTH</text>
            ${blueprintNodes}
          </svg>
          <div style="font-size:11px;color:var(--muted);text-align:center;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-top:4px">
            <span>Selected Post: <b style="color:var(--gold)">${targetNode.label}</b> (${targetNode.kind ? DEFENSES[targetNode.kind].name : 'Open'})</span>
            <span style="font-family:var(--font-mono);font-size:10px">A:Arrow · F:Flame · I:Frost · B:Barricade · H:Shrine · O:Oil · +:Open</span>
          </div>
        </div>
      `;

      wrap(
        'Oakhaven Homestead Defenses & Dusk-Tide Siege',
        `
        ${awayBanner}
        <div class="stat-bar">
          <span>Wood: <b>${snap.inventory.wood}</b></span>
          <span>Iron: <b>${snap.inventory.iron}</b></span>
          <span>Embers: <b>${snap.inventory.embers}</b></span>
          <span>Iron-Wheat: <b>${snap.inventory.ironwheat}</b></span>
          <span>Hearth HP: <b>${Math.round(snap.hearthHp)}/${snap.hearthMaxHp}</b></span>
          <span>Posts: <b>${snap.defenseNodes.filter((n) => n.kind).length}/${snap.defenseNodes.length}</b></span>
        </div>
        <div class="sticky-action-bar">
          <button class="btn btn-primary" id="btn-start-siege" ${awayHome ? 'disabled' : ''}>${snap.story.siegeCleared ? '⚔ Sound Horn — Endless Siege Wave!' : '⚔ Sound Horn — Begin Dusk-Tide Siege!'}</button>
          <button class="btn" id="btn-repair-def" ${awayHome ? 'disabled' : ''}>Repair All (10 Wood)</button>
          <button class="btn" id="btn-reinforce-def" ${awayHome ? 'disabled' : ''}>Fortify Barricades +60% HP (1 Wheat)</button>
        </div>
        ${blueprintHtml}
        ${manageBuiltHtml}
        <div class="card-grid-2">${buildOptions}</div>
      `
      );
      this.bind('#btn-home-ft', () => this.actions.fastTravelTo(64, 67.5, 'Oakhaven Outpost'));
      void nodeSummary;
      this.modalRoot.querySelectorAll<HTMLElement>('[data-sel-node]').forEach((b) => {
        b.onclick = () => this.actions.selectDefenseNode(b.dataset.selNode!);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-build]').forEach((b) => {
        const [nid, kind] = b.dataset.build!.split(':');
        b.onclick = () => this.actions.buildDefense(nid, kind as DefenseKind);
      });
      this.bind('#btn-upg-def', () => this.actions.upgradeDefense(targetNode.id));
      this.bind('#btn-dem-def', () => this.actions.demolishDefense(targetNode.id));
      this.bind('#btn-repair-def', () => this.actions.repairAllDefenses());
      this.bind('#btn-reinforce-def', () => this.actions.reinforceBarricades());
      this.bind('#btn-start-siege', () => this.actions.startSiege(snap.story.siegeCleared));
      return;
    }

    if (snap.modal === 'cards') {
      const m = snap.cardMatch;
      if (!m) {
        const awayHome = snap.nearOakhaven === false;
        const awayBanner = awayHome
          ? `<div class="stat-bar" style="border-color:var(--gold);justify-content:space-between;align-items:center">
               <span>🏕 Away from Oakhaven — organize your 5-card deck anywhere, or return to Old Orin’s table to duel!</span>
               <button class="btn btn-primary" style="padding:4px 9px;font-size:11px" id="btn-home-ft">Fast Travel to Oakhaven</button>
             </div>`
          : '';
        const uniqueOwned = SIGIL_CARDS.filter((c) => snap.inventory.collectedCards.includes(c.id));
        const collectionHtml = uniqueOwned
          .map((c) => {
            const count = snap.inventory.collectedCards.filter((id) => id === c.id).length;
            const inDeck = snap.cardDeck.includes(c.id);
            return `<div class="item-card ${inDeck ? 'active' : ''}">
              <div class="item-head-row">
                ${this.portraitHtml(c.sprite)}
                <div style="flex:1;min-width:0">
                  <div class="item-title"><span>${c.name} ×${count}</span><span>T${c.tier} ${EL_ICON[c.element]}</span></div>
                  <div class="item-desc" style="font-family:var(--font-mono);color:var(--text)">N:${formatRank(c.top)} E:${formatRank(c.right)} S:${formatRank(c.bottom)} W:${formatRank(c.left)}</div>
                </div>
              </div>
              <div style="display:flex;gap:5px">
                <button class="btn" data-deck="${c.id}">${inDeck ? 'In 5-Card Deck ✓' : 'Add to Deck'}</button>
                ${count > 1 ? `<button class="btn btn-primary" data-distill="${c.id}">Distill +${c.distillEmbers}🔥</button>` : ''}
              </div>
            </div>`;
          })
          .join('');
        const masteryBadge =
          uniqueOwned.length >= 18
            ? '★ Grand Archivist (+10% DMG · +15% Elem · +10%🔥)'
            : uniqueOwned.length >= 12
              ? '★ Sigil Tactician (+15% Elem · +10%🔥)'
              : uniqueOwned.length >= 6
                ? '★ Slate Scholar (+10%🔥 Ember Drops)'
                : `Collect ${6 - uniqueOwned.length} more for +10%🔥 Mastery`;
        wrap(
          'Sigil-Board — Frontier Trading Card Game',
          `
          ${awayBanner}
          <div class="stat-bar">
            <span>Collected: <b>${uniqueOwned.length}/${SIGIL_CARDS.length}</b></span>
            <span>Deck: <b>${snap.cardDeck.length}/5</b></span>
            <span>Wins: <b>${snap.story.cardWins}</b></span>
            <span style="color:var(--gold)">${masteryBadge}</span>
          </div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">
            <button class="btn btn-primary" id="cg-ai1" ${awayHome ? 'disabled' : ''}>Pip · Hearth-Kin (Novice)</button>
            <button class="btn btn-primary" id="cg-ai2m" ${awayHome ? 'disabled' : ''}>Mira · Mill & Frost (Veteran)</button>
            <button class="btn btn-primary" id="cg-ai2" ${awayHome ? 'disabled' : ''}>Smith Bram · Iron (Veteran)</button>
            <button class="btn btn-primary" id="cg-ai3" ${awayHome ? 'disabled' : ''}>Vesper Echo (Master)</button>
            <button class="btn" id="cg-2p" ${awayHome ? 'disabled' : ''}>Local 2-Player Couch Duel</button>
            ${snap.net.connected && snap.net.peers.size > 0 ? `<button class="btn btn-primary" id="cg-online" ${awayHome ? 'disabled' : ''}>⚔ Online 1v1 Duel (WebRTC)</button>` : ''}
          </div>
          <h3 style="margin:4px 0 2px;color:var(--gold);font-size:13px">Your Deck & Slate Collection (Toggle 5 cards or Distill spares!)</h3>
          <div class="card-grid-2">${collectionHtml}</div>
        `
        );
        this.bind('#btn-home-ft', () => this.actions.fastTravelTo(64, 67.5, 'Oakhaven Outpost'));
        this.bind('#cg-ai1', () => this.actions.startCardMatch('ai', 1, 'Pip (Hearth-Kin)'));
        this.bind('#cg-ai2m', () => this.actions.startCardMatch('ai', 2, 'Mira (Mill & Frost)'));
        this.bind('#cg-ai2', () => this.actions.startCardMatch('ai', 2, 'Smith Bram (Iron)'));
        this.bind('#cg-ai3', () => this.actions.startCardMatch('ai', 3, 'Vesper Echo (Master)'));
        this.bind('#cg-2p', () => this.actions.startCardMatch('local2p', 2, 'Player 2'));
        this.bind('#cg-online', () => this.actions.startCardMatch('online_pvp', 2, 'Online Friend'));
        this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-deck]').forEach((b) => {
          b.onclick = () => this.actions.toggleDeckCard(b.dataset.deck!);
        });
        this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-distill]').forEach((b) => {
          b.onclick = () => this.actions.distillCard(b.dataset.distill!);
        });
        return;
      }

      const [s0, s1] = getCardScores(m);
      const mySide: 0 | 1 = m.mode === 'online_pvp' ? (m.localSide ?? 0) : 0;
      const oppSide: 0 | 1 = mySide === 0 ? 1 : 0;
      const renderHand = (side: 0 | 1) =>
        m.hands[side]
          .map((c, idx) => {
            const active = m.turn === side && m.selectedHandIdx === idx;
            const isLockedOpp = (side === 1 && m.mode === 'ai') || (m.mode === 'online_pvp' && side !== mySide);
            const url = this.atlas.getPortraitUrl(c.sprite);
            return `<button class="sigil-hand-card owner-hand-${side} ${active ? 'selected' : ''} ${isLockedOpp ? 'ai-preview' : ''}" data-hand="${side}:${idx}" ${isLockedOpp ? 'tabindex="-1"' : ''}>
              <div class="sigil-mini-ranks">${formatRank(c.top)}<br/>${formatRank(c.left)}·${formatRank(c.right)}<br/>${formatRank(c.bottom)}</div>
              ${url ? `<img src="${url}" style="width:32px;height:32px;object-fit:contain;image-rendering:pixelated" alt="" />` : ''}
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;color:${active ? '#ffe27a' : side === 0 ? 'var(--p1-color, #7db0eb)' : 'var(--p2-color, #eb6c75)'};font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${active ? '▶ ' : ''}${c.name}</div>
                <div style="font-size:10px;color:var(--gold)">${'★'.repeat(c.tier)} ${EL_ICON[c.element]}</div>
              </div>
            </button>`;
          })
          .join('');

      const cellsHtml = m.board
        .map((cell, ci) => {
          const elTag = cell.element !== 'none' ? `<span class="sigil-el-badge">${EL_ICON[cell.element]}</span>` : '';
          if (!cell.card) {
            return `<button class="sigil-cell" data-cell="${ci}">${elTag}<span style="font-size:12px;color:#615a6e">✦</span></button>`;
          }
          const artUrl = this.atlas.getPortraitUrl(cell.card.sprite);
          const delta = getElementDelta(cell.card.element, cell.element);
          const modColor = delta > 0 ? '#93ba6a' : delta < 0 ? '#ff7d88' : '#fff6dc';
          const modBadge = delta > 0 ? '<span class="sigil-mod-pill pos">+1</span>' : delta < 0 ? '<span class="sigil-mod-pill neg">-1</span>' : '';
          const ruleCallout = cell.flipBadge ? `<span class="sigil-rule-pill">${cell.flipBadge}!</span>` : '';
          return `<button class="sigil-cell owner-${cell.owner} ${cell.justFlipped ? 'flipped' : ''}" data-cell="${ci}">
            <div class="sigil-rank-corner" style="color:${modColor}">${formatRank(cell.card.top + delta)}<br/>${formatRank(cell.card.left + delta)}·${formatRank(cell.card.right + delta)}<br/>${formatRank(cell.card.bottom + delta)}</div>
            <span class="sigil-el-badge">${EL_ICON[cell.element]}${modBadge}</span>
            ${ruleCallout}
            ${artUrl ? `<img class="sigil-art" src="${artUrl}" alt="${cell.card.name}" />` : ''}
            <div style="font-size:8.5px;font-weight:700;color:#fff6dc;margin-top:1px;line-height:1.05">${cell.card.name}</div>
            <div style="font-size:7.5px;color:var(--gold);line-height:1">${'★'.repeat(cell.card.tier)}</div>
          </button>`;
        })
        .join('');

      const prizePickerHtml =
        m.finished && m.winner === 0 && !m.prizeClaimed && m.prizeChoices && m.prizeChoices.length > 0
          ? `<div class="item-card active" style="margin-top:4px">
              <div style="font-size:12px;font-weight:800;color:var(--gold);text-align:center">★ VICTORY SPOILS — Choose 1 Slate from ${m.opponentName}'s Deck!</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">
                ${m.prizeChoices
                  .map((cid) => {
                    const pc = getCardById(cid);
                    return `<button class="btn btn-primary" style="padding:5px 9px;font-size:11px" data-claim-prize="${cid}">${pc.name} (${'★'.repeat(pc.tier)})</button>`;
                  })
                  .join('')}
              </div>
            </div>`
          : '';

      const myScore = mySide === 0 ? s0 : s1;
      const oppScore = oppSide === 0 ? s0 : s1;
      const turnLabel = m.finished
        ? m.winner === mySide
          ? 'VICTORY!'
          : m.winner === oppSide
            ? 'DEFEAT'
            : 'DRAW'
        : m.turn === mySide
          ? 'Your Turn'
          : m.opponentName;
      wrap(
        `Sigil-Board — You (${myScore}) vs ${m.opponentName} (${oppScore})`,
        `
        <div class="stat-bar">
          <span>Turn: <b style="color:${m.turn === 0 ? '#7db0eb' : '#eb6c75'}">${turnLabel}</b></span>
          <span id="sigil-hover-info" style="color:var(--gold)">${m.lastComboText}</span>
        </div>
        <div class="sigil-layout">
          <div class="sigil-hand sigil-hand-player"><b class="sigil-hand-title" style="color:${mySide === 0 ? '#7db0eb' : '#eb6c75'}">Your Slates (${m.hands[mySide].length}${window.innerWidth <= 720 ? ' · scroll →' : ''})</b><div class="sigil-hand-list">${renderHand(mySide)}</div></div>
          <div style="display:flex;flex-direction:column;align-items:center;gap:5px">
            <div class="sigil-board">${cellsHtml}</div>
            <div class="sigil-rules-key"><b>SAME</b> 2+ equal sides · <b>PLUS</b> 2+ equal sums · <b>COMBO</b> chain flips</div>
          </div>
          <div class="sigil-hand sigil-hand-opp"><b class="sigil-hand-title" style="color:${oppSide === 0 ? '#7db0eb' : '#eb6c75'}">${m.opponentName} (${m.hands[oppSide].length})</b><div class="sigil-hand-list">${renderHand(oppSide)}</div></div>
        </div>
        ${prizePickerHtml}
        ${
          m.finished
            ? `<div style="display:flex;gap:8px;justify-content:center;margin-top:6px;flex-wrap:wrap">
                ${m.rewardCardId ? `<span style="color:var(--gold);font-weight:700;align-self:center">★ Claimed Prize Slate: ${getCardById(m.rewardCardId).name}!</span>` : ''}
                ${m.winner === 'draw' ? `<button class="btn btn-primary" id="cg-sd">⚡ Sudden Death Rematch (+10🔥)</button>` : ''}
                <button class="btn ${m.winner === 'draw' ? '' : 'btn-primary'}" id="cg-rematch">Play Again</button>
                <button class="btn" id="cg-back">Back to Deck</button>
              </div>`
            : `<div style="text-align:center"><button class="btn" id="cg-back">Return to Deck</button></div>`
        }
      `,
        true
      );
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-claim-prize]').forEach((b) => {
        b.onclick = () => this.actions.claimCardPrize(b.dataset.claimPrize!);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-hand]').forEach((b) => {
        const [side, hi] = b.dataset.hand!.split(':').map(Number);
        b.onclick = () => {
          if (m.mode === 'online_pvp' && side !== mySide) return;
          if (side === m.turn) {
            this.touchPreviewCell = null;
            this.actions.selectCardHand(hi);
          }
        };
      });
      // Live FFVIII Hover Capture Preview (Desktop) + Tap-to-Preview / Tap-Again-to-Place (Mobile Touch)!
      const isTouchUi = this.input.activeDevice === 'touch' || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const cellBtns = Array.from(this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-cell]'));
      const hoverInfo = this.modalRoot.querySelector<HTMLElement>('#sigil-hover-info');
      const showCellPreview = (ci: number) => {
        cellBtns.forEach((x) => x.classList.remove('preview-flip'));
        if (m.finished || m.board[ci].card !== null) return;
        if (m.mode === 'ai' && m.turn === 1) return;
        if (m.mode === 'online_pvp' && m.turn !== mySide) return;
        const flips = previewCellCaptures(m, ci, m.selectedHandIdx);
        for (const fi of flips) cellBtns[fi]?.classList.add('preview-flip');
        const selCard = m.hands[m.turn][m.selectedHandIdx];
        if (hoverInfo && selCard) {
          const delta = getElementDelta(selCard.element, m.board[ci].element);
          const elNote = delta > 0 ? ' (+1 Elemental Bonus!)' : delta < 0 ? ' (-1 Elemental Penalty)' : '';
          hoverInfo.textContent =
            flips.length >= 2
              ? `★ PREVIEW: Flips ${flips.length} Slates!${elNote}`
              : flips.length === 1
                ? `→ PREVIEW: Flips 1 Slate${elNote}`
                : `Safe Placement${elNote}`;
        }
      };
      cellBtns.forEach((b) => {
        const ci = Number(b.dataset.cell);
        b.onclick = () => {
          if (isTouchUi && !m.finished && m.board[ci].card === null && this.touchPreviewCell !== ci) {
            this.touchPreviewCell = ci;
            showCellPreview(ci);
            if (hoverInfo) hoverInfo.textContent += ' · Tap again to place!';
            return;
          }
          this.touchPreviewCell = null;
          this.actions.playCardCell(ci);
        };
        b.onmouseenter = () => showCellPreview(ci);
        b.onmouseleave = () => {
          if (!isTouchUi) {
            cellBtns.forEach((x) => x.classList.remove('preview-flip'));
            if (hoverInfo) hoverInfo.textContent = m.lastComboText;
          }
        };
      });
      this.bind('#cg-sd', () => this.actions.startCardMatch(m.mode, m.difficulty, m.opponentName, true));
      this.bind('#cg-rematch', () => this.actions.startCardMatch(m.mode, m.difficulty, m.opponentName, false));
      this.bind('#cg-back', () => this.actions.closeCardMatch());
      return;
    }

    if (snap.modal === 'pvp') {
      const champs = PVP_CHAMPIONS.map(
        (c) => `<div class="item-card">
          <div class="item-head-row">
            ${this.portraitHtml(`enemy_${c.id}_r_0`)}
            <div>
              <div class="item-title"><span>${c.name}</span><span>${c.title}</span></div>
              <div class="item-desc">${c.desc}</div>
            </div>
          </div>
          <button class="btn btn-primary" data-champ="${c.id}">Duel ${c.name} (Best of 3)</button>
        </div>`
      ).join('');
      const bestRush = snap.story.bestBossRushSec
        ? `${Math.floor(snap.story.bestBossRushSec / 60)}m ${String(Math.floor(snap.story.bestBossRushSec % 60)).padStart(2, '0')}s`
        : 'Unclaimed';
      const rushMedal = snap.story.bestBossRushSec ? getBossRushMedal(snap.story.bestBossRushSec) : null;
      const modBtns = PVP_MODIFIERS.map(
        (m) =>
          `<button class="btn ${snap.pvp.modifier === m.id ? 'btn-primary' : ''}" data-pvp-mod="${m.id}" title="${m.desc}">${m.name}</button>`
      ).join('');
      const activeModDesc = PVP_MODIFIERS.find((m) => m.id === snap.pvp.modifier)?.desc ?? '';
      wrap(
        'The Walled Crucible Ring — PvP Duels & Boss Rush',
        `
        <div class="stat-bar">
          <span>Crucible Wins: <b>${snap.story.pvpWins}</b></span>
          <span>Boss Rush Best: <b>${bestRush}</b>${rushMedal ? ` <span style="color:${rushMedal.color};font-size:11px">(${rushMedal.label})</span>` : ' <span style="color:var(--muted);font-size:10.5px">(🥇<1:30 · 🥈<2:15 · 🥉<3:30)</span>'}</span>
          <span>Active Wardens: <b>${snap.players.length}</b></span>
        </div>
        <div class="item-card">
          <div class="item-title"><span>Arena Ruleset Modifier</span><span style="font-size:11px;color:var(--muted)">${activeModDesc}</span></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">${modBtns}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" id="pvp-local">⚔ Couch / Online Human PvP (Best of 3)</button>
          <button class="btn btn-primary" id="pvp-boss-rush" style="border-color:#ff9c2a">🔥 Trial of Four Hearths (4-Boss Rush)</button>
          ${snap.pvp.active ? `<button class="btn btn-danger" id="pvp-stop">Leave Crucible Match</button>` : ''}
        </div>
        <h3 style="margin:4px 0 2px;color:var(--gold);font-size:13px">Smart AI Crucible Champions</h3>
        <div class="card-grid-even">${champs}</div>
      `
      );
      this.bind('#pvp-local', () => this.actions.startPvp('local_pvp'));
      this.bind('#pvp-boss-rush', () => this.actions.startBossRush());
      this.bind('#pvp-stop', () => this.actions.stopPvp());
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pvp-mod]').forEach((b) => {
        b.onclick = () => this.actions.setPvpModifier(b.dataset.pvpMod as PvpModifierId);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-champ]').forEach((b) => {
        b.onclick = () => this.actions.startPvp('ai_duel', b.dataset.champ);
      });
      return;
    }

    if (snap.modal === 'pvp_result' && snap.pvpSummary) {
      const sum = snap.pvpSummary;
      const ws = sum.wardenScores ?? snap.players.slice(0, 4).map((pl) => ({
        name: pl.name,
        weapon: WEAPONS[pl.loadout[pl.weaponIndex]].name,
        kos: pl.pvpScore,
        rounds: snap.pvp.scores[pl.team] ?? 0,
      }));
      const koLabel = sum.mode === 'boss_rush' ? 'Bosses Slain' : sum.mode === 'ai_duel' ? 'Champions Slain' : 'Match KOs';
      const partyCards = ws
        .map(
          (w) => `<div class="item-card" style="padding:8px 10px">
            <div class="item-title"><span>${w.name}</span><span style="color:var(--gold);font-size:11px">${w.weapon}</span></div>
            <div style="font-size:11px;color:var(--muted)">${koLabel}: <b>${w.kos}</b>${sum.mode !== 'boss_rush' ? ` · Rounds Won: <b>${w.rounds}</b>` : ''}</div>
          </div>`
        )
        .join('');
      wrap(
        sum.won ? 'Crucible Victory — Post-Match Scorecard' : 'Crucible Match Concluded',
        `
        <div class="item-card active" style="text-align:center;padding:14px 12px;border-color:${sum.won ? 'var(--gold)' : '#eb6c75'}">
          <div style="font-size:19px;font-weight:800;color:${sum.won ? 'var(--gold)' : '#eb6c75'};letter-spacing:0.03em">${sum.title}</div>
          <div style="font-size:13px;color:var(--text);margin-top:4px">${sum.subtitle}</div>
          ${sum.medalLabel ? `<div style="margin-top:8px;font-size:13px;font-weight:800;color:${sum.medalColor ?? 'var(--gold)'}">${sum.medalLabel}</div>` : ''}
          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:8px;font-size:11.5px;color:var(--muted)">
            <span>Ruleset: <b style="color:var(--text)">${sum.modifierLabel}</b></span>
            ${sum.rewardText ? `<span>Reward: <b style="color:#ffe27a">${sum.rewardText}</b></span>` : ''}
            <span>Crucible Wins: <b style="color:var(--text)">${snap.story.pvpWins}</b></span>
          </div>
          <div style="display:flex;justify-content:center;gap:14px;flex-wrap:wrap;margin-top:6px;font-size:11px;color:#cfc4ba">
            <span>Match Parries: <b style="color:#ffe27a">${sum.matchParries ?? 0}</b></span>
            <span>Shadow-Steps: <b style="color:#96e8ff">${sum.matchShadowSteps ?? 0}</b></span>
            <span>Hearth-Links: <b style="color:#ffbe6b">${sum.matchSynergies ?? 0}</b></span>
          </div>
        </div>
        <div class="card-grid-2">${partyCards}</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:4px">
          <button class="btn btn-primary" id="pvpr-rematch">⚔ Instant Rematch</button>
          <button class="btn" id="pvpr-rules">🏆 Change Champion / Rules</button>
          <button class="btn" id="pvpr-exit">Return to Oakhaven</button>
        </div>
      `
      );
      this.bind('#pvpr-rematch', () => this.actions.rematchPvp());
      this.bind('#pvpr-rules', () => this.actions.openModal('pvp'));
      this.bind('#pvpr-exit', () => this.actions.closeModal());
      return;
    }

    if (snap.modal === 'codex') {
      const kills = snap.inventory.bestiaryKills ?? {};
      const discovered = new Set(snap.inventory.reactionsDiscovered ?? []);
      const seenCount = BESTIARY_ENTRIES.filter((b) => (kills[b.kind] ?? 0) > 0).length;
      const loreCount = snap.story.cluesFound.length;
      const secretsCount = snap.inventory.discoveries.filter((d) => d.startsWith('secret_wall')).length;
      const relicsCount = (snap.inventory.unlockedRelics ?? []).length;

      const reactHtml = REACTION_CODEX.map((rc) => {
        const known = discovered.has(rc.id);
        return `<div class="item-card ${known ? 'active' : ''}" style="${known ? `border-color:${rc.color}` : 'opacity:0.78'}">
          <div class="item-title"><span style="color:${rc.color}">${rc.name}</span><span style="font-size:10px;color:${known ? '#93ba6a' : 'var(--muted)'}">${known ? '✓ DISCOVERED' : 'UNDISCOVERED'}</span></div>
          <div style="font-size:11px;font-family:var(--font-mono);color:#ffe07d">${rc.formula}</div>
          <div class="item-desc">${rc.effect}</div>
        </div>`;
      }).join('');

      const bestiaryHtml = BESTIARY_ENTRIES.map((be) => {
        const kCount = kills[be.kind] ?? 0;
        const encountered = kCount > 0;
        return `<div class="item-card ${be.isBoss && encountered ? 'active' : ''}" style="${encountered ? '' : 'opacity:0.62'}">
          <div class="item-head-row">
            ${this.portraitHtml(be.sprite)}
            <div style="flex:1;min-width:0">
              <div class="item-title" style="gap:6px">
                <span style="color:${be.isBoss ? 'var(--gold)' : 'var(--text)'};overflow:hidden;text-overflow:ellipsis">${be.isBoss ? '★ ' : ''}${be.name}</span>
                <span style="font-size:10.5px;white-space:nowrap;flex-shrink:0;color:${encountered ? '#93ba6a' : 'var(--muted)'}">${encountered ? `Slain: ${kCount}` : be.biome}</span>
              </div>
              <div class="item-desc">${be.tactic}</div>
            </div>
          </div>
        </div>`;
      }).join('');

      const loreSet = new Set(snap.story.cluesFound);
      const loreHtml = Object.entries(LORE_ENTRIES)
        .map(([lid, entry]) => {
          const found = loreSet.has(entry.text) || loreSet.has(lid);
          return `<div class="item-card ${found ? 'active' : ''}" style="${found ? '' : 'opacity:0.6'}">
            <div class="item-title" style="gap:6px">
              <span style="color:${found ? '#a6e9ff' : 'var(--muted)'}">${found ? '◆ ' : '◇ '}${found ? entry.title : 'Unread Frontier Stele'}</span>
              <span style="font-size:10px;white-space:nowrap;flex-shrink:0;color:${found ? '#93ba6a' : 'var(--muted)'}">${found ? 'RECORDED' : 'UNREAD'}</span>
            </div>
            <div class="item-desc">${found ? entry.text : 'Explore the valley roads and ruins to uncover this carved inscription.'}</div>
          </div>`;
        })
        .join('');

      const masterChemist = discovered.size >= REACTION_CODEX.length;
      const ancientInsight = loreCount >= 6;

      wrap(
        'Surveyor’s Field Codex — Bestiary, Lore & Elemental Chemistry',
        `
        <div class="stat-bar">
          <span>Bestiary: <b>${seenCount}/${BESTIARY_ENTRIES.length}</b></span>
          <span>Reactions: <b>${discovered.size}/${REACTION_CODEX.length}</b></span>
          <span>Lore Steles: <b>${loreCount}/6</b></span>
          <span>Secret Vaults: <b>${secretsCount}/3</b></span>
          <span>Boss Relics: <b>${relicsCount}/4</b></span>
        </div>
        <div class="stat-bar" style="font-size:11px;padding:6px 10px">
          <span style="color:${masterChemist ? '#93ba6a' : 'var(--muted)'}">${masterChemist ? '★ ACTIVE' : '◇ 6/6 Reactions'}: <b>Master Chemist</b> (+12% Elemental Reaction DMG)</span>
          <span style="color:${ancientInsight ? '#93ba6a' : 'var(--muted)'}">${ancientInsight ? '★ ACTIVE' : '◇ 6/6 Lore Steles'}: <b>Ancient Ward Insight</b> (+10 Max HP & +50🔥)</span>
        </div>
        <h3 style="margin:2px 0;color:var(--gold);font-size:13px">Simulationist Elemental Chemistry Matrix (${discovered.size}/6)</h3>
        <div class="card-grid-2">${reactHtml}</div>
        <h3 style="margin:6px 0 2px;color:var(--gold);font-size:13px">Kindlefell Valley Bestiary &amp; Boss Field Notes (${seenCount}/${BESTIARY_ENTRIES.length})</h3>
        <div class="card-grid-2">${bestiaryHtml}</div>
        <h3 style="margin:6px 0 2px;color:var(--gold);font-size:13px">Valley Lore Steles &amp; Frontier Inscriptions (${loreCount}/6)</h3>
        <div class="card-grid-2">${loreHtml}</div>
      `
      );
      return;
    }

    if (snap.modal === 'coop') {
      wrap(
        'Couch Co-op & Online WebRTC Multiplayer',
        `
        <div class="stat-bar">
          <span>Active Wardens: <b>${snap.players.length}/4</b></span>
          <span>Controllers: <b>${this.input.connectedGamepads}</b></span>
          <span>Network: <b>${snap.net.statusText}</b></span>
        </div>
        <div class="item-card">
          <div class="item-title">Couch Co-op (Shared Screen · Instant Drop-In)</div>
          <div class="item-desc">Press <b>Start</b> or <b>A</b> on any Xbox/PlayStation/Switch controller to drop in anytime, or use Split-Keyboard (Arrows + Slash/Shift/Period/Comma/Quote).</div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">
            <button class="btn btn-primary" id="coop-add">+ Drop-In Local Player (${snap.players.length}/4)</button>
            ${snap.players.some((pl, idx) => idx > 0 && !pl.isRemote) ? `<button class="btn" id="coop-rem">Remove Last Local Player</button>` : ''}
            ${(() => { const sec = snap.players.find((pl, idx) => idx > 0 && !pl.isRemote); return sec ? `<button class="btn ${sec.aiControlled ? 'btn-primary' : ''}" id="coop-p2-ai">${sec.name} AI Partner: ${sec.aiControlled ? 'ACTIVE ★' : 'AUTO (4s idle)'}</button>` : ''; })()}
            <button class="btn" id="coop-split">P2 Split-Keyboard: ${snap.settings.p2KeyboardSplit ? 'ON ✓' : 'OFF'}</button>
            <button class="btn" id="coop-ff">Friendly Fire: ${snap.settings.friendlyFire ? 'ON 🔥' : 'OFF'}</button>
          </div>
        </div>
        <div class="item-card">
          <div class="item-title">Online Co-op & PvP (Peer-to-Peer WebRTC)</div>
          <div class="item-desc">Share a room code with friends to play co-op or Crucible PvP directly in Chrome—no server account needed.</div>
          <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">
            <input type="text" id="webrtc-code" value="${snap.net.roomCode || this.defaultRoomCode}" maxlength="16" style="width:150px" />
            <button class="btn btn-primary" id="webrtc-host">Host Room</button>
            <button class="btn" id="webrtc-join">Join Room</button>
            <button class="btn" id="webrtc-copy">Copy Code</button>
            <button class="btn" id="webrtc-link">Copy Invite Link</button>
            ${snap.net.connected ? `<button class="btn btn-danger" id="webrtc-leave">Disconnect</button>` : ''}
          </div>
        </div>
      `
      );
      this.bind('#coop-add', () => this.actions.addLocalPlayer());
      this.bind('#coop-rem', () => this.actions.removeLastLocalPlayer());
      this.bind('#coop-p2-ai', () => this.actions.toggleP2AiCompanion());
      this.bind('#coop-split', () => this.actions.updateSetting('p2KeyboardSplit', !snap.settings.p2KeyboardSplit));
      this.bind('#coop-ff', () => this.actions.updateSetting('friendlyFire', !snap.settings.friendlyFire));
      const codeInput = this.modalRoot.querySelector<HTMLInputElement>('#webrtc-code');
      if (codeInput) codeInput.onfocus = () => codeInput.select();
      this.bind('#webrtc-host', () => {
        const val = this.modalRoot.querySelector<HTMLInputElement>('#webrtc-code')?.value ?? '';
        this.actions.hostWebRTC(val);
      });
      this.bind('#webrtc-join', () => {
        const val = this.modalRoot.querySelector<HTMLInputElement>('#webrtc-code')?.value ?? '';
        this.actions.joinWebRTC(val);
      });
      this.bind('#webrtc-copy', () => {
        const val = this.modalRoot.querySelector<HTMLInputElement>('#webrtc-code')?.value ?? 'HEARTH-404';
        navigator.clipboard?.writeText(val).catch(() => {});
        const btn = this.modalRoot.querySelector<HTMLButtonElement>('#webrtc-copy');
        if (btn) {
          btn.textContent = 'Code Copied ✓';
          window.setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy Code'; }, 1800);
        }
      });
      this.bind('#webrtc-link', () => {
        const val = (this.modalRoot.querySelector<HTMLInputElement>('#webrtc-code')?.value ?? 'HEARTH-404').trim().toUpperCase();
        const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(val)}`;
        navigator.clipboard?.writeText(url).catch(() => {});
        const btn = this.modalRoot.querySelector<HTMLButtonElement>('#webrtc-link');
        if (btn) {
          btn.textContent = 'Invite Link Copied ✓';
          window.setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy Invite Link'; }, 1800);
        }
      });
      this.bind('#webrtc-leave', () => this.actions.leaveWebRTC());
      return;
    }

    if (snap.modal === 'rift') {
      const boonMeta: Record<string, { name: string; desc: string; r2: string; r3: string }> = {
        boon_twin_bolts: {
          name: '★ Twin-Bolt Resonance',
          desc: 'Storm-Sling fires twin forked lightning bolts every 2nd shot!',
          r2: 'Rank II: EVERY Storm-Sling shot fires twin forked lightning bolts!',
          r3: 'Rank III: Triple-forked Storm Volley on every 2nd shot + twin bolts on every other shot!',
        },
        boon_blaze_dash: {
          name: '🔥 Blaze-Step Trail',
          desc: 'Every Dash ignites a lingering ring of Cinder Fire beneath you!',
          r2: 'Rank II: Wider (+0.4r) & longer (+1.2s) Cinder Fire wake on every Dash!',
          r3: 'Rank III: Massive (+0.8r) & enduring (+2.4s) Inferno Trail on every Dash!',
        },
        boon_titan_poise: {
          name: '⚔ Titan Poise-Breaker',
          desc: '+45% Poise Break damage against Rift elites & bosses!',
          r2: 'Rank II: +75% total Poise Break damage against elites & bosses!',
          r3: 'Rank III: +105% total Poise Break damage — shatter boss guards in seconds!',
        },
        boon_vampiric: {
          name: '♥ Siphon of Ash',
          desc: 'Every strike against foes restores +2 HP to keep the run alive!',
          r2: 'Rank II: Every strike against foes restores +4 HP!',
          r3: 'Rank III: Every strike against foes restores +6 HP!',
        },
        boon_iron_heart: {
          name: '🛡 Iron-Hearth Blessing',
          desc: '+30 Max HP & instant full heal for all active co-op Wardens!',
          r2: 'Rank II: +60 total Max HP & instant full heal for all Wardens!',
          r3: 'Rank III: +90 total Max HP & instant full heal for all Wardens!',
        },
        boon_execute_edge: {
          name: '💀 Executioner’s Edge',
          desc: '+38% damage against wounded enemies below 45% HP!',
          r2: 'Rank II: +60% damage against wounded enemies below 45% HP!',
          r3: 'Rank III: +82% devastating execute damage below 45% HP!',
        },
        boon_hearth_flask: {
          name: '🧪 Extra Hearth Flask',
          desc: '+1 Max Hearth Flask & instant refill for every active Warden!',
          r2: 'Rank II: +2 total Max Hearth Flasks & instant refill for all Wardens!',
          r3: 'Rank III: +3 total Max Hearth Flasks & instant refill for all Wardens!',
        },
        boon_ember_surge: {
          name: '⚡ Full Ember Surge',
          desc: 'Instantly fills every Warden’s Ember Skill Gauge to 100%!',
          r2: 'Rank II: Refills Ember Gauge to 100% + passive +15% Weapon Skill DMG!',
          r3: 'Rank III: Refills Ember Gauge to 100% + passive +30% Weapon Skill DMG!',
        },
        boon_frost_oil: {
          name: '❄️ Glacial Blade Coating',
          desc: 'Coats all Wardens’ blades in Frost Oil for 4 minutes (shatter combos!).',
          r2: 'Rank II: Coats all Wardens’ blades in Frost Oil for 5.5 minutes!',
          r3: 'Rank III: Coats all Wardens’ blades in Frost Oil for 7 full minutes!',
        },
        boon_fire_oil: {
          name: '🔥 Wildfire Blade Coating',
          desc: 'Coats all Wardens’ blades in Ember Oil for 4 minutes (blaze blasts!).',
          r2: 'Rank II: Coats all Wardens’ blades in Ember Oil for 5.5 minutes!',
          r3: 'Rank III: Coats all Wardens’ blades in Ember Oil for 7 full minutes!',
        },
      };
      const draft = snap.pendingRiftDraft ?? [];
      const boonCounts = new Map<string, number>();
      for (const bid of snap.activeRiftBoons ?? []) boonCounts.set(bid, Math.min(3, (boonCounts.get(bid) ?? 0) + 1));
      const roman = (n: number) => (n >= 3 ? ' III' : n === 2 ? ' II' : '');
      const activeNames = Array.from(boonCounts.entries())
        .map(([id, cnt]) => `${boonMeta[id]?.name ?? id}${roman(cnt)}`)
        .join(' · ');
      const activeMuts = (snap.activeRiftMutators ?? [])
        .map((id) => `<span style="color:${RIFT_MUTATORS[id]?.color ?? 'var(--gold)'};font-weight:700">${RIFT_MUTATORS[id]?.name ?? id}</span>`)
        .join(' · ');
      const nextDepth = snap.story.riftDepth + 1;
      const echoCycle = ['Echo of Mire-Matriarch', 'Echo of Captain Vaelen', 'Echo of Barrow Revenant', 'Echo of Architect Vesper'];
      const nextEcho = echoCycle[(Math.floor(nextDepth / 3) - 1 + 4) % 4];
      wrap(
        'Ashen Rift Obelisk — Mutated Roguelite Gauntlet',
        `
        <div class="stat-bar">
          <span>Deepest Rift Cleared: <b>Depth ${snap.story.riftDepth}</b></span>
          <span>Active Boons: <b>${activeNames || 'None yet'}</b></span>
          ${activeMuts ? `<span>Mutators: ${activeMuts}</span>` : ''}
        </div>
        ${
          draft.length > 0
            ? `<h3 style="margin:2px 0;color:var(--gold);font-size:13px">Choose 1 Roguelite Ember Boon (Stackable up to Rank III!)</h3>
               <div class="card-grid-2">
                 ${draft
                   .map((bid) => {
                     const curR = boonCounts.get(bid) ?? 0;
                     const meta = boonMeta[bid];
                     const descText = curR >= 2 ? meta?.r3 ?? meta?.desc ?? '' : curR === 1 ? meta?.r2 ?? meta?.desc ?? '' : meta?.desc ?? '';
                     const rankTag = curR === 0 ? '' : ` <span style="color:#96e8ff;font-size:10px">[UPGRADE → RANK ${curR + 1 === 3 ? 'III' : 'II'}]</span>`;
                     return `<div class="item-card active">
                       <div class="item-title" style="color:var(--gold)">${meta?.name ?? bid}${rankTag}</div>
                       <div class="item-desc">${descText}</div>
                       <button class="btn btn-primary" data-pick-boon="${bid}">${curR > 0 ? `Upgrade to Rank ${curR + 1 === 3 ? 'III' : 'II'}` : 'Claim Boon'}</button>
                     </div>`;
                   })
                   .join('')}
               </div>`
            : !snap.story.barrowUnlocked
              ? `<div class="item-card">
                   <div class="item-title" style="color:#8ad8ff">❄ Rift Seal Held by the Barrow Revenant</div>
                   <div class="item-desc">The Ashen Rift Obelisk inside the Whispering Barrow cannot be safely unsealed while the <b>Barrow Revenant</b> still haunts these flagstones. Ignite the 3 Ward Braziers and vanquish the Barrow Revenant first!</div>
                 </div>`
              : `<div class="item-card active">
                   <div class="item-title">Unseal Rift Depth ${nextDepth}${nextDepth % 3 === 0 ? ` (★ RIFT ECHO: ${nextEcho.toUpperCase()}!)` : ''}</div>
                   <div class="item-desc">Rolls live <b>Rift Mutators</b> (Storm-Squall, Oil-Seep, Volatile Elites, Ash-Haste) &amp; crowned <b>Affixed Elites</b> inside the Whispering Barrow. Every 3rd Depth summons an empowered multi-phase <b>Rift Echo Boss</b> dropping Boons &amp; Boss Relics!</div>
                   <button class="btn btn-primary" id="rift-go">Begin Mutated Rift Trial</button>
                 </div>`
        }
      `
      );
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pick-boon]').forEach((b) => {
        b.onclick = () => this.actions.pickRiftBoon(b.dataset.pickBoon!);
      });
      this.bind('#rift-go', () => this.actions.launchRift());
      return;
    }

    if (snap.modal === 'ending') {
      const activePet = snap.pets.find((pt) => pt.active && pt.unlocked) ?? snap.pets[0];
      const isGolden = snap.story.endingChoice === 'rekindle';
      const deeds: string[] = [];
      if (snap.story.millPurified) deeds.push('🌊 The Flooded Mill sluices run clear again and Mira’s fields thrive.');
      if (snap.story.thornwatchReclaimed) deeds.push('🔥 Thornwatch’s Highland Signal-Fire shines across the northern ridge.');
      if (snap.story.barrowUnlocked) deeds.push('❄ The Whispering Barrow’s ancient Founder rests in peace.');
      if (getResolvedAnomalyCount(snap.story) === 0) {
        deeds.push('⚡ Defied the Unbroken Wards — marched directly into the Sunken Kiln and toppled Architect Vesper against all odds!');
      }
      if (snap.story.siegeCleared) deeds.push('🛡 Oakhaven’s ramparts withstood the Dusk-Tide Siege unbroken.');
      const builtDefs = snap.defenseNodes.filter((n) => n.kind).length;
      if (builtDefs > 0) deeds.push(`🏰 Fortified Oakhaven’s approaches with ${builtDefs} frontier defense post${builtDefs === 1 ? '' : 's'}.`);
      if ((snap.inventory.hearthLevel ?? 1) >= 2) deeds.push(`🔥 Kindled Oakhaven’s Hearthfire to Tier ${snap.inventory.hearthLevel}.`);
      const secretsFound = (snap.inventory.discoveries ?? []).filter((d) => d.startsWith('secret_wall')).length;
      if (secretsFound > 0) deeds.push(`🗺 Shattered ${secretsFound}/3 hidden frontier vault wall${secretsFound === 1 ? '' : 's'}.`);
      if (snap.story.riftDepth > 0) deeds.push(`🌀 Pierced the Ashen Rift to Depth ${snap.story.riftDepth}.`);
      const rescued = snap.pets.filter((pt) => pt.unlocked && (pt.species === 'owl' || pt.species === 'pup'));
      if (rescued.length > 0) deeds.push(`🐾 Rescued frontier Hearth-Kin (${rescued.map((p) => p.name).join(' & ')}) now call Oakhaven home.`);
      if ((snap.story.petCupsWon?.length ?? 0) > 0) deeds.push(`🏆 Valley Beast Cup Champion (${snap.story.petCupsWon!.length}/3 Trophies claimed).`);
      if (snap.story.cardWins > 0) deeds.push(`🃏 Old Orin tells tales of your ${snap.story.cardWins} Sigil-Board triumph${snap.story.cardWins === 1 ? '' : 's'}.`);
      const deedsHtml =
        deeds.length > 0
          ? `<div class="item-card" style="gap:4px">
               <div class="item-title"><span>Valley Chronicle — Echoes of Your Deeds</span></div>
               ${deeds.map((d) => `<div class="item-desc" style="color:var(--text);font-size:12px">${d}</div>`).join('')}
             </div>`
          : '';
      wrap(
        snap.story.storyCompleted ? 'CHAPTER I COMPLETE — KINDLEFELL CHRONICLE' : 'The Cracked Furnace-Heart',
        snap.story.storyCompleted
          ? `
          <div class="ending-diorama ${isGolden ? 'golden' : 'violet'}" style="padding:6px">
            <canvas id="ending-scene-canvas" width="480" height="132" style="width:100%;height:auto;image-rendering:pixelated;border-radius:3px;display:block"></canvas>
            <div class="ending-caption">${isGolden ? '★ THE GOLDEN HEARTH RESTORED ★' : '★ THE CINDER-CROWN CLAIMED ★'}</div>
          </div>
          <div class="item-card active">
            <div class="item-desc" style="font-size:13px;color:var(--text);line-height:1.45">
              ${
                isGolden
                  ? 'Warm amber light washes across Kindlefell Valley. The black silt clears, golden birch leaves dance over Oakhaven, and Bram raises his hammer beneath a crisp autumn sky. Your Hearth-Kin curls warmly beside the roaring golden Hearthfire.'
                  : 'You bind Vesper’s volatile cinder-flame to your gauntlet. Oakhaven’s Hearthfire blazes arcane violet under a luminous twilight sky, and deeper Ashen Rifts open across the frontier to test your might.'
              }
            </div>
          </div>
          ${deedsHtml}
          <div class="stat-bar">
            <span>Enemies Vanquished: <b>${snap.players.reduce((s, p) => s + p.kills, 0)}</b></span>
            <span>Anomalies Restored: <b>${getResolvedAnomalyCount(snap.story)}/3</b></span>
            <span>Perfect Parries: <b>${snap.story.parriesCount ?? 0}</b></span>
            <span>Shadow-Steps: <b>${snap.story.shadowStepsCount ?? 0}</b></span>
            ${(snap.story.coopSynergiesCount ?? 0) > 0 ? `<span>Co-op Synergies: <b>${snap.story.coopSynergiesCount}</b></span>` : ''}
            <span>Secrets Found: <b>${secretsFound}/3</b></span>
            <span>Sigil Slates: <b>${new Set(snap.inventory.collectedCards).size}/${SIGIL_CARDS.length}</b></span>
            <span>Clear Time: <b>${Math.floor((snap.story.playSeconds ?? 0) / 60)}m ${String(Math.floor((snap.story.playSeconds ?? 0) % 60)).padStart(2, '0')}s</b></span>
            <span>Companion: <b>${activePet?.name ?? 'Pippin'} Lv.${activePet?.level ?? 1}</b></span>
          </div>
          <div style="display:flex;gap:8px;justify-content:center">
            <button class="btn btn-primary" id="end-continue">Continue Exploring Endgame (Rifts · Endless Sieges · PvP)</button>
          </div>
        `
          : `
          <div class="item-card">
            <div class="item-title">Vesper lies defeated — The Furnace-Heart trembles</div>
            <div class="item-desc" style="font-size:13px;color:var(--text)">
              Architect Vesper broke the ancient ward trying to hoard an undying flame—sacrificing Oakhaven to feed the Kiln. Now the molten core responds to your hand.
            </div>
          </div>
          <div class="card-grid-even">
            <div class="item-card active">
              <div class="item-title">Rekindle the Hearth-Ward</div>
              <div class="item-desc">Seal the Kiln with golden warmth, restoring clear autumn skies over Oakhaven (+100 Embers &amp; Golden Hearth Blessing: +20 Max HP, +1 Max Flask &amp; +12% Stamina Regen!).</div>
              <button class="btn btn-primary" id="choose-rekindle">Rekindle the Hearth-Ward</button>
            </div>
            <div class="item-card">
              <div class="item-title">Claim the Cinder-Crown</div>
              <div class="item-desc">Absorb the Kiln’s volatile flame (all 6 Skill Runes, +120 Embers &amp; Cinder-Crown Aspect: +15% Weapon Skill &amp; Reaction DMG + +25% Ember Energy Gain!).</div>
              <button class="btn btn-danger" id="choose-crown">Claim the Cinder-Crown</button>
            </div>
          </div>
        `
      );
      if (snap.story.storyCompleted) this.drawEndingSceneCanvas(isGolden, activePet, snap.players.length);
      this.bind('#choose-rekindle', () => this.actions.chooseEnding('rekindle'));
      this.bind('#choose-crown', () => this.actions.chooseEnding('cinder_crown'));
      this.bind('#end-continue', () => this.actions.closeModal());
      return;
    }

    if (snap.modal === 'pause') {
      const saveKb = (getSaveSizeBytes() / 1024).toFixed(1);
      wrap(
        'Kindlefell — Menu & Settings',
        `
        <div class="stat-bar">
          <span>FPS: <b>${snap.fps}</b></span>
          <span>Local Save: <b>${saveKb} kB / 500 kB</b></span>
          <span>Input: <b>${this.input.activeDevice.toUpperCase()}</b></span>
        </div>
        <div class="card-grid-even">
          <div class="item-card">
            <div class="item-title">Audio & Game Feel</div>
            <label style="font-size:11px">Master Volume (<span id="s-master-val">${Math.round(snap.settings.masterVolume * 100)}%</span>)<input type="range" id="s-master" min="0" max="1" step="0.05" value="${snap.settings.masterVolume}" style="width:100%" /></label>
            <label style="font-size:11px">SFX Volume (<span id="s-sfx-val">${Math.round(snap.settings.sfxVolume * 100)}%</span>)<input type="range" id="s-sfx" min="0" max="1" step="0.05" value="${snap.settings.sfxVolume}" style="width:100%" /></label>
            <label style="font-size:11px">Music Volume (<span id="s-music-val">${Math.round(snap.settings.musicVolume * 100)}%</span>)<input type="range" id="s-music" min="0" max="1" step="0.05" value="${snap.settings.musicVolume}" style="width:100%" /></label>
            <label style="font-size:11px">Screen Shake (<span id="s-shake-val">${Math.round(snap.settings.screenShake * 100)}%</span>)<input type="range" id="s-shake" min="0" max="1" step="0.1" value="${snap.settings.screenShake}" style="width:100%" /></label>
          </div>
          <div class="item-card">
            <div class="item-title">Display & Accessibility</div>
            <button class="btn" id="s-scale">Pixel Scale: ${snap.settings.pixelScaleMode.toUpperCase()}</button>
            <button class="btn" id="s-dmg">Damage Numbers: ${snap.settings.damageNumbers ? 'ON' : 'OFF'}</button>
            <button class="btn" id="s-cb">Colorblind Palette: ${snap.settings.colorblindMode ? 'ON (Cyan/Amber)' : 'OFF'}</button>
            <button class="btn" id="s-flash">Reduced Flash: ${snap.settings.reducedFlash ? 'ON' : 'OFF'}</button>
            <button class="btn" id="s-fs">Toggle Fullscreen</button>
          </div>
        </div>
        <div class="item-card" style="padding:8px 10px">
          <div class="item-title">Controls Quick-Reference (Keyboard · Controller · Couch Co-op)</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:6px;font-size:10.5px;color:#dfd6e6;font-family:var(--font-mono)">
            <div><b style="color:var(--gold)">P1 Keyboard:</b> WASD Move · LMB/J Combo · Shift+LMB / Hold / L Heavy · Space Dash · RMB/K Parry · Q Skill · R Swap · F Flask · E Act · C Pet · G Ping · M Map · I Pack</div>
            <div><b style="color:var(--gold)">Controller:</b> LS Move · RS Aim · X Combo · RT Heavy · B Dash · LB Parry · Y Skill · RB Swap · LT Flask · A Act · R3 Pet · L3 Ping · View Map · LB+View Pack · Start Drop-In</div>
            <div><b style="color:var(--gold)">P2 Split-KB:</b> Arrows Move · / Attack · ] Heavy · R-Shift Dash · . Parry · , Skill · ' Swap · ; Flask · Enter Act (or plug in any USB/Bluetooth gamepad!)</div>
          </div>
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap">
          <button class="btn btn-primary" id="p-resume">Resume</button>
          ${snap.pvp.active ? `<button class="btn btn-danger" id="p-leave-pvp">Leave Crucible Match</button>` : ''}
          <button class="btn" id="p-save">Save Now</button>
          <button class="btn" id="p-title">Title Screen</button>
          <button class="btn btn-danger" id="p-reset">${this.confirmResetSave ? 'Confirm Wipe Save? (Click Again)' : 'Reset Save'}</button>
          <button class="btn" id="p-exit" style="margin-left:auto" title="Return to site root (/)">Exit Game</button>
        </div>
      `
      );
      this.bind('#p-resume', () => {
        this.confirmResetSave = false;
        this.actions.closeModal();
      });
      this.bind('#p-leave-pvp', () => {
        this.actions.stopPvp();
        this.actions.closeModal();
      });
      this.bind('#p-save', () => this.actions.manualSave());
      this.bind('#p-title', () => {
        this.confirmResetSave = false;
        this.actions.openModal('title');
      });
      this.bind('#p-reset', () => {
        if (!this.confirmResetSave) {
          this.confirmResetSave = true;
          this.invalidateModal();
        } else {
          this.confirmResetSave = false;
          this.actions.resetSave();
        }
      });
      this.bind('#p-exit', () => this.actions.exitToRoot());
      this.bind('#s-fs', () => this.actions.toggleFullscreen());
      this.bind('#s-dmg', () => this.actions.updateSetting('damageNumbers', !snap.settings.damageNumbers));
      this.bind('#s-cb', () => this.actions.updateSetting('colorblindMode', !snap.settings.colorblindMode));
      this.bind('#s-flash', () => this.actions.updateSetting('reducedFlash', !snap.settings.reducedFlash));
      this.bind('#s-scale', () => {
        const order: Array<SettingsData['pixelScaleMode']> = ['auto', 'crisp', 'wide'];
        const next = order[(order.indexOf(snap.settings.pixelScaleMode) + 1) % order.length];
        this.actions.updateSetting('pixelScaleMode', next);
      });
      const bindRange = (sel: string, k: 'masterVolume' | 'sfxVolume' | 'musicVolume' | 'screenShake') => {
        const el = this.modalRoot.querySelector<HTMLInputElement>(sel);
        const valEl = this.modalRoot.querySelector<HTMLElement>(`${sel}-val`);
        if (el) {
          el.oninput = () => {
            const v = parseFloat(el.value);
            if (valEl) valEl.textContent = `${Math.round(v * 100)}%`;
            this.actions.updateSetting(k, v);
          };
        }
      };
      bindRange('#s-master', 'masterVolume');
      bindRange('#s-sfx', 'sfxVolume');
      bindRange('#s-music', 'musicVolume');
      bindRange('#s-shake', 'screenShake');
    }
  }

  private drawEndingSceneCanvas(isGolden: boolean, activePet: PetEntity | undefined, playerCount = 1): void {
    const cv = this.modalRoot.querySelector<HTMLCanvasElement>('#ending-scene-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const W = cv.width;

    // 1. Hand-painted pixel-stepped twilight / golden dawn sky gradient
    const skyBands = isGolden
      ? ['#2d1f36', '#4a2a3d', '#753d34', '#ad5e34', '#d98a42', '#f2be6b']
      : ['#110b1c', '#211338', '#3a1a59', '#5e277d', '#873ba3', '#b85cd6'];
    const bandH = Math.ceil(78 / skyBands.length);
    skyBands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * bandH, W, bandH + 1);
    });

    // 2. Pixel-stepped round setting sun / Cinder-Eclipse moon + concentric warm halo rings + stars!
    const drawPixelDisc = (cx: number, cy: number, r: number, col: string) => {
      ctx.fillStyle = col;
      for (let dy = -r; dy <= r; dy += 2) {
        const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
        ctx.fillRect(cx - hw, cy + dy, hw * 2, 2);
      }
    };
    const cx = Math.round(W * 0.5);
    drawPixelDisc(cx, 34, 22, isGolden ? 'rgba(255,196,92,0.22)' : 'rgba(196,102,240,0.22)');
    drawPixelDisc(cx, 34, 14, isGolden ? 'rgba(255,222,138,0.42)' : 'rgba(220,145,255,0.42)');
    drawPixelDisc(cx, 34, 8, isGolden ? '#fff6d1' : '#f5d4ff');
    for (let i = 0; i < 34; i++) {
      // Deterministic 2D bit-hash scatter (ZERO linear diagonal star stripes!)
      const hx = Math.imul(i + 17, 2654435761) >>> 0;
      const hy = Math.imul(i + 41, 2246822519) >>> 0;
      const sx = 6 + ((hx >>> 9) % (W - 12));
      const sy = 4 + ((hy >>> 11) % 38);
      if (Math.hypot(sx - cx, sy - 34) < 26) continue;
      ctx.fillStyle = i % 3 === 0 ? '#fff6dc' : i % 3 === 1 ? '#ffe3a8' : '#d8c4eb';
      const sz = i % 5 === 0 ? 2 : 1;
      ctx.fillRect(sx, sy, sz, sz);
    }

    // 3. Distant Kindlefell Valley mountain ridge silhouettes
    ctx.fillStyle = isGolden ? '#3c2938' : '#1d132b';
    for (let x = 0; x < W; x += 4) {
      const mh = Math.round(18 + Math.sin(x * 0.022) * 11 + Math.cos(x * 0.058) * 6);
      ctx.fillRect(x, 80 - mh, 4, mh);
    }

    // 4. Oakhaven autumn meadow & flagstone plaza foreground (full-bleed 480px panorama!)
    ctx.fillStyle = isGolden ? '#30472e' : '#241e30';
    ctx.fillRect(0, 80, W, 52);
    ctx.fillStyle = isGolden ? '#48633e' : '#332a42';
    ctx.fillRect(0, 84, W, 12);
    ctx.fillStyle = '#474252';
    ctx.fillRect(108, 94, 266, 38);
    ctx.fillStyle = '#332d3d';
    ctx.fillRect(108, 94, 266, 2);
    ctx.fillStyle = '#5c5669';
    for (let gx = 114; gx < 366; gx += 16) {
      ctx.fillRect(gx, 98, 12, 8);
      ctx.fillRect(gx + 6, 110, 12, 8);
    }
    // Warm golden/violet Hearthfire ground glow radiating across the Oakhaven celebration terrace!
    drawPixelDisc(184, 110, 44, isGolden ? 'rgba(255,186,74,0.16)' : 'rgba(202,116,255,0.16)');
    drawPixelDisc(184, 108, 24, isGolden ? 'rgba(255,214,120,0.24)' : 'rgba(226,154,255,0.22)');

    // 5. Composite actual pixel-art atlas sprites onto the living Oakhaven plaza!
    const drawAtlasSp = (name: string, x: number, y: number, scale = 1) => {
      const f = this.atlas.get(name);
      if (!f || !this.atlas.diffuse) return;
      ctx.drawImage(
        this.atlas.diffuse,
        f.x,
        f.y,
        f.w,
        f.h,
        Math.round(x - f.ax * scale),
        Math.round(y - f.ay * scale),
        Math.round(f.w * scale),
        Math.round(f.h * scale)
      );
    };
    // Strict integer 1x sprite compositing across full 480px panorama (ZERO fractional pixel warping or side letterboxes!)
    drawAtlasSp('prop_birch_0', 48, 108, 1);
    drawAtlasSp('prop_birch_1', 96, 102, 1);
    drawAtlasSp('prop_pine', 428, 110, 1);
    drawAtlasSp('prop_pine', 388, 103, 1);
    drawAtlasSp('prop_cottage', 326, 116, 1);
    drawAtlasSp('prop_hearth_0', 184, 116, 1);
    drawAtlasSp('hero0_se_idle0', 224, 116, 1);
    // Celebrate Co-op runs by rendering ALL active Wardens beside the restored Hearthfire!
    if (playerCount > 1) drawAtlasSp('hero1_sw_idle0', 146, 116, 1);
    if (playerCount > 2) drawAtlasSp('hero2_se_idle0', 284, 116, 1);
    if (playerCount > 3) drawAtlasSp('hero3_sw_idle0', 124, 116, 1);
    if (activePet) drawAtlasSp(`pet_${activePet.species}${activePet.evolved ? '_apex' : ''}_r_0`, 254, 116, 1);

    // 6. Floating celebratory golden/violet embers
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = isGolden ? '#ffe27a' : '#e69cff';
      ctx.fillRect((i * 23 + 34) % W, 46 + ((i * 19) % 58), 2, 2);
    }
  }

  private drawParchmentMap(snap: UISnapshot): void {
    const cv = this.modalRoot.querySelector<HTMLCanvasElement>('#parchment-map');
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const W = cv.width;
    const H = cv.height;
    const s = W / 128;

    const colors: Record<TileKind, string> = {
      grass: '#7d8a5c',
      autumn: '#b8763e',
      road: '#c4a678',
      cobble: '#9e968c',
      soil_dry: '#8f6948',
      soil_wet: '#6e4e34',
      water: '#4f7f96',
      mire: '#4a664b',
      mud: '#6e5742',
      crag: '#7d756e',
      barrow: '#8a8694',
      basalt: '#473e47',
      magma: '#d95b26',
      bridge: '#b58654',
      wall: '#332929',
      palisade: '#593c28',
    };

    const charted = snap.exploredChunks;
    const isChunkCharted = (cx: number, cy: number): boolean =>
      !charted || snap.story.storyCompleted || (cx >= 0 && cx < 16 && cy >= 0 && cy < 16 && charted.has(cy * 16 + cx));

    for (let y = 0; y < 128; y++) {
      const cy = y >> 3;
      const ly = y & 7;
      for (let x = 0; x < 128; x++) {
        const cx = x >> 3;
        const lx = x & 7;
        let showTile = isChunkCharted(cx, cy);
        // Organic feathered parchment fog transition along charted chunk boundaries (eliminates blocky 8x8 square borders!)
        if (showTile && charted && !snap.story.storyCompleted) {
          const nU = !isChunkCharted(cx, cy - 1) && ly < 2;
          const nD = !isChunkCharted(cx, cy + 1) && ly > 5;
          const nL = !isChunkCharted(cx - 1, cy) && lx < 2;
          const nR = !isChunkCharted(cx + 1, cy) && lx > 5;
          if (nU || nD || nL || nR) {
            const dither = ((x * 17 + y * 31) & 3) === 0 || (lx === 0 && nL) || (lx === 7 && nR) || (ly === 0 && nU) || (ly === 7 && nD);
            if (dither) showTile = false;
          }
        }
        if (!showTile) {
          // Aged frontier charcoal parchment (uncharted wilderness until explored!)
          const grain = ((x * 13 + y * 29) & 7) === 0;
          ctx.fillStyle = grain ? '#3e332c' : '#352b25';
        } else {
          ctx.fillStyle = colors[snap.tiles[y * 128 + x]] ?? '#7d8a5c';
        }
        ctx.fillRect(x * s, y * s, s, s);
      }
    }

    ctx.strokeStyle = 'rgba(42, 26, 18, 0.22)';
    ctx.lineWidth = 1;
    for (let g = 32; g < 128; g += 32) {
      ctx.beginPath();
      ctx.moveTo(g * s, 0);
      ctx.lineTo(g * s, H);
      ctx.moveTo(0, g * s);
      ctx.lineTo(W, g * s);
      ctx.stroke();
    }
    const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, W * 0.65);
    vig.addColorStop(0, 'rgba(245, 224, 180, 0.08)');
    vig.addColorStop(1, 'rgba(38, 22, 14, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Compass Rose
    const cx = W - 34;
    const cy = H - 34;
    ctx.strokeStyle = '#f5e4bc';
    ctx.fillStyle = '#f5e4bc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 15);
    ctx.lineTo(cx, cy + 15);
    ctx.moveTo(cx - 15, cy);
    ctx.lineTo(cx + 15, cy);
    ctx.stroke();
    ctx.font = 'bold 10px serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - 20);

    // Labeled Crucible Stone Ring on Map (placed cleanly BELOW ring center so it NEVER crowds The Sunken Kiln label!)
    ctx.font = 'bold 9px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#18100d';
    ctx.fillText('Crucible Ring', CRUCIBLE_CENTER.x * s + 1, CRUCIBLE_CENTER.y * s + 14);
    ctx.fillStyle = '#ffe27a';
    ctx.fillText('Crucible Ring', CRUCIBLE_CENTER.x * s, CRUCIBLE_CENTER.y * s + 13);

    for (const lm of snap.landmarks) {
      const lx = lm.x * s;
      const ly = lm.y * s;
      const lmCharted = isChunkCharted(Math.floor(lm.x) >> 3, Math.floor(lm.y) >> 3);
      if (lmCharted || lm.id === 'oakhaven') {
        ctx.fillStyle = '#1d1412';
        ctx.beginPath();
        ctx.arc(lx, ly, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = lm.smokeColor ?? '#f5ce5b';
        ctx.beginPath();
        ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Diegetic BotW Smoke-Plume Wisp over uncharted frontier landmarks!
        const wisp = ctx.createRadialGradient(lx, ly, 1, lx, ly, 13);
        wisp.addColorStop(0, lm.smokeColor ?? '#f5ce5b');
        wisp.addColorStop(1, 'rgba(30,22,18,0)');
        ctx.fillStyle = wisp;
        ctx.beginPath();
        ctx.arc(lx, ly, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = lm.smokeColor ?? '#f5ce5b';
        ctx.beginPath();
        ctx.arc(lx, ly - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Offset Oakhaven & Amber Crossroads ABOVE their pins; Sunken Kiln cleanly BELOW in SE uncharted ash (zero overlap with Oakhaven or Crucible Ring!)
      const labelY = lm.id === 'oakhaven' ? ly - 13 : lm.id === 'birchwoods' ? ly - 12 : lm.id === 'kiln' ? ly + 15 : ly + 16;
      const pinText = lmCharted || lm.id === 'oakhaven' ? lm.name : `${lm.name} (Plume)`;
      ctx.font = lmCharted || lm.id === 'oakhaven' ? 'bold 10.5px Trebuchet MS, sans-serif' : 'bold 10.5px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      const halfW = ctx.measureText(pinText).width * 0.5 + 8;
      const labelX = Math.max(halfW, Math.min(W - halfW, lx));
      ctx.fillStyle = '#18100d';
      ctx.fillText(pinText, labelX + 1, labelY + 1);
      ctx.fillStyle = lmCharted || lm.id === 'oakhaven' ? '#fff3d4' : '#f2e0be';
      ctx.fillText(pinText, labelX, labelY);
    }

    for (const p of snap.players) {
      const px = p.x * s;
      const py = p.y * s;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#120e17';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private bind(sel: string, fn: () => void): void {
    const el = this.modalRoot.querySelector<HTMLElement>(sel);
    if (el) el.onclick = fn;
  }
}
