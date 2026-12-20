// Session 2: menus on the title, then real-time keyboard play up the road (no step-lock).
import { open, brief, type J } from './lib';
const j = await open({});
await j.sleep(1000);
console.log('TITLE', (await j.ui()).text);
async function focus(re: RegExp) { for (let i = 0; i < 10 && !re.test((await j.ui()).focused ?? ''); i++) { await j.tap('ArrowDown'); await j.sleep(120); } return (await j.ui()).focused; }
console.log('focus', await focus(/How to Play/));
await j.tap('Enter'); await j.sleep(600); await j.shot('02_howto');
console.log('HOWTO', JSON.stringify(await j.ui()));
await j.tap('ArrowRight'); await j.sleep(300); await j.shot('02_howto2'); console.log('HOWTO2', (await j.ui()).text);
await j.tap('Enter'); await j.sleep(300); await j.shot('02_howto3'); console.log('HOWTO3', (await j.ui()).text);
for (let i = 0; i < 4 && (await j.ui()).screen !== 'title'; i++) { await j.tap('Escape'); await j.sleep(300); }
console.log('focus', await focus(/Settings/));
await j.tap('Enter'); await j.sleep(600); await j.shot('02_settings');
for (let i = 0; i < 4 && (await j.ui()).screen !== 'title'; i++) { await j.tap('Escape'); await j.sleep(300); }
console.log('focus', await focus(/Play Together/));
await j.tap('Enter'); await j.sleep(600); await j.shot('02_together'); console.log('TOGETHER', (await j.ui()).text);
for (let i = 0; i < 4 && (await j.ui()).screen !== 'title'; i++) { await j.tap('Escape'); await j.sleep(300); }
console.log('focus', await focus(/New Game/));
await j.tap('Enter'); await j.sleep(600); await j.shot('02_newgame_confirm'); console.log('CONFIRM', JSON.stringify(await j.ui()));
await j.tap('Enter'); await j.sleep(500);
console.log('focus', await focus(/Continue/));
await j.tap('Enter'); await j.sleep(1800);
console.log('after start', JSON.stringify(await j.ui()).slice(0, 400));

// ---- real-time control loop ----
const held = new Set<string>();
async function setKeys(want: string[]) {
  for (const k of [...held]) if (!want.includes(k)) { await j.page.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await j.page.keyboard.down(k); held.add(k); }
}
function keysFor(dx: number, dy: number): string[] {
  const sx = dx - dy, sy = dx + dy; const k: string[] = [];
  const m = Math.hypot(sx, sy) || 1;
  if (sx / m > 0.38) k.push('KeyD'); if (sx / m < -0.38) k.push('KeyA');
  if (sy / m > 0.38) k.push('KeyS'); if (sy / m < -0.38) k.push('KeyW');
  return k;
}
// 1. responsiveness: press W, measure time to first movement
{
  const a = await j.obs(); const t0 = Date.now();
  await j.page.keyboard.down('KeyW');
  let moved = -1;
  for (let i = 0; i < 30; i++) { const o = await j.obs(); if (Math.hypot(o.players[0].x - a.players[0].x, o.players[0].y - a.players[0].y) > 0.02) { moved = Date.now() - t0; break; } await j.sleep(8); }
  await j.sleep(1000); const b = await j.obs(); await j.page.keyboard.up('KeyW');
  console.log('move latency ms', moved, 'speed tiles/s', Math.hypot(b.players[0].x - a.players[0].x, b.players[0].y - a.players[0].y) / ((Date.now() - t0) / 1000));
  // attack timing
  const seq: string[] = []; const t1 = Date.now(); await j.page.keyboard.down('KeyK'); await j.sleep(50); await j.page.keyboard.up('KeyK');
  for (let i = 0; i < 40; i++) { const o = await j.obs(); seq.push(`${Date.now() - t1}:${o.players[0].anim}`); await j.sleep(20); }
  console.log('attack anim', seq.filter((s, i) => i === 0 || s.split(':')[1] !== seq[i - 1].split(':')[1]).join(' '));
  await j.shot('02_attack_idle');
  const seq2: string[] = []; const t2 = Date.now(); await j.page.keyboard.down('KeyD'); await j.tap('Space');
  for (let i = 0; i < 40; i++) { const o = await j.obs(); seq2.push(`${Date.now() - t2}:${o.players[0].anim}:${o.players[0].stamina}`); if (i === 4) await j.shot('02_dodge'); await j.sleep(20); }
  await j.page.keyboard.up('KeyD');
  console.log('dodge anim', seq2.filter((s, i) => i === 0 || s.split(':')[1] !== seq2[i - 1].split(':')[1]).join(' '));
  // combo
  for (let i = 0; i < 3; i++) { await j.tap('KeyK'); await j.sleep(230); if (i === 1) await j.shot('02_combo2'); }
  await j.shot('02_combo3'); await j.sleep(500);
  await j.tap('KeyF'); await j.sleep(500); await j.shot('02_lantern_shut'); console.log('lantern', (await j.obs()).players[0].lantern); await j.tap('KeyF'); await j.sleep(300);
}
// 2. walk to the waylamp and beyond, fighting reactively
let lastShot = 0, shots = 0, fights = 0, hurtSeen = 0, lastHp = 110; const seenDefs = new Set<string>(); const logs = new Set<string>();
const tEnd = Date.now() + 75000;
while (Date.now() < tEnd) {
  const o = await j.obs();
  if (!o || !o.players) { await j.sleep(100); continue; }
  for (const l of o.log ?? []) if (!logs.has(l.text)) { logs.add(l.text); console.log('LOG', l.kind, l.text); }
  const p = o.players[0];
  if (p.hp < lastHp) { hurtSeen++; console.log('HURT', lastHp, '->', p.hp); if (shots < 14) { await j.shot('02_hurt_' + hurtSeen); shots++; } } lastHp = p.hp;
  if (o.phase === 'dialog') { console.log('DIALOG', JSON.stringify(o.dialog)); await setKeys([]); await j.shot('02_dialog_' + Date.now() % 100000); await j.tap('KeyE'); await j.sleep(500); continue; }
  if (o.phase !== 'playing') { console.log('PHASE', o.phase, JSON.stringify(await j.ui()).slice(0, 500)); await setKeys([]); await j.shot('02_phase_' + o.phase); await j.sleep(1500); if (o.phase === 'downed') { await j.hold('KeyE', 1500); } continue; }
  const foes = (o.entities ?? []).filter((e: any) => e.hostile).sort((a: any, b: any) => a.dist - b.dist);
  for (const e of o.entities ?? []) if (!seenDefs.has(e.kind + ':' + e.def)) { seenDefs.add(e.kind + ':' + e.def); console.log('SEEN', JSON.stringify(e)); }
  const pr = o.interact?.[0];
  if (foes.length) {
    const f = foes[0];
    if (Date.now() - lastShot > 1500 && shots < 14) { lastShot = Date.now(); shots++; fights++; await j.shot('02_fight_' + fights); console.log('FIGHT', brief(o).slice(0, 500)); }
    if (f.anim === 'windup' && f.dist < 2.6) { await setKeys(keysFor(-f.dx, -f.dy)); await j.tap('Space'); await j.sleep(120); }
    else if (f.dist < 1.5) { await setKeys(keysFor(f.dx, f.dy)); await j.sleep(30); await setKeys([]); await j.tap('KeyK'); await j.sleep(120); }
    else await setKeys(keysFor(f.dx, f.dy));
  } else if (pr && /kindle|light|open|rest|read|take|pick/i.test(pr.text)) {
    await setKeys([]); console.log('PROMPT', JSON.stringify(o.interact)); await j.shot('02_prompt_' + (shots++));
    await j.hold('KeyE', 1600); await j.sleep(600); await j.shot('02_prompt_after_' + shots);
    console.log('after prompt', brief(await j.obs()).slice(0, 600));
  } else {
    const lamp = (o.entities ?? []).find((e: any) => e.def === 'waylamp' && e.dist > 1.2 && !logs.has('lampdone'));
    if (lamp && lamp.dist < 1.6) logs.add('lampdone');
    if (lamp) await setKeys(keysFor(lamp.dx, lamp.dy)); else await setKeys(['KeyW']);
    if (Date.now() - lastShot > 9000 && shots < 14) { lastShot = Date.now(); shots++; await j.shot('02_walk_' + shots); console.log('WALK', brief(o).slice(0, 500)); }
  }
  await j.sleep(50);
}
await setKeys([]);
await j.shot('02_end');
console.log('END', brief(await j.obs()));
console.log('perf', await j.ev(`new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;if(performance.now()-t<1000)requestAnimationFrame(f);else r(n)};requestAnimationFrame(f)})`), 'fps');
await j.close();
