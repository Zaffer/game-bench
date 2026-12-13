// The statistics and the ratings (src/stats.js). Run with: bun test
import { expect, test } from 'bun:test';
import { games, ratings, site } from '../src/stats.js';

test('a game\'s numbers come from the people who played it for 10 seconds or more', () => {
  const now = 100 * 86400;
  const out = games([
    { game: 'a', seconds: 5, input: 'touch', days: 1, last: now },
    { game: 'a', seconds: 60, input: 'touch', days: 1, last: now - 3600 },
    { game: 'a', seconds: 400, input: 'gamepad', days: 3, last: now - 2 * 86400 },
    { game: 'a', seconds: 4000, input: null, days: 2, last: now - 40 * 86400 },
    { game: 'b', seconds: 30, input: 'keyboard', days: 1, last: now },
  ], now);
  expect(out.a).toEqual({
    players: 3,
    seconds: 4460,
    median: 400,
    reach: { 60: 3, 300: 2, 900: 1, 1800: 1, 3600: 1 },
    input: { touch: 1, gamepad: 1 },
    back: 2,
    day: 1,
    month: 2,
  });
  expect(out.b.players).toBe(1);
  expect(out.b.median).toBe(30);
});

test('the site\'s numbers count a person once, whatever number of games they played', () => {
  const now = 100 * 86400;
  expect(site([
    { person: 'p', game: 'a', seconds: 100, last: now - 40 * 86400 },
    { person: 'p', game: 'b', seconds: 200, last: now - 60 },
    { person: 'q', game: 'a', seconds: 50, last: now - 3 * 86400 },
    { person: 'r', game: 'a', seconds: 5, last: now },
  ], now)).toEqual({ players: 2, seconds: 350, day: 1, month: 2 });
});

test('an even number of players: the median is between the middle two', () => {
  expect(games([{ game: 'a', seconds: 100, days: 1 }, { game: 'a', seconds: 200, days: 1 }]).a.median).toBe(150);
});

test('games chosen equally often have the same score', () => {
  const r = ratings([{ a: 'x', b: 'y', winner: 'x', n: 7 }, { a: 'x', b: 'y', winner: 'y', n: 7 }]);
  expect(r.x.score).toBe(1500);
  expect(r.y.score).toBe(1500);
  expect(r.x).toMatchObject({ votes: 14, wins: 7 });
});

test('chosen 10 times in 11 is about 400 points apart', () => {
  const r = ratings([{ a: 'x', b: 'y', winner: 'x', n: 1000 }, { a: 'x', b: 'y', winner: 'y', n: 100 }]);
  expect(r.x.score - r.y.score).toBeGreaterThan(395);
  expect(r.x.score - r.y.score).toBeLessThan(405);
  expect(r.x.score + r.y.score).toBe(3000);
});

test('a game that was never chosen still gets a score, and one vote doesn\'t swing it far', () => {
  const r = ratings([{ a: 'x', b: 'y', winner: 'x', n: 1 }]);
  expect(r.y.score).toBeLessThan(r.x.score);
  expect(r.x.score - r.y.score).toBeLessThan(250);
  expect(r.y).toMatchObject({ votes: 1, wins: 0 });
});

test('three games are ordered through the pairs that were voted on', () => {
  const r = ratings([
    { a: 'x', b: 'y', winner: 'x', n: 30 }, { a: 'x', b: 'y', winner: 'y', n: 10 },
    { a: 'y', b: 'z', winner: 'y', n: 30 }, { a: 'y', b: 'z', winner: 'z', n: 10 },
  ]);
  expect(r.x.score).toBeGreaterThan(r.y.score);
  expect(r.y.score).toBeGreaterThan(r.z.score);
});

test('no votes, no ratings', () => {
  expect(ratings([])).toEqual({});
});

// ---------------------------------------------------------------- with a reference game

const pair = (a, b, forA, forB) => [{ a, b, winner: a, n: forA }, { a, b, winner: b, n: forB }].filter((v) => v.n);

test('the reference game is 1500, and the others are measured from it', () => {
  const r = ratings(pair('x', 'y', 100, 1000), { reference: 'x' });
  expect(r.x).toMatchObject({ score: 1500, low: 1500, high: 1500 });
  expect(r.y.score).toBeGreaterThan(1895);
  expect(r.y.score).toBeLessThan(1905);
});

test('a new game does not move the scores of the old ones', () => {
  const old = pair('x', 'y', 30, 10);
  const before = ratings(old, { reference: 'x' });
  const after = ratings([...old, ...pair('y', 'z', 5, 40)], { reference: 'x' });
  expect(after.y.score).toBe(before.y.score);
  expect(after.x.score).toBe(1500);
  expect(after.z.score).toBeGreaterThan(after.y.score);
  // Without a reference the middle moves with every game that joins.
  expect(ratings([...old, ...pair('y', 'z', 5, 40)]).y.score).not.toBe(ratings(old).y.score);
});

test('few votes give a wide range, many votes a narrow one', () => {
  const few = ratings(pair('x', 'y', 2, 1), { reference: 'x' }).y;
  const many = ratings(pair('x', 'y', 200, 100), { reference: 'x' }).y;
  expect(few.low).toBeLessThan(few.score);
  expect(few.high).toBeGreaterThan(few.score);
  expect(few.high - few.low).toBeGreaterThan(600);
  expect(many.high - many.low).toBeLessThan(100);
  // 200 of 300 is a clear lead: the whole range is below the reference.
  expect(many.high).toBeLessThan(1500);
  expect(few.high).toBeGreaterThan(1500);
});

test('games share places until the votes tell them apart', () => {
  const close = ratings(pair('x', 'y', 3, 2), { reference: 'x' });
  expect(close.x).toMatchObject({ ranked: true, place: 1, rank: [1, 2] });
  expect(close.y).toMatchObject({ ranked: true, place: 2, rank: [1, 2] });
  const clear = ratings([...pair('x', 'y', 80, 20), ...pair('y', 'z', 80, 20), ...pair('x', 'z', 95, 5)], { reference: 'x' });
  expect(clear.x.rank).toEqual([1, 1]);
  expect(clear.y.rank).toEqual([2, 2]);
  expect(clear.z.rank).toEqual([3, 3]);
});

test('a game that no votes join to the reference has no score', () => {
  const r = ratings([...pair('x', 'y', 5, 5), ...pair('p', 'q', 9, 1)], { reference: 'x' });
  expect(r.y.score).toBe(1500);
  expect(r.p).toEqual({ votes: 10, wins: 9, score: null });
  expect(r.q.score).toBeNull();
  // And with no votes for the reference at all, no game has one.
  expect(ratings(pair('p', 'q', 9, 1), { reference: 'x' }).p.score).toBeNull();
});

test('with a minimum, a game with too few votes has a score but no place', () => {
  const votes = [...pair('x', 'y', 30, 20), ...pair('x', 'z', 1, 2)];
  const r = ratings(votes, { reference: 'x', min: 20 });
  expect(r.z.ranked).toBe(false);
  expect(r.z.score).toBeGreaterThan(1500);
  expect(r.z.place).toBeUndefined();
  expect(r.x).toMatchObject({ ranked: true, place: 1, rank: [1, 2] });
  expect(r.y).toMatchObject({ ranked: true, place: 2, rank: [1, 2] });
  // Without the minimum the new game is in the places.
  expect(ratings(votes, { reference: 'x' }).z).toMatchObject({ ranked: true, place: 1 });
});

test('the ranges are the same whichever way the scale is fixed', () => {
  const votes = pair('x', 'y', 30, 10);
  const fixed = ratings(votes, { reference: 'x' }).y;
  const free = ratings(votes);
  // Around the middle each game takes half of the uncertainty of the difference.
  expect((free.y.high - free.y.low) * 2).toBeCloseTo(fixed.high - fixed.low, -1);
});
