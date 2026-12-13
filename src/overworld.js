// Overworld generation: the isle of Hearthmere and its five regions.
import { Level } from './level.js';
import { T } from './terrain.js';
import { buildingSprite } from './buildings.js';
import { rng, fbm, vnoise, hash2, dist, clamp } from './util.js';

export const WORLD_SEED = 1337;
export const B = { MEADOW: 0, FOREST: 1, FEN: 2, PEAKS: 3, GLOAM: 4, FROST: 5 };
export const BIOMES = [
  { id: 'meadow', name: 'Hearthmere Meadows', lvl: [1, 5], amb: '#1a1830', music: 'meadow' },
  { id: 'forest', name: 'Whisperwood', lvl: [3, 9], amb: '#101a20', music: 'forest' },
  { id: 'fen', name: 'The Sunken Fen', lvl: [5, 12], amb: '#0e1a1a', music: 'fen' },
  { id: 'peaks', name: 'Cinder Peaks', lvl: [7, 15], amb: '#1e1012', music: 'peaks' },
  { id: 'gloam', name: 'The Gloamheart', lvl: [12, 18], amb: '#120a1c', music: 'gloam' },
  { id: 'frost', name: 'Frostfall Glade', lvl: [6, 12], amb: '#10182a', music: 'forest' },
];
const CENTERS = [[100, 100], [152, 60], [54, 148], [154, 154], [46, 46], [104, 34]];

export const POI = {
  village: [100, 100],
  lantern: [100, 100],
  home: [107, 106],
  waystones: {
    village: [103, 104], forest: [138, 70], fen: [66, 134], peaks: [138, 138], gloam: [70, 70], frost: [106, 44],
  },
  rifts: { forest: [166, 46], fen: [40, 162], peaks: [166, 166], final: [40, 40] },
  veil: [64, 64],
  obelisk: [96, 104],
  board: [104, 97],
  farm: [109, 99],
  pen: [91, 99],
  build: [100, 110],
};

export const LORE = [
  { at: [120, 88], title: 'Weathered Milestone', text: 'HEARTHMERE — 1 league. Keep to the lantern-light, traveller. The Gloam does not forgive the lost.' },
  { at: [150, 80], title: 'Mossy Stele', text: 'Here the Wardens planted the first Ember Heart, so the wood would remember warmth. The Thornmother grew around it like a fist around a coal.' },
  { at: [172, 66], title: 'Carved Root', text: 'We sang to the trees and the trees sang back. Then the singing stopped. — Sylvi, last of the Wood-Wardens' },
  { at: [70, 150], title: 'Sunken Marker', text: 'Grulmog was a frog once. A big one, granted. Then he swallowed a star that fell into the Fen, and named himself King.' },
  { at: [50, 132], title: 'Drowned Shrine', text: 'Those who drown in the Fen do not stay down. Burn the Wet ones with lightning — they conduct it beautifully.' },
  { at: [142, 160], title: 'Charred Tablet', text: 'Ashwing does not hunt. Ashwing waits. Every ember that falls from the peak is a promise of fire.' },
  { at: [170, 148], title: 'Obsidian Shard', text: 'Fire and storm together make the Overload. Frost and a heavy blow make the Shatter. Remember this, Warden.' },
  { at: [82, 74], title: 'Warden’s Oath', text: 'I carry the light so that others need not. I walk into the dark so that others may sleep. — The Warden’s Oath' },
  { at: [56, 56], title: 'Sera’s Journal (torn)', text: 'The Gloam speaks in Mother’s voice. It says the Lantern is a cage. It says I could set everyone free...' },
  { at: [104, 28], title: 'Frozen Inscription', text: 'The frostpups follow the coldest star. Offer them sunwheat and they will follow you instead.' },
  { at: [124, 120], title: 'Old Signpost', text: 'East: Whisperwood. West: the Fen. South: Cinder Peaks. North: Do not go north.' },
];

export function biomeAt(x, y) {
  const s = WORLD_SEED;
  // frost glade and gloam are fixed discs
  const dg = dist(x, y, 46, 46) + (fbm(x * 0.07, y * 0.07, s + 50, 3) - 0.5) * 8;
  if (dg < 30) return B.GLOAM;
  const df = dist(x, y, 104, 34) + (fbm(x * 0.09, y * 0.09, s + 60, 3) - 0.5) * 8;
  if (df < 14) return B.FROST;
  const wx = x + (fbm(x * 0.03, y * 0.03, s + 1, 3) - 0.5) * 36, wy = y + (fbm(x * 0.03 + 9, y * 0.03, s + 2, 3) - 0.5) * 36;
  let best = 0, bd = 1e9;
  const W = [1.35, 1, 1, 1];
  for (let i = 0; i < 4; i++) {
    const d = dist(wx, wy, CENTERS[i][0], CENTERS[i][1]) * W[i];
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

export function generateOverworld() {
  const W = 200, H = 200, s = WORLD_SEED;
  const L = new Level('overworld', W, H, s);
  const r = rng(s);
  // --- base terrain ---
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const edge = dist(x, y, 100, 100) + (fbm(x * 0.05, y * 0.05, s + 7, 3) - 0.5) * 22;
    const bio = biomeAt(x, y);
    L.biome[i] = bio;
    let g = T.GRASS;
    const n1 = fbm(x * 0.08, y * 0.08, s + 11, 4);
    const n2 = fbm(x * 0.05, y * 0.05, s + 13, 3);
    switch (bio) {
      case B.MEADOW:
        g = T.GRASS;
        if (n1 > 0.7) g = n1 > 0.76 ? T.DEEP : T.SHALLOW;
        else if (n1 > 0.67) g = T.SAND;
        break;
      case B.FOREST:
        g = n2 > 0.6 ? T.GRASS : T.FOREST;
        if (Math.abs(fbm(x * 0.04, y * 0.04, s + 17, 3) - 0.5) < 0.012) g = T.SHALLOW;
        break;
      case B.FEN:
        g = T.MUD;
        if (n1 > 0.52) g = n1 > 0.66 ? T.DEEP : T.SHALLOW;
        else if (n2 > 0.62) g = T.GRASS;
        break;
      case B.PEAKS:
        g = n2 > 0.55 ? T.BASALT : T.ASH;
        if (Math.abs(fbm(x * 0.045, y * 0.045, s + 19, 3) - 0.5) < 0.014 || n1 > 0.74) g = T.LAVA;
        break;
      case B.GLOAM:
        g = T.GLOAM;
        if (n1 > 0.7) g = T.VOID;
        break;
      case B.FROST:
        g = T.SNOW;
        if (n1 > 0.72) g = T.SHALLOW;
        break;
    }
    if (edge > 90) g = T.VOID;
    else if (edge > 87 && g !== T.VOID) g = bio === B.PEAKS ? T.BASALT : bio === B.GLOAM ? T.GLOAM : bio === B.FEN ? T.MUD : T.SAND;
    L.ground[i] = g;
  }
  // gloam barrier ring
  const gateA = Math.atan2(64 - 46, 64 - 46);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = dist(x, y, 46, 46) + (fbm(x * 0.07, y * 0.07, s + 50, 3) - 0.5) * 8;
    if (d > 28.2 && d < 30) {
      const a = Math.atan2(y - 46, x - 46);
      if (Math.abs(a - gateA) < 0.09) continue;
      if (L.ground[y * W + x] !== T.VOID) L.setBlock(x, y, 7, (x * 7 + y) % 5);
    }
  }
  // --- village ---
  buildVillage(L, r);
  // --- paths from village gates to waystones and rifts ---
  const P = POI;
  const paths = [
    [[110, 90], [126, 80], P.waystones.forest, [150, 62], P.rifts.forest],
    [[90, 110], [80, 122], P.waystones.fen, [52, 148], P.rifts.fen],
    [[110, 110], [124, 124], P.waystones.peaks, [154, 152], P.rifts.peaks],
    [[90, 90], [80, 80], P.waystones.gloam, P.veil, [52, 52], P.rifts.final],
    [[110, 90], [108, 66], P.waystones.frost],
  ];
  for (const pth of paths) for (let i = 0; i + 1 < pth.length; i++) carvePath(L, pth[i], pth[i + 1], r);
  // --- blocks (cliffs/outcrops) ---
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x;
    if (L.block[i] || L.ground[i] === T.VOID || L.ground[i] === T.DEEP || L.ground[i] === T.LAVA || L.ground[i] === T.DIRT || L.ground[i] === T.WOOD || L.ground[i] === T.COBBLE) continue;
    if (dist(x, y, 100, 100) < 22) continue;
    if (nearPOI(x, y, 5)) continue;
    const bio = L.biome[i];
    const rn = fbm(x * 0.11, y * 0.11, s + 23, 3);
    let kind = 0;
    if (bio === B.PEAKS && rn > 0.69) kind = 9;
    else if (bio === B.FOREST && rn > 0.74) kind = 1;
    else if (bio === B.MEADOW && rn > 0.76) kind = 2;
    else if (bio === B.FEN && rn > 0.78) kind = 10;
    else if (bio === B.FROST && rn > 0.7) kind = 6;
    else if (bio === B.GLOAM && rn > 0.74) kind = 7;
    if (kind && !nearPath(L, x, y, 2)) L.setBlock(x, y, kind, Math.floor(hash2(x, y, 3) * 6));
  }
  // --- props ---
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (L.block[i] || L.solid[i]) continue;
    const g = L.ground[i];
    if (g === T.DIRT || g === T.COBBLE || g === T.WOOD || g === T.SOIL || g === T.STONE) continue;
    if (dist(x, y, 100, 100) < 17) continue;
    const near = nearPOI(x, y, 3);
    const h = hash2(x, y, s + 31);
    const h2 = hash2(x, y, s + 37);
    const v = Math.floor(h2 * 12);
    const bio = L.biome[i];
    const dens = fbm(x * 0.06, y * 0.06, s + 41, 3);
    const pathNear = nearPath(L, x, y, 1);
    const tree = (type) => { if (!near && !pathNear) L.addProp(x, y, type, v, 'round'); };
    const deco = (type, solid = null) => { if (!near) L.addProp(x, y, type, v, solid); };
    if (g === T.SHALLOW) { if (h < (bio === B.FEN ? 0.12 : 0.04)) deco('reeds'); continue; }
    switch (bio) {
      case B.MEADOW: {
        const td = dens > 0.6 ? 0.08 : 0.018;
        if (h < td) tree(h2 < 0.6 ? 'oak' : 'birch');
        else if (h < td + 0.02) deco('bush');
        else if (h < td + 0.026) deco('rock', 'round');
        else if (h < td + 0.09) deco('grass');
        else if (h < td + 0.12) L.decal[i] = 1;
        break;
      }
      case B.FOREST: {
        const td = dens > 0.45 ? 0.2 : 0.06;
        if (h < td) tree(h2 < 0.45 ? 'pine' : h2 < 0.9 ? 'oak' : 'shroom');
        else if (h < td + 0.04) deco('bush');
        else if (h < td + 0.05) deco('stump', 'round');
        else if (h < td + 0.055) deco('boulder', 'round');
        else if (h < td + 0.1) deco('grass');
        break;
      }
      case B.FEN: {
        if (h < 0.035) tree('willow');
        else if (h < 0.06) tree('deadtree');
        else if (h < 0.1) deco('reeds');
        else if (h < 0.105) L.decal[i] = 3;
        else if (h < 0.11) deco('stump', 'round');
        break;
      }
      case B.PEAKS: {
        if (h < 0.03) tree('charred');
        else if (h < 0.05) deco('stalag', 'round');
        else if (h < 0.055) deco('crystal', 'round');
        else if (h < 0.075) deco('rock', 'round');
        else if (h < 0.09) L.decal[i] = 5;
        else if (h < 0.095) deco('bones');
        break;
      }
      case B.GLOAM: {
        if (h < 0.025) tree('gloamspire');
        else if (h < 0.05) tree('deadtree');
        else if (h < 0.058) deco('crystal', 'round');
        else if (h < 0.075) L.decal[i] = 4;
        break;
      }
      case B.FROST: {
        if (h < 0.12) { if (!near && !pathNear) L.addProp(x, y, 'pine', 1 + (v & ~1), 'round'); }
        else if (h < 0.14) deco('rock', 'round');
        else if (h < 0.15) deco('crystal', 'round');
        break;
      }
    }
  }
  // ruins in the forest & gloam
  for (const [cx, cy] of [[160, 74], [130, 52], [176, 58], [58, 74], [38, 60]]) {
    for (let k = 0; k < 10; k++) {
      const x = cx + r.int(-4, 4), y = cy + r.int(-4, 4);
      if (!L.walkable(x, y) || nearPath(L, x, y, 1)) continue;
      L.addProp(x, y, k % 3 ? 'pillar' : 'ruinwall', r.int(0, 5), 'round');
    }
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (L.walkable(cx + dx, cy + dy) && L.g(cx + dx, cy + dy) !== T.SHALLOW) L.setG(cx + dx, cy + dy, T.MOSS);
  }
  // clear POI areas
  const clearAt = (p, rad, g) => {
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dy * dy > rad * rad + 1) continue;
      const x = p[0] + dx, y = p[1] + dy;
      if (!L.inb(x, y)) continue;
      L.removeProp(x, y);
      if (L.block[y * W + x] && L.block[y * W + x] !== 7) L.setBlock(x, y, 0);
      const gg = L.g(x, y);
      if (g && (gg === T.DEEP || gg === T.LAVA || gg === T.VOID || gg === T.SHALLOW)) L.setG(x, y, g);
    }
  };
  for (const k in P.waystones) clearAt(P.waystones[k], 2, T.STONE);
  for (const k in P.rifts) clearAt(P.rifts[k], 3, T.RUNE);
  clearAt(P.veil, 2, T.GLOAM);
  for (const l of LORE) clearAt(l.at, 1, T.GRASS);
  for (const k in P.waystones) { const [x, y] = P.waystones[k]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) L.setG(x + dx, y + dy, T.STONE); }
  for (const k in P.rifts) { const [x, y] = P.rifts[k]; L.decal[y * W + x] = 7; }
  // braziers around rifts
  for (const k in P.rifts) {
    const [x, y] = P.rifts[k];
    for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { L.addProp(x + dx, y + dy, 'brazier', 0, 'round'); L.lights.push({ x: x + dx + 0.5, y: y + dy + 0.5, r: 40, col: k === 'final' ? '#9b7bd0' : '#ffb050', flicker: 1, z: 10 }); }
  }
  // lava glow lights (sparse)
  for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (L.g(x, y) === T.LAVA && hash2(x, y, 5) < 0.3) L.lights.push({ x: x + 0.5, y: y + 0.5, r: 36, col: '#ff7a2a', flicker: 0.5, z: 0 });
  L.recomputeAll();
  ensureConnectivity(L);
  // reachability map from the village (chests, nodes and camps are only placed on reachable ground)
  L.reach = new Uint8Array(L.w * L.h);
  { const q = [104 * L.w + 103]; L.reach[q[0]] = 1;
    for (let qi = 0; qi < q.length; qi++) { const i = q[qi], x = i % L.w;
      for (const j of [i - 1, i + 1, i - L.w, i + L.w]) { if (j < 0 || j >= L.w * L.h || Math.abs((j % L.w) - x) > 1) continue; if (!L.reach[j] && L.solid[j] !== 1 && L.solid[j] !== 2) { L.reach[j] = 1; q.push(j); } } } }
  // tune: ambient
  L.dark = 0;
  return L;
}

function nearPOI(x, y, rad) {
  const all = [...Object.values(POI.waystones), ...Object.values(POI.rifts), POI.veil, ...LORE.map((l) => l.at)];
  for (const p of all) if (Math.abs(p[0] - x) <= rad && Math.abs(p[1] - y) <= rad) return true;
  return false;
}
function nearPath(L, x, y, rad) {
  for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
    const g = L.g(x + dx, y + dy);
    if (g === T.DIRT || g === T.WOOD || g === T.COBBLE) return true;
  }
  return false;
}

function carvePath(L, a, b, r) {
  const d = dist(a[0], a[1], b[0], b[1]);
  const n = Math.ceil(d * 2);
  const nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
  const off = r.range(-6, 6);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const bend = Math.sin(t * Math.PI) * off + (vnoise(t * 6, a[0] * 0.1, 99) - 0.5) * 3;
    const x = a[0] + (b[0] - a[0]) * t + nx * bend, y = a[1] + (b[1] - a[1]) * t + ny * bend;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 1 && hash2(Math.round(x) + dx, Math.round(y) + dy, 3) < 0.5) continue;
      const tx = Math.round(x) + dx, ty = Math.round(y) + dy;
      if (!L.inb(tx, ty)) continue;
      const i2 = ty * L.w + tx;
      const g = L.ground[i2];
      if (g === T.COBBLE || g === T.SOIL) continue;
      if (L.block[i2] === 4) continue; // keep palisade
      if (L.block[i2] === 7) { if (L.biome[i2] === B.GLOAM) continue; }
      L.removeProp(tx, ty);
      if (L.block[i2] && L.block[i2] !== 7) L.setBlock(tx, ty, 0);
      const bio = L.biome[i2];
      if (g === T.DEEP || g === T.SHALLOW || g === T.LAVA || g === T.VOID) L.ground[i2] = T.WOOD;
      else if (bio === B.GLOAM) L.ground[i2] = T.RUNE;
      else if (bio === B.PEAKS) L.ground[i2] = T.STONE;
      else L.ground[i2] = T.DIRT;
    }
  }
}

function ensureConnectivity(L) {
  // flood from village; carve towards unreachable POIs
  const reach = () => {
    const seen = new Uint8Array(L.w * L.h);
    const q = [POI.village[1] * L.w + POI.village[0] + 3];
    seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop(); const x = i % L.w, y = (i / L.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + dy) * L.w + x + dx;
        if (!seen[j] && L.solid[j] === 0) { seen[j] = 1; q.push(j); }
      }
    }
    return seen;
  };
  const seen = reach();
  const r = rng(5);
  for (const p of [...Object.values(POI.waystones), ...Object.values(POI.rifts)]) {
    if (!seen[p[1] * L.w + p[0]]) carvePath(L, POI.village, p, r);
  }
  L.recomputeAll();
}

// ---------------- Village ----------------
export const VILLAGE_NPCS = [
  { id: 'elder', kind: 'elder', name: 'Elder Maren', at: [96, 96.5] },
  { id: 'smith', kind: 'smith', name: 'Dagna the Smith', at: [92.5, 104.5] },
  { id: 'tavern', kind: 'tavern', name: 'Ilsa of the Gutter & Flame', at: [105.5, 95.5] },
  { id: 'beast', kind: 'beastkeeper', name: 'Bram the Beastkeeper', at: [93, 98.5] },
  { id: 'farmer', kind: 'farmer', name: 'Wren the Farmer', at: [108.5, 99] },
  { id: 'builder', kind: 'builder', name: 'Hobb the Builder', at: [101, 109] },
  { id: 'merchant', kind: 'merchant', name: 'Pell the Peddler', at: [97.5, 107.5] },
  { id: 'guard', kind: 'guard', name: 'Captain Ostrow', at: [109, 91.5] },
];

function buildVillage(L, r) {
  const [vx, vy] = POI.village;
  const R = 15;
  const gates = [Math.atan2(-1, 1), Math.atan2(1, -1), Math.atan2(1, 1), Math.atan2(-1, -1)];
  for (let y = vy - R - 3; y <= vy + R + 3; y++) for (let x = vx - R - 3; x <= vx + R + 3; x++) {
    const d = dist(x + 0.5, y + 0.5, vx, vy);
    if (d < R + 2) { L.setG(x, y, T.GRASS); L.removeProp(x, y); L.setBlock(x, y, 0); }
    if (d >= R - 0.5 && d < R + 0.6) {
      const a = Math.atan2(y + 0.5 - vy, x + 0.5 - vx);
      let gate = false;
      for (const g of gates) { let da = Math.abs(a - g); if (da > Math.PI) da = 2 * Math.PI - da; if (da < 0.16) gate = true; }
      if (!gate) L.setBlock(x, y, 4, (x + y) % 3);
    }
  }
  // cobble roads: diagonals to gates + plaza
  for (let t = -R; t <= R; t += 0.5) {
    for (const [ax, ay] of [[1, -1], [1, 1]]) {
      const x = Math.round(vx + t * ax * 0.71), y = Math.round(vy + t * ay * 0.71);
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) if (L.block[(y + dy) * L.w + x + dx] !== 4) L.setG(x + dx, y + dy, T.COBBLE);
    }
  }
  for (let y = vy - 5; y <= vy + 5; y++) for (let x = vx - 5; x <= vx + 5; x++) if (dist(x + 0.5, y + 0.5, vx, vy) < 5) L.setG(x, y, T.COBBLE);
  // buildings (x0,y0,w,d)
  const bld = (x0, y0, w, d, kind, opts, name) => {
    const sp = buildingSprite(kind, w, d, opts);
    const b = L.addBig(x0, y0, w, d, sp, { name, kind });
    for (let y = y0 - 1; y <= y0 + d; y++) for (let x = x0 - 1; x <= x0 + w; x++) L.removeProp(x, y);
    return b;
  };
  bld(92, 91, 5, 4, 'hall', {}, 'Elder’s Hall');
  bld(104, 90, 5, 4, 'tavern', { signCol: '#e88fb0' }, 'The Gutter & Flame');
  bld(89, 102, 4, 3, 'smithy', {}, 'Smithy');
  bld(105, 105, 3, 3, 'home', {}, 'Your Home');
  bld(86, 96, 3, 3, 'hut', {}, 'Beast Pen');
  bld(98, 112, 3, 2, 'workshop', {}, 'Builder’s Yard');
  bld(96, 106, 2, 2, 'stall', {}, 'Market Stall');
  // Great Lantern tower (2x2)
  L.lanternBig = bld(99, 99, 2, 2, 'tower', { wallH: 72, roofH: 40, extra: 24 }, 'Great Lantern');
  // farm plots area (soil) 4x3
  for (let y = 100; y <= 102; y++) for (let x = 110; x <= 113; x++) L.setG(x, y, T.SOIL);
  // fences for pen
  for (let x = 86; x <= 91; x++) { L.addProp(x, 100, 'fence', 0, null); }
  // props
  const P = [
    [95, 101, 'lamp'], [105, 101, 'lamp'], [95, 98, 'lamp'], [104, 98, 'lamp'], [94, 104, 'anvil'], [93, 105, 'barrel'], [109, 95, 'barrel'], [110, 95, 'crate'],
    [104, 97, 'sign'], [97, 110, 'haybale'], [103, 112, 'crate'], [102, 113, 'barrel'], [114, 99, 'haybale'], [99, 95, 'well'], [112, 104, 'cart'],
    [88, 108, 'crate'], [111, 108, 'barrel'], [106, 110, 'lamp'], [92, 110, 'lamp'], [91, 94, 'lamp'], [110, 92, 'lamp'],
  ];
  for (const [x, y, t] of P) { L.removeProp(x, y); L.addProp(x, y, t, 0, ['lamp', 'sign', 'well', 'cart', 'anvil', 'crate', 'haybale', 'barrel'].includes(t) ? 'round' : null); if (t === 'lamp') L.lights.push({ x: x + 0.5, y: y + 0.5, r: 56, col: '#ffc860', flicker: 0.3, z: 26 }); }
  // trees inside village edges
  for (const [x, y] of [[88, 92], [112, 112], [86, 106], [114, 94], [94, 114], [108, 88], [90, 88], [113, 106]]) L.addProp(x, y, 'oak', x % 3, 'round');
  L.lights.push({ x: 100, y: 100, r: 220, col: '#ffd36b', flicker: 0.15, z: 90, lantern: true });
  L.lights.push({ x: 91, y: 105, r: 44, col: '#ff7a3a', flicker: 0.6, z: 8 });
}
