import { openGame } from '../../harness';
import { join } from 'node:path';
const s = await openGame({ query: 'agent=1' });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick; ${code} })()`);
const shot = (n: string) => s.page.screenshot({ path: join(import.meta.dir, n + '.png') });
await s.sleep(1000); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(1500)`);
let o: any;
for (let i = 0; i < 60; i++) { o = await A(`return A.observe()`); const w = o.entities.find((e: any) => e.def === 'waylamp'); if (!w) { console.log('no lamp', i); break; } if (w.dist < 1.3) break; await A(`return A.act({toward:{dx:${w.dx},dy:${w.dy}},noInterrupt:true}, 300)`); }
console.log('AT', JSON.stringify({ k: Object.keys(o), prompts: o.prompts, ents: o.entities.map((e: any) => e.def + ':' + e.dist.toFixed(1)) }));
await shot('20-lamp-before');
o = await A(`return A.act({hold:['Interact']}, 2500)`); await A(`A.releaseAll()`);
console.log('KINDLE', o.phase, o.objective, JSON.stringify(o.prompts), JSON.stringify(o.log), JSON.stringify(o.dialog || null), JSON.stringify(o.screen || null));
await shot('21-lamp-after');
for (let i = 0; i < 6; i++) { o = await A(`return A.observe()`); if (o.phase === 'playing') break; console.log(' ', o.phase, JSON.stringify(o.dialog || o.screen).slice(0, 300), JSON.stringify(await A(`return A.ui.state()`)).slice(0, 500)); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(300)`); }
await shot('22-lamp-after2'); console.log('FIN', o.phase, o.objective, JSON.stringify(o.players[0]).slice(0, 200), s.errors.slice(0, 3));
await s.close(); process.exit(0);
