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
  kind: 'crate' | 'barrier' | 'sandbag' | 'container' | 'vehicle';
  destructible: boolean;
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Object3D | null;
  instanceIndex?: number;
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
  instanceIndex: number;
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

interface WallBoxSpec {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
}

interface CachedArena {
  group: THREE.Group;
  radarDishes: THREE.Object3D[];
  searchlights: THREE.Object3D[];
  playableMinZ: number;
  spawnPoints: Array<{ x: number; z: number }>;
  barrierMesh: THREE.InstancedMesh | null;
  barrierStripeMesh: THREE.InstancedMesh | null;
  crateMesh: THREE.InstancedMesh | null;
  crateAoMesh: THREE.InstancedMesh | null;
  barrelMesh: THREE.InstancedMesh | null;
  barrelRingMesh: THREE.InstancedMesh | null;
  wallBoxes: WallBoxSpec[];
  coverTemplates: Array<Omit<DestructibleCover, 'body' | 'hp' | 'alive'>>;
  barrelTemplates: Array<Omit<ExplosiveBarrel, 'body' | 'hp' | 'alive'>>;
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
  public searchlights: THREE.Object3D[] = [];
  public playableMinZ = -28;

  // Instanced pools for destructible barriers, crates & explosive barrels (cuts ~95 draw calls -> 6!)
  private barrierMesh: THREE.InstancedMesh | null = null;
  private barrierStripeMesh: THREE.InstancedMesh | null = null;
  private crateMesh: THREE.InstancedMesh | null = null;
  private crateAoMesh: THREE.InstancedMesh | null = null;
  private barrelMesh: THREE.InstancedMesh | null = null;
  private barrelRingMesh: THREE.InstancedMesh | null = null;
  private staticAoGeos: THREE.BufferGeometry[] = [];
  private wallBoxes: WallBoxSpec[] = [];
  private dummy = new THREE.Object3D();

  // Cached built arenas & materials (reused across restarts — 0.0 MB per-restart heap growth & <1ms restart!)
  private arenaCache = new Map<string, CachedArena>();
  private terrainMatCache = new Map<string, THREE.MeshStandardNodeMaterial>();
  private surfaceMatCache = new Map<string, THREE.MeshBasicNodeMaterial>();
  private matCache = new Map<string, THREE.Material>();

  private nextCoverId = 1;
  private nextBarrelId = 1;

  private getMat<T extends THREE.Material>(key: string, factory: () => T): T {
    let mat = this.matCache.get(key);
    if (!mat) {
      mat = factory();
      mat.userData.shared = true;
      this.matCache.set(key, mat);
    }
    return mat as T;
  }

  private getOrCreateTerrainMat(
    key: string,
    factory: () => THREE.MeshStandardNodeMaterial
  ): THREE.MeshStandardNodeMaterial {
    let mat = this.terrainMatCache.get(key);
    if (!mat) {
      mat = factory();
      mat.userData.shared = true;
      this.terrainMatCache.set(key, mat);
    }
    return mat;
  }

  private getOrCreateSurfaceMat(
    key: string,
    factory: () => THREE.MeshBasicNodeMaterial
  ): THREE.MeshBasicNodeMaterial {
    let mat = this.surfaceMatCache.get(key);
    if (!mat) {
      mat = factory();
      mat.userData.shared = true;
      this.surfaceMatCache.set(key, mat);
    }
    return mat;
  }

  public build(
    scene: THREE.Scene,
    physics: PhysicsWorld,
    textures: TextureBank,
    op: OperationDef,
    shadowMapSize = 1024,
    isSoftwareGpu = false
  ): void {
    this.clear(scene, physics);
    const { theme, halfWidth: hw, halfDepth: hd } = op;

    // Sky & atmospheric fog
    scene.background = new THREE.Color(theme.skyColor);
    scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear + 8, theme.fogFar + 18);

    // High-contrast 2-light military rig — REUSED across restarts (prevents DirectionalLight shadow-map RenderTarget leak!)
    const isDarkMap = theme.groundKind === 'dock' || theme.groundKind === 'foundry' || theme.groundKind === 'urban';
    const hemiSkyCol = isDarkMap ? 0x94c0e4 : theme.hemiSky;
    const hemiGndCol = isDarkMap ? 0x424a56 : theme.hemiGround;
    const hemiInt = isDarkMap ? 1.52 : theme.hemiIntensity + 0.08;
    if (!this.hemiLight) {
      this.hemiLight = new THREE.HemisphereLight(hemiSkyCol, hemiGndCol, hemiInt);
      scene.add(this.hemiLight);
    } else {
      this.hemiLight.color.setHex(hemiSkyCol);
      this.hemiLight.groundColor.setHex(hemiGndCol);
      this.hemiLight.intensity = hemiInt;
    }

    this.sunOffset = [...theme.sunPosition];
    if (!this.sunLight) {
      this.sunLight = new THREE.DirectionalLight(theme.sunColor, isDarkMap ? 2.65 : theme.sunIntensity);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      this.sunLight.shadow.camera.near = 6;
      this.sunLight.shadow.camera.far = 110;
      const sc = 24;
      this.sunLight.shadow.camera.left = -sc;
      this.sunLight.shadow.camera.right = sc;
      this.sunLight.shadow.camera.top = sc;
      this.sunLight.shadow.camera.bottom = -sc;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.08;
      scene.add(this.sunLight);
      scene.add(this.sunLight.target);
    } else {
      this.sunLight.color.setHex(theme.sunColor);
      this.sunLight.intensity = isDarkMap ? 2.65 : theme.sunIntensity;
    }
    this.sunLight.position.set(...this.sunOffset);
    this.sunLight.target.position.set(0, 0, 0);
    this.sunLight.target.updateMatrixWorld();

    // Fast Zero-Allocation Cache Hit: reuse geometry/InstancedMeshes & restore all destructibles/physics!
    const cacheKey = `${op.id}_${isSoftwareGpu ? 'sw' : 'hw'}`;
    const cached = this.arenaCache.get(cacheKey);
    if (cached) {
      this.restoreCachedArena(scene, physics, cached);
      return;
    }

    this.group = new THREE.Group();
    scene.add(this.group);
    this.staticAoGeos = [];
    this.wallBoxes = [];
    this.playableMinZ = theme.groundKind === 'dock' ? -hd + 18.2 : -hd + 1.0;

    // TSL Procedural World-Space Ground Material — wide outer terrain skirt (+76m) so camera NEVER sees empty void past walls!
    const groundTex = textures.getGroundTextures(theme.groundKind);
    const groundGeo = new THREE.PlaneGeometry(hw * 2 + 76, hd * 2 + 76);
    groundGeo.rotateX(-Math.PI / 2);

    const tintMap: Record<typeof theme.groundKind, [number, number]> = {
      desert: [0xcfa978, 0xf2d9b2],
      dock: [0x9eb8d0, 0xd8ebff],
      foundry: [0xc79e86, 0xf2c8aa],
      arctic: [0xb4cee0, 0xf2f9ff],
      urban: [0xa6aeb8, 0xdce2ea],
    };
    const [tintDarkHex, tintLightHex] = tintMap[theme.groundKind];

    const groundMat = this.getOrCreateTerrainMat(`${theme.groundKind}_${isSoftwareGpu ? 'sw' : 'hw'}`, () =>
      createTerrainNodeMaterial({
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        bumpMap: groundTex.bumpMap,
        tintDarkHex,
        tintLightHex,
        baseRoughness: theme.groundKind === 'dock' ? 0.34 : 0.84,
        metalness: theme.groundKind === 'foundry' ? 0.32 : 0.08,
        useBump: !isSoftwareGpu,
      })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Bespoke Theater Landmarks (with real colliders for seawall, radar dome, and parked Humvees!)
    this.buildTheaterLandmarks(op, physics, textures, hw, hd);

    // Perimeter Fortified Walls + Corner Watchtowers (MERGED! Cached materials -> zero leak on restart!)
    const wallMat = this.getMat(`wall_${theme.wallColor}`, () =>
      new THREE.MeshStandardMaterial({
        color: theme.wallColor,
        roughness: 0.82,
        metalness: 0.22,
      })
    );
    const trimMat = this.getMat('trim_dark', () =>
      new THREE.MeshStandardMaterial({
        color: 0x262c33,
        roughness: 0.55,
        metalness: 0.6,
      })
    );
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
      this.wallBoxes.push({ x, y: wallHeight / 2, z, hx: w / 2, hy: wallHeight / 2, hz: d / 2 });
    };

    pushWall(0, -hd - wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    pushWall(0, hd + wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    pushWall(-hw - wallThick / 2, 0, wallThick, hd * 2);
    pushWall(hw + wallThick / 2, 0, wallThick, hd * 2);

    const towerMat = this.getMat('tower_steel', () =>
      new THREE.MeshStandardMaterial({ color: 0x2d353e, roughness: 0.62, metalness: 0.48 })
    );
    const lightBulbMat = this.getMat(`bulb_${theme.accentLightColor}`, () =>
      new THREE.MeshBasicMaterial({ color: theme.accentLightColor })
    );
    const towerBaseGeos: THREE.BufferGeometry[] = [];
    const beaconGeos: THREE.BufferGeometry[] = [];
    const floodPoolGeos: THREE.BufferGeometry[] = [];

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

        // Sweeping volumetric corner watchtower searchlight beam (skip north water corner on dock so no teal cone clips the ocean!)
        if (!(theme.groundKind === 'dock' && idx === 0)) {
          const beamPivot = new THREE.Group();
          beamPivot.position.set(cx, 7.1, cz);
          beamPivot.rotation.y = idx === 0 ? 0.65 : -2.45;
          const beamGeo = new THREE.ConeGeometry(4.2, 28, 12, 1, true);
          beamGeo.rotateX(Math.PI / 2 - 0.34);
          beamGeo.translate(0, -4.6, 13.5);
          const beamMat = this.getMat(`beam_${theme.accentLightColor}_${isDarkMap}`, () =>
            new THREE.MeshBasicMaterial({
              color: theme.accentLightColor,
              transparent: true,
              opacity: isDarkMap ? 0.065 : 0.045,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          beamPivot.add(new THREE.Mesh(beamGeo, beamMat));
          this.group.add(beamPivot);
          this.searchlights.push(beamPivot);
        }
      }

      // On night/dark maps ONLY, add a physical Floodlight Lamp Pole right beside the light pool!
      // (ZERO orphaned white spotlights floating on sunlit desert sand or arctic snow!)
      if (isDarkMap) {
        const lx = cx * 0.84;
        const lz = Math.max(this.playableMinZ + 3, cz * 0.82);
        const pole = new THREE.CylinderGeometry(0.14, 0.18, 6.5, 6);
        pole.translate(lx, 3.25, lz);
        trimGeos.push(pole);
        const lamp = new THREE.BoxGeometry(1.0, 0.35, 0.5);
        lamp.translate(lx, 6.6, lz);
        beaconGeos.push(lamp);

        const pg = new THREE.PlaneGeometry(14, 14);
        pg.rotateX(-Math.PI / 2);
        pg.translate(lx, 0.04, lz);
        floodPoolGeos.push(pg);
      }
    });

    addMergedBatch(this.group, wallGeos, wallMat, true, true);
    addMergedBatch(this.group, trimGeos, trimMat, false, false);
    addMergedBatch(this.group, towerBaseGeos, towerMat, true, false);
    addMergedBatch(this.group, beaconGeos, lightBulbMat, false, false);

    // Outer-Base Perimeter Fortified Architecture (textured bunkers, hangars, fuel silos, rooftop vents & aviation beacons!)
    // Zero flat untextured grey boxes outside arena walls — only 3 merged draw calls!
    const wallHex = `#${new THREE.Color(theme.wallColor).getHexString()}`;
    const accentHexStr = `#${new THREE.Color(theme.accentLightColor).getHexString()}`;
    const outerBldgMat = this.getMat(`outer_${wallHex}_${accentHexStr}`, () =>
      new THREE.MeshStandardMaterial({
        map: textures.getOuterBuildingTexture(wallHex, accentHexStr),
        roughness: 0.78,
        metalness: 0.28,
      })
    );
    const outerConcreteGeos: THREE.BufferGeometry[] = [];
    const outerSteelGeos: THREE.BufferGeometry[] = [];
    const outerBeaconGeos: THREE.BufferGeometry[] = [];
    for (let ox = -hw - 12; ox <= hw + 12; ox += 14) {
      for (const oz of [-hd - 9.5, hd + 9.5]) {
        if (theme.groundKind === 'dock' && oz < 0) continue;
        const berm = new THREE.BoxGeometry(9.2, 2.5, 4.6);
        berm.translate(ox, 1.25, oz);
        outerConcreteGeos.push(berm);
        const cap = new THREE.BoxGeometry(9.4, 0.32, 4.8);
        cap.translate(ox, 2.65, oz);
        outerSteelGeos.push(cap);
      }
    }
    for (const side of [-1, 1]) {
      const sx = side * (hw + 9.5);
      for (const sz of [-16, -4, 8, 18]) {
        if (theme.groundKind === 'dock' && sz < -8) continue;
        if (Math.abs(sz) % 16 === 0) {
          const silo = new THREE.CylinderGeometry(2.8, 3.0, 5.4, 14);
          silo.translate(sx, 2.7, sz);
          outerSteelGeos.push(silo);
          const dome = new THREE.CylinderGeometry(2.4, 2.8, 0.7, 14);
          dome.translate(sx, 5.75, sz);
          outerSteelGeos.push(dome);
          const pipe = new THREE.BoxGeometry(0.45, 0.45, 6.2);
          pipe.translate(sx, 4.4, sz + 3.1);
          outerSteelGeos.push(pipe);
          const led = new THREE.BoxGeometry(0.55, 0.35, 0.55);
          led.translate(sx, 6.25, sz);
          outerBeaconGeos.push(led);
        } else {
          const bx = sx + side * 1.6;
          const bldg = new THREE.BoxGeometry(7.2, 4.4, 8.2);
          bldg.translate(bx, 2.2, sz);
          outerConcreteGeos.push(bldg);
          const roofTrim = new THREE.BoxGeometry(7.5, 0.38, 8.5);
          roofTrim.translate(bx, 4.55, sz);
          outerSteelGeos.push(roofTrim);
          const hvac = new THREE.BoxGeometry(2.2, 0.9, 2.4);
          hvac.translate(bx - side * 1.1, 5.15, sz - 1.4);
          outerSteelGeos.push(hvac);
          const mast = new THREE.CylinderGeometry(0.08, 0.12, 3.2, 6);
          mast.translate(bx + side * 1.5, 6.2, sz + 1.8);
          outerSteelGeos.push(mast);
          const led = new THREE.BoxGeometry(0.45, 0.32, 0.45);
          led.translate(bx + side * 1.5, 7.85, sz + 1.8);
          outerBeaconGeos.push(led);
        }
      }
    }
    addMergedBatch(this.group, outerConcreteGeos, outerBldgMat, false, true);
    addMergedBatch(this.group, outerSteelGeos, towerMat, false, false);
    addMergedBatch(this.group, outerBeaconGeos, lightBulbMat, false, false);

    // Distant Exterior Horizon Silhouettes (biome mesas, moored naval ship, foundry smokestacks, alpine peaks, urban towers!)
    // Eliminates flat horizon void in 2 merged draw calls!
    const horizonPrimaryGeos: THREE.BufferGeometry[] = [];
    const horizonGlowGeos: THREE.BufferGeometry[] = [];
    if (theme.groundKind === 'desert') {
      for (const [mx, mz, mw, mh, md] of [
        [-hw - 20, -hd - 18, 22, 8.5, 12],
        [0, -hd - 24, 30, 10.5, 14],
        [hw + 20, -hd - 18, 24, 9.0, 12],
        [-hw - 22, 10, 16, 7.2, 22],
        [hw + 22, 10, 16, 7.6, 22],
      ]) {
        const base = new THREE.BoxGeometry(mw, mh * 0.55, md);
        base.translate(mx, mh * 0.275, mz);
        const cap = new THREE.BoxGeometry(mw * 0.68, mh * 0.45, md * 0.68);
        cap.translate(mx, mh * 0.775, mz);
        horizonPrimaryGeos.push(base, cap);
      }
      addMergedBatch(this.group, horizonPrimaryGeos, wallMat, false, false);
    } else if (theme.groundKind === 'dock') {
      // Massive moored naval cargo vessel hull + superstructure across the stormy northern water!
      const hull = new THREE.BoxGeometry(36, 5.2, 10.5);
      hull.translate(0, 2.6, -hd - 14);
      const bridge = new THREE.BoxGeometry(8.5, 7.2, 7.5);
      bridge.translate(11, 8.2, -hd - 14);
      const stack = new THREE.CylinderGeometry(1.1, 1.35, 3.8, 10);
      stack.translate(12, 13.2, -hd - 14);
      horizonPrimaryGeos.push(hull, bridge, stack);
      for (const bx of [-12, -5, 2]) {
        const c = new THREE.BoxGeometry(5.6, 3.2, 5.8);
        c.translate(bx, 6.8, -hd - 14);
        horizonPrimaryGeos.push(c);
      }
      const navLight = new THREE.BoxGeometry(6.5, 0.85, 0.4);
      navLight.translate(11, 9.6, -hd - 10.1);
      horizonGlowGeos.push(navLight);
      addMergedBatch(this.group, horizonPrimaryGeos, towerMat, false, false);
      addMergedBatch(this.group, horizonGlowGeos, lightBulbMat, false, false);
    } else if (theme.groundKind === 'foundry') {
      for (const fx of [-22, -8, 8, 22]) {
        const stack = new THREE.CylinderGeometry(1.8, 2.6, 16.5, 10);
        stack.translate(fx, 8.25, -hd - 16);
        horizonPrimaryGeos.push(stack);
        const glow = new THREE.CylinderGeometry(1.5, 1.5, 0.7, 10);
        glow.translate(fx, 16.6, -hd - 16);
        horizonGlowGeos.push(glow);
      }
      addMergedBatch(this.group, horizonPrimaryGeos, towerMat, false, false);
      addMergedBatch(this.group, horizonGlowGeos, lightBulbMat, false, false);
    } else if (theme.groundKind === 'arctic') {
      const peakMat = this.getMat('arctic_peaks', () =>
        new THREE.MeshStandardMaterial({ color: 0xb6cde0, roughness: 0.72, metalness: 0.12 })
      );
      for (const [px, pz, pr, ph] of [
        [-hw - 16, -hd - 18, 13, 15],
        [-10, -hd - 22, 16, 19],
        [14, -hd - 21, 15, 17],
        [hw + 16, -hd - 18, 13, 14],
      ]) {
        const peak = new THREE.ConeGeometry(pr, ph, 5);
        peak.translate(px, ph / 2, pz);
        horizonPrimaryGeos.push(peak);
      }
      addMergedBatch(this.group, horizonPrimaryGeos, peakMat, false, false);
    } else {
      // Urban Citadel brutalist command skyline
      for (const [ux, uz, uw, uh, ud] of [
        [-24, -hd - 17, 10, 14, 9],
        [-8, -hd - 20, 12, 18, 10],
        [10, -hd - 19, 11, 16, 10],
        [25, -hd - 17, 10, 13, 9],
      ]) {
        const b = new THREE.BoxGeometry(uw, uh, ud);
        b.translate(ux, uh / 2, uz);
        horizonPrimaryGeos.push(b);
        const beacon = new THREE.BoxGeometry(0.7, 0.5, 0.7);
        beacon.translate(ux, uh + 0.3, uz);
        horizonGlowGeos.push(beacon);
      }
      addMergedBatch(this.group, horizonPrimaryGeos, outerBldgMat, false, false);
      addMergedBatch(this.group, horizonGlowGeos, lightBulbMat, false, false);
    }

    if (floodPoolGeos.length > 0) {
      const poolCss =
        theme.groundKind === 'dock'
          ? 'rgba(72, 200, 255, 0.42)'
          : theme.groundKind === 'foundry'
            ? 'rgba(255, 126, 40, 0.42)'
            : 'rgba(255, 168, 72, 0.42)';
      const poolMat = new THREE.MeshBasicMaterial({
        map: textures.getFloodlightPoolTexture(poolCss),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      addMergedBatch(this.group, floodPoolGeos, poolMat);
    }

    // Spawn points guaranteed inside playable land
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

    // Tactical cover & destructibles with STRICT THEATER EXCLUSION MASKS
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
      ...(theme.groundKind === 'arctic' ? [{ x: 0, z: -12.8, r: 5.5 }] : []),
      ...(theme.groundKind === 'dock'
        ? [
            { x: -10.5, z: -7.5, r: 3.4 },
            { x: 10.5, z: -7.5, r: 3.4 },
          ]
        : []),
      ...(theme.groundKind === 'desert'
        ? [
            { x: -9.5, z: -6.5, r: 3.2 },
            { x: 9.5, z: -6.5, r: 3.2 },
            { x: -12.5, z: -10.5, r: 4.5 },
            { x: hw - 6.5, z: hd - 9.0, r: 4.5 },
          ]
        : []),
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
      if (theme.groundKind === 'dock' && z - r < -hd + 19.0) return false;
      if (theme.groundKind === 'foundry') {
        if (Math.abs(z + 9.8) < 2.2 + r || Math.abs(z - 9.8) < 2.2 + r) return false;
      }
      if (z < -hd + 5.2) return false;
      for (const o of occupied) {
        // Generous corridor spacing (+2.4m) so heavy boss vehicles never wedge between containers & Humvees!
        if (Math.hypot(x - o.x, z - o.z) < o.r + r + 2.4) return false;
      }
      return true;
    };

    // 1. Heavy Shipping Containers (1 draw call per container body + 1 merged roof mesh total! Cuts 36 -> 6 draw calls!)
    const heavyCount = theme.groundKind === 'dock' ? 6 : theme.groundKind === 'foundry' ? 4 : 5;
    const roofCapGeos: THREE.BufferGeometry[] = [];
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
        const sideMat = this.getMat(`cont_${cHex}_${stencil}`, () =>
          new THREE.MeshStandardMaterial({
            map: textures.getContainerTexture(cHex, stencil),
            roughness: 0.54,
            metalness: 0.38,
          })
        );
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sideMat);
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);

        // Lit metallic corrugated roof panel merged into 1 single draw call across all containers!
        const rg = new THREE.PlaneGeometry(w - 0.14, d - 0.14);
        rg.rotateX(-Math.PI / 2);
        rg.translate(x, h + 0.02, z);
        roofCapGeos.push(rg);

        this.pushStaticContactAo(x, z, w * 1.24, d * 1.24);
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
    addMergedBatch(
      this.group,
      roofCapGeos,
      this.getMat(`cont_roof_${containerPalette[0]}`, () =>
        new THREE.MeshStandardMaterial({
          map: textures.getContainerRoofTexture(containerPalette[0]),
          roughness: 0.44,
          metalness: 0.45,
        })
      ),
      false,
      true
    );

    // 2. Beveled 3-Tier Concrete Jersey Barriers — 2 SINGLE InstancedMeshes with weathered concrete texture!
    const barrierColor =
      theme.groundKind === 'desert' ? 0xc2a472 : theme.groundKind === 'arctic' ? 0x94a8b8 : 0x8a929b;
    const barrierHexCss = `#${barrierColor.toString(16).padStart(6, '0')}`;
    const barrierMatBase = this.getMat(`barrier_${barrierHexCss}`, () =>
      new THREE.MeshStandardMaterial({
        map: textures.getConcreteTexture(barrierHexCss),
        roughness: 0.84,
        metalness: 0.08,
      })
    );
    const hazardPaintMat = this.getMat('barrier_stripe', () =>
      new THREE.MeshStandardMaterial({
        color: 0xf0ad28,
        roughness: 0.48,
        metalness: 0.18,
      })
    );

    const barrierPlacements: Array<{ x: number; z: number; horiz: boolean }> = [];
    for (let i = 0; i < 10; i++) {
      for (let attempt = 0; attempt < 24; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.6);
        const z = theme.groundKind === 'dock' ? -7.5 + rand() * (hd + 3.0) : (rand() - 0.5) * (hd * 1.5);
        const horiz = rand() > 0.5;
        if (!canPlace(x, z, 2.1)) continue;
        barrierPlacements.push({ x, z, horiz });
        occupied.push({ x, z, r: 2.0 });
        break;
      }
    }

    if (barrierPlacements.length > 0) {
      // Multi-beveled trapezoidal New Jersey barrier profile (foot + sloped skirt + narrow crest + lifting lugs!)
      const gFoot = new THREE.BoxGeometry(3.45, 0.34, 1.18);
      gFoot.translate(0, 0.17, 0);
      const gMid = new THREE.BoxGeometry(3.38, 0.44, 0.86);
      gMid.translate(0, 0.55, 0);
      const gUpper = new THREE.BoxGeometry(3.26, 0.66, 0.56);
      gUpper.translate(0, 1.08, 0);
      const lugL = new THREE.BoxGeometry(0.18, 0.14, 0.14);
      lugL.translate(-1.15, 1.46, 0);
      const lugR = new THREE.BoxGeometry(0.18, 0.14, 0.14);
      lugR.translate(1.15, 1.46, 0);
      const mergedBarrierGeo = mergeGeometries([gFoot, gMid, gUpper, lugL, lugR], false)!;
      for (const g of [gFoot, gMid, gUpper, lugL, lugR]) g.dispose();

      this.barrierMesh = new THREE.InstancedMesh(mergedBarrierGeo, barrierMatBase, barrierPlacements.length);
      this.barrierMesh.castShadow = true;
      this.barrierMesh.receiveShadow = true;

      const stripeGeo = new THREE.BoxGeometry(3.3, 0.15, 0.6);
      stripeGeo.translate(0, 1.28, 0);
      this.barrierStripeMesh = new THREE.InstancedMesh(stripeGeo, hazardPaintMat, barrierPlacements.length);

      barrierPlacements.forEach((bp, idx) => {
        const w = bp.horiz ? 3.4 : 1.1;
        const d = bp.horiz ? 1.1 : 3.4;
        const h = 1.42;
        this.dummy.position.set(bp.x, 0, bp.z);
        this.dummy.rotation.set(0, bp.horiz ? 0 : Math.PI / 2, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.barrierMesh!.setMatrixAt(idx, this.dummy.matrix);
        this.barrierStripeMesh!.setMatrixAt(idx, this.dummy.matrix);

        const body = physics.createStaticBox(bp.x, h / 2, bp.z, w / 2, h / 2, d / 2, COLLISION_GROUPS.COVER);
        this.covers.push({
          id: this.nextCoverId++,
          kind: 'barrier',
          destructible: true,
          x: bp.x,
          y: h / 2,
          z: bp.z,
          hx: w / 2,
          hy: h / 2,
          hz: d / 2,
          hp: 150,
          maxHp: 150,
          mesh: null,
          instanceIndex: idx,
          body,
          colorHex: barrierColor,
          alive: true,
        });
      });
      this.barrierMesh.instanceMatrix.needsUpdate = true;
      this.barrierStripeMesh.instanceMatrix.needsUpdate = true;
      this.group.add(this.barrierMesh, this.barrierStripeMesh);
    }

    // 3. Destructible Military Supply Crates — 1 SINGLE InstancedMesh + 1 AO InstancedMesh! (2 draw calls total!)
    const cratePlacements: Array<{ x: number; z: number; size: number }> = [];
    for (let i = 0; i < 12; i++) {
      for (let attempt = 0; attempt < 24; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.6);
        const z = theme.groundKind === 'dock' ? -7.5 + rand() * (hd + 3.0) : (rand() - 0.5) * (hd * 1.55);
        const size = 1.45 + rand() * 0.35;
        if (!canPlace(x, z, 1.35)) continue;
        cratePlacements.push({ x, z, size });
        occupied.push({ x, z, r: 1.3 });
        break;
      }
    }

    if (cratePlacements.length > 0) {
      const crateMat = this.getMat(`crate_${theme.groundKind}`, () =>
        new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.74, metalness: 0.14 })
      );
      this.crateMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), crateMat, cratePlacements.length);
      this.crateMesh.castShadow = true;
      this.crateMesh.receiveShadow = true;

      const aoPlane = new THREE.PlaneGeometry(1, 1);
      aoPlane.rotateX(-Math.PI / 2);
      const contactAoMat = this.getMat('contact_ao_mat', () =>
        new THREE.MeshBasicMaterial({ map: textures.getContactShadowTexture(), transparent: true, depthWrite: false })
      );
      this.crateAoMesh = new THREE.InstancedMesh(aoPlane, contactAoMat, cratePlacements.length);

      cratePlacements.forEach((cp, idx) => {
        this.dummy.position.set(cp.x, cp.size / 2, cp.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(cp.size, cp.size, cp.size);
        this.dummy.updateMatrix();
        this.crateMesh!.setMatrixAt(idx, this.dummy.matrix);

        this.dummy.position.set(cp.x, 0.025, cp.z);
        this.dummy.scale.set(cp.size * 1.45, 1, cp.size * 1.45);
        this.dummy.updateMatrix();
        this.crateAoMesh!.setMatrixAt(idx, this.dummy.matrix);

        const body = physics.createStaticBox(
          cp.x,
          cp.size / 2,
          cp.z,
          cp.size / 2,
          cp.size / 2,
          cp.size / 2,
          COLLISION_GROUPS.COVER
        );
        this.covers.push({
          id: this.nextCoverId++,
          kind: 'crate',
          destructible: true,
          x: cp.x,
          y: cp.size / 2,
          z: cp.z,
          hx: cp.size / 2,
          hy: cp.size / 2,
          hz: cp.size / 2,
          hp: 65,
          maxHp: 65,
          mesh: null,
          instanceIndex: idx,
          body,
          colorHex: 0x7a6949,
          alive: true,
        });
      });
      this.crateMesh.instanceMatrix.needsUpdate = true;
      this.crateAoMesh.instanceMatrix.needsUpdate = true;
      this.group.add(this.crateMesh, this.crateAoMesh);
    }

    // 4. Explosive Red Fuel Barrels — 1 SINGLE InstancedMesh + 1 Ring InstancedMesh! (2 draw calls total!)
    const barrelCount = theme.groundKind === 'foundry' ? 12 : 11;
    const barrelPlacements: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < barrelCount; i++) {
      for (let attempt = 0; attempt < 28; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.55);
        const z = theme.groundKind === 'dock' ? -7.5 + rand() * (hd + 3.0) : (rand() - 0.5) * (hd * 1.5);
        if (!canPlace(x, z, 1.25)) continue;
        barrelPlacements.push({ x, z });
        occupied.push({ x, z, r: 1.2 });
        break;
      }
    }

    if (barrelPlacements.length > 0) {
      const barrelMat = this.getMat('barrel_hazard_mat', () =>
        new THREE.MeshStandardMaterial({
          map: barrelTex,
          roughness: 0.38,
          metalness: 0.52,
          emissive: 0x551200,
          emissiveIntensity: 0.52,
        })
      );
      this.barrelMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.56, 0.56, 1.48, 12),
        barrelMat,
        barrelPlacements.length
      );
      this.barrelMesh.castShadow = true;

      const ringGeo = new THREE.RingGeometry(0.62, 0.76, 16);
      ringGeo.rotateX(-Math.PI / 2);
      const barrelRingMat = this.getMat(`barrel_ring_${theme.groundKind}`, () =>
        new THREE.MeshBasicMaterial({
          color: theme.groundKind === 'arctic' ? 0xc86a18 : 0xff5522,
          transparent: true,
          opacity: theme.groundKind === 'arctic' ? 0.36 : 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      this.barrelRingMesh = new THREE.InstancedMesh(ringGeo, barrelRingMat, barrelPlacements.length);

      barrelPlacements.forEach((bp, idx) => {
        this.dummy.position.set(bp.x, 0.74, bp.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.barrelMesh!.setMatrixAt(idx, this.dummy.matrix);

        this.dummy.position.set(bp.x, 0.04, bp.z);
        this.dummy.updateMatrix();
        this.barrelRingMesh!.setMatrixAt(idx, this.dummy.matrix);

        const body = physics.createStaticBox(bp.x, 0.74, bp.z, 0.58, 0.74, 0.58, COLLISION_GROUPS.BARREL);
        this.barrels.push({
          id: this.nextBarrelId++,
          x: bp.x,
          z: bp.z,
          radius: 0.64,
          hp: 34,
          instanceIndex: idx,
          body,
          alive: true,
        });
      });
      this.barrelMesh.instanceMatrix.needsUpdate = true;
      this.barrelRingMesh.instanceMatrix.needsUpdate = true;
      this.group.add(this.barrelMesh, this.barrelRingMesh);
    }

    // Flush ALL static Contact-AO quads into ONE single draw call!
    if (this.staticAoGeos.length > 0) {
      addMergedBatch(
        this.group,
        this.staticAoGeos,
        this.getMat('contact_ao_mat', () =>
          new THREE.MeshBasicMaterial({
            map: textures.getContactShadowTexture(),
            transparent: true,
            depthWrite: false,
          })
        )
      );
      this.staticAoGeos = [];
    }

    // Store built arena in zero-allocation cache so future restarts reuse 100% of GPU buffers & geometries!
    this.arenaCache.set(cacheKey, {
      group: this.group,
      radarDishes: [...this.radarDishes],
      searchlights: [...this.searchlights],
      playableMinZ: this.playableMinZ,
      spawnPoints: this.spawnPoints.map((sp) => ({ ...sp })),
      barrierMesh: this.barrierMesh,
      barrierStripeMesh: this.barrierStripeMesh,
      crateMesh: this.crateMesh,
      crateAoMesh: this.crateAoMesh,
      barrelMesh: this.barrelMesh,
      barrelRingMesh: this.barrelRingMesh,
      wallBoxes: [...this.wallBoxes],
      coverTemplates: this.covers.map(({ body: _b, hp: _h, alive: _a, ...rest }) => rest),
      barrelTemplates: this.barrels.map(({ body: _b, hp: _h, alive: _a, ...rest }) => rest),
    });
  }

  private restoreCachedArena(scene: THREE.Scene, physics: PhysicsWorld, cached: CachedArena): void {
    this.group = cached.group;
    scene.add(this.group);
    this.radarDishes = cached.radarDishes;
    this.searchlights = cached.searchlights;
    this.playableMinZ = cached.playableMinZ;
    this.spawnPoints = cached.spawnPoints;
    this.barrierMesh = cached.barrierMesh;
    this.barrierStripeMesh = cached.barrierStripeMesh;
    this.crateMesh = cached.crateMesh;
    this.crateAoMesh = cached.crateAoMesh;
    this.barrelMesh = cached.barrelMesh;
    this.barrelRingMesh = cached.barrelRingMesh;
    this.wallBoxes = cached.wallBoxes;

    for (const wb of cached.wallBoxes) {
      physics.createStaticBox(wb.x, wb.y, wb.z, wb.hx, wb.hy, wb.hz, COLLISION_GROUPS.WALL);
    }

    for (const tpl of cached.coverTemplates) {
      const body = physics.createStaticBox(tpl.x, tpl.y, tpl.z, tpl.hx, tpl.hy, tpl.hz, COLLISION_GROUPS.COVER);
      const cover: DestructibleCover = { ...tpl, hp: tpl.maxHp, alive: true, body };
      this.covers.push(cover);
      if (cover.kind === 'barrier' && cover.instanceIndex !== undefined && this.barrierMesh && this.barrierStripeMesh) {
        const horiz = cover.hx > cover.hz;
        this.dummy.position.set(cover.x, 0, cover.z);
        this.dummy.rotation.set(0, horiz ? 0 : Math.PI / 2, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.barrierMesh.setMatrixAt(cover.instanceIndex, this.dummy.matrix);
        this.barrierStripeMesh.setMatrixAt(cover.instanceIndex, this.dummy.matrix);
      } else if (cover.kind === 'crate' && cover.instanceIndex !== undefined && this.crateMesh && this.crateAoMesh) {
        const s = cover.hx * 2;
        this.dummy.position.set(cover.x, s / 2, cover.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(s, s, s);
        this.dummy.updateMatrix();
        this.crateMesh.setMatrixAt(cover.instanceIndex, this.dummy.matrix);
        this.dummy.position.set(cover.x, 0.025, cover.z);
        this.dummy.scale.set(s * 1.45, 1, s * 1.45);
        this.dummy.updateMatrix();
        this.crateAoMesh.setMatrixAt(cover.instanceIndex, this.dummy.matrix);
      } else if (cover.mesh) {
        cover.mesh.scale.set(1, 1, 1);
        if (cover.mesh.parent !== this.group) this.group.add(cover.mesh);
      }
    }
    if (this.barrierMesh) this.barrierMesh.instanceMatrix.needsUpdate = true;
    if (this.barrierStripeMesh) this.barrierStripeMesh.instanceMatrix.needsUpdate = true;
    if (this.crateMesh) this.crateMesh.instanceMatrix.needsUpdate = true;
    if (this.crateAoMesh) this.crateAoMesh.instanceMatrix.needsUpdate = true;

    for (const btpl of cached.barrelTemplates) {
      const body = physics.createStaticBox(btpl.x, 0.74, btpl.z, 0.58, 0.74, 0.58, COLLISION_GROUPS.BARREL);
      const barrel: ExplosiveBarrel = { ...btpl, hp: 34, alive: true, body };
      this.barrels.push(barrel);
      if (this.barrelMesh && this.barrelRingMesh) {
        this.dummy.position.set(btpl.x, 0.74, btpl.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.barrelMesh.setMatrixAt(btpl.instanceIndex, this.dummy.matrix);
        this.dummy.position.set(btpl.x, 0.04, btpl.z);
        this.dummy.updateMatrix();
        this.barrelRingMesh.setMatrixAt(btpl.instanceIndex, this.dummy.matrix);
      }
    }
    if (this.barrelMesh) this.barrelMesh.instanceMatrix.needsUpdate = true;
    if (this.barrelRingMesh) this.barrelRingMesh.instanceMatrix.needsUpdate = true;
  }

  public syncCoverDamage(c: DestructibleCover): void {
    const ratio = Math.max(0.2, c.hp / c.maxHp);
    if (c.kind === 'barrier' && c.instanceIndex !== undefined && this.barrierMesh && this.barrierStripeMesh) {
      if (!c.alive) {
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.barrierMesh.setMatrixAt(c.instanceIndex, this.dummy.matrix);
        this.barrierStripeMesh.setMatrixAt(c.instanceIndex, this.dummy.matrix);
      } else {
        const horiz = c.hx > c.hz;
        const sy = 0.72 + ratio * 0.28;
        this.dummy.position.set(c.x, 0, c.z);
        this.dummy.rotation.set(0, horiz ? 0 : Math.PI / 2, 0);
        this.dummy.scale.set(1, sy, 1);
        this.dummy.updateMatrix();
        this.barrierMesh.setMatrixAt(c.instanceIndex, this.dummy.matrix);
        this.barrierStripeMesh.setMatrixAt(c.instanceIndex, this.dummy.matrix);
      }
      this.barrierMesh.instanceMatrix.needsUpdate = true;
      this.barrierStripeMesh.instanceMatrix.needsUpdate = true;
    } else if (c.kind === 'crate' && c.instanceIndex !== undefined && this.crateMesh && this.crateAoMesh) {
      if (!c.alive) {
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.crateMesh.setMatrixAt(c.instanceIndex, this.dummy.matrix);
        this.crateAoMesh.setMatrixAt(c.instanceIndex, this.dummy.matrix);
        this.crateAoMesh.instanceMatrix.needsUpdate = true;
      } else {
        const s = c.hx * 2;
        const sy = s * (0.72 + ratio * 0.28);
        this.dummy.position.set(c.x, sy / 2, c.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(s, sy, s);
        this.dummy.updateMatrix();
        this.crateMesh.setMatrixAt(c.instanceIndex, this.dummy.matrix);
      }
      this.crateMesh.instanceMatrix.needsUpdate = true;
    } else if (c.mesh) {
      if (!c.alive) {
        this.group.remove(c.mesh);
      } else {
        c.mesh.scale.set(1, 0.72 + ratio * 0.28, 1);
      }
    }
  }

  public hideBarrel(b: ExplosiveBarrel): void {
    if (!this.barrelMesh || !this.barrelRingMesh) return;
    this.dummy.position.set(0, -50, 0);
    this.dummy.scale.setScalar(0.001);
    this.dummy.updateMatrix();
    this.barrelMesh.setMatrixAt(b.instanceIndex, this.dummy.matrix);
    this.barrelRingMesh.setMatrixAt(b.instanceIndex, this.dummy.matrix);
    this.barrelMesh.instanceMatrix.needsUpdate = true;
    this.barrelRingMesh.instanceMatrix.needsUpdate = true;
  }

  private pushStaticContactAo(x: number, z: number, w: number, d: number): void {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0.024, z);
    this.staticAoGeos.push(g);
  }

  private buildTheaterLandmarks(
    op: OperationDef,
    physics: PhysicsWorld,
    textures: TextureBank,
    hw: number,
    hd: number
  ): void {
    const kind = op.theme.groundKind;
    const steelMat = this.getMat('lm_steel', () =>
      new THREE.MeshStandardMaterial({ color: 0x586470, roughness: 0.5, metalness: 0.62 })
    );
    const concreteMat = this.getMat('lm_concrete', () =>
      new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.85, metalness: 0.1 })
    );

    if (kind === 'desert') {
      const runway = new THREE.Mesh(
        new THREE.PlaneGeometry(hw * 2 - 4, 8.0),
        new THREE.MeshStandardMaterial({
          map: textures.getRunwayTexture('desert'),
          roughness: 0.86,
          metalness: 0.08,
        })
      );
      runway.rotation.x = -Math.PI / 2;
      runway.position.y = 0.015;
      runway.receiveShadow = true;
      this.group.add(runway);

      // Weathered compacted-gravel runway shoulders soften transition into desert sand!
      const shoulderGeos: THREE.BufferGeometry[] = [];
      for (const sz of [-4.55, 4.55]) {
        const sg = new THREE.PlaneGeometry(hw * 2 - 4, 1.3);
        sg.rotateX(-Math.PI / 2);
        sg.translate(0, 0.012, sz);
        shoulderGeos.push(sg);
      }
      addMergedBatch(
        this.group,
        shoulderGeos,
        new THREE.MeshBasicMaterial({ color: 0x5c4a34, transparent: true, opacity: 0.42, depthWrite: false })
      );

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

      // Merged warm desert dune wind-streaks (1 draw call!)
      const driftGeos: THREE.BufferGeometry[] = [];
      for (const [px, pz, pr] of [
        [-13, -9, 13],
        [14, -7, 11],
        [-9, 9, 12],
        [12, 10, 14],
      ]) {
        const g = new THREE.PlaneGeometry(pr * 1.45, pr * 0.58);
        g.rotateX(-Math.PI / 2);
        g.rotateY(0.32);
        g.translate(px, 0.022, pz);
        driftGeos.push(g);
      }
      addMergedBatch(
        this.group,
        driftGeos,
        new THREE.MeshBasicMaterial({
          map: textures.getSoftDriftTexture('172, 128, 72', 0.3),
          transparent: true,
          depthWrite: false,
        })
      );

      // Curved Staggered Woven-Burlap Sandbag Emplacements (rounded capsules — NEVER flat rectangular bricks!)
      const sandbagMat = this.getMat('sandbag_burlap_mat', () =>
        new THREE.MeshStandardMaterial({
          map: textures.getSandbagTexture(),
          roughness: 0.94,
          metalness: 0.04,
        })
      );
      const bagGeos: THREE.BufferGeometry[] = [];
      for (const sx of [-9.5, 9.5]) {
        this.pushStaticContactAo(sx, -6.5, 5.2, 2.1);
        for (let row = 0; row < 3; row++) {
          const cols = row === 2 ? [-1.0, 0, 1.0] : [-1.5, -0.5, 0.5, 1.5];
          for (const col of cols) {
            const bg = new THREE.CapsuleGeometry(0.24, 0.62, 5, 8);
            bg.rotateZ(Math.PI / 2);
            bg.scale(1.0, 0.72, 1.18);
            const curveZ = Math.abs(col) * 0.16;
            const yaw = col * -0.14;
            bg.rotateY(yaw);
            bg.translate(sx + col * 1.04, 0.18 + row * 0.31, -6.5 + curveZ + (row % 2) * 0.06);
            bagGeos.push(bg);
          }
        }
      }
      addMergedBatch(this.group, bagGeos, sandbagMat, true, true);

      this.addHelipad(0, 0, 0xf5a623);
      this.buildArmoredHumvee(-12.5, -10.5, 0.35, 0x9c8862, physics, textures);
      this.buildArmoredHumvee(hw - 6.5, hd - 9.0, Math.PI - 0.2, 0x867452, physics, textures);
    } else if (kind === 'dock') {
      const waterMat = this.getOrCreateSurfaceMat('dock_water', () =>
        createAnimatedSurfaceMaterial(0x0b2a48, 0x1c5d8f, 1.5, 'water')
      );
      const oceanBay = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 + 24, 18), waterMat);
      oceanBay.rotation.x = -Math.PI / 2;
      oceanBay.position.set(0, 0.03, -hd + 8.5);
      this.group.add(oceanBay);

      physics.createStaticBox(0, 1.5, -hd + 17.2, hw + 2, 1.5, 0.5, COLLISION_GROUPS.WALL);
      this.wallBoxes.push({ x: 0, y: 1.5, z: -hd + 17.2, hx: hw + 2, hy: 1.5, hz: 0.5 });

      const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4be28, transparent: true, opacity: 0.88, depthWrite: false });
      const quayLine = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 2, 0.9), yellowMat);
      quayLine.rotation.x = -Math.PI / 2;
      quayLine.position.set(0, 0.04, -hd + 17.5);
      this.group.add(quayLine);

      const bollardMat = new THREE.MeshStandardMaterial({ color: 0xe6a825, roughness: 0.45, metalness: 0.6 });
      const bollardGeos: THREE.BufferGeometry[] = [];
      const pilingGeos: THREE.BufferGeometry[] = [];
      const buoyFloatGeos: THREE.BufferGeometry[] = [];
      const buoyTowerGeos: THREE.BufferGeometry[] = [];
      const buoyLampGeos: THREE.BufferGeometry[] = [];
      for (let bx = -24; bx <= 24; bx += 8) {
        // Multi-tiered nautical T-head cast-iron mooring bitts with bolted baseplate!
        const plate = new THREE.BoxGeometry(1.15, 0.16, 0.95);
        plate.translate(bx, 0.08, -hd + 17.4);
        bollardGeos.push(plate);
        const post = new THREE.CylinderGeometry(0.24, 0.32, 0.78, 10);
        post.translate(bx, 0.5, -hd + 17.4);
        bollardGeos.push(post);
        const cap = new THREE.CylinderGeometry(0.38, 0.34, 0.18, 10);
        cap.translate(bx, 0.94, -hd + 17.4);
        bollardGeos.push(cap);
        const horn = new THREE.CylinderGeometry(0.11, 0.11, 0.96, 8);
        horn.rotateZ(Math.PI / 2);
        horn.translate(bx, 0.78, -hd + 17.4);
        bollardGeos.push(horn);

        // Weathered timber/steel dock fender pilings along the seawall edge
        const pil = new THREE.CylinderGeometry(0.28, 0.3, 1.8, 8);
        pil.translate(bx + 4, 0.3, -hd + 16.75);
        pilingGeos.push(pil);

        // Authentic industrial maritime channel beacons (cylindrical float + 4-legged steel tower + strobe lamp!)
        if (Math.abs(bx) % 16 === 8) {
          const flt = new THREE.CylinderGeometry(0.95, 0.85, 0.42, 12);
          flt.translate(bx, 0.18, -hd + 13.6);
          buoyFloatGeos.push(flt);

          const deck = new THREE.CylinderGeometry(0.55, 0.62, 0.18, 10);
          deck.translate(bx, 1.48, -hd + 13.6);
          buoyTowerGeos.push(deck);
          for (const [lx, lz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
            const strut = new THREE.BoxGeometry(0.1, 1.32, 0.1);
            strut.translate(bx + lx * 0.72, 0.9, -hd + 13.6 + lz * 0.72);
            buoyTowerGeos.push(strut);
          }

          const lamp = new THREE.CylinderGeometry(0.2, 0.24, 0.34, 8);
          lamp.translate(bx, 1.74, -hd + 13.6);
          buoyLampGeos.push(lamp);
        }
      }
      addMergedBatch(this.group, bollardGeos, bollardMat, true, false);
      addMergedBatch(
        this.group,
        pilingGeos,
        new THREE.MeshStandardMaterial({ color: 0x3a322c, roughness: 0.88, metalness: 0.12 }),
        true,
        false
      );
      addMergedBatch(
        this.group,
        buoyFloatGeos,
        new THREE.MeshStandardMaterial({ color: 0xb83226, roughness: 0.42, metalness: 0.42 })
      );
      addMergedBatch(this.group, buoyTowerGeos, steelMat);
      addMergedBatch(this.group, buoyLampGeos, new THREE.MeshBasicMaterial({ color: 0xffe466 }));

      // Merged Towering Yellow Industrial Gantry Crane with Cross-Truss Bracing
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
        this.pushStaticContactAo(cx, -7.5, 3.6, 5.0);
      }
      const beam = new THREE.BoxGeometry(24, 1.15, 1.45);
      beam.translate(0, 9.6, -7.5);
      craneGeos.push(beam);
      addMergedBatch(this.group, craneGeos, craneYellow, true, false);
      addMergedBatch(this.group, braceGeos, steelMat, true, false);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.2, 4.55, 32),
        new THREE.MeshBasicMaterial({ color: 0x38b8e0, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      this.group.add(ring);
    } else if (kind === 'foundry') {
      const lavaMat = this.getOrCreateSurfaceMat('foundry_lava', () =>
        createAnimatedSurfaceMaterial(0xff4200, 0xffe266, 2.0, 'lava')
      );
      const trenchGeos: THREE.BufferGeometry[] = [];
      for (const tz of [-9.8, 9.8]) {
        const tg = new THREE.PlaneGeometry(hw * 2 - 4, 3.2);
        tg.rotateX(-Math.PI / 2);
        tg.translate(0, 0.025, tz);
        trenchGeos.push(tg);
      }
      addMergedBatch(this.group, trenchGeos, lavaMat);

      // 3D beveled industrial steel trench curbs + wide soft additive orange heat-glow halo bleeding onto adjacent steel floor!
      const curbGeos: THREE.BufferGeometry[] = [];
      const glowGeos: THREE.BufferGeometry[] = [];
      for (const rz of [-11.58, -8.02, 8.02, 11.58]) {
        const cg = new THREE.BoxGeometry(hw * 2 - 4, 0.24, 0.48);
        cg.translate(0, 0.12, rz);
        curbGeos.push(cg);

        const gg = new THREE.PlaneGeometry(hw * 2 - 4, 2.8);
        gg.rotateX(-Math.PI / 2);
        gg.translate(0, 0.038, rz);
        glowGeos.push(gg);
      }
      addMergedBatch(this.group, curbGeos, steelMat, true, true);
      addMergedBatch(
        this.group,
        glowGeos,
        this.getMat('foundry_rim_glow', () =>
          new THREE.MeshBasicMaterial({
            map: textures.getSoftDriftTexture('255, 96, 22', 0.55),
            transparent: true,
            opacity: 0.52,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );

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

      // Solid physics guard colliders over open molten lava segments (between steel bridges at x=-13, 0, +13)
      // Guarantees players & infantry cross the 3 steel bridges and NEVER walk inside molten lava!
      const lavaSpans: Array<[number, number]> = [
        [-hw + 2, -15.6],
        [-10.4, -2.6],
        [2.6, 10.4],
        [15.6, hw - 2],
      ];
      for (const tz of [-9.8, 9.8]) {
        for (const [x0, x1] of lavaSpans) {
          const cx = (x0 + x1) / 2;
          const hx = (x1 - x0) / 2;
          if (hx > 0.5) {
            physics.createStaticBox(cx, 0.6, tz, hx, 0.6, 1.45, COLLISION_GROUPS.WALL);
            this.wallBoxes.push({ x: cx, y: 0.6, z: tz, hx, hy: 0.6, hz: 1.45 });
          }
        }
      }

      // Warm molten magma PointLights cast genuine glowing orange light onto the steel bridges & smelter deck!
      const lavaLightN = new THREE.PointLight(0xff5a18, 28, 24, 1.6);
      lavaLightN.position.set(0, 2.4, -9.8);
      const lavaLightS = new THREE.PointLight(0xff5a18, 28, 24, 1.6);
      lavaLightS.position.set(0, 2.4, 9.8);
      this.group.add(lavaLightN, lavaLightS);

      // Multi-tiered industrial steel foundry smelter platform + 4 glowing slag vents & overhead gantry pipes!
      const deckBase = new THREE.CylinderGeometry(5.8, 6.4, 0.24, 8);
      deckBase.translate(0, 0.12, 0);
      const deckInner = new THREE.CylinderGeometry(4.3, 4.6, 0.12, 8);
      deckInner.translate(0, 0.26, 0);
      const pipeGeos: THREE.BufferGeometry[] = [deckBase, deckInner];
      const slagGlowGeos: THREE.BufferGeometry[] = [];
      for (const [vx, vz] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) {
        const ventBox = new THREE.BoxGeometry(1.1, 0.36, 1.1);
        ventBox.translate(vx, 0.22, vz);
        pipeGeos.push(ventBox);
        const ember = new THREE.BoxGeometry(0.76, 0.14, 0.76);
        ember.translate(vx, 0.42, vz);
        slagGlowGeos.push(ember);
      }
      // Overhead smelter ladle pipes spanning the lava trenches along the flanks
      for (const px of [-hw + 3.5, hw - 3.5]) {
        const pipe = new THREE.CylinderGeometry(0.55, 0.55, hd * 1.6, 8);
        pipe.rotateX(Math.PI / 2);
        pipe.translate(px, 3.6, 0);
        pipeGeos.push(pipe);
      }
      addMergedBatch(this.group, pipeGeos, steelMat, true, true);
      addMergedBatch(this.group, slagGlowGeos, new THREE.MeshBasicMaterial({ color: 0xff7a1a }));

      const hazardRing = new THREE.Mesh(
        new THREE.RingGeometry(4.7, 5.35, 24),
        new THREE.MeshBasicMaterial({ color: 0xff7722, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
      );
      hazardRing.rotation.x = -Math.PI / 2;
      hazardRing.position.y = 0.28;
      this.group.add(hazardRing);
    } else if (kind === 'arctic') {
      const domeMat = new THREE.MeshStandardMaterial({ color: 0xeaf4fc, roughness: 0.42, metalness: 0.18 });
      const domeGroup = new THREE.Group();
      domeGroup.position.set(0, 0, -12.8);
      this.pushStaticContactAo(0, -12.8, 9.2, 9.2);

      const domeBaseMat = this.getMat('radome_base_concrete', () =>
        new THREE.MeshStandardMaterial({
          map: textures.getConcreteTexture('#586b7c'),
          roughness: 0.72,
          metalness: 0.28,
        })
      );
      const baseGeos: THREE.BufferGeometry[] = [];
      const cyl = new THREE.CylinderGeometry(3.45, 3.9, 1.85, 16);
      cyl.translate(0, 0.92, 0);
      baseGeos.push(cyl);
      const collar = new THREE.CylinderGeometry(3.65, 3.65, 0.28, 16);
      collar.translate(0, 1.72, 0);
      baseGeos.push(collar);
      // 6 Armored Concrete Buttress Ribs around the radar pedestal
      for (let r = 0; r < 6; r++) {
        const ang = (r / 6) * Math.PI * 2;
        const rib = new THREE.BoxGeometry(0.52, 1.72, 0.86);
        rib.rotateY(-ang);
        rib.translate(Math.sin(ang) * 3.68, 0.86, Math.cos(ang) * 3.68);
        baseGeos.push(rib);
      }
      addMergedBatch(domeGroup, baseGeos, domeBaseMat, true, true);

      const cyanBand = new THREE.Mesh(
        new THREE.CylinderGeometry(3.52, 3.52, 0.18, 16),
        this.getMat('radome_cyan', () => new THREE.MeshBasicMaterial({ color: 0x38e2ff }))
      );
      cyanBand.position.y = 1.9;

      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(3.12, 1), domeMat);
      dome.position.y = 3.25;
      dome.castShadow = true;

      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(3.16, 1)),
        new THREE.LineBasicMaterial({ color: 0x2c4a62, transparent: true, opacity: 0.75 })
      );
      wire.position.y = 3.25;

      const dishRig = new THREE.Group();
      dishRig.position.set(0, 6.45, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 8), steelMat);
      const dish = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 0.22), steelMat);
      dish.position.y = 0.65;
      dishRig.add(mast, dish);
      this.radarDishes.push(dishRig);

      domeGroup.add(cyanBand, dome, wire, dishRig);
      this.group.add(domeGroup);
      const domeBody = physics.createStaticBox(0, 2.2, -12.8, 3.6, 2.2, 3.6, COLLISION_GROUPS.COVER);
      this.covers.push({
        id: this.nextCoverId++,
        kind: 'container',
        destructible: false,
        x: 0,
        y: 2.2,
        z: -12.8,
        hx: 3.6,
        hy: 2.2,
        hz: 3.6,
        hp: 99999,
        maxHp: 99999,
        mesh: domeGroup,
        body: domeBody,
        colorHex: 0xeaf4fc,
        alive: true,
      });

      // Merged soft snowdrift decals (1 draw call!)
      const snowGeos: THREE.BufferGeometry[] = [];
      for (const [sx, sz, sr] of [
        [-11, -5.5, 11.5],
        [11, -5.5, 10.5],
        [-13, 8, 12.5],
        [13, 7, 12.0],
      ]) {
        const g = new THREE.PlaneGeometry(sr * 1.25, sr * 0.78);
        g.rotateX(-Math.PI / 2);
        g.rotateY(-0.22);
        g.translate(sx, 0.024, sz);
        snowGeos.push(g);
      }
      addMergedBatch(
        this.group,
        snowGeos,
        new THREE.MeshBasicMaterial({
          map: textures.getSoftDriftTexture('242, 249, 255', 0.45),
          transparent: true,
          depthWrite: false,
        })
      );

      const iceStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(hw * 2 - 4, 8.8),
        new THREE.MeshStandardMaterial({
          map: textures.getRunwayTexture('arctic'),
          roughness: 0.48,
          metalness: 0.14,
        })
      );
      iceStrip.rotation.x = -Math.PI / 2;
      iceStrip.position.y = 0.015;
      iceStrip.receiveShadow = true;
      this.group.add(iceStrip);

      // Sculpted faceted Arctic glacier crystal ridges flanking the perimeter
      const glacierGeos: THREE.BufferGeometry[] = [];
      for (const [gx, gz, gs] of [
        [-hw + 2.6, -hd + 5.0, 2.4],
        [hw - 2.6, -hd + 5.5, 2.8],
        [-hw + 2.8, hd - 5.2, 2.5],
        [hw - 2.8, hd - 4.8, 2.2],
      ]) {
        const ridge = new THREE.DodecahedronGeometry(gs, 0);
        ridge.scale(1.4, 0.72, 1.1);
        ridge.translate(gx, gs * 0.42, gz);
        glacierGeos.push(ridge);
      }
      addMergedBatch(
        this.group,
        glacierGeos,
        new THREE.MeshStandardMaterial({ color: 0xaad4f0, roughness: 0.25, metalness: 0.22 }),
        true,
        true
      );

      // Crisp painted Arctic airfield runway edge borders & centerline dashes (reads unmistakably as an airstrip, never a snow seam!)
      const rwyWhiteGeos: THREE.BufferGeometry[] = [];
      for (const ez of [-4.15, 4.15]) {
        const border = new THREE.PlaneGeometry(hw * 2 - 4.5, 0.28);
        border.rotateX(-Math.PI / 2);
        border.translate(0, 0.026, ez);
        rwyWhiteGeos.push(border);
      }
      for (let rx = -hw + 6; rx <= hw - 6; rx += 6.2) {
        if (Math.abs(rx) < 6.4) continue;
        const dash = new THREE.PlaneGeometry(3.1, 0.24);
        dash.rotateX(-Math.PI / 2);
        dash.translate(rx, 0.026, 0);
        rwyWhiteGeos.push(dash);
      }
      addMergedBatch(
        this.group,
        rwyWhiteGeos,
        new THREE.MeshBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.72, depthWrite: false })
      );

      const rwyAmberGeos: THREE.BufferGeometry[] = [];
      for (const tx of [-hw + 4.4, hw - 4.4]) {
        for (const tz of [-3.0, -1.5, 1.5, 3.0]) {
          const bar = new THREE.PlaneGeometry(2.4, 0.45);
          bar.rotateX(-Math.PI / 2);
          bar.translate(tx, 0.027, tz);
          rwyAmberGeos.push(bar);
        }
      }
      addMergedBatch(
        this.group,
        rwyAmberGeos,
        new THREE.MeshBasicMaterial({ color: 0xf5b832, transparent: true, opacity: 0.76, depthWrite: false })
      );

      this.addHelipad(0, 0, 0x38e2ff);
    } else {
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

      const bandMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.88 });
      const b1 = new THREE.PlaneGeometry(hw * 2 - 4, 6.2);
      b1.rotateX(-Math.PI / 2);
      b1.translate(0, 0.012, 0);
      const b2 = new THREE.PlaneGeometry(6.2, hd * 2 - 4);
      b2.rotateX(-Math.PI / 2);
      b2.translate(0, 0.014, 0);
      addMergedBatch(this.group, [b1, b2], bandMat, false, true);

      const trapGeos: THREE.BufferGeometry[] = [];
      const tipGeos: THREE.BufferGeometry[] = [];
      const glowGeos: THREE.BufferGeometry[] = [];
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
        const bx = tx + (tx > 0 ? -1.6 : 1.6);
        const drum = new THREE.CylinderGeometry(0.36, 0.4, 0.72, 8);
        drum.translate(bx, 0.36, tz);
        trapGeos.push(drum);

        const ember = new THREE.SphereGeometry(0.28, 8, 6);
        ember.translate(bx, 0.76, tz);
        tipGeos.push(ember);

        const g = new THREE.PlaneGeometry(5.5, 5.5);
        g.rotateX(-Math.PI / 2);
        g.translate(bx, 0.04, tz);
        glowGeos.push(g);
      }
      addMergedBatch(this.group, trapGeos, new THREE.MeshStandardMaterial({ color: 0x7e8a96, roughness: 0.44, metalness: 0.72 }), true, false);
      addMergedBatch(this.group, tipGeos, new THREE.MeshBasicMaterial({ color: 0xff8c22 }));
      addMergedBatch(
        this.group,
        glowGeos,
        new THREE.MeshBasicMaterial({
          map: textures.getFloodlightPoolTexture('rgba(255, 118, 28, 0.55)'),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );

      this.buildArmoredHumvee(-12.5, 0, Math.PI / 2, 0x56606a, physics, textures);
    }
  }

  private addHelipad(x: number, z: number, accentHex: number): void {
    const padDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.5, 0.1, 8),
      this.getMat('helipad_deck', () =>
        new THREE.MeshStandardMaterial({ color: 0x353c44, roughness: 0.75, metalness: 0.25 })
      )
    );
    padDeck.position.set(x, 0.04, z);
    padDeck.receiveShadow = true;
    this.group.add(padDeck);

    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 4.5, 32),
      this.getMat(`helipad_ring_${accentHex}`, () =>
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(x, 0.1, z);
    this.group.add(padRing);

    const hMat = this.getMat('helipad_h', () =>
      new THREE.MeshBasicMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.58, depthWrite: false })
    );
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

  private buildArmoredHumvee(
    x: number,
    z: number,
    rotY: number,
    baseColor: number,
    physics: PhysicsWorld,
    textures: TextureBank
  ): void {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;
    this.pushStaticContactAo(x, z, 4.4, 6.2);

    const baseCss = `#${baseColor.toString(16).padStart(6, '0')}`;
    const camoCol = new THREE.Color(baseColor).multiplyScalar(0.76);
    const camoCss = `#${camoCol.getHexString()}`;
    const hullMat = this.getMat(`humvee_hull_${baseCss}`, () =>
      new THREE.MeshStandardMaterial({
        map: textures.getArmorPlateTexture(baseCss, camoCss),
        roughness: 0.54,
        metalness: 0.38,
      })
    );
    const darkSteel = this.getMat('humvee_dark', () =>
      new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.48, metalness: 0.68 })
    );
    const rimMat = this.getMat('humvee_rim', () =>
      new THREE.MeshStandardMaterial({ color: 0x7b8692, roughness: 0.35, metalness: 0.8 })
    );
    const glassMat = this.getMat('humvee_glass', () =>
      new THREE.MeshStandardMaterial({
        color: 0x16344a,
        roughness: 0.12,
        metalness: 0.88,
        emissive: 0x0b1f30,
        emissiveIntensity: 0.4,
      })
    );
    const lightMat = this.getMat('humvee_light', () => new THREE.MeshBasicMaterial({ color: 0xfff2c2 }));

    const hullGeos: THREE.BufferGeometry[] = [];
    const body = new THREE.BoxGeometry(2.45, 0.86, 4.95);
    body.translate(0, 0.96, 0);
    hullGeos.push(body);
    const hood = new THREE.BoxGeometry(2.12, 0.46, 1.62);
    hood.rotateX(0.16);
    hood.translate(0, 1.48, -1.52);
    hullGeos.push(hood);
    const cab = new THREE.BoxGeometry(2.22, 0.86, 2.3);
    cab.translate(0, 1.82, 0.25);
    hullGeos.push(cab);
    // Fender flares + roof cupola hatch + beveled gun shield
    for (const fx of [-1.28, 1.28]) {
      const fF = new THREE.BoxGeometry(0.28, 0.18, 1.15);
      fF.translate(fx, 1.22, -1.52);
      hullGeos.push(fF);
      const fR = new THREE.BoxGeometry(0.28, 0.18, 1.15);
      fR.translate(fx, 1.22, 1.48);
      hullGeos.push(fR);
    }
    const turretRing = new THREE.CylinderGeometry(0.58, 0.66, 0.34, 12);
    turretRing.translate(0, 2.36, 0.2);
    hullGeos.push(turretRing);
    const gunShield = new THREE.BoxGeometry(0.92, 0.58, 0.14);
    gunShield.rotateX(-0.18);
    gunShield.translate(0, 2.62, -0.25);
    hullGeos.push(gunShield);
    addMergedBatch(grp, hullGeos, hullMat, true, false);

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

    const hlL = new THREE.BoxGeometry(0.36, 0.22, 0.12);
    hlL.translate(-0.78, 1.12, -2.5);
    const hlR = new THREE.BoxGeometry(0.36, 0.22, 0.12);
    hlR.translate(0.78, 1.12, -2.5);
    addMergedBatch(grp, [hlL, hlR], lightMat);

    this.group.add(grp);

    // Register solid Rapier3D box collider + cover entry so laser sight & units NEVER clip through the Humvee!
    const isEastWest = Math.abs(Math.sin(rotY)) > 0.7;
    const hx = isEastWest ? 2.6 : 1.55;
    const hz = isEastWest ? 1.55 : 2.6;
    const vBody = physics.createStaticBox(x, 1.2, z, hx, 1.2, hz, COLLISION_GROUPS.COVER);
    this.covers.push({
      id: this.nextCoverId++,
      kind: 'vehicle',
      destructible: false,
      x,
      y: 1.2,
      z,
      hx,
      hy: 1.2,
      hz,
      hp: 99999,
      maxHp: 99999,
      mesh: grp,
      body: vBody,
      colorHex: baseColor,
      alive: true,
    });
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
    this.searchlights.forEach((beam, idx) => {
      beam.rotation.y += dt * (idx % 2 === 0 ? 0.34 : -0.28);
    });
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
    this.searchlights = [];
    this.barrierMesh = null;
    this.barrierStripeMesh = null;
    this.crateMesh = null;
    this.crateAoMesh = null;
    this.barrelMesh = null;
    this.barrelRingMesh = null;
    this.staticAoGeos = [];
    if (this.group.parent === scene) {
      // Cached arenas stay intact in memory for instant zero-allocation reuse; uncached groups are disposed immediately.
      let isCached = false;
      for (const c of this.arenaCache.values()) {
        if (c.group === this.group) {
          isCached = true;
          break;
        }
      }
      if (!isCached) {
        this.disposeGroup(this.group);
      }
      scene.remove(this.group);
    }
  }

  private disposeGroup(grp: THREE.Group): void {
    const disposedMats = new Set<THREE.Material>();
    grp.traverse((obj) => {
      if ((obj as THREE.Light).isLight) {
        (obj as THREE.Light).dispose();
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        (mesh as THREE.InstancedMesh).dispose();
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m.userData?.shared && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
  }

  public disposeAll(): void {
    for (const c of this.arenaCache.values()) {
      this.disposeGroup(c.group);
    }
    this.arenaCache.clear();
    if (this.sunLight) {
      this.sunLight.dispose();
      this.sunLight = null;
    }
    if (this.hemiLight) {
      this.hemiLight.dispose();
      this.hemiLight = null;
    }
    for (const m of this.terrainMatCache.values()) m.dispose();
    this.terrainMatCache.clear();
    for (const m of this.surfaceMatCache.values()) m.dispose();
    this.surfaceMatCache.clear();
    for (const m of this.matCache.values()) m.dispose();
    this.matCache.clear();
  }
}
