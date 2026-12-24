export default async ({ page, shot, log, sleep }) => {
  await sleep(6000);
  log('title', JSON.stringify(await page.evaluate(() => window.__bpProbe())));
  await page.evaluate(() => window.badPenny.click('New game')); await sleep(1500); await page.evaluate(() => window.badPenny.press('ok')); await sleep(4000);
  for (let i = 0; i < 40; i++) await page.evaluate(() => window.badPenny.act({ ms: 500, moveTo: { x: 70, y: 20 }, aim: [1, 0.2], fire: true }));
  log('m1', JSON.stringify(await page.evaluate(() => window.__bpProbe())), JSON.stringify((await page.evaluate(() => window.badPenny.state())).enemyCount));
};
