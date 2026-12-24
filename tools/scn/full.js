// Full story playthrough through the public agent API. Logs timings; screenshots key moments.
import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  const T0 = Date.now(); const el = () => Math.round((Date.now() - T0) / 1000) + 's';
  await sleep(2500);
  const start = process.env.BP_SAVE; if (start) { await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), start); await page.reload(); await sleep(2500); await bp('click', 'Continue'); }
  else { await bp('click', 'New game'); await sleep(1200); await bp('press', 'ok'); }
  await sleep(1500);
  let guard = 0, shots = 0, lastScene = '';
  while (guard++ < 400) {
    const o = await bp('state');
    if (o.storyComplete && o.scene === 'hub') { log(el(), 'STORY COMPLETE, in hub. scrap', o.scrap); await sleep(1500); await shot('f_endhub'); break; }
    if (o.scene !== lastScene) { log(el(), 'scene:', o.scene, 'stage', o.stage, 'scrap', o.scrap); lastScene = o.scene; }
    if (o.scene === 'play') {
      const id = o.mission.id + '_' + o.stage;
      const r = await runBot(page, { maxSim: 45 }); if (shots++ % 2 === 0) await shot('f_' + id + '_' + Math.round(o.mission.time));
      if (r.log.length) log(r.log.join('\n'));
      if (r.last.mission) log('   downed', r.last.mission.timesDowned, JSON.stringify(r.last.mission.damageTakenFrom), 'boss', JSON.stringify((r.last.enemies || []).filter((e) => e.boss).map((e) => [e.kind, e.hp, e.phase])));
      if (r.scene === 'play' && r.last.mission.time > 900) { log('STUCK', JSON.stringify(r.last).slice(0, 1500)); break; }
      continue;
    }
    if (o.scene === 'debrief') { await sleep(1200); await shot('f_debrief_' + o.stage); log(el(), 'debrief', JSON.stringify((o.ui || []).map((u) => u.text))); const rr = await bp('click', 'Return'); if (!rr.ok) { await sleep(3000); await shot('f_credits'); await bp('click', 'Skip'); } await sleep(2500); continue; }
    if (o.scene === 'fail') { log(el(), 'FAILED'); await sleep(2000); const fr = await bp('click', 'Retry'); if (!fr.ok) await bp('click', 'Try again'); await sleep(2500); continue; }
    if (o.scene === 'hub') {
      if (o.dialogue || (o.ui || []).length <= 2 && !o.hub.room) { await bp('press', 'back'); await sleep(400); }
      const next = o.hub.next; 
      if (/Decrypt the black box/.test(next)) { if (o.hub.room !== 'archive') { if (o.hub.room) { await bp('press', 'back'); await sleep(400); } await bp('click', 'ARCHIVE'); await sleep(600); } const r = await bp('click', 'Begin decryption'); log(el(), 'decrypt:', JSON.stringify(r)); await sleep(500); }
      else if (/Decryption running/.test(next)) { await bp('wait', 5000); }
      else if (/Play the decrypted/.test(next)) { if (o.hub.room !== 'archive') { if (o.hub.room) { await bp('press', 'back'); await sleep(400); } await bp('click', 'ARCHIVE'); await sleep(600); } const r = await bp('click', 'PLAY'); log(el(), 'play log:', JSON.stringify(r)); await sleep(1200); if (o.stage === 4) await shot('f_log4'); await bp('press', 'back'); await sleep(800); }
      else if (/Launch/.test(next)) { if (o.hub.room !== 'bridge') { if (o.hub.room) { await bp('press', 'back'); await sleep(400); } await bp('click', 'BRIDGE'); await sleep(600); } const r = await bp('click', 'LAUNCH'); log(el(), 'launch:', JSON.stringify(r)); await sleep(3000); }
      else if (/Power budget/.test(next)) { log('power budget issue'); break; }
      else { log(el(), 'hub next?', next, JSON.stringify(o.ui).slice(0, 600)); await bp('press', 'back'); await sleep(1000); }
      continue;
    }
    // credits / dialogue / anything else
    await bp('press', 'back'); await sleep(700);
  }
  log(el(), 'done', JSON.stringify(await bp('state')).slice(0, 400));
};
