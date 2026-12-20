// THE BEACON (finale) — 48x48. Three stacked floors laid side by side, linked by stairs, then the lamp room.
//
//   FLOOR 1 (bottom-left, flagstone)  the undercroft: Pallbearers carry the dark in, Wailers call it down.
//   FLOOR 2 (bottom-middle, planks)   the oil loft: three braziers you want lit, a Dimling swarm and Snuffers who disagree.
//   FLOOR 3 (right, flagstone)        the gallery: a narrow walk round the open stairwell; Husks hold false lamps, Lurkers wait.
//   LAMP ROOM (top, round, 19 across) the dark lens, four rim braziers, Keeper Maren — and what is under her.
import { type AreaBuild } from '../types';
import { type Legend, compile, Sketch, TALL, LOW } from './common';

const stair = (id: string, arrival: string, label: string) => ({ type: 'door', id, to: 'beacon', arrival, label, stairs: true });
const LEGEND: Legend = {
  '#': { ground: 'void' },
  '.': { ground: 'flagstone' },
  '=': { ground: 'planks' },
  'V': { pit: true },                                          // the open stairwell
  'P': { deco: { frame: 'prop/dungeon_pillar', solid: TALL } },
  'k': { deco: { frame: 'prop/sacks', solid: LOW } },
  'j': { deco: { frame: 'prop/table', solid: LOW } },
  'O': { deco: { frame: 'prop/beacon_lens', solid: TALL, fw: 2, fh: 2 } },
  'o': { obj: { type: 'barrel_oil' } },
  'c': { obj: { type: 'crate' } },
  'i': { obj: { type: 'candles', lit: true } },
  // doors + stairs
  '<': { ground: 'flagstone', obj: { type: 'door', id: 'beacon_exit', to: 'vale', arrival: 'from_beacon', label: 'Leave the Beacon' } },
  '@': { arrival: ['entry', 'from_vale'] },
  '1': { obj: stair('beacon_stair_1_up', 'floor2', 'Stairs up') },
  'A': { arrival: 'floor1_stair' },
  'q': { obj: stair('beacon_stair_2_down', 'floor1_stair', 'Stairs down') },
  'b': { arrival: 'floor2' },
  '2': { obj: stair('beacon_stair_2_up', 'floor3', 'Stairs up') },
  'd': { arrival: 'floor2_stair' },
  'r': { obj: stair('beacon_stair_3_down', 'floor2_stair', 'Stairs down') },
  'e': { arrival: 'floor3' },
  '3': { obj: stair('beacon_stair_3_up', 'lamp_room', 'Stairs to the lamp room') },
  'f': { arrival: 'lamp_room_stair' },
  's': { obj: stair('beacon_stair_lamp_down', 'lamp_room_stair', 'Stairs down') },
  'g': { arrival: 'lamp_room' },
  '*': { obj: { type: 'waylamp', id: 'lamp_room_stair', lampId: 'lamp_room_stair', name: 'Lamp Room Stair', lit: false } },
  // lights
  'N': { obj: { type: 'brazier', id: 'beacon_loft_brazier_#', lit: false, group: 'loft' } },
  'R': { obj: { type: 'brazier', id: 'beacon_brazier_#', lit: false, group: 'lamp_room' } },
  // words
  'w': { obj: { type: 'lore', id: 'beacon_log_maren', textId: 'beacon_log_maren' } },
  // the lamp room
  'M': { obj: { type: 'npc', id: 'npc_maren', npcId: 'maren' } },
  'X': { obj: { type: 'boss', id: 'boss_maren', def: 'boss_maren', bossId: 'maren' } },
  'U': { obj: { type: 'boss', id: 'boss_undertow', def: 'boss_undertow', bossId: 'undertow', dormant: true } },
  'T': { obj: { type: 'trigger', id: 'lamp_room', triggerId: 'lamp_room', r: 3, once: true } },
  'H': { obj: { type: 'trigger', id: 'beacon_hearth', triggerId: 'beacon_hearth', r: 1.8, once: false }, poi: { id: 'beacon_hearth', name: 'The Beacon Hearth' } },
  // gauntlets (respawn 0)
  'z': { zone: { id: 'beacon_undercroft', r: 5, danger: 4, kind: 'guard', mobs: [{ def: 'pallbearer', n: [2, 2] }, { def: 'wailer', n: [2, 2] }], respawn: 0, cap: 4 } },
  'y': { zone: { id: 'beacon_loft', r: 5, danger: 4, kind: 'pack', mobs: [{ def: 'dimling', n: [6, 7] }, { def: 'snuffer', n: [2, 3] }], respawn: 0, cap: 10 } },
  'x': { zone: { id: 'beacon_gallery_west', r: 4, danger: 5, kind: 'guard', mobs: [{ def: 'husk', n: [2, 2] }, { def: 'lurker', n: [1, 2] }], respawn: 0, cap: 4 } },
  'v': { zone: { id: 'beacon_gallery_east', r: 4, danger: 5, kind: 'ambush', mobs: [{ def: 'husk', n: [2, 3] }, { def: 'lurker', n: [1, 1] }], respawn: 0, cap: 4 } },
};

function sketch(): string[] {
  const m = new Sketch(48, 48);
  // -- floor 1: the undercroft (15x13) --
  m.rect(3, 32, 17, 44, '.');
  m.dots('<', 10, 45).dots('@', 10, 43).dots('P', 6, 35, 14, 35, 6, 41, 14, 41).dots('z', 10, 37);
  m.dots('1', 17, 32).dots('A', 16, 33).dots('c', 3, 44, 4, 44).dots('k', 17, 44).dots('i', 3, 32);
  // -- floor 2: the oil loft (15x15) --
  m.rect(21, 31, 35, 45, '=');
  m.dots('q', 21, 45).dots('b', 22, 44).dots('N', 28, 34, 24, 40, 32, 40).dots('y', 28, 38);
  m.dots('o', 21, 31, 22, 31, 35, 45, 34, 45, 21, 38, 35, 38).dots('j', 28, 44).dots('2', 35, 31).dots('d', 34, 32);
  // -- floor 3: the gallery round the stairwell (3 wide) --
  m.rect(38, 24, 45, 45, '.').rect(41, 27, 42, 42, 'V');
  m.dots('r', 38, 45).dots('e', 39, 44).dots('x', 39, 34).dots('v', 44, 34).dots('c', 45, 45, 44, 45).dots('i', 38, 24);
  m.dots('*', 43, 25).dots('f', 44, 26).dots('3', 45, 24).dots('w', 41, 24);
  // -- the lamp room: round, 19 across --
  m.disc(24, 12, 9.5, '.');
  m.dots('O', 23, 11).dots('H', 24, 10).dots('M', 24, 9).dots('X', 24, 7).dots('U', 24, 15);
  m.dots('R', 18, 6, 30, 6, 18, 18, 30, 18).dots('T', 24, 18).dots('g', 24, 20).dots('s', 24, 21);
  return m.rows();
}

export function buildBeacon(): AreaBuild {
  return compile(sketch(), LEGEND, {
    id: 'beacon', name: 'The Beacon', ambient: 0x3a3654, music: 'dungeon', floor: 'flagstone', walls: 'dungeon',
    regions: [
      { id: 'beacon', name: 'The Beacon', music: 'dungeon', ambience: 'wind', danger: 4 },
      { id: 'beacon_undercroft', name: 'The Undercroft', music: 'dungeon', ambience: 'cave', danger: 4, rects: [[2, 31, 18, 46]] },
      { id: 'beacon_loft', name: 'The Oil Loft', music: 'dungeon', ambience: 'wind', danger: 4, rects: [[20, 30, 36, 46]] },
      { id: 'beacon_gallery', name: 'The Gallery', music: 'dungeon', ambience: 'wind', danger: 5, rects: [[37, 23, 46, 46]] },
      { id: 'beacon_lamp_room', name: 'The Lamp Room', music: 'boss', ambience: 'wind', danger: 5, rects: [[13, 1, 35, 22]] },
    ],
  });
}
