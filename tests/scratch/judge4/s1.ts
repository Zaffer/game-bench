import { openGame } from '../../harness';
const DIR = '/tmp/claude-1000/s/884287991987/scratchpad/frozen4';
const OUT = '/home/james/CODE/game-bench-f52-v07/tests/scratch/judge4/';
const s = await openGame({ dir: DIR, viewport: { width: 1280, height: 720 } });
const shot = (n: string) => s.page.screenshot({ path: OUT + n + '.png' });
const brief = async () => { const o = await s.observe(); return JSON.stringify({ ph: o.phase, obj: o.objective, mk: o.objectiveMarker, p: o.players?.[0] && { hp: o.players[0].hp, st: o.players[0].stamina, x: o.players[0].x, y: o.players[0].y }, d: o.dialog, sc: o.screen, int: o.interact, log: o.log, t: o.time, ents: (o.entities || []).filter((e: any) => e.kind !== 'prop').map((e: any) => `${e.def}:${e.dist?.toFixed?.(1)}:${e.anim}`) }).slice(0, 900); };
await s.sleep(1500);
await shot('a1_title');
console.log('TITLE', await s.eval('JSON.stringify(window.gloamwick.ui.state())'));
await s.tap('Enter'); await s.sleep(1500);
console.log('after enter', await brief());
await shot('a2_afterstart');
// advance any intro dialogue with real keys
for (let i = 0; i < 14; i++) { const o = await s.observe(); if (o.phase === 'playing') break; console.log('  ui', (await s.eval('JSON.stringify(window.gloamwick.ui.state())') as string).slice(0, 400)); await s.tap(o.phase === 'menu' ? 'Escape' : 'Enter'); await s.sleep(700); }
console.log('playing?', await brief());
await shot('a3_first');
// measure fps
const fps = await s.eval(`new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0>2000)r(n/2);else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
console.log('fps', fps);
// walk west with real keys following marker dir
const dirKeys: any = { N: ['KeyW'], S: ['KeyS'], E: ['KeyD'], W: ['KeyA'], NE: ['KeyW', 'KeyD'], NW: ['KeyW', 'KeyA'], SE: ['KeyS', 'KeyD'], SW: ['KeyS', 'KeyA'] };
let fought = false;
for (let i = 0; i < 60; i++) {
  const o = await s.observe();
  if (o.phase !== 'playing') { console.log('  nonplay', o.phase, (await s.eval('JSON.stringify(window.gloamwick.ui.state())') as string).slice(0, 300)); await s.tap(o.phase === 'menu' ? 'Escape' : 'Enter'); await s.sleep(500); continue; }
  const hostile = (o.entities || []).filter((e: any) => e.hostile && e.dist < 7).sort((a: any, b: any) => a.dist - b.dist)[0];
  if (hostile) {
    if (!fought) { fought = true; await shot('a4_fight'); console.log('FIGHT', await brief()); }
    if (hostile.dist > 1.6) { // approach
      const ang = Math.atan2(hostile.dy, hostile.dx); // tiles; unknown mapping -> use dir word
      await s.hold(dirKeys[hostile.dir] || ['KeyA'], 250);
    } else if (hostile.anim === 'windup') { await s.tap('Space'); await s.sleep(250); }
    else { await s.tap('KeyK'); await s.sleep(180); }
    if (i % 10 === 0) console.log('  f', await brief());
    continue;
  }
  const d = o.objectiveMarker?.dir || 'W';
  let k = dirKeys[d];
  if (o.blocked?.[d]) { const alts: any = { W: ['NW', 'SW', 'N', 'S'], NW: ['W', 'N'], SW: ['W', 'S'], N: ['NW', 'NE'], S: ['SW', 'SE'], E: ['NE', 'SE'], NE: ['N', 'E'], SE: ['S', 'E'] }; const a = (alts[d] || []).find((x: string) => !o.blocked[x]); if (a) k = dirKeys[a]; }
  if (o.interact?.length) { console.log('  prompt', JSON.stringify(o.interact)); await s.hold('KeyE', 1400); }
  await s.hold(k, 600);
  if (i % 8 === 0) console.log(i, await brief());
  if (i === 20) await shot('a5_road');
}
await shot('a6_end');
console.log('END', await brief());
console.log('errors', JSON.stringify(s.errors).slice(0, 500));
await s.close();
