// NPC service menus: smith, merchant, tavern (cooking), farmer, builder, bounties.
import { G } from './state.js';
import { ui, $, el } from './ui.js';
import { itemCanvas, itemTip, tabRenderers } from './menus.js';
import { SLOTS, RARITY, AFFIX, makeItem, itemScore } from './items.js';
import { story } from './story.js';
import { game, xpToNext } from './game.js';
import { MOBS } from './mobs.js';
import { sfx } from './audio.js';
import { esc, fmt, R } from './util.js';

const S = () => G.save;
function cost(c) { return Object.entries(c).map(([k, v]) => `<span class="${has({ [k]: v }) ? '' : 'red'}">${v} ${k === 'gold' ? 'g' : k}</span>`).join(', '); }
function have(k) { return k === 'gold' ? S().gold : k === 'shards' ? S().shards : (S().mats[k] ?? S().farm.crops[k] ?? 0); }
export function has(c) { for (const k in c) if (have(k) < c[k]) return false; return true; }
export function pay(c) {
  if (!has(c)) { sfx('deny'); ui.toast('Not enough materials'); return false; }
  for (const k in c) { if (k === 'gold') S().gold -= c[k]; else if (k === 'shards') S().shards -= c[k]; else if (k in S().mats) S().mats[k] -= c[k]; else S().farm.crops[k] -= c[k]; }
  sfx('gold');
  return true;
}
function matsLine() {
  const m = S().mats;
  return `<span class="gold">${fmt(S().gold)}g</span> • <span class="purple">${S().shards} shards</span> • ${m.wood} wood • ${m.stone} stone • ${m.ore} ore • ${m.herb} herb • ${m.ember} ember • ${m.gloam} gloam`;
}
function shopPanel(title, who) {
  const L = ui.panel(`<div class="tabs"><span class="hdr grow">${title}</span><button class="btn x" data-nav data-close>×</button></div><div class="dim mats" style="margin-bottom:4px">${matsLine()}</div><div class="pbody"></div>`, {});
  L.body = $('.pbody', L.root);
  L.refreshMats = () => { $('.mats', L.root).innerHTML = matsLine(); };
  return L;
}

// ---------------- SMITH ----------------
ui.register('smith', (args) => {
  const p = args.p || G.players[0], h = p.hero;
  const L = shopPanel('Dagna’s Forge — Temper, Reforge & Flasks');
  let sel = null;
  const cap = [0, 3, 5, 7][S().build.forge] || 3;
  const render = () => {
    L.refreshMats();
    const all = [...SLOTS.map((s) => ({ it: h.gear[s], eq: s })).filter((x) => x.it), ...h.bag.map((it, i) => ({ it, bi: i }))];
    L.body.innerHTML = `<div class="col" style="width:38%"><div class="hdr">Your gear</div><div class="grid items scroll"></div><div class="sep"></div>
      <div class="hdr">Flask</div><div>Max charges: ${h.flask.max}</div><button class="btn" data-nav data-flask>+1 Flask charge (${cost(flaskCost(h))})</button></div>
      <div class="col grow"><div class="box dark tip" style="min-height:90px"></div><div class="col acts"></div></div>`;
    const grid = $('.items', L.body), tip = $('.tip', L.body), acts = $('.acts', L.body);
    all.forEach((x, k) => {
      const s = el('button', 'slot r' + x.it.r); s.dataset.nav = ''; s.dataset.nid = 'i' + k; s.appendChild(itemCanvas(x.it));
      if (x.eq) s.appendChild(el('span', 'lbl', 'E')); if (x.it.up) s.appendChild(el('span', 'up', '+' + x.it.up));
      s.onfocusnav = s.onmouseenter = () => (tip.innerHTML = itemTip(x.it));
      s.onclick = () => { sel = x.it; L.focusId = 'i' + k; showActs(); };
      grid.appendChild(s);
    });
    const showActs = () => {
      if (!sel) { acts.innerHTML = '<div class="dim">Select an item to temper or reforge.</div>'; return; }
      tip.innerHTML = itemTip(sel);
      const up = sel.up || 0;
      const tc = temperCost(sel);
      acts.innerHTML = `<button class="btn primary" data-nav data-temper ${up >= cap ? 'disabled' : ''}>Temper to +${up + 1} (${up >= cap ? 'max for forge level ' + S().build.forge : cost(tc)}) — +10% to all stats</button>
        <div class="dim">Reforge one property (${cost(reforgeCost(sel))}):</div>` + Object.keys(sel.a).map((k) => `<button class="btn" data-nav data-ref="${k}">Reroll: ${esc(AFFIX[k] ? AFFIX[k].t(sel.a[k]) : k)}</button>`).join('');
      acts.querySelector('[data-temper]').onclick = () => { if (up >= cap) return; if (pay(tc)) { sel.up = up + 1; p.computeStats(); sfx('build'); story.event('temper'); ui.toast(`${sel.n} tempered to +${sel.up}`); render(); showActsAgain(); } };
      acts.querySelectorAll('[data-ref]').forEach((b) => b.onclick = () => {
        if (!pay(reforgeCost(sel))) return;
        const old = b.dataset.ref;
        delete sel.a[old];
        const pool = Object.keys(AFFIX).filter((k) => (!AFFIX[k].slots || AFFIX[k].slots.includes(sel.s)) && !(k in sel.a));
        const nk = pool[Math.floor(R() * pool.length)];
        sel.a[nk] = AFFIX[nk].roll(sel.l) * (sel.r === 3 ? 1.15 : 1); sel.a[nk] = Math.round(sel.a[nk] * 10) / 10;
        p.computeStats(); sfx('shatter'); ui.toast('Reforged: ' + AFFIX[nk].t(sel.a[nk])); render(); showActsAgain();
      });
      ui.autoFocus(L, acts.querySelector('[data-nav]:not([disabled])'));
    };
    const showActsAgain = () => { if (sel) showActs(); };
    $('[data-flask]', L.body).onclick = () => { if (h.flask.max >= 6) { ui.toast('Your flask cannot hold more.'); return; } if (pay(flaskCost(h))) { h.flask.max++; h.flask.charges = h.flask.max; ui.toast('Flask capacity increased!'); render(); } };
    showActs();
    ui.refocus(L);
  };
  render();
});
const temperCost = (it) => { const u = (it.up || 0) + 1; return { shards: Math.round(5 * u * (1 + it.l / 10)), ore: u, gold: 15 * u }; };
const reforgeCost = (it) => ({ shards: Math.round(12 + it.l), gold: 40 + it.l * 4 });
const flaskCost = (h) => ({ ore: 3 + h.flask.max, herb: 3 + h.flask.max, gold: 60 * h.flask.max });

// ---------------- MERCHANT ----------------
ui.register('merchant', (args) => {
  const p = args.p || G.players[0], h = p.hero;
  const disc = S().world.side.caravan === 2 ? 0.8 : 1;
  const L = shopPanel('Pell’s Wares' + (disc < 1 ? ' <span class="green">(20% friend discount)</span>' : ''));
  const lvl = h.level;
  const goods = [
    { n: 'Beast Treat', d: 'Offer to a weakened wild beast to befriend it.', c: 15, fn: () => { S().petTreats++; } },
    { n: 'Sunwheat Seeds ×3', d: 'Grows into sunwheat — treats and bread.', c: 18, fn: () => { S().farm.seeds.sunwheat = (S().farm.seeds.sunwheat || 0) + 3; } },
    { n: 'Heartberry Seeds ×2', d: 'Grows heartberries — healing pies.', c: 25, fn: () => { S().farm.seeds.heartberry = (S().farm.seeds.heartberry || 0) + 2; } },
    { n: 'Emberroot Seeds ×2', d: 'A fiery root — for battle stews.', c: 30, fn: () => { S().farm.seeds.emberroot = (S().farm.seeds.emberroot || 0) + 2; } },
    { n: 'Frostmint Seeds ×2', d: 'A cool herb — for swift teas.', c: 30, fn: () => { S().farm.seeds.frostmint = (S().farm.seeds.frostmint || 0) + 2; } },
    { n: 'Ember Tonic', d: 'Refills all flask charges now.', c: 25, fn: () => { for (const q of G.players) q.hero.flask.charges = q.hero.flask.max; } },
    { n: 'Card Pack', d: 'Three random Lantern Lanes cards.', c: 60, fn: () => import('./cards.js').then((m) => m.givePack(1)), req: () => G.save.world.flags.cards },
    ...['weapon', 'helm', 'armor', 'charm'].map((sl) => ({ n: `Mystery ${sl[0].toUpperCase() + sl.slice(1)}`, d: 'A wrapped bundle. Could be anything — even legendary.', c: 40 + lvl * 12, fn: () => { const it = makeItem(lvl + 1, h.calling, { slot: sl, luck: 0.6 }); h.bag.push(it); ui.toast(`<span style="color:${RARITY[it.r].col}">${esc(it.n)}</span>`); if (it.r === 3) sfx('legendary'); } })),
  ].filter((g) => !g.req || g.req());
  L.body.innerHTML = `<div class="col grow scroll list"></div><div class="col" style="width:36%"><div class="box dark d" style="min-height:60px"></div><button class="btn" data-nav data-sell>Sell items…</button></div>`;
  const list = $('.list', L.body), d = $('.d', L.body);
  goods.forEach((g, i) => {
    const price = Math.round(g.c * disc);
    const b = el('button', 'btn row', `<span class="grow" style="text-align:left">${g.n}</span><span class="gold">${price}g</span>`); b.dataset.nav = '';
    b.onfocusnav = b.onmouseenter = () => (d.innerHTML = `<span class="gold">${g.n}</span><br>${g.d}`);
    b.onclick = () => { if (g.n.startsWith('Mystery') && h.bag.length >= 30) { ui.toast('Bag full'); return; } if (pay({ gold: price })) { g.fn(); L.refreshMats(); ui.toast('Bought ' + g.n); } };
    list.appendChild(b);
  });
  $('[data-sell]', L.body).onclick = () => { L.close(); ui.open('sell', { p }); };
});
ui.register('sell', (args) => {
  const L = ui.panel(`<div class="tabs"><span class="hdr grow">Sell to Pell</span><button class="btn x" data-nav data-close>×</button></div><div class="pbody"></div>`, {});
  const body = $('.pbody', L.root);
  const r = () => { body.innerHTML = ''; tabRenderers.hero(body, Object.assign({}, args, { ctx: 'sell' }), L, r); ui.refocus(L); };
  r();
});

// ---------------- TAVERN (cards + cooking) ----------------
ui.register('tavern', (args) => {
  const L = ui.panel(`<div class="hdr">The Gutter & Flame</div><div class="col">
    <button class="btn primary" data-nav data-a="play" data-default="1">Play Lantern Lanes</button>
    <button class="btn" data-nav data-a="deck">Build your deck</button>
    <button class="btn" data-nav data-a="pack">Buy a card pack (60g)</button>
    <button class="btn" data-nav data-a="cook">Cook a meal</button>
    <button class="btn" data-nav data-close>Leave</button></div>`, { narrow: true });
  L.root.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'play') { L.close(); ui.open('cardOpponents', args); }
    if (a === 'deck') { L.close(); ui.open('menu', { p: args.p, tab: 'cards' }); }
    if (a === 'pack') { if (pay({ gold: 60 })) import('./cards.js').then((m) => m.givePack(1)); }
    if (a === 'cook') { L.close(); ui.open('cook', args); }
  };
});
export const RECIPES = [
  { id: 'bread', n: 'Sunwheat Bread', need: { sunwheat: 2 }, d: '+20% maximum life for 10 minutes.', buff: { hp: 0.2 } },
  { id: 'stew', n: 'Emberroot Stew', need: { emberroot: 2, sunwheat: 1 }, d: '+15% damage for 10 minutes.', buff: { dmg: 0.15 } },
  { id: 'tea', n: 'Frostmint Tea', need: { frostmint: 2 }, d: '+12% movement and 15% cooldown reduction for 10 minutes.', buff: { move: 0.12, cdr: 0.15 } },
  { id: 'pie', n: 'Heartberry Pie', need: { heartberry: 2, sunwheat: 1 }, d: 'Regenerate 1.5% life per second for 10 minutes.', buff: { regen: 0.015 } },
  { id: 'feast', n: 'Warden’s Feast', need: { sunwheat: 1, heartberry: 1, emberroot: 1, frostmint: 1 }, d: '+10% damage, +10% life and +25% experience for 15 minutes.', buff: { dmg: 0.1, hp: 0.1, xp: 0.25 }, dur: 900 },
];
ui.register('cook', (args) => {
  const crops = S().farm.crops;
  const L = ui.panel(`<div class="hdr">Ilsa’s Hearth — one meal at a time</div><div class="dim">Your crops: ${['sunwheat', 'heartberry', 'emberroot', 'frostmint'].map((k) => `${crops[k] || 0} ${k}`).join(', ')}</div><div class="col list" style="margin-top:4px"></div><button class="btn" data-nav data-close>Close</button>`, { narrow: true });
  const list = $('.list', L.root);
  for (const r of RECIPES) {
    const ok = has(r.need);
    const b = el('button', 'btn' + (ok ? '' : ' off'), `<div class="gold" style="text-align:left">${r.n}</div><div style="text-align:left;white-space:normal">${r.d}</div><div class="dim" style="text-align:left">Needs: ${cost(r.need)}</div>`);
    b.dataset.nav = ''; b.style.textAlign = 'left';
    b.onclick = () => { if (!pay(r.need)) return; S().buffMeal = Object.assign({ n: r.n, until: S().stats.time + (r.dur || 600) }, r.buff); for (const p of G.players) p.computeStats(); sfx('flask'); ui.toast(`You eat the ${r.n}. Delicious!`); L.close(); };
    list.appendChild(b);
  }
});

// ---------------- FARMER ----------------
ui.register('farmer', (args) => {
  const L = shopPanel('Wren’s Seeds');
  const seeds = [['sunwheat', 8], ['heartberry', 15], ['emberroot', 20], ['frostmint', 20]];
  L.body.innerHTML = `<div class="col grow">${seeds.map(([k, c]) => `<button class="btn row" data-nav data-s="${k}" data-c="${c}"><span class="grow" style="text-align:left">${k} seed (you have ${S().farm.seeds[k] || 0})</span><span class="gold">${c}g</span></button>`).join('')}
    <div class="sep"></div><div class="dim">Plant seeds in the tilled soil east of the square. Watered crops grow twice as fast. Crops keep growing while you adventure.</div></div>`;
  L.body.onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b) return; if (pay({ gold: +b.dataset.c })) { S().farm.seeds[b.dataset.s] = (S().farm.seeds[b.dataset.s] || 0) + 1; L.refreshMats(); b.querySelector('span').textContent = `${b.dataset.s} seed (you have ${S().farm.seeds[b.dataset.s]})`; } };
});

// ---------------- BUILDER ----------------
export const BUILDINGS = {
  forge: { n: 'Forge', lv: [null, null, { wood: 15, stone: 20, ore: 10, gold: 200 }, { wood: 25, stone: 35, ore: 25, ember: 10, gold: 500 }], d: (l) => `Temper cap +${[0, 3, 5, 7][l]}` },
  farm: { n: 'Fields', lv: [null, null, { wood: 15, stone: 5, gold: 100 }, { wood: 30, stone: 15, herb: 10, gold: 300 }], d: (l) => `${[0, 4, 8, 12][l]} plots, ${[0, 0, 25, 50][l]}% faster growth` },
  pen: { n: 'Beast Pen', lv: [null, null, { wood: 20, stone: 10, gold: 120 }, { wood: 35, stone: 20, herb: 10, gold: 350 }], d: (l) => `${[0, 4, 7, 10][l]} companion slots, +${[0, 0, 25, 50][l]}% training` },
  watch: { n: 'Watchtower', lv: [null, { wood: 10, stone: 10, gold: 60 }, { wood: 25, stone: 25, ore: 10, gold: 250 }, { wood: 40, stone: 40, ore: 20, ember: 10, gold: 600 }], d: (l) => `Siege towers +${l * 25}% damage; +${l > 1 ? 1 : 0} gathering yield` },
  shrine: { n: 'Lantern Shrine', lv: [null, null, { stone: 25, ember: 5, gloam: 5, gold: 300 }], d: (l) => (l > 1 ? '+1 flask charge for everyone' : 'Upgrade for +1 flask charge') },
  tavern: { n: 'Tavern', lv: [null, null, { wood: 20, stone: 10, gold: 150 }], d: (l) => (l > 1 ? 'Rarer cards in packs; card rewards doubled' : 'Upgrade for rarer cards') },
};
ui.register('builder', (args) => {
  const L = shopPanel('Hobb’s Yard — Village & Defenses');
  const render = () => {
    L.refreshMats();
    let html = `<div class="col grow scroll">`;
    for (const k in BUILDINGS) {
      const B = BUILDINGS[k], l = S().build[k] || 0, next = B.lv[l + 1];
      html += `<div class="row"><div class="grow"><span class="gold">${B.n}</span> <span class="dim">Lv ${l}</span><br><span class="dim">${B.d(Math.max(1, l))}</span></div>${next ? `<button class="btn" data-nav data-b="${k}">Upgrade (${cost(next)})</button>` : '<span class="dim">Max</span>'}</div>`;
    }
    html += `</div><div class="col" style="width:34%"><button class="btn primary" data-nav data-build data-default="1">Build Defenses</button><div class="dim">Place walls, spike traps, arrow towers, braziers and frost totems around the Great Lantern. The Gloam must path through them.</div></div>`;
    L.body.innerHTML = html;
    L.body.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => {
      const k = b.dataset.b, l = S().build[k] || 0, c = BUILDINGS[k].lv[l + 1];
      if (!c || !pay(c)) return;
      S().build[k] = l + 1; sfx('build'); ui.toast(`${BUILDINGS[k].n} upgraded to level ${l + 1}!`);
      if (k === 'shrine') for (const p of G.players) { p.hero.flask.max = Math.min(7, p.hero.flask.max + 1); }
      if (k === 'farm') import('./farm.js').then((m) => m.farm.init());
      render(); ui.refocus(L);
    });
    $('[data-build]', L.body).onclick = () => { L.close(); import('./siege.js').then((m) => m.siege.enterBuild()); };
  };
  render();
});

// ---------------- BOUNTIES ----------------
const BOUNTY_MOBS = ['thornling', 'wolf', 'puffer', 'brute', 'slime', 'drowned', 'lurker', 'wisp', 'imp', 'golem', 'harpy', 'cultist', 'shade', 'sentinel', 'bandit'];
function newBounty() {
  const h = G.players[0].hero;
  const lv = h.level;
  const pool = BOUNTY_MOBS.filter((m) => {
    const tier = { thornling: 1, wolf: 1, puffer: 2, brute: 3, bandit: 1, slime: 4, drowned: 5, lurker: 6, wisp: 5, imp: 7, golem: 8, harpy: 7, cultist: 8, shade: 10, sentinel: 12 }[m];
    return tier <= lv + 2;
  });
  if (R() < 0.3) return { kind: 'elite', n: 0, need: 2, mob: null, lvl: lv };
  const mob = pool[Math.floor(R() * pool.length)];
  return { kind: 'kill', mob, n: 0, need: 8 + Math.floor(R() * 6), lvl: lv };
}
ui.register('bounties', (args) => {
  const W = S().world;
  if (!W.bounty) W.bounty = newBounty();
  const b = W.bounty;
  const desc = b.kind === 'elite' ? `Slay ${b.need} elite or champion monsters anywhere.` : `Slay ${b.need} ${MOBS[b.mob].name}s.`;
  const L = ui.panel(`<div class="hdr">Bounty Board</div><div class="box dark">${desc}<br><span class="${b.done ? 'green' : 'dim'}">Progress: ${Math.min(b.n, b.need)}/${b.need}</span><br><span class="dim">Reward: gold, experience and a rare item</span></div>
    <div class="row" style="margin-top:6px">${b.done ? '<button class="btn primary" data-nav data-claim data-default="1">Claim Reward</button>' : '<button class="btn" data-nav data-new>Swap bounty (25g)</button>'}<button class="btn" data-nav data-close>Close</button></div>`, { narrow: true });
  L.root.onclick = (e) => {
    if (e.target.closest('[data-claim]')) {
      const p = args.p || G.players[0];
      game.giveXp(p.hero, Math.round(xpToNext(p.hero.level) * 0.35), p);
      S().gold += 50 + b.lvl * 15;
      p.hero.bag.length < 30 && p.hero.bag.push(makeItem(b.lvl + 1, p.hero.calling, { rarity: R() < 0.15 ? 3 : 2 }));
      sfx('quest'); ui.toast('Bounty claimed! Check your bag.');
      W.bounty = newBounty(); L.close();
    }
    if (e.target.closest('[data-new]')) { if (pay({ gold: 25 })) { W.bounty = newBounty(); L.close(); ui.open('bounties', args); } }
  };
});
