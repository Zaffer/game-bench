// The rank page. Lists the games in data.json (written by tools/build.js), in a random order and
// without the model that made each one. With a data service (data.json's api, see worker/) it also
// shows how much each game is played, takes votes between pairs of games, ranks the games by those
// votes, and carries saves between devices with a cloud save code.
//
// The model behind a game is shown once the visitor has voted on it, or asks to see them all.
import { digest, mark, read, restore, synced, unpack, upload } from './save.js';

const ls = localStorage;
const json = (key, fallback) => { try { return JSON.parse(ls.getItem(key)) ?? fallback; } catch (e) { return fallback; } };

function h(tag, props, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}
const $ = (id) => document.getElementById(id);

const count = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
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
let games = []; // in the order shown
let stats = null; // from the data service: { minVote, games, ratings }
const votes = {}; // "a|b" (a sorts first) → the game this visitor chose
const shown = new Set(); // games whose model is shown
let showAll = false;
let cloudSaves = []; // this person's saves in the cloud: { game, at }
let conflicts = []; // saves that differ between this device and the cloud: { game, text, at }
let notice = { vote: '', cloud: '', saves: '' };
const seen = new Set(json('gb:seen', [])); // games whose play test score this visitor opened
let used = null; // what the site keeps on this device, from the browser: { bytes, copies }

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

// ---------------------------------------------------------------- the games

// Who made the game, and how big the work was.
function made(g) {
  const at = `https://github.com/${repo}`;
  return h('div', { className: 'made' },
    h('strong', {}, g.model),
    h('ul', {},
      h('li', {}, day(g.built.date)),
      h('li', { title: 'From the first commit to the last. The work before the first commit is not counted.' },
        g.built.seconds >= 60 ? `${count(g.built.commits, 'commit')} over ${span(g.built.seconds)}` : count(g.built.commits, 'commit')),
      g.later ? h('li', { title: 'Changes that were asked for after the first attempt.' }, `then ${count(g.later.commits, 'commit')} of later edits, to ${day(g.later.date)}`) : null,
      h('li', {}, count(g.lines, 'line'), ' of code'),
      h('li', {}, size(g.bytes)),
      h('li', {}, h('a', { href: `${at}/tree/${g.commit}` }, 'Source')),
      h('li', {}, h('a', { href: `${at}/blob/${g.commit}/MEMO.md` }, `Prompt ${g.prompt}`))));
}

// What the play test found (playtests/ in the repo): a model played the game and gave it scores.
// Closed until the visitor opens it, so that they can play the game first.
function look(slug, open) {
  if (open) seen.add(slug); else seen.delete(slug);
  ls.setItem('gb:seen', JSON.stringify([...seen]));
}

function tested(g) {
  const t = g.test;
  return h('details', {
    className: 'test',
    open: seen.has(g.slug),
    ontoggle: (e) => { look(g.slug, e.target.open); if (api) section('rank', stats ? ranking() : []); },
  },
    h('summary', {}, 'AI play test ', h('span', {}, 'Play first, then open this for the score.')),
    h('p', { className: 'score' }, `${t.score.toFixed(1)} of 10`),
    h('p', {}, t.summary),
    h('ul', {}, t.scores.map(([name, n]) => h('li', {}, name, h('span', {}, String(n))))),
    t.faults && t.faults.length ? h('p', {}, 'Faults found: ', t.faults.join(' ')) : null,
    h('p', {}, `An AI model (${t.by}) played this game on ${day(t.date)}. ${t.progress} It did not know which model made the game.`,
      t.untested ? ` Not tested: ${t.untested}` : ''));
}

function card(g) {
  const shot = g.screens[0] || g.shot; // the game's own picture, else its first screen from the start test
  const s = stats && stats.games[g.slug];
  const mine = played(g.slug);
  return h('article', { className: 'game' },
    h('div', { className: 'art' },
      shot || g.icon ? h('img', { src: shot || g.icon, className: shot ? '' : 'icon', alt: '', loading: 'lazy' }) : null),
    h('div', { className: 'body' },
      h('h3', {}, g.title),
      g.tagline ? h('p', { className: 'tagline' }, g.tagline) : null,
      s ? h('p', { className: 'numbers' }, `${count(s.players, 'player')}, half of them for ${time(s.median)} or more`) : null,
      mine >= 10 ? h('p', { className: 'numbers' }, `You played ${time(mine)}`) : null,
      g.start && !g.start.ok ? h('p', { className: 'numbers', title: g.start.errors.join('\n') }, 'This game had script errors when it was tested, and may not work.') : null,
      g.test ? tested(g) : null,
      h('a', { className: 'play', href: `${g.slug}/` }, 'Play')),
    visible(g.slug) ? made(g) : null);
}

// ---------------------------------------------------------------- voting

async function choose(winner, loser) {
  notice.vote = '';
  try {
    await call('/vote', { id: person(), winner, loser });
    votes[pairKey(winner, loser)] = winner;
    shown.add(winner);
    shown.add(loser);
  } catch (e) {
    notice.vote = e.message === 'play-more'
      ? 'Not all of your play time has been counted yet. Play a little more, then try again.'
      : 'That vote didn\'t go through. Try again in a moment.';
  }
  draw();
}

function voting() {
  const need = minVote();
  const ready = [];
  for (let i = 0; i < games.length; i += 1) {
    for (let j = i + 1; j < games.length; j += 1) {
      if (played(games[i].slug) >= need && played(games[j].slug) >= need) ready.push([games[i], games[j]]);
    }
  }
  const started = games.filter((g) => played(g.slug) >= 10 && played(g.slug) < need);
  const pick = (g, other, chosen) => h('button', {
    type: 'button',
    className: chosen === g.slug ? 'chosen' : '',
    ariaPressed: String(chosen === g.slug),
    onclick: () => choose(g.slug, other.slug),
  }, g.title);
  return [
    h('h2', {}, 'Which is the better game?'),
    ready.length
      ? h('ul', { className: 'pairs' }, ready.map(([x, y]) => {
        const chosen = votes[pairKey(x.slug, y.slug)];
        return h('li', {}, pick(x, y, chosen), h('span', {}, 'or'), pick(y, x, chosen));
      }))
      : h('p', { className: 'note' }, `Play two of the games for ${time(need)} each, then choose between them here. Your choice shows you which model made them.`),
    started.length ? h('p', { className: 'note' }, started.map((g) => `${g.title}: ${time(played(g.slug))} of ${time(need)} played`).join('. '), '.') : null,
    notice.vote ? h('p', { className: 'note', role: 'status' }, notice.vote) : null,
  ];
}

// ---------------------------------------------------------------- the ranking

function ranking() {
  const rows = games
    .map((g) => ({ g, s: stats.games[g.slug], r: stats.ratings[g.slug] }))
    .filter((x) => x.s || x.r || x.g.test)
    .sort((x, y) => (y.r ? y.r.score : -1) - (x.r ? x.r.score : -1) || (y.s ? y.s.players : 0) - (x.s ? x.s.players : 0));
  if (!rows.length) return [];
  const need = minVote();
  const cell = (text, numeric) => h('td', { className: numeric ? 'n' : '' }, text ?? '');
  const all = stats.site;
  return [
    h('h2', {}, 'Ranking'),
    all && all.players ? h('p', {}, `${count(all.players, 'player')} in all: ${all.day.toLocaleString('en')} in the last 24 hours and ${all.month.toLocaleString('en')} in the last 30 days. Together they played for ${time(all.seconds)}.`) : null,
    h('div', { className: 'scroll' },
      h('table', {},
        h('thead', {}, h('tr', {},
          h('th', {}, 'Game'), h('th', {}, 'Made by'), h('th', { className: 'n' }, 'Score'), h('th', { className: 'n' }, 'Votes'),
          h('th', { className: 'n' }, 'Players'), h('th', { className: 'n' }, 'Last 24 hours'), h('th', { className: 'n' }, 'Last 30 days'),
          h('th', { className: 'n' }, 'Total play'), h('th', { className: 'n' }, 'Typical play'),
          h('th', { className: 'n' }, `Played ${time(need)}+`), h('th', { className: 'n' }, 'Came back'),
          h('th', { className: 'n' }, 'Play test'))),
        h('tbody', {}, rows.map(({ g, s, r }) => h('tr', {},
          h('th', { scope: 'row' }, g.title),
          cell(visible(g.slug) ? g.model : 'hidden'),
          cell(r ? r.score.toLocaleString('en') : '', true),
          cell(r ? r.votes.toLocaleString('en') : '', true),
          cell(s ? s.players.toLocaleString('en') : '', true),
          cell(s ? (s.day ?? 0).toLocaleString('en') : '', true),
          cell(s ? (s.month ?? 0).toLocaleString('en') : '', true),
          cell(s ? time(s.seconds) : '', true),
          cell(s ? time(s.median) : '', true),
          cell(s ? share(s.reach[need] ?? 0, s.players) : '', true),
          cell(s ? share(s.back, s.players) : '', true),
          cell(!g.test ? '' : seen.has(g.slug) ? g.test.score.toFixed(1)
            : h('button', { type: 'button', className: 'plain', title: 'Play the game first, if you can', onclick: () => { look(g.slug, true); draw(); } }, 'show'), true)))))),
    h('p', { className: 'note' },
      `The score comes from the votes: 1500 is the middle, and a game 400 points above another is chosen over it 10 times in 11. Only votes by people who played both games for ${time(need)} count. "Came back" is the share of players who played on more than one day. "Typical play" is the play time that half of the players reached. "Play test" is the score out of 10 that an AI model gave the game after it played it; the votes do not use it.`),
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
  const me = await call(`/me?id=${encodeURIComponent(id)}`);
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
    const { data, at } = await call(`/save?id=${encodeURIComponent(id)}&game=${encodeURIComponent(s.game)}`);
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
  const { code } = await call('/code', { id: person() });
  ls.setItem('gb:code', code);
  await sync();
}, () => 'A code couldn\'t be made just now. Try again in a moment.');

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
}, () => 'That didn\'t work just now. Try again in a moment.');

function cloud() {
  const code = ls.getItem('gb:code');
  const input = h('input', { type: 'text', name: 'code', placeholder: 'four-word-code', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, ariaLabel: 'Your code' });
  return [
    h('h2', {}, 'Play on another device'),
    code
      ? [
        h('p', {}, 'Your code is ', h('strong', { className: 'code' }, code), '. Enter it on another device to carry on there with your saved games, play time and votes. Anyone who has the code can do the same, so keep it to yourself.'),
        conflicts.map((c) => h('p', { className: 'conflict' },
          `${title(c.game)}: this device and the cloud (${when(c.at)}) have different saves. `,
          h('button', { type: 'button', onclick: () => settle(c, true) }, 'Use the cloud save'), ' ',
          h('button', { type: 'button', onclick: () => settle(c, false) }, 'Keep this device\'s'))),
        cloudSaves.length ? h('p', { className: 'note' }, 'In the cloud: ', cloudSaves.map((s) => `${title(s.game)} (${when(s.at)})`).join(', '), '.') : null,
      ]
      : [
        h('p', {}, 'A code carries your saved games, play time and votes to any other device.'),
        h('div', { className: 'row' },
          h('button', { type: 'button', onclick: getCode }, 'Get a code'),
          h('form', { className: 'row', onsubmit: (e) => { e.preventDefault(); if (tidy(input.value)) useCode(input.value); } },
            input, h('button', { type: 'submit' }, 'Use my code'))),
      ],
    notice.cloud ? h('p', { className: 'note', role: 'status' }, notice.cloud) : null,
    ls.getItem('gb:id') ? h('p', { className: 'note' }, h('button', { type: 'button', className: 'plain', onclick: forget }, 'Delete my play time, votes and cloud saves')) : null,
  ];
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

function saves() {
  const rows = games.map((g) => ({ g, size: kept(g.slug).size })).filter((x) => x.size);
  if (!rows.length && !(used && used.copies)) return [];
  const all = Object.keys(ls).reduce((n, k) => n + chars(k), 0);
  return [
    h('h2', {}, 'Saved games on this device'),
    rows.length
      ? h('ul', { className: 'saves' }, rows.map(({ g, size: n }) => h('li', {},
        h('span', {}, g.title), h('span', { className: 'n' }, size(n)),
        h('button', { type: 'button', onclick: () => removeSave(g) }, 'Delete'))))
      : h('p', { className: 'note' }, 'No saved games.'),
    h('p', { className: 'note' }, `The saved games of all the games share about 5 MB, and ${size(all)} of that is in use.`,
      used && used.copies ? ` With the offline copies of the games, this site uses ${size(used.bytes)} on this device.` : ''),
    used && used.copies ? h('p', { className: 'note' },
      h('button', { type: 'button', className: 'plain', onclick: removeCopies }, 'Remove the offline copies of the games'),
      '. Your saved games stay, and a game makes its copy again when you play it.') : null,
    notice.saves ? h('p', { className: 'note', role: 'status' }, notice.saves) : null,
  ];
}

// ---------------------------------------------------------------- the page

function section(id, content) {
  const el = $(id);
  el.replaceChildren(...content.flat(Infinity).filter((c) => c != null && c !== false));
  el.hidden = !el.childNodes.length;
}

function draw() {
  $('games').replaceChildren(...games.map(card));
  $('reveal').textContent = showAll ? 'Hide the models' : 'Show which model made each game';
  $('reveal').setAttribute('aria-pressed', String(showAll));
  section('saves', saves());
  if (!api) return;
  section('vote', games.length > 1 ? voting() : []);
  section('rank', stats ? ranking() : []);
  section('cloud', cloud());
  $('privacy').hidden = false;
}

$('reveal').addEventListener('click', () => { showAll = !showAll; draw(); });

try {
  const res = await fetch('data.json');
  if (!res.ok) throw new Error(res.status);
  ({ repo, api, games } = await res.json());
  shuffle(games);
  $('source').href = `https://github.com/${repo}`;
  draw();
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
