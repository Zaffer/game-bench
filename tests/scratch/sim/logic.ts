// Headless sim logic test:  bun tests/scratch/sim/logic.ts
import { G } from '../../../src/core/game';
import { Btn, SIM_DT, emptyFrame, type InputFrame, type Entity } from '../../../src/core/types';
import { createSim } from '../../../src/sim/index';
import { mobAttack } from '../../../src/sim/mob';
import { igniteTile, setTod } from '../../../src/sim/env';
import { TOP_SPEED } from '../../../src/sim/state';
import type { Ent } from '../../../src/sim/types';

const noop = new Proxy({}, { get: (_t, k) => (k === 'blocking' || k === 'capturing' ? false : k === 'viewW' ? 480 : k === 'viewH' ? 270 : () => undefined) }) as any;
const frames: InputFrame[] = [emptyFrame(), emptyFrame(), emptyFrame(), emptyFrame()];
G.renderer = noop; G.fx = noop; G.audio = noop; G.ui = noop; G.view = noop;
const sections: Record<string, any> = {}; let blob: Record<string, unknown> | null = null;
G.save = { register(n: string, s: any) { sections[n] = s; }, hasSave: () => !!blob, load: () => { if (!blob) return false; for (const n in sections) sections[n].deserialize(blob[n]); return true; },
  save() {}, erase() {}, meta: () => null, settings: G.settings, saveSettings() {} } as any;
G.input = { frame: (s: number) => frames[s], consume: (s: number) => { frames[s].pressed = 0; frames[s].released = 0; }, rumble() {}, onJoinRequest: null } as any;
G.settings.aimAssist = true;

let fails = 0;
const ms = (steps: number) => (steps * SIM_DT * 1000).toFixed(0) + 'ms';
function ok(cond: boolean, msg: string): void { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails++; }
const events: string[] = [];
for (const t of ['hit', 'kill', 'parry', 'perfectDodge', 'partyWipe', 'respawn', 'kindle', 'playerDown', 'stagger', 'timeOfDay'] as const) G.events.on(t as any, () => events.push(t));

G.sim = createSim(); G.sim.init(); G.sim.newGame();
const P = G.players[0] as Ent, f = frames[0], c = P.ctl!, p = P.player!;
const step = (n = 1) => { for (let i = 0; i < n; i++) G.sim.step(); };
const press = (b: number) => { f.pressed |= b; f.held |= b; };
const release = (b: number) => { f.held &= ~b; f.released |= b; };
const idle = () => { f.moveX = f.moveY = 0; f.held = 0; f.pressed = 0; step(90); };
const mobs = (def: string) => G.area.entities.filter(e => e.def === def && !e.dead) as Ent[];
const clearFoes = () => { for (const e of G.area.entities) if (e.mob && !e.mob.def.flags?.dummy) e.remove = true; step(); };
console.log(`area ${G.area.id} ${G.area.w}x${G.area.h}, entities ${G.area.entities.length}, decos ${G.area.decos.length}, player at ${P.x},${P.y} sprite ${P.sprite}`);

console.log('movement');
{
  f.moveX = 1; let n = 0; const top = TOP_SPEED * 1.08;
  while (Math.hypot(P.vx, P.vy) < top * 0.99 && n < 60) { step(); n++; }
  ok(n <= 9, `top speed ${Math.hypot(P.vx, P.vy).toFixed(2)} in ${n} steps (${ms(n)})`);
  ok(P.vx > 3 && P.vy < -3, `screen-right maps to world (${P.vx.toFixed(2)},${P.vy.toFixed(2)})`);
  f.moveX = 0; n = 0;
  while (Math.hypot(P.vx, P.vy) > 0.01 && n < 60) { step(); n++; }
  ok(n <= 11, `stops in ${n} steps (${ms(n)})`);
}

console.log('light attack + combo + buffer + hit-stop');
const dummy = mobs('dummy')[1];
{
  G.sim.setArea(G.area.id, dummy.x, dummy.y + 1.5); idle();
  P.facing = -Math.PI / 2 + 0.75;     // 43 degrees off: aim assist must snap to the dummy
  const hp0 = dummy.hp; let n = 0, hitStep = -1, frz = 0;
  press(Btn.Attack);
  while (n < 40 && hitStep < 0) { step(); n++; if (dummy.hp < hp0) { hitStep = n; frz = dummy.freeze; } }
  release(Btn.Attack);
  ok(Math.abs(P.facing + Math.PI / 2) < 0.05, `aim assist snapped facing to ${P.facing.toFixed(2)}`);
  const w = c.weapon.light[0];
  ok(hitStep > 0 && hitStep <= Math.ceil(w.windup / SIM_DT) + 2, `light 1 hit on step ${hitStep} (${ms(hitStep)}; windup ${w.windup * 1000}ms), dmg ${(hp0 - dummy.hp).toFixed(1)}`);
  ok(Math.abs(frz - 0.025) < 0.02 && P.freeze > 0, `hit-stop target ${(frz * 1000).toFixed(0)}ms attacker ${(P.freeze * 1000).toFixed(0)}ms`);
  // buffered second + third press, each made the moment the previous hit lands
  const seq: string[] = [P.anim];
  for (let k = 0; k < 2; k++) {
    press(Btn.Attack); step(); release(Btn.Attack);
    const before = dummy.hp; let m = 0; const prev = c.move;
    while (m < 80 && (c.move === prev || dummy.hp >= before)) { step(); m++; if (dummy.hp > before) break; }
    seq.push(c.move ? c.move.anim : '-');
    console.log(`       chain ${k + 2}: landed ${ms(m)} after the buffered press`);
  }
  ok(seq.join('>') === 'attack1>attack2>attack3', `combo chained via buffer: ${seq.join(' > ')}`);
  idle();
  // heavy: hold to full charge
  const h0 = dummy.hp; press(Btn.Heavy); step(Math.ceil(1.1 / SIM_DT));
  ok(c.holding && p.charge! >= 1, `heavy holds charge (charge ${p.charge})`);
  const h1 = dummy.hp; void h0;
  release(Btn.Heavy); let m = 0, hf = 0; while (m < 40 && dummy.hp >= h1) { step(); m++; hf = dummy.freeze; }
  ok(dummy.hp < h1 && hf >= 0.055, `charged heavy lands ${ms(m)} after release, dmg ${(h1 - dummy.hp).toFixed(1)}, hit-stop ${(hf * 1000).toFixed(0)}ms`);
  idle();
}

console.log('dodge i-frames + perfect dodge');
{
  const hp0 = P.hp, fl0 = p.flame;
  f.moveX = -1; press(Btn.Dodge); step(); f.moveX = 0; release(Btn.Dodge);
  ok(c.state === 'dodge' && P.iframes > 0, `rolling on step 1, iframes ${(P.iframes * 1000).toFixed(0)}ms`);
  G.sim.damage(P, { amount: 30, type: 'phys', src: dummy, x: P.x, y: P.y, dirX: 1, dirY: 0 });
  ok(P.hp === hp0 && events.includes('perfectDodge') && p.flame === fl0 + 1 && c.critNext, `no damage, perfect dodge rewarded (flame ${fl0}->${p.flame})`);
  const x0 = P.x, y0 = P.y; step(Math.ceil(0.34 / SIM_DT));
  console.log(`       roll travelled ${Math.hypot(P.x - x0, P.y - y0).toFixed(2)} tiles, state ${c.state}`);
  c.mercy = 0;
  G.sim.damage(P, { amount: 10, type: 'phys', src: dummy, x: P.x, y: P.y, dirX: 1, dirY: 0 });
  ok(P.hp < hp0, `vulnerable after the roll (hp ${P.hp})`);
  P.hp = P.maxHp; idle();
}

console.log('parry');
{
  clearFoes();
  const d = G.sim.spawn('dimling', P.x + 1.1, P.y) as Ent;
  d.mob!.targetId = P.id; d.mob!.brainId = ''; d.facing = Math.PI; P.facing = 0;
  step(2);
  const hp0 = P.hp, fl0 = p.flame, tele = d.mob!.def.attacks[0].telegraph;
  ok(mobAttack(d, 0), 'dimling starts a telegraphed attack');
  step(Math.round((tele - 0.09) / SIM_DT));
  press(Btn.Block);
  let n = 0; while (n < 40 && d.stagger <= 0) { step(); n++; }
  ok(d.stagger > 1 && P.hp === hp0 && events.includes('parry') && p.flame >= fl0 + 1, `parried: dimling staggered ${d.stagger.toFixed(2)}s, hp ${P.hp}, flame ${p.flame}`);
  release(Btn.Block); d.remove = true; idle();
}

console.log('dimling brain');
{
  const d = G.sim.spawn('dimling', P.x + 6, P.y, { facing: Math.PI }) as Ent;
  const hp0 = P.hp, d0 = Math.hypot(d.x - P.x, d.y - P.y); let n = 0, atkAt = -1, minD = d0;
  while (n < 15 / SIM_DT && P.hp >= hp0) { step(); n++; minD = Math.min(minD, Math.hypot(d.x - P.x, d.y - P.y)); if (atkAt < 0 && d.mob!.atk) atkAt = n; }
  ok(atkAt > 0 && P.hp < hp0, `approached (${d0.toFixed(1)} -> ${minD.toFixed(1)} tiles), attack began at ${(atkAt * SIM_DT).toFixed(2)}s, hit landed at ${(n * SIM_DT).toFixed(2)}s (hp ${P.hp.toFixed(0)})`);
  d.remove = true; P.hp = P.maxHp; idle();
}

console.log('waylamp + wipe + respawn');
{
  const lamp = G.area.entities.find(e => e.def === 'waylamp') as Ent;
  G.sim.setArea(G.area.id, lamp.x + 0.9, lamp.y); idle();
  f.held = Btn.Interact; f.pressed = Btn.Interact; step(Math.ceil(0.9 / SIM_DT)); f.held = 0;
  ok(!!lamp.interact!.data.lit && typeof G.flags['lamp:last'] === 'string' && events.includes('kindle') && !!lamp.light, `kindled: lamp:last = ${G.flags['lamp:last']}`);
  G.sim.setArea(G.area.id, 44.5, 36.5); idle();
  p.wax = 37; c.sparkUsed = true; c.mercy = 0; P.iframes = 0;
  G.sim.damage(P, { amount: 999, type: 'true', src: null, x: P.x, y: P.y, dirX: 0, dirY: 0 });
  ok(p.downed && events.includes('partyWipe'), 'downed -> party wipe');
  step(Math.ceil(1.6 / SIM_DT));
  const lost = G.area.entities.find(e => e.pickup && e.pickup.item === 'wax_lost');
  ok(!p.downed && P.hp === P.maxHp && Math.hypot(P.x - lamp.x, P.y - lamp.y) < 2.5 && events.includes('respawn'), `woke at the lamp (${P.x.toFixed(1)},${P.y.toFixed(1)}) hp ${P.hp}`);
  ok(!!lost && lost.pickup!.count === 37 && p.wax === 0, `dropped wax waits where you fell (${lost ? lost.x.toFixed(1) + ',' + lost.y.toFixed(1) : 'missing'})`);
}

console.log('night fog + fire');
{
  setTod(0.9); step(Math.ceil(6 / SIM_DT));
  const a = G.area, at = (x: number, y: number) => a.fog[y * a.w + x];
  ok(at(14, 50) > 0.8 && at(60, 60) === 0 && at(32, 32) === 0, `gloam ${G.env.gloam.toFixed(2)} ambient ${G.env.ambient.toString(16)}: marsh fog ${at(14, 50).toFixed(2)}, high ground ${at(60, 60).toFixed(2)}, by the lit post ${at(32, 32).toFixed(2)}`);
  ok(events.includes('timeOfDay'), 'timeOfDay emitted');
  const lit = igniteTile(a, 58, 58); const n0 = a.entities.length; step(Math.ceil(7 / SIM_DT));
  ok(lit && G.tiles[a.ground[58 * a.w + 58]].name === 'cinder', `grass burned to cinder; fire entities left ${a.entities.filter((e: Entity) => e.def === 'fire').length} (entities ${n0} -> ${a.entities.length})`);
}
console.log('save round trip');
{
  p.wax = 21; const px = P.x, py = P.y;
  blob = { sim: JSON.parse(JSON.stringify(sections.sim.serialize())), flags: JSON.parse(JSON.stringify(sections.flags.serialize())) };
  const okc = G.sim.continueGame();
  const Q = G.players[0] as Ent, lamp = G.area.entities.find(e => e.def === 'waylamp') as Ent;
  ok(okc && G.sim.started && Q !== P && Math.hypot(Q.x - px, Q.y - py) < 0.1 && Q.player!.wax === 21 && !!lamp.light && lamp.interact!.prompt === 'Rest' && G.env.tod > 0.89,
    `continued at (${Q.x.toFixed(1)},${Q.y.toFixed(1)}) wax ${Q.player!.wax} tod ${G.env.tod.toFixed(2)} lamp lit ${!!lamp.light}`);
}
const t0 = performance.now(); step(1200); const per = (performance.now() - t0) / 1200;
console.log(`step cost ${(per * 1000).toFixed(0)}us with ${G.area.entities.length} entities`);
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
