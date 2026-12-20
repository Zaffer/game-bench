import { buildVale } from '../../src/world/vale';
const b = buildVale(); const a = b.area;
for (let y = 102; y <= 136; y++) { let s = ''; for (let x = 26; x <= 76; x++) { const f = a.flags[y * 256 + x]; const o = b.objects.find(o => (o.x | 0) === x && (o.y | 0) === y); s += o ? o.type[0].toUpperCase() : f & 1 ? '#' : '.'; } console.log(s); }
