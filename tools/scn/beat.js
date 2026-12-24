import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  let n = 0;
  for (let i = 0; i < 400 && n < 3; i++) {
    const r = await runBot(page, { maxSim: 1.5 }); if (r.scene !== 'play') break;
    const o = await bp('state');
    if (o.mission.cutscene) { for (let k = 0; k < 5; k++) await bp('act', { ms: 900 }); await sleep(500); await shot(`beat_${process.env.TAG}_${n++}`); log('beat at', o.mission.time, (await bp('state')).comms.slice(-1)); let g = 0; while ((await bp('state')).mission?.cutscene && g++ < 60) { if ((await bp('state')).mission.choiceOpen) await bp('click', 0); await bp('act', { ms: 1000 }); } }
  }
};
