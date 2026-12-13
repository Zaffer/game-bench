// Overworld encounter camps: deterministic positions, lazy spawning near players, respawn timers.
import { G } from './state.js';
import { B } from './overworld.js';
import { Mob, AFFIXES } from './mobs.js';
import { addEntity } from './entity.js';
import { rng, dist, R } from './util.js';
import { T } from './terrain.js';
import { game } from './game.js';

const PACKS = {
  [B.MEADOW]: [{ m: ['thornling', 'thornling', 'thornling'], w: 3 }, { m: ['bandit', 'bandit'], w: 2 }, { m: ['wolf', 'wolf'], w: 1 }],
  [B.FOREST]: [{ m: ['thornling', 'thornling', 'thornling', 'puffer'], w: 3 }, { m: ['wolf', 'wolf', 'wolf'], w: 3 }, { m: ['brute', 'thornling', 'thornling'], w: 2 }, { m: ['puffer', 'puffer', 'thornling'], w: 1 }],
  [B.FEN]: [{ m: ['slime', 'slime', 'drowned'], w: 3 }, { m: ['drowned', 'drowned', 'wisp'], w: 2 }, { m: ['lurker'], w: 2 }, { m: ['wisp', 'wisp', 'slime'], w: 2 }],
  [B.PEAKS]: [{ m: ['imp', 'imp', 'imp'], w: 3 }, { m: ['golem', 'imp'], w: 2 }, { m: ['harpy', 'harpy'], w: 2 }, { m: ['cultist', 'imp', 'golem'], w: 2 }],
  [B.GLOAM]: [{ m: ['shade', 'shade', 'shade'], w: 3 }, { m: ['sentinel', 'shade'], w: 2 }, { m: ['bandit', 'bandit', 'shade'], w: 1 }],
  [B.FROST]: [{ m: ['wolf', 'wolf', 'wisp'], w: 2 }, { m: ['frostpup', 'frostpup'], w: 2 }],
};
const WILD = {
  [B.MEADOW]: ['boar', 'foxling', 'boar'], [B.FOREST]: ['mossback', 'foxling', 'boar'], [B.FEN]: ['moth', 'moth'], [B.PEAKS]: ['foxling'], [B.FROST]: ['frostpup', 'frostpup'], [B.GLOAM]: [],
};
const COUNTS = { [B.MEADOW]: 14, [B.FOREST]: 26, [B.FEN]: 24, [B.PEAKS]: 24, [B.GLOAM]: 16, [B.FROST]: 8 };

let camps = [];
export function initSpawns(reset = false) {
  if (!camps.length || reset === 'regen') build();
  for (const c of camps) {
    if (reset) { c.deadUntil = 0; }
    if (c.mobs) for (const m of c.mobs) m.remove = true;
    c.mobs = null;
  }
}
function build() {
  camps = [];
  const L = G.overworld;
  const r = rng(9001);
  for (const bio in COUNTS) {
    let n = 0, tries = 0;
    while (n < COUNTS[bio] && tries++ < 6000) {
      const x = r.int(6, 194), y = r.int(6, 194);
      if (L.biome[y * L.w + x] != bio || !L.walkable(x, y) || !L.reach[y * L.w + x]) continue;
      if (dist(x, y, 100, 100) < 24) continue;
      if (camps.some((c) => dist(c.x, c.y, x, y) < 9)) continue;
      let ok = true;
      for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!L.walkable(x + dx, y + dy)) { ok = false; break; }
      if (!ok) continue;
      const roll = r();
      const pack = weightedPick(r, PACKS[bio]);
      const rank = roll < 0.06 ? 2 : roll < 0.2 ? 1 : 0;
      const aff = [];
      if (rank) { const ks = Object.keys(AFFIXES).filter((k) => k !== 'gloam' || +bio === B.GLOAM); aff.push(ks[Math.floor(r() * ks.length)]); if (rank === 2) { let k2 = ks[Math.floor(r() * ks.length)]; if (k2 !== aff[0]) aff.push(k2); } }
      camps.push({ x: x + 0.5, y: y + 0.5, bio: +bio, mobs: null, pack: pack.m, rank, aff, deadUntil: 0 });
      n++;
    }
    // wildlife herds
    for (let k = 0; k < (WILD[bio].length ? 5 : 0); k++) {
      for (let t2 = 0; t2 < 200; t2++) {
        const x = r.int(6, 194), y = r.int(6, 194);
        if (L.biome[y * L.w + x] != bio || !L.walkable(x, y) || dist(x, y, 100, 100) < 20) continue;
        camps.push({ x: x + 0.5, y: y + 0.5, bio: +bio, mobs: null, pack: [r.pick(WILD[bio]), r.pick(WILD[bio])], rank: 0, aff: [], wild: true, deadUntil: 0 });
        break;
      }
    }
  }
  // a guaranteed thornling camp outside the east gate for the tutorial
  camps.push({ x: 115.5, y: 86.5, bio: B.MEADOW, pack: ['thornling', 'thornling', 'thornling'], rank: 0, aff: [], tutorial: true, deadUntil: 0, mobs: null });
  // lost caravan bandits
  camps.push({ x: 128.5, y: 112.5, bio: B.MEADOW, pack: ['bandit', 'bandit', 'bandit'], rank: 1, aff: ['swift'], caravan: true, deadUntil: 0, mobs: null });
}
function weightedPick(r, arr) { let t = 0; for (const a of arr) t += a.w; let x = r() * t; for (const a of arr) { x -= a.w; if (x <= 0) return a; } return arr[0]; }

let tick = 0, nightT = 0;
export function updateSpawns(dt) {
  tick -= dt;
  if (tick > 0) return;
  tick = 0.5;
  const ps = G.players.filter((p) => p.local && !p.dead);
  if (!ps.length) return;
  for (const c of camps) {
    const d = Math.min(...ps.map((p) => dist(p.x, p.y, c.x, c.y)));
    if (!c.mobs) {
      if (d < 24 && d > 9 && G.time > c.deadUntil) spawnCamp(c);
      else if (d < 24 && d <= 9 && G.time > c.deadUntil && c.tutorial) spawnCamp(c);
    } else {
      const alive = c.mobs.filter((m) => !m.dead && !m.remove);
      if (!alive.length) { c.mobs = null; c.deadUntil = G.time + (c.wild ? 180 : 420); continue; }
      if (d > 38 && alive.every((m) => m.state === 'idle' || m.state === 'wander' || m.state === 'return' || m.state === 'submerged')) { for (const m of c.mobs) m.remove = true; c.mobs = null; }
    }
  }
  // the Gloam rises at night: roaming shades in the wilds
  const t = G.dayTime;
  const night = t < 0.18 || t > 0.85;
  if (night && !G.siege) {
    nightT -= 0.5;
    if (nightT <= 0) {
      nightT = 22 + R() * 15;
      const p = ps[Math.floor(R() * ps.length)];
      if (dist(p.x, p.y, 100, 100) > 26) {
        const a = R() * Math.PI * 2;
        const x = p.x + Math.cos(a) * 9, y = p.y + Math.sin(a) * 9;
        if (G.level.walkable(Math.floor(x), Math.floor(y))) {
          const lvl = game.zoneLevel(x, y);
          const n = 2 + Math.floor(R() * 2);
          for (let i = 0; i < n; i++) { const m = addEntity(new Mob('shade', x + (R() - 0.5) * 2, y + (R() - 0.5) * 2, lvl, { fadeIn: true, leashR: 30 })); m.aggro(p); }
        }
      }
    }
  }
}
function spawnCamp(c) {
  const lvl = game.zoneLevel(c.x, c.y);
  c.mobs = [];
  const killedCaravan = G.save.world.side.caravanDone;
  if (c.caravan && killedCaravan) { c.deadUntil = 1e12; c.mobs = null; return; }
  c.pack.forEach((id, i) => {
    let x = c.x + Math.cos(i * 2.1) * 1.2, y = c.y + Math.sin(i * 2.1) * 1.2;
    if (!G.level.walkable(Math.floor(x), Math.floor(y))) { x = c.x; y = c.y; }
    const isLead = i === 0 && c.rank;
    const m = new Mob(id, x, y, lvl + (isLead && c.rank === 2 ? 1 : 0), { rank: isLead ? c.rank : 0, affixes: isLead ? c.aff : [], fadeIn: true, pack: c.mobs, aggroR: c.tutorial ? 8 : undefined });
    if (c.wild && R() < 0.5) m.wanderT = 0;
    if (c.caravan) m.caravan = true;
    c.mobs.push(addEntity(m));
  });
}
export function campsInfo() { return camps; }
export function respawnTutorial() { for (const c of camps) if (c.tutorial && !c.mobs) c.deadUntil = 0; }
