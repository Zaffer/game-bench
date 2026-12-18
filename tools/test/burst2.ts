// Mid-game combat burst: kit a level-5 character, drop next to a pack, mash a combo with real keys, grid the frames.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const a = process.argv.slice(2); const wc = a[0] ?? 'cutlass'; const foe = a[1] ?? 'w_deck';
const srv = serve(0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${srv.port}/?nosw=1&autostart=1&skipintro=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
await page.waitForTimeout(800);
await page.evaluate(`(()=>{const g=wrecklight.game,w=g.world;w.story.stage='leads';w.flags.town_intro=1;w.flags.surge1=1;const p=w.players[0];const c=p.pl.char;c.level=5;g.act('pickRack',0,'${wc}');wrecklight.debug.tp(120,150);for(const e of w.ents)if(e.k===2&&Math.hypot(e.x-120,e.y-150)<14)e.remove=true;for(let i=0;i<3;i++){const e=w.spawnEnemy('${foe}',122.2+i*0.9,149.2+i*1.1,{lvl:3});e.ai.alert=1;e.ai.tgt=p.id;}p.face=0;p.pl.aimX=1;p.pl.aimY=0;})()`);
await page.mouse.move(620, 300); await page.waitForTimeout(700);
const clip = { x: 300, y: 130, width: 360, height: 270 };
const files: string[] = [];
const snap = async (n: string) => { const f = `.cache/shots/b2_${n}.png`; await page.screenshot({ path: f, clip }); files.push(f); };
for (let k = 0; k < 3; k++) { await page.keyboard.press('KeyJ'); for (let i = 0; i < 4; i++) { await snap(`${k}${i}`); await page.waitForTimeout(30); } await page.waitForTimeout(140); }
await page.keyboard.down('KeyK'); await page.waitForTimeout(450); await snap('h0'); await page.keyboard.up('KeyK'); for (let i = 1; i < 6; i++) { await page.waitForTimeout(30); await snap('h' + i); }
console.log(JSON.stringify(await page.evaluate('(()=>{const s=wrecklight.state();return {hp:s.player.hp, n:s.nearby.filter(x=>x.hp!==undefined).slice(0,4).map(x=>[x.name||x.def,x.hp,x.state])}})()')).slice(0, 400));
await browser.close(); srv.stop(true);
const n = files.length; const cols = 6;
Bun.spawnSync(['ffmpeg', '-loglevel', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `xstack=inputs=${n}:layout=${files.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 270}`).join('|')}`, '.cache/shots/burst2.png']);
console.log('sheet .cache/shots/burst2.png');
