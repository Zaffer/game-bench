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
