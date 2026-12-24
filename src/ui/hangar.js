// BAD PENNY — HANGAR: ship fitting (frames, slots, tuning, live stat sheet) + real-time fabricator.
import { FRAMES, MODULES, MODULE_LIST, SLOT_LABEL, SLOT_TYPE, computeStats, TUNE_MIN, TUNE_MAX } from '../game/data.js';
import { S, save, addScrap, startJob, jobsOf, jobDone, jobRemaining, jobProgress, removeJob, fmtTime, owns, itemDef } from '../core/save.js';
import { el, ui, key, esc } from './ui.js';
import { audio } from '../core/audio.js';
import { portrait } from './portraits.js';

const MANDATORY = ['primary', 'reactor', 'engine', 'radiator', 'tether', 'plating'];
const TUNE_LABEL = { '-1': 'ECO', 0: 'STOCK', 1: 'HOT', 2: 'REDLINE' };
const TYPE_LABEL = { frame: 'Frames', primary: 'Primary', secondary: 'Secondary', reactor: 'Reactors', engine: 'Engines', radiator: 'Radiators', plating: 'Plating', shield: 'Shields', tether: 'Tethers', util: 'Utility' };
const TYPE_ORDER = ['frame', 'primary', 'secondary', 'reactor', 'engine', 'radiator', 'plating', 'shield', 'tether', 'util'];
const FAB_MAX = 2;
const tOut = (t) => 1 + 0.12 * t, tCost = (t) => 1 + (t > 0 ? 0.22 * t : 0.2 * t), tMass = (t) => 1 + 0.06 * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const n1 = (v) => (Math.abs(v) >= 100 ? String(Math.round(v)) : String(+v.toFixed(1)));
const pct = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v * 100)) + '%';
const sfx = (n, o) => { try { audio.sfx(n, o); } catch { /* audio optional */ } };
const tamSVG = (mood) => { try { return portrait('tam', mood) || ''; } catch { return ''; } };
const tuneOf = (id) => Math.max(TUNE_MIN, Math.min(TUNE_MAX, S.tune[id] | 0));
const curStats = () => computeStats(S.frame, S.loadout, S.tune);

/** For the hub's door badges. */
export function hangarStatus() {
  const jobs = jobsOf('fab');
  const fabReady = jobs.filter(jobDone).length;
  return { fabReady, fabRunning: jobs.length - fabReady, powerOK: curStats().powerOK };
}

// ── stat sheet definition ──────────────────────────────────────────────────
// k key, l label, v(stats)->number, max for bar, good: +1 higher is better / −1 lower is better, f(v, stats)->text
const BLOCKS = [
  ['power', 'Power', [
    { k: 'mass', l: 'Mass', v: (s) => s.mass, max: 42, good: -1, f: (v) => v.toFixed(1) + ' t' },
  ]],
  ['def', 'Defence', [
    { k: 'hull', l: 'Hull', v: (s) => s.hull, max: 320, good: 1, f: (v) => String(Math.round(v)) },
    { k: 'armor', l: 'Armor', v: (s) => s.armor * 100, max: 30, good: 1, f: (v) => Math.round(v) + '%' },
    { k: 'shield', l: 'Shield', v: (s) => s.shield, max: 140, good: 1, f: (v) => (v ? String(Math.round(v)) : '—') },
    { k: 'regen', l: 'Recharge', v: (s) => s.shieldRegen, max: 30, good: 1, f: (v, s) => (s && s.shield ? `${v}/s · ${s.shieldDelay}s` : v ? n1(v) + '/s' : '—') },
  ]],
  ['mob', 'Mobility', [
    { k: 'speed', l: 'Top speed', v: (s) => s.maxSpeed, max: 46, good: 1, f: (v) => v.toFixed(1) },
    { k: 'accel', l: 'Accel', v: (s) => s.accel, max: 300, good: 1, f: (v) => String(Math.round(v)) },
    { k: 'kick', l: 'Kick', v: (s) => s.kicks / s.kickCd, max: 3.75, good: 1, arrow: true, f: (v, s) => (s ? `${s.kicks}× · ${s.kickCd}s` : '') },
  ]],
  ['therm', 'Thermal', [
    { k: 'cool', l: 'Cooling', v: (s) => s.cooling, max: 55, good: 1, f: (v) => n1(v) + '/s' },
    { k: 'hcap', l: 'Heat cap', v: (s) => s.heatCap, max: 150, good: 1, f: (v) => String(Math.round(v)) },
    { k: 'hps', l: 'Heat firing', v: (s) => s.heatPerSec, max: 70, good: -1, f: (v) => n1(v) + '/s' },
    { k: 'sustain', l: 'Sustained fire', v: (s) => (s.sustain === Infinity ? 60 : s.sustain), max: 20, good: 1, spark: true, arrow: true, f: (v, s) => (s ? (s.sustain === Infinity ? '∞' : s.sustain.toFixed(1) + ' s') : '') },
    { k: 'vent', l: 'Vent nova', v: (s) => s.ventMul, max: 3, good: 1, f: (v) => '×' + v.toFixed(2) },
  ]],
  ['wep', 'Weapons', [
    { k: 'dps', l: 'Primary DPS', v: (s) => s.dps, max: 400, good: 1, f: (v) => n1(v) },
    { k: 'alpha', l: 'Per trigger', v: (s) => (s.primary ? s.primary.dmg * (s.primary.count || 1) : 0), max: 120, good: 1, f: (v) => n1(v) },
    { k: 'sec', l: 'Secondary', v: (s) => (s.secondary ? s.secondary.dmg * (s.secondary.count || 1) : 0), max: 270, good: 1, f: (v, s) => (s ? (s.secondary ? `${n1(v)} burst` : '—') : n1(v)) },
  ]],
  ['teth', 'Tether', [
    { k: 'trange', l: 'Range', v: (s) => (s.tether ? s.tether.range : 0), max: 32, good: 1, f: (v) => n1(v) + ' m' },
    { k: 'tstr', l: 'Strength', v: (s) => (s.tether ? s.tether.strength : 0), max: 2.8, good: 1, f: (v) => '×' + v.toFixed(2) },
    { k: 'wire', l: 'Livewire', v: (s) => (s.tether ? s.tether.wire : 0), max: 75, good: 1, f: (v) => (v ? n1(v) + ' dps' : '—') },
  ]],
];
function flagsOf(s) {
  const f = [];
  if (s.lead) f.push('Lead computer');
  if (s.crit) f.push(`Crit ${Math.round(s.crit * 100)}% ×${s.critMul}`);
  if (s.graze) f.push(`Graze −${s.graze} heat`);
  if (s.hullRegen) f.push(`Nanites +${s.hullRegen}/s`);
  if (s.kickBurn) f.push('Afterburner');
  if (s.pipGun) f.push('Pip’s gun');
  if (s.reflect) f.push(`Reflect ${Math.round(s.reflect * 100)}%`);
  if (s.thorns) f.push(`Thorns ${s.thorns}`);
  if (s.tether && s.tether.slam > 1) f.push(`Slam ×${s.tether.slam}`);
  if (s.magnet > 3.2) f.push('Scrap magnet');
  return f;
}

// ── Tam ────────────────────────────────────────────────────────────────────
function tamFit(s) {
  const over = s.powerUse - s.powerCap;
  const ids = Object.values(s.mods).filter(Boolean).map((m) => m.id);
  const tunes = ids.map(tuneOf);
  const red = tunes.filter((t) => t === 2).length, eco = tunes.filter((t) => t === -1).length;
  const head = s.powerCap - s.powerUse;
  if (!s.powerOK) return ['angry', `${n1(over)} MW over budget. I'm not signing that. It's a ${s.mods.reactor ? s.mods.reactor.name : 'reactor'}, not a sodding miracle.`];
  if (s.sustain < 3) return ['angry', `Overheats in ${s.sustain.toFixed(1)} seconds. That's not a loadout, that's a kettle with ambitions.`];
  if (red >= 2) return ['worried', `${red} modules on REDLINE. Lovely. I'll fetch the extinguisher and update my will.`];
  if (s.mass > s.frame.mass * 2.05 || s.maxSpeed < 16.5) return ['neutral', 'She handles like a fridge full of smaller fridges. Hope nobody needs dodging.'];
  if (!s.shield && s.hull < 100 && s.dps > 60) return ['neutral', 'All gun, no hull. You\'re a bullet with a seat. Try not to get breathed on.'];
  if (ids.includes('featherweight')) return ['neutral', 'Featherweight plating. I\'ve had soup with more structural integrity.'];
  if (ids.includes('pipgun')) return ['happy', 'You gave Pip a gun. I\'m not angry. I\'m just going to stand over here. Behind the bulkhead.'];
  if (s.sustain < 6) return ['neutral', `${s.sustain.toFixed(1)} seconds on the trigger, then she cooks. Feather it, or learn to love the vent.`];
  if (s.sustain === Infinity && s.dps < 40) return ['neutral', 'Never overheats. Also never kills anything. Swings and bloody roundabouts.'];
  if (head > s.powerCap * 0.4 && s.powerCap > 12) return ['neutral', `${n1(head)} MW sat there doing sod all. Tune something HOT, you coward.`];
  if (eco >= 3) return ['neutral', 'Half the boat on ECO. Very responsible. Very dull. Very alive, I suppose.'];
  if (ids.every((id) => MODULES[id].tier === 0)) return ['neutral', 'Stock harbour tug with a rivet gun. They\'ll write songs about you. Short ones.'];
  if (s.dps > 180) return ['happy', `${Math.round(s.dps)} a second. Somebody's going home in an envelope. Not us, for once.`];
  if (s.hull + s.shield > 300) return ['happy', 'Built like a bank vault. Flies like one too, but who\'s counting.'];
  if (s.maxSpeed > 34) return ['happy', 'Quick little bastard now, isn\'t she. Try not to arrive before your own shadow.'];
  return ['happy', 'Huh. Power\'s clean, heat\'s sane, nothing\'s on fire. Don\'t touch anything else. I mean it.'];
}
function tamFab() {
  if (!S.blueprints.length) return ['neutral', 'Bring me blueprints. Black boxes have them. So do the people shooting at you.'];
  const jobs = jobsOf('fab');
  if (jobs.some(jobDone)) return ['happy', 'Order\'s up. Collect it before the Admiral decides it\'s a bed.'];
  if (jobs.length >= FAB_MAX) return ['neutral', 'Two bays, two jobs. I\'ve only got two hands and I built one of them myself.'];
  const open = S.blueprints.filter((id) => !owns(id) && !jobs.some((j) => j.what === id));
  if (!open.length) return ['happy', 'That\'s the lot. Everything I can build, I\'ve built. Go break some of it.'];
  if (open.every((id) => itemDef(id).cost > S.scrap)) return ['neutral', 'You can\'t afford any of it. I checked. Twice. Laughed both times.'];
  if (jobs.length) return ['neutral', 'It\'s printing. Staring at it doesn\'t help. I\'ve tried. For years.'];
  return ['neutral', 'Scrap in, miracles out. Mostly. Pick something and stand back.'];
}

// ── module detail ──────────────────────────────────────────────────────────
function moduleFacts(m) {
  const f = [], tr = [];
  if (m.slots) { // frame
    f.push(['Hull', m.hull], ['Frame mass', m.mass + ' t'], ['Hardpoints', m.slots.length]);
    tr.push(...m.slots.map((sl) => SLOT_LABEL[sl]));
    return { f, tr };
  }
  f.push(['Mass', m.mass + ' t']);
  if (m.supply) f.push(['Output', m.supply + ' MW']); else f.push(['Power draw', (m.power || 0) + ' MW']);
  const w = m.w;
  if (w) {
    f.push(['Damage', w.count > 1 ? `${w.dmg} × ${w.count}` : w.kind === 'beam' ? `${w.dmg}/s` : String(w.dmg)]);
    if (w.rate) f.push(['Rate', w.rate >= 1 ? `${w.rate}/s` : `every ${n1(1 / w.rate)}s`]);
    f.push([w.kind === 'beam' ? 'Heat / sec' : 'Heat / shot', w.heat]);
    if (w.kind !== 'beam' && w.rate >= 1) f.push(['DPS', n1(w.dmg * (w.count || 1) * w.rate)]);
    if (w.range) f.push(['Range', w.range + ' m']);
    if (w.pierce) tr.push('Pierces');
    if (w.charge) tr.push(`Charge ${w.charge}s`);
    if (w.ramp) tr.push(`Ramps ×${w.ramp}`);
    if (w.kind === 'missile') tr.push('Homing', `Blast ${w.radius} m`);
    if (w.kind === 'mine') tr.push(`Max ${w.max} laid`, `Blast ${w.radius} m`, 'Tetherable');
    if (w.kind === 'emp') tr.push(`Stun ${w.stun}s`, `Radius ${w.radius} m`, 'Strips shields');
    if (w.kind === 'drone') tr.push(`${w.count} drones`, 'Zero heat');
    if (w.kind === 'beam') tr.push('Continuous');
    if (w.spread > 0.2) tr.push('Wide spread');
    if (w.knock) tr.push('Knockback');
    if (w.fan) tr.push('Converging');
  }
  if (m.thrust) f.push(['Thrust', m.thrust], ['Kick', `${m.kicks}× · ${m.kickCd}s`]);
  if (m.cooling) { f.push(['Cooling', m.cooling + '/s'], ['Vent nova', '×' + m.ventMul]); if (m.heatCap) f.push(['Heat cap', m.heatCap]); }
  if (m.slot === 'plating') { f.push(['Hull', (m.hull >= 0 ? '+' : '') + m.hull], ['Armor', Math.round((m.armor || 0) * 100) + '%']); if (m.thorns) tr.push(`Thorns ${m.thorns}`); }
  if (m.shield) { f.push(['Capacity', m.shield], ['Recharge', m.regen + '/s'], ['Delay', m.delay + 's']); if (m.reflect) tr.push(`Reflects ${Math.round(m.reflect * 100)}%`); }
  if (m.slot === 'tether') { f.push(['Range', m.range + ' m'], ['Strength', '×' + m.strength], ['Yank', '×' + m.yank]); if (m.wire) f.push(['Livewire', m.wire + ' dps']); if (m.slam) tr.push(`Slam ×${m.slam}`); }
  if (m.magnet) tr.push(`Pickup radius ${m.magnet} m`);
  if (m.lead) tr.push('Lead indicator');
  if (m.crit) tr.push(`Crit ${Math.round(m.crit * 100)}% ×${m.critMul || 2}`);
  if (m.graze) tr.push(`Graze −${m.graze} heat`);
  if (m.hullRegen) tr.push(`Hull +${m.hullRegen}/s`);
  if (m.ventAmp) tr.push(`Vent ×${m.ventAmp}`);
  if (m.kickBurn) tr.push(`Burn wake ${m.kickBurn}`);
  if (m.pipGun) tr.push('Arms Pip');
  return { f, tr };
}
function tuneBlurb(m, t) {
  const cost = m.slot === 'primary' || m.slot === 'secondary' ? 'Power & heat' : 'Power';
  if (!t) return `Factory settings. <span class="dim">Each step: output ±12%, ${cost.toLowerCase()} +22% up / −20% down, mass ±6%.</span>`;
  const good = t > 0 ? 'green' : 'red', bad = t > 0 ? 'red' : 'green';
  return `Output <b class="${good}">${pct(tOut(t) - 1)}</b> · ${cost} <b class="${bad}">${pct(tCost(t) - 1)}</b> · Mass <b class="${bad}">${pct(tMass(t) - 1)}</b>`;
}
function detailHTML(def, opts = {}) {
  if (!def) return `<div class="hg-d-empty"><div class="hg-d-name dim">— empty mount —</div><p class="dim">${esc(opts.emptyNote || 'Nothing bolted on here. Less mass, less power draw, fewer options.')}</p></div>`;
  const { f, tr } = moduleFacts(def);
  const isFrame = !!def.slots;
  const t = opts.tune;
  let h = `<div class="hg-d-head"><div class="hg-d-name">${esc(def.name)}</div><span class="tag t${def.tier}">T${def.tier}</span><span class="hg-d-type">${esc(isFrame ? 'Frame' : (TYPE_LABEL[def.slot] || def.slot).replace(/s$/, '').replace(/ weapon$/, ''))}</span></div>`;
  h += `<p class="hg-d-desc">${esc(def.desc)}</p>`;
  h += `<div class="hg-d-facts">${f.map(([k, v]) => `<div><span>${esc(k)}</span><b class="mono">${esc(v)}</b></div>`).join('')}</div>`;
  if (tr.length) h += `<div class="hg-chips">${tr.map((x) => `<span class="hg-chip">${esc(x)}</span>`).join('')}</div>`;
  if (t != null && !isFrame) {
    h += `<div class="hg-d-tune"><div class="hg-d-tune-seg">${[-1, 0, 1, 2].map((i) => `<span class="${i === t ? 'on' : ''} l${i + 1}">${TUNE_LABEL[i]}</span>`).join('')}</div><div class="hg-d-tune-fx">${tuneBlurb(def, t)}</div></div>`;
  }
  if (opts.cost) h += `<div class="hg-d-cost"><span><i class="hg-scrapico"></i><b class="mono ${S.scrap < def.cost ? 'red' : ''}">${def.cost}</b> scrap</span><span>⏱ <b class="mono">${fmtTime(def.time)}</b> build</span></div>`;
  return h;
}

// ── schematic ──────────────────────────────────────────────────────────────
const HULLS = {
  runt: 'M34 46 L58 36 L118 38 L148 50 L160 60 L148 70 L118 82 L58 84 L34 74 Z M34 50 L22 52 L22 68 L34 70',
  mongrel: 'M30 44 L54 32 L96 30 L112 22 L138 26 L130 40 L158 52 L170 60 L158 68 L130 80 L138 94 L112 98 L96 90 L54 88 L30 76 Z M30 48 L16 50 L16 70 L30 72',
  dreadful: 'M26 42 L48 28 L84 26 L98 12 L134 14 L126 34 L160 48 L178 60 L160 72 L126 86 L134 106 L98 108 L84 94 L48 92 L26 78 Z M26 46 L10 48 L10 72 L26 74 M98 12 L70 6 L60 26 M98 108 L70 114 L60 94',
};
const HARDPOINT = { primary: [150, 60], secondary: [112, 38], reactor: [92, 60], engine: [30, 60], radiator: [70, 80], plating: [128, 72], shield: [112, 82], tether: [54, 60], util1: [74, 44], util2: [128, 48] };
const SLOT_CODE = { primary: 'PRI', secondary: 'SEC', reactor: 'RCT', engine: 'ENG', radiator: 'RAD', plating: 'PLT', shield: 'SHD', tether: 'TTH', util1: 'UT·A', util2: 'UT·B' };
function schematicSVG(frameId, loadout, focus) {
  const fr = FRAMES[frameId];
  let pts = '';
  for (const sl of fr.slots) {
    const [x, y] = HARDPOINT[sl]; const on = sl === focus, full = !!loadout[sl];
    pts += `<g class="hp${on ? ' on' : ''}${full ? ' full' : ''}"><circle cx="${x}" cy="${y}" r="${on ? 6 : 4.2}"/>${on ? `<circle class="ring" cx="${x}" cy="${y}" r="9"/><text x="${x}" y="${y - 12}" text-anchor="middle">${SLOT_CODE[sl]}</text>` : ''}</g>`;
  }
  const shield = fr.slots.includes('shield') && loadout.shield ? `<ellipse class="shd${focus === 'shield' ? ' on' : ''}" cx="94" cy="60" rx="92" ry="56"/>` : '';
  return `<svg viewBox="0 0 190 120" preserveAspectRatio="xMidYMid meet"><defs><pattern id="hg-grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="rgba(233,228,216,.06)" stroke-width=".5"/></pattern></defs><rect width="190" height="120" fill="url(#hg-grid)"/>${shield}<path class="hull${focus === 'plating' ? ' on' : ''}" d="${HULLS[frameId] || HULLS.runt}"/><path class="spine" d="M40 60 H150"/>${pts}</svg>`;
}

// ── sparkline: heat vs. time holding the trigger ───────────────────────────
function heatPath(s, W = 100, H = 26, win = 16) {
  if (!s.primary) return `M0 ${H} H${W}`;
  if (s.sustain === Infinity) { const y = H - Math.min(0.6, (s.heatPerSec / Math.max(1, s.cooling)) * 0.6) * H * 0.5 - 1; return `M0 ${H} L6 ${y.toFixed(1)} H${W}`; }
  const up = Math.max(0.15, s.sustain), down = 1.6; let t = 0, d = `M0 ${H}`;
  while (t < win) { t += up; d += ` L${Math.min(W, (t / win) * W).toFixed(1)} ${t > win ? (H - (1 - (t - win) / up) * (H - 2)).toFixed(1) : 2}`; if (t >= win) break; t += down; d += ` L${Math.min(W, (t / win) * W).toFixed(1)} ${H}`; }
  return d;
}

// ════════════════════════════════════════════════════════════════════════════
export function openHangar(container, { onClose } = {}) {
  let tab = 'fit', closed = false, timer = 0;
  let focusSlot = null, picker = null; // picker: {slot, pop, previewId, el}
  let statRefs = null, lastTam = '';
  const doneSeen = new Set(jobsOf('fab').filter(jobDone).map((j) => j.id));

  container.classList.add('hangar');
  container.innerHTML = '';
  const scrapEl = el('b.mono');
  const fabBadge = el('i.hg-badge');
  const tabFit = el('button.hg-tab.on', { dataset: { tab: 'fit' }, onclick: () => setTab('fit') }, 'Fitting');
  const tabFab = el('button.hg-tab', { dataset: { tab: 'fab' }, onclick: () => setTab('fab') }, 'Fabricator', fabBadge);
  const body = el('div.hg-body');
  const tamPic = el('div.portrait.hg-tam-pic');
  const tamText = el('p.hg-tam-text');
  const tamEl = el('div.hg-tam', tamPic, el('div.hg-tam-bubble', el('span.hg-tam-name', { text: 'TAM' }), tamText));
  const wrap = el('div.hg-wrap',
    el('header.hg-head',
      el('div.hg-title', el('h1', { text: 'Hangar' }), el('span.hg-sub', { text: 'Bay 2 · Okoro’s rules apply' })),
      el('div.hg-tabs', tabFit, tabFab, el('span.hg-tabhint', { html: key('tabs') })),
      el('div.hg-scrap', el('i.hg-scrapico'), scrapEl, el('span', { text: 'scrap' })),
      el('button.btn.back.hg-leave', { onclick: () => onClose && onClose() }, 'Leave')),
    body);
  container.append(wrap);


  function setTam([mood, text]) {
    if (text === lastTam) return; lastTam = text;
    tamPic.innerHTML = tamSVG(mood); tamText.textContent = text;
    tamEl.classList.remove('pop'); void tamEl.offsetWidth; tamEl.classList.add('pop');
  }
  function header() {
    scrapEl.textContent = S.scrap;
    const st = hangarStatus();
    fabBadge.textContent = st.fabReady ? String(st.fabReady) : '';
    fabBadge.classList.toggle('on', st.fabReady > 0);
    tabFit.classList.toggle('warn', !st.powerOK);
  }
  function setTab(t, focusSel) {
    if (picker) closePicker(false);
    tab = t; tabFit.classList.toggle('on', t === 'fit'); tabFab.classList.toggle('on', t === 'fab');
    body.innerHTML = ''; statRefs = null;
    if (t === 'fit') renderFit(); else renderFab();
    header();
    ui.refocus(focusSel || (t === 'fit' ? '.hg-slot' : body.querySelector('.hg-collect') ? '.hg-collect' : body.querySelector('.hg-bp-row') ? '.hg-bp-row' : '.hg-tab.on'));
  }

  // ── FITTING ──────────────────────────────────────────────────────────────
  let slotRows = {}, schemEl, detailEl, midEl, fitEl, frameBar;
  function renderFit() {
    slotRows = {};
    const frame = FRAMES[S.frame] || FRAMES.runt;
    if (!focusSlot || !frame.slots.includes(focusSlot)) focusSlot = frame.slots[0];
    frameBar = el('div.hg-frames', el('span.hg-lab', { text: 'Frame' }),
      S.framesOwned.filter((id) => FRAMES[id]).map((id) => el('button.hg-frame' + (id === S.frame ? '.on' : ''), { dataset: { frame: id }, onclick: () => setFrame(id), onfocus: () => showFrameDetail(id) },
        el('span', { text: FRAMES[id].name }), el('small.mono', { text: `${FRAMES[id].slots.length} mounts` }))));
    const list = el('div.hg-slotlist.scroll');
    for (const slot of frame.slots) {
      const row = el('div.hg-slot', { tabindex: '0', role: 'button', dataset: { slot, lr: '' } });
      row.addEventListener('focus', () => { focusSlot = slot; if (!picker) { showSlotDetail(); drawSchem(); } });
      row.addEventListener('lr', (e) => setTune(slot, e.detail));
      row.addEventListener('click', (e) => {
        const tb = e.target.closest('[data-tune]');
        if (tb) { e.stopPropagation(); row.focus({ preventScroll: true }); setTune(slot, +tb.dataset.tune); return; }
        sfx('ui_ok', { vol: 0.6 }); openPicker(slot);
      });
      slotRows[slot] = row; fillRow(slot); list.append(row);
    }
    const hint = el('div.hg-hint', { html: `${key('ok')} swap module <span class="sep"></span> <span class="key">◄</span><span class="key">►</span> tune <span class="sep"></span> ${key('back')} leave` });
    schemEl = el('div.hg-schem.panel');
    detailEl = el('div.hg-detail.panel.scroll');
    midEl = el('section.hg-col.hg-mid', schemEl, detailEl, tamEl);
    const stats = el('section.hg-col.hg-stats.panel.scroll');
    buildStats(stats);
    fitEl = el('div.hg-fit', el('section.hg-col.hg-slots.panel', frameBar, list, hint), midEl, stats);
    body.append(fitEl);
    showSlotDetail(); drawSchem(); refreshStats();
  }
  function fillRow(slot) {
    const row = slotRows[slot]; if (!row) return;
    const m = MODULES[S.loadout[slot]];
    row.classList.toggle('empty', !m);
    if (!m) { row.innerHTML = `<div class="hg-slot-main"><span class="hg-slot-top"><span class="hg-slot-lab">${SLOT_LABEL[slot]}</span></span><span class="hg-slot-name dim">— empty —</span></div><div class="hg-slot-add mono">FIT ▸</div>`; return; }
    const t = tuneOf(m.id);
    const pw = m.supply ? `+${n1(m.supply * tOut(t))}` : n1((m.power || 0) * tCost(t));
    row.innerHTML = `<div class="hg-slot-main"><span class="hg-slot-top"><span class="hg-slot-lab">${SLOT_LABEL[slot]}</span><span class="hg-slot-nums mono"><span>${n1(m.mass * tMass(t))}<small>t</small></span><span class="${m.supply ? 'teal' : ''}">${pw}<small>MW</small></span></span></span><span class="hg-slot-name"><span class="nm">${esc(m.name)}</span><span class="tag t${m.tier}">T${m.tier}</span></span></div>`
      + `<div class="hg-tune l${t + 1}"><span class="hg-tb${t <= TUNE_MIN ? ' off' : ''}" data-tune="-1">−</span><div class="hg-gauge"><div class="pips"><i></i><i></i><i></i><i></i></div><span class="lv">${TUNE_LABEL[t]}</span></div><span class="hg-tb${t >= TUNE_MAX ? ' off' : ''}" data-tune="1">+</span></div>`;
  }
  function setTune(slot, d) {
    const id = S.loadout[slot]; if (!id) { sfx('ui_deny'); return; }
    const t = tuneOf(id), nt = Math.max(TUNE_MIN, Math.min(TUNE_MAX, t + d));
    if (nt === t) { sfx('ui_deny'); bump(slotRows[slot], 'deny'); return; }
    S.tune[id] = nt; save();
    sfx(nt === TUNE_MAX ? 'level_up' : 'ui_ok', { vol: 0.6 });
    fillRow(slot); bump(slotRows[slot].querySelector('.hg-tune'), 'flash');
    focusSlot = slot; if (!picker) showSlotDetail();
    refreshStats(); header();
  }
  function bump(e, cls) { if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
  function setFrame(id) {
    if (id === S.frame) return;
    S.frame = id; save(); focusSlot = null;
    body.innerHTML = ''; renderFit(); header();
    ui.refocus(`.hg-frame[data-frame="${id}"]`);
    showFrameDetail(id);
  }
  function showFrameDetail(id) { if (picker || !detailEl) return; detailEl.innerHTML = detailHTML(FRAMES[id]); drawSchem(null); }
  function showSlotDetail() {
    if (!detailEl) return;
    const m = MODULES[S.loadout[focusSlot]];
    detailEl.innerHTML = `<div class="hg-d-slot">${SLOT_LABEL[focusSlot] || ''} mount</div>` + detailHTML(m, { tune: m ? tuneOf(m.id) : null, emptyNote: MANDATORY.includes(focusSlot) ? '' : 'Optional mount. Nothing bolted on: less mass, less draw, fewer tricks.' });
  }
  function drawSchem(focus = focusSlot, loadout = S.loadout) { if (schemEl) schemEl.innerHTML = `<div class="hg-schem-t"><span>${esc(FRAMES[S.frame].name)}</span><span class="mono">${FRAMES[S.frame].slots.length} HARDPOINTS</span></div>` + schematicSVG(S.frame, loadout, focus); }

  // picker
  function hypo(slot, id) {
    const L = { ...S.loadout, [slot]: id || null };
    if (id && SLOT_TYPE[slot] === 'util') { const other = slot === 'util1' ? 'util2' : 'util1'; if (L[other] === id) L[other] = S.loadout[slot] || null; }
    return L;
  }
  function openPicker(slot) {
    if (picker) closePicker(false);
    const type = SLOT_TYPE[slot], cur = S.loadout[slot] || null;
    const other = type === 'util' ? (slot === 'util1' ? 'util2' : 'util1') : null;
    const opts = MODULE_LIST.filter((m) => m.slot === type && S.owned.includes(m.id)).map((m) => m.id);
    if (!MANDATORY.includes(slot)) opts.push(null);
    const list = el('div.hg-pick-list.scroll');
    const pd = el('div.hg-pick-detail.scroll');
    let skipTap = false;
    const preview = (id) => {
      picker.previewId = id;
      for (const b of list.children) b.classList.toggle('pv', (b.dataset.id || null) === id);
      const m = id ? MODULES[id] : null;
      pd.innerHTML = detailHTML(m, { tune: m ? tuneOf(m.id) : null });
      const L = hypo(slot, id);
      drawSchem(slot, L);
      refreshStats(id === cur ? null : computeStats(S.frame, L, S.tune));
    };
    for (const id of opts) {
      const m = id ? MODULES[id] : null;
      const inOther = other && id && S.loadout[other] === id && FRAMES[S.frame].slots.includes(other);
      const b = el('button.hg-opt' + (id === cur ? '.on' : ''), { dataset: id ? { id, silent: '1' } : { silent: '1' } });
      b.innerHTML = m
        ? `<span class="nm">${esc(m.name)}</span><span class="tag t${m.tier}">T${m.tier}</span>${id === cur ? '<span class="hg-fitted">FITTED</span>' : inOther ? `<span class="hg-fitted swap">SWAP ${SLOT_CODE[other]}</span>` : ''}<span class="nums mono">${m.mass}<small>t</small> ${m.supply ? `<span class="teal">+${m.supply}</span>` : m.power || 0}<small>MW</small></span>`
        : `<span class="nm dim">— empty —</span>${id === cur ? '<span class="hg-fitted">FITTED</span>' : ''}<span class="nums mono mute">0<small>t</small> 0<small>MW</small></span>`;
      b.addEventListener('focus', () => preview(id));
      b.addEventListener('pointerdown', (e) => { skipTap = e.pointerType === 'touch' && picker && picker.previewId !== id; });
      b.addEventListener('click', () => { if (skipTap) { skipTap = false; sfx('ui_move', { vol: 0.5 }); preview(id); return; } equip(slot, id); });
      list.append(b);
    }
    const pEl = el('div.hg-picker.panel',
      el('div.hg-pick-head', el('h3', { html: `Fit <b class="amber">${SLOT_LABEL[slot]}</b>` }), el('span.hg-hint', { html: `${key('ok')} fit <span class="sep"></span> ${key('back')} cancel` })),
      list, pd,
      el('button.btn.small.back.hg-pick-x', { onclick: () => closePicker(true) }, 'Cancel'));
    picker = { slot, previewId: undefined, el: pEl };
    midEl.insertBefore(pEl, tamEl);
    fitEl.classList.add('picking');
    for (const s in slotRows) slotRows[s].classList.toggle('sel', s === slot);
    picker.pop = ui.pushScope(pEl, { onBack: () => closePicker(true), initial: '.hg-opt.on' });
    preview(cur);
    pEl.scrollIntoView({ block: 'nearest' });
  }
  function closePicker(restore) {
    if (!picker) return;
    const p = picker; picker = null;
    p.pop(); p.el.remove();
    if (fitEl) fitEl.classList.remove('picking');
    for (const s in slotRows) slotRows[s].classList.remove('sel');
    if (restore) { showSlotDetail(); drawSchem(); refreshStats(); const r = slotRows[p.slot]; if (r) requestAnimationFrame(() => { if (!closed && !picker) { r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'nearest' }); } }); }
  }
  function equip(slot, id) {
    const cur = S.loadout[slot] || null;
    if (id !== cur) {
      S.loadout = hypo(slot, id); save();
      sfx('ui_ok');
      for (const s in slotRows) fillRow(s);
      bump(slotRows[slot], 'flash');
    } else sfx('ui_ok', { vol: 0.4 });
    focusSlot = slot;
    closePicker(true); header();
  }

  // stat sheet
  function buildStats(host) {
    const R = { rows: {}, last: {} };
    R.cmp = el('span.hg-cmp');
    host.append(el('div.hg-stats-head', el('h3', { text: 'Stat sheet' }), R.cmp));
    R.bUse = el('b.mono'); R.bCap = el('span.mono'); R.bD = el('span.d.mono');
    R.bFill = el('i'); R.bGhost = el('b'); R.bSub = el('div.hg-budget-sub');
    R.budget = el('div.hg-budget',
      el('div.hg-budget-top', el('span.l', { text: 'Power budget' }), el('span.hg-budget-num', R.bUse, R.bCap, R.bD)),
      el('div.hg-budget-bar', R.bFill, R.bGhost), R.bSub);
    const blocks = el('div.hg-blocks');
    for (const [id, title, rows] of BLOCKS) {
      const b = el('div.hg-block.b-' + id, el('div.hg-block-t', el('span', { text: title })));
      if (id === 'power') b.append(R.budget);
      for (const r of rows) {
        const o = { fill: el('i'), ghost: el('b'), val: el('span.v.mono'), d: el('span.d.mono') };
        o.row = el('div.hg-stat', el('span.l', { text: r.l }), o.d, o.val, el('span.hg-sbar', o.fill, o.ghost));
        R.rows[r.k] = o; b.append(o.row);
        if (r.spark) { R.spark = el('div.hg-spark'); b.append(R.spark); }
      }
      blocks.append(b);
    }
    R.flags = el('div.hg-flags');
    blocks.append(el('div.hg-block.b-flags', el('div.hg-block-t', el('span', { text: 'Special' })), R.flags));
    host.append(blocks);
    statRefs = R;
  }
  function refreshStats(hyp = null) {
    const R = statRefs; if (!R) return;
    const base = curStats(), s = hyp || base, cmp = !!hyp;
    R.cmp.textContent = cmp ? 'COMPARING' : ''; R.cmp.classList.toggle('on', cmp);
    const dtxt = (d, good, f, arrow) => {
      if (Math.abs(d) < 0.05) return ['', ''];
      const g = d * good > 0, txt = arrow ? '' : f(Math.abs(d), null).replace(/^[×+]/, '');
      if (!arrow && /^0(\.0+)?(\D|$)/.test(txt)) return ['', ''];
      return [(d > 0 ? '▲' : '▼') + txt, g ? 'good' : 'bad'];
    };
    const setTxt = (k, e, txt) => { if (R.last[k] !== txt) { e.textContent = txt; if (R.last[k] != null && !cmp && !R.wasCmp) bump(e, 'flash'); R.last[k] = txt; } };
    // budget
    const over = s.powerUse - s.powerCap;
    setTxt('bUse', R.bUse, n1(s.powerUse));
    setTxt('bCap', R.bCap, ` / ${n1(s.powerCap)} MW`);
    const scale = Math.max(s.powerCap, s.powerUse, base.powerCap, 1);
    R.bFill.style.width = (clamp01(s.powerUse / scale) * 100).toFixed(1) + '%';
    R.budget.style.setProperty('--cap', (clamp01(s.powerCap / scale) * 100).toFixed(1) + '%');
    R.bGhost.style.left = (clamp01(base.powerUse / scale) * 100).toFixed(1) + '%'; R.bGhost.classList.toggle('on', cmp);
    R.budget.classList.toggle('over', !s.powerOK); R.budget.classList.toggle('tight', s.powerOK && s.powerCap - s.powerUse < s.powerCap * 0.1);
    R.bSub.innerHTML = s.powerOK ? `<b class="mono">${n1(-over)} MW</b> headroom` : `TAM WON’T SIGN OFF <b class="mono">· ${n1(over)} MW OVER</b>`;
    if (cmp) { const dh = (s.powerCap - s.powerUse) - (base.powerCap - base.powerUse); const [t, c] = dtxt(dh, 1, (v) => n1(v)); R.bD.textContent = t; R.bD.className = 'd mono ' + c; } else R.bD.textContent = '';
    // rows
    for (const [, , rows] of BLOCKS) for (const r of rows) {
      const o = R.rows[r.k], v = r.v(s), bv = r.v(base);
      setTxt(r.k, o.val, r.f(v, s));
      o.fill.style.width = (clamp01(v / r.max) * 100).toFixed(1) + '%';
      o.ghost.style.left = (clamp01(bv / r.max) * 100).toFixed(1) + '%'; o.ghost.classList.toggle('on', cmp && Math.abs(v - bv) > 0.05);
      const [t, c] = cmp ? dtxt(v - bv, r.good, r.f, r.arrow) : ['', ''];
      o.d.textContent = t; o.d.className = 'd mono ' + c; o.row.className = 'hg-stat ' + (c ? 'ch-' + c : '');
      if (r.k === 'sustain') o.row.classList.toggle('hot', s.sustain < 4);
      if (r.k === 'hps') o.fill.classList.toggle('warn', s.heatPerSec > s.cooling);
    }
    // sparkline
    const hot = s.sustain < 4;
    R.spark.innerHTML = `<svg viewBox="0 0 100 26" preserveAspectRatio="none"><path class="cap" d="M0 2 H100"/>${cmp ? `<path class="ghost" d="${heatPath(base)}"/>` : ''}<path class="heat${hot ? ' hot' : ''}${s.sustain === Infinity ? ' inf' : ''}" d="${heatPath(s)}"/></svg><div class="hg-spark-ax mono"><span>0s</span><span>heat while holding the trigger</span><span>16s</span></div>`;
    // flags
    const fa = flagsOf(s), fb = flagsOf(base);
    const chips = fa.map((x) => `<span class="hg-chip${cmp && !fb.includes(x) ? ' add' : ''}">${esc(x)}</span>`).concat(cmp ? fb.filter((x) => !fa.includes(x)).map((x) => `<span class="hg-chip gone">${esc(x)}</span>`) : []);
    R.flags.innerHTML = chips.join('') || '<span class="mute">none fitted</span>';
    R.wasCmp = cmp;
    setTam(tamFit(s));
  }

  // ── FABRICATOR ───────────────────────────────────────────────────────────
  let queueEl, fabDetail, bays = [];
  function renderFab() {
    const jobs = jobsOf('fab');
    const queued = new Set(jobs.map((j) => j.what));
    const avail = S.blueprints.filter((id) => itemDef(id) && !owns(id) && !queued.has(id));
    const built = S.blueprints.filter((id) => itemDef(id) && owns(id));
    const full = jobs.length >= FAB_MAX;
    const list = el('div.hg-bp-list.scroll');
    const typeOf = (id) => (id.startsWith('frame:') ? 'frame' : MODULES[id].slot);
    if (!S.blueprints.length) list.append(el('div.hg-bp-none', el('div.big', { text: 'NO BLUEPRINTS ON FILE' }), el('p.dim', { text: 'Fly the next job. Wrecks are full of other people’s good ideas.' })));
    else if (!avail.length) list.append(el('div.hg-bp-none', el('div.big', { text: 'NOTHING LEFT TO BUILD' }), el('p.dim', { text: 'Finish the next job. New wrecks, new blueprints.' })));
    for (const type of TYPE_ORDER) {
      const ids = avail.filter((id) => typeOf(id) === type); if (!ids.length) continue;
      const grid = el('div.hg-bp-grid');
      for (const id of ids) {
        const def = itemDef(id), poor = S.scrap < def.cost, cant = poor || full;
        const b = el('button.hg-bp-row' + (cant ? '.cant' : ''), { dataset: { id, silent: '1' }, onfocus: () => showBp(id), onclick: () => build(id) });
        b.innerHTML = `<span class="top"><span class="nm">${esc(def.name)}</span><span class="tag t${def.tier}">T${def.tier}</span></span><span class="meta mono"><span class="${poor ? 'red' : 'amber'}"><i class="hg-scrapico"></i>${def.cost}</span><span>⏱ ${fmtTime(def.time)}</span></span><span class="go">${poor ? 'SHORT' : full ? 'FULL' : 'BUILD'}</span>`;
        grid.append(b);
      }
      list.append(el('div.hg-bp-group', el('div.hg-block-t', el('span', { text: TYPE_LABEL[type] })), grid));
    }
    if (built.length) list.append(el('div.hg-bp-group.built', el('div.hg-block-t', el('span', { text: `Built · ${built.length}` })), el('div.hg-chips', built.map((id) => el('span.hg-chip', { text: itemDef(id).name })))));
    queueEl = el('div.hg-queue.panel');
    fabDetail = el('div.hg-detail.panel.scroll');
    body.append(el('div.hg-fab',
      el('section.hg-col.hg-bp.panel', el('div.hg-stats-head', el('h3', { text: 'Blueprints' }), el('span.hg-hint', { html: `${key('ok')} build` })), list),
      el('section.hg-col.hg-fabside', queueEl, fabDetail, tamEl)));
    renderQueue();
    fabDetail.innerHTML = avail.length ? detailHTML(itemDef(avail[0]), { cost: true }) : `<div class="hg-d-empty"><div class="hg-d-name dim">Fabricator idle</div><p class="dim">Blueprints you recover show up here. Builds run on the wall clock: go fly, come back, collect.</p></div>`;
    setTam(tamFab());
  }
  function showBp(id) { if (fabDetail) fabDetail.innerHTML = detailHTML(itemDef(id), { cost: true }); }
  function renderQueue() {
    if (!queueEl) return;
    const jobs = jobsOf('fab').slice(0, FAB_MAX);
    queueEl.innerHTML = ''; bays = [];
    queueEl.append(el('div.hg-stats-head', el('h3', { text: 'Fabricator' }), el('span.hg-cmp.on', { text: `${jobs.length}/${FAB_MAX} BAYS` })));
    for (let i = 0; i < FAB_MAX; i++) {
      const job = jobs[i];
      if (!job) { queueEl.append(el('div.hg-bay.idle', el('span.hg-bay-n.mono', { text: 'BAY ' + (i + 1) }), el('span.hg-bay-name.mute', { text: 'idle · awaiting order' }))); continue; }
      const def = itemDef(job.what) || { name: job.what, tier: 0 };
      const done = jobDone(job);
      const fill = el('i'), time = el('span.hg-bay-time.mono');
      const bay = el('div.hg-bay' + (done ? '.done' : '.run'),
        el('span.hg-bay-n.mono', { text: 'BAY ' + (i + 1) }),
        el('span.hg-bay-name', el('span.nm', { text: def.name }), el('span.tag.t' + def.tier, { text: 'T' + def.tier })),
        done ? el('button.btn.small.primary.hg-collect', { dataset: { silent: '1', job: job.id }, onclick: () => collect(job) }, 'Collect') : time,
        el('div.hg-bay-bar', fill));
      bays.push({ job, fill, time, done });
      queueEl.append(bay);
    }
    tick();
  }
  function tick() {
    if (closed) return;
    let flip = false;
    for (const b of bays) {
      const done = jobDone(b.job);
      if (done !== b.done) flip = true;
      b.fill.style.width = (jobProgress(b.job) * 100).toFixed(1) + '%';
      if (!done) b.time.textContent = fmtTime(jobRemaining(b.job));
    }
    let fresh = false;
    for (const j of jobsOf('fab')) if (jobDone(j) && !doneSeen.has(j.id)) { doneSeen.add(j.id); fresh = true; const d = itemDef(j.what); ui.toast(`Fabricator: <b>${esc(d ? d.name : j.what)}</b> ready to collect`, 'good'); }
    if (fresh) { sfx('level_up', { vol: 0.6 }); header(); }
    if (flip && tab === 'fab') { const had = document.activeElement && container.contains(document.activeElement); renderQueue(); setTam(tamFab()); if (!had && ui.scopeDepth) ui.refocus('.hg-collect'); }
  }
  let lastBuild = 0;
  function build(id) {
    const def = itemDef(id); if (!def) return;
    // a double-click must not queue the same print twice, nor order whatever row slid under the cursor
    if (owns(id) || jobsOf('fab').some((j) => j.what === id) || performance.now() - lastBuild < 450) return;
    if (jobsOf('fab').length >= FAB_MAX) { sfx('ui_deny'); ui.toast('Both fabricator bays are busy', 'bad'); return; }
    if (S.scrap < def.cost) { sfx('ui_deny'); ui.toast(`Need <b>${def.cost - S.scrap}</b> more scrap`, 'bad'); return; }
    lastBuild = performance.now();
    addScrap(-def.cost);
    startJob('fab', id, def.time);
    sfx('ui_ok');
    ui.toast(`Fabricating <b>${esc(def.name)}</b> · ${fmtTime(def.time)}`);
    refreshFab('.hg-bp-row');
  }
  function refreshFab(sel) {
    const sc = body.querySelector('.hg-bp-list'); const y = sc ? sc.scrollTop : 0;
    body.innerHTML = ''; renderFab(); header();
    const sc2 = body.querySelector('.hg-bp-list'); if (sc2) sc2.scrollTop = y;
    ui.refocus(sel);
  }
  function collect(job) {
    if (!jobDone(job) || !S.jobs.includes(job)) return;
    const id = job.what, def = itemDef(id), isFrame = id.startsWith('frame:');
    if (def) { if (isFrame) { if (!S.framesOwned.includes(def.id)) S.framesOwned.push(def.id); } else if (!S.owned.includes(id)) S.owned.push(id); }
    removeJob(job); save();
    sfx('craft_done');
    if (!def) { refreshFab('.hg-collect, .hg-bp-row'); return; }
    ui.toast(`Built: <b>${esc(def.name)}</b>`, 'good');
    refreshFab('.hg-collect, .hg-bp-row');
    const slotFor = () => { const fr = FRAMES[S.frame]; const c = fr.slots.filter((s) => SLOT_TYPE[s] === def.slot); return c.find((s) => !S.loadout[s]) || c[0]; };
    if (!isFrame && !slotFor()) { ui.toast(`No ${esc((TYPE_LABEL[def.slot] || '').toLowerCase())} mount on the ${esc(FRAMES[S.frame].name)} yet`); return; }
    ui.confirm(`<b class="amber">${esc(def.name)}</b> is off the printer and still warm.<br><span class="dim">${isFrame ? 'Move your fittings over to the new frame now?' : 'Bolt it on now?'}</span>`, 'Fit now', 'Later').then((yes) => {
      if (closed) return;
      if (!yes) { ui.refocus('.hg-collect, .hg-bp-row'); return; }
      if (isFrame) { S.frame = def.id; save(); focusSlot = null; setTab('fit', `.hg-frame[data-frame="${def.id}"]`); return; }
      const slot = slotFor();
      S.loadout = hypo(slot, id); save(); focusSlot = slot;
      setTab('fit', `.hg-slot[data-slot="${slot}"]`);
      bump(slotRows[slot], 'flash');
    });
  }

  // boot
  renderFit(); header();
  const pop = ui.pushScope(container, { onBack: () => onClose && onClose(), initial: '.hg-slot' });
  timer = setInterval(tick, 300);

  return {
    close() {
      if (closed) return; closed = true;
      clearInterval(timer);
      if (picker) { try { picker.pop(); } catch { /* scope already gone */ } picker = null; }
      pop();
      container.innerHTML = ''; container.classList.remove('hangar');
    },
  };
}
