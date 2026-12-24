import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  let picked = false, shots = 0;
  for (let i = 0; i < 200; i++) {
    const o = await bp('state'); if (o.scene !== 'play') { log('scene', o.scene); break; }
    if (o.mission.choiceOpen && !picked) { await sleep(300); await shot('acc_choice'); log(JSON.stringify(o.ui.map((u) => u.text))); log(JSON.stringify(await bp('click', process.env.PICK || 'Send the paperwork'))); picked = true; continue; }
    if (o.mission.cutscene) { await bp('act', { ms: 900 }); if (picked && shots < 2 && i % 4 === 0) { await sleep(200); await shot('acc_beat' + shots++); } continue; }
    const r = await runBot(page, { maxSim: 20 }); const s2 = await bp('state');
    if (s2.mission) log(`t=${s2.mission.time} obj="${s2.mission.objective}" hull=${s2.player.hull}/${s2.player.hullMax} down=${s2.mission.timesDowned} boss=${JSON.stringify((s2.enemies || []).filter((e) => e.boss).map((e) => [e.hp, e.phase]))}`, (s2.comms || []).slice(-1));
    if (i % 3 === 1 && shots < 6) { await sleep(150); await shot('acc_f' + shots++); }
  }
  await sleep(1500); log(JSON.stringify((await bp('ui')).map((u) => u.text))); await shot('acc_end');
};
