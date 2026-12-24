import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await bp('click', 'New game'); await sleep(1200); await bp('press', 'ok'); await sleep(900); await shot('hero0'); await sleep(700); await shot('hero1');
  let n = 0;
  for (let i = 0; i < 300 && n < 4; i++) {
    const r = await runBot(page, { maxSim: 1.5 }); if (r.scene !== 'play') break;
    let o = await bp('state');
    while (o.scene === 'play' && o.mission.cutscene && n < 4) { for (let k = 0; k < 4; k++) await bp('act', { ms: 900 }); await sleep(400); await shot('m1beat_' + n++); o = await bp('state'); log(o.mission && o.mission.time, (o.comms || []).slice(-1)); }
  }
};
