import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  for (let k = 0; k < 6; k++) { await runBot(page, { maxSim: 14 }); const o = await bp('state'); if (o.scene !== 'play') break; await sleep(1200); log(`t=${o.mission.time} enemies=${o.enemyCount} ents=${o.perf.entities} bullets=${o.perf.bullets} step=${o.perf.simStepMs}ms frameCPU(idle render)=${JSON.stringify(await page.evaluate(() => window.__bpFrame))}`); }
};
