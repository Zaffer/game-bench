export default async ({ page, shot, log, sleep }) => {
  await sleep(2500); await shot('t_title');
  await page.touchscreen.tap(200, 150); await sleep(300);
  await page.evaluate(() => window.badPenny.click('New game')); await sleep(1200); await page.evaluate(() => window.badPenny.press('ok')); await sleep(1800);
  // real-time touch isn't driven in agent mode; just check layout by faking a touch start on both halves
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 250, id: 1 }, { x: 650, y: 260, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 185, y: 230, id: 1 }, { x: 690, y: 240, id: 2 }] });
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.badPenny.act({ ms: 400 }));
  await sleep(400); await shot('t_play');
  log(await page.evaluate(() => document.documentElement.dataset.device + ' ' + document.getElementById('touch').className));
};
