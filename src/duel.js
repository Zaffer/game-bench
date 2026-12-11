// Real-time duels between two players who share a multiplayer room.
//
// Each game simulates its own character and is the authority on its own health:
//  - projectiles and ground zones are copied into the defender's game and resolved there, so what you see is what you can dodge;
//  - direct hits (melee swings, instant spells) are judged by the attacker and can be vetoed by the defender,
//    who rejects them when mid-roll or when they had already left the spot the attacker saw.
// Damage is normalised so that level and gear do not decide the fight (see refOf / unit below).
import { G } from './state.js';
import { el, dist, clamp } from './util.js';
import { GameMap, THEMES } from './world.js';
import { damage, addStatus, spawnProj, spawnZone, addFx, floater, burst, clearStatuses, moveEnt, statusPips } from './combat.js';
import { panel, toast, closeAll, uiOpen, inDialog } from './ui.js';
import { hpBar, text as drawText } from './render.js';
import { sfx, sfxAt, music, stinger } from './snd.js';
import { WEAPONS, ELEMENTS } from './data.js';

const REF_HP = 235;        // health pool, in base-weapon damage points, that every duellist is treated as having
const HIT_CAP = 0.4;        // no single hit takes more than this share
const SHOT_MULT = 0.8;      // projectiles hit a little softer in a duel: range is already an advantage one against one
const ROUND_TIME = 75, WINS = 2, MAX_ROUNDS = 5, COUNT_TIME = 3.2, OVER_TIME = 3;
const SEND_HZ = 20;
const CX = 18, CY = 18, RAD = 9.6;

let D = null;               // the running duel (also G.duel)
let send = null;            // trystero sender for the 'duel' action
let pending = null;         // { id, out, until, api } a challenge waiting for an answer
let seq = 0;
const r2 = (v) => Math.round(v * 100) / 100;
const now = () => performance.now() / 1000;

export const pvpRecord = (p = G.player) => (p.pvp || (p.pvp = { w: 0, l: 0, d: 0, r: 1000 }));
const card = () => { const p = G.player, w = p.eq.weapon; return { n: String(p.name || 'Wickbearer').slice(0, 14), l: p.level, r: pvpRecord(p).r, s: p.sprKey, w: w ? w.base : null, e: w ? w.elem || null : null }; };
const tx = (m, id) => { const to = id || (D && D.peer); if (send && to) { try { send(m, to); } catch (e) { /* peer gone */ } } };

// Outgoing damage is divided by how far gear and attributes have scaled it, which turns it into "base-weapon damage
// points": what the same attack would do with a plain level-1 weapon of that type. The defender then takes it as a
// share of a fixed reference health pool. So a level 5 and a level 25 character hit each other equally hard, the
// game's own balance between weapon types and skills is kept, and what still matters is what you chose and how you play.
function refOf(p) {
  const s = p.stats, w = p.eq.weapon, base = w && WEAPONS[w.base] ? WEAPONS[w.base].dmg : null;
  const gear = base ? (s.wmin + s.wmax) / (base[0] + base[1]) : 1;
  return Math.max(0.01, gear * Math.max(s.dmgMult * (1 + p.pRank('heavyhands') * 0.08), s.skillMult * (1 + s.might * 0.006)));
}
// Health is evened out the same way. What survives is the choice a build made: putting more than an even share of
// its attribute points into vigor (or wearing +health gear) makes it tougher, less makes it frailer, within bounds.
const gearKey = (p) => Object.keys(p.eq).map((k) => { const it = p.eq[k]; return it ? k + (it.uid || it.name) + (it.up || 0) : ''; }).join('|');
const unit = () => {
  const p = G.player, a = p.attr, typical = 90 + 14 * p.level + 10 * (a.might + a.grace + a.wit + a.vigor) / 4;
  return p.maxHp / (REF_HP * clamp(p.maxHp / typical, 0.8, 1.35));
};
const toUnits = (v) => (v ? r2(v / D.ref * 100) / 100 : 0);
const packStatus = (s) => (s ? [s[0], s[1], s[2] == null ? null : toUnits(s[2]), s[3] == null ? null : s[3]] : 0);
const openStatus = (s) => (s && typeof s[0] === 'string' ? [s[0], clamp(+s[1] || 0, 0, 12), s[2] == null ? undefined : clamp(+s[2] || 0, 0, 80) * unit(), s[3] == null ? undefined : +s[3]] : null);
const num = (v, lo, hi, d = 0) => (Number.isFinite(+v) ? clamp(+v, lo, hi) : d);
const capped = (u) => Math.min(num(u, 0, 2000) * unit(), G.player.maxHp * HIT_CAP);

// ---------------------------------------------------------------------------------------------- arena
function buildArena() {
  const W = 36, H = 36, th = THEMES.spire;
  const m = new GameMap('duel', W, H);
  m.dark = 0.42; m.music = 'boss'; m.name = 'The Proving Ring'; m.theme = 'spire'; m.tint = th.tint;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - CX, y - CY) <= RAD) m.t[y * W + x] = th.floor;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (m.t[y * W + x]) continue;
    let near = false, front = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (m.inb(x + dx, y + dy) && m.t[(y + dy) * W + x + dx]) { near = true; if (dx <= 0 && dy <= 0) front = true; }
    if (near) m.setObj(x, y, front ? th.wall + 'Low' : th.wall);
  }
  for (const [dx, dy] of [[-3, -4], [3, 4], [-4, 3], [4, -3]]) m.setObj(CX + dx, CY + dy, 'pillar'); // cover to play around
  m.lights.push({ x: CX + 0.5, y: CY + 0.5, r: 13, c: '#ffd9a0', i: 0.55 });
  for (const [dx, dy] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) m.lights.push({ x: CX + dx + 0.5, y: CY + dy + 0.5, r: 6, c: th.tint, i: 0.4 });
  m.rooms = [{ x: CX - 9, y: CY - 9, w: 19, h: 19, cx: CX, cy: CY, tag: 'boss' }];
  m.pois.start = [CX, CY];
  m.explored.fill(1);
  m.refreshAllSolid();
  return m;
}
const spawnOf = (host) => [CX + 0.5 + (host ? -4.5 : 4.5), CY + 0.5];

// ---------------------------------------------------------------------------------------------- the opponent's stand-in
function makePuppet(c) {
  const pl = G.player;
  const [x, y] = spawnOf(!D.host);
  const weapon = c.w && WEAPONS[c.w] ? { base: c.w, elem: c.e } : null;
  return {
    puppet: true, team: 1, isMon: false, aggro: true, elite: true, id: 'duelist', name: c.n, level: c.l, def: { title: `Level ${c.l} · Duel rating ${c.r}` },
    x, y, tx: x, ty: y, z: 0, r: 0.32, kx: 0, ky: 0, facing: D.host ? Math.PI : 0, dir: 'fl', hp: 1, maxHp: 1, st: {}, flash: 0, stagger: 0, animT: 0,
    moving: false, dead: false, sprKey: G.S.human[c.s] ? c.s : 'player_blade', eq: { weapon }, atk: null, atkSeq: 0, roll: null, castT: 0, iframes: 0, flaskT: 0, bubble: 0, warcry: false, light: 3,
    hasBuff(id) { return id === 'warcry' && this.warcry; },
    drawWeapon: pl.drawWeapon,
    updateDir: pl.updateDir,
    render(ctx, sx, sy, Rr) {
      ctx.strokeStyle = 'rgba(224,82,74,0.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(sx, sy, 9, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
      pl.render.call(this, ctx, sx, sy, Rr);
    },
    overhead(ctx, sx, sy) {
      hpBar(ctx, sx, sy - 33, 22, this.hp / this.maxHp);
      drawText(this.name, sx, sy - 41, '#ffb0a0');
      statusPips(ctx, this, sx, sy - 37);
    },
    update(dt) {
      this.animT += dt;
      if (this.flash > 0) this.flash -= dt;
      const d = dist(this.x, this.y, this.tx, this.ty);
      if (d > 2.6) { this.x = this.tx; this.y = this.ty; } else { const k = Math.min(1, dt * 16); this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k; }
      if (this.atk) { this.atk.t += dt; if (this.atk.t >= this.atk.dur) this.atk = null; }
      if (this.roll) { this.roll.t += dt; if (this.roll.t >= this.roll.dur) this.roll = null; }
      if (this.kx || this.ky) { tx({ t: 'kb', x: r2(this.kx), y: r2(this.ky) }); this.kx = this.ky = 0; } // pulls and shoves from our skills
      this.updateDir();
    },
    // our attack connected on our screen: ask their game to take it
    netDamage(amt, o) {
      if (!D || D.phase !== 'fight' || o.rep || !(amt > 0)) return 0;
      tx({ t: 'hit', u: toUnits(amt), e: o.elem || 'phys', c: o.crit ? 1 : 0, k: o.kb || 0, d: o.dir ? [r2(o.dir[0]), r2(o.dir[1])] : 0, h: o.heavy ? 1 : 0, s: packStatus(o.status), x: r2(this.x), y: r2(this.y), un: o.unavoidable ? 1 : 0, rf: o.reflect ? 1 : 0 });
      return 0;
    },
    netStatus(type, dur, power) { if (D && D.phase === 'fight') tx({ t: 'st', k: type, d: dur, p: toUnits(power) }); },
  };
}

// ---------------------------------------------------------------------------------------------- copies sent to the other game
const PJ_KEYS = ['x', 'y', 'z', 'vx', 'vy', 'r', 'life', 'pierce', 'elem', 'kind', 'scale', 'kb', 'accel', 'turn'];
const ZN_KEYS = ['shape', 'x', 'y', 'r', 'ang', 'arc', 'len', 'w', 'delay', 'dur', 'tick', 'elem', 'kb', 'fx', 'spin', 'grow', 'gcol', 'gedge', 'partC', 'tickKb'];
const ZN_FLAGS = ['crit', 'heavy', 'boom', 'pull', 'noSlash', 'tickHit', 'breakGuard', 'shatter', 'isTrap'];
const pick = (o, keys) => { const out = {}; for (const k of keys) { const v = o[k]; if (v !== undefined && v !== null && typeof v !== 'object' && typeof v !== 'function') out[k] = typeof v === 'number' ? r2(v) : v; } return out; };
G.duelRep = (kind, o) => {
  if (!D || D.phase !== 'fight') return;
  o.rep = true; // their game decides whether this one hurts them
  if (kind === 'pj') {
    const m = pick(o, PJ_KEYS);
    m.u = toUnits(o.dmg); m.s = packStatus(o.status); if (o.crit) m.c = 1; if (o.heavy) m.h = 1; if (o.homing) m.hm = 1;
    if (o.aoe) m.aoe = { r: o.aoe.r, u: toUnits(o.aoe.dmg ?? o.dmg), s: packStatus(o.aoe.status), dur: o.aoe.dur, tick: o.aoe.tick, tu: toUnits(o.aoe.tickDmg), fx: o.aoe.fx, gcol: o.aoe.gcol };
    if (o.lob) m.lob = { tx: r2(o.lob.tx), ty: r2(o.lob.ty), t: o.lob.t, h: o.lob.h };
    tx({ t: 'pj', o: m });
  } else {
    const m = pick(o, ZN_KEYS);
    for (const k of ZN_FLAGS) if (o[k]) m[k] = 1;
    m.u = toUnits(o.dmg); m.tu = toUnits(o.tickDmg); m.s = packStatus(o.status); m.ts = packStatus(o.tickStatus);
    if (o.follow === G.player) m.fo = 1;
    if (o.isTrap) { o.nid = m.nid = ++seq; D.traps.push(o); }
    tx({ t: 'zn', o: m });
  }
};
G.duelFx = (o) => { // slashes, rings, bolts: purely visual
  if (!D || D.phase !== 'fight') return;
  const m = {}; for (const k in o) { const v = o[k]; if (typeof v === 'number') m[k] = r2(v); else if (typeof v === 'string' || typeof v === 'boolean') m[k] = v; }
  delete m.max; tx({ t: 'fx', o: m });
};
G.duelTook = (dmg, o) => { if (D && D.phase === 'fight') tx({ t: 'took', d: dmg, c: o.crit ? 1 : 0, e: o.elem || 'phys', dot: o.dot ? 1 : 0 }); };

function recvProj(m) {
  const pu = D.puppet, u = unit();
  const o = { ...pick(m, PJ_KEYS), team: 1, src: pu, remote: true, dmg: capped(m.u) * SHOT_MULT, status: openStatus(m.s), crit: !!m.c, heavy: !!m.h };
  o.life = num(o.life, 0.05, 6, 1); o.r = num(o.r, 0.05, 1.5, 0.25);
  if (m.hm) o.homing = G.player;
  if (m.aoe) o.aoe = { r: num(m.aoe.r, 0.2, 5, 1.5), dmg: capped(m.aoe.u) * SHOT_MULT, status: openStatus(m.aoe.s), dur: m.aoe.dur ? num(m.aoe.dur, 0, 12) : undefined, tick: m.aoe.tick ? num(m.aoe.tick, 0.1, 5) : undefined, tickDmg: m.aoe.tu ? num(m.aoe.tu, 0, 80) * u : undefined, fx: m.aoe.fx, gcol: typeof m.aoe.gcol === 'string' ? m.aoe.gcol : undefined };
  if (m.lob) o.lob = { tx: num(m.lob.tx, 0, 36), ty: num(m.lob.ty, 0, 36), t: num(m.lob.t, 0.05, 5, 1), h: num(m.lob.h, 0, 120, 40) };
  spawnProj(o);
  sfxAt(o.kind === 'arrow' ? 'bow' : 'magic', o.x, o.y, { vol: 0.45 });
}
function recvZone(m) {
  const pu = D.puppet, u = unit();
  const o = { ...pick(m, ZN_KEYS), team: 1, src: pu, remote: true, dmg: capped(m.u), tickDmg: num(m.tu, 0, 80) * u, status: openStatus(m.s), tickStatus: openStatus(m.ts) };
  if (!['circle', 'ring', 'cone', 'line'].includes(o.shape)) return;
  for (const k of ZN_FLAGS) if (m[k]) o[k] = true;
  o.delay = num(o.delay, 0, 5); o.dur = num(o.dur, 0, 40); o.tick = num(o.tick, 0.1, 5, 0.5); o.r = num(o.r, 0, 9); o.len = num(o.len, 0, 14); o.w = num(o.w, 0, 8, 1);
  if (m.fo) o.follow = pu;
  if (m.nid) o.nid = m.nid;
  if (o.isTrap) { o.gcol = 'rgba(224,82,74,0.32)'; o.gedge = 'rgba(255,170,150,0.9)'; }
  spawnZone(o);
}

// ---------------------------------------------------------------------------------------------- messages
function onMsg(m, id) {
  if (!m || typeof m !== 'object') return;
  const p = G.player;
  if (m.t === 'ch') { onChallenge(m, id); return; }
  if (m.t === 'no') { if (pending && pending.out && pending.id === id) { pending = null; toast(m.why === 'busy' ? 'They are busy right now.' : 'Your challenge was declined.', 'info'); refreshLobby(); } return; }
  if (m.t === 'ok') { if (pending && pending.out && pending.id === id && !busy() && m.me) { pending = null; begin(id, true, m.me); } else tx({ t: 'bye' }, id); return; }
  if (!D || id !== D.peer || !p) return;
  D.lastRecv = now();
  const pu = D.puppet, fight = D.phase === 'fight';
  switch (m.t) {
    case 's': {
      pu.tx = num(m.x, 0, 36, pu.tx); pu.ty = num(m.y, 0, 36, pu.ty); pu.facing = num(m.f, -7, 7); pu.moving = !!m.m;
      pu.maxHp = Math.max(1, num(m.mh, 1, 1e6, 1)); pu.hp = num(m.hp, 0, pu.maxHp, pu.maxHp);
      if (Array.isArray(m.a)) { if (m.a[0] !== pu.atkSeq) { pu.atkSeq = m.a[0]; pu.atk = { t: num(m.a[1], 0, 3), dur: num(m.a[2], 0.05, 3, 0.4), hitAt: num(m.a[3], 0, 3, 0.15), ang: num(m.a[4], -7, 7), combo: m.a[5] | 0 }; sfxAt('swing', pu.x, pu.y, { vol: 0.5 }); } } else pu.atk = null;
      if (Array.isArray(m.r)) { if (!pu.roll) sfxAt('dodge', pu.x, pu.y, { vol: 0.5 }); pu.roll = { t: num(m.r[0], 0, 1), dur: num(m.r[1], 0.05, 1, 0.36) }; } else pu.roll = null;
      pu.castT = m.c ? 0.2 : 0; pu.iframes = m.i ? 0.1 : 0; pu.flaskT = m.fl ? 0.1 : 0; pu.bubble = m.b ? 1 : 0; pu.warcry = !!m.w;
      pu.st = {}; if (Array.isArray(m.st)) for (const k of m.st.slice(0, 8)) if (typeof k === 'string') pu.st[k] = { t: 1, p: 0 };
      break;
    }
    case 'hit': {
      if (!fight) return;
      if (!m.un && dist(p.x, p.y, num(m.x, 0, 36), num(m.y, 0, 36)) > 1.8) { tx({ t: 'miss' }); return; } // we were no longer where they saw us
      const amt = capped(m.u);
      const d = damage(p, amt, { src: pu, elem: ELEMENTS[m.e] ? m.e : 'phys', crit: !!m.c, kb: num(m.k, -12, 12), dir: Array.isArray(m.d) ? [num(m.d[0], -50, 50), num(m.d[1], -50, 50)] : undefined, heavy: !!m.h, status: openStatus(m.s), unavoidable: !!m.un, reflect: !!m.rf });
      if (!d) tx({ t: 'dodge' });
      break;
    }
    case 'st': if (fight && typeof m.k === 'string') addStatus(p, m.k, num(m.d, 0, 12), num(m.p, 0, 80) * unit(), pu); break;
    case 'kb': if (fight && !p.roll) { p.kx += num(m.x, -14, 14); p.ky += num(m.y, -14, 14); } break;
    case 'pj': if (fight && m.o) recvProj(m.o); break;
    case 'zn': if (fight && m.o) recvZone(m.o); break;
    case 'zx': for (const z of G.zones) if (z.remote && z.nid === m.id) z.dead = true; break;
    case 'fx': if (fight && m.o && typeof m.o.kind === 'string') { try { addFx({ ...m.o, remote: true }); } catch (e) { /* unknown effect */ } } break;
    case 'took': { // our hit landed on their screen
      const dmg = num(m.d, 0, 1e6), col = m.c ? '#f8c96a' : (ELEMENTS[m.e] || ELEMENTS.phys).col;
      if (G.settings.showDmg) floater(pu.x, pu.y, m.c ? dmg + '!' : dmg, col, { scale: m.c ? 2 : 1, z: 18 + (m.dot ? 6 : 0), life: m.dot ? 0.5 : 0.8 });
      if (!m.dot) { pu.flash = 0.12; burst(pu.x, pu.y, 10, [col, '#ffffff'], m.c ? 9 : 5, 3); sfxAt(m.c ? 'crit' : 'hit', pu.x, pu.y); G.hitstop = Math.max(G.hitstop, m.c ? 0.05 : 0.025); }
      D.dealt += dmg / pu.maxHp;
      p.onDealt(pu, dmg * (p.maxHp / pu.maxHp), { crit: !!m.c, dot: !!m.dot, elem: m.e });
      break;
    }
    case 'dodge': floater(pu.x, pu.y, 'DODGED', '#c2e6f5'); break;
    case 'miss': floater(pu.x, pu.y, 'MISS', '#a9a6b3'); break;
    case 'down': onPeerDown(m.r | 0); break;
    case 'to': if (!D.host && fight && (m.r | 0) === D.round) roundEnd(m.w === 'g' ? 'me' : m.w === 'h' ? 'opp' : 'draw', 'Time'); break;
    case 'again': D.again.opp = true; if (m.me) D.opp = m.me; if (D.again.me) rematch(); else if (D.resultApi) D.resultApi.refresh(); break;
    case 'bye': onPeerGone('left'); break;
  }
}

// ---------------------------------------------------------------------------------------------- challenge / accept
function busy() {
  const p = G.player;
  if (!p || G.mode !== 'play' || G.screen || p.dead || G.duel || G.rift || G.boss || G.cutscene) return 'busy';
  if (G.map !== G.maps.world) return 'busy';
  if (inDialog()) return 'busy';
  return null;
}
function challenge(id) {
  const q = G.net && G.net.peers[id];
  if (!send || !q) return false;
  if (G.duel) return false;
  if (busy()) { toast('Finish what you are doing in the open world first.', 'warn'); return false; }
  pending = { id, out: true, until: now() + 25 };
  tx({ t: 'ch', me: card() }, id);
  toast(`Challenge sent to ${q.name}.`, 'info'); sfx('uiClick');
  refreshLobby();
  return true;
}
function onChallenge(m, id) {
  const c = m.me;
  if (!c || busy() || uiOpen() && !G.lobbyOpen || (pending && !pending.out)) { tx({ t: 'no', why: 'busy' }, id); return; }
  if (pending && pending.out && pending.id === id) { accept(id, c); return; } // we challenged each other
  const name = String(c.n || 'Wickbearer').slice(0, 14);
  pending = { id, out: false, until: now() + 22, card: c };
  sfx('quest');
  pending.api = panel({ title: 'A challenge!', cls: 'small', onClose: () => { if (pending && !pending.out && pending.id === id) decline(); }, build: (b) => {
    b.append(el('p', { style: { marginTop: 0 } }, el('b', { class: 'gold' }, name), ` (level ${c.l | 0}, duel rating ${c.r | 0}) challenges you to a duel.`),
      el('p', { class: 'dim', style: { fontSize: '0.85rem' } }, 'First to win two rounds. Damage and health are evened out, so level and gear do not decide it. One flask each round, no companions. Nothing is lost if you fall.'),
      el('div', { class: 'row' }, el('button', { class: 'btn gold', 'data-k': 'duel-accept', 'data-autofocus': true, onclick: () => accept(id, c) }, 'Accept'), el('button', { class: 'btn', 'data-k': 'duel-decline', onclick: () => decline() }, 'Decline')));
  } });
}
function accept(id, c) {
  if (busy()) { decline(); return; }
  pending = null;
  tx({ t: 'ok', me: card() }, id);
  begin(id, false, c);
}
function decline() { const pd = pending; pending = null; if (pd && !pd.out) { tx({ t: 'no' }, pd.id); if (pd.api) pd.api.close(); } }

// ---------------------------------------------------------------------------------------------- match flow
function begin(id, host, oppCard) {
  const p = G.player;
  closeAll();
  D = G.duel = { peer: id, host, opp: oppCard, phase: 'count', round: 0, score: [0, 0], t: 0, timeLeft: ROUND_TIME, sendT: 0, lastRecv: now(), traps: [], dealt: 0, again: {}, last: null, atkRef: null, atkSeq: 0,
    ret: { x: p.x, y: p.y }, saved: { hp: p.hp, mp: p.mp, flask: p.flask, buffs: p.buffs, cheat: p.cheatDeath || null }, hud: '' };
  p.buffs = p.buffs.filter((b) => b.id === 'food'); p.recalc();
  D.ref = refOf(p);
  const m = G.maps.duel = buildArena();
  const [sx, sy] = spawnOf(host);
  G.enterMap(m, sx, sy);
  D.puppet = makePuppet(oppCard); G.ents.push(D.puppet); G.boss = D.puppet;
  p.cheatDeath = () => { onDown(); return true; };
  music('boss'); stinger('discover');
  startRound();
}
function resetFighter() {
  const p = G.player, [sx, sy] = spawnOf(D.host);
  G.projs = []; G.zones = []; D.traps = [];
  clearStatuses(p); p.buffs = p.buffs.filter((b) => b.id === 'food'); p.recalc();
  D.ref = refOf(p); D.gear = gearKey(p);
  p.x = sx; p.y = sy; p.kx = p.ky = 0; p.auto = null; p.atk = null; p.roll = null; p.target = null; p.castT = 0; p.flaskT = 0; p.iframes = 0; p.bubble = 0; p.ccImmune = 0; p.frost = 0;
  p.facing = D.host ? 0 : Math.PI; p.updateDir();
  p.hp = p.maxHp; p.mp = p.maxMp; p.sta = p.maxSta; p.cds = {}; p.flask = 1; p.dead = false;
}
function startRound() {
  D.round++; D.phase = 'count'; D.t = COUNT_TIME; D.timeLeft = ROUND_TIME; D.last = null;
  resetFighter();
  G.cutscene = true;
  big(`ROUND ${D.round}`, '');
}
function onDown() { // our health reached zero (called from inside damage())
  const p = G.player;
  p.hp = 1; p.invuln = 1;
  if (!D || D.phase !== 'fight') return;
  tx({ t: 'down', r: D.round });
  roundEnd('opp');
}
function onPeerDown(r) {
  if (r !== D.round) return;
  if (D.phase === 'fight') roundEnd('me');
  else if (D.phase === 'over' && D.last === 'opp') { D.score[1]--; D.last = 'draw'; big('DOUBLE K.O.', 'Nobody takes the round'); } // both fell in the same instant
}
function roundEnd(who, why) {
  const p = G.player;
  D.phase = 'over'; D.t = OVER_TIME; D.last = who;
  if (who === 'me') D.score[0]++; else if (who === 'opp') D.score[1]++;
  G.projs = []; G.zones = []; clearStatuses(p); p.auto = null; p.atk = null; G.cutscene = true; p.invuln = OVER_TIME;
  const name = D.opp.n;
  if (who === 'me') { big('ROUND WON', why ? `${why}: you had more health left` : `${name} falls`); sfx('levelup'); }
  else if (who === 'opp') { big('ROUND LOST', why ? `${why}: ${name} had more health left` : `${name} takes it`); sfx('death', { vol: 0.6 }); }
  else big('DRAW', why || '');
}
function afterRound() {
  const [a, b] = D.score;
  if (a >= WINS || b >= WINS || D.round >= MAX_ROUNDS) finish(a > b ? 'win' : b > a ? 'loss' : 'draw');
  else startRound();
}
function finish(outcome, note) {
  const p = G.player, rec = pvpRecord(p);
  D.phase = 'result'; D.outcome = outcome; G.cutscene = true; p.invuln = 9; G.projs = []; G.zones = []; big('', '');
  const before = rec.r, exp = 1 / (1 + Math.pow(10, ((D.opp.r | 0 || 1000) - before) / 400));
  const sc = outcome === 'win' ? 1 : outcome === 'loss' ? 0 : 0.5;
  if (outcome !== 'void') { rec.r = Math.max(100, Math.round(before + 32 * (sc - exp))); rec[outcome === 'win' ? 'w' : outcome === 'loss' ? 'l' : 'd']++; }
  D.delta = rec.r - before; D.note = note || '';
  stinger(outcome === 'win' ? 'victory' : 'discover'); if (outcome === 'win') sfx('levelup');
  D.again = {};
  closeAll();
  D.resultApi = panel({ title: 'Duel over', cls: 'small', locked: true, noClose: true, onClose: () => { if (D && D.phase === 'result') leave(); }, build: (b) => {
    const head = { win: 'VICTORY', loss: 'DEFEAT', draw: 'DRAW', void: 'NO CONTEST' }[D.outcome];
    b.append(el('div', { class: 'duel-result is-' + D.outcome, 'data-k': 'duel-outcome' }, head),
      el('p', { style: { textAlign: 'center', margin: '0.2rem 0' } }, `You ${D.score[0]} – ${D.score[1]} ${D.opp.n}`),
      D.note ? el('p', { class: 'dim', style: { textAlign: 'center', margin: '0.2rem 0' } }, D.note) : null,
      el('p', { class: 'dim', style: { textAlign: 'center' } }, D.outcome === 'void' ? `Duel rating ${rec.r} (unchanged)` : `Duel rating ${rec.r} (${D.delta >= 0 ? '+' : ''}${D.delta}) · ${rec.w} won · ${rec.l} lost`),
      el('div', { class: 'row', style: { justifyContent: 'center' } },
        D.gone ? null : el('button', { class: 'btn gold', 'data-k': 'duel-rematch', 'data-autofocus': true, disabled: !!D.again.me, onclick: () => askRematch() }, D.again.me ? 'Waiting for them…' : D.again.opp ? 'Accept rematch' : 'Rematch'),
        el('button', { class: 'btn', 'data-k': 'duel-leave', 'data-autofocus': !!D.gone, onclick: () => leave() }, 'Leave the ring')),
      D.peerGone ? el('p', { class: 'dim', style: { textAlign: 'center' } }, `${D.opp.n} has left.`) : D.again.opp && !D.again.me ? el('p', { class: 'gold', style: { textAlign: 'center' } }, `${D.opp.n} wants a rematch.`) : null);
  } });
}
function askRematch() {
  if (!D || D.phase !== 'result' || D.gone) return;
  D.again.me = true; tx({ t: 'again', me: card() });
  if (D.again.opp) rematch(); else D.resultApi.refresh();
}
function rematch() {
  const api = D.resultApi; D.resultApi = null; D.phase = 'count';
  if (api) api.close();
  D.puppet.def.title = `Level ${D.opp.l | 0} · Duel rating ${D.opp.r | 0}`;
  D.score = [0, 0]; D.round = 0; D.again = {}; D.dealt = 0; D.lastRecv = now();
  startRound();
}
function onPeerGone(why) {
  if (!D) return;
  D.gone = D.peerGone = true;
  if (D.phase === 'result') { if (D.resultApi) D.resultApi.refresh(); return; }
  const played = D.round > 1 || D.phase === 'fight' || D.phase === 'over';
  if (why === 'left' && played) finish('win', `${D.opp.n} forfeited.`);
  else finish('void', why === 'left' ? `${D.opp.n} left before the duel began.` : 'The connection was lost.');
}
function leave() {
  if (!D) return;
  const p = G.player, d = D, api = d.resultApi;
  if (!d.gone) tx({ t: 'bye' });
  D = G.duel = null;
  d.resultApi = null; if (api) api.close();
  big('', '');
  p.cheatDeath = d.saved.cheat; p.invuln = 0; p.dead = false; G.cutscene = false; G.boss = null;
  clearStatuses(p); p.buffs = d.saved.buffs.filter((b) => b.t > 0); p.recalc();
  p.hp = clamp(d.saved.hp, 1, p.maxHp); p.mp = Math.min(d.saved.mp, p.maxMp); p.flask = d.saved.flask; p.cds = {};
  delete G.maps.duel;
  G.enterMap(G.maps.world, d.ret.x, d.ret.y, { keepSpawns: true });
  if (G.save) G.save();
  refreshLobby();
}
function forfeit() {
  if (!D) return false;
  if (D.phase === 'result') { leave(); return true; }
  tx({ t: 'bye' }); D.gone = true;
  finish(D.round > 1 || D.phase !== 'count' ? 'loss' : 'void', 'You left the duel.');
  return true;
}

// ---------------------------------------------------------------------------------------------- per-step update
const fmtT = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
let bigEl = null;
function big(a, b) {
  if (!bigEl) { bigEl = el('div', { id: 'duelbig', class: 'hidden' }, el('div', { class: 'a' }), el('div', { class: 'b' })); document.body.append(bigEl); }
  bigEl.classList.toggle('hidden', !a && !b);
  bigEl.children[0].textContent = a || ''; bigEl.children[1].textContent = b || '';
  bigEl.dataset.txt = a || '';
}
export function updateDuel(dt) {
  if (pending && now() > pending.until) { const pd = pending; if (pd.out) { pending = null; toast('No answer to your challenge.', 'info'); refreshLobby(); } else decline(); }
  if (!D) return;
  const p = G.player, pu = D.puppet;
  // tell them where we are and what we are doing
  if (p.atk !== D.atkRef) { D.atkRef = p.atk; if (p.atk) D.atkSeq++; }
  D.sendT -= dt;
  if (D.sendT <= 0) {
    D.sendT = 1 / SEND_HZ;
    const a = p.atk, r = p.roll;
    tx({ t: 's', x: r2(p.x), y: r2(p.y), f: r2(p.facing), m: p.moving ? 1 : 0, hp: Math.ceil(p.hp), mh: p.maxHp, a: a ? [D.atkSeq, r2(a.t), r2(a.dur), r2(a.hitAt), r2(a.ang), a.combo] : 0, r: r ? [r2(r.t), r.dur] : 0,
      c: p.castT > 0 ? 1 : 0, i: p.iframes > 0 ? 1 : 0, fl: p.flaskT > 0 ? 1 : 0, b: p.bubble ? 1 : 0, w: p.hasBuff('warcry') ? 1 : 0, st: Object.keys(p.st) });
  }
  if (D.phase !== 'result' && !D.gone && now() - D.lastRecv > 7) { onPeerGone('lost'); return; }
  // changing gear mid-duel re-measures the build, so swapping in a stronger weapon gains nothing
  D.gearT = (D.gearT || 0) - dt; if (D.gearT <= 0) { D.gearT = 0.5; const k = gearKey(p); if (k !== D.gear) { D.gear = k; D.ref = refOf(p); } }
  // sprung or removed traps disappear on their side too
  if (D.traps.length) D.traps = D.traps.filter((z) => { if (z.dead || !G.zones.includes(z)) { tx({ t: 'zx', id: z.nid }); return false; } return true; });
  // two duellists cannot stand inside each other
  if (!p.roll) { const dx = p.x - pu.x, dy = p.y - pu.y, d = Math.hypot(dx, dy); if (d < 0.5 && d > 0.01) moveEnt(p, (dx / d) * (0.5 - d) * 0.5, (dy / d) * (0.5 - d) * 0.5); }
  if (!G.map.free(p.x, p.y, 0.2)) [p.x, p.y] = G.map.nearestFree(p.x, p.y, 4);
  switch (D.phase) {
    case 'count': {
      D.t -= dt; G.cutscene = true; p.invuln = 0.3; p.auto = null;
      const n = Math.ceil(D.t);
      if (D.t <= 0) { D.phase = 'fight'; G.cutscene = false; p.invuln = 0; big('FIGHT!', ''); D.bigT = 0.8; sfx('bossRoar', { pitch: 1.5, vol: 0.5 }); }
      else if (D.t < COUNT_TIME - 1.1 && bigEl.dataset.txt !== String(n)) { big(String(n), ''); sfx('uiClick'); }
      break;
    }
    case 'fight':
      D.timeLeft -= dt; p.combatT = G.time;
      if (D.bigT > 0) { D.bigT -= dt; if (D.bigT <= 0) big('', ''); }
      if (D.host && D.timeLeft <= 0) {
        const mine = p.hp / p.maxHp, theirs = pu.hp / pu.maxHp, w = Math.abs(mine - theirs) < 0.02 ? 'd' : mine > theirs ? 'h' : 'g';
        tx({ t: 'to', r: D.round, w }); roundEnd(w === 'h' ? 'me' : w === 'g' ? 'opp' : 'draw', 'Time');
      }
      break;
    case 'over': D.t -= dt; G.cutscene = true; if (D.t <= 0) afterRound(); break;
    default: G.cutscene = true; p.auto = null; break;
  }
  if (D) D.hud = `<div class="qn">Duel · ${D.phase === 'result' ? 'finished' : 'round ' + D.round}</div><div class="qs">You ${D.score[0]} – ${D.score[1]} ${D.opp.n.replace(/[<>&]/g, '')}${D.phase === 'fight' ? ' · ' + fmtT(D.timeLeft) : ''}</div><div class="sub">First to ${WINS} · flask ${p.flask}/1</div>`;
}

// ---------------------------------------------------------------------------------------------- lobby hooks used by net.js
let lobbyRefresh = null;
function refreshLobby() { if (lobbyRefresh) { try { lobbyRefresh(); } catch (e) { /* panel closed */ } } }
export function initDuel() {
  G.duelAttach = (room) => { const [s, r] = room.makeAction('duel'); send = s; r(onMsg); };
  G.duelDetach = () => { if (D) { D.gone = true; if (D.phase !== 'result') finish('void', 'You left the room.'); } send = null; pending = null; };
  G.duelPeerLeft = (id) => { if (pending && pending.id === id) { const pd = pending; pending = null; if (pd.api) pd.api.close(); } if (D && D.peer === id) onPeerGone('left'); };
  G.duelLobby = (fn) => { lobbyRefresh = fn; };
  G.duelPending = () => (pending ? { id: pending.id, out: pending.out } : null);
  G.duelAbort = () => { if (!D) return; if (D.phase !== 'result') forfeit(); leave(); };
  G.duelApi = {
    state() {
      const rec = G.player ? pvpRecord() : null;
      const peers = G.net ? Object.entries(G.net.peers).map(([id, q]) => ({ id, name: q.name, level: q.level, rating: q.rating || 1000, inDuel: !!q.duel })) : [];
      const base = { online: !!send, room: G.net ? G.net.code : null, peers, record: rec, incoming: pending && !pending.out ? { from: pending.id, name: pending.card.n, level: pending.card.l, rating: pending.card.r } : null, outgoing: pending && pending.out ? pending.id : null };
      if (!D) return { ...base, active: false };
      const p = G.player, pu = D.puppet;
      return { ...base, active: true, phase: D.phase, round: D.round, score: { me: D.score[0], them: D.score[1] }, timeLeft: Math.round(D.timeLeft), outcome: D.phase === 'result' ? D.outcome : null,
        opponent: { name: D.opp.n, level: D.opp.l, rating: D.opp.r, hp: Math.round((pu.hp / pu.maxHp) * 100), x: r2(pu.x), y: r2(pu.y), dist: r2(dist(p.x, p.y, pu.x, pu.y)), attacking: !!pu.atk, rolling: !!pu.roll, gone: !!D.gone } };
    },
    challenge: (id) => { const ids = G.net ? Object.keys(G.net.peers) : []; return challenge(id || ids.find((k) => !G.net.peers[k].duel) || ids[0]); },
    accept: () => { if (pending && !pending.out) { accept(pending.id, pending.card); return true; } return false; },
    decline: () => { if (pending && !pending.out) { decline(); return true; } return false; },
    rematch: () => { if (D && D.phase === 'result' && !D.gone) { askRematch(); return true; } return false; },
    leave: () => forfeit(),
  };
  // the autopilot's manners: accept challenges, and walk out once a match is over
  G.duelUi = () => {
    if (pending && !pending.out) { G.duelApi.accept(); return true; }
    if (D && D.phase === 'result') { D.botT = (D.botT || 0) + 1; if (D.botT > 12 && !G.duelStay) leave(); return true; }
    return false;
  };
}
