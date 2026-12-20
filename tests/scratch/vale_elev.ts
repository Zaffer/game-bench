import { buildVale } from '../../src/world/vale';
const b = buildVale(); const a = b.area;
console.log(b.pois.map(p => `${p.id}:${a.elev[(p.y | 0) * a.w + (p.x | 0)]}`).join(' '));
console.log('river', a.elev[131 * 256 + 100], 'arm', a.elev[160 * 256 + 131]);
