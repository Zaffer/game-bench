// QA: hangar by touch taps (frame switch, pickers, util swap, empty, tuning) + sim-pod code entry by touch + dialogue tap/skip. Run with --touch. BP_SAVE = stage 6 full kit.
import { mk } from './qa_lib.js';
export default async ({ page, shot, log, sleep }) => {
  const { bp, ui, foc, off, small, loadSave } = mk(page, sleep);
  const tag = process.env.TAG || 'hgt';
  const tap = async (sel, n = 0) => { const p = await page.evaluate(([sel, n]) => { const e = document.querySelectorAll(sel)[n]; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, Math.round(r.width), Math.round(r.height)]; }, [sel, n]); if (!p) { log('  (no element', sel, n, ')'); return false; } await page.touchscreen.tap(p[0], p[1]); await sleep(350); return p; };
  const txt = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' | '), sel);
  const load = () => page.evaluate(() => JSON.stringify(JSON.parse(JSON.parse(localStorage.getItem('bad-penny:save')).d).loadout));
  await sleep(1500); await loadSave(process.env.BP_SAVE); await page.touchscreen.tap(5, 5); await sleep(200);
  await shot(tag + '_title'); log(await off('title'), await small('title', 40));
  await tap('.title-btns .btn', 0); await sleep(2500); log('device', await page.evaluate(() => document.documentElement.dataset.device), '| hub', JSON.stringify((await bp('state')).hub));
  await tap('[data-fid="room-hangar"]'); await sleep(600); await tap('[data-fid="fit"]'); await sleep(900); await shot(tag + '_fit'); log(await small('fit', 36));
  log('frames:', await txt('.hg-frame')); await tap('.hg-frame', 0); await sleep(500); log('frame -> runt; slots:', (await txt('.hg-slot .hg-slot-lab')), '| budget', await txt('.hg-budget')); await shot(tag + '_runt');
  await tap('.hg-frame', 2); await sleep(500); log('frame -> dreadful; slots:', await txt('.hg-slot .hg-slot-lab'));
  // tune by tapping + / −
  const t0 = await txt('.hg-slot[data-slot="primary"] .lv'); await tap('.hg-slot[data-slot="primary"] [data-tune="1"]'); const t1 = await txt('.hg-slot[data-slot="primary"] .lv'); await tap('.hg-slot[data-slot="primary"] [data-tune="-1"]'); log('tune tap', t0, '->', t1, '->', await txt('.hg-slot[data-slot="primary"] .lv'), '| picker open?', await page.evaluate(() => !!document.querySelector('.hg-picker')));
  // util swap: put util1's module into util2
  log('loadout', await load());
  await tap('.hg-slot[data-slot="util2"] .hg-slot-main'); await sleep(400); await shot(tag + '_picker'); log('util2 picker:', await txt('.hg-opt'), await off('picker'), await small('picker', 36));
  const iSwap = await page.evaluate(() => [...document.querySelectorAll('.hg-opt')].findIndex((b) => /SWAP/.test(b.innerText)));
  if (iSwap >= 0) { await tap('.hg-opt', iSwap); log('first tap = preview; picker still open:', await page.evaluate(() => !!document.querySelector('.hg-picker')), '| cmp', await txt('.hg-cmp')); await tap('.hg-opt', iSwap); await sleep(300); }
  log('after swap', await load());
  // empty the shield
  await tap('.hg-slot[data-slot="shield"] .hg-slot-main'); await sleep(300); const n = await page.evaluate(() => document.querySelectorAll('.hg-opt').length); await tap('.hg-opt', n - 1); await tap('.hg-opt', n - 1); await sleep(300); log('shield emptied:', await load(), '| row', await txt('.hg-slot[data-slot="shield"]'));
  // mandatory slot has no empty option; cancel button
  await tap('.hg-slot[data-slot="reactor"] .hg-slot-main'); await sleep(300); log('reactor opts:', await txt('.hg-opt')); await tap('.hg-pick-x'); await sleep(300); log('cancelled:', await page.evaluate(() => !document.querySelector('.hg-picker')));
  await tap('.hg-tab', 1); await sleep(600); await shot(tag + '_fab'); log('fab tab:', (await txt('.hg-bp-none, .hg-bp-row')).slice(0, 200), await off('fab'));
  await tap('.hg-leave'); await sleep(700); await tap('.hub-back'); await sleep(500);
  // code entry by touch
  await tap('[data-fid="room-sim"]'); await sleep(600); await tap('[data-fid="join"]'); await sleep(700); await shot(tag + '_code'); log('code: input focused (would pop the OSK)?', await page.evaluate(() => document.activeElement.tagName), await off('code'), await small('code', 36));
  for (const ch of ['Q', 'Z', 'A', 'M']) await page.evaluate((ch) => { const b = [...document.querySelectorAll('.code-k')].find((x) => x.innerText === ch); const r = b.getBoundingClientRect(); window.__pt = [r.left + r.width / 2, r.top + r.height / 2]; }, ch).then(async () => { const p = await page.evaluate(() => window.__pt); await page.touchscreen.tap(p[0], p[1]); await sleep(200); });
  log('code typed:', await page.evaluate(() => document.querySelector('.code-in').value), 'go enabled:', await page.evaluate(() => !document.querySelector('.code-go').disabled)); await tap('.code-del'); log('after ⌫:', await page.evaluate(() => document.querySelector('.code-in').value));
  await page.touchscreen.tap(8, 200); await sleep(400); log('tap outside closes:', await page.evaluate(() => !document.querySelector('.code')));
  await tap('.hub-back'); await sleep(500);
  // dialogue by touch: tap to advance, SKIP chip to skip
  await tap('[data-fid="room-bridge"]'); await sleep(700); await shot(tag + '_bridge'); await tap('.btn.talk', 0); await sleep(900); await shot(tag + '_dlg'); log('dlg hint:', await txt('.dlg-hint'), await off('dlg'));
  await page.touchscreen.tap(400, 150); await sleep(200); await page.touchscreen.tap(400, 150); await sleep(400); log('count after 2 taps:', await txt('.dlg-count'));
  await tap('.dlg-skip'); await sleep(600); log('after SKIP: dialogue', await page.evaluate(() => { const d = document.querySelector('.dlg:not(.out)'); return d ? (d.classList.contains('choosing') ? 'choices: ' + d.querySelectorAll('.dlg-choice').length : 'still open') : 'closed'; }));
  if (await page.evaluate(() => !!document.querySelector('.dlg-choice'))) { await shot(tag + '_choices'); log(await off('choices'), await small('choices', 38)); await tap('.dlg-choice', 0); await sleep(700); for (let i = 0; i < 30 && await page.evaluate(() => !!document.querySelector('.dlg:not(.out)')); i++) { await page.touchscreen.tap(400, 150); await sleep(120); } }
  await sleep(400); log('talk done; focus', await foc(), '| seen marks', (await txt('.talk-mark')).slice(0, 30));
  await sleep(3000);
};
