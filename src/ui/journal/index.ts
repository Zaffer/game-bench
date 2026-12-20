// The Journal: the game's diegetic menu. A tab registry (G.journal.registerTab) with built-in tabs
// Leads, Map, Bestiary, Lore and Party. Other modules add their own tabs (Pack, Lantern, Cards ...).
import { G } from '../../core/game';
import type { UiAction, UIScreen, Entity } from '../../core/types';
import { LORE, LORE_BY_ID, BESTIARY, BESTIARY_BY_ID, storyApi, advanceLead } from '../../story/index';
import type { LeadView, JournalPage } from '../../story/index';
import { el, sfx, nav, panel, tabs, list, button, hideTooltip } from '../widgets';
import type { Nav, TabsWidget, ListItem } from '../widgets';
import { icon, firstFrame, cssHex } from '../dom';
import { createMap, trackExploration, discovered, resetMap } from './map';
import type { MapView } from './map';
import { initCoopHud } from '../coophud';

export interface JournalTabCtx { nav: Nav; close(): void; refresh(): void; setHints(h: [string, string][]): void }
export interface JournalTab {
  id: string; title: string; order?: number;
  /** id of a registered UI screen to open from this tab; the tab is hidden while that screen is not registered */
  screen?: string;
  /** build the page into `el`, registering focusables on ctx.nav; may return a cleanup */
  render?(el: HTMLElement, ctx: JournalTabCtx): void | (() => void);
  /** runs before the nav; return true to consume */
  onAction?(a: UiAction): boolean;
  /** return false to hide the tab */
  visible?(): boolean;
}
export interface JournalApi {
  registerTab(tab: JournalTab): void;
  open(tabId?: string): void;
  /** mob def ids seen -> kills */
  bestiary(): Record<string, number>;
  /** mark a lore text as read (also done automatically on `objectUse` of 'lore' objects) */
  readLore(id: string): void;
}
declare module '../../core/types' {
  interface Game { journal: JournalApi }
}

const SCREEN = 'journal';
const tabsReg: JournalTab[] = [];
const kills: Record<string, number> = {};
const loreRead = new Set<string>();
let lastTab = 'leads';

function story(): typeof G.story { return (G as { story?: typeof G.story }).story || storyApi; }
function hasScreen(id: string): boolean {
  const ui = G.ui as unknown as { hasScreen?(id: string): boolean };
  return ui.hasScreen ? ui.hasScreen(id) : false;
}
function bestiaryId(def: string): string { return def.startsWith('boss_') ? def.slice(5) : def; }
function noteMob(e: Entity | null | undefined, killed: boolean): void {
  if (!e || e.kind !== 'mob') return;
  const id = bestiaryId(e.def);
  if (!BESTIARY_BY_ID[id]) return;
  kills[id] = (kills[id] || 0) + (killed ? 1 : 0);
}
function empty(parent: HTMLElement, text: string): void { parent.appendChild(el('div', 'gwj-empty', text)); }
function pageOf(parent: HTMLElement): { list: HTMLElement; page: HTMLElement } {
  const spread = el('div', 'gwj-spread');
  const l = el('div', 'gwj-left'), p = el('div', 'gwj-page');
  spread.appendChild(l); spread.appendChild(p); parent.appendChild(spread);
  return { list: l, page: p };
}

// ---------------------------------------------------------------- Leads
function leadsTab(): JournalTab {
  return {
    id: 'leads', title: 'Leads', order: 0,
    render(root, ctx) {
      const st = story();
      if (!st) { empty(root, 'The journal is blank. Nobody has told you anything yet.'); return; }
      let views: LeadView[] = [], pages: JournalPage[] = [];
      try { views = st.leads(); pages = st.journal(); } catch { /* story not ready */ }
      const rank = (l: LeadView) => (l.done ? 30 : l.active ? 0 : 20) + (l.main ? 0 : 5) + (l.id === 'beacon' ? 2 : 0);
      const shown = views.filter(l => l.main || l.stage >= 0).sort((a, b) => rank(a) - rank(b));
      if (!shown.length) { empty(root, 'No leads yet.'); return; }
      const { list: left, page } = pageOf(root);
      const show = (l: LeadView) => {
        page.textContent = '';
        const pg = pages.find(p => p.leadId === l.id);
        const head = el('div', 'gwj-kicker', (l.main ? 'Lead' : 'Side lead') + (l.done ? ' · sealed' : l.pinned ? ' · pinned' : ''));
        page.appendChild(head);
        page.appendChild(el('h2', 'gwj-q' + (l.done ? ' gwj-done' : ''), l.question));
        if (!pg) {
          page.appendChild(el('p', 'gwj-entry gwj-faint', l.id === 'beacon'
            ? 'I do not know enough to ask this yet. Flame, oil and glass first.'
            : 'Nothing written yet. Somebody in the village will know where to start: ask at the inn.'));
          return;
        }
        page.appendChild(el('div', 'gwj-sub', 'What I know'));
        pg.entries.forEach((t, i) => {
          const [mine, ...quote] = t.split('\n');
          const e = el('div', 'gwj-entry');
          e.appendChild(el('span', 'gwj-num', (i + 1) + '.'));
          const body = el('div', '');
          body.appendChild(el('p', '', mine));
          if (quote.length) body.appendChild(el('p', 'gwj-quote', quote.join(' ')));
          e.appendChild(body);
          page.appendChild(e);
        });
        if (pg.hint) {
          page.appendChild(el('div', 'gwj-sub', l.done ? 'How it ended' : 'Next'));
          page.appendChild(el('p', 'gwj-next', pg.hint + '.'));
        }
        if (l.done) page.appendChild(el('div', 'gwj-seal', 'Sealed'));
      };
      const items: (ListItem & { lead: LeadView })[] = shown.map(l => ({
        lead: l, label: l.title,
        sub: l.done ? 'Answered' : l.stage < 0 ? 'Not yet asked' : l.objective,
        right: l.pinned ? 'Pinned' : l.done ? 'Sealed' : '',
        desc: l.done || l.stage < 0 ? l.question : (l.pinned ? 'Confirm to unpin.' : 'Confirm to pin: Pip and the tracker follow the pinned lead.'),
      }));
      const lw = list(ctx.nav, left, items, (it) => {
        const l = it.lead;
        if (l.done || l.stage < 0) { sfx('ui_error'); return; }
        try { st.pin(l.pinned ? null : l.id); } catch { /* ignore */ }
        sfx('quest');
        ctx.refresh();
      }, { cls: 'gwj-leads' });
      lw.entries.forEach((e, i) => { e.onFocus = () => show(items[i].lead); e.sound = ''; if (items[i].lead.done) lw.rows[i].classList.add('gwj-struck'); });
      show(items[Math.max(0, items.findIndex(i => i.lead.pinned))].lead);
      ctx.setHints([['confirm', 'Pin / unpin'], ['cancel', 'Close']]);
    },
  };
}

// ---------------------------------------------------------------- Map
function mapTab(): JournalTab {
  let view: MapView | null = null;
  return {
    id: 'map', title: 'Map', order: 10,
    render(root, ctx) {
      if (!G.area) { empty(root, 'No ground to draw yet.'); return; }
      trackExploration();
      view = createMap(root);
      ctx.setHints([['confirm', 'Zoom'], ['cancel', 'Close']]);
      if (G.dev) (window as unknown as Record<string, unknown>).__journalMap = view;
      return () => { view?.destroy(); view = null; };
    },
    onAction(a) { return view ? view.onAction(a) : false; },
  };
}

// ---------------------------------------------------------------- Bestiary
function bestiaryTab(): JournalTab {
  return {
    id: 'bestiary', title: 'Bestiary', order: 40,
    render(root, ctx) {
      const { list: left, page } = pageOf(root);
      const seen = (id: string) => kills[id] !== undefined;
      const spriteOf = (id: string) => firstFrame(`${id}/idle/1/0`, `${id}/idle/0/0`, `${id}/walk/1/0`, `${id}/idle/2/0`);
      const show = (id: string) => {
        page.textContent = '';
        const b = BESTIARY_BY_ID[id], k = kills[id] || 0;
        if (!seen(id)) {
          page.appendChild(el('div', 'gwj-kicker', 'Unmet'));
          page.appendChild(el('h2', 'gwj-q', '???'));
          page.appendChild(el('p', 'gwj-entry gwj-faint', 'Something I have not met yet. The page is ruled and waiting.'));
          return;
        }
        page.appendChild(el('div', 'gwj-kicker', b.name + (k ? ` · ${k} put down` : ' · seen')));
        const head = el('div', 'gwj-beast-head');
        const f = spriteOf(id);
        if (f) { const ic = icon(f, 3); ic.classList.add('gwj-beast-icon'); head.appendChild(ic); }
        head.appendChild(el('h2', 'gwj-q', b.question));
        page.appendChild(head);
        page.appendChild(el('div', 'gwj-sub', 'What I have seen of it'));
        page.appendChild(el('p', 'gwj-entry', b.lines[0]));
        if (k >= 1) page.appendChild(el('p', 'gwj-entry', b.lines[1]));
        page.appendChild(el('div', 'gwj-sub', 'Weakness'));
        page.appendChild(el('p', k >= 3 ? 'gwj-next' : 'gwj-entry gwj-faint', k >= 3 ? b.weakness : `Put down ${3 - k} more and I will have worked it out.`));
      };
      const items: (ListItem & { bid: string })[] = BESTIARY.map(b => ({
        bid: b.id, label: seen(b.id) ? b.name : '???', sub: seen(b.id) ? b.question : 'Unmet', right: kills[b.id] ? '×' + kills[b.id] : '',
      }));
      const lw = list(ctx.nav, left, items, () => { /* reading only */ }, { cls: 'gwj-leads' });
      lw.entries.forEach((e, i) => { e.onFocus = () => show(items[i].bid); e.sound = ''; if (!seen(items[i].bid)) lw.rows[i].classList.add('gwj-unknown'); });
      show(items[Math.max(0, items.findIndex(i => seen(i.bid)))].bid);
      const n = BESTIARY.filter(b => seen(b.id)).length;
      left.insertBefore(el('div', 'gwj-count', `${n} of ${BESTIARY.length} met`), left.firstChild);
      ctx.setHints([['cancel', 'Close']]);
    },
  };
}

// ---------------------------------------------------------------- Lore
function loreTab(): JournalTab {
  return {
    id: 'lore', title: 'Lore', order: 50,
    render(root, ctx) {
      const found = LORE.filter(l => loreRead.has(l.id));
      if (!found.length) {
        empty(root, `Nothing copied down yet (0 of ${LORE.length}). Plaques, logbooks and gravestones are worth reading: I keep their exact words here.`);
        ctx.setHints([['cancel', 'Close']]);
        return;
      }
      const { list: left, page } = pageOf(root);
      const show = (id: string) => {
        const l = LORE_BY_ID[id];
        page.textContent = '';
        page.appendChild(el('div', 'gwj-kicker', 'Copied down'));
        page.appendChild(el('h2', 'gwj-q', l.title));
        page.appendChild(el('p', 'gwj-entry gwj-quote', l.text));
      };
      const items: (ListItem & { lid: string })[] = found.map(l => ({ lid: l.id, label: l.title }));
      const lw = list(ctx.nav, left, items, () => { /* reading only */ }, { cls: 'gwj-leads' });
      lw.entries.forEach((e, i) => { e.onFocus = () => show(items[i].lid); e.sound = ''; });
      left.insertBefore(el('div', 'gwj-count', `${found.length} of ${LORE.length} found`), left.firstChild);
      show(items[0].lid);
      ctx.setHints([['cancel', 'Close']]);
    },
  };
}

// ---------------------------------------------------------------- Party
function partyTab(): JournalTab {
  return {
    id: 'party', title: 'Party', order: 80,
    render(root, ctx) {
      const box = el('div', 'gwj-party');
      root.appendChild(box);
      box.appendChild(el('div', 'gwj-count', 'Who is carrying a lantern'));
      const players = G.players || [];
      const items: (ListItem & { slot: number })[] = players.map((p, i) => {
        const ps = p.player;
        return {
          slot: ps ? ps.slot : i, label: ps?.name || 'Wick ' + (i + 1),
          sub: i === 0 ? 'Holds the journal' : 'Confirm to leave the vigil',
          right: `P${(ps ? ps.slot : i) + 1}` + (ps && !ps.local ? ' · away' : ''), disabled: i === 0, hint: '',
        };
      });
      const lw = list(ctx.nav, box, items, (it) => {
        try { G.sim.removePlayer(it.slot); G.ui.toast(`Player ${it.slot + 1} left the vigil.`); } catch (e) { console.error('[gloamwick] removePlayer failed', e); }
        ctx.refresh();
      }, { cls: 'gwj-leads' });
      lw.rows.forEach((r, i) => {
        const sw = el('span', 'gwj-swatch'); sw.style.background = cssHex(players[i].player?.color || players[i].accent || 0xf5a93b);
        r.insertBefore(sw, r.firstChild);
      });
      if (players.length < 4) box.appendChild(el('p', 'gwj-note', 'To add a couch player, press any button on another controller while you are out walking. Up to four lanterns.'));
      ctx.setHints([['confirm', 'Select'], ['cancel', 'Close']]);
    },
  };
}

// ---------------------------------------------------------------- screen
function visibleTabs(): JournalTab[] {
  return tabsReg.filter(t => {
    if (t.screen && !hasScreen(t.screen)) return false;
    if (!t.screen && !t.render) return false;
    try { return !t.visible || t.visible(); } catch { return false; }
  }).sort((a, b) => (a.order ?? 60) - (b.order ?? 60));
}

function journalScreen(): UIScreen {
  let strip: TabsWidget | null = null;
  let shown: JournalTab[] = [];
  let cur: JournalTab | null = null;
  let n: Nav | null = null;
  let cleanup: void | (() => void);
  let content: HTMLElement | null = null;
  let setHints: (h: [string, string][]) => void = () => { /* set on open */ };
  const close = () => G.ui.closeScreen(SCREEN);

  function render(): void {
    if (!content || !cur) return;
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = undefined;
    hideTooltip();
    content.textContent = '';
    content.className = 'gwj-content gwj-tab-' + cur.id;
    const nv = nav({ memory: 'journal:' + cur.id });
    n = nv;
    setHints([['confirm', 'Select'], ['cancel', 'Close']]);
    const ctx: JournalTabCtx = { nav: nv, close, refresh: render, setHints };
    const tab = cur;
    try {
      if (tab.screen && !tab.render) {
        const box = el('div', 'gwj-party');
        content.appendChild(box);
        button(nv, box, 'Open ' + tab.title, () => G.ui.openScreen(tab.screen!), { kind: 'primary' });
      } else cleanup = tab.render!(content, ctx);
    } catch (e) {
      console.error('[gloamwick] journal tab failed', tab.id, e);
      content.textContent = '';
      empty(content, 'This page is stuck together.');
    }
    nv.ready();
  }

  return {
    id: SCREEN,
    open(root, arg) {
      shown = visibleTabs();
      const want = typeof arg === 'string' ? arg : lastTab;
      const start = Math.max(0, shown.findIndex(t => t.id === want));
      const p = panel('Journal', { size: 'full', cls: 'gwj', onClose: close });
      setHints = (h) => p.setHints([['tabL', 'Prev page'], ['tabR', 'Next page'], ...h] as Parameters<typeof p.setHints>[0]);
      root.appendChild(p.el);
      content = el('div', 'gwj-content');
      strip = tabs(p.body, shown.map(t => t.title), (i) => {
        cur = shown[i]; lastTab = cur.id;
        if (content && content.isConnected) sfx('page');
        render();
      }, start);
      p.body.appendChild(content);
      sfx('page');
      return () => {
        if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
        cleanup = undefined; hideTooltip(); content = null; strip = null; cur = null; n = null;
      };
    },
    onAction(a) {
      if (strip && strip.handle(a)) return true;
      if (cur && cur.onAction) { try { if (cur.onAction(a)) return true; } catch (e) { console.error(e); } }
      return n ? n.handle(a) : false;
    },
  };
}

const CSS = `
.gwj .gw-panel-body{display:flex;flex-direction:column;overflow:hidden}
.gwj .gw-tabs{flex:0 0 auto}
.gwj-content{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.gwj-spread{flex:1 1 auto;min-height:0;display:flex;gap:1rem}
.gwj-left{flex:0 0 22rem;min-width:0;overflow-y:auto;scrollbar-width:thin;padding-right:.25rem}
.gwj-page{flex:1 1 auto;min-width:0;overflow-y:auto;scrollbar-width:thin;padding:1.25rem 1.75rem 1.5rem;position:relative;color:#2a1c22;
  background:linear-gradient(90deg,rgba(60,36,28,.22),transparent 1.25rem),repeating-linear-gradient(180deg,transparent 0 1.6875rem,rgba(94,58,44,.13) 1.6875rem 1.75rem),#e6d8b2;
  box-shadow:inset 0 0 0 var(--px) #8a5a3a,inset 0 0 2.5rem rgba(94,58,44,.35),0 0 0 var(--px) var(--ink)}
.gwj-kicker{font-family:var(--f-label);font-size:var(--fl-xs);letter-spacing:.16em;text-transform:uppercase;color:#8f1f33}
.gwj-q{margin:.25rem 0 .75rem;font-family:var(--f-body);font-weight:700;font-size:1.875rem;line-height:1.15;color:#24161a}
.gwj-q.gwj-done{text-decoration:line-through;text-decoration-color:rgba(143,31,51,.7);color:#5e3a2c}
.gwj-sub{margin:1rem 0 .375rem;font-family:var(--f-label);font-size:var(--fl-xs);letter-spacing:.14em;text-transform:uppercase;color:#6b4416;border-bottom:var(--px) dashed rgba(107,68,22,.5);padding-bottom:.125rem}
.gwj-entry{display:flex;gap:.5rem;margin:0 0 .5rem;font-size:1.125rem;line-height:1.4;color:#2a1c22}
.gwj-entry p{margin:0 0 .25rem}
.gwj-num{flex:0 0 1.25rem;font-family:var(--f-mono);font-size:1.125rem;color:#8a5a3a}
.gwj-quote{font-style:italic;color:#4a2c34}
p.gwj-entry{display:block}
.gwj-faint{color:#6b5a5c;font-style:italic}
.gwj-next{margin:0;font-size:1.1875rem;line-height:1.4;font-weight:700;color:#56142a}
.gwj-seal{position:absolute;top:1rem;right:1.25rem;width:4.25rem;height:4.25rem;border-radius:50%;display:flex;align-items:center;justify-content:center;transform:rotate(-12deg);
  font-family:var(--f-label);font-size:var(--fl-xs);letter-spacing:.08em;text-transform:uppercase;color:#ffe08a;background:radial-gradient(circle at 38% 32%,#c7383e,#8f1f33 62%,#56142a);box-shadow:0 0 0 var(--px) #2a0d18,.125rem .1875rem 0 rgba(42,13,24,.4)}
.gwj-leads .gw-item-right{font-family:var(--f-label);font-size:var(--fl-xs);letter-spacing:.1em;text-transform:uppercase;color:var(--amber)}
.gwj-struck .gw-item-label{text-decoration:line-through;color:var(--bone-2)}
.gwj-unknown .gw-item-label,.gwj-unknown .gw-item-sub{color:var(--slate-3)}
.gwj-count{margin:0 0 .5rem;font-family:var(--f-label);font-size:var(--fl-xs);letter-spacing:.14em;text-transform:uppercase;color:var(--brass-3)}
.gwj-empty{margin:auto;max-width:34rem;padding:2rem;text-align:center;font-size:1.125rem;line-height:1.45;color:var(--bone-3)}
.gwj-beast-head{display:flex;align-items:center;gap:1rem}
.gwj-beast-icon{flex:0 0 auto;filter:drop-shadow(.125rem .125rem 0 rgba(42,28,34,.35))}
.gwj-party{width:min(40rem,100%);margin:0 auto;overflow-y:auto}
.gwj-swatch{flex:0 0 auto;width:1.25rem;height:1.25rem;box-shadow:0 0 0 var(--px) var(--ink),inset 0 0 0 var(--px) rgba(255,255,255,.35)}
.gwj-note{margin:1rem 0 0;color:var(--bone-3);line-height:1.4}
.gwj-map{flex:1 1 auto;min-height:0;display:flex;gap:1rem}
.gwj-map-wrap{flex:1 1 auto;min-width:0;position:relative;background:#cdbb92;box-shadow:inset 0 0 0 var(--px) #8a5a3a,0 0 0 var(--px) var(--ink)}
.gwj-map-canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;touch-action:none;cursor:grab}
.gwj-map-side{flex:0 0 17rem;min-width:0;overflow-y:auto;scrollbar-width:thin}
.gwj-map-title{font-family:var(--f-label);font-size:var(--fl-m);letter-spacing:.08em;text-transform:uppercase;color:var(--flame-4)}
.gwj-map-pin{margin:.375rem 0 .875rem;color:var(--bone-3);line-height:1.35}
.gwj-legend{display:flex;flex-direction:column;gap:.375rem}
.gwj-leg{display:flex;align-items:center;gap:.5rem;font-size:.9375rem;color:var(--bone-3)}
.gwj-sw{flex:0 0 auto;width:.875rem;height:.875rem;box-shadow:0 0 0 var(--px) var(--ink)}
.gwj-sw-player{border-radius:50%;box-shadow:0 0 0 var(--px) #fff6dc,0 0 0 calc(var(--px)*2) var(--ink)}
.gwj-sw-lamp{border-radius:50%;background:#f5a93b}
.gwj-sw-lamp.gwj-sw-off{background:#6b5a5c}
.gwj-sw-poi{background:#f2ead2;transform:rotate(45deg) scale(.8)}
.gwj-sw-pin{border-radius:50%;background:transparent;box-shadow:inset 0 0 0 calc(var(--px)*2) #c7383e}
.gwj-sw-fog{background:repeating-linear-gradient(135deg,#cdbb92 0 .1875rem,#bba77c .1875rem .25rem)}
.gwj-map-help{margin-top:.875rem;font-size:.8125rem;color:var(--bone-2);line-height:1.35}
.gw-compact .gwj-left{flex-basis:14rem}
.gw-compact .gwj-page{padding:.75rem 1rem}
.gw-compact .gwj-q{font-size:1.375rem;margin-bottom:.375rem}
.gw-compact .gwj-entry{font-size:1rem}
.gw-compact .gwj-map-side{flex-basis:12rem}
.gw-compact .gwj .gw-tabs{margin-bottom:.375rem}
.gw-compact .gwj-seal{width:3.25rem;height:3.25rem;font-size:.5rem}
`;

let inited = false;
export function initJournal(): void {
  if (inited) return;
  inited = true;
  if (typeof document !== 'undefined' && !document.getElementById('gwj-style')) {
    const s = document.createElement('style'); s.id = 'gwj-style'; s.textContent = CSS; document.head.appendChild(s);
  }
  const api: JournalApi = {
    registerTab(tab) {
      const i = tabsReg.findIndex(t => t.id === tab.id);
      if (i >= 0) tabsReg[i] = tab; else tabsReg.push(tab);
    },
    open(tabId) {
      if (G.ui.currentScreen() === SCREEN) G.ui.closeScreen(SCREEN);
      G.ui.openScreen(SCREEN, tabId);
    },
    bestiary: () => ({ ...kills }),
    readLore(id) { if (LORE_BY_ID[id]) loreRead.add(id); },
  };
  G.journal = api;
  for (const t of [leadsTab(), mapTab(), bestiaryTab(), loreTab(), partyTab()]) api.registerTab(t);
  G.ui.registerScreen(journalScreen());

  const reset = () => { for (const k in kills) delete kills[k]; loreRead.clear(); resetMap(); lastTab = 'leads'; };
  G.save?.register('journal', {
    serialize: () => ({ kills, lore: [...loreRead], pois: [...discovered] }),
    deserialize: (d) => {
      reset();
      const o = (d || {}) as { kills?: Record<string, number>; lore?: string[]; pois?: string[] };
      for (const k in o.kills || {}) if (BESTIARY_BY_ID[k]) kills[k] = +o.kills![k] || 0;
      for (const id of o.lore || []) loreRead.add(id);
      for (const id of o.pois || []) discovered.add(id);
    },
    reset,
  });
  G.events.on('hit', ({ target, info }) => { noteMob(target, false); noteMob(info && info.src, false); });
  G.events.on('kill', ({ target }) => noteMob(target, true));
  (G.events as unknown as { on(t: string, fn: (p: { obj?: { type?: string; textId?: unknown; id?: unknown } }) => void): void }).on('objectUse', (p) => {
    const o = p && p.obj;
    if (!o || o.type !== 'lore') return;
    const id = typeof o.textId === 'string' ? o.textId : typeof o.id === 'string' ? o.id : '';
    if (LORE_BY_ID[id]) loreRead.add(id);
  });
  if (typeof window !== 'undefined') {
    if (G.dev) (window as unknown as Record<string, unknown>).__journalDev = { advanceLead, kills, loreRead };
    window.setInterval(() => { if (G.sim && G.sim.started && G.area && !G.time.paused) { try { trackExploration(); } catch (e) { console.error(e); } } }, 500);
  }
  try { initCoopHud(); } catch (e) { console.error('[gloamwick] coop hud failed', e); }
}
