import { openGame } from '../../harness';
const BUDGET = Number(process.env.BUDGET || 150000);
const s = await openGame({ query: 'agent=1', viewport: { width: 1280, height: 720 } });
const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick; ${code} })()`);
const L = (...a: any[]) => console.log(...a);
const shots = new Set<string>();
const shot = async (n: string) => { if (shots.has(n)) return; shots.add(n); await s.screenshot('j2-' + n); L('  [shot]', n); };
await s.sleep(1200); await shot('title');
L('TITLE', JSON.stringify(await A(`return A.ui.state()`)).slice(0, 400));
await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(1500)`); await shot('first');
let o = await A<any>(`return A.observe()`);
L('OBS0', JSON.stringify(o).slice(0, 1800));
const seen = new Set<string>(); const talked = new Map<string, number>(); const prom = new Map<string, number>();
let lastObj = '', lastDlg = '', lastPos = [0, 0], stuck = 0, steps = 0, kills = 0, lastTime = '', lastArea = '', lastHp = -1, dlgN = 0, logN = 0, side = 1;
const t0 = Date.now();
while (Date.now() - t0 < BUDGET && steps < 900) {
  steps++; o = await A<any>(`return A.observe()`);
  if (o.objective !== lastObj) { lastObj = o.objective; L(`OBJ@${steps}:`, JSON.stringify(o.objective)); }
  const tp = o.time?.phase; if (tp !== lastTime) { lastTime = tp; L(`TIME@${steps}:`, JSON.stringify(o.time)); if (tp === 'night' || tp === 'dusk') await shot(tp); }
  if (o.area !== lastArea) { lastArea = o.area; L(`AREA@${steps}:`, o.area); }
  for (const l of (o.log || [])) { const k = 'log:' + l.text; if (!seen.has(k)) { seen.add(k); L('  LOG:', l.text); } }
  if (o.phase === 'dialog') {
    const d = o.dialog || {}; const k = (d.speaker || '') + ':' + (d.text || '');
    if (k !== lastDlg && !d.typing) { lastDlg = k; dlgN++; if (dlgN < 60) L(`  DLG ${d.speaker}: ${String(d.text).slice(0, 260)}`, d.choices ? 'CHOICES=' + JSON.stringify(d.choices) : ''); if (dlgN === 2) await shot('dialog'); if (d.choices) await shot('choices'); }
    await A(`await A.ui.actions(['confirm'])`); continue;
  }
  if (o.phase === 'menu') { L('  MENU', JSON.stringify(o.screen).slice(0, 200)); await shot('menu-unexpected'); await A(`await A.ui.actions(['cancel'])`); continue; }
  if (o.phase !== 'playing') { if (!seen.has('ph:' + o.phase)) { seen.add('ph:' + o.phase); L('PHASE', o.phase); await shot('phase-' + o.phase); } await A(`await A.advance(400)`); continue; }
  const p = o.players[0];
  if (p.hp !== lastHp) { if (lastHp >= 0 && p.hp < lastHp) L(`  HURT ${lastHp}->${p.hp} @${steps}`); lastHp = p.hp; }
  const moved = Math.hypot(p.x - lastPos[0], p.y - lastPos[1]); lastPos = [p.x, p.y];
  const ents = o.entities || [];
  for (const e of ents) { const k = 'e:' + e.kind + ':' + e.def; if (!seen.has(k)) { seen.add(k); L(`  SEE ${e.kind} ${e.def} dist=${e.dist?.toFixed?.(1)} hostile=${e.hostile} @(${p.x.toFixed(0)},${p.y.toFixed(0)})`); } }
  const foes = ents.filter((e: any) => e.hostile).sort((a: any, b: any) => a.dist - b.dist);
  const prs = (o.prompts || []);
  let goal: any = null;
  if (foes.length && foes[0].dist < 9) {
    const f = foes[0]; if (f.dist < 3.5) await shot('fight'); 
    if (p.hp < 35 && p.flasks > 0 && steps % 5 === 0) { await A(`return A.press('Flask', 500)`); L('  FLASK'); continue; }
    if (f.dist > 1.7) goal = f;
    else { if (f.anim === 'windup' || f.anim === 'attack') await A(`return A.act({move:[${-Math.sign(f.dx) || 1},0.3], press:['Dodge']}, 380)`);
      else await A(`return A.act({aimAt:{dx:${f.dx},dy:${f.dy}}, press:['Attack']}, 260)`); stuck = 0; continue; }
  } else {
    const pr = prs.find((q: any) => (prom.get(q.text) || 0) < 2);
    if (pr) { prom.set(pr.text, (prom.get(pr.text) || 0) + 1); L(`  PROMPT "${pr.text}" @(${p.x.toFixed(0)},${p.y.toFixed(0)})`); if (/kindle|light/i.test(pr.text)) await shot('lamp-before');
      await A(`return A.act({hold:['Interact'], noInterrupt:true}, 1900)`); await A(`A.releaseAll()`); if (/kindle|light|rest/i.test(pr.text)) { await A(`await A.advance(600)`); await shot('lamp-after'); } continue; }
    const cand = ents.filter((e: any) => !e.hostile && ((e.kind === 'npc') || /lamp|chest|fire|sign|stone/i.test(e.def || '')) && (talked.get(e.def + Math.round(p.x + e.dx) + ',' + Math.round(p.y + e.dy)) || 0) < 14 && e.dist < 14).sort((a: any, b: any) => a.dist - b.dist)[0];
    if (cand) { const k = cand.def + Math.round(p.x + cand.dx) + ',' + Math.round(p.y + cand.dy); talked.set(k, (talked.get(k) || 0) + 1); goal = cand; if (cand.kind === 'npc') await shot('village'); }
  }
  if (moved < 0.05) stuck++; else if (stuck > 0 && moved > 0.3) stuck = Math.max(0, stuck - 1);
  let dx = goal ? goal.dx : -6, dy = goal ? goal.dy : -3;
  if (stuck >= 2) { if (stuck % 6 === 0) side = -side; const n = Math.hypot(dx, dy) || 1; const px = -dy / n * side, py = dx / n * side; if (!seen.has('stuck' + Math.round(p.x) + ',' + Math.round(p.y))) { seen.add('stuck' + Math.round(p.x) + ',' + Math.round(p.y)); L(`  STUCK @(${p.x.toFixed(1)},${p.y.toFixed(1)}) goal=${goal ? goal.def : 'west'}`); if (stuck === 4) await shot('stuck'); } dx = px * 4 + dx / n; dy = py * 4 + dy / n; }
  await A(`return A.act({toward:{dx:${dx},dy:${dy}}}, ${goal ? 300 : 600})`);
  if (steps % 60 === 0) { L(`  .. step ${steps} pos=(${p.x.toFixed(0)},${p.y.toFixed(0)}) hp=${p.hp} wax=${p.wax} t=${JSON.stringify(o.time)}`); }
  if (steps === 150 || steps === 400) await shot('walk' + steps);
}
o = await A<any>(`return A.observe()`); const p = o.players?.[0];
L('END', JSON.stringify({ steps, phase: o.phase, area: o.area, pos: p && [p.x, p.y], hp: p?.hp, wax: p?.wax, flame: p?.flame, obj: o.objective, time: o.time, ents: (o.entities || []).map((e: any) => e.def + '@' + e.dist?.toFixed?.(0)).slice(0, 14) }));
await shot('end');
if (o.phase === 'dialog') for (let i = 0; i < 6; i++) await A(`await A.ui.actions(['confirm'])`);
await A(`await A.ui.actions(['journal'])`); await A(`await A.advance(400)`); L('JOURNAL', JSON.stringify(await A(`return A.ui.state()`)).slice(0, 700)); await shot('journal');
await A(`await A.ui.actions(['tabR'])`); await A(`await A.advance(300)`); await shot('journal2');
await A(`await A.ui.actions(['cancel'])`); await A(`await A.advance(300)`);
await A(`await A.ui.actions(['menu'])`); await A(`await A.advance(400)`); L('PAUSE', JSON.stringify(await A(`return A.ui.state()`)).slice(0, 500)); await shot('pause');
L('ERRORS', s.errors.slice(0, 8).join('\n').slice(0, 1200));
await s.close(); process.exit(0);
