// BAD PENNY — in-mission HUD: comms panel, objective + world markers, hints, boss bar, banners, choices.
// Hull / shield / heat live on the ship itself (drawn in-world); this is only what a cockpit radio and nav computer would show.
import { el, clear, ui, key } from './ui.js';
import { CAST, COMMS, BARKS, CHOICES } from '../story/script.js';
import { portrait } from './portraits.js';
import { audio } from '../core/audio.js';
import { gfx } from '../gfx/renderer.js';
import { input } from '../core/input.js';
import { W } from '../game/world.js';

const PITCH = { oda: 0.8, tam: 1.0, laz: 0.7, kettle: 1.5, biscuit: 1.8, pip: 2.0, voss: 0.9, echo: 0.6, rook: 1.1, log: 0.5 };

export const hud = {
  root: null, q: [], cur: null, curT: 0, typed: 0, lastBark: 0, barkCd: {}, log: [],
  objText: '', objTarget: null, bossEnt: null, hintHtml: '', timerText: '',
  choiceOpen: null, lastWho: null,

  init() {
    const r = (this.root = document.getElementById('hud'));
    r.innerHTML = '';
    this.eObj = el('div.hud-obj', el('div.hud-obj-k', { text: 'OBJECTIVE' }), (this.eObjT = el('div.hud-obj-t')), (this.eTimer = el('div.hud-timer')));
    this.eScrap = el('div.hud-scrap', el('span.hud-scrap-i', { text: '◈' }), (this.eScrapV = el('span', { text: '0' })), (this.eCombo = el('span.hud-combo')));
    this.eComms = el('div.hud-comms', (this.ePort = el('div.portrait.hud-port')), el('div.hud-comms-b', (this.eName = el('div.hud-name')), (this.eText = el('div.hud-text'))));
    this.eHint = el('div.hud-hint');
    this.eBoss = el('div.hud-boss', (this.eBossN = el('div.hud-boss-n')), el('div.hud-boss-bar', (this.eBossF = el('i')), (this.eBossS = el('b'))));
    this.eMark = el('div.hud-mark', el('i'), (this.eMarkD = el('span')));
    this.eBanner = el('div.hud-banner', (this.eBanT = el('div.hud-ban-t')), (this.eBanS = el('div.hud-ban-s')));
    this.eP2 = el('div.hud-p2');
    this.eWarn = el('div.hud-warn', { text: 'LEAVING SENSOR RANGE — TURN BACK' });
    this.eRescue = el('div.hud-rescue');
    r.append(this.eObj, this.eScrap, this.eComms, this.eHint, this.eBoss, this.eMark, this.eBanner, this.eP2, this.eWarn, this.eRescue);
    W.bark = (ev) => this.bark(ev);
    W.pop = (x, y, t, c) => this.pop(x, y, t, c);
    this.reset();
  },
  reset() {
    this.cine(false); this.setRescues(null);
    this.q = []; this.cur = null; this.objText = ''; this.objTarget = null; this.bossEnt = null; this.hintHtml = ''; this.timerText = ''; this.log = [];
    this.eComms.classList.remove('on'); this.eHint.classList.remove('on'); this.eBoss.classList.remove('on'); this.eObj.classList.remove('on'); this.eBanner.classList.remove('on'); this.eMark.style.display = 'none';
    this.eTimer.textContent = ''; this.eObjT.innerHTML = ''; this.eHint.innerHTML = '';
    if (this.choiceOpen) { this.choiceOpen.remove(); this.choiceOpen = null; }
    if (this._pops) { for (const o of this._pops) o.e.remove(); this._pops = []; }
  },
  show(on) { this.root.style.display = on ? '' : 'none'; },

  /** Queue comms lines by script key or raw [{who,text}]. opts.pool: pick one random line. */
  say(keyOrLines, opts = {}) {
    let lines = typeof keyOrLines === 'string' ? COMMS[keyOrLines] : keyOrLines;
    if (!lines || !lines.length) return;
    if (opts.pool) lines = [lines[(Math.random() * lines.length) | 0]];
    for (const l of lines) this.q.push({ who: l.who, text: l.text, bark: false, tut: !!opts.tut, keep: !!opts.keep, t: W.time });
  },
  /** The taught thing just happened (or the objective moved on): stale tutorial chatter is dropped, never queued behind the action. */
  dropTut() { if (this.q.length) this.q = this.q.filter((l) => !l.tut); if (this.cur && this.cur.tut) this.curT = Math.min(this.curT, 0.5); },
  /** Clear the radio: a story beat never waits behind combat chatter. */
  flush() { this.q = []; if (this.cur) this.curT = Math.min(this.curT, 0.25); },
  /** Cinematic framing for the big story beats: letterbox, HUD chrome away, radio centred. */
  cine(on) { this.root.classList.toggle('cine', !!on); document.body.classList.toggle('cine', !!on); if (on) audio.duck(0.5, 1500); },
  setRescues(n) { const t = n === Infinity || n == null ? '' : 'PIP RESCUES ' + (n > 0 ? '◆'.repeat(n) : '— NONE'); if (t !== this._rs) { this._rs = t; this.eRescue.textContent = t; this.eRescue.classList.toggle('none', n === 0); } },
  get busy() { return !!this.cur || this.q.length > 0; },
  skip() { if (this.cur) { if (this.typed < this.cur.text.length) this.typed = this.cur.text.length; else this.curT = 0; } },
  bark(event) {
    if (this.busy) return; const now = performance.now();
    if (now - this.lastBark < 9000 || now - (this.barkCd[event] || 0) < 30000) return;
    const pool = BARKS[event]; if (!pool || !pool.length) return;
    const l = pool[(Math.random() * pool.length) | 0];
    this.lastBark = now; this.barkCd[event] = now;
    this.q.push({ who: l.who, text: l.text, bark: true, t: W.time });
  },
  objective(text, target = null) {
    if (text !== this.objText) { this.dropTut(); if (text) { const now = W.time; this.q = this.q.filter((l) => l.keep || l.t >= now - 0.02); if (this.cur && !this.cur.keep && this.cur.t < now - 0.02) this.curT = Math.min(this.curT, 0.9); } this.objText = text || ''; this.eObjT.innerHTML = this.objText; this.eObj.classList.toggle('on', !!text); if (text) { this.eObj.classList.remove('pulse'); void this.eObj.offsetWidth; this.eObj.classList.add('pulse'); audio.sfx('objective', { vol: 0.5 }); } }
    this.objTarget = target;
  },
  hint(html, ttl = 0) { this.hintTtl = ttl; if (html === this.hintHtml) return; this.hintHtml = html || ''; this.eHint.innerHTML = this.hintHtml; this.eHint.classList.toggle('on', !!html); },
  timer(text) { if (text !== this.timerText) { this.timerText = text || ''; this.eTimer.textContent = this.timerText; } },
  boss(ent) { this.bossEnt = ent; this.eBoss.classList.toggle('on', !!ent); if (ent) this.eBossN.textContent = ent.def.name || ent.kind; },
  banner(title, sub = '', ms = 3200) { this.eBanT.textContent = title; this.eBanS.textContent = sub; this.eBanner.classList.remove('on'); this.eBanner.style.animationDuration = ms + 'ms'; void this.eBanner.offsetWidth; this.eBanner.classList.add('on'); clearTimeout(this._bt); this._bt = setTimeout(() => this.eBanner.classList.remove('on'), ms); },

  clearBanner() { clearTimeout(this._bt); this.eBanner.classList.remove('on'); },
  /** In-mission dialogue choice. Resolves with the picked option. Sim should be frozen by the caller. */
  choice(id) {
    const def = CHOICES[id]; if (!def) return Promise.resolve(null);
    return new Promise((res) => {
      const box = el('div.hud-choice', el('div.hud-choice-k', { text: 'ROOK' }), def.options.map((o, i) => el('button.btn.wide', { text: o.text, onclick: () => { pop(); box.remove(); this.choiceOpen = null; input.setMode('game'); res(o); } })));
      this.choiceOpen = box; ui.root.append(box); input.setMode('ui');
      const pop = ui.pushScope(box, {});
    });
  },

  update(dt) {
    this._popUpdate(dt);
    if (this.hintTtl > 0 && (this.hintTtl -= dt) <= 0) this.hint('');
    // comms queue
    if (!this.cur && this.q.length) {
      const l = (this.cur = this.q.shift()); this.typed = 0; this.curT = (1.25 + l.text.length * 0.046 + (l.bark ? 0 : 0.3)) * (this.q.length >= 4 ? 0.6 : this.q.length >= 2 ? 0.78 : 1); // a backlog talks faster
      const c = CAST[l.who] || { name: l.who, color: '#fff' };
      if (this.lastWho !== l.who) { this.ePort.innerHTML = portrait(l.who, l.mood || 'neutral'); this.lastWho = l.who; this.eComms.classList.remove('swap'); void this.eComms.offsetWidth; this.eComms.classList.add('swap'); }
      this.eName.textContent = c.name; this.eName.style.color = c.color; this.eComms.style.setProperty('--who', c.color);
      this.eText.textContent = ''; this.eComms.classList.add('on'); this.eComms.classList.toggle('bark', !!l.bark);
      audio.sfx('comms_open', { vol: l.bark ? 0.25 : 0.4 });
      this.log.push(`${c.name}: ${l.text}`); if (this.log.length > 60) this.log.shift();
    }
    if (this.cur) {
      const l = this.cur;
      if (this.typed < l.text.length) { const before = this.typed | 0; this.typed = Math.min(l.text.length, this.typed + dt * 55); if ((this.typed | 0) !== before) { this.eText.textContent = l.text.slice(0, this.typed | 0); if ((this.typed | 0) % 3 === 0) audio.sfx('comms_blip', { vol: 0.25, pitch: PITCH[l.who] || 1 }); } }
      this.curT -= dt;
      if (this.curT <= 0) { this.cur = null; if (!this.q.length) { this.eComms.classList.remove('on'); this.lastWho = null; } }
    }
    // scrap + combo
    const sc = Math.round(W.stats.scrap); if (sc !== this._sc) { this._sc = sc; this.eScrapV.textContent = sc; this.eScrap.classList.remove('bump'); void this.eScrap.offsetWidth; this.eScrap.classList.add('bump'); }
    const cb = W.combo >= 3 ? `×${W.combo}` : ''; if (cb !== this._cb) { this._cb = cb; this.eCombo.textContent = cb; }
    // boss bar
    const b = this.bossEnt; if (b) { if (b.dead) { this.boss(null); } else { this.eBossF.style.width = Math.max(0, (b.hp / b.maxHp) * 100) + '%'; this.eBossS.style.width = (b.shieldMax ? (b.shield / b.shieldMax) * 100 : b.immune ? 100 : 0) + '%'; } }
    // objective marker
    const t = this.objTarget, p = W.players[0];
    if (t && !t.dead && p) {
      const s = gfx.worldToScreen(t.x, t.y), m = 54, w = gfx.w, h = gfx.h;
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      const off = s.x < m || s.x > w - m || s.y < m || s.y > h - m;
      let x = s.x, y = s.y, ang = 0;
      if (off) { const cx = w / 2, cy = h / 2, dx = s.x - cx, dy = s.y - cy; const k = Math.min((cx - m) / Math.abs(dx || 1e-3), (cy - m) / Math.abs(dy || 1e-3)); x = cx + dx * k; y = cy + dy * k; ang = Math.atan2(dy, dx); }
      else y -= 46 + (t.r || 1) * (h / (gfx.viewHalf().hh * 2));
      const e = this.eMark; e.style.display = d < 6 ? 'none' : ''; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.firstChild.style.transform = off ? `rotate(${ang}rad)` : 'rotate(90deg)';
      e.classList.toggle('off', off); this.eMarkD.textContent = Math.round(d) + ' m';
    } else this.eMark.style.display = 'none';
    // hull critical: the cockpit pulses red
    if (p && !p.down && p.hp < p.maxHp * 0.3 && W.mode !== 'hub') { this._lp = (this._lp || 0) + dt; if (this._lp > 0.85) { this._lp = 0; gfx.flash(0xff2030, 0.28); audio.sfx('heat_warn', { vol: 0.25, pitch: 0.6 }); } }
    // co-op prompt + bounds warning
    const p2 = W.players[1];
    const want = W.mode === 'mission' && !p2 && input.padCount > (input.lastDevice === 'pad' ? 1 : 0) ? 'P2: press any button to join' : '';
    if (want !== this._p2) { this._p2 = want; this.eP2.textContent = want; }
    const oob = !!(p && p.oob); if (oob !== this._oob) { this._oob = oob; this.eWarn.classList.toggle('on', oob); }
  },
  /** Floating arcade callout anchored to a world position ("SLAM!", "NOVA ×4"). */
  pop(x, y, text, cls = '') {
    if (!this._pops) this._pops = [];
    if (this._pops.length > 7) { const o = this._pops.shift(); o.e.remove(); }
    let stack = 0; for (const o of this._pops) if (o.t < 1.0 && Math.abs(o.x - x) < 12 && Math.abs(o.y - y) < 9) stack++; // callouts never print on top of each other: they stack upward
    const e = el('div.hud-pop' + (cls ? '.' + cls : ''), { text }); this.root.append(e);
    this._pops.push({ e, x, y, t: 0, oy: stack * (parseFloat(document.documentElement.style.fontSize) || 16) * 2.3 });
  },
  _popUpdate(dt) {
    const ps = this._pops; if (!ps || !ps.length) return;
    for (let i = ps.length - 1; i >= 0; i--) { const o = ps[i]; o.t += dt; if (o.t > 1.3) { o.e.remove(); ps.splice(i, 1); continue; } const s = gfx.worldToScreen(o.x, o.y); const k = o.t / 1.3; o.e.style.transform = `translate(${s.x.toFixed(0)}px,${(s.y - 30 - k * 46 - (o.oy || 0)).toFixed(0)}px) translate(-50%,-50%) scale(${(k < 0.12 ? 0.6 + k * 5 : 1.2 - k * 0.2).toFixed(2)})`; o.e.style.opacity = k < 0.7 ? 1 : (1 - k) / 0.3; }
  },
  /** Fill {tokens} in hint strings with device glyphs: "{fire} to shoot" */
  glyphs(s) { return s.replace(/\{(\w+)\}/g, (_, a) => key(a)); },
};
