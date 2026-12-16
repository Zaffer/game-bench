import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePNG, hash2, PAL, PixelCanvas, type RGBA } from './pixel-lib';

interface SpriteEntry {
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number; // anchor X (footprint center)
  ay: number; // anchor Y (footprint base)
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

// ============================================================================
// 1. ISOMETRIC TILES (32x24: 32x16 top diamond + 8px vertical skirt/cliff)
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
  // Subtle crisp top-edge bevel highlight along NW/NE edges
  for (let i = 0; i < 16; i++) {
    const xL = 15 - i;
    const xR = 16 + i;
    const y = Math.floor(i / 2);
    c.px(xL, y, [255, 248, 220, 26]);
    c.px(xR, y, [255, 248, 220, 14]);
  }
  let em: PixelCanvas | undefined;
  if (emissiveFn) {
    em = new PixelCanvas(32, 24);
    em.isoDiamond(0, 0, 32, 16, (x, y) => emissiveFn(x, y));
  }
  addSprite(name, c, 16, 8, em);
}

function buildTiles(): void {
  // Meadow Grass (4 variants with lush tufts & wildflowers)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_grass_${v}`,
      (x, y) => {
        const n = hash2(x, y, 100 + v * 31);
        const tuft = hash2(x >> 1, y >> 1, 200 + v * 17);
        if (v === 2 && n > 0.965) return PAL.autumn4; // tiny buttercup
        if (v === 3 && n > 0.97) return PAL.cream; // tiny daisy
        if (n > 0.82 || tuft > 0.78) return PAL.grass3;
        if (n < 0.16) return PAL.grass1;
        return PAL.grass2;
      },
      (x, d) => (d < 2 ? PAL.grass0 : hash2(x, d, 11) > 0.5 ? PAL.earth2 : PAL.earth1),
      (x, d) => (d < 2 ? PAL.inkWarm : hash2(x, d, 12) > 0.5 ? PAL.earth1 : PAL.earth0)
    );
  }

  // Autumn Leaf-Litter Grass (3 variants)
  for (let v = 0; v < 3; v++) {
    makeTile(
      `tile_autumn_${v}`,
      (x, y) => {
        const n = hash2(x, y, 300 + v * 19);
        if (n > 0.88) return PAL.autumn3;
        if (n > 0.74) return PAL.autumn2;
        if (n > 0.58) return PAL.autumn1;
        if (n < 0.18) return PAL.grass1;
        return PAL.grass2;
      },
      (x, d) => (d < 2 ? PAL.autumn0 : PAL.earth1),
      (x, d) => (d < 2 ? PAL.inkWarm : PAL.earth0)
    );
  }

  // Dirt Road (2 variants)
  for (let v = 0; v < 2; v++) {
    makeTile(
      `tile_road_${v}`,
      (x, y) => {
        const n = hash2(x, y, 400 + v * 23);
        if (n > 0.86) return PAL.earth4;
        if (n < 0.15) return PAL.earth2;
        return PAL.earth3;
      },
      () => PAL.earth2,
      () => PAL.earth1
    );
  }

  // Cobblestone Plaza (Oakhaven & Bastion)
  makeTile(
    'tile_cobble_0',
    (x, y) => {
      const gx = (x + ((y >> 2) & 1) * 4) % 7;
      const gy = y % 4;
      if (gx === 0 || gy === 0) return PAL.stone0;
      const n = hash2(x >> 2, y >> 2, 501);
      if (n > 0.72) return PAL.stone3;
      if (n < 0.25) return PAL.stone1;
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

  // Clean Water (3 animated frames)
  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_water_${f}`,
      (x, y) => {
        const wave = Math.sin((x + f * 5) * 0.45 + y * 0.7);
        if (wave > 0.85) return PAL.water4;
        if (wave > 0.45) return PAL.water3;
        if (wave < -0.5) return PAL.water1;
        return PAL.water2;
      },
      () => PAL.water1,
      () => PAL.water0
    );
  }

  // Corrupted Blackwater Mire (3 animated bubble frames)
  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_mire_${f}`,
      (x, y) => {
        const n = hash2(x, y, 700 + f * 7);
        const wave = Math.sin((x - f * 4) * 0.35 + y * 0.6);
        if (n > 0.96) return PAL.mire4;
        if (wave > 0.65) return PAL.mire3;
        if (wave < -0.3) return PAL.mire0;
        return PAL.mire1;
      },
      () => PAL.mire1,
      () => PAL.mire0,
      (x, y) => (hash2(x, y, 700 + f * 7) > 0.96 ? PAL.mire4 : PAL.clear)
    );
  }

  // Marsh Mud
  makeTile(
    'tile_mud_0',
    (x, y) => {
      const n = hash2(x, y, 750);
      if (n > 0.82) return PAL.mire2;
      if (n < 0.25) return PAL.earth0;
      return PAL.earth1;
    },
    () => PAL.earth1,
    () => PAL.earth0
  );

  // Highland Crag Slate
  makeTile(
    'tile_crag_0',
    (x, y) => {
      const n = hash2(x, y, 800);
      if (n > 0.82) return PAL.stone3;
      if (n < 0.22) return PAL.stone0;
      return PAL.stone1;
    },
    (x, d) => (hash2(x, d, 801) > 0.5 ? PAL.stone1 : PAL.stone0),
    () => PAL.inkCool
  );

  // Ancient Barrow Flagstone (with moss cracks)
  makeTile(
    'tile_barrow_0',
    (x, y) => {
      const n = hash2(x, y, 850);
      if (x === 16 || y === 8) return n > 0.4 ? PAL.frost0 : PAL.grass1;
      if (n > 0.85) return PAL.stone4;
      if (n < 0.2) return PAL.stone1;
      return PAL.stone2;
    },
    () => PAL.stone1,
    () => PAL.stone0
  );

  // Scorched Basalt & Glowing Magma Kiln Floor (3 animated frames)
  makeTile(
    'tile_basalt_0',
    (x, y) => {
      const n = hash2(x, y, 900);
      if (n > 0.86) return PAL.stone1;
      if (n < 0.25) return PAL.ink;
      return PAL.stone0;
    },
    () => PAL.inkWarm,
    () => PAL.ink
  );

  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_magma_${f}`,
      (x, y) => {
        const vein = Math.abs(Math.sin(x * 0.28 + y * 0.55 + f * 0.7));
        if (vein < 0.14) return PAL.fire4;
        if (vein < 0.26) return PAL.fire2;
        if (vein < 0.36) return PAL.fire0;
        return PAL.stone0;
      },
      () => PAL.fire0,
      () => PAL.ink,
      (x, y) => {
        const vein = Math.abs(Math.sin(x * 0.28 + y * 0.55 + f * 0.7));
        if (vein < 0.14) return PAL.fire4;
        if (vein < 0.26) return PAL.fire2;
        return PAL.clear;
      }
    );
  }

  // Wooden Bridge Plank
  makeTile(
    'tile_bridge_0',
    (x, y) => ((x + y) % 5 === 0 ? PAL.earth1 : (x + y) % 5 === 1 ? PAL.earth4 : PAL.earth3),
    () => PAL.earth2,
    () => PAL.earth1
  );

  // Tall Stone Wall Block (32x36)
  const wall = new PixelCanvas(32, 36);
  wall.isoDiamond(0, 0, 32, 16, (x, y) => (hash2(x, y, 950) > 0.7 ? PAL.stone4 : PAL.stone3));
  wall.isoSkirt(
    0,
    0,
    32,
    16,
    20,
    (x, d) => (d % 5 === 0 || (x + (d > 9 ? 4 : 0)) % 8 === 0 ? PAL.stone0 : PAL.stone2),
    (x, d) => (d % 5 === 0 || (x + (d > 9 ? 4 : 0)) % 8 === 0 ? PAL.ink : PAL.stone1)
  );
  addSprite('tile_wall', wall, 16, 20);

  // Timber Palisade Wall (32x36)
  const pali = new PixelCanvas(32, 36);
  for (let i = 0; i < 8; i++) {
    const px = 2 + i * 3.5;
    const py = 12 - Math.abs(i - 3.5) * 1.5;
    pali.rect(px, py, 3, 20, i % 2 === 0 ? PAL.earth3 : PAL.earth2);
    pali.px(px + 1, py - 1, PAL.earth4);
    pali.rect(px + 2, py, 1, 20, PAL.earth1);
  }
  pali.rect(2, 19, 28, 3, PAL.earth4);
  pali.outline(PAL.inkWarm);
  addSprite('tile_palisade', pali, 16, 28);
}

// ============================================================================
// 2. HEROES (4 Co-op Warden Cloak Palettes × Idle / Run / Attack / Dash / Guard)
// ============================================================================
interface HeroColors {
  cloak0: RGBA;
  cloak1: RGBA;
  cloak2: RGBA;
  trim: RGBA;
}

const HERO_PALETTES: HeroColors[] = [
  { cloak0: PAL.crimson0, cloak1: PAL.crimson1, cloak2: PAL.crimson2, trim: PAL.gold2 },
  { cloak0: PAL.cobalt0, cloak1: PAL.cobalt1, cloak2: PAL.cobalt2, trim: PAL.frost3 },
  { cloak0: PAL.grass0, cloak1: PAL.grass2, cloak2: PAL.grass3, trim: PAL.autumn4 },
  { cloak0: PAL.gold0, cloak1: PAL.gold1, cloak2: PAL.gold2, trim: PAL.cream },
];

function drawHeroFrame(
  pal: HeroColors,
  pose: 'idle0' | 'idle1' | 'run0' | 'run1' | 'run2' | 'run3' | 'atk0' | 'atk1' | 'dash' | 'guard',
  facingUp: boolean
): { diffuse: PixelCanvas; emissive: PixelCanvas } {
  const c = new PixelCanvas(32, 40);
  const em = new PixelCanvas(32, 40);
  const bob = pose === 'idle1' || pose === 'run1' || pose === 'run3' ? 1 : 0;
  const lean = pose === 'dash' ? 3 : pose === 'atk1' ? 2 : pose === 'atk0' ? -2 : 0;
  const cx = 16 + lean;
  const baseY = 35;

  // Ground shadow
  c.ellipse(16, 36, 7, 3, PAL.shadow);

  // Legs / boots
  const stride = pose === 'run0' ? 3 : pose === 'run2' ? -3 : pose === 'dash' ? 4 : 0;
  c.rect(cx - 4 + stride, baseY - 7, 3, 7, PAL.earth1);
  c.rect(cx - 4 + stride, baseY - 2, 3, 2, PAL.earth0);
  c.rect(cx + 1 - stride, baseY - 7, 3, 7, PAL.earth2);
  c.rect(cx + 1 - stride, baseY - 2, 3, 2, PAL.earth0);

  // Flowing frontier cloak
  const capeSway = pose === 'dash' ? -5 : pose === 'run0' || pose === 'run2' ? -2 : bob;
  for (let y = 0; y < 14; y++) {
    const spread = Math.floor(y * 0.25);
    const sx = cx - 5 - spread + Math.floor((capeSway * y) / 14);
    const sw = 10 + spread * 2;
    c.rect(sx, baseY - 20 + y + bob, sw, 1, y < 4 ? pal.cloak2 : y < 10 ? pal.cloak1 : pal.cloak0);
  }
  // Cloak trim
  c.rect(cx - 5 + Math.floor(capeSway * 0.8), baseY - 7 + bob, 10, 1, pal.trim);

  // Tunic / Breastplate
  c.rect(cx - 4, baseY - 19 + bob, 8, 10, PAL.stone1);
  c.rect(cx - 3, baseY - 18 + bob, 6, 4, PAL.stone3);
  c.rect(cx - 4, baseY - 11 + bob, 8, 2, PAL.earth3); // leather belt
  c.px(cx, baseY - 11 + bob, pal.trim); // buckle

  // Belt Hearth-Lantern (emissive!)
  c.rect(cx - 6, baseY - 12 + bob, 3, 4, PAL.gold1);
  c.px(cx - 5, baseY - 10 + bob, PAL.fire4);
  em.rect(cx - 5, baseY - 11 + bob, 2, 2, PAL.fire3);

  // Shoulder pauldrons
  c.rect(cx - 6, baseY - 20 + bob, 4, 4, pal.cloak2);
  c.rect(cx + 2, baseY - 20 + bob, 4, 4, pal.cloak2);
  c.px(cx - 5, baseY - 20 + bob, PAL.stone4);
  c.px(cx + 4, baseY - 20 + bob, PAL.stone4);

  // Head & Ranger Hood
  c.ellipse(cx, baseY - 24 + bob, 4.5, 4.5, pal.cloak1);
  c.rect(cx - 4, baseY - 28 + bob, 8, 3, pal.cloak2);
  if (!facingUp) {
    // Face inside hood
    c.rect(cx - 3, baseY - 25 + bob, 6, 4, PAL.skin2);
    c.rect(cx - 3, baseY - 25 + bob, 6, 1, PAL.skin1);
    c.px(cx - 1, baseY - 23 + bob, PAL.ink); // eye
    c.px(cx + 2, baseY - 23 + bob, PAL.ink); // eye
  } else {
    // Back of hood + scarf knot
    c.rect(cx - 3, baseY - 25 + bob, 6, 5, pal.cloak0);
    c.rect(cx - 2, baseY - 21 + bob, 4, 2, pal.trim);
  }

  // Weapon / Guard posture
  if (pose === 'guard') {
    // Raised buckler + steel glint
    c.rect(cx + 3, baseY - 21 + bob, 4, 10, PAL.stone4);
    c.rect(cx + 4, baseY - 20 + bob, 2, 8, PAL.frost3);
    em.rect(cx + 4, baseY - 19 + bob, 2, 6, PAL.frost2);
  } else if (pose === 'atk1') {
    // Wide forward steel slash + ember streak
    c.line(cx + 4, baseY - 16, cx + 14, baseY - 22, PAL.stone5);
    c.line(cx + 4, baseY - 15, cx + 14, baseY - 21, PAL.fire4);
    em.line(cx + 5, baseY - 16, cx + 14, baseY - 22, PAL.fire3);
  } else if (pose === 'atk0') {
    // Windup sword behind shoulder
    c.line(cx - 5, baseY - 18, cx - 12, baseY - 28, PAL.stone4);
  } else {
    // Held sword resting by side
    c.line(cx + 5, baseY - 14 + bob, cx + 10, baseY - 21 + bob, PAL.stone4);
    c.px(cx + 5, baseY - 14 + bob, PAL.gold2);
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
      addSprite(`hero${idx}_se_${pose}`, dn.diffuse, 16, 35, dn.emissive);
      addSprite(`hero${idx}_sw_${pose}`, dn.diffuse.flipX(), 16, 35, dn.emissive.flipX());
      const up = drawHeroFrame(pal, pose, true);
      addSprite(`hero${idx}_ne_${pose}`, up.diffuse, 16, 35, up.emissive);
      addSprite(`hero${idx}_nw_${pose}`, up.diffuse.flipX(), 16, 35, up.emissive.flipX());
    }
  });
}

// ============================================================================
// 3. ENEMIES (10 Distinct Archetypes) + 4 MULTI-PHASE BOSSES
// ============================================================================
function buildEnemies(): void {
  const mkPair = (name: string, drawFn: (f: number, c: PixelCanvas, em: PixelCanvas) => void, w = 32, h = 40, ay = 35) => {
    for (let f = 0; f < 2; f++) {
      const c = new PixelCanvas(w, h);
      const em = new PixelCanvas(w, h);
      drawFn(f, c, em);
      c.outline(PAL.ink);
      addSprite(`${name}_r_${f}`, c, Math.floor(w / 2), ay, em);
      addSprite(`${name}_l_${f}`, c.flipX(), Math.floor(w / 2), ay, em.flipX());
    }
  };

  // 1. Ash-Hound (lean pack hunter with glowing ember eyes)
  mkPair('enemy_hound', (f, c, em) => {
    const hop = f === 1 ? -2 : 0;
    c.ellipse(16, 35, 9, 3, PAL.shadow);
    c.ellipse(15, 25 + hop, 8, 4.5, PAL.stone1);
    c.ellipse(16, 23 + hop, 6, 2.5, PAL.stone2);
    // Legs
    c.rect(9 + f * 2, 28 + hop, 2, 7, PAL.stone0);
    c.rect(19 - f * 2, 28 + hop, 2, 7, PAL.stone0);
    // Head + ears + jaw
    c.ellipse(23, 21 + hop, 4, 3.5, PAL.stone1);
    c.rect(21, 16 + hop, 2, 3, PAL.stone0);
    c.rect(25, 21 + hop, 3, 2, PAL.stone0);
    c.px(24, 20 + hop, PAL.fire3);
    em.px(24, 20 + hop, PAL.fire4);
    // Ember tail
    c.line(7, 24 + hop, 4, 19 + hop, PAL.fire2);
    em.px(4, 19 + hop, PAL.fire3);
  });

  // 2. Mire-Stalker (amphibious spiny bog lurker)
  mkPair('enemy_mire', (f, c, em) => {
    const bob = f;
    c.ellipse(16, 35, 8, 3, PAL.shadow);
    c.ellipse(16, 24 + bob, 7, 7, PAL.mire1);
    c.ellipse(16, 22 + bob, 5, 4, PAL.mire2);
    // Glowing toxic dorsal sacs
    c.ellipse(12, 18 + bob, 2.5, 2.5, PAL.mire4);
    c.ellipse(19, 19 + bob, 2.5, 2.5, PAL.mire4);
    em.px(12, 18 + bob, PAL.mire4);
    em.px(19, 19 + bob, PAL.mire4);
    // Claws + eyes
    c.rect(9, 28, 3, 6, PAL.mire0);
    c.rect(20, 28, 3, 6, PAL.mire0);
    c.px(19, 23 + bob, PAL.fire4);
    c.px(22, 23 + bob, PAL.fire4);
    em.px(19, 23 + bob, PAL.fire4);
  });

  // 3. Covenant Vanguard (tower shield + horned helm + halberd)
  mkPair('enemy_vanguard', (f, c, em) => {
    const bob = f;
    c.ellipse(16, 35, 8, 3, PAL.shadow);
    c.rect(12, 27, 3, 8, PAL.stone0);
    c.rect(17, 27, 3, 8, PAL.stone0);
    c.rect(10, 14 + bob, 11, 14, PAL.stone1);
    c.rect(11, 15 + bob, 9, 5, PAL.stone3);
    // Horned iron helm
    c.rect(12, 7 + bob, 7, 7, PAL.stone2);
    c.rect(13, 10 + bob, 5, 1, PAL.fire3);
    em.rect(13, 10 + bob, 5, 1, PAL.fire3);
    c.line(12, 8 + bob, 9, 4 + bob, PAL.stone4);
    c.line(18, 8 + bob, 21, 4 + bob, PAL.stone4);
    // Tower shield
    c.rect(18, 14 + bob, 7, 15, PAL.stone3);
    c.rect(19, 15 + bob, 5, 13, PAL.crimson1);
    c.rect(21, 17 + bob, 1, 9, PAL.gold2);
    // Halberd
    c.line(9, 32, 6, 4 + bob, PAL.earth3);
    c.rect(4, 4 + bob, 5, 6, PAL.stone5);
  });

  // 4. Covenant Flanker (agile hooded twin-blade assassin)
  mkPair('enemy_flanker', (f, c, em) => {
    const st = f === 1 ? 2 : -1;
    c.ellipse(16, 35, 7, 3, PAL.shadow);
    c.rect(12 + st, 28, 3, 7, PAL.stone0);
    c.rect(17 - st, 28, 3, 7, PAL.stone0);
    c.rect(11, 16, 10, 12, PAL.crimson0);
    c.rect(12, 16, 8, 5, PAL.crimson1);
    // Cowl + scarf
    c.ellipse(16, 12, 4.5, 4.5, PAL.stone0);
    c.px(18, 12, PAL.fire4);
    em.px(18, 12, PAL.fire4);
    // Twin curved daggers
    c.line(21, 22, 28, 17 - f * 2, PAL.stone5);
    c.line(10, 22, 4, 26 + f, PAL.stone4);
  });

  // 5. Covenant Arbalest (wide-hat crossbow marksman)
  mkPair('enemy_arbalest', (f, c, em) => {
    const bob = f;
    c.ellipse(16, 35, 7, 3, PAL.shadow);
    c.rect(12, 28, 3, 7, PAL.earth1);
    c.rect(17, 28, 3, 7, PAL.earth1);
    c.rect(11, 16 + bob, 9, 12, PAL.earth2);
    c.rect(12, 17 + bob, 7, 4, PAL.crimson1);
    // Wide-brim hat
    c.rect(9, 10 + bob, 14, 2, PAL.earth1);
    c.rect(12, 6 + bob, 8, 4, PAL.earth2);
    c.rect(13, 12 + bob, 6, 4, PAL.skin1);
    // Crossbow + glowing bolt
    c.rect(19, 19 + bob, 9, 2, PAL.earth4);
    c.rect(24, 16 + bob, 2, 8, PAL.stone3);
    c.px(28, 19 + bob, PAL.fire4);
    em.px(28, 19 + bob, PAL.fire4);
  });

  // 6. Cinder-Acolyte (floating hexer/healer with violet lantern)
  mkPair('enemy_acolyte', (f, c, em) => {
    const floatY = f === 1 ? -2 : 0;
    c.ellipse(16, 36, 7, 2.5, PAL.shadow);
    // Tattered floating robe
    c.rect(11, 15 + floatY, 10, 16, PAL.blight0);
    c.rect(12, 16 + floatY, 8, 10, PAL.blight1);
    c.rect(14, 17 + floatY, 4, 12, PAL.blight2);
    // Hood + glowing arcane face
    c.ellipse(16, 11 + floatY, 4.5, 5, PAL.blight1);
    c.rect(14, 10 + floatY, 4, 3, PAL.ink);
    c.px(15, 11 + floatY, PAL.blight4);
    c.px(17, 11 + floatY, PAL.blight4);
    em.px(15, 11 + floatY, PAL.blight4);
    em.px(17, 11 + floatY, PAL.blight4);
    // Staff + glowing orb
    c.line(23, 30 + floatY, 24, 8 + floatY, PAL.earth3);
    c.ellipse(24, 7 + floatY, 3, 3, PAL.blight3);
    em.ellipse(24, 7 + floatY, 2.5, 2.5, PAL.blight4);
  });

  // 7. Thorn-Brute (hulking 44x52 moss-and-iron juggernaut)
  mkPair(
    'enemy_brute',
    (f, c, em) => {
      const bob = f;
      c.ellipse(22, 46, 12, 4.5, PAL.shadow);
      c.rect(13, 34, 6, 12, PAL.earth1);
      c.rect(25, 34, 6, 12, PAL.earth1);
      c.ellipse(22, 24 + bob, 12, 12, PAL.earth2);
      c.ellipse(22, 20 + bob, 10, 7, PAL.grass2); // mossy back
      c.ellipse(23, 14 + bob, 6, 5, PAL.stone2); // iron mask
      c.px(21, 14 + bob, PAL.fire3);
      c.px(25, 14 + bob, PAL.fire3);
      em.px(21, 14 + bob, PAL.fire4);
      em.px(25, 14 + bob, PAL.fire4);
      // Giant spiked club
      c.rect(31, 14 + bob, 6, 26, PAL.earth3);
      c.rect(30, 14 + bob, 8, 8, PAL.stone3);
    },
    44,
    52,
    46
  );

  // 8. Spectral Warden (ancient Barrow frost-knight)
  mkPair('enemy_spectral', (f, c, em) => {
    const fl = f === 1 ? -2 : 0;
    c.ellipse(16, 36, 7, 2.5, PAL.shadowLight);
    c.rect(11, 15 + fl, 10, 16, PAL.frost0);
    c.rect(12, 16 + fl, 8, 12, PAL.frost1);
    c.rect(13, 17 + fl, 6, 6, PAL.frost2);
    c.rect(12, 8 + fl, 8, 7, PAL.frost2);
    c.px(14, 11 + fl, PAL.frost4);
    c.px(18, 11 + fl, PAL.frost4);
    em.px(14, 11 + fl, PAL.frost4);
    em.px(18, 11 + fl, PAL.frost4);
    // Runic greatsword
    c.line(23, 28 + fl, 28, 7 + fl, PAL.frost3);
    em.line(24, 24 + fl, 28, 8 + fl, PAL.frost3);
  });

  // 9. Wild Forest Stag (ambient ecological wildlife!)
  mkPair('wildlife_stag', (f, c) => {
    const step = f;
    c.ellipse(16, 35, 8, 3, PAL.shadow);
    c.ellipse(15, 24, 7, 4, PAL.earth3);
    c.ellipse(16, 23, 5, 2.5, PAL.earth4);
    c.rect(10 + step, 27, 2, 8, PAL.earth2);
    c.rect(19 - step, 27, 2, 8, PAL.earth2);
    c.rect(20, 16, 3, 8, PAL.earth3);
    c.ellipse(23, 15, 3, 2.5, PAL.earth4);
    // Antlers
    c.line(22, 12, 19, 7, PAL.earth5);
    c.line(23, 12, 26, 7, PAL.earth5);
    c.px(24, 15, PAL.ink);
  });

  // 10. Boss 1: Mire-Matriarch (64x68)
  mkPair(
    'boss_matriarch',
    (f, c, em) => {
      const bob = f * 2;
      c.ellipse(32, 60, 22, 8, PAL.shadow);
      c.ellipse(32, 38 + bob, 20, 16, PAL.mire0);
      c.ellipse(32, 34 + bob, 17, 13, PAL.mire1);
      c.ellipse(30, 30 + bob, 13, 8, PAL.mire2);
      // Glowing venomous pods
      for (const [px, py] of [
        [20, 26],
        [29, 21],
        [40, 25],
        [35, 34],
      ]) {
        c.ellipse(px, py + bob, 4, 4, PAL.mire3);
        c.ellipse(px, py - 1 + bob, 2, 2, PAL.mire4);
        em.ellipse(px, py + bob, 3, 3, PAL.mire4);
      }
      // Horned maw & 4 glowing eyes
      c.ellipse(44, 38 + bob, 10, 8, PAL.mire1);
      c.line(42, 30 + bob, 48, 20 + bob, PAL.stone4);
      c.line(38, 28 + bob, 42, 18 + bob, PAL.stone4);
      for (const ex of [44, 48, 51]) {
        c.px(ex, 35 + bob, PAL.fire4);
        em.px(ex, 35 + bob, PAL.fire4);
      }
      // Heavy bog limbs
      c.rect(14, 48, 7, 12, PAL.mire0);
      c.rect(40, 48, 8, 12, PAL.mire0);
    },
    64,
    68,
    60
  );

  // 11. Boss 2: Captain Vaelen (64x68)
  mkPair(
    'boss_vaelen',
    (f, c, em) => {
      const bob = f;
      c.ellipse(32, 60, 16, 6, PAL.shadow);
      // Flowing crimson commander cape
      c.rect(16, 22 + bob, 30, 32, PAL.crimson0);
      c.rect(19, 24 + bob, 24, 24, PAL.crimson1);
      // Gilded dark plate armor
      c.rect(21, 22 + bob, 20, 22, PAL.stone1);
      c.rect(23, 24 + bob, 16, 8, PAL.stone3);
      c.rect(21, 22 + bob, 20, 3, PAL.gold2);
      c.rect(23, 44, 6, 15, PAL.stone0);
      c.rect(33, 44, 6, 15, PAL.stone0);
      // Crested helm
      c.rect(26, 11 + bob, 10, 11, PAL.stone2);
      c.rect(28, 6 + bob, 6, 6, PAL.crimson2);
      c.rect(28, 16 + bob, 6, 2, PAL.fire3);
      em.rect(28, 16 + bob, 6, 2, PAL.fire4);
      // Flaming Greatsword
      c.line(44, 42 + bob, 58, 10 + bob, PAL.stone5);
      c.line(45, 42 + bob, 59, 10 + bob, PAL.fire3);
      em.line(45, 40 + bob, 59, 10 + bob, PAL.fire3);
    },
    64,
    68,
    60
  );

  // 12. Boss 3: Barrow Revenant (64x68)
  mkPair(
    'boss_revenant',
    (f, c, em) => {
      const fl = f === 1 ? -3 : 0;
      c.ellipse(32, 60, 16, 5, PAL.shadowLight);
      c.rect(20, 22 + fl, 24, 30, PAL.frost0);
      c.rect(23, 24 + fl, 18, 22, PAL.frost1);
      c.rect(26, 26 + fl, 12, 12, PAL.frost2);
      // Crowned spectral skull
      c.ellipse(32, 16 + fl, 7, 7, PAL.frost3);
      c.rect(25, 7 + fl, 3, 6, PAL.gold2);
      c.rect(31, 5 + fl, 3, 8, PAL.gold3);
      c.rect(37, 7 + fl, 3, 6, PAL.gold2);
      c.rect(28, 15 + fl, 3, 2, PAL.frost4);
      c.rect(34, 15 + fl, 3, 2, PAL.frost4);
      em.rect(28, 15 + fl, 3, 2, PAL.frost4);
      em.rect(34, 15 + fl, 3, 2, PAL.frost4);
      // Floating frost-runic shards
      c.rect(10, 20 - fl, 5, 10, PAL.frost3);
      c.rect(49, 24 + fl, 5, 10, PAL.frost3);
      em.rect(11, 21 - fl, 3, 8, PAL.frost4);
      em.rect(50, 25 + fl, 3, 8, PAL.frost4);
    },
    64,
    68,
    60
  );

  // 13. Boss 4: Vesper, the Cinder-Architect (64x72)
  mkPair(
    'boss_vesper',
    (f, c, em) => {
      const fl = f === 1 ? -2 : 0;
      c.ellipse(32, 64, 20, 7, PAL.shadow);
      // Molten furnace wings / vents
      c.line(18, 30 + fl, 4, 14 + fl, PAL.fire2);
      c.line(18, 34 + fl, 6, 24 + fl, PAL.fire3);
      c.line(46, 30 + fl, 60, 14 + fl, PAL.fire2);
      c.line(46, 34 + fl, 58, 24 + fl, PAL.fire3);
      em.line(16, 30 + fl, 5, 15 + fl, PAL.fire3);
      em.line(48, 30 + fl, 59, 15 + fl, PAL.fire3);
      // Obsidian & brass mantle
      c.rect(18, 22 + fl, 28, 36, PAL.inkWarm);
      c.rect(21, 24 + fl, 22, 26, PAL.stone0);
      c.rect(23, 25 + fl, 18, 6, PAL.gold2);
      // Glowing Furnace Heart Core in chest!
      c.ellipse(32, 36 + fl, 5, 6, PAL.fire2);
      c.ellipse(32, 36 + fl, 3, 4, PAL.fire5);
      em.ellipse(32, 36 + fl, 5, 6, PAL.fire3);
      em.ellipse(32, 36 + fl, 2.5, 3, PAL.fire5);
      // Brass Architect Mask + Halo
      c.ellipse(32, 15 + fl, 7, 8, PAL.gold2);
      c.ellipse(32, 14 + fl, 5, 6, PAL.gold3);
      c.px(29, 14 + fl, PAL.blight4);
      c.px(35, 14 + fl, PAL.blight4);
      em.px(29, 14 + fl, PAL.blight4);
      em.px(35, 14 + fl, PAL.blight4);
      // Kiln Scepter
      c.line(50, 54 + fl, 54, 12 + fl, PAL.gold1);
      c.ellipse(54, 10 + fl, 5, 5, PAL.blight3);
      em.ellipse(54, 10 + fl, 4, 4, PAL.fire4);
    },
    64,
    72,
    64
  );
}

// ============================================================================
// 4. ADORABLE HEARTH-KIN COMPANION PETS (4 Species × Base & Apex Evolved!)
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

  // 1. Ember-Fox (fluffy orange-cream fox with glowing flame tail!)
  mkPet('fox', (f, ev, c, em) => {
    const hop = f === 1 ? -2 : 0;
    c.ellipse(14, 24, 7, 2.5, PAL.shadow);
    // Big fluffy flame tail
    c.ellipse(6, 17 + hop, ev ? 5 : 4, ev ? 4 : 3, PAL.fire2);
    c.ellipse(5, 15 + hop, 3, 2, PAL.fire4);
    em.ellipse(5, 15 + hop, 3, 2.5, PAL.fire3);
    // Plump body + cream belly
    c.ellipse(14, 18 + hop, ev ? 6 : 5, 4.5, PAL.autumn2);
    c.ellipse(16, 19 + hop, 3.5, 2.5, PAL.cream);
    // Tiny paws
    c.rect(10 + f, 21 + hop, 2, 3, PAL.earth1);
    c.rect(16 - f, 21 + hop, 2, 3, PAL.earth1);
    // Cute head + oversized fox ears + rosy cheek!
    c.ellipse(19, 13 + hop, 4.5, 4, PAL.autumn3);
    c.ellipse(21, 14 + hop, 2.5, 2, PAL.cream);
    c.rect(16, 7 + hop, 2, 4, PAL.autumn2);
    c.rect(20, 7 + hop, 2, 4, PAL.autumn2);
    c.px(17, 9 + hop, PAL.rose);
    c.px(20, 12 + hop, PAL.ink);
    c.px(22, 13 + hop, PAL.ink);
    c.px(19, 14 + hop, PAL.rose);
    if (ev) {
      // Golden ember crest
      c.px(18, 8 + hop, PAL.fire4);
      em.px(18, 8 + hop, PAL.fire4);
    }
  });

  // 2. Moss-Toad (round chubby sage toad with cute red-spotted mushrooms!)
  mkPet('toad', (f, ev, c, em) => {
    const hop = f === 1 ? -3 : 0;
    c.ellipse(14, 24, 7, 2.5, PAL.shadow);
    c.ellipse(14, 18 + hop, ev ? 7.5 : 6.5, 5.5, PAL.grass3);
    c.ellipse(15, 20 + hop, 5, 3, PAL.cream);
    // Cute mushroom cap on its back!
    c.rect(11, 10 + hop, 2, 4, PAL.cream);
    c.ellipse(12, 10 + hop, ev ? 5 : 4, 3, PAL.crimson2);
    c.px(10, 9 + hop, PAL.cream);
    c.px(14, 10 + hop, PAL.cream);
    if (ev) {
      c.ellipse(12, 9 + hop, 2, 1.5, PAL.frost3);
      em.px(12, 9 + hop, PAL.frost4);
    }
    // Big adorable eyes + rosy blush
    c.ellipse(18, 14 + hop, 2, 2, PAL.cream);
    c.px(19, 14 + hop, PAL.ink);
    c.px(18, 17 + hop, PAL.rose);
  });

  // 3. Lantern-Owl (plump owl carrying a warm glowing brass lantern!)
  mkPet('owl', (f, ev, c, em) => {
    const fl = f === 1 ? -2 : 0;
    c.ellipse(14, 24, 6, 2, PAL.shadowLight);
    c.ellipse(13, 15 + fl, ev ? 6 : 5, 6.5, PAL.earth3);
    c.ellipse(14, 16 + fl, 4, 4.5, PAL.cream);
    // Wings flapping
    c.rect(6, 12 + fl + (f ? -2 : 2), 4, 6, PAL.earth2);
    c.rect(18, 12 + fl + (f ? -2 : 2), 4, 5, PAL.earth2);
    // Ear tufts + big round golden eyes
    c.px(10, 7 + fl, PAL.earth2);
    c.px(16, 7 + fl, PAL.earth2);
    c.ellipse(11, 12 + fl, 2, 2, PAL.autumn4);
    c.ellipse(16, 12 + fl, 2, 2, PAL.autumn4);
    c.px(11, 12 + fl, PAL.ink);
    c.px(16, 12 + fl, PAL.ink);
    c.px(13, 14 + fl, PAL.autumn3);
    // Tiny hanging lantern in claw
    c.rect(20, 18 + fl, 4, 5, PAL.gold2);
    c.rect(21, 19 + fl, 2, 3, PAL.fire4);
    em.rect(21, 19 + fl, 2, 3, ev ? PAL.frost3 : PAL.fire4);
  });

  // 4. Cinder-Hound Pup (floppy-eared sturdy pup with amber collar!)
  mkPet('pup', (f, ev, c, em) => {
    const hop = f === 1 ? -1 : 0;
    c.ellipse(14, 24, 7, 2.5, PAL.shadow);
    c.ellipse(13, 18 + hop, ev ? 6.5 : 5.5, 4.5, PAL.stone2);
    c.ellipse(14, 19 + hop, 4, 2.5, PAL.stone4);
    c.rect(9 + f, 21 + hop, 2, 3, PAL.stone1);
    c.rect(16 - f, 21 + hop, 2, 3, PAL.stone1);
    // Wagging tail
    c.line(7, 17 + hop, 4, 13 + (f ? -2 : 1), PAL.stone3);
    // Warm amber bandana/collar
    c.rect(15, 16 + hop, 4, 2, PAL.crimson2);
    c.px(18, 17 + hop, PAL.fire4);
    em.px(18, 17 + hop, PAL.fire4);
    // Head + floppy ear + big snout
    c.ellipse(19, 13 + hop, 4.5, 4, PAL.stone2);
    c.rect(15, 12 + hop, 3, 5, PAL.stone0); // floppy ear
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
// 5. MEMORABLE NPCS (Bram, Mira, Old Orin, Pip)
// ============================================================================
function buildNPCs(): void {
  const mkNpc = (name: string, fn: (f: number, c: PixelCanvas, em: PixelCanvas) => void) => {
    for (let f = 0; f < 2; f++) {
      const c = new PixelCanvas(32, 40);
      const em = new PixelCanvas(32, 40);
      fn(f, c, em);
      c.outline(PAL.inkWarm);
      addSprite(`npc_${name}_${f}`, c, 16, 35, em);
    }
  };

  // Bram the Blacksmith
  mkNpc('bram', (f, c, em) => {
    const b = f;
    c.ellipse(16, 35, 8, 3, PAL.shadow);
    c.rect(11, 27, 4, 8, PAL.earth1);
    c.rect(17, 27, 4, 8, PAL.earth1);
    c.rect(9, 14 + b, 14, 14, PAL.earth2); // leather apron
    c.rect(11, 15 + b, 10, 5, PAL.skin1);
    c.ellipse(16, 11 + b, 4.5, 4.5, PAL.skin2);
    c.rect(12, 13 + b, 8, 4, PAL.stone2); // grey beard
    c.rect(13, 10 + b, 3, 2, PAL.ink); // eyepatch
    c.px(18, 10 + b, PAL.ink);
    // Glowing hammer
    c.line(23, 24 + b, 27, 15 + b, PAL.earth3);
    c.rect(25, 13 + b, 5, 4, PAL.stone4);
    em.px(27, 14 + b, PAL.fire3);
  });

  // Mira the Cartographer
  mkNpc('mira', (f, c) => {
    const b = f;
    c.ellipse(16, 35, 7, 3, PAL.shadow);
    c.rect(12, 27, 3, 8, PAL.earth1);
    c.rect(17, 27, 3, 8, PAL.earth1);
    c.rect(11, 15 + b, 10, 13, PAL.cobalt1);
    c.rect(12, 16 + b, 8, 4, PAL.earth4); // satchel strap
    c.ellipse(16, 11 + b, 4.5, 4.5, PAL.autumn2); // hood/hair
    c.rect(13, 10 + b, 6, 4, PAL.skin2);
    c.px(14, 11 + b, PAL.ink);
    c.px(17, 11 + b, PAL.ink);
    // Map scroll
    c.rect(21, 19 + b, 5, 6, PAL.cream);
    c.rect(22, 21 + b, 3, 1, PAL.earth2);
  });

  // Old Orin the Hearth-Keeper
  mkNpc('orin', (f, c, em) => {
    const b = f;
    c.ellipse(16, 35, 7, 3, PAL.shadow);
    c.rect(11, 16 + b, 10, 19, PAL.earth2);
    c.rect(13, 17 + b, 6, 16, PAL.autumn1);
    c.ellipse(16, 11 + b, 4.5, 4.5, PAL.skin2);
    c.rect(12, 13 + b, 8, 5, PAL.cream); // long white beard
    c.rect(11, 7 + b, 10, 3, PAL.earth1);
    // Staff + Hearth Lantern
    c.line(23, 34, 24, 11 + b, PAL.earth3);
    c.rect(22, 14 + b, 4, 5, PAL.gold2);
    c.rect(23, 15 + b, 2, 3, PAL.fire4);
    em.rect(23, 15 + b, 2, 3, PAL.fire4);
  });

  // Pip the Lantern-Child (cute!)
  mkNpc('pip', (f, c, em) => {
    const b = f;
    c.ellipse(16, 35, 6, 2.5, PAL.shadow);
    c.rect(13, 29, 2, 6, PAL.earth1);
    c.rect(17, 29, 2, 6, PAL.earth1);
    c.rect(12, 21 + b, 8, 9, PAL.grass2);
    c.rect(11, 20 + b, 10, 3, PAL.crimson2); // oversized scarf!
    c.ellipse(16, 17 + b, 4.5, 4, PAL.skin3);
    c.rect(11, 13 + b, 10, 4, PAL.autumn3); // pointy hood
    c.px(14, 17 + b, PAL.ink);
    c.px(18, 17 + b, PAL.ink);
    c.px(13, 18 + b, PAL.rose);
    c.px(19, 18 + b, PAL.rose);
    c.rect(21, 24 + b, 3, 4, PAL.fire4);
    em.rect(21, 24 + b, 3, 4, PAL.fire4);
  });
}

// ============================================================================
// 6. WORLD PROPS, TREES, BUILDINGS, CROPS & 6 DEFENSE TURRETS
// ============================================================================
function buildProps(): void {
  // Oakhaven Great Hearthfire Shrine (64x64, 3 roaring animated frames)
  for (let f = 0; f < 3; f++) {
    const c = new PixelCanvas(64, 64);
    const em = new PixelCanvas(64, 64);
    c.ellipse(32, 54, 24, 11, PAL.shadow);
    // Stone ring base
    c.ellipse(32, 50, 22, 10, PAL.stone1);
    c.ellipse(32, 48, 20, 8.5, PAL.stone3);
    c.ellipse(32, 48, 14, 6, PAL.stone0);
    // Logs & glowing coals
    c.ellipse(32, 47, 11, 4.5, PAL.fire1);
    c.ellipse(32, 46, 8, 3, PAL.fire3);
    em.ellipse(32, 47, 10, 4, PAL.fire2);
    // Ancient carved stone arch behind hearth
    c.rect(15, 20, 6, 26, PAL.stone2);
    c.rect(43, 20, 6, 26, PAL.stone2);
    c.rect(14, 16, 36, 7, PAL.stone3);
    c.rect(28, 17, 8, 4, PAL.gold2);
    em.rect(30, 18, 4, 2, PAL.fire4);
    // Animated towering hearth flame
    const sway = f === 0 ? -2 : f === 2 ? 2 : 0;
    c.ellipse(32 + sway, 37, 8, 11, PAL.fire2);
    c.ellipse(32 + sway, 35, 5.5, 8, PAL.fire3);
    c.ellipse(32, 39, 3.5, 5, PAL.fire5);
    em.ellipse(32 + sway, 36, 8, 11, PAL.fire3);
    em.ellipse(32, 38, 4, 6, PAL.fire5);
    // Floating sparks
    c.px(26 + f * 3, 22 - f * 2, PAL.fire4);
    c.px(38 - f * 2, 18 + f, PAL.fire4);
    em.px(26 + f * 3, 22 - f * 2, PAL.fire5);
    em.px(38 - f * 2, 18 + f, PAL.fire5);
    c.outline(PAL.inkWarm);
    addSprite(`prop_hearth_${f}`, c, 32, 52, em);
  }

  // Timber Cottage / Workshop (64x64 with glowing warm window)
  const house = new PixelCanvas(64, 64);
  const houseEm = new PixelCanvas(64, 64);
  house.ellipse(32, 56, 26, 10, PAL.shadow);
  // Walls
  house.rect(12, 30, 40, 24, PAL.earth2);
  house.rect(14, 32, 36, 20, PAL.cream);
  // Timber beams
  house.rect(12, 30, 4, 24, PAL.earth1);
  house.rect(30, 30, 4, 24, PAL.earth1);
  house.rect(48, 30, 4, 24, PAL.earth1);
  house.rect(12, 42, 40, 3, PAL.earth1);
  // Warm door + glowing mullioned window
  house.rect(19, 39, 9, 15, PAL.earth2);
  house.rect(20, 40, 7, 13, PAL.earth3);
  house.rect(37, 36, 8, 7, PAL.fire4);
  house.rect(40, 36, 2, 7, PAL.earth1);
  house.rect(37, 39, 8, 1, PAL.earth1);
  houseEm.rect(37, 36, 8, 7, PAL.fire3);
  // Steep shingled pitched roof
  for (let y = 0; y < 22; y++) {
    const span = 6 + y * 1.15;
    house.rect(32 - span, 10 + y, span * 2, 1, y % 3 === 0 ? PAL.crimson0 : PAL.crimson1);
  }
  // Stone chimney
  house.rect(42, 6, 7, 14, PAL.stone2);
  house.rect(41, 5, 9, 3, PAL.stone3);
  house.outline(PAL.inkWarm);
  addSprite('prop_cottage', house, 32, 54, houseEm);

  // Autumn Birch Trees (2 variants, 48x64)
  for (let v = 0; v < 2; v++) {
    const c = new PixelCanvas(48, 64);
    c.ellipse(24, 57, 14, 5.5, PAL.shadow);
    // White-bark birch trunk with dark striations
    c.rect(21, 30, 6, 27, PAL.cream);
    c.rect(25, 30, 2, 27, PAL.stone4);
    for (let y = 34; y < 54; y += 5) c.rect(22, y, 3, 1, PAL.stone1);
    // Layered golden-amber foliage clusters
    const clusters =
      v === 0
        ? [
            [16, 26, 10, 9, PAL.autumn1],
            [31, 27, 10, 9, PAL.autumn1],
            [24, 21, 13, 11, PAL.autumn2],
            [19, 17, 9, 8, PAL.autumn3],
            [29, 18, 9, 8, PAL.autumn3],
            [24, 13, 8, 6, PAL.autumn4],
          ]
        : [
            [17, 28, 11, 8, PAL.autumn0],
            [30, 25, 11, 9, PAL.autumn1],
            [23, 19, 13, 10, PAL.autumn2],
            [26, 14, 9, 7, PAL.autumn3],
            [20, 14, 7, 6, PAL.autumn4],
          ];
    for (const [cx, cy, rx, ry, col] of clusters as Array<[number, number, number, number, RGBA]>) {
      c.ellipse(cx, cy, rx, ry, col);
    }
    // Crisp leaf dither sparkle
    for (let y = 6; y < 34; y++) {
      for (let x = 6; x < 42; x++) {
        if (c.get(x, y)[3] > 0 && hash2(x, y, 1200 + v) > 0.91) c.px(x, y, PAL.autumn5);
      }
    }
    c.outline(PAL.inkWarm);
    addSprite(`prop_birch_${v}`, c, 24, 57);
  }

  // Evergreen Pine Tree (44x64)
  {
    const c = new PixelCanvas(44, 64);
    c.ellipse(22, 57, 13, 5, PAL.shadow);
    c.rect(19, 44, 6, 13, PAL.earth1);
    for (let tier = 0; tier < 4; tier++) {
      const ty = 12 + tier * 10;
      const w = 6 + tier * 4.5;
      for (let dy = 0; dy < 12; dy++) {
        const span = Math.max(1, (dy / 11) * w);
        c.rect(22 - span, ty + dy, span * 2, 1, dy < 4 ? PAL.grass3 : dy < 8 ? PAL.grass2 : PAL.grass1);
      }
    }
    c.outline(PAL.inkCool);
    addSprite('prop_pine', c, 22, 57);
  }

  // Dead Scorched Ash Tree (44x60)
  {
    const c = new PixelCanvas(44, 60);
    c.ellipse(22, 54, 11, 4, PAL.shadow);
    c.rect(20, 26, 5, 28, PAL.stone0);
    c.rect(21, 26, 2, 28, PAL.stone1);
    c.line(22, 30, 10, 14, PAL.stone1);
    c.line(22, 26, 34, 12, PAL.stone1);
    c.line(15, 20, 13, 9, PAL.stone2);
    c.line(29, 18, 36, 18, PAL.stone2);
    c.outline(PAL.ink);
    addSprite('prop_ashtree', c, 22, 54);
  }

  // Stone Brazier (unlit & lit 2f)
  for (let st = 0; st < 3; st++) {
    const c = new PixelCanvas(28, 36);
    const em = new PixelCanvas(28, 36);
    c.ellipse(14, 31, 8, 3.5, PAL.shadow);
    c.rect(10, 21, 8, 10, PAL.stone2);
    c.rect(8, 17, 12, 5, PAL.stone3);
    c.rect(9, 16, 10, 2, PAL.stone0);
    if (st > 0) {
      const sw = st === 1 ? -1 : 1;
      c.ellipse(14 + sw, 12, 4.5, 6, PAL.fire2);
      c.ellipse(14, 13, 3, 4, PAL.fire4);
      em.ellipse(14 + sw, 12, 5, 6.5, PAL.fire3);
      em.ellipse(14, 13, 2.5, 3.5, PAL.fire5);
    }
    c.outline(PAL.ink);
    addSprite(st === 0 ? 'prop_brazier_off' : `prop_brazier_on_${st - 1}`, c, 14, 31, em);
  }

  // Ancient Runic Obelisk / Rift Monolith (36x60)
  {
    const c = new PixelCanvas(36, 60);
    const em = new PixelCanvas(36, 60);
    c.ellipse(18, 54, 12, 5, PAL.shadow);
    c.rect(11, 14, 14, 40, PAL.stone1);
    c.rect(13, 10, 10, 6, PAL.stone2);
    c.rect(15, 7, 6, 4, PAL.stone3);
    // Glowing violet/frost runes carved down face
    for (let y = 18; y < 48; y += 6) {
      c.rect(16, y, 4, 3, PAL.blight3);
      em.rect(16, y, 4, 3, PAL.blight4);
    }
    c.outline(PAL.ink);
    addSprite('prop_obelisk', c, 18, 54, em);
  }

  // Oil Barrel (interactive chemistry prop!)
  {
    const c = new PixelCanvas(24, 28);
    c.ellipse(12, 24, 7, 3, PAL.shadow);
    c.ellipse(12, 17, 6.5, 8, PAL.earth2);
    c.rect(6, 14, 12, 2, PAL.stone2);
    c.rect(6, 20, 12, 2, PAL.stone2);
    c.ellipse(12, 10, 5.5, 2.5, PAL.earth3);
    // Red oil-drop emblem
    c.ellipse(12, 17, 2, 2.5, PAL.fire2);
    c.outline(PAL.inkWarm);
    addSprite('prop_oilbarrel', c, 12, 24);
  }

  // Aqueduct Valve Wheel (interactive Mill puzzle prop!)
  {
    const c = new PixelCanvas(28, 32);
    c.ellipse(14, 27, 8, 3, PAL.shadow);
    c.rect(11, 16, 6, 12, PAL.stone2);
    c.ellipse(14, 14, 7, 7, PAL.gold1);
    c.ellipse(14, 14, 4, 4, PAL.stone0);
    c.line(8, 14, 20, 14, PAL.gold2);
    c.line(14, 8, 14, 20, PAL.gold2);
    c.outline(PAL.ink);
    addSprite('prop_valve', c, 14, 27);
  }

  // Wild Berry Bush & Alchemy Kettle & Anvil & Signpost
  {
    const bush = new PixelCanvas(28, 26);
    bush.ellipse(14, 21, 9, 4, PAL.shadow);
    bush.ellipse(14, 15, 9, 7, PAL.grass1);
    bush.ellipse(14, 13, 7, 5, PAL.grass2);
    for (const [bx, by] of [
      [10, 14],
      [15, 11],
      [18, 15],
      [13, 17],
    ]) {
      bush.rect(bx, by, 2, 2, PAL.crimson2);
    }
    bush.outline(PAL.ink);
    addSprite('prop_berrybush', bush, 14, 21);

    const kettle = new PixelCanvas(28, 28);
    const kEm = new PixelCanvas(28, 28);
    kettle.ellipse(14, 24, 8, 3, PAL.shadow);
    kettle.ellipse(14, 17, 7, 6, PAL.stone0);
    kettle.ellipse(14, 13, 6, 2.5, PAL.mire4);
    kettle.rect(10, 22, 8, 2, PAL.fire3);
    kEm.ellipse(14, 13, 4, 1.5, PAL.mire4);
    kEm.rect(10, 22, 8, 2, PAL.fire3);
    kettle.outline(PAL.ink);
    addSprite('prop_kettle', kettle, 14, 24, kEm);

    const anvil = new PixelCanvas(28, 26);
    anvil.ellipse(14, 22, 8, 3, PAL.shadow);
    anvil.rect(10, 16, 8, 6, PAL.stone1);
    anvil.rect(6, 12, 16, 5, PAL.stone3);
    anvil.rect(4, 12, 4, 3, PAL.stone4);
    anvil.outline(PAL.ink);
    addSprite('prop_anvil', anvil, 14, 22);

    const sign = new PixelCanvas(24, 32);
    sign.ellipse(12, 28, 5, 2, PAL.shadow);
    sign.rect(11, 12, 3, 16, PAL.earth2);
    sign.rect(5, 11, 14, 6, PAL.earth3);
    sign.rect(6, 13, 11, 1, PAL.earth1);
    sign.outline(PAL.inkWarm);
    addSprite('prop_signpost', sign, 12, 28);
  }

  // Farm Crops (Seedling + 4 Mature Crops: Sun-Berry, Frost-Mint, Ember-Root, Iron-Wheat)
  {
    const seed = new PixelCanvas(20, 20);
    seed.rect(9, 13, 2, 4, PAL.grass3);
    seed.px(8, 12, PAL.grass4);
    seed.px(11, 12, PAL.grass4);
    seed.outline(PAL.ink);
    addSprite('crop_seed', seed, 10, 17);

    const crops: Array<[string, RGBA, RGBA]> = [
      ['sunberry', PAL.autumn4, PAL.fire4],
      ['frostmint', PAL.frost3, PAL.frost4],
      ['emberroot', PAL.fire2, PAL.fire4],
      ['ironwheat', PAL.gold2, PAL.cream],
    ];
    for (const [id, c1, c2] of crops) {
      const c = new PixelCanvas(24, 24);
      const em = new PixelCanvas(24, 24);
      c.ellipse(12, 18, 6, 4, PAL.grass2);
      c.ellipse(12, 14, 5, 5, PAL.grass3);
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

  // 6 HOMESTEAD DEFENSE STRUCTURES (36x48)
  const mkDef = (name: string, fn: (c: PixelCanvas, em: PixelCanvas) => void) => {
    const c = new PixelCanvas(36, 48);
    const em = new PixelCanvas(36, 48);
    c.ellipse(18, 43, 13, 5, PAL.shadow);
    fn(c, em);
    c.outline(PAL.ink);
    addSprite(`def_${name}`, c, 18, 43, em);
  };

  // 1. Arrow Watchtower
  mkDef('watchtower', (c) => {
    c.rect(11, 18, 3, 24, PAL.earth2);
    c.rect(22, 18, 3, 24, PAL.earth2);
    c.line(12, 36, 23, 24, PAL.earth1);
    c.line(23, 36, 12, 24, PAL.earth1);
    c.rect(8, 14, 20, 7, PAL.earth3);
    c.rect(8, 11, 4, 4, PAL.earth4);
    c.rect(16, 11, 4, 4, PAL.earth4);
    c.rect(24, 11, 4, 4, PAL.earth4);
    // Mounted ballista bow
    c.rect(14, 7, 8, 3, PAL.stone4);
  });

  // 2. Flame Brazier Turret
  mkDef('flametower', (c, em) => {
    c.rect(12, 24, 12, 18, PAL.stone2);
    c.rect(10, 20, 16, 5, PAL.stone3);
    c.ellipse(18, 14, 6, 7, PAL.fire2);
    c.ellipse(18, 14, 3.5, 4.5, PAL.fire4);
    em.ellipse(18, 14, 6, 7, PAL.fire3);
  });

  // 3. Frost-Ward Pillar
  mkDef('frostward', (c, em) => {
    c.rect(13, 22, 10, 20, PAL.stone2);
    c.ellipse(18, 14, 6, 9, PAL.frost2);
    c.ellipse(18, 13, 3.5, 6, PAL.frost4);
    em.ellipse(18, 14, 5, 8, PAL.frost3);
  });

  // 4. Spike Barricade
  mkDef('barricade', (c) => {
    c.rect(6, 30, 24, 11, PAL.earth2);
    c.rect(8, 32, 20, 3, PAL.earth3);
    for (let x = 7; x <= 27; x += 5) {
      c.line(x, 32, x + 2, 22, PAL.stone4);
      c.px(x + 2, 21, PAL.stone5);
    }
  });

  // 5. Healing Hearth-Shrine
  mkDef('healshrine', (c, em) => {
    c.rect(12, 26, 12, 16, PAL.stone3);
    c.ellipse(18, 18, 7, 7, PAL.grass3);
    c.rect(17, 14, 2, 8, PAL.cream);
    c.rect(14, 17, 8, 2, PAL.cream);
    em.ellipse(18, 18, 5, 5, PAL.grass4);
  });

  // 6. Oil Spill Dispenser
  mkDef('oiltrap', (c) => {
    c.ellipse(18, 38, 11, 5, PAL.stone0);
    c.rect(11, 25, 14, 13, PAL.earth1);
    c.rect(10, 28, 16, 2, PAL.stone3);
    c.rect(10, 34, 16, 2, PAL.stone3);
    c.ellipse(18, 25, 6, 3, PAL.fire2);
  });
}

// ============================================================================
// 7. PWA APP ICONS (192x192 & 512x512 crisp pixel-art Hearth Lantern Crest)
// ============================================================================
function buildAppIcons(): void {
  const base = new PixelCanvas(32, 32);
  // Rich dark twilight rounded shield badge
  base.rect(0, 0, 32, 32, PAL.ink);
  base.rect(2, 2, 28, 28, PAL.inkWarm);
  base.rect(3, 3, 26, 26, PAL.stone0);
  // Gold filigree border
  for (let i = 3; i < 29; i++) {
    base.px(i, 3, PAL.gold2);
    base.px(i, 28, PAL.gold2);
    base.px(3, i, PAL.gold2);
    base.px(28, i, PAL.gold2);
  }
  // Glowing Hearth Lantern emblem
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
  // Sort tallest first for compact packing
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
    `[build-assets] Packed ${placements.length} sprites into ${MAX_W}x${totalH} atlas (diffuse + emissive)`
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
