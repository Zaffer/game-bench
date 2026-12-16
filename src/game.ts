import {
  BOSS_RELICS,
  CHARMS,
  GAME_ID,
  HEARTH_TIERS,
  RIFT_MUTATORS,
  RUNES,
  WEAPONS,
  WORLD_SIZE,
  type CharmId,
  type ElementType,
  type RelicId,
  type RiftMutatorId,
  type RuneId,
  type SettingsData,
  type WeaponId,
} from './config';
import type { AgentObservation } from './agent/bridge';
import { AudioEngine } from './core/audio';
import { SimClock } from './core/clock';
import { InputManager, type PlayerInputState } from './core/input';
import { clamp, dist, lerp, normalize } from './core/math';
import {
  clearKindlefellSave,
  getSaveSizeBytes,
  loadGamePayload,
  loadSettings,
  saveGamePayload,
  saveSettings,
} from './core/storage';
import { resetBossIntroState, updateEnemiesAI } from './entities/ai';
import {
  cookHearthRecipe,
  CROPS,
  DEFENSES,
  harvestPlot,
  spawnSiegeWave,
  updateDefenseNodes,
  updateFarmPlots,
} from './entities/homestead';
import { advancePetCupBout, createPetBattle, executePetBattleMove, switchPetBattleFighter, type PetBattleState } from './entities/petBattle';
import { createInitialPets, grantPetXp, petCompanion, updatePets } from './entities/pets';
import type {
  CropId,
  DefenseKind,
  EnemyEntity,
  FloatingText,
  InventoryState,
  LightningArcVfx,
  LootDrop,
  Particle,
  PetEntity,
  PlayerEntity,
  Projectile,
  SlashArcVfx,
  StoryState,
  SurfaceHazard,
} from './entities/types';
import { generateRoomCode, WebRTCMultiplayer } from './net/multiplayer';
import { SpriteAtlas } from './render/atlas';
import { IsoRenderer } from './render/renderer';
import { TouchOverlay } from './render/touchUi';
import { GameUI, type ModalKind } from './render/ui';
import {
  computeBestAIMove,
  createCardMatch,
  getCardById,
  placeSigilCard,
  SIGIL_CARDS,
  type CardMatchState,
} from './systems/cardGame';
import {
  burstGlacialQuenchUrn,
  createPlayer,
  damageEnemy,
  damagePlayer,
  hasMeleeLineOfSight,
  moveWithCollisions,
  separateActors,
  spawnBurstParticles,
  stereoPan,
  triggerPhoenixRekindle,
  updatePlayer,
  updateProjectiles,
  type CombatContext,
} from './systems/combat';
import { REACTION_CODEX } from './systems/codex';
import { BOSS_RUSH_ORDER, getBossRushMedal, PVP_MODIFIERS, setupPvpPositions, spawnBossRushBoss, spawnPvpChampion, type PvpMatchState } from './systems/pvp';
import { spawnHazard, triggerBlazeExplosion, updateHazards, type ChemistryContext } from './world/elements';
import { buildNavGrid, findGridPath, type Waypoint } from './world/pathfinding';
import { createInitialStory, getDiegeticHint, getResolvedAnomalyCount } from './world/story';
import {
  createEnemy,
  CRUCIBLE_CENTER,
  generateWorld,
  getBiomeAt,
  LORE_ENTRIES,
  type GeneratedWorld,
} from './world/worldGen';

interface SaveFileV1 {
  version: 1;
  player: {
    x: number;
    y: number;
    hp: number;
    potions: number;
    loadout: [WeaponId, WeaponId];
    runes: RuneId[];
    charm: CharmId | null;
    relic?: RelicId | null;
    kills: number;
  };
  extraPlayers?: Array<{ slot: number; loadout: [WeaponId, WeaponId]; runes: RuneId[]; charm: CharmId | null; relic?: RelicId | null }>;
  inventory: InventoryState;
  story: StoryState;
  cardDeck: string[];
  pets: Array<{
    id: string;
    unlocked: boolean;
    active: boolean;
    stationedAtBase: boolean;
    evolved: boolean;
    level: number;
    xp: number;
    affection: number;
    power: number;
    agility: number;
    focus: number;
    drillsThisLevel?: number;
  }>;
  farmPlots: Array<{ id: string; crop: CropId | null; growth: number; watered: boolean }>;
  defenses: Array<{ id: string; kind: DefenseKind | null; hp: number; level: number; fortified?: boolean }>;
  activatedProps: string[];
  activeRiftBoons?: string[];
  activeRiftMutators?: RiftMutatorId[];
  pendingRiftDraft?: string[] | null;
  exploredChunks?: number[];
  dayPhase: number;
}

export class KindlefellGame {
  private canvas: HTMLCanvasElement;
  private atlas = new SpriteAtlas();
  private renderer: IsoRenderer;
  private settings: SettingsData;
  private audio: AudioEngine;
  private input: InputManager;
  private touchUi: TouchOverlay;
  private clock = new SimClock();
  private ui: GameUI;
  private net: WebRTCMultiplayer;

  private world: GeneratedWorld;
  private navGrid: Uint8Array;
  private players: PlayerEntity[] = [];
  private selectedForgeSlot = 0;
  private pets: PetEntity[] = [];
  private petBattle: PetBattleState | null = null;
  private projectiles: Projectile[] = [];
  private hazards: SurfaceHazard[] = [];
  private particles: Particle[] = [];
  private slashes: SlashArcVfx[] = [];
  private lightningArcs: LightningArcVfx[] = [];
  private texts: FloatingText[] = [];
  private loots: LootDrop[] = [];
  private inventory: InventoryState;
  private story: StoryState;
  private cardDeck: string[] = ['c_fox', 'c_toad', 'c_stag', 'c_hound', 'c_vanguard'];

  private modal: ModalKind = 'title';
  private hasSave = false;
  private selectedDefenseNodeId: string | null = 'def_node_2';
  private cardMatch: CardMatchState | null = null;
  private cardAiTimer = 0;
  private hearthHp = 400;
  private hearthMaxHp = 400;

  private pvp: PvpMatchState = {
    active: false,
    mode: 'ai_duel',
    modifier: 'standard',
    championId: 'champ_aldric',
    round: 1,
    maxRounds: 3,
    countdown: 0,
    suddenDeathTimer: 0,
    bossRushStage: 0,
    bossRushTime: 0,
    scores: [0, 0, 0, 0],
    savedPositions: [],
  };

  private dayPhase = 0.28;
  private valleyWeatherMode: 'breeze' | 'rain' | 'gust' = 'breeze';
  private valleyWeatherTimer = 58;
  private cameraX = 64;
  private cameraY = 65;
  private prevCameraX = 64;
  private prevCameraY = 65;
  private renderAlpha = 1;
  private cameraZoom = 1;
  private killcamTimer = 0;
  private shakeMag = 0;
  private decals: Array<{ x: number; y: number; kind: 'scorch' | 'frost'; life: number; maxLife: number }> = [];
  private activeRiftBoons: string[] = [];
  private activeRiftMutators: RiftMutatorId[] = [];
  private pendingRiftDraft: string[] | null = null;
  private claimedRiftDraftDepth = -1;
  private savedExtraPlayers: Array<{ slot: number; loadout: [WeaponId, WeaponId]; runes: RuneId[]; charm: CharmId | null; relic?: RelicId | null }> = [];
  private toastText = '';
  private toastTimer = 0;
  private bossBarkText = '';
  private bossBarkTimer = 0;
  private autosaveTimer = 18;
  private netSyncTimer = 0;
  private bramSparkTimer = 0;
  private pipCozyTimer = 5.5;
  private riftMutatorRefreshTimer = 12;
  private interactPrompt: { x: number; y: number; text: string } | null = null;
  private agentTarget: { x: number; y: number } | null = null;
  private agentPath: Waypoint[] = [];
  private agentMoveVec: { x: number; y: number } | null = null;
  private lastFrameMs = 0;
  private lootSeq = 1;
  private killedEnemyIds: string[] = [];
  private removedPropIds: string[] = [];
  private activatedPropIds = new Set<string>();
  private exploredChunks = new Set<number>();
  private wayshrineCooldowns = new Map<string, number>();
  private npcSiegeCooldowns = new Map<string, number>();
  private petPettingCooldowns = new Map<string, number>();
  private humanIdleTimers: number[] = [0, 0, 0, 0];
  private aiPartnerStuckTimers: number[] = [0, 0, 0, 0];
  private aiPartnerPaths = new Map<number, { path: Waypoint[]; timer: number }>();
  private netVolleyMaps = new Map<string, Map<string, number>>();
  private lastPvpSummary: {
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
  } | null = null;
  private pvpMatchBaselines = { parries: 0, shadowSteps: 0, synergies: 0 };
  private lastPvpAttackerIds = new Map<string, string>();
  private recentReactions: Array<{ id: string; t: number }> = [];
  private grandReactionCooldown = 0;
  private coopCheerCooldown = 0;
  private coopPingCycle = 0;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.settings = loadSettings();
    this.audio = new AudioEngine(this.settings);
    this.input = new InputManager(this.canvas, () => this.audio.unlock());
    this.input.setP2KeyboardSplit(this.settings.p2KeyboardSplit);
    this.touchUi = new TouchOverlay(document.getElementById('touch-root')!, this.input);
    this.renderer = new IsoRenderer(this.canvas, this.atlas);
    this.renderer.resize(this.settings.pixelScaleMode);

    this.world = generateWorld();
    this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
    this.inventory = this.createInitialInventory();
    this.story = createInitialStory();
    this.pets = createInitialPets();
    this.players = [createPlayer(0, 'Warden P1', 64, 66.4)];
    this.seedInitialExploredChunks();
    this.hasSave = loadGamePayload<SaveFileV1>() !== null;

    this.net = new WebRTCMultiplayer(
      (peerId, pkt) => {
        if (pkt.type === 'enemy_hit' && this.net.isHost) {
          const en = this.world.enemies.find((e) => e.id === pkt.targetId);
          const sender = this.players.find((pl) => pl.id === peerId) ?? null;
          if (en && en.hp > 0) {
            const kb = sender ? normalize(en.x - sender.x, en.y - sender.y) : { x: 0, y: 0 };
            damageEnemy(this.makeCombatContext(), en, pkt.damage, pkt.poise, pkt.element as ElementType, kb.x * 2.4, kb.y * 2.4, sender);
          }
        } else if (pkt.type === 'parry_stagger' && this.net.isHost) {
          const en = this.world.enemies.find((e) => e.id === pkt.targetId);
          // 11.0-tile range supports BOTH melee parries AND ranged Storm-Sling Rail-Bolt guard shatters!
          if (en && en.hp > 0 && dist(en.x, en.y, pkt.x, pkt.y) <= 11.0) {
            en.poise = 0;
            en.aiState = 'staggered';
            en.stateTimer = 1.65;
            en.beamSweepTimer = 0;
            const kb = normalize(en.x - pkt.x, en.y - pkt.y);
            en.vx = kb.x * 5;
            en.vy = kb.y * 5;
            if (en.kind === 'boss_vesper' && en.kilnShieldActive) {
              en.kilnShieldActive = false;
              this.audio.playElement('water', stereoPan(this.makeCombatContext(), en.x, en.y));
              spawnBurstParticles(this.particles, en.x, en.y, '#96e8ff', 22, 3.8, true);
              this.texts.push({ x: en.x, y: en.y - 1.25, text: 'PARRY QUENCH!', color: '#96e8ff', life: 1.05, maxLife: 1.05, scale: 1.18 });
            }
            this.audio.playParry(stereoPan(this.makeCombatContext(), en.x, en.y));
          }
        } else if (pkt.type === 'pvp_hit' || pkt.type === 'player_hit') {
          if (pkt.type === 'pvp_hit' && pkt.targetId) {
            this.lastPvpAttackerIds.set(pkt.targetId, peerId);
          }
          const localP = this.players[0];
          if (localP && (pkt.targetId === this.net.localPeerId || pkt.targetId === localP.id)) {
            if (this.modal !== null && this.modal !== 'pause' && this.modal !== 'title' && this.modal !== 'ending') {
              this.openModal(null);
              this.showToast('⚠ Under attack! Menu closed!');
            }
            const resolvedAttacker =
              (pkt.action ? this.world.enemies.find((e) => e.id === pkt.action) : undefined) ??
              (pkt.type === 'pvp_hit' ? this.players.find((pl) => pl.id === peerId) : undefined) ??
              (pkt.x || pkt.y ? ({ x: pkt.x, y: pkt.y, id: pkt.action ?? peerId } as unknown as EnemyEntity) : undefined);
            damagePlayer(this.makeCombatContext(), localP, pkt.damage, pkt.element as ElementType, resolvedAttacker);
          }
        } else if (pkt.type === 'slash') {
          this.slashes.push({ x: pkt.x, y: pkt.y, angle: pkt.angle, arc: 2.0, radius: 1.9, color: pkt.color ?? '#7db0eb', life: 0.18, maxLife: 0.18 });
        } else if (pkt.type === 'ping') {
          if (pkt.targetId === 'rift' && !this.net.isHost) {
            const p0 = this.players[0];
            p0.x = pkt.x + 1;
            p0.y = pkt.y;
            p0.hp = p0.maxHp;
            p0.state = 'idle';
            this.snapCameraToPlayers();
            this.revealFogAround(p0.x, p0.y);
            this.openModal(null);
            this.audio.playWarHorn();
            this.showToast(`ASHEN RIFT DEPTH ${Math.max(1, Math.round(pkt.damage || 1))} UNSEALED BY HOST!`);
          } else {
            const sender = this.players.find((pl) => pl.id === peerId);
            this.audio.playCoopPing();
            this.texts.push({ x: sender?.x ?? pkt.x, y: (sender?.y ?? pkt.y) - 1.15, text: pkt.action ?? '★ GROUP UP!', color: '#ffe27a', life: 1.8, maxLife: 1.8, scale: 1.18 });
            spawnBurstParticles(this.particles, sender?.x ?? pkt.x, sender?.y ?? pkt.y, '#ffe27a', 10, 2.2, true);
          }
        } else if (pkt.type === 'interact' && this.net.isHost) {
          const pr = this.world.props.find((x) => x.id === pkt.targetId);
          if (pr && !pr.activated) {
            if (pr.interactable === 'valve') {
              pr.activated = true;
              this.story.millValvesTurned++;
              this.checkMillPurified();
            } else if (pr.interactable === 'brazier') {
              pr.activated = true;
              pr.kind = 'brazier_on';
              this.story.barrowBraziersLit++;
              this.checkBarrowUnlocked();
            } else if (pr.interactable === 'signal') {
              pr.activated = true;
              pr.kind = 'brazier_on';
              this.checkThornwatchReclaimed();
            } else if (pr.interactable === 'chest') {
              pr.activated = true;
              this.activatedPropIds.add(pr.tag ?? pr.id);
              this.removedPropIds.push(pr.id);
              const idx = this.world.props.indexOf(pr);
              if (idx >= 0) this.world.props.splice(idx, 1);
              this.inventory.embers += 28;
              this.inventory.iron += 6;
              this.inventory.wood += 8;
              const chestCard = SIGIL_CARDS[Math.floor(Math.random() * 12)];
              this.inventory.collectedCards.push(chestCard.id);
              this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 28, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
              this.net.broadcastCombat({ type: 'resource_grant', action: 'iron', targetId: '', damage: 6, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
              this.net.broadcastCombat({ type: 'resource_grant', action: 'wood', targetId: '', damage: 8, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
              this.net.broadcastCombat({ type: 'resource_grant', action: 'card', targetId: chestCard.id, damage: 1, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
            } else if (pr.interactable === 'rescue_owl' || pr.interactable === 'rescue_pup') {
              pr.activated = true;
              this.activatedPropIds.add(pr.tag ?? pr.id);
              this.removedPropIds.push(pr.id);
              const idx = this.world.props.indexOf(pr);
              if (idx >= 0) this.world.props.splice(idx, 1);
              const sp = pr.interactable === 'rescue_owl' ? 'owl' : 'pup';
              const pet = this.pets.find((pt) => pt.species === sp);
              if (pet) pet.unlocked = true;
            } else if (pr.interactable === 'forage') {
              pr.activated = true;
              this.removedPropIds.push(pr.id);
              const idx = this.world.props.indexOf(pr);
              if (idx >= 0) this.world.props.splice(idx, 1);
            }
          }
        } else if (pkt.type === 'client_proj' && this.net.isHost) {
          const sender = this.players.find((pl) => pl.id === peerId);
          let volleyHitCounts: Map<string, number> | undefined;
          if (pkt.targetId && pkt.targetId.startsWith('v_')) {
            volleyHitCounts = this.netVolleyMaps.get(pkt.targetId);
            if (!volleyHitCounts) {
              volleyHitCounts = new Map<string, number>();
              this.netVolleyMaps.set(pkt.targetId, volleyHitCounts);
              if (this.netVolleyMaps.size > 48) {
                const oldest = this.netVolleyMaps.keys().next().value;
                if (oldest) this.netVolleyMaps.delete(oldest);
              }
            }
          }
          this.projectiles.push({
            id: `cpr_${this.lootSeq++}`,
            x: pkt.x,
            y: pkt.y,
            vx: pkt.vx ?? Math.cos(pkt.angle) * 16,
            vy: pkt.vy ?? Math.sin(pkt.angle) * 16,
            radius: pkt.action === 'breaksGuard' ? 0.42 : 0.32,
            damage: pkt.damage,
            poiseDamage: pkt.poise,
            element: (pkt.element as ElementType) || 'none',
            team: sender?.team ?? 0,
            ownerId: peerId,
            life: 0.65,
            maxLife: 0.65,
            color: pkt.color ?? '#96e8ff',
            pierce: pkt.pierce ?? 0,
            reflectable: pkt.reflectable ?? !(pkt.pierce && pkt.pierce > 0),
            breaksGuard: pkt.action === 'breaksGuard',
            volleyHitCounts,
            hitIds: new Set(),
          });
        } else if (pkt.type === 'reflect_proj' && this.net.isHost) {
          // Flip the authoritative Host projectile in-place so the original unreflected bolt NEVER hits the reflecting Client!
          const sender = this.players.find((pl) => pl.id === peerId);
          const pr = this.projectiles.find((x) => x.id === pkt.targetId);
          if (pr) {
            pr.team = sender?.team ?? 0;
            pr.ownerId = peerId;
            pr.x = pkt.x;
            pr.y = pkt.y;
            pr.vx = pkt.vx ?? -pr.vx * 1.5;
            pr.vy = pkt.vy ?? -pr.vy * 1.5;
            pr.damage = pkt.damage;
            pr.color = '#ffe27a';
            pr.life = pr.maxLife;
            pr.hitIds.clear();
          }
        } else if (pkt.type === 'party_buff') {
          const p0 = this.players[0];
          const sender = this.players.find((pl) => pl.id === peerId);
          const sameTeamOrPve = !this.pvp.active || !sender || sender.team === p0?.team;
          if (p0 && p0.state !== 'downed' && sameTeamOrPve && (pkt.targetId === 'all' || pkt.targetId === this.net.localPeerId || pkt.targetId === p0.id)) {
            const act = pkt.action ?? 'heal';
            if (act === 'heal') {
              if (pkt.damage >= 900) {
                p0.hp = p0.maxHp;
                p0.stamina = p0.maxStamina;
                p0.potions = Math.max(p0.potions, p0.maxPotions);
              } else {
                const prev = p0.hp;
                p0.hp = Math.min(p0.maxHp, p0.hp + pkt.damage);
                const gained = Math.round(p0.hp - prev);
                if (gained > 0) {
                  spawnBurstParticles(this.particles, p0.x, p0.y, '#93ba6a', 7, 1.4, true);
                  this.texts.push({ x: p0.x, y: p0.y - 0.7, text: `+${gained} HP`, color: '#93ba6a', life: 0.85, maxLife: 0.85, scale: 0.95 });
                }
              }
            } else if (act === 'stew') {
              p0.hearthBuffName = 'Sun-Berry Stew';
              p0.hearthBuffTimer = 180;
              p0.hp = p0.maxHp;
              p0.stamina = p0.maxStamina;
              spawnBurstParticles(this.particles, p0.x, p0.y, '#ffe27a', 10, 1.8, true);
              this.showToast('Party shared Sun-Berry Stew! Full HP + 3 min regen & speed!');
            } else if (act === 'loaf') {
              p0.loafBuffTimer = 210;
              p0.maxStamina = 125;
              p0.stamina = p0.maxStamina;
              this.showToast('Party shared Iron-Wheat Stamina Loaf! +25 Max Stamina!');
            } else if (act === 'oil') {
              p0.bladeOil = (pkt.element as ElementType) || 'fire';
              p0.bladeOilTimer = 150;
              this.showToast(`Party imbued blades with ${p0.bladeOil.toUpperCase()} Oil!`);
            } else if (act === 'flask') {
              p0.potions = Math.max(p0.potions, p0.maxPotions + 1);
              p0.energy = 100;
              this.showToast('Party brewed Hearth Overfill Tonic! (+1 Overfill Flask & Full Energy!)');
            } else if (act === 'hearthlink') {
              p0.stamina = Math.min(p0.maxStamina, p0.stamina + 25);
              p0.energy = Math.min(100, p0.energy + 18);
              this.story.coopSynergiesCount = (this.story.coopSynergiesCount ?? 0) + 1;
              if (!this.inventory.reactionsDiscovered) this.inventory.reactionsDiscovered = [];
              if (!this.inventory.reactionsDiscovered.includes('hearthlink')) this.inventory.reactionsDiscovered.push('hearthlink');
              if (pkt.vx !== undefined && pkt.vy !== undefined) {
                this.lightningArcs.push({
                  x1: pkt.vx,
                  y1: pkt.vy,
                  x2: pkt.x,
                  y2: pkt.y,
                  color: pkt.element === 'pet' ? '#96e8ff' : '#ffe27a',
                  life: 0.34,
                  maxLife: 0.34,
                });
              }
              this.audio.playQuestChime();
            } else if (act === 'cheer') {
              if (!this.pvp.active || this.pvp.mode !== 'local_pvp') {
                p0.stamina = Math.min(p0.maxStamina, p0.stamina + 25);
                p0.energy = Math.min(100, p0.energy + 10);
                if (p0.hearthBuffTimer < 8) {
                  p0.hearthBuffTimer = 8;
                  p0.hearthBuffName = 'Warden Cheer';
                }
              }
              spawnBurstParticles(this.particles, p0.x, p0.y, '#ffe27a', 14, 2.4, true);
              this.texts.push({ x: p0.x, y: p0.y - 1.0, text: '★ WARDEN CHEER!', color: '#ffe27a', life: 1.4, maxLife: 1.4, scale: 1.15 });
              this.audio.playQuestChime();
            } else if (act === 'grand_reaction') {
              p0.energy = Math.min(100, p0.energy + 15);
              this.shakeMag = Math.max(this.shakeMag, 5.5);
              this.slashes.push({ x: pkt.x || p0.x, y: pkt.y || p0.y, angle: 0, arc: Math.PI * 2, radius: 2.8, color: '#ffe27a', life: 0.24, maxLife: 0.24 });
              spawnBurstParticles(this.particles, pkt.x || p0.x, pkt.y || p0.y, '#ffe27a', 18, 3.4, true);
              this.texts.push({ x: pkt.x || p0.x, y: (pkt.y || p0.y) - 1.15, text: '✦ GRAND REACTION! +10🔥', color: '#ffe27a', life: 1.15, maxLife: 1.15, scale: 1.24 });
              this.audio.playQuestChime();
            } else if (act === 'wayshrine') {
              p0.bladeOil = (pkt.element as ElementType) || 'fire';
              p0.bladeOilTimer = 140;
              p0.hp = Math.min(p0.maxHp, p0.hp + (pkt.damage || 45));
              p0.energy = 100;
              spawnBurstParticles(this.particles, p0.x, p0.y, p0.bladeOil === 'fire' ? '#ff9c2a' : '#96e8ff', 12, 2.0, true);
              this.showToast(`Party Wayshrine Blessing: ${p0.bladeOil.toUpperCase()} Blade + Full Energy!`);
            }
          }
        } else if (pkt.type === 'resource_grant' && !this.net.isHost) {
          // Real delta currency/loot & boss progression unlocks from Host!
          if (pkt.action === 'ember') this.inventory.embers += pkt.damage;
          else if (pkt.action === 'wood') this.inventory.wood += pkt.damage;
          else if (pkt.action === 'iron') this.inventory.iron += pkt.damage;
          else if (pkt.action === 'card' && pkt.targetId) this.inventory.collectedCards.push(pkt.targetId);
          else if (pkt.action === 'weapon' && pkt.targetId && !this.inventory.unlockedWeapons.includes(pkt.targetId as WeaponId)) {
            this.inventory.unlockedWeapons.push(pkt.targetId as WeaponId);
            this.showToast(`★ Party Unlocked Weapon: ${WEAPONS[pkt.targetId as WeaponId]?.name ?? pkt.targetId}!`);
          } else if (pkt.action === 'rune' && pkt.targetId && !this.inventory.unlockedRunes.includes(pkt.targetId as RuneId)) {
            this.inventory.unlockedRunes.push(pkt.targetId as RuneId);
            this.showToast(`★ Party Unlocked Rune: ${RUNES[pkt.targetId as RuneId]?.name ?? pkt.targetId}!`);
          } else if (pkt.action === 'relic' && pkt.targetId) {
            if (!this.inventory.unlockedRelics) this.inventory.unlockedRelics = [];
            if (!this.inventory.unlockedRelics.includes(pkt.targetId as RelicId)) {
              this.inventory.unlockedRelics.push(pkt.targetId as RelicId);
              if (!this.players[0].relic) this.players[0].relic = pkt.targetId as RelicId;
              this.audio.playRelicForge();
              this.showToast(`★ PARTY BOSS RELIC: ${BOSS_RELICS[pkt.targetId as RelicId]?.name ?? pkt.targetId}!`);
            }
          }
        } else if (pkt.type === 'client_defense' && this.net.isHost) {
          const sender = this.players.find((pl) => pl.id === peerId);
          if (pkt.action === 'upgrade') this.handleUpgradeDefense(pkt.targetId, sender);
          else if (pkt.action === 'demolish') this.handleDemolishDefense(pkt.targetId, sender);
          else if (pkt.action) this.handleBuildDefense(pkt.targetId, pkt.action as DefenseKind, sender);
        } else if (pkt.type === 'client_siege' && this.net.isHost) {
          const sender = this.players.find((pl) => pl.id === peerId);
          if (!this.story.siegeActive) this.launchSiege(pkt.action === 'endless', sender);
        } else if (pkt.type === 'client_rift' && this.net.isHost) {
          this.launchAshenRift();
        } else if (pkt.type === 'client_prop_hit' && this.net.isHost) {
          // Host-Authoritative Destructibles & Chemistry Sync (preserves Client team for PvP & supports Heavy Oil-Keg launch!)
          const idx = this.world.props.findIndex((x) => x.id === pkt.targetId);
          if (idx >= 0) {
            const pr = this.world.props[idx];
            const el = (pkt.element as ElementType) || 'none';
            const sender = this.players.find((pl) => pl.id === peerId);
            const team = sender?.team ?? 0;
            const isSecret = Boolean(pr.tag?.startsWith('secret_wall') && pkt.damage >= 34);
            if (pr.kind === 'oilbarrel' || pr.kind === 'crate' || isSecret) {
              this.world.props.splice(idx, 1);
              this.removedPropIds.push(pr.id);
              const cctx = this.makeCombatContext();
              if (isSecret) {
                cctx.onSecretBroken?.(pr.x, pr.y, pr.id);
              } else if (pr.kind === 'oilbarrel' && pr.tag === 'quench_urn') {
                burstGlacialQuenchUrn(cctx, pr.x, pr.y, team);
              } else if (pr.kind === 'oilbarrel') {
                if (el === 'fire' || el === 'lightning') {
                  triggerBlazeExplosion(cctx.chem, pr.x, pr.y, 3.1, team);
                } else if (pkt.damage >= 34) {
                  const dir = normalize(pr.x - pkt.x || 1, pr.y - pkt.y || 0);
                  this.projectiles.push({
                    id: `cpr_${this.lootSeq++}`,
                    x: pr.x + dir.x * 0.4,
                    y: pr.y + dir.y * 0.4,
                    vx: dir.x * 11.2,
                    vy: dir.y * 11.2,
                    radius: 0.56,
                    damage: 34,
                    poiseDamage: 52,
                    element: 'oil',
                    team,
                    ownerId: peerId,
                    life: 0.72,
                    maxLife: 0.72,
                    color: '#c48f5a',
                    pierce: 0,
                    reflectable: false,
                    isOilKeg: true,
                    hitIds: new Set(),
                  });
                  this.texts.push({ x: pr.x, y: pr.y - 0.6, text: 'KEG LAUNCHED!', color: '#ffe07d', life: 0.85, maxLife: 0.85, scale: 1.05 });
                } else {
                  spawnHazard(cctx.chem, pr.x, pr.y, 2.4, 'oil', 12, team);
                }
              } else {
                cctx.onCrateBroken(pr.x, pr.y);
              }
            }
          }
        } else if (pkt.type === 'client_hazard' && this.net.isHost) {
          const sender = this.players.find((pl) => pl.id === peerId);
          const team = sender?.team ?? 0;
          const validKinds = new Set(['fire', 'oil', 'water', 'frost', 'thorns', 'steam']);
          const hKind = validKinds.has(pkt.action ?? '') ? (pkt.action as SurfaceHazard['kind']) : 'fire';
          const cctx = this.makeCombatContext();
          spawnHazard(cctx.chem, pkt.x, pkt.y, clamp((pkt.damage || 18) / 10, 0.8, 3.4), hKind, clamp((pkt.poise || 40) / 10, 1.2, 12), team);
        } else if (pkt.type === 'client_homestead' && this.net.isHost) {
          const act = pkt.action ?? '';
          if (act === 'water') {
            for (const fp of this.world.farmPlots) fp.watered = true;
            this.audio.playElement('water');
            this.showToast('Co-op partner watered Oakhaven’s farm beds!');
          } else if (act === 'plant') {
            const fp = this.world.farmPlots.find((f) => f.id === pkt.targetId);
            const crop = pkt.element as CropId;
            const def = CROPS[crop];
            if (fp && !fp.crop && def && this.inventory.embers >= def.seedCostEmbers) {
              this.inventory.embers -= def.seedCostEmbers;
              fp.crop = crop;
              fp.growth = 0.05;
              fp.watered = true;
              this.showToast(`Co-op partner planted ${def.name}!`);
            }
          } else if (act === 'harvest_all') {
            let cnt = 0;
            for (const fp of this.world.farmPlots) {
              if (harvestPlot(fp, this.inventory)) cnt++;
            }
            if (cnt > 0) this.showToast(`Co-op partner harvested ${cnt} crop bed${cnt === 1 ? '' : 's'}!`);
          } else if (act === 'harvest_one') {
            const fp = this.world.farmPlots.find((f) => f.id === pkt.targetId);
            if (fp && fp.growth >= 1) harvestPlot(fp, this.inventory);
          } else if (act === 'hearth') {
            const cur = Math.max(1, Math.min(3, this.inventory.hearthLevel ?? 1));
            const next = HEARTH_TIERS.find((h) => h.level === cur + 1);
            if (next && this.inventory.wood >= next.wood && this.inventory.iron >= next.iron && this.inventory.embers >= next.embers) {
              this.inventory.wood -= next.wood;
              this.inventory.iron -= next.iron;
              this.inventory.embers -= next.embers;
              this.inventory.hearthLevel = next.level;
              for (const pl of this.players) this.recomputePlayerDerivedStats(pl, true);
              this.audio.playQuestChime();
              this.showToast(`🔥 Co-op partner kindled Hearthfire to Tier ${next.level}: ${next.name.toUpperCase()}!`);
              this.saveNow(true);
            }
          } else if (act === 'repair') {
            const needsRepair =
              this.hearthHp < this.hearthMaxHp ||
              this.world.defenseNodes.some((dn) => dn.kind && dn.hp < dn.maxHp);
            if (needsRepair && this.inventory.wood >= 10) {
              this.inventory.wood -= 10;
              this.hearthHp = this.hearthMaxHp;
              for (const dn of this.world.defenseNodes) {
                if (dn.kind) dn.hp = dn.maxHp;
              }
              this.audio.playParry();
              this.showToast('Co-op partner repaired all Oakhaven defenses & Hearthfire!');
              this.saveNow(true);
            }
          } else if (act === 'reinforce') {
            const unfortified = this.world.defenseNodes.filter((n) => n.kind === 'barricade' && !n.fortified);
            if (this.inventory.ironwheat >= 1 && unfortified.length > 0) {
              this.inventory.ironwheat -= 1;
              for (const b of unfortified) {
                b.fortified = true;
                b.maxHp = Math.round(b.maxHp * 1.6);
                b.hp = b.maxHp;
              }
              this.audio.playParry();
              this.showToast(`Co-op partner fortified ${unfortified.length} Spike Barricade(s) (+60% Max HP)!`);
              this.saveNow(true);
            }
          }
          this.ui.invalidateModal();
        } else if (pkt.type === 'client_pvp' && this.net.isHost) {
          if (pkt.element === 'standard' || pkt.element === 'oil_chaos' || pkt.element === 'sekiro_parry') {
            this.pvp.modifier = pkt.element;
          }
          if (pkt.targetId && pkt.targetId !== 'online') {
            this.pvp.championId = pkt.targetId;
          }
          if (pkt.action === 'boss_rush') this.startBossRushTrial();
          else if (pkt.action === 'ai_duel' || pkt.action === 'local_pvp') this.startPvpMatch(pkt.action, pkt.targetId || undefined);
        } else if (pkt.type === 'pvp_start') {
          this.pvp.savedPositions = this.players.map((p) => ({ id: p.id, x: p.x, y: p.y }));
          this.pvp.active = true;
          const isBossRush = pkt.action === 'boss_rush';
          const isCoopAiDuel = pkt.action === 'ai_duel' || isBossRush;
          this.pvp.mode = isBossRush ? 'boss_rush' : isCoopAiDuel ? 'ai_duel' : 'local_pvp';
          if (pkt.element === 'standard' || pkt.element === 'oil_chaos' || pkt.element === 'sekiro_parry') {
            this.pvp.modifier = pkt.element;
          }
          if (pkt.targetId && pkt.targetId !== 'online') {
            this.pvp.championId = pkt.targetId;
          }
          this.pvp.bossRushStage = 0;
          this.pvp.bossRushTime = 0;
          this.pvp.round = 1;
          this.pvp.countdown = 1.6;
          this.pvp.suddenDeathTimer = 0;
          this.pvp.scores = [0, 0, 0, 0];
          this.clearArenaTransientEffects();
          this.respawnCrucibleBarrels();
          const p0 = this.players[0];
          // Normalize Client stats for fair Crucible PvP (strips Rift Boons & Golden Hearth + refills HP/Stamina/Flasks!)
          this.recomputePlayerDerivedStats(p0, true);
          p0.stamina = p0.maxStamina;
          p0.energy = 50;
          if (isBossRush) p0.potions = Math.max(p0.potions, p0.maxPotions);
          if (isCoopAiDuel) {
            p0.team = 0;
            p0.x = CRUCIBLE_CENTER.x - 3.2;
            p0.y = CRUCIBLE_CENTER.y + 1.8;
          } else {
            // Deterministic non-colliding 2-4P Online PvP spawns & team IDs (Host is ALWAYS team 0; Clients strictly 1..3!)
            const clientPeers = [this.net.localPeerId, ...Array.from(this.net.peers.keys()).filter((id) => id !== peerId)].sort();
            const peerIdx = Math.max(1, clientPeers.indexOf(this.net.localPeerId) + 1);
            const spawnOffsets = [
              [3.5, 0],
              [0, -3.5],
              [0, 3.5],
            ];
            const [ox, oy] = spawnOffsets[(peerIdx - 1) % spawnOffsets.length];
            p0.team = peerIdx;
            p0.x = CRUCIBLE_CENTER.x + ox;
            p0.y = CRUCIBLE_CENTER.y + oy;
          }
          p0.hp = p0.maxHp;
          p0.state = 'idle';
          this.snapCameraToPlayers();
          this.revealFogAround(p0.x, p0.y);
          this.openModal(null);
          this.audio.playWarHorn();
          this.showToast(isBossRush ? '🔥 ONLINE CO-OP TRIAL OF FOUR HEARTHS — READY!' : isCoopAiDuel ? 'ONLINE CO-OP CRUCIBLE DUEL — READY!' : 'ONLINE CRUCIBLE PVP — READY!');
        } else if (pkt.type === 'pvp_round_reset') {
          if (this.pvp.active) {
            this.clearArenaTransientEffects();
            const p0 = this.players[0];
            if (this.pvp.mode === 'boss_rush') {
              if (pkt.damage > 0) this.pvp.bossRushStage = pkt.damage;
              this.respawnCrucibleBarrels();
              p0.hp = Math.min(p0.maxHp, p0.hp + Math.round(p0.maxHp * 0.4));
              p0.stamina = p0.maxStamina;
              p0.potions = Math.min(p0.maxPotions, p0.potions + 1);
              p0.state = 'idle';
              this.snapCameraToPlayers();
            } else {
              this.respawnCrucibleBarrels();
              if (this.pvp.mode === 'ai_duel' || p0.team === 0) {
                p0.x = CRUCIBLE_CENTER.x - 3.2;
                p0.y = CRUCIBLE_CENTER.y + 1.8;
              } else {
                const peerIdx = Math.max(1, p0.team);
                const spawnOffsets = [
                  [3.5, 0],
                  [0, -3.5],
                  [0, 3.5],
                ];
                const [ox, oy] = spawnOffsets[(peerIdx - 1) % spawnOffsets.length];
                p0.x = CRUCIBLE_CENTER.x + ox;
                p0.y = CRUCIBLE_CENTER.y + oy;
              }
              p0.hp = p0.maxHp;
              p0.stamina = p0.maxStamina;
              p0.energy = 50;
              p0.state = 'idle';
              this.snapCameraToPlayers();
            }
          }
        } else if (pkt.type === 'pvp_end') {
          let toastStr = pkt.action;
          let netSummary: KindlefellGame['lastPvpSummary'] | undefined;
          let coopWin = pkt.poise > 0;
          let winnerTeam: number | undefined;
          if (pkt.action && pkt.action.startsWith('{')) {
            try {
              const parsed = JSON.parse(pkt.action) as {
                toast?: string;
                summary?: KindlefellGame['lastPvpSummary'];
                coopWin?: boolean;
                winnerTeam?: number;
              };
              toastStr = parsed.toast;
              netSummary = parsed.summary ?? undefined;
              if (parsed.coopWin) coopWin = true;
              if (parsed.winnerTeam !== undefined) winnerTeam = parsed.winnerTeam;
            } catch {
              // Fallback to raw toast string
            }
          }
          if (pkt.damage > 0) {
            if (!this.story.bestBossRushSec || pkt.damage < this.story.bestBossRushSec) {
              this.story.bestBossRushSec = pkt.damage;
            }
          }
          const clientWonHumanPvp = winnerTeam !== undefined && this.players[0].team === winnerTeam;
          if (winnerTeam !== undefined && netSummary) {
            netSummary = {
              ...netSummary,
              won: clientWonHumanPvp,
              rewardText: clientWonHumanPvp ? '+20🔥 Embers' : undefined,
            };
          }
          if (pkt.damage > 0 || coopWin || clientWonHumanPvp) {
            this.story.pvpWins++;
            if (clientWonHumanPvp) this.inventory.embers += 20;
            this.saveNow(true);
          }
          if (this.pvp.active) this.endPvpMatch(true, toastStr, netSummary);
        } else if (pkt.type === 'card_invite' && pkt.action) {
          // Live Online WebRTC 1v1 Sigil-Board challenge sync — invited friend brings their OWN crafted 5-slate deck!
          try {
            const parsed = JSON.parse(pkt.action) as { els: string[]; h0: string[]; h1: string[]; name: string };
            const m = createCardMatch(this.inventory.collectedCards, 'online_pvp', 2, parsed.name || 'Online Friend', this.cardDeck);
            const myCraftedHand = [...m.hands[0]];
            m.localSide = 1;
            m.hands = [parsed.h0.map(getCardById), myCraftedHand];
            m.opponentDeckIds = [...parsed.h0];
            m.board.forEach((cell, idx) => {
              cell.element = (parsed.els[idx] as 'none' | 'fire' | 'water' | 'frost' | 'blight') ?? 'none';
            });
            m.lastComboText = `Online 1v1 vs ${parsed.name || 'Friend'} — Blue moves first!`;
            this.cardMatch = m;
            this.net.broadcastCombat({
              type: 'card_deck_sync',
              targetId: '',
              action: JSON.stringify(myCraftedHand.map((c) => c.id)),
              damage: 0,
              poise: 0,
              element: 'none',
              x: 64,
              y: 64,
              angle: 0,
            });
            this.audio.setMood('cards');
            this.audio.playQuestChime();
            this.openModal('cards');
            this.showToast(`Online Sigil-Board challenge from ${parsed.name || 'Friend'} (using your crafted deck)!`);
          } catch {
            // Ignore malformed card invite
          }
        } else if (pkt.type === 'card_deck_sync' && pkt.action && this.cardMatch && this.cardMatch.mode === 'online_pvp') {
          try {
            const deckIds = JSON.parse(pkt.action) as string[];
            if (Array.isArray(deckIds) && deckIds.length === 5 && this.cardMatch.hands[1].length === 5) {
              this.cardMatch.hands[1] = deckIds.map(getCardById);
              this.cardMatch.opponentDeckIds = [...deckIds];
              this.cardMatch.awaitingDeckSync = false;
              this.cardMatch.lastComboText = 'Friend’s deck synced! Online 1v1 — your turn (Blue)!';
              this.ui.invalidateModal();
            }
          } catch {
            // Ignore malformed deck sync
          }
        } else if (pkt.type === 'card_move' && this.cardMatch && this.cardMatch.mode === 'online_pvp') {
          if (!this.cardMatch.finished && this.cardMatch.turn !== (this.cardMatch.localSide ?? 0)) {
            if (placeSigilCard(this.cardMatch, pkt.damage, pkt.poise)) {
              if ((this.cardMatch.lastFlipCount ?? 0) >= 2) this.audio.playCardCombo(this.cardMatch.lastFlipCount!);
              else this.audio.playCardFlip();
              this.checkCardMatchEnd();
              this.ui.invalidateModal();
            }
          }
        } else if (pkt.type === 'revive') {
          const p0 = this.players[0];
          if (p0.state === 'downed' && (pkt.targetId === this.net.localPeerId || pkt.targetId === p0.id)) {
            p0.hp = Math.round(p0.maxHp * 0.65);
            p0.stamina = p0.maxStamina;
            p0.state = 'idle';
            p0.invulnTimer = 1.6;
            p0.reviveProgress = 0;
            this.audio.playQuestChime();
            this.audio.playElement('fire', 0);
            this.shakeMag = Math.max(this.shakeMag, 5.0);
            this.slashes.push({ x: p0.x, y: p0.y, angle: 0, arc: Math.PI * 2, radius: 3.2, color: '#ffe27a', life: 0.26, maxLife: 0.26 });
            spawnBurstParticles(this.particles, p0.x, p0.y, '#ffe27a', 24, 3.8, true);
            this.texts.push({ x: p0.x, y: p0.y - 0.72, text: '★ PHOENIX REKINDLE!', color: '#ffe27a', life: 1.1, maxLife: 1.1, scale: 1.18 });
            this.showToast('Phoenix Rekindled by your online co-op partner!');
          }
        }
        void peerId;
      },
      (worldPkt) => {
        this.hearthHp = worldPkt.hearthHp;
        this.story.millPurified = worldPkt.millPurified;
        if (worldPkt.millValvesTurned !== undefined) this.story.millValvesTurned = worldPkt.millValvesTurned;
        this.story.thornwatchReclaimed = worldPkt.thornwatchReclaimed;
        this.story.barrowUnlocked = worldPkt.barrowUnlocked;
        if (worldPkt.barrowBraziersLit !== undefined) this.story.barrowBraziersLit = worldPkt.barrowBraziersLit;
        this.story.siegeActive = worldPkt.siegeActive;
        this.story.siegeCleared = worldPkt.siegeCleared;
        this.story.vesperDefeated = worldPkt.vesperDefeated;
        const wasStoryCompleted = this.story.storyCompleted;
        this.story.storyCompleted = worldPkt.storyCompleted;
        if (worldPkt.endingChoice && worldPkt.endingChoice !== 'none' && (!wasStoryCompleted || this.story.endingChoice === 'none')) {
          // Sync full Chapter I Ending blessing, Chronicle modal & story-complete event to WebRTC Clients!
          this.story.storyCompleted = false;
          this.completeChapterOne(worldPkt.endingChoice);
        }
        if (worldPkt.hearthLevel !== undefined && worldPkt.hearthLevel !== this.inventory.hearthLevel) {
          this.inventory.hearthLevel = worldPkt.hearthLevel;
          this.recomputePlayerDerivedStats(this.players[0], false);
        }
        if (worldPkt.farmPlots) {
          for (const fp of worldPkt.farmPlots) {
            const localFp = this.world.farmPlots.find((x) => x.id === fp.id);
            if (localFp) {
              localFp.crop = fp.crop as CropId | null;
              localFp.growth = fp.growth;
              localFp.watered = fp.watered;
            }
          }
        }
        if (worldPkt.riftDepth !== undefined) this.story.riftDepth = worldPkt.riftDepth;
        if (worldPkt.activeRiftMutators) this.activeRiftMutators = worldPkt.activeRiftMutators as RiftMutatorId[];
        // Guard Client Rift Boon Draft by riftDepth so a Client can NEVER re-claim the same Depth draft 10x!
        if (
          worldPkt.pendingRiftDraft &&
          worldPkt.pendingRiftDraft.length > 0 &&
          !this.pendingRiftDraft &&
          this.claimedRiftDraftDepth !== this.story.riftDepth
        ) {
          this.pendingRiftDraft = [...worldPkt.pendingRiftDraft];
          this.audio.playQuestChime();
          this.showToast(`ASHEN RIFT DEPTH ${this.story.riftDepth} CLEARED! Choose an Ember Boon!`);
          if (this.modal === null) this.openModal('rift');
        }
        if (worldPkt.pets) {
          for (const sp of worldPkt.pets) {
            const localPet = this.pets.find((pt) => pt.id === sp.id);
            if (localPet) {
              if (sp.unlocked !== undefined) localPet.unlocked = localPet.unlocked || sp.unlocked;
              if (sp.stationedAtBase !== undefined) localPet.stationedAtBase = sp.stationedAtBase;
              if (sp.facingX !== undefined) localPet.facingX = sp.facingX;
              if (sp.active || sp.unlocked) {
                localPet.x = lerp(localPet.x, sp.x, 0.45);
                localPet.y = lerp(localPet.y, sp.y, 0.45);
              }
              localPet.evolved = sp.evolved;
              localPet.active = sp.active;
            }
          }
        }
        if (worldPkt.bossBarkText && worldPkt.bossBarkText !== this.bossBarkText) {
          this.showBossBark(worldPkt.bossBarkText);
        }
        for (const ed of worldPkt.enemies) {
          let en = this.world.enemies.find((x) => x.id === ed.id);
          if (!en && ed.hp > 0) {
            en = createEnemy(ed.kind as EnemyEntity['kind'], ed.x, ed.y, 'sq_net', {
              isRaider: ed.isRaider,
              isRift: ed.isRift,
            });
            en.id = ed.id;
            en.maxHp = ed.maxHp;
            en.isPvpBot = ed.isPvpBot;
            en.isSapper = ed.isSapper;
            if (ed.eliteAffix) en.eliteAffix = ed.eliteAffix;
            if (ed.customSprite) en.customSprite = ed.customSprite;
            if (ed.name) en.name = ed.name;
            if (ed.pvpWeapon) en.pvpWeapon = ed.pvpWeapon as WeaponId;
            this.world.enemies.push(en);
          }
          if (en) {
            if (ed.eliteAffix) en.eliteAffix = ed.eliteAffix;
            if (ed.customSprite) en.customSprite = ed.customSprite;
            if (ed.name) en.name = ed.name;
            if (ed.pvpWeapon) en.pvpWeapon = ed.pvpWeapon as WeaponId;
            en.netTargetX = ed.x;
            en.netTargetY = ed.y;
            if (dist(en.x, en.y, ed.x, ed.y) > 4.5) {
              en.x = ed.x;
              en.y = ed.y;
            }
            en.facingX = ed.facingX;
            en.facingY = ed.facingY;
            en.hp = ed.hp;
            en.poise = ed.poise ?? en.poise;
            en.aiState = ed.aiState as EnemyEntity['aiState'];
            en.attackType = (ed.attackType ?? en.attackType) as EnemyEntity['attackType'];
            en.telegraphAngle = ed.telegraphAngle ?? en.telegraphAngle;
            en.telegraphX = ed.telegraphX ?? en.telegraphX;
            en.telegraphY = ed.telegraphY ?? en.telegraphY;
            en.telegraphRadius = ed.telegraphRadius ?? en.telegraphRadius;
            en.stateTimer = ed.stateTimer ?? en.stateTimer;
            en.phase = ed.phase;
            en.kilnShieldActive = ed.kilnShieldActive;
            en.submerged = ed.submerged;
            en.beamSweepTimer = ed.beamSweepTimer;
            en.beamLength = ed.beamLength;
            if (ed.statusMask !== undefined) {
              en.status.burning = ed.statusMask & 1 ? Math.max(en.status.burning, 0.5) : 0;
              en.status.frosted = ed.statusMask & 2 ? Math.max(en.status.frosted, 0.5) : 0;
              en.status.oiled = ed.statusMask & 4 ? Math.max(en.status.oiled, 0.5) : 0;
              en.status.wet = ed.statusMask & 8 ? Math.max(en.status.wet, 0.5) : 0;
              en.status.shocked = ed.statusMask & 16 ? Math.max(en.status.shocked, 0.5) : 0;
              if (ed.statusMask & 64) {
                en.synergyCooldown = 0;
                en.lastElementApplierId = 'pet_net';
              } else if (ed.statusMask & 32) {
                en.synergyCooldown = 0;
                en.lastElementApplierId = 'partner_net';
              } else {
                en.lastElementApplierId = undefined;
              }
            }
          }
        }
        // Reconcile dead enemies on Client so killed mobs NEVER linger as invincible ghosts & Client Codex tracks Bestiary kills!
        if (worldPkt.deadEnemyIds && worldPkt.deadEnemyIds.length > 0) {
          const deadSet = new Set(worldPkt.deadEnemyIds);
          for (const en of this.world.enemies) {
            if (en.hp > 0 && deadSet.has(en.id)) {
              en.hp = 0;
              if (!en.isWildlife && !en.isPvpBot) {
                if (!this.inventory.bestiaryKills) this.inventory.bestiaryKills = {};
                this.inventory.bestiaryKills[en.kind] = (this.inventory.bestiaryKills[en.kind] ?? 0) + 1;
              }
              spawnBurstParticles(this.particles, en.x, en.y, '#d6534a', 12, 3.0, true);
            }
          }
        }
        if (worldPkt.activatedProps) {
          const actSet = new Set(worldPkt.activatedProps);
          for (const pr of this.world.props) {
            if (actSet.has(pr.id) && !pr.activated) {
              pr.activated = true;
              if (pr.kind === 'brazier_off') pr.kind = 'brazier_on';
            }
          }
        }
        if (worldPkt.removedPropIds && worldPkt.removedPropIds.length > 0) {
          const remSet = new Set(worldPkt.removedPropIds);
          for (let i = this.world.props.length - 1; i >= 0; i--) {
            if (remSet.has(this.world.props[i].id)) this.world.props.splice(i, 1);
          }
        }
        if (worldPkt.projectiles) {
          const hostProjIds = new Set(worldPkt.projectiles.map((pd) => pd.id));
          for (const pd of worldPkt.projectiles) {
            // Suppress echoing our own cpr_ projectile back as a duplicate visual bolt (local isClientPredicted tracer already renders it!)
            if (pd.ownerId === this.net.localPeerId) continue;
            const existing = this.projectiles.find((x) => x.id === pd.id);
            if (existing) {
              existing.x = lerp(existing.x, pd.x, 0.55);
              existing.y = lerp(existing.y, pd.y, 0.55);
              existing.vx = pd.vx;
              existing.vy = pd.vy;
              existing.team = pd.team;
              existing.color = pd.color;
              if (pd.life !== undefined) existing.life = pd.life;
            } else {
              const pLife = pd.life ?? 0.9;
              this.projectiles.push({
                id: pd.id,
                x: pd.x,
                y: pd.y,
                vx: pd.vx,
                vy: pd.vy,
                radius: 0.3,
                damage: pd.damage ?? 12,
                poiseDamage: 12,
                element: (pd.element as ElementType) || 'none',
                team: pd.team,
                ownerId: 'net',
                life: pLife,
                maxLife: Math.max(0.55, pLife),
                color: pd.color,
                pierce: 0,
                reflectable: pd.reflectable ?? true,
                hitIds: new Set(),
              });
            }
          }
          // Remove stale Host-synced projectiles that already impacted on Host!
          for (let i = this.projectiles.length - 1; i >= 0; i--) {
            if (this.projectiles[i].ownerId === 'net' && !hostProjIds.has(this.projectiles[i].id)) {
              this.projectiles.splice(i, 1);
            }
          }
        }
        if (worldPkt.valleyWeatherMode) {
          this.valleyWeatherMode = worldPkt.valleyWeatherMode;
        }
        if (worldPkt.reactionsDiscovered && worldPkt.reactionsDiscovered.length > 0) {
          if (!this.inventory.reactionsDiscovered) this.inventory.reactionsDiscovered = [];
          for (const rid of worldPkt.reactionsDiscovered) {
            if (!this.inventory.reactionsDiscovered.includes(rid)) this.inventory.reactionsDiscovered.push(rid);
          }
        }
        // Host-Authoritative Online PvP & Boss Rush state sync (full 2-4P score array, modifier, stage & timer!)
        if (worldPkt.pvpState && this.pvp.active) {
          this.pvp.round = worldPkt.pvpState.round;
          this.pvp.countdown = worldPkt.pvpState.countdown;
          if (worldPkt.pvpState.mode) this.pvp.mode = worldPkt.pvpState.mode;
          if (worldPkt.pvpState.modifier) this.pvp.modifier = worldPkt.pvpState.modifier;
          if (worldPkt.pvpState.bossRushStage !== undefined) this.pvp.bossRushStage = worldPkt.pvpState.bossRushStage;
          if (worldPkt.pvpState.bossRushTime !== undefined) this.pvp.bossRushTime = worldPkt.pvpState.bossRushTime;
          this.pvp.scores = worldPkt.pvpState.scores ? [...worldPkt.pvpState.scores] : [worldPkt.pvpState.hostScore, worldPkt.pvpState.clientScore, 0, 0];
        }
        if (worldPkt.defenses) {
          for (const dd of worldPkt.defenses) {
            const dn = this.world.defenseNodes.find((n) => n.id === dd.id);
            if (dn) {
              dn.kind = dd.kind as DefenseKind | null;
              dn.hp = dd.hp;
              dn.maxHp = dd.maxHp;
              dn.level = dd.level;
              if (dd.fortified !== undefined) dn.fortified = dd.fortified;
            }
          }
        }
        if (worldPkt.hazards) {
          const hostHzIds = new Set(worldPkt.hazards.map((hz) => hz.id));
          for (const hz of worldPkt.hazards) {
            const existing = this.hazards.find((h) => h.id === hz.id);
            if (existing) {
              existing.life = hz.life;
              existing.team = hz.team;
              existing.radius = hz.radius;
            } else {
              this.hazards.push({
                id: hz.id,
                x: hz.x,
                y: hz.y,
                radius: hz.radius,
                kind: hz.kind as SurfaceHazard['kind'],
                life: hz.life,
                maxLife: Math.max(1.6, hz.life),
                team: hz.team,
                tickTimer: 0,
              });
            }
          }
          // Prune detonated/expired Host hazards on Client immediately!
          for (let i = this.hazards.length - 1; i >= 0; i--) {
            if (!hostHzIds.has(this.hazards[i].id)) this.hazards.splice(i, 1);
          }
        }
        if (worldPkt.loots) {
          // Sync visible Host loot drops so WebRTC Clients see embers, iron & Sigil Slates on the ground!
          this.loots = worldPkt.loots.map((ld) => ({
            id: ld.id,
            x: ld.x,
            y: ld.y,
            kind: ld.kind as LootDrop['kind'],
            amount: ld.amount,
            label: ld.label,
            life: 40,
          }));
        }
      },
      () => {
        this.syncRemotePlayers();
        if (this.cardMatch && this.cardMatch.mode === 'online_pvp' && !this.cardMatch.finished && this.net.peers.size === 0) {
          this.cardMatch = null;
          this.showToast('Online opponent disconnected — Sigil-Board match ended.');
        }
        if (this.pvp.active && this.pvp.mode === 'local_pvp' && this.players.length < 2 && this.net.peers.size === 0) {
          this.endPvpMatch(true, 'Crucible Rival disconnected — returned to Oakhaven!');
        }
        this.ui.invalidateModal();
      },
      (becameHost) => {
        this.showToast(becameHost ? '★ Host left — you are now the Co-op Host!' : 'Synced as Co-op Client with existing Room Host.');
        this.ui.invalidateModal();
      }
    );

    this.ui = new GameUI(
      document.getElementById('hud-root')!,
      document.getElementById('modal-root')!,
      document.getElementById('story-complete-banner')!,
      {
        startOrContinue: (forceNew) => this.startGame(forceNew),
        closeModal: () => this.openModal(null),
        openModal: (m) => this.openModal(m),
        toggleFullscreen: () => this.toggleFullscreen(),
        exitToRoot: () => {
          this.saveNow(true);
          window.location.href = '/';
        },
        fastTravelTo: (x, y, label) => {
          if (this.story.siegeActive) {
            this.showToast('Cannot fast-travel while Oakhaven is under Dusk-Tide Siege!');
            return;
          }
          // Only reset boss HP if NO remaining online teammate is still fighting that boss!
          const nearBoss = this.findActiveBoss();
          const remoteStillFighting =
            nearBoss && this.players.some((pl) => pl.isRemote && pl.state !== 'downed' && dist(pl.x, pl.y, nearBoss.x, nearBoss.y) < 18);
          if (nearBoss && !remoteStillFighting) {
            nearBoss.hp = nearBoss.maxHp;
            nearBoss.poise = nearBoss.maxPoise;
            nearBoss.aiState = 'idle';
          }
          if (this.pvp.active) this.endPvpMatch();
          let localIdx = 0;
          for (const p of this.players) {
            if (p.isRemote) continue;
            p.x = x + (localIdx % 2 === 0 ? -1 : 1) * Math.floor((localIdx + 1) / 2);
            p.y = y + 3;
            localIdx++;
            if (p.state === 'downed') {
              p.state = 'idle';
              p.hp = Math.max(20, Math.round(p.maxHp * 0.25));
            } else {
              p.state = 'idle';
            }
          }
          this.snapCameraToPlayers();
          this.revealFogAround(x, y);
          this.openModal(null);
          this.showToast(`Fast-traveled to ${label}. (Rest at Hearthfire to restore HP & Flasks)`);
        },
        selectForgePlayer: (slot) => {
          const idx = clamp(slot, 0, this.players.length - 1);
          if (this.players[idx]?.isRemote) {
            this.selectedForgeSlot = 0;
            this.ui.invalidateModal();
            return;
          }
          this.selectedForgeSlot = idx;
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        equipWeapon: (id, slotIdx) => {
          const p = (!this.players[this.selectedForgeSlot]?.isRemote ? this.players[this.selectedForgeSlot] : null) ?? this.players[0];
          if (!this.inventory.unlockedWeapons.includes(id) && !p.loadout.includes(id)) return;
          if (slotIdx === 0 || slotIdx === 1) {
            p.loadout[slotIdx] = id;
            p.weaponIndex = slotIdx;
          } else {
            const curIdx = p.loadout.indexOf(id);
            if (curIdx >= 0) p.weaponIndex = curIdx as 0 | 1;
            else p.loadout[p.weaponIndex] = id;
          }
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        upgradeWeapon: (id) => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven Forge to craft or temper weapons!');
            return;
          }
          const p = (!this.players[this.selectedForgeSlot]?.isRemote ? this.players[this.selectedForgeSlot] : null) ?? this.players[0];
          if (!this.inventory.unlockedWeapons.includes(id)) {
            if (this.inventory.iron < 6 || this.inventory.embers < 25) {
              this.showToast('Need 6 Iron & 25 Embers to forge this weapon!');
              return;
            }
            this.inventory.iron -= 6;
            this.inventory.embers -= 25;
            this.inventory.unlockedWeapons.push(id);
            p.loadout[p.weaponIndex] = id;
            this.audio.playQuestChime();
            this.showToast(`Forged & equipped ${WEAPONS[id].name}!`);
            this.ui.invalidateModal();
            this.saveNow(true);
            return;
          }
          const upg = this.inventory.weaponUpgrades[id] ?? 0;
          const maxTemper = (this.inventory.hearthLevel ?? 1) >= 2 ? 4 : 3;
          if (upg >= maxTemper) {
            this.showToast(upg >= 4 ? `${WEAPONS[id].name} is already +4 Masterwork!` : 'Upgrade Oakhaven Hearthfire to Tier 2 to unlock +4 Masterwork!');
            return;
          }
          const costIron = 4 + upg * 4;
          const costEmb = 15 + upg * 12;
          if (this.inventory.iron < costIron || this.inventory.embers < costEmb) {
            this.showToast('Not enough Iron or Embers!');
            return;
          }
          this.inventory.iron -= costIron;
          this.inventory.embers -= costEmb;
          this.inventory.weaponUpgrades[id] = upg + 1;
          this.audio.playParry();
          this.showToast(`${WEAPONS[id].name} tempered to +${upg + 1}${upg + 1 >= 4 ? ' ★ MASTERWORK!' : '!'}`);
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        toggleRune: (id) => {
          const p = (!this.players[this.selectedForgeSlot]?.isRemote ? this.players[this.selectedForgeSlot] : null) ?? this.players[0];
          const idx = p.runes.indexOf(id);
          if (idx >= 0) p.runes.splice(idx, 1);
          else if (p.runes.length < 3) p.runes.push(id);
          else {
            p.runes.shift();
            p.runes.push(id);
          }
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        unlockRune: (id) => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven Forge to unlock new Skill Runes!');
            return;
          }
          if (this.inventory.unlockedRunes.includes(id)) return;
          const p = (!this.players[this.selectedForgeSlot]?.isRemote ? this.players[this.selectedForgeSlot] : null) ?? this.players[0];
          if (this.inventory.embers < 30) {
            this.showToast('Need 30 Embers to forge this Skill Rune.');
            return;
          }
          this.inventory.embers -= 30;
          this.inventory.unlockedRunes.push(id);
          if (p.runes.length < 3 && !p.runes.includes(id)) p.runes.push(id);
          this.audio.playQuestChime();
          this.showToast(`Forged Rune: ${RUNES[id].name}!`);
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        forgeOrEquipCharm: (id) => {
          const p = (!this.players[this.selectedForgeSlot]?.isRemote ? this.players[this.selectedForgeSlot] : null) ?? this.players[0];
          const def = CHARMS[id];
          const newlyForged = !this.inventory.unlockedCharms.includes(id);
          if (newlyForged) {
            if (!this.isNearOakhaven()) {
              this.showToast('Return to Oakhaven Forge to craft new Charms!');
              return;
            }
            if (this.inventory.iron < def.costIron || this.inventory.embers < def.costEmbers) {
              this.showToast(`Need ${def.costIron} Iron & ${def.costEmbers} Embers!`);
              return;
            }
            this.inventory.iron -= def.costIron;
            this.inventory.embers -= def.costEmbers;
            this.inventory.unlockedCharms.push(id);
          }
          p.charm = id;
          this.recomputePlayerDerivedStats(p, false);
          if (newlyForged && this.isNearOakhaven()) {
            p.hp = Math.min(p.maxHp, p.hp + 30);
            p.potions = p.maxPotions;
          }
          this.audio.playQuestChime();
          this.showToast(`${p.name} equipped ${def.name}!`);
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        equipRelic: (id) => {
          const p = (!this.players[this.selectedForgeSlot]?.isRemote ? this.players[this.selectedForgeSlot] : null) ?? this.players[0];
          const owned = this.inventory.unlockedRelics ?? [];
          if (!owned.includes(id)) return;
          p.relic = p.relic === id ? null : id;
          if (p.relic) this.audio.playRelicForge();
          else this.audio.playUiClick();
          this.showToast(p.relic ? `Equipped Boss Relic: ${BOSS_RELICS[id].name}!` : 'Unequipped Boss Relic.');
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        upgradeHearth: () => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven to kindle the Hearthfire!');
            return;
          }
          if (this.net.connected && !this.net.isHost) {
            this.net.broadcastCombat({ type: 'client_homestead', targetId: '', action: 'hearth', damage: 0, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            this.showToast('Requested Host to kindle the Oakhaven Hearthfire!');
            return;
          }
          const cur = Math.max(1, Math.min(3, this.inventory.hearthLevel ?? 1));
          const next = HEARTH_TIERS.find((h) => h.level === cur + 1);
          if (!next) return;
          if (this.inventory.wood < next.wood || this.inventory.iron < next.iron || this.inventory.embers < next.embers) {
            this.showToast(`Need ${next.wood} Wood, ${next.iron} Iron & ${next.embers} Embers for ${next.name}!`);
            return;
          }
          this.inventory.wood -= next.wood;
          this.inventory.iron -= next.iron;
          this.inventory.embers -= next.embers;
          this.inventory.hearthLevel = next.level;
          for (const pl of this.players) {
            this.recomputePlayerDerivedStats(pl, true);
          }
          this.audio.playQuestChime();
          spawnBurstParticles(this.particles, 64, 64, '#ffe27a', 32, 3.8, true);
          this.showToast(`🔥 OAKHAVEN HEARTHFIRE KINDLED TO TIER ${next.level}: ${next.name.toUpperCase()}!`);
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        cookRecipe: (r) => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven Kettle (or Fast Travel via Map) to cook!');
            return;
          }
          const msg = cookHearthRecipe(r, this.inventory, this.players);
          if (!msg) this.showToast('Missing ingredients — harvest Oakhaven crops or forage!');
          else {
            if (this.net.connected && this.net.peers.size > 0) {
              const netAct = r === 'fire_oil' || r === 'frost_oil' || r === 'storm_oil' ? 'oil' : r;
              const netEl = r === 'fire_oil' ? 'fire' : r === 'frost_oil' ? 'frost' : r === 'storm_oil' ? 'lightning' : 'none';
              this.net.broadcastCombat({ type: 'party_buff', targetId: 'all', action: netAct, damage: 0, poise: 0, element: netEl, x: 64, y: 64, angle: 0 });
            }
            this.audio.playPetHappy();
            this.showToast(msg);
          }
          this.ui.invalidateModal();
        },
        plantCrop: (plotId, crop) => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven Farm beds to plant crops!');
            return;
          }
          if (this.net.connected && !this.net.isHost) {
            this.net.broadcastCombat({ type: 'client_homestead', targetId: plotId, action: 'plant', damage: 0, poise: 0, element: crop, x: 64, y: 64, angle: 0 });
            this.showToast(`Sent seed planting request (${CROPS[crop].name}) to Host!`);
            return;
          }
          const pl = this.world.farmPlots.find((f) => f.id === plotId);
          const def = CROPS[crop];
          if (!pl || pl.crop || this.inventory.embers < def.seedCostEmbers) {
            this.showToast('Not enough Embers for seeds!');
            return;
          }
          this.inventory.embers -= def.seedCostEmbers;
          pl.crop = crop;
          pl.growth = 0.05;
          pl.watered = true;
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        waterAllCrops: () => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven Farm beds to water crops!');
            return;
          }
          if (this.net.connected && !this.net.isHost) {
            this.net.broadcastCombat({ type: 'client_homestead', targetId: '', action: 'water', damage: 0, poise: 0, element: 'water', x: 64, y: 64, angle: 0 });
            this.audio.playElement('water');
            this.showToast('Watered Oakhaven farm beds (synced to Host)!');
            return;
          }
          for (const pl of this.world.farmPlots) pl.watered = true;
          this.audio.playElement('water');
          this.showToast('Watered all Oakhaven farm beds!');
          this.ui.invalidateModal();
        },
        harvestAllCrops: () => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven Farm beds to harvest crops!');
            return;
          }
          if (this.net.connected && !this.net.isHost) {
            this.net.broadcastCombat({ type: 'client_homestead', targetId: '', action: 'harvest_all', damage: 0, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            this.showToast('Harvest request synced to Host!');
            return;
          }
          let count = 0;
          for (const pl of this.world.farmPlots) {
            if (harvestPlot(pl, this.inventory)) count++;
          }
          if (count > 0) {
            this.audio.playQuestChime();
            this.showToast(`Harvested ${count} mature crop bed${count === 1 ? '' : 's'}!`);
          } else this.showToast('No crops fully ripe yet!');
          this.ui.invalidateModal();
        },
        harvestSingleCrop: (plotId) => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven Farm beds to harvest crops!');
            return;
          }
          if (this.net.connected && !this.net.isHost) {
            this.net.broadcastCombat({ type: 'client_homestead', targetId: plotId, action: 'harvest_one', damage: 0, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            return;
          }
          const pl = this.world.farmPlots.find((x) => x.id === plotId);
          if (pl && pl.growth >= 1) {
            const msg = harvestPlot(pl, this.inventory);
            if (msg) {
              this.audio.playQuestChime();
              this.showToast(msg);
            }
          }
          this.ui.invalidateModal();
        },
        petAction: (petId, act) => this.handlePetModalAction(petId, act),
        petBattleMove: (move) => {
          if (!this.petBattle) return;
          const pet = this.pets.find((pt) => pt.id === this.petBattle!.petId);
          if (!pet) return;
          const res = executePetBattleMove(this.petBattle, pet, move, this.pets);
          if (res.embersEarned > 0) this.inventory.embers += res.embersEarned;
          if (this.petBattle.finished) {
            if (this.petBattle.won) {
              this.story.petCupsWon = Array.from(new Set([...(this.story.petCupsWon ?? []), this.petBattle.cupTier]));
              for (const pPart of this.pets) {
                if (pPart.id === pet.id || this.petBattle.participatedPetIds?.includes(pPart.id)) pPart.drillsThisLevel = 0;
              }
              this.audio.playQuestChime();
            } else this.audio.playHurt();
            this.saveNow(true);
          } else {
            this.audio.playHit(move === 'element');
          }
          this.ui.invalidateModal();
        },
        nextPetCupBout: () => {
          if (!this.petBattle) return;
          const pet = this.pets.find((pt) => pt.id === this.petBattle!.petId);
          if (!pet) return;
          advancePetCupBout(this.petBattle, pet, this.pets);
          this.audio.playWarHorn();
          this.ui.invalidateModal();
        },
        petBattleSwitch: (nextPetId) => {
          if (!this.petBattle) return;
          const nextPet = this.pets.find((pt) => pt.id === nextPetId && pt.unlocked);
          if (!nextPet) return;
          const res = switchPetBattleFighter(this.petBattle, nextPet, this.pets);
          if (res.embersEarned > 0) this.inventory.embers += res.embersEarned;
          if (this.petBattle.finished) {
            if (this.petBattle.won) {
              this.story.petCupsWon = Array.from(new Set([...(this.story.petCupsWon ?? []), this.petBattle.cupTier]));
              for (const pPart of this.pets) {
                if (pPart.id === nextPet.id || this.petBattle.participatedPetIds?.includes(pPart.id)) pPart.drillsThisLevel = 0;
              }
              this.audio.playQuestChime();
            } else this.audio.playHurt();
            this.saveNow(true);
          } else {
            this.audio.playPetHappy(nextPet.species);
          }
          this.ui.invalidateModal();
        },
        startPetCup: (petId, tier) => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Pip’s Pen in Oakhaven to enter the Valley Beast Cup!');
            return;
          }
          const pet = this.pets.find((pt) => pt.id === petId && pt.unlocked);
          if (!pet) return;
          this.petBattle = createPetBattle(pet, tier);
          this.audio.playWarHorn();
          this.ui.invalidateModal();
        },
        closePetBattle: () => {
          this.petBattle = null;
          this.ui.invalidateModal();
        },
        selectDefenseNode: (nodeId) => {
          this.selectedDefenseNodeId = nodeId;
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        buildDefense: (nodeId, kind) => this.handleBuildDefense(nodeId, kind),
        upgradeDefense: (nodeId) => this.handleUpgradeDefense(nodeId),
        demolishDefense: (nodeId) => this.handleDemolishDefense(nodeId),
        repairAllDefenses: () => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven to repair fortifications!');
            return;
          }
          const needsRepair =
            this.hearthHp < this.hearthMaxHp ||
            this.world.defenseNodes.some((dn) => dn.kind && dn.hp < dn.maxHp);
          if (!needsRepair) {
            this.showToast('Oakhaven Hearthfire & all defense posts are already at full HP!');
            return;
          }
          if (this.net.connected && !this.net.isHost) {
            this.net.broadcastCombat({ type: 'client_homestead', targetId: '', action: 'repair', damage: 0, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            this.showToast('Requested Host to repair Oakhaven defenses!');
            return;
          }
          if (this.inventory.wood < 10) {
            this.showToast('Need 10 Wood to repair defenses & Hearth.');
            return;
          }
          this.inventory.wood -= 10;
          this.hearthHp = this.hearthMaxHp;
          for (const dn of this.world.defenseNodes) {
            if (dn.kind) dn.hp = dn.maxHp;
          }
          this.audio.playParry();
          this.showToast('All Oakhaven defenses & Hearthfire repaired!');
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        reinforceBarricades: () => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Oakhaven to reinforce barricades!');
            return;
          }
          const unfortified = this.world.defenseNodes.filter((n) => n.kind === 'barricade' && !n.fortified);
          if (unfortified.length === 0) {
            this.showToast('All built Spike Barricades are already Iron-Wheat fortified (or build one first)!');
            return;
          }
          if (this.net.connected && !this.net.isHost) {
            this.net.broadcastCombat({ type: 'client_homestead', targetId: '', action: 'reinforce', damage: 0, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            this.showToast('Requested Host to reinforce Oakhaven barricades!');
            return;
          }
          if (this.inventory.ironwheat < 1) {
            this.showToast('Need 1 Iron-Wheat to fortify barricades! Plant Iron-Wheat in Oakhaven Farm.');
            return;
          }
          this.inventory.ironwheat -= 1;
          for (const b of unfortified) {
            b.fortified = true;
            b.maxHp = Math.round(b.maxHp * 1.6);
            b.hp = b.maxHp;
          }
          this.audio.playParry();
          this.showToast(`Fortified ${unfortified.length} Spike Barricade(s) (+60% Max HP cap)!`);
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        startSiege: (endless) => this.launchSiege(endless),
        startCardMatch: (mode, diff, challengerName, isSuddenDeath) => {
          if (!this.isNearOakhaven()) {
            this.showToast('Return to Old Orin’s table in Oakhaven to play Sigil-Board!');
            return;
          }
          const name =
            challengerName ??
            (mode === 'online_pvp' ? 'Online Friend' : mode === 'local2p' ? 'Player 2' : diff === 1 ? 'Pip (Hearth-Kin)' : diff === 2 ? 'Smith Bram (Iron)' : 'Vesper Echo (Master)');
          this.cardMatch = createCardMatch(this.inventory.collectedCards, mode, diff, name, this.cardDeck, Boolean(isSuddenDeath));
          if (mode === 'online_pvp') {
            this.cardMatch.localSide = 0;
            this.cardMatch.awaitingDeckSync = true;
            this.cardMatch.lastComboText = 'Syncing online friend’s crafted deck...';
            const payload = JSON.stringify({
              els: this.cardMatch.board.map((c) => c.element),
              h0: this.cardMatch.hands[0].map((c) => c.id),
              h1: this.cardMatch.hands[1].map((c) => c.id),
              name: this.net.isHost ? 'Host Warden' : `Warden-${this.net.localPeerId.slice(0, 4)}`,
            });
            this.net.broadcastCombat({ type: 'card_invite', targetId: '', action: payload, damage: 0, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            // Graceful 1.6s timeout fallback in case peer is on a slower relay
            const matchRef = this.cardMatch;
            window.setTimeout(() => {
              if (this.cardMatch === matchRef && matchRef.awaitingDeckSync) {
                matchRef.awaitingDeckSync = false;
                matchRef.lastComboText = 'Online 1v1 — your turn (Blue)!';
                this.ui.invalidateModal();
              }
            }, 1600);
          }
          this.audio.setMood('cards');
          this.audio.playCardFlip();
          this.ui.invalidateModal();
        },
        toggleDeckCard: (cardId) => {
          const i = this.cardDeck.indexOf(cardId);
          if (i >= 0 && this.cardDeck.length > 1) this.cardDeck.splice(i, 1);
          else if (i < 0) {
            if (this.cardDeck.length >= 5) this.cardDeck.shift();
            this.cardDeck.push(cardId);
          }
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        selectCardHand: (idx) => {
          if (!this.cardMatch) return;
          this.cardMatch.selectedHandIdx = idx;
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        playCardCell: (cellIdx) => this.handleCardPlacement(cellIdx),
        claimCardPrize: (cardId) => {
          if (!this.cardMatch || !this.cardMatch.finished || this.cardMatch.winner !== 0 || this.cardMatch.prizeClaimed) return;
          this.cardMatch.prizeClaimed = true;
          this.cardMatch.rewardCardId = cardId;
          this.inventory.collectedCards.push(cardId);
          this.audio.playQuestChime();
          this.showToast(`Claimed Prize Slate: ${getCardById(cardId).name}!`);
          this.saveNow(true);
          this.ui.invalidateModal();
        },
        closeCardMatch: () => {
          this.cardMatch = null;
          this.ui.invalidateModal();
        },
        distillCard: (cardId) => {
          const i = this.inventory.collectedCards.indexOf(cardId);
          if (i >= 0 && this.inventory.collectedCards.filter((c) => c === cardId).length > 1) {
            this.inventory.collectedCards.splice(i, 1);
            const card = getCardById(cardId);
            this.inventory.embers += card.distillEmbers;
            this.audio.playQuestChime();
            this.showToast(`Distilled ${card.name} into +${card.distillEmbers} Embers!`);
            this.ui.invalidateModal();
          }
        },
        startPvp: (mode, champId) => this.startPvpMatch(mode, champId),
        setPvpModifier: (mod) => {
          this.pvp.modifier = mod;
          this.audio.playUiClick();
          this.ui.invalidateModal();
        },
        startBossRush: () => this.startBossRushTrial(),
        rematchPvp: () => {
          if (this.pvp.mode === 'boss_rush') this.startBossRushTrial();
          else this.startPvpMatch(this.pvp.mode === 'ai_duel' ? 'ai_duel' : 'local_pvp', this.pvp.championId);
        },
        stopPvp: () => this.endPvpMatch(),
        addLocalPlayer: () => this.addLocalCoopPlayer(),
        removeLastLocalPlayer: () => {
          for (let i = this.players.length - 1; i >= 1; i--) {
            if (!this.players[i].isRemote) {
              this.players.splice(i, 1);
              this.selectedForgeSlot = Math.min(this.selectedForgeSlot, this.players.length - 1);
              this.ui.invalidateModal();
              break;
            }
          }
        },
        toggleP2AiCompanion: () => {
          const p2 = this.players.find((pl, idx) => idx > 0 && !pl.isRemote);
          if (!p2) return;
          p2.aiControlled = !p2.aiControlled;
          this.audio.playUiClick();
          this.showToast(p2.aiControlled ? `${p2.name} AI Companion ON (fights & combos beside you!)` : `${p2.name} returned to Human control.`);
          this.ui.invalidateModal();
        },
        hostWebRTC: (code) => this.net.connect(code || generateRoomCode(), true),
        joinWebRTC: (code) => this.net.connect(code, false),
        leaveWebRTC: () => this.net.disconnect(),
        launchRift: () => this.launchAshenRift(),
        pickRiftBoon: (boonId) => {
          const curRank = this.activeRiftBoons.filter((b) => b === boonId).length;
          if (curRank < 3) this.activeRiftBoons.push(boonId);
          const nextRank = Math.min(3, curRank + 1);
          if (boonId === 'boon_iron_heart' || boonId === 'boon_hearth_flask') {
            for (const pl of this.players) this.recomputePlayerDerivedStats(pl, true);
          } else if (boonId === 'boon_ember_surge') {
            for (const pl of this.players) pl.energy = 100;
          } else if (boonId === 'boon_frost_oil') {
            for (const pl of this.players) {
              pl.bladeOil = 'frost';
              pl.bladeOilTimer = 240 + (nextRank - 1) * 90;
            }
          } else if (boonId === 'boon_fire_oil') {
            for (const pl of this.players) {
              pl.bladeOil = 'fire';
              pl.bladeOilTimer = 240 + (nextRank - 1) * 90;
            }
          }
          this.pendingRiftDraft = null;
          this.claimedRiftDraftDepth = this.story.riftDepth;
          this.audio.playQuestChime();
          const rn = nextRank === 3 ? 'Rank III (MAX)' : nextRank === 2 ? 'Rank II' : 'Rank I';
          this.showToast(`Rift Ember Boon claimed (${rn})! Unseal the next Depth whenever ready.`);
          this.ui.invalidateModal();
          this.saveNow(true);
        },
        chooseEnding: (choice) => this.completeChapterOne(choice),
        updateSetting: (k, v) => {
          this.settings[k] = v;
          saveSettings(this.settings);
          this.audio.updateSettings(this.settings);
          this.input.setP2KeyboardSplit(this.settings.p2KeyboardSplit);
          document.body.classList.toggle('colorblind-mode', Boolean(this.settings.colorblindMode));
          if (k === 'pixelScaleMode') this.renderer.resize(this.settings.pixelScaleMode);
          if (k !== 'masterVolume' && k !== 'sfxVolume' && k !== 'musicVolume' && k !== 'screenShake') {
            this.ui.invalidateModal();
          }
        },
        manualSave: () => {
          this.saveNow(false);
          this.ui.invalidateModal();
        },
        resetSave: () => {
          clearKindlefellSave();
          window.location.reload();
        },
        onFocusTick: () => this.audio.playUiTick(),
      },
      this.input,
      this.atlas
    );

    // Apply startup colorblind mode & instant 1-click WebRTC invite links (?room=HEARTH-123) on boot!
    document.body.classList.toggle('colorblind-mode', Boolean(this.settings.colorblindMode));
    try {
      const urlRoom = new URLSearchParams(window.location.search).get('room');
      if (urlRoom && urlRoom.trim().length >= 3) {
        this.net.connect(urlRoom.trim(), false);
        this.showToast(`Joining WebRTC Co-op Room ${urlRoom.trim().toUpperCase()}...`);
      }
    } catch {
      // Ignore invalid URL query
    }

    window.addEventListener('resize', () => this.renderer.resize(this.settings.pixelScaleMode));
    this.registerAgentBridge();
  }

  private createInitialInventory(): InventoryState {
    return {
      embers: 45,
      wood: 28,
      iron: 16,
      herbs: 6,
      sunberry: 4,
      frostmint: 2,
      emberroot: 2,
      ironwheat: 2,
      oils: 2,
      unlockedWeapons: ['ashblade', 'stormsling'],
      unlockedRunes: ['cinder_step', 'frost_aegis'],
      unlockedCharms: [],
      unlockedRelics: [],
      weaponUpgrades: { ashblade: 0, emberknives: 0, halberd: 0, stormsling: 0 },
      collectedCards: ['c_fox', 'c_toad', 'c_stag', 'c_hound', 'c_vanguard', 'c_fox'],
      hearthLevel: 1,
      discoveries: [],
    };
  }

  async init(): Promise<void> {
    await this.atlas.load();
    this.registerServiceWorker();
    this.lastFrameMs = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    }
  }

  private resetSessionState(): void {
    resetBossIntroState();
    this.world = generateWorld();
    this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
    this.inventory = this.createInitialInventory();
    this.story = createInitialStory();
    this.pets = createInitialPets();
    this.players = [createPlayer(0, 'Warden P1', 64, 66.4)];
    this.cardDeck = ['c_fox', 'c_toad', 'c_stag', 'c_hound', 'c_vanguard'];
    this.cardMatch = null;
    this.petBattle = null;
    this.projectiles = [];
    this.hazards = [];
    this.particles = [];
    this.slashes = [];
    this.lightningArcs = [];
    this.texts = [];
    this.loots = [];
    this.decals = [];
    this.activeRiftBoons = [];
    this.activeRiftMutators = [];
    this.pendingRiftDraft = null;
    this.claimedRiftDraftDepth = -1;
    this.savedExtraPlayers = [];
    this.killedEnemyIds = [];
    this.removedPropIds = [];
    this.activatedPropIds.clear();
    this.seedInitialExploredChunks();
    this.wayshrineCooldowns.clear();
    this.npcSiegeCooldowns.clear();
    this.petPettingCooldowns.clear();
    this.hearthHp = this.hearthMaxHp;
    this.dayPhase = 0.28;
    this.pvp.active = false;
    this.pvp.countdown = 0;
    this.pvp.scores = [0, 0, 0, 0];
    this.bossBarkText = '';
    this.bossBarkTimer = 0;
    this.selectedForgeSlot = 0;
    this.selectedDefenseNodeId = 'def_node_2';
    this.humanIdleTimers = [0, 0, 0, 0];
    this.aiPartnerPaths.clear();
    this.snapCameraToPlayers();
  }

  startGame(forceNew = false): void {
    this.audio.unlock();
    if (forceNew) {
      this.resetSessionState();
    } else if (this.hasSave) {
      const saved = loadGamePayload<SaveFileV1>();
      if (saved && saved.version === 1) this.applySave(saved);
    }
    this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
    this.saveNow(true);
    this.openModal(null);
    if (this.story.storyCompleted) {
      this.showToast('Endgame — Delve the Ashen Rifts, fortify Oakhaven, or challenge the Crucible!');
    } else if (this.story.vesperDefeated) {
      this.showToast('The Cracked Furnace-Heart awaits your choice in the Sunken Kiln.');
    } else {
      this.showToast('Oakhaven — Follow the horizon smoke or talk to Bram & Mira.');
    }
  }

  private applySave(s: SaveFileV1): void {
    try {
      if (!s || typeof s !== 'object' || !s.player || typeof s.player !== 'object') {
        this.resetSessionState();
        return;
      }
      const baseInv = this.createInitialInventory();
      const rawInv = s.inventory && typeof s.inventory === 'object' ? (s.inventory as Partial<InventoryState>) : {};
      const finiteNum = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : fb);
      const rawUpgrades = (rawInv.weaponUpgrades && typeof rawInv.weaponUpgrades === 'object' ? rawInv.weaponUpgrades : {}) as Partial<Record<WeaponId, number>>;
      this.inventory = {
        ...baseInv,
        embers: finiteNum(rawInv.embers, baseInv.embers),
        wood: finiteNum(rawInv.wood, baseInv.wood),
        iron: finiteNum(rawInv.iron, baseInv.iron),
        herbs: finiteNum(rawInv.herbs, baseInv.herbs),
        sunberry: finiteNum(rawInv.sunberry, baseInv.sunberry),
        frostmint: finiteNum(rawInv.frostmint, baseInv.frostmint),
        emberroot: finiteNum(rawInv.emberroot, baseInv.emberroot),
        ironwheat: finiteNum(rawInv.ironwheat, baseInv.ironwheat),
        oils: finiteNum(rawInv.oils, baseInv.oils),
        hearthLevel: clamp(Math.round(finiteNum(rawInv.hearthLevel, 1)), 1, 3),
        unlockedWeapons: Array.isArray(rawInv.unlockedWeapons)
          ? rawInv.unlockedWeapons.filter((w): w is WeaponId => Boolean(WEAPONS[w as WeaponId]))
          : baseInv.unlockedWeapons,
        unlockedRunes: Array.isArray(rawInv.unlockedRunes)
          ? rawInv.unlockedRunes.filter((r): r is RuneId => Boolean(RUNES[r as RuneId]))
          : baseInv.unlockedRunes,
        unlockedCharms: Array.isArray(rawInv.unlockedCharms)
          ? rawInv.unlockedCharms.filter((c): c is CharmId => Boolean(CHARMS[c as CharmId]))
          : baseInv.unlockedCharms,
        unlockedRelics: Array.isArray(rawInv.unlockedRelics)
          ? rawInv.unlockedRelics.filter((r): r is RelicId => Boolean(BOSS_RELICS[r as RelicId]))
          : baseInv.unlockedRelics,
        collectedCards: Array.isArray(rawInv.collectedCards)
          ? rawInv.collectedCards.filter((c): c is string => typeof c === 'string')
          : baseInv.collectedCards,
        discoveries: Array.isArray(rawInv.discoveries)
          ? rawInv.discoveries.filter((d): d is string => typeof d === 'string')
          : baseInv.discoveries,
        reactionsDiscovered: Array.isArray(rawInv.reactionsDiscovered)
          ? rawInv.reactionsDiscovered.filter((r): r is string => typeof r === 'string')
          : [],
        bestiaryKills:
          rawInv.bestiaryKills && typeof rawInv.bestiaryKills === 'object'
            ? Object.fromEntries(
                Object.entries(rawInv.bestiaryKills)
                  .filter(([k]) => typeof k === 'string' && k.length > 0)
                  .map(([k, v]) => [k, Math.max(0, Math.round(finiteNum(v, 0)))])
              )
            : {},
        weaponUpgrades: {
          ashblade: clamp(Math.round(finiteNum(rawUpgrades.ashblade, 0)), 0, 4),
          emberknives: clamp(Math.round(finiteNum(rawUpgrades.emberknives, 0)), 0, 4),
          halberd: clamp(Math.round(finiteNum(rawUpgrades.halberd, 0)), 0, 4),
          stormsling: clamp(Math.round(finiteNum(rawUpgrades.stormsling, 0)), 0, 4),
        },
      };
      if (this.inventory.unlockedWeapons.length === 0) this.inventory.unlockedWeapons = [...baseInv.unlockedWeapons];
      this.story = { ...createInitialStory(), ...(s.story && typeof s.story === 'object' ? s.story : {}), siegeActive: false, siegeWave: 0 };
      if (Array.isArray(s.cardDeck) && s.cardDeck.length > 0) this.cardDeck = s.cardDeck.filter((c): c is string => typeof c === 'string');
      this.activeRiftBoons = Array.isArray(s.activeRiftBoons) ? s.activeRiftBoons : [];
      this.activeRiftMutators = Array.isArray(s.activeRiftMutators) ? s.activeRiftMutators : [];
      this.pendingRiftDraft = Array.isArray(s.pendingRiftDraft) ? s.pendingRiftDraft : null;
      this.dayPhase = Number.isFinite(s.dayPhase) ? s.dayPhase : 0.28;

      const p0 = this.players[0];
      p0.x = Number.isFinite(s.player.x) ? clamp(s.player.x, 5, WORLD_SIZE - 5) : 64;
      p0.y = Number.isFinite(s.player.y) ? clamp(s.player.y, 5, WORLD_SIZE - 5) : 66.4;
      p0.charm = s.player.charm && CHARMS[s.player.charm] ? s.player.charm : null;
      p0.relic = s.player.relic && BOSS_RELICS[s.player.relic] ? s.player.relic : null;
      // Canonical derived stats (Charm + Hearthfire Tier + Rift Boons) BEFORE clamping saved HP & Potions!
      this.recomputePlayerDerivedStats(p0, false);
      p0.hp = Number.isFinite(s.player.hp) ? clamp(s.player.hp, 20, p0.maxHp) : p0.maxHp;
      // Preserve brewed Hearth Overfill Tonic (+1 above maxPotions) across save/reload!
      p0.potions = Number.isFinite(s.player.potions) ? clamp(s.player.potions, 0, p0.maxPotions + 1) : p0.maxPotions;
      if (Array.isArray(s.player.loadout) && s.player.loadout.length === 2 && WEAPONS[s.player.loadout[0]] && WEAPONS[s.player.loadout[1]]) {
        p0.loadout = s.player.loadout;
      } else {
        p0.loadout = ['ashblade', 'stormsling'];
      }
      p0.runes = Array.isArray(s.player.runes)
        ? s.player.runes.filter((r): r is RuneId => Boolean(RUNES[r as RuneId])).slice(0, 3)
        : [];
      p0.kills = Number.isFinite(s.player.kills) ? Math.max(0, s.player.kills) : 0;
      this.savedExtraPlayers = Array.isArray(s.extraPlayers) ? s.extraPlayers : [];

      if (Array.isArray(s.pets)) {
        for (const sp of s.pets) {
          if (!sp || !sp.id) continue;
          const pet = this.pets.find((x) => x.id === sp.id);
          if (pet) Object.assign(pet, sp);
        }
      }
      if (Array.isArray(s.farmPlots)) {
        for (const fp of s.farmPlots) {
          if (!fp || !fp.id) continue;
          const plot = this.world.farmPlots.find((x) => x.id === fp.id);
          if (plot) Object.assign(plot, fp);
        }
      }
      if (Array.isArray(s.defenses)) {
        for (const df of s.defenses) {
          if (!df || !df.id) continue;
          const node = this.world.defenseNodes.find((x) => x.id === df.id);
          if (node) {
            node.kind = df.kind && DEFENSES[df.kind] ? df.kind : null;
            node.level = Number.isFinite(df.level) ? Math.max(1, df.level) : 1;
            node.fortified = Boolean(df.fortified);
            if (node.kind) {
              const baseMax = Math.round(DEFENSES[node.kind].maxHp * (1 + (node.level - 1) * 0.45));
              node.maxHp = node.fortified ? Math.round(baseMax * 1.6) : baseMax;
            }
            node.hp = Number.isFinite(df.hp) ? Math.min(df.hp, node.maxHp || df.hp) : node.maxHp;
          }
        }
      }
      this.activatedPropIds.clear();
      if (Array.isArray(s.activatedProps)) {
        for (const tag of s.activatedProps) {
          this.activatedPropIds.add(tag);
          const idx = this.world.props.findIndex((x) => x.tag === tag || x.id === tag);
          if (idx >= 0) {
            const pr = this.world.props[idx];
            pr.activated = true;
            if (pr.kind === 'brazier_off') pr.kind = 'brazier_on';
            // Permanently remove already-opened chests, freed pet cages & shattered secret walls on reload (ZERO infinite respawn exploit!)
            if (
              pr.interactable === 'chest' ||
              pr.interactable === 'rescue_owl' ||
              pr.interactable === 'rescue_pup' ||
              pr.tag?.startsWith('secret_wall')
            ) {
              this.world.props.splice(idx, 1);
            }
          }
        }
      }
      if (this.story.millPurified) this.purifyMillWaterTiles();
      this.world.enemies = this.world.enemies.filter((e) => {
        if (e.kind === 'boss_matriarch' && this.story.millPurified) return false;
        if (e.kind === 'boss_vaelen' && this.story.thornwatchReclaimed) return false;
        if (e.kind === 'boss_revenant' && this.story.barrowUnlocked) return false;
        if (e.kind === 'boss_vesper' && this.story.vesperDefeated) return false;
        return true;
      });
      this.snapCameraToPlayers();
      this.exploredChunks.clear();
      if (Array.isArray(s.exploredChunks) && s.exploredChunks.length > 0) {
        for (const c of s.exploredChunks) this.exploredChunks.add(c);
      } else {
        this.seedInitialExploredChunks();
      }
      this.revealFogAround(p0.x, p0.y);
    } catch {
      this.resetSessionState();
    }
  }

  private seedInitialExploredChunks(): void {
    this.exploredChunks.clear();
    // Oakhaven valley heart & crossroads start charted on your parchment map
    this.revealFogAround(64, 64, 2);
  }

  private revealFogAround(wx: number, wy: number, radiusChunks = 1): void {
    const cx0 = clamp(Math.floor(wx) >> 3, 0, 15);
    const cy0 = clamp(Math.floor(wy) >> 3, 0, 15);
    for (let dy = -radiusChunks; dy <= radiusChunks; dy++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const cx = cx0 + dx;
        const cy = cy0 + dy;
        if (cx >= 0 && cx < 16 && cy >= 0 && cy < 16) {
          this.exploredChunks.add(cy * 16 + cx);
        }
      }
    }
  }

  saveNow(silent = false): void {
    const p0 = this.players[0];
    const payload: SaveFileV1 = {
      version: 1,
      player: {
        x: Math.round(p0.x * 10) / 10,
        y: Math.round(p0.y * 10) / 10,
        hp: Math.round(p0.hp),
        potions: p0.potions,
        loadout: p0.loadout,
        runes: p0.runes,
        charm: p0.charm,
        relic: p0.relic ?? null,
        kills: p0.kills,
      },
      extraPlayers: this.players.slice(1).filter((p) => !p.isRemote).map((p) => ({
        slot: p.slot,
        loadout: p.loadout,
        runes: p.runes,
        charm: p.charm,
        relic: p.relic ?? null,
      })),
      inventory: this.inventory,
      // Never persist transient siegeActive/siegeWave (blocks Siege reload instant-victory exploit!)
      story: { ...this.story, siegeActive: false, siegeWave: 0 },
      cardDeck: this.cardDeck,
      pets: this.pets.map((pt) => ({
        id: pt.id,
        unlocked: pt.unlocked,
        active: pt.active,
        stationedAtBase: pt.stationedAtBase,
        evolved: pt.evolved,
        level: pt.level,
        xp: pt.xp,
        affection: pt.affection,
        power: pt.power,
        agility: pt.agility,
        focus: pt.focus,
        drillsThisLevel: pt.drillsThisLevel ?? 0,
      })),
      farmPlots: this.world.farmPlots.map((f) => ({
        id: f.id,
        crop: f.crop,
        growth: Math.round(f.growth * 100) / 100,
        watered: f.watered,
      })),
      defenses: this.world.defenseNodes.map((d) => ({
        id: d.id,
        kind: d.kind,
        hp: Math.round(d.hp),
        level: d.level,
        fortified: Boolean(d.fortified),
      })),
      activatedProps: Array.from(
        new Set([
          ...this.activatedPropIds,
          ...this.world.props.filter((pr) => pr.activated).map((pr) => pr.tag ?? pr.id),
        ])
      ),
      activeRiftBoons: this.activeRiftBoons,
      activeRiftMutators: this.activeRiftMutators,
      pendingRiftDraft: this.pendingRiftDraft,
      exploredChunks: Array.from(this.exploredChunks),
      dayPhase: Math.round(this.dayPhase * 1000) / 1000,
    };
    const res = saveGamePayload(payload);
    if (res.ok) {
      this.hasSave = true;
      if (!silent) this.showToast(`Saved (${(res.bytes / 1024).toFixed(1)} kB)`);
    }
  }

  openModal(m: ModalKind): void {
    // Lock non-pause modals during active Crucible PvP duels!
    if (this.pvp.active && m !== null && m !== 'pause' && m !== 'pvp' && m !== 'title') return;
    if (this.modal === 'pets' && m !== 'pets' && this.petBattle?.finished) {
      this.petBattle = null;
    }
    if (this.modal === 'cards' && m !== 'cards' && this.cardMatch?.finished && this.cardMatch.prizeClaimed) {
      this.cardMatch = null;
    }
    if (m === 'forge' && (!this.players[this.selectedForgeSlot] || this.players[this.selectedForgeSlot]?.isRemote)) {
      this.selectedForgeSlot = 0;
    }
    this.modal = m;
    this.input.uiEvents.length = 0;
    // Flush combat action buffers whenever closing a modal so Gamepad A/B NEVER bleed a dash or re-open NPC dialog!
    if (m === null) {
      for (const inp of this.input.players) {
        inp.attackBuffer = 0;
        inp.heavyBuffer = 0;
        inp.dashBuffer = 0;
        inp.parryBuffer = 0;
        inp.interactBuffer = 0;
      }
    }
    this.audio.playUiClick();
    this.ui.invalidateModal();
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 3.2;
  }

  private showBossBark(line: string): void {
    this.bossBarkText = line;
    this.bossBarkTimer = 4.5;
  }

  private snapCameraToPlayers(): void {
    if (this.players.length === 0) return;
    let ax = 0;
    let ay = 0;
    for (const p of this.players) {
      ax += p.x;
      ay += p.y;
    }
    this.cameraX = ax / this.players.length;
    this.cameraY = ay / this.players.length;
  }

  private recomputePlayerDerivedStats(pl: PlayerEntity, refillToCap = false): void {
    const hl = Math.max(1, Math.min(3, this.inventory.hearthLevel ?? 1));
    const ironHeartRank = !this.pvp.active ? Math.min(3, this.activeRiftBoons.filter((b) => b === 'boon_iron_heart').length) : 0;
    const extraFlaskRank = !this.pvp.active ? Math.min(3, this.activeRiftBoons.filter((b) => b === 'boon_hearth_flask').length) : 0;
    const hasGoldenHearth = !this.pvp.active && this.story.endingChoice === 'rekindle';
    const hasAncientInsight = !this.pvp.active && this.story.cluesFound.length >= 6;
    pl.maxHp =
      (pl.charm === 'charm_oak' ? 165 : 120) +
      (hl >= 3 ? 20 : 0) +
      ironHeartRank * 30 +
      (hasGoldenHearth ? 20 : 0) +
      (hasAncientInsight ? 10 : 0);
    pl.maxPotions = (pl.charm === 'charm_oak' ? 4 : 3) + (hl - 1) + extraFlaskRank + (hasGoldenHearth ? 1 : 0);
    if (refillToCap) {
      pl.hp = pl.maxHp;
      pl.potions = pl.maxPotions;
    } else {
      pl.hp = Math.min(pl.maxHp, pl.hp);
      // Preserve brewed Hearth Overfill Tonic (+1 above maxPotions) across Charm/Relic swaps!
      pl.potions = Math.min(pl.maxPotions + 1, pl.potions);
    }
  }

  addLocalCoopPlayer(): void {
    if (this.players.length >= 4) {
      this.showToast('Max 4 Wardens active!');
      return;
    }
    const p0 = this.players[0];
    const slot = this.players.length;
    const np = createPlayer(slot, `Warden P${slot + 1}`, p0.x + 1.4, p0.y + 0.6, false);
    const savedExtra = this.savedExtraPlayers.find((ep) => ep.slot === slot);
    if (savedExtra) {
      np.loadout = savedExtra.loadout;
      np.runes = savedExtra.runes;
      np.charm = savedExtra.charm;
      np.relic = savedExtra.relic ?? null;
    } else {
      np.loadout = slot === 1 ? ['emberknives', 'stormsling'] : slot === 2 ? ['halberd', 'ashblade'] : ['stormsling', 'ashblade'];
      np.runes = ['frost_aegis'];
    }
    this.recomputePlayerDerivedStats(np, true);
    this.players.push(np);
    if (slot === 1 && this.input.connectedGamepads < 2) {
      this.settings.p2KeyboardSplit = true;
      this.input.setP2KeyboardSplit(true);
    }
    this.audio.playQuestChime();
    this.showToast(`Warden P${slot + 1} dropped in! (${this.players.length} Wardens)`);
    this.ui.invalidateModal();
  }

  private syncRemotePlayers(): void {
    this.players = this.players.filter((p) => !p.isRemote || this.net.peers.has(p.id));
    for (const [peerId, snap] of this.net.peers.entries()) {
      let rp = this.players.find((p) => p.id === peerId);
      if (!rp && this.players.length < 4) {
        rp = createPlayer(this.players.length, snap.name, snap.x, snap.y, true);
        rp.id = peerId;
        this.players.push(rp);
      }
      if (rp) {
        rp.netTargetX = snap.x;
        rp.netTargetY = snap.y;
        if (dist(rp.x, rp.y, snap.x, snap.y) > 5.0) {
          rp.x = snap.x;
          rp.y = snap.y;
        }
        rp.facingX = snap.facingX;
        rp.facingY = snap.facingY;
        rp.hp = snap.hp;
        rp.maxHp = snap.maxHp;
        if (snap.state === 'dash' && rp.dashTrail.length < 4) {
          rp.dashTrail.push({ x: rp.x, y: rp.y, alpha: 0.65 });
        }
        const prevRemoteState = rp.state;
        rp.state = snap.state as PlayerEntity['state'];
        rp.weaponIndex = snap.weaponIndex;
        if (snap.weaponId) rp.loadout[rp.weaponIndex] = snap.weaponId as WeaponId;
        if (snap.bladeOil) rp.bladeOil = snap.bladeOil as ElementType;
        if (snap.chargeRatio !== undefined) rp.chargeRatio = snap.chargeRatio;
        if (snap.reviveProgress !== undefined && rp.state === 'downed') {
          rp.reviveProgress = Math.max(rp.reviveProgress, snap.reviveProgress);
        } else if (rp.state !== 'downed') {
          rp.reviveProgress = 0;
        }
        rp.team = snap.team;
        if (this.net.isHost && this.pvp.active && prevRemoteState !== 'downed' && rp.state === 'downed') {
          const attackerId = this.lastPvpAttackerIds.get(rp.id);
          const opp =
            (attackerId ? this.players.find((pl) => pl.id === attackerId && pl.team !== rp.team) : undefined) ??
            this.players.find((pl) => pl.team !== rp.team && pl.state !== 'downed');
          if (opp) opp.pvpScore++;
          this.lastPvpAttackerIds.delete(rp.id);
          this.handlePlayerDowned(rp);
        }
      }
    }
  }

  private makeCombatContext(): CombatContext {
    const chem: ChemistryContext = {
      tiles: this.world.tiles,
      hazards: this.hazards,
      particles: this.particles,
      lightningArcs: this.lightningArcs,
      texts: this.texts,
      players: this.players,
      enemies: this.world.enemies,
      props: this.world.props,
      audio: this.audio,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      cinderCrown: !this.pvp.active && this.story.endingChoice === 'cinder_crown',
      reactionDamageMult: !this.pvp.active && (this.inventory.reactionsDiscovered?.length ?? 0) >= REACTION_CODEX.length ? 1.12 : 1.0,
      onCameraShake: (a) => (this.shakeMag = Math.max(this.shakeMag, a)),
      onHitstop: (s) => this.clock.triggerHitstop(s),
      onSecretBroken: (x, y, propId) => combat.onSecretBroken?.(x, y, propId),
      onPropRemoved: (propId) => {
        this.removedPropIds.push(propId);
        if (this.removedPropIds.length > 96) this.removedPropIds.shift();
      },
      onReactionDiscovered: (id) => {
        // Grand Elemental Reaction Climax: strictly IN ACTIVE COMBAT (no out-of-combat Ember farming!) + full WebRTC co-op sync!
        const nowT = this.clock.elapsed;
        this.recentReactions = this.recentReactions.filter((r) => nowT - r.t <= 4.5);
        this.recentReactions.push({ id, t: nowT });
        const distinctRecent = new Set(this.recentReactions.map((r) => r.id));
        const p0 = this.players[0];
        const inActiveCombat = this.world.enemies.some((e) => e.hp > 0 && !e.isWildlife && dist(e.x, e.y, p0.x, p0.y) <= 16);
        if (!this.pvp.active && inActiveCombat && this.grandReactionCooldown <= 0 && distinctRecent.size >= 2) {
          this.grandReactionCooldown = 5.5;
          this.recentReactions = [];
          this.inventory.embers += 10;
          for (const pl of this.players) {
            if (pl.state !== 'downed') pl.energy = Math.min(100, pl.energy + 15);
          }
          this.clock.triggerHitstop(0.055);
          this.shakeMag = Math.max(this.shakeMag, 6.0);
          this.slashes.push({ x: p0.x, y: p0.y, angle: 0, arc: Math.PI * 2, radius: 2.8, color: '#ffe27a', life: 0.24, maxLife: 0.24 });
          spawnBurstParticles(this.particles, p0.x, p0.y, '#ffe27a', 18, 3.4, true);
          this.texts.push({ x: p0.x, y: p0.y - 1.15, text: '✦ GRAND REACTION! +10🔥', color: '#ffe27a', life: 1.15, maxLife: 1.15, scale: 1.24 });
          this.audio.playQuestChime();
          if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
            this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 10, poise: 0, element: 'none', x: p0.x, y: p0.y, angle: 0 });
            this.net.broadcastCombat({ type: 'party_buff', targetId: 'all', action: 'grand_reaction', damage: 15, poise: 0, element: 'none', x: p0.x, y: p0.y, angle: 0 });
          }
        }
        if (!this.inventory.reactionsDiscovered) this.inventory.reactionsDiscovered = [];
        if (!this.inventory.reactionsDiscovered.includes(id)) {
          this.inventory.reactionsDiscovered.push(id);
          const meta = REACTION_CODEX.find((r) => r.id === id);
          const count = this.inventory.reactionsDiscovered.length;
          if (count >= REACTION_CODEX.length) {
            this.audio.playQuestChime();
            this.showToast(`★ MASTER CHEMIST UNLOCKED (6/6 Reactions) — +12% Elemental Reaction DMG!`);
          } else if (meta && !this.pvp.active) {
            this.showToast(`📖 Field Codex: ${meta.name} Discovered! (${count}/${REACTION_CODEX.length})`);
          }
        }
      },
      onNetHazard:
        this.net.connected && !this.net.isHost
          ? (x, y, radius, kind, life) => {
              this.net.broadcastCombat({
                type: 'client_hazard',
                targetId: '',
                action: kind,
                damage: Math.round(radius * 10),
                poise: Math.round(life * 10),
                element: kind,
                x,
                y,
                angle: 0,
              });
            }
          : undefined,
      onSpawnDecal: (x, y, kind) => {
        this.decals.push({ x, y, kind, life: 14, maxLife: 14 });
        if (this.decals.length > 24) this.decals.shift();
      },
      damageEnemy: (e, d, po, el, kx, ky, sourceTeam, skipReaction) => {
        const cardElemMult = !this.pvp.active && (sourceTeam === undefined || sourceTeam === 0) && new Set(this.inventory.collectedCards).size >= 12 ? 1.15 : 1.0;
        damageEnemy(
          combat,
          e,
          Math.round(d * cardElemMult),
          po,
          el,
          kx,
          ky,
          sourceTeam === undefined || sourceTeam === 0 ? this.players[0] : null,
          Boolean(skipReaction),
          sourceTeam
        );
      },
      damagePlayer: (p, d, el, unparryable) => damagePlayer(combat, p, d, el, undefined, unparryable),
    };
    const combat: CombatContext = {
      tiles: this.world.tiles,
      props: this.world.props,
      defenseNodes: this.world.defenseNodes,
      farmPlots: this.world.farmPlots,
      navGrid: this.navGrid,
      players: this.players,
      enemies: this.world.enemies,
      pets: this.pets,
      projectiles: this.projectiles,
      hazards: this.hazards,
      particles: this.particles,
      slashes: this.slashes,
      texts: this.texts,
      inventory: this.inventory,
      story: this.story,
      audio: this.audio,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      friendlyFire: this.settings.friendlyFire,
      damageNumbers: this.settings.damageNumbers,
      onCameraShake: (a) => (this.shakeMag = Math.max(this.shakeMag, a)),
      onHitstop: (s) => this.clock.triggerHitstop(s),
      onRumble: (slot, s, w, ms) => this.input.rumble(slot, s, w, ms),
      onEnemyKilled: (e, killer) => this.handleEnemyKilled(e, killer),
      onPlayerDowned: (p) => this.handlePlayerDowned(p),
      onHearthDamaged: (dmg) => this.handleHearthDamaged(dmg),
      onBossBark: (line) => {
        const b = this.findActiveBoss();
        const pan = b ? clamp(((b.x - this.cameraX) - (b.y - this.cameraY)) * 0.085, -0.8, 0.8) : 0;
        this.audio.playBossRoar(pan);
        this.showBossBark(line);
      },
      onSecretBroken: (x, y, propId) => {
        this.activatedPropIds.add(propId);
        this.removedPropIds.push(propId);
        if (!this.inventory.discoveries.includes(propId)) this.inventory.discoveries.push(propId);
        this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
        this.audio.playSecretJingle();
        this.shakeMag = Math.max(this.shakeMag, 7);
        spawnBurstParticles(this.particles, x, y, '#ffe27a', 24, 3.4, true);
        const rarePool = SIGIL_CARDS.filter((c) => c.tier >= 2 && c.tier <= 3);
        const card = rarePool[Math.floor(Math.random() * rarePool.length)] ?? SIGIL_CARDS[6];
        this.inventory.embers += 35;
        this.inventory.iron += 6;
        this.inventory.collectedCards.push(card.id);
        if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 35, poise: 0, element: 'none', x, y, angle: 0 });
          this.net.broadcastCombat({ type: 'resource_grant', action: 'iron', targetId: '', damage: 6, poise: 0, element: 'none', x, y, angle: 0 });
          this.net.broadcastCombat({ type: 'resource_grant', action: 'card', targetId: card.id, damage: 1, poise: 0, element: 'none', x, y, angle: 0 });
        }
        // Tactile physical treasure burst onto the shattered vault rubble!
        this.loots.push(
          { id: `lt_${this.lootSeq++}`, x: x + 0.4, y: y - 0.2, kind: 'ember', amount: 15, label: '+15 Vault Embers', life: 60 },
          { id: `lt_${this.lootSeq++}`, x: x - 0.35, y: y + 0.35, kind: 'iron', amount: 4, label: '+4 Vault Iron', life: 60 }
        );
        this.texts.push({ x, y: y - 0.9, text: '★ SECRET VAULT OPENED!', color: '#ffe27a', life: 1.4, maxLife: 1.4, scale: 1.25 });
        this.showToast(`★ SECRET WALL SHATTERED! +35🔥, +6⛏ & Rare Slate: ${card.name}!`);
        this.saveNow(true);
      },
      onNetSlash: (x, y, angle, color) => {
        if (this.net.connected) {
          this.net.broadcastCombat({ type: 'slash', targetId: '', damage: 0, poise: 0, element: 'none', x, y, angle, color });
        }
      },
      onNetPropHit: (propId, dmg, el, px, py) => {
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({ type: 'client_prop_hit', targetId: propId, damage: dmg, poise: 0, element: el, x: px, y: py, angle: 0 });
        }
      },
      onCrateBroken: (x, y) => {
        this.loots.push(
          { id: `lt_${this.lootSeq++}`, x, y, kind: 'wood', amount: 4, label: '+4 Wood', life: 45 },
          { id: `lt_${this.lootSeq++}`, x: x + 0.3, y, kind: 'ember', amount: 10, label: '+10 Embers', life: 45 }
        );
      },
      onBrazierIgnited: (propId) => {
        const pr = this.world.props.find((x) => x.id === propId);
        if (!pr || pr.activated || pr.interactable !== 'brazier') return;
        pr.activated = true;
        pr.kind = 'brazier_on';
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({ type: 'interact', targetId: pr.id, damage: 0, poise: 0, element: 'fire', x: pr.x, y: pr.y, angle: 0 });
        }
        this.story.barrowBraziersLit++;
        this.audio.playElement('fire');
        spawnBurstParticles(this.particles, pr.x, pr.y, '#ff9c2a', 16, 2.4, true);
        this.showToast(
          this.story.barrowBraziersLit >= 3
            ? 'All 3 Ward Braziers ignited! The Barrow Revenant’s Spectral Veil shatters!'
            : `Barrow Ward Brazier ignited with Fire (${this.story.barrowBraziersLit}/3)!`
        );
        this.checkBarrowUnlocked();
      },
      onPropRemoved: (propId) => {
        this.removedPropIds.push(propId);
        if (this.removedPropIds.length > 96) this.removedPropIds.shift();
      },
      onDefenseDestroyed: () => {
        this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
      },
      onSpawnDecal: (x, y, kind) => {
        this.decals.push({ x, y, kind, life: 14, maxLife: 14 });
        if (this.decals.length > 24) this.decals.shift();
      },
      // Disable open-world roguelite Rift Boons & Mutators during competitive Crucible PvP matches!
      riftBoons: this.pvp.active ? [] : this.activeRiftBoons,
      riftMutators: this.pvp.active ? [] : this.activeRiftMutators,
      isNetClient: this.net.connected && !this.net.isHost,
      pvpModifier: this.pvp.active ? this.pvp.modifier : undefined,
      onNetProjectile: (x, y, vx, vy, dmg, poise, el, color, pierce, breaksGuard, volleyTag) => {
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({
            type: 'client_proj',
            targetId: volleyTag ?? '',
            action: breaksGuard ? 'breaksGuard' : undefined,
            damage: dmg,
            poise,
            element: el,
            x,
            y,
            vx,
            vy,
            pierce,
            color,
            angle: Math.atan2(vy, vx),
          });
        }
      },
      onNetReflect: (projId, x, y, vx, vy, dmg) => {
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({
            type: 'reflect_proj',
            targetId: projId,
            damage: dmg,
            poise: 30,
            element: 'none',
            x,
            y,
            vx,
            vy,
            angle: Math.atan2(vy, vx),
          });
        }
      },
      onNetPartyBuff: (targetId, action, amount, el) => {
        if (this.net.connected && this.net.peers.size > 0) {
          this.net.broadcastCombat({
            type: 'party_buff',
            targetId,
            action,
            damage: amount,
            poise: 0,
            element: el ?? 'none',
            x: this.players[0].x,
            y: this.players[0].y,
            angle: 0,
          });
        }
      },
      onNetHit: (kind, targetId, dmg, poise, el, sourceX, sourceY, sourceId) => {
        if (kind === 'pvp_hit' && targetId && this.net.isHost) {
          this.lastPvpAttackerIds.set(targetId, sourceId ?? this.players[0].id);
        }
        if (this.net.connected) {
          this.net.broadcastCombat({
            type: kind,
            targetId,
            action: sourceId,
            damage: dmg,
            poise,
            element: el,
            x: sourceX ?? this.players[0].x,
            y: sourceY ?? this.players[0].y,
            angle: 0,
          });
        }
      },
      onNetRevive: (targetId) => {
        if (this.net.connected) {
          this.net.broadcastCombat({ type: 'revive', targetId, damage: 0, poise: 0, element: 'none', x: this.players[0].x, y: this.players[0].y, angle: 0 });
        }
      },
      onNetSynergy: (x, y, fromX, fromY, isPet) => {
        if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 8, poise: 0, element: 'none', x, y, angle: 0 });
          this.net.broadcastCombat({ type: 'party_buff', targetId: 'all', action: 'hearthlink', damage: 25, poise: 18, element: isPet ? 'pet' : 'none', x, y, vx: fromX ?? x, vy: fromY ?? y, angle: 0 });
          this.net.broadcastCombat({ type: 'ping', targetId: '', action: isPet ? '★ PET HEARTH-LINK! +8🔥' : '★ HEARTH-LINK! +8🔥', damage: 0, poise: 0, element: 'none', x, y, angle: 0 });
        }
      },
      chem,
    };
    return combat;
  }

  private handleHearthDamaged(dmg: number): void {
    this.hearthHp = Math.max(0, this.hearthHp - dmg);
    this.audio.playHurt();
    this.shakeMag = Math.max(this.shakeMag, 4.5);
    this.texts.push({ x: 64, y: 63, text: `HEARTH -${dmg}!`, color: '#ff6b57', life: 0.9, maxLife: 0.9, scale: 1.15 });
    if (this.hearthHp <= 0 && this.story.siegeActive) {
      this.story.siegeActive = false;
      this.world.enemies = this.world.enemies.filter((e) => !e.isRaider);
      this.hearthHp = this.hearthMaxHp;
      this.showToast('The Hearthfire flickered out! Repair/upgrade defenses and sound the horn again!');
    }
  }

  private loop(nowMs: number): void {
    const rawDt = Math.min((nowMs - this.lastFrameMs) / 1000, 0.05);
    this.lastFrameMs = nowMs;

    // Decouple adaptive music clock from combat hitstop so 88ms parry/explosion freezes NEVER stutter the beat!
    this.audio.tickMusic(rawDt);

    this.renderAlpha = this.clock.step(
      rawDt,
      (dt) => this.simTick(dt),
      () => {
        // Keep polling keyboard & gamepad inputs during hitstop freeze frames so ZERO fast parry/dash presses are ever dropped!
        const p0Screen = this.renderer.worldToScreenCss(this.players[0].x, this.players[0].y, this.cameraX, this.cameraY);
        this.input.poll(0, this.players.length, p0Screen);
      }
    );
    this.renderFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  private simTick(dt: number): void {
    // Snapshot previous tick positions for silky 120Hz/144Hz render interpolation!
    this.prevCameraX = this.cameraX;
    this.prevCameraY = this.cameraY;
    for (const pl of this.players) {
      pl.prevX = pl.x;
      pl.prevY = pl.y;
    }
    for (const en of this.world.enemies) {
      if (en.hp > 0) {
        en.prevX = en.x;
        en.prevY = en.y;
      }
    }
    for (const pt of this.pets) {
      pt.prevX = pt.x;
      pt.prevY = pt.y;
    }

    this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.toastTimer <= 0) this.toastText = '';
    this.grandReactionCooldown = Math.max(0, this.grandReactionCooldown - dt);
    this.coopCheerCooldown = Math.max(0, this.coopCheerCooldown - dt);
    this.bossBarkTimer = Math.max(0, this.bossBarkTimer - dt);
    if (this.bossBarkTimer <= 0) this.bossBarkText = '';
    this.shakeMag = Math.max(0, this.shakeMag - dt * 24);
    for (const [pid, cd] of this.petPettingCooldowns.entries()) {
      if (cd <= dt) this.petPettingCooldowns.delete(pid);
      else this.petPettingCooldowns.set(pid, cd - dt);
    }

    // Cozy Oakhaven ambient life: Pip tosses a tiny floating heart/golden seed near Hearth-Kin at Pip's Pen (59.5, 69.2)!
    this.pipCozyTimer -= dt;
    if (this.pipCozyTimer <= 0) {
      this.pipCozyTimer = 6.2 + Math.random() * 2.8;
      if (!this.story.siegeActive && !this.pvp.active && dist(this.cameraX, this.cameraY, 59.5, 69.2) < 15) {
        const cozyPet = this.pets.find((pt) => pt.unlocked && dist(pt.x, pt.y, 59.5, 69.2) < 11);
        const cx = cozyPet ? cozyPet.x : 59.5;
        const cy = cozyPet ? cozyPet.y : 69.2;
        spawnBurstParticles(this.particles, cx, cy, '#ff94a8', 3, 1.0, true);
        spawnBurstParticles(this.particles, 59.5, 69.2, '#ffe27a', 3, 1.2, true);
      }
    }

    // Refresh environmental Rift Mutator hazards periodically so Storm Squall & Oil Seep stay alive throughout long delves!
    if ((!this.net.connected || this.net.isHost) && this.activeRiftMutators.length > 0 && this.world.enemies.some((e) => e.isRift && e.hp > 0)) {
      this.riftMutatorRefreshTimer -= dt;
      if (this.riftMutatorRefreshTimer <= 0) {
        this.riftMutatorRefreshTimer = 12;
        const chem = this.makeCombatContext().chem;
        const a = Math.random() * Math.PI * 2;
        const rx = 24 + Math.cos(a) * (2.6 + Math.random() * 3.0);
        const ry = 102 + Math.sin(a) * (2.2 + Math.random() * 2.8);
        if (this.activeRiftMutators.includes('mut_storm_squall')) {
          spawnHazard(chem, rx, ry, 2.2, 'water', 22, -1);
        }
        if (this.activeRiftMutators.includes('mut_oil_seep')) {
          spawnHazard(chem, 24 - Math.cos(a) * 3.0, 102 - Math.sin(a) * 2.6, 2.0, 'oil', 22, -1);
        }
      }
    }
    // Bram's organic living forge anvil sparks at exact oakhaven_anvil coords (58.6, 63.4)!
    this.bramSparkTimer -= dt;
    const bramDist = dist(this.cameraX, this.cameraY, 58.6, 63.4);
    if (this.bramSparkTimer <= 0 && bramDist < 16) {
      this.bramSparkTimer = Math.random() < 0.28 ? 0.36 : 2.1 + Math.random() * 2.3;
      spawnBurstParticles(this.particles, 58.6, 63.4, '#ffae3b', 4, 1.4, true);
      if (this.modal === null && bramDist < 10.5) {
        const pan = clamp(((58.6 - this.cameraX) - (63.4 - this.cameraY)) * 0.085, -0.8, 0.8);
        this.audio.playAnvilClink(pan);
      }
    }

    const p0Screen = this.renderer.worldToScreenCss(this.players[0].x, this.players[0].y, this.cameraX, this.cameraY);
    this.input.poll(dt, this.players.length, p0Screen);

    while (this.input.joinRequests.length > 0) {
      this.input.joinRequests.shift();
      if (this.modal !== 'title') this.addLocalCoopPlayer();
    }

    // Consume ALL keyboard & gamepad UI events (100% TV controller navigable!)
    while (this.input.uiEvents.length > 0) {
      const ev = this.input.uiEvents.shift()!;
      if (ev === 'pause') {
        if (this.modal === null) this.openModal('pause');
        else if (this.modal !== 'title') this.openModal(null);
      } else if (ev === 'map' && (this.modal === null || this.modal === 'map')) {
        this.openModal(this.modal === 'map' ? null : 'map');
      } else if (ev === 'inventory' && (this.modal === null || this.modal === 'forge')) {
        this.openModal(this.modal === 'forge' ? null : 'forge');
      } else if (ev === 'ping' && this.modal === null) {
        const p0 = this.players[0];
        const anyBuddyDown = this.players.some((pl) => pl.id !== p0.id && pl.state === 'downed');
        const nearbyBuddy =
          p0.state !== 'downed' && !anyBuddyDown
            ? this.players.find((pl) => pl.id !== p0.id && pl.team === p0.team && pl.state !== 'downed' && dist(p0.x, p0.y, pl.x, pl.y) <= 2.8)
            : undefined;
        if (nearbyBuddy && this.coopCheerCooldown <= 0 && !(this.pvp.active && this.pvp.mode === 'local_pvp')) {
          // Friday-Night Co-op Joy: "★ WARDEN CHEER!" High-Five burst between nearby allies (disabled in competitive Human PvP)!
          this.coopCheerCooldown = 14;
          const mx = (p0.x + nearbyBuddy.x) * 0.5;
          const my = (p0.y + nearbyBuddy.y) * 0.5;
          for (const ally of [p0, nearbyBuddy]) {
            ally.stamina = Math.min(ally.maxStamina, ally.stamina + 25);
            ally.energy = Math.min(100, ally.energy + 10);
            if (ally.hearthBuffTimer < 8) {
              ally.hearthBuffTimer = 8;
              ally.hearthBuffName = 'Warden Cheer';
            }
          }
          this.audio.playQuestChime();
          spawnBurstParticles(this.particles, mx, my, '#ffe27a', 18, 2.8, true);
          this.texts.push({ x: mx, y: my - 1.05, text: '★ WARDEN CHEER!', color: '#ffe27a', life: 1.5, maxLife: 1.5, scale: 1.18 });
          if (this.net.connected) {
            this.net.broadcastCombat({ type: 'party_buff', targetId: 'all', action: 'cheer', damage: 25, poise: 10, element: 'none', x: mx, y: my, angle: 0 });
          }
        } else {
          const pings = ['★ GROUP UP!', '🔥 COMBO OIL / FROST!', '♥ NEED HEAL!'];
          const msg = p0.state === 'downed' ? '♥ REVIVE ME!' : anyBuddyDown ? '♥ ON MY WAY TO REVIVE!' : pings[this.coopPingCycle % pings.length];
          this.coopPingCycle++;
          this.audio.playCoopPing();
          this.texts.push({ x: p0.x, y: p0.y - 1.15, text: msg, color: p0.state === 'downed' ? '#ff645c' : '#ffe27a', life: 1.7, maxLife: 1.7, scale: 1.16 });
          spawnBurstParticles(this.particles, p0.x, p0.y, p0.state === 'downed' ? '#ff645c' : '#ffe27a', 10, 2.2, true);
          if (this.net.connected) {
            this.net.broadcastCombat({ type: 'ping', targetId: '', action: msg, damage: 0, poise: 0, element: 'none', x: p0.x, y: p0.y, angle: 0 });
          }
        }
      } else if (
        this.modal !== null &&
        (ev === 'up' || ev === 'down' || ev === 'left' || ev === 'right' || ev === 'confirm' || ev === 'cancel')
      ) {
        this.ui.handleGamepadNav(ev);
      }
    }

    if (
      this.modal === 'cards' &&
      this.cardMatch &&
      !this.cardMatch.finished &&
      this.cardMatch.mode === 'ai' &&
      this.cardMatch.turn === 1
    ) {
      this.cardAiTimer += dt;
      if (this.cardAiTimer >= 0.55) {
        this.cardAiTimer = 0;
        const move = computeBestAIMove(this.cardMatch);
        if (move) {
          placeSigilCard(this.cardMatch, move.cellIdx, move.handIdx);
          if ((this.cardMatch.lastFlipCount ?? 0) >= 2) this.audio.playCardCombo(this.cardMatch.lastFlipCount!);
          else this.audio.playCardFlip();
          this.checkCardMatchEnd();
          this.ui.invalidateModal();
        }
      }
    }

    if (this.modal === 'title') {
      // Frame Title Screen so Hearthfire, Hero & Pippin shine cleanly ABOVE the KINDLEFELL crest!
      this.cameraX = 63.4 + Math.sin(this.clock.elapsed * 0.28) * 0.55;
      this.cameraY = 72.4 + Math.cos(this.clock.elapsed * 0.22) * 0.35;
      if (Math.random() < 0.22) {
        spawnBurstParticles(this.particles, 64 + (Math.random() - 0.5) * 0.8, 63.8 + (Math.random() - 0.5) * 0.6, '#ffae3b', 1, 1.3, true);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z = Math.max(0, pt.z + pt.vz * dt);
      }
      this.touchUi.syncVisibility(false);
      return;
    }

    // Pause singleplayer/couch world when a modal is open; in live Online WebRTC rooms with connected peers, keep the world ticking!
    const liveOnlineRoom = this.net.connected && this.net.peers.size > 0;
    if (this.modal !== null && !liveOnlineRoom) {
      this.touchUi.syncVisibility(false);
      this.tickNetworkSync(dt);
      return;
    }

    this.touchUi.syncVisibility(this.modal === null);
    if (this.modal === null) this.applyAgentAutoMove();

    this.dayPhase = (this.dayPhase + dt * 0.0042) % 1;
    if (!this.story.storyCompleted) this.story.playSeconds = (this.story.playSeconds ?? 0) + dt;
    // Oakhaven farm plots are watered by Bramble the Moss-Toad, Water/Frost attacks, or manual watering (NOT Mill rain 60 tiles away!)
    updateFarmPlots(this.world.farmPlots, this.world.tiles, this.story.millPurified, dt, false, this.inventory.hearthLevel ?? 1);

    // Crucible PvP 3-2-1 Countdown & Sudden Death Ring!
    if (this.pvp.active) {
      if (this.pvp.countdown > 0) {
        this.pvp.countdown = Math.max(0, this.pvp.countdown - dt);
        if (this.pvp.countdown === 0) {
          this.audio.playWarHorn();
          this.showToast('FIGHT!');
        }
        this.tickNetworkSync(dt);
        return;
      }
      if (this.pvp.mode === 'boss_rush') {
        this.pvp.bossRushTime = (this.pvp.bossRushTime ?? 0) + dt;
      } else {
        this.pvp.suddenDeathTimer += dt;
        if (this.pvp.suddenDeathTimer > 42 && Math.random() < 0.06) {
          const a = Math.random() * Math.PI * 2;
          spawnHazard(
            this.makeCombatContext().chem,
            CRUCIBLE_CENTER.x + Math.cos(a) * 5.2,
            CRUCIBLE_CENTER.y + Math.sin(a) * 5.2,
            1.4,
            'fire',
            4,
            -1
          );
        }
      }
    }

    const ctx = this.makeCombatContext();

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.isRemote) {
        // Allow local players standing beside a downed remote WebRTC teammate to rekindle them reliably!
        if (p.state === 'downed') {
          const p0 = this.players[0];
          if (p0 && p0.state !== 'downed' && p0.team === p.team && dist(p.x, p.y, p0.x, p0.y) < 1.95) {
            p.reviveProgress += dt * 0.65;
            if (Math.random() < 0.25) spawnBurstParticles(this.particles, p.x, p.y, '#ffe27a', 1, 0.8, true);
            if (p.reviveProgress >= 1) {
              p.reviveProgress = 0;
              p.state = 'idle';
              triggerPhoenixRekindle(ctx, p, p0);
              this.net.broadcastCombat({ type: 'revive', targetId: p.id, damage: 0, poise: 0, element: 'none', x: p.x, y: p.y, angle: 0 });
            }
          }
        }
        continue;
      }
      // If Host/Client has a modal open in a live online room, skip local player 0 combat input while keeping world alive!
      if (i === 0 && this.modal !== null) continue;
      let inp = this.input.players[i];
      if (i > 0) {
        const hasHumanInput =
          Math.abs(inp.moveX) > 0.1 ||
          Math.abs(inp.moveY) > 0.1 ||
          inp.attackBuffer > 0 ||
          inp.dashBuffer > 0 ||
          inp.parryBuffer > 0 ||
          inp.skillBuffer > 0 ||
          inp.heavyBuffer > 0;
        if (hasHumanInput) {
          this.humanIdleTimers[i] = 0;
        } else if (p.aiControlled || (this.humanIdleTimers[i] = (this.humanIdleTimers[i] ?? 0) + dt) >= 4.0) {
          // Intelligent Co-op Partner AI takes over per-slot when in AI Companion mode or idle in battle (instantly yields to human!)
          inp = this.computeAiPartnerInput(p, dt);
        }
      }
      const prevState = p.state;
      updatePlayer(ctx, p, inp, dt);
      this.revealFogAround(p.x, p.y);

      if (this.net.connected && i === 0 && p.state === 'attack' && prevState !== 'attack' && !WEAPONS[p.loadout[p.weaponIndex]].ranged) {
        this.net.broadcastCombat({
          type: 'slash',
          targetId: '',
          damage: 0,
          poise: 0,
          element: 'none',
          x: p.x,
          y: p.y,
          angle: Math.atan2(p.facingY, p.facingX),
        });
      }

      if (inp.petBuffer > 0) {
        inp.petBuffer = 0;
        const activePet = this.pets.find((pt) => pt.active && pt.unlocked);
        if (activePet) {
          const cd = this.petPettingCooldowns.get(activePet.id) ?? 0;
          if (cd > 0) {
            this.showToast(`♥ ${activePet.name} is still glowing from pets! (${Math.ceil(cd)}s)`);
          } else {
            this.petPettingCooldowns.set(activePet.id, 30);
            petCompanion(ctx, p, activePet);
          }
        }
      }
      if (inp.interactBuffer > 0) {
        inp.interactBuffer = 0;
        this.tryInteract(p);
      }
    }

    if (!this.net.connected || this.net.isHost) {
      updateEnemiesAI(ctx, dt);
      if (this.story.siegeActive) this.updateLivingSiegeNpcs(ctx, dt);
      // Disable Hearth-Kin combat companions during competitive Crucible PvP duels!
      if (!this.pvp.active) updatePets(ctx, dt);
      updateDefenseNodes(ctx, this.world.defenseNodes, dt);
      // Rolling Dynamic Valley Weather Front (Sunlit Breeze -> Passing Autumn Rain -> Amber Wind-Gust!)
      this.valleyWeatherTimer -= dt;
      if (this.valleyWeatherTimer <= 0) {
        if (this.valleyWeatherMode === 'breeze') {
          this.valleyWeatherMode = 'rain';
          this.valleyWeatherTimer = 36;
          for (const fp of this.world.farmPlots) fp.watered = true;
          if (getBiomeAt(this.players[0].x, this.players[0].y) === 'oakhaven' || getBiomeAt(this.players[0].x, this.players[0].y) === 'birchwoods') {
            this.showToast('🌧 Passing Autumn Rain — Oakhaven farm beds watered & outdoor foes drenched!');
          }
        } else if (this.valleyWeatherMode === 'rain') {
          this.valleyWeatherMode = 'gust';
          this.valleyWeatherTimer = 32;
        } else {
          this.valleyWeatherMode = 'breeze';
          this.valleyWeatherTimer = 64;
        }
      }
      // Dynamic Rain Weather Chemistry: pouring Mill rain, Passing Valley Rain & Storm Squall Rifts wet outdoor foes & shorten open-air fire!
      const stormRift = this.world.enemies.some((e) => e.isRift && e.hp > 0) && this.activeRiftMutators.includes('mut_storm_squall');
      const valleyRain = this.valleyWeatherMode === 'rain' && !this.story.siegeActive && !this.pvp.active;
      const valleyGust = this.valleyWeatherMode === 'gust' && !this.story.siegeActive && !this.pvp.active;
      if (valleyRain) {
        for (const fp of this.world.farmPlots) fp.watered = true;
      }
      if (valleyGust) {
        // Simulationist Amber Wind-Gust: fans outdoor fires, drifts steam clouds & kicks warm sparks!
        for (const h of this.hazards) {
          const hb = getBiomeAt(h.x, h.y);
          if (hb !== 'oakhaven' && hb !== 'birchwoods') continue;
          if (h.kind === 'fire') {
            h.life = Math.min(h.maxLife, h.life + dt * 0.25);
            if (Math.random() < 0.14) spawnBurstParticles(this.particles, h.x, h.y, '#ffbe55', 1, 1.4, true);
          } else if (h.kind === 'steam') {
            h.x += dt * 0.52;
            h.y += dt * 0.22;
          }
        }
      }
      if (stormRift || !this.story.millPurified || valleyRain) {
        for (const e of this.world.enemies) {
          const eb = getBiomeAt(e.x, e.y);
          const wetByRain = stormRift || (!this.story.millPurified && eb === 'mill') || (valleyRain && (eb === 'oakhaven' || eb === 'birchwoods'));
          if (e.hp > 0 && !e.submerged && wetByRain) {
            e.status.wet = Math.max(e.status.wet, 1.5);
          }
        }
        for (const h of this.hazards) {
          const hb = getBiomeAt(h.x, h.y);
          const rainHere = stormRift || (!this.story.millPurified && hb === 'mill') || (valleyRain && (hb === 'oakhaven' || hb === 'birchwoods'));
          if (h.kind === 'fire' && rainHere) {
            h.life -= dt * 0.45;
          }
        }
      }

    updateHazards(ctx.chem, dt);
    } else {
      // Tick down synced hazard visual lifetimes on WebRTC Clients so fire/frost pools expire cleanly!
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        this.hazards[i].life -= dt;
        if (this.hazards[i].life <= 0) this.hazards.splice(i, 1);
      }
    }
    // Symmetric Host + WebRTC Client Amber Gust Tailwind stamina regen outdoors!
    if (this.valleyWeatherMode === 'gust' && !this.story.siegeActive && !this.pvp.active) {
      for (const pl of this.players) {
        if (pl.isRemote || pl.state === 'downed') continue;
        const pb = getBiomeAt(pl.x, pl.y);
        if (pb === 'oakhaven' || pb === 'birchwoods') {
          pl.stamina = Math.min(pl.maxStamina, pl.stamina + dt * 3.6);
        }
      }
    }
    separateActors(ctx, dt);
    updateProjectiles(ctx, dt);

    this.updateEffectsAndLoot(dt);
    this.checkDynamicEvents();

    // Smart Couch Co-op Camera + Idle Auto-Follow Tether (Idle P2 follows P1; NEVER anchors P1!)
    const lead = this.players[0];
    if (this.players.length > 1 && !this.pvp.active) {
      for (let i = 1; i < this.players.length; i++) {
        const p = this.players[i];
        if (p.isRemote) continue;
        const dLead = dist(p.x, p.y, lead.x, lead.y);
        if (p.state === 'idle' && dLead > 7.8) {
          if (dLead > 12.0) {
            p.x = lead.x - 1.2 + (i % 2) * 0.8;
            p.y = lead.y + 1.0;
            spawnBurstParticles(this.particles, p.x, p.y, '#7cc9f5', 6, 1.5, true);
          } else {
            const dir = normalize(lead.x - p.x, lead.y - p.y);
            p.facingX = dir.x;
            p.facingY = dir.y;
            const moved = moveWithCollisions(this.world.tiles, this.world.props, p, dir.x * 5.6 * dt, dir.y * 5.6 * dt);
            if (!moved) {
              p.x = lead.x - 1.1;
              p.y = lead.y + 0.9;
            }
          }
        }
      }
    }

    // Smooth 60Hz continuous network interpolation for remote peers & Client enemies (eliminates 15Hz snap stutter!)
    const netLerp = Math.min(1, dt * 15);
    for (const p of this.players) {
      if (p.isRemote && p.netTargetX !== undefined && p.netTargetY !== undefined) {
        p.x = lerp(p.x, p.netTargetX, netLerp);
        p.y = lerp(p.y, p.netTargetY, netLerp);
      }
    }
    if (this.net.connected && !this.net.isHost) {
      for (const en of this.world.enemies) {
        if (en.hp > 0 && en.netTargetX !== undefined && en.netTargetY !== undefined) {
          en.x = lerp(en.x, en.netTargetX, netLerp);
          en.y = lerp(en.y, en.netTargetY, netLerp);
        }
      }
    }

    // Online WebRTC separate-screen safety: camera & couch-tether track ONLY local players (!p.isRemote) outside Crucible PvP!
    const localPlayers = this.players.filter((p) => !p.isRemote);
    const camPlayers = this.pvp.active || localPlayers.length === 0 ? this.players : localPlayers;
    let avgX = 0;
    let avgY = 0;
    for (const p of camPlayers) {
      avgX += p.x;
      avgY += p.y;
    }
    avgX /= camPlayers.length;
    avgY /= camPlayers.length;

    // Dynamic Boss-Fight & Crucible Arena Camera Framing + Dynamic 2-4P Co-op Boss HP/Poise Scaling (including Boss Rush!)
    const activeBoss = !this.pvp.active || this.pvp.mode === 'boss_rush' ? this.findActiveBoss() : null;
    if (activeBoss && (!this.net.connected || this.net.isHost)) {
      const partySize = Math.max(1, this.players.length);
      const prevScaled = activeBoss.coopScaledPlayers ?? 1;
      if (partySize > prevScaled) {
        const oldHpMult = 1 + (prevScaled - 1) * 0.35;
        const newHpMult = 1 + (partySize - 1) * 0.35;
        const oldPoiseMult = 1 + (prevScaled - 1) * 0.25;
        const newPoiseMult = 1 + (partySize - 1) * 0.25;
        const hpRatio = activeBoss.hp / Math.max(1, activeBoss.maxHp);
        activeBoss.maxHp = Math.round((activeBoss.maxHp / oldHpMult) * newHpMult);
        activeBoss.hp = Math.max(1, Math.round(activeBoss.maxHp * hpRatio));
        activeBoss.maxPoise = Math.round((activeBoss.maxPoise / oldPoiseMult) * newPoiseMult);
        activeBoss.poise = Math.min(activeBoss.maxPoise, Math.round((activeBoss.poise / oldPoiseMult) * newPoiseMult));
        activeBoss.coopScaledPlayers = partySize;
      }
    }
    const camTargetX = this.pvp.active
      ? lerp(avgX, CRUCIBLE_CENTER.x + 0.65, 0.42)
      : activeBoss
        ? lerp(avgX, activeBoss.x, 0.34)
        : avgX;
    const camTargetY = this.pvp.active
      ? lerp(avgY, CRUCIBLE_CENTER.y + 0.65, 0.42)
      : activeBoss
        ? lerp(avgY, activeBoss.y, 0.34)
        : avgY;
    this.cameraX = lerp(this.cameraX, camTargetX, Math.min(1, dt * 7.5));
    this.cameraY = lerp(this.cameraY, camTargetY, Math.min(1, dt * 7.5));

    // Dynamic Couch Co-op, Boss, Crucible PvP & Siege Camera Zoom
    let targetZoom = 1.0;
    if (camPlayers.length > 1) {
      let maxSpread = 0;
      for (const p of camPlayers) maxSpread = Math.max(maxSpread, dist(p.x, p.y, avgX, avgY));
      if (maxSpread > 5.5) targetZoom = Math.min(targetZoom, clamp(1 - (maxSpread - 5.5) * 0.028, 0.84, 1.0));
    }
    if (this.pvp.active) targetZoom = Math.min(targetZoom, 0.86);
    if (activeBoss) targetZoom = Math.min(targetZoom, 0.85);
    if (this.story.siegeActive) targetZoom = Math.min(targetZoom, 0.82);
    this.cameraZoom = lerp(this.cameraZoom, targetZoom, Math.min(1, dt * 4.5));
    if (this.killcamTimer > 0) this.killcamTimer = Math.max(0, this.killcamTimer - dt);

    // Couch-co-op shared screen tether strictly for LOCAL players (NEVER yanks separate-screen online WebRTC friends!)
    if (localPlayers.length > 1) {
      for (const p of localPlayers) {
        if (p.slot === 0 && !this.pvp.active && localPlayers.slice(1).every((o) => o.state === 'idle')) continue;
        const d = dist(p.x, p.y, this.cameraX, this.cameraY);
        if (d > 11.5) {
          const pull = normalize(this.cameraX - p.x, this.cameraY - p.y);
          moveWithCollisions(this.world.tiles, this.world.props, p, pull.x * (d - 11.5) * 0.45, pull.y * (d - 11.5) * 0.45);
        }
      }
    }

    this.updateMusicAndAmbience();
    const p2HumanActive =
      Boolean(this.players[1]) &&
      !this.players[1].isRemote &&
      !this.players[1].aiControlled &&
      (this.humanIdleTimers[1] ?? 0) < 4.0;
    this.interactPrompt =
      this.findNearestInteractablePrompt(this.players[0]) ??
      (p2HumanActive ? this.findNearestInteractablePrompt(this.players[1], true) : null);
    this.tickNetworkSync(dt);

    this.autosaveTimer -= dt;
    if (this.autosaveTimer <= 0) {
      this.autosaveTimer = 20;
      this.saveNow(true);
    }
  }

  private isNearOakhaven(who?: { x: number; y: number }): boolean {
    const actor = who ?? this.players[0];
    return !actor || dist(actor.x, actor.y, 64, 64) <= 18;
  }

  private tickNetworkSync(dt: number): void {
    if (!this.net.connected) return;
    this.netSyncTimer -= dt;
    if (this.netSyncTimer > 0) return;
    this.netSyncTimer = 0.066;
    const p0 = this.players[0];
    this.net.broadcastLocalState({
      name: this.net.isHost ? 'Host Warden' : `Warden-${this.net.localPeerId.slice(0, 4)}`,
      x: p0.x,
      y: p0.y,
      facingX: p0.facingX,
      facingY: p0.facingY,
      hp: p0.hp,
      maxHp: p0.maxHp,
      state: p0.state,
      weaponIndex: p0.weaponIndex,
      weaponId: p0.loadout[p0.weaponIndex],
      bladeOil: p0.bladeOil,
      chargeRatio: p0.chargeRatio,
      reviveProgress: p0.state === 'downed' ? p0.reviveProgress : 0,
      team: p0.team,
      isHost: this.net.isHost,
    });
    if (this.net.isHost) {
      const activeEnemies = this.world.enemies
        .filter(
          (e) =>
            e.hp > 0 &&
            (e.isBoss ||
              e.isRaider ||
              e.isRift ||
              e.isPvpBot ||
              this.players.some((pl) => dist(e.x, e.y, pl.x, pl.y) < 26))
        )
        .slice(0, 42)
        .map((e) => ({
          id: e.id,
          kind: e.kind,
          x: Math.round(e.x * 10) / 10,
          y: Math.round(e.y * 10) / 10,
          facingX: Math.round(e.facingX * 10) / 10,
          facingY: Math.round(e.facingY * 10) / 10,
          hp: Math.round(e.hp),
          maxHp: e.maxHp,
          poise: Math.round(e.poise),
          aiState: e.aiState,
          attackType: e.attackType,
          telegraphAngle: Math.round(e.telegraphAngle * 100) / 100,
          telegraphX: Math.round(e.telegraphX * 10) / 10,
          telegraphY: Math.round(e.telegraphY * 10) / 10,
          telegraphRadius: Math.round(e.telegraphRadius * 10) / 10,
          stateTimer: Math.round(e.stateTimer * 100) / 100,
          phase: e.phase,
          kilnShieldActive: e.kilnShieldActive,
          submerged: e.submerged,
          beamSweepTimer: e.beamSweepTimer ? Math.round(e.beamSweepTimer * 100) / 100 : undefined,
          beamLength: e.beamLength ? Math.round(e.beamLength * 10) / 10 : undefined,
          isRaider: e.isRaider,
          isSapper: e.isSapper,
          isRift: e.isRift,
          isPvpBot: e.isPvpBot,
          eliteAffix: e.eliteAffix,
          customSprite: e.customSprite,
          name: e.name,
          pvpWeapon: e.pvpWeapon,
          statusMask:
            (e.status.burning > 0 ? 1 : 0) |
            (e.status.frosted > 0 ? 2 : 0) |
            (e.status.oiled > 0 ? 4 : 0) |
            (e.status.wet > 0 ? 8 : 0) |
            (e.status.shocked > 0 ? 16 : 0) |
            ((e.synergyCooldown ?? 0) <= 0 && e.lastElementApplierId && !e.lastElementApplierId.startsWith('pet_') ? 32 : 0) |
            ((e.synergyCooldown ?? 0) <= 0 && e.lastElementApplierId?.startsWith('pet_') ? 64 : 0),
        }));
      const defenses = this.world.defenseNodes.map((n) => ({
        id: n.id,
        kind: n.kind,
        hp: Math.round(n.hp),
        maxHp: n.maxHp,
        level: n.level,
        fortified: Boolean(n.fortified),
      }));
      const hazards = this.hazards.slice(0, 18).map((h) => ({
        id: h.id,
        x: Math.round(h.x * 10) / 10,
        y: Math.round(h.y * 10) / 10,
        radius: Math.round(h.radius * 10) / 10,
        kind: h.kind,
        team: h.team,
        life: Math.round(h.life * 100) / 100,
      }));
      const projectiles = this.projectiles.slice(0, 16).map((pr) => ({
        id: pr.id,
        x: Math.round(pr.x * 10) / 10,
        y: Math.round(pr.y * 10) / 10,
        vx: Math.round(pr.vx * 10) / 10,
        vy: Math.round(pr.vy * 10) / 10,
        damage: pr.damage,
        element: pr.element,
        color: pr.color,
        team: pr.team,
        ownerId: pr.ownerId,
        life: Math.round(pr.life * 100) / 100,
        reflectable: pr.reflectable,
      }));
      const activatedProps = this.world.props.filter((pr) => pr.activated).map((pr) => pr.id);
      this.net.broadcastWorldSync({
        enemies: activeEnemies,
        deadEnemyIds: this.killedEnemyIds.slice(-48),
        projectiles,
        activatedProps,
        removedPropIds: this.removedPropIds.slice(-48),
        defenses,
        hazards,
        loots: this.loots.slice(0, 16).map((l) => ({
          id: l.id,
          x: Math.round(l.x * 10) / 10,
          y: Math.round(l.y * 10) / 10,
          kind: l.kind,
          amount: l.amount,
          label: l.label,
        })),
        hearthHp: Math.round(this.hearthHp),
        millPurified: this.story.millPurified,
        millValvesTurned: this.story.millValvesTurned,
        thornwatchReclaimed: this.story.thornwatchReclaimed,
        barrowUnlocked: this.story.barrowUnlocked,
        barrowBraziersLit: this.story.barrowBraziersLit,
        siegeActive: this.story.siegeActive,
        siegeCleared: this.story.siegeCleared,
        vesperDefeated: this.story.vesperDefeated,
        storyCompleted: this.story.storyCompleted,
        endingChoice: this.story.endingChoice,
        hearthLevel: this.inventory.hearthLevel ?? 1,
        farmPlots: this.world.farmPlots.map((f) => ({ id: f.id, crop: f.crop, growth: Math.round(f.growth * 100) / 100, watered: f.watered })),
        riftDepth: this.story.riftDepth,
        activeRiftMutators: this.activeRiftMutators,
        pendingRiftDraft: this.pendingRiftDraft,
        pets: this.pets.map((pt) => ({
          id: pt.id,
          x: Math.round(pt.x * 10) / 10,
          y: Math.round(pt.y * 10) / 10,
          species: pt.species,
          evolved: pt.evolved,
          active: pt.active,
          unlocked: pt.unlocked,
          stationedAtBase: pt.stationedAtBase,
          facingX: pt.facingX,
        })),
        bossBarkText: this.bossBarkTimer > 0 ? this.bossBarkText : undefined,
        valleyWeatherMode: this.valleyWeatherMode,
        reactionsDiscovered: this.inventory.reactionsDiscovered,
        pvpState: this.pvp.active
          ? {
              active: true,
              mode: this.pvp.mode,
              modifier: this.pvp.modifier,
              round: this.pvp.round,
              countdown: Math.round(this.pvp.countdown * 10) / 10,
              bossRushStage: this.pvp.bossRushStage,
              bossRushTime: this.pvp.bossRushTime !== undefined ? Math.round(this.pvp.bossRushTime * 10) / 10 : undefined,
              hostScore: this.pvp.scores[0],
              clientScore: this.pvp.scores[1],
              scores: [...this.pvp.scores],
            }
          : undefined,
      });
    }
    this.syncRemotePlayers();
  }

  private applyAgentAutoMove(): void {
    const p0 = this.players[0];
    if (this.agentTarget) {
      if (dist(p0.x, p0.y, this.agentTarget.x, this.agentTarget.y) < 0.85) {
        this.agentTarget = null;
        this.agentPath = [];
        this.input.agentMove.active = false;
        this.input.agentMove.x = 0;
        this.input.agentMove.y = 0;
        return;
      }
      while (this.agentPath.length > 0 && dist(p0.x, p0.y, this.agentPath[0].x, this.agentPath[0].y) < 0.72) {
        this.agentPath.shift();
      }
      const nextPt = this.agentPath[0] ?? this.agentTarget;
      const dx = nextPt.x - p0.x;
      const dy = nextPt.y - p0.y;
      const sdx = dx - dy;
      const sdy = dx + dy;
      const n = normalize(sdx, sdy);
      this.input.agentMove.active = true;
      this.input.agentMove.x = n.x;
      this.input.agentMove.y = n.y;
    } else if (this.agentMoveVec) {
      this.input.agentMove.active = true;
      this.input.agentMove.x = this.agentMoveVec.x;
      this.input.agentMove.y = this.agentMoveVec.y;
    } else {
      this.input.agentMove.active = false;
    }
  }

  private findNearestInteractablePrompt(p: PlayerEntity, isP2 = false): { x: number; y: number; text: string } | null {
    const k = isP2 ? 'P2 · A/Enter' : this.input.glyph('interact');
    type BestPrompt = { x: number; y: number; text: string; d: number };
    let best: BestPrompt | null = null;
    const consider = (x: number, y: number, text: string, maxD = 2.6) => {
      const d = dist(p.x, p.y, x, y);
      if (d <= maxD && (!best || d < best.d)) best = { x, y, text: `[${k}] ${text}`, d };
    };

    for (const npc of this.world.npcs) consider(npc.x, npc.y, `${npc.name} · ${npc.role}`, 2.6);
    for (const pr of this.world.props) {
      if (!pr.interactable || !pr.label) continue;
      if (pr.activated && ['valve', 'brazier', 'signal', 'chest', 'rescue_owl', 'rescue_pup'].includes(pr.interactable)) continue;
      consider(pr.x, pr.y, pr.label, 2.7);
    }
    for (const pl of this.world.farmPlots) {
      if (pl.growth >= 1) consider(pl.x, pl.y, `Harvest ${CROPS[pl.crop!].name}`, 1.8);
      else if (pl.crop && !pl.watered) consider(pl.x, pl.y, `Water ${CROPS[pl.crop].name}`, 1.8);
      else if (!pl.crop) consider(pl.x, pl.y, 'Plant Sun-Berry (6🔥)', 1.8);
    }
    for (const dn of this.world.defenseNodes) {
      consider(dn.x, dn.y, dn.kind ? `${dn.label} (${DEFENSES[dn.kind].name} T${dn.level})` : `Build Defense · ${dn.label}`, 2.1);
    }
    const found = best as BestPrompt | null;
    return found ? { x: found.x, y: found.y, text: found.text } : null;
  }

  private tryInteract(p: PlayerEntity): void {
    // Priority 0: Instant '[E] Rekindle Surge' when pressing Interact beside a downed co-op ally!
    for (const ally of this.players) {
      if (ally.id === p.id || ally.team !== p.team || ally.state !== 'downed') continue;
      if (dist(p.x, p.y, ally.x, ally.y) <= 2.7) {
        ally.reviveProgress = Math.min(1, ally.reviveProgress + 0.38);
        spawnBurstParticles(this.particles, ally.x, ally.y, '#ffe27a', 12, 2.2, true);
        if (ally.reviveProgress >= 1) {
          ally.reviveProgress = 0;
          ally.hp = Math.round(ally.maxHp * 0.55);
          ally.state = 'idle';
          triggerPhoenixRekindle(this.makeCombatContext(), ally, p);
          if (ally.isRemote && this.net.connected) {
            this.net.broadcastCombat({ type: 'revive', targetId: ally.id, damage: 0, poise: 0, element: 'none', x: ally.x, y: ally.y, angle: 0 });
          }
        } else {
          this.audio.playUiClick();
          this.texts.push({ x: ally.x, y: ally.y - 0.5, text: 'REKINDLE SURGE!', color: '#ffe27a', life: 0.7, maxLife: 0.7, scale: 1.05 });
        }
        return;
      }
    }

    for (const npc of this.world.npcs) {
      if (dist(p.x, p.y, npc.x, npc.y) <= 2.7) {
        const line = this.getReactiveNpcLine(npc);
        this.showToast(`${npc.name}: "${line}"`);
        this.openModal(npc.action);
        return;
      }
    }

    for (const pl of this.world.farmPlots) {
      if (dist(p.x, p.y, pl.x, pl.y) > 2.0) continue;
      const isClient = this.net.connected && !this.net.isHost;
      if (pl.growth >= 1) {
        if (isClient) {
          this.net.broadcastCombat({ type: 'client_homestead', targetId: pl.id, action: 'harvest_one', damage: 0, poise: 0, element: 'none', x: pl.x, y: pl.y, angle: 0 });
          this.audio.playQuestChime();
          this.showToast('Harvested raised bed with Host!');
          return;
        }
        const msg = harvestPlot(pl, this.inventory);
        if (msg) {
          this.audio.playQuestChime();
          this.showToast(msg);
          return;
        }
      } else if (pl.crop && !pl.watered) {
        if (isClient) {
          this.net.broadcastCombat({ type: 'client_homestead', targetId: pl.id, action: 'water', damage: 0, poise: 0, element: 'none', x: pl.x, y: pl.y, angle: 0 });
          this.audio.playElement('water');
          spawnBurstParticles(this.particles, pl.x, pl.y, '#96e8ff', 8, 1.5, true);
          this.showToast(`Watered ${CROPS[pl.crop].name}!`);
          return;
        }
        pl.watered = true;
        this.audio.playElement('water');
        spawnBurstParticles(this.particles, pl.x, pl.y, '#96e8ff', 8, 1.5, true);
        this.showToast(`Watered ${CROPS[pl.crop].name}!`);
        return;
      } else if (!pl.crop && (isClient || this.inventory.embers >= 6)) {
        if (isClient) {
          this.net.broadcastCombat({ type: 'client_homestead', targetId: pl.id, action: 'plant', damage: 0, poise: 0, element: 'sunberry', x: pl.x, y: pl.y, angle: 0 });
          this.audio.playUiClick();
          this.showToast('Planted Sun-Berry with Host!');
          return;
        }
        this.inventory.embers -= 6;
        pl.crop = 'sunberry';
        pl.growth = 0.05;
        pl.watered = true;
        this.audio.playUiClick();
        this.showToast('Planted Sun-Berry in raised bed!');
        return;
      }
    }

    for (let i = this.world.props.length - 1; i >= 0; i--) {
      const pr = this.world.props[i];
      if (!pr.interactable || dist(p.x, p.y, pr.x, pr.y) > 2.9) continue;

      if (pr.interactable === 'wayshrine_fire' || pr.interactable === 'wayshrine_frost' || pr.interactable === 'wayshrine_storm') {
        const readyAt = this.wayshrineCooldowns.get(pr.id) ?? 0;
        if (this.clock.elapsed < readyAt) {
          const left = Math.ceil(readyAt - this.clock.elapsed);
          this.showToast(`Wayshrine recharging (${left}s remaining)...`);
          return;
        }
        this.wayshrineCooldowns.set(pr.id, this.clock.elapsed + 60);
        const el = pr.interactable === 'wayshrine_fire' ? 'fire' : pr.interactable === 'wayshrine_frost' ? 'frost' : 'lightning';
        for (const pl of this.players) {
          pl.bladeOil = el;
          pl.bladeOilTimer = 140;
          pl.hp = Math.min(pl.maxHp, pl.hp + 45);
          pl.energy = 100;
        }
        if (this.net.connected && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'party_buff', targetId: 'all', action: 'wayshrine', damage: 45, poise: 0, element: el, x: pr.x, y: pr.y, angle: 0 });
        }
        this.audio.playQuestChime();
        spawnBurstParticles(this.particles, pr.x, pr.y, el === 'fire' ? '#ff9c2a' : '#96e8ff', 16, 2.5, true);
        this.showToast(`Wayshrine Blessing! Weapons imbued with ${el.toUpperCase()} + Full Energy! (60s recharge)`);
        return;
      }

      if (pr.interactable === 'chest' && !pr.activated) {
        pr.activated = true;
        this.activatedPropIds.add(pr.tag ?? pr.id);
        this.removedPropIds.push(pr.id);
        this.world.props.splice(i, 1);
        this.audio.playQuestChime();
        spawnBurstParticles(this.particles, pr.x, pr.y, '#ffe27a', 18, 2.6, true);
        if (this.net.connected && !this.net.isHost) {
          // Host authoritatively grants chest loot via resource_grant (prevents 2x client chest duplication!)
          this.net.broadcastCombat({ type: 'interact', targetId: pr.id, damage: 0, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
          this.showToast('Opened Chest — spoils shared with party!');
          return;
        }
        this.inventory.embers += 28;
        this.inventory.iron += 6;
        this.inventory.wood += 8;
        const card = SIGIL_CARDS[Math.floor(Math.random() * 12)];
        this.inventory.collectedCards.push(card.id);
        if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 28, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
          this.net.broadcastCombat({ type: 'resource_grant', action: 'iron', targetId: '', damage: 6, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
          this.net.broadcastCombat({ type: 'resource_grant', action: 'wood', targetId: '', damage: 8, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
          this.net.broadcastCombat({ type: 'resource_grant', action: 'card', targetId: card.id, damage: 1, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
        }
        this.showToast(`Opened Chest: +28🔥, +6⛏, +8🪵 & Slate: ${card.name}!`);
        this.saveNow(true);
        return;
      }

      if ((pr.interactable === 'rescue_owl' || pr.interactable === 'rescue_pup') && !pr.activated) {
        pr.activated = true;
        this.activatedPropIds.add(pr.tag ?? pr.id);
        this.removedPropIds.push(pr.id);
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({ type: 'interact', targetId: pr.id, damage: 0, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
        }
        this.world.props.splice(i, 1);
        const sp = pr.interactable === 'rescue_owl' ? 'owl' : 'pup';
        const pet = this.pets.find((pt) => pt.species === sp);
        if (pet) {
          pet.unlocked = true;
          pet.affection = Math.min(100, pet.affection + 25);
          this.audio.playPetHappy(pet.species);
          spawnBurstParticles(this.particles, pr.x, pr.y, '#ff94a8', 16, 2.4, true);
          this.showToast(`♥ Rescued ${pet.name}! Visit Pip's Pen (or press Journal → Hearth-Kin) to bring them along!`);
          this.saveNow(true);
        }
        return;
      }

      if (pr.interactable === 'lore' && pr.tag) {
        const entry = LORE_ENTRIES[pr.tag];
        if (entry) {
          if (!this.story.cluesFound.includes(entry.text)) {
            this.story.cluesFound.push(entry.text);
            this.inventory.embers += 10;
            this.audio.playQuestChime();
            if (this.story.cluesFound.length === 6) {
              this.inventory.embers += 50;
              for (const pl of this.players) this.recomputePlayerDerivedStats(pl, false);
              this.showToast('★ ALL 6 LORE STELES RECORDED! (+50🔥 & Ancient Ward Insight: +10 Max HP!)');
              this.saveNow(true);
            }
          }
          this.showBossBark(`${entry.title}: ${entry.text}`);
        }
        return;
      }

      if (pr.interactable === 'hearth') {
        this.hearthHp = this.hearthMaxHp;
        for (const pl of this.players) {
          pl.hp = pl.maxHp;
          pl.stamina = pl.maxStamina;
          pl.potions = Math.max(pl.potions, pl.maxPotions);
          pl.state = 'idle';
        }
        if (this.net.connected && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'party_buff', targetId: 'all', action: 'heal', damage: 999, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
        }
        this.saveNow(true);
        this.audio.playQuestChime();
        if (getResolvedAnomalyCount(this.story) >= 2 && !this.story.siegeCleared && !this.story.siegeActive) {
          this.openModal('defense');
          this.showToast('The Ash-Tide gathers! Fortify Oakhaven or sound the horn for the Siege!');
        } else {
          this.showToast('Rested at Oakhaven Hearthfire — HP, Flasks & Save restored!');
        }
        return;
      }
      if (pr.interactable === 'forge') return this.openModal('forge');
      if (pr.interactable === 'cook') return this.openModal('cook');
      if (pr.interactable === 'map') return this.openModal('map');
      if (pr.interactable === 'pvp') return this.openModal('pvp');
      if (pr.interactable === 'rift') return this.openModal('rift');

      if (pr.interactable === 'forage') {
        this.removedPropIds.push(pr.id);
        this.world.props.splice(i, 1);
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({ type: 'interact', targetId: pr.id, damage: 0, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
        }
        this.inventory.sunberry += 2;
        this.inventory.herbs += 1;
        this.audio.playPetHappy();
        this.showToast('Foraged +2 Sun-Berries & +1 Herb!');
        return;
      }

      if (pr.interactable === 'valve' && !pr.activated) {
        pr.activated = true;
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({ type: 'interact', targetId: pr.id, damage: 0, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
        }
        this.story.millValvesTurned++;
        this.audio.playQuestChime();
        spawnBurstParticles(this.particles, pr.x, pr.y, '#96d1e3', 14, 2.2, true);
        this.showToast(
          this.story.millValvesTurned >= 3
            ? 'All 3 Valves open! Clean water strips the Mire-Matriarch’s Silt Armor!'
            : `Aqueduct Valve turned (${this.story.millValvesTurned}/3)!`
        );
        this.checkMillPurified();
        return;
      }

      if (pr.interactable === 'brazier' && !pr.activated) {
        pr.activated = true;
        pr.kind = 'brazier_on';
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({ type: 'interact', targetId: pr.id, damage: 0, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
        }
        this.story.barrowBraziersLit++;
        this.audio.playElement('fire');
        spawnBurstParticles(this.particles, pr.x, pr.y, '#ff9c2a', 14, 2.2, true);
        this.showToast(
          this.story.barrowBraziersLit >= 3
            ? 'All 3 Ward Braziers lit! The Barrow Revenant’s Spectral Veil shatters!'
            : `Barrow Ward Brazier lit (${this.story.barrowBraziersLit}/3)!`
        );
        this.checkBarrowUnlocked();
        return;
      }

      if (pr.interactable === 'signal' && !pr.activated) {
        pr.activated = true;
        pr.kind = 'brazier_on';
        if (this.net.connected && !this.net.isHost) {
          this.net.broadcastCombat({ type: 'interact', targetId: pr.id, damage: 0, poise: 0, element: 'none', x: pr.x, y: pr.y, angle: 0 });
        }
        this.audio.playElement('fire');
        spawnBurstParticles(this.particles, pr.x, pr.y, '#ff9c2a', 20, 3.0, true);
        this.checkThornwatchReclaimed();
        return;
      }

      if (pr.interactable === 'kiln_heart') {
        if (!this.story.vesperDefeated) {
          this.showToast('Vesper, the Cinder-Architect still guards the Furnace-Heart!');
        } else {
          this.openModal('ending');
        }
        return;
      }
    }

    for (const dn of this.world.defenseNodes) {
      if (dist(p.x, p.y, dn.x, dn.y) <= 2.2) {
        this.selectedDefenseNodeId = dn.id;
        this.openModal('defense');
        return;
      }
    }
  }

  private handleEnemyKilled(e: EnemyEntity, killer: PlayerEntity | null): void {
    this.killedEnemyIds.push(e.id);
    if (this.killedEnemyIds.length > 64) this.killedEnemyIds.shift();
    if (!e.isWildlife && !e.isPvpBot) {
      if (!this.inventory.bestiaryKills) this.inventory.bestiaryKills = {};
      this.inventory.bestiaryKills[e.kind] = (this.inventory.bestiaryKills[e.kind] ?? 0) + 1;
    }
    spawnBurstParticles(this.particles, e.x, e.y, e.isBoss ? '#ffe27a' : '#ff9c2a', e.isBoss ? 32 : 12, e.isBoss ? 4 : 2.4, true);

    if (e.isPvpBot) {
      // Credit per-match Boss/Champion KO to killer Warden for the Crucible Scorecard!
      if (e.isBoss || e.pvpWeapon) {
        const creditWarden = killer ?? this.players[0];
        if (creditWarden) creditWarden.pvpScore++;
      }
      // Handle Crucible Boss Rush ("Trial of Four Hearths") 4-boss sequential gauntlet!
      if (this.pvp.active && this.pvp.mode === 'boss_rush') {
        // Ignore summoned Phase 2 adds (mire/spectral) — stage advances ONLY when the Boss itself falls!
        if (!e.isBoss) return;
        this.clock.triggerHitstop(0.18);
        this.killcamTimer = 0.72;
        this.shakeMag = Math.max(this.shakeMag, 10.0);
        this.audio.playBossPhaseSting();
        const nextStage = (this.pvp.bossRushStage ?? 0) + 1;
        this.world.enemies = this.world.enemies.filter((x) => !x.isPvpBot);
        if (nextStage >= BOSS_RUSH_ORDER.length) {
          const secs = Math.max(1, Math.round(this.pvp.bossRushTime ?? 0));
          const isRecord = !this.story.bestBossRushSec || secs < this.story.bestBossRushSec;
          if (isRecord) this.story.bestBossRushSec = secs;
          this.story.pvpWins++;
          this.inventory.embers += 80;
          const bossCard = ['c_matriarch', 'c_vaelen', 'c_revenant', 'c_vesper'][Math.floor(Math.random() * 4)];
          this.inventory.collectedCards.push(bossCard);
          if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
            this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 80, poise: 0, element: 'none', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
            this.net.broadcastCombat({ type: 'resource_grant', action: 'card', targetId: bossCard, damage: 1, poise: 0, element: 'none', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
          }
          this.audio.playQuestChime();
          const mm = Math.floor(secs / 60);
          const ss = String(secs % 60).padStart(2, '0');
          const medal = getBossRushMedal(secs);
          const modTag = this.pvp.modifier === 'oil_chaos' ? ' [Oil Chaos]' : this.pvp.modifier === 'sekiro_parry' ? ' [Parry Duel]' : '';
          const winMsg = `🏆 TRIAL OF FOUR HEARTHS CONQUERED${modTag} in ${mm}m ${ss}s · ${medal.label}${isRecord ? ' ★ NEW PB!' : ''} (+80🔥 & Boss Slate!)`;
          this.saveNow(true);
          this.endPvpMatch(false, winMsg, {
            title: '🏆 TRIAL OF FOUR HEARTHS CONQUERED!',
            subtitle: `Cleared all 4 Valley Bosses in ${mm}m ${ss}s${isRecord ? ' — ★ NEW PERSONAL BEST!' : ''}`,
            won: true,
            mode: 'boss_rush',
            modifierLabel: PVP_MODIFIERS.find((m) => m.id === this.pvp.modifier)?.name ?? 'Standard Ring',
            medalLabel: medal.label,
            medalColor: medal.color,
            rewardText: '+80🔥 & Boss Slate',
          }, secs);
        } else {
          this.pvp.bossRushStage = nextStage;
          this.pvp.countdown = 2.0;
          this.clearArenaTransientEffects();
          this.respawnCrucibleBarrels();
          for (const pl of this.players) {
            pl.hp = Math.min(pl.maxHp, pl.hp + Math.round(pl.maxHp * 0.4));
            pl.stamina = pl.maxStamina;
            pl.potions = Math.min(pl.maxPotions, pl.potions + 1);
            pl.state = 'idle';
          }
          if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
            this.net.broadcastCombat({ type: 'pvp_round_reset', targetId: 'online', action: 'boss_rush', damage: nextStage, poise: 0, element: this.pvp.modifier, x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
          }
          const nextBoss = spawnBossRushBoss(nextStage);
          this.world.enemies.push(nextBoss);
          const stageHint = nextStage === 3 ? ' · Smash Glacial Quench Urns or Parry to cool Vesper’s Shield!' : '';
          this.showToast(`★ Boss ${nextStage}/4 Vanquished (+40% HP & +1 Flask)! Next: ${BOSS_RUSH_ORDER[nextStage].label}!${stageHint}`);
        }
        return;
      }
      // Wait for ALL PvP bots in the round (supports balanced 2v2 co-op tag teams!)
      const remainingBots = this.world.enemies.filter((x) => x.isPvpBot && x.hp > 0);
      if (remainingBots.length > 0) return;
      // Dramatic Hades / Smash Bros. Round-End Freeze-Frame Punch-In!
      this.clock.triggerHitstop(0.18);
      this.killcamTimer = 0.65;
      this.shakeMag = Math.max(this.shakeMag, 9.0);
      this.audio.playBossPhaseSting();
      this.pvp.scores[0]++;
      this.audio.playQuestChime();
      if (this.pvp.scores[0] >= 2) {
        // Award Crucible Champion match win & Embers strictly on winning the Best-of-3 match (never farmable per round!)
        this.story.pvpWins++;
        this.inventory.embers += 25;
        if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 25, poise: 0, element: 'none', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
        }
        this.endPvpMatch(false, `🏆 CRUCIBLE CHAMPION! Won Match (${this.pvp.scores[0]}-${this.pvp.scores[1]}) (+25 Embers)!`, {
          title: '🏆 CRUCIBLE CHAMPION!',
          subtitle: `Defeated the Crucible Ring (${this.pvp.scores[0]} – ${this.pvp.scores[1]})`,
          won: true,
          mode: 'ai_duel',
          modifierLabel: PVP_MODIFIERS.find((m) => m.id === this.pvp.modifier)?.name ?? 'Standard Ring',
          rewardText: '+25🔥 Embers',
        });
      } else {
        this.pvp.round++;
        this.pvp.countdown = 2.2;
        this.pvp.suddenDeathTimer = 0;
        this.clearArenaTransientEffects();
        this.world.enemies = this.world.enemies.filter((x) => !x.isPvpBot);
        this.showToast(`Round won! (${this.pvp.scores[0]}-${this.pvp.scores[1]}) — Next round!`);
        this.respawnCrucibleBarrels();
        setupPvpPositions(this.players, 'ai_duel');
        if (this.net.connected && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'pvp_round_reset', targetId: 'online', action: 'ai_duel', damage: 0, poise: 0, element: 'none', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
        }
        this.snapCameraToPlayers();
        this.spawnPvpRoundBots();
      }
      return;
    }

    if (e.isBoss) {
      // Dramatic Boss-Kill 180ms Freeze-Frame + 1.08x Camera Punch-In!
      this.clock.triggerHitstop(0.18);
      this.killcamTimer = 0.72;
      this.shakeMag = Math.max(this.shakeMag, 10.0);
      this.audio.playBossPhaseSting();
    }
    const hasteEmberMult = e.isRift && this.activeRiftMutators.includes('mut_ash_haste') ? 1.4 : 1;
    const cardEmberMult = new Set(this.inventory.collectedCards).size >= 6 ? 1.1 : 1.0;
    const emberDrop = Math.round((e.isBoss ? 65 : e.isEmberRunner ? 45 : e.kind === 'brute' || e.kind === 'cinder_golem' ? 18 : 8) * hasteEmberMult * cardEmberMult);
    // Volatile Elites Rift Mutator: Affixed Elites detonate in a fiery shockwave on death!
    if (e.isRift && e.eliteAffix && this.activeRiftMutators.includes('mut_volatile')) {
      spawnHazard(this.makeCombatContext().chem, e.x, e.y, 2.2, 'fire', 3.5, 1);
      spawnBurstParticles(this.particles, e.x, e.y, '#ff9c2a', 18, 3.6, true);
      this.texts.push({ x: e.x, y: e.y - 0.8, text: 'VOLATILE NOVA!', color: '#ff9c2a', life: 0.9, maxLife: 0.9, scale: 1.1 });
    }
    this.loots.push({
      id: `lt_${this.lootSeq++}`,
      x: e.x,
      y: e.y,
      kind: 'ember',
      amount: emberDrop,
      label: `+${emberDrop} Embers`,
      life: 45,
    });
    if (e.isEmberRunner) {
      const rarePool = SIGIL_CARDS.filter((c) => c.tier >= 2 && c.tier <= 3);
      const bonusCard = rarePool[Math.floor(Math.random() * rarePool.length)] ?? SIGIL_CARDS[6];
      this.loots.push(
        { id: `lt_${this.lootSeq++}`, x: e.x + 0.45, y: e.y - 0.35, kind: 'iron', amount: 6, label: '+6 Iron', life: 55 },
        { id: `lt_${this.lootSeq++}`, x: e.x - 0.45, y: e.y + 0.35, kind: 'card', amount: 1, itemId: bonusCard.id, label: `Slate: ${bonusCard.name}`, life: 60 }
      );
      this.audio.playSecretJingle();
      this.texts.push({ x: e.x, y: e.y - 0.9, text: '★ EMBER-RUNNER CAUGHT!', color: '#ffe27a', life: 1.35, maxLife: 1.35, scale: 1.2 });
      this.showToast(`★ Intercepted Covenant Ember-Runner! Treasure & ${bonusCard.name} Slate spilled!`);
    }
    if (Math.random() < 0.65 || e.isBoss) {
      this.loots.push({
        id: `lt_${this.lootSeq++}`,
        x: e.x + 0.4,
        y: e.y - 0.3,
        kind: Math.random() < 0.5 ? 'wood' : 'iron',
        amount: e.isBoss ? 12 : 3,
        label: e.isBoss ? '+12 Mats' : '+3 Mats',
        life: 45,
      });
    }
    const cardMap: Partial<Record<EnemyEntity['kind'], string>> = {
      hound: 'c_hound',
      mire: 'c_mire',
      vanguard: 'c_vanguard',
      flanker: 'c_flanker',
      arbalest: 'c_arbalest',
      acolyte: 'c_acolyte',
      brute: 'c_brute',
      spectral: 'c_spectral',
      cinder_golem: 'c_brute',
      ash_slinger: 'c_arbalest',
      silt_spitter: 'c_mire',
      slag_hound: 'c_hound',
      boss_matriarch: 'c_matriarch',
      boss_vaelen: 'c_vaelen',
      boss_revenant: 'c_revenant',
      boss_vesper: 'c_vesper',
    };
    const cid = cardMap[e.kind];
    if (cid && (e.isBoss || Math.random() < 0.28)) {
      this.loots.push({
        id: `lt_${this.lootSeq++}`,
        x: e.x - 0.4,
        y: e.y + 0.3,
        kind: 'card',
        amount: 1,
        itemId: cid,
        label: `Slate: ${getCardById(cid).name}`,
        life: 60,
      });
    }

    const activePet = this.pets.find((pt) => pt.active && pt.unlocked);
    if (activePet) grantPetXp(activePet, e.isBoss ? 45 : 10, e.isBoss ? 10 : 1);

    // Drop Signature Boss-Forged Masterwork Relic on Boss or Rift Echo Boss kill!
    const relicByBoss: Partial<Record<EnemyEntity['kind'], RelicId>> = {
      boss_matriarch: 'relic_silt_fang',
      boss_vaelen: 'relic_vaelen_crest',
      boss_revenant: 'relic_barrow_heart',
      boss_vesper: 'relic_kiln_spark',
    };
    const droppedRelic = relicByBoss[e.kind];
    if (droppedRelic) {
      if (!this.inventory.unlockedRelics) this.inventory.unlockedRelics = [];
      if (!this.inventory.unlockedRelics.includes(droppedRelic)) {
        this.inventory.unlockedRelics.push(droppedRelic);
        if (!this.players[0].relic) this.players[0].relic = droppedRelic;
        this.broadcastUnlock('relic', droppedRelic);
        this.audio.playRelicForge();
        this.showToast(`★ BOSS RELIC FORGED: ${BOSS_RELICS[droppedRelic].name}! Check Bram’s Forge!`);
      }
    }

    if (e.kind === 'boss_matriarch' && !e.isRift) this.checkMillPurified(true);
    else if (e.kind === 'boss_vaelen' && !e.isRift) this.checkThornwatchReclaimed(true);
    else if (e.kind === 'boss_revenant' && !e.isRift) this.checkBarrowUnlocked(true);
    else if (e.kind === 'boss_vesper' && !e.isRift) {
      this.story.vesperDefeated = true;
      this.audio.playQuestChime();
      this.showBossBark('Vesper falls: “Then carry the ember yourself, Warden...” Approach the Cracked Furnace-Heart east of the arena.');
      this.saveNow(true);
    }
    void killer;
  }

  private getReactiveNpcLine(npc: { id: string; lines: string[] }): string {
    if (this.story.storyCompleted) {
      if (npc.id === 'npc_bram') return 'The valley breathes easy tonight, Warden. Bring Rift embers—I’ll forge steel fit for legends!';
      if (npc.id === 'npc_mira') return 'Every plume on my chart has cleared. Only the Ashen Rifts still call to the bold.';
      if (npc.id === 'npc_orin') return 'Ha! You beat the Architect—now let’s see if you can beat my Master Sigil-Board deck!';
      if (npc.id === 'npc_pip') return 'The Hearth-Kin haven’t stopped chirping since the Hearthfire flared gold!';
    } else if (this.story.siegeCleared) {
      if (npc.id === 'npc_bram') return 'Our palisades held the Ash-Tide! Now march east to the Sunken Kiln and face Vesper.';
      if (npc.id === 'npc_mira') return 'The eastern Kiln gate is open. Pack Frost Oil—when Vesper overheats his hearth-plating, cold shatters it!';
    } else if (this.story.millPurified && npc.id === 'npc_pip') {
      return 'Clean creek water already has the Sun-Berries growing twice as fast! Did you free Tinder from the Mill cage?';
    } else if (this.story.thornwatchReclaimed && npc.id === 'npc_bram') {
      return 'Thornwatch timber & coal are rolling down the ridge again—my forge burns hotter than ever!';
    }
    return npc.lines[Math.floor(Math.random() * npc.lines.length)];
  }

  private broadcastUnlock(action: 'weapon' | 'rune' | 'relic', id: string): void {
    if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
      this.net.broadcastCombat({ type: 'resource_grant', action, targetId: id, damage: 1, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
    }
  }

  private checkMillPurified(bossJustSlain = false): void {
    const bossAlive = this.world.enemies.some((e) => e.kind === 'boss_matriarch' && e.hp > 0);
    if (!this.story.millPurified && (!bossAlive || bossJustSlain)) {
      this.story.millPurified = true;
      this.purifyMillWaterTiles();
      let bonusNote = 'Unlocked Ember-Knives';
      if (!this.inventory.unlockedWeapons.includes('emberknives')) {
        this.inventory.unlockedWeapons.push('emberknives');
        this.broadcastUnlock('weapon', 'emberknives');
      } else {
        const maxT = (this.inventory.hearthLevel ?? 1) >= 2 ? 4 : 3;
        this.inventory.weaponUpgrades.emberknives = Math.min(maxT, (this.inventory.weaponUpgrades.emberknives ?? 0) + 1);
        this.inventory.embers += 35;
        bonusNote = 'Ember-Knives Master-Tempered (+1 Tier, +35🔥)';
      }
      if (!this.inventory.unlockedRunes.includes('chain_spark')) {
        this.inventory.unlockedRunes.push('chain_spark');
        this.broadcastUnlock('rune', 'chain_spark');
      }
      this.audio.playQuestChime();
      this.showToast(`FLOODED MILL PURIFIED! ${bonusNote} & Chain-Spark Rune — free Tinder from the Mill cage!`);
      this.saveNow(true);
    }
  }

  private purifyMillWaterTiles(): void {
    for (let i = 0; i < this.world.tiles.length; i++) {
      if (this.world.tiles[i] === 'mire') this.world.tiles[i] = 'water';
    }
  }

  private checkThornwatchReclaimed(bossJustSlain = false): void {
    const bossAlive = this.world.enemies.some((e) => e.kind === 'boss_vaelen' && e.hp > 0);
    if (!this.story.thornwatchReclaimed && (!bossAlive || bossJustSlain)) {
      this.story.thornwatchReclaimed = true;
      const sig = this.world.props.find((pr) => pr.tag === 'highland_signal');
      if (sig) {
        sig.activated = true;
        sig.kind = 'brazier_on';
      }
      let bonusNote = 'Claimed Warden Halberd';
      if (!this.inventory.unlockedWeapons.includes('halberd')) {
        this.inventory.unlockedWeapons.push('halberd');
        this.broadcastUnlock('weapon', 'halberd');
      } else {
        const maxT = (this.inventory.hearthLevel ?? 1) >= 2 ? 4 : 3;
        this.inventory.weaponUpgrades.halberd = Math.min(maxT, (this.inventory.weaponUpgrades.halberd ?? 0) + 1);
        this.inventory.embers += 35;
        bonusNote = 'Warden Halberd Master-Tempered (+1 Tier, +35🔥)';
      }
      if (!this.inventory.unlockedRunes.includes('vampiric_ember')) {
        this.inventory.unlockedRunes.push('vampiric_ember');
        this.broadcastUnlock('rune', 'vampiric_ember');
      }
      this.audio.playQuestChime();
      this.showToast(`THORNWATCH RECLAIMED! ${bonusNote} — free Lumen from the Bastion cage nearby!`);
      this.saveNow(true);
    }
  }

  private checkBarrowUnlocked(bossJustSlain = false): void {
    const bossAlive = this.world.enemies.some((e) => e.kind === 'boss_revenant' && e.hp > 0);
    if (!this.story.barrowUnlocked && (!bossAlive || bossJustSlain)) {
      this.story.barrowUnlocked = true;
      if (!this.inventory.unlockedRunes.includes('twin_echo')) {
        this.inventory.unlockedRunes.push('twin_echo');
        this.broadcastUnlock('rune', 'twin_echo');
      }
      if (!this.inventory.unlockedRunes.includes('bramble_nova')) {
        this.inventory.unlockedRunes.push('bramble_nova');
        this.broadcastUnlock('rune', 'bramble_nova');
      }
      this.audio.playQuestChime();
      this.showToast('WHISPERING BARROW UNLOCKED! Obtained Resonance Key & Twin-Echo / Bramble-Nova Runes!');
      this.saveNow(true);
    }
  }

  private handlePlayerDowned(p: PlayerEntity): void {
    if (this.pvp.active) {
      if (this.pvp.mode === 'boss_rush') {
        const allWardensDown = this.players.every((pl) => pl.state === 'downed');
        if (!allWardensDown) {
          this.showToast(`${p.name} fell in the Trial! Revive with [E] or defeat the Boss!`);
          return;
        }
        this.endPvpMatch(false, `Trial of Four Hearths ended on Boss ${(this.pvp.bossRushStage ?? 0) + 1}/4 — regroup & try again!`, {
          title: 'TRIAL ENDED',
          subtitle: `Fell on Boss ${(this.pvp.bossRushStage ?? 0) + 1}/4 — jump straight back in for another run!`,
          won: false,
          mode: 'boss_rush',
          modifierLabel: PVP_MODIFIERS.find((m) => m.id === this.pvp.modifier)?.name ?? 'Standard Ring',
        });
        return;
      }
      if (this.pvp.mode === 'ai_duel') {
        // Allow living co-op partner to clutch or revive before forfeiting the round!
        const allWardensDown = this.players.every((pl) => pl.state === 'downed');
        if (!allWardensDown) {
          this.showToast(`${p.name} is downed! Partner can still clutch or revive!`);
          return;
        }
        this.pvp.scores[1]++;
        if (this.pvp.scores[1] >= 2) {
          this.endPvpMatch(false, 'Crucible Defeat — regroup at Oakhaven & challenge again!', {
            title: 'CRUCIBLE DEFEAT',
            subtitle: `Match fell ${this.pvp.scores[0]} – ${this.pvp.scores[1]} — ready for an instant rematch?`,
            won: false,
            mode: 'ai_duel',
            modifierLabel: PVP_MODIFIERS.find((m) => m.id === this.pvp.modifier)?.name ?? 'Standard Ring',
          });
        } else {
          this.pvp.round++;
          this.pvp.countdown = 2.4;
          this.pvp.suddenDeathTimer = 0;
          this.clearArenaTransientEffects();
          this.world.enemies = this.world.enemies.filter((x) => !x.isPvpBot);
          this.respawnCrucibleBarrels();
          setupPvpPositions(this.players, 'ai_duel');
          if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
            this.net.broadcastCombat({ type: 'pvp_round_reset', targetId: 'online', action: 'ai_duel', damage: 0, poise: 0, element: 'none', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
          }
          this.snapCameraToPlayers();
          this.spawnPvpRoundBots();
        }
      } else {
        // In Online WebRTC PvP, Host is authoritative for round scores (team 0 = Host, team 1 = Client) so scores NEVER invert!
        if (this.net.connected && !this.net.isHost) return;
        const survivors = this.players.filter((pl) => pl.state !== 'downed');
        const survivingTeams = new Set(survivors.map((pl) => pl.team));
        if (survivingTeams.size <= 1) {
          const champ = survivors[0];
          const winSlot = champ ? clamp(champ.team, 0, 3) : 0;
          if (champ) {
            this.pvp.scores[winSlot] = (this.pvp.scores[winSlot] ?? 0) + 1;
          }
          const scoreLine = this.players.slice(0, 4).map((pl, idx) => `P${idx + 1}:${this.pvp.scores[pl.team] ?? 0}`).join(' · ');
          if ((this.pvp.scores[winSlot] ?? 0) >= 2) {
            const isOnlinePvp = this.net.connected && this.net.peers.size > 0;
            const hostWon = !isOnlinePvp || winSlot === 0;
            if (hostWon) {
              this.story.pvpWins++;
              this.inventory.embers += 20;
              this.saveNow(true);
            }
            this.audio.playQuestChime();
            this.endPvpMatch(
              false,
              `🏆 ${champ?.name ?? 'Warden'} WINS THE CRUCIBLE MATCH (${scoreLine})! (+20🔥)`,
              {
                title: `🏆 ${champ?.name ?? 'Warden'} WINS!`,
                subtitle: `Crucible Best-of-3 Final Score: ${scoreLine}`,
                won: hostWon,
                mode: 'local_pvp',
                modifierLabel: PVP_MODIFIERS.find((m) => m.id === this.pvp.modifier)?.name ?? 'Standard Ring',
                rewardText: hostWon ? '+20🔥 Embers' : undefined,
              },
              0,
              isOnlinePvp ? winSlot : undefined
            );
          } else {
            this.pvp.round++;
            this.pvp.countdown = 2.4;
            this.pvp.suddenDeathTimer = 0;
            this.clearArenaTransientEffects();
            this.respawnCrucibleBarrels();
            this.showToast(`${champ?.name ?? 'Round'} scores! (${scoreLine}) — Next Round!`);
            if (this.net.connected && this.net.peers.size > 0) {
              // Preserve deterministic Online WebRTC team IDs across Round 2+ for ALL local Host Wardens!
              const localWardens = this.players.filter((pl) => !pl.isRemote);
              localWardens.forEach((lw, idx) => {
                lw.team = 0;
                lw.x = CRUCIBLE_CENTER.x - 3.5;
                lw.y = CRUCIBLE_CENTER.y + (idx === 0 ? 0 : idx % 2 === 1 ? 1.5 : -1.5);
                lw.hp = lw.maxHp;
                lw.stamina = lw.maxStamina;
                lw.energy = 50;
                lw.state = 'idle';
              });
              this.net.broadcastCombat({ type: 'pvp_round_reset', targetId: 'online', damage: 0, poise: 0, element: 'none', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
            } else {
              setupPvpPositions(this.players, 'local_pvp');
            }
            this.snapCameraToPlayers();
          }
        }
      }
      return;
    }

    const allDown = this.players.every((pl) => pl.state === 'downed');
    if (allDown) {
      // Reset any wounded open-world/Rift bosses on full party wipe (eliminates corpse-run chip cheese!)
      for (const b of this.world.enemies) {
        if (b.isBoss && b.hp > 0) {
          b.hp = b.maxHp;
          b.poise = b.maxPoise;
          b.phase = 1;
          b.kilnShieldActive = false;
          b.kilnShieldReignited = false;
          b.submerged = false;
          b.aiState = 'idle';
          b.stateTimer = 0;
          b.x = b.homeX;
          b.y = b.homeY;
        }
      }
      for (let i = 0; i < this.players.length; i++) {
        const pl = this.players[i];
        pl.x = 64 + i;
        pl.y = 68.4;
        pl.hp = pl.maxHp;
        pl.stamina = pl.maxStamina;
        pl.potions = pl.maxPotions;
        pl.state = 'idle';
        pl.invulnTimer = 2.0;
      }
      this.snapCameraToPlayers();
      this.showToast('Rekindled at Oakhaven Hearthfire — try blade oils, parries, or flanking!');
    } else {
      this.showToast(`${p.name} is downed! Stand beside them to rekindle!`);
    }
  }

  private updateEffectsAndLoot(dt: number): void {
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.loots.splice(i, 1);
        continue;
      }
      // Active Hearth-Kin companions also magnetically fetch nearby loot!
      const activePet = this.pets.find((pt) => pt.active && pt.unlocked);
      if (activePet && dist(activePet.x, activePet.y, l.x, l.y) < 3.6) {
        const dir = normalize(this.players[0].x - l.x, this.players[0].y - l.y);
        l.x += dir.x * 8 * dt;
        l.y += dir.y * 8 * dt;
      }
      for (const p of this.players) {
        if (p.state === 'downed') continue;
        const d = dist(p.x, p.y, l.x, l.y);
        if (d < 3.2) {
          const dir = normalize(p.x - l.x, p.y - l.y);
          l.x += dir.x * 7 * dt;
          l.y += dir.y * 7 * dt;
        }
        if (d < 0.75) {
          if (l.kind === 'ember') this.inventory.embers += l.amount;
          else if (l.kind === 'wood') this.inventory.wood += l.amount;
          else if (l.kind === 'iron') this.inventory.iron += l.amount;
          else if (l.kind === 'card' && l.itemId) this.inventory.collectedCards.push(l.itemId);
          // Share delta loot pickups with connected online WebRTC co-op friends!
          if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
            this.net.broadcastCombat({
              type: 'resource_grant',
              action: l.kind,
              targetId: l.itemId ?? '',
              damage: l.amount,
              poise: 0,
              element: 'none',
              x: l.x,
              y: l.y,
              angle: 0,
            });
          }
          this.audio.playLootPickup(l.kind === 'card');
          // Smart Loot Popup Aggregation: merge rapid same-resource pickups within 0.85s instead of stacking 5 overlapping labels!
          const lootSuffix = l.kind === 'ember' ? '🔥' : l.kind === 'wood' ? '🪵' : l.kind === 'iron' ? '⚒' : null;
          const existing = lootSuffix
            ? this.texts.find((t) => t.life > 0.05 && t.text.startsWith('+') && t.text.endsWith(lootSuffix) && dist(t.x, t.y, p.x, p.y) < 3.5)
            : null;
          if (existing && lootSuffix) {
            const prevAmt = parseInt(existing.text.slice(1), 10) || 0;
            existing.text = `+${prevAmt + l.amount}${lootSuffix}`;
            existing.x = p.x;
            existing.y = p.y - 0.55;
            existing.life = 0.95;
            existing.maxLife = 0.95;
          } else {
            const nearbyLoots = this.texts.filter((t) => t.life > 0.05 && t.text.startsWith('+') && dist(t.x, t.y, p.x, p.y) < 2.4).length;
            this.texts.push({ x: p.x, y: p.y - 0.55 - nearbyLoots * 0.48, text: lootSuffix ? `+${l.amount}${lootSuffix}` : l.label, color: '#ffe07d', life: 0.9, maxLife: 0.9, scale: 0.92 });
          }
          this.loots.splice(i, 1);
          break;
        }
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      if (pt.gravity) pt.vz -= pt.gravity * dt;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      this.texts[i].life -= dt;
      if (this.texts[i].life <= 0) this.texts.splice(i, 1);
    }
  }

  private checkDynamicEvents(): void {
    // Host-authoritative dynamic event progression (prevents WebRTC Clients from spawning ghost Siege waves or Rift wins!)
    if (this.net.connected && !this.net.isHost) return;
    if (this.story.siegeActive) {
      const raidersLeft = this.world.enemies.some((e) => e.isRaider && e.hp > 0);
      if (!raidersLeft) {
        if (!this.story.siegeCleared && this.story.siegeWave < 3) {
          this.story.siegeWave++;
          this.audio.playWarHorn();
          spawnSiegeWave(this.makeCombatContext(), this.story, this.story.siegeWave, false);
        } else {
          this.story.siegeActive = false;
          if (!this.story.siegeCleared) {
            this.story.siegeCleared = true;
            this.inventory.embers += 75;
            this.inventory.iron += 12;
            if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
              this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 75, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
              this.net.broadcastCombat({ type: 'resource_grant', action: 'iron', targetId: '', damage: 12, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            }
            this.audio.playQuestChime();
            this.showToast('OAKHAVEN STANDS! Dusk-Tide Siege survived (+75🔥)! March east to the Sunken Kiln!');
          } else {
            this.story.endlessSiegeBest = Math.max(this.story.endlessSiegeBest, this.story.siegeWave);
            this.inventory.embers += 50;
            if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
              this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 50, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
            }
            this.audio.playQuestChime();
            this.showToast(`Endless Siege Wave ${this.story.siegeWave} Cleared! (+50🔥)`);
          }
          this.saveNow(true);
        }
      }
    }

    const riftFoes = this.world.enemies.filter((e) => e.isRift && e.hp > 0);
    if (this.world.enemies.some((e) => e.isRift) && riftFoes.length === 0) {
      this.world.enemies = this.world.enemies.filter((e) => !e.isRift);
      this.story.riftDepth++;
      const riftEmberGrant = 45 + this.story.riftDepth * 15;
      this.inventory.embers += riftEmberGrant;
      this.inventory.iron += 8;
      const prizeCard = SIGIL_CARDS[(this.story.riftDepth * 5) % SIGIL_CARDS.length];
      this.inventory.collectedCards.push(prizeCard.id);
      if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
        this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: riftEmberGrant, poise: 0, element: 'none', x: 24, y: 98, angle: 0 });
        this.net.broadcastCombat({ type: 'resource_grant', action: 'iron', targetId: '', damage: 8, poise: 0, element: 'none', x: 24, y: 98, angle: 0 });
        this.net.broadcastCombat({ type: 'resource_grant', action: 'card', targetId: prizeCard.id, damage: 1, poise: 0, element: 'none', x: 24, y: 98, angle: 0 });
      }
      let relicMsg = '';
      // Every 3rd Rift Depth Overlord drops a genuine Rift Relic (free weapon temper tier or +60 bonus Embers + Boss Slate!)
      if (this.story.riftDepth % 3 === 0) {
        const activeWep = this.players[0].loadout[this.players[0].weaponIndex];
        const curTier = this.inventory.weaponUpgrades[activeWep] ?? 0;
        const maxT = (this.inventory.hearthLevel ?? 1) >= 2 ? 4 : 3;
        if (curTier < maxT) {
          this.inventory.weaponUpgrades[activeWep] = curTier + 1;
          relicMsg = ` · RIFT RELIC: ${WEAPONS[activeWep].name} +${curTier + 1}!`;
        } else {
          this.inventory.embers += 60;
          relicMsg = ' · RIFT RELIC: +60🔥!';
        }
        const bossCards = ['c_matriarch', 'c_vaelen', 'c_revenant', 'c_vesper'];
        const bossCardId = bossCards[(this.story.riftDepth / 3 - 1) % bossCards.length];
        this.inventory.collectedCards.push(bossCardId);
        if (this.net.connected && this.net.isHost && this.net.peers.size > 0) {
          this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 60, poise: 0, element: 'none', x: 24, y: 98, angle: 0 });
          this.net.broadcastCombat({ type: 'resource_grant', action: 'card', targetId: bossCardId, damage: 1, poise: 0, element: 'none', x: 24, y: 98, angle: 0 });
        }
      }
      // Hades-Style Roguelite Ember Boon Draft between Ashen Rift waves (10 stackable synergies!)
      const allBoons = [
        'boon_twin_bolts',
        'boon_blaze_dash',
        'boon_titan_poise',
        'boon_vampiric',
        'boon_iron_heart',
        'boon_execute_edge',
        'boon_hearth_flask',
        'boon_ember_surge',
        'boon_frost_oil',
        'boon_fire_oil',
      ];
      // Prioritize unowned Boons first (Depth 1-10), then stackable Rank II -> III upgrades (Depth 11-30)!
      const unowned = allBoons.filter((b) => !this.activeRiftBoons.includes(b)).sort(() => Math.random() - 0.5);
      const upgradeable = allBoons
        .filter((b) => {
          const cnt = this.activeRiftBoons.filter((x) => x === b).length;
          return cnt >= 1 && cnt < 3;
        })
        .sort(() => Math.random() - 0.5);
      const draftPool = [...unowned, ...upgradeable];
      this.pendingRiftDraft = draftPool.slice(0, 3);
      this.audio.playQuestChime();
      if (this.pendingRiftDraft.length > 0) {
        this.showToast(`ASHEN RIFT DEPTH ${this.story.riftDepth} CLEARED!${relicMsg} Choose an Ember Boon!`);
        this.openModal('rift');
      } else {
        this.pendingRiftDraft = null;
        this.inventory.embers += 25;
        if (this.net.connected && this.net.isHost) {
          this.net.broadcastCombat({ type: 'resource_grant', action: 'ember', targetId: '', damage: 25, poise: 0, element: 'none', x: 24, y: 98, angle: 0 });
        }
        this.showToast(`ASHEN RIFT DEPTH ${this.story.riftDepth} CLEARED!${relicMsg} All 10 Boons Rank III (+25🔥 Mastery Bonus)!`);
      }
      this.saveNow(true);
    }
  }

  private handlePetModalAction(
    petId: string,
    act: 'pet' | 'feed' | 'train_pow' | 'train_agi' | 'train_foc' | 'activate' | 'station' | 'adopt' | 'spar'
  ): void {
    const pet = this.pets.find((pt) => pt.id === petId);
    if (!pet) return;
    if (act === 'adopt') {
      if (!this.isNearOakhaven()) {
        this.showToast('Return to Pip’s Pen in Oakhaven to adopt Hearth-Kin!');
        return;
      }
      if (this.inventory.embers < 35) {
        this.showToast('Need 35 Embers to befriend (or free their cage in the valley!).');
        return;
      }
      this.inventory.embers -= 35;
      pet.unlocked = true;
      this.audio.playPetHappy(pet.species);
      this.showToast(`${pet.name} joined your Hearth-Kin Pen!`);
    } else if (act === 'pet') {
      const cd = this.petPettingCooldowns.get(pet.id) ?? 0;
      if (cd > 0) {
        this.showToast(`♥ ${pet.name} is still glowing from pets! (Wait ${Math.ceil(cd)}s or feed a Sun-Berry)`);
        return;
      }
      this.petPettingCooldowns.set(pet.id, 30);
      grantPetXp(pet, 10, 10);
      this.audio.playPetHappy(pet.species);
      this.showToast(`♥ ${pet.name} wags happily! (+10 XP, Affection ${pet.affection})`);
    } else if (act === 'feed') {
      if (this.inventory.sunberry < 1) {
        this.showToast('No Sun-Berries left — harvest Oakhaven Farm or forage bushes!');
        return;
      }
      this.inventory.sunberry--;
      const lv = grantPetXp(pet, 28, 18);
      this.audio.playPetHappy(pet.species);
      this.showToast(lv && pet.evolved ? `★ ${pet.name} EVOLVED INTO APEX FORM!` : `${pet.name} gobbled a Sun-Berry! (+28 XP, +18♥)`);
    } else if (act === 'train_pow' || act === 'train_agi' || act === 'train_foc') {
      if (!this.isNearOakhaven()) {
        this.showToast('Return to Pip’s Pen in Oakhaven to train your Hearth-Kin!');
        return;
      }
      const used = pet.drillsThisLevel ?? 0;
      if (used >= 2) {
        this.showToast(`${pet.name} completed 2/2 drills this level — level up or win a Beast Cup to unlock more!`);
        return;
      }
      if (this.inventory.embers < 8) {
        this.showToast('Need 8 Embers for training drill.');
        return;
      }
      this.inventory.embers -= 8;
      pet.drillsThisLevel = used + 1;
      if (act === 'train_pow') pet.power += 3;
      if (act === 'train_agi') pet.agility += 3;
      if (act === 'train_foc') pet.focus += 3;
      grantPetXp(pet, 20, 4);
      this.audio.playQuestChime();
      this.showToast(`Trained ${pet.name}! (${2 - (pet.drillsThisLevel ?? 0)}/2 drills left this level)`);
    } else if (act === 'spar') {
      if (!this.isNearOakhaven()) {
        this.showToast('Return to Pip’s Pen in Oakhaven to enter Beast Sparring!');
        return;
      }
      // Opens REAL playable turn-based Hearth-Kin Beast Sparring Ring!
      this.petBattle = createPetBattle(pet);
      this.audio.playWarHorn();
    } else if (act === 'activate') {
      for (const other of this.pets) other.active = false;
      pet.active = true;
      pet.x = this.players[0].x - 1;
      pet.y = this.players[0].y + 0.6;
      this.audio.playPetHappy(pet.species);
    } else if (act === 'station') {
      pet.stationedAtBase = !pet.stationedAtBase;
      this.audio.playUiClick();
    }
    this.ui.invalidateModal();
    this.saveNow(true);
  }

  private handleBuildDefense(nodeId: string, kind: DefenseKind, requester?: { x: number; y: number }): void {
    if (!this.isNearOakhaven(requester)) {
      this.showToast('Return to Oakhaven to construct defenses!');
      return;
    }
    const node = this.world.defenseNodes.find((n) => n.id === nodeId);
    const def = DEFENSES[kind];
    if (!node) return;
    if (node.kind) {
      this.showToast(`${node.label} already holds a ${DEFENSES[node.kind].name}. Demolish first (+75% refund).`);
      return;
    }
    if (this.net.connected && !this.net.isHost) {
      this.net.broadcastCombat({ type: 'client_defense', targetId: nodeId, action: kind, damage: 0, poise: 0, element: 'none', x: node.x, y: node.y, angle: 0 });
      this.showToast(`Requested ${def.name} at ${node.label}...`);
      return;
    }
    if (this.inventory.wood < def.wood || this.inventory.iron < def.iron || this.inventory.embers < def.embers) {
      this.showToast(`Need ${def.wood} Wood, ${def.iron} Iron, ${def.embers} Embers.`);
      return;
    }
    this.inventory.wood -= def.wood;
    this.inventory.iron -= def.iron;
    this.inventory.embers -= def.embers;
    node.kind = kind;
    node.maxHp = def.maxHp;
    node.hp = def.maxHp;
    node.level = 1;
    node.fortified = false;
    this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
    this.audio.playParry();
    this.showToast(`Built ${def.name} at ${node.label}!`);
    this.ui.invalidateModal();
    this.saveNow(true);
  }

  private handleUpgradeDefense(nodeId: string, requester?: { x: number; y: number }): void {
    if (!this.isNearOakhaven(requester)) {
      this.showToast('Return to Oakhaven to upgrade defenses!');
      return;
    }
    const node = this.world.defenseNodes.find((n) => n.id === nodeId);
    if (!node || !node.kind || node.level >= 3) return;
    if (this.net.connected && !this.net.isHost) {
      this.net.broadcastCombat({ type: 'client_defense', targetId: nodeId, action: 'upgrade', damage: 0, poise: 0, element: 'none', x: node.x, y: node.y, angle: 0 });
      return;
    }
    if (this.inventory.iron < 6 || this.inventory.embers < 18) {
      this.showToast('Need 6 Iron & 18 Embers to upgrade defense.');
      return;
    }
    this.inventory.iron -= 6;
    this.inventory.embers -= 18;
    node.level++;
    node.maxHp = Math.round(DEFENSES[node.kind].maxHp * (1 + (node.level - 1) * 0.45) * (node.fortified ? 1.6 : 1));
    node.hp = node.maxHp;
    this.audio.playQuestChime();
    this.showToast(`Upgraded ${node.label} to Tier ${node.level}!`);
    this.ui.invalidateModal();
    this.saveNow(true);
  }

  private handleDemolishDefense(nodeId: string, requester?: { x: number; y: number }): void {
    if (!this.isNearOakhaven(requester)) {
      this.showToast('Return to Oakhaven to dismantle defenses!');
      return;
    }
    const node = this.world.defenseNodes.find((n) => n.id === nodeId);
    if (!node || !node.kind) return;
    if (this.net.connected && !this.net.isHost) {
      this.net.broadcastCombat({ type: 'client_defense', targetId: nodeId, action: 'demolish', damage: 0, poise: 0, element: 'none', x: node.x, y: node.y, angle: 0 });
      return;
    }
    const def = DEFENSES[node.kind];
    this.inventory.wood += Math.round(def.wood * 0.75);
    this.inventory.iron += Math.round(def.iron * 0.75);
    this.inventory.embers += Math.round(def.embers * 0.75);
    node.kind = null;
    node.hp = 0;
    node.level = 1;
    node.fortified = false;
    this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
    this.audio.playUiClick();
    this.showToast(`Demolished ${node.label} (+75% materials refunded).`);
    this.ui.invalidateModal();
    this.saveNow(true);
  }

  private launchSiege(endless: boolean, requester?: { x: number; y: number }): void {
    if (!this.isNearOakhaven(requester)) {
      this.showToast('Return to Oakhaven Hearthfire to sound the Siege Horn!');
      return;
    }
    if (this.net.connected && !this.net.isHost) {
      this.net.broadcastCombat({ type: 'client_siege', targetId: '', action: endless ? 'endless' : 'story', damage: 0, poise: 0, element: 'none', x: 64, y: 64, angle: 0 });
      return;
    }
    if (this.pvp.active) this.endPvpMatch();
    this.openModal(null);
    this.bossBarkText = '';
    this.bossBarkTimer = 0;
    this.hearthHp = this.hearthMaxHp;
    this.players.forEach((p, i) => {
      p.x = 64 + i;
      p.y = 66;
    });
    this.snapCameraToPlayers();
    this.story.siegeTriggered = true;
    this.story.siegeActive = true;
    this.story.siegeWave = endless ? this.story.endlessSiegeBest + 1 : 1;
    this.audio.playWarHorn();
    spawnSiegeWave(this.makeCombatContext(), this.story, this.story.siegeWave, endless);
  }

  private handleCardPlacement(cellIdx: number): void {
    if (!this.cardMatch || this.cardMatch.finished) return;
    if (this.cardMatch.mode === 'ai' && this.cardMatch.turn === 1) return;
    if (this.cardMatch.mode === 'online_pvp' && this.cardMatch.awaitingDeckSync) {
      this.showToast('Syncing online friend’s crafted deck...');
      return;
    }
    if (this.cardMatch.mode === 'online_pvp' && this.cardMatch.turn !== (this.cardMatch.localSide ?? 0)) {
      this.showToast('Waiting for your online friend’s move...');
      return;
    }
    const handIdx = this.cardMatch.selectedHandIdx;
    if (placeSigilCard(this.cardMatch, cellIdx, handIdx)) {
      if (this.cardMatch.mode === 'online_pvp' && this.net.connected) {
        this.net.broadcastCombat({ type: 'card_move', targetId: '', damage: cellIdx, poise: handIdx, element: 'none', x: 64, y: 64, angle: 0 });
      }
      if ((this.cardMatch.lastFlipCount ?? 0) >= 2) this.audio.playCardCombo(this.cardMatch.lastFlipCount!);
      else this.audio.playCardFlip();
      this.checkCardMatchEnd();
      this.ui.invalidateModal();
    }
  }

  private checkCardMatchEnd(): void {
    if (!this.cardMatch || !this.cardMatch.finished) return;
    if (this.cardMatch.mode === 'local2p' || this.cardMatch.mode === 'online_pvp') {
      this.cardMatch.prizeChoices = [];
      this.cardMatch.prizeClaimed = true;
      const localWon =
        this.cardMatch.mode === 'local2p'
          ? this.cardMatch.winner !== 'draw'
          : this.cardMatch.winner === (this.cardMatch.localSide ?? 0);
      if (localWon) this.audio.playQuestChime();
      else this.audio.playCardFlip();
      return;
    }
    if (this.cardMatch.winner === 0) {
      this.story.cardWins++;
      const sdBonus = this.cardMatch.isSuddenDeath ? 10 : 0;
      this.inventory.embers += 18 + sdBonus;
      if (sdBonus > 0) this.showToast('⚡ SUDDEN DEATH VICTORY! +28 Embers & choose 1 Prize Slate!');
      if (this.cardMatch.rewardCardId) this.inventory.collectedCards.push(this.cardMatch.rewardCardId);
      this.audio.playQuestChime();
      this.saveNow(true);
    }
  }

  private clearArenaTransientEffects(): void {
    this.hazards.length = 0;
    this.projectiles.length = 0;
    this.slashes.length = 0;
    this.texts.length = 0;
    this.lastPvpAttackerIds.clear();
  }

  private respawnCrucibleBarrels(): void {
    // Clean any previous Stage 4 Glacial Quench Urns before respawning round props
    this.world.props = this.world.props.filter((pr) => pr.tag !== 'quench_urn');
    const spots: Array<[string, number, number]> = [
      ['arena_oil_1', CRUCIBLE_CENTER.x - 3, CRUCIBLE_CENTER.y + 3],
      ['arena_oil_2', CRUCIBLE_CENTER.x + 3, CRUCIBLE_CENTER.y - 3],
    ];
    if (this.pvp.modifier === 'oil_chaos') {
      spots.push(
        ['arena_oil_3', CRUCIBLE_CENTER.x - 3, CRUCIBLE_CENTER.y - 3],
        ['arena_oil_4', CRUCIBLE_CENTER.x + 3, CRUCIBLE_CENTER.y + 3],
        ['arena_oil_5', CRUCIBLE_CENTER.x, CRUCIBLE_CENTER.y - 3.6],
        ['arena_oil_6', CRUCIBLE_CENTER.x, CRUCIBLE_CENTER.y + 3.6]
      );
    }
    // Purge respawned arena barrel/quench IDs from removedPropIds so WebRTC Host world sync NEVER re-deletes fresh round props!
    const respawnedIds = new Set(spots.map(([id]) => id));
    respawnedIds.add('arena_quench_1');
    respawnedIds.add('arena_quench_2');
    this.removedPropIds = this.removedPropIds.filter((rid) => !respawnedIds.has(rid));
    for (const [id, x, y] of spots) {
      if (!this.world.props.some((pr) => pr.id === id)) {
        this.world.props.push({ id, kind: 'oilbarrel', x, y, solid: true, radius: 0.5, hp: 1 });
      }
    }
    // Boss Rush Stage 4 (Vesper, Cinder-Architect): spawn 2 smashable Glacial Quench Urns so ANY weapon loadout can quench Vesper's Phase 2 Shield!
    if (this.pvp.active && this.pvp.mode === 'boss_rush' && (this.pvp.bossRushStage ?? 0) === 3) {
      this.world.props.push(
        { id: 'arena_quench_1', kind: 'oilbarrel', tag: 'quench_urn', x: CRUCIBLE_CENTER.x - 3.8, y: CRUCIBLE_CENTER.y, solid: true, radius: 0.48, hp: 1 },
        { id: 'arena_quench_2', kind: 'oilbarrel', tag: 'quench_urn', x: CRUCIBLE_CENTER.x + 3.8, y: CRUCIBLE_CENTER.y, solid: true, radius: 0.48, hp: 1 }
      );
    }
  }

  private spawnPvpRoundBots(): void {
    const primary = spawnPvpChampion(this.pvp.championId, 0);
    this.world.enemies.push(primary);
    // Balanced 2v2 Co-op Tag Team: pick a guaranteed DISTINCT valid champion with a unique ID!
    if (this.players.length >= 2) {
      const pool = ['champ_nyx', 'champ_orla', 'champ_vex', 'champ_aldric'].filter((id) => id !== this.pvp.championId);
      const partnerId = pool[(this.pvp.round - 1) % pool.length];
      const partner = spawnPvpChampion(partnerId, 1);
      primary.x = CRUCIBLE_CENTER.x + 3.6;
      primary.y = CRUCIBLE_CENTER.y - 2.1;
      primary.homeX = primary.x;
      primary.homeY = primary.y;
      partner.x = CRUCIBLE_CENTER.x + 3.6;
      partner.y = CRUCIBLE_CENTER.y + 2.3;
      partner.homeX = partner.x;
      partner.homeY = partner.y;
      this.world.enemies.push(partner);
    }
  }

  private computeAiPartnerInput(p: PlayerEntity, dt: number): PlayerInputState {
    const out: PlayerInputState = {
      moveX: 0,
      moveY: 0,
      aimX: p.facingX,
      aimY: p.facingY,
      hasAimVector: false,
      attackBuffer: 0,
      heavyBuffer: 0,
      chargeReleaseBuffer: 0,
      attackHeld: false,
      attackChargeTime: 0,
      attackReleased: false,
      dashBuffer: 0,
      parryBuffer: 0,
      skillBuffer: 0,
      interactBuffer: 0,
      swapBuffer: 0,
      potionBuffer: 0,
      petBuffer: 0,
    };
    const lead = this.players[0];
    // Priority #1 for Co-op Partner AI: use bounded A* pathfinding to sprint around pillars/waterwheels & REKINDLE downed teammates!
    const downedAlly = this.players.find((o) => o.id !== p.id && o.team === p.team && o.state === 'downed');
    if (downedAlly) {
      const dDown = dist(p.x, p.y, downedAlly.x, downedAlly.y);
      if (dDown > 1.25) {
        let stepX = downedAlly.x;
        let stepY = downedAlly.y;
        if (dDown > 2.6) {
          let cache = this.aiPartnerPaths.get(p.slot);
          if (!cache || cache.timer <= 0 || cache.path.length === 0) {
            cache = { path: findGridPath(this.navGrid, p.x, p.y, downedAlly.x, downedAlly.y, { ignoreBarricades: true, maxNodes: 500 }), timer: 0.4 };
            this.aiPartnerPaths.set(p.slot, cache);
          } else {
            cache.timer -= dt;
            while (cache.path.length > 0 && dist(p.x, p.y, cache.path[0].x, cache.path[0].y) < 0.72) cache.path.shift();
          }
          if (cache.path.length > 0) {
            stepX = cache.path[0].x;
            stepY = cache.path[0].y;
          }
        }
        const dx = stepX - p.x;
        const dy = stepY - p.y;
        const sx = dx - dy;
        const sy = dx + dy;
        const slen = Math.hypot(sx, sy) || 1;
        out.moveX = sx / slen;
        out.moveY = sy / slen;
        if (dDown > 3.5 && p.dashCooldown <= 0 && p.stamina >= 25) out.dashBuffer = 0.12;
      }
      return out;
    }
    let nearest: { x: number; y: number; aiState?: string; telegraphRadius?: number; status?: EnemyEntity['status'] } | null = null;
    let bestD = 12.5;
    for (const e of this.world.enemies) {
      if (e.hp <= 0 || e.isWildlife || e.team === p.team || e.submerged) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        nearest = e;
      }
    }
    if (this.pvp.active && this.pvp.mode !== 'ai_duel') {
      for (const opp of this.players) {
        if (opp.id === p.id || opp.team === p.team || opp.state === 'downed') continue;
        const d = dist(p.x, p.y, opp.x, opp.y);
        if (d < bestD) {
          bestD = d;
          nearest = { x: opp.x, y: opp.y, aiState: opp.state === 'attack' ? 'windup' : 'idle', telegraphRadius: 2.2 };
        }
      }
    }
    if (p.hp < p.maxHp * 0.45 && p.potions > 0) out.potionBuffer = 0.1;
    if (nearest) {
      const dx = nearest.x - p.x;
      const dy = nearest.y - p.y;
      // Convert world delta to screen-space input vector (inverse of screenDirToWorldDir: sx = dx - dy, sy = dx + dy)
      const sx = dx - dy;
      const sy = dx + dy;
      const slen = Math.hypot(sx, sy) || 1;
      out.aimX = sx / slen;
      out.aimY = sy / slen;
      out.hasAimVector = true;
      // Smart Co-op Elemental Synergy weapon swap (swap to Storm-Sling vs Wet foes or Ember-Knives vs Oiled foes!)
      if (nearest.status && p.state === 'idle' && Math.random() < dt * 2.4) {
        const curW = p.loadout[p.weaponIndex];
        const altW = p.loadout[p.weaponIndex === 0 ? 1 : 0];
        if ((nearest.status.wet > 0 && curW !== 'stormsling' && altW === 'stormsling') || (nearest.status.oiled > 0 && curW !== 'emberknives' && altW === 'emberknives')) {
          out.swapBuffer = 0.12;
        }
      }
      const desiredRange = p.loadout[p.weaponIndex] === 'stormsling' ? 5.2 : 1.75;
      const hasTargetLos = hasMeleeLineOfSight(this.world.tiles, p.x, p.y, nearest.x, nearest.y, this.world.props);
      // If separated from lead behind a palisade/wall during a boss fight for >1.4s, warp safely inside the arena!
      if (!this.pvp.active && lead && this.findActiveBoss() && !hasMeleeLineOfSight(this.world.tiles, p.x, p.y, lead.x, lead.y, this.world.props)) {
        this.aiPartnerStuckTimers[p.slot] = (this.aiPartnerStuckTimers[p.slot] ?? 0) + dt;
        if (this.aiPartnerStuckTimers[p.slot] > 1.4) {
          this.aiPartnerStuckTimers[p.slot] = 0;
          this.teleportPartnerSafelyNear(p, lead);
        }
      } else {
        this.aiPartnerStuckTimers[p.slot] = 0;
      }

      if (hasTargetLos && nearest.aiState === 'windup' && bestD < (nearest.telegraphRadius ?? 2.2) + 0.9) {
        if (bestD < 2.6 && p.parryCooldown <= 0 && p.stamina >= 15 && Math.random() < 0.35) {
          // Clutch directional Sekiro Parry against close melee windups!
          out.parryBuffer = 0.14;
        } else if (p.dashCooldown <= 0 && p.stamina >= 18) {
          // Evade boss/enemy telegraphs sideways!
          out.moveX = -out.aimY;
          out.moveY = out.aimX;
          out.dashBuffer = 0.12;
        }
      } else if (!hasTargetLos || bestD > desiredRange + 0.35) {
        // Real A* Pathfinding around palisades/walls/moats whenever LOS is blocked OR distance > desiredRange!
        let stepX = nearest.x;
        let stepY = nearest.y;
        const blockedDirect = !hasTargetLos || bestD > 5.0;
        if (blockedDirect) {
          let cache = this.aiPartnerPaths.get(p.slot);
          if (!cache || cache.timer <= 0 || cache.path.length === 0) {
            const path = findGridPath(this.navGrid, p.x, p.y, nearest.x, nearest.y, { ignoreBarricades: true, maxNodes: 650 });
            cache = { path, timer: 0.45 };
            this.aiPartnerPaths.set(p.slot, cache);
          } else {
            cache.timer -= dt;
            while (cache.path.length > 0 && dist(p.x, p.y, cache.path[0].x, cache.path[0].y) < 0.75) {
              cache.path.shift();
            }
          }
          if (cache.path.length > 0) {
            stepX = cache.path[0].x;
            stepY = cache.path[0].y;
          }
        }
        const pdx = stepX - p.x;
        const pdy = stepY - p.y;
        const psx = pdx - pdy;
        const psy = pdx + pdy;
        const pslen = Math.hypot(psx, psy) || 1;
        out.moveX = psx / pslen;
        out.moveY = psy / pslen;
      } else if (bestD < desiredRange - 1.2) {
        out.moveX = -out.aimX;
        out.moveY = -out.aimY;
      } else {
        // Flank smoothly around target
        const orbit = Math.sin(this.clock.elapsed * 1.4 + p.slot) >= 0 ? 1 : -1;
        out.moveX = -out.aimY * 0.55 * orbit;
        out.moveY = out.aimX * 0.55 * orbit;
      }
      if (hasTargetLos && bestD <= desiredRange + 1.4) {
        if (nearest.aiState === 'staggered' && p.stamina >= 24 && Math.random() < dt * 4.5) {
          // Punish staggered enemies & bosses with Charged Heavy finishers!
          out.heavyBuffer = 0.14;
        } else if (p.energy >= 25 && p.skillCooldown <= 0 && Math.random() < dt * 2.2) {
          out.skillBuffer = 0.12;
        } else if (p.stamina >= 18 && Math.random() < dt * 5.2) {
          out.attackBuffer = 0.12;
        }
      }
      // Step clear of burning ground hazards instead of standing in fire!
      const standingInFire = this.hazards.find((h) => h.kind === 'fire' && h.team !== p.team && dist(p.x, p.y, h.x, h.y) <= h.radius + 0.4);
      if (standingInFire) {
        const dx = p.x - standingInFire.x;
        const dy = p.y - standingInFire.y;
        const sx = dx - dy;
        const sy = dx + dy;
        const slen = Math.hypot(sx, sy) || 1;
        out.moveX = sx / slen;
        out.moveY = sy / slen;
      }
    } else if (!this.pvp.active && lead) {
      const dLead = dist(p.x, p.y, lead.x, lead.y);
      if (dLead > 9.2) {
        this.teleportPartnerSafelyNear(p, lead);
      } else if (dLead > 3.0) {
        const dx = lead.x - p.x;
        const dy = lead.y - p.y;
        const sx = dx - dy;
        const sy = dx + dy;
        const slen = Math.hypot(sx, sy) || 1;
        // Subtle lateral weave prevents snagging dead-center on roadside lore stones or trees!
        const weave = Math.sin(this.clock.elapsed * 2.2) * 0.25;
        out.moveX = sx / slen - (sy / slen) * weave;
        out.moveY = sy / slen + (sx / slen) * weave;
      }
    }
    // Even if engaged with a stray roadside foe, rejoin immediately if P1 rushed ahead into a boss arena (prevents palisade snagging!)
    const inBossFight = Boolean(this.findActiveBoss());
    const rejoinDist = inBossFight ? 8.2 : 12.0;
    if (!this.pvp.active && lead && dist(p.x, p.y, lead.x, lead.y) > rejoinDist) {
      this.teleportPartnerSafelyNear(p, lead);
    }
    return out;
  }

  private teleportPartnerSafelyNear(p: PlayerEntity, lead: { x: number; y: number }): void {
    const offsets = [
      [1.25, 0.85],
      [-1.25, 0.85],
      [0.85, -1.25],
      [-0.85, -1.25],
      [0, 0],
    ];
    for (const [ox, oy] of offsets) {
      const cx = clamp(lead.x + ox, 2, WORLD_SIZE - 3);
      const cy = clamp(lead.y + oy, 2, WORLD_SIZE - 3);
      const tile = this.world.tiles[Math.floor(cy) * WORLD_SIZE + Math.floor(cx)];
      if (tile !== 'wall' && tile !== 'palisade' && tile !== 'magma') {
        p.x = cx;
        p.y = cy;
        break;
      }
    }
    spawnBurstParticles(this.particles, p.x, p.y, '#7db0eb', 8, 2.0, true);
  }

  private updateLivingSiegeNpcs(ctx: CombatContext, dt: number): void {
    for (const [id, cd] of this.npcSiegeCooldowns.entries()) {
      this.npcSiegeCooldowns.set(id, Math.max(0, cd - dt));
    }
    for (const npc of this.world.npcs) {
      if ((this.npcSiegeCooldowns.get(npc.id) ?? 0) > 0) continue;
      if (npc.id === 'npc_bram') {
        const raider = this.world.enemies.find((e) => e.hp > 0 && e.isRaider && dist(npc.x, npc.y, e.x, e.y) <= 3.6);
        if (raider) {
          this.npcSiegeCooldowns.set(npc.id, 1.55);
          const ang = Math.atan2(raider.y - npc.y, raider.x - npc.x);
          this.slashes.push({ x: npc.x, y: npc.y, angle: ang, arc: 2.0, radius: 2.6, color: '#ff9c2a', life: 0.2, maxLife: 0.2 });
          const npcMult = 1 + Math.max(0, (this.inventory.hearthLevel ?? 1) - 1) * 0.35;
          damageEnemy(ctx, raider, Math.round(22 * npcMult), Math.round(42 * npcMult), 'fire', Math.cos(ang) * 4.5, Math.sin(ang) * 4.5, null);
          this.audio.playGuardClank(stereoPan(ctx, npc.x, npc.y));
          spawnBurstParticles(this.particles, raider.x, raider.y, '#ff9c2a', 10, 2.4, true);
        }
      } else if (npc.id === 'npc_orin') {
        const nearbyRaider = this.world.enemies.find((e) => e.hp > 0 && e.isRaider && dist(npc.x, npc.y, e.x, e.y) <= 6.2);
        const woundedPlayer = this.players.find((pl) => pl.state !== 'downed' && pl.hp < pl.maxHp && dist(npc.x, npc.y, pl.x, pl.y) <= 7.5);
        if (nearbyRaider || woundedPlayer) {
          this.npcSiegeCooldowns.set(npc.id, 4.4);
          const npcMult = 1 + Math.max(0, (this.inventory.hearthLevel ?? 1) - 1) * 0.35;
          if (woundedPlayer) {
            const healAmt = Math.round(12 * npcMult);
            woundedPlayer.hp = Math.min(woundedPlayer.maxHp, woundedPlayer.hp + healAmt);
            if (woundedPlayer.isRemote && this.net.connected) {
              this.net.broadcastCombat({ type: 'party_buff', targetId: woundedPlayer.id, action: 'heal', damage: healAmt, poise: 0, element: 'none', x: npc.x, y: npc.y, angle: 0 });
            }
            spawnBurstParticles(this.particles, woundedPlayer.x, woundedPlayer.y, '#ffe27a', 8, 1.6, true);
          }
          if (nearbyRaider) {
            nearbyRaider.status.frosted = Math.max(nearbyRaider.status.frosted, 2.5 * npcMult);
            spawnBurstParticles(this.particles, nearbyRaider.x, nearbyRaider.y, '#96e8ff', 8, 1.6, true);
          }
        }
      } else if (npc.id === 'npc_pip') {
        const activePet = this.pets.find((pt) => pt.unlocked && pt.active);
        if (activePet && dist(npc.x, npc.y, activePet.x, activePet.y) <= 9) {
          this.npcSiegeCooldowns.set(npc.id, 6.0);
          activePet.abilityCooldown = Math.max(0, activePet.abilityCooldown - 2.0);
          spawnBurstParticles(this.particles, activePet.x, activePet.y, '#ff94a8', 6, 1.4, true);
        }
      }
    }
  }

  private startBossRushTrial(): void {
    if (this.net.connected && !this.net.isHost) {
      this.net.broadcastCombat({ type: 'client_pvp', targetId: '', action: 'boss_rush', damage: 0, poise: 0, element: this.pvp.modifier, x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
      this.openModal(null);
      this.showToast('Requested Host to launch Trial of Four Hearths (Boss Rush)!');
      return;
    }
    this.pvp.savedPositions = this.players.map((p) => ({ id: p.id, x: p.x, y: p.y }));
    this.pvp.active = true;
    this.pvp.mode = 'boss_rush';
    this.pvp.bossRushStage = 0;
    this.pvp.bossRushTime = 0;
    this.pvp.countdown = 1.6;
    this.pvp.suddenDeathTimer = 0;
    this.pvp.scores = [0, 0, 0, 0];
    this.pvpMatchBaselines = {
      parries: this.story.parriesCount ?? 0,
      shadowSteps: this.story.shadowStepsCount ?? 0,
      synergies: this.story.coopSynergiesCount ?? 0,
    };
    this.bossBarkText = '';
    this.bossBarkTimer = 0;
    this.clearArenaTransientEffects();
    this.world.enemies = this.world.enemies.filter((e) => !e.isPvpBot);
    this.respawnCrucibleBarrels();
    for (const pl of this.players) {
      pl.pvpScore = 0;
      this.recomputePlayerDerivedStats(pl, true);
      pl.potions = Math.max(pl.potions, pl.maxPotions);
    }
    setupPvpPositions(this.players, 'boss_rush');
    if (this.net.connected && this.net.peers.size > 0) {
      this.net.broadcastCombat({ type: 'pvp_start', targetId: 'online', action: 'boss_rush', damage: 0, poise: 0, element: this.pvp.modifier, x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
    }
    this.world.enemies.push(spawnBossRushBoss(0));
    this.snapCameraToPlayers();
    this.openModal(null);
    this.audio.playWarHorn();
    this.showToast('🔥 TRIAL OF FOUR HEARTHS — Boss 1/4: Mire-Matriarch!');
  }

  private startPvpMatch(mode: 'ai_duel' | 'local_pvp', champId?: string): void {
    if (this.net.connected && !this.net.isHost) {
      this.net.broadcastCombat({ type: 'client_pvp', targetId: champId ?? 'champ_aldric', action: mode, damage: 0, poise: 0, element: this.pvp.modifier, x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
      this.openModal(null);
      this.showToast('Requested Host to start Crucible Arena match!');
      return;
    }
    const isOnlinePvp = mode === 'local_pvp' && this.net.connected && this.net.peers.size > 0;
    if (mode === 'local_pvp' && !isOnlinePvp && this.players.length < 2) {
      this.addLocalCoopPlayer();
    }
    this.pvp.savedPositions = this.players.map((p) => ({ id: p.id, x: p.x, y: p.y }));
    this.pvp.active = true;
    this.pvp.mode = mode;
    this.pvpMatchBaselines = {
      parries: this.story.parriesCount ?? 0,
      shadowSteps: this.story.shadowStepsCount ?? 0,
      synergies: this.story.coopSynergiesCount ?? 0,
    };
    for (const pl of this.players) {
      pl.pvpScore = 0;
      this.recomputePlayerDerivedStats(pl, true);
      pl.stamina = pl.maxStamina;
      pl.energy = 50;
    }
    this.pvp.championId = champId ?? 'champ_aldric';
    this.pvp.round = 1;
    this.pvp.countdown = 1.6;
    this.pvp.suddenDeathTimer = 0;
    this.pvp.scores = [0, 0, 0, 0];
    this.bossBarkText = '';
    this.bossBarkTimer = 0;
    this.clearArenaTransientEffects();
    this.world.enemies = this.world.enemies.filter((e) => !e.isPvpBot);
    this.respawnCrucibleBarrels();
    const isOnlineCoopDuel = mode === 'ai_duel' && this.net.connected && this.net.peers.size > 0;
    if (isOnlinePvp) {
      const localWardens = this.players.filter((pl) => !pl.isRemote);
      localWardens.forEach((lw, idx) => {
        lw.team = 0;
        lw.x = CRUCIBLE_CENTER.x - 3.5;
        lw.y = CRUCIBLE_CENTER.y + (idx === 0 ? 0 : idx % 2 === 1 ? 1.5 : -1.5);
        lw.hp = lw.maxHp;
        lw.state = 'idle';
      });
      this.net.broadcastCombat({ type: 'pvp_start', targetId: 'online', action: 'local_pvp', damage: 0, poise: 0, element: this.pvp.modifier, x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
    } else {
      setupPvpPositions(this.players, mode);
      if (isOnlineCoopDuel) {
        this.net.broadcastCombat({ type: 'pvp_start', targetId: this.pvp.championId || 'online', action: 'ai_duel', damage: 0, poise: 0, element: this.pvp.modifier, x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y, angle: 0 });
      }
    }
    this.snapCameraToPlayers();
    if (mode === 'ai_duel') {
      this.spawnPvpRoundBots();
    }
    this.openModal(null);
    this.audio.playWarHorn();
    this.showToast(mode === 'ai_duel' ? 'CRUCIBLE DUEL — READY!' : isOnlinePvp ? 'ONLINE CRUCIBLE PVP — READY!' : 'CRUCIBLE HUMAN PVP — READY!');
  }

  private endPvpMatch(
    fromNet = false,
    resultToast?: string,
    summary?: KindlefellGame['lastPvpSummary'],
    bossRushClearSecs = 0,
    winnerTeam?: number
  ): void {
    this.pvp.active = false;
    this.pvp.countdown = 0;
    if (!resultToast) {
      this.toastText = '';
      this.toastTimer = 0;
    }
    const enrichedSummary: KindlefellGame['lastPvpSummary'] = summary
      ? {
          ...summary,
          matchParries: summary.matchParries ?? Math.max(0, (this.story.parriesCount ?? 0) - this.pvpMatchBaselines.parries),
          matchShadowSteps: summary.matchShadowSteps ?? Math.max(0, (this.story.shadowStepsCount ?? 0) - this.pvpMatchBaselines.shadowSteps),
          matchSynergies: summary.matchSynergies ?? Math.max(0, (this.story.coopSynergiesCount ?? 0) - this.pvpMatchBaselines.synergies),
          wardenScores:
            summary.wardenScores ??
            this.players.slice(0, 4).map((pl) => ({
              name: pl.name,
              weapon: WEAPONS[pl.loadout[pl.weaponIndex]].name,
              kos: pl.pvpScore,
              rounds: this.pvp.scores[pl.team] ?? 0,
            })),
        }
      : null;
    if (!fromNet && this.net.connected && this.net.peers.size > 0) {
      const coopWin = Boolean(enrichedSummary?.won && (enrichedSummary.mode === 'boss_rush' || enrichedSummary.mode === 'ai_duel'));
      const payload = enrichedSummary
        ? JSON.stringify({ toast: resultToast, summary: enrichedSummary, coopWin, winnerTeam })
        : resultToast;
      this.net.broadcastCombat({
        type: 'pvp_end',
        targetId: 'online',
        action: payload,
        damage: bossRushClearSecs,
        poise: coopWin ? 1 : 0,
        element: 'none',
        x: 0,
        y: 0,
        angle: 0,
      });
    }
    this.world.props = this.world.props.filter((pr) => pr.tag !== 'quench_urn');
    this.world.enemies = this.world.enemies.filter((e) => !e.isPvpBot);
    for (const p of this.players) {
      p.team = 0;
      this.recomputePlayerDerivedStats(p, true);
      p.state = 'idle';
      const saved = this.pvp.savedPositions.find((s) => s.id === p.id);
      if (saved) {
        p.x = saved.x;
        p.y = saved.y;
      } else {
        p.x = 66;
        p.y = 67.5;
      }
    }
    this.snapCameraToPlayers();
    if (enrichedSummary) {
      this.lastPvpSummary = enrichedSummary;
      this.input.uiEvents.length = 0;
      this.modal = 'pvp_result';
    }
    this.ui.invalidateModal();
    if (resultToast) {
      this.showToast(resultToast);
      this.toastTimer = 5.4;
    }
  }

  private launchAshenRift(): void {
    if (this.net.connected && !this.net.isHost) {
      this.net.broadcastCombat({ type: 'client_rift', targetId: '', damage: 0, poise: 0, element: 'none', x: 24, y: 99, angle: 0 });
      this.openModal(null);
      this.showToast('Requesting Host to unseal the Ashen Rift...');
      return;
    }
    if (!this.story.barrowUnlocked) {
      this.showToast('Vanquish the Barrow Revenant first to unseal the Ashen Rift!');
      return;
    }
    if (this.pvp.active) this.endPvpMatch();
    // Clear any leftover Rift foes/hazards before unsealing the new Depth so waves never double-stack!
    this.world.enemies = this.world.enemies.filter((e) => !e.isRift);
    const depth = this.story.riftDepth + 1;
    this.openModal(null);
    this.players.forEach((p, i) => {
      p.x = 24 + i;
      p.y = 99;
      p.hp = p.maxHp;
    });
    this.snapCameraToPlayers();

    // Shuffle 1-2 live Hades/Diablo Rift Mutators per delve (never repeating the exact prior combination!)
    const allMuts: RiftMutatorId[] = ['mut_storm_squall', 'mut_oil_seep', 'mut_volatile', 'mut_ash_haste'];
    const mutCount = depth >= 3 ? 2 : 1;
    let chosen: RiftMutatorId[] = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      const poolM = [...allMuts];
      for (let i = poolM.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [poolM[i], poolM[j]] = [poolM[j], poolM[i]];
      }
      chosen = poolM.slice(0, mutCount);
      if (chosen.join(',') !== this.activeRiftMutators.join(',')) break;
    }
    this.activeRiftMutators = chosen;
    this.riftMutatorRefreshTimer = 12;
    const chem = this.makeCombatContext().chem;
    if (chosen.includes('mut_storm_squall')) {
      for (const [hx, hy] of [[21, 101], [27, 101], [24, 105]]) spawnHazard(chem, hx, hy, 2.3, 'water', 28, -1);
    }
    if (chosen.includes('mut_oil_seep')) {
      for (const [hx, hy] of [[21, 104], [27, 104]]) spawnHazard(chem, hx, hy, 2.1, 'oil', 28, -1);
    }

    const pool = ['spectral', 'flanker', 'arbalest', 'acolyte', 'cinder_golem', 'ash_slinger', 'silt_spitter', 'slag_hound'] as const;
    const affixes: Array<'molten' | 'frost_warded' | 'storm_linked'> = ['molten', 'frost_warded', 'storm_linked'];
    const hasteMult = chosen.includes('mut_ash_haste') ? 1.18 : 1.0;
    const count = 4 + depth;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const en = createEnemy(pool[i % pool.length], 24 + Math.cos(a) * 6, 102 + Math.sin(a) * 6, `sq_rift_${depth}`, {
        isRift: true,
        scale: 1 + depth * 0.22,
      });
      en.speed *= hasteMult;
      if (i < 2) {
        const aff = affixes[(depth + i) % affixes.length];
        en.eliteAffix = aff;
        en.maxHp = Math.round(en.maxHp * 1.32);
        en.hp = en.maxHp;
        const prefix = aff === 'molten' ? 'Molten' : aff === 'frost_warded' ? 'Frost-Warded' : 'Storm-Linked';
        en.name = `${prefix} ${en.name}`;
      }
      this.world.enemies.push(en);
    }
    if (depth % 3 === 0) {
      // Rotate Empowered Multi-Phase Rift Echoes of ALL 4 bespoke chapter bosses!
      const echoKinds: Array<{ kind: EnemyEntity['kind']; label: string }> = [
        { kind: 'boss_matriarch', label: 'Rift Echo: Mire-Matriarch' },
        { kind: 'boss_vaelen', label: 'Rift Echo: Captain Vaelen' },
        { kind: 'boss_revenant', label: 'Rift Echo: Barrow Revenant' },
        { kind: 'boss_vesper', label: 'Rift Echo: Architect Vesper' },
      ];
      const pick = echoKinds[(Math.floor(depth / 3) - 1) % echoKinds.length];
      const overlord = createEnemy(pick.kind, 24, 104, `sq_rift_boss_${depth}`, { isRift: true, scale: 1.18 + depth * 0.12 });
      overlord.name = `${pick.label} (D${depth})`;
      overlord.isBoss = true;
      overlord.speed *= hasteMult;
      this.world.enemies.push(overlord);
    }
    const mutLabels = chosen.map((id) => RIFT_MUTATORS[id].name).join(' · ');
    if (this.net.connected && this.net.isHost) {
      this.net.broadcastCombat({ type: 'ping', targetId: 'rift', action: `★ ASHEN RIFT D${depth}!`, damage: depth, poise: 0, element: 'none', x: 24, y: 99, angle: 0 });
    }
    this.audio.playWarHorn();
    this.showToast(`ASHEN RIFT DEPTH ${depth} — ${mutLabels}!`);
  }

  completeChapterOne(choice: 'rekindle' | 'cinder_crown'): void {
    // Cleanly halt any active Dusk-Tide Siege or boss bark so the Chapter I Finale is serene & unobstructed!
    this.story.siegeActive = false;
    this.world.enemies = this.world.enemies.filter((e) => !e.isRaider);
    this.bossBarkText = '';
    this.bossBarkTimer = 0;
    this.toastText = '';
    this.toastTimer = 0;
    const alreadyCompleted = this.story.storyCompleted;
    this.story.vesperDefeated = true;
    this.story.storyCompleted = true;
    this.story.endingChoice = choice;
    if (!alreadyCompleted) {
      if (choice === 'rekindle') {
        this.inventory.embers += 100;
        this.dayPhase = 0.28;
        // Grant the real persistent Golden Hearth Blessing (+20 Max HP, +1 Max Flask, +12% stamina regen)!
        for (const pl of this.players) this.recomputePlayerDerivedStats(pl, true);
      } else {
        this.inventory.embers += 120;
        this.inventory.unlockedRunes = Object.keys(RUNES) as RuneId[];
      }
    }
    this.audio.setMood('victory');
    this.audio.playQuestChime();
    this.saveNow(true);
    this.input.uiEvents.length = 0;
    this.modal = 'ending';
    this.ui.invalidateModal();
    window.dispatchEvent(new CustomEvent(`${GAME_ID}:story-complete`, { detail: { endingChoice: choice } }));
  }

  private updateMusicAndAmbience(): void {
    const p0 = this.players[0];
    const biome = getBiomeAt(p0.x, p0.y);
    this.audio.setReverbEnvironment(biome);
    const hasActiveRift = this.world.enemies.some((e) => e.isRift && e.hp > 0);
    this.audio.setAmbientZone(
      hasActiveRift && this.activeRiftMutators.includes('mut_storm_squall')
        ? 'rain'
        : this.valleyWeatherMode === 'rain' && !this.pvp.active && !this.story.siegeActive && (biome === 'oakhaven' || biome === 'birchwoods')
          ? 'rain'
          : this.valleyWeatherMode === 'gust' && !this.pvp.active && !this.story.siegeActive && (biome === 'oakhaven' || biome === 'birchwoods')
            ? 'gust'
            : biome === 'oakhaven'
              ? 'hearth'
              : biome === 'kiln' || hasActiveRift
                ? 'kiln'
                : biome === 'mill' && !this.story.millPurified
                  ? 'rain'
                  : 'woods'
    );

    const boss = this.findActiveBoss();
    if (boss) {
      this.audio.setMood(boss.phase === 2 ? 'boss_p2' : 'boss');
      return;
    }
    const fighting = this.world.enemies.some((e) => e.hp > 0 && !e.isWildlife && dist(p0.x, p0.y, e.x, e.y) < 10.5);
    this.audio.setSiegeIntensity(this.story.siegeActive ? Math.max(1, this.story.siegeWave) : 0);
    if (fighting || this.story.siegeActive || this.pvp.active) {
      this.audio.setMood('combat');
    } else if (biome === 'oakhaven') {
      this.audio.setMood('hearth');
    } else if (biome === 'mill' || biome === 'thornwatch' || biome === 'barrow' || biome === 'kiln') {
      this.audio.setMood(biome);
    } else {
      this.audio.setMood('explore');
    }
  }

  private findActiveBoss(): EnemyEntity | null {
    const p0 = this.players[0];
    let best: EnemyEntity | null = null;
    let bestD = 18;
    for (const e of this.world.enemies) {
      if (!e.isBoss || e.hp <= 0) continue;
      const d = dist(p0.x, p0.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private renderFrame(): void {
    const p0 = this.players[0];
    const biome = getBiomeAt(p0.x, p0.y);
    const biomeNames: Record<string, string> = {
      oakhaven: 'Oakhaven Outpost',
      birchwoods: this.pvp.active ? 'Crucible Stone Ring' : 'Amber Birchwoods',
      mill: 'The Flooded Mill',
      thornwatch: 'Thornwatch Bastion',
      barrow: 'The Whispering Barrow',
      kiln: 'The Sunken Kiln',
    };
    const hasActiveRift = this.world.enemies.some((e) => e.isRift && e.hp > 0);
    const weather =
      hasActiveRift && this.activeRiftMutators.includes('mut_storm_squall')
        ? 'rain'
        : hasActiveRift && (this.activeRiftMutators.includes('mut_oil_seep') || this.activeRiftMutators.includes('mut_volatile'))
          ? 'ash'
          : this.story.siegeActive || biome === 'kiln'
            ? 'ash'
            : (biome === 'mill' && !this.story.millPurified) || (this.valleyWeatherMode === 'rain' && !this.pvp.active && (biome === 'oakhaven' || biome === 'birchwoods'))
              ? 'rain'
              : this.valleyWeatherMode === 'gust' && !this.pvp.active && (biome === 'oakhaven' || biome === 'birchwoods')
                ? 'gust'
                : biome === 'barrow'
                  ? 'mist'
                  : 'clear';

    const shakeScale = this.settings.reducedFlash ? this.settings.screenShake * 0.3 : this.settings.screenShake;
    const shakeX = (Math.random() - 0.5) * 2 * this.shakeMag * shakeScale;
    const shakeY = (Math.random() - 0.5) * 2 * this.shakeMag * shakeScale;

    // Smooth interpolated camera (including gentle living Title Screen sway around Oakhaven Hearthfire!)
    const camX = lerp(this.prevCameraX, this.cameraX, this.renderAlpha);
    const camY = lerp(this.prevCameraY, this.cameraY, this.renderAlpha);

    let interactPill: { x: number; y: number; text: string } | null = null;
    const activeBossNow = this.findActiveBoss();
    if (this.modal === null && this.interactPrompt) {
      const tallPrompt = this.interactPrompt.text.includes('Hearthfire') || this.interactPrompt.text.includes('Furnace-Heart');
      const basePos = this.renderer.worldToScreenCss(this.interactPrompt.x, this.interactPrompt.y, this.cameraX, this.cameraY, tallPrompt ? 50 : 34);
      let ix = basePos.x;
      let iy = basePos.y;
      if (activeBossNow) {
        const bPos = this.renderer.worldToScreenCss(activeBossNow.x, activeBossNow.y, this.cameraX, this.cameraY, 36);
        if (Math.abs(ix - bPos.x) < 165 && Math.abs(iy - bPos.y) < 58) {
          iy = bPos.y + 42;
          ix = ix < bPos.x ? Math.max(110, bPos.x - 145) : Math.min(window.innerWidth - 110, bPos.x + 145);
        }
      }
      interactPill = { x: ix, y: iy, text: this.interactPrompt.text };
    }

    this.renderer.render({
      time: this.clock.elapsed,
      dayPhase: this.dayPhase,
      weather,
      tiles: this.world.tiles,
      tileVariant: this.world.tileVariant,
      props: this.world.props,
      npcs: this.world.npcs,
      farmPlots: this.world.farmPlots,
      defenseNodes: this.world.defenseNodes,
      players: this.players,
      enemies: this.world.enemies,
      pets: this.pets,
      projectiles: this.projectiles,
      hazards: this.hazards,
      particles: this.particles,
      slashes: this.slashes,
      lightningArcs: this.lightningArcs,
      texts: this.texts,
      loots: this.loots,
      landmarks: this.world.landmarks,
      story: this.story,
      pvpActive: this.pvp.active,
      hideWorldOverlays: this.modal === 'title' || this.modal === 'cards' || this.modal === 'ending',
      hasActiveToast: Boolean(this.toastText || this.bossBarkText),
      colorblindMode: this.settings.colorblindMode,
      reducedFlash: this.settings.reducedFlash,
      decals: this.decals,
      activeRiftMutators: this.activeRiftMutators,
      weaponUpgrades: this.inventory.weaponUpgrades,
      hearthLevel: this.inventory.hearthLevel ?? 1,
      uniqueCardCount: new Set(this.inventory.collectedCards).size,
      readLoreTags: new Set(
        Object.entries(LORE_ENTRIES)
          .filter(([, entry]) => this.story.cluesFound.includes(entry.text))
          .map(([tag]) => tag)
      ),
      interactPillScreen: interactPill ? { x: interactPill.x, y: interactPill.y } : null,
      alpha: this.renderAlpha,
      currentBiome: biome,
      cameraX: camX,
      cameraY: camY,
      cameraZoom: this.cameraZoom * (this.killcamTimer > 0 ? 1 + 0.08 * Math.min(1, this.killcamTimer / 0.35) : 1),
      shakeX,
      shakeY,
    });

    const tod = this.story.siegeActive
      ? 'Dusk-Tide Siege'
      : weather === 'rain' && (biome === 'oakhaven' || biome === 'birchwoods')
        ? '🌧 Passing Rain'
        : weather === 'gust' && (biome === 'oakhaven' || biome === 'birchwoods')
          ? '🍃 Amber Gust'
          : this.dayPhase < 0.22
            ? 'Dawn'
            : this.dayPhase < 0.58
              ? 'Autumn Day'
              : this.dayPhase < 0.78
                ? 'Amber Dusk'
                : 'Twilight';

    this.touchUi.updateState(this.players[0], this.players.length > 1 || this.net.connected);

    const pvpOpponents = this.pvp.active
      ? this.pvp.mode === 'ai_duel'
        ? this.world.enemies
            .filter((e) => e.isPvpBot && e.hp > 0)
            .map((e) => ({ name: e.name.split(',')[0].trim(), hp: e.hp, maxHp: e.maxHp, poise: e.poise, maxPoise: e.maxPoise }))
        : this.players
            .filter((pl) => pl.team !== this.players[0].team)
            .map((pl) => ({ name: pl.name, hp: pl.hp, maxHp: pl.maxHp, poise: Math.round(pl.stamina), maxPoise: Math.round(pl.maxStamina) }))
      : [];
    const pvpOppList = pvpOpponents.map((o) => o.name);

    this.ui.render({
      modal: this.modal,
      hasSave: this.hasSave,
      nearOakhaven: this.isNearOakhaven(),
      biomeTitle: this.pvp.active ? 'Crucible Stone Ring' : biomeNames[biome] ?? 'Kindlefell Valley',
      timeOfDayLabel: tod,
      players: this.players,
      aiPartnerActive: this.players.map((p, idx) => idx > 0 && !p.isRemote && (Boolean(p.aiControlled) || (this.humanIdleTimers[idx] ?? 0) >= 4.0)),
      selectedForgeSlot: this.selectedForgeSlot,
      pets: this.pets,
      petBattle: this.petBattle,
      activeBoss: activeBossNow,
      hearthHp: this.hearthHp,
      hearthMaxHp: this.hearthMaxHp,
      raidersRemaining: this.story.siegeActive ? this.world.enemies.filter((e) => e.isRaider && e.hp > 0).length : undefined,
      activeRiftBoons: this.activeRiftBoons,
      activeRiftMutators: this.activeRiftMutators,
      activeRiftEnemies: this.world.enemies.filter((e) => e.isRift && e.hp > 0).length,
      pendingRiftDraft: this.pendingRiftDraft,
      inventory: this.inventory,
      story: this.story,
      farmPlots: this.world.farmPlots,
      defenseNodes: this.world.defenseNodes,
      selectedDefenseNodeId: this.selectedDefenseNodeId,
      cardDeck: this.cardDeck,
      cardMatch: this.cardMatch,
      pvp: this.pvp,
      pvpSummary: this.lastPvpSummary,
      pvpOpponentNames: pvpOppList.length > 0 ? pvpOppList.join(' & ') : undefined,
      pvpOpponents: pvpOpponents.length > 0 ? pvpOpponents : undefined,
      net: this.net,
      settings: this.settings,
      toastText: this.toastText,
      bossBarkText: this.bossBarkText,
      interactPill,
      fps: this.clock.fps,
      tiles: this.world.tiles,
      exploredChunks: this.exploredChunks,
      landmarks: this.world.landmarks,
    });
  }

  private registerAgentBridge(): void {
    window.KINDLEFELL = {
      version: '3.0.0',
      getState: (): AgentObservation => {
        const p0 = this.players[0];
        const activePet = this.pets.find((pt) => pt.active && pt.unlocked) ?? null;
        return {
          screen: this.modal === 'title' ? 'title' : this.modal === 'ending' ? 'ending' : this.modal ? 'modal' : 'playing',
          storyCompleted: this.story.storyCompleted,
          endingChoice: this.story.endingChoice,
          biome: getBiomeAt(p0.x, p0.y),
          diegeticHint: getDiegeticHint(this.story),
          players: this.players.map((p) => ({
            slot: p.slot,
            x: Math.round(p.x * 100) / 100,
            y: Math.round(p.y * 100) / 100,
            hp: Math.round(p.hp),
            maxHp: p.maxHp,
            stamina: Math.round(p.stamina),
            energy: Math.round(p.energy),
            potions: p.potions,
            maxPotions: p.maxPotions,
            weapon: p.loadout[p.weaponIndex],
            state: p.state,
            kills: p.kills,
          })),
          activePet: activePet
            ? {
                name: activePet.name,
                species: activePet.species,
                level: activePet.level,
                affection: activePet.affection,
                evolved: activePet.evolved,
              }
            : null,
          inventory: {
            embers: this.inventory.embers,
            wood: this.inventory.wood,
            iron: this.inventory.iron,
            sunberry: this.inventory.sunberry,
            cards: new Set(this.inventory.collectedCards).size,
            weapons: this.inventory.unlockedWeapons,
            runes: this.inventory.unlockedRunes,
            hearthLevel: this.inventory.hearthLevel ?? 1,
            unlockedRelics: this.inventory.unlockedRelics ?? [],
            secretsFound: (this.inventory.discoveries ?? []).filter((d) => d.startsWith('secret_wall')).length,
          },
          story: { ...this.story, activeRiftMutators: [...this.activeRiftMutators] },
          nearbyEnemies: this.world.enemies
            .filter((e) => e.hp > 0 && dist(p0.x, p0.y, e.x, e.y) < 18)
            .map((e) => ({
              id: e.id,
              name: e.name,
              isBoss: e.isBoss,
              x: Math.round(e.x * 10) / 10,
              y: Math.round(e.y * 10) / 10,
              hp: Math.round(e.hp),
              maxHp: e.maxHp,
              aiState: e.aiState,
              submerged: Boolean(e.submerged),
              dist: Math.round(dist(p0.x, p0.y, e.x, e.y) * 10) / 10,
            }))
            .sort((a, b) => a.dist - b.dist),
          nearbyInteractables: this.world.props
            .filter((pr) => pr.interactable && dist(p0.x, p0.y, pr.x, pr.y) < 12)
            .map((pr) => ({
              id: pr.id,
              label: pr.label ?? pr.interactable ?? '',
              x: pr.x,
              y: pr.y,
              dist: Math.round(dist(p0.x, p0.y, pr.x, pr.y) * 10) / 10,
            })),
          landmarks: this.world.landmarks.map((l) => ({ id: l.id, name: l.name, x: l.x, y: l.y })),
          hazards: this.hazards.map((h) => ({ kind: h.kind, x: Math.round(h.x * 10) / 10, y: Math.round(h.y * 10) / 10, radius: h.radius })),
          projectiles: this.projectiles.map((pr) => ({ x: Math.round(pr.x * 10) / 10, y: Math.round(pr.y * 10) / 10, team: pr.team })),
          defenseNodes: this.world.defenseNodes.map((d) => ({ id: d.id, label: d.label, kind: d.kind, hp: Math.round(d.hp), level: d.level })),
          cardMatch: this.cardMatch ? { turn: this.cardMatch.turn, finished: this.cardMatch.finished, winner: this.cardMatch.winner } : null,
          petBattle: this.petBattle
            ? { turn: this.petBattle.turn, petHp: this.petBattle.petHp, rivalHp: this.petBattle.rival.hp, finished: this.petBattle.finished, won: this.petBattle.won }
            : null,
          fps: this.clock.fps,
          saveBytes: getSaveSizeBytes(),
        };
      },
      startGame: () => this.startGame(false),
      setMove: (dx, dy) => {
        this.agentTarget = null;
        this.agentMoveVec = { x: clamp(dx, -1, 1), y: clamp(dy, -1, 1) };
      },
      setAim: (dx, dy) => {
        const len = Math.hypot(dx, dy);
        if (len < 0.01) {
          this.input.agentAim.active = false;
        } else {
          this.input.agentAim.active = true;
          this.input.agentAim.x = dx / len;
          this.input.agentAim.y = dy / len;
        }
      },
      moveTo: (wx, wy) => {
        this.agentMoveVec = null;
        this.agentTarget = { x: wx, y: wy };
        const p0 = this.players[0];
        this.navGrid = buildNavGrid(this.world.tiles, this.world.props, this.world.defenseNodes);
        this.agentPath = findGridPath(this.navGrid, p0.x, p0.y, wx, wy, { ignoreBarricades: true, maxNodes: 3200 });
      },
      stopMove: () => {
        this.agentTarget = null;
        this.agentPath = [];
        this.agentMoveVec = null;
        this.input.agentMove.active = false;
        this.input.agentMove.x = 0;
        this.input.agentMove.y = 0;
      },
      action: (act) => this.input.triggerAgentAction(act),
      openModal: (m) => this.openModal(m as ModalKind),
      chooseEnding: (choice) => this.completeChapterOne(choice),
      addLocalCoopPlayer: () => this.addLocalCoopPlayer(),
      startPvpDuel: (champId) => this.startPvpMatch('ai_duel', champId),
      startBossRush: () => this.startBossRushTrial(),
      startCardGame: (diff = 1) => {
        this.openModal('cards');
        this.cardMatch = createCardMatch(this.inventory.collectedCards, 'ai', diff, 'Old Orin', this.cardDeck);
        this.ui.invalidateModal();
      },
    };
  }
}
