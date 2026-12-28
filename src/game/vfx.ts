import * as THREE from 'three/webgpu';
import type { WeatherType } from '../config/operations';
import { createShockwaveMaterial } from '../engine/renderer';

interface ParticleSlot {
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
  grow: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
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
  vx: number;
  vy: number;
  vz: number;
}

export class VfxSystem {
  private scene: THREE.Scene;

  // Pooled particle InstancedMesh (zero draw-call bloat)
  private readonly maxParticles = 460;
  private particles: ParticleSlot[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;

  // Pooled brass shell casings InstancedMesh
  private readonly maxShells = 140;
  private shells: ShellSlot[] = [];
  private shellMesh: THREE.InstancedMesh;
  private shellCursor = 0;

  // Pooled scorch decals on battlefield floor
  private readonly maxScorches = 48;
  private scorchMeshes: THREE.Mesh[] = [];
  private scorchCursor = 0;

  // Shockwaves (TSL shader)
  private shockwaves: ShockwaveRing[] = [];
  private shockGeo = new THREE.PlaneGeometry(2, 2);

  // Weather InstancedMesh
  private readonly weatherCount = 220;
  private weatherMesh: THREE.InstancedMesh;
  private weatherItems: WeatherParticle[] = [];
  private weatherType: WeatherType = 'dust';

  // Reusable scratch transforms (zero GC in hot loop!)
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Particles
    const pGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.1,
        grow: 0,
        gravity: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.scene.add(this.particleMesh);

    // 2. Shell casings
    const sGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 5);
    const sMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.85, roughness: 0.25 });
    this.shellMesh = new THREE.InstancedMesh(sGeo, sMat, this.maxShells);
    this.shellMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shellMesh.frustumCulled = false;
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
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.shellMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.scene.add(this.shellMesh);

    // 3. Weather particles (sleek fine streaks/flakes — never thick planks!)
    const wGeo = new THREE.BoxGeometry(0.032, 0.45, 0.032);
    const wMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.InstancedMesh(wGeo, wMat, this.weatherCount);
    this.weatherMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.weatherMesh.frustumCulled = false;
    this.weatherMesh.castShadow = false;
    this.weatherMesh.receiveShadow = false;
    for (let i = 0; i < this.weatherCount; i++) {
      this.weatherItems.push({
        x: (Math.random() - 0.5) * 68,
        y: Math.random() * 20,
        z: (Math.random() - 0.5) * 56,
        vx: 0,
        vy: -5,
        vz: 0,
      });
    }
    this.scene.add(this.weatherMesh);

    // 4. Scorch pool
    const scorchGeo = new THREE.CircleGeometry(1, 14);
    scorchGeo.rotateX(-Math.PI / 2);
    const scorchMat = new THREE.MeshBasicMaterial({
      color: 0x0b0a09,
      transparent: true,
      opacity: 0.62,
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
      mat.opacity = 0.28;
    } else if (type === 'snow') {
      mat.color.setHex(0xf4faff);
      mat.opacity = 0.55;
    } else if (type === 'embers') {
      mat.color.setHex(0xff842b);
      mat.opacity = 0.72;
    } else if (type === 'ash') {
      mat.color.setHex(0xb4ada6);
      mat.opacity = 0.38;
    } else {
      // dust
      mat.color.setHex(0xe8c48e);
      mat.opacity = 0.26;
    }

    for (const w of this.weatherItems) {
      w.x = (Math.random() - 0.5) * 68;
      w.y = Math.random() * 20;
      w.z = (Math.random() - 0.5) * 56;
    }
  }

  public clearTransient(): void {
    for (const p of this.particles) p.active = false;
    for (const s of this.shells) s.active = false;
    for (const sc of this.scorchMeshes) sc.visible = false;
    for (const r of this.shockwaves) {
      this.scene.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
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
    size = 0.5,
    maxLife = 0.45,
    gravity = 9.8,
    grow = 0
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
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
    slot.grow = grow;
    slot.gravity = gravity;
    this.tmpColor.setHex(hexColor);
    slot.r = this.tmpColor.r;
    slot.g = this.tmpColor.g;
    slot.b = this.tmpColor.b;
  }

  public spawnShellCasing(x: number, y: number, z: number, rightX: number, rightZ: number): void {
    const slot = this.shells[this.shellCursor];
    this.shellCursor = (this.shellCursor + 1) % this.maxShells;
    const speed = 2.6 + Math.random() * 1.8;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = rightX * speed + (Math.random() - 0.5) * 1.2;
    slot.vy = 2.8 + Math.random() * 1.6;
    slot.vz = rightZ * speed + (Math.random() - 0.5) * 1.2;
    slot.rx = Math.random() * 6;
    slot.ry = Math.random() * 6;
    slot.rz = Math.random() * 6;
    slot.life = 4.2;
  }

  public spawnImpactSparks(x: number, y: number, z: number, hexColor = 0xffcf66, count = 7): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 7;
      this.spawnParticle(
        x,
        y,
        z,
        Math.cos(a) * spd,
        2.5 + Math.random() * 5,
        Math.sin(a) * spd,
        hexColor,
        0.26 + Math.random() * 0.18,
        0.22 + Math.random() * 0.2,
        18,
        -0.5
      );
    }
  }

  public spawnExplosion(x: number, y: number, z: number, radius = 4.0, colorHex = 0xff6b22): void {
    // Fireball burst
    const count = Math.min(34, Math.round(12 + radius * 4));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * radius * 2.4;
      const isSmoke = i % 3 === 0;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.8,
        y + 0.4,
        z + (Math.random() - 0.5) * 0.8,
        Math.cos(a) * spd,
        (isSmoke ? 4.5 : 3.5) + Math.random() * 6.5,
        Math.sin(a) * spd,
        isSmoke ? 0x2a2726 : i % 2 === 0 ? colorHex : 0xffe27a,
        isSmoke ? 1.15 : 0.78,
        isSmoke ? 0.85 + Math.random() * 0.4 : 0.35 + Math.random() * 0.25,
        isSmoke ? -2.2 : 10,
        isSmoke ? 2.4 : 1.1
      );
    }

    // TSL Shockwave Ring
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
      maxRadius: radius * 1.35,
    });

    // Persistent scorch decal on floor
    const scorch = this.scorchMeshes[this.scorchCursor];
    this.scorchCursor = (this.scorchCursor + 1) % this.maxScorches;
    scorch.visible = true;
    scorch.position.set(x, 0.03 + (this.scorchCursor % 5) * 0.002, z);
    scorch.scale.setScalar(radius * 0.58);
  }

  public update(dt: number, focusX: number, focusZ: number): void {
    // 1. Update pooled particles
    let anyParticle = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticle = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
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
      const t = 1 - p.life / p.maxLife;
      const scale = Math.max(0.02, (p.size + p.grow * t) * (1 - t * 0.65));
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(t * 4, t * 3, 0);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.setRGB(p.r, p.g, p.b);
      this.particleMesh.setColorAt(i, this.tmpColor);
    }
    if (anyParticle) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 2. Update shell casings
    let anyShell = false;
    for (let i = 0; i < this.maxShells; i++) {
      const s = this.shells[i];
      if (!s.active) continue;
      anyShell = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.shellMesh.setMatrixAt(i, this.dummy.matrix);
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
      this.shellMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyShell) {
      this.shellMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Shockwaves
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

    // 4. Weather particles orbiting around active view
    for (let i = 0; i < this.weatherCount; i++) {
      const w = this.weatherItems[i];
      if (this.weatherType === 'rain') {
        w.x += -5.5 * dt;
        w.y += -28 * dt;
        w.z += 2.2 * dt;
        this.dummy.scale.set(0.65, 2.3, 0.65);
        this.dummy.rotation.set(0.1, 0, -0.22);
      } else if (this.weatherType === 'snow') {
        w.x += (Math.sin(w.y + i) * 1.6 - 2.0) * dt;
        w.y += -4.0 * dt;
        w.z += 1.0 * dt;
        this.dummy.scale.set(1.6, 0.14, 1.6);
        this.dummy.rotation.set(0, 0, 0);
      } else if (this.weatherType === 'embers') {
        w.x += Math.sin(w.y * 0.8 + i) * 2.2 * dt;
        w.y += 3.6 * dt;
        w.z += Math.cos(w.y * 0.6 + i) * 1.6 * dt;
        this.dummy.scale.set(1.4, 0.16, 1.4);
        this.dummy.rotation.set(0, 0, 0);
      } else {
        // dust or ash
        w.x += 5.5 * dt;
        w.y += (this.weatherType === 'ash' ? -1.8 : -0.8) * dt;
        w.z += 1.4 * dt;
        this.dummy.scale.set(1.5, 0.12, 1.5);
        this.dummy.rotation.set(0, 0, 0);
      }

      if (w.y < 0.2) w.y = 19.5;
      if (w.y > 20) w.y = 0.5;
      if (w.x < focusX - 34) w.x += 68;
      if (w.x > focusX + 34) w.x -= 68;
      if (w.z < focusZ - 28) w.z += 56;
      if (w.z > focusZ + 28) w.z -= 56;

      this.dummy.position.set(w.x, w.y, w.z);
      this.dummy.updateMatrix();
      this.weatherMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.weatherMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.clearTransient();
    this.scene.remove(this.particleMesh, this.shellMesh, this.weatherMesh);
    for (const sc of this.scorchMeshes) this.scene.remove(sc);
    this.shockGeo.dispose();
  }
}
