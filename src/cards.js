// Lantern Lanes: a 3-lane, 6-turn card game played at the Gutter & Flame (and online).
import { G } from './state.js';
import { ui, $, el } from './ui.js';
import { tabRenderers } from './menus.js';
import { makeCanvas } from './gfx.js';
import { actorFrame } from './actors.js';
import { sfx, playMusic } from './audio.js';
import { story } from './story.js';
import { R, rng, esc, clamp } from './util.js';

// r: rarity 0..3; t: tribe (beast/gloam/folk/boss); el: element for flavor
export const CARDS = [
  { id: 'thornling', name: 'Thornling', c: 1, p: 2, r: 0, art: 'thornling', t: 'beast', biome: 1, tx: '' },
  { id: 'foxling', name: 'Foxling', c: 1, p: 1, r: 0, art: 'foxling', t: 'beast', tx: 'On Reveal: +1 Power to another of your cards here.', fx: 'buffOne1' },
  { id: 'bandit', name: 'Bandit', c: 1, p: 2, r: 0, art: 'bandit', t: 'folk', tx: 'On Reveal: steal 1 Power from an enemy card here.', fx: 'steal1' },
  { id: 'pell', name: 'Pell the Peddler', c: 1, p: 1, r: 1, art: 'merchant', t: 'folk', tx: 'On Reveal: +1 Energy next turn.', fx: 'energy1' },
  { id: 'slime', name: 'Bog Slime', c: 2, p: 2, r: 0, art: 'slime', t: 'beast', biome: 2, tx: 'On Reveal: add a 1-Power Slimelet here.', fx: 'slimelet' },
  { id: 'wolf', name: 'Gloam Wolf', c: 2, p: 3, r: 0, art: 'wolf', t: 'gloam', biome: 1, tx: '' },
  { id: 'puffer', name: 'Spore Puffer', c: 2, p: 2, r: 0, art: 'puffer', t: 'beast', biome: 1, tx: 'On Reveal: -1 Power to every enemy card here.', fx: 'aoe1' },
  { id: 'drowned', name: 'Drowned Archer', c: 2, p: 2, r: 0, art: 'drowned', t: 'gloam', biome: 2, tx: 'On Reveal: -2 Power to a random enemy card in another lane.', fx: 'snipe2' },
  { id: 'moth', name: 'Glimmermoth', c: 2, p: 2, r: 0, art: 'moth', t: 'beast', tx: 'On Reveal: draw a card.', fx: 'draw1' },
  { id: 'frostpup', name: 'Frostpup', c: 2, p: 2, r: 0, art: 'frostpup', t: 'beast', biome: 5, tx: 'On Reveal: -2 Power to the strongest enemy card here.', fx: 'chillTop2' },
  { id: 'imp', name: 'Ember Imp', c: 2, p: 1, r: 0, art: 'imp', t: 'gloam', biome: 3, tx: 'Ongoing: +1 Power to your other cards here.', fx: 'aura1' },
  { id: 'wisp', name: 'Will-o’-Wisp', c: 2, p: 3, r: 1, art: 'wisp', t: 'gloam', biome: 2, tx: 'Ongoing: you win this lane if it is tied.', fx: 'tiewin' },
  { id: 'ilsa', name: 'Ilsa', c: 2, p: 1, r: 2, art: 'tavern', t: 'folk', tx: 'On Reveal: draw 2 cards.', fx: 'draw2' },
  { id: 'boar', name: 'Bristleboar', c: 3, p: 4, r: 0, art: 'boar', t: 'beast', tx: '' },
  { id: 'mossback', name: 'Mossback', c: 3, p: 3, r: 1, art: 'mossback', t: 'beast', tx: 'Ongoing: your other cards here cannot lose Power.', fx: 'shield' },
  { id: 'harpy', name: 'Ash Harpy', c: 3, p: 3, r: 1, art: 'harpy', t: 'gloam', biome: 3, tx: 'On Reveal: -1 Power to every enemy card here.', fx: 'aoe1' },
  { id: 'lurker', name: 'Fen Lurker', c: 3, p: 3, r: 1, art: 'lurker', t: 'beast', biome: 2, tx: 'On Reveal: -3 Power to an enemy card here.', fx: 'hit3' },
  { id: 'shade', name: 'Shade', c: 3, p: 3, r: 1, art: 'shade', t: 'gloam', biome: 4, tx: 'On Reveal: +3 Power if you are losing this lane.', fx: 'comeback3' },
  { id: 'ostrow', name: 'Captain Ostrow', c: 3, p: 3, r: 2, art: 'guard', t: 'folk', tx: 'On Reveal: +1 Power to your other cards here.', fx: 'rally1' },
  { id: 'dagna', name: 'Dagna the Smith', c: 3, p: 4, r: 2, art: 'smith', t: 'folk', tx: 'On Reveal: +2 Power to your weakest card here.', fx: 'temper2' },
  { id: 'bram', name: 'Bram', c: 3, p: 2, r: 2, art: 'beastkeeper', t: 'folk', tx: 'On Reveal: +2 Power to your Beast cards here.', fx: 'beasts2' },
  { id: 'cultist', name: 'Cinder Cultist', c: 3, p: 2, r: 1, art: 'cultist', t: 'gloam', biome: 3, tx: 'Ongoing: +2 Power to your other cards here.', fx: 'aura2' },
  { id: 'brute', name: 'Bramble Brute', c: 4, p: 6, r: 1, art: 'brute', t: 'beast', biome: 1, tx: '' },
  { id: 'sentinel', name: 'Hollow Sentinel', c: 4, p: 5, r: 1, art: 'sentinel', t: 'gloam', biome: 4, tx: 'Ongoing: enemy cards here have -1 Power.', fx: 'oppress1' },
  { id: 'maren', name: 'Elder Maren', c: 4, p: 3, r: 2, art: 'elder', t: 'folk', tx: 'On Reveal: +1 Power to all your other cards.', fx: 'blessAll' },
  { id: 'golem', name: 'Magma Golem', c: 5, p: 8, r: 1, art: 'golem', t: 'beast', biome: 3, tx: '' },
  { id: 'thornmother', name: 'The Thornmother', c: 5, p: 5, r: 3, art: 'thornmother', t: 'boss', boss: 1, tx: 'On Reveal: fill your empty spaces here with 2-Power Thornlings.', fx: 'fillThorn' },
  { id: 'bogking', name: 'Grulmog, Bog King', c: 6, p: 9, r: 3, art: 'bogking', t: 'boss', boss: 1, tx: 'On Reveal: -1 Power to ALL other cards here.', fx: 'quake' },
  { id: 'ashwing', name: 'Ashwing', c: 6, p: 7, r: 3, art: 'ashwing', t: 'boss', boss: 1, tx: 'On Reveal: -2 Power to every enemy card here.', fx: 'aoe2' },
  { id: 'sera', name: 'Sera, Hollow Warden', c: 6, p: 6, r: 3, art: 'sera', t: 'boss', boss: 1, tx: 'Ongoing: your other cards here have double Power.', fx: 'double' },
];
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const LANES = [
  { id: 'square', n: 'Hearthmere Square', d: 'No effect.' },
  { id: 'wood', n: 'Whisperwood', d: 'Beast cards here get +1 Power.' },
  { id: 'fen', n: 'Sunken Fen', d: 'Cards here have -1 Power.' },
  { id: 'peaks', n: 'Cinder Peaks', d: 'Cards costing 4+ get +2 Power here.' },
  { id: 'gloam', n: 'Gloamheart', d: 'Gloam cards here get +2 Power.' },
  { id: 'waystone', n: 'Waystone', d: 'Draw a card when you play here.' },
  { id: 'lantern', n: 'Great Lantern', d: 'The first card each player plays here gets +3 Power.' },
  { id: 'tavern', n: 'Gutter & Flame', d: 'Folk cards here get +2 Power.' },
];
const DROP = { thornling: 'thornling', wolf: 'wolf', puffer: 'puffer', brute: 'brute', slime: 'slime', slime_s: 'slime', drowned: 'drowned', lurker: 'lurker', wisp: 'wisp', imp: 'imp', golem: 'golem', harpy: 'harpy', cultist: 'cultist', shade: 'shade', sentinel: 'sentinel', bandit: 'bandit', boar: 'boar', foxling: 'foxling', mossback: 'mossback', moth: 'moth', frostpup: 'frostpup' };
export function cardDropFor(mobId) { return DROP[mobId] || null; }
const S = () => G.save;

export function giveStarter() {
  const st = ['thornling', 'thornling', 'foxling', 'bandit', 'wolf', 'wolf', 'slime', 'moth', 'puffer', 'boar', 'boar', 'brute'];
  for (const c of st) S().cards.owned[c] = (S().cards.owned[c] || 0) + 1;
  S().cards.deck = st.slice();
  ui.toast('You received a starter deck of 12 cards!');
}
export function givePack(q = 1) {
  const got = [];
  for (let i = 0; i < 3; i++) {
    const r = R();
    const tier = r < 0.04 * q + (S().build.tavern > 1 ? 0.04 : 0) ? 3 : r < 0.12 * q + 0.06 ? 2 : r < 0.4 ? 1 : 0;
    const pool = CARDS.filter((c) => c.r === tier);
    const c = pool[Math.floor(R() * pool.length)];
    S().cards.owned[c.id] = (S().cards.owned[c.id] || 0) + 1;
    got.push(c);
  }
  sfx('legendary');
  ui.dialog([{ who: 'Card Pack', html: got.map((c) => `<span style="color:${['#d8d0c0', '#6aa8ff', '#ffd84a', '#ff8a2a'][c.r]}">${esc(c.name)}</span> <span class="dim">(${c.c}/${c.p})</span>`).join('<br>') }]);
}

// ---------- card art ----------
const artCache = {};
export function cardArt(id) {
  if (artCache[id]) return artCache[id];
  const c = CARD[id];
  const cv = makeCanvas(40, 22), x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 22);
  const bg = { beast: ['#2a4a2a', '#4a6a32'], gloam: ['#1a1024', '#3a2c48'], folk: ['#3a2a1a', '#6a4a2a'], boss: ['#3a0a0a', '#7a2a1a'] }[c.t];
  g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]);
  x.fillStyle = g; x.fillRect(0, 0, 40, 22);
  const fr = actorFrame(c.art, 'idle', 0, false, false);
  const s = c.boss ? 0.32 : 0.8;
  x.imageSmoothingEnabled = false;
  if (c.boss) x.drawImage(fr.c, 20 - fr.c.width * s / 2, 22 - fr.c.height * s, fr.c.width * s, fr.c.height * s);
  else x.drawImage(fr.c, Math.round(20 - fr.ax), Math.round(23 - fr.ay));
  artCache[id] = cv;
  return cv;
}
export function cardEl(id, opts = {}) {
  const c = CARD[id];
  const d = el('div', 'card r' + c.r + (opts.sel ? ' sel' : ''));
  d.innerHTML = `<div class="cost">${opts.cost ?? c.c}</div><div class="cn">${esc(c.name)}</div>`;
  const a = cardArt(id); const cv = makeCanvas(40, 22); cv.getContext('2d').drawImage(a, 0, 0); d.appendChild(cv);
  d.insertAdjacentHTML('beforeend', `<div class="tx">${esc(c.tx)}</div><div class="pow">${opts.pow ?? c.p}</div>${opts.cnt ? `<div class="cnt">×${opts.cnt}</div>` : ''}`);
  return d;
}

// ---------- game engine (deterministic given rng) ----------
export function newMatch(deckA, deckB, seed) {
  const r = rng(seed);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lanePool = LANES.slice(1).sort(() => r() - 0.5);
  const M = {
    r, turn: 0, lanes: [LANES[0], lanePool[0], lanePool[1]].sort(() => r() - 0.5),
    side: [{ deck: shuffle(deckA), hand: [], board: [[], [], []], energyBonus: 0, laneFirst: [0, 0, 0] }, { deck: shuffle(deckB), hand: [], board: [[], [], []], energyBonus: 0, laneFirst: [0, 0, 0] }],
    log: [], over: false,
  };
  for (const s of M.side) for (let i = 0; i < 3; i++) draw(s);
  startTurn(M);
  return M;
}
function draw(s) { if (s.deck.length && s.hand.length < 7) s.hand.push(s.deck.shift()); }
function startTurn(M) {
  M.turn++;
  for (const s of M.side) { s.energy = M.turn + s.energyBonus; s.energyBonus = 0; if (M.turn > 1) draw(s); s.pending = []; }
}
export function power(M, si, li, ci) {
  const s = M.side[si], o = M.side[1 - si], card = s.board[li][ci], C = CARD[card.id];
  let p = card.p;
  const lane = M.lanes[li];
  if (lane.id === 'wood' && C.t === 'beast') p += 1;
  if (lane.id === 'fen') p -= 1;
  if (lane.id === 'peaks' && C.c >= 4) p += 2;
  if (lane.id === 'gloam' && C.t === 'gloam') p += 2;
  if (lane.id === 'tavern' && C.t === 'folk') p += 2;
  if (card.lanternBonus) p += 3;
  s.board[li].forEach((x, j) => { if (j === ci) return; const f = CARD[x.id].fx; if (f === 'aura1') p += 1; if (f === 'aura2') p += 2; });
  o.board[li].forEach((x) => { if (CARD[x.id].fx === 'oppress1' && !shielded(M, si, li, ci)) p -= 1; });
  if (s.board[li].some((x, j) => j !== ci && CARD[x.id].fx === 'double')) p *= 2;
  return p;
}
function shielded(M, si, li, ci) { return M.side[si].board[li].some((x, j) => j !== ci && CARD[x.id].fx === 'shield'); }
export function laneTotal(M, si, li) { let t = 0; M.side[si].board[li].forEach((_, ci) => { t += power(M, si, li, ci); }); return t; }
export function laneWinner(M, li) {
  const a = laneTotal(M, 0, li), b = laneTotal(M, 1, li);
  if (a > b) return 0; if (b > a) return 1;
  const ta = M.side[0].board[li].some((x) => CARD[x.id].fx === 'tiewin'), tb = M.side[1].board[li].some((x) => CARD[x.id].fx === 'tiewin');
  if (ta && !tb) return 0; if (tb && !ta) return 1;
  return -1;
}
function debuff(M, si, li, ci, n) { if (shielded(M, si, li, ci)) return; M.side[si].board[li][ci].p -= n; }
function reveal(M, si, li, card) {
  const s = M.side[si], o = M.side[1 - si], oi = 1 - si, fx = CARD[card.id].fx, r = M.r;
  const myIdx = s.board[li].indexOf(card);
  const enemies = o.board[li].map((_, i) => i);
  switch (fx) {
    case 'buffOne1': { const others = s.board[li].filter((x) => x !== card); if (others.length) others[Math.floor(r() * others.length)].p += 1; break; }
    case 'steal1': if (enemies.length) { const i = enemies[Math.floor(r() * enemies.length)]; if (!shielded(M, oi, li, i)) { o.board[li][i].p -= 1; card.p += 1; } } break;
    case 'energy1': s.energyBonus += 1; break;
    case 'slimelet': if (s.board[li].length < 4) s.board[li].push({ id: 'slime', p: 1, token: 1 }); break;
    case 'aoe1': enemies.forEach((i) => debuff(M, oi, li, i, 1)); break;
    case 'aoe2': enemies.forEach((i) => debuff(M, oi, li, i, 2)); break;
    case 'snipe2': { const opts = []; [0, 1, 2].forEach((l) => { if (l !== li) o.board[l].forEach((_, i) => opts.push([l, i])); }); if (opts.length) { const [l, i] = opts[Math.floor(r() * opts.length)]; debuff(M, oi, l, i, 2); } break; }
    case 'draw1': draw(s); break;
    case 'draw2': draw(s); draw(s); break;
    case 'chillTop2': if (enemies.length) { let bi = 0; enemies.forEach((i) => { if (power(M, oi, li, i) > power(M, oi, li, bi)) bi = i; }); debuff(M, oi, li, bi, 2); } break;
    case 'hit3': if (enemies.length) { let bi = 0; enemies.forEach((i) => { if (power(M, oi, li, i) > power(M, oi, li, bi)) bi = i; }); debuff(M, oi, li, bi, 3); } break;
    case 'comeback3': if (laneTotal(M, si, li) - card.p < laneTotal(M, oi, li)) card.p += 3; break;
    case 'rally1': s.board[li].forEach((x) => { if (x !== card) x.p += 1; }); break;
    case 'temper2': { const others = s.board[li].filter((x) => x !== card); if (others.length) { others.sort((a, b) => a.p - b.p); others[0].p += 2; } break; }
    case 'beasts2': s.board[li].forEach((x) => { if (x !== card && CARD[x.id].t === 'beast') x.p += 2; }); break;
    case 'blessAll': s.board.forEach((l) => l.forEach((x) => { if (x !== card) x.p += 1; })); break;
    case 'fillThorn': while (s.board[li].length < 4) s.board[li].push({ id: 'thornling', p: 2, token: 1 }); break;
    case 'quake': s.board[li].forEach((x, i) => { if (x !== card) debuff(M, si, li, i, 1); }); enemies.forEach((i) => debuff(M, oi, li, i, 1)); break;
  }
  if (M.lanes[li].id === 'waystone') draw(s);
}
// plays: [{card index in hand, lane}] — applied simultaneously; reveal order alternates by turn
export function resolveTurn(M, playsA, playsB) {
  const plays = [playsA, playsB];
  const placed = [[], []];
  for (let si = 0; si < 2; si++) {
    const s = M.side[si];
    const ids = plays[si].map((p) => s.hand[p.h]);
    // remove from hand (descending idx)
    plays[si].map((p) => p.h).sort((a, b) => b - a).forEach((h) => s.hand.splice(h, 1));
    plays[si].forEach((p, k) => {
      if (s.board[p.l].length >= 4) return;
      const card = { id: ids[k], p: CARD[ids[k]].p };
      if (M.lanes[p.l].id === 'lantern' && !s.laneFirst[p.l]) { card.lanternBonus = 1; }
      s.laneFirst[p.l] = 1;
      s.board[p.l].push(card);
      placed[si].push([p.l, card]);
    });
  }
  const first = M.turn % 2 ? 0 : 1;
  for (const si of [first, 1 - first]) for (const [l, card] of placed[si]) reveal(M, si, l, card);
  if (M.turn >= 6) { M.over = true; M.result = matchResult(M); }
  else startTurn(M);
  return placed;
}
export function matchResult(M) {
  let a = 0, b = 0, ta = 0, tb = 0;
  for (let l = 0; l < 3; l++) { const w = laneWinner(M, l); if (w === 0) a++; if (w === 1) b++; ta += laneTotal(M, 0, l); tb += laneTotal(M, 1, l); }
  if (a !== b) return a > b ? 0 : 1;
  return ta > tb ? 0 : tb > ta ? 1 : -1;
}

// ---------- AI ----------
export function aiPlays(M, si, skill = 1) {
  const s = M.side[si];
  let energy = s.energy;
  const plays = [];
  const used = new Set();
  const room = [0, 1, 2].map((l) => 4 - s.board[l].length);
  for (let iter = 0; iter < 4; iter++) {
    let best = null, bs = -1e9;
    s.hand.forEach((id, h) => {
      if (used.has(h)) return;
      const C = CARD[id];
      if (C.c > energy) return;
      for (let l = 0; l < 3; l++) {
        if (room[l] <= 0) continue;
        const mine = laneTotal(M, si, l) + plays.filter((p) => p.l === l).reduce((a, p) => a + CARD[s.hand[p.h]].p, 0);
        const theirs = laneTotal(M, 1 - si, l);
        let v = C.p + (C.c * 0.5);
        const margin = mine - theirs;
        if (margin < -8) v -= 3; // hopeless lane
        else if (margin < 3) v += 3; // contested
        else v -= 1.5; // already winning
        const lane = M.lanes[l].id;
        if (lane === 'wood' && C.t === 'beast') v += 1; if (lane === 'gloam' && C.t === 'gloam') v += 2; if (lane === 'tavern' && C.t === 'folk') v += 2; if (lane === 'peaks' && C.c >= 4) v += 2; if (lane === 'fen') v -= 1; if (lane === 'lantern' && !s.laneFirst[l]) v += 3;
        if ((C.fx === 'aoe1' || C.fx === 'aoe2' || C.fx === 'hit3' || C.fx === 'chillTop2') && !M.side[1 - si].board[l].length) v -= 2;
        if ((C.fx === 'aura1' || C.fx === 'aura2' || C.fx === 'rally1' || C.fx === 'double') && s.board[l].length) v += s.board[l].length * 1.5;
        v += (R() - 0.5) * (2 - skill);
        if (v > bs) { bs = v; best = { h, l, c: C.c }; }
      }
    });
    if (!best) break;
    // prefer spending energy efficiently
    plays.push({ h: best.h, l: best.l }); used.add(best.h); energy -= best.c; room[best.l]--;
  }
  return plays;
}

// ---------- opponents ----------
const OPP = [
  { n: 'Gil the Drunk', deck: ['thornling', 'thornling', 'bandit', 'bandit', 'wolf', 'wolf', 'slime', 'slime', 'boar', 'boar', 'moth', 'brute'], skill: 0.6, reward: 30 },
  { n: 'Widow Hesk', deck: ['foxling', 'foxling', 'moth', 'moth', 'puffer', 'frostpup', 'mossback', 'boar', 'harpy', 'lurker', 'brute', 'golem'], skill: 1, reward: 50 },
  { n: 'Corporal Fenn', deck: ['bandit', 'imp', 'imp', 'wolf', 'drowned', 'cultist', 'shade', 'ostrow', 'sentinel', 'brute', 'golem', 'harpy'], skill: 1.3, reward: 80 },
  { n: 'Old Tobiah', deck: ['pell', 'foxling', 'moth', 'wisp', 'mossback', 'dagna', 'bram', 'boar', 'maren', 'sentinel', 'golem', 'thornmother'], skill: 1.6, reward: 120 },
  { n: 'Ilsa, Tavern Champion', deck: ['pell', 'ilsa', 'imp', 'wisp', 'cultist', 'ostrow', 'dagna', 'maren', 'sentinel', 'golem', 'ashwing', 'bogking'], skill: 2, reward: 300, champ: true },
];
ui.register('cardOpponents', (args) => {
  const C = S().cards;
  if (C.deck.length < 12) { ui.toast('Your deck needs 12 cards. Build it from the Cards tab.'); ui.open('menu', { tab: 'cards', p: args.p }); return; }
  const L = ui.panel(`<div class="hdr">Lantern Lanes — choose an opponent</div><div class="col list"></div>${G.net && G.net.room ? '<button class="btn" data-nav data-pvp>Challenge online friend</button>' : ''}<button class="btn" data-nav data-close>Back</button>`, { narrow: true });
  OPP.forEach((o, i) => {
    const lock = o.champ && OPP.slice(0, 4).some((_, j) => !C.beaten[j]);
    const b = el('button', 'btn' + (lock ? ' off' : ''), `${o.n}${C.beaten[i] ? ' ✓' : ''} <span class="dim">(reward ${o.reward}g)</span>`); b.dataset.nav = '';
    b.onclick = () => { if (lock) { ui.toast('Beat the other regulars first.'); return; } L.close(); playMatch({ opp: i }); };
    $('.list', L.root).appendChild(b);
  });
  const pvp = L.root.querySelector('[data-pvp]'); if (pvp) pvp.onclick = () => { L.close(); import('./net.js').then((m) => m.net.challenge('cards')); };
});

// ---------- match UI ----------
export function playMatch(o) {
  const C = S().cards;
  const remote = o.remote;
  const seed = remote ? remote.seed : (Math.random() * 1e9) | 0;
  const opp = remote ? { n: remote.name, deck: remote.deck } : OPP[o.opp];
  const me = remote ? remote.side : 0;
  const M = remote ? newMatch(me === 0 ? C.deck : remote.deck, me === 0 ? remote.deck : C.deck, seed) : newMatch(C.deck, opp.deck, seed);
  playMusic('cards');
  let pending = [], selH = null;
  const L = ui.panel(`<div class="tabs"><span class="hdr grow">Lantern Lanes vs ${esc(opp.n)}</span><span class="turn gold"></span></div><div class="pbody" style="flex-direction:column;gap:4px"><div class="row lanes" style="flex:1;align-items:stretch;gap:4px;min-height:0"></div>
    <div class="row" style="align-items:flex-end"><div class="row hand grow" style="overflow-x:auto;gap:3px;min-height:calc(var(--u)*66)"></div><div class="col" style="width:calc(var(--u)*70)"><div class="energy gold"></div><button class="btn primary" data-nav data-end>End Turn</button><button class="btn" data-nav data-undo>Undo</button><button class="btn danger" data-nav data-quit>Concede</button></div></div><div class="dim info" style="min-height:1.2em"></div></div>`, { onBack: () => { if (selH !== null) { selH = null; render(); } } });
  L.root.style.width = 'min(98vw, calc(var(--u)*460))'; L.root.style.height = 'min(98vh, calc(var(--u)*290))';
  const lanes = $('.lanes', L.root), hand = $('.hand', L.root), info = $('.info', L.root);
  const mine = () => M.side[me], theirs = () => M.side[1 - me];
  const energyLeft = () => mine().energy - pending.reduce((a, p) => a + CARD[mine().hand[p.h]].c, 0);
  const render = () => {
    $('.turn', L.root).textContent = M.over ? 'Final' : `Turn ${M.turn}/6`;
    $('.energy', L.root).textContent = `Energy ${energyLeft()}/${mine().energy}`;
    lanes.innerHTML = '';
    for (let l = 0; l < 3; l++) {
      const col = el('button', 'box dark col', '');
      col.style.flex = '1'; col.style.minWidth = '0'; col.style.padding = 'calc(var(--u)*3)'; col.style.alignItems = 'center'; col.style.gap = 'calc(var(--u)*2)';
      if (selH !== null) { col.dataset.nav = ''; col.dataset.default = l === 1 ? 1 : ''; }
      const w = laneWinner(M, l);
      const ta = laneTotal(M, me, l), tb = laneTotal(M, 1 - me, l);
      const myPend = pending.filter((p) => p.l === l);
      const theirRow = el('div', 'row', ''); theirRow.style.gap = '2px'; theirRow.style.flexWrap = 'wrap'; theirRow.style.justifyContent = 'center';
      theirs().board[l].forEach((c, ci) => theirRow.appendChild(mini(c.id, power(M, 1 - me, l, ci))));
      const myRow = el('div', 'row', ''); myRow.style.gap = '2px'; myRow.style.flexWrap = 'wrap'; myRow.style.justifyContent = 'center';
      mine().board[l].forEach((c, ci) => myRow.appendChild(mini(c.id, power(M, me, l, ci))));
      myPend.forEach((p) => { const m = mini(mine().hand[p.h], '?'); m.style.opacity = 0.6; myRow.appendChild(m); });
      col.append(theirRow);
      col.insertAdjacentHTML('beforeend', `<div style="text-align:center"><div class="${w === 1 - me ? 'red' : 'dim'}">${tb}</div><div class="gold">${M.lanes[l].n}</div><div class="dim" style="font-size:calc(var(--u)*5);line-height:1.2">${M.lanes[l].d}</div><div class="${w === me ? 'green' : 'dim'}">${ta}</div></div>`);
      col.append(myRow);
      col.onclick = () => {
        if (selH === null || M.over) return;
        const C2 = CARD[mine().hand[selH]];
        if (mine().board[l].length + myPend.length >= 4) { ui.toast('That lane is full.'); return; }
        if (C2.c > energyLeft()) { ui.toast('Not enough energy.'); return; }
        pending.push({ h: selH, l }); selH = null; sfx('card'); render();
      };
      lanes.appendChild(col);
    }
    hand.innerHTML = '';
    mine().hand.forEach((id, h) => {
      if (pending.some((p) => p.h === h)) return;
      const c = cardEl(id, { sel: selH === h });
      c.dataset.nav = ''; c.style.cursor = 'pointer';
      if (CARD[id].c > energyLeft()) c.style.opacity = 0.55;
      c.onfocusnav = c.onmouseenter = () => (info.textContent = `${CARD[id].name} (${CARD[id].c} energy, ${CARD[id].p} power) ${CARD[id].tx}`);
      c.onclick = () => { if (M.over) return; if (CARD[id].c > energyLeft()) { ui.toast('Not enough energy.'); sfx('deny'); return; } selH = h; sfx('ui'); info.textContent = 'Choose a lane for ' + CARD[id].name; render(); };
      hand.appendChild(c);
    });
    ui.refocus(L);
    if (selH !== null) ui.autoFocus(L, lanes.children[1]);
  };
  const mini = (id, pw) => { const d = el('div', '', ''); d.style.cssText = 'position:relative;width:calc(var(--u)*22);height:calc(var(--u)*14);border:var(--u) solid #140c1c;background:#2a2035'; const a = makeCanvas(40, 22); a.getContext('2d').drawImage(cardArt(id), 0, 0); a.style.cssText = 'width:100%;height:100%;image-rendering:pixelated'; d.appendChild(a); d.insertAdjacentHTML('beforeend', `<span style="position:absolute;right:0;bottom:-2px;background:#c8402a;color:#fff;padding:0 2px">${pw}</span>`); d.title = CARD[id].name + ': ' + CARD[id].tx; return d; };
  const finish = () => {
    const res = M.result;
    const won = res === me;
    let msg = res === -1 ? 'A draw!' : won ? 'You win!' : 'You lose.';
    if (won && !remote) {
      const op = OPP[o.opp];
      const first = !C.beaten[o.opp];
      C.beaten[o.opp] = 1; C.wins++;
      const reward = op.reward * (first ? 2 : 1) * (S().build.tavern > 1 ? 1.5 : 1);
      S().gold += Math.round(reward);
      msg += ` +${Math.round(reward)}g`;
      if (first) { setTimeout(() => givePack(op.champ ? 3 : 1), 300); }
      if (op.champ && first) { C.owned.sera = (C.owned.sera || 0) + 1; msg += ' — and Ilsa hands you her rarest card!'; }
      story.event('cardwin');
    } else if (won) { C.wins++; }
    sfx(won ? 'quest' : 'deny');
    info.innerHTML = `<span class="gold">${msg}</span>`;
    const acts = L.root.querySelector('[data-end]');
    acts.textContent = 'Leave table'; acts.onclick = () => { L.close(); playMusic('village'); };
    ui.autoFocus(L, acts);
  };
  L.root.querySelector('[data-end]').onclick = () => {
    if (M.over) return;
    if (remote) {
      if (L.waiting) return;
      L.waiting = true; info.textContent = 'Waiting for opponent…';
      remote.send({ plays: pending });
      remote.onPlays = (theirPlays) => { const a = me === 0 ? pending : theirPlays, b = me === 0 ? theirPlays : pending; resolveTurn(M, a, b); pending = []; L.waiting = false; sfx('card'); render(); if (M.over) finish(); };
      if (remote.queued) { const q = remote.queued; remote.queued = null; remote.onPlays(q); }
      return;
    }
    const ai = aiPlays(M, 1, opp.skill);
    resolveTurn(M, pending, ai); pending = []; sfx('card'); render();
    if (M.over) finish();
  };
  L.root.querySelector('[data-undo]').onclick = () => { pending = []; selH = null; render(); };
  L.root.querySelector('[data-quit]').onclick = () => { if (remote) remote.send({ forfeit: 1 }); L.close(); playMusic('village'); };
  render();
  if (!S().world.flags.cardTip) { S().world.flags.cardTip = 1; ui.dialog([{ who: 'Ilsa', html: 'Pick a card from your hand, then pick a lane. Each turn you get more <span class="gold">energy</span>. After 6 turns, whoever has more power in <span class="gold">2 of 3 lanes</span> wins. Watch the lane effects!' }]); }
  return { M, L };
}

// ---------- collection / deck builder tab ----------
tabRenderers._cards = (body, args, L, rerender) => {
  const C = S().cards;
  const owned = CARDS.filter((c) => C.owned[c.id]);
  body.innerHTML = `<div class="col grow" style="min-width:0"><div class="hdr">Collection (${owned.length}/${CARDS.length} kinds) — select to add to your deck</div><div class="row wrap scroll coll" style="gap:4px;align-content:flex-start"></div></div>
    <div class="col" style="width:32%"><div class="hdr">Deck (${C.deck.length}/12)</div><div class="col scroll deck" style="flex:1"></div><div class="dim">Wins: ${C.wins}</div></div>`;
  const coll = $('.coll', body), deck = $('.deck', body);
  const inDeck = (id) => C.deck.filter((x) => x === id).length;
  owned.sort((a, b) => a.c - b.c || a.p - b.p).forEach((c) => {
    const left = C.owned[c.id] - inDeck(c.id);
    const e = cardEl(c.id, { cnt: left });
    e.dataset.nav = ''; e.dataset.nid = 'c' + c.id; e.style.cursor = 'pointer';
    if (left <= 0 || C.deck.length >= 12) e.style.opacity = 0.5;
    e.onclick = () => { if (left <= 0 || C.deck.length >= 12) { sfx('deny'); return; } C.deck.push(c.id); sfx('card'); L.focusId = 'c' + c.id; rerender(); };
    coll.appendChild(e);
  });
  C.deck.slice().sort((a, b) => CARD[a].c - CARD[b].c).forEach((id) => {
    const b = el('button', 'btn row', `<span class="gold">${CARD[id].c}</span><span class="grow" style="text-align:left">${esc(CARD[id].name)}</span><span class="red">${CARD[id].p}</span>`); b.dataset.nav = '';
    b.onclick = () => { C.deck.splice(C.deck.indexOf(id), 1); sfx('ui'); rerender(); };
    deck.appendChild(b);
  });
  if (!owned.length) coll.innerHTML = '<div class="dim">Win cards from monsters, chests and packs. Ilsa at the tavern will teach you the game.</div>';
};
