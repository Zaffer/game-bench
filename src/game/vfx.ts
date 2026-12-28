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
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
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
  mesh: THREE.Mesh;
  material: THREE.MeshBasicNodeMaterial;
  uOpacity: { value: number };
  age: number;
  duration: number;
  maxRadius: number;
}

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
}

function createSoftCloudTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.68, 'rgba(255,255,255,0.28)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic cloud puffs around center
  const offsets = [
    [46, 52, 26],
    [80, 56, 24],
    [58, 78, 25],
    [72, 42, 22],
  ];
  for (const [ox, oy, or] of offsets) {
    const sg = ctx.createRadialGradient(ox, oy, 2, ox, oy, or);
    sg.addColorStop(0, 'rgba(255,255,255,0.42)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(ox, oy, or, 0, Math.PI * 2);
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
  g.addColorStop(0.0, 'rgba(10, 9, 8, 0.88)');
  g.addColorStop(0.5, 'rgba(18, 15, 13, 0.56)');
  g.addColorStop(0.82, 'rgba(28, 22, 18, 0.16)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class VfxSystem {
  private scene: THREE.Scene;

  // 1. Pooled glowing metallic sparks (InstancedMesh with dynamic count!)
  private readonly maxSparks = 220;
  private sparks: SparkSlot[] = [];
  private sparkMesh: THREE.InstancedMesh;
  private sparkCursor = 0;

  // 2. Soft volumetric fire & smoke billboard Sprite pool (ZERO solid black rock polygons!)
  private readonly maxPuffs = 56;
  private puffs: PuffSlot[] = [];
  private puffCursor = 0;
  private cloudTex: THREE.CanvasTexture;

  // 3. Pooled tumbling brass shell casings
  private readonly maxShells = 90;
  private shells: ShellSlot[] = [];
  private shellMesh: THREE.InstancedMesh;
  private shellCursor = 0;

  // 4. Soft radial blast scorch decals
  private readonly maxScorches = 42;
  private scorchMeshes: THREE.Mesh[] = [];
  private scorchCursor = 0;
  private scorchTex: THREE.CanvasTexture;

  // 5. TSL Shockwave Rings
  private shockwaves: ShockwaveRing[] = [];
  private shockGeo = new THREE.PlaneGeometry(2, 2);

  // 6. Lightweight Weather InstancedMesh (throttled matrix upload for crisp GPU pacing)
  private readonly weatherCount = 120;
  private weatherMesh: THREE.InstancedMesh;
  private weatherItems: WeatherParticle[] = [];
  private weatherType: WeatherType = 'dust';
  private weatherFrameSkip = 0;

  // Reusable scratch transforms (zero GC!)
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.cloudTex = createSoftCloudTexture();
    this.scorchTex = createScorchTexture();

    // 1. Sparks InstancedMesh
    const pGeo = new THREE.BoxGeometry(0.12, 0.12, 0.42);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sparkMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxSparks);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.castShadow = false;
    this.sparkMesh.count = 0;
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.5,
        gravity: 14,
        r: 1,
        g: 1,
        b: 1,
      });
    }
    this.scene.add(this.sparkMesh);

    // 2. Soft Volumetric Fire/Smoke Sprite Pool (pre-allocated — zero mid-frame allocation!)
    for (let i = 0; i < this.maxPuffs; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.cloudTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.puffs.push({
        active: false,
        sprite,
        mat,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        startSize: 1,
        endSize: 3,
        isFire: false,
        baseHex: 0xff8822,
      });
    }

    // 3. Shell casings InstancedMesh
    const sGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.13, 5);
    const sMat = new THREE.MeshStandardMaterial({ color: 0xedb847, metalness: 0.85, roughness: 0.22 });
    this.shellMesh = new THREE.InstancedMesh(sGeo, sMat, this.maxShells);
    this.shellMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shellMesh.frustumCulled = false;
    this.shellMesh.castShadow = false;
    this.shellMesh.count = 0;
    for (let i = 0; i < this.maxShells; i++) {
      this.shells.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0,
      });
    }
    this.scene.add(this.shellMesh);

    // 4. Weather InstancedMesh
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
    this.weatherMesh.castShadow = false;
    for (let i = 0; i < this.weatherCount; i++) {
      this.weatherItems.push({
        x: (Math.random() - 0.5) * 64,
        y: Math.random() * 18,
        z: (Math.random() - 0.5) * 52,
      });
    }
    this.scene.add(this.weatherMesh);

    // 5. Soft radial scorch decal pool
    const scorchGeo = new THREE.PlaneGeometry(2, 2);
    scorchGeo.rotateX(-Math.PI / 2);
    const scorchMat = new THREE.MeshBasicMaterial({
      map: this.scorchTex,
      transparent: true,
      depthWrite: false,
    });
    for (let i = 0; i < this.maxScorches; i++) {
      const m = new THREE.Mesh(scorchGeo, scorchMat);
      m.position.set(0, -10, 0);
      m.visible = false;
      this.scene.add(m);
      this.scorchMeshes.push(m);
    }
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
    for (const p of this.puffs) {
      p.active = false;
      p.sprite.visible = false;
    }
    for (const sh of this.shells) sh.active = false;
    this.shellMesh.count = 0;
    for (const sc of this.scorchMeshes) sc.visible = false;
    for (const r of this.shockwaves) {
      this.scene.remove(r.mesh);
      r.material.dispose();
    }
    this.shockwaves = [];
  }

  public spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    hexColor: number,
    size = 0.6,
    maxLife = 0.38,
    gravity = 14
  ): void {
    const slot = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.size = size;
    slot.gravity = gravity;
    this.tmpColor.setHex(hexColor);
    slot.r = this.tmpColor.r;
    slot.g = this.tmpColor.g;
    slot.b = this.tmpColor.b;
  }

  private spawnSoftPuff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startSize: number,
    endSize: number,
    maxLife: number,
    isFire: boolean,
    baseHex: number
  ): void {
    const slot = this.puffs[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % this.maxPuffs;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.startSize = startSize;
    slot.endSize = endSize;
    slot.isFire = isFire;
    slot.baseHex = baseHex;
    slot.mat.blending = isFire ? THREE.AdditiveBlending : THREE.NormalBlending;
    slot.mat.color.setHex(isFire ? 0xfff0b0 : 0x4a4642);
    slot.mat.opacity = isFire ? 0.92 : 0.56;
    slot.sprite.position.set(x, y, z);
    slot.sprite.scale.setScalar(startSize);
    slot.sprite.visible = true;
  }

  public spawnShellCasing(x: number, y: number, z: number, rightX: number, rightZ: number): void {
    const slot = this.shells[this.shellCursor];
    this.shellCursor = (this.shellCursor + 1) % this.maxShells;
    const speed = 2.6 + Math.random() * 1.8;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = rightX * speed + (Math.random() - 0.5) * 1.1;
    slot.vy = 2.8 + Math.random() * 1.6;
    slot.vz = rightZ * speed + (Math.random() - 0.5) * 1.1;
    slot.rx = Math.random() * 6;
    slot.ry = Math.random() * 6;
    slot.rz = Math.random() * 6;
    slot.life = 3.8;
  }

  public spawnImpactSparks(x: number, y: number, z: number, hexColor = 0xffcf66, count = 6): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 8.5;
      this.spawnParticle(
        x,
        y,
        z,
        Math.cos(a) * spd,
        2.5 + Math.random() * 5.2,
        Math.sin(a) * spd,
        hexColor,
        0.55 + Math.random() * 0.45,
        0.2 + Math.random() * 0.16,
        18
      );
    }
  }

  public spawnExplosion(x: number, y: number, z: number, radius = 4.0, colorHex = 0xff6b22): void {
    // 1. Bright core fireball puffs (white-hot -> fiery orange, additive volumetric bloom!)
    const fireCount = Math.min(8, Math.max(4, Math.round(radius * 1.4)));
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = Math.random() * radius * 0.9;
      this.spawnSoftPuff(
        x + (Math.random() - 0.5) * radius * 0.4,
        y + 0.6 + Math.random() * 0.8,
        z + (Math.random() - 0.5) * radius * 0.4,
        Math.cos(a) * spd,
        2.0 + Math.random() * 2.5,
        Math.sin(a) * spd,
        radius * 0.55,
        radius * 1.35,
        0.38 + Math.random() * 0.18,
        true,
        colorHex
      );
    }

    // 2. Soft billowing translucent smoke plumes (gentle charcoal-gray fade, NEVER hard black rocks!)
    const smokeCount = Math.min(7, Math.max(3, Math.round(radius * 1.1)));
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * radius * 0.85;
      this.spawnSoftPuff(
        x + (Math.random() - 0.5) * radius * 0.6,
        y + 0.9 + Math.random() * 0.8,
        z + (Math.random() - 0.5) * radius * 0.6,
        Math.cos(a) * spd,
        2.4 + Math.random() * 2.2,
        Math.sin(a) * spd,
        radius * 0.65,
        radius * 1.85,
        0.85 + Math.random() * 0.4,
        false,
        0x3a3734
      );
    }

    // 3. Directional hot shrapnel sparks
    const sparkCount = Math.min(18, Math.round(8 + radius * 2));
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.5 + Math.random() * 0.9) * radius * 3.0;
      this.spawnParticle(
        x,
        y + 0.5,
        z,
        Math.cos(a) * spd,
        4.5 + Math.random() * 7.5,
        Math.sin(a) * spd,
        i % 2 === 0 ? 0xffe484 : colorHex,
        0.85,
        0.32 + Math.random() * 0.22,
        16
      );
    }

    // 4. TSL Shockwave Ring
    const { material, uOpacity } = createShockwaveMaterial(colorHex);
    const ring = new THREE.Mesh(this.shockGeo, material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.12, z);
    ring.scale.setScalar(0.5);
    this.scene.add(ring);
    this.shockwaves.push({
      mesh: ring,
      material,
      uOpacity,
      age: 0,
      duration: 0.42,
      maxRadius: radius * 1.38,
    });

    // 5. Soft radial scorch decal on floor
    const scorch = this.scorchMeshes[this.scorchCursor];
    this.scorchCursor = (this.scorchCursor + 1) % this.maxScorches;
    scorch.visible = true;
    scorch.position.set(x, 0.032 + (this.scorchCursor % 5) * 0.002, z);
    scorch.scale.setScalar(radius * 0.68);
  }

  public update(dt: number, focusX: number, focusZ: number): void {
    // 1. Pack & update sparks (only render active instances!)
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
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.35;
        p.vx *= 0.72;
        p.vz *= 0.72;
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

    // 2. Update soft volumetric fire/smoke sprites
    for (let i = 0; i < this.maxPuffs; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.x += p.vx * dt * (1 - t * 0.6);
      p.y += p.vy * dt;
      p.z += p.vz * dt * (1 - t * 0.6);
      p.sprite.position.set(p.x, p.y, p.z);
      const sz = p.startSize + (p.endSize - p.startSize) * (1 - (1 - t) * (1 - t));
      p.sprite.scale.setScalar(sz);

      if (p.isFire) {
        // White-hot core -> bright orange -> deep ember fade
        this.tmpColor.setHex(0xfff5c0).lerp(new THREE.Color(p.baseHex), Math.min(1, t * 1.45));
        p.mat.color.copy(this.tmpColor);
        p.mat.opacity = Math.max(0, (1 - t) * (1 - t) * 0.92);
      } else {
        p.mat.opacity = Math.max(0, (1 - t) * 0.48);
      }
    }

    // 3. Pack & update shell casings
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
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.rx += 12 * dt;
        s.rz += 9 * dt;
        if (s.y <= 0.05) {
          s.y = 0.05;
          s.vy = -s.vy * 0.32;
          s.vx *= 0.55;
          s.vz *= 0.55;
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

    // 4. TSL Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = sw.age / sw.duration;
      if (t >= 1) {
        this.scene.remove(sw.mesh);
        sw.material.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const ease = 1 - (1 - t) * (1 - t);
        sw.mesh.scale.setScalar(Math.max(0.2, ease * sw.maxRadius));
        sw.uOpacity.value = 1 - t;
      }
    }

    // 5. Weather particles (update every 2nd frame to cut GPU bufferSubData churn in half!)
    this.weatherFrameSkip = (this.weatherFrameSkip + 1) & 1;
    if (this.weatherFrameSkip === 0) {
      const wdt = dt * 2;
      for (let i = 0; i < this.weatherCount; i++) {
        const w = this.weatherItems[i];
        if (this.weatherType === 'rain') {
          w.x += -5.5 * wdt;
          w.y += -28 * wdt;
          w.z += 2.2 * wdt;
          this.dummy.scale.set(0.6, 2.2, 0.6);
          this.dummy.rotation.set(0.1, 0, -0.22);
        } else if (this.weatherType === 'snow') {
          w.x += (Math.sin(w.y + i) * 1.5 - 1.8) * wdt;
          w.y += -3.8 * wdt;
          w.z += 0.9 * wdt;
          this.dummy.scale.set(1.5, 0.14, 1.5);
          this.dummy.rotation.set(0, 0, 0);
        } else if (this.weatherType === 'embers') {
          w.x += Math.sin(w.y * 0.8 + i) * 2.0 * wdt;
          w.y += 3.5 * wdt;
          w.z += Math.cos(w.y * 0.6 + i) * 1.5 * wdt;
          this.dummy.scale.set(1.3, 0.16, 1.3);
          this.dummy.rotation.set(0, 0, 0);
        } else {
          w.x += 5.0 * wdt;
          w.y += (this.weatherType === 'ash' ? -1.6 : -0.7) * wdt;
          w.z += 1.2 * wdt;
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
    this.scene.remove(this.sparkMesh, this.shellMesh, this.weatherMesh);
    for (const p of this.puffs) {
      this.scene.remove(p.sprite);
      p.mat.dispose();
    }
    for (const sc of this.scorchMeshes) this.scene.remove(sc);
    this.cloudTex.dispose();
    this.scorchTex.dispose();
    this.shockGeo.dispose();
  }
}
