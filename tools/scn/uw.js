import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(3000);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(3000);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  let n = 0;
  for (let i = 0; i < 60 && n < 4; i++) {
    const o = await bp('state'); if (o.scene !== 'play') break;
    if (o.mission.choiceOpen) { await bp('click', 0); continue; }
    if (o.mission.cutscene) { await bp('act', { ms: 1000 }); continue; }
    await runBot(page, { maxSim: 14 }); const s2 = await bp('state'); if (s2.scene !== 'play') break;
    if ((s2.enemies || []).some((e) => e.boss)) { await sleep(250); await shot('uw_' + n++); log(s2.mission.time, s2.mission.objective, JSON.stringify(s2.perf)); }
  }
  const ft = await page.evaluate(() => new Promise((res) => { const ts = []; let last = performance.now(); const f = (t) => { ts.push(t - last); last = t; if (ts.length < 60) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); res({ med: ts[30], p95: ts[56] }); } }; requestAnimationFrame(f); }));
  log('frame ms', JSON.stringify(ft));
};
