// In-game menus: hero/inventory, talents, skills, journal, map, settings, system, death, travel.
import { G } from './state.js';
import { ui, $, el, skillIcon, xpNeed } from './ui.js';
import { input } from './input.js';
import { makeCanvas, rect } from './gfx.js';
import { SLOTS, SLOT_NAME, RARITY, itemLines, itemScore, salvageValue, sellValue, LEG } from './items.js';
import { drawItemIcon } from './objects.js';
import { CALLINGS, SKILLS, CALLING_SKILLS, TALENTS } from './skills.js';
import { game, TALENT_CAP } from './game.js';
import { POI, BIOMES, LORE } from './overworld.js';
import { MOBS } from './mobs.js';
import { story } from './story.js';
import { sfx, setVolumes } from './audio.js';
import { saveSettings } from './save.js';
import { esc, fmt, clamp, ID } from './util.js';

const TABS = [
  ['hero', 'Hero'], ['talents', 'Talents'], ['skills', 'Skills'], ['journal', 'Journal'], ['map', 'Map'], ['pets', 'Pets'], ['cards', 'Cards'], ['settings', 'Options'], ['system', 'System'],
];
export const tabRenderers = {};

export function itemCanvas(it, scale = 2) {
  const c = makeCanvas(10 * scale, 10 * scale);
  const x = c.getContext('2d');
  if (it) drawItemIcon(x, it, 0, 0, scale);
  return c;
}
export function itemTip(it, cmp, hero) {
  if (!it) return '<div class="dim">Empty</div>';
  const R = RARITY[it.r];
  let h = `<div class="nm" style="color:${R.col}">${esc(it.n)}${it.up ? ` <span class="green">+${it.up}</span>` : ''}</div>
    <div class="dim">${R.n} ${SLOT_NAME[it.s]}${it.c ? ' (' + CALLINGS[it.c].name + ')' : ''} • iLvl ${it.l}</div><div class="sep"></div>`;
  for (const l of itemLines(it)) h += `<div class="ln ${l.base ? 'base' : ''} ${l.leg ? 'leg' : ''}">${esc(l.t)}</div>`;
  if (cmp !== undefined) {
    const d = itemScore(it) - itemScore(cmp);
    if (it.c && hero && it.c !== hero.calling) h += `<div class="delta red">Cannot equip: ${CALLINGS[it.c].name} weapon</div>`;
    else if (!cmp) h += `<div class="delta green">▲ Empty slot — equip it!</div>`;
    else h += `<div class="delta ${d > 0 ? 'green' : d < 0 ? 'red' : 'dim'}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} Power ${d > 0 ? '+' : ''}${d} vs equipped</div>`;
  }
  return h;
}

function heroOf(args) { return (args.p || G.players[0]).hero; }
function playerOf(args) { return args.p || G.players[0]; }

ui.register('menu', (args = {}) => {
  if (ui.layers.find((l) => l.name === 'menu')) return;
  let tab = args.tab || 'hero';
  const L = ui.panel(`<div class="tabs"></div><div class="pbody"></div>`, { name: 'menu' });
  const root = L.root;
  const tabs = $('.tabs', root), body = $('.pbody', root);
  const render = () => {
    const avail = TABS.filter(([k]) => k !== 'cards' || G.save.world.flags.cards).filter(([k]) => k !== 'pets' || G.save.pets.length || G.save.world.flags.pets);
    tabs.innerHTML = `<span class="dim" style="margin-right:4px">${input.lastDevice === 'pad' ? 'LB' : 'Q'}</span>` + avail.map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${n}${k === 'talents' && heroOf(args).pts ? ' ★' : ''}</button>`).join('') +
      `<span class="dim">${input.lastDevice === 'pad' ? 'RB' : 'E'}</span><button class="btn x" data-nav data-close>×</button>`;
    body.innerHTML = '';
    (tabRenderers[tab] || (() => {}))(body, args, L, render);
    L.focus = null;
    const first = body.querySelector('[data-nav][data-default]') || body.querySelector('[data-nav]:not([disabled])');
    ui.autoFocus(L, (L.focusId && body.querySelector(`[data-nid="${L.focusId}"]`)) || first);
  };
  tabs.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; sfx('ui'); render(); } };
  L.onTab = (d) => {
    const avail = TABS.filter(([k]) => k !== 'cards' || G.save.world.flags.cards).filter(([k]) => k !== 'pets' || G.save.pets.length || G.save.world.flags.pets).map(([k]) => k);
    tab = avail[(avail.indexOf(tab) + d + avail.length) % avail.length]; render();
  };
  render();
});

// ---------------- HERO / INVENTORY ----------------
tabRenderers.hero = (body, args, L, rerender) => {
  const p = playerOf(args), h = p.hero;
  const ctx = args.ctx || null; // 'stash' | 'sell'
  body.innerHTML = `<div class="col" style="width:38%"><div class="hdr">${esc(h.name)} — ${CALLINGS[h.calling].name} Lv ${h.level}</div>
      <div class="row wrap equip"></div><div class="sep"></div><div class="stats scroll" style="flex:1"></div></div>
    <div class="col grow" style="min-width:0"><div class="row"><span class="hdr grow">Bag (${h.bag.length}/30)</span><span class="gold">${fmt(G.save.gold)}g</span> <span class="purple">${fmt(G.save.shards)} shards</span></div>
      <div class="grid bag scroll" style="max-height:48%"></div>
      <div class="box dark tip" style="flex:1;min-height:0;overflow:auto"></div>
      <div class="row wrap acts"></div></div>`;
  const eq = $('.equip', body), bag = $('.bag', body), tip = $('.tip', body), acts = $('.acts', body), stats = $('.stats', body);
  let sel = null;
  const slotEl = (it, kind, idx) => {
    const s = el('button', 'slot' + (it ? ' r' + it.r : ''));
    s.dataset.nav = ''; s.dataset.nid = kind + idx;
    s.appendChild(itemCanvas(it));
    if (kind === 'eq') { const l = el('span', 'lbl', SLOT_NAME[idx][0]); s.appendChild(l); }
    if (it && it.up) s.appendChild(el('span', 'up', '+' + it.up));
    if (kind === 'bag' && it && !it.seen) s.appendChild(el('span', 'new', '•'));
    if (kind === 'bag' && it && (!it.c || it.c === h.calling) && itemScore(it) > itemScore(h.gear[it.s])) s.appendChild(el('span', 'better', '▲'));
    s.onfocusnav = () => { showTip(it, kind, idx); };
    s.onmouseenter = () => showTip(it, kind, idx);
    s.onclick = () => { select(it, kind, idx); };
    return s;
  };
  const showTip = (it, kind, idx) => {
    if (it) it.seen = 1;
    tip.innerHTML = itemTip(it, kind === 'bag' || kind === 'stash' ? h.gear[it?.s] || null : undefined, h);
  };
  const select = (it, kind, idx) => {
    if (!it) return;
    sel = { it, kind, idx };
    const btns = [];
    if (kind === 'bag') {
      if (!it.c || it.c === h.calling) btns.push(['Equip', () => equip(idx)]);
      btns.push([`Salvage (+${salvageValue(it)} shards)`, () => salvage(idx)]);
      if (ctx === 'stash') btns.push(['To Stash', () => { if (G.save.stash.length >= 40) { ui.toast('Stash full'); return; } G.save.stash.push(h.bag.splice(idx, 1)[0]); done(); }]);
      if (ctx === 'sell') btns.push([`Sell (+${sellValue(it)}g)`, () => { G.save.gold += sellValue(it); h.bag.splice(idx, 1); sfx('gold'); done(); }]);
    } else if (kind === 'eq') {
      btns.push(['Unequip', () => { if (h.bag.length >= 30) { ui.toast('Bag full'); return; } h.bag.push(h.gear[idx]); h.gear[idx] = null; done(); }]);
    }
    btns.push(['Cancel', () => { acts.innerHTML = ''; ui.refocus(L); }]);
    acts.innerHTML = '';
    btns.forEach(([t, fn], i) => { const b = el('button', 'btn' + (i === 0 ? ' primary' : ''), t); b.dataset.nav = ''; if (i === 0) b.dataset.default = 1; b.onclick = fn; acts.appendChild(b); });
    L.focusId = kind + idx;
    ui.autoFocus(L, acts.firstChild);
  };
  const done = () => { p.computeStats(); sfx('uiOk'); renderAll(); };
  const equip = (idx) => {
    const it = h.bag[idx];
    const old = h.gear[it.s];
    h.gear[it.s] = it;
    if (old) h.bag[idx] = old; else h.bag.splice(idx, 1);
    G.events.push({ t: 'equip' });
    story.event('equip');
    done();
  };
  const salvage = (idx) => { const it = h.bag.splice(idx, 1)[0]; G.save.shards += salvageValue(it); sfx('mine'); done(); };
  const renderAll = () => {
    eq.innerHTML = ''; bag.innerHTML = ''; acts.innerHTML = '';
    for (const s of SLOTS) eq.appendChild(slotEl(h.gear[s], 'eq', s));
    h.bag.forEach((it, i) => bag.appendChild(slotEl(it, 'bag', i)));
    for (let i = h.bag.length; i < 30; i++) { const e = el('div', 'slot'); bag.appendChild(e); }
    const s = p.stats;
    const row = (a, b) => `<div class="stat"><span class="dim">${a}</span><b>${b}</b></div>`;
    stats.innerHTML = row('Life', `${Math.ceil(p.hp)}/${p.maxHp}`) + row('Weapon Damage', s.wd.toFixed(1)) + row('Damage Bonus', '+' + Math.round(s.dmgPct * 100) + '%') +
      row('Crit Chance', (s.crit * 100).toFixed(1) + '%') + row('Crit Damage', Math.round(s.critMult * 100) + '%') + row('Attack Speed', Math.round(s.aspd * 100) + '%') +
      row('Armor', Math.round(s.armor) + ` (${Math.round((1 - 100 / (100 + s.armor)) * 100)}% phys reduction)`) + row('Resistances', Math.round(p.res.fire * 100) + '%') + row('Move Speed', s.move.toFixed(2)) +
      row('Cooldown Reduction', Math.round(s.cdr * 100) + '%') + row('Fire / Frost / Storm', `+${Math.round(s.fire * 100)}/${Math.round(s.frost * 100)}/${Math.round(s.storm * 100)}%`) +
      row('Life per Hit', s.loh.toFixed(1)) + row('Focus Regen', s.freg.toFixed(1) + '/s') + row('Stagger Power', Math.round(s.poise * 100) + '%') +
      row('XP', `${fmt(h.xp)} / ${fmt(xpNeed(h.level))}`) + (h.glory ? row('Glory', '+' + h.glory + '% dmg') : '');
    const tools = el('div', 'row wrap');
    const b1 = el('button', 'btn', 'Salvage all Common & Magic'); b1.dataset.nav = ''; b1.onclick = () => {
      let n = 0, sh = 0; h.bag = h.bag.filter((it) => { if (it.r <= 1 && !it.lock) { n++; sh += salvageValue(it); return false; } return true; }); G.save.shards += sh; ui.toast(`Salvaged ${n} items for ${sh} shards`); done(); };
    const b2 = el('button', 'btn', 'Equip best'); b2.dataset.nav = ''; b2.onclick = () => {
      for (const sl of SLOTS) { let bi = -1, bs = itemScore(h.gear[sl]); h.bag.forEach((it, i) => { if (it.s === sl && (!it.c || it.c === h.calling) && itemScore(it) > bs) { bs = itemScore(it); bi = i; } }); if (bi >= 0) { const it = h.bag[bi]; const old = h.gear[sl]; h.gear[sl] = it; if (old) h.bag[bi] = old; else h.bag.splice(bi, 1); } }
      story.event('equip'); done(); };
    tools.append(b2, b1);
    stats.appendChild(tools);
    tip.innerHTML = '<div class="dim">Select an item. Items marked ▲ are upgrades.</div>';
    ui.refocus(L);
  };
  renderAll();
};

// ---------------- TALENTS ----------------
tabRenderers.talents = (body, args, L, rerender) => {
  const p = playerOf(args), h = p.hero;
  const T = TALENTS[h.calling];
  const spent = Object.keys(h.talents).length;
  body.innerHTML = `<div class="col grow"><div class="row"><div class="hdr grow">Talents — <span class="${h.pts ? 'gold' : 'dim'}">${h.pts || 0} point${h.pts === 1 ? '' : 's'} available</span></div>
    <button class="btn" data-nav data-reset>Reset (${resetCost(h)}g)</button></div>
    <div class="talents"></div><div class="box dark tdesc" style="margin-top:6px;min-height:40px"></div></div>`;
  const wrap = $('.talents', body), desc = $('.tdesc', body);
  T.forEach((br, bi) => {
    const c = el('div', 'tbranch');
    c.appendChild(el('div', 'gold', br.name));
    br.nodes.forEach((n, ni) => {
      const have = !!h.talents[n.id];
      const prevOk = ni === 0 || h.talents[br.nodes[ni - 1].id];
      const avail = !have && prevOk && h.pts > 0;
      const b = el('button', 'tnode ' + (have ? 'on' : avail ? 'avail' : !prevOk ? 'lock' : ''), `${n.name}`);
      b.dataset.nav = ''; b.dataset.nid = n.id;
      const show = () => { desc.innerHTML = `<span class="gold">${n.name}</span> — ${esc(n.d)}${!prevOk ? '<br><span class="dim">Requires the previous talent in this branch.</span>' : have ? '<br><span class="green">Learned</span>' : ''}`; };
      b.onfocusnav = show; b.onmouseenter = show;
      b.onclick = () => {
        if (!avail) { sfx('deny'); show(); return; }
        h.talents[n.id] = 1; h.pts--; p.computeStats(); sfx('levelup'); story.event('talent');
        L.focusId = n.id; rerender();
      };
      c.appendChild(b);
    });
    wrap.appendChild(c);
  });
  desc.innerHTML = '<span class="dim">Earn a point each level (up to 12). Each branch must be learned in order. Talents change how your skills behave — experiment freely; you can reset at any time.</span>';
  $('[data-reset]', body).onclick = () => {
    const c = resetCost(h);
    if (!spent) return;
    if (G.save.gold < c) { ui.toast('Not enough gold'); return; }
    G.save.gold -= c; h.pts = (h.pts || 0) + spent; h.talents = {}; p.computeStats(); rerender();
  };
};
const resetCost = (h) => Math.max(0, (h.level - 4) * 15);

// ---------------- SKILLS ----------------
tabRenderers.skills = (body, args, L, rerender) => {
  const p = playerOf(args), h = p.hero;
  let pick = args._pick ?? null;
  const keys = ['skill1', 'skill2', 'skill3', 'skill4'];
  const lab = (a) => (input.lastDevice === 'pad' ? { skill1: 'X', skill2: 'Y', skill3: 'RB', skill4: 'RT' }[a] : { skill1: 'RMB/1', skill2: 'Q', skill3: 'E', skill4: 'R' }[a]);
  body.innerHTML = `<div class="col" style="width:40%"><div class="hdr">Equipped</div><div class="col slots"></div><div class="dim" style="margin-top:6px">Choose a skill on the right, then a slot to place it in.</div></div>
    <div class="col grow"><div class="hdr">${CALLINGS[h.calling].name} skills</div><div class="col list scroll"></div><div class="box dark sdesc" style="flex:1"></div></div>`;
  const slots = $('.slots', body), list = $('.list', body), desc = $('.sdesc', body);
  const descOf = (id) => { const s = SKILLS[id]; return `<span class="gold">${s.name}</span> <span class="dim">— ${s.cost} focus, ${s.cd}s cooldown${s.lvl > h.level ? `, unlocks at level ${s.lvl}` : ''}</span><br>${esc(s.desc)}`; };
  h.skills.forEach((id, i) => {
    const b = el('button', 'btn row', ''); b.dataset.nav = ''; b.dataset.nid = 'slot' + i;
    const c = makeCanvas(16, 16); c.getContext('2d').drawImage(skillIcon(id), 0, 0); c.style.width = c.style.height = 'calc(var(--u)*16)'; c.style.imageRendering = 'pixelated';
    b.append(c, el('span', '', `[${lab(keys[i])}] ${SKILLS[id].name}`));
    b.onfocusnav = () => (desc.innerHTML = descOf(id));
    b.onclick = () => {
      if (pick) { const j = h.skills.indexOf(pick); if (j >= 0) h.skills[j] = h.skills[i]; h.skills[i] = pick; sfx('uiOk'); args._pick = null; L.focusId = 'slot' + i; rerender(); }
    };
    slots.appendChild(b);
  });
  CALLING_SKILLS[h.calling].forEach((id) => {
    const s = SKILLS[id];
    const b = el('button', 'btn row' + (pick === id ? ' primary' : ''), ''); b.dataset.nav = ''; b.dataset.nid = 'sk' + id;
    const c = makeCanvas(16, 16); c.getContext('2d').drawImage(skillIcon(id), 0, 0); c.style.width = c.style.height = 'calc(var(--u)*16)'; c.style.imageRendering = 'pixelated';
    b.append(c, el('span', s.lvl > h.level ? 'dim' : '', `${s.name}${h.skills.includes(id) ? ' ✓' : ''}${s.lvl > h.level ? ' (Lv ' + s.lvl + ')' : ''}`));
    b.onfocusnav = () => (desc.innerHTML = descOf(id));
    b.onmouseenter = b.onfocusnav;
    b.onclick = () => { args._pick = id; L.focusId = 'slot0'; rerender(); };
    list.appendChild(b);
  });
  desc.innerHTML = descOf(pick || h.skills[0]);
};

// ---------------- JOURNAL ----------------
tabRenderers.journal = (body, args) => {
  const S = G.save;
  const q = story.journal();
  const kills = S.codex || {};
  body.innerHTML = `<div class="col scroll" style="width:50%"><div class="hdr">Main Story</div>${q.main}<div class="sep"></div><div class="hdr">Side Tasks</div>${q.side || '<div class="dim">None yet. Talk to villagers.</div>'}</div>
    <div class="col scroll grow"><div class="hdr">Bestiary</div><div class="best"></div><div class="sep"></div><div class="hdr">Lore (${Object.keys(S.world.lore).length}/${LORE.length})</div><div class="lore"></div><div class="sep"></div><div class="hdr">Records</div>
    <div class="recs"></div></div>`;
  $('.best', body).innerHTML = Object.keys(MOBS).filter((k) => kills[k]).map((k) => `<div class="stat"><span>${MOBS[k].name}</span><b>${kills[k]}</b></div>`).join('') || '<div class="dim">Defeat monsters to record them.</div>';
  $('.lore', body).innerHTML = LORE.map((l, i) => S.world.lore[i] ? `<button class="btn" data-nav style="text-align:left;white-space:normal" data-l="${i}">${esc(l.title)}</button>` : `<div class="dim">??? </div>`).join('');
  $('.lore', body).onclick = (e) => { const b = e.target.closest('[data-l]'); if (b) { const l = LORE[+b.dataset.l]; ui.dialog([{ who: l.title, text: l.text }]); } };
  const st = S.stats;
  $('.recs', body).innerHTML = [['Time played', Math.floor(st.time / 60) + ' min'], ['Monsters slain', st.kills], ['Elites slain', st.elites], ['Reactions triggered', st.reactions], ['Perfect dodges', st.perfect], ['Chests opened', st.chests], ['Beasts befriended', st.tamed], ['Deaths', st.deaths], ['Deep Rift best tier', S.endgame.best], ['Gloam Nights survived', S.endgame.nights]].map(([a, b]) => `<div class="stat"><span class="dim">${a}</span><b>${b}</b></div>`).join('');
};

// ---------------- MAP ----------------
tabRenderers.map = (body, args) => {
  body.innerHTML = `<div class="col grow" style="align-items:center;min-width:0"><canvas class="bigmap" width="400" height="200" style="width:100%;max-height:100%;image-rendering:pixelated;border:2px solid #140c1c;background:#0d0a14"></canvas></div>
    <div class="col" style="width:30%"><div class="hdr">Legend</div><div><span class="gold">■</span> Waystone (attuned)</div><div class="dim">■ Waystone (unknown)</div><div><span class="green">■</span><span class="blue">■</span><span class="ember">■</span><span class="purple">■</span> Rifts</div><div><span style="color:#fff">■</span> You</div><div><span class="gold">◆</span> Objective</div>
    <div class="sep"></div><div class="dim">Regions:</div>${BIOMES.map((b) => `<div>${b.name} <span class="dim">Lv ${b.lvl[0]}–${b.lvl[1]}</span></div>`).join('')}</div>`;
  const c = $('.bigmap', body), x = c.getContext('2d');
  ui.composeFog();
  x.drawImage(ui.fog || ui.mapImg, 0, 0);
  const plot = (tx, ty, col, s = 4) => { x.fillStyle = '#140c1c'; x.fillRect(tx - ty + 200 - s / 2 - 1, (tx + ty) / 2 - s / 2 - 1, s + 2, s + 2); x.fillStyle = col; x.fillRect(tx - ty + 200 - s / 2, (tx + ty) / 2 - s / 2, s, s); };
  for (const m of ui.markers()) plot(m.x, m.y, m.c, 5);
  plot(100, 100, '#ffd36b', 4);
  if (G.questMarker) plot(G.questMarker.x, G.questMarker.y, '#ffffff', 5);
  for (const p of G.players) if (G.level.kind === 'overworld') plot(p.x, p.y, '#ffffff', 4);
  x.font = '10px Lantern'; x.textAlign = 'center'; x.fillStyle = '#e8e0d0';
  const lab = (t, tx, ty) => { x.fillStyle = '#140c1c'; x.fillText(t, tx - ty + 201, (tx + ty) / 2 + 1); x.fillStyle = '#e8e0d0'; x.fillText(t, tx - ty + 200, (tx + ty) / 2); };
  lab('Hearthmere', 100, 104); lab('Whisperwood', 150, 60); lab('Sunken Fen', 54, 146); lab('Cinder Peaks', 154, 152); lab('Gloamheart', 46, 50);
};

// ---------------- SETTINGS ----------------
tabRenderers.settings = (body, args, L, rerender) => {
  const S = G.settings;
  const row = (label, ctrl) => `<div class="row" style="justify-content:space-between"><span>${label}</span><span class="row">${ctrl}</span></div>`;
  const vol = (k) => `<button class="btn" data-nav data-v="${k}" data-d="-1">-</button><span style="width:40px;text-align:center">${Math.round(S[k] * 10)}</span><button class="btn" data-nav data-v="${k}" data-d="1">+</button>`;
  const tog = (k, on, off) => `<button class="btn" data-nav data-t="${k}">${S[k] ? on || 'On' : off || 'Off'}</button>`;
  body.innerHTML = `<div class="col grow scroll">${row('Master volume', vol('master'))}${row('Effects volume', vol('sfx'))}${row('Music volume', vol('music'))}
    ${row('Screen shake', tog('shake'))}${row('Gameplay hints', tog('hints'))}${row('Brighter nights', tog('bright'))}
    ${row('Difficulty', ['story', 'normal', 'hard'].map((d) => `<button class="btn ${S.difficulty === d ? 'primary' : ''}" data-nav data-diff="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join(''))}
    ${row('Fullscreen', '<button class="btn" data-nav data-fs>Toggle</button>')}
    <div class="sep"></div><div class="hdr">Controls</div>
    <div class="dim">Keyboard + Mouse: WASD move • Mouse aim • LMB attack • RMB/1, Q, E, R skills • Space dodge • F interact • C Lantern Flare • V flask • G pet command • I inventory • T talents • L journal • M map • Esc menu</div>
    <div class="dim">Gamepad: L-stick move • R-stick aim • A attack/interact • X, Y, RB, RT skills • B dodge • LT flare • LB flask • D-pad: inventory/talents/journal/pet • View: map • Menu: pause</div>
    <div class="dim">Touch: left thumb moves; buttons on the right attack (auto-aims), cast, dodge and flare.</div></div>`;
  body.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) { S[b.dataset.v] = clamp(Math.round((S[b.dataset.v] + 0.1 * +b.dataset.d) * 10) / 10, 0, 1); setVolumes(S.master, S.sfx, S.music); }
    else if (b.dataset.t) S[b.dataset.t] = S[b.dataset.t] ? 0 : 1;
    else if (b.dataset.diff) { S.difficulty = b.dataset.diff; game.applyDifficulty(); }
    else if (b.dataset.fs !== undefined) toggleFullscreen();
    saveSettings(S); L.focusId = null; const f = b.dataset.nid = 'x' + Math.random(); L.focusId = f; rerender();
  };
};
export function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}

// ---------------- SYSTEM ----------------
tabRenderers.system = (body, args, L) => {
  const coop = G.players.some((p) => p.slot === 1 && p.local);
  body.innerHTML = `<div class="col" style="margin:auto;min-width:50%">
    <button class="btn primary" data-nav data-a="resume" data-default="1">Resume</button>
    <button class="btn" data-nav data-a="save">Save Game</button>
    <button class="btn" data-nav data-a="coop">${coop ? 'Remove Player 2' : 'Couch Co-op: Add Player 2'}</button>
    <button class="btn" data-nav data-a="online">Online Multiplayer (co-op / duel)</button>
    <button class="btn" data-nav data-a="title">Save & Return to Title</button>
    <button class="btn danger" data-nav data-a="exit">Exit Lanternfall</button>
    <div class="dim" style="margin-top:6px;text-align:center">Save size: ${(JSON.stringify(G.save).length / 1024).toFixed(1)} KB • Autosaves every 45s and at waystones</div></div>`;
  body.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'resume') ui.closeAll();
    else if (a === 'save') { game.save(); ui.toast('Game saved.'); }
    else if (a === 'coop') { ui.closeAll(); if (coop) game.removeCouchPlayer(); else ui.open('coopJoin', {}); }
    else if (a === 'online') { ui.closeAll(); ui.open('online', {}); }
    else if (a === 'title') { game.save(); location.reload(); }
    else if (a === 'exit') { game.save(); location.href = '/'; }
  };
};

// ---------------- PETS / CARDS tabs are provided by their modules ----------------
tabRenderers.pets = (body, args, L, r) => { const m = tabRenderers._pets; if (m) m(body, args, L, r); };
tabRenderers.cards = (body, args, L, r) => { const m = tabRenderers._cards; if (m) m(body, args, L, r); };

// ---------------- DEATH ----------------
ui.register('death', () => {
  const inRift = !!G.rift;
  const L = ui.panel(`<div class="col" style="align-items:center;text-align:center;gap:8px"><div class="big red">The Lantern Gutters</div>
    <div class="dim">${inRift ? 'The rift spits you out. This run is over — but your experience and loot remain.' : 'You awaken at your last waystone. A quarter of your gold remains where you fell as an Ember Echo — reclaim it!'}</div>
    <button class="btn primary" data-nav data-default="1" data-r>${inRift ? 'Return to the World' : 'Rise Again'}</button></div>`, { narrow: true, onBack: () => {} });
  $('[data-r]', L.root).onclick = () => { L.close(); game.respawn(); };
});

// ---------------- TRAVEL ----------------
ui.register('travel', (args) => {
  const W = G.save.world;
  const names = { village: 'Hearthmere', forest: 'Whisperwood', fen: 'Sunken Fen', peaks: 'Cinder Peaks', gloam: 'Gloam Veil', frost: 'Frostfall Glade' };
  const list = Object.keys(POI.waystones).map((k) => `<button class="btn ${W.ws[k] ? '' : 'off'}" data-nav data-w="${k}" ${k === args.from ? 'disabled' : ''}>${names[k]}${W.ws[k] ? '' : ' (unknown)'}${k === args.from ? ' (here)' : ''}</button>`).join('');
  const L = ui.panel(`<div class="hdr">Waystone — you are restored and your progress is saved.</div><div class="col">${list}<div class="sep"></div><button class="btn primary" data-nav data-close data-default="1">Stay here</button></div>`, { narrow: true });
  L.root.onclick = (e) => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    const k = b.dataset.w;
    if (!W.ws[k]) { ui.toast('Find and attune that waystone first.'); return; }
    L.close();
    const [x, y] = POI.waystones[k];
    W.lastWs = k;
    game.teleport(x + 0.5, y + 1.8);
    sfx('portal');
  };
});

// ---------------- generic stash ----------------
ui.register('stash', (args) => {
  const p = args.p || G.players[0], h = p.hero;
  const L = ui.panel(`<div class="tabs"><span class="hdr grow">Stash (${G.save.stash.length}/40) & Bag (${h.bag.length}/30)</span><button class="btn x" data-nav data-close>×</button></div>
    <div class="pbody"><div class="col grow"><div class="hdr">Stash</div><div class="grid st scroll"></div></div><div class="col grow"><div class="hdr">Bag</div><div class="grid bg scroll"></div></div>
    <div class="box dark tip" style="width:35%"></div></div>`, {});
  const st = $('.st', L.root), bg = $('.bg', L.root), tip = $('.tip', L.root);
  const render = () => {
    st.innerHTML = ''; bg.innerHTML = '';
    const mk = (it, from, i) => { const s = el('button', 'slot r' + it.r); s.dataset.nav = ''; s.dataset.nid = from + i; s.appendChild(itemCanvas(it)); s.onfocusnav = s.onmouseenter = () => (tip.innerHTML = itemTip(it, h.gear[it.s] || null, h) + `<div class="dim" style="margin-top:4px">Select to move to ${from === 's' ? 'bag' : 'stash'}</div>`);
      s.onclick = () => { if (from === 's') { if (h.bag.length >= 30) return ui.toast('Bag full'); h.bag.push(G.save.stash.splice(i, 1)[0]); } else { if (G.save.stash.length >= 40) return ui.toast('Stash full'); G.save.stash.push(h.bag.splice(i, 1)[0]); } sfx('ui'); render(); }; return s; };
    G.save.stash.forEach((it, i) => st.appendChild(mk(it, 's', i)));
    h.bag.forEach((it, i) => bg.appendChild(mk(it, 'b', i)));
    ui.refocus(L);
  };
  render();
});

// ---------------- couch co-op join ----------------
ui.register('coopJoin', (args = {}) => {
  const L = ui.panel(`<div class="hdr">Couch Co-op</div><div class="col"><div>Player 2: press <span class="gold">START</span> on a second gamepad, or choose keyboard (if Player 1 uses a gamepad).</div>
    <div class="row wrap">${['vanguard', 'ranger', 'arcanist'].map((c) => `<button class="btn" data-nav data-c="${c}">${CALLINGS[c].name}</button>`).join('')}</div>
    <div class="dim join-st">Waiting for a device… (Player 2 uses: <span class="gold dev">none</span>)</div>
    <button class="btn" data-nav data-kb>Use Keyboard for Player 2</button><button class="btn" data-nav data-close>Cancel</button></div>`, { narrow: true });
  let dev = args.dev || null, calling = 'ranger';
  const upd = () => { $('.dev', L.root).textContent = dev || 'none'; L.root.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('primary', b.dataset.c === calling)); };
  L.root.onclick = (e) => {
    const c = e.target.closest('[data-c]'); if (c) { calling = c.dataset.c; upd(); if (dev) go(); return; }
    if (e.target.closest('[data-kb]')) { dev = 'kb'; upd(); go(); }
  };
  const go = () => {
    const prev = G.save.hero2;
    const hero = prev && prev.calling === calling ? prev : (G.save.coopHeroes && G.save.coopHeroes[calling]) || null;
    import('./save.js').then(({ newHero }) => {
      const h = hero || newHero('Companion', calling);
      // catch P2 up to P1's level so co-op is fun immediately
      const lv = G.players[0].hero.level;
      if (h.level < lv - 1) { h.level = Math.max(1, lv - 1); h.pts = Math.min(12, h.level - 1); }
      G.save.coopHeroes = G.save.coopHeroes || {}; G.save.coopHeroes[calling] = h;
      L.close(); game.addCouchPlayer(h, dev);
    });
  };
  L.poll = setInterval(() => {
    if (!document.body.contains(L.root)) { clearInterval(L.poll); return; }
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < 4; i++) { const g = gps[i]; if (!g || !g.connected) continue; if (g.buttons[9] && g.buttons[9].pressed) { dev = 'pad' + i; upd(); } }
  }, 100);
  upd();
});
