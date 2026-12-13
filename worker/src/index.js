// Game Bench's data service, a Cloudflare Worker with a D1 database (schema.sql).
//
// The games and the rank page (site/tracker.js, site/app.js) send play time, votes and cloud saves
// here, and the rank page reads the statistics back. A person is the random id their browser made:
// whoever knows an id can write as that person, so ids are never sent back out to anyone else.
//
//   POST /play    { id, game, add, input, batch }  add seconds of play   → { seconds }
//   POST /vote    { id, winner, loser }       choose one game of a pair  → { ok } or 403 { error: 'play-more' }
//   GET  /stats                               everything the rank page shows
//   GET  /me?id=                              this person's play time, votes and cloud saves
//   POST /code    { id }                      make a cloud save code     → { code }
//   POST /link    { id, code }                join the person who has that code → { id }
//   POST /save    { id, game, data, at }      keep a save (only with a code)
//   GET  /save?id=&game=                      → { data, at }
//   POST /unsave  { id, game }                  delete one save
//   POST /forget  { id }                      delete everything about this person
//
// On the site's domain these are under /api (wrangler.jsonc), so the pages call their own origin.
// Bodies are JSON sent as text/plain, so browsers send them without a CORS preflight and a page
// that is closing can still send one.
import { WORDS } from './words.js';
import { games as gameStats, ratings, site, PLAYED } from './stats.js';

const MIN_VOTE = 300; // seconds of play in each game of a pair before a vote on it counts
// Votes a game needs before it gets a place in the ranking. 0: a game has a place from its first vote.
// Set it to about 20 when there are enough players: until a game has that many votes it then shows
// its score and its range, but no place, and it is not counted in the places of the other games.
const MIN_RANK = 0;
const MAX_SAVE = 250_000; // characters in one cloud save
const STATS_AGE = 300; // seconds the statistics are cached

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

// The games that exist, and the one the scores are measured from: the folders and the reference
// in the site's data.json, re-read every few minutes.
// (GAMES, a comma-separated list, and REFERENCE replace them when developing.)
let known = { at: 0, set: null, reference: null };
async function catalog(env) {
  if (env.GAMES) return { set: new Set(env.GAMES.split(',')), reference: env.REFERENCE || null };
  if (known.set && Date.now() - known.at < 300_000) return known;
  try {
    const res = await fetch(`${env.SITE}/data.json`);
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    known = { at: Date.now(), set: new Set(data.games.map((g) => g.slug)), reference: data.reference || null };
  } catch (e) {
    if (!known.set) throw new Refused(503, 'no-games');
  }
  return known;
}
const games = async (env) => (await catalog(env)).set;

async function game(env, slug) {
  if (typeof slug !== 'string' || !(await games(env)).has(slug)) throw new Refused(400, 'unknown-game');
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
// for a game can add two minutes at most.
async function play(env, body) {
  const id = person(body.id);
  const slug = await game(env, body.game);
  const add = Math.max(0, Math.min(86400, Math.floor(Number(body.add)) || 0));
  const input = ['keyboard', 'touch', 'gamepad'].includes(body.input) ? body.input : null;
  const batch = typeof body.batch === 'string' ? body.batch.slice(0, 40) : null;
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(`
    INSERT INTO play (person, game, seconds, input, first, last, days, day, batch, batched)
    VALUES (?1, ?2, MIN(?3, 120), ?4, ?5, ?5, 1, ?6, ?7, ?3)
    ON CONFLICT (person, game) DO UPDATE SET
      seconds = seconds + MIN(MAX(0, ?3 - CASE WHEN batch = ?7 THEN batched ELSE 0 END), MAX(0, ?5 - last) + 20),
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

async function vote(env, body) {
  const id = person(body.id);
  const winner = await game(env, body.winner);
  const loser = await game(env, body.loser);
  if (winner === loser) throw new Refused(400, 'same-game');
  const [a, b] = [winner, loser].sort();
  const played = await env.DB.prepare('SELECT COUNT(*) AS n FROM play WHERE person = ?1 AND game IN (?2, ?3) AND seconds >= ?4')
    .bind(id, a, b, MIN_VOTE).first();
  if (played.n < 2) throw new Refused(403, 'play-more', { need: MIN_VOTE });
  await env.DB.prepare(`
    INSERT INTO vote (person, a, b, winner, at) VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT (person, a, b) DO UPDATE SET winner = ?4, at = ?5`).bind(id, a, b, winner, Math.floor(Date.now() / 1000)).run();
  return { ok: true };
}

// ---------------------------------------------------------------- statistics

// Only votes by people who played both games long enough are counted, as things stand now.
async function stats(env) {
  const plays = await env.DB.prepare('SELECT person, game, seconds, input, days, last FROM play WHERE seconds >= ?1').bind(PLAYED).all();
  const votes = await env.DB.prepare(`
    SELECT v.a, v.b, v.winner, COUNT(*) AS n FROM vote v
    JOIN play pa ON pa.person = v.person AND pa.game = v.a AND pa.seconds >= ?1
    JOIN play pb ON pb.person = v.person AND pb.game = v.b AND pb.seconds >= ?1
    GROUP BY v.a, v.b, v.winner`).bind(MIN_VOTE).all();
  const { set: live, reference } = await catalog(env);
  const now = Math.floor(Date.now() / 1000);
  const counted = plays.results.filter((p) => live.has(p.game));
  return {
    minVote: MIN_VOTE,
    minRank: MIN_RANK,
    reference,
    site: site(counted, now),
    games: gameStats(counted, now),
    ratings: ratings(votes.results.filter((v) => live.has(v.a) && live.has(v.b)), { reference, min: MIN_RANK }),
    pairs: votes.results,
  };
}

async function me(env, id) {
  person(id);
  const [plays, votes, code, saves] = await env.DB.batch([
    env.DB.prepare('SELECT game, seconds FROM play WHERE person = ?1').bind(id),
    env.DB.prepare('SELECT a, b, winner FROM vote WHERE person = ?1').bind(id),
    env.DB.prepare('SELECT 1 FROM person WHERE id = ?1').bind(id),
    env.DB.prepare('SELECT game, at, LENGTH(data) AS size FROM save WHERE person = ?1').bind(id),
  ]);
  return {
    plays: Object.fromEntries(plays.results.map((p) => [p.game, p.seconds])),
    votes: votes.results,
    cloud: code.results.length > 0,
    saves: saves.results,
  };
}

// ---------------------------------------------------------------- cloud saves

// Four random words. The person keeps the code; only its hash is kept here, so a new code is made
// (and the old one stops working) if they ask again.
async function code(env, body) {
  const id = person(body.id);
  for (let tries = 0; tries < 5; tries += 1) {
    const picks = crypto.getRandomValues(new Uint32Array(4));
    const words = [...picks].map((n) => WORDS[n % WORDS.length]).join('-');
    try {
      await env.DB.prepare('INSERT INTO person (id, code) VALUES (?1, ?2) ON CONFLICT (id) DO UPDATE SET code = ?2').bind(id, await hash(words)).run();
      return { code: words };
    } catch (e) { /* someone has that code already: try another */ }
  }
  throw new Refused(500, 'no-code');
}

const tidy = (text) => String(text).toLowerCase().match(/[a-z]+/g)?.join('-') || '';

// A second device joins the person who has the code: what this device did so far (play time, votes)
// moves over to them, and from then on the device uses their id.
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
          seconds = seconds + excluded.seconds,
          first = MIN(first, excluded.first),
          last = MAX(last, excluded.last),
          days = MAX(days, excluded.days),
          day = MAX(day, excluded.day)`).bind(owner.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO vote (person, a, b, winner, at) SELECT ?1, a, b, winner, at FROM vote WHERE person = ?2').bind(owner.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO save (person, game, data, at) SELECT ?1, game, data, at FROM save WHERE person = ?2').bind(owner.id, id),
      ...forgetAll(env, id),
    ]);
  }
  return { id: owner.id };
}

async function putSave(env, body) {
  const id = person(body.id);
  const slug = await game(env, body.game);
  if (typeof body.data !== 'string' || !body.data) throw new Refused(400, 'no-data');
  if (body.data.length > MAX_SAVE) throw new Refused(413, 'too-big', { max: MAX_SAVE });
  const at = Math.floor(Number(body.at)) || Date.now();
  // Only for people with a code, so the saves of people who never asked for this aren't kept.
  const done = await env.DB.prepare(`
    INSERT INTO save (person, game, data, at) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM person WHERE id = ?1)
    ON CONFLICT (person, game) DO UPDATE SET data = ?3, at = ?4`).bind(id, slug, body.data, at).run();
  if (!done.meta.changes) throw new Refused(403, 'no-code');
  return { ok: true };
}

async function getSave(env, id, slug) {
  const row = await env.DB.prepare('SELECT data, at FROM save WHERE person = ?1 AND game = ?2').bind(person(id), String(slug)).first();
  if (!row) throw new Refused(404, 'no-save');
  return row;
}

// Takes one game's save out of the cloud. The person's play time and votes stay.
async function dropSave(env, body) {
  await env.DB.prepare('DELETE FROM save WHERE person = ?1 AND game = ?2').bind(person(body.id), String(body.game)).run();
  return { ok: true };
}

const forgetAll = (env, id) => ['play', 'vote', 'save'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE person = ?1`).bind(id))
  .concat(env.DB.prepare('DELETE FROM person WHERE id = ?1').bind(id));

async function forget(env, body) {
  await env.DB.batch(forgetAll(env, person(body.id)));
  return { ok: true };
}

// ---------------------------------------------------------------- requests

const posts = { '/play': play, '/vote': vote, '/code': code, '/link': link, '/save': putSave, '/unsave': dropSave, '/forget': forget };

async function answer(request, env, ctx) {
  // On the site's own domain the Worker is at /api/…; on its own address there is no prefix.
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/^\/api(?=\/)/, '');
  if (request.method === 'POST' && posts[url.pathname]) {
    let body;
    try { body = JSON.parse(await request.text()); } catch (e) { throw new Refused(400, 'bad-json'); }
    if (!body || typeof body !== 'object') throw new Refused(400, 'bad-json');
    return posts[url.pathname](env, body);
  }
  if (request.method === 'GET' && url.pathname === '/me') return me(env, url.searchParams.get('id'));
  if (request.method === 'GET' && url.pathname === '/save') return getSave(env, url.searchParams.get('id'), url.searchParams.get('game'));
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
    const allowed = origin && env.ORIGINS.split(',').some((o) => o === origin || (o.endsWith(':*') && origin.startsWith(o.slice(0, -1))));
    const cors = allowed ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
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
    return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  },
};
