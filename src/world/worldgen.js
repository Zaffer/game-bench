// Handcrafted + Procedural Seamless Open World: "The Shattered Vale" (80x80 tiles, 5 interconnected biomes)
import { fbm2D, createRNG, dist, uid } from '../core/math.js';
import { ENEMY_TYPES, ELITE_AFFIXES } from '../data/enemies.js';

export const BIOMES = {
  havenbrook: { id: 'havenbrook', name: 'Havenbrook Sanctuary', bg: '#101420', tint: 'rgba(255, 200, 120, 0.04)', mood: 'town', level: 1 },
  woods:      { id: 'woods', name: 'Whispering Woods', bg: '#0e1714', tint: 'rgba(60, 140, 80, 0.05)', mood: 'explore', level: 2 },
  marsh:      { id: 'marsh', name: 'Moonwell Marsh', bg: '#0b141a', tint: 'rgba(40, 130, 140, 0.11)', mood: 'marsh', level: 3 },
  quarry:     { id: 'quarry', name: 'Ironridge Quarry', bg: '#171316', tint: 'rgba(130, 95, 70, 0.07)', mood: 'explore', level: 4 },
  spire:      { id: 'spire', name: 'The Sunken Spire', bg: '#180c14', tint: 'rgba(180, 45, 55, 0.12)', mood: 'combat', level: 6 },
  rift:       { id: 'rift', name: 'Ashen Rift', bg: '#120a1f', tint: 'rgba(130, 50, 210, 0.12)', mood: 'combat', level: 7 },
  arena:      { id: 'arena', name: 'Havenbrook Arena', bg: '#161020', tint: 'rgba(160, 80, 200, 0.08)', mood: 'boss', level: 5 },
};

export const SOLID_TILES = new Set(['water', 'marsh_water', 'lava']);

export function getBiomeAt(world, x, y) {
  if (world.id === 'rift') return BIOMES.rift;
  if (world.id === 'arena') return BIOMES.arena;
  if (x < 28 && y >= 22 && y <= 52) return BIOMES.havenbrook;
  if (x >= 56 && y >= 22 && y <= 54) return BIOMES.spire;
  if (y > 52) return BIOMES.marsh;
  if (y < 22) return BIOMES.quarry;
  return BIOMES.woods;
}

export function isTileWalkable(world, tx, ty, lanternOn = false) {
  if (tx < 1 || ty < 1 || tx >= world.w - 1 || ty >= world.h - 1) return false;
  const t = world.tiles[ty][tx];
  if (t === 'spectral_bridge') return !!lanternOn;
  if (SOLID_TILES.has(t)) return false;
  return true;
}

export function spawnEnemyInstance(typeId, x, y, worldId, levelScale = 1, isElite = false, rng = Math.random) {
  const base = ENEMY_TYPES[typeId] || ENEMY_TYPES.goblin;
  const mult = (1 + (levelScale - 1) * 0.22) * (isElite ? 1.65 : 1);
  const affix = isElite ? ELITE_AFFIXES[Math.floor(rng() * ELITE_AFFIXES.length)] : null;
  const maxHp = Math.round(base.hp * mult);
  return {
    id: uid('mob'),
    typeId: base.id,
    name: isElite ? `${affix.name} ${base.name}` : base.name,
    sprite: base.sprite,
    family: base.family,
    spectral: !!base.spectral,
    isBoss: !!base.isBoss,
    isFinalBoss: !!base.isFinalBoss,
    isElite,
    affix,
    worldId,
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    facingX: 1,
    hp: maxHp,
    maxHp,
    posture: base.isBoss ? 100 : 40,
    maxPosture: base.isBoss ? 100 : 40,
    atk: Math.round(base.atk * mult),
    def: Math.round(base.def * (1 + (levelScale - 1) * 0.15)),
    speed: base.speed * (affix?.id === 'swift' ? 1.28 : 1),
    range: base.range,
    aggro: base.aggro,
    xp: Math.round(base.xp * mult),
    gold: base.gold,
    weak: base.weak,
    attackStyle: base.attackStyle,
    windupDur: base.windup || 0.5,
    attackCd: 0.4,
    attackWindup: 0,
    attackParryable: true,
    attackTargetX: x,
    attackTargetY: y,
    pendingMove: null,
    specialCd: 3.5,
    phase: 1,
    staggerTimer: 0,
    hitFlash: 0,
    statuses: { burn: 0, chill: 0, shock: 0, poison: 0 },
    catchable: !!base.catchablePet && !base.isBoss,
    catchablePet: base.catchablePet || null,
    shardDrop: base.shardDrop || null,
    cardDrop: base.cardDrop || null,
    dead: false,
    respawnTimer: 0,
    level: levelScale,
  };
}

export function buildOverworld() {
  const W = 80;
  const H = 80;
  const rng = createRNG(20260420);
  const tiles = Array.from({ length: H }, () => Array(W).fill('grass'));

  const paintRect = (x0, y0, x1, y1, tile) => {
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
        tiles[y][x] = tile;
      }
    }
  };

  const paintDisc = (cx, cy, r, tile) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
        if (dist(x, y, cx, cy) <= r) tiles[y][x] = tile;
      }
    }
  };

  // Base biomes with organic noise borders
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = fbm2D(x * 0.08, y * 0.08, 77);
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) {
        tiles[y][x] = 'water';
      } else if (x >= 56 && y >= 22 && y <= 54) {
        tiles[y][x] = n > 0.55 ? 'spire_floor' : 'ash_stone';
      } else if (y > 52 + (n - 0.5) * 4) {
        tiles[y][x] = n < 0.34 ? 'marsh_water' : 'marsh';
      } else if (y < 22 + (n - 0.5) * 4) {
        tiles[y][x] = 'quarry';
      } else {
        tiles[y][x] = n > 0.62 ? 'grass_flower' : 'grass';
      }
    }
  }

  // Western Lake around Havenbrook + Secret Moonlit Isle (reachable via Spectral Bridge!)
  paintDisc(8, 49, 8.5, 'water');
  paintDisc(16, 56, 6.5, 'water');
  paintDisc(13, 56, 3.2, 'grass_flower'); // Secret Moonlit Isle!
  // River separating Havenbrook from Whispering Woods
  for (let y = 20; y <= 54; y++) {
    const rx = 27 + Math.round(Math.sin(y * 0.2) * 1.1);
    tiles[y][rx] = 'water';
    tiles[y][rx + 1] = 'water';
  }
  // Lava moat around Sunken Spire
  for (let y = 22; y <= 54; y++) {
    tiles[y][56] = 'lava';
    tiles[y][57] = 'lava';
  }

  // Havenbrook Sanctuary Cobblestone Square & Roads
  paintRect(10, 30, 22, 43, 'cobble');
  paintRect(13, 33, 19, 40, 'cobble');
  // Main East-West Highway from Havenbrook -> Whispering Woods -> Sunken Spire
  paintRect(16, 36, 70, 38, 'path');
  // Wooden Bridges
  paintRect(25, 36, 30, 38, 'bridge'); // Town -> Woods
  paintRect(55, 36, 59, 38, 'bridge'); // Woods -> Spire
  // North-South Roads (Quarry <-> Woods <-> Marsh)
  paintRect(37, 12, 39, 64, 'path');
  paintRect(38, 12, 52, 14, 'path'); // Quarry Boss road
  paintRect(38, 63, 51, 65, 'path'); // Marsh Boss road
  // Clear boss arenas cleanly
  paintDisc(49, 65, 6.5, 'marsh');
  paintDisc(50, 12, 6.5, 'quarry');
  paintDisc(70, 37, 7.5, 'spire_floor');
  // Clear Glade Brazier puzzle circle
  paintDisc(45, 36, 5.5, 'grass_flower');

  // Fishing Docks
  paintRect(8, 43, 10, 45, 'wood_dock');
  paintDisc(38, 46, 3.0, 'water');
  paintRect(36, 44, 37, 45, 'wood_dock');
  paintRect(31, 62, 33, 63, 'wood_dock');
  paintDisc(29, 64, 2.8, 'marsh_water');

  // Secret Spectral Bridges (only solid & visible when Lantern [L] is ON!)
  for (let y = 43; y <= 55; y++) {
    tiles[y][13] = 'spectral_bridge';
    tiles[y][14] = 'spectral_bridge';
  }
  // Spectral shortcut across Marsh bog
  for (let x = 40; x <= 45; x++) {
    tiles[60][x] = 'spectral_bridge';
  }

  // Props, Buildings, Shrines, Puzzles, Gatherables, Chests
  const props = [];
  const addProp = (p) => props.push({ id: uid('prop'), ...p });

  // Havenbrook Buildings
  addProp({ type: 'building', sprite: 'house_elder', x: 16, y: 31, solid: true, label: 'Elder Hall' });
  addProp({ type: 'building', sprite: 'house_forge', x: 11, y: 30, solid: true, label: 'Orin Forge' });
  addProp({ type: 'building', sprite: 'house_tavern', x: 21, y: 30, solid: true, label: 'Hearth Tavern' });
  addProp({ type: 'building', sprite: 'house_ranch', x: 20, y: 43, solid: true, label: 'Spirit Ranch' });

  // Wayshrines (Fast Travel + Heal + Save!)
  addProp({ type: 'shrine', shrineId: 'havenbrook', sprite: 'shrine', x: 16, y: 37, solid: false, label: 'Havenbrook Wayshrine', discovered: true });
  addProp({ type: 'shrine', shrineId: 'woods', sprite: 'shrine', x: 38, y: 36, solid: false, label: 'Glade Wayshrine', discovered: false });
  addProp({ type: 'shrine', shrineId: 'marsh', sprite: 'shrine', x: 36, y: 58, solid: false, label: 'Moonwell Wayshrine', discovered: false });
  addProp({ type: 'shrine', shrineId: 'quarry', sprite: 'shrine', x: 37, y: 15, solid: false, label: 'Ironridge Wayshrine', discovered: false });
  addProp({ type: 'shrine', shrineId: 'spire', sprite: 'shrine', x: 60, y: 37, solid: false, label: 'Spire Gate Wayshrine', discovered: false });

  // Endgame Ashen Rift Portal & Bastion Raid Bell in Havenbrook
  addProp({ type: 'portal', sprite: 'portal', x: 10, y: 40, solid: false, label: 'Ashen Rift Portal' });
  addProp({ type: 'raid_bell', sprite: 'raid_bell', x: 22, y: 37, solid: false, label: 'Homestead & Bastion Defense' });
  addProp({ type: 'signpost', sprite: 'signpost', x: 24, y: 35, solid: false, label: 'Read Signpost', text: 'EAST: Whispering Woods & Sunken Spire | NORTH: Ironridge Quarry | SOUTH: Moonwell Marsh | Ring the Bastion Bell for Base Defense Waves!' });

  // Fishing Spots
  addProp({ type: 'fishing', sprite: 'fishing_spot', x: 8, y: 45, solid: false, label: 'Go Fishing', biome: 'havenbrook' });
  addProp({ type: 'fishing', sprite: 'fishing_spot', x: 37, y: 46, solid: false, label: 'Go Fishing', biome: 'woods' });
  addProp({ type: 'fishing', sprite: 'fishing_spot', x: 31, y: 63, solid: false, label: 'Go Fishing', biome: 'marsh' });

  // Zelda-style Brazier Puzzle in Whispering Woods! (Light all 3 with Cinder Slash or [E]!)
  addProp({ type: 'brazier', puzzleId: 'woods_braziers', sprite: 'brazier_off', x: 43, y: 32, lit: false, label: 'Unlit Brazier (Fire / E)' });
  addProp({ type: 'brazier', puzzleId: 'woods_braziers', sprite: 'brazier_off', x: 48, y: 36, lit: false, label: 'Unlit Brazier (Fire / E)' });
  addProp({ type: 'brazier', puzzleId: 'woods_braziers', sprite: 'brazier_off', x: 43, y: 40, lit: false, label: 'Unlit Brazier (Fire / E)' });

  // Treasure Chests (some hidden in Spectral Veil!)
  addProp({ type: 'chest', sprite: 'chest_closed', x: 13, y: 56, opened: false, hidden: true, rarity: 'legendary', card: 'astral_lantern', label: 'Spectral Treasure Chest' });
  addProp({ type: 'chest', sprite: 'chest_closed', x: 34, y: 29, opened: false, rarity: 'rare', card: 'glade_ranger', label: 'Glade Chest' });
  addProp({ type: 'chest', sprite: 'chest_closed', x: 52, y: 60, opened: false, hidden: true, rarity: 'rare', label: 'Veilbound Marsh Chest' });
  addProp({ type: 'chest', sprite: 'chest_closed', x: 45, y: 9, opened: false, rarity: 'rare', card: 'iron_golem', label: 'Quarry Cache' });
  addProp({ type: 'chest', sprite: 'chest_closed', x: 63, y: 31, opened: false, rarity: 'legendary', label: 'Spire Reliquary' });

  // Gatherable Herbs & Ore Veins (non-adrenaline crafting loop!)
  const gatherSpots = [
    ['herb', 'emberroot', 31, 33], ['herb', 'emberroot', 34, 41], ['herb', 'emberroot', 47, 29],
    ['herb', 'moonpetal', 32, 57], ['herb', 'moonpetal', 42, 62], ['herb', 'moonpetal', 29, 68],
    ['ore_iron', 'iron_ore', 32, 18], ['ore_iron', 'iron_ore', 41, 16], ['ore_iron', 'iron_ore', 33, 12],
    ['ore_mythril', 'mythril_ore', 46, 15], ['ore_mythril', 'mythril_ore', 53, 16], ['ore_mythril', 'mythril_ore', 64, 42],
  ];
  for (const [spr, mat, gx, gy] of gatherSpots) {
    addProp({
      type: 'gather', sprite: spr, mat, x: gx, y: gy,
      label: mat.includes('ore') ? 'Mine Ore' : 'Gather Herb',
      respawnAt: 0,
    });
  }

  // Breakable Pots & Cuttable Bushes (Zelda juice!)
  for (let i = 0; i < 18; i++) {
    const px = Math.floor(30 + rng() * 22);
    const py = Math.floor(24 + rng() * 26);
    if (tiles[py][px] === 'grass' && dist(px, py, 38, 36) > 3 && dist(px, py, 45, 36) > 4) {
      addProp({ type: 'destructible', sprite: i % 2 === 0 ? 'bush' : 'pot', x: px, y: py, hp: 1 });
    }
  }

  // Decorative Trees & Rocks (avoiding roads & town center)
  for (let i = 0; i < 150; i++) {
    const tx = Math.floor(3 + rng() * (W - 6));
    const ty = Math.floor(3 + rng() * (H - 6));
    const t = tiles[ty][tx];
    if (['path', 'cobble', 'bridge', 'wood_dock', 'water', 'marsh_water', 'lava', 'spectral_bridge'].includes(t)) continue;
    if (dist(tx, ty, 16, 36) < 9 || dist(tx, ty, 38, 36) < 4 || dist(tx, ty, 45, 36) < 6) continue;
    if (dist(tx, ty, 49, 65) < 7 || dist(tx, ty, 50, 12) < 7 || dist(tx, ty, 70, 37) < 8) continue;
    if (props.some((p) => dist(p.x, p.y, tx, ty) < 2.2)) continue;

    let sprite = 'tree_oak';
    if (t === 'quarry') sprite = rng() < 0.7 ? 'rock' : 'pillar';
    else if (t === 'marsh') sprite = rng() < 0.65 ? 'tree_pine' : 'tree_dead';
    else if (t === 'ash_stone' || t === 'spire_floor') sprite = rng() < 0.55 ? 'pillar' : 'tree_dead';
    else sprite = rng() < 0.7 ? 'tree_oak' : 'tree_pine';

    addProp({ type: 'decor', sprite, x: tx, y: ty, solid: true });
  }

  // Town NPCs in Havenbrook
  const npcs = [
    { id: 'elder_rowan', name: 'Elder Rowan', sprite: 'npc_elder', x: 16, y: 34, marker: '!', actionLabel: 'Talk' },
    { id: 'smith_orin', name: 'Orin (Forge)', sprite: 'npc_smith', x: 12, y: 33, marker: '⚒', actionLabel: 'Forge' },
    { id: 'alchemist_lyra', name: 'Lyra (Alchemy)', sprite: 'npc_alchemist', x: 13, y: 40, marker: '⚗', actionLabel: 'Alchemy' },
    { id: 'rancher_pip', name: 'Pip (Pet Ranch)', sprite: 'npc_rancher', x: 19, y: 41, marker: '🐾', actionLabel: 'Pet Ranch' },
    { id: 'barkeep_mira', name: 'Mira (Cards)', sprite: 'npc_barkeep', x: 20, y: 33, marker: '🃏', actionLabel: 'Card Game' },
    { id: 'arena_kael', name: 'Kael (Arena/MP)', sprite: 'npc_champion', x: 11, y: 37, marker: '⚔', actionLabel: 'Arena / Co-op' },
  ];

  // Initial World Enemies across all combat biomes
  const enemies = [];
  const addMob = (typeId, x, y, lvl, elite = false) => {
    enemies.push(spawnEnemyInstance(typeId, x, y, 'overworld', lvl, elite, rng));
  };

  // Whispering Woods (Levels 1-2)
  addMob('goblin', 33, 35, 1);
  addMob('goblin', 34, 39, 1);
  addMob('wolf', 36, 32, 1);
  addMob('wolf', 41, 41, 2);
  addMob('goblin', 42, 29, 2);
  addMob('wolf', 48, 31, 2, true); // Elite Pack Alpha!
  addMob('goblin', 50, 42, 2);

  // Moonwell Marsh (Levels 3-4) + Mini-Boss Oakhart
  addMob('slime', 33, 56, 3);
  addMob('slime', 40, 58, 3);
  addMob('wraith', 39, 64, 3);
  addMob('wraith', 45, 57, 4, true);
  addMob('slime', 43, 68, 3);
  addMob('mire_stag', 49, 65, 4, false); // MINI-BOSS 1

  // Ironridge Quarry (Levels 4-5) + Mini-Boss Varkos
  addMob('bandit', 34, 17, 4);
  addMob('bandit', 41, 14, 4);
  addMob('golem', 43, 18, 5);
  addMob('bandit', 44, 11, 5, true);
  addMob('golem', 33, 10, 4);
  addMob('varkos', 50, 12, 5, false); // MINI-BOSS 2

  // The Sunken Spire (Levels 6-7) + Final Boss Malakor
  addMob('cultist', 62, 34, 6);
  addMob('cultist', 63, 40, 6);
  addMob('wraith', 65, 36, 6, true);
  addMob('golem', 66, 42, 6);
  addMob('malakor', 70, 37, 7, false); // FINAL CHAPTER BOSS!

  return {
    id: 'overworld',
    name: 'The Shattered Vale',
    w: W,
    h: H,
    tiles,
    props,
    npcs,
    initialEnemies: enemies,
    spawnX: 16,
    spawnY: 38,
  };
}
