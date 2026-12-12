// The rank page: lists the games in data.json (written by tools/build.js). The games are shown
// in a random order and without the model that made them, until the visitor asks to see it.

function h(tag, props, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.filter((c) => c != null));
  return el;
}

const count = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
const size = (bytes) => (bytes < 1e6 ? `${Math.round(bytes / 1e3)} kB` : `${(bytes / 1e6).toFixed(1)} MB`);
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Who made the game, and how big the work was. Hidden until asked for.
function made(g, repo) {
  const at = `https://github.com/${repo}`;
  return h('div', { className: 'made', hidden: true },
    h('strong', {}, g.model),
    h('ul', {},
      h('li', {}, day(g.date)),
      h('li', {}, count(g.commits, 'commit')),
      h('li', {}, count(g.lines, 'line'), ' of code'),
      h('li', {}, size(g.bytes)),
      h('li', {}, h('a', { href: `${at}/tree/${g.commit}` }, 'Source')),
      h('li', {}, h('a', { href: `${at}/blob/${g.commit}/MEMO.md` }, `Prompt ${g.prompt}`))));
}

function card(g, repo) {
  const shot = g.screens[0];
  return h('article', { className: 'game' },
    h('div', { className: 'art' },
      shot || g.icon ? h('img', { src: shot || g.icon, className: shot ? '' : 'icon', alt: '', loading: 'lazy' }) : null),
    h('div', { className: 'body' },
      h('h3', {}, g.title),
      g.tagline ? h('p', { className: 'tagline' }, g.tagline) : null,
      h('a', { className: 'play', href: `${g.slug}/` }, 'Play')),
    made(g, repo));
}

const reveal = document.getElementById('reveal');
reveal.addEventListener('click', () => {
  const show = reveal.getAttribute('aria-pressed') !== 'true';
  reveal.setAttribute('aria-pressed', String(show));
  reveal.textContent = show ? 'Hide the models' : 'Show which model made each game';
  for (const el of document.querySelectorAll('.made')) el.hidden = !show;
});

try {
  const res = await fetch('data.json');
  if (!res.ok) throw new Error(res.status);
  const { repo, games } = await res.json();
  document.getElementById('source').href = `https://github.com/${repo}`;
  document.getElementById('games').append(...shuffle(games).map((g) => card(g, repo)));
} catch (e) {
  reveal.hidden = true;
  document.getElementById('error').hidden = false;
}
