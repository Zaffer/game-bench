// SaveService: one JSON blob per slot in localStorage, composed from registered sections.
//   gloamwick:save:<slot>       { v, time, playtime, meta, sections }
//   gloamwick:save:<slot>:bak   the previous good blob (fallback when the main one is corrupt)
//   gloamwick:settings          Settings (merged over DEFAULT_SETTINGS on read)
// Only keys starting with NS ("gloamwick:") are ever read, written or removed - the origin is shared.
import { G, DEFAULT_SETTINGS } from '../core/game';
import { NS, type SaveSection, type SaveService, type Settings } from '../core/types';
import { story } from './story';

declare module '../core/types' {
  interface SaveSection {
    /** Optional: called when the blob is over budget. Drop regenerable/optional data; higher level = be more ruthless (1..3). */
    compact?(level: number): void;
  }
  interface SaveService {
    /** Calls reset() on every section that has one (fresh game). Does not touch storage. */
    resetAll(): void;
    /** Slot used by save() (set by load()/erase()/setSlot(); default 1). */
    readonly slot: number;
    setSlot(slot: number): void;
    /** Total bytes of all `gloamwick:` keys currently in localStorage. */
    usage(): number;
  }
}

const VERSION = 1;
const SOFT_LIMIT = 450_000;       // above this we ask sections to compact
const HARD_LIMIT = 500_000;       // a save larger than this is never written
const TOTAL_BUDGET = 495_000;     // everything under gloamwick: (save + backup + settings) stays below this
const THROTTLE_MS = 2000;

interface Blob {
  v: number; time: number; playtime: number;
  meta: { area: string; kindled: number; storyDone: boolean; ending?: string };
  sections: Record<string, unknown>;
}

const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
function byteLen(s: string): number {
  if (s.length * 3 < 100_000 || !encoder) return s.length;   // small: the estimate cannot matter
  return encoder.encode(s).length;
}

function storage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}
function readKey(key: string): string | null {
  if (!key.startsWith(NS)) return null;
  try { return storage()?.getItem(key) ?? null; } catch { return null; }
}
function writeKey(key: string, value: string): boolean {
  if (!key.startsWith(NS)) return false;
  try { const s = storage(); if (!s) return false; s.setItem(key, value); return true; }
  catch (e) { console.warn('[gloamwick] could not write ' + key, e); return false; }
}
function removeKey(key: string): void {
  if (!key.startsWith(NS)) return;
  try { storage()?.removeItem(key); } catch { /* ignore */ }
}

function parseBlob(raw: string | null): Blob | null {
  if (!raw) return null;
  try {
    const b = JSON.parse(raw) as Partial<Blob> | null;
    if (!b || typeof b !== 'object' || typeof b.v !== 'number' || !b.sections || typeof b.sections !== 'object') return null;
    if (b.v > VERSION) return null;                           // written by a newer build: do not guess
    const m = (b.meta && typeof b.meta === 'object' ? b.meta : {}) as Partial<Blob['meta']>;
    return {
      v: b.v,
      time: typeof b.time === 'number' ? b.time : 0,
      playtime: typeof b.playtime === 'number' ? b.playtime : 0,
      meta: {
        area: typeof m.area === 'string' ? m.area : '',
        kindled: typeof m.kindled === 'number' ? m.kindled : 0,
        storyDone: m.storyDone === true,
        ending: typeof m.ending === 'string' ? m.ending : undefined,
      },
      sections: b.sections as Record<string, unknown>,
    };
  } catch { return null; }
}

function loadSettings(): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  const raw = readKey(NS + 'settings');
  if (!raw) return out;
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    if (data && typeof data === 'object') {
      const o = out as unknown as Record<string, unknown>, def = DEFAULT_SETTINGS as unknown as Record<string, unknown>;
      for (const k of Object.keys(def)) {
        const v = data[k];
        if (typeof v !== typeof def[k]) continue;             // unknown or mistyped: keep the default
        if (typeof v === 'number' && !Number.isFinite(v)) continue;
        o[k] = v;
      }
      if (out.difficulty !== 'gentle' && out.difficulty !== 'steady' && out.difficulty !== 'grim') out.difficulty = DEFAULT_SETTINGS.difficulty;
    }
  } catch { /* corrupt settings: defaults */ }
  return out;
}

export function createSave(): SaveService {
  const sections = new Map<string, SaveSection>();
  const settings = loadSettings();
  let slot = 1;
  /** section data from the loaded blob that no registered section has claimed yet (late registration / forward compat) */
  let unclaimed: Record<string, unknown> = {};
  let playBase = 0, playMark = 0;
  let lastWrite = -Infinity, timer: ReturnType<typeof setTimeout> | null = null;
  let warnedFull = false;

  const key = (s?: number) => NS + 'save:' + (s ?? slot);
  const simNow = () => (G.time ? G.time.now : 0);
  function playtime(): number {
    const now = simNow();
    if (now < playMark) playMark = now;                       // sim clock was reset (new game)
    return playBase + (now - playMark);
  }
  /** main blob, else the backup */
  function readBlob(s?: number): Blob | null {
    return parseBlob(readKey(key(s))) ?? parseBlob(readKey(key(s) + ':bak'));
  }

  function compose(): string {
    const out: Record<string, unknown> = {};
    for (const k in unclaimed) out[k] = unclaimed[k];
    for (const [name, sec] of sections) {
      try { out[name] = sec.serialize(); }
      catch (e) { console.error('[gloamwick] save section "' + name + '" failed to serialize', e); if (name in unclaimed) out[name] = unclaimed[name]; }
    }
    const lead = G.players && G.players[0];
    const blob: Blob = {
      v: VERSION, time: Date.now(), playtime: Math.round(playtime()),
      meta: {
        area: (G.area && G.area.name) || '',
        kindled: (lead && lead.player && lead.player.kindled) || 0,
        storyDone: story.completed,
        ending: story.completed ? story.ending : undefined,
      },
      sections: out,
    };
    return JSON.stringify(blob);
  }

  function usage(): number {
    let total = 0;
    try {
      const s = storage(); if (!s) return 0;
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (!k || !k.startsWith(NS)) continue;
        total += k.length + byteLen(s.getItem(k) ?? '');
      }
    } catch { /* ignore */ }
    return total;
  }

  function writeNow(): void {
    if (timer) { clearTimeout(timer); timer = null; }
    lastWrite = Date.now();
    let json: string;
    try { json = compose(); } catch (e) { console.error('[gloamwick] save failed', e); return; }
    let size = byteLen(json);
    for (let level = 1; level <= 3 && size > SOFT_LIMIT; level++) {
      for (const [name, sec] of sections) {
        if (!sec.compact) continue;
        try { sec.compact(level); } catch (e) { console.error('[gloamwick] save section "' + name + '" failed to compact', e); }
      }
      if (level === 1) unclaimed = {};                        // orphaned data is the first thing to go
      try { json = compose(); } catch (e) { console.error('[gloamwick] save failed', e); return; }
      size = byteLen(json);
    }
    const k = key(), bak = k + ':bak';
    if (size > HARD_LIMIT) {
      if (!warnedFull) { warnedFull = true; console.warn('[gloamwick] save is ' + size + ' bytes (> ' + HARD_LIMIT + '): not written, the previous save is kept'); }
      return;
    }
    // Rotate: the current main blob becomes the backup - but only if it is intact and everything still fits the budget.
    const prev = readKey(k), oldBak = readKey(bak);
    const prevSize = prev ? k.length + byteLen(prev) : 0, bakSize = oldBak ? bak.length + byteLen(oldBak) : 0;
    const fixed = usage() - prevSize - bakSize;               // settings and any other gloamwick: keys
    if (prev && parseBlob(prev) && fixed + k.length + size + bak.length + byteLen(prev) <= TOTAL_BUDGET) writeKey(bak, prev);
    else if (oldBak && fixed + k.length + size + bakSize > TOTAL_BUDGET) removeKey(bak);
    if (!writeKey(k, json)) {
      // quota hit: give the space of the backup back and try once more
      removeKey(bak);
      writeKey(k, json);
    }
  }

  const service: SaveService = {
    settings,
    get slot() { return slot; },
    setSlot(s: number) { slot = Math.max(1, Math.floor(s) || 1); },

    register(name, s) {
      sections.set(name, s);
      if (name in unclaimed) {
        const data = unclaimed[name]; delete unclaimed[name];
        try { s.deserialize(data); } catch (e) { console.error('[gloamwick] save section "' + name + '" failed to load', e); try { s.reset?.(); } catch { /* ignore */ } }
      }
    },

    hasSave(s) { return readBlob(s) !== null; },

    load(s) {
      const want = s ?? slot;
      let blob = parseBlob(readKey(key(want)));
      if (!blob) {
        blob = parseBlob(readKey(key(want) + ':bak'));
        if (blob) console.warn('[gloamwick] save slot ' + want + ' was unreadable: restored the previous copy');
      }
      if (!blob) return false;
      slot = want;
      unclaimed = {};
      for (const name in blob.sections) if (!sections.has(name)) unclaimed[name] = blob.sections[name];
      for (const [name, sec] of sections) {
        try {
          if (name in blob.sections) sec.deserialize(blob.sections[name]);
          else sec.reset?.();                                  // section added since this save was written
        } catch (e) {
          console.error('[gloamwick] save section "' + name + '" failed to load', e);
          try { sec.reset?.(); } catch { /* ignore */ }
        }
      }
      playBase = blob.playtime; playMark = simNow();          // after deserialize: the sim may have restored its clock
      return true;
    },

    save(force) {
      // Never overwrite a real save with the blank state behind the title screen.
      if (G.sim && !G.sim.started) return;
      if (force) { writeNow(); return; }
      const wait = THROTTLE_MS - (Date.now() - lastWrite);
      if (wait <= 0) { writeNow(); return; }
      if (!timer) timer = setTimeout(() => { timer = null; if (!G.sim || G.sim.started) writeNow(); }, wait);
    },

    erase(s) {
      const k = key(s);
      removeKey(k); removeKey(k + ':bak');
      if ((s ?? slot) === slot) {
        if (timer) { clearTimeout(timer); timer = null; }
        unclaimed = {}; playBase = 0; playMark = simNow();
      }
    },

    resetAll() {
      if (timer) { clearTimeout(timer); timer = null; }
      unclaimed = {}; playBase = 0; playMark = simNow(); warnedFull = false;
      for (const [name, sec] of sections) {
        try { sec.reset?.(); } catch (e) { console.error('[gloamwick] save section "' + name + '" failed to reset', e); }
      }
    },

    meta(s) {
      const b = readBlob(s);
      if (!b) return null;
      return { time: b.time, playtime: b.playtime, area: b.meta.area, kindled: b.meta.kindled, storyDone: b.meta.storyDone };
    },

    saveSettings() {
      try { writeKey(NS + 'settings', JSON.stringify(settings)); } catch (e) { console.warn('[gloamwick] could not save settings', e); }
    },

    usage() { return usage(); },
  };
  return service;
}

/** Ending recorded in a slot's metadata ('' if the story is not finished there). Used by the agent API on the title screen. */
export function savedEnding(slot = 1): { done: boolean; ending: string } {
  const b = parseBlob(readKey(NS + 'save:' + slot)) ?? parseBlob(readKey(NS + 'save:' + slot + ':bak'));
  return { done: !!b && b.meta.storyDone, ending: (b && b.meta.ending) || '' };
}
