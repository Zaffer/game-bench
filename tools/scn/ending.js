import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  let bossSeen = false, n = 0;
  for (let i = 0; i < 400; i++) {
    const o = await bp('state'); if (o.scene !== 'play') { log('scene', o.scene); break; }
    if ((o.enemies || []).some((e) => e.kind === 'echo')) bossSeen = true;
    if (o.mission.cutscene) { await bp('act', { ms: 700 }); if (bossSeen && !(o.enemies || []).some((e) => e.kind === 'echo') && n < 16 && i % 5 === 0) { await sleep(120); await shot('end_' + String(n++).padStart(2, '0')); } continue; }
    await runBot(page, { maxSim: 6 });
  }
  await sleep(1500); await shot('end_debrief'); log(JSON.stringify((await bp('ui')).map((u) => u.text)));
};
