import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('press', 'back'); await sleep(500);
  await bp('click', 'BRIDGE'); await sleep(700); await bp('click', 'TAKE CONTRACT'); await sleep(3500);
  let worst = 0;
  for (let k = 0; k < 6; k++) {
    const r = await runBot(page, { maxSim: 14 });
    const o = await bp('state'); if (o.scene !== 'play') { log('ended', o.scene); break; }
    const ft = await page.evaluate(() => new Promise((res) => { const ts = []; let last = performance.now(); const f = (t) => { ts.push(t - last); last = t; if (ts.length < 40) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); res({ med: ts[20], p95: ts[37] }); } }; requestAnimationFrame(f); }));
    log(`t=${o.mission.time}s obj="${o.mission.objective}" enemies=${o.enemyCount} perf=${JSON.stringify(o.perf)} frame=${JSON.stringify(ft)} hull=${o.player.hull}/${o.player.hullMax} downed=${o.mission.timesDowned}`);
    await shot('perf_' + k);
  }
};
