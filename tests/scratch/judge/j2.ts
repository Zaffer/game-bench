import { openGame } from '../../harness';
import { join } from 'node:path';
const D = import.meta.dir;
const s = await openGame({ query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick; ${code} })()`);
const shot = (n: string) => s.page.screenshot({ path: join(D, n + '.png') });
const L = (...a: any[]) => console.log(...a);
await s.sleep(1200); await shot('01-title');
L('TITLE', JSON.stringify(await A(`return A.ui.state()`)).slice(0, 500));
await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(1500)`); await shot('02-first');
let o: any; let dl = 0; const said = new Set<string>();
const logDialog = (o: any) => { const d = o.dialog; if (d && d.text && !said.has(d.text)) { said.add(d.text); L('DLG', d.speaker, '|', d.text, d.choices ? JSON.stringify(d.choices) : ''); } };
const full = await A<any>(`return A.observe()`); L('OBS0', JSON.stringify(full).slice(0, 1800));
const seen = new Set<string>(); const shots = new Set<string>(); const logs = new Set<string>();
let steps = 0, lastHp = -1, stuck = 0, lp = [0, 0], lamp = false, talked = 0, dir = [-6, -3];
const t0 = Date.now();
while (Date.now() - t0 < 150000 && steps < 900) {
  steps++; o = await A<any>(`return A.observe()`);
  for (const l of (o.log || [])) if (!logs.has(l.text)) { logs.add(l.text); L('LOG', l.text); }
  if (o.phase === 'dialog') { logDialog(o); if (!shots.has('dlg' + (dl >> 2)) && dl < 12) { shots.add('dlg' + (dl >> 2)); await shot('03-dialog' + (dl >> 2)); } dl++;
    await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(150)`); continue; }
  if (o.phase === 'menu') { L('MENU', JSON.stringify(o.screen).slice(0, 200)); await A(`await A.ui.actions(['cancel'])`); continue; }
  if (o.phase !== 'playing') { if (!shots.has(o.phase)) { shots.add(o.phase); L('PHASE', o.phase); await shot('09-' + o.phase); } await A(`await A.advance(300)`); continue; }
  const p = o.players[0];
  if (p.hp !== lastHp) { L('HP', p.hp, 'st', p.stamina, 'fl', p.flame, 'pos', p.x?.toFixed?.(1), p.y?.toFixed?.(1), 'time', o.time, 'obj', o.objective); lastHp = p.hp; }
  for (const e of (o.entities || [])) if (!seen.has(e.def)) { seen.add(e.def); L('SEE', e.kind, e.def, e.hostile, e.dist?.toFixed?.(1), e.anim); }
  const foes = (o.entities || []).filter((e: any) => e.hostile).sort((a: any, b: any) => a.dist - b.dist);
  const pr = (o.prompts || [])[0];
  if (Math.hypot(p.x - lp[0], p.y - lp[1]) < 0.15) stuck++; else stuck = 0; lp = [p.x, p.y];
  if (talked>=3) break;
  if (foes.length && foes[0].dist < (lamp?9:2.2)) {
    const f = foes[0];
    if (f.dist < 2.2 && !shots.has('f' + f.def)) { shots.add('f' + f.def); await shot('04-fight-' + f.def); }
    if (f.dist < 2 && (f.anim === 'windup') && !shots.has('w')) { shots.add('w'); await shot('04-windup'); }
    if (f.dist > 1.7) await A(`return A.act({toward:{dx:${f.dx},dy:${f.dy}}}, 220)`);
    else if (f.anim === 'windup' || f.anim === 'attack') await A(`return A.act({move:[${-Math.sign(f.dx) || 1},0.3], press:['Dodge']}, 380)`);
    else { await A(`return A.act({aimAt:{dx:${f.dx},dy:${f.dy}}, press:['Attack']}, 260)`); if (!shots.has('hit')) { shots.add('hit'); await shot('04-hit'); } }
    continue;
  }
  if (pr && !seen.has('p:' + pr.text + Math.round(p.x / 3))) { seen.add('p:' + pr.text + Math.round(p.x / 3)); L('PROMPT', JSON.stringify(pr)); await shot('05-prompt-' + steps);
    await A(`return A.act({hold:['Interact']}, 1800)`); await A(`A.releaseAll()`); if (/lamp|kindle/i.test(pr.text)) { lamp = true; await shot('05-lamp'); const r:any=await A(`return A.observe()`); L('AFTERLAMP', r.phase, r.objective, JSON.stringify(r.log), JSON.stringify(r.dialog||null)); } continue; }
  const w = (o.entities || []).find((e: any) => e.def === 'waylamp');
  const npc = (o.entities || []).filter((e: any) => e.kind === 'npc' && !seen.has('n:' + e.def)).sort((a: any, b: any) => a.dist - b.dist)[0];
  if (!lamp && w && w.dist > 1.2) { await A(`return A.act({toward:{dx:${w.dx},dy:${w.dy}}}, 400)`); if (stuck > 6) lamp = true; continue; }
  if (npc) { if (npc.dist < 1.5 || stuck > 5) { seen.add('n:' + npc.def); if (npc.dist<1.5) { talked++; L('NPC', npc.def, npc.dist, 'prompts', JSON.stringify(o.prompts)); let r:any = await A(`return A.press('Interact', 600)`); L(' tap->', r.phase, JSON.stringify(r.dialog||null).slice(0,300)); if (r.phase!=='dialog') { r = await A(`return A.act({hold:['Interact']}, 1500)`); await A(`A.releaseAll()`); L(' hold->', r.phase, JSON.stringify(r.dialog||null).slice(0,300), JSON.stringify(r.prompts)); } await shot('06b-talk-'+npc.def); } } else await A(`return A.act({toward:{dx:${npc.dx},dy:${npc.dy}}}, 400)`); continue; }
  if (!lamp) { await A(`return A.act({toward:{dx:${176.5 - p.x},dy:${162.5 - p.y}}}, 700)`); if (stuck > 8) lamp = true; continue; }
  if (stuck > 3) { dir = [[-6, 3], [-3, -6], [-6, -3], [0, -6], [-6, 0], [3, -6], [0, 6]][Math.floor(steps / 7) % 7]; L('STUCK at', p.x.toFixed(1), p.y.toFixed(1), 'try', dir); stuck = 0; }
  await A(`return A.act({toward:{dx:${dir[0]},dy:${dir[1]}}}, 600)`);
  if (steps % 60 === 0) { L('POS', p.x.toFixed(1), p.y.toFixed(1), o.area, o.time, o.objective); await shot('07-walk-' + steps); }
}
o = await A<any>(`return A.observe()`); L('END', JSON.stringify({ steps, phase: o.phase, area: o.area, time: o.time, obj: o.objective, p: o.players?.[0] }).slice(0, 900));
await shot('08-end');
await A(`await A.ui.actions(['journal'])`); await A(`await A.advance(400)`); await shot('10-journal'); L('JOURNAL', JSON.stringify(await A(`return A.ui.state()`)).slice(0, 600));
await A(`await A.ui.actions(['tabR'])`); await A(`await A.advance(400)`); await shot('11-journal2');
await A(`await A.ui.actions(['cancel'])`); await A(`await A.advance(300)`);
await A(`await A.ui.actions(['menu'])`); await A(`await A.advance(400)`); await shot('12-menu'); L('MENUSTATE', JSON.stringify(await A(`return A.ui.state()`)).slice(0, 600));
L('ERRORS', s.errors.slice(0, 8).join('\n').slice(0, 1200));
await s.close(); process.exit(0);
