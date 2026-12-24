import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); log(JSON.stringify(await bp('click', 'LAUNCH'))); await sleep(3000);
  let shots = 0;
  for (let k = 0; k < 120; k++) {
    await runBot(page, { maxSim: 4 });
    const o = await bp('state'); if (o.scene !== 'play') { log(o.scene); break; }
    if (!/pod/i.test(o.mission.objective)) continue;
    const p = o.player, cells = (o.props || []).filter((q) => q.kind === 'cell');
    log(`t=${o.mission.time} obj=${o.mission.objective.slice(-6)} hull=${Math.round(p.hull)} heat=${Math.round(p.heat)} kicks=${p.kicks} teth=${JSON.stringify(p.tether)} en=${o.enemyCount} cells=${JSON.stringify(cells.map((c) => [Math.round(c.dist), c.tethered, c.hp && Math.round(c.hp)]))} hint=${(o.mission.hint || '').slice(0, 40)}`);
    if (shots < 3 && o.mission.time > 230 && k % 6 === 0) await shot('pods_' + shots++);
  }
};
