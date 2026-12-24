// QA: launch (double-click), in-mission HUD layout, pause menu flows with real keys, resume, abandon. BP_SAVE = stage ≥ 1 save. BOT=1 also flies M1 to the debrief.
import { mk } from './qa_lib.js';
import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const { bp, ui, foc, off, small, loadSave } = mk(page, sleep);
  const tag = process.env.TAG || 'mis'; const touch = !!process.env.TOUCH;
  await sleep(1500); await loadSave(process.env.BP_SAVE);
  if (touch) await page.touchscreen.tap(5, 5);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(700);
  log('dbl launch replay:', await page.evaluate(() => { const b = document.querySelector('[data-fid="replay1"]'); b.click(); b.click(); return 'ok'; })); await sleep(4000);
  let o = await bp('state'); log('scene', o.scene, o.mission && o.mission.id, '| scopes/ui:', JSON.stringify(o.ui || []));
  const hudRects = () => page.evaluate(() => { const out = {}; for (const s of ['.hud-obj', '.hud-scrap', '.hud-comms', '.hud-hint', '.hud-boss', '.tbtns', '.tpause', '.hud-p2']) { const e = document.querySelector(s); if (!e) continue; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (r.width < 1 || cs.opacity === '0' || cs.display === 'none') continue; out[s] = [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; } const k = Object.keys(out), ov = []; for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = out[k[i]], b = out[k[j]]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) ov.push(k[i] + '×' + k[j]); } return JSON.stringify(out) + (ov.length ? ' OVERLAP ' + ov.join(',') : '') + ' fs:' + ['.hud-obj-t', '.hud-text', '.hud-hint'].map((s) => getComputedStyle(document.querySelector(s)).fontSize).join('/'); });
  let cdp = null; if (touch) { cdp = await page.context().newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 250, id: 1 }, { x: 650, y: 260, id: 2 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 185, y: 230, id: 1 }, { x: 690, y: 240, id: 2 }] }); }
  for (let i = 0; i < 5; i++) { await bp('act', { ms: 400 }); const r = await hudRects(); if (i % 2 === 0) log('hud', r); }
  await shot(tag + '_hud1'); log(await off('hud1'), touch ? await small('hud', 40) : '');
  for (let i = 0; i < 10; i++) await bp('act', { ms: 500, move: [1, 0] }); await shot(tag + '_hud2'); log('hud', await hudRects(), '| hint:', (await bp('state')).mission.hint);
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // pause with real key
  if (!touch) await page.keyboard.press('Escape'); else await page.touchscreen.tap(await page.evaluate(() => { const r = document.querySelector('.tpause').getBoundingClientRect(); return r.left + r.width / 2; }), await page.evaluate(() => { const r = document.querySelector('.tpause').getBoundingClientRect(); return r.top + r.height / 2; }));
  await sleep(700); await shot(tag + '_pause'); o = await bp('state'); log('paused scene', o.scene, JSON.stringify(await ui()), await off('pause'), touch ? await small('pause', 40) : '');
  await page.keyboard.press('ArrowDown'); await sleep(120); await page.keyboard.press('Enter'); await sleep(600); log('settings open:', (await ui()).length, 'focus', await foc()); await shot(tag + '_pause_settings');
  await page.keyboard.press('Escape'); await sleep(500); log('settings closed -> focus', await foc());
  await page.keyboard.press('ArrowDown'); await sleep(120); await page.keyboard.press('Enter'); await sleep(500); log('restart confirm', JSON.stringify(await ui())); await shot(tag + '_confirm');
  await page.keyboard.press('Escape'); await sleep(500); log('cancel -> focus', await foc());
  await page.keyboard.press('ArrowDown'); await sleep(120); await page.keyboard.press('Enter'); await sleep(500); log('abandon confirm', JSON.stringify(await ui())); await page.keyboard.press('Enter'); await sleep(500); log('stay -> focus', await foc(), '| scene', (await bp('state')).scene);
  await page.keyboard.press('Escape'); await sleep(600); o = await bp('state'); log('resumed scene', o.scene, 'menus', await page.evaluate(() => document.querySelectorAll('#ui .menu').length), '| body class', await page.evaluate(() => document.body.className), '| cursor', await page.evaluate(() => getComputedStyle(document.body).cursor));
  const x0 = o.player.x; o = await bp('act', { ms: 800, move: [1, 0] }); log('ship responds after resume: dx =', (o.player.x - x0).toFixed(1));
  // pause/resume rapidly (Esc twice quickly)
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await sleep(700); log('double Esc -> scene', (await bp('state')).scene, 'menus', await page.evaluate(() => document.querySelectorAll('#ui .menu').length));
  if ((await bp('state')).scene === 'paused') { await page.keyboard.press('Escape'); await sleep(500); }
  if (process.env.BOT) {
    const r = await runBot(page, { maxSim: 140 }); log('bot ->', r.scene); await sleep(1800); await shot(tag + '_debrief'); log('debrief ui', JSON.stringify(await ui()), await off('debrief'), touch ? await small('debrief', 40) : '');
    log('debrief text:', await page.evaluate(() => document.querySelector('.debrief')?.innerText.replace(/\s+/g, ' ')));
    await page.evaluate(() => { const b = document.querySelector('.debrief .btn'); if (b) { b.click(); b.click(); } }); await sleep(3000); log('after debrief:', (await bp('state')).scene, JSON.stringify((await bp('state')).hub));
  } else {
    await bp('press', 'start'); await sleep(600); log('paused via start:', (await bp('state')).scene);
    await bp('click', 'Abandon'); await sleep(400); await bp('click', 'Leave'); await sleep(3000); o = await bp('state'); log('abandoned ->', o.scene, JSON.stringify(o.hub), '| focus', await foc(), '| body class', await page.evaluate(() => document.body.className), 'cursor', await page.evaluate(() => getComputedStyle(document.body).cursor));
  }
  await sleep(3000);
};
