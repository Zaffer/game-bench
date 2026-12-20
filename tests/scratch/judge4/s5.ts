import { mk } from './bot';
const b = await mk({ query: 'agent=1', viewport: { width: 1280, height: 720 } });
const { g, run, shot, talkTo, ui, st } = b;
const T0 = Date.now(); const el = () => Date.now() - T0;
await g(`g.ui.actions(['confirm'])`);
let o = await run('road+elders', 40000, (o) => /Odile|lead|Flame/i.test(o.objective || '') && o.phase === 'playing', { aggro: 3 });
console.log('TALK odile', await talkTo('odile', 12000));
let rt = false, lastShot = Date.now(), lastTalk = 0, suicide = false;
const cond = async (o: any) => {
  const hs = (o.entities || []).filter((e: any) => e.hostile && e.dist < 5);
  if (o.phase === 'playing' && o.time?.phase === 'night' && hs.length >= 2 && !rt) { rt = true; console.log('  REALTIME night fight vs', hs.map((e: any) => e.def + ':' + e.anim).join(','), 'hp', o.players[0].hp); await g(`g.setStepLock(false)`); setTimeout(() => shot('f_nightfight1'), 2000); setTimeout(() => shot('f_nightfight2'), 5000); setTimeout(async () => { try { const o2 = await g('g.observe()'); console.log('  RT 14s later hp', o2.players[0].hp, 'hostiles', (o2.entities || []).filter((e: any) => e.hostile).map((e: any) => e.def + ':' + e.anim).join(',')); await g(`g.setStepLock(true)`); } catch {} }, 14000); }
  if (Date.now() - lastShot > 25000 && o.phase === 'playing') { lastShot = Date.now(); await shot('f_lead_' + Math.round(el() / 1000)); }
  return !!o.story?.completed || el() > 75000;
};
const custom = async (o: any) => {
  const m = o.objectiveMarker; if (!m || m.dist > 6 || Date.now() - lastTalk < 4000) return false;
  const npc = (o.entities || []).filter((e: any) => e.kind === 'npc' && e.dist < 8).sort((a: any, c: any) => a.dist - c.dist)[0];
  if (!npc) return false; lastTalk = Date.now(); console.log('  talk@marker', npc.def, await talkTo(npc.def, 8000)); return true;
};
o = await run("lead", 80000, cond, { custom });
await shot('f_progress');
console.log('PROGRESS', JSON.stringify({ obj: o.objective, mk: o.objectiveMarker, time: o.time, hp: o.players[0].hp, wax: o.players[0].wax, deaths: st.deaths, ents: (o.entities || []).filter((e: any) => e.kind !== 'prop').map((e: any) => e.def) }).slice(0, 600));
// die on purpose
if (st.deaths === 0) { o = await run('suicide', 25000, (o) => o.phase === 'downed' || st.deaths > 0, { pacifist: () => true, aggro: 12 }); console.log('suicide phase', o.phase); if (o.phase === 'downed') { await shot('f_downed'); for (let i = 0; i < 4; i++) { await g(`g.advance(4000)`); o = await g('g.observe()'); console.log('  after down', o.phase, o.players[0].hp, JSON.stringify((o.log || []).slice(-2))); if (o.phase !== 'downed') break; } } }
await b.s.page.reload(); await b.s.sleep(2500); let u = await ui(); console.log('RELOAD title focused:', u.focused);
await g(`g.ui.actions(['confirm'])`); await g(`g.advance(600)`); o = await g('g.observe()'); console.log('CONTINUED', JSON.stringify({ ph: o.phase, obj: o.objective, time: o.time, p: o.players?.[0] && { hp: o.players[0].hp, wax: o.players[0].wax, x: o.players[0].x, y: o.players[0].y } }));
await shot('f_continue');
console.log('errors', JSON.stringify(b.s.errors).slice(0, 400));
await b.s.close();
