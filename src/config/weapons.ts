export type WeaponId =
  | 'carbine'
  | 'shotgun'
  | 'saw'
  | 'dmr'
  | 'grenadier'
  | 'flamer';

export type ProjectileKind = 'bullet' | 'pellet' | 'rail' | 'grenade40' | 'flame';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  role: string;
  description: string;
  unlockCost: number; // 0 = unlocked from start
  upgradeCosts: [number, number, number];
  damage: number;
  pellets: number;
  fireRate: number; // rounds per second
  magSize: number;
  reloadTime: number; // seconds
  activeReloadWindow: [number, number]; // normalized [0..1]
  spreadRad: number;
  projectileSpeed: number;
  range: number;
  pierce: number;
  knockback: number;
  armorPen: number; // 0..1 bypass against armored/shielded foes
  splashRadius: number;
  burnDps: number;
  cameraKick: number;
  muzzleColor: number;
  tracerColor: number;
  projectileKind: ProjectileKind;
  casingRate: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  carbine: {
    id: 'carbine',
    name: 'M41A RECON CARBINE',
    shortName: 'M41A',
    role: 'ASSAULT RIFLE',
    description: 'Balanced 5.56mm tactical rifle with laser sight, tight grouping, and crisp active reload.',
    unlockCost: 0,
    upgradeCosts: [300, 750, 1500],
    damage: 24,
    pellets: 1,
    fireRate: 9.2,
    magSize: 32,
    reloadTime: 1.45,
    activeReloadWindow: [0.46, 0.64],
    spreadRad: 0.042,
    projectileSpeed: 68,
    range: 46,
    pierce: 0,
    knockback: 2.2,
    armorPen: 0.25,
    splashRadius: 0,
    burnDps: 0,
    cameraKick: 0.12,
    muzzleColor: 0xffd27d,
    tracerColor: 0xffe49c,
    projectileKind: 'bullet',
    casingRate: 1,
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 BREACHER',
    shortName: 'M870',
    role: 'COMBAT SHOTGUN',
    description: '12-gauge flechette devastation. Shreds rushers and destructible cover at close quarters.',
    unlockCost: 0,
    upgradeCosts: [350, 850, 1650],
    damage: 16,
    pellets: 8,
    fireRate: 1.65,
    magSize: 8,
    reloadTime: 1.85,
    activeReloadWindow: [0.5, 0.68],
    spreadRad: 0.22,
    projectileSpeed: 54,
    range: 24,
    pierce: 0,
    knockback: 8.5,
    armorPen: 0.35,
    splashRadius: 0,
    burnDps: 0,
    cameraKick: 0.42,
    muzzleColor: 0xff9e44,
    tracerColor: 0xffbe6b,
    projectileKind: 'pellet',
    casingRate: 1,
  },
  saw: {
    id: 'saw',
    name: 'MK48 VANGUARD SAW',
    shortName: 'MK48',
    role: 'HEAVY LMG',
    description: 'Belt-fed 7.62mm squad automatic weapon. Relentless suppression and massive drum capacity.',
    unlockCost: 450,
    upgradeCosts: [450, 1000, 1900],
    damage: 21,
    pellets: 1,
    fireRate: 13.5,
    magSize: 90,
    reloadTime: 2.55,
    activeReloadWindow: [0.54, 0.7],
    spreadRad: 0.085,
    projectileSpeed: 66,
    range: 44,
    pierce: 0,
    knockback: 2.6,
    armorPen: 0.4,
    splashRadius: 0,
    burnDps: 0,
    cameraKick: 0.16,
    muzzleColor: 0xffc65c,
    tracerColor: 0xff9436,
    projectileKind: 'bullet',
    casingRate: 1,
  },
  dmr: {
    id: 'dmr',
    name: 'M110 RAIL DMR',
    shortName: 'M110',
    role: 'ANTI-MATERIEL RIFLE',
    description: 'Hyper-velocity sabots that pierce entire enemy columns and crack heavy juggernaut armor.',
    unlockCost: 650,
    upgradeCosts: [500, 1150, 2100],
    damage: 96,
    pellets: 1,
    fireRate: 2.35,
    magSize: 10,
    reloadTime: 1.75,
    activeReloadWindow: [0.42, 0.58],
    spreadRad: 0.008,
    projectileSpeed: 108,
    range: 64,
    pierce: 3,
    knockback: 7.5,
    armorPen: 0.9,
    splashRadius: 0,
    burnDps: 0,
    cameraKick: 0.46,
    muzzleColor: 0x7ce8ff,
    tracerColor: 0x52e0ff,
    projectileKind: 'rail',
    casingRate: 1,
  },
  grenadier: {
    id: 'grenadier',
    name: 'M320 GRENADIER',
    shortName: 'M320',
    role: '40MM LAUNCHER',
    description: 'High-explosive 40mm rotary launcher. Blasts entrenched squads, shields, and armored hulls.',
    unlockCost: 900,
    upgradeCosts: [600, 1300, 2400],
    damage: 118,
    pellets: 1,
    fireRate: 1.35,
    magSize: 6,
    reloadTime: 2.25,
    activeReloadWindow: [0.48, 0.65],
    spreadRad: 0.03,
    projectileSpeed: 34,
    range: 36,
    pierce: 0,
    knockback: 14,
    armorPen: 1.0,
    splashRadius: 4.8,
    burnDps: 0,
    cameraKick: 0.55,
    muzzleColor: 0xff7722,
    tracerColor: 0xff5511,
    projectileKind: 'grenade40',
    casingRate: 0,
  },
  flamer: {
    id: 'flamer',
    name: 'M2A1 THERMITE',
    shortName: 'M2A1',
    role: 'INCENDIARY FLAMER',
    description: 'Pressurized napalm-thermite stream. Sweeps swarms, melts shields, and ignites fuel depots.',
    unlockCost: 800,
    upgradeCosts: [550, 1200, 2200],
    damage: 13,
    pellets: 2,
    fireRate: 18,
    magSize: 100,
    reloadTime: 2.1,
    activeReloadWindow: [0.45, 0.64],
    spreadRad: 0.16,
    projectileSpeed: 24,
    range: 17,
    pierce: 2,
    knockback: 0.6,
    armorPen: 0.85,
    splashRadius: 1.7,
    burnDps: 24,
    cameraKick: 0.06,
    muzzleColor: 0xff621a,
    tracerColor: 0xff8022,
    projectileKind: 'flame',
    casingRate: 0,
  },
};

export const WEAPON_ORDER: WeaponId[] = [
  'carbine',
  'shotgun',
  'saw',
  'dmr',
  'grenadier',
  'flamer',
];

export function getUpgradedWeaponStats(id: WeaponId, level: number): WeaponDef {
  const base = WEAPONS[id];
  const lvl = Math.max(0, Math.min(3, level));
  if (lvl === 0) return base;
  return {
    ...base,
    damage: Math.round(base.damage * (1 + lvl * 0.16)),
    magSize: Math.round(base.magSize * (1 + lvl * 0.15)),
    reloadTime: Number((base.reloadTime * (1 - lvl * 0.08)).toFixed(2)),
    fireRate: Number((base.fireRate * (1 + lvl * 0.06)).toFixed(2)),
    splashRadius: base.splashRadius > 0 ? base.splashRadius * (1 + lvl * 0.08) : 0,
  };
}
