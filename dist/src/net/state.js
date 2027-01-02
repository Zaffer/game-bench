// What one machine tells another about the things in the fight, as rows of whole numbers. Kinds: l slides between two rows,
// a is an angle and turns the short way, s holds its value until the next row.
import { W } from '../game/weapons.js';
import { SUPPORT_ORDER } from '../game/weapons.js';
import { wrapAngle } from '../core/util.js';

export const STEP = 1 / 24; // seconds between packets from the host
export const GUNS = Object.keys(W);
const cm = (v) => Math.round(v * 100), rad = (v) => Math.round(wrapAngle(v || 0) * 1000), bits = (...b) => b.reduce((a, v, i) => (v ? a | (1 << i) : a), 0);

// -- men and machines ---------------------------------------------------------
export const MAN = 'lllallsssss', HULL = 'lllallsslalss';
export const manRow = (u, gy) => [cm(u.x), cm(u.z), cm(u.y - gy), rad(u.face), Math.round(u.vx * 20), Math.round(u.vz * 20), Math.max(0, Math.ceil(u.hp)), bits(u.alive, u.state === 'fight', u.asleep, u.crouched, u.burnT > 0, u.floorT > 0 && u.alive, u.state === 'patrol' || u.state === 'idle' || u.stag > 0.3, u.broken, u.dropIn > 0, u.firing, u.tellT >= 0, u.throwT >= 0, u.reload >= 0), Math.round(Math.min(1, u.flash) * 5), Math.round((u.crack ?? 0) * 50), u.alive ? 0 : Math.round((u.char ?? 0) * 20)];
export function manRead(u, r) { const f = r[7]; u.x = r[0] / 100; u.z = r[1] / 100; u.up = r[2] / 100; u.face = r[3] / 1000; u.vx = r[4] / 20; u.vz = r[5] / 20; u.hp = r[6]; u.alive = !!(f & 1); u.state = f & 2 ? 'fight' : 'idle'; u.asleep = !!(f & 4); u.crouched = !!(f & 8); u.burnT = f & 16 ? 1 : 0; u.floored = !!(f & 32); u.stag = f & 64 ? 1 : 0; u.broken = f & 128 ? 1 : 0; u.dropIn = f & 256 ? 1 : 0; u.firing = !!(f & 512); u.tellT = f & 1024 ? 0 : -1; u.throwing = !!(f & 2048); u.loading = !!(f & 4096); u.lit = r[8] / 5; u.crack = r[9] / 50; u.char = u.alive ? undefined : r[10] / 20; }
export const hullRow = (u, gy, wreck) => [cm(u.x), cm(u.z), cm((u.y ?? 0) - gy), rad(u.face), Math.round((u.vx ?? 0) * 20), Math.round((u.vz ?? 0) * 20), Math.max(0, Math.ceil(u.hp ?? 0)), bits(u.alive, u.state === 'fight', u.asleep, u.proof, u.open === true || (typeof u.open === 'number' && u.open > 0.5), u.noTarget, wreck, u.mined, u.trackT > 0, u.jamT > 0), cm(u.alt ?? 0), rad(u.tface), Math.round((u.speed ?? 0) * 50), u.driver ? u.driver.idx + 1 : 0, Math.round(Math.min(1, u.flash ?? 0) * 5)];
export function hullRead(u, r) { const f = r[7]; u.x = r[0] / 100; u.z = r[1] / 100; u.up = r[2] / 100; u.face = r[3] / 1000; u.vx = r[4] / 20; u.vz = r[5] / 20; u.hp = r[6]; u.alive = !!(f & 1); u.state = f & 2 ? 'fight' : 'idle'; u.asleep = !!(f & 4); u.proof = !!(f & 8); u.open = !!(f & 16); u.noTarget = !!(f & 32); u.wreck = !!(f & 64); u.mined = !!(f & 128); u.alt = r[8] / 100; u.tface = r[9] / 1000; u.speed = r[10] / 50; }

// -- the draw list ------------------------------------------------------------
// Everything that is not a man is drawn from a list of what the host's own cast was asked to draw, so a boss, a train or a
// helicopter needs nothing written for it here.
const CALLS = ['technical', 'apc', 'tank', 'gunship', 'drone', 'truck', 'behemoth', 'doors', 'turret'];
export const DRAWN = (m) => (m ? 'ssllllaaaasllsll' : 'sslllaaalss');
export class Sketch {
  constructor(cast) { this.keys = Object.keys(cast.b); this.rows = null; CALLS.forEach((k, i) => { this[k] = (v, mine) => this.put([i + 1, bits(mine, v.heavy, v.cargo, v.team === 0, v.kind === 'gun'), cm(v.x), cm(v.y ?? 0), cm(v.z), cm(v.alt ?? 0), rad(v.face), rad(v.tface), rad(v.pitch), rad(v.roll), Math.round((v.flash ?? 0) * 10), Math.round((v.recoil ?? 0) * 50), Math.round((v.lean ?? 0) * 50), Math.round((v.char ?? 0) * 20), ...(k === 'drone' ? [cm(v.vx), cm(v.vz)] : k === 'behemoth' ? [cm(v.vent), cm(v.rack)] : k === 'doors' ? [cm(v.open), cm(v.front)] : [cm(v.speed ?? 0), 0])]); }); }
  take(rows, id, fn) { this.rows = rows; this.id = id; this.n = 0; fn(this); }
  put(row) { if (this.n < 16) this.rows.add(this.id * 16 + this.n++, row); }
  one(key, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, flash = 0, char = 0) { this.put([0, this.keys.indexOf(key), cm(x), cm(y), cm(z), rad(rx), rad(ry), rad(rz), cm(s), Math.round(flash * 10), Math.round(char * 20)]); }
  soldier() {} arm() {}
}
// v keeps what nobody sends between frames: how far a wheel or a rotor has turned.
export function drawRow(cast, keys, v, r, dt) {
  if (!r[0]) { cast.one(keys[r[1]], r[2] / 100, r[3] / 100, r[4] / 100, r[5] / 1000, r[6] / 1000, r[7] / 1000, r[8] / 100, r[9] / 10, r[10] / 20); return; }
  const k = CALLS[r[0] - 1], b = r[1]; v.heavy = b & 2; v.cargo = b & 4; v.team = b & 8 ? 0 : 1; v.kind = b & 16 ? 'gun' : 'kami'; v.x = r[2] / 100; v.y = r[3] / 100; v.z = r[4] / 100; v.alt = r[5] / 100; v.face = r[6] / 1000; v.tface = r[7] / 1000; v.pitch = r[8] / 1000; v.roll = r[9] / 1000; v.flash = r[10] / 10; v.recoil = r[11] / 50; v.lean = r[12] / 50; v.char = r[13] / 20; const A = r[14] / 100, B = r[15] / 100; v.t = (v.t ?? 0) + dt; v.rotor = (v.rotor ?? 0) + dt * 33 * (v.char ? 0 : 1); if (k === 'drone') { v.vx = A; v.vz = B; } else if (k === 'behemoth') { v.vent = A; v.rack = B; } else if (k === 'doors') { v.open = A; v.front = B; } else v.wheel = (v.wheel ?? 0) + A * dt * 2.3; cast[k](v, b & 1);
}

// -- players ------------------------------------------------------------------
export const CREW = 'llllaa' + 's'.repeat(20) + 'llals';
export function crewRow(p) {
  const q = p.fpv, g1 = p.guns[1]; return [cm(p.x), cm(p.z), Math.round(p.vx * 20), Math.round(p.vz * 20), rad(p.face), rad(p.aim), bits(p.dead, p.down, p.rollT >= 0, p.throwT >= 0, p.wantUse, p.holdSup, p.burnT > 0, !!q, p.swapT > 0, p.firing, p.holdNade, p.inv > 0), rad(p.rollDir), Math.round(p.reloadT * 100), Math.round((p.spin ?? 0) * 20), Math.ceil(p.hp), p.maxHp, p.plates, p.maxPlates, p.frags, p.maxFrags, Math.floor(p.charge), p.mult, p.cur + GUNS.indexOf(p.guns[0].id) * 2 + (g1 ? GUNS.indexOf(g1.id) + 1 : 0) * 32, p.guns[0].mag, g1?.mag ?? 0, g1 ? Math.min(9999, g1.res) : 0, SUPPORT_ORDER.indexOf(p.supports[p.sup]), Math.round((p.downT ?? 0) * 10), Math.round((p.useT ?? 0) * 100), p.vehicle?.nid ?? 0, q ? cm(q.x) : 0, q ? cm(q.z) : 0, q ? rad(q.face) : 0, q ? cm(q.alt) : 0, Math.round(p.flash * 5)];
}
export function crewRead(r) {
  const f = r[6], has = (i) => !!(f & (1 << i)); return { x: r[0] / 100, z: r[1] / 100, vx: r[2] / 20, vz: r[3] / 20, face: r[4] / 1000, aim: r[5] / 1000, dead: has(0), down: has(1), rolls: has(2), throws: has(3), use: has(4), sup: has(5), burn: has(6), fpv: has(7) ? { x: r[26] / 100, z: r[27] / 100, face: r[28] / 1000, alt: r[29] / 100 } : null, swaps: has(8), firing: has(9), nade: has(10), rollDir: r[7] / 1000, reloadT: r[8] / 100, spin: r[9] / 20, hp: r[10], maxHp: r[11], plates: r[12], maxPlates: r[13], frags: r[14], maxFrags: r[15], charge: r[16], mult: r[17], cur: r[18] & 1, g0: GUNS[(r[18] >> 1) & 15], g1: GUNS[(r[18] >> 5) - 1], m0: r[19], m1: r[20], res: r[21], call: SUPPORT_ORDER[r[22]], downT: r[23] / 10, useT: r[24] / 100, veh: r[25], lit: r[30] / 5 };
}

// -- rounds -------------------------------------------------------------------
const BF = ['x', 'y', 'z', 'vy', 'a', 'speed', 'range', 'dmg', 'team', 'kind', 'splash', 'src', 'w', 'color', 'knock', 'len', 'weapon', 'pierce', 'bounce', 'crit', 'supp', 'quiet', 'speedUp', 'burn', 'sid'], NF = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'fuse', 'team', 'dmg', 'r', 'kind', 'impact', 'src', 'tx', 'tz'], XF = ['r', 'dmg', 'team', 'src', 'big', 'fire', 'color', 'y'], SF = ['r', 'dmg', 't', 'team', 'fromX', 'fromZ', 'fromY', 'quiet', 'low', 'src'];
const code = (F) => ({ out: (o) => { const a = F.map((k) => { const v = o[k]; return typeof v === 'number' ? (k === 'a' || k === 'w' ? Math.round(v * 1e4) / 1e4 : Number.isFinite(v) ? Math.round(v * 100) / 100 : v) : v ?? null; }); while (a.length && a[a.length - 1] === null) a.pop(); return a; }, in: (a) => { const o = {}; F.forEach((k, i) => { if (a[i] !== null && a[i] !== undefined) o[k] = a[i]; }); return o; } });
export const Round = code(BF), Nade = code(NF), Blast = code(XF), Shell = code(SF);
