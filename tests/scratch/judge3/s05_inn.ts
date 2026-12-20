// Session 5: pack + lantern screens, Sabine's shop and card table, noticeboard.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '05');
console.log('title', (await j.ui()).focused);
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o)); await b.shot('continue');
// pack and lantern
await b.act({ press: ['Journal'] }, 300);
await b.ui(['tabR', 'tabR', 'tabR', 'tabR']); await b.adv(200); await b.ui(['confirm']); await b.adv(300); await b.dump('pack');
for (const a of ['down', 'down', 'right', 'tabR', 'tabR']) { await b.ui([a]); await b.adv(150); const u = await j.ui(); console.log(`  pack after ${a}: focused=${JSON.stringify(u.focused)} | ${u.text.slice(0, 700)}`); }
await b.shot('pack2');
o = await b.closeMenus();
await b.act({ press: ['Journal'] }, 300);
await b.ui(['tabR', 'tabR', 'tabR', 'tabR', 'tabR']); await b.adv(200); await b.ui(['confirm']); await b.adv(300); await b.dump('lantern', 2500);
for (const a of ['down', 'down', 'right', 'down']) { await b.ui([a]); await b.adv(150); const u = await j.ui(); console.log(`  lantern after ${a}: focused=${JSON.stringify(u.focused)}`); }
await b.shot('lantern2');
o = await b.closeMenus();
// to the inn
let r = await b.goTo(141.5, 135.5, { tol: 2.5 }); console.log('at inn?', r.reached, brief(r.o).slice(0, 500));
let sab = await b.findNpc('sabine');
if (sab) {
  b.pick(/Supper, or supplies/);
  o = await b.use(sab.id, 'sabine'); o = await b.talk(); await b.adv(300);
  let u = await b.dump('shop', 1800);
  if (u.screen === 'shop') {
    await b.ui(['confirm']); await b.adv(200); await b.dump('shop_buy1');
    await b.ui(['down', 'confirm']); await b.adv(200); await b.dump('shop_buy2');
    await b.ui(['alt']); await b.adv(200); await b.dump('shop_alt');
    await b.ui(['tabR']); await b.adv(200); await b.dump('shop_tabR');
    await b.ui(['cancel']); await b.adv(300);
  }
  o = await b.obs(); console.log('after shop', brief(o).slice(0, 300), JSON.stringify(o.dialog ?? null).slice(0, 300));
  b.pick(/Deal me in/);
  o = await b.talk(); await b.adv(400);
  u = await b.dump('cards0', 3000);
  console.log('cards observe', JSON.stringify((await b.obs()).screen).slice(0, 1500));
  for (const a of ['confirm', 'confirm', 'right', 'confirm', 'down', 'confirm', 'confirm']) { await b.ui([a]); await b.adv(600); const u2 = await j.ui(); console.log(`  cards after ${a}: screen=${u2.screen} focused=${JSON.stringify(u2.focused)} | ${u2.text.slice(0, 1200)}`); }
  await b.shot('cards1');
  console.log('cards observe', JSON.stringify((await b.obs())).slice(0, 2500));
}
await j.close();
