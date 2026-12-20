// Session 7: limp back to Fallow Rise (or die trying), rest, kindle, then the Glimmerhart.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '07');
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o).slice(0, 300)); await b.shot('continue_night');
let r: any;
const seeBoss = (o: any) => (o.entities ?? []).some((e: any) => String(e.def).startsWith('boss_'));
for (const [x, y] of [[148, 72], [160, 58], [174, 55], [180.5, 59.5]] as const) { r = await b.goTo(x, y, { tol: 2, maxSteps: 700 }); console.log('wp', x, y, r.reached, brief(r.o).slice(0, 300)); if (r.o.phase !== 'playing') { await b.talk(); await b.closeMenus(); } }
o = await b.obs(); const tl = (o.entities ?? []).find((e: any) => e.def === 'waylamp');
if (tl) { o = await b.use(tl.id, 'thornwood lamp', 2600); await b.adv(800); await b.shot('thornwood_lamp'); o = await b.talk(); o = await b.obs(); console.log('lamp:', brief(o).slice(0, 300));
  if (o.phase === 'playing') { o = await b.use(tl.id, 'thornwood lamp'); await b.adv(400); await b.ui(['confirm']); await b.adv(1200); await b.dump('rest_thornwood', 500); o = await b.closeMenus(); } }
await b.shot('glade_approach');
// find the hart
let boss: any = null;
for (const [x, y] of [[177, 52], [181, 48], [185, 44], [189, 40], [193, 35]] as const) {
  o = await b.obs(); boss = (o.entities ?? []).find((e: any) => String(e.def).startsWith('boss_')); if (boss) break;
  r = await b.goTo(x, y, { tol: 2, maxSteps: 60, stopWhen: seeBoss }); await b.talk(); await b.closeMenus(); console.log('  search', x, y, r.reached, brief(r.o).slice(0, 200));
}
o = await b.obs(); boss = (o.entities ?? []).find((e: any) => String(e.def).startsWith('boss_'));
console.log('BOSS', JSON.stringify(boss), brief(o).slice(0, 400)); await b.shot('hart_seen');
if (boss) {
  // walk up and look at it before striking
  const p = o.players[0]; r = await b.goTo(p.x + boss.dx * 0.6, p.y + boss.dy * 0.6, { tol: 1.5, maxSteps: 100, fight: false }); await b.shot('hart_close'); console.log('close', brief(r.o).slice(0, 400), '\n ui:', (await j.ui()).text.slice(0, 500));
  // strike
  for (let round = 0; round < 6; round++) {
    o = await b.obs(); boss = (o.entities ?? []).find((e: any) => String(e.def).startsWith('boss_')); if (!boss) break;
    if (!boss.hostile) { o = await b.act({ toward: { dx: boss.dx, dy: boss.dy }, noInterrupt: true }, Math.max(60, (boss.dist - 1.4) * 150)); o = await b.act({ aimAt: { dx: boss.dx, dy: boss.dy }, press: ['Attack'], noInterrupt: true }, 250); await b.talk(); continue; }
    o = await b.fight(30, 900); console.log(`round ${round}:`, brief(o).slice(0, 300));
    if (o.phase !== 'playing') { o = await b.talk(); await b.dump('boss_phase' + round, 1200); if ((await b.obs()).phase === 'downed') await b.downed(); o = await b.closeMenus(); }
    if (b.deaths >= 3) break;
  }
  console.log('BOSS TRACE', b.bossTrace.join(' | ').slice(0, 5000));
}
o = await b.obs(); console.log('END', brief(o)); await b.shot('end'); await b.dump('end_ui', 800); b.report();
await j.close();
