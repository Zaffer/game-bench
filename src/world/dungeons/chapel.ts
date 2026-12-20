// THE DROWNED CHAPEL (Lead A, "The Flame") — 56x56. Mourners, Snuffers and a choir that minds its own business.
//
// Route (bottom of the map = the chapel door, top = the First Flame):
//   narthex -> NAVE (pews; the choir sings and ignores you unless the bell is touched)
//   -> DROWNED TRANSEPT (sunk: always fogged unless a brazier burns; deep pools hide the way)
//        east arm, round the pools -> COFFIN CRYPT -> lever -> the crypt gate swings open
//        west arm -> rare chest on the islet, the Bone Store, and the sacristy loop back to the nave
//   -> CRYPT STAIR (waylamp) -> CHOIR CRYPT (the Choirmaster) -> the apse and the First Flame.
import { type AreaBuild } from '../types';
import { type Legend, compile, Sketch, TALL, LOW, ELEV_SUNK } from './common';

const SUNK = ELEV_SUNK;
const LEGEND: Legend = {
  // ---- terrain ----
  '#': { ground: 'void' },
  '.': { ground: 'flagstone' },
  ',': { ground: 'mud' },
  ':': { ground: 'flagstone', elev: SUNK },     // drowned causeway: the safe line through the transept
  ';': { ground: 'mud', elev: SUNK },           // silt banks
  '~': { ground: 'shallows', elev: SUNK },
  'W': { ground: 'water', elev: 0 },            // deep pool: impassable, but you can see (and be seen) across it
  // ---- scenery ----
  'P': { deco: { frame: 'prop/dungeon_pillar', solid: TALL } },
  'h': { deco: { frame: 'prop/pew', solid: LOW } },
  'c': { deco: { frame: 'prop/coffin', solid: LOW, flip: true } },
  'b': { deco: { frame: 'prop/bones', flip: true } },
  'w': { deco: 'prop/web' },
  't': { deco: { frame: ['prop/gravestone_a', 'prop/gravestone_b', 'prop/grave_cross'], solid: LOW } },
  'K': { deco: { frame: 'prop/statue_keeper', solid: TALL } },
  'A': { deco: { frame: 'prop/altar', solid: LOW } },
  'd': { deco: { frame: 'prop/table', solid: LOW } },
  'k': { deco: { frame: 'prop/sacks', solid: LOW } },
  // ---- lights ----
  'i': { obj: { type: 'candles', lit: true } },
  'N': { obj: { type: 'brazier', id: 'nave_brazier_#', lit: false, group: 'nave' } },
  'B': { obj: { type: 'brazier', id: 'chapel_brazier_#', lit: false, group: 'transept' } },
  'R': { obj: { type: 'brazier', id: 'crypt_brazier_#', lit: false, group: 'choirmaster' } },
  '*': { obj: { type: 'waylamp', id: 'chapel_crypt', lampId: 'chapel_crypt', name: 'Crypt Stair', lit: false } },
  'a': { arrival: 'chapel_crypt' },
  // ---- doors, gate, lever ----
  '<': { ground: 'flagstone', obj: { type: 'door', id: 'chapel_exit', to: 'vale', arrival: 'from_chapel', tx: 80.5, ty: 212.5, label: 'Leave the chapel' } },
  '@': { arrival: ['entry', 'from_vale'] },
  'G': { ground: 'flagstone', obj: { type: 'gate', id: 'chapel_gate', gateId: 'chapel_gate', open: false } },
  'L': { obj: { type: 'lever', id: 'chapel_lever', gateId: 'chapel_gate' } },
  // ---- words ----
  '1': { obj: { type: 'lore', id: 'chapel_plaque_founders', textId: 'chapel_plaque_founders' } },
  '2': { obj: { type: 'lore', id: 'chapel_plaque_odile', textId: 'chapel_plaque_odile' } },
  '3': { obj: { type: 'lore', id: 'chapel_plaque_flame', textId: 'chapel_plaque_flame' } },
  // ---- the choir: passive until the bell is touched (or one of them is struck) ----
  's': { obj: { type: 'mob', id: 'choir_#', def: 'mourner', passive: true, group: 'choir', facing: Math.PI / 2 } },
  '&': { obj: { type: 'bell', id: 'chapel_bell', group: 'choir', wakes: 'choir' } },
  // ---- hand-placed trouble ----
  'm': { obj: { type: 'mob', id: 'crypt_mourner_#', def: 'mourner', group: 'crypt', ambush: true } },
  'n': { obj: { type: 'mob', id: 'crypt_snuffer', def: 'snuffer', group: 'crypt', seeks: 'brazier' } },
  // ---- loot ----
  'C': { obj: { type: 'chest', id: 'chapel_chest_#' } },
  '$': { obj: { type: 'chest_rare', id: 'chapel_chest_rare' } },
  // ---- boss + triggers ----
  'X': { obj: { type: 'boss', id: 'boss_choirmaster', def: 'boss_choirmaster', bossId: 'choirmaster' }, poi: { id: 'chapel_crypt', name: 'The Choir Crypt' } },
  'T': { obj: { type: 'trigger', id: 'choirmaster_arena', triggerId: 'choirmaster_arena', r: 3, once: true } },
  'F': { obj: { type: 'trigger', id: 'flame_altar', triggerId: 'flame_altar', r: 1.8, once: false }, poi: { id: 'first_flame', name: 'The First Flame' } },
  // ---- spawn zones (respawn 0: the dead stay dead in story dungeons) ----
  '4': { zone: { id: 'chapel_nave', r: 4, danger: 2, kind: 'wander', mobs: [{ def: 'mourner', n: [2, 2] }], respawn: 0, cap: 2 } },
  '5': { zone: { id: 'chapel_transept_east', r: 5, danger: 2, kind: 'guard', mobs: [{ def: 'mourner', n: [3, 3] }, { def: 'snuffer', n: [2, 2] }], respawn: 0, cap: 5 } },
  '6': { zone: { id: 'chapel_transept_west', r: 4, danger: 2, kind: 'ambush', mobs: [{ def: 'lurker', n: [2, 2] }, { def: 'mourner', n: [1, 1] }], respawn: 0, cap: 3 } },
  '7': { zone: { id: 'chapel_bone_store', r: 4, danger: 3, kind: 'guard', mobs: [{ def: 'mourner', n: [2, 3] }, { def: 'snuffer', n: [1, 1] }], respawn: 0, cap: 4 } },
};

/** The map is painted room by room (x = column, y = row; see common.ts Sketch). Preview: bun tools/dungeondump.ts */
function sketch(): string[] {
  const m = new Sketch(56, 56);
  // -- the First Flame (apse) --
  m.rect(24, 1, 32, 3, '.').rect(27, 4, 29, 5, '.');
  m.dots('A', 28, 1).dots('i', 26, 1, 30, 1, 24, 3, 32, 3).dots('F', 28, 2).dots('3', 25, 1);
  // -- the Choir Crypt: round arena 17 across, four rim braziers --
  m.disc(28, 13, 8.5, '.');
  m.dots('R', 23, 8, 33, 8, 23, 18, 33, 18).dots('X', 28, 11).dots('T', 28, 19).dots('b', 21, 12, 35, 14, 26, 6, 31, 20);
  // -- crypt stair: waylamp + arrival, the gate below it --
  m.rect(24, 22, 32, 25, '.').dots('*', 26, 23).dots('a', 28, 23).dots('2', 31, 23).dots('i', 24, 22, 32, 22).dots('G', 28, 26);
  // -- the Drowned Transept (sunk): shallows, silt banks, a causeway cross, deep pools --
  m.rect(4, 27, 52, 37, '~');
  m.rect(4, 36, 52, 37, ';').rect(4, 27, 5, 37, ';').rect(51, 27, 52, 37, ';');
  m.rect(4, 32, 52, 32, ':').rect(27, 27, 29, 37, ':');
  m.rect(18, 28, 24, 30, 'W').rect(32, 28, 38, 30, 'W').rect(12, 34, 16, 35, 'W').rect(40, 34, 44, 35, 'W');
  m.rect(7, 27, 13, 27, 'W').rect(7, 28, 7, 30, 'W').rect(13, 28, 13, 30, 'W').dots('$', 10, 28);   // the islet: wade in from the south
  m.dots('B', 16, 31, 26, 34, 30, 30, 40, 31).dots('5', 46, 30).dots('6', 9, 34).dots('P', 20, 33, 36, 33, 20, 31, 36, 31);
  // -- east: the Coffin Crypt (lever at the back) --
  m.rect(40, 11, 52, 24, '.').rect(45, 25, 47, 26, '.');
  for (const y of [13, 16, 19, 22]) m.dots('c', 42, y, 44, y, 48, y, 50, y);
  m.dots('L', 46, 11).dots('m', 43, 15, 49, 15, 46, 20).dots('n', 46, 14).dots('w', 40, 11, 52, 11).dots('C', 52, 24).dots('i', 44, 11, 48, 11);
  // -- west: the Bone Store --
  m.rect(4, 11, 16, 24, ',').rect(14, 25, 16, 26, ',');
  m.dots('b', 5, 12, 8, 14, 13, 13, 15, 16, 6, 19, 12, 20, 14, 22, 7, 23, 10, 15).dots('t', 6, 16, 14, 18, 8, 21).dots('w', 4, 11, 16, 11);
  m.dots('C', 10, 11).dots('7', 10, 18).dots('P', 7, 17, 13, 17);
  // -- the Nave: pews, the silent choir, the bell --
  m.rect(17, 39, 39, 53, '.').rect(26, 38, 30, 38, '.');
  for (const y of [44, 46, 48, 50]) m.rect(20, y, 25, y, 'h').rect(31, y, 36, y, 'h');
  m.dots('s', 22, 41, 24, 41, 26, 41, 30, 41, 32, 41, 34, 41).dots('&', 28, 40).dots('N', 18, 42, 38, 42);
  m.dots('P', 18, 45, 38, 45, 18, 49, 38, 49).dots('1', 25, 53).dots('i', 31, 53).dots('4', 28, 47).dots('@', 28, 52).dots('<', 28, 54);
  // -- sacristy (west, loops back to the transept) and the Keeper's side chapel (east) --
  m.rect(5, 39, 13, 47, '.').rect(14, 42, 16, 44, '.').rect(8, 38, 10, 38, '.');
  m.dots('d', 8, 43, 9, 43).dots('k', 5, 46, 6, 47, 5, 47).dots('C', 13, 40).dots('i', 5, 40);
  m.rect(43, 39, 50, 46, '.').rect(40, 42, 42, 44, '.');
  m.dots('K', 47, 39).dots('i', 45, 39, 49, 39).dots('t', 44, 45, 49, 45).dots('C', 50, 42);
  return m.rows();
}

export function buildChapel(): AreaBuild {
  return compile(sketch(), LEGEND, {
    id: 'chapel', name: 'The Drowned Chapel', ambient: 0x34304e, music: 'dungeon', floor: 'flagstone', walls: 'dungeon',
    regions: [
      { id: 'chapel_nave', name: 'The Drowned Chapel', music: 'dungeon', ambience: 'marsh', danger: 2 },
      { id: 'chapel_nave', name: 'The Nave', music: 'dungeon', ambience: 'marsh', danger: 2, rects: [[15, 38, 41, 54]] },
      { id: 'chapel_sacristy', name: 'The Sacristy', music: 'dungeon', ambience: 'marsh', danger: 1, rects: [[4, 38, 14, 48]] },
      { id: 'chapel_side', name: "Keeper's Chapel", music: 'dungeon', ambience: 'marsh', danger: 1, rects: [[42, 38, 51, 47]] },
      { id: 'chapel_transept', name: 'The Drowned Transept', music: 'dungeon', ambience: 'marsh', danger: 2, rects: [[3, 26, 53, 37]] },
      { id: 'chapel_coffins', name: 'The Coffin Crypt', music: 'dungeon', ambience: 'cave', danger: 3, rects: [[39, 10, 53, 25]] },
      { id: 'chapel_bones', name: 'The Bone Store', music: 'dungeon', ambience: 'cave', danger: 3, rects: [[3, 10, 17, 25]] },
      { id: 'chapel_stair', name: 'Crypt Stair', music: 'calm', ambience: 'cave', danger: 0, rects: [[21, 22, 35, 25]] },
      { id: 'chapel_crypt', name: 'The Choir Crypt', music: 'boss', ambience: 'cave', danger: 4, rects: [[19, 4, 37, 21]] },
      { id: 'chapel_flame', name: 'The First Flame', music: 'calm', ambience: 'none', danger: 0, rects: [[24, 0, 32, 3]] },
    ],
  });
}
