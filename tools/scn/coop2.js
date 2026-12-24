export default async ({ page, shot, log, sleep }) => {
  await page.addInitScript(() => {
    const mk = (i) => ({ index: i, connected: true, mapping: 'standard', id: 'Fake Pad ' + i, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: null });
    window.__pads = [mk(0), mk(1)]; navigator.getGamepads = () => window.__pads;
    window.__press = (p, b, on) => { window.__pads[p].buttons[b] = { pressed: on, value: on ? 1 : 0 }; }; window.__axes = (p, a) => { window.__pads[p].axes = a; };
  });
  await page.reload(); await sleep(2500);
  await page.evaluate(() => window.badPenny.click('New game')); await sleep(1200); await page.evaluate(() => window.badPenny.press('ok')); await sleep(1800);
  await page.evaluate(() => { window.__press(0, 3, true); window.__press(1, 3, true); }); await sleep(200); await page.evaluate(() => { window.__press(0, 3, false); window.__press(1, 3, false); });
  await page.evaluate(() => window.badPenny.act({ ms: 300 }));
  await page.evaluate(() => { window.__axes(1, [0.8, -0.5, 0, -1]); window.__press(1, 7, true); });
  let o; for (let i = 0; i < 8; i++) o = await page.evaluate(() => window.badPenny.act({ ms: 250, move: [1, 0] }));
  log(JSON.stringify(o.partner), JSON.stringify(o.player).slice(0, 80)); await sleep(200); await shot('coop2');
};
