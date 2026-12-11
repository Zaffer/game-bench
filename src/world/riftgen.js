// Procedural Roguelike Endgame Dungeons ("Ashen Rifts") + PvP Duel Arena Builder
import { createRNG, dist, pick, uid } from '../core/math.js';
import { spawnEnemyInstance } from './worldgen.js';

export const RIFT_MODIFIERS = [
  { id: 'frenzy', name: 'Bloodlust', desc: 'All enemies move 15% faster, +35% Loot & XP.' },
  { id: 'volatile', name: 'Ember Surge', desc: 'More Elites & Explosive drops, +50% Gold.' },
  { id: 'spectral', name: 'Veil Thinning', desc: 'Spectral chests appear in the Rift—use your Lantern [L]!' },
  { id: 'bountiful', name: 'Gilded Vault', desc: 'Extra Treasure Chests & guaranteed Rare+ Boss drop.' },
];

export function buildRiftWorld(tier = 1, seed = Date.now()) {
  const W = 38;
  const H = 38;
  const rng = createRNG(seed + tier * 997);
  const tiles = Array.from({ length: H }, () => Array(W).fill('lava'));

  // Carve 4 connected procedural chambers + central crossroads
  const rooms = [
    { cx: 8, cy: 19, rx: 5, ry: 5 },  // Entrance
    { cx: 19, cy: 19, rx: 6, ry: 6 }, // Central Hall
    { cx: 19, cy: 8, rx: 5, ry: 4 },  // North Shrine Room
    { cx: 19, cy: 30, rx: 5, ry: 4 }, // South Vault
    { cx: 30, cy: 19, rx: 6, ry: 6 }, // Rift Guardian Sanctum
  ];

  const carve = (x0, y0, x1, y1, tile = 'rift_floor') => {
    for (let y = Math.max(1, y0); y <= Math.min(H - 2, y1); y++) {
      for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) {
        tiles[y][x] = tile;
      }
    }
  };

  for (const r of rooms) {
    carve(r.cx - r.rx, r.cy - r.ry, r.cx + r.rx, r.cy + r.ry, 'rift_floor');
  }
  // Wide corridors
  carve(8, 17, 30, 21, 'ash_stone');
  carve(17, 8, 21, 30, 'ash_stone');

  const modifier = pick(RIFT_MODIFIERS, rng);
  const props = [
    { id: uid('prop'), type: 'portal', sprite: 'portal', x: 6, y: 19, label: 'Return to Havenbrook', action: 'exit_rift' },
    { id: uid('prop'), type: 'shrine', sprite: 'shrine', x: 19, y: 7, label: 'Rift Blessing Shrine', discovered: true },
    { id: uid('prop'), type: 'chest', sprite: 'chest_closed', x: 19, y: 31, opened: false, rarity: tier >= 3 ? 'legendary' : 'rare', label: 'Rift Vault Chest' },
    { id: uid('prop'), type: 'chest', sprite: 'chest_closed', x: 19, y: 19, opened: false, hidden: true, rarity: 'legendary', label: 'Spectral Rift Cache' },
  ];

  const pool = ['goblin', 'wolf', 'slime', 'wraith', 'bandit', 'golem', 'cultist'];
  const level = 4 + tier * 2;
  const enemies = [];

  // Populate central, north, south rooms
  const packSpots = [
    [17, 17], [21, 18], [19, 21],
    [18, 9], [21, 9],
    [17, 29], [21, 30],
  ];
  for (let i = 0; i < packSpots.length; i++) {
    const [ex, ey] = packSpots[i];
    const elite = i % 3 === 0 || (modifier.id === 'volatile' && i % 2 === 0);
    const mob = spawnEnemyInstance(pick(pool, rng), ex, ey, 'rift', level, elite, rng);
    if (modifier.id === 'frenzy') mob.speed *= 1.15;
    enemies.push(mob);
  }

  // Rift Guardian Boss in Eastern Sanctum
  const bossType = tier % 3 === 0 ? 'malakor' : tier % 2 === 0 ? 'varkos' : 'mire_stag';
  const guardian = spawnEnemyInstance(bossType, 30, 19, 'rift', level + 1, false, rng);
  guardian.name = `Rift Tier ${tier} ${guardian.name}`;
  guardian.isRiftGuardian = true;
  guardian.riftTier = tier;
  enemies.push(guardian);

  return {
    id: 'rift',
    name: `Ashen Rift — Tier ${tier} (${modifier.name})`,
    tier,
    modifier,
    w: W,
    h: H,
    tiles,
    props,
    npcs: [],
    initialEnemies: enemies,
    spawnX: 8,
    spawnY: 19,
  };
}

export function buildArenaWorld(playerLevel = 3) {
  const W = 24;
  const H = 24;
  const tiles = Array.from({ length: H }, () => Array(W).fill('ash_stone'));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (dist(x, y, 12, 12) > 9.5) tiles[y][x] = 'lava';
      else if (dist(x, y, 12, 12) < 7.5) tiles[y][x] = 'cobble';
    }
  }
  const props = [
    { id: uid('prop'), type: 'portal', sprite: 'portal', x: 6, y: 12, label: 'Leave Arena', action: 'exit_rift' },
    { id: uid('prop'), type: 'pillar', sprite: 'pillar', x: 9, y: 9, solid: true },
    { id: uid('prop'), type: 'pillar', sprite: 'pillar', x: 15, y: 9, solid: true },
    { id: uid('prop'), type: 'pillar', sprite: 'pillar', x: 9, y: 15, solid: true },
    { id: uid('prop'), type: 'pillar', sprite: 'pillar', x: 15, y: 15, solid: true },
  ];
  const champ = spawnEnemyInstance('pvp_shadow', 16, 12, 'arena', Math.max(2, playerLevel), false);
  champ.isArenaChampion = true;

  return {
    id: 'arena',
    name: 'Havenbrook Duel Arena',
    w: W,
    h: H,
    tiles,
    props,
    npcs: [],
    initialEnemies: [champ],
    spawnX: 8,
    spawnY: 12,
  };
}
