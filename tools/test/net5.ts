// Online staged scene: the host starts a blocking scene; the guest sees it letterboxed and can skip it for everyone.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const room = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } }); let errors = 0;
const mk = async (name: string, q: string) => { const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'error') { errors++; console.log(`[${name}]`, m.text().slice(0, 200)); } }); p.on('pageerror', (e) => { errors++; console.log(`[${name}] PAGEERROR`, e.message); }); await p.goto(`http://localhost:${srv.port}/?nosw=1&net=bc&skipintro=1&${q}`); await p.waitForFunction(() => (window as any).wrecklight?.ready === true); return p; };
const A = await mk('host', `autostart=1&room=${room}`); await A.evaluate('wrecklight.game.hostOnline()'); await A.waitForTimeout(500);
const B = await mk('guest', ''); await B.evaluate(`wrecklight.game.joinOnline('${room}')`); await B.waitForTimeout(2500);
await A.evaluate(`wrecklight.game.world.story.say('nettest', [['hale', 'First line of a staged scene, long enough to take a while to type out.'], ['you', 'Second line.'], ['hale', 'Third line.']])`);
await B.waitForTimeout(900);
const g1 = await B.evaluate('({cine: document.body.classList.contains("cine"), q: wrecklight.game.ui.sceneQ.length, text: document.querySelector(".scene .tx")?.textContent})');
const h1 = await A.evaluate('({cine: wrecklight.game.world.cine > 0, tick: wrecklight.game.world.tick})'); await A.waitForTimeout(500); const h2 = await A.evaluate('wrecklight.game.world.tick');
console.log('guest sees', JSON.stringify(g1), '| host frozen', h1.cine, h2 === h1.tick);
console.log("guest menu before skip:", await B.evaluate("wrecklight.game.ui.menu && wrecklight.game.ui.menu.name"), "host menu:", await A.evaluate("wrecklight.game.ui.menu && wrecklight.game.ui.menu.name")); await B.bringToFront(); for (let i = 0; i < 8; i++) { await B.keyboard.press('KeyE'); await B.waitForTimeout(180); }
await B.waitForTimeout(900);
console.log('guest state', JSON.stringify(await B.evaluate('({q: wrecklight.game.ui.sceneQ.length, t: wrecklight.game.ui.sceneT, cineOn: wrecklight.game.ui.cineOn, act: wrecklight.game.ui.sceneActive, held: wrecklight.game.input.kbm.held, locals: wrecklight.game.locals.length})')));
await B.waitForTimeout(1800); // the host page is in the background here and throttled: give it time to hear the skips
console.log('after guest skips: host cine', await A.evaluate('wrecklight.game.world.cine > 0'), 'guest cine class', await B.evaluate('document.body.classList.contains("cine")'), 'errors', errors);
await browser.close(); srv.stop(true);
