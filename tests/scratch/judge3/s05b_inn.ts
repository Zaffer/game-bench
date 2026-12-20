// Session 5b: Sabine's shop and card table, noticeboard, the elders' directions.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '05b');
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o).slice(0, 300));
for (const who of ['odile', 'brannoch', 'marta']) {
  const e = await b.seek(who); if (!e) continue;
  const p = (await b.obs()).players[0]; console.log(`${who} is at ${(p.x + e.dx).toFixed(1)},${(p.y + e.dy).toFixed(1)}`);
  const seen = new Set<string>();
  b.chooser = (d: any) => { const labels = d.choices.map((c: any) => typeof c === 'string' ? c : (c.text ?? c.label)); for (let i = 0; i < labels.length - 1; i++) { if (!seen.has(labels[i]) && !/supper|supplies|deal me|bench|trade|buy|sell|wares|forge|shop/i.test(labels[i])) { seen.add(labels[i]); return i; } } return labels.length - 1; };
  o = await b.use(e.id, who); await b.adv(200); if (who === 'odile') await b.shot('odile');
  o = await b.talk(120); await b.dump('after_' + who, 600); o = await b.closeMenus();
  console.log('  objective:', o.objective);
}
// noticeboard
const nb = await b.seek('noticeboard');
if (nb) { o = await b.use(nb.id, 'noticeboard'); await b.adv(300); await b.dump('noticeboard', 2000); o = await b.talk(10); await b.dump('noticeboard2', 2000); o = await b.closeMenus(); }
// Sabine
const sab = await b.seek('sabine');
if (sab) {
  const p = (await b.obs()).players[0]; console.log(`sabine is at ${(p.x + sab.dx).toFixed(1)},${(p.y + sab.dy).toFixed(1)}`);
  b.pick(/Supper, or supplies/);
  o = await b.use(sab.id, 'sabine'); o = await b.talk(); await b.adv(300);
  let u = await b.dump('shop', 1800);
  if (u.screen === 'shop') {
    await b.ui(['confirm']); await b.adv(200); await b.dump('shop_buy1', 500);
    await b.ui(['alt']); await b.adv(200); await b.dump('shop_alt', 900);
    await b.ui(['cancel']); await b.adv(300);
  }
  o = await b.obs(); console.log('after shop', brief(o).slice(0, 300), JSON.stringify(o.dialog ?? null).slice(0, 300), (await j.ui()).screen);
  b.pick(/Deal me in/);
  o = await b.talk(); await b.adv(400);
  u = await b.dump('cards0', 3000);
  console.log('cards observe', JSON.stringify((await b.obs()).screen).slice(0, 1500));
  for (const a of ['confirm', 'confirm', 'right', 'confirm', 'down', 'confirm', 'confirm']) { await b.ui([a]); await b.adv(600); const u2 = await j.ui(); console.log(`  cards after ${a}: screen=${u2.screen} focused=${JSON.stringify(u2.focused)} | ${u2.text.slice(0, 1200)}`); }
  await b.shot('cards1');
  console.log('cards observe', JSON.stringify((await b.obs())).slice(0, 2000));
}
await j.close();
