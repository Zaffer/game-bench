// BAD PENNY — title, pause, settings, debrief, fail, intro.
import { el, ui, key } from './ui.js';
import { S, save, hasSave, resetSave } from '../core/save.js';
import { audio } from '../core/audio.js';
import { gfx } from '../gfx/renderer.js';
import { input } from '../core/input.js';
import { logoSVG } from './portraits.js';
import { TIPS } from '../story/script.js';
import { itemDef } from '../core/save.js';

let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });

export function toggleFullscreen() {
  const d = document;
  if (d.fullscreenElement) d.exitFullscreen().catch(() => {});
  else (d.documentElement.requestFullscreen ? d.documentElement.requestFullscreen({ navigationUI: 'hide' }) : Promise.reject()).then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => ui.toast('Fullscreen is not available here', 'bad'));
}

function mount(node, opts) { ui.root.append(node); const pop = ui.pushScope(node, opts); return () => { pop(); node.remove(); }; }

export function showTitle(ctx) {
  const has = hasSave() && (S.stage > 0 || S.flags.started);
  const root = el('div.menu.title',
    el('div.title-logo', { html: logoSVG() }),
    el('div.title-tag', { text: 'Every wreck in the Hollow has your ship\'s name on it.' }),
    el('div.title-btns',
      has && el('button.btn.primary', { text: S.storyComplete ? 'Continue — endgame' : 'Continue', onclick: () => { close(); ctx.continue(); } }),
      el('button.btn' + (has ? '' : '.primary'), { text: 'New game', onclick: async () => { if (has && !(await ui.confirm('Start over? Your current save will be erased.', 'Erase & start', 'Keep my save'))) return; close(); ctx.newGame(); } }),
      el('button.btn', { text: 'Settings', onclick: () => showSettings() }),
      el('button.btn', { text: 'Fullscreen', onclick: toggleFullscreen }),
      el('button.btn', { text: 'Install app', id: 'btn-install', onclick: async () => { if (installEvt) { installEvt.prompt(); installEvt = null; } else ui.toast('Use your browser menu → “Install app” / “Add to Home Screen”'); } }),
      el('button.btn.back', { text: 'Exit', onclick: () => { location.href = '/'; } }),
    ),
    el('div.title-foot', { html: `couch co-op: a second controller joins in any mission<br>${gfx.backend} · ${gfx.qName} · demo chapter — “A Bad Penny”` }),
  );
  const close = mount(root, {});
  audio.music('title');
  return close;
}

export function showIntro(lines) {
  return new Promise((res) => {
    const ps = lines.map((t) => el('p', { text: t }));
    const root = el('div.menu.intro', ps, el('small', { html: `${key('ok')} skip` }));
    let done = false; const timers = [];
    const end = () => { if (done) return; done = true; timers.forEach(clearTimeout); close(); res(); };
    root.addEventListener('click', end);
    const close = mount(root, { onBack: end, onEvent: (ev) => { if (ev === 'ok' || ev === 'start') { end(); return true; } } });
    ps.forEach((p, i) => { timers.push(setTimeout(() => p.classList.add('on'), 400 + i * 2300)); });
    timers.push(setTimeout(end, 600 + lines.length * 2300 + 1400));
  });
}

export function showSettings(onClose) {
  const st = S.settings;
  const range = (label, k, min, max, step, fmt, on) => { const v = el('span.val', { text: fmt(st[k]) }); const r = el('input', { type: 'range', min, max, step, value: st[k] }); r.addEventListener('input', () => { st[k] = +r.value; v.textContent = fmt(st[k]); on && on(); save(); }); return el('div.set-row', el('label', { text: label }), el('div.row', r, v)); };
  const toggle = (label, k, on) => { const b = el('button.btn.small', { text: st[k] ? 'ON' : 'OFF', onclick: () => { st[k] = !st[k]; b.textContent = st[k] ? 'ON' : 'OFF'; on && on(); save(); } }); return el('div.set-row', el('label', { text: label }), b); };
  const cycle = (label, k, opts, on) => { const b = el('button.btn.small', { text: String(st[k]).toUpperCase(), onclick: () => { st[k] = opts[(opts.indexOf(st[k]) + 1) % opts.length]; b.textContent = String(st[k]).toUpperCase(); on && on(); save(); } }); return el('div.set-row', el('label', { text: label }), b); };
  const pct = (v) => Math.round(v * 100) + '%';
  const vol = () => audio.setVolumes({ master: st.master, sfx: st.sfx, music: st.music });
  const C = (a) => `<span class="key">${a}</span>`;
  const root = el('div.menu.scrim', el('div.panel.menu-panel',
    el('h2', { text: 'Settings' }),
    el('div.scroll.col', { style: { gap: '.35rem', paddingRight: '.4rem' } },
      el('h3', { text: 'Video' }),
      cycle('Graphics quality', 'quality', ['auto', 'low', 'medium', 'high', 'ultra'], () => { gfx.setQuality(st.quality); ui.toast(`Quality: ${gfx.qName.toUpperCase()} · ${gfx.backend}`); }),
      cycle('Renderer (reloads)', 'renderer', ['auto', 'webgl'], () => { save(); ui.toast('Reloading with ' + (st.renderer === 'webgl' ? 'WebGL2 compatibility' : 'WebGPU when available') + '…'); setTimeout(() => location.reload(), 700); }),
      el('div.set-row', el('label', { text: 'Fullscreen' }), el('button.btn.small', { text: 'Toggle', onclick: toggleFullscreen })),
      range('Camera zoom', 'zoom', 0.5, 2.2, 0.05, (v) => v.toFixed(2) + '×'),
      cycle('Film effects (grain, fringing)', 'film', ['subtle', 'full', 'off']),
      range('Screen shake', 'shake', 0, 1.5, 0.1, pct),
      range('Flashes & aberration', 'flash', 0, 1, 0.1, pct),
      el('h3', { text: 'Audio' }),
      range('Master volume', 'master', 0, 1, 0.05, pct, vol), range('Effects', 'sfx', 0, 1, 0.05, pct, vol), range('Music', 'music', 0, 1, 0.05, pct, vol),
      el('h3', { text: 'Game' }),
      cycle('Difficulty', 'difficulty', ['story', 'standard', 'brutal']),
      toggle('Aim assist (pad / touch)', 'aimAssist'), toggle('Fire when aiming (pad)', 'fireOnAim'), toggle('Tether: press to toggle', 'toggleTether'), toggle('Controller vibration', 'vibration'),
      toggle('Co-op: keyboard = P1, controller = P2', 'kbP2'),
      el('h3', { text: 'Controls' }),
      el('div.ctl-grid', { html: `<span></span><b>KEYS + MOUSE</b><b>CONTROLLER</b><b>TOUCH</b>
        <span>Fly</span><i>${C('WASD')}</i><i>${C('L-STICK')}</i><i>left thumb</i>
        <span>Aim</span><i>${C('MOUSE')}</i><i>${C('R-STICK')}</i><i>right thumb</i>
        <span>Fire</span><i>${C('LMB')}</i><i>${C('RT')}</i><i>push right thumb</i>
        <span>Tether</span><i>${C('RMB')} hold / ${C('C')}</i><i>${C('LT')} hold</i><i>${C('TETHER')}</i>
        <span>Kick / Yank</span><i>${C('SPACE')}</i><i>${C('LB')} ${C('A')}</i><i>${C('KICK')}</i>
        <span>Vent heat</span><i>${C('F')} ${C('Q')}</i><i>${C('X')}</i><i>${C('VENT')}</i>
        <span>Secondary</span><i>${C('E')} / ${C('MMB')}</i><i>${C('RB')} ${C('B')}</i><i>${C('ALT')}</i>
        <span>Zoom</span><i>${C('WHEEL')} ${C('Z')}</i><i>${C('D-PAD')} ${C('R3')}</i><i>settings</i>
        <span>Pause</span><i>${C('ESC')}</i><i>${C('START')}</i><i>${C('II')}</i>` }),
      el('h3', { text: 'Save' }),
      el('div.set-row', el('label', { text: 'Erase all progress' }), el('button.btn.small.danger', { text: 'Erase', onclick: async () => { if (await ui.confirm('Erase your save? This cannot be undone.', 'Erase', 'Cancel')) { resetSave(); ui.toast('Save erased', 'bad'); setTimeout(() => location.reload(), 600); } } })),
    ),
    el('button.btn.back', { text: 'Back', onclick: () => done() }),
  ));
  const done = () => { close(); save(); onClose && onClose(); };
  const close = mount(root, { onBack: done });
}

export function showPause(ctx) {
  const root = el('div.menu.scrim', el('div.panel.menu-panel', { style: { width: 'min(30rem,92vw)' } },
    el('h2', { text: 'Paused' }),
    el('p.dim', { text: TIPS[(Math.random() * TIPS.length) | 0] }),
    el('div.menu-list',
      el('button.btn.primary', { text: 'Resume', onclick: () => { close(); ctx.resume(); } }),
      el('button.btn', { text: 'Radio log', onclick: () => showLog(ctx.log || []) }),
      el('button.btn', { text: 'Settings', onclick: () => showSettings() }),
      el('button.btn', { text: 'Restart mission', onclick: async () => { if (await ui.confirm('Restart this mission from the top?', 'Restart', 'Cancel')) { close(); ctx.restart(); } } }),
      el('button.btn.back', { text: ctx.canAbandon ? 'Abandon — return to the Penny' : 'Quit to title', onclick: async () => { if (await ui.confirm('Leave the mission? Scrap collected this sortie is lost.', 'Leave', 'Stay')) { close(); ctx.abandon(); } } }),
    )));
  const close = mount(root, { onBack: () => { close(); ctx.resume(); }, onEvent: (ev) => { if (ev === 'start') { close(); ctx.resume(); return true; } } });
  return close;
}

export function showDebrief(r) {
  return new Promise((res) => {
    const t = Math.round(r.time), mm = Math.floor(t / 60), ss = String(t % 60).padStart(2, '0');
    const unlocks = (r.unlocks || []).map((id) => { const d = itemDef(id); return d ? d.name : id; });
    const root = el('div.menu.scrim', el('div.panel.debrief',
      el('h3', { text: r.kind === 'duel' ? 'Sim pod' : r.kind === 'contract' ? `Contract complete — threat ${r.threat}` : 'Mission complete' }),
      el('h2', { text: r.title }),
      r.rating && el('div.rating', { text: r.rating }),
      el('div.stats',
        el('span', { text: 'Time' }), el('span', { text: `${mm}:${ss}` }),
        el('span', { text: 'Kills' }), el('span', { text: r.kills }),
        el('span', { text: 'Sling / slam kills' }), el('span', { text: r.slingKills }),
        el('span', { text: 'Vent kills' }), el('span', { text: r.ventKills }),
        r.side ? [el('span', { text: 'Side salvage tagged' }), el('span', { text: r.side })] : null,
        el('span', { text: 'Times downed' }), el('span', { text: r.deaths }),
        r.worst ? [el('span', { text: 'Hurt most by' }), el('span', { text: String(r.worst).toUpperCase() })] : null,
        el('span', { text: 'Scrap salvaged' }), el('span', { text: `◈ ${r.scrap}` }),
        r.pay ? [el('span', { text: r.payLabel || 'Contract pay' }), el('span', { text: `◈ ${r.pay}` })] : null,
        r.bonusScrap ? [el('span', { text: `Rating bonus (${r.rating})` }), el('span', { text: `◈ ${r.bonusScrap}` })] : null,
        el('span.amber', { text: 'TOTAL' }), el('span', { text: `◈ ${r.total}` }),
      ),
      unlocks.length ? el('div.unlocks', { html: `<b>NEW BLUEPRINTS</b> — ${unlocks.join(' · ')}` }) : null,
      r.note ? el('p.dim', { text: r.note }) : null,
      r.rating && r.rating !== 'S' && r.kind !== 'duel' ? el('p.mute', { style: { fontSize: '.78rem' }, text: r.rating === 'A' ? 'S-rank: no rescues, 3 sling kills, 3 vent kills, hull above 60%.' : 'A-rank: no rescues, plus style — 2 sling/slam kills or 5 vent kills.' }) : null,
      el('button.btn.primary', { text: 'Return to the Bad Penny', onclick: () => { close(); res(); } }),
    ));
    const close = mount(root, {});
    audio.sfx('level_up');
  });
}

export function showFail(reason, ctx) {
  const root = el('div.menu.scrim', el('div.panel.menu-panel', { style: { width: 'min(30rem,92vw)', textAlign: 'center' } },
    el('h2.red', { text: 'Sortie failed' }), el('p', { text: reason }),
    el('p.dim', { text: 'Tam: "Better gear is cheaper than a funeral. Hangar. Now." — or change difficulty in Settings.' }),
    el('div.menu-list',
      el('button.btn.primary', { text: ctx.checkpoint ? 'Retry from checkpoint' : 'Retry from the start', onclick: () => { close(); ctx.restart(); } }),
      ctx.canEase ? el('button.btn', { text: 'Switch to Story difficulty & retry', onclick: () => { S.settings.difficulty = 'story'; save(); close(); ctx.restart(); } }) : null,
      el('button.btn.back', { text: 'Return to the Penny', onclick: () => { close(); ctx.abandon(); } }))));
  const close = mount(root, {});
}

/** Everything said on the radio this sortie — so a line missed mid-dogfight is never lost. */
export function showLog(lines) {
  const body = el('div.scroll.col.radio-log', { tabindex: '0' }, lines.length ? lines.map((t) => { const i = t.indexOf(':'); return el('p', el('b', { text: t.slice(0, i + 1) }), ' ' + t.slice(i + 1).trim()); }) : el('p.dim', { text: 'Nothing on the radio yet.' }));
  const root = el('div.menu.scrim', el('div.panel.menu-panel', el('h2', { text: 'Radio log' }), body, el('button.btn.back', { text: 'Back', onclick: () => close() })));
  const close = mount(root, { onBack: () => close(), initial: '.btn.back' });
  requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
}
