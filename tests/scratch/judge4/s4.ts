import { mk } from './bot';
const b = await mk({ query: 'agent=1', viewport: { width: 1280, height: 720 } });
const { g, run, shot, talkTo, ui, st } = b;
const T0 = Date.now();
await g(`g.ui.actions(['confirm'])`);
let o = await run('road+elders', 40000, (o) => /Odile|lead|Flame/i.test(o.objective || '') && o.phase === 'playing');
for (const who of ['odile', 'brannoch', 'marta']) { console.log('TALK', who); console.log('  ->', await talkTo(who, 15000)); }
o = await g('g.observe()'); console.log('AFTER', JSON.stringify({ obj: o.objective, mk: o.objectiveMarker, time: o.time }).slice(0, 400));
await g(`g.press('Journal',300)`); let u = await ui(); console.log('JOURNAL', (u.screen + ' ' + u.text).slice(0, 700)); await shot('e_journal');
for (let i = 0; i < 4; i++) { await g(`g.ui.actions(['tabR'])`); u = await ui(); console.log(' TAB', (u.text || '').slice(0, 300)); if (i === 0) await shot('e_tab1'); if (i === 1) await shot('e_tab2'); }
await g(`g.ui.actions(['cancel'])`);
await g(`g.press('Pause',300)`); u = await ui(); console.log('PAUSE', (u.screen + ' ' + u.text).slice(0, 500));
for (let i = 0; i < 7; i++) { u = await ui(); if (/setting/i.test(u.focused || '')) { await g(`g.ui.actions(['confirm'])`); u = await ui(); console.log('SETTINGS', (u.text || '').slice(0, 900)); await shot('e_settings'); await g(`g.ui.actions(['cancel'])`); break; } await g(`g.ui.actions(['down'])`); }
await g(`g.ui.actions(['cancel'])`); o = await g('g.observe()'); if (o.phase !== 'playing') await g(`g.ui.actions(['cancel'])`);
let lastShot = Date.now(), rt = false;
o = await run('lead', 95000, async (o) => {
  const hs = (o.entities || []).filter((e: any) => e.hostile && e.dist < 5);
  if (o.phase === 'playing' && o.time?.phase === 'night' && hs.length >= 2 && !rt) { rt = true; console.log('  REALTIME night fight vs', hs.map((e: any) => e.def).join(',')); await g(`g.setStepLock(false)`); setTimeout(async () => { await shot('e_nightfight1'); }, 2500); setTimeout(async () => { await shot('e_nightfight2'); }, 6000); setTimeout(async () => { try { await g(`g.setStepLock(true)`); console.log('  steplock back on'); } catch {} }, 16000); }
  if (Date.now() - lastShot > 30000 && o.phase === 'playing') { lastShot = Date.now(); await shot('e_lead_' + Math.round((Date.now() - T0) / 1000)); }
  return !!o.story?.completed;
});
await shot('e_end');
// die on purpose if never downed: walk at enemies without fighting is not controllable here; just report
console.log('FINAL', JSON.stringify({ obj: o.objective, mk: o.objectiveMarker, time: o.time, p: o.players[0], story: o.story, deaths: st.deaths }).slice(0, 700));
await g(`g.setStepLock(true)`).catch(() => {});
await b.s.page.reload(); await b.s.sleep(2500); u = await ui(); console.log('RELOAD title focused:', u.focused, '|', (u.text || '').slice(0, 160));
await g(`g.ui.actions(['confirm'])`); await g(`g.advance(500)`); o = await g('g.observe()'); console.log('CONTINUED', JSON.stringify({ ph: o.phase, obj: o.objective, time: o.time, p: o.players?.[0] && { hp: o.players[0].hp, wax: o.players[0].wax, x: o.players[0].x, y: o.players[0].y } }));
await shot('e_continue');
console.log('errors', JSON.stringify(b.s.errors).slice(0, 400));
await b.s.close();
