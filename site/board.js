// The scoreboard, the last numbers on the rank page: the models over time. Each model made one game
// from the prompt; the scoreboard sets the score of that game against the day the model came out,
// so the progress of the models shows.
//
// Two measures, each with its own chart, because they are on different scales:
//   the score from people's votes (worker/src/stats.js), with the range it is in;
//   the score of the AI play test (playtests/ in the repo), out of 10.
// The table under the charts has every number the charts show.
//
// The scoreboard names the models, and the rest of the page names the games. Which game a model
// made stays hidden here until the rank page shows it (after a vote on the game, or on request).

const NS = 'http://www.w3.org/2000/svg';

function h(tag, props, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}
function svg(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

const DAY = 86400e3;
const num = (n) => n.toLocaleString('en');
const day = (ms) => new Date(ms).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const span = (seconds) => (seconds < 3600 ? `${Math.max(1, Math.round(seconds / 60))} min` : `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min`);
const minutes = (seconds) => `${Math.round(seconds / 60)} min`;

// What the scoreboard is drawn from, set by scoreboard().
let repo;
let api;
let reference = null;
let games = [];
let stats = null;
let visible = () => false; // whether the page shows which model made a game
let order = 'best'; // how the table is ordered: best, worst, newest or oldest

// ---------------------------------------------------------------- the chart

const measure = document.createElement('canvas').getContext('2d');
function textWidth(text, weight = 400, size = 12) {
  measure.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  return measure.measureText(text).width;
}

// Round steps for an axis that goes from lo to hi with about `about` lines.
function steps(lo, hi, about) {
  const raw = (hi - lo) / about;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw);
  const out = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step - 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

// The first days of months from the month of `from` to the month after `to`, `every` months apart.
function monthStarts(from, to, every) {
  const out = [];
  const d = new Date(from);
  let y = d.getUTCFullYear();
  let m = d.getUTCMonth();
  m -= m % every;
  for (;;) {
    const t = Date.UTC(y, m, 1);
    out.push(t);
    if (t > to) break;
    m += every;
    y += Math.floor(m / 12);
    m %= 12;
  }
  return out;
}

// A chart of points over time.
//   points  [{ x (ms), y, low?, high?, name, lines: [[label, value], …] }]
//   opts    { height: [wide, narrow], floor?, ceiling?, lines?: how many lines the y axis has, room?: the least space above
//           and below the values, line?: { y, name } a level to mark, label: what the chart shows }
// The step line is the best value up to each date. Each point shows its details on hover and on
// keyboard focus. Every point is named: beside it where there is room, further off on a thin line
// where there isn't, and as a last resort by a number that the key under the chart explains.
// Returns an element that draws itself again when its width changes.
function chart(points, opts) {
  const box = h('div', { className: 'plot' });
  const tip = h('div', { className: 'tip', hidden: true });
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);

  function draw() {
    const width = Math.max(280, Math.floor(box.clientWidth));
    const narrow = width < 520; // a phone: smaller names, and more height to put them in
    const height = opts.height[narrow ? 1 : 0];
    const size = narrow ? 11 : 12;
    const pad = { top: 18, right: narrow ? 10 : 18, bottom: 30, left: narrow ? 38 : 46 };
    const inner = { w: width - pad.left - pad.right, h: height - pad.top - pad.bottom };

    // Time: whole months, to today, so that the line of the best game runs up to now.
    const first = sorted[0].x;
    const last = Math.max(sorted[sorted.length - 1].x, Date.now());
    const monthsLong = (last - first) / (30.44 * DAY) + 2;
    const every = [1, 2, 3, 6, 12, 24, 60].find((e) => monthsLong / e <= Math.max(2, Math.floor(inner.w / 84))) || 120;
    const xTicks = monthStarts(first - 5 * DAY, last + 5 * DAY, every);
    const [x0, x1] = [xTicks[0], xTicks[xTicks.length - 1]];
    const x = (t) => pad.left + ((t - x0) / (x1 - x0)) * inner.w;

    const values = sorted.flatMap((p) => [p.y, p.low ?? p.y, p.high ?? p.y]).concat(opts.line ? [opts.line.y] : []);
    let lo = opts.floor ?? Math.min(...values);
    let hi = opts.ceiling ?? Math.max(...values);
    if (opts.floor == null) { const room = Math.max((hi - lo) * 0.12, opts.room || 1); lo -= room; hi += room; }
    const yTicks = steps(lo, hi, opts.lines || Math.max(2, Math.round(inner.h / 52)));
    const [y0, y1] = [yTicks[0], yTicks[yTicks.length - 1]];
    const y = (v) => pad.top + (1 - (v - y0) / (y1 - y0)) * inner.h;

    const month = (t, i) => {
      const d = new Date(t);
      const name = d.toLocaleDateString('en', { month: 'short', timeZone: 'UTC' });
      if (every >= 12) return String(d.getUTCFullYear());
      return i === 0 || d.getUTCMonth() < every ? `${name} ${d.getUTCFullYear()}` : name;
    };
    const grid = [
      yTicks.map((v) => [
        svg('line', { class: 'grid', x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v) }),
        svg('text', { class: 'tick', x: pad.left - 8, y: y(v) + 4, 'text-anchor': 'end' }, num(v)),
      ]),
      xTicks.map((t, i) => [
        svg('line', { class: 'grid', x1: x(t), x2: x(t), y1: pad.top + inner.h, y2: pad.top + inner.h + 5 }),
        svg('text', { class: 'tick', x: x(t), y: height - 8, 'text-anchor': i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle' }, month(t, i)),
      ]),
    ];

    // The best so far: a step up at each game that beats every game before it.
    const corners = []; // [x, y] in pixels
    let best = -Infinity;
    for (const p of sorted) {
      if (p.y <= best) continue;
      if (corners.length) corners.push([x(p.x), corners[corners.length - 1][1]]);
      corners.push([x(p.x), y(p.y)]);
      best = p.y;
    }
    const tail = corners[corners.length - 1];
    corners.push([Math.max(tail[0], Math.min(x(Date.now()), width - pad.right)), tail[1]]);
    const path = `M${corners.map((c) => c.join(',')).join('L')}`;

    // Names beside the points, where one fits without lying on a point, a range, a line or another name.
    const taken = sorted.map((p) => ({ l: x(p.x) - 8, r: x(p.x) + 8, t: y(p.high ?? p.y) - 8, b: y(p.low ?? p.y) + 8 }));
    corners.slice(1).forEach((c, i) => taken.push({
      l: Math.min(c[0], corners[i][0]) - 2, r: Math.max(c[0], corners[i][0]) + 2, t: Math.min(c[1], corners[i][1]) - 2, b: Math.max(c[1], corners[i][1]) + 2,
    }));
    const hits = (b) => taken.some((o) => b.l < o.r && b.r > o.l && b.t < o.b && b.b > o.t);
    // The name of the reference line goes at the end of the line that has room for it.
    let lineName = null;
    if (opts.line) {
      const w = textWidth(opts.line.name);
      const ly = y(opts.line.y);
      const right = { l: width - pad.right - w - 4, r: width - pad.right, t: ly - 20, b: ly - 2 };
      const left = { l: pad.left, r: pad.left + w + 4, t: ly - 20, b: ly - 2 };
      const at = [right, left].find((b) => !hits(b)); // with no room at either end, the text above the chart says it
      if (at) {
        taken.push(at);
        lineName = svg('text', { class: 'tick', x: at === left ? pad.left + 2 : width - pad.right, y: ly - 6, 'text-anchor': at === left ? 'start' : 'end' }, opts.line.name);
      }
    }
    const names = [];
    const numbered = [];
    const lineHeight = size + 4;
    sorted.forEach((p, i) => {
      const w = textWidth(p.name, 600, size);
      const [px, py] = [x(p.x), y(p.y)];
      const [top, bottom] = [y(p.high ?? p.y), y(p.low ?? p.y)];
      const ranged = bottom - top > 1;
      const inside = (l) => Math.max(pad.left, Math.min(width - 2 - w, l));
      // Beside the point, then above and below it, then further off, joined to the point by a line.
      const beside = [{ l: px + 11, t: py - lineHeight / 2 }, { l: px - 11 - w, t: py - lineHeight / 2 }];
      const near = [{ l: inside(px - w / 2), t: top - 9 - lineHeight }, { l: inside(px - w / 2), t: bottom + 9 }];
      const spots = ranged ? [...beside, ...near] : [...near, ...beside];
      for (let level = 1; level <= 6; level += 1) {
        for (const shift of [0, -0.5, 0.5]) {
          const l = inside(px - w / 2 + shift * (w - 12));
          spots.push({ l, t: top - 9 - lineHeight - level * (lineHeight + 2), lead: 'up' }, { l, t: bottom + 9 + level * (lineHeight + 2), lead: 'down' });
        }
      }
      const fits = spots.find((s) => {
        const b = { l: s.l - 3, r: s.l + w + 3, t: s.t, b: s.t + lineHeight };
        if (b.l < pad.left - 3 || b.r > width + 1 || b.t < 0 || b.b > pad.top + inner.h) return false;
        if (hits(b)) return false;
        if (!s.lead) return true;
        // The line to the name: straight up or down from the point, clear of everything but its own point.
        s.x = Math.max(s.l + 4, Math.min(s.l + w - 4, px));
        const line = s.lead === 'up' ? { l: s.x - 2, r: s.x + 2, t: b.b, b: top - 8 } : { l: s.x - 2, r: s.x + 2, t: bottom + 8, b: b.t };
        return !taken.some((o, n) => n !== i && line.l < o.r && line.r > o.l && line.t < o.b && line.b > o.t);
      });
      if (!fits) { numbered.push(p); return; }
      taken.push({ l: fits.l - 3, r: fits.l + w + 3, t: fits.t, b: fits.t + lineHeight });
      if (fits.lead) {
        const [from, to] = fits.lead === 'up' ? [top - 8, fits.t + lineHeight] : [bottom + 8, fits.t];
        taken.push({ l: Math.min(px, fits.x) - 2, r: Math.max(px, fits.x) + 2, t: Math.min(from, to), b: Math.max(from, to) });
        names.push(svg('line', { class: 'lead', x1: px, y1: from, x2: fits.x, y2: to }));
      }
      names.push(svg('text', { class: 'name', x: fits.l, y: fits.t + size, style: `font-size:${size}px` }, p.name));
    });
    // The points with no room for a name at all: a number, and the name in the key under the chart.
    numbered.forEach((p, i) => {
      const [px, py] = [x(p.x), y(p.y)];
      names.push(svg('text', { class: 'name', x: px + 8, y: py - 7, style: `font-size:${size}px` }, String(i + 1)));
    });

    const show = (p, dot) => {
      tip.replaceChildren(
        h('strong', {}, p.value),
        h('span', {}, p.name),
        h('dl', {}, p.lines.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));
      tip.hidden = false;
      const left = x(p.x) + 14 + tip.offsetWidth > width ? x(p.x) - 14 - tip.offsetWidth : x(p.x) + 14;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = `${Math.max(0, Math.min(height - tip.offsetHeight, y(p.y) - tip.offsetHeight / 2))}px`;
      dot.classList.add('on');
    };
    const hide = (dot) => { tip.hidden = true; dot.classList.remove('on'); };

    const marks = sorted.map((p) => {
      const dot = svg('circle', { class: 'dot', cx: x(p.x), cy: y(p.y), r: 5 });
      const hit = svg('circle', { class: 'hit', cx: x(p.x), cy: y(p.y), r: 14, tabindex: 0, role: 'img',
        'aria-label': `${p.name}: ${p.value}. ${p.lines.map(([k, v]) => `${k} ${v}`).join(', ')}.` });
      hit.addEventListener('pointerenter', () => show(p, dot));
      hit.addEventListener('pointerleave', () => hide(dot));
      hit.addEventListener('focus', () => show(p, dot));
      hit.addEventListener('blur', () => hide(dot));
      return {
        range: p.low != null && p.high !== p.low ? svg('line', { class: 'range', x1: x(p.x), x2: x(p.x), y1: y(p.low), y2: y(p.high) }) : null,
        dot,
        hit,
      };
    });

    box.replaceChildren(
      svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'group', 'aria-label': opts.label },
        grid,
        opts.line ? [
          svg('line', { class: 'ref', x1: pad.left, x2: width - pad.right, y1: y(opts.line.y), y2: y(opts.line.y) }),
          lineName,
        ] : null,
        svg('path', { class: 'best', d: path }),
        marks.map((m) => m.range),
        marks.map((m) => m.dot),
        names,
        marks.map((m) => m.hit)),
      ...(numbered.length ? [h('ol', { className: 'key' }, numbered.map((p) => h('li', {}, p.name)))] : []),
      tip);
  }

  let drawn = 0;
  box.fit = () => {
    const w = Math.floor(box.clientWidth);
    if (w && w !== drawn) { drawn = w; draw(); }
  };
  widths.observe(box);
  return box;
}

// Draws a chart again when its width changes, and lets go of a chart that has left the page.
const widths = new ResizeObserver((entries) => {
  for (const e of entries) {
    if (e.target.isConnected) e.target.fit(); else widths.unobserve(e.target);
  }
});

// ---------------------------------------------------------------- the scoreboard

const rating = (g) => (stats && stats.ratings[g.slug]) || null;
const scored = (g) => { const r = rating(g); return r && r.score != null ? r : null; };
const places = (r) => (r && r.ranked ? (r.rank[0] === r.rank[1] ? String(r.rank[0]) : `${r.rank[0]}–${r.rank[1]}`) : '');
const released = (g) => (g.released ? Date.parse(`${g.released}T00:00:00Z`) : null);
const range = (g, r) => (g.slug === reference ? 'fixed' : `${num(r.low)} to ${num(r.high)}`);
// The game a model made, for a chart's details: only when the page shows it.
const game = (g) => (visible(g.slug) ? [['Game', g.title]] : []);

const figure = (name, about, content) => h('div', { className: 'figure' }, h('h3', {}, name), h('p', { className: 'note' }, about), content);

function votesChart() {
  const points = games.filter((g) => scored(g) && released(g)).map((g) => {
    const r = rating(g);
    return {
      x: released(g), y: r.score, low: r.low, high: r.high, name: g.model, value: num(r.score),
      lines: [...game(g), ['Came out', day(released(g))], ['Range', range(g, r)], ['Votes', num(r.votes)], ['Place', places(r) || 'none yet']],
    };
  });
  const fixed = games.find((g) => g.slug === reference);
  const about = `People choose the better of two games, and the votes give each game a score. The bar through a point is the range its score is in, and the line is the best score up to each date.${fixed ? ` The game by ${fixed.model} is the reference: its score is always 1500.` : ''}`;
  if (!points.length) {
    const need = stats ? minutes(stats.minVote) : '5 min';
    return figure('Score from the votes', about,
      h('p', { className: 'chart empty' }, api ? `No votes yet. Play two games for ${need} each and choose the better one: the scores show here from the first vote.` : 'The votes are not counted yet.'));
  }
  return figure('Score from the votes', about,
    h('figure', { className: 'chart' }, chart(points, {
      height: [340, 400], room: 40, label: 'Score from the votes, by the date each model came out',
      line: fixed && { y: 1500, name: 'Reference: 1,500' },
    })));
}

function testChart() {
  const points = games.filter((g) => g.test && released(g)).map((g) => ({
    x: released(g), y: Math.round(g.test.score * 10) / 10, name: g.model, value: `${g.test.score.toFixed(1)} of 10`,
    lines: [...game(g), ['Came out', day(released(g))], ['Played by', g.test.by], ['Tested', day(Date.parse(`${g.test.date}T00:00:00Z`))]],
  }));
  if (!points.length) return null;
  return figure('AI play test',
    'An AI model played each game and gave it a score out of 10. This score needs no votes, but it is the opinion of one model. The line is the best score up to each date.',
    h('figure', { className: 'chart' }, chart(points, { height: [250, 300], floor: 0, ceiling: 10, lines: 5, label: 'AI play test score out of 10, by the date each model came out' })));
}

// The games in the order the visitor chose.
//   best, worst   by place, then by score; the games with no score come after them, by their AI play test.
//   newest, oldest  by the day the model came out; a game with no day comes last.
function ordered() {
  const rank = (g) => { const r = scored(g); return r ? [r.ranked ? 0 : 1, r.place ?? 0, -r.score] : [2, 0, -(g.test ? g.test.score : 0)]; };
  const flip = order === 'worst' || order === 'oldest' ? -1 : 1;
  return [...games].sort((p, q) => {
    if (order === 'newest' || order === 'oldest') {
      const [a, b] = [released(p), released(q)];
      if (a !== b) return a === null ? 1 : b === null ? -1 : flip * (b - a);
    }
    const [a, b] = [rank(p), rank(q)];
    return a[0] - b[0] || flip * (a[1] - b[1] || a[2] - b[2]);
  });
}

function table() {
  const any = (f) => games.some(f);
  const votes = any((g) => rating(g));
  const ranked = any((g) => scored(g)?.ranked);
  const cell = (value, n = true) => h('td', { className: n ? 'n' : '' }, value ?? '');
  const row = (g) => {
    const r = rating(g);
    const s = scored(g);
    return h('tr', {},
      ranked ? h('td', { className: 'place' }, places(s)) : null,
      h('th', { scope: 'row' }, g.model, g.slug === reference ? h('span', { className: 'tag' }, 'reference') : null),
      h('td', { className: `model${visible(g.slug) ? ' known' : ''}` }, visible(g.slug) ? h('a', { href: `#${g.slug}` }, g.title) : 'hidden'),
      cell(released(g) ? day(released(g)) : '', false),
      votes ? [
        cell(s ? num(s.score) : r ? h('span', { title: 'No votes join this game to the reference game yet.' }, 'no score') : ''),
        cell(s && range(g, s)),
        cell(r && num(r.votes)),
      ] : null,
      any((x) => x.test) ? cell(g.test && g.test.score.toFixed(1)) : null,
      cell(g.built.seconds >= 60 ? span(g.built.seconds) : ''),
      cell(h('a', { href: `https://github.com/${repo}/blob/${g.commit}/MEMO.md` }, g.prompt)));
  };
  const body = h('tbody', {}, ordered().map(row));
  const choice = h('select', { onchange: () => { order = choice.value; body.replaceChildren(...ordered().map(row)); } },
    [['best', 'Best first'], ['worst', 'Worst first'], ['newest', 'Newest first'], ['oldest', 'Oldest first']]
      .map(([value, name]) => h('option', { value, selected: value === order }, name)));
  return h('div', { className: 'figure' },
    h('div', { className: 'bar' }, h('h3', {}, 'All models'), games.length > 1 ? h('label', { className: 'order' }, 'Order ', choice) : null),
    h('div', { className: 'scroll' },
      h('table', { className: 'wide' },
        h('thead', {}, h('tr', {},
          ranked ? h('th', {}, 'Place') : null,
          h('th', {}, 'Model'), h('th', {}, 'Game'), h('th', {}, 'Came out'),
          votes ? [h('th', { className: 'n' }, 'Score'), h('th', { className: 'n' }, 'Range'), h('th', { className: 'n' }, 'Votes')] : null,
          any((g) => g.test) ? h('th', { className: 'n' }, 'AI test') : null,
          h('th', { className: 'n' }, 'Built in'), h('th', { className: 'n' }, 'Prompt'))),
        body)),
    h('p', { className: 'note' }, 'Which game a model made stays hidden until you vote on the game, or select "Show the models".',
      stats && stats.minRank ? ` A game gets a place when it has ${num(stats.minRank)} votes.` : ''));
}

function method() {
  const need = stats ? minutes(stats.minVote) : '5 min';
  return h('details', {},
    h('summary', {}, 'How the scores work'),
    h('p', {}, `People play two games and choose the better one. A vote counts only when the person played both games for ${need}.`),
    h('p', {}, `A vote says only which of two games is better, so the scores are distances between games and one game has to be the fixed point. ${reference ? 'The reference game is that point: its score is 1500 for good, and a new game doesn\'t move the scores of the old ones.' : 'The middle of the games is 1500.'} A game 400 points above another is chosen over it 10 times in 11.`),
    h('p', {}, 'The scores are worked out again from all the votes each time (the Bradley–Terry model), so the order the votes came in doesn\'t matter.'),
    h('p', {}, 'The range is where the score is 95 times in 100, given the votes so far. It gets narrower as more people vote. A game\'s place is one number only when its range is clear of the others; until then it is given as the places it could have, like 1–2.'),
    h('p', {}, 'Each game is one attempt by a model. Another attempt by the same model could be better or worse, so a score is about the game first, and about the model only as far as one game shows.'),
    h('p', {}, 'The AI play test is apart from the votes: one model played each game, without knowing which model made it, and scored it against the prompt.'));
}

// What the scoreboard section holds, or nothing when there is nothing to show yet.
//   from  { repo, api, reference, games, stats, visible(slug) }
export function scoreboard(from) {
  ({ repo, api, reference, games, stats, visible } = from);
  if (stats && stats.reference !== undefined) reference = stats.reference; // what the scores were worked out with
  if (!games.some((g) => g.released && (g.test || scored(g)))) return [];
  return [
    h('div', { className: 'bar' }, h('h2', {}, 'Scoreboard')),
    h('p', { className: 'note about' }, 'How good a game each model made from the same prompt, against the date the model came out.'),
    votesChart(), testChart(), table(), method(),
  ];
}
