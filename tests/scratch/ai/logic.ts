// Headless AI logic test:  bun tests/scratch/ai/logic.ts
import { G } from '../../../src/core/game';
import { SIM_DT, emptyFrame, type InputFrame } from '../../../src/core/types';
import { createSim } from '../../../src/sim/index';
import { spawnProp } from '../../../src/sim/interact';
import { blockCell, BLOCK_ALL, walkable } from '../../../src/sim/world';
import type { Ent } from '../../../src/sim/types';
import { initAI } from '../../../src/ai/index';
import { MOB_IDS } from '../../../src/content/mobs';

(globalThis as any).__DEV__ = false;
let teleN = 0; const texts: string[] = [];
const base = new Proxy({}, { get: (_t, k) => (k === 'blocking' || k === 'capturing' ? false : k === 'viewW' ? 480 : k === 'viewH' ? 270 : () => undefined) }) as any;
const fx = new Proxy({}, { get: (_t, k) => (k === 'telegraph' ? () => { teleN++; } : k === 'floatText' ? (s: string) => { texts.push(s); } : () => undefined) }) as any;
const frames: InputFrame[] = [emptyFrame(), emptyFrame(), emptyFrame(), emptyFrame()];
G.renderer = base; G.fx = fx; G.audio = base; G.ui = base; G.view = base;
G.save = { register() {}, hasSave: () => false, load: () => false, save() {}, erase() {}, meta: () => null, settings: G.settings, saveSettings() {} } as any;
G.input = { frame: (s: number) => frames[s], consume: (s: number) => { frames[s].pressed = 0; frames[s].released = 0; }, rumble() {}, onJoinRequest: null } as any;

let fails = 0;
function ok(cond: boolean, msg: string): void { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails++; }
G.sim = createSim(); G.sim.init(); initAI(); G.sim.newGame();
const P = G.players[0] as Ent;
const A = G.area;
// carve an open plaza (test only)
const CX = 30.5, CY = 50.5;
const carve = () => { for (let y = 37; y <= 63; y++) for (let x = 17; x <= 43; x++) A.flags[y * A.w + x] &= ~7; };
carve();
console.log(`area ${A.id} ${A.w}x${A.h}; plaza at ${CX},${CY}`);
if (!CX) { console.log('no plaza'); process.exit(1); }
const bad = (): string => { for (const e of G.area.entities) if (!(e.x === e.x && e.y === e.y && e.vx === e.vx && e.facing === e.facing && e.hp === e.hp)) return e.def; return ''; };
const clear = () => { carve(); for (const e of G.area.entities) if (e.mob || (e.kind === 'prop' && Math.hypot(e.x - CX, e.y - CY) < 14)) e.remove = true; G.sim.step(); };
const home = (f = 0) => { G.sim.setArea(A.id, CX, CY); P.facing = f; P.hp = P.maxHp; P.vx = P.vy = 0; P.kx = P.ky = 0; };
G.env.tod = 0.5;
function run(sec: number, each?: (t: number) => void, keep = true): void {
  const n = Math.round(sec / SIM_DT);
  for (let i = 0; i < n; i++) { if (keep) { P.hp = P.maxHp; if (P.player!.downed) P.player!.downed = false; } G.sim.step(); if (each) each(i * SIM_DT); }
}

console.log('each mob vs an idle player');
for (const id of MOB_IDS) {
  clear(); home(0); teleN = 0;
  let lamp: Ent | null = null;
  if (id === 'snuffer') lamp = spawnProp('brazier', CX + 3, CY + 4, { lit: true });
  const e = G.sim.spawn(id, id === 'lurker' ? CX + 1.1 : CX + 5, CY + (id === 'snuffer' ? 6 : 0), { facing: Math.PI }) as Ent;
  let atks = 0, was = false, hits = 0, nan = '', minD = 99, hp0 = P.hp;
  run(14, () => {
    const a = !!e.mob!.atk; if (a && !was) atks++; was = a;
    if (P.hp < hp0) hits++; hp0 = P.maxHp;
    if (!nan) nan = bad();
    minD = Math.min(minD, Math.hypot(e.x - P.x, e.y - P.y));
  });
  if (id === 'snuffer') ok(!nan && !!lamp && !lamp.interact!.data.lit && teleN > 0, `snuffer put the brazier out (telegraphs ${teleN}), ignored the player (closest ${minD.toFixed(1)})`);
  else ok(!nan && atks > 0 && teleN > 0 && hits > 0, `${id}: attacks ${atks}, telegraphs ${teleN}, hit-steps ${hits}, closest ${minD.toFixed(1)}, sprite ${e.sprite} ${nan ? 'NaN in ' + nan : ''}`);
}

console.log('stage manager: groups take turns');
{
  clear(); home(0);
  const pack: Ent[] = [];
  for (let i = 0; i < 8; i++) pack.push(G.sim.spawn('dimling', CX + 6 + (i % 3), CY - 3 + i, { facing: Math.PI }) as Ent);
  for (let i = 0; i < 2; i++) pack.push(G.sim.spawn('thornwolf', CX - 7, CY - 1 + i * 2, { facing: 0 }) as Ent);
  const was = pack.map(() => false), who = new Set<number>(); let maxW = 0, maxN = 0, minGap = 9, last = -9, starts = 0, nan = '', maxLoad = 0;
  run(20, t => {
    let w = 0, n = 0;
    pack.forEach((e, i) => {
      const a = e.mob!.atk;
      if (a) { w += a.weight ?? 3; n++; }
      if (a && !was[i]) { starts++; who.add(e.id); minGap = Math.min(minGap, t - last); last = t; }
      was[i] = !!a;
    });
    maxW = Math.max(maxW, w); maxN = Math.max(maxN, n); maxLoad = Math.max(maxLoad, G.ai.attackLoad(P));
    if (!nan) nan = bad();
  });
  ok(!nan && maxW <= G.ai.attackCap && maxLoad <= G.ai.attackCap, `max concurrent attack weight ${maxW} (granted ${maxLoad}) <= ${G.ai.attackCap}, max ${maxN} attackers at once`);
  ok(starts >= 8 && who.size >= 5 && minGap >= 0.2, `${starts} attacks by ${who.size} different mobs in 20 s, min gap ${minGap.toFixed(2)} s`);
  // flanking: where do they stand?
  const angs = pack.filter(e => !e.dead).map(e => Math.atan2(e.y - P.y, e.x - P.x));
  const octs = new Set(angs.map(a => Math.round(a / (Math.PI / 4)) & 7));
  ok(octs.size >= 4, `surround: ${octs.size} of 8 octants occupied`);
}

console.log('wolves flank');
{
  clear(); home(0);
  const ws = [0, 1, 2].map(i => G.sim.spawn('thornwolf', CX + 7, CY - 1 + i, { facing: Math.PI }) as Ent);
  let spread = 0;
  run(9, () => { for (const a of ws) for (const b of ws) { const d = Math.abs(Math.atan2(Math.sin(Math.atan2(a.y - P.y, a.x - P.x) - Math.atan2(b.y - P.y, b.x - P.x)), Math.cos(Math.atan2(a.y - P.y, a.x - P.x) - Math.atan2(b.y - P.y, b.x - P.x)))); if (d > spread) spread = d; } });
  ok(spread > 2.4, `wolves reached opposite sides (max angular spread ${spread.toFixed(2)} rad)`);
}

console.log('tusker stuns itself on a wall');
{
  clear(); home(0);
  for (let dy = -4; dy <= 4; dy++) blockCell(A, Math.floor(CX) - 1, Math.floor(CY) + dy, BLOCK_ALL);
  const t = G.sim.spawn('tusker', CX + 5, CY, { facing: Math.PI }) as Ent;
  let stunned = 0, charged = false;
  run(12, () => {
    const m = t.mob!;
    if (m.atk && m.atk.id === 'charge' && m.locked && !charged) { charged = true; P.x = CX; P.y = CY + 9; }   // step out of the line
    if (charged && t.stagger > stunned) stunned = t.stagger;
  });
  ok(charged && stunned > 1.5, `charge missed and hit the wall: stunned ${stunned.toFixed(2)} s at x=${t.x.toFixed(1)}`);
}

console.log('pallbearer guard');
{
  clear(); home(0);
  const b = G.sim.spawn('pallbearer', CX + 1.5, CY, { facing: Math.PI }) as Ent; b.mob!.targetId = P.id;
  const h0 = b.hp; G.sim.damage(b, { amount: 14, type: 'phys', src: P, x: b.x, y: b.y, dirX: 1, dirY: 0 });
  const front = h0 - b.hp; b.freeze = 0;
  const h1 = b.hp; G.sim.damage(b, { amount: 14, type: 'phys', src: P, x: b.x, y: b.y, dirX: -1, dirY: 0 });
  const back = h1 - b.hp;
  ok(front > 0 && front < 3 && back >= 14, `frontal light hit ${front.toFixed(1)}, from behind ${back.toFixed(1)}`);
  G.sim.damage(b, { amount: 40, type: 'phys', src: P, x: b.x, y: b.y, dirX: 1, dirY: 0, heavy: true });
  G.sim.damage(b, { amount: 40, type: 'phys', src: P, x: b.x, y: b.y, dirX: 1, dirY: 0, heavy: true });
  ok(b.stagger > 1 && texts.includes('GUARD BROKEN'), `two heavies break the guard (stagger ${b.stagger.toFixed(2)})`);
}

console.log('mourner petrifies in brazier light; heavy shatters');
{
  clear(); home(0);
  spawnProp('brazier', CX + 2, CY, { lit: true });
  const m = G.sim.spawn('mourner', CX + 9, CY, { facing: Math.PI }) as Ent;
  run(10);
  const stone = m.mob!.mem.stone > 0, x0 = m.x; run(1);
  const h0 = m.hp; G.sim.damage(m, { amount: 20, type: 'phys', src: P, x: m.x, y: m.y, dirX: 1, dirY: 0, heavy: true });
  ok(stone && Math.abs(m.x - x0) < 0.05 && h0 - m.hp >= 59, `stone at ${Math.hypot(m.x - CX - 2, m.y - CY).toFixed(1)} tiles from the brazier, heavy 20 dealt ${(h0 - m.hp).toFixed(0)}`);
}

console.log('navigation: L-shaped wall');
{
  clear(); home(0);
  const bx = Math.floor(CX), by = Math.floor(CY);
  for (let d = -5; d <= 5; d++) { blockCell(A, bx + 3, by + d, BLOCK_ALL); blockCell(A, bx + 3 - Math.min(6, d + 5), by - 5, BLOCK_ALL); }
  const d1 = G.sim.spawn('dimling', CX + 8, CY, { facing: Math.PI }) as Ent, w1 = G.sim.spawn('pallbearer', CX + 7, CY + 1, { facing: Math.PI }) as Ent;
  d1.mob!.targetId = P.id; w1.mob!.targetId = P.id;
  let md = 99, mw = 99, hit = false; const hp = P.maxHp;
  run(20, () => { md = Math.min(md, Math.hypot(d1.x - P.x, d1.y - P.y)); mw = Math.min(mw, Math.hypot(w1.x - P.x, w1.y - P.y)); if (P.hp < hp) hit = true; });
  ok(md < 4.5 && mw < 3 && walkable(d1.x, d1.y, 0.1), `around the wall in 20 s: dimling closest ${md.toFixed(1)}, pallbearer closest ${mw.toFixed(1)}, field builds ${G.ai.stats.builds}`);
  void hit;
}

console.log('perf: 80 mobs');
{
  clear(); home(0);
  for (let i = 0; i < 80; i++) { const id = MOB_IDS[i % MOB_IDS.length]; G.sim.spawn(id === 'lurker' ? 'dimling' : id, CX - 10 + (i % 10) * 2.2, CY - 10 + Math.floor(i / 10) * 2.4 + (i % 10 === 5 ? 1 : 0)); }
  run(2);
  const n = Math.round(10 / SIM_DT), mobsN = G.area.entities.filter(e => e.mob).length; let nan = '';
  const t0 = performance.now();
  for (let i = 0; i < n; i++) { P.hp = P.maxHp; G.sim.step(); }
  const per = (performance.now() - t0) / n; nan = bad();
  console.log('       in combat:', G.area.entities.filter(e => e.mob && e.mob.targetId).length, 'alive', G.area.entities.filter(e => e.mob && !e.dead).length);
  ok(!nan && per < 1.2, `${mobsN} mobs: ${per.toFixed(3)} ms per whole sim step (budget 1.2)`);
}
console.log(fails ? `${fails} FAILED` : 'ALL OK');
process.exit(fails ? 1 : 0);
