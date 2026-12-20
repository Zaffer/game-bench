// GLOAMWICK story — the script DSL. Pure data: every script is a Step[] that the runner interprets.
// Depends on nothing but the core contract.
import type { Entity } from '../core/types';

export type FlagVal = number | string | boolean;

/** Tiny condition language over G.flags (plus three story-side probes: wax, seen, lead). */
export type Cond =
  | boolean
  /** no operator = truthy test */
  | { flag: string; eq?: FlagVal; ne?: FlagVal; gte?: number; gt?: number; lte?: number; lt?: number; in?: FlagVal[] }
  | { all: Cond[] }
  | { any: Cond[] }
  | { not: Cond }
  /** the party carries at least this much gloamwax */
  | { wax: number }
  /** a once-key (see Option.once / Step 'mark') has been seen */
  | { seen: string }
  /** a journal lead has visited this stage id (or is done) */
  | { lead: string; at?: string; done?: boolean };

export type EmoteKind = 'heart' | 'alert' | 'question' | 'note' | 'sad' | 'sleep' | 'angry' | 'dots' | 'spark';
export type ToastKind = 'info' | 'good' | 'bad' | 'lore';
export type BannerKind = 'area' | 'boss' | 'kindle' | 'death' | 'victory';

export interface Option {
  text: string;
  /** when false: hidden, unless `req` is given — then it is shown disabled with `req` as its hint */
  if?: Cond;
  /** one-line stake shown under the option. Every major choice names its cost here. */
  hint?: string;
  /** requirement text shown when `if` fails */
  req?: string;
  /** once-key: the option disappears after it has been picked (saved) */
  once?: string;
  /** in a looping menu: picking this leaves the menu */
  exit?: boolean;
  then: Step[];
}

export type Step =
  /** who = npc/speaker id; '' = narration (no speaker) */
  | { op: 'say'; who: string; text: string; emote?: EmoteKind }
  /** a non-blocking line for the middle of a fight (falls back to a toast) */
  | { op: 'bark'; who: string; text: string }
  /** if who/text are omitted the preceding `say` line is shown with the options attached */
  | { op: 'choice'; who?: string; text?: string; options: Option[]; loop?: boolean; major?: boolean }
  | { op: 'set'; flag: string; value: FlagVal }
  | { op: 'if'; cond: Cond; then: Step[]; else?: Step[] }
  | { op: 'give'; item: string; n: number }
  | { op: 'take'; item: string; n: number }
  /** advance a journal lead to a stage (appends that stage's journal entry) */
  | { op: 'lead'; id: string; stage: string }
  /** engine-side effect implemented by the integrator via registerHook(name, fn) */
  | { op: 'hook'; name: string; args?: Record<string, unknown> }
  | { op: 'wait'; s: number }
  | { op: 'emote'; who: string; kind: EmoteKind }
  | { op: 'toast'; text: string; kind?: ToastKind }
  | { op: 'banner'; title: string; sub?: string; kind?: BannerKind }
  /** run another script inline */
  | { op: 'call'; script: string }
  /** mark a once-key as seen */
  | { op: 'mark'; key: string }
  /** `who` repeats, verbatim, the directions of the pinned lead ("ask any villager again") */
  | { op: 'remind'; who: string }
  /** sets flag `ending` and emits the contract's `storyComplete` event */
  | { op: 'complete'; ending: string }
  | { op: 'end' };

export type Script = Step[];
export type ScriptTable = Record<string, Script>;

/** Passed through to hooks. */
export interface StoryCtx {
  npc?: string;
  entity?: Entity | null;
  player?: Entity | null;
  args?: Record<string, unknown>;
  /** set by the runner */
  script?: string;
}
export type HookFn = (args: Record<string, unknown>, ctx: StoryCtx) => void | Promise<void>;

// ---------- leads ----------
export interface LeadHint { poi?: string }
export interface LeadQuote { who: string; lines: string[] }
export interface LeadStage {
  id: string;
  /** one short line for the objective tracker */
  objective: string;
  /** journal entry in the Wick's first person */
  entry: string;
  /** the NPC's directions, verbatim from the dialogue */
  quote?: LeadQuote;
  hint: LeadHint;
  done?: boolean;
}
export interface LeadDef {
  id: string;
  title: string;
  /** every lead opens with a question */
  question: string;
  main: boolean;
  stages: LeadStage[];
}
export interface LeadView {
  id: string; title: string; question: string; main: boolean;
  /** index of the furthest stage visited, -1 = not yet in the journal */
  stage: number;
  stageId: string;
  active: boolean; done: boolean; pinned: boolean;
  objective: string;
  hint: LeadHint;
}
export interface JournalPage { leadId: string; title: string; question: string; entries: string[]; done: boolean; hint: string }

// ---------- npcs ----------
export interface Spot { poi: string; area: string; x: number; y: number }
export interface NpcDef {
  id: string;
  name: string;
  /** short name shown as the dialogue speaker */
  short: string;
  /** atlas anim set */
  sprite: string;
  role: string;
  home: Spot;
  day: Spot;
  night: Spot;
  shop?: string;
  /** default talk script */
  talk: string;
  /** first matching rule wins over `talk` */
  talkRules?: { if: Cond; script: string }[];
  portrait: string;
  /** sfx id for speech blips */
  voice: 'talk_low' | 'talk_mid' | 'talk_high' | 'chirp';
  /** false = never has a spoken line (Pip) */
  speaks: boolean;
}

// ---------- lore ----------
export interface LoreEntry { id: string; title: string; text: string; truth: string }
export interface BestiaryEntry { id: string; name: string; question: string; lines: [string, string]; weakness: string }
export type BarkLine = string | { text: string; if: Cond };

// ---------- endings ----------
export interface NpcLine { who: string; text: string; if?: Cond }
export interface EndingDef {
  id: string;
  title: string;
  sub: string;
  /** label of the option at the Beacon hearth */
  choice: string;
  /** requirement, as a condition and as words */
  requires: Cond;
  req?: string;
  /** one-line stake shown with the option */
  stake: string;
  /** engine hooks fired (as `world_change` with {id}) so the world visibly changes */
  worldHooks: string[];
  /** one closing line per affected NPC; the first matching line per speaker is used */
  npcLines: NpcLine[];
  /** epilogue card: 4-6 short lines; conditional lines are skipped when their cond fails */
  epilogue: (string | { text: string; if: Cond })[];
  closing: string;
  /** hub greeting per NPC once this ending has happened */
  post: Record<string, string>;
}

// ---------- api ----------
export interface StoryApi {
  run(id: string, ctx?: StoryCtx): Promise<void>;
  registerHook(name: string, fn: HookFn): void;
  leads(): LeadView[];
  pinned: string | null;
  pin(leadId: string | null): void;
  journal(): JournalPage[];
  npcScriptFor(npcId: string): string;
  bark(npcId: string, event: string): string | null;
  canFinale(): boolean;
  lore(id: string): { title: string; text: string };
  /** true while a script is running */
  readonly busy: boolean;
  has(scriptId: string): boolean;
  /** evaluate a condition against the live game */
  test(c: Cond): boolean;
}
