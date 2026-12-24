// BAD PENNY — persistent state (single localStorage key) + real-time job helpers.
import { DEFAULT_LOADOUT, UNLOCKS, MODULES, FRAMES } from '../game/data.js';

export const KEY = 'bad-penny:save';
const VERSION = 1;

function fresh() {
  return {
    v: VERSION,
    created: Date.now(),
    playtime: 0,          // seconds in missions+hub
    stage: 0,             // story missions completed 0..6 (6 = story complete)
    storyComplete: false,
    scrap: 0,
    frame: 'runt',
    framesOwned: ['runt'],
    loadout: { ...DEFAULT_LOADOUT },
    tune: {},             // moduleId -> -1..2
    owned: ['rivet', 'lump', 'tug', 'fins', 'scrapplate', 'tow'],
    blueprints: [],       // module ids or 'frame:<id>' available in the fabricator
    jobs: [],             // {id, kind:'fab'|'decrypt'|'probe', what, start, dur, claimed:false, data}
    logs: {},             // logId -> 'ready' (recovered, not decrypted) | 'decrypting' | 'decoded' (unread) | 'read'
    talkSeen: {},         // talk id -> true
    flags: {},            // misc story/tutorial flags
    dice: { wins: {}, losses: {}, owned: [], bag: [], streak: 0 },
    contracts: { done: 0, bestThreat: 0, threat: 1 },
    duel: { wins: 0, losses: 0 },
    stats: { kills: 0, deaths: 0, slingKills: 0, ventKills: 0, scrapTotal: 0, missions: 0, pets: 0 },
    buffs: {},            // id -> expiry timestamp (ms) e.g. 'cat'
    settings: {
      quality: 'auto',    // auto|low|medium|high|ultra
      renderer: 'auto',   // auto (WebGPU when available) | webgl (compatibility)
      master: 0.8, sfx: 0.9, music: 0.6,
      shake: 1, flash: 1, vibration: true, film: 'subtle', // film grain + lens fringing: full | subtle | off
      aimAssist: true, fireOnAim: false, toggleTether: false,
      difficulty: 'standard', // story|standard|brutal
      zoom: 1,
      kbP2: false,        // keyboard = P1, first controller = P2
    },
  };
}

export let S = fresh();

function merge(base, inc) {
  for (const k in inc) {
    if (inc[k] && typeof inc[k] === 'object' && !Array.isArray(inc[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], inc[k]);
    else base[k] = inc[k];
  }
  return base;
}

// Integrity seal: a casual edit of the stored JSON invalidates it (the save is then discarded).
const SALT = 'hollow:37:lantern';
export function seal(str) { let a = 0x811c9dc5, b = 0x1b873593; const s = str + SALT; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b + c, 0x85ebca6b) ^ (b >>> 13); } return ((a >>> 0).toString(36) + (b >>> 0).toString(36)); }
function readRaw() { const raw = localStorage.getItem(KEY); if (!raw) return null; const o = JSON.parse(raw); if (!o || typeof o.d !== 'string' || seal(o.d) !== o.h) return null; const d = JSON.parse(o.d); return d && d.v === VERSION ? d : null; }

export function load() {
  S = fresh();
  try { const d = readRaw(); if (d) merge(S, d); } catch (e) { console.warn('save load failed', e); }
  return S;
}

let saveT = 0;
export function save() {
  try { const d = JSON.stringify(S); localStorage.setItem(KEY, JSON.stringify({ d, h: seal(d) })); } catch (e) { console.warn('save failed', e); }
}
/** Debounced save for chatty callers. */
export function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 400); }
export function hasSave() { try { return !!readRaw(); } catch { return false; } }
export function resetSave() { const keep = S.settings; S = fresh(); S.settings = keep; save(); return S; }

// ── economy ────────────────────────────────────────────────────────────────
export function addScrap(n) { S.scrap = Math.max(0, Math.round(S.scrap + n)); if (n > 0) S.stats.scrapTotal += n; saveSoon(); }
export function canAfford(n) { return S.scrap >= n; }
export function owns(id) { return id.startsWith('frame:') ? S.framesOwned.includes(id.slice(6)) : S.owned.includes(id); }
export function itemDef(id) { return id.startsWith('frame:') ? FRAMES[id.slice(6)] : MODULES[id]; }

/** Called when a story mission completes: bumps stage, grants blueprints + the black-box fragment. Returns list of new blueprint ids. */
export function advanceStage(toStage) {
  if (toStage <= S.stage) return [];
  S.stage = toStage;
  const fresh = [];
  for (let s = 0; s <= toStage; s++) for (const id of UNLOCKS[s] || []) if (!S.blueprints.includes(id)) { S.blueprints.push(id); fresh.push(id); }
  const logId = 'log' + toStage;
  if (!S.logs[logId]) S.logs[logId] = 'ready';
  if (toStage >= 6) S.storyComplete = true;
  save();
  return fresh;
}

// ── real-time jobs (wall clock; keep running while the game is closed) ─────
let jobSeq = 0;
export function startJob(kind, what, durSec, data = null) {
  const job = { id: Date.now().toString(36) + (jobSeq++), kind, what, start: Date.now(), dur: durSec * 1000, claimed: false, data };
  S.jobs.push(job); save(); return job;
}
export function jobProgress(job) { return Math.max(0, Math.min(1, (Date.now() - job.start) / Math.max(1, job.dur))); }
export function jobRemaining(job) { return Math.max(0, Math.ceil((job.start + job.dur - Date.now()) / 1000)); }
export function jobDone(job) { return Date.now() >= job.start + job.dur; }
export function jobsOf(kind) { return S.jobs.filter((j) => j.kind === kind && !j.claimed); }
export function removeJob(job) { const i = S.jobs.indexOf(job); if (i >= 0) S.jobs.splice(i, 1); save(); }
export function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`; }

export function buffActive(id) { return (S.buffs[id] || 0) > Date.now(); }
export function setBuff(id, durSec) { S.buffs[id] = Date.now() + durSec * 1000; saveSoon(); }
