// Session 10: read the Oil lead again, try fishing, then the Flame lead: south-west over the Old Toll Bridge.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '10');
console.log('title:', (await j.ui()).focused);
await b.ui(['confirm']); let o = await b.adv(500);
console.log('CONTINUE ->', brief(o).slice(0, 300));
await b.act({ press: ['Journal'] }, 300);
for (let i = 0; i < 8 && !/WHAT I KNOW/.test((await j.ui()).text); i++) { await b.ui(['tabL']); await b.adv(150); }
for (let i = 0; i < 6 && !/^The Oil/.test((await j.ui()).focused ?? ''); i++) { await b.ui(['down']); await b.adv(100); }
let u = await j.ui(); console.log('OIL LEAD:', u.text.slice(u.text.indexOf('WHAT I KNOW'), u.text.indexOf('Z Prev page', 300)));
for (let i = 0; i < 6 && !/^The Flame/.test((await j.ui()).focused ?? ''); i++) { await b.ui(['up']); await b.adv(100); }
await b.ui(['confirm']); await b.adv(150); console.log('pinned:', (await j.ui()).focused);
await b.closeMenus();
// fishing spot ~ (143.6,138.6)
let r = await b.goTo(144.6, 139.6, { tol: 1.2, maxSteps: 200 }); o = await b.obs(); console.log('pond', r.reached, JSON.stringify(o.interact ?? []), (o.entities ?? []).map((e: any) => e.def).join(','));
if ((o.interact ?? []).some((x: any) => /fish|cast/i.test(x.text))) {
  await b.shot('fish_prompt');
  o = await b.act({ hold: ['Interact'], noInterrupt: true }, 900); await b.dump('fish_cast', 500);
  let hooked = false;
  for (let i = 0; i < 60 && !hooked; i++) { o = await b.adv(250); const t = (await j.ui()).text.replace(/WICK.*? R /, ''); if (i % 6 === 0) console.log(`  fish t${i}:`, o.phase, JSON.stringify(o.screen ?? null), t.slice(0, 220), JSON.stringify(o.interact ?? [])); if (/bite|hook|now|!/i.test(JSON.stringify(o.interact ?? '') + t.replace(/Decide.*?journal\)/, ''))) { hooked = true; await b.act({ press: ['Interact'], noInterrupt: true }, 150); await b.dump('fish_bite', 500); for (let k = 0; k < 40; k++) { o = await b.act({ hold: k % 2 ? ['Interact'] : [], noInterrupt: true }, 180); if (k % 8 === 0) console.log('   reel', (await j.ui()).text.replace(/WICK.*? R /, '').slice(0, 200)); } await b.dump('fish_reel', 500); } }
  console.log('fish end', brief(await b.obs()).slice(0, 300)); await b.closeMenus();
}
// Flame lead: SW = world +y
const seeBoss = (o: any) => (o.entities ?? []).some((e: any) => String(e.def).startsWith('boss_'));
o = await b.explore(0, 1, 30, { stopAt: seeBoss, talk: true });
console.log('AFTER EXPLORE', brief(o).slice(0, 600)); await b.shot('flame_end');
if (seeBoss(o)) { await b.shot('boss_seen'); for (let round = 0; round < 5; round++) { o = await b.fight(30, 900); console.log(`round ${round}:`, brief(o).slice(0, 300)); if (o.phase !== 'playing') { await b.dump('boss_phase' + round, 1000); o = await b.talk(); if ((await b.obs()).phase === 'downed') await b.downed(); o = await b.closeMenus(); } if (!seeBoss(await b.obs()) || b.deaths >= 3) break; } console.log('BOSS TRACE', b.bossTrace.join(' | ').slice(0, 5000)); }
b.report(); await j.close();
