import type RAPIER from '@dimforge/rapier3d-simd-compat';
import * as THREE from 'three/webgpu';
import {
  DIFFICULTIES,
  GAME_ID,
  GAME_VERSION,
  MAX_FRAME_DT,
  PHYSICS_DT,
  type DifficultyId,
} from '../config/constants';
import { ENEMIES, type EnemyDef, type EnemyType } from '../config/enemies';
import {
  generateEndlessWave,
  OPERATIONS,
  type OperationDef,
  type OperationId,
  type WaveDef,
} from '../config/operations';
import { SUPPORT_ORDER, SUPPORTS, type SupportId } from '../config/supports';
import { getUpgradedWeaponStats, WEAPONS, type WeaponDef, type WeaponId } from '../config/weapons';
import { TacticalAudio } from '../engine/audio';
import { TacticalCamera } from '../engine/camera';
import { InputManager, type AgentInputOverride, type InputMode } from '../engine/input';
import { PhysicsWorld, type PhysicsDebrisHandle, type PhysicsGrenadeHandle } from '../engine/physics';
import { createTacticalRingMaterial, TacticalRenderer, type RenderBackend } from '../engine/renderer';
import { TextureBank } from '../engine/textures';
import { SaveManager, type GameSettings } from '../storage/saveManager';
import { ArenaBuilder } from './arena';
import {
  buildEnemyRig,
  buildJetFlybyMesh,
  buildPlayerRig,
  buildSentryTurretMesh,
  setPlayerWeaponVisual,
  type CharacterRig,
} from './models';
import { VfxSystem } from './vfx';

export type GamePhase = 'booting' | 'menu' | 'playing' | 'paused' | 'victory' | 'gameover';

export interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  armorPen: number;
  knockback: number;
  pierceLeft: number;
  splashRadius: number;
  burnDps: number;
  life: number;
  maxLife: number;
  colorHex: number;
  size: number;
  isExplosive: boolean;
  hitIds: Set<number>;
}

export interface EnemyEntity {
  id: number;
  type: EnemyType;
  def: EnemyDef;
  rig: CharacterRig;
  body: RAPIER.RigidBody;
  x: number;
  z: number;
  facing: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  specialCooldown: number;
  strafeSign: number;
  strafeTimer: number;
  hitFlashTimer: number;
  muzzleFlashTimer: number;
  burnTimer: number;
  burnDps: number;
  stunTimer: number;
  phase: number;
  // Sniper / boss telegraph
  telegraphTimer: number;
  telegraphTargetX: number;
  telegraphTargetZ: number;
  telegraphLine?: THREE.Mesh;
  alive: boolean;
}

export interface HazardZone {
  id: number;
  kind: 'grenade' | 'mortar' | 'airstrike' | 'emp' | 'fire';
  x: number;
  z: number;
  radius: number;
  timeLeft: number;
  maxTime: number;
  damage: number;
  fromPlayer: boolean;
  mesh: THREE.Mesh;
  grenadePhysics?: PhysicsGrenadeHandle;
  grenadeMesh?: THREE.Mesh;
  tickTimer?: number;
}

export interface PickupEntity {
  id: number;
  kind: 'medkit' | 'armor' | 'ammo' | 'credits';
  x: number;
  z: number;
  life: number;
  mesh: THREE.Group;
  alive: boolean;
}

export interface SentryEntity {
  x: number;
  z: number;
  life: number;
  maxLife: number;
  fireCooldown: number;
  muzzleTimer: number;
  visual: { root: THREE.Group; head: THREE.Group; muzzleFlash: THREE.Mesh };
}

export interface JetFlybyEntity {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
}

export interface DebrisEntity {
  handle: PhysicsDebrisHandle;
  life: number;
  colorHex: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  screenX: number;
  screenY: number;
  age: number;
  duration: number;
  big?: boolean;
  enemyId?: number;
  accumDmg?: number;
}

export interface CompletionReport {
  gameId: string;
  outcome: 'victory' | 'gameover';
  operationId: OperationId;
  difficulty: DifficultyId;
  score: number;
  kills: number;
  waveReached: number;
  accuracy: number | null;
  timeElapsed: number;
  creditsEarned: number;
  rank: string;
  medals: string[];
  timestamp: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  operationId: OperationId;
  operationTitle: string;
  difficulty: DifficultyId;
  wave: number;
  totalWaves: number;
  waveTitle: string;
  enemiesRemaining: number;
  timeElapsed: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  maxStamina: number;
  weaponId: WeaponId;
  weaponName: string;
  weaponShort: string;
  secondaryWeaponShort: string;
  ammo: number;
  magSize: number;
  reloading: boolean;
  reloadProgress: number;
  activeReloadWindow: [number, number];
  activeReloadLocked: boolean;
  activeReloadBuffTimer: number;
  grenades: number;
  maxGrenades: number;
  grenadeCooldown: number;
  selectedSupport: SupportId;
  supportCharge: number;
  supportCooldowns: Record<SupportId, number>;
  score: number;
  combo: number;
  comboTimer: number;
  kills: number;
  creditsEarned: number;
  boss: { name: string; hp: number; maxHp: number; phase: number } | null;
  radioBanner: string;
  radioBannerTimer: number;
  statusBanner: string;
  statusBannerColor: string;
  statusBannerTimer: number;
  damageVignette: number;
  hitmarkerTimer: number;
  hitmarkerKill: boolean;
  reticleScreenX: number;
  reticleScreenY: number;
  fps: number;
  backend: RenderBackend;
  inputMode: InputMode;
  radar: {
    halfW: number;
    halfD: number;
    playerX: number;
    playerZ: number;
    aimAngle: number;
    enemies: Array<{ x: number; z: number; isBoss: boolean }>;
    pickups: Array<{ x: number; z: number; kind: string }>;
    hazards: Array<{ x: number; z: number; radius: number; kind: string }>;
    covers: Array<{ x: number; z: number; hx: number; hz: number }>;
    barrels: Array<{ x: number; z: number }>;
    objective: { x: number; z: number; progress: number; title: string } | null;
  };
  callouts: FloatingCallout[];
}

interface FieldObjective {
  x: number;
  z: number;
  radius: number;
  progress: number;
  duration: number;
  title: string;
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
}

export class GameEngine {
  public readonly save: SaveManager;
  public readonly audio: TacticalAudio;
  public readonly input: InputManager;
  public readonly physics: PhysicsWorld;
  public readonly textures: TextureBank;
  public readonly renderer: TacticalRenderer;
  public readonly tacticalCamera: TacticalCamera;
  public readonly vfx: VfxSystem;
  public readonly arena: ArenaBuilder;

  public phase: GamePhase = 'booting';
  public currentOpId: OperationId = 'dustbreak';
  public currentOp: OperationDef = OPERATIONS.dustbreak;
  public difficulty: DifficultyId = 'veteran';
  public backend: RenderBackend = 'webgpu';
  public lastCompletionReport: CompletionReport | null = null;

  // Player state
  public playerRig!: CharacterRig;
  public playerBody: RAPIER.RigidBody | null = null;
  private aimReticleMesh!: THREE.Group;
  public playerX = 0;
  public playerZ = 0;
  public playerAimAngle = 0;
  public playerAimDirX = 0;
  public playerAimDirZ = -1;
  public playerHp = 100;
  public playerMaxHp = 100;
  public playerArmor = 50;
  public playerMaxArmor = 50;
  public playerStamina = 100;
  public playerMaxStamina = 100;
  public dashTimer = 0;
  public dashDirX = 0;
  public dashDirZ = 0;
  public invulnTimer = 0;
  public hitFlashTimer = 0;
  public muzzleFlashTimer = 0;
  public stridePhase = 0;

  // Weapons & Combat state
  public activeWeaponSlot = 0;
  public weaponAmmo: [number, number] = [32, 8];
  public fireCooldown = 0;
  public reloading = false;
  public reloadTimer = 0;
  public reloadDuration = 1.45;
  public activeReloadAttempted = false;
  public activeReloadBuffTimer = 0;
  public grenades = 3;
  public maxGrenades = 4;
  public grenadeCooldown = 0;
  public selectedSupport: SupportId = 'airstrike';
  public supportCharge = 60;
  public supportCooldowns: Record<SupportId, number> = {
    airstrike: 0,
    sentry: 0,
    supply: 0,
    emp: 0,
  };

  // Mission / Wave / Scoring
  public timeElapsed = 0;
  public waveIndex = 0;
  public currentWaveDef: WaveDef | null = null;
  public waveBannerTimer = 0;
  public waveSpawnQueue: EnemyType[] = [];
  public spawnTimer = 0;
  public interWaveTimer = 0;
  public score = 0;
  public combo = 1;
  public comboTimer = 0;
  public kills = 0;
  public creditsEarned = 0;
  public shotsFired = 0;
  public shotsHit = 0;

  // Entities
  public enemies: EnemyEntity[] = [];
  public hazards: HazardZone[] = [];
  public pickups: PickupEntity[] = [];
  public sentries: SentryEntity[] = [];
  public jets: JetFlybyEntity[] = [];
  public debris: DebrisEntity[] = [];
  private fieldObjective: FieldObjective | null = null;
  private warmupFrames = 6;
  private ringMatCache = new Map<string, THREE.MeshBasicNodeMaterial>();

  private getTacticalRingMat(hexColor: number, speed: number): THREE.MeshBasicNodeMaterial {
    const key = `${hexColor}_${speed}`;
    let mat = this.ringMatCache.get(key);
    if (!mat) {
      mat = createTacticalRingMaterial(hexColor, speed);
      this.ringMatCache.set(key, mat);
    }
    return mat;
  }

  // Pooled projectiles InstancedMesh
  private readonly maxProjectiles = 320;
  private projectiles: ProjectileEntity[] = [];
  private projMesh!: THREE.InstancedMesh;
  private projCursor = 0;

  // Pooled dynamic Rapier debris InstancedMesh (capped at 22 rigidbodies for rock-solid FPS)
  private readonly maxDebris = 22;
  private debrisMesh!: THREE.InstancedMesh;

  // Feedback & HUD telemetry
  public radioBanner = '';
  public radioBannerTimer = 0;
  public statusBanner = '';
  public statusBannerColor = '#7affb8';
  public statusBannerTimer = 0;
  public damageVignette = 0;
  public hitmarkerTimer = 0;
  public hitmarkerKill = false;
  public callouts: FloatingCallout[] = [];
  private nextCalloutId = 1;
  private nextEnemyId = 1;
  private nextHazardId = 1;
  private nextPickupId = 1;

  // Loop & performance
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private physicsAccumulator = 0;
  private fpsFrameCount = 0;
  private fpsWindowMs = 0;
  private frameTimesMs: number[] = [];
  public currentFps = 60;
  public p50FrameMs = 16.6;
  public p95FrameMs = 16.6;
  private lowFpsDuration = 0;
  private menuOrbitTime = 0;
  private hitstopTimer = 0;

  // Scratch vectors (zero GC in loop)
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpVec3 = new THREE.Vector3();

  // Callbacks to UI & Agent API
  public onHudUpdate?: (snap: HudSnapshot) => void;
  public onPhaseChange?: (phase: GamePhase) => void;
  public onPauseToggle?: () => void;
  public onMissionComplete?: (report: CompletionReport) => void;
  public onMenuNav?: (ev: import('../engine/input').MenuNavEvent) => void;

  private hostEl: HTMLElement;
  private hudEmitAccum = 0;

  constructor(hostEl: HTMLElement) {
    this.hostEl = hostEl;
    this.save = new SaveManager();
    this.difficulty = this.save.settings.difficulty;
    this.audio = new TacticalAudio(this.save.settings);
    this.input = new InputManager();
    this.input.autoFireOnStick = this.save.settings.autoFireOnStick;
    this.input.vibrationEnabled = this.save.settings.vibration;

    this.physics = new PhysicsWorld();
    this.textures = new TextureBank();
    this.renderer = new TacticalRenderer(hostEl, this.save.settings.graphicsQuality);
    this.tacticalCamera = new TacticalCamera(
      (hostEl.clientWidth || window.innerWidth) / Math.max(1, hostEl.clientHeight || window.innerHeight)
    );
    this.tacticalCamera.shakeScale = this.save.settings.screenShake;
    this.vfx = new VfxSystem(this.renderer.scene);
    this.arena = new ArenaBuilder();

    this.initInstancedPools();
  }

  private initInstancedPools(): void {
    // Projectiles InstancedMesh (sleek tapered supersonic tracer bolts — zero rigid rods!)
    const pGeo = new THREE.ConeGeometry(0.085, 1.95, 5);
    pGeo.rotateX(Math.PI / 2);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.projMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxProjectiles);
    this.projMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.projMesh.frustumCulled = false;
    this.projMesh.castShadow = false;
    this.projMesh.receiveShadow = false;
    this.projMesh.count = 0;

    for (let i = 0; i < this.maxProjectiles; i++) {
      this.projectiles.push({
        active: false,
        fromPlayer: true,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        damage: 0,
        armorPen: 0,
        knockback: 0,
        pierceLeft: 0,
        splashRadius: 0,
        burnDps: 0,
        life: 0,
        maxLife: 1,
        colorHex: 0xffe49c,
        size: 1,
        isExplosive: false,
        hitIds: new Set<number>(),
      });
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.projMesh.setMatrixAt(i, this.dummy.matrix);
      this.projMesh.setColorAt(i, this.tmpColor.setHex(0xffe49c));
    }
    this.renderer.scene.add(this.projMesh);

    // Physical debris InstancedMesh (weathered scorched texture, zero shadow-pass thrash)
    const dGeo = new THREE.BoxGeometry(1, 1, 1);
    const dMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.getDebrisTexture(),
      roughness: 0.78,
      metalness: 0.22,
    });
    this.debrisMesh = new THREE.InstancedMesh(dGeo, dMat, this.maxDebris);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.castShadow = false;
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.count = 0;
    for (let i = 0; i < this.maxDebris; i++) {
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
      this.debrisMesh.setColorAt(i, this.tmpColor.setHex(0x888888));
    }
    this.renderer.scene.add(this.debrisMesh);
  }

  public async boot(): Promise<void> {
    this.backend = await this.renderer.init();
    this.vfx.enableDynamicLights = !this.renderer.isSoftwareGpu;
    await this.physics.init();
    this.input.attach(this.renderer.renderer.domElement);

    // Build initial live battlefield showcase behind the Main Menu!
    this.playerRig = buildPlayerRig(this.textures);
    this.renderer.scene.add(this.playerRig.root);
    // Decouple laser beam into world space so it aims 3D-accurately from muzzle directly down into the ground/enemy impact point!
    if (this.playerRig.laserLine) {
      this.playerRig.weaponGroup.remove(this.playerRig.laserLine);
      this.renderer.scene.add(this.playerRig.laserLine);
    }

    // 3D world-space tactical aim reticle gliding along the battlefield floor
    this.aimReticleMesh = new THREE.Group();
    const outerRet = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38e2ff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outerRet.rotation.x = -Math.PI / 2;
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 12),
      new THREE.MeshBasicMaterial({
        color: 0xf5a623,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    innerDot.rotation.x = -Math.PI / 2;
    this.aimReticleMesh.add(outerRet, innerDot);
    this.aimReticleMesh.position.set(0, 0.14, -8);
    this.aimReticleMesh.visible = false;
    this.renderer.scene.add(this.aimReticleMesh);

    // Pre-warm all 4 cached tactical ring materials so ZERO mid-combat shader compiles ever happen!
    this.getTacticalRingMat(0xff6b22, 6.0);
    this.getTacticalRingMat(0xff3e22, 8.5);
    this.getTacticalRingMat(0xa77bff, 7.0);
    this.getTacticalRingMat(0xff3322, 7.5);
    this.getTacticalRingMat(0x38e2ff, 4.5);

    this.loadOperationArena('dustbreak');

    // Pre-compile WebGPU / WebGL2 pipelines asynchronously & warm up 2 frames so live combat NEVER hitches!
    if (this.playerRig.laserLine) this.playerRig.laserLine.visible = false;
    await this.renderer.compileAsync(this.tacticalCamera.camera);
    this.renderer.render(this.tacticalCamera.camera);
    this.renderer.render(this.tacticalCamera.camera);

    this.setPhase('menu');
    this.warmupFrames = 6;
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  public applySettings(settings: GameSettings): void {
    this.save.settings = settings;
    this.save.saveSettings();
    this.difficulty = settings.difficulty;
    this.audio.applySettings(settings);
    this.renderer.applyQuality(settings.graphicsQuality);
    this.tacticalCamera.shakeScale = settings.screenShake;
    this.input.autoFireOnStick = settings.autoFireOnStick;
    this.input.vibrationEnabled = settings.vibration;
  }

  public handleResize(): void {
    const w = this.hostEl.clientWidth || window.innerWidth;
    const h = this.hostEl.clientHeight || window.innerHeight;
    this.renderer.resize(w, h);
    this.tacticalCamera.updateViewport(w / Math.max(1, h));
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (this.playerRig?.laserLine) {
      this.playerRig.laserLine.visible = next === 'playing';
    }
    if (this.aimReticleMesh) {
      this.aimReticleMesh.visible = next === 'playing';
    }
    if (next === 'menu') this.audio.setIntensity(0.08);
    else if (next === 'paused') {
      this.audio.setIntensity(0.05);
      this.renderer.render(this.tacticalCamera.camera);
    } else if (next === 'victory' || next === 'gameover') {
      this.audio.setIntensity(0.12);
      this.renderer.render(this.tacticalCamera.camera);
    }
    this.onPhaseChange?.(next);
  }

  public getActiveWeaponDef(): WeaponDef {
    const id = this.save.profile.equippedWeapons[this.activeWeaponSlot] ?? 'carbine';
    const lvl = this.save.profile.weaponLevels[id] ?? 0;
    return getUpgradedWeaponStats(id, lvl);
  }

  public getSecondaryWeaponDef(): WeaponDef {
    const id = this.save.profile.equippedWeapons[1 - this.activeWeaponSlot] ?? 'shotgun';
    const lvl = this.save.profile.weaponLevels[id] ?? 0;
    return getUpgradedWeaponStats(id, lvl);
  }

  private loadOperationArena(opId: OperationId): void {
    this.currentOpId = opId;
    this.currentOp = OPERATIONS[opId] ?? OPERATIONS.dustbreak;
    this.clearDynamicEntities();
    this.playerBody = null;
    this.physics.resetWorld();
    this.arena.build(
      this.renderer.scene,
      this.physics,
      this.textures,
      this.currentOp,
      this.renderer.getShadowMapSize(),
      this.renderer.isSoftwareGpu
    );
    this.vfx.clearTransient();
    this.vfx.setWeather(this.currentOp.theme.weather);

    // Spawn player at center pad (wider 0.68 radius prevents visual clipping into Jersey barriers)
    this.playerX = 0;
    this.playerZ = 0;
    this.playerAimAngle = 0;
    this.playerAimDirX = 0;
    this.playerAimDirZ = -1;
    this.playerBody = this.physics.createCharacterBody(0, 0, 0.68, 0.72, true, 1.2);
    this.playerRig.root.position.set(0, 0, 0);
    setPlayerWeaponVisual(this.playerRig, this.getActiveWeaponDef().id);
    this.tacticalCamera.snapTo(0, 0);
    // Pre-warm GPU/WGSL pipeline for newly loaded theater shaders before live combat telemetry starts!
    this.renderer.render(this.tacticalCamera.camera);
    this.renderer.render(this.tacticalCamera.camera);
    this.warmupFrames = 6;
  }

  public startOperation(opId: OperationId, difficultyOverride?: DifficultyId): void {
    this.audio.unlock();
    if (difficultyOverride) {
      this.difficulty = difficultyOverride;
      this.save.settings.difficulty = difficultyOverride;
      this.save.saveSettings();
    } else {
      this.difficulty = this.save.settings.difficulty;
    }

    const diff = DIFFICULTIES[this.difficulty];
    this.activeWeaponSlot = 0;
    this.loadOperationArena(opId);

    // Reset player stats
    this.playerMaxHp = Math.round(100 * diff.playerHpMult);
    this.playerHp = this.playerMaxHp;
    this.playerMaxArmor = Math.round(50 * diff.playerHpMult);
    this.playerArmor = this.playerMaxArmor;
    this.playerStamina = 100;
    this.playerMaxStamina = 100;
    this.dashTimer = 0;
    this.invulnTimer = 0.6;
    this.hitFlashTimer = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.activeReloadAttempted = false;
    this.activeReloadBuffTimer = 0;
    this.fireCooldown = 0;

    const w0 = this.getActiveWeaponDef();
    const w1 = this.getSecondaryWeaponDef();
    this.weaponAmmo = [w0.magSize, w1.magSize];
    this.grenades = this.maxGrenades;
    this.grenadeCooldown = 0;
    this.selectedSupport = 'airstrike';
    this.supportCharge = 22;
    this.supportCooldowns = { airstrike: 0, sentry: 0, supply: 0, emp: 0 };

    // Reset mission counters
    this.timeElapsed = 0;
    this.waveIndex = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.kills = 0;
    this.creditsEarned = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageVignette = 0;
    this.hitmarkerTimer = 0;
    this.callouts = [];
    this.frameTimesMs = [];
    // Keep this.lastCompletionReport persisted across restarts per AGENTS.md contract!

    this.setPhase('playing');
    this.startWave(1);
    this.audio.playRadioBeep(false);
    this.showRadio(`OVERLORD: ${this.currentOp.code} ${this.currentOp.title} LIVE — WEAPONS FREE!`);
  }

  public returnToMenu(): void {
    this.input.setAgentInput(null);
    this.loadOperationArena(this.currentOpId);
    this.setPhase('menu');
  }

  public togglePause(forceState?: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    const next = forceState !== undefined ? (forceState ? 'paused' : 'playing') : this.phase === 'playing' ? 'paused' : 'playing';
    this.setPhase(next);
    this.audio.playUiClick(false);
  }

  private clearDynamicEntities(): void {
    for (const e of this.enemies) {
      this.renderer.scene.remove(e.rig.root);
      this.disposeObject3D(e.rig.root);
      if (e.telegraphLine) {
        this.renderer.scene.remove(e.telegraphLine);
        this.disposeObject3D(e.telegraphLine);
      }
      this.physics.removeBody(e.body);
    }
    this.enemies = [];

    for (const h of this.hazards) {
      this.renderer.scene.remove(h.mesh);
      h.mesh.geometry.dispose();
      if (h.grenadeMesh) {
        this.renderer.scene.remove(h.grenadeMesh);
        this.disposeObject3D(h.grenadeMesh);
      }
      if (h.grenadePhysics) this.physics.removeBody(h.grenadePhysics.body);
    }
    this.hazards = [];

    for (const p of this.pickups) {
      this.renderer.scene.remove(p.mesh);
      this.disposeObject3D(p.mesh);
    }
    this.pickups = [];

    for (const s of this.sentries) {
      this.renderer.scene.remove(s.visual.root);
      this.disposeObject3D(s.visual.root);
    }
    this.sentries = [];

    for (const j of this.jets) {
      this.renderer.scene.remove(j.mesh);
      this.disposeObject3D(j.mesh);
    }
    this.jets = [];

    for (const d of this.debris) {
      this.physics.removeBody(d.handle.body);
    }
    this.debris = [];

    if (this.fieldObjective) {
      this.renderer.scene.remove(this.fieldObjective.mesh);
      this.disposeObject3D(this.fieldObjective.mesh);
      this.fieldObjective = null;
    }

    for (let i = 0; i < this.maxProjectiles; i++) {
      this.projectiles[i].active = false;
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.projMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.projMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.maxDebris; i++) {
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  private startWave(waveNum: number): void {
    this.waveIndex = waveNum;
    const waveDef = this.currentOp.isEndless
      ? generateEndlessWave(waveNum)
      : this.currentOp.waves[waveNum - 1];
    if (!waveDef) {
      this.finishMission('victory');
      return;
    }

    this.currentWaveDef = waveDef;
    this.waveSpawnQueue = [];
    const diff = DIFFICULTIES[this.difficulty];

    for (const entry of waveDef.entries) {
      const scaled = Math.max(1, Math.round(entry.count * diff.spawnCountMult));
      for (let i = 0; i < scaled; i++) {
        this.waveSpawnQueue.push(entry.type);
      }
    }
    // Shuffle spawn queue for combined-arms mix
    for (let i = this.waveSpawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = this.waveSpawnQueue[i];
      this.waveSpawnQueue[i] = this.waveSpawnQueue[j];
      this.waveSpawnQueue[j] = tmp;
    }
    if (waveDef.boss) {
      this.waveSpawnQueue.unshift(waveDef.boss);
      this.audio.setIntensity(1.0);
      this.audio.playRadioBeep(true);
      this.showRadio(`WARNING: ${ENEMIES[waveDef.boss].name} ENTERING AO!`);
    } else {
      this.audio.setIntensity(Math.min(0.82, 0.42 + waveNum * 0.1));
      this.showRadio(`WAVE ${waveNum}: ${waveDef.title}`);
    }

    this.spawnTimer = 0.4;
    this.interWaveTimer = 0;

    // Deploy a Tactical Uplink Bonus Objective on Waves 2 and 3 (gives mid-mission map control & Fire Support boost!)
    if ((waveNum === 2 || waveNum === 3) && !this.fieldObjective) {
      this.spawnFieldObjective(waveNum === 2 ? 'SECURE SAT-COM UPLINK' : 'HOLD ORDNANCE BEACON');
    }
  }

  private spawnFieldObjective(title: string): void {
    const ox = (Math.random() > 0.5 ? 1 : -1) * (this.currentOp.halfWidth * 0.42);
    const oz = Math.max(this.arena.playableMinZ + 5.5, (Math.random() > 0.5 ? 1 : -1) * (this.currentOp.halfDepth * 0.34));
    const radius = 4.2;
    const grp = new THREE.Group();
    grp.position.set(ox, 0, oz);

    const ringMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      this.getTacticalRingMat(0x38e2ff, 4.5)
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.07;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.65, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.45, metalness: 0.65 })
    );
    base.position.y = 0.25;
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x7b8ea0, roughness: 0.4, metalness: 0.7 })
    );
    mast.position.y = 1.35;
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0x38e2ff })
    );
    beacon.position.y = 2.65;
    grp.add(ringMesh, base, mast, beacon);
    this.renderer.scene.add(grp);

    this.fieldObjective = { x: ox, z: oz, radius, progress: 0, duration: 4.0, title, mesh: grp, ringMesh };
    this.showRadio(`BONUS OBJECTIVE: ${title} (+100% SUPPORT & +180 REQ)`);
  }

  private updateFieldObjective(dt: number): void {
    const obj = this.fieldObjective;
    if (!obj) return;
    const beacon = obj.mesh.children[3];
    if (beacon) {
      beacon.rotation.y += dt * 2.8;
      beacon.position.y = 2.6 + Math.sin(this.timeElapsed * 4.5) * 0.16;
    }
    const dist = Math.hypot(this.playerX - obj.x, this.playerZ - obj.z);
    if (dist <= obj.radius + 0.5) {
      obj.progress = Math.min(1, obj.progress + dt / obj.duration);
      if (obj.progress >= 1) {
        this.renderer.scene.remove(obj.mesh);
        this.disposeObject3D(obj.mesh);
        this.fieldObjective = null;
        this.supportCharge = 100;
        this.creditsEarned += 140;
        this.score += 850;
        this.vfx.spawnExplosion(obj.x, 0.5, obj.z, 3.2, 0x38e2ff, true);
        this.audio.playRadioBeep(true);
        this.showStatusBanner('UPLINK SECURED! +100% FIRE SUPPORT', '#38e2ff');
        this.showRadio('OVERLORD: UPLINK SECURED — FULL FIRE SUPPORT AUTHORIZED!');
      }
    }
  }

  private showRadio(msg: string): void {
    this.radioBanner = msg;
    this.radioBannerTimer = 4.2;
  }

  private showStatusBanner(msg: string, color = '#7affb8', duration = 1.9): void {
    this.statusBanner = msg;
    this.statusBannerColor = color;
    this.statusBannerTimer = duration;
  }

  private addCallout(worldX: number, worldY: number, worldZ: number, text: string, color: string, big = false): void {
    this.tmpVec3.set(worldX, worldY, worldZ);
    this.tmpVec3.project(this.tacticalCamera.camera);
    if (this.tmpVec3.z > 1) return;
    const sx = Math.max(10, Math.min(90, (this.tmpVec3.x * 0.5 + 0.5) * 100));
    const sy = Math.max(14, Math.min(76, (-this.tmpVec3.y * 0.5 + 0.5) * 100));
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      color,
      worldX,
      worldY,
      worldZ,
      screenX: sx,
      screenY: sy,
      age: 0,
      duration: big ? 1.25 : 0.78,
      big,
    });
    if (this.callouts.length > 16) {
      this.callouts.shift();
    }
  }

  private addDamageCallout(e: EnemyEntity, dmg: number, blocked: boolean): void {
    // Aggregate rapid consecutive hits on the same target within 0.24s so numbers stay anchored directly over the enemy!
    const existing = this.callouts.find(
      (c) => c.enemyId === e.id && c.age < 0.24 && !c.big
    );
    if (existing && existing.accumDmg !== undefined) {
      existing.accumDmg += dmg;
      existing.age = 0;
      existing.worldX = e.x;
      existing.worldY = e.def.height + 0.65;
      existing.worldZ = e.z;
      const total = Math.round(existing.accumDmg);
      existing.text = blocked ? `${total} ARMOR` : `${total}`;
      existing.color = blocked ? '#7cd8ff' : total >= 75 ? '#ffe052' : '#ffffff';
      return;
    }

    const wy = e.def.height + 0.65;
    this.tmpVec3.set(e.x, wy, e.z);
    this.tmpVec3.project(this.tacticalCamera.camera);
    if (this.tmpVec3.z > 1) return;
    const sx = Math.max(10, Math.min(90, (this.tmpVec3.x * 0.5 + 0.5) * 100));
    const sy = Math.max(14, Math.min(76, (-this.tmpVec3.y * 0.5 + 0.5) * 100));
    const rounded = Math.round(dmg);
    this.callouts.push({
      id: this.nextCalloutId++,
      text: blocked ? `${rounded} ARMOR` : `${rounded}`,
      color: blocked ? '#7cd8ff' : rounded >= 75 ? '#ffe052' : '#ffffff',
      worldX: e.x,
      worldY: wy,
      worldZ: e.z,
      screenX: sx,
      screenY: sy,
      age: 0,
      duration: 0.72,
      enemyId: e.id,
      accumDmg: dmg,
    });
    if (this.callouts.length > 16) {
      this.callouts.shift();
    }
  }

  private loop = (nowMs: number): void => {
    this.rafId = window.requestAnimationFrame(this.loop);
    const rawMs = Math.max(0.5, nowMs - this.lastFrameMs);
    this.lastFrameMs = nowMs;
    const rawDt = rawMs / 1000;

    // Accurate rolling 0.45s FPS + p50/p95 frame-time telemetry (skip first 6 page-load warmup frames!)
    if (this.warmupFrames > 0) {
      this.warmupFrames -= 1;
    } else {
      this.fpsFrameCount += 1;
      this.fpsWindowMs += rawMs;
      this.frameTimesMs.push(rawMs);
      if (this.frameTimesMs.length > 60) this.frameTimesMs.shift();
      if (this.fpsWindowMs >= 450) {
        const measured = Math.round((this.fpsFrameCount * 1000) / this.fpsWindowMs);
        this.currentFps = Math.max(1, Math.min(240, measured));
        const sorted = [...this.frameTimesMs].sort((a, b) => a - b);
        this.p50FrameMs = Number((sorted[Math.floor(sorted.length * 0.5)] ?? 16.6).toFixed(1));
        this.p95FrameMs = Number((sorted[Math.floor(sorted.length * 0.95)] ?? 16.6).toFixed(1));
        this.fpsFrameCount = 0;
        this.fpsWindowMs = 0;

        // Adaptive DPR stepdown on sustained low FPS (never disable shadows!)
        if (this.phase === 'playing' && this.currentFps < 18 && !this.renderer.isSoftwareGpu && this.save.settings.graphicsQuality === 'high') {
          this.lowFpsDuration += 0.45;
          if (this.lowFpsDuration >= 2.5) {
            this.lowFpsDuration = 0;
            this.renderer.applyQuality('medium');
          }
        } else {
          this.lowFpsDuration = 0;
        }
      }
    }

    const dt = Math.min(MAX_FRAME_DT, rawDt);

    if (this.phase === 'menu' || this.phase === 'paused' || this.phase === 'victory' || this.phase === 'gameover') {
      const nav = this.input.pollMenuNavigation(dt);
      if (nav.up || nav.down || nav.left || nav.right || nav.confirm || nav.back) {
        this.onMenuNav?.(nav);
      }
      if (this.phase === 'menu') {
        this.menuOrbitTime += dt;
        this.arena.updateAmbient(dt);
        this.arena.updateSunTarget(this.playerX, this.playerZ);
        this.aimReticleMesh.visible = false;
        this.tacticalCamera.update(dt, 0, 0, 0, -1, this.currentOp.halfWidth, this.currentOp.halfDepth, this.menuOrbitTime);
        this.vfx.update(dt, 0, 0, this.tacticalCamera.camera.quaternion);
        this.renderer.render(this.tacticalCamera.camera);
      }
      // Pause/Debrief freeze the live 3D frame cleanly (zero wasted GPU cycles while paused!)
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.12) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.renderer.render(this.tacticalCamera.camera);
        return;
      }

      this.updateSimulation(dt);
      this.renderer.render(this.tacticalCamera.camera);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.04) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }
  };

  private updateSimulation(dt: number): void {
    this.timeElapsed += dt;

    // 1. Poll unified input
    const frame = this.input.pollGameplay(this.tacticalCamera.camera, this.playerX, this.playerZ);
    if (frame.pausePressed) {
      this.onPauseToggle?.();
      return;
    }

    // Support slot selection
    if (frame.supportSlotRequested !== null) {
      const id = SUPPORT_ORDER[frame.supportSlotRequested];
      if (id) {
        this.selectedSupport = id;
        this.audio.playUiClick(false);
      }
    }

    // Weapon swap
    if (frame.swapWeaponPressed) {
      this.activeWeaponSlot = 1 - this.activeWeaponSlot;
      this.reloading = false;
      this.reloadTimer = 0;
      setPlayerWeaponVisual(this.playerRig, this.getActiveWeaponDef().id);
      this.audio.playReloadClick(false);
    }

    // Update aim direction
    if (frame.hasAimVector) {
      this.playerAimDirX = frame.aimDirX;
      this.playerAimDirZ = frame.aimDirZ;
      this.playerAimAngle = Math.atan2(-frame.aimDirX, -frame.aimDirZ);
    } else if (Math.hypot(frame.moveX, frame.moveY) > 0.2) {
      const mLen = Math.hypot(frame.moveX, frame.moveY);
      this.playerAimDirX = frame.moveX / mLen;
      this.playerAimDirZ = frame.moveY / mLen;
      this.playerAimAngle = Math.atan2(-this.playerAimDirX, -this.playerAimDirZ);
    }

    // Stamina & Dash
    this.playerStamina = Math.min(this.playerMaxStamina, this.playerStamina + 26 * dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.activeReloadBuffTimer = Math.max(0, this.activeReloadBuffTimer - dt);
    this.grenadeCooldown = Math.max(0, this.grenadeCooldown - dt);
    this.damageVignette = Math.max(0, this.damageVignette - dt * 1.9);
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    this.radioBannerTimer = Math.max(0, this.radioBannerTimer - dt);
    this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    for (const key of SUPPORT_ORDER) {
      this.supportCooldowns[key] = Math.max(0, this.supportCooldowns[key] - dt);
    }
    // Passive tactical requisition trickle (balanced so Fire Support feels earned & tactical!)
    this.supportCharge = Math.min(100, this.supportCharge + 1.4 * dt);

    if (frame.dashPressed && this.dashTimer <= 0 && this.playerStamina >= 32) {
      this.playerStamina -= 32;
      this.dashTimer = 0.24;
      this.invulnTimer = Math.max(this.invulnTimer, 0.3);
      if (Math.hypot(frame.moveX, frame.moveY) > 0.1) {
        const len = Math.hypot(frame.moveX, frame.moveY);
        this.dashDirX = frame.moveX / len;
        this.dashDirZ = frame.moveY / len;
      } else {
        this.dashDirX = this.playerAimDirX;
        this.dashDirZ = this.playerAimDirZ;
      }
      this.audio.playDash();
      this.vfx.spawnImpactSparks(this.playerX, 0.3, this.playerZ, 0xc8b89a, 9);
    }

    // Apply player velocity to Rapier body
    if (this.playerBody) {
      let vx = frame.moveX * 9.8;
      let vz = frame.moveY * 9.8;
      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        vx = this.dashDirX * 22.5;
        vz = this.dashDirZ * 22.5;
      }
      const curVel = this.playerBody.linvel();
      this.playerBody.setLinvel({ x: vx, y: Math.min(0, curVel.y), z: vz }, true);
    }

    // Active Tactical Reload & Firing
    const weapon = this.getActiveWeaponDef();
    if (frame.reloadPressed) {
      if (this.reloading) {
        if (!this.activeReloadAttempted) {
          const prog = 1 - this.reloadTimer / this.reloadDuration;
          const [wMin, wMax] = weapon.activeReloadWindow;
          this.activeReloadAttempted = true;
          if (prog >= wMin && prog <= wMax) {
            // PERFECT ACTIVE RELOAD!
            this.reloading = false;
            this.reloadTimer = 0;
            this.weaponAmmo[this.activeWeaponSlot] = weapon.magSize;
            this.activeReloadBuffTimer = 5.0;
            this.audio.playReloadClick(true);
            this.showStatusBanner('TACTICAL RELOAD! +35% DMG OVERDRIVE', '#7affb8', 2.0);
          } else {
            // Jam slight penalty
            this.reloadTimer += 0.35;
            this.audio.playUiClick(false);
            this.showStatusBanner('RELOAD JAMMED', '#ff6452', 1.2);
          }
        }
      } else if (this.weaponAmmo[this.activeWeaponSlot] < weapon.magSize) {
        this.beginReload(weapon);
      }
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.weaponAmmo[this.activeWeaponSlot] = weapon.magSize;
        this.audio.playReloadClick(false);
      }
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (frame.fire && !this.reloading && this.fireCooldown <= 0) {
      if (this.weaponAmmo[this.activeWeaponSlot] > 0) {
        this.firePlayerWeapon(weapon);
      } else {
        this.beginReload(weapon);
      }
    }

    // Frag Grenade throw
    if (frame.grenadePressed && this.grenades > 0 && this.grenadeCooldown <= 0) {
      this.throwPlayerGrenade(frame.aimWorldX, frame.aimWorldZ);
    }

    // Fire Support call-in
    if (frame.supportPressed) {
      this.triggerFireSupport(this.selectedSupport, frame.aimWorldX, frame.aimWorldZ);
    }

    // Fixed-step Rapier3D physics
    this.physicsAccumulator += dt;
    let substeps = 0;
    while (this.physicsAccumulator >= PHYSICS_DT && substeps < 3) {
      this.physics.step();
      this.physicsAccumulator -= PHYSICS_DT;
      substeps++;
    }

    // Sync player visual rig from Rapier body (clamped to playable land + hard cover depenetration!)
    if (this.playerBody) {
      const p = this.playerBody.translation();
      const dep = this.pushOutOfCovers(p.x, p.z, 0.72);
      this.playerX = Math.max(-this.currentOp.halfWidth + 0.9, Math.min(this.currentOp.halfWidth - 0.9, dep.x));
      this.playerZ = Math.max(this.arena.playableMinZ, Math.min(this.currentOp.halfDepth - 0.9, dep.z));
      if (dep.pushed) {
        this.playerBody.setTranslation({ x: this.playerX, y: p.y, z: this.playerZ }, true);
      }
      this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    }

    // Animate player upper-body aim + legs stride
    this.playerRig.upperBody.rotation.y = this.playerAimAngle;
    const moveMag = Math.hypot(frame.moveX, frame.moveY);
    if (moveMag > 0.1) {
      this.stridePhase += dt * 13 * moveMag;
      this.playerRig.leftLeg.rotation.x = Math.sin(this.stridePhase) * 0.65;
      this.playerRig.rightLeg.rotation.x = -Math.sin(this.stridePhase) * 0.65;
    } else {
      this.playerRig.leftLeg.rotation.x *= 0.82;
      this.playerRig.rightLeg.rotation.x *= 0.82;
    }
    this.playerRig.muzzleFlash.visible = this.muzzleFlashTimer > 0;
    if (this.playerRig.muzzleLight) {
      const allowLight = !this.renderer.isSoftwareGpu && this.save.settings.graphicsQuality === 'high';
      this.playerRig.muzzleLight.visible = allowLight;
      this.playerRig.muzzleLight.intensity = allowLight && this.muzzleFlashTimer > 0 ? 16 : 0;
    }
    if (this.muzzleFlashTimer > 0) {
      this.playerRig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    }
    // 3D Convergent Laser Sight: aims straight from exact weapon muzzle world pos to exact 3D reticle/impact point!
    // Eliminates ALL camera-height parallax overshoot past the ground aiming reticle!
    this.playerRig.root.updateMatrixWorld(true);
    this.playerRig.muzzlePoint.getWorldPosition(this.tmpVec3);
    const lox = this.tmpVec3.x;
    const loy = this.tmpVec3.y;
    const loz = this.tmpVec3.z;
    const rawRetX = frame.aimWorldX ?? lox + this.playerAimDirX * 10;
    const rawRetZ = frame.aimWorldZ ?? loz + this.playerAimDirZ * 10;
    const rawDist = Math.max(1.0, Math.min(24, Math.hypot(rawRetX - lox, rawRetZ - loz)));
    const hitInfo = this.computeLaserHit(lox, loz, this.playerAimDirX, this.playerAimDirZ, rawDist);
    const retDist = hitInfo.blockedByCover ? Math.max(0.3, hitInfo.dist - 0.42) : hitInfo.dist;
    const retX = lox + this.playerAimDirX * retDist;
    const retZ = loz + this.playerAimDirZ * retDist;
    const targetY = hitInfo.hitEnemy ? 1.05 : 0.16;
    if (this.playerRig.laserLine) {
      const tipX = hitInfo.hitEnemy ? lox + this.playerAimDirX * hitInfo.dist : retX;
      const tipZ = hitInfo.hitEnemy ? loz + this.playerAimDirZ * hitInfo.dist : retZ;
      const dist3d = Math.max(0.15, Math.hypot(tipX - lox, targetY - loy, tipZ - loz));
      this.playerRig.laserLine.position.set(lox, loy, loz);
      this.playerRig.laserLine.lookAt(lox - (tipX - lox), loy - (targetY - loy), loz - (tipZ - loz));
      this.playerRig.laserLine.scale.set(1, 1, dist3d);
      const lMat = this.playerRig.laserLine.material as THREE.MeshBasicMaterial;
      lMat.color.setHex(this.activeReloadBuffTimer > 0 ? 0x62ff9e : 0x5effa8);
    }
    this.aimReticleMesh.visible = true;
    this.aimReticleMesh.position.set(retX, 0.14, retZ);
    this.aimReticleMesh.rotation.y += dt * 2.2;
    const retMat = (this.aimReticleMesh.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    retMat.color.setHex(this.activeReloadBuffTimer > 0 ? 0x4be37a : 0x38e2ff);
    // Diegetic 3D foot ring glows vivid emerald-gold during Tactical Reload overdrive!
    if (this.playerRig.footRing) {
      const fMat = this.playerRig.footRing.material as THREE.MeshBasicMaterial;
      if (this.activeReloadBuffTimer > 0) {
        fMat.color.setHex(0x62ff9e);
        fMat.opacity = 0.85;
        const pulse = 1.08 + Math.sin(this.timeElapsed * 14) * 0.08;
        this.playerRig.footRing.scale.setScalar(pulse);
      } else {
        fMat.color.setHex(0x38e2ff);
        fMat.opacity = 0.52;
        this.playerRig.footRing.scale.setScalar(1);
      }
    }
    this.arena.updateAmbient(dt);
    this.arena.updateSunTarget(this.playerX, this.playerZ);
    // Subtle warm shield/armor rim flash on hit (NEVER flat bubblegum-pink washout!)
    const pFlash = this.hitFlashTimer > 0 ? 0.28 : 0;
    for (const m of this.playerRig.flashMaterials) {
      m.emissive.setHex(pFlash > 0 ? 0xffb855 : 0x000000);
      m.emissiveIntensity = pFlash;
    }

    // Update Wave Spawner, Field Objective, Enemies, Projectiles, Hazards, Sentries, Jets, Pickups, Debris, VFX
    this.updateWaves(dt);
    this.updateFieldObjective(dt);
    this.updateEnemies(dt);
    this.updateSentries(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateJets(dt);
    this.updatePickups(dt);
    this.updateDebris(dt);
    this.updateCallouts(dt);
    this.vfx.update(dt, this.playerX, this.playerZ, this.tacticalCamera.camera.quaternion);

    const activeBoss = this.enemies.find((e) => e.def.isBoss && e.alive);
    this.tacticalCamera.update(
      dt,
      this.playerX,
      this.playerZ,
      this.playerAimDirX,
      this.playerAimDirZ,
      this.currentOp.halfWidth,
      this.currentOp.halfDepth,
      undefined,
      activeBoss ? { x: activeBoss.x, z: activeBoss.z } : null
    );
  }

  private computeLaserHit(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    maxDist: number
  ): { dist: number; blockedByCover: boolean; hitEnemy: boolean } {
    let best = maxDist;
    let blockedByCover = false;
    let hitEnemy = false;
    // Ray-AABB against solid cover (0.14m margin so beam terminates cleanly ON the outer face, NEVER inside!)
    for (const c of this.arena.covers) {
      if (!c.alive) continue;
      const t = rayIntersectAabb2D(
        ox,
        oz,
        dx,
        dz,
        c.x - c.hx - 0.14,
        c.x + c.hx + 0.14,
        c.z - c.hz - 0.14,
        c.z + c.hz + 0.14
      );
      if (t !== null && t >= 0 && t < best) {
        best = t;
        blockedByCover = true;
        hitEnemy = false;
      }
    }
    // Ray-circle against barrels
    for (const b of this.arena.barrels) {
      if (!b.alive) continue;
      const t = rayIntersectCircle2D(ox, oz, dx, dz, b.x, b.z, b.radius + 0.1);
      if (t !== null && t >= 0 && t < best) {
        best = t;
        blockedByCover = false;
        hitEnemy = true;
      }
    }
    // Ray-circle against enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const t = rayIntersectCircle2D(ox, oz, dx, dz, e.x, e.z, e.def.radius);
      if (t !== null && t >= 0 && t < best) {
        best = t;
        blockedByCover = false;
        hitEnemy = true;
      }
    }
    return { dist: Math.max(0.15, best), blockedByCover, hitEnemy };
  }

  private beginReload(weapon: WeaponDef): void {
    this.reloading = true;
    this.reloadDuration = weapon.reloadTime;
    this.reloadTimer = weapon.reloadTime;
    this.activeReloadAttempted = false;
    this.audio.playReloadClick(false);
  }

  private firePlayerWeapon(weapon: WeaponDef): void {
    this.weaponAmmo[this.activeWeaponSlot] -= 1;
    this.fireCooldown = 1 / weapon.fireRate;
    this.muzzleFlashTimer = 0.055;
    (this.playerRig.muzzleFlash.material as THREE.MeshBasicMaterial).color.setHex(weapon.muzzleColor);

    this.playerRig.muzzlePoint.getWorldPosition(this.tmpVec3);
    const mx = this.tmpVec3.x;
    const my = Math.max(0.85, this.tmpVec3.y);
    const mz = this.tmpVec3.z;

    const dmgMult = this.activeReloadBuffTimer > 0 ? 1.35 : 1.0;

    for (let i = 0; i < weapon.pellets; i++) {
      this.shotsFired++;
      const spread = (Math.random() - 0.5) * weapon.spreadRad;
      const baseAngle = Math.atan2(this.playerAimDirX, this.playerAimDirZ) + spread;
      const dx = Math.sin(baseAngle);
      const dz = Math.cos(baseAngle);

      this.spawnProjectile({
        fromPlayer: true,
        x: mx,
        y: my,
        z: mz,
        vx: dx * weapon.projectileSpeed,
        vy: weapon.projectileKind === 'grenade40' ? 4.2 : 0,
        vz: dz * weapon.projectileSpeed,
        damage: weapon.damage * dmgMult,
        armorPen: weapon.armorPen,
        knockback: weapon.knockback,
        pierceLeft: weapon.pierce,
        splashRadius: weapon.splashRadius,
        burnDps: weapon.burnDps,
        maxLife: weapon.range / weapon.projectileSpeed,
        colorHex: this.activeReloadBuffTimer > 0 ? 0x62ffaa : weapon.tracerColor,
        size:
          weapon.projectileKind === 'rail'
            ? 2.2
            : weapon.projectileKind === 'grenade40'
              ? 1.5
              : weapon.projectileKind === 'flame'
                ? 1.7
                : 1.0,
        isExplosive: weapon.projectileKind === 'grenade40',
      });
    }

    // Eject tumbling brass shell casing
    if (weapon.casingRate > 0) {
      const rightX = -this.playerAimDirZ;
      const rightZ = this.playerAimDirX;
      this.vfx.spawnShellCasing(this.playerX + rightX * 0.35, 1.15, this.playerZ + rightZ * 0.35, rightX, rightZ);
    }

    // Authentic 3D muzzle flash via playerRig.muzzleLight (no chalky ground white blob!)
    this.tacticalCamera.addRecoilKick(this.playerAimDirX, this.playerAimDirZ, weapon.cameraKick);
    this.tacticalCamera.addShake(weapon.cameraKick * 0.35);
    this.audio.playWeaponFire(weapon.id);
    if (weapon.cameraKick >= 0.35) this.input.rumble(0.45, 75);

    if (this.weaponAmmo[this.activeWeaponSlot] <= 0) {
      this.beginReload(weapon);
    }
  }

  private throwPlayerGrenade(aimWorldX: number | null, aimWorldZ: number | null): void {
    this.grenades -= 1;
    this.grenadeCooldown = 0.85;
    let dist = 12;
    if (aimWorldX !== null && aimWorldZ !== null) {
      dist = Math.max(4, Math.min(20, Math.hypot(aimWorldX - this.playerX, aimWorldZ - this.playerZ)));
    }
    const speed = dist * 0.92;
    const gPhys = this.physics.createGrenadeBody(
      this.playerX + this.playerAimDirX * 0.7,
      1.3,
      this.playerZ + this.playerAimDirZ * 0.7,
      this.playerAimDirX * speed,
      8.5,
      this.playerAimDirZ * speed
    );

    // Authentic M67 Military Frag Grenade (olive ribbed body + steel fuse lever + flashing red armed beacon)
    const gGroup = new THREE.Group();
    const gBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b4f34, roughness: 0.6, metalness: 0.35 })
    );
    const gCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: 0x8a95a0, roughness: 0.35, metalness: 0.75 })
    );
    gCap.position.y = 0.21;
    const gLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b22 })
    );
    gLed.position.y = 0.28;
    gGroup.add(gBody, gCap, gLed);
    this.renderer.scene.add(gGroup);

    const radius = 5.6;
    const ringMat = this.getTacticalRingMat(0xff6b22, 6.0);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(this.playerX + this.playerAimDirX * dist, 0.08, this.playerZ + this.playerAimDirZ * dist);
    this.renderer.scene.add(ring);

    this.hazards.push({
      id: this.nextHazardId++,
      kind: 'grenade',
      x: ring.position.x,
      z: ring.position.z,
      radius,
      timeLeft: 1.35,
      maxTime: 1.35,
      damage: 185,
      fromPlayer: true,
      mesh: ring,
      grenadePhysics: gPhys,
      grenadeMesh: gGroup as unknown as THREE.Mesh,
    });
    this.audio.playDash();
  }

  private triggerFireSupport(id: SupportId, aimWorldX: number | null, aimWorldZ: number | null): void {
    const def = SUPPORTS[id];
    if (this.supportCharge < def.chargeCost || this.supportCooldowns[id] > 0) {
      this.audio.playUiClick(false);
      return;
    }

    this.supportCharge -= def.chargeCost;
    this.supportCooldowns[id] = def.cooldown;
    this.audio.playRadioBeep(true);

    const tx =
      aimWorldX !== null
        ? Math.max(-this.currentOp.halfWidth + 3, Math.min(this.currentOp.halfWidth - 3, aimWorldX))
        : Math.max(
            -this.currentOp.halfWidth + 3,
            Math.min(this.currentOp.halfWidth - 3, this.playerX + this.playerAimDirX * 11)
          );
    const tz =
      aimWorldZ !== null
        ? Math.max(-this.currentOp.halfDepth + 3, Math.min(this.currentOp.halfDepth - 3, aimWorldZ))
        : Math.max(
            -this.currentOp.halfDepth + 3,
            Math.min(this.currentOp.halfDepth - 3, this.playerZ + this.playerAimDirZ * 11)
          );

    if (id === 'airstrike') {
      this.showRadio('HAWKEYE-1: A-10 STRAFE RUN INBOUND — CLEAR THE LINE!');
      this.audio.playAirstrikeJet();
      // Spawn A-10 Warthog streaking across the battlefield!
      const jet = buildJetFlybyMesh();
      const angle = Math.atan2(this.playerAimDirX, this.playerAimDirZ);
      jet.rotation.y = angle + Math.PI;
      const startX = tx - this.playerAimDirX * 42;
      const startZ = tz - this.playerAimDirZ * 42;
      jet.position.set(startX, 12.5, startZ);
      this.renderer.scene.add(jet);
      this.jets.push({
        mesh: jet,
        x: startX,
        y: 12.5,
        z: startZ,
        vx: this.playerAimDirX * 68,
        vz: this.playerAimDirZ * 68,
        life: 1.6,
      });

      // 5 cascading explosions along aim vector
      for (let i = -2; i <= 2; i++) {
        const bx = tx + this.playerAimDirX * i * 4.2;
        const bz = tz + this.playerAimDirZ * i * 4.2;
        const rad = 5.4;
        const ring = new THREE.Mesh(
          new THREE.PlaneGeometry(rad * 2, rad * 2),
          this.getTacticalRingMat(0xff3e22, 8.5)
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(bx, 0.08, bz);
        this.renderer.scene.add(ring);
        this.hazards.push({
          id: this.nextHazardId++,
          kind: 'airstrike',
          x: bx,
          z: bz,
          radius: rad,
          timeLeft: 0.72 + (i + 2) * 0.14,
          maxTime: 1.2,
          damage: 280,
          fromPlayer: true,
          mesh: ring,
        });
      }
    } else if (id === 'sentry') {
      this.showRadio('OVERLORD: AUTO-SENTRY POD DEPLOYED!');
      const rawSx = this.playerX + this.playerAimDirX * 3.6;
      const rawSz = this.playerZ + this.playerAimDirZ * 3.6;
      const clearSpot = this.findClearDropSpot(rawSx, rawSz, 1.45);
      const sx = clearSpot.x;
      const sz = clearSpot.z;
      const visual = buildSentryTurretMesh();
      visual.root.position.set(sx, 0, sz);
      this.renderer.scene.add(visual.root);
      this.vfx.spawnDropBeam(sx, sz, 0x38e2ff);
      this.vfx.spawnExplosion(sx, 0.3, sz, 2.2, 0x38d9ff, true);
      this.audio.playExplosion(0.5);
      this.sentries.push({
        x: sx,
        z: sz,
        life: 28,
        maxLife: 28,
        fireCooldown: 0.2,
        muzzleTimer: 0,
        visual,
      });
    } else if (id === 'supply') {
      this.showRadio('LOGISTICS: MED & AMMO RESUPPLY COMPLETE!');
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 48);
      this.playerArmor = Math.min(this.playerMaxArmor, this.playerArmor + 50);
      this.grenades = this.maxGrenades;
      const w0 = this.getActiveWeaponDef();
      const w1 = this.getSecondaryWeaponDef();
      this.weaponAmmo = [w0.magSize, w1.magSize];
      this.reloading = false;
      this.vfx.spawnDropBeam(this.playerX, this.playerZ, 0x4be37a);
      this.vfx.spawnExplosion(this.playerX, 0.4, this.playerZ, 2.8, 0x4be37a, true);
      this.showStatusBanner('+HP  +ARMOR  +FULL AMMO', '#7affb8', 1.8);
    } else if (id === 'emp') {
      this.showRadio('EW-COMMAND: EMP MORTAR SALVO IMPACTING!');
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const bx = tx + Math.cos(a) * 4.5;
        const bz = tz + Math.sin(a) * 4.5;
        const rad = 6.5;
        const ring = new THREE.Mesh(
          new THREE.PlaneGeometry(rad * 2, rad * 2),
          this.getTacticalRingMat(0xa77bff, 7.0)
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(bx, 0.08, bz);
        this.renderer.scene.add(ring);
        this.hazards.push({
          id: this.nextHazardId++,
          kind: 'emp',
          x: bx,
          z: bz,
          radius: rad,
          timeLeft: 0.65 + i * 0.16,
          maxTime: 1.0,
          damage: 145,
          fromPlayer: true,
          mesh: ring,
        });
      }
    }
  }

  private spawnProjectile(opts: Omit<ProjectileEntity, 'active' | 'life' | 'hitIds'>): void {
    const slot = this.projectiles[this.projCursor];
    this.projCursor = (this.projCursor + 1) % this.maxProjectiles;
    slot.active = true;
    slot.fromPlayer = opts.fromPlayer;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.z = opts.z;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.vz = opts.vz;
    slot.damage = opts.damage;
    slot.armorPen = opts.armorPen;
    slot.knockback = opts.knockback;
    slot.pierceLeft = opts.pierceLeft;
    slot.splashRadius = opts.splashRadius;
    slot.burnDps = opts.burnDps;
    slot.life = opts.maxLife;
    slot.maxLife = opts.maxLife;
    slot.colorHex = opts.colorHex;
    slot.size = opts.size;
    slot.isExplosive = opts.isExplosive;
    slot.hitIds.clear();
  }

  private updateWaves(dt: number): void {
    if (this.waveSpawnQueue.length > 0) {
      this.spawnTimer -= dt;
      const maxConcurrent = this.currentOp.isEndless ? 22 : 18;
      if (this.spawnTimer <= 0 && this.enemies.length < maxConcurrent) {
        const nextType = this.waveSpawnQueue.shift()!;
        this.spawnEnemy(nextType);
        // Fast initial burst so Wave 1 action erupts within ~1.5s
        this.spawnTimer = nextType.startsWith('boss_') ? 1.4 : this.enemies.length < 5 ? 0.22 : 0.55;
      }
    } else if (this.enemies.length === 0) {
      // Wave cleared!
      if (this.interWaveTimer <= 0) {
        if (!this.currentOp.isEndless && this.waveIndex >= this.currentOp.waves.length) {
          this.finishMission('victory');
          return;
        }
        this.interWaveTimer = 2.8;
        this.playerArmor = Math.min(this.playerMaxArmor, this.playerArmor + 18);
        this.showStatusBanner(`WAVE ${this.waveIndex} CLEARED!`, '#4dffb2', 2.0);
        this.audio.playRadioBeep(false);
      } else {
        this.interWaveTimer -= dt;
        if (this.interWaveTimer <= 0) {
          this.startWave(this.waveIndex + 1);
        }
      }
    }
  }

  private spawnEnemy(type: EnemyType): void {
    const def = ENEMIES[type];
    const diff = DIFFICULTIES[this.difficulty];
    // Choose perimeter spawn furthest from player for fair sightlines
    const sp = this.arena.spawnPoints;
    let best = sp[Math.floor(Math.random() * sp.length)];
    let bestDist = -1;
    for (let i = 0; i < 4; i++) {
      const cand = sp[Math.floor(Math.random() * sp.length)];
      const d = Math.hypot(cand.x - this.playerX, cand.z - this.playerZ);
      if (d > bestDist) {
        bestDist = d;
        best = cand;
      }
    }
    const sx = best.x + (Math.random() - 0.5) * 2.4;
    const sz = best.z + (Math.random() - 0.5) * 2.4;

    const rig = buildEnemyRig(type, def.primaryColor, def.accentColor, this.textures);
    rig.root.position.set(sx, 0, sz);
    this.renderer.scene.add(rig.root);

    const body = this.physics.createCharacterBody(sx, sz, def.radius + 0.16, def.height * 0.42, false, def.mass);
    const waveScale = this.currentOp.isEndless ? 1 + (this.waveIndex - 1) * 0.08 : 1;
    const hp = Math.round(def.hp * diff.enemyHpMult * waveScale);

    let telegraphLine: THREE.Mesh | undefined;
    if (type === 'sniper' || type === 'boss_kraken') {
      const lGeo = new THREE.BoxGeometry(0.07, 0.07, 1);
      lGeo.translate(0, 0, -0.5);
      telegraphLine = new THREE.Mesh(
        lGeo,
        new THREE.MeshBasicMaterial({
          color: type === 'boss_kraken' ? 0x45e8ff : 0xff1e38,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      telegraphLine.visible = false;
      this.renderer.scene.add(telegraphLine);
    }

    this.enemies.push({
      id: this.nextEnemyId++,
      type,
      def,
      rig,
      body,
      x: sx,
      z: sz,
      facing: 0,
      hp,
      maxHp: hp,
      fireCooldown: def.isBoss ? 0.25 : 0.75 + Math.random() * 0.85,
      specialCooldown: def.isBoss ? 0.45 : 3.5 + Math.random() * 2.0,
      strafeSign: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.8 + Math.random() * 2.0,
      hitFlashTimer: 0,
      muzzleFlashTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      stunTimer: 0,
      phase: 1,
      telegraphTimer: 0,
      telegraphTargetX: 0,
      telegraphTargetZ: 0,
      telegraphLine,
      alive: true,
    });
  }

  private updateEnemies(dt: number): void {
    const diff = DIFFICULTIES[this.difficulty];

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Sync position from Rapier body + hard cover depenetration (wider boss clearance prevents barrel/ring container clipping!)
      const pos = e.body.translation();
      const dep = e.def.isBoss
        ? this.pushOutOfStaticCovers(pos.x, pos.z, e.def.radius + 0.8)
        : this.pushOutOfCovers(pos.x, pos.z, e.def.radius + 0.18);
      e.x = Math.max(-this.currentOp.halfWidth + 1, Math.min(this.currentOp.halfWidth - 1, dep.x));
      e.z = Math.max(this.arena.playableMinZ, Math.min(this.currentOp.halfDepth - 1, dep.z));
      if (dep.pushed) {
        e.body.setTranslation({ x: e.x, y: pos.y, z: e.z }, true);
      }
      e.rig.root.position.set(e.x, 0, e.z);

      // Spin rotors on drones & Valkyrie gunship
      if (e.rig.rotors) {
        for (const r of e.rig.rotors) r.rotation.y += dt * 24;
      }

      // Burn DoT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        this.damageEnemy(e, e.burnDps * dt, 1, 0, 0, false, true);
        if (!e.alive) continue;
        if (Math.random() < dt * 8) {
          this.vfx.spawnParticle(e.x, 1.2, e.z, 0, 3.2, 0, 0xff6a1a, 0.5, 0.35, -2);
        }
      }

      // Subtle metallic hit-flash on bosses (0.14) so detailed armor plates NEVER wash out into flat peach!
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.muzzleFlashTimer = Math.max(0, e.muzzleFlashTimer - dt);
      e.rig.muzzleFlash.visible = e.muzzleFlashTimer > 0;
      const flash = e.hitFlashTimer > 0 ? (e.def.isBoss ? 0.14 : 0.45) : e.stunTimer > 0 ? 0.38 : 0;
      for (const m of e.rig.flashMaterials) {
        m.emissive.setHex(
          e.hitFlashTimer > 0 ? (e.def.isBoss ? 0xffb866 : 0xffd8b0) : e.stunTimer > 0 ? 0x8855ff : 0x000000
        );
        m.emissiveIntensity = flash;
      }

      // Stunned by EMP
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        if (e.telegraphLine) e.telegraphLine.visible = false;
        continue;
      }

      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      const nx = dx / dist;
      const nz = dz / dist;

      // Facing rotation
      e.facing = Math.atan2(-nx, -nz);
      if (e.rig.turret) {
        e.rig.turret.rotation.y = e.facing;
      } else {
        e.rig.upperBody.rotation.y = e.facing;
      }

      // Boss phase transitions + visible Phase 2/3 engine damage smoke & sparks!
      if (e.def.isBoss) {
        const hpRatio = e.hp / e.maxHp;
        const targetPhase = hpRatio < 0.32 ? 3 : hpRatio < 0.65 ? 2 : 1;
        if (targetPhase > e.phase) {
          e.phase = targetPhase;
          this.vfx.spawnExplosion(e.x, 1.5, e.z, 4.5, e.def.accentColor);
          this.audio.playExplosion(0.9);
          this.tacticalCamera.addShake(0.6);
          this.showRadio(`${e.def.name} ENTERING PHASE ${e.phase} — OVERDRIVE!`);
          // Boss summons backup drones/grunts on phase change
          if (this.enemies.length < 16) {
            this.spawnEnemy('drone');
            this.spawnEnemy('drone');
          }
        }
        if (e.phase >= 2 && Math.random() < dt * (e.phase === 3 ? 11.0 : 6.2)) {
          this.vfx.spawnDamageSmoke(e.x, 1.9, e.z);
          if (Math.random() < 0.65) {
            this.vfx.spawnImpactSparks(e.x + (Math.random() - 0.5) * 1.4, 2.0, e.z + (Math.random() - 0.5) * 1.4, 0xff8e22, 4);
          }
        }
      }

      // Movement AI
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeSign *= -1;
        e.strafeTimer = 1.6 + Math.random() * 2.2;
      }

      const speed = e.def.speed * diff.enemySpeedMult * (e.def.isBoss ? 1 + (e.phase - 1) * 0.14 : 1);
      let moveX = 0;
      let moveZ = 0;

      if (e.type === 'drone') {
        moveX = nx * speed;
        moveZ = nz * speed;
        if (dist < 1.9) {
          // Kamikaze detonation!
          this.triggerExplosion(e.x, e.z, 4.0, e.def.damage * diff.enemyDamageMult, false, 0xff3b2f);
          this.killEnemy(e, false);
          continue;
        }
      } else {
        const pref = e.def.preferredRange;
        if (dist > pref + 2.5) {
          moveX = (nx + -nz * 0.25 * e.strafeSign) * speed;
          moveZ = (nz + nx * 0.25 * e.strafeSign) * speed;
        } else if (dist < pref - 3.5 && e.type !== 'breacher' && e.type !== 'heavy') {
          moveX = (-nx * 0.65 + -nz * 0.5 * e.strafeSign) * speed;
          moveZ = (-nz * 0.65 + nx * 0.5 * e.strafeSign) * speed;
        } else {
          moveX = -nz * 0.72 * e.strafeSign * speed;
          moveZ = nx * 0.72 * e.strafeSign * speed;
        }
      }

      // Boss Obstacle Crushing + Smooth Static Cover Avoidance (bullbar shatters crates on contact — ZERO clipping!)
      if (e.def.isBoss) {
        for (const c of this.arena.covers) {
          if (!c.alive) continue;
          const ox = e.x - c.x;
          const oz = e.z - c.z;
          const pad = c.destructible ? 1.95 : 1.05;
          const clearX = c.hx + e.def.radius + pad;
          const clearZ = c.hz + e.def.radius + pad;
          if (Math.abs(ox) < clearX && Math.abs(oz) < clearZ) {
            if (c.destructible) {
              this.damageCover(c, 999);
            } else {
              const d = Math.max(0.2, Math.hypot(ox, oz));
              moveX += (ox / d) * speed * 1.55;
              moveZ += (oz / d) * speed * 1.55;
            }
          }
        }
      } else {
        // Strong squad separation + anti-overlap so infantry NEVER clump or clip into each other!
        for (const other of this.enemies) {
          if (other === e || !other.alive) continue;
          const sx = e.x - other.x;
          const sz = e.z - other.z;
          const sd = Math.hypot(sx, sz);
          const minSep = e.def.radius + other.def.radius + 0.95;
          if (sd > 0.01 && sd < minSep + 0.8) {
            const push = sd < minSep ? 5.6 : 3.2;
            moveX += (sx / sd) * push;
            moveZ += (sz / sd) * push;
          }
        }
      }

      // Animate legs
      if (e.rig.leftLeg.visible) {
        const swing = Math.sin(this.timeElapsed * 10 + e.id) * 0.55;
        e.rig.leftLeg.rotation.x = swing;
        e.rig.rightLeg.rotation.x = -swing;
      }
      if (e.type === 'boss_valkyrie') {
        e.rig.upperBody.position.y = 3.1 + Math.sin(this.timeElapsed * 3.2) * 0.35;
      }

      const cv = e.body.linvel();
      e.body.setLinvel({ x: moveX, y: Math.min(0, cv.y), z: moveZ }, true);

      // Combat Attacks
      e.fireCooldown -= dt;
      e.specialCooldown -= dt;

      if (e.type === 'sniper') {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphLine) {
            e.telegraphLine.visible = true;
            e.telegraphLine.position.set(e.x, 1.2, e.z);
            const tdx = e.telegraphTargetX - e.x;
            const tdz = e.telegraphTargetZ - e.z;
            const tlen = Math.max(1, Math.hypot(tdx, tdz));
            e.telegraphLine.rotation.y = Math.atan2(-tdx, -tdz);
            e.telegraphLine.scale.set(1, 1, tlen + 4);
          }
          if (e.telegraphTimer <= 0) {
            if (e.telegraphLine) e.telegraphLine.visible = false;
            const tdx = e.telegraphTargetX - e.x;
            const tdz = e.telegraphTargetZ - e.z;
            const tlen = Math.max(0.01, Math.hypot(tdx, tdz));
            this.fireEnemyProjectile(e, tdx / tlen, tdz / tlen, 58, e.def.damage * diff.enemyDamageMult, 0xff2244, 1.8);
            e.fireCooldown = 1 / e.def.fireRate;
          }
        } else if (e.fireCooldown <= 0 && dist < 34 && this.timeElapsed > 2.2) {
          e.telegraphTimer = 0.85;
          e.telegraphTargetX = this.playerX;
          e.telegraphTargetZ = this.playerZ;
        }
      } else if (e.type === 'mortar') {
        if (e.fireCooldown <= 0 && dist < 34) {
          e.fireCooldown = 1 / e.def.fireRate;
          this.spawnEnemyMortar(
            this.playerX + (Math.random() - 0.5) * 3.5,
            this.playerZ + (Math.random() - 0.5) * 3.5,
            4.2,
            e.def.damage * diff.enemyDamageMult,
            1.45
          );
          this.audio.playEnemyShot(true);
        }
      } else if (e.def.isBoss) {
        this.updateBossAttacks(e, nx, nz, dist, diff.enemyDamageMult);
      } else if (e.type !== 'drone' && e.fireCooldown <= 0 && dist < 26) {
        e.fireCooldown = (1 / e.def.fireRate) * (0.85 + Math.random() * 0.3);
        const dmg = e.def.damage * diff.enemyDamageMult;
        if (e.type === 'breacher') {
          for (let p = -1; p <= 1; p++) {
            const a = Math.atan2(nx, nz) + p * 0.16;
            this.fireEnemyProjectile(e, Math.sin(a), Math.cos(a), 26, dmg * 0.6, 0xff8844, 1.0);
          }
        } else if (e.type === 'tank') {
          this.fireEnemyProjectile(e, nx, nz, 32, dmg, 0xffaa22, 1.9, true);
        } else {
          const a = Math.atan2(nx, nz) + (Math.random() - 0.5) * 0.12;
          this.fireEnemyProjectile(e, Math.sin(a), Math.cos(a), 28, dmg, 0xff7040, 1.0);
        }
      }
    }
  }

  private updateBossAttacks(
    e: EnemyEntity,
    nx: number,
    nz: number,
    dist: number,
    dmgMult: number
  ): void {
    const baseDmg = e.def.damage * dmgMult;
    const rateBoost = 1 + (e.phase - 1) * 0.25;

    if (e.fireCooldown <= 0 && dist < 38) {
      e.fireCooldown = 1 / (e.def.fireRate * rateBoost);
      const count = e.phase >= 3 ? 5 : e.phase === 2 ? 3 : 2;
      const spread = e.type === 'boss_vulcan' ? 0.22 : 0.14;
      const centerAngle = Math.atan2(nx, nz);
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * spread;
        this.fireEnemyProjectile(
          e,
          Math.sin(centerAngle + offset),
          Math.cos(centerAngle + offset),
          e.type === 'boss_kraken' ? 42 : 30,
          baseDmg * 0.78,
          e.def.accentColor,
          1.05,
          e.type === 'boss_goliath'
        );
      }
    }

    if (e.specialCooldown <= 0) {
      e.specialCooldown = Math.max(2.6, 5.2 - e.phase * 0.9);
      const salvoCount = 2 + e.phase;
      for (let k = 0; k < salvoCount; k++) {
        const ang = (k / salvoCount) * Math.PI * 2 + Math.random() * 0.5;
        const r = k === 0 ? 0.6 : 4.5 + Math.random() * 4;
        this.spawnEnemyMortar(
          this.playerX + Math.cos(ang) * r,
          this.playerZ + Math.sin(ang) * r,
          4.4,
          baseDmg * 1.15,
          1.35 + k * 0.18
        );
      }
      this.audio.playEnemyShot(true);
    }
  }

  private fireEnemyProjectile(
    e: EnemyEntity,
    dx: number,
    dz: number,
    speed: number,
    damage: number,
    colorHex: number,
    size: number,
    explosive = false
  ): void {
    e.muzzleFlashTimer = 0.08;
    e.rig.muzzlePoint.getWorldPosition(this.tmpVec3);
    this.spawnProjectile({
      fromPlayer: false,
      x: this.tmpVec3.x,
      y: Math.max(0.9, Math.min(2.0, this.tmpVec3.y)),
      z: this.tmpVec3.z,
      vx: dx * speed,
      vy: 0,
      vz: dz * speed,
      damage,
      armorPen: 0,
      knockback: 2,
      pierceLeft: 0,
      splashRadius: explosive ? 3.2 : 0,
      burnDps: 0,
      maxLife: 2.4,
      colorHex,
      size,
      isExplosive: explosive,
    });
    this.audio.playEnemyShot(explosive || e.def.isBoss);
  }

  private spawnEnemyMortar(x: number, z: number, radius: number, damage: number, delay: number): void {
    const cx = Math.max(-this.currentOp.halfWidth + 2, Math.min(this.currentOp.halfWidth - 2, x));
    const cz = Math.max(-this.currentOp.halfDepth + 2, Math.min(this.currentOp.halfDepth - 2, z));
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      this.getTacticalRingMat(0xff3322, 7.5)
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, 0.08, cz);
    this.renderer.scene.add(ring);

    this.hazards.push({
      id: this.nextHazardId++,
      kind: 'mortar',
      x: cx,
      z: cz,
      radius,
      timeLeft: delay,
      maxTime: delay,
      damage,
      fromPlayer: false,
      mesh: ring,
    });
  }

  private updateSentries(dt: number): void {
    for (let i = this.sentries.length - 1; i >= 0; i--) {
      const s = this.sentries[i];
      s.life -= dt;
      s.muzzleTimer = Math.max(0, s.muzzleTimer - dt);
      s.visual.muzzleFlash.visible = s.muzzleTimer > 0;
      if (s.life <= 0) {
        this.vfx.spawnImpactSparks(s.x, 0.8, s.z, 0x38d9ff, 10);
        this.renderer.scene.remove(s.visual.root);
        this.disposeObject3D(s.visual.root);
        this.sentries.splice(i, 1);
        continue;
      }

      // Soft physical separation so the player smoothly walks around their deployed Sentry tripod (never overlaps!)
      const psx = this.playerX - s.x;
      const psz = this.playerZ - s.z;
      const psd = Math.hypot(psx, psz);
      if (psd < 1.55 && this.playerBody) {
        const nx = psd > 0.01 ? psx / psd : 1;
        const nz = psd > 0.01 ? psz / psd : 0;
        const pushedX = s.x + nx * 1.58;
        const pushedZ = s.z + nz * 1.58;
        const pCur = this.playerBody.translation();
        this.playerX = pushedX;
        this.playerZ = pushedZ;
        this.playerBody.setTranslation({ x: pushedX, y: pCur.y, z: pushedZ }, true);
        this.playerRig.root.position.set(pushedX, 0, pushedZ);
      }

      // Lock onto nearest enemy
      let nearest: EnemyEntity | null = null;
      let bestDist = 26;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - s.x, e.z - s.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      }

      s.fireCooldown -= dt;
      if (nearest) {
        const dx = nearest.x - s.x;
        const dz = nearest.z - s.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        s.visual.head.rotation.y = Math.atan2(-dx, -dz);
        if (s.fireCooldown <= 0) {
          s.fireCooldown = 0.13;
          s.muzzleTimer = 0.05;
          this.spawnProjectile({
            fromPlayer: true,
            x: s.x + (dx / len) * 1.1,
            y: 0.95,
            z: s.z + (dz / len) * 1.1,
            vx: (dx / len) * 62,
            vy: 0,
            vz: (dz / len) * 62,
            damage: 18,
            armorPen: 0.4,
            knockback: 1.5,
            pierceLeft: 0,
            splashRadius: 0,
            burnDps: 0,
            maxLife: 0.65,
            colorHex: 0x52ecff,
            size: 0.95,
            isExplosive: false,
          });
          this.audio.playWeaponFire('carbine');
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    let activeCount = 0;
    const hw = this.currentOp.halfWidth;
    const hd = this.currentOp.halfDepth;

    for (let i = 0; i < this.maxProjectiles; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.isExplosive) {
        p.vy -= 14 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      let terminate = p.life <= 0 || Math.abs(p.x) > hw || Math.abs(p.z) > hd || p.y <= 0.1;

      // Check barrel hits
      if (!terminate) {
        for (const b of this.arena.barrels) {
          if (!b.alive) continue;
          if (Math.hypot(p.x - b.x, p.z - b.z) < b.radius + 0.35) {
            b.hp -= p.damage;
            if (p.fromPlayer) this.shotsHit++;
            this.vfx.spawnImpactSparks(p.x, p.y, p.z, 0xffaa33, 5);
            if (b.hp <= 0) {
              this.detonateBarrel(b);
            }
            terminate = true;
            break;
          }
        }
      }

      // Check cover hits
      if (!terminate) {
        for (const c of this.arena.covers) {
          if (!c.alive) continue;
          if (
            Math.abs(p.x - c.x) <= c.hx + 0.18 &&
            Math.abs(p.z - c.z) <= c.hz + 0.18 &&
            p.y <= c.hy * 2 + 0.3
          ) {
            this.vfx.spawnImpactSparks(p.x, p.y, p.z, 0xd8c8a8, 5);
            if (c.destructible) {
              this.damageCover(c, p.damage);
            }
            terminate = true;
            break;
          }
        }
      }

      // Entity hit detection
      if (!terminate && p.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.alive || p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) <= e.def.radius + 0.42) {
            p.hitIds.add(e.id);
            this.shotsHit++;
            const vLen = Math.max(0.01, Math.hypot(p.vx, p.vz));
            this.damageEnemy(
              e,
              p.damage,
              p.armorPen,
              (p.vx / vLen) * p.knockback,
              (p.vz / vLen) * p.knockback,
              true,
              false
            );
            if (p.burnDps > 0 && e.alive) {
              e.burnTimer = 3.2;
              e.burnDps = Math.max(e.burnDps, p.burnDps);
            }
            if (p.pierceLeft > 0) {
              p.pierceLeft--;
            } else {
              terminate = true;
              break;
            }
          }
        }
      } else if (!terminate && !p.fromPlayer) {
        if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) <= 0.8) {
          this.damagePlayer(p.damage);
          terminate = true;
        }
      }

      if (terminate) {
        if (p.splashRadius > 0) {
          this.triggerExplosion(p.x, p.z, p.splashRadius, p.damage, p.fromPlayer, p.colorHex);
        }
        p.active = false;
        continue;
      }

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
      this.dummy.scale.set(p.size, p.size, p.size * 1.45);
      this.dummy.updateMatrix();
      this.projMesh.setMatrixAt(activeCount, this.dummy.matrix);
      this.projMesh.setColorAt(activeCount, this.tmpColor.setHex(p.colorHex));
      activeCount++;
    }

    if (activeCount > 0 || this.projMesh.count !== 0) {
      this.projMesh.count = activeCount;
      if (activeCount > 0) {
        this.projMesh.instanceMatrix.needsUpdate = true;
        if (this.projMesh.instanceColor) this.projMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private damageCover(c: import('./arena').DestructibleCover, dmg: number): void {
    c.hp -= dmg;
    if (c.hp <= 0) {
      c.alive = false;
      this.arena.syncCoverDamage(c);
      this.physics.removeBody(c.body);
      this.spawnCoverDebris(c.x, c.y, c.z, c.colorHex, 6);
      this.vfx.spawnImpactSparks(c.x, c.y, c.z, c.colorHex, 12);
      this.audio.playExplosion(0.35);
      if (c.kind === 'crate' && Math.random() < 0.58) {
        const roll = Math.random();
        this.spawnPickup(
          c.x,
          c.z,
          roll < 0.34 ? 'medkit' : roll < 0.62 ? 'armor' : roll < 0.82 ? 'ammo' : 'credits'
        );
      }
    } else {
      this.arena.syncCoverDamage(c);
    }
  }

  private detonateBarrel(b: import('./arena').ExplosiveBarrel): void {
    if (!b.alive) return;
    b.alive = false;
    this.arena.hideBarrel(b);
    this.physics.removeBody(b.body);
    this.spawnCoverDebris(b.x, 0.8, b.z, 0xb9261c, 5);
    const existingBlast = this.callouts.find((c) => c.big && c.text.includes('DETONATION') && c.age < 0.55);
    if (existingBlast) {
      existingBlast.age = 0;
      const m = existingBlast.text.match(/×(\d+)/);
      const count = m ? Number(m[1]) + 1 : 2;
      existingBlast.text = `CHAIN DETONATION! ×${count}`;
    } else {
      this.addCallout(b.x, 2.5, b.z, 'FUEL DETONATION!', '#fff066', true);
    }
    this.triggerExplosion(b.x, b.z, 6.4, 210, true, 0xff5a1f);
  }

  private triggerExplosion(
    x: number,
    z: number,
    radius: number,
    damage: number,
    fromPlayer: boolean,
    colorHex: number,
    isEmp = false
  ): void {
    this.vfx.spawnExplosion(x, 0.4, z, radius, colorHex);
    this.audio.playExplosion(Math.min(1.5, radius / 4.2));
    this.tacticalCamera.addShake(Math.min(0.85, radius * 0.1));
    this.input.rumble(Math.min(0.9, radius * 0.12), 140);

    // Damage enemies in blast radius
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d <= radius + e.def.radius) {
        const falloff = 1 - (d / (radius + e.def.radius + 0.5)) * 0.55;
        const nx = d > 0.01 ? (e.x - x) / d : 0;
        const nz = d > 0.01 ? (e.z - z) / d : 1;
        this.damageEnemy(e, damage * falloff, 1.0, nx * 12, nz * 12, fromPlayer, false);
        if (isEmp && e.alive) {
          e.stunTimer = Math.max(e.stunTimer, e.def.isBoss ? 2.4 : 4.2);
        }
      }
    }

    // Damage player if enemy blast or close self-damage
    const pDist = Math.hypot(this.playerX - x, this.playerZ - z);
    if (pDist <= radius + 0.6) {
      if (!fromPlayer) {
        const falloff = 1 - (pDist / (radius + 1)) * 0.5;
        this.damagePlayer(damage * falloff);
      } else if (!isEmp && pDist < radius * 0.55) {
        this.damagePlayer(Math.min(18, damage * 0.12));
      }
    }

    // Destroy destructible cover, battle-scorch steel containers, & chain-detonate barrels!
    for (const c of this.arena.covers) {
      if (!c.alive) continue;
      if (Math.hypot(c.x - x, c.z - z) <= radius + Math.max(c.hx, c.hz) + 0.6) {
        if (c.destructible) {
          this.damageCover(c, damage * 0.9);
        } else {
          this.vfx.stampScorch(c.x + (x - c.x) * 0.45, c.z + (z - c.z) * 0.45, 2.2);
          this.vfx.spawnImpactSparks(c.x + (x - c.x) * 0.4, 1.4, c.z + (z - c.z) * 0.4, 0xffaa44, 5);
        }
      }
    }
    for (const b of this.arena.barrels) {
      if (!b.alive) continue;
      if (Math.hypot(b.x - x, b.z - z) <= radius + 0.8) {
        b.hp = 0;
        this.detonateBarrel(b);
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDmg: number,
    armorPen: number,
    kbX: number,
    kbZ: number,
    showHitFeedback: boolean,
    isBurn: boolean
  ): void {
    if (!e.alive) return;

    // Directional frontal shield check for heavy/armored enemies
    let finalDmg = rawDmg;
    let blocked = false;
    if (e.def.armorFront > 0 && !isBurn && armorPen < 0.95) {
      const eFwdX = -Math.sin(e.facing);
      const eFwdZ = -Math.cos(e.facing);
      const toPlayerX = this.playerX - e.x;
      const toPlayerZ = this.playerZ - e.z;
      const len = Math.max(0.01, Math.hypot(toPlayerX, toPlayerZ));
      const dot = (eFwdX * toPlayerX + eFwdZ * toPlayerZ) / len;
      if (dot > 0.35) {
        const reduction = e.def.armorFront * (1 - armorPen);
        finalDmg *= 1 - reduction;
        blocked = reduction > 0.28;
      }
    }

    e.hp -= finalDmg;
    e.hitFlashTimer = 0.085;
    if (!e.def.isBoss && e.rig.hpBarGroup && e.rig.hpBarFill) {
      e.rig.hpBarGroup.visible = true;
      e.rig.hpBarFill.scale.x = Math.max(0.001, e.hp / e.maxHp);
    }
    if (kbX !== 0 || kbZ !== 0) {
      const invMass = 1 / Math.max(0.8, e.def.mass);
      e.body.applyImpulse({ x: kbX * invMass * 0.35, y: 0, z: kbZ * invMass * 0.35 }, true);
    }

    if (showHitFeedback) {
      this.hitmarkerTimer = 0.14;
      this.hitmarkerKill = e.hp <= 0;
      this.audio.playHitmarker(blocked, e.hp <= 0);
      this.vfx.spawnImpactSparks(e.x, 1.15, e.z, blocked ? 0x80d4ff : 0xffaa44, blocked ? 4 : 6);
      if (finalDmg >= 16 || blocked) {
        this.addDamageCallout(e, finalDmg, blocked);
      }
    }

    if (e.hp <= 0) {
      this.killEnemy(e, true);
    }
  }

  private killEnemy(e: EnemyEntity, reward: boolean): void {
    if (!e.alive) return;
    e.alive = false;
    this.renderer.scene.remove(e.rig.root);
    this.disposeObject3D(e.rig.root);
    if (e.telegraphLine) {
      this.renderer.scene.remove(e.telegraphLine);
      this.disposeObject3D(e.telegraphLine);
    }
    this.physics.removeBody(e.body);

    const isBig = e.def.isBoss || e.type === 'tank';
    this.vfx.spawnExplosion(e.x, 0.8, e.z, isBig ? 5.2 : 2.1, e.def.accentColor);
    this.spawnCoverDebris(e.x, 1.0, e.z, e.def.primaryColor, isBig ? 12 : 4);
    if (isBig) {
      this.audio.playExplosion(1.3);
      this.tacticalCamera.addShake(0.75);
      this.hitstopTimer = 0.045;
    }

    if (reward) {
      const diff = DIFFICULTIES[this.difficulty];
      this.kills++;
      this.combo = Math.min(12, this.combo + 1);
      this.comboTimer = 4.5;
      const pts = Math.round(e.def.score * (1 + (this.combo - 1) * 0.15) * diff.scoreMult);
      const creds = Math.round(e.def.credits * diff.creditMult);
      this.score += pts;
      this.creditsEarned += creds;
      this.supportCharge = Math.min(100, this.supportCharge + (e.def.isBoss ? 45 : 8));

      if (e.def.isBoss) {
        this.addCallout(e.x, 3.0, e.z, `${e.def.name} DESTROYED! +${pts}`, '#ffe45c', true);
      }

      // Drop tactical pickups
      const dropChance = e.def.isBoss ? 1.0 : e.type === 'heavy' || e.type === 'tank' ? 0.55 : 0.2;
      if (Math.random() < dropChance) {
        const r = Math.random();
        const kind =
          this.playerHp < this.playerMaxHp * 0.55 && r < 0.55
            ? 'medkit'
            : r < 0.35
              ? 'medkit'
              : r < 0.65
                ? 'armor'
                : r < 0.82
                  ? 'ammo'
                  : 'credits';
        this.spawnPickup(e.x, e.z, kind);
      }
    }
  }

  private damagePlayer(dmg: number): void {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    let remaining = dmg;
    if (this.playerArmor > 0) {
      const absorbed = Math.min(this.playerArmor, remaining * 0.72);
      this.playerArmor -= absorbed;
      remaining -= absorbed;
    }
    this.playerHp = Math.max(0, this.playerHp - remaining);
    this.hitFlashTimer = 0.095;
    this.invulnTimer = 0.24;
    this.damageVignette = Math.min(1, this.damageVignette + 0.55);
    this.tacticalCamera.addShake(0.45);
    this.audio.playPlayerHurt();
    this.input.rumble(0.65, 110);

    if (this.playerHp <= 0) {
      this.finishMission('gameover');
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timeLeft -= dt;

      if (h.grenadePhysics && h.grenadeMesh) {
        const p = h.grenadePhysics.body.translation();
        const r = h.grenadePhysics.body.rotation();
        h.grenadeMesh.position.set(p.x, p.y, p.z);
        h.grenadeMesh.quaternion.set(r.x, r.y, r.z, r.w);
        h.x = p.x;
        h.z = p.z;
        h.mesh.position.set(p.x, 0.08, p.z);
      }

      if (h.timeLeft <= 0) {
        this.renderer.scene.remove(h.mesh);
        h.mesh.geometry.dispose();
        if (h.grenadeMesh) {
          this.renderer.scene.remove(h.grenadeMesh);
          this.disposeObject3D(h.grenadeMesh);
        }
        if (h.grenadePhysics) this.physics.removeBody(h.grenadePhysics.body);

        const isEmp = h.kind === 'emp';
        const col = isEmp ? 0xa77bff : h.fromPlayer ? 0xff7722 : 0xff3322;
        this.triggerExplosion(h.x, h.z, h.radius, h.damage, h.fromPlayer, col, isEmp);
        this.hazards.splice(i, 1);
      }
    }
  }

  private updateJets(dt: number): void {
    for (let i = this.jets.length - 1; i >= 0; i--) {
      const j = this.jets[i];
      j.life -= dt;
      j.x += j.vx * dt;
      j.z += j.vz * dt;
      j.mesh.position.set(j.x, j.y, j.z);
      if (j.life <= 0) {
        this.renderer.scene.remove(j.mesh);
        this.disposeObject3D(j.mesh);
        this.jets.splice(i, 1);
      }
    }
  }

  private spawnPickup(x: number, z: number, kind: PickupEntity['kind']): void {
    const group = new THREE.Group();
    const itemGroup = new THREE.Group();
    itemGroup.position.y = 0.52;

    const ringColorMap: Record<PickupEntity['kind'], number> = {
      medkit: 0x3dff85,
      armor: 0x3ec8ff,
      ammo: 0xffc842,
      credits: 0xf5b82e,
    };
    const ringCol = ringColorMap[kind];

    if (kind === 'medkit') {
      // Military Trauma Medkit: crisp white field case + raised bright red 3D cross + dark tactical latches
      const kit = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.36, 0.58),
        new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: 0.4, metalness: 0.15 })
      );
      const redMat = new THREE.MeshStandardMaterial({ color: 0xe62b2b, emissive: 0x770808, emissiveIntensity: 0.4, roughness: 0.35 });
      const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.13), redMat);
      crossA.position.y = 0.19;
      const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.38), redMat);
      crossB.position.y = 0.19;
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.08, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: 0.5, metalness: 0.6 })
      );
      handle.position.set(0, 0.02, -0.32);
      itemGroup.add(kit, crossA, crossB, handle);
    } else if (kind === 'armor') {
      // Ballistic Kevlar Plate Carrier Vest with glowing cyan SAPI armor plate insert
      const vest = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.56, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x2c3c4c, roughness: 0.55, metalness: 0.4 })
      );
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.42, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x38d8ff, emissive: 0x1680b8, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.65 })
      );
      const strapL = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.2, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x1e2832, roughness: 0.6 })
      );
      strapL.position.set(-0.22, 0.34, 0);
      const strapR = strapL.clone();
      strapR.position.x = 0.22;
      itemGroup.add(vest, plate, strapL, strapR);
    } else if (kind === 'ammo') {
      // Olive-drab .50-Cal Military Steel Ammo Can with gold brass band & carry handle
      const can = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.48, 0.44),
        new THREE.MeshStandardMaterial({ color: 0x4b5c3e, roughness: 0.58, metalness: 0.45 })
      );
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.1, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x3a4830, roughness: 0.5, metalness: 0.55 })
      );
      lid.position.y = 0.24;
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.12, 0.46),
        new THREE.MeshStandardMaterial({ color: 0xf5b82e, emissive: 0x6b4500, emissiveIntensity: 0.4, roughness: 0.35, metalness: 0.6 })
      );
      itemGroup.add(can, lid, band);
    } else {
      // Tactical Requisition Intel Case with gold corner trim & glowing amber beacon
      const briefcase = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.26, 0.54),
        new THREE.MeshStandardMaterial({ color: 0x262e38, roughness: 0.42, metalness: 0.68 })
      );
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.08, 0.57),
        new THREE.MeshStandardMaterial({ color: 0xf5b82e, emissive: 0x805400, emissiveIntensity: 0.5, roughness: 0.28, metalness: 0.8 })
      );
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.08, 0.16),
        new THREE.MeshBasicMaterial({ color: 0xffe266 })
      );
      led.position.y = 0.16;
      itemGroup.add(briefcase, trim, led);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.76, 18),
      new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(itemGroup, ring);
    group.position.set(x, 0, z);
    this.renderer.scene.add(group);

    this.pickups.push({
      id: this.nextPickupId++,
      kind,
      x,
      z,
      life: 24,
      mesh: group,
      alive: true,
    });
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.mesh.children[0].rotation.y += dt * 2.5;
      pk.mesh.children[0].position.y = 0.52 + Math.sin(this.timeElapsed * 4.5 + pk.id) * 0.14;

      const dist = Math.hypot(pk.x - this.playerX, pk.z - this.playerZ);
      if (dist < 1.8) {
        if (pk.kind === 'medkit') {
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 28);
          this.addCallout(pk.x, 1.8, pk.z, '+28 HP', '#4dff9b');
        } else if (pk.kind === 'armor') {
          this.playerArmor = Math.min(this.playerMaxArmor, this.playerArmor + 25);
          this.addCallout(pk.x, 1.8, pk.z, '+25 ARMOR', '#48d6ff');
        } else if (pk.kind === 'ammo') {
          this.grenades = Math.min(this.maxGrenades, this.grenades + 1);
          const w = this.getActiveWeaponDef();
          this.weaponAmmo[this.activeWeaponSlot] = w.magSize;
          this.reloading = false;
          this.addCallout(pk.x, 1.8, pk.z, '+AMMO & GRENADE', '#ffd452');
        } else {
          this.creditsEarned += 55;
          this.score += 200;
          this.addCallout(pk.x, 1.8, pk.z, '+55 REQ', '#ffe970');
        }
        this.audio.playReloadClick(true);
        this.renderer.scene.remove(pk.mesh);
        this.disposeObject3D(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      if (pk.life <= 0) {
        this.renderer.scene.remove(pk.mesh);
        this.disposeObject3D(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private spawnCoverDebris(x: number, y: number, z: number, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.debris.length >= this.maxDebris) {
        const oldest = this.debris.shift()!;
        this.physics.removeBody(oldest.handle.body);
      }
      const a = Math.random() * Math.PI * 2;
      const spd = 3.5 + Math.random() * 8.5;
      // Varied splintered wood planks, flat metal armor plates, and twisted shards (never uniform cubes!)
      const shape = i % 3;
      const sx = shape === 0 ? 0.58 + Math.random() * 0.28 : shape === 1 ? 0.42 + Math.random() * 0.22 : 0.24 + Math.random() * 0.16;
      const sy = shape === 0 ? 0.08 + Math.random() * 0.04 : shape === 1 ? 0.06 + Math.random() * 0.04 : 0.22 + Math.random() * 0.14;
      const sz = shape === 0 ? 0.16 + Math.random() * 0.08 : shape === 1 ? 0.36 + Math.random() * 0.2 : 0.28 + Math.random() * 0.16;
      const handle = this.physics.createDebrisBox(
        x + (Math.random() - 0.5) * 0.8,
        y + 0.3 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 0.8,
        sx,
        sy,
        sz,
        Math.cos(a) * spd,
        5 + Math.random() * 8,
        Math.sin(a) * spd
      );
      this.debris.push({ handle, life: 5.5 + Math.random() * 2.5, colorHex });
    }
  }

  private updateDebris(dt: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.physics.removeBody(d.handle.body);
        this.debris.splice(i, 1);
      }
    }

    const count = this.debris.length;
    if (count === 0 && this.debrisMesh.count === 0) return;

    for (let i = 0; i < count; i++) {
      const d = this.debris[i];
      const p = d.handle.body.translation();
      // Keep tumbling debris cleanly outside parked Humvees & shipping containers (ZERO plank-in-Humvee clipping!)
      const dep = this.pushOutOfStaticCovers(p.x, p.z, 0.36);
      if (dep.pushed) {
        d.handle.body.setTranslation({ x: dep.x, y: p.y, z: dep.z }, true);
      }
      const r = d.handle.body.rotation();
      const [hx, hy, hz] = d.handle.halfExtents;
      const fade = d.life < 1.0 ? Math.max(0.01, d.life) : 1;
      this.dummy.position.set(dep.x, p.y, dep.z);
      this.dummy.quaternion.set(r.x, r.y, r.z, r.w);
      this.dummy.scale.set(hx * 2 * fade, hy * 2 * fade, hz * 2 * fade);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
      this.debrisMesh.setColorAt(i, this.tmpColor.setHex(d.colorHex));
    }
    this.debrisMesh.count = count;
    if (count > 0) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
      if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      if (c.age >= c.duration) {
        this.callouts.splice(i, 1);
        continue;
      }
      // Live world-to-screen re-projection keeps damage popups glued directly above the struck enemy even while camera pans!
      this.tmpVec3.set(c.worldX, c.worldY + c.age * 1.75, c.worldZ);
      this.tmpVec3.project(this.tacticalCamera.camera);
      c.screenX = Math.max(8, Math.min(92, (this.tmpVec3.x * 0.5 + 0.5) * 100));
      c.screenY = Math.max(14, Math.min(76, (-this.tmpVec3.y * 0.5 + 0.5) * 100));
    }
  }

  private finishMission(outcome: 'victory' | 'gameover'): void {
    if (this.phase === 'victory' || this.phase === 'gameover') return;
    const accuracy: number | null =
      this.shotsFired > 0 ? Number(Math.min(1, this.shotsHit / this.shotsFired).toFixed(3)) : null;
    const victory = outcome === 'victory';
    if (victory) {
      this.score += 1500;
      this.creditsEarned += 140;
    }

    const rank = this.save.recordMissionResult({
      opId: this.currentOpId,
      difficulty: this.difficulty,
      victory,
      score: this.score,
      wave: this.waveIndex,
      timeSec: this.timeElapsed,
      kills: this.kills,
      creditsEarned: this.creditsEarned,
      accuracy: accuracy ?? 0,
    });

    const medals: string[] = [];
    if (victory) medals.push('OPERATION CLEARED');
    if ((accuracy ?? 0) >= 0.48 && this.shotsFired >= 20) medals.push('SHARPSHOOTER');
    if (this.kills >= 40 && ((accuracy ?? 0) >= 0.42 || this.difficulty !== 'recruit')) medals.push('VANGUARD ELITE');
    if ((this.difficulty === 'specops' || this.difficulty === 'ironman') && (victory || this.kills >= 15)) {
      medals.push('HARDCORE OPS');
    }

    const report: CompletionReport = {
      gameId: GAME_ID,
      outcome,
      operationId: this.currentOpId,
      difficulty: this.difficulty,
      score: this.score,
      kills: this.kills,
      waveReached: this.waveIndex,
      accuracy,
      timeElapsed: Number(this.timeElapsed.toFixed(1)),
      creditsEarned: this.creditsEarned,
      rank,
      medals,
      timestamp: Date.now(),
    };

    this.lastCompletionReport = report;
    this.callouts = [];
    this.setPhase(outcome);
    this.audio.playRadioBeep(true);
    this.emitHud();
    this.onMissionComplete?.(report);
  }

  public emitHud(): void {
    if (!this.onHudUpdate) return;
    const w = this.getActiveWeaponDef();
    const w2 = this.getSecondaryWeaponDef();
    const bossEntity = this.enemies.find((e) => e.def.isBoss && e.alive) ?? null;

    this.onHudUpdate({
      phase: this.phase,
      operationId: this.currentOpId,
      operationTitle: `${this.currentOp.code}: ${this.currentOp.title}`,
      difficulty: this.difficulty,
      wave: this.waveIndex,
      totalWaves: this.currentOp.isEndless ? 0 : this.currentOp.waves.length,
      waveTitle: this.currentWaveDef?.title ?? '',
      enemiesRemaining: this.enemies.length + this.waveSpawnQueue.length,
      timeElapsed: this.timeElapsed,
      hp: Math.ceil(this.playerHp),
      maxHp: this.playerMaxHp,
      armor: Math.ceil(this.playerArmor),
      maxArmor: this.playerMaxArmor,
      stamina: Math.round(this.playerStamina),
      maxStamina: this.playerMaxStamina,
      weaponId: w.id,
      weaponName: w.name,
      weaponShort: w.shortName,
      secondaryWeaponShort: w2.shortName,
      ammo: this.weaponAmmo[this.activeWeaponSlot],
      magSize: w.magSize,
      reloading: this.reloading,
      reloadProgress: this.reloading ? Math.max(0, Math.min(1, 1 - this.reloadTimer / this.reloadDuration)) : 0,
      activeReloadWindow: w.activeReloadWindow,
      activeReloadLocked: this.activeReloadAttempted,
      activeReloadBuffTimer: this.activeReloadBuffTimer,
      grenades: this.grenades,
      maxGrenades: this.maxGrenades,
      grenadeCooldown: this.grenadeCooldown,
      selectedSupport: this.selectedSupport,
      supportCharge: Math.floor(this.supportCharge),
      supportCooldowns: { ...this.supportCooldowns },
      score: this.score,
      combo: this.combo,
      comboTimer: this.comboTimer,
      kills: this.kills,
      creditsEarned: this.creditsEarned,
      boss: bossEntity
        ? {
            name: bossEntity.def.name,
            hp: Math.ceil(bossEntity.hp),
            maxHp: bossEntity.maxHp,
            phase: bossEntity.phase,
          }
        : null,
      radioBanner: this.radioBanner,
      radioBannerTimer: this.radioBannerTimer,
      statusBanner: this.statusBanner,
      statusBannerColor: this.statusBannerColor,
      statusBannerTimer: this.statusBannerTimer,
      damageVignette: this.damageVignette,
      hitmarkerTimer: this.hitmarkerTimer,
      hitmarkerKill: this.hitmarkerKill,
      reticleScreenX: (() => {
        if (!this.aimReticleMesh) return 50;
        this.tmpVec3.copy(this.aimReticleMesh.position).project(this.tacticalCamera.camera);
        return Math.max(8, Math.min(92, (this.tmpVec3.x * 0.5 + 0.5) * 100));
      })(),
      reticleScreenY: (() => {
        if (!this.aimReticleMesh) return 50;
        this.tmpVec3.copy(this.aimReticleMesh.position).project(this.tacticalCamera.camera);
        return Math.max(12, Math.min(84, (-this.tmpVec3.y * 0.5 + 0.5) * 100));
      })(),
      fps: this.currentFps,
      backend: this.backend,
      inputMode: this.input.mode,
      radar: {
        halfW: this.currentOp.halfWidth,
        halfD: this.currentOp.halfDepth,
        playerX: this.playerX,
        playerZ: this.playerZ,
        aimAngle: this.playerAimAngle,
        enemies: this.enemies.map((e) => ({ x: e.x, z: e.z, isBoss: e.def.isBoss })),
        pickups: this.pickups.map((p) => ({ x: p.x, z: p.z, kind: p.kind })),
        hazards: this.hazards.map((h) => ({ x: h.x, z: h.z, radius: h.radius, kind: h.kind })),
        covers: this.arena.covers
          .filter((c) => c.alive && (c.kind === 'container' || c.kind === 'vehicle'))
          .map((c) => ({ x: c.x, z: c.z, hx: c.hx, hz: c.hz })),
        barrels: this.arena.barrels.filter((b) => b.alive).map((b) => ({ x: b.x, z: b.z })),
        objective: this.fieldObjective
          ? {
              x: this.fieldObjective.x,
              z: this.fieldObjective.z,
              progress: this.fieldObjective.progress,
              title: this.fieldObjective.title,
            }
          : null,
      },
      callouts: this.callouts,
    });
  }

  public getObservableAgentState(menuScreen: string | null) {
    const w = this.getActiveWeaponDef();
    const boss = this.enemies.find((e) => e.def.isBoss && e.alive);
    const supportDef = SUPPORTS[this.selectedSupport];
    return {
      gameId: GAME_ID,
      version: GAME_VERSION,
      phase: this.phase,
      menuScreen,
      operationId: this.currentOpId,
      difficulty: this.difficulty,
      timeElapsed: Number(this.timeElapsed.toFixed(2)),
      wave: this.waveIndex,
      totalWaves: this.currentOp.isEndless ? null : this.currentOp.waves.length,
      objective: {
        title: this.fieldObjective
          ? `${this.currentWaveDef?.title ?? ''} • ${this.fieldObjective.title}`
          : (this.currentWaveDef?.title ?? 'READY FOR DEPLOYMENT'),
        enemiesRemaining: this.enemies.length + this.waveSpawnQueue.length,
        fieldBeacon: this.fieldObjective
          ? {
              x: Number(this.fieldObjective.x.toFixed(2)),
              z: Number(this.fieldObjective.z.toFixed(2)),
              progress: Number(this.fieldObjective.progress.toFixed(2)),
            }
          : null,
      },
      player: {
        x: Number(this.playerX.toFixed(2)),
        y: 0,
        z: Number(this.playerZ.toFixed(2)),
        aimAngle: Number(this.playerAimAngle.toFixed(3)),
        hp: Math.ceil(this.playerHp),
        maxHp: this.playerMaxHp,
        armor: Math.ceil(this.playerArmor),
        maxArmor: this.playerMaxArmor,
        stamina: Math.round(this.playerStamina),
        maxStamina: this.playerMaxStamina,
        weaponId: w.id,
        weaponName: w.name,
        ammo: this.weaponAmmo[this.activeWeaponSlot],
        magSize: w.magSize,
        reloading: this.reloading,
        reloadProgress: this.reloading
          ? Number(Math.max(0, Math.min(1, 1 - this.reloadTimer / this.reloadDuration)).toFixed(3))
          : 0,
        activeReloadWindow: w.activeReloadWindow,
        activeReloadBuffTimer: Number(this.activeReloadBuffTimer.toFixed(2)),
        grenades: this.grenades,
        maxGrenades: this.maxGrenades,
        grenadeCooldown: Number(this.grenadeCooldown.toFixed(2)),
        selectedSupport: this.selectedSupport,
        supportCharge: Math.floor(this.supportCharge),
        supportReady:
          this.supportCharge >= supportDef.chargeCost && this.supportCooldowns[this.selectedSupport] <= 0,
        score: this.score,
        combo: this.combo,
        kills: this.kills,
        credits: this.save.profile.credits + this.creditsEarned,
      },
      enemies: this.enemies
        .filter((e) => e.alive)
        .map((e) => ({
          id: e.id,
          type: e.type,
          isBoss: e.def.isBoss,
          x: Number(e.x.toFixed(2)),
          z: Number(e.z.toFixed(2)),
          hp: Math.ceil(e.hp),
          maxHp: e.maxHp,
          distance: Number(Math.hypot(e.x - this.playerX, e.z - this.playerZ).toFixed(2)),
          telegraphing: e.telegraphTimer > 0,
          telegraphTarget:
            e.telegraphTimer > 0
              ? { x: Number(e.telegraphTargetX.toFixed(2)), z: Number(e.telegraphTargetZ.toFixed(2)) }
              : null,
        })),
      hazards: this.hazards.map((h) => ({
        kind: h.kind,
        x: Number(h.x.toFixed(2)),
        z: Number(h.z.toFixed(2)),
        radius: h.radius,
        timeLeft: Number(h.timeLeft.toFixed(2)),
        fromPlayer: h.fromPlayer,
      })),
      pickups: this.pickups.map((p) => ({
        id: p.id,
        kind: p.kind,
        x: Number(p.x.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        distance: Number(Math.hypot(p.x - this.playerX, p.z - this.playerZ).toFixed(2)),
      })),
      barrels: this.arena.barrels
        .filter((b) => b.alive)
        .map((b) => ({
          id: b.id,
          x: Number(b.x.toFixed(2)),
          z: Number(b.z.toFixed(2)),
          hp: Math.ceil(b.hp),
          radius: b.radius,
        })),
      covers: this.arena.covers
        .filter((c) => c.alive)
        .map((c) => ({
          kind: c.kind,
          x: Number(c.x.toFixed(2)),
          z: Number(c.z.toFixed(2)),
          hx: Number(c.hx.toFixed(2)),
          hz: Number(c.hz.toFixed(2)),
          destructible: c.destructible,
        })),
      boss: boss
        ? {
            name: boss.def.name,
            hp: Math.ceil(boss.hp),
            maxHp: boss.maxHp,
            phase: boss.phase,
            x: Number(boss.x.toFixed(2)),
            z: Number(boss.z.toFixed(2)),
          }
        : null,
      arenaBounds: {
        halfWidth: this.currentOp.halfWidth,
        halfDepth: this.currentOp.halfDepth,
      },
      performance: {
        fps: this.currentFps,
        p50FrameMs: this.p50FrameMs,
        p95FrameMs: this.p95FrameMs,
        drawCalls: this.renderer.lastDrawCalls,
        triangles: this.renderer.lastTriangles,
        jsHeapMB: Number(
          (((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) /
            (1024 * 1024)).toFixed(1)
        ),
        backend: this.backend,
        physics: this.physics.mode,
      },
      audio: this.audio.getTelemetry(),
    };
  }

  public unlockWeaponFair(id: WeaponId): boolean {
    const def = WEAPONS[id];
    if (!def) return false;
    const p = this.save.profile;
    if (p.unlockedWeapons.includes(id)) return true;
    if (p.credits < def.unlockCost) return false;
    p.credits -= def.unlockCost;
    p.unlockedWeapons.push(id);
    this.save.saveProfile();
    return true;
  }

  public upgradeWeaponFair(id: WeaponId): boolean {
    const def = WEAPONS[id];
    if (!def) return false;
    const p = this.save.profile;
    if (!p.unlockedWeapons.includes(id)) return false;
    const lvl = p.weaponLevels[id] ?? 0;
    if (lvl >= 3) return false;
    const cost = def.upgradeCosts[lvl];
    if (p.credits < cost) return false;
    p.credits -= cost;
    p.weaponLevels[id] = lvl + 1;
    this.save.saveProfile();
    return true;
  }

  public equipWeaponFair(slot: 0 | 1, id: WeaponId): boolean {
    const p = this.save.profile;
    if (!p.unlockedWeapons.includes(id)) return false;
    const other: 0 | 1 = slot === 0 ? 1 : 0;
    if (p.equippedWeapons[other] === id) {
      p.equippedWeapons[other] = p.equippedWeapons[slot];
    }
    p.equippedWeapons[slot] = id;
    this.save.saveProfile();
    return true;
  }

  public setAgentInput(override: AgentInputOverride | null): void {
    this.input.setAgentInput(override);
  }

  private pushOutOfCovers(x: number, z: number, rad: number): { x: number; z: number; pushed: boolean } {
    let cx = x;
    let cz = z;
    let pushed = false;
    for (const c of this.arena.covers) {
      if (!c.alive) continue;
      const minX = c.x - c.hx - rad;
      const maxX = c.x + c.hx + rad;
      const minZ = c.z - c.hz - rad;
      const maxZ = c.z + c.hz + rad;
      if (cx > minX && cx < maxX && cz > minZ && cz < maxZ) {
        const dL = cx - minX;
        const dR = maxX - cx;
        const dT = cz - minZ;
        const dB = maxZ - cz;
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) cx = minX;
        else if (m === dR) cx = maxX;
        else if (m === dT) cz = minZ;
        else cz = maxZ;
        pushed = true;
      }
    }
    return { x: cx, z: cz, pushed };
  }

  private pushOutOfStaticCovers(x: number, z: number, rad: number): { x: number; z: number; pushed: boolean } {
    let cx = x;
    let cz = z;
    let pushed = false;
    for (const c of this.arena.covers) {
      if (!c.alive || c.destructible) continue;
      const minX = c.x - c.hx - rad;
      const maxX = c.x + c.hx + rad;
      const minZ = c.z - c.hz - rad;
      const maxZ = c.z + c.hz + rad;
      if (cx > minX && cx < maxX && cz > minZ && cz < maxZ) {
        const dL = cx - minX;
        const dR = maxX - cx;
        const dT = cz - minZ;
        const dB = maxZ - cz;
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) cx = minX;
        else if (m === dR) cx = maxX;
        else if (m === dT) cz = minZ;
        else cz = maxZ;
        pushed = true;
      }
    }
    return { x: cx, z: cz, pushed };
  }

  private findClearDropSpot(tx: number, tz: number, rad: number): { x: number; z: number } {
    const isClear = (x: number, z: number): boolean => {
      if (Math.abs(x) > this.currentOp.halfWidth - 2.5 || z < this.arena.playableMinZ + 1.5 || z > this.currentOp.halfDepth - 2.5) {
        return false;
      }
      if (Math.hypot(x - this.playerX, z - this.playerZ) < 3.2) return false;
      for (const s of this.sentries) {
        if (Math.hypot(x - s.x, z - s.z) < 2.8) return false;
      }
      for (const c of this.arena.covers) {
        if (!c.alive) continue;
        if (Math.abs(x - c.x) < c.hx + rad + 0.45 && Math.abs(z - c.z) < c.hz + rad + 0.45) return false;
      }
      return true;
    };
    if (isClear(tx, tz)) return { x: tx, z: tz };
    for (let ring = 3.4; ring <= 9.6; ring += 1.2) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const cx = this.playerX + Math.cos(ang) * ring;
        const cz = this.playerZ + Math.sin(ang) * ring;
        if (isClear(cx, cz)) return { x: cx, z: cz };
      }
    }
    return {
      x: Math.max(-this.currentOp.halfWidth + 3, Math.min(this.currentOp.halfWidth - 3, this.playerX + this.playerAimDirX * 3.4)),
      z: Math.max(this.arena.playableMinZ + 2, Math.min(this.currentOp.halfDepth - 3, this.playerZ + this.playerAimDirZ * 3.4)),
    };
  }

  private disposeObject3D(root: THREE.Object3D): void {
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if ((m as THREE.InstancedMesh).isInstancedMesh) {
        (m as THREE.InstancedMesh).dispose();
      }
      if (m.material) {
        const list = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of list) {
          if (!mat.userData?.shared && !this.isCachedRingMat(mat) && !mats.has(mat)) {
            mats.add(mat);
            mat.dispose();
          }
        }
      }
    });
  }

  private isCachedRingMat(mat: THREE.Material): boolean {
    for (const cached of this.ringMatCache.values()) {
      if (cached === mat) return true;
    }
    return false;
  }

  public dispose(): void {
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    for (const mat of this.ringMatCache.values()) mat.dispose();
    this.ringMatCache.clear();
    this.input.detach();
    this.audio.dispose();
    this.arena.disposeAll();
    this.vfx.dispose();
    this.physics.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}

function rayIntersectAabb2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  if (Math.abs(dx) > 1e-6) {
    const tx1 = (minX - ox) / dx;
    const tx2 = (maxX - ox) / dx;
    tmin = Math.max(tmin, Math.min(tx1, tx2));
    tmax = Math.min(tmax, Math.max(tx1, tx2));
  } else if (ox < minX || ox > maxX) {
    return null;
  }
  if (Math.abs(dz) > 1e-6) {
    const tz1 = (minZ - oz) / dz;
    const tz2 = (maxZ - oz) / dz;
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));
  } else if (oz < minZ || oz > maxZ) {
    return null;
  }
  if (tmax >= Math.max(0, tmin)) return tmin > 0 ? tmin : tmax;
  return null;
}

function rayIntersectCircle2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  r: number
): number | null {
  const fx = ox - cx;
  const fz = oz - cz;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) * 0.5;
  return t > 0 ? t : null;
}
