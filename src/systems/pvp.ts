import type { WeaponId } from '../config';
import type { EnemyEntity, PlayerEntity } from '../entities/types';
import { emptyStatuses } from '../entities/types';
import { createEnemy, CRUCIBLE_CENTER } from '../world/worldGen';

export type PvpModifierId = 'standard' | 'oil_chaos' | 'sekiro_parry';

export const PVP_MODIFIERS: Array<{ id: PvpModifierId; name: string; desc: string }> = [
  { id: 'standard', name: 'Standard Ring', desc: 'Balanced Crucible Stone Ring (2 Oil Kegs & Cover Pillars).' },
  { id: 'oil_chaos', name: '🔥 Oil Keg Chaos', desc: '6 volatile Oil Barrels packed into the arena for explosive chain blasts!' },
  { id: 'sekiro_parry', name: '⚔ Sekiro Parry Duel', desc: '2× Posture Break & 1.6× Riposte damage — pure steel precision!' },
];

export const BOSS_RUSH_ORDER: Array<{ kind: EnemyEntity['kind']; label: string }> = [
  { kind: 'boss_matriarch', label: 'Mire-Matriarch' },
  { kind: 'boss_vaelen', label: 'Captain Vaelen' },
  { kind: 'boss_revenant', label: 'Barrow Revenant' },
  { kind: 'boss_vesper', label: 'Vesper, Cinder-Architect' },
];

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
    desc: 'Shield-guarding Ashblade duelist who punishes greedy frontal combos.',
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
    desc: 'Blazing flanker who dash-evades, drops oil slicks & strikes blind angles.',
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
    desc: 'Twin-stick kiting marksman who unleashes 3-bolt Tempest volleys!',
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
    desc: 'Heavy reach duelist with shattering Frost Earthshaker slams.',
  },
];

export interface PvpMatchState {
  active: boolean;
  mode: 'ai_duel' | 'local_pvp' | 'online_pvp' | 'boss_rush';
  modifier: PvpModifierId;
  championId: string;
  round: number;
  maxRounds: number;
  countdown: number; // 3-2-1-FIGHT crisp round opener!
  suddenDeathTimer: number;
  bossRushStage?: number;
  bossRushTime?: number;
  scores: number[];
  savedPositions: Array<{ id: string; x: number; y: number }>;
}

export function getBossRushMedal(secs: number): { label: string; color: string; tier: 'gold' | 'silver' | 'bronze' | 'clear' } {
  if (secs <= 90) return { label: '🥇 GOLD PAR (<1:30)', color: '#ffe27a', tier: 'gold' };
  if (secs <= 135) return { label: '🥈 SILVER PAR (<2:15)', color: '#d7e2f0', tier: 'silver' };
  if (secs <= 210) return { label: '🥉 BRONZE PAR (<3:30)', color: '#e0a26b', tier: 'bronze' };
  return { label: '★ CLEARED', color: '#93ba6a', tier: 'clear' };
}

export function spawnBossRushBoss(stageIndex: number): EnemyEntity {
  const entry = BOSS_RUSH_ORDER[stageIndex % BOSS_RUSH_ORDER.length];
  // NEVER set isRift=true here (decoupled cleanly via !e.isPvpBot so Boss Rush never triggers Ashen Rift completion or Rift Boon Drafts!)
  const boss = createEnemy(entry.kind, CRUCIBLE_CENTER.x + 3.4, CRUCIBLE_CENTER.y, 'pvp_boss_rush', { scale: 0.92, isRift: false });
  boss.id = `boss_rush_${stageIndex}_${entry.kind}`;
  boss.isPvpBot = true;
  boss.isRift = false;
  boss.name = `Trial ${stageIndex + 1}/4: ${entry.label}`;
  boss.team = 10;
  boss.alertTimer = 99;
  return boss;
}

export function spawnPvpChampion(champId: string, slotSuffix = 0): EnemyEntity {
  const c = PVP_CHAMPIONS.find((ch) => ch.id === champId) ?? PVP_CHAMPIONS[0];
  const x = CRUCIBLE_CENTER.x + 3.5;
  const y = CRUCIBLE_CENTER.y;
  return {
    id: `pvp_bot_${c.id}_${slotSuffix}`,
    kind: c.spriteKind,
    customSprite: `enemy_${c.id}`,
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
    radius: 0.5,
    hp: c.hp,
    maxHp: c.hp,
    poise: 85,
    maxPoise: 85,
    speed: c.speed,
    damage: c.damage,
    attackRange: c.range,
    aggroRange: 25,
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

// Spawn combatants cleanly inside the enclosed stone Crucible Ring (FIXES P2 vs AI Champion overlap!)
export function setupPvpPositions(players: PlayerEntity[], mode: PvpMatchState['mode']): void {
  const cx = CRUCIBLE_CENTER.x;
  const cy = CRUCIBLE_CENTER.y;
  const spots: Array<[number, number]> =
    mode === 'ai_duel' || mode === 'boss_rush'
      ? [
          [cx - 3.6, cy - 1.2],
          [cx - 3.6, cy + 1.4],
          [cx - 2.2, cy - 3.0],
          [cx - 2.2, cy + 3.0],
        ]
      : [
          [cx - 3.8, cy],
          [cx + 3.8, cy],
          [cx, cy - 3.8],
          [cx, cy + 3.8],
        ];
  players.forEach((p, i) => {
    const [sx, sy] = spots[i % spots.length];
    p.x = sx;
    p.y = sy;
    p.hp = p.maxHp;
    p.stamina = p.maxStamina;
    p.energy = 60;
    p.state = 'idle';
    p.invulnTimer = 0.6;
    p.team = mode === 'ai_duel' || mode === 'boss_rush' ? 0 : i;
  });
}
