export default async ({ page, log, sleep }) => {
  await sleep(2500);
  const f = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 > 2000) res(n / 2); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
  log('title fps', f);
  await page.evaluate(() => window.badPenny.click('New game')); await sleep(1200); await page.evaluate(() => window.badPenny.press('ok')); await sleep(1500);
  const t0 = Date.now(); for (let i = 0; i < 20; i++) await page.evaluate(() => window.badPenny.act({ ms: 500, move: [1, 0] }));
  log('10 sim-seconds took', Date.now() - t0, 'ms');
};
