import type { EnemyKind } from '../entities/types';

export type ReactionCodexId = 'blaze' | 'arc' | 'shatter' | 'steam' | 'frozen' | 'hearthlink';

export interface ReactionCodexEntry {
  id: ReactionCodexId;
  name: string;
  formula: string;
  color: string;
  effect: string;
}

export const REACTION_CODEX: ReactionCodexEntry[] = [
  {
    id: 'blaze',
    name: 'Blaze Detonation',
    formula: 'Oil + Fire / Spark',
    color: '#ff9c2a',
    effect: 'Explosive blast that chain-detonates nearby Oil Barrels and shatters Cracked Secret Walls.',
  },
  {
    id: 'arc',
    name: 'Arc Conduct',
    formula: 'Wet / Rain / Steam + Lightning',
    color: '#96e8ff',
    effect: 'Chains jagged lightning bolts across wet or mist-shrouded squads and applies Shock (+25% DMG).',
  },
  {
    id: 'shatter',
    name: 'Thermal Shatter',
    formula: 'Frost ↔ Fire / Heavy Blow',
    color: '#b3f0ff',
    effect: 'Shatters brittle targets for heavy bonus damage and massive posture break.',
  },
  {
    id: 'steam',
    name: 'Steam Smoke-Veil',
    formula: 'Water ↔ Fire',
    color: '#dfe8f0',
    effect: 'Blinds enemy Marksmen & Callers while charging Shadow-Crit ambushes for Wardens inside.',
  },
  {
    id: 'frozen',
    name: 'Frozen Root',
    formula: 'Wet + Frost',
    color: '#8ad8ff',
    effect: 'Freezes water puddles into ice and roots drenched foes solid.',
  },
  {
    id: 'hearthlink',
    name: 'Hearth-Link Resonance',
    formula: 'Co-op / Pet Primer + Reaction',
    color: '#ffe27a',
    effect: 'Golden tether burst: +35 Poise break, +25 Stamina, +18 Energy & +8 Embers for the party!',
  },
];

export interface BestiaryEntry {
  kind: EnemyKind;
  name: string;
  biome: string;
  sprite: string;
  isBoss?: boolean;
  tactic: string;
}

export const BESTIARY_ENTRIES: BestiaryEntry[] = [
  {
    kind: 'hound',
    name: 'Ash-Hound',
    biome: 'Amber Birchwoods',
    sprite: 'enemy_hound_r_0',
    tactic: 'Fast flanker that circles blind spots. Parry its lunge or cleave through Oil puddles.',
  },
  {
    kind: 'mire',
    name: 'Mire-Stalker',
    biome: 'The Flooded Mill',
    sprite: 'enemy_mire_r_0',
    tactic: 'Always drenched in creek water — Storm-Sling bolts Arc-Conduct straight through packs.',
  },
  {
    kind: 'vanguard',
    name: 'Covenant Vanguard',
    biome: 'Thornwatch Bastion',
    sprite: 'enemy_vanguard_r_0',
    tactic: 'Screens weaker Arbalests. Crack its posture with Charged Heavies or kinetic Wall-Slams.',
  },
  {
    kind: 'flanker',
    name: 'Covenant Flanker',
    biome: 'Frontier Roads',
    sprite: 'enemy_flanker_r_0',
    tactic: 'Hunts behind your facing angle. Dash behind it for a Shadow-Step Backstab Crit.',
  },
  {
    kind: 'arbalest',
    name: 'Covenant Arbalest',
    biome: 'Thornwatch Bastion',
    sprite: 'enemy_arbalest_r_0',
    tactic: 'Reflect its bolts back with a directional Parry or obscure its sightline with Steam.',
  },
  {
    kind: 'acolyte',
    name: 'Cinder-Acolyte',
    biome: 'Kiln & Sieges',
    sprite: 'enemy_acolyte_r_0',
    tactic: 'Ignites oil traps and heals wounded squadmates — interrupt it before it chants.',
  },
  {
    kind: 'brute',
    name: 'Thorn-Brute',
    biome: 'Highland Crags',
    sprite: 'enemy_brute_r_0',
    tactic: 'Slow overhead slams with huge poise. Wait for the white anticipation glint to Perfect Parry.',
  },
  {
    kind: 'spectral',
    name: 'Spectral Warden',
    biome: 'Whispering Barrow',
    sprite: 'enemy_spectral_r_0',
    tactic: 'Frost-infused guardian. Ignite nearby Oil or strike with Ember Blade Oil for Thermal Shatter.',
  },
  {
    kind: 'cinder_golem',
    name: 'Cinder-Golem',
    biome: 'The Sunken Kiln',
    sprite: 'enemy_cinder_golem_r_0',
    tactic: 'Immune to magma burns; quench its glowing core with Frost Oil or Bramble’s Tide Spores.',
  },
  {
    kind: 'ash_slinger',
    name: 'Ash-Slinger',
    biome: 'The Sunken Kiln',
    sprite: 'enemy_ash_slinger_r_0',
    tactic: 'Lobs volatile Oil Jars before igniting — parry the jar back or ignite it beneath their squad!',
  },
  {
    kind: 'silt_spitter',
    name: 'Silt-Spitter Toad',
    biome: 'The Flooded Mill',
    sprite: 'enemy_silt_spitter_r_0',
    tactic: 'Lobs conductive Water-Silt globs from the banks — electrify its own puddles with Storm-Sling or freeze them solid!',
  },
  {
    kind: 'slag_hound',
    name: 'Slag-Hound',
    biome: 'The Sunken Kiln',
    sprite: 'enemy_slag_hound_r_0',
    tactic: 'Magma-proof flanker whose fiery pounce ignites Oil trails — counter with timed Parry or Frost Shatter!',
  },
  {
    kind: 'boss_matriarch',
    name: 'Mire-Matriarch',
    biome: 'The Flooded Mill',
    sprite: 'boss_matriarch_r_0',
    isBoss: true,
    tactic: 'Turn all 3 Aqueduct Sluice Valves to strip her Silt Armor; Storm-Sling chains across the creek.',
  },
  {
    kind: 'boss_vaelen',
    name: 'Captain Vaelen',
    biome: 'Thornwatch Bastion',
    sprite: 'boss_vaelen_r_0',
    isBoss: true,
    tactic: 'Bait his bull-charge into stone pillars for a Wall-Crash stagger, and shatter his Parry Stance with Charged Heavies.',
  },
  {
    kind: 'boss_revenant',
    name: 'Barrow Revenant',
    biome: 'Whispering Barrow',
    sprite: 'boss_revenant_r_0',
    isBoss: true,
    tactic: 'Ignite the 3 Ward Braziers (with E or Fire attacks) to dispel its Spectral Veil; watch its Shadow-Blink.',
  },
  {
    kind: 'boss_vesper',
    name: 'Vesper, Cinder-Architect',
    biome: 'The Sunken Kiln',
    sprite: 'boss_vesper_r_0',
    isBoss: true,
    tactic: 'Use Frost Oil or Cooling Cisterns against his molten shell, and step behind stone pillars during Furnace Beam sweeps.',
  },
];
