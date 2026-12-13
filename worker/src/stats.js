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

// The points on the score scale for one unit of a game's log strength: 400 points is 10 times the strength.
const POINTS = 400 / Math.LN10;
// How many standard errors each way the range of a score goes: 95 in 100.
const Z = 1.96;

// The inverse of a square matrix (rows of numbers), or null if it has none.
function inverse(m) {
  const n = m.length;
  const a = m.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c += 1) {
    let top = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(a[r][c]) > Math.abs(a[top][c])) top = r;
    if (Math.abs(a[top][c]) < 1e-12) return null;
    [a[c], a[top]] = [a[top], a[c]];
    const d = a[c][c];
    for (let j = 0; j < 2 * n; j += 1) a[c][j] /= d;
    for (let r = 0; r < n; r += 1) {
      if (r === c || !a[r][c]) continue;
      const f = a[r][c];
      for (let j = 0; j < 2 * n; j += 1) a[r][j] -= f * a[c][j];
    }
  }
  return a.map((row) => row.slice(n));
}

// votes: [{ a, b, winner, n }] (n people chose winner from the pair a, b), { reference, min } →
//   { game: { votes, wins, score, low, high, ranked, place, rank } }
//   score   like a chess rating: a game 400 above another is chosen over it 10 times in 11.
//           null for a game that can't be compared with the reference (see below).
//   low, high  the range the score is in, 95 times in 100, given the votes so far.
//   ranked  the game has a place: it has a score and at least min votes.
//   place   its place among the ranked games, 1 the best; games with the same score share one.
//   rank    [best, worst]: the places it could have. Another game is above it for sure only when
//           the difference between the two is larger than its own uncertainty.
//
// The Bradley–Terry model: each game has a strength, and the chance one is chosen over another is its
// share of the two strengths. Unlike a running Elo score, the order the votes came in doesn't matter.
// Each pair that was voted on starts with half a vote each way, so a game with no wins yet still gets
// a score, and a few votes don't swing it far.
//
// The votes only say how far apart games are, so one point of the scale has to be fixed. With a
// reference game, that game is 1500 for good and every score is a distance from it: a new game
// then doesn't move the old scores. A game has a score only if votes join it to the reference,
// directly or through other games. Without a reference, the middle of each group of joined games
// is 1500.
//
// The ranges come from the same model: how sharply the votes pin each difference down (the
// curvature of the likelihood at the scores, inverted). Few votes give a wide range.
export function ratings(votes, { reference = null, min = 0 } = {}) {
  const stat = {};
  const names = [];
  const index = (g) => {
    if (!stat[g]) { stat[g] = { votes: 0, wins: 0, score: null }; names.push(g); }
    return names.indexOf(g);
  };
  const tally = []; // [winner, loser, n]
  for (const v of votes) {
    const loser = v.winner === v.a ? v.b : v.a;
    tally.push([index(v.winner), index(loser), v.n]);
    stat[v.a].votes += v.n;
    stat[v.b].votes += v.n;
    stat[v.winner].wins += v.n;
  }
  const size = names.length;
  // w[i][j]: how often i was chosen over j, with the half vote each way for a pair that was voted on.
  const w = names.map(() => new Array(size).fill(0));
  for (const [x, y] of tally) if (!w[x][y] && !w[y][x]) { w[x][y] = 0.5; w[y][x] = 0.5; }
  for (const [x, y, n] of tally) w[x][y] += n;
  const met = names.map((_, i) => names.map((__, j) => j).filter((j) => w[i][j] + w[j][i] > 0));

  // The groups of games that votes join together.
  const group = new Array(size).fill(-1);
  const groups = [];
  for (let i = 0; i < size; i += 1) {
    if (group[i] >= 0) continue;
    const members = [];
    const todo = [i];
    group[i] = groups.length;
    while (todo.length) {
      const g = todo.pop();
      members.push(g);
      for (const o of met[g]) if (group[o] < 0) { group[o] = groups.length; todo.push(o); }
    }
    groups.push(members);
  }

  // The strengths, each round from the last one's, until they stop moving.
  let strength = new Array(size).fill(1);
  for (let round = 0; round < 500; round += 1) {
    const next = strength.map((_, g) => {
      let won = 0;
      let games = 0;
      for (const o of met[g]) {
        won += w[g][o];
        games += (w[g][o] + w[o][g]) / (strength[g] + strength[o]);
      }
      return games ? won / games : 1;
    });
    // Keep the middle of each group at 1, so the numbers stay in reach.
    for (const members of groups) {
      const mean = Math.exp(members.reduce((n, g) => n + Math.log(next[g]), 0) / members.length);
      for (const g of members) next[g] /= mean;
    }
    const moved = Math.max(0, ...next.map((s, g) => Math.abs(s - strength[g])));
    strength = next;
    if (moved < 1e-10) break;
  }

  const anchor = reference === null ? -1 : names.indexOf(reference);
  const level = strength.map(Math.log); // per group, around 0
  const spread = names.map(() => new Array(size).fill(0)); // how uncertain each pair of levels is, together
  const scored = [];
  for (const members of groups) {
    const fixed = members.includes(anchor);
    if (reference !== null && !fixed) continue; // nothing joins these games to the reference
    // How much the votes say about each level: more votes, and closer games, say more.
    const count = members.length;
    const info = members.map(() => new Array(count).fill(0));
    members.forEach((g, i) => members.forEach((o, j) => {
      if (i === j || !(w[g][o] + w[o][g])) return;
      const p = strength[g] / (strength[g] + strength[o]);
      const weight = (w[g][o] + w[o][g]) * p * (1 - p);
      info[i][i] += weight;
      info[i][j] -= weight;
    }));
    let cov;
    if (fixed) {
      // The reference doesn't move: the others' uncertainty is that of their distance from it.
      const rest = members.map((_, i) => i).filter((i) => members[i] !== anchor);
      const inv = inverse(rest.map((i) => rest.map((j) => info[i][j]))) || rest.map(() => rest.map(() => 0));
      cov = members.map(() => new Array(count).fill(0));
      rest.forEach((i, x) => rest.forEach((j, y) => { cov[i][j] = inv[x][y]; }));
      const base = level[anchor];
      for (const g of members) level[g] -= base;
    } else {
      // The middle of the group doesn't move.
      const inv = inverse(info.map((row) => row.map((x) => x + 1 / count))) || info.map((row) => row.map(() => 0));
      cov = inv.map((row) => row.map((x) => x - 1 / count));
    }
    members.forEach((g, i) => members.forEach((o, j) => { spread[g][o] = cov[i][j]; }));
    for (const g of members) {
      const s = stat[names[g]];
      const error = Z * Math.sqrt(Math.max(0, spread[g][g])) * POINTS;
      s.score = Math.round(1500 + level[g] * POINTS);
      s.low = Math.round(1500 + level[g] * POINTS - error);
      s.high = Math.round(1500 + level[g] * POINTS + error);
      scored.push(g);
    }
  }

  // Places are among the games of one group: games that no votes join can't be put in order.
  for (const g of scored) stat[names[g]].ranked = stat[names[g]].votes >= min;
  for (const g of scored.filter((x) => stat[names[x]].ranked)) {
    const others = scored.filter((o) => o !== g && group[o] === group[g] && stat[names[o]].ranked);
    // o is above g for sure when the difference is larger than the two are uncertain, taken together.
    const clear = (hi, lo) => level[hi] - level[lo] > Z * Math.sqrt(Math.max(0, spread[hi][hi] + spread[lo][lo] - 2 * spread[hi][lo]));
    const s = stat[names[g]];
    s.place = 1 + others.filter((o) => stat[names[o]].score > s.score).length;
    s.rank = [1 + others.filter((o) => clear(o, g)).length, 1 + others.length - others.filter((o) => clear(g, o)).length];
  }
  return stat;
}
