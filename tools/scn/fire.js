export default async ({ page, shot, log, sleep }) => {
  await sleep(2500);
  await page.evaluate(() => window.badPenny.click('New game')); await sleep(1200); await page.evaluate(() => window.badPenny.press('ok')); await sleep(1800);
  for (let i = 0; i < 8; i++) await page.evaluate(() => window.badPenny.act({ ms: 250, move: [1, 0.2], aim: [1, 0.3], fire: true }));
  await sleep(200); await shot('fire1');
  const o = await page.evaluate(() => window.badPenny.state()); log(JSON.stringify(o.player));
};
