// The visitor's badges, at the top left of the rank page: three numbers of their own, for fun and
// to bring them back to play more.
//   played  the games they played, of all the games on the site
//   voted   the games they voted on, of the games they played
//   time    their play time, in all
// Each badge has four tiers (TIERS). The top tier of the first two is every game, so a new game on
// the site opens it again. The numbers come from what the page knows already: the play time of each
// game in local storage (tracker.js), and the visitor's votes. Nothing is sent, and nobody else sees
// them.
//
// A badge is a button: the pointer over it, the keyboard on it or a press opens its details, with
// what each tier needs.
//
// The browser keeps the numbers the visitor last saw (gb:badges). When they come back with more,
// each badge that changed counts up from where it was, and a new tier turns the badge over. The
// effects wait until the badges are on the screen: the page is the one that shows, and it is not
// scrolled past them (the browser's back button brings the page back where it was left). There are
// none for a visitor who asked for less motion. The plain page has the badges as lines of text,
// after the steps.

function h(tag, props, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

const TIERS = ['Bronze', 'Silver', 'Gold', 'Diamond'];
const GAMES = [3, 6, 10]; // games played for the first three tiers; the fourth is every game
const VOTED = [2, 5, 9]; // games voted on; the fourth is every game that has another to be set against
const MINUTES = [15, 60, 180, 600]; // play time

const count = (n, word = 'game') => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
// Play time: short under a badge, and in full in its details.
const short = (minutes) => (minutes < 60 ? `${minutes} min` : `${(Math.floor(minutes / 6) / 10).toLocaleString('en')} h`);
const long = (minutes) => (minutes < 60 ? `${minutes} min` : `${count(Math.floor(minutes / 60), 'hour')}${minutes % 60 ? ` ${minutes % 60} min` : ''}`);
// A part of a whole, in words: "7 games of the 13 on the site."
const part = (n, of, where) => (n ? `${count(n)} of the ${of} ${where}.` : of ? `None of the ${count(of)} ${where} yet.` : 'No games yet.');

// ---------------------------------------------------------------- the numbers

// The three badges, from what the page knows.
//   n      the number the tiers are counted from, and needs what each tier takes
//   show   the number as it is written under the badge
//   now    where the visitor is, in words; unit: what a tier needs; rest: what is left to the next tier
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
  const every = (steps, all) => [...steps.map((x) => Math.min(x, all)), all];
  const list = [
    {
      id: 'played',
      name: 'Games played',
      n: mine,
      needs: every(GAMES, total),
      show: (n) => `${n}/${total}`,
      now: part(mine, total, 'on the site'),
      unit: (x, i) => (i === 3 ? `every game (${x})` : count(x)),
      rest: (n) => `${n} more`,
      gain: (n) => `+${n}`,
      note: `A game counts when you played it for ${need} seconds.`,
      top: 'You played every game. A new game on the site opens this tier again.',
      known: true,
    },
    {
      id: 'voted',
      name: 'Games voted on',
      n: chosen,
      needs: every(VOTED, open),
      show: (n) => (of ? `${n}/${of}` : '0'), // nothing played yet: no "0/0"
      now: part(chosen, of, 'you played'),
      unit: (x, i) => (i === 3 ? `every game (${x})` : count(x)),
      rest: (n) => `${n} more`,
      gain: (n) => `+${n}`,
      note: 'A game counts when it is in one of your votes.',
      top: 'You voted on every game. A new game on the site opens this tier again.',
      known,
      off: !voting,
    },
    {
      id: 'time',
      name: 'Time played',
      n: minutes,
      needs: MINUTES,
      show: short,
      now: `${long(minutes)} in all.`,
      unit: long,
      rest: long,
      gain: (n) => `+${short(n)}`,
      note: 'The time you were playing, in all the games.',
      top: 'The top tier.',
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

// ---------------------------------------------------------------- the pictures

// A picture of unit squares, from its rows.
const NS = 'http://www.w3.org/2000/svg';
function glyph(rows) {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', `0 0 ${rows[0].length} ${rows.length}`);
  el.setAttribute('shape-rendering', 'crispEdges');
  el.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  // Each run of squares in a row is one piece of the path.
  path.setAttribute('d', rows.flatMap((row, y) => [...row.matchAll(/#+/g)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`)).join(''));
  el.append(path);
  return el;
}
const GLYPHS = {
  // A gamepad, as the site's own mark.
  played: [
    '.##############.',
    '################',
    '##.#######..####',
    '#...####..##..##',
    '#...####..##..##',
    '##.#######..####',
    '################',
    '################',
    '################',
    '#####......#####',
    '.####......####.',
  ],
  // A tick.
  voted: [
    '..........##',
    '.........###',
    '........###.',
    '##.....###..',
    '###...###...',
    '.###.###....',
    '..#####.....',
    '...###......',
    '....#.......',
  ],
  // A clock.
  time: [
    '...#####...',
    '..#######..',
    '.###.#.###.',
    '###..#..###',
    '##...#...##',
    '##...###.##',
    '##.......##',
    '###.....###',
    '.###...###.',
    '..#######..',
    '...#####...',
  ],
};

// ---------------------------------------------------------------- the page

const still = matchMedia('(prefers-reduced-motion: reduce)');
const read = () => { try { return JSON.parse(localStorage.getItem('gb:badges')) || {}; } catch (e) { return {}; } };
const keep = (seen) => { try { localStorage.setItem('gb:badges', JSON.stringify(seen)); } catch (e) { /* the effects come again next time */ } };

const els = new Map(); // a badge's id → its elements, made once and then changed in place
const latest = {}; // a badge's id → its numbers at the last draw
const running = new Set(); // the badges whose effect is running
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
  const medal = h('span', { className: 'medal' }, glyph(GLYPHS[b.id]));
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
  }, h('span', { className: 'shine' }, medal), tally);
  button.setAttribute('aria-controls', tip.id);
  const item = h('li', { className: 'badge' }, button, tip);
  const el = { item, button, tally, tip };
  els.set(b.id, el);
  list.append(item);
  return el;
}

// A badge as it shows: its number and its tier. The details are always of the true numbers.
function set(b, n, tier) {
  const el = els.get(b.id);
  el.tally.textContent = b.show(n);
  el.item.dataset.tier = tier;
  el.button.ariaLabel = `${b.name}: ${b.now} ${tierOf(tier)}.`;
}
// A badge's details: where the visitor is, the four tiers with what each needs, and what comes next.
function describe(b) {
  const row = (name, i) => {
    const got = b.tier > i;
    const li = h('li', { className: got ? 'got' : '' },
      h('i', { ariaHidden: 'true' }), h('b', {}, name), h('span', {}, b.unit(b.needs[i], i)),
      got ? h('em', { title: 'Reached' }, '✓') : null);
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

// Puts a class on an element for one run of its animation.
function once(el, name, ms) {
  el.classList.remove(name);
  el.getBoundingClientRect(); // so that the animation starts again if it was running
  el.classList.add(name);
  setTimeout(() => el.classList.remove(name), ms);
}

// Small pieces that fly from the middle of a badge, in the colours of its new tier.
function sparks(el) {
  const medal = el.button.firstElementChild;
  const box = medal.getBoundingClientRect();
  const style = getComputedStyle(el.item);
  const colours = [style.getPropertyValue('--spark'), style.getPropertyValue('--glint'), 'var(--accent)'];
  const layer = h('div', { className: 'burst', ariaHidden: 'true', style: `left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px` });
  for (let i = 0; i < 16; i += 1) {
    const turn = ((i + Math.random()) / 16) * 2 * Math.PI;
    const far = 26 + Math.random() * 44;
    const bit = h('i', { className: i % 3 ? '' : 'round' });
    bit.style.setProperty('--x', `${Math.round(Math.cos(turn) * far)}px`);
    bit.style.setProperty('--y', `${Math.round(Math.sin(turn) * far)}px`);
    bit.style.setProperty('--turn', `${Math.round(Math.random() * 720 - 360)}deg`);
    bit.style.background = colours[i % colours.length];
    layer.append(bit);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1000);
}

const FLIP = 900; // a badge turns over to its new tier: the tier changes when the badge is edge on
const COUNT = 900; // the number counts up

// The effect of one badge: from the number and the tier the visitor last saw, to those of now.
function play(id, from, fromTier) {
  const el = els.get(id);
  const up = latest[id].tier > fromTier;
  const puff = (text) => {
    const note = h('span', { className: 'puff', ariaHidden: 'true' }, text);
    el.button.append(note);
    setTimeout(() => note.remove(), 1600);
  };
  if (up) {
    once(el.item, 'up', FLIP + 300);
    setTimeout(() => {
      el.item.dataset.tier = latest[id].tier;
      sparks(el);
      puff(TIERS[latest[id].tier - 1]);
    }, FLIP * 0.42);
  } else {
    once(el.item, 'gain', 500);
    if (latest[id].n > from) puff(latest[id].gain(latest[id].n - from));
  }
  const began = performance.now();
  const step = (at) => {
    const b = latest[id];
    const k = Math.min(1, (at - began) / COUNT);
    el.tally.textContent = b.show(Math.round(from + (b.n - from) * (1 - (1 - k) ** 3)));
    if (k < 1) { requestAnimationFrame(step); return; }
    setTimeout(() => {
      running.delete(id);
      set(latest[id], latest[id].n, latest[id].tier);
      if (up) said.textContent = `${latest[id].name}: ${TIERS[latest[id].tier - 1]} reached.`;
    }, up ? Math.max(0, FLIP - COUNT) + 50 : 0);
  };
  requestAnimationFrame(step);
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
    // No styles: the badges as text, after the steps and not above the page's name.
    if (host.previousElementSibling?.id !== 'steps') document.getElementById('steps').after(host);
    host.replaceChildren(h('p', {}, 'Your badges:'),
      h('ul', {}, all.map((b) => h('li', {}, `${b.name}: ${b.known ? `${b.now} ${tierOf(b.tier)}. ${next(b)}` : 'loading.'}`))));
    return;
  }
  if (!list) {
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
  let turn = 0;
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
    setTimeout(play, 600 + 260 * turn, b.id, was, wasTier);
    turn += 1;
  }
  keep(seen);
}
