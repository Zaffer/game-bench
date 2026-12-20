// In-game smoke: boot the dev build, catch a fish through the real session + cook it through G.calm.
import { openGame } from '../../harness';
const s = await openGame({ dir: '.cache/dev-calm', viewport: { width: 1280, height: 720 } });
await s.sleep(1200); await s.tap('Enter'); await s.sleep(600); await s.tap('Enter'); await s.sleep(1500);
for (let i = 0; i < 8; i++) { await s.tap('Enter'); await s.sleep(300); }
const r = await s.page.evaluate(async () => {
  const w = window as any, c = w.__calm;
  if (!c) return { err: 'no __calm' };
  const G = w.__dbg && (w.__dbg.G || w.__dbg.game);
  const out: any = { spots: c.api.spots().length, bright: c.api.brightness(), round: c.api.postRound().length, hasG: !!G, dbg: Object.keys(w.__dbg || {}).join(',') };
  if (G) {
    const p = G.players[0];
    const sp = c.api.spots()[0]; out.spot = sp; w.__dbg.tp(sp.x, sp.y); p.x = sp.x; p.y = sp.y; out.area = G.area.id; out.started = c.api.startFishing(p, sp.id); out.sessions = c.sessions.length;
    c.api.give(p, 'pond_roach', 2); c.api.give(p, 'saltwort', 1);
    const d = c.api.cook(p, ['pond_roach', 'pond_roach', 'saltwort']);
    out.dish = d && d.id; out.left = c.api.count(p, 'pond_roach'); out.statuses = (p.statuses || []).map((x: any) => x.id); out.wax0 = p.player.wax; const r0 = c.api.round().left[0]; const lamp = G.areas.vale.entities.find((e: any) => e.tag === r0); out.lampLit0 = lamp.interact.data.lit; G.events.emit('lit', { id: r0, lit: true, by: p }); out.wax1 = p.player.wax; out.left1 = c.api.round().left.length;
  }
  return out;
});
console.log('CALM', JSON.stringify(r));
await s.sleep(2500); await s.screenshot('calm_boot'); console.log('PHASE', await s.page.evaluate(() => { const c = (window as any).__calm; return c.sessions.map((x: any) => x.s.phase + ':' + (x.s.fish && x.s.fish.id) + ':bob=' + !!x.bob).join() + ' caught=' + JSON.stringify(c.state().caught); }));
console.log('ERRORS', s.errors.slice(0, 10).join('\n').slice(0, 2000));
await s.close(); process.exit(0);
