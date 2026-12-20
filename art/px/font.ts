// Tiny 3x5 pixel font for build-time preview sheets (labels only; never shipped in the atlas).
import { Px, type Rgb } from './px';

const G: Record<string, string> = {
  a: '010101111101101', b: '110101110101110', c: '011100100100011', d: '110101101101110', e: '111100110100111',
  f: '111100110100100', g: '011100101101011', h: '101101111101101', i: '111010010010111', j: '001001001101010',
  k: '101101110101101', l: '100100100100111', m: '101111111101101', n: '110101101101101', o: '010101101101010',
  p: '110101110100100', q: '010101101110011', r: '110101110101101', s: '011100010001110', t: '111010010010010',
  u: '101101101101111', v: '101101101101010', w: '101101111111101', x: '101101010101101', y: '101101010010010',
  z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001',
  5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010', 9: '010101011001110',
  _: '000000000000111', '/': '001001010100100', '-': '000000111000000', '.': '000000000000010', ' ': '000000000000000',
};
/** Draw lowercase text; returns the x after the last glyph. */
export function text(p: Px, str: string, x: number, y: number, c: Rgb, scale = 1): number {
  for (const ch of str.toLowerCase()) {
    const g = G[ch] ?? G['-'];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') p.rect(x + i * scale, y + j * scale, scale, scale, c);
    x += 4 * scale;
  }
  return x;
}
export function textWidth(str: string, scale = 1): number { return str.length * 4 * scale; }
