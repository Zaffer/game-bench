import type { Loadout, Placed } from '../sim/ship';
import { STARTER } from '../sim/ship';
export const ID = 'tenderhook';
export interface Job { id: string; kind: 'anneal' | 'fab' | 'refit' | 'decode' | 'line' | 'meal'; what: string; lv?: number; t0: number; dur: number; done?: boolean }
export interface Save {
  v: number; created: number; scrap: number; cores: number; inv: Record<string, number>; lv: Record<string, number>; frame: number; ships: Loadout[]; /** how you left each hull */ lay?: Record<string, Loadout['mods']>; mission: number; ending: string; done: string[]; flags: Record<string, number>; seen: Record<string, number>; jobs: Job[]; recs: string[]; decoded: string[]; rel: Record<string, number>;
  fish: { best: number; line: number; hook: number; lamp: number; log: Record<string, number>; bait: number; casts: number }; deep: number; bestDeep: number; ring: number; ringWins: number; meal: string; call: string; /** pilots you talked round, ever */ told: number; /** the ones still flying with you */ crew: [string, string][]; time: number; kills: number; reels: number; petted: number; sorties: number; shift: number; forge: { lv: number; stars: Record<number, number> };
  set: { tier: number; auto: boolean; music: number; sfx: number; voice: number; shake: number; autofire: boolean; assist: number; subs: number; bright: number; name: string; couch: boolean; haptics: boolean; scale: number; speed: number; flash: boolean; cb: boolean }; agent?: boolean;
}
export const fresh = (): Save => ({ v: 1, created: Date.now(), scrap: 0, cores: 0, inv: { g_rivet: 1, r_pile: 1, d_jet: 1, c_fin: 1 }, lv: {}, frame: 0, ships: [structuredClone(STARTER), { ...structuredClone(STARTER), paint: 0 }], mission: 0, ending: '', done: [], flags: {}, seen: {}, jobs: [], recs: [], decoded: [], rel: { pym: 0, tam: 0, quill: 0, tutt: 0, hob: 0, gasket: 0 }, fish: { best: 0, line: 1, hook: 1, lamp: 1, log: {}, bait: 0, casts: 0 }, deep: 0, bestDeep: 0, ring: 0, ringWins: 0, meal: '', call: '', told: 0, crew: [], time: 0, kills: 0, reels: 0, petted: 0, sorties: 0, shift: 0, forge: { lv: 0, stars: {} },
  set: { tier: -1, auto: true, music: 0.7, sfx: 0.85, voice: 1, shake: 1, autofire: false, assist: 1, subs: 1, bright: 1, name: 'Hire', couch: false, haptics: true, scale: 1, speed: 1, flash: true, cb: false } });
export let S: Save = fresh();
export const hadSave = () => { try { return !!localStorage.getItem(ID + ':save'); } catch { return false; } };
export function load() { try { const r = localStorage.getItem(ID + ':save'); if (r) { const o = JSON.parse(r), f = fresh(); S = { ...f, ...o, set: { ...f.set, ...o.set }, fish: { ...f.fish, ...o.fish }, rel: { ...f.rel, ...o.rel } }; } } catch (e) { console.warn('save unreadable, starting fresh', e); } return S; }
let last = 0;
export function save(now = false) { if (!now && performance.now() - last < 1500) return; last = performance.now(); try { localStorage.setItem(ID + ':save', JSON.stringify(S)); } catch { /* storage full or blocked: play on */ } }
export function wipe() { const set = S.set; S = { ...fresh(), set }; save(true); }
export const jobLeft = (j: Job) => Math.max(0, (j.t0 + j.dur * 1000 - Date.now()) / 1000);
export type { Loadout, Placed };
