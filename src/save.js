// Persistence: localStorage only, namespaced with the game id.
import { ID } from './util.js';
import { makeItem } from './items.js';
import { CALLING_SKILLS } from './skills.js';

export const SAVE_KEY = ID + ':save';
export const SETTINGS_KEY = ID + ':settings';
export const VERSION = 3;

export function newHero(name, calling) {
  return {
    name, calling, level: 1, xp: 0, talents: {}, glory: 0,
    gear: { weapon: makeItem(1, calling, { slot: 'weapon', rarity: 0 }), helm: null, armor: makeItem(1, calling, { slot: 'armor', rarity: 0 }), charm: null },
    bag: [], skills: [CALLING_SKILLS[calling][0], CALLING_SKILLS[calling][1], CALLING_SKILLS[calling][2], CALLING_SKILLS[calling][3]],
    flask: { max: 3, charges: 3 }, pts: 0,
  };
}

export function newProfile(name, calling) {
  return {
    v: VERSION, created: Date.now(), hero: newHero(name, calling), hero2: null,
    world: { hearts: [], flags: {}, opened: {}, lore: {}, ws: { village: 1 }, bosses: {}, quest: 'q_wake', qstep: 0, side: {}, dayTime: 0.32, pos: null, lastWs: 'village', echo: null, killed: {}, ending: 0 },
    gold: 30, shards: 0, mats: { wood: 0, stone: 0, ore: 0, herb: 0, ember: 0, gloam: 0 },
    stash: [], pets: [], activePet: -1, petTreats: 2,
    cards: { owned: {}, deck: [], wins: 0, rank: 0, beaten: {} },
    farm: { plots: [], seeds: { sunwheat: 3, heartberry: 1 }, crops: {} },
    build: { forge: 1, pen: 1, farm: 1, watch: 0, shrine: 1, tavern: 1 },
    defenses: [], buffMeal: null,
    stats: { kills: 0, deaths: 0, time: 0, elites: 0, reactions: 0, perfect: 0, chests: 0, tamed: 0 },
    endgame: { tier: 1, best: 0, nights: 0, bestNight: 0 },
    seen: {}, codex: {},
  };
}

export function loadProfile() {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (!s) return null;
    const p = JSON.parse(s);
    if (!p || !p.hero) return null;
    return migrate(p);
  } catch (e) { console.warn('save load failed', e); return null; }
}
function migrate(p) {
  const fresh = newProfile(p.hero.name, p.hero.calling);
  for (const k in fresh) if (p[k] === undefined) p[k] = fresh[k];
  for (const k in fresh.world) if (p.world[k] === undefined) p.world[k] = fresh.world[k];
  for (const k in fresh.mats) if (p.mats[k] === undefined) p.mats[k] = 0;
  for (const k in fresh.build) if (p.build[k] === undefined) p.build[k] = fresh.build[k];
  p.v = VERSION;
  return p;
}
export function saveProfile(p) {
  try {
    const s = JSON.stringify(p);
    if (s.length > 95000) { // trim if ever close to the 100kb budget
      p.stash = p.stash.slice(0, 20); p.hero.bag = p.hero.bag.slice(0, 24);
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(p));
    return s.length;
  } catch (e) { console.warn('save failed', e); return 0; }
}
export function deleteProfile() { localStorage.removeItem(SAVE_KEY); }
export function hasSave() { return !!localStorage.getItem(SAVE_KEY); }

export const DEFAULT_SETTINGS = { master: 0.8, sfx: 0.8, music: 0.5, shake: 1, numbers: 1, difficulty: 'normal', bright: 0, hints: 1, name: '' };
export function loadSettings() {
  try { return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { return Object.assign({}, DEFAULT_SETTINGS); }
}
export function saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {} }
