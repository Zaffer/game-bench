// Vale generator — hand-set places: village, graveyard, homestead, marsh farm & chapel, thornwood glades & camps,
// kiln yard (siege), the Hollow (boss arena), the Beacon; then interactables, spawn zones and POIs.
import { Gen, W, T, WALL, LOW, M_NONE, K_OPEN, K_BARE, smoothLine, alongLine, type Pt } from './core';
import { HART_TRAIL } from './terrain';
import type { SpawnZone } from '../types';

const used = new Set<number>();
/** place an interactable on the nearest free dry tile (spiral search) */
function put(g: Gen, type: string, tx: number, ty: number, extra: Record<string, unknown> = {}, wet = false) {
  let bx = tx, by = ty;
  search: for (let r = 0; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = tx + dx, y = ty + dy; if (!g.inb(x, y)) continue; const i = y * W + x;
    if (g.solid[i] || g.mask[i] !== M_NONE || used.has(i) || g.g[i] === T.water || (!wet && g.g[i] === T.shallows)) continue;
    bx = x; by = y; break search;
  }
  used.add(by * W + bx);
  return g.obj(type, bx, by, extra);
}
const npc = (g: Gen, id: string, x: number, y: number, story = true) => put(g, 'npc', x, y, { npcId: id, id: 'npc:' + id, story });
const lamp = (g: Gen, id: string, name: string, x: number, y: number, lit = false) => put(g, 'waylamp', x, y, { id: 'lamp:' + id, name, lit });

function village(g: Gen): void {
  // streets & square
  g.rect(126, 130, 136, 138, T.cobble); g.rect(117, 131, 126, 132, T.cobble); g.rect(135, 119, 136, 129, T.cobble);
  g.rect(137, 135, 143, 136, T.cobble); g.rect(141, 137, 143, 142, T.cobble); g.rect(127, 126, 134, 129, T.planks);
  // palisade with three gates (north -> Rise/Fallow Rise, south -> Tallow Road, west -> graveyard/quarry)
  g.wallX('palisade_x', 116, 146, 118, WALL, [[135, 136]]); g.wallX('palisade_x', 116, 146, 143, WALL, [[141, 143]]);
  g.wallY('palisade_y', 116, 119, 142, WALL, [[131, 132]]); g.wallY('palisade_y', 146, 119, 142, WALL);
  g.obj('gate', 135, 118, { id: 'gate:north', gateId: 'gate_north', axis: 'x', open: true, x: 136, y: 118.5, w: 2 });
  g.obj('gate', 142, 143, { id: 'gate:south', gateId: 'gate_south', axis: 'x', open: true, w: 3 });
  g.obj('gate', 116, 131, { id: 'gate:west', gateId: 'gate_west', axis: 'y', open: true, x: 116.5, y: 132, w: 2 });
  // buildings
  g.big('inn', 129, 123, 4, 3); g.big('chandlery', 138, 130, 3, 2); g.big('smithy', 121, 133, 3, 3);
  g.big('house_a', 118, 120, 3, 3); g.big('house_a', 123, 120, 3, 3); g.big('house_b', 139, 121, 3, 2); g.big('house_a', 142, 126, 3, 3);
  g.big('house_c', 118, 126, 2, 2); g.big('house_b', 118, 138, 3, 2); g.big('house_c', 125, 140, 2, 2); g.big('house_a', 131, 139, 3, 3);
  g.big('house_b', 136, 139, 3, 2); g.big('house_c', 144, 138, 2, 2);
  // dressing
  g.prop('well', 131, 134); g.prop('bench', 127, 128); g.prop('bench', 134, 126); g.prop('table', 128, 128);
  g.prop('market_stall', 127, 137); g.prop('market_stall', 129, 137); g.prop('cart', 135, 138); g.prop('hay_bale', 117, 141); g.prop('hay_bale', 118, 141);
  g.prop('crate', 121, 136); g.prop('barrel', 122, 136); g.prop('sacks', 141, 132); g.prop('barrel', 133, 123); g.prop('hay_bale', 145, 121); g.prop('cart', 144, 123);
  g.prop('fence_x', 121, 127); g.prop('fence_x', 122, 127); g.prop('fence_x', 123, 127); g.prop('hedge', 139, 127); g.prop('hedge', 139, 128);
  put(g, 'brazier', 128, 126, { id: 'brazier:inn_hearth', lit: true, name: 'Inn Hearth' });
  put(g, 'card_table', 134, 129, { id: 'card_table:inn' });
  put(g, 'noticeboard', 133, 135, { id: 'noticeboard' });
  lamp(g, 'hearth', 'Hearth Lamp', 130, 132, true);
  const posts: Pt[] = [[134, 120], [137, 126], [123, 130], [118, 133], [137, 134], [140, 137], [144, 141], [127, 139], [121, 124], [143, 124]];
  posts.forEach((p, k) => put(g, 'lamp_post', p[0], p[1], { id: 'post:' + (k + 1), lit: true }));
  npc(g, 'sabine', 131, 127); npc(g, 'odile', 133, 128); npc(g, 'brannoch', 129, 129); npc(g, 'marta', 132, 128);
  npc(g, 'finch', 137, 133); npc(g, 'hob', 125, 135); npc(g, 'tam', 132, 135);
  const vill: Pt[] = [[128, 133], [135, 132], [122, 131], [140, 135], [129, 136], [136, 124]];
  vill.forEach((p, k) => npc(g, 'villager_' + (k + 1), p[0], p[1], false));
  put(g, 'critter', 120, 140, { def: 'hen' }); put(g, 'critter', 144, 131, { def: 'hen' }); put(g, 'critter', 122, 128, { def: 'piglet' });

  // graveyard + the Pit ring (duels) west of the palisade
  g.rect(104, 133, 114, 142, T.grass, K_OPEN);
  g.disc(106.5, 136.5, 2.7, T.flagstone, { keep: K_BARE });
  g.wallX('stonewall_x', 104, 114, 143, LOW); g.wallY('stonewall_y', 115, 134, 142, LOW); g.prop('stonewall_post', 115, 143);
  for (let y = 135; y <= 141; y += 2) for (let x = 110; x <= 113; x++) if ((x + y) % 5) g.prop(x % 2 ? 'gravestone_a' : 'gravestone_b', x, y);
  g.prop('grave_cross', 104, 141); g.prop('gravestone_a', 106, 141); g.prop('gravestone_b', 108, 141); g.prop('dead_tree_a', 109, 138, WALL, { fadeWhenBehind: true });
  put(g, 'candles', 109, 135, { lit: true }); npc(g, 'greaves', 108, 133);
  put(g, 'trigger', 106, 136, { triggerId: 'pit_ring', r: 3, once: false });

  // mill pond
  g.prop('dock_post', 139, 149, 0); g.prop('dock_post', 141, 149, 0); g.prop('boat', 143, 152, 0);
  put(g, 'fishing_spot', 140, 150, { id: 'fish:mill_pond' });
  g.prop('willow_a', 146, 151, WALL, { fadeWhenBehind: true }); g.prop('bench', 138, 148);

  // Fallow Rise homestead: 14x14 build plot (144..157, 106..119) fenced, gaps west and south
  g.rect(144, 106, 157, 119, T.grass, K_BARE);
  g.wallX('fence_x', 143, 158, 105, LOW); g.wallX('fence_x', 143, 158, 120, LOW, [[150, 151]]);
  g.wallY('fence_y', 143, 106, 119, LOW, [[112, 113]]); g.wallY('fence_y', 158, 106, 119, LOW, [[112, 113]]);
  g.big('house_c', 146, 102, 2, 2); g.prop('scarecrow', 150, 103); g.prop('cart', 153, 103); g.prop('well', 141, 108);
  g.obj('build_site', 150, 112, { id: 'build:fallow_rise', x: 151, y: 113, x0: 144, y0: 106, w: 14, h: 14 });
  put(g, 'bell', 142, 110, { id: 'bell:fallow_rise' }); lamp(g, 'fallow_rise', 'Fallow Rise Waylamp', 142, 114);
}

function marsh(g: Gen): void {
  // Fenwick's stilt-farm
  g.rect(85, 173, 93, 179, T.planks); g.disc(89.5, 169.5, 3.2, T.tilled, { keep: K_BARE }); g.rect(89, 172, 90, 172, T.planks);
  g.big('house_b', 86, 173, 3, 2); g.prop('hay_bale', 92, 173); g.prop('sacks', 93, 174); g.prop('scarecrow', 89, 168); g.prop('boat', 94, 178, 0);
  g.prop('dock_post', 85, 180, 0); g.prop('dock_post', 93, 180, 0); g.prop('fence_x', 87, 167); g.prop('fence_x', 91, 167);
  npc(g, 'fenwick', 89, 176); lamp(g, 'fenwick', "Fenwick's Lamp", 88, 178);
  put(g, 'critter', 91, 170, { def: 'hen' }); put(g, 'critter', 96, 180, { def: 'frog' }, true); put(g, 'critter', 110, 176, { def: 'frog' }, true);
  // Drowned Chapel on a flagstone islet
  g.disc(80, 210.5, 5.2, T.flagstone, { keep: K_BARE, wob: 0.8 });
  g.big('chapel', 78, 206, 4, 4); g.prop('bell_post', 84, 208); g.prop('statue_keeper', 76, 211);
  for (const p of [[74, 207], [75, 214], [85, 213], [83, 215], [73, 211], [86, 206]] as Pt[]) g.prop(p[0] % 2 ? 'gravestone_a' : 'grave_cross', p[0], p[1]);
  g.obj('door', 80, 210, { id: 'door:chapel', to: 'chapel', label: 'The Drowned Chapel', arrival: 'from_vale' });
  lamp(g, 'chapel_door', 'Chapel Door Waylamp', 83, 211);
  lamp(g, 'marsh_edge', 'Marsh Edge Waylamp', 119, 172);
  ([[110, 174], [99, 177], [87, 187], [83, 198], [82, 205], [74, 187], [93, 194]] as Pt[]).forEach((p, k) => put(g, 'brazier', p[0], p[1], { id: 'brazier:marsh_' + (k + 1), lit: false }));
}

function thornwood(g: Gen): void {
  const clear = (x: number, y: number, r: number, t: number | null = null) => g.disc(x + 0.5, y + 0.5, r, t, { wob: 1.1, keep: K_OPEN, fallback: T.grass, skipWater: true });
  clear(158, 92, 4); clear(172, 76, 5); clear(181, 58, 4); clear(200, 88, 4.5); clear(202, 60, 5); clear(150, 67, 5.5); clear(162, 54, 5.5); clear(174, 91, 3.5);
  // Wren's grove
  clear(155, 80, 6.5, T.meadow); g.disc(151.5, 82.5, 1.8, T.tilled, { keep: K_BARE });
  g.prop('kennel', 158, 82); g.prop('mushrooms_glow', 151, 82, 0); g.prop('mushrooms_glow', 152, 83, 0); g.prop('mushrooms_glow', 150, 83, 0);
  g.prop('log', 157, 76); g.prop('willow_a', 151, 77, WALL, { fadeWhenBehind: true });
  npc(g, 'wren', 155, 80); lamp(g, 'wren_grove', "Wren's Grove Waylamp", 153, 84);
  put(g, 'shrine_moth', 157, 78, { id: 'shrine:fetch', trick: 'fetch' });
  put(g, 'critter', 157, 83, { def: 'wolfpup' }); put(g, 'critter', 153, 78, { def: 'mothling_wild' }); put(g, 'critter', 172, 55, { def: 'mothling_wild' });
  lamp(g, 'thorn_gate', 'Thornwood Gate Waylamp', 158, 92); lamp(g, 'hart_trail', 'Hart Trail Waylamp', 181, 60);
  // Hart's glade: meadow ringed by standing stones
  clear(188, 46, 8.5, T.meadow);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + 0.4, x = Math.round(188.5 + Math.cos(a) * 7), y = Math.round(46.5 + Math.sin(a) * 7);
    if (k % 2) g.prop('statue_keeper', x, y, WALL); else g.big('rock_big', x - 1, y - 1, 2, 2, WALL, { fadeWhenBehind: false });
  }
  g.prop('mushrooms_glow', 187, 44, 0); g.prop('mushrooms_glow', 190, 48, 0); g.prop('flowers_a', 186, 47, 0);
  g.obj('boss', 188, 45, { id: 'boss:glimmerhart', def: 'glimmerhart', bossId: 'glimmerhart' });
  const tl = smoothLine(HART_TRAIL, 0.5), trail: Pt[] = [];
  for (let k = 0; k < 18; k++) { const p = alongLine(tl, k / 17); trail.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]); }
  g.obj('track', 158, 92, { id: 'track:hart', trail, kind: 'hart' });
  // poacher camps
  const camp = (cx: number, cy: number, r: number, id: string, tents: Pt[]) => {
    clear(cx, cy, r, T.dirt);
    for (const p of tents) g.prop('tent', cx + p[0], cy + p[1], WALL, { fadeWhenBehind: true });
    g.prop('bedroll', cx + 2, cy + 1, 0); g.prop('crate', cx - 2, cy + 2); g.prop('log', cx + 1, cy - 2);
    put(g, 'campfire', cx, cy, { id: 'campfire:' + id, lit: true });
  };
  camp(188, 96, 7, 'poachers', [[-3, -3], [3, -3], [-4, 1]]);
  for (let x = 183; x <= 193; x++) if (x < 187 || x > 190) g.prop('palisade_x', x, 102, WALL);
  g.wallY('palisade_y', 194, 93, 101, WALL, [[96, 97]]);
  camp(206, 74, 6, 'poachers_2', [[-3, -2], [2, -3]]);
  // the beach north of the glade
  g.disc(190.5, 20.5, 4, T.sand, { keep: K_OPEN, skipWater: true }); g.prop('boat', 188, 19, LOW);
}

function quarry(g: Gen): void {
  // kiln yard: ring of crag with three lanes (east road, west to the Hollow, south to the slag flats)
  g.big('kiln', 59, 116, 2, 2); g.obj('kiln', 59, 116, { id: 'kiln', x: 60, y: 117, name: "Marta's Kiln" });
  g.prop('tent', 64, 116, WALL, { fadeWhenBehind: true }); g.prop('crate', 65, 118); g.prop('sacks', 56, 116); g.prop('barrel', 57, 115); g.prop('table', 63, 124); g.prop('bedroll', 65, 117, 0);
  g.prop('minecart', 68, 123); for (let x = 69; x <= 78; x++) g.prop('rails_x', x, 123, 0);
  g.prop('minecart', 56, 125); g.prop('mine_support', 55, 113, WALL);
  const lanes: [string, Pt, Pt, Pt, Pt][] = [   // id, barricade a, barricade b, brazier, enemy entry marker
    ['east', [70, 120], [70, 123], [67, 119], [78, 124]], ['west', [51, 118], [51, 121], [54, 117], [47, 116]], ['south', [59, 131], [62, 131], [62, 128], [61, 138]],
  ];
  for (const [id, a, b, br, m] of lanes) {
    put(g, 'barricade_spot', a[0], a[1], { id: `barricade:${id}_a`, lane: id }); put(g, 'barricade_spot', b[0], b[1], { id: `barricade:${id}_b`, lane: id });
    put(g, 'brazier', br[0], br[1], { id: 'brazier:kiln_' + id, lit: false, lane: id });
    g.obj('marker', m[0], m[1], { id: 'siege_lane:' + id, markerId: 'siege_lane_' + id, lane: id });
  }
  put(g, 'barrel_oil', 57, 123, { id: 'kiln_barrel_1' }); put(g, 'barrel_oil', 64, 121, { id: 'kiln_barrel_2' });
  g.obj('marker', 60, 120, { id: 'post:marta_kiln', markerId: 'marta_kiln_post' }); lamp(g, 'kiln_camp', 'Kiln Camp Waylamp', 62, 122);
  // slag flats & terraces
  g.disc(62.5, 140.5, 6, T.cinder, { wob: 1, keep: K_OPEN }); g.disc(82.5, 138.5, 5, null, { wob: 1, keep: K_OPEN, fallback: T.rock });
  g.disc(46.5, 100.5, 5, null, { wob: 1, keep: K_OPEN, fallback: T.rock }); g.disc(58.5, 94.5, 5, T.cinder, { wob: 1, keep: K_OPEN });
  g.prop('minecart', 60, 143); g.prop('crystal_a', 57, 92); g.prop('crystal_a', 60, 91); g.prop('mine_support', 44, 98, WALL);
  // the Hollow: open boss arena at the collapsed mine mouth, ringed by slag heaps
  g.prop('mine_wall', 31, 113, WALL); g.prop('mine_wall', 31, 114, WALL); g.prop('mine_wall', 31, 115, WALL); g.prop('mine_support', 32, 112, WALL); g.prop('mine_support', 32, 116, WALL);
  g.prop('hole', 32, 114, LOW); g.prop('minecart', 34, 116);
  for (const p of [[35, 108], [41, 108], [33, 119], [41, 120]] as Pt[]) g.big('rock_big', p[0], p[1], 2, 2, WALL, { fadeWhenBehind: false });
  for (const p of [[38, 108], [44, 111], [44, 118], [37, 121], [32, 110]] as Pt[]) g.prop('rock_b', p[0], p[1]);
  g.prop('crystal_gloam', 33, 112, LOW); g.prop('bones', 36, 118, 0); g.prop('bones', 40, 111, 0);
  ([[35, 111], [42, 111], [35, 118], [42, 118]] as Pt[]).forEach((p, k) => put(g, 'barrel_oil', p[0], p[1], { id: 'hollow_barrel_' + (k + 1) }));
  g.obj('boss', 36, 114, { id: 'boss:hollow_maw', def: 'hollow_maw', bossId: 'hollow_maw' });
  lamp(g, 'mine_mouth', 'Mine Mouth Waylamp', 48, 117);
}

function rise(g: Gen): void {
  for (const p of [[113, 84], [105, 66], [98, 50], [84, 34]] as Pt[]) g.disc(p[0] + 0.5, p[1] + 0.5, 5, null, { wob: 1, keep: K_OPEN, fallback: T.moor });
  g.trail([[90.5, 33.5], [84.5, 34.5]], 0.8, T.path, { verge: 1 });
  g.disc(90.5, 31.5, 4.5, T.flagstone, { keep: K_BARE, wob: 0.6 });
  g.big('beacon_tower', 89, 27, 3, 3); g.prop('statue_keeper', 87, 31, WALL); g.prop('statue_keeper', 94, 31, WALL);
  g.prop('gravestone_a', 95, 27); g.prop('gravestone_b', 96, 29); g.prop('grave_cross', 86, 27); g.prop('dead_tree_b', 97, 33, WALL, { fadeWhenBehind: true });
  g.obj('door', 90, 30, { id: 'door:beacon', to: 'beacon', label: 'The Beacon', arrival: 'from_vale' });
  lamp(g, 'rise_foot', "Rise Foot Waylamp", 121, 102);
  g.prop('dead_tree_a', 117, 96, WALL, { fadeWhenBehind: true }); g.prop('gravestone_a', 110, 80); g.prop('gravestone_b', 102, 62);
}

function road(g: Gen): void {
  lamp(g, 'tallow_road', 'Roadside Waylamp', 176, 162, false);
  g.prop('cart', 166, 153); g.prop('crate', 168, 153); g.prop('sacks', 165, 152);
  ([[167, 154], [165, 155], [168, 155]] as Pt[]).forEach((p, k) => put(g, 'barrel_oil', p[0], p[1], { id: 'cart_barrel_' + (k + 1) }));
  g.prop('log', 201, 187); g.prop('rock_b', 202, 189); g.prop('rock_a', 203, 188); g.prop('cart', 204, 190);   // road is shut behind you
  const signs: [number, number, string][] = [
    [144, 148, 'Gloamwick ↑ · Old Toll Bridge ← · Tallow Road →'], [126, 166, 'Saltmarsh ← · Gloamwick ↑'], [133, 113, "Keeper's Rise ↑ · Fallow Rise →"],
    [106, 130, 'Cinder Quarry ← · Graveyard ↓ · Gloamwick →'], [160, 96, "Thornwood ↑ · Wren's Grove ← · Fallow Rise ↓"], [166, 86, "Hart's Glade ↑ · Poacher's Hollow →"],
    [80, 126, 'Kiln Camp ← · North Terrace ↑'], [87, 182, "Drowned Chapel ↓ · Fenwick's ↑"], [119, 99, 'The Beacon ↑ · Gloamwick ↓'],
  ];
  signs.forEach((s, k) => put(g, 'sign', s[0], s[1], { id: 'sign:' + (k + 1), text: s[2] }));
}

function secrets(g: Gen): void {
  const chests: Pt[] = [[198, 183], [146, 157], [105, 140], [163, 133], [72, 188], [115, 188], [190, 99], [207, 72], [64, 142], [83, 140]];
  chests.forEach((p, k) => put(g, 'chest', p[0], p[1], { id: 'chest:' + (k + 1) }));
  const rare: Pt[] = [[58, 93], [191, 20], [70, 226], [83, 35]];
  rare.forEach((p, k) => put(g, 'chest_rare', p[0], p[1], { id: 'chest_rare:' + (k + 1) }));
  const caches: Pt[] = [[170, 159], [151, 131], [128, 110], [119, 197], [161, 55], [201, 61], [47, 101], [100, 52]];
  caches.forEach((p, k) => put(g, 'cache', p[0], p[1], { id: 'cache:' + (k + 1) }));
  const shrines: [number, number, string][] = [[139, 147, 'spark'], [85, 186, 'dazzle'], [150, 65, 'lullaby'], [107, 66, 'treat'], [61, 139, 'treat']];
  shrines.forEach(s => put(g, 'shrine_moth', s[0], s[1], { id: 'shrine:' + s[2] + (s[2] === 'treat' ? '_' + s[0] : ''), trick: s[2] }));
  const lore: Pt[] = [[180, 162], [134, 137], [107, 139], [152, 104], [129, 163], [87, 178], [78, 212], [160, 94], [186, 49], [63, 117], [48, 114], [93, 32]];
  lore.forEach((p, k) => put(g, 'lore', p[0], p[1], { id: 'lore:' + (k + 1), textId: 'lore_' + (k + 1) }));
  const trig: [string, number, number, number][] = [['intro_fog', 176, 160, 5], ['village_gate', 138, 140, 4], ['marsh_edge', 122, 168, 5], ['fenwick_farm', 89, 176, 5],
    ['thorn_gate', 158, 92, 4], ['hart_glade', 188, 46, 7], ['kiln_camp', 60, 120, 8], ['hollow', 38, 114, 7], ['rise_foot', 120, 100, 5], ['beacon_door', 90, 31, 3]];
  for (const [id, x, y, r] of trig) g.obj('trigger', x, y, { id: 'trigger:' + id, triggerId: id, r, once: true });
}

function spawns(g: Gen): void {
  type M = SpawnZone['mobs'];
  const zone = (id: string, x: number, y: number, r: number, danger: number, kind: SpawnZone['kind'], mobs: M, respawn: number, cap: number, clear = true) => {
    if (clear) g.disc(x + 0.5, y + 0.5, Math.max(3.6, r * 0.6), null, { wob: 0.8, keep: K_OPEN, fallback: T.grass });
    g.spawns.push({ id, x: x + 0.5, y: y + 0.5, r, danger, kind, mobs, respawn, cap });
  };
  const dim = (a: number, b: number): M[number] => ({ def: 'dimling', n: [a, b], when: 'night' });
  // Tallow Road & fields (danger 1)
  // the teaching road: one dimling, then a pair, then one new face at a time where its answer is at hand
  zone('road_fields', 160, 160, 5, 1, 'wander', [{ def: 'dimling', n: [1, 1], when: 'any' }], 300, 1);
  zone('road_pair', 150, 154, 5, 1, 'wander', [{ def: 'dimling', n: [2, 2], when: 'any' }], 300, 2);
  zone('gate_snuffer', 156, 149, 3, 1, 'patrol', [{ def: 'snuffer', n: [1, 1], when: 'night' }], 360, 1);      // runs for the gate lamp posts: cut it off (must sit > 12 tiles from any lit lamp or the zone never populates)
  zone('road_wolves', 163, 133, 7, 1, 'pack', [{ def: 'thornwolf', n: [2, 2], when: 'day' }, dim(2, 3)], 300, 2);
  zone('toll_bridge', 131, 163, 5, 1, 'ambush', [dim(2, 3), { def: 'poacher_blade', n: [1, 1], when: 'day', weight: 0.5 }], 300, 3, false);
  zone('west_road', 90, 128, 6, 1, 'wander', [dim(2, 4), { def: 'tusker', n: [1, 1], when: 'day', weight: 0.5 }], 280, 4);
  // Saltmarsh (danger 2)
  zone('marsh_mourners_e', 114, 186, 6, 2, 'wander', [{ def: 'mourner', n: [1, 1] }], 240, 2, false);      // first mourner: braziers at the marsh edge turn it to salt
  zone('marsh_lurkers', 95, 192, 6, 2, 'ambush', [{ def: 'lurker', n: [2, 3] }], 260, 3, false);
  zone('marsh_dimlings_w', 72, 186, 6, 2, 'wander', [{ def: 'dimling', n: [3, 5] }], 200, 5, false);
  zone('marsh_snuffers', 84, 196, 5, 2, 'patrol', [{ def: 'snuffer', n: [1, 2] }, { def: 'mourner', n: [1, 2], when: 'night' }], 280, 3, false);
  zone('marsh_choir', 66, 206, 6, 3, 'guard', [{ def: 'wailer', n: [1, 1] }, { def: 'pallbearer', n: [1, 1] }, { def: 'mourner', n: [1, 2] }], 480, 4, false);
  zone('marsh_mourners_s', 92, 224, 6, 2, 'wander', [{ def: 'mourner', n: [2, 4] }], 240, 4, false);
  zone('marsh_lurkers_deep', 70, 224, 6, 2, 'ambush', [{ def: 'lurker', n: [2, 4] }], 260, 4, false);
  zone('marsh_dimlings_e', 118, 196, 6, 2, 'wander', [{ def: 'dimling', n: [3, 5] }, { def: 'snuffer', n: [1, 1], weight: 0.4 }], 200, 5, false);
  zone('marsh_wailer', 56, 190, 5, 2, 'guard', [{ def: 'wailer', n: [1, 1] }, { def: 'dimling', n: [2, 3] }], 400, 4, false);
  // Thornwood (danger 2)
  zone('wood_wolves_1', 172, 76, 6, 2, 'pack', [{ def: 'thornwolf', n: [3, 4] }], 300, 4, false);
  zone('wood_wolves_2', 202, 60, 6, 2, 'pack', [{ def: 'thornwolf', n: [3, 5] }], 300, 5, false);
  zone('wood_wolves_3', 162, 54, 6, 2, 'pack', [{ def: 'thornwolf', n: [2, 4] }], 300, 4, false);
  zone('wood_tusker_1', 150, 67, 6, 2, 'wander', [{ def: 'tusker', n: [1, 2] }], 360, 2, false);
  zone('wood_tusker_2', 200, 88, 5, 2, 'wander', [{ def: 'tusker', n: [1, 2] }], 360, 2, false);
  zone('poacher_camp', 188, 96, 7, 2, 'guard', [{ def: 'poacher_blade', n: [2, 3] }, { def: 'poacher_bow', n: [1, 2] }], 600, 5, false);
  zone('poacher_camp_2', 206, 74, 6, 2, 'guard', [{ def: 'poacher_blade', n: [1, 2] }, { def: 'poacher_bow', n: [2, 2] }], 600, 4, false);
  zone('wood_dimlings', 174, 91, 4, 2, 'wander', [dim(3, 5)], 220, 5, false);
  zone('wood_patrol', 193, 34, 4, 2, 'patrol', [{ def: 'poacher_bow', n: [1, 2], when: 'day' }, dim(2, 4)], 400, 4);
  // Cinder Quarry (danger 3)
  zone('quarry_slag', 62, 140, 6, 3, 'wander', [{ def: 'husk', n: [2, 3] }], 300, 3, false);
  zone('quarry_east', 82, 138, 5, 3, 'guard', [{ def: 'husk', n: [1, 2] }, dim(2, 4)], 300, 4, false);
  zone('quarry_west_terrace', 46, 100, 5, 3, 'ambush', [{ def: 'husk', n: [2, 4] }], 320, 4, false);
  zone('quarry_north_terrace', 58, 94, 5, 3, 'guard', [{ def: 'husk', n: [2, 3] }, { def: 'snuffer', n: [1, 1], weight: 0.5 }], 320, 4, false);
  zone('quarry_ramp', 77, 110, 4, 3, 'wander', [{ def: 'husk', n: [1, 2] }, dim(2, 3)], 300, 3);
  // Keeper's Rise (danger 4)
  zone('rise_pallbearers', 113, 84, 5, 4, 'wander', [{ def: 'mourner', n: [1, 1] }, { def: 'dimling', n: [2, 3] }], 420, 4, false);   // id kept; the pallbearers now stand higher up
  zone('rise_wailers', 105, 66, 5, 4, 'wander', [{ def: 'wailer', n: [1, 1] }, { def: 'dimling', n: [2, 3] }], 420, 4, false);
  zone('rise_swarm', 98, 50, 5, 4, 'wander', [{ def: 'pallbearer', n: [1, 1] }, { def: 'dimling', n: [3, 4] }], 300, 5, false);
  zone('rise_vigil', 84, 34, 5, 4, 'guard', [{ def: 'pallbearer', n: [1, 1] }, { def: 'wailer', n: [1, 1] }, { def: 'mourner', n: [1, 2] }], 480, 4, false);
  // shore
  zone('shore_lurkers', 190, 22, 4, 2, 'ambush', [{ def: 'lurker', n: [1, 2] }], 360, 2, false);
}

function pois(g: Gen): void {
  const P: [string, string, number, number, string][] = [
    ['tallow_road_start', 'The Tallow Road', 182, 168, 'road'], ['road_waylamp', 'Roadside Waylamp', 176, 162, 'road'], ['oil_cart', 'Overturned Oil Cart', 166, 154, 'road'],
    ['village_gate', 'Gloamwick Gate', 142, 142, 'village'], ['village', 'Gloamwick', 131, 131, 'village'], ['inn', 'The Guttered Candle', 131, 128, 'village'],
    ['chandlery', "Finch's Chandlery", 137, 133, 'village'], ['smithy', "Hob's Smithy", 125, 135, 'village'], ['well', 'The Well', 131, 134, 'village'],
    ['noticeboard', 'Noticeboard', 133, 135, 'village'], ['hearth_lamp', 'Hearth Lamp', 130, 132, 'village'], ['graveyard', 'Graveyard', 108, 133, 'village'],
    ['pit', 'The Pit', 106, 135, 'village'], ['fallow_rise', 'Fallow Rise', 150, 112, 'homestead'], ['mill_pond', 'Mill Pond', 140, 150, 'road'],
    ['toll_bridge', 'Old Toll Bridge', 131, 160, 'road'], ['marsh_edge', 'Marsh Edge', 122, 168, 'marsh'], ['saltmarsh', 'The Saltmarsh', 86, 196, 'marsh'],
    ['fenwick_farm', "Fenwick's Stilt-farm", 89, 176, 'marsh'], ['drowned_chapel', 'The Drowned Chapel', 80, 210, 'marsh'], ['thornwood', 'The Thornwood', 170, 80, 'thornwood'],
    ['thornwood_lamp_1', 'Thornwood Waylamp', 158, 92, 'thornwood'], ['wren_grove', "Wren's Grove", 155, 80, 'thornwood'], ['poacher_camp', 'Poacher Camp', 188, 96, 'thornwood'],
    ['poacher_camp_2', "Poachers' Upper Camp", 206, 74, 'thornwood'], ['hart_glade', "Hart's Glade", 188, 46, 'thornwood'], ['beach', 'Wrecker’s Strand', 190, 21, 'shore'],
    ['quarry', 'Cinder Quarry', 62, 118, 'quarry'], ['kiln_camp', 'Kiln Camp', 60, 120, 'quarry'], ['kiln', "Marta's Kiln", 60, 119, 'quarry'],
    ['mine_mouth', 'Mine Mouth', 38, 114, 'quarry'], ['hollow', 'The Hollow', 38, 114, 'quarry'], ['slag_flats', 'Slag Flats', 62, 140, 'quarry'],
    ['causeway', "Keeper's Causeway", 120, 100, 'rise'], ['keepers_rise', "Keeper's Rise", 104, 64, 'rise'], ['beacon_tower', 'The Beacon', 90, 30, 'rise'],
  ];
  for (const [id, name, x, y, reg] of P) g.poi(id, name, x + 0.5, y + 0.5, reg);
  // make sure the tile under every story POI is clear ground for NPC posts / markers
  for (const [id, , x, y] of P) if (!g.solid[y * W + x] && g.mask[y * W + x] !== M_NONE && id !== 'thornwood' && id !== 'saltmarsh') g.disc(x + 0.5, y + 0.5, 2, null, { keep: K_OPEN });
}

export function buildPlaces(g: Gen): void {
  used.clear();
  village(g); marsh(g); thornwood(g); quarry(g); rise(g); road(g); spawns(g); secrets(g); pois(g);
}
