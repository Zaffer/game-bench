import { WORLD_BOUNDS } from '../constants';
import { AudioEngine, type BiomeTheme } from '../engine/audio';
import { InputManager } from '../engine/input';
import { WebRTCNetManager, type NetWorldSync } from '../engine/net';
import { GameRenderer, type RenderLightRequest } from '../engine/renderer';
import { autoOptimizeLoadout, computeShipStats } from '../state/modules';
import type {
  ComputedShipStats,
  DamageElement,
  EnemyArchetype,
  GameSettings,
  MissionDef,
  PippinHatId,
  PlayerInputState,
} from '../types';

export interface CombatShip {
  id: string;
  label: string;
  team: 'ally' | 'rival';
  isHuman: boolean;
  isRemote: boolean;
  accentHex: number;
  stats: ComputedShipStats;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hull: number;
  shield: number;
  shieldRegenDelay: number;
  shieldHitPulse: number;
  heat: number;
  overheated: boolean;
  capacitor: number;
  primaryCd: number;
  secondaryCd: number;
  secondaryCdMax: number;
  boostTimer: number;
  boostCd: number;
  parryTimer: number;
  parryCd: number;
  ventCd: number;
  invulnTimer: number;
  contactDamageCd: number;
  alive: boolean;
  reviveProgress: number;
  fireRecoil: number;
  sweetSpotActive: boolean;
  firingPrimaryNow: boolean;
  firingSecondaryNow: boolean;
  gamepadIndex?: number;
}

export interface EnemyEntity {
  id: number;
  type: EnemyArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  speed: number;
  fireCd: number;
  aiTimer: number;
  strafeDir: number;
  hitFlash: number;
  primed: 'none' | 'arc' | 'thermal';
  primeTimer: number;
  linkedTimer: number;
  telegraphTimer: number;
  telegraphAngle: number;
  phase: number;
  beamAngle: number;
  beamActive: boolean;
  beamWindup: number;
  pairId?: number;
}

export interface ProjectileEntity {
  id: number;
  ownerId: string;
  team: 'ally' | 'enemy' | 'rival';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  damage: number;
  element: DamageElement;
  life: number;
  maxLife: number;
  color: number;
  scale: number;
  pierce: number;
  homing: boolean;
  parryable: boolean;
  grazed: boolean;
  isGravityWell?: boolean;
  isMortar?: boolean;
  targetX?: number;
  targetY?: number;
  blastRadius?: number;
  hitIds?: Set<number>;
}

interface FlashBeam {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  width: number;
  color: number;
  life: number;
  maxLife: number;
}

interface DamageArc {
  angle: number;
  life: number;
  maxLife: number;
  shieldOnly: boolean;
}

export interface GravityWellEntity {
  x: number;
  y: number;
  radius: number;
  life: number;
  ownerTeam: 'ally' | 'enemy' | 'rival';
}

export interface PylonEntity {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  label: string;
  orbitBossId?: number;
  orbitAngle?: number;
  orbitDist?: number;
}

export interface PickupEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'scrap' | 'repair' | 'starglass';
  value: number;
  life: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface CombatCallbacks {
  onComms: (speaker: string, line: string) => void;
  onMissionComplete: (summary: CombatSummary) => void;
  onMissionFailed: (summary: CombatSummary) => void;
  onPauseRequested: () => void;
}

export interface CombatSummary {
  missionId: string;
  victory: boolean;
  isPvp: boolean;
  isAbyssal: boolean;
  kills: number;
  parries: number;
  combos: number;
  grazes: number;
  damageTaken: number;
  rank: 'S' | 'A' | 'B' | 'C';
  scrapEarned: number;
  starGlassEarned: number;
  coolantEarned: number;
  waveReached: number;
  durationSec: number;
  pvpWinnerLabel?: string;
}

export class CombatSimulation {
  private renderer: GameRenderer;
  private audio: AudioEngine;
  private input: InputManager;
  private net: WebRTCNetManager;
  private settings: GameSettings;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private callbacks: CombatCallbacks;

  public active = false;
  public paused = false;
  public mission!: MissionDef;
  public isPvp = false;
  public pvpVersusBot = false;
  public pvpBotDifficulty: 'fair' | 'veteran' | 'apex' = 'fair';

  public players: CombatShip[] = [];
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public gravWells: GravityWellEntity[] = [];
  public obstacles: Array<{ x: number; y: number; r: number }> = [];
  public pylons: PylonEntity[] = [];
  public pickups: PickupEntity[] = [];
  public callouts: FloatingCallout[] = [];
  private flashBeams: FlashBeam[] = [];
  private damageArcs: DamageArc[] = [];

  public pippin = { x: -4, y: 4, vx: 0, vy: 0, angle: 0, fireCd: 0, repairCd: 0, hat: 'hardhat' as PippinHatId, active: true };

  public waveIndex = 0;
  public waveLabel = '';
  public waveBannerTimer = 0;
  public elapsedSec = 0;
  public hitstopTimer = 0;
  public duelCountdown = 0;
  private lastCountdownInt = 0;
  public scrapCollected = 0;
  public starGlassCollected = 0;
  public kills = 0;
  public parries = 0;
  public combos = 0;
  public grazes = 0;
  public damageTaken = 0;
  public styleScore = 0;
  public styleMult = 1;
  private styleDecayTimer = 0;
  public tetherActive = false;
  private gravHazardTimer = 7.5;
  private gravWarnTimer = 0;
  private gravWarnX = 0;
  private gravWarnY = 0;
  private lastDeflectCalloutAt = 0;

  // Reusable zero-GC frame render buffers
  private beamsBuf: Array<{ ax: number; ay: number; bx: number; by: number; width: number; color: number; opacity?: number }> = [];
  private lightsBuf: RenderLightRequest[] = [];
  private playersSyncBuf: Array<{
    id: string;
    x: number;
    y: number;
    angle: number;
    vx: number;
    vy: number;
    heatRatio: number;
    shieldRatio: number;
    shieldHitPulse: number;
    boosting: boolean;
    alive: boolean;
    stats: ComputedShipStats;
    accent?: number;
  }> = [];
  private enemiesSyncBuf: Array<{
    id: number;
    type: EnemyArchetype;
    x: number;
    y: number;
    angle: number;
    hitFlash: number;
    shieldRatio: number;
    primed: 'none' | 'arc' | 'thermal';
  }> = [];
  private pylonsSyncBuf: Array<{ id: number; x: number; y: number; hpRatio: number; isPod?: boolean }> = [];
  private pickupsSyncBuf: Array<{ id: number; x: number; y: number; kind: 'scrap' | 'repair' | 'starglass' }> = [];
  private botParryRolledIds = new Set<number>();
  private lastPodHintAt = 0;
  private grazeComboCount = 0;

  // Reactive reticle & hitmarker feedback
  private aimWorldX = 0;
  private aimWorldY = 0;
  private hasMouseReticle = false;
  private reticleRecoil = 0;
  private hitmarkerTimer = 0;
  private hitmarkerKind: 'normal' | 'shield' | 'crit' | 'kill' = 'normal';

  public solarFlareActive = 0;
  public solarFlareX = 0;
  public solarFlareY = 0;

  private nextId = 1;
  private arenaRadius: number = WORLD_BOUNDS.radius;
  private solarFlareTimer = 8;
  private missionEnded = false;
  public autoJumpStartUsed = false;
  private lastGrazeCalloutAt = 0;
  private smokeTimer = 0;

  constructor(
    renderer: GameRenderer,
    audio: AudioEngine,
    input: InputManager,
    net: WebRTCNetManager,
    settings: GameSettings,
    overlayCanvas: HTMLCanvasElement,
    callbacks: CombatCallbacks
  ) {
    this.renderer = renderer;
    this.audio = audio;
    this.input = input;
    this.net = net;
    this.settings = settings;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d')!;
    this.callbacks = callbacks;

    this.wireNetworkHandlers();
  }

  public clearOverlay(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.overlayCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  private wireNetworkHandlers(): void {
    this.net.onPeerDisconnected = (_peerId, callsign) => {
      if (!this.active) return;
      this.callbacks.onComms('sera', `Link lost with ${callsign}. Switching to local stabilization.`);
    };

    this.net.onWorldSync = (sync: NetWorldSync) => {
      if (!this.active || this.net.isHost) return;
      this.waveIndex = sync.waveIndex;
      this.waveLabel = sync.waveLabel;

      // Sync Solar Flare hazard
      if (sync.solarFlare) {
        this.solarFlareActive = sync.solarFlare.active;
        this.solarFlareX = sync.solarFlare.x;
        this.solarFlareY = sync.solarFlare.y;
      }

      // Sync authoritative player HP/shield/alive states using exact Trystero peerId!
      if (Array.isArray(sync.players)) {
        for (const sp of sync.players) {
          const isSelf = sp.peerId === this.net.selfPeerId;
          const target = isSelf ? this.players[0] : this.players.find((p) => p.id === sp.peerId);
          if (target) {
            target.hull = sp.hull;
            target.shield = sp.shield;
            target.alive = sp.alive;
            target.reviveProgress = sp.reviveProgress;
          }
        }
      }

      // Sync enemies with smooth interpolation
      const nextEnemies: EnemyEntity[] = [];
      for (const se of sync.enemies) {
        const existing = this.enemies.find((e) => e.id === se.id);
        if (existing) {
          existing.x += (se.x - existing.x) * 0.45;
          existing.y += (se.y - existing.y) * 0.45;
          existing.angle = se.angle;
          existing.hp = se.hp;
          existing.shield = se.shield;
          existing.primed = se.primed;
          existing.telegraphTimer = se.telegraphTimer;
          existing.telegraphAngle = se.telegraphAngle;
          existing.phase = se.phase;
          existing.beamActive = se.beamActive;
          existing.beamAngle = se.beamAngle;
          existing.beamWindup = se.beamWindup;
          nextEnemies.push(existing);
        } else {
          const ne = this.createEnemy(se.type, se.x, se.y, 1);
          ne.id = se.id;
          ne.hp = se.hp;
          ne.maxHp = se.maxHp;
          ne.shield = se.shield;
          ne.maxShield = se.maxShield;
          ne.angle = se.angle;
          ne.phase = se.phase;
          ne.beamActive = se.beamActive;
          ne.beamAngle = se.beamAngle;
          ne.beamWindup = se.beamWindup;
          nextEnemies.push(ne);
        }
      }
      this.enemies = nextEnemies;

      // Sync pylons & boss hardpoints
      this.pylons = sync.pylons.map((sp) => ({
        id: sp.id,
        x: sp.x,
        y: sp.y,
        hp: sp.hp,
        maxHp: sp.maxHp,
        radius: sp.orbitBossId !== undefined ? 1.9 : 2.4,
        label: sp.label || 'ANCHOR PYLON',
        orbitBossId: sp.orbitBossId,
      }));

      // Sync authoritative host projectiles (with real damage!)
      if (Array.isArray(sync.projectiles)) {
        this.projectiles = sync.projectiles.map((sp) => ({
          id: sp.id,
          ownerId: 'host',
          team: sp.team,
          x: sp.x,
          y: sp.y,
          vx: sp.vx,
          vy: sp.vy,
          angle: sp.angle,
          radius: 0.48 * sp.scale,
          damage: sp.damage ?? 14,
          element: sp.element,
          life: sp.life,
          maxLife: sp.maxLife,
          color: sp.color,
          scale: sp.scale,
          pierce: 0,
          homing: false,
          parryable: sp.parryable,
          grazed: false,
          isMortar: sp.isMortar,
          targetX: sp.targetX,
          targetY: sp.targetY,
          blastRadius: sp.blastRadius,
        }));
      }

      // Sync gravity wells & pickups
      if (Array.isArray(sync.gravWells)) {
        this.gravWells = sync.gravWells.map((gw) => ({ ...gw }));
      }
      if (Array.isArray(sync.pickups)) {
        this.pickups = sync.pickups.map((pk) => ({
          id: pk.id,
          x: pk.x,
          y: pk.y,
          vx: 0,
          vy: 0,
          kind: pk.kind,
          value: pk.value,
          life: 15,
        }));
      }

      // Mirror authoritative host match completion relative to THIS player (zero inverted PvP win/loss!)
      if (!this.missionEnded && sync.matchState && sync.matchState !== 'playing') {
        this.missionEnded = true;
        this.clearOverlay();
        this.audio.setThrusterLevel(0);
        this.audio.setLaserBeamActive(false);
        const won = this.isPvp
          ? sync.winnerPeerId
            ? sync.winnerPeerId === this.net.selfPeerId
            : sync.winnerTeam === this.players[0]?.team
          : sync.matchState === 'victory';
        this.audio.setMood(won ? 'victory' : 'hangar', 0.6);
        const summary = this.buildSummary(won, sync.matchWinner);
        if (won) this.callbacks.onMissionComplete(summary);
        else this.callbacks.onMissionFailed(summary);
      }
    };

    this.net.onNetEvent = (peerId, ev) => {
      if (!this.active) return;
      const peerShip = this.players.find((p) => p.id === peerId);
      if (ev.type === 'firePrimary' && peerShip && peerShip.alive) {
        const p = ev.payload as { x?: number; y?: number; angle?: number } | undefined;
        if (p?.angle !== undefined) peerShip.angle = p.angle;
        if (p?.x !== undefined && p?.y !== undefined) {
          peerShip.x = p.x;
          peerShip.y = p.y;
        }
        this.firePrimaryWeapon(peerShip, false);
      } else if (ev.type === 'fireSecondary' && peerShip && peerShip.alive) {
        const p = ev.payload as { x?: number; y?: number; angle?: number } | undefined;
        if (p?.angle !== undefined) peerShip.angle = p.angle;
        this.fireSecondaryWeapon(peerShip, false);
      } else if (ev.type === 'parry' && peerShip && peerShip.alive) {
        this.executeParryPulse(peerShip, false);
      } else if (ev.type === 'hitEnemy' && this.net.isHost) {
        const payload = ev.payload as { enemyId: number; dmg: number; element: DamageElement; angle: number };
        const target = this.enemies.find((e) => e.id === payload?.enemyId);
        if (target) {
          const maxLegal = Math.max(480, (peerShip?.stats.damageMult ?? 1) * 340);
          const clampedDmg = Math.max(1, Math.min(maxLegal, Number(payload.dmg) || 0));
          this.damageEnemy(target, clampedDmg, payload.element, peerShip, payload.angle);
        }
      } else if (ev.type === 'hitPlayer') {
        const payload = ev.payload as { targetId: string; dmg: number; sourceX?: number; sourceY?: number };
        const dmg = Math.max(1, Math.min(260, Number(payload?.dmg) || 0));
        const target =
          payload?.targetId === 'self' || payload?.targetId === this.net.selfPeerId
            ? this.players[0]
            : this.players.find((p) => p.id === payload?.targetId);
        if (target) {
          this.damagePlayer(target, dmg, payload.sourceX, payload.sourceY);
        }
      }
    };
  }

  public updateSettings(s: GameSettings): void {
    this.settings = s;
  }

  private computePan(worldX: number): number {
    return Math.max(-0.85, Math.min(0.85, (worldX - this.renderer.camTargetX) / 34));
  }

  private computeDistAtten(wx: number, wy: number): number {
    const p1 = this.players[0];
    if (!p1) return 1;
    const d = Math.hypot(wx - p1.x, wy - p1.y);
    return Math.max(0.22, Math.min(1, 1 - Math.max(0, d - 12) / 56));
  }

  private triggerHitmarker(kind: 'normal' | 'shield' | 'crit' | 'kill'): void {
    const prio = { normal: 1, shield: 2, crit: 3, kill: 4 };
    if (this.hitmarkerTimer > 0 && prio[kind] < prio[this.hitmarkerKind]) return;
    this.hitmarkerKind = kind;
    this.hitmarkerTimer = kind === 'kill' ? 0.24 : kind === 'crit' ? 0.18 : 0.13;
  }

  private findClearSpawnPoint(cx: number, cy: number, radius: number, minDist: number, maxDist: number): { x: number; y: number } {
    for (let attempt = 0; attempt < 24; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const sx = Math.max(-this.arenaRadius + 6, Math.min(this.arenaRadius - 6, cx + Math.cos(ang) * dist));
      const sy = Math.max(-this.arenaRadius + 6, Math.min(this.arenaRadius - 6, cy + Math.sin(ang) * dist));
      let blocked = false;
      for (const obs of this.obstacles) {
        if (Math.hypot(sx - obs.x, sy - obs.y) < obs.r + radius + 2.4) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (const p of this.players) {
          if (Math.hypot(sx - p.x, sy - p.y) < 12 + radius) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) return { x: sx, y: sy };
    }
    return { x: Math.max(-this.arenaRadius + 8, Math.min(this.arenaRadius - 8, cx + minDist)), y: cy };
  }

  public startMission(
    mission: MissionDef,
    p1Stats: ComputedShipStats,
    pippinHat: PippinHatId,
    options: {
      couchCoop?: boolean;
      pvpMode?: 'bot' | 'local' | 'online';
      p2BuildPreset?: 'balanced' | 'brawler' | 'combo' | 'sniper';
      pvpBotDifficulty?: 'fair' | 'veteran' | 'apex';
    } = {}
  ): void {
    this.mission = mission;
    this.isPvp = Boolean(mission.isPvp);
    this.pvpVersusBot = options.pvpMode === 'bot';
    this.pvpBotDifficulty = options.pvpBotDifficulty ?? 'fair';
    this.arenaRadius = this.isPvp ? WORLD_BOUNDS.pvpRadius : WORLD_BOUNDS.radius;
    this.active = true;
    this.paused = false;
    this.missionEnded = false;
    this.autoJumpStartUsed = false;

    this.players = [];
    this.enemies = [];
    this.projectiles = [];
    this.gravWells = [];
    this.pylons = [];
    this.pickups = [];
    this.callouts = [];
    this.flashBeams = [];
    this.damageArcs = [];
    this.waveIndex = 0;
    this.elapsedSec = 0;
    this.hitstopTimer = 0;
    this.duelCountdown = this.isPvp ? 2.4 : 0;
    this.lastCountdownInt = this.isPvp ? 3 : 0;
    this.scrapCollected = 0;
    this.starGlassCollected = 0;
    this.kills = 0;
    this.parries = 0;
    this.combos = 0;
    this.grazes = 0;
    this.damageTaken = 0;
    this.styleScore = 0;
    this.styleMult = 1;
    this.styleDecayTimer = 0;
    this.solarFlareTimer = 9;
    this.solarFlareActive = 0;
    this.gravHazardTimer = 6.5;
    this.gravWarnTimer = 0;
    this.hitmarkerTimer = 0;
    this.reticleRecoil = 0;
    this.lastGrazeCalloutAt = 0;
    this.lastDeflectCalloutAt = 0;
    this.lastPodHintAt = 0;
    this.smokeTimer = 0;
    this.hasMouseReticle = false;
    this.grazeComboCount = 0;
    this.botParryRolledIds.clear();

    this.renderer.clearCombatScene();
    this.renderer.setViewMode('space');
    this.renderer.setSkyTheme(mission.skyTheme);
    this.renderer.setMissionSetpiece(mission.id);

    // Build tactical asteroid cover (explicitly clear of M1 fractured derelict hauler at (-16, -14)!)
    this.obstacles = [];
    const obsCount = this.isPvp ? 6 : mission.hazardType === 'ice_asteroids' ? 12 : 8;
    for (let i = 0; i < obsCount; i++) {
      const a = (i / obsCount) * Math.PI * 2 + 0.42;
      const dist = this.isPvp ? 17 + (i % 2) * 10 : 20 + (i % 3) * 16;
      let ox = Math.cos(a) * dist;
      let oy = Math.sin(a) * dist;
      const r = 2.3 + (i % 3) * 0.9;
      if (mission.id === 'm1_rust_and_debt' && Math.hypot(ox - -16, oy - -14) < 12.5) {
        ox = Math.cos(a + 0.42) * (dist + 6);
        oy = Math.sin(a + 0.42) * (dist + 6);
      }
      this.obstacles.push({ x: ox, y: oy, r });
    }
    this.renderer.setObstacles(this.obstacles);

    // Spawn Player 1 (closer PvP spacing ±13u so both ships frame cleanly on 16:9 & ultrawide!)
    const p1 = this.createShip('p1', 'CINDER-1', 'ally', true, false, p1Stats, this.isPvp ? -13 : 0, 0, 0x3be8ff);
    this.players.push(p1);

    // Couch Co-op / Local PvP P2 (uses its own curated preset kit matched to P1's tier — never P1's inventory!)
    if (options.couchCoop || this.input.couchCoopEnabled || options.pvpMode === 'local') {
      const p2Team = options.pvpMode === 'local' ? 'rival' : 'ally';
      const p2X = options.pvpMode === 'local' ? 13 : 6;
      let p2Stats = p1Stats;
      if (options.pvpMode === 'local') {
        const tier = p1Stats.chassisTier;
        const p2Kit: Record<string, number> = {
          reactor_starcore: tier === 3 ? 1 : 0,
          reactor_flux: tier >= 2 ? 2 : 1,
          reactor_scrap: 2,
          wpn_solaris_beam: tier === 3 ? 1 : 0,
          wpn_rail_lance: tier >= 2 ? 1 : 0,
          wpn_plasma_repeater: 1,
          wpn_rotary_gatling: 1,
          wpn_arc_flak: 1,
          wpn_rust_cannon: 1,
          sec_singularity: tier >= 2 ? 1 : 0,
          sec_emp_torpedo: 1,
          sec_tether_harpoon: 1,
          thruster_phase: tier === 3 ? 1 : 0,
          thruster_vector: 1,
          thruster_tug: 1,
          shield_aegis: tier >= 2 ? 1 : 0,
          shield_scrap: 1,
          rad_cryo: tier >= 2 ? 1 : 0,
          rad_fins: 1,
          conduit_flux: 2,
          armor_plate: 2,
        };
        p2Stats = computeShipStats(tier, autoOptimizeLoadout(tier, p2Kit, options.p2BuildPreset ?? 'combo'));
        p2Stats.maxHull = p1Stats.maxHull;
        p2Stats.maxShield = Math.max(40, p1Stats.maxShield);
      }
      const p2 = this.createShip(
        'p2',
        options.pvpMode === 'local' ? `RIVAL-2 (${(options.p2BuildPreset ?? 'combo').toUpperCase()})` : 'WINGMAN-2',
        p2Team,
        true,
        false,
        p2Stats,
        p2X,
        options.pvpMode === 'local' ? 0 : 4,
        options.pvpMode === 'local' ? 0xff4d6d : 0xff9e3d
      );
      this.players.push(p2);
    }

    // Online WebRTC peers
    if (this.net.isConnected && this.net.peers.size > 0) {
      let idx = 0;
      for (const peer of this.net.peers.values()) {
        const team = this.isPvp ? 'rival' : 'ally';
        const peerStats = peer.stats ?? p1Stats;
        const ship = this.createShip(
          peer.peerId,
          peer.callsign,
          team,
          false,
          true,
          peerStats,
          this.isPvp ? 13 : -6 - idx * 5,
          idx * 4,
          this.isPvp ? 0xff4d6d : 0x52ffd8
        );
        this.players.push(ship);
        idx++;
      }
    }

    // PvP Bot Rival — respects selected difficulty & matches player chassis tier in FAIR/VETERAN!
    if (this.isPvp && this.players.filter((p) => p.team === 'rival').length === 0) {
      this.pvpVersusBot = true;
      const diff = this.pvpBotDifficulty;
      const botTier = (diff === 'apex' ? Math.max(2, p1Stats.chassisTier) : p1Stats.chassisTier) as 1 | 2 | 3;
      const botInv: Record<string, number> = {
        reactor_starcore: botTier === 3 ? 1 : 0,
        reactor_flux: botTier >= 2 ? 2 : 1,
        reactor_scrap: 1,
        wpn_rail_lance: botTier === 3 ? 1 : 0,
        wpn_plasma_repeater: botTier >= 2 ? 1 : 0,
        wpn_rotary_gatling: 1,
        wpn_rust_cannon: 1,
        sec_singularity: botTier >= 2 ? 1 : 0,
        sec_emp_torpedo: 1,
        thruster_phase: botTier === 3 ? 1 : 0,
        thruster_vector: botTier >= 2 ? 1 : 0,
        thruster_tug: 1,
        shield_aegis: botTier >= 2 ? 1 : 0,
        shield_scrap: 1,
        rad_cryo: botTier >= 2 ? 1 : 0,
        rad_fins: 1,
        conduit_flux: botTier >= 2 ? 2 : 1,
      };
      const botPreset = diff === 'fair' ? 'balanced' : 'combo';
      const botStats = computeShipStats(botTier, autoOptimizeLoadout(botTier, botInv, botPreset), false);
      const hpMult = diff === 'fair' ? 1.0 : diff === 'veteran' ? 1.12 : 1.24;
      botStats.maxHull = Math.round(p1Stats.maxHull * hpMult);
      botStats.maxShield = Math.max(40, Math.round(p1Stats.maxShield * hpMult));
      const botLabel = diff === 'fair' ? 'VEX // FAIR' : diff === 'veteran' ? 'VEX // VET' : 'VEX // APEX';
      const bot = this.createShip('rival-bot', botLabel, 'rival', false, false, botStats, 13, 0, 0xff2c55);
      this.players.push(bot);
    }

    this.pippin = {
      x: p1.x - 4,
      y: p1.y + 4,
      vx: 0,
      vy: 0,
      angle: 0,
      fireCd: 0.6,
      repairCd: 3,
      hat: pippinHat,
      active: !this.isPvp && this.players.length === 1,
    };

    const biome = mission.skyTheme as BiomeTheme;
    if (this.isPvp) {
      this.waveLabel = `CALDERA PROVING RING // ${this.pvpBotDifficulty.toUpperCase()} DUEL`;
      this.waveBannerTimer = 2.4;
      this.audio.setMood('boss', 0.72, biome);
      this.audio.setBossPhase(2);
      this.callbacks.onComms('orin', 'Arena shields live! Parry incoming slugs, ride the Heat Sweet Spot, and show what your grid can do!');
    } else {
      this.audio.setMood('combat', 0.45, biome);
      if (!this.net.isConnected || this.net.isHost) {
        this.spawnWave(0);
      }
    }
  }

  private createShip(
    id: string,
    label: string,
    team: 'ally' | 'rival',
    isHuman: boolean,
    isRemote: boolean,
    stats: ComputedShipStats,
    x: number,
    y: number,
    accentHex: number
  ): CombatShip {
    return {
      id,
      label,
      team,
      isHuman,
      isRemote,
      accentHex,
      stats,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: team === 'rival' ? Math.PI : 0,
      hull: stats.maxHull,
      shield: stats.maxShield,
      shieldRegenDelay: 0,
      shieldHitPulse: 0,
      heat: 0,
      overheated: false,
      capacitor: stats.maxCapacitor,
      primaryCd: 0,
      secondaryCd: 0,
      secondaryCdMax: 1.5,
      boostTimer: 0,
      boostCd: 0,
      parryTimer: 0,
      parryCd: 0,
      ventCd: 0,
      invulnTimer: 0.6,
      contactDamageCd: 0,
      alive: true,
      reviveProgress: 0,
      fireRecoil: 0,
      sweetSpotActive: false,
      firingPrimaryNow: false,
      firingSecondaryNow: false,
    };
  }

  private spawnWave(idx: number): void {
    this.waveIndex = idx;
    let wave = this.mission.waves[idx];

    if (!wave && this.mission.isEndgame) {
      const n = idx + 1;
      const spawns: Array<{ type: EnemyArchetype; count: number }> = [
        { type: 'skiff', count: 3 + Math.min(6, n) },
        { type: 'phalanx', count: 1 + Math.floor(n / 2) },
        { type: 'stalker', count: 1 + Math.floor(n / 3) },
      ];
      if (n >= 2) spawns.push({ type: 'weaver', count: 2 });
      if (n >= 3) spawns.push({ type: 'mend_drone', count: 1 + Math.floor(n / 4) });
      if (n % 3 === 0) spawns.push({ type: 'boss_hearth', count: 1 });
      if (n % 5 === 0) spawns.push({ type: 'boss_archon', count: 1 });
      wave = {
        label: `ABYSSAL SECTOR // WAVE ${n}`,
        commsSpeaker: n % 3 === 0 ? 'sera' : 'orin',
        commsLine: n % 3 === 0 ? 'Capital signature breaching the Rift—all hands battle stations!' : `Wave ${n} inbound! Chain those detonators!`,
        spawns,
      };
    }

    if (!wave) return;

    this.waveLabel = wave.label;
    this.waveBannerTimer = 2.4;
    if (wave.commsSpeaker && wave.commsLine) {
      this.callbacks.onComms(wave.commsSpeaker, wave.commsLine);
    }

    let hasBoss = false;
    let bossKind: 'hearth' | 'archon' = 'hearth';
    const weaverIds: number[] = [];
    const scaleMult = this.mission.isEndgame ? 1 + idx * 0.16 : 1.0;
    const p0 = this.players[0];

    for (const grp of wave.spawns) {
      for (let i = 0; i < grp.count; i++) {
        const isBoss = grp.type.startsWith('boss_');
        const pt = this.findClearSpawnPoint(p0?.x ?? 0, p0?.y ?? 0, isBoss ? 6 : 2.2, isBoss ? 22 : 17, isBoss ? 28 : 30);
        const enemy = this.createEnemy(grp.type, pt.x, pt.y, scaleMult);
        this.enemies.push(enemy);
        this.renderer.spawnShockRing(pt.x, pt.y, isBoss ? 0xff9e3d : 0xff3b5c, isBoss ? 11 : 4.2, 0.45);
        this.renderer.spawnBurst(pt.x, pt.y, 0xff9e3d, 10, 4, 12, 0.75, 0.35);
        if (grp.type === 'weaver') weaverIds.push(enemy.id);
        if (isBoss) {
          hasBoss = true;
          if (grp.type === 'boss_archon') bossKind = 'archon';
          this.spawnBossHardpoints(enemy);
        }
      }
    }

    for (let i = 0; i + 1 < weaverIds.length; i += 2) {
      const a = this.enemies.find((e) => e.id === weaverIds[i]);
      const b = this.enemies.find((e) => e.id === weaverIds[i + 1]);
      if (a && b) {
        a.pairId = b.id;
        b.pairId = a.id;
      }
    }

    if (wave.pylons && wave.pylons > 0) {
      for (let i = 0; i < wave.pylons; i++) {
        const a = (i / wave.pylons) * Math.PI * 2 - Math.PI / 2;
        this.pylons.push({
          id: this.nextId++,
          x: Math.cos(a) * 32,
          y: Math.sin(a) * 32,
          hp: 250,
          maxHp: 250,
          radius: 2.4,
          label: 'ANCHOR PYLON',
        });
      }
    }

    this.audio.setMood(hasBoss ? 'boss' : 'combat', hasBoss ? 0.9 : 0.45 + Math.min(0.45, idx * 0.14), this.mission.skyTheme as BiomeTheme);
    if (hasBoss) {
      this.audio.setBossTheme(bossKind);
      this.audio.setBossPhase(1);
    }
  }

  private spawnBossHardpoints(boss: EnemyEntity): void {
    const count = boss.type === 'boss_archon' ? 4 : 3;
    const dist = boss.type === 'boss_archon' ? 9.5 : 8.2;
    const label = boss.type === 'boss_archon' ? 'SHIELD PETAL' : 'RADIATOR POD';
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      this.pylons.push({
        id: this.nextId++,
        x: boss.x + Math.cos(ang) * dist,
        y: boss.y + Math.sin(ang) * dist,
        hp: boss.type === 'boss_archon' ? 220 : 150,
        maxHp: boss.type === 'boss_archon' ? 220 : 150,
        radius: 1.9,
        label,
        orbitBossId: boss.id,
        orbitAngle: ang,
        orbitDist: dist,
      });
    }
  }

  private createEnemy(type: EnemyArchetype, x: number, y: number, mult: number): EnemyEntity {
    const base: Record<EnemyArchetype, { hp: number; sh: number; spd: number; r: number; cd: number }> = {
      skiff: { hp: 38, sh: 0, spd: 13.5, r: 1.35, cd: 1.35 },
      phalanx: { hp: 115, sh: 95, spd: 6.4, r: 2.1, cd: 1.7 },
      stalker: { hp: 72, sh: 30, spd: 9.8, r: 1.55, cd: 2.8 },
      weaver: { hp: 88, sh: 35, spd: 9.2, r: 1.5, cd: 2.1 },
      mend_drone: { hp: 58, sh: 45, spd: 11.2, r: 1.3, cd: 1.2 },
      mortar: { hp: 105, sh: 25, spd: 4.8, r: 1.85, cd: 2.6 },
      boss_hearth: { hp: 1950, sh: 520, spd: 5.5, r: 5.2, cd: 1.1 },
      boss_archon: { hp: 4200, sh: 1150, spd: 6.8, r: 6.2, cd: 0.88 },
    };
    const cfg = base[type];
    const coopScale = this.players.filter((p) => p.team === 'ally').length > 1 ? 1.3 : 1.0;
    return {
      id: this.nextId++,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: cfg.r,
      hp: Math.round(cfg.hp * mult * coopScale),
      maxHp: Math.round(cfg.hp * mult * coopScale),
      shield: Math.round(cfg.sh * mult * coopScale),
      maxShield: Math.round(cfg.sh * mult * coopScale),
      speed: cfg.spd,
      fireCd: cfg.cd * (0.4 + Math.random() * 0.7),
      aiTimer: Math.random() * 4,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      hitFlash: 0,
      primed: 'none',
      primeTimer: 0,
      linkedTimer: 0,
      telegraphTimer: 0,
      telegraphAngle: 0,
      phase: 1,
      beamAngle: 0,
      beamActive: false,
      beamWindup: 0,
    };
  }

  public addCallout(x: number, y: number, text: string, color: string, scale = 1): void {
    // Coalesce rapid grazes into one clean rolling GRAZE ×N +CAP badge (zero text pileups!)
    if (text === 'GRAZE +CAP') {
      const existing = this.callouts.find((c) => c.text.startsWith('GRAZE'));
      if (existing) {
        this.grazeComboCount++;
        existing.text = `GRAZE ×${this.grazeComboCount} +CAP`;
        existing.x = x;
        existing.y = y;
        existing.life = existing.maxLife;
        return;
      }
      this.grazeComboCount = 1;
    }
    let oy = y;
    for (let pass = 0; pass < 4; pass++) {
      let collided = false;
      for (const c of this.callouts) {
        if (Math.abs(c.x - x) < 12 && Math.abs(c.y - oy) < 3.0) {
          oy -= 3.1;
          collided = true;
        }
      }
      if (!collided) break;
    }
    this.callouts.push({ x, y: oy, text, color, life: 1.05, maxLife: 1.05, scale });
    if (this.callouts.length > 8) this.callouts.shift();
  }

  private buildSummary(victory: boolean, pvpWinnerLabel?: string): CombatSummary {
    // Compute celebratory Mission Rank (S / A / B / C)
    let score = 0;
    if (victory) score += 50;
    score += Math.min(25, this.parries * 6 + this.combos * 4 + this.grazes * 1.5);
    const p1MaxHull = this.players[0]?.stats.maxHull ?? 140;
    const dmgPenalty = Math.min(30, (this.damageTaken / Math.max(1, p1MaxHull)) * 22);
    score += Math.max(0, 25 - dmgPenalty);
    const rank: 'S' | 'A' | 'B' | 'C' = !victory ? 'C' : score >= 82 ? 'S' : score >= 68 ? 'A' : score >= 52 ? 'B' : 'C';

    return {
      missionId: this.mission.id,
      victory,
      isPvp: this.isPvp,
      isAbyssal: Boolean(this.mission.isEndgame),
      kills: this.isPvp ? (victory ? 1 : 0) : this.kills,
      parries: this.parries,
      combos: this.combos,
      grazes: this.grazes,
      damageTaken: Math.round(this.damageTaken),
      rank,
      scrapEarned: this.isPvp
        ? victory
          ? this.mission.rewardScrap
          : 55
        : this.mission.isEndgame
          ? this.scrapCollected + this.waveIndex * 65
          : victory
            ? this.mission.rewardScrap + this.scrapCollected
            : Math.round(this.scrapCollected * 0.6),
      starGlassEarned: this.isPvp
        ? victory
          ? this.mission.rewardStarGlass
          : 0
        : this.mission.isEndgame
          ? this.starGlassCollected + Math.floor(this.waveIndex / 2)
          : victory
            ? this.mission.rewardStarGlass + this.starGlassCollected
            : this.starGlassCollected,
      coolantEarned: victory ? (this.mission.isEndgame ? Math.max(1, Math.floor(this.waveIndex / 2)) : this.mission.rewardCoolant) : 0,
      waveReached: this.isPvp ? 1 : this.mission.isEndgame ? this.waveIndex + 1 : victory ? this.mission.waves.length : this.waveIndex + 1,
      durationSec: Math.round(this.elapsedSec),
      pvpWinnerLabel,
    };
  }

  private buildNetWorldSync(
    matchState: 'playing' | 'victory' | 'gameover',
    matchWinner?: string,
    winnerTeam?: 'ally' | 'rival',
    winnerPeerId?: string
  ): NetWorldSync {
    return {
      t: this.elapsedSec,
      hostPeerId: this.net.selfPeerId,
      missionId: this.mission.id,
      mode: this.isPvp ? 'pvp' : 'coop',
      waveIndex: this.waveIndex,
      waveLabel: this.waveLabel,
      matchState,
      winnerTeam,
      winnerPeerId,
      matchWinner,
      solarFlare: { active: this.solarFlareActive, x: this.solarFlareX, y: this.solarFlareY },
      players: this.players.map((p) => ({
        peerId: p.id === 'p1' ? this.net.selfPeerId : p.id,
        hull: Math.round(p.hull),
        shield: Math.round(p.shield),
        alive: p.alive,
        reviveProgress: Math.round(p.reviveProgress * 100) / 100,
      })),
      enemies: this.enemies.map((e) => ({
        id: e.id,
        type: e.type,
        x: Math.round(e.x * 10) / 10,
        y: Math.round(e.y * 10) / 10,
        angle: Math.round(e.angle * 100) / 100,
        hp: Math.round(e.hp),
        maxHp: e.maxHp,
        shield: Math.round(e.shield),
        maxShield: e.maxShield,
        primed: e.primed,
        telegraphTimer: Math.round(e.telegraphTimer * 100) / 100,
        telegraphAngle: Math.round(e.telegraphAngle * 100) / 100,
        phase: e.phase,
        beamActive: e.beamActive,
        beamAngle: Math.round(e.beamAngle * 100) / 100,
        beamWindup: Math.round(e.beamWindup * 100) / 100,
      })),
      pylons: this.pylons.map((py) => ({
        id: py.id,
        x: Math.round(py.x * 10) / 10,
        y: Math.round(py.y * 10) / 10,
        hp: Math.round(py.hp),
        maxHp: py.maxHp,
        label: py.label,
        orbitBossId: py.orbitBossId,
      })),
      projectiles: this.projectiles.slice(0, 160).map((pr) => ({
        id: pr.id,
        team: pr.team,
        x: Math.round(pr.x * 10) / 10,
        y: Math.round(pr.y * 10) / 10,
        vx: Math.round(pr.vx * 10) / 10,
        vy: Math.round(pr.vy * 10) / 10,
        angle: Math.round(pr.angle * 100) / 100,
        damage: Math.round(pr.damage),
        color: pr.color,
        scale: pr.scale,
        element: pr.element,
        parryable: pr.parryable,
        isMortar: pr.isMortar,
        targetX: pr.targetX,
        targetY: pr.targetY,
        blastRadius: pr.blastRadius,
        life: Math.round(pr.life * 100) / 100,
        maxLife: pr.maxLife,
      })),
      gravWells: this.gravWells.map((gw) => ({
        x: Math.round(gw.x * 10) / 10,
        y: Math.round(gw.y * 10) / 10,
        radius: gw.radius,
        life: Math.round(gw.life * 100) / 100,
        ownerTeam: gw.ownerTeam,
      })),
      pickups: this.pickups.slice(0, 48).map((pk) => ({
        id: pk.id,
        x: Math.round(pk.x * 10) / 10,
        y: Math.round(pk.y * 10) / 10,
        kind: pk.kind,
        value: pk.value,
      })),
    };
  }

  public tick(rawDt: number): void {
    if (!this.active) return;
    const dt = Math.min(0.05, rawDt);

    if (this.input.consumePausePress()) {
      this.audio.setThrusterLevel(0);
      this.callbacks.onPauseRequested();
      return;
    }

    if (this.paused) {
      this.audio.setThrusterLevel(0);
      this.renderFrame(0.001);
      return;
    }

    // PvP 3-2-1-FIGHT duel countdown!
    if (this.duelCountdown > 0) {
      this.duelCountdown -= dt;
      const curInt = Math.ceil(this.duelCountdown / 0.8);
      if (curInt !== this.lastCountdownInt && curInt >= 0) {
        this.lastCountdownInt = curInt;
        this.audio.playCountdownBeep(curInt === 0);
      }
      this.renderFrame(dt * 0.4);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderFrame(dt * 0.12);
      return;
    }

    this.elapsedSec += dt;
    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    this.reticleRecoil = Math.max(0, this.reticleRecoil - dt * 5.2);
    if (this.styleDecayTimer > 0) {
      this.styleDecayTimer -= dt;
      if (this.styleDecayTimer <= 0) {
        this.styleMult = Math.max(1, this.styleMult - 1);
        if (this.styleMult > 1) this.styleDecayTimer = 3.5;
      }
    }

    for (let i = this.damageArcs.length - 1; i >= 0; i--) {
      this.damageArcs[i].life -= dt;
      if (this.damageArcs[i].life <= 0) this.damageArcs.splice(i, 1);
    }

    for (let i = this.flashBeams.length - 1; i >= 0; i--) {
      this.flashBeams[i].life -= dt;
      if (this.flashBeams[i].life <= 0) this.flashBeams.splice(i, 1);
    }

    // 1. Update Players
    for (let i = 0; i < this.players.length; i++) {
      const ship = this.players[i];
      ship.firingPrimaryNow = false;
      ship.firingSecondaryNow = false;
      if (ship.isRemote) {
        this.syncRemoteShip(ship, dt);
      } else if (ship.isHuman) {
        const inp =
          i === 0
            ? this.input.samplePlayer1((nx, ny) => this.renderer.screenToWorld(nx, ny))
            : this.input.samplePlayer2();
        if (inp) {
          if (i === 0) {
            this.hasMouseReticle = inp.source === 'kbm' && inp.aimWorldX !== undefined;
            if (inp.aimWorldX !== undefined && inp.aimWorldY !== undefined) {
              this.aimWorldX = inp.aimWorldX;
              this.aimWorldY = inp.aimWorldY;
            }
          }
          ship.gamepadIndex = inp.gamepadIndex;
          this.updateHumanShip(ship, inp, dt, i === 0 ? 0 : 1);
        }
      } else {
        this.updateRivalBotShip(ship, dt);
      }
    }

    // Thruster & Solaris continuous beam audio modulation for P1
    const p1 = this.players[0];
    if (p1 && p1.alive) {
      const spdRatio = Math.hypot(p1.vx, p1.vy) / Math.max(1, p1.stats.maxSpeed);
      this.audio.setThrusterLevel(p1.boostTimer > 0 ? 1.4 : spdRatio);
      this.audio.setLaserBeamActive(p1.stats.primaryWeapon === 'solaris_beam' && p1.firingPrimaryNow && !p1.overheated);
    } else {
      this.audio.setThrusterLevel(0);
      this.audio.setLaserBeamActive(false);
    }

    // Diegetic Hull Damage Smoke/Sparks & Low-Hull Heartbeat below 45% HP!
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.14;
      for (const p of this.players) {
        if (!p.alive) continue;
        const hpRatio = p.hull / p.stats.maxHull;
        if (hpRatio < 0.45) {
          this.renderer.spawnBurst(p.x, p.y, hpRatio < 0.25 ? 0xff4d29 : 0x8a95a8, 2, 1, 5, 0.55, 0.45);
          if (p.id === 'p1' && hpRatio < 0.28) this.audio.playLowHullHeartbeat();
        }
      }
    }

    // Broadcast live ship + authoritative host world state over WebRTC
    if (this.net.isConnected && p1) {
      this.net.broadcastShipSnapshot({
        id: 'self',
        x: p1.x,
        y: p1.y,
        vx: p1.vx,
        vy: p1.vy,
        angle: p1.angle,
        hull: p1.hull,
        maxHull: p1.stats.maxHull,
        shield: p1.shield,
        maxShield: p1.stats.maxShield,
        heat: p1.heat,
        alive: p1.alive,
        boosting: p1.boostTimer > 0,
        firePrimary: p1.firingPrimaryNow,
        fireSecondary: p1.firingSecondaryNow,
        parry: p1.parryTimer > 0,
      });

      if (this.net.isHost) {
        this.net.broadcastWorldSync(this.buildNetWorldSync('playing'));
      }
    }

    // Orbit boss hardpoint pylons around their parent boss
    for (let i = this.pylons.length - 1; i >= 0; i--) {
      const py = this.pylons[i];
      if (py.orbitBossId !== undefined) {
        const boss = this.enemies.find((e) => e.id === py.orbitBossId);
        if (!boss) {
          this.pylons.splice(i, 1);
          continue;
        }
        py.orbitAngle = (py.orbitAngle ?? 0) + dt * 0.72;
        const d = py.orbitDist ?? 8.5;
        py.x = boss.x + Math.cos(py.orbitAngle) * d;
        py.y = boss.y + Math.sin(py.orbitAngle) * d;
      }
    }

    this.updateCoopMechanics(dt);
    this.updatePippin(dt);
    this.updateHazards(dt);
    this.updateGravityWells(dt);

    if (!this.net.isConnected || this.net.isHost) {
      this.updateEnemies(dt);
    }

    this.updateProjectiles(dt);
    this.sweepDeadEnemies();
    this.updatePickups(dt);

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].life -= dt;
      this.callouts[i].y -= dt * 2.3;
      if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
    }

    this.checkMatchFlow();
    this.renderFrame(dt);
  }

  private syncRemoteShip(ship: CombatShip, dt: number): void {
    const snap = this.net.remoteSnapshots.get(ship.id);
    if (!snap) return;
    ship.x += (snap.x - ship.x) * Math.min(1, dt * 16);
    ship.y += (snap.y - ship.y) * Math.min(1, dt * 16);
    ship.vx = snap.vx;
    ship.vy = snap.vy;
    ship.angle = snap.angle;
    ship.hull = snap.hull;
    ship.shield = snap.shield;
    ship.heat = snap.heat;
    ship.alive = snap.alive;
    ship.boostTimer = snap.boosting ? 0.1 : 0;
  }

  private updateHumanShip(ship: CombatShip, inp: PlayerInputState, dt: number, slotIdx: 0 | 1): void {
    if (!ship.alive) return;

    ship.primaryCd = Math.max(0, ship.primaryCd - dt);
    ship.secondaryCd = Math.max(0, ship.secondaryCd - dt);
    ship.boostCd = Math.max(0, ship.boostCd - dt);
    ship.boostTimer = Math.max(0, ship.boostTimer - dt);
    ship.parryCd = Math.max(0, ship.parryCd - dt);
    ship.parryTimer = Math.max(0, ship.parryTimer - dt);
    ship.ventCd = Math.max(0, ship.ventCd - dt);
    ship.invulnTimer = Math.max(0, ship.invulnTimer - dt);
    ship.contactDamageCd = Math.max(0, ship.contactDamageCd - dt);
    ship.shieldHitPulse = Math.max(0, ship.shieldHitPulse - dt * 3.5);
    ship.fireRecoil = Math.max(0, ship.fireRecoil - dt * 6);

    if (ship.shieldRegenDelay > 0) {
      ship.shieldRegenDelay -= dt;
    } else if (ship.shield < ship.stats.maxShield) {
      ship.shield = Math.min(ship.stats.maxShield, ship.shield + ship.stats.shieldRegen * dt);
    }

    ship.capacitor = Math.min(ship.stats.maxCapacitor, ship.capacitor + ship.stats.capacitorRegen * dt);

    const coolRate = ship.overheated ? ship.stats.coolingRate * 1.45 : ship.stats.coolingRate;
    ship.heat = Math.max(0, ship.heat - coolRate * dt);
    if (ship.overheated && ship.heat <= ship.stats.maxHeat * 0.25) ship.overheated = false;
    const heatPct = ship.heat / ship.stats.maxHeat;
    ship.sweetSpotActive = !ship.overheated && heatPct >= 0.68 && heatPct <= 0.96;

    // Edge-triggered Active Vent (with 135ms input buffer for humans; bot isolated!)
    if (inp.vent && ship.ventCd <= 0 && ship.heat > ship.stats.maxHeat * 0.28) {
      if (ship.isHuman) this.input.consumeEdgeBuffer(slotIdx, 'vent');
      const perfect = ship.sweetSpotActive || ship.overheated;
      ship.heat = 0;
      ship.overheated = false;
      ship.ventCd = 2.0;
      if (ship.isHuman) this.audio.playVent(perfect);
      this.renderer.spawnBurst(ship.x, ship.y, perfect ? 0x57f2ff : 0xffb36b, perfect ? 28 : 14, 7, 22, 1.15, 0.45);
      if (perfect) {
        if (ship.isHuman) {
          this.renderer.triggerShockwave(ship.x, ship.y, 0.032, 0x57f2ff);
          this.addCallout(ship.x, ship.y - 2.4, 'CRYO VENT!', '#57f2ff', 1.15);
        }
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          if (pr.team !== ship.team && Math.hypot(pr.x - ship.x, pr.y - ship.y) < 11.5) {
            this.projectiles.splice(i, 1);
          }
        }
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - ship.x, e.y - ship.y);
          if (d < 12) {
            const ang = Math.atan2(e.y - ship.y, e.x - ship.x);
            e.vx += Math.cos(ang) * 18;
            e.vy += Math.sin(ang) * 18;
            this.damageEnemy(e, 24 * ship.stats.damageMult, 'thermal', ship, ang);
          }
        }
      }
    }

    if (inp.source === 'kbm' && inp.aimWorldX !== undefined && inp.aimWorldY !== undefined) {
      ship.angle = Math.atan2(inp.aimWorldY - ship.y, inp.aimWorldX - ship.x);
    } else if (inp.aimActive && Math.hypot(inp.aimX, inp.aimY) > 0.12) {
      ship.angle = Math.atan2(inp.aimY, inp.aimX);
    } else if (Math.hypot(inp.moveX, inp.moveY) > 0.15) {
      const target = Math.atan2(inp.moveY, inp.moveX);
      let diff = target - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += diff * Math.min(1, dt * 12);
    }

    // Split-keyboard P2 smart target tracking cone with asteroid LOS check + smooth angular lerp!
    if (ship.id === 'p2' && inp.source === 'kbm') {
      let bestDist = 42;
      let snapAng: number | null = null;
      if (this.isPvp) {
        const opp = this.players.find((p) => p.team !== ship.team && p.alive);
        if (opp) {
          const d = Math.hypot(opp.x - ship.x, opp.y - ship.y);
          const a = Math.atan2(opp.y - ship.y, opp.x - ship.x);
          if (this.raycastObstacles(ship.x, ship.y, a, d) >= d - 1.4) snapAng = a;
        }
      } else {
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - ship.x, e.y - ship.y);
          if (d < bestDist) {
            const a = Math.atan2(e.y - ship.y, e.x - ship.x);
            if (this.raycastObstacles(ship.x, ship.y, a, d) >= d - 1.4) {
              bestDist = d;
              snapAng = a;
            }
          }
        }
      }
      if (snapAng !== null && (inp.firePrimary || inp.fireSecondary || Math.hypot(inp.moveX, inp.moveY) < 0.1)) {
        let diff = snapAng - ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ship.angle += diff * Math.min(1, dt * 16);
      }
    }

    if (this.settings.aimAssist && (inp.firePrimary || inp.fireSecondary)) {
      let bestAngDiff = 0.24;
      let snapAngle = ship.angle;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - ship.x, e.y - ship.y) > 48) continue;
        const ang = Math.atan2(e.y - ship.y, e.x - ship.x);
        let diff = ang - ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < bestAngDiff) {
          bestAngDiff = Math.abs(diff);
          snapAngle = ang;
        }
      }
      ship.angle = snapAngle;
    }

    const accel = ship.stats.accel;
    const maxSpeed = ship.boostTimer > 0 ? ship.stats.maxSpeed * 1.95 : ship.stats.maxSpeed;
    ship.vx += inp.moveX * accel * dt;
    ship.vy += inp.moveY * accel * dt;

    const damping = Math.exp(-(ship.boostTimer > 0 ? 3.0 : 5.4) * dt);
    ship.vx *= damping;
    ship.vy *= damping;

    const spd = Math.hypot(ship.vx, ship.vy);
    if (spd > maxSpeed) {
      ship.vx = (ship.vx / spd) * maxSpeed;
      ship.vy = (ship.vy / spd) * maxSpeed;
    }

    // Edge-triggered Phase-Boost Dash
    if (inp.boost && ship.boostCd <= 0 && ship.capacitor >= 18) {
      if (ship.isHuman) this.input.consumeEdgeBuffer(slotIdx, 'boost');
      ship.capacitor -= 18;
      ship.boostCd = 0.72;
      ship.boostTimer = 0.24;
      ship.invulnTimer = Math.max(ship.invulnTimer, 0.28);
      const dirX = Math.hypot(inp.moveX, inp.moveY) > 0.1 ? inp.moveX : Math.cos(ship.angle);
      const dirY = Math.hypot(inp.moveX, inp.moveY) > 0.1 ? inp.moveY : Math.sin(ship.angle);
      const norm = Math.hypot(dirX, dirY) || 1;
      ship.vx = (dirX / norm) * ship.stats.maxSpeed * 1.9;
      ship.vy = (dirY / norm) * ship.stats.maxSpeed * 1.9;
      if (ship.isHuman) {
        this.audio.playBoost();
        this.input.triggerRumble(ship.gamepadIndex, 0.25, 0.4, 90);
      }
      this.renderer.spawnShockRing(ship.x, ship.y, ship.accentHex, 5.2, 0.28);
      this.renderer.spawnBurst(ship.x, ship.y, ship.accentHex, 22, 5, 18, 0.95, 0.38);
    }

    // Edge-triggered Parry-Reflect Pulse
    if (inp.parry && ship.parryCd <= 0 && ship.capacitor >= 14) {
      if (ship.isHuman) this.input.consumeEdgeBuffer(slotIdx, 'parry');
      ship.capacitor -= 14;
      ship.parryCd = ship.stats.hasParryOverclock ? 0.8 : 1.15;
      ship.parryTimer = 0.22;
      this.executeParryPulse(ship, ship.id === 'p1');
    }

    if (inp.firePrimary && !ship.overheated && ship.primaryCd <= 0) {
      this.firePrimaryWeapon(ship, ship.id === 'p1');
    }

    if (inp.fireSecondary && ship.secondaryCd <= 0 && ship.capacitor >= 22) {
      this.fireSecondaryWeapon(ship, ship.id === 'p1');
    }

    this.integrateShipPosition(ship, dt);
  }

  private updateRivalBotShip(bot: CombatShip, dt: number): void {
    if (!bot.alive) return;
    const target = this.players.find((p) => p.team === 'ally' && p.alive);
    if (!target) return;

    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy) || 1;
    const angToTarget = Math.atan2(dy, dx);
    const orbitDir = Math.sin(this.elapsedSec * 0.7) > 0 ? 1 : -1;

    let mx = 0;
    let my = 0;
    if (dist > 20) {
      mx += dx / dist;
      my += dy / dist;
    } else if (dist < 12) {
      mx -= dx / dist;
      my -= dy / dist;
    }
    mx += (-dy / dist) * orbitDir * 0.85;
    my += (dx / dist) * orbitDir * 0.85;

    let wantBoost = false;
    let wantParry = false;
    // Roll parry decision ONCE per incoming projectile ID (fixes 60Hz ~99% parry exploit!)
    const parryChance = this.pvpBotDifficulty === 'fair' ? 0.32 : this.pvpBotDifficulty === 'veteran' ? 0.58 : 0.84;
    const aimWobble = this.pvpBotDifficulty === 'fair' ? 0.14 : this.pvpBotDifficulty === 'veteran' ? 0.08 : 0.04;
    for (const pr of this.projectiles) {
      if (pr.team === bot.team) continue;
      const pd = Math.hypot(pr.x - bot.x, pr.y - bot.y);
      if (pd < 7.5 && pr.parryable) {
        if (!this.botParryRolledIds.has(pr.id)) {
          this.botParryRolledIds.add(pr.id);
          if (Math.random() < parryChance) wantParry = true;
        }
      } else if (pd < 11) {
        wantBoost = true;
      }
    }
    if (this.botParryRolledIds.size > 240) this.botParryRolledIds.clear();

    const fakeInput: PlayerInputState = {
      moveX: mx,
      moveY: my,
      aimX: Math.cos(angToTarget + Math.sin(this.elapsedSec * 2.1) * aimWobble),
      aimY: Math.sin(angToTarget + Math.sin(this.elapsedSec * 2.1) * aimWobble),
      aimActive: true,
      firePrimary: dist < 44 && !bot.overheated,
      fireSecondary: dist < 34 && bot.capacitor >= (this.pvpBotDifficulty === 'fair' ? 58 : 42),
      boost: wantBoost,
      parry: wantParry,
      vent: bot.heat > bot.stats.maxHeat * 0.82,
      pause: false,
      source: 'bot',
    };
    this.updateHumanShip(bot, fakeInput, dt, 1);
  }

  private integrateShipPosition(ship: CombatShip, dt: number): void {
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    for (const obs of this.obstacles) {
      const dx = ship.x - obs.x;
      const dy = ship.y - obs.y;
      const minD = obs.r + 1.55;
      const d = Math.hypot(dx, dy);
      if (d < minD && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = obs.x + nx * minD;
        ship.y = obs.y + ny * minD;
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn < 0) {
          ship.vx -= nx * vn * 1.3;
          ship.vy -= ny * vn * 1.3;
        }
      }
    }

    const r = Math.hypot(ship.x, ship.y);
    if (r > this.arenaRadius) {
      const nx = ship.x / r;
      const ny = ship.y / r;
      ship.x = nx * this.arenaRadius;
      ship.y = ny * this.arenaRadius;
      ship.vx -= nx * 12 * dt;
      ship.vy -= ny * 12 * dt;
    }
  }

  private executeParryPulse(ship: CombatShip, broadcast: boolean): void {
    if (broadcast && this.net.isConnected) this.net.broadcastEvent('parry');
    const radius = ship.stats.hasParryOverclock ? 11.2 : 8.2;
    let reflected = 0;

    for (const pr of this.projectiles) {
      if (pr.team === ship.team || !pr.parryable) continue;
      if (Math.hypot(pr.x - ship.x, pr.y - ship.y) <= radius) {
        pr.team = ship.team;
        pr.ownerId = ship.id;
        const spd = Math.max(48, Math.hypot(pr.vx, pr.vy) * 2.1);
        pr.angle = ship.angle;
        pr.vx = Math.cos(ship.angle) * spd;
        pr.vy = Math.sin(ship.angle) * spd;
        pr.damage = Math.max(45, pr.damage * 3.2 * ship.stats.damageMult);
        pr.color = 0x52ffd8;
        pr.scale = Math.max(1.4, pr.scale * 1.35);
        pr.life = 1.6;
        pr.parryable = false;
        reflected++;
      }
    }

    for (const e of this.enemies) {
      const d = Math.hypot(e.x - ship.x, e.y - ship.y);
      if (d <= radius + e.radius) {
        if (e.primed === 'thermal') {
          this.triggerComboDetonation(e, 'implosion', ship);
        } else {
          const ang = Math.atan2(e.y - ship.y, e.x - ship.x);
          e.vx += Math.cos(ang) * 14;
          e.vy += Math.sin(ang) * 14;
        }
      }
    }

    if (reflected > 0) {
      if (ship.isHuman) this.parries += reflected;
      if (ship.id === 'p1') this.bumpStyle(reflected * 2);
      ship.capacitor = Math.min(ship.stats.maxCapacitor, ship.capacitor + reflected * 16);
      ship.shield = Math.min(ship.stats.maxShield, ship.shield + reflected * 10);
      if (ship.isHuman) {
        this.hitstopTimer = 0.055;
        this.audio.playParry();
        this.renderer.triggerShake(1.3, this.settings.screenShake);
        this.renderer.triggerShockwave(ship.x, ship.y, 0.048, 0x52ffd8);
        this.input.triggerRumble(ship.gamepadIndex, 0.7, 0.9, 140);
        this.addCallout(ship.x, ship.y - 2.6, reflected > 1 ? `MULTI-PARRY x${reflected}!` : 'PARRY REFLECT!', '#52ffd8', 1.3);
      } else {
        this.renderer.spawnShockRing(ship.x, ship.y, 0xff4d6d, 8.5, 0.32);
        this.addCallout(ship.x, ship.y - 2.4, 'RIVAL PARRY!', '#ff4d6d', 1.0);
      }
      this.renderer.spawnBurst(ship.x, ship.y, 0x52ffd8, 28, 8, 26, 1.2, 0.48);
    } else {
      if (ship.isHuman) this.audio.playUiClick(520);
      this.renderer.spawnShockRing(ship.x, ship.y, 0x3be8ff, radius * 0.85, 0.25);
    }
  }

  private raycastObstacles(ax: number, ay: number, angle: number, maxLen: number): number {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let best = maxLen;
    for (const obs of this.obstacles) {
      const ox = obs.x - ax;
      const oy = obs.y - ay;
      const proj = ox * dx + oy * dy;
      if (proj < 0 || proj > best) continue;
      const perpSq = ox * ox + oy * oy - proj * proj;
      const rSq = obs.r * obs.r;
      if (perpSq < rSq) {
        const hitT = proj - Math.sqrt(rSq - perpSq);
        if (hitT > 0 && hitT < best) best = hitT;
      }
    }
    return best;
  }

  private bumpStyle(points: number): void {
    this.styleScore += points;
    this.styleMult = Math.min(8, 1 + Math.floor(this.styleScore / 4));
    this.styleDecayTimer = 5.5;
  }

  private firePrimaryWeapon(ship: CombatShip, broadcast: boolean): void {
    ship.firingPrimaryNow = true;
    if (broadcast && this.net.isConnected) {
      this.net.broadcastEvent('firePrimary', { x: ship.x, y: ship.y, angle: ship.angle });
    }

    const kind = ship.stats.primaryWeapon;
    const sweetMult = ship.sweetSpotActive ? 1.35 : 1.0;
    const dmgBase = ship.stats.damageMult * sweetMult;
    const fr = ship.stats.fireRateMult;
    const twin = ship.stats.hasTwinBarrel;
    const muzzleX = ship.x + Math.cos(ship.angle) * 2.0;
    const muzzleY = ship.y + Math.sin(ship.angle) * 2.0;

    if (ship.id === 'p1') this.reticleRecoil = Math.min(1, this.reticleRecoil + 0.45);
    this.renderer.spawnBurst(muzzleX, muzzleY, kind === 'arc_flak' ? 0x9b6bff : kind === 'rail_lance' ? 0x3be8ff : 0xffd166, 4, 3, 10, 0.52, 0.14);

    const spawnBullet = (
      offsetSide: number,
      spread: number,
      speed: number,
      damage: number,
      element: DamageElement,
      color: number,
      scale: number,
      life: number,
      pierce = 0
    ) => {
      const ang = ship.angle + spread;
      const sx = ship.x + Math.cos(ship.angle) * 1.9 - Math.sin(ship.angle) * offsetSide;
      const sy = ship.y + Math.sin(ship.angle) * 1.9 + Math.cos(ship.angle) * offsetSide;
      this.projectiles.push({
        id: this.nextId++,
        ownerId: ship.id,
        team: ship.team,
        x: sx,
        y: sy,
        vx: Math.cos(ang) * speed + ship.vx * 0.14,
        vy: Math.sin(ang) * speed + ship.vy * 0.14,
        angle: ang,
        radius: 0.42 * scale,
        damage,
        element,
        life,
        maxLife: life,
        color,
        scale,
        pierce,
        homing: false,
        parryable: ship.team === 'rival',
        grazed: false,
        hitIds: pierce > 0 ? new Set() : undefined,
      });
    };

    let heatGain = 6;
    if (kind === 'rust_autocannon') {
      ship.primaryCd = 0.21 / fr;
      heatGain = 6.5;
      spawnBullet(0.5, (Math.random() - 0.5) * 0.08, 48, 17 * dmgBase, 'kinetic', 0xffc86b, 0.95, 1.05);
      if (twin) spawnBullet(-0.5, (Math.random() - 0.5) * 0.08, 48, 11 * dmgBase, 'kinetic', 0xffc86b, 0.85, 1.05);
    } else if (kind === 'rotary_gatling') {
      ship.primaryCd = 0.105 / fr;
      heatGain = 4.6;
      spawnBullet(0.65, (Math.random() - 0.5) * 0.11, 56, 15 * dmgBase, 'kinetic', 0xffd166, 1.0, 1.0);
      spawnBullet(-0.65, (Math.random() - 0.5) * 0.11, 56, 15 * dmgBase, 'kinetic', 0xffd166, 1.0, 1.0);
    } else if (kind === 'plasma_repeater') {
      ship.primaryCd = 0.165 / fr;
      heatGain = 7.2;
      spawnBullet(0.75, (Math.random() - 0.5) * 0.05, 52, 22 * dmgBase, 'thermal', 0xff6229, 1.28, 1.2);
      spawnBullet(-0.75, (Math.random() - 0.5) * 0.05, 52, 22 * dmgBase, 'thermal', 0xff6229, 1.28, 1.2);
    } else if (kind === 'arc_flak') {
      ship.primaryCd = 0.29 / fr;
      heatGain = 10.5;
      const pellets = twin ? 6 : 4;
      for (let i = 0; i < pellets; i++) {
        const sp = (i / (pellets - 1) - 0.5) * 0.42;
        spawnBullet(0, sp, 46, 17 * dmgBase, 'arc', 0x9b6bff, 1.1, 0.82);
      }
    } else if (kind === 'rail_lance') {
      ship.primaryCd = 0.44 / fr;
      heatGain = 16;
      const beamLen = this.raycastObstacles(muzzleX, muzzleY, ship.angle, 64);
      const bx = muzzleX + Math.cos(ship.angle) * beamLen;
      const by = muzzleY + Math.sin(ship.angle) * beamLen;
      this.flashBeams.push({ ax: muzzleX, ay: muzzleY, bx, by, width: 1.35, color: 0x3be8ff, life: 0.24, maxLife: 0.24 });
      this.renderer.spawnBurst(bx, by, 0x3be8ff, 14, 4, 18, 0.9, 0.35);
      this.applyHitscanBeam(ship, muzzleX, muzzleY, bx, by, 1.5, 76 * dmgBase, 'kinetic');
      if (twin) {
        this.flashBeams.push({ ax: muzzleX, ay: muzzleY, bx, by, width: 0.55, color: 0x9b6bff, life: 0.18, maxLife: 0.18 });
      }
      this.renderer.triggerShake(0.45, this.settings.screenShake);
    } else if (kind === 'solaris_beam') {
      // Balanced sustained tri-vector Solaris orbital laser (~205 base DPS, razor-sharp crisp golden beam!)
      ship.primaryCd = 0.095 / fr;
      heatGain = 4.8;
      for (const [spread, col, w, elem, mult] of [
        [0, 0xffe494, 0.78, 'thermal', 1.0],
        [0.045, 0x3be8ff, 0.34, 'arc', 0.38],
        [-0.045, 0xff8c38, 0.34, 'thermal', 0.38],
      ] as const) {
        const ang = ship.angle + spread;
        const len = this.raycastObstacles(muzzleX, muzzleY, ang, 52);
        const bx = muzzleX + Math.cos(ang) * len;
        const by = muzzleY + Math.sin(ang) * len;
        this.flashBeams.push({ ax: muzzleX, ay: muzzleY, bx, by, width: w, color: col, life: 0.11, maxLife: 0.11 });
        this.applyHitscanBeam(ship, muzzleX, muzzleY, bx, by, 1.15, 11.5 * dmgBase * mult, elem);
      }
    }

    ship.heat = Math.min(ship.stats.maxHeat, ship.heat + heatGain * ship.stats.heatGenMult);
    if (ship.heat >= ship.stats.maxHeat) {
      ship.overheated = true;
      if (ship.isHuman) this.audio.playOverheatAlarm();
      this.addCallout(ship.x, ship.y - 2.2, 'OVERHEAT — HIT R/X TO VENT!', '#ff5a36', 1.0);
    }

    const recoilPush = kind === 'solaris_beam' ? 0.18 : kind === 'rotary_gatling' ? 0.45 : 1.05;
    ship.vx -= Math.cos(ship.angle) * recoilPush;
    ship.vy -= Math.sin(ship.angle) * recoilPush;
    ship.fireRecoil = 1.0;

    if (ship.isHuman || ship.team === 'rival') {
      this.audio.playWeapon(kind, ship.sweetSpotActive, this.computePan(ship.x), ship.id, this.computeDistAtten(ship.x, ship.y));
      if (ship.isHuman) this.input.triggerRumble(ship.gamepadIndex, 0.12, 0.16, 36);
    }
  }

  private applyHitscanBeam(
    ship: CombatShip,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    halfWidth: number,
    damage: number,
    element: DamageElement
  ): void {
    const ang = Math.atan2(by - ay, bx - ax);
    if (ship.team === 'ally') {
      for (const e of this.enemies) {
        if (this.pointToSegmentDist(e.x, e.y, ax, ay, bx, by) <= e.radius + halfWidth) {
          this.damageEnemy(e, damage, element, ship, ang);
          this.renderer.spawnBurst(e.x, e.y, element === 'arc' ? 0x9b6bff : 0xfff0a8, 7, 4, 15, 0.75, 0.24);
        }
      }
      for (let pi = this.pylons.length - 1; pi >= 0; pi--) {
        const py = this.pylons[pi];
        if (this.pointToSegmentDist(py.x, py.y, ax, ay, bx, by) <= py.radius + halfWidth) {
          this.damagePylon(pi, damage);
        }
      }
      if (this.isPvp) {
        for (const rv of this.players) {
          if (rv.team === 'rival' && rv.alive && this.pointToSegmentDist(rv.x, rv.y, ax, ay, bx, by) <= 2.0 + halfWidth) {
            if (rv.isRemote && this.net.isConnected) {
              this.net.broadcastEvent('hitPlayer', { targetId: 'self', dmg: damage * 0.55, sourceX: ship.x, sourceY: ship.y }, rv.id);
            }
            this.damagePlayer(rv, damage * 0.55, ship.x, ship.y);
            if (ship.id === 'p1') this.triggerHitmarker(rv.shield > 0 ? 'shield' : 'normal');
          }
        }
      }
    } else {
      for (const al of this.players) {
        if (al.team === 'ally' && al.alive && this.pointToSegmentDist(al.x, al.y, ax, ay, bx, by) <= 1.8 + halfWidth) {
          this.damagePlayer(al, damage * 0.55, ship.x, ship.y);
        }
      }
    }
  }

  private fireSecondaryWeapon(ship: CombatShip, broadcast: boolean): void {
    ship.firingSecondaryNow = true;
    if (broadcast && this.net.isConnected) {
      this.net.broadcastEvent('fireSecondary', { x: ship.x, y: ship.y, angle: ship.angle });
    }

    const kind = ship.stats.secondaryWeapon;
    const dmg = ship.stats.damageMult;
    ship.capacitor -= 22;

    if (kind === 'tether_harpoon') {
      ship.secondaryCd = 1.45;
      ship.secondaryCdMax = 1.45;
      const mx = ship.x + Math.cos(ship.angle) * 2.0;
      const my = ship.y + Math.sin(ship.angle) * 2.0;
      let hitTarget: EnemyEntity | null = null;
      let bestDist = 36;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - mx, e.y - my);
        if (d > bestDist) continue;
        const ang = Math.atan2(e.y - my, e.x - mx);
        let diff = ang - ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.55) {
          bestDist = d;
          hitTarget = e;
        }
      }
      if (hitTarget) {
        this.flashBeams.push({ ax: mx, ay: my, bx: hitTarget.x, by: hitTarget.y, width: 0.9, color: 0x34f5a4, life: 0.35, maxLife: 0.35 });
        hitTarget.primed = 'arc';
        hitTarget.primeTimer = 5.0;
        hitTarget.linkedTimer = 4.5;
        this.damageEnemy(hitTarget, 48 * dmg, 'arc', ship, ship.angle);
        for (const o of this.enemies) {
          if (o.id === hitTarget.id) continue;
          const d = Math.hypot(o.x - hitTarget.x, o.y - hitTarget.y);
          if (d < 16 && d > 1) {
            o.vx += ((hitTarget.x - o.x) / d) * 26;
            o.vy += ((hitTarget.y - o.y) / d) * 26;
            o.linkedTimer = 4.5;
            this.flashBeams.push({ ax: hitTarget.x, ay: hitTarget.y, bx: o.x, by: o.y, width: 0.5, color: 0x34f5a4, life: 0.32, maxLife: 0.32 });
          }
        }
        this.addCallout(hitTarget.x, hitTarget.y - 2.2, 'HARPOON LINKED!', '#34f5a4', 1.15);
      } else {
        const ex = mx + Math.cos(ship.angle) * 26;
        const ey = my + Math.sin(ship.angle) * 26;
        this.flashBeams.push({ ax: mx, ay: my, bx: ex, by: ey, width: 0.65, color: 0x34f5a4, life: 0.22, maxLife: 0.22 });
      }
    } else if (kind === 'emp_torpedo') {
      ship.secondaryCd = 1.4;
      ship.secondaryCdMax = 1.4;
      this.projectiles.push({
        id: this.nextId++,
        ownerId: ship.id,
        team: ship.team,
        x: ship.x + Math.cos(ship.angle) * 2.0,
        y: ship.y + Math.sin(ship.angle) * 2.0,
        vx: Math.cos(ship.angle) * 35,
        vy: Math.sin(ship.angle) * 35,
        angle: ship.angle,
        radius: 1.05,
        damage: 58 * dmg,
        element: 'arc',
        life: 1.8,
        maxLife: 1.8,
        color: 0xa478ff,
        scale: 2.0,
        pierce: 0,
        homing: true,
        parryable: ship.team === 'rival',
        grazed: false,
        blastRadius: 8.5,
      });
    } else if (kind === 'singularity_mortar') {
      ship.secondaryCd = 2.1;
      ship.secondaryCdMax = 2.1;
      this.projectiles.push({
        id: this.nextId++,
        ownerId: ship.id,
        team: ship.team,
        x: ship.x + Math.cos(ship.angle) * 2.0,
        y: ship.y + Math.sin(ship.angle) * 2.0,
        vx: Math.cos(ship.angle) * 31,
        vy: Math.sin(ship.angle) * 31,
        angle: ship.angle,
        radius: 1.2,
        damage: 45 * dmg,
        element: 'grav',
        life: 0.95,
        maxLife: 0.95,
        color: 0xc95bff,
        scale: 2.1,
        pierce: 0,
        homing: false,
        parryable: false,
        grazed: false,
        isGravityWell: true,
        blastRadius: 11.5,
      });
    } else {
      ship.secondaryCd = 1.5;
      ship.secondaryCdMax = 1.5;
      for (let i = 0; i < 6; i++) {
        const sp = (i / 5 - 0.5) * 1.1;
        const ang = ship.angle + sp;
        this.projectiles.push({
          id: this.nextId++,
          ownerId: ship.id,
          team: ship.team,
          x: ship.x + Math.cos(ang) * 2.0,
          y: ship.y + Math.sin(ang) * 2.0,
          vx: Math.cos(ang) * 39,
          vy: Math.sin(ang) * 39,
          angle: ang,
          radius: 0.75,
          damage: 34 * dmg,
          element: 'grav',
          life: 2.1,
          maxLife: 2.1,
          color: 0x52ffd8,
          scale: 1.4,
          pierce: 0,
          homing: true,
          parryable: false,
          grazed: false,
        });
      }
    }

    if (ship.isHuman || ship.team === 'rival') {
      this.audio.playWeapon(kind, false, this.computePan(ship.x), ship.id, this.computeDistAtten(ship.x, ship.y));
      if (ship.isHuman) this.renderer.triggerShake(0.35, this.settings.screenShake);
    }
  }

  private updateCoopMechanics(dt: number): void {
    this.tetherActive = false;
    const allies = this.players.filter((p) => p.team === 'ally');
    if (allies.length < 2) return;

    for (const downed of allies) {
      if (downed.alive) continue;
      let rescuerNear = false;
      for (const helper of allies) {
        if (!helper.alive) continue;
        if (Math.hypot(helper.x - downed.x, helper.y - downed.y) < 7.5) {
          rescuerNear = true;
          downed.reviveProgress += dt / 2.2;
          if (downed.reviveProgress >= 1) {
            downed.alive = true;
            downed.reviveProgress = 0;
            downed.hull = downed.stats.maxHull * 0.6;
            downed.shield = downed.stats.maxShield;
            downed.invulnTimer = 2.0;
            this.audio.playParry();
            this.addCallout(downed.x, downed.y - 2, 'FIELD WELD REVIVE!', '#34f5a4', 1.3);
            this.renderer.spawnBurst(downed.x, downed.y, 0x34f5a4, 30, 6, 18, 1.1, 0.5);
          }
        }
      }
      if (!rescuerNear) downed.reviveProgress = Math.max(0, downed.reviveProgress - dt * 0.25);
    }

    const aliveAllies = allies.filter((p) => p.alive);
    if (aliveAllies.length >= 2) {
      const a = aliveAllies[0];
      const b = aliveAllies[1];
      if (Math.hypot(b.x - a.x, b.y - a.y) <= 24) {
        this.tetherActive = true;
        a.shield = Math.min(a.stats.maxShield, a.shield + 4 * dt);
        b.shield = Math.min(b.stats.maxShield, b.shield + 4 * dt);

        for (const e of this.enemies) {
          if (this.pointToSegmentDist(e.x, e.y, a.x, a.y, b.x, b.y) < e.radius + 1.1) {
            e.primed = 'arc';
            e.primeTimer = 4.5;
            this.damageEnemy(e, 46 * dt * Math.max(a.stats.damageMult, b.stats.damageMult), 'arc', a, 0);
          }
        }
      }
    }
  }

  private updatePippin(dt: number): void {
    const p1 = this.players[0];
    if (!this.pippin.active || !p1 || !p1.alive) return;

    const upgraded = p1.stats.hasPippinMod;
    let tx = p1.x + Math.cos(this.elapsedSec * 1.8) * 4.2;
    let ty = p1.y + Math.sin(this.elapsedSec * 1.8) * 4.2;

    let closestPk: PickupEntity | null = null;
    let bestD = upgraded ? 22 : 14;
    for (const pk of this.pickups) {
      const d = Math.hypot(pk.x - p1.x, pk.y - p1.y);
      if (d < bestD) {
        bestD = d;
        closestPk = pk;
      }
    }
    if (closestPk) {
      tx = closestPk.x;
      ty = closestPk.y;
    }

    this.pippin.vx += (tx - this.pippin.x) * (upgraded ? 12 : 8) * dt;
    this.pippin.vy += (ty - this.pippin.y) * (upgraded ? 12 : 8) * dt;
    this.pippin.vx *= 0.88;
    this.pippin.vy *= 0.88;
    this.pippin.x += this.pippin.vx * dt;
    this.pippin.y += this.pippin.vy * dt;
    this.pippin.angle = Math.atan2(this.pippin.vy, this.pippin.vx);

    this.pippin.fireCd -= dt;
    if (this.pippin.fireCd <= 0 && this.enemies.length > 0) {
      let nearest: EnemyEntity | null = null;
      let nd = upgraded ? 24 : 17;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.pippin.x, e.y - this.pippin.y);
        if (d < nd) {
          nd = d;
          nearest = e;
        }
      }
      if (nearest) {
        this.pippin.fireCd = upgraded ? 0.85 : 1.45;
        const ang = Math.atan2(nearest.y - this.pippin.y, nearest.x - this.pippin.x);
        this.projectiles.push({
          id: this.nextId++,
          ownerId: p1.id,
          team: 'ally',
          x: this.pippin.x,
          y: this.pippin.y,
          vx: Math.cos(ang) * 38,
          vy: Math.sin(ang) * 38,
          angle: ang,
          radius: 0.45,
          damage: (upgraded ? 18 : 10) * p1.stats.damageMult,
          element: 'arc',
          life: 0.9,
          maxLife: 0.9,
          color: 0xffd166,
          scale: 0.85,
          pierce: 0,
          homing: true,
          parryable: false,
          grazed: false,
        });
      }
    }

    this.pippin.repairCd -= dt;
    if (this.pippin.repairCd <= 0 && p1.hull < p1.stats.maxHull * 0.95) {
      this.pippin.repairCd = upgraded ? 2.5 : 4.2;
      p1.hull = Math.min(p1.stats.maxHull, p1.hull + (upgraded ? 12 : 6));
      this.renderer.spawnBurst(p1.x, p1.y, 0x34f5a4, 6, 2, 6, 0.55, 0.3);
    }
  }

  private updateHazards(dt: number): void {
    if (this.mission.hazardType === 'solar_flares') {
      if (this.solarFlareActive > 0) {
        this.solarFlareActive -= dt;
        if (this.solarFlareActive <= 0.15) {
          this.renderer.spawnBurst(this.solarFlareX, this.solarFlareY, 0xff6a24, 34, 6, 24, 1.4, 0.6);
          this.audio.playExplosion(0.8, this.computePan(this.solarFlareX), this.computeDistAtten(this.solarFlareX, this.solarFlareY));
          for (const p of this.players) {
            if (p.alive && Math.hypot(p.x - this.solarFlareX, p.y - this.solarFlareY) < 9.5) {
              this.damagePlayer(p, 18, this.solarFlareX, this.solarFlareY);
            }
          }
          for (const e of this.enemies) {
            if (Math.hypot(e.x - this.solarFlareX, e.y - this.solarFlareY) < 9.5) {
              this.damageEnemy(e, 45, 'thermal', this.players[0], Math.atan2(e.y - this.solarFlareY, e.x - this.solarFlareX));
            }
          }
          this.solarFlareActive = 0;
        }
        return;
      }

      this.solarFlareTimer -= dt;
      if (this.solarFlareTimer <= 0 && this.players[0]) {
        this.solarFlareTimer = 7.5;
        this.solarFlareActive = 2.0;
        this.solarFlareX = this.players[0].x + (Math.random() - 0.5) * 14;
        this.solarFlareY = this.players[0].y + (Math.random() - 0.5) * 14;
      }
    } else if (this.mission.hazardType === 'gravity_wells') {
      // Live environmental Singularity Pockets in Mission 5 & Abyssal Rift!
      if (this.gravWarnTimer > 0) {
        this.gravWarnTimer -= dt;
        if (this.gravWarnTimer <= 0) {
          this.gravWells.push({ x: this.gravWarnX, y: this.gravWarnY, radius: 14.5, life: 4.8, ownerTeam: 'enemy' });
          this.renderer.triggerShockwave(this.gravWarnX, this.gravWarnY, 0.036, 0x9b6bff);
          this.renderer.spawnBurst(this.gravWarnX, this.gravWarnY, 0x9b6bff, 22, 4, 15, 1.0, 0.5);
        }
        return;
      }
      this.gravHazardTimer -= dt;
      if (this.gravHazardTimer <= 0 && this.players[0]) {
        this.gravHazardTimer = 8.5;
        this.gravWarnTimer = 1.4;
        const a = Math.random() * Math.PI * 2;
        const d = 10 + Math.random() * 14;
        this.gravWarnX = Math.max(-this.arenaRadius + 10, Math.min(this.arenaRadius - 10, this.players[0].x + Math.cos(a) * d));
        this.gravWarnY = Math.max(-this.arenaRadius + 10, Math.min(this.arenaRadius - 10, this.players[0].y + Math.sin(a) * d));
      }
    }
  }

  private updateGravityWells(dt: number): void {
    for (let i = this.gravWells.length - 1; i >= 0; i--) {
      const gw = this.gravWells[i];
      gw.life -= dt;
      if (gw.life <= 0) {
        this.gravWells.splice(i, 1);
        continue;
      }
      if (gw.ownerTeam === 'enemy') {
        // Environmental Singularity gently pulls ships & curves nearby projectiles!
        for (const p of this.players) {
          if (!p.alive) continue;
          const dx = gw.x - p.x;
          const dy = gw.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < gw.radius && d > 1.2) {
            const pull = (1 - d / gw.radius) * 19;
            p.vx += (dx / d) * pull * dt;
            p.vy += (dy / d) * pull * dt;
          }
        }
        for (const pr of this.projectiles) {
          const dx = gw.x - pr.x;
          const dy = gw.y - pr.y;
          const d = Math.hypot(dx, dy);
          if (d < gw.radius && d > 1.0) {
            const pull = (1 - d / gw.radius) * 32;
            pr.vx += (dx / d) * pull * dt;
            pr.vy += (dy / d) * pull * dt;
            pr.angle = Math.atan2(pr.vy, pr.vx);
          }
        }
      }
      for (const e of this.enemies) {
        const dx = gw.x - e.x;
        const dy = gw.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d < gw.radius && d > 0.5) {
          const pull = (1 - d / gw.radius) * (e.type.startsWith('boss_') ? 14 : 52);
          e.vx += (dx / d) * pull * dt;
          e.vy += (dy / d) * pull * dt;
          e.linkedTimer = 3.0;
          if (gw.ownerTeam === 'ally' && e.primed === 'thermal') {
            this.triggerComboDetonation(e, 'implosion', this.players[0]);
          }
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const aliveAllies = this.players.filter((p) => p.team === 'ally' && p.alive);
    if (aliveAllies.length === 0) return;

    for (const e of this.enemies) {
      e.aiTimer += dt;
      e.fireCd -= dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      if (e.primeTimer > 0) {
        e.primeTimer -= dt;
        if (e.primeTimer <= 0) e.primed = 'none';
      }
      e.linkedTimer = Math.max(0, e.linkedTimer - dt);
      if (e.beamWindup > 0) e.beamWindup = Math.max(0, e.beamWindup - dt);

      let target = aliveAllies[0];
      let bestDist = Infinity;
      for (const p of aliveAllies) {
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const angToP = Math.atan2(dy, dx);

      if (e.type === 'skiff') {
        const push = dist > 14 ? 1 : dist < 9 ? -0.8 : 0.1;
        e.vx += ((dx / dist) * push + (-dy / dist) * e.strafeDir * 0.95) * e.speed * 2.2 * dt;
        e.vy += ((dy / dist) * push + (dx / dist) * e.strafeDir * 0.95) * e.speed * 2.2 * dt;
        e.angle = angToP;
        if (e.fireCd <= 0 && dist < 34) {
          e.fireCd = 1.45;
          this.spawnEnemyShot(e.x, e.y, angToP, 23, 10, 0xff5a36, 0.95);
        }
      } else if (e.type === 'phalanx') {
        let diff = angToP - e.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.angle += Math.max(-1.35 * dt, Math.min(1.35 * dt, diff));
        const push = dist > 16 ? 1 : dist < 11 ? -0.4 : 0;
        e.vx += Math.cos(e.angle) * push * e.speed * 2.0 * dt;
        e.vy += Math.sin(e.angle) * push * e.speed * 2.0 * dt;
        if (e.fireCd <= 0 && dist < 36) {
          e.fireCd = 1.85;
          for (const sp of [-0.18, 0, 0.18]) {
            this.spawnEnemyShot(e.x, e.y, e.angle + sp, 21, 12, 0x39b8ff, 1.15);
          }
        }
      } else if (e.type === 'stalker') {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx *= 0.85;
          e.vy *= 0.85;
          if (e.telegraphTimer > 0.35) {
            e.telegraphAngle = angToP;
            e.angle = angToP;
          }
          if (e.telegraphTimer <= 0) {
            this.spawnEnemyShot(e.x, e.y, e.telegraphAngle, 52, 24, 0xff245b, 1.55);
            this.audio.playWeapon('rail_lance', false, this.computePan(e.x), `e-${e.id}`, this.computeDistAtten(e.x, e.y));
            e.fireCd = 2.7;
          }
        } else {
          const push = dist < 24 ? -1 : dist > 38 ? 0.9 : 0;
          e.vx += ((dx / dist) * push + (-dy / dist) * e.strafeDir * 0.7) * e.speed * 2.2 * dt;
          e.vy += ((dy / dist) * push + (dx / dist) * e.strafeDir * 0.7) * e.speed * 2.2 * dt;
          e.angle = angToP;
          if (e.fireCd <= 0 && dist < 48) {
            // Check asteroid Line-Of-Sight before telegraphing so Stalkers strafe around rocks instead of shooting cover!
            const clearDist = this.raycastObstacles(e.x, e.y, angToP, dist);
            if (clearDist >= dist - 1.5) {
              e.telegraphTimer = 1.15;
              e.telegraphAngle = angToP;
              this.audio.playSniperCharge(this.computePan(e.x), this.computeDistAtten(e.x, e.y));
            } else {
              e.vx += (-dy / dist) * e.strafeDir * e.speed * 2.5 * dt;
              e.vy += (dx / dist) * e.strafeDir * e.speed * 2.5 * dt;
            }
          }
        }
      } else if (e.type === 'weaver') {
        const push = dist > 18 ? 0.8 : dist < 11 ? -0.7 : 0;
        e.vx += ((dx / dist) * push + (-dy / dist) * e.strafeDir * 1.1) * e.speed * 2.1 * dt;
        e.vy += ((dy / dist) * push + (dx / dist) * e.strafeDir * 1.1) * e.speed * 2.1 * dt;
        e.angle += dt * 1.8;
        if (e.pairId) {
          const partner = this.enemies.find((o) => o.id === e.pairId);
          if (partner && e.id < partner.id) {
            const pairDist = Math.hypot(partner.x - e.x, partner.y - e.y);
            if (pairDist < 28) {
              const pairAng = Math.atan2(partner.y - e.y, partner.x - e.x);
              const blockedDist = this.raycastObstacles(e.x, e.y, pairAng, pairDist);
              const endX = e.x + Math.cos(pairAng) * blockedDist;
              const endY = e.y + Math.sin(pairAng) * blockedDist;
              for (const p of aliveAllies) {
                if (this.pointToSegmentDist(p.x, p.y, e.x, e.y, endX, endY) < 1.55) {
                  this.damagePlayer(p, 16 * dt * 2.4, e.x, e.y);
                }
              }
            }
          }
        }
        if (e.fireCd <= 0 && dist < 34) {
          e.fireCd = 2.3;
          this.spawnEnemyShot(e.x, e.y, angToP, 20, 11, 0xc25bff, 1.05);
        }
      } else if (e.type === 'mend_drone') {
        let wounded: EnemyEntity | null = null;
        for (const ally of this.enemies) {
          if (ally.id !== e.id && ally.hp < ally.maxHp) {
            wounded = ally;
            break;
          }
        }
        const tx = wounded ? wounded.x + Math.cos(e.aiTimer * 2.2) * 5.5 : target.x - (dx / dist) * 24;
        const ty = wounded ? wounded.y + Math.sin(e.aiTimer * 2.2) * 5.5 : target.y - (dy / dist) * 24;
        e.vx += (tx - e.x) * 3.2 * dt;
        e.vy += (ty - e.y) * 3.2 * dt;
        if (wounded && Math.hypot(wounded.x - e.x, wounded.y - e.y) < 15) {
          wounded.hp = Math.min(wounded.maxHp, wounded.hp + 14 * dt);
          wounded.shield = Math.min(wounded.maxShield, wounded.shield + 10 * dt);
        }
      } else if (e.type === 'mortar') {
        const push = dist < 20 ? -0.6 : dist > 36 ? 0.6 : 0;
        e.vx += (dx / dist) * push * e.speed * 2 * dt;
        e.vy += (dy / dist) * push * e.speed * 2 * dt;
        e.angle = angToP;
        if (e.fireCd <= 0 && dist < 50) {
          e.fireCd = 2.75;
          const leadX = target.x + target.vx * 0.45;
          const leadY = target.y + target.vy * 0.45;
          const travel = 1.25;
          this.projectiles.push({
            id: this.nextId++,
            ownerId: String(e.id),
            team: 'enemy',
            x: e.x,
            y: e.y,
            vx: (leadX - e.x) / travel,
            vy: (leadY - e.y) / travel,
            angle: Math.atan2(leadY - e.y, leadX - e.x),
            radius: 0.9,
            damage: 24,
            element: 'thermal',
            life: travel,
            maxLife: travel,
            color: 0xff9e2c,
            scale: 1.5,
            pierce: 0,
            homing: false,
            parryable: false,
            grazed: false,
            isMortar: true,
            targetX: leadX,
            targetY: leadY,
            blastRadius: 5.6,
          });
        }
      } else if (e.type === 'boss_hearth') {
        const hpRatio = e.hp / e.maxHp;
        const newPhase = hpRatio < 0.35 ? 3 : hpRatio < 0.7 ? 2 : 1;
        if (newPhase !== e.phase) {
          e.phase = newPhase;
          e.beamWindup = 1.25;
          this.audio.setBossPhase(newPhase as 1 | 2 | 3);
          this.audio.playBossPhaseSting();
          this.renderer.triggerShockwave(e.x, e.y, 0.055, 0xff6229);
          this.addCallout(e.x, e.y - 5, `HEARTH-09 PHASE ${newPhase}!`, '#ff6229', 1.45);
          // Spawn escort wing on boss phase transition!
          for (let s = 0; s < 2; s++) {
            const pt = this.findClearSpawnPoint(e.x, e.y, 2, 10, 15);
            this.enemies.push(this.createEnemy(newPhase === 3 ? 'weaver' : 'skiff', pt.x, pt.y, 1));
          }
          this.callbacks.onComms('sera', newPhase === 2 ? 'Hearth-09 vented its furnace locks—smash its orbiting Radiator Pods to weaken its armor!' : 'Core exposed! Pour everything into Hearth-09!');
        }
        e.vx += (dx / dist) * (dist > 20 ? 1 : -0.3) * e.speed * 1.4 * dt;
        e.vy += (dy / dist) * (dist > 20 ? 1 : -0.3) * e.speed * 1.4 * dt;
        e.beamActive = e.phase >= 2;
        if (e.beamWindup <= 0) {
          e.beamAngle += dt * (e.phase === 3 ? 0.62 : 0.42);
        }
        // Only deal beam damage after 1.25s wind-up completes, AND respect asteroid cover!
        if (e.beamActive && e.beamWindup <= 0) {
          for (const offset of [0, Math.PI]) {
            const ba = e.beamAngle + offset;
            const len = this.raycastObstacles(e.x, e.y, ba, 28);
            const bx = e.x + Math.cos(ba) * len;
            const by = e.y + Math.sin(ba) * len;
            for (const p of aliveAllies) {
              if (this.pointToSegmentDist(p.x, p.y, e.x, e.y, bx, by) < 1.8) {
                this.damagePlayer(p, 26 * dt * 2.2, e.x, e.y);
              }
            }
          }
        }
        if (e.fireCd <= 0) {
          e.fireCd = e.phase === 3 ? 0.72 : 1.05;
          const count = e.phase === 3 ? 12 : 8;
          for (let i = 0; i < count; i++) {
            const a = angToP + (i / count) * Math.PI * 2 + e.aiTimer * 0.4;
            this.spawnEnemyShot(e.x, e.y, a, 20 + e.phase * 3, 14, 0xff5a1f, 1.35);
          }
        }
      } else if (e.type === 'boss_archon') {
        const hpRatio = e.hp / e.maxHp;
        const newPhase = hpRatio < 0.34 ? 3 : hpRatio < 0.68 ? 2 : 1;
        if (newPhase !== e.phase) {
          e.phase = newPhase;
          e.beamWindup = 1.25;
          this.audio.setBossPhase(newPhase as 1 | 2 | 3);
          this.audio.playBossPhaseSting();
          this.renderer.triggerShockwave(e.x, e.y, 0.068, 0xffd166);
          this.addCallout(e.x, e.y - 6, `ARCHON-IX // PHASE ${newPhase}`, '#ffd166', 1.55);
          // Reinforce Sovereign with Royal Guard escorts!
          for (let s = 0; s < 2; s++) {
            const pt = this.findClearSpawnPoint(e.x, e.y, 2, 11, 16);
            this.enemies.push(this.createEnemy(newPhase === 3 ? 'stalker' : 'skiff', pt.x, pt.y, 1));
          }
          if (newPhase === 2) {
            this.callbacks.onComms('lyra', 'Solar Convergence beams active! Shatter its orbiting Shield Petals to expose its core!');
          } else {
            this.callbacks.onComms('sera', 'MELTDOWN PHASE! Parry its golden bolts straight back into Archon’s heart!');
          }
        }
        const tx = Math.cos(e.aiTimer * 0.35) * 14;
        const ty = Math.sin(e.aiTimer * 0.28) * 14;
        e.vx += (tx - e.x) * 1.1 * dt;
        e.vy += (ty - e.y) * 1.1 * dt;

        e.beamActive = e.phase >= 2;
        if (e.beamWindup <= 0) {
          e.beamAngle += dt * (e.phase === 3 ? -0.56 : 0.38);
        }
        if (e.beamActive && e.beamWindup <= 0) {
          const beamCount = e.phase === 3 ? 3 : 2;
          for (let b = 0; b < beamCount; b++) {
            const ba = e.beamAngle + (b / beamCount) * Math.PI * 2;
            const len = this.raycastObstacles(e.x, e.y, ba, 38);
            const bx = e.x + Math.cos(ba) * len;
            const by = e.y + Math.sin(ba) * len;
            for (const p of aliveAllies) {
              if (this.pointToSegmentDist(p.x, p.y, e.x, e.y, bx, by) < 1.9) {
                this.damagePlayer(p, 30 * dt * 2.2, e.x, e.y);
              }
            }
          }
        }

        if (e.fireCd <= 0) {
          e.fireCd = e.phase === 3 ? 0.55 : e.phase === 2 ? 0.78 : 0.92;
          const petals = e.phase === 3 ? 14 : 10;
          for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2 + Math.sin(e.aiTimer * 1.4) * 0.6;
            this.spawnEnemyShot(e.x, e.y, a, 21 + e.phase * 3, 15, i % 2 === 0 ? 0xffd166 : 0xff2c55, 1.4);
          }
          // Phase 1 dramatic converging solar lance triad aimed toward player!
          if (e.phase === 1) {
            for (const spread of [-0.14, 0, 0.14]) {
              this.spawnEnemyShot(e.x, e.y, angToP + spread, 27, 18, 0xfff0a8, 1.85);
            }
          } else {
            this.spawnEnemyShot(e.x, e.y, angToP, 26, 20, 0xfff0a8, 1.95);
          }
        }
      }

      // Tangential asteroid avoidance steering (glides smoothly around cover instead of jittering!)
      if (!e.type.startsWith('boss_')) {
        for (const obs of this.obstacles) {
          const odx = e.x - obs.x;
          const ody = e.y - obs.y;
          const avoidD = obs.r + e.radius + 3.2;
          const od = Math.hypot(odx, ody);
          if (od < avoidD && od > 0.01) {
            const nx = odx / od;
            const ny = ody / od;
            const tx = -ny * e.strafeDir;
            const ty = nx * e.strafeDir;
            const w = (1 - od / avoidD) * e.speed * 2.8;
            e.vx += (nx * 0.6 + tx * 1.2) * w * dt;
            e.vy += (ny * 0.6 + ty * 1.2) * w * dt;
          }
        }
      }

      e.vx *= Math.exp(-3.2 * dt);
      e.vy *= Math.exp(-3.2 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (!e.type.startsWith('boss_')) {
        for (const obs of this.obstacles) {
          const odx = e.x - obs.x;
          const ody = e.y - obs.y;
          const minD = obs.r + e.radius;
          const od = Math.hypot(odx, ody);
          if (od < minD && od > 0.001) {
            e.x = obs.x + (odx / od) * minD;
            e.y = obs.y + (ody / od) * minD;
          }
        }
      }

      // Soft separation between enemies
      for (const o of this.enemies) {
        if (o.id <= e.id) continue;
        const sdx = e.x - o.x;
        const sdy = e.y - o.y;
        const minD = e.radius + o.radius + 0.5;
        const sd = Math.hypot(sdx, sdy);
        if (sd < minD && sd > 0.01) {
          const push = (minD - sd) * 0.4;
          e.x += (sdx / sd) * push;
          e.y += (sdy / sd) * push;
          o.x -= (sdx / sd) * push;
          o.y -= (sdy / sd) * push;
        }
      }

      const er = Math.hypot(e.x, e.y);
      if (er > this.arenaRadius - 2) {
        e.x = (e.x / er) * (this.arenaRadius - 2);
        e.y = (e.y / er) * (this.arenaRadius - 2);
      }

      // Contact collision with crisp 0.45s cooldown + bounce knockback
      for (const p of aliveAllies) {
        const cdx = p.x - e.x;
        const cdy = p.y - e.y;
        const minC = p.stats.chassisTier * 0.4 + e.radius + 0.7;
        const cd = Math.hypot(cdx, cdy);
        if (cd < minC && cd > 0.001) {
          const nx = cdx / cd;
          const ny = cdy / cd;
          p.x = e.x + nx * (minC + 0.2);
          p.y = e.y + ny * (minC + 0.2);
          p.vx += nx * 16;
          p.vy += ny * 16;
          if (p.contactDamageCd <= 0) {
            p.contactDamageCd = 0.45;
            this.damagePlayer(p, 14, e.x, e.y);
          }
        }
      }
    }
  }

  private spawnEnemyShot(x: number, y: number, angle: number, speed: number, damage: number, color: number, scale: number): void {
    this.projectiles.push({
      id: this.nextId++,
      ownerId: 'enemy',
      team: 'enemy',
      x: x + Math.cos(angle) * 1.4,
      y: y + Math.sin(angle) * 1.4,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      radius: 0.48 * scale,
      damage,
      element: 'thermal',
      life: 2.6,
      maxLife: 2.6,
      color,
      scale,
      pierce: 0,
      homing: false,
      parryable: true,
      grazed: false,
    });
  }

  private damagePylon(pi: number, dmg: number): void {
    const py = this.pylons[pi];
    if (!py) return;
    py.hp -= dmg;
    this.triggerHitmarker('shield');
    this.audio.playHit(true, false, this.computePan(py.x), this.computeDistAtten(py.x, py.y));
    this.renderer.spawnBurst(py.x, py.y, 0x3be8ff, 8, 4, 14, 0.8, 0.3);
    if (py.hp <= 0) {
      const bossId = py.orbitBossId;
      this.pylons.splice(pi, 1);
      this.triggerHitmarker('kill');
      this.audio.playExplosion(1.25, this.computePan(py.x), this.computeDistAtten(py.x, py.y));
      this.renderer.triggerShockwave(py.x, py.y, 0.055, 0x3be8ff);
      this.renderer.spawnBurst(py.x, py.y, 0x3be8ff, 40, 8, 28, 1.45, 0.65);
      this.addCallout(py.x, py.y - 3, `${py.label} SHATTERED!`, '#3be8ff', 1.35);
      if (bossId !== undefined) {
        const boss = this.enemies.find((e) => e.id === bossId);
        if (boss) {
          boss.shield = Math.max(0, boss.shield - 140);
          boss.hp -= 120;
          boss.hitFlash = 1;
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;

      if (pr.homing) {
        let bestX = 0;
        let bestY = 0;
        let found = false;
        let bestD = 38;
        if (pr.team === 'ally') {
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - pr.x, e.y - pr.y);
            if (d < bestD) {
              bestD = d;
              bestX = e.x;
              bestY = e.y;
              found = true;
            }
          }
          for (const rv of this.players) {
            if (rv.team === 'rival' && rv.alive) {
              const d = Math.hypot(rv.x - pr.x, rv.y - pr.y);
              if (d < bestD) {
                bestD = d;
                bestX = rv.x;
                bestY = rv.y;
                found = true;
              }
            }
          }
        } else {
          for (const al of this.players) {
            if (al.team === 'ally' && al.alive) {
              const d = Math.hypot(al.x - pr.x, al.y - pr.y);
              if (d < bestD) {
                bestD = d;
                bestX = al.x;
                bestY = al.y;
                found = true;
              }
            }
          }
        }
        if (found) {
          const desired = Math.atan2(bestY - pr.y, bestX - pr.x);
          let diff = desired - pr.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pr.angle += Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
          const spd = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(pr.angle) * spd;
          pr.vy = Math.sin(pr.angle) * spd;
        }
      }

      // Swept segment start/end prevents high-speed bullet tunneling!
      const prevX = pr.x;
      const prevY = pr.y;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        if (pr.isMortar && pr.blastRadius) {
          this.renderer.spawnBurst(pr.x, pr.y, 0xff8c2b, 22, 5, 16, 1.2, 0.42);
          this.audio.playExplosion(0.65, this.computePan(pr.x), this.computeDistAtten(pr.x, pr.y));
          for (const p of this.players) {
            if (p.alive && Math.hypot(p.x - pr.x, p.y - pr.y) < pr.blastRadius) this.damagePlayer(p, pr.damage, pr.x, pr.y);
          }
        } else if (pr.isGravityWell) {
          this.spawnGravityWell(pr.x, pr.y, pr.team);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!pr.isMortar) {
        let hitObs = false;
        for (const obs of this.obstacles) {
          if (this.pointToSegmentDist(obs.x, obs.y, prevX, prevY, pr.x, pr.y) < obs.r + pr.radius * 0.6) {
            hitObs = true;
            this.renderer.spawnBurst(pr.x, pr.y, pr.color, 5, 3, 10, 0.6, 0.24);
            break;
          }
        }
        if (hitObs) {
          if (pr.isGravityWell) this.spawnGravityWell(pr.x, pr.y, pr.team);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.team === 'ally') {
        const owner = this.players.find((p) => p.id === pr.ownerId) ?? this.players[0];
        let consumed = false;

        for (let pi = this.pylons.length - 1; pi >= 0; pi--) {
          const py = this.pylons[pi];
          if (this.pointToSegmentDist(py.x, py.y, prevX, prevY, pr.x, pr.y) < py.radius + pr.radius) {
            this.damagePylon(pi, pr.damage);
            if (pr.pierce <= 0) {
              consumed = true;
              break;
            }
            pr.pierce--;
          }
        }

        if (!consumed) {
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const e = this.enemies[ei];
            if (pr.hitIds?.has(e.id)) continue;
            if (this.pointToSegmentDist(e.x, e.y, prevX, prevY, pr.x, pr.y) < e.radius + pr.radius) {
              if (pr.isGravityWell) {
                this.spawnGravityWell(pr.x, pr.y, 'ally');
                consumed = true;
                break;
              }
              if (pr.blastRadius) {
                this.renderer.spawnBurst(pr.x, pr.y, pr.color, 20, 6, 18, 1.1, 0.4);
                for (let oi = this.enemies.length - 1; oi >= 0; oi--) {
                  const oe = this.enemies[oi];
                  if (Math.hypot(oe.x - pr.x, oe.y - pr.y) < pr.blastRadius + oe.radius) {
                    const blastAng = Math.atan2(oe.y - pr.y, oe.x - pr.x);
                    this.damageEnemy(oe, pr.damage, pr.element, owner, blastAng);
                  }
                }
                consumed = true;
                break;
              }
              this.damageEnemy(e, pr.damage, pr.element, owner, pr.angle);
              pr.hitIds?.add(e.id);
              if (pr.pierce > 0) pr.pierce--;
              else {
                consumed = true;
                break;
              }
            }
          }
        }

        if (!consumed && this.isPvp) {
          for (const rv of this.players) {
            if (rv.team !== 'rival' || !rv.alive) continue;
            if (this.pointToSegmentDist(rv.x, rv.y, prevX, prevY, pr.x, pr.y) < 1.9 + pr.radius) {
              if (rv.isRemote && this.net.isConnected) {
                this.net.broadcastEvent('hitPlayer', { targetId: 'self', dmg: pr.damage * 0.65, sourceX: pr.x, sourceY: pr.y }, rv.id);
              }
              this.damagePlayer(rv, pr.damage * 0.65, pr.x, pr.y);
              if (owner?.id === 'p1') this.triggerHitmarker(rv.shield > 0 ? 'shield' : 'normal');
              this.renderer.spawnBurst(pr.x, pr.y, pr.color, 10, 4, 15, 0.85, 0.3);
              consumed = true;
              break;
            }
          }
        }

        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        let consumed = false;
        for (const p of this.players) {
          if (p.team === pr.team || !p.alive) continue;
          const d = this.pointToSegmentDist(p.x, p.y, prevX, prevY, pr.x, pr.y);
          if (d < 1.5 + pr.radius) {
            this.damagePlayer(p, pr.damage, prevX, prevY);
            this.renderer.spawnBurst(pr.x, pr.y, pr.color, 9, 4, 14, 0.8, 0.28);
            consumed = true;
            break;
          } else if (!pr.grazed && !pr.isMortar && d < 3.9 + pr.radius) {
            pr.grazed = true;
            if (p.id === 'p1') this.grazes++;
            p.capacitor = Math.min(p.stats.maxCapacitor, p.capacitor + 8);
            p.heat = Math.max(0, p.heat - 6);
            if (p.isHuman) {
              this.audio.playGraze();
              if (this.elapsedSec - this.lastGrazeCalloutAt > 0.75) {
                this.lastGrazeCalloutAt = this.elapsedSec;
                this.addCallout(p.x, p.y - 2.0, 'GRAZE +CAP', '#52ffd8', 0.85);
              }
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }
    }
  }

  private spawnGravityWell(x: number, y: number, team: 'ally' | 'enemy' | 'rival'): void {
    this.gravWells.push({ x, y, radius: 13.5, life: 3.4, ownerTeam: team });
    this.audio.playParry();
    this.renderer.triggerShockwave(x, y, 0.042, 0xc95bff);
    this.renderer.spawnBurst(x, y, 0xc95bff, 26, 4, 16, 1.15, 0.55);
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDmg: number,
    element: DamageElement,
    attacker: CombatShip | undefined,
    hitAngle: number
  ): void {
    if (e.hp <= 0) return;

    // If online client, forward hit claim to host and play local feedback only (NO ghost client kills/pickups!)
    if (this.net.isConnected && !this.net.isHost) {
      if (attacker?.id === 'p1') {
        this.net.broadcastEvent('hitEnemy', { enemyId: e.id, dmg: rawDmg, element, angle: hitAngle });
        this.audio.playHit(e.shield > 0, false, this.computePan(e.x), this.computeDistAtten(e.x, e.y));
        this.triggerHitmarker(e.shield > 0 ? 'shield' : 'normal');
        this.renderer.spawnBurst(e.x, e.y, e.shield > 0 ? 0x39b8ff : 0xff7b38, 5, 4, 14, 0.7, 0.24);
      }
      return;
    }

    let dmg = rawDmg;
    let isCrit = false;

    if (e.type.startsWith('boss_') && this.pylons.some((py) => py.orbitBossId === e.id)) {
      dmg *= 0.6;
      if (attacker?.id === 'p1' && this.elapsedSec - this.lastPodHintAt > 2.8) {
        this.lastPodHintAt = this.elapsedSec;
        this.addCallout(
          e.x,
          e.y - 4.8,
          e.type === 'boss_archon' ? 'PETALS SHIELDING (-40%) — SHATTER PODS!' : 'RADIATORS SHIELDING (-40%) — TARGET PODS!',
          '#ffd166',
          1.0
        );
      }
    }

    if (e.type === 'phalanx' && e.shield > 0) {
      const incomingFrom = Math.atan2(-Math.sin(hitAngle), -Math.cos(hitAngle));
      let diff = incomingFrom - e.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 1.15) {
        if (element === 'arc') dmg *= 1.85;
        else {
          dmg *= 0.28;
          this.renderer.spawnBurst(e.x + Math.cos(e.angle) * 2.1, e.y + Math.sin(e.angle) * 2.1, 0x39b8ff, 8, 5, 16, 0.7, 0.24);
          if (attacker?.id === 'p1' && this.elapsedSec - this.lastDeflectCalloutAt > 1.4) {
            this.lastDeflectCalloutAt = this.elapsedSec;
            this.addCallout(e.x, e.y - 2.6, 'FRONT SHIELD — FLANK / EMP!', '#84e8ff', 0.96);
          }
        }
      } else {
        dmg *= 1.85;
        isCrit = true;
      }
    }

    if (e.primed === 'arc' && element === 'kinetic') {
      this.triggerComboDetonation(e, 'shatter', attacker);
      isCrit = true;
    } else if (e.primed === 'thermal' && element === 'grav') {
      this.triggerComboDetonation(e, 'implosion', attacker);
      isCrit = true;
    } else if (element === 'arc') {
      e.primed = 'arc';
      e.primeTimer = 4.2;
      if (e.shield > 0) dmg *= 1.65;
    } else if (element === 'thermal') {
      e.primed = 'thermal';
      e.primeTimer = 4.2;
      if (e.shield <= 0) dmg *= 1.25;
    }

    if (e.linkedTimer > 0 && element === 'kinetic' && rawDmg >= 35) {
      for (const other of this.enemies) {
        if (other.id !== e.id && other.linkedTimer > 0 && other.hp > 0) {
          other.hp -= dmg * 0.6;
          other.hitFlash = 1;
          this.flashBeams.push({ ax: e.x, ay: e.y, bx: other.x, by: other.y, width: 0.45, color: 0x3be8ff, life: 0.16, maxLife: 0.16 });
        }
      }
    }

    const hadShield = e.shield > 0;
    if (e.shield > 0) {
      const absorbed = Math.min(e.shield, dmg);
      e.shield -= absorbed;
      dmg -= absorbed;
      if (e.shield <= 0 && attacker?.isHuman) {
        this.audio.playShieldBreak(this.computePan(e.x));
      }
    }
    if (dmg > 0) e.hp -= dmg;
    e.hitFlash = 1.0;

    if (attacker?.isHuman) {
      this.audio.playHit(hadShield, isCrit, this.computePan(e.x), this.computeDistAtten(e.x, e.y));
      if (attacker.id === 'p1') {
        this.triggerHitmarker(e.hp <= 0 ? 'kill' : isCrit ? 'crit' : hadShield ? 'shield' : 'normal');
      }
    }
    this.renderer.spawnBurst(e.x, e.y, isCrit ? 0xfff0a8 : hadShield ? 0x39b8ff : 0xff7b38, isCrit ? 10 : 5, 4, 15, 0.72, 0.25);

    if (e.hp <= 0) this.killEnemy(e);
  }

  private triggerComboDetonation(
    center: EnemyEntity,
    kind: 'shatter' | 'implosion',
    attacker: CombatShip | undefined
  ): void {
    center.primed = 'none';
    center.primeTimer = 0;
    this.combos++;
    this.bumpStyle(3);
    const bonus = (kind === 'shatter' ? 82 : 96) * (attacker?.stats.damageMult ?? 1) * (attacker?.stats.comboDmgMult ?? 1);
    const radius = kind === 'shatter' ? 12.5 : 14.5;
    const col = kind === 'shatter' ? 0x3be8ff : 0xff6229;

    this.audio.playComboDetonate(this.computePan(center.x));
    this.hitstopTimer = 0.04;
    this.renderer.triggerShake(1.05, this.settings.screenShake);
    this.renderer.triggerShockwave(center.x, center.y, 0.042, col);
    this.renderer.spawnBurst(center.x, center.y, col, 34, 7, 26, 1.35, 0.52);
    this.addCallout(
      center.x,
      center.y - 2.6,
      kind === 'shatter' ? 'KINETIC SHATTER!' : 'IMPLOSION NOVA!',
      kind === 'shatter' ? '#3be8ff' : '#ff8c38',
      1.32
    );

    for (const o of this.enemies) {
      if (o.hp <= 0) continue;
      const d = Math.hypot(o.x - center.x, o.y - center.y);
      if (d <= radius + o.radius) {
        o.hp -= bonus * (o.id === center.id ? 1 : 0.72);
        o.hitFlash = 1;
        if (kind === 'implosion' && d > 1) {
          o.vx += ((center.x - o.x) / d) * 18;
          o.vy += ((center.y - o.y) / d) * 18;
        }
      }
    }
  }

  private sweepDeadEnemies(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].hp <= 0) {
        this.killEnemy(this.enemies[i]);
      }
    }
  }

  private killEnemy(e: EnemyEntity): void {
    const idx = this.enemies.findIndex((o) => o.id === e.id);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.kills++;
    this.bumpStyle(e.type.startsWith('boss_') ? 10 : 1);

    const isBoss = e.type.startsWith('boss_');
    this.audio.playExplosion(isBoss ? 1.8 : e.type === 'phalanx' ? 1.15 : 0.82, this.computePan(e.x), this.computeDistAtten(e.x, e.y));
    this.renderer.triggerShake(isBoss ? 2.4 : 0.65, this.settings.screenShake);
    if (isBoss) {
      this.hitstopTimer = 0.14;
      this.renderer.triggerShockwave(e.x, e.y, 0.08, 0xffd166);
      this.addCallout(e.x, e.y - 4, e.type === 'boss_archon' ? 'ARCHON-IX SHATTERED!!' : 'HEARTH-09 DESTROYED!', '#ffd166', 1.65);
      this.pylons = this.pylons.filter((py) => py.orbitBossId !== e.id);
    }

    this.renderer.spawnBurst(e.x, e.y, 0xff8c2b, isBoss ? 85 : 22, 5, isBoss ? 34 : 20, isBoss ? 1.7 : 1.0, isBoss ? 0.95 : 0.5);
    this.renderer.spawnBurst(e.x, e.y, 0xfff0c8, isBoss ? 40 : 10, 3, 14, 0.8, 0.35);

    const scrapDrops = isBoss ? 8 : e.type === 'phalanx' || e.type === 'mortar' ? 3 : 1;
    for (let i = 0; i < scrapDrops; i++) {
      const a = Math.random() * Math.PI * 2;
      this.pickups.push({
        id: this.nextId++,
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * (4 + Math.random() * 6),
        vy: Math.sin(a) * (4 + Math.random() * 6),
        kind: isBoss && i < 2 ? 'starglass' : 'scrap',
        value: isBoss ? 30 : 14,
        life: 24,
      });
    }
    if (isBoss || Math.random() < 0.26) {
      this.pickups.push({
        id: this.nextId++,
        x: e.x,
        y: e.y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        kind: 'repair',
        value: 28,
        life: 22,
      });
    }
  }

  private damagePlayer(ship: CombatShip, amount: number, sourceX?: number, sourceY?: number): void {
    if (!ship.alive || ship.invulnTimer > 0) return;

    ship.shieldRegenDelay = 3.2;
    let rem = amount;
    let shieldBroke = false;
    const hadShield = ship.shield > 0;

    if (ship.shield > 0) {
      const abs = Math.min(ship.shield, rem);
      ship.shield -= abs;
      rem -= abs;
      ship.shieldHitPulse = 1.0;
      // 0.18s Shield-Break Gate absorbs single-hit overflow cleanly!
      if (ship.shield <= 0) {
        shieldBroke = true;
        rem = 0;
        ship.invulnTimer = Math.max(ship.invulnTimer, 0.18);
        this.audio.playShieldBreak(this.computePan(ship.x));
        this.renderer.spawnShockRing(ship.x, ship.y, 0x3be8ff, 4.6, 0.3);
        this.renderer.spawnBurst(ship.x, ship.y, 0x3be8ff, 18, 5, 16, 0.9, 0.35);
        if (ship.id === 'p1') this.addCallout(ship.x, ship.y - 2.3, 'SHIELD BREAK!', '#3be8ff', 1.1);
      }
    }

    if (rem > 0) {
      ship.hull -= rem;
      if (ship.id === 'p1') this.damageTaken += rem;
      if (ship.isHuman) {
        this.renderer.triggerShake(0.8, this.settings.screenShake);
        this.input.triggerRumble(ship.gamepadIndex, 0.5, 0.85, 130);
      }
    }

    // Add directional radial damage arc for P1!
    if (ship.id === 'p1') {
      const ang =
        sourceX !== undefined && sourceY !== undefined
          ? Math.atan2(sourceY - ship.y, sourceX - ship.x)
          : Math.random() * Math.PI * 2;
      this.damageArcs.push({ angle: ang, life: 0.45, maxLife: 0.45, shieldOnly: rem <= 0 && hadShield });
    }

    if (ship.isHuman && !shieldBroke) {
      this.audio.playHit(rem <= 0, false, this.computePan(ship.x));
    }

    if (ship.hull <= 0) {
      if (!this.isPvp && this.pippin.active && !this.autoJumpStartUsed) {
        this.autoJumpStartUsed = true;
        ship.hull = ship.stats.maxHull * 0.48;
        ship.shield = ship.stats.maxShield;
        ship.invulnTimer = 2.0;
        this.audio.playPippinChirp(true);
        this.renderer.triggerShockwave(ship.x, ship.y, 0.05, 0xffd166);
        this.addCallout(ship.x, ship.y - 2.6, 'PIPPIN EMERGENCY JUMP-START!!', '#ffd166', 1.35);
        this.callbacks.onComms('pippin', 'FRANTIC HEROIC CHIRP!! (Pippin overcharged your core right before hull breach!)');
        return;
      }

      ship.hull = 0;
      ship.alive = false;
      this.audio.playExplosion(1.3, this.computePan(ship.x));
      this.renderer.spawnBurst(ship.x, ship.y, 0xff4d36, 42, 6, 24, 1.3, 0.7);
      if (!this.isPvp && this.players.filter((p) => p.team === 'ally' && p.alive).length > 0) {
        this.addCallout(ship.x, ship.y - 2, 'ESCAPE POD — FLY NEAR TO REVIVE!', '#34f5a4', 1.25);
      }
    }
  }

  private updatePickups(dt: number): void {
    const collectors = this.players.filter((p) => p.team === 'ally' && p.alive);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      pk.vx *= 0.92;
      pk.vy *= 0.92;

      let pullX = 0;
      let pullY = 0;
      let minD = 13;
      let pulledBy: CombatShip | null = null;
      for (const p of collectors) {
        const d = Math.hypot(p.x - pk.x, p.y - pk.y);
        if (d < minD) {
          minD = d;
          pullX = p.x;
          pullY = p.y;
          pulledBy = p;
        }
      }
      if (this.pippin.active) {
        const pd = Math.hypot(this.pippin.x - pk.x, this.pippin.y - pk.y);
        if (pd < minD) {
          minD = pd;
          pullX = this.pippin.x;
          pullY = this.pippin.y;
          pulledBy = this.players[0];
        }
      }

      if (pulledBy) {
        const ang = Math.atan2(pullY - pk.y, pullX - pk.x);
        pk.vx += Math.cos(ang) * 48 * dt;
        pk.vy += Math.sin(ang) * 48 * dt;
      }

      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;

      if (pulledBy && minD < 2.2) {
        this.audio.playPickup();
        if (pk.kind === 'scrap') this.scrapCollected += Math.round(pk.value * (1 + (this.styleMult - 1) * 0.1));
        else if (pk.kind === 'starglass') {
          this.starGlassCollected += 1;
          this.addCallout(pk.x, pk.y - 1.5, '+1 STAR-GLASS', '#3be8ff', 1.05);
        } else if (pk.kind === 'repair') {
          pulledBy.hull = Math.min(pulledBy.stats.maxHull, pulledBy.hull + pk.value);
          this.addCallout(pk.x, pk.y - 1.5, `+${pk.value} HULL`, '#34f5a4', 0.95);
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private checkMatchFlow(): void {
    if (this.missionEnded) return;

    if (this.isPvp) {
      const alliesAlive = this.players.some((p) => p.team === 'ally' && p.alive);
      const rivalsAlive = this.players.some((p) => p.team === 'rival' && p.alive);
      if (!alliesAlive || !rivalsAlive) {
        this.missionEnded = true;
        const won = alliesAlive;
        const winnerShip = this.players.find((p) => p.alive);
        const winner = winnerShip?.label ?? (won ? 'CINDER-1' : 'RIVAL');
        const winnerTeam: 'ally' | 'rival' = won ? 'ally' : 'rival';
        const winnerPeerId = winnerShip ? (winnerShip.id === 'p1' ? this.net.selfPeerId : winnerShip.id) : undefined;
        if (this.net.isConnected && this.net.isHost) {
          this.net.broadcastWorldSync(
            this.buildNetWorldSync(won ? 'victory' : 'gameover', winner, winnerTeam, winnerPeerId),
            true
          );
        }
        this.clearOverlay();
        this.audio.setThrusterLevel(0);
        this.audio.setLaserBeamActive(false);
        this.audio.setMood(won ? 'victory' : 'hangar', 0.6);
        this.callbacks.onMissionComplete(this.buildSummary(won, winner));
      }
      return;
    }

    const anyAllyAlive = this.players.some((p) => p.team === 'ally' && p.alive);
    if (!anyAllyAlive) {
      this.missionEnded = true;
      if (this.net.isConnected && this.net.isHost) {
        this.net.broadcastWorldSync(this.buildNetWorldSync(this.mission.isEndgame ? 'victory' : 'gameover'), true);
      }
      this.clearOverlay();
      this.audio.setThrusterLevel(0);
      this.audio.setMood('hangar', 0.3);
      if (this.mission.isEndgame) {
        this.callbacks.onMissionComplete(this.buildSummary(true));
      } else {
        this.callbacks.onMissionFailed(this.buildSummary(false));
      }
      return;
    }

    const nonBossPylons = this.pylons.filter((py) => py.orbitBossId === undefined);
    if (this.enemies.length === 0 && nonBossPylons.length === 0 && (!this.net.isConnected || this.net.isHost)) {
      const nextIdx = this.waveIndex + 1;
      if (this.mission.isEndgame || nextIdx < this.mission.waves.length) {
        this.spawnWave(nextIdx);
      } else {
        this.missionEnded = true;
        if (this.net.isConnected && this.net.isHost) {
          this.net.broadcastWorldSync(this.buildNetWorldSync('victory'), true);
        }
        this.clearOverlay();
        this.audio.setThrusterLevel(0);
        this.audio.setMood('victory', 0.7);
        this.callbacks.onMissionComplete(this.buildSummary(true));
      }
    }
  }

  private renderFrame(dt: number): void {
    // Zero-GC reusable frame sync buffers (no per-frame .map() array churn!)
    this.playersSyncBuf.length = 0;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      this.playersSyncBuf.push({
        id: p.id,
        x: p.x,
        y: p.y,
        angle: p.angle,
        vx: p.vx,
        vy: p.vy,
        heatRatio: p.heat / p.stats.maxHeat,
        shieldRatio: p.stats.maxShield > 0 ? p.shield / p.stats.maxShield : 0,
        shieldHitPulse: p.shieldHitPulse,
        boosting: p.boostTimer > 0,
        alive: p.alive,
        stats: p.stats,
        accent: p.accentHex,
      });
    }
    this.renderer.syncPlayers(this.playersSyncBuf, dt);

    this.renderer.syncPippin(this.pippin.x, this.pippin.y, this.pippin.angle, this.pippin.hat, this.pippin.active);

    this.enemiesSyncBuf.length = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      this.enemiesSyncBuf.push({
        id: e.id,
        type: e.type,
        x: e.x,
        y: e.y,
        angle: e.angle,
        hitFlash: e.hitFlash,
        shieldRatio: e.maxShield > 0 ? e.shield / e.maxShield : 0,
        primed: e.primed,
      });
    }
    this.renderer.syncEnemies(this.enemiesSyncBuf, dt);

    this.pylonsSyncBuf.length = 0;
    for (let i = 0; i < this.pylons.length; i++) {
      const p = this.pylons[i];
      this.pylonsSyncBuf.push({ id: p.id, x: p.x, y: p.y, hpRatio: p.hp / p.maxHp, isPod: p.orbitBossId !== undefined });
    }
    this.renderer.syncPylons(this.pylonsSyncBuf);

    this.pickupsSyncBuf.length = 0;
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      this.pickupsSyncBuf.push({ id: p.id, x: p.x, y: p.y, kind: p.kind });
    }
    this.renderer.syncPickups(this.pickupsSyncBuf);
    this.renderer.syncProjectiles(this.projectiles);

    this.beamsBuf.length = 0;
    const beams = this.beamsBuf;

    for (const fb of this.flashBeams) {
      beams.push({
        ax: fb.ax,
        ay: fb.ay,
        bx: fb.bx,
        by: fb.by,
        width: fb.width * (0.5 + 0.5 * (fb.life / fb.maxLife)),
        color: fb.color,
        opacity: Math.min(1, (fb.life / fb.maxLife) * 1.15),
      });
    }

    // Glowing shield-tether beams connecting orbiting boss pods to their boss core!
    for (const py of this.pylons) {
      if (py.orbitBossId !== undefined) {
        const boss = this.enemies.find((e) => e.id === py.orbitBossId);
        if (boss) {
          beams.push({
            ax: boss.x,
            ay: boss.y,
            bx: py.x,
            by: py.y,
            width: 0.42,
            color: boss.type === 'boss_archon' ? 0xffd166 : 0x3be8ff,
            opacity: 0.72,
          });
        }
      }
    }

    const aliveAllies = this.players.filter((p) => p.team === 'ally' && p.alive);
    if (this.tetherActive && aliveAllies.length >= 2) {
      beams.push({ ax: aliveAllies[0].x, ay: aliveAllies[0].y, bx: aliveAllies[1].x, by: aliveAllies[1].y, width: 0.72, color: 0x3be8ff, opacity: 0.92 });
    }
    for (const e of this.enemies) {
      if (e.type === 'stalker' && e.telegraphTimer > 0) {
        const len = this.raycastObstacles(e.x, e.y, e.telegraphAngle, 52);
        beams.push({
          ax: e.x,
          ay: e.y,
          bx: e.x + Math.cos(e.telegraphAngle) * len,
          by: e.y + Math.sin(e.telegraphAngle) * len,
          width: e.telegraphTimer < 0.35 ? 0.52 : 0.22,
          color: 0xff245b,
          opacity: 0.9,
        });
      }
      if (e.type === 'weaver' && e.pairId) {
        const partner = this.enemies.find((o) => o.id === e.pairId);
        if (partner && e.id < partner.id) {
          const pairDist = Math.hypot(partner.x - e.x, partner.y - e.y);
          if (pairDist < 28) {
            const pairAng = Math.atan2(partner.y - e.y, partner.x - e.x);
            const blockedDist = this.raycastObstacles(e.x, e.y, pairAng, pairDist);
            beams.push({
              ax: e.x,
              ay: e.y,
              bx: e.x + Math.cos(pairAng) * blockedDist,
              by: e.y + Math.sin(pairAng) * blockedDist,
              width: 0.62,
              color: 0xc25bff,
              opacity: 0.9,
            });
          }
        }
      }
      if (e.type === 'mend_drone') {
        const wounded = this.enemies.find((o) => o.id !== e.id && o.hp < o.maxHp && Math.hypot(o.x - e.x, o.y - e.y) < 15);
        if (wounded) {
          beams.push({ ax: e.x, ay: e.y, bx: wounded.x, by: wounded.y, width: 0.36, color: 0x34f5a4, opacity: 0.8 });
        }
      }
      if (e.beamActive && (e.type === 'boss_hearth' || e.type === 'boss_archon')) {
        const count = e.type === 'boss_archon' && e.phase === 3 ? 3 : 2;
        const maxLen = e.type === 'boss_archon' ? 38 : 28;
        const col = e.type === 'boss_archon' ? 0xffd166 : 0xff5a1f;
        const winding = e.beamWindup > 0;
        const flicker = winding ? (Math.sin(this.elapsedSec * 42) > 0 ? 0.6 : 0.2) : 0.92;
        for (let b = 0; b < count; b++) {
          const ba = e.beamAngle + (b / count) * Math.PI * 2;
          const len = this.raycastObstacles(e.x, e.y, ba, maxLen);
          beams.push({
            ax: e.x,
            ay: e.y,
            bx: e.x + Math.cos(ba) * len,
            by: e.y + Math.sin(ba) * len,
            width: winding ? 0.32 : 1.5,
            color: col,
            opacity: flicker,
          });
        }
      }
    }
    this.renderer.setBeams(beams);

    this.lightsBuf.length = 0;
    const lights = this.lightsBuf;
    for (const p of this.players) {
      if (!p.alive) continue;
      lights.push({ x: p.x, y: 2.2, z: p.y, color: p.accentHex, intensity: 4.2, distance: 16 });
    }
    for (const gw of this.gravWells) {
      lights.push({ x: gw.x, y: 2.5, z: gw.y, color: 0xc95bff, intensity: 16, distance: 22 });
    }
    for (const e of this.enemies) {
      if (e.type.startsWith('boss_')) lights.push({ x: e.x, y: 3.5, z: e.y, color: 0xff7b29, intensity: 16, distance: 26 });
    }
    for (let i = 0; i < Math.min(4, this.projectiles.length); i++) {
      const pr = this.projectiles[i];
      lights.push({ x: pr.x, y: 1.5, z: pr.y, color: pr.color, intensity: 5, distance: 10 });
    }
    this.renderer.applyDynamicLights(lights);

    let fx = 0;
    let fz = 0;
    let camHeight = 46;
    const activeArenaShips = this.isPvp ? this.players.filter((p) => p.alive) : this.players.filter((p) => p.isHuman && p.alive);
    if (activeArenaShips.length >= 2) {
      fx = (activeArenaShips[0].x + activeArenaShips[1].x) * 0.5;
      fz = (activeArenaShips[0].y + activeArenaShips[1].y) * 0.5;
      const spread = Math.hypot(activeArenaShips[1].x - activeArenaShips[0].x, activeArenaShips[1].y - activeArenaShips[0].y);
      camHeight = Math.max(46, Math.min(72, 42 + spread * 0.85));
    } else if (this.players[0]) {
      const p1 = this.players[0];
      fx = p1.x + Math.cos(p1.angle) * 4.2;
      fz = p1.y + Math.sin(p1.angle) * 4.2;
      camHeight = window.innerWidth < 760 ? 68 : 46;
    }

    if (!this.isPvp && !this.enemies.some((e) => e.type.startsWith('boss_'))) {
      this.audio.setCombatIntensity(Math.min(1, 0.35 + this.enemies.length * 0.08));
    }

    this.renderer.updateAndRender(dt, fx, fz, camHeight);
    this.drawDiegeticOverlay();
  }

  private drawOffscreenArrow(ctx: CanvasRenderingContext2D, wx: number, wy: number, w: number, h: number, color: string, tag?: string): void {
    const sc = this.renderer.worldToScreen(wx, wy);
    if (sc.x >= 18 && sc.x <= w - 18 && sc.y >= 18 && sc.y <= h - 18 && sc.visible) return;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const ang = Math.atan2(sc.y - cy, sc.x - cx);
    const px = Math.max(28, Math.min(w - 28, cx + Math.cos(ang) * (w * 0.43)));
    const py = Math.max(76, Math.min(h - 60, cy + Math.sin(ang) * (h * 0.39)));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -6.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (tag) {
      ctx.save();
      ctx.font = '900 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(tag, px, py - 12);
      ctx.restore();
    }
  }

  private drawDiegeticOverlay(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (this.overlayCanvas.width !== targetW || this.overlayCanvas.height !== targetH) {
      this.overlayCanvas.width = targetW;
      this.overlayCanvas.height = targetH;
    }
    const ctx = this.overlayCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Directional radial damage arcs around screen center!
    for (const da of this.damageArcs) {
      const alpha = (da.life / da.maxLife) * 0.65;
      const rad = Math.min(w, h) * 0.38;
      ctx.save();
      ctx.strokeStyle = da.shieldOnly ? `rgba(59, 232, 255, ${alpha})` : `rgba(255, 58, 92, ${alpha})`;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, rad, da.angle - 0.34, da.angle + 0.34);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.players) {
      if (p.team === 'rival' && p.alive) {
        this.drawOffscreenArrow(ctx, p.x, p.y, w, h, '#ff2c55', p.label.split(' ')[0]);
      }

      const sc = this.renderer.worldToScreen(p.x, p.y);
      if (!sc.visible) continue;

      if (!p.alive) {
        ctx.save();
        ctx.strokeStyle = '#34f5a4';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.08, p.reviveProgress));
        ctx.stroke();
        ctx.fillStyle = '#34f5a4';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('REVIVE POD', sc.x, sc.y - 34);
        ctx.restore();
        continue;
      }

      const r = 34;
      const heatRatio = Math.min(1, p.heat / p.stats.maxHeat);
      ctx.save();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r, -0.75, 0.75);
      ctx.stroke();

      ctx.strokeStyle = p.overheated ? '#ff2c55' : p.sweetSpotActive ? '#ffd166' : '#ff8c38';
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r, 0.75 - heatRatio * 1.5, 0.75);
      ctx.stroke();

      const capRatio = Math.min(1, p.capacitor / p.stats.maxCapacitor);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r, Math.PI - 0.75, Math.PI + 0.75);
      ctx.stroke();

      ctx.strokeStyle = '#3be8ff';
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r, Math.PI - 0.75, Math.PI - 0.75 + capRatio * 1.5);
      ctx.stroke();

      if (this.players.length > 1) {
        ctx.fillStyle = p.team === 'rival' ? '#ff4d6d' : '#a8eeff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, sc.x, sc.y - 42);
      }

      if (p.id === 'p1') {
        const tip = this.renderer.worldToScreen(p.x + Math.cos(p.angle) * 14, p.y + Math.sin(p.angle) * 14);
        ctx.strokeStyle = p.sweetSpotActive ? 'rgba(255, 209, 102, 0.5)' : 'rgba(59, 232, 255, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Reactive Reticle & Animated Hitmarkers at mouse aim point!
    const p1 = this.players[0];
    if (p1 && p1.alive && this.hasMouseReticle && !this.input.shouldShowTouchControls()) {
      const ret = this.renderer.worldToScreen(this.aimWorldX, this.aimWorldY);
      if (ret.visible) {
        const gap = 7 + this.reticleRecoil * 7;
        const len = 7;
        ctx.save();
        ctx.translate(ret.x, ret.y);
        ctx.strokeStyle = p1.overheated ? '#ff3b5c' : p1.sweetSpotActive ? '#ffd166' : 'rgba(130, 240, 255, 0.85)';
        ctx.lineWidth = 1.8;
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(gap, 0);
          ctx.lineTo(gap + len, 0);
          ctx.stroke();
        }
        ctx.fillStyle = p1.sweetSpotActive ? '#ffd166' : '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Hitmarker X-ticks on confirmed hits/crits/kills!
        if (this.hitmarkerTimer > 0) {
          const hmAlpha = Math.min(1, this.hitmarkerTimer / 0.12);
          const hmCol =
            this.hitmarkerKind === 'kill'
              ? `rgba(255, 62, 95, ${hmAlpha})`
              : this.hitmarkerKind === 'crit'
                ? `rgba(255, 209, 102, ${hmAlpha})`
                : this.hitmarkerKind === 'shield'
                  ? `rgba(59, 232, 255, ${hmAlpha})`
                  : `rgba(255, 255, 255, ${hmAlpha})`;
          ctx.strokeStyle = hmCol;
          ctx.lineWidth = this.hitmarkerKind === 'kill' ? 2.8 : 2.1;
          const rIn = 4;
          const rOut = this.hitmarkerKind === 'kill' ? 14 : 10;
          ctx.rotate(Math.PI / 4);
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(rIn, 0);
            ctx.lineTo(rOut, 0);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    for (const pr of this.projectiles) {
      if (pr.isMortar && pr.targetX !== undefined && pr.targetY !== undefined) {
        const c = this.renderer.worldToScreen(pr.targetX, pr.targetY);
        const edge = this.renderer.worldToScreen(pr.targetX + (pr.blastRadius ?? 5), pr.targetY);
        const rad = Math.max(18, Math.abs(edge.x - c.x));
        const pct = 1 - pr.life / pr.maxLife;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 118, 41, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 90, 31, 0.18)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, rad * pct, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (this.solarFlareActive > 0) {
      const c = this.renderer.worldToScreen(this.solarFlareX, this.solarFlareY);
      const edge = this.renderer.worldToScreen(this.solarFlareX + 9.5, this.solarFlareY);
      const rad = Math.max(30, Math.abs(edge.x - c.x));
      ctx.save();
      ctx.strokeStyle = '#ff5a1f';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 90, 31, 0.16)';
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SOLAR FLARE', c.x, c.y + 4);
      ctx.restore();
    }

    // Environmental Gravity Well warning ring
    if (this.gravWarnTimer > 0) {
      const c = this.renderer.worldToScreen(this.gravWarnX, this.gravWarnY);
      const edge = this.renderer.worldToScreen(this.gravWarnX + 14.5, this.gravWarnY);
      const rad = Math.max(28, Math.abs(edge.x - c.x));
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 107, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(155, 107, 255, 0.12)';
      ctx.fill();
      ctx.fillStyle = '#c8a6ff';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SINGULARITY WELL', c.x, c.y + 4);
      ctx.restore();
    }

    for (const gw of this.gravWells) {
      const c = this.renderer.worldToScreen(gw.x, gw.y);
      const edge = this.renderer.worldToScreen(gw.x + gw.radius, gw.y);
      const rad = Math.max(24, Math.abs(edge.x - c.x));
      ctx.save();
      ctx.strokeStyle = 'rgba(201, 91, 255, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, rad * (0.7 + 0.15 * Math.sin(this.elapsedSec * 9)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const e of this.enemies) {
      this.drawOffscreenArrow(ctx, e.x, e.y, w, h, e.type.startsWith('boss_') ? '#ffd166' : '#ff4d6d', e.type.startsWith('boss_') ? 'BOSS' : undefined);
      if (e.type.startsWith('boss_')) continue;
      const sc = this.renderer.worldToScreen(e.x, e.y);
      if (!sc.visible) continue;
      if (e.hp < e.maxHp || e.shield > 0 || e.primed !== 'none') {
        const bw = 34;
        ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
        ctx.fillRect(sc.x - bw / 2, sc.y - 26, bw, 5);
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(sc.x - bw / 2, sc.y - 26, bw * Math.max(0, e.hp / e.maxHp), 5);
        if (e.shield > 0) {
          ctx.fillStyle = '#39b8ff';
          ctx.fillRect(sc.x - bw / 2, sc.y - 31, bw * Math.max(0, e.shield / e.maxShield), 3);
        }
        if (e.primed !== 'none') {
          ctx.fillStyle = e.primed === 'arc' ? '#b488ff' : '#ff7b38';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(e.primed === 'arc' ? '⚡ARC' : '🔥BURN', sc.x, sc.y - 35);
        }
      }
    }

    for (const py of this.pylons) {
      const sc = this.renderer.worldToScreen(py.x, py.y);
      if (!sc.visible) continue;
      ctx.fillStyle = 'rgba(8,12,22,0.8)';
      ctx.fillRect(sc.x - 28, sc.y - 36, 56, 7);
      ctx.fillStyle = '#3be8ff';
      ctx.fillRect(sc.x - 28, sc.y - 36, 56 * Math.max(0, py.hp / py.maxHp), 7);
      ctx.fillStyle = '#d8f6ff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(py.label, sc.x, sc.y - 42);
    }

    for (const c of this.callouts) {
      const sc = this.renderer.worldToScreen(c.x, c.y);
      if (!sc.visible) continue;
      ctx.save();
      const alpha = Math.min(1, c.life / (c.maxLife * 0.45));
      ctx.globalAlpha = alpha;
      const fontPx = Math.round(12.5 * c.scale);
      ctx.font = `900 ${fontPx}px "Inter", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(c.text).width;
      const padX = 7;
      const pillH = fontPx + 6;
      ctx.fillStyle = 'rgba(6, 10, 20, 0.74)';
      ctx.beginPath();
      ctx.roundRect(sc.x - tw * 0.5 - padX, sc.y - pillH * 0.5, tw + padX * 2, pillH, 6);
      ctx.fill();
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, sc.x, sc.y + 0.5);
      ctx.restore();
    }

    // Translucent Tactical Mini-Radar (desktop upper-right below Scrap pill!)
    if (w >= 960 && this.players[0] && this.duelCountdown <= 0) {
      const rRad = 44;
      const rCx = w - 66;
      const rCy = 108;
      const scale = rRad / this.arenaRadius;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 14, 26, 0.62)';
      ctx.strokeStyle = 'rgba(59, 232, 255, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rCx, rCy, rRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(59, 232, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(rCx, rCy, rRad * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(140, 165, 200, 0.35)';
      for (const o of this.obstacles) {
        ctx.beginPath();
        ctx.arc(rCx + o.x * scale, rCy + o.y * scale, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const py of this.pylons) {
        ctx.fillStyle = '#3be8ff';
        ctx.fillRect(rCx + py.x * scale - 2, rCy + py.y * scale - 2, 4, 4);
      }
      for (const e of this.enemies) {
        ctx.fillStyle = e.type.startsWith('boss_') ? '#ffd166' : '#ff3b5c';
        const s = e.type.startsWith('boss_') ? 4.2 : 2.2;
        ctx.beginPath();
        ctx.arc(rCx + e.x * scale, rCy + e.y * scale, s, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const p of this.players) {
        if (!p.alive) continue;
        ctx.fillStyle = p.team === 'rival' ? '#ff2c55' : '#52ffd8';
        ctx.beginPath();
        ctx.arc(rCx + p.x * scale, rCy + p.y * scale, 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // PvP 3-2-1-FIGHT banner!
    if (this.duelCountdown > 0) {
      const num = Math.ceil(this.duelCountdown / 0.8);
      const label = num > 0 ? String(num) : 'FIGHT!';
      ctx.save();
      ctx.font = '900 84px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(label, w * 0.5 + 3, h * 0.42 + 3);
      ctx.fillStyle = num > 0 ? '#ffd166' : '#52ffd8';
      ctx.fillText(label, w * 0.5, h * 0.42);
      ctx.font = '800 14px monospace';
      ctx.fillStyle = '#a8eeff';
      ctx.fillText('CALDERA PROVING RING // LOCKING WEAPONS', w * 0.5, h * 0.42 + 54);
      ctx.restore();
    }
  }

  private pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.0001) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  }

  public getBossInfo(): { name: string; hp: number; maxHp: number; shield: number; maxShield: number; phase: number } | null {
    const b = this.enemies.find((e) => e.type.startsWith('boss_'));
    if (!b) return null;
    return {
      name: b.type === 'boss_archon' ? 'ARCHON-IX // THE HALO SOVEREIGN' : 'HEARTH-09 // INCINERATOR BARGE',
      hp: Math.max(0, Math.round(b.hp)),
      maxHp: b.maxHp,
      shield: Math.max(0, Math.round(b.shield)),
      maxShield: b.maxShield,
      phase: b.phase,
    };
  }
}
