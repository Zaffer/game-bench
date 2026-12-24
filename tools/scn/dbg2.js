import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  let seen = 0;
  for (let k = 0; k < 200; k++) {
    await runBot(page, { maxSim: 4 }); const s = await bp('state'); if (s.scene !== 'play') { log(s.scene); break; }
    if (/pods off the hulls/.test(s.mission.objective)) { seen++; if (seen > 14 && seen < 19) log(JSON.stringify({ t: s.mission.time, teth: s.player.tether, kicks: s.player.kicks, p: [s.player.x, s.player.y], ot: s.objectiveTarget && [s.objectiveTarget.kind, s.objectiveTarget.x, s.objectiveTarget.y, s.objectiveTarget.dist], en: s.enemyCount, props: (s.props || []).filter((q) => q.kind === 'cell' || q.kind === 'wreck').slice(0, 4).map((q) => [q.kind, q.x, q.y, q.dist, q.r, q.tethered]) })); if (seen === 10) await shot('dbg_pod'); if (seen > 20) break; }
  }
};
