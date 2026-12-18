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
const KIT = `const g=wrecklight.game,w=g.world; const kit=(p,wc,lv)=>{const c=p.pl.char; c.level=lv; c.seen.rack=0; g.act?0:0; wrecklight.game.world.flags.surge1=1;}; `;
await scene('surge', KIT + `w.story.stage='leads'; w.flags.surge1=1; w.flags.town_intro=1; for(let i=1;i<11;i++) w.flags['sock'+i]=1; w.story.complete=true; wrecklight.debug.zone('overworld', 64, 128.5); wrecklight.debug.addBot(); wrecklight.debug.addBot(); for(const p of w.players){p.pl.char.level=7; p.pl.char.skills=['flaskfire','whirl','coil','shanty']; p.pl.char.slots=['flaskfire','whirl','coil'];} wrecklight.menu('duel'); w.ents.filter(e=>e.def==='duelist').forEach(e=>e.remove=true); for(const p of w.players){ w.recalc(p); p.hp=p.maxHp;} g.bot.autoplay=true; g.bot.active=true; w.story.stage='end'; wrecklight.menu('stormbell', 3); wrecklight.debug.god(1); 1`, 16000, 6, 1500);
await scene('boneyard', KIT + `w.story.stage='leads'; w.flags.surge1=1; w.flags.town_intro=1; w.timeFrozen=true; w.dayT=0.2*600; wrecklight.debug.tp(183, 70); wrecklight.menu('pet','otter'); for(const p of w.players){const c=p.pl.char; c.level=6; c.skills=['flaskfire','whirl','coil']; c.slots=['flaskfire','whirl','coil']; w.recalc(p); p.hp=p.maxHp;} wrecklight.debug.god(1); g.bot.autoplay=true; g.bot.active=true; const b=g.bot.ensure(g.locals[0].ent); b.goal=()=>({x:188,y:64,zone:'overworld',r:2}); 1`, 5000, 6, 1200);
await scene('matron', KIT + `w.story.stage='leads'; w.flags.surge1=1; w.flags.town_intro=1; w.flags.heart0=w.flags.heart1=w.flags.heart2=1; w.timeFrozen=true; w.dayT=0.3*600; wrecklight.debug.tp(163, 220); wrecklight.debug.addBot(); for(const p of w.players){const c=p.pl.char; c.level=7; c.skills=['flaskfire','whirl','coil']; c.slots=['flaskfire','whirl','coil']; w.recalc(p); p.hp=p.maxHp;} wrecklight.debug.god(1); g.bot.autoplay=true; g.bot.active=true; const b=g.bot.ensure(g.locals[0].ent); b.goal=()=>({x:168,y:224,zone:'overworld',r:2}); 1`, 7000, 6, 1500);
await scene('trench', KIT + `w.story.stage='ebb'; w.flags.surge1=1; w.flags.long_ebb=1; w.flags.has_lamp=1; wrecklight.debug.zone('trench', 30, 24); wrecklight.debug.addBot(); for(const p of w.players){const c=p.pl.char; c.level=9; c.skills=['flaskfire','whirl','coil']; c.slots=['flaskfire','whirl','coil']; w.recalc(p); p.hp=p.maxHp;} wrecklight.debug.god(1); g.bot.autoplay=true; g.bot.active=true; 1`, 9000, 6, 1500);
await scene('town', KIT + `w.story.stage='leads'; w.flags.surge1=1; w.flags.town_intro=1; w.timeFrozen=true; w.dayT=0.56*600; w.tide=0.5; w.tideHold=0.5; wrecklight.debug.zone('overworld', 42, 127); wrecklight.menu('pet','otter'); 1`, 2500, 2, 500);
await browser.close(); srv.stop(true);
