// Every key starts with the game's id and a colon: the site keeps each game's saves apart by that.
const KEY = 'danger-close:v1';
const DEF = { req: 0, done: {}, up: {}, guns: ['carbine'], best: 0, bestWave: 0, loadout: { primary: 'carbine', special: null }, seen: false, diff: 'regular', supports: ['mortar', 'gunrun', 'sentry', 'resupply'], sup: ['mortar', 'gunrun', 'sentry', 'resupply'], att: [], life: {}, got: [] };
const SET = { quality: 2, scale: 1, adapt: true, master: 0.8, sfx: 0.9, music: 0.6, shake: 1, assist: true, stickFire: true, rumble: true, blood: true, numbers: true, cb: false, zoom: 1, binds: {}, name: '' };
// Default keys; anything in settings.binds overrides one entry.
export const KEYS = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', reload: 'KeyR', swap: 'KeyQ', roll: 'Space', use: 'KeyE', support: 'KeyF', grenade: 'KeyG' };
export const keyName = (c) => c.replace(/^Key|^Digit/, '').replace('ArrowUp', 'Up').replace('ArrowDown', 'Down').replace('ArrowLeft', 'Left').replace('ArrowRight', 'Right').replace('ShiftLeft', 'Left Shift').replace('ControlLeft', 'Left Ctrl').replace('AltLeft', 'Left Alt').replace(/([a-z])([A-Z])/g, '$1 $2');
const read = (k, d) => { try { return { ...structuredClone(d), ...JSON.parse(localStorage.getItem(k) ?? '{}') }; } catch { return structuredClone(d); } };
export const loadSave = () => read(KEY, DEF);
export const store = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
// A phone starts on Medium, so its GPU's time goes to resolution before shadow size. Once: a choice made after that is kept.
export const loadSettings = () => { const s = read(KEY + '.set', SET); if (!s.phoneQ && globalThis.matchMedia?.('(pointer:coarse)').matches && Math.min(screen.width, screen.height) <= 560) { s.phoneQ = 1; s.quality = Math.min(s.quality, 1); } return s; };
export const storeSettings = (s) => { try { localStorage.setItem(KEY + '.set', JSON.stringify(s)); } catch { /* private mode */ } };
export const wipe = () => { localStorage.removeItem(KEY); };
// Requisition prices for weapons; anything found in the field is yours for that operation only.
export const PRICE = { smg: 700, shotgun: 900, lmg: 1600, dmr: 1800, launcher: 1500, rocket: 1400, flamer: 1800, minigun: 3000, rail: 3600, smoke: 600, mines: 900, fpv: 1500, ext: 900, comp: 800, supp: 1200 };
