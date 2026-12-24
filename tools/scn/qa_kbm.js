// QA: real keyboard + mouse on title / settings / hub / code entry (run with --url "index.html" to test without agent mode too). BP_SAVE = stage ≥ 1.
export default async ({ page, shot, log, sleep }) => {
  const foc = () => page.evaluate(() => { const a = document.activeElement; return a ? (a.innerText || a.getAttribute('aria-label') || a.tagName + (a.value != null ? '=' + a.value : '')).replace(/\s+/g, ' ').slice(0, 44) : null; });
  const K = async (k, ms = 140) => { await page.keyboard.press(k); await sleep(ms); };
  const tag = process.env.TAG || 'kbm';
  await sleep(2000); await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  log('title focus', await foc()); await K('ArrowDown'); log('down', await foc());
  await K('Enter', 500); log('new game confirm ->', await foc(), '| text:', await page.evaluate(() => document.querySelector('.dialog p')?.innerText)); await shot(tag + '_newconfirm');
  await K('Escape', 400); log('esc -> focus', await foc(), '| save kept:', await page.evaluate(() => !!localStorage.getItem('bad-penny:save')));
  // mouse hover focus
  const box = await page.evaluate(() => { const b = [...document.querySelectorAll('.title-btns .btn')].find((x) => /fullscreen/i.test(x.innerText)); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.move(box[0] - 30, box[1]); await page.mouse.move(box[0], box[1]); await sleep(200); log('hover focus', await foc());
  await page.mouse.click(box[0], box[1]); await sleep(900); log('fullscreen clicked; toast:', await page.evaluate(() => document.getElementById('toasts').innerText), '| fs:', await page.evaluate(() => !!document.fullscreenElement));
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await sleep(500);
  await K('ArrowUp'); log('up ->', await foc()); await K('Enter', 600);
  // settings with keys
  const lab = () => page.evaluate(() => { const a = document.activeElement; const row = a.closest('.set-row'); return (row ? row.querySelector('label').innerText + '=' : '') + (a.tagName === 'INPUT' ? a.value : a.innerText); });
  log('settings first', await lab()); await K('Enter'); log('cycle', await lab()); for (let i = 0; i < 4; i++) await K('Enter', 250); log('cycled back', await lab());
  for (let i = 0; i < 12 && !/^camera zoom/i.test(await lab()); i++) await K('ArrowDown', 90);
  const z = await lab(); await K('ArrowRight'); await K('ArrowRight'); const z2 = await lab(); await K('ArrowLeft'); await K('ArrowLeft'); log('slider', z, '->', z2, '->', await lab());
  for (let i = 0; i < 20; i++) await K('ArrowDown', 70); log('bottom', await lab()); await shot(tag + '_settings_bottom');
  await K('ArrowUp', 100); log('up from Back', await lab()); await K('Enter', 400); log('erase confirm', await foc()); await K('Escape', 400); log('cancel ->', await lab());
  await K('Escape', 500); log('settings closed ->', await foc());
  await K('ArrowUp'); await K('ArrowUp'); await K('ArrowUp'); log('continue?', await foc()); await K('Enter', 2800);
  log('hub', await foc()); await K('ArrowLeft'); log('left', await foc()); await K('Enter', 900); log('room', await foc()); await K('Escape', 600); log('esc ->', await foc());
  // sim pod code entry by keyboard
  await page.evaluate(() => document.querySelector('[data-fid="room-sim"]').click()); await sleep(800);
  await page.evaluate(() => document.querySelector('[data-fid="join"]').focus()); await K('Enter', 700); log('code focus', await foc());
  await page.keyboard.type('wa5d', { delay: 60 }); await sleep(200); log('typed ->', await page.evaluate(() => document.querySelector('.code-in').value), '| go disabled:', await page.evaluate(() => document.querySelector('.code-go').disabled)); await shot(tag + '_code');
  await K('Backspace'); await K('Backspace'); log('after 2 backspace:', await page.evaluate(() => document.querySelector('.code-in').value + ' | modal still open: ' + !!document.querySelector('.code')));
  await K('Escape', 400); log('one Esc closes the code modal:', await page.evaluate(() => !document.querySelector('.code')), 'focus', await foc());
  await K('Escape', 600); await page.evaluate(() => document.querySelector('[data-fid="room-hangar"]').click()); await sleep(800); await K('Enter', 1200);
  await K('KeyE', 600); log('E tab ->', await page.evaluate(() => document.querySelector('.hg-tab.on')?.innerText), await foc()); await K('KeyQ', 600); log('Q tab ->', await page.evaluate(() => document.querySelector('.hg-tab.on')?.innerText), await foc());
  await K('Enter', 500); log('picker', await foc()); await K('ArrowDown'); await K('ArrowUp'); await K('Enter', 500); log('equip ->', await foc());
  for (let i = 0; i < 9; i++) await K('ArrowDown', 80); log('last slot', await foc()); await K('Enter', 500); log('util picker', await page.evaluate(() => [...document.querySelectorAll('.hg-opt')].map((b) => b.innerText.replace(/\s+/g, ' ')).join(' | ')));
  await K('Enter', 500); log('after pick', await foc()); await K('Escape', 700); log('left hangar', await foc());
  await sleep(3000);
};
