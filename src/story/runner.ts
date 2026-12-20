// The story interpreter. Depends only on the core contract. `initStory()` attaches G.story and registers
// the 'story' save section; the runtime (src/story/runtime) registers hooks and maps world events to scripts.
import { G } from '../core/game';
import type { DialogLine } from '../core/types';
import type { Cond, FlagVal, HookFn, JournalPage, LeadView, Option, Step, StoryApi, StoryCtx } from './types';
import { LEADS, LEAD_BY_ID, MAIN_LEADS } from './leads';
import { NPC_BY_ID, SPEAKERS } from './npcs';
import { LORE_BY_ID, BARKS } from './lore';
import { SCRIPTS } from './scripts';

interface State { stages: Record<string, string[]>; seen: Record<string, 1>; pinned: string | null }
const st: State = { stages: {}, seen: {}, pinned: null };
const hooks: Record<string, HookFn> = {};
const warned: Record<string, 1> = {};
const bags: Record<string, string[]> = {};
let depth = 0;
class EndScript extends Error {}

const flag = (k: string): FlagVal | undefined => G.flags[k];
const partyWax = (): number => (G.players || []).reduce((n, p) => n + (p.player?.wax || 0), 0);

export function test(c: Cond): boolean {
  if (typeof c === 'boolean') return c;
  if ('all' in c) return c.all.every(test);
  if ('any' in c) return c.any.some(test);
  if ('not' in c) return !test(c.not);
  if ('wax' in c) return partyWax() >= c.wax;
  if ('seen' in c) return !!st.seen[c.seen];
  if ('lead' in c) {
    const v = st.stages[c.lead] || [];
    if (c.done) return (flag('lead_' + c.lead) as number) >= 2;
    return c.at ? v.includes(c.at) : v.length > 0;
  }
  const v = flag(c.flag);
  if (c.eq !== undefined) return v === c.eq;
  if (c.ne !== undefined) return v !== c.ne;
  if (c.in) return v !== undefined && c.in.includes(v);
  const n = typeof v === 'number' ? v : v ? 1 : 0;
  if (c.gte !== undefined) return n >= c.gte;
  if (c.gt !== undefined) return n > c.gt;
  if (c.lte !== undefined) return n <= c.lte;
  if (c.lt !== undefined) return n < c.lt;
  return !!v;
}

export function registerHook(name: string, fn: HookFn): void { hooks[name] = fn; }

async function fire(name: string, args: Record<string, unknown>, ctx: StoryCtx): Promise<void> {
  const fn = hooks[name];
  if (!fn) {
    if (G.dev && !warned[name]) { warned[name] = 1; console.warn('[story] no hook registered: ' + name); }
    return;
  }
  try { await fn(args, ctx); } catch (e) { console.warn('[story] hook failed: ' + name, e); }
}

function speaker(who: string): Pick<DialogLine, 'speaker' | 'portrait'> {
  const n = NPC_BY_ID[who];
  if (n) return { speaker: n.short, portrait: n.portrait };
  const s = SPEAKERS[who];
  return s ? { speaker: s.name, portrait: s.portrait } : {};
}

/** Replace {Interact}-style tokens with the device's glyphs when the input module offers them. */
function glyphs(text: string): string {
  return text.replace(/\{(\w+)\}/g, (_, a: string) => {
    try {
      const inp = G.input as unknown as { glyph?: (slot: number, btn: string) => string } | undefined;
      const slot = G.players?.[0]?.player?.inputSlot ?? 0;
      const name = a.charAt(0).toUpperCase() + a.slice(1);
      return (inp?.glyph ? inp.glyph(slot, name) : '') || a;
    } catch { return a; }
  });
}

function giveItem(item: string, n: number, ctx: StoryCtx): void {
  const p = ctx.player || G.players?.[0];
  if (item === 'wax') {
    if (n >= 0) { if (p?.player) p.player.wax += n; return; }
    let owe = -n;
    for (const q of G.players || []) { const w = q.player; if (!w) continue; const t = Math.min(w.wax, owe); w.wax -= t; owe -= t; }
    return;
  }
  const inv = (G as unknown as { inv?: { give?: (e: unknown, id: string, n: number) => void; take?: (e: unknown, id: string, n: number) => void } }).inv;
  if (n >= 0) { if (inv?.give) inv.give(p, item, n); else void fire('give_item', { item, n }, ctx); }
  else if (inv?.take) inv.take(p, item, -n); else void fire('take_item', { item, n: -n }, ctx);
}

/** Advance a lead. Sets lead_<id> (1 active, 2 resolved), order_<id>, leads_done; unlocks the finale at two. */
export function advanceLead(id: string, stage: string): void {
  const def = LEAD_BY_ID[id];
  const s = def?.stages.find(x => x.id === stage);
  if (!def || !s) { console.warn(`[story] unknown lead stage ${id}:${stage}`); return; }
  const v = (st.stages[id] = st.stages[id] || []);
  if (v.includes(stage)) return;
  v.push(stage);
  const first = v.length === 1;
  if (first && !st.pinned && def.main) st.pinned = id;
  // the finale takes the tracker when it opens, unless the Wick is already partway into the third lead
  if (first && id === 'beacon') { const pv = st.pinned ? st.stages[st.pinned] || [] : []; if (pv.length <= 1) st.pinned = 'beacon'; }
  if (s.done) {
    G.setFlag('lead_' + id, 2);
    if ((MAIN_LEADS as readonly string[]).includes(id)) {
      const n = ((flag('leads_done') as number) || 0) + 1;
      G.setFlag('leads_done', n);
      G.setFlag('order_' + id, n);
    }
    if (st.pinned === id) st.pinned = LEADS.find(l => l.main && l.id !== id && (st.stages[l.id] || []).length && !test({ lead: l.id, done: true }))?.id || null;
  } else if (!flag('lead_' + id)) G.setFlag('lead_' + id, 1);
  G.ui?.toast?.(first ? `New lead: ${def.title}` : s.done ? `Lead resolved: ${def.title}` : `Journal: ${def.title}`, { kind: s.done ? 'good' : 'info' });
  (G.events as unknown as { emit: (n: string, p: unknown) => void }).emit('leadAdvanced', { id, stage, done: !!s.done });
  refreshObjective();
}

let objectiveFn: (() => void) | null = null;
/** The runtime owns the tracker text (siege, finale, endgame rules); the runner only asks it to refresh. */
export function setObjectiveRefresher(fn: () => void): void { objectiveFn = fn; }
function refreshObjective(): void {
  if (objectiveFn) { objectiveFn(); return; }
  const l = st.pinned ? leads().find(x => x.id === st.pinned && x.active) : null;
  G.ui?.objective?.(l ? l.objective : '');
}

async function choose(step: Extract<Step, { op: 'choice' }>, prev: DialogLine | null, ctx: StoryCtx): Promise<void> {
  for (;;) {
    const shown: { o: Option; ok: boolean }[] = [];
    for (const o of step.options) {
      if (o.once && st.seen[o.once]) continue;
      const ok = o.if === undefined || test(o.if);
      if (ok || o.req) shown.push({ o, ok });
    }
    if (!shown.some(x => x.ok)) return;
    const base: DialogLine = step.text !== undefined ? { ...speaker(step.who || ''), text: glyphs(step.text) } : prev || { text: '' };
    const i = await G.ui.dialog({ ...base, choices: shown.map(x => ({ text: x.o.text, disabled: !x.ok, hint: x.ok ? x.o.hint : x.o.req })) });
    const pick = shown[i] && shown[i].ok ? shown[i] : shown.find(x => x.ok)!;
    if (pick.o.once) st.seen[pick.o.once] = 1;
    await exec(pick.o.then, ctx);
    if (!step.loop || pick.o.exit) return;
  }
}

async function exec(steps: Step[], ctx: StoryCtx): Promise<void> {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    switch (s.op) {
      case 'say': {
        const line: DialogLine = { ...speaker(s.who), text: glyphs(s.text) };
        if (s.emote) void fire('emote', { who: s.who, kind: s.emote }, ctx);
        const next = steps[i + 1];
        if (next && next.op === 'choice' && next.text === undefined) { await choose(next, line, ctx); i++; } else await G.ui.dialog(line);
        break;
      }
      case 'bark':
        if (hooks.bark) await fire('bark', { who: s.who, text: s.text }, ctx);
        else G.ui.toast((speaker(s.who).speaker ? speaker(s.who).speaker + ': ' : '') + s.text, { kind: 'lore' });
        break;
      case 'choice': await choose(s, null, ctx); break;
      case 'set': G.setFlag(s.flag, s.value); break;
      case 'if': await exec(test(s.cond) ? s.then : s.else || [], ctx); break;
      case 'give': giveItem(s.item, s.n, ctx); break;
      case 'take': giveItem(s.item, -s.n, ctx); break;
      case 'lead': {
        const before = (flag('leads_done') as number) || 0;
        advanceLead(s.id, s.stage);
        if (before < 2 && ((flag('leads_done') as number) || 0) >= 2 && !st.stages.beacon) await exec(SCRIPTS.beacon_unlock || [], ctx);
        break;
      }
      case 'hook': await fire(s.name, s.args || {}, ctx); break;
      case 'wait': if (hooks.wait) await fire('wait', { s: s.s }, ctx); else await new Promise(r => setTimeout(r, s.s * 1000)); break;
      case 'emote': await fire('emote', { who: s.who, kind: s.kind }, ctx); break;
      case 'toast': G.ui.toast(glyphs(s.text), { kind: s.kind || 'lore' }); break;
      case 'banner': G.ui.banner(s.title, s.sub, { kind: s.kind }); break;
      case 'call': {
        const sub = SCRIPTS[s.script];
        if (sub) await exec(sub, ctx); else console.warn('[story] missing script: ' + s.script);
        break;
      }
      case 'mark': st.seen[s.key] = 1; break;
      case 'remind': {
        const l = st.pinned ? LEAD_BY_ID[st.pinned] : null;
        const v = l ? st.stages[l.id] || [] : [];
        const quote = l ? [...l.stages].reverse().find(x => v.includes(x.id) && x.quote)?.quote : null;
        if (!quote) await G.ui.dialog({ ...speaker(s.who), text: 'Nothing pinned in that journal of yours. Pin a lead, then ask.' });
        else {
          const own = quote.who === s.who;
          const from = NPC_BY_ID[quote.who]?.short || 'They';
          if (!own) await G.ui.dialog({ ...speaker(s.who), text: `${from} told you, and I was listening:` });
          for (const t of quote.lines) await G.ui.dialog({ ...speaker(s.who), text: own ? t : `"${t}"` });
        }
        break;
      }
      case 'complete':
        G.setFlag('ending', s.ending);
        (G.events as unknown as { emit: (n: string, p: unknown) => void }).emit('storyComplete', { ending: s.ending });
        break;
      case 'end': throw new EndScript();
    }
  }
}

export async function runScript(id: string, ctx: StoryCtx = {}): Promise<void> {
  const script = SCRIPTS[id];
  if (!script) { console.warn('[story] missing script: ' + id); return; }
  depth++;
  try { await exec(script, { ...ctx, script: id }); } catch (e) { if (!(e instanceof EndScript)) throw e; } finally { depth--; refreshObjective(); }
}

export function leads(): LeadView[] {
  return LEADS.map(l => {
    const v = st.stages[l.id] || [];
    const idx = v.length ? Math.max(...v.map(id => l.stages.findIndex(s => s.id === id))) : -1;
    const cur = idx >= 0 ? l.stages[idx] : null;
    const isDone = !!cur?.done;
    return {
      id: l.id, title: l.title, question: l.question, main: l.main, stage: idx, stageId: cur?.id || '',
      active: idx >= 0 && !isDone, done: isDone, pinned: st.pinned === l.id, objective: cur?.objective || '', hint: cur?.hint || {},
    };
  });
}

export function journal(): JournalPage[] {
  return LEADS.filter(l => (st.stages[l.id] || []).length).map(l => {
    const v = st.stages[l.id];
    const visited = v.map(id => l.stages.find(s => s.id === id)!).filter(Boolean);
    const last = visited[visited.length - 1];
    return {
      leadId: l.id, title: l.title, question: l.question, done: !!last.done, hint: last.objective,
      entries: visited.map(s => s.quote
        ? `${s.entry}\n${NPC_BY_ID[s.quote.who]?.short || s.quote.who}: ${s.quote.lines.map(t => `"${t}"`).join(' ')}` : s.entry),
    };
  });
}

function bark(npcId: string, event: string): string | null {
  const set = BARKS[npcId];
  if (!set) return null;
  const pool = (event === 'idle' ? set.idle : event === 'night' ? set.night : set.events[event]) || [];
  const ok = pool.filter(b => typeof b === 'string' || test(b.if)).map(b => (typeof b === 'string' ? b : b.text));
  if (!ok.length) return null;
  const key = npcId + '|' + event;
  let bag = (bags[key] || []).filter(t => ok.includes(t));
  if (!bag.length) bag = ok.slice().sort(() => Math.random() - 0.5);
  const line = bag.pop()!;
  bags[key] = bag;
  return line;
}

export const storyApi: StoryApi = {
  run: runScript,
  registerHook,
  leads,
  get pinned() { return st.pinned; },
  set pinned(v: string | null) { st.pinned = v; },
  pin(id) { st.pinned = id && LEAD_BY_ID[id] ? id : null; refreshObjective(); },
  journal,
  npcScriptFor(npcId) {
    const n = NPC_BY_ID[npcId];
    if (!n) return '';
    return n.talkRules?.find(r => test(r.if) && SCRIPTS[r.script])?.script || n.talk;
  },
  bark,
  canFinale: () => ((flag('leads_done') as number) || 0) >= 2,
  lore(id) { const l = LORE_BY_ID[id]; return l ? { title: l.title, text: l.text } : { title: '', text: '' }; },
  get busy() { return depth > 0; },
  has: id => !!SCRIPTS[id],
  test,
};

/** For tests and New Game. */
export function resetStory(): void { st.stages = {}; st.seen = {}; st.pinned = null; for (const k in bags) delete bags[k]; }

declare module '../core/types' { interface Game { story: StoryApi } }

/** Attach G.story and register the save section. Safe to call twice. */
export function initStory(): StoryApi {
  G.story = storyApi;
  G.save?.register?.('story', {
    serialize: () => ({ stages: st.stages, seen: Object.keys(st.seen), pinned: st.pinned }),
    deserialize: (d: unknown) => {
      const o = (d || {}) as { stages?: Record<string, string[]>; seen?: string[]; pinned?: string | null };
      st.stages = o.stages || {}; st.seen = {}; for (const k of o.seen || []) st.seen[k] = 1; st.pinned = o.pinned ?? null;
    },
    reset: resetStory,
  });
  return storyApi;
}
