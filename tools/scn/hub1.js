import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await bp('click', 'New game'); await sleep(1200); await bp('press', 'ok'); await sleep(1500);
  let r = await runBot(page, { maxSim: 400 }); log(r.log.join('\n')); log('after bot:', r.scene, r.sim);
  await sleep(2500); await shot('h_debrief'); log(JSON.stringify(await bp('state')));
  await bp('click', 'Return'); await sleep(2500); await shot('h_hub');
  let o = await bp('state'); log(JSON.stringify(o));
  await bp('click', 'ARCHIVE'); await sleep(800); await shot('h_archive'); log(JSON.stringify(await bp('ui')));
  await bp('press', 'back'); await sleep(500);
  await bp('click', 'BRIDGE'); await sleep(800); await shot('h_bridge'); log(JSON.stringify(await bp('ui')));
  await bp('press', 'back'); await sleep(500);
  await bp('click', 'MESS'); await sleep(800); await shot('h_mess'); log(JSON.stringify(await bp('ui')));
  await bp('press', 'back'); await sleep(500);
  await bp('click', 'HANGAR'); await sleep(800); await shot('h_hangar'); log(JSON.stringify(await bp('ui')));
};
