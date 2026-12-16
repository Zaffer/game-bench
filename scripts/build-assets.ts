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
// 1. PAINTERLY CLUSTERED ISOMETRIC TILES (ZERO TV-STATIC NOISE, 4 COBBLE VARS!)
// ============================================================================
function makeTile(
  name: string,
  topFn: (x: number, y: number, u: number, v: number) => RGBA,
  leftFn: (x: number, y: number, d: number) => RGBA,
  rightFn: (x: number, y: number, d: number) => RGBA,
  emissiveFn?: (x: number, y: number) => RGBA,
  elevated = false
): void {
  const c = new PixelCanvas(32, 24);
  c.isoDiamond(0, 0, 32, 16, topFn);
  if (elevated) {
    c.isoSkirt(0, 0, 32, 16, 8, leftFn, rightFn);
    for (let i = 0; i < 16; i++) {
      c.px(15 - i, Math.floor(i / 2), [255, 246, 215, 18]);
      c.px(16 + i, Math.floor(i / 2), [255, 246, 215, 10]);
    }
  } else {
    // 2px self-colored anti-seam lip prevents 1px gaps without creating dark checkerboard waffle lines!
    c.isoSkirt(
      0,
      0,
      32,
      16,
      2,
      (x, d) => topFn(x, Math.min(15, 8 + Math.floor(x / 2) - d), x / 32, 0.8),
      (x, d) => topFn(x, Math.min(15, 15 - Math.floor((x - 16) / 2) - d), x / 32, 0.8)
    );
  }
  let em: PixelCanvas | undefined;
  if (emissiveFn) {
    em = new PixelCanvas(32, 24);
    em.isoDiamond(0, 0, 32, 16, (x, y) => emissiveFn(x, y));
  }
  addSprite(name, c, 16, 8, em);
}

function buildTiles(): void {
  // Lush Painterly Meadow Grass (rich clustered micro-texture across ALL 4 variants — ZERO flat 1-color slabs!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_grass_${v}`,
      (x, y) => {
        const edge = Math.abs(x - 16) / 16 + Math.abs(y - 8) / 8 > 0.78;
        if (edge) return PAL.grass2;
        const h = hash2((x + v * 7) >> 1, (y + v * 5) >> 1, 210 + v * 31);
        if (v === 0) {
          if (h > 0.82 && (x + y) % 2 === 0) return PAL.grass3;
          if (h < 0.14) return PAL.grass1;
          if ((x === 14 && y === 8) || (x === 15 && y === 7) || (x === 21 && y === 8)) return PAL.grass3;
          return PAL.grass2;
        }
        if (v === 1) {
          if ((x === 11 && y === 7) || (x === 12 && y === 6) || (x === 13 && y === 7) || (x === 19 && y === 9) || (x === 20 && y === 8)) return PAL.grass3;
          if ((x === 12 && y === 8) || (x === 19 && y === 10) || h < 0.18) return PAL.grass1;
          if (h > 0.85) return PAL.grass3;
          return PAL.grass2;
        }
        if (v === 2) {
          if ((x === 15 && y === 8) || (x === 16 && y === 8) || (x === 17 && y === 9) || (x === 14 && y === 9) || h < 0.16) return PAL.grass1;
          if ((x === 15 && y === 7) || (x === 16 && y === 7) || (x === 21 && y === 8)) return PAL.grass4;
          if (h > 0.8) return PAL.grass3;
          return PAL.grass2;
        }
        // v === 3: delicate sunlit wildflower cluster + clover tufts
        if ((x === 14 && y === 7) || (x === 15 && y === 7)) return x === 14 ? PAL.autumn4 : PAL.cream;
        if (x === 20 && y === 8) return PAL.autumn5;
        if ((x === 13 && y === 8) || (x === 15 && y === 8) || (x === 19 && y === 8) || (x === 18 && y === 9)) return PAL.grass4;
        if ((x === 14 && y === 8) || (x === 20 && y === 9) || h < 0.18) return PAL.grass1;
        return PAL.grass2;
      },
      () => PAL.grass2,
      () => PAL.grass1
    );
  }

  // Lush Warm Golden-Ochre Amber Birchwoods Floor (clustered fallen birch leaf carpets & moss flecks across ALL 4 variants!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_autumn_${v}`,
      (x, y) => {
        const edge = Math.abs(x - 16) / 16 + Math.abs(y - 8) / 8 > 0.78;
        if (edge) return PAL.autumn1;
        const h = hash2((x + v * 5) >> 1, (y + v * 3) >> 1, 310 + v * 29);
        if (v === 0) {
          if (h > 0.8) return PAL.autumn2;
          if (h < 0.14) return PAL.earth1;
          if ((x === 14 && y === 8) || (x === 15 && y === 7) || (x === 16 && y === 8)) return PAL.autumn3;
          return PAL.autumn1;
        }
        if (v === 1) {
          if ((x === 11 && y === 7) || (x === 12 && y === 7) || (x === 13 && y === 8) || (x === 19 && y === 8) || (x === 20 && y === 8)) return PAL.autumn2;
          if ((x === 12 && y === 6) || (x === 19 && y === 7) || h > 0.86) return PAL.autumn3;
          if (h < 0.15) return PAL.autumn0;
          return PAL.autumn1;
        }
        if (v === 2) {
          if ((x === 14 && y === 6) || (x === 15 && y === 7) || (x === 16 && y === 7) || (x === 17 && y === 8)) return PAL.autumn3;
          if ((x === 15 && y === 6) || (x === 17 && y === 7)) return PAL.autumn4;
          if ((x === 12 && y === 9) || (x === 13 && y === 9) || (x === 14 && y === 9) || h < 0.16) return PAL.grass1;
          return PAL.autumn1;
        }
        // v === 3: sunlit amber & gold leaf drift
        if ((x === 17 && y === 8) || (x === 18 && y === 8) || (x === 16 && y === 7)) return PAL.autumn4;
        if ((x === 12 && y === 8) || (x === 13 && y === 8) || (x === 14 && y === 8) || h > 0.82) return PAL.autumn2;
        if (x === 18 && y === 7) return PAL.autumn5;
        if (h < 0.14) return PAL.autumn0;
        return PAL.autumn1;
      },
      () => PAL.autumn1,
      () => PAL.autumn0
    );
  }

  // Smooth Frontier Footpath Road (subtle worn tread texture, grit flecks & embedded flat stones across ALL 4 variants!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_road_${v}`,
      (x, y) => {
        const edge = Math.abs(x - 16) / 16 + Math.abs(y - 8) / 8 > 0.78;
        if (edge) return PAL.earth3;
        const h = hash2((x + v * 3) >> 1, (y + v * 5) >> 1, 410 + v * 23);
        if (v === 0) {
          if (h > 0.83) return PAL.earth4;
          if (h < 0.14) return PAL.earth2;
          return PAL.earth3;
        }
        if (v === 1) {
          if ((x === 12 && y === 7) || (x === 13 && y === 7) || (x === 14 && y === 8) || (x === 18 && y === 9) || (x === 19 && y === 9)) return PAL.earth4;
          if (x === 13 && y === 8 || h < 0.16) return PAL.earth2;
          return PAL.earth3;
        }
        if (v === 2) {
          if ((x === 15 && y === 8) || (x === 16 && y === 8) || (x === 16 && y === 7)) return PAL.stone3;
          if ((x === 15 && y === 9) || (x === 17 && y === 8) || h < 0.15) return PAL.earth2;
          if (x === 11 && y === 8) return PAL.stone2;
          return PAL.earth3;
        }
        if ((x === 11 && y === 8) || (x === 12 && y === 9) || (x === 19 && y === 7) || (x === 20 && y === 8) || h < 0.16) return PAL.earth2;
        if ((x === 14 && y === 7) || (x === 15 && y === 7) || h > 0.84) return PAL.earth4;
        return PAL.earth3;
      },
      () => PAL.earth3,
      () => PAL.earth2
    );
  }

  // 4 TRUE 2:1 Isometric Flagstone Variants (softened ~40% mortar contrast so heroes, NPCs & telegraphs POP effortlessly!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_cobble_${v}`,
      (x, y) => {
        const dx = (x - 16) / 16;
        const dy = (y - 8) / 8;
        const iu = (dx + dy) * 0.5 + 0.5;
        const iv = (dy - dx) * 0.5 + 0.5;
        const row = Math.floor(iv * 2.0 + 0.001);
        const uOff = iu * 2.0 + (row % 2 === 1 ? 0.5 : 0) + v * 0.25;
        const col = Math.floor(uOff);
        const fu = uOff - col;
        const fv = iv * 2.0 - row;
        const seam = fu < 0.08 || fv < 0.08;
        const stoneSeed = hash2(col + v * 3, row + v * 5, 540 + v * 19);
        if (seam) {
          // Subtle muted stone1 mortar (never harsh dark stone0 gridlines!)
          return v === 2 && stoneSeed > 0.62 ? PAL.grass1 : PAL.stone1;
        }
        if ((fu < 0.16 && fv < 0.16) && stoneSeed > 0.58) return PAL.stone3;
        if (stoneSeed > 0.84) return PAL.stone3;
        return PAL.stone2;
      },
      (x, d) => (d % 4 === 0 ? PAL.stone0 : PAL.stone1),
      () => PAL.stone0
    );
  }

  // Timber-Framed Raised Garden Beds (true 2:1 isometric oak border framing all 4 edges!)
  makeTile(
    'tile_soil_dry',
    (x, y) => {
      const dx = (x - 16) / 16;
      const dy = (y - 8) / 8;
      const iu = (dx + dy) * 0.5 + 0.5;
      const iv = (dy - dx) * 0.5 + 0.5;
      if (iu < 0.12 || iu > 0.88 || iv < 0.12 || iv > 0.88) return iu < 0.12 || iv < 0.12 ? PAL.earth3 : PAL.earth1;
      return Math.floor(iu * 7) % 2 === 0 ? PAL.earth1 : PAL.earth2;
    },
    () => PAL.earth1,
    () => PAL.earth0
  );
  makeTile(
    'tile_soil_wet',
    (x, y) => {
      const dx = (x - 16) / 16;
      const dy = (y - 8) / 8;
      const iu = (dx + dy) * 0.5 + 0.5;
      const iv = (dy - dx) * 0.5 + 0.5;
      if (iu < 0.12 || iu > 0.88 || iv < 0.12 || iv > 0.88) return iu < 0.12 || iv < 0.12 ? PAL.earth2 : PAL.earth0;
      return Math.floor(iu * 7) % 2 === 0 ? PAL.earth0 : PAL.earth1;
    },
    () => PAL.earth0,
    () => PAL.inkWarm
  );

  // Tranquil Cerulean River Water (3 frames — gentle flowing caustics & delicate 2px specular glints, ZERO camo blobs!)
  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_water_${f}`,
      (x, y) => {
        const dx = (x - 16) / 16;
        const dy = (y - 8) / 8;
        const iu = (dx + dy) * 0.5 + 0.5;
        const iv = (dy - dx) * 0.5 + 0.5;
        const flow = Math.sin((iu * 4.5 + f * 2.09) + Math.sin(iv * 5.0) * 0.6);
        const glint = Math.abs(flow - 0.88) < 0.08 && (x + f * 3) % 5 < 2 && y % 3 === 1;
        if (glint) return PAL.water4;
        if (flow > 0.62) return PAL.water3;
        if (flow < -0.58) return PAL.water1;
        return PAL.water2;
      },
      () => PAL.water1,
      () => PAL.water0
    );
  }

  // Corrupted Blackwater Mire (3 frames — organic murky emerald-moss marsh pools, lily-pads & gentle ripples, ZERO horizontal stripes!)
  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_mire_${f}`,
      (x, y) => {
        const dx = (x - 16) / 16;
        const dy = (y - 8) / 8;
        const h = hash2(x >> 1, y >> 1, 710);
        const ripple = Math.sin(dx * 3.8 + dy * 2.6 + f * 2.09);
        // Small organic lily-pad cluster & spore bubble
        const pad1 = (x - 11) * (x - 11) * 0.4 + (y - 7) * (y - 7) <= 3.2;
        const pad2 = (x - 21) * (x - 21) * 0.45 + (y - 9) * (y - 9) <= 2.4;
        if (pad1 && !(x === 12 && y === 7)) return (x + y) % 3 === 0 ? PAL.grass3 : PAL.grass2;
        if (pad2 && !(x === 21 && y === 9)) return PAL.mire2;
        if (x === 14 + f * 2 && y === 8 - (f % 2)) return PAL.mire4;
        if (ripple > 0.72 && h > 0.45) return PAL.mire2;
        if (h < 0.22) return PAL.mire0;
        if (h > 0.84) return PAL.mire2;
        return PAL.mire1;
      },
      () => PAL.mire1,
      () => PAL.mire0,
      (x, y) => (x === 14 + f * 2 && y === 8 - (f % 2) ? PAL.mire4 : PAL.clear)
    );
  }

  // Textured Riverbank Silt Mud (ALL 4 variants organically dithered with damp clay, pebbles, puddles & moss — ZERO flat brown void!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_mud_${v}`,
      (x, y) => {
        const h = hash2((x + v * 7) >> 1, (y + v * 5) >> 1, 760 + v * 23);
        const h2 = hash2((x + v * 3) >> 2, (y + v * 9) >> 1, 790 + v * 13);
        if (v === 1) {
          // Shimmering rainwater puddle reflecting sky + dark wet mud rim
          const pd = ((x - 16) * (x - 16)) / 24 + ((y - 8) * (y - 8)) / 5.5;
          if (pd <= 0.65) return x === 15 && y === 7 ? PAL.water3 : PAL.water1;
          if (pd <= 1.0) return PAL.earth0;
        } else if (v === 2) {
          // Mossy river reed tuft & damp shoreline pebbles
          if ((x === 15 && y === 7) || (x === 16 && y === 6) || (x === 18 && y === 7)) return PAL.grass2;
          if ((x === 14 && y === 8) || (x === 17 && y === 8)) return PAL.mire2;
          if ((x === 11 && y === 8) || (x === 12 && y === 8)) return PAL.stone2;
        } else if (v === 3) {
          // Smooth river stones + dark damp wheel rut
          if ((x === 13 && y === 7) || (x === 14 && y === 7) || (x === 20 && y === 8)) return PAL.stone2;
          if ((x === 13 && y === 8) || (x === 14 && y === 8)) return PAL.stone1;
        } else {
          // v === 0: organic dappled wet silt, tiny moss flecks & clay highlights
          if (h2 > 0.84 && (x + y) % 2 === 0) return PAL.mire1;
        }
        if (h < 0.18) return PAL.earth0;
        if (h > 0.80) return PAL.earth2;
        return PAL.earth1;
      },
      () => PAL.earth1,
      () => PAL.earth0
    );
  }

  // 4 Highland Stone Crag Variants (calm weathered slate strata & heather moss — ZERO noisy diagonal gravel stripes!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_crag_${v}`,
      (x, y) => {
        const edge = Math.abs(x - 16) / 16 + Math.abs(y - 8) / 8 > 0.78;
        if (edge) return PAL.stone1;
        const h = hash2((x + v * 5) >> 2, (y + v * 3) >> 1, 800 + v * 17);
        if (v === 2 && ((x >= 13 && x <= 16 && y === 8) || (x === 15 && y === 7))) return PAL.grass1;
        if (h > 0.82) return PAL.stone2;
        if (h < 0.16) return PAL.stone0;
        return PAL.stone1;
      },
      () => PAL.stone1,
      () => PAL.stone0
    );
  }

  // 4 Ancient Whispering Barrow Flagstone Variants (softened weathered runic slabs + frost moss — ZERO harsh checkerboard!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_barrow_${v}`,
      (x, y) => {
        const dx = (x - 16) / 16;
        const dy = (y - 8) / 8;
        const iu = (dx + dy) * 0.5 + 0.5;
        const iv = (dy - dx) * 0.5 + 0.5;
        const seam = iu < 0.07 || iv < 0.07;
        const h = hash2((x + v * 5) >> 2, (y + v * 3) >> 2, 850 + v * 19);
        if (seam) return v === 2 && h > 0.45 ? PAL.frost1 : PAL.stone1;
        if (v === 3 && x >= 14 && x <= 17 && y === 8) return PAL.frost2; // subtle ancient frost rune etching
        if (h > 0.84) return PAL.stone3;
        return PAL.stone2;
      },
      () => PAL.stone1,
      () => PAL.stone0
    );
  }

  // 4 Volcanic Sunken Kiln Basalt Variants (deep charcoal volcanic stone + rare glowing ash fissures!)
  for (let v = 0; v < 4; v++) {
    makeTile(
      `tile_basalt_${v}`,
      (x, y) => {
        const edge = Math.abs(x - 16) / 16 + Math.abs(y - 8) / 8 > 0.78;
        if (edge) return PAL.stone0;
        const h = hash2((x + v * 5) >> 2, (y + v * 3) >> 2, 900 + v * 29);
        if (v === 3 && ((x === 15 && y === 8) || (x === 16 && y === 8))) return PAL.fire2;
        if (h > 0.82) return PAL.stone1;
        if (h < 0.2) return PAL.inkWarm;
        return PAL.stone0;
      },
      () => PAL.inkWarm,
      () => PAL.ink
    );
  }

  // Seamless Flowing Volcanic Magma River (broad molten ribbons + dark cooled obsidian crust islands — ZERO noisy yellow confetti!)
  for (let f = 0; f < 3; f++) {
    makeTile(
      `tile_magma_${f}`,
      (x, y) => {
        const phase = f * 2.1;
        const ribbon = Math.sin((x + y * 2) * 0.22 + phase) + Math.cos((x - y * 2) * 0.14 - phase * 0.6) * 0.55;
        if (ribbon > 0.78) return PAL.fire2;
        if (ribbon > 0.22) return PAL.fire1;
        if (ribbon > -0.35) return PAL.fire0;
        return PAL.stone0;
      },
      () => PAL.fire0,
      () => PAL.inkWarm,
      (x, y) => {
        const phase = f * 2.1;
        const ribbon = Math.sin((x + y * 2) * 0.22 + phase) + Math.cos((x - y * 2) * 0.14 - phase * 0.6) * 0.55;
        if (ribbon > 0.94) return PAL.fire3;
        if (ribbon > 0.55) return PAL.fire2;
        if (ribbon > 0.12) return PAL.fire0;
        return PAL.clear;
      }
    );
  }

  // Sculpted Timber Plank Bridge Deck with Dark Oak Side Curbs & Iron Nail Studs!
  makeTile(
    'tile_bridge_0',
    (x, y) => {
      const dx = (x - 16) / 16;
      const dy = (y - 8) / 8;
      const iu = (dx + dy) * 0.5 + 0.5;
      const iv = (dy - dx) * 0.5 + 0.5;
      if (iv < 0.12 || iv > 0.88) return PAL.earth1; // timber curb beams
      const plank = Math.floor(iu * 6);
      const frac = iu * 6 - plank;
      if (frac < 0.16) return PAL.earth1;
      if (frac < 0.34) return PAL.earth4;
      if ((iv < 0.2 || iv > 0.8) && frac > 0.45 && frac < 0.65) return PAL.stone3; // iron nail studs
      return PAL.earth3;
    },
    () => PAL.earth2,
    () => PAL.earth1,
    undefined,
    true
  );

  // Sculpted Crenellated Stone Fortress Wall (32x40)
  const wall = new PixelCanvas(32, 40);
  wall.isoDiamond(0, 2, 32, 16, (x, y) => {
    const n = hash2(x >> 1, y >> 1, 950);
    if (x < 4 || x > 27 || y < 3) return PAL.stone4;
    return n > 0.65 ? PAL.stone3 : PAL.stone2;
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
      return hash2(x >> 1, d, 951) > 0.65 ? PAL.stone3 : PAL.stone2;
    },
    (x, d) => {
      if (d % 5 === 0 || (x + (d > 10 ? 4 : 0)) % 8 === 0) return PAL.ink;
      return hash2(x >> 1, d, 952) > 0.65 ? PAL.stone2 : PAL.stone1;
    }
  );
  for (let i = 0; i < 12; i++) wall.px(6 + (i * 7) % 20, 14 + (i * 5) % 14, PAL.grass1);
  addSprite('tile_wall', wall, 16, 24);

  // True 2:1 Isometric Sharpened Timber Palisade Block (32x40 — snaps continuously along isometric walls just like tile_wall, ZERO sawtooth stamps!)
  const pali = new PixelCanvas(32, 40);
  // Top timber cap diamond (warm golden-brown cut log tops)
  pali.isoDiamond(0, 3, 32, 16, (x, y) => {
    const logIdx = Math.floor(x / 4);
    const n = hash2(x >> 1, y >> 1, 960);
    if (x % 4 === 0) return PAL.earth1;
    return n > 0.55 || logIdx % 2 === 0 ? PAL.earth4 : PAL.earth3;
  });
  // Left (lit SW) & Right (shadowed SE) vertical log skirts + iron cross-straps
  pali.isoSkirt(
    0,
    3,
    32,
    16,
    21,
    (x, d) => {
      if (d === 6 || d === 7 || d === 15) return d === 7 ? PAL.stone2 : PAL.earth4;
      if (x % 4 === 0) return PAL.earth0;
      return (x >> 2) % 2 === 0 ? PAL.earth3 : PAL.earth2;
    },
    (x, d) => {
      if (d === 6 || d === 7 || d === 15) return d === 7 ? PAL.stone1 : PAL.earth2;
      if (x % 4 === 0) return PAL.inkWarm;
      return (x >> 2) % 2 === 0 ? PAL.earth2 : PAL.earth1;
    }
  );
  // Subtle sharpened stake tips along top diamond crest (flush with isometric plane!)
  for (let x = 2; x <= 29; x += 4) {
    const crestY = Math.round(3 + Math.abs(x - 16) * 0.48);
    pali.rect(x, Math.max(1, crestY - 2), 2, 2, PAL.earth5);
    pali.px(x, Math.max(0, crestY - 3), PAL.earth4);
  }
  addSprite('tile_palisade', pali, 16, 24);
}

// ============================================================================
// 2. HEROES + DEDICATED PIXEL WEAPON / RUNE / CHARM UI ICONS!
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

  // Dynamic tapered ranger boots & knee-guards
  const stride = pose === 'run0' ? 3 : pose === 'run2' ? -3 : pose === 'dash' ? 5 : pose === 'atk1' ? 2 : 0;
  const liftL = pose === 'run0' ? -2 : 0;
  const liftR = pose === 'run2' ? -2 : 0;
  c.line(cx - 3, baseY - 10, cx - 4 + stride, baseY - 2 + liftL, PAL.earth1);
  c.line(cx - 2, baseY - 10, cx - 3 + stride, baseY - 2 + liftL, PAL.earth2);
  c.rect(cx - 5 + stride, baseY - 2 + liftL, 4, 2, PAL.earth0);
  c.line(cx + 2, baseY - 10, cx + 2 - stride, baseY - 2 + liftR, PAL.earth2);
  c.line(cx + 3, baseY - 10, cx + 3 - stride, baseY - 2 + liftR, PAL.earth3);
  c.rect(cx + 1 - stride, baseY - 2 + liftR, 4, 2, PAL.earth0);

  // Flowing sculpted hooded-ranger mantle & wind-swept scarf tail
  const capeSway = pose === 'dash' ? -8 : pose === 'atk1' ? -5 : pose === 'run0' || pose === 'run2' ? -3 : bob;
  for (let y = 0; y < 17; y++) {
    const spread = Math.floor(y * 0.3);
    const sx = cx - 5 - spread + Math.floor((capeSway * y) / 14);
    const sw = 10 + spread * 2;
    const col = y < 3 ? pal.cloak3 : y < 8 ? pal.cloak2 : y < 13 ? pal.cloak1 : pal.cloak0;
    c.rect(sx, baseY - 23 + y + bob, sw, 1, col);
    if (y > 2) c.px(sx + 1, baseY - 23 + y + bob, pal.cloak3);
  }
  c.rect(cx - 7 + Math.floor(capeSway * 0.85), baseY - 7 + bob, 14, 1, pal.trim);

  // Tapered V-silhouette brigandine cuirass + diagonal cross-baldric + brass belt
  for (let y = 0; y < 10; y++) {
    const half = y < 4 ? 5 : y < 8 ? 4 : 3;
    c.rect(cx - half, baseY - 21 + y + bob, half * 2, 1, y < 3 ? PAL.stone3 : y < 7 ? PAL.stone2 : PAL.stone1);
  }
  c.rect(cx - 3, baseY - 20 + bob, 6, 2, PAL.stone4); // sunlit collarbone plate
  c.line(cx - 4, baseY - 20 + bob, cx + 3, baseY - 12 + bob, PAL.earth3);
  c.rect(cx - 4, baseY - 12 + bob, 8, 2, PAL.earth1);
  c.rect(cx - 1, baseY - 12 + bob, 2, 2, pal.trim);

  // Glowing Hearth-Lantern at hip
  c.rect(cx - 7, baseY - 13 + bob, 3, 5, PAL.gold1);
  c.rect(cx - 6, baseY - 12 + bob, 2, 3, PAL.fire4);
  em.rect(cx - 6, baseY - 12 + bob, 2, 3, PAL.fire3);

  // Layered shoulder mantle + dynamic attacking arm
  shadedEllipse(c, cx - 5, baseY - 21 + bob, 3.5, 2.5, pal.cloak0, pal.cloak2, pal.cloak3);
  shadedEllipse(c, cx + 5, baseY - 21 + bob, 3.5, 2.5, pal.cloak0, pal.cloak2, pal.cloak3);
  c.rect(cx - 4, baseY - 23 + bob, 8, 2, pal.trim);
  if (pose === 'atk1') {
    c.line(cx + 4, baseY - 19 + bob, cx + 11, baseY - 18 + bob, pal.cloak2);
    c.rect(cx + 10, baseY - 19 + bob, 3, 3, PAL.stone4); // armored gauntlet forward
  } else if (pose === 'atk0') {
    c.line(cx + 4, baseY - 19 + bob, cx - 2, baseY - 25 + bob, pal.cloak2);
  }

  // Pointed Warden Hood & expressive shaded visage (NOT a round dot-eye block!)
  shadedEllipse(c, cx, baseY - 27 + bob, 5, 5, pal.cloak0, pal.cloak1, pal.cloak2, pal.cloak3);
  c.line(cx - 3, baseY - 31 + bob, cx - 6, baseY - 30 + bob, pal.cloak2); // pointed hood tip!
  c.line(cx - 2, baseY - 32 + bob, cx + 2, baseY - 32 + bob, pal.cloak3);
  if (!facingUp) {
    // Hood shadow brow over warm cheek + scarf collar + gleaming determined eyes
    c.rect(cx - 3, baseY - 29 + bob, 6, 2, pal.cloak0); // deep hood shadow brow
    c.rect(cx - 3, baseY - 27 + bob, 6, 3, PAL.skin1);
    c.rect(cx - 2, baseY - 26 + bob, 5, 2, PAL.skin2);
    c.px(cx - 1, baseY - 27 + bob, PAL.cream); // gleaming left eye highlight
    c.px(cx + 2, baseY - 27 + bob, PAL.cream); // gleaming right eye highlight
    c.rect(cx - 3, baseY - 24 + bob, 7, 2, pal.cloak2); // high ranger scarf over chin!
    c.px(cx + 1, baseY - 24 + bob, pal.trim);
  } else {
    c.rect(cx - 3, baseY - 28 + bob, 6, 5, pal.cloak0);
    c.rect(cx - 2, baseY - 24 + bob, 4, 2, pal.trim);
  }

  if (pose === 'guard') {
    c.rect(cx + 4, baseY - 24 + bob, 5, 13, PAL.stone4);
    c.rect(cx + 5, baseY - 23 + bob, 3, 11, PAL.frost3);
    c.rect(cx + 6, baseY - 22 + bob, 1, 9, PAL.frost4);
    em.rect(cx + 5, baseY - 22 + bob, 3, 9, PAL.frost3);
  }

  c.outline(PAL.inkWarm);
  return { diffuse: c, emissive: em };
}

function buildHeroesAndIcons(): void {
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

  // ---- BESPOKE PIXEL-ART WEAPON ICONS (24x24 — rendered in Forge AND in-hand on Heroes!) ----
  // 1. Ashblade (gilded frontier broadsword with ember fuller)
  {
    const c = new PixelCanvas(24, 24);
    const em = new PixelCanvas(24, 24);
    c.line(5, 19, 19, 5, PAL.stone4);
    c.line(6, 19, 20, 5, PAL.stone5);
    c.line(5, 18, 18, 5, PAL.stone3);
    c.line(9, 15, 16, 8, PAL.fire3); // ember fuller!
    em.line(10, 14, 16, 8, PAL.fire4);
    c.line(4, 14, 10, 20, PAL.gold2); // crossguard
    c.line(5, 14, 10, 19, PAL.gold3);
    c.line(3, 21, 7, 17, PAL.earth2); // leather grip
    c.rect(2, 20, 2, 2, PAL.gold3); // pommel
    c.outline(PAL.ink);
    addSprite('icon_ashblade', c, 12, 12, em);
  }

  // 2. Twin Ember-Knives (crossed glowing heated daggers!)
  {
    const c = new PixelCanvas(24, 24);
    const em = new PixelCanvas(24, 24);
    c.line(5, 18, 17, 6, PAL.fire2);
    c.line(6, 18, 18, 6, PAL.fire4);
    c.line(19, 18, 7, 6, PAL.fire2);
    c.line(18, 18, 6, 6, PAL.fire4);
    em.line(9, 14, 17, 6, PAL.fire3);
    em.line(15, 14, 7, 6, PAL.fire3);
    c.rect(4, 17, 3, 3, PAL.earth3);
    c.rect(17, 17, 3, 3, PAL.earth3);
    c.outline(PAL.ink);
    addSprite('icon_emberknives', c, 12, 12, em);
  }

  // 3. Warden Halberd (long polearm with crescent axe-head & steel spear tip!)
  {
    const c = new PixelCanvas(24, 24);
    c.line(4, 20, 18, 6, PAL.earth3);
    c.line(5, 20, 19, 6, PAL.earth4);
    c.line(17, 7, 21, 3, PAL.stone5); // spear spike
    c.ellipse(14, 8, 4.5, 3, PAL.stone4);
    c.ellipse(15, 7, 3, 2, PAL.stone5);
    c.line(16, 10, 20, 13, PAL.stone3); // back beak
    c.outline(PAL.ink);
    addSprite('icon_halberd', c, 12, 12);
  }

  // 4. Storm-Sling (runic twin-stick crossbow with crackling blue lightning bolt!)
  {
    const c = new PixelCanvas(24, 24);
    const em = new PixelCanvas(24, 24);
    c.line(5, 19, 17, 7, PAL.earth3); // stock
    c.line(7, 7, 17, 17, PAL.stone3); // steel bow limbs
    c.line(8, 7, 17, 16, PAL.stone4);
    c.line(7, 7, 10, 14, PAL.frost3); // bowstring
    c.line(17, 17, 10, 14, PAL.frost3);
    c.line(10, 14, 20, 4, PAL.frost4); // lightning bolt!
    em.line(12, 12, 20, 4, PAL.frost4);
    c.outline(PAL.ink);
    addSprite('icon_stormsling', c, 12, 12, em);
  }

  // ---- BESPOKE CHARM & RUNE ICONS ----
  const mkOrb = (name: string, c0: RGBA, c1: RGBA, c2: RGBA) => {
    const c = new PixelCanvas(20, 20);
    const em = new PixelCanvas(20, 20);
    shadedEllipse(c, 10, 10, 6.5, 6.5, c0, c1, c2, PAL.white);
    em.ellipse(10, 10, 4, 4, c2);
    c.outline(PAL.ink);
    addSprite(name, c, 10, 10, em);
  };
  mkOrb('icon_charm_ember', PAL.fire0, PAL.fire2, PAL.fire4);
  mkOrb('icon_charm_oak', PAL.grass0, PAL.grass2, PAL.grass4);
  mkOrb('icon_charm_spur', PAL.gold0, PAL.gold2, PAL.gold3);
  mkOrb('icon_charm_storm', PAL.frost0, PAL.frost2, PAL.frost4);
}

// ============================================================================
// 3. ENEMIES & 4 TOWERING SCULPTED BOSSES
// ============================================================================
function buildEnemies(): void {
  // 3 frames per enemy/boss: 0 & 1 = idle/stride, 2 = dramatic windup/attack posture!
  const mkPair = (
    name: string,
    drawFn: (f: number, c: PixelCanvas, em: PixelCanvas) => void,
    w = 36,
    h = 44,
    ay = 39
  ) => {
    for (let f = 0; f < 3; f++) {
      const c = new PixelCanvas(w, h);
      const em = new PixelCanvas(w, h);
      drawFn(f, c, em);
      c.outline(PAL.inkWarm);
      addSprite(`${name}_r_${f}`, c, Math.floor(w / 2), ay, em);
      addSprite(`${name}_l_${f}`, c.flipX(), Math.floor(w / 2), ay, em.flipX());
    }
  };

  mkPair('enemy_hound', (f, c, em) => {
    const hop = f === 1 ? -2 : 0;
    shadedEllipse(c, 16, 28 + hop, 9, 5, PAL.inkWarm, PAL.stone0, PAL.stone2);
    c.line(10, 30 + hop, 8 + f * 3, 38, PAL.stone0);
    c.line(11, 30 + hop, 9 + f * 3, 38, PAL.stone1);
    c.line(21, 30 + hop, 23 - f * 3, 38, PAL.stone0);
    c.line(22, 30 + hop, 24 - f * 3, 38, PAL.stone2);
    for (let x = 11; x <= 20; x += 3) {
      c.px(x, 22 + hop, PAL.fire2);
      em.px(x, 22 + hop, PAL.fire3);
    }
    shadedEllipse(c, 25, 23 + hop, 4.5, 4, PAL.stone0, PAL.stone1, PAL.stone3);
    c.line(22, 19 + hop, 21, 15 + hop, PAL.stone2);
    c.line(25, 19 + hop, 26, 15 + hop, PAL.stone2);
    c.rect(28, 23 + hop, 4, 2, PAL.stone1);
    c.px(29, 25 + hop, PAL.cream);
    c.px(26, 22 + hop, PAL.fire4);
    em.px(26, 22 + hop, PAL.fire4);
    c.line(7, 27 + hop, 3, 21 + hop, PAL.fire1);
    c.line(6, 26 + hop, 3, 20 + hop, PAL.fire3);
    em.ellipse(3, 20 + hop, 2, 2, PAL.fire3);
  });

  mkPair('enemy_mire', (f, c, em) => {
    const b = f;
    shadedEllipse(c, 17, 27 + b, 8.5, 8, PAL.mire0, PAL.mire1, PAL.mire2, PAL.mire3);
    for (const [sx, sy] of [
      [12, 20],
      [17, 18],
      [22, 21],
    ]) {
      shadedEllipse(c, sx, sy + b, 3, 2.5, PAL.mire1, PAL.mire3, PAL.mire4);
      em.ellipse(sx, sy + b, 2, 1.5, PAL.mire4);
    }
    c.rect(10, 32, 3, 7, PAL.mire0);
    c.rect(21, 32, 3, 7, PAL.mire0);
    c.line(24, 28 + b, 30, 32 - f * 2, PAL.mire2);
    c.px(31, 31 - f * 2, PAL.cream);
    c.px(22, 26 + b, PAL.fire4);
    c.px(25, 26 + b, PAL.fire4);
    em.px(22, 26 + b, PAL.fire4);
    em.px(25, 26 + b, PAL.fire4);
  });

  mkPair('enemy_vanguard', (f, c, em) => {
    const isAtk = f === 2;
    const b = isAtk ? -2 : f;
    c.rect(12, 30, 4, 9, PAL.stone0);
    c.rect(13, 30, 2, 8, PAL.stone2);
    c.rect(19, 30, 4, 9, PAL.stone0);
    c.rect(20, 30, 2, 8, PAL.stone2);
    c.rect(11, 16 + b, 13, 15, PAL.stone0);
    c.rect(12, 17 + b, 11, 8, PAL.stone2);
    c.rect(13, 17 + b, 7, 3, PAL.stone4);
    c.rect(14, 24 + b, 7, 8, PAL.crimson1);
    c.rect(16, 25 + b, 3, 6, PAL.gold2);
    shadedEllipse(c, 10, 18 + b, 4, 3.5, PAL.stone0, PAL.stone2, PAL.stone4);
    shadedEllipse(c, 24, 18 + b, 4, 3.5, PAL.stone0, PAL.stone2, PAL.stone4);
    shadedEllipse(c, 17, 11 + b, 4.5, 5, PAL.stone0, PAL.stone2, PAL.stone4);
    c.rect(15, 11 + b, 5, 1, PAL.fire3);
    em.rect(15, 11 + b, 5, 1, isAtk ? PAL.fire5 : PAL.fire4);
    c.line(13, 9 + b, 9, 4 + b, PAL.stone4);
    c.line(21, 9 + b, 25, 4 + b, PAL.stone4);
    c.rect(21, 16 + b, 8, 16, PAL.stone3);
    c.rect(22, 17 + b, 6, 14, PAL.crimson0);
    c.rect(23, 18 + b, 4, 10, PAL.crimson2);
    c.line(25, 18 + b, 25, 30 + b, PAL.gold3);
    if (isAtk) {
      // Halberd cocked high overhead ready to cleave!
      c.line(9, 26 + b, 24, 2, PAL.earth3);
      c.rect(21, 1, 7, 6, PAL.stone5);
      em.rect(22, 2, 5, 4, PAL.fire4);
    } else {
      c.line(9, 37, 6, 4 + b, PAL.earth3);
      c.rect(3, 5 + b, 6, 6, PAL.stone4);
      c.rect(3, 5 + b, 2, 6, PAL.stone5);
    }
  });

  mkPair('enemy_flanker', (f, c, em) => {
    const isAtk = f === 2;
    const st = isAtk ? 4 : f === 1 ? 3 : -1;
    const lean = isAtk ? 2 : 0;
    c.line(14, 29, 11 + st, 39, PAL.stone0);
    c.line(15, 29, 12 + st, 39, PAL.stone2);
    c.line(20, 29, 23 - st, 39, PAL.stone0);
    c.line(21, 29, 24 - st, 39, PAL.stone2);
    // Flowing crimson frontier scarf + armored leather torso
    c.line(13 + lean, 17, 4, 19 + f * 2, PAL.crimson2);
    c.line(13 + lean, 18, 3, 21 + f * 2, PAL.crimson1);
    c.line(12 + lean, 19, 6, 23 + f * 2, PAL.crimson0);
    shadedEllipse(c, 18 + lean, 22, 6, 7.5, PAL.crimson0, PAL.crimson1, PAL.crimson2);
    c.rect(14 + lean, 24, 8, 2, PAL.earth4);
    c.rect(17 + lean, 24, 2, 2, PAL.gold3);
    // Spiked shoulder guard
    shadedEllipse(c, 13 + lean, 18, 3.5, 3, PAL.stone0, PAL.stone2, PAL.stone4);
    // Hooded mask + glowing amber eye slit
    shadedEllipse(c, 19 + lean, 13, 4.8, 4.8, PAL.stone0, PAL.stone2, PAL.stone4);
    c.rect(17 + lean, 13, 5, 3, PAL.stone5);
    c.rect(20 + lean, 14, 2, 1, isAtk ? PAL.fire5 : PAL.fire4);
    em.rect(20 + lean, 14, 2, 1, isAtk ? PAL.fire5 : PAL.fire4);
    // Twin wicked curved daggers (crossed high in f===2 attack lunge!)
    if (isAtk) {
      c.line(22 + lean, 21, 35, 11, PAL.stone4);
      c.line(22 + lean, 20, 35, 10, PAL.stone5);
      em.line(28 + lean, 16, 35, 10, PAL.fire4);
      c.line(15 + lean, 22, 29, 27, PAL.stone4);
      c.line(15 + lean, 21, 29, 26, PAL.stone5);
      em.line(22 + lean, 24, 29, 26, PAL.fire4);
    } else {
      c.line(23, 23, 33, 16 - f * 3, PAL.stone4);
      c.line(23, 22, 33, 15 - f * 3, PAL.stone5);
      c.line(12, 24, 4, 29 + f * 2, PAL.stone4);
      c.line(12, 23, 4, 28 + f * 2, PAL.stone5);
    }
  });

  mkPair('enemy_arbalest', (f, c, em) => {
    const isAtk = f === 2;
    const b = isAtk ? -1 : f;
    c.rect(13, 31, 3, 8, PAL.earth0);
    c.rect(14, 31, 1, 7, PAL.earth2);
    c.rect(19, 31, 3, 8, PAL.earth1);
    c.rect(20, 31, 1, 7, PAL.earth3);
    // Layered Ranger trench-coat with gold-trimmed shoulder cape
    for (let y = 0; y < 16; y++) {
      const sp = Math.floor(y * 0.22);
      c.rect(13 - sp, 17 + y + b, 10 + sp * 2, 1, y < 5 ? PAL.earth3 : y < 11 ? PAL.earth2 : PAL.earth1);
    }
    c.rect(14, 18 + b, 8, 5, PAL.crimson1);
    c.rect(14, 23 + b, 8, 2, PAL.earth4);
    c.rect(17, 23 + b, 2, 2, PAL.gold3);
    c.rect(14, 12 + b, 7, 5, PAL.skin1);
    c.px(19, 14 + b, PAL.ink);
    // Wide-brimmed hunter hat with brass band + feather plume
    c.rect(8, 11 + b, 20, 2, PAL.earth0);
    c.rect(9, 10 + b, 18, 1, PAL.earth2);
    c.rect(13, 6 + b, 10, 5, PAL.earth2);
    c.rect(13, 10 + b, 10, 1, PAL.gold3);
    c.line(11, 8 + b, 7, 4 + b, PAL.crimson2);
    // Heavy iron arbalest with taut bowstring & glowing incendiary bolt (flares bright on f===2 aim!)
    c.rect(20, 20 + b, 13, 3, PAL.earth4);
    c.rect(26, 15 + b, 2, 13, PAL.stone4);
    c.px(27, 15 + b, PAL.stone5);
    c.px(27, 27 + b, PAL.stone5);
    c.line(26, 16 + b, 21, 21 + b, PAL.cream);
    c.line(26, 27 + b, 21, 22 + b, PAL.cream);
    c.rect(31, 20 + b, isAtk ? 5 : 3, 2, isAtk ? PAL.fire5 : PAL.fire4);
    em.rect(30, 20 + b, isAtk ? 6 : 4, 2, isAtk ? PAL.fire5 : PAL.fire4);
  });

  mkPair('enemy_acolyte', (f, c, em) => {
    const isAtk = f === 2;
    const fl = isAtk ? -3 : f === 1 ? -2 : 0;
    // Layered occult robe with tattered hem & luminous runic stole
    for (let y = 0; y < 19; y++) {
      const sp = Math.floor(y * 0.28);
      const col = y < 5 ? PAL.blight2 : y < 13 ? PAL.blight1 : PAL.blight0;
      c.rect(14 - sp, 16 + y + fl, 8 + sp * 2, 1, col);
    }
    // Tattered hem wisps
    c.rect(10, 35 + fl, 3, 3, PAL.blight0);
    c.rect(16, 35 + fl, 4, 4, PAL.blight1);
    c.rect(23, 35 + fl, 3, 3, PAL.blight0);
    c.rect(16, 17 + fl, 4, 15, PAL.gold2);
    c.rect(17, 18 + fl, 2, 13, isAtk ? PAL.blight4 : PAL.blight3);
    em.rect(17, 19 + fl, 2, 10, isAtk ? PAL.blight4 : PAL.blight3);
    // Pointed occult hood + horned mantle shoulders
    shadedEllipse(c, 12, 18 + fl, 3.5, 2.5, PAL.blight0, PAL.blight1, PAL.blight2);
    shadedEllipse(c, 24, 18 + fl, 3.5, 2.5, PAL.blight0, PAL.blight1, PAL.blight2);
    shadedEllipse(c, 18, 11 + fl, 5, 5.5, PAL.blight0, PAL.blight1, PAL.blight3);
    c.rect(17, 5 + fl, 3, 2, PAL.blight2);
    c.ellipse(18, 12 + fl, 3, 3.5, PAL.ink);
    c.px(17, 11 + fl, PAL.blight4);
    c.px(20, 11 + fl, PAL.blight4);
    em.px(17, 11 + fl, PAL.blight4);
    em.px(20, 11 + fl, PAL.blight4);
    // Crooked runic staff raised high on f===2 cast!
    const staffY = isAtk ? 4 + fl : 9 + fl;
    c.line(26, 35 + fl, 29, staffY + 1, PAL.earth3);
    c.line(27, 35 + fl, 30, staffY + 1, PAL.gold2);
    shadedEllipse(c, 29, staffY, isAtk ? 5 : 4, isAtk ? 5 : 4, PAL.blight1, PAL.blight3, PAL.blight4);
    em.ellipse(29, staffY, isAtk ? 4.5 : 3.5, isAtk ? 4.5 : 3.5, PAL.blight4);
  });

  mkPair(
    'enemy_brute',
    (f, c, em) => {
      const b = f;
      c.rect(13, 35, 7, 12, PAL.earth1);
      c.rect(14, 35, 3, 10, PAL.earth2);
      c.rect(25, 35, 7, 12, PAL.earth1);
      c.rect(26, 35, 3, 10, PAL.earth2);
      shadedEllipse(c, 23, 25 + b, 13, 12, PAL.earth0, PAL.earth2, PAL.earth3);
      shadedEllipse(c, 20, 18 + b, 11, 7, PAL.grass0, PAL.grass2, PAL.grass3);
      c.line(14, 20 + b, 30, 32 + b, PAL.stone3);
      shadedEllipse(c, 12, 20 + b, 5, 5, PAL.stone0, PAL.stone2, PAL.stone4);
      c.line(10, 16 + b, 7, 11 + b, PAL.stone5);
      shadedEllipse(c, 25, 16 + b, 5.5, 5, PAL.stone0, PAL.stone2, PAL.stone4);
      c.px(24, 16 + b, PAL.fire4);
      c.px(28, 16 + b, PAL.fire4);
      em.px(24, 16 + b, PAL.fire4);
      em.px(28, 16 + b, PAL.fire4);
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

  mkPair('enemy_spectral', (f, c, em) => {
    const isAtk = f === 2;
    const fl = isAtk ? -3 : f === 1 ? -2 : 0;
    // Tapered hourglass spectral shroud with wind-swept ghostly tails
    for (let y = 0; y < 18; y++) {
      const sp = y < 7 ? Math.floor((6 - y) * 0.35) : Math.floor((y - 6) * 0.28);
      c.rect(14 - sp, 17 + y + fl, 8 + sp * 2, 1, y < 6 ? PAL.frost2 : y < 13 ? PAL.frost1 : PAL.frost0);
    }
    c.rect(11, 35 + fl, 3, 3, PAL.frost0);
    c.rect(17, 35 + fl, 3, 4, PAL.frost1);
    c.rect(23, 35 + fl, 3, 3, PAL.frost0);
    // Spectral pauldrons + ancient ribcage glint
    shadedEllipse(c, 11, 18 + fl, 3.5, 2.8, PAL.frost0, PAL.frost2, PAL.frost3);
    shadedEllipse(c, 25, 18 + fl, 3.5, 2.8, PAL.frost0, PAL.frost2, PAL.frost3);
    c.rect(16, 20 + fl, 4, 1, PAL.frost3);
    c.rect(16, 23 + fl, 4, 1, PAL.frost3);
    // Crowned frost skull head
    shadedEllipse(c, 18, 12 + fl, 4.5, 5, PAL.frost0, PAL.frost2, PAL.frost3);
    c.rect(14, 7 + fl, 2, 3, PAL.gold3);
    c.rect(17, 6 + fl, 2, 4, PAL.gold3);
    c.rect(20, 7 + fl, 2, 3, PAL.gold3);
    c.px(16, 12 + fl, PAL.frost4);
    c.px(20, 12 + fl, PAL.frost4);
    em.px(16, 12 + fl, PAL.frost4);
    em.px(20, 12 + fl, PAL.frost4);
    // Frost-forged spectral glaive (sweeps forward aggressively on f===2!)
    if (isAtk) {
      c.line(21, 22 + fl, 36, 14 + fl, PAL.frost3);
      c.line(21, 21 + fl, 36, 13 + fl, PAL.frost4);
      em.line(25, 19 + fl, 36, 13 + fl, PAL.frost4);
    } else {
      c.line(25, 31 + fl, 32, 6 + fl, PAL.frost3);
      c.line(26, 31 + fl, 33, 6 + fl, PAL.frost4);
      em.line(26, 28 + fl, 32, 7 + fl, PAL.frost4);
    }
  });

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
    c.px(8, 25, PAL.cream);
  });

  // Bosses — Centerpiece Handcrafted Sculpted Pixel Bosses (with f===2 Windup/Attack Rear-Up Pose!)
  mkPair(
    'boss_matriarch',
    (f, c, em) => {
      const isAtk = f === 2;
      const b = isAtk ? -4 : f * 2;
      // Coiled armored leviathan tail sweeping behind
      shadedEllipse(c, 15, 50, 12, 7, PAL.mire0, PAL.mire1, PAL.mire2);
      shadedEllipse(c, 8, 44, 6, 5, PAL.mire0, PAL.mire1, PAL.grass1);
      // Segmented mossy-basalt dorsal carapace plates (overlapping ribbed shell — ZERO blob dots!)
      shadedEllipse(c, 31, 41 + b, 21, 14, PAL.mire0, PAL.mire1, PAL.mire2);
      for (let seg = 0; seg < 4; seg++) {
        const sx = 18 + seg * 7;
        const sy = 34 + b + (seg === 1 || seg === 2 ? -3 : 0);
        shadedEllipse(c, sx, sy, 6.5, 5, PAL.stone0, PAL.mire1, PAL.mire3);
        c.line(sx - 4, sy - 4, sx + 2, sy - 5, PAL.grass3); // sunlit moss ridge
      }
      // 3 Bioluminescent Amber-Jade Spore Crests along spine (flaring bright during attack!)
      for (const [px, py] of [
        [20, 27],
        [30, 22],
        [40, 26],
      ]) {
        shadedEllipse(c, px, py + b, 3.5, 3, PAL.mire1, PAL.mire3, PAL.mire4);
        em.ellipse(px, py + b, isAtk ? 3.2 : 2.2, isAtk ? 2.6 : 1.8, isAtk ? PAL.fire4 : PAL.mire4);
      }
      // Heavy clawed river-beast forelimbs bracing the silt
      c.rect(17, 50, 7, 13, PAL.mire0);
      c.rect(19, 51, 3, 11, PAL.mire2);
      c.line(17, 62, 13, 64, PAL.cream);
      c.rect(40, 49 + (isAtk ? -5 : 0), 8, 14, PAL.mire0);
      c.rect(42, 50 + (isAtk ? -5 : 0), 4, 11, PAL.mire2);
      c.line(47, 61 + (isAtk ? -5 : 0), 52, 63 + (isAtk ? -5 : 0), PAL.cream);
      // Serpentine horned predator head & sweeping driftwood antlers
      const hy = 35 + b + (isAtk ? -4 : 0);
      shadedEllipse(c, 50, hy, 11, 8.5, PAL.mire0, PAL.mire1, PAL.mire2, PAL.grass2);
      c.line(44, hy - 7, 52, hy - 20, PAL.earth4);
      c.line(45, hy - 7, 53, hy - 19, PAL.earth5);
      c.line(39, hy - 8, 44, hy - 21, PAL.earth4);
      // Fierce glowing amber slit eyes + wide hinged fang jaw
      c.rect(48, hy - 3, 4, 2, PAL.fire4);
      c.px(50, hy - 3, PAL.fire5);
      em.rect(48, hy - 3, 4, 2, PAL.fire4);
      c.ellipse(53, hy + (isAtk ? 7 : 5), 8, isAtk ? 5 : 3, PAL.inkWarm);
      c.line(48, hy + 4, 46, hy + (isAtk ? 11 : 8), PAL.cream);
      c.line(56, hy + 4, 58, hy + (isAtk ? 11 : 8), PAL.cream);
      c.line(52, hy + 5, 52, hy + (isAtk ? 10 : 8), PAL.cream);
    },
    68,
    74,
    65
  );

  // SCULPTED CAPTAIN VAELEN — Gothic Iron-Covenant Warlord Knight in Dynamic 3/4 Stance (ZERO flat slab boxes!)
  mkPair(
    'boss_vaelen',
    (f, c, em) => {
      const isAtk = f === 2;
      const b = isAtk ? -3 : f;
      const lean = isAtk ? 3 : f === 1 ? 1 : 0;
      const cx = 33 + lean;

      // 1. Billowing tattered crimson war-cloak sweeping asymmetrically behind left shoulder with fold shadows
      for (let y = 0; y < 37; y++) {
        const sway = Math.round(Math.sin(y * 0.2 + f * 1.2) * 2 - y * 0.34);
        const left = cx - 12 + sway;
        const width = 18 + Math.floor(y * 0.42);
        const isHem = y >= 33;
        for (let x = left; x < left + width; x++) {
          if (isHem && (x + y) % 4 === 0) continue; // battle-worn notched hem
          const fold = Math.sin((x - left) * 0.45 + y * 0.08);
          const col =
            y >= 32
              ? PAL.gold1
              : fold > 0.45
                ? PAL.crimson2
                : fold > -0.25
                  ? PAL.crimson1
                  : PAL.crimson0;
          c.px(x, 22 + y + b, col);
        }
      }

      // 2. Dynamic wide-stanced gothic armored greaves & sabatons (angled diagonal legs, NOT vertical bricks!)
      const st = isAtk ? 3 : f === 1 ? 1 : 0;
      // Back leg
      for (let i = 0; i < 16; i++) {
        const lx = Math.round(cx - 5 - i * 0.38 - st * 0.5);
        const ly = 45 + i;
        c.rect(lx - 2, ly, 5, 2, i < 6 ? PAL.stone1 : PAL.stone0);
        c.px(lx - 1, ly, PAL.stone3);
      }
      c.rect(cx - 14 - st, 60, 7, 4, PAL.stone0);
      c.rect(cx - 13 - st, 60, 4, 2, PAL.stone2);
      // Front lunging leg + gilded knee cop
      for (let i = 0; i < 16; i++) {
        const rx = Math.round(cx + 5 + i * 0.35 + st * 0.5);
        const ry = 45 + i;
        c.rect(rx - 2, ry, 5, 2, i < 7 ? PAL.stone2 : PAL.stone1);
        c.rect(rx - 1, ry, 2, 1, PAL.stone4);
      }
      shadedEllipse(c, cx + 8 + st * 0.3, 52, 3.2, 2.6, PAL.gold0, PAL.gold2, PAL.gold3);
      c.rect(cx + 8 + st, 60, 8, 4, PAL.stone1);
      c.rect(cx + 9 + st, 60, 5, 2, PAL.stone3);

      // 3. Tapered V-silhouette dark-steel gothic cuirass + overlapping lamellar waist tassets (hue-shifted steel, NOT white slab!)
      for (let y = 0; y < 18; y++) {
        const half = y < 5 ? 9 : y < 11 ? 8 : y < 15 ? 7 : 8;
        const sx = cx - half;
        for (let x = sx; x < cx + half; x++) {
          const nx = (x - cx) / Math.max(1, half);
          // 3D cylindrical plate lighting: sunlit upper-left, deep indigo-steel right flank
          let col: RGBA = PAL.stone1;
          if (nx < -0.25 && y < 10) col = PAL.stone4;
          else if (nx < 0.15 && y < 13) col = PAL.stone3;
          else if (nx < 0.55) col = PAL.stone2;
          else col = PAL.stone0;
          if (y === 6 || y === 12) col = PAL.stone0; // fluted breastplate ribs
          c.px(x, 23 + y + b, col);
        }
      }
      // Gilded chest crest + diagonal war-baldric + curved armored hip faulds
      c.line(cx - 8, 24 + b, cx + 7, 38 + b, PAL.gold1);
      c.line(cx - 7, 24 + b, cx + 8, 38 + b, PAL.gold3);
      for (let t = 0; t < 3; t++) {
        c.rect(cx - 9 - t, 39 + t * 3 + b, 18 + t * 2, 2, t % 2 === 0 ? PAL.stone2 : PAL.stone1);
        c.px(cx - 8 - t, 39 + t * 3 + b, PAL.gold2);
        c.px(cx + 8 + t, 39 + t * 3 + b, PAL.gold2);
      }
      // Crimson war-tabard strip hanging between greaves
      for (let y = 0; y < 12; y++) {
        c.rect(cx - 3, 43 + y + b, 6, 1, y > 9 ? PAL.gold2 : y < 5 ? PAL.crimson2 : PAL.crimson1);
      }

      // 4. Layered curved gothic pauldrons (rounded organic metal, riveted brass edges!)
      shadedEllipse(c, cx - 11, 25 + b, 6.2, 4.5, PAL.stone0, PAL.stone2, PAL.stone4, PAL.stone5);
      c.line(cx - 16, 27 + b, cx - 7, 29 + b, PAL.gold2);
      shadedEllipse(c, cx + 11, 25 + b, 6.2, 4.5, PAL.stone0, PAL.stone1, PAL.stone3, PAL.stone4);
      c.line(cx + 7, 29 + b, cx + 16, 27 + b, PAL.gold2);
      // Armored gauntlets
      shadedEllipse(c, cx - 12, 34 + b, 3, 3, PAL.stone0, PAL.stone2, PAL.stone4);
      shadedEllipse(c, cx + 13, isAtk ? 25 + b : 35 + b, 3.2, 3, PAL.stone0, PAL.stone2, PAL.stone4);

      // 5. Sculpted horned gothic greathelm + flowing curved crimson horsehair crest + blazing visor
      // Flowing arched plume behind helm
      for (let p = 0; p < 15; p++) {
        const px = cx - 2 - Math.round(p * 0.7);
        const py = 7 + b + Math.round(Math.pow(p * 0.22, 2) * 1.4 - p * 0.25);
        shadedEllipse(c, px, py, 2.8 - p * 0.1, 2.2, PAL.crimson0, PAL.crimson1, PAL.crimson3);
      }
      shadedEllipse(c, cx, 16 + b, 6.5, 6.8, PAL.stone0, PAL.stone2, PAL.stone4, PAL.stone5);
      // Curved bull/dragon helm horns
      c.line(cx - 5, 13 + b, cx - 10, 8 + b, PAL.stone3);
      c.line(cx - 10, 8 + b, cx - 12, 4 + b, PAL.stone5);
      c.line(cx - 5, 14 + b, cx - 10, 9 + b, PAL.stone1);
      c.line(cx + 5, 13 + b, cx + 10, 8 + b, PAL.stone3);
      c.line(cx + 10, 8 + b, cx + 12, 4 + b, PAL.stone5);
      c.line(cx + 5, 14 + b, cx + 10, 9 + b, PAL.stone1);
      // Deep T-visor shadow + blazing ember eyes
      c.rect(cx - 4, 15 + b, 8, 3, PAL.inkWarm);
      c.rect(cx - 1, 17 + b, 2, 4, PAL.inkWarm);
      c.rect(cx - 3, 16 + b, 2, 1, PAL.fire4);
      c.rect(cx + 1, 16 + b, 2, 1, PAL.fire4);
      em.rect(cx - 3, 16 + b, 2, 1, isAtk ? PAL.fire5 : PAL.fire4);
      em.rect(cx + 1, 16 + b, 2, 1, isAtk ? PAL.fire5 : PAL.fire4);

      // 6. Chunky beveled 4px-wide Ember-Forged Warlord Greatsword (dramatic overhead windup on f===2!)
      const drawBeveledBlade = (x0: number, y0: number, x1: number, y1: number) => {
        // Thick steel body + shadowed edge + bright bevel + molten ember core fuller!
        for (let t = -1; t <= 1; t++) {
          c.line(x0 + t, y0, x1 + t, y1, t === -1 ? PAL.stone2 : t === 0 ? PAL.stone5 : PAL.fire3);
        }
        c.line(x0, y0 - 1, x1, y1 - 1, PAL.stone4);
        em.line(
          Math.round(x0 + (x1 - x0) * 0.15),
          Math.round(y0 + (y1 - y0) * 0.15),
          Math.round(x0 + (x1 - x0) * 0.92),
          Math.round(y0 + (y1 - y0) * 0.92),
          isAtk ? PAL.fire5 : PAL.fire3
        );
      };
      if (isAtk) {
        drawBeveledBlade(cx + 10, 23 + b, cx - 22, 4);
        // Sculpted crossguard & pommel
        c.line(cx + 5, 27 + b, cx + 15, 19 + b, PAL.gold2);
        c.line(cx + 6, 27 + b, cx + 16, 19 + b, PAL.gold3);
        shadedEllipse(c, cx + 14, 27 + b, 2.2, 2.2, PAL.gold1, PAL.gold3, PAL.fire4);
      } else {
        drawBeveledBlade(cx + 14, 34 + b, cx + 30, 5 + b);
        c.line(cx + 9, 31 + b, cx + 19, 37 + b, PAL.gold2);
        c.line(cx + 10, 31 + b, cx + 20, 37 + b, PAL.gold3);
        shadedEllipse(c, cx + 11, 39 + b, 2.2, 2.2, PAL.gold1, PAL.gold3, PAL.fire4);
      }
    },
    68,
    74,
    65
  );

  // SCULPTED BARROW REVENANT — Haunting Spectral Frost-Lich Sovereign (tattered shroud, curved skull-hood, ribcage vortex & crescent scythe!)
  mkPair(
    'boss_revenant',
    (f, c, em) => {
      const isAtk = f === 2;
      const fl = isAtk ? -4 : f === 1 ? -2 : 0;
      const cx = 33;

      // 1. Floating spectral hourglass shroud with sinuous wind-swept ragged wisps (ZERO grey trapezoid pedestal!)
      for (let y = 0; y < 40; y++) {
        // Hourglass taper: wide cloak shoulders -> gaunt waist -> flaring ragged spectral hem
        const sway = Math.round(Math.sin(y * 0.22 + f * 1.4) * 2.5 - y * 0.08);
        const half =
          y < 8
            ? 11 - Math.floor(y * 0.4)
            : y < 18
              ? 8 + Math.floor((y - 8) * 0.22)
              : 10 + Math.floor((y - 18) * 0.35);
        for (let x = cx - half + sway; x <= cx + half + sway; x++) {
          const distCenter = Math.abs(x - (cx + sway)) / Math.max(1, half);
          // Ragged wispy bottom tendrils
          if (y > 25) {
            const wisp = Math.sin((x - cx) * 0.75 + f * 0.8);
            if (y - 25 > (wisp * 0.5 + 0.5) * 14) continue;
          }
          const col =
            distCenter > 0.78
              ? PAL.frost1
              : y > 28
                ? PAL.inkCool
                : distCenter < 0.35
                  ? PAL.inkCool
                  : PAL.frost0;
          c.px(x, 23 + y + fl, col);
        }
      }

      // 2. Curved antique mantle + pale anatomical ribcage cradling a pulsing glacial soul-core!
      shadedEllipse(c, cx - 10, 25 + fl, 5.5, 3.6, PAL.inkCool, PAL.stone1, PAL.frost2);
      shadedEllipse(c, cx + 10, 25 + fl, 5.5, 3.6, PAL.inkCool, PAL.stone1, PAL.frost2);
      // Glowing soul heart behind ribs
      shadedEllipse(c, cx, 34 + fl, 4.8, 6.2, PAL.frost1, PAL.frost3, PAL.frost4);
      em.ellipse(cx, 34 + fl, 4.2, 5.5, isAtk ? PAL.frost4 : PAL.frost3);
      // Curved skeletal ribs arching cleanly over the glowing core
      for (let r = 0; r < 4; r++) {
        const ry = 28 + r * 3 + fl;
        const rw = 7 - Math.floor(r * 0.6);
        c.line(cx - rw, ry, cx - 2, ry + 1, PAL.stone4);
        c.line(cx + rw, ry, cx + 2, ry + 1, PAL.stone4);
        c.px(cx - rw, ry, PAL.frost3);
        c.px(cx + rw, ry, PAL.frost3);
      }
      // Draped tattered runic stole hanging down front
      for (let y = 0; y < 17; y++) {
        const col = y % 4 === 0 ? PAL.gold2 : PAL.stone1;
        c.rect(cx - 9, 28 + y + fl, 2, 1, col);
        c.rect(cx + 8, 28 + y + fl, 2, 1, col);
      }

      // 3. Sculpted pointed spectral hood + carved pale skull + spiked ancient circlet crown (ZERO robot square head!)
      shadedEllipse(c, cx, 16 + fl, 8.2, 8.5, PAL.inkCool, PAL.stone0, PAL.stone2);
      // Pointed draped cowl peak behind crown
      c.line(cx - 5, 10 + fl, cx, 5 + fl, PAL.stone1);
      c.line(cx + 5, 10 + fl, cx, 5 + fl, PAL.stone1);
      // Deep hooded void + sculpted skull face (rounded cranium, narrow jaw, cheekbones)
      c.ellipse(cx, 16 + fl, 5.5, 6.2, PAL.ink);
      shadedEllipse(c, cx, 15 + fl, 4.2, 3.8, PAL.stone2, PAL.stone4, PAL.frost4);
      c.rect(cx - 2, 18 + fl, 5, 3, PAL.stone3); // narrow skull jaw
      c.px(cx - 1, 20 + fl, PAL.ink);
      c.px(cx + 1, 20 + fl, PAL.ink);
      // Hollow sockets + piercing glacial soul-eyes
      c.rect(cx - 3, 15 + fl, 2, 2, PAL.ink);
      c.rect(cx + 1, 15 + fl, 2, 2, PAL.ink);
      c.px(cx - 2, 15 + fl, PAL.frost4);
      c.px(cx + 2, 15 + fl, PAL.frost4);
      em.rect(cx - 2, 15 + fl, 2, 1, PAL.frost4);
      em.rect(cx + 1, 15 + fl, 2, 1, PAL.frost4);
      // Delicate curved 5-point iron-and-tarnished-gold sovereign circlet!
      c.line(cx - 7, 11 + fl, cx + 7, 11 + fl, PAL.gold1);
      c.line(cx - 6, 10 + fl, cx + 6, 10 + fl, PAL.gold2);
      c.line(cx - 6, 10 + fl, cx - 8, 5 + fl, PAL.gold2);
      c.line(cx - 3, 10 + fl, cx - 4, 6 + fl, PAL.gold3);
      c.line(cx, 10 + fl, cx, 3 + fl, PAL.gold3);
      c.line(cx + 3, 10 + fl, cx + 4, 6 + fl, PAL.gold3);
      c.line(cx + 6, 10 + fl, cx + 8, 5 + fl, PAL.gold2);
      em.px(cx, 3 + fl, PAL.frost4);

      // 4. Sweeping Curved Glacial Crescent War-Scythe (thick beveled ice-steel crescent, NOT thin wire!)
      const drawCrescentScythe = (hx: number, hy: number, tx: number, ty: number, curveDir: number) => {
        // Gnarled frost-iron haft
        c.line(hx, hy, tx, ty, PAL.stone2);
        c.line(hx + 1, hy, tx + 1, ty, PAL.stone4);
        // Sculpted curved crescent ice blade (quadratic arc!)
        for (let i = 0; i <= 22; i++) {
          const t = i / 22;
          const bx = Math.round(tx - t * 24 + Math.sin(t * Math.PI) * 4 * curveDir);
          const by = Math.round(ty - Math.sin(t * Math.PI) * 7 + t * 11);
          const thick = Math.max(1, Math.round((1 - t * 0.72) * 4));
          for (let k = 0; k < thick; k++) {
            c.px(bx, by + k, k === 0 ? PAL.frost4 : k === 1 ? PAL.frost3 : PAL.frost1);
          }
          if (i > 3 && i < 20) em.px(bx, by, PAL.frost4);
        }
      };
      if (isAtk) {
        drawCrescentScythe(cx - 12, 36 + fl, cx + 22, 11 + fl, 1);
      } else {
        drawCrescentScythe(cx + 15, 56 + fl, cx + 21, 12 + fl, -1);
      }

      // 5. Orbiting faceted diamond frost-shards with crisp icy glow
      for (const [ox, oy] of [
        [cx - 21, 25 - fl],
        [cx - 18, 43 + fl],
      ]) {
        c.line(ox, oy - 5, ox, oy + 5, PAL.frost4);
        c.line(ox - 1, oy - 3, ox - 1, oy + 3, PAL.frost3);
        c.line(ox + 1, oy - 3, ox + 1, oy + 3, PAL.frost2);
        c.px(ox - 2, oy, PAL.frost2);
        c.px(ox + 2, oy, PAL.frost1);
        em.line(ox, oy - 4, ox, oy + 4, PAL.frost4);
      }
    },
    68,
    74,
    65
  );

  // SCULPTED ARCHITECT VESPER — Monumental Brass-and-Obsidian Furnace Seraph (sweeping feathered pinions, Venetian mask & sun-halo!)
  mkPair(
    'boss_vesper',
    (f, c, em) => {
      const isAtk = f === 2;
      const fl = isAtk ? -3 : f === 1 ? -2 : 0;
      const cx = 34;

      // 1. Sculpted multi-tiered curved brass-and-flame Seraph Wings (tapered wide feathered blades, ZERO stick lines!)
      for (let side of [-1, 1]) {
        for (let w = 0; w < 5; w++) {
          const rootX = cx + side * 8;
          const rootY = 23 + w * 4 + fl;
          const span = (22 - w * 2.3) + (isAtk ? 4 : 0);
          const arch = -13 + w * 4.5 + (isAtk ? -3 : 0);
          for (let i = 0; i <= 18; i++) {
            const t = i / 18;
            const fx = Math.round(rootX + side * t * span);
            const fy = Math.round(rootY + arch * t - Math.sin(t * Math.PI) * 4);
            const thick = t < 0.25 ? 2 : t < 0.72 ? 3 : 1;
            for (let k = 0; k < thick; k++) {
              const col =
                t < 0.32
                  ? k === 0
                    ? PAL.gold3
                    : PAL.gold1
                  : t < 0.72
                    ? k === 0
                      ? PAL.fire4
                      : k === 1
                        ? PAL.fire2
                        : PAL.fire0
                    : PAL.fire5;
              c.px(fx, fy + k, col);
            }
            if (t > 0.35) em.px(fx, fy, t > 0.75 || isAtk ? PAL.fire5 : PAL.fire3);
          }
        }
      }

      // 2. Radiant spoked antique-brass Sun-Halo floating behind Vesper's head
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const hx = Math.round(cx + Math.cos(ang) * 11);
        const hy = Math.round(14 + fl + Math.sin(ang) * 10);
        c.px(hx, hy, a % 2 === 0 ? PAL.gold3 : PAL.gold1);
        if (a % 3 === 0) {
          c.line(
            hx,
            hy,
            Math.round(cx + Math.cos(ang) * 14),
            Math.round(14 + fl + Math.sin(ang) * 13),
            PAL.gold2
          );
        }
      }

      // 3. Tapered Sculpted Obsidian Architect Mantle + Split Liturgical Coat-Tails + Armored Greaves
      // Glimpse of armored ember-lit greaves beneath split robe
      c.rect(cx - 5, 51 + fl, 4, 12, PAL.stone1);
      c.rect(cx + 2, 51 + fl, 4, 12, PAL.stone1);
      c.rect(cx - 4, 53 + fl, 2, 8, PAL.fire2);
      c.rect(cx + 3, 53 + fl, 2, 8, PAL.fire2);
      // Flowing tapered split mantle (wide armored shoulders -> cinched gold waist -> curved twin coat-tails)
      for (let y = 0; y < 38; y++) {
        const half =
          y < 8
            ? 12 - Math.floor(y * 0.45)
            : y < 16
              ? 8 + Math.floor((y - 8) * 0.15)
              : 9 + Math.floor((y - 16) * 0.32);
        const splitGap = y > 24 ? Math.floor((y - 24) * 0.32) : 0;
        for (let x = cx - half; x <= cx + half; x++) {
          if (splitGap > 0 && Math.abs(x - cx) < splitGap) continue;
          const edge = Math.abs(x - cx) >= half - 1;
          const col = edge
            ? PAL.gold2
            : y > 35
              ? PAL.gold1
              : Math.abs(x - cx) < half * 0.45
                ? PAL.stone0
                : PAL.inkWarm;
          c.px(x, 24 + y + fl, col);
        }
      }
      // Ornate curved brass shoulder yoke & waist girdle
      shadedEllipse(c, cx - 10, 25 + fl, 5.2, 3.4, PAL.gold0, PAL.gold2, PAL.gold3);
      shadedEllipse(c, cx + 10, 25 + fl, 5.2, 3.4, PAL.gold0, PAL.gold2, PAL.gold3);
      c.rect(cx - 8, 37 + fl, 16, 2, PAL.gold2);
      c.rect(cx - 4, 37 + fl, 8, 2, PAL.gold3);

      // 4. Caged Molten Crucible Heart recessed inside wrought-obsidian chest ribs!
      shadedEllipse(c, cx, 32 + fl, 5.5, 6.2, PAL.fire0, PAL.fire2, PAL.fire4, PAL.fire5);
      c.line(cx - 3, 27 + fl, cx - 2, 37 + fl, PAL.stone0);
      c.line(cx + 3, 27 + fl, cx + 2, 37 + fl, PAL.stone0);
      em.ellipse(cx, 32 + fl, 4.5, 5.2, PAL.fire3);
      em.ellipse(cx, 32 + fl, 2.2, 3.2, PAL.fire5);

      // 5. Sculpted Oval Byzantine Brass Foundry Mask + Crescent Crown Horns (ZERO yellow box head!)
      shadedEllipse(c, cx, 15 + fl, 5.5, 6.8, PAL.gold0, PAL.gold2, PAL.gold3, PAL.cream);
      // Sculpted nose bridge & solemn brow shadow
      c.line(cx, 13 + fl, cx, 18 + fl, PAL.gold1);
      c.line(cx - 4, 14 + fl, cx + 4, 14 + fl, PAL.gold0);
      // Curved crescent horns sweeping outward from mask temples
      c.line(cx - 5, 11 + fl, cx - 9, 6 + fl, PAL.gold2);
      c.line(cx - 9, 6 + fl, cx - 8, 2 + fl, PAL.gold3);
      c.line(cx + 5, 11 + fl, cx + 9, 6 + fl, PAL.gold2);
      c.line(cx + 9, 6 + fl, cx + 8, 2 + fl, PAL.gold3);
      // Blazing forge-slit eyes
      c.rect(cx - 3, 15 + fl, 2, 1, PAL.fire5);
      c.rect(cx + 1, 15 + fl, 2, 1, PAL.fire5);
      em.rect(cx - 3, 15 + fl, 2, 1, PAL.fire5);
      em.rect(cx + 1, 15 + fl, 2, 1, PAL.fire5);

      // 6. Ornate Crucible Sun-Scepter held upright in right gauntlet!
      c.line(cx + 18, 60 + fl, cx + 21, 14 + fl, PAL.gold1);
      c.line(cx + 19, 60 + fl, cx + 22, 14 + fl, PAL.gold3);
      // Brass pronged sun-cradle
      c.line(cx + 16, 13 + fl, cx + 21, 16 + fl, PAL.gold3);
      c.line(cx + 26, 13 + fl, cx + 21, 16 + fl, PAL.gold3);
      shadedEllipse(c, cx + 21, 10 + fl, 4.6, 4.6, PAL.fire2, PAL.fire4, PAL.fire5);
      em.ellipse(cx + 21, 10 + fl, isAtk ? 5.8 : 4.0, isAtk ? 5.8 : 4.0, isAtk ? PAL.fire5 : PAL.fire4);
    },
    68,
    74,
    66
  );

  // 4 BESPOKE CRUCIBLE PVP CHAMPION SPRITES (matching Warden hero pixel-craft anatomy & shading — ZERO boxy torsos!)
  mkPair('enemy_champ_aldric', (f, c, em) => {
    const isAtk = f === 2;
    const b = isAtk ? -2 : f;
    const cx = 18 + (isAtk ? 2 : 0);
    // Flowing royal sapphire duelist cape sweeping behind
    for (let y = 0; y < 18; y++) {
      const sw = 8 + Math.floor(y * 0.35);
      c.rect(cx - 7 - Math.floor(y * 0.2), 16 + y + b, sw, 1, y < 5 ? PAL.cobalt3 : y < 12 ? PAL.cobalt2 : PAL.cobalt0);
    }
    // Angled armored knight greaves
    c.line(cx - 3, 28, cx - 5, 37, PAL.stone1);
    c.line(cx - 2, 28, cx - 4, 37, PAL.stone3);
    c.line(cx + 2, 28, cx + 4, 37, PAL.stone1);
    c.line(cx + 3, 28, cx + 5, 37, PAL.stone3);
    c.rect(cx - 6, 37, 4, 2, PAL.stone0);
    c.rect(cx + 3, 37, 4, 2, PAL.stone0);
    // Tapered V-silhouette dark-steel & sapphire knight cuirass (NOT flat white box!)
    for (let y = 0; y < 13; y++) {
      const half = y < 4 ? 6 : y < 9 ? 5 : 4;
      c.rect(cx - half, 16 + y + b, half * 2, 1, y < 3 ? PAL.stone3 : y < 8 ? PAL.stone2 : PAL.stone1);
    }
    c.rect(cx - 2, 17 + b, 4, 11, PAL.cobalt2); // royal tabard center stripe
    c.rect(cx - 5, 24 + b, 10, 2, PAL.gold2); // gilded belt
    c.rect(cx - 1, 24 + b, 2, 2, PAL.gold3);
    // Curved shoulder pauldrons
    shadedEllipse(c, cx - 6, 17 + b, 3.2, 2.4, PAL.stone0, PAL.stone2, PAL.stone4);
    shadedEllipse(c, cx + 6, 17 + b, 3.2, 2.4, PAL.stone0, PAL.stone2, PAL.stone4);
    // Tapered heraldic kite shield (pointed bottom!)
    for (let y = 0; y < 13; y++) {
      const sw = y < 6 ? 7 : Math.max(1, 7 - Math.floor((y - 5) * 0.9));
      const sx = cx - 10 + Math.floor((7 - sw) / 2);
      c.rect(sx, 16 + y + b, sw, 1, y === 0 || sw <= 2 ? PAL.gold2 : PAL.cobalt1);
      if (sw >= 5 && y > 1 && y < 9) c.rect(sx + 1, 16 + y + b, sw - 2, 1, y === 5 ? PAL.gold3 : PAL.cobalt2);
    }
    // Sculpted visored sallet helm + sweeping azure crest plume
    for (let p = 0; p < 7; p++) c.rect(cx - 3 - Math.floor(p * 0.6), 4 + Math.floor(p * 0.6) + b, 3, 2, p < 3 ? PAL.cobalt3 : PAL.cobalt2);
    shadedEllipse(c, cx, 11 + b, 4.8, 4.8, PAL.stone1, PAL.stone3, PAL.stone5);
    c.rect(cx - 2, 11 + b, 6, 2, PAL.inkCool);
    c.px(cx + 1, 11 + b, PAL.gold3);
    em.px(cx + 1, 11 + b, PAL.gold3);
    // Beveled duelist Ashblade
    const tx = isAtk ? cx - 2 : cx + 15;
    const ty = isAtk ? 5 : 8 + b;
    c.line(cx + 7, 23 + b, tx, ty, PAL.stone4);
    c.line(cx + 8, 23 + b, tx + 1, ty, PAL.stone5);
    em.line(cx + 8, 21 + b, tx, ty, PAL.frost4);
  });

  mkPair('enemy_champ_nyx', (f, c, em) => {
    const isAtk = f === 2;
    const b = isAtk ? -2 : f;
    const cx = 18 + (isAtk ? 3 : 0);
    // Wind-swept crimson-lined assassin scarf
    for (let s = 0; s < 9; s++) c.rect(cx - 5 - s, 14 + Math.floor(s * 0.5) + b, 3, 2, s < 4 ? PAL.crimson2 : PAL.crimson0);
    // Crouched agile lunging legs
    c.line(cx - 2, 27, cx - 6, 37, PAL.inkWarm);
    c.line(cx + 2, 27, cx + 6, 37, PAL.stone0);
    c.rect(cx - 7, 36, 4, 2, PAL.crimson0);
    c.rect(cx + 4, 36, 4, 2, PAL.crimson0);
    // Tapered obsidian leather jerkin + blazing ember sash
    for (let y = 0; y < 12; y++) {
      const half = y < 4 ? 5 : y < 9 ? 4 : 3;
      c.rect(cx - half, 16 + y + b, half * 2, 1, y < 3 ? PAL.crimson1 : PAL.inkWarm);
    }
    c.line(cx - 4, 17 + b, cx + 3, 25 + b, PAL.crimson2);
    c.rect(cx - 4, 23 + b, 8, 2, PAL.fire3);
    // Pointed shadow-hood + blazing ember eyes
    shadedEllipse(c, cx, 11 + b, 4.8, 4.8, PAL.inkWarm, PAL.crimson0, PAL.crimson2);
    c.line(cx - 3, 7 + b, cx - 6, 9 + b, PAL.crimson1);
    c.rect(cx - 2, 11 + b, 6, 2, PAL.ink);
    c.px(cx, 11 + b, PAL.fire4);
    c.px(cx + 3, 11 + b, PAL.fire4);
    em.px(cx, 11 + b, PAL.fire5);
    em.px(cx + 3, 11 + b, PAL.fire5);
    // Twin curved blazing Ember-Knives (thick 2px curved blades!)
    c.line(cx - 6, 23 + b, cx - 13, 17 + b, PAL.fire2);
    c.line(cx - 6, 22 + b, cx - 12, 16 + b, PAL.fire4);
    c.line(cx + 7, 23 + b, cx + 14, isAtk ? 13 : 18 + b, PAL.fire2);
    c.line(cx + 7, 22 + b, cx + 13, isAtk ? 12 : 17 + b, PAL.fire4);
    em.line(cx - 7, 22 + b, cx - 12, 16 + b, PAL.fire4);
    em.line(cx + 8, 22 + b, cx + 13, isAtk ? 12 : 17 + b, PAL.fire5);
  });

  mkPair('enemy_champ_orla', (f, c, em) => {
    const isAtk = f === 2;
    const b = isAtk ? -2 : f;
    const cx = 18;
    // Feathered arrow quiver peeking behind left shoulder
    c.line(cx - 4, 16 + b, cx - 9, 9 + b, PAL.earth3);
    c.px(cx - 9, 8 + b, PAL.cream);
    c.px(cx - 7, 9 + b, PAL.frost3);
    // Ranger boots & forest-moss cloak
    c.line(cx - 2, 28, cx - 4, 37, PAL.earth1);
    c.line(cx + 2, 28, cx + 4, 37, PAL.earth2);
    for (let y = 0; y < 14; y++) {
      const half = 4 + Math.floor(y * 0.25);
      c.rect(cx - half - 1, 16 + y + b, half * 2 + 1, 1, y < 5 ? PAL.grass3 : y < 10 ? PAL.grass2 : PAL.grass1);
    }
    c.line(cx - 4, 17 + b, cx + 4, 26 + b, PAL.earth4); // leather quiver baldric
    // Expressive shaded face + wide curved slouch ranger hat + glowing storm-feather!
    shadedEllipse(c, cx, 12 + b, 4.2, 4.2, PAL.skin1, PAL.skin2, PAL.skin3);
    c.px(cx - 1, 12 + b, PAL.ink);
    c.px(cx + 2, 12 + b, PAL.ink);
    c.rect(cx - 8, 9 + b, 16, 2, PAL.earth2);
    c.rect(cx - 6, 8 + b, 12, 1, PAL.earth3);
    shadedEllipse(c, cx, 7 + b, 4.5, 2.6, PAL.grass0, PAL.grass2, PAL.grass3);
    c.line(cx + 3, 6 + b, cx + 8, 2 + b, PAL.frost4);
    em.px(cx + 8, 2 + b, PAL.frost4);
    // Runic Storm-Sling crossbow with glowing frost-arc
    c.rect(cx + 4, 20 + b, 10, 3, PAL.earth3);
    c.line(cx + 11, 15 + b, cx + 14, 21 + b, PAL.stone4);
    c.line(cx + 11, 27 + b, cx + 14, 21 + b, PAL.stone4);
    c.line(cx + 11, 16 + b, cx + 11, 26 + b, PAL.frost4);
    em.line(cx + 11, 16 + b, cx + 11, 26 + b, PAL.frost4);
  });

  mkPair('enemy_champ_vex', (f, c, em) => {
    const isAtk = f === 2;
    const b = isAtk ? -2 : f;
    const cx = 18 + (isAtk ? 2 : 0);
    // Heavy fur-trimmed northlander armored legs
    c.line(cx - 3, 28, cx - 5, 37, PAL.stone0);
    c.line(cx - 2, 28, cx - 4, 37, PAL.stone2);
    c.line(cx + 2, 28, cx + 4, 37, PAL.stone0);
    c.line(cx + 3, 28, cx + 5, 37, PAL.stone2);
    // Tapered frost-forged scale cuirass
    for (let y = 0; y < 13; y++) {
      const half = y < 4 ? 6 : y < 9 ? 5 : 4;
      c.rect(cx - half, 16 + y + b, half * 2, 1, y % 3 === 0 ? PAL.frost1 : PAL.stone1);
    }
    c.rect(cx - 4, 24 + b, 8, 2, PAL.frost2);
    // Sculpted jagged snow-wolf fur shoulder mantle!
    shadedEllipse(c, cx - 6, 17 + b, 4.2, 3.0, PAL.stone3, PAL.stone5, PAL.cream);
    shadedEllipse(c, cx + 6, 17 + b, 4.2, 3.0, PAL.stone3, PAL.stone5, PAL.cream);
    shadedEllipse(c, cx, 16 + b, 6.2, 2.4, PAL.stone3, PAL.stone5, PAL.cream);
    // Horned winter iron helm + glacial visor slit
    shadedEllipse(c, cx, 10 + b, 4.8, 4.8, PAL.stone0, PAL.frost1, PAL.frost3);
    c.line(cx - 4, 8 + b, cx - 7, 4 + b, PAL.cream);
    c.line(cx + 4, 8 + b, cx + 7, 4 + b, PAL.cream);
    c.rect(cx - 2, 10 + b, 6, 2, PAL.inkCool);
    c.rect(cx - 1, 10 + b, 4, 1, PAL.frost4);
    em.rect(cx - 1, 10 + b, 4, 1, PAL.frost4);
    // Towering Crescent Frost-Halberd
    const tx = isAtk ? cx - 5 : cx + 13;
    c.line(cx + 8, 35, tx, 5 + b, PAL.earth3);
    c.line(cx + 9, 35, tx + 1, 5 + b, PAL.earth4);
    shadedEllipse(c, tx - 1, 8 + b, 4.2, 3.5, PAL.frost1, PAL.frost3, PAL.frost4);
    c.line(tx, 5 + b, tx + 2, 1 + b, PAL.frost4);
    em.ellipse(tx - 1, 8 + b, 3, 2.5, PAL.frost4);
  });

  // Bespoke Sunken Kiln Volcanic Enemies: Cinder-Golem & Ash-Slinger!
  mkPair(
    'enemy_cinder_golem',
    (f, c, em) => {
      const b = f === 1 ? -1 : 0;
      c.rect(12, 34 + b, 8, 12, PAL.stone0);
      c.rect(24, 34 + b, 8, 12, PAL.stone0);
      shadedEllipse(c, 22, 24 + b, 13, 12, PAL.inkWarm, PAL.stone0, PAL.stone1);
      // Glowing magma core fissures across obsidian torso
      c.rect(18, 20 + b, 8, 8, PAL.fire2);
      c.rect(20, 22 + b, 4, 4, PAL.fire4);
      em.rect(18, 20 + b, 8, 8, PAL.fire3);
      em.rect(20, 22 + b, 4, 4, PAL.fire5);
      // Heavy obsidian magma fists
      shadedEllipse(c, 8, 28 + (f === 1 ? -2 : 1), 5, 6, PAL.inkWarm, PAL.stone0, PAL.fire2);
      shadedEllipse(c, 36, 28 + (f === 1 ? 1 : -2), 5, 6, PAL.inkWarm, PAL.stone0, PAL.fire2);
      em.px(8, 28 + (f === 1 ? -2 : 1), PAL.fire4);
      em.px(36, 28 + (f === 1 ? 1 : -2), PAL.fire4);
      // Horned basalt brow & burning eye slit
      shadedEllipse(c, 22, 12 + b, 7, 5.5, PAL.inkWarm, PAL.stone0, PAL.stone2);
      c.rect(18, 12 + b, 8, 2, PAL.fire4);
      em.rect(18, 12 + b, 8, 2, PAL.fire5);
    },
    44,
    48,
    44
  );

  mkPair(
    'enemy_ash_slinger',
    (f, c, em) => {
      const b = f === 1 ? -1 : 0;
      c.rect(11, 28, 4, 8, PAL.inkWarm);
      c.rect(17, 28, 4, 8, PAL.inkWarm);
      // Volcanic oil-sapper cloak + leather hood
      c.rect(10, 16 + b, 12, 13, PAL.earth1);
      c.rect(11, 17 + b, 10, 10, PAL.crimson0);
      c.rect(11, 22 + b, 10, 2, PAL.gold2);
      shadedEllipse(c, 16, 12 + b, 5, 5, PAL.earth0, PAL.earth1, PAL.earth3);
      c.rect(14, 12 + b, 5, 2, PAL.fire4);
      em.rect(14, 12 + b, 5, 2, PAL.fire4);
      // Pitch-oil flask held aloft ready to lob!
      shadedEllipse(c, 25, 16 + (f === 1 ? -2 : 0), 4, 4.5, PAL.inkWarm, PAL.blight1, PAL.blight3);
      c.rect(24, 11 + (f === 1 ? -2 : 0), 2, 2, PAL.fire4);
      em.px(25, 11 + (f === 1 ? -2 : 0), PAL.fire5);
    },
    32,
    40,
    36
  );

  // Bespoke Flooded Mill Amphibious Artillery: Silt-Spitter Toad!
  mkPair(
    'enemy_silt_spitter',
    (f, c, em) => {
      const b = f === 1 ? -2 : 0;
      // Webbed amphibious hind & fore feet
      c.rect(6, 26, 7, 3, PAL.grass0);
      c.rect(19, 26, 7, 3, PAL.grass0);
      c.rect(7, 25, 5, 2, PAL.grass1);
      c.rect(20, 25, 5, 2, PAL.grass1);
      // Plump moss-jade toad body + dark silt back warts
      shadedEllipse(c, 15, 20 + b, 10, 7.5, PAL.inkCool, PAL.grass1, PAL.grass3);
      c.px(10, 16 + b, PAL.grass0);
      c.px(13, 14 + b, PAL.grass0);
      c.px(17, 15 + b, PAL.grass0);
      // Glowing aqua vocal throat sac (puffs up on frame 1!)
      shadedEllipse(c, 22, 21 + b, f === 1 ? 5.2 : 3.8, f === 1 ? 4.2 : 3.0, PAL.water0, PAL.water2, PAL.water4);
      em.ellipse(22, 21 + b, f === 1 ? 4 : 2.8, f === 1 ? 3 : 2, PAL.water4);
      // Bulging amber amphibian eyes
      shadedEllipse(c, 18, 12 + b, 3.2, 2.8, PAL.inkCool, PAL.grass2, PAL.grass4);
      c.rect(18, 11 + b, 2, 2, PAL.gold3);
      em.px(19, 11 + b, PAL.gold3);
    },
    32,
    34,
    29
  );

  // Bespoke Sunken Kiln Volcanic Pack-Stalker: Slag-Hound!
  mkPair(
    'enemy_slag_hound',
    (f, c, em) => {
      const stride = f === 1 ? 2 : -1;
      // Obsidian legs in stalking stride
      c.line(10, 22, 8 - stride, 30, PAL.inkWarm);
      c.line(11, 22, 9 - stride, 30, PAL.stone0);
      c.line(23, 22, 25 + stride, 30, PAL.inkWarm);
      c.line(24, 22, 26 + stride, 30, PAL.stone0);
      // Volcanic ember tail
      c.line(7, 18, 2, 14 + (f === 1 ? -1 : 1), PAL.stone0);
      c.px(2, 13 + (f === 1 ? -1 : 1), PAL.fire4);
      em.rect(1, 13 + (f === 1 ? -1 : 1), 2, 2, PAL.fire4);
      // Basalt-plated hound torso with glowing magma rib-vents
      shadedEllipse(c, 17, 19, 10, 5.5, PAL.inkWarm, PAL.stone0, PAL.stone1);
      c.rect(12, 18, 2, 3, PAL.fire3);
      c.rect(16, 17, 2, 4, PAL.fire4);
      c.rect(20, 18, 2, 3, PAL.fire3);
      em.rect(12, 18, 2, 3, PAL.fire3);
      em.rect(16, 17, 2, 4, PAL.fire5);
      em.rect(20, 18, 2, 3, PAL.fire3);
      // Angular basalt wolf head + burning amber eye + molten fangs
      shadedEllipse(c, 27, 14, 5.5, 4.5, PAL.inkWarm, PAL.stone0, PAL.stone2);
      c.line(24, 10, 23, 6, PAL.stone1);
      c.line(27, 10, 28, 6, PAL.stone2);
      c.rect(28, 13, 2, 2, PAL.fire5);
      em.rect(28, 13, 2, 2, PAL.fire5);
      c.rect(29, 17, 3, 1, PAL.fire3);
      em.px(30, 17, PAL.fire4);
    },
    36,
    34,
    31
  );
}

// ============================================================================
// 4. PETS & NPCS
// ============================================================================
function buildPetsAndNPCs(): void {
  const mkPet = (name: string, drawFn: (f: number, ev: boolean, c: PixelCanvas, em: PixelCanvas) => void) => {
    for (const ev of [false, true]) {
      const suf = ev ? '_apex' : '';
      for (let f = 0; f < 2; f++) {
        const c = new PixelCanvas(28, 28);
        const em = new PixelCanvas(28, 28);
        drawFn(f, ev, c, em);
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

  // NPCs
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
    // Sturdy leather boots & legs
    c.rect(12, 31, 4, 8, PAL.stone0);
    c.rect(19, 31, 4, 8, PAL.stone0);
    c.rect(13, 32, 2, 6, PAL.earth1);
    c.rect(20, 32, 2, 6, PAL.earth1);
    // Tapered blacksmith shoulders & broad leather forge apron!
    shadedEllipse(c, 18, 22 + b, 8, 6.5, PAL.earth1, PAL.earth2, PAL.earth3);
    c.rect(12, 20 + b, 11, 12, PAL.earth1); // leather apron
    c.rect(13, 21 + b, 9, 9, PAL.earth2);
    c.rect(12, 25 + b, 11, 2, PAL.gold2); // brass forge belt
    c.px(17, 25 + b, PAL.gold3);
    // Rounded muscular arms
    shadedEllipse(c, 9, 22 + b, 2.5, 4.5, PAL.skin1, PAL.skin2, PAL.skin3);
    shadedEllipse(c, 26, 22 + b, 2.5, 4.5, PAL.skin1, PAL.skin2, PAL.skin3);
    // Left hand iron forge tongs with glowing ember tip
    c.line(8, 26 + b, 5, 31 + b, PAL.stone3);
    c.px(5, 31 + b, PAL.fire4);
    em.px(5, 31 + b, PAL.fire4);
    // Distinct bearded blacksmith head + dark hair + eye patch + expressive eye
    shadedEllipse(c, 18, 12 + b, 5, 5, PAL.skin1, PAL.skin2, PAL.skin3);
    shadedEllipse(c, 18, 9 + b, 5, 2.5, PAL.earth0, PAL.earth1, PAL.earth2);
    shadedEllipse(c, 18, 16 + b, 4.5, 3, PAL.stone1, PAL.stone2, PAL.stone3); // sculpted iron-grey beard
    c.rect(14, 11 + b, 3, 2, PAL.inkWarm); // signature one-eyed smith eyepatch!
    c.px(20, 12 + b, PAL.ink);
    // Animated heavy forging hammer raising & striking!
    const hy = f === 0 ? 12 : 20;
    c.line(26, 24 + b, 30, hy + b, PAL.earth4);
    c.rect(28, hy - 2 + b, 6, 4, PAL.stone3);
    c.rect(29, hy - 2 + b, 4, 1, PAL.stone5);
    if (f === 1) em.rect(31, hy + 1 + b, 2, 2, PAL.fire4);
  });

  // SCULPTED 3/4 ISOMETRIC OAKHAVEN NPCS (grounded silhouettes, warm clothing folds & living props!)
  mkNpc('mira', (f, c) => {
    const b = f;
    // 3/4 stance ranger boots & layered indigo surveyor cloak
    c.rect(12, 31, 4, 8, PAL.earth1);
    c.rect(19, 30, 4, 9, PAL.earth0);
    for (let y = 0; y < 16; y++)
      c.rect(12 - Math.floor(y * 0.14), 17 + y + b, 11 + Math.floor(y * 0.28), 1, y < 5 ? PAL.cobalt2 : y < 11 ? PAL.cobalt1 : PAL.inkCool);
    shadedEllipse(c, 17, 19 + b, 7.5, 3.2, PAL.cobalt1, PAL.cobalt2, PAL.cobalt3);
    c.line(12, 18 + b, 22, 28 + b, PAL.earth4); // surveyor leather baldric
    c.px(17, 23 + b, PAL.gold3); // brass compass clasp
    // Expressive 3/4 auburn braid + warm face
    shadedEllipse(c, 17, 11 + b, 5.2, 5, PAL.autumn0, PAL.autumn2, PAL.autumn3);
    c.rect(11, 13 + b, 3, 7, PAL.autumn1); // flowing side braid
    shadedEllipse(c, 19, 12 + b, 3.2, 3, PAL.skin1, PAL.skin2, PAL.skin3);
    c.px(18, 12 + b, PAL.ink);
    c.px(21, 12 + b, PAL.ink);
    // Unrolled frontier parchment chart held out
    c.rect(23, 20 + b, 7, 8, PAL.cream);
    c.rect(23, 20 + b, 7, 1, PAL.earth3);
    c.rect(24, 22 + b, 5, 1, PAL.earth2);
    c.rect(24, 25 + b, 4, 1, PAL.crimson2);
  });

  mkNpc('orin', (f, c, em) => {
    const b = f;
    // Warm 3/4 archivist sage mantle with hood folds & gilded stole
    for (let y = 0; y < 22; y++)
      c.rect(11 - Math.floor(y * 0.14), 18 + y + b, 13 + Math.floor(y * 0.28), 1, y < 7 ? PAL.autumn1 : y < 15 ? PAL.earth2 : PAL.earth1);
    c.rect(17, 19 + b, 4, 19, PAL.gold2);
    c.rect(18, 19 + b, 2, 19, PAL.gold3);
    c.rect(9, 20 + b, 4, 9, PAL.earth1);
    c.rect(23, 20 + b, 4, 9, PAL.earth2);
    // Expressive sage hood + flowing white beard + soft crinkled eyes
    shadedEllipse(c, 17, 12 + b, 5.5, 5, PAL.earth1, PAL.autumn1, PAL.autumn2);
    shadedEllipse(c, 19, 12 + b, 3.2, 2.8, PAL.skin1, PAL.skin2, PAL.skin3);
    c.px(18, 11 + b, PAL.ink);
    c.px(21, 11 + b, PAL.ink);
    shadedEllipse(c, 19, 17 + b, 4, 4.5, PAL.stone4, PAL.cream, PAL.cream);
    // Glowing brass Sigil-lantern staff
    c.line(27, 38, 28, 11 + b, PAL.earth3);
    c.rect(26, 13 + b, 5, 6, PAL.gold2);
    c.rect(27, 14 + b, 3, 4, PAL.fire4);
    em.rect(27, 14 + b, 3, 4, PAL.fire4);
  });

  mkNpc('pip', (f, c, em) => {
    const b = f;
    // Cozy 3/4 frontier caretaker stance with straw sunhat, red scarf & brimming berry basket!
    c.rect(13, 32, 3, 7, PAL.earth1);
    c.rect(19, 31, 3, 8, PAL.earth0);
    for (let y = 0; y < 13; y++) c.rect(11 - Math.floor(y * 0.1), 20 + y + b, 12 + Math.floor(y * 0.2), 1, y < 5 ? PAL.grass3 : PAL.grass2);
    c.rect(11, 26 + b, 13, 2, PAL.earth3);
    c.rect(11, 19 + b, 13, 3, PAL.crimson2);
    c.rect(10, 21 + b, 4, 6, PAL.crimson1); // fluttering crimson scarf tail
    shadedEllipse(c, 18, 16 + b, 4.2, 3.8, PAL.skin1, PAL.skin2, PAL.skin3);
    c.px(17, 16 + b, PAL.ink);
    c.px(20, 16 + b, PAL.ink);
    c.px(16, 17 + b, PAL.rose);
    c.px(21, 17 + b, PAL.rose);
    // Sculpted woven straw hat (curved brim, NOT a flat bar!)
    shadedEllipse(c, 18, 12 + b, 8, 2.5, PAL.autumn2, PAL.autumn3, PAL.autumn4);
    shadedEllipse(c, 18, 9 + b, 5, 3, PAL.autumn2, PAL.autumn3, PAL.autumn5);
    c.rect(13, 11 + b, 10, 1, PAL.crimson2);
    // Woven sunberry satchel basket
    c.rect(24, 25 + b, 7, 7, PAL.earth2);
    c.rect(25, 26 + b, 5, 5, PAL.earth3);
    c.rect(25, 24 + b, 5, 2, PAL.fire4);
    em.rect(25, 24 + b, 5, 2, PAL.fire4);
  });
}

// ============================================================================
// 5. TRUE 2:1 ISOMETRIC ARCHITECTURE, CIRCULAR RUNIC HEARTH BASIN & POI PROPS!
// ============================================================================
function buildProps(): void {
  // SCULPTED CIRCULAR RUNIC STONE HEARTHFIRE BASIN (NO GOALPOST! 68x64)
  for (let f = 0; f < 3; f++) {
    const c = new PixelCanvas(68, 64);
    const em = new PixelCanvas(68, 64);
    // Stepped concentric carved basalt & limestone altar basin
    c.ellipse(34, 48, 26, 12, PAL.stone0);
    c.ellipse(34, 46, 25, 11, PAL.stone1);
    c.ellipse(34, 44, 22, 9.5, PAL.stone3);
    // 4 carved brass/rune cornerstone bollards around the hearth ring!
    for (const [bx, by] of [
      [15, 42],
      [53, 42],
      [25, 35],
      [43, 35],
    ]) {
      c.rect(bx - 2, by - 7, 5, 9, PAL.stone2);
      c.rect(bx - 2, by - 8, 5, 2, PAL.gold2);
      c.px(bx, by - 4, PAL.fire4);
      em.px(bx, by - 4, PAL.fire4);
    }
    // Deep glowing iron brazier firepit + crossed charred oak logs
    c.ellipse(34, 43, 16, 7, PAL.stone0);
    c.ellipse(34, 43, 13, 5.5, PAL.fire0);
    c.line(23, 42, 45, 45, PAL.earth1);
    c.line(24, 45, 44, 41, PAL.earth2);
    c.ellipse(34, 42, 10, 4, PAL.fire2);
    em.ellipse(34, 42, 11, 4.5, PAL.fire2);
    // Roaring sculpted multi-tongue bonfire flames!
    const sw = f === 0 ? -2 : f === 2 ? 2 : 0;
    shadedEllipse(c, 34 + sw, 33, 9.5, 12, PAL.fire1, PAL.fire2, PAL.fire3, PAL.fire5);
    shadedEllipse(c, 28 - sw, 37, 5, 7, PAL.fire1, PAL.fire2, PAL.fire4);
    shadedEllipse(c, 40 + sw, 37, 5, 7, PAL.fire1, PAL.fire2, PAL.fire4);
    c.ellipse(34 - sw, 21, 3.5, 5, PAL.fire3);
    c.ellipse(34, 36, 4.5, 6.5, PAL.fire5);
    em.ellipse(34 + sw, 32, 9, 12, PAL.fire3);
    em.ellipse(34, 35, 5, 7, PAL.fire5);
    // Rising embers
    c.px(25 + f * 4, 15 - f, PAL.fire4);
    c.px(42 - f * 3, 13 + f, PAL.fire5);
    em.px(25 + f * 4, 15 - f, PAL.fire4);
    em.px(42 - f * 3, 13 + f, PAL.fire5);
    c.outline(PAL.inkWarm);
    addSprite(`prop_hearth_${f}`, c, 34, 52, em);
  }

  // PROPERLY SCALED TRUE 2:1 ISOMETRIC TIMBER-FRAME COTTAGE (92x88 — 2.2x NPC height!)
  {
    const c = new PixelCanvas(92, 88);
    const em = new PixelCanvas(92, 88);
    // Exact 2:1 diamond base: Left (12, 66), Front (46, 83), Right (80, 66), wallH = 30px!
    // Left SW plaster wall (sunlit cream + dark oak timber beams + stone plinth + arched oak door)
    for (let x = 12; x <= 46; x++) {
      const baseY = Math.round(66 + (x - 12) * 0.5);
      for (let h = 0; h < 30; h++) {
        const isTimber = x <= 14 || x === 29 || x >= 44 || h <= 1 || h === 15 || h >= 28;
        c.px(x, baseY - h, isTimber ? PAL.earth1 : h < 6 ? PAL.stone2 : PAL.cream);
      }
    }
    // Arched oak front door + brass handle + sunlit windowbox
    for (let x = 20; x <= 28; x++) {
      const baseY = Math.round(66 + (x - 12) * 0.5);
      const archH = x === 20 || x === 28 ? 15 : 17;
      for (let h = 1; h < archH; h++) c.px(x, baseY - h, h === archH - 1 ? PAL.earth1 : PAL.earth2);
    }
    c.px(26, 65, PAL.gold3);

    // Right SE shaded plaster wall + warm glowing candlelit mullioned window!
    for (let x = 46; x <= 80; x++) {
      const baseY = Math.round(83 - (x - 46) * 0.5);
      for (let h = 0; h < 30; h++) {
        const isTimber = x <= 47 || x === 63 || x >= 78 || h <= 1 || h === 15 || h >= 28;
        c.px(x, baseY - h, isTimber ? PAL.earth0 : h < 6 ? PAL.stone1 : PAL.earth5);
      }
    }
    // Grounded dark cobblestone foundation plinth & porch stoop (grounds cottage naturally into earth!)
    for (let x = 10; x <= 46; x++) {
      const baseY = Math.round(67 + (x - 10) * 0.5);
      for (let h = 0; h < 6; h++) c.px(x, baseY - h, (x + h) % 6 === 0 ? PAL.stone0 : PAL.stone1);
    }
    for (let x = 46; x <= 82; x++) {
      const baseY = Math.round(85 - (x - 46) * 0.5);
      for (let h = 0; h < 6; h++) c.px(x, baseY - h, (x + h) % 6 === 0 ? PAL.inkWarm : PAL.stone0);
    }
    // Softened warm leaded glass window panes (warm oak mullions instead of harsh black grid!)
    for (let x = 53; x <= 71; x++) {
      const baseY = Math.round(83 - (x - 46) * 0.5);
      for (let h = 11; h <= 21; h++) {
        const frame = x === 53 || x === 62 || x === 71 || h === 11 || h === 16 || h === 21;
        c.px(x, baseY - h, frame ? PAL.earth2 : h > 16 ? PAL.fire5 : PAL.fire4);
        if (!frame) em.px(x, baseY - h, PAL.fire3);
      }
    }

    // Mathematically Accurate 2:1 Gable Roof with stepped sunlit shingles + clean oak eaves!
    for (let s = 0; s <= 34; s++) {
      const rx = 27 + s;
      const ry = Math.round(17 + s * 0.5);
      // Front-left sunlit terracotta/autumn-shingle slope
      const exL = 8 + s;
      const eyL = Math.round(36 + s * 0.5);
      const shCol = s % 5 === 0 ? PAL.autumn3 : s % 2 === 0 ? PAL.crimson2 : PAL.crimson1;
      c.line(rx, ry, exL, eyL, shCol);
      c.line(rx, ry + 1, exL, eyL + 1, PAL.crimson1);
      // Back-right shaded slope
      const exR = 48 + s;
      const eyR = Math.round(19 + s * 0.5);
      c.line(rx, ry, exR, eyR, s % 4 === 0 ? PAL.crimson1 : PAL.crimson0);
    }
    // Warm oak fascia eaves & flowerbox below sunlit window
    c.line(8, 37, 42, 54, PAL.earth2);
    c.line(8, 38, 42, 55, PAL.earth1);
    for (let x = 54; x <= 70; x++) {
      const baseY = Math.round(83 - (x - 46) * 0.5);
      c.px(x, baseY - 9, PAL.earth2);
      c.px(x, baseY - 10, x % 3 === 0 ? PAL.autumn4 : PAL.grass3);
    }
    // Warm timber gable triangle closing SE peak cleanly
    for (let gx = 46; gx <= 80; gx++) {
      const eaveY = Math.round(53 - (gx - 46) * 0.5);
      const peakX = 61;
      const peakY = 34;
      const topY = gx <= peakX ? Math.round(53 - (gx - 46) * 1.25) : Math.round(peakY + (gx - peakX) * 0.12);
      for (let y = Math.min(eaveY, topY); y <= eaveY; y++) {
        c.px(gx, y, y === topY || gx === 61 ? PAL.earth1 : PAL.earth5);
      }
    }
    // Ridge beam highlight + tall stone chimney with warm brick rim
    c.line(27, 17, 61, 34, PAL.autumn4);
    c.rect(56, 8, 9, 20, PAL.stone2);
    c.rect(57, 8, 4, 19, PAL.stone3);
    c.rect(55, 7, 11, 3, PAL.stone4);
    c.outline(PAL.earth0);
    addSprite('prop_cottage', c, 46, 82, em);
  }

  // MONUMENTAL LANDMARK 1: Flooded Mill Waterwheel House (True 2:1 Isometric Stone Mill + Grounded Stone Flume, ZERO floating cyan oval!)
  {
    const c = new PixelCanvas(84, 82);
    const em = new PixelCanvas(84, 82);
    // Weathered stone & moss isometric millhouse walls
    for (let x = 14; x <= 46; x++) {
      const by = Math.round(58 + (x - 14) * 0.5);
      for (let h = 0; h < 28; h++) {
        const col = h < 6 ? PAL.mire1 : h % 6 === 0 || x % 8 === 0 ? PAL.stone1 : PAL.stone2;
        c.px(x, by - h, col);
      }
    }
    for (let x = 46; x <= 74; x++) {
      const by = Math.round(74 - (x - 46) * 0.5);
      for (let h = 0; h < 28; h++) {
        const col = h < 6 ? PAL.mire0 : h % 6 === 0 ? PAL.stone0 : PAL.stone1;
        c.px(x, by - h, col);
      }
    }
    // Warm recessed lantern window on SW mill wall
    for (let x = 24; x <= 31; x++) {
      const by = Math.round(45 + (x - 24) * 0.5);
      for (let h = 0; h < 7; h++) {
        c.px(x, by - h, PAL.fire4);
        em.px(x, by - h, PAL.fire3);
      }
    }
    // Pitched slate-moss isometric roof with timber ridge
    for (let s = 0; s <= 32; s++) {
      c.line(28 + s, Math.round(16 + s * 0.5), 10 + s, Math.round(32 + s * 0.5), s % 3 === 0 ? PAL.grass1 : PAL.stone2);
      c.line(28 + s, Math.round(16 + s * 0.5), 46 + s, Math.round(18 + s * 0.5), PAL.stone0);
    }
    c.line(28, 16, 60, 32, PAL.earth4);
    // Grounded isometric stone mill-race trough under the wheel
    for (let x = 48; x <= 74; x++) {
      const ty = Math.round(74 - (x - 48) * 0.45);
      c.rect(x, ty - 2, 1, 5, PAL.stone0);
      c.px(x, ty - 1, PAL.water2);
      if (x % 3 === 0) c.px(x, ty - 2, PAL.water4);
    }
    // Giant spoked oak Waterwheel mounted flush on SE wall (perspective-compressed oval!)
    c.ellipse(62, 54, 12, 16, PAL.earth0);
    c.ellipse(62, 54, 10, 14, PAL.earth2);
    c.ellipse(62, 54, 6, 9, PAL.stone0);
    for (let a = 0; a < 8; a++) {
      const ang = (Math.PI * 2 * a) / 8;
      c.line(62, 54, Math.round(62 + Math.cos(ang) * 11), Math.round(54 + Math.sin(ang) * 15), PAL.earth4);
    }
    c.ellipse(62, 54, 2.5, 3, PAL.stone3);
    // Subtle natural foam droplets falling from wheel paddles (NO glowing oval!)
    for (const [fx, fy] of [[56, 67], [60, 68], [64, 66], [68, 65], [62, 70]]) {
      c.rect(fx, fy, 2, 1, PAL.water4);
    }
    c.outline(PAL.inkWarm);
    addSprite('prop_waterwheel', c, 44, 74, em);
  }

  // MONUMENTAL LANDMARK 2: Thornwatch Bastion Watchkeep (True 2:1 Isometric Stone Keep matching Oakhaven Cottage perspective!)
  {
    const c = new PixelCanvas(92, 88);
    const em = new PixelCanvas(92, 88);
    // Grounded 2:1 isometric stone fortress courtyard plinth (apex x=46, y=82)
    // SW lit stone curtain wall (x: 12 -> 46, y: 65 -> 82)
    for (let x = 12; x <= 46; x++) {
      const by = Math.round(65 + (x - 12) * 0.5);
      const isGate = x >= 24 && x <= 34;
      for (let h = 0; h < 38; h++) {
        if (isGate && h < 18 - Math.floor(Math.abs(x - 29) * 0.7)) {
          c.px(x, by - h, PAL.ink);
        } else {
          const mortar = h % 6 === 0 || (x + (Math.floor(h / 6) % 2) * 4) % 8 === 0;
          c.px(x, by - h, mortar ? PAL.stone1 : h > 34 ? PAL.stone4 : PAL.stone3);
        }
      }
      // Iron portcullis teeth at top of archway
      if (isGate && x % 3 === 0) c.rect(x, by - 16, 1, 5, PAL.stone2);
    }
    // SE shadowed flank wall (x: 46 -> 80, y: 82 -> 65)
    for (let x = 46; x <= 80; x++) {
      const by = Math.round(82 - (x - 46) * 0.5);
      for (let h = 0; h < 38; h++) {
        const mortar = h % 6 === 0 || (x + (Math.floor(h / 6) % 2) * 4) % 8 === 0;
        c.px(x, by - h, mortar ? PAL.stone0 : h > 34 ? PAL.stone2 : PAL.stone1);
      }
    }
    // Isometric battlement deck top (diamond x: 12..80, center x=46, y=27)
    for (let y = 10; y <= 44; y++) {
      const dy = Math.abs(y - 27);
      const halfW = Math.round((17 - dy) * 2);
      if (halfW <= 0) continue;
      for (let x = 46 - halfW; x <= 46 + halfW; x++) {
        c.px(x, y, (x + y) % 7 === 0 ? PAL.stone1 : PAL.stone2);
      }
    }
    // Isometric crenellated merlons stepping cleanly along both SW and SE upper rims!
    for (let i = 0; i < 6; i++) {
      const mxL = 13 + i * 6;
      const myL = Math.round(27 + (mxL - 12) * 0.5);
      c.rect(mxL, myL - 6, 4, 6, PAL.stone4);
      c.rect(mxL + 3, myL - 6, 1, 6, PAL.stone2);
      const mxR = 48 + i * 6;
      const myR = Math.round(44 - (mxR - 46) * 0.5);
      c.rect(mxR, myR - 6, 4, 6, PAL.stone2);
      c.rect(mxR, myR - 6, 2, 2, PAL.stone3);
    }
    // Raised central isometric corner keep tower (x: 34..58)
    for (let x = 34; x <= 46; x++) {
      const by = Math.round(28 + (x - 34) * 0.5);
      for (let h = 0; h < 18; h++) c.px(x, by - h, h % 5 === 0 ? PAL.stone1 : PAL.stone3);
    }
    for (let x = 46; x <= 58; x++) {
      const by = Math.round(34 - (x - 46) * 0.5);
      for (let h = 0; h < 18; h++) c.px(x, by - h, h % 5 === 0 ? PAL.stone0 : PAL.stone1);
    }
    c.isoDiamond(34, 8, 24, 12, () => PAL.stone3);
    // Warm lit watchtower arrow-slit + crimson Thornwatch banner hanging on SW bastion wall + braziers!
    c.rect(39, 19, 3, 5, PAL.fire4);
    em.rect(39, 19, 3, 5, PAL.fire3);
    for (let x = 16; x <= 21; x++) {
      const by = Math.round(52 + (x - 16) * 0.5);
      c.rect(x, by - 14, 1, 14, x === 18 || x === 19 ? PAL.gold2 : PAL.crimson2);
    }
    for (let x = 37; x <= 42; x++) {
      const by = Math.round(62 + (x - 37) * 0.5);
      c.rect(x, by - 14, 1, 14, x === 39 || x === 40 ? PAL.gold2 : PAL.crimson2);
    }
    // Glowing hearth sconce above the arched portcullis
    c.rect(28, 48, 4, 4, PAL.fire4);
    em.rect(28, 48, 4, 4, PAL.fire5);
    c.outline(PAL.ink);
    addSprite('prop_gatehouse', c, 46, 82, em);
  }

  // MONUMENTAL LANDMARK 3: Whispering Barrow Megalithic Rune Archway (True 2:1 Isometric Standing Trilithon + Recessed Rift Plane!)
  {
    const c = new PixelCanvas(82, 82);
    const em = new PixelCanvas(82, 82);
    // Stepped 2:1 isometric weathered stone cairn plinth
    c.isoDiamond(8, 52, 66, 26, (x, y) => ((x + y) % 5 === 0 ? PAL.stone1 : PAL.stone2));
    c.isoSkirt(8, 52, 66, 26, 4, () => PAL.stone1, () => PAL.stone0);
    // Back-left standing monolith (isometric beveled pillar: lit SW face + shadowed SE face)
    for (let x = 18; x <= 28; x++) {
      const by = Math.round(57 + (x - 18) * 0.5);
      for (let h = 0; h < 40; h++) c.px(x, by - h, h % 8 === 0 ? PAL.stone1 : PAL.stone3);
    }
    for (let x = 28; x <= 34; x++) {
      const by = Math.round(62 - (x - 28) * 0.5);
      for (let h = 0; h < 40; h++) c.px(x, by - h, PAL.stone1);
    }
    // Front-right standing monolith (angled along isometric NE-SW axis!)
    for (let x = 48; x <= 58; x++) {
      const by = Math.round(65 + (x - 48) * 0.5);
      for (let h = 0; h < 40; h++) c.px(x, by - h, h % 8 === 0 ? PAL.stone1 : PAL.stone3);
    }
    for (let x = 58; x <= 64; x++) {
      const by = Math.round(70 - (x - 58) * 0.5);
      for (let h = 0; h < 40; h++) c.px(x, by - h, PAL.stone0);
    }
    // Recessed shimmering spectral Rift plane angled inside the megalith opening!
    c.ellipse(41, 47, 10, 15, PAL.frost0);
    c.ellipse(41, 47, 7, 12, PAL.frost2);
    em.ellipse(41, 47, 7, 12, PAL.frost3);
    em.ellipse(41, 46, 3.5, 7, PAL.frost4);
    // Heavy angled isometric capstone lintel spanning both standing stones!
    for (let x = 14; x <= 62; x++) {
      const by = Math.round(19 + (x - 14) * 0.25);
      for (let h = 0; h < 11; h++) {
        c.px(x, by - h, h > 8 ? PAL.stone4 : h < 2 ? PAL.stone1 : PAL.stone3);
      }
      // Top shadowed beveled stone ledge
      for (let d = 1; d <= 5; d++) c.px(x + d, by - 11 - Math.floor(d * 0.4), d > 3 ? PAL.stone2 : PAL.stone4);
    }
    // Carved glowing Barrow frost-blue runic glyphs along monoliths & capstone!
    for (const [rx, ry] of [
      [22, 32],
      [22, 44],
      [52, 40],
      [52, 52],
      [38, 17],
    ]) {
      c.rect(rx, ry, 3, 4, PAL.frost3);
      em.rect(rx, ry, 3, 4, PAL.frost4);
    }
    c.outline(PAL.ink);
    addSprite('prop_cairn', c, 41, 74, em);
  }

  // MONUMENTAL LANDMARK 4: Cathedral-Grade Wrought-Iron Cracked Furnace-Heart Crucible (84x86)
  {
    const c = new PixelCanvas(84, 86);
    const em = new PixelCanvas(84, 86);
    // Stepped octagonal volcanic basalt altar plinth + riveted foundry ironwork
    shadedEllipse(c, 42, 70, 35, 13, PAL.ink, PAL.stone0, PAL.stone1);
    shadedEllipse(c, 42, 64, 29, 10, PAL.stone0, PAL.stone1, PAL.stone2);
    // Flanking heavy foundry buttress towers
    c.rect(13, 38, 10, 28, PAL.stone1);
    c.rect(14, 38, 4, 26, PAL.stone2);
    c.rect(61, 38, 10, 28, PAL.stone1);
    c.rect(62, 38, 4, 26, PAL.stone2);
    c.rect(11, 35, 14, 4, PAL.stone3);
    c.rect(59, 35, 14, 4, PAL.stone3);
    // Tapered wrought-iron furnace chamber
    for (let y = 18; y <= 63; y++) {
      const half = 17 + Math.floor((y - 18) * 0.14);
      c.rect(42 - half, y, half * 2, 1, y % 8 === 0 ? PAL.stone0 : PAL.stone1);
      c.rect(42 - half + 2, y, 5, 1, PAL.stone2);
    }
    // Ornate riveted brass containment rings + Gothic crown spire
    c.rect(17, 15, 50, 5, PAL.stone2);
    c.rect(19, 13, 46, 3, PAL.gold2);
    c.rect(24, 9, 36, 4, PAL.stone1);
    c.rect(28, 7, 28, 3, PAL.stone3);
    c.rect(18, 36, 48, 3, PAL.gold2);
    c.rect(18, 55, 48, 3, PAL.gold2);
    // Molten Furnace-Heart crystal inside the wrought-iron cage (iron bars MASKED cleanly out of emissive!)
    shadedEllipse(c, 42, 46, 13, 14, PAL.fire0, PAL.fire2, PAL.fire4);
    em.ellipse(42, 46, 12, 13, PAL.fire2);
    em.ellipse(42, 46, 6, 8, PAL.fire4);
    // Heavy wrought-iron containment cage ribs + cross-brace (dark iron OVER the molten heart — zero egg blob!)
    for (const gx of [33, 42, 51]) {
      c.rect(gx - 1, 22, 3, 39, PAL.stone0);
      c.rect(gx - 1, 22, 1, 39, PAL.stone2);
      em.rect(gx - 1, 22, 3, 39, PAL.clear);
    }
    c.rect(25, 45, 34, 3, PAL.stone0);
    c.rect(25, 45, 34, 1, PAL.gold2);
    em.rect(25, 45, 34, 3, PAL.clear);
    // Glowing volcanic fracture cracks radiating through outer basalt flanks
    for (const [x0, y0, x1, y1] of [
      [21, 30, 29, 41],
      [62, 29, 54, 41],
      [24, 58, 33, 52],
      [59, 58, 51, 52],
    ]) {
      c.line(x0, y0, x1, y1, PAL.fire3);
      em.line(x0, y0, x1, y1, PAL.fire3);
    }
    // Flickering golden chimney vent flame inside crown
    shadedEllipse(c, 42, 11, 7, 4, PAL.fire1, PAL.fire3, PAL.fire4);
    em.ellipse(42, 11, 6, 3.5, PAL.fire3);
    c.outline(PAL.ink);
    addSprite('prop_furnace', c, 42, 74, em);
  }

  // Bespoke Tunic/BotW Cracked Ancient Ruin Monolith Vault Seal (36x42 — unmistakable masonry wall with golden rune fissures!)
  {
    const sw = new PixelCanvas(36, 42);
    const swEm = new PixelCanvas(36, 42);
    // Weathered stone rubble foundation & stepped ashlar masonry blocks
    shadedEllipse(sw, 18, 35, 14, 5, PAL.stone0, PAL.stone1, PAL.stone2);
    sw.rect(7, 13, 22, 23, PAL.stone1);
    sw.rect(8, 13, 10, 22, PAL.stone2);
    sw.rect(5, 9, 26, 5, PAL.stone2);
    sw.rect(6, 8, 22, 3, PAL.stone3);
    // Masonry block mortar seams & mossy cap
    sw.rect(7, 20, 22, 1, PAL.stone0);
    sw.rect(7, 28, 22, 1, PAL.stone0);
    sw.rect(18, 13, 1, 7, PAL.stone0);
    sw.rect(13, 21, 1, 7, PAL.stone0);
    sw.rect(22, 21, 1, 7, PAL.stone0);
    sw.rect(6, 9, 6, 3, PAL.grass1);
    sw.rect(24, 10, 5, 2, PAL.grass2);
    // Subtle weathered warm amber-gold ancient rune fissure splitting the stone vault seal (natural, NOT stark white!)
    const crackPts: Array<[number, number, number, number]> = [
      [17, 13, 14, 19],
      [14, 19, 20, 24],
      [20, 24, 15, 32],
      [18, 22, 23, 19],
      [15, 25, 11, 28],
    ];
    for (const [x0, y0, x1, y1] of crackPts) {
      sw.line(x0 - 1, y0, x1 - 1, y1, PAL.inkWarm);
      sw.line(x0 + 1, y0, x1 + 1, y1, PAL.inkWarm);
      sw.line(x0, y0, x1, y1, PAL.fire2);
      swEm.line(x0, y0, x1, y1, PAL.fire3);
    }
    sw.rect(16, 22, 3, 3, PAL.fire4);
    swEm.rect(16, 22, 3, 3, PAL.fire4);
    sw.outline(PAL.inkWarm);
    addSprite('prop_secret_wall', sw, 18, 37, swEm);
  }

  // Organic Wind-Swept Autumn Birch Trees (2 variants)
  for (let v = 0; v < 2; v++) {
    const c = new PixelCanvas(56, 72);
    c.rect(25, 34, 6, 30, PAL.cream);
    c.rect(29, 34, 2, 30, PAL.stone4);
    c.line(25, 62, 21, 65, PAL.stone4);
    c.line(30, 62, 34, 65, PAL.stone3);
    c.line(27, 38, 18, 28, PAL.cream);
    c.line(28, 35, 37, 26, PAL.cream);
    for (let y = 37; y < 60; y += 5) c.rect(26, y, 3, 1, PAL.stone1);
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
    for (let y = 6; y < 38; y++) {
      for (let x = 6; x < 50; x++) {
        if (c.get(x, y)[3] > 0 && hash2(x, y, 1200 + v) > 0.9) c.px(x, y, PAL.autumn5);
      }
    }
    c.outline(PAL.inkWarm);
    addSprite(`prop_birch_${v}`, c, 28, 65);
  }

  // Evergreen Pine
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
          c.px(25 + dx, ty + dy, dx < 0 && dy < 6 ? PAL.grass3 : dy < 8 ? PAL.grass2 : PAL.grass1);
        }
      }
    }
    c.outline(PAL.inkCool);
    addSprite('prop_pine', c, 25, 64);
  }

  // Scorched Ash Tree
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

  // Stone Brazier
  for (let st = 0; st < 3; st++) {
    const c = new PixelCanvas(28, 36);
    const em = new PixelCanvas(28, 36);
    // Fluted carved stone brazier pedestal + flared fire-bowl (unmistakable even when unlit!)
    c.rect(8, 29, 12, 4, PAL.stone0);
    c.rect(9, 28, 10, 2, PAL.stone2);
    c.rect(11, 21, 6, 8, PAL.stone1);
    c.rect(12, 21, 3, 7, PAL.stone3);
    c.rect(6, 16, 16, 6, PAL.stone2);
    c.rect(7, 16, 7, 5, PAL.stone4);
    c.rect(7, 15, 14, 2, PAL.stone0);
    if (st === 0) {
      // Dark stacked charcoal bed + faint interactive frost-blue ward glint on unlit Barrow braziers!
      c.ellipse(14, 15, 5.5, 2.2, PAL.ink);
      c.px(11, 14, PAL.frost3);
      c.px(14, 15, PAL.frost4);
      c.px(17, 14, PAL.frost3);
      em.px(14, 15, PAL.frost3);
      c.rect(12, 24, 4, 2, PAL.frost2);
      em.rect(13, 24, 2, 2, PAL.frost3);
    } else {
      const sw = st === 1 ? -1 : 1;
      shadedEllipse(c, 14 + sw, 11, 4.5, 6, PAL.fire1, PAL.fire2, PAL.fire4);
      em.ellipse(14 + sw, 11, 5, 6.5, PAL.fire3);
      em.ellipse(14, 12, 2.5, 3.5, PAL.fire5);
    }
    c.outline(PAL.ink);
    addSprite(st === 0 ? 'prop_brazier_off' : `prop_brazier_on_${st - 1}`, c, 14, 32, em);
  }

  // Obelisk, Lore Stone, Wayshrine, Treasure Chest, Pet Cage!
  {
    const ob = new PixelCanvas(36, 62);
    const obEm = new PixelCanvas(36, 62);
    // Weathered Carved Ancient Stone Pillar (replaces server-rack squares!)
    ob.rect(7, 50, 22, 6, PAL.stone0);
    ob.rect(9, 46, 18, 5, PAL.stone2);
    ob.rect(9, 46, 9, 4, PAL.stone3);
    // Fluted column shaft
    ob.rect(11, 16, 14, 31, PAL.stone1);
    ob.rect(12, 16, 5, 30, PAL.stone2);
    ob.rect(14, 17, 2, 28, PAL.stone3);
    ob.rect(19, 17, 2, 28, PAL.stone0);
    // Cracked mossy stone capital
    ob.rect(8, 11, 20, 5, PAL.stone2);
    ob.rect(9, 10, 15, 3, PAL.stone3);
    ob.rect(10, 9, 8, 2, PAL.stone4);
    // Warm moss patches & single delicate golden-amber ward band
    ob.rect(11, 14, 4, 3, PAL.grass1);
    ob.rect(20, 44, 5, 3, PAL.grass1);
    ob.rect(21, 45, 3, 2, PAL.grass2);
    ob.rect(11, 29, 14, 2, PAL.gold2);
    ob.rect(16, 28, 4, 4, PAL.gold3);
    obEm.rect(17, 29, 2, 2, PAL.fire4);
    ob.outline(PAL.inkWarm);
    addSprite('prop_obelisk', ob, 18, 56, obEm);

    const ls = new PixelCanvas(28, 36);
    const lsEm = new PixelCanvas(28, 36);
    ls.rect(9, 10, 10, 22, PAL.stone2);
    ls.rect(10, 8, 8, 4, PAL.stone3);
    ls.rect(10, 10, 4, 21, PAL.stone3);
    ls.rect(12, 14, 4, 2, PAL.frost3);
    ls.rect(11, 19, 6, 2, PAL.frost3);
    lsEm.rect(12, 14, 4, 2, PAL.frost3);
    lsEm.rect(11, 19, 6, 2, PAL.frost3);
    ls.outline(PAL.ink);
    addSprite('prop_lorestone', ls, 14, 32, lsEm);

    // Elemental Wayshrine (Micro-POI!)
    const ws = new PixelCanvas(32, 46);
    const wsEm = new PixelCanvas(32, 46);
    ws.rect(10, 24, 12, 16, PAL.stone2);
    ws.rect(8, 22, 16, 4, PAL.stone3);
    shadedEllipse(ws, 16, 14, 6, 8, PAL.frost1, PAL.frost3, PAL.fire4);
    wsEm.ellipse(16, 14, 4.5, 6, PAL.frost4);
    ws.outline(PAL.ink);
    addSprite('prop_wayshrine', ws, 16, 40, wsEm);

    // Ironbound Frontier Treasure Chest (Micro-POI!)
    const ch = new PixelCanvas(28, 26);
    const chEm = new PixelCanvas(28, 26);
    ch.rect(6, 11, 16, 11, PAL.earth2);
    ch.rect(6, 9, 16, 4, PAL.earth3);
    ch.rect(6, 13, 16, 2, PAL.gold2);
    ch.rect(12, 12, 4, 4, PAL.gold3);
    chEm.rect(13, 13, 2, 2, PAL.fire4);
    ch.outline(PAL.inkWarm);
    addSprite('prop_chest', ch, 14, 22, chEm);

    // Physical Wooden Pet Rescue Cage (for freeing Lumen & Tinder in-world!)
    const cg = new PixelCanvas(32, 34);
    const cgEm = new PixelCanvas(32, 34);
    cg.rect(6, 10, 20, 18, PAL.earth2);
    cg.rect(8, 12, 16, 14, PAL.stone0);
    // Cute glowing eyes peeking out from inside cage!
    cg.rect(13, 18, 2, 2, PAL.fire4);
    cg.rect(17, 18, 2, 2, PAL.fire4);
    cgEm.rect(13, 18, 2, 2, PAL.fire4);
    cgEm.rect(17, 18, 2, 2, PAL.fire4);
    // Iron bars
    for (let x = 9; x <= 21; x += 4) cg.rect(x, 10, 2, 18, PAL.stone3);
    cg.rect(5, 8, 22, 3, PAL.earth3);
    cg.outline(PAL.ink);
    addSprite('prop_petcage', cg, 16, 28, cgEm);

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

  // 6 Defense Structures
  const mkDef = (name: string, fn: (c: PixelCanvas, em: PixelCanvas) => void) => {
    const c = new PixelCanvas(38, 50);
    const em = new PixelCanvas(38, 50);
    fn(c, em);
    c.outline(PAL.ink);
    addSprite(`def_${name}`, c, 19, 44, em);
  };

  // 2:1 Isometric Timber Watchtower
  mkDef('watchtower', (c) => {
    c.isoDiamond(5, 34, 28, 14, () => PAL.earth1);
    c.rect(10, 17, 4, 25, PAL.earth2);
    c.rect(24, 17, 4, 25, PAL.earth1);
    c.rect(17, 21, 4, 24, PAL.earth3);
    c.line(12, 36, 25, 24, PAL.earth1);
    c.line(25, 36, 12, 24, PAL.earth2);
    c.isoDiamond(4, 10, 30, 15, () => PAL.earth3);
    c.isoSkirt(4, 10, 30, 15, 5, () => PAL.earth2, () => PAL.earth1);
    c.rect(15, 7, 9, 4, PAL.stone4);
  });

  // Sculpted Gothic Wrought-Iron Flame Brazier Turret (stepped stone plinth + brass collars + iron cage prongs!)
  mkDef('flametower', (c, em) => {
    c.isoDiamond(5, 34, 28, 14, () => PAL.stone1);
    c.isoSkirt(5, 34, 28, 14, 4, () => PAL.stone2, () => PAL.stone0);
    c.rect(12, 20, 14, 20, PAL.stone1);
    c.rect(13, 20, 6, 19, PAL.stone3);
    c.rect(11, 25, 16, 2, PAL.gold2);
    c.rect(11, 33, 16, 2, PAL.gold1);
    // Flared wrought-iron fire cauldron + curved iron cage prongs
    c.isoDiamond(7, 16, 24, 11, () => PAL.stone0);
    c.rect(9, 17, 20, 4, PAL.stone2);
    c.rect(10, 17, 9, 3, PAL.stone4);
    c.line(10, 18, 8, 9, PAL.stone3);
    c.line(28, 18, 30, 9, PAL.stone2);
    c.line(19, 19, 19, 7, PAL.stone4);
    // Layered roaring ember plume
    shadedEllipse(c, 19, 12, 6, 7.5, PAL.fire1, PAL.fire2, PAL.fire4);
    shadedEllipse(c, 19, 13, 3.2, 4.5, PAL.fire3, PAL.fire4, PAL.fire5);
    em.ellipse(19, 12, 6, 7, PAL.fire3);
    em.ellipse(19, 13, 3, 4, PAL.fire5);
  });

  mkDef('frostward', (c, em) => {
    c.isoDiamond(7, 34, 24, 12, () => PAL.stone1);
    c.rect(13, 21, 12, 20, PAL.stone2);
    c.rect(14, 21, 4, 19, PAL.stone3);
    shadedEllipse(c, 19, 13, 6.5, 9.5, PAL.frost1, PAL.frost2, PAL.frost4);
    em.ellipse(19, 13, 5, 8, PAL.frost3);
  });

  // 2:1 Isometric Angled Spike Barricade
  mkDef('barricade', (c) => {
    for (let i = 0; i < 20; i++) {
      const bx = 7 + i;
      const by = Math.round(35 + i * 0.42);
      c.rect(bx, by - 9, 2, 10, i % 4 === 0 ? PAL.earth3 : PAL.earth2);
    }
    for (let i = 0; i < 5; i++) {
      const sx = 9 + i * 4;
      const sy = Math.round(31 + i * 1.7);
      c.line(sx, sy, sx + 4, sy - 11, PAL.stone4);
      c.px(sx + 4, sy - 12, PAL.stone5);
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

  // Rich Environmental Storytelling Props (Timber Fence, Stacked Woodpile, Moss Boulder, War Banner!)
  {
    const fn = new PixelCanvas(28, 24);
    fn.rect(5, 10, 3, 11, PAL.earth2);
    fn.rect(19, 13, 3, 10, PAL.earth2);
    fn.line(6, 13, 20, 16, PAL.earth3);
    fn.line(6, 17, 20, 20, PAL.earth3);
    fn.outline(PAL.inkWarm);
    addSprite('prop_fence', fn, 14, 21);

    const wp = new PixelCanvas(28, 22);
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 4 - r; i++) {
        wp.ellipse(8 + i * 4 + r * 2, 16 - r * 3, 2.5, 2, r === 2 ? PAL.earth4 : PAL.earth2);
        wp.px(8 + i * 4 + r * 2, 16 - r * 3, PAL.earth5);
      }
    }
    wp.outline(PAL.inkWarm);
    addSprite('prop_woodpile', wp, 14, 19);

    const bl = new PixelCanvas(32, 26);
    shadedEllipse(bl, 16, 16, 11, 7, PAL.stone0, PAL.stone2, PAL.stone3);
    bl.ellipse(13, 12, 5, 2.5, PAL.grass2);
    bl.ellipse(12, 11, 3, 1.5, PAL.grass3);
    bl.outline(PAL.inkWarm);
    addSprite('prop_boulder', bl, 16, 21);

    const bn = new PixelCanvas(24, 44);
    bn.rect(11, 6, 2, 34, PAL.earth3);
    bn.rect(6, 8, 12, 2, PAL.gold2);
    bn.rect(7, 10, 10, 18, PAL.crimson2);
    bn.rect(9, 12, 6, 12, PAL.crimson1);
    bn.rect(11, 14, 2, 8, PAL.gold3);
    bn.outline(PAL.inkWarm);
    addSprite('prop_banner', bn, 12, 39);
  }

  // 6 Handcrafted Pixel-Art Loot Drop Sprites (replaces 4x4 raw squares!)
  const mkLoot = (name: string, fn: (c: PixelCanvas, em: PixelCanvas) => void) => {
    const c = new PixelCanvas(16, 16);
    const em = new PixelCanvas(16, 16);
    fn(c, em);
    c.outline(PAL.ink);
    addSprite(`loot_${name}`, c, 8, 14, em);
  };
  mkLoot('ember', (c, em) => {
    c.ellipse(8, 9, 3.5, 4.5, PAL.fire2);
    c.ellipse(8, 8, 2, 3, PAL.fire4);
    c.px(8, 7, PAL.fire5);
    em.ellipse(8, 9, 3, 4, PAL.fire3);
  });
  mkLoot('wood', (c) => {
    c.line(4, 11, 11, 6, PAL.earth2);
    c.line(5, 12, 12, 7, PAL.earth3);
    c.rect(10, 5, 2, 2, PAL.earth5);
  });
  mkLoot('iron', (c) => {
    c.rect(4, 8, 8, 4, PAL.stone2);
    c.rect(5, 7, 6, 2, PAL.stone4);
    c.px(6, 7, PAL.stone5);
  });
  mkLoot('card', (c, em) => {
    c.rect(4, 3, 8, 10, PAL.cobalt2);
    c.rect(5, 4, 6, 8, PAL.gold2);
    c.rect(6, 5, 4, 6, PAL.frost3);
    em.rect(6, 5, 4, 6, PAL.frost4);
  });
  mkLoot('rune', (c, em) => {
    c.ellipse(8, 8, 4, 5, PAL.blight2);
    c.rect(7, 5, 2, 6, PAL.blight4);
    em.ellipse(8, 8, 3, 4, PAL.blight3);
  });
  mkLoot('potion', (c, em) => {
    c.ellipse(8, 10, 3.5, 3.5, PAL.crimson2);
    c.rect(7, 5, 2, 3, PAL.cream);
    c.px(7, 9, PAL.crimson3);
    em.px(7, 9, PAL.crimson3);
  });
}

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
    `[build-assets] Packed ${placements.length} Cycle-3A pixel sprites into ${MAX_W}x${totalH} atlas`
  );
}

buildTiles();
buildHeroesAndIcons();
buildEnemies();
buildPetsAndNPCs();
buildProps();
buildAppIcons();
packAtlas();
