// QA: hub state machine, real-time jobs, robustness. PART=a|b|c ; saves are generated inside via tools/mksave-qa.js.
import { mk } from './qa_lib.js';
import { execFileSync } from 'node:child_process';
const gen = (stage, scrap, kit, js = '') => execFileSync('bun', ['tools/mksave-qa.js', String(stage), String(scrap), kit, js]).toString().trim();
export default async ({ page, shot, log, sleep }) => {
  const { bp, ui, foc, off, loadSave } = mk(page, sleep);
  const part = process.env.PART || 'a', tag = 'jobs_' + part;
  const next = async () => (await bp('state')).hub.next;
  const scrap = async () => (await bp('state')).scrap;
  const jobs = () => page.evaluate(() => { try { return JSON.parse(JSON.parse(localStorage.getItem('bad-penny:save')).d).jobs.map((j) => j.kind + ':' + j.what); } catch (e) { return 'ERR ' + e.message; } });
  const fid = (id) => page.evaluate((id) => { const e = document.querySelector(`[data-fid="${id}"]`); if (!e) return 'missing'; if (e.disabled) return 'disabled'; e.focus(); e.click(); return 'ok'; }, id);
  const dbl = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return 'missing'; e.click(); e.click(); return 'ok'; }, sel);
  const badges = () => page.evaluate(() => [...document.querySelectorAll('.room')].map((r) => r.dataset.room + ':' + r.querySelector('.room-badges').innerText.replace(/\s+/g, ' ')).join(' | '));
  const enter = async (s) => { await loadSave(s); await bp('click', 'Continue'); await sleep(2500); };
  await sleep(1500);
  if (part === 'a') {
    // garbage saves
    for (const g of ['garbage{{{', '{"d":"x","h":"y"}', 'null', '[]', '{"d":"{\\"v\\":1}","h":"zz"}']) { await page.evaluate((g) => localStorage.setItem('bad-penny:save', g), g); await page.reload(); await sleep(2200); log('garbage', JSON.stringify(g), '-> title', JSON.stringify(await ui())); }
    // stage 0 hub
    await enter(gen(0, 0, 'none'));
    log('S0 next:', await next(), '| badges', await badges());
    await bp('click', 'SIM POD'); await sleep(700); await shot(tag + '_s0_sim'); log('S0 sim', JSON.stringify(await ui()), await foc()); await bp('press', 'back'); await sleep(500);
    await bp('click', 'BRIDGE'); await sleep(700); await shot(tag + '_s0_bridge'); log('S0 bridge', JSON.stringify(await ui())); await bp('press', 'back'); await sleep(400);
    await bp('click', 'MESS'); await sleep(700); log('S0 mess', JSON.stringify(await ui()).slice(0, 500)); await shot(tag + '_s0_mess');
    log('broke drink:', await fid('drink-fury')); await bp('press', 'back'); await sleep(400);
    await bp('click', 'ARCHIVE'); await sleep(700); await shot(tag + '_s0_archive'); log('S0 archive', JSON.stringify(await ui()), await foc()); await bp('press', 'back'); await sleep(400);
    // stage 1: log ready -> decrypting -> decoded -> read -> launch
    await enter(gen(1, 200, 'none', "S.logs.log1='ready'"));
    log('S1 next:', await next(), '| badges', await badges());
    await bp('click', 'BRIDGE'); await sleep(700); await shot(tag + '_s1_locked'); log('S1 bridge', JSON.stringify(await ui()), '| focus', await foc());
    await bp('click', 'Go to Archive'); await sleep(700); log('S1 archive', JSON.stringify(await ui()), '| focus', await foc());
    log('dbl decrypt', await dbl('[data-fid="dec-log1"]')); await sleep(600); log('jobs', JSON.stringify(await jobs()), '| next:', await next()); await shot(tag + '_s1_decrypting');
    await bp('press', 'back'); await sleep(500); log('deck badges', await badges());
    // decrypt nearly done: watch it flip live on the deck plan
    await enter(gen(1, 200, 'none', "S.logs.log1='decrypting';S.jobs.push({id:'d1',kind:'decrypt',what:'log1',start:now-18000,dur:30000,claimed:false,data:null})"));
    log('S1b next:', await next(), '| badges', await badges());
    for (let i = 0; i < 14; i++) { await sleep(1000); if (/Play the decrypted/.test(await next())) break; }
    await shot(tag + '_s1_decoded'); log('S1b after wait next:', await next(), '| badges', await badges(), '| header', await page.evaluate(() => document.querySelector('.hub-next-t').innerText), '| toast', await page.evaluate(() => document.getElementById('toasts').innerText));
    await bp('click', 'ARCHIVE'); await sleep(700); log('archive', JSON.stringify(await ui()), await foc());
    await bp('click', 'Play'); await sleep(900); await shot(tag + '_log'); log('dlg', JSON.stringify((await bp('state')).dialogue).slice(0, 200), await off('log'));
    await bp('press', 'ok'); await sleep(150); await bp('press', 'ok'); await sleep(300); log('dlg2', JSON.stringify((await bp('state')).dialogue).slice(0, 120));
    await bp('press', 'back'); await sleep(700); log('after skip: ui', JSON.stringify(await ui()), '| focus', await foc(), '| next:', await next());
    await bp('click', 'Replay'); await sleep(600); for (let i = 0; i < 60; i++) { await bp('press', 'ok'); await sleep(60); if (!(await bp('state')).dialogue) break; } await sleep(400); log('replay to end: focus', await foc());
    await bp('press', 'back'); await sleep(500); await bp('click', 'BRIDGE'); await sleep(600); log('bridge now', JSON.stringify(await ui()).slice(0, 300));
    await sleep(3000);
  }
  if (part === 'b') {
    const js = "S.jobs.push({id:'p1',kind:'probe',what:'deep',start:now-2e6,dur:1200e3,claimed:false,data:{dest:'deep'}},{id:'p2',kind:'probe',what:'shallow',start:now-60e3,dur:180e3,claimed:false,data:{dest:'shallow'}},{id:'f1',kind:'fab',what:'mines',start:now-9e5,dur:40e3,claimed:false,data:null},{id:'f2',kind:'fab',what:'frame:dreadful',start:now-130e3,dur:150e3,claimed:false,data:null})";
    await enter(gen(4, 150, 'mid', js));
    await shot(tag + '_deck'); log('B badges', await badges(), '| next', await next());
    await bp('click', 'BRIDGE'); await sleep(700); await page.evaluate(() => document.querySelector('.probes').scrollIntoView()); await sleep(200); await shot(tag + '_probes'); log('B bridge', JSON.stringify(await ui()).slice(0, 1200));
    const s0 = await scrap(); log('dbl claim', await dbl('[data-fid="claim-p1"]')); await sleep(900); await shot(tag + '_haul'); log('haul', JSON.stringify(await ui()), '| scrap', s0, '->', await scrap(), '| jobs', JSON.stringify(await jobs()));
    await bp('click', 'Stow it'); await sleep(500); log('after stow focus:', await foc());
    log('dest (1 slot free)', await fid('dest-trench')); await sleep(400); log('dest (full)', await fid('dest-trench'), JSON.stringify(await jobs()));
    await bp('press', 'back'); await sleep(500);
    await bp('click', 'HANGAR'); await sleep(700); await shot(tag + '_hangar_room'); log('hangar room text:', await page.evaluate(() => document.querySelector('.rv-body').innerText.replace(/\s+/g, ' ').slice(0, 500)));
    await bp('click', 'Fitting'); await sleep(900); await bp('press', 'tabR'); await sleep(700); await shot(tag + '_fab'); log('fab', JSON.stringify(await ui()), '| focus', await foc());
    log('unaffordable click:', await page.evaluate(() => { const b = [...document.querySelectorAll('.hg-bp-row.cant')][0]; if (!b) return 'none'; b.click(); return b.innerText.replace(/\s+/g, ' '); })); await sleep(300); log('toast:', await page.evaluate(() => document.getElementById('toasts').innerText.replace(/\s+/g, ' ')));
    log('dbl collect', await dbl('.hg-collect')); await sleep(700); await shot(tag + '_fitnow'); log('confirm', JSON.stringify(await ui()), '| owned check', await page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem('bad-penny:save')).d).owned.filter((x) => x === 'mines').length));
    await bp('click', 'Fit now'); await sleep(800); await shot(tag + '_fitted'); log('after fit now: tab', await page.evaluate(() => document.querySelector('.hg-tab.on').innerText), '| focus', await foc());
    await bp('press', 'tabR'); await sleep(600); log('fab2', JSON.stringify(await ui()).slice(0, 500));
    for (let i = 0; i < 26; i++) { await sleep(1000); if (await page.evaluate(() => !!document.querySelector('.hg-collect'))) break; }
    log('frame job finished live:', await page.evaluate(() => !!document.querySelector('.hg-collect')), '| focus', await foc(), '| toast:', await page.evaluate(() => document.getElementById('toasts').innerText.replace(/\s+/g, ' ')));
    await page.evaluate(() => document.querySelector('.hg-collect')?.click()); await sleep(700); log('frame confirm', JSON.stringify(await ui())); await bp('press', 'back'); await sleep(500); log('later -> focus', await foc());
    await bp('press', 'back'); await sleep(700); log('left hangar: focus', await foc(), JSON.stringify((await bp('state')).hub));
    await sleep(3000);
  }
  if (part === 'c') {
    // over budget
    await enter(gen(3, 2000, 'mid', "for (const k in S.loadout) if (S.loadout[k] && k!=='reactor') S.tune[S.loadout[k]]=2; S.tune[S.loadout.reactor]=-1"));
    await shot(tag + '_over_deck'); log('C next:', await next(), '| badges', await badges());
    await bp('click', 'BRIDGE'); await sleep(700); await shot(tag + '_over_bridge'); log('C bridge', JSON.stringify(await ui()).slice(0, 400), '| lock:', await page.evaluate(() => document.querySelector('.job-lock')?.innerText));
    await bp('click', 'Go to Hangar'); await sleep(700); await shot(tag + '_over_hangar'); await bp('click', 'Fitting'); await sleep(900); await shot(tag + '_over_fit');
    log('budget:', await page.evaluate(() => document.querySelector('.hg-budget').innerText.replace(/\s+/g, ' ')), '| tam:', await page.evaluate(() => document.querySelector('.hg-tam-text').innerText));
    // build two, third = full
    await bp('press', 'tabR'); await sleep(600);
    const s0 = await scrap(); log('dbl build', await dbl('.hg-bp-row')); await sleep(500); log('scrap', s0, '->', await scrap(), JSON.stringify(await jobs()));
    await page.evaluate(() => document.querySelector('.hg-bp-row').click()); await sleep(400); await page.evaluate(() => document.querySelector('.hg-bp-row').click()); await sleep(400);
    await shot(tag + '_fabfull'); log('jobs', JSON.stringify(await jobs()), '| toast:', await page.evaluate(() => document.getElementById('toasts').innerText.replace(/\s+/g, ' ')), '| rows', JSON.stringify(await ui()).slice(0, 400));
    await bp('press', 'back'); await sleep(600); await bp('press', 'back'); await sleep(500);
    // endgame
    await enter(gen(6, 5000, 'full', "S.logs.log6='decoded';S.contracts.bestThreat=3"));
    await shot(tag + '_end_deck'); log('E next:', await next(), '| badges', await badges());
    await bp('click', 'BRIDGE'); await sleep(700); await shot(tag + '_end_bridge'); log('E bridge', JSON.stringify(await ui()).slice(0, 500), '| focus', await foc());
    for (let i = 0; i < 5; i++) { await fid('thr+'); await sleep(150); } log('threat up x5:', await page.evaluate(() => document.querySelector('.threat-v .v').innerText + ' / ' + document.querySelector('[data-fid="contract"]').innerText), '| focus', await foc());
    for (let i = 0; i < 6; i++) { await fid('thr-'); await sleep(150); } log('threat down x6:', await page.evaluate(() => document.querySelector('.threat-v .v').innerText), '| focus', await foc());
    await bp('press', 'back'); await sleep(400); await bp('click', 'ARCHIVE'); await sleep(700); await shot(tag + '_end_archive'); log('E archive', JSON.stringify(await ui()), await foc());
    await bp('press', 'back'); await sleep(400); await bp('click', 'MESS'); await sleep(700); await shot(tag + '_end_mess'); log('E mess', JSON.stringify(await ui()).slice(600, 1300));
    // drinks: buy, swap, double buy
    const s1 = await scrap(); log('dbl drink', await dbl('[data-fid="drink-fury"]')); await sleep(400); log('scrap', s1, '->', await scrap()); await fid('drink-cool'); await sleep(300); log('swap ->', await scrap(), await page.evaluate(() => document.querySelector('.drinks').parentNode.querySelector('.tag').innerText));
    log('pet', await fid('pet')); await sleep(900); log('pet dlg?', JSON.stringify((await bp('state')).dialogue).slice(0, 100)); for (let i = 0; i < 40 && await page.evaluate(() => !!document.querySelector('.dlg:not(.out)')); i++) { await bp('press', 'ok'); await sleep(120); } await sleep(400);
    await shot(tag + '_blessed'); log('cat:', await page.evaluate(() => document.querySelector('.sec.cat').innerText.replace(/\s+/g, ' ')), '| header', await page.evaluate(() => document.querySelector('.hub-stats').innerText.replace(/\s+/g, ' ')), '| focus', await foc());
    // every talk entry in this room
    const talks = await page.evaluate(() => [...document.querySelectorAll('.rv-talk .talk')].map((b) => b.dataset.fid));
    for (const t of talks) { await fid(t); await sleep(500); let n = 0, ch = 0; while (await page.evaluate(() => !!document.querySelector('.dlg:not(.out)')) && n++ < 80) { const u = await bp('ui'); if (u.length > 1 || (u[0] && !/continue/i.test(u[0].text))) { ch++; await bp('click', u.length - 1); } else await bp('press', 'ok'); await sleep(70); } await sleep(350); const f = await foc(); log('talk', t, 'lines~', n, 'choices', ch, '| focus after:', f); }
    await sleep(3000);
  }
};
