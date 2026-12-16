import { WORLD_SIZE } from '../config';
import { dist, SeededRNG } from '../core/math';
import type {
  BiomeId,
  DefenseNode,
  EnemyEntity,
  EnemyKind,
  FarmPlot,
  NPCEntity,
  SquadRole,
  TileKind,
  WorldProp,
} from '../entities/types';
import { emptyStatuses } from '../entities/types';

export interface WorldLandmark {
  id: string;
  name: string;
  biome: BiomeId;
  x: number;
  y: number;
  desc: string;
  smokeColor?: string;
}

export interface GeneratedWorld {
  size: number;
  tiles: TileKind[];
  tileVariant: Uint8Array;
  biomes: BiomeId[];
  props: WorldProp[];
  npcs: NPCEntity[];
  farmPlots: FarmPlot[];
  defenseNodes: DefenseNode[];
  enemies: EnemyEntity[];
  landmarks: WorldLandmark[];
}

export const LANDMARKS: WorldLandmark[] = [
  {
    id: 'oakhaven',
    name: 'Oakhaven Outpost',
    biome: 'oakhaven',
    x: 64,
    y: 64,
    desc: 'Your frontier homestead. Warm Hearthfire, Bram’s Forge, farm plots, Beast Pen, Sigil-Board & perimeter defenses.',
    smokeColor: '#ffa84c',
  },
  {
    id: 'birchwoods',
    name: 'Amber Crossroads',
    biome: 'birchwoods',
    x: 64,
    y: 92,
    desc: 'Golden autumn birchwoods crisscrossed by mossy trails, wild berry groves, puddles, and hunting Ash-Hounds.',
  },
  {
    id: 'mill',
    name: 'The Flooded Mill',
    biome: 'mill',
    x: 24,
    y: 26,
    desc: 'Cinder-silt clogs the aqueduct sluices. Turn the 3 valves or shatter the dam and slay the Mire-Matriarch.',
    smokeColor: '#8cd962',
  },
  {
    id: 'thornwatch',
    name: 'Thornwatch Bastion',
    biome: 'thornwatch',
    x: 102,
    y: 26,
    desc: 'Iron-Covenant deserters hold the hilltop watchkeep. Defeat Captain Vaelen and light the Highland Signal-Fire.',
    smokeColor: '#eb4b55',
  },
  {
    id: 'barrow',
    name: 'The Whispering Barrow',
    biome: 'barrow',
    x: 24,
    y: 102,
    desc: 'Ancient stone circle & Rift Obelisk. Ignite the 3 Ward Braziers to awaken the Barrow Revenant.',
    smokeColor: '#78d5f5',
  },
  {
    id: 'kiln',
    name: 'The Sunken Kiln',
    biome: 'kiln',
    x: 106,
    y: 88,
    desc: 'Scorched caldera where Architect Vesper cracked the Furnace-Heart. Approach when ready for the climax.',
    smokeColor: '#c76bff',
  },
];

let enemySeq = 1;

export function createEnemy(
  kind: EnemyKind,
  x: number,
  y: number,
  squadId: string,
  opts?: { isRaider?: boolean; isRift?: boolean; scale?: number }
): EnemyEntity {
  const sc = opts?.scale ?? 1;
  const defs: Record<
    EnemyKind,
    { name: string; hp: number; poise: number; speed: number; dmg: number; range: number; aggro: number; radius: number; role: SquadRole; boss?: boolean; wild?: boolean }
  > = {
    hound: { name: 'Ash-Hound', hp: 58, poise: 40, speed: 3.7, dmg: 12, range: 1.35, aggro: 11, radius: 0.45, role: 'flanker' },
    mire: { name: 'Mire-Stalker', hp: 78, poise: 55, speed: 2.5, dmg: 15, range: 1.5, aggro: 10, radius: 0.5, role: 'vanguard' },
    vanguard: { name: 'Covenant Vanguard', hp: 115, poise: 95, speed: 2.35, dmg: 18, range: 1.7, aggro: 12, radius: 0.55, role: 'vanguard' },
    flanker: { name: 'Covenant Flanker', hp: 72, poise: 45, speed: 3.9, dmg: 14, range: 1.35, aggro: 12, radius: 0.45, role: 'flanker' },
    arbalest: { name: 'Covenant Arbalest', hp: 66, poise: 38, speed: 2.6, dmg: 16, range: 7.5, aggro: 13, radius: 0.45, role: 'marksman' },
    acolyte: { name: 'Cinder-Acolyte', hp: 82, poise: 48, speed: 2.45, dmg: 16, range: 6.8, aggro: 12, radius: 0.48, role: 'caller' },
    brute: { name: 'Thorn-Brute', hp: 185, poise: 145, speed: 1.95, dmg: 28, range: 2.1, aggro: 11, radius: 0.72, role: 'vanguard' },
    spectral: { name: 'Spectral Warden', hp: 130, poise: 90, speed: 2.8, dmg: 22, range: 1.9, aggro: 12, radius: 0.55, role: 'vanguard' },
    stag: { name: 'Birch Stag', hp: 48, poise: 30, speed: 4.1, dmg: 6, range: 1.2, aggro: 7, radius: 0.45, role: 'wildlife', wild: true },
    boss_matriarch: {
      name: 'Mire-Matriarch',
      hp: 460,
      poise: 170,
      speed: 2.4,
      dmg: 26,
      range: 2.4,
      aggro: 15,
      radius: 0.95,
      role: 'solo',
      boss: true,
    },
    boss_vaelen: {
      name: 'Captain Vaelen',
      hp: 520,
      poise: 185,
      speed: 3.1,
      dmg: 28,
      range: 2.3,
      aggro: 15,
      radius: 0.8,
      role: 'solo',
      boss: true,
    },
    boss_revenant: {
      name: 'Barrow Revenant',
      hp: 560,
      poise: 195,
      speed: 2.85,
      dmg: 30,
      range: 2.5,
      aggro: 15,
      radius: 0.85,
      role: 'solo',
      boss: true,
    },
    boss_vesper: {
      name: 'Vesper, Cinder-Architect',
      hp: 760,
      poise: 240,
      speed: 3.05,
      dmg: 34,
      range: 2.6,
      aggro: 17,
      radius: 0.95,
      role: 'solo',
      boss: true,
    },
  };

  const d = defs[kind];
  return {
    id: `en_${kind}_${enemySeq++}`,
    kind,
    name: d.name,
    isBoss: Boolean(d.boss),
    isWildlife: Boolean(d.wild),
    isRaider: Boolean(opts?.isRaider),
    isRift: Boolean(opts?.isRift),
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    facingX: 1,
    facingY: 0,
    radius: d.radius,
    hp: Math.round(d.hp * sc),
    maxHp: Math.round(d.hp * sc),
    poise: d.poise,
    maxPoise: d.poise,
    speed: d.speed,
    damage: Math.round(d.dmg * sc),
    attackRange: d.range,
    aggroRange: d.aggro,
    squadId,
    role: d.role,
    flankSide: enemySeq % 2 === 0 ? 1 : -1,
    aiState: 'idle',
    stateTimer: 0.4 + (enemySeq % 5) * 0.18,
    attackCooldown: 0.5,
    attackType: d.role === 'marksman' ? 'ranged' : d.role === 'caller' ? 'aoe' : 'melee',
    telegraphAngle: 0,
    telegraphX: x,
    telegraphY: y,
    telegraphRadius: 1.5,
    phase: 1,
    hurtFlash: 0,
    status: emptyStatuses(),
    animTime: (enemySeq * 0.37) % 10,
    team: d.wild ? 2 : 1,
    alertTimer: 0,
  };
}

export function getBiomeAt(x: number, y: number): BiomeId {
  if (dist(x, y, 64, 64) < 17) return 'oakhaven';
  if (dist(x, y, 24, 26) < 26) return 'mill';
  if (dist(x, y, 102, 26) < 26) return 'thornwatch';
  if (dist(x, y, 24, 102) < 25) return 'barrow';
  if (dist(x, y, 106, 88) < 27) return 'kiln';
  return 'birchwoods';
}

export function isTileWalkable(t: TileKind): boolean {
  return t !== 'wall' && t !== 'palisade';
}

export function generateWorld(seed = 20261215): GeneratedWorld {
  const rng = new SeededRNG(seed);
  const size = WORLD_SIZE;
  const tiles: TileKind[] = new Array(size * size).fill('grass');
  const tileVariant = new Uint8Array(size * size);
  const biomes: BiomeId[] = new Array(size * size).fill('birchwoods');
  const props: WorldProp[] = [];
  const farmPlots: FarmPlot[] = [];
  const defenseNodes: DefenseNode[] = [];
  const enemies: EnemyEntity[] = [];

  const idx = (x: number, y: number) => y * size + x;
  const setTile = (x: number, y: number, t: TileKind) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    tiles[idx(x, y)] = t;
  };

  // 1. Base biome terrain & organic noise
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = idx(x, y);
      const b = getBiomeAt(x, y);
      biomes[i] = b;
      const n = Math.sin(x * 0.19) * Math.cos(y * 0.17) + Math.sin((x + y) * 0.11) * 0.5;
      tileVariant[i] = Math.floor(rng.next() * 4);

      if (x <= 2 || y <= 2 || x >= size - 3 || y >= size - 3) {
        tiles[i] = 'wall';
        continue;
      }

      if (b === 'oakhaven') {
        const d = dist(x, y, 64, 64);
        tiles[i] = d < 8.5 ? 'cobble' : d < 14.5 ? 'grass' : 'autumn';
      } else if (b === 'mill') {
        const d = dist(x, y, 24, 26);
        if (d < 15 && n > 0.25) tiles[i] = 'mire';
        else if (n < -0.35) tiles[i] = 'mud';
        else tiles[i] = 'grass';
      } else if (b === 'thornwatch') {
        const d = dist(x, y, 102, 26);
        tiles[i] = d < 11 ? 'cobble' : n > -0.1 ? 'crag' : 'autumn';
      } else if (b === 'barrow') {
        const d = dist(x, y, 24, 102);
        tiles[i] = d < 11 ? 'barrow' : n > 0.15 ? 'crag' : 'grass';
      } else if (b === 'kiln') {
        const d = dist(x, y, 106, 88);
        if (d < 14 && Math.abs(Math.sin(x * 0.45 + y * 0.35)) < 0.2) tiles[i] = 'magma';
        else tiles[i] = 'basalt';
      } else {
        // Amber Birchwoods with organic shallow puddles & golden autumn clearings
        if (n > 0.92 && dist(x, y, 64, 64) > 20) tiles[i] = 'water';
        else if (n > 0.15) tiles[i] = 'autumn';
        else tiles[i] = 'grass';
      }
    }
  }

  // 2. Carve organic diegetic roads connecting Oakhaven to all 4 major landmarks + Crossroads
  const carveRoad = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.ceil(dist(x0, y0, x1, y1) * 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const wobble = Math.sin(t * Math.PI * 3) * 2.2;
      const rx = Math.round(x0 + (x1 - x0) * t + wobble);
      const ry = Math.round(y0 + (y1 - y0) * t - wobble * 0.5);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = rx + dx;
          const ty = ry + dy;
          if (tx <= 3 || ty <= 3 || tx >= size - 4 || ty >= size - 4) continue;
          const cur = tiles[idx(tx, ty)];
          if (cur === 'water' || cur === 'mire') setTile(tx, ty, 'bridge');
          else if (cur !== 'cobble' && cur !== 'barrow') setTile(tx, ty, 'road');
        }
      }
    }
  };

  carveRoad(64, 64, 24, 26); // To Flooded Mill
  carveRoad(64, 64, 102, 26); // To Thornwatch Bastion
  carveRoad(64, 64, 24, 102); // To Whispering Barrow
  carveRoad(64, 64, 106, 88); // To Sunken Kiln
  carveRoad(64, 64, 64, 98); // South Amber Crossroads

  // 3. Oakhaven Outpost Layout (Center 64,64)
  // Great Hearthfire right at (64,64)
  props.push({
    id: 'oakhaven_hearth',
    kind: 'hearth',
    x: 64,
    y: 64,
    solid: true,
    radius: 1.15,
    interactable: 'hearth',
    label: 'Oakhaven Hearthfire (Rest / Save / Siege)',
  });

  // Cottages & Forge Workshop
  props.push(
    { id: 'cottage_forge', kind: 'cottage', x: 58, y: 58, solid: true, radius: 1.6 },
    { id: 'cottage_tavern', kind: 'cottage', x: 70, y: 58, solid: true, radius: 1.6 },
    { id: 'oakhaven_anvil', kind: 'anvil', x: 59.5, y: 61.5, solid: true, radius: 0.7, interactable: 'forge', label: 'Bram’s Forge' },
    { id: 'oakhaven_kettle', kind: 'kettle', x: 68.5, y: 61.5, solid: true, radius: 0.7, interactable: 'cook', label: 'Hearth Kettle (Cook & Oils)' },
    { id: 'oakhaven_sign', kind: 'signpost', x: 64, y: 74, solid: true, radius: 0.4, interactable: 'map', label: 'Valley Signpost (NW Mill · NE Bastion · SW Barrow · E Kiln)' }
  );

  // 8 Tilled Farm Plots (West of Hearth)
  let plotId = 1;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const fx = 53 + col * 2;
      const fy = 66 + row * 2;
      setTile(fx, fy, 'soil_dry');
      farmPlots.push({
        id: `plot_${plotId++}`,
        x: fx + 0.5,
        y: fy + 0.5,
        crop: plotId <= 3 ? 'sunberry' : null,
        growth: plotId <= 3 ? 0.85 : 0,
        watered: false,
      });
    }
  }

  // 10 Tactical Defense Build Nodes around Oakhaven's perimeter approaches!
  const defCoords: Array<[number, number, DefenseNode['kind']]> = [
    [64, 51, 'watchtower'], // Starter free watchtower guarding north road!
    [56, 53, null],
    [72, 53, null],
    [51, 61, null],
    [77, 61, 'barricade'], // Starter barricade guarding east Kiln approach!
    [51, 70, null],
    [77, 70, null],
    [58, 76, null],
    [70, 76, null],
    [64, 78, null],
  ];
  defCoords.forEach(([dx, dy, starter], i) => {
    defenseNodes.push({
      id: `def_node_${i + 1}`,
      x: dx + 0.5,
      y: dy + 0.5,
      kind: starter,
      hp: starter ? 140 : 0,
      maxHp: 140,
      cooldown: 0,
      level: 1,
    });
  });

  // Memorable Minimal-Dialogue NPCs in Oakhaven
  const npcs: NPCEntity[] = [
    {
      id: 'npc_bram',
      sprite: 'bram',
      name: 'Bram',
      role: 'One-Eyed Smith',
      x: 58.2,
      y: 62.6,
      action: 'forge',
      cardDifficulty: 2,
      lines: [
        'Steel sings true when the hearth burns high. Bring iron or boss-embers—I’ll temper your edge.',
        'Saw a stray moss-toad by my bellows earlier. Left it half my jerky. Don’t tell Mira.',
      ],
    },
    {
      id: 'npc_mira',
      sprite: 'mira',
      name: 'Mira',
      role: 'Valley Cartographer',
      x: 69.8,
      y: 62.6,
      action: 'map',
      cardDifficulty: 2,
      lines: [
        'Three plumes on the horizon: green silt at the Mill, red flares at Thornwatch, cold hum at the Barrow.',
        'Forget errands. Follow the smoke, read the stones, and watch how the Kiln answers.',
      ],
    },
    {
      id: 'npc_orin',
      sprite: 'orin',
      name: 'Old Orin',
      role: 'Hearth-Keeper & Sigil Master',
      x: 68.5,
      y: 66.5,
      action: 'cards',
      cardDifficulty: 1,
      lines: [
        'A quiet round of Sigil-Board steadies a shaking hand. Win a slate, or distill spares into ember-dust.',
        'The Crucible Ring south-east is open too—spar with a friend or test your parry on my iron wardens.',
      ],
    },
    {
      id: 'npc_pip',
      sprite: 'pip',
      name: 'Pip',
      role: 'Lantern-Child & Beast Friend',
      x: 59.5,
      y: 69.2,
      action: 'pets',
      cardDifficulty: 1,
      lines: [
        'Your Ember-Fox loves sun-berries! Press [C] to pet it—and train with me when you want it to grow big!',
        'Heard a Lantern-Owl hooting trapped up at Thornwatch Keep...',
      ],
    },
  ];

  // Crucible PvP Sparring Circle Marker (SE edge of Oakhaven)
  props.push({
    id: 'crucible_brazier',
    kind: 'brazier_on',
    x: 73,
    y: 69,
    solid: true,
    radius: 0.6,
    interactable: 'pvp',
    label: 'Crucible Sparring Ring (PvP vs Friend or AI Champions)',
  });

  // 4. Landmark 1: The Flooded Mill (NW 24,26) — 3 Aqueduct Valves + Oil Barrels + Mire-Matriarch
  const valveSpots: Array<[number, number]> = [
    [17, 22],
    [29, 19],
    [19, 32],
  ];
  valveSpots.forEach(([vx, vy], i) => {
    setTile(vx, vy, 'cobble');
    props.push({
      id: `mill_valve_${i + 1}`,
      kind: 'valve',
      x: vx + 0.5,
      y: vy + 0.5,
      solid: true,
      radius: 0.6,
      interactable: 'valve',
      tag: `mill_valve_${i + 1}`,
      label: `Aqueduct Sluice Valve ${i + 1}`,
      activated: false,
    });
  });
  // Strategic oil barrels around Mire-Matriarch arena for clever chemistry kills!
  props.push(
    { id: 'mill_oil_1', kind: 'oilbarrel', x: 21, y: 24, solid: true, radius: 0.5, hp: 1 },
    { id: 'mill_oil_2', kind: 'oilbarrel', x: 27, y: 28, solid: true, radius: 0.5, hp: 1 }
  );
  enemies.push(createEnemy('boss_matriarch', 24, 26, 'sq_mill_boss'));
  enemies.push(
    createEnemy('mire', 20, 30, 'sq_mill_1'),
    createEnemy('mire', 28, 22, 'sq_mill_1'),
    createEnemy('acolyte', 22, 20, 'sq_mill_1')
  );

  // 5. Landmark 2: Thornwatch Bastion (NE 102,26) — Palisade Fort + Highland Signal Brazier + Captain Vaelen
  for (let dx = -9; dx <= 9; dx++) {
    if (Math.abs(dx) > 2) {
      setTile(102 + dx, 17, 'wall');
      setTile(102 + dx, 35, 'palisade');
    }
  }
  for (let dy = -8; dy <= 8; dy++) {
    if (Math.abs(dy) > 2) {
      setTile(93, 26 + dy, 'palisade');
      setTile(111, 26 + dy, 'wall');
    }
  }
  props.push(
    {
      id: 'highland_signal',
      kind: 'brazier_off',
      x: 102,
      y: 21,
      solid: true,
      radius: 0.65,
      interactable: 'signal',
      tag: 'highland_signal',
      label: 'Highland Signal-Fire',
      activated: false,
    },
    { id: 'thorn_oil_1', kind: 'oilbarrel', x: 97, y: 29, solid: true, radius: 0.5, hp: 1 },
    { id: 'thorn_oil_2', kind: 'oilbarrel', x: 106, y: 29, solid: true, radius: 0.5, hp: 1 }
  );
  enemies.push(createEnemy('boss_vaelen', 102, 26, 'sq_thorn_boss'));
  enemies.push(
    createEnemy('vanguard', 98, 32, 'sq_thorn_gate'),
    createEnemy('flanker', 105, 32, 'sq_thorn_gate'),
    createEnemy('arbalest', 100, 29, 'sq_thorn_gate'),
    createEnemy('arbalest', 106, 23, 'sq_thorn_keep'),
    createEnemy('acolyte', 97, 23, 'sq_thorn_keep')
  );

  // 6. Landmark 3: The Whispering Barrow (SW 24,102) — 3 Ward Braziers + Rift Obelisk + Barrow Revenant
  const barrowBraziers: Array<[number, number]> = [
    [18, 98],
    [30, 98],
    [24, 109],
  ];
  barrowBraziers.forEach(([bx, by], i) => {
    props.push({
      id: `barrow_brazier_${i + 1}`,
      kind: 'brazier_off',
      x: bx + 0.5,
      y: by + 0.5,
      solid: true,
      radius: 0.6,
      interactable: 'brazier',
      tag: `barrow_brazier_${i + 1}`,
      label: `Barrow Ward Brazier ${i + 1}`,
      activated: false,
    });
  });
  props.push({
    id: 'rift_obelisk',
    kind: 'obelisk',
    x: 24,
    y: 95,
    solid: true,
    radius: 0.85,
    interactable: 'rift',
    label: 'Ashen Rift Obelisk (Roguelite Gauntlet)',
  });
  enemies.push(createEnemy('boss_revenant', 24, 102, 'sq_barrow_boss'));
  enemies.push(
    createEnemy('spectral', 20, 104, 'sq_barrow_1'),
    createEnemy('spectral', 28, 104, 'sq_barrow_1'),
    createEnemy('acolyte', 24, 106, 'sq_barrow_1')
  );

  // 7. Landmark 4: The Sunken Kiln Caldera (E 106,88) — Vesper + Cracked Furnace-Heart Altar
  props.push(
    {
      id: 'kiln_heart',
      kind: 'obelisk',
      x: 112,
      y: 88,
      solid: true,
      radius: 0.9,
      interactable: 'kiln_heart',
      tag: 'kiln_heart',
      label: 'Cracked Furnace-Heart',
    },
    { id: 'kiln_oil_1', kind: 'oilbarrel', x: 101, y: 85, solid: true, radius: 0.5, hp: 1 },
    { id: 'kiln_oil_2', kind: 'oilbarrel', x: 101, y: 92, solid: true, radius: 0.5, hp: 1 }
  );
  // Cooling water vents inside Kiln arena (strategic chemistry!)
  setTile(103, 83, 'water');
  setTile(104, 83, 'water');
  setTile(103, 93, 'water');
  setTile(104, 93, 'water');

  enemies.push(createEnemy('boss_vesper', 107, 88, 'sq_kiln_boss'));
  enemies.push(
    createEnemy('brute', 96, 86, 'sq_kiln_guard'),
    createEnemy('acolyte', 97, 90, 'sq_kiln_guard'),
    createEnemy('flanker', 94, 88, 'sq_kiln_guard')
  );

  // 8. Roaming Tactical Squads & Wildlife Ecology across the open world
  const patrolSquads: Array<{ x: number; y: number; members: EnemyKind[] }> = [
    { x: 46, y: 48, members: ['hound', 'hound', 'flanker'] },
    { x: 82, y: 46, members: ['vanguard', 'arbalest', 'flanker'] },
    { x: 45, y: 82, members: ['hound', 'hound', 'acolyte'] },
    { x: 64, y: 92, members: ['vanguard', 'flanker', 'arbalest'] },
    { x: 84, y: 74, members: ['brute', 'acolyte', 'flanker'] },
    { x: 38, y: 64, members: ['mire', 'mire', 'hound'] },
    { x: 82, y: 106, members: ['spectral', 'flanker', 'arbalest'] },
  ];
  patrolSquads.forEach((sq, si) => {
    sq.members.forEach((k, mi) => {
      const a = (Math.PI * 2 * mi) / sq.members.length;
      enemies.push(createEnemy(k, sq.x + Math.cos(a) * 2.2, sq.y + Math.sin(a) * 2.2, `sq_patrol_${si}`));
    });
  });

  // Peaceful forest stags (ecology!)
  for (let i = 0; i < 6; i++) {
    const sx = 42 + rng.range(0, 44);
    const sy = 80 + rng.range(0, 30);
    if (dist(sx, sy, 64, 64) > 18) {
      enemies.push(createEnemy('stag', sx, sy, `wildlife_${i}`));
    }
  }

  // 9. Populate lush environmental props (Birch trees, Pines, Ash trees, Berry bushes, Braziers, Oil Barrels)
  const occupied = new Set<string>();
  for (const p of props) occupied.add(`${Math.round(p.x)},${Math.round(p.y)}`);

  for (let y = 5; y < size - 5; y += 2) {
    for (let x = 5; x < size - 5; x += 2) {
      const t = tiles[idx(x, y)];
      if (
        t === 'road' ||
        t === 'cobble' ||
        t === 'bridge' ||
        t === 'water' ||
        t === 'mire' ||
        t === 'wall' ||
        t === 'palisade' ||
        t === 'soil_dry' ||
        t === 'soil_wet' ||
        t === 'magma'
      ) {
        continue;
      }
      if (dist(x, y, 64, 64) < 16) continue;
      if (LANDMARKS.some((lm) => dist(x, y, lm.x, lm.y) < 10)) continue;
      if (occupied.has(`${x},${y}`)) continue;

      const r = rng.next();
      const b = biomes[idx(x, y)];
      if (b === 'birchwoods' && r < 0.17) {
        props.push({
          id: `tree_${x}_${y}`,
          kind: r < 0.08 ? 'birch0' : r < 0.14 ? 'birch1' : 'pine',
          x: x + rng.range(-0.3, 0.3),
          y: y + rng.range(-0.3, 0.3),
          solid: true,
          radius: 0.55,
        });
      } else if (b === 'birchwoods' && r > 0.965) {
        props.push({
          id: `bush_${x}_${y}`,
          kind: 'berrybush',
          x: x + 0.5,
          y: y + 0.5,
          solid: false,
          radius: 0.5,
          interactable: 'forage',
          label: 'Wild Sun-Berry Bush',
        });
      } else if (b === 'kiln' && r < 0.09) {
        props.push({
          id: `ash_${x}_${y}`,
          kind: 'ashtree',
          x: x + 0.5,
          y: y + 0.5,
          solid: true,
          radius: 0.5,
        });
      } else if ((b === 'mill' || b === 'barrow') && r < 0.08) {
        props.push({
          id: `pine_${x}_${y}`,
          kind: 'pine',
          x: x + 0.5,
          y: y + 0.5,
          solid: true,
          radius: 0.55,
        });
      } else if (r > 0.988) {
        props.push({
          id: `oil_${x}_${y}`,
          kind: 'oilbarrel',
          x: x + 0.5,
          y: y + 0.5,
          solid: true,
          radius: 0.5,
          hp: 1,
        });
      }
    }
  }

  // Roadside warm braziers guiding the player diegetically out of Oakhaven!
  const guideBraziers: Array<[number, number]> = [
    [56, 56],
    [72, 56],
    [56, 72],
    [72, 72],
    [46, 46],
    [82, 46],
    [46, 82],
    [84, 76],
  ];
  guideBraziers.forEach(([bx, by], i) => {
    props.push({
      id: `guide_brazier_${i}`,
      kind: 'brazier_on',
      x: bx,
      y: by,
      solid: true,
      radius: 0.5,
    });
  });

  return {
    size,
    tiles,
    tileVariant,
    biomes,
    props,
    npcs,
    farmPlots,
    defenseNodes,
    enemies,
    landmarks: LANDMARKS,
  };
}
