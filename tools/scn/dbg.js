import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  for (let k = 0; k < 40; k++) {
    await runBot(page, { maxSim: +(process.env.STEP || 12) }); const o = await bp('state'); if (o.scene !== 'play') { log(o.scene); break; }
    if (new RegExp(process.env.RX || "YANK it free").test(o.mission.objective)) { for (let j = 0; j < 4; j++) { await runBot(page, { maxSim: 4 }); const s = await bp('state'); log(JSON.stringify({ t: s.mission.time, hint: s.mission.hint, teth: s.player.tether, kicks: s.player.kicks, p: [s.player.x, s.player.y], ot: s.objectiveTarget, props: (s.props || []).filter((q) => q.kind !== 'wreck').map((q) => [q.kind, q.x, q.y, q.dist, q.tethered]) })); } await shot('dbg_box'); break; }
  }
};
