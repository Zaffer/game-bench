import { openGame } from '../../harness';
const s = await openGame({ dir: '.cache/dev-journal', viewport: { width: 1280, height: 720 } });
await s.sleep(1000); await s.tap('Enter'); await s.sleep(500); await s.tap('Enter'); await s.sleep(1500);
for (let i = 0; i < 8; i++) { await s.tap('Enter'); await s.sleep(300); }
await s.hold('KeyD', 900); await s.sleep(700);
console.log('STATE', JSON.stringify(await s.eval(() => { const G = (window as any).__dbg.G; return { started: G.sim.started, area: G.area?.id, w: G.area?.w, world: !!G.world, story: !!G.story, journal: !!G.journal, leads: G.story?.leads().map((l: any) => l.id + ':' + l.stage), screen: G.ui.currentScreen() }; })));
await s.eval(() => { const d = (window as any).__journalDev; d.advanceLead('flame', 'asked'); d.advanceLead('flame', 'marsh_edge'); d.advanceLead('oil', 'asked'); d.advanceLead('glass', 'asked'); d.advanceLead('glass', 'done_burning'); d.kills.dimling = 4; d.kills.mourner = 0; d.loreRead.add('chapel_plaque_odile'); });
await s.eval(() => { const G = (window as any).__dbg.G; while (G.ui.currentScreen()) G.ui.closeScreen(); G.journal.open('leads'); });
await s.sleep(500); await s.screenshot('journal_leads');
await s.eval(() => { (window as any).__dbg.G.journal.open('map'); });
await s.sleep(600); await s.screenshot('journal_map');
console.log('MAPMS', await s.eval(() => (window as any).__journalMap?.lastDrawMs));
await s.tap('Enter'); await s.sleep(400); await s.screenshot('journal_map_zoom');
console.log('MAPMS zoom', await s.eval(() => (window as any).__journalMap?.lastDrawMs));
await s.tap('KeyE'); await s.sleep(300);
console.log('SCREEN', await s.eval(() => (window as any).__dbg.G.ui.currentScreen()));
await s.eval(() => { (window as any).__dbg.G.journal.open('bestiary'); }); await s.sleep(400); await s.screenshot('journal_bestiary');
console.log('ERRORS', s.errors.slice(0, 10).join('\n').slice(0, 2000));
await s.close(); process.exit(0);
