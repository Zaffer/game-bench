// Procedural Pixel-Art Sprite Atlas Generator
// Pre-renders crisp shaded pixel-art isometric tiles, props, characters, monsters, bosses, and pets onto offscreen canvases.

import { TILE_W, TILE_H, HALF_W, HALF_H } from '../core/math.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

// Draw a 2:1 isometric diamond tile with extruded depth & pixel dithering
function makeIsoTile(topA, topB, sideL, sideR, opts = {}) {
  const depth = opts.depth ?? 10;
  const { c, ctx } = makeCanvas(TILE_W, TILE_H + depth);
  const cx = HALF_W;

  // Pixel-by-pixel diamond rasterizer for crisp 1px pixel-art aesthetic
  for (let py = 0; py < TILE_H; py++) {
    const t = py < HALF_H ? (py + 0.5) / HALF_H : (TILE_H - py - 0.5) / HALF_H;
    const halfSpan = Math.floor(t * HALF_W);
    for (let px = cx - halfSpan; px < cx + halfSpan; px++) {
      const checker = ((px >> 1) + (py >> 1)) & 1;
      const hash = ((px * 73 + py * 151) ^ (px * 13)) & 31;
      let col = topA;
      if (hash < 7) col = topB;
      else if (opts.speckle && hash === 15) col = opts.speckle;
      else if (opts.dither && checker && hash < 16) col = topB;
      // Subtle rim highlight on north-west edges
      if (py < HALF_H && px === cx - halfSpan) col = opts.highlight || topB;
      ctx.fillStyle = col;
      ctx.fillRect(px, py, 1, 1);
    }
  }

  // Extruded south-west and south-east sides
  if (depth > 0) {
    for (let py = HALF_H; py < TILE_H; py++) {
      const t = (TILE_H - py - 0.5) / HALF_H;
      const halfSpan = Math.floor(t * HALF_W);
      // Left edge pixel
      const lx = cx - halfSpan;
      const rx = cx + halfSpan - 1;
      ctx.fillStyle = sideL;
      ctx.fillRect(lx, py + 1, 2, depth);
      ctx.fillStyle = sideR;
      ctx.fillRect(rx - 1, py + 1, 2, depth);
    }
    // Fill bottom triangle sides cleanly
    for (let dx = 0; dx < HALF_W; dx++) {
      const edgeY = HALF_H + Math.floor((dx / HALF_W) * HALF_H);
      ctx.fillStyle = (dx % 4 === 0 && opts.sideDark) ? opts.sideDark : sideL;
      ctx.fillRect(dx, edgeY, 1, depth);
      ctx.fillStyle = (dx % 4 === 0 && opts.sideDark) ? opts.sideDark : sideR;
      ctx.fillRect(TILE_W - 1 - dx, edgeY, 1, depth);
    }
  }

  // Optional decorative pixel motifs (flowers, cobblestones, waves, runes)
  if (opts.motif === 'flowers') {
    const pts = [[24, 12, '#ffdf6b'], [38, 17, '#ff7a90'], [30, 22, '#9ce8ff'], [42, 11, '#fff3b0']];
    for (const [fx, fy, fc] of pts) {
      ctx.fillStyle = '#2d5e32';
      ctx.fillRect(fx, fy + 1, 2, 2);
      ctx.fillStyle = fc;
      ctx.fillRect(fx, fy, 2, 2);
    }
  } else if (opts.motif === 'cobble') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 6; y < 26; y += 5) {
      for (let x = 14; x < 50; x += 9) {
        const ox = x + ((y & 1) ? 4 : 0);
        if (Math.abs(ox - 32) / 32 + Math.abs(y - 16) / 16 < 0.85) {
          ctx.fillRect(ox, y, 6, 1);
          ctx.fillRect(ox, y, 1, 4);
        }
      }
    }
  } else if (opts.motif === 'water') {
    ctx.fillStyle = opts.wave || '#7ad4f0';
    const shift = opts.frame ? 4 : 0;
    ctx.fillRect(20 + shift, 11, 7, 1);
    ctx.fillRect(34 - shift, 17, 8, 1);
    ctx.fillRect(24 + shift, 22, 6, 1);
  } else if (opts.motif === 'planks') {
    ctx.fillStyle = '#4a2f1d';
    for (let y = 8; y < 26; y += 4) {
      ctx.fillRect(14, y, 36, 1);
    }
  } else if (opts.motif === 'spectral') {
    ctx.fillStyle = '#7ff7ff';
    ctx.fillRect(28, 14, 8, 1);
    ctx.fillRect(31, 11, 2, 7);
    ctx.fillStyle = '#b98cff';
    ctx.fillRect(24, 15, 2, 2);
    ctx.fillRect(38, 15, 2, 2);
  } else if (opts.motif === 'rift') {
    ctx.fillStyle = '#c458ff';
    ctx.fillRect(30, 14, 4, 4);
    ctx.fillStyle = '#ff9be8';
    ctx.fillRect(31, 15, 2, 2);
  }
  return c;
}

// Render a 2D ASCII pixel map into a crisp scaled sprite canvas (pixelSize=2 -> authentic 16-bit crisp pixels)
function drawPixelGrid(grid, palette, scale = 2) {
  const h = grid.length;
  const w = grid[0].length;
  const { c, ctx } = makeCanvas(w * scale, h * scale);
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

function makeWhiteFlash(source) {
  const { c, ctx } = makeCanvas(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function flipCanvasX(source) {
  const { c, ctx } = makeCanvas(source.width, source.height);
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0);
  return c;
}

// Character grids (14x16 scaled 2x -> 28x32)
const HERO_GRID = [
  '.....kkkk.....',
  '....kggggk....',
  '...kgrrrrgk...',
  '...kssssssk...',
  '...kskssksk...',
  '...kssssssk...',
  '..kkcccccckk..',
  '.kccgddddgcck.',
  '.kccddddddcck.',
  '.kskddggddksk.',
  '..k.kddddk.k..',
  '...kddkkddk...',
  '...kbbkkbbk...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

const NPC_GRID = [
  '....kkkkkk....',
  '...khhhhhhk...',
  '...kssssssk...',
  '...kskssksk...',
  '...kssssssk...',
  '..kkrrrrrrkk..',
  '.krrgwwwwgrrk.',
  '.krrwwwwwwrrk.',
  '.kskwwwwwwksk.',
  '..k.kwwwwk.k..',
  '...kwwwwwwk...',
  '...kbbbbbbk...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
  '..............',
];

const GOBLIN_GRID = [
  '..............',
  '..............',
  '..kk......kk..',
  '.kggk.kk.kggk.',
  '..kggggggggk..',
  '...kgyggykg...',
  '...kggggggk...',
  '..kkbbbbbbkk..',
  '.kggbbddbbggk.',
  '..k.kbbbbk.k..',
  '...kbbkkbbk...',
  '...kgg..ggk...',
  '...kkk..kkk...',
  '..............',
  '..............',
  '..............',
];

const WOLF_GRID = [
  '..............',
  '..............',
  '..............',
  '........kk.kk.',
  '.......kggggk.',
  '..kkkkkggyygk.',
  '.kggggggggggk.',
  'kggddddggggwk.',
  'kggddddggggkk.',
  '.kggggggggk...',
  '..kggk..kggk..',
  '..kddk..kddk..',
  '..kkk....kkk..',
  '..............',
  '..............',
  '..............',
];

const SLIME_GRID = [
  '..............',
  '..............',
  '..............',
  '..............',
  '....kkkkkk....',
  '...kllllllk...',
  '..kllwwwwllk..',
  '.kllwlllllllk.',
  '.kllkllllkllk.',
  '.kllllllllllk.',
  '.kddddddddddk.',
  '..kkkkkkkkkk..',
  '..............',
  '..............',
  '..............',
  '..............',
];

const WRAITH_GRID = [
  '....kkkkkk....',
  '...kppppppk...',
  '..kppddddppk..',
  '..kpdyddydpk..',
  '..kppddddppk..',
  '.kkppppppppkk.',
  '.kppccppccppk.',
  '.kppccccccppk.',
  '..kppppppppk..',
  '..kppkppkppk..',
  '..kpk.kpk.kk..',
  '..kk...k......',
  '..............',
  '..............',
  '..............',
  '..............',
];

const GOLEM_GRID = [
  '...kkkkkkkk...',
  '..kssssssssk..',
  '.kssddssddssk.',
  '.kssyyssyyssk.',
  '.kssssssssssk.',
  'kkssgssssgsskk',
  'ksssggggggsssk',
  'kssddddddddssk',
  'kssddddddddssk',
  'kkssddddddsskk',
  '..ksss..sssk..',
  '..kddd..dddk..',
  '..kddd..dddk..',
  '..kkkk..kkkk..',
  '..............',
  '..............',
];

const CULTIST_GRID = [
  '.....kkkk.....',
  '....krrrrk....',
  '...krrrrrrk...',
  '...krkddkrk...',
  '...kryddyrk...',
  '..kkrrrrrrkk..',
  '.krrgddddgrrk.',
  '.krrddddddrrk.',
  '.krkddggddkrk.',
  '..k.kddddk.k..',
  '...kddddddk...',
  '...krrkkrrk...',
  '...krr..rrk...',
  '...kkk..kkk...',
  '..............',
  '..............',
];

const BOSS_STAG_GRID = [
  'k..k......k..k',
  '.kk.k....k.kk.',
  '..k.kk..kk.k..',
  '...kggggggk...',
  '...kgccccgk...',
  '..kggddddggk..',
  '.kgggddddgggk.',
  'kggddddddddggk',
  'kggddccccddggk',
  'kggddddddddggk',
  '.kggggggggggk.',
  '..kggk..kggk..',
  '..kddk..kddk..',
  '..kddk..kddk..',
  '..kkk....kkk..',
  '..............',
];

const BOSS_MALAKOR_GRID = [
  '.k..k.kk.k..k.',
  '.kk.kgyygk.kk.',
  '..kkggggggkk..',
  '...kddrrddk...',
  '..kddryyrddk..',
  '.kkddddddddkk.',
  'krrgddddddgrrk',
  'krrggddddggrrk',
  'krrgddrrddgrrk',
  'kdkgddrrddgkdk',
  '.k.kddddddk.k.',
  '..kddgkkggdk..',
  '..kddd..dddk..',
  '..krrk..krrk..',
  '..kkkk..kkkk..',
  '..............',
];

const PET_GRID = [
  '..............',
  '..............',
  '..............',
  '...kk....kk...',
  '..kbbk..kbbk..',
  '..kbbbbbbbbk..',
  '..kbkbbbbkbk..',
  '..kbwbbbbwbk..',
  '..kbbllllbbk..',
  '...kbbbbbbk...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
  '..............',
  '..............',
  '..............',
];

// Props
function makeTree(leafA, leafB, leafC, trunk, dead = false) {
  const { c, ctx } = makeCanvas(56, 76);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(28, 66, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk
  ctx.fillStyle = '#1d1410';
  ctx.fillRect(23, 40, 10, 26);
  ctx.fillStyle = trunk;
  ctx.fillRect(25, 41, 6, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(25, 42, 2, 22);

  if (dead) {
    ctx.fillStyle = trunk;
    ctx.fillRect(16, 26, 10, 4);
    ctx.fillRect(30, 20, 12, 4);
    ctx.fillRect(14, 16, 4, 12);
    ctx.fillRect(40, 10, 4, 14);
    return c;
  }

  // Pixel-art clustered canopy
  const blobs = [
    [28, 22, 16, leafC],
    [18, 30, 13, leafC],
    [38, 30, 13, leafC],
    [28, 24, 14, leafB],
    [20, 28, 10, leafB],
    [36, 28, 10, leafB],
    [26, 18, 10, leafA],
    [32, 22, 8, leafA],
  ];
  for (const [bx, by, br, col] of blobs) {
    ctx.fillStyle = col;
    for (let y = -br; y <= br; y += 2) {
      for (let x = -br; x <= br; x += 2) {
        if (x * x + y * y <= br * br) {
          ctx.fillRect(Math.floor(bx + x), Math.floor(by + y), 2, 2);
        }
      }
    }
  }
  return c;
}

function makeHouse(roofA, roofB, wallA, wallB, accent, signType = null) {
  const { c, ctx } = makeCanvas(96, 86);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(48, 72, 38, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Isometric walls
  ctx.fillStyle = wallA;
  ctx.fillRect(20, 38, 28, 32);
  ctx.fillStyle = wallB;
  ctx.fillRect(48, 38, 28, 32);
  // Timber beams
  ctx.fillStyle = '#382519';
  ctx.fillRect(18, 38, 4, 32);
  ctx.fillRect(46, 38, 4, 32);
  ctx.fillRect(74, 38, 4, 32);
  ctx.fillRect(18, 66, 60, 4);
  // Door
  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(29, 50, 11, 18);
  ctx.fillStyle = '#5e3b24';
  ctx.fillRect(31, 52, 7, 16);
  // Warm glowing window
  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(55, 48, 12, 10);
  ctx.fillStyle = accent;
  ctx.fillRect(57, 50, 8, 6);
  // Pitched pixel roof
  for (let row = 0; row < 24; row += 2) {
    const pad = Math.floor((24 - row) * 1.15);
    ctx.fillStyle = (row % 4 === 0) ? roofA : roofB;
    ctx.fillRect(10 + pad, 16 + row, 76 - pad * 2, 3);
  }
  // Chimney
  ctx.fillStyle = '#524c5c';
  ctx.fillRect(62, 12, 8, 16);
  if (signType === 'forge') {
    ctx.fillStyle = '#ff7b33';
    ctx.fillRect(14, 58, 8, 8);
    ctx.fillStyle = '#ffdf6b';
    ctx.fillRect(16, 56, 4, 6);
  } else if (signType === 'tavern') {
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(22, 42, 8, 6);
  }
  return c;
}

function makeSimpleProp(type) {
  const { c, ctx } = makeCanvas(40, 48);
  if (type === 'chest_closed' || type === 'chest_open') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(8, 36, 24, 6);
    ctx.fillStyle = '#20140d';
    ctx.fillRect(8, 22, 24, 16);
    ctx.fillStyle = '#8b5429';
    ctx.fillRect(10, 24, 20, 12);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(10, 24, 20, 2);
    ctx.fillRect(18, 26, 4, 6);
    if (type === 'chest_open') {
      ctx.fillStyle = '#ffe97d';
      ctx.fillRect(12, 18, 16, 6);
    }
  } else if (type === 'shrine') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(20, 40, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4e4c5e';
    ctx.fillRect(10, 32, 20, 8);
    ctx.fillStyle = '#7b7891';
    ctx.fillRect(14, 14, 12, 20);
    ctx.fillStyle = '#6cf0ff';
    ctx.fillRect(17, 6, 6, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(19, 8, 2, 6);
  } else if (type === 'brazier_off' || type === 'brazier_on') {
    ctx.fillStyle = '#33303d';
    ctx.fillRect(14, 26, 12, 14);
    ctx.fillStyle = '#585466';
    ctx.fillRect(10, 22, 20, 6);
    if (type === 'brazier_on') {
      ctx.fillStyle = '#ff6a2b';
      ctx.fillRect(13, 12, 14, 10);
      ctx.fillStyle = '#ffdf5e';
      ctx.fillRect(16, 8, 8, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(18, 12, 4, 4);
    }
  } else if (type === 'ore_iron' || type === 'ore_mythril') {
    ctx.fillStyle = '#2d2b36';
    ctx.fillRect(8, 24, 24, 14);
    ctx.fillStyle = '#555264';
    ctx.fillRect(10, 20, 20, 14);
    ctx.fillStyle = type === 'ore_mythril' ? '#6df2ff' : '#d6a46c';
    ctx.fillRect(12, 22, 5, 5);
    ctx.fillRect(22, 26, 6, 4);
    ctx.fillRect(18, 19, 4, 4);
  } else if (type === 'herb') {
    ctx.fillStyle = '#245e34';
    ctx.fillRect(16, 26, 8, 10);
    ctx.fillStyle = '#48b863';
    ctx.fillRect(12, 24, 16, 6);
    ctx.fillStyle = '#b97cff';
    ctx.fillRect(14, 20, 4, 4);
    ctx.fillRect(22, 21, 4, 4);
    ctx.fillStyle = '#ffe97d';
    ctx.fillRect(18, 18, 4, 4);
  } else if (type === 'rock') {
    ctx.fillStyle = '#2c2b33';
    ctx.fillRect(8, 24, 24, 14);
    ctx.fillStyle = '#62606e';
    ctx.fillRect(10, 22, 18, 12);
    ctx.fillStyle = '#8b8999';
    ctx.fillRect(12, 22, 10, 5);
  } else if (type === 'bush') {
    ctx.fillStyle = '#1b4728';
    ctx.fillRect(8, 24, 24, 14);
    ctx.fillStyle = '#337d41';
    ctx.fillRect(10, 20, 20, 14);
    ctx.fillStyle = '#57b55b';
    ctx.fillRect(14, 20, 10, 6);
    ctx.fillStyle = '#ff6b7a';
    ctx.fillRect(12, 26, 3, 3);
    ctx.fillRect(24, 24, 3, 3);
  } else if (type === 'portal') {
    ctx.fillStyle = '#291a3d';
    ctx.fillRect(8, 6, 24, 36);
    ctx.fillStyle = '#7e3be8';
    ctx.fillRect(12, 10, 16, 28);
    ctx.fillStyle = '#df8cff';
    ctx.fillRect(15, 14, 10, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 18, 4, 12);
  } else if (type === 'signpost') {
    ctx.fillStyle = '#4a2e1a';
    ctx.fillRect(18, 22, 4, 18);
    ctx.fillStyle = '#8a5933';
    ctx.fillRect(8, 14, 24, 10);
    ctx.fillStyle = '#c48d5a';
    ctx.fillRect(10, 16, 20, 2);
    ctx.fillRect(10, 20, 14, 2);
  } else if (type === 'pillar') {
    ctx.fillStyle = '#444152';
    ctx.fillRect(12, 10, 16, 30);
    ctx.fillStyle = '#75718a';
    ctx.fillRect(14, 12, 10, 26);
    ctx.fillStyle = '#ff944d';
    ctx.fillRect(17, 16, 6, 4);
    ctx.fillRect(17, 24, 6, 4);
  } else if (type === 'fishing_spot') {
    ctx.fillStyle = '#8ce7ff';
    ctx.fillRect(12, 28, 16, 2);
    ctx.fillRect(16, 32, 8, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 24, 4, 3);
  } else if (type === 'pot') {
    ctx.fillStyle = '#633522';
    ctx.fillRect(13, 26, 14, 12);
    ctx.fillStyle = '#a15a3a';
    ctx.fillRect(15, 24, 10, 10);
    ctx.fillStyle = '#3d1e12';
    ctx.fillRect(16, 24, 8, 3);
  } else if (type === 'crop_empty') {
    ctx.fillStyle = '#4f321c';
    ctx.fillRect(8, 28, 24, 10);
    ctx.fillStyle = '#382112';
    ctx.fillRect(10, 30, 20, 2);
    ctx.fillRect(10, 34, 20, 2);
  } else if (type === 'crop_sprout') {
    ctx.fillStyle = '#4f321c';
    ctx.fillRect(8, 28, 24, 10);
    ctx.fillStyle = '#47b854';
    ctx.fillRect(13, 22, 4, 8);
    ctx.fillRect(23, 23, 4, 7);
    ctx.fillStyle = '#8ef086';
    ctx.fillRect(11, 20, 4, 3);
    ctx.fillRect(25, 21, 4, 3);
  } else if (type === 'crop_ready') {
    ctx.fillStyle = '#4f321c';
    ctx.fillRect(8, 28, 24, 10);
    ctx.fillStyle = '#3f9e48';
    ctx.fillRect(11, 18, 18, 12);
    ctx.fillStyle = '#ffdf5e';
    ctx.fillRect(12, 13, 5, 6);
    ctx.fillRect(18, 11, 5, 7);
    ctx.fillRect(24, 14, 5, 6);
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(19, 12, 2, 3);
  } else if (type === 'defense_pad') {
    ctx.fillStyle = '#333042';
    ctx.fillRect(8, 28, 24, 10);
    ctx.fillStyle = '#5a5473';
    ctx.fillRect(10, 30, 20, 6);
    ctx.fillStyle = '#80e5ff';
    ctx.fillRect(18, 32, 4, 2);
  } else if (type === 'barricade') {
    ctx.fillStyle = '#2b1b12';
    ctx.fillRect(6, 18, 28, 20);
    ctx.fillStyle = '#8a5933';
    ctx.fillRect(8, 20, 24, 16);
    ctx.fillStyle = '#b57b4a';
    ctx.fillRect(8, 20, 24, 3);
    ctx.fillStyle = '#8c8a99';
    ctx.fillRect(10, 16, 4, 6);
    ctx.fillRect(18, 15, 4, 7);
    ctx.fillRect(26, 16, 4, 6);
  } else if (type === 'turret_flame') {
    ctx.fillStyle = '#3b3545';
    ctx.fillRect(10, 22, 20, 16);
    ctx.fillStyle = '#6b6278';
    ctx.fillRect(12, 14, 16, 12);
    ctx.fillStyle = '#ff6a2b';
    ctx.fillRect(14, 6, 12, 10);
    ctx.fillStyle = '#ffdf5e';
    ctx.fillRect(17, 4, 6, 8);
  } else if (type === 'turret_frost') {
    ctx.fillStyle = '#2d3b54';
    ctx.fillRect(11, 24, 18, 14);
    ctx.fillStyle = '#59b2ff';
    ctx.fillRect(14, 10, 12, 18);
    ctx.fillStyle = '#b8f7ff';
    ctx.fillRect(17, 5, 6, 10);
  } else if (type === 'turret_tesla') {
    ctx.fillStyle = '#3d384f';
    ctx.fillRect(12, 22, 16, 16);
    ctx.fillStyle = '#8a7ea6';
    ctx.fillRect(16, 12, 8, 14);
    ctx.fillStyle = '#fff05c';
    ctx.fillRect(14, 6, 12, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 8, 4, 3);
  } else if (type === 'beacon_heal') {
    ctx.fillStyle = '#2c4a3e';
    ctx.fillRect(11, 24, 18, 14);
    ctx.fillStyle = '#4ad98b';
    ctx.fillRect(15, 10, 10, 16);
    ctx.fillStyle = '#d4ffe6';
    ctx.fillRect(18, 6, 4, 8);
  } else if (type === 'raid_bell') {
    ctx.fillStyle = '#4a2e1a';
    ctx.fillRect(10, 10, 4, 28);
    ctx.fillRect(26, 10, 4, 28);
    ctx.fillRect(10, 10, 20, 4);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(15, 16, 10, 11);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(17, 18, 3, 6);
  }
  return c;
}

export class SpriteAtlas {
  constructor() {
    this.tiles = {};
    this.props = {};
    this.sprites = {};
    this.spritesLeft = {};
    this.flash = {};
    this.built = false;
  }

  build() {
    if (this.built) return;
    this.built = true;

    // Terrain Tiles
    this.tiles.grass = makeIsoTile('#3e7c44', '#336b3a', '#4a3a2c', '#36291f', { speckle: '#559c54', highlight: '#65b35d', dither: true });
    this.tiles.grass_flower = makeIsoTile('#428248', '#356e3b', '#4a3a2c', '#36291f', { motif: 'flowers', highlight: '#6bc263' });
    this.tiles.path = makeIsoTile('#9e7e56', '#8a6c48', '#5e4932', '#473624', { speckle: '#b8986e', highlight: '#bd9d72', dither: true });
    this.tiles.cobble = makeIsoTile('#6a6978', '#585766', '#42414d', '#31303b', { motif: 'cobble', highlight: '#898899' });
    this.tiles.water0 = makeIsoTile('#256991', '#1f5a7d', '#16425c', '#103145', { depth: 4, motif: 'water', frame: 0, wave: '#7ad8f5' });
    this.tiles.water1 = makeIsoTile('#256991', '#1f5a7d', '#16425c', '#103145', { depth: 4, motif: 'water', frame: 1, wave: '#9be8ff' });
    this.tiles.marsh = makeIsoTile('#33594a', '#28473b', '#22332c', '#17241f', { speckle: '#4f7d64', dither: true });
    this.tiles.marsh_water = makeIsoTile('#264c4a', '#1e3d3c', '#152b2a', '#0f1f1e', { depth: 4, motif: 'water', wave: '#58b89b' });
    this.tiles.quarry = makeIsoTile('#665b57', '#544a47', '#403836', '#2e2826', { speckle: '#82746e', highlight: '#8f817b', dither: true });
    this.tiles.ash_stone = makeIsoTile('#3d3340', '#312833', '#241d26', '#19131a', { speckle: '#6b4754', highlight: '#5c4b61', dither: true });
    this.tiles.spire_floor = makeIsoTile('#4a2d3b', '#3a222e', '#291720', '#1c0f16', { motif: 'cobble', highlight: '#7a4559' });
    this.tiles.bridge = makeIsoTile('#875833', '#734929', '#4a2e18', '#362010', { depth: 6, motif: 'planks' });
    this.tiles.wood_dock = makeIsoTile('#785233', '#634227', '#422b18', '#2e1d0f', { depth: 6, motif: 'planks' });
    this.tiles.spectral_bridge = makeIsoTile('#2e4369', '#253554', '#1b2640', '#121a2e', { depth: 4, motif: 'spectral' });
    this.tiles.rift_floor = makeIsoTile('#322447', '#271b38', '#1c1329', '#130c1c', { motif: 'rift', highlight: '#5c4382' });
    this.tiles.lava = makeIsoTile('#c74224', '#e86f2c', '#7a1f14', '#54130c', { depth: 4, speckle: '#ffdf6b', dither: true });

    // Props
    this.props.tree_oak = makeTree('#56a850', '#3a823c', '#23592a', '#5c3c24');
    this.props.tree_pine = makeTree('#3f8a6e', '#2a6653', '#194538', '#4a3222');
    this.props.tree_dead = makeTree('#5a5063', '#42394a', '#2e2736', '#4a3e47', true);
    this.props.house_elder = makeHouse('#a83c3c', '#872c2c', '#c7b08e', '#a38d6d', '#ffe07d');
    this.props.house_forge = makeHouse('#59525e', '#433d47', '#827770', '#635953', '#ff8c42', 'forge');
    this.props.house_tavern = makeHouse('#3c5ea8', '#2c4885', '#c9a679', '#a3835a', '#ffcf61', 'tavern');
    this.props.house_ranch = makeHouse('#4a8748', '#386b36', '#c4a982', '#9c8360', '#a3f7b5');

    for (const k of [
      'chest_closed', 'chest_open', 'shrine', 'brazier_off', 'brazier_on',
      'ore_iron', 'ore_mythril', 'herb', 'rock', 'bush', 'portal', 'signpost',
      'pillar', 'fishing_spot', 'pot',
      'crop_empty', 'crop_sprout', 'crop_ready',
      'defense_pad', 'barricade', 'turret_flame', 'turret_frost', 'turret_tesla', 'beacon_heal', 'raid_bell',
    ]) {
      this.props[k] = makeSimpleProp(k);
    }

    // Characters & Monsters
    const registerSprite = (name, grid, pal, scale = 2) => {
      const sp = drawPixelGrid(grid, pal, scale);
      this.sprites[name] = sp;
      this.spritesLeft[name] = flipCanvasX(sp);
      this.flash[name] = makeWhiteFlash(sp);
    };

    registerSprite('hero', HERO_GRID, {
      k: '#14101a', g: '#f2c14e', r: '#d9483b', s: '#f5cfa8', c: '#b8322c', d: '#363242', b: '#4a3222',
    });
    registerSprite('hero_p2', HERO_GRID, {
      k: '#10141f', g: '#80e5ff', r: '#3b82f6', s: '#f5cfa8', c: '#2563eb', d: '#283652', b: '#3d3345',
    });
    registerSprite('npc_elder', NPC_GRID, {
      k: '#14101a', h: '#e6e4ed', s: '#f0c8a0', r: '#4a62a8', g: '#f2c14e', w: '#d6d4e0', b: '#473322',
    });
    registerSprite('npc_smith', NPC_GRID, {
      k: '#14101a', h: '#7a4424', s: '#e0ad82', r: '#9e3e2b', g: '#ffb04f', w: '#524b57', b: '#2e221b',
    });
    registerSprite('npc_alchemist', NPC_GRID, {
      k: '#14101a', h: '#8c5ce6', s: '#f5cfa8', r: '#2d8a6d', g: '#7ef5c9', w: '#344f5c', b: '#2b2436',
    });
    registerSprite('npc_rancher', NPC_GRID, {
      k: '#14101a', h: '#d99a3b', s: '#f5cfa8', r: '#4c8f43', g: '#ffe066', w: '#8c653e', b: '#4a321e',
    });
    registerSprite('npc_barkeep', NPC_GRID, {
      k: '#14101a', h: '#b84232', s: '#f2c69d', r: '#7d3464', g: '#f2c14e', w: '#e6dcc5', b: '#3b2416',
    });
    registerSprite('npc_champion', HERO_GRID, {
      k: '#14101a', g: '#e5b84b', r: '#8034d9', s: '#e8c4a0', c: '#5d269e', d: '#2b2638', b: '#1f1a29',
    });

    // Monsters
    registerSprite('goblin', GOBLIN_GRID, { k: '#111810', g: '#5ea844', y: '#ffde59', b: '#6e472b', d: '#3d2718' });
    registerSprite('wolf', WOLF_GRID, { k: '#14141c', g: '#7a7e8f', d: '#4f5261', y: '#ff6e42', w: '#d7dae6' });
    registerSprite('slime', SLIME_GRID, { k: '#0d211b', l: '#46d983', w: '#c4ffe0', d: '#238252' });
    registerSprite('wraith', WRAITH_GRID, { k: '#120d21', p: '#6f42b8', d: '#2d1c4d', c: '#6cf0ff', y: '#ffffff' });
    registerSprite('golem', GOLEM_GRID, { k: '#17151c', s: '#7d7785', d: '#4a4652', g: '#e89643', y: '#ffdf6b' }, 2.4);
    registerSprite('cultist', CULTIST_GRID, { k: '#170c12', r: '#a8233a', d: '#291a24', g: '#f2c14e', y: '#ff8a42' });
    registerSprite('bandit', HERO_GRID, { k: '#14101a', g: '#918c99', r: '#524957', s: '#e0b48c', c: '#6b3a2e', d: '#302c38', b: '#241c18' });
    registerSprite('pvp_shadow', HERO_GRID, { k: '#120a1f', g: '#ff4f9a', r: '#9f2bff', s: '#d6c2e8', c: '#541a85', d: '#1f1230', b: '#170d24' });

    // Mini-Bosses & Final Boss (bigger scale!)
    registerSprite('mire_stag', BOSS_STAG_GRID, { k: '#0d1a16', g: '#3d8f72', d: '#204d3e', c: '#7ff7dc' }, 3);
    registerSprite('varkos', GOLEM_GRID, { k: '#141017', s: '#968da3', d: '#463f52', g: '#ff5c38', y: '#ffe375' }, 3);
    registerSprite('malakor', BOSS_MALAKOR_GRID, { k: '#14080e', g: '#f2c14e', y: '#fff3a1', r: '#ff4036', d: '#2b1824' }, 3.5);

    // Pets (Spirit Familiars)
    registerSprite('emberpup', PET_GRID, { k: '#1f0d0a', b: '#eb5e28', l: '#ffbe4f', w: '#fff3d6' }, 1.6);
    registerSprite('dewkit', PET_GRID, { k: '#0a1926', b: '#38a3e8', l: '#8ce7ff', w: '#ffffff' }, 1.6);
    registerSprite('voltowl', PET_GRID, { k: '#1f1a0a', b: '#e8b923', l: '#fff280', w: '#ffffff' }, 1.6);
    registerSprite('mossling', PET_GRID, { k: '#0d1f11', b: '#49a84c', l: '#9cf089', w: '#f7ffd6' }, 1.6);
    registerSprite('shadewisp', PET_GRID, { k: '#160c26', b: '#874ae8', l: '#d39eff', w: '#7ff7ff' }, 1.6);
    registerSprite('ironcub', PET_GRID, { k: '#17171f', b: '#878da1', l: '#c7d0e8', w: '#ffbe4f' }, 1.6);
  }
}

export const atlas = new SpriteAtlas();
