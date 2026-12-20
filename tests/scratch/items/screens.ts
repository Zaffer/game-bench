import { openGame } from '../../harness';
const s = await openGame({ dir: '.cache/dev-items', viewport: { width: 1280, height: 720 } });
await s.sleep(1200); await s.tap('Enter'); await s.sleep(600); await s.tap('Enter'); await s.sleep(1500);
for (let i = 0; i < 8; i++) { await s.tap('Enter'); await s.sleep(250); }
const r1 = await s.page.evaluate(() => {
  const d = (window as any).__dbg, G = d.G, P = G.progress, p = G.players[0];
  if (!P) return 'NO PROGRESS';
  G.ui.closeScreen();
  p.player.wax = 500;
  for (const id of ['wick_blade', 'charm_moth', 'charm_tooth', 'lens_ward', 'lens_requiem', 'wick_choir', 'bow_harthorn', 'hide', 'sunstone', 'kiln_apron']) P.give(p, id, 1);
  P.give(p, 'hide', 2); P.give(p, 'saltbomb', 3);
  P.equip(p, 'wick_blade'); P.equip(p, 'kiln_apron'); P.grantKindling(1);
  const a = [P.kindle(0, 'vigor'), P.kindle(0, 'glow'), P.kindle(0, 'glow'), P.kindle(0, 'glow')];
  P.tick();
  const out = { a, wax: p.player.wax, maxHp: p.maxHp, flame: p.player.maxFlame, weapon: p.player.weapon, arts: p.player.arts.map((x: any) => x && x.id), kindled: p.player.kindled, quick: p.player.quick, atk: p.ctl.atkMul, def: p.ctl.defMul, buy: P.buy(0, 'chandlery', 'dew_vial'), flask: p.player.maxFlask, sell: P.sell(0, 'hide'), use: P.use(0, 'saltbomb'), chest: [P.rollChest(true), P.rollChest(false)] };
  P.openPack(0);
  return JSON.stringify(out);
});
console.log('STATE', r1);
await s.sleep(500); await s.tap('ArrowDown'); await s.sleep(200); await s.screenshot('ui_pack');
await s.page.evaluate(() => { const G = (window as any).__dbg.G; G.ui.closeScreen(); G.progress.openLantern(0); }); await s.sleep(400); await s.tap('ArrowDown'); await s.sleep(200); await s.screenshot('ui_lantern');
await s.page.evaluate(() => { const G = (window as any).__dbg.G; G.ui.closeScreen(); G.progress.openKindle(0); }); await s.sleep(400); await s.screenshot('ui_kindle');
await s.page.evaluate(() => { const G = (window as any).__dbg.G; G.ui.closeScreen(); G.progress.openShop('chandlery'); }); await s.sleep(400); await s.screenshot('ui_shop');
await s.page.evaluate(() => { const G = (window as any).__dbg.G; G.ui.closeScreen(); const p = G.players[0]; p.player.flame = p.player.maxFlame; });
await s.sleep(300); await s.tap('Digit3'); await s.sleep(1800);
const r2 = await s.page.evaluate(() => { const G = (window as any).__dbg.G, p = G.players[0]; G.sim.spawn('chest_rare', p.x + 1, p.y); return JSON.stringify({ flame: p.player.flame, arts: p.player.arts, screen: G.ui.currentScreen() }); });
console.log('AFTER', r2);
console.log('ERRORS', s.errors.slice(0, 10).join('\n').slice(0, 2000));
await s.close(); process.exit(0);
