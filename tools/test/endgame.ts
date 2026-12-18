// Headless endgame checks: bounty, the Deeps (3 fathoms), a storm surge, a duel.
import { World } from '../../src/sim/world';
import { newChar } from '../../src/sim/items';
import { emptyInput, K, BTN, PS } from '../../src/sim/ent';
import { Brain } from '../../src/bot';
import * as A from '../../src/sim/actions';
const w = new World(77); const p = w.addPlayer(0, newChar(0)); const b = new Brain(w, p); b.skill = 0.6; const inp = emptyInput();
const banners: string[] = [];
const run = (secs: number, until: () => boolean, f: () => void = () => b.think(inp)) => { for (let i = 0; i < secs * 60; i++) { f(); w.step([inp]); for (const ev of w.events) if (ev.t === 'banner') banners.push(ev.s!); w.events.length = 0; if (until()) return true; } return false; };
// finish the story first
console.log('story:', run(40 * 60, () => w.story.complete), 'level', p.pl!.char.level, 'time', (w.time / 60).toFixed(1));
const goFight = (x: number, y: number, secs: number, until: () => boolean) => { b.mode = 'goto'; b.manualGoal = { x, y, zone: w.zone.id, r: 2 }; return run(secs, until); };
// 1. bounty
const bo = w.story.bounty(); const be = w.ents.find((e) => e.data?.bounty);
console.log('bounty posted:', bo?.name, bo?.where, 'entity', !!be);
if (be) { w.dayT = 0.1 * 600; w.tide = 0.12; console.log('bounty killed:', goFight(be.x, be.y, 240, () => !!w.flags['bounty' + w.day]) || `no (boss hp ${be.hp}/${be.maxHp}, player at ${p.x.toFixed(0)},${p.y.toFixed(0)} hp ${Math.ceil(p.hp)})`); }
// 2. the Deeps
const ex = w.zone.exits.find((x) => x.to === 'deeps')!; p.x = ex.x; p.y = ex.y + 0.5; p.hp = p.maxHp;
run(3, () => w.zone.id === 'deeps', () => { inp.mx = inp.my = 0; inp.held = BTN.USE; inp.pressed = (w.tick % 20) === 0 ? BTN.USE : 0; });
console.log('entered deeps:', w.zone.id, w.zone.name);
for (let f = 0; f < 3 && w.zone.id === 'deeps'; f++) {
  const st = w.ents.find((e) => e.k === K.Obj && e.data?.use === 'descend')!; b.mode = 'goto'; b.manualGoal = { x: st.x, y: st.y, zone: 'deeps', r: 1.2, use: true };
  const floor = w.flags.deepsFloor; const ok = run(240, () => w.flags.deepsFloor !== floor || p.pl!.ps === PS.Washed, () => { const o = w.story.objective()[0]; const en = w.ents.some((e) => e.k === K.Enemy && e.alive); b.manualGoal = en && o ? { x: o.x, y: o.y, zone: 'deeps', r: 1.5 } : { x: st.x, y: st.y, zone: 'deeps', r: 1.2, use: true }; b.think(inp); });
  console.log(` fathom ${floor} → ${ok ? 'descended to ' + w.flags.deepsFloor : 'stuck'} (${w.zone.name}) hp ${Math.ceil(p.hp)}/${p.maxHp} enemies left ${w.ents.filter((e) => e.k === K.Enemy && e.alive).length}`);
  run(1, () => false);
}
// surface
if (w.zone.id === 'deeps') { const su = w.ents.find((e) => e.k === K.Obj && e.data?.use === 'surface')!; b.manualGoal = { x: su.x, y: su.y, zone: 'deeps', r: 1.2, use: true }; console.log('surfaced:', run(60, () => w.zone.id === 'overworld'), 'best', w.flags.deepsBest); }
// 3. storm surge
p.x = 60; p.y = 128.5; p.hp = p.maxHp; console.log('stormbell:', A.stormBell(w, p, 1)); b.mode = 'story';
console.log('surge finished:', run(300, () => !w.flags.surge), 'best', w.flags.surgeBest);
// 4. duel
p.hp = p.maxHp; A.startDuel(w, 0); b.mode = 'fight'; b.manualGoal = { x: 25, y: 141, zone: 'overworld', r: 30 }; console.log('duel:', run(120, () => (p.pl!.char.duel ?? 0) > 0), 'duel wins', p.pl!.char.duel);
console.log('banners:', banners.slice(-14).join(' | '));
