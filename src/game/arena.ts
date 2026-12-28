import type RAPIER from '@dimforge/rapier3d-simd-compat';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLLISION_GROUPS } from '../config/constants';
import type { OperationDef } from '../config/operations';
import type { PhysicsWorld } from '../engine/physics';
import { createAnimatedSurfaceMaterial, createTerrainNodeMaterial } from '../engine/renderer';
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
  mesh: THREE.Object3D;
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
  mesh: THREE.Object3D;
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

function addMergedBatch(
  parent: THREE.Group,
  geometries: THREE.BufferGeometry[],
  material: THREE.Material,
  castShadow = false,
  receiveShadow = false
): void {
  if (geometries.length === 0) return;
  const merged = mergeGeometries(geometries, false);
  for (const g of geometries) g.dispose();
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
}

export class ArenaBuilder {
  public group = new THREE.Group();
  public covers: DestructibleCover[] = [];
  public barrels: ExplosiveBarrel[] = [];
  public spawnPoints: Array<{ x: number; z: number }> = [];
  public sunLight: THREE.DirectionalLight | null = null;
  public sunOffset: [number, number, number] = [26, 44, 18];
  public hemiLight: THREE.HemisphereLight | null = null;
  public radarDishes: THREE.Object3D[] = [];
  public playableMinZ = -28;
  private contactAoMat: THREE.MeshBasicMaterial | null = null;
  private nextCoverId = 1;
  private nextBarrelId = 1;

  public build(
    scene: THREE.Scene,
    physics: PhysicsWorld,
    textures: TextureBank,
    op: OperationDef,
    shadowMapSize = 1024,
    isSoftwareGpu = false
  ): void {
    this.clear(scene, physics);
    this.group = new THREE.Group();
    scene.add(this.group);

    this.contactAoMat = new THREE.MeshBasicMaterial({
      map: textures.getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    });

    const { theme, halfWidth: hw, halfDepth: hd } = op;
    this.playableMinZ = theme.groundKind === 'dock' ? -hd + 18.2 : -hd + 1.0;

    // Sky & atmospheric fog
    scene.background = new THREE.Color(theme.skyColor);
    scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear + 8, theme.fogFar + 18);

    // High-contrast 2-light military rig with tight camera-following shadow frustum
    const isDarkMap = theme.groundKind === 'dock' || theme.groundKind === 'foundry' || theme.groundKind === 'urban';
    this.hemiLight = new THREE.HemisphereLight(
      isDarkMap ? 0x94c0e4 : theme.hemiSky,
      isDarkMap ? 0x424a56 : theme.hemiGround,
      isDarkMap ? 1.55 : theme.hemiIntensity + 0.08
    );
    this.group.add(this.hemiLight);

    this.sunOffset = [...theme.sunPosition];
    this.sunLight = new THREE.DirectionalLight(theme.sunColor, isDarkMap ? 2.65 : theme.sunIntensity);
    this.sunLight.position.set(...this.sunOffset);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 110;
    const sc = 25;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0012;
    this.group.add(this.sunLight);
    this.group.add(this.sunLight.target);

    // TSL Procedural World-Space Ground Material
    const groundTex = textures.getGroundTextures(theme.groundKind);
    const groundGeo = new THREE.PlaneGeometry(hw * 2 + 12, hd * 2 + 12);
    groundGeo.rotateX(-Math.PI / 2);

    const tintMap: Record<typeof theme.groundKind, [number, number]> = {
      desert: [0xcfa978, 0xf2d9b2],
      dock: [0x9eb8d0, 0xd8ebff],
      foundry: [0xc79e86, 0xf2c8aa],
      arctic: [0xb4cee0, 0xf2f9ff],
      urban: [0xa6aeb8, 0xdce2ea],
    };
    const [tintDarkHex, tintLightHex] = tintMap[theme.groundKind];

    const groundMat = createTerrainNodeMaterial({
      map: groundTex.map,
      roughnessMap: groundTex.roughnessMap,
      bumpMap: groundTex.bumpMap,
      tintDarkHex,
      tintLightHex,
      baseRoughness: theme.groundKind === 'dock' ? 0.34 : 0.82,
      metalness: theme.groundKind === 'foundry' ? 0.32 : 0.08,
      useBump: !isSoftwareGpu,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Bespoke Theater Landmarks (with physics colliders for seawall & radar dome!)
    this.buildTheaterLandmarks(op, physics, textures, hw, hd);

    // Perimeter Fortified Walls (MERGED into 2 single draw calls!)
    const wallMat = new THREE.MeshStandardMaterial({
      color: theme.wallColor,
      roughness: 0.82,
      metalness: 0.22,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x262c33,
      roughness: 0.55,
      metalness: 0.6,
    });
    const wallThick = 1.8;
    const wallHeight = theme.groundKind === 'dock' ? 2.1 : 3.3;

    const wallGeos: THREE.BufferGeometry[] = [];
    const trimGeos: THREE.BufferGeometry[] = [];
    const pushWall = (x: number, z: number, w: number, d: number) => {
      const wg = new THREE.BoxGeometry(w, wallHeight, d);
      wg.translate(x, wallHeight / 2, z);
      wallGeos.push(wg);

      const cg = new THREE.BoxGeometry(w + 0.16, 0.32, d + 0.16);
      cg.translate(x, wallHeight + 0.16, z);
      trimGeos.push(cg);

      physics.createStaticBox(x, wallHeight / 2, z, w / 2, wallHeight / 2, d / 2, COLLISION_GROUPS.WALL);
    };

    pushWall(0, -hd - wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    pushWall(0, hd + wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    pushWall(-hw - wallThick / 2, 0, wallThick, hd * 2);
    pushWall(hw + wallThick / 2, 0, wallThick, hd * 2);

    // Corner Guard Watchtowers (merged base + cabin!) + Baked Floodlight Pools
    const poolCss =
      theme.groundKind === 'dock'
        ? 'rgba(72, 200, 255, 0.55)'
        : theme.groundKind === 'foundry'
          ? 'rgba(255, 126, 40, 0.55)'
          : theme.groundKind === 'urban'
            ? 'rgba(255, 168, 72, 0.55)'
            : theme.groundKind === 'arctic'
              ? 'rgba(120, 224, 255, 0.45)'
              : 'rgba(255, 208, 120, 0.4)';
    const poolMat = new THREE.MeshBasicMaterial({
      map: textures.getFloodlightPoolTexture(poolCss),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const poolGeo = new THREE.PlaneGeometry(18, 18);
    poolGeo.rotateX(-Math.PI / 2);

    const towerMat = new THREE.MeshStandardMaterial({ color: 0x2d353e, roughness: 0.62, metalness: 0.48 });
    const lightBulbMat = new THREE.MeshBasicMaterial({ color: theme.accentLightColor });
    const towerBaseGeos: THREE.BufferGeometry[] = [];
    const beaconGeos: THREE.BufferGeometry[] = [];

    const corners: [number, number][] = [
      [-hw + 1.4, -hd + 1.4],
      [hw - 1.4, -hd + 1.4],
      [-hw + 1.4, hd - 1.4],
      [hw - 1.4, hd - 1.4],
    ];
    corners.forEach(([cx, cz], idx) => {
      const bg = new THREE.BoxGeometry(3.2, 5.4, 3.2);
      bg.translate(cx, 2.7, cz);
      towerBaseGeos.push(bg);

      const cb = new THREE.BoxGeometry(3.8, 1.9, 3.8);
      cb.translate(cx, 6.35, cz);
      wallGeos.push(cb);

      const bc = new THREE.BoxGeometry(1.3, 0.4, 1.3);
      bc.translate(cx, 7.5, cz);
      beaconGeos.push(bc);

      if (idx === 0 || idx === 3) {
        const dishGroup = new THREE.Group();
        dishGroup.position.set(cx, 8.2, cz);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 6), trimMat);
        const dish = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 0.22), towerMat);
        dish.position.set(0, 0.55, 0);
        dishGroup.add(mast, dish);
        this.group.add(dishGroup);
        this.radarDishes.push(dishGroup);
      }

      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.set(cx * 0.72, 0.04, Math.max(this.playableMinZ + 4, cz * 0.72));
      this.group.add(pool);
    });

    addMergedBatch(this.group, wallGeos, wallMat, true, true);
    addMergedBatch(this.group, trimGeos, trimMat, false, false);
    addMergedBatch(this.group, towerBaseGeos, towerMat, true, false);
    addMergedBatch(this.group, beaconGeos, lightBulbMat, false, false);

    // Spawn points guaranteed inside playable land (never in Blackharbor ocean!)
    const northSpawnZ = theme.groundKind === 'dock' ? -hd + 20.2 : -hd + 6.5;
    this.spawnPoints = [
      { x: -hw + 7.5, z: northSpawnZ },
      { x: 0, z: northSpawnZ },
      { x: hw - 7.5, z: northSpawnZ },
      { x: hw - 6.5, z: 2.0 },
      { x: hw - 7.5, z: hd - 7.5 },
      { x: 0, z: hd - 6.5 },
      { x: -hw + 7.5, z: hd - 7.5 },
      { x: -hw + 6.5, z: 2.0 },
    ];

    // Tactical cover & destructibles with STRICT THEATER EXCLUSION MASKS!
    const rand = seededRand(op.layoutSeed);
    const crateTex = textures.getCrateTexture(theme.groundKind === 'desert' ? '#8c7651' : '#58644d');
    const barrelTex = textures.getHazardBarrelTexture();
    const stencilList = ['USMC-04', 'KESTREL', 'NATO-7', 'HAZMAT'];
    const containerPalette =
      theme.groundKind === 'dock'
        ? ['#2a6fa8', '#b84232', '#328660', '#d8922c']
        : theme.groundKind === 'arctic'
          ? ['#527e9c', '#ae4638', '#426682', '#5b7284']
          : ['#647054', '#926842', '#515c6b', '#745a48'];

    const occupied: Array<{ x: number; z: number; r: number }> = [
      { x: 0, z: 0, r: 7.2 },
      // Exclude Arctic Radar Dome footprint
      ...(theme.groundKind === 'arctic' ? [{ x: 0, z: -12.8, r: 5.5 }] : []),
      // Exclude Blackharbor Gantry Crane legs
      ...(theme.groundKind === 'dock'
        ? [
            { x: -10.5, z: -7.5, r: 3.4 },
            { x: 10.5, z: -7.5, r: 3.4 },
          ]
        : []),
      // Exclude Dustbreak sandbag bunkers & Humvee
      ...(theme.groundKind === 'desert'
        ? [
            { x: -9.5, z: -6.5, r: 3.2 },
            { x: 9.5, z: -6.5, r: 3.2 },
            { x: -12.5, z: -10.5, r: 4.5 },
          ]
        : []),
      // Exclude Citadel Czech hedgehogs & parked armored truck
      ...(theme.groundKind === 'urban'
        ? [
            { x: -8.5, z: -7.2, r: 2.8 },
            { x: 8.5, z: -7.2, r: 2.8 },
            { x: -8.5, z: 7.2, r: 2.8 },
            { x: 8.5, z: 7.2, r: 2.8 },
            { x: -12.5, z: 0, r: 4.5 },
          ]
        : []),
    ];

    const canPlace = (x: number, z: number, r: number): boolean => {
      if (Math.abs(x) > hw - 5.2 || z > hd - 5.2) return false;
      // CRITICAL EXCLUSION 1: Blackharbor north ocean bay (NEVER place props in water!)
      if (theme.groundKind === 'dock' && z - r < -hd + 19.0) return false;
      // CRITICAL EXCLUSION 2: Iron Foundry molten lava channels at z = -9.8 & z = +9.8!
      if (theme.groundKind === 'foundry') {
        if (Math.abs(z + 9.8) < 2.2 + r || Math.abs(z - 9.8) < 2.2 + r) return false;
      }
      if (z < -hd + 5.2) return false;

      for (const o of occupied) {
        if (Math.hypot(x - o.x, z - o.z) < o.r + r + 1.5) return false;
      }
      return true;
    };

    // 1. Heavy Shipping Containers (1 draw call each + LIT corrugated metallic roof texture!)
    const heavyCount = theme.groundKind === 'dock' ? 6 : theme.groundKind === 'foundry' ? 4 : 5;
    for (let i = 0; i < heavyCount; i++) {
      for (let attempt = 0; attempt < 28; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.5);
        const z = theme.groundKind === 'dock' ? -7.0 + rand() * (hd + 2.5) : (rand() - 0.5) * (hd * 1.45);
        const horiz = theme.groundKind === 'dock' ? i % 2 === 0 : rand() > 0.5;
        const w = horiz ? 5.8 : 2.5;
        const d = horiz ? 2.5 : 5.8;
        const h = 2.6;
        if (!canPlace(x, z, Math.max(w, d) * 0.55)) continue;

        const cHex = containerPalette[i % containerPalette.length];
        const stencil = stencilList[i % stencilList.length];
        const sideMat = new THREE.MeshStandardMaterial({
          map: textures.getContainerTexture(cHex, stencil),
          roughness: 0.54,
          metalness: 0.38,
        });
        const roofMat = new THREE.MeshStandardMaterial({
          map: textures.getContainerRoofTexture(cHex),
          roughness: 0.45,
          metalness: 0.48,
        });
        // Multi-material BoxGeometry: [+x, -x, +y (LIT ROOF!), -y, +z, -z]
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
          sideMat,
          sideMat,
          roofMat,
          sideMat,
          sideMat,
          sideMat,
        ]);
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
        this.addContactShadow(x, z, w * 1.24, d * 1.24);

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

    // 2. Stepped Jersey Barriers (merged into 1 geometry per barrier -> 3x fewer draw calls!)
    const barrierColor =
      theme.groundKind === 'desert' ? 0xc2a472 : theme.groundKind === 'arctic' ? 0x94a8b8 : 0x8a929b;
    const barrierMatBase = new THREE.MeshStandardMaterial({
      color: barrierColor,
      roughness: 0.85,
      metalness: 0.08,
    });
    const hazardPaintMat = new THREE.MeshStandardMaterial({
      color: 0xf0ad28,
      roughness: 0.5,
      metalness: 0.15,
    });

    for (let i = 0; i < 10; i++) {
      for (let attempt = 0; attempt < 24; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.6);
        const z = theme.groundKind === 'dock' ? -7.5 + rand() * (hd + 3.0) : (rand() - 0.5) * (hd * 1.5);
        const horiz = rand() > 0.5;
        const w = horiz ? 3.4 : 1.1;
        const d = horiz ? 1.1 : 3.4;
        const h = 1.42;
        if (!canPlace(x, z, 2.1)) continue;

        const grp = new THREE.Group();
        grp.position.set(x, 0, z);

        const gFoot = new THREE.BoxGeometry(w, 0.55, d);
        gFoot.translate(0, 0.275, 0);
        const gUpper = new THREE.BoxGeometry(horiz ? w * 0.96 : w * 0.58, 0.88, horiz ? d * 0.58 : d * 0.96);
        gUpper.translate(0, 0.98, 0);
        const mergedBarrier = mergeGeometries([gFoot, gUpper], false);
        gFoot.dispose();
        gUpper.dispose();

        if (mergedBarrier) {
          const bMesh = new THREE.Mesh(mergedBarrier, barrierMatBase);
          bMesh.castShadow = true;
          bMesh.receiveShadow = true;
          grp.add(bMesh);
        }
        const ao = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.28, d * 1.35), this.contactAoMat!);
        ao.rotation.x = -Math.PI / 2;
        ao.position.y = 0.025;
        grp.add(ao);

        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(horiz ? w * 0.97 : w * 0.62, 0.16, horiz ? d * 0.62 : d * 0.97),
          hazardPaintMat
        );
        stripe.position.y = 1.3;
        grp.add(stripe);
        this.group.add(grp);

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
          hp: 150,
          maxHp: 150,
          mesh: grp,
          body,
          colorHex: barrierColor,
          alive: true,
        });
        occupied.push({ x, z, r: 2.0 });
        break;
      }
    }

    // 3. Destructible Military Supply Crates (shared cached material)
    const sharedCrateMat = new THREE.MeshStandardMaterial({
      map: crateTex,
      roughness: 0.74,
      metalness: 0.14,
    });
    for (let i = 0; i < 12; i++) {
      for (let attempt = 0; attempt < 24; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.6);
        const z = theme.groundKind === 'dock' ? -7.5 + rand() * (hd + 3.0) : (rand() - 0.5) * (hd * 1.55);
        const size = 1.45 + rand() * 0.35;
        if (!canPlace(x, z, 1.35)) continue;

        const grp = new THREE.Group();
        grp.position.set(x, 0, z);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), sharedCrateMat);
        mesh.position.y = size / 2;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const ao = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.45, size * 1.45), this.contactAoMat!);
        ao.rotation.x = -Math.PI / 2;
        ao.position.y = 0.024;
        grp.add(mesh, ao);
        this.group.add(grp);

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
          hp: 65,
          maxHp: 65,
          mesh: grp,
          body,
          colorHex: 0x7a6949,
          alive: true,
        });
        occupied.push({ x, z, r: 1.3 });
        break;
      }
    }

    // 4. Explosive Red Fuel Barrels (STRICTLY excluded from water & molten lava!)
    const barrelCount = theme.groundKind === 'foundry' ? 12 : 11;
    const barrelGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.48, 12);
    const barrelMat = new THREE.MeshStandardMaterial({
      map: barrelTex,
      roughness: 0.38,
      metalness: 0.52,
      emissive: 0x551200,
      emissiveIntensity: 0.55,
    });
    const barrelRingMat = new THREE.MeshBasicMaterial({
      color: theme.groundKind === 'arctic' ? 0xc86a18 : 0xff5522,
      transparent: true,
      opacity: theme.groundKind === 'arctic' ? 0.36 : 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < barrelCount; i++) {
      for (let attempt = 0; attempt < 28; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.55);
        const z = theme.groundKind === 'dock' ? -7.5 + rand() * (hd + 3.0) : (rand() - 0.5) * (hd * 1.5);
        if (!canPlace(x, z, 1.25)) continue;

        const grp = new THREE.Group();
        grp.position.set(x, 0, z);
        const mesh = new THREE.Mesh(barrelGeo, barrelMat);
        mesh.position.y = 0.74;
        mesh.castShadow = true;
        const ao = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), this.contactAoMat!);
        ao.rotation.x = -Math.PI / 2;
        ao.position.y = 0.025;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.76, 16), barrelRingMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        grp.add(mesh, ao, ring);
        this.group.add(grp);

        const body = physics.createStaticBox(x, 0.74, z, 0.58, 0.74, 0.58, COLLISION_GROUPS.BARREL);
        this.barrels.push({
          id: this.nextBarrelId++,
          x,
          z,
          radius: 0.64,
          hp: 34,
          mesh: grp,
          body,
          alive: true,
        });
        occupied.push({ x, z, r: 1.2 });
        break;
      }
    }
  }

  private buildTheaterLandmarks(
    op: OperationDef,
    physics: PhysicsWorld,
    textures: TextureBank,
    hw: number,
    hd: number
  ): void {
    const kind = op.theme.groundKind;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x586470, roughness: 0.5, metalness: 0.62 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.85, metalness: 0.1 });

    if (kind === 'desert') {
      // OP-01 DUSTBREAK: Desert Helipad + Convoy Runway + Feathered Sand Drifts + Merged Sandbag Bunkers + Detailed Armored Humvee!
      const runway = new THREE.Mesh(
        new THREE.PlaneGeometry(hw * 2 - 4, 8.0),
        new THREE.MeshStandardMaterial({ color: 0x383632, roughness: 0.88 })
      );
      runway.rotation.x = -Math.PI / 2;
      runway.position.y = 0.015;
      runway.receiveShadow = true;
      this.group.add(runway);

      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf0b238, transparent: true, opacity: 0.55, depthWrite: false });
      const dashGeos: THREE.BufferGeometry[] = [];
      for (let x = -hw + 6; x <= hw - 6; x += 6.5) {
        if (Math.abs(x) < 6.5) continue;
        const dg = new THREE.PlaneGeometry(3.0, 0.26);
        dg.rotateX(-Math.PI / 2);
        dg.translate(x, 0.025, 0);
        dashGeos.push(dg);
      }
      addMergedBatch(this.group, dashGeos, stripeMat);

      // Subtle warm wind-streaked elliptical desert dune ripples (NO bright white spotlight blobs!)
      const sandDriftMat = new THREE.MeshBasicMaterial({
        map: textures.getSoftDriftTexture('172, 128, 72', 0.34),
        transparent: true,
        depthWrite: false,
      });
      for (const [px, pz, pr] of [
        [-13, -9, 13],
        [14, -7, 11],
        [-9, 9, 12],
        [12, 10, 14],
      ]) {
        const patch = new THREE.Mesh(new THREE.PlaneGeometry(pr * 1.45, pr * 0.58), sandDriftMat);
        patch.rotation.x = -Math.PI / 2;
        patch.rotation.z = 0.32;
        patch.position.set(px, 0.022, pz);
        this.group.add(patch);
      }

      // Merged Sandbag Bunkers flanking northern approach
      const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xbda275, roughness: 0.92 });
      const bagGeos: THREE.BufferGeometry[] = [];
      for (const sx of [-9.5, 9.5]) {
        for (let row = 0; row < 2; row++) {
          for (let col = -1; col <= 1; col++) {
            const bg = new THREE.BoxGeometry(1.15, 0.42, 0.72);
            bg.translate(sx + col * 1.18, 0.22 + row * 0.4, -6.5 + (row % 2) * 0.12);
            bagGeos.push(bg);
          }
        }
      }
      addMergedBatch(this.group, bagGeos, sandbagMat, true, true);

      this.addHelipad(0, 0, 0xf5a623);
      this.buildArmoredHumvee(-12.5, -10.5, 0.35, 0x9c8862);
      this.buildArmoredHumvee(hw - 6.5, hd - 9.0, Math.PI - 0.2, 0x867452);
    } else if (kind === 'dock') {
      // OP-02 BLACKHARBOR: Animated TSL Ocean Bay + Rapier Seawall Collider + 3D Navigation Buoys + Yellow Gantry Crane!
      const waterMat = createAnimatedSurfaceMaterial(0x0b2a48, 0x1c5d8f, 1.5, 'water');
      const oceanBay = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 + 24, 18), waterMat);
      oceanBay.rotation.x = -Math.PI / 2;
      oceanBay.position.set(0, 0.03, -hd + 8.5);
      this.group.add(oceanBay);

      // Seawall invisible Rapier collider along z = -hd + 17.5 so units never step into water!
      physics.createStaticBox(0, 1.5, -hd + 17.2, hw + 2, 1.5, 0.5, COLLISION_GROUPS.WALL);

      const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4be28, transparent: true, opacity: 0.88, depthWrite: false });
      const quayLine = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 2, 0.9), yellowMat);
      quayLine.rotation.x = -Math.PI / 2;
      quayLine.position.set(0, 0.04, -hd + 17.5);
      this.group.add(quayLine);

      // Merged Mooring Bollards + 3D Striped Navigation Buoys with Top Beacons
      const bollardMat = new THREE.MeshStandardMaterial({ color: 0xe6a825, roughness: 0.45, metalness: 0.6 });
      const bollardGeos: THREE.BufferGeometry[] = [];
      const buoyBodyGeos: THREE.BufferGeometry[] = [];
      const buoyLampGeos: THREE.BufferGeometry[] = [];
      for (let bx = -24; bx <= 24; bx += 8) {
        const bg = new THREE.CylinderGeometry(0.32, 0.42, 0.95, 8);
        bg.translate(bx, 0.48, -hd + 17.4);
        bollardGeos.push(bg);

        if (Math.abs(bx) % 16 === 8) {
          const cone = new THREE.ConeGeometry(0.6, 1.35, 8);
          cone.translate(bx, 0.65, -hd + 14.0);
          buoyBodyGeos.push(cone);
          const lamp = new THREE.SphereGeometry(0.22, 8, 8);
          lamp.translate(bx, 1.4, -hd + 14.0);
          buoyLampGeos.push(lamp);
        }
      }
      addMergedBatch(this.group, bollardGeos, bollardMat, true, false);
      addMergedBatch(
        this.group,
        buoyBodyGeos,
        new THREE.MeshStandardMaterial({ color: 0xc93224, roughness: 0.42, metalness: 0.3 })
      );
      addMergedBatch(this.group, buoyLampGeos, new THREE.MeshBasicMaterial({ color: 0xffd84a }));

      // Merged Towering Yellow Industrial Gantry Crane with Cross-Truss Bracing & Bolted Steel Footings
      const craneYellow = new THREE.MeshStandardMaterial({ color: 0xd99b1e, roughness: 0.42, metalness: 0.55 });
      const craneGeos: THREE.BufferGeometry[] = [];
      const braceGeos: THREE.BufferGeometry[] = [];
      for (const cx of [-10.5, 10.5]) {
        const legA = new THREE.BoxGeometry(0.65, 9.8, 0.65);
        legA.translate(cx - 0.55, 4.9, -7.5);
        craneGeos.push(legA);
        const legB = new THREE.BoxGeometry(0.65, 9.8, 0.65);
        legB.translate(cx + 0.55, 4.9, -7.5);
        craneGeos.push(legB);

        // Diagonal truss X-bracing up the gantry legs
        for (let h = 1.6; h <= 8.0; h += 2.1) {
          const cross = new THREE.BoxGeometry(1.4, 0.22, 0.5);
          cross.rotateZ(0.55);
          cross.translate(cx, h, -7.5);
          braceGeos.push(cross);
          const cross2 = new THREE.BoxGeometry(1.4, 0.22, 0.5);
          cross2.rotateZ(-0.55);
          cross2.translate(cx, h, -7.5);
          braceGeos.push(cross2);
        }

        const foot = new THREE.BoxGeometry(2.1, 0.68, 3.8);
        foot.translate(cx, 0.34, -7.5);
        braceGeos.push(foot);
        this.addContactShadow(cx, -7.5, 3.6, 5.0);
      }
      const beam = new THREE.BoxGeometry(24, 1.15, 1.45);
      beam.translate(0, 9.6, -7.5);
      craneGeos.push(beam);
      addMergedBatch(this.group, craneGeos, craneYellow, true, false);
      addMergedBatch(this.group, braceGeos, steelMat, true, false);

      // Subtle painted dock cargo bay circle (muted so it doesn't overpower the scene)
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.2, 4.55, 32),
        new THREE.MeshBasicMaterial({ color: 0x38b8e0, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      this.group.add(ring);
    } else if (kind === 'foundry') {
      // OP-03 IRON FOUNDRY: Twin Glowing TSL Molten Magma Channels with Sharp Basalt Crust Cracks + Rim Heat Glow!
      const lavaMat = createAnimatedSurfaceMaterial(0xff4200, 0xffe266, 2.0, 'lava');
      const trenchN = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 4, 3.2), lavaMat);
      trenchN.rotation.x = -Math.PI / 2;
      trenchN.position.set(0, 0.025, -9.8);
      const trenchS = trenchN.clone();
      trenchS.position.z = 9.8;
      this.group.add(trenchN, trenchS);

      // Warm rim heat strips flanking concrete trench edges
      const rimMat = new THREE.MeshBasicMaterial({ color: 0xff6e1a, transparent: true, opacity: 0.5, depthWrite: false });
      const rimGeos: THREE.BufferGeometry[] = [];
      for (const rz of [-11.55, -8.05, 8.05, 11.55]) {
        const rg = new THREE.PlaneGeometry(hw * 2 - 4, 0.32);
        rg.rotateX(-Math.PI / 2);
        rg.translate(0, 0.032, rz);
        rimGeos.push(rg);
      }
      addMergedBatch(this.group, rimGeos, rimMat);

      const bridgeGeos: THREE.BufferGeometry[] = [];
      for (const bx of [-13, 0, 13]) {
        const bn = new THREE.BoxGeometry(5.2, 0.16, 4.2);
        bn.translate(bx, 0.06, -9.8);
        bridgeGeos.push(bn);
        const bs = new THREE.BoxGeometry(5.2, 0.16, 4.2);
        bs.translate(bx, 0.06, 9.8);
        bridgeGeos.push(bs);
      }
      addMergedBatch(this.group, bridgeGeos, steelMat, false, true);

      const plate = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.8, 0.1, 12), steelMat);
      plate.position.y = 0.03;
      const hazardRing = new THREE.Mesh(
        new THREE.RingGeometry(4.8, 5.4, 24),
        new THREE.MeshBasicMaterial({ color: 0xff7722, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
      );
      hazardRing.rotation.x = -Math.PI / 2;
      hazardRing.position.y = 0.1;
      this.group.add(plate, hazardRing);
    } else if (kind === 'arctic') {
      // OP-04 FROSTLINE: True Geodesic Radar Dome (Positioned cleanly below top banner!) + Soft Feathered Snowdrifts!
      const domeMat = new THREE.MeshStandardMaterial({ color: 0xeaf4fc, roughness: 0.42, metalness: 0.18 });
      const domeGroup = new THREE.Group();
      domeGroup.position.set(0, 0, -12.8);
      this.addContactShadow(0, -12.8, 9.2, 9.2);

      const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.85, 1.85, 16), steelMat);
      domeBase.position.y = 0.92;
      domeBase.castShadow = true;

      const cyanBand = new THREE.Mesh(
        new THREE.CylinderGeometry(3.52, 3.52, 0.24, 16),
        new THREE.MeshBasicMaterial({ color: 0x38e2ff })
      );
      cyanBand.position.y = 1.84;

      const domeGeo = new THREE.IcosahedronGeometry(3.12, 1);
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.y = 3.25;
      dome.castShadow = true;

      // Geodesic steel triangular wireframe overlay (unmistakable arctic radome look!)
      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(3.16, 1)),
        new THREE.LineBasicMaterial({ color: 0x2c4a62, transparent: true, opacity: 0.75 })
      );
      wire.position.y = 3.25;

      // Rotating radar dish mast crowning the dome
      const dishRig = new THREE.Group();
      dishRig.position.set(0, 6.45, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 8), steelMat);
      const dish = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 0.22), steelMat);
      dish.position.y = 0.65;
      dishRig.add(mast, dish);
      this.radarDishes.push(dishRig);

      domeGroup.add(domeBase, cyanBand, dome, wire, dishRig);
      this.group.add(domeGroup);
      physics.createStaticBox(0, 2.2, -12.8, 3.6, 2.2, 3.6, COLLISION_GROUPS.COVER);

      // Soft feathered snowdrift decals (ZERO harsh polygons!)
      const snowDriftMat = new THREE.MeshBasicMaterial({
        map: textures.getSoftDriftTexture('242, 249, 255'),
        transparent: true,
        depthWrite: false,
      });
      for (const [sx, sz, sr] of [
        [-11, -5.5, 10.5],
        [11, -5.5, 10.0],
        [-13, 8, 12.0],
        [13, 7, 11.5],
      ]) {
        const drift = new THREE.Mesh(new THREE.PlaneGeometry(sr, sr), snowDriftMat);
        drift.rotation.x = -Math.PI / 2;
        drift.position.set(sx, 0.024, sz);
        this.group.add(drift);
      }

      const iceStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(hw * 2 - 4, 8.8),
        new THREE.MeshStandardMaterial({ color: 0x7094b0, roughness: 0.32, metalness: 0.18 })
      );
      iceStrip.rotation.x = -Math.PI / 2;
      iceStrip.position.y = 0.015;
      iceStrip.receiveShadow = true;
      this.group.add(iceStrip);

      this.addHelipad(0, 0, 0x38e2ff);
    } else {
      // OP-05 CITADEL ZERO & ENDLESS: Fortified Command Plaza + High-Contrast Metallic Czech Hedgehogs + Steel Fire Braziers + Detailed Armored Truck!
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.08, 8), concreteMat);
      plaza.position.y = 0.02;
      plaza.receiveShadow = true;
      this.group.add(plaza);

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(4.4, 5.0, 8),
        new THREE.MeshBasicMaterial({ color: 0xf5a623, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.08;
      this.group.add(innerRing);

      const bandEW = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 4, 6.2), new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.88 }));
      bandEW.rotation.x = -Math.PI / 2;
      bandEW.position.y = 0.012;
      bandEW.receiveShadow = true;
      const bandNS = new THREE.Mesh(new THREE.PlaneGeometry(6.2, hd * 2 - 4), new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.88 }));
      bandNS.rotation.x = -Math.PI / 2;
      bandNS.position.y = 0.013;
      bandNS.receiveShadow = true;
      this.group.add(bandEW, bandNS);

      // Merged High-Contrast Steel Czech-Hedgehog Anti-Tank Traps + Fire Braziers with Soft Glow Halos!
      const trapGeos: THREE.BufferGeometry[] = [];
      const tipGeos: THREE.BufferGeometry[] = [];
      const firePoolMat = new THREE.MeshBasicMaterial({
        map: textures.getFloodlightPoolTexture('rgba(255, 118, 28, 0.55)'),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const trapCoords: [number, number][] = [
        [-8.5, -7.2],
        [8.5, -7.2],
        [-8.5, 7.2],
        [8.5, 7.2],
      ];
      for (const [tx, tz] of trapCoords) {
        for (const [rx, ry, rz] of [
          [0.72, 0.2, 0.72],
          [-0.72, 0.5, 0.72],
          [0.72, -0.5, -0.72],
        ]) {
          const b = new THREE.BoxGeometry(0.32, 2.4, 0.32);
          b.rotateX(rx);
          b.rotateY(ry);
          b.rotateZ(rz);
          b.translate(tx, 0.85, tz);
          trapGeos.push(b);
        }
        // Steel fire drum beside trap with bright yellow cap & warm ground glow pool
        const bx = tx + (tx > 0 ? -1.6 : 1.6);
        const drum = new THREE.CylinderGeometry(0.36, 0.4, 0.72, 8);
        drum.translate(bx, 0.36, tz);
        trapGeos.push(drum);

        const ember = new THREE.SphereGeometry(0.28, 8, 6);
        ember.translate(bx, 0.76, tz);
        tipGeos.push(ember);

        const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), firePoolMat);
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(bx, 0.04, tz);
        this.group.add(glow);
      }
      addMergedBatch(this.group, trapGeos, new THREE.MeshStandardMaterial({ color: 0x7e8a96, roughness: 0.44, metalness: 0.72 }), true, false);
      addMergedBatch(this.group, tipGeos, new THREE.MeshBasicMaterial({ color: 0xff8c22 }));

      this.buildArmoredHumvee(-12.5, 0, Math.PI / 2, 0x56606a);
    }
  }

  private addHelipad(x: number, z: number, accentHex: number): void {
    const padDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.5, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x353c44, roughness: 0.75, metalness: 0.25 })
    );
    padDeck.position.set(x, 0.04, z);
    padDeck.receiveShadow = true;
    this.group.add(padDeck);

    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 4.5, 32),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(x, 0.1, z);
    this.group.add(padRing);

    const hMat = new THREE.MeshBasicMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.58, depthWrite: false });
    const hL = new THREE.PlaneGeometry(0.5, 3.0);
    hL.rotateX(-Math.PI / 2);
    hL.translate(x - 1.0, 0.105, z);
    const hR = new THREE.PlaneGeometry(0.5, 3.0);
    hR.rotateX(-Math.PI / 2);
    hR.translate(x + 1.0, 0.105, z);
    const hC = new THREE.PlaneGeometry(2.1, 0.5);
    hC.rotateX(-Math.PI / 2);
    hC.translate(x, 0.105, z);
    addMergedBatch(this.group, [hL, hR, hC], hMat);
  }

  private addContactShadow(x: number, z: number, w: number, d: number): void {
    if (!this.contactAoMat) return;
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.contactAoMat);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(x, 0.024, z);
    this.group.add(ao);
  }

  private buildArmoredHumvee(x: number, z: number, rotY: number, baseColor: number): void {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;
    this.addContactShadow(x, z, 4.4, 6.4);

    const hullMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.56, metalness: 0.36 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.48, metalness: 0.68 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x7b8692, roughness: 0.35, metalness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x16344a, roughness: 0.12, metalness: 0.88, emissive: 0x0b1f30, emissiveIntensity: 0.4 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2c2 });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xffa022 });

    // Merged hull + sloped armored hood + cab + flared wheel fenders + turret ring + gun shield
    const hullGeos: THREE.BufferGeometry[] = [];
    const body = new THREE.BoxGeometry(2.45, 0.86, 4.95);
    body.translate(0, 0.96, 0);
    hullGeos.push(body);
    const hood = new THREE.BoxGeometry(2.08, 0.42, 1.55);
    hood.rotateX(0.14);
    hood.translate(0, 1.48, -1.52);
    hullGeos.push(hood);
    const cab = new THREE.BoxGeometry(2.18, 0.84, 2.25);
    cab.translate(0, 1.8, 0.25);
    hullGeos.push(cab);
    const turretRing = new THREE.CylinderGeometry(0.54, 0.6, 0.34, 10);
    turretRing.translate(0, 2.34, 0.2);
    hullGeos.push(turretRing);
    const gunShield = new THREE.BoxGeometry(0.85, 0.55, 0.12);
    gunShield.translate(0, 2.6, -0.25);
    hullGeos.push(gunShield);
    addMergedBatch(grp, hullGeos, hullMat, true, false);

    // Merged tires + front bullbar + slotted radiator grille + roof .50 cal M2 + ammo box + spare tire
    const darkGeos: THREE.BufferGeometry[] = [];
    const rimGeos: THREE.BufferGeometry[] = [];
    for (const [wx, wz] of [
      [-1.26, -1.52],
      [1.26, -1.52],
      [-1.26, 1.48],
      [1.26, 1.48],
    ]) {
      const w = new THREE.CylinderGeometry(0.55, 0.55, 0.46, 10);
      w.rotateZ(Math.PI / 2);
      w.translate(wx, 0.55, wz);
      darkGeos.push(w);
      const rim = new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8);
      rim.rotateZ(Math.PI / 2);
      rim.translate(wx, 0.55, wz);
      rimGeos.push(rim);
    }
    const bullbar = new THREE.BoxGeometry(2.2, 0.44, 0.22);
    bullbar.translate(0, 0.92, -2.56);
    darkGeos.push(bullbar);
    const grille = new THREE.BoxGeometry(1.3, 0.42, 0.14);
    grille.translate(0, 1.15, -2.46);
    darkGeos.push(grille);
    const gunBarrel = new THREE.CylinderGeometry(0.06, 0.08, 1.85, 6);
    gunBarrel.rotateX(Math.PI / 2);
    gunBarrel.translate(0, 2.6, -0.82);
    darkGeos.push(gunBarrel);
    const ammoBox = new THREE.BoxGeometry(0.32, 0.26, 0.42);
    ammoBox.translate(0.28, 2.52, -0.02);
    darkGeos.push(ammoBox);
    const spare = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 10);
    spare.rotateX(Math.PI / 2);
    spare.translate(0, 1.15, 2.58);
    darkGeos.push(spare);
    addMergedBatch(grp, darkGeos, darkSteel, false, false);
    addMergedBatch(grp, rimGeos, rimMat, false, false);

    // Armored front windshield + left/right side windows
    const glassGeos: THREE.BufferGeometry[] = [];
    const ws = new THREE.BoxGeometry(1.92, 0.52, 0.14);
    ws.translate(0, 1.86, -0.88);
    glassGeos.push(ws);
    const winL = new THREE.BoxGeometry(0.14, 0.46, 1.65);
    winL.translate(-1.08, 1.86, 0.22);
    glassGeos.push(winL);
    const winR = new THREE.BoxGeometry(0.14, 0.46, 1.65);
    winR.translate(1.08, 1.86, 0.22);
    glassGeos.push(winR);
    addMergedBatch(grp, glassGeos, glassMat);

    // Headlights & amber marker signals
    const hlL = new THREE.BoxGeometry(0.36, 0.22, 0.12);
    hlL.translate(-0.78, 1.12, -2.5);
    const hlR = new THREE.BoxGeometry(0.36, 0.22, 0.12);
    hlR.translate(0.78, 1.12, -2.5);
    addMergedBatch(grp, [hlL, hlR], lightMat);

    const sigL = new THREE.BoxGeometry(0.22, 0.14, 0.12);
    sigL.translate(-1.05, 1.12, -2.48);
    const sigR = new THREE.BoxGeometry(0.22, 0.14, 0.12);
    sigR.translate(1.05, 1.12, -2.48);
    addMergedBatch(grp, [sigL, sigR], amberMat);

    this.group.add(grp);
  }

  public updateSunTarget(x: number, z: number): void {
    if (!this.sunLight) return;
    this.sunLight.target.position.set(x, 0, z);
    this.sunLight.position.set(x + this.sunOffset[0], this.sunOffset[1], z + this.sunOffset[2]);
    this.sunLight.target.updateMatrixWorld();
  }

  public updateAmbient(dt: number): void {
    for (const dish of this.radarDishes) {
      dish.rotation.y += dt * 0.95;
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
    this.radarDishes = [];
    if (this.group.parent === scene) {
      scene.remove(this.group);
    }
  }
}
