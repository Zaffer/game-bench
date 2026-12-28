// The scoreboard, the last numbers on the rank page: the games over time. It sets the score of each
// game against one of two dates, which the visitor chooses:
//   the day its model came out, so the progress of the models shows;
//   the day the game was made, so it shows if the games get better as the prompt changes.
//
// A model can have more than one game: from another version of the prompt, or another attempt at the
// same one. Each game keeps its own score, and a model has no score of its own. By the models' dates
// the charts put a model's games side by side on its date and name the model once. By the games' dates
// each game is at its own date, named by its model and the version of its prompt, with a thin line
// from each game of a model to its next. The table keeps a model's games together.
//
// Two measures, each with its own chart, because they are on different scales:
//   the score from people's votes (worker/src/stats.js), with the range it is in;
//   the score of the agent play test (playtests/ in the repo), out of 10.
// The table under the charts has every number the charts show.
//
// The plain page has no charts. Each has a table in its place: its points in the order of their
// dates, with the best score up to each date. The visitor chooses between the two dates there too.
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
// How long a new vote can take to show: the data service works the scores out again that often.
export const lag = (stats) => `A new vote shows within ${minutes(stats.age ?? 300)}.`;

// What the scoreboard is drawn from, set by scoreboard().
let repo;
let api;
let reference = null;
let fixCost = 0;
let games = [];
let stats = null;
let visible = () => false; // whether the page shows which model made a game
let plain = false; // the page without styles: a table in the place of each chart
// The date the charts set the scores against: when the model came out, or when the game was made.
let axis = 'model';
try { if (localStorage.getItem('gb:axis') === 'game') axis = 'game'; } catch (e) { /* no storage: the models' dates */ }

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

// The first moments of days (UTC) from the day of `from` to the first one after `to`, `every` days apart.
function dayStarts(from, to, every) {
  const out = [];
  for (let t = Math.floor(from / DAY) * DAY; ; t += every * DAY) {
    out.push(t);
    if (t > to) break;
  }
  return out;
}

// A chart of points over time.
//   points  [{ x (ms), y, low?, high?, name, order?, group?, lines: [[label, value], …] }]
//   opts    { height: [wide, narrow], floor?, ceiling?, lines?: how many lines the y axis has, room?: the least space above
//           and below the values, line?: { y, name } a level to mark, label: what the chart shows,
//           joined?: a thin line goes from each point to the next one of its `group` }
// The step line is the best value up to each date. Each point shows its details on hover and on
// keyboard focus. Every point is named: beside it where there is room, further off on a thin line
// where there isn't, and as a last resort by a number that the key under the chart explains.
// The points with one name and one date are one set (the games of one model): they are side by side,
// in their `order`, joined by a thin line, and the name is there once for all of them.
// The time axis has whole months, or whole days when all the points are within a few weeks.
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

    // Time, to today, so that the line of the best game runs up to now: whole months, or whole days
    // when it is all within a few weeks (months would put every point in one corner).
    const first = sorted[0].x;
    const last = Math.max(sorted[sorted.length - 1].x, Date.now());
    const daily = last - first < 45 * DAY;
    const fit = Math.max(2, Math.floor(inner.w / (daily ? 100 : 84))); // how many dates the axis has room for: a day's name is longer
    const long = daily ? (last - first) / DAY + 2 : (last - first) / (30.44 * DAY) + 2;
    const every = daily ? [1, 2, 3, 4, 7, 14].find((e) => long / e <= fit) || 28
      : [1, 2, 3, 6, 12, 24, 60].find((e) => long / e <= fit) || 120;
    const xTicks = daily ? dayStarts(first - DAY / 4, last + DAY / 4, every) : monthStarts(first - 5 * DAY, last + 5 * DAY, every);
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
      if (daily) return i === 0 ? day(t) : d.toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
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

    // The sets, and where each point is: the points of a set are side by side, around their date.
    const sets = new Map();
    for (const p of sorted) {
      const key = `${p.name}\n${p.x}`;
      sets.set(key, [...(sets.get(key) || []), p]);
    }
    const at = new Map();
    for (const set of sets.values()) {
      set.sort((p, q) => (p.order ?? 0) - (q.order ?? 0));
      set.forEach((p, i) => at.set(p, x(p.x) + (i - (set.length - 1) / 2) * 11));
    }
    const px = (p) => at.get(p);
    // The thin lines: between the points of a set, or from each point of a group to its next in time.
    const groups = new Map();
    if (opts.joined) for (const p of sorted) groups.set(p.group, [...(groups.get(p.group) || []), p]);
    const joins = [...(opts.joined ? groups : sets).values()].flatMap((list) => list.slice(1).map((p, i) => [list[i], p]));

    // The best so far: a step up at each game that beats every game before it. A set has one step
    // at the most, at its best point: its points are at one date, so none of them is before another.
    const corners = []; // [x, y] in pixels
    let best = -Infinity;
    const tops = [...sets.values()].map((set) => set.reduce((a, p) => (p.y > a.y ? p : a)));
    for (const p of tops.sort((p, q) => px(p) - px(q) || p.y - q.y)) {
      if (p.y <= best) continue;
      if (corners.length) corners.push([px(p), corners[corners.length - 1][1]]);
      corners.push([px(p), y(p.y)]);
      best = p.y;
    }
    const tail = corners[corners.length - 1];
    corners.push([Math.max(tail[0], Math.min(x(Date.now()), width - pad.right)), tail[1]]);
    const path = `M${corners.map((c) => c.join(',')).join('L')}`;

    // Names beside the points, where one fits without lying on a point, a range, a line or another name.
    const taken = sorted.map((p) => ({ l: px(p) - 8, r: px(p) + 8, t: y(p.high ?? p.y) - 8, b: y(p.low ?? p.y) + 8 }));
    // A thin line can be long and slanted, so it takes the room of short pieces of itself, and not of the box around it.
    joins.forEach(([p, q]) => {
      const [ax, ay, bx, by] = [px(p), y(p.y), px(q), y(q.y)];
      const pieces = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 12));
      for (let i = 0; i < pieces; i += 1) {
        const [x1, y1, x2, y2] = [ax + ((bx - ax) * i) / pieces, ay + ((by - ay) * i) / pieces, ax + ((bx - ax) * (i + 1)) / pieces, ay + ((by - ay) * (i + 1)) / pieces];
        taken.push({ l: Math.min(x1, x2) - 2, r: Math.max(x1, x2) + 2, t: Math.min(y1, y2), b: Math.max(y1, y2) });
      }
    });
    corners.slice(1).forEach((c, i) => taken.push({
      l: Math.min(c[0], corners[i][0]) - 2, r: Math.max(c[0], corners[i][0]) + 2, t: Math.min(c[1], corners[i][1]) - 2, b: Math.max(c[1], corners[i][1]) + 2, best: true,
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
    for (const set of sets.values()) {
      const name = set[0].name;
      const w = textWidth(name, 600, size);
      const own = new Set(set.map((p) => sorted.indexOf(p)));
      // A name above is over the set's highest point, and a name below is under its lowest.
      const up = set.reduce((a, p) => (y(p.high ?? p.y) < y(a.high ?? a.y) ? p : a));
      const down = set.reduce((a, p) => (y(p.low ?? p.y) > y(a.low ?? a.y) ? p : a));
      const [top, bottom] = [y(up.high ?? up.y), y(down.low ?? down.y)];
      const [first, last] = [set[0], set[set.length - 1]];
      const ranged = set.length === 1 && bottom - top > 1;
      const inside = (l) => Math.max(pad.left, Math.min(width - 2 - w, l));
      // Beside the point, then above and below it, then further off, joined to the point by a line.
      // A set has its name beside it only when nothing else fits, since that looks like the name of one point.
      const beside = [{ l: px(last) + 11, t: y(last.y) - lineHeight / 2 }, { l: px(first) - 11 - w, t: y(first.y) - lineHeight / 2 }];
      const near = [{ l: inside(px(up) - w / 2), t: top - 9 - lineHeight }, { l: inside(px(down) - w / 2), t: bottom + 9 }];
      const spots = ranged ? [...beside, ...near] : set.length === 1 ? [...near, ...beside] : [...near];
      for (let level = 1; level <= 6; level += 1) {
        for (const shift of [0, -0.5, 0.5]) {
          spots.push(
            { l: inside(px(up) - w / 2 + shift * (w - 12)), t: top - 9 - lineHeight - level * (lineHeight + 2), lead: 'up' },
            { l: inside(px(down) - w / 2 + shift * (w - 12)), t: bottom + 9 + level * (lineHeight + 2), lead: 'down' });
        }
      }
      if (set.length > 1) spots.push(...beside);
      const spot = (over) => spots.find((s) => {
        const b = { l: s.l - 3, r: s.l + w + 3, t: s.t, b: s.t + lineHeight };
        if (b.l < pad.left - 3 || b.r > width + 1 || b.t < 0 || b.b > pad.top + inner.h) return false;
        if (hits(b)) return false;
        if (!s.lead) return true;
        // The line to the name: straight up or down from the point, clear of everything but its own points.
        s.from = px(s.lead === 'up' ? up : down);
        s.x = Math.max(s.l + 4, Math.min(s.l + w - 4, s.from));
        const line = s.lead === 'up' ? { l: s.x - 2, r: s.x + 2, t: b.b, b: top - 8 } : { l: s.x - 2, r: s.x + 2, t: bottom + 8, b: b.t };
        return !taken.some((o, n) => !own.has(n) && !(over && o.best) && line.l < o.r && line.r > o.l && line.t < o.b && line.b > o.t);
      });
      // Before a name becomes a number, its line may go over the line of the best so far.
      const fits = spot(false) || spot(true);
      if (!fits) { numbered.push({ name, x: px(last) + 8, y: y(last.y) - 7 }); continue; }
      taken.push({ l: fits.l - 3, r: fits.l + w + 3, t: fits.t, b: fits.t + lineHeight });
      if (fits.lead) {
        const [from, to] = fits.lead === 'up' ? [top - 8, fits.t + lineHeight] : [bottom + 8, fits.t];
        taken.push({ l: Math.min(fits.from, fits.x) - 2, r: Math.max(fits.from, fits.x) + 2, t: Math.min(from, to), b: Math.max(from, to) });
        names.push(svg('line', { class: 'lead', x1: fits.from, y1: from, x2: fits.x, y2: to }));
      }
      names.push(svg('text', { class: 'name', x: fits.l, y: fits.t + size, style: `font-size:${size}px` }, name));
    }
    // The names with no room at all: a number, and the name in the key under the chart.
    numbered.forEach((n, i) => {
      names.push(svg('text', { class: 'name', x: n.x, y: n.y, style: `font-size:${size}px` }, String(i + 1)));
    });

    const show = (p, dot) => {
      tip.replaceChildren(
        h('strong', {}, p.value),
        h('span', {}, p.name),
        h('dl', {}, p.lines.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));
      tip.hidden = false;
      const left = px(p) + 14 + tip.offsetWidth > width ? px(p) - 14 - tip.offsetWidth : px(p) + 14;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = `${Math.max(0, Math.min(height - tip.offsetHeight, y(p.y) - tip.offsetHeight / 2))}px`;
      dot.classList.add('on');
    };
    const hide = (dot) => { tip.hidden = true; dot.classList.remove('on'); };

    const marks = sorted.map((p) => {
      const dot = svg('circle', { class: 'dot', cx: px(p), cy: y(p.y), r: 5 });
      const hit = svg('circle', { class: 'hit', cx: px(p), cy: y(p.y), r: 14, tabindex: 0, role: 'img',
        'aria-label': `${p.name}: ${p.value}. ${p.lines.map(([k, v]) => `${k} ${v}`).join(', ')}.` });
      hit.addEventListener('pointerenter', () => show(p, dot));
      hit.addEventListener('pointerleave', () => hide(dot));
      hit.addEventListener('focus', () => show(p, dot));
      hit.addEventListener('blur', () => hide(dot));
      return {
        range: p.low != null && p.high !== p.low ? svg('line', { class: 'range', x1: px(p), x2: px(p), y1: y(p.low), y2: y(p.high) }) : null,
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
        joins.map(([p, q]) => svg('line', { class: 'join', x1: px(p), y1: y(p.y), x2: px(q), y2: y(q.y) })),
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

// A chart as a table, for the plain page: the points from the first date to the last, each with the
// best value up to its date, which is the chart's step line. The points of one date (the games of
// one model) are in their `order`, and all have the best of them.
//   opts  { label: what the chart shows, date: what the dates are, value: what the values are }
function series(points, opts) {
  const sorted = [...points].sort((p, q) => p.x - q.x || (p.order ?? 0) - (q.order ?? 0));
  const ranges = sorted.some((p) => p.range);
  const best = (p) => sorted.filter((q) => q.x <= p.x).reduce((a, q) => (q.y > a.y ? q : a));
  return h('table', {},
    h('caption', {}, opts.label),
    h('thead', {}, h('tr', {},
      h('th', {}, opts.date), h('th', {}, 'Model'), h('th', {}, 'Prompt'), h('th', {}, opts.value),
      ranges ? h('th', {}, 'Range') : null, h('th', {}, 'Best up to this date'))),
    h('tbody', {}, sorted.map((p) => h('tr', {},
      h('td', {}, day(p.x)), h('th', { scope: 'row' }, p.group), h('td', {}, p.prompt), h('td', {}, p.value),
      ranges ? h('td', {}, p.range ?? '') : null, h('td', {}, best(p).value)))));
}
// A chart, or on the plain page the table in its place.
const plot = (points, opts) => (plain
  ? series(points, { ...opts, date: axis === 'game' ? 'Game made' : 'Model came out' })
  : h('figure', { className: 'chart' }, chart(points, opts)));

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
const made = (g) => (g.built && g.built.at ? g.built.at * 1000 : null); // the model's last commit of its first work
// Where a game is in time, and what its point is called, by the date the visitor chose. By the games'
// dates a model's games are apart, so each is named with the version of its prompt too.
const when = (g) => (axis === 'game' ? made(g) : released(g));
const named = (g) => (axis === 'game' ? `${g.model} · ${g.prompt}` : g.model);
const dates = (g) => [...(axis === 'game' && made(g) ? [['Game made', day(made(g))]] : []), ...(released(g) ? [['Model came out', day(released(g))]] : [])];
const against = () => (axis === 'game' ? 'by the date each game was made' : 'by the date each model came out');
const range = (g, r) => (g.slug === reference ? 'fixed' : `${num(r.low)} to ${num(r.high)}`);
// The game a model made, for a chart's details: only when the page shows it. The version of the
// prompt is always there, since it is what tells a model's games apart.
const game = (g) => [...(visible(g.slug) ? [['Game', g.title]] : []), ['Prompt', g.prompt]];
// A model's games in the order they are side by side in a chart: by the version of the prompt
// ("0.4" before "0.10"), then by when they were made.
const version = (g) => String(g.prompt).split('.').map((n) => +n || 0);
function turn(p, q) {
  const [a, b] = [version(p), version(q)];
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0);
  return p.built.at - q.built.at;
}
const turns = () => new Map([...games].sort(turn).map((g, i) => [g.slug, i]));
// The games of each model together, in the order they have in `list`.
function byModel(list) {
  const sets = new Map();
  for (const g of list) sets.set(g.model, [...(sets.get(g.model) || []), g]);
  return [...sets.values()];
}

const figure = (name, about, content) => h('div', { className: 'figure' }, h('h3', {}, name), h('p', { className: 'note' }, about), content);

function votesChart(need) {
  const order = turns();
  const points = games.filter((g) => scored(g) && when(g)).map((g) => {
    const r = rating(g);
    return {
      x: when(g), y: r.score, low: r.low, high: r.high, name: named(g), group: g.model, order: order.get(g.slug), value: num(r.score),
      prompt: g.prompt, range: range(g, r),
      lines: [...game(g), ...dates(g), ['Range', range(g, r)], ['Votes', num(r.votes)], ['Place', places(r) || 'none yet']],
    };
  });
  const fixed = games.find((g) => g.slug === reference);
  const about = `People choose the better of two games, and the votes give each game a score. ${plain ? 'Each row has the range the score is in, and the best score up to its date.' : 'The bar through a point is the range its score is in, and the line is the best score up to each date.'}${fixed ? ' The first game is the reference: its score is always 1500.' : ''}${stats ? ` ${lag(stats)}` : ''}`;
  if (!points.length) {
    return figure('Score from the votes', about,
      h('p', { className: 'chart empty' }, api ? `No votes yet. Play two games for ${need} each and choose the better one: the scores show here from the first vote.` : 'The votes are not counted yet.'));
  }
  return figure('Score from the votes', about,
    plot(points, {
      height: [340, 400], room: 40, label: `Score from the votes, ${against()}`, value: 'Score', joined: axis === 'game',
      line: fixed && { y: 1500, name: 'Reference: 1,500' },
    }));
}

function testChart() {
  const order = turns();
  const points = games.filter((g) => g.test && when(g)).map((g) => ({
    x: when(g), y: Math.round(g.test.score * 10) / 10, name: named(g), group: g.model, order: order.get(g.slug), value: `${g.test.score.toFixed(1)} of 10`,
    prompt: g.prompt,
    lines: [...game(g), ...dates(g), ['Played by', g.test.by], ['Tested', day(Date.parse(`${g.test.date}T00:00:00Z`))]],
  }));
  if (!points.length) return null;
  return figure('Agent play test',
    `An agent played each game by itself and gave it a score out of 10. This score needs no votes, but it is the opinion of one agent. ${plain ? 'Each row has the best score up to its date.' : 'The line is the best score up to each date.'}`,
    plot(points, { height: [250, 300], floor: 0, ceiling: 10, lines: 5, label: `Agent play test score out of 10, ${against()}`, value: 'Agent test', joined: axis === 'game' }));
}

// The games from the best place down; the games with no score come after them, by their agent play test.
function ordered() {
  const rank = (g) => { const r = scored(g); return r ? [r.ranked ? 0 : 1, r.place ?? 0, -r.score] : [2, 0, -(g.test ? g.test.score : 0)]; };
  return [...games].sort((p, q) => { const [a, b] = [rank(p), rank(q)]; return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
}

function table() {
  const any = (f) => games.some(f);
  const votes = any((g) => rating(g));
  const ranked = any((g) => scored(g)?.ranked);
  const cell = (value, n = true) => h('td', { className: n ? 'n' : '' }, value ?? '');
  // A model's games are rows one after the other. Each row has the model's name, so that a row can be
  // read by itself. The styled page shows the name in the first of them only.
  const row = (g, i, set) => {
    const r = rating(g);
    const s = scored(g);
    const again = i ? ' again' : '';
    return h('tr', { className: i < set.length - 1 ? 'joined' : '' },
      ranked ? h('td', { className: 'place' }, places(s)) : null,
      h('th', { scope: 'row', className: again.trim() }, h('span', {}, g.model)),
      cell(h('a', { href: `https://github.com/${repo}/blob/${g.served}/MEMO.md` }, g.prompt), false),
      h('td', { className: `model${visible(g.slug) ? ' known' : ''}` }, visible(g.slug) ? h('a', { href: `#${g.slug}` }, g.title) : 'hidden',
        g.slug === reference ? [' ', h('span', { className: 'tag' }, 'reference')] : null),
      h('td', { className: again.trim() }, h('span', {}, released(g) ? day(released(g)) : '')),
      cell(made(g) ? day(made(g)) : '', false),
      votes ? [
        cell(s ? num(s.score) : r ? h('span', { title: 'No votes join this game to the reference game yet.' }, 'no score') : ''),
        cell(s && range(g, s)),
        cell(r && num(r.votes)),
      ] : null,
      any((x) => x.test) ? cell(g.test && g.test.score.toFixed(1)) : null,
      cell(g.built.seconds >= 60 ? span(g.built.seconds) : ''));
  };
  return h('div', { className: 'figure' },
    h('h3', {}, 'All games, by model'),
    h('div', { className: 'scroll' },
      h('table', { className: 'wide' },
        h('thead', {}, h('tr', {},
          ranked ? h('th', {}, 'Place') : null,
          h('th', {}, 'Model'), h('th', {}, 'Prompt'), h('th', {}, 'Game'), h('th', {}, 'Model came out'), h('th', {}, 'Game made'),
          votes ? [h('th', { className: 'n' }, 'Score'), h('th', { className: 'n' }, 'Range'), h('th', { className: 'n' }, 'Votes')] : null,
          any((g) => g.test) ? h('th', { className: 'n' }, 'Agent test') : null,
          h('th', { className: 'n' }, 'Built in'))),
        h('tbody', {}, byModel(ordered()).map((set) => set.map(row))))),
    h('p', { className: 'note' }, 'Which game a model made stays hidden until you vote on the game, or select "Show them now" in step 3 at the top of the page.',
      stats && stats.minRank ? ` A game gets a place when it has ${num(stats.minRank)} votes.` : ''));
}

function method(need) {
  return h('details', {},
    h('summary', {}, 'How the scores work'),
    h('p', {}, `People play two games and choose the better one. A vote counts only when the person played both games for ${need}.`),
    h('p', {}, `A vote says only which of two games is better, so the scores are distances between games and one game has to be the fixed point. ${reference ? 'The first game is that point, the reference: its score is 1500 for good, and a new game doesn\'t move the scores of the old ones.' : 'The middle of the games is 1500.'} A game 400 points above another is chosen over it 10 times in 11.`),
    h('p', {}, 'The scores are worked out again from all the votes each time (the Bradley–Terry model), so the order the votes came in doesn\'t matter.'),
    h('p', {}, 'The range is where the score is 95 times in 100, given the votes so far. It gets narrower as more people vote. A game\'s place is one number only when its range is clear of the others; until then it is given as the places it could have, like 1–2.'),
    h('p', {}, 'Each game is one attempt by a model at one version of the prompt. Another attempt could be better or worse, and the versions of the prompt are not the same, so a score is about the game first, and about the model only as far as its games show. A model with more than one game has no score of its own: each of its games has one.'),
    h('p', {}, `The agent play test is apart from the votes: one agent played each game by itself, without knowing which model made it, and scored it against the prompt. A game that got stuck and had to be fixed after its model had finished loses ${fixCost} of that score for each fix.`));
}

// What the scoreboard section holds. It is always on the page, also for a visitor who has played
// nothing: a genre with no votes and no play tests yet has its table, and the chart of the votes says
// that there are none.
//   from  { repo, api, reference, games, stats, need, visible(slug), plain }
//         games: those of one genre. reference: the game their scores are measured from, if there is one.
export function scoreboard(from) {
  const { need } = from;
  ({ repo, api, reference, fixCost = 0, games, stats, visible, plain = false } = from);
  const several = byModel(games).some((set) => set.length > 1);
  const more = several ? ' A model can have more than one game, each from its own attempt at the prompt.' : '';
  // The charts and the words over them are made again when the visitor changes the date. The table stays: it has both dates.
  const about = h('p', { className: 'note about' });
  const charts = h('div', {});
  const choice = [['model', 'Model dates'], ['game', 'Game dates']].map(([to, name]) => h('button', {
    type: 'button',
    onclick: () => {
      if (axis === to) return;
      axis = to;
      try { localStorage.setItem('gb:axis', to); } catch (e) { /* it is kept for this visit only */ }
      fill();
    },
  }, name));
  function fill() {
    choice.forEach((b, i) => {
      const on = (axis === 'game') === (i === 1);
      b.setAttribute('aria-pressed', String(on));
      if (plain) b.textContent = `${on ? '✓ ' : ''}${i ? 'Game dates' : 'Model dates'}`; // no styles show which is pressed
    });
    // What the charts show, and how to read them. The plain page has the tables, which need fewer words.
    const tables = ' The charts are not on the plain page: each has a table in its place, from the first date to the last.';
    about.textContent = axis === 'game'
      ? `How good the games are, against the date each game was made. The prompt changes over time, so this shows if the games get better with its newer versions${plain ? `.${tables}` : `: the number after a model's name is the version of the prompt its game was made from.${several ? ' A thin line goes from each game of a model to its next.' : ''}`}`
      : `How good the games of each model are, against the date the model came out.${more}${plain ? tables : several ? ' In the charts they are side by side on the model\'s date, joined by a line.' : ''}`;
    charts.replaceChildren(...[votesChart(need), testChart()].filter(Boolean));
  }
  fill();
  return [
    h('div', { className: 'bar' }, h('h2', {}, 'Scoreboard'),
      h('div', { className: 'choice', role: 'group', ariaLabel: 'The date the scores are set against' },
        plain ? choice.flatMap((b, i) => (i ? [' ', b] : [b])) : choice)), // no styles: a space keeps the two apart
    about, charts, table(), method(need),
  ];
}
