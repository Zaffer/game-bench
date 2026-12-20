// The waylamp screen: Rest · Kindle · Step between flames (fast travel) · Wait until dawn / dusk · Leave.
// Opened by the world runtime with { lampId } when a player uses a kindled waylamp.
import { G } from '../core/game';
import type { UIScreen } from '../core/types';
import type { WorldRt } from '../world/runtime';
import { defineScreen, list, para, type ListItem } from './widgets';

interface Row extends ListItem { act: string; lamp?: string }
function world(): WorldRt { return G.world as WorldRt; }
function lampId(arg: unknown): string { return arg && typeof arg === 'object' ? String((arg as { lampId?: unknown }).lampId || '') : ''; }
function phaseName(): string { const t = G.env.tod; return t >= 0.82 || t < 0.2 ? 'Night' : t < 0.3 ? 'Dawn' : t < 0.7 ? 'Day' : 'Dusk'; }

export function waylampScreens(): UIScreen[] {
  const main = defineScreen({
    id: 'waylamp', title: 'Waylamp', size: 'narrow',
    build(ctx) {
      const id = lampId(ctx.arg), w = world();
      const me = w.lamps().find(l => l.id === id);
      const others = w.lamps().filter(l => l.lit && l.id !== id).length;
      para(ctx.body, (me ? me.name : 'A kindled lamp') + ' · ' + phaseName(), 'gw-dim');
      const night = phaseName() === 'Night' || phaseName() === 'Dusk';
      const items: Row[] = [
        { act: 'rest', label: 'Rest', sub: 'Mend wounds, refill the flask. The dark returns to its places.', kind: 'primary' },
        { act: 'kindle', label: 'Kindle', sub: 'Spend gloamwax to grow your flame.' },
        { act: 'travel', label: 'Step between flames', sub: others ? others + ' other lamp' + (others > 1 ? 's' : '') + ' burning' : '', disabled: !others, hint: 'No other lamp is kindled yet' },
        night ? { act: 'dawn', label: 'Wait until dawn', sub: 'Safer roads, leaner pickings.' } : { act: 'dusk', label: 'Wait until dusk', sub: 'The Gloam rises. Night wax runs double.' },
        { act: 'leave', label: 'Leave' },
      ];
      list<Row>(ctx.nav, ctx.body, items, (it) => {
        ctx.close();
        if (it.act === 'rest') { w.rest(id); G.ui.openScreen('waylamp', { lampId: id }); }   // back to the lamp menu, never onward into a spending screen
        else if (it.act === 'kindle') {
          const pr = (G as unknown as { progress?: { openKindle?(): void } }).progress;
          if (pr && pr.openKindle) pr.openKindle(); else G.ui.openScreen('kindle', { lampId: id });
        } else if (it.act === 'travel') G.ui.openScreen('waylamp_travel', { lampId: id });
        else if (it.act === 'dawn' || it.act === 'dusk') { w.rest(id); void w.waitUntil(it.act); }
      });
    },
  });
  const travel = defineScreen({
    id: 'waylamp_travel', title: 'Step between flames', size: 'narrow',
    build(ctx) {
      const id = lampId(ctx.arg), w = world();
      const items: Row[] = w.lamps().filter(l => l.lit && l.id !== id).map(l => {
        const a = G.areas[l.area];
        return { act: 'go', lamp: l.id, label: l.name, sub: a && a.id !== 'vale' ? a.name : '' };
      });
      if (!items.length) para(ctx.body, 'No other lamp is kindled yet.', 'gw-dim');
      list<Row>(ctx.nav, ctx.body, items, (it) => { ctx.close(); if (it.lamp) void w.fastTravel(it.lamp); });
    },
  });
  return [main, travel];
}
