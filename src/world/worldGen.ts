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
    desc: 'Frontier hearthstead: Bram’s Forge, farm beds, Hearth-Kin Pen, Sigil-Board & perimeter defenses.',
    smokeColor: '#ffa84c',
  },
  {
    id: 'birchwoods',
    name: 'Amber Crossroads',
    biome: 'birchwoods',
    x: 62,
    y: 94,
    desc: 'Golden autumn birchwoods with winding river fords, berry groves, oil ambush camps & wild stags.',
  },
  {
    id: 'mill',
    name: 'The Flooded Mill',
    biome: 'mill',
    x: 24,
    y: 26,
    desc: 'Black silt chokes the aqueduct sluices and thickens the Matriarch’s hide—purge the valves to cleanse Oakhaven’s creek.',
    smokeColor: '#8cd962',
  },
  {
    id: 'thornwatch',
    name: 'Thornwatch Bastion',
    biome: 'thornwatch',
    x: 102,
    y: 26,
    desc: 'Iron-Covenant deserters hold the hilltop watchkeep. Defeat Captain Vaelen & light the Highland Signal-Fire.',
    smokeColor: '#eb4b55',
  },
  {
    id: 'barrow',
    name: 'The Whispering Barrow',
    biome: 'barrow',
    x: 24,
    y: 102,
    desc: 'Cold mist clings to the ancient cairn. Rekindling its three ward braziers should drive back the spectral shroud.',
    smokeColor: '#78d5f5',
  },
  {
    id: 'kiln',
    name: 'The Sunken Kiln',
    biome: 'kiln',
    x: 106,
    y: 88,
    desc: 'Scorched caldera where Architect Vesper cracked the Furnace-Heart. Stone cooling cisterns still hiss beside the magma floor.',
    smokeColor: '#c76bff',
  },
];

// Enclosed stone Crucible Arena coordinates (isolated from wild mobs!)
export const CRUCIBLE_CENTER = { x: 86, y: 110 };

export const LORE_ENTRIES: Record<string, { title: string; text: string }> = {
  lore_1: {
    title: 'Oakhaven Boundary Stele',
    text: '“Architect Vesper built the Valley Ward forty winters past. Yet last harvest he sealed the Kiln gates and ordered all hearth-coal sent east.”',
  },
  lore_2: {
    title: 'Millwright’s Wet Ledger',
    text: '“Black silt poured down the aqueduct the night Vesper’s miners cracked the lower Furnace-Flue. He called it ‘necessary runoff.’”',
  },
  lore_3: {
    title: 'Deserter’s Sealed Order',
    text: '“Captain Vaelen — Hold Thornwatch and starve Oakhaven of timber and coal. When the valley’s hearth dies, only the Architect’s Kiln will burn.”',
  },
  lore_4: {
    title: 'Barrow Founder’s Inscription',
    text: '“Never draw from the Furnace-Heart unshared. Fire hoarded in one vessel turns to Ash-Tide and devours its keeper.”',
  },
  lore_5: {
    title: 'Vesper’s Cracked Blueprint',
    text: '“They call it betrayal. I call it survival. One eternal Kiln can outlast a hundred dying village hearths—even if Oakhaven must freeze.”',
  },
  lore_6: {
    title: 'Shattered Oakhaven Ward-Stone',
    text: '“Pried from Oakhaven’s own boundary road to feed the Kiln’s conduit—proof that Vesper drained the village hearth to ignite his caldera.”',
  },
};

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
    hound: { name: 'Ash-Hound', hp: 58, poise: 40, speed: 3.7, dmg: 12, range: 1.35, aggro: 11, radius: 0.44, role: 'flanker' },
    mire: { name: 'Mire-Stalker', hp: 78, poise: 55, speed: 2.55, dmg: 15, range: 1.5, aggro: 10, radius: 0.48, role: 'vanguard' },
    vanguard: { name: 'Covenant Vanguard', hp: 115, poise: 95, speed: 2.4, dmg: 18, range: 1.7, aggro: 12, radius: 0.54, role: 'vanguard' },
    flanker: { name: 'Covenant Flanker', hp: 72, poise: 45, speed: 3.95, dmg: 14, range: 1.35, aggro: 12, radius: 0.44, role: 'flanker' },
    arbalest: { name: 'Covenant Arbalest', hp: 66, poise: 38, speed: 2.65, dmg: 16, range: 7.5, aggro: 13, radius: 0.44, role: 'marksman' },
    acolyte: { name: 'Cinder-Acolyte', hp: 82, poise: 48, speed: 2.45, dmg: 16, range: 6.8, aggro: 12, radius: 0.46, role: 'caller' },
    brute: { name: 'Thorn-Brute', hp: 185, poise: 145, speed: 2.0, dmg: 28, range: 2.1, aggro: 11, radius: 0.7, role: 'vanguard' },
    spectral: { name: 'Spectral Warden', hp: 130, poise: 90, speed: 2.8, dmg: 22, range: 1.9, aggro: 12, radius: 0.52, role: 'vanguard' },
    cinder_golem: { name: 'Cinder-Golem', hp: 225, poise: 175, speed: 1.85, dmg: 32, range: 2.25, aggro: 12, radius: 0.76, role: 'vanguard' },
    ash_slinger: { name: 'Ash-Slinger', hp: 82, poise: 44, speed: 2.8, dmg: 14, range: 7.2, aggro: 13, radius: 0.45, role: 'marksman' },
    silt_spitter: { name: 'Silt-Spitter Toad', hp: 74, poise: 42, speed: 2.35, dmg: 13, range: 6.8, aggro: 12, radius: 0.46, role: 'marksman' },
    slag_hound: { name: 'Slag-Hound', hp: 94, poise: 52, speed: 4.1, dmg: 17, range: 1.45, aggro: 13, radius: 0.48, role: 'flanker' },
    stag: { name: 'Birch Stag', hp: 48, poise: 30, speed: 4.1, dmg: 6, range: 1.2, aggro: 7, radius: 0.44, role: 'wildlife', wild: true },
    boss_matriarch: {
      name: 'Mire-Matriarch',
      hp: 480,
      poise: 170,
      speed: 2.45,
      dmg: 26,
      range: 2.4,
      aggro: 15,
      radius: 0.92,
      role: 'solo',
      boss: true,
    },
    boss_vaelen: {
      name: 'Captain Vaelen',
      hp: 520,
      poise: 185,
      speed: 3.15,
      dmg: 28,
      range: 2.35,
      aggro: 15,
      radius: 0.78,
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
      radius: 0.82,
      role: 'solo',
      boss: true,
    },
    boss_vesper: {
      name: 'Vesper, Cinder-Architect',
      hp: 780,
      poise: 240,
      speed: 3.1,
      dmg: 34,
      range: 2.6,
      aggro: 17,
      radius: 0.92,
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
  // Organic warped distance so biomes feel like natural geography rather than sterile circles!
  const warpX = Math.sin(y * 0.12) * 3.8;
  const warpY = Math.cos(x * 0.11) * 3.8;
  if (dist(x + warpX * 0.35, y + warpY * 0.35, 64, 64) < 16.5) return 'oakhaven';
  if (dist(x + warpX, y + warpY, 24, 26) < 27) return 'mill';
  if (dist(x + warpX, y + warpY, 102, 26) < 27) return 'thornwatch';
  if (dist(x + warpX, y + warpY, 24, 102) < 26) return 'barrow';
  if (dist(x + warpX, y + warpY, 106, 88) < 27) return 'kiln';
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

  // 1. Organic Biome Terrain + Winding Frontier Stream (flows from NW Mill down past Birchwoods!)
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

      // Organic winding frontier creek curving through western valley!
      const creekX = 41 + Math.sin(y * 0.085) * 6.5;
      if (Math.abs(x - creekX) < 1.6 && y > 18 && y < 105 && dist(x, y, 64, 64) > 15) {
        tiles[i] = y < 48 ? 'mire' : 'water';
        continue;
      }

      if (b === 'oakhaven') {
        const d = dist(x, y, 64, 64);
        tiles[i] = d < 8.5 ? 'cobble' : d < 14.5 ? 'grass' : 'autumn';
      } else if (b === 'mill') {
        const d = dist(x, y, 24, 26);
        if (d < 15 && n > 0.22) tiles[i] = 'mire';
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
        // Two wide, organically curving molten magma moats framing the Kiln Sanctuary (ZERO 1-tile dashed zebra stripes!)
        const northMoat = Math.abs(y - (77 + Math.sin(x * 0.24) * 2.0)) < 1.35 && x >= 94 && x <= 119;
        const southMoat = Math.abs(y - (99 + Math.cos(x * 0.22) * 1.9)) < 1.35 && x >= 94 && x <= 119;
        const eastFlow = Math.abs(x - (118 + Math.sin(y * 0.25) * 1.4)) < 1.45 && y >= 77 && y <= 99;
        if ((northMoat || southMoat || eastFlow) && d > 7.5) tiles[i] = 'magma';
        else tiles[i] = 'basalt';
      } else {
        if (n > 0.94 && dist(x, y, 64, 64) > 20) tiles[i] = 'water';
        else if (n > 0.12) tiles[i] = 'autumn';
        else tiles[i] = 'grass';
      }
    }
  }

  // 2. Carve organic roads + wooden plank bridges across creek!
  const carveRoad = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.ceil(dist(x0, y0, x1, y1) * 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const wobble = Math.sin(t * Math.PI * 3) * 2.4;
      const rx = Math.round(x0 + (x1 - x0) * t + wobble);
      const ry = Math.round(y0 + (y1 - y0) * t - wobble * 0.5);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = rx + dx;
          const ty = ry + dy;
          if (tx <= 3 || ty <= 3 || tx >= size - 4 || ty >= size - 4) continue;
          const cur = tiles[idx(tx, ty)];
          if (cur === 'water' || cur === 'mire') {
            // Only place a real timber bridge when crossing an actual river/channel (at least 1 water neighbor), avoiding stray 1-tile doormats!
            const waterNeighbors =
              (tiles[idx(tx + 1, ty)] === 'water' || tiles[idx(tx + 1, ty)] === 'mire' ? 1 : 0) +
              (tiles[idx(tx - 1, ty)] === 'water' || tiles[idx(tx - 1, ty)] === 'mire' ? 1 : 0) +
              (tiles[idx(tx, ty + 1)] === 'water' || tiles[idx(tx, ty + 1)] === 'mire' ? 1 : 0) +
              (tiles[idx(tx, ty - 1)] === 'water' || tiles[idx(tx, ty - 1)] === 'mire' ? 1 : 0);
            setTile(tx, ty, waterNeighbors >= 1 ? 'bridge' : 'road');
          } else if (cur !== 'cobble' && cur !== 'barrow') {
            setTile(tx, ty, 'road');
          }
        }
      }
    }
  };

  carveRoad(64, 64, 24, 26);
  carveRoad(64, 64, 102, 26);
  carveRoad(64, 64, 24, 102);
  carveRoad(64, 64, 106, 88);
  carveRoad(64, 64, 62, 94);

  // 3. Dedicated Walled Stone Crucible Arena (SE Birchwoods at 86,110 — uniform verdant grove apron, ZERO jagged basalt/water cuts!)
  for (let dy = -12; dy <= 12; dy++) {
    for (let dx = -12; dx <= 12; dx++) {
      const ax = CRUCIBLE_CENTER.x + dx;
      const ay = CRUCIBLE_CENTER.y + dy;
      if (ax > 2 && ay > 2 && ax < size - 2 && ay < size - 2 && Math.hypot(dx, dy) <= 12.2) {
        setTile(ax, ay, (Math.abs(dx + dy) % 3 === 0 ? 'autumn' : 'grass'));
      }
    }
  }
  for (let dy = -7; dy <= 7; dy++) {
    for (let dx = -7; dx <= 7; dx++) {
      const ax = CRUCIBLE_CENTER.x + dx;
      const ay = CRUCIBLE_CENTER.y + dy;
      if (Math.abs(dx) === 7 || Math.abs(dy) === 7) {
        setTile(ax, ay, 'wall');
      } else {
        setTile(ax, ay, 'cobble');
      }
    }
  }
  props.push(
    { id: 'arena_braz_1', kind: 'brazier_on', x: CRUCIBLE_CENTER.x - 5, y: CRUCIBLE_CENTER.y - 5, solid: true, radius: 0.5 },
    { id: 'arena_braz_2', kind: 'brazier_on', x: CRUCIBLE_CENTER.x + 5, y: CRUCIBLE_CENTER.y - 5, solid: true, radius: 0.5 },
    { id: 'arena_braz_3', kind: 'brazier_on', x: CRUCIBLE_CENTER.x - 5, y: CRUCIBLE_CENTER.y + 5, solid: true, radius: 0.5 },
    { id: 'arena_braz_4', kind: 'brazier_on', x: CRUCIBLE_CENTER.x + 5, y: CRUCIBLE_CENTER.y + 5, solid: true, radius: 0.5 },
    // Tactical cover pillars (offset off-diagonal so they NEVER occlude corner brazier flames!) + explosive oil barrels inside Crucible Ring!
    { id: 'arena_pil_1', kind: 'obelisk', x: CRUCIBLE_CENTER.x - 3.2, y: CRUCIBLE_CENTER.y - 2.0, solid: true, radius: 0.55 },
    { id: 'arena_pil_2', kind: 'obelisk', x: CRUCIBLE_CENTER.x + 3.2, y: CRUCIBLE_CENTER.y + 2.0, solid: true, radius: 0.55 },
    { id: 'arena_oil_1', kind: 'oilbarrel', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y - 3.6, solid: true, radius: 0.45, hp: 1 },
    { id: 'arena_oil_2', kind: 'oilbarrel', x: CRUCIBLE_CENTER.x, y: CRUCIBLE_CENTER.y + 3.6, solid: true, radius: 0.45, hp: 1 }
  );

  // Handcrafted Valley Micro-POIs (Elemental Wayshrines + Treasure Chests + Physical Pet Rescue Cages!)
  props.push(
    { id: 'wayshrine_fire', kind: 'wayshrine', x: 78, y: 50, solid: true, radius: 0.65, interactable: 'wayshrine_fire', label: 'Ember Wayshrine (Fire Blessing + Energy)' },
    { id: 'wayshrine_frost', kind: 'wayshrine', x: 46, y: 78, solid: true, radius: 0.65, interactable: 'wayshrine_frost', label: 'Frost Wayshrine (Frost Blessing + Heal)' },
    { id: 'wayshrine_storm', kind: 'wayshrine', x: 52, y: 40, solid: true, radius: 0.65, interactable: 'wayshrine_storm', label: 'Storm Wayshrine (Lightning Blessing + Speed)' },
    { id: 'chest_woods', kind: 'chest', x: 64, y: 97, solid: true, radius: 0.55, interactable: 'chest', tag: 'chest_woods', label: 'Frontier Supply Chest' },
    { id: 'chest_crags', kind: 'chest', x: 86, y: 42, solid: true, radius: 0.55, interactable: 'chest', tag: 'chest_crags', label: 'Covenant Iron Strongbox' },
    { id: 'chest_marsh', kind: 'chest', x: 35, y: 58, solid: true, radius: 0.55, interactable: 'chest', tag: 'chest_marsh', label: 'Sunken Wayfarer Chest' },
    // Physical in-world Pet Rescue Cages (rescue Lumen at Thornwatch & Tinder at Flooded Mill!)
    { id: 'cage_owl', kind: 'petcage', x: 105, y: 21, solid: true, radius: 0.65, interactable: 'rescue_owl', tag: 'cage_owl', label: 'Free Trapped Lantern-Owl (Lumen)' },
    { id: 'cage_pup', kind: 'petcage', x: 27, y: 21, solid: true, radius: 0.65, interactable: 'rescue_pup', tag: 'cage_pup', label: 'Free Trapped Cinder-Pup (Tinder)' },
    // 6 Handcrafted Roadside Wilderness Micro-Vignettes (dense environmental storytelling & tactical ambushes!)
    // 1. Collapsed NW Aqueduct Roadblock (on path to Flooded Mill)
    { id: 'vig_nw_b1', kind: 'boulder', x: 43, y: 45, solid: true, radius: 0.72 },
    { id: 'vig_nw_cr', kind: 'crate', x: 44.5, y: 46.2, solid: true, radius: 0.45, hp: 1 },
    { id: 'vig_nw_oil', kind: 'oilbarrel', x: 42.2, y: 47.4, solid: true, radius: 0.45, hp: 1 },
    // 2. Burned NE Ranger Outpost (on path to Thornwatch Bastion)
    { id: 'vig_ne_ban', kind: 'banner', x: 82, y: 44, solid: true, radius: 0.45 },
    { id: 'vig_ne_f1', kind: 'fence', x: 80.5, y: 45.2, solid: true, radius: 0.5 },
    { id: 'vig_ne_cr', kind: 'crate', x: 83.2, y: 45.6, solid: true, radius: 0.45, hp: 1 },
    // 3. Overturned SW Lantern-Wagon Ambush (on path to Whispering Barrow)
    { id: 'vig_sw_oil', kind: 'oilbarrel', x: 43, y: 84, solid: true, radius: 0.45, hp: 1 },
    { id: 'vig_sw_wp', kind: 'woodpile', x: 45.2, y: 83.2, solid: true, radius: 0.55 },
    { id: 'vig_sw_cr', kind: 'crate', x: 44.4, y: 85.4, solid: true, radius: 0.45, hp: 1 },
    // 4. Sunken Kiln Ash-Trench Barricade (on eastern Kiln approach)
    { id: 'vig_se_b1', kind: 'boulder', x: 87, y: 76, solid: true, radius: 0.72 },
    { id: 'vig_se_oil', kind: 'oilbarrel', x: 85.8, y: 77.6, solid: true, radius: 0.45, hp: 1 },
    { id: 'vig_se_ban', kind: 'banner', x: 88.2, y: 74.8, solid: true, radius: 0.45 }
  );

  // 4. Oakhaven Outpost Layout (Center 64,64)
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

  props.push(
    { id: 'cottage_forge', kind: 'cottage', x: 58, y: 58, solid: true, radius: 1.6 },
    { id: 'cottage_tavern', kind: 'cottage', x: 70, y: 58, solid: true, radius: 1.6 },
    { id: 'oakhaven_anvil', kind: 'anvil', x: 58.6, y: 63.4, solid: true, radius: 0.7, interactable: 'forge', label: 'Bram’s Forge' },
    { id: 'oakhaven_kettle', kind: 'kettle', x: 67.4, y: 59.8, solid: true, radius: 0.7, interactable: 'cook', label: 'Hearth Kettle & Farm' },
    { id: 'oakhaven_sign', kind: 'signpost', x: 66.2, y: 73.5, solid: true, radius: 0.4, interactable: 'map', label: 'Valley Signpost (Surveyor Map)' },
    { id: 'crucible_brazier', kind: 'brazier_on', x: 73, y: 69, solid: true, radius: 0.6, interactable: 'pvp', label: 'Crucible Ring Gate (PvP Arena)' }
  );

  // 8 Tilled Farm Plots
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

  // 10 Named Tactical Perimeter Defense Nodes:
  // Inner 6-post Courtyard Ring (6.0-8.2 tiles from Hearth -> LIVE ON SCREEN during Sieges!) + 4 Outer Choke Posts!
  const defCoords: Array<[number, number, string, DefenseNode['kind']]> = [
    [64, 57, 'North Plaza Gate', 'watchtower'],
    [58, 59, 'NW Mill Approach', null],
    [70, 59, 'NE Bastion Ridge', null],
    [56, 65, 'West Farm Wall', null],
    [71, 64, 'East Kiln Gate', 'barricade'],
    [58, 70, 'SW Barrow Path', null],
    [70, 70, 'SE Hearth Flank', null],
    [64, 71, 'South Plaza Gate', null],
    [54, 53, 'Outer NW Choke', null],
    [72, 72, 'Outer SE Choke', null],
  ];
  defCoords.forEach(([dx, dy, label, starter], i) => {
    const startMax = starter === 'barricade' ? 280 : starter ? 160 : 160;
    defenseNodes.push({
      id: `def_node_${i + 1}`,
      label,
      x: dx + 0.5,
      y: dy + 0.5,
      kind: starter,
      hp: starter ? startMax : 0,
      maxHp: startMax,
      cooldown: 0,
      level: 1,
    });
  });

  // Memorable Minimal-Dialogue NPCs
  const npcs: NPCEntity[] = [
    {
      id: 'npc_bram',
      sprite: 'bram',
      name: 'Bram',
      role: 'One-Eyed Smith',
      x: 57.3,
      y: 64.5,
      action: 'forge',
      cardDifficulty: 2,
      lines: [
        'Steel sings true when the hearth burns high. Bring iron or boss-embers—I’ll temper your edge.',
        'Left half my jerky for that round moss-toad by my bellows. Don’t tell Mira.',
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
        'Read the carved lore steles along the roads—Vesper’s sabotage goes deeper than cracked mortar.',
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
        'A quiet round of Sigil-Board steadies a shaking hand. Build a 5-card deck or distill spares into embers.',
        'Step through the Crucible Brazier to spar in the walled stone ring—zero monsters interfering!',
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
        'Pippin loves sun-berries! Press [C] to pet him—or enter Beast Sparring here to evolve your Hearth-Kin!',
        'Heard a Lantern-Owl trapped up at Thornwatch Keep...',
      ],
    },
  ];

  // 5 Diegetic Lore Stones uncovering Vesper's Betrayal!
  const loreSpots: Array<[string, number, number]> = [
    ['lore_1', 61, 75],
    ['lore_2', 31, 31],
    ['lore_3', 96, 36],
    ['lore_4', 31, 96],
    ['lore_5', 94, 86],
  ];
  for (const [lid, lx, ly] of loreSpots) {
    props.push({
      id: lid,
      kind: 'lorestone',
      x: lx,
      y: ly,
      solid: true,
      radius: 0.5,
      interactable: 'lore',
      tag: lid,
      label: `Read ${LORE_ENTRIES[lid].title}`,
    });
  }

  // Cozy Oakhaven Environmental Storytelling Dressing (Garden fences, stacked firewood, warm banners!)
  props.push(
    { id: 'oak_woodpile_1', kind: 'woodpile', x: 66.2, y: 58.6, solid: false, radius: 0.4 },
    { id: 'oak_fence_1', kind: 'fence', x: 56.8, y: 63.2, solid: false, radius: 0.4 },
    { id: 'oak_fence_2', kind: 'fence', x: 56.8, y: 66.2, solid: false, radius: 0.4 },
    { id: 'oak_boulder_1', kind: 'boulder', x: 71.2, y: 69.4, solid: false, radius: 0.5 },
    { id: 'oak_banner_1', kind: 'banner', x: 69.2, y: 61.2, solid: false, radius: 0.35 }
  );

  // Landmark 1: The Flooded Mill (NW 24,25) — Expansive paved Millstone Courtyard framed by Waterwheel, Sluice Aqueduct & Valves!
  for (let my = 22; my <= 29; my++) {
    for (let mx = 19; mx <= 28; mx++) setTile(mx, my, 'cobble');
  }
  for (let mx = 17; mx <= 29; mx++) {
    setTile(mx, 21, 'mire');
    setTile(mx, 22, 'cobble');
  }
  for (let my = 20; my <= 31; my++) setTile(18, my, 'mire');
  const valveSpots: Array<[number, number]> = [
    [19, 23],
    [28, 22],
    [20, 29],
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
      label: `Sluice Valve ${i + 1} (Strip Armor)`,
      activated: false,
    });
  });
  props.push(
    { id: 'mill_waterwheel', kind: 'waterwheel', x: 23.5, y: 21.8, solid: true, radius: 1.5 },
    { id: 'mill_brazier_w', kind: 'brazier_on', x: 20.5, y: 22.2, solid: true, radius: 0.45 },
    { id: 'mill_brazier_e', kind: 'brazier_on', x: 26.5, y: 22.2, solid: true, radius: 0.45 },
    { id: 'mill_fence_w', kind: 'fence', x: 19.4, y: 25.6, solid: false, radius: 0.35 },
    { id: 'mill_fence_e', kind: 'fence', x: 28.4, y: 25.4, solid: false, radius: 0.35 },
    { id: 'mill_wood_1', kind: 'woodpile', x: 27.6, y: 28.4, solid: false, radius: 0.45 },
    { id: 'mill_boulder_1', kind: 'boulder', x: 17.5, y: 26, solid: true, radius: 0.65 },
    { id: 'mill_boulder_2', kind: 'boulder', x: 29.5, y: 27, solid: true, radius: 0.65 },
    { id: 'mill_oil_1', kind: 'oilbarrel', x: 21, y: 25, solid: true, radius: 0.5, hp: 1 },
    { id: 'mill_oil_2', kind: 'oilbarrel', x: 27, y: 26.5, solid: true, radius: 0.5, hp: 1 },
    { id: 'mill_crate_1', kind: 'crate', x: 26.5, y: 22.5, solid: true, radius: 0.5, hp: 1 }
  );
  enemies.push(createEnemy('boss_matriarch', 24, 25.2, 'sq_mill_boss'));
  enemies.push(
    createEnemy('mire', 20, 30, 'sq_mill_1'),
    createEnemy('mire', 28, 22, 'sq_mill_1'),
    createEnemy('silt_spitter', 26, 29, 'sq_mill_1'),
    createEnemy('acolyte', 22, 20, 'sq_mill_1')
  );

  // Landmark 2: Thornwatch Bastion (NE 102,26)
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
    { id: 'thornwatch_gatehouse', kind: 'gatehouse', x: 102, y: 19, solid: true, radius: 1.6 },
    { id: 'tw_banner_1', kind: 'banner', x: 99, y: 24, solid: false, radius: 0.35 },
    { id: 'tw_banner_2', kind: 'banner', x: 105, y: 24, solid: false, radius: 0.35 },
    { id: 'tw_banner_3', kind: 'banner', x: 96, y: 31, solid: false, radius: 0.35 },
    { id: 'tw_banner_4', kind: 'banner', x: 108, y: 31, solid: false, radius: 0.35 },
    // Bastion tactical pillars for baiting Captain Vaelen's Wall-Crash stagger!
    { id: 'tw_pillar_w', kind: 'obelisk', x: 97.5, y: 26, solid: true, radius: 0.7 },
    { id: 'tw_pillar_e', kind: 'obelisk', x: 106.5, y: 26, solid: true, radius: 0.7 },
    { id: 'tw_brazier_1', kind: 'brazier_on', x: 99, y: 21, solid: true, radius: 0.45 },
    { id: 'tw_brazier_2', kind: 'brazier_on', x: 105, y: 21, solid: true, radius: 0.45 },
    { id: 'tw_wood_1', kind: 'woodpile', x: 95.5, y: 22.5, solid: false, radius: 0.45 },
    { id: 'tw_fence_1', kind: 'fence', x: 107.8, y: 23.2, solid: false, radius: 0.4 },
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
    { id: 'thorn_oil_2', kind: 'oilbarrel', x: 106, y: 29, solid: true, radius: 0.5, hp: 1 },
    { id: 'thorn_crate_1', kind: 'crate', x: 98, y: 22, solid: true, radius: 0.5, hp: 1 }
  );
  enemies.push(createEnemy('boss_vaelen', 102, 26, 'sq_thorn_boss'));
  enemies.push(
    createEnemy('vanguard', 98, 32, 'sq_thorn_gate'),
    createEnemy('flanker', 105, 32, 'sq_thorn_gate'),
    createEnemy('arbalest', 100, 29, 'sq_thorn_gate'),
    createEnemy('arbalest', 106, 23, 'sq_thorn_keep'),
    createEnemy('acolyte', 97, 23, 'sq_thorn_keep')
  );

  // Landmark 3: The Whispering Barrow (SW 24,102)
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
      label: `Barrow Ward Brazier ${i + 1} (Dispels Spectral Veil)`,
      activated: false,
    });
  });
  props.push(
    {
      id: 'barrow_cairn',
      kind: 'cairn',
      x: 24,
      y: 94,
      solid: true,
      radius: 1.4,
    },
    {
      id: 'rift_obelisk',
      kind: 'obelisk',
      x: 20,
      y: 96,
      solid: true,
      radius: 0.85,
      interactable: 'rift',
      label: 'Ashen Rift Obelisk (Roguelite Gauntlet)',
    },
    // Ancient Barrow perimeter standing stones & mossy crypt markers!
    { id: 'barrow_stone_ne', kind: 'obelisk', x: 29.5, y: 95.5, solid: true, radius: 0.72 },
    { id: 'barrow_stone_sw', kind: 'obelisk', x: 18.5, y: 106.5, solid: true, radius: 0.72 },
    { id: 'barrow_stone_se', kind: 'obelisk', x: 29.5, y: 106.5, solid: true, radius: 0.72 },
    { id: 'barrow_boulder_1', kind: 'boulder', x: 16.5, y: 102.5, solid: true, radius: 0.6 },
    { id: 'barrow_boulder_2', kind: 'boulder', x: 31.5, y: 102.5, solid: true, radius: 0.6 },
    { id: 'barrow_oil_1', kind: 'oilbarrel', x: 21.5, y: 102.5, solid: true, radius: 0.5, hp: 1 }
  );
  enemies.push(createEnemy('boss_revenant', 24, 102, 'sq_barrow_boss'));
  enemies.push(
    createEnemy('spectral', 20, 104, 'sq_barrow_1'),
    createEnemy('spectral', 28, 104, 'sq_barrow_1'),
    createEnemy('acolyte', 24, 106, 'sq_barrow_1')
  );

  // Landmark 4: The Sunken Kiln Caldera (E 106,88) — Obsidian Cover Pillars (block Vesper's Furnace Beam!) + Stone-Curbed Cooling Cisterns!
  props.push(
    {
      id: 'kiln_heart',
      kind: 'furnace',
      x: 112,
      y: 88,
      solid: true,
      radius: 1.5,
      interactable: 'kiln_heart',
      tag: 'kiln_heart',
      label: 'Cracked Furnace-Heart',
    },
    { id: 'kiln_oil_1', kind: 'oilbarrel', x: 101, y: 85, solid: true, radius: 0.5, hp: 1 },
    { id: 'kiln_oil_2', kind: 'oilbarrel', x: 101, y: 92, solid: true, radius: 0.5, hp: 1 },
    // Four symmetrical Obsidian Foundry Pillars providing cover against Vesper's raycast-clipped Furnace Beam!
    { id: 'kiln_pillar_nw', kind: 'obelisk', x: 102, y: 83, solid: true, radius: 0.72 },
    { id: 'kiln_pillar_sw', kind: 'obelisk', x: 102, y: 93, solid: true, radius: 0.72 },
    { id: 'kiln_pillar_ne', kind: 'obelisk', x: 109, y: 83, solid: true, radius: 0.72 },
    { id: 'kiln_pillar_se', kind: 'obelisk', x: 109, y: 93, solid: true, radius: 0.72 },
    { id: 'kiln_brazier_n', kind: 'brazier_on', x: 99, y: 84, solid: true, radius: 0.45 },
    { id: 'kiln_brazier_s', kind: 'brazier_on', x: 99, y: 92, solid: true, radius: 0.45 },
    { id: 'lore_stone_6', kind: 'lorestone', x: 95, y: 84, solid: true, radius: 0.5, interactable: 'lore', tag: 'lore_6', label: 'Inspect Shattered Oakhaven Ward-Stone' }
  );
  // Two architecturally framed Stone-Curbed Quench Cisterns (for quenching Vesper's Phase II Overheated Shield!)
  for (const cy of [82, 94]) {
    for (let dx = -1; dx <= 3; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        setTile(104 + dx, cy + dy, 'cobble');
      }
    }
    setTile(104, cy, 'water');
    setTile(105, cy, 'water');
    setTile(106, cy, 'water');
  }

  enemies.push(createEnemy('boss_vesper', 107, 88, 'sq_kiln_boss'));
  enemies.push(
    createEnemy('cinder_golem', 96, 86, 'sq_kiln_guard'),
    createEnemy('acolyte', 97, 90, 'sq_kiln_guard'),
    createEnemy('ash_slinger', 94, 88, 'sq_kiln_guard'),
    createEnemy('slag_hound', 99, 85, 'sq_kiln_guard')
  );

  // Roaming Tactical Squads & Wildlife Ecology (kept clear of Oakhaven & Crucible Arena!)
  const patrolSquads: Array<{ x: number; y: number; members: EnemyKind[] }> = [
    { x: 46, y: 48, members: ['hound', 'hound', 'flanker'] },
    { x: 82, y: 46, members: ['vanguard', 'arbalest', 'flanker'] },
    { x: 45, y: 82, members: ['hound', 'hound', 'acolyte'] },
    { x: 62, y: 94, members: ['vanguard', 'flanker', 'arbalest'] },
    { x: 86, y: 74, members: ['brute', 'acolyte', 'flanker'] },
    { x: 35, y: 64, members: ['mire', 'mire', 'hound'] },
  ];
  patrolSquads.forEach((sq, si) => {
    sq.members.forEach((k, mi) => {
      const a = (Math.PI * 2 * mi) / sq.members.length;
      enemies.push(createEnemy(k, sq.x + Math.cos(a) * 2.2, sq.y + Math.sin(a) * 2.2, `sq_patrol_${si}`));
    });
  });

  for (let i = 0; i < 6; i++) {
    const sx = 46 + rng.range(0, 32);
    const sy = 84 + rng.range(0, 20);
    if (dist(sx, sy, 64, 64) > 18 && dist(sx, sy, CRUCIBLE_CENTER.x, CRUCIBLE_CENTER.y) > 12) {
      enemies.push(createEnemy('stag', sx, sy, `wildlife_${i}`));
    }
  }

  // Wandering Covenant Ember-Runners (Diablo-style frontier treasure runners safely out on Birchwoods/Highland roads!)
  const runnerSpots: Array<[number, number, string]> = [
    [84, 46, 'runner_north'],
    [48, 96, 'runner_south'],
  ];
  for (const [rx, ry, rid] of runnerSpots) {
    const runner = createEnemy('flanker', rx, ry, rid);
    runner.name = 'Covenant Ember-Runner';
    runner.isEmberRunner = true;
    runner.eliteAffix = 'molten';
    runner.hp = 92;
    runner.maxHp = 92;
    runner.speed = 4.35;
    enemies.push(runner);
  }

  // Lush Environmental Props + Destructible Crates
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
      if (dist(x, y, CRUCIBLE_CENTER.x, CRUCIBLE_CENTER.y) < 11) continue;
      if (LANDMARKS.some((lm) => dist(x, y, lm.x, lm.y) < 13.5)) continue;
      if (occupied.has(`${x},${y}`)) continue;

      const r = rng.next();
      const b = biomes[idx(x, y)];
      if (b === 'birchwoods' && r < 0.2) {
        props.push({
          id: `tree_${x}_${y}`,
          kind: r < 0.1 ? 'birch0' : r < 0.16 ? 'birch1' : 'pine',
          x: x + rng.range(-0.3, 0.3),
          y: y + rng.range(-0.3, 0.3),
          solid: true,
          radius: 0.55,
        });
      } else if (b === 'birchwoods' && r > 0.948) {
        props.push({
          id: `bush_${x}_${y}`,
          kind: 'berrybush',
          x: x + 0.5,
          y: y + 0.5,
          solid: false,
          radius: 0.5,
          interactable: 'forage',
          label: 'Forage Wild Sun-Berries',
        });
      } else if (b === 'birchwoods' && r > 0.91 && r <= 0.948) {
        props.push({
          id: `clutter_${x}_${y}`,
          kind: r > 0.93 ? 'boulder' : 'woodpile',
          x: x + 0.5,
          y: y + 0.5,
          solid: false,
          radius: 0.45,
        });
      } else if (b === 'kiln' && r < 0.13) {
        props.push({ id: `ash_${x}_${y}`, kind: r < 0.09 ? 'ashtree' : 'boulder', x: x + 0.5, y: y + 0.5, solid: true, radius: 0.55 });
      } else if ((b === 'mill' || b === 'barrow' || b === 'thornwatch') && r < 0.12) {
        props.push({
          id: `wild_${x}_${y}`,
          kind: b === 'thornwatch' && r > 0.07 ? 'boulder' : 'pine',
          x: x + 0.5,
          y: y + 0.5,
          solid: true,
          radius: 0.55,
        });
      } else if (r > 0.982) {
        props.push({
          id: `prop_${x}_${y}`,
          kind: r > 0.991 ? 'oilbarrel' : 'crate',
          x: x + 0.5,
          y: y + 0.5,
          solid: true,
          radius: 0.5,
          hp: 1,
        });
      }
    }
  }

  // Frontier Roadside Micro-Encounters (abandoned ranger camps, ancient ruins, bonus caches & oil ambush traps across all 4 approaches!)
  props.push(
    // NW Mill Approach Ranger Outpost
    { id: 'camp_chest_1', kind: 'chest', x: 47, y: 45, solid: true, radius: 0.55, interactable: 'chest', tag: 'camp_chest_1', label: 'Ranger Cache (Embers & Slate)' },
    { id: 'camp_oil_1', kind: 'oilbarrel', x: 45, y: 49, solid: true, radius: 0.5, hp: 1 },
    { id: 'camp_nw_fire', kind: 'brazier_on', x: 48, y: 47, solid: true, radius: 0.45 },
    { id: 'camp_nw_wood', kind: 'woodpile', x: 49.5, y: 46, solid: false, radius: 0.4 },
    { id: 'camp_nw_fence', kind: 'fence', x: 46, y: 43.5, solid: false, radius: 0.4 },
    // NE Thornwatch Deserter Camp
    { id: 'camp_chest_2', kind: 'chest', x: 84, y: 48, solid: true, radius: 0.55, interactable: 'chest', tag: 'camp_chest_2', label: 'Deserter Supply Chest' },
    { id: 'camp_oil_2', kind: 'oilbarrel', x: 81, y: 46, solid: true, radius: 0.5, hp: 1 },
    { id: 'camp_ne_banner', kind: 'banner', x: 83, y: 45, solid: false, radius: 0.35 },
    { id: 'camp_ne_wood', kind: 'woodpile', x: 85.5, y: 46.5, solid: false, radius: 0.4 },
    // SW Barrow Ruined Waystation
    { id: 'camp_sw_ruin', kind: 'obelisk', x: 42, y: 83, solid: true, radius: 0.72 },
    { id: 'camp_boulder_1', kind: 'boulder', x: 40.5, y: 81.5, solid: true, radius: 0.6 },
    { id: 'camp_sw_crate', kind: 'crate', x: 43.5, y: 84, solid: true, radius: 0.5, hp: 1 },
    // SE Kiln Foundry Checkpoint
    { id: 'camp_boulder_2', kind: 'boulder', x: 88, y: 74, solid: true, radius: 0.6 },
    { id: 'camp_se_banner', kind: 'banner', x: 86, y: 76, solid: false, radius: 0.35 },
    { id: 'camp_se_fire', kind: 'brazier_on', x: 88.5, y: 77, solid: true, radius: 0.45 },
    // Southern Meadow Woodcutter Clearing
    { id: 'camp_fence_1', kind: 'fence', x: 60, y: 92, solid: false, radius: 0.4 },
    { id: 'camp_wood_1', kind: 'woodpile', x: 65, y: 92, solid: false, radius: 0.4 },
    { id: 'camp_south_berry', kind: 'berrybush', x: 58, y: 90, solid: false, radius: 0.5, interactable: 'forage', label: 'Forage Wild Sun-Berries' },
    // 3 Tunic/BotW Breakable Cracked Ancient Ruin Vault Alcoves (embedded in mossy cliff/rock pockets — never isolated on open dirt!)
    { id: 'secret_wall_1', kind: 'secret_wall', x: 52, y: 74, solid: true, radius: 0.72, hp: 2, tag: 'secret_wall_1', label: 'Cracked Ruin Wall' },
    { id: 'secret_alcove_1a', kind: 'boulder', x: 53.3, y: 73.2, solid: true, radius: 0.58 },
    { id: 'secret_alcove_1b', kind: 'boulder', x: 53.1, y: 75.2, solid: true, radius: 0.58 },
    { id: 'secret_alcove_1c', kind: 'obelisk', x: 52.4, y: 72.4, solid: true, radius: 0.65 },
    { id: 'secret_wall_2', kind: 'secret_wall', x: 33, y: 99, solid: true, radius: 0.72, hp: 2, tag: 'secret_wall_2', label: 'Cracked Crypt Seal' },
    { id: 'secret_alcove_2a', kind: 'boulder', x: 34.3, y: 98.2, solid: true, radius: 0.58 },
    { id: 'secret_alcove_2b', kind: 'boulder', x: 34.2, y: 100.1, solid: true, radius: 0.58 },
    { id: 'secret_wall_3', kind: 'secret_wall', x: 91, y: 84, solid: true, radius: 0.72, hp: 2, tag: 'secret_wall_3', label: 'Cracked Basalt Vault' },
    { id: 'secret_alcove_3a', kind: 'boulder', x: 92.2, y: 83.0, solid: true, radius: 0.58 },
    { id: 'secret_alcove_3b', kind: 'boulder', x: 92.3, y: 85.1, solid: true, radius: 0.58 }
  );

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
    props.push({ id: `guide_brazier_${i}`, kind: 'brazier_on', x: bx, y: by, solid: true, radius: 0.5 });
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
