import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500); if ((await bp('state')).dialogue) { await bp('press', 'back'); await sleep(500); }
  await bp('click', 'SIM POD'); await sleep(700); log(JSON.stringify((await bp('ui')).map((u) => u.text)).slice(0, 400));
  log(JSON.stringify(await bp('click', 'Enter the sim'))); await sleep(3500);
  for (let k = 0; k < 12; k++) {
    await runBot(page, { maxSim: 20 }); const o = await bp('state');
    log(k, o.scene, o.mission ? `t=${o.mission.time} obj="${o.mission.objective}" hull=${o.player.hull}/${o.player.hullMax} down=${o.player.down} boss=${JSON.stringify((o.enemies || []).filter((e) => e.boss).map((e) => [e.hp, e.hpMax]))}` : JSON.stringify((o.ui || []).map((u) => u.text)));
    if (k === 1) { await sleep(200); await shot('duel_a'); }
    if (o.scene !== 'play') { await sleep(1500); await shot('duel_end'); log(JSON.stringify((await bp('ui')).map((u) => u.text))); break; }
  }
};
