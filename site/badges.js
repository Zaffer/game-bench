// The visitor's badges, in one line at the top left of the rank page: three numbers of their own,
// for fun and to bring them back to play more.
//   played  the games they played, of all the games on the site
//   voted   the games they voted on, of the games they played
//   time    their play time, in all
// Each badge is a small medal in the metal of its tier (TIERS), with its number beside it and a bar
// under the number: how far it is to the next tier. The bar starts again at each tier.
//
// What a tier takes grows with the site, so the tiers keep their worth as games are added: a share
// of the games for games played and voted on, with every game for the top tier, and minutes for
// each game for play time. A new game can so take a tier back until it is played.
//
// The numbers come from what the page knows already: the play time of each game in local storage
// (tracker.js), and the visitor's votes. Nothing is sent, and nobody else sees them.
//
// A badge is a button: the pointer over it, the keyboard on it or a press opens its details, with
// what each tier needs.
//
// The browser keeps the numbers the visitor last saw (gb:badges). When they come back with more,
// each badge that changed plays an effect from where it was: a small one for a gain, and a large
// one for a new tier, larger with each tier (the effects, below). The effects wait until the badges
// are on the screen: the page is the one that shows, and it is not scrolled past them (the browser's
// back button brings the page back where it was left). There are none for a visitor who asked for
// less motion.
//
// The plain page has the same three badges in a row, under the two buttons at the top, as HTML with
// no styles at all: a button with the glyph, the number, the name of the tier and the bar, which is
// a meter. A press opens the same details, in a popover of the browser's own.

function h(tag, props, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

const TIERS = ['Bronze', 'Silver', 'Gold', 'Diamond'];
// What the first three tiers take, as shares of the games. The fourth is every game.
const PLAYED = [0.25, 0.5, 0.75]; // games played, of the games on the site
const VOTED = [0.15, 0.4, 0.7]; // games voted on, of the games that have another to be set against
const MINUTES = [1, 5, 15, 60]; // play time for the four tiers: minutes for each game on the site
const CELLS = 6; // the most parts a bar has
const shares = (list, all) => [...list.map((x) => Math.min(all, Math.max(1, Math.round(x * all)))), all];

const count = (n, word = 'game') => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
// Play time: short under a badge, and in full in its details.
const short = (minutes) => (minutes < 60 ? `${minutes} min` : `${(Math.floor(minutes / 6) / 10).toLocaleString('en')} h`);
const long = (minutes) => (minutes < 60 ? `${minutes} min` : `${count(Math.floor(minutes / 60), 'hour')}${minutes % 60 ? ` ${minutes % 60} min` : ''}`);
// A part of a whole, in words: "7 games of the 13 on the site."
const part = (n, of, where) => (n ? `${count(n)} of the ${of} ${where}.` : of ? `None of the ${count(of)} ${where} yet.` : 'No games yet.');

// ---------------------------------------------------------------- the numbers

// The three badges, from what the page knows.
//   n      the number the tiers are counted from, and needs what each tier takes
//   show   the number as it is written beside the medal
//   now    where the visitor is, in words; unit: what a tier needs; rest: what is left to the next tier
//   cells  the parts of the bar, for a tier that is that many steps long
//   known  the number is the true one. The votes come from the data service a moment after the page.
function numbers({ games, votes, played, need, voting, known }) {
  const total = games.length;
  const mine = games.filter((g) => played(g.slug) >= need).length;
  const kinds = {};
  for (const g of games) kinds[g.genre] = (kinds[g.genre] || 0) + 1;
  const open = games.filter((g) => kinds[g.genre] > 1).length; // a game alone in its genre has no pair
  const chosen = new Set(Object.keys(votes).flatMap((key) => key.split('|')).filter((slug) => games.some((g) => g.slug === slug))).size;
  const of = Math.max(mine, chosen);
  const minutes = Math.floor(games.reduce((sum, g) => sum + played(g.slug), 0) / 60);
  const grows = 'The tiers grow as games are added to the site.';
  const list = [
    {
      id: 'played',
      name: 'Games played',
      n: mine,
      needs: shares(PLAYED, total),
      show: (n) => `${n}/${total}`,
      now: part(mine, total, 'on the site'),
      unit: (x, i) => (i === 3 ? `every game (${x})` : count(x)),
      rest: (n) => `${n} more`,
      gain: (n) => `+${n}`,
      cells: (steps) => Math.min(steps, CELLS), // a part for each game, while they fit
      note: `A game counts when you played it for ${need} seconds. ${grows}`,
      top: 'You played every game. A new game on the site opens this tier again.',
      known: true,
    },
    {
      id: 'voted',
      name: 'Games voted on',
      n: chosen,
      needs: shares(VOTED, open),
      show: (n) => (of ? `${n}/${of}` : '0'), // nothing played yet: no "0/0"
      now: part(chosen, of, 'you played'),
      unit: (x, i) => (i === 3 ? `every game (${x})` : count(x)),
      rest: (n) => `${n} more`,
      gain: (n) => `+${n}`,
      cells: (steps) => Math.min(steps, CELLS),
      note: `A game counts when it is in one of your votes. ${grows}`,
      top: 'You voted on every game. A new game on the site opens this tier again.',
      known,
      off: !voting,
    },
    {
      id: 'time',
      name: 'Time played',
      n: minutes,
      needs: MINUTES.map((m) => m * total),
      show: short,
      now: `${long(minutes)} in all.`,
      unit: long,
      rest: long,
      gain: (n) => `+${short(n)}`,
      cells: () => 5,
      note: `The tiers are ${MINUTES.slice(0, -1).join(', ')} and ${MINUTES[MINUTES.length - 1]} minutes for each game on the site.`,
      top: 'The top tier. A new game on the site opens it again.',
      known: true,
    },
  ];
  for (const b of list) b.tier = b.needs.filter((x) => x > 0 && b.n >= x).length;
  return list;
}

// What comes next for a badge, in words.
function next(b) {
  if (b.tier === TIERS.length) return b.top;
  const to = b.needs[b.tier];
  return `${TIERS[b.tier]} for ${b.unit(to, b.tier)}: ${b.rest(to - b.n)} to go.`;
}
const tierOf = (tier) => (tier ? `${TIERS[tier - 1]}, tier ${tier} of ${TIERS.length}` : 'No tier yet');

// The bar of a badge that shows the number n in a tier: how far it is from that tier to the next
// (share, 0 to 1), and the parts the bar is cut into. At the top tier the bar is full, in one part.
function bar(b, n, tier) {
  if (tier >= TIERS.length) return { share: 1, cells: 1 };
  const from = tier ? b.needs[tier - 1] : 0;
  const steps = Math.max(1, b.needs[tier] - from);
  return { share: Math.max(0, Math.min(1, (n - from) / steps)), cells: b.cells(steps) };
}

// ---------------------------------------------------------------- the pictures

// Drawn for a medal that is some 12 pixels across: a joystick, a tick and a clock. Each is the
// inside of an svg of 12 by 12.
const GLYPHS = {
  played: '<circle cx="6" cy="3.1" r="2.3"/><rect x="5.2" y="4.6" width="1.6" height="4.2"/><rect x="1.8" y="8.4" width="8.4" height="2.6" rx="1.3"/>',
  voted: '<path d="M2.4 6.4 5 9 9.7 3.3" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
  time: '<circle cx="6" cy="6" r="4.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 3.7V6.1L7.7 7.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
};

// ---------------------------------------------------------------- the page

const still = matchMedia('(prefers-reduced-motion: reduce)');
const read = () => { try { return JSON.parse(localStorage.getItem('gb:badges')) || {}; } catch (e) { return {}; } };
const keep = (seen) => { try { localStorage.setItem('gb:badges', JSON.stringify(seen)); } catch (e) { /* the effects come again next time */ } };

const els = new Map(); // a badge's id → its elements, made once and then changed in place
const latest = {}; // a badge's id → its numbers at the last draw
const running = new Set(); // the badges whose effect is running
let home; // where the badges are on the page
let list; // the row of badges
let said; // what a screen reader is told when a tier is reached
let last; // what the badges were last drawn from
let inside = null; // most of the row is in the window, from the browser (null: it didn't say yet)
let held = false; // an effect waits for the badges to be on the screen

// The badges are on the screen: the page is the one that shows, and most of the row is in the window.
const PART = 0.75;
function onScreen() {
  if (document.visibilityState !== 'visible') return false;
  if (inside !== null) return inside;
  const box = list.getBoundingClientRect();
  return box.height > 0 && Math.min(box.bottom, innerHeight) - Math.max(box.top, 0) >= PART * box.height;
}

function close() {
  for (const el of els.values()) {
    el.item.classList.remove('open');
    el.button.ariaExpanded = 'false';
  }
}

function make(b) {
  const tally = h('span', { className: 'tally' });
  const fill = h('i');
  const xp = h('span', { className: 'xp' }, fill);
  const medal = h('span', { className: 'medal' });
  medal.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true">${GLYPHS[b.id]}</svg>`;
  const shine = h('span', { className: 'shine' }, medal);
  const tip = h('div', { className: 'tiers', id: `badge-${b.id}` });
  const button = h('button', {
    type: 'button',
    ariaExpanded: 'false',
    onclick: () => {
      const on = !item.classList.contains('open');
      close();
      item.classList.toggle('open', on);
      button.ariaExpanded = String(on);
    },
  }, shine, h('span', { className: 'read' }, tally, xp));
  button.setAttribute('aria-controls', tip.id);
  const item = h('li', { className: 'badge' }, button, tip);
  const el = { item, button, shine, medal, tally, xp, fill, tip };
  els.set(b.id, el);
  list.append(item);
  return el;
}

// A badge as it shows: its number, its tier and its bar. The details are always of the true numbers.
function set(b, n, tier) {
  const el = els.get(b.id);
  const { share, cells } = bar(b, n, tier);
  el.tally.textContent = b.show(n);
  el.item.dataset.tier = tier;
  el.xp.style.setProperty('--cells', cells);
  el.fill.style.width = `${100 * share}%`;
  el.button.ariaLabel = `${b.name}: ${b.now} ${tierOf(tier)}.`;
}
// A badge's details: where the visitor is, the four tiers with what each needs, and what comes next.
// On the plain page the parts of a tier have a space between them, since no styles set them apart.
function describe(b) {
  const row = (name, i) => {
    const got = b.tier > i;
    const tick = got ? h('em', { title: 'Reached' }, '✓') : null;
    if (last.plain) return h('li', {}, h('b', {}, name), ' ', h('span', {}, b.unit(b.needs[i], i)), tick ? [' ', tick] : null);
    const li = h('li', { className: got ? 'got' : '' },
      h('i', { ariaHidden: 'true' }), h('b', {}, name), h('span', {}, b.unit(b.needs[i], i)), tick);
    li.dataset.tier = i + 1;
    return li;
  };
  els.get(b.id).tip.replaceChildren(
    h('strong', {}, b.name),
    h('p', {}, b.now),
    h('ol', {}, TIERS.map(row)),
    h('p', {}, `${next(b)} ${b.note}`),
  );
}

// ---------------------------------------------------------------- the plain page

// A badge on the plain page: a button with the glyph, the number, the name of the tier it has (the
// styled page says the tier with the metal of the medal) and the bar, which is a meter. The button
// opens the badge's details in a popover: the browser draws it, in the middle of the window, and
// closes it by itself (a press outside it, or Escape). A browser with no popovers has the details
// after the badge. The badge is made once and then changed in place, and only when its numbers
// change, so that the page can draw itself again while the details are open.
function line(b) {
  const tip = h('div', { id: `badge-${b.id}` });
  tip.setAttribute('popover', '');
  const glyph = h('span', {});
  glyph.innerHTML = `<svg viewBox="0 0 12 12" width="14" height="14" fill="currentColor" aria-hidden="true">${GLYPHS[b.id]}</svg>`;
  const tally = new Text();
  const meter = h('meter', {});
  const button = h('button', { type: 'button' }, glyph, tally, meter);
  button.setAttribute('popovertarget', tip.id);
  const el = { item: h('span', { role: 'listitem' }, button, tip, ' '), button, tip, tally, meter, shown: '' };
  els.set(b.id, el);
  list.append(el.item);
  return el;
}
// The badge as it is now. Until its number is known it is as the visitor last saw it, like the styled one.
function write(b, seen) {
  const el = els.get(b.id) || line(b);
  const [n, tier] = b.known ? [b.n, b.tier] : [seen[b.id]?.[0] || 0, seen[b.id]?.[1] || 0];
  const shown = JSON.stringify([n, tier, b.tier, b.now, b.needs]);
  if (shown === el.shown) return;
  el.shown = shown;
  el.tally.data = ` ${b.show(n)} ${tier ? `${TIERS[tier - 1]} ` : ''}`;
  el.meter.value = bar(b, n, tier).share;
  el.button.ariaLabel = `${b.name}: ${b.now} ${tierOf(tier)}.`;
  describe(b);
}

// ---------------------------------------------------------------- the effects

// The pieces an effect is made of. el is a badge's elements.
const colours = (el) => { const s = getComputedStyle(el.item); return [s.getPropertyValue('--spark').trim(), s.getPropertyValue('--glint').trim(), s.getPropertyValue('--accent').trim()]; };
const middle = (el, of) => { const box = el.medal.getBoundingClientRect(); const from = of ? of.getBoundingClientRect() : { left: 0, top: 0 }; return [box.left + box.width / 2 - from.left, box.top + box.height / 2 - from.top]; };
// A layer over the page, at the middle of the medal: what flies from there is not cut off.
function over(el, ms) {
  const [x, y] = middle(el);
  const layer = h('div', { className: 'fly', ariaHidden: 'true', style: `left:${x}px;top:${y}px` });
  document.body.append(layer);
  setTimeout(() => layer.remove(), ms);
  return layer;
}
// Small pieces that fly from the medal, in the colours of its tier.
function pieces(el, n, far) {
  const layer = over(el, 1500);
  const all = colours(el);
  for (let i = 0; i < n; i += 1) {
    const turn = ((i + Math.random()) / n) * 2 * Math.PI;
    const d = far * (0.55 + Math.random() * 0.6);
    const bit = h('i', { className: i % 3 ? '' : 'round' });
    bit.style.background = all[i % all.length];
    layer.append(bit);
    bit.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(turn) * d}px, ${Math.sin(turn) * d}px) rotate(${Math.random() * 720 - 360}deg) scale(0.4)`, opacity: 0 }],
      { duration: 650 + far * 4, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)', fill: 'both' });
  }
}
// Stars that come and go around the medal.
function stars(el, n, far) {
  const layer = over(el, 800 + 120 * n);
  const all = colours(el);
  for (let i = 0; i < n; i += 1) {
    const turn = ((i + 0.5) / n) * 2 * Math.PI;
    const star = h('b', { style: `left:${Math.cos(turn) * far * (0.7 + Math.random() * 0.5)}px;top:${Math.sin(turn) * far * (0.6 + Math.random() * 0.4)}px;color:${all[i % 2]}` }, '✦');
    layer.append(star);
    star.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(0.2) rotate(0)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1.3) rotate(90deg)', offset: 0.4 }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.2) rotate(180deg)' }],
      { duration: 700, delay: 120 * i, fill: 'both' });
  }
}
// Something round behind the row of badges, with the medal at its middle: a ring, or rays.
function behind(el, className, rem) {
  const [x, y] = middle(el, home);
  const round = h('span', { className, ariaHidden: 'true', style: `left:${x}px;top:${y}px;width:${rem}rem;height:${rem}rem;margin:${-rem / 2}rem 0 0 ${-rem / 2}rem` });
  home.append(round);
  return round;
}
// A ring that grows from the medal and fades.
function ring(el, rem, delay = 0, ms = 600) {
  const r = behind(el, 'ringer', rem);
  r.style.borderColor = colours(el)[0];
  r.animate([{ transform: 'scale(0.3)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }], { duration: ms, delay, easing: 'ease-out', fill: 'both' }).onfinish = () => r.remove();
}
// Rays that turn behind the medal: in the colours of its tier, or in those of diamond.
const DIAMOND = ['#4fc3ff', '#8f7dff', '#e58cff'];
function rays(el, rem, ms, diamond) {
  const r = behind(el, 'rays', rem);
  const [spark, glint] = colours(el);
  const [a, b, c] = diamond ? DIAMOND : [spark, glint, spark];
  r.style.background = `repeating-conic-gradient(${a} 0deg 10deg, transparent 10deg 30deg, ${b} 30deg 40deg, transparent 40deg 60deg, ${c} 60deg 70deg, transparent 70deg 90deg)`;
  r.animate([{ transform: 'scale(0.2) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(60deg)', opacity: 0.9, offset: 0.25 }, { transform: 'scale(1) rotate(160deg)', opacity: 0.8, offset: 0.75 }, { transform: 'scale(1.1) rotate(200deg)', opacity: 0 }],
    { duration: ms, easing: 'linear', fill: 'both' }).onfinish = () => r.remove();
}
// A light that goes across the medal.
function sheen(el, delay = 0) {
  const light = h('span', { className: 'sheen', ariaHidden: 'true' });
  el.medal.append(light);
  light.animate([{ backgroundPosition: '150% 0' }, { backgroundPosition: '-50% 0' }], { duration: 650, delay, easing: 'ease-in-out', fill: 'both' }).onfinish = () => light.remove();
}
// The name of the tier, which slides out beside the row of badges. One at a time.
function banner(el, tier) {
  home.querySelector('.banner')?.remove();
  const name = h('span', { className: 'banner', ariaHidden: 'true' }, TIERS[tier - 1]);
  const metal = getComputedStyle(el.item).getPropertyValue('--name').trim();
  if (metal.startsWith('linear')) name.style.backgroundImage = metal; else name.style.backgroundColor = metal;
  const size = 1 + 0.08 * (tier - 1);
  const at = (x, k) => `translate(${x}rem, -50%) scale(${size * k})`;
  home.append(name);
  name.animate([{ transform: at(-1.2, 0.7), opacity: 0 }, { transform: at(0, 1.15), opacity: 1, offset: 0.12 }, { transform: at(0, 1), opacity: 1, offset: 0.2 }, { transform: at(0, 1), opacity: 1, offset: 0.85 }, { transform: at(0.6, 1), opacity: 0 }],
    { duration: 1300 + 350 * tier, easing: 'ease-out', fill: 'both' }).onfinish = () => name.remove();
}
// The row of badges shakes.
const shake = (px) => list.animate([0, -1, 1, -0.7, 0.7, -0.3, 0].map((k) => ({ transform: `translate(${k * px}px, ${-k * px * 0.5}px)` })), { duration: 260 });

// A gain: the medal jumps and rocks, the number jumps in the accent colour, and the gain rises over it.
function gain(el, text) {
  el.shine.animate([{ transform: 'none' }, { transform: 'translateY(-3px) scale(1.25)', offset: 0.4 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
  el.medal.animate([0, 55, -35, 18, 0].map((deg) => ({ transform: `perspective(8rem) rotateY(${deg}deg)` })), { duration: 600, easing: 'ease-out' });
  el.tally.animate([{ transform: 'scale(1)', color: 'var(--accent)' }, { transform: 'scale(1.3)', color: 'var(--accent)', offset: 0.3 }, { transform: 'scale(1)', color: 'var(--accent)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 700, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
  if (!text) return;
  const plus = h('span', { className: 'plus', ariaHidden: 'true' }, text);
  el.button.append(plus);
  plus.animate([{ transform: 'translateY(0.5rem)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { transform: 'translateY(-0.5rem)', opacity: 0 }], { duration: 1100, fill: 'both' }).onfinish = () => plus.remove();
}

// A new tier, larger with each tier (1 to 4). The medal spins like a coin as it grows, once more for
// each tier, and changes metal when it is first edge on (swap). Then it stamps down: a ring, pieces
// that fly, a shake of the row, and the name of the tier beside it. From silver a light goes over
// the medal, from gold there are rays behind it and a second ring, and diamond has rays in its own
// colours, a third ring and stars.
// → the milliseconds until the medal is still again.
function reach(el, tier, swap) {
  const spin = 420 + 260 * tier;
  const stamp = spin + 110; // when it lands
  const whole = spin + 260;
  const high = 1.4 + 0.2 * tier;
  el.medal.animate([{ transform: 'perspective(8rem) rotateY(0)' }, { transform: `perspective(8rem) rotateY(${360 * tier}deg)` }], { duration: spin, easing: 'linear' });
  el.shine.animate([
    { transform: 'scale(1)', easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    { transform: `scale(${high})`, offset: spin / whole, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
    { transform: 'scale(1)', offset: stamp / whole },
    { transform: 'scale(0.8)', offset: (stamp + 70) / whole },
    { transform: 'scale(1)' },
  ], { duration: whole });
  setTimeout(swap, spin / (4 * tier));
  setTimeout(() => {
    ring(el, 1.4 + 0.8 * tier, 0, 450 + 60 * tier);
    shake(0.6 + 0.6 * tier);
    pieces(el, 4 + 8 * tier, 14 + 12 * tier);
    banner(el, tier);
    if (tier >= 2) sheen(el, 150);
    if (tier >= 3) { ring(el, 2.4 + 0.8 * tier, 140, 750); rays(el, tier === 4 ? 5 : 3.4, tier === 4 ? 1700 : 1100, tier === 4); }
    if (tier === 4) { ring(el, 6.5, 280, 850); stars(el, 7, 36); sheen(el, 850); }
  }, stamp);
  return whole;
}

const FILL = 500; // the bar fills and the number counts up, before the effect of a new tier
// How long the effect of a badge takes, so that the next badge's can come after it.
const span = (b, wasTier) => (b.tier > wasTier ? FILL + 680 + 260 * b.tier : 260);

// The effect of one badge: from the number and the tier the visitor last saw, to those of now.
function play(id, from, fromTier) {
  const el = els.get(id);
  const up = latest[id].tier > fromTier;
  el.item.classList.add('fx');
  const end = (ms) => setTimeout(() => {
    const b = latest[id];
    running.delete(id);
    el.item.classList.remove('fx');
    set(b, b.n, b.tier);
    if (up) said.textContent = `${b.name}: ${TIERS[b.tier - 1]} reached.`;
  }, ms);
  const began = performance.now();
  const step = (at) => {
    const b = latest[id];
    const k = Math.min(1, (at - began) / FILL);
    el.tally.textContent = b.show(Math.round(from + (b.n - from) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  if (!up) {
    const b = latest[id];
    el.fill.style.width = `${100 * bar(b, b.n, b.tier).share}%`;
    gain(el, b.n > from ? b.gain(b.n - from) : '');
    end(750);
    return;
  }
  // A new tier: the bar fills and lights up, then the medal's effect. The bar starts again as the medal changes.
  el.fill.style.width = '100%';
  setTimeout(() => {
    el.fill.animate([{ filter: 'brightness(2.4)' }, { filter: 'none' }], { duration: 400 });
    end(reach(el, latest[id].tier, () => {
      const b = latest[id];
      const now = bar(b, b.n, b.tier);
      el.item.dataset.tier = b.tier;
      el.fill.style.transition = 'none';
      el.fill.style.width = '0%';
      el.xp.style.setProperty('--cells', now.cells);
      el.fill.getBoundingClientRect(); // so that the bar starts from nothing
      el.fill.style.transition = '';
      el.fill.style.width = `${100 * now.share}%`;
    }) + 50);
  }, FILL + 20);
}

// Draws the badges into host. The page calls this each time it draws itself.
//   games   all the games of the site, of every genre
//   votes   the visitor's votes: "a|b" → the game they chose
//   played  (slug) → the seconds the visitor played a game
//   need    the seconds of play from which a game counts as played
//   voting  the site takes votes; known: the visitor's votes have come from the data service
export function badges(host, data) {
  last = data;
  const all = numbers(data).filter((b) => !b.off);
  host.hidden = !data.games.length;
  if (data.plain) {
    // No styles: the badges in a row, under the two buttons at the top of the page.
    if (!list) {
      list = h('div', { role: 'list', ariaLabel: 'Your badges' });
      host.replaceChildren(list);
      document.querySelector('.prefs').after(host);
    }
    const seen = read();
    for (const b of all) write(b, seen);
    for (const [id, el] of els) el.item.hidden = !all.some((b) => b.id === id); // a badge the site has no use for now
    return;
  }
  if (!list) {
    home = host;
    list = h('ul', { ariaLabel: 'Your badges' });
    said = h('p', { className: 'said', role: 'status' });
    host.replaceChildren(list, said);
    document.addEventListener('click', (e) => { if (!list.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    // The row comes into the window, by a scroll: the effects that waited for it.
    new IntersectionObserver((entries) => {
      inside = entries[entries.length - 1].isIntersecting;
      if (inside && held) badges(host, last);
    }, { threshold: PART }).observe(list);
  }
  const seen = read();
  const looking = onScreen();
  held = false;
  let at = 600; // when the next effect starts: one badge after the other
  for (const b of all) {
    latest[b.id] = b;
    if (!els.has(b.id)) make(b);
    describe(b);
    if (running.has(b.id)) continue; // its effect ends at the numbers of now
    const [was = 0, wasTier = 0] = seen[b.id] || [];
    const gained = b.n > was || b.tier > wasTier;
    if (!b.known || (gained && !looking)) {
      // Not known yet, or not on the screen: the badge as it was last seen. The effect comes later.
      set(b, was, wasTier);
      if (b.known) held = true;
      continue;
    }
    if (!gained || still.matches) {
      set(b, b.n, b.tier);
      if (looking) seen[b.id] = [b.n, b.tier];
      continue;
    }
    set(b, was, wasTier);
    seen[b.id] = [b.n, b.tier];
    running.add(b.id);
    setTimeout(play, at, b.id, was, wasTier);
    at += span(b, wasTier);
  }
  keep(seen);
}
