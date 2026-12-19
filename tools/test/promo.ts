// Promo screenshots → static/screen1..3.jpg (1280x720). Each scene is staged with the debug API, then the best of several frames is kept by eye.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const only = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const scene = async (name: string, setup: string, waitMs: number, n = 4, gap = 700) => {
  if (only && only !== name) return;
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${srv.port}/?nosw=1&autostart=1`); await page.waitForFunction(() => (window as any).wrecklight?.ready === true);
  await page.addStyleTag({ content: '.hintbox,.banner,.obj,.arrow,.toasts,.fps,.prompt,.bossmsg{display:none!important}' });
  await page.evaluate(setup); await page.waitForTimeout(waitMs);
  for (let i = 0; i < n; i++) { await page.screenshot({ path: `.cache/shots/promo_${name}_${i}.jpg`, type: 'jpeg', quality: 92 }); await page.waitForTimeout(gap); }
  await page.close(); console.log('scene', name, 'done');
};
const KIT = `const g=wrecklight.game,w=g.world; const up=(lv)=>{for(const p of w.players){const c=p.pl.char; c.level=lv; c.skills=['flaskfire','whirl','coil','shanty']; c.slots=['flaskfire','whirl','coil']; c.seen.rack=0; wrecklight.game.act('pickRack', p.pl.slot, ['cutlass','gaff','maul','cutlass'][p.pl.slot]); w.recalc(p); p.hp=p.maxHp;}}; w.flags.surge1=1; w.flags.town_intro=1; `;
await scene('surge', KIT + `w.story.stage='end'; w.story.complete=true; for(let i=1;i<11;i++) w.flags['sock'+i]=1; wrecklight.debug.zone('overworld', 62, 128.5); wrecklight.debug.addBot(); wrecklight.debug.addBot(); up(8); wrecklight.debug.god(1); g.bot.autoplay=true; g.bot.active=true; wrecklight.menu('stormbell', 6); 1`, 13000, 8, 1300);
await scene('undertow', KIT + `w.story.stage='ebb'; w.flags.long_ebb=1; w.flags.has_lamp=1; wrecklight.debug.zone('trench', 30, 24); wrecklight.debug.addBot(); up(9); wrecklight.debug.god(1); g.bot.autoplay=true; g.bot.active=true; 1`, 11000, 8, 1300);
await scene('candle', KIT + `w.story.stage='leads'; wrecklight.debug.tp(74, 47); w.dayT=0.6*840; w.timeFrozen=true; w.tideHold=0.3; w.tide=0.3; w.weatherTarget=()=>[0,0]; wrecklight.menu('pet','otter'); up(5); wrecklight.debug.god(1); for(let i=0;i<3;i++){const e=w.spawnEnemy(['scuttler','scuttler','gull'][i], 77+i*1.2, 50+i*0.8, {lvl:2}); e.ai.alert=1;} g.bot.autoplay=true; g.bot.active=true; const b=g.bot.ensure(g.locals[0].ent); b.goal=()=>({x:75,y:48,zone:'overworld',r:2}); 1`, 1600, 6, 600);
await scene('matron', KIT + `w.story.stage='leads'; w.flags.heart0=w.flags.heart1=w.flags.heart2=1; w.timeFrozen=true; w.dayT=0.3*840; wrecklight.debug.tp(165, 222); wrecklight.menu('pet','otter'); up(7); wrecklight.debug.god(1); g.bot.autoplay=true; g.bot.active=true; const b=g.bot.ensure(g.locals[0].ent); b.goal=()=>({x:170,y:226,zone:'overworld',r:1.5}); 1`, 11000, 6, 1500);
await browser.close(); srv.stop(true);
