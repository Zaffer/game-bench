import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  await runBot(page, { maxSim: 28 }); await sleep(250); await shot('sw_1');
  for (let i = 0; i < 6; i++) { await runBot(page, { maxSim: 2.5 }); await sleep(200); await shot('sw_' + (i + 2)); }
  const o = await bp('state'); log(o.mission.objective, o.enemyCount, JSON.stringify(o.perf));
};
