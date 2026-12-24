import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500); if ((await bp('state')).dialogue) { await bp('press', 'back'); await sleep(500); }
  await bp('click', 'BRIDGE'); await sleep(700);
  const T = +(process.env.THREAT || 3); for (let i = 1; i < T; i++) { await bp('click', '+'); await sleep(120); }
  log(JSON.stringify(await bp('click', 'TAKE CONTRACT'))); await sleep(3500);
  for (let k = 0; k < 9; k++) {
    await runBot(page, { maxSim: 30 }); const o = await bp('state');
    log(k, o.scene, o.mission ? `t=${o.mission.time} obj="${o.mission.objective}" en=${o.enemyCount} hull=${o.player.hull}/${o.player.hullMax} heat=${o.player.heat} down=${o.mission.timesDowned} cp=${o.mission.checkpoint} resc=${o.mission.rescuesLeft} perf=${o.perf.simStepMs}` : JSON.stringify((o.ui || []).map((u) => u.text)));
    if (k === 1) { await sleep(200); await shot('con_' + (process.env.TAG || 'a')); }
    if (o.scene === 'fail') { await sleep(2500); await bp('click', 'Retry'); await sleep(3500); }
    if (o.scene === 'debrief') { await sleep(1500); await shot('con_deb_' + (process.env.TAG || 'a')); break; }
  }
};
