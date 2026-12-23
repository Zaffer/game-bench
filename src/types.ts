export type ScreenMode =
  | 'title'
  | 'hangar'
  | 'combat'
  | 'dialogue'
  | 'engineering'
  | 'foundry'
  | 'crew'
  | 'minigame'
  | 'multiplayer'
  | 'pause'
  | 'victory'
  | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type DamageElement = 'kinetic' | 'thermal' | 'arc' | 'grav';

export type ModuleCategory =
  | 'reactor'
  | 'weapon_primary'
  | 'weapon_secondary'
  | 'thruster'
  | 'shield'
  | 'radiator'
  | 'conduit'
  | 'armor'
  | 'ai_core';

export type WeaponKind =
  | 'rust_autocannon'
  | 'rotary_gatling'
  | 'plasma_repeater'
  | 'arc_flak'
  | 'rail_lance'
  | 'solaris_beam'
  | 'singularity_mortar'
  | 'emp_torpedo'
  | 'tether_harpoon'
  | 'prism_nova';

export interface GridModuleDef {
  id: string;
  name: string;
  shortName: string;
  category: ModuleCategory;
  tier: 1 | 2 | 3 | 4;
  color: string;
  icon: string;
  description: string;
  synergyText: string;
  powerDelta: number; // + generates power, - consumes power
  mass: number;
  hullBonus: number;
  shieldBonus: number;
  shieldRegen: number;
  thrustBonus: number;
  heatCapacity: number;
  coolingRate: number;
  capacitorBonus: number;
  damageMult: number;
  fireRateMult: number;
  weaponKind?: WeaponKind;
  element?: DamageElement;
  unlockCost?: number;
  foundryOnly?: boolean;
  maxCopies?: number;
  foundryRecipeId?: string;
}

export interface PlacedModule {
  instanceId: string;
  moduleId: string;
  gx: number;
  gy: number;
}

export interface ComputedShipStats {
  chassisTier: 1 | 2 | 3;
  gridSize: number;
  powerGenerated: number;
  powerConsumed: number;
  powerRatio: number; // 0..1.35 (overpowered gives efficiency bonus!)
  totalMass: number;
  maxHull: number;
  maxShield: number;
  shieldRegen: number;
  maxSpeed: number;
  accel: number;
  maxHeat: number;
  coolingRate: number;
  heatGenMult: number;
  comboDmgMult: number;
  maxCapacitor: number;
  capacitorRegen: number;
  damageMult: number;
  fireRateMult: number;
  primaryWeapon: WeaponKind;
  secondaryWeapon: WeaponKind;
  primaryElement: DamageElement;
  secondaryElement: DamageElement;
  synergyLinks: Array<{ ax: number; ay: number; bx: number; by: number; label: string; color: string }>;
  synergyCount: number;
  powerRating: number; // Overall ship rating (100 = pathetic tug -> 1200+ = godship)
  warnings: string[];
  hasPippinMod: boolean;
  hasParryOverclock: boolean;
  hasTwinBarrel: boolean;
  hasWingPods: boolean;
}

export interface FoundryJob {
  id: string;
  recipeId: string;
  startedAt: number; // Real wall-clock ms (Date.now())
  durationMs: number;
  completed: boolean;
  claimed: boolean;
}

export type PippinHatId = 'none' | 'hardhat' | 'goggles' | 'scarf' | 'catears' | 'crown';

export interface SaveData {
  version: number;
  createdAt: number;
  updatedAt: number;
  scrap: number;
  starGlass: number;
  cryoCoolant: number;
  chassisTier: 1 | 2 | 3;
  completedMissions: string[];
  currentMissionId: string;
  mainStoryCompleted: boolean;
  endgameUnlocked: boolean;
  abyssalBestWave: number;
  pvpWins: number;
  helixBestTier: number;
  helixBestScore: number;
  unlockedModules: string[];
  moduleInventory: Record<string, number>;
  placedModules: PlacedModule[];
  netCallsign: string;
  p2BuildPreset: 'balanced' | 'brawler' | 'combo' | 'sniper';
  pvpBotDifficulty: 'fair' | 'veteran' | 'apex';
  storyFlags: Record<string, string | boolean>;
  foundryJobs: FoundryJob[];
  crewRapport: {
    sera: number;
    orin: number;
    maren: number;
    pippin: number;
  };
  seenDialogues: string[];
  unlockedHats: PippinHatId[];
  equippedHat: PippinHatId;
  pippinPetCount: number;
  pippinBuffUntil: number;
  loreUnlocked: string[];
  totalKills: number;
  totalParries: number;
  totalCombos: number;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  screenShake: number; // 0..1
  aimAssist: boolean;
  autoFireTouch: boolean;
  rumble: boolean;
  deadzone: number;
  tvMode: boolean;
  showFps: boolean;
  invertY: boolean;
}

export interface PlayerInputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  aimWorldX?: number;
  aimWorldY?: number;
  firePrimary: boolean;
  fireSecondary: boolean;
  boost: boolean;
  parry: boolean;
  vent: boolean;
  pause: boolean;
  source: 'kbm' | 'gamepad' | 'touch' | 'remote' | 'bot';
  gamepadIndex?: number;
}

export interface MissionDef {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  sectorName: string;
  tagline: string;
  recommendedRating: number;
  isEndgame?: boolean;
  isPvp?: boolean;
  skyTheme: 'ice_ring' | 'toll_relay' | 'crucible' | 'halo_spire' | 'vesper_core' | 'abyssal';
  rewardScrap: number;
  rewardStarGlass: number;
  rewardCoolant: number;
  unlocksChassisTier?: 2 | 3;
  unlocksModules?: string[];
  preDialogueId?: string;
  postDialogueId?: string;
  waves: MissionWaveDef[];
  hazardType?: 'none' | 'ice_asteroids' | 'solar_flares' | 'gravity_wells' | 'pylons';
}

export type EnemyArchetype =
  | 'skiff'
  | 'phalanx'
  | 'stalker'
  | 'weaver'
  | 'mend_drone'
  | 'mortar'
  | 'boss_hearth'
  | 'boss_archon';

export interface MissionWaveDef {
  label: string;
  commsSpeaker?: 'sera' | 'orin' | 'maren' | 'lyra' | 'archon' | 'pippin';
  commsLine?: string;
  spawns: Array<{ type: EnemyArchetype; count: number; delay?: number }>;
  pylons?: number;
}
