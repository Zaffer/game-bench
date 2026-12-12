// What the rank page shows, worked out from the rows of the database. Pure functions, no database here.

// The play times people are counted at, in seconds: how many played at least this long.
export const REACH = [60, 300, 900, 1800, 3600];
// Shorter than this isn't counted as having played.
export const PLAYED = 10;

const median = (sorted) => {
  if (!sorted.length) return 0;
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

const DAY = 86400;
const MONTH = 30 * DAY;

// plays: [{ game, seconds, input, days, last }], now in seconds →
//   { game: { players, seconds, median, reach, input, back, day, month } }
//   seconds: everyone's play time added up. reach: { 60: n, … }. back: how many played on a second day.
//   day, month: how many played in the last 24 hours and the last 30 days.
export function games(plays, now) {
  const by = new Map();
  for (const p of plays) {
    if (p.seconds < PLAYED) continue;
    if (!by.has(p.game)) by.set(p.game, []);
    by.get(p.game).push(p);
  }
  const out = {};
  for (const [game, rows] of by) {
    const times = rows.map((r) => r.seconds).sort((x, y) => x - y);
    const input = {};
    for (const r of rows) if (r.input) input[r.input] = (input[r.input] || 0) + 1;
    out[game] = {
      players: rows.length,
      seconds: times.reduce((n, t) => n + t, 0),
      median: median(times),
      reach: Object.fromEntries(REACH.map((t) => [t, times.filter((s) => s >= t).length])),
      input,
      back: rows.filter((r) => r.days > 1).length,
      day: rows.filter((r) => r.last > now - DAY).length,
      month: rows.filter((r) => r.last > now - MONTH).length,
    };
  }
  return out;
}

// The same for the whole site, a person who played three games counted once:
// plays: [{ person, seconds, last }] → { players, seconds, day, month }
export function site(plays, now) {
  const last = new Map(); // person → when they last played any game
  let seconds = 0;
  for (const p of plays) {
    if (p.seconds < PLAYED) continue;
    seconds += p.seconds;
    last.set(p.person, Math.max(last.get(p.person) || 0, p.last));
  }
  const since = (t) => [...last.values()].filter((at) => at > now - t).length;
  return { players: last.size, seconds, day: since(DAY), month: since(MONTH) };
}

// votes: [{ a, b, winner, n }] (n people chose winner from the pair a, b) →
//   { game: { votes, wins, score } }, score like a chess rating: 1500 is the middle of the field, and a
//   game 400 above another is chosen over it 10 times in 11.
//
// The Bradley–Terry model: each game has a strength, and the chance one is chosen over another is its
// share of the two strengths. Unlike a running Elo score, the order the votes came in doesn't matter.
// Each pair that was voted on starts with half a vote each way, so a game with no wins yet still gets
// a score, and a few votes don't swing it far.
export function ratings(votes) {
  const wins = new Map(); // "winner>loser" → n
  const stat = {};
  const seen = (g) => { stat[g] = stat[g] || { votes: 0, wins: 0 }; };
  for (const v of votes) {
    const loser = v.winner === v.a ? v.b : v.a;
    seen(v.a);
    seen(v.b);
    stat[v.a].votes += v.n;
    stat[v.b].votes += v.n;
    stat[v.winner].wins += v.n;
    wins.set(`${v.winner}>${loser}`, (wins.get(`${v.winner}>${loser}`) || 0) + v.n);
  }
  const names = Object.keys(stat);
  const pairs = new Set(votes.map((v) => `${v.a}|${v.b}`));
  const met = (x, y) => pairs.has(`${x}|${y}`) || pairs.has(`${y}|${x}`);
  const w = (x, y) => (met(x, y) ? 0.5 : 0) + (wins.get(`${x}>${y}`) || 0);

  let strength = Object.fromEntries(names.map((g) => [g, 1]));
  for (let round = 0; round < 200; round += 1) {
    const next = {};
    for (const g of names) {
      let won = 0;
      let games = 0;
      for (const o of names) {
        if (o === g || !met(g, o)) continue;
        won += w(g, o);
        games += (w(g, o) + w(o, g)) / (strength[g] + strength[o]);
      }
      next[g] = games ? won / games : 1;
    }
    // Keep the middle of the field at 1.
    const mean = Math.exp(names.reduce((n, g) => n + Math.log(next[g]), 0) / names.length);
    for (const g of names) next[g] /= mean;
    const moved = Math.max(...names.map((g) => Math.abs(next[g] - strength[g])));
    strength = next;
    if (moved < 1e-9) break;
  }
  for (const g of names) stat[g].score = Math.round(1500 + 400 * Math.log10(strength[g]));
  return stat;
}
