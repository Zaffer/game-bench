import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await bp('click', 'New game'); await sleep(1200); await bp('press', 'ok'); await sleep(1500);
  for (let i = 0; i < 20 && (await bp('state')).scene !== 'play'; i++) { await bp('press', 'ok'); await sleep(500); }
  for (let i = 0; i < 12; i++) { const r = await runBot(page, { maxSim: 30 }); log(i, r.scene, r.sim, r.log.slice(-1), JSON.stringify(r.last.mission || {}).slice(0, 160)); if (r.scene !== 'play') break; }
  await sleep(2000); await shot('first_debrief'); log(JSON.stringify((await bp('state')).ui));
  await bp('click', 'Return'); await sleep(3200); await shot('first_hub'); let o = await bp('state'); log(o.scene, o.dialogue, JSON.stringify(o.ui));
  for (let i = 0; i < 6 && (await bp('state')).dialogue; i++) { await bp('press', 'ok'); await sleep(250); await bp('press', 'ok'); await sleep(500); }
  await sleep(1600); await shot('first_hub2'); o = await bp('state'); log(JSON.stringify(o.hub), JSON.stringify((o.ui || []).map((u) => u.text)).slice(0, 500));
};
