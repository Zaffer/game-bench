import type RAPIER from '@dimforge/rapier3d-simd-compat';
import * as THREE from 'three/webgpu';
import { COLLISION_GROUPS } from '../config/constants';
import type { OperationDef } from '../config/operations';
import type { PhysicsWorld } from '../engine/physics';
import type { TextureBank } from '../engine/textures';

export interface DestructibleCover {
  id: number;
  kind: 'crate' | 'barrier' | 'sandbag' | 'container';
  destructible: boolean;
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  colorHex: number;
  alive: boolean;
}

export interface ExplosiveBarrel {
  id: number;
  x: number;
  z: number;
  radius: number;
  hp: number;
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  alive: boolean;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class ArenaBuilder {
  public group = new THREE.Group();
  public covers: DestructibleCover[] = [];
  public barrels: ExplosiveBarrel[] = [];
  public spawnPoints: Array<{ x: number; z: number }> = [];
  public sunLight: THREE.DirectionalLight | null = null;
  public hemiLight: THREE.HemisphereLight | null = null;
  private accentLights: THREE.PointLight[] = [];
  private nextCoverId = 1;
  private nextBarrelId = 1;

  public build(
    scene: THREE.Scene,
    physics: PhysicsWorld,
    textures: TextureBank,
    op: OperationDef
  ): void {
    this.clear(scene, physics);
    this.group = new THREE.Group();
    scene.add(this.group);

    const { theme, halfWidth: hw, halfDepth: hd } = op;

    // Sky & atmospheric fog
    scene.background = new THREE.Color(theme.skyColor);
    scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiIntensity);
    this.group.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity);
    this.sunLight.position.set(...theme.sunPosition);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 130;
    const sc = Math.max(hw, hd) + 12;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0008;
    this.group.add(this.sunLight);

    // Ground plane with procedural PBR textures
    const groundTex = textures.getGroundTextures(theme.groundKind);
    const groundGeo = new THREE.PlaneGeometry(hw * 2 + 28, hd * 2 + 28);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex.map,
      roughnessMap: groundTex.roughnessMap,
      bumpMap: groundTex.bumpMap,
      bumpScale: 0.14,
      roughness: theme.groundKind === 'dock' ? 0.42 : 0.86,
      metalness: theme.groundKind === 'foundry' ? 0.35 : 0.08,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Tactical Helipad / Extraction Marker in arena center
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(3.6, 4.15, 32),
      new THREE.MeshBasicMaterial({
        color: theme.propAccent,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 0.03;
    this.group.add(padRing);

    // Perimeter fortified military walls + watchtowers
    const wallMat = new THREE.MeshStandardMaterial({
      color: theme.wallColor,
      roughness: 0.82,
      metalness: 0.22,
    });
    const wallThick = 1.6;
    const wallHeight = 3.2;

    const addPerimeter = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMat);
      m.position.set(x, wallHeight / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      physics.createStaticBox(x, wallHeight / 2, z, w / 2, wallHeight / 2, d / 2, COLLISION_GROUPS.WALL);
    };

    addPerimeter(0, -hd - wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    addPerimeter(0, hd + wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    addPerimeter(-hw - wallThick / 2, 0, wallThick, hd * 2);
    addPerimeter(hw + wallThick / 2, 0, wallThick, hd * 2);

    // Corner Watchtowers & Tactical Floodlights
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x2c333b, roughness: 0.65, metalness: 0.45 });
    const lightBulbMat = new THREE.MeshBasicMaterial({ color: theme.accentLightColor });
    const corners: [number, number][] = [
      [-hw + 1, -hd + 1],
      [hw - 1, -hd + 1],
      [-hw + 1, hd - 1],
      [hw - 1, hd - 1],
    ];
    for (const [cx, cz] of corners) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.2, 3.2), towerMat);
      tower.position.set(cx, 3.6, cz);
      tower.castShadow = true;
      this.group.add(tower);

      const beacon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.1), lightBulbMat);
      beacon.position.set(cx, 7.4, cz);
      this.group.add(beacon);

      const pt = new THREE.PointLight(theme.accentLightColor, 26, 28, 1.6);
      pt.position.set(cx * 0.85, 6.2, cz * 0.85);
      this.group.add(pt);
      this.accentLights.push(pt);
    }

    // Perimeter spawn points for enemy squads
    this.spawnPoints = [
      { x: -hw + 4, z: -hd + 4 },
      { x: 0, z: -hd + 3.5 },
      { x: hw - 4, z: -hd + 4 },
      { x: hw - 3.5, z: 0 },
      { x: hw - 4, z: hd - 4 },
      { x: 0, z: hd - 3.5 },
      { x: -hw + 4, z: hd - 4 },
      { x: -hw + 3.5, z: 0 },
    ];

    // Tactical cover & destructible props layout (guaranteed open center spawn zone radius 8)
    const rand = seededRand(op.layoutSeed);
    const crateTex = textures.getCrateTexture(theme.groundKind === 'desert' ? '#8c7651' : '#58644d');
    const barrelTex = textures.getHazardBarrelTexture();
    const containerPalette =
      theme.groundKind === 'dock'
        ? ['#234f78', '#8a3428', '#2f6b4f', '#b57b24']
        : theme.groundKind === 'arctic'
          ? ['#4e697d', '#943c32', '#395266']
          : ['#5c614c', '#7a5a3a', '#444b54'];

    const occupied: Array<{ x: number; z: number; r: number }> = [{ x: 0, z: 0, r: 7.8 }];

    const canPlace = (x: number, z: number, r: number): boolean => {
      if (Math.abs(x) > hw - 5.5 || Math.abs(z) > hd - 5.5) return false;
      for (const o of occupied) {
        if (Math.hypot(x - o.x, z - o.z) < o.r + r + 1.8) return false;
      }
      return true;
    };

    // 1. Heavy indestructible Shipping Containers / Bunkers (4–6 per map for sightline & sniper cover)
    const heavyCount = theme.groundKind === 'dock' ? 7 : 5;
    for (let i = 0; i < heavyCount; i++) {
      for (let attempt = 0; attempt < 24; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.55);
        const z = (rand() - 0.5) * (hd * 1.5);
        const horiz = rand() > 0.5;
        const w = horiz ? 5.6 : 2.4;
        const d = horiz ? 2.4 : 5.6;
        const h = 2.6;
        if (!canPlace(x, z, Math.max(w, d) * 0.58)) continue;

        const cHex = containerPalette[i % containerPalette.length];
        const mat = new THREE.MeshStandardMaterial({
          map: textures.getContainerTexture(cHex),
          roughness: 0.58,
          metalness: 0.42,
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
        const body = physics.createStaticBox(x, h / 2, z, w / 2, h / 2, d / 2, COLLISION_GROUPS.COVER);

        this.covers.push({
          id: this.nextCoverId++,
          kind: 'container',
          destructible: false,
          x,
          y: h / 2,
          z,
          hx: w / 2,
          hy: h / 2,
          hz: d / 2,
          hp: 99999,
          maxHp: 99999,
          mesh,
          body,
          colorHex: parseInt(cHex.slice(1), 16),
          alive: true,
        });
        occupied.push({ x, z, r: Math.max(w, d) * 0.55 });
        break;
      }
    }

    // 2. Destructible Jersey Barriers / HESCO Blocks (10 per map)
    const barrierMatBase = new THREE.MeshStandardMaterial({
      color: theme.groundKind === 'desert' ? 0xb59c74 : 0x7c8288,
      roughness: 0.88,
      metalness: 0.08,
    });
    for (let i = 0; i < 10; i++) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.65);
        const z = (rand() - 0.5) * (hd * 1.55);
        const horiz = rand() > 0.5;
        const w = horiz ? 3.4 : 1.05;
        const d = horiz ? 1.05 : 3.4;
        const h = 1.45;
        if (!canPlace(x, z, 2.2)) continue;

        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), barrierMatBase.clone());
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
        const body = physics.createStaticBox(x, h / 2, z, w / 2, h / 2, d / 2, COLLISION_GROUPS.COVER);

        this.covers.push({
          id: this.nextCoverId++,
          kind: 'barrier',
          destructible: true,
          x,
          y: h / 2,
          z,
          hx: w / 2,
          hy: h / 2,
          hz: d / 2,
          hp: 170,
          maxHp: 170,
          mesh,
          body,
          colorHex: theme.groundKind === 'desert' ? 0xb59c74 : 0x7c8288,
          alive: true,
        });
        occupied.push({ x, z, r: 2.0 });
        break;
      }
    }

    // 3. Destructible Military Supply Crates (12 per map)
    for (let i = 0; i < 12; i++) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.65);
        const z = (rand() - 0.5) * (hd * 1.6);
        const size = 1.45 + rand() * 0.4;
        if (!canPlace(x, z, 1.4)) continue;

        const mat = new THREE.MeshStandardMaterial({
          map: crateTex,
          roughness: 0.78,
          metalness: 0.14,
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
        mesh.position.set(x, size / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
        const body = physics.createStaticBox(
          x,
          size / 2,
          z,
          size / 2,
          size / 2,
          size / 2,
          COLLISION_GROUPS.COVER
        );

        this.covers.push({
          id: this.nextCoverId++,
          kind: 'crate',
          destructible: true,
          x,
          y: size / 2,
          z,
          hx: size / 2,
          hy: size / 2,
          hz: size / 2,
          hp: 75,
          maxHp: 75,
          mesh,
          body,
          colorHex: 0x7a6949,
          alive: true,
        });
        occupied.push({ x, z, r: 1.35 });
        break;
      }
    }

    // 4. Explosive Fuel Barrels (10–14 per map, chain-detonatable!)
    const barrelCount = theme.groundKind === 'foundry' ? 14 : 10;
    const barrelGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.45, 12);
    const barrelMat = new THREE.MeshStandardMaterial({
      map: barrelTex,
      roughness: 0.42,
      metalness: 0.55,
      emissive: 0x330800,
      emissiveIntensity: 0.4,
    });
    for (let i = 0; i < barrelCount; i++) {
      for (let attempt = 0; attempt < 22; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.6);
        const z = (rand() - 0.5) * (hd * 1.55);
        if (!canPlace(x, z, 1.2)) continue;

        const mesh = new THREE.Mesh(barrelGeo, barrelMat.clone());
        mesh.position.set(x, 0.725, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);

        const body = physics.createStaticBox(x, 0.725, z, 0.56, 0.725, 0.56, COLLISION_GROUPS.BARREL);
        this.barrels.push({
          id: this.nextBarrelId++,
          x,
          z,
          radius: 0.62,
          hp: 36,
          mesh,
          body,
          alive: true,
        });
        occupied.push({ x, z, r: 1.15 });
        break;
      }
    }
  }

  public clear(scene: THREE.Scene, physics: PhysicsWorld): void {
    for (const c of this.covers) {
      physics.removeBody(c.body);
    }
    for (const b of this.barrels) {
      physics.removeBody(b.body);
    }
    this.covers = [];
    this.barrels = [];
    this.accentLights = [];
    if (this.group.parent === scene) {
      scene.remove(this.group);
    }
  }
}
