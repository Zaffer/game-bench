// Session 8: find the Glimmerhart and fight it.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '08');
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o).slice(0, 300));
await b.act({ press: ['Journal'] }, 300);
for (let i = 0; i < 8 && !/WHAT I KNOW|LEAD/.test((await j.ui()).text.slice(60, 600)); i++) { await b.ui(['tabL']); await b.adv(150); }
let u = await j.ui(); console.log('LEAD TEXT', u.text.slice(u.text.indexOf('LEAD ·'), u.text.indexOf('Z Prev page', 300)));
await b.ui(['tabR']); await b.adv(200); await b.shot('map'); await b.ui(['confirm']); await b.adv(200); await b.shot('map_zoom');
await b.ui(['tabR']); await b.adv(200); await b.dump('bestiary', 1500);
await b.closeMenus();
const seeBoss = (o: any) => (o.entities ?? []).some((e: any) => String(e.def).startsWith('boss_'));
let r: any; let boss: any = null;
const pts: [number, number][] = [[186, 50], [194, 46], [200, 40], [200, 50], [192, 56], [200, 58], [206, 48], [184, 36], [176, 44], [170, 48]];
for (const [x, y] of pts) {
  o = await b.obs(); if (seeBoss(o)) break;
  r = await b.goTo(x, y, { tol: 2, maxSteps: 90, stopWhen: seeBoss }); await b.talk(); await b.closeMenus(); console.log('  search', x, y, r.reached, brief(await b.obs()).slice(0, 260));
  if (b.deaths > 1) break;
}
o = await b.obs(); boss = (o.entities ?? []).find((e: any) => String(e.def).startsWith('boss_'));
console.log('BOSS', JSON.stringify(boss), brief(o).slice(0, 400)); await b.shot('hart_seen');
if (boss) {
  const p = o.players[0]; console.log('boss world pos', (p.x + boss.dx).toFixed(1), (p.y + boss.dy).toFixed(1));
  r = await b.goTo(p.x + boss.dx * 0.7, p.y + boss.dy * 0.7, { tol: 1.5, maxSteps: 100, fight: false }); await b.shot('hart_close'); console.log('close', brief(r.o).slice(0, 400), '\n ui:', (await j.ui()).text.slice(0, 500));
  for (let round = 0; round < 8; round++) {
    o = await b.obs(); if (o.phase !== 'playing') { o = await b.talk(); o = await b.closeMenus(); }
    boss = (o.entities ?? []).find((e: any) => String(e.def).startsWith('boss_')); if (!boss) { console.log('boss gone', brief(o).slice(0, 300)); break; }
    if (!boss.hostile) { o = await b.act({ toward: { dx: boss.dx, dy: boss.dy }, noInterrupt: true }, Math.max(60, (boss.dist - 1.4) * 150)); o = await b.act({ aimAt: { dx: boss.dx, dy: boss.dy }, press: ['Attack'], noInterrupt: true }, 250); await b.talk(); continue; }
    o = await b.fight(30, 900); console.log(`round ${round}:`, brief(o).slice(0, 300));
    if (o.phase !== 'playing') { await b.dump('boss_phase' + round, 1200); o = await b.talk(); if ((await b.obs()).phase === 'downed') await b.downed(); o = await b.closeMenus(); }
    if (b.deaths >= 3) break;
  }
  console.log('BOSS TRACE', b.bossTrace.join(' | ').slice(0, 6000));
}
o = await b.obs(); console.log('END', brief(o)); await b.shot('end'); await b.dump('end_ui', 800); b.report();
await j.close();
