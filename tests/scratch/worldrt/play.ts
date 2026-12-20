import { openGame } from '../../harness';
const s = await openGame({ dir: '.cache/dev-worldrt', viewport: { width: 1280, height: 720 } });
const ev = (f: string) => s.page.evaluate(f);
await s.sleep(1200);
await s.tap('Enter'); await s.sleep(600); await s.tap('Enter'); await s.sleep(2500);
for (let i = 0; i < 6; i++) { await s.tap('Enter'); await s.sleep(300); }
console.log('START', await ev(`(()=>{const G=__dbg.G,p=G.players[0];return JSON.stringify({area:G.area&&G.area.id,x:p&&p.x,y:p&&p.y,ents:G.area.entities.length,areas:Object.keys(G.areas),reg:G.world.regionAt(p.x,p.y),lamps:G.world.lamps().filter(l=>l.lit).length,screen:G.ui.currentScreen()})})()`));
await s.screenshot('worldrt-1-road');
await ev(`__dbg.setTod(0.5); __dbg.tp(131.5,133.5)`); await s.sleep(1500);
await s.screenshot('worldrt-2-village');
// step cost
console.log('COST', await ev(`(()=>{const G=__dbg.G;const t=performance.now();for(let i=0;i<600;i++)G.sim.step();return ((performance.now()-t)/600).toFixed(3)+' ms/step ents '+G.area.entities.length})()`));
// night zones
await ev(`__dbg.setTod(0.9); __dbg.tp(158.5,145.5)`); await s.sleep(2500);
console.log('NIGHT', await ev(`(()=>{const G=__dbg.G;let m=0;for(const e of G.area.entities)if(e.mob&&e.mob.zone)m++;return 'zone mobs '+m})()`));
// door to chapel and back, gate, trigger, boss wake
console.log('TRAVEL', await ev(`(async()=>{const G=__dbg.G,w=G.world;await w.travel('chapel','from_vale');const a=G.area.id,n=G.area.entities.length;w.openGate('chapel_gate',true);w.setObjectActive('boss_choirmaster',true);const b=w.object('boss_choirmaster');await w.travel('vale','from_chapel');const p=G.players[0];return JSON.stringify({a,n,boss:!!(b&&b.entity),back:G.area.id,x:p.x,y:p.y,ex:G.world.explored().reduce((s,v)=>s+v,0)})})()`));
await s.sleep(800);
await ev(`__dbg.setTod(0.5)`); await s.sleep(300);
await s.screenshot('worldrt-3-chapel-door');
console.log('UT', await ev(`(async()=>{const G=__dbg.G;await G.world.enterUndertow(1,5);const r={a:G.area.id,n:G.area.entities.length,x:G.players[0].x};await G.world.enterUndertow(2,5);r.n2=G.area.entities.length;r.d=G.world.undertow.depth;return JSON.stringify(r)})()`));
await s.sleep(800); await s.screenshot('worldrt-4-undertow');
console.log('SAVE', await ev(`(()=>{const G=__dbg.G;G.save.save(true);return JSON.stringify(G.save.meta())+' '+JSON.stringify(localStorage).length})()`));
console.log('ERRORS', s.errors.slice(0, 12).join('\n').slice(0, 2500));
await s.close(); process.exit(0);
