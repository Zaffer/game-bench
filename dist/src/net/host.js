// The host's end. The fight is simulated here and nowhere else; twenty-four times a second this writes down where everything is and
// what was asked of the screen and the speakers since the last time, and sends it round.
import { Soldier } from '../game/enemies.js';
import { Tap, Deck, OP } from './tap.js';
import { pack, Deltas } from './pack.js';
import { STEP, manRow, hullRow, crewRow, crewRead, Sketch, Round, Nade, Blast, Shell } from './state.js';
import { clamp } from '../core/util.js';
const c2 = (v) => Math.round((v ?? 0) * 100) / 100, THROWN = ['jets', 'pods', 'zones', 'smokes', 'flyers'], TALLY = ['shots', 'perfect', 'frags', 'dodges', 'close', 'rolls', 'taken', 'score'];

export class HostNet {
  constructor(link, g) {
    Object.assign(this, { link, g, ev: [], ids: 0, units: new Map(), wait: 0, men: new Deltas(), hulls: new Deltas(), drawn: new Deltas(), crew: new Deltas(), loot: new Deltas(), told: {}, deck: new Deck(g), from: null, bytes: 0, ticks: 0, spare: { x: 0, z: 0 } });
    g.net = this; this.tap = g.tap = new Tap(g, { host: true, send: (e) => this.ev.push(this.from === null ? e : [OP.FROM, this.from, e]), whisper: (p, e) => p.mail?.push(e) });
    const t = this.tap, loud = t.loud.bind(t); t.loud = (fn) => { const f = this.from; this.from = null; try { return loud(fn); } finally { this.from = f; } };
    for (const p of g.players) if (p.remote) this.enlist(p); this.sketch = new Sketch(g.cast); this.rules(); this.me(g.players[0]);
  }
  enlist(p) { p.mail = []; p.post = (e) => p.mail.push(e); if (p.seat.kit?.supports?.length) p.supports = [...p.seat.kit.supports]; }
  // The host's own soldier: what hurts it is its own business, what it does in the world is everyone's.
  me(p) { for (const k of ['takeHit', 'hurt', 'spawn', 'give', 'heal']) this.tap.patch(p, k, (f, ...a) => this.tap.as(p, () => f(...a))); }
  rules() {
    const g = this.g, t = this.tap, on = (o, k, fn) => t.patch(o, k, fn), C = g.combat, w = g.world;
    on(C, 'bullet', (f, o) => { this.ev.push(this.tag([OP.BULLET, this.id(o.owner), ...Round.out(o)])); return f(o); });
    on(C, 'grenade', (f, o) => { this.ev.push(this.tag([OP.NADE, this.id(o.owner), ...Nade.out(o)])); return f(o); });
    on(C, 'explode', (f, x, z, o) => { this.ev.push([OP.BOOM, c2(x), c2(z), this.id(o.owner), ...Blast.out(o)]); return t.quiet(() => f(x, z, o)); });
    on(g.support, 'incoming', (f, x, z, o) => { this.ev.push([OP.SHELL, c2(x), c2(z), ...Shell.out(o)]); return f(x, z, o); });
    // the ground: whatever breaks or appears is named, and things made by a break are numbered on from the number sent with it
    let deep = 0; const inside = (fn) => { deep++; try { return fn(); } finally { deep--; } }, tell = (e) => { if (!deep) this.ev.push(e); };
    on(w, 'destroy', (f, o, dx = 0, dz = 0, ex = false) => { if (!o.alive) return; tell([OP.BREAK, o.nid, w.nid, c2(dx), c2(dz), !!ex]); return t.quiet(() => inside(() => f(o, dx, dz, ex))); });
    on(w, 'solid', (f, x, z, a, b, rot = 0, h = 4, o = {}) => { tell([OP.SOLID, w.nid, c2(x), c2(z), c2(a), c2(b), c2(rot), c2(h), o.mat ?? 0]); return inside(() => f(x, z, a, b, rot, h, o)); });
    on(w, '_add', (f, type, o, s) => { tell([OP.ADD, w.nid, type, c2(o.x), c2(o.z), c2(o.rot), c2(s ?? o.s)]); return inside(() => f(type, o, s)); });
    on(w, '_remove', (f, o) => { tell([OP.REM, o.nid]); return f(o); });
    on(g.drops, 'gun', (f, arm, m, dx, dz) => { const u = g.enemies.find((e) => e.anim?.weapon === m); if (u) this.ev.push([OP.GUN, arm, this.id(u), c2(dx), c2(dz)]); return f(arm, m, dx, dz); });
    on(g, 'end', (f, win) => { if (!g.over) this.ev.push([OP.END, !!win]); return f(win); });
    // points, readouts and the multiplier belong to whoever earned them
    on(g, 'onHit', (f, u, d, i) => t.as(g.credit(i, u), () => f(u, d, i))); on(g, 'onKill', (f, u, i) => t.as(g.credit(i, u), () => f(u, i))); on(g, 'multi', (f, u, p) => t.as(p, () => f(u, p)));
    on(g, 'bossPay', (f, u, d, p) => t.as(p, () => { f(u, d, p); if (p.remote && g.time > (p.kept ?? 0)) { p.kept = g.time + 0.5; p.post([OP.FEED, 'keep']); } }));
    on(g, 'feed', (f, p, kind) => { if (p.remote) { p.post([OP.FEED, kind]); if (p.mult < (kind === 'style' ? 20 : 6)) p.mult++; g.stats.best = Math.max(g.stats.best, p.mult); } else f(p, kind); });
    on(g, 'onPlayerHit', (f, p, d, i) => (p?.remote ? p.post([OP.OUCH, Math.round(d), this.id(i?.owner), c2(i?.dx), c2(i?.dz), i?.src ?? '']) : p ? t.as(p, () => f(p, d, i)) : undefined));
    on(g, 'onPlayerDead', (f, p) => t.as(p, () => f(p))); on(g, 'fallen', (f) => t.all(f));
    on(g.support, 'call', (f, id, x, z, a, p) => t.as(p, () => f(id, x, z, a, p)));
  }
  tag(e) { return this.from === null ? e : [OP.FROM, this.from, e]; }

  // Numbers for things. A player is the seat, below zero.
  id(u) {
    if (!u) return 0; if (u.isPlayer) return -1 - u.idx; if (u.nid && this.units.has(u.nid)) return u.nid; if (u.x === undefined) return 0;
    const id = (u.nid = ++this.ids), man = u instanceof Soldier; this.units.set(id, u); const f = (k) => (u[k] ? 1 : undefined);
    const s = { m: man ? 1 : 0, t: u.team, r: u.role, x: c2(u.x), z: c2(u.z), h: Math.ceil(u.maxHp ?? 1), n: u.name, tt: u.title, sc: c2(u.scale ?? 1) };
    if (man) { s.a = u.anim.scale; s.sd = c2(u.seed); u.falls = 0; u.rises = 0; } else Object.assign(s, { k: u.kind, rr: u.r, hh: u.h, b: f('isBoss'), v: f('isVehicle'), mo: f('mounted'), p: f('plate'), a: f('air'), rl: f('rail'), cv: f('isConvoy'), pt: f('isPlayerTank'), iz: u.introZ, iy: u.introY, di: u.introD, y: c2(u.y), ms: u.mounts?.map((m) => this.id(m)), hs: f('house') });
    this.ev.push([OP.SPAWN, id, s]); return id;
  }
  find(id) { return id < 0 ? this.g.players.find((p) => p.idx === -1 - id) : this.units.get(id); }

  // Where a man stood a moment ago: a guest's round is held against what the guest was looking at when it was fired.
  past(u, lag) { const L = u.steps, t = this.g.time - lag, o = this.spare; if (!L?.length || L[L.length - 1].t <= t) return u; let i = L.length - 1; while (i > 0 && L[i].t > t) i--; o.x = L[i].x; o.z = L[i].z; return o; }
  // Is this spot on a guest's screen? Their camera is over their own soldier, so the question is put to this one, moved.
  watched(x, z, pad) { const g = this.g; for (const p of g.players) if (p.remote && !p.dead && p.eye && g.inFrame(x - p.eye[0] + g.cam.x, z - p.eye[1] + g.cam.z, pad)) return true; return false; }

  begin() {
    const g = this.g, P = g.players; this.tap.begin(); for (const u of g.enemies) { const L = (u.steps ??= []); L.push({ t: g.time, x: u.x, z: u.z }); while (L.length > 2 && L[0].t < g.time - 0.5) L.shift(); } for (const p of P) if (p.remote) p.asked = null; if ((g.lightning ?? 0) > (this.bolt ?? 0) + 0.2) this.ev.push([OP.LIGHTNING]); this.bolt = g.lightning ?? 0;
    // nobody left to do the reviving: do not make them lie there for fourteen seconds
    if (!g.over && P.length > 1 && P.some((p) => p.down) && P.every((p) => p.down || p.dead)) { this.lost = (this.lost ?? 0) + this.g.dt; if (this.lost > 0.6) { this.lost = -3; for (const p of P) if (p.down) { if (p.remote) p.die(); else p.downT = 0; } } } else this.lost = 0;
  }
  tick(raw) { this.wait += raw; if (this.wait < STEP - 0.004) return; this.wait = Math.min(this.wait - STEP, STEP); this.flush(); }
  flush() {
    const g = this.g, w = g.world, t = Math.round(g.time * 1e3) / 1e3, sk = this.sketch, { men, hulls, drawn, crew, loot } = this; for (const d of [men, hulls, drawn, crew, loot]) d.begin();
    const seen = new Set(), each = (u, wreck) => {
      if (u.isPlayer || seen.has(u)) return; seen.add(u); const id = this.id(u), gy = w.at(u.x, u.z), a = u.anim;
      if (u instanceof Soldier) { men.add(id, manRow(u, gy)); if (a.falls && a.falls !== u.falls) { u.falls = a.falls; this.ev.push([OP.RAG, id, ...a.fell.map(c2)]); } if (a.rises && a.rises !== u.rises) { u.rises = a.rises; this.ev.push([OP.RISE, id, c2(a.riseD)]); } return; }
      hulls.add(id, hullRow(u, gy, wreck)); sk.take(drawn, id, (c) => u.draw(c));
    };
    g.drawAll = true; this.tap.quiet(() => { for (const u of g.enemies) each(u); for (const u of g.friends) each(u); for (const u of g.vehicles) each(u); for (const u of g.wrecks) each(u, 1); for (const u of g.director.bodies) each(u); sk.take(drawn, 1e6, (c) => { g.runner?.draw?.(c); g.trains?.draw(c); }); sk.take(drawn, 1e6 + 1, (c) => g.support.drawFlights(c)); }); g.drawAll = false;
    for (const [id, u] of this.units) if (!seen.has(u)) { this.ev.push([OP.GONE, id]); this.units.delete(id); }
    for (const p of g.players) crew.add(p.idx, crewRow(p));
    THROWN.forEach((k, i) => { for (const o of g.support[k]) if (!o.told) { o.told = 1; const q = {}; for (const f in o) if (f !== 'told' && ['number', 'string'].includes(typeof o[f])) q[f] = c2n(o[f]); this.ev.push([OP.CALLED, i, q]); } });
    for (const it of g.drops.items) { if (!it.nid) { it.nid = ++this.ids; this.ev.push([OP.ITEM, it.nid, it.type, c2(it.x), c2(it.z), it.keep ? 1 : 0, it.id ?? 0]); } loot.add(it.nid, [Math.round(it.x * 100), Math.round(it.z * 100), it.life < 5 && !it.keep ? 1 : 0]); }
    const P = pack([t, this.ev, men.end(), hulls.end(), drawn.end(), crew.end(), loot.end(), this.tap.marks, this.tap.beams, this.tap.loops, this.news()]); this.ev = []; this.bytes += P.length; this.ticks++; this.link.cast(P);
    for (const p of g.players) if (p.remote && p.mail) { if (p.asked !== p.heard) { p.heard = p.asked; p.mail.push([OP.PROMPT, p.asked]); } if (p.mail.length) { p.sent++; this.link.tell(p.seat.peer, pack([p.sent, p.mail])); p.mail = []; } }
  }
  // The slow facts: sent when they change.
  news() {
    const g = this.g, n = {}, say = (k, v) => { const s = JSON.stringify(v ?? null); if (this.told[k] !== s) { this.told[k] = s; n[k] = v ?? null; } }; say('lives', g.lives); say('wave', g.wave); say('storm', g.stormT); say('night', g.nightT); say('lampK', g.lampK); say('intelT', c2(g.intelT)); say('side', !!g.runner?.side?.done); say('killer', g.killer);
    say('mines', g.support.mines.map((m) => [c2(m.x), c2(m.z), c2(m.a)])); if (this.ticks % 4 === 0) say('at', g.players.map((p) => this.marker(p))); if (this.ticks % 6 === 0 || g.over) say('stats', Object.fromEntries(Object.entries(g.stats).map(([k, v]) => [k, c2(v)]))); return n;
  }
  // The runner points the first living soldier at the nearest thing to do, so for each player that player is put first.
  marker(p) { const g = this.g, r = g.runner; if (!r || g.over) return null; const P = g.players, k = r.mk; g.players = [p, ...P.filter((q) => q !== p)]; r.mk = p.mark; let m = null; try { m = r.marker(); } finally { p.mark = r.mk; r.mk = k; g.players = P; } return m ? [p.idx, c2(m.x), c2(m.z), c2(m.y), c2(m.alt), this.units.has(m.nid) && this.units.get(m.nid) === m ? m.nid : 0] : [p.idx]; }

  // -- what the guests send ------------------------------------------------
  hear(peer, [rt, row, ev, tally, ack, eye, hull]) {
    const g = this.g, p = g.players.find((q) => q.remote && q.seat.peer === peer); if (!p || !Array.isArray(row)) return; p.ack = Math.max(p.ack, ack); p.eye = eye; const lag = clamp(g.time - rt, 0, 0.4); if (hull) { p.hull = hull; p.hullAge = 0; } p.take(crewRead(row));
    for (const k in tally) if (TALLY.includes(k)) g.stats[k] = (g.stats[k] ?? 0) + tally[k]; if (tally?.best) g.stats.best = Math.max(g.stats.best, tally.best);
    for (const e of ev) { this.from = null; try { this.act(p, e, lag); } finally { this.from = null; } }
  }
  act(p, e, lag) {
    const g = this.g, C = g.combat, a = e.slice(1), seat = p.idx, as = (fn) => this.tap.as(p, fn);
    switch (e[0]) {
      case OP.BULLET: { const o = Round.in(a.slice(1)); this.from = seat; C.bullet({ ...o, sid: o.sid ? o.sid + (seat + 1) * 1e6 : 0, team: 0, owner: p, lag }); if (p.vehicle && o.weapon === 'tank') p.vehicle.recoil = 1.6; else p.anim.recoil = Math.min(1.6, p.anim.recoil + 0.5); return; }
      case OP.NADE: this.from = seat; C.grenade({ ...Nade.in(a.slice(1)), team: 0, owner: p }); return;
      case OP.RAIL: { this.from = seat; const now = g.enemies.map((u) => [u, u.x, u.z]); for (const [u] of now) { const q = this.past(u, lag), x = q.x, z = q.z; u.x = x; u.z = z; } C.rail(a[0], a[1], a[2], { range: a[3], dmg: a[4], weapon: 'rail', sid: a[5] + (seat + 1) * 1e6, owner: p }); for (const [u, x, z] of now) { u.x = x; u.z = z; } return; }
      case OP.BOOM: C.explode(a[0], a[1], { ...Blast.in(a.slice(3)), team: 0, owner: p }); return;
      case OP.CALL: g.support.call(a[0], a[1], a[2], a[3], p); return;
      case OP.HIT: { const u = this.units.get(a[0]); if (u?.alive) u.takeHit(a[1], { src: a[2], x: a[3], z: a[4], dx: a[5], dz: a[6], knock: a[7], stagger: a[8] || undefined, team: 0, owner: p }); return; }
      case OP.ALERT: g.alertNear(a[0], a[1], a[2]); return;
      case OP.FIRE: C.fires.push({ x: a[0], z: a[1], r: a[2], t: a[3], tick: 0.1, team: 0 }); return;
      case OP.USE: p.pressed = true; return;
      case OP.DEAD: if (p.dead) return; p.drop(a[0], a[1]); if (a[2]) g.killer = String(a[2]).replace(/[<>&]/g, ''); g.onPlayerDead(p); return;
      case OP.CRUSH: { const o = g.world.obs.find((q) => q.nid === a[0]); if (o) g.world.destroy(o, a[1], a[2]); return; }
      default: this.from = seat; if (this.tap.quiet(() => as(() => this.deck.play(e, seat)))) this.ev.push([OP.FROM, seat, e]);
    }
  }
  left(seat) { const g = this.g, p = g.players.find((q) => q.idx === seat); if (!p) return; if (p.vehicle) p.vehicle.leave(); g.players = g.players.filter((q) => q !== p); g.friends = g.friends.filter((q) => q !== p); if (!g.over && g.players.every((q) => q.dead)) this.tap.all(() => g.fallen()); }
  close() { this.tap.close(); }
}
const c2n = (v) => (typeof v === 'number' ? c2(v) : v);
