// Hand-pixelled 12×12 skill icons. Palette: . transparent, o outline, w bone, y gold, r red, f orange, t teal, b blue, g green, k dark, n brown, p purple
const PAL: Record<string, string> = { o: '#0b1220', w: '#e8dcc0', y: '#f2c14e', r: '#e0574f', f: '#f08a3c', t: '#6fd3c7', b: '#3a86c8', g: '#8fd36a', k: '#2a3550', n: '#9a6a3a', p: '#9a6ad0' };
const ICONS: Record<string, string[]> = {
  flaskfire: ['....oo......', '...onno.....', '...onno.....', '..oonnoo....', '.oyffffyo...', '.offrrffo...', 'offrrrrffo..', 'ofrryyrrfo..', 'ofrryyrrfo..', '.offrrffo...', '..oofffoo...', '....ooo.....'],
  shanty: ['.....oooo...', '.....owwwo..', '.....owoowo.', '.....owo.oo.', '.....owo....', '.....owo....', '..ooooyo....', '.oyyyyyo....', 'oyyyyyyo....', 'oyyyyyo.....', '.ooooo......', '............'],
  net: ['o..o..o..o..', '.ww.ww.ww.o.', '.w.w..w..w..', 'o.w.ww.ww.o.', '.w.w..w..w..', '.ww.ww.ww.o.', 'o.w..w..w...', '.w.ww.ww.wo.', '.ww..w..w...', 'o..ww.ww.wo.', '.o..o..o..o.', '............'],
  flare: ['.....r......', '.r...r...r..', '..r.oro.r...', '...oryro....', '..oryyyro...', 'rrryywyyrrr.', '..oryyyro...', '...oryro....', '..r.oro.r...', '.r...r...r..', '.....r......', '............'],
  ward: ['....oooo....', '...oyyyyo...', '....onno....', '...ottto....', '..otwwtto...', '..otwwwto...', '..ottwtto...', '..otttto....', '...ottto....', '..onnnnno...', '..ooooooo...', '............'],
  coil: ['......oo....', '.....otto...', '....ottwo...', '...ottwo....', '..otttooo...', '.otttttto...', '..oootttwo..', '....ottwo...', '...ottwo....', '..otwo......', '..owo.......', '...o........'],
  whirl: ['...oooo.....', '..owwwwoo...', '.owo..owwo..', '.oo....owo..', '....oo..owo.', '...owwo.owo.', '..owo.o.owo.', '..owo...owo.', '..owwo.owo..', '...owwwwo...', '....oooo....', '............'],
  charge: ['............', '....oo......', '....oyo.....', 'ooooooyyo...', 'oyyyyyyyyo..', 'oyyyyyyyyyo.', 'oyyyyyyyyo..', 'ooooooyyo...', '....oyo.....', '....oo......', '............', '............'],
  grapple: ['........ooo.', '.......owwo.', '......owoo..', '.....owo....', '....ono.....', '...ono......', '..ono.......', '.owo.oo.....', 'owo.owwo....', 'owwoowo.....', '.owwwo......', '..ooo.......'],
  ballista: ['o.........o.', 'oo...o...oo.', 'ono.owo.ono.', '.onoowoono..', '..onnwnno...', '...oowoo....', '....owo.....', '....owo.....', '...onwno....', '..ono.ono...', '.ono...ono..', '.oo.....oo..'],
  ink: ['............', '...oooo.....', '..okkkkoo...', '.okkkkkkko..', '.okkpkkkko..', 'okkkkkkpkko.', 'okkpkkkkkko.', '.okkkkkkko..', '.ookkkkoo...', '..o.oo.o....', '.o..o...o...', '............'],
  barnacle: ['............', '....ooo.....', '...owwwo....', '..owwkwwo...', '.oowwwwwoo..', 'owwoooooowo.', 'owkwowwkwwo.', 'owwwowwwwwo.', '.owwooowwo..', '..oo...oo...', '............', '............'],
  conch: ['............', '.....ooo....', '....obbbo...', '...obwwbo...', '..obwbbwbo..', '.obwbwwbwbo.', '.obwbbbbwbo.', '..obwwwwbo..', '.o.obbbbo.o.', 'obo.oooo.obo', '.o........o.', '............'],
};
const cache = new Map<string, string>();
/** Data-URL of the icon (crisp when scaled with image-rendering: pixelated). */
export function skillIcon(id: string): string {
  const hit = cache.get(id); if (hit) return hit; const rows = ICONS[id]; if (!rows) return '';
  const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d')!;
  rows.forEach((r, y) => { for (let x = 0; x < 12; x++) { const ch = r[x]; if (ch && ch !== '.') { g.fillStyle = PAL[ch] ?? '#fff'; g.fillRect(x, y, 1, 1); } } });
  const u = c.toDataURL(); cache.set(id, u); return u;
}
