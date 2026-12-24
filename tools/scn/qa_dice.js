// QA: full Scram matches by script. MODE=win|lose|misc. BP_SAVE = hub save (stage ≥ 1).
import { mk } from './qa_lib.js';
export default async ({ page, shot, log, sleep }) => {
  const { bp, ui, foc, off, loadSave } = mk(page, sleep);
  const mode = process.env.MODE || 'win', tag = (process.env.TAG || 'dice') + '_' + mode;
  await sleep(1500); await loadSave(process.env.BP_SAVE);
  await bp('click', 'Continue'); await sleep(2500);
  const scrap = async () => (await bp('state')).scrap;
  const open = async () => { await bp('click', 'MESS'); await sleep(600); await page.evaluate(() => document.querySelector('[data-fid="opp-laz"]').click()); await sleep(1000); };
  const st = () => page.evaluate(() => { const q = (s) => document.querySelector(s); const p = q('.sc-push'), b = q('.sc-bank'); return { res: q('.sc-result') ? q('.sc-restitle').innerText + ' | ' + q('.sc-resscore').innerText.replace(/\s+/g, '') + ' | ' + q('.sc-reslines').innerText.replace(/\s+/g, ' ') : null, push: p && !p.disabled ? p.innerText.replace(/\s+/g, ' ') : null, bank: b && !b.disabled, pot: +(q('.sc-pot b')?.innerText || 0), heat: +(q('.sc-match')?.dataset.heat || 0), you: +(q('.sc-gauge.you .sc-gnum')?.innerText || 0), opp: +(q('.sc-gauge.opp .sc-gnum')?.innerText || 0), round: q('.sc-name span')?.innerText }; });
  const play = async (policy, maxMs = 120000) => {
    const t0 = Date.now(); let last = '';
    while (Date.now() - t0 < maxMs) {
      const s = await st();
      if (s.res) return s;
      if (s.push) { const a = policy(s); if (a === 'bank' && s.bank) await bp('click', 'BANK'); else await page.evaluate(() => document.querySelector('.sc-push').click()); await sleep(120); }
      else { await bp('press', 'ok'); await sleep(90); }
      if (s.round !== last) { last = s.round; log('  ', s.round, 'you', s.you, 'opp', s.opp); }
    }
    return { res: null, timeout: true, ...(await st()) };
  };
  if (mode === 'misc') {
    await open(); await shot(tag + '_pre'); log('pre', JSON.stringify(await ui()), await off('pre'));
    await bp('click', 'Rod locker'); await sleep(700); await shot(tag + '_bag'); log('bag', JSON.stringify(await ui()).slice(0, 600), await off('bag'));
    const own = await page.evaluate(() => [...document.querySelectorAll('.sc-card:not(.unknown)')].map((c) => c.dataset.id));
    log('owned cards', own.join(','));
    for (const id of own.filter((x) => x !== 'd_std')) { await page.evaluate((id) => document.querySelector(`.sc-card[data-id="${id}"]`).click(), id); await sleep(250); }
    log('slots after adding:', await page.evaluate(() => document.querySelector('.sc-slots').innerText.replace(/\s+/g, ' ')), '| focus', await foc());
    await page.evaluate(() => document.querySelector('.sc-card.unknown')?.click()); await sleep(200);
    await bp('press', 'back'); await sleep(600); log('bag back ->', JSON.stringify(await ui()).slice(0, 200));
    const s0 = await scrap();
    await bp('click', '60'); await sleep(200); await bp('click', 'Start'); await sleep(1500); log('after start (ante 60): scrap', s0, '->', await scrap(), JSON.stringify(await ui()));
    await page.evaluate(() => { const p = document.querySelector('.sc-push'); p.click(); p.click(); p.click(); }); await sleep(2500); log('triple-roll ok:', JSON.stringify(await st()));
    await bp('press', 'back'); await sleep(500); log('forfeit confirm', JSON.stringify(await ui())); await shot(tag + '_forfeit');
    await bp('press', 'back'); await sleep(500); log('kept playing; focus', await foc(), JSON.stringify(await st()));
    await bp('press', 'back'); await sleep(400); await bp('click', 'Forfeit'); await sleep(800); log('forfeited:', JSON.stringify(await ui()).slice(0, 260), 'scrap', await scrap());
    log('record:', await page.evaluate(() => document.querySelector('.sc-rec')?.innerText));
    await bp('press', 'back'); await sleep(900); log('left table; hub', JSON.stringify((await bp('state')).hub), '| focus', await foc());
    log('opp card:', await page.evaluate(() => document.querySelector('[data-fid="opp-laz"]').innerText.replace(/\s+/g, ' ')));
    await sleep(3000); return;
  }
  const s0 = await scrap(); await open();
  await bp('click', '20'); await bp('click', 'Start'); await sleep(1200);
  const r = await play(mode === 'win' ? (s) => (s.pot >= 24 || (s.heat >= 2 && s.pot >= 8) ? 'bank' : 'push') : () => 'push');
  await sleep(900); await shot(tag + '_result'); log('RESULT', JSON.stringify(r), '| scrap', s0, '->', await scrap(), '| ui', JSON.stringify(await ui()), await off('result'));
  // rematch → immediately leave by forfeit; then table; then leave
  await bp('click', 'Rematch'); await sleep(1500); log('rematch started', JSON.stringify(await st()), 'scrap', await scrap());
  await bp('press', 'back'); await sleep(400); await bp('click', 'Forfeit'); await sleep(800);
  log('pre again', JSON.stringify(await ui()).slice(0, 200), '| record', await page.evaluate(() => document.querySelector('.sc-rec')?.innerText.replace(/\s+/g, ' ')));
  await bp('click', 'Leave'); await sleep(900); log('hub', JSON.stringify((await bp('state')).hub), 'focus', await foc(), 'scrap', await scrap());
  await sleep(3000);
};
