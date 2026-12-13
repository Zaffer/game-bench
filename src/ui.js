// DOM UI: HUD, toasts, banners, dialogue, modal windows, menus. Fully navigable by mouse, touch, keyboard and gamepad.
import { G } from './state.js';
import { el, clamp, dist, fmtNum } from './util.js';
import { Input, glyph, consume } from './input.js';
import { iconURL, spriteURL } from './sprites_icons.js';
import { sfx, applyVolumes } from './snd.js';
import { RARITY, SLOTS, SLOT_NAMES, SKILLS, PASSIVES, TREES, ITEMS, PETS, PET_ABILITY, PET_ELEM, xpToNext, MAX_LEVEL, WEAPONS } from './data.js';
import { itemLines, itemTitle, itemScore, sellValue, addMat } from './items.js';
import { skillRank, skillDesc, passiveDesc, skillCost, skillCd } from './skills.js';
import { QUESTS, isActive, isDone, questProgressText, trackTarget, rewardXp } from './quests.js';
import { petMaxHp, petAtk, petSpd, petXpNext, setActivePet, feedPet, activePet } from './pets.js';
import { TERRAIN } from './sprites_world.js';
import { OBJ } from './world.js';
import { R, resize, isNight } from './render.js';

const $ = (id) => document.getElementById(id);
// DOM append() stringifies null/false; our builders pass optional children, so filter them out once here.
const _append = Element.prototype.append;
Element.prototype.append = function (...kids) { return _append.apply(this, kids.filter((k) => k != null && k !== false)); };
export const ic = (name, cls = 'ic') => el('img', { class: cls, src: iconURL(G.S, name), alt: '' });
const stack = []; // open modals: {node, close, onNav}
let dlg = null;

// ---------------------------------------------------------------- toasts / banner / hint
// Fullscreen and "install as app" helpers (the manifest makes the installed app fullscreen by itself)
export const canFullscreen = () => !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
export const isInstalled = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const fsLabel = () => (document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen');
export function toggleFullscreen() {
  if (document.fullscreenElement) return document.exitFullscreen().catch(() => {});
  return document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => toast('Fullscreen is not available in this browser'));
}
export function fullscreenButton(cls = 'btn small') {
  return el('button', { class: cls, 'data-k': 'fs', 'data-fs': 1, onclick: () => { sfx('uiClick'); toggleFullscreen(); } }, fsLabel());
}
export function installButton(cls = 'btn small') {
  return el('button', { class: cls + ' install-only', 'data-k': 'install', onclick: async () => {
    const ev = G.installPrompt; if (!ev) return;
    sfx('uiClick'); ev.prompt(); try { await ev.userChoice; } catch (e) { /* dismissed */ }
    G.installPrompt = null; document.documentElement.classList.remove('can-install');
  } }, 'Install app');
}
document.addEventListener('fullscreenchange', () => { for (const b of document.querySelectorAll('[data-fs]')) b.textContent = fsLabel(); });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); G.installPrompt = e; document.documentElement.classList.add('can-install'); });
window.addEventListener('appinstalled', () => { G.installPrompt = null; document.documentElement.classList.remove('can-install'); });

export function toast(text, type = 'info', icon) {
  const box = $('toasts');
  const t = el('div', { class: 'toast ' + type }, icon ? ic(icon) : null, text);
  box.prepend(t);
  while (box.children.length > 6) box.lastChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 500); }, type === 'quest' || type === 'warn' || type === 'r4' ? 5200 : 3200);
  (G.log = G.log || []).push(text); if (G.log.length > 40) G.log.shift();
}
let bannerT = null;
const bannerQ = [];
export function banner(top, title, kind = '', sub = '') {
  if (bannerT) { bannerQ.push([top, title, kind, sub]); if (bannerQ.length > 3) bannerQ.shift(); return; }
  const b = $('banner');
  b.className = kind; $('banner-top').textContent = top || ''; $('banner-title').textContent = title; $('banner-sub').textContent = sub || '';
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  bannerT = setTimeout(() => { b.classList.add('out'); bannerT = setTimeout(() => { b.classList.add('hidden'); bannerT = null; if (bannerQ.length) banner(...bannerQ.shift()); }, 600); }, kind === 'zone' ? 1900 : 2800);
  (G.log = G.log || []).push(`[${top}] ${title}`);
}
const HINTS = {
  move: () => (Input.device === 'touch' ? 'Drag on the left side of the screen to move. Tap things to walk to them.' : Input.device === 'pad' ? 'Left stick to move. Right stick to aim.' : 'Move with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> — or just click where you want to go.'),
  combat: () => (Input.device === 'touch' ? 'Hold the sword button to attack. ROLL through red warnings — you can\'t be hurt mid-roll.' : Input.device === 'pad' ? '<kbd>A</kbd> attack · <kbd>B</kbd> dodge-roll · <kbd>LB</kbd> skill · <kbd>Y</kbd> flask. Roll through red warnings!' : 'Attack with <kbd>J</kbd> or click. <kbd>Space</kbd> dodge-rolls — you can\'t be hurt mid-roll. <kbd>1</kbd> uses your skill, <kbd>Q</kbd> drinks your flask.'),
  level: () => `You levelled up! Open <b>Skills</b> ${Input.device === 'kb' || Input.device === 'mouse' ? '(<kbd>K</kbd>)' : ''} to spend your skill point, and <b>Bag</b> ${Input.device === 'kb' || Input.device === 'mouse' ? '(<kbd>I</kbd>)' : ''} for attribute points.`,
  loot: () => 'New gear! Open your <b>Bag</b> to compare. Green arrows mark upgrades.',
  flask: () => 'Your flask refills when you rest at a waystone fire. Monsters return when you rest, too.',
  tame: () => 'A weakened beast! Press the Companion key ' + (glyph('pet') ? `(<kbd>${glyph('pet')}</kbd>)` : '') + ' with a Kinship Charm to befriend it.',
  night: () => 'Night falls. The Gloam sends hunting packs — more danger, better loot. Waystones are safe.',
  dungeon: () => 'Light the seal braziers hidden in this place to open the way to its heart.',
  elite: () => 'A glowing elite! Read its name — each word is a power. They always drop treasure.',
  weak: () => 'WEAK! Enemies take +50% damage from elements they fear. Fire burns beasts and plants; storm cracks shells.',
};
let hintT = null;
export function hint(id, force) {
  if (!HINTS[id] || (G.flags['hint_' + id] && !force)) return;
  G.flags['hint_' + id] = true;
  const h = $('hint'); h.innerHTML = HINTS[id](); h.classList.remove('hidden');
  clearTimeout(hintT); hintT = setTimeout(() => h.classList.add('hidden'), 9000);
}

// ---------------------------------------------------------------- focus / navigation
function topRoot() { return stack.length ? stack[stack.length - 1].node : dlg ? $('dialog') : G.screen ? $('screen-root') : null; }
function focusables(root) { return [...root.querySelectorAll('button:not(:disabled), input, select, textarea, [tabindex="0"]')].filter((e) => e.offsetParent !== null); }
export function focusFirst(root = topRoot(), sel) { if (!root) return; const t = (sel && root.querySelector(sel)) || root.querySelector('[data-autofocus]') || focusables(root)[0]; if (t) t.focus({ preventScroll: false }); }
function navMove(dir) {
  const root = topRoot(); if (!root) return;
  const els = focusables(root); if (!els.length) return;
  const cur = document.activeElement;
  if (!els.includes(cur)) { els[0].focus(); return; }
  if ((cur.tagName === 'INPUT' && cur.type === 'range') && (dir === 'left' || dir === 'right')) { cur.value = +cur.value + (dir === 'right' ? 1 : -1) * (+cur.step || 1); cur.dispatchEvent(new Event('input')); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bs = 1e9;
  for (const e of els) {
    if (e === cur) continue;
    const q = e.getBoundingClientRect(), ex = q.left + q.width / 2, ey = q.top + q.height / 2;
    let prim, sec;
    if (dir === 'left' || dir === 'right') { prim = dir === 'right' ? q.left - r.right + 1 : r.left - q.right + 1; if ((dir === 'right' ? ex - cx : cx - ex) < 4) continue; sec = Math.max(0, Math.max(q.top, r.top) - Math.min(q.bottom, r.bottom)) + Math.abs(ey - cy) * 0.15; }
    else { prim = dir === 'down' ? q.top - r.bottom + 1 : r.top - q.bottom + 1; if ((dir === 'down' ? ey - cy : cy - ey) < 4) continue; sec = Math.max(0, Math.max(q.left, r.left) - Math.min(q.right, r.right)) + Math.abs(ex - cx) * 0.15; }
    const s = Math.max(0, prim) + sec * 3;
    if (s < bs) { bs = s; best = e; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); sfx('uiHover', { vol: 0.5 }); }
}
export function uiNav() {
  const hasUi = stack.length > 0 || !!dlg || !!G.screen;
  Input.uiActive = hasUi;
  if (!Input.nav.length) return;
  const evs = Input.nav.splice(0);
  for (const ev of evs) {
    const top = stack[stack.length - 1];
    if (top && top.onNav && top.onNav(ev)) continue;
    if (ev === 'up' || ev === 'down' || ev === 'left' || ev === 'right') navMove(ev);
    else if (ev === 'ok') { const a = document.activeElement, root = topRoot(); if (a && a.click && root && root.contains(a)) a.click(); else if (root) { focusFirst(root); const b = document.activeElement; if (b && root.contains(b) && (G.screen || dlg) && !stack.length) b.click(); } }
    else if (ev === 'back') { if (top) { if (top.back) top.back(); else closeTop(); } else if (dlg) dlgBack(); }
    else if (ev === 'tabL' || ev === 'tabR') { if (top && top.tab) top.tab(ev === 'tabR' ? 1 : -1); else if (dlg && ev === 'tabR') { const a = document.activeElement; if (a && a.click) a.click(); } }
    else if (ev.startsWith('hot:')) { if (top && top.menu) { if (top.menuTab === ev.slice(4) || (ev.slice(4) === 'inv' && top.menuTab === 'inv')) closeTop(); else top.setTab(ev.slice(4)); } }
  }
}
function pushModal(node, o = {}) {
  const prevFocus = document.activeElement;
  const m = { node, prevFocus, ...o };
  (o.root || $('overlay-root')).append(node);
  stack.push(m);
  Input.uiActive = true;
  setTimeout(() => focusFirst(o.focusRoot || node), 0);
  m.close = () => { const i = stack.indexOf(m); if (i < 0) return; stack.splice(i, 1); node.remove(); if (o.onClose) o.onClose(); const t = topRoot(); if (t) focusFirst(t); else $('game').focus?.(); Input.uiActive = stack.length > 0 || !!dlg || !!G.screen; };
  return m;
}
export function closeTop() { const t = stack[stack.length - 1]; if (t && !t.locked) { sfx('uiClose'); t.close(); } }
export function closeAll() { while (stack.length) { const t = stack[stack.length - 1]; t.locked = false; t.close(); } }
export const uiOpen = () => stack.length > 0 || !!dlg;
// register a foreign overlay (e.g. the card game) so the nav layer treats it as the top window
export function registerOverlay(node, o = {}) { const m = { node, foreign: true, locked: true, ...o }; stack.push(m); m.close = () => { const i = stack.indexOf(m); if (i >= 0) stack.splice(i, 1); Input.uiActive = stack.length > 0 || !!dlg || !!G.screen; }; return m; }

// generic window. build(body, api) fills it; returns api {close, body, refresh, foot}
export function panel(o) {
  const body = el('div', { class: 'win-body' });
  const foot = o.foot ? el('div', { class: 'win-foot' }) : null;
  const title = el('div', { class: 'win-title' }, o.title || '');
  const win = el('div', { class: 'win ' + (o.cls || 'mid'), role: 'dialog', 'aria-label': o.title || '' },
    el('div', { class: 'win-head' }, o.icon ? ic(o.icon) : null, title, o.noClose ? null : el('button', { class: 'btn x', 'aria-label': 'Close', onclick: () => closeTop() }, '✕')),
    body, foot);
  const node = el('div', { class: 'modal', onpointerdown: (e) => { if (e.target === node && !o.noClose && !o.locked) closeTop(); } }, win);
  const api = { body, foot, title, win };
  api.refresh = () => { const a = document.activeElement; const key = a && a.dataset ? a.dataset.k : null; const sc = body.querySelector('.scroll'); const st = sc ? sc.scrollTop : 0; body.textContent = ''; if (foot) foot.textContent = ''; o.build(body, api); const sc2 = body.querySelector('.scroll'); if (sc2) sc2.scrollTop = st; const t = key && body.querySelector(`[data-k="${CSS.escape(key)}"]`); if (t) t.focus(); else if (!node.contains(document.activeElement)) focusFirst(node); };
  const m = pushModal(node, { onClose: o.onClose, locked: o.locked, back: o.back, onNav: o.onNav });
  api.close = m.close; api.modal = m;
  o.build(body, api);
  sfx('uiOpen');
  return api;
}
export function confirmBox(text, yes, yesLabel = 'Yes', noLabel = 'Cancel') {
  panel({ title: 'Confirm', cls: 'small', build: (b, api) => { b.append(el('p', { style: { margin: '0 0 1rem' } }, text), el('div', { class: 'row' }, el('button', { class: 'btn gold grow', onclick: () => { api.close(); yes(); } }, yesLabel), el('button', { class: 'btn grow', 'data-autofocus': true, onclick: () => api.close() }, noLabel))); } });
}

// ---------------------------------------------------------------- dialogue
let typeT = null;
function dlgBack() { if (!dlg) return; const btns = $('dlg-opts').querySelectorAll('button'); if (btns.length) btns[btns.length - 1].click(); }
export function talk(o) {
  const box = $('dialog');
  let i = 0;
  dlg = o; Input.uiActive = true;
  box.classList.remove('hidden');
  $('dlg-who').textContent = o.who || '';
  const face = $('dlg-face');
  const set = o.spr && G.S.human[o.spr];
  face.classList.toggle('none', !set);
  if (set) { const g = face.getContext('2d'); g.clearRect(0, 0, 20, 28); g.drawImage(set.fr.idle[0].c, 0, 0); }
  const end = (fn) => { if (dlg !== o) return; dlg = null; box.classList.add('hidden'); clearInterval(typeT); Input.uiActive = stack.length > 0 || !!G.screen; if (fn) fn(); };
  const show = () => {
    const line = o.lines[i] || '';
    const txt = $('dlg-text'), opts = $('dlg-opts');
    opts.textContent = ''; txt.textContent = '';
    let n = 0; clearInterval(typeT);
    const last = i >= o.lines.length - 1;
    const finish = () => { clearInterval(typeT); txt.textContent = line; n = line.length; };
    typeT = setInterval(() => { n += 2; txt.textContent = line.slice(0, n); if (n % 6 === 0) sfx('text', { vol: 0.35 }); if (n >= line.length) clearInterval(typeT); }, 16);
    const mkBtn = (label, fn, cls = '') => el('button', { class: 'btn ' + cls, onclick: () => { if (n < line.length) { finish(); return; } sfx('uiClick'); fn(); } }, label);
    if (!last) opts.append(mkBtn('Continue ▸', () => { i++; show(); }));
    else if (o.options && o.options.length) for (const op of o.options) opts.append(mkBtn(op.t, () => end(() => { if (op.fn) op.fn(); else if (o.onDone) o.onDone(); }), op.cls || ''));
    else opts.append(mkBtn(o.onDone ? 'Continue ▸' : 'Farewell', () => end(o.onDone)));
    setTimeout(() => { const b = opts.querySelector('button'); if (b) b.focus(); }, 0);
  };
  show();
}
export const inDialog = () => !!dlg;

// ---------------------------------------------------------------- HUD
const cache = {};
function setBar(id, frac) { frac = clamp(frac, 0, 1); const k = Math.round(frac * 200); if (cache[id] === k) return; cache[id] = k; $(id).style.transform = `scaleX(${frac})`; }
function setText(id, t) { if (cache[id] === t) return; cache[id] = t; $(id).textContent = t; }
function setHTML(id, t) { if (cache[id] === t) return; cache[id] = t; $(id).innerHTML = t; }
let hudT = 0, mmT = 0;
export function initUI() {
  document.querySelectorAll('img[data-ic]').forEach((im) => { im.src = iconURL(G.S, im.dataset.ic); });
  document.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', () => { sfx('uiClick'); openMenu(b.dataset.menu); b.blur(); }));
  // dialogs advance on tap anywhere in the box
  $('dialog').addEventListener('click', (e) => { if (e.target.tagName !== 'BUTTON') { const b = $('dlg-opts').querySelector('button'); if (b && $('dlg-opts').children.length === 1) b.click(); } });
  G.toast = toast; G.banner = banner; G.talk = talk; G.hint = hint; G.openMenu = openMenu;
}
export function showHUD(on) { $('hud').classList.toggle('hidden', !on); }
export function updateHUD(dt) {
  const p = G.player; if (!p) return;
  setBar('hp-fill', p.hp / p.maxHp); setBar('mp-fill', p.mp / p.maxMp); setBar('st-fill', p.sta / p.maxSta);
  setText('hp-txt', Math.ceil(p.hp) + ' / ' + p.maxHp); setText('mp-txt', Math.floor(p.mp) + ' / ' + p.maxMp);
  setText('plevel', '' + p.level);
  setBar('xp-fill', p.level >= MAX_LEVEL ? 1 : p.xp / xpToNext(p.level));
  // skill slots
  for (let i = 0; i < 4; i++) {
    const id = p.bar[i], s = $('slot-' + i);
    const key = 'slot' + i;
    if (cache[key] !== id) { cache[key] = id; const im = s.querySelector('.ic'); if (id) im.src = iconURL(G.S, SKILLS[id].icon); else im.removeAttribute('src'); s.classList.toggle('empty', !id); s.title = id ? SKILLS[id].name : 'Empty skill slot'; }
    if (id) {
      const cd = p.cds[id] || 0, max = skillCd(p, id);
      const h = cd > 0 ? Math.ceil((cd / max) * 20) * 5 : 0;
      if (cache[key + 'cd'] !== h) { if (cache[key + 'cd'] > 0 && h === 0) { s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); } cache[key + 'cd'] = h; s.querySelector('.cd').style.height = h + '%'; }
      const nm = p.mp < skillCost(p, id);
      if (cache[key + 'nm'] !== nm) { cache[key + 'nm'] = nm; s.classList.toggle('nomana', nm); }
    }
  }
  setText('flask-cnt', '' + p.flask);
  if (cache.flaskE !== (p.flask > 0)) { cache.flaskE = p.flask > 0; $('slot-flask').querySelector('.ic').src = iconURL(G.S, p.flask > 0 ? 'flask' : 'flaskEmpty'); }
  // boss
  const b = G.boss && !G.boss.dead && !G.boss.gone ? G.boss : null;
  if (cache.boss !== (b ? b.id : null)) { cache.boss = b ? b.id : null; $('bossbar').classList.toggle('hidden', !b); if (b) { $('boss-name').textContent = b.name; $('boss-title').textContent = b.def.title || ''; } }
  if (b) setBar('boss-fill', b.hp / b.maxHp);
  // interact prompt
  const f = G.focus;
  let pr = '';
  if (f && !uiOpen() && !G.screen) { const t = typeof f.prompt === 'function' ? f.prompt() : f.prompt; if (t) pr = (glyph('interact') ? `<kbd>${glyph('interact')}</kbd> ` : '') + t; }
  if (cache.prompt !== pr) { cache.prompt = pr; $('prompt').innerHTML = pr; $('prompt').classList.toggle('hidden', !pr); $('tb-inter').classList.toggle('hidden', !pr); }
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.25;
    // buffs & statuses
    let h = '';
    for (const bf of p.buffs) h += `<span class="buff">${bf.name}${bf.t < 60 ? ' ' + Math.ceil(bf.t) + 's' : ''}</span>`;
    for (const k in p.st) h += `<span class="buff bad">${k}</span>`;
    if (G.rift) h += `<span class="buff">Rift T${G.rift.tier} · Floor ${G.rift.floor}/${G.rift.floors}</span>`;
    setHTML('buffs', h);
    // pet
    const pet = activePet();
    $('petframe').classList.toggle('hidden', !pet);
    if (pet && G.pet) { if (cache.petSp !== pet.sp) { cache.petSp = pet.sp; $('pet-ic').src = spriteURL(G.S.mon[PETS[pet.sp].spr].r.move[0]); } $('pet-fill').style.width = (G.pet.dead ? 0 : Math.round((G.pet.hp / G.pet.maxHp) * 100)) + '%'; setText('pet-name', pet.name + ' ' + pet.lvl); $('petframe').classList.toggle('down', !!G.pet.dead); }
    // zone + clock
    const m = G.map;
    setText('zone', m.outdoor ? (G.zoneName || '') : m.name);
    const hr = Math.floor(G.dayTime * 24), mn = Math.floor((G.dayTime * 24 - hr) * 60 / 10) * 10;
    setText('clock', m.outdoor ? (isNight() ? '☾ ' : '☀ ') + String(hr).padStart(2, '0') + ':' + String(mn).padStart(2, '0') : '');
    // tracker
    let tr = '';
    const qid = G.tracked;
    if (G.duel) tr = G.duel.hud || '';
    else if (G.steadSiege) tr = G.steadHud();
    else if (G.boss && G.boss.shield) tr = `<div class="qn">Gloam Shield</div><div class="qs">Relight two braziers to break it (${G.map.inter.filter((i) => i.king && i.lit).length}/2)</div>`;
    else if (G.rift) tr = `<div class="qn">Gloam Rift · Tier ${G.rift.tier}</div><div class="qs">${G.rift.bossUp ? 'Slay the Rift Guardian' : G.rift.exitOpen ? 'Enter the portal' : `Purge the Gloam: ${Math.floor(G.rift.progress * 100)}%`}</div>`;
    else if (qid && isActive(qid)) {
      const Q = QUESTS[qid], q = G.quests[qid], st = Q.steps[q.step];
      tr = `<div class="qn">${Q.name}</div><div class="qs">${questProgressText(qid)}</div>`;
      if (st.subs) for (const s of st.subs) tr += `<div class="sub ${G.flags[s.flag] ? 'done' : ''}">${G.flags[s.flag] ? '✓' : '◇'} ${s.t}</div>`;
      const tg = trackTarget();
      if (tg) { const d = tg.map === G.map.id ? Math.round(dist(p.x, p.y, tg.x, tg.y)) : null; tr += `<div class="qd">${d !== null ? (d > 3 ? d + ' paces ' + compassWord(tg.x - p.x, tg.y - p.y) : 'here') : tg.label || ''}</div>`; }
    }
    setHTML('tracker', tr);
    // notify dots
    const nb = (menu, on) => { const b2 = document.querySelector(`[data-menu="${menu}"]`); if (b2) b2.classList.toggle('notify', !!on); };
    nb('skills', p.skillPts > 0); nb('inv', p.attrPts > 0 || p.inv.some((x) => x.isNew));
  }
  mmT -= dt;
  if (mmT <= 0) { mmT = 0.1; drawMinimap(); }
}
export function compassWord(dx, dy) {
  const a = Math.atan2((dx - dy), -(dx + dy)) * 180 / Math.PI; // 0 = screen north
  const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  return dirs[((Math.round(a / 45) % 8) + 8) % 8];
}

// ---------------------------------------------------------------- map imagery
const MAPCOL = {};
function tileColor(map, i) {
  const o = map.o[i];
  if (o) { const d = OBJ[o]; if (d.kind === 'block') return d.name.startsWith('gloam') ? '#5d3491' : d.name.includes('Snow') || d.name.includes('Ice') ? '#8fa3c2' : d.name.includes('Ash') ? '#2a2428' : '#6b6878'; if (d.kind === 'tall' && d.solid === 2) return d.name.includes('Snow') ? '#3f8a78' : d.name.includes('Ash') || d.name === 'dead' ? '#3a2a2a' : '#2c5a37'; }
  return TERRAIN[map.t[i]].map;
}
export function mapImage(map) {
  if (map.mapImg) return map.mapImg;
  const c = document.createElement('canvas'); c.width = map.w; c.height = map.h;
  map.mapImg = c; map.mapCtx = c.getContext('2d');
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) { const i = y * map.w + x; if (!map.t[i]) continue; if (map.explored[i]) map.mapCtx.fillStyle = tileColor(map, i); else if (map.outdoor) map.mapCtx.fillStyle = TERRAIN[map.t[i]].water ? '#15121f' : '#2a2438'; else continue; map.mapCtx.fillRect(x, y, 1, 1); }
  return c;
}
export function explore(map, px, py, r = 11, view = false) { // view: also chart everything the screen shows (wide screens see past r)
  mapImage(map);
  const g = map.mapCtx, x0 = Math.floor(px), y0 = Math.floor(py);
  const hw = view ? R.W / 32 : 0, hh = view ? R.H / 16 : 0, n = view ? Math.max(r, Math.ceil(R.viewR)) : r;
  const seen = (dx, dy) => dx * dx + dy * dy <= r * r || (Math.abs(dx - dy) < hw && Math.abs(dx + dy) < hh);
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
    if (!seen(dx, dy)) continue;
    const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
    const i = y * map.w + x; if (map.explored[i]) continue;
    map.explored[i] = 1;
    if (map.t[i]) { g.fillStyle = tileColor(map, i); g.fillRect(x, y, 1, 1); }
  }
  for (const it of map.inter) if (!it.seen && it.mapIcon && ((Math.abs(it.x - px) < 13 && Math.abs(it.y - py) < 13) || seen(it.x - px, it.y - py))) it.seen = true;
}
const ICON_COL = { camp: '#f29a4a', npc: '#f8e08a', dungeon: '#b783e6', chest: '#f2c14e', fish: '#5aa9e6', exit: '#f29a4a', brazier: '#f29a4a', tablet: '#fdeeb0', board: '#c8c2b4', arena: '#6cc56a', rift: '#b783e6', home: '#7ad86a' };
function drawIcons(g, map, tf, big) {
  const p = G.player;
  for (const it of map.inter) {
    if (!it.mapIcon || it.hidden) continue;
    if (!it.seen && !(it.kind === 'campfire' && it.lit)) continue;
    if (it.kind === 'chest' && it.opened) continue;
    if (it.kind === 'tablet' && it.read) continue;
    if (it.kind === 'brazier' && it.lit) continue;
    const [x, y] = tf(it.x, it.y);
    const s = big ? (it.mapIcon === 'camp' || it.mapIcon === 'home' || it.mapIcon === 'dungeon' ? 3 : 2) : 2;
    g.fillStyle = '#0d0a12'; g.fillRect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2);
    g.fillStyle = it.kind === 'campfire' && !it.lit ? '#7a5a4a' : ICON_COL[it.mapIcon] || '#fff'; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  const tg = trackTarget();
  if (tg && tg.map === map.id) { const [x, y] = tf(tg.x, tg.y); const k = 3 + Math.round(Math.sin(G.time * 5)); g.strokeStyle = '#f2c14e'; g.lineWidth = 2; g.strokeRect(x - k - 1, y - k - 1, k * 2 + 2, k * 2 + 2); }
  if (G.net && G.net.peers) for (const id in G.net.peers) { const q = G.net.peers[id]; if (q.map === map.id) { const [x, y] = tf(q.x, q.y); g.fillStyle = '#5ae0e6'; g.fillRect(x - 2, y - 2, 4, 4); } }
  const [x, y] = tf(p.x, p.y);
  g.fillStyle = '#0d0a12'; g.fillRect(x - 3, y - 3, 6, 6); g.fillStyle = '#ffffff'; g.fillRect(x - 2, y - 2, 4, 4);
}
function drawMinimap() {
  const cv = $('minimap'), g = cv.getContext('2d'), map = G.map, p = G.player;
  if (!map || !p) return;
  const img = mapImage(map);
  const W = cv.width, sc = map.outdoor ? 1.7 : 2.4;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0a12'; g.fillRect(0, 0, W, W);
  g.imageSmoothingEnabled = false;
  const c = 0.7071 * sc;
  g.setTransform(c, c, -c, c, W / 2, W / 2);
  g.drawImage(img, -p.x, -p.y);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const tf = (x, y) => { const dx = x - p.x, dy = y - p.y; return [Math.round(W / 2 + (dx - dy) * c), Math.round(W / 2 + (dx + dy) * c)]; };
  g.fillStyle = '#e0524a';
  for (const e of G.ents) if (e.isMon && !e.dead && (e.aggro || dist(e.x, e.y, p.x, p.y) < 12)) { const [x, y] = tf(e.x, e.y); const s = e.boss ? 3 : e.elite ? 2 : 1; if (e.elite) g.fillStyle = '#f2a43c'; g.fillRect(x - s, y - s, s * 2, s * 2); if (e.elite) g.fillStyle = '#e0524a'; }
  if (G.pet && !G.pet.dead) { const [x, y] = tf(G.pet.x, G.pet.y); g.fillStyle = '#6cc56a'; g.fillRect(x - 1, y - 1, 2, 2); }
  drawIcons(g, map, tf, false);
  // off-map quest arrow
  const tg = trackTarget();
  if (tg && tg.map === map.id) { const [x, y] = tf(tg.x, tg.y); const dx = x - W / 2, dy = y - W / 2, d = Math.hypot(dx, dy); if (d > W / 2 - 6) { const ax = W / 2 + (dx / d) * (W / 2 - 7), ay = W / 2 + (dy / d) * (W / 2 - 7); g.fillStyle = '#0d0a12'; g.fillRect(ax - 4, ay - 4, 8, 8); g.fillStyle = '#f2c14e'; g.fillRect(ax - 3, ay - 3, 6, 6); } }
}

// ---------------------------------------------------------------- the main menu window
const TABS = [['inv', 'Bag', 'bag'], ['skills', 'Skills', 'sk_spark'], ['map', 'Map', 'camp'], ['quests', 'Journal', 'quest'], ['pets', 'Pets', 'pet'], ['system', 'Menu', 'key']];
let menuApi = null;
export function openMenu(tab = 'inv') {
  if (G.screen || dlg || G.player.dead) return;
  if (tab === 'cards') { if (G.openDeck) G.openDeck(); return; }
  if (tab === 'help') tab = 'system';
  if (menuApi && stack.includes(menuApi.modal)) { if (menuApi.modal.menuTab === tab) { closeTop(); return; } menuApi.modal.setTab(tab); return; }
  const state = { tab, sel: null };
  const body = el('div', { class: 'win-body' });
  const tabsEl = el('div', { class: 'tabs', role: 'tablist' });
  const win = el('div', { class: 'win', role: 'dialog' }, el('div', { class: 'win-head' }, tabsEl, el('button', { class: 'btn x', 'aria-label': 'Close', onclick: () => closeTop() }, '✕')), body);
  const node = el('div', { class: 'modal', onpointerdown: (e) => { if (e.target === node) closeTop(); } }, win);
  const render = () => {
    tabsEl.textContent = '';
    for (const [id, label, icon] of TABS) tabsEl.append(el('button', { class: 'tab' + (id === state.tab ? ' on' : ''), 'data-k': 'tab_' + id, onclick: () => setTab(id) }, ic(icon), label));
    const a = document.activeElement, key = a && a.dataset ? a.dataset.k : null;
    const sc = body.querySelector('.scroll'), st = sc ? sc.scrollTop : 0;
    body.textContent = '';
    BUILD[state.tab](body, state, render);
    const sc2 = body.querySelector('.scroll'); if (sc2) sc2.scrollTop = st;
    const t = key && node.querySelector(`[data-k="${CSS.escape(key)}"]`);
    if (t) t.focus(); else focusFirst(body) ;
  };
  const setTab = (id) => { if (id === 'cards') { closeTop(); G.openDeck && G.openDeck(); return; } state.tab = id; state.sel = null; m.menuTab = id; sfx('uiTab'); render(); focusFirst(body); };
  const m = pushModal(node, { menu: true, focusRoot: body, tab: (d) => { const i = TABS.findIndex((t) => t[0] === state.tab); setTab(TABS[(i + d + TABS.length) % TABS.length][0]); }, onClose: () => { menuApi = null; G.player.inv.forEach((x) => { x.isNew = false; }); } });
  m.menuTab = tab; m.setTab = setTab;
  menuApi = { modal: m, render };
  render(); sfx('uiOpen');
}
export function refreshMenu() { if (menuApi && stack.includes(menuApi.modal)) menuApi.render(); }

function tipFor(it, cmp) {
  const d = el('div', { class: 'tip' }, el('div', { class: 'nm c' + it.rarity }, itemTitle(it)));
  for (const l of itemLines(it)) d.append(el('div', { class: l.c }, l.t));
  if (cmp && cmp !== it) { const a = itemScore(it), b = itemScore(cmp); const df = Math.round(((a - b) / Math.max(1, b)) * 100); d.append(el('div', { class: 'cmp ' + (df >= 0 ? 'good' : 'bad') }, `${df >= 0 ? '▲ +' : '▼ '}${df}% vs equipped (${itemTitle(cmp)})`)); }
  return d;
}
export { tipFor };
function itemCell(it, o = {}) {
  const c = el('button', { class: `cell r${it.rarity}` + (o.sel ? ' sel' : ''), 'data-k': o.k || it.uid, title: itemTitle(it), onclick: o.onclick, onfocus: o.onfocus, onmouseenter: o.onfocus }, ic(it.icon));
  if (it.isNew) c.append(el('span', { class: 'new' }, 'NEW'));
  if (o.cmp !== undefined && o.cmp !== 0) c.append(el('span', { class: o.cmp > 0 ? 'up' : 'dn' }, o.cmp > 0 ? '▲' : '▼'));
  if (it.up) c.append(el('span', { class: 'q' }, '+' + it.up));
  return c;
}
export { itemCell };
const ATTR_INFO = { might: ['Might', '+2% weapon damage'], grace: ['Grace', '+crit, +attack speed, +stamina'], wit: ['Wit', '+2.5% skill power, +4 mana'], vigor: ['Vigor', '+10 life, +resist'] };

const BUILD = {
  inv(body, st, render) {
    const p = G.player, s = p.stats;
    const detail = el('div', { class: 'box detail' });
    const showItem = (it, where) => {
      detail.textContent = '';
      if (!it) { detail.append(el('div', { class: 'dim' }, 'Select an item to inspect it. Activate it twice to equip.')); return; }
      detail.append(tipFor(it, where === 'inv' ? p.eq[it.slot] : null));
      const row = el('div', { class: 'row', style: { marginTop: '0.4rem', flexWrap: 'wrap' } });
      if (where === 'inv') row.append(el('button', { class: 'btn gold small', onclick: () => { p.equip(it); st.sel = null; render(); } }, 'Equip'), el('button', { class: 'btn small danger', onclick: () => { p.inv.splice(p.inv.indexOf(it), 1); p.gold += Math.ceil(sellValue(it) * 0.5); sfx('gold'); st.sel = null; render(); } }, `Scrap (+${Math.ceil(sellValue(it) * 0.5)}g)`));
      else row.append(el('button', { class: 'btn small', onclick: () => { p.unequip(it.slot); st.sel = null; render(); } }, 'Unequip'));
      detail.append(row);
    };
    const showMat = (id) => {
      const d = ITEMS[id]; detail.textContent = '';
      detail.append(el('div', { class: 'tip' }, el('div', { class: 'nm' }, d.name + ' ×' + p.mats[id]), el('div', {}, d.desc)));
      const row = el('div', { class: 'row', style: { marginTop: '0.4rem' } });
      if (d.kind === 'food') row.append(el('button', { class: 'btn gold small', onclick: () => { p.mats[id]--; p.addBuff(d.buff); sfx('potion'); toast('You eat the ' + d.name + '.', 'info', d.icon); render(); } }, 'Eat'));
      if (id === 'packCard') row.append(el('button', { class: 'btn gold small', onclick: () => { G.openPack && G.openPack(); render(); } }, 'Open'));
      detail.append(row);
    };
    // left: equipment + stats
    const eq = el('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(3, 1fr)' } });
    for (const slot of SLOTS) {
      const it = p.eq[slot];
      if (it) eq.append(itemCell(it, { k: 'eq_' + slot, sel: st.sel === it, onclick: () => { if (st.sel === it) { p.unequip(slot); st.sel = null; render(); } else { st.sel = it; st.where = 'eq'; render(); } }, onfocus: () => showItem(it, 'eq') }));
      else eq.append(el('button', { class: 'cell slotE empty', 'data-slot': SLOT_NAMES[slot], 'data-k': 'eq_' + slot, disabled: true }, ic(slot === 'weapon' ? 'sword' : slot)));
    }
    const stat = (n, v) => el('div', { class: 'stat' }, el('span', { class: 'dim' }, n), el('b', {}, v));
    const wd = p.weaponDef();
    const stats = el('div', { class: 'box' },
      stat('Damage', `${Math.round(s.wmin * s.dmgMult)}–${Math.round(s.wmax * s.dmgMult)}`), stat('Attacks / s', (wd.spd * s.atkSpdMult).toFixed(2)), stat('Crit', `${Math.round(s.crit)}% ×${(s.critDmg / 100).toFixed(2)}`), stat('Skill power', Math.round(s.skillMult * 100) + '%'),
      stat('Armor', s.armor), stat('Resist', Math.round(Math.min(60, s.res)) + '%'), stat('Move speed', Math.round(s.moveSpd / 4.7 * 100) + '%'), stat('Magic find', '+' + s.mf + '%'));
    const attrs = el('div', { class: 'box' }, el('h3', {}, 'Attributes' + (p.attrPts ? ` — ${p.attrPts} to spend` : '')));
    for (const k in ATTR_INFO) attrs.append(el('div', { class: 'attr' }, el('span', {}, ATTR_INFO[k][0], el('small', {}, ATTR_INFO[k][1])), el('b', {}, s[k]), el('button', { class: 'btn', 'data-k': 'attr_' + k, disabled: !p.attrPts, 'aria-label': 'Raise ' + k, onclick: () => { p.attr[k]++; p.attrPts--; p.recalc(); sfx('uiClick'); render(); } }, '+')));
    // right: bag
    const grid = el('div', { class: 'grid' });
    const sorted = p.inv;
    for (const it of sorted) {
      const cur = p.eq[it.slot];
      const cmp = cur ? Math.sign(Math.round(itemScore(it) - itemScore(cur))) : 1;
      grid.append(itemCell(it, { cmp, sel: st.sel === it, onclick: () => { if (st.sel === it) { p.equip(it); st.sel = null; render(); } else { st.sel = it; st.where = 'inv'; render(); } }, onfocus: () => showItem(it, 'inv') }));
    }
    for (let i = p.inv.length; i < Math.min(p.bagSize, Math.max(18, p.inv.length + 6)); i++) grid.append(el('div', { class: 'cell' }));
    const mats = el('div', { class: 'grid' });
    for (const id in p.mats) if (p.mats[id] > 0 && ITEMS[id]) mats.append(el('button', { class: 'cell', 'data-k': 'mat_' + id, title: ITEMS[id].name, onclick: () => showMat(id), onfocus: () => showMat(id), onmouseenter: () => showMat(id) }, ic(ITEMS[id].icon), el('span', { class: 'q' }, p.mats[id])));
    body.append(el('div', { class: 'cols' },
      el('div', { class: 'col fix scroll' }, el('h3', {}, `${p.name} · Level ${p.level}`), eq, stats, attrs),
      el('div', { class: 'col' }, el('div', { class: 'row' }, el('h3', { class: 'grow' }, `Bag ${p.inv.length}/${p.bagSize}`), el('span', { class: 'gold' }, ic('coin'), ' ' + fmtNum(p.gold)), el('button', { class: 'btn small', 'data-k': 'sortbag', onclick: () => { p.inv.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || b.rarity - a.rarity || itemScore(b) - itemScore(a)); render(); } }, 'Sort')),
        el('div', { class: 'scroll' }, grid, el('h3', { style: { marginTop: '0.6rem' } }, 'Materials & Supplies'), mats), detail)));
    showItem(st.sel && (p.inv.includes(st.sel) || Object.values(p.eq).includes(st.sel)) ? st.sel : null, st.where);
  },
  skills(body, st, render) {
    const p = G.player;
    const detail = el('div', { class: 'box scroll' });
    const show = (id, passive) => {
      st.sel = id; st.passive = passive;
      detail.textContent = '';
      const d = passive ? PASSIVES[id] : SKILLS[id];
      const r = passive ? p.passives[id] || 0 : p.skills[id] || 0, max = passive ? d.max : 5;
      detail.append(el('div', { class: 'row' }, ic(d.icon), el('div', { class: 'grow' }, el('b', { class: 'gold' }, d.name), el('div', { class: 'dim', style: { fontSize: '0.8rem' } }, `${TREES[d.tree].name} · ${passive ? 'Passive' : 'Skill'} · Rank ${r}/${max}`))));
      if (passive) {
        detail.append(el('p', { style: { margin: '0.4rem 0' } }, passiveDesc(d.desc, Math.max(1, r))));
        if (r > 0 && r < max) detail.append(el('p', { class: 'dim', style: { margin: '0.2rem 0', fontSize: '0.85rem' } }, 'Next rank: ' + passiveDesc(d.desc, r + 1)));
      } else {
        detail.append(el('p', { style: { margin: '0.4rem 0' } }, skillDesc(id, Math.max(1, r))));
        detail.append(el('div', { class: 'dim', style: { fontSize: '0.82rem' } }, `Mana ${d.mp} · Cooldown ${d.cd}s`));
        if (r > 0 && r < max) detail.append(el('p', { class: 'dim', style: { margin: '0.3rem 0', fontSize: '0.85rem' } }, 'Next rank: ' + skillDesc(id, r + 1)));
        detail.append(el('div', { class: r >= 3 ? 'good' : 'dim', style: { fontSize: '0.85rem', marginTop: '0.3rem' } }, 'Rank 3: ' + d.r3), el('div', { class: r >= 5 ? 'good' : 'dim', style: { fontSize: '0.85rem' } }, 'Rank 5: ' + d.r5));
      }
      const row = el('div', { class: 'row', style: { marginTop: '0.5rem', flexWrap: 'wrap' } });
      row.append(el('button', { class: 'btn gold', 'data-k': 'learn', disabled: !p.skillPts || r >= max, onclick: () => { if (passive) p.passives[id] = r + 1; else { p.skills[id] = r + 1; if (r === 0) { const fi = p.bar.indexOf(null); if (fi >= 0 && !p.bar.includes(id)) p.bar[fi] = id; } } p.skillPts--; p.recalc(); sfx('levelup', { vol: 0.5 }); render(); } }, r === 0 ? 'Learn (1 point)' : r >= max ? 'Mastered' : 'Upgrade (1 point)'));
      detail.append(row);
      if (!passive && r > 0) { const r2 = el('div', { class: 'row', style: { marginTop: '0.4rem', flexWrap: 'wrap' } }, el('span', { class: 'dim' }, 'Assign to slot:')); for (let i = 0; i < 4; i++) r2.append(el('button', { class: 'btn small' + (p.bar[i] === id ? ' gold' : ''), 'data-k': 'as' + i, onclick: () => { const j = p.bar.indexOf(id); if (j >= 0) p.bar[j] = p.bar[i]; p.bar[i] = id; sfx('equip'); render(); } }, '' + (i + 1))); detail.append(r2); }
    };
    const trees = el('div', { class: 'row', style: { alignItems: 'flex-start', gap: '0.5rem' } });
    for (const t in TREES) {
      const col = el('div', { class: 'tree' }, el('h3', { style: { color: TREES[t].col } }, TREES[t].name));
      for (const id in SKILLS) if (SKILLS[id].tree === t) { const r = p.skills[id] || 0, si = p.bar.indexOf(id); col.append(el('button', { class: 'sk' + (r ? '' : ' locked') + (st.sel === id ? ' on' : '') + (p.skillPts && r < 5 ? ' can' : ''), 'data-k': 'sk_' + id, onclick: () => { show(id, false); render(); }, onfocus: () => show(id, false) }, ic(SKILLS[id].icon), el('div', {}, el('div', { class: 'nm' }, SKILLS[id].name), el('div', { class: 'pips' }, '●'.repeat(r) + '○'.repeat(5 - r))), si >= 0 ? el('span', { class: 'slotn' }, si + 1) : null)); }
      for (const id in PASSIVES) if (PASSIVES[id].tree === t) { const r = p.passives[id] || 0; col.append(el('button', { class: 'sk' + (r ? '' : ' locked') + (st.sel === id ? ' on' : '') + (p.skillPts && r < 3 ? ' can' : ''), 'data-k': 'ps_' + id, onclick: () => { show(id, true); render(); }, onfocus: () => show(id, true) }, ic(PASSIVES[id].icon), el('div', {}, el('div', { class: 'nm' }, PASSIVES[id].name), el('div', { class: 'pips' }, '●'.repeat(r) + '○'.repeat(3 - r))))); }
      trees.append(col);
    }
    body.append(el('div', { class: 'cols' }, el('div', { class: 'col' }, el('div', { class: 'row' }, el('h3', { class: 'grow' }, 'Disciplines'), el('span', { class: p.skillPts ? 'gold' : 'dim' }, `Skill points: ${p.skillPts}`)), el('div', { class: 'scroll' }, trees)), el('div', { class: 'col fix' }, detail)));
    if (st.sel) show(st.sel, st.passive); else detail.append(el('div', { class: 'dim' }, 'Any Wickbearer may learn from any discipline. Mix them. Each skill gains new powers at ranks 3 and 5.'));
  },
  map(body) {
    const map = G.map, p = G.player;
    const cv = el('canvas');
    const wrap = el('div', { class: 'mapwrap' }, cv);
    const legend = el('div', { class: 'legend' });
    for (const [k, n] of [['camp', 'Waystone'], ['home', 'Hearthstead'], ['npc', 'Person'], ['dungeon', 'Dungeon'], ['chest', 'Chest'], ['fish', 'Fishing'], ['tablet', 'Tablet']]) legend.append(el('span', {}, el('i', { style: { background: ICON_COL[k] } }), n));
    legend.append(el('span', {}, el('i', { style: { background: '#fff' } }), 'You'), el('span', {}, el('i', { style: { background: 'transparent', border: '2px solid #f2c14e', borderRadius: 0 } }), 'Quest'));
    body.append(el('div', { class: 'col', style: { height: '100%' } }, el('div', { class: 'row' }, el('h3', { class: 'grow' }, map.outdoor ? 'The Island of Vael' : map.name), el('span', { class: 'dim', style: { fontSize: '0.8rem' } }, 'Rest at a waystone to travel between them')), wrap, legend));
    const draw = () => {
      if (!cv.isConnected) return;
      const r = wrap.getBoundingClientRect(); const dv = r.width > 900 ? 3 : 2; const W = Math.max(64, Math.floor(r.width / dv)), H = Math.max(64, Math.floor(r.height / dv));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0a12'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = false;
      const sc = Math.min(W / (map.w * 1.42), H / (map.h * 0.72));
      const cx = 0.7071 * sc, cy = 0.7071 * sc * 0.5;
      g.setTransform(cx, cy, -cx, cy, W / 2, H / 2 - map.h * cy);
      g.drawImage(mapImage(map), 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const tf = (x, y) => [Math.round(W / 2 + (x - y) * cx), Math.round(H / 2 - map.h * cy + (x + y) * cy)];
      drawIcons(g, map, tf, true);
      g.font = '8px Pixelify, monospace'; g.textAlign = 'center';
      const put = []; // on a small map (a phone held upright) names that would run into one another are left out
      for (const z of map.zones || []) { const seen = map.explored[Math.floor(z[2]) * map.w + Math.floor(z[1])]; const [x, y] = tf(z[1], z[2] - (z[0] === 'Emberrest' ? 6 : 0)); const t = seen ? z[0] : '???', hw = g.measureText(t).width / 2 + 2; if (put.some((q) => Math.abs(q[0] - x) < q[2] + hw && Math.abs(q[1] - y) < 9)) continue; put.push([x, y, hw]); g.lineWidth = 3; g.strokeStyle = '#0d0a12'; g.strokeText(t, x, y); g.fillStyle = seen ? '#fdeeb0' : '#6a5a80'; g.fillText(t, x, y); }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    body.append(el('button', { class: 'btn small', style: { position: 'absolute', opacity: 0, pointerEvents: 'none' }, 'aria-hidden': true }, ''));
  },
  quests(body, st, render) {
    const ids = Object.keys(G.quests);
    const act = ids.filter((k) => isActive(k)), done = ids.filter((k) => isDone(k));
    if (!st.sel || !G.quests[st.sel]) st.sel = G.tracked || act[0] || done[0];
    const list = el('div', { class: 'list' });
    const add = (k) => list.append(el('button', { class: 'li' + (st.sel === k ? ' on' : ''), 'data-k': 'q_' + k, onclick: () => { st.sel = k; render(); } }, ic(QUESTS[k].main ? 'quest' : isDone(k) ? 'key' : 'tablet'), el('div', { class: 'grow' }, QUESTS[k].name, el('small', {}, isDone(k) ? 'Complete' : questProgressText(k))), G.tracked === k ? el('span', { class: 'pill' }, 'tracked') : null));
    if (act.length) { list.append(el('h3', {}, 'Active')); act.sort((a, b) => (QUESTS[b].main ? 1 : 0) - (QUESTS[a].main ? 1 : 0)).forEach(add); }
    if (done.length) { list.append(el('h3', { style: { marginTop: '0.5rem' } }, 'Completed')); done.forEach(add); }
    if (!ids.length) list.append(el('div', { class: 'dim' }, 'No quests yet.'));
    const det = el('div', { class: 'box scroll' });
    const k = st.sel;
    if (k) {
      const Q = QUESTS[k], q = G.quests[k];
      det.append(el('h3', {}, Q.name), el('p', { style: { margin: '0 0 0.6rem' }, class: 'dim' }, Q.desc));
      Q.steps.forEach((s, i) => {
        const state = q.done || i < q.step ? 'good' : i === q.step ? '' : 'dim';
        if (i > q.step && !q.done) return;
        det.append(el('div', { class: state }, (q.done || i < q.step ? '✓ ' : '◇ ') + (i === q.step && !q.done ? questProgressText(k) : s.t)));
        if (s.subs) for (const sb of s.subs) det.append(el('div', { class: G.flags[sb.flag] ? 'good' : '', style: { paddingLeft: '1rem' } }, (G.flags[sb.flag] ? '✓ ' : '◇ ') + sb.t));
      });
      const r = Q.reward || {};
      const rw = [];
      if (r.xpLv) rw.push(rewardXp(r) + ' XP'); if (r.gold) rw.push(r.gold + ' gold'); if (r.sp) rw.push(r.sp + ' skill point'); if (r.legend || r.legendRandom) rw.push('a legendary item'); if (r.item) rw.push('a fine ' + SLOT_NAMES[r.item.slot].toLowerCase() + ' item'); if (r.pet) rw.push('a rare companion'); if (r.mats) for (const m in r.mats) rw.push(r.mats[m] + '× ' + ITEMS[m].name);
      if (rw.length) det.append(el('p', { class: 'gold', style: { fontSize: '0.88rem' } }, 'Reward: ' + rw.join(', ')));
      if (!q.done) det.append(el('button', { class: 'btn' + (G.tracked === k ? '' : ' gold'), 'data-k': 'track', onclick: () => { G.tracked = k; render(); } }, G.tracked === k ? 'Tracking' : 'Track this quest'));
    }
    const p = G.player;
    body.append(el('div', { class: 'cols' }, el('div', { class: 'col scroll' }, list), el('div', { class: 'col' }, det, el('div', { class: 'box dim', style: { fontSize: '0.8rem' } }, `Slain ${p.kills} · Fallen ${p.deaths} · Tablets ${p.tablets || 0}/8 · Beacons ${G.flags.beacons || 0}/3 · Played ${Math.floor(p.playTime / 60)} min${G.worldTier ? ' · World Tier ' + G.worldTier : ''}${G.riftBest ? ' · Best Rift T' + G.riftBest : ''}`))));
  },
  pets(body, st, render) {
    const p = G.player;
    if (!p.pets.length) { body.append(el('div', { class: 'box' }, el('h3', {}, 'No companions yet'), el('p', {}, 'Speak with Beastkeeper Odo in Emberrest. Later, weaken wild beasts below a third of their life and use a Kinship Charm to befriend them.'))); return; }
    if (st.sel == null || !p.pets[st.sel]) st.sel = Math.max(0, p.activePet);
    const list = el('div', { class: 'list' });
    p.pets.forEach((pet, i) => list.append(el('button', { class: 'li' + (st.sel === i ? ' on' : ''), 'data-k': 'pet_' + i, onclick: () => { st.sel = i; render(); } }, el('img', { class: 'ic', src: spriteURL(G.S.mon[PETS[pet.sp].spr].r.move[0]) }), el('div', { class: 'grow' }, pet.name, el('small', {}, `Lv ${pet.lvl} ${PETS[pet.sp].name} · ${PETS[pet.sp].elem}`)), p.activePet === i ? el('span', { class: 'pill' }, 'active') : null)));
    const pet = p.pets[st.sel], def = PETS[pet.sp], ab = PET_ABILITY[def.ability];
    const det = el('div', { class: 'box scroll' });
    const stat = (n, v) => el('div', { class: 'stat' }, el('span', { class: 'dim' }, n), el('b', {}, v));
    det.append(el('div', { class: 'petcard' }, el('img', { class: 'face', src: spriteURL(G.S.mon[def.spr].r.move[0]) }), el('div', { class: 'grow' }, el('b', { class: 'gold' }, pet.name), el('div', { class: 'dim', style: { fontSize: '0.82rem' } }, def.desc), el('span', { class: 'pill', style: { background: PET_ELEM[def.elem].col, color: '#14111c' } }, def.elem))),
      stat('Level', `${pet.lvl}  (${pet.xp}/${petXpNext(pet.lvl)} xp)`), stat('Life', petMaxHp(pet)), stat('Attack', petAtk(pet).toFixed(1)), stat('Speed', petSpd(pet)), stat('Training', `${pet.tr.hp + pet.tr.atk + pet.tr.spd} / ${pet.lvl * 2}`),
      el('div', { style: { margin: '0.4rem 0' } }, el('b', { class: 'gold' }, ab.name + ': '), ab.desc), def.evo ? el('div', { class: 'dim', style: { fontSize: '0.82rem' } }, `Evolves at level ${def.evoAt}.`) : null);
    const row = el('div', { class: 'row', style: { flexWrap: 'wrap', marginTop: '0.4rem' } });
    row.append(el('button', { class: 'btn gold small', 'data-k': 'petact', disabled: p.activePet === st.sel, onclick: () => { setActivePet(st.sel); sfx('tame'); render(); } }, 'Make active'));
    for (const id of ['treat', 'meat', 'spore', 'sunroot', 'melon', 'fish_minnow', 'fish_perch', 'fish_eel', 'fish_ice']) if (p.mats[id] > 0) row.append(el('button', { class: 'btn small', 'data-k': 'feed_' + id, onclick: () => { feedPet(pet, id); render(); } }, ic(ITEMS[id].icon), ` Feed ${ITEMS[id].name} (${p.mats[id]})`));
    if (p.pets.length > 1) row.append(el('button', { class: 'btn small danger', 'data-k': 'petrel', onclick: () => confirmBox(`Release ${pet.name} back into the wild?`, () => { p.pets.splice(st.sel, 1); if (p.activePet === st.sel) setActivePet(0); else if (p.activePet > st.sel) p.activePet--; st.sel = 0; render(); }) }, 'Release'));
    det.append(row);
    body.append(el('div', { class: 'cols' }, el('div', { class: 'col scroll' }, el('h3', {}, `Companions ${p.pets.length}/8`), list), el('div', { class: 'col' }, det, el('div', { class: 'box dim', style: { fontSize: '0.8rem' } }, 'Your active companion fights beside you and gains experience with you. Feed fish for life, meat for attack, sporecaps for speed. Enter the Arena in Emberrest for turn-based league battles.'))));
  },
  system(body, st, render) {
    const S = G.settings;
    const slider = (label, key, fn) => el('label', { class: 'opt' }, el('span', {}, label), el('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(S[key] * 100), 'data-k': 'set_' + key, oninput: (e) => { S[key] = e.target.value / 100; if (fn) fn(); G.saveSettings && G.saveSettings(); } }));
    const toggle = (label, key, fn) => el('label', { class: 'opt' }, el('span', {}, label), el('button', { class: 'btn small', 'data-k': 'tog_' + key, onclick: (e) => { S[key] = !S[key]; e.target.textContent = S[key] ? 'On' : 'Off'; if (fn) fn(); G.saveSettings && G.saveSettings(); } }, S[key] ? 'On' : 'Off'));
    const left = el('div', { class: 'col scroll' }, el('h3', {}, 'Settings'),
      canFullscreen() ? el('label', { class: 'opt' }, el('span', {}, 'Fullscreen'), fullscreenButton()) : null,
      slider('Master volume', 'master', applyVolumes), slider('Music', 'music', applyVolumes), slider('Sound effects', 'sfx', applyVolumes), slider('Screen shake', 'shake'),
      el('label', { class: 'opt' }, el('span', {}, 'Interface size'), el('input', { type: 'range', min: 70, max: 140, step: 5, value: Math.round((S.uiScale || 1) * 100), 'data-k': 'set_ui', oninput: (e) => { S.uiScale = e.target.value / 100; resize(); G.saveSettings && G.saveSettings(); } })),
      el('label', { class: 'opt' }, el('span', {}, 'Camera zoom'), el('input', { type: 'range', min: 60, max: 140, step: 10, value: Math.round((S.zoom || 1) * 100), 'data-k': 'set_zoom', oninput: (e) => { S.zoom = e.target.value / 100; R.zoom = S.zoom; resize(); G.saveSettings && G.saveSettings(); } })),
      document.documentElement.matches('.wide:not(.touch)') ? el('label', { class: 'opt', title: 'Wide screens: keep the HUD near the centre, or spread it out to the screen edges.' }, el('span', {}, 'HUD width'), el('input', { type: 'range', min: 0, max: 100, step: 10, value: Math.round((S.hudWide || 0) * 100), 'data-k': 'set_hudwide', oninput: (e) => { S.hudWide = e.target.value / 100; resize(); G.saveSettings && G.saveSettings(); } })) : null,
      el('label', { class: 'opt' }, el('span', {}, 'Difficulty'), el('select', { 'data-k': 'set_diff', onchange: (e) => { S.difficulty = +e.target.value; G.saveSettings && G.saveSettings(); } }, ...[[0, 'Story — gentler foes'], [1, 'Adventurer — as intended'], [2, 'Veteran — harsher foes']].map(([v, t]) => el('option', { value: v, selected: (S.difficulty ?? 1) === v }, t)))),
      toggle('Auto-pickup gear', 'autoLoot'), toggle('Damage numbers', 'showDmg'),
      el('label', { class: 'opt' }, el('span', {}, 'Mouse'), el('select', { 'data-k': 'set_mouse', onchange: (e) => { S.mouseMode = e.target.value; G.saveSettings && G.saveSettings(); } }, ...[['auto', 'Auto (click-to-move until you use WASD)'], ['classic', 'Classic: click to move / attack'], ['action', 'Action: click always attacks']].map(([v, t]) => el('option', { value: v, selected: S.mouseMode === v }, t)))),
      el('h3', { style: { marginTop: '0.6rem' } }, 'Game'),
      el('div', { class: 'row', style: { flexWrap: 'wrap' } }, el('button', { class: 'btn gold', 'data-k': 'save', onclick: () => { G.save && G.save(true); } }, 'Save now'), el('button', { class: 'btn', 'data-k': 'mp', onclick: () => G.openMultiplayer && G.openMultiplayer() }, 'Multiplayer'), installButton('btn'), el('button', { class: 'btn danger', 'data-k': 'quit', onclick: () => confirmBox('Return to the title screen? Your progress is saved.', () => { closeAll(); G.toTitle && G.toTitle(); }) }, 'Title screen'), el('button', { class: 'btn danger', 'data-k': 'exit', onclick: () => confirmBox('Exit Wickbound and go to the site home page? Your progress is saved.', () => { closeAll(); G.exitGame && G.exitGame(); }, 'Exit') }, 'Exit game')));
    const kb = [['Move', 'W A S D / arrows — or click the ground'], ['Attack', 'J or left click (hold)'], ['Dodge-roll', 'Space / Shift'], ['Skills', '1 2 3 4 (right click = 1)'], ['Flask', 'Q'], ['Interact', 'E / F / Enter'], ['Companion / Tame', 'R'], ['Build & plant (at your Hearthstead)', 'B'], ['Bag · Skills · Map · Journal · Pets · Deck', 'I · K · M · L · P · C'], ['Menu / Close', 'Esc']];
    const pad = [['Move / Aim', 'Left stick / Right stick'], ['Attack · Dodge', 'A · B'], ['Interact · Flask', 'X · Y'], ['Skills', 'LB RB LT RT'], ['Companion', 'D-pad down'], ['Bag · Journal · Skills', 'D-pad up · left · right'], ['Map · Menu', 'Select · Start']];
    const tbl = (rows) => el('table', {}, ...rows.map(([a, b]) => el('tr', {}, el('td', { class: 'dim' }, a), el('td', {}, b))));
    const right = el('div', { class: 'col scroll help' }, el('h3', {}, 'Keyboard & mouse'), tbl(kb), el('h3', { style: { marginTop: '0.5rem' } }, 'Gamepad'), tbl(pad), el('h3', { style: { marginTop: '0.5rem' } }, 'Touch'), el('div', {}, 'Drag on the left half to move. Buttons on the right. Tap the world to walk, attack or use.'),
      el('h3', { style: { marginTop: '0.5rem' } }, 'Tips'), el('div', { class: 'dim' }, 'Red shapes on the ground are attacks about to land — roll through them. Rolling at the last moment grants Flow. Rest at waystones to refill your flask. Elements matter: watch for WEAK.'),
      el('div', { class: 'dim', style: { marginTop: '0.5rem', fontSize: '0.8rem' } }, 'AI agents: see window.WB.help() in the console, or add ?agent=1 to the URL.'));
    body.append(el('div', { class: 'cols' }, left, right));
  },
};
export { stack as _stack, $ };
