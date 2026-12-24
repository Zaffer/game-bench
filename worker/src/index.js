// Game Bench's data service, a Cloudflare Worker with a D1 database (schema.sql).
//
// The games and the rank page (site/tracker.js, site/app.js) send play time, votes and cloud saves
// here, and the rank page reads the statistics back. A person is the random id their browser made:
// whoever knows an id can write as that person, so ids are never sent back out to anyone else.
//
//   POST /play    { id, game, add, input, batch }  add seconds of play   → { seconds }
//   POST /vote    { id, winner, loser, check }  choose one game of a pair  → { ok } or 403 { error: 'play-more' }
//   POST /check   { id, check }               the check that a person is there, once for an id → { ok }
//   GET  /stats                               everything the rank page shows
//   POST /me      { id }                      this person's play time, votes and cloud saves, and if they passed the check
//   POST /code    { id, check }               make a cloud save code     → { code }
//   POST /link    { id, code }                join the person who has that code → { id }
//   POST /save    { id, game, data, at }      keep a save (only with a code)
//   POST /load    { id, game }                → { data, at }
//   POST /unsave  { id, game }                delete one save
//   POST /forget  { id }                      delete everything about this person
//
// On the site's domain these are under /api (wrangler.jsonc), so the pages call their own origin.
// Bodies are JSON sent as text/plain, so browsers send them without a CORS preflight and a page
// that is closing can still send one. An id is only ever in a body, never in an address, so that
// it isn't in anyone's logs.
//
// Anyone can send these requests, with any id they make up. What stands in the way of misuse:
//   - Play time can't grow faster than the clock (play), so a vote takes minutes of waiting at least.
//   - A vote and a new code need a check that a person is there (human): Cloudflare Turnstile.
//   - Play time is sent too often for a check with each request, so an id passes the check once
//     (checkIn, or a vote or a code), and the statistics count only the play time of those ids.
//   - A network address can send only so many requests in a minute (limit).
//   - A request and a save can only be so large, and no new saves are taken when the database is
//     filling up, so that play time and votes always have room.
// None of this makes a made-up vote impossible, only slow and costly.
import { WORDS } from './words.js';
import { ratings, PLAYED, REACH } from './stats.js';

const MIN_VOTE = 10; // seconds of play in each game of a pair before a vote on it counts
// Votes a game needs before it gets a place in the ranking. 0: a game has a place from its first vote.
// Set it to about 20 when there are enough players: until a game has that many votes it then shows
// its score and its range, but no place, and it is not counted in the places of the other games.
const MIN_RANK = 0;
const MAX_SAVE = 250_000; // bytes in one cloud save
const MAX_BODY = 2 * MAX_SAVE + 2000; // bytes in one request: a save, with room for how JSON writes it
// Bytes in the database (it can hold 5 GB) above which no saves are taken.
const MAX_DATA = 2_000_000_000;
const CHECK = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const STATS_AGE = 300; // seconds the statistics are cached
const INPUTS = ['keyboard', 'touch', 'gamepad'];
const DAY = 86400;
const MONTH = 30 * DAY;

class Refused extends Error {
  constructor(status, error, more) {
    super(error);
    this.status = status;
    this.body = Object.assign({ error }, more);
  }
}

const isId = (s) => typeof s === 'string' && /^[a-z0-9-]{16,40}$/.test(s);
const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');

// The games that exist, each with its genre, and the game the scores of each genre are measured
// from: the games and the genres in the site's data.json, re-read every few minutes.
//   genre      Map of a game → the id of its genre
//   reference  { genre: its reference game, or null }
// (GAMES, a comma-separated list, and REFERENCE replace them when developing. A game there is its
// name, or name:genre, and REFERENCE lists the reference games: one of a genre at the most.)
let known = { at: 0, genre: null, reference: null };
async function catalog(env) {
  if (env.GAMES) {
    const genre = new Map(env.GAMES.split(',').map((g) => { const [slug, kind = ''] = g.split(':'); return [slug, kind]; }));
    const reference = Object.fromEntries((env.REFERENCE || '').split(',').filter((slug) => genre.has(slug)).map((slug) => [genre.get(slug), slug]));
    return { genre, reference };
  }
  if (known.genre && Date.now() - known.at < 300_000) return known;
  try {
    const res = await fetch(`${env.SITE}/data.json`);
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    // A data.json with no genres in it: its games are all of one genre, with the one reference.
    const genres = data.genres || [{ id: '', reference: data.reference }];
    known = {
      at: Date.now(),
      genre: new Map(data.games.map((g) => [g.slug, g.genre ?? ''])),
      reference: Object.fromEntries(genres.map((x) => [x.id, x.reference || null])),
    };
  } catch (e) {
    if (!known.genre) throw new Refused(503, 'no-games');
  }
  return known;
}

async function game(env, slug) {
  if (typeof slug !== 'string' || !(await catalog(env)).genre.has(slug)) throw new Refused(400, 'unknown-game');
  return slug;
}

function person(id) {
  if (!isId(id)) throw new Refused(400, 'bad-id');
  return id;
}

// ---------------------------------------------------------------- play time

// Adds play time. The browser sends the seconds it hasn't had confirmed yet as a batch, and sends the
// same batch again (grown, if they played on) until it hears back, so only the part of a batch that
// wasn't added before is added.
//
// A person can't have played longer than the time that has passed since their last update (plus a
// little, for clocks and delays), which stops a made-up request from adding hours. The first update
// for a game can add two minutes at most, and the total is never more than those two minutes and the
// time since that first update: without this, each request could add the "little" again.
async function play(env, body) {
  const id = person(body.id);
  const slug = await game(env, body.game);
  const add = Math.max(0, Math.min(86400, Math.floor(Number(body.add)) || 0));
  const input = INPUTS.includes(body.input) ? body.input : null;
  const batch = typeof body.batch === 'string' ? body.batch.slice(0, 40) : null;
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(`
    INSERT INTO play (person, game, seconds, input, first, last, days, day, batch, batched)
    VALUES (?1, ?2, MIN(?3, 120), ?4, ?5, ?5, 1, ?6, ?7, ?3)
    ON CONFLICT (person, game) DO UPDATE SET
      seconds = MAX(seconds, MIN(?5 - first + 120,
        seconds + MIN(MAX(0, ?3 - CASE WHEN batch = ?7 THEN batched ELSE 0 END), MAX(0, ?5 - last) + 20))),
      input = COALESCE(?4, input),
      days = days + (day != ?6),
      day = ?6,
      last = ?5,
      batch = ?7,
      batched = ?3
    RETURNING seconds`).bind(id, slug, add, input, now, Math.floor(now / 86400), batch).first();
  return { seconds: row.seconds };
}

// ---------------------------------------------------------------- votes

async function vote(env, body, request) {
  const id = person(body.id);
  const winner = await game(env, body.winner);
  const loser = await game(env, body.loser);
  if (winner === loser) throw new Refused(400, 'same-game');
  // Each genre is ranked by itself, so a vote is between two games of one genre.
  const { genre } = await catalog(env);
  if (genre.get(winner) !== genre.get(loser)) throw new Refused(400, 'other-genre');
  const [a, b] = [winner, loser].sort();
  const played = await env.DB.prepare('SELECT COUNT(*) AS n FROM play WHERE person = ?1 AND game IN (?2, ?3) AND seconds >= ?4')
    .bind(id, a, b, MIN_VOTE).first();
  if (played.n < 2) throw new Refused(403, 'play-more', { need: MIN_VOTE });
  await human(env, request, body.check, 'vote');
  await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO vote (person, a, b, winner, at) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT (person, a, b) DO UPDATE SET winner = ?4, at = ?5`).bind(id, a, b, winner, Math.floor(Date.now() / 1000)),
    passed(env, id),
  ]);
  return { ok: true };
}

// ---------------------------------------------------------------- the check, once for an id

// The id passed the check that a person is there: now, or with a vote or a code.
const passed = (env, id) => env.DB.prepare('INSERT OR IGNORE INTO checked (person, at) VALUES (?1, ?2)').bind(id, Math.floor(Date.now() / 1000));

// The rank page runs the check for an id that has none yet, most often on the person's first visit.
// A game sends play time every minute and as its page closes, and a token works once, so play time
// has no check of its own: the statistics count the play time of the ids that passed this one.
async function checkIn(env, body, request) {
  const id = person(body.id);
  await human(env, request, body.check, 'visit');
  await passed(env, id).run();
  return { ok: true };
}

// ---------------------------------------------------------------- statistics

// The database does the counting, so the rows of every player never have to fit in here.
// Only votes by people who played both games long enough are counted, as things stand now.
// Only the play time of ids that passed the check is counted (checked), when there is a check: a
// made-up id can send play time, but can't pass for a person. Each vote had its own check.
//   games  { game: { players, seconds, median, reach, input, back, day, month } } for people who played
//          at least PLAYED seconds. seconds: everyone's play time added up. reach: { 60: n, … }, how
//          many played that long. input: { keyboard: n, … }. back: how many played on a second day.
//          day, month: how many played in the last 24 hours and the last 30 days.
//   site   { players, seconds, day, month }: the same for the whole site, a person who played three
//          games counted once.
//   age    the seconds these numbers are kept before they are worked out again: a new vote can take
//          that long to show. The rank page says so.
//   ratings  the score of each game, from the votes (stats.js). Each genre is ranked by itself: from
//          the votes between its own games, with its own reference game (references), and with
//          places of its own.
async function stats(env) {
  const { genre, reference } = await catalog(env);
  const now = Math.floor(Date.now() / 1000);
  const names = JSON.stringify([...genre.keys()]);
  const from = `FROM play WHERE seconds >= ?1 AND game IN (SELECT value FROM json_each(?2))${env.TURNSTILE_SECRET ? ' AND person IN (SELECT person FROM checked)' : ''}`;
  const [rows, medians, whole, votes] = await env.DB.batch([
    env.DB.prepare(`
      SELECT game, COUNT(*) AS players, SUM(seconds) AS seconds, SUM(days > 1) AS back, SUM(last > ?3) AS day, SUM(last > ?4) AS month,
        ${REACH.map((t) => `SUM(seconds >= ${t}) AS reach${t}`).join(', ')},
        ${INPUTS.map((k) => `COUNT(CASE WHEN input = '${k}' THEN 1 END) AS ${k}`).join(', ')}
      ${from} GROUP BY game`).bind(PLAYED, names, now - DAY, now - MONTH),
    // The middle play time of each game, or halfway between the middle two.
    env.DB.prepare(`
      SELECT game, AVG(seconds) AS median FROM (
        SELECT game, seconds, ROW_NUMBER() OVER (PARTITION BY game ORDER BY seconds) AS r, COUNT(*) OVER (PARTITION BY game) AS n ${from})
      WHERE r IN ((n + 1) / 2, (n + 2) / 2) GROUP BY game`).bind(PLAYED, names),
    env.DB.prepare(`
      SELECT COUNT(*) AS players, COALESCE(SUM(seconds), 0) AS seconds, COALESCE(SUM(last > ?3), 0) AS day, COALESCE(SUM(last > ?4), 0) AS month
      FROM (SELECT SUM(seconds) AS seconds, MAX(last) AS last ${from} GROUP BY person)`).bind(PLAYED, names, now - DAY, now - MONTH),
    env.DB.prepare(`
      SELECT v.a, v.b, v.winner, COUNT(*) AS n FROM vote v
      JOIN play pa ON pa.person = v.person AND pa.game = v.a AND pa.seconds >= ?1
      JOIN play pb ON pb.person = v.person AND pb.game = v.b AND pb.seconds >= ?1
      GROUP BY v.a, v.b, v.winner`).bind(MIN_VOTE),
  ]);
  const median = Object.fromEntries(medians.results.map((m) => [m.game, Math.round(m.median)]));
  const games = {};
  for (const r of rows.results) {
    games[r.game] = {
      players: r.players,
      seconds: r.seconds,
      median: median[r.game] || 0,
      reach: Object.fromEntries(REACH.map((t) => [t, r[`reach${t}`]])),
      input: Object.fromEntries(INPUTS.filter((k) => r[k]).map((k) => [k, r[k]])),
      back: r.back,
      day: r.day,
      month: r.month,
    };
  }
  // The votes of each genre: those between two of its games that still exist.
  const counted = new Map();
  for (const v of votes.results) {
    const kind = genre.get(v.a);
    if (kind === undefined || kind !== genre.get(v.b)) continue;
    counted.set(kind, [...(counted.get(kind) || []), v]);
  }
  return {
    minVote: MIN_VOTE,
    minRank: MIN_RANK,
    age: STATS_AGE,
    references: reference,
    site: whole.results[0],
    games,
    ratings: Object.assign({}, ...[...counted].map(([kind, list]) => ratings(list, { reference: reference[kind] ?? null, min: MIN_RANK }))),
    pairs: votes.results,
  };
}

async function me(env, body) {
  const id = person(body.id);
  const [plays, votes, code, saves, checks] = await env.DB.batch([
    env.DB.prepare('SELECT game, seconds FROM play WHERE person = ?1').bind(id),
    env.DB.prepare('SELECT a, b, winner FROM vote WHERE person = ?1').bind(id),
    env.DB.prepare('SELECT 1 FROM person WHERE id = ?1').bind(id),
    env.DB.prepare('SELECT game, at, LENGTH(data) AS size FROM save WHERE person = ?1').bind(id),
    env.DB.prepare('SELECT 1 FROM checked WHERE person = ?1').bind(id),
  ]);
  return {
    plays: Object.fromEntries(plays.results.map((p) => [p.game, p.seconds])),
    votes: votes.results,
    checked: checks.results.length > 0,
    cloud: code.results.length > 0,
    saves: saves.results,
  };
}

// ---------------------------------------------------------------- cloud saves

// Four random words. The person keeps the code; only its hash is kept here, so a new code is made
// (and the old one stops working) if they ask again.
async function code(env, body, request) {
  const id = person(body.id);
  await human(env, request, body.check, 'code');
  for (let tries = 0; tries < 5; tries += 1) {
    const picks = crypto.getRandomValues(new Uint32Array(4));
    const words = [...picks].map((n) => WORDS[n % WORDS.length]).join('-');
    try {
      await env.DB.prepare('INSERT INTO person (id, code) VALUES (?1, ?2) ON CONFLICT (id) DO UPDATE SET code = ?2').bind(id, await hash(words)).run();
      await passed(env, id).run();
      return { code: words };
    } catch (e) { /* someone has that code already: try another */ }
  }
  throw new Refused(500, 'no-code');
}

const tidy = (text) => String(text).toLowerCase().match(/[a-z]+/g)?.join('-') || '';

// A second device joins the person who has the code: what this device did so far (play time, votes,
// the check it passed) moves over to them, and from then on the device uses their id. The play time added up is no more than
// the time from the first update to the last, plus two minutes, as in play(): else new ids, each with
// its first two minutes, could be joined into one until it has enough to vote.
async function link(env, body) {
  const id = person(body.id);
  const owner = await env.DB.prepare('SELECT id FROM person WHERE code = ?1').bind(await hash(tidy(body.code))).first();
  if (!owner) throw new Refused(404, 'unknown-code');
  if (owner.id !== id) {
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO play (person, game, seconds, input, first, last, days, day)
        SELECT ?1, game, seconds, input, first, last, days, day FROM play WHERE person = ?2
        ON CONFLICT (person, game) DO UPDATE SET
          seconds = MAX(seconds, MIN(seconds + excluded.seconds, MAX(last, excluded.last) - MIN(first, excluded.first) + 120)),
          first = MIN(first, excluded.first),
          last = MAX(last, excluded.last),
          days = MAX(days, excluded.days),
          day = MAX(day, excluded.day)`).bind(owner.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO vote (person, a, b, winner, at) SELECT ?1, a, b, winner, at FROM vote WHERE person = ?2').bind(owner.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO save (person, game, data, at) SELECT ?1, game, data, at FROM save WHERE person = ?2').bind(owner.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO checked (person, at) SELECT ?1, at FROM checked WHERE person = ?2').bind(owner.id, id),
      ...forgetAll(env, id),
    ]);
  }
  return { id: owner.id };
}

// When the database was last seen above MAX_DATA (each write says how large it is). No saves are
// taken for ten minutes after that; then one is tried again, to see whether there is room now.
let fullAt = 0;

async function putSave(env, body) {
  const id = person(body.id);
  const slug = await game(env, body.game);
  if (typeof body.data !== 'string' || !body.data) throw new Refused(400, 'no-data');
  if (new TextEncoder().encode(body.data).length > MAX_SAVE) throw new Refused(413, 'too-big', { max: MAX_SAVE });
  if (Date.now() - fullAt < 600_000) throw new Refused(507, 'full');
  const at = Math.floor(Number(body.at)) || Date.now();
  // Only for people with a code, so the saves of people who never asked for this aren't kept.
  const done = await env.DB.prepare(`
    INSERT INTO save (person, game, data, at) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM person WHERE id = ?1)
    ON CONFLICT (person, game) DO UPDATE SET data = ?3, at = ?4`).bind(id, slug, body.data, at).run();
  if (done.meta.size_after > MAX_DATA) fullAt = Date.now();
  if (!done.meta.changes) throw new Refused(403, 'no-code');
  return { ok: true };
}

async function getSave(env, body) {
  const row = await env.DB.prepare('SELECT data, at FROM save WHERE person = ?1 AND game = ?2').bind(person(body.id), String(body.game)).first();
  if (!row) throw new Refused(404, 'no-save');
  return row;
}

// Takes one game's save out of the cloud. The person's play time and votes stay.
async function dropSave(env, body) {
  await env.DB.prepare('DELETE FROM save WHERE person = ?1 AND game = ?2').bind(person(body.id), String(body.game)).run();
  return { ok: true };
}

const forgetAll = (env, id) => ['play', 'vote', 'save', 'checked'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE person = ?1`).bind(id))
  .concat(env.DB.prepare('DELETE FROM person WHERE id = ?1').bind(id));

async function forget(env, body) {
  await env.DB.batch(forgetAll(env, person(body.id)));
  return { ok: true };
}

// ---------------------------------------------------------------- against misuse

// The check that a person is there: the page ran Cloudflare Turnstile for this action and sends its
// token, which Cloudflare confirms here. A token works once. Without TURNSTILE_SECRET
// (bunx wrangler secret put TURNSTILE_SECRET) there is no check.
async function human(env, request, token, action) {
  if (!env.TURNSTILE_SECRET) return;
  if (typeof token !== 'string' || !token || token.length > 2048) throw new Refused(403, 'check');
  let result;
  try {
    const res = await fetch(CHECK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: request.headers.get('CF-Connecting-IP') || undefined }),
    });
    result = await res.json();
  } catch (e) {
    throw new Refused(503, 'check-failed');
  }
  if (!result.success || result.action !== action) throw new Refused(403, 'check');
}

// Who a request counts against: its network address. An IPv6 address counts as its first half, the
// part a provider gives to one home or one server, which has the rest of the address to choose from.
export function network(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.toLowerCase().split('::').map((part) => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

// Refuses a network address that sent too many requests in the last minute. The limiters and their
// numbers are in wrangler.jsonc; without one (in the tests) there is no limit.
async function limit(limiter, request) {
  if (!limiter) return;
  const { success } = await limiter.limit({ key: network(request.headers.get('CF-Connecting-IP') || 'none') });
  if (!success) throw new Refused(429, 'slow-down');
}

// The request's body as JSON, refused as soon as it is larger than any request should be.
async function read(request) {
  const tooBig = () => new Refused(413, 'too-big', { max: MAX_SAVE });
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) throw tooBig();
  const parts = [];
  let size = 0;
  for await (const part of request.body || []) {
    size += part.length;
    if (size > MAX_BODY) throw tooBig();
    parts.push(part);
  }
  let body;
  try { body = JSON.parse(await new Blob(parts).text()); } catch (e) { throw new Refused(400, 'bad-json'); }
  if (!body || typeof body !== 'object') throw new Refused(400, 'bad-json');
  return body;
}

// Whether a browser page at this origin may read the answers: ORIGINS lists them, and a port of *
// is any port ("http://localhost:*", when developing).
export const allows = (origins, origin) => Boolean(origin) && origins.split(',').some((o) => o === origin
  || (o.endsWith(':*') && origin.startsWith(o.slice(0, -1)) && /^\d+$/.test(origin.slice(o.length - 1))));

// ---------------------------------------------------------------- requests

const posts = { '/play': play, '/vote': vote, '/check': checkIn, '/me': me, '/code': code, '/link': link, '/save': putSave, '/load': getSave, '/unsave': dropSave, '/forget': forget };
// These have a lower limit of their own: a code fills the database, and a link is a guess at a code.
const rare = new Set(['/code', '/link']);

async function answer(request, env, ctx) {
  // On the site's own domain the Worker is at /api/…; on its own address there is no prefix.
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/^\/api(?=\/)/, '');
  if (request.method === 'POST' && Object.hasOwn(posts, url.pathname)) {
    await limit(env.LIMIT, request);
    if (rare.has(url.pathname)) await limit(env.LIMIT_RARE, request);
    return posts[url.pathname](env, await read(request), request);
  }
  if (request.method === 'GET' && url.pathname === '/stats') {
    // The same answer for everyone, kept for a few minutes so the database isn't read on every visit.
    // If the cache fails, the answer comes from the database as usual.
    const key = new Request(`${url.origin}/stats`);
    const kept = await caches.default.match(key).catch(() => null);
    if (kept) return kept.json();
    const fresh = await stats(env);
    const keep = new Response(JSON.stringify(fresh), { headers: { 'Cache-Control': `max-age=${STATS_AGE}` } });
    ctx.waitUntil(caches.default.put(key, keep).catch(() => {}));
    return fresh;
  }
  throw new Refused(404, 'not-found');
}

export default {
  async fetch(request, env, ctx) {
    // Only the site's own pages may call this from a browser.
    const origin = request.headers.get('Origin');
    const cors = allows(env.ORIGINS, origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, POST' } });
    let status = 200;
    let body;
    try {
      body = await answer(request, env, ctx);
    } catch (e) {
      if (!(e instanceof Refused)) console.error(e);
      status = e instanceof Refused ? e.status : 500;
      body = e instanceof Refused ? e.body : { error: 'failed' };
    }
    return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  },
};
