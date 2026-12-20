// Terse builders for writing scripts as data. No logic here.
import type { BannerKind, Cond, EmoteKind, FlagVal, Option, Step, ToastKind } from './types';

export const say = (who: string, text: string, emote?: EmoteKind): Step => emote ? { op: 'say', who, text, emote } : { op: 'say', who, text };
/** narration: no speaker */
export const nar = (text: string): Step => ({ op: 'say', who: '', text });
export const bark = (who: string, text: string): Step => ({ op: 'bark', who, text });
export const choice = (...options: Option[]): Step => ({ op: 'choice', options });
/** a choice that matters: every option must carry a `hint` naming its cost */
export const major = (...options: Option[]): Step => ({ op: 'choice', options, major: true });
/** a looping hub menu: returns to itself until an `exit` option is picked */
export const menu = (who: string, text: string, ...options: Option[]): Step => ({ op: 'choice', who, text, options, loop: true });
export const opt = (text: string, then: Step[], extra?: Partial<Omit<Option, 'text' | 'then'>>): Option => ({ text, then, ...(extra || {}) });
export const leave = (text = 'Leave.', then: Step[] = []): Option => ({ text, then, exit: true });
export const set = (flag: string, value: FlagVal): Step => ({ op: 'set', flag, value });
export const when = (cond: Cond, then: Step[], els?: Step[]): Step => els ? { op: 'if', cond, then, else: els } : { op: 'if', cond, then };
export const give = (item: string, n = 1): Step => ({ op: 'give', item, n });
export const take = (item: string, n = 1): Step => ({ op: 'take', item, n });
export const lead = (id: string, stage: string): Step => ({ op: 'lead', id, stage });
export const hook = (name: string, args?: Record<string, unknown>): Step => args ? { op: 'hook', name, args } : { op: 'hook', name };
export const wait = (s: number): Step => ({ op: 'wait', s });
export const emote = (who: string, kind: EmoteKind): Step => ({ op: 'emote', who, kind });
export const toast = (text: string, kind: ToastKind = 'lore'): Step => ({ op: 'toast', text, kind });
export const banner = (title: string, sub?: string, kind?: BannerKind): Step => ({ op: 'banner', title, sub, kind });
export const call = (script: string): Step => ({ op: 'call', script });
export const mark = (key: string): Step => ({ op: 'mark', key });
export const remind = (who: string): Step => ({ op: 'remind', who });
export const complete = (ending: string): Step => ({ op: 'complete', ending });
export const end = (): Step => ({ op: 'end' });

// ---- condition shorthands ----
export const f = (flag: string): Cond => ({ flag });
export const is = (flag: string, eq: FlagVal): Cond => ({ flag, eq });
export const gte = (flag: string, n: number): Cond => ({ flag, gte: n });
export const lt = (flag: string, n: number): Cond => ({ flag, lt: n });
export const not = (c: Cond): Cond => ({ not: c });
export const all = (...c: Cond[]): Cond => ({ all: c });
export const any = (...c: Cond[]): Cond => ({ any: c });
export const seen = (key: string): Cond => ({ seen: key });
/** a main lead is resolved */
export const done = (leadId: 'flame' | 'oil' | 'glass' | 'beacon'): Cond => ({ flag: 'lead_' + leadId, gte: 2 });
/** this lead was the Nth to be resolved (1..3) */
export const nth = (leadId: 'flame' | 'oil' | 'glass', n: number): Cond => ({ flag: 'order_' + leadId, eq: n });
