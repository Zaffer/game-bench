// UI core: focus navigation, HUD, minimap, dialogs, toasts, prompts, touch controls.
import { G } from './state.js';
import { input, label, kp } from './input.js';
import { gfx, makeCanvas, rect, ellipse, line, poly, px as dot } from './gfx.js';
import { SKILLS } from './skills.js';
import { sfx } from './audio.js';
import { esc, clamp, fmt } from './util.js';
import { GROUND } from './terrain.js';
import { POI } from './overworld.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
export { $, el };

export const ui = {
  layers: [], builders: {}, hudBuilt: false, last: {},
  register(name, fn) { this.builders[name] = fn; },
  get anyOpen() { return this.layers.length > 0; },
  open(name, args = {}) {
    const b = this.builders[name];
    if (!b) { console.warn('no menu', name); return; }
    sfx('uiOk');
    b(args);
  },
  // ---- layered focus navigation ----
  pushLayer(root, opts = {}) {
    const L = { root, onBack: opts.onBack, onTab: opts.onTab, focus: null, keepGame: opts.keepGame, name: opts.name };
    this.layers.push(L);
    input.menuEvents.length = 0;
    G.paused = this.layers.some((l) => !l.keepGame) && !(G.net && G.net.room);
    root.addEventListener('mousemove', (e) => { const t = e.target.closest('[data-nav]'); if (t && t !== L.focus && input.lastDevice === 'kb') this.setFocus(L, t, false); });
    setTimeout(() => this.autoFocus(L), 0);
    return L;
  },
  popLayer(L) {
    const i = this.layers.indexOf(L || this.top);
    if (i >= 0) this.layers.splice(i, 1);
    if (!this.layers.length) G.inputLockT = 0.35;
    G.paused = this.layers.some((l) => !l.keepGame) && !(G.net && G.net.room);
  },
  get top() { return this.layers[this.layers.length - 1]; },
  autoFocus(L, prefer) {
    const items = this.navItems(L);
    const pick = prefer || items.find((e) => e.dataset.default) || items.find((e) => e.dataset.close === undefined) || items[0];
    if (pick && input.lastDevice !== 'touch') this.setFocus(L, pick, true);
  },
  navItems(L) { return [...L.root.querySelectorAll('[data-nav]')].filter((e) => e.offsetParent !== null && !e.disabled); },
  setFocus(L, e, scroll) {
    if (L.focus) L.focus.classList.remove('focus');
    L.focus = e;
    if (!e) return;
    e.classList.add('focus');
    if (scroll) e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (e.onfocusnav) e.onfocusnav();
  },
  refocus(L = this.top) {
    if (!L) return;
    if (!L.focus || !L.root.contains(L.focus)) { const id = L.focusId; const f = id ? L.root.querySelector(`[data-nid="${id}"]`) : null; this.autoFocus(L, f); }
  },
  move(L, dir) {
    const items = this.navItems(L);
    if (!items.length) return;
    if (!L.focus || !items.includes(L.focus)) { this.setFocus(L, items[0], true); return; }
    const a = L.focus.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = 1e9;
    for (const e of items) {
      if (e === L.focus) continue;
      const b = e.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const dx = bx - ax, dy = by - ay;
      let main, cross;
      if (dir === 'up') { main = -dy; cross = Math.abs(dx); } else if (dir === 'down') { main = dy; cross = Math.abs(dx); }
      else if (dir === 'left') { main = -dx; cross = Math.abs(dy); } else { main = dx; cross = Math.abs(dy); }
      if (main <= 2) continue;
      const s = main + cross * 2.2;
      if (s < bs) { bs = s; best = e; }
    }
    if (best) { this.setFocus(L, best, true); sfx('ui'); }
  },
  handleMenuInput() {
    const L = this.top;
    const evs = input.menuEvents;
    if (!L) return false;
    for (const ev of evs) {
      if (L.ownerDev && ev.dev !== L.ownerDev && ev.dev !== 'kb') continue;
      if (ev.type === 'back' || ev.type === 'menu') { if (L.onBack) L.onBack(); else this.closeTop(); sfx('uiBack'); break; }
      if (ev.type === 'ok') { if (L.focus && L.root.contains(L.focus)) { L.focus.click(); } continue; }
      if (ev.type === 'tabL' || ev.type === 'tabR') { if (L.onTab) { L.onTab(ev.type === 'tabL' ? -1 : 1); sfx('ui'); } continue; }
      if (L.onDir && L.onDir(ev.type)) continue;
      this.move(L, ev.type);
    }
    return true;
  },
  closeTop() { const L = this.top; if (L && L.close) L.close(); else if (L) { L.root.remove(); this.popLayer(L); } },
  closeAll() { while (this.layers.length) this.closeTop(); },

  // ---- panel helper ----
  panel(html, opts = {}) {
    const host = $('#panel');
    host.classList.remove('hidden');
    const root = el('div', 'box pane' + (opts.narrow ? ' narrow' : ''));
    root.innerHTML = html;
    host.appendChild(root);
    const L = this.pushLayer(root, opts);
    L.close = () => { root.remove(); this.popLayer(L); if (!host.children.length) host.classList.add('hidden'); if (opts.onClose) opts.onClose(); };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-close]'); if (b) { sfx('uiBack'); L.close(); } });
    return L;
  },

  // ---- toasts, banners, fade ----
  toast(html, ms = 2600) {
    const t = el('div', 'toast', html);
    $('#toasts').appendChild(t);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 500); }, ms);
  },
  areaBanner(title, sub) {
    const b = $('#banner');
    b.innerHTML = `<div class="t">${esc(title)}</div><div class="s">${esc(sub || '')}</div>`;
    b.classList.add('on');
    clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove('on'), 2600);
  },
  fade(mid, after) {
    const f = $('#fade');
    f.classList.add('on');
    setTimeout(() => { try { mid && mid(); } finally { setTimeout(() => { f.classList.remove('on'); after && after(); }, 120); } }, 360);
  },
  saveBlink() { const s = $('.save-ind'); if (!s) return; s.classList.add('on'); clearTimeout(this._sv); this._sv = setTimeout(() => s.classList.remove('on'), 1200); },
  hint(html, ms = 5000) {
    if (G.settings && !G.settings.hints) return;
    let h = $('.hint');
    if (!h) { h = el('div', 'hint np'); $('#ui').appendChild(h); }
    h.innerHTML = html; h.classList.remove('hidden');
    clearTimeout(this._ht); this._ht = setTimeout(() => h.classList.add('hidden'), ms);
  },
  key(action) { const l = label(action); return l ? `<b>[${l}]</b>` : ''; },

  // ---- dialog ----
  // lines: [{who, text, kind?}], options on last line: [{t, fn}]
  dialog(lines, opts = {}) {
    const d = $('#dialog');
    let i = 0;
    const L = this.pushLayer(d, { keepGame: false });
    d.classList.remove('hidden');
    const show = () => {
      const ln = lines[i];
      const last = i === lines.length - 1;
      const optsArr = last && opts.options ? opts.options : null;
      d.className = 'box';
      d.innerHTML = `<div class="who">${esc(ln.who || '')}</div><div class="txt">${ln.html || esc(ln.text)}</div>` +
        (optsArr ? `<div class="opts">${optsArr.map((o, k) => `<button class="btn" data-nav data-k="${k}" ${o.off ? 'disabled' : ''}>${o.t}</button>`).join('')}</div>` : `<div class="more"><button class="btn" data-nav data-next>${last ? 'Close' : 'Next ▼'}</button></div>`);
      this.autoFocus(L);
    };
    const close = () => { d.classList.add('hidden'); d.innerHTML = ''; this.popLayer(L); if (opts.onClose) opts.onClose(); };
    L.close = close;
    L.onBack = () => { if (!opts.options || i < lines.length - 1) { i = lines.length - 1; if (!opts.options) close(); else show(); } else if (opts.cancelable !== false) close(); };
    d.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.next !== undefined) { sfx('ui'); if (i < lines.length - 1) { i++; show(); } else close(); }
      else if (b.dataset.k !== undefined) { const o = opts.options[+b.dataset.k]; sfx('uiOk'); close(); o.fn && o.fn(); }
    };
    show();
    return L;
  },
  confirm(text, yes, no) {
    this.dialog([{ who: '', text }], { options: [{ t: 'Yes', fn: yes }, { t: 'No', fn: no }] });
  },

  // ---- HUD ----
  buildHud() {
    const h = $('#hud');
    h.innerHTML = `<div class="frames"></div>
      <div class="skillbar"></div>
      <div class="minimap"><canvas width="84" height="64"></canvas><div class="area"></div></div>
      <div class="tracker"></div><div class="bossbar hidden"></div><div class="siegebar hidden"></div><div class="save-ind">saving…</div>`;
    h.classList.remove('hidden');
    this.hudBuilt = true; this.last = {};
    this.mm = $('.minimap canvas', h);
    this.mmx = this.mm.getContext('2d');
    this.buildMapImage();
    // clickable minimap & menu button for mouse/touch users
    $('.minimap', h).style.pointerEvents = 'auto';
    $('.minimap', h).onclick = () => this.open('menu', { tab: 'map' });
  },
  buildMapImage() {
    const L = G.overworld;
    if (!L) return;
    const c = makeCanvas(400, 200);
    const x = c.getContext('2d');
    const id = x.createImageData(400, 200);
    const col = (g) => { const h = GROUND[g].c[0]; return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
    const cols = GROUND.map((_, i) => col(i));
    for (let ty = 0; ty < 200; ty++) for (let tx = 0; tx < 200; tx++) {
      const i = ty * 200 + tx;
      let rgb = cols[L.ground[i]];
      if (L.block[i]) rgb = [70, 64, 78];
      else if (L.propAt[i] >= 0 && L.props[L.propAt[i]].solid) rgb = rgb.map((v) => v * 0.7);
      const sx = tx - ty + 200, sy = (tx + ty) >> 1;
      for (const ox of [0, 1]) { const p = (sy * 400 + sx + ox - 1) * 4; if (p < 0 || p >= id.data.length) continue; id.data[p] = rgb[0]; id.data[p + 1] = rgb[1]; id.data[p + 2] = rgb[2]; id.data[p + 3] = 255; }
    }
    x.putImageData(id, 0, 0);
    for (const b of L.bigs) { const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; x.fillStyle = '#c8b090'; x.fillRect(cx - cy + 200 - 2, (cx + cy) / 2 - 1, 4, 2); }
    this.mapImg = c;
    // fog of war mask
    this.fog = makeCanvas(400, 200);
    this.fogDirty = true;
  },
  revealAround(x, y) {
    const W = G.save.world;
    if (!W.fog) W.fog = '';
    if (!this.fogBits) { this.fogBits = new Uint8Array(50 * 50); if (W.fog) { const s = atob(W.fog); for (let i = 0; i < s.length && i < 2500; i++) this.fogBits[i] = s.charCodeAt(i); } }
    const fx = Math.floor(x / 4), fy = Math.floor(y / 4);
    let ch = false;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 10) continue;
      const a = fx + dx, b = fy + dy;
      if (a < 0 || b < 0 || a >= 50 || b >= 50) continue;
      if (!this.fogBits[b * 50 + a]) { this.fogBits[b * 50 + a] = 1; ch = true; }
    }
    if (ch) { this.fogDirty = true; this._fogSaveT = (this._fogSaveT || 0) + 1; if (this._fogSaveT > 5) { this._fogSaveT = 0; W.fog = btoa(String.fromCharCode(...this.fogBits)); } }
  },
  fogged(tx, ty) { return !this.fogBits || !this.fogBits[Math.floor(ty / 4) * 50 + Math.floor(tx / 4)]; },
  composeFog() {
    if (!this.fogDirty || !this.fogBits) return;
    this.fogDirty = false;
    const x = this.fog.getContext('2d');
    x.clearRect(0, 0, 400, 200);
    x.drawImage(this.mapImg, 0, 0);
    x.fillStyle = '#0d0a14';
    for (let b = 0; b < 50; b++) for (let a = 0; a < 50; a++) {
      if (this.fogBits[b * 50 + a]) continue;
      const tx = a * 4, ty = b * 4;
      poly(x, [[tx - ty + 200, (tx + ty) / 2], [tx + 4 - ty + 200, (tx + 4 + ty) / 2], [tx + 4 - ty - 4 + 200, (tx + ty + 8) / 2], [tx - ty - 4 + 200, (tx + ty + 4) / 2]], '#0d0a14');
    }
    G.save.world.fog = btoa(String.fromCharCode(...this.fogBits));
  },
  markers() {
    const W = G.save.world, out = [];
    for (const k in POI.waystones) out.push({ x: POI.waystones[k][0], y: POI.waystones[k][1], c: W.ws[k] ? '#ffd36b' : '#6a6070', t: 'ws' });
    for (const k in POI.rifts) out.push({ x: POI.rifts[k][0], y: POI.rifts[k][1], c: W.bosses[k] ? '#6a6070' : { forest: '#7aaa52', fen: '#4ab0d0', peaks: '#ff6a2a', final: '#9b7bd0' }[k], t: 'rift' });
    return out;
  },
  drawMinimap() {
    const p = G.players[0];
    if (!p || !this.mapImg) return;
    const c = this.mmx, W = 84, H = 64;
    c.fillStyle = '#0d0a14'; c.fillRect(0, 0, W, H);
    if (G.level.kind !== 'overworld') {
      // rift: draw local level layout
      const L = G.level;
      const s = 2;
      for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
        const sx = (tx - p.x) - (ty - p.y), sy = ((tx - p.x) + (ty - p.y)) / 2;
        const X = W / 2 + sx * s / 2 * 1.4, Y = H / 2 + sy * s / 2 * 1.4;
        if (X < 0 || Y < 0 || X > W || Y > H) continue;
        if (!L.walkable(tx, ty)) continue;
        c.fillStyle = '#4a4058'; c.fillRect(X | 0, Y | 0, 2, 1);
      }
      for (const e of G.entities) if (e.type === 'mob' && !e.dead) { const sx = (e.x - p.x) - (e.y - p.y), sy = ((e.x - p.x) + (e.y - p.y)) / 2; c.fillStyle = e.boss ? '#ff8a3a' : '#e04040'; c.fillRect(W / 2 + sx * 1.4 - 1 | 0, H / 2 + sy * 1.4 | 0, 2, 2); }
      c.fillStyle = '#ffd36b'; c.fillRect(W / 2 - 1, H / 2 - 1, 3, 3);
      return;
    }
    this.revealAround(p.x, p.y);
    this.composeFog();
    const sx = p.x - p.y + 200, sy = (p.x + p.y) / 2;
    c.imageSmoothingEnabled = false;
    c.drawImage(this.fog, Math.round(sx - W / 2), Math.round(sy - H / 2), W, H, 0, 0, W, H);
    const plot = (x, y, col, s = 2) => { const mx = x - y + 200 - sx + W / 2, my = (x + y) / 2 - sy + H / 2; if (mx < 0 || my < 0 || mx > W || my > H) return; c.fillStyle = col; c.fillRect(Math.round(mx - s / 2), Math.round(my - s / 2), s, s); };
    for (const m of this.markers()) plot(m.x, m.y, m.c, 3);
    for (const e of G.entities) if (e.type === 'mob' && !e.dead && e.team === 1 && e.state !== 'idle') plot(e.x, e.y, e.elite ? '#ffb03a' : '#e04040', 2);
    const q = G.questMarker;
    if (q) plot(q.x, q.y, Math.floor(G.time * 3) % 2 ? '#ffffff' : '#ffd36b', 3);
    for (const pl of G.players) plot(pl.x, pl.y, pl === p ? '#ffffff' : '#7ad0ff', 3);
  },
  updateHud() {
    if (!this.hudBuilt) return;
    const h = $('#hud');
    const ps = G.players.filter((p) => p.local);
    // frames
    const frames = $('.frames', h);
    const sig = ps.map((p) => p.id).join(',') + (G.activePet ? 'p' : '');
    if (this.last.frames !== sig) {
      this.last.frames = sig;
      frames.innerHTML = ps.map((p, i) => `<div class="pframe" data-i="${i}"><div class="nm"><span class="pn"></span><span class="lv"></span></div>
        <div class="bar hp"><b></b><i></i><span></span></div><div class="bar focus"><i></i></div><div class="bar xp"><i></i></div>
        <div class="row"><div class="flasks"></div><div class="buffs"></div></div>${i === 0 ? '<div class="pet hidden"><div class="dim pnm"></div><div class="bar"><i></i></div></div>' : ''}</div>`).join('');
      this.last.f = {};
    }
    ps.forEach((p, i) => {
      const f = frames.children[i]; if (!f) return;
      const k = (n, v) => { const key = i + n; if (this.last.f[key] !== v) { this.last.f[key] = v; return true; } return false; };
      if (k('nm', p.name)) $('.pn', f).textContent = p.name;
      if (k('lv', p.hero.level + (p.hero.pts ? '+' : ''))) $('.lv', f).innerHTML = `Lv ${p.hero.level}${p.hero.pts ? ' <span class="gold">★</span>' : ''}`;
      const hpw = clamp(p.hp / p.maxHp, 0, 1);
      if (k('hp', Math.round(hpw * 200))) { $('.hp i', f).style.width = hpw * 100 + '%'; $('.hp span', f).textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`; }
      const ghost = p._ghost = Math.max(hpw, (p._ghost || 0) - 0.008);
      if (k('gh', Math.round(ghost * 200))) $('.hp b', f).style.width = ghost * 100 + '%';
      const fw = clamp(p.focus / p.focusMax, 0, 1);
      if (k('fo', Math.round(fw * 100))) $('.focus i', f).style.width = fw * 100 + '%';
      const xw = p.hero.xp / xpNeed(p.hero.level);
      if (k('xp', Math.round(xw * 200))) $('.xp i', f).style.width = clamp(xw, 0, 1) * 100 + '%';
      const fl = p.hero.flask;
      const fsig = fl.max + ':' + Math.floor(fl.charges * 10);
      if (k('fl', fsig)) {
        let s = '';
        for (let j = 0; j < fl.max; j++) { const v = clamp(fl.charges - j, 0, 1); s += v >= 1 ? '<i class="full"></i>' : v > 0 ? `<i class="part" style="--p:${Math.round(v * 100)}%"></i>` : '<i></i>'; }
        $('.flasks', f).innerHTML = s;
      }
      const bl = [];
      if (p.buffs.brand) bl.push('<span class="ember">Brand</span>');
      if (p.st.burn) bl.push('<span class="ember">Burn</span>');
      if (p.st.chill) bl.push('<span class="blue">Chill</span>');
      if (p.st.shock) bl.push('<span class="purple">Shock</span>');
      if (p.st.wet) bl.push('<span class="blue">Wet</span>');
      if (p.st.poison) bl.push('<span class="green">Poison</span>');
      if (G.save.buffMeal) bl.push(`<span class="gold">${G.save.buffMeal.n}</span>`);
      const bs = bl.join('');
      if (k('bf', bs)) $('.buffs', f).innerHTML = bs;
      if (i === 0) {
        const pet = G.activePet;
        const pe = $('.pet', f);
        if (pet && !pet.removed) {
          pe.classList.remove('hidden');
          if (k('pn', pet.name + pet.lvl)) $('.pnm', pe).textContent = `${pet.name} Lv${pet.lvl}${pet.dead ? ' (down)' : ''}`;
          if (k('ph', Math.round(pet.hp / pet.maxHp * 50) + (pet.dead ? 'd' : ''))) $('.bar i', pe).style.width = (pet.dead ? 0 : pet.hp / pet.maxHp * 100) + '%';
        } else pe.classList.add('hidden');
      }
    });
    // skill bar (player 0)
    const p = ps[0];
    if (p) this.updateSkillbar(p);
    // area + clock
    const t = G.dayTime, hh = Math.floor(t * 24), mm = Math.floor((t * 24 % 1) * 60 / 15) * 15;
    const area = (G.rift ? G.rift.name : G.areaName) + (G.level.kind === 'overworld' ? `  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` : '');
    if (this.last.area !== area) { this.last.area = area; $('.area', h).textContent = area; }
    this.drawMinimap();
    // tracker
    const tr = G.tracker || '';
    if (this.last.tr !== tr) { this.last.tr = tr; $('.tracker', h).innerHTML = tr; }
    // boss bar
    const bb = $('.bossbar', h);
    const boss = G.bossFight;
    if (boss && !boss.dead) {
      bb.classList.remove('hidden');
      const sigb = boss.name + Math.round(boss.hp / boss.maxHp * 300) + ':' + Math.round(boss.poise / boss.maxPoise * 50) + (boss.staggerT > 0) + (boss.st.shroud && !boss.st.revealed ? 's' : '');
      if (this.last.boss !== sigb) {
        this.last.boss = sigb;
        bb.innerHTML = `<div class="gold">${esc(boss.name)}${boss.subtitle ? ` <span class="dim">— ${esc(boss.subtitle)}</span>` : ''}</div><div class="bar"><i style="width:${clamp(boss.hp / boss.maxHp, 0, 1) * 100}%"></i></div>
        <div class="bar poise"><i style="width:${boss.staggerT > 0 ? 100 : clamp(1 - boss.poise / boss.maxPoise, 0, 1) * 100}%"></i></div>${boss.st.shroud && !boss.st.revealed ? `<div class="purple">Shrouded — use Lantern Flare ${this.key('flare')}</div>` : boss.staggerT > 0 ? '<div class="gold">STAGGERED — strike now!</div>' : ''}`;
      }
    } else if (!bb.classList.contains('hidden')) bb.classList.add('hidden');
    const sb = $('.siegebar', h);
    if (G.siege && G.siege.hud) { sb.classList.remove('hidden'); if (this.last.sg !== G.siege.hud) { this.last.sg = G.siege.hud; sb.innerHTML = G.siege.hud; } } else sb.classList.add('hidden');
    // interaction prompt
    const pr = $('#prompt');
    const it = G.interactTarget;
    const showPrompt = it && !this.anyOpen;
    if (showPrompt) {
      const l = it.o.label || it.o.prompt || 'Interact';
      const kk = input.lastDevice === 'pad' ? 'A' : input.lastDevice === 'touch' ? '☛' : 'F';
      const s = `<b>[${kk}]</b> ${esc(l)}`;
      if (this.last.pr !== s) { this.last.pr = s; pr.innerHTML = s; }
      pr.classList.remove('hidden');
    } else pr.classList.add('hidden');
    if (this.touchOn) this.updateTouch(p);
  },
  updateSkillbar(p) {
    const bar = $('.skillbar');
    const dev = input.lastDevice;
    const sig = p.hero.skills.join() + p.hero.level + dev + p.calling;
    if (this.last.sb !== sig) {
      this.last.sb = sig;
      const keys = ['skill1', 'skill2', 'skill3', 'skill4'];
      let html = `<div class="sk small" data-s="atk"><canvas width="16" height="16"></canvas><span class="key">${label('attack')}</span></div>`;
      p.hero.skills.forEach((id, i) => { html += `<div class="sk" data-s="${i}"><canvas width="16" height="16"></canvas><div class="cd"></div><div class="cdt"></div><span class="chg"></span><span class="key">${label(keys[i])}</span></div>`; });
      html += `<div class="sk small" data-s="dodge"><canvas width="16" height="16"></canvas><div class="cd"></div><span class="chg"></span><span class="key">${label('dodge')}</span></div>`;
      html += `<div class="sk small" data-s="flare"><canvas width="16" height="16"></canvas><div class="cd"></div><div class="cdt"></div><span class="key">${label('flare')}</span></div>`;
      bar.innerHTML = html;
      bar.querySelectorAll('.sk').forEach((s) => {
        const k = s.dataset.s, cv = s.querySelector('canvas').getContext('2d');
        const id = k === 'atk' ? 'atk_' + p.calling : k === 'dodge' ? 'dodge' : k === 'flare' ? 'flare' : p.hero.skills[+k];
        if (id) cv.drawImage(skillIcon(id), 0, 0);
        if (id && SKILLS[id] && SKILLS[id].lvl > p.hero.level) s.classList.add('locked');
      });
      this.last.cd = {};
    }
    const sks = bar.children;
    for (let i = 0; i < 4; i++) {
      const s = sks[i + 1]; const id = p.hero.skills[i]; if (!s || !id) continue;
      const sk = SKILLS[id];
      const cd = p.cds[id] || 0, max = p.skillCd(id);
      const ch = p.skillCharges[id] ?? p.maxCharges(id);
      const ready = ch > 0;
      const v = (ready ? 0 : Math.round(cd / max * 20)) + ':' + ch + ':' + (p.focus < sk.cost) + ':' + Math.ceil(cd);
      if (this.last.cd[i] !== v) {
        this.last.cd[i] = v;
        s.querySelector('.cd').style.height = ready ? '0%' : (cd / max * 100) + '%';
        s.querySelector('.cdt').textContent = !ready && cd > 0 ? Math.ceil(cd) : '';
        s.querySelector('.chg').textContent = p.maxCharges(id) > 1 ? ch : '';
        s.classList.toggle('nofocus', p.focus < sk.cost);
      }
    }
    const dg = sks[5], fl = sks[6];
    if (dg) { const v = p.dodgeCharges + ':' + Math.round(p.dodgeRecharge * 10); if (this.last.cd.d !== v) { this.last.cd.d = v; dg.querySelector('.cd').style.height = p.dodgeCharges > 0 ? '0%' : (100 - p.dodgeRecharge / 1.1 * 100) + '%'; dg.querySelector('.chg').textContent = p.dodgeCharges; } }
    if (fl) { const v = Math.ceil(p.flareCd); if (this.last.cd.f !== v) { this.last.cd.f = v; fl.querySelector('.cd').style.height = p.flareCd > 0 ? (p.flareCd / p.flareCdMax() * 100) + '%' : '0%'; fl.querySelector('.cdt').textContent = p.flareCd > 0 ? v : ''; } }
  },

  // ---- touch controls ----
  enableTouch() {
    if (this.touchOn) return;
    this.touchOn = true;
    document.body.classList.add('touch');
    const t = $('#touch');
    t.classList.remove('hidden');
    const B = (id, x, y, s, html) => `<div class="tb" data-b="${id}" style="right:calc(var(--gu)*${x} + env(safe-area-inset-right));bottom:calc(var(--gu)*${y} + env(safe-area-inset-bottom));width:calc(var(--gu)*${s});height:calc(var(--gu)*${s})">${html || ''}<div class="cd"></div></div>`;
    t.innerHTML = `<div class="stickzone"></div><div class="stick hidden"></div><div class="knob hidden"></div>` +
      B('attack', 22, 22, 64, '<canvas width="16" height="16"></canvas>') + B('skill1', 96, 18, 42, '<canvas width="16" height="16"></canvas>') + B('skill2', 92, 66, 42, '<canvas width="16" height="16"></canvas>') +
      B('skill3', 56, 98, 42, '<canvas width="16" height="16"></canvas>') + B('skill4', 10, 100, 42, '<canvas width="16" height="16"></canvas>') + B('dodge', 140, 14, 40, '<canvas width="16" height="16"></canvas>') +
      B('flare', 140, 60, 34, '<canvas width="16" height="16"></canvas>') + B('flask', 134, 104, 30, '♥') + B('interact', 96, 116, 34, '☛') +
      `<div class="tb" data-b="pause" style="left:50%;margin-left:calc(var(--gu)*-15);top:calc(var(--gu)*6 + env(safe-area-inset-top));width:calc(var(--gu)*30);height:calc(var(--gu)*30)">≡</div>`;
    const tc = input.touch;
    const zone = $('.stickzone', t), stick = $('.stick', t), knob = $('.knob', t);
    let sid = null, ox = 0, oy = 0;
    const R0 = () => 28 * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gu'));
    zone.addEventListener('pointerdown', (e) => { sid = e.pointerId; ox = e.clientX; oy = e.clientY; zone.setPointerCapture(sid); stick.classList.remove('hidden'); knob.classList.remove('hidden'); stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; knob.style.left = ox + 'px'; knob.style.top = oy + 'px'; tc.stick = { x: 0, y: 0 }; input.lastDevice = 'touch'; });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId !== sid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const r = R0(); const l = Math.hypot(dx, dy); if (l > r) { dx = dx / l * r; dy = dy / l * r; } knob.style.left = ox + dx + 'px'; knob.style.top = oy + dy + 'px'; tc.stick = { x: dx / r, y: dy / r }; });
    const end = (e) => { if (e.pointerId !== sid) return; sid = null; tc.stick = null; stick.classList.add('hidden'); knob.classList.add('hidden'); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    t.querySelectorAll('.tb').forEach((b) => {
      const id = b.dataset.b;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); tc.buttons[id] = true; tc.pressed[id] = true; b.classList.add('on'); input.lastDevice = 'touch'; b.setPointerCapture(e.pointerId); if (id === 'pause') this.open('menu', {}); });
      const up = () => { tc.buttons[id] = false; b.classList.remove('on'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    this.last.touchSig = null;
  },
  updateTouch(p) {
    if (!p) return;
    const t = $('#touch');
    const sig = p.hero.skills.join() + p.calling;
    if (this.last.touchSig !== sig) {
      this.last.touchSig = sig;
      const set = (b, id) => { const c = t.querySelector(`[data-b="${b}"] canvas`); if (c && id) { const x = c.getContext('2d'); x.clearRect(0, 0, 16, 16); x.drawImage(skillIcon(id), 0, 0); } };
      set('attack', 'atk_' + p.calling); set('dodge', 'dodge'); set('flare', 'flare');
      p.hero.skills.forEach((id, i) => set('skill' + (i + 1), id));
    }
    p.hero.skills.forEach((id, i) => {
      const b = t.querySelector(`[data-b="skill${i + 1}"] .cd`); if (!b || !id) return;
      const cd = p.cds[id] || 0, max = p.skillCd(id), ch = p.skillCharges[id] ?? 1;
      b.style.setProperty('--p', (ch > 0 ? 0 : cd / max * 100) + '%');
    });
    const fb = t.querySelector('[data-b="flare"] .cd'); if (fb) fb.style.setProperty('--p', (p.flareCd > 0 ? p.flareCd / p.flareCdMax() * 100 : 0) + '%');
    const ib = t.querySelector('[data-b="interact"]'); if (ib) ib.style.opacity = G.interactTarget ? 1 : 0.35;
  },

  // ---- events from game ----
  levelUp(hero) {
    const unlocked = Object.entries(SKILLS).filter(([k, s]) => s.calling === hero.calling && s.lvl === hero.level).map(([k, s]) => s.name);
    this.toast(`<span class="gold">Level ${hero.level}!</span> ${hero.level - 1 <= 12 ? 'Talent point gained ★' : '+1 Glory'}${unlocked.length ? ` • New skill: <span class="gold">${unlocked.join(', ')}</span>` : ''}`, 4200);
    if (hero.level === 2) this.hint(`You earned a talent point! Open Talents with ${this.key('talents')} or the pause menu ${this.key('pause')}.`, 7000);
  },
  itemPicked(p, it) {
    if (!this._firstItem) { this._firstItem = true; this.hint(`Picked up gear. Press ${this.key('inventory')} to open your inventory and equip it.`, 6000); }
  },
  death() { this.open('death', {}); },
};

export function xpNeed(l) { return Math.round(40 * Math.pow(l, 1.6)); }

// ---------- pixel skill icons ----------
const iconCache = {};
export function skillIcon(id) {
  if (iconCache[id]) return iconCache[id];
  const c = makeCanvas(16, 16), x = c.getContext('2d');
  const bg = { phys: '#3a3442', fire: '#4a2018', frost: '#18304a', storm: '#30204a' };
  const sk = SKILLS[id];
  rect(x, 0, 0, 16, 16, bg[sk ? sk.elem : 'phys'] || '#3a3442');
  const W = '#ffffff';
  switch (id) {
    case 'atk_vanguard': line(x, 3, 12, 12, 3, '#d8dce8'); line(x, 4, 12, 13, 3, W); rect(x, 3, 10, 4, 1, '#c8a040'); rect(x, 2, 12, 2, 2, '#6e4a2a'); break;
    case 'atk_ranger': for (let i = 0; i < 11; i++) dot(x, 4 + Math.round(Math.sin(i / 10 * Math.PI) * 3), 2 + i, '#c8a070'); line(x, 4, 2, 4, 12, '#e8e0c8'); line(x, 5, 7, 13, 7, '#d8dce8'); dot(x, 13, 7, W); break;
    case 'atk_arcanist': line(x, 4, 14, 9, 5, '#8a5e36'); ellipse(x, 10, 4, 2.5, 2.5, '#7ad0ff'); dot(x, 9, 3, W); break;
    case 'dodge': ellipse(x, 8, 9, 5, 4, '#6a7a92'); line(x, 2, 12, 13, 12, '#c8b890'); for (let i = 0; i < 3; i++) line(x, 1 + i * 2, 5 + i * 2, 4 + i * 2, 5 + i * 2, '#a898b8'); break;
    case 'flare': ellipse(x, 8, 8, 6, 6, '#c8402a'); ellipse(x, 8, 8, 4, 4, '#ffb03a'); ellipse(x, 8, 8, 2, 2, '#fff0a0'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; dot(x, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, '#fff2a0'); } break;
    case 'dash': for (let i = 0; i < 3; i++) line(x, 2, 5 + i * 3, 8, 5 + i * 3, '#8a8a9a'); line(x, 7, 12, 14, 3, '#d8dce8'); line(x, 8, 12, 15, 3, W); break;
    case 'bulwark': case 'shield': poly(x, [[3, 3], [13, 3], [13, 9], [8, 14], [3, 9]], '#7a5a3a'); poly(x, [[4, 4], [12, 4], [12, 9], [8, 13], [4, 9]], '#c8a040'); rect(x, 7, 5, 2, 6, '#7a5a3a'); break;
    case 'whirl': for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 3.5, r = 1 + i * 0.32; dot(x, 8 + Math.cos(a) * r, 8 + Math.sin(a) * r * 0.8, i > 14 ? W : '#d8dce8'); } break;
    case 'brand': line(x, 4, 13, 12, 3, '#d8dce8'); for (let i = 0; i < 6; i++) dot(x, 6 + i, 9 - i, '#ffb03a'); poly(x, [[10, 2], [14, 6], [11, 8]], '#ff6a2a'); dot(x, 12, 4, '#fff0a0'); break;
    case 'split': rect(x, 2, 11, 12, 3, '#6b5a42'); line(x, 8, 11, 5, 14, '#140c1c'); line(x, 8, 11, 11, 14, '#140c1c'); rect(x, 6, 2, 4, 6, '#8a92a4'); rect(x, 7, 7, 2, 4, '#6e4a2a'); break;
    case 'volley': for (let i = -2; i <= 2; i++) line(x, 3, 8, 13, 8 + i * 2.5, i === 0 ? W : '#d8dce8'); break;
    case 'trap': ellipse(x, 8, 10, 6, 3, '#2a4a6a'); ellipse(x, 8, 10, 3, 2, '#8ad8ff'); for (let i = 0; i < 4; i++) dot(x, 3 + i * 3.3, 6 + (i % 2), '#c8f0ff'); break;
    case 'vault': for (let i = 0; i < 10; i++) { const a = Math.PI + i / 9 * Math.PI; dot(x, 8 + Math.cos(a) * 5, 9 + Math.sin(a) * 5, '#c8b890'); } poly(x, [[12, 7], [15, 9], [12, 11]], W); break;
    case 'storm': line(x, 2, 13, 14, 3, '#c8a0ff'); line(x, 8, 4, 6, 8, W); line(x, 6, 8, 10, 8, W); line(x, 10, 8, 8, 12, W); break;
    case 'rain': for (let i = 0; i < 6; i++) line(x, 2 + i * 2.4, 2 + (i % 2) * 3, 2 + i * 2.4, 6 + (i % 2) * 3, '#d8dce8'); ellipse(x, 8, 13, 6, 2, '#5a5a6a'); break;
    case 'fireball': ellipse(x, 9, 7, 4, 4, '#c8402a'); ellipse(x, 9, 7, 3, 3, '#ffb03a'); ellipse(x, 10, 6, 1.5, 1.5, '#fff0a0'); for (let i = 0; i < 4; i++) dot(x, 3 + i, 12 - i, '#ff6a2a'); break;
    case 'nova': for (let r = 2; r <= 6; r += 2) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; dot(x, 8 + Math.cos(a) * r, 8 + Math.sin(a) * r, r === 6 ? '#e8f8ff' : '#8ad8ff'); } break;
    case 'blink': ellipse(x, 4, 11, 2, 3, '#5a3a7a'); ellipse(x, 12, 5, 2, 3, '#c8a0ff'); line(x, 5, 10, 11, 6, W); break;
    case 'chain': line(x, 2, 12, 6, 6, '#c8a0ff'); line(x, 6, 6, 10, 10, W); line(x, 10, 10, 14, 3, '#c8a0ff'); for (const [a, b] of [[2, 12], [6, 6], [10, 10], [14, 3]]) rect(x, a - 1, b - 1, 2, 2, '#ffffff'); break;
    case 'meteor': ellipse(x, 10, 10, 4, 4, '#5a4a4a'); ellipse(x, 10, 10, 3, 3, '#ff8a3a'); for (let i = 0; i < 5; i++) dot(x, 2 + i, 2 + i, i % 2 ? '#ffb03a' : '#ff6a2a'); break;
    default: rect(x, 4, 4, 8, 8, '#8a8a9a');
  }
  x.strokeStyle = 'rgba(0,0,0,0)';
  iconCache[id] = c;
  return c;
}
