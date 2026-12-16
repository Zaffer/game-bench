import type { CharmId, ElementType, RelicId, RuneId, WeaponId } from '../config';

export type TileKind =
  | 'grass'
  | 'autumn'
  | 'road'
  | 'cobble'
  | 'soil_dry'
  | 'soil_wet'
  | 'water'
  | 'mire'
  | 'mud'
  | 'crag'
  | 'barrow'
  | 'basalt'
  | 'magma'
  | 'bridge'
  | 'wall'
  | 'palisade';

export type BiomeId = 'oakhaven' | 'birchwoods' | 'mill' | 'thornwatch' | 'barrow' | 'kiln';

export interface StatusEffects {
  wet: number;
  oiled: number;
  burning: number;
  frosted: number;
  shocked: number;
  bleeding: number;
  rooted: number;
}

export function emptyStatuses(): StatusEffects {
  return { wet: 0, oiled: 0, burning: 0, frosted: 0, shocked: 0, bleeding: 0, rooted: 0 };
}

export type PlayerActionState =
  | 'idle'
  | 'move'
  | 'attack'
  | 'heavy_windup'
  | 'dash'
  | 'parry'
  | 'parry_recovery'
  | 'skill'
  | 'hurt'
  | 'downed'
  | 'petting';

export interface PlayerEntity {
  id: string;
  slot: number; // 0..3
  name: string;
  isRemote: boolean;
  aiControlled?: boolean;
  staminaRegenDelay?: number;
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  energy: number; // skill ember gauge 0..100
  potions: number;
  maxPotions: number;
  weaponIndex: 0 | 1;
  loadout: [WeaponId, WeaponId];
  runes: RuneId[];
  charm: CharmId | null;
  relic?: RelicId | null;
  chargeRatio: number; // 0..1 visible hold-charge heavy aura!
  lastElementApplied: ElementType;
  dashTrail: Array<{ x: number; y: number; alpha: number }>;
  bladeOil: ElementType;
  bladeOilTimer: number;
  hearthBuffTimer: number;
  hearthBuffName: string;
  loafBuffTimer: number;
  state: PlayerActionState;
  stateTimer: number;
  comboStep: number;
  comboResetTimer: number;
  attackHitApplied: boolean;
  attackHitIds?: Set<string>;
  activeLunge?: {
    dmg: number;
    poise: number;
    el: ElementType;
    radius: number;
    bleed?: boolean;
    breaksGuard?: boolean;
    kb: number;
    hitIds: Set<string>;
  } | null;
  dashCooldown: number;
  parryCooldown: number;
  skillCooldown: number;
  invulnTimer: number;
  hurtFlash: number;
  reviveProgress: number; // 0..1 when downed in co-op
  stepTimer: number;
  animTime: number;
  team: number; // 0 = Co-op Wardens; PvP uses 0..3
  kills: number;
  pvpScore: number;
  perfectDodgeCooldown?: number;
  shadowChargeTimer?: number;
  flashSwapTimer?: number;
  flashSwapSwingActive?: boolean;
  magmaTickTimer?: number;
  netTargetX?: number;
  netTargetY?: number;
}

export type EnemyKind =
  | 'hound'
  | 'mire'
  | 'vanguard'
  | 'flanker'
  | 'arbalest'
  | 'acolyte'
  | 'brute'
  | 'spectral'
  | 'cinder_golem'
  | 'ash_slinger'
  | 'silt_spitter'
  | 'slag_hound'
  | 'stag'
  | 'boss_matriarch'
  | 'boss_vaelen'
  | 'boss_revenant'
  | 'boss_vesper';

export type SquadRole = 'vanguard' | 'flanker' | 'marksman' | 'caller' | 'solo' | 'wildlife';

export type EnemyAIState =
  | 'idle'
  | 'patrol'
  | 'stalk'
  | 'approach'
  | 'flank'
  | 'kite'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'staggered'
  | 'retreat'
  | 'flee';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  customSprite?: string;
  name: string;
  isBoss: boolean;
  isWildlife?: boolean;
  isRaider?: boolean;
  isSapper?: boolean;
  isRift?: boolean;
  isEmberRunner?: boolean;
  eliteAffix?: 'molten' | 'frost_warded' | 'storm_linked';
  isPvpBot?: boolean;
  pvpWeapon?: WeaponId;
  pvpFlaskUsed?: boolean;
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  radius: number;
  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;
  speed: number;
  damage: number;
  attackRange: number;
  aggroRange: number;
  squadId: string;
  role: SquadRole;
  flankSide: -1 | 1;
  aiState: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  attackType: 'melee' | 'heavy' | 'ranged' | 'aoe' | 'charge' | 'summon' | 'heal' | 'parry_stance' | 'burrow' | 'beam' | 'frost_ring' | 'blink_strike';
  lastAttackType?: EnemyEntity['attackType'];
  comboFollowup?: boolean;
  telegraphAngle: number;
  telegraphX: number;
  telegraphY: number;
  telegraphRadius: number;
  phase: 1 | 2;
  hurtFlash: number;
  poiseImmuneTimer?: number;
  evadeCooldown?: number;
  pathCache?: Array<{ x: number; y: number }>;
  pathGoalX?: number;
  pathGoalY?: number;
  pathTimer?: number;
  kilnShieldActive?: boolean;
  kilnShieldReignited?: boolean;
  submerged?: boolean;
  retreatTimer?: number;
  retreatCooldown?: number;
  beamSweepTimer?: number;
  beamSweepDir?: number;
  synergyCooldown?: number;
  magmaTickTimer?: number;
  netTargetX?: number;
  netTargetY?: number;
  coopScaledPlayers?: number;
  beamTickTimer?: number;
  beamLength?: number;
  lastElementApplierId?: string;
  status: StatusEffects;
  animTime: number;
  team: number; // 1 = Hostile monsters, 2 = Neutral wildlife, 10+ = PvP AI bot
  alertTimer: number;
}

export type PetSpecies = 'fox' | 'toad' | 'owl' | 'pup';

export interface PetEntity {
  id: string;
  species: PetSpecies;
  name: string;
  ownerSlot: number;
  unlocked: boolean;
  active: boolean;
  stationedAtBase: boolean;
  evolved: boolean;
  level: number;
  xp: number;
  affection: number; // 0..100
  power: number;
  agility: number;
  focus: number;
  drillsThisLevel?: number;
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  vx: number;
  vy: number;
  facingX: number;
  abilityCooldown: number;
  moodTimer: number;
  moodIcon: 'none' | 'heart' | 'sleep' | 'sparkle' | 'alert';
  animTime: number;
}

export type PropKind =
  | 'hearth'
  | 'cottage'
  | 'birch0'
  | 'birch1'
  | 'pine'
  | 'ashtree'
  | 'brazier_off'
  | 'brazier_on'
  | 'obelisk'
  | 'oilbarrel'
  | 'valve'
  | 'berrybush'
  | 'kettle'
  | 'anvil'
  | 'signpost'
  | 'lorestone'
  | 'crate'
  | 'wayshrine'
  | 'chest'
  | 'petcage'
  | 'waterwheel'
  | 'gatehouse'
  | 'cairn'
  | 'furnace'
  | 'fence'
  | 'woodpile'
  | 'boulder'
  | 'secret_wall'
  | 'banner';

export interface WorldProp {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  solid: boolean;
  radius: number;
  interactable?: string;
  label?: string;
  tag?: string; // e.g., 'mill_valve_1', 'barrow_brazier_2', 'highland_signal', 'kiln_heart'
  activated?: boolean;
  hp?: number;
}

export interface NPCEntity {
  id: string;
  sprite: 'bram' | 'mira' | 'orin' | 'pip';
  name: string;
  role: string;
  x: number;
  y: number;
  lines: string[];
  action: 'forge' | 'map' | 'cook' | 'pets' | 'cards' | 'pvp' | 'coop';
  cardDifficulty?: 1 | 2 | 3;
}

export type CropId = 'sunberry' | 'frostmint' | 'emberroot' | 'ironwheat';

export interface FarmPlot {
  id: string;
  x: number;
  y: number;
  crop: CropId | null;
  growth: number; // 0..1
  watered: boolean;
}

export type DefenseKind = 'watchtower' | 'flametower' | 'frostward' | 'barricade' | 'healshrine' | 'oiltrap';

export interface DefenseNode {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: DefenseKind | null;
  hp: number;
  maxHp: number;
  cooldown: number;
  level: number;
  fortified?: boolean;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  poiseDamage: number;
  element: ElementType;
  team: number;
  ownerId: string;
  life: number;
  maxLife: number;
  color: string;
  pierce: number;
  reflectable: boolean;
  breaksGuard?: boolean;
  isOilKeg?: boolean;
  isClientPredicted?: boolean;
  volleyHitCounts?: Map<string, number>;
  hitIds: Set<string>;
}

export interface SurfaceHazard {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind: 'fire' | 'oil' | 'water' | 'frost' | 'thorns' | 'steam' | 'ash_nova';
  life: number;
  maxLife: number;
  team: number; // -1 = neutral environmental
  tickTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  emissive?: boolean;
  gravity?: number;
}

export interface SlashArcVfx {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LightningArcVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LootDrop {
  id: string;
  x: number;
  y: number;
  kind: 'ember' | 'wood' | 'iron' | 'herb' | 'oil' | 'rune' | 'card' | 'potion';
  amount: number;
  itemId?: string;
  label: string;
  life: number;
}

export interface InventoryState {
  embers: number;
  wood: number;
  iron: number;
  herbs: number;
  sunberry: number;
  frostmint: number;
  emberroot: number;
  ironwheat: number;
  oils: number;
  unlockedWeapons: WeaponId[];
  unlockedRunes: RuneId[];
  unlockedCharms: CharmId[];
  unlockedRelics?: RelicId[];
  weaponUpgrades: Record<WeaponId, number>;
  collectedCards: string[];
  hearthLevel: number;
  discoveries: string[];
  bestiaryKills?: Record<string, number>;
  reactionsDiscovered?: string[];
}

export interface StoryState {
  millPurified: boolean;
  millValvesTurned: number;
  thornwatchReclaimed: boolean;
  barrowUnlocked: boolean;
  barrowBraziersLit: number;
  siegeTriggered: boolean;
  siegeActive: boolean;
  siegeCleared: boolean;
  siegeWave: number;
  vesperDefeated: boolean;
  storyCompleted: boolean;
  endingChoice: 'none' | 'rekindle' | 'cinder_crown';
  cluesFound: string[];
  riftDepth: number;
  endlessSiegeBest: number;
  pvpWins: number;
  cardWins: number;
  petCupsWon?: number[];
  parriesCount?: number;
  shadowStepsCount?: number;
  coopSynergiesCount?: number;
  bestBossRushSec?: number;
  playSeconds?: number;
}
