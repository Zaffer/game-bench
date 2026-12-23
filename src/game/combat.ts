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

  public players: CombatShip[] = [];
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public gravWells: GravityWellEntity[] = [];
  public obstacles: Array<{ x: number; y: number; r: number }> = [];
  public pylons: PylonEntity[] = [];
  public pickups: PickupEntity[] = [];
  public callouts: FloatingCallout[] = [];
  private flashBeams: FlashBeam[] = [];

  public pippin = { x: -4, y: 4, vx: 0, vy: 0, angle: 0, fireCd: 0, repairCd: 0, hat: 'hardhat' as PippinHatId, active: true };

  public waveIndex = 0;
  public waveLabel = '';
  public waveBannerTimer = 0;
  public elapsedSec = 0;
  public hitstopTimer = 0;
  public scrapCollected = 0;
  public starGlassCollected = 0;
  public kills = 0;
  public parries = 0;
  public combos = 0;
  public tetherActive = false;

  public solarFlareActive = 0;
  public solarFlareX = 0;
  public solarFlareY = 0;

  private nextId = 1;
  private arenaRadius: number = WORLD_BOUNDS.radius;
  private solarFlareTimer = 8;
  private missionEnded = false;
  private autoJumpStartUsed = false;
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

  private wireNetworkHandlers(): void {
    this.net.onWorldSync = (sync: NetWorldSync) => {
      if (!this.active || this.net.isHost) return;
      this.waveIndex = sync.waveIndex;
      this.waveLabel = sync.waveLabel;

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
          nextEnemies.push(existing);
        } else {
          const ne = this.createEnemy(se.type, se.x, se.y, 1);
          ne.id = se.id;
          ne.hp = se.hp;
          ne.maxHp = se.maxHp;
          ne.shield = se.shield;
          ne.maxShield = se.maxShield;
          ne.angle = se.angle;
          nextEnemies.push(ne);
        }
      }
      this.enemies = nextEnemies;

      this.pylons = sync.pylons.map((sp) => ({
        id: sp.id,
        x: sp.x,
        y: sp.y,
        hp: sp.hp,
        maxHp: sp.maxHp,
        radius: 2.4,
        label: 'ANCHOR PYLON',
      }));
    };

    this.net.onNetEvent = (peerId, ev) => {
      if (!this.active) return;
      const peerShip = this.players.find((p) => p.id === peerId);
      if (ev.type === 'firePrimary' && peerShip && peerShip.alive) {
        this.firePrimaryWeapon(peerShip, false);
      } else if (ev.type === 'fireSecondary' && peerShip && peerShip.alive) {
        this.fireSecondaryWeapon(peerShip, false);
      } else if (ev.type === 'parry' && peerShip && peerShip.alive) {
        this.executeParryPulse(peerShip, false);
      } else if (ev.type === 'hitEnemy' && this.net.isHost) {
        const payload = ev.payload as { enemyId: number; dmg: number; element: DamageElement; angle: number };
        const target = this.enemies.find((e) => e.id === payload?.enemyId);
        if (target) this.damageEnemy(target, payload.dmg, payload.element, peerShip, payload.angle);
      } else if (ev.type === 'hitPlayer') {
        const payload = ev.payload as { targetId: string; dmg: number };
        if (payload?.targetId === 'p1' && this.players[0]) {
          this.damagePlayer(this.players[0], payload.dmg);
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

  public startMission(
    mission: MissionDef,
    p1Stats: ComputedShipStats,
    pippinHat: PippinHatId,
    options: {
      couchCoop?: boolean;
      pvpMode?: 'bot' | 'local' | 'online';
      p2BuildPreset?: 'balanced' | 'brawler' | 'combo' | 'sniper';
      inventory?: Record<string, number>;
    } = {}
  ): void {
    this.mission = mission;
    this.isPvp = Boolean(mission.isPvp);
    this.pvpVersusBot = options.pvpMode === 'bot';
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
    this.waveIndex = 0;
    this.elapsedSec = 0;
    this.hitstopTimer = 0;
    this.scrapCollected = 0;
    this.starGlassCollected = 0;
    this.kills = 0;
    this.parries = 0;
    this.combos = 0;
    this.solarFlareTimer = 9;
    this.solarFlareActive = 0;

    this.renderer.clearCombatScene();
    this.renderer.setViewMode('space');
    this.renderer.setSkyTheme(mission.skyTheme);

    // Build tactical asteroid cover
    this.obstacles = [];
    const obsCount = this.isPvp ? 6 : mission.hazardType === 'ice_asteroids' ? 12 : 8;
    for (let i = 0; i < obsCount; i++) {
      const a = (i / obsCount) * Math.PI * 2 + 0.35;
      const dist = this.isPvp ? 16 + (i % 2) * 12 : 20 + (i % 3) * 16;
      this.obstacles.push({
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
        r: 2.3 + (i % 3) * 0.9,
      });
    }
    this.renderer.setObstacles(this.obstacles);

    // Spawn Player 1
    const p1 = this.createShip('p1', 'CINDER-1', 'ally', true, false, p1Stats, this.isPvp ? -20 : 0, 0, 0x3be8ff);
    this.players.push(p1);

    // Couch Co-op / Local PvP P2 (uses its own chosen build preset for true build-vs-build duels!)
    if (options.couchCoop || this.input.couchCoopEnabled || options.pvpMode === 'local') {
      const p2Team = options.pvpMode === 'local' ? 'rival' : 'ally';
      const p2X = options.pvpMode === 'local' ? 20 : 6;
      let p2Stats = p1Stats;
      if (options.pvpMode === 'local') {
        const p2Inv: Record<string, number> = options.inventory ?? {
          reactor_flux: 1,
          reactor_scrap: 1,
          wpn_plasma_repeater: 1,
          wpn_rotary_gatling: 1,
          wpn_arc_flak: 1,
          wpn_rail_lance: 1,
          sec_singularity: 1,
          sec_emp_torpedo: 1,
          thruster_vector: 1,
          shield_aegis: 1,
          shield_scrap: 1,
          rad_fins: 1,
          conduit_flux: 1,
          armor_plate: 1,
        };
        const p2Tier = Math.max(2, p1Stats.chassisTier) as 2 | 3;
        p2Stats = computeShipStats(p2Tier, autoOptimizeLoadout(p2Tier, p2Inv, options.p2BuildPreset ?? 'combo'));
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
        4,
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
          this.isPvp ? 20 : -6 - idx * 5,
          idx * 4,
          this.isPvp ? 0xff4d6d : 0x52ffd8
        );
        this.players.push(ship);
        idx++;
      }
    }

    // PvP Apex Bot Rival (distinct sleek Tier-2/3 Crimson Interceptor silhouette!)
    if (this.isPvp && this.players.filter((p) => p.team === 'rival').length === 0) {
      this.pvpVersusBot = true;
      const botTier = Math.max(2, p1Stats.chassisTier) as 2 | 3;
      const botInv: Record<string, number> = {
        reactor_starcore: botTier === 3 ? 1 : 0,
        reactor_flux: 2,
        wpn_rail_lance: botTier === 3 ? 1 : 0,
        wpn_plasma_repeater: 1,
        sec_singularity: 1,
        thruster_phase: botTier === 3 ? 1 : 0,
        thruster_vector: 1,
        shield_aegis: 1,
        rad_cryo: 1,
        conduit_flux: 2,
      };
      const botStats = computeShipStats(botTier, autoOptimizeLoadout(botTier, botInv, 'combo'), false);
      botStats.maxHull = Math.round(p1Stats.maxHull * 1.15);
      botStats.maxShield = Math.max(55, Math.round(p1Stats.maxShield * 1.1));
      const bot = this.createShip('rival-bot', 'APEX DUELIST // VEX', 'rival', false, false, botStats, 19, -2, 0xff2c55);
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
      this.waveLabel = 'CALDERA PROVING ARENA // DUEL';
      this.waveBannerTimer = 2.4;
      this.audio.setMood('boss', 0.72, biome);
      this.callbacks.onComms('orin', 'Arena shields live! Parry incoming slugs, ride the Heat Sweet Spot, and show what your grid can do!');
    } else {
      this.audio.setMood('combat', 0.45, biome);
      // Only host (or local solo/couch) spawns waves!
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
    const weaverIds: number[] = [];
    const scaleMult = this.mission.isEndgame ? 1 + idx * 0.16 : 1.0;

    for (const grp of wave.spawns) {
      for (let i = 0; i < grp.count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = grp.type.startsWith('boss_') ? 26 : 17 + Math.random() * 11;
        const p0 = this.players[0];
        const sx = Math.max(-this.arenaRadius + 6, Math.min(this.arenaRadius - 6, (p0?.x ?? 0) + Math.cos(ang) * dist));
        const sy = Math.max(-this.arenaRadius + 6, Math.min(this.arenaRadius - 6, (p0?.y ?? 0) + Math.sin(ang) * dist));
        const enemy = this.createEnemy(grp.type, sx, sy, scaleMult);
        this.enemies.push(enemy);
        this.renderer.spawnShockRing(sx, sy, grp.type.startsWith('boss_') ? 0xff9e3d : 0xff3b5c, grp.type.startsWith('boss_') ? 11 : 4.2, 0.45);
        this.renderer.spawnBurst(sx, sy, 0xff9e3d, 10, 4, 12, 0.75, 0.35);
        if (grp.type === 'weaver') weaverIds.push(enemy.id);
        if (grp.type.startsWith('boss_')) {
          hasBoss = true;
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

    this.audio.setMood(hasBoss ? 'boss' : 'combat', hasBoss ? 0.92 : 0.45 + Math.min(0.45, idx * 0.14), this.mission.skyTheme as BiomeTheme);
  }

  private spawnBossHardpoints(boss: EnemyEntity): void {
    // Destructible orbiting radiator/shield nodes on Hearth-09 & Archon-IX!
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
      boss_hearth: { hp: 1480, sh: 380, spd: 5.5, r: 5.2, cd: 1.15 },
      boss_archon: { hp: 2650, sh: 720, spd: 6.8, r: 6.2, cd: 0.9 },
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
    };
  }

  public addCallout(x: number, y: number, text: string, color: string, scale = 1): void {
    // Stagger Y gently if another callout is near the exact same spot
    let oy = y;
    for (const c of this.callouts) {
      if (Math.hypot(c.x - x, c.y - oy) < 2.2) oy -= 2.1;
    }
    this.callouts.push({ x, y: oy, text, color, life: 1.05, maxLife: 1.05, scale });
  }

  public tick(rawDt: number): void {
    if (!this.active) return;
    const dt = Math.min(0.05, rawDt);

    if (this.input.consumePausePress()) {
      this.callbacks.onPauseRequested();
      return;
    }

    if (this.paused) {
      this.renderFrame(0.001);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderFrame(dt * 0.12);
      return;
    }

    this.elapsedSec += dt;
    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);

    // Decay lingering flash beams (Hitscan Railgun / Harpoon / Solaris)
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
          ship.gamepadIndex = inp.gamepadIndex;
          this.updateHumanShip(ship, inp, dt, i === 0 ? 0 : 1);
        }
      } else {
        this.updateRivalBotShip(ship, dt);
      }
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

    // Broadcast live ship + host world state over WebRTC!
    if (this.net.isConnected && this.players[0]) {
      const p1 = this.players[0];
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
        this.net.broadcastWorldSync({
          t: this.elapsedSec,
          missionId: this.mission.id,
          mode: this.isPvp ? 'pvp' : 'coop',
          waveIndex: this.waveIndex,
          waveLabel: this.waveLabel,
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
          })),
          pylons: this.pylons.map((py) => ({
            id: py.id,
            x: Math.round(py.x * 10) / 10,
            y: Math.round(py.y * 10) / 10,
            hp: Math.round(py.hp),
            maxHp: py.maxHp,
          })),
        });
      }
    }

    // Orbit boss hardpoint pylons cleanly around their parent boss!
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

    // Edge-triggered Active Vent (with 135ms input buffer!)
    if (inp.vent && ship.ventCd <= 0 && ship.heat > ship.stats.maxHeat * 0.28) {
      this.input.consumeEdgeBuffer(slotIdx, 'vent');
      const perfect = ship.sweetSpotActive || ship.overheated;
      ship.heat = 0;
      ship.overheated = false;
      ship.ventCd = 2.0;
      this.audio.playVent(perfect);
      this.renderer.spawnBurst(ship.x, ship.y, perfect ? 0x57f2ff : 0xffb36b, perfect ? 28 : 14, 7, 22, 1.15, 0.45);
      if (perfect) {
        this.renderer.triggerShockwave(ship.x, ship.y, 0.032, 0x57f2ff);
        this.addCallout(ship.x, ship.y - 2.4, 'CRYO VENT!', '#57f2ff', 1.15);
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

    // Edge-triggered Phase-Boost Dash!
    if (inp.boost && ship.boostCd <= 0 && ship.capacitor >= 18) {
      this.input.consumeEdgeBuffer(slotIdx, 'boost');
      ship.capacitor -= 18;
      ship.boostCd = 0.72;
      ship.boostTimer = 0.24;
      ship.invulnTimer = Math.max(ship.invulnTimer, 0.28);
      const dirX = Math.hypot(inp.moveX, inp.moveY) > 0.1 ? inp.moveX : Math.cos(ship.angle);
      const dirY = Math.hypot(inp.moveX, inp.moveY) > 0.1 ? inp.moveY : Math.sin(ship.angle);
      const norm = Math.hypot(dirX, dirY) || 1;
      ship.vx = (dirX / norm) * ship.stats.maxSpeed * 1.9;
      ship.vy = (dirY / norm) * ship.stats.maxSpeed * 1.9;
      this.audio.playBoost();
      this.input.triggerRumble(ship.gamepadIndex, 0.25, 0.4, 90);
      this.renderer.spawnShockRing(ship.x, ship.y, ship.accentHex, 5.2, 0.28);
      this.renderer.spawnBurst(ship.x, ship.y, ship.accentHex, 22, 5, 18, 0.95, 0.38);
    }

    // Edge-triggered Parry-Reflect Pulse!
    if (inp.parry && ship.parryCd <= 0 && ship.capacitor >= 14) {
      this.input.consumeEdgeBuffer(slotIdx, 'parry');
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
    for (const pr of this.projectiles) {
      if (pr.team === bot.team) continue;
      const pd = Math.hypot(pr.x - bot.x, pr.y - bot.y);
      if (pd < 7.5 && pr.parryable) wantParry = true;
      else if (pd < 11) wantBoost = true;
    }

    const fakeInput: PlayerInputState = {
      moveX: mx,
      moveY: my,
      aimX: Math.cos(angToTarget + Math.sin(this.elapsedSec * 2.1) * 0.08),
      aimY: Math.sin(angToTarget + Math.sin(this.elapsedSec * 2.1) * 0.08),
      aimActive: true,
      firePrimary: dist < 44 && !bot.overheated,
      fireSecondary: dist < 34 && bot.capacitor >= 42,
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
      this.parries += reflected;
      ship.capacitor = Math.min(ship.stats.maxCapacitor, ship.capacitor + reflected * 16);
      ship.shield = Math.min(ship.stats.maxShield, ship.shield + reflected * 10);
      this.hitstopTimer = 0.055;
      this.audio.playParry();
      this.renderer.triggerShake(1.3, this.settings.screenShake);
      this.renderer.triggerShockwave(ship.x, ship.y, 0.048, 0x52ffd8);
      this.renderer.spawnBurst(ship.x, ship.y, 0x52ffd8, 32, 8, 26, 1.3, 0.5);
      this.input.triggerRumble(ship.gamepadIndex, 0.7, 0.9, 140);
      this.addCallout(ship.x, ship.y - 2.6, reflected > 1 ? `MULTI-PARRY x${reflected}!` : 'PARRY REFLECT!', '#52ffd8', 1.3);
    } else {
      this.audio.playUiClick(520);
      this.renderer.spawnShockRing(ship.x, ship.y, 0x3be8ff, radius * 0.8, 0.25);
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

  private firePrimaryWeapon(ship: CombatShip, broadcast: boolean): void {
    ship.firingPrimaryNow = true;
    if (broadcast && this.net.isConnected) this.net.broadcastEvent('firePrimary');

    const kind = ship.stats.primaryWeapon;
    const sweetMult = ship.sweetSpotActive ? 1.35 : 1.0;
    const dmgBase = ship.stats.damageMult * sweetMult;
    const fr = ship.stats.fireRateMult;
    const twin = ship.stats.hasTwinBarrel;
    const muzzleX = ship.x + Math.cos(ship.angle) * 2.0;
    const muzzleY = ship.y + Math.sin(ship.angle) * 2.0;

    // Crisp muzzle flash sparks!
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
      // TRUE HITSCAN IONIZING RAIL BEAM! Instant piercing line of pure light!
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
      // TRUE CONTINUOUS TRI-VECTOR SOLARIS ORBITAL LASER!
      ship.primaryCd = 0.085 / fr;
      heatGain = 4.5;
      for (const [spread, col, w, elem, mult] of [
        [0, 0xfff0a8, 1.45, 'thermal', 1.0],
        [0.055, 0x3be8ff, 0.65, 'arc', 0.45],
        [-0.055, 0xff8c38, 0.65, 'thermal', 0.45],
      ] as const) {
        const ang = ship.angle + spread;
        const len = this.raycastObstacles(muzzleX, muzzleY, ang, 54);
        const bx = muzzleX + Math.cos(ang) * len;
        const by = muzzleY + Math.sin(ang) * len;
        this.flashBeams.push({ ax: muzzleX, ay: muzzleY, bx, by, width: w, color: col, life: 0.11, maxLife: 0.11 });
        this.applyHitscanBeam(ship, muzzleX, muzzleY, bx, by, 1.4, 24 * dmgBase * mult, elem);
      }
    }

    // Apply Radiator adjacency heat-reduction synergy (`heatGenMult`)!
    ship.heat = Math.min(ship.stats.maxHeat, ship.heat + heatGain * ship.stats.heatGenMult);
    if (ship.heat >= ship.stats.maxHeat) {
      ship.overheated = true;
      if (ship.isHuman) this.audio.playOverheatAlarm();
      this.addCallout(ship.x, ship.y - 2.2, 'OVERHEAT — HIT R/X TO VENT!', '#ff5a36', 1.0);
    }

    ship.vx -= Math.cos(ship.angle) * 1.1;
    ship.vy -= Math.sin(ship.angle) * 1.1;
    ship.fireRecoil = 1.0;

    if (ship.isHuman) {
      this.audio.playWeapon(kind, ship.sweetSpotActive, this.computePan(ship.x));
      this.input.triggerRumble(ship.gamepadIndex, 0.12, 0.16, 36);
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
            this.damagePlayer(rv, damage * 0.55);
          }
        }
      }
    } else {
      for (const al of this.players) {
        if (al.team === 'ally' && al.alive && this.pointToSegmentDist(al.x, al.y, ax, ay, bx, by) <= 1.8 + halfWidth) {
          this.damagePlayer(al, damage * 0.55);
        }
      }
    }
  }

  private fireSecondaryWeapon(ship: CombatShip, broadcast: boolean): void {
    ship.firingSecondaryNow = true;
    if (broadcast && this.net.isConnected) this.net.broadcastEvent('fireSecondary');

    const kind = ship.stats.secondaryWeapon;
    const dmg = ship.stats.damageMult;
    ship.capacitor -= 22;

    if (kind === 'tether_harpoon') {
      // Graviton Tether Harpoon — snaps nearest enemy in aim cone toward cluster & ARC-primes!
      ship.secondaryCd = 1.45;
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
        // Pull nearby foes toward the harpooned target!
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

    if (ship.isHuman) {
      this.audio.playWeapon(kind, false, this.computePan(ship.x));
      this.renderer.triggerShake(0.35, this.settings.screenShake);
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
    if (this.mission.hazardType !== 'solar_flares') return;
    if (this.solarFlareActive > 0) {
      this.solarFlareActive -= dt;
      if (this.solarFlareActive <= 0.15) {
        this.renderer.spawnBurst(this.solarFlareX, this.solarFlareY, 0xff6a24, 34, 6, 24, 1.4, 0.6);
        this.audio.playExplosion(0.8, this.computePan(this.solarFlareX));
        for (const p of this.players) {
          if (p.alive && Math.hypot(p.x - this.solarFlareX, p.y - this.solarFlareY) < 9.5) {
            this.damagePlayer(p, 18);
          }
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.solarFlareX, e.y - this.solarFlareY) < 9.5) {
            this.damageEnemy(e, 45, 'thermal', this.players[0], 0);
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
  }

  private updateGravityWells(dt: number): void {
    for (let i = this.gravWells.length - 1; i >= 0; i--) {
      const gw = this.gravWells[i];
      gw.life -= dt;
      if (gw.life <= 0) {
        this.gravWells.splice(i, 1);
        continue;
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
          if (e.primed === 'thermal') {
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
            this.audio.playWeapon('rail_lance', false, this.computePan(e.x));
            e.fireCd = 2.7;
          }
        } else {
          const push = dist < 24 ? -1 : dist > 38 ? 0.9 : 0;
          e.vx += ((dx / dist) * push + (-dy / dist) * e.strafeDir * 0.7) * e.speed * 2.2 * dt;
          e.vy += ((dy / dist) * push + (dx / dist) * e.strafeDir * 0.7) * e.speed * 2.2 * dt;
          e.angle = angToP;
          if (e.fireCd <= 0 && dist < 48) {
            e.telegraphTimer = 1.15;
            e.telegraphAngle = angToP;
          }
        }
      } else if (e.type === 'weaver') {
        const push = dist > 18 ? 0.8 : dist < 11 ? -0.7 : 0;
        e.vx += ((dx / dist) * push + (-dy / dist) * e.strafeDir * 1.1) * e.speed * 2.1 * dt;
        e.vy += ((dy / dist) * push + (dx / dist) * e.strafeDir * 1.1) * e.speed * 2.1 * dt;
        e.angle += dt * 1.8;
        if (e.pairId) {
          const partner = this.enemies.find((o) => o.id === e.pairId);
          if (partner && e.id < partner.id && Math.hypot(partner.x - e.x, partner.y - e.y) < 28) {
            for (const p of aliveAllies) {
              if (this.pointToSegmentDist(p.x, p.y, e.x, e.y, partner.x, partner.y) < 1.55) {
                this.damagePlayer(p, 16 * dt * 2.4);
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
          this.audio.playBossPhaseSting();
          this.renderer.triggerShockwave(e.x, e.y, 0.055, 0xff6229);
          this.addCallout(e.x, e.y - 5, `HEARTH-09 PHASE ${newPhase}!`, '#ff6229', 1.45);
          this.callbacks.onComms('sera', newPhase === 2 ? 'Hearth-09 vented its furnace locks—smash its orbiting Radiator Pods to weaken its armor!' : 'Core exposed! Pour everything into Hearth-09!');
        }
        e.vx += (dx / dist) * (dist > 20 ? 1 : -0.3) * e.speed * 1.4 * dt;
        e.vy += (dy / dist) * (dist > 20 ? 1 : -0.3) * e.speed * 1.4 * dt;
        e.beamActive = e.phase >= 2;
        e.beamAngle += dt * (e.phase === 3 ? 0.62 : 0.42);
        if (e.beamActive) {
          for (const offset of [0, Math.PI]) {
            const bx = e.x + Math.cos(e.beamAngle + offset) * 28;
            const by = e.y + Math.sin(e.beamAngle + offset) * 28;
            for (const p of aliveAllies) {
              if (this.pointToSegmentDist(p.x, p.y, e.x, e.y, bx, by) < 1.8) {
                this.damagePlayer(p, 26 * dt * 2.2);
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
          this.audio.playBossPhaseSting();
          this.renderer.triggerShockwave(e.x, e.y, 0.068, 0xffd166);
          this.addCallout(e.x, e.y - 6, `ARCHON-IX // PHASE ${newPhase}`, '#ffd166', 1.55);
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
        e.beamAngle += dt * (e.phase === 3 ? -0.56 : 0.38);
        if (e.beamActive) {
          const beamCount = e.phase === 3 ? 3 : 2;
          for (let b = 0; b < beamCount; b++) {
            const ba = e.beamAngle + (b / beamCount) * Math.PI * 2;
            const bx = e.x + Math.cos(ba) * 38;
            const by = e.y + Math.sin(ba) * 38;
            for (const p of aliveAllies) {
              if (this.pointToSegmentDist(p.x, p.y, e.x, e.y, bx, by) < 1.9) {
                this.damagePlayer(p, 30 * dt * 2.2);
              }
            }
          }
        }

        if (e.fireCd <= 0) {
          e.fireCd = e.phase === 3 ? 0.55 : e.phase === 2 ? 0.78 : 0.95;
          const petals = e.phase === 3 ? 14 : 10;
          for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2 + Math.sin(e.aiTimer * 1.4) * 0.6;
            this.spawnEnemyShot(e.x, e.y, a, 21 + e.phase * 3, 15, i % 2 === 0 ? 0xffd166 : 0xff2c55, 1.4);
          }
          this.spawnEnemyShot(e.x, e.y, angToP, 26, 20, 0xfff0a8, 1.95);
        }
      }

      e.vx *= Math.exp(-3.2 * dt);
      e.vy *= Math.exp(-3.2 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      // Enemy asteroid collision avoidance (no more phasing through solid rock!)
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

      // Contact collision with crisp 0.45s cooldown + physical bounce knockback (kills 840 DPS bug!)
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
            this.damagePlayer(p, 14);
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
    this.audio.playHit(true, false, this.computePan(py.x));
    this.renderer.spawnBurst(py.x, py.y, 0x3be8ff, 8, 4, 14, 0.8, 0.3);
    if (py.hp <= 0) {
      const bossId = py.orbitBossId;
      this.pylons.splice(pi, 1);
      this.audio.playExplosion(1.25, this.computePan(py.x));
      this.renderer.triggerShockwave(py.x, py.y, 0.055, 0x3be8ff);
      this.renderer.spawnBurst(py.x, py.y, 0x3be8ff, 40, 8, 28, 1.45, 0.65);
      this.addCallout(py.x, py.y - 3, `${py.label} SHATTERED!`, '#3be8ff', 1.35);
      // Breaking a boss hardpoint chunks the boss's shield and staggers it!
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

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        if (pr.isMortar && pr.blastRadius) {
          this.renderer.spawnBurst(pr.x, pr.y, 0xff8c2b, 22, 5, 16, 1.2, 0.42);
          this.audio.playExplosion(0.65, this.computePan(pr.x));
          for (const p of this.players) {
            if (p.alive && Math.hypot(p.x - pr.x, p.y - pr.y) < pr.blastRadius) this.damagePlayer(p, pr.damage);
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
          if (Math.hypot(pr.x - obs.x, pr.y - obs.y) < obs.r + pr.radius * 0.6) {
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
          if (Math.hypot(pr.x - py.x, pr.y - py.y) < py.radius + pr.radius) {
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
            if (Math.hypot(pr.x - e.x, pr.y - e.y) < e.radius + pr.radius) {
              if (pr.isGravityWell) {
                this.spawnGravityWell(pr.x, pr.y, 'ally');
                consumed = true;
                break;
              }
              if (pr.blastRadius) {
                this.renderer.spawnBurst(pr.x, pr.y, pr.color, 20, 6, 18, 1.1, 0.4);
                for (const oe of [...this.enemies]) {
                  if (Math.hypot(oe.x - pr.x, oe.y - pr.y) < pr.blastRadius + oe.radius) {
                    this.damageEnemy(oe, pr.damage, pr.element, owner, pr.angle);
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
            if (Math.hypot(pr.x - rv.x, pr.y - rv.y) < 1.9 + pr.radius) {
              if (rv.isRemote && this.net.isConnected) {
                this.net.broadcastEvent('hitPlayer', { targetId: 'p1', dmg: pr.damage * 0.65 });
              }
              this.damagePlayer(rv, pr.damage * 0.65);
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
          const d = Math.hypot(pr.x - p.x, pr.y - p.y);
          if (d < 1.5 + pr.radius) {
            this.damagePlayer(p, pr.damage);
            this.renderer.spawnBurst(pr.x, pr.y, pr.color, 9, 4, 14, 0.8, 0.28);
            consumed = true;
            break;
          } else if (!pr.grazed && !pr.isMortar && d < 3.9 + pr.radius) {
            pr.grazed = true;
            p.capacitor = Math.min(p.stats.maxCapacitor, p.capacitor + 8);
            p.heat = Math.max(0, p.heat - 6);
            if (p.isHuman) {
              this.audio.playGraze();
              const now = performance.now();
              if (now - this.lastGrazeCalloutAt > 420) {
                this.lastGrazeCalloutAt = now;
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

    // If online client, forward hit claim to authoritative host too!
    if (this.net.isConnected && !this.net.isHost && attacker?.id === 'p1') {
      this.net.broadcastEvent('hitEnemy', { enemyId: e.id, dmg: rawDmg, element, angle: hitAngle });
    }

    let dmg = rawDmg;
    let isCrit = false;

    // Boss armored reduction while orbiting hardpoints are still intact!
    if (e.type.startsWith('boss_') && this.pylons.some((py) => py.orbitBossId === e.id)) {
      dmg *= 0.6;
    }

    if (e.type === 'phalanx' && e.shield > 0) {
      const incomingFrom = Math.atan2(-Math.sin(hitAngle), -Math.cos(hitAngle));
      let diff = incomingFrom - e.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 1.15) {
        if (element === 'arc') dmg *= 1.85;
        else dmg *= 0.28;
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
    }
    if (dmg > 0) e.hp -= dmg;
    e.hitFlash = 1.0;

    if (attacker?.isHuman) {
      this.audio.playHit(hadShield, isCrit, this.computePan(e.x));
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

  // Kills zero-HP zombie bug completely: sweeps ANY enemy knocked to <= 0 HP by AoE/chain/boss-node damage!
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

    const isBoss = e.type.startsWith('boss_');
    this.audio.playExplosion(isBoss ? 1.8 : e.type === 'phalanx' ? 1.15 : 0.82, this.computePan(e.x));
    this.renderer.triggerShake(isBoss ? 2.4 : 0.65, this.settings.screenShake);
    if (isBoss) {
      this.hitstopTimer = 0.14;
      this.renderer.triggerShockwave(e.x, e.y, 0.08, 0xffd166);
      this.addCallout(e.x, e.y - 4, e.type === 'boss_archon' ? 'ARCHON-IX SHATTERED!!' : 'HEARTH-09 DESTROYED!', '#ffd166', 1.65);
      // Clear boss orbiting nodes cleanly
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

  private damagePlayer(ship: CombatShip, amount: number): void {
    if (!ship.alive || ship.invulnTimer > 0) return;

    ship.shieldRegenDelay = 3.2;
    let rem = amount;
    if (ship.shield > 0) {
      const abs = Math.min(ship.shield, rem);
      ship.shield -= abs;
      rem -= abs;
      ship.shieldHitPulse = 1.0;
    }
    if (rem > 0) {
      ship.hull -= rem;
      if (ship.isHuman) {
        this.renderer.triggerShake(0.8, this.settings.screenShake);
        this.input.triggerRumble(ship.gamepadIndex, 0.5, 0.85, 130);
      }
    }

    if (ship.isHuman) this.audio.playHit(rem <= 0, false, this.computePan(ship.x));

    if (ship.hull <= 0) {
      if (!this.isPvp && this.pippin.active && !this.autoJumpStartUsed) {
        this.autoJumpStartUsed = true;
        ship.hull = ship.stats.maxHull * 0.48;
        ship.shield = ship.stats.maxShield;
        ship.invulnTimer = 2.0;
        this.audio.playPippinChirp(true);
        this.renderer.triggerShockwave(ship.x, ship.y, 0.05, 0xffd166);
        this.addCallout(ship.x, ship.y - 2.6, 'PIPPIN EMERGENCY JUMP-START!!', '#ffd166', 1.35);
        this.callbacks.onComms('pippin', '*FRANTIC HEROIC CHIRP!!* (Pippin overcharged your core right before hull breach!)');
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
        if (pk.kind === 'scrap') this.scrapCollected += pk.value;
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
        const winner = this.players.find((p) => p.alive)?.label ?? (won ? 'CINDER-1' : 'RIVAL');
        this.audio.setMood(won ? 'victory' : 'hangar', 0.6);
        this.callbacks.onMissionComplete({
          missionId: this.mission.id,
          victory: won,
          isPvp: true,
          isAbyssal: false,
          kills: won ? 1 : 0,
          parries: this.parries,
          combos: this.combos,
          scrapEarned: won ? this.mission.rewardScrap : 55,
          starGlassEarned: won ? this.mission.rewardStarGlass : 0,
          coolantEarned: won ? this.mission.rewardCoolant : 0,
          waveReached: 1,
          durationSec: Math.round(this.elapsedSec),
          pvpWinnerLabel: winner,
        });
      }
      return;
    }

    const anyAllyAlive = this.players.some((p) => p.team === 'ally' && p.alive);
    if (!anyAllyAlive) {
      this.missionEnded = true;
      this.audio.setMood('hangar', 0.3);
      if (this.mission.isEndgame) {
        this.callbacks.onMissionComplete({
          missionId: this.mission.id,
          victory: true,
          isPvp: false,
          isAbyssal: true,
          kills: this.kills,
          parries: this.parries,
          combos: this.combos,
          scrapEarned: this.scrapCollected + this.waveIndex * 65,
          starGlassEarned: this.starGlassCollected + Math.floor(this.waveIndex / 2),
          coolantEarned: Math.max(1, Math.floor(this.waveIndex / 2)),
          waveReached: this.waveIndex + 1,
          durationSec: Math.round(this.elapsedSec),
        });
      } else {
        this.callbacks.onMissionFailed({
          missionId: this.mission.id,
          victory: false,
          isPvp: false,
          isAbyssal: false,
          kills: this.kills,
          parries: this.parries,
          combos: this.combos,
          scrapEarned: Math.round(this.scrapCollected * 0.6),
          starGlassEarned: this.starGlassCollected,
          coolantEarned: 0,
          waveReached: this.waveIndex + 1,
          durationSec: Math.round(this.elapsedSec),
        });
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
        this.audio.setMood('victory', 0.7);
        this.callbacks.onMissionComplete({
          missionId: this.mission.id,
          victory: true,
          isPvp: false,
          isAbyssal: false,
          kills: this.kills,
          parries: this.parries,
          combos: this.combos,
          scrapEarned: this.mission.rewardScrap + this.scrapCollected,
          starGlassEarned: this.mission.rewardStarGlass + this.starGlassCollected,
          coolantEarned: this.mission.rewardCoolant,
          waveReached: this.mission.waves.length,
          durationSec: Math.round(this.elapsedSec),
        });
      }
    }
  }

  private renderFrame(dt: number): void {
    this.renderer.syncPlayers(
      this.players.map((p) => ({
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
      })),
      dt
    );

    this.renderer.syncPippin(this.pippin.x, this.pippin.y, this.pippin.angle, this.pippin.hat, this.pippin.active);

    this.renderer.syncEnemies(
      this.enemies.map((e) => ({
        id: e.id,
        type: e.type,
        x: e.x,
        y: e.y,
        angle: e.angle,
        hitFlash: e.hitFlash,
        shieldRatio: e.maxShield > 0 ? e.shield / e.maxShield : 0,
        primed: e.primed,
      })),
      dt
    );

    this.renderer.syncPylons(this.pylons.map((p) => ({ id: p.id, x: p.x, y: p.y, hpRatio: p.hp / p.maxHp })));
    this.renderer.syncPickups(this.pickups.map((p) => ({ id: p.id, x: p.x, y: p.y, kind: p.kind })));
    this.renderer.syncProjectiles(this.projectiles);

    const beams: Array<{ ax: number; ay: number; bx: number; by: number; width: number; color: number; opacity?: number }> = [];

    // Lingering hitscan rail / Solaris laser / harpoon flash beams!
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

    const aliveAllies = this.players.filter((p) => p.team === 'ally' && p.alive);
    if (this.tetherActive && aliveAllies.length >= 2) {
      beams.push({ ax: aliveAllies[0].x, ay: aliveAllies[0].y, bx: aliveAllies[1].x, by: aliveAllies[1].y, width: 0.72, color: 0x3be8ff, opacity: 0.92 });
    }
    for (const e of this.enemies) {
      if (e.type === 'stalker' && e.telegraphTimer > 0) {
        // Raycast sniper sightline against asteroids so cover visually blocks the laser!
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
        if (partner && e.id < partner.id && Math.hypot(partner.x - e.x, partner.y - e.y) < 28) {
          beams.push({ ax: e.x, ay: e.y, bx: partner.x, by: partner.y, width: 0.62, color: 0xc25bff, opacity: 0.9 });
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
        const len = e.type === 'boss_archon' ? 38 : 28;
        const col = e.type === 'boss_archon' ? 0xffd166 : 0xff5a1f;
        for (let b = 0; b < count; b++) {
          const ba = e.beamAngle + (b / count) * Math.PI * 2;
          beams.push({ ax: e.x, ay: e.y, bx: e.x + Math.cos(ba) * len, by: e.y + Math.sin(ba) * len, width: 1.5, color: col, opacity: 0.92 });
        }
      }
    }
    this.renderer.setBeams(beams);

    const lights: RenderLightRequest[] = [];
    for (const p of this.players) {
      if (!p.alive) continue;
      lights.push({ x: p.x, y: 2.2, z: p.y, color: p.accentHex, intensity: 14, distance: 20 });
    }
    for (const gw of this.gravWells) {
      lights.push({ x: gw.x, y: 2.5, z: gw.y, color: 0xc95bff, intensity: 28, distance: 26 });
    }
    for (const e of this.enemies) {
      if (e.type.startsWith('boss_')) lights.push({ x: e.x, y: 3.5, z: e.y, color: 0xff7b29, intensity: 36, distance: 34 });
    }
    for (let i = 0; i < Math.min(4, this.projectiles.length); i++) {
      const pr = this.projectiles[i];
      lights.push({ x: pr.x, y: 1.5, z: pr.y, color: pr.color, intensity: 10, distance: 12 });
    }
    this.renderer.applyDynamicLights(lights);

    let fx = 0;
    let fz = 0;
    let camHeight = 46;
    const localHumans = this.players.filter((p) => p.isHuman && p.alive);
    if (localHumans.length >= 2) {
      fx = (localHumans[0].x + localHumans[1].x) * 0.5;
      fz = (localHumans[0].y + localHumans[1].y) * 0.5;
      const spread = Math.hypot(localHumans[1].x - localHumans[0].x, localHumans[1].y - localHumans[0].y);
      camHeight = Math.max(46, Math.min(72, 42 + spread * 0.85));
    } else if (this.players[0]) {
      const p1 = this.players[0];
      fx = p1.x + Math.cos(p1.angle) * 4.2;
      fz = p1.y + Math.sin(p1.angle) * 4.2;
      camHeight = window.innerWidth < 760 ? 54 : 46;
    }

    if (!this.isPvp && !this.enemies.some((e) => e.type.startsWith('boss_'))) {
      this.audio.setCombatIntensity(Math.min(1, 0.35 + this.enemies.length * 0.08));
    }

    this.renderer.updateAndRender(dt, fx, fz, camHeight);
    this.drawDiegeticOverlay();
  }

  private drawOffscreenArrow(ctx: CanvasRenderingContext2D, wx: number, wy: number, w: number, h: number, color: string): void {
    const sc = this.renderer.worldToScreen(wx, wy);
    if (sc.x >= 18 && sc.x <= w - 18 && sc.y >= 18 && sc.y <= h - 18 && sc.visible) return;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const ang = Math.atan2(sc.y - cy, sc.x - cx);
    const px = Math.max(26, Math.min(w - 26, cx + Math.cos(ang) * (w * 0.44)));
    const py = Math.max(72, Math.min(h - 56, cy + Math.sin(ang) * (h * 0.4)));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawDiegeticOverlay(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.overlayCanvas.width !== w || this.overlayCanvas.height !== h) {
      this.overlayCanvas.width = w;
      this.overlayCanvas.height = h;
    }
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, w, h);

    for (const p of this.players) {
      if (p.team === 'rival' && p.alive) {
        this.drawOffscreenArrow(ctx, p.x, p.y, w, h, '#ff2c55');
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

      if (p.parryTimer > 0) {
        const pr = (p.stats.hasParryOverclock ? 115 : 85) * (1.2 - p.parryTimer * 2);
        ctx.strokeStyle = 'rgba(82, 255, 216, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, Math.max(20, pr), 0, Math.PI * 2);
        ctx.stroke();
      }

      if (this.players.length > 1) {
        ctx.fillStyle = p.team === 'rival' ? '#ff4d6d' : '#a8eeff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, sc.x, sc.y - 42);
      }

      if (p.id === 'p1') {
        const tip = this.renderer.worldToScreen(p.x + Math.cos(p.angle) * 14, p.y + Math.sin(p.angle) * 14);
        ctx.strokeStyle = p.sweetSpotActive ? 'rgba(255, 209, 102, 0.52)' : 'rgba(59, 232, 255, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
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
      this.drawOffscreenArrow(ctx, e.x, e.y, w, h, e.type.startsWith('boss_') ? '#ffd166' : '#ff4d6d');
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
      ctx.globalAlpha = Math.min(1, c.life / (c.maxLife * 0.45));
      ctx.font = `900 ${Math.round(13 * c.scale)}px "Inter", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#06080f';
      ctx.fillText(c.text, sc.x + 1.5, sc.y + 1.5);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, sc.x, sc.y);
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
