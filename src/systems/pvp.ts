import type { WeaponId } from '../config';
import type { EnemyEntity, PlayerEntity } from '../entities/types';
import { emptyStatuses } from '../entities/types';

export interface PvpChampionDef {
  id: string;
  name: string;
  title: string;
  weapon: WeaponId;
  spriteKind: EnemyEntity['kind'];
  hp: number;
  speed: number;
  damage: number;
  range: number;
  desc: string;
}

export const PVP_CHAMPIONS: PvpChampionDef[] = [
  {
    id: 'champ_aldric',
    name: 'Ser Aldric',
    title: 'Parry-Knight',
    weapon: 'ashblade',
    spriteKind: 'vanguard',
    hp: 210,
    speed: 3.9,
    damage: 18,
    range: 1.9,
    desc: 'Disciplined Ashblade duelist who punishes greedy combos.',
  },
  {
    id: 'champ_nyx',
    name: 'Nyx',
    title: 'Cinder-Assassin',
    weapon: 'emberknives',
    spriteKind: 'flanker',
    hp: 175,
    speed: 4.8,
    damage: 16,
    range: 1.5,
    desc: 'Blazing flanker who dash-strafes and attacks from blind angles.',
  },
  {
    id: 'champ_orla',
    name: 'Orla',
    title: 'Storm-Slinger',
    weapon: 'stormsling',
    spriteKind: 'arbalest',
    hp: 170,
    speed: 4.2,
    damage: 17,
    range: 8.5,
    desc: 'Twin-stick kiting marksman—reflect her bolts with Perfect Parry!',
  },
  {
    id: 'champ_vex',
    name: 'Warden Vex',
    title: 'Frost-Halberdier',
    weapon: 'halberd',
    spriteKind: 'spectral',
    hp: 240,
    speed: 3.7,
    damage: 24,
    range: 2.35,
    desc: 'Heavy reach duelist with shattering polearm sweeps.',
  },
];

export interface PvpMatchState {
  active: boolean;
  mode: 'ai_duel' | 'local_pvp' | 'online_pvp';
  championId: string;
  round: number;
  maxRounds: number;
  scores: [number, number];
  savedPositions: Array<{ id: string; x: number; y: number }>;
}

export function spawnPvpChampion(champId: string, x: number, y: number): EnemyEntity {
  const c = PVP_CHAMPIONS.find((ch) => ch.id === champId) ?? PVP_CHAMPIONS[0];
  return {
    id: `pvp_bot_${c.id}`,
    kind: c.spriteKind,
    name: `${c.name}, ${c.title}`,
    isBoss: false,
    isPvpBot: true,
    pvpWeapon: c.weapon,
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    facingX: -1,
    facingY: 0,
    radius: 0.52,
    hp: c.hp,
    maxHp: c.hp,
    poise: 85,
    maxPoise: 85,
    speed: c.speed,
    damage: c.damage,
    attackRange: c.range,
    aggroRange: 30,
    squadId: 'pvp_ring',
    role: 'solo',
    flankSide: 1,
    aiState: 'idle',
    stateTimer: 0.4,
    attackCooldown: 0.6,
    attackType: c.weapon === 'stormsling' ? 'ranged' : 'melee',
    telegraphAngle: 0,
    telegraphX: x,
    telegraphY: y,
    telegraphRadius: c.range,
    phase: 1,
    hurtFlash: 0,
    status: emptyStatuses(),
    animTime: 0,
    team: 10,
    alertTimer: 99,
  };
}

export function setupPvpPositions(players: PlayerEntity[], mode: PvpMatchState['mode']): void {
  // Crucible Sparring Circle centered around (74, 71)
  const spots: Array<[number, number]> = [
    [71, 71],
    [77, 71],
    [74, 68],
    [74, 74],
  ];
  players.forEach((p, i) => {
    const [sx, sy] = spots[i % spots.length];
    p.x = sx;
    p.y = sy;
    p.hp = p.maxHp;
    p.stamina = p.maxStamina;
    p.energy = 60;
    p.state = 'idle';
    p.team = mode === 'ai_duel' ? 0 : i; // In Human PvP, each player gets their own team!
  });
}
