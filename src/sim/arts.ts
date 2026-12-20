// Lantern arts: data in ArtDef (defs.ts), behaviour in small effect functions registered by id.
//   registerArtEffect('ward', (caster, art, angle) => { ... });
import { G, angDiff } from '../core/game';
import { TEAM_GLOAM, type DamageInfo } from '../core/types';
import type { Ent } from './types';
import type { ArtDef } from './defs';
import { S } from './state';
import { query } from './world';
import { applyDamage, canHit, spawnProjectile } from './combat';
import { setLit } from './interact';

export type ArtEffect = (caster: Ent, art: ArtDef, angle: number) => void;
const EFFECTS: Record<string, ArtEffect> = {};
export function registerArtEffect(id: string, fn: ArtEffect): void { EFFECTS[id] = fn; }
export function fireArt(caster: Ent, art: ArtDef, angle: number): void {
  const fn = EFFECTS[art.effect];
  if (fn) fn(caster, art, angle);
}

const INFO: DamageInfo = { amount: 0, type: 'light', src: null, x: 0, y: 0, dirX: 0, dirY: 0 };

/** Flare: throw the lantern's shutter wide. Cone of light — hurts and staggers Gloam-things, frightens what fears light, kindles braziers, burns fog away. */
registerArtEffect('flare', (e, art, ang) => {
  const P = art.params, range = P.range || 4.4, arc = P.arc || 1.9;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  G.fx.burst('light', e.x + cs * 0.4, e.y + sn * 0.4, 1, 26, { speed: range * 2.4, dirX: cs, dirY: sn, spread: arc * 0.5, life: 0.4 });
  G.fx.burst('ember', e.x + cs * 0.4, e.y + sn * 0.4, 1, 10, { speed: range * 1.4, dirX: cs, dirY: sn, spread: arc * 0.5, up: 0.6 });
  G.fx.telegraph('cone', e.x, e.y, { r: range, angle: ang, arc, color: 0xffd98a }, 0.12);
  G.fx.screenFlash(0xffe2a6, 0.14, 0.2);
  G.fx.shake(0.2, -cs, -sn);
  const n = query(e.x, e.y, range, S.buf2);
  for (let i = 0; i < n; i++) {
    const t = S.buf2[i] as Ent;
    if (t === e) continue;
    const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 0.001;
    if (d > t.radius + 0.4 && Math.abs(angDiff(ang, Math.atan2(dy, dx))) > arc * 0.5 + Math.asin(Math.min(1, t.radius / d))) continue;
    if (t.interact && (t.interact.kind === 'lamp_post' || t.interact.kind === 'brazier' || t.interact.kind === 'campfire')) { setLit(t, true, e); continue; }
    if (!canHit(e.team, t)) continue;
    const gloam = t.team === TEAM_GLOAM;
    INFO.amount = (P.damage || 12) * (gloam ? P.gloamMul || 2 : 1) * e.ctl!.atkMul; INFO.type = 'light'; INFO.src = e;
    INFO.x = t.x; INFO.y = t.y; INFO.dirX = dx / d; INFO.dirY = dy / d;
    INFO.poise = (P.poise || 40) * (gloam ? 1 : 0.4); INFO.knock = P.knock || 4; INFO.heavy = true; INFO.ranged = true;
    INFO.crit = false; INFO.blocked = false; INFO.parried = false; INFO.killed = false; INFO.status = undefined;
    applyDamage(t, INFO);
    const m = t.mob;
    if (m && !t.dead && m.def.flags && m.def.flags.fearsLight) m.fear = Math.max(m.fear, P.fear || 2);
  }
  // light pushes the Gloam back, literally
  const a = G.area, r = Math.ceil(range);
  const x0 = Math.max(0, Math.floor(e.x) - r), x1 = Math.min(a.w - 1, Math.floor(e.x) + r);
  const y0 = Math.max(0, Math.floor(e.y) - r), y1 = Math.min(a.h - 1, Math.floor(e.y) + r);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - e.x, dy = y + 0.5 - e.y, d = Math.hypot(dx, dy);
    if (d > range || (d > 1 && Math.abs(angDiff(ang, Math.atan2(dy, dx))) > arc * 0.5)) continue;
    a.fog[y * a.w + x] *= 0.15;
  }
});

/** Cinder bolt: a thrown coal of lamp-fire. Ignites what it hits and the ground it lands on. */
registerArtEffect('bolt', (e, art, ang) => {
  const P = art.params, cs = Math.cos(ang), sn = Math.sin(ang);
  spawnProjectile('cinder_bolt', e, e.x + cs * 0.5, e.y + sn * 0.5, ang, (P.damage || 18) * e.ctl!.atkMul, { poise: P.poise || 14, knock: P.knock || 3, heavy: true });
  G.fx.burst('ember', e.x + cs * 0.5, e.y + sn * 0.5, 1, 8, { speed: 2.5, dirX: cs, dirY: sn, spread: 0.8 });
  e.kx -= cs * 1.2; e.ky -= sn * 1.2;
});
