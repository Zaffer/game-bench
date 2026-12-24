// Couch co-op smoke test: a fake second controller joins, moves and fires. (No agent mode: real-time loop.)
export default async ({ page, shot, log, sleep }) => {
  await page.addInitScript(() => {
    const mk = (i) => ({ index: i, connected: true, mapping: 'standard', id: 'Fake Pad ' + i, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: null });
    window.__pads = [mk(0), mk(1)];
    navigator.getGamepads = () => window.__pads;
    window.__press = (p, b, on) => { window.__pads[p].buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
    window.__axes = (p, a) => { window.__pads[p].axes = a; };
  });
  await page.reload(); await sleep(2500);
  // P1 on pad 0: navigate title with the pad
  await page.evaluate(() => window.__press(0, 0, true)); await sleep(120); await page.evaluate(() => window.__press(0, 0, false)); await sleep(1500);
  await page.evaluate(() => window.__press(0, 0, true)); await sleep(120); await page.evaluate(() => window.__press(0, 0, false)); await sleep(3500);
  await shot('c_start');
  log('scene', await page.evaluate(() => document.body.className + ' | ' + document.querySelector('.hud-hint')?.innerText + ' | ' + document.querySelector('.hud-p2')?.innerText));
  // P2 joins
  await page.evaluate(() => window.__press(1, 0, true)); await sleep(150); await page.evaluate(() => window.__press(1, 0, false)); await sleep(600);
  await page.evaluate(() => { window.__axes(0, [1, 0.2, 1, 0]); window.__axes(1, [0.8, -0.5, 0, -1]); window.__press(1, 7, true); window.__press(0, 7, true); });
  await sleep(2500); await shot('c_two');
  await page.evaluate(() => { window.__press(0, 9, true); }); await sleep(150); await page.evaluate(() => window.__press(0, 9, false)); await sleep(700);
  await shot('c_pause');
  log('comms', await page.evaluate(() => document.querySelector('.hud-text')?.innerText));
};
