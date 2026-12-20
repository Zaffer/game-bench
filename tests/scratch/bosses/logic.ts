// Headless boss logic test:  bun tests/scratch/bosses/logic.ts
import { G } from '../../../src/core/game';
import { Btn, SIM_DT, emptyFrame, type InputFrame } from '../../../src/core/types';
import { createSim } from '../../../src/sim/index';
import { initBosses } from '../../../src/bosses/index';
import type { Ent } from '../../../src/sim/types';

(globalThis as any).__DEV__ = false;
let teles = 0;
const noop = new Proxy({}, { get: (_t, k) => (k === 'blocking' || k === 'capturing' ? false : k === 'viewW' ? 480 : k === 'viewH' ? 270 : k === 'telegraph' ? () => { teles++; } : () => undefined) }) as any;
const frames: InputFrame[] = [emptyFrame(), emptyFrame(), emptyFrame(), emptyFrame()];
G.renderer = noop; G.fx = noop; G.audio = noop; G.ui = noop; G.view = noop;
G.save = { register() {}, hasSave: () => false, load: () => false, save() {}, erase() {}, meta: () => null, settings: G.settings, saveSettings() {} } as any;
G.input = { frame: (s: number) => frames[s], consume: (s: number) => { frames[s].pressed = 0; frames[s].released = 0; }, rumble() {}, onJoinRequest: null } as any;

let fails = 0;
function ok(c: boolean, msg: string): void { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails++; }
G.sim = createSim(); G.sim.init(); G.sim.newGame(); initBosses();
const P = G.players[0] as Ent, f = frames[0];
const ev: string[] = []; let taken = 0, hitsOnP = 0;
G.events.on('bossStart', p => ev.push('start:' + p.bossId));
G.events.on('bossPhase', p => ev.push('phase' + p.phase + ':' + p.bossId));
G.events.on('bossDead', p => ev.push(((p as any).yielded ? 'yield:' : 'dead:') + p.bossId));
G.events.on('hit', ({ target, info }) => { if (target === P && !info.parried) { taken += info.amount; hitsOnP++; } });
const clear = () => { for (const e of G.area.entities) if (e.mob) e.remove = true; G.sim.step(); };
const HX = P.x, HY = P.y;

function run(id: string, opts: { warden?: boolean; dormant?: boolean; secs?: number; chip?: number } = {}): Ent {
  clear(); ev.length = 0; taken = 0; hitsOnP = 0; teles = 0;
  P.x = HX; P.y = HY; P.hp = P.maxHp; P.player!.lanternOn = true;
  const e = G.bosses.spawn(id, HX + 5, HY, { warden: opts.warden, dormant: opts.dormant, force: true }) as Ent;
  if (opts.dormant) { for (let i = 0; i < 240; i++) G.sim.step(); ok(!e.boss!.started && e.hidden, `${id}: dormant stays asleep + hidden`); G.events.emit('bossStart', { bossId: id, def: 'boss_' + id }); }
  const steps = Math.round((opts.secs ?? 60) / SIM_DT); let maxAdds = 0, minHp = P.maxHp;
  for (let n = 0; n < steps; n++) {
    // scripted player: orbit the boss, roll every 1.3 s, keep topping up
    const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy) || 1, a = n * SIM_DT * 0.9;
    f.moveX = Math.cos(a) * (d > 6 ? 0.3 : 1) + (d > 6 ? (dx - dy) / d * 0.7 : 0); f.moveY = Math.sin(a);
    if (n % 156 === 0) { f.pressed |= Btn.Dodge; f.held |= Btn.Dodge; } else f.held &= ~Btn.Dodge;
    G.sim.step();
    minHp = Math.min(minHp, P.hp);
    if (n % 120 === 60) {
      if (!P.player!.downed) P.hp = Math.min(P.maxHp, P.hp + 25);
      if (!e.dead && !e.boss!.done && e.boss!.started && e.boss!.introT <= 0) G.sim.damage(e, { amount: e.maxHp * (opts.chip ?? 0.03), type: 'true', src: P, x: e.x, y: e.y, dirX: 0, dirY: 0, silent: true, ranged: true });
      maxAdds = Math.max(maxAdds, e.boss!.adds.length);
    }
  }
  console.log(`       ${id}: events ${ev.join(' ')} | telegraphs ${teles} | hits on player ${hitsOnP} (${taken.toFixed(0)} dmg, min hp ${minHp.toFixed(0)}/${P.maxHp}) | adds ${maxAdds} | flag ${G.flags['boss:' + id]}`);
  return e;
}
try {
  for (const id of ['choirmaster', 'glimmerhart', 'hollow_maw', 'undertow']) {
    run(id, { dormant: id === 'undertow' });
    ok(ev.includes('start:' + id) && ev.includes('phase2:' + id) && ev.includes('dead:' + id) && G.flags['boss:' + id] === 'dead', `${id}: start, phase 2 and death fired`);
    ok(teles >= 8 && ev.filter(x => x.startsWith('start')).length === (id === 'undertow' ? 2 : 1), `${id}: ${teles} telegraphs, started once (undertow: wake request + start)`);
  }
  for (const id of ['brannoch', 'maren']) {
    const e = run(id);
    ok(ev.includes('start:' + id) && ev.includes('phase2:' + id) && ev.includes('yield:' + id) && !e.dead && e.team === 0, `${id}: phase 2 then yields alive (flag ${G.flags['boss:' + id]})`);
  }
  { const e = run('brannoch', { warden: true }); ok(ev.includes('dead:brannoch') && e.dead && e.boss!.warden, 'warden brannoch dies instead of yielding'); }
  { // hart: shuttered + never struck = calm, no fight
    clear(); ev.length = 0; P.x = HX; P.y = HY; P.player!.lanternOn = false;
    const e = G.bosses.spawn('glimmerhart', HX + 3, HY, { force: true }) as Ent;
    f.moveX = f.moveY = 0; for (let i = 0; i < 360; i++) G.sim.step();
    ok(G.bosses.hartCalm(e) && !e.boss!.started, 'hart stays calm for a shuttered lantern');
    P.player!.lanternOn = true; for (let i = 0; i < 60; i++) G.sim.step();
    ok(!G.bosses.hartCalm(e) && e.boss!.started, 'hart wakes when the lantern opens');
    // wipe reset
    G.sim.damage(e, { amount: e.maxHp * 0.6, type: 'true', src: P, x: e.x, y: e.y, dirX: 0, dirY: 0, silent: true });
    for (let i = 0; i < 400; i++) G.sim.step();
    const p2 = e.boss!.phase; G.events.emit('partyWipe', {});
    ok(p2 === 2 && e.hp === e.maxHp && !e.boss!.started && e.boss!.phase === 1 && e.boss!.adds.length === 0, `wipe resets the fight (was phase ${p2}, hp back to ${e.hp})`);
  }
} catch (err) { console.log(err); fails++; }
console.log(fails ? `FAILED ${fails}` : 'ALL OK');
process.exit(fails ? 1 : 0);
