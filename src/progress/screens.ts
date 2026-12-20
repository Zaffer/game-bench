// Screens: 'pack' (stash + equipment), 'lantern' (wick + three lenses), 'kindle' (level-up at a waylamp), 'shop' ({shop}).
// All take an optional arg { slot } (which local Wick is browsing); 'alt2' steps to the next Wick in couch co-op.
import { G } from '../core/game';
import type { UiAction } from '../core/types';
import { defineScreen, list, detailPane, para, tabs, el, sfx, type ListItem, type ScreenCtx, type DetailPane, type TabsWidget, type HintSpec } from '../ui/widgets';
import { ITEMS, KIND_NAMES, RARITY_NAMES, itemOrStub, type ItemDef, type ItemKind, type Mods } from '../content/items';
import { artDef, weaponDef } from '../sim/defs';
import { STATS, type Stat } from './index';

let slot = 0;
function pickSlot(arg: unknown): void {
  const a = arg as { slot?: number; player?: { player?: { slot: number } } } | undefined;
  if (a && typeof a.slot === 'number') slot = a.slot & 3;
  else if (a && a.player && a.player.player) slot = a.player.player.slot & 3;
  if (!G.players.some(e => e.player && e.player.slot === slot)) slot = G.players[0] && G.players[0].player ? G.players[0].player.slot : 0;
}
function nextSlot(): boolean {
  if (G.players.length < 2) return false;
  const i = G.players.findIndex(e => e.player && e.player.slot === slot);
  slot = G.players[(i + 1) % G.players.length].player!.slot; sfx('ui_tab');
  return true;
}
const me = () => G.players.find(e => e.player && e.player.slot === slot) || G.players[0];
const wax = (): number => { const e = me(); return e && e.player ? Math.floor(e.player.wax) : 0; };
const who = (): string => (G.players.length > 1 && me() && me().player ? me().player!.name + ' \u00b7 ' : '');
const pct = (v: number): string => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
const sgn = (v: number): string => (v >= 0 ? '+' : '') + (Math.round(v * 10) / 10);
const MOD_LABEL: Record<keyof Mods, [string, boolean]> = { hp: ['Health', false], stamina: ['Breath', false], atk: ['Damage', true], def: ['Harm taken', true], light: ['Lantern reach', false], flask: ['Flask draughts', false], flame: ['Flame pips', false], art: ['Art power', true], wax: ['Wax found', true] };

function split(body: HTMLElement): { left: HTMLElement; right: HTMLElement } {
  const wrap = el('div'); wrap.style.cssText = 'display:flex;gap:1rem;align-items:flex-start;min-height:0';
  const left = el('div'); left.style.cssText = 'flex:1.25 1 0;min-width:0;max-height:62vh;overflow-y:auto';
  const right = el('div'); right.style.cssText = 'flex:1 1 0;min-width:0;position:sticky;top:0';
  wrap.appendChild(left); wrap.appendChild(right); body.appendChild(wrap);
  return { left, right };
}
function statusLine(body: HTMLElement, text: string): HTMLElement { const p = para(body, text); p.style.cssText = 'margin:0 0 .5rem 0;color:var(--amber);font-family:var(--f-label);font-size:.75rem'; return p; }

function itemRows(d: ItemDef): [string, string][] {
  const rows: [string, string][] = [];
  const P = G.progress, l = P.loadout(slot);
  if (d.kind === 'weapon') {
    const w = weaponDef(d.id), cur = weaponDef(l.weapon);
    if (w) {
      const diff = cur && cur.id !== w.id ? '  (' + sgn(w.damage - cur.damage) + ' vs held)' : '';
      rows.push(['Damage', w.damage + ' ' + w.dtype + diff], ['Crit', Math.round(w.critChance * 100) + '% \u00d7' + w.critMult], ['Backstab', '\u00d7' + w.backstabMult], ['Family', w.family]);
    }
  }
  if (d.mods) {
    const curId = d.kind === 'garb' ? l.garb : d.kind === 'wick' ? l.wick : '';
    const cur = curId && curId !== d.id && ITEMS[curId] ? ITEMS[curId].mods || {} : null;
    for (const k of Object.keys(MOD_LABEL) as (keyof Mods)[]) {
      const v = d.mods[k] || 0, c = cur ? cur[k] || 0 : 0;
      if (!v && !c) continue;
      const pc = MOD_LABEL[k][1], shown = k === 'def' ? -v : v, base = k === 'def' ? -c : c;
      rows.push([MOD_LABEL[k][0], (pc ? pct(shown) : sgn(shown)) + (cur ? '  (was ' + (pc ? pct(base) : sgn(base)) + ')' : '')]);
    }
  }
  if (d.art) { const a = artDef(d.art); if (a) rows.push(['Flame cost', String(a.cost)], ['Cooldown', a.cooldown + ' s']); }
  if (d.price > 0) rows.push(['Worth', P.sellPrice(d.id) + ' wax']);
  return rows;
}
function showItem(pane: DetailPane, d: ItemDef): void {
  const a = d.art ? artDef(d.art) : undefined;
  pane.set({ title: d.name, sub: RARITY_NAMES[d.rarity] + ' ' + KIND_NAMES[d.kind].toLowerCase() + (G.progress.count(d.id) > 1 ? '  \u00b7  \u00d7' + G.progress.count(d.id) : ''), icon: d.icon, body: d.desc + (d.note ? '\n' + d.note : '') + (a && a.desc ? '\n' + a.desc : ''), rows: itemRows(d) });
  const b = pane.el.querySelector('.gw-detail-body') as HTMLElement | null; if (b) b.style.whiteSpace = 'pre-line';
}
const KIND_ORDER: ItemKind[] = ['weapon', 'garb', 'charm', 'wick', 'lens', 'use', 'throw', 'upgrade', 'key', 'mat'];
function equippedTag(d: ItemDef): string {
  const l = G.progress.loadout(slot);
  if (l.weapon === d.id || l.garb === d.id || l.wick === d.id || l.charms.indexOf(d.id) >= 0) return 'Equipped';
  const i = l.lenses.indexOf(d.id); if (i >= 0) return 'Lens ' + 'I'.repeat(i + 1);
  if (l.quick === d.id) return 'Quick';
  return '';
}
/** Keep focus where it was after a list is rebuilt. */
function refocus(ctx: ScreenCtx, i: number): void { if (ctx.nav.count) ctx.nav.focus(Math.max(0, Math.min(ctx.nav.count - 1, i)), true); }
function siblingTabs(a: UiAction, self: string, other: string): boolean {
  if (a !== 'tabL' && a !== 'tabR') return false;
  if ((G as unknown as { journal?: { registerTab?: unknown } }).journal?.registerTab) return false;   // the journal owns tabbing when it exists
  sfx('ui_tab'); G.ui.closeScreen(self); G.ui.openScreen(other, { slot });
  return true;
}

// ------------------------------------------------------------------ pack
function packScreen() {
  let rebuild: () => void = () => {};
  return defineScreen({
    id: 'pack', title: 'Pack', size: 'wide',
    hints: [['confirm', 'Equip / Use'], ['alt', 'Set quick item'], ['tabR', 'Lantern'], ['cancel', 'Back']] as HintSpec[],
    build(ctx) {
      pickSlot(ctx.arg);
      const head = statusLine(ctx.body, '');
      const { left, right } = split(ctx.body);
      const pane = detailPane(right);
      const lw = list<ListItem & { d: ItemDef }>(ctx.nav, left, [], () => {});
      const act = (d: ItemDef): void => {
        const P = G.progress;
        if (d.kind === 'weapon' || d.kind === 'garb' || d.kind === 'charm' || d.kind === 'wick' || d.kind === 'lens') P.equip(slot, d.id);
        else if (d.use) { if (d.kind === 'throw') { P.setQuick(slot, d.id); sfx('equip'); } else P.use(slot, d.id); }
        else sfx('ui_error');
        rebuild();
      };
      rebuild = () => {
        const P = G.progress, keep = ctx.nav.index, dv = P.derive(slot), l = P.loadout(slot);
        ctx.panel.setTitle(who() + 'Pack');
        head.textContent = 'Wax ' + wax() + '  \u00b7  Kindled ' + dv.level + '  \u00b7  Health ' + dv.maxHp + '  \u00b7  Breath ' + dv.maxStamina + '  \u00b7  Damage ' + pct(dv.atk - 1) + '  \u00b7  Wielding ' + itemOrStub(l.weapon).name;
        const owned = P.owned().slice().sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || b.rarity - a.rarity);
        lw.setItems(owned.map(d => ({ d, label: d.name, sub: KIND_NAMES[d.kind], icon: d.icon, right: equippedTag(d) || (P.count(d.id) > 1 ? '\u00d7' + P.count(d.id) : '') })));
        lw.entries.forEach((en, i) => {
          const d = owned[i];
          en.onPick = () => act(d);
          en.onFocus = () => showItem(pane, d);
          en.onAlt = () => { if (d.use) { P.setQuick(slot, d.id); sfx('equip'); rebuild(); } else sfx('ui_error'); };
          en.sound = '';
        });
        if (!owned.length) pane.set({ title: 'Empty', body: 'Nothing but lint and good intentions.' });
        refocus(ctx, keep < 0 ? 0 : keep);
        const cur = ctx.nav.index >= 0 ? owned[ctx.nav.index] : null; if (cur) showItem(pane, cur);
      };
      rebuild();
    },
    onAction(a) {
      if (a === 'alt2' && nextSlot()) { rebuild(); return true; }
      return siblingTabs(a, 'pack', 'lantern');
    },
  });
}

// ------------------------------------------------------------------ lantern
function lanternScreen() {
  let rebuild: () => void = () => {};
  return defineScreen({
    id: 'lantern', title: 'Lantern', size: 'wide',
    hints: [['confirm', 'Change'], ['left', 'Previous'], ['right', 'Next'], ['tabL', 'Pack'], ['cancel', 'Back']] as HintSpec[],
    build(ctx) {
      pickSlot(ctx.arg);
      const head = statusLine(ctx.body, '');
      const { left, right } = split(ctx.body);
      const pane = detailPane(right);
      const lw = list<ListItem>(ctx.nav, left, [], () => {});
      const BTN = ['Art1', 'Art2', 'Art3'] as const;
      const cycle = (row: number, dir: number): void => {
        const P = G.progress, l = P.loadout(slot);
        if (row === 0) {
          const opts = P.owned().filter(d => d.kind === 'wick').map(d => d.id);
          if (opts.length) P.equip(slot, opts[(opts.indexOf(l.wick) + dir + opts.length) % opts.length]);
        } else {
          const s = row - 1, opts = [''].concat(P.owned().filter(d => d.kind === 'lens' && (l.lenses.indexOf(d.id) < 0 || l.lenses[s] === d.id)).map(d => d.id));
          P.setLens(slot, s, opts[(opts.indexOf(l.lenses[s]) + dir + opts.length) % opts.length]); sfx('equip');
        }
        rebuild();
      };
      const show = (row: number): void => {
        const l = G.progress.loadout(slot), id = row === 0 ? l.wick : l.lenses[row - 1], d = id ? ITEMS[id] : null;
        if (!d) { pane.set({ title: row === 0 ? 'No wick' : 'Empty socket', body: row === 0 ? 'The lantern burns plain.' : 'Lenses are found, earned from the great shades, or bought from Finch.' }); return; }
        showItem(pane, d);
        if (row > 0) { const hint = el('p', 'gw-detail-body', 'Cast with ' + G.input.glyph(me().player!.inputSlot < 0 ? 0 : me().player!.inputSlot, BTN[row - 1]) + '. Flame returns as you land blows.'); hint.style.color = 'var(--amber)'; pane.el.appendChild(hint); }
      };
      rebuild = () => {
        const P = G.progress, l = P.loadout(slot), keep = ctx.nav.index, dv = P.derive(slot);
        ctx.panel.setTitle(who() + 'Lantern');
        head.textContent = 'Flame pips ' + dv.maxFlame + '  \u00b7  Art power ' + pct(dv.art - 1) + '  \u00b7  Lantern reach ' + dv.light.toFixed(1) + ' tiles';
        const rows: ListItem[] = [{ label: l.wick ? itemOrStub(l.wick).name : 'No wick', sub: 'Wick \u00b7 ' + (l.wick && ITEMS[l.wick] ? ITEMS[l.wick].note || '' : 'passive'), icon: l.wick ? itemOrStub(l.wick).icon : 'icon/lantern', right: '\u25c0 \u25b6' }];
        for (let i = 0; i < 3; i++) {
          const d = l.lenses[i] ? ITEMS[l.lenses[i]] : null, a = d && d.art ? artDef(d.art) : undefined;
          rows.push({ label: a ? a.name : 'Empty', sub: 'Lens ' + 'I'.repeat(i + 1) + (a ? ' \u00b7 ' + a.cost + ' flame \u00b7 ' + a.cooldown + ' s' : ''), icon: d ? d.icon : 'icon/flame_pip_empty', right: '\u25c0 \u25b6' });
        }
        lw.setItems(rows);
        lw.entries.forEach((en, i) => { en.onPick = () => cycle(i, 1); en.onAdjust = (dir) => { cycle(i, dir); return true; }; en.onFocus = () => show(i); en.sound = ''; });
        refocus(ctx, keep < 0 ? 0 : keep);
        show(Math.max(0, ctx.nav.index));
      };
      rebuild();
    },
    onAction(a) {
      if (a === 'alt2' && nextSlot()) { rebuild(); return true; }
      return siblingTabs(a, 'lantern', 'pack');
    },
  });
}

// ------------------------------------------------------------------ kindle
const STAT_INFO: Record<Stat, { name: string; icon: string; blurb: string }> = {
  vigor: { name: 'Vigor', icon: 'icon/heart', blurb: 'More of you to lose. The third point adds a flask draught.' },
  breath: { name: 'Breath', icon: 'icon/stamina', blurb: 'Swing, roll and guard for longer. From the third point you take 6% less harm.' },
  edge: { name: 'Edge', icon: 'icon/sword_crossed', blurb: 'Every blow and every art lands harder.' },
  glow: { name: 'Glow', icon: 'icon/flame_pip', blurb: 'Stronger arts and a wider lantern. Every third point adds a Flame pip.' },
};
function kindleScreen() {
  let rebuild: () => void = () => {};
  return defineScreen({
    id: 'kindle', title: 'Kindle', size: 'normal',
    hints: [['confirm', 'Kindle'], ['cancel', 'Rise']] as HintSpec[],
    build(ctx) {
      pickSlot(ctx.arg);
      let armed = -1;
      const head = statusLine(ctx.body, '');
      const note = para(ctx.body, 'Feed the flame gloamwax and it gives a little back, for good. Choose what grows.');
      note.style.margin = '0 0 .5rem 0';
      const lw = list<ListItem>(ctx.nav, ctx.body, [], () => {}, { iconScale: 3 });
      rebuild = () => {
        const P = G.progress, l = P.loadout(slot), keep = ctx.nav.index, cost = P.cost(slot), cur = P.derive(slot), can = l.free > 0 || wax() >= cost;
        ctx.panel.setTitle(who() + 'Kindle');
        head.textContent = 'Kindled ' + cur.level + '  \u00b7  Wax ' + wax() + '  \u00b7  ' + (l.free > 0 ? 'Free kindlings ' + l.free : 'Next costs ' + cost + ' wax');
        const rows: ListItem[] = STATS.map(s => {
          const nx = P.derive(slot, { ...l, stats: { ...l.stats, [s]: l.stats[s] + 1 } }), I = STAT_INFO[s];
          const ch: string[] = [];
          if (nx.maxHp !== cur.maxHp) ch.push('Health ' + cur.maxHp + ' \u2192 ' + nx.maxHp);
          if (nx.maxStamina !== cur.maxStamina) ch.push('Breath ' + cur.maxStamina + ' \u2192 ' + nx.maxStamina);
          if (nx.atk !== cur.atk) ch.push('Damage ' + pct(cur.atk - 1) + ' \u2192 ' + pct(nx.atk - 1));
          if (nx.art !== cur.art) ch.push('Art power ' + pct(cur.art - 1) + ' \u2192 ' + pct(nx.art - 1));
          if (nx.light !== cur.light) ch.push('Reach ' + cur.light.toFixed(1) + ' \u2192 ' + nx.light.toFixed(1));
          if (nx.maxFlame !== cur.maxFlame) ch.push('Flame pips ' + cur.maxFlame + ' \u2192 ' + nx.maxFlame);
          if (nx.maxFlask !== cur.maxFlask) ch.push('Flask ' + cur.maxFlask + ' \u2192 ' + nx.maxFlask);
          if (nx.def !== cur.def) ch.push('Harm taken ' + pct(nx.def - cur.def));
          return { label: I.name + '  ' + l.stats[s] + ' \u2192 ' + (l.stats[s] + 1), sub: ch.join('  \u00b7  '), icon: I.icon, right: l.free > 0 ? 'FREE' : cost + ' wax', disabled: !can, hint: 'Not enough wax', desc: I.blurb };
        });
        // Row 0 is a neutral "Rise" and holds the initial focus; spending wax takes two presses on the same row.
        if (armed >= 0 && rows[armed] && !rows[armed].disabled && l.free <= 0) rows[armed].right = 'Again: spend ' + cost;
        else armed = -1;
        lw.setItems([{ label: 'Rise', sub: 'Leave the flame as it is.' } as ListItem].concat(rows));
        lw.entries.forEach((en, j) => {
          const i = j - 1;
          if (i < 0) { en.onPick = () => ctx.close(); return; }
          en.sound = '';
          en.onPick = () => {
            if (l.free <= 0 && can && armed !== i) { armed = i; sfx('ui_move'); rebuild(); return; }
            armed = -1;
            if (P.kindle(slot, STATS[i])) { G.ui.toast(STAT_INFO[STATS[i]].name + ' kindled', { icon: STAT_INFO[STATS[i]].icon, kind: 'good' }); rebuild(); }
            else sfx('ui_error');
          };
        });
        refocus(ctx, keep < 0 ? 0 : keep);
      };
      rebuild();
    },
    onAction(a) { if (a === 'alt2' && nextSlot()) { rebuild(); return true; } return false; },
  });
}

// ------------------------------------------------------------------ shop
function shopScreen() {
  let rebuild: () => void = () => {};
  let tw: TabsWidget | null = null;
  return defineScreen({
    id: 'shop', title: 'Shop', size: 'wide',
    hints: [['confirm', 'Trade'], ['tabR', 'Buy / Sell'], ['cancel', 'Leave']] as HintSpec[],
    build(ctx) {
      pickSlot(ctx.arg);
      const P = G.progress, a = ctx.arg as { shop?: string } | string | undefined;
      const sid = typeof a === 'string' ? a : (a && a.shop) || 'chandlery', S = P.shops[sid] || P.shops.chandlery;
      let mode = 0;
      const head = statusLine(ctx.body, '');
      tw = S.buys ? tabs(ctx.body, ['Buy', 'Sell'], (i) => { mode = i; rebuild(); }, 0) : null;
      const { left, right } = split(ctx.body);
      const pane = detailPane(right);
      const lw = list<ListItem>(ctx.nav, left, [], () => {});
      rebuild = () => {
        const keep = ctx.nav.index, w = wax();
        ctx.panel.setTitle(who() + S.name);
        head.textContent = 'Wax ' + w + '  \u00b7  ' + S.keeper + ': \u201c' + S.greet + '\u201d';
        let defs: ItemDef[]; let rows: ListItem[]; let pick: (d: ItemDef) => boolean;
        if (mode === 0) {
          const es = S.stock.filter(e => ITEMS[e.item]);
          defs = es.map(e => ITEMS[e.item]);
          rows = es.map(e => {
            const d = ITEMS[e.item], left = P.stockLeft(S.id, e), price = P.priceOf(d, e);
            return { label: d.name, sub: KIND_NAMES[d.kind] + (left > 0 ? '  \u00b7  ' + left + ' left' : ''), icon: d.icon, right: left > 0 ? price + ' wax' : 'Sold', disabled: left <= 0 || w < price, hint: left <= 0 ? 'None left today' : 'Not enough wax' };
          });
          pick = (d) => P.buy(slot, S.id, d.id);
        } else {
          defs = P.owned().filter(d => P.sellPrice(d.id) > 0 && P.spare(d.id) > 0);
          rows = defs.map(d => ({ label: d.name, sub: KIND_NAMES[d.kind] + '  \u00b7  \u00d7' + P.spare(d.id), icon: d.icon, right: '+' + P.sellPrice(d.id) + ' wax' }));
          pick = (d) => P.sell(slot, d.id);
        }
        lw.setItems(rows);
        lw.entries.forEach((en, i) => { en.sound = ''; en.onFocus = () => showItem(pane, defs[i]); en.onPick = () => { if (!pick(defs[i])) sfx('ui_error'); rebuild(); }; });
        if (!defs.length) pane.set({ title: mode ? 'Nothing to sell' : 'Bare shelves', body: mode ? 'Finch buys hides, bones and whatever the dark leaves behind.' : 'Come back after dawn.' });
        refocus(ctx, keep < 0 ? 0 : keep);
        const cur = ctx.nav.index >= 0 ? defs[ctx.nav.index] : null; if (cur) showItem(pane, cur);
      };
      rebuild();
    },
    onAction(a) {
      if (tw && tw.handle(a)) return true;
      if (a === 'alt2' && nextSlot()) { rebuild(); return true; }
      return false;
    },
  });
}

export function registerScreens(): void {
  if (!G.ui) return;
  for (const s of [packScreen(), lanternScreen(), kindleScreen(), shopScreen()]) G.ui.registerScreen(s);
}
