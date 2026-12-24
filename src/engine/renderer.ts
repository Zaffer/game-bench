import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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
}

interface ShockRing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 2400;
const MAX_PROJECTILE_INSTANCES = 650;
const MAX_STAR_DUST = 300;
const BEAM_POOL_SIZE = 72;
const RING_POOL_SIZE = 24;

const SKY_THEMES: Record<string, { c1: number; c2: number; star: number; ring: number; ambient: number }> = {
  ice_ring: { c1: 0x071224, c2: 0x163861, star: 0xffa852, ring: 0x5bc8ff, ambient: 0x7cb8e8 },
  toll_relay: { c1: 0x090d22, c2: 0x261d4e, star: 0xff823a, ring: 0x4de8ff, ambient: 0x8ea0dc },
  crucible: { c1: 0x17080b, c2: 0x4d1a14, star: 0xff5a1f, ring: 0xff9f45, ambient: 0xe88b68 },
  halo_spire: { c1: 0x090c24, c2: 0x221952, star: 0x3be8ff, ring: 0x9b6bff, ambient: 0x8d95e8 },
  vesper_core: { c1: 0x1a0b08, c2: 0x5b2410, star: 0xffdf8c, ring: 0xff9830, ambient: 0xffb878 },
  abyssal: { c1: 0x07061a, c2: 0x24114c, star: 0x52ffd8, ring: 0xc25bff, ambient: 0x9980e8 },
};

const ShockwavePostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uProgress: { value: 1.0 },
    uStrength: { value: 0.0 },
    uChromatic: { value: 0.0008 },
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

      vec2 vigUv = vUv * (1.0 - vUv.yx);
      float vig = pow(clamp(vigUv.x * vigUv.y * 16.0, 0.0, 1.0), 0.16);
      gl_FragColor = vec4(col * mix(0.82, 1.0, vig), 1.0);
    }
  `,
};

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    }
  });
}

export class GameRenderer {
  public canvas: HTMLCanvasElement;
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private shockwavePass: ShaderPass | null = null;
  private renderTarget: THREE.WebGLRenderTarget | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private bloomScale = 0.48;

  private quality: GraphicsQuality = 'high';
  private viewMode: 'space' | 'hangar' | 'title' = 'space';
  private currentBiome = 'ice_ring';
  private modalOpen = false;
  private dialogueFraming = false;
  private titleShipVisual: PlayerShipVisual | null = null;
  private titlePippin: THREE.Group | null = null;
  private titleGroup = new THREE.Group();

  private spaceGroup = new THREE.Group();
  private hangarGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private hazardGroup = new THREE.Group();
  private parallaxGroup = new THREE.Group();
  private beamGroup = new THREE.Group();
  private ringGroup = new THREE.Group();

  private backdropMat!: THREE.ShaderMaterial;
  private backdropMesh!: THREE.Mesh;

  private pointLights: THREE.PointLight[] = [];
  private activeLightLimit = 8;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;

  // Hangar visuals + interactive orbit drag!
  private hangarShipVisual: PlayerShipVisual | null = null;
  private hangarPippin: THREE.Group | null = null;
  private hangarSparks: THREE.Points | null = null;
  private hangarArms: THREE.Object3D[] = [];
  private hangarRot = 0.62;
  private hangarTargetRot = 0.62;
  private hangarDragging = false;
  private hangarLastDragX = 0;
  private hangarWeldBurst: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }> = [];
  private hangarWeldPoints: THREE.Points | null = null;

  // Combat dynamic visual pools
  private playerVisuals = new Map<string, PlayerShipVisual>();
  private enemyVisuals = new Map<number, EnemyMeshBundle>();
  private pippinCombatMesh: THREE.Group | null = null;
  private obstacleMeshes: THREE.Group[] = [];
  private setpieceGroup = new THREE.Group();
  private pylonMeshes = new Map<number, THREE.Group>();
  private pickupMeshes = new Map<number, THREE.Group>();
  private shockRings: ShockRing[] = [];
  private shockRingUnitGeo = new THREE.PlaneGeometry(2, 2);

  private beamPool: Array<{ mesh: THREE.Mesh; mat: THREE.ShaderMaterial }> = [];

  // Velocity-stretched additive plasma sparks (replaces diamond confetti!)
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleState[] = [];
  private particleCursor = 0;
  private activeParticleLimit = 2000;

  private projectileMesh!: THREE.InstancedMesh;
  private dustMesh!: THREE.InstancedMesh;
  private dustOffsets: Array<{ x: number; y: number; z: number; s: number; speed: number }> = [];

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpVec3 = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector2();
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private rayHit = new THREE.Vector3();

  public camTargetX = 0;
  public camTargetZ = 0;
  private shakeMag = 0;
  private shockProgress = 1.0;
  private shockStrength = 0.0;
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement, settings: GameSettings) {
    this.canvas = canvas;
    this.quality = settings.graphics;
    this.shockRingUnitGeo.rotateX(-Math.PI / 2);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => this.applyGraphicsQuality(this.quality));

    // Interactive click-drag orbit in the 3D Hangar!
    canvas.addEventListener('pointerdown', (e) => {
      if (this.viewMode === 'hangar' && !this.modalOpen && e.button === 0) {
        this.hangarDragging = true;
        this.hangarLastDragX = e.clientX;
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.hangarDragging && this.viewMode === 'hangar') {
        const dx = e.clientX - this.hangarLastDragX;
        this.hangarLastDragX = e.clientX;
        this.hangarTargetRot += dx * 0.008;
      }
    });
    window.addEventListener('pointerup', () => {
      this.hangarDragging = false;
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x03060f);

    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.035);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.5;
      pmrem.dispose();
    } catch {
      // ignore on restricted WebGL drivers
    }

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 420);
    this.camera.position.set(0, 44, 15);
    this.camera.lookAt(0, 0, 0);

    this.setupLights();
    this.setupSpaceBackdrop();
    this.setupParallaxMegastructures();
    this.setupInstancedSystems();
    this.setupBeamPool();
    this.setupShockRingPool();
    this.setupHangarScene();

    this.scene.add(this.spaceGroup);
    this.spaceGroup.add(this.parallaxGroup, this.hazardGroup, this.setpieceGroup, this.entityGroup, this.beamGroup, this.ringGroup, this.titleGroup);
    this.scene.add(this.hangarGroup);
    this.hangarGroup.visible = false;

    this.applyGraphicsQuality(settings.graphics);
    window.addEventListener('resize', () => this.resize());
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0x88b4e8, 0x151122, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffcf99, 2.2);
    this.keyLight.position.set(34, 48, -22);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x4bc8ff, 1.3);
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
        uColor1: { value: new THREE.Color(0x030712) },
        uColor2: { value: new THREE.Color(0x0d2642) },
        uStarColor: { value: new THREE.Color(0xffa852) },
        uRingColor: { value: new THREE.Color(0x5bc8ff) },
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
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p *= 2.04;
            a *= 0.5;
          }
          return v;
        }
        float starLayer(vec2 uv, float scale, float threshold, float time) {
          vec2 g = floor(uv * scale);
          vec2 f = fract(uv * scale) - 0.5;
          float r = hash(g);
          if (r < threshold) return 0.0;
          vec2 off = vec2(hash(g + 19.3) - 0.5, hash(g + 47.1) - 0.5) * 0.6;
          float d = length(f - off);
          float twinkle = 0.72 + 0.28 * sin(time * 2.6 + r * 80.0);
          return smoothstep(0.13, 0.014, d) * twinkle;
        }
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          vec2 par = p + uCamOffset * 0.0024;
          float n1 = fbm(par * 2.6 + vec2(uTime * 0.01, -uTime * 0.008));
          float n2 = fbm(par * 5.2 - vec2(uTime * 0.012, uTime * 0.01));
          float wisp = smoothstep(0.28, 0.85, n1 * 0.72 + n2 * 0.44);
          vec3 col = mix(uColor1, uColor2, wisp * 0.92);
          col += uRingColor * smoothstep(0.52, 0.92, n2) * 0.2;
          col += uStarColor * smoothstep(0.62, 0.96, n1 * n2 * 1.45) * 0.14;

          vec2 starPos = vec2(0.56, -0.42) - uCamOffset * 0.0005;
          float sd = length(p - starPos);
          float core = exp(-sd * 28.0);
          float corona = exp(-sd * 8.5) * (0.76 + 0.24 * sin(atan(p.y - starPos.y, p.x - starPos.x) * 8.0 + uTime * 1.4));
          col += uStarColor * (corona * 0.22 + core * 0.52);

          float ringDist = abs(length((p - starPos) * vec2(0.58, 1.45)) - 0.36);
          float ringBand = exp(-ringDist * 44.0) * (0.35 + 0.65 * noise(par * 26.0 + uTime * 0.05));
          col += mix(uRingColor, uStarColor, 0.42) * ringBand * 0.28;

          float s1 = starLayer(par + 3.0, 110.0, 0.984, uTime);
          float s2 = starLayer(p + uCamOffset * 0.0042 + 7.0, 68.0, 0.99, uTime * 1.3);
          col += vec3(0.84, 0.92, 1.0) * s1 * 0.92;
          col += mix(vec3(0.8, 0.95, 1.0), uStarColor, 0.45) * s2 * 1.2;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(320, 240), this.backdropMat);
    this.backdropMesh.rotation.x = -Math.PI / 2;
    this.backdropMesh.position.set(0, -22, 0);
    this.spaceGroup.add(this.backdropMesh);
  }

  private setupParallaxMegastructures(): void {
    // Sweeping continuous orbital ring megastructures drifting deep below (grand scale on 16:9 AND 21:9 ultrawide!)
    const tex = getProceduralTextures();
    const arcMat = new THREE.MeshStandardMaterial({
      map: tex.hangarWall,
      color: 0x1e2e47,
      metalness: 0.7,
      roughness: 0.62,
      transparent: true,
      opacity: 0.44,
    });
    const amberBandMat = new THREE.MeshBasicMaterial({ color: 0xffa64d, transparent: true, opacity: 0.28 });
    const cyanBandMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.24 });

    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Group();
      const rad = 76 + i * 24;
      const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(rad, 1.35, 6, 64), arcMat);
      ringMesh.rotation.x = Math.PI / 2;
      seg.add(ringMesh);

      const strip = new THREE.Mesh(
        new THREE.TorusGeometry(rad - 1.15, 0.16, 4, 64),
        i % 2 === 0 ? amberBandMat : cyanBandMat
      );
      strip.rotation.x = Math.PI / 2;
      strip.position.y = 0.45;
      seg.add(strip);

      seg.position.set(0, -18.5 - i * 1.6, 0);
      seg.rotation.y = (i / 3) * Math.PI * 2 + 0.3;
      this.parallaxGroup.add(seg);
    }
  }

  private setupInstancedSystems(): void {
    // Velocity-stretched glowing additive plasma sparks (replaces opaque diamond confetti!)
    const pGeo = new THREE.PlaneGeometry(1.15, 0.28);
    pGeo.rotateX(-Math.PI / 2);
    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(1.0);
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float d = length(vec2(p.x, p.y * 1.4));
          float glow = exp(-d * d * 3.8);
          float core = exp(-d * d * 12.0);
          if (glow < 0.04) discard;
          gl_FragColor = vec4(vColor * glow * 1.5 + vec3(1.0) * core * 0.9, clamp(glow, 0.0, 1.0));
        }
      `,
    });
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
      });
      this.particleMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.particleMesh.count = 0;

    // Core + Glowing Plasma Halo Projectile Shader
    const projGeo = new THREE.PlaneGeometry(1.75, 0.78);
    projGeo.rotateX(-Math.PI / 2);
    const projMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(1.0);
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float coreDist = length(vec2((p.x - 0.18) * 1.15, p.y * 2.4));
          float core = exp(-coreDist * coreDist * 5.2);
          float haloDist = length(vec2(p.x * 0.95, p.y * 1.55));
          float halo = exp(-haloDist * haloDist * 2.6);
          vec3 col = vColor * (halo * 1.4) + vec3(1.0, 0.98, 0.92) * core * 1.5;
          float alpha = clamp(halo * 1.15, 0.0, 1.0);
          if (alpha < 0.03) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.projectileMesh = new THREE.InstancedMesh(projGeo, projMat, MAX_PROJECTILE_INSTANCES);
    this.projectileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.projectileMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PROJECTILE_INSTANCES; i++) {
      this.projectileMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.spaceGroup.add(this.projectileMesh);

    const dGeo = new THREE.SphereGeometry(0.05, 5, 5);
    const dMat = new THREE.MeshBasicMaterial({ color: 0xffe4bd, transparent: true, opacity: 0.28 });
    this.dustMesh = new THREE.InstancedMesh(dGeo, dMat, MAX_STAR_DUST);
    this.dustMesh.frustumCulled = false;
    this.spaceGroup.add(this.dustMesh);
    for (let i = 0; i < MAX_STAR_DUST; i++) {
      this.dustOffsets.push({
        x: (Math.random() - 0.5) * 140,
        y: -8 + Math.random() * 10,
        z: (Math.random() - 0.5) * 140,
        s: 0.5 + Math.random() * 0.8,
        speed: 0.2 + Math.random() * 0.6,
      });
    }
  }

  private setupBeamPool(): void {
    const unitGeo = new THREE.PlaneGeometry(1, 1);
    unitGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < BEAM_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0x3be8ff) },
          uOpacity: { value: 0.9 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float across = abs(vUv.y - 0.5) * 2.0;
            float core = exp(-across * across * 14.0);
            float glow = exp(-across * across * 3.0);
            float endFade = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
            vec3 col = uColor * glow * 1.35 + vec3(1.0) * core * 1.3;
            gl_FragColor = vec4(col, clamp(glow * uOpacity * endFade, 0.0, 1.0));
          }
        `,
      });
      const mesh = new THREE.Mesh(unitGeo, mat);
      mesh.visible = false;
      this.beamGroup.add(mesh);
      this.beamPool.push({ mesh, mat });
    }
  }

  private setupHangarScene(): void {
    const tex = getProceduralTextures();

    // High-res 1024px drydock floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(16.5, 16.5, 0.6, 48),
      new THREE.MeshStandardMaterial({
        map: tex.hangarDeck,
        roughnessMap: tex.hullRoughness,
        metalness: 0.68,
        roughness: 0.42,
      })
    );
    floor.position.set(0, -2.35, 0);
    this.hangarGroup.add(floor);

    const holoRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.0, 0.045, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.45 })
    );
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.y = -2.02;
    this.hangarGroup.add(holoRing);

    // ENCLOSED curved industrial bulkhead bay walls (with giant panoramic sunlit orbital viewport!)
    const wallMat = new THREE.MeshStandardMaterial({
      map: tex.hangarWall,
      metalness: 0.65,
      roughness: 0.58,
      side: THREE.BackSide,
    });
    const wallArc = new THREE.Mesh(
      new THREE.CylinderGeometry(16.2, 16.2, 12.5, 36, 1, true, Math.PI * 0.35, Math.PI * 1.35),
      wallMat
    );
    wallArc.position.y = 3.8;
    this.hangarGroup.add(wallArc);

    // Panoramic sunlit Vesper-9 Star & Caldera Ring viewport behind the open bay window!
    const viewportMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          vec3 col = mix(vec3(0.03, 0.06, 0.14), vec3(0.14, 0.09, 0.2), clamp(vUv.y, 0.0, 1.0));
          float sd = length(p - vec2(0.05, 0.1));
          col += vec3(1.0, 0.68, 0.32) * (exp(-sd * 4.2) * 0.85 + exp(-sd * 14.0) * 1.4);
          float ring = exp(-abs(p.y + p.x * 0.22 - 0.05) * 18.0);
          col += vec3(0.45, 0.85, 1.0) * ring * 0.35;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const viewport = new THREE.Mesh(
      new THREE.CylinderGeometry(18.5, 18.5, 13, 24, 1, true, -Math.PI * 0.32, Math.PI * 0.68),
      viewportMat
    );
    viewport.position.y = 3.8;
    this.hangarGroup.add(viewport);

    // Overhead steel gantry trusses, pillars, and textured cargo crates!
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x202736, metalness: 0.84, roughness: 0.36 });
    const crateMat = new THREE.MeshStandardMaterial({ map: tex.hullRust, color: 0x627084, metalness: 0.52, roughness: 0.55 });
    const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xe69b48 });

    // Soft contact shadow material for grounded crates & docked hull
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x020408,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const shipShadow = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28), shadowMat);
    shipShadow.rotation.x = -Math.PI / 2;
    shipShadow.position.y = -2.02;
    this.hangarGroup.add(shipShadow);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 11.5, 0.85), gantryMat);
      pillar.position.set(Math.cos(a) * 12.2, 3.0, Math.sin(a) * 12.2);
      pillar.lookAt(0, 3.0, 0);
      this.hangarGroup.add(pillar);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.2, 0.12), lightStripMat);
      strip.position.set(Math.cos(a) * 11.6, 2.5, Math.sin(a) * 11.6);
      this.hangarGroup.add(strip);

      // Industrial supply crates seated flush on deck (floor y=-2.05, crate h=1.3 -> y=-1.40) with contact shadow!
      if (i % 2 === 0) {
        const cx = Math.cos(a + 0.25) * 9.8;
        const cz = Math.sin(a + 0.25) * 9.8;
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 1.3), crateMat);
        crate.position.set(cx, -1.4, cz);
        crate.rotation.y = a;
        const cShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.8), shadowMat);
        cShadow.rotation.x = -Math.PI / 2;
        cShadow.rotation.z = -a;
        cShadow.position.set(cx, -2.02, cz);
        this.hangarGroup.add(crate, cShadow);
      }
    }

    // Overhead circular catwalk ring
    const catwalk = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.42, 8, 32), gantryMat);
    catwalk.rotation.x = Math.PI / 2;
    catwalk.position.y = 7.4;
    this.hangarGroup.add(catwalk);

    // Overhead drydock crane booms bolted directly to the catwalk ring (y=7.4, r=11.8 — zero floating struts!)
    const armSteelMat = new THREE.MeshStandardMaterial({ color: 0x46546a, metalness: 0.78, roughness: 0.35 });
    for (const side of [-1, 1]) {
      const a = side > 0 ? 0.55 : Math.PI - 0.55;
      const armPivot = new THREE.Group();
      armPivot.position.set(Math.cos(a) * 11.4, 7.25, Math.sin(a) * 11.4);
      armPivot.lookAt(0, 7.25, 0);
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.1), gantryMat);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.9, 0.38), armSteelMat);
      upper.position.set(0, -1.45, 0.55);
      upper.rotation.x = 0.28;
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.62), crateMat);
      clamp.position.set(0, -2.85, 0.95);
      armPivot.add(carriage, upper, clamp);
      this.hangarGroup.add(armPivot);
      this.hangarArms.push(armPivot);
    }

    // Soft Fresnel-faded overhead volumetric god-ray
    const godRayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(0xffb866) } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float edgeSoft = pow(abs(dot(vNormal, vViewDir)), 2.2);
          float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          gl_FragColor = vec4(uColor, edgeSoft * vFade * 0.085);
        }
      `,
    });
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(5.5, 11.5, 28, 1, true), godRayMat);
    shaft.position.set(0, 3.2, 0);
    this.hangarGroup.add(shaft);

    const warmLight1 = new THREE.PointLight(0xffb46b, 11.5, 28, 1.5);
    warmLight1.position.set(5.5, 6.2, 4.5);
    this.hangarGroup.add(warmLight1);

    const coolFill = new THREE.PointLight(0x4ac8ff, 7.5, 26, 1.5);
    coolFill.position.set(-6.0, 4.4, -5.0);
    this.hangarGroup.add(coolFill);

    // Floating warm welding bokeh dust
    const sparkCount = 75;
    const pos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 1] = -1.5 + Math.random() * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.hangarSparks = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        map: tex.glowSprite,
        color: 0xffc878,
        size: 0.24,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.hangarGroup.add(this.hangarSparks);

    // Interactive ship-install welding burst points!
    const wPos = new Float32Array(48 * 3);
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    this.hangarWeldPoints = new THREE.Points(
      wGeo,
      new THREE.PointsMaterial({
        map: tex.glowSprite,
        color: 0x3be8ff,
        size: 0.36,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.hangarWeldPoints.visible = false;
    this.hangarGroup.add(this.hangarWeldPoints);
  }

  public triggerHangarWeldSparks(): void {
    this.hangarWeldBurst = [];
    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 5.5;
      this.hangarWeldBurst.push({
        x: (Math.random() - 0.5) * 1.8,
        y: 0.4 + Math.random() * 0.6,
        z: (Math.random() - 0.5) * 1.4,
        vx: Math.cos(a) * spd,
        vy: 1.5 + Math.random() * 3.5,
        vz: Math.sin(a) * spd,
        life: 0.65 + Math.random() * 0.45,
      });
    }
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (this.hangarPippin) {
      this.hangarPippin.visible = !open;
    }
  }

  public setDialogueFraming(active: boolean): void {
    this.dialogueFraming = active;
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
    const partMap: Record<GraphicsQuality, number> = { low: 450, medium: 1100, high: 1900, ultra: MAX_PARTICLES };
    this.bloomScale = quality === 'ultra' ? 0.62 : 0.46;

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
    const gl = this.renderer.getContext();
    const hasHalfFloat = Boolean(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
    const rendererStr = String(gl.getParameter(gl.RENDERER) || '');
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);
    const samples = !isSoftwareGl && (this.quality === 'high' || this.quality === 'ultra') ? 4 : 0;

    this.renderTarget = new THREE.WebGLRenderTarget(w, h, {
      type: hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      samples,
    });

    this.composer = new EffectComposer(this.renderer, this.renderTarget);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloomStrength = this.viewMode === 'hangar' ? 0.26 : this.quality === 'ultra' ? 0.48 : this.quality === 'high' ? 0.38 : 0.3;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(64, Math.floor(w * this.bloomScale)), Math.max(64, Math.floor(h * this.bloomScale))),
      bloomStrength,
      0.34,
      this.viewMode === 'hangar' ? 1.2 : 1.12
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

    if (this.viewMode === 'hangar') {
      this.camera.fov = aspect < 1 ? 52 : 36;
    } else if (aspect < 0.95) {
      this.camera.fov = 58;
    } else if (aspect > 2.05) {
      this.camera.fov = 40;
    } else {
      this.camera.fov = 44;
    }

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
      // Preserve half-resolution bloom downscaling after resize!
      if (this.bloomPass) {
        this.bloomPass.setSize(
          Math.max(64, Math.floor(w * this.bloomScale)),
          Math.max(64, Math.floor(h * this.bloomScale))
        );
      }
    }
  }

  public setSkyTheme(themeKey: string): void {
    this.currentBiome = themeKey;
    const t = SKY_THEMES[themeKey] ?? SKY_THEMES.ice_ring;
    this.backdropMat.uniforms.uColor1.value.setHex(t.c1);
    this.backdropMat.uniforms.uColor2.value.setHex(t.c2);
    this.backdropMat.uniforms.uStarColor.value.setHex(t.star);
    this.backdropMat.uniforms.uRingColor.value.setHex(t.ring);
    this.hemiLight.color.setHex(t.ambient);
  }

  public setViewMode(mode: 'space' | 'hangar' | 'title', stats?: ComputedShipStats, hat?: PippinHatId): void {
    this.viewMode = mode;
    this.spaceGroup.visible = mode === 'space' || mode === 'title';
    this.hangarGroup.visible = mode === 'hangar';
    this.titleGroup.visible = mode === 'title';
    // Clear any residual post-combat distortion wave so Bay 04 & Victory floors are razor-sharp!
    this.shockProgress = 1.0;
    this.shockStrength = 0;
    if (this.shockwavePass) {
      this.shockwavePass.uniforms.uProgress.value = 1.0;
      this.shockwavePass.uniforms.uStrength.value = 0.0;
    }
    if (this.bloomPass) {
      this.bloomPass.threshold = mode === 'hangar' ? 1.2 : 1.12;
      this.bloomPass.strength = mode === 'hangar' ? 0.26 : this.quality === 'ultra' ? 0.48 : 0.38;
    }
    if (mode === 'hangar' && stats) {
      this.refreshHangarShip(stats, hat ?? 'hardhat');
    } else if (mode === 'title' && stats) {
      this.refreshTitleFlyby(stats, hat ?? 'hardhat');
    }
    this.resize();
  }

  private refreshTitleFlyby(stats: ComputedShipStats, hat: PippinHatId): void {
    if (this.titleShipVisual) {
      this.titleGroup.remove(this.titleShipVisual.group);
      disposeObject3D(this.titleShipVisual.group);
    }
    if (this.titlePippin) {
      this.titleGroup.remove(this.titlePippin);
      disposeObject3D(this.titlePippin);
    }
    this.titleShipVisual = buildPlayerShipMesh(stats);
    this.titleShipVisual.group.scale.setScalar(1.78);
    this.titleGroup.add(this.titleShipVisual.group);
    this.titlePippin = buildPippinMesh(hat);
    this.titlePippin.scale.setScalar(0.95);
    this.titleGroup.add(this.titlePippin);
  }

  public refreshHangarShip(stats: ComputedShipStats, hat: PippinHatId): void {
    if (this.hangarShipVisual) {
      this.hangarGroup.remove(this.hangarShipVisual.group);
      disposeObject3D(this.hangarShipVisual.group);
    }
    if (this.hangarPippin) {
      this.hangarGroup.remove(this.hangarPippin);
      disposeObject3D(this.hangarPippin);
    }

    this.hangarShipVisual = buildPlayerShipMesh(stats);
    this.hangarShipVisual.group.scale.setScalar(1.16);
    this.hangarShipVisual.group.position.set(0, 0.3, 0);
    for (const fl of this.hangarShipVisual.thrusterFlames) fl.scale.set(0.4, 0.5, 0.5);
    this.hangarGroup.add(this.hangarShipVisual.group);

    this.hangarPippin = buildPippinMesh(hat);
    this.hangarPippin.scale.setScalar(0.84);
    this.hangarPippin.position.set(3.8, 1.0, 2.0);
    this.hangarPippin.visible = !this.modalOpen;
    this.hangarGroup.add(this.hangarPippin);
  }

  public hitTestHangarPippin(clientX: number, clientY: number): boolean {
    if (this.viewMode !== 'hangar' || this.modalOpen || !this.hangarPippin) return false;
    const ndcX = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ndcY = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    this.tmpVec2.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.tmpVec2, this.camera);
    return this.raycaster.intersectObject(this.hangarPippin, true).length > 0;
  }

  public clearCombatScene(): void {
    for (const v of this.playerVisuals.values()) {
      this.entityGroup.remove(v.group);
      disposeObject3D(v.group);
    }
    this.playerVisuals.clear();
    for (const e of this.enemyVisuals.values()) {
      this.entityGroup.remove(e.group);
      e.coreMat.dispose();
    }
    this.enemyVisuals.clear();
    if (this.pippinCombatMesh) {
      this.entityGroup.remove(this.pippinCombatMesh);
      disposeObject3D(this.pippinCombatMesh);
      this.pippinCombatMesh = null;
    }
    for (const o of this.obstacleMeshes) {
      this.hazardGroup.remove(o);
      disposeObject3D(o);
    }
    this.obstacleMeshes = [];
    while (this.setpieceGroup.children.length > 0) {
      const ch = this.setpieceGroup.children[0];
      this.setpieceGroup.remove(ch);
      disposeObject3D(ch);
    }
    for (const p of this.pylonMeshes.values()) {
      this.hazardGroup.remove(p);
      disposeObject3D(p);
    }
    this.pylonMeshes.clear();
    for (const pk of this.pickupMeshes.values()) {
      this.entityGroup.remove(pk);
      disposeObject3D(pk);
    }
    this.pickupMeshes.clear();
    for (const r of this.shockRings) {
      r.active = false;
      r.mesh.visible = false;
    }
    this.clearBeams();
    for (const p of this.particles) p.active = false;
    this.particleMesh.count = 0;
  }

  public setMissionSetpiece(missionId: string): void {
    while (this.setpieceGroup.children.length > 0) {
      const ch = this.setpieceGroup.children[0];
      this.setpieceGroup.remove(ch);
      disposeObject3D(ch);
    }
    if (missionId === 'm1_rust_and_debt') {
      // Multi-section fractured Concord salvage hauler with exposed glowing reactor ribs & distress beacon!
      const tex = getProceduralTextures();
      const grp = new THREE.Group();
      const hullMat = new THREE.MeshStandardMaterial({ map: tex.hullRust, metalness: 0.56, roughness: 0.66 });
      const ribMat = new THREE.MeshStandardMaterial({ color: 0x222938, metalness: 0.82, roughness: 0.38 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff });
      const alertMat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });

      const bow = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.2, 4.0), hullMat);
      bow.position.set(-2.4, 0, 0);
      const stern = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.0, 3.6), hullMat);
      stern.position.set(5.2, -0.4, 1.1);
      stern.rotation.set(0.08, -0.26, -0.05);
      grp.add(bow, stern);

      for (let i = 0; i < 4; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 3.0), ribMat);
        rib.position.set(0.8 + i * 0.9, 0.1, 0.3);
        grp.add(rib);
      }
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 0), glowMat);
      core.position.set(2.0, 1.35, 0.3);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.5, 6), ribMat);
      mast.position.set(-4.2, 1.6, -1.2);
      mast.rotation.z = 0.28;
      const blink = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), alertMat);
      blink.position.set(-4.7, 3.2, -1.2);
      grp.add(core, mast, blink);
      grp.position.set(-16, -2.5, -14);
      grp.rotation.set(0.14, 0.52, -0.1);
      this.setpieceGroup.add(grp);
    } else if (missionId === 'm4_shatter_the_net') {
      // Halo Lock Central Spire Emitter Dome!
      const dome = new THREE.Mesh(
        new THREE.TorusGeometry(9.5, 0.35, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0x9b6bff, transparent: true, opacity: 0.32 })
      );
      dome.rotation.x = Math.PI / 2;
      dome.position.set(0, -1.5, 0);
      this.setpieceGroup.add(dome);
    }
  }

  public setObstacles(obstacles: Array<{ x: number; y: number; r: number }>): void {
    for (const o of this.obstacleMeshes) {
      this.hazardGroup.remove(o);
      disposeObject3D(o);
    }
    this.obstacleMeshes = [];
    const tex = getProceduralTextures();
    const isCrucible = this.currentBiome === 'crucible' || this.currentBiome === 'vesper_core';
    const isIce = this.currentBiome === 'ice_ring';
    const map = isCrucible ? tex.asteroidCrucible : isIce ? tex.asteroidIce : tex.asteroidAlloy;
    const veinColor = isCrucible ? 0xff6229 : isIce ? 0x5be8ff : 0xa478ff;

    const rockMat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: tex.hullBump,
      bumpScale: 0.16,
      roughness: isIce ? 0.52 : 0.82,
      metalness: isIce ? 0.22 : 0.38,
      flatShading: true,
    });
    const crystalMat = new THREE.MeshBasicMaterial({ color: veinColor, transparent: true, opacity: 0.85 });

    for (const obs of obstacles) {
      const grp = new THREE.Group();
      const geo = new THREE.IcosahedronGeometry(obs.r, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const n = 0.82 + 0.34 * Math.abs(Math.sin(vx * 2.1 + obs.x) * Math.cos(vz * 2.3 + obs.y));
        pos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
      }
      geo.computeVertexNormals();
      grp.add(new THREE.Mesh(geo, rockMat));

      // Biome-specific accent (ice shard, molten core seam, or Spire relay beacon)
      const accent = new THREE.Mesh(
        isCrucible ? new THREE.DodecahedronGeometry(obs.r * 0.24, 0) : new THREE.OctahedronGeometry(obs.r * 0.24, 0),
        crystalMat
      );
      accent.position.set(obs.r * 0.42, obs.r * 0.3, obs.r * 0.25);
      accent.rotation.set(0.4, 0.8, 0.5);
      grp.add(accent);

      grp.position.set(obs.x, 0, obs.y);
      grp.rotation.set(obs.x * 0.2, obs.y * 0.3, 0);
      this.hazardGroup.add(grp);
      this.obstacleMeshes.push(grp);
    }
  }

  public ensurePlayerVisual(id: string, stats: ComputedShipStats, accentHex?: number): PlayerShipVisual {
    const existing = this.playerVisuals.get(id);
    if (existing && existing.chassisTier === stats.chassisTier && existing.weaponKind === stats.primaryWeapon) {
      return existing;
    }
    if (existing) {
      this.entityGroup.remove(existing.group);
      disposeObject3D(existing.group);
    }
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

      const localRight = -Math.sin(p.angle) * p.vx + Math.cos(p.angle) * p.vy;
      vis.group.rotation.x = THREE.MathUtils.lerp(
        vis.group.rotation.x,
        THREE.MathUtils.clamp(localRight * 0.018, -0.34, 0.34),
        0.18
      );

      for (const rm of vis.radiatorMats) {
        rm.emissiveIntensity = 0.08 + p.heatRatio * p.heatRatio * 3.0;
      }

      const speed = Math.hypot(p.vx, p.vy);
      const flameLen = (p.boosting ? 1.85 : 0.55 + Math.min(1, speed / 22) * 0.72) * (0.9 + Math.random() * 0.2);
      for (const fl of vis.thrusterFlames) fl.scale.set(flameLen, 1, 1);
      for (const tm of vis.thrusterMats) {
        tm.uniforms.uTime.value = this.elapsed;
        tm.uniforms.uBoost.value = p.boosting ? 1.0 : 0.0;
      }

      vis.shieldMat.uniforms.uTime.value = this.elapsed;
      vis.shieldMat.uniforms.uHitPulse.value = p.shieldHitPulse;
      vis.shieldMat.uniforms.uOpacity.value = p.shieldRatio > 0.01 ? 0.055 + p.shieldHitPulse * 0.9 : 0.0;

      if (vis.spinRing) vis.spinRing.rotation.z += dt * (2.4 + p.heatRatio * 3.8);
    }

    for (const [id, vis] of this.playerVisuals.entries()) {
      if (!aliveIds.has(id)) {
        this.entityGroup.remove(vis.group);
        disposeObject3D(vis.group);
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
      bundle.coreMat.emissiveIntensity = e.hitFlash > 0 ? 4.4 : e.primed !== 'none' ? 2.6 : 1.5;
      if (e.primed === 'arc') bundle.coreMat.emissive.setHex(0x9b6bff);
      else if (e.primed === 'thermal') bundle.coreMat.emissive.setHex(0xff5a1f);
      else if (e.hitFlash > 0) bundle.coreMat.emissive.setHex(0xffffff);
      else bundle.coreMat.emissive.copy(bundle.coreMat.color);

      if (bundle.frontShieldMesh) bundle.frontShieldMesh.visible = e.shieldRatio > 0.02;
      if (bundle.spinPart) bundle.spinPart.rotation.y += dt * (e.type.startsWith('boss_') ? 0.65 : 2.1);
    }

    for (const [id, b] of this.enemyVisuals.entries()) {
      if (!present.has(id)) {
        this.entityGroup.remove(b.group);
        b.coreMat.dispose(); // Geometries are shared in cache — ZERO geometry churn!
        this.enemyVisuals.delete(id);
      }
    }
  }

  public syncPylons(pylons: Array<{ id: number; x: number; y: number; hpRatio: number; isPod?: boolean }>): void {
    const present = new Set<number>();
    for (const p of pylons) {
      present.add(p.id);
      let grp = this.pylonMeshes.get(p.id);
      if (!grp) {
        grp = new THREE.Group();
        if (p.isPod) {
          // Bespoke armored hexagonal Boss Shield Petal / Radiator Pod (zero raw cyan square look!)
          const armor = new THREE.Mesh(
            new THREE.CylinderGeometry(1.18, 1.38, 0.85, 6),
            new THREE.MeshStandardMaterial({ color: 0x262d42, metalness: 0.85, roughness: 0.28 })
          );
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(1.52, 0.14, 8, 20),
            new THREE.MeshBasicMaterial({ color: 0xffb84d })
          );
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 0.25;
          const emitter = new THREE.Mesh(
            new THREE.CylinderGeometry(0.52, 0.68, 0.55, 12),
            new THREE.MeshBasicMaterial({ color: 0x3be8ff })
          );
          emitter.position.y = 0.55;
          grp.add(armor, halo, emitter);
        } else {
          const col = new THREE.Mesh(
            new THREE.CylinderGeometry(1.0, 1.3, 3.4, 6),
            new THREE.MeshStandardMaterial({ color: 0x2a3145, metalness: 0.8, roughness: 0.25 })
          );
          const crystal = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.72, 1.65, 6),
            new THREE.MeshBasicMaterial({ color: 0x3be8ff })
          );
          crystal.position.y = 2.0;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 8, 24), new THREE.MeshBasicMaterial({ color: 0x9b6bff }));
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 1.4;
          grp.add(col, crystal, ring);
        }
        this.hazardGroup.add(grp);
        this.pylonMeshes.set(p.id, grp);
      }
      grp.position.set(p.x, 0, p.y);
      grp.rotation.y = this.elapsed * (p.isPod ? 1.5 : 0.8) + p.id;
    }
    for (const [id, g] of this.pylonMeshes.entries()) {
      if (!present.has(id)) {
        this.hazardGroup.remove(g);
        disposeObject3D(g);
        this.pylonMeshes.delete(id);
      }
    }
  }

  public syncPickups(pickups: Array<{ id: number; x: number; y: number; kind: 'scrap' | 'repair' | 'starglass' }>): void {
    const present = new Set<number>();
    const tex = getProceduralTextures();
    for (const pk of pickups) {
      present.add(pk.id);
      let m = this.pickupMeshes.get(pk.id);
      if (!m) {
        const grp = new THREE.Group();
        const col = pk.kind === 'repair' ? 0x34f5a4 : pk.kind === 'starglass' ? 0x3be8ff : 0xffbe4f;
        const body = new THREE.Mesh(
          pk.kind === 'scrap'
            ? new THREE.TorusGeometry(0.36, 0.14, 6, 6)
            : pk.kind === 'repair'
              ? new THREE.CylinderGeometry(0.36, 0.36, 0.22, 6)
              : new THREE.IcosahedronGeometry(0.48, 0),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: new THREE.Color(col),
            emissiveIntensity: 0.75,
            metalness: 0.65,
            roughness: 0.25,
          })
        );
        body.rotation.x = Math.PI * 0.35;
        const glow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.55, 1.55),
          new THREE.MeshBasicMaterial({
            map: tex.glowSprite,
            color: col,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = -0.15;
        grp.add(body, glow);
        this.entityGroup.add(grp);
        this.pickupMeshes.set(pk.id, grp);
        m = grp;
      }
      m.position.set(pk.x, 0.38 + Math.sin(this.elapsed * 5 + pk.id) * 0.2, pk.y);
      m.children[0].rotation.y = this.elapsed * 2.8 + pk.id;
    }
    for (const [id, m] of this.pickupMeshes.entries()) {
      if (!present.has(id)) {
        this.entityGroup.remove(m);
        disposeObject3D(m);
        this.pickupMeshes.delete(id);
      }
    }
  }

  public syncProjectiles(projectiles: Array<{ x: number; y: number; angle: number; scale: number; color: number }>): void {
    const count = Math.min(projectiles.length, MAX_PROJECTILE_INSTANCES);
    this.projectileMesh.count = count;
    for (let i = 0; i < count; i++) {
      const p = projectiles[i];
      this.dummy.position.set(p.x, 0.22, p.y);
      this.dummy.rotation.set(0, -p.angle, 0);
      this.dummy.scale.set(p.scale * 1.15, 1, p.scale * 0.95);
      this.dummy.updateMatrix();
      this.projectileMesh.setMatrixAt(i, this.dummy.matrix);
      this.projectileMesh.setColorAt(i, this.tmpColor.setHex(p.color));
    }
    this.projectileMesh.instanceMatrix.needsUpdate = true;
    if (this.projectileMesh.instanceColor) this.projectileMesh.instanceColor.needsUpdate = true;
  }

  public clearBeams(): void {
    for (const slot of this.beamPool) slot.mesh.visible = false;
  }

  public setBeams(
    beams: Array<{ ax: number; ay: number; bx: number; by: number; width: number; color: number; opacity?: number }>
  ): void {
    let used = 0;
    for (const b of beams) {
      if (used >= BEAM_POOL_SIZE) break;
      const dx = b.bx - b.ax;
      const dy = b.by - b.ay;
      const len = Math.hypot(dx, dy);
      if (len < 0.1) continue;
      const slot = this.beamPool[used++];
      slot.mesh.visible = true;
      slot.mesh.position.set((b.ax + b.bx) * 0.5, 0.28, (b.ay + b.by) * 0.5);
      slot.mesh.rotation.y = -Math.atan2(dy, dx);
      slot.mesh.scale.set(len, 1, b.width * 1.65);
      slot.mat.uniforms.uColor.value.setHex(b.color);
      slot.mat.uniforms.uOpacity.value = b.opacity ?? 0.9;
    }
    for (let i = used; i < BEAM_POOL_SIZE; i++) this.beamPool[i].mesh.visible = false;
  }

  private setupShockRingPool(): void {
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0x3be8ff) },
          uProgress: { value: 0.0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uProgress;
          varying vec2 vUv;
          void main() {
            float r = length((vUv - 0.5) * 2.0);
            float edge = mix(0.22, 0.96, uProgress);
            float rim = exp(-pow((r - edge) * 22.0, 2.0));
            float fade = (1.0 - uProgress) * (1.0 - uProgress);
            float alpha = rim * fade * 0.52;
            if (alpha < 0.015) discard;
            vec3 col = uColor * (1.15 + rim * 0.45) + vec3(1.0) * rim * 0.35;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
          }
        `,
      });
      const mesh = new THREE.Mesh(this.shockRingUnitGeo, mat);
      mesh.visible = false;
      this.ringGroup.add(mesh);
      this.shockRings.push({ active: false, mesh, mat, life: 0, maxLife: 0.4 });
    }
  }

  /**
   * Zero-GC Pooled feathered radial energy shockwave shader!
   */
  public spawnShockRing(x: number, y: number, colorHex: number, maxRadius = 10, duration = 0.42): void {
    let slot = this.shockRings.find((r) => !r.active);
    if (!slot) slot = this.shockRings[0];
    slot.active = true;
    slot.life = duration;
    slot.maxLife = duration;
    slot.mat.uniforms.uColor.value.setHex(colorHex);
    slot.mat.uniforms.uProgress.value = 0.0;
    slot.mesh.position.set(x, 0.3, y);
    slot.mesh.scale.set(maxRadius, 1, maxRadius);
    slot.mesh.visible = true;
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
    const budget =
      this.quality === 'low' ? Math.ceil(count * 0.4) : this.quality === 'medium' ? Math.ceil(count * 0.7) : count;
    for (let i = 0; i < budget; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.activeParticleLimit;
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x;
      p.y = 0.25 + (Math.random() - 0.5) * 0.35;
      p.z = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = (Math.random() - 0.35) * spd * 0.25;
      p.vz = Math.sin(ang) * spd;
      p.maxLife = life * (0.65 + Math.random() * 0.7);
      p.life = p.maxLife;
      p.size = size * (0.55 + Math.random() * 0.9);
      p.color.setHex(colorHex);
    }
  }

  public triggerShake(amount: number, settingMult: number): void {
    this.shakeMag = Math.max(this.shakeMag, amount * settingMult);
  }

  public triggerShockwave(worldX: number, worldY: number, strength = 0.045, ringColor = 0x3be8ff): void {
    this.spawnShockRing(worldX, worldY, ringColor, 9 + strength * 130, 0.44);
    if (!this.shockwavePass) return;
    this.tmpVec3.set(worldX, 0, worldY).project(this.camera);
    this.shockwavePass.uniforms.uCenter.value.set((this.tmpVec3.x + 1) * 0.5, (this.tmpVec3.y + 1) * 0.5);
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
    this.tmpVec2.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.tmpVec2, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit);
    if (!hit) return { x: this.camTargetX, y: this.camTargetZ };
    return { x: hit.x, y: hit.z };
  }

  public worldToScreen(worldX: number, worldY: number): { x: number; y: number; visible: boolean } {
    this.tmpVec3.set(worldX, 0.3, worldY).project(this.camera);
    return {
      x: (this.tmpVec3.x * 0.5 + 0.5) * window.innerWidth,
      y: (-this.tmpVec3.y * 0.5 + 0.5) * window.innerHeight,
      visible: this.tmpVec3.z < 1,
    };
  }

  public updateAndRender(dt: number, focusX = 0, focusZ = 0, camHeight = 46): void {
    this.elapsed += dt;

    if (this.viewMode === 'hangar') {
      if (!this.hangarDragging) this.hangarTargetRot += dt * 0.16;
      this.hangarRot = THREE.MathUtils.lerp(this.hangarRot, this.hangarTargetRot, Math.min(1, dt * 8));
      const tierZoom = this.hangarShipVisual?.chassisTier === 3 ? 4.35 : this.hangarShipVisual?.chassisTier === 2 ? 1.4 : 0;
      const dist = (window.innerWidth < 720 ? 11.4 : 10.2) + tierZoom;
      const lookY = this.dialogueFraming ? -0.95 : 0.3;
      this.camera.position.set(Math.cos(this.hangarRot) * dist, 4.15 + tierZoom * 0.36, Math.sin(this.hangarRot) * dist);
      this.camera.lookAt(0, lookY, 0);
      if (this.hangarShipVisual) {
        this.hangarShipVisual.group.position.y = 0.35 + Math.sin(this.elapsed * 1.5) * 0.08;
        if (this.hangarShipVisual.spinRing) this.hangarShipVisual.spinRing.rotation.z += dt * 1.4;
        for (const tm of this.hangarShipVisual.thrusterMats) tm.uniforms.uTime.value = this.elapsed;
      }
      // Float Pippin cleanly in the open upper-right bay sky (100% clear of both side cards AND ship hull!)
      if (this.hangarPippin && this.hangarPippin.visible) {
        const pa = this.hangarRot - 0.36 + Math.sin(this.elapsed * 0.65) * 0.08;
        const pRad = 3.25 + tierZoom * 0.35;
        this.hangarPippin.position.set(
          Math.cos(pa) * pRad,
          2.25 + Math.sin(this.elapsed * 3.0) * 0.14,
          Math.sin(pa) * pRad
        );
        this.hangarPippin.lookAt(this.camera.position.x, 2.25, this.camera.position.z);
        this.hangarPippin.rotateY(-Math.PI / 2);
      }
      for (let i = 0; i < this.hangarArms.length; i++) {
        this.hangarArms[i].rotation.x = Math.sin(this.elapsed * 0.7 + i * 2) * 0.14;
      }
      if (this.hangarSparks) this.hangarSparks.rotation.y += dt * 0.035;

      // Update hangar module-install welding spark burst!
      if (this.hangarWeldPoints && this.hangarWeldBurst.length > 0) {
        const attr = this.hangarWeldPoints.geometry.attributes.position as THREE.BufferAttribute;
        let alive = 0;
        for (let i = 0; i < this.hangarWeldBurst.length; i++) {
          const sp = this.hangarWeldBurst[i];
          sp.life -= dt;
          if (sp.life > 0) {
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.z += sp.vz * dt;
            sp.vy -= 9.5 * dt;
            attr.setXYZ(i, sp.x, sp.y, sp.z);
            alive++;
          } else {
            attr.setXYZ(i, 0, -99, 0);
          }
        }
        attr.needsUpdate = true;
        this.hangarWeldPoints.visible = alive > 0;
        if (alive === 0) this.hangarWeldBurst = [];
      }
    } else {
      this.camTargetX = THREE.MathUtils.lerp(this.camTargetX, focusX, Math.min(1, dt * 7.5));
      this.camTargetZ = THREE.MathUtils.lerp(this.camTargetZ, focusZ, Math.min(1, dt * 7.5));

      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sz = (Math.random() - 0.5) * this.shakeMag;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 4.8);

      this.camera.position.set(this.camTargetX + sx, camHeight, this.camTargetZ + camHeight * 0.28 + sz);
      this.camera.lookAt(this.camTargetX + sx * 0.3, 0, this.camTargetZ + sz * 0.3);

      this.backdropMesh.position.set(this.camTargetX, -22, this.camTargetZ);
      this.backdropMat.uniforms.uTime.value = this.elapsed;
      this.backdropMat.uniforms.uCamOffset.value.set(this.camTargetX, this.camTargetZ);

      // Gentle parallax drift of deep megastructures
      this.parallaxGroup.position.set(this.camTargetX * 0.35, 0, this.camTargetZ * 0.35);

      // Live animated hero ship & Pippin flyby clearly framed in the upper sky above the Title overlay!
      if (this.viewMode === 'title' && this.titleShipVisual) {
        const isPortrait = window.innerWidth < window.innerHeight;
        const sx = this.camTargetX - (isPortrait ? 0.6 : 2.2) + Math.sin(this.elapsed * 0.55) * (isPortrait ? 1.8 : 3.2);
        const sz = this.camTargetZ - (isPortrait ? 24.5 : 17.6) + Math.cos(this.elapsed * 0.45) * 0.9;
        this.titleShipVisual.group.position.set(sx, 2.8, sz);
        this.titleShipVisual.group.rotation.set(Math.sin(this.elapsed * 0.9) * 0.14, 0.08, 0);
        for (const fl of this.titleShipVisual.thrusterFlames) fl.scale.set(1.25 + Math.sin(this.elapsed * 16) * 0.18, 1, 1);
        for (const tm of this.titleShipVisual.thrusterMats) tm.uniforms.uTime.value = this.elapsed;
        if (this.titleShipVisual.spinRing) this.titleShipVisual.spinRing.rotation.z += dt * 1.8;
        if (this.titlePippin) {
          // Offset Pippin cleanly ahead-right of Cinder-0, 100% clear of the orange thruster exhaust!
          this.titlePippin.position.set(sx + 4.9, 3.1 + Math.sin(this.elapsed * 3.2) * 0.28, sz - 0.6);
          this.titlePippin.rotation.y = 0.38;
        }
      }

      for (let i = 0; i < this.shockRings.length; i++) {
        const r = this.shockRings[i];
        if (!r.active) continue;
        r.life -= dt;
        if (r.life <= 0) {
          r.active = false;
          r.mesh.visible = false;
          continue;
        }
        r.mat.uniforms.uProgress.value = 1 - r.life / r.maxLife;
      }

      // Compact active-slot particle upload (zero wasted uploads when idle!)
      let activeOut = 0;
      for (let i = 0; i < this.activeParticleLimit; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 0.93;
        p.vz *= 0.93;
        const ratio = p.life / p.maxLife;
        const spd = Math.hypot(p.vx, p.vz);
        const streakLen = p.size * (0.65 + Math.min(2.6, spd * 0.14)) * ratio;
        const streakW = p.size * 0.72 * ratio;
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(0, -Math.atan2(p.vz, p.vx), 0);
        this.dummy.scale.set(streakLen, 1, streakW);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(activeOut, this.dummy.matrix);
        this.particleMesh.setColorAt(activeOut, p.color);
        activeOut++;
      }
      this.particleMesh.count = activeOut;
      if (activeOut > 0) {
        this.particleMesh.instanceMatrix.needsUpdate = true;
        if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
      }

      if (this.dustMesh.visible) {
        for (let i = 0; i < MAX_STAR_DUST; i++) {
          const d = this.dustOffsets[i];
          this.dummy.position.set(
            d.x + Math.sin(this.elapsed * d.speed + i) * 1.1,
            d.y,
            d.z + Math.cos(this.elapsed * d.speed * 0.8 + i) * 1.1
          );
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.setScalar(d.s);
          this.dummy.updateMatrix();
          this.dustMesh.setMatrixAt(i, this.dummy.matrix);
        }
        this.dustMesh.instanceMatrix.needsUpdate = true;
      }

      if (this.shockwavePass) {
        if (this.shockProgress < 1.0) this.shockProgress = Math.min(1.0, this.shockProgress + dt * 2.1);
        else this.shockStrength = 0;
        this.shockwavePass.uniforms.uProgress.value = this.shockProgress;
        this.shockwavePass.uniforms.uStrength.value = this.shockStrength;
      }
    }

    if (this.composer && this.quality !== 'low') this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
