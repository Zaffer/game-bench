// Trailer edit: lays the captured scenes (tools/trailer/capture.ts) end to end, renders captions with the game's own fonts,
// renders the soundtrack offline through the game's audio engine from each scene's logged audio calls, and encodes static/trailer.mp4.
// Usage: bun tools/trailer/capture.ts && bun tools/trailer/make.ts [--kbps 1050]
import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, writeFileSync, readFileSync, linkSync, existsSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';
const ROOT = join(import.meta.dir, '..', '..'); const OUT = join(ROOT, '.cache/trailer'); const SITE = join(OUT, 'site'); const FPS = 30;
const arg = (k: string, d: string) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);

// ---------------------------------------------------------------- the edit
type Cap = { html: string; cls?: string; at?: number; len?: number; fin?: number; fout?: number };   // at/len in seconds from the clip's start
type Clip = { scene?: string; from?: number; len: number; caps?: Cap[]; fadeIn?: number; fadeOut?: number; mood?: string; intensity?: number; sfx?: [number, string, any?][]; quiet?: boolean };
const G = (s: string) => `<b>${s}</b>`;
const EDIT: Clip[] = [
  { scene: 'light', from: 0, len: 165, fadeIn: 1.2, mood: 'title', caps: [{ html: `Your ship was lured onto the rocks<br>by ${G('a false light.')}`, cls: 'cap mid', at: 1.0, len: 4.2, fin: 0.7 }] },
  { scene: 'brig', from: 22, len: 146 },
  { len: 26, quiet: true, sfx: [[0, 'explode', { vol: 1.8 }], [0.03, 'break_wood', { vol: 1.7 }], [0.1, 'tide_turn', { vol: 1 }], [0.28, 'break_wood', { vol: 1.2, pitch: 0.8 }], [0.5, 'bell', { vol: 0.8, pitch: 0.62 }]], mood: 'none' },
  { scene: 'wake', from: 2, len: 112, fadeIn: 0.5, mood: 'ebb', caps: [{ html: `The town that lit it<br>just ${G('pulled you from the sea.')}`, at: 0.5, len: 3.0 }] },
  { scene: 'flats', from: 62, len: 140, caps: [{ html: `The tide is ${G('the clock.')}`, at: 0.3, len: 4.1 }] },
  { scene: 'fight', from: 10, len: 118, mood: 'combat', intensity: 0.7, caps: [{ html: `Win with ${G('reflexes.')} Or with ${G('your head.')}`, at: 0.3, len: 3.4 }] },
  { scene: 'surge', from: 0, len: 150, intensity: 1, caps: [{ html: `Hold the wall ${G('together.')}<br><small>1–4 players · couch or online</small>`, at: 0.3, len: 4.4 }] },
  { scene: 'matron', from: 30, len: 105, mood: 'boss', caps: [{ html: `Bosses that ${G('change the rules.')}`, at: 0.3, len: 6.9 }] },
  { scene: 'undertow', from: 150, len: 115 },
  { scene: 'town', from: 30, len: 88, mood: 'town', intensity: 0, caps: [{ html: `Then come home.<br>${G('Cook. Play cards. Feed the otter.')}`, at: 0.3, len: 5.2 }] },
  { scene: 'cards', from: 216, len: 84 },
  { scene: 'sail', from: 24, len: 78, mood: 'none', sfx: [[0.05, 'story_sting', { vol: 1 }]] },
  { len: 64, quiet: true, sfx: [[0.15, 'bell', { vol: 0.7, pitch: 0.7 }]], caps: [{ html: `Warn her. Or ${G('wreck her.')}`, cls: 'cap big', at: 0.15, len: 1.85, fin: 0.25, fout: 0.3 }] },
  { scene: 'end', from: 0, len: 255, fadeIn: 0.8, fadeOut: 1.3, mood: 'ending', sfx: [[0.9, 'bell', { vol: 0.9 }]], caps: [
    { html: `WRECKLIGHT<small>CHAPTER ONE · THE FALSE LIGHT</small>`, cls: 'logo2', at: 0.9, len: 7.6, fin: 0.9, fout: 1.0 },
    { html: `A co-op tidal action RPG · 1–4 players · plays in your browser`, cls: 'cap foot', at: 3.0, len: 5.5, fin: 0.6, fout: 1.0 }] },
];
const VOLS: [number, number, number] = [0.9, 0.85, 0.62];   // master, music, effects: the music carries a trailer

// ---------------------------------------------------------------- timeline
let f0 = 0; const T: { c: Clip; start: number }[] = []; for (const c of EDIT) { T.push({ c, start: f0 }); f0 += c.len; }
const total = f0; const secs = total / FPS; console.log(`trailer: ${total} frames, ${secs.toFixed(1)} s`);
const seq = join(OUT, 'seq'); rmSync(seq, { recursive: true, force: true }); mkdirSync(seq, { recursive: true });
const black = join(OUT, 'black.jpg'); Bun.spawnSync(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x05080f:s=1280x720', '-frames:v', '1', '-q:v', '2', black]);
for (const { c, start } of T) for (let i = 0; i < c.len; i++) {
  const src = c.scene ? join(OUT, c.scene, String(c.from! + i).padStart(5, '0') + '.jpg') : black;
  if (!existsSync(src)) { console.error('missing frame', src); process.exit(1); }
  linkSync(src, join(seq, String(start + i).padStart(5, '0') + '.jpg'));
}

// ---------------------------------------------------------------- captions and soundtrack, both made in the browser
const ab = await Bun.build({ entrypoints: [join(ROOT, 'tools/trailer/audio_entry.ts')], outdir: OUT, naming: 'audio_page.js', target: 'browser', format: 'esm' });
if (!ab.success) { for (const l of ab.logs) console.error(l); process.exit(1); }
const CSS = `html,body{background:transparent!important;margin:0;width:1280px;height:720px;overflow:hidden}
.o{position:absolute;inset:0;font-family:"Silk";text-transform:uppercase;color:#e8dcc0;-webkit-font-smoothing:none}
.o b{font-weight:400;color:#f2c14e}
.cap{display:flex;align-items:flex-end;justify-content:center;text-align:center;padding:0 90px 58px;font-size:30px;line-height:1.5;letter-spacing:4px;text-shadow:3px 3px 0 #000,0 0 14px #000,0 0 30px rgba(0,0,0,.9);background:linear-gradient(180deg,rgba(5,8,15,0) 62%,rgba(5,8,15,.82) 100%)}
.cap small{font-size:20px;letter-spacing:3px;color:#9fd9d0}
.cap.mid{padding-bottom:86px;font-size:32px;background:linear-gradient(180deg,rgba(5,8,15,0) 55%,rgba(5,8,15,.7) 100%)}
.cap.big{align-items:center;padding:0;font-size:54px;letter-spacing:8px;background:none;text-shadow:0 5px 0 #000}
.cap.big b{text-shadow:0 5px 0 #5a3a12}
.cap.foot{padding:0 30px 40px;font-size:19px;letter-spacing:3px;white-space:nowrap;background:linear-gradient(180deg,rgba(5,8,15,0) 72%,rgba(5,8,15,.8) 100%)}
.logo2{left:340px;top:40px;inset:auto;position:absolute;font-size:112px;letter-spacing:14px;color:#f2c14e;line-height:1;text-shadow:0 6px 0 #5a3a12,0 0 48px #000,0 0 18px rgba(0,0,0,.8);white-space:nowrap}
.logo2 small{display:block;font-size:26px;letter-spacing:9px;color:#e8dcc0;text-shadow:3px 3px 0 #000;margin-top:14px;padding-left:6px}
.blk{background:#05080f}`;
const srv = Bun.serve({ port: 0, async fetch(req) {
  const p = decodeURIComponent(new URL(req.url).pathname);
  if (p === '/cap.html') return new Response(`<!DOCTYPE html><html><head><link rel="stylesheet" href="game.css"><style>${CSS}</style></head><body><div id="o"></div></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (p === '/audio.html') return new Response(`<!DOCTYPE html><html><body><script type="module" src="audio_page.js"></script></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (p === '/audio_page.js') return new Response(Bun.file(join(OUT, 'audio_page.js')));
  const f = Bun.file(join(SITE, normalize(p))); return (await f.exists()) ? new Response(f) : new Response('not found', { status: 404 });
} });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
// overlays: every caption, and black cards for the fades
type Ov = { png: string; start: number; len: number; fin: number; fout: number };
const ovs: Ov[] = []; const capDir = join(OUT, 'caps'); rmSync(capDir, { recursive: true, force: true }); mkdirSync(capDir, { recursive: true });
{
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); await page.goto(`http://localhost:${srv.port}/cap.html`);
  await page.evaluate(`Promise.all([document.fonts.load('40px Silk'), document.fonts.load('40px Pix'), document.fonts.ready])`);
  let n = 0; const shot = async (cls: string, html: string) => { const png = join(capDir, `c${n++}.png`); await page.evaluate(([c, h]) => { document.getElementById('o')!.innerHTML = `<div class="o ${c.includes('logo2') ? '' : ''}${c}">${h}</div>`; }, [cls, html]); await page.screenshot({ path: png, omitBackground: true }); return png; };
  const blk = await shot('blk', '');
  for (const { c, start } of T) {
    const s0 = start / FPS, d = c.len / FPS;
    for (const cap of c.caps ?? []) { const cls = cap.cls ?? 'cap'; ovs.push({ png: await shot(cls.includes('logo2') ? cls : cls, cls.includes('logo2') ? cap.html : `<div>${cap.html}</div>`), start: s0 + (cap.at ?? 0), len: cap.len ?? d - (cap.at ?? 0), fin: cap.fin ?? 0.35, fout: cap.fout ?? 0.35 }); }
    if (c.fadeIn) ovs.push({ png: blk, start: s0, len: c.fadeIn, fin: 0, fout: c.fadeIn });
    if (c.fadeOut) ovs.push({ png: blk, start: s0 + d - c.fadeOut, len: c.fadeOut + 0.2, fin: c.fadeOut, fout: 0 });
  }
  await page.close();
}
// soundtrack: each scene's own effects and ambience where its frames are used; the music follows the edit
{
  const ev: [number, string, any[]][] = []; let mood = 'none';
  const CALM = { sea: 0.25, wind: 0.2, night: 1, rain: 0, indoor: false };
  for (const { c, start } of T) {
    const s0 = start / FPS, d = c.len / FPS;
    if (c.mood !== undefined && c.mood !== mood) { mood = c.mood; ev.push([Math.max(0, s0 - 0.25), 'setMood', [mood]]); }
    if (c.intensity !== undefined) ev.push([s0, 'setIntensity', [c.intensity]]);
    for (const s of c.sfx ?? []) ev.push([s0 + s[0], 'play', s[2] ? [s[1], s[2]] : [s[1]]]);
    if (c.quiet || !c.scene) { ev.push([s0, 'setAmbience', [CALM]]); continue; }
    const log: [number, string, any[]][] = JSON.parse(readFileSync(join(OUT, c.scene, 'audio.json'), 'utf8'));
    const a = c.from! * 1000 / FPS, b = (c.from! + c.len) * 1000 / FPS;
    let amb: any = null; for (const e of log) if (e[1] === 'setAmbience' && e[0] < a) amb = e[2];
    if (amb) ev.push([s0, 'setAmbience', amb]);
    for (const e of log) { if (e[0] < a || e[0] >= b) continue; if (e[1] === 'play' || e[1] === 'setAmbience') ev.push([s0 + (e[0] - a) / 1000, e[1], e[2]]); }
  }
  ev.push([secs - 1.6, 'setMood', ['none']]);
  ev.sort((x, y) => x[0] - y[0]);
  const page = await browser.newPage(); page.on('pageerror', (e) => console.log('[audio] pageerror', e.message));
  await page.goto(`http://localhost:${srv.port}/audio.html`); await page.waitForFunction(() => (window as any).READY === true);
  const r: any = await page.evaluate(([t, e, v]) => (window as any).renderTrack(t, e, v), [secs + 0.1, ev, VOLS] as const);
  writeFileSync(join(OUT, 'audio.wav'), Buffer.from(r.wav, 'base64')); console.log(`soundtrack: ${ev.length} events (${r.applied} applied), peak ${r.peak.toFixed(2)}`);
  await page.close();
}
await browser.close(); srv.stop(true);

// ---------------------------------------------------------------- encode
const kbps = +arg('--kbps', '1000'); const dst = arg('--out', join(ROOT, 'static/trailer.mp4'));
const inputs: string[] = ['-framerate', String(FPS), '-i', join(seq, '%05d.jpg'), '-i', join(OUT, 'audio.wav')];
let graph = `[0:v]format=gbrp[b0]`; let cur = 'b0';
ovs.forEach((o, i) => {
  inputs.push('-loop', '1', '-framerate', String(FPS), '-t', o.len.toFixed(3), '-i', o.png);
  const fx = [`format=rgba`]; if (o.fin > 0) fx.push(`fade=t=in:st=0:d=${o.fin}:alpha=1`); if (o.fout > 0) fx.push(`fade=t=out:st=${(o.len - o.fout).toFixed(3)}:d=${o.fout}:alpha=1`); fx.push(`setpts=PTS-STARTPTS+${o.start.toFixed(3)}/TB`);
  graph += `;[${i + 2}:v]${fx.join(',')}[o${i}];[${cur}][o${i}]overlay=eof_action=pass:enable='between(t,${o.start.toFixed(3)},${(o.start + o.len).toFixed(3)})'[b${i + 1}]`; cur = `b${i + 1}`;
});
graph += `;[${cur}]zscale=matrix=709:range=limited:dither=error_diffusion,format=yuv420p[v]`; const graphA = graph + `;[1:a]volume=4dB,alimiter=limit=0.7:attack=4:release=60:level=disabled,afade=t=in:st=0:d=0.4,afade=t=out:st=${(secs - 1.3).toFixed(2)}:d=1.3[a]`;
const common = (g: string) => ['-filter_complex', g, '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryslow', '-profile:v', 'high', '-b:v', `${kbps}k`, '-maxrate', `${Math.round(kbps * 2.2)}k`, '-bufsize', `${kbps * 4}k`, '-g', '150', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), '-t', secs.toFixed(3), '-passlogfile', join(OUT, 'x264pass')];
const run = (a: string[]) => { const p = Bun.spawnSync(['ffmpeg', '-loglevel', 'error', '-y', ...a]); if (p.exitCode !== 0) { console.error(p.stderr.toString().slice(-3000)); process.exit(1); } };
run([...inputs, ...common(graph), '-pass', '1', '-an', '-f', 'null', '/dev/null']);
run([...inputs, ...common(graphA), '-pass', '2', '-map', '[a]', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', dst]);
console.log(`→ ${dst}  ${(statSync(dst).size / 1e6).toFixed(2)} MB`);
