// Session 12: real-time, real key + mouse events. Feel check in an actual fight.
import { open, brief } from './lib';
const j = await open({});
await j.sleep(800); await j.tap('Enter'); await j.sleep(1800);
let o = await j.obs(); console.log('START', brief(o).slice(0, 500), 'stepLock', o.stepLock);
await j.shot('12_start');
const fps = async () => j.ev(`new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;if(performance.now()-t<1000)requestAnimationFrame(f);else r(n)};requestAnimationFrame(f)})`);
console.log('fps idle', await fps());
// screen position of an entity (2:1 iso guess): measure by aiming the mouse and firing Cinder Bolt
const foe = (o.entities ?? []).find((e: any) => e.hostile);
const toScreen = (dx: number, dy: number) => ({ x: 640 + (dx - dy) * 32, y: 345 + (dx + dy) * 16 });
if (foe) { const s = toScreen(foe.dx, foe.dy); await j.page.mouse.move(s.x, s.y - 20); await j.sleep(100);
  await j.tap('Digit2'); for (let i = 0; i < 6; i++) { await j.sleep(90); await j.shot('12_bolt' + i); const q = await j.obs(); const f2 = (q.entities ?? []).find((e: any) => e.id === foe.id); if (i % 2 === 0) console.log('  bolt', i, JSON.stringify(f2), 'flame', q.players[0].flame, (q.entities ?? []).filter((e: any) => e.kind === 'proj').length); }
  await j.tap('Digit1'); await j.sleep(150); await j.shot('12_flare'); await j.sleep(300); }
// heavy charge + block
await j.page.mouse.down({ button: 'right' }); await j.sleep(700); await j.shot('12_heavy_charge'); console.log('charging anim', (await j.obs()).players[0].anim); await j.page.mouse.up({ button: 'right' }); await j.sleep(120); await j.shot('12_heavy_release'); await j.sleep(500);
await j.page.keyboard.down('ShiftLeft'); await j.sleep(300); await j.shot('12_block'); console.log('block anim', (await j.obs()).players[0].anim, 'stam', (await j.obs()).players[0].stamina); await j.page.keyboard.up('ShiftLeft');
await j.page.mouse.down(); await j.sleep(40); await j.page.mouse.up(); await j.sleep(90); await j.shot('12_swing');
// roam + fight with real keys
const held = new Set<string>();
async function setKeys(want: string[]) { for (const k of [...held]) if (!want.includes(k)) { await j.page.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await j.page.keyboard.down(k); held.add(k); } }
function keysFor(dx: number, dy: number): string[] { const sx = dx - dy, sy = dx + dy; const k: string[] = []; const m = Math.hypot(sx, sy) || 1; if (sx / m > 0.38) k.push('KeyD'); if (sx / m < -0.38) k.push('KeyA'); if (sy / m > 0.38) k.push('KeyS'); if (sy / m < -0.38) k.push('KeyW'); return k; }
let lastHp = o.players[0].hp, shots = 0, lastShot = 0, hurt = 0, kills = 0, lastPos = [0, 0], stuckT = 0, veer = 0; const logs = new Set<string>(); const T = Date.now(); let fightFps: number[] = [];
const target = [121, 176];
while (Date.now() - T < 85000) {
  o = await j.obs(); if (!o?.players) { await j.sleep(100); continue; }
  for (const l of o.log ?? []) if (!logs.has(l.text)) { logs.add(l.text); console.log('LOG', l.kind, l.text); }
  const p = o.players[0];
  if (p.hp < lastHp) { hurt++; console.log(`HURT ${lastHp}->${p.hp} anim=${p.anim}`); if (shots < 16) { shots++; await j.shot('12_hurt' + hurt); } } lastHp = p.hp;
  if (o.phase !== 'playing') { await setKeys([]); console.log('PHASE', o.phase, (await j.ui()).text.slice(0, 300)); await j.shot('12_phase_' + o.phase + shots++); if (o.phase === 'downed') { await j.hold('KeyE', 2500); await j.sleep(3000); } else { await j.tap('KeyE'); await j.sleep(400); } continue; }
  const foes = (o.entities ?? []).filter((e: any) => e.hostile && e.kind === 'mob').sort((a: any, b: any) => a.dist - b.dist);
  const f = foes[0];
  if (f && f.dist < 7 && !(f.def === 'mourner' && Math.abs(f.dx + 3.7) < 0.4 && Date.now() - T < 4000)) {
    const s = toScreen(f.dx, f.dy); await j.page.mouse.move(s.x, s.y - 16);
    if (Date.now() - lastShot > 1200 && shots < 16) { lastShot = Date.now(); shots++; await j.shot('12_fight' + shots); console.log('FIGHT', foes.map((e: any) => `${e.def}/${e.anim}@${e.dist}`).join(' '), 'hp', p.hp, 'st', p.stamina); }
    if (f.anim === 'windup' && f.dist < 2.8) { await setKeys(keysFor(-f.dy, f.dx)); await j.tap('Space'); await j.sleep(100); }
    else if (f.dist < 1.7) { await setKeys([]); await j.page.mouse.down(); await j.sleep(30); await j.page.mouse.up(); await j.sleep(110); }
    else await setKeys(keysFor(f.dx, f.dy));
  } else {
    let dx = target[0] - p.x, dy = target[1] - p.y;
    if (Math.hypot(p.x - lastPos[0], p.y - lastPos[1]) < 0.05) { stuckT++; if (stuckT > 6) { veer = (veer + 1) % 4; stuckT = 0; } } else stuckT = 0; lastPos = [p.x, p.y];
    if (veer) { const a = [0, Math.PI / 2, -Math.PI / 2, Math.PI * 0.8][veer]; const c = Math.cos(a), s2 = Math.sin(a); [dx, dy] = [dx * c - dy * s2, dx * s2 + dy * c]; }
    await setKeys(keysFor(dx, dy));
    if (Date.now() - lastShot > 12000 && shots < 16) { lastShot = Date.now(); shots++; await j.shot('12_walk' + shots); console.log('WALK', brief(o).slice(0, 300)); }
  }
  await j.sleep(45);
}
await setKeys([]);
console.log('fps end', await fps(), 'hurt', hurt);
await j.tap('Escape'); await j.sleep(500); await j.shot('12_pause'); console.log('PAUSE', (await j.ui()).text.slice(0, 300));
for (let i = 0; i < 8 && !/Save and Quit/.test((await j.ui()).focused ?? ''); i++) { await j.tap('ArrowDown'); await j.sleep(120); }
await j.tap('Enter'); await j.sleep(1200); await j.shot('12_after_quit'); console.log('AFTER QUIT', JSON.stringify(await j.ui()).slice(0, 400));
await j.close();
