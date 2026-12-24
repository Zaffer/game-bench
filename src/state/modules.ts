import type { ComputedShipStats, DamageElement, GridModuleDef, PlacedModule, WeaponKind } from '../types';

export const MODULE_CATALOG: Record<string, GridModuleDef> = {
  // === REACTORS ===
  reactor_scrap: {
    id: 'reactor_scrap',
    name: 'Salvaged Diesel-Fusion Cell',
    shortName: 'Scrap Core',
    category: 'reactor',
    tier: 1,
    color: '#e8a238',
    icon: '⚡',
    description: 'Coughs amber sparks, leaks coolant, keeps the lights barely on.',
    synergyText: 'Adjacent Conduits +6W power; adjacent Weapons +14% DMG & +10% RoF.',
    powerDelta: 18,
    mass: 14,
    hullBonus: 15,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 10,
    coolingRate: 2,
    capacitorBonus: 20,
    damageMult: 0,
    fireRateMult: 0,
    unlockCost: 90,
    maxCopies: 2,
  },
  reactor_flux: {
    id: 'reactor_flux',
    name: 'Concord Flux Dynamo',
    shortName: 'Flux Core',
    category: 'reactor',
    tier: 2,
    color: '#3be8ff',
    icon: '⚛',
    description: 'Stolen toll-relay generator. Clean, vicious energy delivery.',
    synergyText: 'Adjacent Conduits +6W; adjacent Weapons +14% DMG; adjacent Thrusters +10 Thrust.',
    powerDelta: 34,
    mass: 16,
    hullBonus: 25,
    shieldBonus: 20,
    shieldRegen: 2,
    thrustBonus: 0,
    heatCapacity: 16,
    coolingRate: 4,
    capacitorBonus: 40,
    damageMult: 0.05,
    fireRateMult: 0.05,
    unlockCost: 180,
    maxCopies: 2,
  },
  reactor_starcore: {
    id: 'reactor_starcore',
    name: 'Vesper Star-Core Manifold',
    shortName: 'Star Core',
    category: 'reactor',
    tier: 4,
    color: '#ff9e3d',
    icon: '☀',
    description: 'Miniaturized stellar siphon recovered from Hearth-09. Unique god-tier core.',
    synergyText: 'Supercharges EVERY adjacent module: +24% weapon DMG, +18 cooling, +35 shields, or +10W.',
    powerDelta: 56,
    mass: 18,
    hullBonus: 55,
    shieldBonus: 45,
    shieldRegen: 5,
    thrustBonus: 6,
    heatCapacity: 28,
    coolingRate: 8,
    capacitorBonus: 70,
    damageMult: 0.16,
    fireRateMult: 0.12,
    unlockCost: 480,
    maxCopies: 1,
  },

  // === PRIMARY WEAPONS ===
  wpn_rust_cannon: {
    id: 'wpn_rust_cannon',
    name: 'Rusted Rivet-Autocannon',
    shortName: 'Rust Gun',
    category: 'weapon_primary',
    tier: 1,
    color: '#c98a5b',
    icon: '▪',
    description: 'Sputtering single-barrel kinetic salvager. Pathetic, reliable, loud.',
    synergyText: 'Detonates ARC-primed targets for Kinetic Shatter.',
    powerDelta: -5,
    mass: 8,
    hullBonus: 0,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 0,
    damageMult: 0,
    fireRateMult: 0,
    weaponKind: 'rust_autocannon',
    element: 'kinetic',
    unlockCost: 60,
    maxCopies: 2,
  },
  wpn_rotary_gatling: {
    id: 'wpn_rotary_gatling',
    name: 'Vulcan Twin-Rotary',
    shortName: 'Rotary',
    category: 'weapon_primary',
    tier: 2,
    color: '#ffd166',
    icon: '✦',
    description: 'High-RPM twin kinetic shredder. Chews armor & shatters Arc-primed foes.',
    synergyText: 'Adjacent Radiators cut per-shot heat buildup by 25% & boost RoF +12%.',
    powerDelta: -10,
    mass: 12,
    hullBonus: 0,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 0,
    damageMult: 0.18,
    fireRateMult: 0.2,
    weaponKind: 'rotary_gatling',
    element: 'kinetic',
    unlockCost: 140,
    maxCopies: 2,
  },
  wpn_plasma_repeater: {
    id: 'wpn_plasma_repeater',
    name: 'Helios Plasma Repeater',
    shortName: 'Plasma',
    category: 'weapon_primary',
    tier: 2,
    color: '#ff5a1f',
    icon: '◆',
    description: 'Twin superheated bolts that prime targets with THERMAL melt.',
    synergyText: 'Primes enemies with THERMAL. Pair with Grav/Parry to detonate Implosion Nova!',
    powerDelta: -11,
    mass: 10,
    hullBonus: 0,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 4,
    coolingRate: 0,
    capacitorBonus: 0,
    damageMult: 0.24,
    fireRateMult: 0.1,
    weaponKind: 'plasma_repeater',
    element: 'thermal',
    unlockCost: 190,
    maxCopies: 2,
  },
  wpn_arc_flak: {
    id: 'wpn_arc_flak',
    name: 'Storm-Coil Arc Flak',
    shortName: 'Arc Flak',
    category: 'weapon_primary',
    tier: 3,
    color: '#9b6bff',
    icon: '⚡',
    description: 'Wide burst of ionized bolts that shred Phalanx shields and prime ARC.',
    synergyText: 'Adjacent Conduits add +12% DMG & +3 Cap Regen.',
    powerDelta: -14,
    mass: 11,
    hullBonus: 0,
    shieldBonus: 10,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 12,
    damageMult: 0.3,
    fireRateMult: 0.08,
    weaponKind: 'arc_flak',
    element: 'arc',
    unlockCost: 260,
    maxCopies: 2,
  },
  wpn_rail_lance: {
    id: 'wpn_rail_lance',
    name: 'Valkyrie Hyper-Rail',
    shortName: 'Railgun',
    category: 'weapon_primary',
    tier: 3,
    color: '#3be8ff',
    icon: '☄',
    description: 'Instant hitscan ionizing rail beam. Pierces entire lines & rewards flank precision.',
    synergyText: 'Pierces all enemies; chains 100% crit across Singularity-linked targets!',
    powerDelta: -16,
    mass: 14,
    hullBonus: 0,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 8,
    coolingRate: 0,
    capacitorBonus: 10,
    damageMult: 0.45,
    fireRateMult: -0.05,
    weaponKind: 'rail_lance',
    element: 'kinetic',
    unlockCost: 340,
    maxCopies: 1,
  },
  wpn_solaris_beam: {
    id: 'wpn_solaris_beam',
    name: 'SOLARIS ORBITAL LANCE',
    shortName: 'Solaris',
    category: 'weapon_primary',
    tier: 4,
    color: '#fff0a8',
    icon: '★',
    description: 'Continuous tri-vector solar laser forged exclusively in the Alloy Foundry.',
    synergyText: 'Sustained burning beam + ARC twin rails. Unique Foundry masterpiece.',
    powerDelta: -22,
    mass: 15,
    hullBonus: 10,
    shieldBonus: 15,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 12,
    coolingRate: 0,
    capacitorBonus: 20,
    damageMult: 0.72,
    fireRateMult: 0.22,
    weaponKind: 'solaris_beam',
    element: 'thermal',
    foundryOnly: true,
    maxCopies: 1,
    foundryRecipeId: 'craft_solaris_beam',
  },

  // === SECONDARY / TACTICAL WEAPONS ===
  sec_emp_torpedo: {
    id: 'sec_emp_torpedo',
    name: 'Ion Surge Torpedo',
    shortName: 'EMP Pod',
    category: 'weapon_secondary',
    tier: 1,
    color: '#7c5cff',
    icon: '◎',
    description: 'Fires an EMP warhead that strips shields and primes enemies with ARC.',
    synergyText: 'Sets up instant Kinetic Shatter combos on heavy Phalanxes.',
    powerDelta: -6,
    mass: 7,
    hullBonus: 0,
    shieldBonus: 8,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 10,
    damageMult: 0.05,
    fireRateMult: 0,
    weaponKind: 'emp_torpedo',
    element: 'arc',
    unlockCost: 90,
    maxCopies: 1,
  },
  sec_tether_harpoon: {
    id: 'sec_tether_harpoon',
    name: 'Graviton Tether Harpoon',
    shortName: 'Harpoon',
    category: 'weapon_secondary',
    tier: 2,
    color: '#34f5a4',
    icon: '⚓',
    description: 'Fires a magnetic tether that yanks enemies into clusters, strips shields & primes ARC.',
    synergyText: 'Links targets together for instant Railgun chain-crits & Kinetic Shatters!',
    powerDelta: -9,
    mass: 8,
    hullBonus: 8,
    shieldBonus: 10,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 16,
    damageMult: 0.1,
    fireRateMult: 0,
    weaponKind: 'tether_harpoon',
    element: 'grav',
    unlockCost: 210,
    maxCopies: 1,
  },
  sec_singularity: {
    id: 'sec_singularity',
    name: 'Singularity Well Mortar',
    shortName: 'Grav Well',
    category: 'weapon_secondary',
    tier: 3,
    color: '#c95bff',
    icon: '◉',
    description: 'Launches a micro-black-hole that pulls foes together and detonates THERMAL!',
    synergyText: 'High-IQ combo engine: pulls squads in, links them, detonates Thermal Nova!',
    powerDelta: -12,
    mass: 10,
    hullBonus: 0,
    shieldBonus: 12,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 22,
    damageMult: 0.14,
    fireRateMult: 0,
    weaponKind: 'singularity_mortar',
    element: 'grav',
    unlockCost: 290,
    maxCopies: 1,
  },
  sec_prism_nova: {
    id: 'sec_prism_nova',
    name: 'Aegis Prism Barrage',
    shortName: 'Prism Nova',
    category: 'weapon_secondary',
    tier: 4,
    color: '#53ffd9',
    icon: '✴',
    description: 'Homing resonant star-shards crafted exclusively in the Alloy Foundry.',
    synergyText: 'Detonates both ARC & THERMAL primes simultaneously for Supernova Chains!',
    powerDelta: -16,
    mass: 9,
    hullBonus: 0,
    shieldBonus: 20,
    shieldRegen: 2,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 30,
    damageMult: 0.25,
    fireRateMult: 0.08,
    weaponKind: 'prism_nova',
    element: 'grav',
    foundryOnly: true,
    maxCopies: 1,
    foundryRecipeId: 'craft_prism_nova',
  },

  // === THRUSTERS ===
  thruster_tug: {
    id: 'thruster_tug',
    name: 'Clunker Vector Jets',
    shortName: 'Tug Jets',
    category: 'thruster',
    tier: 1,
    color: '#ff914d',
    icon: '➤',
    description: 'Barely stops you from kissing asteroids. Rattles your molars.',
    synergyText: 'Adjacent Reactors/Conduits add +10 Thrust & +2 Cap Regen.',
    powerDelta: -4,
    mass: 6,
    hullBonus: 0,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 24,
    heatCapacity: 0,
    coolingRate: 2,
    capacitorBonus: 0,
    damageMult: 0,
    fireRateMult: 0,
    unlockCost: 75,
    maxCopies: 2,
  },
  thruster_vector: {
    id: 'thruster_vector',
    name: 'Valkyrie Micro-Vector Array',
    shortName: 'Vector+',
    category: 'thruster',
    tier: 2,
    color: '#46d9ff',
    icon: '»',
    description: 'Razor-sharp lateral counter-thrust and longer boost invulnerability.',
    synergyText: 'Adjacent Reactors/Conduits add +10 Thrust & +2 Cap Regen.',
    powerDelta: -8,
    mass: 7,
    hullBonus: 5,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 42,
    heatCapacity: 0,
    coolingRate: 4,
    capacitorBonus: 10,
    damageMult: 0,
    fireRateMult: 0.05,
    unlockCost: 150,
    maxCopies: 2,
  },
  thruster_phase: {
    id: 'thruster_phase',
    name: 'Phase-Blink Slipstream',
    shortName: 'Phase Jet',
    category: 'thruster',
    tier: 4,
    color: '#88f7ff',
    icon: '✧',
    description: 'Folds local inertia for instantaneous snap-dodges and glowing afterimages.',
    synergyText: 'Grants apex maneuverability + mounts visible wing engine nacelles!',
    powerDelta: -12,
    mass: 6,
    hullBonus: 15,
    shieldBonus: 20,
    shieldRegen: 3,
    thrustBonus: 62,
    heatCapacity: 8,
    coolingRate: 6,
    capacitorBonus: 25,
    damageMult: 0.08,
    fireRateMult: 0.08,
    unlockCost: 440,
    maxCopies: 1,
  },

  // === SHIELDS ===
  shield_scrap: {
    id: 'shield_scrap',
    name: 'Flicker Deflector Coil',
    shortName: 'Deflector',
    category: 'shield',
    tier: 1,
    color: '#39b8ff',
    icon: '⛨',
    description: 'Thin magnetic skin. Absorbs a stray shot or two before whining.',
    synergyText: 'Adjacent Conduits add +4 Shield Regen; Armor adds +22 Hull & +16 Shield.',
    powerDelta: -5,
    mass: 6,
    hullBonus: 0,
    shieldBonus: 42,
    shieldRegen: 6,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 8,
    damageMult: 0,
    fireRateMult: 0,
    unlockCost: 85,
    maxCopies: 2,
  },
  shield_aegis: {
    id: 'shield_aegis',
    name: 'Aegis Resonance Matrix',
    shortName: 'Aegis',
    category: 'shield',
    tier: 3,
    color: '#2be4ff',
    icon: '❖',
    description: 'Hex-lattice barrier with rapid recharge and wide Parry-Reflect arc.',
    synergyText: 'Overclocks Parry-Reflect radius (+36%) & adjacent Star-Core adds +35 Shield!',
    powerDelta: -11,
    mass: 9,
    hullBonus: 15,
    shieldBonus: 105,
    shieldRegen: 15,
    thrustBonus: 0,
    heatCapacity: 0,
    coolingRate: 0,
    capacitorBonus: 22,
    damageMult: 0.05,
    fireRateMult: 0,
    unlockCost: 310,
    maxCopies: 2,
  },

  // === RADIATORS & COOLING ===
  rad_fins: {
    id: 'rad_fins',
    name: 'Copper Radiator Vanes',
    shortName: 'Radiator',
    category: 'radiator',
    tier: 1,
    color: '#57e3c7',
    icon: '❄',
    description: 'Extends glowing heat sinks to keep weapons firing in the Overclock Sweet Spot.',
    synergyText: 'Adjacent Weapons generate 22% LESS heat, cool +12/s faster & gain +12% RoF!',
    powerDelta: -2,
    mass: 5,
    hullBonus: 8,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 32,
    coolingRate: 14,
    capacitorBonus: 0,
    damageMult: 0,
    fireRateMult: 0.08,
    unlockCost: 95,
    maxCopies: 3,
  },
  rad_cryo: {
    id: 'rad_cryo',
    name: 'Sub-Zero Cryo Loop',
    shortName: 'Cryo Sink',
    category: 'radiator',
    tier: 3,
    color: '#6bf2ff',
    icon: '❆',
    description: 'Liquid-helium manifold. Turns Active Vent into a massive frost-shockwave.',
    synergyText: 'Adjacent Weapons generate 28% LESS heat & cool +16/s faster!',
    powerDelta: -6,
    mass: 7,
    hullBonus: 14,
    shieldBonus: 12,
    shieldRegen: 2,
    thrustBonus: 0,
    heatCapacity: 58,
    coolingRate: 28,
    capacitorBonus: 15,
    damageMult: 0.08,
    fireRateMult: 0.14,
    unlockCost: 290,
    maxCopies: 2,
  },

  // === CONDUITS / CAPACITORS ===
  conduit_flux: {
    id: 'conduit_flux',
    name: 'Superconducting Bus',
    shortName: 'Flux Bus',
    category: 'conduit',
    tier: 2,
    color: '#b47bff',
    icon: '╬',
    description: 'Routes reactor surge cleanly across adjacent cells.',
    synergyText: 'Adjacent Reactor +6W power; adjacent Weapons/Shields +12% DMG & +4 Shield Regen.',
    powerDelta: 4,
    mass: 4,
    hullBonus: 5,
    shieldBonus: 14,
    shieldRegen: 3,
    thrustBonus: 4,
    heatCapacity: 10,
    coolingRate: 5,
    capacitorBonus: 36,
    damageMult: 0.1,
    fireRateMult: 0.1,
    unlockCost: 165,
    maxCopies: 3,
  },

  // === ARMOR ===
  armor_plate: {
    id: 'armor_plate',
    name: 'Riveted Slag-Steel Bulkhead',
    shortName: 'Hull Plate',
    category: 'armor',
    tier: 1,
    color: '#9aa4b8',
    icon: '▤',
    description: 'Heavy salvage hull plating. Soaks punishment at the cost of mass.',
    synergyText: 'Adjacent Reactors & Shields gain +22 Hull & +16 Shield.',
    powerDelta: 0,
    mass: 12,
    hullBonus: 65,
    shieldBonus: 0,
    shieldRegen: 0,
    thrustBonus: 0,
    heatCapacity: 12,
    coolingRate: 0,
    capacitorBonus: 0,
    damageMult: 0,
    fireRateMult: 0,
    unlockCost: 110,
    maxCopies: 3,
  },
  armor_starglass: {
    id: 'armor_starglass',
    name: 'Tempered Star-Glass Carapace',
    shortName: 'Star-Glass',
    category: 'armor',
    tier: 3,
    color: '#ffbe6b',
    icon: '◇',
    description: 'Featherweight crystalline armor annealed exclusively in the Alloy Foundry.',
    synergyText: 'Massive hull at featherweight mass + reinforces adjacent Shields/Reactors!',
    powerDelta: -3,
    mass: 4,
    hullBonus: 125,
    shieldBonus: 38,
    shieldRegen: 4,
    thrustBonus: 8,
    heatCapacity: 20,
    coolingRate: 6,
    capacitorBonus: 15,
    damageMult: 0.12,
    fireRateMult: 0.06,
    foundryOnly: true,
    maxCopies: 2,
    foundryRecipeId: 'craft_starglass_armor',
  },

  // === AI / SPECIAL CORES ===
  ai_pippin_dock: {
    id: 'ai_pippin_dock',
    name: "Pippin's Turbo Cradle",
    shortName: 'Pippin+',
    category: 'ai_core',
    tier: 2,
    color: '#ffb84d',
    icon: '🐾',
    description: 'Upgrades Pippin with rapid hull-weld arcs, wider tractor scoop & primer zaps!',
    synergyText: 'Neural-syncs every adjacent module (+10% DMG/RoF, +5 cooling) & supercharges Pippin!',
    powerDelta: -4,
    mass: 4,
    hullBonus: 20,
    shieldBonus: 15,
    shieldRegen: 4,
    thrustBonus: 5,
    heatCapacity: 10,
    coolingRate: 4,
    capacitorBonus: 20,
    damageMult: 0.1,
    fireRateMult: 0.08,
    unlockCost: 175,
    maxCopies: 1,
  },
  ai_ghost_cloak: {
    id: 'ai_ghost_cloak',
    name: "Orin's Ghost-Overclock Chip",
    shortName: 'Ghost Chip',
    category: 'ai_core',
    tier: 4,
    color: '#34f5a4',
    icon: '◈',
    description: 'Unique Helix Breach Tier 3 reward. Overclocks Parry reflection radius, speed & weapon cycling.',
    synergyText: 'Parry-Overclock (+35% radius, faster CD) & boosts EVERY adjacent module (+16% DMG/RoF)!',
    powerDelta: -5,
    mass: 3,
    hullBonus: 15,
    shieldBonus: 25,
    shieldRegen: 5,
    thrustBonus: 14,
    heatCapacity: 18,
    coolingRate: 10,
    capacitorBonus: 35,
    damageMult: 0.24,
    fireRateMult: 0.2,
    unlockCost: 480,
    maxCopies: 1,
  },
};

export function getGridSizeForTier(tier: 1 | 2 | 3): number {
  return tier === 1 ? 4 : tier === 2 ? 5 : 6;
}

export function isCellActiveInChassis(gx: number, gy: number, gridSize: number): boolean {
  if (gridSize === 4) {
    if ((gx === 0 || gx === 3) && gy === 0) return false;
    return true;
  }
  if (gridSize === 5) {
    if ((gx === 0 || gx === 4) && gy === 0) return false;
    if ((gx === 0 || gx === 4) && gy === 4) return false;
    return true;
  }
  if ((gx === 0 || gx === 5) && (gy === 0 || gy === 5)) return false;
  return true;
}

export function getPlacedCount(placed: PlacedModule[], moduleId: string): number {
  let c = 0;
  for (const p of placed) if (p.moduleId === moduleId) c++;
  return c;
}

export function computeShipStats(
  chassisTier: 1 | 2 | 3,
  placed: PlacedModule[],
  pippinBuffActive = false,
  marenRapport = 1
): ComputedShipStats {
  const gridSize = getGridSizeForTier(chassisTier);
  const byCoord = new Map<string, { placed: PlacedModule; def: GridModuleDef }>();

  for (const p of placed) {
    const def = MODULE_CATALOG[p.moduleId];
    if (!def) continue;
    if (p.gx < 0 || p.gy < 0 || p.gx >= gridSize || p.gy >= gridSize) continue;
    if (!isCellActiveInChassis(p.gx, p.gy, gridSize)) continue;
    byCoord.set(`${p.gx},${p.gy}`, { placed: p, def });
  }

  let powerGenerated = chassisTier === 1 ? 6 : chassisTier === 2 ? 12 : 20;
  let powerConsumed = 0;
  let totalMass = chassisTier === 1 ? 30 : chassisTier === 2 ? 38 : 44;
  let maxHull = chassisTier === 1 ? 85 : chassisTier === 2 ? 160 : 270;
  let maxShield = chassisTier === 1 ? 20 : chassisTier === 2 ? 60 : 120;
  let shieldRegen = chassisTier === 1 ? 3 : chassisTier === 2 ? 7 : 13;
  let thrustTotal = chassisTier === 1 ? 18 : chassisTier === 2 ? 32 : 48;
  let maxHeat = 100;
  let coolingRate = 24;
  let heatGenMult = 1.0;
  let comboDmgMult = marenRapport >= 3 ? 1.2 : 1.0;
  let maxCapacitor = 80;
  let capacitorRegen = 12;
  let damageMult = chassisTier === 1 ? 0.85 : chassisTier === 2 ? 1.15 : 1.5;
  let fireRateMult = chassisTier === 1 ? 0.92 : chassisTier === 2 ? 1.08 : 1.24;

  let primaryWeapon: WeaponKind = 'rust_autocannon';
  let primaryElement: DamageElement = 'kinetic';
  let bestPrimaryTier = 0;

  let secondaryWeapon: WeaponKind = 'emp_torpedo';
  let secondaryElement: DamageElement = 'arc';
  let bestSecondaryTier = 0;

  let hasPippinMod = false;
  let hasParryOverclock = false;
  let hasTwinBarrel = chassisTier >= 2;
  let hasWingPods = chassisTier >= 3;

  const entries = Array.from(byCoord.values());

  for (const { def } of entries) {
    if (def.powerDelta >= 0) powerGenerated += def.powerDelta;
    else powerConsumed += -def.powerDelta;
    totalMass += def.mass;
    maxHull += def.hullBonus;
    maxShield += def.shieldBonus;
    shieldRegen += def.shieldRegen;
    thrustTotal += def.thrustBonus;
    maxHeat += def.heatCapacity;
    coolingRate += def.coolingRate;
    maxCapacitor += def.capacitorBonus;
    damageMult += def.damageMult;
    fireRateMult += def.fireRateMult;

    if (def.category === 'weapon_primary' && def.weaponKind) {
      if (def.tier >= bestPrimaryTier) {
        bestPrimaryTier = def.tier;
        primaryWeapon = def.weaponKind;
        primaryElement = def.element ?? 'kinetic';
      }
    }
    if (def.category === 'weapon_secondary' && def.weaponKind) {
      if (def.tier >= bestSecondaryTier) {
        bestSecondaryTier = def.tier;
        secondaryWeapon = def.weaponKind;
        secondaryElement = def.element ?? 'arc';
      }
    }
    if (def.id === 'ai_pippin_dock') hasPippinMod = true;
    if (def.id === 'shield_aegis') hasParryOverclock = true;
    if (def.id === 'ai_ghost_cloak') {
      hasTwinBarrel = true;
      hasParryOverclock = true;
    }
    if (def.id === 'thruster_phase' || def.id === 'wpn_solaris_beam') hasWingPods = true;
  }

  // Exact 1:1 Adjacency Synergy Solver matching every tooltip!
  const synergyLinks: ComputedShipStats['synergyLinks'] = [];
  const dirs = [
    [1, 0],
    [0, 1],
  ] as const;

  for (const { placed: a, def: da } of entries) {
    for (const [dx, dy] of dirs) {
      const neighbor = byCoord.get(`${a.gx + dx},${a.gy + dy}`);
      if (!neighbor) continue;
      const b = neighbor.placed;
      const db = neighbor.def;
      const cats = new Set([da.category, db.category]);
      const hasStarCore = da.id === 'reactor_starcore' || db.id === 'reactor_starcore';
      const hasGhost = da.id === 'ai_ghost_cloak' || db.id === 'ai_ghost_cloak';

      if (cats.has('reactor') && cats.has('conduit')) {
        const w = hasStarCore ? 10 : 6;
        powerGenerated += w;
        capacitorRegen += 3;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: `Power Surge +${w}W`, color: '#b47bff' });
      } else if (cats.has('reactor') && (cats.has('weapon_primary') || cats.has('weapon_secondary'))) {
        const boost = hasStarCore ? 0.24 : 0.14;
        damageMult += boost;
        fireRateMult += 0.1;
        synergyLinks.push({
          ax: a.gx,
          ay: a.gy,
          bx: b.gx,
          by: b.gy,
          label: hasStarCore ? 'Star Overdrive +24%' : 'Direct Overdrive +14%',
          color: '#ff9e3d',
        });
      } else if (hasStarCore && cats.has('shield')) {
        maxShield += 35;
        shieldRegen += 6;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Star Barrier +35', color: '#3be8ff' });
      } else if (hasStarCore && cats.has('radiator')) {
        coolingRate += 18;
        heatGenMult *= 0.85;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Solar Heatsink +18', color: '#57e3c7' });
      } else if (cats.has('radiator') && (cats.has('weapon_primary') || cats.has('weapon_secondary'))) {
        const isCryo = da.id === 'rad_cryo' || db.id === 'rad_cryo';
        coolingRate += isCryo ? 16 : 12;
        fireRateMult += 0.12;
        heatGenMult *= isCryo ? 0.72 : 0.78;
        synergyLinks.push({
          ax: a.gx,
          ay: a.gy,
          bx: b.gx,
          by: b.gy,
          label: isCryo ? 'Cryo-Feed -28% Heat' : 'Thermal Pipe -22% Heat',
          color: '#57e3c7',
        });
      } else if (cats.has('conduit') && (cats.has('weapon_primary') || cats.has('weapon_secondary') || cats.has('shield'))) {
        damageMult += 0.12;
        shieldRegen += 4;
        capacitorRegen += 3;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Flux Link +12%', color: '#3be8ff' });
      } else if (cats.has('ai_core')) {
        const boost = hasGhost ? 0.16 : 0.1;
        damageMult += boost;
        fireRateMult += boost;
        coolingRate += 5;
        synergyLinks.push({
          ax: a.gx,
          ay: a.gy,
          bx: b.gx,
          by: b.gy,
          label: hasGhost ? 'Ghost Overclock +16%' : 'Neural Sync +10%',
          color: '#34f5a4',
        });
      } else if (cats.has('armor') && (cats.has('shield') || cats.has('reactor'))) {
        maxHull += 22;
        maxShield += 16;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Bulkhead +22H/+16S', color: '#ffd166' });
      } else if (cats.has('thruster') && (cats.has('reactor') || cats.has('conduit'))) {
        thrustTotal += 10;
        capacitorRegen += 2;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Vector Afterburn', color: '#46d9ff' });
      }
    }
  }

  if (pippinBuffActive) {
    capacitorRegen += 5;
    shieldRegen += 4;
    damageMult += 0.08;
  }

  const powerRatio = powerConsumed <= 0 ? 1.15 : Math.min(1.3, powerGenerated / powerConsumed);
  const warnings: string[] = [];

  if (powerConsumed > powerGenerated) {
    warnings.push(`Power deficit (${powerGenerated}/${powerConsumed}W): fire rate & shields throttled!`);
    fireRateMult *= Math.max(0.55, powerRatio);
    shieldRegen *= Math.max(0.45, powerRatio);
  } else if (powerRatio >= 1.15) {
    capacitorRegen *= 1.2;
    coolingRate *= 1.12;
  }

  const softCap = (v: number, knee: number, ceil: number): number =>
    v <= knee ? v : knee + (ceil - knee) * (1 - Math.exp(-(v - knee) / Math.max(0.2, ceil - knee)));

  // Smooth diminishing returns so late-game 6×6 builds feel godlike without trivializing boss phases
  damageMult = softCap(damageMult, 1.55, 2.55);
  fireRateMult = softCap(fireRateMult, 1.28, 1.65);

  const thrustToWeight = thrustTotal / Math.max(20, totalMass);
  const maxSpeed = Math.max(15, Math.min(38, 13.5 + thrustToWeight * 11.5));
  const accel = Math.max(48, Math.min(135, 42 + thrustToWeight * 48));

  if (bestPrimaryTier === 0) {
    warnings.push('No primary weapon mounted — fallback Rust Cannon active.');
  }

  const powerRating = Math.max(
    90,
    Math.round(
      (maxHull - 60) * 0.55 +
        maxShield * 0.8 +
        Math.max(0, damageMult * fireRateMult - 0.72) * 210 +
        Math.max(0, maxSpeed - 14) * 4.5 +
        synergyLinks.length * 32 +
        (chassisTier - 1) * 140
    )
  );

  return {
    chassisTier,
    gridSize,
    powerGenerated,
    powerConsumed,
    powerRatio,
    totalMass,
    maxHull: Math.round(maxHull),
    maxShield: Math.round(maxShield),
    shieldRegen: Math.round(shieldRegen * 10) / 10,
    maxSpeed: Math.round(maxSpeed * 10) / 10,
    accel: Math.round(accel),
    maxHeat: Math.round(maxHeat),
    coolingRate: Math.round(coolingRate),
    heatGenMult: Math.max(0.45, Math.round(heatGenMult * 100) / 100),
    comboDmgMult,
    maxCapacitor: Math.round(maxCapacitor),
    capacitorRegen: Math.round(capacitorRegen * 10) / 10,
    damageMult: Math.round(damageMult * 100) / 100,
    fireRateMult: Math.round(fireRateMult * 100) / 100,
    primaryWeapon,
    secondaryWeapon,
    hasMountedSecondary: bestSecondaryTier > 0,
    primaryElement,
    secondaryElement,
    synergyLinks,
    synergyCount: synergyLinks.length,
    powerRating,
    warnings,
    hasPippinMod,
    hasParryOverclock,
    hasTwinBarrel,
    hasWingPods,
  };
}

export function getStarterPlacedModules(): PlacedModule[] {
  return [
    { instanceId: 'start-core', moduleId: 'reactor_scrap', gx: 1, gy: 2 },
    { instanceId: 'start-gun', moduleId: 'wpn_rust_cannon', gx: 1, gy: 1 },
    { instanceId: 'start-jet', moduleId: 'thruster_tug', gx: 2, gy: 3 },
  ];
}

export function autoOptimizeLoadout(
  chassisTier: 1 | 2 | 3,
  inventory: Record<string, number>,
  style: 'balanced' | 'brawler' | 'sniper' | 'combo'
): PlacedModule[] {
  const gridSize = getGridSizeForTier(chassisTier);
  const remaining: Record<string, number> = { ...inventory };
  const takeBest = (ids: string[]): string | null => {
    for (const id of ids) {
      if ((remaining[id] ?? 0) > 0) {
        remaining[id]--;
        return id;
      }
    }
    return null;
  };

  const reactor = takeBest(['reactor_starcore', 'reactor_flux', 'reactor_scrap']) ?? 'reactor_scrap';
  const primaryOrder =
    style === 'sniper'
      ? ['wpn_rail_lance', 'wpn_solaris_beam', 'wpn_plasma_repeater', 'wpn_rotary_gatling', 'wpn_rust_cannon']
      : style === 'combo'
        ? ['wpn_arc_flak', 'wpn_solaris_beam', 'wpn_plasma_repeater', 'wpn_rail_lance', 'wpn_rust_cannon']
        : style === 'brawler'
          ? ['wpn_solaris_beam', 'wpn_rotary_gatling', 'wpn_plasma_repeater', 'wpn_arc_flak', 'wpn_rust_cannon']
          : ['wpn_solaris_beam', 'wpn_rail_lance', 'wpn_arc_flak', 'wpn_plasma_repeater', 'wpn_rotary_gatling', 'wpn_rust_cannon'];
  const primary = takeBest(primaryOrder) ?? 'wpn_rust_cannon';
  const secondary = takeBest(['sec_prism_nova', 'sec_singularity', 'sec_tether_harpoon', 'sec_emp_torpedo']);
  const thruster = takeBest(['thruster_phase', 'thruster_vector', 'thruster_tug']) ?? 'thruster_tug';
  const shield = takeBest(['shield_aegis', 'shield_scrap']);
  const radiator = takeBest(['rad_cryo', 'rad_fins']);
  const conduit = takeBest(['conduit_flux']);
  const armor = takeBest(['armor_starglass', 'armor_plate']);
  const ai1 = takeBest(['ai_ghost_cloak']);
  const ai2 = takeBest(['ai_pippin_dock']);
  const extraReactor = takeBest(['reactor_flux', 'reactor_scrap']);
  const extraConduit = takeBest(['conduit_flux']);
  const extraArmor = takeBest(['armor_starglass', 'armor_plate']);
  const extraRad = takeBest(['rad_cryo', 'rad_fins']);

  const cx = Math.floor(gridSize / 2);
  const cy = Math.floor(gridSize / 2);
  const desired: Array<{ id: string | null; gx: number; gy: number }> = [
    { id: reactor, gx: cx, gy: cy },
    { id: primary, gx: cx, gy: cy - 1 },
    { id: conduit, gx: cx - 1, gy: cy },
    { id: radiator, gx: cx + 1, gy: cy - 1 },
    { id: thruster, gx: cx, gy: cy + 1 },
    { id: shield, gx: cx - 1, gy: cy - 1 },
    { id: secondary, gx: cx + 1, gy: cy },
    { id: ai1, gx: cx - 1, gy: cy + 1 },
    { id: ai2, gx: cx + 1, gy: cy + 1 },
    { id: armor, gx: cx, gy: Math.min(gridSize - 1, cy + 2) },
    { id: extraReactor, gx: Math.max(0, cx - 2), gy: cy },
    { id: extraConduit, gx: Math.min(gridSize - 1, cx + 2), gy: cy },
    { id: extraArmor, gx: Math.max(0, cx - 1), gy: Math.min(gridSize - 1, cy + 2) },
    { id: extraRad, gx: cx + 1, gy: Math.max(0, cy - 2) },
  ];

  const out: PlacedModule[] = [];
  const used = new Set<string>();
  let idx = 0;

  for (const item of desired) {
    if (!item.id) continue;
    if (item.gx < 0 || item.gy < 0 || item.gx >= gridSize || item.gy >= gridSize) continue;
    if (!isCellActiveInChassis(item.gx, item.gy, gridSize)) continue;
    const key = `${item.gx},${item.gy}`;
    if (used.has(key)) continue;
    used.add(key);
    out.push({
      instanceId: `auto-${Date.now()}-${idx++}`,
      moduleId: item.id,
      gx: item.gx,
      gy: item.gy,
    });
  }
  return out;
}
