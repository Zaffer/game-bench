// THE DROWNED CHAPEL (Lead A, "The Flame") — 56x56. Mourners, Snuffers and a choir that minds its own business.
//
// Route (bottom of the map = the chapel door, top = the First Flame):
//   narthex -> NAVE (pews; the choir sings and ignores you unless the bell is touched)
//   -> DROWNED TRANSEPT (sunk: always fogged unless a brazier burns; deep pools hide the way)
//        east arm, round the pools -> COFFIN CRYPT -> lever -> the crypt gate swings open
//        west arm -> rare chest on the islet, the Bone Store, and the sacristy loop back to the nave
//   -> CRYPT STAIR (waylamp) -> CHOIR CRYPT (the Choirmaster) -> the apse and the First Flame.
import { type AreaBuild } from '../types';
import { type Legend, compile, TALL, LOW, ELEV_SUNK } from './common';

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
  'X': { obj: { type: 'boss', id: 'boss_choirmaster', def: 'boss_choirmaster', bossId: 'choirmaster' }, poi: { id: 'choir_crypt', name: 'The Choir Crypt' } },
  'T': { obj: { type: 'trigger', id: 'choirmaster_arena', triggerId: 'choirmaster_arena', r: 3, once: true } },
  'F': { obj: { type: 'trigger', id: 'flame_altar', triggerId: 'flame_altar', r: 1.8, once: false }, poi: { id: 'first_flame', name: 'The First Flame' } },
  // ---- spawn zones (respawn 0: the dead stay dead in story dungeons) ----
  '4': { zone: { id: 'chapel_nave', r: 4, danger: 2, kind: 'wander', mobs: [{ def: 'mourner', n: [2, 2] }], respawn: 0, cap: 2 } },
  '5': { zone: { id: 'chapel_transept_east', r: 5, danger: 2, kind: 'guard', mobs: [{ def: 'mourner', n: [3, 3] }, { def: 'snuffer', n: [2, 2] }], respawn: 0, cap: 5 } },
  '6': { zone: { id: 'chapel_transept_west', r: 4, danger: 2, kind: 'ambush', mobs: [{ def: 'lurker', n: [2, 2] }, { def: 'mourner', n: [1, 1] }], respawn: 0, cap: 3 } },
  '7': { zone: { id: 'chapel_bone_store', r: 4, danger: 3, kind: 'guard', mobs: [{ def: 'mourner', n: [2, 3] }, { def: 'snuffer', n: [1, 1] }], respawn: 0, cap: 4 } },
};

// prettier-ignore
const MAP: string[] = [
  // MAP-BEGIN
  // MAP-END
];

export function buildChapel(): AreaBuild {
  return compile(MAP, LEGEND, {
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
