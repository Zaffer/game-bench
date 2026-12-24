export default async ({ page, shot, log, sleep }) => {
  await sleep(2500);
  await shot('s_title');
  log(JSON.stringify(await page.evaluate(() => window.badPenny.state())));
  await page.evaluate(() => window.badPenny.click('New game'));
  await sleep(1200); await page.evaluate(() => window.badPenny.press('ok'));
  await sleep(1800);
  log(JSON.stringify(await page.evaluate(() => window.badPenny.state())).slice(0, 1500));
  await shot('s_m1a');
  for (let i = 0; i < 12; i++) await page.evaluate(() => window.badPenny.act({ ms: 1000 }));
  const o = await page.evaluate(() => window.badPenny.act({ move: [1, 0.3], aim: [1, 0], fire: true, ms: 1500 }));
  log(JSON.stringify(o.mission), JSON.stringify(o.player), o.comms);
  await sleep(300); await shot('s_m1b');
};
