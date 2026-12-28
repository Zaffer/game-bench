import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { EnemyType } from '../config/enemies';
import type { WeaponId } from '../config/weapons';
import type { TextureBank } from '../engine/textures';

function mergeParts(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  return merged ?? new THREE.BoxGeometry(0.5, 0.5, 0.5);
}

export interface CharacterRig {
  root: THREE.Group;
  upperBody: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  muzzleLight?: THREE.PointLight;
  weaponGroup: THREE.Group;
  laserLine?: THREE.Mesh;
  rotors?: THREE.Object3D[];
  turret?: THREE.Group;
  shieldMesh?: THREE.Mesh;
  hpBarGroup?: THREE.Group;
  hpBarFill?: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
}

function makeMat(
  color: number,
  roughness = 0.65,
  metalness = 0.25,
  emissive = 0x000000,
  emissiveIntensity = 0,
  map?: THREE.Texture
): THREE.MeshStandardMaterial {
  const params: THREE.MeshStandardMaterialParameters = {
    color: map ? 0xffffff : color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  };
  if (map) {
    params.map = map;
  }
  return new THREE.MeshStandardMaterial(params);
}

function getArmorTex(textures: TextureBank | undefined, primaryHex: number): THREE.Texture | undefined {
  if (!textures) return undefined;
  const base = new THREE.Color(primaryHex);
  const camo = base.clone().multiplyScalar(0.74);
  return textures.getArmorPlateTexture(`#${base.getHexString()}`, `#${camo.getHexString()}`);
}

export function buildPlayerRig(textures?: TextureBank): CharacterRig {
  const root = new THREE.Group();
  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  const armorMat = makeMat(0x5e7892, 0.44, 0.42, 0x000000, 0, getArmorTex(textures, 0x627e98));
  const clothMat = makeMat(0x74886e, 0.72, 0.12);
  const patchMat = makeMat(0xf5a623, 0.4, 0.25, 0xf5a623, 0.55);
  const darkMetal = makeMat(0x28303a, 0.38, 0.7);
  const visorMat = makeMat(0x4bf0ff, 0.15, 0.2, 0x38e2ff, 1.8);
  flashMaterials.push(armorMat, clothMat);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.28, 0.68, 0.3);
  const leftLeg = new THREE.Mesh(legGeo, clothMat);
  leftLeg.position.set(-0.2, 0.36, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, clothMat);
  rightLeg.position.set(0.2, 0.36, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  // Upper body rotates freely toward aim
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.72, 0);
  root.add(upperBody);

  // Merged Armor (Torso + Pauldrons + Combat Helmet -> 1 draw call!)
  const torsoG = new THREE.BoxGeometry(0.74, 0.72, 0.46);
  torsoG.translate(0, 0.36, 0);
  const leftPG = new THREE.BoxGeometry(0.28, 0.28, 0.42);
  leftPG.translate(-0.48, 0.58, 0);
  const rightPG = new THREE.BoxGeometry(0.28, 0.28, 0.42);
  rightPG.translate(0.48, 0.58, 0);
  const helmetG = new THREE.SphereGeometry(0.31, 10, 8);
  helmetG.scale(1, 0.92, 1.08);
  helmetG.translate(0, 0.94, 0);
  const armorMesh = new THREE.Mesh(mergeParts([torsoG, leftPG, rightPG, helmetG]), armorMat);
  armorMesh.castShadow = true;
  upperBody.add(armorMesh);

  // Merged Vanguard amber shoulder patches (1 draw call)
  const sLG = new THREE.BoxGeometry(0.3, 0.08, 0.28);
  sLG.translate(-0.48, 0.62, 0);
  const sRG = new THREE.BoxGeometry(0.3, 0.08, 0.28);
  sRG.translate(0.48, 0.62, 0);
  upperBody.add(new THREE.Mesh(mergeParts([sLG, sRG]), patchMat));

  // Merged Tactical Arms (1 draw call)
  const armRG = new THREE.BoxGeometry(0.18, 0.18, 0.52);
  armRG.translate(0.38, 0.44, -0.26);
  const armLG = new THREE.BoxGeometry(0.18, 0.18, 0.56);
  armLG.rotateY(-0.45);
  armLG.translate(-0.22, 0.42, -0.34);
  upperBody.add(new THREE.Mesh(mergeParts([armRG, armLG]), clothMat));

  // Merged Radio pack + antenna (1 draw call)
  const packG = new THREE.BoxGeometry(0.52, 0.54, 0.24);
  packG.translate(0, 0.42, 0.33);
  const antG = new THREE.CylinderGeometry(0.018, 0.025, 0.8, 6);
  antG.translate(-0.18, 0.9, 0.35);
  const packMesh = new THREE.Mesh(mergeParts([packG, antG]), darkMetal);
  packMesh.castShadow = true;
  upperBody.add(packMesh);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.16), visorMat);
  visor.position.set(0, 0.94, -0.24);
  upperBody.add(visor);

  // Weapon mount
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0.34, 0.42, -0.35);
  upperBody.add(weaponGroup);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.04, -0.95);
  weaponGroup.add(muzzlePoint);

  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.65, 6),
    new THREE.MeshBasicMaterial({
      color: 0xffdf80,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.position.set(0, 0.04, -1.18);
  muzzleFlash.visible = false;
  weaponGroup.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0xffcf70, 0, 10, 2);
  muzzleLight.position.set(0, 0.12, -1.2);
  muzzleLight.visible = false;
  weaponGroup.add(muzzleLight);

  // Crisp continuous glowing tactical laser sight beam (thickened + MSAA-ready so zero breaks on mobile!)
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x5effa8,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const laserGeo = new THREE.BoxGeometry(0.095, 0.045, 1);
  laserGeo.translate(0, 0, -0.5);
  const laserLine = new THREE.Mesh(laserGeo, laserMat);
  laserLine.position.set(0, 0.08, -0.85);
  laserLine.scale.set(1, 1, 16);
  weaponGroup.add(laserLine);

  // Subtle tactical locator ring at operator feet so player is ALWAYS readable in chaotic fights
  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.86, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38e2ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.04;
  root.add(footRing);

  const rig: CharacterRig = {
    root,
    upperBody,
    leftLeg,
    rightLeg,
    muzzlePoint,
    muzzleFlash,
    muzzleLight,
    weaponGroup,
    laserLine,
    flashMaterials,
  };

  setPlayerWeaponVisual(rig, 'carbine');
  return rig;
}

export function setPlayerWeaponVisual(rig: CharacterRig, weapon: WeaponId): void {
  // Remove previous weapon meshes (keep muzzlePoint, muzzleFlash, laserLine)
  const keep = new Set<THREE.Object3D>([rig.muzzlePoint, rig.muzzleFlash]);
  if (rig.laserLine) keep.add(rig.laserLine);
  for (let i = rig.weaponGroup.children.length - 1; i >= 0; i--) {
    const child = rig.weaponGroup.children[i];
    if (!keep.has(child)) {
      rig.weaponGroup.remove(child);
    }
  }

  const gunMetal = makeMat(0x20252c, 0.35, 0.78);
  const gunTan = makeMat(0x7a6a50, 0.55, 0.25);

  if (weapon === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.92), gunMetal);
    body.position.set(0, 0, -0.2);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.36), gunTan);
    pump.position.set(0, -0.05, -0.42);
    rig.weaponGroup.add(body, pump);
    rig.muzzlePoint.position.set(0, 0.04, -0.78);
  } else if (weapon === 'saw') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.15), gunMetal);
    body.position.set(0, 0, -0.32);
    const boxMag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.26), makeMat(0x4c5a3e, 0.65, 0.2));
    boxMag.position.set(-0.08, -0.18, -0.15);
    rig.weaponGroup.add(body, boxMag);
    rig.muzzlePoint.position.set(0, 0.04, -1.0);
  } else if (weapon === 'dmr') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 1.48), gunMetal);
    body.position.set(0, 0, -0.45);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.9),
      makeMat(0x3adfff, 0.2, 0.4, 0x22ccff, 1.5)
    );
    rail.position.set(0, 0.09, -0.65);
    rig.weaponGroup.add(body, rail);
    rig.muzzlePoint.position.set(0, 0.04, -1.25);
  } else if (weapon === 'grenadier') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.88, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.32);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.28, 10), gunTan);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.02, -0.06);
    rig.weaponGroup.add(barrel, drum);
    rig.muzzlePoint.position.set(0, 0.04, -0.82);
  } else if (weapon === 'flamer') {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.1, 8), gunMetal);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0, -0.35);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.48, 8),
      makeMat(0xc93b1a, 0.42, 0.5)
    );
    tank.position.set(0.1, -0.14, -0.05);
    rig.weaponGroup.add(nozzle, tank);
    rig.muzzlePoint.position.set(0, 0.04, -0.95);
  } else {
    // M41A Carbine
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 1.05), gunMetal);
    body.position.set(0, 0, -0.28);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.35), gunTan);
    stock.position.set(0, -0.02, 0.18);
    rig.weaponGroup.add(body, stock);
    rig.muzzlePoint.position.set(0, 0.04, -0.9);
  }
  rig.muzzleFlash.position.copy(rig.muzzlePoint.position).add(new THREE.Vector3(0, 0, -0.25));
}

export function buildEnemyRig(
  type: EnemyType,
  primaryHex: number,
  accentHex: number,
  textures?: TextureBank
): CharacterRig {
  const root = new THREE.Group();
  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  // Slightly lift albedo & apply riveted camo armor plating so actors & bosses read with crisp military fidelity
  const liftedPrimary = new THREE.Color(primaryHex).offsetHSL(0, 0.02, 0.06).getHex();
  const bodyMat = makeMat(liftedPrimary, 0.54, 0.34, 0x000000, 0, getArmorTex(textures, liftedPrimary));
  const darkMat = makeMat(0x2a313a, 0.46, 0.62);
  const accentMat = makeMat(accentHex, 0.28, 0.25, accentHex, 1.05);
  flashMaterials.push(bodyMat, darkMat);

  const upperBody = new THREE.Group();
  const weaponGroup = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.55, 6),
    new THREE.MeshBasicMaterial({
      color: 0xffaa44,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.visible = false;

  const dummyLegGeo = new THREE.BoxGeometry(0.26, 0.62, 0.26);
  const leftLeg = new THREE.Mesh(dummyLegGeo, darkMat);
  const rightLeg = new THREE.Mesh(dummyLegGeo, darkMat);
  const rotors: THREE.Object3D[] = [];
  let turret: THREE.Group | undefined;
  let shieldMesh: THREE.Mesh | undefined;

  if (type === 'drone') {
    // Hovering military quadcopter drone
    leftLeg.visible = false;
    rightLeg.visible = false;
    upperBody.position.set(0, 1.55, 0);
    root.add(upperBody);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), bodyMat);
    core.castShadow = true;
    upperBody.add(core);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), accentMat);
    eye.position.set(0, 0, -0.35);
    upperBody.add(eye);

    const armOffsets = [
      [-0.55, 0.1, -0.55],
      [0.55, 0.1, -0.55],
      [-0.55, 0.1, 0.55],
      [0.55, 0.1, 0.55],
    ];
    for (const [ax, ay, az] of armOffsets) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.7), darkMat);
      arm.position.set(ax * 0.5, ay - 0.05, az * 0.5);
      arm.rotation.y = Math.atan2(ax, az);
      upperBody.add(arm);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.025, 0.07), darkMat);
      blade.position.set(ax, ay + 0.05, az);
      upperBody.add(blade);
      rotors.push(blade);
    }

    upperBody.add(weaponGroup);
    muzzlePoint.position.set(0, 0, -0.5);
    weaponGroup.add(muzzlePoint, muzzleFlash);
  } else if (type === 'boss_sandviper') {
    // BESPOKE ARMORED HALFTRACK: Front armored cab + bullbar + real front rubber tires + rear track bogies + road wheels + rear twin-autocannon turret + rocket pod!
    leftLeg.visible = false;
    rightLeg.visible = false;
    const metalRimMat = makeMat(0x8a95a0, 0.35, 0.78);
    const glassMat = makeMat(0x16384c, 0.14, 0.85, 0x0e2a3c, 0.6);

    // 1. Armored Halftrack Hull + Front Engine Hood + Front Cab + Rear Bed + Side Skirts (1 merged draw call!)
    const hoodG = new THREE.BoxGeometry(2.35, 0.95, 2.0);
    hoodG.translate(0, 1.08, -2.05);
    const cabG = new THREE.BoxGeometry(2.65, 1.15, 1.65);
    cabG.translate(0, 1.55, -0.45);
    const bedG = new THREE.BoxGeometry(2.85, 1.05, 2.75);
    bedG.translate(0, 1.02, 1.55);
    const fenderL = new THREE.BoxGeometry(0.45, 0.35, 1.7);
    fenderL.translate(-1.45, 1.25, -1.95);
    const fenderR = new THREE.BoxGeometry(0.45, 0.35, 1.7);
    fenderR.translate(1.45, 1.25, -1.95);
    const skirtL = new THREE.BoxGeometry(0.24, 0.65, 2.85);
    skirtL.translate(-1.58, 0.92, 1.45);
    const skirtR = new THREE.BoxGeometry(0.24, 0.65, 2.85);
    skirtR.translate(1.58, 0.92, 1.45);
    const hullMesh = new THREE.Mesh(mergeParts([hoodG, cabG, bedG, fenderL, fenderR, skirtL, skirtR]), bodyMat);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    root.add(hullMesh);

    // 2. Dark Steel Chassis: Front Bullbar, Front Rubber Tires, Rear Halftrack Treads, Exhaust Stacks, Radiator Grille!
    const darkGeos: THREE.BufferGeometry[] = [];
    const bullbar = new THREE.BoxGeometry(2.85, 0.58, 0.32);
    bullbar.translate(0, 0.88, -3.18);
    darkGeos.push(bullbar);
    const grille = new THREE.BoxGeometry(1.65, 0.62, 0.16);
    grille.translate(0, 1.12, -3.08);
    darkGeos.push(grille);
    // Real Front Cylindrical Tires!
    for (const wx of [-1.42, 1.42]) {
      const tire = new THREE.CylinderGeometry(0.72, 0.72, 0.56, 12);
      tire.rotateZ(Math.PI / 2);
      tire.translate(wx, 0.72, -1.95);
      darkGeos.push(tire);
    }
    // Rear Halftrack Bogie Tracks!
    for (const tx of [-1.44, 1.44]) {
      const track = new THREE.BoxGeometry(0.68, 0.88, 2.95);
      track.translate(tx, 0.48, 1.45);
      darkGeos.push(track);
    }
    // Dual Rear Armored Exhaust Pipes + Whip Antenna
    for (const ex of [-1.15, 1.15]) {
      const pipe = new THREE.CylinderGeometry(0.11, 0.13, 1.55, 6);
      pipe.translate(ex, 1.95, 0.32);
      darkGeos.push(pipe);
    }
    const ant = new THREE.CylinderGeometry(0.03, 0.04, 2.4, 5);
    ant.translate(-1.25, 2.8, 2.55);
    darkGeos.push(ant);
    const darkMesh = new THREE.Mesh(mergeParts(darkGeos), darkMat);
    darkMesh.castShadow = true;
    root.add(darkMesh);

    // 3. Metallic Hubcaps + Halftrack Bogie Road-Wheel Rollers (1 merged draw call!)
    const rimGeos: THREE.BufferGeometry[] = [];
    for (const wx of [-1.44, 1.44]) {
      const hub = new THREE.CylinderGeometry(0.36, 0.36, 0.62, 10);
      hub.rotateZ(Math.PI / 2);
      hub.translate(wx, 0.72, -1.95);
      rimGeos.push(hub);
      for (const rz of [0.45, 1.45, 2.45]) {
        const roller = new THREE.CylinderGeometry(0.32, 0.32, 0.74, 8);
        roller.rotateZ(Math.PI / 2);
        roller.translate(wx, 0.42, rz);
        rimGeos.push(roller);
      }
    }
    root.add(new THREE.Mesh(mergeParts(rimGeos), metalRimMat));

    // 4. Armored Slotted Cab Windshield
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.46, 0.18), glassMat);
    ws.rotation.x = 0.2;
    ws.position.set(0, 1.78, -1.26);
    root.add(ws);

    // 5. Glowing Front Headlights + Rear Engine Cooling Vents
    const hlL = new THREE.BoxGeometry(0.42, 0.24, 0.14);
    hlL.translate(-0.92, 1.15, -3.12);
    const hlR = new THREE.BoxGeometry(0.42, 0.24, 0.14);
    hlR.translate(0.92, 1.15, -3.12);
    const vent = new THREE.BoxGeometry(1.55, 0.28, 0.24);
    vent.translate(0, 1.25, 2.94);
    root.add(new THREE.Mesh(mergeParts([hlL, hlR, vent]), accentMat));

    // 6. Rotating Rear Combat Turret + Twin Heavy Autocannons + 4-Tube Side Rocket Pod
    turret = new THREE.Group();
    turret.position.set(0, 1.88, 1.35);
    root.add(turret);
    upperBody.position.set(0, 0, 0);
    turret.add(upperBody);

    const tRing = new THREE.CylinderGeometry(1.12, 1.22, 0.32, 12);
    tRing.translate(0, -0.18, 0);
    const tHousing = new THREE.BoxGeometry(1.85, 0.85, 2.05);
    tHousing.translate(0, 0.32, 0.12);
    const tMesh = new THREE.Mesh(mergeParts([tRing, tHousing]), bodyMat);
    tMesh.castShadow = true;
    upperBody.add(tMesh);

    const gunGeos: THREE.BufferGeometry[] = [];
    for (const bx of [-0.36, 0.36]) {
      const barrel = new THREE.CylinderGeometry(0.11, 0.14, 2.9, 8);
      barrel.rotateX(Math.PI / 2);
      barrel.translate(bx, 0.35, -1.95);
      gunGeos.push(barrel);
      const brake = new THREE.BoxGeometry(0.26, 0.24, 0.34);
      brake.translate(bx, 0.35, -3.38);
      gunGeos.push(brake);
    }
    const pod = new THREE.BoxGeometry(0.56, 0.62, 1.15);
    pod.translate(1.22, 0.45, 0.15);
    gunGeos.push(pod);
    const gMesh = new THREE.Mesh(mergeParts(gunGeos), darkMat);
    gMesh.castShadow = true;
    upperBody.add(gMesh);

    const podGlow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.14), accentMat);
    podGlow.position.set(1.22, 0.45, -0.45);
    upperBody.add(podGlow);

    upperBody.add(weaponGroup);
    muzzlePoint.position.set(0, 0.35, -3.55);
    muzzleFlash.position.copy(muzzlePoint.position);
    muzzleFlash.scale.setScalar(2.1);
    weaponGroup.add(muzzlePoint, muzzleFlash);
  } else if (
    type === 'tank' ||
    type === 'boss_kraken' ||
    type === 'boss_goliath'
  ) {
    leftLeg.visible = false;
    rightLeg.visible = false;
    const scale =
      type === 'boss_goliath' ? 1.85 : type === 'boss_kraken' ? 1.55 : 1.0;

    // Merged Armored chassis + side reactive skirts -> 1 draw call!
    const hullG = new THREE.BoxGeometry(2.1 * scale, 0.92 * scale, 3.0 * scale);
    hullG.translate(0, 0.72 * scale, 0);
    const sLG = new THREE.BoxGeometry(0.14 * scale, 0.48 * scale, 2.5 * scale);
    sLG.translate(-1.42 * scale, 0.65 * scale, 0);
    const sRG = new THREE.BoxGeometry(0.14 * scale, 0.48 * scale, 2.5 * scale);
    sRG.translate(1.42 * scale, 0.65 * scale, 0);
    const hull = new THREE.Mesh(mergeParts([hullG, sLG, sRG]), bodyMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    root.add(hull);

    // Merged glacis + left/right treads -> 1 draw call!
    const glacisG = new THREE.BoxGeometry(1.95 * scale, 0.55 * scale, 0.9 * scale);
    glacisG.rotateX(0.45);
    glacisG.translate(0, 0.75 * scale, -1.55 * scale);
    const tLG = new THREE.BoxGeometry(0.48 * scale, 0.68 * scale, 3.3 * scale);
    tLG.translate(-1.14 * scale, 0.42 * scale, 0);
    const tRG = new THREE.BoxGeometry(0.48 * scale, 0.68 * scale, 3.3 * scale);
    tRG.translate(1.14 * scale, 0.42 * scale, 0);
    const treads = new THREE.Mesh(mergeParts([glacisG, tLG, tRG]), darkMat);
    treads.castShadow = true;
    root.add(treads);

    // Merged rear exhaust + front headlights -> 1 draw call!
    const exG = new THREE.BoxGeometry(1.1 * scale, 0.22 * scale, 0.25 * scale);
    exG.translate(0, 0.95 * scale, 1.52 * scale);
    const hLG = new THREE.BoxGeometry(0.25 * scale, 0.16 * scale, 0.1 * scale);
    hLG.translate(-0.65 * scale, 0.9 * scale, -1.65 * scale);
    const hRG = new THREE.BoxGeometry(0.25 * scale, 0.16 * scale, 0.1 * scale);
    hRG.translate(0.65 * scale, 0.9 * scale, -1.65 * scale);
    root.add(new THREE.Mesh(mergeParts([exG, hLG, hRG]), accentMat));

    // Rotating turret + side rocket pod on bosses
    turret = new THREE.Group();
    turret.position.set(0, 1.38 * scale, 0);
    root.add(turret);
    upperBody.position.set(0, 0, 0);
    turret.add(upperBody);

    const tHead = new THREE.Mesh(new THREE.BoxGeometry(1.5 * scale, 0.72 * scale, 1.8 * scale), bodyMat);
    tHead.castShadow = true;
    upperBody.add(tHead);

    if (type.startsWith('boss_')) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.45 * scale, 0.55 * scale, 0.95 * scale), darkMat);
      pod.position.set(0.95 * scale, 0.15 * scale, 0.1 * scale);
      const podCore = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.32 * scale, 0.12 * scale), accentMat);
      podCore.position.set(0.95 * scale, 0.15 * scale, -0.4 * scale);
      upperBody.add(pod, podCore);
    }

    const barrelCount = type === 'boss_goliath' ? 3 : 1;
    for (let b = 0; b < barrelCount; b++) {
      const offset = (b - (barrelCount - 1) / 2) * 0.42 * scale;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11 * scale, 0.14 * scale, 2.35 * scale, 8),
        darkMat
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(offset, 0.08 * scale, -1.65 * scale);
      barrel.castShadow = true;
      upperBody.add(barrel);
    }

    if (type === 'boss_kraken') {
      const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.16 * scale, 2.2 * scale), accentMat);
      railGlow.position.set(0, 0.2 * scale, -1.55 * scale);
      upperBody.add(railGlow);
    }
    if (type === 'boss_goliath') {
      // Radar mast + reactor vents
      const vent = new THREE.Mesh(new THREE.BoxGeometry(1.1 * scale, 0.25 * scale, 0.55 * scale), accentMat);
      vent.position.set(0, 0.42 * scale, 0.6 * scale);
      upperBody.add(vent);
    }

    upperBody.add(weaponGroup);
    muzzlePoint.position.set(0, 0.08 * scale, -2.85 * scale);
    muzzleFlash.position.copy(muzzlePoint.position);
    muzzleFlash.scale.setScalar(scale * 1.4);
    weaponGroup.add(muzzlePoint, muzzleFlash);
  } else if (type === 'boss_valkyrie') {
    // Hovering Arctic Attack VTOL Gunship
    leftLeg.visible = false;
    rightLeg.visible = false;
    upperBody.position.set(0, 3.1, 0);
    root.add(upperBody);

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 4.6), bodyMat);
    fuselage.castShadow = true;
    upperBody.add(fuselage);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 1.4), accentMat);
    cockpit.position.set(0, 0.15, -2.1);
    upperBody.add(cockpit);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 1.4), darkMat);
    wings.position.set(0, 0.2, -0.2);
    wings.castShadow = true;
    upperBody.add(wings);

    for (const sx of [-2.7, 2.7]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 10), bodyMat);
      pod.position.set(sx, 0.35, -0.2);
      upperBody.add(pod);

      const rotor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.22), darkMat);
      rotor.position.set(sx, 0.85, -0.2);
      upperBody.add(rotor);
      rotors.push(rotor);
    }

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.2, 1.4), bodyMat);
    tail.position.set(0, 0.55, 2.3);
    upperBody.add(tail);

    upperBody.add(weaponGroup);
    muzzlePoint.position.set(0, -0.4, -2.6);
    muzzleFlash.position.copy(muzzlePoint.position);
    muzzleFlash.scale.setScalar(1.8);
    weaponGroup.add(muzzlePoint, muzzleFlash);
  } else if (type === 'boss_vulcan') {
    // Towering Heavy Assault Bipedal Mech
    leftLeg.scale.set(2.4, 2.2, 2.4);
    leftLeg.position.set(-0.95, 0.75, 0);
    leftLeg.castShadow = true;
    rightLeg.scale.set(2.4, 2.2, 2.4);
    rightLeg.position.set(0.95, 0.75, 0);
    rightLeg.castShadow = true;
    root.add(leftLeg, rightLeg);

    upperBody.position.set(0, 1.6, 0);
    root.add(upperBody);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.9, 1.9), bodyMat);
    chassis.position.set(0, 0.95, 0);
    chassis.castShadow = true;
    upperBody.add(chassis);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), accentMat);
    core.position.set(0, 1.0, -0.92);
    upperBody.add(core);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.2, 8), darkMat);
    armL.rotation.x = Math.PI / 2;
    armL.position.set(-1.55, 0.8, -0.9);
    const armR = armL.clone();
    armR.position.x = 1.55;
    upperBody.add(armL, armR);

    upperBody.add(weaponGroup);
    muzzlePoint.position.set(0, 0.8, -2.1);
    muzzleFlash.position.copy(muzzlePoint.position);
    muzzleFlash.scale.setScalar(1.9);
    weaponGroup.add(muzzlePoint, muzzleFlash);
  } else {
    // Bipedal Infantry (grunt, breacher, heavy, sniper, mortar)
    const scale = type === 'heavy' ? 1.35 : type === 'mortar' ? 1.12 : 1.0;

    leftLeg.position.set(-0.2 * scale, 0.33 * scale, 0);
    leftLeg.scale.setScalar(scale);
    rightLeg.position.set(0.2 * scale, 0.33 * scale, 0);
    rightLeg.scale.setScalar(scale);
    root.add(leftLeg, rightLeg);

    upperBody.position.set(0, 0.66 * scale, 0);
    root.add(upperBody);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.72 * scale, 0.72 * scale, 0.45 * scale),
      bodyMat
    );
    torso.position.set(0, 0.36 * scale, 0);
    torso.castShadow = true;
    upperBody.add(torso);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.29 * scale, 10, 8), darkMat);
    helmet.position.set(0, 0.9 * scale, 0);
    helmet.castShadow = true;
    upperBody.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38 * scale, 0.11 * scale, 0.15 * scale), accentMat);
    visor.position.set(0, 0.9 * scale, -0.22 * scale);
    upperBody.add(visor);

    // Archetype signature silhouettes so every enemy class reads instantly at 3/4 view!
    if (type === 'heavy') {
      // Massive ballistic riot shield with glowing amber visor slit + armored shoulder domes
      shieldMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 1.62, 0.18),
        makeMat(0x283038, 0.4, 0.75)
      );
      shieldMesh.position.set(-0.34, 0.46, -0.68);
      shieldMesh.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.22, 0.2), accentMat);
      stripe.position.set(0, 0.38, 0);
      shieldMesh.add(stripe);
      upperBody.add(shieldMesh);
    } else if (type === 'mortar') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.48, 8), darkMat);
      tube.rotation.x = 0.52;
      tube.position.set(0.32, 0.78, 0.22);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.34), bodyMat);
      pack.position.set(-0.08, 0.44, 0.34);
      upperBody.add(tube, pack);
    } else if (type === 'sniper') {
      // Recon mantle/cape + long glowing optic scope
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.14), darkMat);
      cape.rotation.x = 0.28;
      cape.position.set(0, 0.36, 0.34);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.52, 6), accentMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0.34, 0.56, -0.58);
      upperBody.add(cape, scope);
    } else if (type === 'breacher') {
      // Aggressive crimson-striped assault shoulder pauldrons
      const pL = new THREE.BoxGeometry(0.32, 0.28, 0.46);
      pL.translate(-0.5, 0.58, 0);
      const pR = new THREE.BoxGeometry(0.32, 0.28, 0.46);
      pR.translate(0.5, 0.58, 0);
      upperBody.add(new THREE.Mesh(mergeParts([pL, pR]), accentMat));
    }

    weaponGroup.position.set(0.34 * scale, 0.4 * scale, -0.35 * scale);
    upperBody.add(weaponGroup);

    const gunLen = type === 'sniper' ? 1.55 : type === 'heavy' ? 1.15 : 0.95;
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.18 * scale, gunLen), darkMat);
    gun.position.set(0, 0, -gunLen * 0.35);
    weaponGroup.add(gun);

    muzzlePoint.position.set(0, 0.04, -gunLen * 0.85);
    muzzleFlash.position.copy(muzzlePoint.position);
    weaponGroup.add(muzzlePoint, muzzleFlash);
  }

  // Overhead diegetic HP bar (shown dynamically when enemy takes damage) + subtle crimson ground threat ring
  const isBoss = type.startsWith('boss_');
  const ringR = isBoss ? 2.55 : type === 'tank' ? 1.85 : type === 'heavy' ? 1.05 : 0.72;
  const threatRing = new THREE.Mesh(
    new THREE.RingGeometry(ringR - 0.12, ringR, 20),
    new THREE.MeshBasicMaterial({
      color: isBoss ? 0xff2a3c : accentHex,
      transparent: true,
      opacity: isBoss ? 0.78 : 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  threatRing.rotation.x = -Math.PI / 2;
  threatRing.position.y = 0.05;
  root.add(threatRing);

  const barW = isBoss ? 3.2 : type === 'tank' ? 2.1 : type === 'heavy' ? 1.5 : 1.1;
  const barY = isBoss ? 4.5 : type === 'tank' ? 2.75 : type === 'heavy' ? 2.7 : 2.25;
  // Overhead diegetic HP bar (shown ONLY on non-boss damaged enemies — Bosses use the prominent top HUD Boss Bar!)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, barY, 0);
  hpBarGroup.rotation.x = -0.65;
  hpBarGroup.visible = false;

  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW + 0.08, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x0b0e12, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
  );
  const hpFillGeo = new THREE.PlaneGeometry(barW, 0.12);
  hpFillGeo.translate(barW / 2, 0, 0);
  const hpBarFill = new THREE.Mesh(
    hpFillGeo,
    new THREE.MeshBasicMaterial({
      color: isBoss ? 0xff3b30 : 0xff5a36,
      side: THREE.DoubleSide,
    })
  );
  hpBarFill.position.set(-barW / 2, 0, 0.01);
  hpBarGroup.add(hpBg, hpBarFill);
  root.add(hpBarGroup);

  return {
    root,
    upperBody,
    leftLeg,
    rightLeg,
    muzzlePoint,
    muzzleFlash,
    weaponGroup,
    rotors: rotors.length > 0 ? rotors : undefined,
    turret,
    shieldMesh,
    hpBarGroup,
    hpBarFill,
    flashMaterials,
  };
}

export function buildSentryTurretMesh(): { root: THREE.Group; head: THREE.Group; muzzleFlash: THREE.Mesh } {
  const root = new THREE.Group();
  const steel = makeMat(0x4a5a6c, 0.38, 0.72);
  const cyan = makeMat(0x36e6ff, 0.15, 0.3, 0x22ccff, 1.6);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.78, 0.94, 20),
    new THREE.MeshBasicMaterial({ color: 0x38e2ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.78, 0.75, 8), steel);
  base.position.y = 0.38;
  base.castShadow = true;
  root.add(base);

  const head = new THREE.Group();
  head.position.y = 1.05;
  root.add(head);

  const pod = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.78), steel);
  pod.castShadow = true;
  head.add(pod);

  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), cyan);
  sensor.position.set(0, 0.26, -0.22);
  head.add(sensor);

  for (const bx of [-0.18, 0.18]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 6), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(bx, 0, -0.72);
    head.add(barrel);
  }

  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.6, 6),
    new THREE.MeshBasicMaterial({
      color: 0x70f0ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.position.set(0, 0, -1.35);
  muzzleFlash.visible = false;
  head.add(muzzleFlash);

  return { root, head, muzzleFlash };
}

export function buildJetFlybyMesh(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = makeMat(0x46525e, 0.45, 0.65);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff9a33 });

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 5.2), hullMat);
  const wings = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 1.45), hullMat);
  wings.position.set(0, 0, -0.2);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.8), hullMat);
  tail.position.set(0, 0.2, 2.2);
  const finL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.9), hullMat);
  finL.position.set(-1.25, 0.55, 2.2);
  const finR = finL.clone();
  finR.position.x = 1.25;
  const engL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.3, 8), hullMat);
  engL.rotation.x = Math.PI / 2;
  engL.position.set(-0.75, 0.42, 1.2);
  const engR = engL.clone();
  engR.position.x = 0.75;
  const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.3, 6), glowMat);
  flameL.rotation.x = Math.PI / 2;
  flameL.position.set(-0.75, 0.42, 2.45);
  const flameR = flameL.clone();
  flameR.position.x = 0.75;

  g.add(fuselage, wings, tail, finL, finR, engL, engR, flameL, flameR);
  return g;
}
