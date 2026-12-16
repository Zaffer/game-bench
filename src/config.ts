export const GAME_ID = 'kindlefell';
export const STORAGE_PREFIX = `${GAME_ID}:`;
export const SAVE_KEY = `${STORAGE_PREFIX}save`;
export const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;
export const MAX_SAVE_BYTES = 480_000; // Strictly below 500 kB limit

// Isometric 2:1 projection tile dimensions (virtual pixel space)
export const TILE_W = 32;
export const TILE_H = 16;
export const WORLD_SIZE = 128; // 128x128 seamless open world (16,384 iso tiles across 6 biomes!)

// Fixed simulation timestep (60 Hz)
export const SIM_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

// Combat feel timings (seconds)
export const INPUT_BUFFER_WINDOW = 0.14;
export const DASH_DURATION = 0.17;
export const DASH_IFRAMES = 0.19;
export const DASH_COOLDOWN = 0.42;
export const PARRY_WINDOW = 0.24;
export const PARRY_COOLDOWN = 0.48;
export const RIPOSTE_WINDOW = 1.6;

export type ElementType = 'none' | 'fire' | 'water' | 'oil' | 'frost' | 'lightning' | 'ash';
export type WeaponId = 'ashblade' | 'emberknives' | 'halberd' | 'stormsling';
export type RuneId =
  | 'cinder_step'
  | 'frost_aegis'
  | 'chain_spark'
  | 'bramble_nova'
  | 'vampiric_ember'
  | 'twin_echo';

export type CharmId = 'charm_ember' | 'charm_oak' | 'charm_spur' | 'charm_storm';
export type RelicId = 'relic_silt_fang' | 'relic_vaelen_crest' | 'relic_barrow_heart' | 'relic_kiln_spark';
export type RiftMutatorId = 'mut_storm_squall' | 'mut_oil_seep' | 'mut_volatile' | 'mut_ash_haste';

export interface RelicDef {
  id: RelicId;
  name: string;
  source: string;
  desc: string;
  color: string;
  icon: string;
}

export const BOSS_RELICS: Record<RelicId, RelicDef> = {
  relic_silt_fang: {
    id: 'relic_silt_fang',
    name: 'Silt-Fang Core',
    source: 'Mire-Matriarch',
    desc: 'Charged Heavy attacks burst a conductive oil-silt pool (+16 bonus DMG & primes Oil/Water!).',
    color: '#a7d962',
    icon: 'boss_matriarch_r_0',
  },
  relic_vaelen_crest: {
    id: 'relic_vaelen_crest',
    name: 'Vaelen’s Iron Crest',
    source: 'Captain Vaelen',
    desc: 'Perfect Parries erupt a blazing crimson war-shockwave (32 fire DMG & 55 poise break)!',
    color: '#eb6c75',
    icon: 'boss_vaelen_r_0',
  },
  relic_barrow_heart: {
    id: 'relic_barrow_heart',
    name: 'Barrow Soul-Heart',
    source: 'Barrow Revenant',
    desc: 'Frost strikes & Ripostes fire a piercing Glacial Soul-Shard bolt (26 frost DMG)!',
    color: '#8ad8ff',
    icon: 'boss_revenant_r_0',
  },
  relic_kiln_spark: {
    id: 'relic_kiln_spark',
    name: 'Vesper’s Kiln-Spark',
    source: 'Architect Vesper',
    desc: '3rd Combo Finishers ignite a molten magma vent beneath your target (28 fire DMG + blaze pool)!',
    color: '#ff9c2a',
    icon: 'boss_vesper_r_0',
  },
};

export const RIFT_MUTATORS: Record<RiftMutatorId, { name: string; desc: string; color: string }> = {
  mut_storm_squall: {
    name: '⚡ Storm-Squall',
    desc: 'Rainwater pools coat the arena—lightning arcs wildly across wet foes!',
    color: '#8ad8ff',
  },
  mut_oil_seep: {
    name: '🔥 Oil-Seep',
    desc: 'Volatile pitch pools bubble from the Barrow floor—fire triggers chain blasts!',
    color: '#ff9c2a',
  },
  mut_volatile: {
    name: '💥 Volatile Elites',
    desc: 'Affixed Rift Elites detonate in a fiery ash-nova when slain!',
    color: '#eb6c75',
  },
  mut_ash_haste: {
    name: '💨 Ash-Haste',
    desc: 'Rift foes move & attack 18% faster, dropping +40% bonus Embers!',
    color: '#ffe27a',
  },
};

export const HEARTH_TIERS = [
  { level: 1, name: 'Frontier Campfire', wood: 0, iron: 0, embers: 0, desc: 'Base Oakhaven Hearthfire (Temper cap +3).' },
  { level: 2, name: 'Kindled Bastion', wood: 20, iron: 12, embers: 45, desc: '+1 Max Flask for all Wardens · +25% Farm Growth · +35% NPC Siege power · Unlocks +4 Masterwork Tempering!' },
  { level: 3, name: 'Sovereign Hearth', wood: 32, iron: 20, embers: 85, desc: '+2 Max Flasks · +20 Max HP · +50% Farm Growth · +70% NPC Siege power · Radiant Golden Hearth Aura!' },
] as const;

export interface CharmDef {
  id: CharmId;
  name: string;
  desc: string;
  icon: string;
  costEmbers: number;
  costIron: number;
}

export const CHARMS: Record<CharmId, CharmDef> = {
  charm_ember: {
    id: 'charm_ember',
    name: 'Ember-Heart Charm',
    desc: '+22% Attack & Heavy Charge damage; faster Skill Energy gain.',
    icon: 'icon_charm_ember',
    costEmbers: 35,
    costIron: 6,
  },
  charm_oak: {
    id: 'charm_oak',
    name: 'Iron-Oak Brooch',
    desc: '+45 Max HP, +1 Hearth Flask & wider Perfect Parry window.',
    icon: 'icon_charm_oak',
    costEmbers: 30,
    costIron: 8,
  },
  charm_spur: {
    id: 'charm_spur',
    name: 'Quicksilver Spur',
    desc: '+16% Move Speed, lower Dash cooldown & quicker stamina recovery.',
    icon: 'icon_charm_spur',
    costEmbers: 32,
    costIron: 5,
  },
  charm_storm: {
    id: 'charm_storm',
    name: 'Storm-Glass Lens',
    desc: '+30% Elemental Reaction & Poise Break damage; Storm-Sling bolts pierce +1.',
    icon: 'icon_charm_storm',
    costEmbers: 38,
    costIron: 7,
  },
};

export interface WeaponDef {
  id: WeaponId;
  name: string;
  desc: string;
  range: number;
  arc: number; // radians
  damage: number;
  poiseDamage: number;
  windup: number;
  active: number;
  recovery: number;
  staminaCost: number;
  ranged?: boolean;
  element: ElementType;
  color: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  ashblade: {
    id: 'ashblade',
    name: 'Ashblade',
    desc: 'Balanced frontier longsword. Wide 3-hit cleave and generous parry arc.',
    range: 1.75,
    arc: 1.9,
    damage: 24,
    poiseDamage: 28,
    windup: 0.06,
    active: 0.09,
    recovery: 0.16,
    staminaCost: 11,
    element: 'none',
    color: '#ffe07d',
  },
  emberknives: {
    id: 'emberknives',
    name: 'Ember-Knives',
    desc: 'Twin heated daggers. Blazing flurry that ignites oiled foes and bleeds.',
    range: 1.35,
    arc: 1.45,
    damage: 16,
    poiseDamage: 14,
    windup: 0.035,
    active: 0.065,
    recovery: 0.10,
    staminaCost: 7,
    element: 'fire',
    color: '#ff9c2a',
  },
  halberd: {
    id: 'halberd',
    name: 'Warden Halberd',
    desc: 'Long iron polearm. Massive sweep reach and crushing posture-break.',
    range: 2.35,
    arc: 2.25,
    damage: 34,
    poiseDamage: 46,
    windup: 0.11,
    active: 0.11,
    recovery: 0.24,
    staminaCost: 17,
    element: 'none',
    color: '#b5aebc',
  },
  stormsling: {
    id: 'stormsling',
    name: 'Storm-Sling',
    desc: 'Twin-stick runic crossbow. Fires crackling bolts that chain through water.',
    range: 9.5,
    arc: 0.2,
    damage: 19,
    poiseDamage: 16,
    windup: 0.04,
    active: 0.06,
    recovery: 0.17,
    staminaCost: 9,
    ranged: true,
    element: 'lightning',
    color: '#9ad4e3',
  },
};

export interface RuneDef {
  id: RuneId;
  name: string;
  desc: string;
  color: string;
}

export const RUNES: Record<RuneId, RuneDef> = {
  cinder_step: {
    id: 'cinder_step',
    name: 'Cinder-Step',
    desc: 'Dashing leaves a trail of burning embers that ignites oil & grass.',
    color: '#ff8c2a',
  },
  frost_aegis: {
    id: 'frost_aegis',
    name: 'Frost-Aegis',
    desc: 'Parrying blasts nearby foes with a freezing nova that primes Thermal Shatter.',
    color: '#7cc9f5',
  },
  chain_spark: {
    id: 'chain_spark',
    name: 'Chain-Spark',
    desc: 'Skill attacks arc lightning across wet enemies and bounce off your Hearth-Kin!',
    color: '#b8f0ff',
  },
  bramble_nova: {
    id: 'bramble_nova',
    name: 'Bramble-Nova',
    desc: 'Using your Skill roots nearby enemies in bleeding frontier thorns.',
    color: '#8ec468',
  },
  vampiric_ember: {
    id: 'vampiric_ember',
    name: 'Vampiric Ember',
    desc: 'Stagger kills & ripostes restore 20 HP to you and nearby co-op allies.',
    color: '#eb5e6b',
  },
  twin_echo: {
    id: 'twin_echo',
    name: 'Twin-Echo',
    desc: 'Every 3rd attack spawns a delayed spectral echo slash.',
    color: '#d482ff',
  },
};

export interface SettingsData {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  screenShake: number;
  friendlyFire: boolean;
  damageNumbers: boolean;
  colorblindMode: boolean;
  reducedFlash: boolean;
  pixelScaleMode: 'auto' | 'crisp' | 'wide';
  p2KeyboardSplit: boolean;
}

export const DEFAULT_SETTINGS: SettingsData = {
  masterVolume: 0.75,
  musicVolume: 0.45,
  sfxVolume: 0.85,
  screenShake: 0.85,
  friendlyFire: false,
  damageNumbers: true,
  colorblindMode: false,
  reducedFlash: false,
  pixelScaleMode: 'auto',
  p2KeyboardSplit: false,
};
