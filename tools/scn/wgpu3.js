// WebGPU validation probe: stay on the WebGPU backend (fallback disabled via the retry guard) and surface validation errors.
export default async ({ page, shot, log, sleep }) => {
  await sleep(3000);
  await page.evaluate((s) => { localStorage.setItem('bad-penny:glretry', '1'); if (s) localStorage.setItem('bad-penny:save', s); else localStorage.removeItem('bad-penny:save'); }, process.env.BP_SAVE || ''); await page.reload(); await sleep(6000);
  log('foot:', await page.evaluate(() => document.querySelector('.title-foot')?.innerText));
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  if (process.env.BP_SAVE) { await bp('click', 'Continue'); await sleep(2500); await bp('click', 'BRIDGE'); await sleep(600); await bp('click', process.env.BP_CLICK || 'LAUNCH'); await sleep(3000); }
  else { await bp('click', 'New game'); await sleep(1500); await bp('press', 'ok'); await sleep(4000); }
  for (let i = 0; i < 40; i++) { const o = await bp('act', { ms: 500, move: [1, 0.3], aim: [1, 0.2], fire: true, vent: i % 9 === 8 }); if (i % 10 === 0) log(i, o.scene, o.enemyCount, o.mission && o.mission.objective); }
  await sleep(500);
  log('done', JSON.stringify(await page.evaluate(() => ({ foot: document.querySelector('.title-foot')?.innerText, hud: !!document.querySelector('#hud') }))));
};
