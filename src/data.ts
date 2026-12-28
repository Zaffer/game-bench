export type WeaponId = "carbine" | "shotgun" | "lmg" | "dmr" | "rpg";

export interface WeaponDef {
  id: WeaponId;
  name: string;
  damage: number;
  rpm: number;
  mag: number;
  reserve: number;
  spread: number;
  pellets: number;
  speed: number;
  range: number;
  recoil: number;
  sfx: string;
  projectile: boolean;
  splash: number;
  unlockMission: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  carbine: { id: "carbine", name: "M4 CARBINE", damage: 14, rpm: 620, mag: 30, reserve: 120, spread: 0.025, pellets: 1, speed: 0, range: 42, recoil: 0.04, sfx: "rifle", projectile: false, splash: 0, unlockMission: 0 },
  shotgun: { id: "shotgun", name: "BREACH SHOTGUN", damage: 9, rpm: 78, mag: 8, reserve: 32, spread: 0.16, pellets: 8, speed: 0, range: 16, recoil: 0.18, sfx: "shotgun", projectile: false, splash: 0, unlockMission: 1 },
  lmg: { id: "lmg", name: "M249 LMG", damage: 11, rpm: 780, mag: 80, reserve: 160, spread: 0.045, pellets: 1, speed: 0, range: 38, recoil: 0.05, sfx: "lmg", projectile: false, splash: 0, unlockMission: 2 },
  dmr: { id: "dmr", name: "MARKSMAN DMR", damage: 48, rpm: 140, mag: 12, reserve: 48, spread: 0.008, pellets: 1, speed: 0, range: 55, recoil: 0.12, sfx: "dmr", projectile: false, splash: 0, unlockMission: 3 },
  rpg: { id: "rpg", name: "AT ROCKET", damage: 120, rpm: 42, mag: 1, reserve: 12, spread: 0.01, pellets: 1, speed: 32, range: 50, recoil: 0.3, sfx: "rocket", projectile: true, splash: 7.0, unlockMission: 4 },
};

export type EnemyKind = "rifle" | "rusher" | "heavy" | "sniper" | "shield" | "drone" | "technical" | "tank" | "heli";

export interface EnemyDef {
  kind: EnemyKind;
  hp: number;
  speed: number;
  damage: number;
  range: number;
  cooldown: number;
  radius: number;
  score: number;
  flying: boolean;
  model: string;
  scale: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  rifle: { kind: "rifle", hp: 42, speed: 3.4, damage: 8, range: 18, cooldown: 0.85, radius: 0.38, score: 100, flying: false, model: "enemy", scale: 1 },
  rusher: { kind: "rusher", hp: 28, speed: 6.2, damage: 14, range: 1.5, cooldown: 0.7, radius: 0.36, score: 80, flying: false, model: "enemy", scale: 0.95 },
  heavy: { kind: "heavy", hp: 140, speed: 2.2, damage: 10, range: 16, cooldown: 0.38, radius: 0.48, score: 250, flying: false, model: "heavy", scale: 1.15 },
  sniper: { kind: "sniper", hp: 36, speed: 2.6, damage: 28, range: 32, cooldown: 2.1, radius: 0.36, score: 180, flying: false, model: "enemy", scale: 1 },
  shield: { kind: "shield", hp: 90, speed: 2.4, damage: 12, range: 2.0, cooldown: 0.9, radius: 0.46, score: 200, flying: false, model: "heavy", scale: 1.05 },
  drone: { kind: "drone", hp: 32, speed: 5.4, damage: 6, range: 14, cooldown: 0.95, radius: 0.55, score: 140, flying: true, model: "drone", scale: 1.7 },
  technical: { kind: "technical", hp: 180, speed: 4.0, damage: 8, range: 20, cooldown: 0.34, radius: 1.3, score: 400, flying: false, model: "technical", scale: 1 },
  tank: { kind: "tank", hp: 330, speed: 2.0, damage: 24, range: 24, cooldown: 2.8, radius: 1.7, score: 800, flying: false, model: "tank", scale: 1 },
  heli: { kind: "heli", hp: 480, speed: 4.2, damage: 8, range: 22, cooldown: 0.82, radius: 2.2, score: 2500, flying: true, model: "heli", scale: 1.35 },
};

export interface MissionDef {
  id: number;
  name: string;
  kicker: string;
  brief: string;
  biome: "beach" | "compound" | "road" | "night" | "citadel";
  waves: EnemyKind[][];
  objective: "clear" | "survive" | "boss";
  surviveTime?: number;
}

export const MISSIONS: MissionDef[] = [
  {
    id: 1, name: "BEACHHEAD", kicker: "MISSION 01", biome: "beach", objective: "clear",
    brief: "Secure the landing shelf. Militia riflemen and rushers are dug in behind crates. Clear every contact, then extract.",
    waves: [
      ["rifle", "rifle", "rusher", "rifle"],
      ["rifle", "rusher", "rusher", "rifle", "rifle"],
      ["rifle", "rifle", "heavy", "rusher", "rusher"],
    ],
  },
  {
    id: 2, name: "COMPOUND", kicker: "MISSION 02", biome: "compound", objective: "clear",
    brief: "Push the walled compound. Shields hold the gate. Use frags and flanking fire. Shotgun recommended.",
    waves: [
      ["shield", "rifle", "rifle", "rusher"],
      ["shield", "heavy", "rifle", "sniper"],
      ["shield", "shield", "heavy", "rusher", "rusher", "rifle"],
    ],
  },
  {
    id: 3, name: "CONVOY", kicker: "MISSION 03", biome: "road", objective: "clear",
    brief: "Ambush a supply column on the ridge road. Technicals and drones will try to break through. LMG keeps their heads down.",
    waves: [
      ["technical", "rifle", "rifle", "drone"],
      ["technical", "drone", "drone", "heavy", "rusher"],
      ["technical", "technical", "sniper", "drone", "rifle"],
    ],
  },
  {
    id: 4, name: "NIGHT RAID", kicker: "MISSION 04", biome: "night", objective: "survive", surviveTime: 75,
    brief: "Hold the relay for 75 seconds. Snipers and drones hunt in the dark. Keep moving. Marksman rifle helps.",
    waves: [
      ["sniper", "drone", "rifle", "rifle"],
      ["sniper", "sniper", "drone", "heavy"],
      ["drone", "drone", "rusher", "rusher", "sniper", "shield"],
    ],
  },
  {
    id: 5, name: "CITADEL", kicker: "MISSION 05", biome: "citadel", objective: "boss",
    brief: "Break the citadel. Armor and a gunship hold the inner yard. Rockets crack tanks. Finish the heli to end the siege.",
    waves: [
      ["tank", "rifle", "rifle", "heavy"],
      ["technical", "technical", "drone", "sniper"],
      ["heli", "drone", "heavy", "shield"],
    ],
  },
];

export const SURVIVAL_POOL: EnemyKind[] = ["rifle", "rusher", "heavy", "sniper", "shield", "drone", "technical", "tank", "heli"];

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
}

export const UPGRADES: UpgradeDef[] = [
  { id: "hp", name: "TRAUMA PLATES", desc: "+25 max health" },
  { id: "armor", name: "CERAMIC INSERTS", desc: "+30 armor" },
  { id: "ammo", name: "AMMO BEARER", desc: "+40% reserve ammo" },
  { id: "nade", name: "FRAG POUCH", desc: "+2 grenades" },
  { id: "dash", name: "ASSAULT DRILL", desc: "Dash cooldown -25%" },
  { id: "dmg", name: "MATCH GRADE", desc: "+15% weapon damage" },
];
