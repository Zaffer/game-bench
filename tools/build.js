// Builds the site into dist/: the rank page (site/) at the root, and each game in games.json
// in its own folder, taken from its pinned commit. Run with Bun: bun tools/build.js
//
// games.json entry: { slug, model, released, genre, commit, prompt, reference?, started?, pauses?, title?, tagline? }
//   slug    the game's id: the folder the game is served from and the name of its branch (the game's
//           name, so neither says which model made it). The branch is what keeps the id from being
//           used twice: a model sees that the branch is there before it takes the name (the memo in prompts/).
//   model   the model's full name, as its maker's model card writes it
//           A model can have more than one game: from another version of the prompt, or another attempt
//           at the same one. Each is an entry of its own, with the same name here, written the same way:
//           the scoreboard puts the games with one name together.
//   released  the day the model came out (2026-11-09), for the scoreboard's chart over time
//   genre   the kind of game the prompt asked for ("ARPG", "Space Shooter"), written the same way in
//           each entry of the genre. The rank page shows one genre at a time, and each genre has its
//           own votes, its own ranking and its own scoreboard. The genres are in the order this file
//           first names them, and the first is the one a new visitor sees.
//   commit  the model's last commit: the game as its model made it. The play test, the scores, the
//           build time and the source link are of this commit. The site serves the branch at its last
//           commit, which is this one until a direct edit is pushed to the branch after it.
//   prompt  the version of the memo (prompts/MEMO_v0.5.md) the game was made from. From 0.5 the game that is served is
//           the dist/ folder of its branch, as its model committed it, and the rest of the branch is
//           its source: nothing of a game is built here. Before 0.5 the whole branch is served.
//   started when the model was started, if that wasn't straight after the commit its branch began from
//           (a time with its zone, like 2026-12-11T01:18:35-05:00); the build time is counted from it
//   pauses  the times the model was stopped at its usage limit and waited to go on: [[from, to], ...],
//           each a time with its zone. They are left out of the build time, and a break that is such
//           a pause doesn't end the model's first run. No commit can be inside one.
//   reference  true for the one game of its genre that the scores are measured from: it is 1500 for
//           good, and every other score of the genre is a distance from it (worker/src/stats.js).
//           In a genre with no such game, the middle of the games is 1500.
// title and tagline come from the game's game.json, else its web manifest, unless given here.
//
// playtests/<slug>.json: what a model found when it played the game, shown on the game's card and in
// the ranking: { commit, by, date, progress, summary, scores: [[name, 0 to 10], ...], faults: [text, ...], untested, fixes? }.
// It is left out when its commit is not the commit of the entry.
//   faults  what the tester found, in its own words. They stay as it wrote them.
//   fixes   ours, and not the tester's: faults that stopped play and were fixed after the model had
//           finished, oldest first: [{ commit, what }]. The tester may have found the fault, or a player.
//           The commits are on the branch fixes/<slug>, which begins from the entry's commit. The site
//           serves the last of them (or the game's own branch, once that goes on after the entry's
//           commit: it must then hold the fixes); the scores, the build time and the source link stay with the
//           model's own commit. Each fix takes FIX_COST off the score, and the play test on the game's
//           page shows that as a line under the scores, with the list of the fixes. A fix with
//           "free": true is of a fault that had a way round it: it is listed, and costs nothing.
//
// config.json: { site, x, api, count, check }
//   site   the address the site is served at (https://gamebench.party), for the tags that say what a link
//          to a page shows where it is shared (the share card, below). Left out: no such tags.
//   x      the account on X that the share cards name as the site's (@name), or left out for none.
//   api    the address of the data service (worker/): "/api" on the site's own domain, or "" while there is none.
//   check  the site key of the Turnstile widget that checks a person is there on a first visit, to the
//          rank page or to a game, and before a vote or a new cloud save code, or left out for no
//          check. (The widget's secret key is the Worker's.)
//   count  the address visits are counted at (a GoatCounter site's /count), or left out to count nothing.
//          The counter's script goes on the rank page and on each game's page. It sets no cookies.
// GB_API and GB_CHECK in the environment replace api and check, to try the site against a service on this computer.
//
// Each game is also opened once in a headless Chrome (the start test): script errors as it loads are
// noted, and a picture of its first screen is kept for the rank page (dist/shots/). CHROME in the
// environment names the browser; without one the test is skipped.
//
// The share card: what a link shows where it is shared (X, Slack, a chat). Each page gets Open Graph
// tags for it, which X reads too. A game's card has the game's cover, or its own first picture. The site's card is
// dist/card.jpg: a picture the same Chrome takes of a page made here, with the games' pictures in it.
// On X the card of a game and of the rank page is a player: X shows the page itself inside the post,
// to use there, with the picture before it is started. The other places show the picture.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, normalize } from 'path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');

function run(cmd, input) {
  const r = Bun.spawnSync(cmd, { cwd: root, stdin: input });
  if (r.exitCode !== 0) throw new Error(`${cmd.join(' ')}: ${r.stderr.toString().trim()}`);
  return r.stdout;
}
const git = (...args) => run(['git', ...args]).toString().trim();
// For a git command that answers with its exit code.
const gitOk = (...args) => Bun.spawnSync(['git', ...args], { cwd: root }).exitCode === 0;

// Every file under dir, as paths relative to it.
function files(dir, under = '') {
  return readdirSync(join(dir, under), { withFileTypes: true }).flatMap((e) => {
    const p = under ? `${under}/${e.name}` : e.name;
    return e.isDirectory() ? files(dir, p) : [p];
  });
}

const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch (e) { return null; } };

// The game's web manifest, found from its index.html: { json, dir } (dir: the manifest's folder, for its icon paths).
function manifest(dir) {
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  const link = /<link\b[^>]*\brel=["']manifest["'][^>]*>/i.exec(html);
  const href = link && /\bhref=["']([^"']+)["']/i.exec(link[0]);
  if (!href) return null;
  const json = readJson(join(dir, href[1]));
  return json && { json, dir: dirname(href[1]) };
}

// The largest icon that isn't maskable (maskable ones have padding), as a path inside the game's folder.
function icon(m) {
  if (!m || !Array.isArray(m.json.icons)) return null;
  const size = (i) => parseInt(i.sizes, 10) || 0;
  const best = m.json.icons.filter((i) => i.src && !/maskable/.test(i.purpose || '')).sort((a, b) => size(b) - size(a))[0];
  return best ? join(m.dir, best.src) : null;
}

const repo = process.env.GITHUB_REPOSITORY || /github\.com[:/](.+?)(\.git)?$/.exec(git('remote', 'get-url', 'origin'))[1];
const games = JSON.parse(readFileSync(join(root, 'games.json'), 'utf8'));
const config = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'));
const api = process.env.GB_API ?? config.api;
const check = (api && (process.env.GB_CHECK ?? config.check)) || undefined;
const counter = config.count ? `<script data-goatcounter="${config.count}" async src="https://gc.zgo.at/count.js"></script>` : '';

// ---------------------------------------------------------------- the share card

const site = config.site ? config.site.replace(/\/+$/, '') : '';
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// A page's own title and description, as text.
const text = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
function about(html) {
  const title = /<title>([^<]*)<\/title>/i.exec(html);
  const says = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html);
  return { title: title ? text(title[1]) : '', says: says ? text(says[1]) : '' };
}
// The tags for one page. path: the page's place on the site ('' for the rank page, 'legal/').
// picture: { path, alt, width?, height? } with a path in dist/, or none for a card of words alone.
// X has tags of its own for the title, the words and the picture, and takes them from the Open Graph
// tags when a page has none. Each page gets both, since X's old rules ask for its own on a player card.
// player: on X the card is the page itself, in a frame inside the post (a player card). X makes the
// frame as wide as the post, about 560 pixels on a desktop, and takes only its shape from the size
// given here. X's frame has limits: alert, confirm and prompt do nothing in it, and neither does a
// download or a pointer lock. Fullscreen works. The browser keeps the storage of a framed page apart,
// so the saves in a post are not those on the site.
const PLAYER = { width: 600, height: 600 };
function share({ path, title, says, picture, player }) {
  if (!site) return '';
  const tags = [
    `<link rel="canonical" href="${attr(`${site}/${path}`)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Game Bench">',
    `<meta property="og:title" content="${attr(title)}">`,
    `<meta property="og:description" content="${attr(says)}">`,
    `<meta property="og:url" content="${attr(`${site}/${path}`)}">`,
  ];
  if (picture) {
    tags.push(`<meta property="og:image" content="${attr(`${site}/${picture.path}`)}">`);
    if (picture.width) tags.push(`<meta property="og:image:width" content="${picture.width}">`, `<meta property="og:image:height" content="${picture.height}">`);
    tags.push(`<meta property="og:image:alt" content="${attr(picture.alt)}">`, `<meta name="twitter:image:alt" content="${attr(picture.alt)}">`);
  }
  tags.push(`<meta name="twitter:title" content="${attr(title)}">`, `<meta name="twitter:description" content="${attr(says)}">`);
  if (config.x) tags.push(`<meta name="twitter:site" content="${attr(config.x)}">`);
  if (player && picture) { // X shows no player without a picture
    tags.push(
      '<meta name="twitter:card" content="player">',
      `<meta name="twitter:player" content="${attr(`${site}/${path}`)}">`,
      `<meta name="twitter:player:width" content="${PLAYER.width}">`,
      `<meta name="twitter:player:height" content="${PLAYER.height}">`,
      `<meta name="twitter:image" content="${attr(`${site}/${picture.path}`)}">`,
    );
  } else tags.push(`<meta name="twitter:card" content="${picture ? 'summary_large_image' : 'summary'}">`);
  return tags.join('\n');
}
// The width and height of a JPEG picture, from the file's own first lines. → {} if they are not found.
function size(file) {
  try {
    const b = readFileSync(file);
    if (b[0] !== 0xff || b[1] !== 0xd8) return {};
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) return {};
      const mark = b[i + 1];
      if (mark === 0xff) i += 1; // a fill byte
      else if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      else if (mark === 0x01 || (mark >= 0xd0 && mark <= 0xd8)) i += 2; // a part with no length
      else i += 2 + b.readUInt16BE(i + 2);
    }
  } catch (e) { /* no such file */ }
  return {};
}
// Puts tags at the end of the head of one of the site's own pages.
function head(file, tags) {
  if (!tags) return;
  const page = join(dist, file);
  writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', () => `${tags}\n</head>`)); // a function, so a $ in the tags is only a $
}

// Adds the tracker (site/tracker.js) to a game's page, ahead of the game's own scripts, and the visit
// counter. The tags of the game's share card go at the end of the head, so the page's own first lines
// (the one that says how its text is written, most of all) stay near the top. They take the place of
// any the game has of its own: a picture's address in them must be the full one, which a game can't know.
function track(dir, slug, card) {
  const path = join(dir, 'index.html');
  let html = readFileSync(path, 'utf8');
  if (card) {
    html = html.replace(/<meta\b[^>]*\b(?:property|name)=["'](?:og|twitter):[^>]*>\s*|<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, '');
    if (!/<\/head>/i.test(html)) throw new Error(`${slug}: index.html has no </head> for the tags of the share card`);
    html = html.replace(/<\/head>/i, (end) => `${card}\n${end}`);
  }
  const tag = `<script src="../tracker.js" data-game="${slug}" data-api="${api}"${check ? ` data-check="${check}"` : ''}></script>${counter}`;
  const open = /<head\b[^>]*>/i.exec(html);
  const at = open ? open.index + open[0].length : 0;
  writeFileSync(path, `${html.slice(0, at)}\n${tag}${html.slice(at)}`);
}

// ---------------------------------------------------------------- the start test

const chrome = process.env.CHROME || ['google-chrome', 'chromium', 'chromium-browser'].map((name) => Bun.which(name)).find(Boolean);

// dist/ over HTTP, so a game runs as it will on the site: in its own folder, next to the others.
const server = chrome && Bun.serve({
  port: 0,
  async fetch(req) {
    let path = normalize(decodeURIComponent(new URL(req.url).pathname));
    if (path.endsWith('/')) path += 'index.html';
    const file = Bun.file(join(dist, path));
    return (await file.exists()) ? new Response(file) : new Response('Not found', { status: 404 });
  },
});

// Opens the game and waits 8 seconds of the page's own time. → { ok, errors } (errors: the first few
// uncaught script errors), or null if it couldn't be run. Writes the picture to shot.
async function start(slug, shot) {
  if (!chrome) return null;
  const log = await snap(`${slug}/`, shot, 1280, 720, 8000);
  const errors = [...log.matchAll(/CONSOLE[^"]*"(Uncaught [^"]*)"/g)].map((m) => m[1]);
  return existsSync(shot) ? { ok: !errors.length, errors: [...new Set(errors)].slice(0, 3) } : null;
}

// Opens a page of dist/ in a window of the given size, waits that long of the page's own time, and
// writes its picture to shot. → what the browser logged.
async function snap(path, shot, width, height, wait) {
  const profile = mkdtempSync(join(tmpdir(), 'game-bench-'));
  try {
    // No graphics card here, so WebGL is drawn in software: a game that needs WebGL can then start in the test too.
    const proc = Bun.spawn([chrome, '--headless', '--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--mute-audio',
      `--user-data-dir=${profile}`, `--window-size=${width},${height}`, `--virtual-time-budget=${wait}`, '--enable-logging=stderr',
      `--screenshot=${shot}`, `http://localhost:${server.port}/${path}`], { stdout: 'ignore', stderr: 'pipe', timeout: 90_000 });
    const log = await new Response(proc.stderr).text();
    await proc.exited;
    return log;
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
}

// The site's share card, 1200 by 630 (the shape X and the rest show a large card in): the mark, the
// name and one line on the left, and a wall of the games' pictures on the right. Every game has the
// same number of places on the wall, and no game is named. The type is Liberation Sans, which comes
// with Chrome on Linux, so the card is the same from this computer and from the deploy.
// → { path, alt, width, height }, or null when there is no browser to take the picture.
const CARD = { width: 1200, height: 630 };
async function card(list) {
  if (!chrome || !site) return null;
  const pictures = list.map((g) => [g.cover, ...(g.screens.length ? g.screens : [g.shot])].filter(Boolean)).filter((p) => p.length);
  if (!pictures.length) return null;
  const wall = Array.from({ length: 15 }, (_, i) => {
    const own = pictures[i % pictures.length];
    return own[Math.floor(i / pictures.length) % own.length];
  });
  const page = `<!doctype html>
<meta charset="utf-8">
<style>
html, body { margin: 0; width: ${CARD.width}px; height: ${CARD.height}px; overflow: hidden; background: #121118; color: #eeeaf6; font-family: 'Liberation Sans', Arial, Helvetica, sans-serif; }
.wall { position: absolute; left: 510px; top: -150px; width: 900px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; transform: rotate(-8deg); }
.wall img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 14px; box-shadow: 0 0 0 2px #2f2b3e; }
.shade { position: absolute; inset: 0; background: linear-gradient(90deg, #121118 42%, rgb(18 17 24 / 0.85) 55%, rgb(18 17 24 / 0.15) 78%); }
.words { position: absolute; left: 70px; top: 0; bottom: 0; width: 520px; display: flex; flex-direction: column; justify-content: center; gap: 30px; }
h1 { margin: 0; display: flex; align-items: center; gap: 22px; font-size: 80px; line-height: 1; letter-spacing: -2px; white-space: nowrap; }
h1 svg { flex: none; width: 110px; height: auto; fill: #ffb454; }
p { margin: 0; font-size: 36px; line-height: 1.3; color: #cfc9de; }
b { align-self: flex-start; padding: 16px 30px; border-radius: 999px; background: #ffb454; color: #1b1405; font-size: 32px; }
</style>
<div class="wall">${wall.map((src) => `<img src="${attr(src)}" alt="">`).join('')}</div>
<div class="shade"></div>
<div class="words">
<h1><svg viewBox="0 2 16 11" shape-rendering="crispEdges"><path fill-rule="evenodd" d="M1 2h14v1h1v9h-1v1h-4v-2h-6v2h-4v-1h-1v-9h1zM3 4v1h-1v2h1v1h2v-1h1v-2h-1v-1zM10 3h2v2h-2zM8 5h2v2h-2zM12 5h2v2h-2zM10 7h2v2h-2z"/></svg>Game Bench</h1>
<p>Ranking frontier models on one-shot games played by humans.</p>
<b>Play and vote</b>
</div>`;
  writeFileSync(join(dist, 'card.html'), page);
  try {
    await snap('card.html', join(dist, 'card.jpg'), CARD.width, CARD.height, 3000);
  } finally {
    rmSync(join(dist, 'card.html'));
  }
  return existsSync(join(dist, 'card.jpg')) ? { path: 'card.jpg', alt: 'Game Bench: ranking frontier models on one-shot games played by humans. Beside the name, pictures from the games.', ...CARD } : null;
}

// ---------------------------------------------------------------- the work behind a game

// A break between commits longer than this ends the first run: what comes after it is later edits.
const BREAK = 6 * 3600;

// From the times of the branch's own commits: { commits, built: { commits, seconds, date }, later }.
//   built  the first run: its commits, the time from its start to its last commit, and its day
//          (at: that last commit's time, to list the games by age). The entry's pauses are left out
//          of the time (paused: how long they were).
//          The start is the entry's "started" time if it has one, else the commit the branch began
//          from (the last one it shares with main, or its first commit: the commit of the prompt, made as the model was
//          started). If that commit is a long break before the model's first commit, the model was
//          started later than that, and the time is counted from its first commit.
//   later  the commits after a long break, or null: { commits, date }
const date = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);
// A branch with no history of its own (git worktree add --orphan) begins from its own first commit,
// the one with only the prompt in it: that commit then has the part of the commit of the prompt.
function work(commit, started, pauses = []) {
  const base = gitOk('merge-base', 'HEAD', commit) ? git('merge-base', 'HEAD', commit) : git('rev-list', '--max-parents=0', commit);
  const times = git('log', '--reverse', '--format=%ct', commit, `^${base}`).split('\n').filter(Boolean).map(Number);
  // The pauses, in seconds: the model was stopped at its usage limit, so the time is not work and not a break.
  const stops = pauses.map((p) => {
    const [a, b] = Array.isArray(p) ? p.map((t) => Date.parse(t) / 1000) : [];
    if (!(a < b)) throw new Error(`${JSON.stringify(p)} is not a pause: [from, to], each a time with its zone`);
    if (times.some((t) => t > a && t < b)) throw new Error(`a commit was made inside the pause ${JSON.stringify(p)}`);
    return [a, b];
  });
  // How much of the time from a to b the model was paused.
  const paused = (a, b) => stops.reduce((n, [x, y]) => n + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0);
  const gap = (a, b) => b - a - paused(a, b);
  let first = times.findIndex((t, i) => i > 0 && gap(times[i - 1], t) > BREAK);
  if (first < 0) first = times.length;
  let from = started ? Date.parse(started) / 1000 : +git('log', '-1', '--format=%ct', base);
  if (Number.isNaN(from)) throw new Error(`"${started}" is not a time`);
  if (times.length && (gap(from, times[0]) > BREAK || from > times[0])) [from] = times;
  const last = first ? times[first - 1] : 0;
  return {
    commits: times.length,
    built: { commits: first, seconds: first ? gap(from, last) : 0, paused: first ? paused(from, last) : 0, date: first ? date(last) : null, at: last },
    later: first < times.length ? { commits: times.length - first, date: date(times[times.length - 1]) } : null,
  };
}

// ---------------------------------------------------------------- the build

rmSync(dist, { recursive: true, force: true });
cpSync(join(root, 'site'), dist, { recursive: true });
writeFileSync(join(dist, '.nojekyll'), '');
head('index.html', counter);
mkdirSync(join(dist, 'shots'));
// The rank page's own title and description: for its card, and for the card of a game with no tagline.
const front = about(readFileSync(join(dist, 'index.html'), 'utf8'));

// What one fix after completion takes off a play test's score (of 10).
const FIX_COST = 0.5;

// A game runs on the site's own origin, so it could read the person's id and code and vote or forget
// as them. Words a game has no reason to use: the data service, our "gb:" storage entries, Turnstile.
// This stops a mistake or a plain attempt, not a game that hides the words (ROADMAP.md).
const REACH_OUT = /\/api\/|['"`]gb:|turnstile|siteverify|challenges\.cloudflare/i;

// From this version of the prompt a game is the dist/ folder of its branch, and that folder has a
// size limit (the memo's "below 20mb"). The files in it are served as they are: a game's own build
// is never run here, since it is code a model wrote, with packages it chose.
const DIST_FROM = '0.5';
const DIST_LIMIT = 20 * 1024 * 1024;
// The files of a game's promo page: its three pictures, its cover (the game's first picture on the
// site) and its trailer. They are not part of the game that is played, so they are not in its size
// or its number of files, and not in the size limit. The model makes them once its game is finished,
// from prompts/PROMO.md, at the root of its branch: for a game with a dist/ folder they are put into
// the game's folder on the site from there. A game made before MEMO v0.7 has its three pictures in
// the folder that is served, since its memo asked for them there.
const PROMO = ['screen1.jpg', 'screen2.jpg', 'screen3.jpg', 'cover.jpg', 'trailer.mp4'];
// If a version of the prompt ("0.4", "0.10") is this one or a later one.
function atLeast(version, from) {
  const [a, b] = [version, from].map((v) => String(v).split('.').map((n) => +n || 0));
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return true;
}
// The lines of code of a game with a dist/ folder are those of its source, since the files in dist/
// may be the output of a build: one long line. Its packages are not its own code. → 0 for a game
// with no source outside dist/: one that was written straight into the folder, with no build.
const SOURCE = /\.(m?js|cjs|jsx|tsx?|html|css)$/;
function sourceLines(commit) {
  const paths = git('ls-tree', '-r', '--name-only', '-z', commit).split('\0')
    .filter((p) => SOURCE.test(p) && !/(^|\/)(dist|node_modules)\//.test(p));
  return paths.reduce((n, p) => n + run(['git', 'show', `${commit}:${p}`]).toString().split('\n').length, 0);
}

// The genres, in the order games.json first names them: { id, name, reference }. The id is the name
// in lower case with hyphens ("space-shooter"): the rank page has it in its address, and the data
// service gets it with each game.
const genreId = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const genres = [];
for (const g of games) {
  const id = genreId(g.genre);
  if (!id) throw new Error(`${g.slug}: the entry has no genre`);
  let genre = genres.find((x) => x.id === id);
  if (!genre) genres.push(genre = { id, name: g.genre, reference: null });
  if (genre.name !== g.genre) throw new Error(`${g.slug}: its genre is written "${g.genre}", and another entry has "${genre.name}". A genre is written one way`);
  if (g.reference) {
    if (genre.reference) throw new Error(`${genre.name}: ${genre.reference} and ${g.slug} are both the reference. A genre has one`);
    genre.reference = g.slug;
  }
}

const out = [];
for (const g of games) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug)) throw new Error(`"${g.slug}": a slug is lower case letters, digits and hyphens`);
  const dir = join(dist, g.slug);
  if (existsSync(dir) || ['api', 'legal', 'scoreboard', 'shots'].includes(g.slug)) throw new Error(`"${g.slug}" is used twice, or is a name the site uses itself`);
  if (!g.model) throw new Error(`${g.slug}: the entry has no model`);
  // The game's branch has the game's name, so the name is seen as taken on GitHub.
  if (!gitOk('merge-base', '--is-ancestor', g.commit, `refs/remotes/origin/${g.slug}`)) {
    throw new Error(`${g.slug}: ${g.commit.slice(0, 7)} is not on the branch origin/${g.slug}. A game's branch is named after the game (git fetch, if it was only just pushed)`);
  }
  if (g.fixes) throw new Error(`${g.slug}: the fixes of a game are in playtests/${g.slug}.json, and not in its entry`);
  // A play test counts only for the commit it was done on (playtests/<slug>.json), and so do its fixes.
  const play = readJson(join(root, 'playtests', `${g.slug}.json`));
  const tested = play && play.commit === g.commit;
  // Fixes after completion: each one on top of the last, from the model's commit, on origin/fixes/<slug>.
  const fixes = [];
  let served = git('rev-parse', g.commit);
  for (const f of (tested && play.fixes) || []) {
    if (!f.commit || !f.what) throw new Error(`${g.slug}: a fix is { commit, what, free? }`);
    const at = gitOk('rev-parse', '--verify', '--quiet', `${f.commit}^{commit}`) ? git('rev-parse', f.commit) : null;
    if (!at || at === served || !gitOk('merge-base', '--is-ancestor', served, at) || !gitOk('merge-base', '--is-ancestor', at, `refs/remotes/origin/fixes/${g.slug}`)) {
      throw new Error(`${g.slug}: the fix ${f.commit.slice(0, 7)} is not on the branch origin/fixes/${g.slug}, or does not come after ${served.slice(0, 7)}`);
    }
    fixes.push({ commit: at, what: f.what, date: git('log', '-1', '--format=%cs', at), ...(f.free ? { free: true } : {}) });
    served = at;
  }
  // A fix that the play test doesn't name (a new test at the same commit can lose the list) must not go unseen.
  const mended = `refs/remotes/origin/fixes/${g.slug}`;
  if (gitOk('merge-base', '--is-ancestor', g.commit, mended) && git('rev-parse', mended) !== served) {
    throw new Error(`${g.slug}: the branch origin/fixes/${g.slug} goes on after ${served.slice(0, 7)}, and playtests/${g.slug}.json doesn't name those fixes for ${g.commit.slice(0, 7)}`);
  }
  // Direct edits: commits on the game's own branch after the entry's commit. They are not listed and
  // cost nothing, and the site serves the branch at its last commit. That commit must hold the fixes
  // too, so that an edit doesn't lose one.
  const tip = git('rev-parse', `refs/remotes/origin/${g.slug}`);
  const edits = +git('rev-list', '--count', '--no-merges', tip, `^${served}`);
  if (tip !== git('rev-parse', g.commit)) {
    if (!gitOk('merge-base', '--is-ancestor', served, tip)) {
      throw new Error(`${g.slug}: the branch origin/${g.slug} goes on after ${g.commit.slice(0, 7)} without the fix ${served.slice(0, 7)}. Merge origin/fixes/${g.slug} into it, so the site can serve both`);
    }
    served = tip;
  }
  // What is served: the dist/ folder of the commit, or the whole commit for a game of an older prompt.
  const built = atLeast(g.prompt, DIST_FROM);
  if (!gitOk('cat-file', '-e', `${served}:${built ? 'dist/' : ''}index.html`)) {
    throw new Error(`${g.slug}: no ${built ? 'dist/' : ''}index.html at ${served.slice(0, 7)}${built ? `. From MEMO v${DIST_FROM} a game is the dist/ folder of its branch` : ''}`);
  }
  mkdirSync(dir);
  run(['tar', '-x', '-C', dir], run(['git', 'archive', '--format=tar', built ? `${served}:dist` : served]));
  if (g.released && Number.isNaN(Date.parse(`${g.released}T00:00:00Z`))) throw new Error(`${g.slug}: "${g.released}" is not a day`);

  if (built) {
    for (const f of PROMO) if (gitOk('cat-file', '-e', `${served}:${f}`)) writeFileSync(join(dir, f), run(['git', 'show', `${served}:${f}`]));
  }
  const all = files(dir).filter((f) => !PROMO.includes(f));
  const bytes = all.reduce((n, f) => n + statSync(join(dir, f)).size, 0);
  if (built && bytes >= DIST_LIMIT) {
    throw new Error(`${g.slug}: dist/ is ${(bytes / 1024 / 1024).toFixed(2)} MB at ${served.slice(0, 7)}. From MEMO v${DIST_FROM} a game is below ${DIST_LIMIT / 1024 / 1024} MB`);
  }
  const code = all.filter((f) => /\.(m?js|html|css)$/.test(f));
  const reach = code.find((f) => REACH_OUT.test(readFileSync(join(dir, f), 'utf8')));
  if (reach) throw new Error(`${g.slug}: ${reach} names the data service, our own storage entries or the person check (${REACH_OUT}). A game must not touch them: look at it before it goes in`);
  const m = manifest(dir);
  const own = readJson(join(dir, 'game.json')) || {};
  if (own.id && own.id !== g.slug) throw new Error(`${g.slug}: the game's game.json has the id "${own.id}". The slug, the branch and the id are one name`);
  const art = icon(m);
  // raw: the mean of the tester's scores. score: what the site shows, with the cost of the fixes taken off.
  const raw = tested ? play.scores.reduce((n, [, x]) => n + x, 0) / play.scores.length : 0;
  // A free fix is of a fault that had a way round it: it is fixed and listed, and costs nothing.
  const cost = FIX_COST * fixes.filter((f) => !f.free).length;
  // Before the tracker goes in: the test is of the game as the model made it, and isn't a player.
  const started = await start(g.slug, join(dist, 'shots', `${g.slug}.jpg`));
  out.push({
    slug: g.slug,
    title: g.title || own.title || (m && (m.json.short_name || m.json.name)) || g.slug,
    tagline: g.tagline || own.tagline || (m && m.json.description) || '',
    icon: art && existsSync(join(dir, art)) ? `${g.slug}/${art}` : null,
    cover: existsSync(join(dir, 'cover.jpg')) ? `${g.slug}/cover.jpg` : null,
    screens: ['screen1.jpg', 'screen2.jpg', 'screen3.jpg'].filter((s) => existsSync(join(dir, s))).map((s) => `${g.slug}/${s}`),
    shot: started ? `shots/${g.slug}.jpg` : null,
    start: started,
    test: tested ? { ...play, fixes, raw, cost, score: Math.max(0, raw - cost) } : null,
    served,
    model: g.model,
    released: g.released || null,
    genre: genreId(g.genre),
    prompt: g.prompt,
    commit: g.commit,
    date: git('log', '-1', '--format=%cs', g.commit),
    ...work(g.commit, g.started, g.pauses),
    files: all.length,
    bytes,
    lines: (built && sourceLines(served)) || code.reduce((n, f) => n + readFileSync(join(dir, f), 'utf8').split('\n').length, 0),
  });
  // The game's card: its cover, else its own first picture, else the picture of the start test. It names no model.
  const made = out[out.length - 1];
  const first = made.cover || made.screens[0] || made.shot;
  track(dir, g.slug, share({
    path: `${g.slug}/`,
    title: `${made.title} · Game Bench`,
    says: made.tagline || front.says,
    picture: first && { path: first, alt: made.cover ? `The cover of the game ${made.title}` : `A screen from the game ${made.title}`, ...size(join(dist, first)) },
    player: true,
  }));
  const test = !started ? 'no start test' : started.ok ? 'starts' : `errors as it starts: ${started.errors.join('; ')}`;
  const since = [fixes.length && `${fixes.length} fix${fixes.length > 1 ? 'es' : ''}`, edits && `${edits} direct edit${edits > 1 ? 's' : ''}`].filter(Boolean).join(' and ');
  console.log(`${g.slug}: ${g.model} at ${g.commit.slice(0, 7)}${since ? ` with ${since} (served at ${served.slice(0, 7)})` : ''}, ${all.length} files, ${test}`);
}

// The site's own pages: one card for all of them, each with its own title and description.
const picture = await card(out);
head('index.html', share({ path: '', ...front, picture, player: true }));
head('scoreboard/index.html', share({ path: '', ...front, picture, player: true })); // this page only sends the visitor on to the rank page
const legal = about(readFileSync(join(dist, 'legal/index.html'), 'utf8'));
head('legal/index.html', share({ path: 'legal/', title: legal.title, says: legal.says || front.says, picture }));
if (server) server.stop(true);

writeFileSync(join(dist, 'data.json'), JSON.stringify({ repo, api, check, genres, fixCost: FIX_COST, games: out }, null, 1));
console.log(`Wrote dist/ with ${out.length} games: ${genres.map((x) => `${out.filter((g) => g.genre === x.id).length} ${x.name}`).join(', ')}.`);
