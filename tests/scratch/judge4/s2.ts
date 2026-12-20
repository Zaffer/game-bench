import { mk } from './bot';
const b = await mk({ query: 'agent=1', viewport: { width: 1280, height: 720 } });
const { g, run, shot, talkTo, ui, st } = b;
const T0 = Date.now();
await g(`g.ui.actions(['confirm'])`);
// 1. road -> village gate
await run('road', 70000, (o) => /elder|inn|meet/i.test(o.objective || '') && (o.objectiveMarker?.dist ?? 99) < 2.5 || !/Tallow Road/.test(o.objective || 'Tallow Road') && false);
await shot('b_village_a');
let o = await run('to-elder', 60000, (o) => o.phase === 'playing' && (o.objectiveMarker?.dist ?? 99) < 2.2 && !/Tallow Road/.test(o.objective));
await shot('b_village_b');
console.log('NEAR', JSON.stringify({ int: o.interact, ents: (o.entities || []).filter((e: any) => e.kind === 'npc').map((e: any) => `${e.def}:${e.dist.toFixed(1)}:${e.dir}`) }));
// talk to every npc visible (up to 4)
for (let k = 0; k < 4 && Date.now() - T0 < 200000; k++) {
  o = await g('g.observe()');
  const npc = (o.entities || []).filter((e: any) => e.kind === 'npc' && !st.talked.has(e.def)).sort((a: any, c: any) => a.dist - c.dist)[0];
  if (!npc) break; st.talked.add(npc.def); console.log('TALK', npc.def, npc.dist.toFixed(1));
  const ok = await talkTo(npc.def, 30000); console.log('  talked', ok);
}
o = await g('g.observe()');
console.log('AFTER TALKS', JSON.stringify({ obj: o.objective, mk: o.objectiveMarker, time: o.time, p: o.players[0] }).slice(0, 900));
// screens: journal, pause
await g(`g.press('Journal',300)`); let u = await ui(); console.log('JOURNAL', JSON.stringify(u).slice(0, 900)); await shot('b_journal');
for (let i = 0; i < 4; i++) { await g(`g.ui.actions(['tabR'])`); u = await ui(); console.log(' TAB', (u.text || '').slice(0, 420)); if (/map/i.test((u.text || '').slice(0, 200)) && !st.shots.map) { st.shots.map = 1; } if (i === 0) await shot('b_journal_tab1'); if (i === 1) await shot('b_journal_tab2'); }
await g(`g.ui.actions(['cancel'])`);
await g(`g.press('Pause',300)`); u = await ui(); console.log('PAUSE', JSON.stringify(u).slice(0, 700)); await shot('b_pause');
// find settings
for (let i = 0; i < 6; i++) { u = await ui(); if (/setting/i.test(u.focused || '')) { await g(`g.ui.actions(['confirm'])`); u = await ui(); console.log('SETTINGS', (u.text || '').slice(0, 900)); await shot('b_settings'); await g(`g.ui.actions(['cancel'])`); break; } await g(`g.ui.actions(['down'])`); }
await g(`g.ui.actions(['cancel'])`); o = await g('g.observe()'); if (o.phase !== 'playing') await g(`g.ui.actions(['cancel'])`);
// follow the objective for the remaining time
const left = Math.max(20000, 280000 - (Date.now() - T0));
let lastShot = 0;
o = await run('lead', left, async (o) => { if (o.phase === 'playing' && o.time?.phase === 'night' && !st.shots.night) { st.shots.night = 1; await shot('b_night'); } if (Date.now() - lastShot > 60000) { lastShot = Date.now(); await shot('b_lead_' + Math.round((Date.now() - T0) / 1000)); } return !!o.story?.completed; });
await shot('b_end');
console.log('FINAL', JSON.stringify({ obj: o.objective, mk: o.objectiveMarker, time: o.time, p: o.players[0], story: o.story }).slice(0, 900));
console.log('errors', JSON.stringify(b.s.errors).slice(0, 400));
await b.s.close();
