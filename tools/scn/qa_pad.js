// QA: drive every menu with a fake controller (d-pad 12-15, A=0, B=1, LB=4, RB=5, Start=9). BP_SAVE = hub save.
import { mk } from './qa_lib.js';
export default async ({ page, shot, log, sleep }) => {
  const { bp, ui, foc, off, loadSave } = mk(page, sleep);
  await page.addInitScript(() => {
    const mkp = (i) => ({ index: i, connected: true, mapping: 'standard', id: 'Fake Pad ' + i, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: null });
    window.__pads = [mkp(0)]; navigator.getGamepads = () => window.__pads;
    window.__press = (p, b, on) => { window.__pads[p].buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
  });
  const B = { up: 12, down: 13, left: 14, right: 15, a: 0, b: 1, lb: 4, rb: 5, start: 9 };
  const tap = async (k, after = 140) => { await page.evaluate((b) => window.__press(0, b, true), B[k]); await sleep(70); await page.evaluate((b) => window.__press(0, b, false), B[k]); await sleep(after); };
  const tag = process.env.TAG || 'pad';
  await sleep(500); await loadSave(process.env.BP_SAVE);
  // 1. title
  const seen = []; for (let i = 0; i < 8; i++) { seen.push(await foc()); await tap('down'); }
  log('title down-walk:', seen.join(' > '));
  for (let i = 0; i < 8; i++) await tap('up'); log('title top:', await foc(), '| device', await page.evaluate(() => document.documentElement.dataset.device));
  // 2. settings
  await tap('down'); await tap('down'); log('on:', await foc()); await tap('a', 600);
  const inView = () => page.evaluate(() => { const a = document.activeElement; const s = a.closest('.scroll'); if (!s) return 'noscroll'; const r = a.getBoundingClientRect(), q = s.getBoundingClientRect(); return r.top >= q.top - 2 && r.bottom <= q.bottom + 2 ? 'ok' : `HIDDEN(${Math.round(r.top)}-${Math.round(r.bottom)} vs ${Math.round(q.top)}-${Math.round(q.bottom)})`; });
  const lab = () => page.evaluate(() => { const a = document.activeElement; const row = a.closest('.set-row'); return (row ? row.querySelector('label').innerText + '=' : '') + (a.tagName === 'INPUT' ? a.value : a.innerText); });
  const rows = []; let prev = null;
  for (let i = 0; i < 30; i++) { const l = await lab(); if (l === prev) break; prev = l; rows.push(l + ':' + await inView()); await tap('down', 110); }
  log('settings rows:', rows.join(' | '));
  await shot(tag + '_settings_bottom');
  for (let i = 0; i < 30; i++) await tap('up', 60);
  log('settings top:', await lab(), await inView());
  // slider: find Camera zoom
  for (let i = 0; i < 12; i++) { if (/^camera zoom/i.test(await lab())) break; await tap('down', 90); }
  const z0 = await lab(); await tap('right'); await tap('right'); const z1 = await lab(); await tap('left'); await tap('left'); log('slider', z0, '->', z1, '->', await lab());
  for (let i = 0; i < 12; i++) { if (/^aim assist/i.test(await lab())) break; await tap('down', 90); }
  const t0 = await lab(); await tap('a'); const t1 = await lab(); await tap('a'); log('toggle', t0, '->', t1, '->', await lab());
  await tap('b', 500); log('after settings B:', await foc());
  // 3. hub spatial nav
  for (let i = 0; i < 8; i++) await tap('up', 60);
  log('continue?', await foc()); await tap('a', 2600);
  log('hub focus:', await foc());
  const ids = await page.evaluate(() => [...document.querySelectorAll('.hub [data-fid]')].map((e) => e.dataset.fid));
  const graph = {};
  for (const id of ids) { graph[id] = {}; for (const d of ['up', 'down', 'left', 'right']) { await page.evaluate((id) => document.querySelector(`.hub [data-fid="${id}"]`).focus(), id); await sleep(40); await tap(d, 90); graph[id][d] = await page.evaluate(() => document.activeElement?.dataset?.fid || '?'); } }
  log('deck graph:', JSON.stringify(graph));
  const reach = (s) => { const q = [s], v = new Set(q); while (q.length) { const c = q.shift(); for (const d in graph[c] || {}) { const n = graph[c][d]; if (!v.has(n)) { v.add(n); q.push(n); } } } return v; };
  for (const id of ids) { const v = reach(id); const miss = ids.filter((x) => !v.has(x)); if (miss.length) log('UNREACHABLE from', id, ':', miss.join(',')); }
  // 4. hangar via pad
  await page.evaluate(() => document.querySelector('.hub [data-fid="room-hangar"]').focus()); await tap('a', 900); log('hangar room focus:', await foc()); await tap('a', 1200);
  log('fit focus:', await foc()); await tap('right'); log('tune +:', await foc()); await tap('left'); await tap('left'); log('tune -:', await foc()); await tap('right');
  await tap('a', 500); log('picker:', JSON.stringify(await ui())); await shot(tag + '_picker'); await tap('down'); log('picker focus', await foc()); await tap('b', 400); log('picker cancelled, focus:', await foc());
  const walk = []; for (let i = 0; i < 12; i++) { walk.push(await foc()); await tap('down', 100); } log('slot down-walk:', walk.join(' > '));
  await tap('rb', 600); log('RB tab:', await page.evaluate(() => document.querySelector('.hg-tab.on')?.innerText), '| focus', await foc()); await shot(tag + '_fab');
  await tap('lb', 600); log('LB tab:', await page.evaluate(() => document.querySelector('.hg-tab.on')?.innerText), '| focus', await foc());
  log('tab hint:', await page.evaluate(() => document.querySelector('.hg-tabhint')?.innerText), '| foot:', await page.evaluate(() => document.querySelector('.hg-hint')?.innerText));
  await tap('b', 700); log('left hangar, focus:', await foc()); await tap('b', 600); log('deck focus:', await foc(), '| foot keys:', await page.evaluate(() => document.querySelector('.hub-foot-keys')?.innerText));
  // 5. code entry with the pad
  await page.evaluate(() => document.querySelector('.hub [data-fid="room-sim"]').focus()); await tap('a', 900);
  await page.evaluate(() => document.querySelector('.hub [data-fid="join"]')?.focus()); await tap('a', 700);
  log('code focus:', await foc()); await tap('a'); await tap('right'); await tap('a'); await tap('down'); await tap('a'); await tap('down'); await tap('a', 300);
  log('code value:', await page.evaluate(() => document.querySelector('.code-in')?.value), '| focus', await foc()); await shot(tag + '_code');
  await tap('b', 500); log('code cancelled, focus:', await foc());
  await tap('b', 500); await tap('b', 500); log('system menu:', JSON.stringify(await ui())); await tap('b', 400); log('closed, focus:', await foc());
  await sleep(1500);
};
