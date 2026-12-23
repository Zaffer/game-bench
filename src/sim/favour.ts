// One favour a job. Somebody at home owes you, and they know which button to press.
import type { World, Ent } from './world';
import { hyp, TAU } from '../core/math';
import { S } from '../core/save';
export const FAVOURS: Record<string, { who: string; n: string; d: string }> = {
  pym: { who: 'Pym', n: 'One gun', d: 'The Second Helping has one gun. Pym lays shells on whatever is nearest you.' },
  tam: { who: 'Tam', n: 'Hot patch', d: 'A drone full of plate and coolant. Hull back up, heat to nothing.' },
  quill: { who: 'Quill', n: 'Matins', d: 'She rings the chapel bell down the radio. Everybody in earshot stops, stunned.' },
  tutt: { who: 'Tutt', n: 'Distraction', d: 'Fireworks, and a filthy song on all channels. Nobody fires a shot for a while.' },
  hob: { who: 'Hob', n: 'Soup', d: 'Hot, by airlock. Your guns run overclocked until it wears off.' },
};
/** how much somebody likes you: talk to them, and pick what you mean */
export const fond = (id: string) => { const r = S.rel[id] ?? 0; return id === 'hob' ? (S.done.includes('odd_pan') ? 3 : r > 0 ? 2 : S.mission >= 2 ? 1 : 0) : r >= 5 ? 3 : r >= 2 ? 2 : r >= 1 || ((id === 'pym' || id === 'tam') && S.mission >= 1) ? 1 : 0; };
const GUN = FAVOURS.pym!.d;
export const callable = () => (FAVOURS.pym!.d = S.ending === 'choose' ? 'Pym has the Depot\'s guns now. She borrows one, and lays shells on whatever is nearest you.' : GUN, S.mission < 1) ? [] : Object.keys(FAVOURS).filter(k => fond(k) > 0);
export const chosen = () => { const L = callable(); return L.includes(S.call ?? '') ? S.call! : L[0] ?? ''; };
export function favour(w: World, id: string, p: Ent, lv = fond(id)) {
  const pw = 1 + S.mission * 0.42;
  if (id === 'pym') { const own = p.id; let n = 0; const shot = () => { const L = w.foes().filter(f => f.team !== 0 && f.team !== w.truce && hyp(f.x - p.x, f.y - p.y) < 40).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y)); const f = L[n % Math.max(1, Math.min(L.length, 4))]; const a = w.rng.r(0, TAU), T = 0.85; const x = f ? f.x + f.vx * T * 0.8 + w.rng.r(-1, 1) : p.x + Math.cos(a) * 11, y = f ? f.y + f.vy * T * 0.8 + w.rng.r(-1, 1) : p.y + Math.sin(a) * 11; w.zones.push({ x, y, r: 5, t: 0, life: T, kind: 'mortar', dmg: 46 * pw, team: 0, own }); w.ev('mortar', p.x - 30, p.y - 44, { x2: x, y2: y, n: T, c: [2, 9, 5] }); if (++n < 4 + lv * 2) w.after(0.26, shot); }; w.after(0.5, shot); }
  if (id === 'tam') { for (const q of w.alivePlayers()) { const s = q.pl!; q.hp = Math.min(q.max, q.hp + q.max * (0.35 + lv * 0.2)); s.heat = 0; s.seize = 0; s.inv = Math.max(s.inv, 0.8 + lv * 0.5); w.ev('revive', q.x, q.y, { id: -1 }); } }
  if (id === 'quill') { const R = 20 + lv * 4; w.ev('bell', p.x, p.y, { n: R }); for (const f of w.foes()) { if (f.team === 0 || hyp(f.x - p.x, f.y - p.y) > R) continue; if (f.sq) f.sq.alert = true; f.stunT = Math.max(f.stunT ?? 0, (f.mass > 4 ? 1.4 : 2.4) + lv * 0.7); w.ev('stun', f.x, f.y, { id: f.id }); } }
  if (id === 'tutt') { w.lull = 4 + lv * 2; for (const b of w.bullets) if (b.team !== 0) b.life = 0; for (let i = 0; i < 9; i++) w.after(0.2 + i * w.lull / 10, () => { const a = w.rng.r(0, TAU), d = w.rng.r(14, 26); w.ev('firework', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6, { n: i }); }); }
  if (id === 'hob') for (const q of w.alivePlayers()) { q.pl!.ocT = 4 + lv * 2; q.pl!.heat = 0; w.ev('abil', q.x, q.y, { s: 'overclock' }); }
}
