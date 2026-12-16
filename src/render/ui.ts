import { RUNES, WEAPONS, type RuneId, type SettingsData, type WeaponId } from '../config';
import type { InputManager } from '../core/input';
import { getSaveSizeBytes } from '../core/storage';
import { CROPS, DEFENSES } from '../entities/homestead';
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
  SIGIL_CARDS,
  type CardMatchState,
} from '../systems/cardGame';
import { PVP_CHAMPIONS, type PvpMatchState } from '../systems/pvp';
import { getDiegeticHint, getResolvedAnomalyCount } from '../world/story';
import type { WorldLandmark } from '../world/worldGen';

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
  | 'coop'
  | 'rift'
  | 'pause'
  | 'ending';

export interface UIActions {
  startOrContinue: (forceNew?: boolean) => void;
  closeModal: () => void;
  openModal: (m: ModalKind) => void;
  toggleFullscreen: () => void;
  exitToRoot: () => void;
  fastTravelOakhaven: () => void;
  equipWeapon: (id: WeaponId) => void;
  upgradeWeapon: (id: WeaponId) => void;
  toggleRune: (id: RuneId) => void;
  unlockRune: (id: RuneId) => void;
  cookRecipe: (r: 'stew' | 'fire_oil' | 'frost_oil' | 'storm_oil' | 'flask') => void;
  plantCrop: (plotId: string, crop: CropId) => void;
  waterAllCrops: () => void;
  harvestAllCrops: () => void;
  petAction: (petId: string, act: 'pet' | 'feed' | 'train_pow' | 'train_agi' | 'train_foc' | 'activate' | 'station' | 'adopt') => void;
  buildDefense: (nodeId: string, kind: DefenseKind) => void;
  repairAllDefenses: () => void;
  startSiege: (endless: boolean) => void;
  startCardMatch: (mode: 'ai' | 'local2p', diff: 1 | 2 | 3) => void;
  selectCardHand: (idx: number) => void;
  playCardCell: (cellIdx: number) => void;
  distillCard: (cardId: string) => void;
  startPvp: (mode: 'ai_duel' | 'local_pvp', champId?: string) => void;
  stopPvp: () => void;
  addLocalPlayer: () => void;
  removeLastLocalPlayer: () => void;
  hostWebRTC: (code: string) => void;
  joinWebRTC: (code: string) => void;
  leaveWebRTC: () => void;
  launchRift: () => void;
  chooseEnding: (choice: 'rekindle' | 'cinder_crown') => void;
  updateSetting: <K extends keyof SettingsData>(k: K, v: SettingsData[K]) => void;
  manualSave: () => void;
  resetSave: () => void;
}

export interface UISnapshot {
  modal: ModalKind;
  hasSave: boolean;
  biomeTitle: string;
  timeOfDayLabel: string;
  players: PlayerEntity[];
  pets: PetEntity[];
  activeBoss: EnemyEntity | null;
  inventory: InventoryState;
  story: StoryState;
  farmPlots: FarmPlot[];
  defenseNodes: DefenseNode[];
  selectedDefenseNodeId: string | null;
  cardMatch: CardMatchState | null;
  pvp: PvpMatchState;
  net: WebRTCMultiplayer;
  settings: SettingsData;
  toastText: string;
  fps: number;
  tiles: TileKind[];
  landmarks: WorldLandmark[];
}

export class GameUI {
  private hudRoot: HTMLElement;
  private modalRoot: HTMLElement;
  private bannerEl: HTMLElement;
  private actions: UIActions;
  private input: InputManager;
  private lastHudStamp = '';
  private lastModalKey = '';

  constructor(
    hudRoot: HTMLElement,
    modalRoot: HTMLElement,
    bannerEl: HTMLElement,
    actions: UIActions,
    input: InputManager
  ) {
    this.hudRoot = hudRoot;
    this.modalRoot = modalRoot;
    this.bannerEl = bannerEl;
    this.actions = actions;
    this.input = input;
  }

  invalidateModal(): void {
    this.lastModalKey = '';
  }

  render(snap: UISnapshot): void {
    // Explicit main story completion banner (both atmospheric & verifiable by agents!)
    if (snap.story.storyCompleted) {
      this.bannerEl.hidden = false;
      this.bannerEl.dataset.storyCompleted = 'true';
      this.bannerEl.dataset.ending = snap.story.endingChoice;
      this.bannerEl.textContent =
        snap.story.endingChoice === 'rekindle'
          ? '★ CHAPTER I COMPLETE — GOLDEN HEARTH RESTORED (ENDGAME ACTIVE)'
          : '★ CHAPTER I COMPLETE — CINDER-CROWN CLAIMED (ENDGAME ACTIVE)';
    } else {
      this.bannerEl.hidden = true;
      this.bannerEl.dataset.storyCompleted = 'false';
    }

    // 1. Minimal Diegetic HUD (only during live gameplay!)
    if (snap.modal === 'title') {
      if (this.lastHudStamp !== 'empty') {
        this.hudRoot.innerHTML = '';
        this.lastHudStamp = 'empty';
      }
    } else {
      const p0 = snap.players[0];
      const pet = snap.pets.find((pt) => pt.active && pt.unlocked);
      const stamp = [
        snap.biomeTitle,
        snap.timeOfDayLabel,
        snap.toastText,
        snap.players.map((p) => `${Math.round(p.hp)}/${p.maxHp}/${Math.round(p.stamina)}/${Math.round(p.energy)}/${p.potions}/${p.weaponIndex}/${p.bladeOil}/${p.hearthBuffTimer > 0 ? 1 : 0}`).join('|'),
        pet ? `${pet.name}:${pet.level}:${pet.affection}:${pet.evolved}` : 'none',
        snap.activeBoss ? `${snap.activeBoss.name}:${Math.round(snap.activeBoss.hp)}/${snap.activeBoss.maxHp}:${snap.activeBoss.phase}` : 'noboss',
        snap.inventory.embers,
        snap.story.siegeActive ? snap.story.siegeWave : 0,
        snap.pvp.active ? `${snap.pvp.round}:${snap.pvp.scores.join('-')}` : 'nopvp',
        this.input.activeDevice,
      ].join('#');

      if (stamp !== this.lastHudStamp) {
        this.lastHudStamp = stamp;
        this.renderHUD(snap);
      }
    }

    // 2. Active Modal / Title Overlay (re-rendered only when state changes!)
    const modalKey =
      snap.modal === null
        ? 'none'
        : `${snap.modal}|${snap.hasSave}|${snap.players.length}|${snap.inventory.embers}|${snap.inventory.iron}|${snap.inventory.wood}|${snap.inventory.sunberry}|${snap.inventory.collectedCards.length}|${snap.story.storyCompleted}|${snap.story.endingChoice}|${snap.net.statusText}|${snap.cardMatch ? `${snap.cardMatch.turn}:${snap.cardMatch.selectedHandIdx}:${snap.cardMatch.finished}:${snap.cardMatch.lastComboText}` : ''}|${snap.selectedDefenseNodeId ?? ''}`;

    if (modalKey !== this.lastModalKey) {
      this.lastModalKey = modalKey;
      this.renderModal(snap);
    }
  }

  private renderHUD(snap: UISnapshot): void {
    const g = (a: 'attack' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'map') =>
      this.input.glyph(a);
    const p0 = snap.players[0];
    const wep = WEAPONS[p0.loadout[p0.weaponIndex]];
    const altWep = WEAPONS[p0.loadout[p0.weaponIndex === 0 ? 1 : 0]];
    const activePet = snap.pets.find((pt) => pt.active && pt.unlocked);

    const playersHtml = snap.players
      .map(
        (p) => `
      <div class="hud-player-card">
        <div class="hud-player-header">
          <span>${p.name}${p.state === 'downed' ? ' (DOWN)' : ''}</span>
          <span>Flasks: ${p.potions}/${p.maxPotions}</span>
        </div>
        <div class="vial-row"><span class="vial-label">HP</span><div class="vial-track"><div class="vial-fill vial-hp" style="width:${Math.round((p.hp / p.maxHp) * 100)}%"></div></div></div>
        <div class="vial-row"><span class="vial-label">STM</span><div class="vial-track"><div class="vial-fill vial-stam" style="width:${Math.round((p.stamina / p.maxStamina) * 100)}%"></div></div></div>
        <div class="vial-row"><span class="vial-label">EMB</span><div class="vial-track"><div class="vial-fill vial-eng" style="width:${Math.round(p.energy)}%"></div></div></div>
      </div>`
      )
      .join('');

    const bossHtml = snap.activeBoss
      ? `
      <div class="hud-boss-bar">
        <div class="hud-boss-name">${snap.activeBoss.name}${snap.activeBoss.phase === 2 ? ' · PHASE II' : ''}</div>
        <div class="vial-track" style="height:11px"><div class="vial-fill vial-hp" style="width:${Math.max(0, Math.round((snap.activeBoss.hp / snap.activeBoss.maxHp) * 100))}%"></div></div>
      </div>`
      : '';

    const pvpBanner = snap.pvp.active
      ? `<div class="hud-boss-bar" style="top:58px"><div class="hud-boss-name">CRUCIBLE ARENA · Round ${snap.pvp.round}/${snap.pvp.maxRounds} · Score ${snap.pvp.scores[0]} - ${snap.pvp.scores[1]}</div></div>`
      : '';

    this.hudRoot.innerHTML = `
      <div class="hud-top-left">
        ${playersHtml}
        ${
          activePet
            ? `<div class="hud-pet-pill">
                <span>🐾 <b>${activePet.name}</b> Lv.${activePet.level}${activePet.evolved ? ' ★' : ''}</span>
                <span style="color:#ff94a8">♥ ${activePet.affection}</span>
                <span class="hud-key">C</span>
              </div>`
            : ''
        }
      </div>

      ${bossHtml}
      ${pvpBanner}
      ${snap.toastText ? `<div class="hud-toast">${snap.toastText}</div>` : ''}

      <div class="hud-top-right">
        <div class="hud-biome-badge">
          <div class="hud-biome-title">${snap.biomeTitle}</div>
          <div class="hud-biome-sub">${snap.timeOfDayLabel} · 🔥 ${snap.inventory.embers} Embers · 🪵 ${snap.inventory.wood} · ⛏ ${snap.inventory.iron}</div>
        </div>
        <div class="hud-quick-btns">
          <button class="hud-btn" data-open="map">Map [${g('map')}]</button>
          <button class="hud-btn" data-open="forge">Pack [I]</button>
          <button class="hud-btn" data-open="pets">Pets</button>
          <button class="hud-btn" data-open="defense">Base</button>
          <button class="hud-btn" data-open="cards">Cards</button>
          <button class="hud-btn" data-open="coop">Co-op (${snap.players.length})</button>
          <button class="hud-btn" data-open="pvp">PvP</button>
          <button class="hud-btn" data-act="fullscreen">⛶</button>
          <button class="hud-btn" data-open="pause">Menu</button>
        </div>
      </div>

      <div class="hud-bottom-left">
        <div class="hud-weapon-dock">
          <div>
            <b style="color:${wep.color}">${wep.name}</b>
            <span style="color:var(--muted);font-size:11px"> / ${altWep.name} <span class="hud-key">${g('swap')}</span></span>
          </div>
          ${p0.bladeOil !== 'none' ? `<span style="color:var(--fire);font-size:11px">● ${p0.bladeOil.toUpperCase()} OIL</span>` : ''}
          ${p0.hearthBuffTimer > 0 ? `<span style="color:var(--moss);font-size:11px">● ${p0.hearthBuffName}</span>` : ''}
        </div>
        <div class="hud-weapon-dock" style="font-size:11px;gap:8px;flex-wrap:wrap">
          <span><span class="hud-key">${g('attack')}</span> Atk</span>
          <span><span class="hud-key">${g('dash')}</span> Dash</span>
          <span><span class="hud-key">${g('parry')}</span> Parry</span>
          <span><span class="hud-key">${g('skill')}</span> Skill</span>
          <span><span class="hud-key">${g('potion')}</span> Flask</span>
          <span><span class="hud-key">${g('interact')}</span> Act</span>
        </div>
      </div>

      <div class="hud-bottom-center">${getDiegeticHint(snap.story)}</div>
    `;

    this.hudRoot.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((b) => {
      b.onclick = () => this.actions.openModal(b.dataset.open as ModalKind);
    });
    const fsBtn = this.hudRoot.querySelector<HTMLButtonElement>('[data-act="fullscreen"]');
    if (fsBtn) fsBtn.onclick = () => this.actions.toggleFullscreen();
  }

  private renderModal(snap: UISnapshot): void {
    if (snap.modal === null) {
      this.modalRoot.innerHTML = '';
      return;
    }

    if (snap.modal === 'title') {
      this.modalRoot.innerHTML = `
        <div class="title-backdrop">
          <div class="title-crest">
            <h1>KINDLEFELL</h1>
            <p class="title-subtitle">
              The ancient Kiln beneath the valley is cracking—rekindle Oakhaven's wards, uncover the Architect's betrayal, and survive the Ash-Tide alone or with friends.
            </p>
          </div>
          <div class="title-menu">
            <button class="btn btn-primary btn-span2" id="t-play">${snap.hasSave ? 'Continue Journey' : 'Begin Chapter I'}</button>
            <button class="btn" id="t-couch">Couch Co-op (2P)</button>
            <button class="btn" id="t-online">Online Co-op (WebRTC)</button>
            <button class="btn" id="t-pvp">Crucible Arena (PvP)</button>
            <button class="btn" id="t-cards">Sigil-Board Cards</button>
            <button class="btn" id="t-fs">Fullscreen</button>
            <button class="btn" id="t-exit">Exit Game</button>
          </div>
          <p style="margin-top:16px;font-size:12px;color:var(--muted);text-align:center">
            Keyboard + Mouse · Multi-Controller Plug & Play · Mobile Touch · WebRTC P2P
          </p>
        </div>
      `;
      this.bind('#t-play', () => this.actions.startOrContinue(false));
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

    const wrap = (title: string, body: string) => {
      this.modalRoot.innerHTML = `
        <div class="overlay-backdrop" id="modal-bg">
          <div class="modal-panel" role="dialog" aria-label="${title}">
            <div class="modal-header">
              <h2>${title}</h2>
              <button class="btn" id="modal-close" style="padding:5px 10px">Close [Esc]</button>
            </div>
            <div class="modal-body">${body}</div>
          </div>
        </div>
      `;
      this.bind('#modal-close', () => this.actions.closeModal());
      const bg = this.modalRoot.querySelector<HTMLElement>('#modal-bg');
      if (bg) {
        bg.onclick = (e) => {
          if (e.target === bg) this.actions.closeModal();
        };
      }
    };

    if (snap.modal === 'map') {
      const resolved = getResolvedAnomalyCount(snap.story);
      const lmList = snap.landmarks
        .map((lm) => {
          const done =
            (lm.id === 'mill' && snap.story.millPurified) ||
            (lm.id === 'thornwatch' && snap.story.thornwatchReclaimed) ||
            (lm.id === 'barrow' && snap.story.barrowUnlocked) ||
            (lm.id === 'kiln' && snap.story.vesperDefeated);
          return `<div class="item-card ${done ? 'active' : ''}">
            <div class="item-title"><span>${lm.name}</span><span>${done ? '✓ Resolved' : `(${lm.x}, ${lm.y})`}</span></div>
            <div class="item-desc">${lm.desc}</div>
          </div>`;
        })
        .join('');
      wrap(
        "Surveyor's Parchment — Kindlefell Valley",
        `
        <div class="stat-bar">
          <span>Anomalies Resolved: <b>${resolved}/3</b></span>
          <span>Oakhaven Siege: <b>${snap.story.siegeCleared ? 'Survived' : snap.story.siegeActive ? 'ACTIVE!' : 'Pending'}</b></span>
          <span>Furnace-Heart: <b>${snap.story.storyCompleted ? 'Decided ★' : snap.story.vesperDefeated ? 'Open!' : 'Sealed'}</b></span>
        </div>
        <div class="map-canvas-wrap"><canvas id="parchment-map" width="128" height="128"></canvas></div>
        <div style="display:flex;gap:8px;justify-content:center">
          <button class="btn btn-primary" id="btn-ft-oakhaven">Return to Oakhaven Hearthfire</button>
        </div>
        <div class="card-grid-2">${lmList}</div>
      `
      );
      this.drawParchmentMap(snap);
      this.bind('#btn-ft-oakhaven', () => this.actions.fastTravelOakhaven());
      return;
    }

    if (snap.modal === 'forge') {
      const p0 = snap.players[0];
      const weps = (Object.keys(WEAPONS) as WeaponId[])
        .map((id) => {
          const w = WEAPONS[id];
          const upg = snap.inventory.weaponUpgrades[id] ?? 0;
          const costIron = 4 + upg * 4;
          const costEmb = 15 + upg * 12;
          const equipped = p0.loadout.includes(id);
          return `<div class="item-card ${equipped ? 'active' : ''}">
            <div class="item-title"><span style="color:${w.color}">${w.name} +${upg}</span><span>DMG ${Math.round(w.damage * (1 + upg * 0.2))}</span></div>
            <div class="item-desc">${w.desc}</div>
            <div style="display:flex;gap:6px;margin-top:auto">
              <button class="btn" data-equip="${id}">${equipped ? 'Equipped' : 'Equip Slot'}</button>
              <button class="btn btn-primary" data-upg="${id}">Temper (${costIron}⛏ ${costEmb}🔥)</button>
            </div>
          </div>`;
        })
        .join('');

      const runes = (Object.keys(RUNES) as RuneId[])
        .map((id) => {
          const r = RUNES[id];
          const unlocked = snap.inventory.unlockedRunes.includes(id);
          const active = p0.runes.includes(id);
          return `<div class="item-card ${active ? 'active' : ''}">
            <div class="item-title"><span style="color:${r.color}">${r.name}</span><span>${active ? 'Socketed' : unlocked ? 'Owned' : 'Locked'}</span></div>
            <div class="item-desc">${r.desc}</div>
            ${
              unlocked
                ? `<button class="btn" data-rune="${id}">${active ? 'Unsocket' : 'Socket Rune (Max 3)'}</button>`
                : `<button class="btn btn-primary" data-unlock-rune="${id}">Forge Rune (30🔥)</button>`
            }
          </div>`;
        })
        .join('');

      wrap(
        "Bram's Forge & Warden Pack",
        `
        <div class="stat-bar">
          <span>🔥 Embers: <b>${snap.inventory.embers}</b></span>
          <span>⛏ Iron: <b>${snap.inventory.iron}</b></span>
          <span>🪵 Wood: <b>${snap.inventory.wood}</b></span>
          <span>🌿 Herbs: <b>${snap.inventory.herbs}</b></span>
          <span>Active Runes: <b>${p0.runes.length}/3</b></span>
        </div>
        <h3 style="margin:4px 0;color:var(--gold)">Frontier Weapons (2-Slot Instant Swap [R])</h3>
        <div class="card-grid-2">${weps}</div>
        <h3 style="margin:6px 0 4px;color:var(--gold)">Transformative Skill Runes</h3>
        <div class="card-grid-2">${runes}</div>
      `
      );
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((b) => {
        b.onclick = () => this.actions.equipWeapon(b.dataset.equip as WeaponId);
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((b) => {
        b.onclick = () => this.actions.upgradeWeapon(b.dataset.upg as WeaponId);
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
      const plotsHtml = snap.farmPlots
        .map((pl) => {
          const status = !pl.crop
            ? 'Empty Tilled Soil'
            : pl.growth >= 1
              ? `READY: ${CROPS[pl.crop].name}!`
              : `${CROPS[pl.crop].name} (${Math.round(pl.growth * 100)}%)${pl.watered ? ' 💧' : ''}`;
          return `<div class="item-card ${pl.growth >= 1 ? 'active' : ''}">
            <div class="item-title"><span>${pl.id.replace('_', ' ').toUpperCase()}</span></div>
            <div class="item-desc">${status}</div>
            ${
              !pl.crop
                ? `<div style="display:flex;gap:4px;flex-wrap:wrap">
                    <button class="btn" style="padding:4px 6px;font-size:11px" data-plant="${pl.id}:sunberry">Sun-Berry (6🔥)</button>
                    <button class="btn" style="padding:4px 6px;font-size:11px" data-plant="${pl.id}:frostmint">Frost-Mint (8🔥)</button>
                    <button class="btn" style="padding:4px 6px;font-size:11px" data-plant="${pl.id}:emberroot">Ember-Root (10🔥)</button>
                    <button class="btn" style="padding:4px 6px;font-size:11px" data-plant="${pl.id}:ironwheat">Iron-Wheat (8🔥)</button>
                  </div>`
                : ''
            }
          </div>`;
        })
        .join('');

      wrap(
        'Hearth Kettle, Blade Oils & Oakhaven Farm',
        `
        <div class="stat-bar">
          <span>🍓 Sun-Berry: <b>${snap.inventory.sunberry}</b></span>
          <span>❄️ Frost-Mint: <b>${snap.inventory.frostmint}</b></span>
          <span>🌶️ Ember-Root: <b>${snap.inventory.emberroot}</b></span>
          <span>🌾 Iron-Wheat: <b>${snap.inventory.ironwheat}</b></span>
          <span>${snap.story.millPurified ? '💧 Clean Mill Water (1.85× Growth!)' : '⚠️ Mill Silt Slows Growth'}</span>
        </div>
        <div class="card-grid-2">
          <div class="item-card"><div class="item-title">Sun-Berry Hearth Stew</div><div class="item-desc">Full HP + 3 min regen, speed & +15% damage for all co-op Wardens.</div><button class="btn btn-primary" data-cook="stew">Cook (2 Sun-Berry)</button></div>
          <div class="item-card"><div class="item-title">Ember Blade Oil</div><div class="item-desc">Coats weapons in fire for 150s — detonates oiled foes!</div><button class="btn btn-primary" data-cook="fire_oil">Brew (1 Ember-Root or 12🔥)</button></div>
          <div class="item-card"><div class="item-title">Frost Blade Oil</div><div class="item-desc">Chills foes & primes devastating Thermal Shatter bursts!</div><button class="btn btn-primary" data-cook="frost_oil">Brew (1 Frost-Mint or 12🔥)</button></div>
          <div class="item-card"><div class="item-title">Storm Blade Oil</div><div class="item-desc">Electrifies attacks — arcs lightning through wet foes & puddles!</div><button class="btn btn-primary" data-cook="storm_oil">Brew (1 Iron-Wheat or 14🔥)</button></div>
          <div class="item-card"><div class="item-title">Refill Hearth Flasks</div><div class="item-desc">Tops up every Warden's healing flasks.</div><button class="btn" data-cook="flask">Brew (2 Herbs or 10🔥)</button></div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:6px">
          <h3 style="margin:0;color:var(--gold)">Oakhaven Farm Plots</h3>
          <div style="display:flex;gap:6px">
            <button class="btn" id="btn-water-all">💧 Water All Plots</button>
            <button class="btn btn-primary" id="btn-harvest-all">🌾 Harvest Ready Crops</button>
          </div>
        </div>
        <div class="card-grid-2">${plotsHtml}</div>
      `
      );
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-cook]').forEach((b) => {
        b.onclick = () => this.actions.cookRecipe(b.dataset.cook as 'stew' | 'fire_oil' | 'frost_oil' | 'storm_oil' | 'flask');
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-plant]').forEach((b) => {
        const [plotId, crop] = b.dataset.plant!.split(':');
        b.onclick = () => this.actions.plantCrop(plotId, crop as CropId);
      });
      this.bind('#btn-water-all', () => this.actions.waterAllCrops());
      this.bind('#btn-harvest-all', () => this.actions.harvestAllCrops());
      return;
    }

    if (snap.modal === 'pets') {
      const petCards = snap.pets
        .map((pet) => {
          const meta = PET_META[pet.species];
          return `<div class="item-card ${pet.active ? 'active' : ''}">
            <div class="item-title">
              <span>🐾 ${pet.name} — ${pet.evolved ? `★ ${meta.apexTitle}` : meta.title}</span>
              <span>Lv.${pet.level} · ♥${pet.affection}</span>
            </div>
            <div class="item-desc">${meta.cuteDesc}</div>
            <div class="item-desc" style="color:#d9c8a9">${meta.combatRole}</div>
            <div class="stat-bar" style="padding:4px 7px;font-size:11px">
              <span>POW ${pet.power}</span><span>AGI ${pet.agility}</span><span>FOC ${pet.focus}</span>
              <span>${pet.evolved ? '★ APEX EVOLVED' : 'Evolves at Lv.4 or ♥80'}</span>
            </div>
            ${
              pet.unlocked
                ? `<div style="display:flex;gap:5px;flex-wrap:wrap">
                    <button class="btn" data-pet="${pet.id}:pet">♥ Pet</button>
                    <button class="btn" data-pet="${pet.id}:feed">🍓 Feed Berry</button>
                    <button class="btn" data-pet="${pet.id}:train_pow">Train POW (8🔥)</button>
                    <button class="btn" data-pet="${pet.id}:train_agi">Train AGI (8🔥)</button>
                    <button class="btn" data-pet="${pet.id}:train_foc">Train FOC (8🔥)</button>
                    <button class="btn btn-primary" data-pet="${pet.id}:activate">${pet.active ? 'Active Partner' : 'Bring With You'}</button>
                    <button class="btn" data-pet="${pet.id}:station">${pet.stationedAtBase ? 'Guarding Base ✓' : 'Guard Base'}</button>
                  </div>`
                : `<button class="btn btn-primary" data-pet="${pet.id}:adopt">Adopt & Befriend (35🔥 or Rescue in World)</button>`
            }
          </div>`;
        })
        .join('');

      wrap(
        "Pip's Hearth-Kin Beast Pen — Train, Bond & Evolve",
        `
        <div class="stat-bar">
          <span>🍓 Sun-Berries: <b>${snap.inventory.sunberry}</b></span>
          <span>🔥 Embers: <b>${snap.inventory.embers}</b></span>
          <span>Tip: Press <b>[C]</b> anytime in the world to pet your active companion!</span>
        </div>
        <div class="card-grid-2">${petCards}</div>
      `
      );
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pet]').forEach((b) => {
        const [petId, act] = b.dataset.pet!.split(':');
        b.onclick = () =>
          this.actions.petAction(
            petId,
            act as 'pet' | 'feed' | 'train_pow' | 'train_agi' | 'train_foc' | 'activate' | 'station' | 'adopt'
          );
      });
      return;
    }

    if (snap.modal === 'defense') {
      const targetNode =
        snap.defenseNodes.find((n) => n.id === snap.selectedDefenseNodeId) ??
        snap.defenseNodes.find((n) => !n.kind) ??
        snap.defenseNodes[0];

      const buildOptions = (Object.keys(DEFENSES) as DefenseKind[])
        .map((k) => {
          const d = DEFENSES[k];
          return `<div class="item-card">
            <div class="item-title"><span>${d.name}</span><span>${d.wood}🪵 ${d.iron}⛏ ${d.embers}🔥</span></div>
            <div class="item-desc">${d.desc}</div>
            <button class="btn btn-primary" data-build="${targetNode.id}:${k}">Construct on ${targetNode.id.toUpperCase()}</button>
          </div>`;
        })
        .join('');

      const nodeSummary = snap.defenseNodes
        .map(
          (n) =>
            `<button class="hud-btn" style="${n.id === targetNode.id ? 'border-color:var(--gold);color:var(--gold)' : ''}" data-sel-node="${n.id}">${n.id.replace('def_node_', '#')}: ${n.kind ? DEFENSES[n.kind].name.split(' ')[0] : 'Empty'}</button>`
        )
        .join('');

      wrap(
        'Oakhaven Homestead Defenses & Dusk-Tide Siege',
        `
        <div class="stat-bar">
          <span>🪵 Wood: <b>${snap.inventory.wood}</b></span>
          <span>⛏ Iron: <b>${snap.inventory.iron}</b></span>
          <span>🔥 Embers: <b>${snap.inventory.embers}</b></span>
          <span>Active Defenses: <b>${snap.defenseNodes.filter((n) => n.kind).length}/${snap.defenseNodes.length}</b></span>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">${nodeSummary}</div>
        <div class="card-grid-2">${buildOptions}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          <button class="btn" id="btn-repair-def">Repair All Structures (10🪵)</button>
          <button class="btn btn-primary" id="btn-start-siege">${snap.story.siegeCleared ? 'Launch Endless Siege Wave!' : 'Sound the Horn — Begin Dusk-Tide Siege!'}</button>
        </div>
      `
      );
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-sel-node]').forEach((b) => {
        b.onclick = () => {
          snap.selectedDefenseNodeId = b.dataset.selNode!;
          this.invalidateModal();
          this.render(snap);
        };
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-build]').forEach((b) => {
        const [nid, kind] = b.dataset.build!.split(':');
        b.onclick = () => this.actions.buildDefense(nid, kind as DefenseKind);
      });
      this.bind('#btn-repair-def', () => this.actions.repairAllDefenses());
      this.bind('#btn-start-siege', () => this.actions.startSiege(snap.story.siegeCleared));
      return;
    }

    if (snap.modal === 'cards') {
      const m = snap.cardMatch;
      if (!m) {
        const collectionHtml = SIGIL_CARDS.filter((c) => snap.inventory.collectedCards.includes(c.id))
          .map((c) => {
            const count = snap.inventory.collectedCards.filter((id) => id === c.id).length;
            return `<div class="item-card">
              <div class="item-title"><span>${c.name} (×${count})</span><span>T${c.tier} ${c.element !== 'none' ? c.element.toUpperCase() : ''}</span></div>
              <div class="item-desc">N:${formatRank(c.top)} E:${formatRank(c.right)} S:${formatRank(c.bottom)} W:${formatRank(c.left)}</div>
              ${count > 1 ? `<button class="btn" data-distill="${c.id}">Distill Spare (+${c.distillEmbers}🔥)</button>` : ''}
            </div>`;
          })
          .join('');
        wrap(
          'Sigil-Board — Frontier Trading Card Game',
          `
          <div class="stat-bar">
            <span>Collected Slates: <b>${new Set(snap.inventory.collectedCards).size}/${SIGIL_CARDS.length}</b></span>
            <span>Matches Won: <b>${snap.story.cardWins}</b></span>
            <span>Rules: Higher Edge Captures · SAME · PLUS · Elemental Tile (+1)</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" id="cg-ai1">Play Old Orin (Novice)</button>
            <button class="btn btn-primary" id="cg-ai2">Play Smith Bram (Adept)</button>
            <button class="btn btn-primary" id="cg-ai3">Play Grandmaster Echo (Master)</button>
            <button class="btn" id="cg-2p">Local 2-Player Duel (Couch)</button>
          </div>
          <h3 style="margin:6px 0 2px;color:var(--gold)">Your Slate Collection (Distill spares into Embers!)</h3>
          <div class="card-grid-2">${collectionHtml}</div>
        `
        );
        this.bind('#cg-ai1', () => this.actions.startCardMatch('ai', 1));
        this.bind('#cg-ai2', () => this.actions.startCardMatch('ai', 2));
        this.bind('#cg-ai3', () => this.actions.startCardMatch('ai', 3));
        this.bind('#cg-2p', () => this.actions.startCardMatch('local2p', 2));
        this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-distill]').forEach((b) => {
          b.onclick = () => this.actions.distillCard(b.dataset.distill!);
        });
        return;
      }

      const [s0, s1] = getCardScores(m);
      const renderHand = (side: 0 | 1) =>
        m.hands[side]
          .map((c, idx) => {
            const active = m.turn === side && m.selectedHandIdx === idx;
            return `<button class="sigil-hand-card ${active ? 'selected' : ''}" data-hand="${side}:${idx}">
              <div style="font-weight:700;color:${side === 0 ? '#7db0eb' : '#eb6c75'}">${c.name}</div>
              <div style="font-family:var(--font-mono);color:var(--gold)">N:${formatRank(c.top)} E:${formatRank(c.right)} S:${formatRank(c.bottom)} W:${formatRank(c.left)}</div>
              <div style="font-size:10px;color:var(--muted)">${c.element === 'none' ? 'Neutral' : c.element.toUpperCase()}</div>
            </button>`;
          })
          .join('');

      const cellsHtml = m.board
        .map((cell, ci) => {
          const elTag = cell.element !== 'none' ? `<span style="position:absolute;top:2px;right:4px;font-size:9px;color:var(--gold)">${cell.element[0].toUpperCase()}</span>` : '';
          if (!cell.card) {
            return `<button class="sigil-cell" data-cell="${ci}">${elTag}<span style="font-size:10px;color:#615a6e">+</span></button>`;
          }
          return `<button class="sigil-cell owner-${cell.owner}" data-cell="${ci}">
            ${elTag}
            <div class="sigil-ranks">${formatRank(cell.card.top)}<br/>${formatRank(cell.card.left)} · ${formatRank(cell.card.right)}<br/>${formatRank(cell.card.bottom)}</div>
            <div style="font-size:9px;margin-top:2px;color:#f3e9d7">${cell.card.name.slice(0, 10)}</div>
          </button>`;
        })
        .join('');

      wrap(
        `Sigil-Board — You (${s0}) vs ${m.opponentName} (${s1})`,
        `
        <div class="stat-bar">
          <span>Turn: <b style="color:${m.turn === 0 ? '#7db0eb' : '#eb6c75'}">${m.finished ? (m.winner === 0 ? 'VICTORY!' : m.winner === 1 ? 'DEFEAT' : 'DRAW') : m.turn === 0 ? 'Player 1' : m.opponentName}</b></span>
          <span>${m.lastComboText}</span>
        </div>
        <div class="sigil-layout">
          <div class="sigil-hand"><b style="color:#7db0eb">P1 Hand</b>${renderHand(0)}</div>
          <div class="sigil-board">${cellsHtml}</div>
          <div class="sigil-hand"><b style="color:#eb6c75">${m.opponentName}</b>${renderHand(1)}</div>
        </div>
        ${
          m.finished
            ? `<div style="display:flex;gap:8px;justify-content:center;margin-top:8px">
                ${m.rewardCardId ? `<span style="color:var(--gold);font-weight:700;align-self:center">Won Slate: ${getCardById(m.rewardCardId).name}!</span>` : ''}
                <button class="btn btn-primary" id="cg-rematch">Play Again</button>
                <button class="btn" id="cg-back">Back to Deck</button>
              </div>`
            : `<div style="text-align:center"><button class="btn" id="cg-back">Forfeit / Return to Deck</button></div>`
        }
      `
      );
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-hand]').forEach((b) => {
        const [side, hi] = b.dataset.hand!.split(':').map(Number);
        b.onclick = () => {
          if (side === m.turn) this.actions.selectCardHand(hi);
        };
      });
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((b) => {
        b.onclick = () => this.actions.playCardCell(Number(b.dataset.cell));
      });
      this.bind('#cg-rematch', () => this.actions.startCardMatch(m.mode, m.difficulty));
      this.bind('#cg-back', () => {
        snap.cardMatch = null;
        this.invalidateModal();
        this.render(snap);
      });
      return;
    }

    if (snap.modal === 'pvp') {
      const champs = PVP_CHAMPIONS.map(
        (c) => `<div class="item-card">
          <div class="item-title"><span>${c.name}</span><span>${c.title}</span></div>
          <div class="item-desc">${c.desc}</div>
          <button class="btn btn-primary" data-champ="${c.id}">Duel ${c.name} (Best of 3)</button>
        </div>`
      ).join('');
      wrap(
        'The Crucible Ring — PvP Duels (Human & Smart AI)',
        `
        <div class="stat-bar">
          <span>Crucible Wins: <b>${snap.story.pvpWins}</b></span>
          <span>Active Wardens: <b>${snap.players.length}</b></span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" id="pvp-local">Couch / Online Human PvP Brawl (Free-For-All)</button>
          ${snap.pvp.active ? `<button class="btn btn-danger" id="pvp-stop">Leave Crucible Match</button>` : ''}
        </div>
        <h3 style="margin:6px 0 2px;color:var(--gold)">Test Your Skills Against Smart AI Champions</h3>
        <div class="card-grid-2">${champs}</div>
      `
      );
      this.bind('#pvp-local', () => this.actions.startPvp('local_pvp'));
      this.bind('#pvp-stop', () => this.actions.stopPvp());
      this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-champ]').forEach((b) => {
        b.onclick = () => this.actions.startPvp('ai_duel', b.dataset.champ);
      });
      return;
    }

    if (snap.modal === 'coop') {
      wrap(
        'Couch Co-op & Online WebRTC Multiplayer',
        `
        <div class="stat-bar">
          <span>Active Wardens: <b>${snap.players.length}/4</b></span>
          <span>Connected Controllers: <b>${this.input.connectedGamepads}</b></span>
          <span>Status: <b>${snap.net.statusText}</b></span>
        </div>
        <div class="item-card">
          <div class="item-title">Couch Co-op (Shared Screen · Instant Drop-In)</div>
          <div class="item-desc">Connect any Xbox / PlayStation / Switch controller and press <b>Start</b> or <b>A</b> to drop in, OR add a local player below with Split-Keyboard (Arrows + Slash/Shift/Period/Comma).</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" id="coop-add">+ Drop-In Local Player (${snap.players.length}/4)</button>
            ${snap.players.length > 1 ? `<button class="btn" id="coop-rem">Remove Last Local Player</button>` : ''}
            <button class="btn" id="coop-split">P2 Split-Keyboard: ${snap.settings.p2KeyboardSplit ? 'ON ✓' : 'OFF'}</button>
            <button class="btn" id="coop-ff">Friendly Fire Chaos: ${snap.settings.friendlyFire ? 'ON 🔥' : 'OFF'}</button>
          </div>
        </div>
        <div class="item-card">
          <div class="item-title">Online Co-op / PvP (Serverless WebRTC P2P)</div>
          <div class="item-desc">Host a room and share the Room Code with friends. All peers sync via WebRTC (prefixed <code>kindlefell:</code>).</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input type="text" id="webrtc-code" value="${snap.net.roomCode || 'HEARTH-404'}" maxlength="16" style="width:150px" />
            <button class="btn btn-primary" id="webrtc-host">Host Room</button>
            <button class="btn" id="webrtc-join">Join Room</button>
            ${snap.net.connected ? `<button class="btn btn-danger" id="webrtc-leave">Disconnect</button>` : ''}
          </div>
        </div>
      `
      );
      this.bind('#coop-add', () => this.actions.addLocalPlayer());
      this.bind('#coop-rem', () => this.actions.removeLastLocalPlayer());
      this.bind('#coop-split', () => this.actions.updateSetting('p2KeyboardSplit', !snap.settings.p2KeyboardSplit));
      this.bind('#coop-ff', () => this.actions.updateSetting('friendlyFire', !snap.settings.friendlyFire));
      this.bind('#webrtc-host', () => {
        const val = this.modalRoot.querySelector<HTMLInputElement>('#webrtc-code')?.value ?? '';
        this.actions.hostWebRTC(val);
      });
      this.bind('#webrtc-join', () => {
        const val = this.modalRoot.querySelector<HTMLInputElement>('#webrtc-code')?.value ?? '';
        this.actions.joinWebRTC(val);
      });
      this.bind('#webrtc-leave', () => this.actions.leaveWebRTC());
      return;
    }

    if (snap.modal === 'rift') {
      wrap(
        'Ashen Rift Obelisk — Roguelite Gauntlet',
        `
        <div class="stat-bar">
          <span>Deepest Rift Cleared: <b>Depth ${snap.story.riftDepth}</b></span>
          <span>Next Trial: <b>Depth ${snap.story.riftDepth + 1}</b></span>
        </div>
        <div class="item-card">
          <div class="item-title">Enter the Rift (Roguelite Challenge)</div>
          <div class="item-desc">Summons an elite, escalating wave of tactical squads right in the Barrow Circle. Clearing a Rift awards rich Embers, Iron, rare Sigil-Board slates, and Skill Runes!</div>
          <button class="btn btn-primary" id="rift-go">Unseal Rift Depth ${snap.story.riftDepth + 1}</button>
        </div>
      `
      );
      this.bind('#rift-go', () => this.actions.launchRift());
      return;
    }

    if (snap.modal === 'ending') {
      wrap(
        snap.story.storyCompleted ? 'CHAPTER I COMPLETE — KINDLEFELL' : 'The Cracked Furnace-Heart',
        snap.story.storyCompleted
          ? `
          <div class="item-card active">
            <div class="item-title"><span>${snap.story.endingChoice === 'rekindle' ? 'The Golden Hearth Restored' : 'The Cinder-Crown Claimed'}</span><span>★ Chapter I Complete</span></div>
            <div class="item-desc" style="font-size:13px;color:var(--text)">
              ${
                snap.story.endingChoice === 'rekindle'
                  ? 'Warm amber light washes across Kindlefell Valley. The black silt clears, birch leaves dance over Oakhaven, and Bram raises his hammer to a sky free of ash. Your companion curls happily beside the roaring Hearthfire.'
                  : 'You bind Vesper’s volatile cinder-flame to your own gauntlet. The Ash-Tide obeys your will—Oakhaven survives beneath a violet twilight sky, and far deeper rifts beckon to test your newfound power.'
              }
            </div>
          </div>
          <div class="stat-bar">
            <span>Enemies Vanquished: <b>${snap.players.reduce((s, p) => s + p.kills, 0)}</b></span>
            <span>Sigil Cards: <b>${new Set(snap.inventory.collectedCards).size}/${SIGIL_CARDS.length}</b></span>
            <span>Endgame Unlocked: <b>Ashen Rifts · Endless Sieges · Crucible PvP · Apex Pets</b></span>
          </div>
          <div style="display:flex;gap:8px;justify-content:center">
            <button class="btn btn-primary" id="end-continue">Continue Exploring Endgame</button>
          </div>
        `
          : `
          <div class="item-card">
            <div class="item-title">Vesper lies defeated — The Furnace-Heart trembles</div>
            <div class="item-desc" style="font-size:13px;color:var(--text)">
              Architect Vesper broke the ancient ward seeking an undying flame. Now the molten core responds to your hand. How will you end the Ash-Tide?
            </div>
          </div>
          <div class="card-grid-2">
            <div class="item-card active">
              <div class="item-title">Rekindle the Hearth-Ward</div>
              <div class="item-desc">Seal the Kiln with golden warmth, restoring clear autumn skies over Oakhaven (+100 Embers & Golden Hearth blessing).</div>
              <button class="btn btn-primary" id="choose-rekindle">Rekindle the Hearth-Ward</button>
            </div>
            <div class="item-card">
              <div class="item-title">Claim the Cinder-Crown</div>
              <div class="item-desc">Absorb the Kiln’s volatile flame for yourself (unlocks all Skill Runes & +120 Embers for Endless Rifts).</div>
              <button class="btn btn-danger" id="choose-crown">Claim the Cinder-Crown</button>
            </div>
          </div>
        `
      );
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
          <span>Device: <b>${this.input.activeDevice.toUpperCase()}</b></span>
        </div>
        <div class="card-grid-2">
          <div class="item-card">
            <div class="item-title">Audio & Feel</div>
            <label style="font-size:12px">Master Volume (${Math.round(snap.settings.masterVolume * 100)}%)<input type="range" id="s-master" min="0" max="1" step="0.05" value="${snap.settings.masterVolume}" style="width:100%" /></label>
            <label style="font-size:12px">Music Volume (${Math.round(snap.settings.musicVolume * 100)}%)<input type="range" id="s-music" min="0" max="1" step="0.05" value="${snap.settings.musicVolume}" style="width:100%" /></label>
            <label style="font-size:12px">Screen Shake (${Math.round(snap.settings.screenShake * 100)}%)<input type="range" id="s-shake" min="0" max="1" step="0.1" value="${snap.settings.screenShake}" style="width:100%" /></label>
          </div>
          <div class="item-card">
            <div class="item-title">Display & Gameplay</div>
            <button class="btn" id="s-scale">Pixel Scale: ${snap.settings.pixelScaleMode.toUpperCase()}</button>
            <button class="btn" id="s-dmg">Damage Numbers: ${snap.settings.damageNumbers ? 'ON' : 'OFF'}</button>
            <button class="btn" id="s-fs">Toggle Fullscreen</button>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" id="p-resume">Resume</button>
          <button class="btn" id="p-save">Save Now</button>
          <button class="btn" id="p-title">Title Screen</button>
          <button class="btn btn-danger" id="p-reset">Reset Save</button>
          <button class="btn" id="p-exit" style="margin-left:auto">Exit to "/" Root</button>
        </div>
      `
      );
      this.bind('#p-resume', () => this.actions.closeModal());
      this.bind('#p-save', () => this.actions.manualSave());
      this.bind('#p-title', () => this.actions.openModal('title'));
      this.bind('#p-reset', () => this.actions.resetSave());
      this.bind('#p-exit', () => this.actions.exitToRoot());
      this.bind('#s-fs', () => this.actions.toggleFullscreen());
      this.bind('#s-dmg', () => this.actions.updateSetting('damageNumbers', !snap.settings.damageNumbers));
      this.bind('#s-scale', () => {
        const order: Array<SettingsData['pixelScaleMode']> = ['auto', 'crisp', 'wide'];
        const next = order[(order.indexOf(snap.settings.pixelScaleMode) + 1) % order.length];
        this.actions.updateSetting('pixelScaleMode', next);
      });
      const bindRange = (sel: string, k: 'masterVolume' | 'musicVolume' | 'screenShake') => {
        const el = this.modalRoot.querySelector<HTMLInputElement>(sel);
        if (el) el.oninput = () => this.actions.updateSetting(k, parseFloat(el.value));
      };
      bindRange('#s-master', 'masterVolume');
      bindRange('#s-music', 'musicVolume');
      bindRange('#s-shake', 'screenShake');
    }
  }

  private drawParchmentMap(snap: UISnapshot): void {
    const cv = this.modalRoot.querySelector<HTMLCanvasElement>('#parchment-map');
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(128, 128);
    const colors: Record<TileKind, [number, number, number]> = {
      grass: [66, 105, 66],
      autumn: [184, 92, 38],
      road: [143, 93, 64],
      cobble: [135, 127, 145],
      soil_dry: [102, 64, 46],
      soil_wet: [66, 41, 31],
      water: [42, 99, 133],
      mire: [55, 89, 67],
      mud: [66, 41, 31],
      crag: [78, 72, 92],
      barrow: [97, 90, 110],
      basalt: [44, 39, 54],
      magma: [232, 95, 28],
      bridge: [186, 134, 92],
      wall: [29, 23, 36],
      palisade: [102, 64, 46],
    };
    for (let i = 0; i < snap.tiles.length; i++) {
      const [r, g, b] = colors[snap.tiles[i]] ?? [50, 50, 50];
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    // Draw landmark pins
    for (const lm of snap.landmarks) {
      ctx.fillStyle = lm.smokeColor ?? '#f5ce5b';
      ctx.fillRect(Math.round(lm.x) - 2, Math.round(lm.y) - 2, 5, 5);
      ctx.strokeStyle = '#120e17';
      ctx.strokeRect(Math.round(lm.x) - 2.5, Math.round(lm.y) - 2.5, 6, 6);
    }
    // Draw players
    for (const p of snap.players) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
    }
  }

  private bind(sel: string, fn: () => void): void {
    const el = this.modalRoot.querySelector<HTMLElement>(sel);
    if (el) el.onclick = fn;
  }
}
