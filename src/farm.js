// Farming: plant seeds in Hearthmere's fields, water them, harvest crops for cooking and treats.
import { G } from './state.js';
import { addObj } from './objects.js';
import { camera, rect, ellipse, line, px as dot } from './gfx.js';
import { burst, wordText, particle } from './fx.js';
import { sfx } from './audio.js';
import { ui, $, el } from './ui.js';
import { story } from './story.js';
import { R } from './util.js';

export const CROPS = {
  sunwheat: { n: 'Sunwheat', t: 120, yield: [2, 4], col: '#e0c060', leaf: '#8aaa3a' },
  heartberry: { n: 'Heartberry', t: 180, yield: [2, 3], col: '#e04060', leaf: '#3f7a35' },
  emberroot: { n: 'Emberroot', t: 240, yield: [2, 3], col: '#ff7a2a', leaf: '#6a8a2a' },
  frostmint: { n: 'Frostmint', t: 240, yield: [2, 3], col: '#9ae0f0', leaf: '#4a9a8a' },
};
const PLOTS = [];
for (let y = 100; y <= 102; y++) for (let x = 110; x <= 113; x++) PLOTS.push([x + 0.5, y + 0.5]);

const S = () => G.save;
function count() { return [0, 4, 8, 12][S().build.farm] || 4; }
function speed() { return 1 + [0, 0, 0.25, 0.5][S().build.farm]; }
function now() { return S().stats.time; }
export function growth(pl) {
  if (!pl || !pl.c) return 0;
  const C = CROPS[pl.c];
  return Math.min(1, ((now() - pl.at) * speed() * (pl.w ? 2 : 1) + (pl.bonus || 0)) / C.t);
}

export const farm = {
  init() {
    for (const e of G.entities) if (e.objKind === 'plot') e.remove = true;
    if (G.level !== G.overworld) return;
    const F = S().farm;
    while (F.plots.length < PLOTS.length) F.plots.push(null);
    PLOTS.slice(0, count()).forEach(([x, y], i) => {
      const o = addObj('plot', x, y, { plotI: i, range: 1.1, draw: drawPlot, depthBias: -0.4, onUse: (p) => useplot(i, p) });
      Object.defineProperty(o, 'label', { get: () => plotLabel(i), configurable: true });
    });
  },
  update() {},
  onRest() { for (const pl of S().farm.plots) if (pl && pl.c) { pl.bonus = (pl.bonus || 0) + 300; pl.w = 1; } },
  readyCount() { return S().farm.plots.filter((pl) => pl && growth(pl) >= 1).length; },
};

function plotLabel(i) {
  if (G.save.world.hearts.length < 1 && !G.save.world.side.farm) return 'Barren soil';
  const pl = S().farm.plots[i];
  if (!pl || !pl.c) return 'Plant a seed';
  const g = growth(pl);
  if (g >= 1) return 'Harvest ' + CROPS[pl.c].n;
  return `${CROPS[pl.c].n} ${Math.floor(g * 100)}%${pl.w ? '' : ' — Water it'}`;
}
function useplot(i, p) {
  const F = S().farm;
  if (G.save.world.hearts.length < 1 && !G.save.world.side.farm) { ui.toast('Nothing grows in this half-light. Bring an Ember Heart home first.'); return; }
  const pl = F.plots[i];
  const [x, y] = PLOTS[i];
  if (!pl || !pl.c) {
    const seeds = Object.keys(CROPS).filter((k) => (F.seeds[k] || 0) > 0);
    if (!seeds.length) { ui.toast('You have no seeds. Wren or Pell sell them; herbs out in the wilds sometimes drop them.'); sfx('deny'); return; }
    const L = ui.panel(`<div class="hdr">Plant a seed</div><div class="col list"></div><button class="btn" data-nav data-close>Cancel</button>`, { narrow: true });
    for (const k of seeds) {
      const b = el('button', 'btn', `<span style="color:${CROPS[k].col}">${CROPS[k].n}</span> <span class="dim">×${F.seeds[k]} • ${Math.round(CROPS[k].t / speed() / 60 * 10) / 10} min</span>`); b.dataset.nav = '';
      b.onclick = () => { F.seeds[k]--; F.plots[i] = { c: k, at: now(), w: 0 }; sfx('plant'); burst(x, y, 2, 6, ['#6b4a2e', '#9ad84a'], 2, 0.4); L.close(); if (!G.save.world.flags.farmTip) { G.save.world.flags.farmTip = 1; ui.hint('Interact again to <b>water</b> it — watered crops grow twice as fast. They grow while you adventure.', 6000); } };
      $('.list', L.root).appendChild(b);
    }
    return;
  }
  const g = growth(pl);
  if (g >= 1) {
    const C = CROPS[pl.c];
    const n = C.yield[0] + Math.floor(R() * (C.yield[1] - C.yield[0] + 1));
    F.crops[pl.c] = (F.crops[pl.c] || 0) + n;
    if (R() < 0.35) F.seeds[pl.c] = (F.seeds[pl.c] || 0) + 1;
    F.plots[i] = null;
    sfx('pickup'); wordText(x, y, `+${n} ${C.n}`, C.col, false, 1.2);
    burst(x, y, 6, 10, [C.col, C.leaf], 3, 0.5);
    story.event('harvest', pl.c);
    return;
  }
  if (!pl.w) {
    // record progress so far, then double rate from now on
    pl.bonus = (pl.bonus || 0) + (now() - pl.at) * speed();
    pl.at = now(); pl.w = 1;
    sfx('plant');
    for (let k = 0; k < 10; k++) particle(x + (R() - 0.5) * 0.6, y + (R() - 0.5) * 0.6, 14, 0, 0, -20, '#6ab0d0', 0.5);
    wordText(x, y, 'Watered', '#6ab0d0');
    return;
  }
  ui.toast(`${CROPS[pl.c].n}: ${Math.floor(g * 100)}% grown.`);
}

function drawPlot(ctx, o) {
  const pl = S().farm.plots[o.plotI];
  if (!pl || !pl.c) return;
  const [sx, sy] = camera.toScreen(o.x, o.y);
  const C = CROPS[pl.c], g = growth(pl);
  if (pl.w && g < 1) { ctx.globalAlpha = 0.35; ellipse(ctx, sx, sy, 10, 4, '#3a2a1a'); ctx.globalAlpha = 1; }
  const stage = g >= 1 ? 3 : g > 0.55 ? 2 : g > 0.2 ? 1 : 0;
  for (let k = 0; k < 3; k++) {
    const x = sx - 6 + k * 6, y = sy + (k % 2) * 2 - 1;
    if (stage === 0) { dot(ctx, x, y - 1, C.leaf); dot(ctx, x + 1, y - 2, C.leaf); continue; }
    const h = stage === 1 ? 4 : stage === 2 ? 7 : 9;
    line(ctx, x, y, x, y - h, C.leaf); line(ctx, x, y - h + 2, x - 2, y - h + 1, C.leaf); line(ctx, x, y - h + 3, x + 2, y - h + 2, C.leaf);
    if (stage === 3) { rect(ctx, x - 1, y - h - 2, 3, 3, C.col); dot(ctx, x - 1, y - h - 2, '#ffffff'); }
    else if (stage === 2) rect(ctx, x, y - h - 1, 1, 2, C.col);
  }
  if (stage === 3 && Math.floor(G.time * 2) % 2) dot(ctx, sx + 7, sy - 12, '#ffffff');
}
