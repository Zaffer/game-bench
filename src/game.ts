import * as THREE from "three/webgpu";
import { pass } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import RAPIER from "@dimforge/rapier3d-simd-compat";
import { Assets } from "./assets";
import { AudioBus } from "./audio";
import { ENEMIES, MISSIONS, SURVIVAL_POOL, UPGRADES, WEAPONS, type EnemyKind, type WeaponId } from "./data";
import { Input, type Actions } from "./input";
import { loadProgress, loadSettings, saveProgress, type Progress, type Settings } from "./save";

type Mode = "campaign" | "survival";
type ColKind = "world" | "player" | "enemy" | "barrel" | "pickup" | "nade" | "rocket";

interface ColTag {
  kind: ColKind;
  id: number;
}

interface Actor {
  id: number;
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  hp: number;
  maxHp: number;
}

interface Enemy extends Actor {
  kind: EnemyKind;
  yaw: number;
  cd: number;
  telegraph: number;
  speed: number;
  stuckT: number;
  laser?: THREE.Mesh;
  mark?: THREE.Mesh;
  beam?: THREE.Mesh;
}

interface Pickup {
  id: number;
  kind: "med" | "ammo";
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

interface Shot {
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  life: number;
  damage: number;
  splash: number;
  fromPlayer: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  max: number;
}

const ARENA = 28;
const PLAY = 21;

export class Game {
  renderer: THREE.WebGPURenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  pipeline: THREE.RenderPipeline | null = null;
  bloomPass: ReturnType<typeof bloom> | null = null;
  rapier!: typeof RAPIER;
  world!: RAPIER.World;
  assets = new Assets();
  input: Input;
  audio: AudioBus;
  settings: Settings;
  progress: Progress;
  canvas: HTMLCanvasElement;
  clock = new THREE.Clock();
  running = false;
  paused = false;
  inMission = false;
  mode: Mode = "campaign";
  missionId = 1;
  wave = 0;
  score = 0;
  combo = 0;
  comboT = 0;
  kills = 0;
  timeAlive = 0;
  surviveLeft = 0;
  nextId = 1;
  shake = 0;
  hitmark = 0;
  hurtFlash = 0;
  toastT = 0;
  attract = true;
  attractT = 0;
  playerRing: THREE.Mesh | null = null;
  player!: Actor & {
    yaw: number;
    armor: number;
    maxArmor: number;
    weapon: WeaponId;
    mag: number;
    reserve: number;
    grenades: number;
    fireCd: number;
    reloadT: number;
    dashT: number;
    dashCd: number;
    iFrames: number;
    alive: boolean;
    dmgMul: number;
    dashMul: number;
  };
  enemies: Enemy[] = [];
  pickups: Pickup[] = [];
  shots: Shot[] = [];
  particles: Particle[] = [];
  barrels: Actor[] = [];
  tags = new Map<number, ColTag>();
  staticBodies: RAPIER.RigidBody[] = [];
  mapMarks: { x: number; z: number; hx: number; hz: number; yaw: number }[] = [];
  occluders: THREE.Object3D[] = [];
  kits: Partial<Record<WeaponId, { mag: number; reserve: number }>> = {};
  groundMesh: THREE.Mesh | null = null;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  muzzle: THREE.PointLight;
  playerCtrl!: RAPIER.KinematicCharacterController;
  enemyCtrl!: RAPIER.KinematicCharacterController;
  tmpV = new THREE.Vector2();
  tmpThreat = new THREE.Vector3();
  raycaster = new THREE.Raycaster();
  groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  aimPoint = new THREE.Vector3();
  onMissionEnd: ((victory: boolean) => void) | null = null;
  onCampaignComplete: (() => void) | null = null;
  upgradeWait = false;
  spawnQueue: EnemyKind[] = [];
  spawnT = 0;
  extractReady = false;
  gfxBloom = true;

  constructor(canvas: HTMLCanvasElement, audio: AudioBus) {
    this.canvas = canvas;
    this.audio = audio;
    this.settings = loadSettings();
    this.progress = loadProgress();
    this.input = new Input(canvas);
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: this.settings.gfx === "high", powerPreference: "high-performance" });
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 180);
    this.sun = new THREE.DirectionalLight(0xfff1d0, 2.2);
    this.hemi = new THREE.HemisphereLight(0x9eb6d0, 0x3a3424, 0.7);
    this.muzzle = new THREE.PointLight(0xffcc66, 0, 8);
  }

  async init(onProgress?: (t: number, msg: string) => void) {
    onProgress?.(0.05, "BOOTING WEBGPU");
    await this.renderer.init();
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = this.settings.gfx !== "low";
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    onProgress?.(0.2, "LOADING RAPIER SIMD");
    await RAPIER.init();
    this.rapier = RAPIER;
    onProgress?.(0.35, "LOADING KIT");
    await this.assets.load((t) => onProgress?.(0.35 + t * 0.5, "LOADING KIT"));
    this.setupPipeline();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.buildAttract();
    this.running = true;
    onProgress?.(1, "READY");
  }

  setupPipeline() {
    try {
      const pipe = new THREE.RenderPipeline(this.renderer);
      const scenePass = pass(this.scene, this.camera);
      const color = scenePass.getTextureNode("output");
      this.bloomPass = bloom(color, 0.22, 0.25, 0.9);
      pipe.outputNode = color.add(this.bloomPass);
      this.pipeline = pipe;
      this.gfxBloom = this.settings.gfx === "high";
    } catch {
      this.pipeline = null;
    }
  }

  applySettings(s: Settings) {
    this.settings = s;
    this.input.invertY = s.invertY;
    this.audio.apply(s);
    this.renderer.shadowMap.enabled = s.gfx !== "low";
    this.gfxBloom = s.gfx === "high" && !!this.pipeline;
    if (this.bloomPass) this.bloomPass.strength.value = s.gfx === "high" ? 0.22 : 0.0;
    if (s.reduceMotion) this.shake = 0;
    document.body.classList.toggle("tv", s.tv);
    this.resize();
  }

  fitSunShadow() {
    const cam = this.sun.shadow.camera;
    cam.left = -42;
    cam.right = 42;
    cam.top = 42;
    cam.bottom = -42;
    cam.near = 1;
    cam.far = 90;
    cam.updateProjectionMatrix();
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.04;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    document.body.classList.toggle("ultrawide", aspect > 2.0);
    const mobile = matchMedia("(pointer: coarse)").matches || this.input.actions.usingTouch || w < 820 || aspect < 0.85;
    document.body.classList.toggle("mobile", mobile);
    const prCap = this.settings.gfx === "low" ? 1 : this.settings.gfx === "medium" ? 1 : Math.min(devicePixelRatio, 1.15);
    this.renderer.setPixelRatio(prCap);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = aspect;
    this.camera.fov = aspect > 2.1 ? 46 : aspect < 0.8 ? 58 : 50;
    this.camera.updateProjectionMatrix();
  }

  buildAttract() {
    this.clearWorld(false);
    this.scene.background = new THREE.Color(0x2a3120);
    this.scene.fog = new THREE.Fog(0x2a3120, 32, 78);
    this.hemi.intensity = 1.45;
    this.sun.intensity = 3.1;
    this.scene.add(this.hemi);
    this.sun.position.set(12, 22, 8);
    this.sun.castShadow = this.settings.gfx !== "low";
    const shadowRes = this.settings.gfx === "high" ? 1024 : 512;
    this.sun.shadow.mapSize.set(shadowRes, shadowRes);
    this.fitSunShadow();
    this.scene.add(this.sun);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(40, 48),
      new THREE.MeshStandardMaterial({ color: 0x6e6a52, roughness: 0.92 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.groundMesh = ground;
    this.scatterGround("attract");
    const deco = ["building", "crate", "sandbag", "tank", "tree", "tower"];
    deco.forEach((n, i) => {
      const m = this.assets.clone(n);
      const a = (i / deco.length) * Math.PI * 2;
      m.position.set(Math.cos(a) * 10, 0, Math.sin(a) * 10);
      this.scene.add(m);
    });
    const soldier = this.assets.clone("soldier");
    soldier.position.set(0, 0, 0);
    this.scene.add(soldier);
    this.attract = true;
  }

  clearWorld(keepLights: boolean) {
    const keep = new Set<THREE.Object3D>(keepLights ? [this.hemi, this.sun, this.muzzle] : []);
    const remove: THREE.Object3D[] = [];
    this.scene.traverse((o: THREE.Object3D) => {
      if (o !== this.scene && !keep.has(o) && o.parent === this.scene) remove.push(o);
    });
    for (const o of remove) this.scene.remove(o);
    if (this.world) {
      this.world.free();
      this.world = undefined!;
    }
    this.enemies = [];
    this.pickups = [];
    this.shots = [];
    this.particles = [];
    this.barrels = [];
    this.tags.clear();
    this.staticBodies = [];
    this.mapMarks = [];
    this.occluders = [];
    this.playerRing = null;
  }

  startCampaign(missionId: number) {
    this.mode = "campaign";
    this.missionId = missionId;
    this.beginMission();
  }

  startSurvival() {
    this.mode = "survival";
    this.missionId = 0;
    this.beginMission();
  }

  beginMission() {
    this.attract = false;
    this.inMission = true;
    this.paused = false;
    this.input.latch.dash = this.input.latch.grenade = this.input.latch.reload = this.input.latch.swap = this.input.latch.pause = false;
    this.upgradeWait = false;
    this.score = 0;
    this.combo = 0;
    this.kills = 0;
    this.timeAlive = 0;
    this.wave = 0;
    this.extractReady = false;
    this.surviveLeft = 0;
    this.clearWorld(true);
    this.world = new this.rapier.World({ x: 0, y: -18, z: 0 });
    this.world.timestep = 1 / 60;
    this.playerCtrl = this.world.createCharacterController(0.02);
    this.playerCtrl.enableAutostep(0.3, 0.2, true);
    this.playerCtrl.enableSnapToGround(0.3);
    this.enemyCtrl = this.world.createCharacterController(0.02);
    this.enemyCtrl.enableAutostep(0.28, 0.18, true);
    this.enemyCtrl.enableSnapToGround(0.25);

    const biome = this.mode === "campaign" ? MISSIONS[this.missionId - 1].biome : "compound";
    const night = biome === "night";
    this.scene.background = new THREE.Color(night ? 0x151c28 : 0x1a1e14);
    this.scene.fog = new THREE.Fog(night ? 0x151c28 : 0x1a1e14, night ? 24 : 26, night ? 64 : 72);
    const citadel = biome === "citadel";
    this.hemi.intensity = night ? 0.95 : citadel ? 1.35 : 1.15;
    this.sun.intensity = night ? 1.55 : citadel ? 3.15 : 2.8;
    this.sun.color.set(night ? 0x88a0c8 : 0xfff1d0);
    if (!this.scene.children.includes(this.hemi)) this.scene.add(this.hemi);
    if (!this.scene.children.includes(this.sun)) this.scene.add(this.sun);
    this.sun.castShadow = this.settings.gfx !== "low";
    const shadowRes = this.settings.gfx === "high" ? 1024 : 512;
    this.sun.shadow.mapSize.set(shadowRes, shadowRes);
    this.fitSunShadow();
    this.muzzle.intensity = 0;
    this.scene.add(this.muzzle);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({ color: biome === "beach" ? 0xb89a62 : biome === "night" ? 0x3d4a58 : biome === "road" ? 0x5a564c : biome === "citadel" ? 0x5c5850 : 0x6a6758, roughness: 0.94 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = this.settings.gfx === "high";
    this.scene.add(ground);
    this.groundMesh = ground;
    this.scatterGround(biome);

    const groundBody = this.world.createRigidBody(this.rapier.RigidBodyDesc.fixed());
    this.world.createCollider(this.rapier.ColliderDesc.cuboid(ARENA * 1.3, 0.1, ARENA * 1.3).setTranslation(0, -0.1, 0), groundBody);

    this.buildArena(biome);
    this.spawnPlayer();
    this.audio.playMusic("music");
    this.nextWave();
    this.showHud(true);
    this.toast(this.mode === "campaign" ? MISSIONS[this.missionId - 1].name : "SURVIVAL");
  }

  scatterGround(biome: string) {
    const rng = mulberry(this.missionId * 53 + (this.mode === "survival" ? 29 : 7) + 3);
    const pal: Record<string, number[]> = {
      beach: [0xa8884e, 0xc4aa72, 0x9a7c48],
      compound: [0x5a584c, 0x767260, 0x4e4c42],
      road: [0x4c4942, 0x666258, 0x3e3c38],
      night: [0x1c2834, 0x5c7084, 0x283848],
      citadel: [0x524e48, 0x6a665e, 0x45423c],
      attract: [0x5e5a46, 0x7a745c, 0x4e4a3a],
    };
    const colors = pal[biome] ?? pal.compound;
    for (let i = 0; i < 36; i++) {
      const r = 0.55 + rng() * 1.5;
      const patch = new THREE.Mesh(
        new THREE.CircleGeometry(r, 10),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 1 }),
      );
      patch.rotation.x = -Math.PI / 2;
      patch.rotation.z = rng() * Math.PI;
      const span = biome === "attract" ? 28 : PLAY * 1.85;
      const x = (rng() - 0.5) * span;
      const z = (rng() - 0.5) * span;
      patch.position.set(x, 0.02, z);
      this.scene.add(patch);
    }
  }

  addStatic(model: string, x: number, z: number, hx: number, hy: number, hz: number, yaw = 0) {
    const mesh = this.assets.clone(model);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    if (model === "building" || model === "tower" || model === "tree" || model === "wall" || model === "crate" || model === "sandbag") {
      mesh.traverse((o: THREE.Object3D) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const src = m.material as THREE.MeshStandardMaterial;
        const mat = src.clone();
        mat.transparent = true;
        mat.opacity = 1;
        m.material = mat;
      });
      const bulky = model === "building" || model === "tower" || model === "tree";
      mesh.userData.occludeNear = bulky;
      mesh.userData.occludeReach = bulky ? 3.6 : model === "wall" ? 2.05 : 1.45;
      this.occluders.push(mesh);
    }
    this.scene.add(mesh);
    const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.fixed().setTranslation(x, hy, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }));
    const col = this.world.createCollider(this.rapier.ColliderDesc.cuboid(hx, hy, hz), body);
    this.tags.set(col.handle, { kind: "world", id: 0 });
    this.staticBodies.push(body);
    this.mapMarks.push({ x, z, hx, hz, yaw });
  }

  buildArena(biome: string) {
    const rng = mulberry(this.missionId * 97 + (this.mode === "survival" ? 13 : 0) + 11);
    const placed: Array<{ x: number; z: number }> = [];
    const farEnough = (x: number, z: number, minD: number) => placed.every((p) => Math.hypot(p.x - x, p.z - z) >= minD);
    for (let i = 0; i < 10; i++) {
      let x = 0, z = 0, ok = false;
      for (let tries = 0; tries < 12; tries++) {
        x = (rng() - 0.5) * 32;
        z = (rng() - 0.5) * 32;
        if (Math.hypot(x, z) < 6 || !farEnough(x, z, 2.4)) continue;
        ok = true;
        break;
      }
      if (!ok) continue;
      placed.push({ x, z });
      this.addStatic("crate", x, z, 0.4, 0.59, 0.4, rng() * 3);
    }
    for (let i = 0; i < 8; i++) {
      let x = 0, z = 0, ok = false;
      for (let tries = 0; tries < 12; tries++) {
        x = (rng() - 0.5) * 30;
        z = (rng() - 0.5) * 30;
        if (Math.hypot(x, z) < 5 || !farEnough(x, z, 2.1)) continue;
        ok = true;
        break;
      }
      if (!ok) continue;
      placed.push({ x, z });
      this.addStatic("sandbag", x, z, 0.55, 0.58, 0.22, rng() * 3);
    }
    const walls = biome === "compound" || biome === "citadel" ? 8 : 5;
    for (let i = 0; i < walls; i++) {
      const a = (i / walls) * Math.PI * 2 + 0.3;
      const x = Math.cos(a) * 16, z = Math.sin(a) * 16;
      placed.push({ x, z });
      this.addStatic("wall", x, z, 1.2, 1.1, 0.22, a);
    }
    if (biome !== "beach") {
      placed.push({ x: -14, z: -12 }, { x: 13, z: 11 });
      this.addStatic("building", -14, -12, 2.1, 1.6, 1.7, 0.2);
      this.addStatic("building", 13, 11, 2.1, 1.6, 1.7, -0.4);
    }
    placed.push({ x: 15, z: -13 });
    this.addStatic("tower", 15, -13, 0.9, 1.7, 0.9);
    for (let i = 0; i < 7; i++) {
      let x = 0, z = 0, ok = false;
      for (let tries = 0; tries < 12; tries++) {
        x = (rng() - 0.5) * 34;
        z = (rng() - 0.5) * 34;
        if (Math.hypot(x, z) < 8 || !farEnough(x, z, 1.8)) continue;
        ok = true;
        break;
      }
      if (!ok) continue;
      placed.push({ x, z });
      this.addStatic("tree", x, z, 0.25, 1.2, 0.25);
    }
    for (let i = 0; i < 6; i++) {
      let x = 0, z = 0, ok = false;
      for (let tries = 0; tries < 12; tries++) {
        x = (rng() - 0.5) * 30;
        z = (rng() - 0.5) * 30;
        if (Math.hypot(x, z) < 4 || !farEnough(x, z, 1.7)) continue;
        ok = true;
        break;
      }
      if (!ok) continue;
      placed.push({ x, z });
      this.spawnBarrel(x, z);
    }
    // arena rim
    const rim = this.world.createRigidBody(this.rapier.RigidBodyDesc.fixed());
    const t = 1;
    const h = 2;
    const s = PLAY;
    this.world.createCollider(this.rapier.ColliderDesc.cuboid(s, h, t).setTranslation(0, h, s), rim);
    this.world.createCollider(this.rapier.ColliderDesc.cuboid(s, h, t).setTranslation(0, h, -s), rim);
    this.world.createCollider(this.rapier.ColliderDesc.cuboid(t, h, s).setTranslation(s, h, 0), rim);
    this.world.createCollider(this.rapier.ColliderDesc.cuboid(t, h, s).setTranslation(-s, h, 0), rim);
  }

  spawnBarrel(x: number, z: number) {
    if (Math.hypot(x, z) < 4) return;
    const mesh = this.assets.clone("barrel");
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.dynamic().setTranslation(x, 0.5, z).setLinearDamping(0.6).setAngularDamping(0.8));
    const collider = this.world.createCollider(this.rapier.ColliderDesc.cylinder(0.5, 0.32).setMass(8), body);
    const id = this.nextId++;
    this.tags.set(collider.handle, { kind: "barrel", id });
    this.barrels.push({ id, mesh, body, collider, hp: 18, maxHp: 18 });
  }

  spawnPlayer() {
    const mesh = this.assets.clone("soldier");
    mesh.scale.setScalar(1.45);
    this.scene.add(mesh);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 20),
      new THREE.MeshBasicMaterial({ color: 0xd4a017, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    mesh.add(ring);
    this.playerRing = ring;
    const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.7, 0));
    const collider = this.world.createCollider(this.rapier.ColliderDesc.capsule(0.38, 0.32), body);
    this.tags.set(collider.handle, { kind: "player", id: 1 });
    const wpn = (this.progress.loadout as WeaponId) || "carbine";
    const def = WEAPONS[wpn] ?? WEAPONS.carbine;
    const diff = this.settings.difficulty;
    const hp = diff === "recruit" ? 130 : diff === "veteran" ? 85 : 100;
    this.kits = {};
    for (const id of this.progress.unlockedWeapons as WeaponId[]) {
      const w = WEAPONS[id] ?? WEAPONS.carbine;
      this.kits[id] = { mag: w.mag, reserve: w.reserve };
    }
    if (!this.kits[def.id]) this.kits[def.id] = { mag: def.mag, reserve: def.reserve };
    const kit = this.kits[def.id]!;
    this.player = {
      id: 1, mesh, body, collider, hp, maxHp: hp, yaw: 0,
      armor: 70, maxArmor: 70, weapon: def.id, mag: kit.mag, reserve: kit.reserve,
      grenades: 4, fireCd: 0, reloadT: 0, dashT: 0, dashCd: 0, iFrames: 0, alive: true,
      dmgMul: 1, dashMul: 1,
    };
  }

  stashKit() {
    this.kits[this.player.weapon] = { mag: this.player.mag, reserve: this.player.reserve };
  }

  nextWave() {
    this.spawnQueue = [];
    if (this.mode === "campaign") {
      const m = MISSIONS[this.missionId - 1];
      if (this.wave >= m.waves.length && this.wave > 0) {
        if (m.objective === "survive" && this.surviveLeft > 0) {
          this.spawnQueue = [...m.waves[m.waves.length - 1]];
          this.spawnT = 1.8;
          this.toast("REINFORCEMENTS");
          this.audio.play("alarm", 0.5);
          return;
        }
        this.extractReady = true;
        this.toast("EXTRACT");
        this.finish(true);
        return;
      }
    }
    this.wave++;
    if (this.player && this.wave > 1) {
      this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 30);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 18);
    }
    if (this.mode === "campaign") {
      const m = MISSIONS[this.missionId - 1];
      this.spawnQueue = [...m.waves[this.wave - 1]];
      if (m.objective === "survive" && this.surviveLeft <= 0) this.surviveLeft = m.surviveTime ?? 75;
    } else {
      const n = Math.min(12, 3 + this.wave);
      for (let i = 0; i < n; i++) {
        const pool = SURVIVAL_POOL.filter((k) => {
          if (this.wave < 2 && (k === "tank" || k === "technical" || k === "sniper" || k === "heli")) return false;
          if (this.wave < 4 && (k === "technical" || k === "tank" || k === "heli")) return false;
          if (this.wave < 5 && (k === "tank" || k === "heli")) return false;
          if (this.wave < 6 && k === "heli") return false;
          return true;
        });
        this.spawnQueue.push(pool[Math.floor(Math.random() * pool.length)]);
      }
      if (this.wave >= 6 && this.wave % 3 === 0) this.spawnQueue.push("heli");
      const hasTank = this.spawnQueue.includes("tank");
      const caps: Partial<Record<EnemyKind, number>> = {
        tank: this.wave < 7 ? 1 : 2,
        technical: hasTank && this.wave < 7 ? 1 : 2,
        heli: 1,
        sniper: 2,
      };
      const seen: Partial<Record<EnemyKind, number>> = {};
      this.spawnQueue = this.spawnQueue.map((kind) => {
        const cap = caps[kind];
        if (cap == null) return kind;
        seen[kind] = (seen[kind] ?? 0) + 1;
        return seen[kind]! > cap ? (kind === "sniper" || this.wave < 4 ? "rifle" : "heavy") : kind;
      });
    }
    this.spawnT = 0.2;
    if (this.mode === "campaign" && this.missionId === 5 && this.wave === 3) {
      this.spawnT = 1.6;
      this.toast("GUNSHIP INBOUND");
    } else {
      this.toast(`WAVE ${this.wave}`);
    }
    this.audio.play("alarm", 0.5);
  }

  spawnEnemy(kind: EnemyKind) {
    const def = ENEMIES[kind];
    const edge = Math.floor(Math.random() * 4);
    let x = 0, z = 0;
    const rim = 15.5;
    if (edge === 0) { x = (Math.random() - 0.5) * 22; z = -rim; }
    if (edge === 1) { x = (Math.random() - 0.5) * 22; z = rim; }
    if (edge === 2) { x = -rim; z = (Math.random() - 0.5) * 22; }
    if (edge === 3) { x = rim; z = (Math.random() - 0.5) * 22; }
    const mesh = this.assets.clone(def.model);
    mesh.scale.setScalar(def.scale * (def.flying ? 1.25 : 1.4));
    const tint = kind === "sniper" ? 0x3a1848 : kind === "rusher" ? 0x6a2808 : kind === "shield" ? 0x143048 : kind === "drone" ? 0x6a1808 : kind === "heli" ? 0x6a2208 : 0x4a140c;
    const ring = kind === "sniper" ? 0xc070ff : kind === "rusher" ? 0xff8844 : kind === "shield" ? 0x66a0ff : kind === "heli" ? 0xffcc44 : kind === "drone" ? 0xff7744 : 0xff5533;
    mesh.traverse((o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      const mat = src.clone();
      mat.emissive = new THREE.Color(tint);
      mat.emissiveIntensity = kind === "heli" || kind === "drone" ? 0.85 : 0.48;
      m.material = mat;
    });
    const inner = kind === "heli" ? 1.35 : kind === "tank" || kind === "technical" ? 0.95 : kind === "drone" ? 0.78 : 0.48;
    const mark = new THREE.Mesh(
      new THREE.RingGeometry(inner, inner + 0.22, 20),
      new THREE.MeshBasicMaterial({ color: ring, side: THREE.DoubleSide }),
    );
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(x, 0.06, z);
    this.scene.add(mark);
    let beam: THREE.Mesh | undefined;
    if (def.flying) {
      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 1, 6),
        new THREE.MeshBasicMaterial({ color: ring, transparent: true, opacity: 0.72 }),
      );
      this.scene.add(beam);
    }
    if (kind === "shield") {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.15, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x3a6ea8, metalness: 0.45, roughness: 0.35, emissive: 0x143050, emissiveIntensity: 0.4 }),
      );
      plate.position.set(0, 0.95, 0.42);
      plate.castShadow = true;
      mesh.add(plate);
    }
    this.scene.add(mesh);
    const y = def.flying ? 1.6 : 0.7;
    const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
    const collider = this.world.createCollider(
      def.flying ? this.rapier.ColliderDesc.ball(Math.max(0.95, def.radius)) : this.rapier.ColliderDesc.capsule(0.42, def.radius),
      body,
    );
    const id = this.nextId++;
    this.tags.set(collider.handle, { kind: "enemy", id });
    const hpMul = this.settings.difficulty === "veteran" ? 1.25 : this.settings.difficulty === "recruit" ? 0.8 : 1;
    this.enemies.push({
      id, kind, mesh, body, collider, hp: def.hp * hpMul, maxHp: def.hp * hpMul,
      yaw: 0, cd: 0.4 + Math.random(), telegraph: 0, speed: def.speed, stuckT: 0, mark, beam,
    });
    if (kind === "sniper" || kind === "heli" || kind === "drone") {
      const laser = new THREE.Mesh(
        new THREE.CylinderGeometry(kind === "sniper" ? 0.035 : 0.045, kind === "sniper" ? 0.035 : 0.045, 1, 6),
        new THREE.MeshBasicMaterial({
          color: kind === "sniper" ? 0xff3355 : kind === "heli" ? 0xffcc44 : 0xff7744,
          transparent: true,
          opacity: 0.85,
        }),
      );
      laser.visible = false;
      this.scene.add(laser);
      this.enemies[this.enemies.length - 1].laser = laser;
    }
  }

  aimSniperLaser(e: Enemy, on: boolean) {
    if (!e.laser) return;
    e.laser.visible = on;
    if (!on) return;
    const a = e.body.translation();
    const b = this.player.mesh.position;
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const y = ENEMIES[e.kind].flying ? Math.max(1.4, a.y) : 1.25;
    e.laser.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
    e.laser.scale.set(1, len, 1);
    e.laser.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, 0, dz / len));
  }

  showHud(v: boolean) {
    document.getElementById("hud")!.classList.toggle("hidden", !v);
    const touch = document.body.classList.contains("mobile") || this.input.actions.usingTouch;
    document.getElementById("touch")!.classList.toggle("hidden", !v || !touch);
    if (this.player) this.player.mesh.visible = v;
    if (this.playerRing) this.playerRing.visible = v;
  }

  toast(text: string) {
    const el = document.getElementById("toast")!;
    el.textContent = text;
    this.toastT = 2.2;
  }

  update(dt: number) {
    if (!this.running) return;
    if (this.attract) {
      if (!this.settings.reduceMotion) this.attractT += dt;
      this.camera.position.set(Math.sin(this.attractT * 0.15) * 16, 12, Math.cos(this.attractT * 0.15) * 16);
      this.camera.lookAt(0, 1, 0);
      this.render();
      return;
    }
    if (!this.inMission) {
      this.input.latch.dash = this.input.latch.grenade = this.input.latch.reload = this.input.latch.swap = this.input.latch.pause = false;
      this.render();
      return;
    }

    const mouseAim = this.mouseAimDir();
    const actions = this.input.sample(mouseAim);
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const mobile = matchMedia("(pointer: coarse)").matches || actions.usingTouch || window.innerWidth < 820 || aspect < 0.85;
    document.body.classList.toggle("mobile", mobile);
    document.getElementById("touch")!.classList.toggle("hidden", !mobile || this.paused || this.upgradeWait);

    if (this.input.pressed("pause") && !this.upgradeWait) {
      const nestedPauseMenu = this.paused && !document.getElementById("screen-settings")!.classList.contains("hidden");
      if (!nestedPauseMenu) {
        this.paused = !this.paused;
        this.audio.play(this.paused ? "back" : "ui", 0.6);
      }
    }

    if (this.paused || this.upgradeWait) {
      this.updateCamera(dt);
      this.updateOcclusion();
      this.render();
      if (this.paused) {
        this.drawHud();
        this.drawMinimap();
      }
      return;
    }

    this.timeAlive += dt;
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    this.shake = Math.max(0, this.shake - dt * 4);
    this.hitmark = Math.max(0, this.hitmark - dt * 6);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2);
    this.toastT = Math.max(0, this.toastT - dt);
    this.muzzle.intensity = Math.max(0, this.muzzle.intensity - dt * 30);

    if (this.spawnQueue.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnEnemy(this.spawnQueue.shift()!);
        this.spawnT = 0.35;
      }
    }

    this.updatePlayer(dt, actions);
    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updatePickups();
    this.updateBarrels();
    this.updateParticles(dt);
    this.world.step();
    this.syncMeshes();

    if (this.mode === "campaign" && MISSIONS[this.missionId - 1].objective === "survive") {
      this.surviveLeft -= dt;
      if (this.surviveLeft <= 0 && this.player.alive) this.finish(true);
    }

    if (!this.spawnQueue.length && this.enemies.length === 0 && this.player.alive && this.timeAlive > 1) {
      if (this.mode === "survival") {
        this.progress.bestSurvival = Math.max(this.progress.bestSurvival, this.wave);
        this.progress.bestScore = Math.max(this.progress.bestScore, this.score);
        saveProgress(this.progress);
        this.upgradeWait = true;
        this.clearCombatFx();
        this.onMissionEnd?.(true);
      } else {
        this.nextWave();
      }
    }

    if (!this.player.alive) this.finish(false);

    this.updateCamera(dt);
    this.updateOcclusion();
    this.render();
    this.drawHud();
    this.drawMinimap();
    this.drawThreats();
  }

  drawThreats() {
    const root = document.getElementById("threats")!;
    const w = window.innerWidth, h = window.innerHeight;
    const need = this.enemies.length;
    while (root.childElementCount < need) {
      const d = document.createElement("div");
      d.className = "threat";
      root.appendChild(d);
    }
    while (root.childElementCount > need) root.removeChild(root.lastChild!);
    this.enemies.forEach((e, i) => {
      const el = root.children[i] as HTMLElement;
      this.tmpThreat.copy(e.mesh.position).project(this.camera);
      const sx = (this.tmpThreat.x * 0.5 + 0.5) * w;
      const sy = (-this.tmpThreat.y * 0.5 + 0.5) * h;
      const side = 36, top = 100, bot = 118;
      const on = sx > side && sx < w - side && sy > top && sy < h - bot && this.tmpThreat.z < 1 && this.tmpThreat.z > -1;
      if (on) {
        el.style.display = "none";
        return;
      }
      el.style.display = "block";
      let cx = Math.max(side, Math.min(w - side, sx));
      let cy = Math.max(top, Math.min(h - bot, sy));
      const mini = document.getElementById("minimap")!.getBoundingClientRect();
      const pad = 24;
      if (cx >= mini.left - pad && cx <= mini.right + pad && cy >= mini.top - pad && cy <= mini.bottom + pad) {
        const left = mini.left - pad, right = mini.right + pad, topE = mini.top - pad, botE = mini.bottom + pad;
        const dist = [cx - left, right - cx, cy - topE, botE - cy];
        const nearest = dist.indexOf(Math.min(...dist));
        if (nearest === 0) cx = left;
        else if (nearest === 1) cx = right;
        else if (nearest === 2) cy = topE;
        else cy = botE;
        cx = Math.max(side, Math.min(w - side, cx));
        cy = Math.max(top, Math.min(h - bot, cy));
      }
      const ang = Math.atan2(sy - h / 2, sx - w / 2) + Math.PI / 2;
      el.style.left = `${cx}px`;
      el.style.top = `${cy}px`;
      el.style.transform = `translate(-50%,-50%) rotate(${ang}rad)`;
    });
  }

  mouseAimDir() {
    if (this.input.actions.usingGamepad || this.input.actions.usingTouch) return null;
    this.tmpV.set((this.input.mouseX / window.innerWidth) * 2 - 1, -(this.input.mouseY / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(this.tmpV, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.aimPoint);
    if (!hit || !this.player) return { x: 0, z: -1 };
    const dx = this.aimPoint.x - this.player.mesh.position.x;
    const dz = this.aimPoint.z - this.player.mesh.position.z;
    const l = Math.hypot(dx, dz) || 1;
    let ax = dx / l, az = dz / l;
    if (this.settings.aimAssist) {
      let best: Enemy | null = null;
      let bestDot = 0.92;
      for (const e of this.enemies) {
        const ex = e.mesh.position.x - this.player.mesh.position.x;
        const ez = e.mesh.position.z - this.player.mesh.position.z;
        const el = Math.hypot(ex, ez) || 1;
        const d = (ex / el) * ax + (ez / el) * az;
        if (d > bestDot) { bestDot = d; best = e; }
      }
      if (best) {
        const ex = best.mesh.position.x - this.player.mesh.position.x;
        const ez = best.mesh.position.z - this.player.mesh.position.z;
        const el = Math.hypot(ex, ez) || 1;
        ax = ax * 0.65 + (ex / el) * 0.35;
        az = az * 0.65 + (ez / el) * 0.35;
      }
    }
    const n = Math.hypot(ax, az) || 1;
    return { x: ax / n, z: az / n };
  }

  updatePlayer(dt: number, a: Actions) {
    const p = this.player;
    if (!p.alive) return;
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.iFrames = Math.max(0, p.iFrames - dt);
    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) this.finishReload();
    }
    if (a.aimActive) {
      const l = Math.hypot(a.aimX, a.aimZ);
      if (l > 0.15) p.yaw = Math.atan2(a.aimX, a.aimZ);
    } else if (Math.hypot(a.moveX, a.moveZ) > 0.2) {
      p.yaw = Math.atan2(a.moveX, a.moveZ);
    }

    let spd = p.weapon === "lmg" ? 5.4 : 6.6;
    if (p.dashT > 0) {
      p.dashT -= dt;
      spd = 16;
    } else if (this.input.pressed("dash") && p.dashCd <= 0) {
      p.dashT = 0.18;
      p.dashCd = 1.15 * p.dashMul;
      p.iFrames = 0.22;
      this.audio.play("dash", 0.5);
    }

    const mvx = a.moveX * spd * dt;
    const mvz = a.moveZ * spd * dt;
    this.playerCtrl.computeColliderMovement(p.collider, { x: mvx, y: -9 * dt, z: mvz });
    const mv = this.playerCtrl.computedMovement();
    const t = p.body.translation();
    p.body.setNextKinematicTranslation({ x: t.x + mv.x, y: Math.max(0.7, t.y + mv.y), z: t.z + mv.z });

    if (this.input.pressed("swap")) this.swapWeapon(this.input.swapDir);
    if (this.input.pressed("reload")) this.startReload();
    if (this.input.pressed("grenade")) this.throwNade();
    if (a.fire && p.reloadT <= 0) this.tryFire();
    if (p.mag <= 0 && p.reserve > 0 && p.reloadT <= 0) this.startReload();
  }

  swapWeapon(dir = 1) {
    const owned = this.progress.unlockedWeapons as WeaponId[];
    if (owned.length < 2) return;
    this.stashKit();
    const i = owned.indexOf(this.player.weapon);
    const next = owned[(i + dir + owned.length) % owned.length];
    const def = WEAPONS[next];
    const kit = this.kits[next] ?? { mag: def.mag, reserve: def.reserve };
    this.player.weapon = next;
    this.player.mag = kit.mag;
    this.player.reserve = kit.reserve;
    this.player.reloadT = 0;
    this.audio.play("click", 0.5);
  }

  startReload() {
    const p = this.player;
    const def = WEAPONS[p.weapon];
    if (p.reloadT > 0 || p.mag >= def.mag || p.reserve <= 0) return;
    p.reloadT = p.weapon === "lmg" ? 2.2 : 1.35;
    this.audio.play("reload", 0.7);
  }

  finishReload() {
    const p = this.player;
    const def = WEAPONS[p.weapon];
    const need = def.mag - p.mag;
    const take = Math.min(need, p.reserve);
    p.mag += take;
    p.reserve -= take;
  }

  tryFire() {
    const p = this.player;
    const def = WEAPONS[p.weapon];
    if (p.fireCd > 0) return;
    if (p.mag <= 0) {
      this.startReload();
      return;
    }
    p.mag--;
    p.fireCd = 60 / def.rpm;
    this.audio.play(def.sfx, 0.55, 0.95 + Math.random() * 0.1);
    this.muzzle.position.set(p.mesh.position.x + Math.sin(p.yaw) * 0.8, 1.1, p.mesh.position.z + Math.cos(p.yaw) * 0.8);
    this.muzzle.intensity = 8;
    if (this.settings.shake && !this.settings.reduceMotion) this.shake = Math.min(0.35, this.shake + def.recoil);
    this.input.rumble(40, 0.25);

    if (def.projectile) {
      this.spawnRocket(p.mesh.position.x, p.mesh.position.z, p.yaw, def.damage * p.dmgMul, def.splash, true, 0.95);
      return;
    }
    for (let i = 0; i < def.pellets; i++) {
      const spread = (Math.random() - 0.5) * def.spread * 2;
      const yaw = p.yaw + spread;
      const aim = this.playerAimPoint(p.mesh.position.x, p.mesh.position.z, yaw, def.range);
      this.hitscan(p.mesh.position.x, 1.08, p.mesh.position.z, aim.x, aim.y, aim.z, def.range, def.damage * p.dmgMul, true, p.collider);
    }
  }

  playerAimPoint(x: number, z: number, yaw: number, range: number) {
    const ax = Math.sin(yaw);
    const az = Math.cos(yaw);
    if (!this.settings.aimAssist) {
      // With aim assist off the shot keeps the player's own direction. Only its height follows the
      // nearest enemy that the line of fire crosses, so that a drone or a gunship can still be hit.
      let hit: Enemy | null = null;
      let along = range;
      for (const e of this.enemies) {
        const ex = e.mesh.position.x - x;
        const ez = e.mesh.position.z - z;
        const d = ex * ax + ez * az;
        if (d <= 0 || d > along) continue;
        if (Math.abs(ex * az - ez * ax) > ENEMIES[e.kind].radius + 0.3) continue;
        hit = e;
        along = d;
      }
      if (!hit) return { x: x + ax * range, y: 1.2, z: z + az * range };
      return { x: x + ax * along, y: ENEMIES[hit.kind].flying ? hit.body.translation().y : 1.08, z: z + az * along };
    }
    let best: Enemy | null = null;
    let bestDot = 0.86;
    for (const e of this.enemies) {
      const ex = e.mesh.position.x - x;
      const ez = e.mesh.position.z - z;
      const el = Math.hypot(ex, ez) || 1;
      if (el > range) continue;
      const d = (ex / el) * ax + (ez / el) * az;
      if (d > bestDot) {
        bestDot = d;
        best = e;
      }
    }
    if (best) {
      const t = best.body.translation();
      return { x: t.x, y: ENEMIES[best.kind].flying ? t.y : 1.08, z: t.z };
    }
    return { x: x + ax * range, y: 1.2, z: z + az * range };
  }

  enemyShot(x: number, y: number, z: number, range: number, dmg: number, exclude: RAPIER.Collider, spread: number) {
    const p = this.player.mesh.position;
    const dist = Math.hypot(p.x - x, p.z - z) || 1;
    const jx = (Math.random() - 0.5) * spread * dist;
    const jz = (Math.random() - 0.5) * spread * dist;
    this.hitscan(x, y, z, p.x + jx, 1.02, p.z + jz, range, dmg, false, exclude);
  }

  hitscan(x: number, y: number, z: number, tx: number, ty: number, tz: number, range: number, dmg: number, fromPlayer: boolean, exclude?: RAPIER.Collider) {
    const dx = tx - x, dy = ty - y, dz = tz - z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const dir = { x: dx / len, y: dy / len, z: dz / len };
    const ray = new this.rapier.Ray({ x, y, z }, dir);
    const hit = this.world.castRay(ray, range, true, undefined, undefined, exclude);
    const dist = hit ? hit.timeOfImpact : range;
    this.spawnTracer(x, y, z, x + dir.x * dist, y + dir.y * dist, z + dir.z * dist, fromPlayer ? 0xffe08a : 0xff6644);
    if (!hit) return;
    const tag = this.tags.get(hit.collider.handle);
    if (!tag) return;
    const hx = x + dir.x * hit.timeOfImpact;
    const hy = y + dir.y * hit.timeOfImpact;
    const hz = z + dir.z * hit.timeOfImpact;
    const yaw = Math.atan2(dir.x, dir.z);
    if (fromPlayer) {
      if (tag.kind === "enemy") this.hurtEnemy(tag.id, dmg, yaw);
      if (tag.kind === "barrel") this.hurtBarrel(tag.id, dmg);
    } else if (tag.kind === "player") {
      this.hurtPlayer(dmg);
    }
    this.burst(hx, hy, hz, fromPlayer ? 0xffcc66 : 0xff5533, 4);
  }

  spawnRocket(x: number, z: number, yaw: number, dmg: number, splash: number, fromPlayer: boolean, muzzle = 0.95) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(fromPlayer ? 0.2 : 0.26, 8, 8),
      new THREE.MeshStandardMaterial({
        color: fromPlayer ? 0xffcc66 : 0xff5533,
        emissive: fromPlayer ? 0xff7700 : 0xff2200,
        emissiveIntensity: 2.4,
      }),
    );
    this.scene.add(mesh);
    const spd = fromPlayer ? 32 : 22;
    const body = this.world.createRigidBody(
      this.rapier.RigidBodyDesc.dynamic()
        .setTranslation(x + Math.sin(yaw) * muzzle, 1.05, z + Math.cos(yaw) * muzzle)
        .setLinvel(Math.sin(yaw) * spd, 0, Math.cos(yaw) * spd)
        .setGravityScale(0)
        .lockRotations()
        .enabledTranslations(true, false, true),
    );
    const collider = this.world.createCollider(this.rapier.ColliderDesc.ball(0.12).setMass(0.4), body);
    const id = this.nextId++;
    this.tags.set(collider.handle, { kind: "rocket", id });
    this.shots.push({ mesh, body, collider, life: 2.4, damage: dmg, splash, fromPlayer });
  }

  throwNade() {
    const p = this.player;
    if (p.grenades <= 0) return;
    p.grenades--;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xc6d36a, emissive: 0x6a7a22, emissiveIntensity: 0.85 }),
    );
    this.scene.add(mesh);
    const body = this.world.createRigidBody(
      this.rapier.RigidBodyDesc.dynamic()
        .setTranslation(p.mesh.position.x, 1.2, p.mesh.position.z)
        .setLinvel(Math.sin(p.yaw) * 12, 6.5, Math.cos(p.yaw) * 12),
    );
    const collider = this.world.createCollider(this.rapier.ColliderDesc.ball(0.12).setMass(0.5).setRestitution(0.35), body);
    const id = this.nextId++;
    this.tags.set(collider.handle, { kind: "nade", id });
    this.shots.push({ mesh, body, collider, life: 1.35, damage: 70, splash: 4.8, fromPlayer: true });
    this.audio.play("click", 0.4);
  }

  updateEnemies(dt: number) {
    const p = this.player;
    const dmgMul = this.settings.difficulty === "veteran" ? 1.25 : this.settings.difficulty === "recruit" ? 0.7 : 1;
    for (const e of this.enemies) {
      const def = ENEMIES[e.kind];
      const t = e.body.translation();
      const dx = p.mesh.position.x - t.x;
      const dz = p.mesh.position.z - t.z;
      const dist = Math.hypot(dx, dz) || 1;
      const wantYaw = Math.atan2(dx, dz);
      e.yaw = e.kind === "shield" ? turnToward(e.yaw, wantYaw, 0.68 * dt) : wantYaw;
      e.cd -= dt;
      let mx = 0, mz = 0;
      if (e.kind === "sniper") {
        const los = this.hasLos(t.x, t.z, p.mesh.position.x, p.mesh.position.z, e.collider);
        if (!los) {
          mx = dx / dist - dz / dist * 0.55;
          mz = dz / dist + dx / dist * 0.55;
        } else if (dist < 10) { mx = -dx / dist; mz = -dz / dist; }
        else if (dist > 22) { mx = dx / dist; mz = dz / dist; }
        if (dist < def.range && e.cd <= 0 && los) {
          e.telegraph += dt;
          this.aimSniperLaser(e, true);
          if (e.telegraph > 0.95) {
            this.enemyShot(t.x, 1.02, t.z, def.range, def.damage * dmgMul, e.collider, 0.03);
            e.cd = def.cooldown;
            e.telegraph = 0;
            this.aimSniperLaser(e, false);
            this.audio.play("dmr", 0.35);
          }
        } else {
          e.telegraph = 0;
          this.aimSniperLaser(e, false);
        }
      } else if (e.kind === "rusher" || e.kind === "shield") {
        mx = dx / dist; mz = dz / dist;
        if (dist < def.range && e.cd <= 0) {
          this.hurtPlayer(def.damage * dmgMul);
          e.cd = def.cooldown;
        }
      } else if (def.flying) {
        const orbit = e.kind === "heli" ? 10 : 7;
        mx = dx / dist * (dist > orbit ? 1 : -0.2) + Math.cos(this.timeAlive + e.id) * 0.6;
        mz = dz / dist * (dist > orbit ? 1 : -0.2) + Math.sin(this.timeAlive + e.id) * 0.6;
        const los = dist < def.range && this.hasLos(t.x, t.z, p.mesh.position.x, p.mesh.position.z, e.collider, t.y);
        if (los && e.cd <= 0) {
          e.telegraph += dt;
          this.aimSniperLaser(e, true);
          const windup = e.kind === "heli" ? 0.42 : 0.26;
          if (e.telegraph > windup) {
            this.enemyShot(t.x, t.y, t.z, def.range, def.damage * dmgMul, e.collider, e.kind === "heli" ? 0.08 : 0.12);
            e.cd = def.cooldown;
            e.telegraph = 0;
            this.aimSniperLaser(e, false);
            this.audio.play(e.kind === "heli" ? "lmg" : "rifle", 0.25);
          }
        } else {
          e.telegraph = 0;
          this.aimSniperLaser(e, false);
        }
      } else {
        const los = this.hasLos(t.x, t.z, p.mesh.position.x, p.mesh.position.z, e.collider);
        if (!los) {
          mx = dx / dist - dz / dist * 0.5;
          mz = dz / dist + dx / dist * 0.5;
        } else if (dist > def.range * 0.7) { mx = dx / dist; mz = dz / dist; }
        else if (dist < 5) { mx = -dx / dist; mz = -dz / dist; }
        if (dist < def.range && e.cd <= 0 && los) {
          if (e.kind !== "tank") {
            this.enemyShot(t.x, 1.02, t.z, def.range, def.damage * dmgMul, e.collider, e.kind === "technical" || e.kind === "heavy" ? 0.1 : 0.08);
          }
          if (e.kind === "tank") this.spawnRocket(t.x, t.z, e.yaw, def.damage * dmgMul, 3.5, false, def.radius + 0.55);
          e.cd = def.cooldown;
          this.audio.play(e.kind === "tank" ? "rocket" : "rifle", 0.28);
        }
      }
      const wish = Math.hypot(mx, mz);
      const spd = e.speed * dt;
      const yWant = def.flying ? (e.kind === "heli" ? 3.2 : 1.8) : 0.7;
      if (def.flying) {
        e.body.setNextKinematicTranslation({ x: t.x + mx * spd, y: yWant + Math.sin(this.timeAlive * 2 + e.id) * 0.15, z: t.z + mz * spd });
      } else {
        if (wish > 0.12) {
          const steered = this.steerEnemy(e, mx, mz, spd, dt);
          mx = steered.x;
          mz = steered.z;
        }
        this.enemyCtrl.computeColliderMovement(e.collider, { x: mx * spd, y: -8 * dt, z: mz * spd });
        const mv = this.enemyCtrl.computedMovement();
        e.body.setNextKinematicTranslation({ x: t.x + mv.x, y: Math.max(0.7, t.y + mv.y), z: t.z + mv.z });
      }
    }
  }

  steerEnemy(e: Enemy, mx: number, mz: number, spd: number, dt: number) {
    const len = Math.hypot(mx, mz) || 1;
    const bx = mx / len, bz = mz / len;
    const moved = (x: number, z: number) => {
      this.enemyCtrl.computeColliderMovement(e.collider, { x: x * spd, y: -8 * dt, z: z * spd });
      const mv = this.enemyCtrl.computedMovement();
      return Math.hypot(mv.x, mv.z);
    };
    if (moved(bx, bz) > spd * 0.32) {
      e.stuckT = Math.max(0, e.stuckT - dt);
      return { x: bx, z: bz };
    }
    e.stuckT += dt;
    const side = e.stuckT > 0.9 ? -1 : 1;
    for (const ang of [0.7 * side, -0.7 * side, 1.35 * side, -1.35 * side, 2.1 * side, -2.1 * side, Math.PI]) {
      const c = Math.cos(ang), s = Math.sin(ang);
      const rx = bx * c - bz * s, rz = bx * s + bz * c;
      if (moved(rx, rz) > spd * 0.28) return { x: rx, z: rz };
    }
    return { x: bx, z: bz };
  }

  hasLos(x1: number, z1: number, x2: number, z2: number, exclude?: RAPIER.Collider, y = 1.02) {
    const dx = x2 - x1, dz = z2 - z1;
    const dist = Math.hypot(dx, dz) || 1;
    const ray = new this.rapier.Ray({ x: x1, y, z: z1 }, { x: dx / dist, y: 0, z: dz / dist });
    const hit = this.world.castRay(ray, dist, true, undefined, undefined, exclude);
    if (!hit) return true;
    const tag = this.tags.get(hit.collider.handle);
    return tag?.kind === "player";
  }

  updateShots(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.life -= dt;
      const t = s.body.translation();
      s.mesh.position.set(t.x, t.y, t.z);
      let boom = s.life <= 0;
      if (!boom) {
        const tag = this.tags.get(s.collider.handle);
        if (tag?.kind === "nade" && t.y < 0.2) boom = true;
        const vel = s.body.linvel();
        const spd = Math.hypot(vel.x, vel.z);
        if (spd > 0.4) {
          const ray = new this.rapier.Ray({ x: t.x, y: t.y, z: t.z }, { x: vel.x / spd, y: 0, z: vel.z / spd });
          const hit = this.world.castRay(ray, Math.max(0.72, spd * dt + 0.36), true, undefined, undefined, s.collider);
          if (hit) {
            const hitTag = this.tags.get(hit.collider.handle);
            if (!hitTag || hitTag.kind === "world" || hitTag.kind === "barrel") boom = true;
          }
        }
        for (const e of this.enemies) {
          const hitR = Math.max(0.9, ENEMIES[e.kind].radius + 0.55);
          if (s.fromPlayer && Math.hypot(e.mesh.position.x - t.x, e.mesh.position.z - t.z) < hitR) boom = true;
        }
        if (!s.fromPlayer && Math.hypot(this.player.mesh.position.x - t.x, this.player.mesh.position.z - t.z) < 1.05) boom = true;
      }
      if (boom) {
        this.explode(t.x, t.z, s.splash, s.damage, s.fromPlayer);
        this.world.removeRigidBody(s.body);
        this.scene.remove(s.mesh);
        this.shots.splice(i, 1);
      }
    }
  }

  explode(x: number, z: number, radius: number, dmg: number, fromPlayer: boolean) {
    this.audio.play("explode", 0.8);
    this.burst(x, 0.6, z, 0xff7722, 18);
    if (this.settings.shake && !this.settings.reduceMotion) this.shake = Math.min(0.6, this.shake + 0.35);
    this.input.rumble(140, 0.7);
    if (fromPlayer) {
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.mesh.position.x - x, e.mesh.position.z - z);
        if (d < radius) this.hurtEnemy(e.id, dmg * (1 - d / radius), 0, false);
      }
    }
    const pd = Math.hypot(this.player.mesh.position.x - x, this.player.mesh.position.z - z);
    if (pd < radius) this.hurtPlayer(dmg * (fromPlayer ? 0.12 : 0.5) * (1 - pd / radius));
    for (const b of [...this.barrels]) {
      const d = Math.hypot(b.mesh.position.x - x, b.mesh.position.z - z);
      if (d < radius + 0.4) this.hurtBarrel(b.id, 99);
    }
  }

  hurtEnemy(id: number, dmg: number, yaw: number, checkShield = true) {
    const e = this.enemies.find((x) => x.id === id);
    if (!e) return;
    if (checkShield && e.kind === "shield") {
      const face = Math.atan2(this.player.mesh.position.x - e.mesh.position.x, this.player.mesh.position.z - e.mesh.position.z);
      let diff = Math.abs(face - e.yaw);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.0) {
        dmg *= 0.2;
        if (this.toastT <= 0) this.toast("FLANK THE SHIELD");
      }
    }
    if (e.kind === "tank") dmg *= this.player.weapon === "rpg" ? 1 : 0.55;
    e.hp -= dmg;
    this.hitmark = 1;
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e: Enemy) {
    this.kills++;
    this.combo++;
    this.comboT = 2.4;
    const def = ENEMIES[e.kind];
    this.score += Math.round(def.score * (1 + this.combo * 0.05));
    this.burst(e.mesh.position.x, 0.8, e.mesh.position.z, 0xaa3333, 12);
    if (e.kind === "tank" || e.kind === "heli" || e.kind === "heavy" || e.kind === "technical") {
      this.spawnPickup(e.mesh.position.x + 0.6, e.mesh.position.z, "ammo");
      this.spawnPickup(e.mesh.position.x - 0.6, e.mesh.position.z, Math.random() < 0.5 ? "med" : "ammo");
    } else if (Math.random() < 0.5) {
      this.spawnPickup(e.mesh.position.x, e.mesh.position.z, Math.random() < 0.5 ? "med" : "ammo");
    }
    this.world.removeRigidBody(e.body);
    this.scene.remove(e.mesh);
    if (e.mark) this.scene.remove(e.mark);
    if (e.beam) this.scene.remove(e.beam);
    if (e.laser) this.scene.remove(e.laser);
    this.enemies = this.enemies.filter((x) => x.id !== e.id);
    this.audio.play("hurt", 0.25, 0.7);
  }

  hurtBarrel(id: number, dmg: number) {
    const b = this.barrels.find((x) => x.id === id);
    if (!b) return;
    b.hp -= dmg;
    if (b.hp <= 0) {
      const x = b.mesh.position.x, z = b.mesh.position.z;
      this.world.removeRigidBody(b.body);
      this.scene.remove(b.mesh);
      this.barrels = this.barrels.filter((x) => x.id !== id);
      this.explode(x, z, 4.2, 55, true);
    }
  }

  hurtPlayer(dmg: number) {
    const p = this.player;
    if (!p.alive || p.iFrames > 0) return;
    let left = dmg;
    if (p.armor > 0) {
      const a = Math.min(p.armor, left * 0.65);
      p.armor -= a;
      left -= a;
    }
    p.hp -= left;
    p.iFrames = 0.24;
    this.hurtFlash = 1;
    this.audio.play("hurt", 0.6);
    this.input.rumble(90, 0.55);
    if (this.settings.shake && !this.settings.reduceMotion) this.shake = Math.min(0.5, this.shake + 0.2);
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
    }
  }

  spawnPickup(x: number, z: number, kind: "med" | "ammo") {
    const mesh = this.assets.clone(kind === "med" ? "medkit" : "ammobox");
    mesh.scale.setScalar(1.55);
    this.scene.add(mesh);
    const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 0.3, z));
    const collider = this.world.createCollider(this.rapier.ColliderDesc.ball(0.55).setSensor(true), body);
    const id = this.nextId++;
    this.tags.set(collider.handle, { kind: "pickup", id });
    this.pickups.push({ id, kind, mesh, body, collider });
    while (this.pickups.length > 14) {
      const old = this.pickups.shift()!;
      this.world.removeRigidBody(old.body);
      this.scene.remove(old.mesh);
    }
  }

  updatePickups() {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const u = this.pickups[i];
      u.mesh.rotation.y += 0.03;
      const dx = p.mesh.position.x - u.mesh.position.x;
      const dz = p.mesh.position.z - u.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.2 && dist > 0.05) {
        const pull = Math.min(dist, 0.18);
        const nx = u.mesh.position.x + (dx / dist) * pull;
        const nz = u.mesh.position.z + (dz / dist) * pull;
        u.body.setNextKinematicTranslation({ x: nx, y: 0.3, z: nz });
        u.mesh.position.x = nx;
        u.mesh.position.z = nz;
      }
      if (Math.hypot(u.mesh.position.x - p.mesh.position.x, u.mesh.position.z - p.mesh.position.z) < 2.4) {
        if (u.kind === "med") p.hp = Math.min(p.maxHp, p.hp + 35);
        else {
          this.stashKit();
          for (const id of Object.keys(this.kits) as WeaponId[]) {
            const kit = this.kits[id];
            const w = WEAPONS[id];
            if (kit && w) kit.reserve += w.projectile ? 4 : Math.floor(w.mag * 1.5);
          }
          const kit = this.kits[p.weapon];
          if (kit) p.reserve = kit.reserve;
          p.grenades = Math.min(6, p.grenades + 1);
        }
        this.audio.play("pickup", 0.6);
        this.world.removeRigidBody(u.body);
        this.scene.remove(u.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  updateBarrels() {
    for (const b of this.barrels) {
      const t = b.body.translation();
      const r = b.body.rotation();
      b.mesh.position.set(t.x, t.y - 0.5, t.z);
      b.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  sparkGeo = new THREE.SphereGeometry(0.06, 5, 5);
  sparkPool: THREE.Mesh[] = [];
  tracerPool: THREE.Line[] = [];

  spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: number) {
    if (this.particles.length > 140) return;
    let line = this.tracerPool.pop();
    if (!line) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
      line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
    }
    const pos = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    pos.setXYZ(0, x1, y1, z1);
    pos.setXYZ(1, x2, y2, z2);
    pos.needsUpdate = true;
    (line.material as THREE.LineBasicMaterial).color.set(color);
    this.scene.add(line);
    this.particles.push({ mesh: line as unknown as THREE.Mesh, vel: new THREE.Vector3(), life: 0.06, max: 0.06 });
  }

  burst(x: number, y: number, z: number, color: number, n: number) {
    const count = this.settings.gfx === "low" ? Math.ceil(n * 0.4) : n;
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) break;
      let mesh = this.sparkPool.pop();
      if (!mesh) mesh = new THREE.Mesh(this.sparkGeo, new THREE.MeshBasicMaterial({ color }));
      (mesh.material as THREE.MeshBasicMaterial).color.set(color);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(1);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6),
        life: 0.35 + Math.random() * 0.25,
        max: 0.5,
      });
    }
  }

  updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const k = Math.max(0, p.life / p.max);
      p.mesh.scale.setScalar(k);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if ((p.mesh as unknown as THREE.Line).isLine) this.tracerPool.push(p.mesh as unknown as THREE.Line);
        else this.sparkPool.push(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  syncMeshes() {
    const p = this.player;
    const t = p.body.translation();
    p.mesh.position.set(t.x, 0, t.z);
    p.mesh.rotation.y = p.yaw;
    const bob = this.settings.reduceMotion ? 0 : Math.abs(Math.sin(this.timeAlive * 10)) * (Math.hypot(this.input.actions.moveX, this.input.actions.moveZ) > 0.1 ? 0.05 : 0);
    p.mesh.position.y = bob;
    for (const e of this.enemies) {
      const et = e.body.translation();
      const fly = ENEMIES[e.kind].flying;
      e.mesh.position.set(et.x, fly ? et.y - 0.3 : 0, et.z);
      e.mesh.rotation.y = e.yaw;
      if (e.mark) e.mark.position.set(et.x, 0.06, et.z);
      if (e.beam) {
        const top = Math.max(0.5, et.y);
        e.beam.position.set(et.x, top * 0.5, et.z);
        e.beam.scale.set(1, top, 1);
      }
    }
    for (const u of this.pickups) {
      const ut = u.body.translation();
      u.mesh.position.set(ut.x, 0.1 + Math.sin(this.timeAlive * 3) * 0.08, ut.z);
    }
  }

  updateCamera(dt: number) {
    if (!this.player) return;
    const p = this.player.mesh.position;
    const aspect = this.camera.aspect;
    const rim = Math.min(1, Math.hypot(p.x, p.z) / PLAY);
    const back = (aspect > 2 ? 8.2 : 8.6) + rim * 2.05;
    const height = (aspect < 0.8 ? 10.2 : 8.8) + rim * 1.85;
    const fov = (aspect > 2.1 ? 46 : aspect < 0.8 ? 58 : 50) + rim * 11;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const lead = this.settings.reduceMotion ? 0.7 : 1.35;
    const lookX = p.x + Math.sin(this.player.yaw) * lead;
    const lookZ = p.z + Math.cos(this.player.yaw) * lead;
    const tx = p.x;
    const tz = p.z + back * 0.72;
    if (this.camera.position.y < 2) {
      this.camera.position.set(tx, height, tz);
    } else {
      this.camera.position.x += (tx - this.camera.position.x) * Math.min(1, dt * 6);
      this.camera.position.y += (height - this.camera.position.y) * Math.min(1, dt * 6);
      this.camera.position.z += (tz - this.camera.position.z) * Math.min(1, dt * 6);
    }
    if (this.shake > 0 && !this.settings.reduceMotion) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.z += (Math.random() - 0.5) * this.shake;
    }
    this.camera.lookAt(lookX, 0.8, lookZ);
  }

  updateOcclusion() {
    if (!this.player || !this.occluders.length) return;
    const p = this.player.mesh.position;
    const c = this.camera.position;
    const vx = p.x - c.x, vz = p.z - c.z;
    const vv = vx * vx + vz * vz || 1;
    for (const mesh of this.occluders) {
      const wx = mesh.position.x - c.x, wz = mesh.position.z - c.z;
      const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / vv));
      const dx = c.x + vx * t - mesh.position.x;
      const dz = c.z + vz * t - mesh.position.z;
      const near = mesh.userData.occludeNear && Math.hypot(mesh.position.x - p.x, mesh.position.z - p.z) < 4.8;
      const reach = mesh.userData.occludeReach ?? (mesh.userData.occludeNear ? 3.6 : 2.05);
      const fade = near || (t > 0.12 && t < 0.98 && Math.hypot(dx, dz) < reach);
      mesh.traverse((o: THREE.Object3D) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.opacity = fade ? 0.28 : 1;
        mat.depthWrite = !fade;
      });
    }
  }

  render() {
    if (this.gfxBloom && this.pipeline) this.pipeline.render();
    else this.renderer.render(this.scene, this.camera);
  }

  drawHud() {
    const p = this.player;
    if (!p) return;
    (document.getElementById("hp-bar") as HTMLElement).style.width = `${(p.hp / p.maxHp) * 100}%`;
    (document.getElementById("ar-bar") as HTMLElement).style.width = `${(p.armor / p.maxArmor) * 100}%`;
    const def = WEAPONS[p.weapon];
    document.getElementById("wpn-name")!.textContent = def.name;
    document.getElementById("ammo")!.textContent = `${p.mag} / ${p.reserve}`;
    document.getElementById("nades")!.textContent = `FRAG x${p.grenades}`;
    document.getElementById("score")!.textContent = String(this.score);
    document.getElementById("combo")!.textContent = this.combo > 1 ? `COMBO x${this.combo}` : "";
    document.getElementById("dash-label")!.textContent = p.dashCd <= 0 ? "DASH READY" : "DASH";
    document.getElementById("reload-label")!.textContent = p.reloadT > 0 ? "RELOADING" : "";
    const m = this.mode === "campaign" ? MISSIONS[this.missionId - 1] : null;
    document.getElementById("objective")!.textContent = m
      ? (m.objective === "survive" ? `HOLD ${Math.ceil(this.surviveLeft)}s` : m.objective === "boss" ? (this.enemies.some((e) => e.kind === "heli") || this.wave >= 3 ? "DESTROY THE GUNSHIP" : "CLEAR THE YARD") : "CLEAR HOSTILES")
      : "SURVIVE";
    const left = `${this.enemies.length + this.spawnQueue.length} LEFT`;
    const hold = this.mode === "campaign" && MISSIONS[this.missionId - 1]?.objective === "survive";
    const waveText = hold ? left : `WAVE ${this.wave}  ·  ${left}`;
    document.getElementById("wave-label")!.textContent = document.body.classList.contains("mobile")
      ? `${waveText}  ·  ${p.mag}/${p.reserve}`
      : waveText;
    const boss = this.enemies.find((e) => e.kind === "heli") ?? this.enemies.find((e) => e.kind === "tank");
    const bossbar = document.getElementById("bossbar")!;
    if (boss) {
      bossbar.classList.remove("hidden");
      document.getElementById("boss-name")!.textContent = boss.kind === "heli" ? "GUNSHIP" : "ARMOR";
      (document.getElementById("boss-hp") as HTMLElement).style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else bossbar.classList.add("hidden");
    document.getElementById("hitmarker")!.style.opacity = String(this.hitmark);
    (document.getElementById("damage-vignette") as HTMLElement).style.boxShadow = `inset 0 0 90px rgba(160,20,10,${this.hurtFlash * 0.7})`;
    document.getElementById("toast")!.style.opacity = this.toastT > 0 ? "1" : "0";
    const ch = document.getElementById("crosshair")!;
    if (this.input.actions.usingGamepad || this.input.actions.usingTouch) {
      ch.style.left = `${50 + Math.sin(p.yaw) * 8}%`;
      ch.style.top = `${50 + Math.cos(p.yaw) * 6}%`;
    } else {
      ch.style.left = `${this.input.mouseX}px`;
      ch.style.top = `${this.input.mouseY}px`;
    }
  }

  miniPool(kind: string, count: number) {
    const root = document.getElementById("minimap")!;
    const nodes = [...root.querySelectorAll(`:scope > i.${kind}`)] as HTMLElement[];
    while (nodes.length < count) {
      const el = document.createElement("i");
      el.className = kind;
      root.appendChild(el);
      nodes.push(el);
    }
    while (nodes.length > count) nodes.pop()!.remove();
    return [...root.querySelectorAll(`:scope > i.${kind}`)] as HTMLElement[];
  }

  drawMinimap() {
    const map = (x: number, z: number) => [((x + ARENA) / (ARENA * 2)) * 100, ((z + ARENA) / (ARENA * 2)) * 100] as const;
    const covers = this.miniPool("cover", this.mapMarks.length);
    this.mapMarks.forEach((m, i) => {
      const [x, y] = map(m.x, m.z);
      const el = covers[i];
      const w = Math.max(2.2, (m.hx * 2) / (ARENA * 2) * 100);
      const h = Math.max(2.2, (m.hz * 2) / (ARENA * 2) * 100);
      el.style.left = `${x}%`;
      el.style.top = `${y}%`;
      el.style.width = `${w}%`;
      el.style.height = `${h}%`;
      el.style.margin = `${-h / 2}% 0 0 ${-w / 2}%`;
      el.style.transform = `rotate(${m.yaw}rad)`;
    });
    const barrels = this.miniPool("barrel", this.barrels.length);
    this.barrels.forEach((b, i) => {
      const [x, y] = map(b.mesh.position.x, b.mesh.position.z);
      barrels[i].style.left = `${x}%`;
      barrels[i].style.top = `${y}%`;
    });
    const pickups = this.miniPool("pickup", this.pickups.length);
    this.pickups.forEach((u, i) => {
      const [x, y] = map(u.mesh.position.x, u.mesh.position.z);
      pickups[i].style.left = `${x}%`;
      pickups[i].style.top = `${y}%`;
    });
    const foes = this.miniPool("foe", this.enemies.length);
    this.enemies.forEach((e, i) => {
      const [x, y] = map(e.mesh.position.x, e.mesh.position.z);
      const big = e.kind === "tank" || e.kind === "heli" || e.kind === "technical";
      foes[i].className = big ? "foe big" : "foe";
      foes[i].style.left = `${x}%`;
      foes[i].style.top = `${y}%`;
    });
    const you = this.miniPool("you", this.player ? 1 : 0);
    const aim = this.miniPool("aim", this.player ? 1 : 0);
    if (this.player) {
      const [x, y] = map(this.player.mesh.position.x, this.player.mesh.position.z);
      you[0].style.left = `${x}%`;
      you[0].style.top = `${y}%`;
      aim[0].style.left = `${x}%`;
      aim[0].style.top = `${y}%`;
      aim[0].style.transform = `translate(-50%, -100%) rotate(${Math.PI + this.player.yaw}rad)`;
    }
  }

  clearCombatFx() {
    for (const e of this.enemies) {
      if (e.laser) e.laser.visible = false;
    }
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      if ((p.mesh as unknown as THREE.Line).isLine) this.tracerPool.push(p.mesh as unknown as THREE.Line);
      else this.sparkPool.push(p.mesh);
    }
    this.particles = [];
  }

  finish(victory: boolean) {
    if (!this.inMission) return;
    this.inMission = false;
    this.clearCombatFx();
    this.showHud(false);
    document.getElementById("bossbar")?.classList.add("hidden");
    this.audio.playMusic("menu");
    if (victory) {
      this.progress.bestScore = Math.max(this.progress.bestScore, this.score);
      if (this.mode === "campaign") {
        if (!this.progress.missionsCleared.includes(this.missionId)) this.progress.missionsCleared.push(this.missionId);
        this.progress.unlockedMission = Math.max(this.progress.unlockedMission, Math.min(5, this.missionId + 1));
        const unlocks: Record<number, WeaponId> = { 1: "shotgun", 2: "lmg", 3: "dmr", 4: "rpg" };
        const u = unlocks[this.missionId];
        if (u && !this.progress.unlockedWeapons.includes(u)) this.progress.unlockedWeapons.push(u);
        if (this.missionId >= 5) {
          this.progress.campaignComplete = true;
          saveProgress(this.progress);
          this.onCampaignComplete?.();
          return;
        }
      } else {
        this.progress.bestSurvival = Math.max(this.progress.bestSurvival, this.wave);
      }
      saveProgress(this.progress);
    } else if (this.mode === "survival") {
      this.progress.bestSurvival = Math.max(this.progress.bestSurvival, this.wave);
      this.progress.bestScore = Math.max(this.progress.bestScore, this.score);
      saveProgress(this.progress);
    }
    this.onMissionEnd?.(victory);
  }

  continueSurvival() {
    this.upgradeWait = false;
    this.inMission = true;
    this.showHud(true);
    this.nextWave();
    this.audio.playMusic("music");
  }

  applyUpgrade(id: string) {
    const p = this.player;
    if (id === "hp") { p.maxHp += 25; p.hp += 25; }
    if (id === "armor") { p.maxArmor += 30; p.armor += 30; }
    if (id === "ammo") {
      this.stashKit();
      for (const idW of Object.keys(this.kits) as WeaponId[]) {
        const kit = this.kits[idW];
        if (kit) kit.reserve = Math.floor(kit.reserve * 1.4 + 20);
      }
      const kit = this.kits[p.weapon];
      if (kit) p.reserve = kit.reserve;
    }
    if (id === "nade") p.grenades += 2;
    if (id === "dash") p.dashMul *= 0.75;
    if (id === "dmg") p.dmgMul *= 1.15;
    this.continueSurvival();
  }

  pickUpgrades() {
    const pool = [...UPGRADES];
    const out = [];
    while (out.length < 3 && pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  observation() {
    const p = this.player;
    return {
      t: this.timeAlive,
      mode: this.mode,
      paused: this.paused,
      complete: this.progress.campaignComplete,
      victory: this.progress.campaignComplete,
      player: p ? {
        x: p.mesh.position.x, z: p.mesh.position.z, yaw: p.yaw, hp: p.hp, armor: p.armor,
        ammo: p.mag, reserve: p.reserve, grenades: p.grenades, dash: p.dashCd <= 0,
        weapon: p.weapon, alive: p.alive,
      } : null,
      enemies: this.enemies.map((e) => ({ id: e.id, type: e.kind, x: e.mesh.position.x, z: e.mesh.position.z, hp: e.hp, yaw: e.yaw })),
      pickups: this.pickups.map((u) => ({ kind: u.kind, x: u.mesh.position.x, z: u.mesh.position.z })),
      objective: document.getElementById("objective")?.textContent ?? "",
      score: this.score,
      wave: this.wave,
      mission: this.missionId,
    };
  }
}

function turnToward(cur: number, target: number, maxStep: number) {
  let d = target - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  if (Math.abs(d) <= maxStep) return target;
  return cur + Math.sign(d) * maxStep;
}

function mulberry(a: number) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
