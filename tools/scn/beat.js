import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await bp('click', 'New game'); await sleep(1200); await bp('press', 'ok'); await sleep(1500);
  for (let i = 0; i < 40; i++) { const r = await runBot(page, { maxSim: 3 }); if (r.last.mission && r.last.mission.cutscene) break; if (r.scene !== 'play') break; }
  for (let i = 0; i < 6; i++) await bp('act', { ms: 700 });
  await sleep(400); await shot('beat_m1a'); log(JSON.stringify((await bp('state')).mission));
  for (let i = 0; i < 30; i++) { const o = await bp('act', { ms: 1000 }); if (o.scene !== 'play') break; if (i === 24) { await sleep(300); await shot('beat_m1b'); } }
  await sleep(300); await shot('beat_m1c');
};
