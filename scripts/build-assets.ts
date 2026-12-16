import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePNG, hash2, PAL, PixelCanvas, type RGBA } from './pixel-lib';

interface SpriteEntry {
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

interface RawSprite {
  name: string;
  diffuse: PixelCanvas;
  emissive?: PixelCanvas;
  ax: number;
  ay: number;
}

const sprites: RawSprite[] = [];

function addSprite(
  name: string,
  diffuse: PixelCanvas,
  ax: number,
  ay: number,
  emissive?: PixelCanvas
): void {
  sprites.push({ name, diffuse, emissive, ax, ay });
}

// Helper: shaded rounded body polygon/capsule with directional top-left warm rim lighting!
function shadedEllipse(
  c: PixelCanvas,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  dark: RGBA,
  mid: RGBA,
  light: RGBA,
  hi?: RGBA
): void {
  c.ellipse(cx, cy, rx, ry, dark);
  c.ellipse(cx - 0.6, cy - 0.7, rx * 0.84, ry * 0.84, mid);
  c.ellipse(cx - rx * 0.24, cy - ry * 0.28, rx * 0.52, ry * 0.48, light);
  if (hi) c.ellipse(cx - rx * 0.34, cy - ry * 0.38, Math.max(1, rx * 0.22), Math.max(1, ry * 0.2), hi);
}

// ============================================================================
// 1. RICH ISOMETRIC TILES + GROUND DECALS + ARCHITECTURAL PROPS
// ============================================================================
function makeTile(
  name: string,
  topFn: (x: number, y: number, u: number, v: number) => RGBA,
  leftFn: (x: number, y: number, d: number) => RGBA,
  rightFn: (x: number, y: number, d: number) => RGBA,
  emissiveFn?: (x: number, y: number) => RGBA
): void {
  const c = new PixelCanvas(32, 24);
  c.isoDiamond(0, 0, 32, 16, topFn);
  c.isoSkirt(0, 0, 32, 16, 8, leftFn, rightFn);
  // Subtle organic bevel along top diamond ridge
  for (let i = 0; i < 16; i++) {
    c.px(15 - i, Math.floor(i / 2), [255, 246, 215, 22]);
    c.px(16 + i, Math.floor(i / 2), [255, 246, 215, 11]);
  }
  let em: PixelCanvas | undefined;
  if (emissiveFn) {
    em = new PixelCanvas(32, 24);
    em.isoDiamond(0, 0, 32, 16, (x, y) => emissiveFn(x, y));
  }
  addSprite(name, c, 16, 8, em);
}

function buildTiles(): void {
  // Lush Meadow Grass (4 organic variations with blades, clover & wildflowers)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_grass_${v}`,
      (x, y) => {
        const n = hash2(x, y, 100 + v * 37);
        const clump = Math.sin((x + v * 7) * 0.4) * Math.cos((y + v * 3) * 0.55);
        if (v === 2 && n > 0.968) return PAL.autumn4;
        if (v === 3 && n > 0.972) return PAL.cream;
        if (clump > 0.55 && n > 0.45) return PAL.grass3;
        if (n > 0.87) return PAL.grass4;
        if (clump < -0.45 || n < 0.14) return PAL.grass1;
        return PAL.grass2;
      },
      (x, d) => (d < 2 ? PAL.grass0 : hash2(x, d, 11) > 0.5 ? PAL.earth2 : PAL.earth1),
      (x, d) => (d < 2 ? PAL.inkWarm : hash2(x, d, 12) > 0.5 ? PAL.earth1 : PAL.earth0)
    );
  }

  // Autumn Leaf-Litter Meadow (3 painterly warm gold/rust variants)
  for (let v = 0; v < 3; v++) {
    makeTile(
      `tile_autumn_${v}`,
      (x, y) => {
        const n = hash2(x, y, 300 + v * 29);
        const leaf = hash2(x >> 1, y >> 1, 310 + v * 17);
        if (n > 0.91) return PAL.autumn4;
        if (leaf > 0.72 && n > 0.45) return PAL.autumn3;
        if (leaf > 0.48 && n > 0.4) return PAL.autumn2;
        if (n > 0.62) return PAL.autumn1;
        if (n < 0.2) return PAL.grass1;
        return PAL.grass2;
      },
      (x, d) => (d < 2 ? PAL.autumn0 : PAL.earth1),
      (x, d) => (d < 2 ? PAL.inkWarm : PAL.earth0)
    );
  }

  // Packed Frontier Dirt Road with wheel ruts & pebbles
  for (let v = 0; v < 2; v++) {
    makeTile(
      `tile_road_${v}`,
      (x, y) => {
        const n = hash2(x, y, 400 + v * 23);
        const pebble = hash2(x >> 1, y >> 1, 412 + v);
        if (pebble > 0.92 && n > 0.5) return PAL.stone3;
        if (n > 0.84) return PAL.earth4;
        if (n < 0.16) return PAL.earth2;
        return PAL.earth3;
      },
      () => PAL.earth2,
      () => PAL.earth1
    );
  }

  // Weathered Oakhaven Cobblestone with warm mossy mortar
  makeTile(
    'tile_cobble_0',
    (x, y) => {
      const gx = (x + ((y >> 2) & 1) * 4) % 8;
      const gy = y % 4;
      const moss = hash2(x, y, 512);
      if (gx === 0 || gy === 0) return moss > 0.72 ? PAL.grass1 : PAL.stone0;
      const n = hash2(x >> 2, y >> 2, 501);
      if (gy === 1 && gx > 1 && gx < 6 && n > 0.45) return PAL.stone4; // sunlit top bevel!
      if (n > 0.72) return PAL.stone3;
      if (n < 0.24) return PAL.stone1;
      return PAL.stone2;
    },
    (x, d) => (d % 3 === 0 ? PAL.stone0 : PAL.stone1),
    () => PAL.stone0
  );

  // Tilled Soil (dry & watered)
  makeTile(
    'tile_soil_dry',
    (x, y) => ((x + y * 2) % 6 < 2 ? PAL.earth1 : hash2(x, y, 601) > 0.7 ? PAL.earth3 : PAL.earth2),
    () => PAL.earth1,
    () => PAL.earth0
  );
  makeTile(
    'tile_soil_wet',
    (x, y) => ((x + y * 2) % 6 < 2 ? PAL.earth0 : hash2(x, y, 602) > 0.75 ? PAL.earth2 : PAL.earth1),
    () => PAL.earth0,
    () => PAL.inkWarm
  );

  // Shimmering Clean Water (3 animated caustic frames)
  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_water_${f}`,
      (x, y) => {
        const wave = Math.sin((x + f * 5) * 0.45 + y * 0.75) + Math.cos((x - y) * 0.3 + f) * 0.35;
        if (wave > 0.98) return PAL.frost4;
        if (wave > 0.65) return PAL.water4;
        if (wave > 0.25) return PAL.water3;
        if (wave < -0.45) return PAL.water1;
        return PAL.water2;
      },
      () => PAL.water1,
      () => PAL.water0
    );
  }

  // Corrupted Blackwater Mire (3 animated luminescent frames)
  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_mire_${f}`,
      (x, y) => {
        const n = hash2(x, y, 700 + f * 7);
        const wave = Math.sin((x - f * 4) * 0.35 + y * 0.65);
        if (n > 0.955) return PAL.mire4;
        if (wave > 0.65) return PAL.mire3;
        if (wave < -0.3) return PAL.mire0;
        return PAL.mire1;
      },
      () => PAL.mire1,
      () => PAL.mire0,
      (x, y) => (hash2(x, y, 700 + f * 7) > 0.955 ? PAL.mire4 : PAL.clear)
    );
  }

  makeTile(
    'tile_mud_0',
    (x, y) => {
      const n = hash2(x, y, 750);
      if (n > 0.84) return PAL.mire2;
      if (n < 0.25) return PAL.earth0;
      return PAL.earth1;
    },
    () => PAL.earth1,
    () => PAL.earth0
  );

  makeTile(
    'tile_crag_0',
    (x, y) => {
      const n = hash2(x, y, 800);
      if (n > 0.85) return PAL.stone3;
      if (n < 0.2) return PAL.stone0;
      return PAL.stone1;
    },
    (x, d) => (hash2(x, d, 801) > 0.5 ? PAL.stone1 : PAL.stone0),
    () => PAL.inkCool
  );

  makeTile(
    'tile_barrow_0',
    (x, y) => {
      const n = hash2(x, y, 850);
      if (x === 16 || y === 8) return n > 0.45 ? PAL.frost1 : PAL.grass1;
      if (n > 0.85) return PAL.stone4;
      if (n < 0.2) return PAL.stone1;
      return PAL.stone2;
    },
    () => PAL.stone1,
    () => PAL.stone0
  );

  makeTile(
    'tile_basalt_0',
    (x, y) => {
      const n = hash2(x, y, 900);
      if (n > 0.86) return PAL.stone1;
      if (n < 0.24) return PAL.ink;
      return PAL.stone0;
    },
    () => PAL.inkWarm,
    () => PAL.ink
  );

  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_magma_${f}`,
      (x, y) => {
        const vein = Math.abs(Math.sin(x * 0.26 + y * 0.55 + f * 0.7));
        if (vein < 0.13) return PAL.fire5;
        if (vein < 0.23) return PAL.fire3;
        if (vein < 0.34) return PAL.fire1;
        return PAL.stone0;
      },
      () => PAL.fire0,
      () => PAL.ink,
      (x, y) => {
        const vein = Math.abs(Math.sin(x * 0.26 + y * 0.55 + f * 0.7));
        if (vein < 0.13) return PAL.fire5;
        if (vein < 0.24) return PAL.fire2;
        return PAL.clear;
      }
    );
  }

  makeTile(
    'tile_bridge_0',
    (x, y) => ((x + y) % 5 === 0 ? PAL.earth1 : (x + y) % 5 === 1 ? PAL.earth4 : PAL.earth3),
    () => PAL.earth2,
    () => PAL.earth1
  );

  // Sculpted Crenellated Stone Fortress Wall (32x40)
  const wall = new PixelCanvas(32, 40);
  wall.isoDiamond(0, 2, 32, 16, (x, y) => {
    const n = hash2(x, y, 950);
    if (x < 4 || x > 27 || y < 3) return PAL.stone4;
    return n > 0.7 ? PAL.stone3 : PAL.stone2;
  });
  wall.isoSkirt(
    0,
    2,
    32,
    16,
    22,
    (x, d) => {
      if (d < 2) return PAL.stone4;
      if (d % 5 === 0 || (x + (d > 10 ? 4 : 0)) % 8 === 0) return PAL.stone0;
      return hash2(x, d, 951) > 0.7 ? PAL.stone3 : PAL.stone2;
    },
    (x, d) => {
      if (d % 5 === 0 || (x + (d > 10 ? 4 : 0)) % 8 === 0) return PAL.ink;
      return hash2(x, d, 952) > 0.7 ? PAL.stone2 : PAL.stone1;
    }
  );
  // Subtle moss patches on weathered wall
  for (let i = 0; i < 14; i++) wall.px(6 + (i * 7) % 20, 14 + (i * 5) % 14, PAL.grass1);
  addSprite('tile_wall', wall, 16, 24);

  // Sharpened Timber Palisade with iron cross-bands (32x38)
  const pali = new PixelCanvas(32, 38);
  for (let i = 0; i < 8; i++) {
    const px = Math.round(2 + i * 3.5);
    const py = Math.round(11 - Math.abs(i - 3.5) * 1.4);
    pali.rect(px, py, 3, 21, i % 2 === 0 ? PAL.earth3 : PAL.earth2);
    pali.px(px + 1, py - 2, PAL.earth5);
    pali.px(px + 1, py - 1, PAL.earth4);
    pali.rect(px + 2, py, 1, 21, PAL.earth1);
  }
  pali.rect(2, 19, 28, 3, PAL.earth4);
  pali.rect(2, 20, 28, 1, PAL.stone2); // iron band
  pali.outline(PAL.inkWarm);
  addSprite('tile_palisade', pali, 16, 30);
}

// ============================================================================
// 2. SCULPTED HEROES (4 Warden Cloak Colors × Detailed Weapon Overlays!)
// ============================================================================
interface HeroColors {
  cloak0: RGBA;
  cloak1: RGBA;
  cloak2: RGBA;
  cloak3: RGBA;
  trim: RGBA;
}

const HERO_PALETTES: HeroColors[] = [
  { cloak0: PAL.crimson0, cloak1: PAL.crimson1, cloak2: PAL.crimson2, cloak3: PAL.crimson3, trim: PAL.gold3 },
  { cloak0: PAL.cobalt0, cloak1: PAL.cobalt1, cloak2: PAL.cobalt2, cloak3: PAL.cobalt3, trim: PAL.frost3 },
  { cloak0: PAL.grass0, cloak1: PAL.grass2, cloak2: PAL.grass3, cloak3: PAL.grass4, trim: PAL.autumn4 },
  { cloak0: PAL.gold0, cloak1: PAL.gold1, cloak2: PAL.gold2, cloak3: PAL.gold3, trim: PAL.cream },
];

function drawHeroFrame(
  pal: HeroColors,
  pose: 'idle0' | 'idle1' | 'run0' | 'run1' | 'run2' | 'run3' | 'atk0' | 'atk1' | 'dash' | 'guard',
  facingUp: boolean
): { diffuse: PixelCanvas; emissive: PixelCanvas } {
  const c = new PixelCanvas(36, 44);
  const em = new PixelCanvas(36, 44);
  const bob = pose === 'idle1' || pose === 'run1' || pose === 'run3' ? 1 : 0;
  const lean = pose === 'dash' ? 4 : pose === 'atk1' ? 3 : pose === 'atk0' ? -2 : 0;
  const cx = 18 + lean;
  const baseY = 39;

  // Boots & leather greaves with stride articulation
  const stride = pose === 'run0' ? 3 : pose === 'run2' ? -3 : pose === 'dash' ? 5 : 0;
  const liftL = pose === 'run0' ? -2 : 0;
  const liftR = pose === 'run2' ? -2 : 0;
  c.rect(cx - 4 + stride, baseY - 8 + liftL, 3, 8, PAL.earth1);
  c.rect(cx - 4 + stride, baseY - 8 + liftL, 2, 4, PAL.earth2);
  c.rect(cx - 4 + stride, baseY - 2 + liftL, 3, 2, PAL.inkWarm);
  c.rect(cx + 1 - stride, baseY - 8 + liftR, 3, 8, PAL.earth2);
  c.rect(cx + 2 - stride, baseY - 8 + liftR, 1, 5, PAL.earth3);
  c.rect(cx + 1 - stride, baseY - 2 + liftR, 3, 2, PAL.inkWarm);

  // Flowing multi-layered weathered frontier cloak with ragged wind-swept hem
  const capeSway = pose === 'dash' ? -7 : pose === 'run0' || pose === 'run2' ? -3 : bob;
  for (let y = 0; y < 16; y++) {
    const spread = Math.floor(y * 0.28);
    const sx = cx - 6 - spread + Math.floor((capeSway * y) / 14);
    const sw = 12 + spread * 2;
    const col = y < 3 ? pal.cloak3 : y < 8 ? pal.cloak2 : y < 13 ? pal.cloak1 : pal.cloak0;
    c.rect(sx, baseY - 22 + y + bob, sw, 1, col);
    // Warm left rim highlight
    c.px(sx, baseY - 22 + y + bob, pal.cloak3);
  }
  c.rect(cx - 6 + Math.floor(capeSway * 0.85), baseY - 7 + bob, 12, 1, pal.trim);

  // Sculpted steel cuirass + leather baldric + belt pouch
  c.rect(cx - 4, baseY - 21 + bob, 8, 11, PAL.stone1);
  c.rect(cx - 3, baseY - 20 + bob, 6, 5, PAL.stone3);
  c.rect(cx - 3, baseY - 20 + bob, 4, 2, PAL.stone4); // specular chest rim
  c.line(cx - 4, baseY - 20 + bob, cx + 3, baseY - 12 + bob, PAL.earth3); // diagonal strap
  c.rect(cx - 5, baseY - 12 + bob, 10, 2, PAL.earth2);
  c.px(cx, baseY - 12 + bob, pal.trim);

  // Glowing Belt Hearth-Lantern (diegetic signature!)
  c.rect(cx - 7, baseY - 13 + bob, 3, 5, PAL.gold1);
  c.rect(cx - 6, baseY - 12 + bob, 2, 3, PAL.fire4);
  em.rect(cx - 6, baseY - 12 + bob, 2, 3, PAL.fire3);

  // Sculpted layered pauldrons + scarf collar
  shadedEllipse(c, cx - 5, baseY - 21 + bob, 3, 2.5, pal.cloak0, pal.cloak2, pal.cloak3);
  shadedEllipse(c, cx + 5, baseY - 21 + bob, 3, 2.5, pal.cloak0, pal.cloak2, pal.cloak3);
  c.rect(cx - 4, baseY - 23 + bob, 8, 2, pal.trim);

  // Sculpted Ranger Hood + Expressive Face
  shadedEllipse(c, cx, baseY - 27 + bob, 5, 5, pal.cloak0, pal.cloak1, pal.cloak2, pal.cloak3);
  c.px(cx - 2, baseY - 32 + bob, pal.cloak2); // hood tip
  if (!facingUp) {
    c.rect(cx - 3, baseY - 28 + bob, 6, 5, PAL.skin1);
    c.rect(cx - 2, baseY - 27 + bob, 5, 3, PAL.skin2);
    c.px(cx - 1, baseY - 26 + bob, PAL.ink);
    c.px(cx + 2, baseY - 26 + bob, PAL.ink);
    c.px(cx - 1, baseY - 27 + bob, PAL.skin3);
  } else {
    c.rect(cx - 3, baseY - 28 + bob, 6, 6, pal.cloak0);
    c.rect(cx - 2, baseY - 24 + bob, 4, 2, pal.trim);
  }

  // Dynamic Weapon / Buckler Pose
  if (pose === 'guard') {
    c.rect(cx + 4, baseY - 24 + bob, 5, 13, PAL.stone4);
    c.rect(cx + 5, baseY - 23 + bob, 3, 11, PAL.frost3);
    c.rect(cx + 6, baseY - 22 + bob, 1, 9, PAL.frost4);
    em.rect(cx + 5, baseY - 22 + bob, 3, 9, PAL.frost3);
  } else if (pose === 'atk1') {
    // Sweeping steel blade + glowing motion edge
    c.line(cx + 5, baseY - 17, cx + 17, baseY - 25, PAL.stone5);
    c.line(cx + 5, baseY - 16, cx + 17, baseY - 24, PAL.fire4);
    c.line(cx + 5, baseY - 15, cx + 15, baseY - 22, PAL.fire2);
    em.line(cx + 6, baseY - 16, cx + 17, baseY - 24, PAL.fire3);
  } else if (pose === 'atk0') {
    c.line(cx - 5, baseY - 20, cx - 14, baseY - 32, PAL.stone4);
    c.line(cx - 6, baseY - 20, cx - 15, baseY - 32, PAL.stone5);
  } else {
    c.line(cx + 6, baseY - 15 + bob, cx + 13, baseY - 25 + bob, PAL.stone4);
    c.line(cx + 6, baseY - 16 + bob, cx + 12, baseY - 25 + bob, PAL.stone5);
    c.rect(cx + 5, baseY - 16 + bob, 3, 2, PAL.gold2);
  }

  c.outline(PAL.ink);
  return { diffuse: c, emissive: em };
}

function buildHeroes(): void {
  const poses: Array<'idle0' | 'idle1' | 'run0' | 'run1' | 'run2' | 'run3' | 'atk0' | 'atk1' | 'dash' | 'guard'> = [
    'idle0',
    'idle1',
    'run0',
    'run1',
    'run2',
    'run3',
    'atk0',
    'atk1',
    'dash',
    'guard',
  ];
  HERO_PALETTES.forEach((pal, idx) => {
    for (const pose of poses) {
      const dn = drawHeroFrame(pal, pose, false);
      addSprite(`hero${idx}_se_${pose}`, dn.diffuse, 18, 39, dn.emissive);
      addSprite(`hero${idx}_sw_${pose}`, dn.diffuse.flipX(), 18, 39, dn.emissive.flipX());
      const up = drawHeroFrame(pal, pose, true);
      addSprite(`hero${idx}_ne_${pose}`, up.diffuse, 18, 39, up.emissive);
      addSprite(`hero${idx}_nw_${pose}`, up.diffuse.flipX(), 18, 39, up.emissive.flipX());
    }
  });
}

// ============================================================================
// 3. SCULPTED DARK-FANTASY ENEMIES & 4 TOWERING BOSSES (Zero Boxy Shapes!)
// ============================================================================
function buildEnemies(): void {
  const mkPair = (
    name: string,
    drawFn: (f: number, c: PixelCanvas, em: PixelCanvas) => void,
    w = 36,
    h = 44,
    ay = 39
  ) => {
    for (let f = 0; f < 2; f++) {
      const c = new PixelCanvas(w, h);
      const em = new PixelCanvas(w, h);
      drawFn(f, c, em);
      c.outline(PAL.ink);
      addSprite(`${name}_r_${f}`, c, Math.floor(w / 2), ay, em);
      addSprite(`${name}_l_${f}`, c.flipX(), Math.floor(w / 2), ay, em.flipX());
    }
  };

  // 1. Ash-Hound (sculpted feral predator with bristling charcoal mane & glowing ember spine)
  mkPair('enemy_hound', (f, c, em) => {
    const hop = f === 1 ? -2 : 0;
    shadedEllipse(c, 16, 28 + hop, 9, 5, PAL.inkWarm, PAL.stone0, PAL.stone2);
    // Haunch + muscular forelegs
    c.line(10, 30 + hop, 8 + f * 3, 38, PAL.stone0);
    c.line(11, 30 + hop, 9 + f * 3, 38, PAL.stone1);
    c.line(21, 30 + hop, 23 - f * 3, 38, PAL.stone0);
    c.line(22, 30 + hop, 24 - f * 3, 38, PAL.stone2);
    // Bristling ember ridge
    for (let x = 11; x <= 20; x += 3) {
      c.px(x, 22 + hop, PAL.fire2);
      em.px(x, 22 + hop, PAL.fire3);
    }
    // Wolf head, pointed ears, snarling jaw
    shadedEllipse(c, 25, 23 + hop, 4.5, 4, PAL.stone0, PAL.stone1, PAL.stone3);
    c.line(22, 19 + hop, 21, 15 + hop, PAL.stone2);
    c.line(25, 19 + hop, 26, 15 + hop, PAL.stone2);
    c.rect(28, 23 + hop, 4, 2, PAL.stone1);
    c.px(29, 25 + hop, PAL.cream); // fang
    c.px(26, 22 + hop, PAL.fire4);
    em.px(26, 22 + hop, PAL.fire4);
    // Whip-like flame tail
    c.line(7, 27 + hop, 3, 21 + hop, PAL.fire1);
    c.line(6, 26 + hop, 3, 20 + hop, PAL.fire3);
    em.ellipse(3, 20 + hop, 2, 2, PAL.fire3);
  });

  // 2. Mire-Stalker (hunched amphibious bog horror with luminescent poison pods & long claws)
  mkPair('enemy_mire', (f, c, em) => {
    const b = f;
    shadedEllipse(c, 17, 27 + b, 8.5, 8, PAL.mire0, PAL.mire1, PAL.mire2, PAL.mire3);
    // Hunched spiny dorsal ridge + glowing toxin sacs
    for (const [sx, sy] of [
      [12, 20],
      [17, 18],
      [22, 21],
    ]) {
      shadedEllipse(c, sx, sy + b, 3, 2.5, PAL.mire1, PAL.mire3, PAL.mire4);
      em.ellipse(sx, sy + b, 2, 1.5, PAL.mire4);
    }
    // Webbed legs & hooked claws
    c.rect(10, 32, 3, 7, PAL.mire0);
    c.rect(21, 32, 3, 7, PAL.mire0);
    c.line(24, 28 + b, 30, 32 - f * 2, PAL.mire2);
    c.px(31, 31 - f * 2, PAL.cream);
    // Jaw & 3 glowing amber bog eyes
    c.px(22, 26 + b, PAL.fire4);
    c.px(25, 26 + b, PAL.fire4);
    em.px(22, 26 + b, PAL.fire4);
    em.px(25, 26 + b, PAL.fire4);
  });

  // 3. Covenant Vanguard (sculpted gothic iron knight with crested greathelm, kite shield & poleaxe)
  mkPair('enemy_vanguard', (f, c, em) => {
    const b = f;
    // Armored greaves
    c.rect(12, 30, 4, 9, PAL.stone0);
    c.rect(13, 30, 2, 8, PAL.stone2);
    c.rect(19, 30, 4, 9, PAL.stone0);
    c.rect(20, 30, 2, 8, PAL.stone2);
    // Tattered crimson tabard + dark steel plate
    c.rect(11, 16 + b, 13, 15, PAL.stone0);
    c.rect(12, 17 + b, 11, 8, PAL.stone2);
    c.rect(13, 17 + b, 7, 3, PAL.stone4); // chest sheen
    c.rect(14, 24 + b, 7, 8, PAL.crimson1);
    c.rect(16, 25 + b, 3, 6, PAL.gold2);
    // Sculpted pauldrons & horned greathelm
    shadedEllipse(c, 10, 18 + b, 4, 3.5, PAL.stone0, PAL.stone2, PAL.stone4);
    shadedEllipse(c, 24, 18 + b, 4, 3.5, PAL.stone0, PAL.stone2, PAL.stone4);
    shadedEllipse(c, 17, 11 + b, 4.5, 5, PAL.stone0, PAL.stone2, PAL.stone4);
    c.rect(15, 11 + b, 5, 1, PAL.fire3);
    em.rect(15, 11 + b, 5, 1, PAL.fire4);
    c.line(13, 9 + b, 9, 4 + b, PAL.stone4);
    c.line(21, 9 + b, 25, 4 + b, PAL.stone4);
    // Ornate kite tower shield
    c.rect(21, 16 + b, 8, 16, PAL.stone3);
    c.rect(22, 17 + b, 6, 14, PAL.crimson0);
    c.rect(23, 18 + b, 4, 10, PAL.crimson2);
    c.line(25, 18 + b, 25, 30 + b, PAL.gold3);
    // Tall iron poleaxe
    c.line(9, 37, 6, 4 + b, PAL.earth3);
    c.rect(3, 5 + b, 6, 6, PAL.stone4);
    c.rect(3, 5 + b, 2, 6, PAL.stone5);
  });

  // 4. Covenant Flanker (crouched lithe assassin with flowing scarf, curved steel sabers & glowing mask!)
  mkPair('enemy_flanker', (f, c, em) => {
    const st = f === 1 ? 3 : -1;
    // Agile crouching legs
    c.line(14, 29, 11 + st, 39, PAL.stone0);
    c.line(15, 29, 12 + st, 39, PAL.stone1);
    c.line(20, 29, 23 - st, 39, PAL.stone0);
    c.line(21, 29, 24 - st, 39, PAL.stone2);
    // Tapered leather jerkin + fluttering crimson scarf!
    shadedEllipse(c, 18, 22, 6, 7.5, PAL.crimson0, PAL.crimson1, PAL.crimson2);
    c.rect(14, 24, 8, 2, PAL.earth3); // sash
    c.line(13, 17, 6, 20 + f * 2, PAL.crimson2);
    c.line(13, 18, 5, 22 + f * 2, PAL.crimson1);
    // Pointed hood + iron beak mask with glowing eyes
    shadedEllipse(c, 19, 13, 4.5, 4.5, PAL.stone0, PAL.stone1, PAL.stone3);
    c.rect(17, 13, 5, 3, PAL.stone4); // iron face mask
    c.px(20, 14, PAL.fire4);
    em.px(20, 14, PAL.fire4);
    // Twin gleaming curved blades
    c.line(23, 23, 33, 16 - f * 3, PAL.stone4);
    c.line(23, 22, 33, 15 - f * 3, PAL.stone5);
    c.line(12, 24, 4, 29 + f * 2, PAL.stone4);
    c.line(12, 23, 4, 28 + f * 2, PAL.stone5);
  });

  // 5. Covenant Arbalest (sculpted witch-hunter silhouette: wide buckled hat, trench coat & heavy crossbow)
  mkPair('enemy_arbalest', (f, c, em) => {
    const b = f;
    c.rect(13, 31, 3, 8, PAL.earth0);
    c.rect(19, 31, 3, 8, PAL.earth1);
    // Flared leather trenchcoat
    for (let y = 0; y < 16; y++) {
      const sp = Math.floor(y * 0.2);
      c.rect(13 - sp, 17 + y + b, 10 + sp * 2, 1, y < 5 ? PAL.earth3 : PAL.earth2);
    }
    c.rect(14, 18 + b, 8, 5, PAL.crimson1); // shoulder mantle
    // Wide-brimmed frontier hunter hat + face
    c.rect(14, 12 + b, 7, 5, PAL.skin1);
    c.px(19, 14 + b, PAL.ink);
    c.rect(9, 11 + b, 18, 2, PAL.earth1);
    c.rect(13, 6 + b, 10, 5, PAL.earth2);
    c.rect(13, 10 + b, 10, 1, PAL.gold2); // hat buckle band
    // Heavy iron arbalest + glowing incendiary bolt!
    c.rect(20, 21 + b, 12, 3, PAL.earth4);
    c.rect(26, 16 + b, 2, 12, PAL.stone4);
    c.rect(31, 21 + b, 3, 2, PAL.fire4);
    em.rect(31, 21 + b, 3, 2, PAL.fire4);
  });

  // 6. Cinder-Acolyte (hovering tattered cultist in layered violet vestments, brass censer & arcane runes!)
  mkPair('enemy_acolyte', (f, c, em) => {
    const fl = f === 1 ? -2 : 0;
    // Layered fluttering tattered robe hems
    for (let y = 0; y < 19; y++) {
      const sp = Math.floor(y * 0.25);
      const col = y < 5 ? PAL.blight2 : y < 12 ? PAL.blight1 : PAL.blight0;
      c.rect(14 - sp, 16 + y + fl, 8 + sp * 2, 1, col);
    }
    // Gold rune stole down center
    c.rect(16, 17 + fl, 4, 14, PAL.gold1);
    c.rect(17, 18 + fl, 2, 12, PAL.blight3);
    em.rect(17, 20 + fl, 2, 8, PAL.blight3);
    // Sculpted pointed cowl + dark void face + twin glowing runes
    shadedEllipse(c, 18, 11 + fl, 5, 5.5, PAL.blight0, PAL.blight1, PAL.blight2);
    c.ellipse(18, 12 + fl, 3, 3.5, PAL.ink);
    c.px(17, 11 + fl, PAL.blight4);
    c.px(20, 11 + fl, PAL.blight4);
    em.px(17, 11 + fl, PAL.blight4);
    em.px(20, 11 + fl, PAL.blight4);
    // Twisted gnarled staff + blazing violet censer orb
    c.line(26, 35 + fl, 28, 10 + fl, PAL.earth3);
    shadedEllipse(c, 28, 9 + fl, 4, 4, PAL.blight1, PAL.blight3, PAL.blight4);
    em.ellipse(28, 9 + fl, 3.5, 3.5, PAL.blight4);
  });

  // 7. Thorn-Brute (hulking mossy forest-iron colossus with asymmetrical horned pauldron & spiked log club!)
  mkPair(
    'enemy_brute',
    (f, c, em) => {
      const b = f;
      // Heavy tree-trunk legs
      c.rect(13, 35, 7, 12, PAL.earth1);
      c.rect(14, 35, 3, 10, PAL.earth2);
      c.rect(25, 35, 7, 12, PAL.earth1);
      c.rect(26, 35, 3, 10, PAL.earth2);
      // Massive hunched mossy torso + strapped iron plates
      shadedEllipse(c, 23, 25 + b, 13, 12, PAL.earth0, PAL.earth2, PAL.earth3);
      shadedEllipse(c, 20, 18 + b, 11, 7, PAL.grass0, PAL.grass2, PAL.grass3); // mossy hunched shoulders
      c.line(14, 20 + b, 30, 32 + b, PAL.stone3); // iron chain across chest
      // Spiked iron pauldron
      shadedEllipse(c, 12, 20 + b, 5, 5, PAL.stone0, PAL.stone2, PAL.stone4);
      c.line(10, 16 + b, 7, 11 + b, PAL.stone5);
      // Brutal iron-masked head sunken between shoulders
      shadedEllipse(c, 25, 16 + b, 5.5, 5, PAL.stone0, PAL.stone2, PAL.stone4);
      c.px(24, 16 + b, PAL.fire4);
      c.px(28, 16 + b, PAL.fire4);
      em.px(24, 16 + b, PAL.fire4);
      em.px(28, 16 + b, PAL.fire4);
      // Colossal iron-banded greatclub
      c.rect(34, 12 + b, 6, 30, PAL.earth2);
      c.rect(35, 12 + b, 3, 28, PAL.earth3);
      c.rect(33, 13 + b, 8, 5, PAL.stone3);
      c.rect(33, 22 + b, 8, 3, PAL.stone3);
      c.px(41, 15 + b, PAL.stone5);
      c.px(41, 23 + b, PAL.stone5);
    },
    48,
    54,
    48
  );

  // 8. Spectral Warden (ancient Barrow frost-knight with translucent tattered cloak & glowing runeblade)
  mkPair('enemy_spectral', (f, c, em) => {
    const fl = f === 1 ? -2 : 0;
    for (let y = 0; y < 18; y++) {
      const sp = Math.floor(y * 0.25);
      c.rect(14 - sp, 17 + y + fl, 8 + sp * 2, 1, y < 6 ? PAL.frost2 : y < 13 ? PAL.frost1 : PAL.frost0);
    }
    shadedEllipse(c, 18, 12 + fl, 4.5, 5, PAL.frost0, PAL.frost2, PAL.frost3);
    c.rect(15, 7 + fl, 2, 3, PAL.gold2);
    c.rect(19, 7 + fl, 2, 3, PAL.gold2);
    c.px(16, 12 + fl, PAL.frost4);
    c.px(20, 12 + fl, PAL.frost4);
    em.px(16, 12 + fl, PAL.frost4);
    em.px(20, 12 + fl, PAL.frost4);
    c.line(25, 31 + fl, 32, 6 + fl, PAL.frost3);
    c.line(26, 31 + fl, 33, 6 + fl, PAL.frost4);
    em.line(26, 28 + fl, 32, 7 + fl, PAL.frost4);
  });

  // 9. Graceful Birch Stag (ambient woodland wildlife!)
  mkPair('wildlife_stag', (f, c) => {
    const st = f * 2;
    shadedEllipse(c, 16, 26, 8, 4.5, PAL.earth1, PAL.earth3, PAL.earth4);
    c.rect(11 + st, 29, 2, 9, PAL.earth2);
    c.rect(20 - st, 29, 2, 9, PAL.earth2);
    c.rect(21, 17, 4, 9, PAL.earth3);
    shadedEllipse(c, 25, 16, 3.5, 3, PAL.earth2, PAL.earth3, PAL.earth4);
    c.line(24, 13, 20, 6, PAL.earth5);
    c.line(25, 13, 29, 6, PAL.earth5);
    c.line(21, 9, 18, 8, PAL.earth5);
    c.line(27, 9, 30, 8, PAL.earth5);
    c.px(26, 15, PAL.ink);
    c.px(8, 25, PAL.cream); // white tail tuft
  });

  // ---- 4 TOWERING SCULPTED BOSSES (68x74) ----
  // Boss 1: Mire-Matriarch (bog leviathan with glowing luminescent spore crown & dripping maw)
  mkPair(
    'boss_matriarch',
    (f, c, em) => {
      const b = f * 2;
      shadedEllipse(c, 32, 42 + b, 22, 16, PAL.mire0, PAL.mire1, PAL.mire2, PAL.mire3);
      // Heavy clawed bog legs
      c.rect(13, 50, 8, 14, PAL.mire0);
      c.rect(15, 50, 4, 12, PAL.mire1);
      c.rect(42, 50, 9, 14, PAL.mire0);
      c.rect(44, 50, 4, 12, PAL.mire1);
      // Glowing venomous spore blisters across carapace
      for (const [px, py, r] of [
        [20, 30, 5],
        [31, 24, 5.5],
        [42, 29, 4.5],
        [28, 38, 4],
      ]) {
        shadedEllipse(c, px, py + b, r, r * 0.85, PAL.mire1, PAL.mire3, PAL.mire4, PAL.fire5);
        em.ellipse(px, py + b, r * 0.7, r * 0.6, PAL.mire4);
      }
      // Horned skull maw + fangs + 4 burning eyes
      shadedEllipse(c, 48, 40 + b, 11, 9, PAL.mire0, PAL.mire1, PAL.mire2);
      c.line(44, 32 + b, 53, 18 + b, PAL.earth5);
      c.line(39, 30 + b, 45, 16 + b, PAL.earth5);
      for (const ex of [47, 51, 55]) {
        c.rect(ex, 37 + b, 2, 2, PAL.fire4);
        em.rect(ex, 37 + b, 2, 2, PAL.fire4);
      }
      for (let fx = 46; fx <= 56; fx += 3) c.rect(fx, 46 + b, 2, 3, PAL.cream);
    },
    68,
    74,
    65
  );

  // Boss 2: Captain Vaelen (gilded dark-plate commander with billowing crimson cloak, winged helm & flaming greatsword!)
  mkPair(
    'boss_vaelen',
    (f, c, em) => {
      const b = f;
      // Billowing torn commander cape
      for (let y = 0; y < 38; y++) {
        const sp = Math.floor(y * 0.35);
        c.rect(20 - sp, 22 + y + b, 26 + sp * 2, 1, y < 10 ? PAL.crimson2 : y < 24 ? PAL.crimson1 : PAL.crimson0);
      }
      // Armored legs + sculpted cuirass + gilded pauldrons
      c.rect(23, 46, 7, 18, PAL.stone0);
      c.rect(25, 46, 3, 16, PAL.stone3);
      c.rect(36, 46, 7, 18, PAL.stone0);
      c.rect(38, 46, 3, 16, PAL.stone3);
      shadedEllipse(c, 33, 34 + b, 12, 14, PAL.stone0, PAL.stone1, PAL.stone3, PAL.stone4);
      c.rect(23, 25 + b, 20, 3, PAL.gold3);
      c.rect(31, 25 + b, 4, 18, PAL.gold2);
      shadedEllipse(c, 19, 27 + b, 6.5, 5.5, PAL.stone0, PAL.gold1, PAL.gold3);
      shadedEllipse(c, 47, 27 + b, 6.5, 5.5, PAL.stone0, PAL.gold1, PAL.gold3);
      // Winged commander helm
      shadedEllipse(c, 33, 17 + b, 6.5, 7, PAL.stone0, PAL.stone2, PAL.stone4);
      c.rect(30, 7 + b, 6, 8, PAL.crimson2);
      c.rect(29, 17 + b, 8, 2, PAL.fire4);
      em.rect(29, 17 + b, 8, 2, PAL.fire4);
      // Flaming Greatsword held high!
      c.line(48, 44 + b, 64, 8 + b, PAL.stone5);
      c.line(49, 44 + b, 65, 8 + b, PAL.fire3);
      c.line(50, 44 + b, 66, 8 + b, PAL.fire2);
      em.line(49, 42 + b, 65, 8 + b, PAL.fire3);
    },
    68,
    74,
    65
  );

  // Boss 3: Barrow Revenant (ancient floating lich-king in sculpted frost-plate, jagged gold crown & orbiting ice shards!)
  mkPair(
    'boss_revenant',
    (f, c, em) => {
      const fl = f === 1 ? -3 : 0;
      for (let y = 0; y < 34; y++) {
        const sp = Math.floor(y * 0.3);
        c.rect(22 - sp, 24 + y + fl, 24 + sp * 2, 1, y < 10 ? PAL.frost2 : y < 22 ? PAL.frost1 : PAL.frost0);
      }
      shadedEllipse(c, 34, 34 + fl, 11, 10, PAL.frost0, PAL.frost1, PAL.frost3);
      // Crowned spectral visage
      shadedEllipse(c, 34, 17 + fl, 7.5, 8, PAL.frost1, PAL.frost2, PAL.frost4);
      c.rect(26, 7 + fl, 3, 7, PAL.gold2);
      c.rect(32, 4 + fl, 4, 10, PAL.gold3);
      c.rect(39, 7 + fl, 3, 7, PAL.gold2);
      c.rect(29, 16 + fl, 3, 2, PAL.frost4);
      c.rect(36, 16 + fl, 3, 2, PAL.frost4);
      em.rect(29, 16 + fl, 3, 2, PAL.frost4);
      em.rect(36, 16 + fl, 3, 2, PAL.frost4);
      // Orbiting runic frost crystal shards!
      for (const [cx, cy] of [
        [10, 24 - fl],
        [58, 28 + fl],
        [14, 44 + fl],
      ]) {
        shadedEllipse(c, cx, cy, 4, 7, PAL.frost1, PAL.frost3, PAL.frost4);
        em.ellipse(cx, cy, 3, 5.5, PAL.frost4);
      }
    },
    68,
    74,
    65
  );

  // Boss 4: Vesper, the Cinder-Architect (obsidian-and-brass Furnace Sovereign with molten furnace wings & glowing heart!)
  mkPair(
    'boss_vesper',
    (f, c, em) => {
      const fl = f === 1 ? -2 : 0;
      // Articulated brass-and-fire furnace wings
      for (let w = 0; w < 3; w++) {
        c.line(20, 30 + w * 5 + fl, 4 + w * 2, 12 + w * 8 + fl, PAL.gold2);
        c.line(20, 31 + w * 5 + fl, 4 + w * 2, 13 + w * 8 + fl, PAL.fire3);
        c.line(48, 30 + w * 5 + fl, 64 - w * 2, 12 + w * 8 + fl, PAL.gold2);
        c.line(48, 31 + w * 5 + fl, 64 - w * 2, 13 + w * 8 + fl, PAL.fire3);
        em.line(18, 30 + w * 5 + fl, 5 + w * 2, 13 + w * 8 + fl, PAL.fire3);
        em.line(50, 30 + w * 5 + fl, 63 - w * 2, 13 + w * 8 + fl, PAL.fire3);
      }
      // Sculpted obsidian sovereign robe
      for (let y = 0; y < 40; y++) {
        const sp = Math.floor(y * 0.32);
        c.rect(22 - sp, 24 + y + fl, 24 + sp * 2, 1, y < 12 ? PAL.stone0 : PAL.inkWarm);
      }
      c.rect(22, 24 + fl, 24, 5, PAL.gold2);
      c.rect(24, 24 + fl, 20, 2, PAL.gold3);
      // Exposed Furnace-Heart Core in ribcage!
      shadedEllipse(c, 34, 38 + fl, 7, 8, PAL.fire1, PAL.fire2, PAL.fire4, PAL.fire5);
      em.ellipse(34, 38 + fl, 6.5, 7.5, PAL.fire3);
      em.ellipse(34, 38 + fl, 3.5, 4.5, PAL.fire5);
      // Radiant Brass Architect Mask + Halo
      c.ellipse(34, 15 + fl, 11, 11, PAL.gold1);
      c.ellipse(34, 15 + fl, 9, 9, PAL.inkWarm);
      shadedEllipse(c, 34, 16 + fl, 7, 8, PAL.gold1, PAL.gold2, PAL.gold3, PAL.fire5);
      c.rect(30, 15 + fl, 3, 2, PAL.blight4);
      c.rect(36, 15 + fl, 3, 2, PAL.blight4);
      em.rect(30, 15 + fl, 3, 2, PAL.blight4);
      em.rect(36, 15 + fl, 3, 2, PAL.blight4);
      // Kiln Scepter Staff
      c.line(54, 58 + fl, 58, 12 + fl, PAL.gold2);
      shadedEllipse(c, 58, 10 + fl, 5.5, 5.5, PAL.blight1, PAL.blight3, PAL.fire4);
      em.ellipse(58, 10 + fl, 5, 5, PAL.fire4);
    },
    68,
    74,
    66
  );
}

// ============================================================================
// 4. ADORABLE HEARTH-KIN COMPANIONS (4 Species × Base & Apex Evolved!)
// ============================================================================
function buildPets(): void {
  const mkPet = (
    name: string,
    drawFn: (f: number, evolved: boolean, c: PixelCanvas, em: PixelCanvas) => void
  ) => {
    for (const evolved of [false, true]) {
      const suf = evolved ? '_apex' : '';
      for (let f = 0; f < 2; f++) {
        const c = new PixelCanvas(28, 28);
        const em = new PixelCanvas(28, 28);
        drawFn(f, evolved, c, em);
        c.outline(PAL.inkWarm);
        addSprite(`pet_${name}${suf}_r_${f}`, c, 14, 24, em);
        addSprite(`pet_${name}${suf}_l_${f}`, c.flipX(), 14, 24, em.flipX());
      }
    }
  };

  mkPet('fox', (f, ev, c, em) => {
    const hop = f === 1 ? -2 : 0;
    shadedEllipse(c, 6, 17 + hop, ev ? 5.5 : 4.5, ev ? 4 : 3, PAL.fire1, PAL.fire2, PAL.fire4);
    em.ellipse(5, 15 + hop, 3, 2.5, PAL.fire3);
    shadedEllipse(c, 14, 18 + hop, ev ? 6 : 5, 4.5, PAL.autumn1, PAL.autumn2, PAL.autumn3);
    c.ellipse(16, 19 + hop, 3.5, 2.5, PAL.cream);
    c.rect(10 + f, 21 + hop, 2, 3, PAL.earth1);
    c.rect(16 - f, 21 + hop, 2, 3, PAL.earth1);
    shadedEllipse(c, 19, 13 + hop, 4.5, 4, PAL.autumn2, PAL.autumn3, PAL.autumn4);
    c.ellipse(21, 14 + hop, 2.5, 2, PAL.cream);
    c.rect(16, 7 + hop, 2, 4, PAL.autumn2);
    c.rect(20, 7 + hop, 2, 4, PAL.autumn2);
    c.px(17, 9 + hop, PAL.rose);
    c.px(20, 12 + hop, PAL.ink);
    c.px(22, 13 + hop, PAL.ink);
    c.px(19, 14 + hop, PAL.rose);
    if (ev) {
      c.px(18, 8 + hop, PAL.fire5);
      em.px(18, 8 + hop, PAL.fire4);
    }
  });

  mkPet('toad', (f, ev, c, em) => {
    const hop = f === 1 ? -3 : 0;
    shadedEllipse(c, 14, 18 + hop, ev ? 7.5 : 6.5, 5.5, PAL.grass1, PAL.grass3, PAL.grass4);
    c.ellipse(15, 20 + hop, 5, 3, PAL.cream);
    c.rect(11, 10 + hop, 2, 4, PAL.cream);
    shadedEllipse(c, 12, 10 + hop, ev ? 5 : 4, 3, PAL.crimson1, PAL.crimson2, PAL.crimson3);
    c.px(10, 9 + hop, PAL.cream);
    c.px(14, 10 + hop, PAL.cream);
    if (ev) {
      c.ellipse(12, 9 + hop, 2, 1.5, PAL.frost3);
      em.px(12, 9 + hop, PAL.frost4);
    }
    c.ellipse(18, 14 + hop, 2, 2, PAL.cream);
    c.px(19, 14 + hop, PAL.ink);
    c.px(18, 17 + hop, PAL.rose);
  });

  mkPet('owl', (f, ev, c, em) => {
    const fl = f === 1 ? -2 : 0;
    shadedEllipse(c, 13, 15 + fl, ev ? 6 : 5, 6.5, PAL.earth1, PAL.earth3, PAL.earth4);
    c.ellipse(14, 16 + fl, 4, 4.5, PAL.cream);
    c.rect(6, 12 + fl + (f ? -2 : 2), 4, 6, PAL.earth2);
    c.rect(18, 12 + fl + (f ? -2 : 2), 4, 5, PAL.earth2);
    c.px(10, 7 + fl, PAL.earth2);
    c.px(16, 7 + fl, PAL.earth2);
    c.ellipse(11, 12 + fl, 2, 2, PAL.autumn4);
    c.ellipse(16, 12 + fl, 2, 2, PAL.autumn4);
    c.px(11, 12 + fl, PAL.ink);
    c.px(16, 12 + fl, PAL.ink);
    c.px(13, 14 + fl, PAL.autumn3);
    c.rect(20, 18 + fl, 4, 5, PAL.gold2);
    c.rect(21, 19 + fl, 2, 3, PAL.fire4);
    em.rect(21, 19 + fl, 2, 3, ev ? PAL.frost3 : PAL.fire4);
  });

  mkPet('pup', (f, ev, c, em) => {
    const hop = f === 1 ? -1 : 0;
    shadedEllipse(c, 13, 18 + hop, ev ? 6.5 : 5.5, 4.5, PAL.stone1, PAL.stone2, PAL.stone4);
    c.ellipse(14, 19 + hop, 4, 2.5, PAL.stone5);
    c.rect(9 + f, 21 + hop, 2, 3, PAL.stone1);
    c.rect(16 - f, 21 + hop, 2, 3, PAL.stone1);
    c.line(7, 17 + hop, 4, 13 + (f ? -2 : 1), PAL.stone3);
    c.rect(15, 16 + hop, 4, 2, PAL.crimson2);
    c.px(18, 17 + hop, PAL.fire4);
    em.px(18, 17 + hop, PAL.fire4);
    shadedEllipse(c, 19, 13 + hop, 4.5, 4, PAL.stone1, PAL.stone2, PAL.stone4);
    c.rect(15, 12 + hop, 3, 5, PAL.stone0);
    c.px(21, 12 + hop, PAL.ink);
    c.px(23, 14 + hop, PAL.ink);
    c.px(20, 15 + hop, PAL.rose);
    if (ev) {
      c.line(13, 13 + hop, 10, 10 + hop, PAL.fire3);
      em.px(10, 10 + hop, PAL.fire4);
    }
  });
}

// ============================================================================
// 5. EXPRESSIVE NPCS (Bram, Mira, Old Orin, Pip)
// ============================================================================
function buildNPCs(): void {
  const mkNpc = (name: string, fn: (f: number, c: PixelCanvas, em: PixelCanvas) => void) => {
    for (let f = 0; f < 2; f++) {
      const c = new PixelCanvas(36, 44);
      const em = new PixelCanvas(36, 44);
      fn(f, c, em);
      c.outline(PAL.inkWarm);
      addSprite(`npc_${name}_${f}`, c, 18, 39, em);
    }
  };

  mkNpc('bram', (f, c, em) => {
    const b = f;
    c.rect(12, 30, 4, 9, PAL.earth1);
    c.rect(19, 30, 4, 9, PAL.earth1);
    shadedEllipse(c, 18, 22 + b, 8, 9, PAL.earth1, PAL.earth2, PAL.earth3);
    c.rect(12, 16 + b, 12, 5, PAL.skin1); // broad muscular arms
    shadedEllipse(c, 18, 12 + b, 5, 5, PAL.skin0, PAL.skin2, PAL.skin3);
    c.rect(13, 14 + b, 10, 5, PAL.stone3); // lush forged grey beard
    c.rect(14, 11 + b, 4, 2, PAL.ink); // eyepatch
    c.px(20, 11 + b, PAL.ink);
    c.line(25, 26 + b, 30, 15 + b, PAL.earth3);
    c.rect(28, 13 + b, 6, 4, PAL.stone4);
    em.rect(29, 14 + b, 2, 2, PAL.fire3);
  });

  mkNpc('mira', (f, c) => {
    const b = f;
    c.rect(14, 30, 3, 9, PAL.earth1);
    c.rect(19, 30, 3, 9, PAL.earth1);
    for (let y = 0; y < 15; y++) c.rect(13 - Math.floor(y * 0.15), 17 + y + b, 10 + Math.floor(y * 0.3), 1, y < 5 ? PAL.cobalt2 : PAL.cobalt1);
    c.line(13, 18 + b, 22, 27 + b, PAL.earth4); // leather satchel strap
    shadedEllipse(c, 18, 12 + b, 5, 5, PAL.autumn1, PAL.autumn2, PAL.autumn3);
    c.rect(15, 11 + b, 6, 4, PAL.skin2);
    c.px(16, 12 + b, PAL.ink);
    c.px(19, 12 + b, PAL.ink);
    c.rect(23, 21 + b, 6, 7, PAL.cream);
    c.rect(24, 23 + b, 4, 1, PAL.earth2);
    c.rect(24, 25 + b, 3, 1, PAL.crimson2);
  });

  mkNpc('orin', (f, c, em) => {
    const b = f;
    for (let y = 0; y < 21; y++) c.rect(13 - Math.floor(y * 0.15), 18 + y + b, 10 + Math.floor(y * 0.3), 1, y < 7 ? PAL.autumn1 : PAL.earth2);
    c.rect(16, 19 + b, 4, 17, PAL.gold2);
    shadedEllipse(c, 18, 12 + b, 5, 5, PAL.skin1, PAL.skin2, PAL.skin3);
    c.rect(14, 14 + b, 8, 6, PAL.cream);
    c.rect(12, 7 + b, 12, 3, PAL.earth1);
    c.line(26, 37, 27, 12 + b, PAL.earth3);
    c.rect(25, 15 + b, 5, 6, PAL.gold2);
    c.rect(26, 16 + b, 3, 4, PAL.fire4);
    em.rect(26, 16 + b, 3, 4, PAL.fire4);
  });

  mkNpc('pip', (f, c, em) => {
    const b = f;
    c.rect(15, 32, 2, 7, PAL.earth1);
    c.rect(19, 32, 2, 7, PAL.earth1);
    shadedEllipse(c, 18, 27 + b, 5, 6, PAL.grass1, PAL.grass2, PAL.grass3);
    c.rect(12, 22 + b, 12, 3, PAL.crimson2);
    c.rect(11, 24 + b, 3, 4, PAL.crimson1); // scarf tail!
    shadedEllipse(c, 18, 19 + b, 4.5, 4, PAL.skin2, PAL.skin3, PAL.cream);
    c.rect(13, 14 + b, 10, 4, PAL.autumn3);
    c.px(16, 19 + b, PAL.ink);
    c.px(20, 19 + b, PAL.ink);
    c.px(15, 20 + b, PAL.rose);
    c.px(21, 20 + b, PAL.rose);
    c.rect(23, 26 + b, 4, 5, PAL.fire4);
    em.rect(23, 26 + b, 4, 5, PAL.fire4);
  });
}

// ============================================================================
// 6. ORGANIC TREES, ARCHITECTURE, PROPS, LORE STONES & 6 DEFENSE TURRETS
// ============================================================================
function buildProps(): void {
  // Oakhaven Great Hearthfire Shrine (68x68, 3 roaring frames)
  for (let f = 0; f < 3; f++) {
    const c = new PixelCanvas(68, 68);
    const em = new PixelCanvas(68, 68);
    c.ellipse(34, 54, 24, 11, PAL.stone0);
    c.ellipse(34, 52, 22, 9.5, PAL.stone2);
    c.ellipse(34, 51, 20, 8, PAL.stone3);
    c.ellipse(34, 51, 14, 6, PAL.stone0);
    c.ellipse(34, 50, 11, 4.5, PAL.fire1);
    c.ellipse(34, 49, 8, 3, PAL.fire3);
    em.ellipse(34, 50, 10, 4, PAL.fire2);
    // Carved rune arch with moss
    c.rect(16, 20, 7, 29, PAL.stone2);
    c.rect(17, 20, 3, 28, PAL.stone3);
    c.rect(45, 20, 7, 29, PAL.stone2);
    c.rect(46, 20, 3, 28, PAL.stone3);
    c.rect(14, 15, 40, 8, PAL.stone3);
    c.rect(15, 15, 38, 3, PAL.stone4);
    c.rect(29, 17, 10, 4, PAL.gold3);
    em.rect(31, 18, 6, 2, PAL.fire4);
    // Roaring organic flame tongues
    const sw = f === 0 ? -2 : f === 2 ? 2 : 0;
    shadedEllipse(c, 34 + sw, 39, 9, 12, PAL.fire1, PAL.fire2, PAL.fire3, PAL.fire5);
    c.ellipse(34 - sw, 32, 4, 6, PAL.fire3);
    c.ellipse(34, 41, 4, 6, PAL.fire5);
    em.ellipse(34 + sw, 38, 9, 12, PAL.fire3);
    em.ellipse(34, 40, 4.5, 6.5, PAL.fire5);
    c.outline(PAL.inkWarm);
    addSprite(`prop_hearth_${f}`, c, 34, 56, em);
  }

  // Sculpted Half-Timber Frontier Cottage (68x68 with shingled gable & warm glowing windows)
  const house = new PixelCanvas(68, 68);
  const houseEm = new PixelCanvas(68, 68);
  house.rect(12, 32, 44, 26, PAL.earth2);
  house.rect(14, 34, 40, 22, PAL.cream);
  // Subtle plaster weathering
  for (let i = 0; i < 20; i++) house.px(16 + (i * 11) % 36, 36 + (i * 7) % 18, PAL.earth5);
  // Dark timber framing
  house.rect(12, 32, 4, 26, PAL.earth1);
  house.rect(32, 32, 4, 26, PAL.earth1);
  house.rect(52, 32, 4, 26, PAL.earth1);
  house.rect(12, 44, 44, 3, PAL.earth1);
  house.line(14, 34, 32, 44, PAL.earth1);
  // Arched oak door + glowing leaded windows
  house.rect(20, 41, 9, 17, PAL.earth1);
  house.rect(21, 42, 7, 15, PAL.earth3);
  house.px(26, 49, PAL.gold3);
  house.rect(39, 36, 10, 8, PAL.fire4);
  house.rect(43, 36, 2, 8, PAL.earth1);
  house.rect(39, 39, 10, 2, PAL.earth1);
  houseEm.rect(39, 36, 10, 8, PAL.fire3);
  // Overhanging shingled pitched roof with sunlit ridge
  for (let y = 0; y < 24; y++) {
    const span = 7 + y * 1.2;
    const col = y < 3 ? PAL.crimson3 : y % 3 === 0 ? PAL.crimson0 : PAL.crimson1;
    house.rect(34 - span, 10 + y, span * 2, 1, col);
  }
  house.rect(45, 6, 8, 15, PAL.stone2);
  house.rect(44, 5, 10, 3, PAL.stone4);
  house.outline(PAL.inkWarm);
  addSprite('prop_cottage', house, 34, 58, houseEm);

  // Organic Wind-Swept Autumn Birch Trees (2 lush asymmetrical painterly variants, 56x72!)
  for (let v = 0; v < 2; v++) {
    const c = new PixelCanvas(56, 72);
    // Flared roots + slender peeling birch trunk + visible branches
    c.rect(25, 34, 6, 30, PAL.cream);
    c.rect(29, 34, 2, 30, PAL.stone4);
    c.line(25, 62, 21, 65, PAL.stone4);
    c.line(30, 62, 34, 65, PAL.stone3);
    c.line(27, 38, 18, 28, PAL.cream);
    c.line(28, 35, 37, 26, PAL.cream);
    for (let y = 37; y < 60; y += 5) c.rect(26, y, 3, 1, PAL.stone1);
    // Asymmetrical painterly foliage clouds with deep under-shadowing!
    const clouds: Array<[number, number, number, number, RGBA, RGBA, RGBA]> =
      v === 0
        ? [
            [18, 32, 12, 8, PAL.autumn0, PAL.autumn1, PAL.autumn2],
            [37, 30, 11, 8, PAL.autumn0, PAL.autumn1, PAL.autumn2],
            [27, 24, 15, 10, PAL.autumn1, PAL.autumn2, PAL.autumn3],
            [20, 20, 10, 7, PAL.autumn2, PAL.autumn3, PAL.autumn4],
            [34, 21, 10, 7, PAL.autumn2, PAL.autumn3, PAL.autumn4],
            [26, 13, 10, 7, PAL.autumn3, PAL.autumn4, PAL.autumn5],
          ]
        : [
            [19, 30, 11, 8, PAL.autumn0, PAL.autumn1, PAL.autumn2],
            [36, 33, 11, 8, PAL.autumn0, PAL.autumn1, PAL.autumn2],
            [29, 23, 15, 10, PAL.autumn1, PAL.autumn2, PAL.autumn3],
            [22, 17, 10, 7, PAL.autumn2, PAL.autumn3, PAL.autumn4],
            [34, 16, 9, 6, PAL.autumn3, PAL.autumn4, PAL.autumn5],
          ];
    for (const [cx, cy, rx, ry, d, m, l] of clouds) shadedEllipse(c, cx, cy, rx, ry, d, m, l);
    // Scattered pixel leaf edge stipple (breaks up smooth ovals!)
    for (let y = 6; y < 38; y++) {
      for (let x = 6; x < 50; x++) {
        if (c.get(x, y)[3] > 0 && hash2(x, y, 1200 + v) > 0.9) c.px(x, y, PAL.autumn5);
      }
    }
    c.outline(PAL.inkWarm);
    addSprite(`prop_birch_${v}`, c, 28, 65);
  }

  // Tall Layered Evergreen Pine (50x70)
  {
    const c = new PixelCanvas(50, 70);
    c.rect(22, 48, 6, 16, PAL.earth1);
    c.rect(23, 48, 2, 15, PAL.earth2);
    for (let tier = 0; tier < 5; tier++) {
      const ty = 10 + tier * 9;
      const w = 6 + tier * 4.4;
      for (let dy = 0; dy < 12; dy++) {
        const span = Math.max(1, (dy / 11) * w);
        for (let dx = -Math.ceil(span); dx <= Math.ceil(span); dx++) {
          const jagged = hash2(dx + 30, dy + tier * 7, 133);
          if (dy > 9 && jagged > 0.55) continue;
          const col = dx < 0 && dy < 6 ? PAL.grass3 : dy < 8 ? PAL.grass2 : PAL.grass1;
          c.px(25 + dx, ty + dy, col);
        }
      }
    }
    c.outline(PAL.inkCool);
    addSprite('prop_pine', c, 25, 64);
  }

  // Gnarled Scorched Ash Tree with glowing ember cracks
  {
    const c = new PixelCanvas(48, 64);
    const em = new PixelCanvas(48, 64);
    c.rect(21, 28, 6, 30, PAL.stone0);
    c.rect(22, 28, 2, 28, PAL.stone2);
    c.line(24, 34, 10, 16, PAL.stone1);
    c.line(24, 30, 38, 14, PAL.stone1);
    c.line(16, 22, 13, 10, PAL.stone2);
    c.line(32, 20, 40, 21, PAL.stone2);
    c.px(24, 42, PAL.fire3);
    em.px(24, 42, PAL.fire3);
    c.outline(PAL.ink);
    addSprite('prop_ashtree', c, 24, 58, em);
  }

  // Stone Brazier (unlit & lit 2f)
  for (let st = 0; st < 3; st++) {
    const c = new PixelCanvas(28, 36);
    const em = new PixelCanvas(28, 36);
    c.rect(10, 21, 8, 11, PAL.stone1);
    c.rect(11, 21, 4, 10, PAL.stone3);
    c.rect(8, 17, 12, 5, PAL.stone3);
    c.rect(9, 16, 10, 2, PAL.stone0);
    if (st > 0) {
      const sw = st === 1 ? -1 : 1;
      shadedEllipse(c, 14 + sw, 12, 4.5, 6, PAL.fire1, PAL.fire2, PAL.fire4);
      em.ellipse(14 + sw, 12, 5, 6.5, PAL.fire3);
      em.ellipse(14, 13, 2.5, 3.5, PAL.fire5);
    }
    c.outline(PAL.ink);
    addSprite(st === 0 ? 'prop_brazier_off' : `prop_brazier_on_${st - 1}`, c, 14, 32, em);
  }

  // Ancient Runic Obelisk / Lore Monolith (36x62)
  {
    const c = new PixelCanvas(36, 62);
    const em = new PixelCanvas(36, 62);
    c.rect(11, 14, 14, 42, PAL.stone1);
    c.rect(12, 14, 6, 40, PAL.stone2);
    c.rect(13, 10, 10, 6, PAL.stone3);
    c.rect(15, 7, 6, 4, PAL.stone4);
    for (let y = 18; y < 50; y += 6) {
      c.rect(16, y, 4, 3, PAL.blight3);
      em.rect(16, y, 4, 3, PAL.blight4);
    }
    c.outline(PAL.ink);
    addSprite('prop_obelisk', c, 18, 56, em);
  }

  // Carved Diegetic Lore Stone (standing frontier stele with warm glowing script!)
  {
    const c = new PixelCanvas(28, 36);
    const em = new PixelCanvas(28, 36);
    c.rect(9, 10, 10, 22, PAL.stone2);
    c.rect(10, 8, 8, 4, PAL.stone3);
    c.rect(10, 10, 4, 21, PAL.stone3);
    c.rect(12, 14, 4, 2, PAL.frost3);
    c.rect(11, 19, 6, 2, PAL.frost3);
    c.rect(12, 24, 4, 2, PAL.frost3);
    em.rect(12, 14, 4, 2, PAL.frost3);
    em.rect(11, 19, 6, 2, PAL.frost3);
    c.outline(PAL.ink);
    addSprite('prop_lorestone', c, 14, 32, em);
  }

  // Destructible Supply Crate + Oil Barrel + Aqueduct Valve + Berry Bush + Kettle + Anvil + Signpost
  {
    const crate = new PixelCanvas(24, 26);
    crate.rect(5, 9, 14, 14, PAL.earth2);
    crate.rect(6, 10, 12, 12, PAL.earth3);
    crate.line(6, 10, 17, 21, PAL.earth1);
    crate.line(17, 10, 6, 21, PAL.earth1);
    crate.rect(5, 9, 14, 2, PAL.earth4);
    crate.outline(PAL.inkWarm);
    addSprite('prop_crate', crate, 12, 23);

    const barrel = new PixelCanvas(24, 28);
    shadedEllipse(barrel, 12, 17, 6.5, 8, PAL.earth1, PAL.earth2, PAL.earth3);
    barrel.rect(6, 14, 12, 2, PAL.stone3);
    barrel.rect(6, 20, 12, 2, PAL.stone3);
    barrel.ellipse(12, 10, 5.5, 2.5, PAL.earth4);
    barrel.ellipse(12, 17, 2, 2.5, PAL.fire3);
    barrel.outline(PAL.inkWarm);
    addSprite('prop_oilbarrel', barrel, 12, 24);

    const valve = new PixelCanvas(28, 32);
    valve.rect(11, 16, 6, 12, PAL.stone2);
    valve.ellipse(14, 14, 7, 7, PAL.gold2);
    valve.ellipse(14, 14, 4, 4, PAL.stone0);
    valve.line(8, 14, 20, 14, PAL.gold3);
    valve.line(14, 8, 14, 20, PAL.gold3);
    valve.outline(PAL.ink);
    addSprite('prop_valve', valve, 14, 28);

    const bush = new PixelCanvas(28, 26);
    shadedEllipse(bush, 14, 15, 9, 7, PAL.grass0, PAL.grass2, PAL.grass3);
    for (const [bx, by] of [
      [10, 14],
      [15, 11],
      [18, 15],
      [13, 17],
    ]) {
      bush.rect(bx, by, 2, 2, PAL.crimson2);
      bush.px(bx, by, PAL.crimson3);
    }
    bush.outline(PAL.ink);
    addSprite('prop_berrybush', bush, 14, 22);

    const kettle = new PixelCanvas(28, 28);
    const kEm = new PixelCanvas(28, 28);
    shadedEllipse(kettle, 14, 17, 7, 6, PAL.ink, PAL.stone0, PAL.stone2);
    kettle.ellipse(14, 13, 6, 2.5, PAL.mire4);
    kettle.rect(10, 22, 8, 2, PAL.fire3);
    kEm.ellipse(14, 13, 4, 1.5, PAL.mire4);
    kEm.rect(10, 22, 8, 2, PAL.fire3);
    kettle.outline(PAL.ink);
    addSprite('prop_kettle', kettle, 14, 24, kEm);

    const anvil = new PixelCanvas(28, 26);
    anvil.rect(10, 16, 8, 6, PAL.stone1);
    anvil.rect(6, 12, 16, 5, PAL.stone3);
    anvil.rect(4, 12, 4, 3, PAL.stone4);
    anvil.rect(6, 12, 14, 1, PAL.stone5);
    anvil.outline(PAL.ink);
    addSprite('prop_anvil', anvil, 14, 22);

    const sign = new PixelCanvas(24, 32);
    sign.rect(11, 12, 3, 16, PAL.earth2);
    sign.rect(5, 11, 14, 6, PAL.earth3);
    sign.rect(6, 12, 12, 1, PAL.earth4);
    sign.rect(6, 14, 10, 1, PAL.earth1);
    sign.outline(PAL.inkWarm);
    addSprite('prop_signpost', sign, 12, 28);
  }

  // Farm Crops
  {
    const seed = new PixelCanvas(20, 20);
    seed.rect(9, 13, 2, 4, PAL.grass3);
    seed.px(8, 12, PAL.grass4);
    seed.px(11, 12, PAL.grass4);
    seed.outline(PAL.ink);
    addSprite('crop_seed', seed, 10, 17);

    const crops: Array<[string, RGBA, RGBA]> = [
      ['sunberry', PAL.autumn4, PAL.fire5],
      ['frostmint', PAL.frost3, PAL.frost4],
      ['emberroot', PAL.fire2, PAL.fire4],
      ['ironwheat', PAL.gold2, PAL.cream],
    ];
    for (const [id, c1, c2] of crops) {
      const c = new PixelCanvas(24, 24);
      const em = new PixelCanvas(24, 24);
      shadedEllipse(c, 12, 16, 6, 5, PAL.grass1, PAL.grass2, PAL.grass3);
      c.rect(9, 12, 3, 3, c1);
      c.rect(13, 10, 3, 3, c1);
      c.px(10, 12, c2);
      c.px(14, 10, c2);
      em.px(10, 12, c2);
      em.px(14, 10, c2);
      c.outline(PAL.ink);
      addSprite(`crop_${id}`, c, 12, 20, em);
    }
  }

  // 6 HOMESTEAD DEFENSE STRUCTURES (38x50)
  const mkDef = (name: string, fn: (c: PixelCanvas, em: PixelCanvas) => void) => {
    const c = new PixelCanvas(38, 50);
    const em = new PixelCanvas(38, 50);
    fn(c, em);
    c.outline(PAL.ink);
    addSprite(`def_${name}`, c, 19, 44, em);
  };

  mkDef('watchtower', (c) => {
    c.rect(11, 18, 4, 25, PAL.earth2);
    c.rect(23, 18, 4, 25, PAL.earth2);
    c.line(13, 37, 24, 24, PAL.earth1);
    c.line(24, 37, 13, 24, PAL.earth1);
    c.rect(8, 14, 22, 8, PAL.earth3);
    c.rect(8, 14, 22, 2, PAL.earth4);
    c.rect(8, 10, 4, 4, PAL.earth4);
    c.rect(17, 10, 4, 4, PAL.earth4);
    c.rect(26, 10, 4, 4, PAL.earth4);
    c.rect(14, 6, 10, 3, PAL.stone4);
  });

  mkDef('flametower', (c, em) => {
    c.rect(12, 24, 14, 19, PAL.stone2);
    c.rect(13, 24, 5, 18, PAL.stone3);
    c.rect(10, 20, 18, 5, PAL.stone3);
    shadedEllipse(c, 19, 14, 6.5, 7.5, PAL.fire1, PAL.fire2, PAL.fire4);
    em.ellipse(19, 14, 6, 7, PAL.fire3);
  });

  mkDef('frostward', (c, em) => {
    c.rect(13, 22, 12, 21, PAL.stone2);
    c.rect(14, 22, 4, 20, PAL.stone3);
    shadedEllipse(c, 19, 14, 6.5, 9.5, PAL.frost1, PAL.frost2, PAL.frost4);
    em.ellipse(19, 14, 5, 8, PAL.frost3);
  });

  mkDef('barricade', (c) => {
    c.rect(6, 30, 26, 12, PAL.earth2);
    c.rect(8, 32, 22, 3, PAL.earth4);
    for (let x = 7; x <= 29; x += 5) {
      c.line(x, 32, x + 2, 20, PAL.stone4);
      c.px(x + 2, 19, PAL.stone5);
    }
  });

  mkDef('healshrine', (c, em) => {
    c.rect(13, 26, 12, 17, PAL.stone3);
    shadedEllipse(c, 19, 18, 7.5, 7.5, PAL.grass1, PAL.grass3, PAL.grass4);
    c.rect(18, 14, 2, 8, PAL.cream);
    c.rect(15, 17, 8, 2, PAL.cream);
    em.ellipse(19, 18, 5.5, 5.5, PAL.grass4);
  });

  mkDef('oiltrap', (c) => {
    c.ellipse(19, 39, 12, 5, PAL.stone0);
    c.rect(11, 25, 16, 14, PAL.earth1);
    c.rect(10, 28, 18, 2, PAL.stone3);
    c.rect(10, 35, 18, 2, PAL.stone3);
    c.ellipse(19, 25, 6.5, 3, PAL.fire3);
  });
}

// ============================================================================
// 7. PWA APP ICONS
// ============================================================================
function buildAppIcons(): void {
  const base = new PixelCanvas(32, 32);
  base.rect(0, 0, 32, 32, PAL.ink);
  base.rect(2, 2, 28, 28, PAL.inkWarm);
  base.rect(3, 3, 26, 26, PAL.stone0);
  for (let i = 3; i < 29; i++) {
    base.px(i, 3, PAL.gold2);
    base.px(i, 28, PAL.gold2);
    base.px(3, i, PAL.gold2);
    base.px(28, i, PAL.gold2);
  }
  base.rect(11, 8, 10, 2, PAL.gold3);
  base.rect(13, 6, 6, 2, PAL.gold2);
  base.rect(10, 10, 12, 13, PAL.fire1);
  base.rect(11, 11, 10, 11, PAL.fire2);
  base.ellipse(16, 17, 4, 5, PAL.fire3);
  base.ellipse(16, 18, 2.5, 3.5, PAL.fire5);
  base.rect(9, 23, 14, 3, PAL.gold2);
  base.rect(10, 10, 2, 13, PAL.gold1);
  base.rect(20, 10, 2, 13, PAL.gold1);

  writeFileSync(join(process.cwd(), 'public/icon-192.png'), encodePNG(base.scaleNearest(6)));
  writeFileSync(join(process.cwd(), 'public/icon-512.png'), encodePNG(base.scaleNearest(16)));
}

// ============================================================================
// SHELF PACKER -> public/assets/atlas.png + atlas-emissive.png + atlas.json
// ============================================================================
function packAtlas(): void {
  const PAD = 2;
  const MAX_W = 1024;
  const sorted = [...sprites].sort((a, b) => b.diffuse.h - a.diffuse.h || b.diffuse.w - a.diffuse.w);

  let x = PAD;
  let y = PAD;
  let rowH = 0;
  const placements: Array<{ s: RawSprite; x: number; y: number }> = [];

  for (const s of sorted) {
    if (x + s.diffuse.w + PAD > MAX_W) {
      x = PAD;
      y += rowH + PAD;
      rowH = 0;
    }
    placements.push({ s, x, y });
    x += s.diffuse.w + PAD;
    if (s.diffuse.h > rowH) rowH = s.diffuse.h;
  }

  const totalH = Math.max(64, y + rowH + PAD);
  const atlas = new PixelCanvas(MAX_W, totalH);
  const emissive = new PixelCanvas(MAX_W, totalH);
  const meta: Record<string, SpriteEntry> = {};

  for (const p of placements) {
    atlas.blit(p.s.diffuse, p.x, p.y);
    if (p.s.emissive) emissive.blit(p.s.emissive, p.x, p.y);
    meta[p.s.name] = {
      x: p.x,
      y: p.y,
      w: p.s.diffuse.w,
      h: p.s.diffuse.h,
      ax: p.s.ax,
      ay: p.s.ay,
    };
  }

  const outDir = join(process.cwd(), 'public/assets');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'atlas.png'), encodePNG(atlas));
  writeFileSync(join(outDir, 'atlas-emissive.png'), encodePNG(emissive));
  writeFileSync(join(outDir, 'atlas.json'), JSON.stringify({ width: MAX_W, height: totalH, sprites: meta }));
  console.log(
    `[build-assets] Packed ${placements.length} sculpted sprites into ${MAX_W}x${totalH} atlas (diffuse + emissive)`
  );
}

buildTiles();
buildHeroes();
buildEnemies();
buildPets();
buildNPCs();
buildProps();
buildAppIcons();
packAtlas();
