import type RAPIER from '@dimforge/rapier3d-simd-compat';
import * as THREE from 'three/webgpu';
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

export class ArenaBuilder {
  public group = new THREE.Group();
  public covers: DestructibleCover[] = [];
  public barrels: ExplosiveBarrel[] = [];
  public spawnPoints: Array<{ x: number; z: number }> = [];
  public sunLight: THREE.DirectionalLight | null = null;
  public hemiLight: THREE.HemisphereLight | null = null;
  public radarDishes: THREE.Object3D[] = [];
  private nextCoverId = 1;
  private nextBarrelId = 1;

  public build(
    scene: THREE.Scene,
    physics: PhysicsWorld,
    textures: TextureBank,
    op: OperationDef,
    shadowMapSize = 1024
  ): void {
    this.clear(scene, physics);
    this.group = new THREE.Group();
    scene.add(this.group);

    const { theme, halfWidth: hw, halfDepth: hd } = op;

    // Sky & atmospheric fog — calibrated for rich atmosphere WITHOUT crushing unit silhouettes
    scene.background = new THREE.Color(theme.skyColor);
    scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear + 8, theme.fogFar + 18);

    // High-contrast 2-light military rig (ZERO per-fragment multi-PointLight lag!)
    const isDarkMap = theme.groundKind === 'dock' || theme.groundKind === 'foundry' || theme.groundKind === 'urban';
    this.hemiLight = new THREE.HemisphereLight(
      isDarkMap ? 0x8bb6db : theme.hemiSky,
      isDarkMap ? 0x3b424c : theme.hemiGround,
      isDarkMap ? 1.65 : theme.hemiIntensity + 0.15
    );
    this.group.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(theme.sunColor, isDarkMap ? 2.55 : theme.sunIntensity);
    this.sunLight.position.set(...theme.sunPosition);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 135;
    const sc = Math.max(hw, hd) + 12;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0008;
    this.group.add(this.sunLight);

    // TSL Procedural World-Space Ground Material (bright enough on dark maps for sharp unit contrast!)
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
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.group.add(ground);

    // =====================================================================
    // BESPOKE THEATER ARCHITECTURE (Zero cookie-cutter clones across the 5 ops!)
    // =====================================================================
    this.buildTheaterLandmarks(op, hw, hd);

    // Perimeter Fortified Walls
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

    const addPerimeter = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMat);
      m.position.set(x, wallHeight / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.32, d + 0.16), trimMat);
      cap.position.set(x, wallHeight + 0.16, z);
      this.group.add(cap);

      physics.createStaticBox(x, wallHeight / 2, z, w / 2, wallHeight / 2, d / 2, COLLISION_GROUPS.WALL);
    };

    addPerimeter(0, -hd - wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    addPerimeter(0, hd + wallThick / 2, hw * 2 + wallThick * 2, wallThick);
    addPerimeter(-hw - wallThick / 2, 0, wallThick, hd * 2);
    addPerimeter(hw + wallThick / 2, 0, wallThick, hd * 2);

    // Baked Floodlight Ground Pools (zero dynamic PointLight perf hit, awesome atmospheric glow!)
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
    const corners: [number, number][] = [
      [-hw + 1.4, -hd + 1.4],
      [hw - 1.4, -hd + 1.4],
      [-hw + 1.4, hd - 1.4],
      [hw - 1.4, hd - 1.4],
    ];
    corners.forEach(([cx, cz], idx) => {
      const tower = new THREE.Group();
      tower.position.set(cx, 0, cz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.4, 3.2), towerMat);
      base.position.y = 2.7;
      base.castShadow = true;
      tower.add(base);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 3.8), wallMat);
      cabin.position.y = 6.35;
      tower.add(cabin);

      const beacon = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.3), lightBulbMat);
      beacon.position.y = 7.5;
      tower.add(beacon);

      if (idx === 0 || idx === 3) {
        const dishGroup = new THREE.Group();
        dishGroup.position.set(0, 8.2, 0);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 6), trimMat);
        const dish = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 0.22), towerMat);
        dish.position.set(0, 0.55, 0);
        dishGroup.add(mast, dish);
        tower.add(dishGroup);
        this.radarDishes.push(dishGroup);
      }
      this.group.add(tower);

      // Baked warm/cyan floodlight pool illuminating nearby zone
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.set(cx * 0.72, 0.04, cz * 0.72);
      this.group.add(pool);
    });

    // Mid-ring spawn points closer to action so Wave 1 combat engages within 1.5s!
    this.spawnPoints = [
      { x: -hw + 7.5, z: -hd + 7.5 },
      { x: 0, z: -hd + 6.5 },
      { x: hw - 7.5, z: -hd + 7.5 },
      { x: hw - 6.5, z: 0 },
      { x: hw - 7.5, z: hd - 7.5 },
      { x: 0, z: hd - 6.5 },
      { x: -hw + 7.5, z: hd - 7.5 },
      { x: -hw + 6.5, z: 0 },
    ];

    // Tactical cover & destructibles tailored per theater (varied military stencils!)
    const rand = seededRand(op.layoutSeed);
    const crateTex = textures.getCrateTexture(theme.groundKind === 'desert' ? '#8c7651' : '#58644d');
    const barrelTex = textures.getHazardBarrelTexture();
    const stencilList = ['USMC-04', 'KESTREL', 'NATO-7', 'HAZMAT'];
    const containerPalette =
      theme.groundKind === 'dock'
        ? ['#23649e', '#b23d2e', '#2e7d58', '#d48d28']
        : theme.groundKind === 'arctic'
          ? ['#4e7894', '#a84236', '#3d5e78', '#526878']
          : ['#5c664d', '#8c643e', '#4b5563', '#6b5344'];

    const occupied: Array<{ x: number; z: number; r: number }> = [
      { x: 0, z: 0, r: 7.0 },
      { x: 0, z: -11.5, r: theme.groundKind === 'arctic' ? 5.2 : 1.0 },
      { x: -10.5, z: -7.5, r: theme.groundKind === 'dock' ? 3.5 : 1.0 },
      { x: 10.5, z: -7.5, r: theme.groundKind === 'dock' ? 3.5 : 1.0 },
    ];

    const canPlace = (x: number, z: number, r: number): boolean => {
      if (Math.abs(x) > hw - 5.2 || Math.abs(z) > hd - 5.2) return false;
      for (const o of occupied) {
        if (Math.hypot(x - o.x, z - o.z) < o.r + r + 1.5) return false;
      }
      return true;
    };

    // 1. Heavy Shipping Containers / Bunkers
    const heavyCount = theme.groundKind === 'dock' ? 7 : theme.groundKind === 'foundry' ? 4 : 5;
    for (let i = 0; i < heavyCount; i++) {
      for (let attempt = 0; attempt < 24; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.5);
        const z = (rand() - 0.5) * (hd * 1.45);
        const horiz = theme.groundKind === 'dock' ? i % 2 === 0 : rand() > 0.5;
        const w = horiz ? 5.8 : 2.5;
        const d = horiz ? 2.5 : 5.8;
        const h = 2.6;
        if (!canPlace(x, z, Math.max(w, d) * 0.55)) continue;

        const cHex = containerPalette[i % containerPalette.length];
        const stencil = stencilList[i % stencilList.length];
        const mat = new THREE.MeshStandardMaterial({
          map: textures.getContainerTexture(cHex, stencil),
          roughness: 0.54,
          metalness: 0.42,
        });
        const grp = new THREE.Group();
        grp.position.set(x, h / 2, z);

        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        grp.add(mesh);

        const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.18, d + 0.12), trimMat);
        roofTrim.position.y = h / 2 + 0.05;
        grp.add(roofTrim);

        this.group.add(grp);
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
          mesh: grp,
          body,
          colorHex: parseInt(cHex.slice(1), 16),
          alive: true,
        });
        occupied.push({ x, z, r: Math.max(w, d) * 0.55 });
        break;
      }
    }

    // 2. Stepped Jersey Barriers / Sandbag Emplacements (destructible!)
    const barrierColor =
      theme.groundKind === 'desert' ? 0xc2a472 : theme.groundKind === 'arctic' ? 0x94a8b8 : 0x8a929b;
    const barrierMatBase = new THREE.MeshStandardMaterial({
      color: barrierColor,
      roughness: 0.86,
      metalness: 0.08,
    });
    const hazardPaintMat = new THREE.MeshStandardMaterial({
      color: 0xf0ad28,
      roughness: 0.5,
      metalness: 0.15,
    });

    for (let i = 0; i < 10; i++) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.6);
        const z = (rand() - 0.5) * (hd * 1.5);
        const horiz = rand() > 0.5;
        const w = horiz ? 3.4 : 1.1;
        const d = horiz ? 1.1 : 3.4;
        const h = 1.42;
        if (!canPlace(x, z, 2.1)) continue;

        const grp = new THREE.Group();
        grp.position.set(x, 0, z);

        const foot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), barrierMatBase);
        foot.position.y = 0.275;
        foot.castShadow = true;
        foot.receiveShadow = true;

        const upper = new THREE.Mesh(
          new THREE.BoxGeometry(horiz ? w * 0.96 : w * 0.58, 0.88, horiz ? d * 0.58 : d * 0.96),
          barrierMatBase
        );
        upper.position.y = 0.98;
        upper.castShadow = true;
        upper.receiveShadow = true;

        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(horiz ? w * 0.97 : w * 0.62, 0.16, horiz ? d * 0.62 : d * 0.97),
          hazardPaintMat
        );
        stripe.position.y = 1.3;

        grp.add(foot, upper, stripe);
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

    // 3. Destructible Military Supply Crates (shared cached material — zero shader thrash!)
    const sharedCrateMat = new THREE.MeshStandardMaterial({
      map: crateTex,
      roughness: 0.74,
      metalness: 0.14,
    });
    for (let i = 0; i < 12; i++) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.6);
        const z = (rand() - 0.5) * (hd * 1.55);
        const size = 1.45 + rand() * 0.35;
        if (!canPlace(x, z, 1.35)) continue;

        const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), sharedCrateMat);
        mesh.position.set(x, size / 2, z);
        mesh.castShadow = shadowMapSize >= 1024;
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
          hp: 65,
          maxHp: 65,
          mesh,
          body,
          colorHex: 0x7a6949,
          alive: true,
        });
        occupied.push({ x, z, r: 1.3 });
        break;
      }
    }

    // 4. Explosive Red Fuel Barrels
    const barrelCount = theme.groundKind === 'foundry' ? 14 : 11;
    const barrelGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.48, 12);
    const barrelMat = new THREE.MeshStandardMaterial({
      map: barrelTex,
      roughness: 0.38,
      metalness: 0.52,
      emissive: 0x551200,
      emissiveIntensity: 0.55,
    });
    const barrelRingMat = new THREE.MeshBasicMaterial({
      color: 0xff5522,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < barrelCount; i++) {
      for (let attempt = 0; attempt < 22; attempt++) {
        const x = (rand() - 0.5) * (hw * 1.55);
        const z = (rand() - 0.5) * (hd * 1.5);
        if (!canPlace(x, z, 1.25)) continue;

        const grp = new THREE.Group();
        grp.position.set(x, 0, z);
        const mesh = new THREE.Mesh(barrelGeo, barrelMat);
        mesh.position.y = 0.74;
        mesh.castShadow = true;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 16), barrelRingMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        grp.add(mesh, ring);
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

  private buildTheaterLandmarks(op: OperationDef, hw: number, hd: number): void {
    const kind = op.theme.groundKind;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.55, metalness: 0.55 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.85, metalness: 0.1 });

    if (kind === 'desert') {
      // OP-01 DUSTBREAK: Desert Helipad + Convoy Runway + Visible Sandbag Bunker Arcs + Comms Antenna + Sand Drifts
      const runway = new THREE.Mesh(
        new THREE.PlaneGeometry(hw * 2 - 4, 8.0),
        new THREE.MeshStandardMaterial({ color: 0x383632, roughness: 0.88 })
      );
      runway.rotation.x = -Math.PI / 2;
      runway.position.y = 0.015;
      runway.receiveShadow = true;
      this.group.add(runway);

      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf0b238, transparent: true, opacity: 0.55, depthWrite: false });
      for (let x = -hw + 6; x <= hw - 6; x += 6.5) {
        if (Math.abs(x) < 6.5) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.26), stripeMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.025, 0);
        this.group.add(dash);
      }

      // Organic windblown desert sand patches breaking up floor tile repetition
      const sandPatchMat = new THREE.MeshBasicMaterial({ color: 0xd9b37c, transparent: true, opacity: 0.36, depthWrite: false });
      for (const [px, pz, pr] of [
        [-12, -9, 6.5],
        [14, -7, 5.5],
        [-9, 9, 6.0],
        [11, 10, 7.0],
      ]) {
        const patch = new THREE.Mesh(new THREE.CircleGeometry(pr, 16), sandPatchMat);
        patch.rotation.x = -Math.PI / 2;
        patch.position.set(px, 0.022, pz);
        this.group.add(patch);
      }

      // Visible Sandbag Bunkers flanking the northern helipad approach
      const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xbda275, roughness: 0.92 });
      for (const sx of [-9.5, 9.5]) {
        const bunker = new THREE.Group();
        bunker.position.set(sx, 0, -6.5);
        for (let row = 0; row < 2; row++) {
          for (let col = -1; col <= 1; col++) {
            const bag = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 0.72), sandbagMat);
            bag.position.set(col * 1.18, 0.22 + row * 0.4, (row % 2) * 0.12);
            bunker.add(bag);
          }
        }
        this.group.add(bunker);
      }

      this.addHelipad(0, 0, 0xf5a623);
      this.buildParkedVehicle(-12.5, -10.5, 0.35, 0x9c8862);
      this.buildParkedVehicle(hw - 6.5, hd - 9.0, Math.PI - 0.2, 0x867452);
    } else if (kind === 'dock') {
      // OP-02 BLACKHARBOR: Visible Shimmering TSL Ocean Bay Along North Edge + Mooring Bollards + Towering Yellow Gantry Crane Legs!
      const waterMat = createAnimatedSurfaceMaterial(0x0c2b48, 0x1e5c8a, 1.6);
      const oceanBay = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 + 24, 18), waterMat);
      oceanBay.rotation.x = -Math.PI / 2;
      oceanBay.position.set(0, 0.03, -hd + 8.5);
      this.group.add(oceanBay);

      // Dock quay concrete edge + bright yellow/black harbor warning line right inside gameplay camera!
      const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4be28, transparent: true, opacity: 0.85, depthWrite: false });
      const quayLine = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 2, 0.85), yellowMat);
      quayLine.rotation.x = -Math.PI / 2;
      quayLine.position.set(0, 0.04, -hd + 17.5);
      this.group.add(quayLine);

      // Mooring bollards & glowing harbor buoys along visible north dock edge
      const bollardMat = new THREE.MeshStandardMaterial({ color: 0xe6a825, roughness: 0.45, metalness: 0.6 });
      const buoyMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
      for (let bx = -24; bx <= 24; bx += 8) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.95, 8), bollardMat);
        bol.position.set(bx, 0.48, -hd + 17.4);
        this.group.add(bol);

        if (Math.abs(bx) % 16 === 8) {
          const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), buoyMat);
          buoy.position.set(bx, 0.25, -hd + 14.2);
          this.group.add(buoy);
        }
      }

      // Towering Yellow Industrial Gantry Crane A-Frames RIGHT INSIDE gameplay camera!
      const craneYellow = new THREE.MeshStandardMaterial({ color: 0xd99b1e, roughness: 0.42, metalness: 0.55 });
      for (const cx of [-10.5, 10.5]) {
        const legN = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.5, 1.1), craneYellow);
        legN.position.set(cx, 4.75, -7.5);
        legN.castShadow = true;
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 3.6), craneYellow);
        brace.position.set(cx, 1.1, -7.5);
        this.group.add(legN, brace);
      }
      const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(24, 1.1, 1.4), craneYellow);
      gantryBeam.position.set(0, 9.6, -7.5);
      this.group.add(gantryBeam);

      // Dock Cargo Bay Ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.2, 4.8, 32),
        new THREE.MeshBasicMaterial({ color: 0x38d9ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      this.group.add(ring);
    } else if (kind === 'foundry') {
      // OP-03 IRON FOUNDRY: Twin Glowing TSL Molten Slag Rivers RIGHT INSIDE COMBAT + Steel Grate Bridges!
      const lavaMat = createAnimatedSurfaceMaterial(0xe03c00, 0xffbe2e, 2.4);
      const trenchN = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 4, 3.2), lavaMat);
      trenchN.rotation.x = -Math.PI / 2;
      trenchN.position.set(0, 0.025, -9.8);
      const trenchS = trenchN.clone();
      trenchS.position.z = 9.8;
      this.group.add(trenchN, trenchS);

      // Steel grate catwalk bridges crossing both molten slag rivers
      for (const bx of [-13, 0, 13]) {
        const bridgeN = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 4.2), steelMat);
        bridgeN.position.set(bx, 0.06, -9.8);
        const bridgeS = bridgeN.clone();
        bridgeS.position.z = 9.8;
        this.group.add(bridgeN, bridgeS);
      }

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
      // OP-04 FROSTLINE: Iconic White Geodesic Radar Dome RIGHT INSIDE North Plaza + Sculpted Snowdrifts!
      const domeMat = new THREE.MeshStandardMaterial({ color: 0xf0f8ff, roughness: 0.38, metalness: 0.18 });
      const domeGroup = new THREE.Group();
      domeGroup.position.set(0, 0, -11.5);
      const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 1.8, 12), steelMat);
      domeBase.position.y = 0.9;
      domeBase.castShadow = true;
      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(3.1, 1), domeMat);
      dome.position.y = 3.2;
      dome.castShadow = true;
      const cyanBand = new THREE.Mesh(
        new THREE.CylinderGeometry(3.46, 3.46, 0.25, 16),
        new THREE.MeshBasicMaterial({ color: 0x38e2ff })
      );
      cyanBand.position.y = 1.75;
      domeGroup.add(domeBase, dome, cyanBand);
      this.group.add(domeGroup);

      // Sculpted organic white snowdrift mounds breaking up floor grid
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6f2fa, roughness: 0.9 });
      for (const [sx, sz, sr] of [
        [-11, -6, 3.6],
        [11, -6, 3.4],
        [-13, 8, 4.0],
        [13, 7, 3.8],
      ]) {
        const drift = new THREE.Mesh(new THREE.CylinderGeometry(sr * 0.45, sr, 0.38, 10), snowMat);
        drift.position.set(sx, 0.15, sz);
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
      // OP-05 CITADEL ZERO & ENDLESS: Octagonal Command Plaza + IN-CAMERA Czech Hedgehog Tank Traps + Glowing Wreckage Braziers!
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

      // Iconic Steel Czech-Hedgehog Anti-Tank Traps RIGHT INSIDE initial courtyard camera!
      const trapCoords: [number, number][] = [
        [-8.5, -7.2],
        [8.5, -7.2],
        [-8.5, 7.2],
        [8.5, 7.2],
      ];
      const emberMat = new THREE.MeshBasicMaterial({ color: 0xff621a });
      for (const [tx, tz] of trapCoords) {
        const trap = new THREE.Group();
        trap.position.set(tx, 0.75, tz);
        for (const [rx, ry, rz] of [
          [0.7, 0.2, 0.7],
          [-0.7, 0.5, 0.7],
          [0.7, -0.5, -0.7],
        ]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.1, 0.26), steelMat);
          beam.rotation.set(rx, ry, rz);
          trap.add(beam);
        }
        // Glowing hazard beacon / burning ember core beside inner trap
        const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.5, 8), emberMat);
        brazier.position.set(tx > 0 ? -1.4 : 1.4, -0.48, 0);
        trap.add(brazier);
        this.group.add(trap);
      }
      this.buildParkedVehicle(-12.5, 0, Math.PI / 2, 0x4b535c);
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
    const hL = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.0), hMat);
    hL.rotation.x = -Math.PI / 2;
    hL.position.set(x - 1.0, 0.105, z);
    const hR = hL.clone();
    hR.position.x = x + 1.0;
    const hC = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.5), hMat);
    hC.rotation.x = -Math.PI / 2;
    hC.position.set(x, 0.105, z);
    this.group.add(hL, hR, hC);
  }

  private buildParkedVehicle(x: number, z: number, rotY: number, baseColor: number): void {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;

    const hullMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.65, metalness: 0.35 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.9, metalness: 0.1 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b3042, roughness: 0.15, metalness: 0.8 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 4.8), hullMat);
    chassis.position.y = 0.95;
    chassis.castShadow = true;
    grp.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 2.3), hullMat);
    cab.position.set(0, 1.85, 0.25);
    grp.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 0.14), glassMat);
    windshield.position.set(0, 1.88, -0.92);
    grp.add(windshield);

    for (const [wx, wz] of [
      [-1.22, -1.45],
      [1.22, -1.45],
      [-1.22, 1.45],
      [1.22, 1.45],
    ]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 10), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.52, wz);
      grp.add(wheel);
    }

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.1), lightMat);
    hlL.position.set(-0.75, 1.05, -2.42);
    const hlR = hlL.clone();
    hlR.position.x = 0.75;
    grp.add(hlL, hlR);

    this.group.add(grp);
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
