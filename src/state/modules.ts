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
    synergyText: 'Adjacent Conduits gain +12% power output.',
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
    synergyText: 'Adjacent Weapons gain +18% fire rate; Conduits boost power +20%.',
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
  },
  reactor_starcore: {
    id: 'reactor_starcore',
    name: 'Vesper Star-Core Manifold',
    shortName: 'Star Core',
    category: 'reactor',
    tier: 4,
    color: '#ff9e3d',
    icon: '☀',
    description: 'Miniaturized stellar siphon recovered from Hearth-09. God-tier output.',
    synergyText: 'Supercharges EVERY adjacent module: +25% damage, cooling, or shields.',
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
    unlockCost: 520,
  },

  // === PRIMARY WEAPONS ===
  wpn_rust_cannon: {
    id: 'wpn_rust_cannon',
    name: 'Rusted Rivet-Autocannon',
    shortName: 'Rust Gun',
    category: 'weapon_primary',
    tier: 1,
    color: '#c98a5b',
    icon: '🔫',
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
  },
  wpn_rotary_gatling: {
    id: 'wpn_rotary_gatling',
    name: 'Vulcan Twin-Rotary',
    shortName: 'Rotary',
    category: 'weapon_primary',
    tier: 2,
    color: '#ffd166',
    icon: '💥',
    description: 'High-RPM twin kinetic shredder. Chews armor & shatters Arc-primed foes.',
    synergyText: 'Adjacent Radiators reduce heat buildup by 28%.',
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
  },
  wpn_plasma_repeater: {
    id: 'wpn_plasma_repeater',
    name: 'Helios Plasma Repeater',
    shortName: 'Plasma',
    category: 'weapon_primary',
    tier: 2,
    color: '#ff5a1f',
    icon: '🔥',
    description: 'Twin superheated bolts that prime targets with THERMAL melt.',
    synergyText: 'Primes enemies with THERMAL. Pair with Grav/Pulse to detonate Implosion Nova!',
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
  },
  wpn_arc_flak: {
    id: 'wpn_arc_flak',
    name: 'Storm-Coil Arc Flak',
    shortName: 'Arc Flak',
    category: 'weapon_primary',
    tier: 3,
    color: '#9b6bff',
    icon: '⚡',
    description: 'Wide burst of ionized bolts that strip Phalanx shields and prime ARC.',
    synergyText: 'Adjacent Conduits add +25% bolt spread & chain range.',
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
  },
  wpn_rail_lance: {
    id: 'wpn_rail_lance',
    name: 'Valkyrie Hyper-Rail',
    shortName: 'Railgun',
    category: 'weapon_primary',
    tier: 3,
    color: '#3be8ff',
    icon: '☄',
    description: 'Piercing hypersonic kinetic-arc lance. Rewards precision & weakpoint flanks.',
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
  },
  wpn_solaris_beam: {
    id: 'wpn_solaris_beam',
    name: 'SOLARIS ORBITAL LANCE',
    shortName: 'Solaris',
    category: 'weapon_primary',
    tier: 4,
    color: '#fff0a8',
    icon: '✦',
    description: 'God-tier resonant tri-beam cannon. Melts dreadnought plating into stardust.',
    synergyText: 'Unleashes tri-vector thermal+arc beams when powered by Star-Core!',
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
    unlockCost: 620,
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
  },
  sec_prism_nova: {
    id: 'sec_prism_nova',
    name: 'Aegis Prism Barrage',
    shortName: 'Prism Nova',
    category: 'weapon_secondary',
    tier: 4,
    color: '#53ffd9',
    icon: '✴',
    description: 'Homing resonant star-shards that seek weakpoints and detonate ALL primes.',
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
    unlockCost: 540,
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
    synergyText: 'Adjacent Reactors improve boost efficiency.',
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
    synergyText: 'Adjacent Capacitors increase Graze energy gain.',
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
  },
  thruster_phase: {
    id: 'thruster_phase',
    name: 'Phase-Blink Slipstream',
    shortName: 'Phase Jet',
    category: 'thruster',
    tier: 4,
    color: '#88f7ff',
    icon: '✦',
    description: 'Folds local inertia for instantaneous snap-dodges and glowing afterimages.',
    synergyText: 'Grants insane maneuverability + adds wing engine nacelles!',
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
    unlockCost: 460,
  },

  // === SHIELDS ===
  shield_scrap: {
    id: 'shield_scrap',
    name: 'Flicker Deflector Coil',
    shortName: 'Deflector',
    category: 'shield',
    tier: 1,
    color: '#39b8ff',
    icon: '🛡',
    description: 'Thin magnetic skin. Absorbs a stray shot or two before whining.',
    synergyText: 'Adjacent Conduits boost recharge speed +35%.',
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
    unlockCost: 80,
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
    synergyText: 'Overclocks your Parry-Reflect radius & reflected shot damage!',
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
    synergyText: 'Adjacent Weapons dissipate heat 28% faster & hit harder in Sweet Spot!',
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
    synergyText: 'Adjacent Weapons gain +20% fire rate & +40% cooling.',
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
    synergyText: 'Links adjacent Reactor -> Weapons/Shields for +18% bonus stats each!',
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
    synergyText: 'Adjacent Reactors & Shields gain +15% structural integrity.',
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
  },
  armor_starglass: {
    id: 'armor_starglass',
    name: 'Tempered Star-Glass Carapace',
    shortName: 'Star-Glass',
    category: 'armor',
    tier: 3,
    color: '#ffbe6b',
    icon: '◆',
    description: 'Featherweight crystalline armor forged in the Foundry. Absorbs & reflects.',
    synergyText: 'Adds massive hull with almost zero mass penalty + +12% weapon damage!',
    powerDelta: -3,
    mass: 4,
    hullBonus: 120,
    shieldBonus: 35,
    shieldRegen: 4,
    thrustBonus: 8,
    heatCapacity: 20,
    coolingRate: 6,
    capacitorBonus: 15,
    damageMult: 0.12,
    fireRateMult: 0.06,
    unlockCost: 380,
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
    synergyText: 'Boosts Pippin wing-buddy repair & attack speed +60%!',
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
  },
  ai_ghost_cloak: {
    id: 'ai_ghost_cloak',
    name: "Orin's Ghost-Overclock Chip",
    shortName: 'Ghost Chip',
    category: 'ai_core',
    tier: 4,
    color: '#34f5a4',
    icon: '◈',
    description: 'Black-market Helix Breach reward. Boosts twin-barrel output & Parry window.',
    synergyText: 'Unlocks Twin-Barrel overclock & boosts ALL adjacent modules +20%!',
    powerDelta: -5,
    mass: 3,
    hullBonus: 15,
    shieldBonus: 25,
    shieldRegen: 5,
    thrustBonus: 12,
    heatCapacity: 18,
    coolingRate: 10,
    capacitorBonus: 35,
    damageMult: 0.28,
    fireRateMult: 0.22,
    unlockCost: 480,
  },
};

export function getGridSizeForTier(tier: 1 | 2 | 3): number {
  return tier === 1 ? 4 : tier === 2 ? 5 : 6;
}

export function isCellActiveInChassis(gx: number, gy: number, gridSize: number): boolean {
  // Subtle chamfered ship-hull silhouette: corners cut on 5x5 and 6x6 for organic engineering puzzle!
  if (gridSize === 4) {
    // 14 cells (skip rear-bottom corners? Actually keep 14 cells: skip top corners (0,0) and (3,0))
    if ((gx === 0 || gx === 3) && gy === 0) return false;
    return true;
  }
  if (gridSize === 5) {
    if ((gx === 0 || gx === 4) && gy === 0) return false;
    if ((gx === 0 || gx === 4) && gy === 4) return false;
    return true;
  }
  // 6x6 Apex Sovereign: 32 cells
  if ((gx === 0 || gx === 5) && (gy === 0 || gy === 5)) return false;
  return true;
}

export function computeShipStats(
  chassisTier: 1 | 2 | 3,
  placed: PlacedModule[],
  pippinBuffActive = false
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

  // Adjacency synergy evaluation!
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

      // Reactor <-> Conduit
      if (cats.has('reactor') && cats.has('conduit')) {
        powerGenerated += 6;
        capacitorRegen += 3;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Power Surge +6W', color: '#b47bff' });
      }
      // Reactor <-> Weapon
      else if (cats.has('reactor') && (cats.has('weapon_primary') || cats.has('weapon_secondary'))) {
        const boost = da.id === 'reactor_starcore' || db.id === 'reactor_starcore' ? 0.24 : 0.14;
        damageMult += boost;
        fireRateMult += 0.1;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Direct Overdrive', color: '#ff9e3d' });
      }
      // Radiator <-> Weapon
      else if (cats.has('radiator') && (cats.has('weapon_primary') || cats.has('weapon_secondary'))) {
        coolingRate += 12;
        fireRateMult += 0.12;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Cryo-Feed', color: '#57e3c7' });
      }
      // Conduit <-> Weapon or Shield
      else if (cats.has('conduit') && (cats.has('weapon_primary') || cats.has('weapon_secondary') || cats.has('shield'))) {
        damageMult += 0.12;
        shieldRegen += 4;
        capacitorRegen += 3;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Flux Link', color: '#3be8ff' });
      }
      // AI Core <-> Anything
      else if (cats.has('ai_core')) {
        damageMult += 0.1;
        fireRateMult += 0.1;
        coolingRate += 5;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Neural Sync', color: '#34f5a4' });
      }
      // Armor <-> Shield or Reactor
      else if (cats.has('armor') && (cats.has('shield') || cats.has('reactor'))) {
        maxHull += 22;
        maxShield += 16;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Reinforced Bulkhead', color: '#ffd166' });
      }
      // Thruster <-> Reactor or Conduit
      else if (cats.has('thruster') && (cats.has('reactor') || cats.has('conduit'))) {
        thrustTotal += 10;
        capacitorRegen += 2;
        synergyLinks.push({ ax: a.gx, ay: a.gy, bx: b.gx, by: b.gy, label: 'Vector Afterburn', color: '#46d9ff' });
      }
    }
  }

  // Pippin petting buff!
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
    // Surplus power efficiency bonus!
    capacitorRegen *= 1.2;
    coolingRate *= 1.12;
  }

  const thrustToWeight = thrustTotal / Math.max(20, totalMass);
  const maxSpeed = Math.max(15, Math.min(38, 13.5 + thrustToWeight * 11.5));
  const accel = Math.max(48, Math.min(135, 42 + thrustToWeight * 48));

  if (bestPrimaryTier === 0) {
    warnings.push('No primary weapon mounted — fallback Rust Cannon active.');
  }

  const powerRating = Math.round(
    maxHull * 0.65 +
      maxShield * 0.9 +
      damageMult * fireRateMult * 150 +
      maxSpeed * 4.5 +
      synergyLinks.length * 32 +
      chassisTier * 60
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
    maxCapacitor: Math.round(maxCapacitor),
    capacitorRegen: Math.round(capacitorRegen * 10) / 10,
    damageMult: Math.round(damageMult * 100) / 100,
    fireRateMult: Math.round(fireRateMult * 100) / 100,
    primaryWeapon,
    secondaryWeapon,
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
  unlockedModules: string[],
  style: 'balanced' | 'brawler' | 'sniper' | 'combo'
): PlacedModule[] {
  const gridSize = getGridSizeForTier(chassisTier);
  const unlocked = new Set(unlockedModules);
  const pickBest = (ids: string[]): string | null => {
    for (const id of ids) {
      if (unlocked.has(id)) return id;
    }
    return null;
  };

  const reactor = pickBest(['reactor_starcore', 'reactor_flux', 'reactor_scrap']) ?? 'reactor_scrap';
  const primaryOrder =
    style === 'sniper'
      ? ['wpn_rail_lance', 'wpn_solaris_beam', 'wpn_plasma_repeater', 'wpn_rotary_gatling', 'wpn_rust_cannon']
      : style === 'combo'
        ? ['wpn_arc_flak', 'wpn_solaris_beam', 'wpn_plasma_repeater', 'wpn_rail_lance', 'wpn_rust_cannon']
        : style === 'brawler'
          ? ['wpn_solaris_beam', 'wpn_rotary_gatling', 'wpn_plasma_repeater', 'wpn_arc_flak', 'wpn_rust_cannon']
          : ['wpn_solaris_beam', 'wpn_rail_lance', 'wpn_arc_flak', 'wpn_plasma_repeater', 'wpn_rotary_gatling', 'wpn_rust_cannon'];
  const primary = pickBest(primaryOrder) ?? 'wpn_rust_cannon';
  const secondary = pickBest(['sec_prism_nova', 'sec_singularity', 'sec_emp_torpedo']);
  const thruster = pickBest(['thruster_phase', 'thruster_vector', 'thruster_tug']) ?? 'thruster_tug';
  const shield = pickBest(['shield_aegis', 'shield_scrap']);
  const radiator = pickBest(['rad_cryo', 'rad_fins']);
  const conduit = pickBest(['conduit_flux']);
  const armor = pickBest(['armor_starglass', 'armor_plate']);
  const ai1 = pickBest(['ai_ghost_cloak']);
  const ai2 = pickBest(['ai_pippin_dock']);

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
  ];

  // Add second reactor or extra modules for Tier 2/3 power headroom
  if (chassisTier >= 2 && unlocked.has('reactor_flux')) {
    desired.push({ id: 'reactor_flux', gx: Math.max(0, cx - 2), gy: cy });
  }
  if (chassisTier >= 3 && unlocked.has('conduit_flux')) {
    desired.push({ id: 'conduit_flux', gx: Math.min(gridSize - 1, cx + 2), gy: cy });
  }
  if (chassisTier >= 2 && armor) {
    desired.push({ id: armor, gx: Math.max(0, cx - 1), gy: Math.min(gridSize - 1, cy + 2) });
  }
  if (chassisTier >= 3 && radiator) {
    desired.push({ id: radiator, gx: cx + 1, gy: Math.max(0, cy - 2) });
  }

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
