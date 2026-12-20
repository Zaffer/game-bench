// Session 3: agent mode. Continue, journal/map/pause screens, kindle the first waylamp, then follow the road.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '03');
const T0 = Date.now();
console.log('title', JSON.stringify(await j.ui()).slice(0, 300));
await b.ui(['confirm']);
let o = await b.adv(500);
console.log('START', brief(o));
// journal tabs
await b.act({ press: ['Journal'] }, 300);
for (let i = 0; i < 7; i++) { const u = await j.ui(); console.log(`JOURNAL tab${i}`, JSON.stringify(u).slice(0, 1200)); await b.shot('journal' + i); await b.ui(['tabR']); await b.adv(200); }
await b.ui(['cancel']); await b.adv(200);
// pause menu
await b.act({ press: ['Pause'] }, 300); console.log('PAUSE', JSON.stringify(await j.ui()).slice(0, 900)); await b.shot('pause'); await b.ui(['cancel']); await b.adv(200);
o = await b.obs(); console.log('after menus', brief(o));
// waylamp
o = await b.approach(e => e.def === 'waylamp', /./, 40);
console.log('at lamp', brief(o));
await b.shot('lamp_before');
o = await b.interact(2500); await b.adv(600); await b.shot('lamp_after');
o = await b.talk(); console.log('after kindle', brief(o), '| ui:', (await j.ui()).text.slice(0, 600));
o = await b.adv(1500);
if ((o.interact ?? []).length) { console.log('lamp prompts', JSON.stringify(o.interact)); o = await b.interact(0); await b.adv(500); console.log('LAMP MENU', JSON.stringify(await j.ui()).slice(0, 1500)); await b.shot('lamp_menu');
  o = await b.talk(4); console.log('lamp ->', brief(o).slice(0, 500), JSON.stringify(await j.ui()).slice(0, 800));
  for (let i = 0; i < 4 && (await b.obs()).phase !== 'playing'; i++) { await b.ui(['cancel']); await b.adv(300); } }
// follow the road: explore heading west (world -x), logging what we meet
const wall = Date.now();
const p0 = (await b.obs()).players[0];
console.log('step-lock speed test…'); const tA = Date.now(); const oa = await b.adv(2000); console.log('2000ms game time took wall ms', Date.now() - tA);
let tx = p0.x, ty = p0.y; let lastShot = Date.now();
for (let leg = 0; leg < 30 && Date.now() - T0 < 200000; leg++) {
  o = await b.obs(); if (o.phase !== 'playing') { o = await b.talk(); if (o.phase !== 'playing') { console.log('phase', o.phase, JSON.stringify(await j.ui()).slice(0, 600)); await b.shot('phase' + leg); break; } }
  const p = o.players[0];
  // objective-driven: head screen-north (world -x,-y) along the road first; print surroundings
  const pr = (o.interact ?? []);
  console.log(`LEG ${leg}`, brief(o).slice(0, 700));
  if (leg % 3 === 0) await b.shot('road' + leg);
  const r = await b.goTo(p.x - 7, p.y - 7, { maxSteps: 25 });
  if (!r.reached) { console.log('  not reached; trying west'); const r2 = await b.goTo(p.x - 9, p.y + 1, { maxSteps: 20 }); if (!r2.reached) { await b.goTo(p.x - 1, p.y - 9, { maxSteps: 20 }); } }
}
o = await b.obs(); console.log('END', brief(o)); await b.shot('end');
console.log('dmgTaken', b.dmgTaken, 'deaths', b.deaths, 'wall s', (Date.now() - T0) / 1000);
await j.close();
