// Pixel-art faces for the touch controls, drawn procedurally at low resolution and upscaled with
// `image-rendering: pixelated`. Palette: slate + flame/bone accents (values mirror art/palette.ts).
const INK = 0x0d0b14, SLATE0 = 0x15131f, SLATE1 = 0x262436, SLATE2 = 0x3b3c52, SLATE3 = 0x5a5f78, SLATE4 = 0x8088a0;
const AMBER = 0xf5a93b, AMBER_HI = 0xffe08a, AMBER_LO = 0xde6f1c, BONE = 0xf2ead2;

export type IconName = 'sword' | 'burst' | 'dash' | 'shield' | 'art1' | 'art2' | 'art3' | 'flask' | 'pouch' | 'next' | 'book' | 'pause' | 'lamp' | 'moth' | 'none';

// '#': light (bone)   'o': amber   '+': amber highlight   '.': empty
const ICONS: Record<IconName, string[]> = {
  none: [],
  sword: [
    '...........##',
    '..........###',
    '.........###.',
    '........###..',
    '.......###...',
    '.o....###....',
    '.oo..###.....',
    '..oo###......',
    '...ooo.......',
    '..ooooo......',
    '.oo..oo......',
    'oo....o......',
    'o............',
  ],
  burst: [
    '.....#.....',
    '.....#.....',
    '..#..#..#..',
    '...#.o.#...',
    '....ooo....',
    '###oo+oo###',
    '....ooo....',
    '...#.o.#...',
    '..#..#..#..',
    '.....#.....',
    '.....#.....',
  ],
  dash: [
    '##...##....',
    '.##...##...',
    '..##...##..',
    '...##...##.',
    '..##...##..',
    '.##...##...',
    '##...##....',
  ],
  shield: [
    '#########',
    '#ooo#ooo#',
    '#ooo#ooo#',
    '#ooo#ooo#',
    '#########',
    '.#oo#oo#.',
    '.#oo#oo#.',
    '..#o#o#..',
    '...###...',
    '....#....',
  ],
  art1: ['...o...', '..oo...', '..ooo..', '.oo+oo.', '.o+++o.', '..ooo..', '.......', '...#...'],
  art2: ['...o...', '..oo...', '..ooo..', '.oo+oo.', '.o+++o.', '..ooo..', '.......', '..#.#..'],
  art3: ['...o...', '..oo...', '..ooo..', '.oo+oo.', '.o+++o.', '..ooo..', '.......', '.#.#.#.'],
  flask: [
    '..###..',
    '...#...',
    '..#.#..',
    '.#...#.',
    '#ooooo#',
    '#o+ooo#',
    '#ooooo#',
    '.#ooo#.',
    '..###..',
  ],
  pouch: [
    '..#...#..',
    '...###...',
    '...#o#...',
    '..#####..',
    '.#######.',
    '####o####',
    '###ooo###',
    '####o####',
    '.#######.',
  ],
  next: ['##...', '.##..', '..##.', '.##..', '##...'],
  book: [
    '.##.##.',
    '#..#..#',
    '#o.#.o#',
    '#..#..#',
    '#o.#.o#',
    '###.###',
    '...#...',
  ],
  pause: ['##.##', '##.##', '##.##', '##.##', '##.##', '##.##'],
  lamp: [
    '..###..',
    '...#...',
    '.#####.',
    '.#o+o#.',
    '.#+++#.',
    '.#o+o#.',
    '.#####.',
  ],
  moth: [
    '#.......#',
    '##.....##',
    '###.o.###',
    '####o####',
    '.###o###.',
    '..##o##..',
    '..#...#..',
  ],
};

function px(d: Uint8ClampedArray, w: number, x: number, y: number, rgb: number, a: number): void {
  if (x < 0 || y < 0 || x >= w) return;
  const i = (y * w + x) * 4; if (i + 3 >= d.length) return;
  d[i] = (rgb >> 16) & 255; d[i + 1] = (rgb >> 8) & 255; d[i + 2] = rgb & 255; d[i + 3] = a;
}

function drawIcon(d: Uint8ClampedArray, w: number, h: number, icon: IconName): void {
  const rows = ICONS[icon]; if (!rows.length) return;
  const iw = rows[0].length, ih = rows.length;
  const ox = Math.floor((w - iw) / 2), oy = Math.floor((h - ih) / 2);
  // drop shadow first (1 px down-right, ink) so icons read over bright ground
  for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) if (rows[y][x] !== '.') px(d, w, ox + x + 1, oy + y + 1, INK, 200);
  for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
    const c = rows[y][x]; if (c === '.') continue;
    px(d, w, ox + x, oy + y, c === '#' ? BONE : c === '+' ? AMBER_HI : AMBER, 255);
  }
}

export interface FaceOpts { icon?: IconName; accent?: boolean; fill?: number; ring?: boolean }

/** Draws a round pixel button face (n x n art pixels) into the canvas. */
export function drawDisc(cv: HTMLCanvasElement, n: number, o: FaceOpts): void {
  cv.width = n; cv.height = n;
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const img = ctx.createImageData(n, n), d = img.data;
  const c = (n - 1) / 2, R = n / 2;
  const fillA = Math.round((o.fill ?? 0.62) * 255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - c, dy = y - c, r = Math.hypot(dx, dy);
    if (r > R - 0.2) continue;
    if (r > R - 1.25) { px(d, n, x, y, INK, 235); continue; }                       // outline
    if (r > R - 2.3) {                                                               // rim, lit from the upper-left
      const lit = -(dx + dy) / (r || 1);
      px(d, n, x, y, o.accent ? (lit > 0.5 ? AMBER_HI : lit < -0.6 ? AMBER_LO : AMBER) : (lit > 0.5 ? SLATE4 : lit < -0.6 ? SLATE2 : SLATE3), 235);
      continue;
    }
    if (o.ring) { if (r > R - 3.3) px(d, n, x, y, SLATE0, 150); else px(d, n, x, y, SLATE1, 46); continue; }
    // banded body: highlight crescent upper-left, shadow crescent lower-right
    const band = -(dx + dy) / R;
    px(d, n, x, y, band > 0.62 ? SLATE2 : band < -0.7 ? SLATE0 : SLATE1, fillA);
  }
  if (o.icon) drawIcon(d, n, n, o.icon);
  ctx.putImageData(img, 0, 0);
}

/** Draws the stick base: an open ring with four cardinal ticks. */
export function drawStickBase(cv: HTMLCanvasElement, n: number): void {
  drawDisc(cv, n, { ring: true });
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const img = ctx.getImageData(0, 0, n, n), d = img.data, c = Math.floor(n / 2);
  for (let i = 4; i < 7; i++) {
    px(d, n, c, i, AMBER, 220); px(d, n, c, n - 1 - i, AMBER, 220); px(d, n, i, c, AMBER, 220); px(d, n, n - 1 - i, c, AMBER, 220);
  }
  ctx.putImageData(img, 0, 0);
}

/** Draws the Interact pill body (w x h art pixels, rounded corners). */
export function drawPill(cv: HTMLCanvasElement, w: number, h: number, lit: boolean): void {
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const img = ctx.createImageData(w, h), d = img.data, cr = Math.min(4, h / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ex = Math.min(x + 0.5, w - x - 0.5), ey = Math.min(y + 0.5, h - y - 0.5);
    let depth = Math.min(ex, ey);
    if (ex < cr && ey < cr) depth = cr - Math.hypot(cr - ex, cr - ey) + 0.35;
    if (depth < 0.2) continue;
    if (depth < 1.2) { px(d, w, x, y, INK, 235); continue; }
    if (depth < 2.2) { px(d, w, x, y, lit ? (y < h / 2 ? AMBER_HI : AMBER) : (y < h / 2 ? SLATE4 : SLATE3), 235); continue; }
    px(d, w, x, y, lit ? SLATE2 : SLATE1, lit ? 215 : 150);
  }
  ctx.putImageData(img, 0, 0);
}
