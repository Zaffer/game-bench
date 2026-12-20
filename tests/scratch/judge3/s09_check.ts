// Session 9: is the hart in its glade? Then fast travel to the village and try fishing.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '09');
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o).slice(0, 300));
let r = await b.goTo(188.5, 46.5, { tol: 1.5, maxSteps: 200 }); o = await b.obs();
console.log('glade centre', r.reached, JSON.stringify({ ents: o.entities, more: o.moreEntities, prompts: o.interact }).slice(0, 1500)); await b.shot('glade_centre_night');
const lore = (o.entities ?? []).find((e: any) => e.def === 'lore'); if (lore) { await b.use(lore.id, 'glade lore'); await b.adv(300); await b.talk(); await b.closeMenus(); }
// shutter lantern and wait
await b.act({ press: ['Lantern'] }, 400); await b.shot('glade_shuttered'); o = await b.adv(6000); console.log('after waiting shuttered', brief(o).slice(0, 400)); await b.act({ press: ['Lantern'] }, 300);
// rest at Hart Trail lamp, wait until dawn, come back
r = await b.goTo(180.5, 59.6, { tol: 1.5, maxSteps: 300 }); o = await b.obs(); const tl = (o.entities ?? []).find((e: any) => e.def === 'waylamp');
if (tl) { o = await b.use(tl.id, 'lamp'); await b.adv(400); await b.dump('lampmenu', 500);
  await b.ui(['down', 'confirm']); await b.adv(300); let u = await j.ui(); if (u.screen === 'kindle') { await b.ui(['down', 'down', 'confirm']); await b.adv(400); console.log('kindled:', (await j.ui()).text.slice(0, 200)); await b.ui(['cancel']); await b.adv(300); }
  u = await j.ui(); console.log('menu now', u.screen, u.focused);
  for (let i = 0; i < 6 && !/Wait until dawn/.test((await j.ui()).focused ?? ''); i++) { await b.ui(['down']); await b.adv(100); }
  await b.ui(['confirm']); await b.adv(2500); await b.dump('after_wait_dawn', 500); o = await b.closeMenus(); console.log('dawn?', brief(o).slice(0, 200)); }
r = await b.goTo(188.5, 46.5, { tol: 1.5, maxSteps: 200 }); o = await b.obs();
console.log('glade centre (dawn)', r.reached, JSON.stringify({ ents: o.entities, more: o.moreEntities }).slice(0, 1200)); await b.shot('glade_centre_dawn');
const boss = (o.entities ?? []).find((e: any) => String(e.def).startsWith('boss_'));
if (!boss) {
  // fast travel to the village
  r = await b.goTo(180.5, 59.6, { tol: 1.5, maxSteps: 300 }); o = await b.obs(); const l2 = (o.entities ?? []).find((e: any) => e.def === 'waylamp');
  if (l2) { o = await b.use(l2.id, 'lamp'); await b.adv(400);
    for (let i = 0; i < 6 && !/Step between/.test((await j.ui()).focused ?? ''); i++) { await b.ui(['down']); await b.adv(100); }
    await b.ui(['confirm']); await b.adv(400); await b.dump('travel', 800);
    await b.ui(['confirm']); await b.adv(2500); o = await b.closeMenus(); console.log('travelled to', brief(o).slice(0, 300)); await b.shot('travel_arrive'); }
  // fishing at the Mill Pond
  r = await b.goTo(144.5, 137.5, { tol: 2.5, maxSteps: 500 }); o = await b.obs(); console.log('pond', r.reached, brief(o).slice(0, 500));
  const fs = (o.entities ?? []).find((e: any) => e.def === 'fishing_spot');
  if (fs) { o = await b.use(fs.id, 'fishing spot'); await b.adv(300); await b.dump('fish0', 800); console.log('fish obs', JSON.stringify(await b.obs()).slice(0, 1500));
    // hold to wind up, release to cast
    o = await b.act({ hold: ['Interact'], noInterrupt: true }, 900); await b.dump('fish_cast', 600);
    for (let i = 0; i < 40; i++) { o = await b.adv(300); const u = await j.ui(); const t = u.text.replace(/WICK.*?R /, ''); if (i % 4 === 0 || /bite|!|pull|reel/i.test(t)) console.log(`  fish t${i}:`, o.phase, JSON.stringify(o.screen ?? null), t.slice(0, 200), JSON.stringify(o.interact ?? [])); if (/bite/i.test(JSON.stringify(o.interact ?? '') + t)) { await b.act({ press: ['Interact'], noInterrupt: true }, 150); await b.dump('fish_bite', 500); for (let k = 0; k < 30; k++) { o = await b.act({ hold: k % 2 ? ['Interact'] : [], noInterrupt: true }, 200); } await b.dump('fish_reel', 500); break; } }
    console.log('fish end', brief(await b.obs()).slice(0, 300)); await b.closeMenus(); }
}
b.report(); await j.close();
