import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { ComputedShipStats, EnemyArchetype, GameSettings, GraphicsQuality, PippinHatId } from '../types';
import {
  buildEnemyMesh,
  buildPippinMesh,
  buildPlayerShipMesh,
  type EnemyMeshBundle,
  type PlayerShipVisual,
} from './shipMesh';
import { getProceduralTextures } from './textures';

export interface RenderLightRequest {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

export interface ParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  spin: number;
}

const MAX_PARTICLES = 2400;
const MAX_PROJECTILE_INSTANCES = 650;
const MAX_STAR_DUST = 480;

const SKY_THEMES: Record<string, { c1: number; c2: number; star: number; ring: number; ambient: number }> = {
  ice_ring: { c1: 0x061020, c2: 0x163954, star: 0xffb36b, ring: 0x7fd4ff, ambient: 0x7cb8e8 },
  toll_relay: { c1: 0x090c1c, c2: 0x261d4a, star: 0xff8c42, ring: 0x5be8ff, ambient: 0x8ea0dc },
  crucible: { c1: 0x180708, c2: 0x4f1712, star: 0xff5a1f, ring: 0xff9f45, ambient: 0xe88b68 },
  halo_spire: { c1: 0x070a1a, c2: 0x1d1448, star: 0x4de8ff, ring: 0xa76bff, ambient: 0x8d95e8 },
  vesper_core: { c1: 0x1f0b05, c2: 0x6b280c, star: 0xfff0b5, ring: 0xffaa33, ambient: 0xffb878 },
  abyssal: { c1: 0x060412, c2: 0x230d45, star: 0x52ffd8, ring: 0xc25bff, ambient: 0x9980e8 },
};

const ShockwavePostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uProgress: { value: 1.0 },
    uStrength: { value: 0.0 },
    uChromatic: { value: 0.0012 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uCenter;
    uniform float uProgress;
    uniform float uStrength;
    uniform float uChromatic;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      float ca = uChromatic;
      if (uStrength > 0.0005 && uProgress < 1.0) {
        vec2 d = uv - uCenter;
        float dist = length(d);
        float radius = uProgress * 0.92;
        float width = 0.11;
        float band = 1.0 - smoothstep(0.0, width, abs(dist - radius));
        float wave = sin((dist - radius) * 38.0) * band * uStrength * (1.0 - uProgress);
        if (dist > 0.0001) {
          uv += (d / dist) * wave;
          ca += band * 0.007 * (1.0 - uProgress);
        }
      }
      vec2 dir = (uv - vec2(0.5)) * ca;
      float r = texture2D(tDiffuse, uv + dir).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - dir).b;
      vec3 col = vec3(r, g, b);

      // Subtle cinematic vignette
      vec2 vigUv = vUv * (1.0 - vUv.yx);
      float vig = pow(clamp(vigUv.x * vigUv.y * 16.0, 0.0, 1.0), 0.18);
      gl_FragColor = vec4(col * mix(0.76, 1.0, vig), 1.0);
    }
  `,
};

export class GameRenderer {
  public canvas: HTMLCanvasElement;
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private shockwavePass: ShaderPass | null = null;
  private renderTarget: THREE.WebGLRenderTarget | null = null;

  private quality: GraphicsQuality = 'high';
  private viewMode: 'space' | 'hangar' = 'space';

  // Groups
  private spaceGroup = new THREE.Group();
  private hangarGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private hazardGroup = new THREE.Group();
  private beamGroup = new THREE.Group();

  // Backdrop Shader
  private backdropMat!: THREE.ShaderMaterial;
  private backdropMesh!: THREE.Mesh;

  // Dynamic Light Pool
  private pointLights: THREE.PointLight[] = [];
  private activeLightLimit = 8;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;

  // Hangar visuals
  private hangarShipVisual: PlayerShipVisual | null = null;
  private hangarPippin: THREE.Group | null = null;
  private hangarRot = 0;

  // Combat dynamic visual pools
  private playerVisuals = new Map<string, PlayerShipVisual>();
  private enemyVisuals = new Map<number, EnemyMeshBundle>();
  private pippinCombatMesh: THREE.Group | null = null;
  private obstacleMeshes: THREE.Mesh[] = [];
  private pylonMeshes = new Map<number, THREE.Group>();
  private pickupMeshes = new Map<number, THREE.Mesh>();

  // GPU Instanced particles & projectiles & star dust
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleState[] = [];
  private particleCursor = 0;
  private activeParticleLimit = 2000;

  private projectileMesh!: THREE.InstancedMesh;
  private dustMesh!: THREE.InstancedMesh;
  private dustOffsets: Array<{ x: number; y: number; z: number; s: number; speed: number }> = [];

  // Reusable math objects (zero per-frame GC!)
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private rayHit = new THREE.Vector3();

  // Camera & Shockwave
  public camTargetX = 0;
  public camTargetZ = 0;
  private shakeMag = 0;
  private shockProgress = 1.0;
  private shockStrength = 0.0;
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement, settings: GameSettings) {
    this.canvas = canvas;
    this.quality = settings.graphics;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality === 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070e);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 420);
    this.camera.position.set(0, 44, 15);
    this.camera.lookAt(0, 0, 0);

    this.setupLights();
    this.setupSpaceBackdrop();
    this.setupInstancedSystems();
    this.setupHangarScene();

    this.scene.add(this.spaceGroup);
    this.spaceGroup.add(this.hazardGroup, this.entityGroup, this.beamGroup);
    this.scene.add(this.hangarGroup);
    this.hangarGroup.visible = false;

    this.applyGraphicsQuality(settings.graphics);
    window.addEventListener('resize', () => this.resize());
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0x88b4e8, 0x1b1526, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffcf99, 2.3);
    this.keyLight.position.set(34, 48, -22);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x4bc8ff, 1.15);
    this.rimLight.position.set(-36, 20, 32);
    this.scene.add(this.rimLight);

    for (let i = 0; i < 12; i++) {
      const pl = new THREE.PointLight(0xffaa44, 0, 18, 1.8);
      pl.visible = false;
      this.scene.add(pl);
      this.pointLights.push(pl);
    }
  }

  private setupSpaceBackdrop(): void {
    this.backdropMat = new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCamOffset: { value: new THREE.Vector2(0, 0) },
        uColor1: { value: new THREE.Color(0x061020) },
        uColor2: { value: new THREE.Color(0x163954) },
        uStarColor: { value: new THREE.Color(0xffb36b) },
        uRingColor: { value: new THREE.Color(0x7fd4ff) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uCamOffset;
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform vec3 uStarColor;
        uniform vec3 uRingColor;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.03;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          vec2 par = p + uCamOffset * 0.0022;

          // Rich drifting FBM nebula clouds
          float n1 = fbm(par * 2.2 + vec2(uTime * 0.014, -uTime * 0.009));
          float n2 = fbm(par * 4.1 - vec2(uTime * 0.011, uTime * 0.015));
          vec3 col = mix(uColor1, uColor2, smoothstep(0.22, 0.85, n1 * 0.72 + n2 * 0.42));

          // Dying amber star VESPER-9 off in the deep orbital distance!
          vec2 starPos = vec2(0.46, 0.28) - uCamOffset * 0.0008;
          float sd = length(p - starPos);
          float core = exp(-sd * 9.5);
          float corona = exp(-sd * 3.1) * (0.65 + 0.35 * sin(atan(p.y - starPos.y, p.x - starPos.x) * 8.0 + uTime * 1.4));
          col += uStarColor * (corona * 0.65 + core * 1.45);

          // Shattered Caldera orbital ring arc across the horizon
          float ringDist = abs(length((p - starPos) * vec2(0.55, 1.35)) - 0.62);
          float ringBand = exp(-ringDist * 28.0) * (0.45 + 0.55 * noise(par * 14.0 + uTime * 0.05));
          col += uRingColor * ringBand * 0.38;

          // Crisp parallax starfield
          vec2 starGrid = floor((par + 5.0) * 68.0);
          float rnd = hash(starGrid);
          if (rnd > 0.992) {
            vec2 cell = fract((par + 5.0) * 68.0) - 0.5;
            float twinkle = 0.6 + 0.4 * sin(uTime * 3.5 + rnd * 90.0);
            float dotStar = smoothstep(0.26, 0.02, length(cell)) * twinkle;
            col += mix(vec3(0.8, 0.9, 1.0), uStarColor, fract(rnd * 73.0)) * dotStar * 1.3;
          }

          // Subtle diegetic orbital sector grid lines (faint, clean depth cue)
          vec2 worldGrid = abs(fract((p * 10.0 + uCamOffset * 0.04)) - 0.5);
          float gLine = smoothstep(0.488, 0.5, max(worldGrid.x, worldGrid.y));
          col += uRingColor * gLine * 0.045;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 240), this.backdropMat);
    this.backdropMesh.rotation.x = -Math.PI / 2;
    this.backdropMesh.position.set(0, -18, 0);
    this.spaceGroup.add(this.backdropMesh);
  }

  private setupInstancedSystems(): void {
    // 1. GPU Instanced Particles (sparks, embers, hull shards)
    const pGeo = new THREE.OctahedronGeometry(0.24, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.spaceGroup.add(this.particleMesh);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
        spin: 0,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }

    // 2. GPU Instanced Projectiles
    const projGeo = new THREE.CapsuleGeometry(0.2, 0.72, 4, 6);
    projGeo.rotateZ(Math.PI / 2);
    const projMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.projectileMesh = new THREE.InstancedMesh(projGeo, projMat, MAX_PROJECTILE_INSTANCES);
    this.projectileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.projectileMesh.frustumCulled = false;
    this.spaceGroup.add(this.projectileMesh);

    // 3. Sunlit Orbital Ice/Dust Motes (subtle atmospheric depth!)
    const dGeo = new THREE.DodecahedronGeometry(0.12, 0);
    const dMat = new THREE.MeshBasicMaterial({ color: 0xffe4bd, transparent: true, opacity: 0.45 });
    this.dustMesh = new THREE.InstancedMesh(dGeo, dMat, MAX_STAR_DUST);
    this.dustMesh.frustumCulled = false;
    this.spaceGroup.add(this.dustMesh);
    for (let i = 0; i < MAX_STAR_DUST; i++) {
      this.dustOffsets.push({
        x: (Math.random() - 0.5) * 140,
        y: -7 + Math.random() * 11,
        z: (Math.random() - 0.5) * 140,
        s: 0.4 + Math.random() * 1.4,
        speed: 0.25 + Math.random() * 0.7,
      });
    }
  }

  private setupHangarScene(): void {
    const tex = getProceduralTextures();

    // Warm industrial drydock floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 0.6, 32),
      new THREE.MeshStandardMaterial({
        map: tex.hangarDeck,
        metalness: 0.68,
        roughness: 0.45,
      })
    );
    floor.position.set(0, -2.5, 0);
    this.hangarGroup.add(floor);

    // Overhead industrial gantry arches
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x262e3d, metalness: 0.8, roughness: 0.35 });
    const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xffb35c });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10, 0.9), gantryMat);
      pillar.position.set(Math.cos(a) * 9.5, 2.2, Math.sin(a) * 9.5);
      this.hangarGroup.add(pillar);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.5, 0.25), lightStripMat);
      strip.position.set(Math.cos(a) * 8.9, 2.0, Math.sin(a) * 8.9);
      this.hangarGroup.add(strip);
    }

    // Warm amber hangar work lamps
    const warmLight1 = new THREE.PointLight(0xffa448, 34, 28, 1.5);
    warmLight1.position.set(5, 5.5, 4);
    this.hangarGroup.add(warmLight1);

    const coolFill = new THREE.PointLight(0x4ac8ff, 18, 26, 1.5);
    coolFill.position.set(-6, 3.5, -5);
    this.hangarGroup.add(coolFill);

    // Outer Caldera Ring holographic bay window backdrop
    const bayWindow = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 22, 32, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x0b1526,
        side: THREE.BackSide,
      })
    );
    bayWindow.position.y = 4;
    this.hangarGroup.add(bayWindow);
  }

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const dprMap: Record<GraphicsQuality, number> = {
      low: 1.0,
      medium: Math.min(window.devicePixelRatio || 1, 1.25),
      high: Math.min(window.devicePixelRatio || 1, 1.5),
      ultra: Math.min(window.devicePixelRatio || 1, 2.0),
    };
    const lightMap: Record<GraphicsQuality, number> = { low: 2, medium: 4, high: 8, ultra: 12 };
    const partMap: Record<GraphicsQuality, number> = { low: 420, medium: 1000, high: 1800, ultra: MAX_PARTICLES };

    this.renderer.setPixelRatio(dprMap[quality]);
    this.activeLightLimit = lightMap[quality];
    this.activeParticleLimit = partMap[quality];
    this.dustMesh.visible = quality !== 'low';

    this.rebuildPostProcessing();
    this.resize();
  }

  private rebuildPostProcessing(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.renderTarget) {
      this.renderTarget.dispose();
      this.renderTarget = null;
    }
    this.bloomPass = null;
    this.shockwavePass = null;

    if (this.quality === 'low') return;

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
    });

    this.composer = new EffectComposer(this.renderer, this.renderTarget);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloomScale = this.quality === 'ultra' ? 0.65 : 0.48;
    const bloomStrength = this.quality === 'ultra' ? 0.82 : this.quality === 'high' ? 0.68 : 0.48;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(64, Math.floor(w * bloomScale)), Math.max(64, Math.floor(h * bloomScale))),
      bloomStrength,
      0.45,
      0.72
    );
    this.composer.addPass(this.bloomPass);

    if (this.quality === 'high' || this.quality === 'ultra') {
      this.shockwavePass = new ShaderPass(ShockwavePostShader);
      this.composer.addPass(this.shockwavePass);
    }

    this.composer.addPass(new OutputPass());
  }

  public resize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;

    // Responsive FOV for Ultrawide (21:9/32:9), 16:9 TV, and Mobile Portrait!
    if (this.viewMode === 'hangar') {
      this.camera.fov = aspect < 1 ? 54 : 38;
    } else if (aspect < 0.95) {
      // Portrait mobile: pull wider so player sees threats in all directions
      this.camera.fov = 58;
    } else if (aspect > 2.05) {
      // Ultrawide monitors: crisp tactical framing with glorious wide wings
      this.camera.fov = 40;
    } else {
      this.camera.fov = 44;
    }

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  }

  public setSkyTheme(themeKey: string): void {
    const t = SKY_THEMES[themeKey] ?? SKY_THEMES.ice_ring;
    this.backdropMat.uniforms.uColor1.value.setHex(t.c1);
    this.backdropMat.uniforms.uColor2.value.setHex(t.c2);
    this.backdropMat.uniforms.uStarColor.value.setHex(t.star);
    this.backdropMat.uniforms.uRingColor.value.setHex(t.ring);
    this.hemiLight.color.setHex(t.ambient);
  }

  public setViewMode(mode: 'space' | 'hangar', stats?: ComputedShipStats, hat?: PippinHatId): void {
    this.viewMode = mode;
    this.spaceGroup.visible = mode === 'space';
    this.hangarGroup.visible = mode === 'hangar';
    if (mode === 'hangar' && stats) {
      this.refreshHangarShip(stats, hat ?? 'hardhat');
    }
    this.resize();
  }

  public refreshHangarShip(stats: ComputedShipStats, hat: PippinHatId): void {
    if (this.hangarShipVisual) {
      this.hangarGroup.remove(this.hangarShipVisual.group);
    }
    if (this.hangarPippin) {
      this.hangarGroup.remove(this.hangarPippin);
    }
    this.hangarShipVisual = buildPlayerShipMesh(stats);
    this.hangarShipVisual.group.scale.setScalar(1.38);
    this.hangarShipVisual.group.position.set(0, 0.35, 0);
    this.hangarGroup.add(this.hangarShipVisual.group);

    this.hangarPippin = buildPippinMesh(hat);
    this.hangarPippin.scale.setScalar(1.32);
    this.hangarPippin.position.set(3.2, 0.9, 1.8);
    this.hangarGroup.add(this.hangarPippin);
  }

  public clearCombatScene(): void {
    for (const v of this.playerVisuals.values()) this.entityGroup.remove(v.group);
    this.playerVisuals.clear();
    for (const e of this.enemyVisuals.values()) this.entityGroup.remove(e.group);
    this.enemyVisuals.clear();
    if (this.pippinCombatMesh) {
      this.entityGroup.remove(this.pippinCombatMesh);
      this.pippinCombatMesh = null;
    }
    for (const o of this.obstacleMeshes) this.hazardGroup.remove(o);
    this.obstacleMeshes = [];
    for (const p of this.pylonMeshes.values()) this.hazardGroup.remove(p);
    this.pylonMeshes.clear();
    for (const pk of this.pickupMeshes.values()) this.entityGroup.remove(pk);
    this.pickupMeshes.clear();
    this.clearBeams();
    for (const p of this.particles) p.active = false;
  }

  public setObstacles(obstacles: Array<{ x: number; y: number; r: number }>): void {
    for (const o of this.obstacleMeshes) this.hazardGroup.remove(o);
    this.obstacleMeshes = [];
    const tex = getProceduralTextures();
    const mat = new THREE.MeshStandardMaterial({
      map: tex.asteroidRock,
      bumpMap: tex.hullBump,
      bumpScale: 0.14,
      roughness: 0.82,
      metalness: 0.25,
    });
    for (const obs of obstacles) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.r, 1), mat);
      m.position.set(obs.x, 0, obs.y);
      m.rotation.set(obs.x * 0.3, obs.y * 0.4, obs.r);
      m.scale.set(1.0, 0.72, 1.0);
      this.hazardGroup.add(m);
      this.obstacleMeshes.push(m);
    }
  }

  public ensurePlayerVisual(id: string, stats: ComputedShipStats, accentHex?: number): PlayerShipVisual {
    const existing = this.playerVisuals.get(id);
    if (existing && existing.chassisTier === stats.chassisTier) return existing;
    if (existing) this.entityGroup.remove(existing.group);
    const vis = buildPlayerShipMesh(stats, accentHex);
    this.entityGroup.add(vis.group);
    this.playerVisuals.set(id, vis);
    return vis;
  }

  public syncPlayers(
    players: Array<{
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
    }>,
    dt: number
  ): void {
    const aliveIds = new Set<string>();
    for (const p of players) {
      aliveIds.add(p.id);
      const vis = this.ensurePlayerVisual(p.id, p.stats, p.accent);
      vis.group.visible = p.alive;
      vis.group.position.set(p.x, 0, p.y);
      vis.group.rotation.y = -p.angle;

      // Subtle dynamic banking tilt when strafing!
      const localRight = -Math.sin(p.angle) * p.vx + Math.cos(p.angle) * p.vy;
      vis.group.rotation.x = THREE.MathUtils.lerp(vis.group.rotation.x, THREE.MathUtils.clamp(localRight * 0.018, -0.32, 0.32), 0.18);

      // Diegetic glowing heat radiators!
      for (const rm of vis.radiatorMats) {
        rm.emissiveIntensity = 0.08 + p.heatRatio * p.heatRatio * 2.8;
      }

      // Dynamic thruster plume length!
      const speed = Math.hypot(p.vx, p.vy);
      const flameScale = (p.boosting ? 2.1 : 0.65 + Math.min(1, speed / 22) * 0.75) * (0.88 + Math.random() * 0.24);
      for (const fl of vis.thrusterFlames) {
        fl.scale.set(1, flameScale, 1);
      }

      // Fresnel shield glow
      vis.shieldMat.uniforms.uTime.value = this.elapsed;
      vis.shieldMat.uniforms.uHitPulse.value = p.shieldHitPulse;
      vis.shieldMat.uniforms.uOpacity.value = p.shieldRatio > 0.01 ? 0.18 + p.shieldHitPulse * 0.75 : 0.0;

      if (vis.spinRing) vis.spinRing.rotation.z += dt * (2.2 + p.heatRatio * 3.5);
    }

    for (const [id, vis] of this.playerVisuals.entries()) {
      if (!aliveIds.has(id)) {
        this.entityGroup.remove(vis.group);
        this.playerVisuals.delete(id);
      }
    }
  }

  public syncPippin(x: number, y: number, angle: number, hat: PippinHatId, visible: boolean): void {
    if (!visible) {
      if (this.pippinCombatMesh) this.pippinCombatMesh.visible = false;
      return;
    }
    if (!this.pippinCombatMesh) {
      this.pippinCombatMesh = buildPippinMesh(hat);
      this.entityGroup.add(this.pippinCombatMesh);
    }
    this.pippinCombatMesh.visible = true;
    this.pippinCombatMesh.position.set(x, 0.55 + Math.sin(this.elapsed * 5) * 0.2, y);
    this.pippinCombatMesh.rotation.y = -angle;
  }

  public syncEnemies(
    enemies: Array<{
      id: number;
      type: EnemyArchetype;
      x: number;
      y: number;
      angle: number;
      hitFlash: number;
      shieldRatio: number;
      primed: 'none' | 'arc' | 'thermal';
    }>,
    dt: number
  ): void {
    const present = new Set<number>();
    for (const e of enemies) {
      present.add(e.id);
      let bundle = this.enemyVisuals.get(e.id);
      if (!bundle) {
        bundle = buildEnemyMesh(e.type);
        this.entityGroup.add(bundle.group);
        this.enemyVisuals.set(e.id, bundle);
      }
      bundle.group.position.set(e.x, 0, e.y);
      bundle.group.rotation.y = -e.angle;
      bundle.coreMat.emissiveIntensity = e.hitFlash > 0 ? 4.2 : e.primed !== 'none' ? 2.5 : 1.4;
      if (e.primed === 'arc') bundle.coreMat.emissive.setHex(0x9b6bff);
      else if (e.primed === 'thermal') bundle.coreMat.emissive.setHex(0xff5a1f);
      else if (e.hitFlash > 0) bundle.coreMat.emissive.setHex(0xffffff);
      else bundle.coreMat.emissive.copy(bundle.coreMat.color);

      if (bundle.frontShieldMesh) {
        bundle.frontShieldMesh.visible = e.shieldRatio > 0.02;
      }
      if (bundle.spinPart) {
        bundle.spinPart.rotation.y += dt * (e.type.startsWith('boss_') ? 0.65 : 2.1);
      }
    }

    for (const [id, b] of this.enemyVisuals.entries()) {
      if (!present.has(id)) {
        this.entityGroup.remove(b.group);
        this.enemyVisuals.delete(id);
      }
    }
  }

  public syncPylons(pylons: Array<{ id: number; x: number; y: number; hpRatio: number }>): void {
    const present = new Set<number>();
    for (const p of pylons) {
      present.add(p.id);
      let grp = this.pylonMeshes.get(p.id);
      if (!grp) {
        grp = new THREE.Group();
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.4, 3.8, 6),
          new THREE.MeshStandardMaterial({ color: 0x2a3145, metalness: 0.8, roughness: 0.25 })
        );
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.3, 0),
          new THREE.MeshBasicMaterial({ color: 0x3be8ff })
        );
        crystal.position.y = 2.4;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.1, 0.14, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0x9b6bff })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.6;
        grp.add(col, crystal, ring);
        this.hazardGroup.add(grp);
        this.pylonMeshes.set(p.id, grp);
      }
      grp.position.set(p.x, 0, p.y);
      grp.rotation.y = this.elapsed * 0.8 + p.id;
    }
    for (const [id, g] of this.pylonMeshes.entries()) {
      if (!present.has(id)) {
        this.hazardGroup.remove(g);
        this.pylonMeshes.delete(id);
      }
    }
  }

  public syncPickups(pickups: Array<{ id: number; x: number; y: number; kind: 'scrap' | 'repair' | 'starglass' }>): void {
    const present = new Set<number>();
    for (const pk of pickups) {
      present.add(pk.id);
      let m = this.pickupMeshes.get(pk.id);
      if (!m) {
        const col = pk.kind === 'repair' ? 0x34f5a4 : pk.kind === 'starglass' ? 0x3be8ff : 0xffbe4f;
        m = new THREE.Mesh(
          new THREE.OctahedronGeometry(pk.kind === 'starglass' ? 0.65 : 0.45, 0),
          new THREE.MeshBasicMaterial({ color: col })
        );
        this.entityGroup.add(m);
        this.pickupMeshes.set(pk.id, m);
      }
      m.position.set(pk.x, 0.35 + Math.sin(this.elapsed * 5 + pk.id) * 0.22, pk.y);
      m.rotation.y = this.elapsed * 2.5 + pk.id;
    }
    for (const [id, m] of this.pickupMeshes.entries()) {
      if (!present.has(id)) {
        this.entityGroup.remove(m);
        this.pickupMeshes.delete(id);
      }
    }
  }

  public syncProjectiles(
    projectiles: Array<{ x: number; y: number; angle: number; scale: number; color: number }>
  ): void {
    const count = Math.min(projectiles.length, MAX_PROJECTILE_INSTANCES);
    this.projectileMesh.count = count;
    for (let i = 0; i < count; i++) {
      const p = projectiles[i];
      this.dummy.position.set(p.x, 0.15, p.y);
      this.dummy.rotation.set(0, -p.angle, 0);
      this.dummy.scale.set(p.scale, p.scale * 0.72, p.scale * 0.72);
      this.dummy.updateMatrix();
      this.projectileMesh.setMatrixAt(i, this.dummy.matrix);
      this.projectileMesh.setColorAt(i, this.tmpColor.setHex(p.color));
    }
    this.projectileMesh.instanceMatrix.needsUpdate = true;
    if (this.projectileMesh.instanceColor) this.projectileMesh.instanceColor.needsUpdate = true;
  }

  public clearBeams(): void {
    while (this.beamGroup.children.length > 0) {
      const ch = this.beamGroup.children[0] as THREE.Mesh;
      this.beamGroup.remove(ch);
      ch.geometry.dispose();
      (ch.material as THREE.Material).dispose();
    }
  }

  public setBeams(
    beams: Array<{ ax: number; ay: number; bx: number; by: number; width: number; color: number; opacity?: number }>
  ): void {
    this.clearBeams();
    for (const b of beams) {
      const dx = b.bx - b.ax;
      const dy = b.by - b.ay;
      const len = Math.hypot(dx, dy);
      if (len < 0.1) continue;
      const geo = new THREE.PlaneGeometry(len, b.width);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: b.color,
        transparent: true,
        opacity: b.opacity ?? 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((b.ax + b.bx) * 0.5, 0.25, (b.ay + b.by) * 0.5);
      mesh.rotation.y = -Math.atan2(dy, dx);
      this.beamGroup.add(mesh);
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    colorHex: number,
    count: number,
    speedMin = 4,
    speedMax = 18,
    size = 1.0,
    life = 0.45
  ): void {
    const budget = this.quality === 'low' ? Math.ceil(count * 0.4) : this.quality === 'medium' ? Math.ceil(count * 0.7) : count;
    for (let i = 0; i < budget; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.activeParticleLimit;
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x;
      p.y = 0.2 + (Math.random() - 0.5) * 0.5;
      p.z = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = (Math.random() - 0.35) * spd * 0.4;
      p.vz = Math.sin(ang) * spd;
      p.maxLife = life * (0.65 + Math.random() * 0.7);
      p.life = p.maxLife;
      p.size = size * (0.5 + Math.random() * 0.9);
      p.color.setHex(colorHex);
      p.spin = (Math.random() - 0.5) * 14;
    }
  }

  public triggerShake(amount: number, settingMult: number): void {
    this.shakeMag = Math.max(this.shakeMag, amount * settingMult);
  }

  public triggerShockwave(worldX: number, worldY: number, strength = 0.045): void {
    if (!this.shockwavePass) return;
    const v = new THREE.Vector3(worldX, 0, worldY).project(this.camera);
    this.shockwavePass.uniforms.uCenter.value.set((v.x + 1) * 0.5, (v.y + 1) * 0.5);
    this.shockProgress = 0.0;
    this.shockStrength = Math.max(this.shockStrength, strength);
  }

  public applyDynamicLights(requests: RenderLightRequest[]): void {
    const limit = Math.min(this.activeLightLimit, this.pointLights.length);
    for (let i = 0; i < this.pointLights.length; i++) {
      const pl = this.pointLights[i];
      if (i < limit && i < requests.length) {
        const req = requests[i];
        pl.visible = true;
        pl.position.set(req.x, req.y, req.z);
        pl.color.setHex(req.color);
        pl.intensity = req.intensity;
        pl.distance = req.distance;
      } else {
        pl.visible = false;
      }
    }
  }

  public screenToWorld(ndcX: number, ndcY: number): { x: number; y: number } {
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit);
    if (!hit) return { x: this.camTargetX, y: this.camTargetZ };
    return { x: hit.x, y: hit.z };
  }

  public worldToScreen(worldX: number, worldY: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(worldX, 0.3, worldY).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible: v.z < 1,
    };
  }

  public updateAndRender(dt: number, focusX = 0, focusZ = 0, camHeight = 46): void {
    this.elapsed += dt;

    if (this.viewMode === 'hangar') {
      this.hangarRot += dt * 0.24;
      const dist = window.innerWidth < 720 ? 11.5 : 9.4;
      this.camera.position.set(Math.cos(this.hangarRot) * dist, 4.4, Math.sin(this.hangarRot) * dist);
      this.camera.lookAt(0, 0.4, 0);
      if (this.hangarShipVisual) {
        this.hangarShipVisual.group.position.y = 0.35 + Math.sin(this.elapsed * 1.6) * 0.14;
        if (this.hangarShipVisual.spinRing) this.hangarShipVisual.spinRing.rotation.z += dt * 1.4;
      }
      if (this.hangarPippin) {
        const pa = this.elapsed * 0.72;
        this.hangarPippin.position.set(Math.cos(pa) * 3.6, 0.85 + Math.sin(this.elapsed * 3.2) * 0.24, Math.sin(pa) * 3.6);
        this.hangarPippin.rotation.y = -pa - Math.PI / 2;
      }
    } else {
      // Smooth tactical top-down camera with subtle perspective depth!
      this.camTargetX = THREE.MathUtils.lerp(this.camTargetX, focusX, Math.min(1, dt * 7.5));
      this.camTargetZ = THREE.MathUtils.lerp(this.camTargetZ, focusZ, Math.min(1, dt * 7.5));

      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sz = (Math.random() - 0.5) * this.shakeMag;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 4.8);

      this.camera.position.set(this.camTargetX + sx, camHeight, this.camTargetZ + camHeight * 0.28 + sz);
      this.camera.lookAt(this.camTargetX + sx * 0.3, 0, this.camTargetZ + sz * 0.3);

      this.backdropMesh.position.set(this.camTargetX, -18, this.camTargetZ);
      this.backdropMat.uniforms.uTime.value = this.elapsed;
      this.backdropMat.uniforms.uCamOffset.value.set(this.camTargetX, this.camTargetZ);

      // Update particles
      for (let i = 0; i < this.activeParticleLimit; i++) {
        const p = this.particles[i];
        if (!p.active) {
          this.dummy.scale.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.particleMesh.setMatrixAt(i, this.dummy.matrix);
          continue;
        }
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          this.dummy.scale.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.particleMesh.setMatrixAt(i, this.dummy.matrix);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 0.94;
        p.vz *= 0.94;
        const ratio = p.life / p.maxLife;
        const sc = p.size * ratio;
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(this.elapsed * p.spin, this.elapsed * p.spin * 0.7, 0);
        this.dummy.scale.set(sc, sc, sc);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        this.particleMesh.setColorAt(i, p.color);
      }
      this.particleMesh.count = this.activeParticleLimit;
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

      // Update floating sunlit dust motes
      if (this.dustMesh.visible) {
        for (let i = 0; i < MAX_STAR_DUST; i++) {
          const d = this.dustOffsets[i];
          const wx = d.x + Math.sin(this.elapsed * d.speed + i) * 1.2;
          const wz = d.z + Math.cos(this.elapsed * d.speed * 0.8 + i) * 1.2;
          this.dummy.position.set(wx, d.y, wz);
          this.dummy.rotation.set(0, this.elapsed * 0.4 + i, 0);
          this.dummy.scale.setScalar(d.s);
          this.dummy.updateMatrix();
          this.dustMesh.setMatrixAt(i, this.dummy.matrix);
        }
        this.dustMesh.instanceMatrix.needsUpdate = true;
      }

      // Advance refractive shockwave pass
      if (this.shockwavePass) {
        if (this.shockProgress < 1.0) {
          this.shockProgress = Math.min(1.0, this.shockProgress + dt * 2.1);
        } else {
          this.shockStrength = 0;
        }
        this.shockwavePass.uniforms.uProgress.value = this.shockProgress;
        this.shockwavePass.uniforms.uStrength.value = this.shockStrength;
      }
    }

    if (this.composer && this.quality !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
