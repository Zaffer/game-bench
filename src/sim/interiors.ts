// Interior zones: the Marigold's stern, the sea-cave, the Candle, the Trench, the Deeps (endless).
import { Zone, T, POI } from './map';
import { RNG, fbm, TAU } from './util';
import type { World } from './world';

function sealAndDress(z: Zone, rockEdge: string[] | null, rng: RNG) {
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) {
    if (z.type[y * z.w + x] !== T.VOID) continue;
    z.setSolidTile(x, y, 1);
    if (!rockEdge) continue;
    // rocks on void tiles that touch floor (visual cave wall)
    let edge = false;
    for (const [ox, oy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1]]) { const nx = x + ox, ny = y + oy; if (z.inb(nx, ny) && z.type[ny * z.w + nx] !== T.VOID) edge = true; }
    if (edge && rng.chance(0.8)) z.addProp(rng.pick(rockEdge), x + 0.5 + rng.range(-0.2, 0.2), y + 0.5 + rng.range(-0.2, 0.2), { solid: false });
  }
}
function room(z: Zone, x0: number, y0: number, x1: number, y1: number, floor: number, wx: string, wy: string) {
  z.fill(x0, y0, x1, y1, floor, 2);
  for (let x = x0; x <= x1; x++) if (z.tAt(x, y0 - 1) === T.VOID) z.addProp(wx, x + 0.5, y0 + 0.02, { solid: false });
  for (let y = y0; y <= y1; y++) if (z.tAt(x0 - 1, y) === T.VOID) z.addProp(wy, x0 + 0.02, y + 0.5, { solid: false });
}
/** Walls take the height of the floor beside them, so water depth does not dip at the edge of a room. */
function levelVoid(z: Zone) {
  const known = new Uint8Array(z.w * z.h); for (let i = 0; i < known.length; i++) known[i] = z.type[i] !== T.VOID ? 1 : 0;
  for (let pass = 0; pass < 2; pass++) {
    const src = z.elev.slice(), k0 = known.slice();
    for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) {
      const i = y * z.w + x; if (k0[i]) continue; let m = -1;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const nx = x + ox, ny = y + oy; if (z.inb(nx, ny) && k0[ny * z.w + nx]) m = Math.max(m, src[ny * z.w + nx]); }
      if (m > 0) { z.elev[i] = m; known[i] = 1; }
    }
  }
}
const setE = (z: Zone, x0: number, y0: number, x1: number, y1: number, e: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (z.inb(x, y) && z.type[y * z.w + x] !== T.VOID) z.elev[y * z.w + x] = e; };
/** A low basin in a cave floor: dry when the swell draws out, deep when it comes in. */
const sump = (z: Zone, cx: number, cy: number, r: number, depth: number) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { if (!z.inb(x, y) || z.type[y * z.w + x] === T.VOID) continue; const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d >= 1) continue; const k = d < 0.5 ? 1 : 1 - (d - 0.5) / 0.5; const i = y * z.w + x; z.elev[i] = Math.min(z.elev[i], 2 - depth * k); } };
const S = (z: Zone, x: number, y: number, table: string, n = 1, rad = 0, tag?: string) => z.spawns.push({ x, y, table, n, rad, tag });

function genStern(): Zone {
  const z = new Zone('stern', 60, 36); z.interior = true; z.name = 'Stern of the Marigold'; z.ambient = [0.36, 0.42, 0.56]; z.music = 'deep';
  const rng = new RNG(4401);
  const R = (a: number, b: number, c: number, d: number) => room(z, a, b, c, d, T.IPLANK, 'wallh_x', 'wallh_y');
  R(3, 23, 11, 31);       // entry hold
  R(12, 26, 14, 27);      // passage
  R(15, 21, 27, 32);      // cargo deck
  R(20, 17, 22, 20);      // ladder way north
  R(17, 4, 23, 8); R(20, 9, 20, 9); // purser's cuddy, shut behind stacked cargo (optional)
  R(15, 10, 26, 16);      // galley
  R(12, 12, 14, 13);      // crawlway west
  R(3, 8, 11, 18);        // bilge
  R(27, 12, 29, 13);      // passage east
  R(30, 8, 42, 18);       // gun deck
  R(36, 5, 38, 7);        // officers' passage
  R(32, 19, 34, 24);      // powder room (side)
  R(30, 25, 38, 31);
  R(43, 12, 45, 13);      // to the cabin
  R(46, 5, 57, 19);       // captain's cabin (boss)
  z.exits.push({ x: 4.5, y: 27, r: 1.3, to: 'overworld', tx: POI.stern[0] + 0.6, ty: POI.stern[1] + 3.2, label: 'Climb out', need: 'boss_dead' });
  z.markers.entry = { x: 6, y: 27 };
  for (const [x, y] of [[8, 24.2], [18, 22], [26, 31], [17, 11.2], [25, 15], [5, 9.2], [10, 17], [31, 9.2], [41, 17], [36, 5.6], [31, 26.2], [47, 6.2], [56, 18], [56, 6.2], [47, 18]]) z.addProp('lantern_wreck', x, y);
  for (const [x, y, m] of [[9, 30, 'crate_stack'], [10.5, 24.2, 'barrel_stack'], [17, 31, 'crate_stack'], [26, 22.2, 'barrel_stack'], [16.2, 15.2, 'net_pile'], [24.5, 10.8, 'table'], [23, 11.5, 'stool'], [4.5, 17, 'crate_stack'], [10, 9, 'barrel_stack'], [33, 9, 'cannon'], [37, 9, 'cannon'], [41, 9, 'cannon'], [33, 17, 'cannon'], [39, 17, 'cannon'], [37, 30, 'crate_stack'], [52, 6.5, 'table'], [56, 12, 'ship_wheel'], [47.5, 17.5, 'crate_stack']] as [number, number, string][]) z.addProp(m, x, y);
  S(z, 21, 26, 'w_deck,w_deck,w_harp,jelly', 4, 3.2, 'st1'); S(z, 24.5, 30, 'jelly,scuttler,scuttler', 3, 1.5, 'st1b');
  S(z, 20, 13, 'scuttler,scuttler,scuttler,spitter,scuttler', 5, 2.5, 'st2');
  S(z, 7, 13, 'angler,jelly,jelly,jelly', 4, 2.5, 'st3');
  S(z, 36, 13, 'w_deck,w_brute!,w_lamp,w_deck,w_harp', 5, 3.5, 'st4'); // the gun deck is held by her bosun: an old one that will not be knocked off its swing
  S(z, 34, 28, 'w_harp,w_harp,jelly', 3, 2, 'st5');
  // deck heights: lowest by the breach in the entry hold, highest in the cabin — when the hull lets go, the way out fills first
  for (const [a, b, c, d2, e] of [[3, 23, 11, 31, 2.0], [12, 26, 14, 27, 2.04], [15, 21, 27, 32, 2.1], [20, 17, 22, 20, 2.2], [15, 10, 26, 16, 2.26], [12, 12, 14, 13, 2.2], [3, 8, 11, 18, 2.0], [27, 12, 29, 13, 2.29], [30, 8, 42, 18, 2.32], [36, 5, 38, 7, 2.32], [32, 19, 34, 24, 2.26], [30, 25, 38, 31, 2.2], [43, 12, 45, 13, 2.34], [46, 5, 57, 19, 2.36], [17, 4, 23, 9, 2.3]]) setE(z, a, b, c, d2, e);
  z.addProp('lantern_wreck', 22.4, 4.4); z.addProp('barrel_stack', 22.3, 7.4); z.addProp('crate_stack', 17.8, 7.5); z.addProp('stool', 19.6, 5.9);
  S(z, 20.5, 9.5, 'obj:box:crate_stack:', 1, 0); S(z, 20.5, 5, 'obj:read:table:read', 1, 0, 'manifest'); S(z, 18, 4.9, 'obj:chest:chest:chest', 1, 0, 'chest_stern3');
  S(z, 52, 12, 'boss:captain', 1, 0, 'captain');
  S(z, 5, 9.5, 'obj:chest:chest:chest', 1, 0, 'chest_stern'); S(z, 36.5, 30, 'obj:chest:chest:chest', 1, 0, 'chest_stern2'); S(z, 55.5, 7, 'obj:read:table:read', 1, 0, 'log');
  for (const [x, y] of [[7, 30.4], [19, 31], [25.5, 28], [22, 11.2], [23, 15.5], [9, 16.5], [32, 12], [40, 14], [35, 16.5], [33, 21], [33.5, 22.5], [32.5, 23.5], [48, 10], [50, 17]]) S(z, x, y, rng.chance(0.45) ? 'obj:barrel_oil:barrel_oil:' : 'obj:box:crate2:', 1, 0);
  sealAndDress(z, null, rng); levelVoid(z);
  return z;
}

function genCave(): Zone {
  const z = new Zone('cave', 44, 44); z.interior = true; z.name = 'Sea-cave under the Candle'; z.ambient = [0.37, 0.43, 0.56]; z.music = 'deep';
  const rng = new RNG(7702);
  const path: [number, number, number][] = [[6, 38, 3.2], [10, 33, 2.6], [15, 30, 2.4], [20, 31, 2.8], [25, 28, 2.4], [24, 21, 6.2], [17, 17, 2.2], [12, 13, 3.4], [18, 9, 2.2], [25, 8, 2.4], [31, 6, 3.2], [34, 14, 2.6], [36, 21, 3.4], [32, 26, 2.2]];
  const carve = (a: [number, number, number], b: [number, number, number]) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 0; i <= n; i++) { const t = i / n; z.blob(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, T.SILT, 2, 900 + i, 0.25); } };
  for (let i = 0; i < path.length - 1; i++) if (i !== 10) carve(path[i], path[i + 1]);
  carve(path[10], path[11]); carve(path[5], path[13]);
  // the bell room: past a sump that only lets you through dry-shod when the swell draws out (optional)
  const BR: [number, number, number][] = [[36, 21, 3.4], [39, 26.5, 1.5], [39.5, 33, 3.0]]; carve(BR[0], BR[1]); carve(BR[1], BR[2]);
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (z.type[y * z.w + x] === T.SILT && fbm(x / 4, y / 4, 17) > 0.6) z.type[y * z.w + x] = T.ROCK;
  z.exits.push({ x: 5, y: 39.5, r: 1.6, to: 'overworld', tx: POI.cave[0] + 5.5, ty: POI.cave[1] - 7.4, label: 'Back to the flats' });
  z.exits.push({ x: 31.5, y: 4.6, r: 1.5, to: 'lighthouse', tx: 8, ty: 10.5, label: 'Climb the well-stair', need: 'boss_dead' });
  S(z, 14, 30, 'scuttler,scuttler,urchin', 3, 2, 'cv1'); S(z, 20.5, 30.5, 'angler', 1, 0, 'cv2'); S(z, 24, 21, 'boss:oldglim', 1, 0, 'oldglim');
  S(z, 12, 13, 'spitter,spitter,scuttler', 3, 2.2, 'cv3'); S(z, 25, 8, 'angler!,jelly,jelly', 3, 1.5, 'cv4'); S(z, 36, 21, 'jelly,jelly,eel', 3, 2, 'cv5');
  S(z, 36.5, 22.5, 'obj:chest:chest:chest', 1, 0, 'chest_cave');
  // the cave breathes with the swell: three sumps fill and drain (see Story.update); eels wait in them
  sump(z, 24, 21, 5.6, 0.3); // Old Glim's hall takes a skin of water at the top of the swell
  sump(z, 12.5, 31.5, 3.0, 0.82); sump(z, 14.5, 15, 2.8, 0.82); sump(z, 21.5, 8.5, 2.8, 0.82); sump(z, 34.5, 17.5, 2.6, 0.82);
  sump(z, 39, 26.8, 2.1, 0.82); S(z, 39, 26.8, 'eel', 1, 0, 'sump4');
  for (let i = 0; i < 13; i++) { const an = -Math.PI / 2 + 0.75 + (TAU - 1.5) * i / 12; S(z, 39.5 + Math.cos(an) * 2.05, 33 + Math.sin(an) * 2.05, i === 6 ? 'obj:bellhang:bell_hook:ringbell' : 'obj:bellhang:ship_bell:ringbell', 1, 0, i === 6 ? 'bellhook' : 'bell' + (i > 6 ? i - 1 : i)); }
  S(z, 39.5, 33.3, 'obj:chest:chest:chest', 1, 0, 'chest_bells'); z.addProp('lantern_wreck', 39.5, 30.6);
  S(z, 12.5, 31.5, 'eel', 1, 0, 'sump1'); S(z, 14.5, 15, 'eel,eel', 2, 0.8, 'sump2'); S(z, 21.5, 8.5, 'eel', 1, 0, 'sump3');
  sealAndDress(z, ['rock_m1', 'rock_m2', 'rock_m3', 'rock_l1', 'rock_s1'], rng); levelVoid(z);
  for (let i = 0; i < 60; i++) { const x = rng.range(3, 41), y = rng.range(3, 41); if (z.tAt(x, y) !== T.VOID && z.free(x, y, 0.9)) z.addProp(rng.pick(['glowcap1', 'glowcap2', 'glowcap1', 'coral_d', 'anemone_d1', 'bones1', 'shell2']), x, y); }
  return z;
}

function genLighthouse(): Zone {
  const z = new Zone('lighthouse', 17, 17); z.interior = true; z.name = 'The Candle'; z.ambient = [0.62, 0.52, 0.44]; z.music = 'flood';
  const rng = new RNG(31);
  for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) if (Math.hypot(x + 0.5 - 8.5, y + 0.5 - 8.5) < 6.2) { z.type[y * 17 + x] = T.FLAG; z.elev[y * 17 + x] = 2; }
  for (let a = 0; a < 40; a++) { const an = Math.PI * (0.75 + 1.0 * a / 40); const x = 8.5 + Math.cos(an) * 6.3, y = 8.5 + Math.sin(an) * 6.3; z.addProp(Math.abs(Math.cos(an)) > Math.abs(Math.sin(an)) ? 'walls_y' : 'walls_x', x, y, { solid: false }); }
  z.exits.push({ x: 8.5, y: 14, r: 1.2, to: 'overworld', tx: POI.candle[0] + 0.4, ty: POI.candle[1] + 4, label: 'Unbar the door' });
  z.exits.push({ x: 4.2, y: 10.5, r: 1.0, to: 'cave', tx: 31, ty: 6.5, label: 'Down the well-stair' });
  z.addProp('bed', 12, 6.5); z.addProp('table', 8, 4.6); z.addProp('stool', 7, 5.2); z.addProp('forge', 4.6, 6.2); z.addProp('crate_stack', 12.5, 10.5); z.addProp('barrel_oil', 11.4, 11.6, { solid: true }); z.addProp('barrel_oil', 12.2, 12, { solid: true });
  z.addProp('lure_lamp', 9.6, 8.4, { tag: 'wreckinglamp' }); z.addProp('lamp_post', 5.5, 12); z.addProp('lamp_post', 11.5, 4.2);
  S(z, 9.6, 6, 'npc:ansel:npc_ansel:Ansel, keeper'); S(z, 8.6, 5.4, 'obj:read::read', 1, 0, 'ledger');
  sealAndDress(z, null, rng);
  return z;
}

function genTrench(): Zone {
  const z = new Zone('trench', 60, 60); z.interior = true; z.name = 'The Trench'; z.ambient = [0.27, 0.33, 0.5]; z.music = 'boss';
  const rng = new RNG(5150);
  z.blob(30, 22, 17, T.SILT, 2, 77, 0.2);
  for (let i = 0; i <= 24; i++) z.blob(30 + Math.sin(i * 0.5) * 2.2, 36 + i * 0.8, 3.4, T.SILT, 2, 800 + i, 0.3);
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if (z.type[y * 60 + x] === T.SILT && fbm(x / 5, y / 5, 3) > 0.62) z.type[y * 60 + x] = T.ROCK;
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if (z.type[y * 60 + x] !== T.VOID) z.elev[y * 60 + x] = 2 + (fbm(x / 6, y / 6, 41) - 0.5) * 0.5 + Math.max(0, 1 - Math.hypot(x - 30, y - 14) / 9) * 0.25; // the sea comes back into the low places first; the maw sits on a rise
  z.exits.push({ x: 30, y: 54.5, r: 1.8, to: 'overworld', tx: 232, ty: 133, label: 'Climb back to the flats', need: 'boss_dead' });
  S(z, 30, 11, 'boss:undertow', 1, 0, 'undertow');
  S(z, 21, 26, 'obj:lampspot:lamp_post:lampspot', 1, 0, 'spotA'); S(z, 39, 26, 'obj:lampspot:lamp_post:lampspot', 1, 0, 'spotB'); S(z, 30, 31, 'obj:lampspot:lamp_post:lampspot', 1, 0, 'spotC');
  S(z, 30.5, 49, 'w_deck,w_deck,jelly,jelly', 4, 2.2, 'tr1'); S(z, 30, 43.5, 'w_harp,w_harp,w_deck,angler', 4, 2.2, 'tr2'); S(z, 30, 38, 'w_brute!,w_lamp,w_deck,jelly,jelly', 5, 2.4, 'tr3');
  sealAndDress(z, ['rock_l1', 'rock_l2', 'rock_m1', 'rock_m2', 'stack1'], rng); levelVoid(z);
  for (let i = 0; i < 70; i++) { const x = rng.range(8, 52), y = rng.range(4, 56); if (z.tAt(x, y) !== T.VOID && z.free(x, y, 1.2) && Math.hypot(x - 30, y - 12) > 6 && Math.hypot(x - 30, y - 26) > 9) z.addProp(rng.pick(['vent', 'bones1', 'bones2', 'bloom_pod1', 'bloom_pod2', 'glowcap1', 'divesuit', 'ribs1']), x, y); }
  return z;
}

/** Endless roguelite descent. Each floor: a few caverns of escalating packs, a chest, and a choice: deeper or out. */
function genDeeps(w: World): Zone {
  const floor = w.flags.deepsFloor ?? 1;
  const MODS = ['', 'swarm', 'dark', 'elite', 'volatile', 'drowned'] as const; const NAMES: Record<string, string> = { '': '', swarm: ' · the Swarm', dark: ' · Lightless', elite: ' · the Old Ones', volatile: ' · Drifter bloom', drowned: ' · Drowned crew' };
  const rng = new RNG(9000 + floor * 77); const mod = floor < 2 ? '' : MODS[rng.int(0, MODS.length - 1)];
  const z = new Zone('deeps', 48, 40); z.interior = true; z.name = 'The Deeps — fathom ' + floor + NAMES[mod]; z.ambient = mod === 'dark' ? [0.07, 0.09, 0.16] : [0.16, 0.2, 0.34]; z.music = 'deep';
  const n = 3 + Math.min(2, Math.floor(floor / 3)); const nodes: [number, number, number][] = [[6, 20, 3.4]];
  for (let i = 1; i <= n; i++) nodes.push([6 + (36 * i) / n + rng.range(-2, 2), 20 + rng.range(-11, 11), rng.range(4.2, 6)]);
  for (let i = 0; i < nodes.length - 1; i++) { const a = nodes[i], b = nodes[i + 1]; const m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= m; k++) { const t = k / m; z.blob(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 2.2 + Math.sin(t * Math.PI) * 0.4, T.SILT, 2, 50 + k, 0.25); } }
  for (const nd of nodes) z.blob(nd[0], nd[1], nd[2], T.SILT, 2, 60 + nd[0], 0.2);
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (z.type[y * z.w + x] === T.SILT && fbm(x / 4, y / 4, floor) > 0.6) z.type[y * z.w + x] = T.ROCK;
  const packs = [['scuttler', 'urchin', 'spitter', 'scuttler'], ['w_deck', 'w_deck', 'w_harp', 'jelly'], ['eel', 'jelly', 'jelly', 'angler'], ['w_brute', 'w_lamp', 'w_deck', 'w_deck'], ['hullback', 'urchin', 'urchin', 'spitter'], ['w_brute!', 'w_harp', 'w_harp', 'jelly', 'jelly'], ['angler!', 'angler', 'jelly', 'jelly']];
  for (let i = 1; i < nodes.length; i++) { let p = packs[(rng.int(0, Math.min(packs.length - 1, 2 + floor)))]; if (mod === 'volatile') p = ['jelly', 'jelly', 'jelly', 'w_deck', 'jelly', 'jelly']; if (mod === 'drowned') p = ['w_deck', 'w_harp', 'w_brute', 'w_lamp', 'w_deck', 'w_harp']; if (mod === 'elite') p = p.map((d, k) => (k === 0 && !d.endsWith('!') ? d + '!' : d)); const cnt = Math.min(p.length + (mod === 'swarm' ? 3 : 1), 3 + Math.floor(floor / 2) + (mod === 'swarm' ? 3 : 0)); S(z, nodes[i][0], nodes[i][1], p.join(','), cnt, nodes[i][2] * 0.7, 'd' + i); }
  const last = nodes[nodes.length - 1];
  S(z, last[0] + 0.5, last[1] - 2.6, 'obj:chest:chest:chest', 1, 0, 'deeps'); S(z, last[0] - 2.4, last[1] + 2, 'obj:stairs:vent:descend'); S(z, last[0] + 3.2, last[1] + 2.2, 'obj:stairs:rowboat:surface');
  S(z, 7.5, 18.5, 'obj:stairs:rowboat:surface');
  sealAndDress(z, ['rock_l1', 'rock_m1', 'rock_m2', 'rock_m3', 'rock_l2'], rng);
  for (let i = 0; i < 50; i++) { const x = rng.range(3, 45), y = rng.range(3, 37); if (z.tAt(x, y) !== T.VOID && z.free(x, y, 1)) z.addProp(rng.pick(['vent', 'bones1', 'bloom_pod1', 'bloom_pod2', 'glowcap1', 'glowcap2', 'coral_d']), x, y); }
  void TAU;
  return z;
}

export function genInterior(id: string, w: World): Zone {
  switch (id) {
    case 'stern': return genStern();
    case 'cave': return genCave();
    case 'lighthouse': return genLighthouse();
    case 'trench': return genTrench();
    case 'deeps': return genDeeps(w);
  }
  throw new Error('unknown zone ' + id);
}
