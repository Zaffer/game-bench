// Vale generator — macro terrain: regions, rivers, roads/trails, elevation.
import { Gen, W, H, N, T, REGION, M_NONE, M_WOOD, M_PINE, M_CRAG, M_BRAMBLE, K_OPEN, K_BARE, fbm, smoothLine, clamp01, type Pt } from './core';

// ---- named polylines (tile coords) ----
export const ROAD_MAIN: Pt[] = [[204, 190], [182.5, 168.5], [176.5, 163.5], [166, 155.5], [152, 147.5], [142.5, 146]];
export const ROAD_GATE: Pt[] = [[142.5, 146], [142.5, 143]];
export const ROAD_BRIDGE: Pt[] = [[142.5, 146], [136, 148], [131.5, 155], [131.5, 160.5], [128, 165.5], [122.5, 168.5]];
export const ROAD_WEST: Pt[] = [[116, 132], [108, 131.5], [100, 131.5], [88, 127.5], [80, 124.5], [72, 122.5], [66, 121]];
export const ROAD_NORTH: Pt[] = [[136, 118], [131, 108], [120.5, 100.5]];
export const ROAD_HOME: Pt[] = [[135, 114.5], [140, 112.5], [144, 112.5]];
export const ROAD_LOOP: Pt[] = [[152, 147.5], [162, 134], [161, 120], [158.5, 112.5]];
export const RISE_LINE: Pt[] = [[120.5, 100.5], [112.5, 82.5], [104.5, 64.5], [97.5, 48.5], [92.5, 35], [90.5, 31.5]];
export const TALLOW: Pt[] = [[80, 84], [92, 100], [99, 114], [100.5, 131], [101, 146], [108, 157], [113, 165], [106, 180], [104, 196], [100, 214], [98, 236], [98, 256]];
export const ARM: Pt[] = [[139, 156], [135, 158.5], [131.5, 160.5], [122, 161.5], [113, 165]];
export const BOARDWALK: Pt[] = [[122.5, 168.5], [114.5, 172.5], [106.5, 173.5], [97.5, 175.5], [89.5, 176.5], [86.5, 184.5], [84.5, 192.5], [81.5, 202.5], [80.5, 211.5]];
export const HART_TRAIL: Pt[] = [[158.5, 92.5], [164.5, 84.5], [172.5, 76.5], [178.5, 66.5], [181.5, 58.5], [186, 50.5], [188.5, 46.5]];
const FIELD_ROADS: Pt[][] = [ROAD_MAIN, ROAD_BRIDGE, ROAD_WEST.slice(0, 5), ROAD_NORTH, ROAD_HOME, ROAD_LOOP.slice(0, 2)];

export const QUARRY_C: Pt = [62, 118], KILN_C: Pt = [60.5, 120.5], HOLLOW_C: Pt = [38.5, 114.5];

export function paintBase(g: Gen): void {
  const openD = new Float32Array(N).fill(99), riseD = new Float32Array(N).fill(99);
  for (const r of FIELD_ROADS) g.stampDist(openD, smoothLine(r, 0.5), 18);
  g.stampDist(riseD, smoothLine(RISE_LINE, 0.5), 18);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, n = fbm(x, y, 0.045, 3, 11) - 0.5, n2 = fbm(x, y, 0.09, 2, 23);
    const vd = Math.max(116 - x, x - 146, 118 - y, y - 143, 0), hd = Math.hypot(x - 150.5, y - 112.5) - 9;
    const od = Math.min(openD[i], vd, hd);
    const seaY = 13 + n * 8;
    const dq = Math.hypot(x - QUARRY_C[0], y - QUARRY_C[1]), dm = Math.hypot(x - 86, y - 196);
    const ex = (x - 178) / 46, ey = (y - 78) / 50;
    let reg: number = REGION.road, t: number = T.grass, m = M_NONE, keep = 0;
    g.riseT[i] = clamp01((100 - y) / 70);
    if (y < seaY) { reg = REGION.shore; t = T.water; }
    else if (x >= 116 && x <= 146 && y >= 118 && y <= 143) { reg = REGION.village; t = T.grass; keep = K_OPEN; }
    else if (x >= 141 && x <= 160 && y >= 99 && y <= 122) { reg = REGION.homestead; t = n2 > 0.56 ? T.meadow : T.grass; }
    else if (riseD[i] < 9 + n * 6 || Math.hypot(x - 92, y - 30) < 11.5 + n * 4) { reg = REGION.rise; t = n2 > 0.66 ? T.rock : T.moor; }
    else if (dq < 36 + n * 10 && x >= 10) {
      reg = REGION.quarry;
      const dk = Math.hypot(x + 0.5 - KILN_C[0], y + 0.5 - KILN_C[1]), dh = Math.hypot(x + 0.5 - HOLLOW_C[0], y + 0.5 - HOLLOW_C[1]);
      const wob = (fbm(x, y, 0.2, 2, 41) - 0.5) * 2;
      if (dh < 7.6) { t = T.cinder; keep = K_BARE; }
      else if (dh < 10.6) { t = T.rock; m = M_CRAG; }
      else if (dk < 9.8) { t = n2 > 0.5 ? T.cinder : T.rock; keep = K_BARE; }
      else if (dk < 12.3) { t = T.rock; m = M_CRAG; }
      else if (Math.abs(dq - 25 + wob) < 1.1 || dq > 32 + n * 10) { t = T.rock; m = M_CRAG; }
      else t = n2 > 0.55 ? T.cinder : T.rock;
    }
    else if (dm < 45 + n * 12) {
      reg = REGION.marsh;
      const c1 = fbm(x, y, 0.06, 3, 61), c2 = fbm(x, y, 0.1, 2, 67);
      if (y > 238 + n * 10) t = T.water;
      else if (Math.abs(c1 - 0.5) < 0.028) t = T.shallows;
      else if (c2 > 0.71) t = T.water;
      else if (c2 > 0.61) t = T.shallows;
      else t = c1 > 0.6 || c1 < 0.36 ? T.mud : T.marsh;
    }
    else if (y >= seaY && y < seaY + 4 && x > 150 && x < 228) { reg = REGION.shore; t = T.sand; }
    else if (ex * ex + ey * ey < 1 + n * 0.35) {
      reg = REGION.thornwood; t = T.litter;
      m = fbm(x, y, 0.11, 2, 57) > 0.7 ? M_BRAMBLE : y < 58 + n * 20 ? M_PINE : M_WOOD;
    }
    else if (od < 9 + (n + 0.5) * 7) { reg = REGION.road; t = fbm(x, y, 0.06, 2, 31) > 0.58 ? T.meadow : T.grass; }
    else if (y > 196 + n * 40 && x < 138 + n * 50) { reg = REGION.marsh; t = T.water; }
    else if (x < 110 && y < 165 + n * 30) { reg = y < 80 ? REGION.rise : REGION.quarry; t = T.rock; m = M_CRAG; }
    else if (x < 60) { reg = REGION.marsh; t = T.water; }
    else { reg = y < 130 ? REGION.thornwood : REGION.road; t = T.litter; m = y < 70 ? M_PINE : M_WOOD; }
    // hard borders
    if (x < 8) { t = T.rock; m = M_CRAG; } else if (y > 247 || y < 5) { t = T.water; m = M_NONE; } else if (x > 247) { t = T.litter; m = M_WOOD; }
    g.g[i] = t; g.mask[i] = m; g.region[i] = reg; g.keep[i] = keep;
  }
}

export function paintRivers(g: Gen): void {
  g.stampDist(g.tallowD, smoothLine(TALLOW, 0.5), 9); g.stampDist(g.brookD, smoothLine(ARM, 0.5), 7);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, wob = (fbm(x, y, 0.3, 2, 5) - 0.5) * 1.2;
    const d = g.tallowD[i] + wob, b = g.brookD[i] + wob * 0.6, p = Math.hypot(x + 0.5 - 141.5, y + 0.5 - 153.5) + wob;
    if (d < 2.0 || b < 1.2 || p < 3.6) g.set(x, y, T.water, K_BARE);
    else if (d < 3.3 || b < 2.2 || p < 4.6) { if (g.g[i] !== T.water) g.set(x, y, T.shallows, K_OPEN); }
    else if ((d < 4.8 || b < 3.4 || p < 5.8) && g.mask[i] === M_NONE && g.keep[i] < K_OPEN) g.keep[i] = K_OPEN;
  }
}

/** all roads, trails, bridges and boardwalks. Trails also cut ramps through crag terraces and paths through the wood. */
export function paintRoads(g: Gen): void {
  const road = (p: Pt[], r = 1.1) => g.trail(p, r, T.path, { verge: 1.3 });
  const track = (p: Pt[], t: number = T.dirt, r = 0.8) => g.trail(p, r, t, { verge: 1.3 });
  road(ROAD_MAIN, 1.3); road(ROAD_GATE, 1.3); road(ROAD_BRIDGE); road(ROAD_WEST); road(ROAD_NORTH); track(ROAD_HOME, T.path); track(ROAD_LOOP);
  g.trail(RISE_LINE, 1.1, T.path, { verge: 1.5 });
  // bridges
  g.trail([[95.5, 131.5], [105.5, 131.5]], 1.2, T.planks, { overWater: true, verge: 0, wob: 0 });
  g.trail([[131.5, 157], [131.5, 164]], 1.2, T.planks, { overWater: true, verge: 0, wob: 0 });
  g.trail([[140.5, 148.5], [140.5, 151.5]], 0.6, T.planks, { overWater: true, verge: 0, wob: 0 });   // mill-pond dock
  // Saltmarsh boardwalk + spurs
  const plank = (p: Pt[], r = 0.9) => g.trail(p, r, T.planks, { overWater: true, verge: 0.8, wob: 0 });
  const mud = (p: Pt[]) => g.trail(p, 0.9, T.mud, { overWater: true, verge: 1, wob: 0.3 });
  plank(BOARDWALK, 1.0);
  mud([[114.5, 172.5], [115.5, 180], [114.5, 186.5], [118.5, 196.5]]);
  plank([[84.5, 192.5], [95.5, 192.5]]);
  mud([[86.5, 184.5], [72.5, 186.5], [56.5, 190.5]]);
  plank([[80.5, 211.5], [74, 210.5], [66.5, 206.5]]);
  mud([[66.5, 206.5], [66.5, 216], [70.5, 224.5]]);
  mud([[80.5, 212.5], [86, 218], [92.5, 224.5]]);
  // Thornwood
  track([[158.5, 112.5], [160.5, 100.5], [158.5, 92.5]]);
  track(HART_TRAIL);
  track([[158.5, 92.5], [154.5, 86.5], [155.5, 80.5]]);
  track([[164.5, 84.5], [174.5, 91.5], [182, 95], [188.5, 96.5]]);
  track([[188.5, 96.5], [200.5, 88.5], [206.5, 74.5], [202.5, 60.5], [194.5, 50.5], [188.5, 46.5]]);
  track([[155.5, 80.5], [150.5, 67.5], [162.5, 54.5], [172, 55], [181.5, 58.5]]);
  track([[188.5, 46.5], [193, 32], [190.5, 20]], T.dirt, 0.7);
  // Cinder Quarry
  road([[66, 121], [60.5, 121.5], [52, 119.5], [46, 116.5], [38.5, 114.5]], 1.0);
  track([[60.5, 123], [60.5, 132], [62.5, 140.5], [72, 144], [82.5, 138.5], [88, 128]], T.cinder, 0.9);
  track([[79, 124.5], [78, 112], [66, 101], [58.5, 94.5], [51, 95], [46.5, 100.5]], T.cinder);
}

/** smooth elevation: marsh & river valleys lowest (flood first), village mid, quarry and rise high */
export function paintElevation(g: Gen): void {
  const e = g.elev, tmp = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, n = fbm(x, y, 0.05, 3, 71);
    let v = 135;
    switch (g.region[i]) {
      case REGION.village: v = 150; break;
      case REGION.road: v = 128 + n * 16; break;
      case REGION.homestead: v = 158; break;
      case REGION.marsh: v = 20 + 40 * clamp01(Math.hypot(x - 86, y - 196) / 45) * (0.7 + 0.3 * n); break;
      case REGION.thornwood: v = 120 + 40 * clamp01((n - 0.25) * 2); break;
      case REGION.quarry: v = 170 + 40 * clamp01((98 - x) / 70); break;
      case REGION.rise: v = 200 + 40 * g.riseT[i]; break;
      case REGION.shore: v = g.g[i] === T.water ? 50 : 90; break;
    }
    e[i] = v;
  }
  const blur = (src: Float32Array, dst: Float32Array, dx: number, dy: number) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, c = 0;
      for (let k = -3; k <= 3; k++) { const xx = x + dx * k, yy = y + dy * k; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; s += src[yy * W + xx]; c++; }
      dst[y * W + x] = s / c;
    }
  };
  blur(e, tmp, 1, 0); blur(tmp, e, 0, 1);
  for (let i = 0; i < N; i++) {     // carve the river valleys down to ~70
    const d = Math.min(g.tallowD[i] / 8, g.brookD[i] / 6);
    if (d < 1 && e[i] > 70) e[i] = 70 + (e[i] - 70) * d * d;
    if (g.region[i] === REGION.marsh && e[i] > 62) e[i] = 62;
  }
  blur(e, tmp, 1, 0); blur(tmp, e, 0, 1);
}
