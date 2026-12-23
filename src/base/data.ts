// Economy, timed work, meals. Everything here is plain functions over the save.
import { S, save, Job, jobLeft } from '../core/save';
import { boon } from '../sim/odd';
import { MODS, FRAMES, ModDef } from '../sim/defs';
import type { Stats } from '../sim/ship';
import { Rng } from '../core/math';
import { snd } from '../core/audio';
import { ui } from '../ui/ui';
import { RECORDERS } from '../story/script';
export const MAXLV = 6;
export const lvOf = (id: string) => S.lv[id] ?? 1;
export const tierOpen = () => (S.mission >= 5 ? 3 : S.mission >= 3 ? 2 : S.mission >= 1 ? 1 : 0);
/** which job each drawing turns up after. A handful at a time, so each one gets looked at */
export const UNLOCK: Record<string, number> = {}; ([['g_auto g_scatter r_twin c_wing h_belt t_drum k_burn a_bollard', 1], ['c_sink d_gyro t_winch k_pierce k_frost a_flare a_cryo', 2], ['t_spike t_bellows k_hot k_cold k_bounce a_polar a_mines g_arc d_torch', 3], ['g_flak g_cutter c_cryo h_mender h_second t_fly t_live k_split', 4], ['g_rail r_star t_shroud t_siphon k_tap k_mag a_over', 5], ['g_seeker a_sink a_echo', 6]] as [string, number][]).forEach(([s, n]) => s.split(' ').forEach(k => { UNLOCK[k] = n; }));
export const unlockOf = (id: string) => UNLOCK[id] ?? (MODS[id]?.tier === 9 ? 99 : 0);
export const modsKnown = () => Object.values(MODS).filter(m => unlockOf(m.id) <= S.mission).sort((a, b) => +(isNew(b)) - +(isNew(a)));
export const isNew = (m: ModDef) => S.mission > 0 && unlockOf(m.id) === S.mission && !(S.inv[m.id]! > 0);
export const fabCost = (m: ModDef) => ({ scrap: Math.round(m.cost * 0.7 / 5) * 5, cores: m.cores ?? 0, time: Math.round(12 + m.cost * 0.32) });
export const annealCost = (m: ModDef, lv: number) => ({ scrap: Math.round((22 + m.cost * 0.34) * Math.pow(lv, 1.35) / 5) * 5, cores: lv >= 3 ? lv - 2 : 0, time: Math.round(25 * Math.pow(lv, 1.75) + m.cost * 0.08) });
export const can = (c: { scrap: number; cores?: number }) => S.scrap >= c.scrap && S.cores >= (c.cores ?? 0);
export const pay = (c: { scrap: number; cores?: number }) => { if (!can(c)) { snd.ui('ui_error'); return false; } S.scrap -= c.scrap; S.cores -= c.cores ?? 0; return true; };
export const jobOf = (k: Job['kind']) => S.jobs.filter(j => j.kind === k);
export const jobFor = (k: Job['kind'], what: string) => S.jobs.find(j => j.kind === k && j.what === what);
export const SLOTS: Record<string, number> = { anneal: 1, fab: 2, refit: 1, decode: 2, line: 3 };
export function startJob(kind: Job['kind'], what: string, dur: number, lv = 0) { S.jobs.push({ id: kind + what + Date.now(), kind, what, lv, t0: Date.now(), dur }); save(true); }
export const jobName = (j: Job) => j.kind === 'anneal' ? `${MODS[j.what]?.name} to level ${j.lv}` : j.kind === 'fab' ? MODS[j.what]?.name ?? '' : j.kind === 'refit' ? `${FRAMES[+j.what]?.name} hull` : j.kind === 'decode' ? RECORDERS[+j.what]?.n ?? '' : 'Set line';
/** finish due work; returns names completed */
export function tickJobs(): Job[] { const out: Job[] = []; for (const j of S.jobs) if (!j.done && jobLeft(j) <= 0) { j.done = true; out.push(j); if (j.kind === 'anneal') { S.lv[j.what] = j.lv ?? 2; syncLv(); } if (j.kind === 'fab') S.inv[j.what] = (S.inv[j.what] ?? 0) + 1; if (j.kind === 'refit') { S.frame = Math.max(S.frame, +j.what); } if (j.kind === 'decode' && !S.decoded.includes(j.what)) S.decoded.push(j.what); } if (out.length) { S.jobs = S.jobs.filter(j => !j.done || j.kind === 'line'); save(true); } return out; }
export function syncLv() { for (const l of S.ships) for (const p of l.mods) p.lv = lvOf(p.m); }
export const jobMsg = (j: Job): [string, string] => j.kind === 'anneal' ? ['Out of the furnace', jobName(j)] : j.kind === 'fab' ? ['Fresh off the bench', jobName(j)] : j.kind === 'refit' ? ['New hull on the slip', FRAMES[+j.what]!.name] : j.kind === 'decode' ? ['Quill has opened a letter', jobName(j)] : ['Something is on the line', 'Check the stern hatch'];
/** scrap buys overtime: about half a scrap a second */
export const rushCost = (j: Job) => Math.max(10, Math.ceil(jobLeft(j) / 10) * 5);
export const rush = (j: Job) => { if (jobLeft(j) <= 0 || !pay({ scrap: rushCost(j) })) return false; j.t0 = Date.now() - j.dur * 1000 - 10; save(true); return true; };
export const speedUp = (kind: Job['kind'], secs: number) => { for (const j of jobOf(kind)) j.t0 -= secs * 1000; };
// ─── Tutt's market: stock changes with each sortie and every ten minutes
export function stock() { const seed = (S.sorties * 977 + Math.floor(Date.now() / 600000)) | 0; const r = new Rng(seed); const pool = r.shuffle(Object.values(MODS).filter(m => m.tier > 0 && unlockOf(m.id) <= S.mission + 1)); return pool.slice(0, 5).map((m, i) => ({ m, cost: Math.round(m.cost * (i === 0 ? 0.75 : unlockOf(m.id) > S.mission ? 1.7 : 1.15) * (boon('odd_parcels') ? 0.85 : 1) / 5) * 5, cores: m.cores ?? 0, deal: i === 0, early: unlockOf(m.id) > S.mission, key: `t${seed}_${i}` })); }
// ─── Hob
export interface Meal { id: string; name: string; desc: string; scrap: number; fish?: string; need?: number; stage: number; f: (s: Stats) => void }
export const MEALS: Meal[] = [
  { id: 'soup', name: 'Soup', desc: '+15% hull. It is soup.', scrap: 15, stage: 1, f: s => { s.hp *= 1.15; } },
  { id: 'dumpling', name: 'Dumplings, folded in anger', desc: '+12% weapon damage.', scrap: 40, stage: 2, f: s => s.guns.forEach(g => { g.dmg *= 1.12; }) },
  { id: 'eel', name: 'Lantern eel, blackened', desc: '+22% cooling. Your sweat glows.', scrap: 0, fish: 'eel', need: 2, stage: 1, f: s => { s.cool *= 1.22; } },
  { id: 'crab', name: 'Bolt crab in its own bolts', desc: '+30% hull, one extra reel.', scrap: 0, fish: 'crab', need: 2, stage: 1, f: s => { s.hp *= 1.3; s.lives += 1; } },
  { id: 'squid', name: 'Ink squid, unwisely raw', desc: '+16% speed. Kick recharges faster.', scrap: 0, fish: 'squid', need: 2, stage: 1, f: s => { s.speed *= 1.16; s.kickcd *= 0.8; } },
  { id: 'angler', name: 'Choir angler, whole', desc: '+25% weapon damage, +20% heat capacity.', scrap: 0, fish: 'angler', need: 1, stage: 2, f: s => { s.guns.forEach(g => { g.dmg *= 1.25; }); s.cap *= 1.2; } },
  { id: 'levi', name: 'Leviathan fillet', desc: 'Everything, a bit more than is reasonable.', scrap: 0, fish: 'levi', need: 1, stage: 3, f: s => { s.hp *= 1.4; s.speed *= 1.1; s.cool *= 1.25; s.guns.forEach(g => { g.dmg *= 1.3; }); s.lives += 1; } },
];
export const mealApply = (s: Stats) => { const m = MEALS.find(q => q.id === S.meal); if (m) m.f(s); if (boon('odd_cable')) s.hookR *= 1.15; if (boon('odd_cat')) s.lives++; if (boon('odd_duel')) s.hp *= 1.2; if (boon('odd_bell')) s.cdk = 0.8; return s; };
/** things waiting for you, shown at stations */
export const waiting = { decode: () => S.recs.filter(r => !S.decoded.includes(r) && !jobFor('decode', r)).length, line: () => S.jobs.filter(j => j.kind === 'line' && jobLeft(j) <= 0).length };
void ui;
