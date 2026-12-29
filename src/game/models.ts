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
  footRing?: THREE.Mesh;
  rotors?: THREE.Object3D[];
  turret?: THREE.Group;
  shieldMesh?: THREE.Mesh;
  hpBarGroup?: THREE.Group;
  hpBarFill?: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
}

const SHARED_MAT_CACHE = new Map<string, THREE.Material>();

function getSharedMat<T extends THREE.Material>(key: string, factory: () => T): T {
  const existing = SHARED_MAT_CACHE.get(key);
  if (existing) return existing as T;
  const created = factory();
  created.userData.shared = true;
  SHARED_MAT_CACHE.set(key, created);
  return created;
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

  const armorMat = makeMat(0x526b82, 0.44, 0.44, 0x000000, 0, getArmorTex(textures, 0x58728a));
  const clothMat = makeMat(0x3a4842, 0.76, 0.14);
  const patchMat = makeMat(0xf5a623, 0.4, 0.25, 0xf5a623, 0.55);
  const darkMetal = makeMat(0x232b34, 0.36, 0.74);
  const visorMat = makeMat(0x4bf0ff, 0.15, 0.2, 0x38e2ff, 1.85);
  flashMaterials.push(armorMat, clothMat);

  // Articulated Tactical Boots + Knee-Padded Trousers (merged per leg!)
  const makeLegGeo = () => {
    const thigh = new THREE.BoxGeometry(0.27, 0.36, 0.29);
    thigh.translate(0, 0.18, 0);
    const shin = new THREE.BoxGeometry(0.24, 0.32, 0.26);
    shin.translate(0, -0.14, 0.02);
    const knee = new THREE.BoxGeometry(0.26, 0.14, 0.1);
    knee.translate(0, 0.02, -0.14);
    const boot = new THREE.BoxGeometry(0.26, 0.16, 0.36);
    boot.translate(0, -0.28, -0.04);
    return mergeParts([thigh, shin, knee, boot]);
  };
  const legGeo = makeLegGeo();
  const leftLeg = new THREE.Mesh(legGeo, clothMat);
  leftLeg.position.set(-0.2, 0.38, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, clothMat);
  rightLeg.position.set(0.2, 0.38, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  // Upper body rotates freely toward aim
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.72, 0);
  root.add(upperBody);

  // Merged Tactical Armor (Plate Carrier + 3 Front Mag Pouches + Sloped Pauldrons + Beveled MICH Helmet & Brim!)
  const torsoG = new THREE.BoxGeometry(0.76, 0.72, 0.48);
  torsoG.translate(0, 0.36, 0);
  const chestPlate = new THREE.BoxGeometry(0.62, 0.5, 0.14);
  chestPlate.translate(0, 0.42, -0.25);
  const pouchL = new THREE.BoxGeometry(0.16, 0.22, 0.12);
  pouchL.translate(-0.2, 0.26, -0.3);
  const pouchC = new THREE.BoxGeometry(0.16, 0.22, 0.12);
  pouchC.translate(0, 0.26, -0.3);
  const pouchR = new THREE.BoxGeometry(0.16, 0.22, 0.12);
  pouchR.translate(0.2, 0.26, -0.3);
  const leftPG = new THREE.BoxGeometry(0.3, 0.28, 0.44);
  leftPG.rotateZ(0.22);
  leftPG.translate(-0.48, 0.58, 0);
  const rightPG = new THREE.BoxGeometry(0.3, 0.28, 0.44);
  rightPG.rotateZ(-0.22);
  rightPG.translate(0.48, 0.58, 0);
  const helmetG = new THREE.SphereGeometry(0.32, 12, 10);
  helmetG.scale(1, 0.9, 1.1);
  helmetG.translate(0, 0.95, 0);
  const brimG = new THREE.CylinderGeometry(0.33, 0.35, 0.08, 12);
  brimG.translate(0, 0.88, -0.04);
  const armorMesh = new THREE.Mesh(
    mergeParts([torsoG, chestPlate, pouchL, pouchC, pouchR, leftPG, rightPG, helmetG, brimG]),
    armorMat
  );
  armorMesh.castShadow = true;
  upperBody.add(armorMesh);

  // Merged Vanguard amber shoulder patches (1 draw call)
  const sLG = new THREE.BoxGeometry(0.3, 0.08, 0.28);
  sLG.translate(-0.48, 0.62, 0);
  const sRG = new THREE.BoxGeometry(0.3, 0.08, 0.28);
  sRG.translate(0.48, 0.62, 0);
  upperBody.add(new THREE.Mesh(mergeParts([sLG, sRG]), patchMat));

  // Merged Tactical Sleeves + Forearms + Gloves (proper articulated proportions — 1 draw call!)
  const upperR = new THREE.BoxGeometry(0.21, 0.22, 0.34);
  upperR.translate(0.44, 0.48, -0.14);
  const foreR = new THREE.BoxGeometry(0.18, 0.18, 0.36);
  foreR.rotateY(0.18);
  foreR.translate(0.38, 0.42, -0.38);
  const upperL = new THREE.BoxGeometry(0.21, 0.22, 0.36);
  upperL.rotateY(-0.34);
  upperL.translate(-0.38, 0.47, -0.18);
  const foreL = new THREE.BoxGeometry(0.18, 0.18, 0.44);
  foreL.rotateY(-0.62);
  foreL.translate(-0.14, 0.42, -0.46);
  upperBody.add(new THREE.Mesh(mergeParts([upperR, foreR, upperL, foreL]), clothMat));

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

  // Multi-petal additive 3D starburst muzzle flash (crossed flare fins + hot core cone!)
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffea96,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fCone = new THREE.ConeGeometry(0.28, 0.85, 6);
  fCone.rotateX(-Math.PI / 2);
  const fFinH = new THREE.PlaneGeometry(0.88, 0.34);
  fFinH.rotateX(-Math.PI / 2);
  const fFinV = new THREE.PlaneGeometry(0.34, 0.88);
  fFinV.rotateY(Math.PI / 2);
  const muzzleFlash = new THREE.Mesh(mergeParts([fCone, fFinH, fFinV]), flashMat);
  muzzleFlash.position.set(0, 0.04, -1.24);
  muzzleFlash.visible = false;
  weaponGroup.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0xffcf70, 0, 10, 2);
  muzzleLight.position.set(0, 0.12, -1.2);
  muzzleLight.visible = true;
  weaponGroup.add(muzzleLight);

  // Sleek thin translucent additive tactical laser beam (clamped strictly to aim/hit point!)
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x5effa8,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const laserGeo = new THREE.BoxGeometry(0.052, 0.032, 1);
  laserGeo.translate(0, 0, -0.5);
  const laserLine = new THREE.Mesh(laserGeo, laserMat);
  laserLine.position.set(0, 0.08, -0.85);
  laserLine.scale.set(1, 1, 12);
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
    footRing,
    flashMaterials,
  };

  setPlayerWeaponVisual(rig, 'carbine');
  return rig;
}

export function setPlayerWeaponVisual(rig: CharacterRig, weapon: WeaponId): void {
  if (rig.weaponGroup.userData.activeWeapon === weapon) return;
  rig.weaponGroup.userData.activeWeapon = weapon;
  // Remove & properly dispose previous weapon meshes (keep muzzlePoint, muzzleFlash, muzzleLight, laserLine)
  const keep = new Set<THREE.Object3D>([rig.muzzlePoint, rig.muzzleFlash]);
  if (rig.muzzleLight) keep.add(rig.muzzleLight);
  if (rig.laserLine) keep.add(rig.laserLine);
  for (let i = rig.weaponGroup.children.length - 1; i >= 0; i--) {
    const child = rig.weaponGroup.children[i];
    if (!keep.has(child)) {
      rig.weaponGroup.remove(child);
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (!mat.userData?.shared) mat.dispose();
        }
      }
    }
  }

  const gunMetal = getSharedMat('weap_gunMetal', () => makeMat(0x232a33, 0.34, 0.78));
  const gunSteel = getSharedMat('weap_gunSteel', () => makeMat(0x525e6c, 0.3, 0.85));
  const gunTan = getSharedMat('weap_gunTan', () => makeMat(0x887454, 0.54, 0.25));
  const opticCyan = getSharedMat('weap_opticCyan', () => makeMat(0x3adfff, 0.15, 0.35, 0x22ccff, 1.6));

  if (weapon === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.72), gunMetal);
    body.position.set(0, 0, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.62, 8), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, -0.56);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.36), gunTan);
    pump.position.set(0, -0.05, -0.44);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.36), gunTan);
    stock.position.set(0, -0.03, 0.28);
    rig.weaponGroup.add(body, barrel, pump, stock);
    rig.muzzlePoint.position.set(0, 0.04, -0.84);
  } else if (weapon === 'saw') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.96), gunMetal);
    body.position.set(0, 0, -0.22);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.58, 8), gunSteel);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.05, -0.78);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.18), gunSteel);
    brake.position.set(0, 0.05, -1.06);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.28), opticCyan);
    optic.position.set(0, 0.16, -0.16);
    const boxMag = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.26, 0.28),
      getSharedMat('weap_sawMag', () => makeMat(0x526444, 0.62, 0.22))
    );
    boxMag.position.set(-0.08, -0.18, -0.16);
    rig.weaponGroup.add(body, shroud, brake, optic, boxMag);
    rig.muzzlePoint.position.set(0, 0.04, -1.12);
  } else if (weapon === 'dmr') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 1.05), gunMetal);
    body.position.set(0, 0, -0.26);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.85, 8), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, -0.98);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.44, 8), gunMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.17, -0.22);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.88), opticCyan);
    rail.position.set(0, 0.1, -0.68);
    rig.weaponGroup.add(body, barrel, scope, rail);
    rig.muzzlePoint.position.set(0, 0.04, -1.36);
  } else if (weapon === 'grenadier') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.88, 10), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.32);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.3, 10), gunTan);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.02, -0.04);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.2), opticCyan);
    sight.position.set(0, 0.16, -0.18);
    rig.weaponGroup.add(barrel, drum, sight);
    rig.muzzlePoint.position.set(0, 0.04, -0.82);
  } else if (weapon === 'flamer') {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.1, 8), gunSteel);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0, -0.35);
    const igniter = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.18),
      getSharedMat('weap_flameTip', () => makeMat(0xff8422, 0.2, 0.4, 0xff6a00, 1.6))
    );
    igniter.position.set(0, -0.06, -0.88);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.48, 8),
      getSharedMat('weap_flameTank', () => makeMat(0xc93b1a, 0.42, 0.5))
    );
    tank.position.set(0.1, -0.14, -0.05);
    rig.weaponGroup.add(nozzle, igniter, tank);
    rig.muzzlePoint.position.set(0, 0.04, -0.96);
  } else {
    // M41A Recon Carbine: receiver + steel barrel + suppressor + holographic optic + angled mag + tan stock!
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.72), gunMetal);
    body.position.set(0, 0, -0.16);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.52, 8), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.7);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.15), gunMetal);
    mag.rotation.x = 0.2;
    mag.position.set(0, -0.16, -0.26);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.2), opticCyan);
    optic.position.set(0, 0.14, -0.16);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.35), gunTan);
    stock.position.set(0, -0.02, 0.22);
    rig.weaponGroup.add(body, barrel, mag, optic, stock);
    rig.muzzlePoint.position.set(0, 0.04, -0.96);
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
  const darkMat = getSharedMat('enemy_darkMat', () => makeMat(0x262d36, 0.46, 0.62));
  const accentMat = getSharedMat(`enemy_acc_${accentHex}`, () => makeMat(accentHex, 0.28, 0.25, accentHex, 1.05));
  flashMaterials.push(bodyMat);

  const upperBody = new THREE.Group();
  const weaponGroup = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.55, 6),
    getSharedMat('enemy_mflash', () =>
      new THREE.MeshBasicMaterial({
        color: 0xffaa44,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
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
    // BESPOKE BOSS-SCALE ARMORED HALFTRACK: Prominent outboard armored halftrack treads visible from overhead,
    // crimson-gold war stripes, front armored cab + bullbar + oversized front tires + rear twin-autocannon turret + rocket pod!
    leftLeg.visible = false;
    rightLeg.visible = false;
    const metalRimMat = makeMat(0x8c98a4, 0.34, 0.8);
    const glassMat = makeMat(0x16384c, 0.14, 0.85, 0x0e2a3c, 0.6);
    const warStripeMat = makeMat(0xc4321e, 0.45, 0.25, 0x661208, 0.25);

    // 1. Armored Halftrack Hull + Sloped Glacis Hood + Cab + Reactive Armor Brick Panels + Rear Gun Deck
    const hoodG = new THREE.BoxGeometry(2.3, 0.98, 2.25);
    hoodG.translate(0, 1.12, -2.35);
    const glacis = new THREE.BoxGeometry(2.26, 0.48, 1.25);
    glacis.rotateX(0.36);
    glacis.translate(0, 1.48, -2.85);
    const cabG = new THREE.BoxGeometry(2.75, 1.25, 1.75);
    cabG.translate(0, 1.68, -0.55);
    const cupola = new THREE.CylinderGeometry(0.54, 0.62, 0.34, 10);
    cupola.translate(-0.62, 2.45, -0.55);
    const bedG = new THREE.BoxGeometry(2.45, 1.05, 3.05);
    bedG.translate(0, 1.1, 1.65);
    const fenderL = new THREE.BoxGeometry(0.55, 0.28, 1.85);
    fenderL.translate(-1.55, 1.38, -2.15);
    const fenderR = new THREE.BoxGeometry(0.55, 0.28, 1.85);
    fenderR.translate(1.55, 1.38, -2.15);
    const eraParts: THREE.BufferGeometry[] = [hoodG, glacis, cabG, cupola, bedG, fenderL, fenderR];
    // Reactive armor brick panels along rear flanks
    for (const sx of [-1.28, 1.28]) {
      for (const ez of [0.65, 1.45, 2.25]) {
        const brick = new THREE.BoxGeometry(0.18, 0.46, 0.62);
        brick.translate(sx, 1.48, ez);
        eraParts.push(brick);
      }
    }
    const hullMesh = new THREE.Mesh(mergeParts(eraParts), bodyMat);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    root.add(hullMesh);

    // Bold Crimson Boss War-Stripes along hood & cab roof
    const stHood = new THREE.BoxGeometry(0.68, 0.08, 2.28);
    stHood.translate(0, 1.63, -2.35);
    const stCab = new THREE.BoxGeometry(2.78, 0.12, 0.42);
    stCab.translate(0, 2.32, -0.55);
    root.add(new THREE.Mesh(mergeParts([stHood, stCab]), warStripeMat));

    // 2. Prominent Outboard Halftrack Treads + Cleats + Oversized Front Tires + Bullbar + Exhaust Stacks!
    const darkGeos: THREE.BufferGeometry[] = [];
    const bullbar = new THREE.BoxGeometry(3.25, 0.65, 0.36);
    bullbar.translate(0, 0.92, -3.65);
    darkGeos.push(bullbar);
    const grille = new THREE.BoxGeometry(1.75, 0.68, 0.18);
    grille.translate(0, 1.15, -3.5);
    darkGeos.push(grille);
    // Oversized Front Tires
    for (const wx of [-1.62, 1.62]) {
      const tire = new THREE.CylinderGeometry(0.82, 0.82, 0.64, 14);
      tire.rotateZ(Math.PI / 2);
      tire.translate(wx, 0.82, -2.15);
      darkGeos.push(tire);
    }
    // Wide Outboard Rear Halftrack Treads (visible from overhead 3/4 view!) with raised horizontal tread cleats!
    for (const tx of [-1.68, 1.68]) {
      const track = new THREE.BoxGeometry(0.92, 1.02, 3.35);
      track.translate(tx, 0.54, 1.62);
      darkGeos.push(track);
      for (let cz = 0.18; cz <= 3.1; cz += 0.42) {
        const cleat = new THREE.BoxGeometry(0.98, 0.12, 0.16);
        cleat.translate(tx, 1.08, cz);
        darkGeos.push(cleat);
      }
    }
    for (const ex of [-1.28, 1.28]) {
      const pipe = new THREE.CylinderGeometry(0.13, 0.15, 1.75, 6);
      pipe.translate(ex, 2.08, 0.28);
      darkGeos.push(pipe);
    }
    const ant = new THREE.CylinderGeometry(0.03, 0.04, 2.6, 5);
    ant.translate(-1.35, 3.0, 2.85);
    darkGeos.push(ant);
    const darkMesh = new THREE.Mesh(mergeParts(darkGeos), darkMat);
    darkMesh.castShadow = true;
    root.add(darkMesh);

    // 3. Exposed Metallic Hubcaps + Drive Sprockets + Road-Wheel Rollers
    const rimGeos: THREE.BufferGeometry[] = [];
    for (const wx of [-1.66, 1.66]) {
      const hub = new THREE.CylinderGeometry(0.42, 0.42, 0.72, 10);
      hub.rotateZ(Math.PI / 2);
      hub.translate(wx, 0.82, -2.15);
      rimGeos.push(hub);
      for (const rz of [0.25, 1.15, 2.05, 2.95]) {
        const roller = new THREE.CylinderGeometry(0.36, 0.36, 1.02, 8);
        roller.rotateZ(Math.PI / 2);
        roller.translate(wx, 0.48, rz);
        rimGeos.push(roller);
      }
    }
    root.add(new THREE.Mesh(mergeParts(rimGeos), metalRimMat));

    // 4. Slotted Armored Cab Windshield
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.5, 0.2), glassMat);
    ws.rotation.x = 0.2;
    ws.position.set(0, 1.92, -1.42);
    root.add(ws);

    // 5. Glowing Dual Headlights + Rear Reactor Exhaust Vents
    const hlL = new THREE.BoxGeometry(0.46, 0.26, 0.16);
    hlL.translate(-0.98, 1.2, -3.56);
    const hlR = new THREE.BoxGeometry(0.46, 0.26, 0.16);
    hlR.translate(0.98, 1.2, -3.56);
    const vent = new THREE.BoxGeometry(1.65, 0.32, 0.24);
    vent.translate(0, 1.32, 3.22);
    root.add(new THREE.Mesh(mergeParts([hlL, hlR, vent]), accentMat));

    // 6. Rotating Rear Combat Turret + Twin Heavy Autocannons + 4-Tube Side Rocket Pod
    turret = new THREE.Group();
    turret.position.set(0, 1.98, 1.48);
    root.add(turret);
    upperBody.position.set(0, 0, 0);
    turret.add(upperBody);

    const tRing = new THREE.CylinderGeometry(1.2, 1.32, 0.36, 14);
    tRing.translate(0, -0.18, 0);
    const tHousing = new THREE.BoxGeometry(2.05, 0.92, 2.25);
    tHousing.translate(0, 0.36, 0.14);
    const tMesh = new THREE.Mesh(mergeParts([tRing, tHousing]), bodyMat);
    tMesh.castShadow = true;
    upperBody.add(tMesh);

    const tStripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.1, 0.48), warStripeMat);
    tStripe.position.set(0, 0.84, 0.14);
    upperBody.add(tStripe);

    const gunGeos: THREE.BufferGeometry[] = [];
    for (const bx of [-0.4, 0.4]) {
      const barrel = new THREE.CylinderGeometry(0.12, 0.16, 3.15, 8);
      barrel.rotateX(Math.PI / 2);
      barrel.translate(bx, 0.38, -2.1);
      gunGeos.push(barrel);
      const brake = new THREE.BoxGeometry(0.28, 0.26, 0.38);
      brake.translate(bx, 0.38, -3.65);
      gunGeos.push(brake);
    }
    const pod = new THREE.BoxGeometry(0.62, 0.68, 1.25);
    pod.translate(1.36, 0.48, 0.16);
    gunGeos.push(pod);
    const gMesh = new THREE.Mesh(mergeParts(gunGeos), darkMat);
    gMesh.castShadow = true;
    upperBody.add(gMesh);

    const podGlow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.14), accentMat);
    podGlow.position.set(1.36, 0.48, -0.48);
    upperBody.add(podGlow);

    upperBody.add(weaponGroup);
    muzzlePoint.position.set(0, 0.38, -3.8);
    muzzleFlash.position.copy(muzzlePoint.position);
    muzzleFlash.scale.setScalar(2.3);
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
    // Bipedal Tactical Infantry (grunt, breacher, heavy, sniper, mortar)
    // Properly proportioned articulated armor + merged draw calls (cuts 10 -> 4 draw calls per enemy!)
    const s = type === 'heavy' ? 1.35 : type === 'mortar' ? 1.12 : 1.0;

    leftLeg.position.set(-0.2 * s, 0.33 * s, 0);
    leftLeg.scale.setScalar(s);
    leftLeg.castShadow = false;
    rightLeg.position.set(0.2 * s, 0.33 * s, 0);
    rightLeg.scale.setScalar(s);
    rightLeg.castShadow = false;
    root.add(leftLeg, rightLeg);

    upperBody.position.set(0, 0.66 * s, 0);
    root.add(upperBody);

    // 1. Merged Armor Core (Plate Carrier + Front Pouches + Angled Shoulder Pauldrons + Rear Pack) -> 1 draw call!
    const bodyGeos: THREE.BufferGeometry[] = [];
    const torsoG = new THREE.BoxGeometry(0.74 * s, 0.72 * s, 0.46 * s);
    torsoG.translate(0, 0.36 * s, 0);
    bodyGeos.push(torsoG);
    const rigPlate = new THREE.BoxGeometry(0.58 * s, 0.46 * s, 0.14 * s);
    rigPlate.translate(0, 0.4 * s, -0.24 * s);
    bodyGeos.push(rigPlate);
    const padL = new THREE.BoxGeometry(0.28 * s, 0.24 * s, 0.4 * s);
    padL.rotateZ(0.22);
    padL.translate(-0.46 * s, 0.58 * s, 0);
    const padR = new THREE.BoxGeometry(0.28 * s, 0.24 * s, 0.4 * s);
    padR.rotateZ(-0.22);
    padR.translate(0.46 * s, 0.58 * s, 0);
    bodyGeos.push(padL, padR);
    const pack = new THREE.BoxGeometry(0.5 * s, 0.52 * s, 0.24 * s);
    pack.translate(0, 0.4 * s, 0.31 * s);
    bodyGeos.push(pack);

    const bodyMesh = new THREE.Mesh(mergeParts(bodyGeos), bodyMat);
    bodyMesh.castShadow = true;
    upperBody.add(bodyMesh);

    // 2. Merged Dark Tactical Gear (Beveled Helmet + Brim + Armored Sleeves + Weapon + Class Hardware) -> 1 draw call!
    const darkGeos: THREE.BufferGeometry[] = [];
    const helmetG = new THREE.SphereGeometry(0.3 * s, 10, 8);
    helmetG.scale(1, 0.9, 1.08);
    helmetG.translate(0, 0.92 * s, 0);
    const brimG = new THREE.CylinderGeometry(0.31 * s, 0.33 * s, 0.07 * s, 10);
    brimG.translate(0, 0.85 * s, -0.04 * s);
    darkGeos.push(helmetG, brimG);

    // Proper dark armored tactical arms gripping the rifle (NEVER thin salmon stick arms!)
    const armRG = new THREE.BoxGeometry(0.19 * s, 0.19 * s, 0.52 * s);
    armRG.translate(0.38 * s, 0.42 * s, -0.26 * s);
    const armLG = new THREE.BoxGeometry(0.19 * s, 0.19 * s, 0.56 * s);
    armLG.rotateY(-0.48);
    armLG.translate(-0.2 * s, 0.4 * s, -0.35 * s);
    darkGeos.push(armRG, armLG);

    const gunLen = type === 'sniper' ? 1.55 : type === 'heavy' ? 1.18 : 0.96;
    const gunG = new THREE.BoxGeometry(0.14 * s, 0.19 * s, gunLen);
    gunG.translate(0.34 * s, 0.4 * s, -0.35 * s - gunLen * 0.35);
    const magG = new THREE.BoxGeometry(0.09 * s, 0.24 * s, 0.14 * s);
    magG.translate(0.34 * s, 0.26 * s, -0.45 * s);
    darkGeos.push(gunG, magG);

    // 3. Merged Glowing Class Accent (Visor + Archetype Silhouette Highlights) -> 1 draw call!
    const accGeos: THREE.BufferGeometry[] = [];
    const visorG = new THREE.BoxGeometry(0.38 * s, 0.11 * s, 0.15 * s);
    visorG.translate(0, 0.91 * s, -0.23 * s);
    accGeos.push(visorG);

    if (type === 'heavy') {
      // Massive ballistic riot shield with glowing amber visor slit
      const shG = new THREE.BoxGeometry(1.22, 1.62, 0.18);
      shG.translate(-0.34, 0.46, -0.68);
      darkGeos.push(shG);
      const stG = new THREE.BoxGeometry(1.24, 0.22, 0.2);
      stG.translate(-0.34, 0.84, -0.68);
      accGeos.push(stG);
    } else if (type === 'mortar') {
      const tubeG = new THREE.CylinderGeometry(0.16, 0.19, 1.48, 8);
      tubeG.rotateX(0.52);
      tubeG.translate(0.32, 0.78, 0.22);
      darkGeos.push(tubeG);
    } else if (type === 'sniper') {
      const capeG = new THREE.BoxGeometry(0.76, 0.72, 0.14);
      capeG.rotateX(0.28);
      capeG.translate(0, 0.36, 0.34);
      darkGeos.push(capeG);
      const scopeG = new THREE.CylinderGeometry(0.06, 0.06, 0.52, 6);
      scopeG.rotateX(Math.PI / 2);
      scopeG.translate(0.34, 0.56, -0.58);
      accGeos.push(scopeG);
    } else if (type === 'breacher') {
      const pL = new THREE.BoxGeometry(0.32, 0.12, 0.42);
      pL.translate(-0.48, 0.66, 0);
      const pR = new THREE.BoxGeometry(0.32, 0.12, 0.42);
      pR.translate(0.48, 0.66, 0);
      accGeos.push(pL, pR);
    }

    const darkGearMesh = new THREE.Mesh(mergeParts(darkGeos), darkMat);
    darkGearMesh.castShadow = true;
    upperBody.add(darkGearMesh);

    const accMesh = new THREE.Mesh(mergeParts(accGeos), accentMat);
    accMesh.castShadow = false;
    upperBody.add(accMesh);

    weaponGroup.position.set(0.34 * s, 0.4 * s, -0.35 * s);
    upperBody.add(weaponGroup);

    muzzlePoint.position.set(0, 0.04, -gunLen * 0.85);
    muzzleFlash.position.copy(muzzlePoint.position);
    weaponGroup.add(muzzlePoint, muzzleFlash);
  }

  // Overhead diegetic HP bar (shown dynamically when enemy takes damage) + subtle crimson ground threat ring
  const isBoss = type.startsWith('boss_');
  const ringR = isBoss ? 2.55 : type === 'tank' ? 1.85 : type === 'heavy' ? 1.05 : 0.72;
  const threatRing = new THREE.Mesh(
    new THREE.RingGeometry(ringR - 0.12, ringR, 20),
    getSharedMat(`enemy_ring_${isBoss ? 'boss' : accentHex}`, () =>
      new THREE.MeshBasicMaterial({
        color: isBoss ? 0xff2a3c : accentHex,
        transparent: true,
        opacity: isBoss ? 0.78 : 0.46,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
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
    getSharedMat('enemy_hp_bg', () =>
      new THREE.MeshBasicMaterial({ color: 0x0b0e12, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    )
  );
  const hpFillGeo = new THREE.PlaneGeometry(barW, 0.12);
  hpFillGeo.translate(barW / 2, 0, 0);
  const hpBarFill = new THREE.Mesh(
    hpFillGeo,
    getSharedMat(`enemy_hp_fill_${isBoss ? 'boss' : 'std'}`, () =>
      new THREE.MeshBasicMaterial({
        color: isBoss ? 0xff3b30 : 0xff5a36,
        side: THREE.DoubleSide,
      })
    )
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
  const steel = makeMat(0x4c5d70, 0.38, 0.72);
  const darkGun = makeMat(0x222830, 0.35, 0.78);
  const amber = makeMat(0xf5a623, 0.4, 0.35, 0x804800, 0.3);
  const cyan = makeMat(0x36e6ff, 0.15, 0.3, 0x22ccff, 1.8);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.04, 24),
    new THREE.MeshBasicMaterial({ color: 0x38e2ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  // Armored 3-leg tripod stabilizer base + swivel pedestal (1 merged mesh!)
  const pedGeos: THREE.BufferGeometry[] = [];
  const hub = new THREE.CylinderGeometry(0.42, 0.52, 0.68, 10);
  hub.translate(0, 0.48, 0);
  pedGeos.push(hub);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const leg = new THREE.BoxGeometry(0.2, 0.16, 0.92);
    leg.rotateX(0.32);
    leg.rotateY(ang);
    leg.translate(Math.sin(ang) * 0.58, 0.22, Math.cos(ang) * 0.58);
    pedGeos.push(leg);
    const pad = new THREE.CylinderGeometry(0.2, 0.22, 0.1, 8);
    pad.translate(Math.sin(ang) * 0.9, 0.06, Math.cos(ang) * 0.9);
    pedGeos.push(pad);
  }
  const baseMesh = new THREE.Mesh(mergeParts(pedGeos), steel);
  baseMesh.castShadow = true;
  root.add(baseMesh);

  const head = new THREE.Group();
  head.position.y = 1.08;
  root.add(head);

  const podG = new THREE.BoxGeometry(0.76, 0.48, 0.92);
  const browG = new THREE.BoxGeometry(0.82, 0.14, 0.62);
  browG.translate(0, 0.26, -0.1);
  const pod = new THREE.Mesh(mergeParts([podG, browG]), steel);
  pod.castShadow = true;
  head.add(pod);

  const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.46), amber);
  ammoBox.position.set(0.5, -0.02, 0.05);
  head.add(ammoBox);

  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.18), cyan);
  sensor.position.set(0, 0.36, -0.34);
  head.add(sensor);

  const barGeos: THREE.BufferGeometry[] = [];
  for (const bx of [-0.22, 0.22]) {
    const barrel = new THREE.CylinderGeometry(0.065, 0.075, 1.12, 6);
    barrel.rotateX(Math.PI / 2);
    barrel.translate(bx, 0, -0.82);
    barGeos.push(barrel);
    const collar = new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6);
    collar.rotateX(Math.PI / 2);
    collar.translate(bx, 0, -1.22);
    barGeos.push(collar);
  }
  head.add(new THREE.Mesh(mergeParts(barGeos), darkGun));

  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.72, 6),
    new THREE.MeshBasicMaterial({
      color: 0x70f4ff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.position.set(0, 0, -1.55);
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

  // Dramatic ground silhouette shadow streaking across the battlefield below the A-10!
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x05080c,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shWing = new THREE.PlaneGeometry(7.6, 1.55);
  shWing.rotateX(-Math.PI / 2);
  shWing.translate(0, -12.35, -0.2);
  const shBody = new THREE.PlaneGeometry(1.1, 5.4);
  shBody.rotateX(-Math.PI / 2);
  shBody.translate(0, -12.35, 0);
  const shTail = new THREE.PlaneGeometry(2.8, 0.9);
  shTail.rotateX(-Math.PI / 2);
  shTail.translate(0, -12.35, 2.2);
  const groundShadow = new THREE.Mesh(mergeParts([shWing, shBody, shTail]), shadowMat);

  g.add(fuselage, wings, tail, finL, finR, engL, engR, flameL, flameR, groundShadow);
  return g;
}
