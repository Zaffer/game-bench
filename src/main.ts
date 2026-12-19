// WRECKLIGHT — boot, main loop, local players, saving, audio direction, agent API.
import { Renderer } from './render/gl';
import { View, ATLAS, makeFontCanvas } from './render/view';
import { InputSys, type Device } from './input/input';
import { World, DT, DAY_LEN, daylight, tideAt } from './sim/world';
import { Ent, K, PS, AS, BTN, emptyInput, type Input, type Ev } from './sim/ent';
import { newChar, xpFor, type Char } from './sim/items';
import { serialize, applySave, validSave, type SaveData } from './sim/save';
import { UI, type Local, type GameApi } from './ui/ui';
import { audio } from './audio/audio';
import { ENEMIES } from './sim/enemies';
import { TouchPad } from './ui/touch';
import { Net } from './net/net';
import { Bot, Brain } from './bot';
import * as Actions from './sim/actions';
import { openCardGame } from './ui/cards';
import { POI } from './sim/map';
import { setIconPages } from './render/icons';

const KEY = 'wrecklight:save', KEY_SET = 'wrecklight:settings', KEY_BAK = 'wrecklight:save:bak';
const params = new URLSearchParams(location.search);

class Game implements GameApi {
  renderer!: Renderer; view!: View; input!: InputSys; ui!: UI; world!: World; touch!: TouchPad; net!: Net; bot!: Bot;
  locals: Local[] = []; chars: (Char | null)[] = [null, null, null, null];
  settings: Record<string, number> = { master: 0.8, music: 0.6, sfx: 0.9, shake: 1, flash: 1, guide: 1, rumble: 1, swap: 0, fps: 0, zoom: 0, diff: 1 };
  online = { role: '', code: '', peers: 0, status: '' };
  state: 'boot' | 'title' | 'play' = 'boot';
  acc = 0; last = 0; frame = 0; fpsAcc = 0; fpsN = 0; fpsText = ''; worst = 0;
  playtime = 0; saveT = 0; explored = new Uint8Array(64 * 64);
  inputs: (Input | null)[] = [null, null, null, null]; inBuf: Input[] = [emptyInput(), emptyInput(), emptyInput(), emptyInput()];
  mood = ''; moodT = 0; storyAnnounced = false; stepping = 0; agentPause = false; timeScale = 1;
  busyMsgT = -9; portraitHold = false; slowT = 0; swallowT = 0; cardsOpen = false; botBrains = new Map<number, Brain>();

  async boot() {
    const bar = document.getElementById('bootbar')!; const msg = document.getElementById('bootmsg')!;
    try { const s = JSON.parse(localStorage.getItem(KEY_SET) || 'null'); if (s && typeof s === 'object') Object.assign(this.settings, s); } catch { /* defaults */ }
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    this.renderer = new Renderer(canvas);
    const pages: ImageBitmap[] = [];
    for (let i = 0; i < ATLAS.pages; i++) {
      const res = await fetch(`atlas${i}.png`); const blob = await res.blob();
      pages.push(await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
      bar.style.width = ((i + 1) / (ATLAS.pages + 1)) * 100 + '%';
    }
    this.renderer.setAtlas(pages, ATLAS.page, makeFontCanvas()); setIconPages(pages);
    try { await Promise.all([(document as any).fonts.load('16px Pix'), (document as any).fonts.load('16px Silk')]); } catch { /* fine */ }
    this.view = new View(this.renderer); this.view.onZoom = () => this.resize(); this.input = new InputSys(document.body); this.ui = new UI(this);
    this.touch = new TouchPad(this.input, this.ui.root, this); this.net = new Net(this); this.bot = new Bot(this);
    let wake: any = null; const lock = () => { if (wake || !(navigator as any).wakeLock || document.hidden) return; (navigator as any).wakeLock.request('screen').then((l: any) => { wake = l; l.addEventListener?.('release', () => { wake = null; }); }).catch(() => {}); };
    this.input.onAnyGesture = () => { audio.unlock(); lock(); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
    this.applySettings();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.renderer.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.net.role !== 'host') audio.suspend(); this.saveNow(); } else { audio.resume(); this.last = performance.now(); } });
    // a hosting tab that loses focus must keep the world running for its guests: tick from a worker (not throttled)
    try {
      const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' })));
      let lastBg = performance.now();
      wk.onmessage = () => { const now = performance.now(); const dt = Math.min(0.1, (now - lastBg) / 1000); lastBg = now; if (!document.hidden || this.net.role !== 'host' || this.state !== 'play' || !this.net.peers.size) return; this.input.poll(now / 1000); this.acc += dt; let n = 0; while (this.acc >= DT && n < 8) { this.stepOnce(); this.acc -= DT; n++; } if (n === 8) this.acc = 0; this.net.update(dt); };
    } catch { /* no worker: hosting simply needs the tab visible */ }
    addEventListener('beforeunload', () => this.saveNow());
    new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
    this.toTitle();
    bar.style.width = '100%'; msg.textContent = ''; const boot = document.getElementById('boot')!; boot.style.opacity = '0'; boot.style.pointerEvents = 'none'; setTimeout(() => boot.remove(), 260);
    // installable app: keep the browser's offer so the title menu can show it
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); (window as any).__wlInstall = e; if (this.ui.titleOpen) this.ui.showTitle(); }); addEventListener('appinstalled', () => { (window as any).__wlInstall = null; if (this.ui.titleOpen) this.ui.showTitle(); });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && !params.has('nosw')) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    this.installApi();
    if (params.has('agent')) { this.bot.agentMode = true; this.settings.guide = 1; }
    if (params.has('join') && !params.has('autostart')) { const code = String(params.get('join')).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); if (code.length >= 4) { this.ui.joinCode = code; this.ui.open('online', 0); this.joinOnline(code); } }
    if (params.has('autostart') || params.has('agent')) { this.ui.hideTitle(); if (params.has('continue') && this.hasSave()) this.continueGame(); else this.newGame(); }
    if (params.has('agent')) this.agentPause = true;
    if (params.has('autoplay')) { this.bot.autoplay = true; this.bot.active = true; this.agentPause = false; }
    this.last = performance.now(); requestAnimationFrame((t) => this.loop(t));
    (window as any).wrecklight.ready = true;
  }
  resize() { const c = this.renderer.canvas; const dpr = Math.min(devicePixelRatio || 1, 3); const w = Math.max(320, Math.round(c.clientWidth * dpr)), h = Math.max(200, Math.round(c.clientHeight * dpr)); this.renderer.zoomBias = this.settings.zoom + (this.locals.length > 1 ? -1 : 0) + (this.view?.spreadZoom ?? 0); this.renderer.resize(w, h); }
  applySettings() {
    const s = this.settings; audio.setVolumes(s.master, s.music, s.sfx); if (this.view) { this.view.shakeScale = s.shake; this.view.flashScale = s.flash; } if (this.input) this.input.swapTriggers = !!s.swap;
    if (this.renderer) this.resize();
    if (this.world && this.net?.role !== 'client') this.world.flags.diff = s.diff;
    try { localStorage.setItem(KEY_SET, JSON.stringify(s)); } catch { /* ignore */ }
  }
  toggleFullscreen() { const d = document as any; if (!d.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' } as any).then(() => (screen.orientation as any)?.lock?.('landscape').catch(() => {})).catch(() => {}); else d.exitFullscreen?.(); }
  exitSite() { this.saveNow(); location.href = '/'; }
  playSfx(n: string) { audio.play(n); }

  // ---------------------------------------------------------------- sessions
  toTitle() {
    this.state = 'title'; this.locals = []; this.world = new World(1234);
    this.world.dayT = 0.7 * DAY_LEN; this.world.tide = 1.0; this.world.timeFrozen = true; this.world.story.stage = 'title';
    this.view.attract = { x: POI.candle[0] - 9.5, y: POI.candle[1] - 1 }; this.view.camInit = false;
    if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) { this.input.touchUsed = true; document.body.classList.add('touch'); }
    this.ui.showTitle(); this.net.leave();
  }
  exitToTitle() { this.saveNow(); this.toTitle(); }
  hasSave() { try { return validSave(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return false; } }
  newGame() {
    try { const old = localStorage.getItem(KEY); if (old) localStorage.setItem(KEY_BAK, old); localStorage.removeItem(KEY); } catch { /* ignore */ }
    this.ui.hintsSeen = {};
    this.world = new World((Date.now() & 0xffff) + 7); this.chars = [null, null, null, null]; this.locals = []; this.explored.fill(0); this.playtime = 0; this.storyAnnounced = false;
    this.startPlay();
    const d = this.locals[0]?.dev; const after = () => { audio.play('bell'); this.ui.banner('WRECKED', 'Low tide. The sea has gone out past the horizon.'); this.ui.hint(d?.type === 'touch' ? 'Left thumb moves. Buttons on the right strike, roll and interact.' : d?.type === 'pad' ? 'Left stick moves. ' + this.ui.controlsText(this.locals[0]) : '<span class="k">WASD</span> move · <span class="k">LMB</span> strike · <span class="k">SPACE</span> roll · <span class="k">E</span> interact'); };
    if (params.has('autostart') || params.has('agent') || this.bot.active) after(); else { audio.play('explode', { vol: 0.5 }); audio.play('tide_turn'); this.ui.intro(after); }
  }
  continueGame() {
    let d: SaveData | null = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* corrupt */ }
    if (!validSave(d)) { this.newGame(); return; }
    this.world = new World((d.t & 0xffff) + 3); this.chars = d.chars.slice(0, 4); while (this.chars.length < 4) this.chars.push(null); this.locals = []; this.playtime = d.playtime || 0; this.storyAnnounced = !!d.story?.complete;
    applySave(this.world, d);
    this.explored.fill(0); if ((d as any).ex) try { const b = atob((d as any).ex); for (let i = 0; i < b.length && i < 4096; i++) this.explored[i] = b.charCodeAt(i); } catch { /* ignore */ }
    this.ui.hintsSeen = (d as any).hs ?? {};
    this.world.zones.delete('overworld'); this.world.setZone('overworld');
    this.startPlay(true);
    if (this.world.story.stage === 'choice') this.world.setZone('trench', 30, 27); // saved at the choice: you come to where you stood, with the lamp, not out on the flats with the tide turning
    if (this.world.story.complete) { this.storyAnnounced = true; document.title = 'WRECKLIGHT — CHAPTER ONE COMPLETE'; document.body.setAttribute('data-story-complete', '1'); if ((window as any).wrecklight) (window as any).wrecklight.storyComplete = true; }
    { const hpf = (d as any).hpf; if (typeof hpf === 'number' && hpf < 1) for (const l of this.locals) l.ent.hp = Math.max(1, Math.round(l.ent.maxHp * Math.max(0.3, hpf))); }
    { const ps = (d as any).pos; const w = this.world; if (Array.isArray(ps) && w.zone.free(ps[0], ps[1], 0.5) && w.depthAt(ps[0], ps[1]) <= 0.05) for (const l of this.locals) { l.ent.x = l.ent.px = ps[0] + l.slot * 0.6; l.ent.y = l.ent.py = ps[1]; } this.view.camInit = false; this.ui.knackHold = 8; }
  }
  private startPlay(loaded = false) {
    this.state = 'play'; this.view.attract = null; this.view.camInit = false; this.ui.hideTitle(); this.world.flags.diff = this.settings.diff;
    const devs = this.input.devices().slice().sort((a, b) => b.lastUsed - a.lastUsed);
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
    let first = devs[0] ?? this.input.kbm; if (coarse && first.type === 'kbm') { this.input.touchUsed = true; first = this.input.touch; }
    this.addLocal(first, loaded);
    if (this.settings.hand && this.net.role === '' && !params.has('agent') && !params.has('autostart') && !this.bot.active) this.hireHand(true);
    this.input.clearEdges(); this.saveT = 20;
  }
  addLocal(dev: Device, loaded = false): Local | null {
    if (this.locals.length >= 4 || this.locals.some((l) => l.dev === dev)) return null;
    let slot = 0; while (this.locals.some((l) => l.slot === slot) || this.world.players.some((p) => p.pl!.slot === slot)) slot++; if (slot > 3) return null;
    const ch = (this.chars[slot] ??= newChar(slot));
    const w = this.world; const z = w.getZone('overworld');
    let x: number | undefined, y: number | undefined;
    if (!this.locals.length && (loaded || w.story.stage !== 'wake')) { const mk = z.markers[w.story.respawnAt] ?? z.markers.beacon0; x = mk.x; y = mk.y; }
    const ent = w.addPlayer(slot, ch, x, y);
    const l: Local = { dev, ent, slot }; this.locals.push(l); this.locals.sort((a, b) => a.slot - b.slot);
    if (this.locals.length > 1) { this.ui.toast(`<span class="gold">${ch.name}</span> washes ashore`); audio.play('revive'); this.resize(); if (!this.ui.hintsSeen.coop) { this.ui.hintsSeen.coop = 1; this.ui.hint('Crew tip: when one of you staggers a foe <span class="gold">(yellow)</span> and another strikes it, that is a <span class="gold">TANDEM</span> — extra damage, and you both get your wind back.'); } if (!this.ui.hintsSeen.bout && this.world.flags.surge1) { this.ui.hintsSeen.bout = 1; this.ui.hint('Arguments in the crew? <span class="gold">The Ring</span>, on the sand west of town, takes crew bouts: fight each other, first to fall loses, no hard feelings.'); } }
    this.net.onLocalJoin(l);
    return l;
  }
  /** An AI crewmate for a skipper sailing alone: joins like any drop-in player, played by the built-in brain. */
  hireHand(quiet = false): boolean { if (this.locals.some((l) => (l.dev as any).hand) || this.net.role === 'client') return false; const d: any = { id: 'hand', type: 'bot', hand: true, index: 0, held: 0, prevHeld: 0, pressedLatch: 0, releasedLatch: 0, mx: 0, my: 0, ax: 1, ay: 0, aiming: false, ad: 0, aimHold: 0, nav: {}, navHeld: {}, anyPress: false, lastUsed: 0 }; const s0 = [0, 1, 2, 3].find((s2) => !this.locals.some((x) => x.slot === s2) && !this.world.players.some((p) => p.pl!.slot === s2)); const fresh = s0 !== undefined && !this.chars[s0]; const l = this.addLocal(d); if (!l) return false; if (fresh) l.ent.pl!.char.name = 'Ned'; const lead = this.locals.find((x) => x.dev.type !== 'bot'); if (lead) { l.ent.x = l.ent.px = lead.ent.x - 1.2; l.ent.y = l.ent.py = lead.ent.y + 0.9; } if (!quiet) this.world.emit({ t: 'bark', id: l.ent.id, s: `${l.ent.pl!.char.name}. I can hold a hook.`, x: l.ent.x, y: l.ent.y }); if (!this.settings.hand) { this.settings.hand = 1; this.applySettings(); } return true; }
  dismissHand(keepSetting = false) { const l = this.locals.find((x) => (x.dev as any).hand); if (l) { this.botBrains.delete(l.slot); this.removeLocal(l); } if (this.settings.hand && !keepSetting) { this.settings.hand = 0; this.applySettings(); } }
  removeLocal(l: Local) { this.world.removePlayer(l.ent); this.locals = this.locals.filter((x) => x !== l); this.resize(); }
  saveNow() {
    if (this.state !== 'play' || this.net.role === 'client') { if (this.state === 'play' && this.net.role === 'client') this.net.saveGuest(); return; }
    try {
      // the sea takes its cut the moment the crew falls, not when the screen fades back in
      if (this.world.players.length && this.world.players.every((p) => p.pl!.ps === 10 /* PS.Washed */)) this.world.story.respawnAll();
      for (const l of this.locals) this.chars[l.slot] = l.ent.pl!.char;
      const d = serialize(this.world, this.chars, this.playtime) as any; let ex = ''; for (let i = 0; i < 4096; i++) ex += String.fromCharCode(this.explored[i]); d.ex = btoa(ex); d.hs = this.ui.hintsSeen;
      // where you stood, if it was a quiet spot out in the open (otherwise you wake at your last beacon)
      { const me0 = this.locals[0]?.ent; d.hpf = me0 && me0.alive && me0.maxHp > 0 ? +(me0.hp / me0.maxHp).toFixed(2) : 1; }
      { const w = this.world, me = this.locals[0]?.ent; d.pos = null; if (me && me.alive && w.zone.id === 'overworld' && !w.flags.surge && w.depthAt(me.x, me.y) <= 0.02 && !w.near(me.x, me.y, 13).some((o) => o.k === K.Enemy && o.alive && o.team !== 0)) d.pos = [+me.x.toFixed(1), +me.y.toFixed(1)]; else if (me && w.zone.interior) { const x = w.zone.exits.find((q) => q.to === 'overworld'); if (x && x.tx !== undefined) d.pos = [x.tx, x.ty]; } } // inside a wreck or a cave: you wake at its mouth, not back in town
      const s = JSON.stringify(d); if (s.length > 240000) { for (const c of d.chars) if (c) c.bag = c.bag.slice(0, 20); }
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch (e) { console.warn('[wrecklight] save failed', e); }
  }
  act(name: string, slot: number, ...args: any[]) { const l = this.locals.find((x) => x.slot === slot); if (!l) return; if (this.net.role === 'client') { this.net.sendAct(name, args); return undefined; } return (Actions as any)[name](this.world, l.ent, ...args); }
  hostOnline() { this.net.host(); } joinOnline(code: string) { this.dismissHand(true); this.net.join(code); } leaveOnline() { this.net.leave(); }
  openCards(slot: number) { const l = this.locals.find((x) => x.slot === slot) ?? this.locals[0]; if (!l) return; this.cardsOpen = true; openCardGame(this, l, () => { this.cardsOpen = false; const c = l.ent.pl!.char as any; this.act('cardResult', l.slot, c.cardWins | 0, c.brass | 0, c.tl, c.cards); this.input.clearEdges(); this.swallowT = 0.2; this.saveNow(); }); }

  // ---------------------------------------------------------------- loop
  perfBuf = new Float32Array(600); perfI = 0;
  loop(t: number) {
    requestAnimationFrame((tt) => this.loop(tt));
    const t0 = performance.now();
    let dt = (t - this.last) / 1000; this.last = t; if (dt > 0.25) dt = 0.25; if (dt < 0) dt = 0;
    this.frame++; this.fpsAcc += dt; this.fpsN++; this.worst = Math.max(this.worst, dt); if (this.fpsAcc >= 0.5) { this.fpsText = `${Math.round(this.fpsN / this.fpsAcc)} fps · worst ${(this.worst * 1000).toFixed(0)} ms · ${this.view.lastDraw.sprites} spr · ${this.world.ents.length} ent`; this.fpsAcc = 0; this.fpsN = 0; this.worst = 0; }
    const inp = this.input; inp.poll(t / 1000);
    if (this.swallowT > 0) this.swallowT -= dt;
    this.devices();
    const w = this.world;
    const portrait = this.frame % 20 === 0 ? (typeof matchMedia === 'function' && matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)').matches) : this.portraitHold; this.portraitHold = portrait;
    const blocked = (!!this.ui.blockingMenu() && this.net.role === '') || this.ui.titleOpen || this.ui.epiOpen || this.cardsOpen || this.agentPause || (portrait && this.net.role === '');
    if (this.state === 'play' && this.net.role === 'client') { this.playtime += dt; this.acc = 0; }
    else if (this.state === 'play' && !blocked) {
      if (this.slowT > 0) this.slowT -= dt;
      this.acc += dt * this.timeScale * (this.slowT > 0 ? 0.28 : 1); let n = 0;
      while (this.acc >= DT && n < 6) { this.stepOnce(); this.acc -= DT; n++; }
      if (n === 6) this.acc = 0;
      this.playtime += dt;
    } else if (this.state === 'title') { this.acc += dt; while (this.acc >= DT) { w.step(this.inputs); w.events.length = 0; this.acc -= DT; } for (const d of inp.devices()) { d.pressedLatch = 0; d.releasedLatch = 0; } }
    else { for (const l of this.locals) { l.dev.pressedLatch = 0; l.dev.releasedLatch = 0; } this.acc = 0; if (this.state === 'play') this.bot.blockedTick(dt); }
    this.net.update(dt);
    if (this.state === 'play' && this.net.role === 'client' && this.world.events.length) { const evs = this.world.events.splice(0); for (const ev of evs) { this.view.handle(ev, this.world); this.ui.onEvent(ev); } }
    const alpha = this.state === 'play' && !blocked && this.net.role !== 'client' ? this.acc / DT : 1;
    this.view.draw(w, alpha, dt, this.locals.map((l) => l.ent));
    this.ui.update(dt, this.fpsText);
    this.touch.update();
    if (this.state === 'play') { this.direct(dt); this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 40; this.saveNow(); } }
    else if (this.state === 'title' && (this.frame % 30) === 0) { audio.setMood('title'); audio.setAmbience({ sea: 0.8, wind: 0.4, night: 1, indoor: false }); }
    this.perfBuf[this.perfI++ % 600] = performance.now() - t0;
  }
  private stepOnce() {
    const w = this.world; const inp = this.input;
    for (let s = 0; s < 4; s++) this.inputs[s] = null;
    const menuOpen = [...this.ui.menus.values()].some((m) => m.name !== 'fish'); const holdAll = !!this.ui.blockingMenu() || (this.net.role !== '' && menuOpen);
    for (const l of this.locals) {
      const i = inp.build(l.dev, l.ent, this.view, this.inBuf[l.slot]);
      if (this.bot.active && l.slot === 0) this.bot.drive(i, l.ent);
      if (l.dev.type === 'bot') { let br = this.botBrains.get(l.slot); if (!br || br.e !== l.ent || br.w !== w) { br = new Brain(w, l.ent); br.skill = 0.6; this.botBrains.set(l.slot, br); }
        const lead = (l.dev as any).hand ? this.locals.find((x) => x.dev.type !== 'bot') : undefined; // a hired hand keeps to its skipper's side, fights what comes near, and hauls a fallen skipper up
        if (lead) { const le = lead.ent, down = le.pl!.ps === PS.Down; const hd = l.dev as any; const say = (s: string, cd = 14) => { if ((hd.sayT ?? 0) > w.time) return; hd.sayT = w.time + cd; w.emit({ t: 'bark', id: l.ent.id, s, x: l.ent.x, y: l.ent.y }); };
          if (down && !hd.wasDown) say('Skipper is down!', 2); if (!down && hd.wasDown && le.alive) say('Up you get.', 2); hd.wasDown = down;
          if (l.ent.hp < l.ent.maxHp * 0.3 && l.ent.pl!.ps !== PS.Down && !hd.hurtSaid) { hd.hurtSaid = 1; say('I am bleeding, skipper.', 6); } else if (l.ent.hp > l.ent.maxHp * 0.6) hd.hurtSaid = 0;
          br.mode = 'fight'; br.skill = 0.5; br.companion = le; br.duelTgt = w.flags.duel ? le : null; const mine = down ? undefined : w.ents.find((o) => o.k === K.Drop && o.alive && o.owner === l.slot + 1 && Math.hypot(o.x - le.x, o.y - le.y) < 13); // its own share of a chest: it walks over and takes it
          br.manualGoal = down ? { x: le.x, y: le.y, zone: w.zone.id, r: 0.9, use: true } : mine ? { x: mine.x, y: mine.y, zone: w.zone.id, r: 0.15 } : { x: le.x - 1.5, y: le.y + 1.1, zone: w.zone.id, r: 2.4 }; }
        br.think(i); }
      { const own = this.ui.menuFor(l.slot); if (holdAll || (own && own.name !== 'fish')) { i.pressed = 0; i.held = 0; i.mx = i.my = 0; } }
      if (this.swallowT > 0) { i.pressed = 0; i.held &= ~(BTN.USE | BTN.ATK | BTN.DODGE); }
      if (this.ui.cineOn) { i.pressed = 0; i.held = 0; i.mx = i.my = 0; }
      else if ((i.pressed & BTN.USE) && this.ui.sceneActive && !l.ent.pl!.prompt) { this.ui.sceneAdvance(); i.pressed &= ~BTN.USE; }
      this.inputs[l.slot] = i;
    }
    this.net.preStep(this.inputs);
    w.step(this.inputs);
    this.net.postStep();
    const evs = w.events; for (let i = 0; i < evs.length; i++) this.onEvent(evs[i]); evs.length = 0;
  }
  /** local players: drop-in on any unassigned device, menus, device swaps */
  private devices() {
    const inp = this.input; const ui = this.ui;
    for (const d of inp.devices()) {
      const nav = inp.takeNav(d);
      if (this.state === 'title') { if (ui.menu) ui.nav(d, nav); else ui.titleNav(nav); d.anyPress = false; continue; }
      if (ui.epiOpen && !ui.menu) { ui.epiNav(nav, d.anyPress); d.anyPress = false; continue; }
      // a staged scene: any action button moves to the next line (handled per frame, so it also works for a guest whose world is waiting on the host)
      if (ui.cineOn && !ui.menu && this.state === 'play') { if (((d.pressedLatch & (BTN.USE | BTN.ATK | BTN.DODGE)) || nav.ok) && ui.sceneActive) ui.sceneAdvance(); d.pressedLatch = 0; d.anyPress = false; if (!nav.menu && !nav.back) continue; }
      if (this.cardsOpen) { (window as any).__cardsNav?.(nav); d.anyPress = false; continue; }
      let l = this.locals.find((x) => x.dev === d);
      if (!l && (d.type === 'kbm' || d.type === 'touch')) { const seat = this.locals.find((x) => x.dev.type === 'kbm' || x.dev.type === 'touch'); if (seat && d.anyPress) { seat.dev = d; l = seat; document.body.classList.toggle('touch', d.type === 'touch'); } }
      // one person changing hands (keyboard put down a while ago, a controller picked up, or the reverse) keeps their character rather than washing a second one ashore
      if (!l && d.anyPress && this.state === 'play' && !ui.menu && this.locals.filter((x) => x.dev.type !== 'bot').length === 1 && this.locals[0].dev.type !== 'bot' && this.locals[0].dev.type !== d.type && inp.now - this.locals[0].dev.lastUsed > 15) { this.locals[0].dev = d; l = this.locals[0]; d.pressedLatch = 0; document.body.classList.toggle('touch', d.type === 'touch'); ui.toast(d.type === 'pad' ? 'Controller in hand' : 'Keyboard and mouse in hand'); }
      if (!l && d.anyPress && this.state === 'play' && !ui.blockingMenu() && this.net.role !== 'client') { l = this.addLocal(d) ?? undefined; d.pressedLatch = 0; }
      d.anyPress = false;
      if (!l) continue;
      { const bm = ui.blockingMenu(); if (bm && bm.slot !== l.slot && !ui.menuFor(l.slot) && this.net.role === '') continue; } // someone else's pause or settings screen: not yours to drive
      ui.nav(d, nav);
    }
    if (this.locals[0]) document.body.classList.toggle('touch', this.locals[0].dev.type === 'touch');
    else if (this.state === 'title' && this.input.touchUsed) document.body.classList.add('touch');
  }

  // ---------------------------------------------------------------- events → presentation
  onEvent(ev: Ev) {
    const w = this.world; this.view.handle(ev, w); this.ui.onEvent(ev); this.net.onEvent(ev);
    const pan = (x?: number) => { if (x === undefined || ev.y === undefined) return 0; const c = this.view.cam; return Math.max(-0.8, Math.min(0.8, ((x - ev.y!) * 16 - c.x) / (this.renderer.vw * 0.6))); };
    const near = () => { if (ev.x === undefined) return 1; const c = this.view.cam; const dx = (ev.x - ev.y!) * 16 - c.x, dy = (ev.x + ev.y!) * 8 - c.y; const d = Math.hypot(dx, dy * 2) / (this.renderer.vw * 0.75); return d > 1.6 ? 0 : d < 0.6 ? 1 : 1 - (d - 0.6); };
    const rum = (slot: number | undefined, s: number, wk: number, ms: number) => { if (!this.settings.rumble) return; for (const l of this.locals) if (slot === undefined || l.slot === slot) this.input.rumble(l.dev, s, wk, ms); };
    if (ev.t === 'tandem' || (ev.t === 'banner' && ev.s === 'THE TIDE IS TURNING')) { const hl = this.locals.find((x) => (x.dev as any).hand); const hd = hl?.dev as any; if (hl && !((hd.sayT ?? 0) > this.world.time)) { hd.sayT = this.world.time + 8; this.world.emit({ t: 'bark', id: hl.ent.id, s: ev.t === 'tandem' ? 'Now!' : 'Tide is on the turn. I would not stay out.', x: hl.ent.x, y: hl.ent.y }); } }
    switch (ev.t) {
      case 'sfx': { const v = near() * (ev.a ?? 1); if (v > 0.02) audio.play(ev.s!, { vol: v, pan: pan(ev.x) }); break; }
      case 'hit': { const v = near(); if (v <= 0.02) break; if (ev.c === 1) { audio.play('hurt', { vol: v }); break; } if (ev.s === 'fire' || ev.s === 'poison') break; const def = ENEMIES[ev.s2 ?? '']; audio.play(ev.b ? 'hit_crit' : ev.s2 === 'box' || ev.s2 === 'barrel' || ev.s2 === 'barrel_oil' ? 'break_wood' : def ? def.hitSfx : 'hit_flesh', { vol: v, pan: pan(ev.x) }); const src = w.get(ev.o?.src); if (src?.pl) rum(src.pl.slot, ev.b ? 0.7 : 0.35, ev.b ? 0.9 : 0.5, ev.b ? 110 : 60); break; }
      case 'hurt': rum(ev.slot, 0.9, 0.5, 180); break;
      case 'parry': rum(ev.slot, 1, 1, 160); break;
      case 'slam': rum(undefined, 0.6, 0.3, 120); break;
      case 'explode': rum(undefined, 1, 0.7, 250); break;
      case 'step': if (near() > 0.3) audio.play((ev.a ?? 0) > 0.03 ? ((ev.a ?? 0) > 0.25 ? 'wade' : 'step_wet') : ev.b ? 'step_wood' : 'step_sand', { vol: 0.35 * near(), pan: pan(ev.x) }); break;
      case 'levelup': audio.play('levelup'); rum(ev.slot, 0.6, 1, 300); break;
      case 'down': audio.play('down'); rum(ev.slot, 1, 1, 400); break;
      case 'charged': rum(ev.slot, 0.3, 0.6, 80); audio.play('ui_ok', { vol: 0.5, pitch: 1.5 }); break;
      case 'boss': rum(undefined, 1, 1, 500); break;
      case 'kill': if (ev.b && this.net.role === '') this.slowT = 0.9; break;
      case 'save': this.saveNow(); break;
      case 'fish': { const l = this.locals.find((x) => x.slot === ev.slot); if (!l) break; if (ev.s === 'stop') { if (this.ui.menuFor(l.slot)?.name === 'fish') this.ui.closeSlot(l.slot, true); } else if (this.ui.menuFor(l.slot)?.name === 'fish') { this.ui.curSlot = l.slot; this.ui.render(); } if (ev.s === 'bite') this.input.rumble(l.dev, 0.8, 0.8, 160); break; }
      case 'complete': this.announceComplete(ev.a ?? 0); break;
      case 'zone': case 'levelup': this.saveT = Math.min(this.saveT, 3); break;
      case 'scene': this.saveT = Math.min(this.saveT, 6); this.bot.lastScene = { id: ev.s ?? '', lines: ((ev.o as any[]) ?? []).map((l) => ({ who: l.who || 'you', text: l.text })) }; break;
      case 'journal': case 'banner': break;
      case 'swept': audio.play('splash'); audio.play('tide_turn'); break;
      case 'ending': audio.setMood('ending'); this.mood = 'ending'; this.moodT = 30; break;
    }
  }
  announceComplete(ending: number) {
    if (this.storyAnnounced) return; this.storyAnnounced = true;
    document.title = 'WRECKLIGHT — CHAPTER ONE COMPLETE'; document.body.setAttribute('data-story-complete', '1');
    console.log(`[wrecklight] MAIN STORY COMPLETE — ending ${ending} (${['', 'The True Light', 'The Wreckers', 'The Deep Keeps It'][ending]}). Endgame unlocked.`);
    audio.play('chapter_complete'); (window as any).wrecklight.storyComplete = true;
  }
  /** music + ambience direction, exploration map */
  private direct(dt: number) {
    if ((this.frame % 20) !== 0) return; const w = this.world; const me = this.locals[0]?.ent; if (!me) return;
    this.moodT -= dt * 20;
    let fight = 0; for (const e of w.near(me.x, me.y, 14)) if (e.k === K.Enemy && e.alive && e.ai && (e.ai.st === AS.Chase || e.ai.st === AS.Circle || e.ai.st === AS.Windup || e.ai.st === AS.Strike || e.ai.st === AS.Recover)) fight++;
    const boss = w.bossActive(); const inTown = w.zone.id === 'overworld' && me.x < 60 && me.y > 100 && me.y < 156;
    const day = daylight(w.phase());
    let mood = boss ? 'boss' : fight > 0 || w.flags.surge ? 'combat' : w.zone.interior ? (w.zone.music || 'deep') : inTown ? 'town' : day < 0.4 ? 'flood' : 'ebb';
    if (w.story.stage === 'end' && this.moodT > 0) mood = 'ending';
    if (mood !== this.mood && (this.moodT <= 0 || mood === 'boss' || mood === 'combat')) { this.mood = mood; this.moodT = mood === 'combat' ? 4 : 2; audio.setMood(mood as any); }
    audio.setIntensity(Math.min(1, fight / 5 + (boss ? 0.5 : 0)));
    const depthHere = w.depthAt(me.x, me.y);
    audio.setAmbience({ sea: w.zone.interior ? 0.15 : Math.min(1, 0.25 + w.tide * 0.5 + depthHere), wind: w.zone.interior ? 0 : Math.min(1, 0.35 + w.rain * 0.4), night: w.zone.interior ? 1 : 1 - day, rain: w.zone.id === 'overworld' || w.rain > 0.9 ? w.rain : w.rain * 0.5, indoor: w.zone.interior } as any);
    if (w.zone.id === 'overworld') for (const l of this.locals) { const cx = Math.floor(l.ent.x) >> 2, cy = Math.floor(l.ent.y) >> 2; for (let oy = -4; oy <= 4; oy++) for (let ox = -4; ox <= 4; ox++) { const x = cx + ox, y = cy + oy; if (x >= 0 && y >= 0 && x < 64 && y < 64 && ox * ox + oy * oy <= 17) this.explored[y * 64 + x] = 1; } }
  }

  // ---------------------------------------------------------------- agent / automation API
  installApi() {
    const g = this; const api: any = (window as any).wrecklight ?? {}; (window as any).wrecklight = api;
    api.version = 1; api.storyComplete = false; api.game = this;
    api.state = () => this.bot.state();
    api.describe = () => this.bot.describe();
    api.start = (cont = false) => { if (this.state !== 'play') { this.ui.hideTitle(); if (cont && this.hasSave()) this.continueGame(); else this.newGame(); } return api.state(); };
    api.pause = (p = true) => { this.agentPause = p; };
    api.speed = (x: number) => { this.timeScale = Math.max(0.1, Math.min(8, x)); };
    api.autoplay = (on = true) => { if (on && this.state !== 'play') api.start(); this.bot.autoplay = on; this.bot.active = on; this.agentPause = !on && this.bot.agentMode; return 'autoplay ' + (on ? 'on' : 'off'); };
    api.command = (cmd: string, ...args: any[]) => this.bot.command(cmd, ...args);
    api.step = (seconds: number, opts: any = {}) => this.bot.step(seconds, opts);
    api.menu = (action: string, ...args: any[]) => this.bot.menu(action, ...args);
    api.perf = () => { const a = Array.from(this.perfBuf.subarray(0, Math.min(600, this.perfI))).sort((x, y) => x - y); const q = (p: number) => +(a[Math.floor(a.length * p)] ?? 0).toFixed(2); return { frames: a.length, jsMsMedian: q(0.5), jsMsP95: q(0.95), jsMsP99: q(0.99), jsMsMax: q(0.999), fps: this.fpsText, ents: this.world.ents.length, sprites: this.view.lastDraw.sprites }; };
    api.help = () => 'See AGENTS.md. wrecklight.start(); wrecklight.autoplay(true); wrecklight.state(); wrecklight.describe(); wrecklight.command("goto"|"fight"|"interact"|"objective"|...); wrecklight.step(seconds).';
    api.debug = { addBot: () => { const d: any = { id: 'bot' + g.locals.length, type: 'bot', index: 0, held: 0, prevHeld: 0, pressedLatch: 0, releasedLatch: 0, mx: 0, my: 0, ax: 1, ay: 0, aiming: false, ad: 0, aimHold: 0, nav: {}, navHeld: {}, anyPress: false, lastUsed: 0 }; return !!g.addLocal(d); }, god: (v = 1) => (g.world.flags.god = v), tp: (x: number, y: number) => { for (const p of g.world.players) { p.x = x; p.y = y; p.px = x; p.py = y; } }, time: (p0: number | string) => { const p: number = typeof p0 === 'string' ? (({ dawn: 0.03, ebb: 0.25, day: 0.25, noon: 0.25, dusk: 0.5, flood: 0.8, night: 0.8 } as Record<string, number>)[p0] ?? 0.25) : p0; g.world.dayT = p * DAY_LEN; g.world.timeFrozen = false; g.world.tideHold = null; g.world.tide = tideAt(p); }, zone: (id: string, x: number, y: number) => g.world.setZone(id, x, y), give: (lv: number) => { for (const p of g.world.players) { const c = p.pl!.char; let guard = 0; while (c.level < lv && guard++ < 40) { for (const q of g.world.players) q.pl!.char.xp = xpFor(q.pl!.char.level) - 1; g.world.giveXp(1); } } }, world: () => g.world, flags: () => g.world.flags, sail: () => { const w = g.world; if (w.flags.sail) return 'already ' + w.flags.sail; if (w.story.stage !== 'leads' || w.story.leads() < 1) return 'only during the leads stage, after at least one lead is finished'; w.dayT = 0.46 * DAY_LEN; w.timeFrozen = false; return 'dusk set: the sail appears within a second if you are on the flats and not in a boss fight'; }, stage: (s: string) => (g.world.story.stage = s) };
  }
}

const game = new Game();
(window as any).wrecklight = { ready: false };
game.boot().catch((e) => { console.error(e); const m = document.getElementById('bootmsg'); if (m) m.textContent = 'Could not start: ' + (e?.message ?? e); });
void Ent;
