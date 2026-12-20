import { openGame } from '../harness';
const s = await openGame({ dir: '.cache/dev', viewport: { width: 1280, height: 720 } });
const ev = <T>(code: string) => s.eval<T>(`(async()=>{ const D=window.__dbg, G=D.G, A=window.gloamwick; ${code} })()`);
const mash = async (ms: number) => { const t0 = Date.now(); let idle = 0, n = 0; while (Date.now() - t0 < ms && idle < 10) { const ph = await ev<string>(`return A.observe().phase`); if (ph === 'dialog') { idle = 0; n++; await ev(`await A.ui.actions(['confirm'])`); await s.sleep(80); } else { idle++; await s.sleep(150); } } return n; };
await s.sleep(900); await ev(`await A.ui.actions(['confirm'])`); await s.sleep(2500); await mash(4000); await ev(`D.god(true)`);
await ev(`const r=G.world.object('village_gate'); D.tp(r.obj.x,r.obj.y)`); await s.sleep(800); console.log('gate presses', await mash(20000));
console.log(JSON.stringify(await ev(`const e=G.world.npc('sabine'); const p=G.world.poi('inn'); return {sab:e&&[e.x,e.y,e.hidden], inn:p, at:G.flags['npc_at:sabine'], opening:G.flags.opening}`)));
await ev(`const e=G.world.npc('sabine'); D.tp(e.x+0.9,e.y+0.3)`); await s.sleep(1500);
console.log('prompts', JSON.stringify(await ev(`const o=A.observe(); return {ph:o.phase, pr:o.prompts, d:o.dialog&&o.dialog.text}`)));
await ev(`await A.press('Interact',150)`); await s.sleep(300); console.log('sabine presses', await mash(40000));
console.log(JSON.stringify(await ev(`return {opening:G.flags.opening, obj:A.observe().objective, ph:A.observe().phase, d:A.observe().dialog}`)));
// Brannoch menu via keyboard like a human
await ev(`const e=G.world.npc('brannoch'); D.tp(e.x+0.9,e.y+0.3)`); await s.sleep(500); await ev(`await A.press('Interact',150)`); await s.sleep(400);
for (let i = 0; i < 12; i++) { const d = await ev<any>(`return A.observe().dialog`); if (d && d.choices) { console.log('menu focus', d.focus, d.choices.map((c: any) => c.text.slice(0, 14)).join('/')); break; } await ev(`await A.ui.actions(['confirm'])`); await s.sleep(150); }
await ev(`await A.ui.actions(['up'])`); await s.sleep(120); console.log('after up: focus', await ev(`return A.observe().dialog?.focus`), await ev(`return A.ui.state().focused`));
await ev(`await A.ui.actions(['confirm'])`); await s.sleep(400); console.log('after confirm on last:', JSON.stringify(await ev(`const o=A.observe(); return {ph:o.phase, t:o.dialog&&o.dialog.text, c:o.dialog&&o.dialog.choices&&o.dialog.choices.length}`)));
await s.screenshot('diag'); console.log('ERR', s.errors.slice(0, 5).join('\n').slice(0, 800));
await s.close(); process.exit(0);
