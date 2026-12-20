// Bitmap font: rasterises a pixel font at 8px into a 2D canvas once, thresholds it to 1-bit and exposes
// per-glyph cells. The renderer uploads the canvas as a NEAREST texture and draws glyphs as sprite instances.

export const FONT_CELL_W = 10, FONT_CELL_H = 10, FONT_COLS = 16;
export const FONT_BASELINE = 7;       // baseline row inside a cell
export const FONT_LINE = 9;           // line advance in px

/** extra (non-ASCII) glyphs available to text(); anything else renders as '?' */
const EXTRA = '…£♥★•×→←↑↓°–—’‘“”éèàçñöü';
const FIRST = 32, LAST = 126;

export interface PixelFont {
  canvas: HTMLCanvasElement;
  /** advance width in px per glyph index */
  adv: Uint8Array;
  count: number;
  /** glyph index for a char code (never < 0) */
  index(code: number): number;
  family: string;
}

function glyphIndex(code: number): number {
  if (code >= FIRST && code <= LAST) return code - FIRST;
  for (let i = 0; i < EXTRA.length; i++) if (EXTRA.charCodeAt(i) === code) return LAST - FIRST + 1 + i;
  return 63 - FIRST; // '?'
}

export function buildFont(family: string): PixelFont {
  const count = LAST - FIRST + 1 + EXTRA.length;
  const rows = Math.ceil(count / FONT_COLS);
  const canvas = document.createElement('canvas');
  canvas.width = FONT_COLS * FONT_CELL_W; canvas.height = rows * FONT_CELL_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `8px ${family}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  const adv = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const ch = i <= LAST - FIRST ? String.fromCharCode(FIRST + i) : EXTRA[i - (LAST - FIRST + 1)];
    const cx = (i % FONT_COLS) * FONT_CELL_W, cy = Math.floor(i / FONT_COLS) * FONT_CELL_H;
    const m = ctx.measureText(ch);
    adv[i] = Math.max(2, Math.min(FONT_CELL_W, Math.round(m.width)));
    ctx.save();
    ctx.beginPath(); ctx.rect(cx, cy, FONT_CELL_W, FONT_CELL_H); ctx.clip();
    ctx.fillText(ch, cx, cy + FONT_BASELINE);
    ctx.restore();
  }
  // 1-bit threshold: no anti-aliased fringes survive into the game
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const on = d[i + 3] >= 96;
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = on ? 255 : 0;
  }
  ctx.putImageData(img, 0, 0);
  // tighten advances to the inked width (+1px gap) so fallback fonts do not look gappy
  for (let i = 0; i < count; i++) {
    const cx = (i % FONT_COLS) * FONT_CELL_W, cy = Math.floor(i / FONT_COLS) * FONT_CELL_H;
    let maxX = -1;
    for (let y = 0; y < FONT_CELL_H; y++) for (let x = 0; x < FONT_CELL_W; x++) {
      if (d[((cy + y) * canvas.width + cx + x) * 4 + 3] > 0 && x > maxX) maxX = x;
    }
    if (maxX >= 0) adv[i] = Math.min(FONT_CELL_W, maxX + 2);
    else adv[i] = Math.max(3, Math.min(adv[i], 4));   // space
  }
  return { canvas, adv, count, index: glyphIndex, family };
}

/** Resolves once 'Silkscreen' is usable (true) or after `ms` (false). Never rejects. */
export function waitForPixelFont(ms = 1500): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let done = false;
    const finish = (ok: boolean) => { if (!done) { done = true; resolve(ok); } };
    setTimeout(() => finish(false), ms);
    try {
      const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
      if (!fonts || !fonts.load) { finish(false); return; }
      fonts.load('8px Silkscreen').then(
        (l) => finish(l.length > 0 || fonts.check('8px Silkscreen')),
        () => finish(false),
      );
    } catch { finish(false); }
  });
}
