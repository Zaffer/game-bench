// The rank page. Lists the games in data.json (written by tools/build.js), in a random order and
// without the model that made each one. With a data service (data.json's api, see worker/) it also
// shows how much each game is played, takes votes between pairs of games, ranks the games by those
// votes, and carries saves between devices with a cloud save code.
//
// The model behind a game is shown once the visitor has voted on it, or asks to see them all.
//
// The page, top to bottom: the vote (while there is a pair to vote on), the games, the ranking,
// the scoreboard of the models over time (board.js), the visitor's saves. A game's numbers, play test and maker are in its details window, which
// opens from the address #<slug>.
import { digest, mark, read, restore, synced, unpack, upload } from './save.js';
import { scoreboard } from './board.js';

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
  if (seconds < 60) return 'under a minute';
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
let reference = null; // the game the scores are measured from
let fixCost = 0; // what one fix after completion takes off a play test's score
let games = []; // in the order shown
let stats = null; // from the data service: { minVote, minRank, reference, site, games, ratings }
const votes = {}; // "a|b" (a sorts first) → the game this visitor chose
const shown = new Set(); // games whose model is shown
let showAll = false;
let cloudSaves = []; // this person's saves in the cloud: { game, at }
let conflicts = []; // saves that differ between this device and the cloud: { game, text, at }
let notice = { vote: '', cloud: '', saves: '' };
const seen = new Set(json('gb:seen', [])); // games whose play test score this visitor opened
let used = null; // what the site keeps on this device, from the browser: { bytes, copies }
let open = null; // the game whose details window is open
let wide = false; // the ranking shows all its numbers
let draft = ''; // what the visitor typed in the code field, kept while the page is drawn again
let order = 'random'; // how the games are listed: random, high, low, newest or oldest
let board = null; // what the scoreboard was last drawn from, so that it is drawn again only when that changes

const title = (slug) => games.find((g) => g.slug === slug)?.title || slug;
const played = (slug) => json(`gb:play:${slug}`, {}).seconds || 0;
const minVote = () => (stats ? stats.minVote : 300);
const pairKey = (x, y) => [x, y].sort().join('|');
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
let turnstile = null;
function human(action) {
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
    const asks = new ResizeObserver(() => { if (slot.offsetHeight) slot.scrollIntoView({ block: 'nearest' }); });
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

// ---------------------------------------------------------------- the games

const picture = (g) => (plain ? null : g.screens[0] || g.shot); // the game's own picture, else its first screen from the start test
const meter = (share) => h('div', { className: 'meter' }, h('span', { style: `width:${Math.max(0, Math.min(100, 100 * share))}%` }));

// How far this visitor is towards a vote on the game. Nothing until they have played it.
function progress(slug) {
  const mine = played(slug);
  const need = minVote();
  if (mine < 10) return null;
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
      g.built.seconds >= 60 ? h('li', { title: 'From the start of the model to its last commit.' }, `built in ${span(g.built.seconds)}`) : null,
      h('li', {}, count(g.built.commits, 'commit')),
      g.later ? h('li', { title: 'Changes that were asked for after the first attempt.' }, `then ${count(g.later.commits, 'commit')} of later edits, to ${day(g.later.date)}`) : null,
      h('li', {}, count(g.lines, 'line'), ' of code'),
      h('li', {}, size(g.bytes)),
      h('li', {}, h('a', { href: `${at}/tree/${g.commit}` }, 'Source')),
      h('li', {}, h('a', { href: `${at}/blob/${g.commit}/MEMO.md` }, `Prompt ${g.prompt}`))));
}

function details() {
  const box = $('detail');
  if (!open) {
    if (box.open) box.close();
    return;
  }
  const g = open;
  const pics = g.screens.length ? g.screens : [g.shot].filter(Boolean);
  box.replaceChildren(...[
    h('button', { type: 'button', className: 'close', ariaLabel: 'Close', onclick: () => box.close() }, '×'),
    h('div', { className: 'scroller' },
      pics.length && !plain ? h('div', { className: 'shots' }, pics.map((src) => h('img', { src, alt: '' }))) : null,
      h('div', { className: 'sheet' },
      h('div', { className: 'head' },
        h('div', {}, h('h2', {}, g.title), g.tagline ? h('p', {}, g.tagline) : null),
        h('a', { className: 'button primary', href: `${g.slug}/` }, 'Play')),
      progress(g.slug),
      g.start && !g.start.ok ? h('p', { className: 'warn', title: g.start.errors.join('\n') }, 'This game had script errors when it was tested, and may not work.') : null,
      numbers(g),
        playtest(g),
        maker(g),
        pics.length && plain ? block('Pictures', h('p', {}, pics.map((src, i) => [i ? ', ' : '', h('a', { href: src }, `Picture ${i + 1}`)]))) : null)),
  ].filter(Boolean));
  if (!box.open) box.showModal();
}

// The details window follows the address: #<slug> opens that game's, anything else closes it.
function route() {
  const slug = decodeURIComponent(location.hash.slice(1));
  open = games.find((g) => g.slug === slug) || null;
  details();
}

// ---------------------------------------------------------------- voting

async function choose(winner, loser) {
  notice.vote = '';
  try {
    await call('/vote', { id: person(), winner, loser, check: await human('vote') });
    votes[pairKey(winner, loser)] = winner;
    shown.add(winner);
    shown.add(loser);
  } catch (e) {
    if (e.message === 'play-more') notice.vote = 'Not all of your play time has been counted yet. Play a little more, then try again.';
    else if (unchecked(e)) notice.vote = NO_CHECK;
    else notice.vote = 'That vote didn\'t go through. Try again in a moment.';
  }
  draw();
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
  const voted = ([x, y]) => Boolean(votes[pairKey(x.slug, y.slug)]);
  return ready.sort((p, q) => voted(p) - voted(q));
}

function voting() {
  const ready = pairs();
  if (!ready.length) return [];
  const pick = (g, other, chosen) => h('button', {
    type: 'button',
    className: `pick${chosen === g.slug ? ' chosen' : ''}`,
    ariaPressed: String(chosen === g.slug),
    onclick: () => choose(g.slug, other.slug),
  },
    picture(g) ? h('img', { src: picture(g), alt: '' }) : null,
    h('strong', {}, g.title),
    h('span', {}, chosen ? `${chosen === g.slug ? '✓ ' : ''}${g.model}` : 'Choose this game'));
  const pending = ready.some(([x, y]) => !votes[pairKey(x.slug, y.slug)]);
  return [
    h('div', { className: 'bar' }, h('h2', {}, pending ? 'Which is the better game?' : 'Your votes')),
    h('ul', { className: 'pairs' }, ready.map(([x, y]) => {
      const chosen = votes[pairKey(x.slug, y.slug)];
      return h('li', {}, pick(x, y, chosen), 'or', pick(y, x, chosen));
    })),
    h('p', { className: 'note', role: 'status' },
      notice.vote || (pending ? 'Your choice shows you which model made each game. You can change it later.' : 'You can change a vote at any time.')),
  ];
}

// ---------------------------------------------------------------- the ranking

// A game has a score when votes join it to the reference game, and a place when it has enough votes.
const points = (r) => (r && r.score != null ? r.score : -1);
const place = (r) => (r && r.ranked ? r.place : Infinity);

function ranking() {
  const rows = games
    .map((g) => ({ g, s: stats.games[g.slug], r: stats.ratings[g.slug] }))
    .filter((x) => x.s || x.r || x.g.test)
    .sort((x, y) => place(x.r) - place(y.r) || points(y.r) - points(x.r) || (y.s ? y.s.players : 0) - (x.s ? x.s.players : 0));
  if (!rows.length) return [];
  const need = minVote();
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
  const base = stats.reference && 'the first game';
  const all = stats.site;
  return [
    h('div', { className: 'bar' },
      h('h2', {}, 'Ranking'),
      rows.some((row) => row.s) ? h('button', { type: 'button', className: 'quiet', ariaPressed: String(wide), onclick: () => { wide = !wide; draw(); } }, wide ? 'Fewer numbers' : 'All numbers') : null),
    h('div', { className: 'scroll' },
      h('table', { className: wide ? 'wide' : '' },
        h('thead', {}, h('tr', {},
          ranked ? h('th', {}) : null, h('th', {}, 'Game'), h('th', {}, 'Made by'),
          columns.map((c) => h('th', { className: kind(c) }, c.name)))),
        h('tbody', {}, rows.map((row) => h('tr', {},
          ranked ? h('td', { className: 'place' }, row.r && row.r.ranked ? String(row.r.place) : '') : null,
          h('th', { scope: 'row' }, h('a', { href: `#${row.g.slug}` }, row.g.title)),
          h('td', { className: `model${visible(row.g.slug) ? ' known' : ''}` }, visible(row.g.slug) ? row.g.model : 'hidden'),
          columns.map((c) => h('td', { className: kind(c) }, c.value(row) || ''))))))),
    voted ? null : h('p', { className: 'note' }, `No votes yet. Play two games for ${time(need)} each, and yours is the first.`),
    stats.minRank && voted ? h('p', { className: 'note' }, `A game gets a place when it has ${num(stats.minRank)} votes.`) : null,
    all && all.players ? h('p', { className: 'note' },
      `${count(all.players, 'player')} in all, ${num(all.day)} in the last 24 hours and ${num(all.month)} in the last 30 days. Together they played for ${time(all.seconds)}.`) : null,
    h('details', {},
      h('summary', {}, 'How the ranking works'),
      h('p', {}, `The score comes from the votes: ${base ? `${base} is the reference, with 1500 for good` : '1500 is the middle'}, and a game 400 points above another is chosen over it 10 times in 11. Only votes by people who played both games for ${time(need)} count.`),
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
  if (!id) return;
  // Play time the games couldn't send as they were left (see tracker.js).
  for (const g of games) {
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
  for (const g of games) if (!conflicts.some((c) => c.game === g.slug)) await upload(api, id, g.slug, false).catch(() => {});
}

async function act(run, failed, where = 'cloud') {
  notice[where] = '';
  try {
    await run();
  } catch (e) {
    notice[where] = failed(e);
  }
  draw();
}

const getCode = () => act(async () => {
  const { code } = await call('/code', { id: person(), check: await human('code') });
  ls.setItem('gb:code', code);
  await sync();
}, (e) => (unchecked(e) ? NO_CHECK : 'A code couldn\'t be made just now. Try again in a moment.'));

const useCode = (text) => act(async () => {
  const { id } = await call('/link', { id: person(), code: text });
  ls.setItem('gb:id', id);
  ls.setItem('gb:code', tidy(text));
  await sync();
}, (e) => (e.message === 'unknown-code' ? 'That code isn\'t known. Check the four words and try again.' : 'That didn\'t work just now. Try again in a moment.'));

const settle = (c, useCloud) => act(async () => {
  if (useCloud) restore(c.game, c.text, c.at);
  else await upload(api, person(), c.game, false);
  conflicts = conflicts.filter((x) => x !== c);
}, again);

const forget = () => act(async () => {
  if (!window.confirm('Delete your play time, votes and cloud saves? The saved games on this device stay.')) return;
  await call('/forget', { id: person() });
  for (const key of Object.keys(ls)) if (/^gb:(id|code|play:|saved:)/.test(key)) ls.removeItem(key);
  Object.keys(votes).forEach((k) => delete votes[k]);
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
    h('h3', {}, 'Play on another device'),
    code
      ? [
        h('div', { className: 'row' }, h('span', { className: 'code' }, code), h('button', { type: 'button', onclick: copy }, 'Copy')),
        h('p', {}, 'Enter this code on another device to carry on there with your saved games, play time and votes. Anyone who has the code can do the same, so keep it to yourself.'),
        conflicts.map((c) => h('div', { className: 'row' },
          h('p', {}, `${title(c.game)}: this device and the cloud (${when(c.at)}) have different saves.`),
          h('button', { type: 'button', onclick: () => settle(c, true) }, 'Use the cloud save'),
          h('button', { type: 'button', onclick: () => settle(c, false) }, 'Keep this device\'s'))),
        cloudSaves.length ? h('p', {}, 'In the cloud: ', cloudSaves.map((s) => `${title(s.game)} (${when(s.at)})`).join(', '), '.') : null,
      ]
      : [
        h('p', {}, 'A code carries your saved games, play time and votes to any other device.'),
        h('div', { className: 'row' }, h('button', { type: 'button', onclick: getCode }, 'Get a code')),
        h('form', { className: 'row', onsubmit: (e) => { e.preventDefault(); if (tidy(input.value)) useCode(input.value); } },
          input, h('button', { type: 'submit' }, 'Use my code')),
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

const removeSave = (g) => act(async () => {
  const cloudToo = api && ls.getItem('gb:code');
  if (!window.confirm(`Delete your saved game of ${g.title}${cloudToo ? ', on this device and in the cloud' : ''}? You can't get it back.`)) return;
  if (cloudToo) {
    await call('/unsave', { id: person(), game: g.slug }); // first, or the next visit would bring the save back
    cloudSaves = cloudSaves.filter((s) => s.game !== g.slug);
    conflicts = conflicts.filter((c) => c.game !== g.slug);
  }
  for (const k of kept(g.slug).names) ls.removeItem(k);
  for (const k of ['keys', 'backup', 'saved']) ls.removeItem(`gb:${k}:${g.slug}`);
  await measure();
}, again, 'saves');

const removeCopies = () => act(async () => {
  for (const name of await caches.keys()) await caches.delete(name);
  await measure();
}, again, 'saves');

// The saved games on this device, or null if there is nothing here.
function devicePanel() {
  const rows = games.map((g) => ({ g, size: kept(g.slug).size })).filter((x) => x.size);
  const copies = used && used.copies;
  if (!rows.length && !copies) return null;
  const all = Object.keys(ls).reduce((n, k) => n + chars(k), 0);
  return h('div', { className: 'panel' },
    h('h3', {}, 'On this device'),
    rows.length
      ? h('ul', { className: 'saves' }, rows.map(({ g, size: n }) => h('li', {},
        h('span', {}, g.title), h('span', { className: 'n' }, size(n)),
        h('button', { type: 'button', onclick: () => removeSave(g) }, 'Delete'))))
      : h('p', {}, 'No saved games.'),
    meter(all / 5e6),
    h('p', {}, `${size(all)} of about 5 MB for saved games is in use.`,
      copies ? ` With the offline copies of the games, this site uses ${size(used.bytes)}.` : ''),
    copies ? h('p', {},
      h('button', { type: 'button', className: 'quiet', onclick: removeCopies }, 'Remove the offline copies'),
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
  el.replaceChildren(...content.flat(Infinity).filter((c) => c != null && c !== false));
  el.hidden = !el.childNodes.length;
}

function draw() {
  const need = minVote();
  const ready = pairs();
  const voted = Object.keys(votes).length > 0;
  $('need').textContent = time(need);
  [games.filter((g) => played(g.slug) >= need).length >= 2, voted, voted || showAll]
    .forEach((done, i) => $('steps').children[i].classList.toggle('done', done));

  $('games').replaceChildren(...listed().map(card));
  // The order by rank can be chosen once there are votes.
  const ranked = Boolean(stats) && games.some((g) => points(stats.ratings[g.slug]) >= 0);
  for (const o of $('order').options) if (o.value === 'high' || o.value === 'low') o.disabled = !ranked;
  $('order').parentNode.hidden = games.length < 2;
  $('reveal').textContent = showAll ? 'Hide them' : 'Show them now';
  $('reveal').setAttribute('aria-pressed', String(showAll));
  details();
  section('yours', yours());
  // The charts are left as they are (with what the visitor is pointing at) unless their numbers changed.
  const now = JSON.stringify([Boolean(stats), games.map((g) => visible(g.slug))]);
  if (now !== board) {
    board = now;
    section('scoreboard', scoreboard({ repo, api, reference, fixCost, games, stats, visible, plain }));
    $('jump').hidden = $('scoreboard').hidden;
  }
  if (!api) return;

  // A vote that is waiting goes above the games; votes already made go below them.
  const pending = ready.some(([x, y]) => !votes[pairKey(x.slug, y.slug)]);
  $('vote').parentNode.insertBefore($('vote'), pending ? $('play') : $('rank'));
  section('vote', voting());
  section('rank', stats ? ranking() : []);
  $('privacy').replaceChildren(
    `This site keeps a random id in your browser to count play time and votes. It has no account, and never asks for your name or email. Visits are counted without cookies. ${check ? 'A vote or a new cloud save code runs a Cloudflare check that you are a person. ' : ''}`,
    ls.getItem('gb:id') ? h('button', { type: 'button', className: 'quiet', onclick: forget }, 'Delete my play time, votes and cloud saves') : '');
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
$('order').addEventListener('change', () => { order = $('order').value; draw(); });
$('detail').addEventListener('click', (e) => { if (e.target === $('detail')) $('detail').close(); }); // a click beside the window
$('detail').addEventListener('close', () => {
  open = null;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
});
window.addEventListener('hashchange', route);

try {
  const res = await fetch('data.json');
  if (!res.ok) throw new Error(res.status);
  ({ repo, api, check, reference, fixCost = 0, games } = await res.json());
  shuffle(games);
  $('source').href = `https://github.com/${repo}`;
  draw();
  route();
  measure().then(draw);
} catch (e) {
  $('reveal').hidden = true;
  $('error').hidden = false;
}

// The numbers arrive after the games are on the page; without them the page still works.
if (api) {
  await Promise.allSettled([
    call('/stats').then((s) => { stats = s; }),
    sync(),
  ]);
  draw();
}
// The address #scoreboard, when the scoreboard wasn't on the page yet as it loaded.
if (location.hash === '#scoreboard') $('scoreboard').scrollIntoView();
