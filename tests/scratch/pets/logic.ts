// Headless Pip logic test:  bun tests/scratch/pets/logic.ts
import { G } from '../../../src/core/game';
import { Btn, SIM_DT, emptyFrame, type InputFrame } from '../../../src/core/types';
import { createSim } from '../../../src/sim/index';
import { isLit } from '../../../src/sim/interact';
import { hasStatus } from '../../../src/sim/combat';
import { registerMob } from '../../../src/sim/defs';
import { initPets, DAZZLE_STATUS } from '../../../src/pets/index';
import type { Ent } from '../../../src/sim/types';

const noop = new Proxy({}, { get: (_t, k) => (k === 'blocking' || k === 'capturing' ? false : k === 'viewW' ? 480 : k === 'viewH' ? 270 : () => undefined) }) as any;
const frames: InputFrame[] = [emptyFrame(), emptyFrame(), emptyFrame(), emptyFrame()];
G.renderer = noop; G.fx = noop; G.audio = noop; G.ui = noop; G.view = noop;
const sections: Record<string, any> = {};
G.save = { register(n: string, s: any) { sections[n] = s; }, hasSave: () => false, load: () => false, save() {}, erase() {}, meta: () => null, settings: G.settings, saveSettings() {} } as any;
G.input = { frame: (s: number) => frames[s], consume: (s: number) => { frames[s].pressed = 0; frames[s].released = 0; }, rumble() {}, onJoinRequest: null } as any;

let fails = 0;
function ok(c: boolean, msg: string): void { console.log((c ? '  ok   ' : '  FAIL ') + msg); if (!c) fails++; }
G.sim = createSim(); G.sim.init(); initPets(); G.sim.newGame();
const P = G.players[0] as Ent, f = frames[0];
const step = (n = 1) => { for (let i = 0; i < n; i++) G.sim.step(); };
const secs = (s: number) => step(Math.ceil(s / SIM_DT));
for (const e of G.area.entities) if (e.mob) e.remove = true;
step(2);
const pip = G.pets.entity() as Ent;
const dist = () => Math.hypot(pip.x - P.x, pip.y - P.y);
ok(!!pip && pip.kind === 'pet' && pip.sprite === 'pip' && pip.mass < 0.001 && pip.team === 0, `Pip exists (${pip.x.toFixed(1)},${pip.y.toFixed(1)})`);

console.log('follow');
{
  G.sim.setArea(G.area.id, 40.5, 40.5); secs(0.5);
  f.moveX = 1; let maxD = 0; const x0 = P.x;
  for (let i = 0; i < 360; i++) { step(); maxD = Math.max(maxD, dist()); }
  f.moveX = 0; secs(1.2);
  ok(Math.abs(P.x - x0) > 5 && maxD < 3 && dist() < 1.3, `player ran ${Math.hypot(P.x - x0).toFixed(1)} tiles; Pip lagged at most ${maxD.toFixed(2)}, settled at ${dist().toFixed(2)}, anim ${pip.anim}`);
  secs(4);
  ok(G.pets.mode() === 'perch' && (pip.anim === 'sit' || pip.anim === 'perch'), `idle -> ${G.pets.mode()} anim ${pip.anim} z ${pip.z.toFixed(2)}`);
}
console.log('fetch (tap)');
{
  const b = G.sim.spawn('brazier', P.x + 4, P.y + 1, { lit: false }) as Ent;
  ok(!isLit(b), 'brazier starts unlit');
  f.pressed |= Btn.PetCmd; f.held |= Btn.PetCmd; step(6); f.held = 0; f.released |= Btn.PetCmd;
  let n = 0; while (n < 600 && !isLit(b)) { step(); n++; }
  ok(isLit(b) && !!b.light, `Pip kindled the brazier ${(n * SIM_DT).toFixed(2)}s after the tap`);
  let wx = P.x, wy = P.y;
  for (let k = 0; k < 16; k++) { const a = k * 0.4; wx = P.x + Math.cos(a) * 4.5; wy = P.y + Math.sin(a) * 4.5; if (G.sim.los(P.x, P.y, wx, wy) && G.sim.walkable(wx, wy, 0.3)) break; }
  const w = G.sim.spawn('pickup', wx, wy, { item: 'glimmercap', count: 1, still: true }) as Ent;
  secs(0.8);
  f.pressed |= Btn.PetCmd; f.held |= Btn.PetCmd; step(6); f.held = 0;
  n = 0; while (n < 900 && !w.remove && G.area.entities.indexOf(w) >= 0) { step(); n++; }
  ok(w.remove || G.area.entities.indexOf(w) < 0, `Pip carried the pickup home in ${(n * SIM_DT).toFixed(2)}s`);
  secs(1);
}
console.log('dazzle (hold)');
{
  registerMob({ id: 'test_shade', name: 'Shade', hp: 50, speed: 2, radius: 0.3, poise: 10, team: 2, sprite: 'dimling', attacks: [], brain: '', flags: { fearsLight: true } });
  const d = G.sim.spawn('test_shade', P.x + 3, P.y) as Ent;
  P.facing = 0; if (P.ctl) P.ctl.aim = 0;
  step(2);
  f.pressed |= Btn.PetCmd; f.held |= Btn.PetCmd;
  let n = 0; while (n < 300 && !hasStatus(d, DAZZLE_STATUS)) { step(); n++; }
  f.held = 0;
  ok(hasStatus(d, DAZZLE_STATUS) && d.stagger > 0 && d.mob!.fear > 0, `dazzled ${(n * SIM_DT).toFixed(2)}s after the press: stagger ${d.stagger.toFixed(2)} fear ${d.mob!.fear.toFixed(2)} speedMul ${d.speedMul}`);
  const cd = G.pets.cooldown();
  ok(cd.t > 10 && cd.max === 12 && !G.pets.command('dazzle'), `cooldown ${cd.t.toFixed(1)}/${cd.max}s blocks a second dazzle`);
  d.remove = true; secs(1);
}
console.log('bond + save');
{
  ok(G.pets.feed() && G.pets.bond() === 1 && !G.pets.feed(), `fed once -> bond ${G.pets.bond()}, second treat refused (full)`);
  G.pets.addBond(4);
  ok(G.pets.bond() === 3 && G.pets.cooldown().max === 8, `bond ${G.pets.bond()}: dazzle cooldown ${G.pets.cooldown().max}s`);
  P.hp = 50; G.events.emit('perfectDodge' as any, { player: P });
  ok(P.hp > 50, `heal-moth on perfect dodge: hp 50 -> ${P.hp}`);
  const blob = JSON.parse(JSON.stringify(sections.pets.serialize()));
  sections.pets.reset(); ok(G.pets.bond() === 0, 'reset clears bond');
  sections.pets.deserialize(blob); step(2);
  ok(G.pets.bond() === 3 && !!G.pets.entity(), `save round trip: bond ${G.pets.bond()}, Pip respawned`);
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
