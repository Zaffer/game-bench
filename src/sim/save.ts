// Save / load (pure data). Storage I/O lives in main.ts. Key: "wrecklight:save".
import type { World } from './world';
import { DAY_LEN } from './world';
import { setUid, type Char } from './items';
export const SAVE_VERSION = 3;
export interface SaveData { v: number; t: number; day: number; dayT: number; flags: Record<string, any>; story: any; chars: (Char | null)[]; playtime: number }

export function serialize(w: World, chars: (Char | null)[], playtime: number): SaveData {
  const flags: Record<string, any> = {}; for (const k of Object.keys(w.flags)) if (k !== 'surge' && k !== 'god' && k !== 'duel' && k !== 'pity' && k !== 'fastTide') flags[k] = w.flags[k];
  return { v: SAVE_VERSION, t: Date.now(), day: w.day, dayT: w.dayT, flags, story: w.story.serialize(), chars, playtime };
}
export function applySave(w: World, d: SaveData) {
  w.day = d.day; w.dayT = d.dayT; Object.assign(w.flags, d.flags); w.story.load(d.story);
  let max = 1; for (const c of d.chars) if (c) for (const it of [...c.bag, c.gear.weapon, c.gear.coat, c.gear.hat, c.gear.charm1, c.gear.charm2]) if (it) max = Math.max(max, it.id + 1);
  setUid(max);
  // world state derived from flags
  const f = w.flags; const st = w.story;
  if (f.long_ebb && !f.ending) { w.tideHold = -1.7; w.timeFrozen = true; w.tide = -1.7; }
  else if (st.stage === 'wake' || st.stage === 'strand') { w.timeFrozen = true; }
  else { w.timeFrozen = false; w.tideHold = null; if (w.dayT / DAY_LEN > 0.5) { w.dayT = 0.075 * DAY_LEN; w.day++; } }
  if (f.ending === 1) { const z = w.getZone('overworld'); const nb = z.propByTag('nameboards'); if (nb) z.removeProp(nb); }
}
export function validSave(d: any): d is SaveData { return !!d && d.v === SAVE_VERSION && Array.isArray(d.chars) && typeof d.story === 'object'; }
