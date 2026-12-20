// Session 11: push west through the Saltmarsh toward the Drowned Chapel.
import { open, brief } from './lib';
import { Bot } from './bot';
const j = await open({ query: 'agent=1' });
const b = new Bot(j, '11');
await b.ui(['confirm']); let o = await b.adv(500);
const seeBoss = (o: any) => (o.entities ?? []).some((e: any) => String(e.def).startsWith('boss_'));
let shots = 0; const banners = new Set<string>();
const stop = (o: any) => { return seeBoss(o); };
for (let chunk = 0; chunk < 5; chunk++) {
  o = await b.explore(-1, 1, 5, { stopAt: stop, talk: true }); await b.shot('marsh' + chunk); console.log('CHUNK', chunk, brief(o).slice(0, 500));
  if (seeBoss(o) || b.deaths >= 2) break;
}
if (seeBoss(o)) { await b.shot('boss_seen'); for (let round = 0; round < 5; round++) { o = await b.fight(30, 900); console.log(`round ${round}:`, brief(o).slice(0, 300)); if (o.phase !== 'playing') { await b.dump('boss_phase' + round, 1000); o = await b.talk(); if ((await b.obs()).phase === 'downed') await b.downed(); o = await b.closeMenus(); } if (!seeBoss(await b.obs()) || b.deaths >= 3) break; } console.log('BOSS TRACE', b.bossTrace.join(' | ').slice(0, 5000)); }
await b.shot('end'); b.report(); await j.close();
