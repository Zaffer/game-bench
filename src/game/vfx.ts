import * as THREE from 'three/webgpu';
import type { WeatherType } from '../config/operations';
import { createShockwaveMaterial } from '../engine/renderer';

interface SparkSlot {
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
  gravity: number;
  r: number;
  g: number;
  b: number;
}

interface PuffSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startSize: number;
  endSize: number;
  isFire: boolean;
  baseHex: number;
}

interface ShellSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
}

interface ShockwaveRing {
  active: boolean;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicNodeMaterial;
  uOpacity: { value: number };
  uColor: { value: THREE.Color };
  age: number;
  duration: number;
  maxRadius: number;
}

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
}

interface FlashSlot {
  active: boolean;
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

interface CoreBlastSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

interface DropBeamSlot {
  active: boolean;
  x: number;
  z: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

function createSoftCloudTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  // Multi-lobe turbulent fire/smoke puff (organic ragged silhouette — NEVER a flat circular bubble!)
  const lobes: Array<[number, number, number, number]> = [
    [64, 64, 34, 0.95],
    [46, 54, 28, 0.72],
    [82, 58, 26, 0.7],
    [56, 80, 26, 0.68],
    [76, 76, 24, 0.65],
    [62, 42, 22, 0.6],
  ];
  for (const [cx, cy, rad, alpha] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, rad);
    g.addColorStop(0.0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.55, `rgba(255,255,255,${(alpha * 0.52).toFixed(2)})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createScorchTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(10, 9, 8, 0.85)');
  g.addColorStop(0.5, 'rgba(18, 15, 13, 0.52)');
  g.addColorStop(0.82, 'rgba(28, 22, 18, 0.14)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class VfxSystem {
  private scene: THREE.Scene;

  // 1. Pooled glowing metallic sparks (1 InstancedMesh)
  private readonly maxSparks = 200;
  private sparks: SparkSlot[] = [];
  private sparkMesh: THREE.InstancedMesh;
  private sparkCursor = 0;

  // 2. Pooled soft volumetric fire & smoke puffs — 2 InstancedMeshes (fire additive + smoke normal)
  // Replaces 56 separate SpriteMaterials -> eliminates 56 shader/UBO bindings & 400ms boot hitch!
  private readonly maxPuffs = 48;
  private puffs: PuffSlot[] = [];
  private puffCursor = 0;
  private firePuffMesh: THREE.InstancedMesh;
  private smokePuffMesh: THREE.InstancedMesh;
  private cloudTex: THREE.CanvasTexture;

  // 3. Pooled tumbling brass shell casings (1 InstancedMesh)
  private readonly maxShells = 80;
  private shells: ShellSlot[] = [];
  private shellMesh: THREE.InstancedMesh;
  private shellCursor = 0;

  // 4. Pooled blast scorch decals (1 SINGLE InstancedMesh instead of 42 separate Mesh objects!)
  private readonly maxScorches = 42;
  private scorchMesh: THREE.InstancedMesh;
  private scorchCount = 0;
  private scorchCursor = 0;
  private scorchTex: THREE.CanvasTexture;

  // 4b. Pooled Additive Dynamic Ground Illumination Flashes (muzzle flashes & explosions cast warm light on terrain!)
  private readonly maxFlashes = 16;
  private flashes: FlashSlot[] = [];
  private flashCursor = 0;
  private flashMesh: THREE.InstancedMesh;

  // 4c. Pooled 3D Incandescent Explosion Core Spheres (4-stage volumetric blast punch!)
  private readonly maxCores = 10;
  private cores: CoreBlastSlot[] = [];
  private coreCursor = 0;
  private coreMesh: THREE.InstancedMesh;

  // 4d. Pooled Orbital Drop-Pod Energy Beams (Sentry & Resupply orbital drop streaks!)
  private readonly maxBeams = 4;
  private beams: DropBeamSlot[] = [];
  private beamCursor = 0;
  private beamMesh: THREE.InstancedMesh;

  // 5. Pre-allocated Pooled TSL Shockwave Rings (12 rings created at boot — ZERO mid-frame shader compiles!)
  private readonly maxShockwaves = 12;
  private shockwaves: ShockwaveRing[] = [];
  private shockCursor = 0;
  private shockGeo = new THREE.PlaneGeometry(2, 2);

  // 5b. Reusable Dynamic 3D Explosion PointLight (casts real specular/diffuse light on containers & bosses!)
  private explosionLight: THREE.PointLight;
  private explosionLightLife = 0;
  private explosionLightMaxLife = 0.32;
  public enableDynamicLights = true;

  // 6. Lightweight Weather InstancedMesh
  private readonly weatherCount = 110;
  private weatherMesh: THREE.InstancedMesh;
  private weatherItems: WeatherParticle[] = [];
  private weatherType: WeatherType = 'dust';
  private weatherFrameSkip = 0;

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpColor2 = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.cloudTex = createSoftCloudTexture();
    this.scorchTex = createScorchTexture();

    // 1. Sparks
    const pGeo = new THREE.BoxGeometry(0.12, 0.12, 0.42);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sparkMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxSparks);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.count = 0;
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparks.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1, size: 0.5, gravity: 14, r: 1, g: 1, b: 1,
      });
    }
    this.scene.add(this.sparkMesh);

    // 2. Soft Fire & Smoke Instanced Billboard Quads (2 draw calls total instead of 56 Sprites!)
    const quadGeo = new THREE.PlaneGeometry(1, 1);
    const fireMat = new THREE.MeshBasicMaterial({
      map: this.cloudTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const smokeMat = new THREE.MeshBasicMaterial({
      map: this.cloudTex,
      color: 0x1a1816,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.firePuffMesh = new THREE.InstancedMesh(quadGeo, fireMat, this.maxPuffs);
    this.firePuffMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.firePuffMesh.frustumCulled = false;
    this.firePuffMesh.count = 0;

    this.smokePuffMesh = new THREE.InstancedMesh(quadGeo, smokeMat, this.maxPuffs);
    this.smokePuffMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokePuffMesh.frustumCulled = false;
    this.smokePuffMesh.count = 0;

    for (let i = 0; i < this.maxPuffs; i++) {
      this.puffs.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1, startSize: 1, endSize: 3, isFire: false, baseHex: 0xff8822,
      });
    }
    this.scene.add(this.firePuffMesh, this.smokePuffMesh);

    // 3. Brass shell casings
    const sGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.13, 5);
    const sMat = new THREE.MeshStandardMaterial({ color: 0xedb847, metalness: 0.85, roughness: 0.22 });
    this.shellMesh = new THREE.InstancedMesh(sGeo, sMat, this.maxShells);
    this.shellMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shellMesh.frustumCulled = false;
    this.shellMesh.count = 0;
    for (let i = 0; i < this.maxShells; i++) {
      this.shells.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, life: 0,
      });
    }
    this.scene.add(this.shellMesh);

    // 4. Scorch Decals (1 single InstancedMesh!)
    const scorchGeo = new THREE.PlaneGeometry(2, 2);
    scorchGeo.rotateX(-Math.PI / 2);
    const scorchMat = new THREE.MeshBasicMaterial({
      map: this.scorchTex,
      transparent: true,
      depthWrite: false,
    });
    this.scorchMesh = new THREE.InstancedMesh(scorchGeo, scorchMat, this.maxScorches);
    this.scorchMesh.frustumCulled = false;
    this.scorchMesh.count = 0;
    this.scene.add(this.scorchMesh);

    // 4b. Additive Dynamic Ground Flash Pools (lights up nearby sand/containers on blasts & muzzle flashes!)
    const flashGeo = new THREE.PlaneGeometry(2, 2);
    flashGeo.rotateX(-Math.PI / 2);
    const flashMat = new THREE.MeshBasicMaterial({
      map: this.cloudTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.flashMesh = new THREE.InstancedMesh(flashGeo, flashMat, this.maxFlashes);
    this.flashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flashMesh.frustumCulled = false;
    this.flashMesh.count = 0;
    for (let i = 0; i < this.maxFlashes; i++) {
      this.flashes.push({ active: false, x: 0, z: 0, radius: 2, life: 0, maxLife: 0.2, colorHex: 0xffaa44 });
    }
    this.scene.add(this.flashMesh);

    // 4c. Blazing 3D Explosion Core Spheres
    const coreGeo = new THREE.IcosahedronGeometry(1, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coreMesh = new THREE.InstancedMesh(coreGeo, coreMat, this.maxCores);
    this.coreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coreMesh.frustumCulled = false;
    this.coreMesh.count = 0;
    for (let i = 0; i < this.maxCores; i++) {
      this.cores.push({ active: false, x: 0, y: 0, z: 0, maxRadius: 2, life: 0, maxLife: 0.22, colorHex: 0xffe488 });
    }
    this.scene.add(this.coreMesh);

    // 4d. Orbital Drop-Pod Sky Beams
    const beamGeo = new THREE.CylinderGeometry(0.45, 0.85, 22, 10, 1, true);
    beamGeo.translate(0, 11, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.InstancedMesh(beamGeo, beamMat, this.maxBeams);
    this.beamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beamMesh.frustumCulled = false;
    this.beamMesh.count = 0;
    for (let i = 0; i < this.maxBeams; i++) {
      this.beams.push({ active: false, x: 0, z: 0, life: 0, maxLife: 0.45, colorHex: 0x38e2ff });
    }
    this.scene.add(this.beamMesh);

    // 5. Pre-allocate Shockwave Ring Pool at boot (ZERO mid-combat shader compilation!)
    for (let i = 0; i < this.maxShockwaves; i++) {
      const { material, uOpacity, uColor } = createShockwaveMaterial(0xff6b22);
      const mesh = new THREE.Mesh(this.shockGeo, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({
        active: false,
        mesh,
        material,
        uOpacity,
        uColor,
        age: 0,
        duration: 0.42,
        maxRadius: 4,
      });
    }

    // 5b. Reusable Explosion PointLight (kept visible=true always, intensity=0 when idle -> ZERO mid-combat shader recompiles!)
    this.explosionLight = new THREE.PointLight(0xff8c33, 0, 22, 1.8);
    this.explosionLight.position.set(0, -50, 0);
    this.explosionLight.visible = true;
    this.scene.add(this.explosionLight);

    // 5. Weather
    const wGeo = new THREE.BoxGeometry(0.03, 0.42, 0.03);
    const wMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.InstancedMesh(wGeo, wMat, this.weatherCount);
    this.weatherMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.weatherMesh.frustumCulled = false;
    for (let i = 0; i < this.weatherCount; i++) {
      this.weatherItems.push({
        x: (Math.random() - 0.5) * 64,
        y: Math.random() * 18,
        z: (Math.random() - 0.5) * 52,
      });
    }
    this.scene.add(this.weatherMesh);
  }

  public setWeather(type: WeatherType): void {
    this.weatherType = type;
    const mat = this.weatherMesh.material as THREE.MeshBasicMaterial;
    if (type === 'rain') {
      mat.color.setHex(0x9ad0ff);
      mat.opacity = 0.25;
    } else if (type === 'snow') {
      mat.color.setHex(0xf4faff);
      mat.opacity = 0.52;
    } else if (type === 'embers') {
      mat.color.setHex(0xff842b);
      mat.opacity = 0.68;
    } else if (type === 'ash') {
      mat.color.setHex(0xb4ada6);
      mat.opacity = 0.34;
    } else {
      mat.color.setHex(0xe8c48e);
      mat.opacity = 0.24;
    }
  }

  public clearTransient(): void {
    for (const s of this.sparks) s.active = false;
    this.sparkMesh.count = 0;
    for (const p of this.puffs) p.active = false;
    this.firePuffMesh.count = 0;
    this.smokePuffMesh.count = 0;
    for (const sh of this.shells) sh.active = false;
    this.shellMesh.count = 0;
    this.scorchCount = 0;
    this.scorchCursor = 0;
    this.scorchMesh.count = 0;
    for (const f of this.flashes) f.active = false;
    this.flashMesh.count = 0;
    for (const c of this.cores) c.active = false;
    this.coreMesh.count = 0;
    for (const b of this.beams) b.active = false;
    this.beamMesh.count = 0;
    for (const r of this.shockwaves) {
      r.active = false;
      r.mesh.visible = false;
    }
    this.explosionLightLife = 0;
    this.explosionLight.intensity = 0;
    this.explosionLight.position.set(0, -50, 0);
  }

  public spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    hexColor: number, size = 0.6, maxLife = 0.38, gravity = 14
  ): void {
    const slot = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
    slot.active = true;
    slot.x = x; slot.y = y; slot.z = z;
    slot.vx = vx; slot.vy = vy; slot.vz = vz;
    slot.life = maxLife; slot.maxLife = maxLife;
    slot.size = size; slot.gravity = gravity;
    this.tmpColor.setHex(hexColor);
    slot.r = this.tmpColor.r; slot.g = this.tmpColor.g; slot.b = this.tmpColor.b;
  }

  private spawnSoftPuff(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    startSize: number, endSize: number, maxLife: number, isFire: boolean, baseHex: number
  ): void {
    const slot = this.puffs[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % this.maxPuffs;
    slot.active = true;
    slot.x = x; slot.y = y; slot.z = z;
    slot.vx = vx; slot.vy = vy; slot.vz = vz;
    slot.life = maxLife; slot.maxLife = maxLife;
    slot.startSize = startSize; slot.endSize = endSize;
    slot.isFire = isFire; slot.baseHex = baseHex;
  }

  public spawnShellCasing(x: number, y: number, z: number, rightX: number, rightZ: number): void {
    const slot = this.shells[this.shellCursor];
    this.shellCursor = (this.shellCursor + 1) % this.maxShells;
    const speed = 2.6 + Math.random() * 1.8;
    slot.active = true;
    slot.x = x; slot.y = y; slot.z = z;
    slot.vx = rightX * speed + (Math.random() - 0.5) * 1.1;
    slot.vy = 2.8 + Math.random() * 1.6;
    slot.vz = rightZ * speed + (Math.random() - 0.5) * 1.1;
    slot.rx = Math.random() * 6; slot.ry = Math.random() * 6; slot.rz = Math.random() * 6;
    slot.life = 3.8;
  }

  public spawnImpactSparks(x: number, y: number, z: number, hexColor = 0xffcf66, count = 6): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 8.5;
      this.spawnParticle(
        x, y, z, Math.cos(a) * spd, 2.5 + Math.random() * 5.2, Math.sin(a) * spd,
        hexColor, 0.55 + Math.random() * 0.45, 0.2 + Math.random() * 0.16, 18
      );
    }
  }

  public spawnGroundFlash(x: number, z: number, radius = 3.2, colorHex = 0xffb855, duration = 0.14): void {
    const slot = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.maxFlashes;
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.radius = radius;
    slot.life = duration;
    slot.maxLife = duration;
    slot.colorHex = colorHex;
  }

  public spawnDamageSmoke(x: number, y: number, z: number): void {
    this.spawnSoftPuff(
      x + (Math.random() - 0.5) * 0.9,
      y,
      z + (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 1.2,
      2.6 + Math.random() * 1.4,
      (Math.random() - 0.5) * 1.2,
      0.85,
      2.6,
      0.95,
      false,
      0x1e1c1a
    );
    if (Math.random() < 0.5) {
      this.spawnParticle(
        x, y + 0.2, z,
        (Math.random() - 0.5) * 4, 3.5 + Math.random() * 3, (Math.random() - 0.5) * 4,
        0xff8c28, 0.55, 0.3, 14
      );
    }
  }

  public stampScorch(x: number, z: number, radius: number): void {
    const idx = this.scorchCursor;
    this.scorchCursor = (this.scorchCursor + 1) % this.maxScorches;
    this.scorchCount = Math.min(this.maxScorches, this.scorchCount + 1);
    this.dummy.position.set(x, 0.032 + (idx % 5) * 0.002, z);
    this.dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    this.dummy.scale.setScalar(radius * 0.68);
    this.dummy.updateMatrix();
    this.scorchMesh.setMatrixAt(idx, this.dummy.matrix);
    this.scorchMesh.count = this.scorchCount;
    this.scorchMesh.instanceMatrix.needsUpdate = true;
  }

  public spawnDropBeam(x: number, z: number, colorHex = 0x38e2ff): void {
    const slot = this.beams[this.beamCursor];
    this.beamCursor = (this.beamCursor + 1) % this.maxBeams;
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.life = 0.48;
    slot.maxLife = 0.48;
    slot.colorHex = colorHex;
  }

  public spawnExplosion(x: number, y: number, z: number, radius = 4.0, colorHex = 0xff6b22, isDeploy = false): void {
    // Stage 1: Tight Blazing Golden-Orange Core (stays rich amber under HDR bloom — never clips to pure white!)
    const cSlot = this.cores[this.coreCursor];
    this.coreCursor = (this.coreCursor + 1) % this.maxCores;
    cSlot.active = true;
    cSlot.x = x;
    cSlot.y = Math.max(0.65, y + 0.45);
    cSlot.z = z;
    cSlot.maxRadius = isDeploy ? radius * 0.2 : radius * 0.25;
    cSlot.maxLife = isDeploy ? 0.14 : 0.2;
    cSlot.life = cSlot.maxLife;
    cSlot.colorHex = isDeploy ? colorHex : 0xe84800;

    // Dynamic 3D PointLight illuminates nearby containers, Humvees & bosses on hardware GPU!
    if (this.enableDynamicLights) {
      this.explosionLight.color.setHex(colorHex);
      this.explosionLight.position.set(x, Math.max(1.8, y + 1.4), z);
      this.explosionLight.intensity = isDeploy ? 28 : Math.min(72, radius * 13);
      this.explosionLight.visible = true;
      this.explosionLightMaxLife = isDeploy ? 0.24 : 0.38;
      this.explosionLightLife = this.explosionLightMaxLife;
    }
    // Warm subtle ground bounce light
    if (!isDeploy) {
      this.spawnGroundFlash(x, z, radius * 1.35, colorHex, 0.24);
    }

    // Stage 2: Clustered Fiery Orange-Crimson Plumes (capped count & scale so HDR bloom NEVER washes to white cotton!)
    const firePalette = isDeploy ? [colorHex, 0x38d9ff] : [0xe64500, 0xc82200, 0xf27d10];
    const fireCount = isDeploy ? 3 : Math.min(6, Math.max(4, Math.round(radius * 1.15)));
    for (let i = 0; i < fireCount; i++) {
      const a = (i / fireCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = (0.35 + Math.random() * 0.75) * radius * 0.85;
      const fCol = firePalette[i % firePalette.length];
      this.spawnSoftPuff(
        x + Math.cos(a) * radius * 0.25,
        y + 0.5 + Math.random() * 0.4,
        z + Math.sin(a) * radius * 0.25,
        Math.cos(a) * spd,
        2.2 + Math.random() * 2.4,
        Math.sin(a) * spd,
        radius * (0.28 + Math.random() * 0.14),
        radius * (0.72 + Math.random() * 0.22),
        0.38 + Math.random() * 0.15,
        true,
        fCol
      );
    }

    // Stage 3: Translucent Dark Charcoal Soot Smoke (keeps combat sightlines & reticle 100% legible!)
    if (!isDeploy) {
      const smokeCount = Math.min(5, Math.max(3, Math.round(radius * 0.85)));
      for (let i = 0; i < smokeCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (0.32 + Math.random() * 0.65) * radius * 0.75;
        this.spawnSoftPuff(
          x + (Math.random() - 0.5) * radius * 0.55,
          y + 0.9 + Math.random() * 0.45,
          z + (Math.random() - 0.5) * radius * 0.55,
          Math.cos(a) * spd,
          2.8 + Math.random() * 1.8,
          Math.sin(a) * spd,
          radius * 0.36,
          radius * 1.05,
          0.92 + Math.random() * 0.28,
          false,
          0x161412
        );
      }
      this.stampScorch(x, z, radius);
    }

    const sparkCount = Math.min(24, Math.round(12 + radius * 2.5));
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.55 + Math.random() * 1.05) * radius * 3.2;
      this.spawnParticle(
        x, y + 0.55, z, Math.cos(a) * spd, 5.0 + Math.random() * 8.2, Math.sin(a) * spd,
        i % 3 === 0 ? 0xffeb8c : i % 3 === 1 ? 0xff7b1c : colorHex, 0.92, 0.34 + Math.random() * 0.24, 16
      );
    }

    // Pooled TSL Shockwave Ring (zero runtime allocation / zero shader compile!)
    const sw = this.shockwaves[this.shockCursor];
    this.shockCursor = (this.shockCursor + 1) % this.maxShockwaves;
    sw.active = true;
    sw.age = 0;
    sw.duration = 0.42;
    sw.maxRadius = radius * 1.38;
    sw.uColor.value.setHex(colorHex);
    sw.uOpacity.value = 1.0;
    sw.mesh.position.set(x, 0.12, z);
    sw.mesh.scale.setScalar(0.5);
    sw.mesh.visible = true;
  }

  public update(dt: number, focusX: number, focusZ: number, cameraQuat?: THREE.Quaternion): void {
    // 1. Sparks
    let activeSparks = 0;
    for (let i = 0; i < this.maxSparks; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08; p.vy *= -0.35; p.vx *= 0.72; p.vz *= 0.72;
      }
      const fade = Math.max(0.15, p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
      this.dummy.scale.set(p.size * fade, p.size * fade, p.size * (0.8 + fade));
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(activeSparks, this.dummy.matrix);
      this.tmpColor.setRGB(p.r, p.g, p.b);
      this.sparkMesh.setColorAt(activeSparks, this.tmpColor);
      activeSparks++;
    }
    if (activeSparks > 0 || this.sparkMesh.count !== 0) {
      this.sparkMesh.count = activeSparks;
      if (activeSparks > 0) {
        this.sparkMesh.instanceMatrix.needsUpdate = true;
        if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
      }
    }

    // 2. Instanced Soft Volumetric Fire & Smoke Billboards
    let activeFire = 0;
    let activeSmoke = 0;
    for (let i = 0; i < this.maxPuffs; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.x += p.vx * dt * (1 - t * 0.6);
      p.y += p.vy * dt;
      p.z += p.vz * dt * (1 - t * 0.6);
      const sz = (p.startSize + (p.endSize - p.startSize) * (1 - (1 - t) * (1 - t))) * (1 - t * 0.35);

      this.dummy.position.set(p.x, p.y, p.z);
      if (cameraQuat) this.dummy.quaternion.copy(cameraQuat);
      else this.dummy.rotation.set(-0.78, 0, 0);
      this.dummy.scale.setScalar(Math.max(0.05, sz));
      this.dummy.updateMatrix();

      if (p.isFire) {
        this.firePuffMesh.setMatrixAt(activeFire, this.dummy.matrix);
        this.tmpColor.setHex(0xff8e24).lerp(this.tmpColor2.setHex(p.baseHex), Math.min(1, t * 1.4));
        this.tmpColor.multiplyScalar(Math.max(0.06, (1 - t) * 0.72));
        this.firePuffMesh.setColorAt(activeFire, this.tmpColor);
        activeFire++;
      } else {
        this.smokePuffMesh.setMatrixAt(activeSmoke, this.dummy.matrix);
        // Dark soot core transitioning cleanly to warm charcoal ash (never pale white!)
        const shade = 0.14 + t * 0.16;
        this.tmpColor.setRGB(shade, shade * 0.96, shade * 0.92);
        this.smokePuffMesh.setColorAt(activeSmoke, this.tmpColor);
        activeSmoke++;
      }
    }
    if (activeFire > 0 || this.firePuffMesh.count !== 0) {
      this.firePuffMesh.count = activeFire;
      if (activeFire > 0) {
        this.firePuffMesh.instanceMatrix.needsUpdate = true;
        if (this.firePuffMesh.instanceColor) this.firePuffMesh.instanceColor.needsUpdate = true;
      }
    }
    if (activeSmoke > 0 || this.smokePuffMesh.count !== 0) {
      this.smokePuffMesh.count = activeSmoke;
      if (activeSmoke > 0) {
        this.smokePuffMesh.instanceMatrix.needsUpdate = true;
        if (this.smokePuffMesh.instanceColor) this.smokePuffMesh.instanceColor.needsUpdate = true;
      }
    }

    // 3. Shell casings
    let activeShells = 0;
    for (let i = 0; i < this.maxShells; i++) {
      const s = this.shells[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      if (s.y > 0.05 || Math.abs(s.vy) > 0.2) {
        s.vy -= 18 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        s.rx += 12 * dt; s.rz += 9 * dt;
        if (s.y <= 0.05) {
          s.y = 0.05; s.vy = -s.vy * 0.32; s.vx *= 0.55; s.vz *= 0.55;
        }
      }
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.rx, s.ry, s.rz);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.shellMesh.setMatrixAt(activeShells, this.dummy.matrix);
      activeShells++;
    }
    if (activeShells > 0 || this.shellMesh.count !== 0) {
      this.shellMesh.count = activeShells;
      if (activeShells > 0) this.shellMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Pooled TSL Shockwaves
    for (let i = 0; i < this.maxShockwaves; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.age += dt;
      const t = sw.age / sw.duration;
      if (t >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const ease = 1 - (1 - t) * (1 - t);
        sw.mesh.scale.setScalar(Math.max(0.2, ease * sw.maxRadius));
        sw.uOpacity.value = 1 - t;
      }
    }

    // 4a. Decay dynamic explosion point light
    if (this.explosionLightLife > 0) {
      this.explosionLightLife -= dt;
      if (this.explosionLightLife <= 0) {
        this.explosionLight.intensity = 0;
        this.explosionLight.position.set(0, -50, 0);
      } else {
        const k = this.explosionLightLife / this.explosionLightMaxLife;
        this.explosionLight.intensity *= Math.max(0.1, k);
      }
    }

    // 4b. Dynamic Ground Illumination Flashes
    let activeFlashes = 0;
    for (let i = 0; i < this.maxFlashes; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        continue;
      }
      const k = f.life / f.maxLife;
      this.dummy.position.set(f.x, 0.07 + i * 0.001, f.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(f.radius * (0.75 + 0.35 * (1 - k)));
      this.dummy.updateMatrix();
      this.flashMesh.setMatrixAt(activeFlashes, this.dummy.matrix);
      this.tmpColor.setHex(f.colorHex).multiplyScalar(k * k);
      this.flashMesh.setColorAt(activeFlashes, this.tmpColor);
      activeFlashes++;
    }
    if (activeFlashes > 0 || this.flashMesh.count !== 0) {
      this.flashMesh.count = activeFlashes;
      if (activeFlashes > 0) {
        this.flashMesh.instanceMatrix.needsUpdate = true;
        if (this.flashMesh.instanceColor) this.flashMesh.instanceColor.needsUpdate = true;
      }
    }

    // 4c. 3D Incandescent Explosion Core Spheres
    let activeCores = 0;
    for (let i = 0; i < this.maxCores; i++) {
      const c = this.cores[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      const t = 1 - c.life / c.maxLife;
      const rad = c.maxRadius * (0.35 + 0.85 * Math.sin(t * Math.PI));
      this.dummy.position.set(c.x, c.y + t * 0.7, c.z);
      this.dummy.rotation.set(t * 2, t * 3, 0);
      this.dummy.scale.setScalar(Math.max(0.05, rad));
      this.dummy.updateMatrix();
      this.coreMesh.setMatrixAt(activeCores, this.dummy.matrix);
      this.tmpColor.setHex(0xffd26a).lerp(this.tmpColor2.setHex(c.colorHex), Math.min(1, t * 1.5)).multiplyScalar(1 - t * 0.9);
      this.coreMesh.setColorAt(activeCores, this.tmpColor);
      activeCores++;
    }
    if (activeCores > 0 || this.coreMesh.count !== 0) {
      this.coreMesh.count = activeCores;
      if (activeCores > 0) {
        this.coreMesh.instanceMatrix.needsUpdate = true;
        if (this.coreMesh.instanceColor) this.coreMesh.instanceColor.needsUpdate = true;
      }
    }

    // 4d. Orbital Drop-Pod Sky Beams
    let activeBeams = 0;
    for (let i = 0; i < this.maxBeams; i++) {
      const b = this.beams[i];
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        continue;
      }
      const k = b.life / b.maxLife;
      this.dummy.position.set(b.x, 0.05, b.z);
      this.dummy.rotation.set(0, k * 4, 0);
      this.dummy.scale.set(Math.max(0.08, k * 1.15), 1, Math.max(0.08, k * 1.15));
      this.dummy.updateMatrix();
      this.beamMesh.setMatrixAt(activeBeams, this.dummy.matrix);
      this.tmpColor.setHex(b.colorHex).multiplyScalar(k);
      this.beamMesh.setColorAt(activeBeams, this.tmpColor);
      activeBeams++;
    }
    if (activeBeams > 0 || this.beamMesh.count !== 0) {
      this.beamMesh.count = activeBeams;
      if (activeBeams > 0) {
        this.beamMesh.instanceMatrix.needsUpdate = true;
        if (this.beamMesh.instanceColor) this.beamMesh.instanceColor.needsUpdate = true;
      }
    }

    // 5. Weather particles (updated every 2nd frame)
    this.weatherFrameSkip = (this.weatherFrameSkip + 1) & 1;
    if (this.weatherFrameSkip === 0) {
      const wdt = dt * 2;
      for (let i = 0; i < this.weatherCount; i++) {
        const w = this.weatherItems[i];
        if (this.weatherType === 'rain') {
          w.x += -5.5 * wdt; w.y += -28 * wdt; w.z += 2.2 * wdt;
          this.dummy.scale.set(0.6, 2.2, 0.6);
          this.dummy.rotation.set(0.1, 0, -0.22);
        } else if (this.weatherType === 'snow') {
          w.x += (Math.sin(w.y + i) * 1.5 - 1.8) * wdt; w.y += -3.8 * wdt; w.z += 0.9 * wdt;
          this.dummy.scale.set(1.5, 0.14, 1.5);
          this.dummy.rotation.set(0, 0, 0);
        } else if (this.weatherType === 'embers') {
          w.x += Math.sin(w.y * 0.8 + i) * 2.0 * wdt; w.y += 3.5 * wdt; w.z += Math.cos(w.y * 0.6 + i) * 1.5 * wdt;
          this.dummy.scale.set(1.3, 0.16, 1.3);
          this.dummy.rotation.set(0, 0, 0);
        } else {
          w.x += 5.0 * wdt; w.y += (this.weatherType === 'ash' ? -1.6 : -0.7) * wdt; w.z += 1.2 * wdt;
          this.dummy.scale.set(1.4, 0.12, 1.4);
          this.dummy.rotation.set(0, 0, 0);
        }

        if (w.y < 0.2) w.y = 18.0;
        if (w.y > 18.5) w.y = 0.4;
        if (w.x < focusX - 32) w.x += 64;
        if (w.x > focusX + 32) w.x -= 64;
        if (w.z < focusZ - 26) w.z += 52;
        if (w.z > focusZ + 26) w.z -= 52;

        this.dummy.position.set(w.x, w.y, w.z);
        this.dummy.updateMatrix();
        this.weatherMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.weatherMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.clearTransient();
    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.material.dispose();
    }
    this.shockwaves = [];
    const instanced = [
      this.sparkMesh,
      this.firePuffMesh,
      this.smokePuffMesh,
      this.shellMesh,
      this.scorchMesh,
      this.flashMesh,
      this.coreMesh,
      this.beamMesh,
      this.weatherMesh,
    ];
    for (const im of instanced) {
      this.scene.remove(im);
      im.geometry.dispose();
      (im.material as THREE.Material).dispose();
      im.dispose();
    }
    this.scene.remove(this.explosionLight);
    this.cloudTex.dispose();
    this.scorchTex.dispose();
    this.shockGeo.dispose();
  }
}
