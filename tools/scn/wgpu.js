export default async ({ page, shot, log, sleep }) => {
  await sleep(6000); await shot('w_title');
  log(await page.evaluate(() => document.querySelector('.title-foot')?.innerText));
  await page.evaluate(() => window.badPenny.click('New game')); await sleep(1500); await page.evaluate(() => window.badPenny.press('ok')); await sleep(4000);
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.badPenny.act({ ms: 500, move: [1, 0.3], aim: [1, 0.2], fire: true }));
  await sleep(1500); await shot('w_m1');
  log(JSON.stringify((await page.evaluate(() => window.badPenny.state())).player));
};
