// BAD PENNY — cinematic conversation overlay (crew talk, black-box logs) + credits roll.
import { el, ui, key, esc } from './ui.js';
import { audio } from '../core/audio.js';
import { portrait } from './portraits.js';
import { CAST } from '../story/script.js';

const PITCH = { rook: 1.0, oda: 0.82, tam: 1.12, laz: 0.7, kettle: 1.5, biscuit: 1.9, pip: 2.2, voss: 0.6, echo: 0.9, log: 0.55 };
const FALLBACK = {
  rook: { name: 'Rook', role: 'Pilot', color: '#e9e4d8' }, log: { name: 'Black Box', role: 'Flight recorder', color: '#6fe3d6' },
  pip: { name: 'Pip', role: 'Salvage drone', color: '#9fe870' },
};
const CPS = 46;

function who(id) {
  const c = (CAST && CAST[id]) || FALLBACK[id] || {};
  return { name: c.name || String(id || '???').toUpperCase(), role: c.role || '', color: c.color || 'var(--amber)' };
}
function face(id, mood) { try { return portrait(id, mood); } catch { return ''; } }

/**
 * Play a conversation. lines: [{who, text, mood?}]. opts: {choices:[{text}], style:'log', title, stamp, skippable}
 * Resolves with the chosen choice index, or null when there were no choices.
 */
export function playDialogue(lines, opts = {}) {
  lines = (lines || []).filter((l) => l && l.text != null);
  const choices = opts.choices && opts.choices.length ? opts.choices : null;
  const isLog = opts.style === 'log';
  const skippable = opts.skippable !== false;
  return new Promise((resolve) => {
    if (!lines.length && !choices) { resolve(null); return; }
    let idx = -1, shown = 0, full = '', typing = false, raf = 0, last = 0, acc = 0, blip = 0, done = false, choosing = false, curWho = null;

    const pic = el('div.dlg-pic.portrait');
    const nameEl = el('div.dlg-name');
    const roleEl = el('div.dlg-role');
    const textEl = el('div.dlg-text');
    const count = el('span.dlg-count.mono');
    const hint = el('div.dlg-hint');
    const choiceBox = el('div.dlg-choices');
    const wave = isLog ? el('div.dlg-wave', ...Array.from({ length: 28 }, (_, i) => el('i', { style: { animationDelay: (-(i * 137) % 900) + 'ms', animationDuration: 500 + ((i * 53) % 500) + 'ms' } }))) : null;
    const head = isLog
      ? el('div.dlg-loghead.mono', el('span.dlg-rec', '● PLAYBACK'), el('span.dlg-logtitle', { text: opts.title || 'BLACK BOX FRAGMENT' }), el('span.dlg-stamp', { text: opts.stamp || '' }))
      : null;
    const box = el('div.dlg-box.panel', head, el('div.dlg-who', nameEl, roleEl), textEl, wave, el('div.dlg-foot', count, hint));
    const root = el('div.dlg' + (isLog ? '.dlg--log' : ''), el('div.dlg-shade'), el('div.dlg-stage', el('div.dlg-picwrap', pic), el('div.dlg-main', box, choiceBox)));
    // invisible focus catcher so pad/keys always have a target and "ok" maps to advance
    const catcher = el('button.dlg-catch', { 'aria-label': 'Continue', dataset: { silent: '1' } });
    root.append(catcher);
    ui.root.append(root);

    const setHint = () => {
      // the skip prompt is itself clickable / tappable (touch has no BACK key)
      const touch = document.documentElement.dataset.device === 'touch';
      hint.innerHTML = choosing ? `${key('ok')} choose` : `${key('ok')} ${idx >= lines.length - 1 && !choices ? 'close' : 'next'}${skippable ? ` &nbsp; <span class="dlg-skip" data-skip>${touch ? '<span class="key">SKIP ▸▸</span>' : `${key('back')} skip`}</span>` : ''}`;
    };
    const paint = () => {
      textEl.innerHTML = `<span>${esc(full.slice(0, shown))}</span><span class="dlg-ghost">${esc(full.slice(shown))}</span>`;
      box.classList.toggle('typing', typing);
    };
    const step = (t) => {
      if (!typing || done) return;
      const dt = Math.min(100, t - last); last = t; acc += (dt / 1000) * CPS;
      let n = Math.floor(acc);
      if (n > 0) {
        acc -= n;
        while (n-- > 0 && shown < full.length) {
          const ch = full[shown++];
          if (ch === '.' || ch === ',' || ch === '—' || ch === '?' || ch === '!') acc -= 3.5; // beat on punctuation
          if (ch !== ' ' && ++blip % 3 === 0) audio.sfx(isLog ? 'log_blip' : 'comms_blip', { pitch: PITCH[curWho] || 1, vol: 0.35 });
        }
        if (shown >= full.length) typing = false;
        paint();
      }
      if (typing) raf = requestAnimationFrame(step);
    };
    const show = (i) => {
      idx = i; const l = lines[i]; const w = who(l.who);
      if (l.who !== curWho) {
        curWho = l.who;
        pic.innerHTML = face(l.who, l.mood);
        pic.classList.remove('in'); void pic.offsetWidth; pic.classList.add('in');
        box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
      } else if (l.mood) pic.innerHTML = face(l.who, l.mood);
      root.style.setProperty('--who', w.color);
      nameEl.textContent = w.name; roleEl.textContent = w.role;
      full = String(l.text); shown = 0; typing = true; acc = 0; last = performance.now();
      count.textContent = `${String(i + 1).padStart(2, '0')}/${String(lines.length).padStart(2, '0')}`;
      setHint(); paint();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(step);
    };
    const finish = (v) => {
      if (done) return; done = true;
      cancelAnimationFrame(raf); pop();
      root.classList.add('out');
      setTimeout(() => root.remove(), 180);
      resolve(v);
    };
    const showChoices = () => {
      choosing = true; typing = false; cancelAnimationFrame(raf);
      if (lines.length) { shown = full.length; paint(); }
      root.classList.add('choosing');
      const r = who('rook');
      choiceBox.append(el('div.dlg-choicehead', el('span.dlg-choicepic.portrait', { html: face('rook') }), el('span', { text: r.name }), el('span.dim', { text: ' — your call' })));
      choices.forEach((c, i) => choiceBox.append(el('button.btn.dlg-choice', { style: { animationDelay: 60 + i * 70 + 'ms' }, onclick: (e) => { e.stopPropagation(); finish(i); } }, el('span.dlg-choicen.mono', { text: i + 1 + '›' }), el('span', { text: c.text }))));
      catcher.remove();
      setHint();
      requestAnimationFrame(() => ui.refocus('.dlg-choice'));
    };
    const end = () => { if (choices) showChoices(); else finish(null); };
    const advance = () => {
      if (done || choosing) return;
      if (typing) { typing = false; shown = full.length; cancelAnimationFrame(raf); paint(); return; }
      if (idx + 1 < lines.length) show(idx + 1); else end();
    };
    const skip = () => { if (done || choosing || !skippable) return; if (lines.length) { idx = lines.length - 1; full = String(lines[idx].text); } end(); };

    root.addEventListener('click', (e) => { if (!choosing) { e.preventDefault(); if (e.target.closest && e.target.closest('[data-skip]')) skip(); else advance(); } });
    const pop = ui.pushScope(root, {
      onEvent: (ev) => {
        if (choosing) return ev === 'back'; // swallow back while choosing; let nav + ok through
        if (ev === 'ok') { advance(); return true; }
        if (ev === 'back') { skip(); return true; }
        return true;
      },
    });
    if (lines.length) show(0); else showChoices();
  });
}

/** Slow credits roll. lines: strings ('' = gap, '# Heading' = heading) or {title|role, name|text}. Skippable. */
export function showCredits(lines) {
  return new Promise((resolve) => {
    let done = false;
    const col = el('div.credits-col');
    for (const l of lines || []) {
      if (l == null || l === '') { col.append(el('div.credits-gap')); continue; }
      if (typeof l === 'string') {
        const m = l.match(/^(.{2,34}?) — (.+)$/);
        if (l.startsWith('#') || !col.children.length) col.append(el('h2', { text: l.replace(/^#+\s*/, '') }));
        else if (m) col.append(el('h3', { text: m[1] }), el('p', { text: m[2] }));
        else col.append(el('p.solo', { text: l }));
      } else {
        const head = l.title || l.role || l.head; const body = l.name || l.text || l.names;
        if (head) col.append(el('h3', { text: head }));
        for (const b of [].concat(body || [])) col.append(el('p', { text: b }));
      }
    }
    const hint = el('div.credits-hint', { html: `${key('ok')} skip` });
    const root = el('div.credits', el('div.credits-view', col), hint, el('button.dlg-catch', { 'aria-label': 'Skip', dataset: { silent: '1' } }));
    ui.root.append(root);
    const n = col.children.length;
    col.style.animationDuration = Math.max(30, n * 2.1) + 's';
    const finish = () => { if (done) return; done = true; pop(); root.classList.add('out'); setTimeout(() => root.remove(), 500); resolve(); };
    col.addEventListener('animationend', finish);
    let armed = false; setTimeout(() => { armed = true; }, 600); // don't let the press that opened us skip
    root.addEventListener('click', () => { if (armed) finish(); });
    const pop = ui.pushScope(root, { onEvent: (ev) => { if (armed && (ev === 'ok' || ev === 'back' || ev === 'start')) finish(); return true; } });
  });
}
