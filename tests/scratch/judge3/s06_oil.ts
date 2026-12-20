// Session 6: the Oil lead. East gate, past Fallow Rise, into the Thornwood.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '06');
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o).slice(0, 300));
// pin the Oil lead
await b.act({ press: ['Journal'] }, 300); let u = await j.ui(); console.log('journal opened on', u.focused, '|', u.text.slice(0, 200));
for (let i = 0; i < 8 && !/LEAD/.test((await j.ui()).text.slice(60, 400)); i++) { await b.ui(['tabL']); await b.adv(150); }
for (let i = 0; i < 6 && !/^The Oil/.test((await j.ui()).focused ?? ''); i++) { await b.ui(['down']); await b.adv(100); }
await b.ui(['confirm']); await b.adv(200); await b.dump('lead_oil', 1500);
await b.ui(['tabR']); await b.adv(200); await b.dump('map_pinned', 400);
await b.ui(['confirm']); await b.adv(200); await b.shot('map_zoom');
await b.closeMenus();
// Fallow Rise lamp: rest + kindle screen
let r = await b.goTo(143.9, 113.5, { tol: 1.5 }); console.log('fallow lamp', r.reached);
o = await b.obs(); const lamp = (o.entities ?? []).find((e: any) => e.def === 'waylamp');
if (lamp) { b.used.add(lamp.id); o = await b.use(lamp.id, 'waylamp'); await b.adv(400); await b.ui(['down', 'confirm']); await b.adv(400); await b.dump('kindle', 2500);
  for (const a of ['down', 'down', 'down']) { await b.ui([a]); await b.adv(100); const u2 = await j.ui(); console.log('  kindle focus', JSON.stringify(u2.focused)); }
  await b.ui(['cancel']); await b.adv(200); await b.ui(['down', 'down']); await b.adv(100); console.log('focus', (await j.ui()).focused); await b.ui(['confirm']); await b.adv(300); await b.dump('step_between', 1200); await b.ui(['cancel']); await b.adv(200);
  await b.closeMenus(); }
// east: screen-east is world (+1,-1)
o = await b.explore(1, -1, 26, { stopAt: (o) => false });
console.log('END', brief(o)); await b.shot('end'); b.report();
await j.close();
