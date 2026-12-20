import { mk } from './bot';
const b = await mk({ query: 'agent=1', viewport: { width: 1280, height: 720 } });
const { g, run, shot, ui, st } = b;
await g(`g.ui.actions(['confirm'])`);
let o = await run('to-first-mobs', 15000, (o) => (o.entities || []).some((e: any) => e.hostile && e.dist < 5));
let downs = 0, t0 = Date.now();
while (Date.now() - t0 < 30000) {
  o = await g('g.observe()');
  if (o.phase === 'downed') { downs++; console.log('DOWNED #' + downs, 'clock', o.time.clock, JSON.stringify((o.log || []).slice(-2)), JSON.stringify(await ui()).slice(0, 300)); if (downs === 1) await shot('g_downed'); await g(`g.advance(6000)`); o = await g('g.observe()'); console.log('  then', o.phase, 'hp', o.players[0].hp, 'pos', o.players[0].x.toFixed(0), o.players[0].y.toFixed(0), JSON.stringify((o.log || []).slice(-3))); if (downs >= 2) break; continue; }
  if (o.phase !== 'playing') { await b.nonplay(o); continue; }
  const h = (o.entities || []).filter((e: any) => e.hostile).sort((a: any, c: any) => a.dist - c.dist)[0];
  if (h) await g(`g.act({toward:{dx:${h.dx},dy:${h.dy}},noInterrupt:true},500)`); else await g(`g.advance(500)`);
}
console.log('hp at end', o.players[0].hp, 'wax', o.players[0].wax, 'phase', o.phase);
await shot('g_after');
await b.s.page.reload(); await b.s.sleep(2000); const u = await ui(); console.log('RELOAD focused:', u.focused);
await g(`g.ui.actions(['confirm'])`); await g(`g.advance(600)`); o = await g('g.observe()'); console.log('CONTINUED', JSON.stringify({ ph: o.phase, obj: o.objective, time: o.time, hp: o.players?.[0]?.hp, x: o.players?.[0]?.x, y: o.players?.[0]?.y }));
console.log('errors', JSON.stringify(b.s.errors).slice(0, 300));
await b.s.close();
