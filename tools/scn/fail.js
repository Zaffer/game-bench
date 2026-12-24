import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); log(JSON.stringify(await bp('click', 'LAUNCH'))); await sleep(3000);
  for (let k = 0; k < 14; k++) {
    const r = await runBot(page, { maxSim: 40 });
    const o = await bp('state');
    log(k, o.scene, o.mission ? `cp=${o.mission.checkpoint} resc=${o.mission.rescuesLeft} t=${o.mission.time} obj=${o.mission.objective} downed=${o.mission.timesDowned}` : JSON.stringify(o.ui));
    if (o.scene === 'fail') { await sleep(2500); await shot('fail_' + k); log(JSON.stringify(await bp('ui'))); log(JSON.stringify(await bp('click', 'Retry'))); await sleep(3500); const o2 = await bp('state'); log('after retry', o2.scene, JSON.stringify(o2.mission), JSON.stringify(o2.player && { x: o2.player.x, y: o2.player.y })); }
    if (o.scene === 'debrief') break;
  }
};
