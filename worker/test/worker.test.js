// The Worker as a whole (src/index.js), with a database in memory in place of D1. Run with: bun test
import { Database } from 'bun:sqlite';
import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test';
import { readFileSync } from 'fs';
import worker, { allows, network } from '../src/index.js';

const START = 1_800_000_000_000; // the time the tests start at, in milliseconds
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

let db;
let env;
let size; // what the database says its size is after a write
let checks; // the Turnstile tokens the Worker asked Cloudflare about
const realFetch = globalThis.fetch;

// D1's interface, as much of it as the Worker uses.
const statement = (sql, args = []) => ({
  bind: (...a) => statement(sql, a),
  first: async () => db.query(sql).get(...args) ?? null,
  all: async () => ({ results: db.query(sql).all(...args) }),
  run: async () => ({ meta: { changes: db.query(sql).run(...args).changes, size_after: size } }),
  now: () => (/^\s*SELECT/i.test(sql) ? { results: db.query(sql).all(...args) } : { results: [], meta: { changes: db.query(sql).run(...args).changes } }),
});

beforeEach(() => {
  setSystemTime(new Date(START));
  db = new Database(':memory:');
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  size = 50_000;
  checks = [];
  env = {
    DB: { prepare: (sql) => statement(sql), batch: async (list) => list.map((s) => s.now()) },
    GAMES: 'one,two,three',
    REFERENCE: 'one',
    ORIGINS: 'https://gamebench.party',
  };
  globalThis.caches = { default: { match: async () => null, put: async () => {} } };
  // Cloudflare's answer about a token: "good-<action>" is a person who did that action.
  globalThis.fetch = async (url, init) => {
    const { secret, response } = JSON.parse(init.body);
    checks.push(response);
    return Response.json({ success: secret === 'secret' && response.startsWith('good-'), action: response.slice(5) });
  };
});
afterEach(() => {
  setSystemTime();
  globalThis.fetch = realFetch;
});

const later = (seconds) => setSystemTime(new Date(Date.now() + seconds * 1000));

async function call(path, body, { method = 'POST', headers = {}, raw } = {}) {
  const init = { method, headers: { 'CF-Connecting-IP': '203.0.113.7', ...headers } };
  if (method === 'POST') init.body = raw ?? JSON.stringify(body);
  const res = await worker.fetch(new Request(`https://gamebench.party/api${path}`, init), env, { waitUntil() {} });
  return { status: res.status, headers: res.headers, ...(await res.json()) };
}

// A person who really played: a minute of play sent each minute.
async function plays(id, game, minutes) {
  let out;
  for (let m = 0; m < minutes; m += 1) {
    later(60);
    out = await call('/play', { id, game, add: 60, batch: `${game}${m}` });
  }
  return out.seconds;
}

// ---------------------------------------------------------------- play time

test('play time sent each minute is all counted', async () => {
  expect(await plays(A, 'one', 10)).toBe(600);
});

test('a batch that is sent again is counted once', async () => {
  await call('/play', { id: A, game: 'one', add: 30, batch: 'x' });
  later(40);
  expect((await call('/play', { id: A, game: 'one', add: 70, batch: 'y' })).seconds).toBe(90);
  expect((await call('/play', { id: A, game: 'one', add: 70, batch: 'y' })).seconds).toBe(90);
});

test('requests one after the other can\'t add play time that there was no time for', async () => {
  let seconds;
  for (let n = 0; n < 50; n += 1) ({ seconds } = await call('/play', { id: A, game: 'one', add: 86400, batch: `b${n}` }));
  expect(seconds).toBe(120);
  later(100);
  for (let n = 0; n < 50; n += 1) ({ seconds } = await call('/play', { id: A, game: 'one', add: 86400, batch: `c${n}` }));
  expect(seconds).toBe(220);
});

test('play time never goes down, also when two devices that played at the same time were joined', async () => {
  await call('/play', { id: A, game: 'one', add: 100 });
  db.run('UPDATE play SET seconds = 900 WHERE person = ?1', [A]);
  later(60);
  expect((await call('/play', { id: A, game: 'one', add: 60, batch: 'z' })).seconds).toBe(900);
});

// ---------------------------------------------------------------- votes

test('a vote needs 10 seconds of play in each game', async () => {
  const vote = { id: A, winner: 'one', loser: 'two' };
  await call('/play', { id: A, game: 'one', add: 10 });
  await call('/play', { id: A, game: 'two', add: 9 });
  expect(await call('/vote', vote)).toMatchObject({ status: 403, error: 'play-more', need: 10 });
  await call('/play', { id: A, game: 'two', add: 1 });
  expect(await call('/vote', vote)).toMatchObject({ status: 200, ok: true });
  const stats = await call('/stats', null, { method: 'GET' });
  expect(stats.minVote).toBe(10);
  expect(stats.games.two.reach[stats.minVote]).toBe(1);
  expect(stats.ratings.one.wins).toBe(1);
});

test('a vote is between two games of one genre', async () => {
  env.GAMES = 'one:a,two:a,three:b';
  for (const game of ['one', 'two', 'three']) await plays(A, game, 1);
  expect(await call('/vote', { id: A, winner: 'one', loser: 'three' })).toMatchObject({ status: 400, error: 'other-genre' });
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two' })).toMatchObject({ status: 200, ok: true });
  expect(db.query('SELECT COUNT(*) AS n FROM vote').get().n).toBe(1);
});

test('each genre has its own scores, its own places and its own reference', async () => {
  env.GAMES = 'one:a,two:a,three:b,four:b';
  for (const game of ['one', 'two', 'three', 'four']) await plays(A, game, 1);
  await call('/vote', { id: A, winner: 'two', loser: 'one' });
  await call('/vote', { id: A, winner: 'four', loser: 'three' });
  // A vote from before the genres, between games of two of them: it is not counted.
  db.run('INSERT INTO vote (person, a, b, winner, at) VALUES (?1, \'one\', \'three\', \'three\', 0)', [A]);
  const stats = async () => { const out = await call('/stats', null, { method: 'GET' }); return [out.references, out.ratings]; };
  // The genre with a reference is measured from it. The other has its middle at 1500.
  let [references, r] = await stats();
  expect(references).toEqual({ a: 'one' });
  expect([r.one.score, r.two.score > 1500, r.three.score + r.four.score]).toEqual([1500, true, 3000]);
  expect([r.one.votes, r.three.votes]).toEqual([1, 1]);
  expect([r.two.place, r.one.place, r.four.place, r.three.place]).toEqual([1, 2, 1, 2]);
  env.REFERENCE = 'one,three';
  [references, r] = await stats();
  expect(references).toEqual({ a: 'one', b: 'three' });
  expect([r.one.score, r.three.score, r.four.score > 1500]).toEqual([1500, 1500, true]);
});

test('with a Turnstile secret, a vote needs a token for a vote, and Cloudflare is asked about it', async () => {
  env.TURNSTILE_SECRET = 'secret';
  await plays(A, 'one', 5);
  await plays(A, 'two', 5);
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two' })).toMatchObject({ status: 403, error: 'check' });
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two', check: 'bad' })).toMatchObject({ status: 403, error: 'check' });
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two', check: 'good-code' })).toMatchObject({ status: 403, error: 'check' });
  expect(db.query('SELECT COUNT(*) AS n FROM vote').get().n).toBe(0);
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two', check: 'good-vote' })).toMatchObject({ status: 200, ok: true });
  expect(checks).toEqual(['bad', 'good-code', 'good-vote']);
});

test('a vote without enough play time is refused before the token is used', async () => {
  env.TURNSTILE_SECRET = 'secret';
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two', check: 'good-vote' })).toMatchObject({ status: 403, error: 'play-more' });
  expect(checks).toEqual([]);
});

test('when Cloudflare can\'t be asked, the vote is not taken', async () => {
  env.TURNSTILE_SECRET = 'secret';
  globalThis.fetch = async () => { throw new Error('down'); };
  await plays(A, 'one', 5);
  await plays(A, 'two', 5);
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two', check: 'good-vote' })).toMatchObject({ status: 503, error: 'check-failed' });
  expect(db.query('SELECT COUNT(*) AS n FROM vote').get().n).toBe(0);
});

// ---------------------------------------------------------------- the check, once for an id

test('with a Turnstile secret, an id passes the check with a token for a visit', async () => {
  env.TURNSTILE_SECRET = 'secret';
  expect(await call('/check', { id: A })).toMatchObject({ status: 403, error: 'check' });
  expect(await call('/check', { id: A, check: 'good-vote' })).toMatchObject({ status: 403, error: 'check' });
  expect((await call('/me', { id: A })).checked).toBe(false);
  expect(await call('/check', { id: A, check: 'good-visit' })).toMatchObject({ status: 200, ok: true });
  expect((await call('/me', { id: A })).checked).toBe(true);
  expect((await call('/me', { id: B })).checked).toBe(false);
  later(60);
  expect(await call('/check', { id: A, check: 'good-visit' })).toMatchObject({ status: 200, ok: true });
  expect(db.query('SELECT person, at FROM checked').all()).toEqual([{ person: A, at: START / 1000 }]); // the first check stays
});

test('with a Turnstile secret, the play time of an id counts once it passed the check', async () => {
  env.TURNSTILE_SECRET = 'secret';
  await plays(A, 'one', 5);
  await plays(B, 'one', 2);
  await plays(B, 'two', 2);
  const none = await call('/stats', null, { method: 'GET' });
  expect(none.site.players).toBe(0);
  expect(none.games).toEqual({});
  await call('/check', { id: A, check: 'good-visit' });
  const one = await call('/stats', null, { method: 'GET' });
  expect(one.site).toMatchObject({ players: 1, seconds: 300 });
  expect(one.games.one).toMatchObject({ players: 1, seconds: 300, median: 300 });
  expect(one.games.two).toBeUndefined();
  // A vote had the check too: the voter's play time counts from then on.
  await call('/vote', { id: B, winner: 'one', loser: 'two', check: 'good-vote' });
  const two = await call('/stats', null, { method: 'GET' });
  expect(two.site).toMatchObject({ players: 2, seconds: 540 });
  expect(two.games.one).toMatchObject({ players: 2, median: 210 });
  expect(two.games.two).toMatchObject({ players: 1 });
});

test('without a Turnstile secret there is no check, and all play time counts', async () => {
  await plays(A, 'one', 5);
  expect((await call('/stats', null, { method: 'GET' })).site.players).toBe(1);
  expect(await call('/check', { id: A })).toMatchObject({ status: 200, ok: true });
  expect(checks).toEqual([]);
});

test('a new code is a check too, and the check moves over when a device joins', async () => {
  env.TURNSTILE_SECRET = 'secret';
  const { code } = await call('/code', { id: A, check: 'good-code' });
  expect((await call('/me', { id: A })).checked).toBe(true);
  db.exec('DELETE FROM checked');
  await call('/check', { id: B, check: 'good-visit' });
  expect(await call('/link', { id: B, code })).toMatchObject({ id: A });
  expect((await call('/me', { id: A })).checked).toBe(true);
  expect(db.query('SELECT COUNT(*) AS n FROM checked').get().n).toBe(1); // the device's own id is gone
});

test('forgetting a person takes their check away too', async () => {
  await call('/check', { id: A });
  await call('/forget', { id: A });
  expect(db.query('SELECT COUNT(*) AS n FROM checked').get().n).toBe(0);
});

// ---------------------------------------------------------------- statistics

test('a game\'s numbers come from the people who played it for 10 seconds or more', async () => {
  const now = START / 1000;
  const day = Math.floor(now / 86400);
  const row = db.prepare('INSERT INTO play (person, game, seconds, input, first, last, days, day) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?7)');
  row.run('p1', 'one', 5, 'touch', now, 1, day);
  row.run('p2', 'one', 60, 'touch', now - 3600, 1, day);
  row.run('p3', 'one', 400, 'gamepad', now - 2 * 86400, 3, day);
  row.run('p4', 'one', 4000, null, now - 40 * 86400, 2, day);
  row.run('p5', 'two', 30, 'keyboard', now, 1, day);
  row.run('p5', 'gone', 5000, 'keyboard', now, 1, day); // a game that was taken off the site
  const out = await call('/stats', null, { method: 'GET' });
  expect(out.games.one).toEqual({
    players: 3,
    seconds: 4460,
    median: 400,
    reach: { 10: 3, 60: 3, 180: 2, 900: 1, 1800: 1, 3600: 1 },
    input: { touch: 1, gamepad: 1 },
    back: 2,
    day: 1,
    month: 2,
  });
  expect(out.games.two).toMatchObject({ players: 1, median: 30, input: { keyboard: 1 } });
  expect(out.games.gone).toBeUndefined();
  expect(out.age).toBe(300); // the rank page tells its visitors how old the numbers can be
});

test('the site\'s numbers count a person once, whatever number of games they played', async () => {
  const now = START / 1000;
  const row = db.prepare('INSERT INTO play (person, game, seconds, first, last, days, day) VALUES (?1, ?2, ?3, 0, ?4, 1, 0)');
  row.run('p', 'one', 100, now - 40 * 86400);
  row.run('p', 'two', 200, now - 60);
  row.run('q', 'one', 50, now - 3 * 86400);
  row.run('r', 'one', 5, now);
  expect((await call('/stats', null, { method: 'GET' })).site).toEqual({ players: 2, seconds: 350, day: 1, month: 2 });
});

test('an even number of players: the median is between the middle two', async () => {
  const row = db.prepare('INSERT INTO play (person, game, seconds, first, last, days, day) VALUES (?1, \'one\', ?2, 0, 0, 1, 0)');
  for (const [who, seconds] of [['p', 100], ['q', 200], ['r', 301], ['s', 1000]]) row.run(who, seconds);
  expect((await call('/stats', null, { method: 'GET' })).games.one.median).toBe(251);
});

test('no players: the statistics are empty, not an error', async () => {
  expect(await call('/stats', null, { method: 'GET' })).toMatchObject({
    status: 200, references: { '': 'one' }, site: { players: 0, seconds: 0, day: 0, month: 0 }, games: {}, ratings: {}, pairs: [],
  });
});

test('the statistics and a person\'s own data never have the id of a person in them', async () => {
  for (const id of [A, B]) {
    await plays(id, 'one', 5);
    await plays(id, 'two', 5);
    await call('/vote', { id, winner: 'two', loser: 'one' });
  }
  const out = await call('/stats', null, { method: 'GET' });
  expect(out.ratings.two.wins).toBe(2);
  expect(JSON.stringify(out)).not.toContain('aaaa');
  expect(JSON.stringify(await call('/me', { id: A }))).not.toContain('bbbb');
});

// ---------------------------------------------------------------- cloud saves

test('a save goes to the cloud and comes back, only for a person with a code', async () => {
  expect(await call('/save', { id: A, game: 'one', data: 'j:{}', at: 5 })).toMatchObject({ status: 403, error: 'no-code' });
  const { code } = await call('/code', { id: A });
  expect(code).toMatch(/^[a-z]+(-[a-z]+){3}$/);
  expect((await call('/save', { id: A, game: 'one', data: 'j:{}', at: 5 })).ok).toBe(true);
  expect(await call('/load', { id: A, game: 'one' })).toMatchObject({ data: 'j:{}', at: 5 });
  expect((await call('/me', { id: A })).saves).toEqual([{ game: 'one', at: 5, size: 4 }]);
  expect((await call('/link', { id: B, code })).id).toBe(A);
  expect((await call('/load', { id: B, game: 'one' })).status).toBe(404);
});

test('play on two devices is added up when they join', async () => {
  const { code } = await call('/code', { id: A });
  await plays(A, 'one', 3);
  await plays(B, 'one', 3);
  expect((await call('/link', { id: B, code })).id).toBe(A);
  expect((await call('/me', { id: A })).plays.one).toBe(360);
});

test('new ids joined into one don\'t add up to more than the time that passed', async () => {
  const { code } = await call('/code', { id: A });
  for (const n of [1, 2, 3]) {
    const id = `cccccccc-cccc-4ccc-8ccc-cccccccccc0${n}`;
    for (const g of ['one', 'two']) await call('/play', { id, game: g, add: 120, batch: 'x' });
    await call('/link', { id, code });
  }
  expect((await call('/me', { id: A })).plays).toEqual({ one: 120, two: 120 });
  expect(await call('/vote', { id: A, winner: 'one', loser: 'two' })).toMatchObject({ status: 200, ok: true });
});

test('an id is never taken from the address', async () => {
  await call('/code', { id: A });
  expect((await call(`/me?id=${A}`, null, { method: 'GET' })).status).toBe(404);
  expect((await call(`/save?id=${A}&game=one`, null, { method: 'GET' })).status).toBe(404);
});

test('with a Turnstile secret, a new code needs a token for a code', async () => {
  env.TURNSTILE_SECRET = 'secret';
  expect(await call('/code', { id: A })).toMatchObject({ status: 403, error: 'check' });
  expect(await call('/code', { id: A, check: 'good-vote' })).toMatchObject({ status: 403, error: 'check' });
  expect((await call('/code', { id: A, check: 'good-code' })).status).toBe(200);
});

test('a save is measured in bytes', async () => {
  await call('/code', { id: A });
  expect((await call('/save', { id: A, game: 'one', data: 'x'.repeat(250_000), at: 1 })).status).toBe(200);
  expect(await call('/save', { id: A, game: 'one', data: 'x'.repeat(250_001), at: 1 })).toMatchObject({ status: 413, error: 'too-big' });
  expect(await call('/save', { id: A, game: 'one', data: '€'.repeat(100_000), at: 1 })).toMatchObject({ status: 413, error: 'too-big' });
});

test('a request that is too large is refused, with or without a length on it', async () => {
  const raw = JSON.stringify({ id: A, game: 'one', add: 1, pad: 'x'.repeat(600_000) });
  expect(await call('/play', null, { raw })).toMatchObject({ status: 413, error: 'too-big' });
  const stream = new Blob([raw]).stream();
  const res = await worker.fetch(new Request('https://gamebench.party/api/play', { method: 'POST', body: stream, duplex: 'half' }), env, {});
  expect(res.status).toBe(413);
  expect(db.query('SELECT COUNT(*) AS n FROM play').get().n).toBe(0);
});

test('no saves are taken while the database is filling up, and play time still is', async () => {
  await call('/code', { id: A });
  size = 2_500_000_000;
  expect((await call('/save', { id: A, game: 'one', data: 'j:1', at: 1 })).status).toBe(200); // this write shows the size
  expect(await call('/save', { id: A, game: 'one', data: 'j:2', at: 2 })).toMatchObject({ status: 507, error: 'full' });
  expect((await call('/play', { id: A, game: 'one', add: 30 })).seconds).toBe(30);
  size = 50_000;
  later(601);
  expect((await call('/save', { id: A, game: 'one', data: 'j:3', at: 3 })).status).toBe(200);
});

// ---------------------------------------------------------------- limits and origins

test('a network address over its limit is refused, and codes have a limit of their own', async () => {
  const seen = { LIMIT: [], LIMIT_RARE: [] };
  let allow = true;
  for (const name of Object.keys(seen)) env[name] = { limit: async ({ key }) => { seen[name].push(key); return { success: allow }; } };
  expect((await call('/play', { id: A, game: 'one', add: 30 })).status).toBe(200);
  expect((await call('/link', { id: A, code: 'a-b-c-d' }, { headers: { 'CF-Connecting-IP': '2001:db8:1:2:3:4:5:6' } })).status).toBe(404);
  expect(seen).toEqual({ LIMIT: ['203.0.113.7', '2001:db8:1:2'], LIMIT_RARE: ['2001:db8:1:2'] });
  allow = false;
  expect(await call('/play', { id: A, game: 'one', add: 30 })).toMatchObject({ status: 429, error: 'slow-down' });
  expect((await call('/stats', null, { method: 'GET' })).status).toBe(200); // reading the statistics has no limit
});

test('an IPv6 address counts as its first half', () => {
  expect(network('198.51.100.4')).toBe('198.51.100.4');
  expect(network('2001:0db8:00a1:0002:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:a1:2');
  expect(network('2001:db8::1')).toBe('2001:db8:0:0');
  expect(network('2001:db8::1:2:3:4:5')).toBe('2001:db8:0:1');
  expect(network('::1')).toBe('0:0:0:0');
  expect(network('2001:DB8:1:2::')).toBe('2001:db8:1:2');
});

test('only the listed origins may read the answers', async () => {
  expect(allows('https://gamebench.party', 'https://gamebench.party')).toBe(true);
  expect(allows('https://gamebench.party', 'https://gamebench.party.evil.example')).toBe(false);
  expect(allows('https://gamebench.party', 'http://localhost:4190')).toBe(false);
  expect(allows('https://gamebench.party', null)).toBe(false);
  expect(allows('https://gamebench.party,http://localhost:*', 'http://localhost:4190')).toBe(true);
  expect(allows('https://gamebench.party,http://localhost:*', 'http://localhost:80.evil.example')).toBe(false);
  expect(allows('https://gamebench.party,http://localhost:*', 'http://localhost.evil.example')).toBe(false);
  const ok = await call('/stats', null, { method: 'GET', headers: { Origin: 'https://gamebench.party' } });
  expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('https://gamebench.party');
  const other = await call('/stats', null, { method: 'GET', headers: { Origin: 'https://evil.example' } });
  expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
  expect(other.headers.get('X-Content-Type-Options')).toBe('nosniff');
});

test('text meant for the database or the page is refused, not run', async () => {
  expect((await call('/play', { id: "x'; DROP TABLE play;--aaaa", game: 'one', add: 5 })).error).toBe('bad-id');
  expect((await call('/play', { id: A, game: "one' OR 1=1--", add: 5 })).error).toBe('unknown-game');
  expect((await call('/vote', { id: A, winner: '<script>', loser: 'one' })).error).toBe('unknown-game');
  expect((await call('/link', { id: A, code: "' OR 1=1 --" })).error).toBe('unknown-code');
  expect((await call('/play', [1, 2])).error).toBe('bad-id');
  expect((await call('/play', null, { raw: 'not json' })).error).toBe('bad-json');
  expect((await call('/__proto__', {})).status).toBe(404);
  expect((await call('/constructor', {})).status).toBe(404);
  expect(db.query('SELECT COUNT(*) AS n FROM play').get().n).toBe(0);
});
