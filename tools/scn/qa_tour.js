// QA tour: screenshots + overflow checks of every hub screen for the save in BP_SAVE. TAG names the shots.
import { mk } from './qa_lib.js';
export default async ({ page, shot, log, sleep }) => {
  const { bp, ui, foc, off, small, loadSave } = mk(page, sleep);
  const tag = process.env.TAG || 'q'; const touch = !!process.env.TOUCH;
  const chk = async (n, doShot = true) => { if (doShot) await shot(tag + '_' + n); const o = await off(n); if (o) log(o); if (touch) { const s = await small(n); if (s) log(s); } };
  await sleep(2500); await loadSave(process.env.BP_SAVE);
  if (touch) await page.touchscreen.tap(5, 5);
  await sleep(300); await chk('title'); log('title', JSON.stringify(await ui()));
  await bp('click', 'Settings'); await sleep(600); await chk('settings');
  await page.evaluate(() => { const s = document.querySelector('#ui .scroll'); s.scrollTop = 99999; }); await sleep(300); await chk('settings2');
  await bp('press', 'back'); await sleep(400);
  await bp('click', 'Continue'); await sleep(2500); await chk('deck'); log('deck', JSON.stringify(await ui()), '| next:', (await bp('state')).hub.next);
  for (const room of ['BRIDGE', 'ARCHIVE', 'MESS', 'HANGAR', 'SIM POD']) {
    await bp('click', room); await sleep(900); await chk('room_' + room.replace(' ', '')); log(room, JSON.stringify(await ui()));
    await page.evaluate(() => { const s = document.querySelector('#ui .rv-body'); if (s) s.scrollTop = 99999; }); await sleep(300); await chk('room_' + room.replace(' ', '') + '_b');
    await bp('press', 'back'); await sleep(500);
  }
  await bp('press', 'back'); await sleep(500); await chk('system'); log('system', JSON.stringify(await ui())); await bp('press', 'back'); await sleep(400);
  await bp('click', 'HANGAR'); await sleep(600); await bp('click', 'Fitting'); await sleep(1200); await chk('fit'); log('fit', JSON.stringify(await ui()));
  await bp('press', 'tabR'); await sleep(800); await chk('fab'); log('fab', JSON.stringify(await ui()));
  await bp('press', 'back'); await sleep(600); log('after hangar back', JSON.stringify((await bp('state')).hub), await foc());
  await bp('press', 'back'); await sleep(600);
  await bp('click', 'MESS'); await sleep(600); const r = await page.evaluate(() => { const b = document.querySelector('[data-fid="opp-laz"]'); if (!b || b.disabled) return 'locked'; b.click(); return 'ok'; }); log('laz', r); await sleep(1200); await chk('dice0'); log('dice0', JSON.stringify(await ui()));
  await bp('click', 'Rod locker'); await sleep(700); await chk('dicebag'); await bp('press', 'back'); await sleep(500); await bp('click', 'Start'); await sleep(1500); await page.evaluate(() => document.querySelector('.sc-push')?.click()); await sleep(2200); await chk('dicematch');
  await bp('press', 'back'); await sleep(400); await chk('diceforfeit'); await bp('click', 'Forfeit'); await sleep(600); await bp('press', 'back'); await sleep(600); await bp('press', 'back'); await sleep(600);
  await bp('click', 'SIM POD'); await sleep(600); const j = await bp('click', 'Join online room'); await sleep(700); if (j.ok) { await chk('code'); log('code', JSON.stringify(await ui()).slice(0, 300)); await bp('press', 'back'); await sleep(400); }
  log('end', JSON.stringify((await bp('state')).hub), await foc());
  await sleep(3000);
};
