import * as THREE from 'three/webgpu';
import { Gfx, PU } from './gfx/renderer.js';
import { initMaterials } from './gfx/materials.js';
import { AudioEngine } from './core/audio.js';
import { Input } from './core/input.js';
import { loadSave, loadSettings, store, storeSettings } from './core/save.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Game } from './game/game.js';
import { paperMap } from './ui/map.js';
import { MISSIONS } from './missions/index.js';
import { RANGE } from './missions/range.js';
import { SUPPORT_ORDER } from './game/weapons.js';
import { ENDLESS, GAUNTLET } from './missions/endless.js';
import { diorama } from './game/diorama.js';
import { tally } from './game/record.js';
import { Session, newCode } from './net/session.js';
import { PERKS } from './game/weapons.js';
import { clamp, damp } from './core/util.js';

const $ = (s) => document.querySelector(s), qs = new URLSearchParams(location.search);
const boot = (k, t) => { $('#boot-bar s').style.transform = `scaleX(${k})`; if (t) $('#boot-txt').textContent = t; };

class App {
  constructor() { this.settings = loadSettings(); this.save = loadSave(); this.state = 'boot'; this.game = null; this.missions = MISSIONS; this.endless = ENDLESS; this.gauntlet = GAUNTLET; this.range = RANGE; this.room = null; }
  async start() {
    if (!navigator.gpu || !(await navigator.gpu.requestAdapter().catch(() => null))) { if (!(await navigator.gpu?.requestAdapter().catch(() => null))) return this.noGpu(); }
    if (qs.has('q')) this.settings.quality = +qs.get('q');
    this.gfx = new Gfx(this.settings); this.audio = new AudioEngine(this.settings); boot(0.1, 'Starting the GPU'); await this.gfx.init($('#view')); if (!this.gfx.webgpu) return this.noGpu(); initMaterials(); this.input = new Input(this.gfx.r.domElement, this.settings); this.input.touchActive = matchMedia('(pointer:coarse)').matches; this.input.onBlur = () => { if (this.state === 'play' && !this.noBlurPause && !this.room) this.pause(); };
    await document.fonts.ready.catch(() => {}); this.hud = new Hud(this); this.menu = new Menu(this); boot(0.2, 'Loading live ammunition'); await this.audio.init((k) => boot(0.2 + k * 0.4)); boot(0.65, 'Digging in'); const wake = () => { this.audio.resume(); if (this.state === 'menu' && !this.audio.music.on) this.audio.music.start('menu'); }; for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake);
    this.last = performance.now(); this.ft = 16; this.gfx.r.setAnimationLoop((t) => this.frame(t)); await this.toTitle(true); boot(1); this.heartbeat(); if (qs.has('join')) this.menu.join(qs.get('join')); $('#boot').classList.add('gone'); setTimeout(() => $('#boot').remove(), 700); window.__ready = true;
  }
  noGpu() { $('#boot').innerHTML = `<div class="boot-in nogpu"><b>DANGER CLOSE</b><p>This game renders with WebGPU, and this browser has not offered one. Current Chrome or Edge on desktop works, as does Safari 26. If you are on Linux, WebGPU may need switching on in chrome://flags.</p><a href="/">Back to site</a></div>`; window.__ready = 'nogpu'; }
  // Black curtain between scenes, so level builds never show half-finished.
  async swap(fn) { this.busy = true; await this.fade(0, 0.25); this.state = 'load'; this.game?.dispose(); this.game = null; try { await fn(); } finally { this.busy = false; } this.fade(1, 0.5); }
  fade(to, t) { this.ftar = to; this.fspd = 1 / t; return new Promise((r) => setTimeout(r, t * 1000 + 30)); }
  async toTitle(first) { const go = async () => { this.hud.show(false); const g = new Game(this, { demo: true, mission: MISSIONS[Math.floor(Math.random() * Math.min(1, MISSIONS.length))] }); if (this.room?.host) this.room.lobby(); await g.load((k) => first && boot(0.65 + k * 0.33)); diorama(g); this.game = g; this.state = 'menu'; this.menu.open('title'); if (this.room) this.menu.push('lobby'); if (this.audio.ctx.state === 'running') this.audio.music.start('menu'); }; if (first) { PU.fade.value = 0; await go(); this.fade(1, 0.8); } else await this.swap(go); }
  async load(mission, opt) { const room = this.room; if (room) { opt = { ...opt, coop: false, net: room, seed: opt.seed ?? 1 + Math.floor(Math.random() * 2 ** 31) }; if (room.host) room.load(mission.id, opt.diff ?? 'regular', opt.seed); } this.menu.loading(mission); await this.swap(async () => { const g = new Game(this, { ...opt, mission, mode: mission.endless ? 'endless' : 'campaign' }); await g.load((k) => this.menu.progress(k)); this.mapImg = paperMap(g.world, mission); this.game = g; this.state = 'brief'; g.briefing = true; if (room?.host) room.built(g); this.audio.music.start(mission.music); this.audio.music.target = 0.3; this.menu.open('brief', { mission }); }); }
  deploy(loadout, supports) { const g = this.game; if (this.room?.host) this.room.deploy([...(g.conds ?? [])]); g.briefing = false; g.deploy(loadout, supports); this.menu.close(); this.hud.reset(g); this.hud.show(true); this.state = 'play'; this.canvasCursor(true); if (!this.save.seen) { this.save.seen = true; store(this.save); } }
  async shoot() { await this.load(RANGE, { diff: 'regular' }); this.deploy({ ...this.save.loadout }, [...SUPPORT_ORDER]); }
  retry() { if (this.game.mission.range) return this.shoot(); const g = this.game, o = { diff: g.diffId, coop: g.coop && !g.link }; return this.load(g.mission, o); }
  pause() { if (this.state !== 'play' || this.game.over) return; this.state = 'pause'; this.input.uiPressed.clear(); this.input.justPaused = true; this.canvasCursor(false); if (!this.game.net) this.audio.quiet(); this.menu.open('pause'); }
  resume() { this.menu.close(); this.state = 'play'; this.canvasCursor(true); this.input.pressed.clear(); }
  offerPerks(g) { if (this.game !== g || g.over) return; import('./missions/endless.js').then(({ perkOffer }) => { const list = perkOffer(g); if (!list.length) return g.runner.nextWave(); if (g.net) this.room.offer(list, g.wave, (k) => { if (this.game === g && !g.over) { this.chose(k); g.pickPerk(k); } }); this.state = 'perks'; this.canvasCursor(false); this.menu.open('perks_', { list, wave: g.wave }); }); }
  perksDone() { this.menu.close(); this.state = 'play'; this.canvasCursor(true); this.input.pressed.clear(); }
  // -- a room ---------------------------------------------------------------
  openRoom(code) { if (this.room) return; const r = (this.room = new Session(this, { host: !code, code: code || newCode(), name: this.settings.name || (code ? '' : 'Player 1'), on: () => { if (this.room === r) this.menu.crew(); }, gone: (why) => { if (this.room !== r) return; this.room = null; this.menu.note = why; if (this.game?.link || this.busy) this.chain(() => this.toTitle()).then(() => this.menu.push('net')); else if (['lobby', 'net', 'title'].includes(this.menu.name)) { this.menu.stack = []; this.menu.open('title'); this.menu.push('net'); } } })); r.start(); return r; }
  leaveRoom() { const r = this.room; if (!r) return; this.room = null; r.end(''); if (this.game?.link) this.chain(() => this.toTitle()); else { this.menu.stack = []; this.menu.open('title'); } }
  // Levels are swapped one at a time; a second request waits for the first.
  async chain(fn) { while (this.busy) await new Promise((r) => setTimeout(r, 50)); return fn(); }
  missionBy(id) { return [...MISSIONS, ENDLESS, GAUNTLET].find((m) => m.id === id); }
  async netLoad(w) { const m = this.missionBy(w.key); if (m) await this.load(m, { diff: w.diff, seed: w.seed }); }
  async netLobby(note) { this.menu.note = note ?? null; if (this.state !== 'menu' || this.game?.link) { this.menu.stack = []; await this.toTitle(); } else this.menu.crew(); }
  netDeploy(w) { this.menu.stack = []; this.game.conds = new Set(w.conds); this.deploy({ ...this.save.loadout }, [...this.save.supports]); }
  netPerks(m) { const g = this.game; if (!g?.net || g.over) return; if (this.state === 'play' || this.state === 'pause') { this.state = 'perks'; this.canvasCursor(false); } this.menu.open('perks_', { list: m.list.filter((k) => PERKS[k]).map((k) => [k, PERKS[k]]), wave: m.wave }); }
  netPicked(k) { const g = this.game; if (!g?.net || !PERKS[k]) return; g.pickPerk(k); if (this.state === 'perks') this.perksDone(); this.chose(k); }
  chose(k) { this.hud.callout(PERKS[k].name.toUpperCase(), PERKS[k].desc); }
  toast(t) { if (this.game?.net && this.game.hud) this.hud.tip(t.toUpperCase(), 2.2); }
  // A browser stops drawing a tab nobody can see. In a room that would stop the fight for everyone, so a worker keeps the time instead.
  heartbeat() { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 25)'], { type: 'text/javascript' }))); w.onmessage = () => { const now = performance.now(); if (this.room && now - this.last > 90 && !this.manual) this.frame(now); }; } catch { /* no workers: the fight waits for the tab */ } }
  canvasCursor(play) { if (!play) document.body.classList.remove('cine', 'won'); document.body.classList.toggle('playing', play); }
  results(g, win) { if (this.game !== g) return; this.state = 'results'; this.canvasCursor(false); this.hud.show(false); this.audio.quiet(); this.audio.music.target = 0.2; const r = g.score(win); const s = this.save; s.req += r.req; if (g.mission.gauntlet) { if (win) s.bestRush = Math.min(s.bestRush ?? 1e9, Math.round(r.time * 10) / 10); } else if (g.mode === 'endless') { s.best = Math.max(s.best, r.score); s.bestWave = Math.max(s.bestWave, g.wave ?? 0); } else if (win) { const o = s.done[g.mission.id]; s.done[g.mission.id] = { stars: Math.max(o?.stars ?? 0, r.stars), score: Math.max(o?.score ?? 0, r.score), time: Math.min(o?.time ?? 1e9, r.time) }; } const fresh = tally(s, g, win, MISSIONS.length); store(s); this.menu.open('results', { r, win, mission: g.mission, g, fresh }); }
  saveSettings() { storeSettings(this.settings); this.audio.volumes(); }
  quality() { this.gfx.auto = 1; this.ad = null; this.gfx.applyQuality(); this.gfx.sun.shadow.map?.dispose(); this.gfx.sun.shadow.map = null; this.gfx.buildPost(); if (this.game) this.gfx.look(this.game.mission.look); this.gfx.resize(); }

  frame(t) {
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; if (this.manual) return; this.step(dt); this.ft = this.ft * 0.95 + dt * 1000 * 0.05; this.adapt(dt);
  }
  // Hold the frame rate. Two seconds of slow frames in a fight take a step of resolution off, never detail that affects play.
  // The steps go on until the frames get faster. If they never do, the picture was not what was slow (a screen that runs at 30,
  // or the game's own work), so every step is given back and that pace is held from then on. Steady frames put a step back at a time.
  adapt(dt) {
    const G = this.gfx, A = (this.ad ??= { slow: 0, good: 0, back: 8, cap: 1 / 60, hold: 0 }); if (!this.settings.adapt || this.state !== 'play' || document.hidden) { A.slow = A.good = 0; A.run = null; return; } if (dt > 0.09) return;
    const auto = G.auto ?? 1, slow = dt > A.cap * 1.23, T = A.run, set = (v) => { G.auto = v; G.resize(); A.slow = A.good = 0; }; A.slow = slow ? A.slow + dt : Math.max(0, A.slow - dt * 0.6); A.good = slow ? Math.max(0, A.good - dt * 2) : A.good + dt; A.hold -= dt;
    if (!T) { if (this.ft / 1000 < A.cap * 0.85) A.cap = Math.max(1 / 60, this.ft / 1000); if (A.slow > 2 && A.hold <= 0 && auto > G.floor + 0.001) { A.run = { was: auto, ft: this.ft / 1000, t: 0, sum: 0, n: 0 }; set(Math.max(G.floor, auto * 0.85)); } else if (A.good > A.back && auto < 1) { A.run = { up: true, was: auto, t: 0, sum: 0, n: 0 }; set(Math.min(1, auto / 0.85)); } return; }
    T.t += dt; if (T.t > 0.5) { T.sum += dt; T.n++; } const m = T.sum / (T.n || 1);
    if (T.up) { if (A.slow > 0.8 || (T.t > 2.5 && m > A.cap * 1.1)) { A.run = null; A.back = Math.min(64, A.back * 2); set(T.was); } else if (T.t > 2.5) { A.run = null; A.back = 8; } return; }
    if (T.t < 2) return;
    if (m < T.ft * 0.9) A.run = null; else if (auto > G.floor + 0.001) { set(Math.max(G.floor, auto * 0.85)); T.t = T.sum = T.n = 0; } else { A.run = null; A.cap = Math.min(0.05, Math.max(A.cap, m)); A.hold = 30; set(T.was); }
  }
  step(dt) {
    const g = this.game; if (this.ftar !== undefined) { const d = this.fspd * dt; PU.fade.value = this.ftar > PU.fade.value ? Math.min(this.ftar, PU.fade.value + d) : Math.max(this.ftar, PU.fade.value - d); }
    if ((this.state === 'play' || (g?.net && (this.state === 'pause' || this.state === 'perks'))) && g) g.update(dt); else if ((this.state === 'menu' || this.state === 'brief') && g) { this.input.poll(); g.update(dt); } else if (this.state === 'perks' && g) { this.input.poll(); this.gfx.follow(g.cam.x, g.cam.y, g.cam.z); } else if (this.state === 'results' && g) { this.input.poll(); g.update(dt * 0.35); } else this.input.poll();
    const u = this.input.uiPoll(); if (this.input.justPaused) this.input.justPaused = false; else this.menu?.nav(u); if (g && this.state !== 'load' && !document.hidden) this.gfx.render();
  }
}
const app = (window.__app = new App()); window.THREE_ = THREE;
app.start().catch((e) => { console.error(e); const t = $('#boot-txt'); if (t) t.innerHTML = `Failed to start: ${String(e.message ?? e)}. <a href="/">Back to site</a>`; });
void clamp; void damp;
