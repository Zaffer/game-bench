// Zones (tile maps) and world generation. Deterministic.
import { FOOTPRINTS } from './footprints';
import { RNG, vnoise, fbm, sstep, clamp, polyDist, hash2, dist } from './util';
import { propInfo } from './props';

export const T = { VOID: 0, SAND: 1, MUD: 3, ROCK: 4, SHINGLE: 5, SEAGRASS: 6, GRASS: 7, PLANK: 8, COBBLE: 9, PATH: 10, REEF: 11, SILT: 12, IPLANK: 13, FLAG: 14, SOIL: 15 } as const;

export interface Prop { id: number; model: string; x: number; y: number; seed: number; hidden?: boolean; tag?: string; z?: number }
export interface Spawn { x: number; y: number; table: string; n: number; rad: number; tag?: string }
export interface Exit { x: number; y: number; r: number; to: string; tx: number; ty: number; label: string; lowTideOnly?: boolean; need?: string }
export interface Marker { x: number; y: number }
export interface StaticLight { x: number; y: number; z: number; r: number; c: [number, number, number] }

export const TIDE_LOW = 0.12, TIDE_HIGH = 1.02;

export class Zone {
  type: Uint8Array; elev: Float32Array;
  /** collision sub-grid: 2×2 cells per tile. 1 = solid, 2 = solid-low (blocks movement, not sight/projectiles) */
  solid: Uint8Array;
  props: Prop[] = []; propCells = new Map<number, Prop[]>();
  spawns: Spawn[] = []; exits: Exit[] = []; markers: Record<string, Marker> = {};
  lights: StaticLight[] = [];
  interior = false; ambient: [number, number, number] | null = null; music = '';
  /** water level inside an interior (same units as elevation); far below the floor means dry */
  sea = -10;
  name = '';
  private nextProp = 1;
  constructor(public id: string, public w: number, public h: number) {
    this.type = new Uint8Array(w * h); this.elev = new Float32Array(w * h).fill(1.5); this.solid = new Uint8Array(w * 2 * h * 2);
  }
  inb(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  tAt(x: number, y: number) { const xi = x | 0, yi = y | 0; return this.inb(xi, yi) ? this.type[yi * this.w + xi] : 0; }
  /** bilinear elevation at world position (tile centres at +0.5) */
  eAt(x: number, y: number) {
    const fx = clamp(x - 0.5, 0, this.w - 1.001), fy = clamp(y - 0.5, 0, this.h - 1.001);
    const xi = fx | 0, yi = fy | 0, tx = fx - xi, ty = fy - yi; const i = yi * this.w + xi;
    const a = this.elev[i], b = this.elev[i + 1], c = this.elev[i + this.w], d = this.elev[i + this.w + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }
  solidAt(x: number, y: number) {
    const sx = Math.floor(x * 2), sy = Math.floor(y * 2);
    if (sx < 0 || sy < 0 || sx >= this.w * 2 || sy >= this.h * 2) return 1;
    return this.solid[sy * this.w * 2 + sx];
  }
  setSolidTile(x: number, y: number, v = 1) { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) this.solid[(y * 2 + j) * this.w * 2 + x * 2 + i] = v; }
  stampCircle(x: number, y: number, r: number, v: number) {
    const x0 = Math.floor((x - r) * 2), x1 = Math.floor((x + r) * 2), y0 = Math.floor((y - r) * 2), y1 = Math.floor((y + r) * 2);
    for (let sy = y0; sy <= y1; sy++) for (let sx = x0; sx <= x1; sx++) {
      if (sx < 0 || sy < 0 || sx >= this.w * 2 || sy >= this.h * 2) continue;
      const cx = (sx + 0.5) / 2, cy = (sy + 0.5) / 2;
      if (Math.hypot(cx - x, cy - y) <= r + 0.1) this.solid[sy * this.w * 2 + sx] = v;
    }
  }
  stampBox(x: number, y: number, hx: number, hy: number, v: number) {
    const x0 = Math.floor((x - hx) * 2 + 0.25), x1 = Math.ceil((x + hx) * 2 - 0.25) - 1, y0 = Math.floor((y - hy) * 2 + 0.25), y1 = Math.ceil((y + hy) * 2 - 0.25) - 1;
    for (let sy = y0; sy <= Math.max(y0, y1); sy++) for (let sx = x0; sx <= Math.max(x0, x1); sx++) {
      if (sx < 0 || sy < 0 || sx >= this.w * 2 || sy >= this.h * 2) continue;
      this.solid[sy * this.w * 2 + sx] = v;
    }
  }
  addProp(model: string, x: number, y: number, o: { tag?: string; solid?: boolean; hidden?: boolean; z?: number } = {}): Prop {
    const p: Prop = { id: this.nextProp++, model, x, y, seed: hash2(Math.floor(x * 7), Math.floor(y * 7), 11), tag: o.tag, hidden: o.hidden, z: o.z };
    this.props.push(p);
    const k = (Math.floor(y / 16) << 8) | Math.floor(x / 16);
    let c = this.propCells.get(k); if (!c) this.propCells.set(k, (c = [])); c.push(p);
    if (o.solid !== false && !o.hidden) this.stampProp(p, true);
    const info = propInfo(model);
    if (info.light && !o.hidden) this.lights.push({ x, y, z: info.light[4], r: info.light[3], c: [info.light[0], info.light[1], info.light[2]] });
    return p;
  }
  stampProp(p: Prop, on: boolean) {
    const info = propInfo(p.model); const v = on ? (info.low ? 2 : 1) : 0;
    const fp = FOOTPRINTS[p.model];
    if (fp) { const bx = Math.round(p.x * 2), by = Math.round(p.y * 2); for (let i = 0; i < fp.length; i += 2) { const sx = bx + fp[i], sy = by + fp[i + 1]; if (sx < 0 || sy < 0 || sx >= this.w * 2 || sy >= this.h * 2) continue; this.solid[sy * this.w * 2 + sx] = v; } return; }
    if (info.box) this.stampBox(p.x, p.y, info.box[0], info.box[1], v); else if (info.r) this.stampCircle(p.x, p.y, info.r, v);
  }
  /** Replace a prop's model (e.g. beacon_off → beacon_on), updating collision and lights. */
  swapProp(p: Prop, model: string) {
    this.stampProp(p, false);
    const old = propInfo(p.model);
    if (old.light) this.lights = this.lights.filter((l) => !(l.x === p.x && l.y === p.y));
    p.model = model; p.hidden = false;
    this.stampProp(p, true);
    const info = propInfo(model);
    if (info.light) this.lights.push({ x: p.x, y: p.y, z: info.light[4], r: info.light[3], c: [info.light[0], info.light[1], info.light[2]] });
  }
  removeProp(p: Prop) { this.stampProp(p, false); p.hidden = true; const old = propInfo(p.model); if (old.light) this.lights = this.lights.filter((l) => !(l.x === p.x && l.y === p.y)); }
  propByTag(tag: string) { return this.props.find((p) => p.tag === tag); }
  propsByTag(tag: string) { return this.props.filter((p) => p.tag === tag); }
  fill(x0: number, y0: number, x1: number, y1: number, t: number, e?: number) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.inb(x, y)) { this.type[y * this.w + x] = t; if (e !== undefined) this.elev[y * this.w + x] = e; }
  }
  blob(cx: number, cy: number, r: number, t: number, e: number | null, seed: number, rough = 0.35) {
    const R = Math.ceil(r * (1 + rough) + 1);
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      if (!this.inb(x, y)) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); const rr = r * (1 + (fbm(x / 5, y / 5, seed) - 0.5) * 2 * rough);
      if (d <= rr) { if (t >= 0) this.type[y * this.w + x] = t; if (e !== null) this.elev[y * this.w + x] = Math.max(this.elev[y * this.w + x], e * sstep(rr, rr * 0.55, d) + this.elev[y * this.w + x] * (1 - sstep(rr, rr * 0.55, d))); }
    }
  }
  free(x: number, y: number, r = 0.4) {
    for (let dy = -r; dy <= r + 0.01; dy += 0.5) for (let dx = -r; dx <= r + 0.01; dx += 0.5) if (this.solidAt(x + dx, y + dy)) return false;
    return true;
  }
}

// ------------------------------------------------------------------ overworld
export const OW = 256;
export const POI = {
  town: [40, 128], gate: [58.5, 128], wreck: [150, 152], beacon1: [98, 140], beacon2: [150, 98], beacon3: [176, 196], beacon4: [222, 138],
  candle: [84, 50], boneyard: [186, 66], stern: [200, 58], tangle: [150, 208], sinkhole: [170, 226], teeth: [128, 40], trench: [240, 128], cave: [92, 44],
} as const;
const CHANNELS: number[][][] = [
  [[250, 96], [214, 104], [182, 112], [150, 118], [122, 112], [100, 104], [84, 96]],
  [[250, 176], [220, 168], [196, 160], [172, 166], [148, 176], [124, 172], [104, 166], [86, 168]],
  [[168, 118], [176, 140], [186, 156], [196, 160]],
];
function coastX(y: number) { return 60 + (vnoise(y / 21, 3.3, 5) - 0.5) * 14 + (vnoise(y / 7, 1.1, 6) - 0.5) * 4; }

export function genOverworld(): Zone {
  const z = new Zone('overworld', OW, OW); z.name = 'The Flats'; z.music = 'ebb';
  const W = OW, rng = new RNG(20261217);
  const inTown = (x: number, y: number) => x >= 14 && x <= 59 && y >= 100 && y <= 156;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const cx = coastX(y); const d = x - cx;
    let e: number, t: number;
    if (d < 0 || inTown(x, y)) { // land
      e = 1.45 + sstep(0, -8, d) * 0.3; t = T.GRASS;
      if (d > -3.5 && !inTown(x, y)) { t = T.SHINGLE; e = 1.2 + sstep(0, -3.5, d) * 0.25; }
      if (fbm(x / 9, y / 9, 21) > 0.66 && d < -4) t = T.ROCK;
    } else {
      e = 0.94 - 0.84 * sstep(0, 150, d) + (fbm(x / 17, y / 17, 7) - 0.5) * 0.2;
      t = T.SAND;
      const cd = Math.min(polyDist(x, y, CHANNELS[0]), polyDist(x, y, CHANNELS[1]), polyDist(x, y, CHANNELS[2]));
      const cw = 2.2 + vnoise(x / 9, y / 9, 31) * 2.4;
      if (cd < cw * 2.4) { const k = sstep(cw * 2.4, cw * 0.6, cd); e = e * (1 - k) + 0.02 * k; if (k > 0.45) t = T.MUD; }
      if (d < 5 + vnoise(y / 6, 2, 8) * 4) t = T.SHINGLE;
      // region textures
      const n = fbm(x / 13, y / 13, 41);
      const dTeeth = dist(x, y, POI.teeth[0], POI.teeth[1]), dBone = dist(x, y, POI.boneyard[0], POI.boneyard[1]), dTang = dist(x, y, POI.tangle[0], POI.tangle[1]);
      if (dTeeth < 46 && n > 0.36 + dTeeth / 160) { t = n > 0.56 ? T.REEF : T.ROCK; e += 0.1; }
      if (dBone < 44 && n < 0.5 - dBone / 260) t = T.MUD;
      if (dBone < 44 && n > 0.66) t = T.ROCK;
      if (dTang < 46 && n > 0.3 + dTang / 200) t = T.SEAGRASS;
      if (t === T.SAND && n > 0.7 && d > 20) t = T.ROCK;
      if (t === T.SAND && fbm(x / 8, y / 8, 77) > 0.72 && d > 12) t = T.SEAGRASS;
      // the trench
      if (x > 226) { const k = sstep(226, 236, x + (vnoise(y / 9, 0, 55) - 0.5) * 8); e = e * (1 - k) - 1.25 * k; if (k > 0.3) t = T.SILT; }
      // world edges fall away
      const edge = Math.min(y - 4, W - 5 - y); if (edge < 12) { const k = sstep(12, 2, edge); e = e * (1 - k) - 1.0 * k; if (k > 0.5) t = T.SILT; }
    }
    z.type[i] = t; z.elev[i] = e;
  }
  // --- islets / beacons
  const islet = (p: readonly number[], r: number, seed: number) => { z.blob(p[0], p[1], r + 2.5, T.SHINGLE, null, seed + 1); z.blob(p[0], p[1], r, T.ROCK, 1.5, seed); z.blob(p[0], p[1], r * 0.55, T.GRASS, 1.6, seed + 2, 0.5); };
  islet(POI.beacon1, 5, 101); islet(POI.beacon2, 6, 102); islet(POI.beacon3, 5.5, 103); islet(POI.beacon4, 6, 104); islet(POI.candle, 11, 105);
  // sinkhole pool in the Tangle
  z.blob(POI.sinkhole[0], POI.sinkhole[1], 11, T.MUD, null, 107);
  for (let y = 210; y < 244; y++) for (let x = 154; x < 188; x++) { const d = dist(x + 0.5, y + 0.5, POI.sinkhole[0], POI.sinkhole[1]); if (d < 12) z.elev[y * W + x] = Math.min(z.elev[y * W + x], 0.02 + 0.5 * sstep(8, 12, d)); }
  // causeway to the Candle (dry until mid tide)
  for (let i = 0; i <= 30; i++) { const x = 62 + (POI.candle[0] - 8 - 62) * (i / 30), y = 62 + (POI.candle[1] + 6 - 62) * (i / 30); z.blob(x, y, 2.2, T.ROCK, 0.62, 300 + i, 0.3); }
  // --- town
  z.fill(16, 102, 58, 154, T.COBBLE, 1.6);
  for (let y = 100; y <= 156; y++) for (let x = 12; x <= 60; x++) z.elev[y * W + x] = Math.max(z.elev[y * W + x], 1.55);
  z.fill(12, 98, 30, 158, T.GRASS); z.fill(30, 104, 57, 152, T.COBBLE);
  for (let y = 104; y <= 152; y++) for (let x = 30; x <= 57; x++) if (fbm(x / 6, y / 6, 91) > 0.68) z.type[y * W + x] = T.PATH;
  z.fill(59, 126, 78, 130, T.PLANK, 1.35); // jetty
  z.fill(36, 124, 44, 132, T.PATH); // plaza
  z.fill(20, 136, 30, 146, T.SAND); // the Ring
  for (let y = 112; y <= 124; y += 3) z.fill(16, y, 22, y + 1, T.SOIL); // farm rows are placed as plots; keep soil strip
  // seawall
  for (let y = 103; y <= 153; y++) { if (y >= 127 && y <= 129) continue; z.addProp('seawall_y', 58.5, y + 0.5, { tag: 'wall' }); }
  for (let x = 31; x <= 57; x++) { z.addProp('seawall_x', x + 0.5, 102.5, { tag: 'wall' }); z.addProp('seawall_x', x + 0.5, 153.5, { tag: 'wall' }); }
  z.addProp('seawall_post', 58.5, 102.5); z.addProp('seawall_post', 58.5, 153.5); z.addProp('seawall_post', 58.5, 126.5); z.addProp('seawall_post', 58.5, 130.5);
  z.addProp('gate_open', 58.5, 128.5, { tag: 'gate' });
  const B = (m: string, x: number, y: number, tag?: string) => z.addProp(m, x, y, { tag });
  B('tavern', 34, 112, 'tavern'); B('house1', 44, 108); B('house2', 51, 111); B('house3', 26, 108); B('smithy', 48, 142, 'smithy'); B('house2', 38, 146); B('house1', 27, 150); B('house3', 52, 149);
  B('boathouse', 52, 120); B('chapel', 20, 152, 'chapel'); B('shack1', 28, 122, 'bunk'); B('shack2', 44, 150);
  B('bell_tower', 54, 124, 'bell'); B('well', 40, 128); B('board', 50, 131, 'board'); B('stall', 49, 125, 'stall'); B('crate_stack', 51.5, 126.5); B('barrel_stack', 47, 124.5);
  B('bed', 28, 125, 'bed'); B('pot', 37, 117, 'pot'); B('net_rack', 46, 114); B('fish_rack', 48, 116); B('net_rack', 42, 136); B('anvil', 46.5, 145.2, 'anvil');
  B('nameboards', 31, 116.2, 'nameboards'); B('card_table', 36.5, 118.5, 'cards'); B('stool', 35.5, 119.2); B('stool', 37.6, 119.2); B('table', 39, 120.5); B('stool', 40, 121.2);
  B('skiff', 77, 131.5, 'skiff'); B('bollard', 76, 126.5); B('bollard', 68, 130.5); B('lamp_post', 60.5, 125.5); B('lamp_post', 60.5, 131.5); B('lamp_post', 70, 125.5);
  for (const [x, y] of [[38, 124], [44, 132], [33, 132], [50, 136], [30, 142], [42, 105], [24, 118], [53, 146], [36, 152]]) B('lamp_post', x, y);
  for (let i = 0; i < 6; i++) B('plot_empty', 17 + (i % 2) * 3, 112 + Math.floor(i / 2) * 3.5, 'plot' + i);
  for (let a = 0; a < 16; a++) { const an = (a / 16) * Math.PI * 2; if (a === 4) continue; B(Math.abs(Math.cos(an)) > 0.7 ? 'fence_y' : 'fence_x', 25 + Math.cos(an) * 4.6, 141 + Math.sin(an) * 4.6); }
  for (let i = 0; i < 9; i++) B(i % 2 ? 'grave1' : 'grave2', 14.5 + (i % 3) * 1.8, 144 + Math.floor(i / 3) * 1.8);
  B('sign_post', 61.5, 124.2);
  // defence sockets (built at runtime)
  const sockets = [[62, 124.5, 'ballista'], [62, 132.5, 'ballista'], [57, 124, 'ballista'], [57, 133, 'ballista'], [66, 128.5, 'barricade'], [70, 127.5, 'barricade'], [70, 129.5, 'barricade'], [64, 126.5, 'oil'], [64, 130.5, 'oil'], [74, 124, 'lure'], [74, 133, 'lure']] as const;
  sockets.forEach((s, i) => { z.markers['socket' + i] = { x: s[0], y: s[1] }; });
  z.markers.lantern = { x: 56, y: 128.5 };
  // --- markers
  const M = (n: string, x: number, y: number) => (z.markers[n] = { x, y });
  M('start', POI.wreck[0] - 1.5, POI.wreck[1] + 3); M('town', 44, 128.5); M('gate', 60, 128.5); M('bed', 29.2, 125.4); M('hale', 53, 128.5); M('tally', 49, 126.6); M('brannock', 46.5, 146.2);
  M('pip', 44, 116); M('ansel', POI.candle[0] + 1, POI.candle[1] + 4); M('tavern', 35, 115.4); M('board', 50, 132); M('cards', 36.5, 119.6); M('pot', 37.6, 117.8); M('ferry', 76, 129.5);
  M('ring', 25, 141); M('bell', 54, 125.4); M('spawn_surge', 96, 128); M('cook', POI.wreck[0] + 2, POI.wreck[1] + 1.2);
  // --- beacons
  [POI.beacon1, POI.beacon2, POI.beacon3, POI.beacon4].forEach((p, i) => { z.addProp('beacon_off', p[0], p[1], { tag: 'beacon' + (i + 1) }); M('beacon' + (i + 1), p[0] + 1.3, p[1] + 1.3); z.addProp('bedroll', p[0] - 1.6, p[1] + 1.2); });
  z.addProp('beacon_on', 55.2, 128.5, { tag: 'beacon0' }); M('beacon0', 52, 128.5);
  // --- the Candle
  z.addProp('lighthouse', POI.candle[0], POI.candle[1], { tag: 'lighthouse' }); z.addProp('shack1', POI.candle[0] + 5, POI.candle[1] + 2);
  z.addProp('beacon_off', POI.candle[0] - 4, POI.candle[1] + 6, { tag: 'beacon5' }); M('beacon5', POI.candle[0] - 3, POI.candle[1] + 7.4);
  z.exits.push({ x: POI.candle[0] + 0.3, y: POI.candle[1] + 2.6, r: 1.2, to: 'lighthouse', tx: 8, ty: 13, label: 'Enter the Candle', need: 'candle_key' });
  z.exits.push({ x: POI.cave[0] + 4, y: POI.cave[1] - 9, r: 1.6, to: 'cave', tx: 6, ty: 36, label: 'Sea-cave', lowTideOnly: true });
  z.blob(POI.cave[0] + 4, POI.cave[1] - 9, 3, T.SILT, 0.5, 400);
  // --- wreck of the Marigold (start)
  const [wx, wy] = POI.wreck;
  z.blob(wx, wy, 9, T.SAND, null, 500); z.addProp('hull_bow', wx - 3.5, wy - 1.5); z.addProp('hull_mid1', wx + 3.5, wy - 3); z.addProp('mast_fallen', wx + 1, wy + 3.4); z.addProp('lantern_wreck', wx - 0.5, wy + 1.5);
  z.addProp('anchor_prop', wx - 6, wy + 2.5); z.addProp('net_pile', wx + 4, wy + 1.8);
  // --- the Boneyard: wreck field + the Marigold's stern
  const [bx, by] = POI.boneyard;
  const hulls = ['hull_bow', 'hull_stern', 'hull_mid1', 'hull_mid2'];
  for (let i = 0; i < 26; i++) {
    const an = rng.range(0, 6.28), rr = 6 + rng.range(0, 34); const x = bx + Math.cos(an) * rr, y = by + Math.sin(an) * rr * 0.9;
    if (dist(x, y, POI.stern[0], POI.stern[1]) < 9 || !z.free(x, y, 2.6) || z.eAt(x, y) < 0.08) continue;
    z.addProp(rng.pick(hulls), x, y);
    if (rng.chance(0.5)) z.addProp(rng.pick(['mast_stump', 'mast_fallen', 'cannon', 'anchor_prop', 'ship_wheel', 'figurehead']), x + rng.range(-4, 4), y + rng.range(2.5, 4.5));
  }
  z.blob(POI.stern[0], POI.stern[1], 8, T.MUD, 0.55, 600);
  z.addProp('hull_stern', POI.stern[0], POI.stern[1] - 1.2, { tag: 'stern' }); z.addProp('hull_mid2', POI.stern[0] - 5, POI.stern[1] - 0.6); z.addProp('lantern_wreck', POI.stern[0] + 2.4, POI.stern[1] + 2.2);
  z.exits.push({ x: POI.stern[0] + 0.4, y: POI.stern[1] + 1.4, r: 1.3, to: 'stern', tx: 6, ty: 20, label: 'Enter the stern', lowTideOnly: true });
  // --- trench mouth
  z.exits.push({ x: 236, y: 132, r: 3, to: 'trench', tx: 30, ty: 52, label: 'Descend into the Trench', need: 'long_ebb' });
  z.exits.push({ x: POI.beacon4[0] + 2.2, y: POI.beacon4[1] - 2.6, r: 1.3, to: 'deeps', tx: 6, ty: 20, label: 'Climb down the chain into the Deeps', need: 'complete' });
  z.addProp('anchor_prop', POI.beacon4[0] + 2.2, POI.beacon4[1] - 3.4, { solid: false }); z.addProp('lantern_wreck', POI.beacon4[0] + 3.3, POI.beacon4[1] - 2.4);
  // --- scatter nature
  const scatter = (n: number, fn: (x: number, y: number) => string | null, keep = 0.9) => {
    for (let i = 0; i < n; i++) {
      const x = rng.range(62, 250), y = rng.range(8, 248);
      if (x < coastX(y) + 1.5) continue;
      const m = fn(x, y); if (!m) continue;
      const info = propInfo(m); const rad = info.box ? Math.max(info.box[0], info.box[1]) : info.r ?? 0.2;
      if (!z.free(x, y, rad + keep)) continue;
      if (x > 58 && x < 82 && y > 122 && y < 134) continue; // keep the jetty approach clear
      z.addProp(m, x, y);
    }
  };
  const pk = <X,>(a: X[]) => rng.pick(a);
  scatter(900, (x, y) => { const t = z.tAt(x, y); if (t === T.ROCK || t === T.REEF) return pk(['rock_m1', 'rock_m2', 'rock_m3', 'rock_s1', 'rock_s2', 'rock_l1', 'rock_l2', 'rock_s3']); return null; });
  scatter(700, (x, y) => { const t = z.tAt(x, y); if (t === T.REEF || (t === T.ROCK && dist(x, y, POI.teeth[0], POI.teeth[1]) < 50)) return pk(['coral_a', 'coral_b', 'coral_c', 'coral_d', 'coral_e', 'coral_a', 'coral_c']); return null; }, 0.5);
  scatter(60, (x, y) => (dist(x, y, POI.teeth[0], POI.teeth[1]) < 44 && z.eAt(x, y) > 0.2 ? pk(['stack1', 'stack2']) : null), 2.5);
  scatter(1500, (x, y) => { const d = dist(x, y, POI.tangle[0], POI.tangle[1]); if (d < 46 && z.tAt(x, y) === T.SEAGRASS && dist(x, y, POI.sinkhole[0], POI.sinkhole[1]) > 9 && ![[-15, 3], [4, -16], [15, -2]].some((h) => dist(x, y, POI.sinkhole[0] + h[0], POI.sinkhole[1] + h[1]) < 4)) return pk(['kelp1', 'kelp2', 'kelp3', 'kelp1', 'seagrass1']); return null; }, 0.55);
  scatter(900, (x, y) => (z.tAt(x, y) === T.SEAGRASS ? pk(['seagrass1', 'seagrass2']) : null), 0.2);
  scatter(500, (x, y) => (z.tAt(x, y) === T.SAND ? pk(['shell1', 'shell2', 'shell3', 'starfish1', 'starfish2', 'rock_s1', 'rock_s2', 'driftwood1', 'driftwood2', 'seagrass1']) : null), 0.3);
  scatter(140, (x, y) => (z.tAt(x, y) === T.MUD || z.eAt(x, y) < 0.3 ? pk(['glowcap1', 'glowcap2', 'anemone_d1', 'anemone_d2', 'tidepool']) : null), 0.6);
  scatter(60, (x, y) => (z.tAt(x, y) === T.SAND && x > 90 ? pk(['rock_m1', 'rock_m2', 'rock_l1', 'bones1', 'bones2', 'rowboat', 'tidepool']) : null), 1.5);
  scatter(50, (x, y) => (z.tAt(x, y) === T.SILT && x < 236 ? pk(['vent', 'bones1', 'bloom_pod1', 'bloom_pod2', 'rock_l2']) : null), 1.0);
  scatter(90, (x, y) => (dist(x, y, POI.sinkhole[0], POI.sinkhole[1]) < 20 && dist(x, y, POI.sinkhole[0], POI.sinkhole[1]) > 10 ? pk(['divesuit', 'bloom_pod1', 'bloom_pod2', 'glowcap1']) : null), 0.8);
  z.addProp('ribs1', 118, 96); z.addProp('ribs2', 121, 98); z.addProp('whale_skull', 114.5, 94.5);
  // land dressing
  for (let i = 0; i < 260; i++) { const y = rng.range(10, 246), x = rng.range(2, coastX(y) - 4); if (inTown(x, y) || !z.free(x, y, 1.2)) continue; z.addProp(pk(['rock_m1', 'rock_s2', 'rock_l1', 'seagrass2', 'rock_m3', 'driftwood1']), x, y); }
  // --- spawns (restocked each tide)
  const S = (x: number, y: number, table: string, n: number, rad: number, tag?: string) => z.spawns.push({ x, y, table, n, rad, tag });
  S(wx - 9, wy + 1, 'tutorial', 2, 2, 'tut1'); S(wx - 20, wy - 2, 'tutorial', 3, 3, 'tut2');
  S(124, 146, 'strand', 2, 5); S(113, 130, 'strand', 2, 4); S(106, 160, 'strand', 3, 6); S(82, 152, 'strand', 2, 4); S(78, 112, 'strand', 3, 5); S(92, 118, 'strand', 3, 5);
  S(132, 124, 'strand2', 4, 6); S(140, 172, 'strand2', 4, 6); S(118, 176, 'strand2', 4, 6); S(100, 186, 'strand2', 4, 6); S(128, 100, 'strand2', 4, 6);
  for (let i = 0; i < 9; i++) { const an = i * 0.7 + 0.3, rr = 12 + (i % 3) * 10; S(bx + Math.cos(an) * rr, by + Math.sin(an) * rr * 0.9, i % 3 === 2 ? 'boneyard_elite' : 'boneyard', 4, 5); }
  for (let i = 0; i < 9; i++) { const an = i * 0.7, rr = 10 + (i % 3) * 11; const x = POI.tangle[0] + Math.cos(an) * rr, y = POI.tangle[1] + Math.sin(an) * rr * 0.9; if (dist(x, y, POI.sinkhole[0], POI.sinkhole[1]) > 16) S(x, y, 'tangle', 4, 5); }
  for (let i = 0; i < 7; i++) { const an = i * 0.9, rr = 8 + (i % 3) * 10; S(POI.teeth[0] + Math.cos(an) * rr, POI.teeth[1] + Math.sin(an) * rr * 0.7, 'teeth', 4, 5); }
  S(206, 140, 'deepflats', 5, 6); S(212, 110, 'deepflats', 5, 6); S(214, 170, 'deepflats', 5, 6); S(200, 196, 'deepflats', 5, 6); S(208, 86, 'deepflats', 4, 6);
  S(POI.sinkhole[0], POI.sinkhole[1], 'matron', 1, 0, 'matron');
  [[-15, 3], [4, -16], [15, -2]].forEach((h, i) => { z.blob(POI.sinkhole[0] + h[0], POI.sinkhole[1] + h[1], 3.2, T.MUD, 0.5, 700 + i, 0.2); S(POI.sinkhole[0] + h[0] + 1.5, POI.sinkhole[1] + h[1] + 1.5, 'heart' + i, 4, 2.5); });
  // treasure
  const chests = [[118.5, 97.5], [150, 96], [132, 64], [104, 60], [176, 198], [142, 226], [206, 92], [224, 140], [196, 178], [88, 176], [160, 132], [118, 20], [214, 46], [182, 240]];
  chests.forEach((c, i) => { M('chest' + i, c[0], c[1]); });
  // fishing spots: where channels meet the coast, tidepools
  [[86, 97], [88, 168], [77, 133], [122, 113], [148, 177], [170, 226]].forEach((c, i) => M('fish' + i, c[0], c[1]));
  // where Pip's father sits mending (see Story.spawnMender)
  z.addProp('net_pile', POI.beacon2[0] + 9.2, POI.beacon2[1] + 4.6); z.addProp('lantern_wreck', POI.beacon2[0] + 7.2, POI.beacon2[1] + 5.4);
  return z;
}

/** Simple rectangular room helper for interiors. Walls on the back (north/west) edges, cut-away front. */
export function roomZone(id: string, w: number, h: number, floor: number, wallX: string, wallY: string): Zone {
  const z = new Zone(id, w, h); z.interior = true; z.elev.fill(2);
  void floor; void wallX; void wallY;
  return z;
}
export function carveRoom(z: Zone, x0: number, y0: number, x1: number, y1: number, floor: number, wallX: string, wallY: string, doors: { side: 'n' | 'w' | 's' | 'e'; at: number }[] = []) {
  z.fill(x0, y0, x1, y1, floor, 2);
  for (let x = x0; x <= x1; x++) { if (!doors.some((d) => d.side === 'n' && d.at === x)) z.addProp(wallX, x + 0.5, y0 - 0.1); }
  for (let y = y0; y <= y1; y++) { if (!doors.some((d) => d.side === 'w' && d.at === y)) z.addProp(wallY, x0 - 0.1, y + 0.5); }
}
/** After carving, make every VOID tile solid. */
export function sealVoid(z: Zone) {
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (z.type[y * z.w + x] === T.VOID) z.setSolidTile(x, y, 1);
}
