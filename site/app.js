// The rank page. Lists the games in data.json (written by tools/build.js), in a random order and
// without the model that made each one. The games are of more than one genre, and the page shows
// one genre at a time: its games, its votes, its ranking and its scoreboard.
// With a data service (data.json's api, see worker/) it also
// shows how much each game is played, takes votes between pairs of games, ranks the games by those
// votes, and carries saves between devices with a cloud save code.
//
// The model behind a game is shown once the visitor has voted on it, or asks to see them all.
//
// The page, top to bottom: the visitor's badges (badges.js), the genres, the vote (while there is a pair to vote on), the games, the votes made, the ranking,
// the scoreboard of the models over time (board.js), the visitor's saves. A game's numbers, play test and maker are in its details window, which
// opens from the address #<slug>.
import { digest, mark, read, restore, synced, unpack, upload } from './save.js';
import { lag, scoreboard } from './board.js';
import { badges } from './badges.js';

const ls = localStorage;
const json = (key, fallback) => { try { return JSON.parse(ls.getItem(key)) ?? fallback; } catch (e) { return fallback; } };

function h(tag, props, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}
const $ = (id) => document.getElementById(id);

// The plain page: no styles, pictures or charts, only the text, the tables and the controls, in the
// browser's own light or dark. For an
// agent (or anyone) who reads the page as a document. Set before the page is drawn (index.html).
const plain = document.documentElement.hasAttribute('data-plain');

const count = (n, word, more = 's') => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : more}`;
const size = (bytes) => (bytes < 1e6 ? `${Math.round(bytes / 1e3)} kB` : `${(bytes / 1e6).toFixed(1)} MB`);
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
const when = (ms) => new Date(ms).toLocaleString('en', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const share = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '');
const span = (seconds) => (seconds < 3600 ? `${Math.max(1, Math.round(seconds / 60))} min` : `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min`);
function time(seconds) {
  if (seconds < 60) return `${Math.floor(seconds)} sec`;
  if (seconds < 5400) return `${Math.round(seconds / 60)} min`;
  return `${(seconds / 3600).toFixed(1)} hours`;
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// ---------------------------------------------------------------- what the page knows

let repo;
let api;
let check; // the key of the site's Turnstile widget, if it has one
let fixCost = 0; // what one fix after completion takes off a play test's score
let genres = []; // { id, name, reference }, in the order of their links
let genre = null; // the id of the genre the page shows
let every = []; // all the games, of every genre, in a random order
let games = []; // the games of the genre the page shows, in that order
let stats = null; // from the data service: { minVote, minRank, age, references, site, games, ratings }
const votes = {}; // "a|b" (a sorts first) → the game this visitor chose
const shown = new Set(); // games whose model is shown
let showAll = false;
let cloudSaves = []; // this person's saves in the cloud: { game, at }
let conflicts = []; // saves that differ between this device and the cloud: { game, text, at }
let notice = { vote: '', pair: '', cloud: '', saves: '' }; // pair: the pair the vote's notice is about
const seen = new Set(json('gb:seen', [])); // games whose play test score this visitor opened
let used = null; // what the site keeps on this device, from the browser: { bytes, copies }
let open = null; // the game whose details window is open
let swaps = null; // { slug, at }: the order of that game's pictures after the visitor's swaps, the large one first
let bare = false; // the visitor asked to see the ranking now (step 2), before they have voted
let wide = false; // the ranking shows all its numbers
let draft = ''; // what the visitor typed in the code field, kept while the page is drawn again
let order = 'random'; // how the games are listed: random, high, low, newest or oldest
let board = null; // what the scoreboard was last drawn from, so that it is drawn again only when that changes

const title = (slug) => every.find((g) => g.slug === slug)?.title || slug;
const played = (slug) => json(`gb:play:${slug}`, {}).seconds || 0;
const minVote = () => (stats ? stats.minVote : 10);
const pairKey = (x, y) => [x, y].sort().join('|');
const ours = (key) => key.split('|').every((slug) => games.some((g) => g.slug === slug)); // a pair of the genre the page shows
// The ranking is open: its table shows, and the games can be put in the order of their ranks. It opens
// with the visitor's first vote in the genre, or when they ask for it, as the models do in step 3.
const bared = () => bare || Object.keys(votes).some(ours);
// The game the scores of that genre are measured from: the one the data service worked them out
// with, else the one in data.json. A genre can have none.
const fixed = () => (stats && stats.references ? stats.references[genre] : genres.find((x) => x.id === genre).reference) ?? null;
const visible = (slug) => showAll || shown.has(slug);

function person() {
  let id = ls.getItem('gb:id');
  if (!id) ls.setItem('gb:id', id = crypto.randomUUID());
  return id;
}

async function call(path, body) {
  const res = await fetch(`${api}${path}`, body && { method: 'POST', body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'failed'), data);
  return data;
}

// A vote and a new cloud save code need a check that a person is there: Cloudflare Turnstile, when
// the site has a key for it (data.json's check). Its script is loaded when the first check is needed.
// Most people see nothing: the box (#check) shows only when Turnstile asks them to do something.
// → the token to send with the request ('' without a key). A token works once.
// With calm, the page stays where it is when the check has something to ask: the visitor didn't
// ask for this one (visit).
let turnstile = null;
function human(action, calm) {
  if (!check) return Promise.resolve('');
  if (!turnstile) {
    turnstile = new Promise((ready, failed) => document.head.append(h('script', {
      src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
      onload: () => ready(window.turnstile),
      onerror: () => failed(new Error('check')),
    })));
    turnstile.catch(() => { turnstile = null; }); // blocked or offline: the next check tries again
  }
  return turnstile.then((t) => new Promise((passed, failed) => {
    const slot = $('check').appendChild(h('div'));
    let widget;
    // When the check has something to ask, it gets a height: bring it into view (it is at the end of the plain page).
    const asks = new ResizeObserver(() => { if (slot.offsetHeight && !calm) slot.scrollIntoView({ block: 'nearest' }); });
    asks.observe(slot);
    const end = (run, value) => {
      asks.disconnect();
      setTimeout(() => { t.remove(widget); slot.remove(); }); // not from inside the widget's own call
      run(value);
    };
    const fail = () => end(failed, new Error('check'));
    widget = t.render(slot, {
      sitekey: check,
      action,
      theme: dark() ? 'dark' : 'light',
      appearance: 'interaction-only',
      'response-field': false,
      callback: (token) => end(passed, token),
      'error-callback': () => { fail(); return true; },
      'timeout-callback': fail,
      'unsupported-callback': fail,
    });
  }));
}
const NO_CHECK = 'The check that you are a person didn\'t pass. Try again in a moment.';
const unchecked = (e) => e.message === 'check' || e.message === 'check-failed';

// Play time has no check of its own, since a game sends it every minute. So each id passes the check
// once, and the data service counts only the play time of the ids that did. The page runs it for an
// id that has none: most often on the first visit, before the visitor has played. A game's page
// runs it too (tracker.js), for a visitor who came straight to the game. A vote and a new code are
// such a check too. gb:checked is the id that passed.
// A browser driven by a program isn't a player (tracker.js), and gets no check.
const checked = () => ls.setItem('gb:checked', person());
let visited = false; // the check was tried on this visit: if it didn't pass, the next visit tries again
async function visit() {
  if (!api || visited || navigator.webdriver || ls.getItem('gb:checked') === person()) return;
  visited = true;
  try {
    await call('/check', { id: person(), check: await human('visit', true) });
    checked();
  } catch (e) { /* not counted yet */ }
}

// ---------------------------------------------------------------- the genres

// The genre the page shows: the one in the address (?genre=space-shooter), else the one this visitor
// saw last, else the first. Each genre is by itself: a vote is between two of its games, and its
// scores are measured from its own reference game.
function show(id) {
  genre = (genres.find((x) => x.id === id) || genres[0]).id;
  games = every.filter((g) => g.genre === genre);
  ls.setItem('gb:genre', genre);
}
// Another genre, without a new page. The address gets it, so that a copy of the address shows the same games.
function turnTo(id) {
  if (id === genre) return;
  show(id);
  const address = new URL(location.href);
  address.searchParams.set('genre', genre);
  history.replaceState(null, '', address);
  draw();
}
// The genres are links, so that one can be opened in a new tab or sent to someone. They are made
// once and then changed in place, so that the keyboard keeps its place. The plain page has no
// styles to mark the genre that is shown, so it has a tick there.
const tabs = new Map(); // a genre's id → its link
function genreLinks() {
  for (const x of genres) {
    const n = every.filter((g) => g.genre === x.id).length;
    if (!tabs.has(x.id)) {
      const own = (e) => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey); // a plain press, and not one for a new tab
      const link = h('a', { href: `?genre=${x.id}`, onclick: (e) => { if (own(e)) { e.preventDefault(); turnTo(x.id); } } },
        plain ? '' : [x.name, ' ', h('span', { ariaHidden: 'true' }, num(n))]);
      if (!plain) link.ariaLabel = `${x.name}, ${count(n, 'game')}`;
      tabs.set(x.id, link);
      $('genres').firstElementChild.append(h('li', {}, link));
    }
    const link = tabs.get(x.id);
    const on = x.id === genre;
    if (on) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    if (plain) link.textContent = `${on ? '✓ ' : ''}${x.name} (${count(n, 'game')})`;
  }
  $('genres').hidden = genres.length < 2;
}

// ---------------------------------------------------------------- the games

const picture = (g) => (plain ? null : g.cover || g.screens[0] || g.shot); // the game's cover, else its own first picture, else its first screen from the start test
const meter = (share) => h('div', { className: 'meter' }, h('span', { style: `width:${Math.max(0, Math.min(100, 100 * share))}%` }));

// How far this visitor is towards a vote on the game. Nothing until they have played it.
function progress(slug) {
  const mine = played(slug);
  const need = minVote();
  if (mine < 1) return null;
  return h('div', { className: 'mine' }, meter(mine / need),
    mine >= need ? `You played ${time(mine)}` : `You played ${time(mine)} of ${time(need)}`);
}

// The games in the order the visitor chose. The order they start in is random, so that no game gets
// the first place on the page for every visitor.
//   high, low       by place in the ranking, then by score; the games with no score come after them
//   newest, oldest  by when the game was made
function listed() {
  const r = (g) => (stats && stats.ratings[g.slug]) || null;
  const has = (g) => points(r(g)) >= 0;
  const flip = order === 'low' || order === 'oldest' ? -1 : 1;
  const by = {
    random: () => 0,
    rank: (x, y) => has(y) - has(x) || flip * (place(r(x)) - place(r(y)) || points(r(y)) - points(r(x))),
    age: (x, y) => flip * (y.built.at - x.built.at),
  }[order === 'random' ? 'random' : order === 'high' || order === 'low' ? 'rank' : 'age'];
  return [...games].sort(by);
}

function card(g) {
  const shot = picture(g);
  const flag = g.start && !g.start.ok ? h('span', { className: 'flag' }, 'May not work') : null;
  return h('article', { className: 'game' },
    plain ? flag : h('a', { className: 'art', href: `${g.slug}/`, tabIndex: -1, ariaHidden: 'true' },
      shot || g.icon ? h('img', { src: shot || g.icon, className: shot ? '' : 'icon', alt: '', loading: 'lazy' }) : null,
      flag),
    h('div', { className: 'body' },
      visible(g.slug) ? h('p', { className: 'by' }, g.model) : null,
      h('h3', {}, g.title),
      g.tagline ? h('p', { className: 'tagline' }, g.tagline) : null,
      progress(g.slug),
      h('div', { className: 'actions' },
        h('a', { className: 'button primary', href: `${g.slug}/` }, 'Play'), ' ',
        h('a', { className: 'button', href: `#${g.slug}` }, 'Details'))));
}

// ---------------------------------------------------------------- a game's details

const block = (name, ...content) => h('div', { className: 'block' }, h('h3', {}, name), ...content);
const fact = (label, value) => (value == null || value === '' || value === false ? null : h('div', {}, h('dt', {}, label), h('dd', {}, value)));
const num = (n) => n.toLocaleString('en');

function numbers(g) {
  const s = stats && stats.games[g.slug];
  const r = stats && stats.ratings[g.slug];
  if (!s && !r) return null;
  const need = minVote();
  return block('Numbers',
    h('dl', { className: 'facts' },
      fact('Score', r && r.score != null && num(r.score)),
      fact('Score range', r && r.score != null && r.low !== r.high && `${num(r.low)} to ${num(r.high)}`),
      fact('Votes', r && num(r.votes)),
      fact('Players', s && num(s.players)),
      fact('Last 24 hours', s && num(s.day ?? 0)),
      fact('Last 30 days', s && num(s.month ?? 0)),
      fact('Total play', s && time(s.seconds)),
      fact('Typical play', s && time(s.median)),
      fact(`Played ${time(need)}+`, s && share(s.reach[need] ?? 0, s.players)),
      fact('Came back', s && share(s.back, s.players))));
}

// What the play test found (playtests/ in the repo): a model played the game and gave it scores.
// Closed until the visitor opens it, so that they can play the game first.
// The faults are the tester's own. The fixes are ours: faults that stopped play, fixed after the model
// had finished. The game that is served has them, and the scores are of the game as the model made it,
// so the fixes take their cost off the score: the last line of the scores is that sum.
function look(slug, show) {
  if (show) seen.add(slug); else seen.delete(slug);
  ls.setItem('gb:seen', JSON.stringify([...seen]));
  draw();
}

function playtest(g) {
  const t = g.test;
  if (!t) return null;
  if (!seen.has(g.slug)) {
    return block('Agent play test',
      h('p', {}, 'An agent played this game by itself and gave it a score. Play the game first, so that the score doesn\'t change what you think of it.'),
      h('button', { type: 'button', onclick: () => look(g.slug, true) }, 'Show the score'));
  }
  const mended = t.fixes && t.fixes.length;
  const paid = mended ? t.fixes.filter((f) => !f.free).length : 0; // a free fix is of a fault that had a way round it
  return block('Agent play test',
    h('p', { className: 'score' }, h('strong', {}, t.score.toFixed(1)), h('span', {}, 'of 10')),
    h('p', { className: 'says' }, t.summary),
    h('ul', { className: 'bars' },
      t.scores.map(([name, n]) => h('li', {}, h('span', {}, name), meter(n / 10), h('b', {}, String(n)))),
      paid ? h('li', { className: 'less' }, h('span', {}, `${count(paid, 'fix', 'es')} after completion, from the mean of ${t.raw.toFixed(1)}`), h('b', {}, `\u2212${t.cost.toFixed(1)}`)) : null),
    t.faults && t.faults.length ? [h('p', {}, 'Faults it found:'), h('ul', { className: 'faults' }, t.faults.map((f) => h('li', {}, f)))] : null,
    mended ? [
      h('p', {}, paid ? `Fixed after completion, at ${fixCost} off the score each. These faults stopped play, so the game here has the fixes:`
        : 'Fixed after completion, so the game here has the fixes. Each fault had a way round it, so they cost nothing:'),
      h('ul', { className: 'faults' }, t.fixes.map((f) => h('li', {}, h('a', { href: `https://github.com/${repo}/commit/${f.commit}` }, day(f.date)), `: ${f.what}`, f.free && paid ? ' There was a way round it, so this one costs nothing.' : ''))),
    ] : null,
    h('p', {}, `${t.by} played this game on ${day(t.date)}, and did not know which model made it. ${t.progress}`,
      t.untested ? ` Not tested: ${t.untested}` : ''),
    h('p', {}, h('button', { type: 'button', className: 'quiet', onclick: () => look(g.slug, false) }, 'Hide the score')));
}

// Who made the game, and how big the work was.
function maker(g) {
  if (!visible(g.slug)) {
    return block('Made by',
      h('p', {}, 'The model stays hidden until you vote on this game.'),
      h('button', { type: 'button', onclick: () => { shown.add(g.slug); draw(); } }, 'Show the model'));
  }
  const at = `https://github.com/${repo}`;
  return block('Made by',
    h('p', { className: 'maker' }, g.model),
    h('ul', { className: 'work' },
      h('li', {}, day(g.built.date)),
      g.built.seconds >= 60 ? h('li', { title: `From the start of the model to its last commit${g.built.paused ? `, without the ${span(g.built.paused)} it was stopped at its usage limit` : ''}.` }, `built in ${span(g.built.seconds)}`) : null,
      h('li', {}, count(g.built.commits, 'commit')),
      g.later ? h('li', { title: 'Changes that were asked for after the first attempt.' }, `then ${count(g.later.commits, 'commit')} of later edits, to ${day(g.later.date)}`) : null,
      h('li', {}, count(g.lines, 'line'), ' of code'),
      h('li', {}, size(g.bytes)),
      h('li', {}, h('a', { href: `${at}/tree/${g.commit}` }, 'Source')),
      h('li', {}, h('a', { href: `${at}/blob/${g.served}/MEMO.md` }, `Prompt ${g.prompt}`))));
}

// The pictures at the top of the details: the first one large, the others small in a row below it.
// A small picture is a button: a press swaps it with the large one, so each can be seen large in the
// one place. The order is kept while the window is drawn again, and starts over when the window is
// closed or shows another game.
function shots(g, pics, named) {
  if (!swaps || swaps.slug !== g.slug || swaps.at.length !== pics.length) swaps = { slug: g.slug, at: pics.map((_, i) => i) };
  const at = swaps.at;
  const img = (i) => h('img', { src: pics[i], alt: '' });
  const row = h('div', { className: g.cover ? 'shots covered' : 'shots' }, img(at[0]));
  const label = (i) => `Show ${named(i).toLowerCase()} large`;
  at.slice(1).forEach((_, n) => {
    const b = h('button', { type: 'button', ariaLabel: label(at[n + 1]), onclick: () => {
      const large = row.firstElementChild;
      row.prepend(b.firstElementChild);
      b.append(large);
      [at[0], at[n + 1]] = [at[n + 1], at[0]];
      b.ariaLabel = label(at[n + 1]);
    } }, img(at[n + 1]));
    row.append(b);
  });
  return row;
}

function details() {
  const box = $('detail');
  if (!open) {
    if (box.open) box.close();
    return;
  }
  const g = open;
  // The cover first, then the game's own pictures. With a cover the three pictures are one row below it (shots).
  const pics = [g.cover, ...(g.screens.length ? g.screens : [g.shot])].filter(Boolean);
  const named = (i) => (g.cover ? (i ? `Picture ${i}` : 'Cover') : `Picture ${i + 1}`);
  box.replaceChildren(...[
    h('button', { type: 'button', className: 'close', ariaLabel: 'Close', onclick: () => box.close() }, '×'),
    h('div', { className: 'scroller' },
      pics.length && !plain ? shots(g, pics, named) : null,
      h('div', { className: 'sheet' },
      h('div', { className: 'head' },
        h('div', {}, h('h2', {}, g.title), g.tagline ? h('p', {}, g.tagline) : null),
        h('a', { className: 'button primary', href: `${g.slug}/` }, 'Play')),
      progress(g.slug),
      g.start && !g.start.ok ? h('p', { className: 'warn', title: g.start.errors.join('\n') }, 'This game had script errors when it was tested, and may not work.') : null,
      numbers(g),
        playtest(g),
        maker(g),
        pics.length && plain ? block('Pictures', h('p', {}, pics.map((src, i) => [i ? ', ' : '', h('a', { href: src }, named(i))]))) : null)),
  ].filter(Boolean));
  if (!box.open) box.showModal();
}

// The details window follows the address: #<slug> opens that game's, anything else closes it.
// A game of another genre brings the page to its genre.
function route() {
  const slug = decodeURIComponent(location.hash.slice(1));
  open = every.find((g) => g.slug === slug) || null;
  if (open && open.genre !== genre) turnTo(open.genre); else details();
}

// ---------------------------------------------------------------- voting

const sending = {}; // "a|b" → the game of a choice that is on its way to the data service
let featured = null; // "a|b" of the pair in the big vote at the top of the page
const cast = new Set(); // "a|b" of the pairs voted on in this visit
let known = false; // the visitor's votes have come from the data service: until then no pair is asked about
let told = false; // …and they really came: known is also set when the data service gave no answer
const matches = new Map(); // "a|b" → the pair's element
const BEAT = 500; // ms a choice shows as on its way at least, so that the page doesn't flicker
const LINGER = 1500; // ms a pair stays in the big vote once its vote is in, before the vote goes on by itself
let onward = 0; // the timer of that
let hush = false; // the visitor closed the games to play next
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const still = matchMedia('(prefers-reduced-motion: reduce)');
const keyOf = ([x, y]) => pairKey(x.slug, y.slug);

// Puts a class on an element for one run of its animation.
function once(el, name, ms) {
  el.classList.remove(name);
  el.getBoundingClientRect(); // so that the animation starts again if it was running
  el.classList.add(name);
  setTimeout(() => el.classList.remove(name), ms);
}

// A burst of small pieces from the place of the choice: the pointer, or the middle of the button
// when the choice was made with the keyboard.
function burst(e) {
  if (plain || still.matches) return;
  const box = e.currentTarget.getBoundingClientRect();
  const [x, y] = e.detail ? [e.clientX, e.clientY] : [box.left + box.width / 2, box.top + box.height / 2];
  const layer = h('div', { className: 'burst', ariaHidden: 'true', style: `left:${x}px;top:${y}px` });
  const colours = ['var(--accent)', 'var(--text)', 'var(--mark)', 'var(--soft)'];
  for (let i = 0; i < 22; i += 1) {
    const turn = ((i + Math.random()) / 22) * 2 * Math.PI;
    const far = 45 + Math.random() * 85;
    const bit = h('i', { className: i % 3 ? '' : 'round' });
    bit.style.setProperty('--x', `${Math.round(Math.cos(turn) * far)}px`);
    bit.style.setProperty('--y', `${Math.round(Math.sin(turn) * far - 25)}px`);
    bit.style.setProperty('--turn', `${Math.round(Math.random() * 720 - 360)}deg`);
    bit.style.background = colours[i % colours.length];
    bit.style.animationDelay = `${Math.round(Math.random() * 60)}ms`;
    layer.append(bit);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1000);
}

// A choice shows on the page at once, and is sent after that. The pair's models show when the data
// service has the vote. If the vote didn't go through, the choice is taken back.
async function choose(winner, loser, e) {
  const key = pairKey(winner, loser);
  if (sending[key] || votes[key] === winner) return;
  const button = e.currentTarget;
  notice.vote = '';
  sending[key] = winner;
  burst(e);
  ballot();
  once(button, 'pop', 450);
  const sent = human('vote').then((token) => call('/vote', { id: person(), winner, loser, check: token }));
  const [answer] = await Promise.allSettled([sent, wait(BEAT)]);
  delete sending[key];
  if (answer.status === 'fulfilled') {
    checked();
    votes[key] = winner;
    cast.add(key);
    shown.add(winner);
    shown.add(loser);
  } else {
    const error = answer.reason;
    if (error.message === 'play-more') notice.vote = 'Not all of your play time has been counted yet. Play a little more, then try again.';
    else if (unchecked(error)) notice.vote = NO_CHECK;
    else notice.vote = 'That vote didn\'t go through. Try again in a moment.';
    notice.pair = key;
  }
  draw();
  const el = matches.get(key);
  if (el) once(el, answer.status === 'fulfilled' ? 'reveal' : 'shake', 700);
}

// The pairs this visitor can vote on: they played both games long enough. Those without a vote first.
function pairs() {
  const need = minVote();
  const ready = [];
  for (let i = 0; i < games.length; i += 1) {
    for (let j = i + 1; j < games.length; j += 1) {
      if (played(games[i].slug) >= need && played(games[j].slug) >= need) ready.push([games[i], games[j]]);
    }
  }
  const voted = (p) => Boolean(votes[keyOf(p)]);
  return ready.sort((p, q) => voted(p) - voted(q));
}

// One pair: two buttons with "vs" between them. The element is made once and then changed in place,
// so that a choice moves on the page: the pair is not drawn again.
function match(x, y) {
  const key = pairKey(x.slug, y.slug);
  let el = matches.get(key);
  if (!el) {
    const pick = (g, other) => h('button', { type: 'button', className: 'pick', onclick: (e) => choose(g.slug, other.slug, e) },
      picture(g) ? h('img', { src: picture(g), alt: '' }) : null,
      h('strong', {}, g.title), ' ',
      h('span', {}));
    el = h('li', { className: 'match' }, pick(x, y), h('span', { className: 'vs' }, 'vs'), pick(y, x));
    matches.set(key, el);
  }
  const voted = votes[key];
  const going = sending[key];
  const chosen = going || voted;
  el.classList.toggle('sending', Boolean(going));
  el.classList.toggle('voted', Boolean(voted));
  [x, y].forEach((g, i) => {
    const button = el.children[2 * i];
    const on = chosen === g.slug;
    button.classList.toggle('chosen', on);
    button.classList.toggle('passed', Boolean(chosen) && !on);
    button.ariaPressed = String(on);
    // The styled page marks the chosen game with a tick of its own.
    const text = going && on ? 'Sending your vote…' : voted ? `${on && plain ? '✓ ' : ''}${g.model}` : going ? '' : 'Choose this game';
    if (button.lastChild.textContent !== text) button.lastChild.textContent = text;
  });
  return el;
}

// Gives an element these children, and leaves it alone if it has them already: an element that is
// put on the page again starts its animations again and loses the keyboard's place.
function fill(el, nodes) {
  if (nodes.length !== el.childNodes.length || nodes.some((n, i) => n !== el.childNodes[i])) el.replaceChildren(...nodes);
}

// The big vote, above the games: one pair, the first that waits for a vote. Once it has its vote it
// stays for a moment (LINGER; its button fills from left to right), and then the vote goes on by itself:
// to the next pair that waits, or away when there is none. Its parts are made once.
const stage = {
  lead: h('p', { className: 'lead' }),
  title: h('h2', {}),
  ring: h('ul', { className: 'pairs' }),
  note: h('p', { className: 'note', role: 'status' }),
  next: h('button', { type: 'button', style: `--linger:${LINGER}ms`, onclick: () => { featured = stage.next.value || null; ballot(); } }),
};
stage.box = h('div', { className: 'arena' }, stage.lead, stage.title, stage.ring, stage.note, stage.next);
// When every vote is in, the big vote gives its place to a few games to play next: those the visitor
// hasn't played long enough to vote on.
const after = {
  list: h('ul', { className: 'next' }),
  note: h('p', { className: 'note' }),
  from: '', // what the list was last drawn from
};
after.box = h('div', { className: 'arena' },
  h('p', { className: 'lead' }, 'All your votes are in'),
  h('h2', {}, 'What will you play next?'),
  after.list, after.note,
  h('button', { type: 'button', className: 'quiet', onclick: () => { hush = true; ballot(); } }, 'Close'));
const works = (g) => !g.start || g.start.ok;
function tile(g) {
  const mine = played(g.slug);
  return h('li', {}, h('a', { className: 'button pick', href: `${g.slug}/` },
    picture(g) ? h('img', { src: picture(g), alt: '' }) : null,
    h('strong', {}, g.title), ' ',
    h('span', {}, mine >= 1 ? `Play ${time(Math.ceil(minVote() - mine))} more` : 'Play')));
}
// The votes already made, below the games.
const past = {
  list: h('ul', { className: 'pairs' }),
  note: h('p', { className: 'note', role: 'status' }),
};
past.parts = [h('div', { className: 'bar' }, h('h2', {}, 'Your votes')), past.list, past.note];

function ballot() {
  const ready = pairs();
  const waiting = ready.filter((p) => !votes[keyOf(p)]);
  const top = (known && (ready.find((p) => keyOf(p) === featured && (cast.has(featured) || waiting.includes(p))) || waiting[0])) || null;
  featured = top && keyOf(top);
  const held = stage.box.contains(document.activeElement) || after.box.contains(document.activeElement); // the keyboard is in the big vote
  let box = null;
  let voted = null;
  if (top) {
    voted = votes[featured];
    const chosen = sending[featured] || voted;
    const others = waiting.filter((p) => p !== top);
    stage.lead.textContent = sending[featured] ? 'Your vote is on its way' : voted ? 'Your vote is in' : 'Your vote is ready';
    stage.title.textContent = chosen ? `You chose ${title(chosen)}` : 'Which is the better game?';
    stage.note.classList.toggle('failed', Boolean(notice.pair === featured && notice.vote));
    stage.note.textContent = (notice.pair === featured && notice.vote)
      || (voted ? 'Now you can see which model made each game. You can change your vote at any time.'
        : 'Your choice shows you which model made each game. You can change it later.');
    const el = match(...top);
    const was = stage.ring.firstChild;
    fill(stage.ring, [el]);
    if (was && was !== el) { // another pair came in
      once(el, 'enter', 450);
      if (held) el.firstChild.focus({ preventScroll: true });
    }
    // The next pair that waits, after this one in the list.
    const next = others.length ? others[(Math.max(0, waiting.indexOf(top)) % others.length)] : null;
    stage.next.hidden = !next && !voted;
    stage.next.value = next ? keyOf(next) : '';
    stage.next.classList.toggle('primary', Boolean(voted));
    stage.next.classList.toggle('quiet', !voted);
    stage.next.textContent = !voted ? 'Another pair' : next ? `Next vote (${others.length} more)` : 'Done';
    box = stage.box;
  } else if (known && [...cast].some(ours) && !hush) {
    // Every vote is in: the games to play next. First the ones the visitor has begun, last the ones that may not work.
    const need = minVote();
    const fresh = games.filter((g) => played(g.slug) < need)
      .sort((x, y) => works(y) - works(x) || played(y.slug) - played(x.slug)).slice(0, 3);
    const from = JSON.stringify(fresh.map((g) => [g.slug, Math.floor(played(g.slug))]));
    if (from !== after.from) {
      after.from = from;
      after.list.replaceChildren(...fresh.map(tile));
    }
    const more = games.filter((g) => played(g.slug) >= need).length; // a new game makes a pair with each of these
    after.note.textContent = `Play one more game for ${time(need)} and you can vote ${more === 1 ? 'again' : `${num(more)} more times`}.`;
    if (fresh.length) box = after.box;
  }
  const was = $('vote').firstChild;
  section('vote', box ? [box] : []);
  if (box === after.box && was !== box) {
    once(box, 'enter', 450);
    if (held) after.list.querySelector('a').focus({ preventScroll: true });
  }

  // The timer of the big vote runs while its pair has a vote of this visit that is not being changed.
  // The plain page has no timer: nothing moves there by itself.
  const timed = Boolean(voted) && cast.has(featured) && !sending[featured] && !plain;
  if (timed && !onward) {
    onward = setTimeout(() => stage.next.click(), LINGER);
    stage.next.classList.remove('timed');
    stage.next.getBoundingClientRect(); // so that the button fills from empty again
    stage.next.classList.add('timed');
  } else if (!timed && onward) {
    clearTimeout(onward);
    onward = 0;
    stage.next.classList.remove('timed');
  }

  const rest = ready.filter((p) => p !== top && (votes[keyOf(p)] || sending[keyOf(p)]));
  fill(past.list, rest.map((p) => match(...p)));
  past.note.classList.toggle('failed', Boolean(notice.pair !== featured && notice.vote));
  past.note.textContent = (notice.pair !== featured && notice.vote) || 'You can change a vote at any time.';
  section('votes', rest.length ? past.parts : []);
}

// ---------------------------------------------------------------- the ranking

// A game has a score when votes join it to the reference game, and a place when it has enough votes.
const points = (r) => (r && r.score != null ? r.score : -1);
const place = (r) => (r && r.ranked ? r.place : Infinity);

// The table is closed until the visitor has voted in the genre, or asks for it: the order of the
// games would change what they think of them before they play and vote. The words about the ranking
// are always there.
function ranking() {
  // Every game of the genre has a row, also one that nobody has played or voted on yet.
  const rows = games
    .map((g) => ({ g, s: stats.games[g.slug], r: stats.ratings[g.slug] }))
    .sort((x, y) => place(x.r) - place(y.r) || points(y.r) - points(x.r) || (y.s ? y.s.players : 0) - (x.s ? x.s.players : 0));
  const need = minVote();
  const on = bared();
  // more: only with all the numbers. extra: the first to go on a narrow screen.
  const columns = [
    { name: 'Score', value: ({ r }) => r && r.score != null && num(r.score) },
    { name: 'Votes', extra: true, value: ({ r }) => r && num(r.votes) },
    { name: 'Players', value: ({ s }) => s && num(s.players) },
    { name: '24 hours', more: true, value: ({ s }) => s && num(s.day ?? 0) },
    { name: '30 days', more: true, value: ({ s }) => s && num(s.month ?? 0) },
    { name: 'Total play', more: true, value: ({ s }) => s && time(s.seconds) },
    { name: 'Typical play', extra: true, value: ({ s }) => s && time(s.median) },
    { name: `Played ${time(need)}+`, more: true, value: ({ s }) => s && share(s.reach[need] ?? 0, s.players) },
    { name: 'Came back', more: true, value: ({ s }) => s && share(s.back, s.players) },
    { name: 'Agent test', value: ({ g }) => g.test && (seen.has(g.slug) ? g.test.score.toFixed(1)
      : h('button', { type: 'button', className: 'quiet', title: 'Play the game first, if you can', onclick: () => look(g.slug, true) }, 'show')) },
  ].filter((c) => (wide || !c.more) && rows.some((row) => c.value(row))); // a column with nothing in it is left out
  const kind = (c) => `n${c.extra ? ' extra' : ''}`;
  const ranked = rows.some((row) => row.r && row.r.ranked);
  const voted = rows.some((row) => row.r);
  const base = fixed() && 'the first game';
  const all = stats.site;
  return [
    h('div', { className: 'bar' },
      h('h2', {}, 'Ranking'),
      on ? h('div', { className: 'tools' },
        rows.some((row) => row.s) ? h('button', { type: 'button', className: 'quiet', ariaPressed: String(wide), onclick: () => { wide = !wide; draw(); } }, wide ? 'Fewer numbers' : 'All numbers') : null,
        // Only a ranking that was asked for can be closed again: a vote keeps it open.
        Object.keys(votes).some(ours) ? null : h('button', { type: 'button', className: 'quiet', onclick: () => { bare = false; draw(); } }, 'Hide the ranking')) : null),
    on ? null : [
      h('p', { className: 'note' }, `The games in the order of their scores from the votes. It opens with your first vote, so that the order doesn't change what you think of the games: play two games for ${time(need)} each and choose the better one.`),
      h('button', { type: 'button', onclick: () => { bare = true; draw(); } }, 'Show ranking now'),
    ],
    on && h('div', { className: 'scroll' },
      h('table', { className: wide ? 'wide' : '' },
        h('thead', {}, h('tr', {},
          ranked ? h('th', {}) : null, h('th', {}, 'Game'), h('th', {}, 'Made by'),
          columns.map((c) => h('th', { className: kind(c) }, c.name)))),
        h('tbody', {}, rows.map((row) => h('tr', {},
          ranked ? h('td', { className: 'place' }, row.r && row.r.ranked ? String(row.r.place) : '') : null,
          h('th', { scope: 'row' }, h('a', { href: `#${row.g.slug}` }, row.g.title)),
          h('td', { className: `model${visible(row.g.slug) ? ' known' : ''}` }, visible(row.g.slug) ? row.g.model : 'hidden'),
          columns.map((c) => h('td', { className: kind(c) }, c.value(row) || ''))))))),
    !on || voted ? null : h('p', { className: 'note' }, `No votes yet. Play two games for ${time(need)} each, and yours is the first.`),
    on && stats.minRank && voted ? h('p', { className: 'note' }, `A game gets a place when it has ${num(stats.minRank)} votes.`) : null,
    all && all.players ? h('p', { className: 'note' },
      `${count(all.players, 'player')} in all, ${num(all.day)} in the last 24 hours and ${num(all.month)} in the last 30 days. Together they played for ${time(all.seconds)}.`) : null,
    h('details', {},
      h('summary', {}, 'How the ranking works'),
      h('p', {}, `The score comes from the votes: ${base ? `${base} is the reference, with 1500 for good` : '1500 is the middle'}, and a game 400 points above another is chosen over it 10 times in 11. Only votes by people who played both games for ${time(need)} count. ${lag(stats)}`),
      h('p', {}, '"Typical play" is the play time that half of the players reached. "Came back" is the share of players who played on more than one day.'),
      h('p', {}, `"Agent test" is the score out of 10 that an agent gave the game after it played the game by itself, less ${fixCost} for each fault that stopped play and had to be fixed after the model had finished. The votes do not use it.`)),
  ];
}

// ---------------------------------------------------------------- cloud saves

const tidy = (text) => text.toLowerCase().match(/[a-z]+/g)?.join('-') || '';

// Brings this browser in line with what the data service has for this person: their play time and
// votes, and for people with a code, their saves.
async function sync() {
  const id = ls.getItem('gb:id');
  if (!id) { told = true; return; } // nobody yet: no votes
  // Play time the games couldn't send as they were left (see tracker.js).
  for (const g of every) {
    const local = json(`gb:play:${g.slug}`, {});
    const add = Math.floor(local.unsent || 0);
    if (add < 1) continue;
    const batch = local.batch || Math.random().toString(36).slice(2, 12);
    ls.setItem(`gb:play:${g.slug}`, JSON.stringify({ ...local, batch }));
    await call('/play', { id, game: g.slug, add, batch })
      .then((d) => ls.setItem(`gb:play:${g.slug}`, JSON.stringify({ seconds: d.seconds + local.unsent - add, unsent: local.unsent - add, batch: null })))
      .catch(() => {});
  }
  const me = await call('/me', { id });
  for (const [slug, seconds] of Object.entries(me.plays)) {
    const local = json(`gb:play:${slug}`, {});
    ls.setItem(`gb:play:${slug}`, JSON.stringify({ ...local, seconds: seconds + (local.unsent || 0) }));
  }
  for (const v of me.votes) {
    votes[`${v.a}|${v.b}`] = v.winner;
    shown.add(v.a);
    shown.add(v.b);
  }
  told = true;
  if (me.checked) checked();
  if (!me.cloud) { ls.removeItem('gb:code'); return; }
  if (!ls.getItem('gb:code')) return;

  cloudSaves = me.saves;
  conflicts = [];
  for (const s of me.saves) {
    const was = synced(s.game);
    if (was && s.at <= was.at) continue; // the cloud has nothing newer
    const { data, at } = await call('/load', { id, game: s.game });
    const text = await unpack(data);
    const local = read(s.game);
    if (local && digest(local) === digest(text)) mark(s.game, local, at);
    else if (!local || (was && digest(local) === was.hash)) restore(s.game, text, at); // nothing here to lose
    else conflicts.push({ game: s.game, text, at });
  }
  // What this device has that the cloud doesn't.
  for (const g of every) if (!conflicts.some((c) => c.game === g.slug)) await upload(api, id, g.slug, false).catch(() => {});
}

// Something that takes a moment, most of all a request to the data service. While it runs, the
// button that began it says so and takes no second press (doer), so that the page doesn't look stuck.
const busy = new Set(); // the names of what is running
async function act(name, run, failed, where = 'cloud') {
  if (busy.has(name)) return;
  notice[where] = '';
  busy.add(name);
  draw();
  try {
    await run();
  } catch (e) {
    notice[where] = failed(e);
  }
  busy.delete(name);
  draw();
}
// The button of such a thing: its label, and what it says while the thing runs. With held, it also
// takes no press while that other thing runs (two buttons for one question).
function doer(name, label, during, props, held) {
  const on = busy.has(name);
  return h('button', {
    type: 'button', ...props,
    className: `${props.className || ''}${on ? ' busy' : ''}`,
    disabled: on || busy.has(held),
    ariaBusy: String(on),
  }, on ? during : label);
}

const getCode = () => act('code', async () => {
  const { code } = await call('/code', { id: person(), check: await human('code') });
  ls.setItem('gb:code', code);
  checked();
  await sync();
}, (e) => (unchecked(e) ? NO_CHECK : 'A code couldn\'t be made just now. Try again in a moment.'));

const useCode = (text) => act('link', async () => {
  const { id } = await call('/link', { id: person(), code: text });
  ls.setItem('gb:id', id);
  ls.setItem('gb:code', tidy(text));
  await sync();
}, (e) => (e.message === 'unknown-code' ? 'That code isn\'t known. Check the four words and try again.' : 'That didn\'t work just now. Try again in a moment.'));

const settle = (c, useCloud) => act(`settle:${c.game}:${useCloud ? 'cloud' : 'device'}`, async () => {
  if (useCloud) restore(c.game, c.text, c.at);
  else await upload(api, person(), c.game, false);
  conflicts = conflicts.filter((x) => x !== c);
}, again);

const forget = () => window.confirm('Delete your play time, votes and cloud saves? The saved games on this device stay.') && act('forget', async () => {
  await call('/forget', { id: person() });
  for (const key of Object.keys(ls)) if (/^gb:(id|code|checked|badges|play:|saved:)/.test(key)) ls.removeItem(key);
  Object.keys(votes).forEach((k) => delete votes[k]);
  cast.clear();
  cloudSaves = [];
  conflicts = [];
}, again);

// The code that carries saves, play time and votes to another device.
function cloudPanel() {
  const code = ls.getItem('gb:code');
  const input = h('input', {
    type: 'text', name: 'code', value: draft, placeholder: 'four-word-code', autocomplete: 'off', autocapitalize: 'none', spellcheck: false,
    ariaLabel: 'Your code', oninput: () => { draft = input.value; },
  });
  const copy = () => navigator.clipboard.writeText(code).then(() => { notice.cloud = 'Copied.'; }, () => {}).then(draw);
  return h('div', { className: 'panel' },
    h('h3', {}, 'Continue play on another device'),
    code
      ? [
        h('div', { className: 'row' }, h('span', { className: 'code' }, code), h('button', { type: 'button', onclick: copy }, 'Copy')),
        h('p', {}, 'Enter this code on another device to carry on there with your saved games, play time and votes. Anyone who has the code can do the same, so keep it to yourself.'),
        conflicts.map((c) => h('div', { className: 'row' },
          h('p', {}, `${title(c.game)}: this device and the cloud (${when(c.at)}) have different saves.`),
          doer(`settle:${c.game}:cloud`, 'Use the cloud save', 'Getting the cloud save…', { onclick: () => settle(c, true) }, `settle:${c.game}:device`),
          doer(`settle:${c.game}:device`, 'Keep this device\'s', 'Sending this device\'s…', { onclick: () => settle(c, false) }, `settle:${c.game}:cloud`))),
        cloudSaves.length ? h('p', {}, 'In the cloud: ', cloudSaves.map((s) => `${title(s.game)} (${when(s.at)})`).join(', '), '.') : null,
      ]
      : [
        h('p', {}, 'A code carries your saved games, play time and votes to any other device.'),
        h('div', { className: 'row' }, doer('code', 'Get a code', 'Getting a code…', { onclick: getCode }, 'link')),
        h('form', { className: 'row', onsubmit: (e) => { e.preventDefault(); if (tidy(input.value)) useCode(input.value); } },
          input, doer('link', 'Use my code', 'Looking for the code…', { type: 'submit' }, 'code')),
      ],
    notice.cloud ? h('p', { role: 'status' }, notice.cloud) : null);
}

// ---------------------------------------------------------------- what is kept on this device

const chars = (key) => key.length + (ls.getItem(key) || '').length;

// What a game keeps here: its own local storage entries, and the save that a cloud save replaced.
function kept(slug) {
  const names = json(`gb:keys:${slug}`, []).filter((k) => ls.getItem(k) !== null);
  const backup = ls.getItem(`gb:backup:${slug}`) !== null;
  return { names, size: names.reduce((n, k) => n + chars(k), 0) + (backup ? chars(`gb:backup:${slug}`) : 0) };
}

// Asks the browser: the space the site uses, and how many offline copies of games (caches) there are.
async function measure() {
  try {
    const [estimate, names] = await Promise.all([navigator.storage.estimate(), caches.keys()]);
    used = { bytes: estimate.usage || 0, copies: names.length };
  } catch (e) {
    used = null;
  }
}

const again = () => 'That didn\'t work just now. Try again in a moment.';

const removeSave = (g) => {
  const cloudToo = api && ls.getItem('gb:code');
  if (!window.confirm(`Delete your saved game of ${g.title}${cloudToo ? ', on this device and in the cloud' : ''}? You can't get it back.`)) return;
  act(`unsave:${g.slug}`, () => unsave(g, cloudToo), again, 'saves');
};
async function unsave(g, cloudToo) {
  if (cloudToo) {
    await call('/unsave', { id: person(), game: g.slug }); // first, or the next visit would bring the save back
    cloudSaves = cloudSaves.filter((s) => s.game !== g.slug);
    conflicts = conflicts.filter((c) => c.game !== g.slug);
  }
  for (const k of kept(g.slug).names) ls.removeItem(k);
  for (const k of ['keys', 'backup', 'saved']) ls.removeItem(`gb:${k}:${g.slug}`);
  await measure();
}

const removeCopies = () => act('copies', async () => {
  for (const name of await caches.keys()) await caches.delete(name);
  await measure();
}, again, 'saves');

// The saved games on this device, or null if there is nothing here.
function devicePanel() {
  const rows = every.map((g) => ({ g, size: kept(g.slug).size })).filter((x) => x.size);
  const copies = used && used.copies;
  if (!rows.length && !copies) return null;
  const all = Object.keys(ls).reduce((n, k) => n + chars(k), 0);
  return h('div', { className: 'panel' },
    h('h3', {}, 'On this device'),
    rows.length
      ? h('ul', { className: 'saves' }, rows.map(({ g, size: n }) => h('li', {},
        h('span', {}, g.title), h('span', { className: 'n' }, size(n)),
        doer(`unsave:${g.slug}`, 'Delete', 'Deleting…', { onclick: () => removeSave(g) }))))
      : h('p', {}, 'No saved games.'),
    meter(all / 5e6),
    h('p', {}, `${size(all)} of about 5 MB for saved games is in use.`,
      copies ? ` With the offline copies of the games, this site uses ${size(used.bytes)}.` : ''),
    copies ? h('p', {},
      doer('copies', 'Remove the offline copies', 'Removing the offline copies…', { className: 'quiet', onclick: removeCopies }),
      '. Your saved games stay, and a game makes its copy again when you play it.') : null,
    notice.saves ? h('p', { role: 'status' }, notice.saves) : null);
}

function yours() {
  const panels = [api ? cloudPanel() : null, devicePanel()].filter(Boolean);
  return panels.length ? [h('div', { className: 'bar' }, h('h2', {}, 'Your saved games')), h('div', { className: 'panels' }, panels)] : [];
}

// ---------------------------------------------------------------- the page

function section(id, content) {
  const el = $(id);
  fill(el, content.flat(Infinity).filter((c) => c != null && c !== false));
  el.hidden = !el.childNodes.length;
}

function draw() {
  const need = minVote();
  const voted = Object.keys(votes).some(ours);
  genreLinks();
  badges($('badges'), { games: every, votes, played, need, voting: Boolean(api), known: !api || told, plain });
  [games.filter((g) => played(g.slug) >= need).length >= 2, voted, voted || showAll]
    .forEach((done, i) => $('steps').children[i].classList.toggle('done', done));

  // The order by rank can be chosen when the ranking is open and there are votes.
  const ranked = bared() && Boolean(stats) && games.some((g) => points(stats.ratings[g.slug]) >= 0);
  if (!ranked && (order === 'high' || order === 'low')) $('order').value = order = 'random';
  for (const o of $('order').options) if (o.value === 'high' || o.value === 'low') o.disabled = !ranked;
  $('games').replaceChildren(...listed().map(card));
  // Step 2's button opens the ranking before a vote. Once the visitor has voted, it is open for good.
  $('bare').hidden = !api || voted;
  $('bare').textContent = bare ? 'Hide ranking' : 'Show ranking now';
  $('bare').setAttribute('aria-pressed', String(bare));
  $('order').parentNode.hidden = games.length < 2;
  $('reveal').textContent = showAll ? 'Hide them' : 'Show them now';
  $('reveal').setAttribute('aria-pressed', String(showAll));
  details();
  section('yours', yours());
  // The charts are left as they are (with what the visitor is pointing at) unless their numbers changed.
  const now = JSON.stringify([genre, Boolean(stats), games.map((g) => visible(g.slug))]);
  if (now !== board) {
    board = now;
    section('scoreboard', scoreboard({ repo, api, reference: fixed(), fixCost, games, stats, need: time(need), visible, plain }));
    $('jump').hidden = $('scoreboard').hidden;
  }
  if (!api) return;

  ballot();
  section('rank', stats ? ranking() : []);
  $('privacy').replaceChildren(
    `This site keeps a random id in your browser to count play time and votes. It has no account, and never asks for your name or email. Visits are counted without cookies. ${check ? 'Your first visit, a vote or a new cloud save code runs a Cloudflare check that you are a person. ' : ''}`,
    ls.getItem('gb:id') ? doer('forget', 'Delete my play time, votes and cloud saves', 'Deleting your play time, votes and cloud saves…', { className: 'quiet', onclick: forget }) : '');
  $('privacy').hidden = false;
}

// Light or dark: what the visitor chose, else what their device asks for.
const dark = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')) === 'dark';
// Each of the two buttons shows a glyph for what a press gives. On the styled page that is the glyph
// alone, with its name for a screen reader; on the plain page it is the glyph and the word.
const CHOICES = {
  light: ['☀\uFE0E', 'Light', 'Light colours'], // FE0E: the sun as text, not as a colour emoji
  dark: ['☾', 'Dark', 'Dark colours'],
  style: ['✦', 'Style', 'The page with its styles, pictures and charts'],
  plain: ['¶', 'Plain', 'The plain page'],
};
function offer(button, choice) {
  const [glyph, word, name] = CHOICES[choice];
  if (plain) {
    button.replaceChildren(h('span', { ariaHidden: 'true' }, glyph), ` ${word}`);
    button.removeAttribute('aria-label');
  } else {
    button.textContent = glyph;
    button.ariaLabel = name;
  }
}
const themed = () => offer($('theme'), dark() ? 'light' : 'dark');
$('theme').addEventListener('click', () => {
  const next = dark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next; // for the plain page: the browser's own light or dark
  try { ls.setItem('gb:theme', next); } catch (e) { /* not kept */ }
  themed();
});
themed();
// The plain page and back: the page loads again, without ?plain in the address so that the choice holds.
offer($('plain'), plain ? 'style' : 'plain');
if (plain) $('plain').title = CHOICES.style[2];
$('plain').addEventListener('click', () => {
  try { ls.setItem('gb:plain', plain ? '' : '1'); } catch (e) { /* not kept */ }
  location.replace(location.pathname + location.hash);
});

$('reveal').addEventListener('click', () => { showAll = !showAll; draw(); });
// The ranking, now: the page also goes to its table.
$('bare').addEventListener('click', () => { bare = !bare; draw(); if (bare) $('rank').scrollIntoView(); });
$('order').addEventListener('change', () => { order = $('order').value; draw(); });
$('detail').addEventListener('click', (e) => { if (e.target === $('detail')) $('detail').close(); }); // a click beside the window
$('detail').addEventListener('close', () => {
  open = null;
  swaps = null;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
});
window.addEventListener('hashchange', route);

try {
  const res = await fetch('data.json');
  if (!res.ok) throw new Error(res.status);
  ({ repo, api, check, genres, fixCost = 0, games: every } = await res.json());
  shuffle(every);
  show(new URLSearchParams(location.search).get('genre') || ls.getItem('gb:genre'));
  $('source').href = `https://github.com/${repo}`;
  draw();
  route();
  measure().then(draw);
} catch (e) {
  $('reveal').hidden = true;
  $('bare').hidden = true;
  $('error').hidden = false;
}

// The numbers arrive after the games are on the page; without them the page still works.
if (api) {
  await Promise.allSettled([
    call('/stats').then((s) => { stats = s; }),
    sync(),
  ]);
  known = true;
  draw();
  visit();
}

// Back on the page after a game, by the browser's back button (which can bring the page back as it
// was left) or from another tab: the play time since then, and the badges with it.
let asked = Date.now(); // when the data service was last asked
async function back() {
  if (!every.length) return;
  if (api && Date.now() - asked > 10_000 && !busy.size) {
    asked = Date.now();
    await sync().catch(() => {});
  }
  draw();
}
addEventListener('pageshow', (e) => { if (e.persisted) back(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') back(); });
// The address #scoreboard, when the scoreboard wasn't on the page yet as it loaded.
if (location.hash === '#scoreboard') $('scoreboard').scrollIntoView();
