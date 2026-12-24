export default async ({ page, shot, log, sleep }) => {
  await page.addInitScript(() => {
    const mk = (i) => ({ index: i, connected: true, mapping: 'standard', id: 'Fake Pad ' + i, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: null });
    window.__pads = [mk(0), mk(1)]; navigator.getGamepads = () => window.__pads;
    window.__press = (p, b, on) => { window.__pads[p].buttons[b] = { pressed: on, value: on ? 1 : 0 }; }; window.__axes = (p, a) => { window.__pads[p].axes = a; };
  });
  await page.reload(); await sleep(2500);
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await bp('click', 'New game'); await sleep(1200); await bp('press', 'ok'); await sleep(1800);
  for (let i = 0; i < 10 && (await bp('state')).scene !== 'play'; i++) { await bp('press', 'ok'); await sleep(400); }
  await page.evaluate(() => { window.__press(0, 3, true); window.__press(1, 3, true); }); await sleep(200); await page.evaluate(() => { window.__press(0, 3, false); window.__press(1, 3, false); });
  let o = await bp('act', { ms: 500 }); log('joined partner:', JSON.stringify(o.partner));
  // P2 tethers P1 (crossline) and flies
  await page.evaluate(() => { window.__axes(1, [0.6, 0.2, 1, 0]); window.__press(1, 6, true); });
  for (let i = 0; i < 6; i++) o = await bp('act', { ms: 300, move: [1, 0] });
  log('after:', JSON.stringify(o.partner)); await sleep(200); await shot('coop3');
  // P2's pad disappears
  await page.evaluate(() => { window.__pads = [window.__pads[0]]; });
  for (let i = 0; i < 4; i++) o = await bp('act', { ms: 300, move: [1, 0] });
  log('after disconnect partner:', JSON.stringify(o.partner), 'scene', o.scene);
};
