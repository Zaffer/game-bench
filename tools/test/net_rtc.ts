// Real WebRTC test through trystero (needs internet for signalling). Two separate browser contexts.
import { chromium } from 'playwright-core';
import { serve } from '../serve';
const srv = serve(0); const room = 'R' + Math.random().toString(36).slice(2, 6).toUpperCase();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio'] });
const mk = async (name: string, q: string) => { const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } }); const p = await ctx.newPage(); p.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning' || t.startsWith('[wrecklight]')) && !t.includes('404')) console.log(`[${name}]`, t.slice(0, 240)); }); p.on('pageerror', (e) => console.log(`[${name} pageerror]`, e.message)); await p.goto(`http://localhost:${srv.port}/?nosw=1&${q}`); await p.waitForFunction(() => (window as any).wrecklight?.ready === true, null, { timeout: 30000 }); return p; };
const A = await mk('host', `autostart=1&room=${room}`); await A.evaluate('wrecklight.game.hostOnline()');
const B = await mk('guest', ''); await B.evaluate(`wrecklight.game.joinOnline('${room}')`);
const st = (p: any) => p.evaluate('(()=>{const g=wrecklight.game;return {role:g.net.role,status:g.online.status,players:g.world.players.length,ents:g.world.ents.length,state:g.state}})()');
for (let i = 0; i < 12; i++) { await A.waitForTimeout(2500); const a = await st(A), b = await st(B); console.log(i, JSON.stringify(a), JSON.stringify(b)); if (b.role === 'client' && b.players >= 2) { console.log('WEBRTC CONNECTED'); break; } }
await browser.close(); srv.stop(true);
